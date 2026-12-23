import test from 'node:test';
import assert from 'node:assert/strict';
import { hedefler, farklar } from '../../src/tohumexpress/ikas-esitle.js';

const U = [
  { name: 'Serinova Küre Saksı', brand: 'Serinova', active: true, variants: [{ sku: 'S1', variant_name: 'Antrasit / 1 No', stock: 12 }, { sku: 'S2', variant_name: 'Beyaz / 1 No', stock: 0 }] },
  { name: 'Areka Palmiyesi', brand: 'HG Bitki', active: true, variants: [{ sku: null, variant_name: null, stock: 4 }] },
  { name: 'Marul Fidesi', brand: 'HG Fide', active: true, variants: [{ sku: null, variant_name: null, stock: null, in_stock: true }] },
  { name: 'Lahana Fidesi', brand: 'HG Fide', active: true, variants: [{ sku: null, variant_name: null, stock: null, in_stock: false }] },
  { name: 'Solucan Gübresi', brand: 'HG', active: true, variants: [{ sku: 'G1', variant_name: null, stock: 0 }] },
];
const dep = (n) => [{ stockCount: n, stockLocationId: 'L' }];
const I = (o) => ({ productId: 'p', variantId: o.urun + o.secenek, secenek: '', sku: '', ...o });

test('bitkide adet eşitlenir (adla eşleşir); saksıya dokunulmaz', () => {
  const F = farklar([I({ urun: 'X', sku: 'S1', depolar: dep(10) }), I({ urun: 'areka  palmiyesi', depolar: dep(9) }), I({ urun: 'Serinova Küre Saksı', secenek: 'Beyaz / 1 No', depolar: dep(3) })], hedefler(U));
  assert.equal(F.eslesen, 1);
  assert.deepEqual(F.yaz.map((x) => [x.ad, x.once, x.yeni]), [['Areka Palmiyesi', 9, 4]]);
});

test('fidede yalnız açma/kapama: açık fidenin adedine dokunulmaz', () => {
  const F = farklar([I({ urun: 'Marul Fidesi', depolar: dep(7) }), I({ urun: 'Lahana Fidesi', depolar: dep(9) })], hedefler(U));
  assert.deepEqual(F.yaz.map((x) => [x.ad, x.yeni]), [['Lahana Fidesi', 0]]);
  const A = farklar([I({ urun: 'Marul Fidesi', depolar: dep(0) })], hedefler(U));
  assert.equal(A.yaz[0].yeni, 50);
});

test('başka markaya ve çok depolu seçeneğe dokunulmaz', () => {
  const F = farklar([I({ urun: 'Solucan Gübresi', sku: 'G1', depolar: dep(5) }), I({ urun: 'Areka Palmiyesi', depolar: [...dep(1), ...dep(2)] })], hedefler(U));
  assert.equal(F.yaz.length, 0);
  assert.equal(F.atla.length, 1);
});
