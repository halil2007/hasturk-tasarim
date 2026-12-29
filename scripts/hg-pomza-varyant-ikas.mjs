#!/usr/bin/env node
// HG pomzalar: HasTürk Gübre (hg) ve Tarım Dünyası (td) ikas ürünlerine 5 Lt ve 10 Lt varyantı (sahibinin isteği, 29 Aralık 2026).
// Üç ayrı ürün kalır; hacim varyanttır: 5 Lt 150,42 / 10 Lt 284,13 / 35 Lt 895 TL (KDV dahil), stok 1000 (metin.json "varyant").
// Varyant tipi HG topraklarındaki "Farklı Paket Seçeneği"; "35 Lt" değeri yoksa tipe eklenir (diğer değerler korunur).
// saveProduct ürünün tamamını yazar: son hali okunur, yalnız ad, sayfa başlığı, (td'de) açıklama/meta ve varyantlar değişir.
// 35 Lt varyantının kimliği, fiyatı, stoğu ve görseli korunur; satış kanalları, Google kategorisi, marka, kategori ve etiket aynı kalmalı.
// Pakette (BUNDLE) kullanılan ürüne dokunulmaz (ikas VARIANTS_MODIFICATION_NOT_ELIGIBLE). HasTürk açıklaması hg-pomza-hasturk-asil.mjs ile.
// Yeni varyant görselleri: tohumexpress.com/g/…/<slug>-5-lt|10-lt/image_1080.webp (hg-pomza-varyant-gorsel.py).
//   node --import ./tests/odeme/cf-yukle.mjs scripts/hg-pomza-varyant-ikas.mjs <hg|td> [--uygula]
import { readFileSync } from 'node:fs';
import { urunKaydet } from '../src/tohumexpress/fide-ikas.js';
const site = process.argv[2], UYGULA = process.argv.includes('--uygula');
const S = {
  hg: { store: 'hasturkgubre', id: 'HASTURK_IKAS_CLIENT_ID', sec: 'HASTURK_IKAS_CLIENT_SECRET', depo: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2',
    urun: { 'hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt': 'ef5e30dc-6df1-4ad9-a76f-4d8b8ac8d1db', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-35-lt': '07809599-ff1c-4d8f-9144-cf38ed5852b4', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm-35-lt': '76d27a04-ae9b-48f7-96a9-804f1a0d8d28' } },
  td: { store: 'hasturktarimdunyasi', id: 'TD_IKAS_CLIENT_ID', sec: 'TD_IKAS_CLIENT_SECRET', depo: 'b5686f45-ee9c-437d-bd37-95f03244fe42',
    urun: { 'hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt': '12e5041a-e015-4303-8eb3-0daad21a9c37', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-35-lt': '6e11ea26-6553-4fe0-b499-67c939628fe3', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm-35-lt': '0d1de721-1eaf-4583-9acc-8ff4667b4f9f' } },
}[site];
if (!S) throw new Error('kullanım: <hg|td> [--uygula]');
const GK = '953a2786-2703-4f73-8ce6-cd126f76e942/', STOK = 1000, TIP = 'Farklı Paket Seçeneği';
const tr = await fetch(`https://${S.store}.myikas.com/api/admin/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: process.env[S.id], client_secret: process.env[S.sec] }) });
if (!tr.ok) throw new Error('token alınamadı: ' + tr.status);
const TOKEN = (await tr.json()).access_token;
const gql = async (query, variables = {}) => {
  const r = await fetch('https://api.myikas.com/api/v1/admin/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify({ query, variables }) });
  const j = await r.json(); if (j.errors) throw new Error(JSON.stringify(j.errors).slice(0, 800)); return j.data;
};
const TAM = `id name type categoryIds description shortDescription weight brandId tagIds salesChannelIds vendorId googleTaxonomyId
  salesChannels { id status minQuantityPerCart maxQuantityPerCart productVolumeDiscountId }
  metaData { id slug pageTitle description }
  productVariantTypes { variantTypeId variantValueIds order }
  variants { id sku isActive barcodeList sellIfOutOfStock weight variantValueIds { variantTypeId variantValueId }
    prices { sellPrice discountPrice buyPrice currency priceListId } images { imageId isMain order isVideo } stocks { stockCount stockLocationId } }`;
const oku = async (id) => (await gql(`query($id:StringFilterInput){ listProduct(id: $id) { data { ${TAM} } } }`, { id: { eq: id } })).listProduct.data[0];

// Varyant tipi ve değerleri
const tipOku = async () => (await gql('{ listVariantType { id name selectionType values { id name colorCode thumbnailImageId } } }')).listVariantType.filter((t) => t.name === TIP);
let [vt, ...fazla] = await tipOku();
if (!vt || fazla.length) throw new Error('varyant tipi bulunamadı ya da birden çok: ' + TIP);
const DEGER = ['5 Lt', '10 Lt', '35 Lt'];
const eksik = DEGER.filter((d) => !vt.values.some((v) => v.name === d));
console.log(site, S.store, '| varyant tipi', vt.id, TIP, '| eksik değer:', eksik.join(', ') || 'yok');
if (eksik.length && UYGULA) {
  const once = vt.values.map((v) => v.id);
  await gql('mutation($input: VariantTypeInput!) { saveVariantType(input: $input) { id } }', { input: { id: vt.id, name: vt.name, selectionType: vt.selectionType,
    values: [...vt.values.map((v) => ({ id: v.id, name: v.name, ...(v.colorCode ? { colorCode: v.colorCode } : {}), ...(v.thumbnailImageId ? { thumbnailImageId: v.thumbnailImageId } : {}) })), ...eksik.map((name) => ({ name }))] } });
  [vt] = await tipOku();
  if (!once.every((id) => vt.values.some((v) => v.id === id)) || DEGER.some((d) => !vt.values.some((v) => v.name === d))) throw new Error('varyant tipi geri okunamadı');
  console.log('varyant tipine eklendi:', eksik.join(', '));
}
const vid = (d) => (vt.values.find((v) => v.name === d) || {}).id;

// Paket (BUNDLE) denetimi
const paketler = [];
for (let page = 1; ; page++) {
  const L = (await gql('query($p:Int){ listProduct(pagination: { page: $p, limit: 200 }) { data { id name type variants { bundleSettings { products { productId } } } } hasNext } }', { p: page })).listProduct;
  paketler.push(...L.data.filter((x) => x.type === 'BUNDLE')); if (!L.hasNext) break;
}
const icerik = paketler.flatMap((b) => b.variants.flatMap((v) => ((v.bundleSettings || {}).products || []).map((x) => [x.productId, b.name])));
if (!icerik.length) throw new Error('paket içerikleri okunamadı; denetim yapılamadı');
// Tüm SKU'lar (çakışma denetimi)
const skular = new Map();
for (let page = 1; ; page++) {
  const L = (await gql('query($p:Int){ listProduct(pagination: { page: $p, limit: 200 }) { data { id variants { sku } } hasNext } }', { p: page })).listProduct;
  for (const p of L.data) for (const v of p.variants) if (v.sku) skular.set(String(v.sku).toUpperCase(), p.id); if (!L.hasNext) break;
}

let hataVar = false;
for (const [slug, pid] of Object.entries(S.urun)) {
  const D = JSON.parse(readFileSync(new URL('../veri/tohumexpress/yeni-topraklar/' + slug + '/metin.json', import.meta.url), 'utf8')), M = D[site];
  if (!D.varyant || M.metab !== D.ad || /HG/.test(M.meta)) throw new Error('metin.json kuralı: ' + slug);
  const kullanan = icerik.filter(([x]) => x === pid);
  if (kullanan.length) { console.error('PAKETTE KULLANILIYOR, dokunulmadı:', slug, kullanan.map((x) => x[1]).join(' ; ')); hataVar = true; continue; }
  const p = await oku(pid);
  if (!p || p.metaData.slug !== slug) throw new Error('ürün bulunamadı ya da adres farklı: ' + pid);
  const V35 = p.variants.find((v) => v.sku === D.sku);
  const yeniSku = D.varyant.filter(([d]) => d !== '35 Lt').map(([, , k]) => k);
  for (const k of yeniSku) if (skular.has(k) && skular.get(k) !== pid) throw new Error('SKU başka üründe: ' + k);
  if (p.productVariantTypes.length && p.variants.length === 3 && p.name === D.ad) { console.log('zaten varyantlı:', slug); continue; }
  if (!V35 || p.variants.length !== 1 || p.productVariantTypes.length) throw new Error('beklenmeyen durum: ' + slug + ' ' + JSON.stringify(p.variants.map((v) => v.sku)));
  const yeni = {
    ...p, name: D.ad,
    ...(site === 'td' ? { description: M.aciklama } : {}),
    metaData: { ...p.metaData, pageTitle: M.metab, ...(site === 'td' ? { description: M.meta } : {}) },
    productVariantTypes: [{ variantTypeId: vt.id, variantValueIds: DEGER.map(vid), order: 0 }],
    variants: D.varyant.map(([d, f, k]) => d === '35 Lt'
      ? { ...V35, variantValueIds: [{ variantTypeId: vt.id, variantValueId: vid(d) }] }
      : { isActive: true, sellIfOutOfStock: false, sku: k, variantValueIds: [{ variantTypeId: vt.id, variantValueId: vid(d) }], prices: [{ sellPrice: f }] }),
  };
  console.log(site, slug, '|', p.name, '→', D.ad, '|', D.varyant.map((v) => v.join(' ')).join(' / '), '| kanal', JSON.stringify(p.salesChannelIds));
  if (!UYGULA) continue;
  await urunKaydet({ gql }, yeni, {}, {});
  let K = await oku(pid);
  const ekVar = K.variants.filter((v) => yeniSku.includes(v.sku));
  if (ekVar.length !== 2) throw new Error('yeni varyantlar okunamadı: ' + JSON.stringify(K.variants.map((v) => v.sku)));
  for (const v of ekVar) {
    const d = D.varyant.find((x) => x[2] === v.sku)[0], yol = GK + slug + '-' + d.split(' ')[0] + '-lt/image_1080.webp';
    const g = await fetch('https://tohumexpress.com/g/' + yol, { headers: { 'User-Agent': 'te-gorsel-yukle' } });
    if (!g.ok) throw new Error('görsel alınamadı: ' + yol);
    const r = await fetch('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
      body: JSON.stringify({ productImage: { variantIds: [v.id], base64: Buffer.from(await g.arrayBuffer()).toString('base64'), order: 0, isMain: true } }) });
    console.log('görsel', v.sku, r.status);
  }
  await gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: ekVar.map((v) => ({ productId: pid, variantId: v.id, stockLocationId: S.depo, stockCount: STOK })) } });
  for (let i = 0; i < 8; i++) {
    await new Promise((ok) => setTimeout(ok, 5000)); K = await oku(pid);
    if (K.variants.every((v) => v.images.length && v.stocks.some((s) => s.stockLocationId === S.depo))) break;
  }
  // Denetim
  const hata = [], ayni = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const k of ['type', 'categoryIds', 'brandId', 'tagIds', 'salesChannelIds', 'salesChannels', 'googleTaxonomyId', 'vendorId', 'shortDescription', 'weight']) if (!ayni(K[k], p[k])) hata.push(k + ': ' + JSON.stringify(p[k]) + ' → ' + JSON.stringify(K[k]));
  if (K.name !== D.ad || K.metaData.slug !== slug || K.metaData.pageTitle !== M.metab) hata.push('ad/meta: ' + JSON.stringify([K.name, K.metaData]));
  if (site === 'td' ? (K.description !== M.aciklama || K.metaData.description !== M.meta) : (K.description !== p.description || K.metaData.description !== p.metaData.description)) hata.push('açıklama/meta açıklama');
  if (K.variants.length !== 3 || K.productVariantTypes.length !== 1 || K.productVariantTypes[0].variantTypeId !== vt.id) hata.push('varyant tipi/sayısı');
  const k35 = K.variants.find((v) => v.sku === D.sku);
  if (!k35 || k35.id !== V35.id || !ayni(k35.prices, V35.prices) || !ayni(k35.stocks, V35.stocks) || !ayni(k35.images, V35.images)) hata.push('35 Lt varyantı değişti: ' + JSON.stringify(k35));
  for (const [d, f, k] of D.varyant) {
    const v = K.variants.find((x) => x.sku === k);
    if (!v || v.prices[0].sellPrice !== f || v.prices[0].discountPrice != null || !v.isActive || v.sellIfOutOfStock !== false) { hata.push('varyant: ' + d + ' ' + JSON.stringify(v)); continue; }
    if (!v.variantValueIds.some((x) => x.variantTypeId === vt.id && x.variantValueId === vid(d))) hata.push('varyant değeri: ' + d);
    if (!v.stocks.some((s) => s.stockLocationId === S.depo && s.stockCount === STOK)) hata.push('stok: ' + d);
    if (!v.images.some((x) => x.isMain)) hata.push('görsel: ' + d);
  }
  console.log('OKUNAN:', JSON.stringify({ id: K.id, name: K.name, metaData: K.metaData, salesChannelIds: K.salesChannelIds, googleTaxonomyId: K.googleTaxonomyId,
    variants: K.variants.map((v) => ({ id: v.id, sku: v.sku, fiyat: v.prices[0].sellPrice, stok: v.stocks.map((s) => s.stockCount), gorsel: v.images.length })) }));
  if (hata.length) { hataVar = true; console.error('DENETİM HATASI:', slug, '\n' + hata.join('\n')); } else console.log('denetim tamam:', site, slug);
}
if (hataVar) process.exit(1);
