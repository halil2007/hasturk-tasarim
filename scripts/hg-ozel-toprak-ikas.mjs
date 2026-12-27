#!/usr/bin/env node
// Yeni HG özel toprakları: HasTürk Gübre (hg) ve Tarım Dünyası (td) ikas mağazalarına YENİ ürün (sahibinin onayıyla, Aralık 2026).
// Yalnız saveProduct (yeni kayıt; aynı adres, ad ya da SKU varsa durur), görsel yükleme ve bu ürünün stoğu. Başka ürüne dokunmaz.
// Marka, kategori (Topraklar › Özel Bitki Toprakları), KDV etiketi ve varyant tipi (Farklı Paket Seçeneği) mağazadaki
// "HG Zamia Saksı Toprağı" ile aynı; Google kategorisi Topraklar (543678, HG topraklarının çoğu). Fiyat 249/349/549/1075 TL (KDV dahil), stok 1000.
// Satış kanalı (sahibinin kuralı): yalnız mağazanın kendi vitrini (HasTürk: "hasturkgubre", Tarım Dünyası: "hasturktarimdunyasi");
// B2B, pazar yeri ve diğer kanallar kapalı. Yazımdan sonra kanal listesi geri okunup denetlenir.
// Metin: veri/tohumexpress/yeni-topraklar/<slug>/metin.json (hg: kısa standart metin, td: tam metin). Görsel: aynı klasörde kaynak.webp.
//   node scripts/hg-ozel-toprak-ikas.mjs <hg|td> <slug> [--uygula]
import { readFileSync } from 'node:fs';
const [site, slug] = process.argv.slice(2), UYGULA = process.argv.includes('--uygula');
const S = {
  hg: { store: 'hasturkgubre', id: 'HASTURK_IKAS_CLIENT_ID', sec: 'HASTURK_IKAS_CLIENT_SECRET', depo: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2', kanal: 'hasturkgubre' },
  td: { store: 'hasturktarimdunyasi', id: 'TD_IKAS_CLIENT_ID', sec: 'TD_IKAS_CLIENT_SECRET', depo: 'b5686f45-ee9c-437d-bd37-95f03244fe42', kanal: 'hasturktarimdunyasi' },
}[site];
if (!S || !slug) throw new Error('kullanım: <hg|td> <slug> [--uygula]');
const P = new URL('../veri/tohumexpress/yeni-topraklar/' + slug + '/', import.meta.url);
const D = JSON.parse(readFileSync(new URL('metin.json', P), 'utf8')), M = D[site];
const GORSEL = readFileSync(new URL('kaynak.webp', P));
const FIYAT = [['5 Lt', 249, '05L'], ['10 Lt', 349, '10L'], ['20 Lt', 549, '20L'], ['40 Lt', 1075, '40L']];
const GOOGLE = '543678', ORNEK_SKU = 'HG-ZAM-05L', STOK = 1000;

const tr = await fetch(`https://${S.store}.myikas.com/api/admin/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: process.env[S.id], client_secret: process.env[S.sec] }) });
if (!tr.ok) throw new Error('token alınamadı: ' + tr.status);
const TOKEN = (await tr.json()).access_token;
async function gql(query, variables = {}) {
  const r = await fetch('https://api.myikas.com/api/v1/admin/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify({ query, variables }) });
  const j = await r.json(); if (j.errors) throw new Error(JSON.stringify(j.errors).slice(0, 800)); return j.data;
}
const norm = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
const SKU = FIYAT.map((f) => D.kod + f[2]);
for (let page = 1; ; page++) {
  const L = (await gql('query($p:Int){ listProduct(pagination: { page: $p, limit: 200 }) { data { id name metaData { slug } variants { sku } } hasNext } }', { p: page })).listProduct;
  const v = L.data.find((p) => (p.metaData && p.metaData.slug === slug) || norm(p.name) === norm(D.ad) || p.variants.some((x) => SKU.includes(String(x.sku || '').toUpperCase())));
  if (v) { console.log('ürün zaten var, dokunulmadı:', v.id, v.name); process.exit(0); }
  if (!L.hasNext) break;
}
const O = (await gql('query($s:StringFilterInput){ listProduct(sku: $s) { data { name categoryIds brandId tagIds productVariantTypes { variantTypeId } } } }', { s: { eq: ORNEK_SKU } })).listProduct.data[0];
if (!O || O.name !== 'HG Zamia Saksı Toprağı') throw new Error('örnek ürün bulunamadı');
const vt = (await gql('{ listVariantType { id name values { id name } } }')).listVariantType.find((t) => t.id === O.productVariantTypes[0].variantTypeId);
if (!vt || vt.name !== 'Farklı Paket Seçeneği') throw new Error('varyant tipi bulunamadı');
const deger = FIYAT.map(([d]) => { const x = vt.values.find((v) => v.name === d); if (!x) throw new Error('varyant değeri yok: ' + d); return x.id; });
const kanal = (await gql('{ listSalesChannel { id name type } }')).listSalesChannel.find((k) => k.name === S.kanal && k.type === 'STOREFRONT');
if (!kanal) throw new Error('vitrin kanalı bulunamadı: ' + S.kanal);
const inp = {
  name: D.ad, type: 'PHYSICAL', description: M.aciklama, metaData: { slug, pageTitle: M.metab, description: M.meta },
  categoryIds: O.categoryIds, brandId: O.brandId, tagIds: O.tagIds, googleTaxonomyId: GOOGLE,
  salesChannelIds: [kanal.id], salesChannels: [{ id: kanal.id, status: 'VISIBLE' }],
  productVariantTypes: [{ variantTypeId: vt.id, variantValueIds: deger, order: 0 }],
  variants: FIYAT.map(([d, f, k], i) => ({ isActive: true, sellIfOutOfStock: false, sku: D.kod + k, variantValueIds: [{ variantTypeId: vt.id, variantValueId: deger[i] }], prices: [{ sellPrice: f }] })),
};
console.log(site, S.store, '| örnek:', O.name, '| kanal:', kanal.name, '| fiyat', FIYAT.map((f) => f[1]).join('/'), 'TL | stok', STOK, '|', M.metab);
if (!UYGULA) process.exit(0);
const p = (await gql('mutation($input: ProductInput!) { saveProduct(input: $input) { id variants { id sku } } }', { input: inp })).saveProduct;
console.log('ürün açıldı:', p.id);
const vIds = p.variants.map((v) => v.id);
const r = await fetch('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
  body: JSON.stringify({ productImage: { variantIds: vIds, base64: GORSEL.toString('base64'), order: 0, isMain: true } }) });
console.log('görsel:', r.status, (await r.text()).slice(0, 120));
await gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: vIds.map((v) => ({ productId: p.id, variantId: v, stockLocationId: S.depo, stockCount: STOK })) } });
// Geri okuma ve denetim
let K;
for (let i = 0; i < 6; i++) {
  await new Promise((ok) => setTimeout(ok, 5000));
  K = (await gql('query($id:StringFilterInput){ listProduct(id: $id) { data { id name categoryIds brandId tagIds googleTaxonomyId salesChannelIds salesChannels { id status } metaData { slug pageTitle description } variants { sku isActive sellIfOutOfStock prices { sellPrice discountPrice } stocks { stockLocationId stockCount } images { imageId isMain } } } } }', { id: { eq: p.id } })).listProduct.data[0];
  if (K && K.variants.every((v) => v.images.length && v.stocks.length)) break;
}
const hata = [];
if (JSON.stringify(K.salesChannelIds) !== JSON.stringify([kanal.id])) hata.push('kanal listesi: ' + JSON.stringify(K.salesChannelIds));
if (K.salesChannels.some((c) => c.id !== kanal.id && c.status !== 'PASSIVE') || !K.salesChannels.some((c) => c.id === kanal.id && c.status === 'VISIBLE')) hata.push('kanal durumu: ' + JSON.stringify(K.salesChannels));
if (K.googleTaxonomyId !== GOOGLE) hata.push('google: ' + K.googleTaxonomyId);
if (K.metaData.slug !== slug || K.metaData.pageTitle !== M.metab) hata.push('meta: ' + JSON.stringify(K.metaData));
K.variants.forEach((v, i) => {
  if (v.sku !== SKU[i] || v.prices[0].sellPrice !== FIYAT[i][1] || v.prices[0].discountPrice != null || v.sellIfOutOfStock !== false || !v.isActive) hata.push('varyant: ' + JSON.stringify(v));
  if (!v.stocks.some((s) => s.stockLocationId === S.depo && s.stockCount === STOK)) hata.push('stok: ' + v.sku);
  if (!v.images.some((x) => x.isMain)) hata.push('görsel: ' + v.sku);
});
console.log(JSON.stringify(K));
if (hata.length) { console.error('DENETİM HATASI:\n' + hata.join('\n')); process.exit(1); }
console.log('denetim tamam:', site, slug);
