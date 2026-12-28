#!/usr/bin/env node
// Gunomac Akülü Tırpan yedek parçaları: HasTürk Gübre (hg) ve Tarım Dünyası (td) ikas mağazalarına YENİ ürün (sahibinin isteği, Aralık 2026).
// Yöntem hg-ozel-toprak-ikas.mjs ile aynı: saveProduct (aynı adres, ad ya da SKU varsa durur) → görseller → stok → geri okuma ve denetim.
// Tek seçenekli ürün. Kategori Bahçe Ekipmanları › Bahçe El Aletleri (Serinova yedek tekerleğiyle aynı yer); etiket kdv_20; marka Gunomac
// (mağazada yoksa açılır; sahibinin kararı). Google kategorisi: adaptör 4564 (Elektrikli Bahçe Ekipman Aksesuarları), batarya 7333
// (Dış Mekan Elektrikli Ekipman Bataryaları). Fiyat Gunomac sayfasındaki güncel fiyat (KDV dahil), indirim yok; stok 100.
// Satış kanalı: yalnız mağazanın kendi vitrini; B2B, Hepsiburada ve uygulama kanalları kapalı.
//   node scripts/gunomac-tirpan-yedek-ikas.mjs <hg|td> <adres> [--uygula]
import { readFileSync } from 'node:fs';
const [site, slug] = process.argv.slice(2), UYGULA = process.argv.includes('--uygula');
const S = {
  hg: { store: 'hasturkgubre', id: 'HASTURK_IKAS_CLIENT_ID', sec: 'HASTURK_IKAS_CLIENT_SECRET', depo: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2', kanal: '43b7e3b0-dd5b-4a54-abde-8ef9a8c4f565' },
  td: { store: 'hasturktarimdunyasi', id: 'TD_IKAS_CLIENT_ID', sec: 'TD_IKAS_CLIENT_SECRET', depo: 'b5686f45-ee9c-437d-bd37-95f03244fe42', kanal: '52f0323e-743d-44a5-84a6-abf5ce49ce2b' },
}[site];
if (!S || !slug) throw new Error('kullanım: <hg|td> <adres> [--uygula]');
const D = JSON.parse(readFileSync(new URL('../veri/tohumexpress/gunomac-tirpan-yedek/metin.json', import.meta.url), 'utf8')).urunler[slug];
if (!D) throw new Error('ürün yok: ' + slug);
const M = D[site], STOK = 100;
const GORSEL = D.gorsel.map((g) => readFileSync(new URL('../veri/tohumexpress/gunomac-tirpan-yedek/' + g + '.webp', import.meta.url)));

const tr = await fetch(`https://${S.store}.myikas.com/api/admin/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: process.env[S.id], client_secret: process.env[S.sec] }) });
if (!tr.ok) throw new Error('token alınamadı: ' + tr.status);
const TOKEN = (await tr.json()).access_token;
async function gql(query, variables = {}) {
  const r = await fetch('https://api.myikas.com/api/v1/admin/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify({ query, variables }) });
  const j = await r.json(); if (j.errors) throw new Error(JSON.stringify(j.errors).slice(0, 800)); return j.data;
}
const norm = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
for (let page = 1; ; page++) {
  const L = (await gql('query($p:Int){ listProduct(pagination: { page: $p, limit: 200 }) { data { id name metaData { slug } variants { sku } } hasNext } }', { p: page })).listProduct;
  const v = L.data.find((p) => (p.metaData && p.metaData.slug === slug) || norm(p.name) === norm(D.ad) || p.variants.some((x) => String(x.sku || '').toUpperCase() === D.sku));
  if (v) { console.log('ürün zaten var, dokunulmadı:', v.id, v.name); process.exit(0); }
  if (!L.hasNext) break;
}
const cats = (await gql('{ listCategory { id name parentId } }')).listCategory;
const kok = cats.find((c) => c.name === 'Bahçe Ekipmanları' && !c.parentId);
const kat = kok && cats.find((c) => c.name === 'Bahçe El Aletleri' && c.parentId === kok.id);
if (!kat) throw new Error('kategori bulunamadı: Bahçe Ekipmanları › Bahçe El Aletleri');
const etiket = (await gql('{ listProductTag { id name } }')).listProductTag.find((t) => t.name === 'kdv_20');
if (!etiket) throw new Error('kdv_20 etiketi yok');
const kanal = (await gql('{ listSalesChannel { id name type } }')).listSalesChannel.find((k) => k.id === S.kanal && k.type === 'STOREFRONT');
if (!kanal) throw new Error('vitrin kanalı bulunamadı');
let marka = (await gql('{ listProductBrand { id name } }')).listProductBrand.filter((b) => b.name === 'Gunomac');
if (marka.length > 1) throw new Error('birden fazla Gunomac markası: ' + JSON.stringify(marka));
console.log(site, S.store, '|', D.ad, '|', D.sku, '|', D.fiyat, 'TL | kategori', kat.id, '| etiket', etiket.id, '| marka', marka[0] ? marka[0].id : 'YOK (açılacak)', '| kanal', kanal.name, '| google', D.google, '|', M.metab);
if (!UYGULA) process.exit(0);
if (!marka.length) marka = [(await gql('mutation($input: ProductBrandInput!) { saveProductBrand(input: $input) { id name } }', { input: { name: 'Gunomac' } })).saveProductBrand], console.log('marka açıldı:', marka[0].id);
const BRAND = marka[0].id;
const inp = {
  name: D.ad, type: 'PHYSICAL', description: M.aciklama, metaData: { slug, pageTitle: M.metab, description: M.meta },
  categoryIds: [kat.id], brandId: BRAND, tagIds: [etiket.id], googleTaxonomyId: D.google,
  salesChannelIds: [kanal.id], salesChannels: [{ id: kanal.id, status: 'VISIBLE' }],
  variants: [{ isActive: true, sellIfOutOfStock: false, sku: D.sku, variantValueIds: [], prices: [{ sellPrice: D.fiyat }] }],
};
const p = (await gql('mutation($input: ProductInput!) { saveProduct(input: $input) { id variants { id sku } } }', { input: inp })).saveProduct;
console.log('ürün açıldı:', p.id);
const vIds = p.variants.map((v) => v.id);
for (const [i, g] of GORSEL.entries()) {
  const r = await fetch('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
    body: JSON.stringify({ productImage: { variantIds: vIds, base64: g.toString('base64'), order: i, isMain: i === 0 } }) });
  console.log('görsel', i, r.status, (await r.text()).slice(0, 120));
}
await gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: vIds.map((v) => ({ productId: p.id, variantId: v, stockLocationId: S.depo, stockCount: STOK })) } });
let K;
for (let i = 0; i < 8; i++) {
  await new Promise((ok) => setTimeout(ok, 5000));
  K = (await gql('query($id:StringFilterInput){ listProduct(id: $id) { data { id name brandId categoryIds tagIds googleTaxonomyId salesChannelIds salesChannels { id status } metaData { slug pageTitle description } variants { sku isActive sellIfOutOfStock prices { sellPrice discountPrice } stocks { stockLocationId stockCount } images { imageId isMain order } } } } }', { id: { eq: p.id } })).listProduct.data[0];
  if (K && K.variants.every((v) => v.images.length === GORSEL.length && v.stocks.length)) break;
}
const hata = [];
if (K.name !== D.ad) hata.push('ad: ' + K.name);
if (K.brandId !== BRAND) hata.push('marka: ' + K.brandId);
if (JSON.stringify(K.categoryIds) !== JSON.stringify([kat.id])) hata.push('kategori: ' + JSON.stringify(K.categoryIds));
if (JSON.stringify(K.tagIds) !== JSON.stringify([etiket.id])) hata.push('etiket: ' + JSON.stringify(K.tagIds));
if (JSON.stringify(K.salesChannelIds) !== JSON.stringify([kanal.id])) hata.push('kanal listesi: ' + JSON.stringify(K.salesChannelIds));
if (K.salesChannels.some((c) => c.id !== kanal.id && c.status !== 'PASSIVE') || !K.salesChannels.some((c) => c.id === kanal.id && c.status === 'VISIBLE')) hata.push('kanal durumu: ' + JSON.stringify(K.salesChannels));
if (K.googleTaxonomyId !== D.google) hata.push('google: ' + K.googleTaxonomyId);
if (K.metaData.slug !== slug || K.metaData.pageTitle !== M.metab || K.metaData.description !== M.meta) hata.push('meta: ' + JSON.stringify(K.metaData));
for (const v of K.variants) {
  if (v.sku !== D.sku || v.prices[0].sellPrice !== D.fiyat || v.prices[0].discountPrice != null || v.sellIfOutOfStock !== false || !v.isActive) hata.push('varyant: ' + JSON.stringify(v));
  if (!v.stocks.some((s) => s.stockLocationId === S.depo && s.stockCount === STOK)) hata.push('stok: ' + JSON.stringify(v.stocks));
  if (v.images.length !== GORSEL.length || !v.images.some((x) => x.isMain)) hata.push('görsel: ' + JSON.stringify(v.images));
}
console.log(JSON.stringify(K));
if (hata.length) { console.error('DENETİM HATASI:\n' + hata.join('\n')); process.exit(1); }
console.log('denetim tamam:', site, slug, p.id);
