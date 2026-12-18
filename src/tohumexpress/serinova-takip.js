// Serinova takibi: serinovashop.com'daki tüm ürünleri günde bir tur okur ve
// bir önceki turla karşılaştırır (kullanıcı isteği, 13 Aralık 2026):
//   - Satışa kapananlar: stoğu bitenler ve siteden kalkan ürün/seçenekler
//   - Yeniden açılanlar ve yeni ürünler/seçenekler
//   - Stok adedi değişenler
//   - Stoğu eşiğin (Panel › Ayarlar › Otomasyonlar › Serinova stok takibi) altına düşenler
//   - Bizdeki stokla çelişenler (bizde satışta ama Serinova'da tükenmiş; Serinova'da stokta ama bizde 0)
// Tur bitince fark varsa bildirim adresine "serinova_degisim" e-postası gider (günlük tedarikçi özeti açıkken o e-postada); son rapor KV'de (RAPOR).
// Otomatik stok (kullanıcı isteği, 18 Aralık 2026; ayar serinova_otomatik, varsayılan açık): tur güvenli bittiyse bizdeki Serinova
// seçeneklerinin stoğu Serinova'nın stoğuna eşitlenir (tükenen 0, yeniden gelen açılır). Serinova sitesi sık sık kısmen açılmadığı için
// tur eksik okunsa da okunan sayfalar uygulanır; okunamayan sayfaların ürünlerine ve (hata varken) kaybolan kalemlere dokunulmaz;
// ilk turda ve bir turda ürünlerimizin yarısından fazlası birden kapanacaksa uygulanmaz (raporda elle kontrol). Fiyata dokunulmaz.
// Stok adedi kaynağın kendi verisidir: seçeneksiz üründe sayfadaki data-stockamount, seçenekli üründe her seçeneğin
// /product/related-options cevabındaki product_stock_amount (sitenin seçim yaparken kullandığı uç; sepete dokunulmaz).
// Bir istekte açılabilecek dış bağlantı sınırlı: saatlik zamanlayıcıda her seferinde en fazla ISTEK okuma (aralarında ~1 sn); tur ~8 saatte biter.
// Güvenlik: turda önceki turun %80'inden az seçenek okunursa "kalkan" listesi raporlanmaz (site geçici olarak açılmamış olabilir).
import { katalogOku } from './katalog-api.js';
import { epostaOlay } from './eposta.js';
import { depoSayim, depolarOku } from './depo.js';

const SITE = 'https://www.serinovashop.com';
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; TohumExpressStokTakip)', 'Accept-Language': 'tr-TR,tr' };
export const DURUM = 'serinova-takip:durum', RAPOR = 'serinova-takip:rapor', ISTEK = 40, TUR_ARA = 20 * 36e5;

const htmlCoz = (s) => String(s || '').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// Ürün site haritasından /urun/ yolları
export function haritaYollari(x) {
  return [...new Set([...String(x || '').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => { try { return new URL(htmlCoz(m[1])).pathname; } catch (e) { return ''; } }).filter((y) => y.startsWith('/urun/')))];
}

// Ürün sayfası: kimlik, stok kodu, ad, fiyat, (seçeneksizse) stok ve seçenek grupları
export function sayfaCoz(h) {
  h = String(h || ''); const i = h.indexOf('pageParams = {product:'); if (i < 0) return null;
  const pp = h.slice(i, i + 3000), al = (k) => { const m = new RegExp(k + ':\\s*("(?:[^"\\\\]|\\\\.)*"|[-\\d.]+|null)').exec(pp); if (!m || m[1] === 'null') return null; try { return JSON.parse(m[1]); } catch (e) { return null; } };
  const id = al('id'), sku = al('sku'); if (!id) return null;
  const st = /data-stockamount=['"]?(-?[\d.]+)/.exec(h);
  const gruplar = h.split('data-group-id="').slice(1).map((p) => {
    const gid = (/^(\d+)/.exec(p) || [])[1], ops = [], gor = new Set();
    for (const m of p.matchAll(/data-option-id="(\d+)"\s+data-option-title="([^"]*)"/g)) if (!gor.has(m[1])) { gor.add(m[1]); ops.push({ id: m[1], ad: htmlCoz(m[2]) }); }
    return { id: gid, ops };
  }).filter((g) => g.id && g.ops.length);
  return { id: String(id), sku: String(sku || ''), ad: String(al('fullName') || ''), fiyat: +al('salePrice') || null, stok: st ? Math.max(0, Math.floor(+st[1])) : null, gruplar };
}

// related-options cevabındaki seçenekler → { sku: {ad, stok} }
export function secenekCoz(j) {
  const o = {}; for (const x of ((j && j.data && j.data.options) || [])) { const sku = String(x.product_sku || '').trim(); if (!sku) continue;
    o[sku] = { ad: String(x.product_name || x.variant_name || '').slice(0, 140), stok: Math.max(0, Math.floor(+x.product_stock_amount || 0)) }; }
  return o;
}

// Bir ürünün tüm satış kalemleri (seçeneksizse kendisi). Dönen: { kalem: {sku: {ad, stok, u}}, istek }
export async function urunOku(yol, al, gonder) {
  const s = sayfaCoz(await al(yol)); if (!s) throw new Error('çözülemedi ' + yol);
  const kalem = {}; let istek = 1;
  if (!s.gruplar.length) { if (s.sku) kalem[s.sku] = { ad: s.ad.slice(0, 140), stok: s.stok == null ? 0 : s.stok, u: yol }; return { kalem, istek }; }
  const [g0, g1] = s.gruplar;
  for (const op of g0.ops) {
    const b = new URLSearchParams([['selected_option_group_id', g0.id], ['next_option_group_id', g1 ? g1.id : ''], ['parent_product_id', s.id], ['selected_options[]', op.id]]);
    istek++; const c = secenekCoz(await gonder('/product/related-options', b.toString()));
    for (const [k, v] of Object.entries(c)) kalem[k] = { ...v, u: yol };
  }
  return { kalem, istek };
}

// Bizdeki Serinova ürünleri: stok kodu → { ad, stok } (KV kataloğu)
export function bizdekiler(K) {
  const M = {}; for (const [slug, u] of Object.entries(K || {})) { if (!u || !/serinova/i.test(String(u.marka || '') + ' ' + slug)) continue;
    const sec = Array.isArray(u.secenekler) ? u.secenekler : [];
    if (sec.length) for (const x of sec) { if (x && x.sku) M[x.sku] = { slug, a: slug + '|' + (x.deger || ''), ad: (u.ad || slug) + ' – ' + (x.deger || ''), stok: x.stok != null ? +x.stok : (x.var ? null : 0), aktif: u.aktif !== false }; }
    else if (u.sku) M[u.sku] = { slug, a: slug, ad: u.ad || slug, stok: u.stok != null ? +u.stok : null, aktif: u.aktif !== false }; }
  return M;
}

// İki tur arasındaki farklar ve bizimle çelişkiler (saf işlev; test edilebilir)
export function karsilastir(once, simdi, biz, esik, oncekiYollar, yollar, guvenli) {
  const ilk = !once || !Object.keys(once).length, ad = (s) => (biz[s] && biz[s].ad) || (simdi[s] || once[s] || {}).ad || s;
  const kapanan = [], acilan = [], yeni = [], degisen = [], esikAlti = [], celiski = [];
  if (!ilk) {
    for (const [s, x] of Object.entries(simdi)) { const o = once[s];
      if (!o) { yeni.push({ sku: s, ad: ad(s), d: `Yeni seçenek/ürün · ${x.stok} adet${biz[s] ? '' : ' · bizde yok'}` }); continue; }
      if (o.stok > 0 && x.stok <= 0) kapanan.push({ sku: s, ad: ad(s), d: `Tükendi (önceki ${o.stok} adet)` });
      else if (o.stok <= 0 && x.stok > 0) acilan.push({ sku: s, ad: ad(s), d: `Yeniden stokta · ${x.stok} adet` });
      else if (o.stok !== x.stok) degisen.push({ sku: s, ad: ad(s), d: `${o.stok} → ${x.stok} adet (${x.stok - o.stok > 0 ? '+' : ''}${x.stok - o.stok})` });
    }
    if (guvenli) for (const [s, o] of Object.entries(once)) if (!simdi[s]) kapanan.push({ sku: s, ad: ad(s), d: 'Serinova\'dan kaldırıldı' });
    const oy = new Set(oncekiYollar || []); for (const y of yollar || []) if (oy.size && !oy.has(y)) yeni.push({ sku: '', ad: y.replace(/^\/urun\//, ''), d: 'Yeni ürün sayfası · ' + SITE + y });
  }
  for (const [s, x] of Object.entries(simdi)) if (x.stok > 0 && x.stok <= esik) esikAlti.push({ sku: s, ad: ad(s), stok: x.stok, d: `${x.stok} adet${(once[s] && once[s].stok > esik) ? ' · bugün eşiğin altına indi' : ''}`, yeniDustu: !!(once[s] && once[s].stok > esik) });
  esikAlti.sort((a, b) => a.stok - b.stok);
  for (const [s, b] of Object.entries(biz)) { if (!b.aktif) continue; const x = simdi[s];
    if (!x) { if (guvenli) celiski.push({ sku: s, ad: b.ad, d: 'Serinova\'da bulunamadı, bizde satışta' }); continue; }
    if (x.stok <= 0 && b.stok !== 0) celiski.push({ sku: s, ad: b.ad, d: `Serinova'da tükendi, bizde ${b.stok == null ? 'satışta' : b.stok + ' adet'}` });
    else if (x.stok > 0 && b.stok === 0) celiski.push({ sku: s, ad: b.ad, d: `Serinova'da ${x.stok} adet, bizde 0` });
  }
  return { ilk, kapanan, acilan, yeni, degisen, esikAlti, celiski };
}

// Bizdeki stoğu Serinova'ya eşitlenecek kalemler (saf işlev). hataYol: bu turda okunamayan sayfalar (önceki bilgi, uygulanmaz)
export function eslesecek(simdi, biz, hataYol, guvenli) {
  const H = new Set(hataYol || []), S = [];
  for (const [s, b] of Object.entries(biz)) { const x = simdi[s]; if (x && H.has(x.u)) continue;
    const t = x ? Math.max(0, Math.floor(+x.stok || 0)) : guvenli && !H.size ? 0 : null; // sayfası okunamamış olabilir: hata varken kaybolan kaleme dokunulmaz
    if (t != null && b.stok !== t) S.push([b.a, t, { sku: s, ad: b.ad, d: `Stok ${b.stok == null ? '—' : b.stok} → ${t}` + (x ? (t === 0 ? ' (Serinova\'da tükendi)' : b.stok === 0 ? ' (yeniden satışta)' : '') : ' (Serinova\'dan kaldırıldı)') }]); }
  const kapa = S.filter((x) => x[1] === 0).length, n = Object.keys(biz).length;
  return { S, fazla: n > 0 && kapa > Math.max(10, n * 0.5) };
}

export async function serinovaUygula(env, BASE, simdi, hataYol, guvenli) {
  const { S, fazla } = eslesecek(simdi, bizdekiler(await katalogOku(env)), hataYol, guvenli);
  if (fazla) return { stok: [], onay: S.map((x) => x[2]), fazla: true };
  if (S.length) { const L = await depolarOku(env), d = L && [...L].filter((x) => x.aktif !== false && x.satis !== false && x.id !== 'bitkim').sort((x, y) => (+x.oncelik || 99) - (+y.oncelik || 99))[0];
    if (d) await depoSayim(env, BASE, S.map(([a, n]) => [a, n]), d.id, { ref: 'Serinova takibi', kim: 'Sistem (Serinova)' });
    else { const { stokAyarla } = await import('./katalog-api.js'); await stokAyarla(env, BASE, S.map(([a, n]) => [a, n]), 'esitle'); } }
  return { stok: S.map((x) => x[2]), onay: [] };
}

export async function serinovaTakip(env, opt = {}) {
  if (!env || !env.SIPARIS) return null;
  const f = opt.fetch || fetch, simdi = opt.simdi || Date.now();
  // Kaynağı yormamak için istekler arası bekleme; 429'da (çok istek) bekleyip en fazla iki kez yeniden dener
  const ara = opt.bekle ?? 900, uyu = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : null);
  const iste = async (y, init, oku) => { for (let d = 0; ; d++) { await uyu(ara); const r = await f(SITE + y, { ...init, signal: AbortSignal.timeout(20000) });
    if (r.ok) return oku(r); if (r.status === 429 && d < 2) { await uyu((ara || 1) * 6 * (d + 1)); continue; } throw new Error(y + ' ' + r.status); } };
  const al = (y) => iste(y, { headers: UA }, (r) => r.text());
  const gonder = (y, govde) => iste(y, { method: 'POST', body: govde, headers: { ...UA, 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', Referer: SITE + '/' } }, (r) => r.json());
  let D = (await env.SIPARIS.get(DURUM, { type: 'json' })) || {};
  if (!D.yollar || D.i >= D.yollar.length) {
    if (D.bitis && simdi - D.bitis < TUR_ARA && !opt.zorla) return null; // bugünün turu bitti
    if (!Object.keys(bizdekiler(await katalogOku(env))).length) { await env.SIPARIS.put(DURUM, JSON.stringify({ ...D, bitis: simdi, yok: true })); return null; } // Serinova ürünü olmayan site (ör. Toprak Karışımları)
    const y = haritaYollari(await al('/xml/sitemap_product_1.xml')); if (!y.length) return null;
    D = { yollar: y, i: 0, gorulen: {}, hata: [], onceki: D.gorulen || {}, oncekiYollar: D.sonYollar || [], basla: simdi };
  }
  let istek = 0;
  while (D.i < D.yollar.length && istek < (opt.istek || ISTEK)) {
    const y = D.yollar[D.i++];
    try { const r = await urunOku(y, al, gonder); istek += r.istek; Object.assign(D.gorulen, r.kalem); }
    catch (e) { istek++; D.hata.push(y); for (const [s, o] of Object.entries(D.onceki)) if (o.u === y) D.gorulen[s] = o; } // okunamayan ürün: önceki bilgi korunur, kalkan sayılmaz
  }
  if (D.i >= D.yollar.length) { // tur bitti
    const a = { ...(opt.ayar || {}) }, esik = Math.max(0, +(a.serinova_esik ?? 10) || 0);
    const biz = bizdekiler(await katalogOku(env)), n = Object.keys(D.gorulen).length, no = Object.keys(D.onceki).length;
    const guvenli = n > 0 && (!no || n >= no * 0.8) && D.hata.length <= Math.max(3, D.yollar.length * 0.1);
    const k = karsilastir(D.onceki, D.gorulen, biz, esik, D.oncekiYollar, D.yollar, guvenli);
    let u = { otomatik: false, stok: [], onay: [] };
    if (n > 0 && !k.ilk && a.serinova_otomatik !== false && opt.BASE) { try { u = { ...(await serinovaUygula(env, opt.BASE, D.gorulen, D.hata, guvenli)), otomatik: true }; const Y = new Set(u.stok.map((x) => x.sku)); k.celiski = k.celiski.filter((x) => !Y.has(x.sku)); } catch (e) { u.hata = String(e && e.message || e).slice(0, 200); } }
    const rapor = { tarih: new Date(simdi).toISOString(), urun: D.yollar.length, okunan: n, hata: D.hata.slice(0, 50), esik, guvenli, ...k, uygulanan: u };
    await env.SIPARIS.put(RAPOR, JSON.stringify(rapor));
    const var_ = k.kapanan.length || k.acilan.length || k.yeni.length || k.degisen.length || k.celiski.length || u.stok.length || u.onay.length || k.esikAlti.some((x) => x.yeniDustu) || (k.ilk && k.esikAlti.length);
    if (var_ && a.serinova_takip !== false) await (opt.bildir || ((v) => epostaOlay(env, 'serinova_degisim', v)))(rapor);
    D = { bitis: simdi, gorulen: D.gorulen, sonYollar: D.yollar };
  }
  await env.SIPARIS.put(DURUM, JSON.stringify(D));
  return D;
}
