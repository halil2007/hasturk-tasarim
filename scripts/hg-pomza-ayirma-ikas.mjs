#!/usr/bin/env node
// HG pomzalar ikas (HasTürk Gübre hg, Tarım Dünyası td): 35 Lt yeniden TEK varyantlı ayrı ürün, 5 ve 10 Lt yeni VARYANTLI ürün
// (sahibinin düzeltmesi, 29 Aralık 2026; aynı gün hg-pomza-varyant-ikas.mjs 5/10 Lt'yi 35 Lt ürününe varyant olarak eklemişti).
// Sıra (SKU'lar mağazada tekil): 1) 35 Lt ürünü 35 Lt varyantı (kimliği, fiyatı, stoğu, görseli aynı) ve varyant tipi olmadan yazılır,
//   ad/sayfa başlığı "… 35 Lt", açıklama/meta varyant öncesi metin (hg: hasturk_asil, td: td) + beyaz çuval notu;
//   2) 5/10 Lt SKU'larının mağazada kalmadığı denetlenir; 3) yeni ürün açılır: "Farklı Paket Seçeneği" 5 Lt / 10 Lt, 150,42 / 284,13 TL,
//   stok 1000, kendi çuval görselleri; kategori, marka, etiket (kdv_20), Google kategorisi ve satış kanalları 35 Lt ürününden (yalnız vitrin).
// saveProduct ürünün tamamını yazar: son hali okunur (fide-ikas.js urunKaydet), yazımdan sonra geri okunup denetlenir.
//   node --import ./tests/odeme/cf-yukle.mjs scripts/hg-pomza-ayirma-ikas.mjs <hg|td> [--uygula]
import { readFileSync } from 'node:fs';
import { urunKaydet } from '../src/tohumexpress/fide-ikas.js';
const site = process.argv[2], UYGULA = process.argv.includes('--uygula');
const S = {
  hg: { store: 'hasturkgubre', id: 'HASTURK_IKAS_CLIENT_ID', sec: 'HASTURK_IKAS_CLIENT_SECRET', depo: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2', kanal: '43b7e3b0-dd5b-4a54-abde-8ef9a8c4f565', metin: 'hasturk_asil',
    urun: { 'hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt': ['ef5e30dc-6df1-4ad9-a76f-4d8b8ac8d1db', '78bfa717-5710-4e0a-8961-36930d7bb66f'], 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-35-lt': ['07809599-ff1c-4d8f-9144-cf38ed5852b4', 'abaea675-28ec-4bdf-93ef-182387cacaca'], 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm-35-lt': ['76d27a04-ae9b-48f7-96a9-804f1a0d8d28', 'd15da93f-1ba3-4b2e-9f6a-9d22695f4488'] } },
  td: { store: 'hasturktarimdunyasi', id: 'TD_IKAS_CLIENT_ID', sec: 'TD_IKAS_CLIENT_SECRET', depo: 'b5686f45-ee9c-437d-bd37-95f03244fe42', kanal: '52f0323e-743d-44a5-84a6-abf5ce49ce2b', metin: 'td',
    urun: { 'hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt': ['12e5041a-e015-4303-8eb3-0daad21a9c37', 'dd03d8f0-68c5-4a56-a6a9-cc9ee0378813'], 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-35-lt': ['6e11ea26-6553-4fe0-b499-67c939628fe3', '6a1d0b65-7d3c-42b9-89d4-ac5b468f9faf'], 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm-35-lt': ['0d1de721-1eaf-4583-9acc-8ff4667b4f9f', '04ba189f-c394-4571-8fa4-aaec55dee61e'] } },
}[site];
if (!S) throw new Error('kullanım: <hg|td> [--uygula]');
const YENI = { 'hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt': 'hg-premium-elenmis-beyaz-pomza-4-8-mm', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-35-lt': 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-4-8-mm', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm-35-lt': 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm' };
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
const hepsi = async () => { const a = []; for (let page = 1; ; page++) { const L = (await gql('query($p:Int){ listProduct(pagination: { page: $p, limit: 200 }) { data { id name type metaData { slug } variants { sku bundleSettings { products { productId } } } } hasNext } }', { p: page })).listProduct; a.push(...L.data); if (!L.hasNext) return a; } };
const bekle = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ayni = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const norm = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
const metin = (slug) => JSON.parse(readFileSync(new URL('../veri/tohumexpress/yeni-topraklar/' + slug + '/metin.json', import.meta.url), 'utf8'));

const [vt, ...fazla] = (await gql('{ listVariantType { id name selectionType values { id name } } }')).listVariantType.filter((t) => t.name === TIP);
if (!vt || fazla.length) throw new Error('varyant tipi bulunamadı ya da birden çok: ' + TIP);
const vid = (d) => { const v = vt.values.find((x) => x.name === d); if (!v) throw new Error('varyant değeri yok: ' + d); return v.id; };
let URUNLER = await hepsi();
const paketIci = new Set(URUNLER.filter((x) => x.type === 'BUNDLE').flatMap((b) => b.variants.flatMap((v) => ((v.bundleSettings || {}).products || []).map((x) => x.productId))));
let hataVar = false;
const rapor = [];

for (const [slug, [pid, v35id]] of Object.entries(S.urun)) {
  const D = metin(slug), M = D[S.metin], ys = YENI[slug], N = metin(ys), T = N[site === 'hg' ? 'hasturk_asil' : 'td'];
  if (M.metab !== D.ad || !D.ad.endsWith(' 35 Lt') || /HG/.test(M.meta) || T.metab !== N.ad || /HG/.test(T.meta) || N.slug !== ys) throw new Error('metin.json kuralı: ' + slug);
  if (paketIci.has(pid)) { console.error('PAKETTE KULLANILIYOR, dokunulmadı:', slug); hataVar = true; continue; }
  // 1) 35 Lt ürünü tek varyanta
  let p = await oku(pid);
  if (!p || p.metaData.slug !== slug) throw new Error('ürün bulunamadı ya da adres farklı: ' + pid);
  const V35 = p.variants.find((v) => v.id === v35id);
  if (!V35 || V35.sku !== D.sku) throw new Error('35 Lt varyantı bulunamadı: ' + slug);
  const kucuk = N.varyant.map(([, , k]) => k);
  const fazlaV = p.variants.filter((v) => v.id !== v35id);
  if (fazlaV.some((v) => !kucuk.includes(v.sku))) throw new Error('beklenmeyen varyant: ' + JSON.stringify(fazlaV.map((v) => v.sku)));
  const tek = { ...p, name: D.ad, description: M.aciklama, metaData: { ...p.metaData, pageTitle: M.metab, description: M.meta }, productVariantTypes: [], variants: [{ ...V35, variantValueIds: [] }] };
  const tekMi = (x) => x.variants.length === 1 && !x.productVariantTypes.length && x.name === D.ad && x.description === M.aciklama && x.metaData.pageTitle === M.metab && x.metaData.description === M.meta;
  console.log(site, slug, '| 35 Lt:', p.name, '→', D.ad, '| varyant', p.variants.map((v) => v.sku).join(','), '→', V35.sku, tekMi(p) ? '(zaten tek)' : '');
  if (UYGULA && !tekMi(p)) {
    await urunKaydet({ gql }, tek, {}, {});
    for (let i = 0; i < 6; i++) { await bekle(4000); p = await oku(pid); if (tekMi(p)) break; }
    const k = p.variants[0], hata = [];
    if (!tekMi(p)) hata.push('tek varyant olmadı: ' + JSON.stringify(p.variants.map((v) => [v.id, v.sku, v.isActive])) + ' tip ' + JSON.stringify(p.productVariantTypes));
    else if (k.id !== V35.id || k.sku !== V35.sku || !ayni(k.prices, V35.prices) || !ayni(k.stocks, V35.stocks) || !ayni(k.images, V35.images) || k.isActive !== true) hata.push('35 Lt varyantı değişti: ' + JSON.stringify(k));
    if (hata.length) { console.error('DENETİM HATASI (35 Lt):', slug, hata.join('\n')); hataVar = true; continue; }
    console.log('35 Lt tek ürün:', pid, p.name);
  }
  // 2) 5/10 Lt SKU'ları serbest mi, yeni adres/ad boş mu
  URUNLER = await hepsi();
  const skuSahip = URUNLER.filter((x) => x.variants.some((v) => kucuk.includes(String(v.sku || '').toUpperCase())));
  let yeni = URUNLER.find((x) => x.metaData && x.metaData.slug === ys);
  const adAyni = URUNLER.filter((x) => norm(x.name) === norm(N.ad) && x.id !== (yeni || {}).id && (UYGULA || x.id !== pid));
  if (adAyni.length) throw new Error('aynı adla başka ürün: ' + adAyni.map((x) => x.id).join(','));
  if (skuSahip.some((x) => x.id !== (yeni || {}).id && (UYGULA || x.id !== pid))) {
    const m = 'SKU hâlâ başka üründe: ' + skuSahip.map((x) => x.id + ' ' + x.name).join(' ; ');
    if (UYGULA) { console.error(m); hataVar = true; continue; } else console.log('(plan) ' + m);
  }
  const inp = {
    name: N.ad, type: 'PHYSICAL', description: T.aciklama, metaData: { slug: ys, pageTitle: T.metab, description: T.meta },
    categoryIds: p.categoryIds, brandId: p.brandId, tagIds: p.tagIds, googleTaxonomyId: p.googleTaxonomyId,
    salesChannelIds: [S.kanal], salesChannels: [{ id: S.kanal, status: 'VISIBLE' }],
    productVariantTypes: [{ variantTypeId: vt.id, variantValueIds: N.varyant.map(([d]) => vid(d)), order: 0 }],
    variants: N.varyant.map(([d, f, k]) => ({ isActive: true, sellIfOutOfStock: false, sku: k, variantValueIds: [{ variantTypeId: vt.id, variantValueId: vid(d) }], prices: [{ sellPrice: f }] })),
  };
  if (!ayni(p.salesChannelIds, [S.kanal])) throw new Error('35 Lt ürününün kanalı beklenen vitrin değil: ' + JSON.stringify(p.salesChannelIds));
  console.log(site, ys, '| yeni:', N.ad, '|', N.varyant.map((v) => v.join(' ')).join(' / '), yeni ? '| ZATEN VAR ' + yeni.id : '');
  if (!UYGULA) continue;
  // 3) yeni ürün
  let yid = yeni && yeni.id;
  if (!yid) { yid = (await gql('mutation($input: ProductInput!) { saveProduct(input: $input) { id } }', { input: inp })).saveProduct.id; console.log('ürün açıldı:', yid); }
  let K = await oku(yid);
  for (const v of K.variants) {
    if (v.images.length) continue;
    const d = N.varyant.find((x) => x[2] === v.sku)[0], yol = GK + slug + '-' + d.split(' ')[0] + '-lt/image_1080.webp';
    const g = await fetch('https://tohumexpress.com/g/' + yol, { headers: { 'User-Agent': 'te-gorsel-yukle' } });
    if (!g.ok) throw new Error('görsel alınamadı: ' + yol);
    const r = await fetch('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
      body: JSON.stringify({ productImage: { variantIds: [v.id], base64: Buffer.from(await g.arrayBuffer()).toString('base64'), order: 0, isMain: true } }) });
    console.log('görsel', v.sku, r.status);
  }
  await gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: K.variants.map((v) => ({ productId: yid, variantId: v.id, stockLocationId: S.depo, stockCount: STOK })) } });
  for (let i = 0; i < 8; i++) { await bekle(5000); K = await oku(yid); if (K.variants.every((v) => v.images.length && v.stocks.some((s) => s.stockLocationId === S.depo && s.stockCount === STOK))) break; }
  const hata = [];
  for (const k of ['categoryIds', 'brandId', 'tagIds', 'googleTaxonomyId', 'salesChannelIds']) if (!ayni(K[k], p[k])) hata.push(k + ': ' + JSON.stringify(K[k]) + ' ≠ ' + JSON.stringify(p[k]));
  if (K.salesChannels.some((c) => c.id !== S.kanal && c.status !== 'PASSIVE') || !K.salesChannels.some((c) => c.id === S.kanal && c.status === 'VISIBLE')) hata.push('kanal: ' + JSON.stringify(K.salesChannels));
  if (K.name !== N.ad || K.metaData.slug !== ys || K.metaData.pageTitle !== T.metab || K.metaData.description !== T.meta || K.description !== T.aciklama) hata.push('ad/meta/açıklama: ' + JSON.stringify([K.name, K.metaData]));
  if (K.variants.length !== 2 || K.productVariantTypes.length !== 1 || K.productVariantTypes[0].variantTypeId !== vt.id) hata.push('varyant tipi/sayısı');
  for (const [d, f, k] of N.varyant) {
    const v = K.variants.find((x) => x.sku === k);
    if (!v || v.prices[0].sellPrice !== f || v.prices[0].discountPrice != null || !v.isActive || v.sellIfOutOfStock !== false) { hata.push('varyant: ' + d + ' ' + JSON.stringify(v)); continue; }
    if (!v.variantValueIds.some((x) => x.variantTypeId === vt.id && x.variantValueId === vid(d))) hata.push('varyant değeri: ' + d);
    if (!v.stocks.some((s) => s.stockLocationId === S.depo && s.stockCount === STOK)) hata.push('stok: ' + d);
    if (!v.images.some((x) => x.isMain)) hata.push('görsel: ' + d);
  }
  const ozet = (x) => ({ id: x.id, name: x.name, slug: x.metaData.slug, pageTitle: x.metaData.pageTitle, meta: x.metaData.description, kanal: x.salesChannels, google: x.googleTaxonomyId,
    variants: x.variants.map((v) => ({ id: v.id, sku: v.sku, fiyat: v.prices[0].sellPrice, stok: v.stocks.map((s) => s.stockCount), gorsel: v.images.length })) });
  rapor.push(ozet(await oku(pid)), ozet(K));
  if (hata.length) { hataVar = true; console.error('DENETİM HATASI (yeni):', ys, '\n' + hata.join('\n')); } else console.log('denetim tamam:', site, ys, yid);
}
if (rapor.length) console.log('OKUNAN:\n' + rapor.map((x) => JSON.stringify(x)).join('\n'));
if (hataVar) process.exit(1);
