#!/usr/bin/env node
// Yeni ürünler (Tohum Express): Arzuman tohumlarından katalogda olmayanlar (Aralık 2026), toplu ekleme.
// Yöntem chrysamed / osmocote betikleriyle aynı: her kayıt panelin "Yeni ürün" isteğiyle
// (POST /api/v1/products → src/tohumexpress/katalog-api.js urunApi) bellekteki bir KV üzerinde oluşturulur, çıktı JSON'a yazılır.
// MARKA alanı olan kayıtlar o markayla (Growland: scripts/tohumexpress-growland-marka.py), diğerleri Arzuman.
// Ürün verisi (ad, kategori, alt kategori, fiyat, SKU, barkod, meta, açıklama): veri/tohumexpress/arzuman-yeni.json
// (scripts/tohumexpress-urun-ekle-arzuman.py --hazirla üretir). KV yazımı, yedek, kilit ve denetimler aynı .py'de.
// Stok 0, aktif: sayfa görünür ve dizinlenir, sipariş alınmaz. KDV mevcut tohum ürünleriyle aynı (%20).
// Ürün ve seçenek kimliği adresten türetilen UUIDv5'tir: betik her çalıştığında aynı çıkar.
//   node scripts/tohumexpress-urun-ekle-arzuman.mjs <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942/';
const AD_UZAY = 'tohumexpress-arzuman';
const URL_NS = Buffer.from('6ba7b8119dad11d180b400c04fd430c8', 'hex');
export function uuid5(ad) {
  const h = createHash('sha1').update(Buffer.concat([URL_NS, Buffer.from(ad, 'utf8')])).digest();
  h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

export const URUNLER = JSON.parse(readFileSync(new URL('../veri/tohumexpress/arzuman-yeni.json', import.meta.url), 'utf8'));
export const galeri = (u) => Array.from({ length: u.G }, (_, i) => KLASOR + u.S + (i ? '-' + (i + 1) : ''));

export async function kayit(u, K0 = {}) {
  const K = JSON.parse(JSON.stringify(K0));
  const G = galeri(u);
  const GOVDE = {
    name: u.AD, slug: u.S, brand: u.MARKA || 'Arzuman', active: true, tax_rate: 20, category: u.KAT, subcategories: u.ALT,
    description: u.aciklama, meta_title: u.metab, meta_description: u.meta,
    images: G.map((g) => 'https://tohumexpress.com/g/' + g + '/image_1080.webp'),
    price: u.F, list_price: null, quantity: 0, sku: u.SKU, barcode: u.BARKOD,
  };
  const env = { SIPARIS: { get: async () => K, put: async (k, v) => { Object.assign(K, JSON.parse(v)); } } };
  const BASE = { urun: {}, vary: {}, kimlik: {}, paket: {} };
  const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
  let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
  await urunApi(req, env, '/products', BASE, j);
  if (durum !== 201) throw new Error(u.S + ': ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
  const c = K[u.S];
  if (!c) throw new Error('beklenen adres oluşmadı: ' + u.S);
  const ks = u.KIMLIK || u.S; // adresi sonradan değişen ürünlerde (Growland) kimlik ilk adresten türetilir, aynı kalır
  c.urun_id = uuid5(AD_UZAY + ':urun:' + ks); c.id = uuid5(AD_UZAY + ':secenek:' + ks);
  c.img = G[0] + '/image_540.webp'; c.galeri = G.map((g) => g + '/image_1080.webp');
  delete c.guncelleme; // .py yazım anında ekler
  return c;
}

if (process.argv[1] && process.argv[1].endsWith('tohumexpress-urun-ekle-arzuman.mjs')) {
  const cikti = {};
  for (const u of URUNLER) {
    const c = await kayit(u); cikti[u.S] = { kayit: c, kaynak: u.KAYNAK, gorsel: u.G };
  }
  console.error(URUNLER.length, 'kayıt oluşturuldu');
  writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(cikti, null, 1));
}
