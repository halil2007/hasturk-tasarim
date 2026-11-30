// Uygulama: Stok tahmini (Panel › Ayarlar › Uygulamalar; açıkken Ürünler menüsünde).
// Her seçenek için son 28 ve 90 günün satışından günlük satış hızı, kalan stok günü, tahmini tükenme tarihi,
// yeniden sipariş noktası ve önerilen sipariş adedi. Tedarik süresi, güvenlik stoğu ve kapsama günü mağaza geneli;
// tedarikçi bazında tedarik süresi, seçenek bazında en az sipariş adedi, koli adedi, yoldaki adet ve "tekrar sipariş verme".
// İptal/iade edilen adetler ve ödenmemiş kart siparişleri sayılmaz. Müşteri verisi kullanılmaz.
// KV "app:stok" { aktif, tedarik_gun, guvenlik_gun, kapsama_gun, ozet: 'kapali'|'gunluk'|'haftalik', tedarikci:{ id: gun }, ozel:{ "slug|seçenek": { min, koli, yolda, durdur } } }
import { katalogOku, urunDisa } from './katalog-api.js';
import { epostaOlay } from './eposta.js';

const VAR = { aktif: false, tedarik_gun: 7, guvenlik_gun: 5, kapsama_gun: 30, ozet: 'haftalik', tedarikci: {}, ozel: {} };
export async function stokAyar(env) { return { ...VAR, ...((await env.SIPARIS.get('app:stok', 'json')) || {}) }; }

async function satislar(env) {
  const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
  ad.sort((a, b) => +b.split(':')[1] - +a.split(':')[1]);
  const S = {}, sinir = Date.now() - 90 * 864e5;
  for (const k of ad.slice(0, 1500)) { const o = await env.SIPARIS.get(k, 'json'); if (!o) continue; const t = Date.parse(o.tarih); if (t < sinir) break;
    if (o.durum === 'iptal' || (o.odeme === 'kart' && !o.odeme_bilgi)) continue; const g28 = Date.now() - t <= 28 * 864e5;
    for (const x of o.kalemler || []) { const n = x.adet - (x.iptal || 0) - (x.iade || 0); if (n <= 0) continue; const a = String(x.anahtar).split('~')[0]; S[a] = S[a] || { q28: 0, q90: 0 }; S[a].q90 += n; if (g28) S[a].q28 += n; } }
  return S;
}

export async function stokTahmin(env, BASE, URUNLER) {
  const a = await stokAyar(env), K = await katalogOku(env), S = await satislar(env), L = [], gun = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  for (const s of [...new Set([...URUNLER, ...Object.keys(K).filter((x) => K[x] && K[x].yeni)])]) {
    const u = urunDisa(s, BASE, K); if (!u || !u.active || u.bundle) continue;
    for (const v of u.variants) {
      if (v.stock == null) continue; const an = s + (u.variant_type && v.variant_name ? '|' + v.variant_name : ''), o = a.ozel[an] || {}, sa = S[an] || S[s] && !u.variant_type && S[s] || { q28: 0, q90: 0 };
      const hiz = Math.round((0.6 * sa.q28 / 28 + 0.4 * sa.q90 / 90) * 100) / 100, td = +(a.tedarikci[u.supplier] ?? a.tedarik_gun), gv = +a.guvenlik_gun, yolda = +o.yolda || 0;
      const kalan = hiz > 0 ? Math.floor(v.stock / hiz) : null, rop = Math.ceil(hiz * (td + gv));
      let oneri = o.durdur || hiz <= 0 ? 0 : Math.max(0, Math.ceil(hiz * (td + +a.kapsama_gun + gv) - v.stock - yolda));
      if (oneri > 0 && +o.min > 0) oneri = Math.max(oneri, +o.min); if (oneri > 0 && +o.koli > 1) oneri = Math.ceil(oneri / +o.koli) * +o.koli;
      const durum = o.durdur ? 'durduruldu' : hiz <= 0 ? (v.stock <= 0 ? 'tukendi' : 'satis_yok') : v.stock + yolda <= rop ? 'acil' : kalan != null && kalan <= td + gv + 14 ? 'yakinda' : 'iyi';
      L.push({ anahtar: an, slug: s, ad: u.name + (u.variant_type && v.variant_name ? ' – ' + v.variant_name : ''), sku: v.sku || '', tedarikci: u.supplier || null, stok: v.stock, q28: sa.q28, q90: sa.q90, hiz, kalan_gun: kalan, tukenme: kalan != null ? gun(kalan) : null, rop, oneri, yolda, durum, ...o });
    }
  }
  const sira = { acil: 0, tukendi: 1, yakinda: 2, iyi: 3, satis_yok: 4, durduruldu: 5 };
  return L.sort((x, y) => sira[x.durum] - sira[y.durum] || (x.kalan_gun ?? 1e9) - (y.kalan_gun ?? 1e9));
}

// Özet e-postası: günlük ya da haftalık (pazartesi), yalnız "acil" ve "yakında" satırlar
export async function stokTahminOzet(env, BASE, URUNLER) {
  try { const a = await stokAyar(env); if (!a.aktif || a.ozet === 'kapali' || (a.ozet === 'haftalik' && new Date().getUTCDay() !== 1)) return;
    const L = (await stokTahmin(env, BASE, URUNLER)).filter((x) => ['acil', 'yakinda'].includes(x.durum)); if (!L.length) return;
    await epostaOlay(env, 'stok_tahmin', { liste: L.slice(0, 150) }); } catch (e) {}
}

// Panel: /apps/stock-forecast GET|PUT
export async function stokTahminApi(req, env, p, j, BASE, URUNLER) {
  if (p !== '/apps/stock-forecast') return null;
  if (req.method === 'GET') return j({ data: { ayar: await stokAyar(env), satirlar: await stokTahmin(env, BASE, URUNLER) } });
  if (req.method !== 'PUT') return j({ hata: 'yöntem' }, 405);
  let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const a = await stokAyar(env), n = (x, min, max) => Math.max(min, Math.min(max, parseInt(x, 10) || 0));
  if (v.aktif !== undefined) a.aktif = !!v.aktif; if (v.tedarik_gun !== undefined) a.tedarik_gun = n(v.tedarik_gun, 0, 365); if (v.guvenlik_gun !== undefined) a.guvenlik_gun = n(v.guvenlik_gun, 0, 180); if (v.kapsama_gun !== undefined) a.kapsama_gun = n(v.kapsama_gun, 1, 365);
  if (v.ozet !== undefined) a.ozet = ['kapali', 'gunluk', 'haftalik'].includes(v.ozet) ? v.ozet : 'haftalik';
  if (v.tedarikci && typeof v.tedarikci === 'object') a.tedarikci = Object.fromEntries(Object.entries(v.tedarikci).filter(([k, g]) => /^[\w-]{1,30}$/.test(k) && g !== '' && g != null).map(([k, g]) => [k, n(g, 0, 365)]));
  if (v.ozel && typeof v.ozel === 'object') { for (const [k, o] of Object.entries(v.ozel).slice(0, 3000)) { const kk = String(k).slice(0, 200); if (!o) { delete a.ozel[kk]; continue; } const x = { min: n(o.min, 0, 100000), koli: n(o.koli, 0, 10000), yolda: n(o.yolda, 0, 100000), durdur: !!o.durdur }; if (!x.min && !x.koli && !x.yolda && !x.durdur) delete a.ozel[kk]; else a.ozel[kk] = x; } }
  await env.SIPARIS.put('app:stok', JSON.stringify(a)); return j({ data: a });
}
