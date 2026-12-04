// node --test tests/odeme/paynkolay.test.mjs
// Dokümanda örnek imza vektörü bulunamadı: formül bağımsız node:crypto hesabıyla karşılaştırılır. Kimlik bilgileri sahte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import pk, { imza, donusImzasiDogru, rndUret, DONUS_ALANLARI } from '../../src/tohumexpress/odeme/paynkolay.js';
import { ctxOlustur } from './_sahte.mjs';

const A = { test: true, sx: 'SX-SATIS', secret: 'gizli-anahtar', list_sx: 'SX-LISTE', iptal_sx: 'SX-IPTAL' };
const ref = (s) => createHash('sha512').update(s).digest('base64');
const KART = { ad: 'Ali Veli', no: '4155 6500 0000 0000', ay: '1', yil: '30', cvv: '000' };

test('imza = base64(SHA512(alanlar | ile)); istek sırası ve boş customerKey', async () => {
  assert.equal(await imza(['SX', 'S100', '150.50', 'https://o/s', 'https://o/s', '03-12-2026 10:00:00', '', 'K']),
    ref('SX|S100|150.50|https://o/s|https://o/s|03-12-2026 10:00:00||K'));
});
test('rnd biçimi gg-aa-yyyy SS:dd:ss, Türkiye saati', () => { assert.equal(rndUret(Date.UTC(2026, 11, 3, 21, 5, 9)), '04-12-2026 00:05:09'); });

test('baslat: multipart gövde, tek çekim, "150.50", 949, imza; BANK_REQUEST_MESSAGE html olarak döner', async () => {
  const { ctx, istekler } = ctxOlustur(() => ({ govde: { BANK_REQUEST_MESSAGE: '<form id="f"></form>' } }));
  const r = await pk.baslat(ctx, A, { islemNo: 'S100', tutar: 150.5, donus: 'https://ornek.com/odeme/sonuc', taksit: 3, kart: KART, musteri: { ip: '1.2.3.4' } });
  assert.deepEqual(r, { tip: 'html', html: '<form id="f"></form>' });
  const g = istekler[0].govde;
  assert.equal(istekler[0].url, 'https://paynkolaytest.nkolayislem.com.tr/Vpos/v1/Payment');
  assert.equal(g.amount, '150.50'); assert.equal(g.installmentNo, '1'); assert.equal(g.currencyNumber, '949'); assert.equal(g.use3D, 'true');
  assert.equal(g.month, '01'); assert.equal(g.year, '2030'); assert.equal(g.cardNumber, '4155650000000000');
  assert.equal(g.hashDatav2, ref(['SX-SATIS', 'S100', '150.50', g.successUrl, g.failUrl, g.rnd, '', 'gizli-anahtar'].join('|')));
  await assert.rejects(pk.baslat(ctx, A, { islemNo: 'S1', tutar: 1, donus: 'x' }), /kart/);
});

const donus = (o = {}) => {
  const p = { MERCHANT_NO: '400', REFERENCE_CODE: 'REF1', AUTH_CODE: '123456', RESPONSE_CODE: '2', USE_3D: 'true', RND: '03-12-2026 10:00:05', INSTALLMENT: '1', AUTHORIZATION_AMOUNT: '150.50', CURRENCY_CODE: '949', CLIENT_REFERENCE_CODE: 'S100', ...o };
  return { ...p, hashDataV2: ref([...DONUS_ALANLARI.map((k) => p[k]), A.secret].join('|')) };
};
// PaymentList yanıtı TRANSACTION_LIST altında; satırlarda STATUS yok (omnipay-paynkolay fikstürü). CompletePayment: RESPONSE_CODE 2 + AUTH_CODE.
const liste = (satir = {}, tamam = { RESPONSE_CODE: 2, AUTH_CODE: '123456', REFERENCE_CODE: 'REF1', CLIENT_REFERENCE_CODE: 'S100' }) => (k) => (/\/v1\/CompletePayment$/.test(k.url) ? { govde: tamam }
  : { govde: { RESPONSE_CODE: 2, TRANSACTION_LIST: [{ CLIENT_REFERENCE_CODE: 'S100', REFERENCE_CODE: 'REF1', AUTH_CODE: '123456', AUTHORIZATION_AMOUNT: '150.50', ...satir }] } });

test('dönüş imzası: doğru kabul, değiştirilmiş alan ve sahte imza ret', async () => {
  assert.equal(await donusImzasiDogru(A, donus()), true);
  assert.equal(await donusImzasiDogru(A, new URLSearchParams(donus())), true);
  assert.equal(await donusImzasiDogru(A, { ...donus(), AUTHORIZATION_AMOUNT: '1.00' }), false);
  assert.equal(await donusImzasiDogru(A, { ...donus(), hashDataV2: 'sahte' }), false);
});

test('sonuc: imza + kod 2 + onay + tutar + liste eşleşmesi → odendi', async () => {
  const { ctx, istekler } = ctxOlustur(liste());
  const r = await pk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: donus() });
  assert.equal(r.durum, 'odendi'); assert.equal(r.ref, 'REF1'); assert.equal(r.onay, '123456');
  assert.match(istekler[0].url, /\/Vpos\/v1\/CompletePayment$/); assert.deepEqual(istekler[0].govde, { sx: 'SX-SATIS', referenceCode: 'REF1' }, 'AUTO_COMPLETE yok → CompletePayment');
  const g = istekler[1].govde; assert.match(istekler[1].url, /\/Vpos\/Payment\/PaymentList$/);
  assert.equal(g.sx, 'SX-LISTE'); assert.equal(g.clientRefCode, 'S100'); assert.equal(g.hashDatav2, ref(['SX-LISTE', g.startDate, g.endDate, 'S100', A.secret].join('|')));
});
// K-17: sahte imzalı dönüş yok sayılır; karar listeyle. Kayıt varsa kontrol (CompletePayment çağrılmaz), kayıt yoksa bekle (3D bitmemiş olabilir).
test('sonuc: sahte imza → ödendi değil; sorguda kayıt varsa kontrol, yoksa bekle; CompletePayment çağrılmaz', async () => {
  const sahte = { ...donus(), hashDataV2: 'x' + donus().hashDataV2.slice(1) };
  let { ctx, istekler } = ctxOlustur(liste());
  assert.equal((await pk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: sahte })).durum, 'kontrol');
  assert.ok(!istekler.some((i) => /CompletePayment/.test(i.url)));
  ({ ctx } = ctxOlustur(() => ({ govde: { RESPONSE_CODE: 2, TRANSACTION_LIST: [] } })));
  assert.equal((await pk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: sahte })).durum, 'bekle');
});
test('sonuc: yanlış tutar → kontrol', async () => {
  const { ctx } = ctxOlustur(liste());
  assert.equal((await pk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: donus({ AUTHORIZATION_AMOUNT: '1.50' }) })).durum, 'kontrol');
});
test('sonuc: başka siparişin geçerli dönüşü → odendi değil', async () => {
  // CLIENT_REFERENCE_CODE başka sipariş → kontrol (K-17: uyuşmazlık red değil)
  let { ctx } = ctxOlustur(liste());
  assert.equal((await pk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: donus({ CLIENT_REFERENCE_CODE: 'S999' }) })).durum, 'kontrol');
  // CLIENT_REFERENCE_CODE silinmiş (imzalı değil), ama REFERENCE_CODE başka siparişin → listede bu siparişin referansı değil → kontrol
  const g = donus({ REFERENCE_CODE: 'REF-BASKA' }); delete g.CLIENT_REFERENCE_CODE;
  ({ ctx } = ctxOlustur(liste()));
  assert.equal((await pk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: g })).durum, 'kontrol');
  ({ ctx } = ctxOlustur(() => ({ govde: { responseCode: 2, LIST: [] } })));
  assert.equal((await pk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: donus() })).durum, 'kontrol');
});
test('sonuc: banka reddi, boş onay kodu, sorgu çökmesi', async () => {
  let { ctx } = ctxOlustur(liste());
  assert.equal((await pk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: donus({ RESPONSE_CODE: '3', AUTH_CODE: '', RESPONSE_DATA: 'Yetersiz bakiye' }) })).durum, 'red');
  assert.equal((await pk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: donus({ AUTH_CODE: '00' }) })).durum, 'red');
  ({ ctx } = ctxOlustur(() => ({ durum: 500, govde: 'hata' })));
  assert.equal((await pk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: donus() })).durum, 'kontrol');
  ({ ctx } = ctxOlustur(liste({ STATUS: 'FAIL' })));
  assert.equal((await pk.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: donus() })).durum, 'kontrol');
});

test('iptal/iade: CancelRefundPayment imzası, iptal SX, referans ve tarih listeden', async () => {
  const { ctx, istekler } = ctxOlustur((i) => (i.url.endsWith('PaymentList') ? liste({ TRANSACTION_DATE: '2026-12-01T10:00:00', AMOUNT: '150.50' })(i) : { govde: { responseCode: 2 } }));
  const r = await pk.iade(ctx, A, { islemNo: 'S100', tutar: 50 });
  assert.equal(r.ok, true);
  const g = istekler[1].govde;
  assert.equal(istekler[1].url, 'https://paynkolaytest.nkolayislem.com.tr/Vpos/v1/CancelRefundPayment');
  assert.deepEqual([g.sx, g.referenceCode, g.type, g.amount, g.trxDate], ['SX-IPTAL', 'REF1', 'refund', '50.00', '2026.12.01']);
  assert.equal(g.hashDatav2, ref(['SX-IPTAL', 'REF1', 'refund', '50.00', '2026.12.01', A.secret].join('|')));
  const r2 = await pk.iptal(ctx, A, { islemNo: 'S100' });
  assert.equal(r2.ok, true); assert.equal(istekler[3].govde.type, 'cancel'); assert.equal(istekler[3].govde.amount, '150.50');
  const { ctx: c2 } = ctxOlustur(() => ({ govde: { responseCode: 3, responseData: 'Gün sonu alınmış' } }));
  const r3 = await pk.iptal(c2, A, { islemNo: 'S100', tutar: 10, ref: 'REF1', tarih: '2026.12.03' });
  assert.equal(r3.ok, false); assert.equal(r3.mesaj, 'Gün sonu alınmış');
});
