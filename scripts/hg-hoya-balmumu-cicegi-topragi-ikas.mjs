#!/usr/bin/env node
// HG Hoya (Balmumu Çiçeği) Toprağı: HasTürk Gübre (hg) ve Tarım Dünyası (td) ikas mağazalarına YENİ ürün (sahibinin isteğiyle, Aralık 2026).
// Yalnız saveProduct (yeni kayıt; aynı adres, ad ya da HG-HOY- SKU varsa durur), görsel yükleme ve bu ürünün stoğu. Başka ürüne dokunmaz.
// Marka, kategori (Özel Bitki Toprakları), etiket (kdv_20) ve varyant tipi ("Farklı Paket Seçeneği" 5/10/20/40 Lt) mağazadaki
// "HG Zamia Saksı Toprağı" ürününden; Google kategorisi 543678 (Topraklar › Soil, HG topraklarının çoğuyla aynı).
// SATIŞ KANALI: yalnız mağazanın kendi vitrini (hg: "hasturkgubre", td: "hasturktarimdunyasi"); B2B, pazaryeri, uygulama kanalı YOK.
// Metin: veri/tohumexpress/yeni-topraklar/hg-hoya-balmumu-cicegi-topragi/metin.json (hg = şimdilik kısa standart metin, td = tam metin).
//   node scripts/hg-hoya-balmumu-cicegi-topragi-ikas.mjs <hg|td> [--uygula]
import { readFileSync } from 'node:fs';
const site = process.argv[2], UYGULA = process.argv.includes('--uygula');
const S = {
  hg: { store: 'hasturkgubre', id: 'HASTURK_IKAS_CLIENT_ID', sec: 'HASTURK_IKAS_CLIENT_SECRET', depo: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2', ornek: '5465502b-e722-483d-8f3e-f50b2d622366', kanal: 'hasturkgubre' },
  td: { store: 'hasturktarimdunyasi', id: 'TD_IKAS_CLIENT_ID', sec: 'TD_IKAS_CLIENT_SECRET', depo: 'b5686f45-ee9c-437d-bd37-95f03244fe42', ornek: '3a003d11-8767-42d0-9afa-8ff3219c74c1', kanal: 'hasturktarimdunyasi' },
}[site];
if (!S) throw new Error('kullanım: <hg|td> [--uygula]');
const P = new URL('../veri/tohumexpress/yeni-topraklar/hg-hoya-balmumu-cicegi-topragi/', import.meta.url);
const D = JSON.parse(readFileSync(new URL('metin.json', P), 'utf8')), M = D[site];
const GORSEL = new URL('kaynak.webp', P);
const FIYAT = { '05L': 249, '10L': 349, '20L': 549, '40L': 1075 }, STOK = 1000, GOOGLE = '543678';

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
  const v = L.data.find((p) => (p.metaData && p.metaData.slug === D.slug) || norm(p.name) === norm(D.ad) || p.variants.some((x) => String(x.sku || '').toUpperCase().startsWith(D.kod)));
  if (v) { console.log('ürün zaten var, dokunulmadı:', v.id, v.name); process.exit(0); }
  if (!L.hasNext) break;
}
const kanal = (await gql('{ listSalesChannel { id name type } }')).listSalesChannel.filter((k) => k.type === 'STOREFRONT' && k.name === S.kanal);
if (kanal.length !== 1) throw new Error('vitrin kanalı bulunamadı: ' + S.kanal);
const KANAL = kanal[0].id;
const O = (await gql('query($id:String){ listProduct(id: { eq: $id }) { data { name brandId categoryIds categories { name } tagIds tags { name } productVariantTypes { order variantTypeId variantValueIds } variants { sku variantValueIds { variantTypeId variantValueId } } } } }', { id: S.ornek })).listProduct.data[0];
if (!O || O.name !== 'HG Zamia Saksı Toprağı' || O.categories.map((c) => c.name).join() !== 'Özel Bitki Toprakları' || O.tags.map((t) => t.name).join() !== 'kdv_20') throw new Error('örnek ürün beklenen gibi değil');
const deger = Object.fromEntries(O.variants.map((v) => [v.sku.slice(-3), v.variantValueIds]));
if (Object.keys(FIYAT).some((k) => !deger[k])) throw new Error('örnek varyant değerleri eksik');
const inp = {
  name: D.ad, type: 'PHYSICAL', description: M.aciklama, metaData: { slug: D.slug, pageTitle: M.metab, description: M.meta },
  categoryIds: O.categoryIds, brandId: O.brandId, tagIds: O.tagIds, googleTaxonomyId: GOOGLE,
  salesChannelIds: [KANAL], salesChannels: [{ id: KANAL, status: 'VISIBLE' }], hiddenSalesChannelIds: [],
  productVariantTypes: O.productVariantTypes.map((t) => ({ order: t.order, variantTypeId: t.variantTypeId, variantValueIds: t.variantValueIds })),
  variants: Object.entries(FIYAT).map(([k, f]) => ({ isActive: true, sellIfOutOfStock: false, sku: D.kod + k, variantValueIds: deger[k], prices: [{ sellPrice: f }] })),
};
console.log(site, S.store, '| örnek:', O.name, '| kanal', KANAL, '| SKU', inp.variants.map((v) => v.sku + '=' + v.prices[0].sellPrice).join(' '), '|', M.metab);
if (!UYGULA) process.exit(0);
const p = (await gql('mutation($input: ProductInput!) { saveProduct(input: $input) { id variants { id sku } } }', { input: inp })).saveProduct;
console.log('ürün açıldı:', p.id);
const vIds = p.variants.map((v) => v.id);
const r = await fetch('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
  body: JSON.stringify({ productImage: { variantIds: vIds, base64: readFileSync(GORSEL).toString('base64'), order: 0, isMain: true } }) });
console.log('görsel:', r.status);
await gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: vIds.map((v) => ({ productId: p.id, variantId: v, stockLocationId: S.depo, stockCount: STOK })) } });
await new Promise((ok) => setTimeout(ok, 5000));
// Geri okuma ve doğrulama
const K = (await gql('query($id:String){ listProduct(id: { eq: $id }) { data { id name description googleTaxonomyId brandId categoryIds tagIds salesChannelIds hiddenSalesChannelIds salesChannels { id status } metaData { slug pageTitle description } productVariantTypes { variantTypeId variantValueIds } variants { sku isActive sellIfOutOfStock variantValueIds { variantValueId } prices { sellPrice discountPrice } stocks { stockLocationId stockCount } images { imageId isMain } } } } }', { id: p.id })).listProduct.data[0];
const h = [];
if (K.name !== D.ad || K.description !== M.aciklama) h.push('ad/açıklama');
if (K.metaData.slug !== D.slug || K.metaData.pageTitle !== M.metab || K.metaData.description !== M.meta) h.push('meta');
if (K.googleTaxonomyId !== GOOGLE || K.brandId !== O.brandId || K.categoryIds.join() !== O.categoryIds.join() || K.tagIds.join() !== O.tagIds.join()) h.push('marka/kategori/etiket/google');
if (K.salesChannelIds.join() !== KANAL || K.salesChannels.length !== 1 || K.salesChannels[0].id !== KANAL || K.salesChannels[0].status !== 'VISIBLE') h.push('kanal: ' + JSON.stringify(K.salesChannels));
for (const [k, f] of Object.entries(FIYAT)) {
  const v = K.variants.find((x) => x.sku === D.kod + k);
  if (!v) { h.push(k + ' yok'); continue; }
  if (!v.isActive || v.sellIfOutOfStock || v.prices[0].sellPrice !== f || v.prices[0].discountPrice != null) h.push(k + ' fiyat/durum');
  if (v.variantValueIds[0].variantValueId !== deger[k][0].variantValueId) h.push(k + ' varyant değeri');
  if (v.stocks.length !== 1 || v.stocks[0].stockLocationId !== S.depo || v.stocks[0].stockCount !== STOK) h.push(k + ' stok');
  if (!v.images.some((i) => i.isMain)) h.push(k + ' görsel');
}
console.log(JSON.stringify({ ...K, description: K.description.length + ' karakter' }));
console.log(h.length ? 'DOĞRULAMA HATASI: ' + h.join('; ') : 'doğrulandı: ' + p.id);
