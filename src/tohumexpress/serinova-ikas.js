// HasTürk Gübre ve Tarım Dünyası (ikas): Serinova ürünlerini Serinova ile eşitler (kullanıcı isteği, 28 Aralık 2026:
// "Tüm siteler için tara... fiyatlarını her zaman %25 yukarıda tut... stoklarını da düzgün takip et").
// Serinova turu (serinova-takip.js) bitince, aynı tur verisiyle her iki mağaza için çağrılır. Anahtarlar paneldeki
// "HasTürk ve Tarım Dünyası stok eşitleme" ayarından (KV ikas-esitle:ayar). Yalnız Tohum Express'ten çalışır (TE_MI).
//   - Eşleşme: Serinova ve Dr. Plant markalı ürünlerin seçenek stok kodu (SKU) = Serinova stok kodu.
//   - Fiyat: satış fiyatı (fiyat listesi olmayan sellPrice) = Serinova × çarpan, kuruşa yarım yukarı (serinova-takip.js > bizFiyat).
//     Yalnız saveVariantPrices ile yazılır; indirimli fiyat (discountPrice) olduğu gibi kalır. ±%40 sıçrama kuralı Tohum Express'le aynı.
//   - Stok: tek depolu seçenekte stok = Serinova stoğu. Eşleşenlerin yarısından fazlası birden kapanacaksa stok yazılmaz (durduruldu).
//   - Yeni seçenek: Serinova'da olup mağazada olmayan kalem, aynı Serinova üst ürününden kardeşi mağazada olan ürüne eklenir
//     (saveProduct: ürünün tamamı okunur, yalnız yeni seçenek eklenir; sonra görsel, stok ve geri okuma denetimi). Seçenek değeri
//     kardeşlerin değerlerinden çıkarılamıyorsa eklenmez, raporda "bekleyen" olur.
//   - Yazımdan sonra ürünler yeniden okunur; fiyat/stok beklenenden farklıysa ya da başka alan değiştiyse raporda "dogrulama".
import { ikasIstemci, AYAR, TE_MI } from './ikas-esitle.js';
import { bizFiyat, fiyatPlani, secenekParca } from './serinova-takip.js';

const BUYUK = (s) => String(s || '').trim().toUpperCase();

export const MARKA = ['Serinova', 'Dr. Plant'];
// Eski kendi kodlarımız → Serinova stok kodu. Serinova Kaktüs Dikim Seti (HGSV01) antrasit settir; ikas, bir paket ürünün içindeki
// ürünün seçeneklerini değiştirmeye izin vermediği için ("Kaktüs ve Sukulent 3'lü Dikim Bakım Seti") kod değiştirilmeden eşlenir.
// Yeşil (20-KDS0110103-200100) bu yüzden iki mağazada ayrı ürün "Serinova Kaktüs Dikim Seti Yeşil" olarak açıldı (29 Aralık 2026);
// seçenek stok kodu Serinova koduyla aynı olduğundan eşleme gerekmez: fiyatı ve stoğu kendiliğinden eşitlenir, "eklenemeyen"e düşmez.
export const SKU_ESLE = { HGSV01: '20-KDS0111102-200100' };
const kod = (s) => BUYUK(SKU_ESLE[BUYUK(s)] || s);
const kucuk = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
const kurus = (n) => Math.round(+n * 100);
const anaFiyat = (v) => (v.prices || []).find((x) => !x.priceListId) || null;
const stokTop = (v) => (v.stocks || []).reduce((t, s) => t + (+s.stockCount || 0), 0);

// saveProduct girdisinin tüm alanlarını okuyan seçim (ProductInput şemasından; okunmayan alan kayıtta silinmesin)
const T = 'fragment T on __Type { kind name ofType { kind name ofType { kind name ofType { kind name } } } }';
const tn = (t) => (t ? t.name || tn(t.ofType) : ''), tur = (t) => (t ? (t.name ? t.kind : tur(t.ofType)) : '');
async function alanlar(c, onb, n, giris) {
  const k = n + (giris ? ':i' : ':o');
  if (!onb.has(k)) { const r = (await c.gql(`${T} query($n: String!) { __type(name: $n) { ${giris ? 'inputFields' : 'fields'} { name type { ...T } } } }`, { n })).__type; onb.set(k, r ? (giris ? r.inputFields : r.fields) || [] : []); }
  return onb.get(k);
}
async function secim(c, onb, gir, cik, d = 0) {
  const fo = new Map((await alanlar(c, onb, cik, false)).map((f) => [f.name, f])), P = [];
  for (const f of await alanlar(c, onb, gir, true)) { const o = fo.get(f.name); if (!o) continue;
    if (tur(f.type) === 'INPUT_OBJECT') { if (d > 4) continue; const s = await secim(c, onb, tn(f.type), tn(o.type), d + 1); if (s) P.push(f.name + ' { ' + s + ' }'); } else P.push(f.name); }
  return P.join(' ');
}
async function uyarla(c, onb, v, t) {
  if (Array.isArray(v)) return Promise.all(v.map((x) => uyarla(c, onb, x, t)));
  if (v === null || typeof v !== 'object') return v;
  const o = {}; for (const f of await alanlar(c, onb, t, true)) if (v[f.name] != null) o[f.name] = await uyarla(c, onb, v[f.name], tn(f.type));
  return o;
}
export async function ikasOturum(c) { const onb = new Map(), S = await secim(c, onb, 'ProductInput', 'Product'); if (!/\bvariants \{ /.test(S)) throw new Error('ikas şeması beklenmedik: variants alanı yok'); return { c, onb, TAM: S.replace(/\bvariants \{ /, 'variants { stocks { stockCount stockLocationId } ') }; } // stok girdi alanı değil: ayrıca okunur (kayıtta atılır)
const urunOku = async (o, id) => (await o.c.gql(`query($id: StringFilterInput) { listProduct(id: $id) { data { ${o.TAM} } } }`, { id: { eq: id } })).listProduct.data[0] || null;
export async function urunKaydet(o, p) { await o.c.gql('mutation($input: ProductInput!) { saveProduct(input: $input) { id } }', { input: await uyarla(o.c, o.onb, p, 'ProductInput') }); }

// Mağazadaki Serinova / Dr. Plant ürünleri (tam kayıt)
export async function ikasSerinova(o) {
  const b = (await o.c.gql('{ listProductBrand { id name } }')).listProductBrand.filter((x) => MARKA.includes(String(x.name).trim()));
  if (!b.length) return [];
  const L = [];
  for (let page = 1; page < 40; page++) {
    const d = (await o.c.gql(`query($b: StringFilterInput, $p: PaginationInput) { listProduct(brandId: $b, pagination: $p) { hasNext data { ${o.TAM} } } }`, { b: { in: b.map((x) => x.id) }, p: { page, limit: 50 } })).listProduct;
    L.push(...d.data.filter((p) => !p.deleted)); if (!d.hasNext || !d.data.length) break;
  }
  return L;
}

// Plan (saf işlev): fiyat, stok ve eklenecek seçenekler. G: { simdi, onceki, hataYol, guvenli, carpan, haric }
export function ikasPlan(urunler, G, turler) {
  const H = new Set(G.hataYol || []), V = new Map(); // sku → { p, v }
  for (const p of urunler) for (const v of p.variants || []) if (v.sku && !v.deleted) V.set(kod(v.sku), { p, v });
  const biz = {}; for (const [s, { p, v }] of V) { const f = anaFiyat(v); biz[s] = { ad: p.name + (p.variants.length > 1 ? ' – ' + s : ''), fiyat: f ? f.sellPrice : null, slug: p.id, deger: v.id }; }
  const F = fiyatPlani(G.simdi, G.onceki, Object.fromEntries(Object.entries(biz).filter(([s]) => G.simdi[s] && !H.has(G.simdi[s].u))), G.carpan);
  const fiyat = F.yaz.map((x) => { const { p, v } = V.get(x.sku), f = anaFiyat(v); return { ...x, productId: p.id, variantId: v.id, eski: f }; });
  const stok = [], atla = []; let eslesen = 0, kapanacak = 0;
  for (const [s, { p, v }] of V) { const x = G.simdi[s]; if (!x) continue; eslesen++; if (x.eski || H.has(x.u)) continue;
    if ((v.stocks || []).length !== 1) { atla.push({ sku: s, ad: p.name, d: (v.stocks || []).length ? 'birden çok depo' : 'depo kaydı yok' }); continue; }
    const once = stokTop(v), yeni = Math.max(0, Math.floor(+x.stok || 0)); if (once === yeni) continue;
    if (!yeni && once > 0) kapanacak++;
    stok.push({ sku: s, ad: biz[s].ad, productId: p.id, variantId: v.id, stockLocationId: v.stocks[0].stockLocationId, once, yeni, d: `Stok ${once} → ${yeni}` }); }
  const durdur = eslesen >= 10 && kapanacak > eslesen / 2 ? `${kapanacak} seçenek birden kapanacaktı (eşleşen ${eslesen}); stok yazılmadı` : null;
  // Eksik seçenekler: kardeşi bu mağazada olan ürüne
  const ekle = [], bekle = [], haric = G.haric || new Set();
  for (const [s, x] of Object.entries(G.simdi)) {
    if (x.eski || V.has(BUYUK(s)) || haric.has(BUYUK(s))) continue;
    const kardes = Object.entries(G.simdi).filter(([k, y]) => k !== s && x.p && y.p === x.p && V.has(BUYUK(k))).map(([k, y]) => ({ k, y, ...V.get(BUYUK(k)) }));
    const pid = [...new Set(kardes.map((z) => z.p.id))];
    if (!kardes.length) { bekle.push({ sku: s, ad: x.ad, d: 'mağazada aynı üründen seçenek yok (tamamen yeni ürün)' }); continue; }
    if (pid.length !== 1) { bekle.push({ sku: s, ad: x.ad, d: 'kardeş seçenekler birden çok üründe' }); continue; }
    const p = kardes[0].p, sira = (p.productVariantTypes || []).slice().sort((a, b) => a.order - b.order);
    const deger = degerBul(sira, secenekParca(x.ad), kardes, turler, p);
    if (!deger.ok) { bekle.push({ sku: s, ad: x.ad, d: `${p.name}: ${deger.neden}` }); continue; }
    const fy = bizFiyat(x.fiyat, G.carpan); if (!fy) { bekle.push({ sku: s, ad: x.ad, d: 'fiyat okunamadı' }); continue; }
    ekle.push({ sku: s, ad: x.ad, x, productId: p.id, urun: p.name, degerler: deger.degerler, fiyat: fy, stok: Math.max(0, Math.floor(+x.stok || 0)), depo: (kardes.find((z) => (z.v.stocks || []).length === 1) || { v: { stocks: [{}] } }).v.stocks[0].stockLocationId || null });
  }
  return { fiyat, onay: F.onay, stok: durdur ? [] : stok, durdur, atla, eslesen, ekle, bekle };
}

// Seçenek değerleri: ürünün her seçenek tipi için (Renk Seçimi → renk, Boy → boy). Kardeşlerin değerleri aynı kuralla bulunabilmeli.
function degerBul(sira, parca, kardes, turler, p) {
  if (!sira.length) return { ok: false, neden: 'üründe seçenek tipi yok (ikas, bir paketin içindeki ürünün seçeneklerini değiştirmeye izin vermez); seçenek elle eklenmeli ya da ayrı ürün açılmalı' };
  if (!parca) return { ok: false, neden: 'Serinova adından seçenek çıkarılamadı' };
  const ad = (t) => (turler.get(t) || {}).name || '', degerler = [];
  const bul = (t, isim, kullanilan) => { const vals = (turler.get(t) || {}).values || [], k = kucuk(isim); if (!k) return { yok: true };
    const on = vals.filter((v) => kullanilan.has(v.id) && (kucuk(v.name) === k || kucuk(v.name).startsWith(k + ' ('))); if (on.length === 1) return { id: on[0].id, name: on[0].name }; // önce üründe kullanılan değerler
    const tam = vals.filter((v) => kucuk(v.name) === k); if (tam.length === 1 && !on.length) return { id: tam[0].id, name: tam[0].name };
    return tam.length > 1 || on.length > 1 ? { cok: true } : { yok: true }; };
  for (const t of sira) {
    const n = kucuk(ad(t.variantTypeId)), alan = /renk/.test(n) ? 'renk' : /boy|numara|ölçü|hacim/.test(n) ? 'boy' : null;
    if (!alan) return { ok: false, neden: `seçenek tipi tanınmadı (${ad(t.variantTypeId)})` };
    const kul = new Set(t.variantValueIds || []);
    for (const z of kardes) { const pz = secenekParca(z.y.ad), r = pz && bul(t.variantTypeId, pz[alan], kul), gercek = (z.v.variantValueIds || []).find((q) => q.variantTypeId === t.variantTypeId);
      if (!r || !r.id || !gercek || r.id !== gercek.variantValueId) return { ok: false, neden: `kardeş seçeneklerin "${ad(t.variantTypeId)}" değeri adlardan çıkarılamadı; elle eklenmeli` }; }
    const r = bul(t.variantTypeId, parca[alan], kul);
    if (r.cok) return { ok: false, neden: `"${parca[alan]}" için birden çok "${ad(t.variantTypeId)}" değeri var` };
    degerler.push({ variantTypeId: t.variantTypeId, variantValueId: r.id || null, yeniAd: r.id ? null : parca[alan], tip: ad(t.variantTypeId) });
  }
  if (p.variants.some((v) => degerler.every((d) => d.variantValueId && (v.variantValueIds || []).some((q) => q.variantTypeId === d.variantTypeId && q.variantValueId === d.variantValueId)))) return { ok: false, neden: 'bu seçenek değerleriyle başka stok kodlu bir seçenek zaten var' };
  return { ok: true, degerler };
}

// Eksik değer adını seçenek tipine ekler (saveVariantType tüm değerleri yazar: önce tip okunur, yalnız yeni değer eklenir)
async function degerEkle(o, typeId, isim) {
  const t = (await o.c.gql('{ listVariantType { id name selectionType values { id name colorCode thumbnailImageId } } }')).listVariantType.find((x) => x.id === typeId);
  if (!t) throw new Error('seçenek tipi bulunamadı');
  const var_ = t.values.find((v) => kucuk(v.name) === kucuk(isim)); if (var_) return var_.id;
  const girdi = await uyarla(o.c, o.onb, { ...t, values: [...t.values, { name: isim }] }, 'VariantTypeInput');
  const r = (await o.c.gql('mutation($input: VariantTypeInput!) { saveVariantType(input: $input) { id values { id name } } }', { input: girdi })).saveVariantType;
  if (r.values.length !== t.values.length + 1 || !t.values.every((v) => r.values.some((y) => y.id === v.id && y.name === v.name))) throw new Error('seçenek tipi değerleri beklenmedik biçimde değişti');
  return (r.values.find((v) => kucuk(v.name) === kucuk(isim)) || {}).id;
}

const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const disi = (p, yeniSku) => JSON.stringify({ ...p, updatedAt: undefined, metaData: p.metaData ? { ...p.metaData, updatedAt: undefined } : p.metaData, productVariantTypes: undefined,
  variants: (p.variants || []).filter((v) => !yeniSku || BUYUK(v.sku) !== yeniSku).map((v) => ({ ...v, updatedAt: undefined, prices: (v.prices || []).filter((x) => x.priceListId), stocks: undefined })) });

// Bir mağaza: oku → planla → yaz → yeniden oku → doğrula. uygula=false: yalnız plan.
export async function magazaSerinova(m, G, { uygula = true, f = fetch, gorselAl } = {}) {
  const c = ikasIstemci(m, f), o = await ikasOturum(c), once = await ikasSerinova(o);
  const turler = new Map((await c.gql('{ listVariantType { id name values { id name } } }')).listVariantType.map((t) => [t.id, t]));
  const P = ikasPlan(once, G, turler);
  const r = { t: Date.now(), ad: m.ad, store: m.store, urun: once.length, eslesen: P.eslesen, fiyat: [], stok: [], eklenen: [], bekleyen: P.bekle, onay: P.onay, atlanan: P.atla, durduruldu: P.durdur };
  if (!uygula) { r.fiyat = P.fiyat.map((x) => ({ sku: x.sku, ad: x.ad, d: x.d })); r.stok = P.stok.map((x) => ({ sku: x.sku, ad: x.ad, d: x.d })); r.eklenecek = P.ekle.map((x) => ({ sku: x.sku, ad: x.urun, d: x.degerler.map((d) => d.tip + ': ' + (d.yeniAd ? d.yeniAd + ' (yeni değer)' : d.variantValueId)).join(', ') + ' · ' + x.fiyat + ' TL' })); return r; }
  const hata = [];
  // 1) Yeni seçenekler
  for (const x of P.ekle) {
    try {
      for (const d of x.degerler) if (!d.variantValueId) d.variantValueId = await degerEkle(o, d.variantTypeId, d.yeniAd);
      const p = await urunOku(o, x.productId); if (!p) throw new Error('ürün okunamadı');
      if (p.variants.some((v) => BUYUK(v.sku) === BUYUK(x.sku))) continue;
      const pvt = (p.productVariantTypes || []).map((t) => { const d = x.degerler.find((z) => z.variantTypeId === t.variantTypeId); return d && !(t.variantValueIds || []).includes(d.variantValueId) ? { ...t, variantValueIds: [...t.variantValueIds, d.variantValueId] } : t; });
      const yeni = { sku: x.sku, barcodeList: x.x.bar ? [x.x.bar] : [], isActive: true, sellIfOutOfStock: false, variantValueIds: x.degerler.map((d) => ({ variantTypeId: d.variantTypeId, variantValueId: d.variantValueId })), prices: [{ sellPrice: x.fiyat }] };
      await urunKaydet(o, { ...p, productVariantTypes: pvt, variants: [...p.variants, yeni] });
      let s = await urunOku(o, x.productId); const v = s && s.variants.find((q) => BUYUK(q.sku) === BUYUK(x.sku));
      if (!v) throw new Error('kayıttan sonra seçenek görünmedi');
      if (disi(p) !== disi(s, BUYUK(x.sku))) hata.push(`${x.urun}: yeni seçenek dışında bir alan değişti`);
      let gorsel = 'görsel yok';
      if (x.x.img && gorselAl) { try { const b = await gorselAl(x.x.img); const g = await f('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.token() }, body: JSON.stringify({ productImage: { variantIds: [v.id], base64: b64(b), order: 0, isMain: true } }) }); gorsel = g.ok ? 'görsel eklendi' : 'görsel yüklenemedi (' + g.status + ')'; if (!g.ok) hata.push(`${x.urun} / ${x.sku}: ${gorsel}`); } catch (e) { gorsel = 'görsel alınamadı'; hata.push(`${x.urun} / ${x.sku}: ${gorsel}`); } }
      const depo = x.depo; if (depo) await c.gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: [{ productId: x.productId, variantId: v.id, stockLocationId: depo, stockCount: x.stok }] } });
      else hata.push(`${x.urun} / ${x.sku}: depo bulunamadı, stok yazılmadı`);
      r.eklenen.push({ sku: x.sku, ad: x.urun + ' – ' + x.degerler.map((d) => d.yeniAd || ((turler.get(d.variantTypeId) || { values: [] }).values.find((q) => q.id === d.variantValueId) || {}).name || '').join(' / '), d: `${x.fiyat} TL · ${x.stok} adet · ${gorsel}` });
    } catch (e) { r.bekleyen.push({ sku: x.sku, ad: x.urun, d: 'eklenemedi: ' + String(e.message || e).slice(0, 160) }); }
  }
  // 2) Fiyatlar (indirimli fiyat, alış fiyatı ve para birimi korunur)
  for (let i = 0; i < P.fiyat.length; i += 50) await c.gql('mutation($input: SaveVariantPricesInput!) { saveVariantPrices(input: $input) }', { input: { variantPriceInputs: P.fiyat.slice(i, i + 50).map((x) => ({ productId: x.productId, variantId: x.variantId, price: { sellPrice: x.yeni, discountPrice: x.eski ? x.eski.discountPrice ?? null : null, ...(x.eski && x.eski.currency ? { currency: x.eski.currency } : {}), ...(x.eski && x.eski.buyPrice != null ? { buyPrice: x.eski.buyPrice } : {}) } })) } });
  // 3) Stoklar
  for (let i = 0; i < P.stok.length; i += 50) await c.gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: P.stok.slice(i, i + 50).map((x) => ({ productId: x.productId, variantId: x.variantId, stockLocationId: x.stockLocationId, stockCount: x.yeni })) } });
  // 4) Doğrulama
  if (P.fiyat.length || P.stok.length) {
    const S = new Map((await ikasSerinova(o)).map((p) => [p.id, p])), O = new Map(once.map((p) => [p.id, p]));
    const yeniSku = new Set(r.eklenen.map((x) => BUYUK(x.sku)));
    for (const x of P.fiyat) { const v = (S.get(x.productId) || { variants: [] }).variants.find((q) => q.id === x.variantId), fv = v && anaFiyat(v);
      if (!fv || kurus(fv.sellPrice) !== kurus(x.yeni)) hata.push(`${x.ad}: fiyat ${fv ? fv.sellPrice : '–'} okundu, ${x.yeni} bekleniyordu`); else r.fiyat.push({ sku: x.sku, ad: x.ad, d: x.d }); }
    for (const x of P.stok) { const v = (S.get(x.productId) || { variants: [] }).variants.find((q) => q.id === x.variantId);
      if (!v || stokTop(v) !== x.yeni) hata.push(`${x.ad}: stok ${v ? stokTop(v) : '–'} okundu, ${x.yeni} bekleniyordu`); else r.stok.push({ sku: x.sku, ad: x.ad, d: x.d }); }
    const yalin = (p) => JSON.stringify({ ...JSON.parse(disi(p)), variants: (p.variants || []).filter((v) => !yeniSku.has(BUYUK(v.sku))).map((v) => ({ ...v, updatedAt: undefined, prices: undefined, stocks: undefined })) });
    for (const [id, p] of O) { const s = S.get(id); if (!s) { hata.push(`${p.name}: yazımdan sonra okunamadı`); continue; } if (!r.eklenen.some((x) => s.variants.some((v) => BUYUK(v.sku) === BUYUK(x.sku))) && yalin(p) !== yalin(s)) hata.push(`${p.name}: fiyat ve stok dışında bir alan değişti`); }
  }
  if (hata.length) r.dogrulama = hata.slice(0, 30);
  return r;
}

// serinova-takip.js tur sonunda çağırır: her iki mağaza sırayla. Dönen: [mağaza raporu]
export async function serinovaIkas(env, G, { f = fetch, gorselAl } = {}) {
  if (!TE_MI) return [];
  const a = (await env.SIPARIS.get(AYAR, 'json')) || {};
  const M = (a.magazalar || []).filter((m) => m.store && m.id && m.secret);
  const out = [];
  for (const m of M) { try { out.push(await magazaSerinova(m, G, { f, gorselAl })); } catch (e) { out.push({ t: Date.now(), ad: m.ad, store: m.store, hata: String(e.message || e).slice(0, 300) }); } }
  return out;
}
