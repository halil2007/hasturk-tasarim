// Güvenlik denetimi (ödeme katmanı) düzeltmelerinin testleri:
//  1) odeme-akis:sticky-red-from-unauthenticated-return — "red" kesin değil: dönüş, mutabakat, iptal öncesi ve yeni deneme öncesi yeniden
//     sorar; sağlayıcı "bulunamadı" derse "bekle" (red değil); Sipay/QNB'de imzasız ?d=f başarısızlık sayılmaz.
//  2) odeme-paynkolay:signed-failure-not-bound-to-order — imzalı başarısız dönüş yalnız CLIENT_REFERENCE_CODE bu denemeyse "red".
//  3) odeme-lidio:notification-amount-requested-and-no-currency — bildirimde işlenen tutar ve TRY denetlenir.
// Sahte ağ kullanılır; gerçek istek yapılmaz. Ziraat (pos.js, ayar:pos) değişmez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { kv, j, ZIRAAT_AYAR, SIPARIS, ENV } from './ortak.mjs';
import { ctxOlustur } from './_sahte.mjs';
import { odenmeyenKartIptal } from '../../src/tohumexpress/siparis-api.js';
import tosla from '../../src/tohumexpress/odeme/tosla.js';
import moka, { donusHash } from '../../src/tohumexpress/odeme/moka-united.js';
import paratika from '../../src/tohumexpress/odeme/paratika.js';
import sipay from '../../src/tohumexpress/odeme/sipay.js';
import qnbpay from '../../src/tohumexpress/odeme/qnbpay.js';
import esnekpos from '../../src/tohumexpress/odeme/esnekpos.js';
import tami from '../../src/tohumexpress/odeme/tami.js';
import pk, { DONUS_ALANLARI } from '../../src/tohumexpress/odeme/paynkolay.js';
import ld, { bildirimImzasi } from '../../src/tohumexpress/odeme/lidio.js';

const akis = await import('../../src/tohumexpress/odeme/akis.js');
const pos = await import('../../src/tohumexpress/pos.js');
const NO = 1051234, TUTAR = 1234.5;
const TOSLA = { aktif: true, test: false, client_id: '1000000001', api_kullanici: 'TEST_API_USER', api_sifre: 'test-api-pass' };
const MUSTERI = { musteri: { ad: 'Test Müşteri', eposta: 'musteri@example.com', tel: '05001112233' } };
const eski = (dk) => new Date(Date.now() - dk * 60e3).toISOString();

function ortam(ek = {}) {
  const K = kv({ 'ayar:pos': ZIRAAT_AYAR, 'odeme:altyapi': { kart: 'tosla', yedek: null }, 'odeme:saglayici:tosla': TOSLA, ['siparis:' + NO]: SIPARIS(NO, MUSTERI), ...ek });
  return { K, env: ENV(K) };
}
// Tosla sahte ağı: durum(orderId) → 'odendi' | 'red' | 'yok' (sorguda sipariş yok)
async function agIle(durum, fn) {
  const eskiF = globalThis.fetch, istekler = [];
  globalThis.fetch = async (u, o = {}) => {
    u = String(u); let g = {}; try { g = JSON.parse(o.body); } catch (e) {}
    istekler.push({ u, g });
    let y = null;
    if (u.endsWith('/threeDPayment')) y = { ThreeDSessionId: 'SESS' + istekler.length, Code: 0 };
    else if (u.endsWith('/inquiry')) { const d = durum(g.orderId); y = d === 'odendi' ? { OrderId: g.orderId, OrderStatus: 1, Amount: Math.round(TUTAR * 100), TransactionId: 'TX-' + g.orderId } : d === 'yok' ? { Code: 99, Message: 'Siparis bulunamadi' } : { OrderId: g.orderId, OrderStatus: 0, Amount: 0 }; }
    return new Response(y == null ? 'yok' : JSON.stringify(y), { status: y == null ? 404 : 200 });
  };
  try { return await fn(istekler); } finally { globalThis.fetch = eskiF; }
}
const H = { 'CF-Connecting-IP': '85.34.78.112' };
const ist = (env, yol, init = {}) => akis.odemeYeniIstek(new Request('https://site.test' + yol, { ...init, headers: { ...H, ...(init.headers || {}) } }), env, new URL('https://site.test' + yol).pathname, j, { waitUntil: () => {} });
const donus = (env, id) => ist(env, '/odeme/donus/tosla/' + encodeURIComponent(id));
const sp = (K) => K.oku('siparis:' + NO);

// ---------- 1) yapışkan red ----------
test('akis: 3D bitmeden gelen kimliksiz dönüş (sorguda sipariş yok) red yazdırmaz; müşteri dönünce ödeme tamamlanır', async () => {
  const A = NO + 'TA1', { K, env } = ortam({ ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(1), s: 'tosla' }] }) });
  let d = 'yok';
  await agIle(() => d, async () => {
    const h = await (await donus(env, A)).text();
    assert.match(h, /kontrol ediliyor/); assert.equal(sp(K).pos_deneme[0].bitti, undefined, 'red yazılmadı');
    d = 'odendi';
    assert.match(await (await donus(env, A)).text(), /alındı/);
    assert.equal(sp(K).odeme_durum, 'odendi'); assert.equal(sp(K).odeme_bilgi.islem, A);
  });
});

test('akis: red yazılmış deneme saatlik mutabakatta yeniden sorulur ve ödendi ise tamamlanır; red kalırsa yeniden yazılmaz', async () => {
  const A = NO + 'TA1', { K, env } = ortam({ ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(30), s: 'tosla', bitti: 'red' }] }) });
  let ozet = await agIle(() => 'red', () => akis.odemeMutabakat(env, null));
  assert.equal(ozet.sorgu, 1); assert.equal(ozet.sonuclar.length, 0, 'zaten red: yazılmadı'); assert.equal(sp(K).pos_deneme[0].bitti, 'red');
  ozet = await agIle((id) => (id === A ? 'odendi' : 'red'), () => akis.odemeMutabakat(env, null));
  assert.equal(ozet.sonuclar[0].sonuc, 'odendi'); assert.equal(sp(K).odeme_durum, 'odendi'); assert.equal(sp(K).pos_deneme[0].bitti, 'odendi');
  assert.match(sp(K).odeme_bilgi.dogrulama, /mutabakat/);
  // 24 saatten eski red deneme sorulmaz
  const B = NO + 'TB2', o2 = ortam({ ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: B, t: eski(1500), s: 'tosla', bitti: 'red' }] }) });
  assert.equal((await agIle(() => 'odendi', () => akis.odemeMutabakat(o2.env, null))).sorgu, 0);
});

test('akis: otomatik iptal öncesi red deneme yeniden sorulur; ödenmişse sipariş iptal edilmez, gerçekten red ise iptal edilir', async () => {
  const A = NO + 'TA1', { K, env } = ortam({ ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, tarih: eski(180), kalemler: [], pos_deneme: [{ id: A, t: eski(180), s: 'tosla', bitti: 'red' }] }) });
  await agIle(() => 'odendi', () => odenmeyenKartIptal(env, {}, akis.odemeIptalOncesi));
  assert.equal(sp(K).odeme_durum, 'odendi'); assert.notEqual(sp(K).durum, 'iptal');
  const o2 = ortam({ ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, tarih: eski(180), kalemler: [], pos_deneme: [{ id: A, t: eski(180), s: 'tosla', bitti: 'red' }] }) });
  await agIle(() => 'red', () => odenmeyenKartIptal(o2.env, {}, akis.odemeIptalOncesi));
  assert.equal(o2.K.oku('siparis:' + NO).durum, 'iptal');
});

test('akis: yeni deneme açmadan önce red yazılmış son deneme yeniden sorulur; ödenmişse yeni deneme açılmaz (409)', async () => {
  const A = NO + 'TA1', { K, env } = ortam({ ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(5), s: 'tosla', bitti: 'red' }] }) });
  const t = await pos.odemeAnahtari(env, NO);
  const r = await agIle(() => 'odendi', () => ist(env, '/api/odeme/baslat', { method: 'POST', body: JSON.stringify({ no: NO, t }) }));
  assert.equal(r.status, 409); assert.equal(sp(K).odeme_durum, 'odendi'); assert.equal(sp(K).pos_deneme.length, 1, 'yeni deneme yok');
});

// Adaptörler: "bulunamadı / tamamlanmadı" → bekle (red değil)
test('adaptörler: sorguda işlem yoksa "bekle" (Tosla, Moka, Paratika, EsnekPOS, Tami)', async () => {
  let { ctx } = ctxOlustur(() => ({ govde: { Code: 99, Message: 'Siparis bulunamadi' } }));
  assert.equal((await tosla.sonuc(ctx, TOSLA, { islemNo: 'S100', tutar: 150.5, govde: {} })).durum, 'bekle');
  ({ ctx } = ctxOlustur(() => ({ govde: { ResultCode: 'Success', Data: { PaymentDetail: null } } })));
  const MA = { test: true, bayi: '0000', kullanici: 'k', sifre: 's' };
  assert.equal((await moka.sonuc(ctx, MA, { islemNo: 'S100', tutar: 150.5, govde: {} })).durum, 'bekle');
  // Moka: imzalı başarısızlık (F hash'i; sabit zamanlı karşılaştırma) yine red
  const f = await donusHash('ABC-GUID', 'F');
  assert.equal((await moka.sonuc(ctx, MA, { islemNo: 'S100', tutar: 150.5, govde: { hashValue: f.toUpperCase() }, sakla: { codeForHash: 'ABC-GUID' } })).durum, 'red');
  ({ ctx } = ctxOlustur(() => ({ govde: { responseCode: '00', transactionList: [] } })));
  const PA = { merchant: 'M', kullanici: 'U', sifre: 'P' };
  assert.equal((await paratika.sonuc(ctx, PA, { islemNo: 'M1', tutar: 1, govde: { responseCode: '99' } })).durum, 'bekle', 'imzasız başarısız dönüş red yazdırmaz');
  ({ ctx } = ctxOlustur(() => ({ govde: { responseCode: '00', transactionList: [{ transactionType: 'SALE', transactionStatus: 'DECLINED', pgTranErrorCode: '05' }] } })));
  assert.equal((await paratika.sonuc(ctx, PA, { islemNo: 'M1', tutar: 1, govde: {} })).durum, 'red', 'sorguda reddedilmiş satış → red');
  ({ ctx } = ctxOlustur(() => ({ govde: { STATUS: 'FAILURE', RETURN_CODE: '99', RETURN_MESSAGE: 'Islem bulunamadi' } })));
  assert.equal((await esnekpos.sonuc(ctx, { merchant: 'M', merchant_key: 'K' }, { islemNo: 'S100', tutar: 150.5, govde: {} })).durum, 'bekle');
  ({ ctx } = ctxOlustur(() => ({ govde: { success: false, errorCode: '4040', errorMessage: 'Siparis bulunamadi' } })));
  const TA = { test: true, merchant_id: '1', terminal_id: '1', secret_key: 's', kid: 'k', k: 'a2V5' };
  assert.equal((await tami.sonuc(ctx, TA, { islemNo: 'S100', tutar: 150.5, govde: {}, sorgu: new URLSearchParams('d=f') })).durum, 'bekle');
});

test('Sipay/QNB: imzasız ?d=f başarısızlık sayılmaz (checkstatus bulunamadı/bekliyor → bekle); checkstatus başarısız derse red', async () => {
  const SA = { test: true, merchant_key: '$2y$10$ORNEK', app_id: 'id', app_secret: 'sec', hash_surumu: 'v2' };
  const ag = (cs) => ctxOlustur((k) => (k.url.endsWith('/api/token') ? { govde: { status_code: 100, data: { token: 'T', is_3d: 4 } } } : k.url.endsWith('/api/checkstatus') ? { govde: cs } : null)).ctx;
  for (const S of [sipay, qnbpay]) {
    const df = new URLSearchParams('d=f');
    assert.equal((await S.sonuc(ag({ status_code: 41, status_description: 'Invoice not found' }), SA, { islemNo: 'S100', tutar: 150.5, govde: {}, sorgu: df })).durum, 'bekle', S.kod + ': bulunamadı');
    assert.equal((await S.sonuc(ag({ status_code: 100, transaction_status: 'Pending', invoice_id: 'S100' }), SA, { islemNo: 'S100', tutar: 150.5, govde: {}, sorgu: df })).durum, 'bekle', S.kod + ': bekliyor');
    assert.equal((await S.sonuc(ag({ status_code: 100, transaction_status: 'Unknown', invoice_id: 'S100' }), SA, { islemNo: 'S100', tutar: 150.5, govde: {}, sorgu: df })).durum, 'bekle', S.kod + ': belirsiz durum + d=f');
    assert.equal((await S.sonuc(ag({ status_code: 100, transaction_status: 'Failed', invoice_id: 'S100' }), SA, { islemNo: 'S100', tutar: 150.5, govde: {}, sorgu: new URLSearchParams() })).durum, 'red', S.kod + ': sorgu başarısız');
  }
});

// ---------- 2) Paynkolay imzalı başarısızlık siparişe bağlı ----------
const PNA = { test: true, sx: 'SX-SATIS', secret: 'gizli-anahtar', list_sx: 'SX-LISTE', iptal_sx: 'SX-IPTAL' };
const pnkDonus = (o = {}) => {
  const p = { MERCHANT_NO: '400', REFERENCE_CODE: 'REF9', AUTH_CODE: '', RESPONSE_CODE: '0', USE_3D: 'true', RND: '03-12-2026 10:00:05', INSTALLMENT: '1', AUTHORIZATION_AMOUNT: '150.50', CURRENCY_CODE: '949', CLIENT_REFERENCE_CODE: 'S100', ...o };
  return { ...p, hashDataV2: createHash('sha512').update([...DONUS_ALANLARI.map((k) => p[k]), PNA.secret].join('|')).digest('base64') };
};
test('Paynkolay: imzalı başarısız dönüş yalnız bu denemeye aitse red; başka denemenin gövdesi yok sayılır, karar sorguda', async () => {
  const bos = () => ({ govde: { RESPONSE_CODE: 2, TRANSACTION_LIST: [] } });
  let { ctx, istekler } = ctxOlustur(bos);
  assert.equal((await pk.sonuc(ctx, PNA, { islemNo: 'S100', tutar: 150.5, govde: pnkDonus() })).durum, 'red', 'kendi imzalı başarısızlığı');
  assert.equal(istekler.length, 0);
  // Saldırganın kendi denemesi (S999) için imzalı başarısız gövde kurbanın denemesine (S100) yapıştırılıyor
  ({ ctx, istekler } = ctxOlustur(bos));
  let r = await pk.sonuc(ctx, PNA, { islemNo: 'S100', tutar: 150.5, govde: pnkDonus({ CLIENT_REFERENCE_CODE: 'S999' }) });
  assert.equal(r.durum, 'bekle'); assert.ok(istekler.some((i) => /PaymentList$/.test(i.url)), 'sorgu yapıldı');
  // CLIENT_REFERENCE_CODE yoksa da bağlanamaz
  ({ ctx } = ctxOlustur(bos));
  const g = pnkDonus(); delete g.CLIENT_REFERENCE_CODE;
  assert.equal((await pk.sonuc(ctx, PNA, { islemNo: 'S100', tutar: 150.5, govde: g })).durum, 'bekle');
  // Sorguda bu denemenin başarılı kaydı varsa red değil kontrol (ödendi yalnız imzalı başarılı dönüşle)
  ({ ctx } = ctxOlustur(() => ({ govde: { RESPONSE_CODE: 2, TRANSACTION_LIST: [{ CLIENT_REFERENCE_CODE: 'S100', REFERENCE_CODE: 'REF1', AUTHORIZATION_AMOUNT: '150.50' }] } })));
  r = await pk.sonuc(ctx, PNA, { islemNo: 'S100', tutar: 150.5, govde: pnkDonus({ CLIENT_REFERENCE_CODE: 'S999' }) });
  assert.equal(r.durum, 'kontrol');
  // Sorguda bu denemenin tüm satırları başarısızsa red
  ({ ctx } = ctxOlustur(() => ({ govde: { RESPONSE_CODE: 2, TRANSACTION_LIST: [{ CLIENT_REFERENCE_CODE: 'S100', REFERENCE_CODE: 'REF1', STATUS: 'FAILED' }] } })));
  assert.equal((await pk.sonuc(ctx, PNA, { islemNo: 'S100', tutar: 150.5, govde: pnkDonus({ CLIENT_REFERENCE_CODE: 'S999' }) })).durum, 'red');
});

// ---------- 3) Lidio bildirimi: işlenen tutar ve para birimi ----------
const LA = { test: true, isyeri_kodu: 'ORNEK', api_key: 'MxS2S ornek', api_sifre: 'ornek-sifre' };
const ldDurum = (o = {}, p = {}) => ({ result: 'Success', paymentResult: 'Success', processInfo: { orderId: 'S100', totalAmountRequested: 150.5, totalAmountProcessed: 150.5, ...o },
  paymentList: [{ orderId: 'S100', systemTransId: 'ST1', currency: 'TRY', installmentCount: 1, fraudControlInfo: { fraudControlResult: 'RiskNotDetected', isAutoCancelled: false }, ...p }] });
const ldBildir = async (yanit) => {
  const { ctx } = ctxOlustur(() => ({ govde: yanit }));
  const ham = JSON.stringify({ processInfo: { orderId: 'S100' }, paymentResult: 'Success' });
  return ld.bildirim(ctx, LA, ham, new Headers({ ParametersHash: await bildirimImzasi(ham, LA.api_sifre) }));
};
test('Lidio bildirimi: işlenen tutar eksikse ya da para birimi TRY değilse tutar uyuşmaz (kontrol); dönüş yolu da aynı kuralı uygular', async () => {
  let r = await ldBildir(ldDurum());
  assert.equal(r.durum, 'odendi'); assert.equal(ld.bildirimTutarUyar(r, 150.5), true);
  r = await ldBildir(ldDurum({ totalAmountProcessed: 1.5 }));
  assert.equal(r.durum, 'odendi'); assert.equal(ld.bildirimTutarUyar(r, 150.5), false, 'kısmi işlenmiş tutar');
  r = await ldBildir(ldDurum({}, { currency: 'USD' }));
  assert.equal(ld.bildirimTutarUyar(r, 150.5), false, 'para birimi USD');
  r = await ldBildir(ldDurum({ totalAmountRequested: 1.5, totalAmountProcessed: 1.5 }));
  assert.equal(ld.bildirimTutarUyar(r, 150.5), false, 'istenen tutar farklı');
  // dönüş yolu
  let { ctx } = ctxOlustur(() => ({ govde: ldDurum({ totalAmountProcessed: 1.5 }) }));
  assert.equal((await ld.sonuc(ctx, LA, { islemNo: 'S100', tutar: 150.5, govde: {} })).durum, 'kontrol');
  ({ ctx } = ctxOlustur(() => ({ govde: ldDurum() })));
  assert.equal((await ld.sonuc(ctx, LA, { islemNo: 'S100', tutar: 150.5, govde: {} })).durum, 'odendi');
});

test('Lidio bildirimi akışta: işlenen tutar eksikse sipariş ödendi olmaz (kontrol)', async () => {
  const A = NO + 'TL1';
  const { K, env } = ortam({ 'odeme:altyapi': { kart: 'lidio', yedek: null }, 'odeme:saglayici:lidio': { aktif: true, test: false, ...LA, test: false }, ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(5), s: 'lidio' }] }) });
  const ham = JSON.stringify({ processInfo: { orderId: A }, paymentResult: 'Success' });
  const eskiF = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify(ldDurum({ orderId: A, totalAmountRequested: TUTAR, totalAmountProcessed: 1 }, { orderId: A })), { status: 200 });
  try {
    const y = await ist(env, '/odeme/bildirim/lidio', { method: 'POST', body: ham, headers: { 'Content-Type': 'application/json', ParametersHash: await bildirimImzasi(ham, LA.api_sifre) } });
    assert.equal(y.status, 200);
  } finally { globalThis.fetch = eskiF; }
  assert.notEqual(sp(K).odeme_durum, 'odendi'); assert.equal(sp(K).odeme_durum, 'kontrol');
});
