#!/usr/bin/env node
// HG Vermikülit Superfine 50/70/100 Lt: HasTürk Gübre (hg) ve Tarım Dünyası (td) ikas mağazalarına üç AYRI ürün (sahibinin isteği, 29 Aralık 2026; varyant yok).
// Fiyat (KDV dahil, kdv_20 etiketi) ve SKU metin.json'dan: 1437,50 / 1875 / 2150 TL, HG-VRM-SF-50L / 70L / 100L; stok 1000 (mağazanın ana deposu).
// Marka HG, kategori Topraklar › Toprak Düzenleyiciler ve Katkı Maddeleri › Vermikülit (HG Vermikülit ile aynı), Google kategorisi 543678.
// Satış kanalı yalnız mağazanın kendi vitrini (B2B, pazar yeri yok). Görseller: 1. çuval (ana), 2. yakın görünüm (tohumexpress.com/g/ 1080 px).
// Metin: metin.json → hg (HasTürk'e asıl metin doğrudan; hg = hasturk_asil) | td. Yazımdan sonra geri okunup denetlenir.
// Aynı adres, ad ya da SKU varsa o ürüne dokunulmaz.
//   node scripts/hg-vermikulit-superfine-ikas.mjs <hg|td> [--uygula]
import { readFileSync } from 'node:fs';
const site = process.argv[2], UYGULA = process.argv.includes('--uygula');
const S = {
  hg: { store: 'hasturkgubre', id: 'HASTURK_IKAS_CLIENT_ID', sec: 'HASTURK_IKAS_CLIENT_SECRET', depo: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2', kanal: '43b7e3b0-dd5b-4a54-abde-8ef9a8c4f565' },
  td: { store: 'hasturktarimdunyasi', id: 'TD_IKAS_CLIENT_ID', sec: 'TD_IKAS_CLIENT_SECRET', depo: 'b5686f45-ee9c-437d-bd37-95f03244fe42', kanal: '52f0323e-743d-44a5-84a6-abf5ce49ce2b' },
}[site];
if (!S) throw new Error('kullanım: <hg|td> [--uygula]');
const GK = '953a2786-2703-4f73-8ce6-cd126f76e942/';
const SLUGLAR = [50, 70, 100].map((n) => `hg-vermikulit-superfine-${n}-lt`);
const GOOGLE = '543678';

const tr = await fetch(`https://${S.store}.myikas.com/api/admin/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: process.env[S.id], client_secret: process.env[S.sec] }) });
if (!tr.ok) throw new Error('token alınamadı: ' + tr.status);
const TOKEN = (await tr.json()).access_token;
async function gql(query, variables = {}) {
  const r = await fetch('https://api.myikas.com/api/v1/admin/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify({ query, variables }) });
  const j = await r.json(); if (j.errors) throw new Error(JSON.stringify(j.errors).slice(0, 800)); return j.data;
}
const norm = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
// Mağaza kimlikleri adlarından
const cats = (await gql('{ listCategory { id name parentId } }')).listCategory, cm = Object.fromEntries(cats.map((c) => [c.id, c]));
const yol = (id) => { const a = []; let x = cm[id]; while (x) { a.unshift(x.name); x = cm[x.parentId]; } return a.join(' > '); };
const kat = (y) => { const c = cats.filter((x) => yol(x.id) === y); if (c.length !== 1) throw new Error('kategori yok: ' + y); return c[0].id; };
const KAT = [kat('Topraklar > Toprak Düzenleyiciler ve Katkı Maddeleri > Vermikülit')];
const marka = (await gql('{ listProductBrand { id name } }')).listProductBrand.filter((b) => b.name === 'HG');
const etiket = (await gql('{ listProductTag { id name } }')).listProductTag.filter((t) => t.name === 'kdv_20');
if (marka.length !== 1 || etiket.length !== 1) throw new Error('HG markası ya da kdv_20 etiketi bulunamadı');
const kanal = (await gql('{ listSalesChannel { id name type } }')).listSalesChannel.find((k) => k.id === S.kanal);
if (!kanal || kanal.type !== 'STOREFRONT') throw new Error('vitrin kanalı bulunamadı');
// Mevcut ürünler
const mevcut = [];
for (let page = 1; ; page++) {
  const L = (await gql('query($p:Int){ listProduct(pagination: { page: $p, limit: 200 }) { data { id name metaData { slug } variants { sku } } hasNext } }', { p: page })).listProduct;
  mevcut.push(...L.data); if (!L.hasNext) break;
}
const OKU = 'id name description categoryIds brandId tagIds googleTaxonomyId salesChannelIds salesChannels { id status } productVariantTypes { variantTypeId } metaData { slug pageTitle description } variants { id sku isActive sellIfOutOfStock prices { sellPrice discountPrice } stocks { stockLocationId stockCount } images { imageId isMain order } }';
const gorselAl = async (y) => { const g = await fetch('https://tohumexpress.com/g/' + y + '/image_1080.webp', { headers: { 'User-Agent': 'te-gorsel-yukle' } }); if (!g.ok) throw new Error('görsel alınamadı: ' + y); return Buffer.from(await g.arrayBuffer()); };
let hataVar = false;
for (const slug of SLUGLAR) {
  const D = JSON.parse(readFileSync(new URL('../veri/tohumexpress/yeni-topraklar/' + slug + '/metin.json', import.meta.url), 'utf8')), M = D[site];
  if (D.slug !== slug || M.metab !== D.ad || /HG/.test(M.meta) || M.meta.length < 140 || M.meta.length > 155) throw new Error('meta kuralı: ' + slug);
  if (site === 'hg' && (M.aciklama !== D.hasturk_asil.aciklama || M.meta !== D.hasturk_asil.meta)) throw new Error('HasTürk metni asıl metin değil: ' + slug);
  const FIYAT = D.fiyat, STOK = D.stok;
  const v = mevcut.find((p) => (p.metaData && p.metaData.slug === slug) || norm(p.name) === norm(D.ad) || p.variants.some((x) => String(x.sku || '').toUpperCase() === D.sku));
  if (v) { console.log('ürün zaten var, dokunulmadı:', v.id, v.name); continue; }
  const inp = {
    name: D.ad, type: 'PHYSICAL', description: M.aciklama, metaData: { slug, pageTitle: M.metab, description: M.meta },
    categoryIds: KAT, brandId: marka[0].id, tagIds: [etiket[0].id], googleTaxonomyId: GOOGLE,
    salesChannelIds: [kanal.id], salesChannels: [{ id: kanal.id, status: 'VISIBLE' }], productVariantTypes: [],
    variants: [{ isActive: true, sellIfOutOfStock: false, sku: D.sku, variantValueIds: [], prices: [{ sellPrice: FIYAT }] }],
  };
  console.log(site, S.store, '|', D.ad, '|', D.sku, FIYAT, 'TL | stok', STOK, '| kanal', kanal.name, '|', KAT.map(yol).join(' ; '));
  if (!UYGULA) continue;
  const G1 = await gorselAl(GK + slug), G2 = await gorselAl(GK + slug + '-gorunum');
  const p = (await gql('mutation($input: ProductInput!) { saveProduct(input: $input) { id variants { id sku } } }', { input: inp })).saveProduct;
  console.log('ürün açıldı:', p.id);
  const vIds = p.variants.map((x) => x.id);
  for (const [b, order, isMain] of [[G1, 0, true], [G2, 1, false]]) {
    const r = await fetch('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN },
      body: JSON.stringify({ productImage: { variantIds: vIds, base64: b.toString('base64'), order, isMain } }) });
    console.log('görsel', order + 1, ':', r.status, (await r.text()).slice(0, 120));
    await new Promise((ok) => setTimeout(ok, 3000));
  }
  await gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: vIds.map((x) => ({ productId: p.id, variantId: x, stockLocationId: S.depo, stockCount: STOK })) } });
  let K;
  for (let i = 0; i < 8; i++) {
    await new Promise((ok) => setTimeout(ok, 5000));
    K = (await gql(`query($id:StringFilterInput){ listProduct(id: $id) { data { ${OKU} } } }`, { id: { eq: p.id } })).listProduct.data[0];
    if (K && K.variants.every((x) => x.images.length === 2 && x.stocks.length)) break;
  }
  const hata = [];
  if (JSON.stringify(K.salesChannelIds) !== JSON.stringify([kanal.id])) hata.push('kanal listesi: ' + JSON.stringify(K.salesChannelIds));
  if (K.salesChannels.some((c) => c.id !== kanal.id && c.status !== 'PASSIVE') || !K.salesChannels.some((c) => c.id === kanal.id && c.status === 'VISIBLE')) hata.push('kanal durumu: ' + JSON.stringify(K.salesChannels));
  if (K.googleTaxonomyId !== GOOGLE || K.brandId !== marka[0].id || JSON.stringify(K.categoryIds) !== JSON.stringify(KAT) || JSON.stringify(K.tagIds) !== JSON.stringify([etiket[0].id])) hata.push('google/marka/kategori/etiket');
  if (K.metaData.slug !== slug || K.metaData.pageTitle !== M.metab || K.metaData.description !== M.meta || K.name !== D.ad || K.description !== M.aciklama) hata.push('meta/metin: ' + JSON.stringify(K.metaData));
  if (K.variants.length !== 1 || K.productVariantTypes.length) hata.push('varyant sayısı');
  for (const x of K.variants) {
    if (x.sku !== D.sku || x.prices[0].sellPrice !== FIYAT || x.prices[0].discountPrice != null || x.sellIfOutOfStock !== false || !x.isActive) hata.push('varyant: ' + JSON.stringify(x));
    if (!x.stocks.some((s) => s.stockLocationId === S.depo && s.stockCount === STOK)) hata.push('stok');
    const im = x.images.slice().sort((a, b) => a.order - b.order);
    if (im.length !== 2 || !im[0].isMain || im[1].isMain) hata.push('görsel sırası: ' + JSON.stringify(x.images));
  }
  console.log(JSON.stringify({ ...K, description: K.description.length + ' karakter' }));
  if (hata.length) { hataVar = true; console.error('DENETİM HATASI:', slug, '\n' + hata.join('\n')); } else console.log('denetim tamam:', site, slug);
}
if (hataVar) process.exit(1);
