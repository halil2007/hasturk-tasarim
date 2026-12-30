#!/usr/bin/env node
// Fideler kategori yapısı: HasTürk Gübre (hg) ve Tarım Dünyası (td) ikas mağazaları (Aralık 2026, yeni fide ürünleri öncesi).
//   1) "Fideler" kategorisi Bitkiler altından kök seviyeye alınır (tüm alanları aynen geri gönderilir, yalnız parentId boşalır).
//   2) Sebze Fideleri altına eksik alt kategoriler açılır (aynı üst altında aynı ad varsa açılmaz).
//   3) Fideler ağacındaki kategorilerin sayfa başlığı, meta açıklaması ve açıklaması plan metniyle yazılır (slug korunur).
//   4) Plan listesindeki mevcut fidelerin yalnız categoryIds alanı değişir (urunKaydet tam kayıt yapar: önce son hal okunur;
//      yazımdan sonra yeniden okunup categoryIds dışında bir alanın değişmediği denetlenir, fark varsa durur).
// Plan dosyası (kategori-plan.json) çalışma klasöründen okunur; depoya girmez. B2B kanalına/fiyat listesine dokunulmaz
// (ürünlerin kanal ve fiyat alanları okunduğu gibi geri gider). ikas anahtarları TE KV "ikas-esitle:ayar"; yazdırılmaz.
//   NODE_USE_ENV_PROXY=1 node --import ./tests/odeme/cf-yukle.mjs scripts/fide-fl-kategori-ikas.mjs <hg|td> --is <klasör> [--uygula]
import { readFileSync } from 'node:fs';
import { ikasIstemci } from '../src/tohumexpress/ikas-esitle.js';
import { urunKaydet } from '../src/tohumexpress/fide-ikas.js';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const site = process.argv[2], UYGULA = process.argv.includes('--uygula'), IS = arg('--is');
const store = { hg: 'hasturkgubre', td: 'hasturktarimdunyasi' }[site];
if (!store || !IS) throw new Error('kullanım: <hg|td> --is <klasör> [--uygula]');
const PL = JSON.parse(readFileSync(IS + '/kategori-plan.json', 'utf8'));
const KV = 'https://api.cloudflare.com/client/v4/accounts/b2b24cfb7e9f7306c5b8f438c49c9bb1/storage/kv/namespaces/bbb7fc66714d485d868ba1fcfde25a30/values/ikas-esitle%3Aayar';
const ayar = await (await fetch(KV, { headers: { Authorization: 'Bearer ' + (process.env.CLOUDFLARE_API_TOKEN || 'proxy-injected') } })).json();
const m = (ayar.magazalar || []).find((x) => x.store === store);
if (!m || !m.id || !m.secret) throw new Error('panelde bu mağazanın ikas anahtarı yok: ' + store);
const c = ikasIstemci(m), gql = c.gql;
const log = (...a) => console.log(...a);
log(store, UYGULA ? 'UYGULAMA' : 'KURU ÇALIŞTIRMA (yazım yok)');

// saveCategory alanları: listCategory'den okunup aynen geri gönderilir (ikas-kategori-tasi.mjs yöntemi)
const T = 'fragment T on __Type { kind name ofType { kind name ofType { kind name ofType { kind name } } } }';
const tname = (t) => (t ? t.name || tname(t.ofType) : '');
const leaf = (t) => { while (t.ofType) t = t.ofType; return t.kind === 'SCALAR' || t.kind === 'ENUM'; };
const typeOf = async (n) => (await gql(`${T} query($n: String!) { __type(name: $n) { fields { name type { ...T } } inputFields { name type { ...T } } } }`, { n })).__type || {};
const sch = await gql(`${T} { __schema { mutationType { fields { name args { name type { ...T } } } } queryType { fields { name type { ...T } } } } }`);
const inName = tname(sch.__schema.mutationType.fields.find((f) => f.name === 'saveCategory').args.find((a) => a.name === 'input').type);
const inT = await typeOf(inName), outT = await typeOf(tname(sch.__schema.queryType.fields.find((f) => f.name === 'listCategory').type));
const sel = [];
for (const f of inT.inputFields) {
  const o = (outT.fields || []).find((x) => x.name === f.name); if (!o) continue;
  if (leaf(o.type)) { sel.push(f.name); continue; }
  const sub = await typeOf(tname(o.type)), subIn = await typeOf(tname(f.type));
  const ks = (sub.fields || []).filter((x) => leaf(x.type) && (subIn.inputFields || []).some((y) => y.name === x.name)).map((x) => x.name);
  if (ks.length) sel.push(`${f.name} { ${ks.join(' ')} }`);
}
const oku = async () => (await gql(`{ listCategory { ${sel.join(' ')} } }`)).listCategory;
const temiz = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) if (v != null && k !== 'updatedAt' && k !== 'createdAt') r[k] = v && typeof v === 'object' && !Array.isArray(v) ? temiz(v) : v; return r; };
const kaydet = async (inp) => (await gql(`mutation($input: ${inName}!) { saveCategory(input: $input) { id } }`, { input: inp })).saveCategory.id;

let cats = await oku();
const byId = (id) => cats.find((x) => x.id === id);
const K = PL.kategoriler, kok = K.find((k) => k.anahtar === 'fideler'), sebzeK = K.find((k) => k.anahtar === 'sebze');
const fid = byId(kok.ikas[store].mevcut_id), seb = byId(sebzeK.ikas[store].mevcut_id);
if (!fid || fid.name.trim() !== 'Fideler') throw new Error('Fideler kategorisi plan id ile bulunamadı');
if (!seb || seb.parentId !== fid.id) throw new Error('Sebze Fideleri, Fideler altında değil');
const idler = new Map(); // anahtar → id

// 1) Fideler kök seviyeye
if (fid.parentId) {
  log('1) Fideler kök seviyeye alınacak (şimdiki üst:', byId(fid.parentId)?.name, ')');
  if (UYGULA) await kaydet({ ...temiz(fid), parentId: null });
} else log('1) Fideler zaten kökte');
// 2) eksik alt kategoriler + 3) metinler
for (const k of K) {
  const M = k.metin[store]; if (!M) throw new Error('metin yok: ' + k.ad);
  let mevcut = k.ikas[store].mevcut_id ? byId(k.ikas[store].mevcut_id) : null;
  const ustId = k.anahtar === 'fideler' ? null : (k.ust_ad === 'Fideler' ? fid.id : seb.id);
  if (!mevcut) mevcut = cats.find((x) => x.parentId === ustId && x.name.trim() === k.ad);
  if (!mevcut) {
    if (cats.some((x) => x.metaData && x.metaData.slug === k.ikas[store].slug)) throw new Error('slug başka kategoride var: ' + k.ikas[store].slug);
    log('2) AÇILACAK:', k.ad, '/' + k.ikas[store].slug, '| üst', k.ust_ad, '|', M.pageTitle);
    if (UYGULA) idler.set(k.anahtar, await kaydet({ name: k.ad, parentId: ustId, ...(seb.salesChannels ? { salesChannels: seb.salesChannels } : {}), description: M.aciklama, metaData: { slug: k.ikas[store].slug, pageTitle: M.pageTitle, description: M.description } }));
    continue;
  }
  idler.set(k.anahtar, mevcut.id);
  const md = mevcut.metaData || {};
  if (md.pageTitle === M.pageTitle && md.description === M.description && mevcut.description === M.aciklama) { log('3) metin aynı:', k.ad); continue; }
  log('3) METİN:', k.ad, '| başlık:', md.pageTitle, '→', M.pageTitle);
  if (UYGULA) {
    const g = { ...temiz(mevcut), description: M.aciklama, metaData: { ...temiz(md), pageTitle: M.pageTitle, description: M.description } };
    if (k.anahtar === 'fideler') g.parentId = null;
    await kaydet(g);
  }
}
if (UYGULA) {
  cats = await oku();
  const f2 = byId(fid.id), hata = [];
  if (f2.parentId) hata.push('Fideler hâlâ bir üst kategoriye bağlı');
  if (f2.metaData.slug !== 'fideler') hata.push('Fideler slug değişti: ' + f2.metaData.slug);
  for (const k of K) {
    const x = byId(idler.get(k.anahtar)); if (!x) { hata.push('okunamadı: ' + k.ad); continue; }
    const ust = k.anahtar === 'fideler' ? null : (k.ust_ad === 'Fideler' ? fid.id : seb.id);
    if ((x.parentId || null) !== ust) hata.push('yanlış üst: ' + k.ad);
    if (x.metaData.pageTitle !== k.metin[store].pageTitle) hata.push('başlık yazılmadı: ' + k.ad);
  }
  const bit = fid.parentId && cats.filter((x) => x.parentId === fid.parentId).length;
  log('doğrulama:', hata.length ? hata.join(' · ') : 'tamam', '| Bitkiler altında kalan alt kategori:', bit);
  if (hata.length) process.exit(1);
}

// 4) mevcut fidelerin kategorisi
const TAM = `id name type categoryIds description shortDescription weight brandId tagIds salesChannelIds vendorId
  salesChannels { id status minQuantityPerCart maxQuantityPerCart productVolumeDiscountId }
  metaData { id slug pageTitle description }
  productVariantTypes { variantTypeId variantValueIds order }
  variants { id sku isActive barcodeList sellIfOutOfStock weight variantValueIds { variantTypeId variantValueId }
    prices { sellPrice discountPrice buyPrice currency priceListId } images { imageId isMain order isVideo } stocks { stockCount stockLocationId } }`;
const urunOku = async (id) => (await gql(`query($id: StringFilterInput) { listProduct(id: $id) { data { ${TAM} } } }`, { id: { eq: id } })).listProduct.data[0];
const adId = new Map(K.map((k) => [k.ad, k.anahtar]));
const cozum = (x) => (String(x).startsWith('YENİ:') ? idler.get(adId.get(String(x).slice(5))) : x);
const onb = {}, L = (PL.urun_tasima[store] || []).filter((x) => x.degisir);
let yazilan = 0, atla = 0;
for (const x of L) {
  const p = await urunOku(x.urun_id);
  if (!p) { log('  ürün yok, atlandı:', x.ad); atla++; continue; }
  const yeniIds = x.yeni_kategori_id.map(cozum);
  if (yeniIds.some((v) => !v)) { log('  yeni kategori id henüz yok (kuru çalıştırma):', x.ad, x.yeni_kategori.join(' + ')); continue; }
  const hedef = [...new Set([...p.categoryIds.filter((v) => !x.eski_kategori_id.includes(v)), ...yeniIds])];
  if (hedef.length === p.categoryIds.length && hedef.every((v) => p.categoryIds.includes(v))) { log('  zaten doğru:', x.ad); continue; }
  log('  TAŞI:', x.sku, x.ad, '|', x.eski_kategori.join('+'), '→', x.yeni_kategori.join('+'));
  if (!UYGULA) continue;
  await urunKaydet(c, { ...p, categoryIds: hedef }, {}, onb);
  const s = await urunOku(p.id);
  const disi = (u) => JSON.stringify({ ...u, categoryIds: undefined, variants: u.variants.map((v) => ({ ...v, stocks: undefined })) });
  const st = (u) => JSON.stringify(u.variants.map((v) => v.stocks));
  if (disi(s) !== disi(p) || st(s) !== st(p)) throw new Error('categoryIds dışında alan değişti, durdu: ' + x.ad);
  if (s.categoryIds.length !== hedef.length || !hedef.every((v) => s.categoryIds.includes(v))) throw new Error('kategori yazılmadı: ' + x.ad);
  yazilan++;
}
log('ürün taşıma:', UYGULA ? `${yazilan} yazıldı` : `${L.length} plan satırı`, atla ? `| ${atla} atlandı` : '');
