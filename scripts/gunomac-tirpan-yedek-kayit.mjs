#!/usr/bin/env node
// Gunomac Akülü Tırpan yedek parçaları: Tohum Express (te) ve Toprak Karışımları (tk) katalog kayıtları.
// Yöntem tohumexpress-urun-ekle-serinova.mjs ile aynı: panelin "Yeni ürün" isteği (POST /api/v1/products → katalog-api.js urunApi)
// bellekteki bir KV üzerinde çalıştırılır. Kategori ekipman › Bahçe El Aletleri (İlaçlama dışındaki ekipmanlar bu başlıkta;
// tohumexpress-ekipman-ekle.py kuralı, Serinova yedek tekerleğiyle aynı). Marka Gunomac, KDV %20, stok 100, indirim yok.
// Kimlikler adresten türetilir (UUIDv5); te ve tk kaydı aynı kimliği taşır, yalnız metinler farklıdır.
//   node scripts/gunomac-tirpan-yedek-kayit.mjs <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942/';
const NS = Buffer.from('6ba7b8119dad11d180b400c04fd430c8', 'hex');
const uuid5 = (ad) => {
  const h = createHash('sha1').update(Buffer.concat([NS, Buffer.from(ad, 'utf8')])).digest();
  h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
};
const { urunler: U } = JSON.parse(readFileSync(new URL('../veri/tohumexpress/gunomac-tirpan-yedek/metin.json', import.meta.url), 'utf8'));

async function kayit(slug, u, site) {
  const K = {}, M = u[site];
  const GOVDE = {
    name: u.ad, slug, brand: 'Gunomac', active: true, tax_rate: 20, category: 'ekipman', subcategories: ['Bahçe El Aletleri'],
    description: M.aciklama, meta_title: M.metab, meta_description: M.meta,
    images: u.gorsel.map((g) => 'https://tohumexpress.com/g/' + KLASOR + g + '/image_1080.webp'),
    price: u.fiyat, list_price: null, quantity: 100, sku: u.sku, barcode: '',
  };
  const env = { SIPARIS: { get: async () => K, put: async (k, v) => { Object.assign(K, JSON.parse(v)); } } };
  const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
  let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
  await urunApi(req, env, '/products', { urun: {}, vary: {}, kimlik: {}, paket: {} }, j);
  if (durum !== 201) throw new Error(slug + ': ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
  const c = K[slug]; if (!c) throw new Error('adres oluşmadı: ' + slug);
  c.urun_id = uuid5('tohumexpress-gunomac-yedek:urun:' + slug);
  c.id = uuid5('tohumexpress-gunomac-yedek:secenek:' + slug);
  c.img = KLASOR + u.gorsel[0] + '/image_540.webp';
  c.galeri = u.gorsel.map((g) => KLASOR + g + '/image_1080.webp');
  delete c.guncelleme;
  return c;
}
const cikti = { te: {}, tk: {} };
for (const [s, u] of Object.entries(U)) for (const site of ['te', 'tk']) cikti[site][s] = await kayit(s, u, site);
writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(cikti, null, 1));
