#!/usr/bin/env node
// Gunomac 16 Lt Pompa Bataryası 12V 8Ah: Tohum Express (te) ve Toprak Karışımları (tk) KV kayıtları, panelin "Yeni ürün" koduyla
// (POST /api/v1/products → src/tohumexpress/katalog-api.js urunApi) bellekteki bir KV üzerinde oluşturulur (chrysamed betiği gibi).
// Kategori ekipman › İlaçlama Pompaları › İlaçlama Pompası Yedek Parçası (mevcut pompa yedek parçalarıyla aynı), Google 7333.
// Kimlikler SKU'dan UUIDv5 (TE ve TK'da aynı). Desi kaynakta yok; yazılmaz.
// KV yazımı, kilit, yedek ve denetim: scripts/gunomac-pompa-bataryasi-kv.py (bu betiği çağırır).
//   node scripts/gunomac-pompa-bataryasi-te.mjs <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { uuid5 } from './tohumexpress-urun-ekle-chrysamed.mjs';
import { writeFileSync } from 'node:fs';
import { METIN as D } from './gunomac-pompa-bataryasi-metin.mjs';

const G = '953a2786-2703-4f73-8ce6-cd126f76e942/' + D.slug;
async function kayit(site) {
  const M = D[site], K = {};
  const GOVDE = {
    name: D.ad, slug: D.slug, brand: D.marka, active: true, tax_rate: D.kdv, category: 'ekipman', subcategories: ['İlaçlama Pompaları', 'İlaçlama Pompası Yedek Parçası'],
    description: M.aciklama, meta_title: M.metab, meta_description: M.meta, google_category: D.google,
    images: ['https://tohumexpress.com/g/' + G + '/image_1080.webp'],
    price: D.fiyat, list_price: null, quantity: D.stok, sku: D.sku, barcode: '',
  };
  const env = { SIPARIS: { get: async () => K, put: async (k, v) => { Object.assign(K, JSON.parse(v)); } } };
  const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
  let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
  await urunApi(req, env, '/products', { urun: {}, vary: {}, kimlik: {}, paket: {} }, j);
  if (durum !== 201) throw new Error(site + ': ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
  const c = K[D.slug];
  if (!c) throw new Error('beklenen adres oluşmadı');
  c.urun_id = uuid5('gunomac:urun:' + D.sku); c.id = uuid5('gunomac:secenek:' + D.sku);
  c.img = G + '/image_540.webp'; c.galeri = [G + '/image_1080.webp'];
  delete c.guncelleme;
  return c;
}
const cikti = { te: await kayit('te'), tk: await kayit('tk') };
for (const s of ['te', 'tk']) console.error(s, JSON.stringify({ ...cikti[s], aciklama: cikti[s].aciklama.length }));
writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(cikti, null, 1));
