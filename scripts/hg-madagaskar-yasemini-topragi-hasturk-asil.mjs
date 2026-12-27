#!/usr/bin/env node
// HG Madagaskar Yasemini Toprağı: HasTürk Gübre (ikas hasturkgubre) ürününe "asıl" SEO metnini koyar.
// Sahibi "koy" dediğinde çalıştırılır (Aralık 2026). Şu an yayında kısa standart metin (metin.json > hg) var;
// bu betik metin.json > hasturk_asil'deki açıklama, meta başlık ve meta açıklamayı yazar. Başka hiçbir alana dokunmaz.
// saveProduct ürünün tamamını yazdığı için önce ürünün son hali okunur, yalnız açıklama ve meta değişir;
// yazımdan sonra geri okunur, diğer alanlar (kanallar, fiyat, stok, görsel, kategori, Google kategorisi…) aynı kalmalıdır.
// Anahtarlar ortamdan: HASTURK_IKAS_CLIENT_ID / HASTURK_IKAS_CLIENT_SECRET (yazdırılmaz).
//   node scripts/hg-madagaskar-yasemini-topragi-hasturk-asil.mjs            (deneme: yalnız okur, farkı gösterir)
//   node scripts/hg-madagaskar-yasemini-topragi-hasturk-asil.mjs --uygula   (yazar)
import { readFileSync } from 'node:fs';

const SLUG = 'hg-madagaskar-yasemini-topragi', SKU = 'HG-MDY-05L', STORE = 'hasturkgubre';
const UYGULA = process.argv.includes('--uygula');
const D = JSON.parse(readFileSync(new URL('../veri/tohumexpress/yeni-topraklar/' + SLUG + '/metin.json', import.meta.url), 'utf8'));
const A = D.hasturk_asil;
if (!A || !A.aciklama || !A.metab || !A.meta) throw new Error('metin.json içinde hasturk_asil eksik');

const id = process.env.HASTURK_IKAS_CLIENT_ID, secret = process.env.HASTURK_IKAS_CLIENT_SECRET;
if (!id || !secret) throw new Error('HASTURK_IKAS_CLIENT_ID / HASTURK_IKAS_CLIENT_SECRET tanımlı değil');
const tr = await fetch(`https://${STORE}.myikas.com/api/admin/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }) });
if (!tr.ok) throw new Error('token alınamadı: ' + tr.status);
const TOKEN = (await tr.json()).access_token;
async function gql(query, variables = {}) {
  for (let deneme = 0; ; deneme++) {
    const r = await fetch('https://api.myikas.com/api/v1/admin/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify({ query, variables }) });
    if (r.status === 429 && deneme < 5) { await new Promise((s) => setTimeout(s, 2000 * (deneme + 1))); continue; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.errors) throw new Error(`ikas ${r.status}: ${JSON.stringify(j.errors || j).slice(0, 600)}`);
    return j.data;
  }
}

// Girdi tipinde olmayan ve boş alanları atar (okunan ürün → ProductInput)
const T = 'fragment T on __Type { kind name ofType { kind name ofType { kind name ofType { kind name } } } }';
const tname = (t) => (t ? t.name || tname(t.ofType) : '');
const sch = await gql(`${T} { __schema { mutationType { fields { name args { name type { ...T } } } } } }`);
const GIRDI = tname(sch.__schema.mutationType.fields.find((f) => f.name === 'saveProduct').args.find((a) => a.name === 'input').type);
const tipAlan = new Map();
const uyarla = async (v, tn) => {
  if (Array.isArray(v)) return Promise.all(v.map((x) => uyarla(x, tn)));
  if (v === null || typeof v !== 'object') return v;
  if (!tipAlan.has(tn)) tipAlan.set(tn, ((await gql(`${T} query($n: String!) { __type(name: $n) { inputFields { name type { ...T } } } }`, { n: tn })).__type || {}).inputFields || []);
  const o = {};
  for (const f of tipAlan.get(tn)) if (v[f.name] != null) o[f.name] = await uyarla(v[f.name], tname(f.type));
  return o;
};

const TAM = `id name type categoryIds description shortDescription weight brandId tagIds googleTaxonomyId vendorId maxQuantityPerCart
  salesChannelIds hiddenSalesChannelIds dynamicPriceListIds productOptionSetId productVolumeDiscountId groupVariantsByVariantTypeId
  salesChannels { id status minQuantityPerCart maxQuantityPerCart productVolumeDiscountId quantitySettings }
  metaData { id slug pageTitle description canonicals disableIndex }
  productVariantTypes { variantTypeId variantValueIds order }
  variants { id sku isActive barcodeList sellIfOutOfStock weight hsCode variantValueIds { variantTypeId variantValueId }
    prices { sellPrice discountPrice buyPrice currency priceListId } images { imageId isMain order isVideo } stocks { stockCount stockLocationId } }`;
const oku = async (pid) => (await gql(`query($id: StringFilterInput) { listProduct(id: $id) { data { ${TAM} } } }`, { id: { eq: pid } })).listProduct.data[0];

const L = (await gql('query($s: StringFilterInput) { listProduct(sku: $s) { data { id metaData { slug } } } }', { s: { eq: SKU } })).listProduct.data;
if (L.length !== 1 || L[0].metaData.slug !== SLUG) throw new Error('ürün tek ve doğru bulunamadı: ' + JSON.stringify(L));
const once = await oku(L[0].id);
console.log(`${STORE}: ${once.name} (${once.id})`);
console.log(`  açıklama ${(once.description || '').length} → ${A.aciklama.length} karakter`);
console.log(`  meta başlık: "${once.metaData.pageTitle}" → "${A.metab}"`);
console.log(`  meta açıklama: "${once.metaData.description}" → "${A.meta}"`);
if (once.description === A.aciklama && once.metaData.pageTitle === A.metab && once.metaData.description === A.meta) { console.log('= zaten asıl metin yayında, değişiklik yok'); process.exit(0); }
if (!UYGULA) { console.log('deneme: yazılmadı (yazmak için --uygula)'); process.exit(0); }

const girdi = { ...once, description: A.aciklama, metaData: { ...once.metaData, pageTitle: A.metab, description: A.meta }, variants: once.variants.map((v) => ({ ...v, stocks: undefined })) };
await gql(`mutation($input: ${GIRDI}!) { saveProduct(input: $input) { id } }`, { input: await uyarla(girdi, GIRDI) });
await new Promise((s) => setTimeout(s, 3000));
const sonra = await oku(once.id);
const hata = [];
if (sonra.description !== A.aciklama) hata.push('açıklama farklı okundu');
if (sonra.metaData.pageTitle !== A.metab || sonra.metaData.description !== A.meta) hata.push('meta farklı okundu');
if (sonra.metaData.slug !== SLUG) hata.push('adres değişti');
const norm = (p) => JSON.stringify({ ...p, description: undefined, metaData: undefined, variants: p.variants.map((v) => ({ ...v, images: (v.images || []).map((i) => i.imageId) })) });
if (norm(once) !== norm(sonra)) hata.push('açıklama/meta dışında alan değişti (kanal, fiyat, stok, görsel, kategori…): elle kontrol edin');
console.log('kanallar:', JSON.stringify(sonra.salesChannels.map((s) => s.id + ':' + s.status)));
if (hata.length) { console.log('HATA: ' + hata.join('; ')); process.exit(1); }
console.log('tamam: asıl metin yayında, diğer alanlar aynı');
