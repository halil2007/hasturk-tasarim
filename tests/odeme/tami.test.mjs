// Tami: PG-Auth-Token, JWS (HS512) securityHash ve 3D geri çağrı hashedData vektörleri; sahte imza ve yanlış tutar reddi.
// Beklenen değerler Node'un crypto modülüyle, kaynak koddaki formüle göre bağımsız hesaplanır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, createHash } from 'node:crypto';
import TAMI, { yetkiBasligi, guvenlikOzeti, geriCagriImzasi, b64url } from '../../src/tohumexpress/odeme/tami.js';
import { sahteFetch, govdeJson, baslik, sorgu, sozlesme } from './sahte-ag.mjs';

const K = Buffer.from('test-imza-anahtari-0123456789abcdef0123456789abcdef').toString('base64url');
const A = { aktif: true, test: true, merchant_id: '77001234', terminal_id: '84001234', secret_key: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', kid: 'kid-test-1', k: K };
const nodeB64url = (b) => Buffer.from(b).toString('base64url');

test('sözleşme', () => sozlesme(assert, TAMI, 'tami'));

test('PG-Auth-Token: merchantId:terminalId:base64(sha256(mid+tid+secret))', async () => {
  const bek = A.merchant_id + ':' + A.terminal_id + ':' + createHash('sha256').update(A.merchant_id + A.terminal_id + A.secret_key).digest('base64');
  assert.equal(await yetkiBasligi(A), bek);
});

test('securityHash: JWS HS512, anahtar base64url çözülmüş K', async () => {
  const govde = JSON.stringify({ orderId: '1051234TABC' });
  const bas = nodeB64url(JSON.stringify({ alg: 'HS512', typ: 'JWT', kid: A.kid })), yuk = nodeB64url(govde);
  const imza = createHmac('sha512', Buffer.from(K, 'base64url')).update(bas + '.' + yuk).digest('base64url');
  assert.equal(await guvenlikOzeti(A, govde), bas + '.' + yuk + '.' + imza);
  assert.equal(b64url('a?b'), nodeB64url('a?b'));
});

test('3D geri çağrı hashedData: hashParams sırası, success normalize; sahte imza tutmaz', async () => {
  const g = { cardOrganization: 'VISA', cardBrand: 'BONUS', cardType: 'CREDIT', maskedNumber: '482491******7014', installmentCount: '1', currencyCode: 'TRY', txnAmount: '1234.5', orderId: '1051234TABC', systemTime: '2026-01-01T10:00:00.000', success: '1' };
  const bek = createHmac('sha256', A.secret_key).update('VISABONUSCREDIT482491******70141TRY1234.51051234TABC2026-01-01T10:00:00.000true').digest('base64');
  assert.equal(await geriCagriImzasi(A.secret_key, g), bek);
  const ozel = { ...g, hashParams: 'orderId+success' };
  assert.equal(await geriCagriImzasi(A.secret_key, ozel), createHmac('sha256', A.secret_key).update('1051234TABCtrue').digest('base64'));
  assert.notEqual(await geriCagriImzasi('baska-anahtar', g), bek);
});

const SORGU_OK = (ek = {}) => ({ success: true, orderId: '1051234TABC', amount: 1234.5, currency: 'TRY', installmentCount: 1, orderStatus: 'AUTH', paymentStatus: 'SUCCESS', card: { maskedNumber: '482491******7014' }, transactions: [{ amount: 1234.5, transactionType: 'AUTH', transactionStatus: 'SUCCESS', bankAuthCode: '123456', bankReferenceNumber: '522104300000' }], ...ek });
const sorguFetch = (yanit) => sahteFetch([{ eslesir: (u) => u.endsWith('/payment/query'), yanit: () => ({ govde: yanit }) }]);

test('baslat: ortak sayfa token isteği, imzasız gövde, başlıklar, portal adresi; taksit yok', async () => {
  const f = sahteFetch([{ eslesir: (u) => u === 'https://sandbox-paymentapi.tami.com.tr/hosted/create-one-time-hosted-token', yanit: () => ({ govde: { oneTimeToken: 'tok-123', tokenCreateTime: 'x' } }) }]);
  const r = await TAMI.baslat({ fetch: f }, A, { islemNo: '1051234TABC', tutar: 1234.5, donus: 'https://site.test/odeme/sonuc?n=1051234TABC', musteri: { ad: 'Ali Veli', tel: '0500 111 22 33' }, taksit: 0 });
  assert.deepEqual(r, { tip: 'yonlendir', url: 'https://sandbox-portal.tami.com.tr/hostedPaymentPage?token=tok-123' });
  const o = f.cagrilar[0].opts, g = govdeJson(o);
  assert.deepEqual(g, { amount: '1234.50', orderId: '1051234TABC', successCallbackUrl: 'https://site.test/odeme/sonuc?n=1051234TABC', failCallbackUrl: 'https://site.test/odeme/sonuc?n=1051234TABC&d=f', mobilePhoneNumber: '905001112233' });
  assert.equal(baslik(o, 'PG-Api-Version'), 'v3'); assert.equal(baslik(o, 'PG-Auth-Token'), await yetkiBasligi(A));
  assert.ok(!JSON.stringify(g).includes(A.secret_key) && !JSON.stringify(g).includes(K), 'gizli anahtar gövdede yok');
});

test('baslat: imzasız token isteği imza hatası/4xx alırsa bir kez imzalı (securityHash) tekrarlanır', async () => {
  let n = 0; const f = sahteFetch([{ eslesir: (u) => u.endsWith('/hosted/create-one-time-hosted-token'), yanit: () => (++n === 1 ? { durum: 400, govde: { success: false, errorCode: '9001', errorMessage: 'securityHash gecersiz' } } : { govde: { oneTimeToken: 'tok-2' } }) }]);
  const r = await TAMI.baslat({ fetch: f }, A, { islemNo: 'X1', tutar: 10, donus: 'https://s.test/odeme/donus/tami/X1', musteri: { tel: '05001112233' } });
  assert.match(r.url, /token=tok-2$/); assert.equal(f.cagrilar.length, 2);
  assert.equal(govdeJson(f.cagrilar[0].opts).securityHash, undefined); assert.ok(govdeJson(f.cagrilar[1].opts).securityHash, 'ikinci istek imzalı');
});

test('baslat: cep telefonu yoksa başlatmaz (yedeğe geçilsin)', async () => {
  await assert.rejects(TAMI.baslat({ fetch: sahteFetch([]) }, A, { islemNo: 'X1', tutar: 10, donus: 'https://s.test/odeme/sonuc?n=X1', musteri: {} }), /cep telefonu/);
});

test('sonuc: sorgu SUCCESS + tutar tutuyor → ödendi; sorgu isteği JWS imzalı', async () => {
  const f = sorguFetch(SORGU_OK());
  const r = await TAMI.sonuc({ fetch: f }, A, { islemNo: '1051234TABC', tutar: 1234.5, govde: {}, sorgu: sorgu({ n: '1051234TABC' }) });
  assert.equal(r.durum, 'odendi'); assert.equal(r.ref, '522104300000'); assert.equal(r.onay, '123456'); assert.equal(r.dogrulama, 'sorgu');
  const g = govdeJson(f.cagrilar[0].opts);
  assert.equal(g.orderId, '1051234TABC'); assert.equal(g.isTransactionDetail, true); assert.equal(g.securityHash, await guvenlikOzeti(A, JSON.stringify({ orderId: '1051234TABC', isTransactionDetail: true })));
});

test('sonuc: yanlış tutar ödendi sayılmaz (kontrol)', async () => {
  const r = await TAMI.sonuc({ fetch: sorguFetch(SORGU_OK({ amount: 1.0 })) }, A, { islemNo: '1051234TABC', tutar: 1234.5, govde: {}, sorgu: sorgu({}) });
  assert.equal(r.durum, 'kontrol');
});

test('sonuc: tarayıcıdan "başarılı" ve sahte hashedData gelse de sorgu başarısızsa ödendi olmaz', async () => {
  const f = sorguFetch({ success: false, errorCode: '4040', errorMessage: 'Siparis bulunamadi' });
  const r = await TAMI.sonuc({ fetch: f }, A, { islemNo: '1051234TABC', tutar: 1234.5, govde: { success: 'true', orderId: '1051234TABC', hashedData: 'sahte==' }, sorgu: sorgu({}) });
  assert.equal(r.durum, 'red'); assert.match(r.logMesaj, /imzası tutmadı/);
});

test('sonuc: başka siparişin sorgu yanıtı reddedilir; taksitli ödeme kontrol; iade edilmiş sipariş kontrol', async () => {
  assert.equal((await TAMI.sonuc({ fetch: sorguFetch(SORGU_OK({ orderId: 'BASKA' })) }, A, { islemNo: '1051234TABC', tutar: 1234.5, sorgu: sorgu({}) })).durum, 'kontrol', 'K-17: uyuşmazlık kontrol');
  assert.equal((await TAMI.sonuc({ fetch: sorguFetch(SORGU_OK({ orderId: '1051234tabc' })) }, A, { islemNo: '1051234TABC', tutar: 1234.5, sorgu: sorgu({}) })).durum, 'odendi', 'büyük/küçük harf duyarsız');
  assert.equal((await TAMI.sonuc({ fetch: sorguFetch(SORGU_OK({ installmentCount: 3 })) }, A, { islemNo: '1051234TABC', tutar: 1234.5, sorgu: sorgu({}) })).durum, 'kontrol');
  assert.equal((await TAMI.sonuc({ fetch: sorguFetch(SORGU_OK({ orderStatus: 'REFUNDED' })) }, A, { islemNo: '1051234TABC', tutar: 1234.5, sorgu: sorgu({}) })).durum, 'kontrol');
});

test('sonuc: ağ hatası → kontrol', async () => {
  const f = async () => { throw new Error('ağ'); };
  assert.equal((await TAMI.sonuc({ fetch: f }, A, { islemNo: '1051234TABC', tutar: 1, sorgu: sorgu({}) })).durum, 'kontrol');
});

test('iade / iptal: /payment/reverse gövdeleri', async () => {
  const f = sahteFetch([{ eslesir: (u) => u.endsWith('/payment/reverse'), yanit: () => ({ govde: { success: true, orderId: '1051234TABC' } }) }]);
  assert.equal((await TAMI.iade({ fetch: f }, A, { islemNo: '1051234TABC', tutar: 100.456 })).ok, true);
  assert.equal((await TAMI.iptal({ fetch: f }, A, { islemNo: '1051234TABC' })).ok, true);
  const g1 = govdeJson(f.cagrilar[0].opts), g2 = govdeJson(f.cagrilar[1].opts);
  assert.equal(g1.amount, '100.46'); assert.equal(g1.orderId, '1051234TABC'); assert.ok(g1.securityHash);
  assert.equal(g2.amount, undefined);
});

test('test(): başarılı ve reddedilen kimlik', async () => {
  assert.equal((await TAMI.test({ fetch: sahteFetch([{ eslesir: (u) => u.endsWith('/installment/bin-info'), yanit: () => ({ govde: { success: true } }) }]) }, A)).ok, true);
  assert.equal((await TAMI.test({ fetch: sahteFetch([{ eslesir: () => true, yanit: () => ({ durum: 401, govde: {} }) }]) }, A)).ok, false);
});
