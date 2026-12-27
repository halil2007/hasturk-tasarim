#!/usr/bin/env node
// PF-0061 Geniş Yaprak Roka Fidesi (Rota) – 12 Adet: HasTürk Gübre (hg) ve Tarım Dünyası (td) ikas mağazalarına YENİ ürün
// (Aralık 2026; Perlit Market'te yeni çıkan fide, sahibinin onayıyla). Yalnız saveProduct (yeni kayıt; aynı adres, ad ya da SKU varsa durur),
// görsel yükleme ve bu ürünün stoğu. Başka ürüne dokunmaz. Kategori, marka, etiket ve satış kanalları mağazadaki Dereotu Fidesi (PF-0025)
// ile aynı (Fideler › Yeşillik ve Aromatik Fideler). Bundan sonra fiyat ve stoğu fide eşitleme (src/tohumexpress/fide-ikas.js) tutar.
// ikas anahtarları panelde kayıtlıdır (Tohum Express KV: ikas-esitle:ayar); betik onları Cloudflare API ile okur, yazdırmaz.
//   node --import ./tests/odeme/cf-yukle.mjs scripts/fide-pf61-ikas.mjs <hg|td> [--uygula]
import { readFileSync } from 'node:fs';
import { ikasIstemci } from '../src/tohumexpress/ikas-esitle.js';
import { urunKaydet } from '../src/tohumexpress/fide-ikas.js';
const site = process.argv[2], UYGULA = process.argv.includes('--uygula');
const S = {
  hg: { store: 'hasturkgubre', depo: '1c85d4b4-f4d3-48b1-9c86-318a2e18a4d2', ornek: '83d1bf94-bd50-4169-9418-929a4e74a9f9' },
  td: { store: 'hasturktarimdunyasi', depo: 'b5686f45-ee9c-437d-bd37-95f03244fe42', ornek: 'cfc8b160-905c-4025-a8ac-ed69031a9a5c' },
}[site];
if (!S) throw new Error('kullanım: <hg|td> [--uygula]');
const D = JSON.parse(readFileSync(new URL('../veri/tohumexpress/fide-pf61.json', import.meta.url), 'utf8')), M = D[site];
const GORSEL = new URL('../veri/tohumexpress/gorsel/953a2786-2703-4f73-8ce6-cd126f76e942/' + D.slug + '.webp', import.meta.url);
const KV = 'https://api.cloudflare.com/client/v4/accounts/b2b24cfb7e9f7306c5b8f438c49c9bb1/storage/kv/namespaces/bbb7fc66714d485d868ba1fcfde25a30/values/ikas-esitle%3Aayar';
const ayar = await (await fetch(KV, { headers: { Authorization: 'Bearer ' + (process.env.CLOUDFLARE_API_TOKEN || 'proxy-injected') } })).json();
const m = (ayar.magazalar || []).find((x) => x.store === S.store);
if (!m || !m.id || !m.secret) throw new Error('panelde bu mağazanın ikas anahtarı yok: ' + S.store);
const c = ikasIstemci(m), gql = c.gql;
const norm = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
for (let page = 1; ; page++) {
  const L = (await gql('query($p:Int){ listProduct(pagination: { page: $p, limit: 200 }) { data { id name metaData { slug } variants { sku } } hasNext } }', { p: page })).listProduct;
  const v = L.data.find((p) => (p.metaData && p.metaData.slug === D.slug) || norm(p.name) === norm(D.ad) || p.variants.some((x) => String(x.sku || '').toUpperCase() === D.sku));
  if (v) { console.log('ürün zaten var, dokunulmadı:', v.id, v.name); process.exit(0); }
  if (!L.hasNext) break;
}
const O = (await gql('query($id:StringFilterInput){ listProduct(id: $id) { data { name categoryIds brandId tagIds salesChannelIds salesChannels { id status } variants { sku sellIfOutOfStock } } } }', { id: { eq: S.ornek } })).listProduct.data[0];
if (!O || O.variants[0].sku !== 'PF-0025') throw new Error('örnek ürün bulunamadı');
const inp = {
  name: D.ad, type: 'PHYSICAL', description: M.aciklama, metaData: { slug: D.slug, pageTitle: M.metab, description: M.meta },
  categoryIds: O.categoryIds, brandId: O.brandId, tagIds: O.tagIds, salesChannelIds: O.salesChannelIds, salesChannels: O.salesChannels,
  variants: [{ isActive: true, sellIfOutOfStock: false, sku: D.sku, prices: [{ sellPrice: D.fiyat }] }],
};
console.log(site, S.store, '| örnek:', O.name, '| kanal', O.salesChannelIds.length, '| fiyat', D.fiyat, 'TL | stok', D.stok, '|', M.metab);
if (!UYGULA) process.exit(0);
await urunKaydet(c, inp, {}, {});
const bul = async () => (await gql('query($s:StringFilterInput){ listProduct(sku: $s) { data { id name categoryIds brandId salesChannels { id status } metaData { slug pageTitle } variants { id sku sellIfOutOfStock prices { sellPrice discountPrice } stocks { stockLocationId stockCount } images { imageId isMain } } } } }', { s: { eq: D.sku } })).listProduct.data;
let P = await bul();
if (P.length !== 1) throw new Error('yeni ürün okunamadı: ' + P.length);
const p = P[0], vIds = p.variants.map((v) => v.id);
console.log('ürün açıldı:', p.id);
const yukle = (govde) => fetch('https://api.myikas.com/api/v1/admin/product/upload/image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.token() }, body: JSON.stringify({ productImage: { variantIds: vIds, order: 0, isMain: true, ...govde } }) });
let r = await yukle({ base64: readFileSync(GORSEL).toString('base64') });
if (!r.ok) { console.log('base64 görsel olmadı (' + r.status + '), adresten deneniyor'); r = await yukle({ url: 'https://tohumexpress.com/g/953a2786-2703-4f73-8ce6-cd126f76e942/' + D.slug + '/image_1080.webp' }); }
console.log('görsel:', r.status);
await gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: vIds.map((v) => ({ productId: p.id, variantId: v, stockLocationId: S.depo, stockCount: D.stok })) } });
await new Promise((ok) => setTimeout(ok, 4000));
console.log(JSON.stringify((await bul())[0]));
