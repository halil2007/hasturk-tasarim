// Bahçe Kulesi eşitleme (bahcekulesi.com): Bahçe Kulesi markalı sebze yatakları, dikey tarım kuleleri ve balkon ürünlerinin
// fiyat ve stoğu her gün tedarikçinin sitesiyle 3 sitede (Tohum Express, HasTürk, Tarım Dünyası) aynı yapılır
// (kullanıcı isteği, 27 Aralık 2026: "sistemi kur, her gün tara, 3 sitede aynı olacak").
//   - Kapsam: yalnız veri/bahcekulesi/eslesme.json'daki sabit kimlikler (62 ürün / 122 seçenek). Fide, toprak, raf, masa, kemer,
//     kümes ve sera ürünlerine bakılmaz; eşleşme tablosunda olmayan hiçbir ürüne dokunulmaz.
//   - Kaynak: ürün sayfasındaki <script type="application/json" id="pd"> (ya da "tpd") verisi; p fiyat, s indirimli fiyat (yoksa 0),
//     v[] seçenekler (c seçim, p, s, st stokta). Fiyatlar KDV dahil. SKU yok: eşleşme sayfa adresi + ürün kimliği + seçenek adı.
//   - Fiyat: tek ürün fiyatı (0 < s < p ise s, değilse p). Sepetteki "2. ürüne %10" / "Aralık İndirimi" ve havale %5 dikkate alınmaz.
//     Tohum Express: fiyat yazılır, üstü çizili fiyat yeni fiyattan büyük değilse kaldırılır.
//     HasTürk / Tarım Dünyası (ikas): bugünkü gibi indirimli fiyat (discountPrice) varsa o, yoksa satış fiyatı karşılaştırılır;
//     fark varsa yazılır: onların sayfasında üstü çizili fiyat varsa sellPrice = çizili, discountPrice = fiyat; yoksa sellPrice = fiyat,
//     discountPrice yok. Müşterinin ödediği fiyat zaten aynıysa dokunulmaz. Kampanyalar (Kazı Kazan vb.) ikas'ta ayrıdır, dokunulmaz.
//   - Stok: onlarda tükendi ("st" false ya da "yakında"): 3 sitede stok 0, satış kapalı (ikas'ta stoksuz satış da kapatılır).
//     Yeniden stokta: yalnız bu iş kapattıysa (DURUM.kapatilan) önceki stokla (yoksa ACIK_STOK) yeniden açılır.
//   - Onlarda yeni ürün/seçenek (yatak, dikey tarım, balkon kategorileri): yalnız raporlanır, bir kez e-postalanır; otomatik eklenmez.
//     Toprak/cocopeat/fide içeren "Set"ler eklenmez ve raporlanmaz (sahibinin kuralı, 30 Aralık 2026).
//   - Onlarda kaldırılan ürün (sayfa 404 / seçenek yok): raporlanır; tur güvenliyse ve az sayıdaysa kapatılır.
// Güvenlik: eşleşen sayfaların %80'inden azı okunursa ya da %10'undan fazlası çözümlenemezse tur hiçbir şey yazmaz; fiyat 3 katından
// fazla ya da üçte birinden aza değişecekse uygulanmaz, "onay" listesine düşer; bir mağazada eşleşen seçeneklerin yarısından fazlası
// birden kapanacaksa o mağazaya hiçbir şey yazılmaz. Her yazımdan önce güncel değerler yeniden okunur, sonra geri okunup doğrulanır.
// Zamanlama: 5 dakikalık zamanlayıcı. Her gün TSİ 05.00'ten sonra tur başlar; her çağrıda en fazla ISTEK sayfa (aralarında ~1,2 sn),
// tarama bitince her çağrıda bir mağaza. İlk turlar yalnız rapor: uygulama panelden açılır (AYAR_BK.uygula).
// Uyarılar (olay "bahcekulesi_uyari", panel bildirim adresine, aynı sorun için 12 saatte en çok bir kez): tarama başarısız / az sayfa,
// ikas yazımı-girişi-doğrulaması başarısız, 26 saattir başarılı tur yok, güvenlik durdurması, yeni ürün, onay bekleyen fiyat.
// Panel: Ayarlar › Otomasyonlar › HasTürk ve Tarım Dünyası stok eşitleme › Bahçe Kulesi eşitleme. Yalnız tohumexpress.com'da çalışır (TE_MI).
import ESLESME from '../../veri/bahcekulesi/eslesme.json' with { type: 'json' };
import { katalogOku, katalogYaz } from './katalog-api.js';
import { ikasIstemci, AYAR, TE_MI } from './ikas-esitle.js';
import { urunKaydet, DEPO } from './fide-ikas.js';
import { epostaOlay } from './eposta.js';
export { TE_MI };

const SITE = 'https://www.bahcekulesi.com', HARITA = '/sitemap-bahcekulesi.xml';
const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', 'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.5', Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' };
export const DURUM = 'bahcekulesi-esitle:durum', RAPOR = 'bahcekulesi-esitle:rapor', AYAR_BK = 'bahcekulesi-esitle:ayar', UYARI = 'bahcekulesi-esitle:uyari';
export const ISTEK = 30, ARA_MS = 1200, ACIK_STOK = 250, BASLA_SAAT = 5, MIN_OKUMA = 0.8, MAX_BOZUK = 0.1, MAX_KALKAN = 0.1, ORAN = 3;
const GECIKME = 26 * 36e5, UYARI_ARA = 12 * 36e5, YENIDEN = 2 * 36e5, SINIR = 60;
export const MAGAZALAR = [{ k: 'hasturk', store: 'hasturkgubre', ad: 'HasTürk' }, { k: 'td', store: 'hasturktarimdunyasi', ad: 'Tarım Dünyası' }];

// Eşleşme tablosu (sıkıştırılmış): { a: anahtar, url, id, sec, ad, te: { slug, deger }, hasturk: { productId, variantId }, td }
export const ESLES = (ESLESME.eslesme || []).map((x) => ({ a: x.anahtar, url: x.bk.url, id: x.bk.id, sec: String(x.bk.secenek || ''), ad: x.bk.ad + (x.bk.secenek ? ' / ' + x.bk.secenek : ''), te: x.te, hasturk: x.hasturk, td: x.td }));
const esYollar = (E) => [...new Set(E.map((x) => x.url))];

// ---- Okuma ----
export const tekFiyat = (p, s) => (s > 0 && s < p ? s : p);
export const ciziliFiyat = (p, s) => (s > 0 && s < p ? p : null);
// Ürün sayfası → { id, ad, p, s, soon, kat, sec: [{ c, p, s, st }] } (çözümlenemezse null)
export function sayfaOku(h) {
  const m = /<script type="application\/json" id="t?pd">([\s\S]*?)<\/script>/.exec(String(h || ''));
  if (!m) return null;
  let d; try { d = JSON.parse(m[1]); } catch (e) { return null; }
  if (!d || typeof d !== 'object' || !d.id || !Array.isArray(d.v) || !d.v.length) return null;
  const sec = d.v.map((v) => ({ c: Object.values((v && v.c) || {}).map(String).join(' / '), p: Number(v && v.p), s: Number(v && v.s) || 0, st: !!v && v.st === true }));
  if (sec.some((x) => !Number.isFinite(x.p))) return null;
  let kirinti = [];
  for (const mm of h.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    try { const x = JSON.parse(mm[1]); if (x && x['@type'] === 'BreadcrumbList') kirinti = (x.itemListElement || []).map((i) => String((i && i.name) || '')); } catch (e) {}
  }
  return { id: String(d.id), ad: String(d.n || '').slice(0, 160), p: Number(d.p) || 0, s: Number(d.s) || 0, soon: !!d.soon, kat: kirinti.slice(1, -1).join(' > ').slice(0, 120), sec };
}
export const haritaYollari = (x) => [...new Set([...String(x || '').matchAll(/<loc>\s*https:\/\/www\.bahcekulesi\.com(\/product-page\/[^<\s]+)\s*<\/loc>/g)].map((m) => m[1]))];
// Kapsamdaki kategoriler (kırıntı): sebze yatakları, çiçeklik, bitki destek, balkon, dikey tarım, evde tarım hazır setleri
export const kapsamda = (kat) => /sebze yatak|çiçeklik|bitki destek|balkon bahçe|dikey tarım|evde tarım/.test(String(kat || '').toLocaleLowerCase('tr'));
export const setMi = (ad) => /\bset\b/i.test(String(ad || ''));

// Bir eşleşme satırının tedarikçi hedefi: { durum: ok|kalkti|okunamadi, fiyat, cizili, stokta, neden }
export function hedefBul(e, S) {
  const s = S && S[e.url];
  if (!s || s.d === 'hata' || s.d === 'bozuk') return { durum: 'okunamadi' };
  if (s.d === 'yok') return { durum: 'kalkti', neden: 'sayfa kaldırılmış' };
  const v = s.v;
  if (v.id !== e.id) return { durum: 'okunamadi', neden: 'sayfadaki ürün kimliği değişmiş' };
  const x = v.sec.find((y) => y.c === e.sec);
  if (!x) return { durum: 'kalkti', neden: 'seçenek sayfada yok' };
  const fiyat = tekFiyat(x.p, x.s);
  return { durum: 'ok', fiyat: !v.soon && fiyat > 1 ? fiyat : null, cizili: !v.soon && fiyat > 1 ? ciziliFiyat(x.p, x.s) : null, stokta: x.st && !v.soon };
}

// ---- Karar (bir seçenek) ----
// cur: { fiyat (müşterinin ödediği), stok, acik }; h: hedefBul sonucu; kap: bu işin kapattığı kayıt { stok, sio } ya da undefined
export function karar(cur, h, kap, { kalkanUyg = true } = {}) {
  const r = {}; if (!h || h.durum === 'okunamadi') return r;
  if (h.durum === 'ok' && h.fiyat > 1 && !(Math.abs(+cur.fiyat - h.fiyat) < 0.5)) {
    const o = h.fiyat / +cur.fiyat;
    if (!(+cur.fiyat > 0) || o > ORAN || o < 1 / ORAN) r.onay = { once: cur.fiyat ?? null, yeni: h.fiyat };
    else r.fiyat = { once: +cur.fiyat, yeni: h.fiyat, cizili: h.cizili };
  }
  const kapali = h.durum === 'kalkti' ? kalkanUyg : !h.stokta;
  if (kapali && cur.acik) r.kapat = { once: cur.stok ?? null };
  if (h.durum === 'ok' && h.stokta && !cur.acik) { if (kap) r.ac = { yeni: +kap.stok > 0 ? +kap.stok : ACIK_STOK }; else r.bizdeKapali = true; }
  if (h.durum === 'ok' && h.stokta && cur.acik && kap) r.unut = true; // elle açılmış: kapatma kaydı silinir
  return r;
}
const fiyatYazi = (f) => `fiyat ${f.once} → ${f.yeni} TL${f.cizili ? ` (üstü çizili ${f.cizili})` : ''}`;
const ozet = (r, h) => [r.fiyat && fiyatYazi(r.fiyat), r.kapat && `stok ${r.kapat.once ?? '–'} → 0 (${h.durum === 'kalkti' ? 'bahcekulesi.com\'da yok: ' + (h.neden || '') : 'bahcekulesi.com\'da tükendi'})`, r.ac && `yeniden stokta, stok ${r.ac.yeni}`].filter(Boolean).join('; ');

// Mağaza planı (ortak): satirlar [{ e, cur, ref }] → { is, onay, bizdeKapali, eslesen, kapanacak, durdur }
export function plan(satirlar, H, kapatilan = {}, { kalkanUyg = true } = {}) {
  const is = [], onay = [], bizdeKapali = [], unut = []; let eslesen = 0, kapanacak = 0;
  for (const s of satirlar) {
    const h = H[s.e.a]; if (!h || h.durum === 'okunamadi') continue;
    eslesen++;
    const r = karar(s.cur, h, kapatilan[s.e.a], { kalkanUyg });
    if (r.onay) onay.push({ a: s.e.a, ad: s.e.ad, d: `fiyat ${r.onay.once ?? '–'} → ${r.onay.yeni} TL (çok büyük fark, uygulanmadı)` });
    if (r.bizdeKapali) bizdeKapali.push({ a: s.e.a, ad: s.e.ad, d: 'bahcekulesi.com\'da stokta, bizde kapalı (elle kapatılmış; dokunulmadı)' });
    if (r.unut) unut.push(s.e.a);
    if (r.kapat) kapanacak++;
    if (r.fiyat || r.kapat || r.ac) is.push({ ...s, r, d: ozet(r, h) });
  }
  if (eslesen >= 10 && kapanacak > eslesen / 2) return { is: [], onay, bizdeKapali, unut, eslesen, kapanacak, durdur: `${kapanacak} seçenek birden kapanacaktı (eşleşen ${eslesen}); güvenlik için bu mağazaya hiçbir şey yazılmadı` };
  return { is, onay, bizdeKapali, unut, eslesen, kapanacak, durdur: null };
}

// ---- Tohum Express (KV katalog) ----
function teSecenekler(slug, BASE, c) {
  if (c.secenekler) return c.secenekler.map((x) => ({ ...x }));
  const bv = BASE.vary && BASE.vary[slug]; if (!bv) return null;
  return bv.v.map(([d, f, e, st, im]) => { const k = (BASE.kimlik || {})[slug + '|' + d] || {}; return { deger: d, fiyat: f, eski: e, stok: null, var: !!st, img: im, id: k.id || null, sku: k.sku || '', barkod: k.barkod || '' }; });
}
// Seçeneğin şimdiki hali: { fiyat, eski, stok, acik } (bulunamazsa null)
export function teOku(K, BASE, te) {
  const b = ((BASE && BASE.urun) || {})[te.slug], c = K[te.slug] || {};
  if (!b && !c.yeni) return null;
  if (te.deger) { const L = teSecenekler(te.slug, BASE, c), y = L && L.find((x) => x.deger === te.deger); if (!y) return null; return { fiyat: +y.fiyat, eski: y.eski ?? null, stok: y.stok ?? null, acik: y.stok != null ? y.stok > 0 : !!y.var }; }
  const stok = c.stok ?? null;
  return { fiyat: +(c.fiyat ?? (b ? b[2] : NaN)), eski: c.eski !== undefined ? c.eski : b ? b[3] : null, stok, acik: stok != null ? stok > 0 : b ? !!b[4] : false };
}
// Kataloğa uygular (K değişir)
export function teYaz(K, BASE, te, r) {
  const b = ((BASE && BASE.urun) || {})[te.slug], c = K[te.slug] || {}, f = r.fiyat ? r.fiyat.yeni : null, st = r.kapat ? 0 : r.ac ? r.ac.yeni : null;
  if (te.deger) {
    const L = teSecenekler(te.slug, BASE, c), y = L.find((x) => x.deger === te.deger);
    if (f != null) { y.fiyat = f; if (y.eski != null && +y.eski <= f) y.eski = null; }
    if (st != null) { y.stok = st; y.var = st > 0; }
    c.secenekler = L;
  } else {
    if (f != null) { const eski = c.eski !== undefined ? c.eski : b ? b[3] : null; c.fiyat = f; if (eski != null && +eski <= f) c.eski = null; }
    if (st != null) c.stok = st;
  }
  c.guncelleme = new Date().toISOString(); K[te.slug] = c;
}

export async function teUygula(env, BASE, H, D, { uygula, kalkanUyg, E = ESLES } = {}) {
  const K = await katalogOku(env), kap = (D.kapatilan && D.kapatilan.te) || {}, atla = [];
  const satirlar = [];
  for (const e of E) { const cur = teOku(K, BASE, e.te); if (!cur) { if (H[e.a] && H[e.a].durum !== 'okunamadi') atla.push({ ad: e.ad, neden: 'Tohum Express\'te ürün/seçenek bulunamadı' }); continue; } satirlar.push({ e, cur }); }
  const P = plan(satirlar, H, kap, { kalkanUyg });
  const r = { t: Date.now(), ad: 'Tohum Express', eslesen: P.eslesen, onay: P.onay, bizdeKapali: P.bizdeKapali, atlanan: atla, degisen: [], yazilan: 0, uygula: !!uygula };
  if (P.durdur) r.durduruldu = P.durdur;
  if (!uygula) { r.degisen = P.is.map((x) => ({ ad: x.e.ad, d: x.d })); return r; }
  for (const a of P.unut) delete kap[a];
  if (!P.is.length) { D.kapatilan = { ...(D.kapatilan || {}), te: kap }; return r; }
  for (const x of P.is) { teYaz(K, BASE, x.e.te, x.r); if (x.r.kapat) kap[x.e.a] = { stok: x.cur.stok, t: r.t }; if (x.r.ac) delete kap[x.e.a]; }
  await katalogYaz(env, K);
  D.kapatilan = { ...(D.kapatilan || {}), te: kap };
  const K2 = await katalogOku(env), hata = [];
  for (const x of P.is) {
    const s = teOku(K2, BASE, x.e.te);
    if (!s) { hata.push(`${x.e.ad}: yazımdan sonra okunamadı`); continue; }
    if (x.r.fiyat && Math.abs(s.fiyat - x.r.fiyat.yeni) >= 0.5) { hata.push(`${x.e.ad}: fiyat ${s.fiyat} okundu, ${x.r.fiyat.yeni} bekleniyordu`); continue; }
    if (x.r.kapat && s.acik) { hata.push(`${x.e.ad}: stok kapanmadı`); continue; }
    if (x.r.ac && s.stok !== x.r.ac.yeni) { hata.push(`${x.e.ad}: stok ${s.stok} okundu, ${x.r.ac.yeni} bekleniyordu`); continue; }
    r.degisen.push({ ad: x.e.ad, d: x.d });
  }
  r.yazilan = P.is.length; if (hata.length) r.dogrulama = hata.slice(0, 20);
  return r;
}

// ---- HasTürk / Tarım Dünyası (ikas) ----
const TAM = `id name type categoryIds description shortDescription weight brandId tagIds salesChannelIds vendorId
  salesChannels { id status minQuantityPerCart maxQuantityPerCart productVolumeDiscountId }
  metaData { id slug pageTitle description }
  productVariantTypes { variantTypeId variantValueIds order }
  variants { id sku isActive barcodeList sellIfOutOfStock weight variantValueIds { variantTypeId variantValueId }
    prices { sellPrice discountPrice buyPrice currency priceListId } images { imageId isMain order isVideo } stocks { stockCount stockLocationId } }`;
const anaFiyat = (v) => (v.prices || []).find((x) => !x.priceListId) || null;
const stokTop = (v) => (v.stocks || []).reduce((t, s) => t + (+s.stockCount || 0), 0);
const kurus = (n) => Math.round(+n * 100);
const odenen = (f) => (f ? (f.discountPrice != null && +f.discountPrice > 0 ? +f.discountPrice : +f.sellPrice) : NaN);
const disi = (p) => JSON.stringify({ ...p, updatedAt: undefined, variants: (p.variants || []).map((v) => ({ ...v, prices: (v.prices || []).filter((x) => x.priceListId), stocks: undefined, sellIfOutOfStock: undefined })) });
export function ikasCur(v) { const f = anaFiyat(v), stok = stokTop(v); return { fiyat: odenen(f), stok, acik: stok > 0 || v.sellIfOutOfStock === true, sio: v.sellIfOutOfStock === true, f }; }
// ikas'a yazılacak fiyat: onların sayfasında üstü çizili fiyat varsa sellPrice = çizili, discountPrice = fiyat; yoksa yalnız sellPrice
export const ikasFiyat = (h, f) => ({ sellPrice: h.cizili && h.cizili > h.yeni ? h.cizili : h.yeni, discountPrice: h.cizili && h.cizili > h.yeni ? h.yeni : null, ...(f && f.currency ? { currency: f.currency } : {}), ...(f && f.buyPrice != null ? { buyPrice: f.buyPrice } : {}) });

async function ikasUrunler(c, ids) {
  const L = [];
  for (let i = 0; i < ids.length; i += 50) {
    for (let page = 1; page < 5; page++) {
      const d = (await c.gql(`query($id: StringFilterInput, $p: PaginationInput) { listProduct(id: $id, pagination: $p) { hasNext data { ${TAM} } } }`, { id: { in: ids.slice(i, i + 50) }, p: { page, limit: 50 } })).listProduct;
      L.push(...d.data); if (!d.hasNext || !d.data.length) break;
    }
  }
  return new Map(L.map((p) => [p.id, p]));
}

export async function ikasUygula(m, H, D, { uygula, kalkanUyg, f = fetch, E = ESLES } = {}) {
  const c = ikasIstemci(m, f), ids = [...new Set(E.map((e) => e[m.k] && e[m.k].productId).filter(Boolean))];
  const U = await ikasUrunler(c, ids), kap = (D.kapatilan && D.kapatilan[m.k]) || {}, atla = [], satirlar = [];
  for (const e of E) {
    const x = e[m.k]; if (!x) continue;
    const p = U.get(x.productId), v = p && (p.variants || []).find((y) => y.id === x.variantId);
    if (!v || p.type === 'BUNDLE') { if (H[e.a] && H[e.a].durum !== 'okunamadi') atla.push({ ad: e.ad, neden: 'ikas\'ta ürün/seçenek bulunamadı' }); continue; }
    satirlar.push({ e, cur: ikasCur(v), p, v });
  }
  const P = plan(satirlar, H, kap, { kalkanUyg });
  // Birden çok depolu seçeneğin stoğuna dokunulmaz (fiyatı yazılır)
  const is = P.is.map((x) => { if ((x.r.kapat || x.r.ac) && (x.v.stocks || []).length > 1) { atla.push({ ad: x.e.ad, neden: 'birden çok depo (stok yazılmadı)' }); return x.r.fiyat ? { ...x, r: { fiyat: x.r.fiyat }, d: fiyatYazi(x.r.fiyat) } : null; } return x; }).filter(Boolean);
  const r = { t: Date.now(), ad: m.ad, store: m.store, eslesen: P.eslesen, onay: P.onay, bizdeKapali: P.bizdeKapali, atlanan: atla, degisen: [], yazilan: 0, uygula: !!uygula };
  if (P.durdur) r.durduruldu = P.durdur;
  if (!uygula) { r.degisen = is.map((x) => ({ ad: x.e.ad, d: x.d })); return r; }
  for (const a of P.unut) delete kap[a];
  D.kapatilan = { ...(D.kapatilan || {}), [m.k]: kap };
  const L = is.slice(0, SINIR); if (is.length > L.length) r.devam = true;
  if (!L.length) return r;
  const yerler = new Map(); for (const p of U.values()) for (const v of p.variants || []) for (const s of v.stocks || []) yerler.set(s.stockLocationId, (yerler.get(s.stockLocationId) || 0) + 1);
  const depo = [...yerler.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0])[0] || DEPO[m.store] || null;
  const fy = L.filter((x) => x.r.fiyat), st = L.filter((x) => x.r.kapat || x.r.ac);
  for (let i = 0; i < fy.length; i += 50) await c.gql('mutation($input: SaveVariantPricesInput!) { saveVariantPrices(input: $input) }', { input: { variantPriceInputs: fy.slice(i, i + 50).map((x) => ({ productId: x.p.id, variantId: x.v.id, price: ikasFiyat(x.r.fiyat, x.cur.f) })) } });
  // Stoksuz satış: kapatılırken kapatılır, yeniden açılırken önceki hali (açıktıysa) geri verilir. saveProduct ürünün tamamını yazar: önce son hali okunur.
  const sio = new Map(); for (const x of st) { const yeni = x.r.kapat ? false : kap[x.e.a] && kap[x.e.a].sio === true ? true : null; if (yeni === null || x.cur.sio === yeni) continue; const u = sio.get(x.p.id) || {}; u[x.v.id] = { sellIfOutOfStock: yeni }; sio.set(x.p.id, u); }
  const onb = {};
  for (const [pid, d] of sio) { const son = (await c.gql(`query($id: StringFilterInput) { listProduct(id: $id) { data { ${TAM} } } }`, { id: { eq: pid } })).listProduct.data[0]; if (son) await urunKaydet(c, son, d, onb); }
  const stokYaz = st.map((x) => ({ x, yer: (x.v.stocks[0] || {}).stockLocationId || depo, n: x.r.kapat ? 0 : x.r.ac.yeni })).filter((y) => { if (!y.yer) atla.push({ ad: y.x.e.ad, neden: 'depo bulunamadı' }); return !!y.yer; });
  for (let i = 0; i < stokYaz.length; i += 50) await c.gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: stokYaz.slice(i, i + 50).map((y) => ({ productId: y.x.p.id, variantId: y.x.v.id, stockLocationId: y.yer, stockCount: y.n })) } });
  for (const x of st) { if (x.r.kapat) kap[x.e.a] = { stok: x.cur.stok, sio: x.cur.sio, t: r.t }; else delete kap[x.e.a]; }
  // Doğrulama
  const sonra = await ikasUrunler(c, [...new Set(L.map((x) => x.p.id))]), hata = [];
  for (const x of L) {
    const p = sonra.get(x.p.id), v = p && p.variants.find((y) => y.id === x.v.id);
    if (!v) { hata.push(`${x.e.ad}: yazımdan sonra okunamadı`); continue; }
    const fv = anaFiyat(v), bek = x.r.fiyat && ikasFiyat(x.r.fiyat, null), n = hata.length;
    if (bek && (!fv || kurus(fv.sellPrice) !== kurus(bek.sellPrice) || (bek.discountPrice == null ? fv.discountPrice != null && +fv.discountPrice > 0 : kurus(fv.discountPrice) !== kurus(bek.discountPrice)))) hata.push(`${x.e.ad}: fiyat ${fv ? odenen(fv) : '–'} okundu, ${x.r.fiyat.yeni} bekleniyordu`);
    if (x.r.kapat && (stokTop(v) !== 0 || v.sellIfOutOfStock === true)) hata.push(`${x.e.ad}: stok kapanmadı`);
    if (x.r.ac && stokTop(v) !== x.r.ac.yeni) hata.push(`${x.e.ad}: stok ${stokTop(v)} okundu, ${x.r.ac.yeni} bekleniyordu`);
    if (disi(x.p) !== disi(p)) hata.push(`${x.e.ad}: fiyat ve stok dışında bir alan değişti`);
    if (hata.length === n) r.degisen.push({ ad: x.e.ad, d: x.d });
  }
  r.yazilan = L.length; if (hata.length) r.dogrulama = hata.slice(0, 20);
  return r;
}

// ---- Uyarılar ----
export async function bkUyar(env, kod, baslik, ayrinti, opt = {}) {
  if (!env || !env.SIPARIS) return false;
  const simdi = opt.simdi || Date.now();
  let S = {}; try { S = (await env.SIPARIS.get(UYARI, 'json')) || {}; } catch (e) {}
  const o = S[kod] || {}, gonder = !o.gonderildi || simdi - o.gonderildi >= UYARI_ARA;
  if (!gonder && !o.cozuldu && o.t && simdi - o.t < 36e5) return false; // aynı sorun: kayıt saatte bir tazelenir
  S[kod] = { t: simdi, baslik, ayrinti: String(ayrinti || '').slice(0, 900), gonderildi: gonder ? simdi : o.gonderildi, ilk: o.ilk && !o.cozuldu ? o.ilk : simdi };
  try { await env.SIPARIS.put(UYARI, JSON.stringify(S)); } catch (e) {}
  if (gonder) await (opt.bildir || ((v) => epostaOlay(env, 'bahcekulesi_uyari', v)))({ kod, baslik, ayrinti: S[kod].ayrinti, liste: (opt.liste || []).slice(0, 80), t: new Date(simdi).toISOString() });
  return gonder;
}
export async function bkUyariKapat(env, kod, opt = {}) {
  if (!env || !env.SIPARIS) return;
  let S = {}; try { S = (await env.SIPARIS.get(UYARI, 'json')) || {}; } catch (e) { return; }
  if (!S[kod] || S[kod].cozuldu) return;
  S[kod] = { ...S[kod], cozuldu: opt.simdi || Date.now() };
  try { await env.SIPARIS.put(UYARI, JSON.stringify(S)); } catch (e) {}
}

// ---- Tur ----
const gunTR = (t) => new Date(t + 3 * 36e5).toISOString().slice(0, 10);
const saatTR = (t) => new Date(t + 3 * 36e5).getUTCHours();
const bekle = (ms) => new Promise((ok) => setTimeout(ok, ms));
const KALICI = ['kurulum', 'sonBasarili', 'sonGun', 'sinif', 'bildirilen', 'kapatilan', 'onceki', 'denendi', 'iste'];
const kalici = (D) => Object.fromEntries(KALICI.filter((k) => D[k] !== undefined).map((k) => [k, D[k]]));

export const baslamali = (D, simdi) => !D.asama && (D.iste ? true : saatTR(simdi) >= BASLA_SAAT && D.sonGun !== gunTR(simdi) && !(D.denendi && simdi - D.denendi < YENIDEN));

// Tur sonu: eşleşen sayfaların okunma durumu, hedefler, yeniler, tedarikçideki değişiklikler
export function turDegerlendir(D, E = ESLES) {
  const Y = esYollar(E), say = { ok: 0, yok: 0, hata: 0, bozuk: 0 };
  for (const u of Y) say[(D.sayfa[u] || { d: 'hata' }).d]++;
  const N = Y.length || 1, okOran = (say.ok + say.yok) / N, bozukOran = say.bozuk / Math.max(1, say.ok + say.bozuk);
  const guvenli = okOran >= MIN_OKUMA && bozukOran <= MAX_BOZUK;
  const neden = !guvenli ? (okOran < MIN_OKUMA ? `${Y.length} sayfadan ${say.ok + say.yok} okunabildi (en az %${MIN_OKUMA * 100} gerekir; ${say.hata} açılamadı, ${say.bozuk} çözümlenemedi)` : `${say.bozuk} sayfa çözümlenemedi (en çok %${MAX_BOZUK * 100}); site yapısı değişmiş olabilir`) : null;
  const H = {}; for (const e of E) H[e.a] = guvenli ? hedefBul(e, D.sayfa) : { durum: 'okunamadi' };
  const kalkanSayfa = [...new Set(E.filter((e) => H[e.a].durum === 'kalkti').map((e) => e.url))];
  const kalkanUyg = guvenli && kalkanSayfa.length <= Math.max(1, Math.floor(N * MAX_KALKAN));
  const kalkan = E.filter((e) => H[e.a].durum === 'kalkti').map((e) => ({ a: e.a, ad: e.ad, d: H[e.a].neden + (kalkanUyg ? '' : ' (çok sayıda; kapatılmadı)') }));
  // Yeniler: eşleşen sayfalarda eşleşmeyen seçenekler + kapsamdaki eşleşmeyen sayfalar
  const yeni = [], bil = new Set(E.map((e) => e.url + '|' + e.sec));
  for (const u of Y) { const s = D.sayfa[u]; if (!s || s.d !== 'ok') continue; for (const x of s.v.sec) if (!bil.has(u + '|' + x.c)) yeni.push({ k: u + '|' + x.c, ad: s.v.ad + ' / ' + x.c, url: u, fiyat: tekFiyat(x.p, x.s), stokta: x.st && !s.v.soon, tur: 'seçenek' }); }
  for (const [u, s] of Object.entries(D.sinif || {})) if (s && s.kapsam && !s.set) yeni.push({ k: u, ad: s.ad, url: u, fiyat: s.fiyat, stokta: s.stokta, tur: s.set ? 'set' : 'ürün', kat: s.kat });
  // Tedarikçide değişenler (önceki tura göre)
  const deg = [], O = D.onceki || {};
  for (const e of E) { const h = H[e.a], o = O[e.a]; if (!o || h.durum === 'okunamadi') continue;
    if (h.durum === 'kalkti' && o.durum !== 'kalkti') deg.push({ ad: e.ad, d: 'kaldırıldı' });
    else if (h.durum === 'ok') { if (o.fiyat && h.fiyat && Math.abs(o.fiyat - h.fiyat) >= 0.5) deg.push({ ad: e.ad, d: `fiyat ${o.fiyat} → ${h.fiyat} TL` }); if (o.durum === 'ok' && o.stokta !== h.stokta) deg.push({ ad: e.ad, d: h.stokta ? 'yeniden stokta' : 'tükendi' }); if (o.durum === 'kalkti') deg.push({ ad: e.ad, d: 'yeniden listelendi' }); } }
  return { say, sayfa: Y.length, guvenli, neden, H, kalkan, kalkanUyg, yeni, deg };
}

// 5 dakikalık zamanlayıcı: tarama partisi ya da sıradaki mağaza
export async function bahcekulesiZamanla(env, opt = {}) {
  if (!TE_MI || !env || !env.SIPARIS) return null;
  const simdi = opt.simdi || Date.now(), f = opt.fetch || fetch, BASE = opt.BASE;
  const uyar = opt.uyar || ((k, b, a, liste) => bkUyar(env, k, b, a, { simdi, liste })), kapat = opt.kapat || ((k) => bkUyariKapat(env, k, { simdi }));
  let D = (await env.SIPARIS.get(DURUM, 'json').catch(() => null)) || {}, yaz = false;
  if (!D.kurulum) { D.kurulum = simdi; yaz = true; }
  const son = D.sonBasarili || 0;
  if (simdi - (son || D.kurulum) > GECIKME) await uyar('gecikme', 'Bahçe Kulesi eşitleme: 26 saattir başarılı tur yok', son ? `Son başarılı tur: ${new Date(son).toISOString()}. Fiyat ve stoklar bu süre boyunca güncellenmemiş olabilir.` : 'Kurulumdan bu yana başarılı tur olmadı.');
  else if (son) await kapat('gecikme');
  const al = async (y) => { const r = await f(SITE + y, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(25000) }); return { durum: r.status, metin: r.ok ? await r.text() : '' }; };

  if (!D.asama && baslamali(D, simdi)) { // tur başlangıcı: site haritası
    let Y = [];
    try { const r = await al(HARITA); if (r.durum !== 200) throw new Error('site haritası ' + r.durum); Y = haritaYollari(r.metin); }
    catch (e) { D.denendi = simdi; delete D.iste; await env.SIPARIS.put(DURUM, JSON.stringify(D)); await uyar('okuma', 'bahcekulesi.com okunamadı', `Site haritası açılamadı: ${String(e.message || e).slice(0, 200)}. Hiçbir ürüne dokunulmadı; 2 saat sonra yeniden denenir.`); return { asama: 'hata' }; }
    if (!Y.length) { D.denendi = simdi; delete D.iste; await env.SIPARIS.put(DURUM, JSON.stringify(D)); await uyar('okuma', 'bahcekulesi.com site haritasında ürün yok', 'Site haritası açıldı ama ürün adresi bulunamadı (yapı değişmiş olabilir). Hiçbir ürüne dokunulmadı.'); return { asama: 'hata' }; }
    await kapat('okuma');
    const es = esYollar(opt.E || ESLES), sinif = D.sinif || {};
    const ek = Y.filter((u) => !es.includes(u) && !sinif[u]);
    D = { ...kalici(D), asama: 'tara', basla: simdi, yollar: [...es, ...ek], i: 0, sayfa: {}, haritada: Y.length, haritadaYok: es.filter((u) => !Y.includes(u)) };
    delete D.iste; delete D.denendi;
    await env.SIPARIS.put(DURUM, JSON.stringify(D));
    return { asama: 'basladi', sayfa: D.yollar.length };
  }

  if (D.asama === 'tara') {
    const es = new Set(esYollar(opt.E || ESLES)), sinif = D.sinif || (D.sinif = {}), n = opt.istek || ISTEK;
    for (let k = 0; k < n && D.i < D.yollar.length; k++) {
      const u = D.yollar[D.i++]; if (k) await bekle(opt.ara ?? ARA_MS);
      let s;
      try { const r = await al(u); s = r.durum === 200 ? (() => { const v = sayfaOku(r.metin); return v ? { d: 'ok', v } : { d: 'bozuk' }; })() : r.durum === 404 || r.durum === 410 ? { d: 'yok' } : { d: 'hata', e: r.durum }; }
      catch (e) { s = { d: 'hata', e: String(e.message || e).slice(0, 80) }; }
      if (es.has(u)) D.sayfa[u] = s;
      else if (s.d === 'ok') { const v = s.v, x = v.sec.reduce((m, y) => (!m || tekFiyat(y.p, y.s) < tekFiyat(m.p, m.s) ? y : m), null); sinif[u] = { ad: v.ad, kat: v.kat, kapsam: kapsamda(v.kat), set: setMi(v.ad), fiyat: x ? tekFiyat(x.p, x.s) : v.p, stokta: v.sec.some((y) => y.st) && !v.soon }; }
      else if (s.d === 'yok' || s.d === 'bozuk') sinif[u] = { kapsam: false, d: s.d };
    }
    if (D.i >= D.yollar.length) { // tarama bitti
      const T = turDegerlendir(D, opt.E || ESLES), ayar = (await env.SIPARIS.get(AYAR_BK, 'json').catch(() => null)) || {};
      D.tur = { say: T.say, sayfa: T.sayfa, guvenli: T.guvenli, neden: T.neden, kalkan: T.kalkan, kalkanUyg: T.kalkanUyg, deg: T.deg, haritada: D.haritada, haritadaYok: D.haritadaYok, bitis: simdi };
      D.hedef = T.H; D.uygula = !!ayar.uygula; D.sonuc = {};
      const bil = new Set(D.bildirilen || []);
      D.tur.yeni = T.yeni; D.tur.yeniBildir = T.yeni.filter((y) => !bil.has(y.k));
      delete D.sayfa; delete D.yollar;
      if (!T.guvenli) { await uyar(T.say.bozuk / Math.max(1, T.say.ok + T.say.bozuk) > MAX_BOZUK ? 'bozuk' : 'az', 'Bahçe Kulesi eşitleme durduruldu: bahcekulesi.com eksik okundu', T.neden + '. Hiçbir siteye yazılmadı.'); D.asama = 'rapor'; D.kuyruk = []; }
      else { await kapat('az'); await kapat('bozuk'); D.asama = 'uygula'; D.kuyruk = ['te', ...MAGAZALAR.map((m) => m.k)]; }
      if (T.guvenli && !T.kalkanUyg) await uyar('kalkan', 'Bahçe Kulesi güvenlik durdurması: çok ürün kaldırılmış görünüyor', `${T.kalkan.length} seçenek bahcekulesi.com'da görülmedi; bunlar kapatılmadı.`, T.kalkan);
      else if (T.guvenli) await kapat('kalkan');
    }
    await env.SIPARIS.put(DURUM, JSON.stringify(D));
    return { asama: D.asama, i: D.i, n: D.yollar ? D.yollar.length : 0 };
  }

  if (D.asama === 'uygula' && D.kuyruk && D.kuyruk.length) {
    const k = D.kuyruk[0], H = D.hedef || {}, O = { uygula: D.uygula, kalkanUyg: D.tur && D.tur.kalkanUyg, E: opt.E || ESLES };
    let r;
    if (k === 'te') {
      if (!BASE || !BASE.urun) r = { t: simdi, ad: 'Tohum Express', hata: 'temel katalog yüklenemedi' };
      else { try { r = await teUygula(env, BASE, H, D, O); } catch (e) { r = { t: simdi, ad: 'Tohum Express', hata: String(e.message || e).slice(0, 300) }; } }
    } else {
      const m0 = MAGAZALAR.find((x) => x.k === k), a = (await env.SIPARIS.get(AYAR, 'json').catch(() => null)) || {};
      const m = (a.magazalar || []).find((x) => x.store === m0.store && x.id && x.secret);
      if (!m) r = { t: simdi, ad: m0.ad, store: m0.store, hata: 'ikas bilgileri kayıtlı değil (Ayarlar › Otomasyonlar › HasTürk ve Tarım Dünyası stok eşitleme)' };
      else { try { r = await ikasUygula({ ...m, k, ad: m0.ad }, H, D, { ...O, f }); } catch (e) { r = { t: simdi, ad: m0.ad, store: m0.store, hata: String(e.message || e).slice(0, 300) }; } }
    }
    const ad = r.ad;
    if (r.hata) await uyar('yazim:' + k, `${ad}: Bahçe Kulesi ürünleri ${k === 'te' ? 'kataloğa' : 'ikas\'a'} yazılamadı`, r.hata + (/401|girişi/.test(r.hata) ? ' · Panel › Ayarlar › Otomasyonlar › "HasTürk ve Tarım Dünyası stok eşitleme" bölümünde client id ve secret bilgisini kontrol edin.' : ''));
    else await kapat('yazim:' + k);
    if (r.dogrulama) await uyar('dogrula:' + k, `${ad}: Bahçe Kulesi yazımı doğrulanamadı`, r.dogrulama.join(' · ')); else if (!r.hata) await kapat('dogrula:' + k);
    if (r.durduruldu) await uyar('guvenlik:' + k, `${ad}: Bahçe Kulesi güvenlik durdurması`, r.durduruldu); else if (!r.hata) await kapat('guvenlik:' + k);
    const once = (D.sonuc || {})[k];
    if (once && r.uygula && !r.hata) { r.degisen = [...(once.degisen || []), ...(r.degisen || [])]; r.yazilan += once.yazilan || 0; } // aynı turda devam eden mağaza
    D.sonuc = { ...(D.sonuc || {}), [k]: r };
    if (!r.devam) D.kuyruk = D.kuyruk.slice(1);
    if (!D.kuyruk.length) D.asama = 'rapor';
    await env.SIPARIS.put(DURUM, JSON.stringify(D));
    if (D.asama !== 'rapor') return { asama: 'uygula', k, r };
  }

  if (D.asama === 'rapor') { // tur sonu: rapor, uyarılar
    const T = D.tur || {}, S = D.sonuc || {}, L = (k) => Object.values(S).flatMap((r) => (r[k] || []).map((x) => ({ ...x, ad: `${r.ad}: ${x.ad}` })));
    const onay = L('onay'), basarili = !!T.guvenli && Object.values(S).every((r) => !r.hata);
    const rapor = { tarih: new Date(simdi).toISOString(), basla: D.basla ? new Date(D.basla).toISOString() : null, uygula: !!D.uygula, guvenli: !!T.guvenli, neden: T.neden || null, say: T.say, sayfa: T.sayfa, haritada: T.haritada, haritadaYok: T.haritadaYok || [], kalkan: T.kalkan || [], kalkanUyg: T.kalkanUyg, bk: T.deg || [],
      magaza: Object.fromEntries(Object.entries(S).map(([k, r]) => [k, { ad: r.ad, t: r.t, uygula: r.uygula, eslesen: r.eslesen || 0, yazilan: r.yazilan || 0, degisen: r.degisen || [], onay: r.onay || [], bizdeKapali: r.bizdeKapali || [], atlanan: r.atlanan || [], hata: r.hata || null, dogrulama: r.dogrulama || null, durduruldu: r.durduruldu || null }])),
      onay, yeni: (T.yeni || []).map((y) => ({ ...y, onceden: !(T.yeniBildir || []).some((z) => z.k === y.k) })), yeniBildir: T.yeniBildir || [] };
    await env.SIPARIS.put(RAPOR, JSON.stringify(rapor));
    const yb = T.yeniBildir || [];
    if (yb.length) await uyar('yeni', `bahcekulesi.com'da ${yb.length} yeni ürün/seçenek (bizde yok)`, 'Otomatik eklenmez. "Set" ürünleri toprak/cocopeat ve fide içerir: yeni (kapsam dışı olabilir).', yb.map((y) => ({ ad: y.ad, d: `${y.tur === 'set' ? 'yeni (kapsam dışı olabilir)' : 'yeni ' + y.tur} · ${y.fiyat} TL${y.stokta ? '' : ' · tükendi'}` })));
    if (onay.length) await uyar('onay', `Bahçe Kulesi: ${onay.length} fiyat onay bekliyor`, 'Fiyat 3 katından fazla ya da üçte birinden aza değişecekti; okuma hatasına karşı uygulanmadı. Panelden kontrol edin.', onay); else await kapat('onay');
    const H = D.hedef || {}, basla = D.basla || simdi;
    D = { ...kalici(D), bildirilen: [...new Set([...(D.bildirilen || []), ...yb.map((y) => y.k)])].slice(-500) };
    if (T.guvenli) { D.sonGun = gunTR(basla); D.onceki = { ...(D.onceki || {}), ...Object.fromEntries(Object.entries(H).filter(([, h]) => h.durum !== 'okunamadi')) }; }
    else D.denendi = simdi; // eksik okundu: 2 saat sonra yeniden denenir
    if (basarili) D.sonBasarili = simdi;
    await env.SIPARIS.put(DURUM, JSON.stringify(D));
    return { asama: 'bitti', rapor };
  }
  if (yaz) await env.SIPARIS.put(DURUM, JSON.stringify(D));
  return null;
}

// ---- Panel: GET /bahcekulesi-esitle | POST /bahcekulesi-esitle/run | PUT /bahcekulesi-esitle/ayar { uygula } ----
export async function bahcekulesiApi(req, env, p, j) {
  if (!p.startsWith('/bahcekulesi-esitle')) return null;
  if (p === '/bahcekulesi-esitle' && req.method === 'GET') {
    const [D, R, U, A] = await Promise.all([DURUM, RAPOR, UYARI, AYAR_BK].map((k) => env.SIPARIS.get(k, 'json').catch(() => null)));
    const d = D || {};
    return j({ data: { acik: TE_MI, uygula: !!(A && A.uygula), durum: { asama: d.asama || null, ilerleme: d.yollar ? `${d.i}/${d.yollar.length}` : d.kuyruk ? `mağaza ${3 - d.kuyruk.length + 1}/3` : null, basla: d.basla || 0, sonBasarili: d.sonBasarili || 0, sonGun: d.sonGun || null, iste: !!d.iste, kapatilan: Object.fromEntries(Object.entries(d.kapatilan || {}).map(([k, v]) => [k, Object.keys(v || {}).length])) }, rapor: R, uyari: U || {}, eslesme: ESLES.length } });
  }
  if (p === '/bahcekulesi-esitle/run' && req.method === 'POST') {
    if (!TE_MI) return j({ hata: 'Bu sitede Bahçe Kulesi eşitlemesi kapalı.' }, 422);
    const D = (await env.SIPARIS.get(DURUM, 'json').catch(() => null)) || {};
    if (D.asama) return j({ data: { mesaj: 'Tur zaten sürüyor.' } });
    D.iste = Date.now(); await env.SIPARIS.put(DURUM, JSON.stringify(D));
    return j({ data: { mesaj: 'Tur sıraya alındı; 5 dakika içinde başlar, 20–40 dakikada biter.' } });
  }
  if (p === '/bahcekulesi-esitle/ayar' && req.method === 'PUT') {
    let v = {}; try { v = await req.json(); } catch (e) { v = {}; }
    await env.SIPARIS.put(AYAR_BK, JSON.stringify({ uygula: !!v.uygula, t: new Date().toISOString() }));
    return j({ data: { uygula: !!v.uygula } });
  }
  return null;
}
