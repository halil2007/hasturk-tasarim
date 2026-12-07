// Pet Shop Ürün Bul arama çekirdeği (veri/petshop/sablon/ubara.js): Türkçe ve kelime sırası duyarsız eşleşme, öneriler.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const W = {};
vm.runInNewContext(fs.readFileSync(new URL('../../veri/petshop/sablon/ubara.js', import.meta.url), 'utf8'), { window: W });
const P = W.PSARA;

const URUNLER = [
  { s: 'a', ad: 'Reflex Plus Somonlu Kısırlaştırılmış Yetişkin Kedi Maması 2 Kg', m: 'Reflex Plus', a: ['Kedi Maması', 'Kısırlaştırılmış Kedi Maması'], kt: 'Kedi Ürünleri', oz: ['Kuru mama', 'Yetişkin', 'Kısırlaştırılmış', 'Somon'], st: true },
  { s: 'b', ad: 'Felicia Sterilised Tavuklu Yaş Kedi Maması 85 gr', m: 'Felicia', a: ['Kedi Konserve Maması'], kt: 'Kedi Ürünleri', oz: ['Yaş mama', 'Kısırlaştırılmış', 'Tavuk'], st: true },
  { s: 'c', ad: 'Reflex Kuzu Etli Yavru Köpek Maması 3 Kg', m: 'Reflex', a: ['Köpek Maması', 'Yavru Köpek Maması'], kt: 'Köpek Ürünleri', oz: ['Kuru mama', 'Yavru', 'Kuzu'], st: false },
  { s: 'd', ad: 'King Etli Yetişkin Köpek Maması 15 Kg', m: 'Ki̇ng', a: ['Köpek Maması'], kt: 'Köpek Ürünleri', oz: ['Kuru mama', 'Yetişkin'], st: true },
  { s: 'e', ad: 'Proline Aloe Vera Kokulu 5 lt Bentonit Kedi Kumu', m: 'Proline', a: ['Kedi Kumu', 'Bentonit Kedi Kumu'], kt: 'Kedi Ürünleri', oz: ['Kum ve hijyen'], st: true },
  { s: 'f', ad: 'Flip Reflektörlü Kedi Tasması', m: 'Flip', a: ['Kedi Aksesuarları'], kt: 'Kedi Ürünleri', oz: ['Aksesuar'], st: true },
  { s: 'g', ad: 'Premium Kedi Taşıma Kabı (32,5x48x31 cm)', m: 'Lider Pet Food', a: ['Kedi Taşıma Çantası'], kt: 'Kedi Ürünleri', oz: ['Aksesuar'], st: true },
].map((u) => P.hazirla({ ...u }));
const bul = (q, suz) => Array.from(P.ara(URUNLER, q, suz), (u) => u.s); // vm bağlamının dizisi → bu bağlamın dizisi
const es = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

test('normalleştirme: Türkçe harf, büyük/küçük harf, birleşik nokta, sayı-birim ayrımı', () => {
  assert.equal(P.nr('KEDİ Maması'), 'kedi mamasi');
  assert.equal(P.nr('KISIR'), 'kisir');
  assert.equal(P.nr('Ki̇ng'), 'king');
  assert.equal(P.nr('Şöğüç'), 'soguc');
  assert.equal(P.nr('85gr'), '85 gr');
});

test('çok kelimeli arama kelime sırasından bağımsız', () => {
  assert.deepEqual(bul('kısır somon'), ['a']);
  assert.deepEqual(bul('somon kisir'), ['a']);
  assert.deepEqual(bul('yavru köpek kuzu'), ['c']);
  assert.deepEqual(bul('KOPEK YAVRU'), ['c']);
});

test('ek ve eş anlam toleransı: mamaları, kediler, sterilised ↔ kısır', () => {
  assert.ok(bul('mamaları').includes('a'));
  assert.ok(bul('kediler için mama').includes('a'));
  assert.ok(bul('kısır').includes('b'), 'Sterilised ürün "kısır" ile bulunur');
  assert.ok(bul('kedı kumu').includes('e'));
});

test('kelime ortasından eşleşme yok: "king" yetişkin ürünleri getirmez, "tasma" taşıma kabını getirmez', () => {
  assert.deepEqual(bul('king'), ['d']);
  assert.deepEqual(bul('tasma'), ['f']);
});

test('marka, kategori ve özellik alanlarında arama; yazarken kelime başı eşleşir', () => {
  assert.deepEqual(bul('felicia'), ['b']);
  assert.deepEqual(bul('lider'), ['g']);
  assert.deepEqual(bul('kuru mama').sort(), ['a', 'c', 'd']);
  assert.deepEqual(bul('yaş mama'), ['b']);
  assert.ok(bul('ref').length >= 2);
  assert.deepEqual(bul('5 lt kum'), ['e']);
});

test('stoktaki ürün önce; süzgeç fonksiyonu uygulanır', () => {
  const r = bul('köpek maması');
  assert.equal(r[r.length - 1], 'c', 'stokta olmayan sona');
  assert.deepEqual(bul('köpek', (u) => u.st), ['d']);
  assert.equal(bul('').length, URUNLER.length, 'boş sorguda tüm ürünler');
});

test('sonuç yoksa yazım önerisi ve kısmi eşleşmeler', () => {
  assert.deepEqual(bul('kopke'), []);
  assert.equal(P.oneri(URUNLER, 'kopke').duzelt, 'köpek');
  assert.equal(P.oneri(URUNLER, 'felica').duzelt, 'felicia');
  const o = P.oneri(URUNLER, 'royal kedi kumu');
  assert.equal(o.duzelt, '');
  assert.equal(o.yakin[0].s, 'e');
});

test('vurgulama HTML kaçışlı ve yalnız eşleşen kelimeler', () => {
  const h = P.vurgula('Kedi <b> Maması', 'mama', es);
  assert.equal(h, 'Kedi &lt;b&gt; <mark>Maması</mark>');
  assert.equal(P.vurgula('Kısırlaştırılmış Kedi', 'kisir', es), '<mark>Kısırlaştırılmış</mark> Kedi');
});

test('kategori sayfası araması aynı kurallarla eşleşir', () => {
  assert.equal(P.metinEsles('Reflex Plus Somonlu Kısırlaştırılmış Kedi Maması', 'kısır somon'), true);
  assert.equal(P.metinEsles('Reflex Plus Yetişkin Kedi Maması', 'king'), false);
  assert.equal(P.metinEsles('Herhangi bir ürün', ''), true);
});
