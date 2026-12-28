#!/usr/bin/env node
// DEVRE DIŞI (28 Aralık 2026): bitkim.com ürünleri kaldırıldı; veri/tohumexpress/bitki-urunler.json boş. KLASOR ve uuid5 başka betiklerde kullanılıyor.
// Yeni ürünler (Tohum Express): Canlı Bitkiler kategorisi (salon, ofis, balkon bitkileri; tedarikçi bitkim.com, Aralık 2026).
// Yöntem fide-hf / hibiscus betikleriyle aynı: her kayıt panelin "Yeni ürün" isteğiyle (POST /api/v1/products →
// src/tohumexpress/katalog-api.js urunApi) bellekteki bir KV üzerinde oluşturulur, çıktı JSON'a yazılır.
// Ürün verisi: veri/tohumexpress/bitki-urunler.json (tedarikçi sayfasından taranan ad, seçenekler, stok; fiyat = tedarikçinin
// müşteri satış fiyatı × 1,20; açıklama ve meta yeniden yazıldı; stok kodu BK + tedarikçi seçenek kimliği, takip için). KDV %20.
// Kayıtta `kaynak` (tedarikçi sayfası) tutulur: src/tohumexpress/bitkim-takip.js günlük fiyat/stok raporu bununla eşleşir.
// Ürün, seçenek ve görsel kimlikleri adresten türetilir (UUIDv5): betik her çalıştığında aynı çıkar.
//   node scripts/tohumexpress-urun-ekle-bitki.mjs <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const KLASOR = '1bd8a6bb-5159-4881-ae71-b696741a3491/';
const AD_UZAY = 'tohumexpress-bitki';
const URL_NS = Buffer.from('6ba7b8119dad11d180b400c04fd430c8', 'hex');
export function uuid5(ad) {
  const h = createHash('sha1').update(Buffer.concat([URL_NS, Buffer.from(ad, 'utf8')])).digest();
  h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

export const URUNLER = JSON.parse(readFileSync(new URL('../veri/tohumexpress/bitki-urunler.json', import.meta.url), 'utf8'));
export const galeri = (u) => Array.from({ length: u.G }, (_, i) => KLASOR + u.S + (i ? '-' + (i + 1) : ''));
const url = (g) => 'https://tohumexpress.com/g/' + g + '/image_1080.webp';

export async function kayit(u, K0 = {}) {
  const K = JSON.parse(JSON.stringify(K0));
  const G = galeri(u);
  const GOVDE = {
    name: u.AD, slug: u.S, brand: u.MARKA, active: true, tax_rate: 20, category: u.KAT, subcategories: u.ALT,
    description: u.aciklama, meta_title: u.metab, meta_description: u.meta, images: G.map(url),
  };
  if (u.V) {
    GOVDE.variant_type = u.TIP;
    GOVDE.variants = u.V.map((v) => ({ variant_name: v.d, price: v.f, list_price: null, quantity: v.s, sku: v.sku, barcode: v.bar || '', image: v.img ? url(KLASOR + v.img) : undefined }));
  } else Object.assign(GOVDE, { price: u.F, list_price: null, quantity: u.STOK, sku: u.SKU, barcode: u.BARKOD || '' });
  const env = { SIPARIS: { get: async () => K, put: async (k, v) => { Object.assign(K, JSON.parse(v)); } } };
  const BASE = { urun: {}, vary: {}, kimlik: {}, paket: {} };
  const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
  let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
  await urunApi(req, env, '/products', BASE, j);
  if (durum !== 201) throw new Error(u.S + ': ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
  const c = K[u.S];
  if (!c) throw new Error('beklenen adres oluşmadı: ' + u.S);
  c.urun_id = uuid5(AD_UZAY + ':urun:' + u.S);
  c.img = G[0] + '/image_540.webp'; c.galeri = G.map((g) => g + '/image_1080.webp');
  if (c.secenekler) for (const x of c.secenekler) {
    x.id = uuid5(AD_UZAY + ':secenek:' + u.S + '|' + x.deger);
    const v = u.V.find((y) => y.d === x.deger);
    x.img = v && v.img ? KLASOR + v.img + '/image_540.webp' : c.img;
  } else c.id = uuid5(AD_UZAY + ':secenek:' + u.S);
  c.kaynak = u.KAYNAK;
  delete c.guncelleme; // .py yazım anında ekler
  return c;
}

if (process.argv[1] && process.argv[1].endsWith('tohumexpress-urun-ekle-bitki.mjs')) {
  const cikti = {};
  for (const u of URUNLER) cikti[u.S] = { kayit: await kayit(u), kaynak: u.KAYNAK, gorsel: u.G, varyant: (u.V || []).map((v) => v.img).filter(Boolean) };
  console.error(URUNLER.length, 'kayıt oluşturuldu');
  writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(cikti, null, 1));
}
