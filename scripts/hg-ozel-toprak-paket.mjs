#!/usr/bin/env node
// Yeni HG özel toprakları (Aralık 2026, sahibinin onayıyla): Tohum Express (te.json) ve Toprak Karışımları (tk.json) katalog kaydı.
// Kayıt panelin "Yeni ürün" koduyla (POST /api/v1/products → katalog-api.js urunApi) bellekteki bir KV üzerinde oluşturulur
// (yöntem tohumexpress-urun-ekle-soganli-zamia.mjs ile aynı: HG, 5/10/20/40 Lt = 249/349/549/1075 TL, stok 1000, KDV %20,
// toprak › Özel Bitki Toprakları, "Farklı Paket Seçeneği"). Kimlikler slug'dan uuid5 (TE ve TK'da aynı).
// Girdi: veri/tohumexpress/yeni-topraklar/<slug>/metin.json  Çıktı: aynı klasörde te.json, tk.json (biçim: o klasördeki README.md).
//   node scripts/hg-ozel-toprak-paket.mjs <slug>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { uuid5 } from './tohumexpress-urun-ekle-bitki.mjs';

const KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942/';
const FIYAT = [['5 Lt', 249, '05L'], ['10 Lt', 349, '10L'], ['20 Lt', 549, '20L'], ['40 Lt', 1075, '40L']];
const slug = process.argv[2];
if (!slug) throw new Error('kullanım: <slug>');
const P = new URL('../veri/tohumexpress/yeni-topraklar/' + slug + '/', import.meta.url);
const D = JSON.parse(readFileSync(new URL('metin.json', P), 'utf8'));
if (D.slug !== slug) throw new Error('metin.json slug uyuşmuyor');
// Meta başlık/açıklamada paket boyu listesi olmaz (sahibinin isteği, Aralık 2026): "5-10-20-40 Lt", "5, 10, 20 ve 40 litre", "5–40 Lt" vb.
const OLCU = /\d+(?:[.,]\d+)?\s*(?:lt|l|litre|kg|g|gr|ml)?(?:\s*(?:[-–—/|]|,\s|\bve\b|\bile\b)\s*\d+(?:[.,]\d+)?\s*(?:lt|l|litre|kg|g|gr|ml)?)+\s*(?:lt|l|litre|litrelik|kg|g|gr|ml)\b/i;
for (const s of ['te', 'tk', 'td', 'hg', 'hasturk_asil']) for (const a of ['metab', 'meta']) if (D[s] && OLCU.test(D[s][a] || '')) throw new Error(`metin.json ${s}.${a} içinde paket boyu listesi var: ${D[s][a]}`);

async function kayit(M) {
  const G = KLASOR + slug;
  const GOVDE = {
    name: D.ad, slug, brand: 'HG', active: true, tax_rate: 20, category: 'toprak', subcategories: ['Özel Bitki Toprakları'],
    description: M.aciklama, meta_title: M.metab, meta_description: M.meta, images: ['https://tohumexpress.com/g/' + G + '/image_1080.webp'],
    variant_type: 'Farklı Paket Seçeneği',
    variants: FIYAT.map(([d, f, k]) => ({ variant_name: d, price: f, list_price: null, quantity: 1000, sku: D.kod + k, barcode: '' })),
  };
  const K = {};
  const env = { SIPARIS: { get: async () => K, put: async (k, v) => { if (k === 'katalog') Object.assign(K, JSON.parse(v)); }, delete: async () => {} } };
  const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
  let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
  await urunApi(req, env, '/products', { urun: {}, vary: {}, kimlik: {}, paket: {} }, j);
  if (durum !== 201) throw new Error('ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
  const c = K[slug];
  if (!c) throw new Error('kayıt bu adresle oluşmadı: ' + Object.keys(K));
  c.urun_id = uuid5('hg-ozel-toprak:urun:' + slug);
  c.img = G + '/image_540.webp'; c.galeri = [G + '/image_1080.webp'];
  c.secenekler.forEach((x, i) => { x.img = c.img; x.id = uuid5('hg-ozel-toprak:secenek:' + slug + ':' + FIYAT[i][2]); });
  delete c.guncelleme;
  const sku = c.secenekler.map((x) => x.sku).join(',');
  if (sku !== FIYAT.map((f) => D.kod + f[2]).join(',') || c.secenekler.map((x) => x.fiyat).join() !== '249,349,549,1075' || c.fiyat !== 249
    || c.secenekler.some((x) => x.stok !== 1000) || c.kdv !== 20 || c.aktif !== true || c.alt[0] !== 'Özel Bitki Toprakları' || c.secenekTip !== 'Farklı Paket Seçeneği')
    throw new Error('kayıt beklenen biçimde değil: ' + JSON.stringify(c).slice(0, 400));
  return c;
}
for (const s of ['te', 'tk']) {
  const c = await kayit(D[s]);
  writeFileSync(new URL(s + '.json', P), JSON.stringify(c, null, 1) + '\n');
  console.error(s, slug, c.secenekler.map((x) => x.deger + '=' + x.fiyat + ' ' + x.sku).join(' | '), '· metab', c.metab.length, '· meta', c.meta.length);
}
