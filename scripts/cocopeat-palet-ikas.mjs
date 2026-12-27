#!/usr/bin/env node
// Toptan Cocopeat Palet 1,1 Ton: HasTürk Gübre (hg) ve Tarım Dünyası (td) ikas mağazalarına YENİ ürün (sahibinin onayıyla, Aralık 2026).
// Yalnız saveProduct (yeni kayıt; aynı adreste ürün varsa durur), görsel yükleme ve bu ürünün stoğu. Başka ürüne dokunmaz.
// Kategori: Topraklar › Toprak Düzenleyiciler ve Katkı Maddeleri › Cocopeat. Marka, KDV etiketi (kdv_20) ve satış kanalları mağazadaki
// "4'lü Sıkıştırılmış Cocopeat Blok" ürünüyle aynı. Fiyat KDV dahil TL (ikas fiyatları KDV dahil): argüman.
// Metin: veri/tohumexpress/cocopeat-palet.json (hg / td ayrı metin). Görsel: veri/tohumexpress/gorsel/…/toptan-cocopeat-palet-1-1-ton.webp (1600 px).
//   node scripts/cocopeat-palet-ikas.mjs <hg|td> <kdv dahil TL> [--uygula]
import { readFileSync } from 'node:fs';
const [site, fiyatA] = process.argv.slice(2), UYGULA = process.argv.includes('--uygula');
const S = {
  hg: { store: 'hasturkgubre', id: 'HASTURK_IKAS_CLIENT_ID', sec: 'HASTURK_IKAS_CLIENT_SECRET', kat: '7c7ad26b-c78e-4907-8b02-d5a21294706d', depo: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2', ornek: '4785234c-ab9c-45da-a1ef-ae045acc5ec2' },
  td: { store: 'hasturktarimdunyasi', id: 'TD_IKAS_CLIENT_ID', sec: 'TD_IKAS_CLIENT_SECRET', kat: '6a911bc3-cc54-4f31-8344-e5f0c97144d6', depo: 'b5686f45-ee9c-437d-bd37-95f03244fe42', ornek: '0d036e7d-38b9-414a-8c52-b6bf171a0c87' },
}[site];
const fiyat = Math.round(+fiyatA);
if (!S || !(fiyat > 0)) throw new Error('kullanım: <hg|td> <fiyat> [--uygula]');
const D = JSON.parse(readFileSync(new URL('../veri/tohumexpress/cocopeat-palet.json', import.meta.url), 'utf8')), M = D[site];
const GORSEL = new URL('../veri/tohumexpress/gorsel/953a2786-2703-4f73-8ce6-cd126f76e942/toptan-cocopeat-palet-1-1-ton.webp', import.meta.url);

const tr = await fetch(`https://${S.store}.myikas.com/api/admin/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: process.env[S.id], client_secret: process.env[S.sec] }) });
if (!tr.ok) throw new Error('token alınamadı: ' + tr.status);
const TOKEN = (await tr.json()).access_token;
async function gql(query, variables = {}) {
  const r = await fetch('https://api.myikas.com/api/v1/admin/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify({ query, variables }) });
  const j = await r.json(); if (j.errors) throw new Error(JSON.stringify(j.errors).slice(0, 600)); return j.data;
}
// Aynı adres ya da aynı adla ürün var mı (tüm ürünler taranır)
for (let page = 1; ; page++) {
  const L = (await gql('query($p:Int){ listProduct(pagination: { page: $p, limit: 200 }) { data { id name metaData { slug } } hasNext } }', { p: page })).listProduct;
  const v = L.data.find((p) => (p.metaData && p.metaData.slug === D.slug) || p.name === D.ad);
  if (v) { console.log('ürün zaten var, dokunulmadı:', v.id, v.name); process.exit(0); }
  if (!L.hasNext) break;
}
const O = (await gql('query($id:String){ listProduct(id: { eq: $id }) { data { name brandId tagIds salesChannelIds } } }', { id: S.ornek })).listProduct.data[0];
const inp = {
  name: D.ad, type: 'PHYSICAL', description: M.aciklama, metaData: { slug: D.slug, pageTitle: M.metab, description: M.meta },
  categoryIds: [S.kat], brandId: O.brandId, tagIds: O.tagIds, salesChannelIds: O.salesChannelIds,
  variants: [{ isActive: true, sellIfOutOfStock: false, sku: D.sku, weight: 1100, prices: [{ sellPrice: fiyat }] }],
};
console.log(site, S.store, '| örnek:', O.name, '| fiyat', fiyat, 'TL KDV dahil | stok', D.stok, '|', M.metab);
if (!UYGULA) process.exit(0);
const p = (await gql('mutation($input: ProductInput!) { saveProduct(input: $input) { id variants { id } } }', { input: inp })).saveProduct;
console.log('ürün açıldı:', p.id);
const vIds = p.variants.map((v) => v.id);
let r = await fetch('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
  body: JSON.stringify({ productImage: { variantIds: vIds, base64: readFileSync(GORSEL).toString('base64'), order: 0, isMain: true } }) });
if (!r.ok) {
  console.log('base64 görsel olmadı (' + r.status + '), adresten deneniyor');
  r = await fetch('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
    body: JSON.stringify({ productImage: { variantIds: vIds, url: 'https://tohumexpress.com/g/953a2786-2703-4f73-8ce6-cd126f76e942/toptan-cocopeat-palet-1-1-ton/image_1080.webp', order: 0, isMain: true } }) });
}
console.log('görsel:', r.status, (await r.text()).slice(0, 120));
await gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: vIds.map((v) => ({ productId: p.id, variantId: v, stockLocationId: S.depo, stockCount: D.stok })) } });
const K = (await gql('query($id:String){ listProduct(id: { eq: $id }) { data { name categoryIds metaData { slug pageTitle } variants { sku weight prices { sellPrice } stocks { stockLocationId stockCount } images { imageId isMain } } } } }', { id: p.id })).listProduct.data[0];
console.log(JSON.stringify(K));
