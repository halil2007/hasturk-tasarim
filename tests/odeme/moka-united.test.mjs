// node --test tests/odeme/moka-united.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto'; // yalnız testte çapraz kontrol
import mk, { checkKey, donusHash } from '../../src/tohumexpress/odeme/moka-united.js';
import { ctxOlustur } from './_sahte.mjs';

const A = { test: true, bayi: '0000', kullanici: 'ornek-kullanici', sifre: 'ornek-sifre' };
const sha = (s) => createHash('sha256').update(s).digest('hex');

test('CheckKey = sha256(DealerCode+MK+Username+PD+Password)', async () => {
  assert.equal(await checkKey(A), sha('0000MKornek-kullaniciPDornek-sifre'));
});
test('hashValue = sha256(CodeForHash büyük harf + T/F)', async () => {
  assert.equal(await donusHash('a1b2-c3d4', 'T'), sha('A1B2-C3D4T'));
  assert.notEqual(await donusHash('a1b2-c3d4', 'T'), await donusHash('a1b2-c3d4', 'F'));
});

const detay = (o = {}) => ({ ResultCode: 'Success', Data: { PaymentDetail: { DealerPaymentId: 555, OtherTrxCode: 'S100', PaymentStatus: 2, TrxStatus: 1, Amount: 150.5, InstallmentNumber: 0, CardNumberFirstSix: '554960', CardNumberLastFour: '5523', ...o } } });
const KART = { ad: 'Test Kart', no: '5549 6000 0000 5523', ay: '1', yil: '30', cvv: '000' };

test('baslat: kart sunucudan Moka’ya, tek çekim (InstallmentNumber 1), TL', async () => {
  const { ctx, istekler } = ctxOlustur(() => ({ govde: { ResultCode: 'Success', Data: { Url: 'https://service.refmoka.com/PaymentDealerThreeDProcess?threeDTrxCode=X', CodeForHash: 'ABCD-1' } } }));
  const r = await mk.baslat(ctx, A, { islemNo: 'S100', tutar: 150.5, donus: 'https://ornek.com/odeme/sonuc', musteri: { ad: 'Ali Veli', ip: '1.2.3.4' }, kart: KART });
  assert.equal(r.tip, 'yonlendir'); assert.equal(r.sakla.codeForHash, 'ABCD-1');
  const g = istekler[0].govde.PaymentDealerRequest;
  assert.equal(g.InstallmentNumber, 1); assert.equal(g.Currency, 'TL'); assert.equal(g.Amount, 150.5); assert.equal(g.CardNumber, '5549600000005523'); assert.equal(g.ExpYear, '2030'); assert.equal(g.ExpMonth, '01');
  assert.equal(istekler[0].govde.PaymentDealerAuthentication.CheckKey, sha('0000MKornek-kullaniciPDornek-sifre'));
});
test('baslat: kart yoksa hata', async () => {
  const { ctx } = ctxOlustur(() => null);
  await assert.rejects(() => mk.baslat(ctx, A, { islemNo: 'S100', tutar: 1, donus: 'https://ornek.com/x' }), /kart/);
});

test('sonuc: sorgu başarılı + tutar + sipariş + doğru hash → odendi', async () => {
  const { ctx } = ctxOlustur(() => ({ govde: detay() }));
  const r = await mk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: { hashValue: sha('ABCD-1T'), OtherTrxCode: 'S100' }, sakla: { codeForHash: 'abcd-1' } });
  assert.equal(r.durum, 'odendi'); assert.equal(r.ref, '555'); assert.equal(r.dogrulama, 'sorgu+hash');
});
test('sonuc: sahte hash + başarısız sorgu → red', async () => {
  const { ctx } = ctxOlustur(() => ({ govde: detay({ PaymentStatus: 0, TrxStatus: 2 }) }));
  const r = await mk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: { hashValue: 'sahte', resultCode: '' }, sakla: { codeForHash: 'ABCD-1' } });
  assert.equal(r.durum, 'red');
});
test('sonuc: sahte "başarılı" tarayıcı verisi sorguyu geçemez (ödeme yok → odendi değil)', async () => {
  const { ctx } = ctxOlustur(() => ({ govde: { ResultCode: 'Success', Data: { PaymentDetail: null } } }));
  const r = await mk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: { hashValue: sha('ABCD-1T') }, sakla: { codeForHash: 'ABCD-1' } });
  assert.notEqual(r.durum, 'odendi');
});
test('sonuc: yanlış tutar → kontrol', async () => {
  const { ctx } = ctxOlustur(() => ({ govde: detay({ Amount: 1.5 }) }));
  assert.equal((await mk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: {} })).durum, 'kontrol');
});
test('sonuc: başka islemNo dönerse ödendi sayılmaz', async () => {
  const { ctx } = ctxOlustur(() => ({ govde: detay({ OtherTrxCode: 'BASKA' }) }));
  assert.notEqual((await mk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: {} })).durum, 'odendi');
});

test('iptal DoVoid, iade DoCreateRefundRequest (kısmi tutar)', async () => {
  const { ctx, istekler } = ctxOlustur((k) => ({ govde: k.url.endsWith('DoVoid') ? { ResultCode: 'Success', Data: { IsSuccessful: true } } : { ResultCode: 'Success', Data: { IsSuccessful: true, RefundRequestId: 42 } } }));
  assert.equal((await mk.iptal(ctx, A, { islemNo: 'S100' })).ok, true);
  const r = await mk.iade(ctx, A, { islemNo: 'S100', tutar: 20 });
  assert.equal(r.ok, true); assert.equal(r.onay, '42'); assert.equal(istekler[1].govde.PaymentDealerRequest.Amount, 20);
});
test('test(): kimlik hatası', async () => {
  const { ctx } = ctxOlustur(() => ({ govde: { ResultCode: 'PaymentDealer.CheckPaymentDealerAuthentication.InvalidAccount', Data: null } }));
  assert.equal((await mk.test(ctx, A)).ok, false);
});
