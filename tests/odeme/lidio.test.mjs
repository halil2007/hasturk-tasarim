// node --test tests/odeme/lidio.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto'; // yalnız testte: PHP base64_encode(hash('sha256', govde.sifre, true)) karşılığı
import ld, { bildirimImzasi } from '../../src/tohumexpress/odeme/lidio.js';
import { ctxOlustur } from './_sahte.mjs';

const A = { test: true, isyeri_kodu: 'ORNEK', api_key: 'MxS2S ornek-anahtar', api_sifre: 'ornek-sifre' };

test('bildirim imzası = base64(sha256(hamGövde + API şifresi))', async () => {
  const govde = '{"processInfo":{"orderId":"S100"},"paymentResult":"Success"}';
  assert.equal(await bildirimImzasi(govde, 'ornek-sifre'), createHash('sha256').update(govde + 'ornek-sifre').digest('base64'));
});

const durum = (o = {}, p = {}) => ({ result: 'Success', paymentResult: 'Success', processInfo: { orderId: 'S100', totalAmountRequested: 150.5, totalAmountProcessed: 150.5, ...o },
  paymentList: [{ orderId: 'S100', systemTransId: 'ST1', currency: 'TRY', installmentCount: 1, fraudControlInfo: { fraudControlResult: 'RiskNotDetected', isAutoCancelled: false }, instrumentDetail: { card: { maskedCardNumber: '5890****0004' } }, ...p }] });

test('baslat: MxS2S başlığı, tek çekim (useInstallment: false açıkça), NewCard + 3D zorunlu', async () => {
  const { ctx, istekler } = ctxOlustur(() => ({ govde: { result: 'Success', redirectURL: 'https://test.lidio.com/hosted/x', systemTransId: 'ST1' } }));
  const r = await ld.baslat(ctx, A, { islemNo: 'S100', tutar: 150.5, donus: 'https://ornek.com/odeme/sonuc', bildirim: 'https://ornek.com/odeme/bildirim/lidio', musteri: { ad: 'Ali Veli', eposta: 'a@ornek.com', tel: '05320000000' } });
  assert.equal(r.tip, 'yonlendir'); assert.equal(r.sakla.systemTransId, 'ST1');
  const i = istekler[0];
  assert.equal(i.url, 'https://test.lidio.com/api/StartHostedPaymentProcess');
  assert.equal(i.basliklar.Authorization, 'MxS2S ornek-anahtar'); assert.equal(i.basliklar.MerchantCode, 'ORNEK');
  assert.equal(i.govde.paymentInstrumentInfo.card.useInstallment, false);
  assert.equal(i.govde.paymentInstrumentInfo.card.newCard.threeDSecureMode, 'Mandatory');
  assert.equal(i.govde.totalAmount, 150.5); assert.equal(i.govde.customerInfo.phone, '5320000000');
});

test('sonuc: sorgu başarılı → odendi; tarayıcının Result=Success’i tek başına yetmez', async () => {
  let { ctx } = ctxOlustur(() => ({ govde: durum() }));
  assert.equal((await ld.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, sorgu: new URLSearchParams('OrderId=S100&Result=Success') })).durum, 'odendi');
  ({ ctx } = ctxOlustur(() => ({ govde: { result: 'TransactionNotFound' } })));
  assert.notEqual((await ld.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, sorgu: new URLSearchParams('OrderId=S100&Result=Success') })).durum, 'odendi');
});
test('sonuc: yanlış tutar → kontrol; başka sipariş → odendi değil; risk → red; fraud sürüyor → bekle', async () => {
  let { ctx } = ctxOlustur(() => ({ govde: durum({ totalAmountRequested: 10 }) }));
  assert.equal((await ld.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5 })).durum, 'kontrol');
  ({ ctx } = ctxOlustur(() => ({ govde: durum({ orderId: 'BASKA' }, { orderId: 'BASKA' }) })));
  assert.notEqual((await ld.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5 })).durum, 'odendi');
  ({ ctx } = ctxOlustur(() => ({ govde: durum({}, { fraudControlInfo: { fraudControlResult: 'RiskDetected' } }) })));
  assert.equal((await ld.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5 })).durum, 'red');
  ({ ctx } = ctxOlustur(() => ({ govde: durum({}, { fraudControlInfo: { fraudControlResult: 'InProcess' } }) })));
  assert.equal((await ld.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5 })).durum, 'bekle');
});

test('bildirim: sahte imza reddedilir; doğru imza sorguyla doğrulanır', async () => {
  const { ctx } = ctxOlustur(() => ({ govde: durum() }));
  const ham = JSON.stringify({ processInfo: { orderId: 'S100' }, paymentResult: 'Success' });
  assert.equal((await ld.bildirim(ctx, A, ham, { ParametersHash: 'sahte' })).gecerli, false);
  assert.equal((await ld.bildirim(ctx, A, ham, {})).gecerli, false);
  const r = await ld.bildirim(ctx, A, ham, new Headers({ ParametersHash: await bildirimImzasi(ham, A.api_sifre) }));
  assert.equal(r.gecerli, true); assert.equal(r.durum, 'odendi'); assert.equal(r.islemNo, 'S100');
  assert.equal(ld.bildirimTutarUyar(r, 150.5), true); assert.equal(ld.bildirimTutarUyar(r, 1), false);
  // gövde değiştirilirse imza tutmaz
  assert.equal((await ld.bildirim(ctx, A, ham.replace('S100', 'S101'), { ParametersHash: await bildirimImzasi(ham, A.api_sifre) })).gecerli, false);
});

test('iade: /Refund gövdesi; iptal tutar yoksa sorgudaki tutarla tam iade', async () => {
  const { ctx, istekler } = ctxOlustur((i) => (i.url.endsWith('/Refund') ? { govde: { result: 'Success' } } : { govde: durum() }));
  assert.equal((await ld.iade(ctx, A, { islemNo: 'S100', tutar: 20 })).ok, true);
  assert.deepEqual(istekler[0].govde, { orderId: 'S100', totalAmount: 20, currency: 'TRY' });
  assert.equal((await ld.iptal(ctx, A, { islemNo: 'S100' })).ok, true);
  assert.equal(istekler[2].url, 'https://test.lidio.com/api/Refund'); assert.equal(istekler[2].govde.totalAmount, 150.5);
  const { ctx: c2 } = ctxOlustur(() => ({ govde: { result: 'RefundAmountExceeded', resultMessage: 'Tutar fazla' } }));
  const r = await ld.iade(c2, A, { islemNo: 'S100', tutar: 999 }); assert.equal(r.ok, false); assert.equal(r.mesaj, 'Tutar fazla');
});
test('test(): InvalidCredential', async () => {
  const { ctx } = ctxOlustur(() => ({ govde: { result: 'InvalidCredential' } }));
  const r = await ld.test(ctx, A); assert.equal(r.ok, false); assert.match(r.mesaj, /IP/);
});
