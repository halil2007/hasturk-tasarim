#!/usr/bin/env node
// Yeni HG Fide ürünleri (HGF-xxxx) ve 2 vakum üretim saksısı (HGVS-…): HasTürk Gübre (hg) / Tarım Dünyası (td) ikas mağazalarına YENİ ürün.
// Kalıp: scripts/fide-pf61-ikas.mjs. Aynı adres, ad ya da SKU mağazada varsa o ürüne dokunulmaz. Başka ürüne dokunmaz.
//   - Ad ve fiyat: plan.json "yeni" (satış adı 4 sitede aynı; sellPrice = plan satış fiyatı, buyPrice = plandaki alış fiyatı).
//     Plan dosyası çalışma klasöründen ÇALIŞMA ANINDA okunur; bu betik ve depo alış fiyatı içermez.
//   - Metin: metin-<site>-*.json (metab, meta, aciklama). Görsel: göz denetiminden geçen ana görsel (hgyuk/gorsel-onay.json > onay).
//     Onaysız görselli ürün görselsiz açılmaz, raporlanır.
//   - Kategori: kategori-plan.json > yeni_urun_kategori_kurali.liste (alt kategorili sebze fidesi + Sebze Fideleri).
//     Saksılar: Saksılar ve Bahçe Yatakları > Bahçe ve Dış Mekân Saksıları. Kategori bulunamazsa ürün açılmaz.
//   - Marka, etiket ve satış kanalları mağazadaki Dereotu Fidesi (PF-0025) örneğinden (B2B kanalı yok); saksılarda marka "HG".
//   - Stok: plan stok (50 / 0) mağazanın deposuna; stoksuz satış kapalı. Yazımdan sonra yeniden okunup doğrulanır.
//   NODE_USE_ENV_PROXY=1 node --import ./tests/odeme/cf-yukle.mjs scripts/fide-fl-ikas.mjs <hg|td> --is <klasör> [--uygula] [--sinir N] [--onay <dosya>]
import { readFileSync, readdirSync, appendFileSync } from 'node:fs';
import { ikasIstemci } from '../src/tohumexpress/ikas-esitle.js';
import { urunKaydet } from '../src/tohumexpress/fide-ikas.js';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const site = process.argv[2], UYGULA = process.argv.includes('--uygula'), IS = arg('--is'), SINIR = +(arg('--sinir') || 1e9);
const S = {
  hg: { store: 'hasturkgubre', depo: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2', ornek: '83d1bf94-bd50-4169-9418-929a4e74a9f9', metin: 'hg' },
  td: { store: 'hasturktarimdunyasi', depo: 'b5686f45-ee9c-437d-bd37-95f03244fe42', ornek: 'cfc8b160-905c-4025-a8ac-ed69031a9a5c', metin: 'td' },
}[site];
if (!S || !IS) throw new Error('kullanım: <hg|td> --is <klasör> [--uygula] [--sinir N]');
const J = (f) => JSON.parse(readFileSync(IS + '/' + f, 'utf8'));
const PLAN = J('plan.json').yeni, KP = J('kategori-plan.json');
const METIN = Object.assign({}, ...readdirSync(IS).filter((f) => new RegExp(`^metin-${S.metin}-\\d+\\.json$`).test(f)).map(J));
const G = Object.assign({}, ...['gorsel-0.json', 'gorsel-1.json', 'gorsel-2.json'].map(J));
const ONAY = new Set(J(arg('--onay') || 'hgyuk/gorsel-onay.json').onay); // --onay <çalışma klasörüne göre dosya>
const KURAL = new Map(KP.yeni_urun_kategori_kurali.liste.map((x) => [x.kaynak_ad, x.kategori]));
const KAYIT = IS + `/hgyuk/yukleme-${site}.jsonl`;

const KV = 'https://api.cloudflare.com/client/v4/accounts/b2b24cfb7e9f7306c5b8f438c49c9bb1/storage/kv/namespaces/bbb7fc66714d485d868ba1fcfde25a30/values/ikas-esitle%3Aayar';
const ayar = await (await fetch(KV, { headers: { Authorization: 'Bearer ' + (process.env.CLOUDFLARE_API_TOKEN || 'proxy-injected') } })).json();
const m = (ayar.magazalar || []).find((x) => x.store === S.store);
if (!m || !m.id || !m.secret) throw new Error('panelde bu mağazanın ikas anahtarı yok: ' + S.store);
const c = ikasIstemci(m), gql = c.gql;
const norm = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();

// Mağazadaki ürünler (adres, ad, SKU) ve kategoriler
const VAR = { slug: new Set(), ad: new Set(), sku: new Set() };
for (let page = 1; ; page++) {
  const L = (await gql('query($p:Int){ listProduct(pagination: { page: $p, limit: 200 }) { data { name metaData { slug } variants { sku } } hasNext } }', { p: page })).listProduct;
  for (const p of L.data) { if (p.metaData) VAR.slug.add(p.metaData.slug); VAR.ad.add(norm(p.name)); for (const v of p.variants) VAR.sku.add(String(v.sku || '').toUpperCase()); }
  if (!L.hasNext) break;
}
const cats = (await gql('{ listCategory { id name parentId } }')).listCategory;
const fid = cats.find((x) => x.name.trim() === 'Fideler');
const altI = (ust, ad) => (ust ? cats.find((x) => x.parentId === ust.id && x.name.trim() === ad) : null);
const sebze = altI(fid, 'Sebze Fideleri');
const saksiUst = cats.find((x) => !x.parentId && x.name.trim() === 'Saksılar ve Bahçe Yatakları');
const KAT = (p) => {
  if (p.kategori === 'saksi') { const k = altI(saksiUst, 'Bahçe ve Dış Mekân Saksıları'); return k ? [k.id] : null; }
  const ad = KURAL.get(p.fl_ad); if (!ad || ad === 'haric') return null;
  const ust = altI(fid, ad); if (ust) return [ust.id];
  const alt = altI(sebze, ad); return alt ? [sebze.id, alt.id] : null;
};
const O = (await gql('query($id:StringFilterInput){ listProduct(id: $id) { data { name brandId tagIds salesChannelIds salesChannels { id status } variants { sku } } } }', { id: { eq: S.ornek } })).listProduct.data[0];
if (!O || O.variants[0].sku !== 'PF-0025') throw new Error('örnek ürün bulunamadı');
const HG = (await gql('{ listProductBrand { id name } }')).listProductBrand.find((b) => b.name.trim() === 'HG');
// Kanallar örnekten; B2B kanalı (ve B2B fiyat listesi) yeni ürünlere asla eklenmez.
const B2B = new Set((await gql('{ listSalesChannel { id name type } }')).listSalesChannel.filter((k) => /B2B/i.test(k.type) || /b2b/i.test(k.name)).map((k) => k.id));
O.salesChannelIds = O.salesChannelIds.filter((k) => !B2B.has(k)); O.salesChannels = O.salesChannels.filter((k) => !B2B.has(k.id));
if (!O.salesChannelIds.length) throw new Error('örnekte B2B dışı satış kanalı yok');

const is = [], atla = [];
for (const p of PLAN) {
  const M = METIN[p.sku], gk = p.gorsel_anahtar, ka = KAT(p);
  const neden = VAR.slug.has(p.slug) || VAR.ad.has(norm(p.ad)) || VAR.sku.has(p.sku) ? 'mağazada zaten var (adres/ad/SKU)'
    : !M || !M.aciklama || !M.metab || !M.meta ? 'metin eksik'
    : !ONAY.has(gk) ? 'ana görsel onaysız (FL ya da başka marka izi / sorunlu)'
    : !ka ? 'kategori bulunamadı' : !(+p.satis > 0) ? 'satış fiyatı yok' : (p.kategori === 'saksi' && !HG) ? 'HG markası yok' : null;
  if (neden) { atla.push({ sku: p.sku, ad: p.ad, neden }); continue; }
  is.push({ p, M, ka, gorsel: G[gk].dosyalar[0] });
}
const sayi = (f) => is.filter(f).length;
console.log('satış kanalları:', O.salesChannelIds.join(', '));
console.log(S.store, UYGULA ? 'UYGULAMA' : 'KURU ÇALIŞTIRMA', `| açılacak ${is.length} (stokta ${sayi((x) => x.p.stok > 0)}, stoksuz ${sayi((x) => !x.p.stok)}) | atlanan ${atla.length}`);
for (const a of atla) console.log('  ATLA', a.sku, a.ad, '→', a.neden);
const kadi = new Map(cats.map((x) => [x.id, x.name]));
for (const x of is.slice(0, UYGULA ? 0 : 400)) console.log('  ', x.p.sku, x.p.ad, '|', x.p.satis, 'TL | stok', x.p.stok, '|', x.ka.map((i) => kadi.get(i)).join(' + '), '|', x.M.metab);
if (!UYGULA) process.exit(0);

const onb = {}; let n = 0, hata = 0;
const bul = async (sku) => (await gql('query($s:StringFilterInput){ listProduct(sku: $s) { data { id name categoryIds brandId salesChannelIds metaData { slug pageTitle description } variants { id sku sellIfOutOfStock prices { sellPrice discountPrice buyPrice priceListId } stocks { stockLocationId stockCount } images { imageId isMain } } } } }', { s: { eq: sku } })).listProduct.data;
const bekle = (ms) => new Promise((ok) => setTimeout(ok, ms));
// Görsel yükleme: 429 gelirse bekleyip yeniden dener (en çok 6 kez, 60 sn artan bekleme)
async function gorselYukle(vIds, gorsel) {
  let r;
  for (let d = 0; d < 6; d++) {
    r = await fetch('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.token() }, body: JSON.stringify({ productImage: { variantIds: vIds, order: 0, isMain: true, base64: readFileSync(gorsel).toString('base64') } }) });
    if (r.status !== 429) break;
    console.log('  görsel 429, bekleniyor', 60 * (d + 1), 'sn'); await bekle(60000 * (d + 1));
  }
  await bekle(1500);
  return r;
}
for (const { p, M, ka, gorsel } of is) {
  if (n >= SINIR) break;
  const V = await bul(p.sku);
  if (V.length) {
    // Önceki çalıştırmada görseli 429 ile yüklenemeyen ürün: yalnız görsel eklenir
    if (UYGULA && V.length === 1 && !V[0].variants.some((v) => (v.images || []).length)) {
      const r = await gorselYukle(V[0].variants.map((v) => v.id), gorsel);
      console.log('  görsel tamamlandı:', p.sku, r.status); if (!r.ok) { hata++; if (r.status === 429) { console.log('429: durdu'); break; } }
    } else console.log('  zaten açılmış, geçildi:', p.sku);
    continue;
  }
  const inp = {
    name: p.ad, type: 'PHYSICAL', description: M.aciklama, metaData: { slug: p.slug, pageTitle: M.metab, description: M.meta },
    categoryIds: ka, brandId: p.kategori === 'saksi' ? HG.id : O.brandId, tagIds: p.kategori === 'saksi' ? [] : O.tagIds,
    salesChannelIds: O.salesChannelIds, salesChannels: O.salesChannels,
    variants: [{ isActive: true, sellIfOutOfStock: false, sku: p.sku, prices: [{ sellPrice: p.satis, ...(p.alis > 0 ? { buyPrice: p.alis } : {}) }] }],
  };
  await urunKaydet(c, inp, {}, onb);
  const P = await bul(p.sku);
  if (P.length !== 1) throw new Error('yeni ürün okunamadı: ' + p.sku + ' (' + P.length + ')');
  const u = P[0], vIds = u.variants.map((v) => v.id);
  const r = await gorselYukle(vIds, gorsel);
  await gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: vIds.map((v) => ({ productId: u.id, variantId: v, stockLocationId: S.depo, stockCount: p.stok })) } });
  n++;
  appendFileSync(KAYIT, JSON.stringify({ t: Date.now(), sku: p.sku, id: u.id, gorsel: r.status }) + '\n');
  console.log(`  ${n}/${is.length} açıldı:`, p.sku, u.id, '| görsel', r.status);
  if (!r.ok) hata++;
  if (r.status === 429) { console.log('429: durdu'); break; }
}
// Doğrulama (geri okuma)
await new Promise((ok) => setTimeout(ok, 4000));
const sorun = [];
for (const { p, M, ka } of is) {
  const P = await bul(p.sku); if (!P.length) continue;
  const u = P[0], v = u.variants[0], f = (v.prices || []).find((x) => !x.priceListId) || {}, stok = (v.stocks || []).reduce((t, s) => t + (+s.stockCount || 0), 0);
  const d = [];
  if (u.name !== p.ad) d.push('ad'); if (u.metaData.slug !== p.slug) d.push('adres ' + u.metaData.slug);
  if (u.metaData.pageTitle !== M.metab || u.metaData.description !== M.meta) d.push('meta');
  if (+f.sellPrice !== +p.satis) d.push('fiyat ' + f.sellPrice); if (p.alis > 0 && +f.buyPrice !== +p.alis) d.push('alış fiyatı');
  if (stok !== p.stok) d.push('stok ' + stok); if (v.sellIfOutOfStock !== false) d.push('stoksuz satış açık');
  if (!(v.images || []).length) d.push('görsel yok');
  if (ka.some((k) => !u.categoryIds.includes(k))) d.push('kategori');
  if (JSON.stringify(u.salesChannelIds.slice().sort()) !== JSON.stringify(O.salesChannelIds.slice().sort())) d.push('kanal');
  if (d.length) sorun.push(p.sku + ': ' + d.join(', '));
}
console.log('doğrulama:', sorun.length ? sorun.join(' · ') : 'tamam', '| görsel hatası', hata);
