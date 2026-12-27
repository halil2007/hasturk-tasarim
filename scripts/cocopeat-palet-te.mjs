#!/usr/bin/env node
// Toptan Cocopeat Palet 1,1 Ton (Aralık 2026, sahibinin onayıyla): Tohum Express ve Toprak Karışımları katalog kaydı.
// Kayıt panelin "Yeni ürün" koduyla (POST /api/v1/products → katalog-api.js urunApi) bellekteki bir KV üzerinde oluşturulur
// (yöntem tohumexpress-urun-ekle-umut.mjs ile aynı). Metinler: veri/tohumexpress/cocopeat-palet.json (te / tk ayrı metin).
// Fiyat: 1500 USD KDV hariç → KDV dahil TL (Kur endeksli fiyat uygulamasında 1800 USD KDV dahil girdi). Kur ve TL fiyat argümanla gelir.
//   node scripts/cocopeat-palet-te.mjs <te|tk> <kdv dahil TL fiyat> <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { uuid5 } from './tohumexpress-urun-ekle-bitki.mjs';

const KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942/';
const D = JSON.parse(readFileSync(new URL('../veri/tohumexpress/cocopeat-palet.json', import.meta.url), 'utf8'));
const [site, fiyat, cikti] = process.argv.slice(2);
const M = D[site]; if (!M || !(+fiyat > 0)) throw new Error('kullanım: <te|tk> <fiyat> <çıktı>');
const G = [KLASOR + D.slug];
const GOVDE = {
  name: D.ad, slug: D.slug, brand: 'HG', active: true, tax_rate: D.kdv, category: 'toprak', subcategories: ['Toprak Düzenleyiciler ve Katkı Maddeleri'],
  description: M.aciklama, meta_title: M.metab, meta_description: M.meta, images: G.map((g) => 'https://tohumexpress.com/g/' + g + '/image_1080.webp'),
  tags: ['toptan', 'palet', 'depo teslim'], price: +fiyat, list_price: null, quantity: D.stok, sku: D.sku, barcode: '',
};
const K = {};
const env = { SIPARIS: { get: async () => K, put: async (k, v) => { if (k === 'katalog') Object.assign(K, JSON.parse(v)); }, delete: async () => {} } };
const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
await urunApi(req, env, '/products', { urun: {}, vary: {}, kimlik: {}, paket: {} }, j);
if (durum !== 201) throw new Error('ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
const c = K[D.slug];
c.urun_id = uuid5('tohumexpress-cocopeat-palet:urun:' + D.slug); c.id = uuid5('tohumexpress-cocopeat-palet:secenek:' + D.slug);
c.img = G[0] + '/image_540.webp'; c.galeri = G.map((g) => g + '/image_1080.webp');
delete c.guncelleme;
writeFileSync(cikti, JSON.stringify(c, null, 1));
console.error(site, 'kayıt hazır:', D.slug, c.fiyat, 'TL, stok', c.stok);
