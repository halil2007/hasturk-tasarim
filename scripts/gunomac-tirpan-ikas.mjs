#!/usr/bin/env node
// Gunomac Akülü Tırpan: HasTürk Gübre (hg) ve Tarım Dünyası (td) ikas mağazalarına YENİ ürün (sahibinin onayıyla, Aralık 2026).
// Yöntem hg-ozel-toprak-ikas.mjs ile aynı: yalnız saveProduct (yeni kayıt; aynı adres, ad ya da SKU varsa durur), görsel yükleme
// ve bu ürünün stoğu; başka ürüne dokunmaz. Seçeneksiz tek ürün: 6.500 TL (KDV dahil, indirimsiz), stok 100, SKU GNM-TRP-21V.
// Marka Gunomac (yoksa marka kaydı açılır; mağazadaki Gunomac pompaları "Guno" markasında, ona dokunulmaz), KDV etiketi kdv_20,
// kategori Bahçe Ekipmanları › Budama, Çim, Çit Makasları ve Testereleri, Google kategorisi 1223 (Outdoor Power Equipment › Weed/String Trimmers).
// Satış kanalı yalnız mağazanın kendi vitrini (HasTürk hasturkgubre, TD hasturktarimdunyasi); yazımdan sonra her şey geri okunur.
// Metin: veri/tohumexpress/gunomac-akulu-tirpan/metin.json (hg / td). Görseller: gunomac-tirpan-gorsel.py --ikas <klasör> çıktısı (0.jpg … 5.jpg).
//   node scripts/gunomac-tirpan-ikas.mjs <hg|td> <görsel klasörü> [--uygula]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const [site, GDIR] = process.argv.slice(2), UYGULA = process.argv.includes('--uygula');
const S = {
  hg: { store: 'hasturkgubre', id: 'HASTURK_IKAS_CLIENT_ID', sec: 'HASTURK_IKAS_CLIENT_SECRET', depo: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2', kanal: '43b7e3b0-dd5b-4a54-abde-8ef9a8c4f565' },
  td: { store: 'hasturktarimdunyasi', id: 'TD_IKAS_CLIENT_ID', sec: 'TD_IKAS_CLIENT_SECRET', depo: 'b5686f45-ee9c-437d-bd37-95f03244fe42', kanal: '52f0323e-743d-44a5-84a6-abf5ce49ce2b' },
}[site];
if (!S || !GDIR) throw new Error('kullanım: <hg|td> <görsel klasörü> [--uygula]');
const D = JSON.parse(readFileSync(new URL('../veri/tohumexpress/gunomac-akulu-tirpan/metin.json', import.meta.url), 'utf8')), M = D[site];
const KAT = ['Bahçe Ekipmanları', 'Budama, Çim, Çit Makasları ve Testereleri'];
const GORSEL = D.gorsel.map((_, i) => readFileSync(join(GDIR, i + '.jpg')));
if (M.metab.length > 60 || M.meta.length < 120 || M.meta.length > 160) throw new Error('meta uzunluğu');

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
  const v = L.data.find((p) => (p.metaData && p.metaData.slug === D.slug) || norm(p.name) === norm(D.ad) || /tırpan/.test(norm(p.name)) || p.variants.some((x) => String(x.sku || '').toUpperCase() === D.sku));
  if (v) { console.log('ürün zaten var, dokunulmadı:', v.id, v.name); process.exit(0); }
  if (!L.hasNext) break;
}
const cats = (await gql('{ listCategory { id name parentId } }')).listCategory;
const ana = cats.find((c) => c.name === KAT[0] && !c.parentId), alt = ana && cats.find((c) => c.name === KAT[1] && c.parentId === ana.id);
if (!alt) throw new Error('kategori bulunamadı');
const tag = (await gql('{ listProductTag { id name } }')).listProductTag.find((t) => t.name === 'kdv_20');
if (!tag) throw new Error('kdv_20 etiketi yok');
const kanal = (await gql('{ listSalesChannel { id name type } }')).listSalesChannel.find((k) => k.id === S.kanal && k.type === 'STOREFRONT');
if (!kanal) throw new Error('vitrin kanalı bulunamadı');
let marka = (await gql('{ listProductBrand { id name } }')).listProductBrand.find((b) => norm(b.name) === norm(D.marka));
console.log(site, S.store, '| kategori:', KAT.join(' › '), '| marka:', marka ? marka.id : '(açılacak) ' + D.marka, '| kanal:', kanal.name, '|', M.metab);
if (!UYGULA) process.exit(0);
if (!marka) { marka = (await gql('mutation($input: ProductBrandInput!) { saveProductBrand(input: $input) { id name } }', { input: { name: D.marka } })).saveProductBrand; console.log('marka açıldı:', marka.id); }
const inp = {
  name: D.ad, type: 'PHYSICAL', description: M.aciklama, metaData: { slug: D.slug, pageTitle: M.metab, description: M.meta },
  categoryIds: [alt.id], brandId: marka.id, tagIds: [tag.id], googleTaxonomyId: D.google,
  salesChannelIds: [kanal.id], salesChannels: [{ id: kanal.id, status: 'VISIBLE' }], productVariantTypes: [],
  variants: [{ isActive: true, sellIfOutOfStock: false, sku: D.sku, variantValueIds: [], prices: [{ sellPrice: D.fiyat }] }],
};
const p = (await gql('mutation($input: ProductInput!) { saveProduct(input: $input) { id variants { id sku } } }', { input: inp })).saveProduct;
console.log('ürün açıldı:', p.id, p.variants[0].id);
const vIds = p.variants.map((v) => v.id);
for (let i = 0; i < GORSEL.length; i++) {
  const r = await fetch('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
    body: JSON.stringify({ productImage: { variantIds: vIds, base64: GORSEL[i].toString('base64'), order: i, isMain: i === 0 } }) });
  console.log('görsel', i, r.status, (await r.text()).slice(0, 80));
}
await gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: vIds.map((v) => ({ productId: p.id, variantId: v, stockLocationId: S.depo, stockCount: D.stok })) } });
// Geri okuma ve denetim
let K;
for (let i = 0; i < 8; i++) {
  await new Promise((ok) => setTimeout(ok, 5000));
  K = (await gql('query($id:StringFilterInput){ listProduct(id: $id) { data { id name categoryIds brandId tagIds googleTaxonomyId salesChannelIds salesChannels { id status } metaData { slug pageTitle description } variants { id sku isActive sellIfOutOfStock prices { sellPrice discountPrice } stocks { stockLocationId stockCount } images { imageId isMain order } } } } }', { id: { eq: p.id } })).listProduct.data[0];
  if (K && K.variants[0].images.length === GORSEL.length && K.variants[0].stocks.length) break;
}
const hata = [], v = K.variants[0];
if (K.name !== D.ad) hata.push('ad: ' + K.name);
if (JSON.stringify(K.salesChannelIds) !== JSON.stringify([kanal.id])) hata.push('kanal listesi: ' + JSON.stringify(K.salesChannelIds));
if (K.salesChannels.some((c) => c.id !== kanal.id && c.status !== 'PASSIVE') || !K.salesChannels.some((c) => c.id === kanal.id && c.status === 'VISIBLE')) hata.push('kanal durumu: ' + JSON.stringify(K.salesChannels));
if (K.googleTaxonomyId !== D.google) hata.push('google: ' + K.googleTaxonomyId);
if (K.brandId !== marka.id || JSON.stringify(K.categoryIds) !== JSON.stringify([alt.id]) || JSON.stringify(K.tagIds) !== JSON.stringify([tag.id])) hata.push('marka/kategori/etiket');
if (K.metaData.slug !== D.slug || K.metaData.pageTitle !== M.metab || K.metaData.description !== M.meta) hata.push('meta: ' + JSON.stringify(K.metaData));
if (K.variants.length !== 1 || v.sku !== D.sku || v.prices[0].sellPrice !== D.fiyat || v.prices[0].discountPrice != null || v.sellIfOutOfStock !== false || !v.isActive) hata.push('varyant: ' + JSON.stringify(v));
if (!v.stocks.some((s) => s.stockLocationId === S.depo && s.stockCount === D.stok)) hata.push('stok: ' + JSON.stringify(v.stocks));
if (v.images.length !== GORSEL.length || !v.images.some((x) => x.isMain)) hata.push('görsel: ' + JSON.stringify(v.images));
console.log(JSON.stringify({ ...K, marka: marka.name }));
if (hata.length) { console.error('DENETİM HATASI:\n' + hata.join('\n')); process.exit(1); }
console.log('denetim tamam:', site, D.slug, p.id, v.id);
