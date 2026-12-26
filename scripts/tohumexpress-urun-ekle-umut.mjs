#!/usr/bin/env node
// Yeni ürünler (Tohum Express): UM-UT Süs Bitkileri (umutsusbitkileri.com.tr) canlı bitkileri, Aralık 2026. bitkim.com yerine yeni tedarikçi.
// Yöntem tohumexpress-urun-ekle-bitki.mjs ile aynı: her kayıt panelin "Yeni ürün" isteğiyle (POST /api/v1/products → katalog-api.js urunApi)
// bellekteki bir KV üzerinde oluşturulur, çıktı JSON'a yazılır.
// Veri: veri/tohumexpress/umut-urunler.json — sitedeki 22 ürün (tedarikçi sayfası) ve tedarikçi görsel kataloğundaki (24 Aralık 2026),
// sitede olmayan ve kargoyla gönderilebilir bitkiler. Kullanıcı isteği:
//   - Tüm ürünler stok 0 (stokta yok). Fiyat = tedarikçinin sitedeki fiyatı, kâr eklenmez (sahibi sonra değiştirir).
//   - Fiyatı olmayan ürünler (sitede 0,00 TL "fiyat için ulaşın" ve katalog ürünleri) pasif kaydedilir, fiyat 0: sitede listelenmez,
//     sayfası açılmaz, satılamaz. Panel fiyat girilmeden kaydetmeye izin vermez ("price sıfırdan büyük olmalı").
//   - Marka HG Bitki, KDV %20, kaynak = tedarikçi ürün sayfası (katalog ürünlerinde tedarikçi ana sayfası; iç etikette katalog notu).
//   - Stok kodu UM + tedarikçi ürün no (katalog: UMK + katalog no).
// Ürün ve görsel kimlikleri adresten türetilir (UUIDv5): betik her çalıştığında aynı çıkar.
//   node scripts/tohumexpress-urun-ekle-umut.mjs <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { readFileSync, writeFileSync } from 'node:fs';
import { KLASOR, uuid5 } from './tohumexpress-urun-ekle-bitki.mjs';

const AD_UZAY = 'tohumexpress-umut';
export const URUNLER = JSON.parse(readFileSync(new URL('../veri/tohumexpress/umut-urunler.json', import.meta.url), 'utf8'));
export const galeri = (u) => Array.from({ length: u.G }, (_, i) => KLASOR + u.S + (i ? '-' + (i + 1) : ''));
const url = (g) => 'https://tohumexpress.com/g/' + g + '/image_1080.webp';

export async function kayit(u, K0 = {}) {
  const K = JSON.parse(JSON.stringify(K0));
  const G = galeri(u);
  const GOVDE = {
    name: u.AD, slug: u.S, brand: u.MARKA, active: u.AKTIF, tax_rate: 20, category: u.KAT, subcategories: u.ALT,
    description: u.aciklama, meta_title: u.metab, meta_description: u.meta, images: G.map(url), tags: u.ETIKET,
    // fiyatsız ürün panel kodundan geçici 1 TL ile geçer, hemen ardından 0'a çekilir (ürün pasif; satılamaz)
    price: u.F > 0 ? u.F : 1, list_price: null, quantity: 0, sku: u.SKU, barcode: '',
  };
  const env = { SIPARIS: { get: async () => K, put: async (k, v) => { Object.assign(K, JSON.parse(v)); } } };
  const BASE = { urun: {}, vary: {}, kimlik: {}, paket: {} };
  const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
  let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
  await urunApi(req, env, '/products', BASE, j);
  if (durum !== 201) throw new Error(u.S + ': ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
  const c = K[u.S];
  if (!c) throw new Error('beklenen adres oluşmadı: ' + u.S);
  if (!(u.F > 0)) { if (c.aktif !== false) throw new Error(u.S + ': fiyatsız ürün aktif olamaz'); c.fiyat = 0; }
  c.urun_id = uuid5(AD_UZAY + ':urun:' + u.S); c.id = uuid5(AD_UZAY + ':secenek:' + u.S);
  c.img = G[0] + '/image_540.webp'; c.galeri = G.map((g) => g + '/image_1080.webp');
  c.kaynak = u.KAYNAK;
  delete c.guncelleme; // .py yazım anında ekler
  return c;
}

if (process.argv[1] && process.argv[1].endsWith('tohumexpress-urun-ekle-umut.mjs')) {
  const cikti = {};
  for (const u of URUNLER) cikti[u.S] = { kayit: await kayit(u), kaynak: u.KAYNAK, gorsel: u.G };
  console.error(URUNLER.length, 'kayıt oluşturuldu');
  writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(cikti, null, 1));
}
