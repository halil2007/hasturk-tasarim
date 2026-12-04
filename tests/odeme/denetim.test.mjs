// Ödeme denetimi (4 bağımsız denetçi, birleşik bulgular) düzeltmelerinin testleri. Her bulgu için en az bir test; test adı bulgu
// kodunu taşır. Ziraat Katılım (pos.js, KV ayar:pos) hiçbir testte değişmez; Ziraat denemesi (s yok) olan kayıtlar yeni katmana girmez.
// Sahte ağ kullanılır; hiçbir gerçek istek yapılmaz. Kimlik bilgileri test değeridir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { kv, j, ZIRAAT_AYAR, SIPARIS, ENV } from './ortak.mjs';
import { ctxOlustur } from './_sahte.mjs';
import { saklaTemiz, yeniDurum, ayarBirlestir, saglayici, sonucDogrula, bildirimAl } from '../../src/tohumexpress/odeme/katman.js';
import { CSP_3D } from '../../src/tohumexpress/odeme/akis.js';
import { odenmeyenKartIptal, siparisDisa } from '../../src/tohumexpress/siparis-api.js';
import paytr, { bildirimHash } from '../../src/tohumexpress/odeme/paytr.js';
import iyzico, { webhookImzasi } from '../../src/tohumexpress/odeme/iyzico.js';
import paratika from '../../src/tohumexpress/odeme/paratika.js';
import sipay from '../../src/tohumexpress/odeme/sipay.js';
import qnbpay from '../../src/tohumexpress/odeme/qnbpay.js';
import { hashKeyCoz, sonKullanma, tokenOnbellekTemizle } from '../../src/tohumexpress/odeme/_ccpayment.js';
import moka, { ozelIp, ADRESLER } from '../../src/tohumexpress/odeme/moka-united.js';
import lidio, { bildirimImzasi } from '../../src/tohumexpress/odeme/lidio.js';
import pnk, { donusImzasiDogru as pnkImza, htmlTemizle, trTarih } from '../../src/tohumexpress/odeme/paynkolay.js';

const akis = await import('../../src/tohumexpress/odeme/akis.js');
const pos = await import('../../src/tohumexpress/pos.js');
const NO = 1051234, TUTAR = 1234.5;
const TOSLA = { aktif: true, test: false, client_id: '1000000001', api_kullanici: 'TEST_API_USER', api_sifre: 'test-api-pass' };
const PAYTR = { aktif: true, test: false, merchant_id: '123456', merchant_key: 'TESTKEY0123456789', merchant_salt: 'TESTSALT0123456789' };
const MUSTERI = { musteri: { ad: 'Test Müşteri', eposta: 'musteri@example.com', tel: '05001112233' } };

// ---------- ortam ----------
function ortam(kod = 'tosla', ek = {}) {
  const K = kv({ 'ayar:pos': ZIRAAT_AYAR, 'odeme:altyapi': { kart: kod, yedek: null }, 'odeme:saglayici:tosla': TOSLA, 'odeme:saglayici:paytr': PAYTR, ['siparis:' + NO]: SIPARIS(NO, MUSTERI), ...ek });
  return { K, env: ENV(K) };
}
// Tosla sahte ağı: ODENMIS kümesindeki işlem no'ları sorguda "ödendi"; diğerleri ödenmemiş (OrderStatus 0)
async function agIle(ODENMIS, fn, ek = () => null) {
  const eski = globalThis.fetch, istekler = [];
  globalThis.fetch = async (u, o = {}) => {
    u = String(u); let g = {}; try { g = JSON.parse(o.body); } catch (e) { g = Object.fromEntries(new URLSearchParams(String(o.body || ''))); }
    istekler.push({ u, g });
    const y = (await ek(u, g)) ?? (u.endsWith('/threeDPayment') ? { ThreeDSessionId: 'SESS' + istekler.length, Code: 0 }
      : u.endsWith('/inquiry') ? (ODENMIS.has(g.orderId) ? { OrderId: g.orderId, OrderStatus: 1, Amount: Math.round(TUTAR * 100), TransactionId: 'TX-' + g.orderId } : { OrderId: g.orderId, OrderStatus: 0, Amount: 0 }) : null);
    return new Response(y == null ? 'yok' : JSON.stringify(y), { status: y == null ? 404 : 200 });
  };
  try { return await fn(istekler); } finally { globalThis.fetch = eski; }
}
const H = { 'CF-Connecting-IP': '85.34.78.112' };
const ist = (env, yol, init = {}, host = 'https://site.test') => akis.odemeYeniIstek(new Request(host + yol, { ...init, headers: { ...H, ...(init.headers || {}) } }), env, new URL(host + yol).pathname, j, { waitUntil: () => {} });
const panel = async (env, yontem, yol, govde, kim = { panel: true }) => { const r = await akis.odemeYeniApi(new Request('https://site.test/api/v1' + yol, { method: yontem, ...(govde ? { body: JSON.stringify(govde) } : {}) }), env, yol, j, kim); return r && { durum: r.status, d: await r.json() }; };
const baslat = async (env) => { const t = await pos.odemeAnahtari(env, NO); const r = await ist(env, '/api/odeme/baslat', { method: 'POST', body: JSON.stringify({ no: NO, t }) }); return { r, d: await r.json() }; };
const donus = (env, kod, id, init = {}) => ist(env, '/odeme/donus/' + kod + '/' + encodeURIComponent(id), init);
const sp = (K) => K.oku('siparis:' + NO);
const paytrBildirim = (env, b) => { b = { status: 'success', total_amount: String(Math.round(TUTAR * 100)), payment_amount: String(Math.round(TUTAR * 100)), ...b }; b.hash = createHmac('sha256', PAYTR.merchant_key).update(b.merchant_oid + PAYTR.merchant_salt + b.status + b.total_amount).digest('base64'); return ist(env, '/odeme/bildirim/paytr', { method: 'POST', body: new URLSearchParams(b) }); };
const disa = (o) => siparisDisa({ musteri: {}, fatura: {}, kalemler: [], ...o });
const eski = (dk) => new Date(Date.now() - dk * 60e3).toISOString();

// ---------- K-1 mükerrer ödeme ----------
test('K-1: başka denemeyle ödenmiş siparişte ikinci deneme de ödenmişse sağlayıcıya sorulur, MÜKERRER ÖDEME uyarısı bir kez yazılır', async () => {
  const A = NO + 'TA1', B = NO + 'TB2';
  const { K, env } = ortam('tosla', { ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(5), s: 'tosla' }, { id: B, t: eski(4), s: 'tosla' }] }) });
  await agIle(new Set([A, B]), async (istekler) => {
    assert.match(await (await donus(env, 'tosla', A)).text(), /alındı/);
    const q0 = istekler.filter((x) => x.u.endsWith('/inquiry')).length;
    const h = await (await donus(env, 'tosla', B)).text();
    assert.ok(istekler.filter((x) => x.u.endsWith('/inquiry')).length > q0, 'ikinci deneme sağlayıcıya soruldu');
    assert.match(h, /ikinci bir çekim/);
    const o = sp(K);
    assert.equal(o.odeme_bilgi.islem, A); assert.equal(o.odeme_durum, 'odendi');
    assert.equal(o.pos_uyari.length, 1); assert.equal(o.pos_uyari[0].tur, 'mukerrer'); assert.equal(o.pos_uyari[0].islem, B);
    assert.ok(o.gecmis.some((g) => g.m === 'MÜKERRER ÖDEME – iade gerekli (' + B + ', Tosla İşim)'));
    assert.equal(o.pos_deneme.find((d) => d.id === B).bitti, 'mukerrer');
    const n = o.gecmis.length; await donus(env, 'tosla', B); assert.equal(sp(K).gecmis.length, n, 'uyarı bir kez');
    assert.ok(disa(sp(K)).payment_warnings.some((w) => w.type === 'mukerrer' && w.transaction_id === B), 'API dışa aktarımında uyarı');
  });
});

test('K-1: PayTR bildirimi başka denemeyle ödenmiş siparişte mükerrer olarak kaydedilir; bildirime yine OK dönülür', async () => {
  const A = NO + 'TA1', B = NO + 'TB2';
  const { K, env } = ortam('paytr', { ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, durum: 'yeni', odeme_durum: 'odendi', odeme_bilgi: { islem: A, saglayici: 'PayTR', saglayici_kod: 'paytr' }, pos_deneme: [{ id: A, t: eski(5), s: 'paytr' }, { id: B, t: eski(4), s: 'paytr' }] }) });
  const y = await paytrBildirim(env, { merchant_oid: B }); assert.equal(await y.text(), 'OK');
  assert.equal(sp(K).pos_uyari[0].tur, 'mukerrer'); assert.equal(sp(K).odeme_bilgi.islem, A);
});

test('K-1: yeni deneme açmadan önce açık son deneme sorgulanır; ödenmişse sipariş tamamlanır ve yeni deneme açılmaz (409)', async () => {
  const A = NO + 'TA1';
  const { K, env } = ortam('tosla', { ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(3), s: 'tosla' }] }) });
  await agIle(new Set([A]), async (istekler) => {
    const { r, d } = await baslat(env);
    assert.equal(r.status, 409); assert.match(d.hata, /ödemesi alınmış/);
    assert.ok(!istekler.some((x) => x.u.endsWith('/threeDPayment')), 'yeni ödeme başlatılmadı');
    assert.equal(sp(K).odeme_durum, 'odendi'); assert.equal(sp(K).odeme_bilgi.islem, A); assert.equal(sp(K).pos_deneme.length, 1);
  });
});

// ---------- K-2 ----------
test('K-2: yeni sağlayıcının denemesi "kontrol"deyken yeniden ödeme başlatılamaz (409)', async () => {
  const A = NO + 'TA1';
  const { env } = ortam('tosla', { ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, odeme_durum: 'kontrol', pos_son: { islem: A }, pos_deneme: [{ id: A, t: eski(3), s: 'tosla' }] }) });
  await agIle(new Set(), async (istekler) => {
    const { r, d } = await baslat(env); assert.equal(r.status, 409); assert.match(d.hata, /kontrol ediliyor/); assert.equal(istekler.length, 0);
  });
});

// ---------- K-3 / K-4 kilit ve yeniden okuma ----------
test('K-3: kilit tutulurken bildirim 503 döner (sağlayıcı yeniden dener), dönüş sayfası bekler; iş bitince kilit silinir', async () => {
  const A = NO + 'TA1';
  const { K, env } = ortam('paytr', { ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(3), s: 'paytr' }] }), ['odeme-kilit:siparis:' + NO]: 'baska-istek' });
  let y = await paytrBildirim(env, { merchant_oid: A }); assert.equal(y.status, 503); assert.equal(sp(K).odeme_durum, undefined);
  K.m.delete('odeme-kilit:siparis:' + NO);
  y = await paytrBildirim(env, { merchant_oid: A }); assert.equal(await y.text(), 'OK'); assert.equal(sp(K).odeme_durum, 'odendi');
  assert.equal(K.m.has('odeme-kilit:siparis:' + NO), false, 'kilit silindi');
});

test('K-4: kayıt yazılmadan önce yeniden okunur; ödenmiş sipariş sonradan gelen "kontrol" ile geri çevrilmez', async () => {
  const A = NO + 'TA1', B = NO + 'TB2';
  const { K, env } = ortam('tosla', { ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(5), s: 'tosla' }, { id: B, t: eski(4), s: 'tosla' }] }) });
  const S = saglayici('tosla');
  // B'nin dönüşü doğrulanırken (eski nesne elde) A bildirim/dönüşle ödendi: sonucIsle kaydı yeniden okur ve odendi'yi korur
  const eskiKayit = sp(K);
  await akis.sonucIsle(env, null, { tur: 'siparis', k: 'siparis:' + NO, islemNo: A, S, r: { durum: 'odendi', onay: '1', ref: 'R', dogrulama: 'sorgu' }, origin: 'https://site.test' });
  const s = await akis.sonucIsle(env, null, { tur: 'siparis', k: 'siparis:' + NO, islemNo: B, S, r: { durum: 'kontrol', bankaMesaj: 'x' }, origin: 'https://site.test' });
  assert.equal(eskiKayit.odeme_durum, undefined); assert.equal(s.sonuc, 'odenmis'); assert.equal(sp(K).odeme_durum, 'odendi'); assert.equal(sp(K).odeme_bilgi.islem, A);
});

// ---------- K-5 ----------
test('K-5: tahsilat dönüşte "kontrol"e düşünce bekle_islem yazılır; panel sorgusu tamamlayabilir', async () => {
  const ID = 'TH77TABC', { K, env } = ortam('tosla', { 'tahsilat:77': { id: 77, tutar: TUTAR, durum: 'bekliyor', deneme: [{ id: ID, t: eski(3), s: 'tosla' }] } });
  await agIle(new Set(), async () => {
    // imzalı "00" dönüşü ama sorgu ödenmemiş: kontrol
    const A = TOSLA, p = { OrderId: ID, MdStatus: '1', BankResponseCode: '00', BankResponseMessage: '', HashParameters: 'ClientId,ApiUser,OrderId,MdStatus,BankResponseCode,BankResponseMessage' };
    p.Hash = createHash('sha512').update(A.api_sifre + A.client_id + A.api_kullanici + ID + '1' + '00' + '').digest('base64');
    await ist(env, '/tahsilat/donus/tosla/' + ID, { method: 'POST', body: new URLSearchParams(p) });
  }, (u) => (u.endsWith('/inquiry') ? { Code: 1, Message: 'Geçici hata' } : null)); // sorgu sonuç vermedi
  assert.equal(K.oku('tahsilat:77').durum, 'kontrol'); assert.equal(K.oku('tahsilat:77').bekle_islem, ID);
  await agIle(new Set([ID]), async () => {
    const x = await panel(env, 'POST', '/pos/sorgu', { islem: ID }); assert.equal(x.d.data.tamamlandi, true);
  });
  assert.equal(K.oku('tahsilat:77').durum, 'odendi'); assert.equal(K.oku('tahsilat:77').bekle_islem, undefined);
});

// ---------- K-6 ----------
test('K-6: kapalı (iptal edilmiş) siparişe dönüşte ödeme alınmışsa "kontrol" + "Sipariş kapalıyken ödeme alındı" kaydı', async () => {
  const A = NO + 'TA1', { K, env } = ortam('tosla', { ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, durum: 'iptal', pos_deneme: [{ id: A, t: eski(200), s: 'tosla' }] }) });
  await agIle(new Set([A]), async () => { assert.match(await (await donus(env, 'tosla', A)).text(), /kayda alındı/); });
  const o = sp(K); assert.equal(o.durum, 'iptal'); assert.equal(o.odeme_durum, 'kontrol'); assert.equal(o.pos_son.banka_mesaj, 'Sipariş kapalıyken ödeme alındı');
  assert.equal(o.pos_uyari[0].tur, 'kapali'); assert.ok(o.gecmis.some((g) => /Sipariş kapalıyken ödeme alındı/.test(g.m)));
});

test('K-6: otomatik iptal (cron) yeni sağlayıcı denemesinde önce sorgular; ödenmişse tamamlar, iptal etmez; Ziraat siparişinde davranış aynı', async () => {
  const A = NO + 'TA1', Z = 2051234;
  const { K, env } = ortam('tosla', {
    ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, tarih: eski(180), kalemler: [], pos_deneme: [{ id: A, t: eski(180), s: 'tosla' }] }),
    ['siparis:' + Z]: SIPARIS(Z, { tarih: eski(180), kalemler: [], pos_deneme: [{ id: Z + 'TZ', t: eski(180) }] }),
  });
  let cagri = 0; const once = async (e, k, o) => { cagri++; return akis.odemeIptalOncesi(e, k, o); };
  await agIle(new Set([A]), () => odenmeyenKartIptal(env, {}, once));
  assert.equal(cagri, 1, 'yalnız yeni sağlayıcı denemesi olan sipariş sorgulandı');
  assert.equal(sp(K).odeme_durum, 'odendi'); assert.equal(sp(K).durum, 'yeni');
  assert.equal(K.oku('siparis:' + Z).durum, 'iptal', 'Ziraat siparişi eskisi gibi iptal');
  // ödenmemiş ve 24 saatten eski: iptal edilir
  await K.put('siparis:' + NO, JSON.stringify(SIPARIS(NO, { ...MUSTERI, tarih: eski(1500), kalemler: [], pos_deneme: [{ id: A, t: eski(1500), s: 'tosla' }] })));
  await agIle(new Set(), () => odenmeyenKartIptal(env, {}, akis.odemeIptalOncesi));
  assert.equal(sp(K).durum, 'iptal');
});

// ---------- K-7 ----------
test('K-7: saatlik mutabakat son 24 saatteki ödenmemiş yeni sağlayıcı denemelerini tamamlar; Ziraat ve yeni (15 dk altı) denemelere dokunmaz; sorgu sınırı', async () => {
  const A = NO + 'TA1', Y = NO + 'TY9';
  const { K, env } = ortam('tosla', {
    ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(30), s: 'tosla' }, { id: Y, t: eski(2), s: 'tosla' }] }),
    'siparis:2051234': SIPARIS(2051234, { pos_deneme: [{ id: '2051234TZ', t: eski(30) }] }),
    'tahsilat:5': { id: 5, tutar: TUTAR, durum: 'bekliyor', deneme: [{ id: 'TH5TX', t: eski(60), s: 'tosla' }] },
  });
  const ozet = await agIle(new Set([A, 'TH5TX']), (istekler) => akis.odemeMutabakat(env, null).then((o) => ({ ...o, istekler })));
  assert.equal(ozet.sorgu, 2); assert.ok(!ozet.istekler.some((x) => x.g.orderId === Y || x.g.orderId === '2051234TZ'));
  assert.equal(sp(K).odeme_durum, 'odendi'); assert.match(sp(K).odeme_bilgi.dogrulama, /mutabakat/);
  assert.equal(K.oku('tahsilat:5').durum, 'odendi');
  assert.equal(K.oku('siparis:2051234').odeme_durum, undefined);
  const sinirli = await agIle(new Set(), () => akis.odemeMutabakat(ortam('tosla', { ['siparis:' + NO]: SIPARIS(NO, { pos_deneme: [{ id: 'a', t: eski(30), s: 'tosla' }, { id: 'b', t: eski(31), s: 'tosla' }, { id: 'c', t: eski(32), s: 'tosla' }] }) }).env, null, { azami: 2 }));
  assert.equal(sinirli.sorgu, 2, 'hız sınırı');
});

// ---------- K-8 ----------
test('K-8: test modundaki sağlayıcı vitrinde sunulmaz; test sonucu asla "odendi" olmaz (kontrol + TEST ödemesi); PayTR test_mode=1 canlıda kontrol', async () => {
  const { env } = ortam('tosla', { 'odeme:saglayici:tosla': { ...TOSLA, test: true } });
  assert.equal(await yeniDurum(env), null, 'vitrinde yok'); assert.equal(await ist(env, '/api/odeme/durum'), null);
  const A = NO + 'TA1', o2 = ortam('tosla', { 'odeme:saglayici:tosla': { ...TOSLA, test: true }, ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(3), s: 'tosla' }] }) });
  const { r } = await agIle(new Set([A]), () => sonucDogrula(o2.env, {}, 'tosla', { islemNo: A, tutar: TUTAR, govde: {} }));
  assert.equal(r.durum, 'kontrol'); assert.equal(r.test, true); assert.match(r.bankaMesaj, /TEST ödemesi/);
  // PayTR canlı ayarda test_mode=1 bildirimi
  const { K, env: e3 } = ortam('paytr', { ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(3), s: 'paytr' }] }) });
  const y = await paytrBildirim(e3, { merchant_oid: A, test_mode: '1' }); assert.equal(await y.text(), 'OK');
  assert.equal(sp(K).odeme_durum, 'kontrol'); assert.ok(sp(K).gecmis.some((g) => /TEST ödemesi/.test(g.m)));
});

// ---------- K-9 ----------
test('K-9: /odeme/sonuc ve /tahsilat/sonuc yeni sağlayıcı işlem no ile açılırsa yeni dönüşe yönlendirilir (Ziraat sorgusu yok); Ziraat işleminde null', async () => {
  const A = NO + 'TA1', { env } = ortam('tosla', { ['siparis:' + NO]: SIPARIS(NO, { pos_deneme: [{ id: A, t: eski(3), s: 'tosla' }, { id: NO + 'TZ', t: eski(3) }] }), 'tahsilat:5': { id: 5, tutar: 1, durum: 'bekliyor', deneme: [{ id: 'TH5TX', s: 'tosla' }] } });
  await agIle(new Set(), async (istekler) => {
    let r = await ist(env, '/odeme/sonuc?n=' + A); assert.equal(r.status, 303); assert.equal(r.headers.get('Location'), 'https://site.test/odeme/donus/tosla/' + A);
    r = await ist(env, '/tahsilat/sonuc?n=TH5TX'); assert.equal(r.status, 303); assert.equal(r.headers.get('Location'), 'https://site.test/tahsilat/donus/tosla/TH5TX');
    assert.equal(await ist(env, '/odeme/sonuc?n=' + NO + 'TZ'), null, 'Ziraat denemesi → pos.js');
    assert.equal(istekler.length, 0);
  });
});

// ---------- K-10 ----------
test('K-10: iade ağ hatası "belirsiz" kaydedilir; sonraki iade önce durum sorgusu ister (409) ve yönetici kararı olmadan gönderilmez; eşzamanlı iade kilidi', async () => {
  const A = NO + 'TA1', odenmis = SIPARIS(NO, { durum: 'yeni', odeme_durum: 'odendi', odeme_bilgi: { islem: A, saglayici: 'Tosla İşim', saglayici_kod: 'tosla', tarih: eski(60) }, pos_deneme: [{ id: A, s: 'tosla' }] });
  const { K, env } = ortam('tosla', { ['siparis:' + NO]: odenmis });
  let x = await agIle(new Set([A]), () => panel(env, 'POST', '/pos/iade', { no: NO, tutar: 10 }), (u) => { if (u.endsWith('/refund')) throw new Error('zaman aşımı'); return null; });
  assert.equal(x.durum, 502); assert.ok(x.d.belirsiz); assert.deepEqual(sp(K).pos_iade_belirsiz.tutar, 10); assert.equal(sp(K).pos_iade, undefined);
  let iadeSayisi = 0;
  x = await agIle(new Set([A]), () => panel(env, 'POST', '/pos/iade', { no: NO, tutar: 10 }), (u) => { if (u.endsWith('/refund')) { iadeSayisi++; return { BankResponseCode: '00' }; } return null; });
  assert.equal(x.durum, 409); assert.match(x.d.hata, /sonucu belirsiz/); assert.ok(x.d.belirsiz.sorgu); assert.equal(iadeSayisi, 0, 'yeniden iade gönderilmedi');
  x = await panel(env, 'POST', '/pos/iade', { no: NO, belirsiz: 'yapildi' });
  assert.equal(x.durum, 200); assert.equal(x.d.data.kaydedildi, true); assert.equal(sp(K).pos_iade[0].tutar, 10); assert.equal(sp(K).pos_iade_belirsiz, undefined);
  // eşzamanlı iade: kilit tutuluyorsa 409
  await K.put('odeme-kilit:iade:' + NO, 'baska');
  x = await panel(env, 'POST', '/pos/iade', { no: NO, tutar: 5 }); assert.equal(x.durum, 409); assert.match(x.d.hata, /başka bir iade/);
});

test('K-10: iade talebi (Moka/Sipay 101/EsnekPOS) "talep" olarak kaydedilir, ödeme durumu değişmez; EsnekPOS ikinci iadeyi engeller', async () => {
  const A = NO + 'TE1', ESN = { aktif: true, test: false, merchant: 'M', merchant_key: 'K' };
  const { K, env } = ortam('esnekpos', { 'odeme:saglayici:esnekpos': ESN, ['siparis:' + NO]: SIPARIS(NO, { durum: 'yeni', odeme_durum: 'odendi', odeme_bilgi: { islem: A, saglayici: 'EsnekPOS', saglayici_kod: 'esnekpos' }, pos_deneme: [{ id: A, s: 'esnekpos' }] }) });
  let n = 0; const ek = (u) => (u.endsWith('/OrderReturn') ? (n++, { RETURN_CODE: '0', STATUS: 'ORDER_CANCEL', RETURN_MESSAGE: 'talep alindi' }) : null);
  let x = await agIle(new Set(), () => panel(env, 'POST', '/pos/iade', { no: NO, tutar: 100 }), ek);
  assert.equal(x.durum, 200); assert.equal(x.d.data.talep, true); assert.equal(sp(K).pos_iade[0].talep, true); assert.equal(sp(K).odeme_durum, 'odendi');
  x = await agIle(new Set(), () => panel(env, 'POST', '/pos/iade', { no: NO, tutar: 10 }), ek);
  assert.equal(x.durum, 409); assert.equal(n, 1, 'ikinci iade gönderilmedi');
  assert.equal(disa(sp(K)).card_payment.refunds[0].pending, true);
});

// ---------- K-11 ----------
test('K-11: red bir kez yazılır; sonraki ziyaretler yeniden sorar ama yeniden yazmaz, sorgu ödendi derse tamamlanır; IP başına hız sınırı 429', async () => {
  const A = NO + 'TA1', { K, env } = ortam('tosla', { ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(3), s: 'tosla' }] }) });
  const ODENMIS = new Set();
  await agIle(ODENMIS, async (istekler) => {
    assert.match(await (await donus(env, 'tosla', A)).text(), /tamamlanamadı/);
    assert.equal(sp(K).pos_deneme[0].bitti, 'red');
    const n = sp(K).gecmis.length, q = istekler.length;
    for (let i = 0; i < 3; i++) assert.match(await (await donus(env, 'tosla', A)).text(), /tamamlanamadı/);
    assert.equal(sp(K).gecmis.length, n, 'red yeniden yazılmaz'); assert.equal(istekler.length, q + 3, 'red kesin değil: sağlayıcıya yine sorulur');
    ODENMIS.add(A); // müşteri 3D'yi bitirdi: sağlayıcı artık ödendi diyor
    assert.match(await (await donus(env, 'tosla', A)).text(), /alındı/);
    assert.equal(sp(K).odeme_durum, 'odendi'); assert.equal(sp(K).odeme_bilgi.islem, A); assert.equal(sp(K).pos_deneme[0].bitti, 'odendi');
  });
  const B = NO + 'TB2', o2 = ortam('tosla', { ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: B, t: eski(3), s: 'tosla' }] }) });
  const dk = Math.floor(Date.now() / 60000); await o2.K.put('odeme-hiz:85.34.78.112:' + dk, '30');
  const r = await agIle(new Set(), () => donus(o2.env, 'tosla', B)); assert.equal(r.status, 429);
});

// ---------- K-12 ----------
test('K-12: dönüş adresi yolun içinde (/odeme/donus/<kod>/<id>); eski ?n= biçimi de kabul edilir', async () => {
  const { K, env } = ortam('tosla');
  await agIle(new Set(), async (istekler) => {
    const { r } = await baslat(env); assert.equal(r.status, 200);
    const cb = istekler.find((x) => x.u.endsWith('/threeDPayment')).g.callbackUrl, id = sp(K).pos_deneme[0].id;
    assert.equal(cb, 'https://site.test/odeme/donus/tosla/' + id);
    assert.equal((await ist(env, '/odeme/donus/tosla?n=' + id)).status, 200, 'eski biçim');
    assert.equal((await donus(env, 'tosla', id)).status, 200);
  });
});

// ---------- K-13 ----------
test('K-13: pompa sitesinde mağaza adı doğru; "Origin: null" POST reddedilir; /pos/sorgu istekteki sağlayıcıyı yok sayar; gizli alan kırpılır; Referrer-Policy same-origin', async () => {
  const A = NO + 'TA1', { env } = ortam('tosla', { ['siparis:' + NO]: SIPARIS(NO, { ...MUSTERI, pos_deneme: [{ id: A, t: eski(3), s: 'tosla' }, { id: NO + 'TZ', t: eski(3) }] }) });
  const h = await agIle(new Set(), async () => (await ist(env, '/odeme/donus/tosla/' + A, {}, 'https://ilaclamapompasi.com')).text());
  assert.match(h, /<title>Ödeme · İlaçlama Pompası<\/title>/); assert.doesNotMatch(h, /Tohum Express/);
  const r = await ist(env, '/odeme/donus/tosla/' + A); assert.equal(r.headers.get('Referrer-Policy'), 'same-origin');
  const m = ortam('moka-united', { 'odeme:saglayici:moka-united': { aktif: true, test: false, bayi: '1', kullanici: 'u', sifre: 's' } });
  const t = await pos.odemeAnahtari(m.env, NO);
  const x = await ist(m.env, '/odeme/3d/siparis', { method: 'POST', body: new URLSearchParams({ no: String(NO), t, kart_ad: 'A B', kart_no: '4111111111111111', kart_ay: '01', kart_yil: '30', kart_cvv: '715' }), headers: { Origin: 'null' } });
  assert.equal(x.status, 403);
  assert.equal(await panel(env, 'POST', '/pos/sorgu', { islem: NO + 'TZ', saglayici: 'tosla' }), null, 'Ziraat işlemi yeni sağlayıcıya sorulmaz');
  assert.equal(ayarBirlestir(saglayici('tosla'), {}, { api_sifre: '  gizli  ' }).api_sifre, 'gizli');
});

// ---------- K-14 / K-15 / K-16 ----------
test('K-14: sakla maskesi Moka CodeForHash (GUID) değerlerini atmaz; yalnız 13-19 haneli rakam dizisi kart sayılır', () => {
  const kart = { no: '5406681122223338', cvv: '000' };
  let tut = 0; for (let i = 0; i < 500; i++) if (saklaTemiz({ codeForHash: crypto.randomUUID().toUpperCase() }, kart)) tut++;
  assert.equal(tut, 500);
  assert.equal(saklaTemiz({ x: '5406 6811 2222 3338' }, kart), null); assert.equal(saklaTemiz({ x: '4111-1111-1111-1111' }, kart), null);
});
test('K-15: 3D sayfası CSP frame-src https: (3DS Method çerçevesi) içerir; betik yalnız satır içi', () => {
  assert.match(CSP_3D, /frame-src https:/); assert.match(CSP_3D, /form-action https:/); assert.match(CSP_3D, /script-src 'unsafe-inline';/);
});
test('K-16: Lidio bildirim imzası ham baytlar üzerinden (BOM korunur)', async () => {
  const govde = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('{"a":1}')]);
  const beklenen = createHash('sha256').update(Buffer.concat([Buffer.from(govde), Buffer.from('sifre')])).digest('base64');
  assert.equal(await bildirimImzasi(govde, 'sifre'), beklenen);
  assert.notEqual(await bildirimImzasi(new TextDecoder().decode(govde), 'sifre'), beklenen, 'metne çevirmek BOM’u düşürür');
  const L = { aktif: true, test: false, isyeri_kodu: 'T', api_key: 'k', api_sifre: 'sifre' };
  const { r } = await bildirimAl(ENV(kv({ 'odeme:saglayici:lidio': L })), {}, 'lidio', {}, govde, new Headers({ ParametersHash: 'yanlis' }));
  assert.equal(r.gecerli, false);
});

// ---------- sağlayıcıya özel ----------
test('PayTR: bildirim taksiti eşlenir (installment_count)', async () => {
  const b = { merchant_oid: 'X1', status: 'success', total_amount: '1000', installment_count: '3' }; b.hash = await bildirimHash(PAYTR, b);
  const r = await paytr.bildirim({}, PAYTR, b); assert.equal(r.taksit, 3);
});

test('iyzico: webhook X-IYZ-SIGNATURE-V3 doğrulanır, CF sorgusuyla kesinleşir; sahte imza 401; gsmNumber yedeği; iade imzası zorunlu', async () => {
  const IA = { aktif: true, test: false, api_key: 'k', secret_key: 's' };
  const b = { iyziEventType: 'CHECKOUT_FORM_AUTH', iyziPaymentId: 22416032, token: 'tk', paymentConversationId: 'B1', status: 'SUCCESS' };
  const beklenen = createHmac('sha256', 's').update('s' + 'CHECKOUT_FORM_AUTH' + '22416032' + 'tk' + 'B1' + 'SUCCESS').digest('hex');
  assert.equal(await webhookImzasi(IA, b), beklenen);
  assert.equal((await iyzico.bildirim({}, IA, b, new Headers({ 'X-IYZ-SIGNATURE-V3': 'a'.repeat(64) }))).gecerli, false);
  const { ctx, istekler } = ctxOlustur(() => ({ govde: { status: 'failure', errorMessage: 'x' } }));
  const r = await iyzico.bildirim(ctx, IA, b, new Headers({ 'X-IYZ-SIGNATURE-V3': beklenen }));
  assert.equal(r.gecerli, true); assert.match(istekler[0].url, /checkoutform\/auth\/ecom\/detail$/); assert.notEqual(r.durum, 'odendi');
  const f = ctxOlustur(() => ({ govde: { status: 'success', conversationId: 'B1', token: 'tk', paymentPageUrl: 'https://cpp.iyzipay.com?token=tk', signature: createHmac('sha256', 's').update('B1:tk').digest('hex') } }));
  await iyzico.baslat(f.ctx, IA, { islemNo: 'B1', tutar: 10, donus: 'https://site.test/odeme/donus/iyzico/B1', musteri: { ad: 'Ali Veli', eposta: 'a@b.com', tel: '' } });
  assert.match(f.istekler[0].govde.buyer.gsmNumber, /^\+905\d{9}$/);
  const i = ctxOlustur(() => ({ govde: { status: 'success', paymentId: 'P', price: 10, currency: 'TRY', conversationId: 'B1' } }));
  const ia = await iyzico.iade(i.ctx, IA, { islemNo: 'B1', tutar: 10, bilgi: { ref: 'P' } }); assert.equal(ia.ok, false, 'imzasız iade yanıtı başarı sayılmaz');
});

test('Paratika: ORDERITEMS code + productCode; api_adres yalnız *.paratika.com.tr; etkinleştirme taksit onayı ister', async () => {
  const { ctx, istekler } = ctxOlustur(() => ({ govde: { responseCode: '00', sessionToken: 'S' } }));
  const RA = { merchant: '1', kullanici: 'u', sifre: 's', gizli_anahtar: 'g' };
  await paratika.baslat(ctx, RA, { islemNo: 'M1', tutar: 10, donus: 'https://site.test/odeme/donus/paratika/M1', musteri: { ad: 'A', eposta: 'a@b.com' } });
  const k = JSON.parse(decodeURIComponent(istekler[0].govde.ORDERITEMS))[0]; assert.equal(k.code, k.productCode); assert.ok(k.code);
  const { env } = ortam();
  let x = await panel(env, 'PUT', '/pos/altyapi/paratika', { ...RA, api_adres: 'https://kotu.example.com' }); assert.equal(x.durum, 422);
  x = await panel(env, 'PUT', '/pos/altyapi/paratika', { ...RA, api_adres: 'https://vpos.paratika.com.tr' }); assert.equal(x.durum, 200);
  x = await panel(env, 'PUT', '/pos/altyapi/paratika', { aktif: true }); assert.equal(x.durum, 422, 'taksit onayı olmadan etkinleşmez');
  x = await panel(env, 'PUT', '/pos/altyapi/paratika', { aktif: true, taksit_kapali_onay: true }); assert.equal(x.durum, 200);
  assert.match(paratika.panelNotu({ donus: 'x' })[0], /taksit/i);
});

test('Sipay/QNB: 101 iade talebi başarı (talep); kalan total_refunded_amount ile; hash 68 → bir kez v1; varsayılan v1; token önbelleği; QNB form ip; v1 boşluk → +', async () => {
  tokenOnbellekTemizle();
  const A = { test: false, merchant_key: 'MK', app_id: 'id', app_secret: 'sec' };
  let tokenSay = 0;
  const isle = (iade) => (k) => {
    if (k.url.endsWith('/api/token')) { tokenSay++; return { govde: { status_code: 100, data: { token: 'TKN', expires_at: new Date(Date.now() + 4 * 3600e3).toISOString().replace('T', ' ').slice(0, 19) } } }; }
    if (k.url.endsWith('/api/checkstatus')) return { govde: { status_code: 100, transaction_status: 'Completed', invoice_id: 'S1', transaction_amount: 100, total_refunded_amount: 90, installment: 1 } };
    if (k.url.endsWith('/api/refund')) return { govde: iade };
    return null;
  };
  let c = ctxOlustur(isle({ status_code: 101, status_description: 'Refund request created' }));
  let r = await sipay.iade(c.ctx, A, { islemNo: 'S1', tutar: 10 }); assert.equal(r.ok, true); assert.equal(r.talep, true);
  r = await sipay.iade(c.ctx, A, { islemNo: 'S1', tutar: 20 }); assert.equal(r.ok, false, 'kalan 10 TL’yi aşan iade gönderilmez');
  assert.equal(c.istekler.filter((x) => x.url.endsWith('/api/refund')).length, 1);
  assert.equal(tokenSay, 1, 'token önbellekten (expires_at dilimsizse Türkiye saati)');
  assert.match(sipay.alanlar.find((z) => z.ad === 'hash_surumu').secenekler[0].etiket, /Varsayılan \(v1\)/); assert.ok(sonKullanma('2025-01-14 22:53:53') > 0);
  // hash 68: v2 seçiliyken bir kez v1 ile tekrar
  tokenOnbellekTemizle(); let n = 0;
  c = ctxOlustur((k) => (k.url.endsWith('/api/token') ? { govde: { status_code: 100, data: { token: 'T' } } } : k.url.endsWith('/api/checkstatus') ? (++n === 1 ? { govde: { status_code: 68, status_description: 'HASH_KEY_MISMATCH' } } : { govde: { status_code: 100, transaction_status: 'Completed', invoice_id: 'S1', transaction_amount: 100 } }) : null));
  r = await sipay.sonuc(c.ctx, { ...A, hash_surumu: 'v2' }, { islemNo: 'S1', tutar: 100, govde: {} });
  assert.equal(r.durum, 'odendi'); const cs = c.istekler.filter((x) => x.url.endsWith('/api/checkstatus'));
  assert.equal(cs.length, 2); assert.match(cs[0].govde.hash_key, /^[0-9a-f]{64}$/); assert.deepEqual(await hashKeyCoz(cs[1].govde.hash_key, 'sec'), ['S1', 'MK']);
  // QNB form akışına ip; v1 hash'te boşluk '+' sayılır
  tokenOnbellekTemizle();
  const q = await qnbpay.baslat({ ip: '85.34.78.112' }, A, { islemNo: 'Q1', tutar: 10, donus: 'https://site.test/odeme/donus/qnbpay/Q1', ip: '85.34.78.112', musteri: { ad: 'A B' } });
  assert.equal(q.inputs.ip, '85.34.78.112');
  const h = (await import('../../src/tohumexpress/odeme/_ccpayment.js')).hashKeyUret; const hk = await h(['1', '2'], 'sec');
  assert.deepEqual(await hashKeyCoz(hk.replace(/\+/g, ' '), 'sec'), ['1', '2'], 'URL çözümünde + → boşluk olan hash çözülür');
});

test('Moka: ClientIP/ClientPort; özel IP ile başlatmaz; adres seçimi (varsayılan service.moka.com); hashValue büyük harf; IsSuccessful === true; panel sorgusu işlem+tutar', async () => {
  const MA = { bayi: '1', kullanici: 'u', sifre: 's' }, KART = { ad: 'A B', no: '4111111111111111', ay: '01', yil: '30', cvv: '715' };
  const { ctx, istekler } = ctxOlustur(() => ({ govde: { ResultCode: 'Success', Data: { Url: 'https://x/3d', CodeForHash: 'abcd-1' } } }));
  await moka.baslat({ ...ctx, port: '51234' }, MA, { islemNo: 'S1', tutar: 10, donus: 'https://site.test/x', ip: '85.34.78.112', kart: KART, musteri: {} });
  const g = istekler[0].govde.PaymentDealerRequest; assert.equal(g.ClientIP, '85.34.78.112'); assert.equal(g.ClientPort, '51234'); assert.equal(g.InstallmentNumber, 1);
  assert.equal(istekler[0].url, 'https://service.moka.com/PaymentDealer/DoDirectPaymentThreeD');
  assert.equal(ADRESLER.united.canli, 'https://service.mokaunited.com');
  for (const ip of ['', '10.0.0.1', '192.168.1.5', '127.0.0.1', '172.20.1.1', '::1']) { assert.equal(ozelIp(ip), true, ip); await assert.rejects(moka.baslat(ctx, MA, { islemNo: 'S1', tutar: 10, donus: 'x', ip, kart: KART, musteri: {} }), /IP/); }
  const det = (o) => ({ govde: { ResultCode: 'Success', Data: { PaymentDetail: { OtherTrxCode: 'S1', PaymentStatus: 2, TrxStatus: 1, Amount: 10, ...o } } } });
  const hBuyuk = createHash('sha256').update('ABCD-1T').digest('hex').toUpperCase();
  const s = await moka.sonuc(ctxOlustur(() => det()).ctx, MA, { islemNo: 'S1', tutar: 10, govde: { hashValue: hBuyuk }, sakla: { codeForHash: 'abcd-1' } });
  assert.equal(s.durum, 'odendi'); assert.equal(s.dogrulama, 'sorgu+hash');
  const v = ctxOlustur(() => ({ govde: { ResultCode: 'Success', Data: { IsSuccessful: false } } }));
  assert.equal((await moka.iptal(v.ctx, MA, { islemNo: 'S1', ip: '85.34.78.112' })).ok, false);
  assert.equal((await moka.sorgu(ctxOlustur(() => det({ Amount: 5 })).ctx, MA, 'S1', { tutar: 10 })).ok, false, 'tutar uyuşmazsa bulundu denmez');
});

test('Lidio: useInstallment false; api_sifre zorunlu; InvalidCredential → doğrudan kontrol; telefon 5xxxxxxxxx değilse gönderilmez; IP notu ilk sırada', async () => {
  const L = { isyeri_kodu: 'T', api_key: 'k', api_sifre: 'p' };
  assert.equal(lidio.alanlar.find((z) => z.ad === 'api_sifre').zorunlu, true);
  assert.match(lidio.panelNotu({})[0], /IP/);
  const b = ctxOlustur(() => ({ govde: { result: 'Success', redirectURL: 'https://test.lidio.com/h', systemTransId: 'ST' } }));
  await lidio.baslat(b.ctx, L, { islemNo: 'S1', tutar: 10, donus: 'https://site.test/x', musteri: { ad: 'A B', tel: '02121234567' } });
  assert.equal(b.istekler[0].govde.paymentInstrumentInfo.card.useInstallment, false); assert.equal(b.istekler[0].govde.customerInfo.phone, undefined);
  const r = await lidio.sonuc(ctxOlustur(() => ({ govde: { result: 'InvalidCredential', resultMessage: 'x' } })).ctx, L, { islemNo: 'S1', tutar: 10, govde: {}, sakla: { systemTransId: 'ST' } });
  assert.equal(r.durum, 'kontrol'); assert.equal(r.bankaKod, 'InvalidCredential');
});

test('Paynkolay: CURRENCY_CODE yoksa iki aday imza; BANK_REQUEST_MESSAGE kaçışları temizlenir; iade tarihi ödeme tarihinden TR saatiyle Y.m.d; customerKey boş', async () => {
  const sec = 'gizli', h = (a) => createHash('sha512').update(a.join('|')).digest('base64');
  const g = { MERCHANT_NO: '273', REFERENCE_CODE: 'R', AUTH_CODE: '1', RESPONSE_CODE: '2', USE_3D: 'true', RND: '1', INSTALLMENT: '1', AUTHORIZATION_AMOUNT: '100.00' };
  assert.equal(await pnkImza({ secret: sec }, { ...g, hashDataV2: h(['273', 'R', '1', '2', 'true', '1', '1', '100.00', sec]) }), true);
  assert.equal(await pnkImza({ secret: sec }, { ...g, hashDataV2: h(['273', 'R', '1', '2', 'true', '1', '1', '100.00', '', sec]) }), true);
  assert.equal(htmlTemizle('<form a=\\"x\\">\\r\\n</form>'), '<form a="x"></form>');
  assert.equal(trTarih('2026-12-03T22:30:00.000Z'), '2026.12.04');
  const { ctx, istekler } = ctxOlustur(() => ({ govde: { responseCode: '2' } }));
  await pnk.iade(ctx, { sx: 'S', secret: sec }, { islemNo: 'X', tutar: 5, ref: 'R', tarih: '2026-12-03T22:30:00.000Z' });
  assert.equal(istekler[0].govde.trxDate, '2026.12.04');
  const b = ctxOlustur(() => ({ govde: { BANK_REQUEST_MESSAGE: '<form></form>' } }));
  await pnk.baslat(b.ctx, { sx: 'S', secret: sec }, { islemNo: 'X', tutar: 5, donus: 'https://s/x', kart: { ad: 'A B', no: '4111111111111111', ay: '01', yil: '30', cvv: '715' }, musteri: {} });
  assert.equal(b.istekler[0].govde.customerKey, '');
});

test('Ziraat: yeni katman Ziraat kaydına ve ayarına dokunmaz (s yok → null, ayar:pos aynı)', async () => {
  const K = kv({ 'ayar:pos': ZIRAAT_AYAR, ['siparis:' + NO]: SIPARIS(NO, { pos_deneme: [{ id: NO + 'TZ', t: eski(3) }] }) }), env = ENV(K);
  for (const y of ['/odeme/sonuc?n=' + NO + 'TZ', '/tahsilat/sonuc?n=TH1TZ']) assert.equal(await ist(env, y), null, y);
  assert.equal((await akis.odemeMutabakat(env, null)).sorgu, 0);
  assert.deepEqual(K.oku('ayar:pos'), ZIRAAT_AYAR); assert.deepEqual(K.oku('siparis:' + NO), SIPARIS(NO, { pos_deneme: [{ id: NO + 'TZ', t: K.oku('siparis:' + NO).pos_deneme[0].t }] }));
});
