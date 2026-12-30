#!/usr/bin/env node
// Yeni HG fideleri (HGF-0001…HGF-0319) ve iki vakumlu üretim saksısı (HGVS-09L-50, HGVS-25L-50): Tohum Express ve Toprak Karışımları
// katalog kayıtları (Aralık 2026, sahibinin isteği). Kayıt panelin "Yeni ürün" koduyla (POST /api/v1/products → katalog-api.js urunApi)
// bellekteki bir KV üzerinde oluşturulur (yöntem scripts/fide-pf61-te.mjs ve tohumexpress-urun-ekle-fide-hf.mjs ile aynı).
// Veri depoda değil, çalışma klasöründe (plan.json, metin-te-*.json, metin-tk-*.json, kategori-plan.json); betik çalışırken okur.
// Bu betik yalnız satış fiyatını (plan "satis") kullanır; başka fiyat alanı kayda girmez.
//   Marka HG Fide (saksılar HG); kategori fide (saksılar saksi › Bahçe ve Dış Mekân Saksıları); KDV plan (sebze 1, çiçek ve saksı 20).
//   Alt kategori kategori-plan.json "yeni_urun_kategori_kurali" (kaynak ad → kategori): sebze alt kategorileri ["Sebze Fideleri", <alt>].
//   Stok plan "stok" (tedarikçide varsa 50, yoksa 0: sayfa açık, "stokta yok"). Tek görsel: veri/tohumexpress/gorsel/<KLASOR>/<adres>.webp;
//   görseli olmayan ürün kayda girmez (listede "gorselsiz"). Atlanan ürünlere giden ürün bağlantıları düz yazıya çevrilir.
//   node scripts/fide-fl-te.mjs <çalışma klasörü> <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { uuid5 } from './tohumexpress-urun-ekle-fide-hf.mjs';

const KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942/';
const GDIR = new URL('../veri/tohumexpress/gorsel/', import.meta.url).pathname;
const [IS, cikti] = process.argv.slice(2);
if (!IS || !cikti) throw new Error('kullanım: <çalışma klasörü> <çıktı.json>');
const oku = (f) => JSON.parse(readFileSync(join(IS, f), 'utf8'));
const PLAN = oku('plan.json').yeni;
const MT = Object.assign({}, ...[0, 1, 2].map((i) => oku(`metin-te-${i}.json`)));
const MK = Object.assign({}, ...[0, 1, 2].map((i) => oku(`metin-tk-${i}.json`)));
const KP = oku('kategori-plan.json');
const SEBZE = new Set(KP.agac.Fideler['Sebze Fideleri']);
const KURAL = Object.fromEntries(KP.yeni_urun_kategori_kurali.liste.map((x) => [x.kaynak_ad, x.kategori]));

const gorselVar = (s) => existsSync(GDIR + KLASOR + s + '.webp');
const YUK = PLAN.filter((u) => gorselVar(u.slug)), ATLA = PLAN.filter((u) => !gorselVar(u.slug));
const ATLA_S = new Set(ATLA.map((u) => u.slug));
// Atlanan ürüne giden bağlantı → düz yazı (404 olmasın)
const temizle = (h) => h.replace(/<a [^>]*href="\/([a-z0-9-]+)"[^>]*>(.*?)<\/a>/g, (m, s, t) => (ATLA_S.has(s) ? t : m));

function kategori(u) {
  if (/^HGVS-/.test(u.sku)) return { kat: 'saksi', alt: ['Bahçe ve Dış Mekân Saksıları'], marka: 'HG' };
  const k = KURAL[u.fl_ad];
  if (!k || k === 'haric') throw new Error('kategori kuralı yok: ' + u.sku + ' ' + u.fl_ad);
  return { kat: 'fide', alt: SEBZE.has(k) ? ['Sebze Fideleri', k] : [k], marka: 'HG Fide' };
}

async function kayit(u, M) {
  const K = {}, { kat, alt, marka } = kategori(u), G = [KLASOR + u.slug];
  const GOVDE = {
    name: u.ad, slug: u.slug, brand: marka, active: true, tax_rate: u.kdv, category: kat, subcategories: alt,
    description: temizle(M.aciklama), meta_title: M.metab, meta_description: M.meta,
    images: G.map((g) => 'https://tohumexpress.com/g/' + g + '/image_1080.webp'),
    price: u.satis, list_price: null, quantity: u.stok, sku: u.sku, barcode: '',
  };
  const env = { SIPARIS: { get: async () => K, put: async (k, v) => { if (k === 'katalog') Object.assign(K, JSON.parse(v)); }, delete: async () => {} } };
  const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
  let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
  await urunApi(req, env, '/products', { urun: {}, vary: {}, kimlik: {}, paket: {} }, j);
  if (durum !== 201) throw new Error(u.sku + ': ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
  const c = K[u.slug];
  if (!c) throw new Error('beklenen adres oluşmadı: ' + u.slug);
  c.urun_id = uuid5('tohumexpress-fide-fl:urun:' + u.slug); c.id = uuid5('tohumexpress-fide-fl:secenek:' + u.slug);
  c.img = G[0] + '/image_540.webp'; c.galeri = G.map((g) => g + '/image_1080.webp');
  delete c.guncelleme;
  return c;
}

const out = { te: {}, tk: {}, gorselsiz: ATLA.map((u) => ({ sku: u.sku, slug: u.slug, ad: u.ad })) };
for (const u of YUK) {
  if (!MT[u.sku] || !MK[u.sku]) throw new Error('metin yok: ' + u.sku);
  out.te[u.slug] = await kayit(u, MT[u.sku]);
  out.tk[u.slug] = await kayit(u, MK[u.sku]);
}
writeFileSync(cikti, JSON.stringify(out));
console.error('kayıt:', YUK.length, '| görselsiz (atlandı):', ATLA.length, ATLA.map((u) => u.sku).join(' '));
