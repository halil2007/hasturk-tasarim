// Boş kategori gizleme (kat-gorunur.js): hesaplanan görünürlük, menü/harita/Ürün Bul süzmesi, ürün gelince yeniden görünme
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { katGorunurluk, ustAdres, gizliBaglantilariCikar, haritaSuz, urunbulSuz, satista } from '../../src/tohumexpress/kat-gorunur.js';
import { altKaydet } from '../../src/tohumexpress/kat-yol.js';

for (const a of ['Orkideler', 'Kaktüs ve Sukulentler', 'Sıklamen']) altKaydet('bitki', a);
const BASE = { urun: { 'tarim-perliti': ['Tarım Perliti', 'HG', 150, null, 1, ''] }, vary: {}, paket: {}, kdv: {}, ekim: {}, kimlik: {} };
const ub = JSON.stringify({ cats: [{ id: 'te-toprak', n: 'Topraklar', s: 'kategori?k=toprak' }], items: [{ s: 'tarim-perliti', c: ['te-toprak'] }] });
const yeni = (o) => ({ yeni: true, ad: 'X', kategori: 'bitki', fiyat: 100, stok: 3, ...o });
const kur = (K) => katGorunurluk({ BASE, K, ubStr: ub, adlar: { bitki: ['Sıklamen'] } });

test('fiyatsız/pasif ürünlü kategori boş, tükenen ürünlü kategori boş değil', () => {
  const K = { a: yeni({ alt: ['Orkideler'], aktif: false }), b: yeni({ alt: ['Orkideler'], fiyat: null }), c: yeni({ alt: ['Kaktüs ve Sukulentler'], stok: 0 }) };
  const G = kur(K);
  assert.equal(G.bosMu('bitki', 'Orkideler'), true);
  assert.equal(G.bosMu('bitki', 'Kaktüs ve Sukulentler'), false); // stokta yok ama satışta: gizlenmez
  assert.equal(G.bosMu('bitki', 'Sıklamen'), true); // ürünü hiç olmayan bilinen alt kategori
  assert.equal(G.bosMu('bitki'), false); assert.equal(G.bosMu('toprak'), false);
  assert.ok(G.bosYollar.has('/bitkiler/orkideler') && G.bosYollar.has('/bitkiler/siklamen') && !G.bosYollar.has('/bitkiler/kaktus-ve-sukulentler'));
  assert.equal(ustAdres(G, 'bitki', 'Orkideler'), '/bitkiler');
  assert.equal(satista('a', BASE, K), false); assert.equal(satista('tarim-perliti', BASE, K), true);
});

test('listede gizli ürün sayılmaz; fiyat girilince kategori kendiliğinden görünür', () => {
  assert.equal(kur({ a: yeni({ alt: ['Orkideler'], gizle: true }) }).bosMu('bitki', 'Orkideler'), true);
  const K = { a: yeni({ alt: ['Orkideler'], fiyat: null }) };
  assert.equal(kur(K).bosMu('bitki', 'Orkideler'), true);
  const K2 = { a: yeni({ alt: ['Orkideler'], fiyat: 450 }) };
  assert.equal(kur(K2).bosMu('bitki', 'Orkideler'), false);
});

test('ana kategori boşsa alt kategori ana sayfaya, menüdeki bütün bölüm çıkar', () => {
  const G = kur({ a: yeni({ alt: ['Orkideler'], aktif: false }) });
  assert.equal(G.bosMu('bitki'), true); assert.equal(ustAdres(G, 'bitki', 'Orkideler'), '/');
  const h = '<ul><li class="md"><a href="/bitkiler" class="mdl">Bitkiler</a><div class="mega"><div class="mgc"><div class="mgb"><a class="mgh" href="/bitkiler/orkideler">Orkideler</a></div></div></div></li>'
    + '<li class="md"><a href="/topraklar" class="mdl">Topraklar</a><div class="mega"><a href="/bitkiler/orkideler">x</a></div></li></ul>'
    + '<details class="ac"><summary>Bitkiler</summary><div class="alt"><a href="/bitkiler">Tüm</a><a href="/bitkiler/orkideler"><b>Orkideler</b></a></div></details>'
    + '<p>Bakım için <a href="https://tohumexpress.com/bitkiler/orkideler?x=1">orkide sayfası</a> okunabilir.</p><script>var Y={"a":"/bitkiler/orkideler"}</script>';
  const o = gizliBaglantilariCikar(h, G);
  assert.equal(o, '<ul><li class="md"><a href="/topraklar" class="mdl">Topraklar</a><div class="mega"></div></li></ul><p>Bakım için orkide sayfası okunabilir.</p><script>var Y={"a":"/bitkiler/orkideler"}</script>');
});

test('site haritası ve Ürün Bul süzülür; boş kategori yoksa metin aynen döner', () => {
  const G = kur({ a: yeni({ alt: ['Kaktüs ve Sukulentler'] }) });
  assert.deepEqual(haritaSuz(['https://tohumexpress.com/bitkiler', 'https://tohumexpress.com/bitkiler/orkideler', 'https://tohumexpress.com/topraklar'], G), ['https://tohumexpress.com/bitkiler', 'https://tohumexpress.com/topraklar']);
  const m = JSON.stringify({ config: { featured: [{ category: 'Orkideler' }, { category: 'Topraklar' }] }, cats: [{ id: 'b', n: 'Bitkiler', s: 'bitkiler' }, { id: 'o', n: 'Orkideler', s: 'bitkiler/orkideler', p: 'b' }, { id: 'o2', n: 'Alt', s: 'bitkiler/orkideler', p: 'o' }, { id: 't', n: 'Topraklar', s: 'topraklar' }], items: [{ s: 'u', c: ['o', 't'] }] });
  const J = JSON.parse(urunbulSuz(m, G));
  assert.deepEqual(J.cats.map((c) => c.id), ['b', 't']); assert.deepEqual(J.items[0].c, ['t']); assert.deepEqual(J.config.featured.map((f) => f.category), ['Topraklar']);
  const G0 = katGorunurluk({ BASE, K: { a: yeni({ alt: ['Orkideler'] }), b: yeni({ alt: ['Kaktüs ve Sukulentler'] }), c: yeni({ alt: ['Sıklamen'] }) }, ubStr: ub, adlar: {} });
  assert.ok(![...G0.bosYollar].some((y) => y.startsWith('/bitkiler') || y.startsWith('/topraklar'))); // (örnek veride ürünü olmayan diğer ana kategoriler boş) assert.equal(urunbulSuz(m, G0), m); assert.equal(gizliBaglantilariCikar('<a href="/bitkiler/orkideler">x</a>', G0), '<a href="/bitkiler/orkideler">x</a>');
});
