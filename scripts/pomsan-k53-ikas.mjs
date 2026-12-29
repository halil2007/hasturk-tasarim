#!/usr/bin/env node
// Pomsan 2 Lt Basınçlı İlaçlama Pompası (K-53): HasTürk Gübre (hg) ve Tarım Dünyası (td) ikas mağazalarına YENİ ürün (sahibinin isteği, Aralık 2026).
// Yöntem scripts/gunomac-tirpan-ikas.mjs ile aynı: saveProduct (aynı adres, ad ya da SKU varsa durur) → 2 görsel → stok → geri okuma.
// Tek seçenekli ürün. Fiyat 299 TL KDV dahil, indirim yok, stok 40, etiket kdv_10 (sahibinin kararı).
// Kategori: İlaçlama Pompaları + Manuel İlaçlama Pompaları + El Tipi İlaçlama Pompası (mağazadaki Uzman 2 Lt K-51 ile aynı); yeni kategori açılmaz.
// Marka: mağazadaki mevcut Pomsan markası (yoksa durur). Google: 1967 Lawn & Garden Sprayers (K-51 ile aynı).
// Satış kanalı: yalnız mağazanın kendi vitrini. Sahibi pazaryerlerine göndermeyecek: Hepsiburada, B2B ve uygulama kanalları kapalı; geri okunup denetlenir.
// Metin: veri/tohumexpress/pomsan-2-lt-basincli-ilaclama-pompasi-k-53/metin.json (scripts/pomsan-k53-metin.mjs üretir).
// Görseller: scripts/pomsan-k53-gorsel.py --ikas <klasör> çıktısı (0.jpg ön, 1.jpg arka).
// 29 Aralık 2026'da çalıştı: hg e247eab2-eca0-44c8-9de9-d10de620776c, td 528bd575-9b91-4f02-a17e-e59456b6af1a (yeniden çalışırsa "zaten var" der).
//   node scripts/pomsan-k53-ikas.mjs <hg|td> <görsel klasörü> [--uygula]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const [site, GDIR] = process.argv.slice(2), UYGULA = process.argv.includes('--uygula');
const S = {
  hg: { store: 'hasturkgubre', id: 'HASTURK_IKAS_CLIENT_ID', sec: 'HASTURK_IKAS_CLIENT_SECRET', depo: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2', kanal: '43b7e3b0-dd5b-4a54-abde-8ef9a8c4f565',
    kat: ['dbbe88fe-a7c1-4312-92e4-a200f3afb030', 'd37c1a7a-bf89-4a82-a39b-64319dcf1d85', 'de7c7c1e-ba78-4de9-882d-99d9764ac903'] },
  td: { store: 'hasturktarimdunyasi', id: 'TD_IKAS_CLIENT_ID', sec: 'TD_IKAS_CLIENT_SECRET', depo: 'b5686f45-ee9c-437d-bd37-95f03244fe42', kanal: '52f0323e-743d-44a5-84a6-abf5ce49ce2b',
    kat: ['757cc828-b0d3-419f-a0d1-6bdaf5c98676', 'f794679f-edbf-4594-ab45-dbe431317c98', '65b066a9-e80d-45a8-bf67-acb83a8b8367'] },
}[site];
if (!S || !GDIR) throw new Error('kullanım: <hg|td> <görsel klasörü> [--uygula]');
const KATAD = ['İlaçlama Pompaları', 'Manuel İlaçlama Pompaları', 'El Tipi İlaçlama Pompası'];
const D = JSON.parse(readFileSync(new URL('../veri/tohumexpress/pomsan-2-lt-basincli-ilaclama-pompasi-k-53/metin.json', import.meta.url), 'utf8')), M = D[site];
const GORSEL = [0, 1].map((i) => readFileSync(join(GDIR, i + '.jpg')));
if (M.metab !== D.ad || M.meta.length < 140 || M.meta.length > 155) throw new Error('meta');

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
  const v = L.data.find((p) => (p.metaData && p.metaData.slug === D.slug) || norm(p.name) === norm(D.ad) || /\bk-?53\b/.test(norm(p.name)) || p.variants.some((x) => String(x.sku || '').trim().toUpperCase() === D.sku));
  if (v) { console.log('ürün zaten var, dokunulmadı:', v.id, v.name); process.exit(0); }
  if (!L.hasNext) break;
}
const cats = (await gql('{ listCategory { id name parentId } }')).listCategory;
const kat = S.kat.map((id, i) => cats.find((c) => c.id === id && c.name === KATAD[i]));
if (kat.some((c) => !c) || kat[1].parentId !== kat[0].id || kat[2].parentId !== kat[0].id) throw new Error('kategori bulunamadı');
const tag = (await gql('{ listProductTag { id name } }')).listProductTag.find((t) => t.name === 'kdv_10');
if (!tag) throw new Error('kdv_10 etiketi yok');
const kanal = (await gql('{ listSalesChannel { id name type } }')).listSalesChannel.find((k) => k.id === S.kanal && k.type === 'STOREFRONT');
if (!kanal) throw new Error('vitrin kanalı bulunamadı');
const marka = (await gql('{ listProductBrand { id name } }')).listProductBrand.find((b) => norm(b.name) === norm(D.marka));
console.log(site, S.store, '| kategori:', kat.map((c) => c.name).join(', '), '| marka:', marka ? marka.id + ' ' + marka.name : '(YOK)', '| etiket:', tag.id, '| kanal:', kanal.name, '|', D.fiyat, 'TL stok', D.stok);
if (!UYGULA) process.exit(0);
if (!marka) throw new Error('Pomsan markası bulunamadı');
const inp = {
  name: D.ad, type: 'PHYSICAL', description: M.aciklama, metaData: { slug: D.slug, pageTitle: M.metab, description: M.meta },
  categoryIds: kat.map((c) => c.id), brandId: marka.id, tagIds: [tag.id], googleTaxonomyId: D.google,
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
if (K.brandId !== marka.id || JSON.stringify([...K.categoryIds].sort()) !== JSON.stringify(kat.map((c) => c.id).sort()) || JSON.stringify(K.tagIds) !== JSON.stringify([tag.id])) hata.push('marka/kategori/etiket');
if (K.metaData.slug !== D.slug || K.metaData.pageTitle !== M.metab || K.metaData.description !== M.meta) hata.push('meta: ' + JSON.stringify(K.metaData));
if (K.variants.length !== 1 || v.sku !== D.sku || v.prices[0].sellPrice !== D.fiyat || v.prices[0].discountPrice != null || v.sellIfOutOfStock !== false || !v.isActive) hata.push('varyant: ' + JSON.stringify(v));
if (!v.stocks.some((s) => s.stockLocationId === S.depo && s.stockCount === D.stok)) hata.push('stok: ' + JSON.stringify(v.stocks));
if (v.images.length !== GORSEL.length || !v.images.some((x) => x.isMain)) hata.push('görsel: ' + JSON.stringify(v.images));
console.log(JSON.stringify({ ...K, marka: marka.name }));
if (hata.length) { console.error('DENETİM HATASI:\n' + hata.join('\n')); process.exit(1); }
console.log('denetim tamam:', site, D.slug, p.id, v.id);
