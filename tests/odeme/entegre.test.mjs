// Kayda bağlanan 8 Türkiye ödeme kuruluşu (Sipay, QNB Pay, Moka United, Lidio, Tosla, Paynkolay, Tami, EsnekPOS) için katman + akış
// uçtan uca (sahte fetch): başlat → (yönlendirme / form + ay-yıl / kart sunucuda: 303 ya da 3D HTML) → dönüş → ödendi / red / bekle /
// yanlış tutar → bildirim ya da dönüş tekrarında çift işlem yok → iade/iptal yönlendirmesi. Sahte imza ve yanlış tutar reddedilir.
// Kimlik bilgileri test değeridir; hiçbir gerçek ağ isteği yapılmaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createHash, createHmac } from 'node:crypto';
import { kv, j, ZIRAAT_AYAR, SIPARIS, ENV } from './ortak.mjs';
import { SAGLAYICILAR, ODEME_ISTEMCI_JS, kartDogrula, saklaTemiz, kartsiz, kvAnahtari } from '../../src/tohumexpress/odeme/katman.js';
import { DONUS_ALANLARI } from '../../src/tohumexpress/odeme/paynkolay.js';

const akis = await import('../../src/tohumexpress/odeme/akis.js');
const pos = await import('../../src/tohumexpress/pos.js');
const NO = 1051234, TUTAR = 1234.5;
const KART = { ad: 'Test Kart Sahibi', no: '4111111111111111', ay: '01', yil: '30', cvv: '715' };
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const sha512b64 = (s) => createHash('sha512').update(s).digest('base64');
const kurus = (n) => Math.round(n * 100);
const SP = (ek = {}) => SIPARIS(NO, { musteri: { ad: 'Test Müşteri', eposta: 'musteri@example.com', tel: '05001112233' }, ...ek });

// ---------- sahte ağ: global fetch, gövde ayrıştırılır, istekler kaydedilir ----------
// Test modundaki sağlayıcı vitrinde sunulmaz (K-8); uçtan uca akış canlı ayarla (test: false) çalışır. Canlı adresler sahte ağda
// test adreslerine eşlenir, böylece aşağıdaki sahte API'ler iki ortam için ortak kalır. Hiçbir gerçek ağ isteği yapılmaz.
const CANLI_TEST = [['https://app.sipay.com.tr/ccpayment', 'https://provisioning.sipay.com.tr/ccpayment'], ['https://portal.qnbpay.com.tr/ccpayment', 'https://test.qnbpay.com.tr/ccpayment'],
  ['https://service.moka.com/', 'https://service.refmokaunited.com/'], ['https://api.lidio.com/', 'https://test.lidio.com/api/'], ['https://entegrasyon.tosla.com/', 'https://prepentegrasyon.tosla.com/'],
  ['https://paynkolay.nkolayislem.com.tr/', 'https://paynkolaytest.nkolayislem.com.tr/'], ['https://paymentapi.tami.com.tr/', 'https://sandbox-paymentapi.tami.com.tr/'], ['https://posservice.esnekpos.com/', 'https://posservicetest.esnekpos.com/']];
const canliTest = (u) => { for (const [c, t] of CANLI_TEST) if (u.startsWith(c)) return t + u.slice(c.length); return u; };
async function agIle(isle, fn) {
  const eski = globalThis.fetch, istekler = [];
  globalThis.fetch = async (u, o = {}) => {
    u = canliTest(String(u)); let g = {}; const b = o.body;
    if (typeof FormData !== 'undefined' && b instanceof FormData) g = Object.fromEntries(b.entries());
    else if (typeof b === 'string') { try { g = JSON.parse(b); } catch (e) { g = Object.fromEntries(new URLSearchParams(b)); } }
    istekler.push({ u, g, o });
    const y = await isle(u, g, o);
    if (y == null) return new Response('beklenmeyen istek', { status: 404 });
    return new Response(typeof y === 'string' ? y : JSON.stringify(y), { status: 200 });
  };
  try { return await fn(istekler); } finally { globalThis.fetch = eski; }
}

// ---------- sağlayıcı tanımları: ayar, sahte API, dönüş ve bildirim üreticileri ----------
// D: { mod: 'odendi' | 'red' | 'bekle' | 'yanlis' }
const ccp = (kok, yonlendir) => (u, g, D) => {
  if (!u.startsWith(kok)) return null;
  if (u.endsWith('/api/token')) return { status_code: 100, data: { token: 'TKN' } };
  if (u.endsWith('/purchase/link') && yonlendir) return { status_code: 100, link: kok + '/purchase/link/abc' };
  if (u.endsWith('/api/checkstatus')) return { status_code: 100, transaction_status: { odendi: 'Completed', yanlis: 'Completed', red: 'Failed', bekle: 'Pending' }[D.mod], invoice_id: g.invoice_id, transaction_amount: D.mod === 'yanlis' ? 1 : TUTAR, order_id: 'O-9', cc_no: '4508****1234' };
  if (u.endsWith('/api/refund')) return { status_code: 100, ref_no: 'R1' };
  return null;
};
const ccpBildirim = (A) => (id, ek = {}) => { const b = { status: '1', total: '1234.50', invoice_id: id, order_id: 'O-9', currency_code: 'TRY', ...ek }; b.hash_key = createHmac('sha256', A.app_secret).update([b.status, b.total, b.invoice_id, b.order_id, b.currency_code].join('|')).digest('hex'); return { govde: new URLSearchParams(b) }; };

const AY = {
  sipay: { aktif: true, test: false, merchant_key: '$2y$10$TESTMERCHANT', app_id: 'test-app', app_secret: 'test-secret', webhook_anahtari: 'satis', hash_surumu: '' },
  qnbpay: { aktif: true, test: false, merchant_key: '$2y$10$TESTQNB', app_id: 'test-qnb-app', app_secret: 'test-qnb-secret' },
  'moka-united': { aktif: true, test: false, bayi: '0000', kullanici: 'test-kullanici', sifre: 'test-sifre' },
  lidio: { aktif: true, test: false, isyeri_kodu: 'TEST', api_key: 'MxS2S test-anahtar', api_sifre: 'test-api-sifre' },
  tosla: { aktif: true, test: false, client_id: '1000000001', api_kullanici: 'TEST_API_USER', api_sifre: 'test-api-pass' },
  paynkolay: { aktif: true, test: false, sx: 'SX-SATIS', secret: 'test-gizli', list_sx: 'SX-LISTE', iptal_sx: 'SX-IPTAL' },
  tami: { aktif: true, test: false, merchant_id: '77001234', terminal_id: '84001234', secret_key: 'test-secret-key-0000', kid: 'kid-test', k: Buffer.from('test-imza-anahtari-0123456789abcdef0123456789abcdef').toString('base64url') },
  esnekpos: { aktif: true, test: false, merchant: 'TEST1234', merchant_key: 'test-merchant-key-000' },
};

const P = {
  sipay: { ag: ccp('https://provisioning.sipay.com.tr/ccpayment', true), tip: 'yonlendir', bekleVar: true, bildirim: ccpBildirim(AY.sipay), iadeUc: /\/api\/refund$/, iptalUc: /\/api\/refund$/,
    donus: (id, D) => ({ yol: '?n=' + id + (D.mod === 'red' ? '&d=f' : '') }) },
  qnbpay: { ag: ccp('https://test.qnbpay.com.tr/ccpayment', false), tip: 'form', bekleVar: true, bildirim: ccpBildirim(AY.qnbpay), iadeUc: /\/api\/refund$/, iptalUc: /\/api\/refund$/,
    donus: (id, D) => ({ yol: '?n=' + id + (D.mod === 'red' ? '&d=f' : ''), govde: { payment_status: D.mod === 'red' ? '0' : '1', invoice_id: id } }) },
  'moka-united': { kartSunucuda: true, tip: 'yonlendir', iadeUc: /DoCreateRefundRequest$/, iptalUc: /DoVoid$/,
    ag: (u, g, D) => {
      if (!u.startsWith('https://service.refmokaunited.com/PaymentDealer/')) return null;
      if (u.endsWith('/DoDirectPaymentThreeD')) return D.mokaHata ? { ResultCode: 'PaymentDealer.Test.KartHatasi', ResultMessage: 'Kart ' + g.PaymentDealerRequest.CardNumber + ' geçersiz' } : { ResultCode: 'Success', Data: { Url: 'https://service.refmokaunited.com/3d?t=1', CodeForHash: 'ABCD-1' } };
      if (u.endsWith('/GetDealerPaymentTrxDetailList')) { const ok = D.mod === 'odendi' || D.mod === 'yanlis'; return { ResultCode: 'Success', Data: { PaymentDetail: { DealerPaymentId: 555, OtherTrxCode: g.PaymentDealerRequest.OtherTrxCode, PaymentStatus: ok ? 2 : 0, TrxStatus: ok ? 1 : 2, Amount: D.mod === 'yanlis' ? 1 : TUTAR, InstallmentNumber: 0, CardNumberFirstSix: '415565', CardNumberLastFour: '0000' } } }; }
      if (u.endsWith('/DoVoid')) return { ResultCode: 'Success', Data: { IsSuccessful: true } };
      if (u.endsWith('/DoCreateRefundRequest')) return { ResultCode: 'Success', Data: { IsSuccessful: true, RefundRequestId: 42 } };
      return null;
    },
    donus: (id, D) => ({ yol: '?n=' + id, govde: { hashValue: sha256('ABCD-1' + (D.mod === 'red' ? 'F' : 'T')), resultCode: D.mod === 'red' ? 'EX' : '', resultMessage: D.mod === 'red' ? 'Red' : '', OtherTrxCode: id } }) },
  lidio: { tip: 'yonlendir', bekleVar: true, iadeUc: /\/Refund$/, iptalUc: /\/Refund$/,
    ag: (u, g, D) => {
      if (!u.startsWith('https://test.lidio.com/api/')) return null;
      if (u.endsWith('/StartHostedPaymentProcess')) return { result: 'Success', redirectURL: 'https://test.lidio.com/hosted/x', systemTransId: 'ST1' };
      if (u.endsWith('/GetHostedPaymentStatus')) { D.stid = g.systemTransId; return { result: 'Success', paymentResult: D.mod === 'red' ? 'Refused' : 'Success', processInfo: { orderId: g.orderId, totalAmountRequested: D.mod === 'yanlis' ? 10 : TUTAR, totalAmountProcessed: TUTAR },
        paymentList: [{ orderId: g.orderId, systemTransId: 'ST1', currency: 'TRY', installmentCount: 1, fraudControlInfo: { fraudControlResult: D.mod === 'bekle' ? 'InProcess' : 'RiskNotDetected', isAutoCancelled: false }, instrumentDetail: { card: { maskedCardNumber: '5890****0004' } } }] }; }
      if (u.endsWith('/Refund')) return { result: 'Success' };
      return null;
    },
    donus: (id) => ({ yol: '?n=' + id + '&OrderId=' + id + '&Result=Success&SystemTransId=SAHTE' }),
    bildirim: (id, ek = {}) => { const ham = JSON.stringify({ processInfo: { orderId: id }, paymentResult: 'Success' }); return { govde: ham, basliklar: { 'Content-Type': 'application/json', ParametersHash: ek.imza || createHash('sha256').update(ham + AY.lidio.api_sifre).digest('base64') } }; } },
  tosla: { tip: 'yonlendir', iadeUc: /\/refund$/, iptalUc: /\/void$/,
    ag: (u, g, D) => {
      if (!u.startsWith('https://prepentegrasyon.tosla.com/api/Payment/')) return null;
      if (u.endsWith('/threeDPayment')) return { ThreeDSessionId: 'SESS1', Code: 0 };
      if (u.endsWith('/inquiry')) { const ok = D.mod === 'odendi' || D.mod === 'yanlis'; return { OrderId: g.orderId, OrderStatus: ok ? 1 : 0, Amount: D.mod === 'yanlis' ? 100 : kurus(TUTAR), TransactionId: 'TX1' }; }
      if (u.endsWith('/void') || u.endsWith('/refund')) return { BankResponseCode: '00', TransactionId: 'R1' };
      return null;
    },
    donus: (id, D, ek = {}) => { const A = AY.tosla, p = { OrderId: id, MdStatus: D.mod === 'red' ? '0' : '1', BankResponseCode: D.mod === 'red' ? '05' : '00', BankResponseMessage: '', RequestStatus: D.mod === 'red' ? '0' : '1', HashParameters: 'ClientId,ApiUser,OrderId,MdStatus,BankResponseCode,BankResponseMessage,RequestStatus' };
      p.Hash = ek.sahte ? 'AAAA' + sha512b64('x').slice(4) : sha512b64(A.api_sifre + A.client_id + A.api_kullanici + p.OrderId + p.MdStatus + p.BankResponseCode + p.BankResponseMessage + p.RequestStatus); return { yol: '?n=' + id, govde: p }; } },
  paynkolay: { kartSunucuda: true, tip: 'html', iadeUc: /CancelRefundPayment$/, iptalUc: /CancelRefundPayment$/,
    ag: (u, g, D) => {
      if (!u.startsWith('https://paynkolaytest.nkolayislem.com.tr/Vpos/')) return null;
      if (u.endsWith('/v1/Payment')) return { BANK_REQUEST_MESSAGE: '<form id="f" method="post" action="https://acs.banka.test/3d"><input type="hidden" name="PaReq" value="abc"></form><script>document.getElementById("f").submit()</script>' };
      if (u.endsWith('/Payment/PaymentList')) { const ok = D.mod !== 'red'; return { responseCode: 2, LIST: [{ CLIENT_REFERENCE_CODE: g.clientRefCode, STATUS: ok ? 'SUCCESS' : 'FAILED', REFERENCE_CODE: 'REF1', AUTH_CODE: '123456', AMOUNT: '1234.50', TRANSACTION_DATE: '2026-12-03 10:00:00' }] }; }
      if (u.endsWith('/v1/CompletePayment')) { D.pkTamam = g; return { RESPONSE_CODE: 2, AUTH_CODE: '123456', REFERENCE_CODE: g.referenceCode, CLIENT_REFERENCE_CODE: D.cr }; }
      if (u.endsWith('/v1/CancelRefundPayment')) { D.pkIade = g; return { responseCode: '2' }; }
      return null;
    },
    donus: (id, D, ek = {}) => { const p = { MERCHANT_NO: '400', REFERENCE_CODE: 'REF1', AUTH_CODE: D.mod === 'red' ? '' : '123456', RESPONSE_CODE: D.mod === 'red' ? '0' : '2', USE_3D: 'true', RND: '03-12-2026 10:00:05', INSTALLMENT: '1', AUTHORIZATION_AMOUNT: D.mod === 'yanlis' ? '1.00' : '1234.50', CURRENCY_CODE: '949', CLIENT_REFERENCE_CODE: id };
      p.hashDataV2 = ek.sahte ? 'x' + sha512b64('y').slice(1) : sha512b64([...DONUS_ALANLARI.map((k) => p[k]), AY.paynkolay.secret].join('|')); return { yol: '?n=' + id, govde: p }; } },
  tami: { tip: 'yonlendir', iadeUc: /\/payment\/reverse$/, iptalUc: /\/payment\/reverse$/,
    ag: (u, g, D) => {
      if (!u.startsWith('https://sandbox-paymentapi.tami.com.tr/')) return null;
      if (u.endsWith('/hosted/create-one-time-hosted-token')) return { oneTimeToken: 'tok-123' };
      if (u.endsWith('/payment/query')) { const red = D.mod === 'red', a = D.mod === 'yanlis' ? 5 : TUTAR; return { success: true, orderId: g.orderId, amount: a, currency: 'TRY', installmentCount: 1, orderStatus: 'AUTH', paymentStatus: red ? 'FAILED' : 'SUCCESS', transactions: [{ amount: a, transactionType: 'AUTH', transactionStatus: red ? 'FAILED' : 'SUCCESS', bankAuthCode: '123456', bankReferenceNumber: '5221' }] }; }
      if (u.endsWith('/payment/reverse')) return { success: true, orderId: g.orderId };
      return null;
    },
    donus: (id, D) => ({ yol: '?n=' + id + (D.mod === 'red' ? '&d=f' : ''), govde: { orderId: id, success: D.mod === 'red' ? 'false' : 'true', hashedData: 'uydurma' } }) },
  esnekpos: { tip: 'yonlendir', iadeUc: /\/OrderReturn$/, iptalUc: /\/OrderReturn$/,
    ag: (u, g, D) => {
      if (!u.startsWith('https://posservicetest.esnekpos.com/api/')) return null;
      if (u.endsWith('/pay/CommonPaymentDealer')) return { STATUS: 'SUCCESS', RETURN_CODE: '0', URL_3DS: 'https://pos.esnekpos.com/CommonPayment.aspx?h=abc' };
      if (u.endsWith('/services/ProcessQuery')) return { STATUS: 'SUCCESS', RETURN_CODE: '0', RETURN_MESSAGE: 'Islem basarili', REFNO: 'REF-789', AMOUNT: D.mod === 'yanlis' ? '5.00' : '1234.50', ORDER_REF_NUMBER: g.ORDER_REF_NUMBER, INSTALLMENT: '1', TRANSACTIONS: [{ TRANSACTION_ID: 'TXN-001', STATUS_ID: D.mod === 'red' ? 4 : 3, AMOUNT: '1234.50' }] };
      if (u.endsWith('/services/OrderReturn')) return { RETURN_CODE: '0', STATUS: 'SUCCESS', REFNO: 'R1' };
      return null;
    },
    donus: (id, D) => ({ yol: '?n=' + id, govde: { STATUS: D.mod === 'red' ? 'FAILURE' : 'SUCCESS', RETURN_CODE: D.mod === 'red' ? '99' : '0', ORDER_REF_NUMBER: id, HASH: 'uydurma' } }) },
};

// ---------- ortam ve yardımcılar ----------
function ortam(kod, ek = {}) {
  const K = kv({ 'ayar:pos': ZIRAAT_AYAR, 'odeme:altyapi': { kart: kod, yedek: null }, [kvAnahtari({ kod })]: AY[kod], ['siparis:' + NO]: SP(), ...ek });
  return { K, env: ENV(K) };
}
const ist = (env, yol, init = {}) => akis.odemeYeniIstek(new Request('https://site.test' + yol, { ...init, headers: { 'CF-Connecting-IP': '85.34.78.112', ...(init.headers || {}) } }), env, new URL('https://site.test' + yol).pathname, j, { waitUntil: () => {} });
const panel = async (env, yontem, yol, govde, kim = { panel: true }) => { const r = await akis.odemeYeniApi(new Request('https://site.test/api/v1' + yol, { method: yontem, ...(govde ? { body: JSON.stringify(govde) } : {}) }), env, yol, j, kim); return r && { durum: r.status, d: await r.json() }; };
const kartForm = (t, k = KART) => new URLSearchParams({ no: String(NO), t, kart_ad: k.ad, kart_no: k.no, kart_ay: k.ay, kart_yil: k.yil, kart_cvv: k.cvv });
const kvMetni = (K) => [...K.m.values()].join('\n');
const sonDeneme = (K) => K.oku('siparis:' + NO).pos_deneme.at(-1);

// Başlatma: kartSunucuda ise POST /odeme/3d/siparis (form), değilse POST /api/odeme/baslat (JSON). → { r, d, h, den }
async function baslat(kod, env, K) {
  const t = await pos.odemeAnahtari(env, NO);
  if (P[kod].kartSunucuda) {
    const r = await ist(env, '/odeme/3d/siparis', { method: 'POST', body: kartForm(t), headers: { Origin: 'https://site.test' } });
    const h = r.status === 200 ? await r.text() : ''; return { r, h, den: sonDeneme(K) };
  }
  const r = await ist(env, '/api/odeme/baslat', { method: 'POST', body: JSON.stringify({ no: NO, t }) });
  return { r, d: await r.json(), den: sonDeneme(K) };
}
async function donus(kod, env, id, D, ek) {
  const x = P[kod].donus(id, D, ek), init = x.govde ? { method: 'POST', body: new URLSearchParams(x.govde) } : {};
  return ist(env, '/odeme/donus/' + kod + x.yol + (ek && ek.b ? '&b=' + ek.b : ''), init);
}
async function bildirimGonder(kod, env, id, ek) { const x = P[kod].bildirim(id, ek); return ist(env, '/odeme/bildirim/' + kod, { method: 'POST', body: x.govde, headers: x.basliklar || {} }); }
const sifirla = (K) => K.put('siparis:' + NO, JSON.stringify(SP()));

// ---------- her sağlayıcı: uçtan uca ----------
for (const kod of Object.keys(P)) {
  const T = P[kod];
  test(kod + ': kayıtta; seçilip etkinleşince başlatır, dönüşte red / yanlış tutar / ödendi; tekrar çift işlemez; iade ve iptal sağlayıcıya gider', async () => {
    const S = SAGLAYICILAR.find((x) => x.kod === kod); assert.ok(S, 'kayıtta');
    const { K, env } = ortam(kod), D = { mod: 'red' };
    await agIle((u, g) => T.ag(u, g, D), async (istekler) => {
      // durum: yeni sağlayıcı, tek çekim, kart alanı bilgisi
      const d0 = await (await ist(env, '/api/odeme/durum')).json();
      assert.deepEqual([d0.kart, d0.taksit, d0.saglayici, d0.kartSunucuda], [true, false, kod, !!T.kartSunucuda]);
      assert.equal(d0.kartAlani, !!(T.kartSunucuda || T.tip === 'form'));

      // 1) başlat + red dönüşü
      let b = await baslat(kod, env, K);
      if (T.tip === 'html') { assert.equal(b.r.status, 200); assert.match(b.h, /action="https:\/\/acs\.banka\.test\/3d"/); assert.match(b.r.headers.get('Content-Security-Policy'), /default-src 'none'.*form-action https:.*frame-ancestors 'none'/); assert.equal(b.r.headers.get('Cache-Control'), 'no-store'); }
      else if (T.kartSunucuda) { assert.equal(b.r.status, 303); assert.match(b.r.headers.get('Location'), /^https:\/\//); }
      else { assert.equal(b.r.status, 200, JSON.stringify(b.d)); assert.equal(b.d.tip, T.tip); assert.equal(b.d.saglayici, S.ad); }
      if (T.tip === 'form') { assert.deepEqual(b.d.kartAlanlari, { ad: 'cc_holder_name', no: 'cc_no', ay: 'expiry_month', yil: 'expiry_year', cvv: 'cvv' }); assert.equal(b.d.inputs.installments_number, '1'); assert.equal(b.d.inputs.cc_no, undefined); }
      assert.equal(b.den.s, kod);
      if (kod === 'moka-united') assert.deepEqual(b.den.sakla, { codeForHash: 'ABCD-1' });
      if (kod === 'lidio') assert.deepEqual(b.den.sakla, { systemTransId: 'ST1' });
      let id = b.den.id, y = await donus(kod, env, id, D), h = await y.text();
      assert.match(h, /Ödeme tamamlanamadı/, kod + ' red sayfası'); assert.match(h, /Tekrar dene/);
      let o = K.oku('siparis:' + NO); assert.equal(o.odeme_durum, undefined); assert.equal(o.durum, 'odeme_bekleniyor');
      if (kod === 'lidio') assert.equal(D.stid, 'ST1', 'saklanan systemTransId sorguya verildi (tarayıcıdaki SAHTE değil)');

      // 2) yanlış tutar: ödendi sayılmaz → kontrol
      await sifirla(K); D.mod = 'yanlis'; b = await baslat(kod, env, K); id = b.den.id;
      y = await donus(kod, env, id, D); h = await y.text(); o = K.oku('siparis:' + NO);
      assert.equal(o.odeme_durum, 'kontrol', kod + ' yanlış tutar'); assert.equal(o.durum, 'odeme_bekleniyor'); assert.match(h, /kontrol ediliyor/);

      // 3) ödendi
      await sifirla(K); D.mod = 'odendi'; b = await baslat(kod, env, K); id = b.den.id;
      y = await donus(kod, env, id, D); h = await y.text(); o = K.oku('siparis:' + NO);
      assert.equal(o.odeme_durum, 'odendi', kod + ' ödendi'); assert.equal(o.durum, 'yeni'); assert.equal(o.odeme_bilgi.saglayici_kod, kod); assert.equal(o.odeme_bilgi.islem, id);
      assert.ok(h.includes('/odeme/sonuc?n=' + encodeURIComponent(id)));
      if (kod === 'moka-united') assert.equal(o.odeme_bilgi.dogrulama, 'sorgu+hash', 'saklanan codeForHash ile dönüş hash’i doğrulandı');
      if (kod === 'paynkolay') { assert.equal(o.odeme_bilgi.ref, 'REF1'); assert.deepEqual(D.pkTamam, { sx: 'SX-SATIS', referenceCode: 'REF1' }, 'AUTO_COMPLETE yok → CompletePayment (sx + referenceCode)'); }

      // 4) tekrar: dönüş (ve varsa bildirim) çift işlemez
      const gecmis = o.gecmis.length;
      y = await donus(kod, env, id, D); assert.ok((await y.text()).includes('/odeme/sonuc?n='));
      if (T.bildirim) { y = await bildirimGonder(kod, env, id); assert.equal(y.status, 200); }
      assert.equal(K.oku('siparis:' + NO).gecmis.length, gecmis, 'çift işlem yok');

      // 5) iade (kısmi) panelden sağlayıcıya
      const once = istekler.length;
      let x = await panel(env, 'POST', '/pos/iade', { no: NO, tutar: 10 });
      assert.equal(x.durum, 200, JSON.stringify(x.d)); assert.ok(istekler.slice(once).some((i) => T.iadeUc.test(i.u)), kod + ' iade ucu');
      assert.equal(K.oku('siparis:' + NO).pos_iade.at(-1).tutar, 10);
      if (kod === 'paynkolay') { assert.equal(D.pkIade.referenceCode, 'REF1'); assert.equal(D.pkIade.type, 'refund'); }

      // 6) iptal: yeni ödenmiş siparişte, tam tutar
      await sifirla(K); b = await baslat(kod, env, K); await donus(kod, env, b.den.id, D);
      const once2 = istekler.length; x = await panel(env, 'POST', '/pos/iptal', { no: NO });
      assert.equal(x.durum, 200, JSON.stringify(x.d)); assert.ok(istekler.slice(once2).some((i) => T.iptalUc.test(i.u)), kod + ' iptal ucu');
      assert.equal(K.oku('siparis:' + NO).odeme_durum, 'iptal');

      // Ziraat ayarı hiç değişmedi; kart verisi KV'de yok
      assert.deepEqual(K.oku('ayar:pos'), ZIRAAT_AYAR);
      const m = kvMetni(K); assert.ok(!m.includes(KART.no) && !m.includes('"' + KART.cvv + '"') && !m.includes('kart_no'), 'kart verisi KV’ye yazılmadı');
    });
  });
}

// ---------- sahte imza / yanlış tutar (dönüş ve bildirim) ----------
test('Sipay ve QNB Pay bildirimi: sahte hash 400; geçerli hash + yanlış tutar → kontrol; geçerli bildirim öder, tekrarı çift işlemez', async () => {
  for (const kod of ['sipay', 'qnbpay']) {
    const { K, env } = ortam(kod), D = { mod: 'odendi' };
    await agIle((u, g) => P[kod].ag(u, g, D), async () => {
      const b = await baslat(kod, env, K), id = b.den.id;
      const s = P[kod].bildirim(id); s.govde.set('hash_key', 'a'.repeat(64));
      let y = await ist(env, '/odeme/bildirim/' + kod, { method: 'POST', body: s.govde }); assert.equal(y.status, 400); assert.equal(K.oku('siparis:' + NO).odeme_durum, undefined);
      D.mod = 'yanlis'; y = await bildirimGonder(kod, env, id); assert.equal(await y.text(), 'OK'); assert.equal(K.oku('siparis:' + NO).odeme_durum, 'kontrol', kod + ' yanlış tutar');
      await sifirla(K); D.mod = 'odendi'; const b2 = await baslat(kod, env, K);
      y = await bildirimGonder(kod, env, b2.den.id); assert.equal(await y.text(), 'OK');
      const o = K.oku('siparis:' + NO); assert.equal(o.odeme_durum, 'odendi'); assert.equal(o.odeme_bilgi.dogrulama, 'bildirim');
      const n = o.gecmis.length; await bildirimGonder(kod, env, b2.den.id); assert.equal(K.oku('siparis:' + NO).gecmis.length, n);
    });
  }
});

test('Lidio bildirimi ham gövde + başlıkla: sahte/eksik imza 403, gövde değişirse 403; geçerli imza öder; bekle bildirimi kayda yazılmaz', async () => {
  const { K, env } = ortam('lidio'), D = { mod: 'bekle' };
  await agIle((u, g) => P.lidio.ag(u, g, D), async () => {
    const b = await baslat('lidio', env, K), id = b.den.id;
    let y = await bildirimGonder('lidio', env, id, { imza: 'sahte' }); assert.equal(y.status, 403);
    const x = P.lidio.bildirim(id); y = await ist(env, '/odeme/bildirim/lidio', { method: 'POST', body: x.govde.replace(id, id + '9'), headers: x.basliklar }); assert.equal(y.status, 403);
    // JSON gövdedeki boşluk bile imzayı değiştirir: katman gövdeyi yeniden üretmez, ham metni verir
    const ham = '{ "processInfo": { "orderId": "' + id + '" } }'; y = await ist(env, '/odeme/bildirim/lidio', { method: 'POST', body: ham, headers: { ParametersHash: createHash('sha256').update(ham + AY.lidio.api_sifre).digest('base64') } });
    assert.equal(y.status, 200); assert.equal(K.oku('siparis:' + NO).odeme_durum, undefined, 'bekle: ödendi sayılmaz'); assert.equal(K.oku('siparis:' + NO).gecmis, undefined, 'bekle: kayda yazılmaz');
    D.mod = 'odendi'; y = await bildirimGonder('lidio', env, id); assert.equal(await y.text(), 'OK'); assert.equal(K.oku('siparis:' + NO).odeme_durum, 'odendi');
  });
});

// K-17: imzası tutmayan dönüş verisi yok sayılır; karar sunucu sorgusuyla. Sorgu ödenmemiş derse red, Paynkolay'da sorgu kaydı
// varken imzasız dönüş "kontrol" olur (CompletePayment imzasız dönüşle çağrılmaz). Sahte imza hiçbir durumda ödetmez.
test('Tosla ve Paynkolay: sahte dönüş imzası ödetmez; Tosla sorgu ödenmemiş → red, Paynkolay sorguda kayıt var → kontrol', async () => {
  for (const kod of ['tosla', 'paynkolay']) {
    const { K, env } = ortam(kod), D = { mod: 'odendi' };
    await agIle((u, g) => P[kod].ag(u, g, D), async (istekler) => {
      const b = await baslat(kod, env, K); if (kod === 'tosla') D.mod = 'red';
      const y = await donus(kod, env, b.den.id, { mod: 'odendi' }, { sahte: true }), h = await y.text();
      assert.notEqual(K.oku('siparis:' + NO).odeme_durum, 'odendi');
      if (kod === 'tosla') assert.match(h, /Ödeme tamamlanamadı/);
      else { assert.match(h, /kontrol ediliyor/); assert.ok(!istekler.some((i) => /CompletePayment/.test(i.u)), 'imzasız dönüşle CompletePayment çağrılmaz'); }
    });
  }
});

test('Moka United: sahte dönüş hash’i + ödenmemiş sorgu → red; Tami/EsnekPOS uydurma imza tek başına ödetmez', async () => {
  for (const kod of ['moka-united', 'tami', 'esnekpos']) {
    const { K, env } = ortam(kod), D = { mod: 'odendi' };
    await agIle((u, g) => P[kod].ag(u, g, D), async () => {
      const b = await baslat(kod, env, K); D.mod = 'red';
      const x = P[kod].donus(b.den.id, { mod: 'odendi' }); if (kod === 'moka-united') x.govde.hashValue = 'sahte';
      const y = await ist(env, '/odeme/donus/' + kod + x.yol, { method: 'POST', body: new URLSearchParams(x.govde) });
      assert.notEqual(K.oku('siparis:' + NO).odeme_durum, 'odendi', kod); assert.match(await y.text(), /tamamlanamadı|kontrol/);
    });
  }
});

// ---------- 'bekle' ----------
test('bekle (Lidio, Sipay, QNB Pay): ödendi sayılmaz, sayfa sayaçla yenilenir; süre dolunca kontrol; sonra dönüş/bildirim/panel sorgusu tamamlar', async () => {
  for (const kod of ['lidio', 'sipay', 'qnbpay']) {
    const { K, env } = ortam(kod), D = { mod: 'bekle' };
    await agIle((u, g) => P[kod].ag(u, g, D), async () => {
      const b = await baslat(kod, env, K), id = b.den.id;
      let y = await donus(kod, env, id, D), h = await y.text();
      assert.match(h, /kontrol ediliyor/); assert.match(h, /http-equiv="refresh" content="5;url=[^"]*b=1"/); assert.equal(K.oku('siparis:' + NO).odeme_durum, undefined);
      y = await donus(kod, env, id, D, { b: 24 }); h = await y.text(); assert.doesNotMatch(h, /http-equiv="refresh"/);
      let o = K.oku('siparis:' + NO); assert.equal(o.odeme_durum, 'kontrol'); assert.match(o.pos_son.banka_mesaj, /bekleniyor/);
      const n = o.gecmis.length; await donus(kod, env, id, D, { b: 24 }); assert.equal(K.oku('siparis:' + NO).gecmis.length, n, 'kontrol tekrar yazılmaz');
      D.mod = 'odendi';
      if (kod === 'sipay') { const x = await panel(env, 'POST', '/pos/sorgu', { islem: id }); assert.equal(x.durum, 200); assert.equal(x.d.data.tamamlandi, true); assert.match(K.oku('siparis:' + NO).odeme_bilgi.dogrulama, /panel/); }
      else if (kod === 'lidio') { y = await bildirimGonder(kod, env, id); assert.equal(await y.text(), 'OK'); }
      else { y = await donus(kod, env, id, D); assert.ok((await y.text()).includes('/odeme/sonuc')); }
      o = K.oku('siparis:' + NO); assert.equal(o.odeme_durum, 'odendi', kod); assert.equal(o.durum, 'yeni');
    });
  }
});

test('tahsilat: bekle süresi dolan deneme kontrol olur, tahsil sayfası tekrar ödetmez; bildirimle tamamlanır', async () => {
  const ID = 'TH777TABC', { K, env } = ortam('lidio', { 'tahsilat:777': { id: 777, tutar: TUTAR, durum: 'bekliyor', deneme: [{ id: ID, t: '2026-01-01T00:00:00.000Z', s: 'lidio', sakla: { systemTransId: 'ST1' } }] } }), D = { mod: 'bekle' };
  await agIle((u, g) => P.lidio.ag(u, g, D), async () => {
    await ist(env, '/tahsilat/donus/lidio?n=' + ID + '&b=24'); assert.equal(K.oku('tahsilat:777').durum, 'kontrol'); assert.equal(K.oku('tahsilat:777').bekle_islem, ID);
    assert.equal(D.stid, 'ST1');
    const s = await ist(env, '/tahsil/777/' + (await pos.odemeAnahtari(env, 'tahsil-777'))); assert.match(await s.text(), /kontrol ediliyor/);
    D.mod = 'odendi'; const y = await bildirimGonder('lidio', env, ID); assert.equal(await y.text(), 'OK');
    assert.equal(K.oku('tahsilat:777').durum, 'odendi'); assert.equal(K.oku('tahsilat:777').bekle_islem, undefined);
  });
});

// ---------- kart sunucuda: güvenlik ----------
test('kart sunucuda (Moka): kart doğrulanır; geçersiz kart 422 ve sağlayıcıya gitmez; hata metninde kart yok; başka kaynaktan POST 403', async () => {
  const { K, env } = ortam('moka-united'), D = { mod: 'odendi' };
  await agIle((u, g) => P['moka-united'].ag(u, g, D), async (istekler) => {
    const t = await pos.odemeAnahtari(env, NO);
    let r = await ist(env, '/odeme/3d/siparis', { method: 'POST', body: kartForm(t, { ...KART, no: '4111111111111112' }) });
    assert.equal(r.status, 422); assert.equal(istekler.length, 0); assert.ok(!(await r.text()).includes('4111111111111112'));
    r = await ist(env, '/odeme/3d/siparis', { method: 'POST', body: kartForm(t), headers: { Origin: 'https://kotu.test' } }); assert.equal(r.status, 403); assert.equal(istekler.length, 0);
    r = await ist(env, '/odeme/3d/siparis', { method: 'POST', body: kartForm('0'.repeat(24)) }); assert.equal(r.status, 404);
    D.mokaHata = true; r = await ist(env, '/odeme/3d/siparis', { method: 'POST', body: kartForm(t) });
    const h = await r.text(); assert.match(h, /Ödeme başlatılamadı/); assert.ok(!h.includes(KART.no), 'hata metninde kart numarası yok'); assert.match(h, /••••/);
    assert.equal(istekler.at(-1).g.PaymentDealerRequest.CardNumber, KART.no, 'kart yalnız sağlayıcıya iletildi');
    assert.equal(istekler.at(-1).g.PaymentDealerRequest.InstallmentNumber, 1, 'tek çekim (Moka: 1)');
    const m = kvMetni(K); assert.ok(!m.includes(KART.no) && !m.includes(KART.cvv + '"'));
    // JSON yolu kart istemeyen başlatmada kartSunucuda sağlayıcıyı atlar (kart istenmeden yönlendirme yapılmaz)
    const x = await ist(env, '/api/odeme/baslat', { method: 'POST', body: JSON.stringify({ no: NO, t }) }); assert.equal(x.status, 502);
  });
});

test('kart yardımcıları: kartDogrula, saklaTemiz kart içeren değeri atar, kartsiz maskeler', () => {
  assert.deepEqual(kartDogrula({ ad: 'Ali Veli', no: '4111 1111 1111 1111', ay: '1', yil: '30', cvv: '123' }), { ad: 'Ali Veli', no: '4111111111111111', ay: '01', yil: '2030', cvv: '123' });
  for (const k of [{ ...KART, no: '1234' }, { ...KART, ay: '13' }, { ...KART, yil: '20' }, { ...KART, cvv: '1' }, { ...KART, ad: 'A' }, null]) assert.equal(kartDogrula(k), null);
  assert.deepEqual(saklaTemiz({ codeForHash: 'ABCD-1', kopya: 'x' + KART.no, n: 5, nesne: { a: 1 } }, KART), { codeForHash: 'ABCD-1', n: 5 });
  assert.equal(saklaTemiz('metin'), null);
  assert.equal(kartsiz('Kart 4111 1111 1111 1111 reddedildi'), 'Kart •••• reddedildi');
});

// ---------- tarayıcı yardımcısı: QNB ay/yıl ve kart sunucuda formu ----------
function tarayici() {
  const formlar = [];
  const el = (tag) => { const e = { tag, children: [], attrs: {}, style: {}, appendChild(c) { this.children.push(c); }, setAttribute(a, b) { this.attrs[a] = b; }, submit() { this.gonderildi = true; }, remove() {} }; if (tag === 'form') formlar.push(e); return e; };
  const document = { createElement: el, body: el('body'), getElementById: () => null };
  const window = { document, location: { href: '' } }; window.window = window;
  vm.runInNewContext(ODEME_ISTEMCI_JS, { window, document, fetch: async () => ({ ok: true, json: async () => ({}) }), Promise, String, Object });
  const alanlar = (f) => Object.fromEntries(f.children.map((i) => [i.name, i.value]));
  return { window, formlar, alanlar };
}
test('teOdemeGit: QNB kartAlanlari ay/yıl ayrı (kartYil 4 → 20YY); eski {skt} biçimi aynen', () => {
  const { window, formlar, alanlar } = tarayici();
  window.teOdemeGit({ tip: 'form', gateway: 'https://test.qnbpay.com.tr/ccpayment/api/paySmart3D', inputs: { total: '1234.50' }, kartAlanlari: { ad: 'cc_holder_name', no: 'cc_no', ay: 'expiry_month', yil: 'expiry_year', cvv: 'cvv' }, kartYil: 4 }, { ad: 'Ali Veli', no: KART.no, skt: '0130', cvv: '715' });
  assert.deepEqual(alanlar(formlar[0]), { total: '1234.50', cc_holder_name: 'Ali Veli', cc_no: KART.no, expiry_month: '01', expiry_year: '2030', cvv: '715' }); assert.equal(formlar[0].gonderildi, true);
  window.teOdemeGit({ tip: 'form', gateway: 'https://x.test/p', inputs: {}, kartAlanlari: { ad: 'A', no: 'N', skt: 'E', cvv: 'C' } }, { ad: 'Ali Veli', no: KART.no, skt: '0130', cvv: '715' });
  assert.deepEqual(alanlar(formlar[1]), { A: 'Ali Veli', N: KART.no, E: '0130', C: '715' });
});
test('teKartliOde: kart sunucuda ise kendi formuyla POST /odeme/3d/<tur>; kart alanları ayrı ay/yıl', async () => {
  const { window, formlar, alanlar } = tarayici();
  await window.teKartliOde({ sunucu: true, tur: 'tahsilat', adres: '/api/tahsilat/baslat', govde: { id: 77, t: 'abc' } }, { ad: 'Ali Veli', no: KART.no, skt: '0130', cvv: '715' });
  assert.equal(formlar[0].action, '/odeme/3d/tahsilat'); assert.equal(formlar[0].method, 'POST');
  assert.deepEqual(alanlar(formlar[0]), { id: '77', t: 'abc', kart_ad: 'Ali Veli', kart_no: KART.no, kart_ay: '01', kart_yil: '2030', kart_cvv: '715' });
});

// ---------- tek çekim, KV biçimi, panel ----------
test('tek çekim: KV’de taksitAcik olsa da adaptöre gitmez; taksitli "odendi" kontrol olur', async () => {
  const { K, env } = ortam('tosla', { 'odeme:saglayici:tosla': { ...AY.tosla, taksitAcik: true, azamiTaksit: 12 } }), D = { mod: 'odendi' };
  await agIle((u, g) => P.tosla.ag(u, g, D), async (istekler) => {
    await baslat('tosla', env, K); assert.equal(istekler[0].g.installmentCount, 0);
  });
  const mk = ortam('moka-united'), D2 = { mod: 'odendi' };
  await agIle((u, g) => { const y = P['moka-united'].ag(u, g, D2); if (y && y.Data && y.Data.PaymentDetail) y.Data.PaymentDetail.InstallmentNumber = 3; return y; }, async () => {
    const b = await baslat('moka-united', mk.env, mk.K); await donus('moka-united', mk.env, b.den.id, D2);
    const o = mk.K.oku('siparis:' + NO); assert.equal(o.odeme_durum, 'kontrol'); assert.match(o.pos_son.banka_mesaj, /taksit/);
  });
});

test('KV: tüm sağlayıcılar "odeme:saglayici:<kod>"; panel kaydı oraya yazılır, select (hash sürümü) seçenekleri gelir ve doğrulanır', async () => {
  for (const S of SAGLAYICILAR) assert.ok(S.kv === undefined || S.kv === 'odeme:saglayici:' + S.kod, S.kod + ': ' + S.kv);
  const { K, env } = ortam('sipay');
  const { d } = await panel(env, 'GET', '/pos/altyapi');
  const sp = d.data.saglayicilar.find((x) => x.kod === 'sipay'), hs = sp.alanlar.find((z) => z.ad === 'hash_surumu');
  assert.deepEqual(hs.secenekler.map((s) => s.deger), ['', 'v1', 'v2']); assert.ok(sp.alanlar.some((z) => z.ad === 'webhook_anahtari'));
  const mk = d.data.saglayicilar.find((x) => x.kod === 'moka-united'); assert.equal(mk.kartSunucuda, true); assert.equal(mk.kartAlani, true);
  let x = await panel(env, 'PUT', '/pos/altyapi/qnbpay', { merchant_key: 'm', app_id: 'a', app_secret: 's', hash_surumu: 'v1', taksitAcik: true });
  assert.equal(x.durum, 200); assert.equal(K.oku('odeme:saglayici:qnbpay').hash_surumu, 'v1'); assert.equal(K.oku('odeme:saglayici:qnbpay').taksitAcik, undefined);
  assert.equal(K.oku('ayar:odeme:qnbpay'), null);
  x = await panel(env, 'PUT', '/pos/altyapi/qnbpay', { hash_surumu: 'v9' }); assert.equal(x.durum, 422);
  assert.ok(!JSON.stringify(d).includes(AY.sipay.app_secret), 'gizli alan panele dönmez');
});

test('Ziraat varsayılan: /odeme/3d yolu ve yeni sağlayıcı uçları devreye girmez (null → pos.js)', async () => {
  const K = kv({ 'ayar:pos': ZIRAAT_AYAR, 'odeme:saglayici:moka-united': AY['moka-united'], ['siparis:' + NO]: SIPARIS(NO) }), env = ENV(K);
  await agIle(() => { throw new Error('ağ isteği yapılmamalı'); }, async () => {
    const t = await pos.odemeAnahtari(env, NO);
    assert.equal(await ist(env, '/odeme/3d/siparis', { method: 'POST', body: kartForm(t) }), null);
    assert.equal(await ist(env, '/api/odeme/durum'), null);
    assert.equal(await ist(env, '/api/odeme/baslat', { method: 'POST', body: JSON.stringify({ no: NO, t }) }), null);
  });
  assert.equal(K.oku('siparis:' + NO).pos_deneme, undefined); assert.deepEqual(K.oku('ayar:pos'), ZIRAAT_AYAR);
});

test('Paynkolay iade: panelden isteğe bağlı ref ve tarih adaptöre geçer (liste sorgusu yapılmaz)', async () => {
  const odenmis = SIPARIS(NO, { durum: 'yeni', odeme_durum: 'odendi', pos_deneme: [{ id: NO + 'TPK', s: 'paynkolay' }], odeme_bilgi: { islem: NO + 'TPK', saglayici: 'Paynkolay', saglayici_kod: 'paynkolay', ref: 'REF1' } });
  const { env } = ortam('paynkolay', { ['siparis:' + NO]: odenmis }), D = { mod: 'odendi' };
  await agIle((u, g) => P.paynkolay.ag(u, g, D), async (istekler) => {
    const x = await panel(env, 'POST', '/pos/iade', { no: NO, tutar: 10, ref: 'REF9', tarih: '2026-12-01' });
    assert.equal(x.durum, 200); assert.equal(istekler.length, 1); assert.deepEqual([D.pkIade.referenceCode, D.pkIade.trxDate, D.pkIade.amount], ['REF9', '2026.12.01', '10.00']);
  });
});
