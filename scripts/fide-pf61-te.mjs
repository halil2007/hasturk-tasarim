#!/usr/bin/env node
// PF-0061 Geniş Yaprak Roka Fidesi (Rota) – 12 Adet: Tohum Express katalog kaydı (Aralık 2026, Perlit Market'te yeni çıkan fide; sahibinin onayıyla).
// Kayıt panelin "Yeni ürün" koduyla (POST /api/v1/products → katalog-api.js urunApi) bellekteki bir KV üzerinde oluşturulur
// (yöntem scripts/cocopeat-palet-te.mjs ile aynı). Metin: veri/tohumexpress/fide-pf61.json (te). Yazım: scripts/fide-pf61-kv.py.
//   node scripts/fide-pf61-te.mjs <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { uuid5 } from './tohumexpress-urun-ekle-bitki.mjs';

const KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942/';
const D = JSON.parse(readFileSync(new URL('../veri/tohumexpress/fide-pf61.json', import.meta.url), 'utf8')), M = D.te;
const [cikti] = process.argv.slice(2);
if (!cikti) throw new Error('kullanım: <çıktı.json>');
const G = [KLASOR + D.slug];
const GOVDE = {
  name: D.ad, slug: D.slug, brand: 'HG Fide', active: true, tax_rate: D.kdv, category: 'fide', subcategories: ['Yeşillik ve Aromatik Fideler'],
  description: M.aciklama, meta_title: M.metab, meta_description: M.meta, images: G.map((g) => 'https://tohumexpress.com/g/' + g + '/image_1080.webp'),
  price: D.fiyat, list_price: null, quantity: D.stok, sku: D.sku, barcode: '',
};
const K = {};
const env = { SIPARIS: { get: async () => K, put: async (k, v) => { if (k === 'katalog') Object.assign(K, JSON.parse(v)); }, delete: async () => {} } };
const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
await urunApi(req, env, '/products', { urun: {}, vary: {}, kimlik: {}, paket: {} }, j);
if (durum !== 201) throw new Error('ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
const c = K[D.slug];
c.urun_id = uuid5('tohumexpress-fide-pf:urun:' + D.slug); c.id = uuid5('tohumexpress-fide-pf:secenek:' + D.slug);
c.img = G[0] + '/image_540.webp'; c.galeri = G.map((g) => g + '/image_1080.webp');
delete c.guncelleme;
writeFileSync(cikti, JSON.stringify(c, null, 1));
console.error('kayıt hazır:', D.slug, c.fiyat, 'TL, stok', c.stok, c.sku);
