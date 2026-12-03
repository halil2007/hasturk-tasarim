// node --test tests/odeme/qnbpay.test.mjs
// QNB Pay, Sipay ile aynı ccpayment API'si (ortak kod _ccpayment.js); burada QNB Pay'e özgü seçimler sınanır: adresler, v1 hash, form akışı.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createCipheriv } from 'node:crypto';
import qp from '../../src/tohumexpress/odeme/qnbpay.js';
import { hashKeyCoz } from '../../src/tohumexpress/odeme/sipay.js';
import { ctxOlustur } from './_sahte.mjs';

const A = { test: true, merchant_key: '$2y$10$ORNEKQNB', app_id: 'ornek-app', app_secret: 'ornek-secret' };

// Ankapix QnbPayPos::generateHashKey ile aynı v1 (PHP openssl_encrypt aes-256-cbc)
const ankapixV1 = (parcalar, secret, iv, tuz) => {
  const anahtar = createHash('sha256').update(createHash('sha1').update(secret).digest('hex') + tuz).digest('hex').slice(0, 32);
  const c = createCipheriv('aes-256-cbc', anahtar, iv); return `${iv}:${tuz}:${c.update(parcalar.join('|'), 'utf8', 'base64') + c.final('base64')}`.replace(/\//g, '__');
};

test('kayıt: ayrı kod ve KV, form akışı, kart alanı', () => {
  assert.equal(qp.kod, 'qnbpay'); assert.equal(qp.kv, 'odeme:saglayici:qnbpay'); assert.equal(qp.akis, 'form'); assert.equal(qp.kartAlani, true);
  assert.equal(qp.tur, 'odeme-kurulusu');
});

test('baslat: paySmart3D formu, tek çekim, v1 ödeme hash’i (total|installments|currency|merchant_key|invoice_id), kart sunucuya gelmez', async () => {
  const { ctx, istekler } = ctxOlustur(() => ({ govde: {} }));
  const r = await qp.baslat(ctx, A, { islemNo: 'Q100', tutar: 99.9, taksit: 6, donus: 'https://ornek.com/odeme/sonuc', musteri: { ad: 'Ayşe Yılmaz' }, kart: { no: '4155650000000000' } });
  assert.equal(istekler.length, 0); // sunucudan istek yok
  assert.equal(r.tip, 'form'); assert.equal(r.gateway, 'https://test.qnbpay.com.tr/ccpayment/api/paySmart3D');
  assert.deepEqual(r.kartAlanlari, { ad: 'cc_holder_name', no: 'cc_no', ay: 'expiry_month', yil: 'expiry_year', cvv: 'cvv' });
  assert.equal(r.inputs.cc_no, undefined);
  assert.equal(r.inputs.total, '99.90'); assert.equal(r.inputs.installments_number, '1'); assert.equal(r.inputs.currency_code, 'TRY');
  assert.deepEqual(await hashKeyCoz(r.inputs.hash_key, A.app_secret), ['99.90', '1', 'TRY', A.merchant_key, 'Q100']);
  assert.equal(r.inputs.cancel_url, 'https://ornek.com/odeme/sonuc?d=f');
});
test('v1 çözücü Ankapix’in ürettiği hash’i çözer', async () => {
  const h = ankapixV1(['99.90', '1', 'TRY', A.merchant_key, 'Q100'], A.app_secret, '0123456789abcdef', 'a1b2');
  assert.deepEqual(await hashKeyCoz(h, A.app_secret), ['99.90', '1', 'TRY', A.merchant_key, 'Q100']);
});

const isleyici = (durum) => (k) => {
  if (k.url.endsWith('/api/token')) return { govde: { status_code: 100, data: { token: 'TKN' } } };
  if (k.url.endsWith('/api/checkstatus')) return { govde: { status_code: 100, transaction_status: 'Completed', invoice_id: 'Q100', transaction_amount: '99.90', order_id: 'O1', ...durum } };
};
test('sonuc: QNB Pay adresine checkstatus, v1 hash; tutar ve fatura no kontrolü', async () => {
  let { ctx, istekler } = ctxOlustur(isleyici());
  const r = await qp.sonuc(ctx, A, { islemNo: 'Q100', tutar: 99.9, govde: { payment_status: '1', invoice_id: 'Q100' } });
  assert.equal(r.durum, 'odendi');
  assert.equal(istekler[1].url, 'https://test.qnbpay.com.tr/ccpayment/api/checkstatus'); assert.equal(istekler[1].basliklar.Authorization, 'Bearer TKN');
  assert.deepEqual(await hashKeyCoz(istekler[1].govde.hash_key, A.app_secret), ['Q100', A.merchant_key]);
  ({ ctx } = ctxOlustur(isleyici({ transaction_amount: '9.99' })));
  assert.equal((await qp.sonuc(ctx, A, { islemNo: 'Q100', tutar: 99.9, govde: {} })).durum, 'kontrol');
  ({ ctx } = ctxOlustur(isleyici({ invoice_id: 'Q999' })));
  assert.notEqual((await qp.sonuc(ctx, A, { islemNo: 'Q100', tutar: 99.9, govde: { payment_status: '1', invoice_id: 'Q100' } })).durum, 'odendi');
  // tarayıcı payment_status=1 dese de sorgu başarısızsa ödendi değil
  ({ ctx } = ctxOlustur(isleyici({ transaction_status: 'Failed' })));
  assert.notEqual((await qp.sonuc(ctx, A, { islemNo: 'Q100', tutar: 99.9, govde: { payment_status: '1' } })).durum, 'odendi');
});
test('canlı adres', async () => {
  const { ctx, istekler } = ctxOlustur(() => ({ govde: { status_code: 100, data: { token: 'T' } } }));
  assert.equal((await qp.test(ctx, { ...A, test: false })).ok, true);
  assert.equal(istekler[0].url, 'https://portal.qnbpay.com.tr/ccpayment/api/token');
});
