// Ödeme katmanı uçtan uca (pos.js üzerinden): sağlayıcı seçimi, yedeğe geçiş, PayTR bildirimi, panel API'si.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { kv, j, ZIRAAT_AYAR, SIPARIS, ENV } from './ortak.mjs';
import { SAGLAYICILAR } from '../../src/tohumexpress/odeme/katman.js';

const pos = await import('../../src/tohumexpress/pos.js');
const PA = { aktif: true, test: true, merchant_id: '123456', merchant_key: 'TESTKEY0123456789', merchant_salt: 'TESTSALT0123456789' };
const NO = 1051234;

function ortam(ek = {}) {
  const K = kv({ 'ayar:pos': ZIRAAT_AYAR, 'odeme:saglayici:paytr': PA, ['siparis:' + NO]: SIPARIS(NO), ...ek });
  return { K, env: ENV(K) };
}
async function fetchIle(kural, fn) {
  const eski = globalThis.fetch;
  globalThis.fetch = async (u, o) => { const y = await kural(String(u), o); return y || new Response('', { status: 404 }); };
  try { return await fn(); } finally { globalThis.fetch = eski; }
}
const baslat = async (env, govde = {}) => { const t = await pos.odemeAnahtari(env, NO); const r = await pos.odemeIstek(new Request('https://site.test/api/odeme/baslat', { method: 'POST', headers: { 'CF-Connecting-IP': '85.34.78.112' }, body: JSON.stringify({ no: NO, t, ...govde }) }), env, '/api/odeme/baslat', j, {}); return { r, d: await r.json() }; };
const bildirim = (env, b) => pos.odemeIstek(new Request('https://site.test/odeme/bildirim/paytr', { method: 'POST', body: new URLSearchParams(b) }), env, '/odeme/bildirim/paytr', j, { waitUntil: () => {} });
const paytrHash = (b) => createHmac('sha256', PA.merchant_key).update(b.merchant_oid + PA.merchant_salt + b.status + b.total_amount).digest('base64');

test('kayıt: sağlayıcılar sözleşme alanlarını taşıyor', () => {
  for (const S of SAGLAYICILAR) {
    for (const a of ['kod', 'ad', 'aciklama', 'tur', 'akis', 'alanlar']) assert.ok(S[a] != null, S.kod + ': ' + a);
    for (const f of ['baslat', 'sonuc', 'sorgu', 'iptal', 'iade', 'test']) assert.equal(typeof S[f], 'function', S.kod + ': ' + f);
    assert.match(S.kod, /^[a-z0-9-]+$/);
    if (S.bildirimUrl) assert.equal(typeof S.bildirim, 'function', S.kod + ': bildirim');
  }
  assert.deepEqual(SAGLAYICILAR.slice(0, 4).map((x) => x.kod), ['ziraat-katilim', 'paytr', 'iyzico', 'paratika']);
});

test('seçim yoksa Ziraat kullanılır (canlı davranış korunur)', async () => {
  const { env } = ortam();
  const r = await pos.odemeIstek(new Request('https://site.test/api/odeme/durum'), env, '/api/odeme/durum', j, {});
  const d = await r.json();
  assert.equal(d.kart, true); assert.equal(d.saglayici, 'ziraat-katilim'); assert.equal(d.taksit, false); assert.equal(d.kartAlani, true);
});

test('PayTR seçili: iframe başlar, bildirimle ödenir; sahte ve tutarı yanlış bildirim işlenmez', async () => {
  const { K, env } = ortam({ 'odeme:altyapi': { kart: 'paytr', yedek: null } });
  const { r, d } = await fetchIle((u) => (u.endsWith('/get-token') ? new Response(JSON.stringify({ status: 'success', token: 'T1' })) : null), () => baslat(env));
  assert.equal(r.status, 200); assert.equal(d.tip, 'iframe'); assert.equal(d.saglayici, 'PayTR');
  const den = K.oku('siparis:' + NO).pos_deneme.at(-1); assert.equal(den.s, 'paytr');

  // sahte hash
  const b = { merchant_oid: den.id, status: 'success', total_amount: '123450', payment_amount: '123450' };
  let y = await bildirim(env, { ...b, hash: 'c2FodGU=' });
  assert.equal(y.status, 400); assert.equal(K.oku('siparis:' + NO).odeme_durum, undefined);

  // geçerli hash ama yanlış tutar
  const yanlis = { ...b, total_amount: '100', payment_amount: '100' }; yanlis.hash = paytrHash(yanlis);
  y = await bildirim(env, yanlis); assert.equal(await y.text(), 'OK');
  assert.equal(K.oku('siparis:' + NO).odeme_durum, 'kontrol'); assert.equal(K.oku('siparis:' + NO).durum, 'odeme_bekleniyor');

  // yeni sipariş, doğru bildirim
  await K.put('siparis:' + NO, JSON.stringify(SIPARIS(NO, { pos_deneme: [den] })));
  const dogru = { ...b, hash: paytrHash(b) };
  y = await fetchIle(() => null, () => bildirim(env, dogru)); assert.equal(await y.text(), 'OK');
  const o = K.oku('siparis:' + NO);
  assert.equal(o.odeme_durum, 'odendi'); assert.equal(o.durum, 'yeni'); assert.equal(o.odeme_bilgi.saglayici_kod, 'paytr'); assert.equal(o.odeme_bilgi.dogrulama, 'bildirim');
  // tekrar gelen bildirim çift işlenmez
  const gecmis = o.gecmis.length; y = await bildirim(env, dogru); assert.equal(await y.text(), 'OK'); assert.equal(K.oku('siparis:' + NO).gecmis.length, gecmis);
});

test('seçili sağlayıcı başlatamazsa yedeğe geçilir', async () => {
  const { K, env } = ortam({ 'odeme:altyapi': { kart: 'paytr', yedek: 'ziraat-katilim' } });
  const { d } = await fetchIle((u) => (u.endsWith('/get-token') ? new Response(JSON.stringify({ status: 'failed', reason: 'test' })) : null), () => baslat(env, { pay: true }));
  assert.equal(d.tip, 'form'); assert.equal(d.saglayici, 'Ziraat Katılım'); assert.ok(d.inputs.Hash);
  assert.equal(K.oku('siparis:' + NO).pos_deneme.at(-1).s, undefined, 'Ziraat denemesi eski biçimde kalır');
});

const panel = async (env, yontem, yol, govde) => { const r = await pos.posApi(new Request('https://site.test/api/v1' + yol, { method: yontem, ...(govde ? { body: JSON.stringify(govde) } : {}) }), env, yol, j, { panel: true }); return { durum: r.status, d: await r.json() }; };

test('panel API: gizli alanlar geri gönderilmez, yalnız "kayıtlı" bilgisi döner', async () => {
  const { env } = ortam();
  const { durum, d } = await panel(env, 'GET', '/pos/altyapi');
  assert.equal(durum, 200);
  const metin = JSON.stringify(d);
  for (const gizli of [PA.merchant_key, PA.merchant_salt, ZIRAAT_AYAR.sifre, ZIRAAT_AYAR.anahtar]) assert.ok(!metin.includes(gizli), 'gizli değer sızdı');
  const p = d.data.saglayicilar.find((x) => x.kod === 'paytr');
  assert.deepEqual(p.kayitli, { merchant_key: true, merchant_salt: true }); assert.equal(p.deger.merchant_id, PA.merchant_id);
  assert.equal(p.adresler.bildirim, 'https://site.test/odeme/bildirim/paytr');
  assert.equal(d.data.taksit, false);
});

test('panel API: boş gizli alan eskisini korur; eksik bilgiyle etkinleştirilemez; taksit açılamaz', async () => {
  const { K, env } = ortam();
  let x = await panel(env, 'PUT', '/pos/altyapi/paytr', { merchant_id: '999', merchant_key: '', aktif: true });
  assert.equal(x.durum, 200); assert.equal(K.oku('odeme:saglayici:paytr').merchant_key, PA.merchant_key); assert.equal(K.oku('odeme:saglayici:paytr').merchant_id, '999');
  x = await panel(env, 'PUT', '/pos/altyapi/iyzico', { api_key: 'k', aktif: true });
  assert.equal(x.durum, 422);
  x = await panel(env, 'PUT', '/pos/altyapi', { kart: 'paytr', taksit: true });
  assert.equal(x.durum, 409);
  x = await panel(env, 'PUT', '/pos/altyapi', { kart: 'paytr', yedek: 'paytr' });
  assert.equal(x.durum, 422);
  x = await panel(env, 'PUT', '/pos/altyapi', { kart: 'iyzico', yedek: 'ziraat-katilim' });
  assert.equal(x.durum, 200); assert.match(x.d.data.uyari, /yedek/);
  x = await panel(env, 'PUT', '/pos/altyapi/paratika', { merchant: '1', kullanici: 'u', sifre: 's', api_adres: 'http://duz.example' });
  assert.equal(x.durum, 422, 'https olmayan adres reddedilir');
});

test('panel API: yönetim paneli dışından ayar değiştirilemez', async () => {
  const { env } = ortam();
  const r = await pos.posApi(new Request('https://site.test/api/v1/pos/altyapi', { method: 'PUT', body: '{"kart":"paytr"}' }), env, '/pos/altyapi', j, null);
  assert.equal(r.status, 403);
});

test('eski /pos/ayar ucu Ziraat ayarını aynı KV anahtarında tutar', async () => {
  const { K, env } = ortam();
  const x = await panel(env, 'PUT', '/pos/ayar', { mbr: '13', sifre: '' });
  assert.equal(x.durum, 200); const a = K.oku('ayar:pos'); assert.equal(a.mbr, '13'); assert.equal(a.sifre, ZIRAAT_AYAR.sifre);
  assert.ok(!JSON.stringify(x.d).includes(ZIRAAT_AYAR.sifre));
});

test('iyzico dönüşü (/odeme/sonuc) denemenin sağlayıcısına göre doğrulanır', async () => {
  const IA = { aktif: true, test: true, api_key: 'sandbox-k', secret_key: 'sandbox-s' }, ID = NO + 'TIYZ';
  const den = () => SIPARIS(NO, { pos_deneme: [{ id: ID, t: '2026-01-01T00:00:00.000Z', tutar: '1234.50', s: 'iyzico' }] });
  const { K, env } = ortam({ 'odeme:saglayici:iyzico': IA, ['siparis:' + NO]: den() });
  const sz = (x) => (String(x).includes('.') ? String(x).replace(/0+$/, '').replace(/\.$/, '') : String(x));
  const yanit = (paid) => { const d = { status: 'success', paymentStatus: 'SUCCESS', paymentId: 'P9', currency: 'TRY', basketId: ID, conversationId: ID, paidPrice: paid, price: paid, token: 'tk', fraudStatus: 1 };
    d.signature = createHmac('sha256', IA.secret_key).update([d.paymentStatus, d.paymentId, d.currency, d.basketId, d.conversationId, sz(paid), sz(paid), d.token].join(':')).digest('hex'); return d; };
  const sonuc = (paid) => fetchIle((u) => (u.includes('/checkoutform/auth/ecom/detail') ? new Response(JSON.stringify(yanit(paid))) : null),
    () => pos.odemeIstek(new Request('https://site.test/odeme/sonuc?n=' + ID, { method: 'POST', body: new URLSearchParams({ token: 'tk' }) }), env, '/odeme/sonuc', j, { waitUntil: () => {} }));
  let r = await sonuc('5.0'); assert.notEqual(K.oku('siparis:' + NO).odeme_durum, 'odendi', 'yanlış tutar ödendi sayılmaz');
  await K.put('siparis:' + NO, JSON.stringify(den()));
  r = await sonuc('1234.5'); assert.equal(r.status, 303);
  const o = K.oku('siparis:' + NO); assert.equal(o.odeme_durum, 'odendi'); assert.equal(o.odeme_bilgi.ref, 'P9'); assert.equal(o.odeme_bilgi.saglayici_kod, 'iyzico');
});

test('özel tahsilat: PayTR bildirimi tahsilatı öder', async () => {
  const ID = 'TH77TABC', b = { merchant_oid: ID, status: 'success', total_amount: '5000', payment_amount: '5000' }; b.hash = paytrHash(b);
  const { K, env } = ortam({ 'tahsilat:77': { id: 77, tutar: 50, durum: 'bekliyor', deneme: [{ id: ID, t: '2026-01-01T00:00:00.000Z', s: 'paytr' }] } });
  const y = await bildirim(env, b); assert.equal(await y.text(), 'OK');
  assert.equal(K.oku('tahsilat:77').durum, 'odendi');
});
