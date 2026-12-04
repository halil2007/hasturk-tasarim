// EsnekPOS: dönüş HASH formülü bilinmediği için karar yalnız ProcessQuery'dedir. Tarayıcıdan gelen "SUCCESS" ve uydurma HASH'e güvenilmediği,
// yanlış tutarın ödendi sayılmadığı, ortak sayfa isteğinin kart verisi içermediği sınanır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ESNEK, { tutarBicim, sorguYorumla } from '../../src/tohumexpress/odeme/esnekpos.js';
import { sahteFetch, govdeJson, sorgu, sozlesme } from './sahte-ag.mjs';

const A = { aktif: true, test: true, merchant: 'TEST1234', merchant_key: 'test-merchant-key-000' };
const Q_OK = (ek = {}) => ({ STATUS: 'SUCCESS', RETURN_CODE: '0', RETURN_MESSAGE: 'Islem basarili', REFNO: 'REF-789', AMOUNT: '1234.50', ORDER_REF_NUMBER: '1051234TABC', INSTALLMENT: '1', TRANSACTIONS: [{ TRANSACTION_ID: 'TXN-001', STATUS_ID: 3, AMOUNT: '1234.50' }], ...ek });
const qFetch = (y) => sahteFetch([{ eslesir: (u) => u.endsWith('/api/services/ProcessQuery'), yanit: () => ({ govde: y }) }]);

test('sözleşme', () => sozlesme(assert, ESNEK, 'esnekpos'));

test('tutar biçimi', () => { assert.equal(tutarBicim(150), '150.00', 'her zaman iki ondalık'); assert.equal(tutarBicim(150.5), '150.50'); assert.equal(tutarBicim(1234.499), '1234.50'); });

test('baslat: CommonPaymentDealer, kimlik gövdede, kart alanı yok, URL_3DS yönlendirme', async () => {
  const f = sahteFetch([{ eslesir: (u) => u === 'https://posservicetest.esnekpos.com/api/pay/CommonPaymentDealer', yanit: () => ({ govde: { STATUS: 'SUCCESS', RETURN_CODE: '0', URL_3DS: 'https://pos.esnekpos.com/CommonPayment.aspx?h=abc' } }) }]);
  const r = await ESNEK.baslat({ fetch: f }, A, { islemNo: '1051234TABC', tutar: 1234.5, donus: 'https://site.test/odeme/sonuc?n=1051234TABC', musteri: { ad: 'Ali Veli', eposta: 'a@b.com', tel: '05001112233', adres: { il: 'Ankara', ilce: 'Çankaya', adres: 'Test sok.' } } });
  assert.deepEqual(r, { tip: 'yonlendir', url: 'https://pos.esnekpos.com/CommonPayment.aspx?h=abc' });
  const g = govdeJson(f.cagrilar[0].opts);
  assert.equal(g.Config.ORDER_AMOUNT, '1234.50'); assert.equal(g.Config.PRICES_CURRENCY, 'TRY'); assert.equal(g.Config.BACK_URL, 'https://site.test/odeme/sonuc?n=1051234TABC');
  assert.equal(g.Product[0].PRODUCT_AMOUNT, '1234.50'); assert.ok(!('CreditCard' in g), 'kart verisi gönderilmez');
  assert.equal(g.Customer.FIRST_NAME, 'Ali'); assert.equal(g.Customer.LAST_NAME, 'Veli');
});

test('baslat: hata ve https olmayan adres reddedilir', async () => {
  await assert.rejects(ESNEK.baslat({ fetch: sahteFetch([{ eslesir: () => true, yanit: () => ({ govde: { STATUS: 'FAILURE', RETURN_CODE: '101', RETURN_MESSAGE: 'Alan hatasi' } }) }]) }, A, { islemNo: 'X', tutar: 1, donus: 'https://s.test/odeme/sonuc?n=X', musteri: { tel: '05001112233' } }), /Alan hatasi/);
  await assert.rejects(ESNEK.baslat({ fetch: sahteFetch([{ eslesir: () => true, yanit: () => ({ govde: { STATUS: 'SUCCESS', RETURN_CODE: '0', URL_3DS: 'http://kotu.test/' } }) }]) }, A, { islemNo: 'X', tutar: 1, donus: 'https://s.test/odeme/sonuc?n=X', musteri: { tel: '05001112233' } }));
});

test('baslat: telefonu olmayan siparişte "-" gönderilmez, istek yapılmadan hata (yedek sağlayıcıya geçilir)', async () => {
  const f = sahteFetch([{ eslesir: () => true, yanit: () => ({ govde: { STATUS: 'SUCCESS', RETURN_CODE: '0', URL_3DS: 'https://pos.esnekpos.com/x' } }) }]);
  await assert.rejects(ESNEK.baslat({ fetch: f }, A, { islemNo: 'X', tutar: 1, donus: 'https://s.test/odeme/donus/esnekpos/X', musteri: { tel: '' } }), /telefon/);
  assert.equal(f.cagrilar.length, 0);
});

test('sonuc: ProcessQuery başarılı satış + tutar → ödendi', async () => {
  const f = qFetch(Q_OK());
  const r = await ESNEK.sonuc({ fetch: f }, A, { islemNo: '1051234TABC', tutar: 1234.5, govde: {} });
  assert.equal(r.durum, 'odendi'); assert.equal(r.ref, 'REF-789');
  assert.deepEqual(govdeJson(f.cagrilar[0].opts), { MERCHANT: 'TEST1234', MERCHANT_KEY: 'test-merchant-key-000', ORDER_REF_NUMBER: '1051234TABC' });
});

test('sonuc: tarayıcının "SUCCESS" + uydurma HASH dönüşü, sorgu başarısızsa ödendi olmaz', async () => {
  const sahteDonus = { STATUS: 'SUCCESS', RETURN_CODE: '0', ORDER_REF_NUMBER: '1051234TABC', HASH: 'uydurma', AMOUNT: '1234.50' };
  const r = await ESNEK.sonuc({ fetch: qFetch({ STATUS: 'FAILURE', RETURN_CODE: '99', RETURN_MESSAGE: 'Islem bulunamadi', TRANSACTIONS: null }) }, A, { islemNo: '1051234TABC', tutar: 1234.5, govde: sahteDonus });
  assert.equal(r.durum, 'bekle', 'sorguda bulunamadı: 3D henüz bitmemiş olabilir, red değil');
});

test('sonuc: yanlış tutar → kontrol; başka sipariş → red; başarılı satır yok → red; taksit → kontrol; iade edilmiş → kontrol', async () => {
  const s = (y, g = {}) => ESNEK.sonuc({ fetch: qFetch(y) }, A, { islemNo: '1051234TABC', tutar: 1234.5, govde: g });
  assert.equal((await s(Q_OK({ AMOUNT: '12.34' }))).durum, 'kontrol');
  assert.equal((await s(Q_OK({ ORDER_REF_NUMBER: 'BASKA' }))).durum, 'kontrol', 'K-17: sipariş no uyuşmazlığı kontrol');
  assert.equal((await s(Q_OK({ ORDER_REF_NUMBER: '1051234tabc' }))).durum, 'odendi', 'büyük/küçük harf duyarsız');
  assert.equal((await s(Q_OK({ STATUS: 'SUCCESS', TRANSACTIONS: [] }), { STATUS: 'FAILURE' })).durum, 'kontrol', 'tarayıcının FAILURE demesi tek başına red değil');
  assert.equal((await s(Q_OK({ TRANSACTIONS: [{ STATUS_ID: 4 }] }))).durum, 'red');
  assert.equal((await s(Q_OK({ INSTALLMENT: '3' }))).durum, 'kontrol');
  assert.equal((await s(Q_OK({ TRANSACTIONS: [{ STATUS_ID: 3 }, { STATUS_ID: 7 }] }))).durum, 'kontrol');
  assert.equal(sorguYorumla(Q_OK({ AMOUNT: '1.234,50' }), '1051234TABC', 1234.5).ok, true, 'virgüllü tutar');
});

test('sonuc: ağ hatası → kontrol', async () => {
  assert.equal((await ESNEK.sonuc({ fetch: async () => { throw new Error('x'); } }, A, { islemNo: '1', tutar: 1, govde: {} })).durum, 'kontrol');
});

test('iade ve iptal: OrderReturn; iptal tutar verilmezse sorgudaki tutar', async () => {
  const f = sahteFetch([
    { eslesir: (u) => u.endsWith('/api/services/OrderReturn'), yanit: () => ({ govde: { RETURN_CODE: '0', STATUS: 'SUCCESS', REFNO: 'R1' } }) },
    { eslesir: (u) => u.endsWith('/api/services/ProcessQuery'), yanit: () => ({ govde: Q_OK() }) },
  ]);
  assert.equal((await ESNEK.iade({ fetch: f }, A, { islemNo: '1051234TABC', tutar: 29.99 })).ok, true);
  assert.equal(govdeJson(f.cagrilar[0].opts).AMOUNT, '29.99');
  assert.equal((await ESNEK.iptal({ fetch: f }, A, { islemNo: '1051234TABC' })).ok, true);
  assert.equal(govdeJson(f.cagrilar[2].opts).AMOUNT, '1234.50');
});

test('iade: STATUS ORDER_CANCEL + RETURN_CODE 0 = iade talebi alındı (talep: true); ağ hatası belirsiz', async () => {
  const f = sahteFetch([{ eslesir: (u) => u.endsWith('/api/services/OrderReturn'), yanit: () => ({ govde: { RETURN_CODE: '0', STATUS: 'ORDER_CANCEL', RETURN_MESSAGE: 'Iade talebi alindi' } }) }]);
  const r = await ESNEK.iade({ fetch: f }, A, { islemNo: '1051234TABC', tutar: 10 });
  assert.equal(r.ok, true); assert.equal(r.talep, true);
  const b = await ESNEK.iade({ fetch: async () => { throw new Error('zaman aşımı'); } }, A, { islemNo: '1051234TABC', tutar: 10 });
  assert.equal(b.ok, false); assert.equal(b.belirsiz, true);
  assert.ok(ESNEK.panelNotu({ donus: 'x' }).some((n) => /komisyon müşteriye yansıtılmamalı/i.test(n)));
});

test('test(): kimlik hatası 102 reddedilir, "bulunamadı" kabul', async () => {
  assert.equal((await ESNEK.test({ fetch: qFetch({ STATUS: 'FAILURE', RETURN_CODE: '102', RETURN_MESSAGE: 'Authentication error' }) }, A)).ok, false);
  assert.equal((await ESNEK.test({ fetch: qFetch({ STATUS: 'FAILURE', RETURN_CODE: '99', RETURN_MESSAGE: 'Islem bulunamadi' }) }, A)).ok, true);
});
