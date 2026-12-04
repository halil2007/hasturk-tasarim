// Yeni sağlayıcı katmanı uçtan uca (src/tohumexpress/odeme/akis.js): Ziraat varsayılanken hiçbir uca karışmaz;
// yeni sağlayıcı açıkça seçilip etkinleştirilince başlatma, dönüş, bildirim, iade ve panel API'si çalışır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { kv, j, ZIRAAT_AYAR, SIPARIS, ENV } from './ortak.mjs';
import { SAGLAYICILAR, yeniDurum } from '../../src/tohumexpress/odeme/katman.js';

const akis = await import('../../src/tohumexpress/odeme/akis.js');
const pos = await import('../../src/tohumexpress/pos.js');
const PA = { aktif: true, test: false, merchant_id: '123456', merchant_key: 'TESTKEY0123456789', merchant_salt: 'TESTSALT0123456789' };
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
const ist = (env, yol, init = {}) => akis.odemeYeniIstek(new Request('https://site.test' + yol, { headers: { 'CF-Connecting-IP': '85.34.78.112' }, ...init }), env, new URL('https://site.test' + yol).pathname, j, { waitUntil: () => {} });
const baslat = async (env, govde = {}) => { const t = await pos.odemeAnahtari(env, NO); const r = await ist(env, '/api/odeme/baslat', { method: 'POST', body: JSON.stringify({ no: NO, t, ...govde }) }); return { r, d: r && (await r.json()) }; };
const bildirim = (env, b) => ist(env, '/odeme/bildirim/paytr', { method: 'POST', body: new URLSearchParams(b) });
const paytrHash = (b) => createHmac('sha256', PA.merchant_key).update(b.merchant_oid + PA.merchant_salt + b.status + b.total_amount).digest('base64');
const panel = async (env, yontem, yol, govde, kim = { panel: true }) => { const r = await akis.odemeYeniApi(new Request('https://site.test/api/v1' + yol, { method: yontem, ...(govde ? { body: JSON.stringify(govde) } : {}) }), env, yol, j, kim); return r && { durum: r.status, d: await r.json() }; };

test('kayıt: yalnız yeni sağlayıcılar; Ziraat Katılım adaptör olarak kayıtta yok', () => {
  for (const S of SAGLAYICILAR) {
    for (const a of ['kod', 'ad', 'aciklama', 'tur', 'akis', 'alanlar']) assert.ok(S[a] != null, S.kod + ': ' + a);
    for (const f of ['baslat', 'sonuc', 'sorgu', 'iptal', 'iade', 'test']) assert.equal(typeof S[f], 'function', S.kod + ': ' + f);
    assert.match(S.kod, /^[a-z0-9-]+$/);
    if (S.bildirimUrl) assert.equal(typeof S.bildirim, 'function', S.kod + ': bildirim');
  }
  const kodlar = SAGLAYICILAR.map((x) => x.kod);
  assert.ok(!kodlar.includes('ziraat-katilim'));
  for (const k of ['paytr', 'iyzico', 'paratika', 'sipay', 'qnbpay', 'moka-united', 'lidio', 'tosla', 'paynkolay', 'tami', 'esnekpos']) assert.ok(kodlar.includes(k), k);
  assert.equal(new Set(kodlar).size, kodlar.length, 'kodlar benzersiz');
});

test('sözleşme: kayıttaki her adaptörün alanları, panel notu, KV biçimi, akış ve kart bayrakları', () => {
  const u = { donus: 'https://site.test/odeme/donus/x', tahsilat: 'https://site.test/tahsilat/donus/x', bildirim: 'https://site.test/odeme/bildirim/x' };
  for (const S of SAGLAYICILAR) {
    const k = S.kod;
    assert.ok(typeof S.ad === 'string' && S.ad.length > 1, k + ': ad');
    assert.ok(typeof S.aciklama === 'string' && S.aciklama.length > 10, k + ': aciklama');
    assert.ok(['banka', 'odeme-kurulusu'].includes(S.tur), k + ': tur');
    assert.ok(['form', 'iframe', 'yonlendir'].includes(S.akis), k + ': akis');
    assert.ok(S.kv === undefined || S.kv === 'odeme:saglayici:' + k, k + ': kv tek biçim (odeme:saglayici:<kod>)');
    assert.equal(typeof S.kartAlani, 'boolean', k + ': kartAlani'); assert.equal(typeof S.testOrtami, 'boolean', k + ': testOrtami'); assert.equal(typeof S.bildirimUrl, 'boolean', k + ': bildirimUrl');
    if (S.kartSunucuda) assert.equal(S.kartAlani, true, k + ': kartSunucuda → kartAlani');
    if (S.kartAlani && !S.kartSunucuda) assert.equal(S.akis, 'form', k + ': tarayıcıdan kart → form akışı');
    if (S.akis === 'iframe') assert.match(S.cerceveAdresi || '', /^https:\/\/[a-z0-9.-]+$/, k + ': cerceveAdresi');
    if (S.bildirimHam) assert.equal(S.bildirimUrl, true, k + ': bildirimHam → bildirimUrl');
    assert.ok(Array.isArray(S.alanlar) && S.alanlar.length, k + ': alanlar');
    assert.ok(S.alanlar.some((z) => z.zorunlu), k + ': en az bir zorunlu alan');
    assert.ok(S.alanlar.some((z) => z.gizli), k + ': en az bir gizli alan');
    const adlar = new Set();
    for (const z of S.alanlar) {
      assert.match(z.ad, /^[a-z][a-z0-9_]*$/, k + ': alan adı ' + z.ad); assert.ok(!adlar.has(z.ad), k + ': tekrarlı alan ' + z.ad); adlar.add(z.ad);
      assert.ok(!['aktif', 'test', 'taksitAcik', 'azamiTaksit'].includes(z.ad), k + ': katmana ait alan adı');
      assert.ok(typeof z.etiket === 'string' && z.etiket.length > 1, k + ': etiket ' + z.ad);
      if (z.secenekler) { assert.ok(Array.isArray(z.secenekler) && z.secenekler.length > 1, k + ': secenekler'); for (const s of z.secenekler) assert.equal(typeof s.deger, 'string', k + ': seçenek değeri'); assert.ok(!z.gizli, k + ': gizli seçim olmaz'); }
      if (z.tur) assert.ok(['metin', 'url', 'onay', 'secim'].includes(z.tur), k + ': alan türü ' + z.tur);
    }
    assert.equal(typeof S.panelNotu, 'function', k + ': panelNotu');
    const n = S.panelNotu({ ...u, bildirim: S.bildirimUrl ? u.bildirim : null });
    assert.ok(Array.isArray(n) && n.length >= 1 && n.every((x) => typeof x === 'string' && x.length > 5), k + ': panelNotu metin dizisi');
    if (S.bildirimUrl) assert.ok(n.some((x) => x.includes(u.bildirim)) || k === 'paratika' || k === 'iyzico', k + ': panel notu bildirim adresini gösterir');
    assert.equal(typeof S.test, 'function', k + ': test()');
  }
});

test('Ziraat varsayılan: yeni katman ödeme uçlarına karışmaz (null → pos.js aynen)', async () => {
  for (const ek of [{}, { 'odeme:altyapi': { kart: 'ziraat-katilim' } }, { 'odeme:altyapi': { kart: 'paytr' }, 'odeme:saglayici:paytr': { ...PA, aktif: false } }]) {
    const { K, env } = ortam(ek);
    assert.equal(await yeniDurum(env), null);
    assert.equal(await ist(env, '/api/odeme/durum'), null);
    const { r } = await fetchIle(() => { throw new Error('ağ isteği yapılmamalı'); }, () => baslat(env));
    assert.equal(r, null);
    assert.equal(await ist(env, '/api/tahsilat/baslat', { method: 'POST', body: '{}' }), null);
    assert.equal(await ist(env, '/ode/' + NO + '/' + (await pos.odemeAnahtari(env, NO))), null);
    assert.equal(await ist(env, '/tahsil/77/' + 'a'.repeat(24)), null);
    for (const y of ['/odeme/sonuc', '/tahsilat/sonuc', '/api/odeme-ayar']) assert.equal(await ist(env, y), null, y);
    assert.equal(K.oku('siparis:' + NO).pos_deneme, undefined, 'sipariş kaydına dokunulmadı');
    // Ziraat'in panel uçları da pos.js'e düşer
    for (const [m, y, g] of [['GET', '/pos/ayar'], ['PUT', '/pos/ayar', { mbr: '13' }], ['POST', '/pos/sorgu', { islem: NO + 'TABC' }], ['POST', '/pos/iade', { no: NO, tutar: 1 }], ['POST', '/pos/iptal', { no: NO }], ['POST', '/orders/' + NO + '/payment-link', { gonder: 'kopya' }], ['POST', '/collections', { tutar: '50' }]]) assert.equal(await panel(env, m, y, g), null, m + ' ' + y);
  }
  // pos.js'in kendi /api/odeme/durum yanıtı (Ziraat) bu katmandan etkilenmez
  const { env } = ortam();
  const d = await (await pos.odemeIstek(new Request('https://site.test/api/odeme/durum'), env, '/api/odeme/durum', j, {})).json();
  assert.deepEqual(d, { kart: true, taksit: false });
});

test('PayTR seçili ve etkin: iframe başlar, bildirimle ödenir; sahte ve tutarı yanlış bildirim işlenmez', async () => {
  const { K, env } = ortam({ 'odeme:altyapi': { kart: 'paytr', yedek: null } });
  const d0 = await (await ist(env, '/api/odeme/durum')).json();
  assert.deepEqual([d0.kart, d0.taksit, d0.saglayici, d0.kartAlani], [true, false, 'paytr', false]);
  const { r, d } = await fetchIle((u) => (u.endsWith('/get-token') ? new Response(JSON.stringify({ status: 'success', token: 'T1' })) : null), () => baslat(env));
  assert.equal(r.status, 200); assert.equal(d.tip, 'iframe'); assert.equal(d.saglayici, 'PayTR');
  const den = K.oku('siparis:' + NO).pos_deneme.at(-1); assert.equal(den.s, 'paytr');

  const b = { merchant_oid: den.id, status: 'success', total_amount: '123450', payment_amount: '123450' };
  let y = await bildirim(env, { ...b, hash: 'c2FodGU=' });
  assert.equal(y.status, 400); assert.equal(K.oku('siparis:' + NO).odeme_durum, undefined, 'sahte imza reddedildi');

  const yanlis = { ...b, total_amount: '100', payment_amount: '100' }; yanlis.hash = paytrHash(yanlis);
  y = await bildirim(env, yanlis); assert.equal(await y.text(), 'OK');
  assert.equal(K.oku('siparis:' + NO).odeme_durum, 'kontrol', 'yanlış tutar ödendi sayılmaz'); assert.equal(K.oku('siparis:' + NO).durum, 'odeme_bekleniyor');

  await K.put('siparis:' + NO, JSON.stringify(SIPARIS(NO, { pos_deneme: [den] })));
  const dogru = { ...b, hash: paytrHash(b) };
  y = await fetchIle(() => null, () => bildirim(env, dogru)); assert.equal(await y.text(), 'OK');
  const o = K.oku('siparis:' + NO);
  assert.equal(o.odeme_durum, 'odendi'); assert.equal(o.durum, 'yeni'); assert.equal(o.odeme_bilgi.saglayici_kod, 'paytr'); assert.equal(o.odeme_bilgi.dogrulama, 'bildirim');
  const gecmis = o.gecmis.length; y = await bildirim(env, dogru); assert.equal(await y.text(), 'OK'); assert.equal(K.oku('siparis:' + NO).gecmis.length, gecmis, 'tekrar bildirim çift işlenmez');

  // dönüş sayfası (iframe içinden) ödenmiş siparişi Ziraat'in değişmemiş sonuç sayfasına üst pencerede gönderir
  const dn = await ist(env, '/odeme/donus/paytr?n=' + encodeURIComponent(den.id));
  const h = await dn.text(); assert.equal(dn.status, 200); assert.ok(h.includes('/odeme/sonuc?n=' + encodeURIComponent(den.id))); assert.ok(h.includes('location.href'));
});

test('seçili sağlayıcı başlatamazsa yeni sağlayıcılardan yedeğe geçilir', async () => {
  const IA = { aktif: true, test: false, api_key: 'sandbox-k', secret_key: 'sandbox-s' };
  const { K, env } = ortam({ 'odeme:altyapi': { kart: 'paytr', yedek: 'iyzico' }, 'odeme:saglayici:iyzico': IA });
  const iyz = (o) => { const c = JSON.parse(o.body).conversationId; return new Response(JSON.stringify({ status: 'success', conversationId: c, token: 'tk', paymentPageUrl: 'https://sandbox-cpp.iyzipay.com?token=tk', signature: createHmac('sha256', IA.secret_key).update(c + ':tk').digest('hex') })); };
  const { d } = await fetchIle((u, o) => (u.endsWith('/get-token') ? new Response(JSON.stringify({ status: 'failed', reason: 'test' })) : u.includes('/checkoutform/initialize') ? iyz(o) : null), () => baslat(env));
  assert.equal(d.tip, 'yonlendir'); assert.equal(d.saglayici, SAGLAYICILAR.find((x) => x.kod === 'iyzico').ad);
  assert.equal(K.oku('siparis:' + NO).pos_deneme.at(-1).s, 'iyzico');
});

test('iyzico dönüşü (/odeme/donus/iyzico) sunucu sorgusuyla doğrulanır; yanlış tutar ödendi sayılmaz', async () => {
  const IA = { aktif: true, test: false, api_key: 'sandbox-k', secret_key: 'sandbox-s' }, ID = NO + 'TIYZ';
  const den = () => SIPARIS(NO, { pos_deneme: [{ id: ID, t: '2026-01-01T00:00:00.000Z', tutar: '1234.50', s: 'iyzico' }] });
  const { K, env } = ortam({ 'odeme:altyapi': { kart: 'iyzico' }, 'odeme:saglayici:iyzico': IA, ['siparis:' + NO]: den() });
  const sz = (x) => (String(x).includes('.') ? String(x).replace(/0+$/, '').replace(/\.$/, '') : String(x));
  const yanit = (paid) => { const d = { status: 'success', paymentStatus: 'SUCCESS', paymentId: 'P9', currency: 'TRY', basketId: ID, conversationId: ID, paidPrice: paid, price: paid, token: 'tk', fraudStatus: 1 };
    d.signature = createHmac('sha256', IA.secret_key).update([d.paymentStatus, d.paymentId, d.currency, d.basketId, d.conversationId, sz(paid), sz(paid), d.token].join(':')).digest('hex'); return d; };
  const donus = (paid) => fetchIle((u) => (u.includes('/checkoutform/auth/ecom/detail') ? new Response(JSON.stringify(yanit(paid))) : null),
    () => ist(env, '/odeme/donus/iyzico?n=' + ID, { method: 'POST', body: new URLSearchParams({ token: 'tk' }) }));
  await donus('5.0'); assert.notEqual(K.oku('siparis:' + NO).odeme_durum, 'odendi', 'yanlış tutar ödendi sayılmaz');
  await K.put('siparis:' + NO, JSON.stringify(den()));
  const r = await donus('1234.5'); assert.equal(r.status, 200); assert.ok((await r.text()).includes('/odeme/sonuc?n=' + ID));
  const o = K.oku('siparis:' + NO); assert.equal(o.odeme_durum, 'odendi'); assert.equal(o.odeme_bilgi.ref, 'P9'); assert.equal(o.odeme_bilgi.saglayici_kod, 'iyzico');
  // başka sağlayıcının yolundan gelen dönüş kabul edilmez
  assert.equal((await ist(env, '/odeme/donus/paytr?n=' + ID)).status, 404);
});

test('özel tahsilat: PayTR bildirimi tahsilatı öder; Ziraat denemesine (s yok) dokunmaz', async () => {
  const ID = 'TH77TABC', b = { merchant_oid: ID, status: 'success', total_amount: '5000', payment_amount: '5000' }; b.hash = paytrHash(b);
  const { K, env } = ortam({ 'tahsilat:77': { id: 77, tutar: 50, durum: 'bekliyor', deneme: [{ id: ID, t: '2026-01-01T00:00:00.000Z', s: 'paytr' }] }, 'tahsilat:78': { id: 78, tutar: 50, durum: 'bekliyor', deneme: [{ id: 'TH78TABC', t: '2026-01-01T00:00:00.000Z' }] } });
  assert.equal(await (await bildirim(env, b)).text(), 'OK'); assert.equal(K.oku('tahsilat:77').durum, 'odendi');
  const b2 = { merchant_oid: 'TH78TABC', status: 'success', total_amount: '5000', payment_amount: '5000' }; b2.hash = paytrHash(b2);
  assert.equal(await (await bildirim(env, b2)).text(), 'OK'); assert.equal(K.oku('tahsilat:78').durum, 'bekliyor');
});

test('iade/iptal: yalnız yeni sağlayıcıyla ödenmiş siparişte bu katmandan; Ziraat ödemesi pos.js\'e kalır', async () => {
  const odenmis = (bilgi) => SIPARIS(NO, { durum: 'yeni', odeme_durum: 'odendi', odeme_bilgi: bilgi });
  let { env } = ortam({ ['siparis:' + NO]: odenmis({ islem: NO + 'TZ', onay: '1' }) });
  assert.equal(await panel(env, 'POST', '/pos/iade', { no: NO, tutar: 10 }), null);
  assert.equal(await panel(env, 'POST', '/pos/iptal', { no: NO }), null);
  assert.equal(await panel(env, 'POST', '/pos/sorgu', { islem: NO + 'TZ' }), null);
  const o2 = ortam({ ['siparis:' + NO]: odenmis({ islem: NO + 'TP', saglayici: 'PayTR', saglayici_kod: 'paytr' }) });
  let x = await panel(o2.env, 'POST', '/pos/iade', { no: NO, tutar: 10 }, null); assert.equal(x.durum, 403, 'panel dışı reddedilir');
  x = await panel(o2.env, 'POST', '/pos/iade', { no: NO, tutar: 5000 }); assert.equal(x.durum, 422, 'tutardan fazla iade reddedilir');
  x = await fetchIle((u) => (u.includes('/iade') ? new Response(JSON.stringify({ status: 'success', is_test: 1, merchant_oid: NO + 'TP', return_amount: '10' })) : null), () => panel(o2.env, 'POST', '/pos/iade', { no: NO, tutar: 10 }));
  assert.equal(x.durum, 200); assert.equal(o2.K.oku('siparis:' + NO).pos_iade.at(-1).tutar, 10);
});

test('panel API: gizli alanlar geri gönderilmez; Ziraat seçeneği ve durumu gelir', async () => {
  const { env } = ortam();
  const { durum, d } = await panel(env, 'GET', '/pos/altyapi');
  assert.equal(durum, 200);
  const metin = JSON.stringify(d);
  for (const gizli of [PA.merchant_key, PA.merchant_salt, ZIRAAT_AYAR.sifre, ZIRAAT_AYAR.anahtar]) assert.ok(!metin.includes(gizli), 'gizli değer sızdı');
  const p = d.data.saglayicilar.find((x) => x.kod === 'paytr');
  assert.deepEqual(p.kayitli, { merchant_key: true, merchant_salt: true }); assert.equal(p.deger.merchant_id, PA.merchant_id);
  assert.equal(p.adresler.bildirim, 'https://site.test/odeme/bildirim/paytr'); assert.equal(p.adresler.donus, 'https://site.test/odeme/donus/paytr');
  assert.equal(d.data.taksit, false); assert.deepEqual([d.data.ziraat.kod, d.data.ziraat.acik, d.data.ziraat.secili], ['ziraat-katilim', true, true]); assert.equal(d.data.durum, null);
});

test('panel API: boş gizli alan eskisini korur; eksik bilgiyle etkinleştirilemez; taksit açılamaz; panel dışından değiştirilemez', async () => {
  const { K, env } = ortam();
  let x = await panel(env, 'PUT', '/pos/altyapi/paytr', { merchant_id: '999', merchant_key: '', aktif: true });
  assert.equal(x.durum, 200); assert.equal(K.oku('odeme:saglayici:paytr').merchant_key, PA.merchant_key); assert.equal(K.oku('odeme:saglayici:paytr').merchant_id, '999');
  x = await panel(env, 'PUT', '/pos/altyapi/iyzico', { api_key: 'k', aktif: true }); assert.equal(x.durum, 422);
  x = await panel(env, 'PUT', '/pos/altyapi', { kart: 'paytr', taksit: true }); assert.equal(x.durum, 409);
  x = await panel(env, 'PUT', '/pos/altyapi', { kart: 'paytr', yedek: 'paytr' }); assert.equal(x.durum, 422);
  x = await panel(env, 'PUT', '/pos/altyapi', { kart: 'ziraat-katilim', yedek: 'paytr' }); assert.equal(x.durum, 422);
  x = await panel(env, 'PUT', '/pos/altyapi', { kart: 'iyzico' }); assert.equal(x.durum, 200); assert.match(x.d.data.uyari, /Ziraat/);
  x = await panel(env, 'PUT', '/pos/altyapi', { kart: 'ziraat-katilim' }); assert.equal(x.durum, 200); assert.equal(x.d.data.uyari, null);
  x = await panel(env, 'PUT', '/pos/altyapi/paratika', { merchant: '1', kullanici: 'u', sifre: 's', api_adres: 'http://duz.example' }); assert.equal(x.durum, 422, 'https olmayan adres reddedilir');
  x = await panel(env, 'PUT', '/pos/altyapi', { kart: 'paytr' }, null); assert.equal(x.durum, 403);
  assert.deepEqual(K.oku('ayar:pos'), ZIRAAT_AYAR, 'ayar:pos hiç değişmedi');
});

test('Ziraat kapalı, PayTR etkin: ödeme linki ve özel tahsilat yeni sağlayıcıyla; sipariş/teklif kartı açık görür', async () => {
  const { K, env } = ortam({ 'ayar:pos': { ...ZIRAAT_AYAR, aktif: false }, 'odeme:altyapi': { kart: 'paytr' } });
  assert.equal(await akis.kartHerhangiAcik(env), true);
  const x = await panel(env, 'POST', '/collections', { tutar: '50' });
  assert.equal(x.durum, 201); assert.match(x.d.data.url, /\/tahsil\/\d+\/[a-f0-9]{24}$/);
  const sayfa = await ist(env, new URL(x.d.data.url).pathname); assert.equal(sayfa.status, 200); assert.ok((await sayfa.text()).includes('/api/odeme/istemci.js'));
  const pl = await panel(env, 'POST', '/orders/' + NO + '/payment-link', { gonder: 'kopya' }); assert.equal(pl.durum, 200); assert.match(pl.d.data.url, /\/ode\//);
  const kapali = ortam({ 'ayar:pos': { ...ZIRAAT_AYAR, aktif: false } });
  assert.equal(await akis.kartHerhangiAcik(kapali.env), false);
  assert.ok(K.oku('ayar:pos'));
});
