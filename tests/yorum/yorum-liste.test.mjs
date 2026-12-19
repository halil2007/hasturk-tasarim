import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yorumOzet, yorumSorgu, yorumGaleri } from '../../src/tohumexpress/yorum-liste.js';

const L = [
  { y: 5, m: 'Drenaj deliği güzel, renk tam', t: '2025-04-01', k: 'Müşteri', a: 1, v: 'Antrasit / 5 No', f: ['/g/ty-yorum/0123456789abcdef0123.webp'], l: 4 },
  { y: 3, m: 'Fena değil', t: '2024-01-02', k: 'A** B**', v: 'Kirli Beyaz / 6 No' },
  { y: 4, m: '', t: '2025-06-01', k: 'Müşteri', a: 1, f: ['https://kotu.example/x.jpg'] },
];

test('özet: dağılım, ortalama, fotoğraf sayısı, varyantlar', () => {
  const o = yorumOzet(L);
  assert.equal(o.n, 3);
  assert.deepEqual(o.dag, [1, 1, 1, 0, 0]);
  assert.equal(o.foto, 1); // yabancı adres sayılmaz
  assert.equal(o.yazi, 2);
});

test('sorgu: yıldız, fotoğraf, varyant, Türkçe arama, sayfa sınırı', () => {
  assert.equal(yorumSorgu(L, { y: 3 }).toplam, 1);
  assert.equal(yorumSorgu(L, { foto: 1 }).toplam, 1);
  assert.equal(yorumSorgu(L, { v: 'Kirli Beyaz / 6 No' }).toplam, 1);
  assert.equal(yorumSorgu(L, { ara: 'DRENAJ renk' }).toplam, 1);
  assert.equal(yorumSorgu(L, { n: 999 }).liste.length, 3);
  const r = yorumSorgu(L, { sira: 'dusuk' }).liste;
  assert.equal(r[0].y, 3);
  assert.equal(r[0].l, undefined); // beğeni sayısı dışarı verilmez
  assert.ok(!JSON.stringify(yorumSorgu(L, {})).includes('kotu.example'));
});

test('galeri yalnız izinli yolları döndürür', () => {
  const g = yorumGaleri(L, 0, 16);
  assert.equal(g.toplam, 1);
});
