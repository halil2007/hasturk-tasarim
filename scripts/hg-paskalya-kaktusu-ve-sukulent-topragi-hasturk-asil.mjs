#!/usr/bin/env node
// HasTürk Gübre: HG Paskalya Kaktüsü ve Sukulent Toprağı'nın "asıl" (tam SEO) metnini yayına alır. Sahibinin kuralı (Aralık 2026):
// ürün önce kısa standart metinle açılır ve pazar yerlerine gönderilir; sahibi "koy" dediğinde bu betik çalıştırılır.
// Kaynak: veri/tohumexpress/yeni-topraklar/hg-paskalya-kaktusu-ve-sukulent-topragi/metin.json → hasturk_asil { aciklama, metab, meta }.
// Yalnız bu ürünün açıklaması, sayfa başlığı ve meta açıklaması değişir. saveProduct ürünün tamamını yazdığı için önce son hali okunur
// (fide-ikas.js urunKaydet), yazımdan sonra geri okunup diğer alanların (kanal, fiyat, görsel, varyant…) aynı kaldığı denetlenir.
//   node scripts/hg-paskalya-kaktusu-ve-sukulent-topragi-hasturk-asil.mjs [--uygula]
import { readFileSync } from 'node:fs';
import { urunKaydet } from '../src/tohumexpress/fide-ikas.js';
const UYGULA = process.argv.includes('--uygula');
const URUN_ID = '73c0ae41-46fc-4dc5-8356-bfdcf20f377e'; // HasTürk ikas ürünü (açılış: 27 Aralık 2026)
const D = JSON.parse(readFileSync(new URL('../veri/tohumexpress/yeni-topraklar/hg-paskalya-kaktusu-ve-sukulent-topragi/metin.json', import.meta.url), 'utf8'));
const A = D.hasturk_asil;
if (!A || !A.aciklama || !A.metab || !A.meta || /HG/.test(A.metab + A.meta) || A.metab.length > 60) throw new Error('hasturk_asil eksik, meta içinde HG var ya da başlık uzun');

const tr = await fetch('https://hasturkgubre.myikas.com/api/admin/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: process.env.HASTURK_IKAS_CLIENT_ID, client_secret: process.env.HASTURK_IKAS_CLIENT_SECRET }) });
if (!tr.ok) throw new Error('token alınamadı: ' + tr.status);
const TOKEN = (await tr.json()).access_token;
const gql = async (query, variables = {}) => {
  const r = await fetch('https://api.myikas.com/api/v1/admin/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify({ query, variables }) });
  const j = await r.json(); if (j.errors) throw new Error(JSON.stringify(j.errors).slice(0, 800)); return j.data;
};
const TAM = `id name type categoryIds description shortDescription weight brandId tagIds salesChannelIds hiddenSalesChannelIds vendorId googleTaxonomyId
  salesChannels { id status minQuantityPerCart maxQuantityPerCart productVolumeDiscountId }
  metaData { id slug pageTitle description }
  productVariantTypes { variantTypeId variantValueIds order }
  variants { id sku isActive barcodeList sellIfOutOfStock weight variantValueIds { variantTypeId variantValueId }
    prices { sellPrice discountPrice buyPrice currency priceListId } images { imageId isMain order isVideo } stocks { stockCount stockLocationId } }`;
const oku = async () => (await gql(`query($id:StringFilterInput){ listProduct(id: $id) { data { ${TAM} } } }`, { id: { eq: URUN_ID } })).listProduct.data;
const L = await oku();
if (L.length !== 1 || L[0].metaData.slug !== D.slug || !L[0].variants.every((v) => v.sku.startsWith(D.kod))) throw new Error('ürün bulunamadı ya da adres/SKU farklı: ' + URUN_ID);
const p = L[0];
console.log(p.name, '| şimdiki başlık:', p.metaData.pageTitle, '→', A.metab);
if (p.description === A.aciklama && p.metaData.pageTitle === A.metab && p.metaData.description === A.meta) { console.log('asıl metin zaten yayında'); process.exit(0); }
if (!UYGULA) { console.log('yazmak için --uygula ekleyin'); process.exit(0); }
await urunKaydet({ gql }, { ...p, description: A.aciklama, metaData: { ...p.metaData, pageTitle: A.metab, description: A.meta } }, {}, {});
await new Promise((ok) => setTimeout(ok, 4000));
const s = (await oku())[0];
const disi = (x) => JSON.stringify({ ...x, description: 0, metaData: { ...x.metaData, pageTitle: 0, description: 0 } });
if (s.description !== A.aciklama || s.metaData.pageTitle !== A.metab || s.metaData.description !== A.meta) throw new Error('asıl metin okunamadı');
if (disi(s) !== disi(p)) throw new Error('başka alanlar değişti:\n' + disi(p) + '\n' + disi(s));
console.log('asıl metin yayında; diğer alanlar aynı:', s.name, s.metaData.slug, '| kanallar:', s.salesChannelIds.join(','));
