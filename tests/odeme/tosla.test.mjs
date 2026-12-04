// node --test tests/odeme/tosla.test.mjs
// Kimlik bilgileri: Tosla'nın herkese açık test hesabı (geliştirici merkezinde yayımlanan; gerçek üye işyeri değil).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import ts, { istekImzasi, donusImzasiDogru, zamanDamgasi } from '../../src/tohumexpress/odeme/tosla.js';
import { ctxOlustur } from './_sahte.mjs';

const A = { test: true, client_id: '1000000494', api_kullanici: 'POS_ENT_Test_001', api_sifre: 'POS_ENT_Test_001!*!*' };

// Tosla test ortamından alınmış gerçek 3D dönüşü (Voxyfy/anadolupay RemainingDriversTest, 2026-08-09)
const GERCEK = { ClientId: '1000000494', OrderId: 'TEST-XMIGIWCM42', MdStatus: '1', ThreeDSessionId: 'PBD27BF79FCC74434AA09E42D548770D056FC34022525435C8A726520E8549468',
  BankResponseCode: '00', BankResponseMessage: '', RequestStatus: '1', HashParameters: 'ClientId,ApiUser,OrderId,MdStatus,BankResponseCode,BankResponseMessage,RequestStatus',
  Hash: 'k/59H7yIOeZXMm/SxuA1+81g0lrWqPdE9lXZ2Z6kR+clnCYAey8iUBxJ2UsQD+dBsiuRGl0N+39FUfB5m07tNg==' };

test('istek imzası: örnek vektör (anadolupay HashTest)', async () => {
  assert.equal(await istekImzasi('SECRETKEY', 'MERCHANT1', 'apiuser', 'FIXEDRND', '20260101120000'),
    'WO6HVmpwKCHou7wxbWYHvYJvKlRMYUVeOszWDyaPyZx9gYukW/97FPiVXUgh3sBbds3eRqaDKGIYEPNjkwQcaQ==');
});
test('dönüş imzası: gerçek test dönüşü doğrulanır (gizli anahtar başta, ApiUser ayardan)', async () => {
  assert.equal(await donusImzasiDogru(A, GERCEK), true);
  assert.equal(await donusImzasiDogru(A, new URLSearchParams(GERCEK)), true);
  assert.equal(await donusImzasiDogru(A, { ...GERCEK, MdStatus: '0' }), false);
  assert.equal(await donusImzasiDogru(A, { ...GERCEK, Hash: 'sahte' }), false);
  assert.equal(await donusImzasiDogru({ ...A, api_sifre: 'baska' }, GERCEK), false);
  // OrderId imzanın dışında bırakılırsa kabul edilmez
  const h = createHash('sha512').update(A.api_sifre + '00').digest('base64');
  assert.equal(await donusImzasiDogru(A, { OrderId: 'X', BankResponseCode: '00', HashParameters: 'BankResponseCode', Hash: h }), false);
});
test('zaman damgası Türkiye saatiyle (UTC+3)', () => {
  assert.equal(zamanDamgasi(Date.UTC(2026, 0, 1, 9, 0, 0)), '20260101120000');
});

test('baslat: kuruş, 949, tek çekim (0), imzalı gövde, ortak ödeme sayfasına yönlendirme', async () => {
  const { ctx, istekler } = ctxOlustur(() => ({ govde: { ThreeDSessionId: 'SESS1', Code: 0 } }));
  const r = await ts.baslat(ctx, A, { islemNo: 'S100', tutar: 150.5, donus: 'https://ornek.com/odeme/sonuc', musteri: {} });
  assert.deepEqual(r, { tip: 'yonlendir', url: 'https://prepentegrasyon.tosla.com/api/Payment/threeDSecure/SESS1' });
  const g = istekler[0].govde;
  assert.equal(istekler[0].url, 'https://prepentegrasyon.tosla.com/api/Payment/threeDPayment');
  assert.equal(g.amount, 15050); assert.equal(g.currency, 949); assert.equal(g.installmentCount, 0); assert.equal(g.orderId, 'S100');
  assert.equal(g.hash, createHash('sha512').update(A.api_sifre + A.client_id + A.api_kullanici + g.rnd + g.timeSpan).digest('base64'));
  // taksitAcik değilken müşteri taksit istese de tek çekim
  const { ctx: c2, istekler: i2 } = ctxOlustur(() => ({ govde: { ThreeDSessionId: 'S' } }));
  await ts.baslat(c2, A, { islemNo: 'S1', tutar: 1, donus: 'x', taksit: 3 }); assert.equal(i2[0].govde.installmentCount, 0);
});

const donus = async (islemNo = 'S100', ek = {}) => {
  const p = { OrderId: islemNo, MdStatus: '1', BankResponseCode: '00', BankResponseMessage: '', RequestStatus: '1', HashParameters: 'ClientId,ApiUser,OrderId,MdStatus,BankResponseCode,BankResponseMessage,RequestStatus', ...ek };
  const deger = A.client_id + A.api_kullanici + p.OrderId + p.MdStatus + p.BankResponseCode + p.BankResponseMessage + p.RequestStatus;
  return { ...p, Hash: createHash('sha512').update(A.api_sifre + deger).digest('base64') };
};
const sorguYanit = (o = {}) => () => ({ govde: { OrderId: 'S100', OrderStatus: 1, Amount: 15050, TransactionId: 'TX1', ...o } });

test('sonuc: imzalı 00 + sorgu (durum 1, tutar kuruş eşit) → odendi', async () => {
  const { ctx, istekler } = ctxOlustur(sorguYanit());
  const r = await ts.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: await donus() });
  assert.equal(r.durum, 'odendi'); assert.equal(r.ref, 'TX1');
  assert.match(istekler[0].url, /\/inquiry$/); assert.equal(istekler[0].govde.orderId, 'S100');
});
// K-17: imzası tutmayan dönüş yok sayılır, karar sorguda (ödenmemiş → red, ödenmiş → odendi 'sorgu'); başka siparişin imzalı dönüşü kontrol
test('sonuc: sahte imzalı dönüş yok sayılır; sorgu ödenmemiş → red, sorgu ödenmiş → odendi (dogrulama: sorgu)', async () => {
  const g = await donus(); g.Hash = 'AAAA' + g.Hash.slice(4);
  let { ctx, istekler } = ctxOlustur(sorguYanit({ OrderStatus: 0 }));
  assert.equal((await ts.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: g })).durum, 'red'); assert.equal(istekler.length, 1);
  ({ ctx } = ctxOlustur(sorguYanit()));
  const r = await ts.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: g }); assert.equal(r.durum, 'odendi'); assert.equal(r.dogrulama, 'sorgu');
});
test('sonuc: başka siparişin geçerli imzalı dönüşü → kontrol (red değil)', async () => {
  const { ctx } = ctxOlustur(sorguYanit({ OrderId: 'S999' }));
  assert.equal((await ts.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: await donus('S999') })).durum, 'kontrol');
});
test('sonuc: sorgu taksiti (InstallmentCount) taşınır; iptal/iade Code 0 da başarı; ağ hatası belirsiz', async () => {
  let { ctx } = ctxOlustur(sorguYanit({ InstallmentCount: 3 }));
  assert.equal((await ts.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: await donus() })).taksit, 3);
  ({ ctx } = ctxOlustur(() => ({ govde: { Code: 0, TransactionId: 'R2' } })));
  assert.equal((await ts.iptal(ctx, A, { islemNo: 'S100' })).ok, true); assert.equal((await ts.iade(ctx, A, { islemNo: 'S100', tutar: 1 })).ok, true);
  const b = await ts.iade({ fetch: async () => { throw new Error('ağ'); } }, A, { islemNo: 'S100', tutar: 1 }); assert.equal(b.ok, false); assert.equal(b.belirsiz, true);
});
test('sonuc: yanlış tutar → kontrol; sorguda başka sipariş → kontrol; tutar yok → kontrol', async () => {
  let { ctx } = ctxOlustur(sorguYanit({ Amount: 100 }));
  assert.equal((await ts.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: await donus() })).durum, 'kontrol');
  ({ ctx } = ctxOlustur(sorguYanit({ OrderId: 'BASKA' })));
  assert.equal((await ts.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: await donus() })).durum, 'kontrol');
  ({ ctx } = ctxOlustur(sorguYanit({ Amount: undefined })));
  assert.equal((await ts.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: await donus() })).durum, 'kontrol');
});
test('sonuc: banka reddi; imzasız dönüşte sorgu belirleyici; sorgu çökerse imzalı 00 → kontrol', async () => {
  let { ctx } = ctxOlustur(sorguYanit());
  assert.equal((await ts.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: await donus('S100', { BankResponseCode: '05', MdStatus: '0' }) })).durum, 'red');
  ({ ctx } = ctxOlustur(sorguYanit({ OrderStatus: 0 })));
  assert.equal((await ts.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: { OrderId: 'S100', BankResponseCode: '00' } })).durum, 'red');
  ({ ctx } = ctxOlustur(() => ({ durum: 502, govde: 'Bad Gateway' })));
  assert.equal((await ts.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: await donus() })).durum, 'kontrol');
});

test('iptal (void) ve iade (refund, kuruş)', async () => {
  const { ctx, istekler } = ctxOlustur(() => ({ govde: { BankResponseCode: '00', TransactionId: 'R1' } }));
  assert.equal((await ts.iptal(ctx, A, { islemNo: 'S100' })).ok, true);
  assert.equal((await ts.iade(ctx, A, { islemNo: 'S100', tutar: 49.9 })).ok, true);
  assert.match(istekler[0].url, /\/void$/); assert.match(istekler[1].url, /\/refund$/); assert.equal(istekler[1].govde.amount, 4990);
});
test('test(): 998 hatası açıklanır', async () => {
  const { ctx } = ctxOlustur(() => ({ govde: { Code: 998, Message: 'Validasyon Hatası' } }));
  const r = await ts.test(ctx, A); assert.equal(r.ok, false); assert.match(r.mesaj, /saat/);
});
