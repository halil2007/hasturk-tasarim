#!/usr/bin/env node
// Tarım Dünyası: HG Vermikülit (6f972a38…) bozuk 40 Lt seçeneğini düzeltir ve boş 2 Lt seçeneğini kaldırır.
// 40 Lt: stok kodu HG-VRM-40L, satışta, 1150 TL (HasTürk ile aynı); fiyatı 0 olan b2b fiyat listesi kaydı kaldırılır.
// saveProduct tam yazım: önce tam okunur, yalnız bu iki seçenek değişir, sonra geri okunup denetlenir.
//   node --import ./tests/odeme/cf-yukle.mjs scripts/td-vermikulit-40lt-duzelt.mjs [--uygula]
import { urunKaydet } from '../src/tohumexpress/fide-ikas.js';
const UYGULA = process.argv.includes('--uygula');
const PID = '6f972a38-1277-4d0f-a2f6-817bebd520cc', V40 = '766c8f29-4e61-4c9a-82ec-00cf29f1c0ef', V2 = 'c5598b54-c4f4-487d-9663-25a3f3c75351', DEGER2 = 'e363f16e-7841-4559-bf31-1ce6a9ec6ed7';
const tr = await fetch('https://hasturktarimdunyasi.myikas.com/api/admin/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: process.env.TD_IKAS_CLIENT_ID, client_secret: process.env.TD_IKAS_CLIENT_SECRET }) });
const TOKEN = (await tr.json()).access_token;
const gql = async (query, variables = {}) => { const r = await fetch('https://api.myikas.com/api/v1/admin/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify({ query, variables }) }); const j = await r.json(); if (j.errors) throw new Error(JSON.stringify(j.errors).slice(0, 800)); return j.data; };
const TAM = `id name type categoryIds description shortDescription weight brandId tagIds salesChannelIds vendorId googleTaxonomyId
  salesChannels { id status minQuantityPerCart maxQuantityPerCart productVolumeDiscountId }
  metaData { id slug pageTitle description }
  productVariantTypes { variantTypeId variantValueIds order }
  variants { id sku isActive barcodeList sellIfOutOfStock weight variantValueIds { variantTypeId variantValueId }
    prices { sellPrice discountPrice buyPrice currency priceListId } images { imageId isMain order isVideo } stocks { stockCount stockLocationId } }`;
const oku = async () => (await gql(`query($i:StringFilterInput){ listProduct(id: $i) { data { ${TAM} } } }`, { i: { eq: PID } })).listProduct.data[0];
const ayni = (await gql(`query($s:StringFilterInput){ listProduct(sku: $s) { data { id } } }`, { s: { eq: 'HG-VRM-40L' } })).listProduct.data;
if (ayni.length) throw new Error('HG-VRM-40L başka üründe var: ' + JSON.stringify(ayni));
const p = await oku();
const v40 = p.variants.find((v) => v.id === V40), v2 = p.variants.find((v) => v.id === V2);
if (!v40 || v40.sku || !v2 || v2.sku || v2.stocks.some((s) => s.stockCount)) throw new Error('beklenen durum değil');
const yeni = { ...p,
  productVariantTypes: p.productVariantTypes.map((t) => ({ ...t, variantValueIds: t.variantValueIds.filter((x) => x !== DEGER2) })),
  variants: p.variants.filter((v) => v.id !== V2).map((v) => v.id !== V40 ? v : { ...v, sku: 'HG-VRM-40L', isActive: true, prices: [{ sellPrice: 1150, discountPrice: null, buyPrice: null, currency: 'TRY', priceListId: null }] }) };
console.log('kanallar:', JSON.stringify(p.salesChannels.map((c) => c.id.slice(0, 8) + ':' + c.status)));
if (!UYGULA) { console.log('plan hazır; yazmak için --uygula'); process.exit(0); }
await urunKaydet({ gql }, yeni, {}, {});
await new Promise((ok) => setTimeout(ok, 4000));
const s = await oku();
for (const v of s.variants) console.log(v.sku, v.isActive, v.prices.map((x) => x.sellPrice + (x.priceListId ? '(b2b)' : '')).join(','), v.stocks.map((x) => x.stockCount).join(','), 'görsel', v.images.length);
const dis = (x) => JSON.stringify({ ...x, productVariantTypes: 0, variants: 0 });
if (dis(s) !== dis(p)) throw new Error('başka alanlar değişti');
const s40 = s.variants.find((v) => v.id === V40);
if (s.variants.length !== 4 || !s40 || s40.sku !== 'HG-VRM-40L' || !s40.isActive || s40.prices.find((x) => !x.priceListId).sellPrice !== 1150 || s40.stocks[0].stockCount !== 99) throw new Error('doğrulama başarısız');
const digerleri = (x) => JSON.stringify(x.variants.filter((v) => v.id !== V40 && v.id !== V2));
if (digerleri(s) !== digerleri(p)) throw new Error('diğer seçenekler değişti');
console.log('tamam: 40 Lt düzeldi, boş 2 Lt kaldırıldı, diğer alanlar aynı');
