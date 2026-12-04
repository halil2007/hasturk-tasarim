// PayTR, iyzico ve Paratika adaptörleri: imza/hash vektörleri, sahte imza ve yanlış tutar reddi.
// Hash'ler Node'un kendi crypto modülüyle, sağlayıcı dokümanındaki formüle göre bağımsız olarak hesaplanıp karşılaştırılır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, createHash } from 'node:crypto';
import { sahteFetch, govdeOku } from './ortak.mjs';
import PAYTR, { tokenHash, bildirimHash } from '../../src/tohumexpress/odeme/paytr.js';
import IYZICO, { yetkiBasligi, yanitImzasi, fiyat, sifirsiz } from '../../src/tohumexpress/odeme/iyzico.js';
import PARATIKA, { donusImzasi } from '../../src/tohumexpress/odeme/paratika.js';

const hmacB64 = (k, m) => createHmac('sha256', k).update(m).digest('base64');
const hmacHex = (k, m) => createHmac('sha256', k).update(m).digest('hex');

// ---------------- PayTR ----------------
const PA = { aktif: true, test: true, merchant_id: '123456', merchant_key: 'TESTKEY0123456789', merchant_salt: 'TESTSALT0123456789' };

test('PayTR paytr_token: dokümandaki birleştirme sırası', async () => {
  const f = { user_ip: '85.34.78.112', merchant_oid: '1051234TABC', email: 'a@b.com', payment_amount: '123450', user_basket: 'W10=', no_installment: '1', max_installment: '0', currency: 'TL', test_mode: '1' };
  const bek = hmacB64(PA.merchant_key, PA.merchant_id + f.user_ip + f.merchant_oid + f.email + f.payment_amount + f.user_basket + f.no_installment + f.max_installment + f.currency + f.test_mode + PA.merchant_salt);
  assert.equal(await tokenHash(PA, f), bek);
});

test('PayTR baslat: tek çekim, kuruş tutar, token ve iframe adresi', async () => {
  const f = sahteFetch([{ eslesir: (u) => u.endsWith('/odeme/api/get-token'), yanit: () => ({ govde: { status: 'success', token: 'tok123' } }) }]);
  const r = await PAYTR.baslat({ fetch: f }, PA, { islemNo: '1051234TABC', tutar: 1234.5, ip: '85.34.78.112', donus: 'https://site.test/odeme/sonuc?n=1051234TABC', musteri: { ad: 'Ali Veli', eposta: 'a@b.com', tel: '05001112233' } });
  assert.deepEqual(r, { tip: 'iframe', url: 'https://www.paytr.com/odeme/guvenli/tok123' });
  const g = govdeOku(f.cagrilar[0].opts);
  assert.equal(g.payment_amount, '123450'); assert.equal(g.no_installment, '1'); assert.equal(g.max_installment, '0'); assert.equal(g.test_mode, '1'); assert.equal(g.currency, 'TL');
  assert.equal(g.paytr_token, await tokenHash(PA, g));
  assert.match(g.merchant_fail_url, /[?&]d=f$/);
  assert.ok(!('merchant_key' in g) && !('merchant_salt' in g), 'gizli anahtarlar gönderilmez');
});

test('PayTR bildirim hash: doğru hash kabul, sahte hash red', async () => {
  const b = { merchant_oid: '1051234TABC', status: 'success', total_amount: '123450', payment_amount: '123450' };
  b.hash = hmacB64(PA.merchant_key, b.merchant_oid + PA.merchant_salt + b.status + b.total_amount);
  assert.equal(await bildirimHash(PA, b), b.hash);
  const r = await PAYTR.bildirim({}, PA, b);
  assert.equal(r.gecerli, true); assert.equal(r.durum, 'odendi'); assert.equal(r.yanit, 'OK'); assert.equal(r.tutarKurus, 123450);
  const sahte = await PAYTR.bildirim({}, PA, { ...b, hash: hmacB64('baska-anahtar', b.merchant_oid + PA.merchant_salt + b.status + b.total_amount) });
  assert.equal(sahte.gecerli, false); assert.equal(sahte.durumKodu, 400);
  const oynanmis = await PAYTR.bildirim({}, PA, { ...b, total_amount: '100' }); // tutar değiştirilmiş, hash eski
  assert.equal(oynanmis.gecerli, false);
});

test('PayTR bildirim tutarı: yanlış tutar uyuşmaz', () => {
  assert.equal(PAYTR.bildirimTutarUyar({ tutarKurus: 123450, odemeKurus: 123450 }, 1234.5), true);
  assert.equal(PAYTR.bildirimTutarUyar({ tutarKurus: 100, odemeKurus: 100 }, 1234.5), false);
});

test('PayTR dönüş sayfası: tarayıcıya güvenmez, durum sorgusu tutarı yanlışsa ödendi saymaz', async () => {
  const sorgu = (tutar) => sahteFetch([{ eslesir: (u) => u.endsWith('/durum-sorgu'), yanit: () => ({ govde: { status: 'success', payment_amount: tutar, payment_total: tutar } }) }]);
  let f = sorgu('1234.50'); let r = await PAYTR.sonuc({ fetch: f }, PA, { islemNo: 'X1', tutar: 1234.5, sorgu: new URLSearchParams() });
  assert.equal(r.durum, 'odendi');
  const g = govdeOku(f.cagrilar[0].opts); assert.equal(g.paytr_token, hmacB64(PA.merchant_key, PA.merchant_id + 'X1' + PA.merchant_salt));
  r = await PAYTR.sonuc({ fetch: sorgu('1.00') }, PA, { islemNo: 'X1', tutar: 1234.5, sorgu: new URLSearchParams() });
  assert.equal(r.durum, 'kontrol');
  const yok = sahteFetch([{ eslesir: () => true, yanit: () => ({ govde: { status: 'error', err_no: '005', err_msg: 'bulunamadi' } }) }]);
  r = await PAYTR.sonuc({ fetch: yok }, PA, { islemNo: 'X1', tutar: 1234.5, sorgu: new URLSearchParams('n=X1') });
  assert.equal(r.durum, 'bekle', 'bildirim gelmeden ödendi sayılmaz');
});

test('PayTR iade hash', async () => {
  const f = sahteFetch([{ eslesir: (u) => u.endsWith('/odeme/iade'), yanit: () => ({ govde: { status: 'success', reference_no: 'R1' } }) }]);
  const r = await PAYTR.iade({ fetch: f }, PA, { islemNo: 'X1', tutar: 10 });
  assert.equal(r.ok, true);
  const g = govdeOku(f.cagrilar[0].opts); assert.equal(g.return_amount, '10.00');
  assert.equal(g.paytr_token, hmacB64(PA.merchant_key, PA.merchant_id + 'X1' + '10.00' + PA.merchant_salt));
});

// ---------------- iyzico ----------------
const IA = { aktif: true, test: true, api_key: 'sandbox-testapikey', secret_key: 'sandbox-qaIiLIxhjMgx3LSKIVvp6j17NunHOFtD' };

test('iyzico yanıt imzası: dokümandaki örnek vektör', async () => {
  // docs.iyzico.com › Response Signature Validation örneği
  assert.equal(await yanitImzasi(IA, ['22416032', 'TRY', 'basketId', 'conversationId', '10.5', '10.5']), '836c3a6c8db86c81043f2ca74edb13518b54a813f454f8dd762f0dd658610173');
});

test('iyzico IYZWSv2 yetki başlığı: dokümandaki formül', async () => {
  const rnd = '123456789', yol = '/payment/bin/check', govde = '{"locale":"tr","binNumber":"535805"}';
  const imza = hmacHex(IA.secret_key, rnd + yol + govde);
  const bek = 'IYZWSv2 ' + Buffer.from('apiKey:' + IA.api_key + '&randomKey:' + rnd + '&signature:' + imza).toString('base64');
  assert.equal(await yetkiBasligi(IA, rnd, yol, govde), bek);
});

test('iyzico fiyat biçimi', () => {
  assert.equal(fiyat(10), '10.0'); assert.equal(fiyat(10.5), '10.5'); assert.equal(fiyat(1234.567), '1234.57');
  assert.equal(sifirsiz('10.50'), '10.5'); assert.equal(sifirsiz('10.0'), '10'); assert.equal(sifirsiz('10'), '10');
});

const cfYanit = async (o) => { const d = { status: 'success', paymentStatus: 'SUCCESS', paymentId: '22416032', currency: 'TRY', basketId: 'B1', conversationId: 'B1', paidPrice: 1234.5, price: 1234.5, token: 'tk', fraudStatus: 1, ...o };
  d.signature = o.signature || hmacHex(IA.secret_key, [d.paymentStatus, d.paymentId, d.currency, d.basketId, d.conversationId, sifirsiz(d.paidPrice), sifirsiz(d.price), d.token].join(':')); return d; };
const cfFetch = (d) => sahteFetch([{ eslesir: (u) => u.includes('/checkoutform/auth/ecom/detail'), yanit: () => ({ govde: d }) }]);

test('iyzico sonuç: imzalı ve tutarı doğru ödeme kabul', async () => {
  const f = cfFetch(await cfYanit({}));
  const r = await IYZICO.sonuc({ fetch: f }, IA, { islemNo: 'B1', tutar: 1234.5, govde: { token: 'tk' } });
  assert.equal(r.durum, 'odendi'); assert.equal(r.ref, '22416032');
  const h = f.cagrilar[0].opts.headers; assert.match(h.Authorization, /^IYZWSv2 /); assert.ok(h['x-iyzi-rnd']);
  assert.equal(f.cagrilar[0].url, 'https://sandbox-api.iyzipay.com/payment/iyzipos/checkoutform/auth/ecom/detail');
});

// K-17: imzası tutmayan sunucu yanıtı ödendi sayılmaz; para çekilmiş olabileceği için red değil kontrol
test('iyzico sonuç: sahte imza ödendi sayılmaz (kontrol)', async () => {
  const r = await IYZICO.sonuc({ fetch: cfFetch(await cfYanit({ signature: 'a'.repeat(64) })) }, IA, { islemNo: 'B1', tutar: 1234.5, govde: { token: 'tk' } });
  assert.equal(r.durum, 'kontrol');
});

test('iyzico sonuç: yanlış tutar ödendi sayılmaz', async () => {
  const r = await IYZICO.sonuc({ fetch: cfFetch(await cfYanit({ paidPrice: 1, price: 1 })) }, IA, { islemNo: 'B1', tutar: 1234.5, govde: { token: 'tk' } });
  assert.notEqual(r.durum, 'odendi');
});

test('iyzico sonuç: başka siparişin ödemesi (sepet no farklı) ödendi sayılmaz (kontrol)', async () => {
  const r = await IYZICO.sonuc({ fetch: cfFetch(await cfYanit({ basketId: 'BASKA', conversationId: 'BASKA' })) }, IA, { islemNo: 'B1', tutar: 1234.5, govde: { token: 'tk' } });
  assert.equal(r.durum, 'kontrol');
});

test('iyzico baslat: tek çekim, imzalı yanıt; imza tutmazsa başlatmaz', async () => {
  const yan = (imza) => sahteFetch([{ eslesir: (u) => u.includes('/checkoutform/initialize'), yanit: () => ({ govde: { status: 'success', conversationId: 'B1', token: 'tk', paymentPageUrl: 'https://sandbox-cpp.iyzipay.com?token=tk', signature: imza } }) }]);
  const s = { islemNo: 'B1', tutar: 50, donus: 'https://site.test/odeme/sonuc?n=B1', musteri: { ad: 'Ali Veli', eposta: 'a@b.com' } };
  const f = yan(hmacHex(IA.secret_key, 'B1:tk'));
  const r = await IYZICO.baslat({ fetch: f }, IA, s);
  assert.deepEqual(r, { tip: 'yonlendir', url: 'https://sandbox-cpp.iyzipay.com?token=tk' });
  const g = JSON.parse(f.cagrilar[0].opts.body); assert.deepEqual(g.enabledInstallments, [1]); assert.equal(g.price, '50.0'); assert.equal(g.basketItems[0].price, '50.0');
  await assert.rejects(IYZICO.baslat({ fetch: yan('b'.repeat(64)) }, IA, s), /imza/);
});

// ---------------- Paratika ----------------
const RA = { aktif: true, test: true, merchant: '10000000', kullanici: 'api@test', sifre: 'test-sifre', gizli_anahtar: 'test-gizli' };
const qtFetch = (tutar, durum = 'AP') => sahteFetch([{ eslesir: () => true, yanit: () => ({ govde: { responseCode: '00', transactionList: [{ transactionType: 'SALE', transactionStatus: durum, amount: tutar, authCode: 'P1', pgTranId: 'PG1' }] } }) }]);

test('Paratika dönüş imzası (sdSha512) formülü', async () => {
  const b = { merchantPaymentId: 'M1', customerId: 'C1', sessionToken: 'S1', responseCode: '00', random: 'R1' };
  assert.equal(await donusImzasi(RA, b), createHash('sha512').update('M1|C1|S1|00|R1|test-gizli').digest('hex'));
});

// K-17: imzası tutmayan tarayıcı verisi yok sayılır, karar sunucu sorgusuyla: sorgu onaylı satış gösterirse ödendi (dogrulama: sorgu),
// sorguda hiç işlem yoksa bekle (3D bitmemiş olabilir). Sahte imzalı "başarılı" dönüş tek başına hiçbir şey değiştirmez.
test('Paratika sonuç: sahte imzalı dönüş yok sayılır; karar sorguda', async () => {
  const sahte = { merchantPaymentId: 'M1', customerId: 'C1', sessionToken: 'S1', responseCode: '00', random: 'R1', sdSha512: 'ab'.repeat(64) };
  let f = qtFetch('1234.50'); let r = await PARATIKA.sonuc({ fetch: f }, RA, { islemNo: 'M1', tutar: 1234.5, govde: sahte });
  assert.equal(r.durum, 'odendi'); assert.equal(f.cagrilar.length, 1, 'sorgu yapıldı');
  f = sahteFetch([{ eslesir: () => true, yanit: () => ({ govde: { responseCode: '00', transactionList: [] } }) }]);
  r = await PARATIKA.sonuc({ fetch: f }, RA, { islemNo: 'M1', tutar: 1234.5, govde: sahte });
  assert.equal(r.durum, 'bekle');
});

test('Paratika sonuç: geçerli imza + sorgu tutarı doğru → ödendi; yanlış tutar → kontrol', async () => {
  const b = { merchantPaymentId: 'M1', customerId: 'C1', sessionToken: 'S1', responseCode: '00', random: 'R1' }; b.sdSha512 = await donusImzasi(RA, b);
  let f = qtFetch('1234.50'); let r = await PARATIKA.sonuc({ fetch: f }, RA, { islemNo: 'M1', tutar: 1234.5, govde: b });
  assert.equal(r.durum, 'odendi');
  const g = govdeOku(f.cagrilar[0].opts); assert.equal(g.ACTION, 'QUERYTRANSACTION'); assert.equal(g.MERCHANTPAYMENTID, 'M1');
  r = await PARATIKA.sonuc({ fetch: qtFetch('1.00') }, RA, { islemNo: 'M1', tutar: 1234.5, govde: b });
  assert.equal(r.durum, 'kontrol');
});

test('Paratika sonuç: imzalı başka işlem dönüşü kontrol (red değil); büyük/küçük harf duyarsız eşleşme', async () => {
  const b = { merchantPaymentId: 'M2', customerId: 'C1', sessionToken: 'S1', responseCode: '00', random: 'R1' }; b.sdSha512 = await donusImzasi(RA, b);
  const bos = () => sahteFetch([{ eslesir: () => true, yanit: () => ({ govde: { responseCode: '00', transactionList: [] } }) }]);
  assert.equal((await PARATIKA.sonuc({ fetch: bos() }, RA, { islemNo: 'M1', tutar: 1234.5, govde: b })).durum, 'kontrol', 'sorguda satış yok ama dönüş başka işlem: kontrol');
  assert.equal((await PARATIKA.sonuc({ fetch: qtFetch('1234.50') }, RA, { islemNo: 'M1', tutar: 1234.5, govde: b })).durum, 'odendi', 'karar bizim işlem no sorgusunda');
  const k = { merchantPaymentId: 'm1', customerId: 'C1', sessionToken: 'S1', responseCode: '00', random: 'R1' }; k.sdSha512 = await donusImzasi(RA, k);
  assert.equal((await PARATIKA.sonuc({ fetch: qtFetch('1234.50') }, RA, { islemNo: 'M1', tutar: 1234.5, govde: k })).durum, 'odendi');
});

test('Paratika baslat: SESSIONTOKEN ve HPP adresi', async () => {
  const f = sahteFetch([{ eslesir: () => true, yanit: () => ({ govde: { responseCode: '00', sessionToken: 'SESS1' } }) }]);
  const r = await PARATIKA.baslat({ fetch: f }, RA, { islemNo: 'M1', tutar: 10, donus: 'https://site.test/odeme/sonuc?n=M1', musteri: { ad: 'Ali', eposta: 'a@b.com' } });
  assert.equal(r.tip, 'yonlendir'); assert.match(r.url, /\/payment\/SESS1$/);
  const g = govdeOku(f.cagrilar[0].opts); assert.equal(g.ACTION, 'SESSIONTOKEN'); assert.equal(g.SESSIONTYPE, 'PAYMENTSESSION'); assert.equal(g.AMOUNT, '10.00'); assert.equal(g.CURRENCY, 'TRY');
});
