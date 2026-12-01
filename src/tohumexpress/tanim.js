// Ürünler › Tanımlamalar (özel alanlar, iç etiketler, birimler, marka notları), Tedarikçiler, Satın alma, Stok sayımı, Sepet linki.
// KV "urun-tanim" { alanlar:[{ id, ad, tur:'metin'|'sayi'|'secim'|'coklu'|'evet', secenekler:[], birim, goster, filtre }], etiketler:[{ ad, renk }], birimler:[{ k, ad }] }
//    "tedarikciler" [{ id, ad, eposta, tel, sirket, kisi, vkn, vd, adres, not }]
//    "satinalma" [{ id, no, tedarikci, ref, durum:'taslak'|'onayli'|'kismi'|'teslim'|'iptal', kalemler:[{ anahtar, ad, adet, fiyat, kdv, teslim }], kargo:{ firma, takip, tarih }, not, tarih, gecmis:[] }]
//    "stok-sayim" [{ id, ad, yontem:'sayarak'|'filtre', filtre:{}, sifirla, kalemler:[{ anahtar, ad, beklenen, sayilan }], durum:'acik'|'tamam', tarih, tamam }]
// Alış fiyatları yalnız KV'de tutulur (depoya yazılmaz).
import { katalogOku, katalogYaz, urunDisa, stokAyarla } from './katalog-api.js';
import { depoStokEkle, depoSayim } from './depo.js';

const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
const kimlik = (on) => on + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase();
const VARS_BIRIM = [{ k: 'Lt', ad: 'Litre' }, { k: 'Kg', ad: 'Kilogram' }, { k: 'Gr', ad: 'Gram' }, { k: 'Adet', ad: 'Adet' }, { k: 'm', ad: 'Metre' }];
// varyantlar: [{ id, ad, gorunum:'dugme'|'renk'|'liste', degerler:[{ ad, renk }] }]; gruplar: [{ id, ad, baslik, urunler:[{ slug, etiket, renk }] }]
export async function tanimOku(env) { const t = (await env.SIPARIS.get('urun-tanim', 'json')) || {}; return { alanlar: t.alanlar || [], etiketler: t.etiketler || [], birimler: t.birimler && t.birimler.length ? t.birimler : VARS_BIRIM, markalar: t.markalar || {}, varyantlar: t.varyantlar || [], gruplar: t.gruplar || [] }; }

// Katalogdaki tüm ürün + seçenek anahtarları (sayım ve satın alma için)
function kalemListesi(BASE, K, f) {
  const out = [], sluglar = [...new Set([...Object.keys(BASE.urun), ...Object.keys(K).filter((k) => K[k] && K[k].yeni)])];
  for (const s of sluglar) { const u = urunDisa(s, BASE, K); if (!u) continue; const c = K[s] || {};
    if (f) { if (f.kategori && !(u.category === f.kategori || (u.subcategories || []).includes(f.kategori))) continue; if (f.marka && u.brand !== f.marka) continue; if (f.etiket && !(c.etiket || []).includes(f.etiket)) continue; if (f.tedarikci && c.tedarikci !== f.tedarikci) continue; if (f.yalniz_aktif && !u.active) continue; }
    for (const v of u.variants) out.push({ anahtar: s + (v.variant_name ? '|' + v.variant_name : ''), ad: u.name + (v.variant_name ? ' – ' + v.variant_name : ''), barkod: v.barcode || '', sku: v.sku || '', stok: v.stock ?? null, fiyat: v.price, img: v.image || u.image || '' }); }
  return out;
}

// Site: /sepet/l?u=slug:adet,slug|seçenek:adet&k=KUPON  → sepeti doldurur ve ödeme sayfasına götürür (kaynak: sepet linki)
export async function sepetLinki(req, env) {
  const u = new URL(req.url), L = String(u.searchParams.get('u') || '').split(',').map((x) => { const i = x.lastIndexOf(':'); return i > 0 ? [decodeURIComponent(x.slice(0, i)).slice(0, 200), Math.max(1, Math.min(999, parseInt(x.slice(i + 1), 10) || 1))] : [decodeURIComponent(x).slice(0, 200), 1]; }).filter((x) => /^[\w-]+(\|.+)?$/.test(x[0])).slice(0, 30);
  const k = String(u.searchParams.get('k') || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24), kay = String(u.searchParams.get('s') || 'sepet_linki').replace(/[^\w-]/g, '').slice(0, 40);
  const lid = String(u.searchParams.get('l') || '').replace(/[^\w]/g, '').slice(0, 20); if (lid && env && env.SIPARIS) { try { const ip = (req.headers.get('cf-connecting-ip') || '0').split(':').slice(0, 4).join(':'), hk = 'sl-ip:' + lid + ':' + ip; if (!(await env.SIPARIS.get(hk))) { await env.SIPARIS.put(hk, '1', { expirationTtl: 86400 }); await env.SIPARIS.put('sl-tik:' + lid, String((+(await env.SIPARIS.get('sl-tik:' + lid)) || 0) + 1)); } } catch (e) {} }
  const v = JSON.stringify({ L, k }).replace(/</g, '\\u003c');
  return new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sepetiniz hazırlanıyor</title></head><body style="font-family:system-ui,sans-serif;padding:40px;text-align:center;color:#334">Sepetiniz hazırlanıyor…
<script>(function(){var v=${v};try{if(v.L.length)sessionStorage.setItem('teSepet',JSON.stringify(v.L));if(v.k)sessionStorage.setItem('teKuponOn',v.k)}catch(e){}location.replace('/odeme?utm_source=${kay}&utm_medium=cart_link${lid ? '&utm_campaign=' + lid : ''}')})();</script></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function tanimApi(req, env, p, j, BASE, kim) {
  if (!/^\/(product-definitions|suppliers|purchases|stock-counts|catalog-items|catalog-links)(\/|$)/.test(p)) return null;
  let v = {}; if (['POST', 'PATCH', 'PUT'].includes(req.method)) { const t = await req.text(); if (t) { try { v = JSON.parse(t); } catch (e) { return j({ hata: 'biçim' }, 400); } } }
  const yapan = kim ? (kim.panel ? 'Panel' : (kim.ad || 'API')) : 'Panel', simdi = new Date().toISOString();
  // ---- tanımlamalar
  if (p === '/product-definitions' && req.method === 'GET') return j({ data: await tanimOku(env) });
  if (p === '/product-definitions' && req.method === 'PUT') {
    const T = await tanimOku(env);
    if (Array.isArray(v.alanlar)) T.alanlar = v.alanlar.slice(0, 40).map((a) => ({ id: String(a.id || '').replace(/[^\w-]/g, '').slice(0, 30) || kimlik('A'), ad: temiz(a.ad, 60), tur: ['metin', 'sayi', 'secim', 'coklu', 'evet'].includes(a.tur) ? a.tur : 'metin', secenekler: (Array.isArray(a.secenekler) ? a.secenekler : []).map((x) => temiz(x, 60)).filter(Boolean).slice(0, 40), birim: temiz(a.birim, 12), goster: a.goster !== false, filtre: !!a.filtre })).filter((a) => a.ad);
    if (Array.isArray(v.etiketler)) T.etiketler = v.etiketler.slice(0, 80).map((x) => ({ ad: temiz(x.ad, 40), renk: /^#[0-9a-f]{6}$/i.test(x.renk || '') ? x.renk : '#64748b' })).filter((x) => x.ad);
    if (Array.isArray(v.birimler)) T.birimler = v.birimler.slice(0, 20).map((x) => ({ k: temiz(x.k, 10), ad: temiz(x.ad, 30) })).filter((x) => x.k);
    if (Array.isArray(v.varyantlar)) T.varyantlar = v.varyantlar.slice(0, 80).map((x) => ({ id: String(x.id || '').replace(/[^\w-]/g, '').slice(0, 30) || kimlik('V'), ad: temiz(x.ad, 60), gorunum: ['dugme', 'renk', 'liste'].includes(x.gorunum) ? x.gorunum : 'dugme', degerler: (Array.isArray(x.degerler) ? x.degerler : []).slice(0, 100).map((d) => ({ ad: temiz(d.ad, 40), renk: /^#[0-9a-f]{6}$/i.test(d.renk || '') ? d.renk : undefined })).filter((d) => d.ad) })).filter((x) => x.ad);
    if (Array.isArray(v.gruplar)) T.gruplar = v.gruplar.slice(0, 200).map((x) => ({ id: String(x.id || '').replace(/[^\w-]/g, '').slice(0, 30) || kimlik('G'), ad: temiz(x.ad, 80), baslik: temiz(x.baslik, 40) || 'Diğer seçenekler', urunler: (Array.isArray(x.urunler) ? x.urunler : []).slice(0, 30).map((u) => ({ slug: String(u.slug || '').replace(/[^\w-]/g, '').slice(0, 120), etiket: temiz(u.etiket, 40), renk: /^#[0-9a-f]{6}$/i.test(u.renk || '') ? u.renk : undefined })).filter((u) => u.slug) })).filter((x) => x.ad && x.urunler.length);
    if (v.markalar && typeof v.markalar === 'object') T.markalar = Object.fromEntries(Object.entries(v.markalar).slice(0, 300).map(([a, b]) => [temiz(a, 80), { not: temiz(b && b.not, 300), web: temiz(b && b.web, 200) }]));
    await env.SIPARIS.put('urun-tanim', JSON.stringify(T)); return j({ data: T });
  }
  if (p === '/product-definitions/brand-rename' && req.method === 'POST') { const eski = temiz(v.from, 80), yeni = temiz(v.to, 80); if (!eski || !yeni) return j({ hata: 'Eski ve yeni marka adını yazın.' }, 422); const K = await katalogOku(env); let n = 0;
    for (const s of [...new Set([...Object.keys(BASE.urun), ...Object.keys(K)])]) { const u = urunDisa(s, BASE, K); if (u && u.brand === eski) { (K[s] = K[s] || {}).marka = yeni; K[s].guncelleme = simdi; n++; } } if (n) await katalogYaz(env, K);
    const T = await tanimOku(env); if (T.markalar[eski]) { T.markalar[yeni] = T.markalar[eski]; delete T.markalar[eski]; await env.SIPARIS.put('urun-tanim', JSON.stringify(T)); } return j({ data: { degisen: n } }); }
  // ---- kayıtlı sepet linkleri: [{ id, ad, kalemler:[[anahtar, adet]], kupon, kaynak, olusturma, tik }]
  if (p === '/catalog-links' && req.method === 'GET') { const L = (await env.SIPARIS.get('sepet-linkleri', 'json')) || []; const S = await Promise.all(L.map((x) => env.SIPARIS.get('sl-tik:' + x.id))); return j({ data: L.map((x, i) => ({ ...x, tik: +S[i] || 0 })).reverse() }); }
  if (p === '/catalog-links' && req.method === 'POST') { const L = (await env.SIPARIS.get('sepet-linkleri', 'json')) || []; const x = { id: 'L' + Date.now().toString(36), ad: temiz(v.ad, 80) || 'Sepet linki', kalemler: (Array.isArray(v.kalemler) ? v.kalemler : []).slice(0, 30).map((k) => [temiz(k[0], 200), Math.max(1, Math.min(999, parseInt(k[1], 10) || 1))]).filter((k) => k[0]), kupon: temiz(v.kupon, 24).toUpperCase(), kaynak: String(v.kaynak || 'sepet_linki').replace(/[^\w-]/g, '').slice(0, 40) || 'sepet_linki', olusturma: simdi, yapan };
    if (!x.kalemler.length) return j({ hata: 'En az bir ürün ekleyin.' }, 422); L.push(x); await env.SIPARIS.put('sepet-linkleri', JSON.stringify(L.slice(-300))); return j({ data: x }, 201); }
  { const ml = p.match(/^\/catalog-links\/(L[\w]{2,20})$/); if (ml && req.method === 'DELETE') { const L = ((await env.SIPARIS.get('sepet-linkleri', 'json')) || []).filter((x) => x.id !== ml[1]); await env.SIPARIS.put('sepet-linkleri', JSON.stringify(L)); return j({ data: { silindi: ml[1] } }); } }
  if (p === '/catalog-items' && req.method === 'GET') { const u = new URL(req.url), K = await katalogOku(env), f = {}; for (const k of ['kategori', 'marka', 'etiket', 'tedarikci']) if (u.searchParams.get(k)) f[k] = u.searchParams.get(k); return j({ data: kalemListesi(BASE, K, Object.keys(f).length ? f : null) }); }
  // ---- tedarikçiler
  const TD = (await env.SIPARIS.get('tedarikciler', 'json')) || [];
  const tdAl = (x, e) => { const t = { ...(e || {}) }; for (const [k, n] of [['ad', 120], ['eposta', 160], ['tel', 30], ['sirket', 160], ['kisi', 120], ['vkn', 11], ['vd', 80], ['adres', 400], ['not', 500]]) if (x[k] != null) t[k] = temiz(x[k], n); return t.ad ? { t } : { hata: 'Tedarikçi adını yazın.' }; };
  if (p === '/suppliers' && req.method === 'GET') return j({ data: TD });
  if (p === '/suppliers' && req.method === 'POST') { const r = tdAl(v); if (r.hata) return j({ hata: r.hata }, 422); r.t.id = kimlik('T'); r.t.olusturma = simdi; TD.push(r.t); await env.SIPARIS.put('tedarikciler', JSON.stringify(TD.slice(-300))); return j({ data: r.t }, 201); }
  let m = p.match(/^\/suppliers\/([\w-]{2,30})$/);
  if (m) { const i = TD.findIndex((x) => x.id === m[1]); if (i < 0) return j({ hata: 'Tedarikçi bulunamadı.' }, 404);
    if (req.method === 'PATCH') { const r = tdAl(v, TD[i]); if (r.hata) return j({ hata: r.hata }, 422); TD[i] = r.t; await env.SIPARIS.put('tedarikciler', JSON.stringify(TD)); return j({ data: r.t }); }
    if (req.method === 'DELETE') { TD.splice(i, 1); await env.SIPARIS.put('tedarikciler', JSON.stringify(TD)); return j({ data: { silindi: m[1] } }); } }
  // ---- satın alma
  const SA = (await env.SIPARIS.get('satinalma', 'json')) || [];
  const saKaydet = () => env.SIPARIS.put('satinalma', JSON.stringify(SA.slice(-500)));
  const saAl = (x, e) => { const s = { ...(e || {}) };
    if (x.tedarikci != null) s.tedarikci = String(x.tedarikci).replace(/[^\w-]/g, '').slice(0, 30); if (x.ref != null) s.ref = temiz(x.ref, 60); if (x.not != null) s.not = temiz(x.not, 1000);
    if (x.kargo) s.kargo = { firma: temiz(x.kargo.firma, 60), takip: temiz(x.kargo.takip, 60), tarih: x.kargo.tarih && !isNaN(Date.parse(x.kargo.tarih)) ? new Date(x.kargo.tarih).toISOString() : null };
    if (Array.isArray(x.kalemler)) s.kalemler = x.kalemler.slice(0, 300).map((k) => ({ anahtar: temiz(k.anahtar, 200), ad: temiz(k.ad, 200), adet: Math.max(1, parseInt(k.adet, 10) || 1), fiyat: Math.max(0, yuv(String(k.fiyat ?? 0).replace(',', '.'))), kdv: [0, 1, 10, 20].includes(+k.kdv) ? +k.kdv : 20, teslim: Math.max(0, parseInt((e && (e.kalemler || []).find((y) => y.anahtar === k.anahtar) || {}).teslim, 10) || 0) })).filter((k) => k.anahtar);
    if (!s.tedarikci || !TD.some((t) => t.id === s.tedarikci)) return { hata: 'Tedarikçi seçin.' }; if (!s.kalemler || !s.kalemler.length) return { hata: 'En az bir ürün ekleyin.' };
    const ara = s.kalemler.reduce((t, k) => t + k.adet * k.fiyat, 0), kdv = s.kalemler.reduce((t, k) => t + k.adet * k.fiyat * k.kdv / 100, 0); s.ara = yuv(ara); s.kdv = yuv(kdv); s.toplam = yuv(ara + kdv); return { s }; };
  if (p === '/purchases' && req.method === 'GET') return j({ data: SA.slice().reverse() });
  if (p === '/purchases' && req.method === 'POST') { const r = saAl(v); if (r.hata) return j({ hata: r.hata }, 422); r.s.id = kimlik('S'); r.s.no = 'SA-' + String(SA.length + 1).padStart(4, '0'); r.s.durum = v.onayla ? 'onayli' : 'taslak'; r.s.tarih = simdi; r.s.gecmis = [{ t: simdi, m: v.onayla ? 'Oluşturuldu ve onaylandı' : 'Taslak olarak kaydedildi', k: yapan }]; SA.push(r.s); await saKaydet(); return j({ data: r.s }, 201); }
  m = p.match(/^\/purchases\/([\w-]{2,30})(\/(approve|receive|cancel))?$/);
  if (m) { const s = SA.find((x) => x.id === m[1]); if (!s) return j({ hata: 'Satın alma bulunamadı.' }, 404);
    if (!m[3] && req.method === 'GET') return j({ data: s });
    if (!m[3] && req.method === 'PATCH') { if (!['taslak', 'onayli'].includes(s.durum)) return j({ hata: 'Teslim alınmaya başlanan satın alma düzenlenemez.' }, 422); const r = saAl(v, s); if (r.hata) return j({ hata: r.hata }, 422); Object.assign(s, r.s); s.gecmis.push({ t: simdi, m: 'Düzenlendi', k: yapan }); await saKaydet(); return j({ data: s }); }
    if (!m[3] && req.method === 'DELETE') { if (s.durum !== 'taslak') return j({ hata: 'Yalnız taslak silinebilir; onaylıyı iptal edin.' }, 422); SA.splice(SA.indexOf(s), 1); await saKaydet(); return j({ data: { silindi: s.id } }); }
    if (m[3] === 'approve' && req.method === 'POST') { if (s.durum !== 'taslak') return j({ hata: 'Zaten onaylı.' }, 422); s.durum = 'onayli'; s.gecmis.push({ t: simdi, m: 'Onaylandı: sipariş tedarikçiye verildi', k: yapan }); await saKaydet(); return j({ data: s }); }
    if (m[3] === 'cancel' && req.method === 'POST') { if (['teslim', 'iptal'].includes(s.durum)) return j({ hata: 'Bu satın alma iptal edilemez.' }, 422); s.durum = 'iptal'; s.gecmis.push({ t: simdi, m: 'İptal edildi', k: yapan }); await saKaydet(); return j({ data: s }); }
    if (m[3] === 'receive' && req.method === 'POST') { if (!['onayli', 'kismi'].includes(s.durum)) return j({ hata: 'Önce satın almayı onaylayın.' }, 422);
      const G = []; for (const x of Array.isArray(v.kalemler) ? v.kalemler : []) { const k = s.kalemler.find((y) => y.anahtar === x.anahtar); const n = Math.max(0, Math.min(k ? k.adet - k.teslim : 0, parseInt(x.adet, 10) || 0)); if (k && n) { k.teslim += n; G.push([k.anahtar, n]); } }
      if (!G.length) return j({ hata: 'Teslim alınacak adet girin.' }, 422);
      await depoStokEkle(env, BASE, G, v.depo ? temiz(v.depo, 30) : null, { tur: 'satin_alma', ref: s.no || s.id, kim: yapan }); s.durum = s.kalemler.every((k) => k.teslim >= k.adet) ? 'teslim' : 'kismi';
      s.gecmis.push({ t: simdi, m: 'Teslim alındı: ' + G.map(([a, n]) => n + ' × ' + ((s.kalemler.find((y) => y.anahtar === a) || {}).ad || a)).join(', ') + ' (stoğa eklendi)', k: yapan }); await saKaydet(); return j({ data: s }); } }
  // ---- stok sayımı
  const SS = (await env.SIPARIS.get('stok-sayim', 'json')) || [];
  const ssKaydet = () => env.SIPARIS.put('stok-sayim', JSON.stringify(SS.slice(-200)));
  if (p === '/stock-counts' && req.method === 'GET') return j({ data: SS.slice().reverse().map(({ kalemler, ...x }) => ({ ...x, kalem: kalemler.length, sayilan: kalemler.filter((k) => k.sayilan != null).length })) });
  if (p === '/stock-counts' && req.method === 'POST') { const K = await katalogOku(env), yon = v.yontem === 'filtre' ? 'filtre' : 'sayarak', f = {}; if (v.filtre) for (const k of ['kategori', 'marka', 'etiket', 'tedarikci']) if (v.filtre[k]) f[k] = temiz(v.filtre[k], 80);
    const L = yon === 'filtre' ? kalemListesi(BASE, K, { ...f, yalniz_aktif: false }).map((x) => ({ anahtar: x.anahtar, ad: x.ad, barkod: x.barkod, beklenen: x.stok, sayilan: null })) : [];
    if (yon === 'filtre' && !L.length) return j({ hata: 'Filtreye uyan ürün yok.' }, 422);
    const x = { id: kimlik('C'), ad: temiz(v.ad, 120) || 'Stok sayımı – ' + new Date().toLocaleDateString('tr-TR'), yontem: yon, filtre: f, sifirla: !!v.sifirla, depo: v.depo ? temiz(v.depo, 30) : null, kalemler: L, durum: 'acik', tarih: simdi, yapan }; SS.push(x); await ssKaydet(); return j({ data: x }, 201); }
  m = p.match(/^\/stock-counts\/([\w-]{2,30})(\/(complete))?$/);
  if (m) { const x = SS.find((y) => y.id === m[1]); if (!x) return j({ hata: 'Sayım bulunamadı.' }, 404);
    if (!m[3] && req.method === 'GET') return j({ data: x });
    if (!m[3] && req.method === 'PATCH') { if (x.durum !== 'acik') return j({ hata: 'Tamamlanan sayım değiştirilemez.' }, 422); const K = await katalogOku(env), T = kalemListesi(BASE, K, null);
      for (const k of Array.isArray(v.kalemler) ? v.kalemler.slice(0, 2000) : []) { const n = k.sayilan === null || k.sayilan === '' ? null : Math.max(0, parseInt(k.sayilan, 10) || 0); let s = x.kalemler.find((y) => y.anahtar === k.anahtar);
        if (!s) { const t = T.find((y) => y.anahtar === k.anahtar); if (!t) continue; s = { anahtar: t.anahtar, ad: t.ad, barkod: t.barkod, beklenen: t.stok, sayilan: null }; x.kalemler.push(s); } s.sayilan = n; }
      await ssKaydet(); return j({ data: x }); }
    if (!m[3] && req.method === 'DELETE') { if (x.durum !== 'acik') return j({ hata: 'Tamamlanan sayım silinemez.' }, 422); SS.splice(SS.indexOf(x), 1); await ssKaydet(); return j({ data: { silindi: x.id } }); }
    if (m[3] === 'complete' && req.method === 'POST') { if (x.durum !== 'acik') return j({ hata: 'Sayım zaten tamamlandı.' }, 422);
      const G = x.kalemler.filter((k) => k.sayilan != null || (x.sifirla && x.yontem === 'filtre')).map((k) => [k.anahtar, k.sayilan ?? 0]); if (!G.length) return j({ hata: 'Sayılan ürün yok.' }, 422);
      const R = await depoSayim(env, BASE, G, x.depo, { ref: x.id, kim: yapan }); x.durum = 'tamam'; x.tamam = simdi; x.sonuc = { guncellenen: R.length, fark: R.filter((r) => (r.once ?? null) !== r.sonra).length }; await ssKaydet(); return j({ data: x }); } }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
