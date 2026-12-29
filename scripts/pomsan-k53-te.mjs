#!/usr/bin/env node
// Pomsan 2 Lt Basınçlı İlaçlama Pompası (K-53): Tohum Express (te), Toprak Karışımları (tk) ve İlaçlama Pompası (ip) KV kayıtları,
// panelin "Yeni ürün" koduyla (POST /api/v1/products → src/tohumexpress/katalog-api.js urunApi) bellekteki bir KV üzerinde oluşturulur.
// TE/TK kategori: ekipman › İlaçlama Pompaları, Manuel İlaçlama Pompaları, El Tipi İlaçlama Pompası (Uzman K-51 ile aynı), Google 1967.
// İlaçlama Pompası sitesi: tek ana kategori "pompa", alt kategoriler Manuel İlaçlama Pompaları + El Tipi İlaçlama Pompaları
// (scripts/ilaclamapompasi-urun-ekle.py ADLAR çevirisiyle aynı). Kimlikler SKU'dan UUIDv5 (üç sitede aynı). Desi bilinmiyor; yazılmaz.
// KV yazımı, kilit, yedek ve denetim: scripts/pomsan-k53-kv.py (bu betiği çağırır).
//   node scripts/pomsan-k53-te.mjs <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { uuid5 } from './tohumexpress-urun-ekle-chrysamed.mjs';
import { writeFileSync } from 'node:fs';
import { METIN as D } from './pomsan-k53-metin.mjs';

const G = ['31bb53f8-0891-5f95-869f-fc3c7c4cd54f/' + D.slug, '31bb53f8-0891-5f95-869f-fc3c7c4cd54f/' + D.slug + '-2'];
async function kayit(site) {
  const M = D[site], K = {};
  const GOVDE = {
    name: D.ad, slug: D.slug, brand: D.marka, active: true, tax_rate: D.kdv, category: 'ekipman', subcategories: ['İlaçlama Pompaları', 'Manuel İlaçlama Pompaları', 'El Tipi İlaçlama Pompası'],
    description: M.aciklama, meta_title: M.metab, meta_description: M.meta, google_category: D.google,
    images: G.map((g) => 'https://tohumexpress.com/g/' + g + '/image_1080.webp'),
    price: D.fiyat, list_price: null, quantity: D.stok, sku: D.sku, barcode: '',
  };
  const env = { SIPARIS: { get: async () => K, put: async (k, v) => { Object.assign(K, JSON.parse(v)); } } };
  const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
  let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
  await urunApi(req, env, '/products', { urun: {}, vary: {}, kimlik: {}, paket: {} }, j);
  if (durum !== 201) throw new Error(site + ': ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
  const c = K[D.slug];
  if (!c) throw new Error('beklenen adres oluşmadı');
  c.urun_id = uuid5('pomsan:urun:' + D.sku); c.id = uuid5('pomsan:secenek:' + D.sku);
  c.img = G[0] + '/image_540.webp'; c.galeri = G.map((g) => g + '/image_1080.webp');
  if (site === 'ip') { c.kategori = 'pompa'; c.alt = ['Manuel İlaçlama Pompaları', 'El Tipi İlaçlama Pompaları']; }
  delete c.guncelleme;
  return c;
}
const cikti = { te: await kayit('te'), tk: await kayit('tk'), ip: await kayit('ip') };
for (const s of Object.keys(cikti)) console.error(s, JSON.stringify({ ...cikti[s], aciklama: cikti[s].aciklama.length }));
writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(cikti, null, 1));
