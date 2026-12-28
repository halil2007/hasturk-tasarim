#!/usr/bin/env node
// Gunomac 16 Lt Pompa Bataryası 12V 8Ah: HasTürk Gübre (hg) ve Tarım Dünyası (td) ikas mağazalarına YENİ ürün (sahibinin onayıyla, Aralık 2026).
// Yöntem scripts/hg-ozel-toprak-ikas.mjs ile aynı: saveProduct (aynı adres, ad ya da SKU varsa durur) → görsel → stok → geri okuma.
// Tek seçenekli ürün (Gunomac sayfasında varyant yok). Fiyat 1.050 TL KDV dahil, indirim yok, stok 100, etiket kdv_20.
// Kategori: Bahçe Ekipmanları › İlaçlama Pompaları › İlaçlama Pompası Yedek Parçası (mağazadaki pompa yedek parçalarıyla aynı).
// Marka: Gunomac (yoksa açılır). Google: 7333 Outdoor Power Equipment Batteries.
// Satış kanalı: yalnız mağazanın kendi vitrini (B2B, Hepsiburada ve uygulama kanalları kapalı); geri okunup denetlenir.
// Metin: veri/tohumexpress/gunomac-16-lt-pompa-bataryasi-12v-8ah/metin.json (scripts/gunomac-pompa-bataryasi-metin.mjs üretir).
//   node scripts/gunomac-pompa-bataryasi-ikas.mjs <hg|td> [--uygula]
import { readFileSync } from 'node:fs';
const site = process.argv[2], UYGULA = process.argv.includes('--uygula');
const S = {
  hg: { store: 'hasturkgubre', id: 'HASTURK_IKAS_CLIENT_ID', sec: 'HASTURK_IKAS_CLIENT_SECRET', depo: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2', kanal: '43b7e3b0-dd5b-4a54-abde-8ef9a8c4f565', kat: 'fdbd92ca-ebeb-4b1c-a72f-5f2826a272da' },
  td: { store: 'hasturktarimdunyasi', id: 'TD_IKAS_CLIENT_ID', sec: 'TD_IKAS_CLIENT_SECRET', depo: 'b5686f45-ee9c-437d-bd37-95f03244fe42', kanal: '52f0323e-743d-44a5-84a6-abf5ce49ce2b', kat: '31d48849-ac51-442b-a548-3d7b8b5f0d28' },
}[site];
if (!S) throw new Error('kullanım: <hg|td> [--uygula]');
const D = JSON.parse(readFileSync(new URL('../veri/tohumexpress/gunomac-16-lt-pompa-bataryasi-12v-8ah/metin.json', import.meta.url), 'utf8')), M = D[site];
const GORSEL = readFileSync(new URL('../veri/tohumexpress/gorsel/953a2786-2703-4f73-8ce6-cd126f76e942/' + D.slug + '.webp', import.meta.url));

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
  const v = L.data.find((p) => (p.metaData && p.metaData.slug === D.slug) || norm(p.name) === norm(D.ad) || p.variants.some((x) => String(x.sku || '').toUpperCase() === D.sku));
  if (v) { console.log('ürün zaten var, dokunulmadı:', v.id, v.name); process.exit(0); }
  if (!L.hasNext) break;
}
const kat = (await gql('{ listCategory { id name } }')).listCategory.find((c) => c.id === S.kat);
if (!kat || kat.name !== 'İlaçlama Pompası Yedek Parçası') throw new Error('kategori bulunamadı');
const kdv = (await gql('{ listProductTag { id name } }')).listProductTag.find((t) => t.name === 'kdv_20');
if (!kdv) throw new Error('kdv_20 etiketi yok');
const kanal = (await gql('{ listSalesChannel { id name type } }')).listSalesChannel.find((k) => k.id === S.kanal && k.type === 'STOREFRONT');
if (!kanal) throw new Error('vitrin kanalı bulunamadı');
let marka = (await gql('{ listProductBrand { id name } }')).listProductBrand.find((b) => norm(b.name) === 'gunomac');
console.log(site, S.store, '| kategori:', kat.name, '| kanal:', kanal.name, '| marka:', marka ? marka.id : '(açılacak)', '|', D.fiyat, 'TL | stok', D.stok, '|', M.metab);
if (!UYGULA) process.exit(0);
if (!marka) { marka = (await gql('mutation($input: ProductBrandInput!) { saveProductBrand(input: $input) { id name } }', { input: { name: 'Gunomac', salesChannelIds: [kanal.id] } })).saveProductBrand; console.log('marka açıldı:', marka.id); }
const inp = {
  name: D.ad, type: 'PHYSICAL', description: M.aciklama, metaData: { slug: D.slug, pageTitle: M.metab, description: M.meta },
  categoryIds: [kat.id], brandId: marka.id, tagIds: [kdv.id], googleTaxonomyId: D.google,
  salesChannelIds: [kanal.id], salesChannels: [{ id: kanal.id, status: 'VISIBLE' }],
  variants: [{ isActive: true, sellIfOutOfStock: false, sku: D.sku, variantValueIds: [], prices: [{ sellPrice: D.fiyat }] }],
};
const p = (await gql('mutation($input: ProductInput!) { saveProduct(input: $input) { id variants { id sku } } }', { input: inp })).saveProduct;
console.log('ürün açıldı:', p.id);
const vIds = p.variants.map((v) => v.id);
const r = await fetch('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
  body: JSON.stringify({ productImage: { variantIds: vIds, base64: GORSEL.toString('base64'), order: 0, isMain: true } }) });
console.log('görsel:', r.status, (await r.text()).slice(0, 120));
await gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: vIds.map((v) => ({ productId: p.id, variantId: v, stockLocationId: S.depo, stockCount: D.stok })) } });
let K;
for (let i = 0; i < 6; i++) {
  await new Promise((ok) => setTimeout(ok, 5000));
  K = (await gql('query($id:StringFilterInput){ listProduct(id: $id) { data { id name categoryIds brandId tagIds googleTaxonomyId salesChannelIds salesChannels { id status } metaData { slug pageTitle description } variants { sku isActive sellIfOutOfStock prices { sellPrice discountPrice } stocks { stockLocationId stockCount } images { imageId isMain } } } } }', { id: { eq: p.id } })).listProduct.data[0];
  if (K && K.variants.every((v) => v.images.length && v.stocks.length)) break;
}
const hata = [];
if (K.name !== D.ad) hata.push('ad: ' + K.name);
if (JSON.stringify(K.salesChannelIds) !== JSON.stringify([kanal.id])) hata.push('kanal listesi: ' + JSON.stringify(K.salesChannelIds));
if (K.salesChannels.some((c) => c.id !== kanal.id && c.status !== 'PASSIVE') || !K.salesChannels.some((c) => c.id === kanal.id && c.status === 'VISIBLE')) hata.push('kanal durumu: ' + JSON.stringify(K.salesChannels));
if (K.googleTaxonomyId !== D.google || K.brandId !== marka.id || JSON.stringify(K.categoryIds) !== JSON.stringify([kat.id])) hata.push('google/marka/kategori');
if (K.metaData.slug !== D.slug || K.metaData.pageTitle !== M.metab || K.metaData.description !== M.meta) hata.push('meta: ' + JSON.stringify(K.metaData));
for (const v of K.variants) {
  if (v.sku !== D.sku || v.prices[0].sellPrice !== D.fiyat || v.prices[0].discountPrice != null || v.sellIfOutOfStock !== false || !v.isActive) hata.push('varyant: ' + JSON.stringify(v));
  if (!v.stocks.some((s) => s.stockLocationId === S.depo && s.stockCount === D.stok)) hata.push('stok');
  if (!v.images.some((x) => x.isMain)) hata.push('görsel');
}
console.log(JSON.stringify(K));
if (hata.length) { console.error('DENETİM HATASI:\n' + hata.join('\n')); process.exit(1); }
console.log('denetim tamam:', site, D.slug);
