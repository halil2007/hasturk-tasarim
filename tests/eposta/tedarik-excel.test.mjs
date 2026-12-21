// Günlük tedarikçi raporu Excel eki: satırlar doğru işe ve sayılara çözülür; dosya geçerli bir ZIP (xlsx) olur
import test from 'node:test';
import assert from 'node:assert/strict';
import { cozumle, tedarikSayfalari, tedarikExcel } from '../../src/tohumexpress/tedarik-excel.js';

test('açıklamalardan iş ve değer', () => {
  assert.deepEqual(cozumle('Fiyat 1.049 TL → 981 TL'), { is: 'Fiyat güncelle', eski: 1049, yeni: 981 });
  assert.deepEqual(cozumle("fiyat bizde 512 TL, Perlit Market'te 424 TL"), { is: 'Fiyat güncelle', eski: 512, yeni: 424 });
  assert.deepEqual(cozumle('30 → 24 adet (-6)'), { is: 'Stok güncelle', eski: 30, yeni: 24 });
  assert.deepEqual(cozumle('Yeniden stokta · 97 adet'), { is: 'Satışa aç', eski: 0, yeni: 97 });
  assert.equal(cozumle('Tükendi (önceki 12 adet)').is, 'Satışa kapat');
  assert.equal(cozumle('Stok 5 → 0 (tedarikçide 1; 5 altı, satışa kapatıldı)').is, 'Satışa kapat');
  assert.deepEqual(cozumle('Bizde yok · 453 TL'), { is: 'Ürün ekle', eski: '', yeni: 453 });
});

test('yalnız yeni taraması olan bölümler; boşsa ek yok', () => {
  const v = { gun: '2026-12-21', fide: { yeni: true, pm: [{ sku: 'PF-1', ad: 'A', d: 'Tükendi' }], elle: [], yeniler: [] }, serinova: { yeni: false, degisen: [{ sku: 'S', ad: 'B', d: '1 → 2 adet (+1)' }] }, bitkim: null };
  const S = tedarikSayfalari(v); assert.equal(S.length, 1); assert.equal(S[0].ad, 'Fideler');
  const e = tedarikExcel(v); assert.match(e.ad, /2026-12-21\.xlsx$/); assert.equal(e.veri[0], 0x50); assert.equal(e.veri[1], 0x4b);
  assert.equal(tedarikExcel({ fide: { yeni: true, pm: [] } }), null);
});
