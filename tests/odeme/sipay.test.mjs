// node --test tests/odeme/sipay.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac, createCipheriv, createDecipheriv } from 'node:crypto'; // yalnız testte: Sipay SDK'sının Node algoritmasıyla çapraz kontrol
import sp, { hashKeyUret, hashKeyCoz, hashKeyV2 } from '../../src/tohumexpress/odeme/sipay.js';
import { ctxOlustur } from './_sahte.mjs';

// A: v2 açıkça seçili (resmî SDK v2 vektörleri); A1: v1. Varsayılan (hash_surumu boş) artık v1'dir (denetim: link sonuçları v1 döner).
const A = { test: true, merchant_key: '$2y$10$ORNEKMERCHANTKEY', app_id: 'ornek-app-id', app_secret: 'ornek-app-secret', webhook_anahtari: 'satis', hash_surumu: 'v2' };
const A1 = { ...A, hash_surumu: 'v1' };
const v2 = (parcalar, secret = A.app_secret) => createHmac('sha256', secret).update(parcalar.join('|')).digest('hex');

// @muhammedaksam/sipay-node utils.generateHashKey / validateHashKey ile birebir (PHP SDK'sının Node karşılığı)
const sdkUret = (parcalar, secret, iv, tuz) => {
  const anahtar = createHash('sha256').update(createHash('sha1').update(secret).digest('hex') + tuz).digest('hex').slice(0, 32);
  const c = createCipheriv('aes-256-cbc', anahtar, iv); let e = c.update(parcalar.join('|'), 'binary', 'base64'); e += c.final('base64');
  return `${iv}:${tuz}:${e}`.replace(/\//g, '__');
};
const sdkCoz = (h, secret) => {
  const [iv, tuz, e] = decodeURIComponent(h).replace(/__/g, '/').split(':');
  const anahtar = createHash('sha256').update(createHash('sha1').update(secret).digest('hex') + tuz).digest('hex').slice(0, 32);
  const d = createDecipheriv('aes-256-cbc', Buffer.from(anahtar, 'utf8'), Buffer.from(iv, 'utf8')); let m = d.update(e, 'base64', 'utf8'); m += d.final('utf8'); return m.split('|');
};

test('hash_key: sabit iv/tuz ile SDK algoritmasıyla aynı çıktı', async () => {
  const p = ['150.50', '1', 'TRY', A.merchant_key, 'S100'];
  assert.equal(await hashKeyUret(p, A.app_secret, { iv: 'a1b2c3d4e5f60718', tuz: '9f3e' }), sdkUret(p, A.app_secret, 'a1b2c3d4e5f60718', '9f3e'));
});
test('hash_key: bizim ürettiğimizi SDK çözer, SDK’nın ürettiğini biz çözeriz', async () => {
  const h = await hashKeyUret(['S100', A.merchant_key], A.app_secret);
  assert.deepEqual(sdkCoz(h, A.app_secret), ['S100', A.merchant_key]);
  const h2 = sdkUret(['1', '150.50', 'S100', 'O-9', 'TRY'], A.app_secret, '0123456789abcdef', 'beef');
  assert.deepEqual(await hashKeyCoz(h2, A.app_secret), ['1', '150.50', 'S100', 'O-9', 'TRY']);
  assert.equal(await hashKeyCoz(h2, 'yanlis-secret'), null);
  assert.equal(await hashKeyCoz('bozuk:hash', A.app_secret), null);
});

const isleyici = (durum) => (k) => {
  if (k.url.endsWith('/api/token')) return { govde: { status_code: 100, data: { token: 'TKN', is_3d: 4 } } };
  if (k.url.endsWith('/api/checkstatus')) return { govde: { status_code: 100, transaction_status: 'Completed', invoice_id: 'S100', transaction_amount: 150.5, order_id: 'O-9', cc_no: '4508****1234', ...durum } };
  if (k.url.endsWith('/purchase/link')) return { govde: { status: true, status_code: 100, link: 'https://provisioning.sipay.com.tr/ccpayment/purchase/link/abc' } };
  if (k.url.endsWith('/api/refund')) return { govde: { status_code: 100, ref_no: 'R1' } };
};

test('baslat: token öneksiz (resmî SDK: Authorization: <token>), tek çekim, fatura JSON', async () => {
  const { ctx, istekler } = ctxOlustur(isleyici());
  const r = await sp.baslat(ctx, A, { islemNo: 'S100', tutar: 150.5, donus: 'https://ornek.com/odeme/sonuc', musteri: { ad: 'Ali Veli Kaya', eposta: 'a@ornek.com', tel: '0532 000 00 00' }, sepet: [{ ad: 'Tohum', adet: 1, fiyat: 150.5 }] });
  assert.equal(r.tip, 'yonlendir');
  const i = istekler[1];
  assert.equal(i.basliklar.Authorization, 'TKN');
  assert.equal(i.govde.currency_code, 'TRY'); assert.equal(i.govde.max_installment, undefined); assert.equal(i.govde.hash_key, undefined);
  const f = JSON.parse(i.govde.invoice); assert.equal(f.total, '150.50'); assert.equal(f.invoice_id, 'S100'); assert.equal(f.return_url, 'https://ornek.com/odeme/sonuc');
  assert.equal(f.max_installment, 1); assert.equal(f.sale_web_hook_key, 'satis');
  // resmî SDK testi (testPaymentLinkSignsWithHashV2): hash_hmac('sha256', total|TRY|merchant_key|invoice_id, app_secret)
  assert.equal(f.hash_key, v2(['150.50', 'TRY', A.merchant_key, 'S100']));
  assert.equal(i.govde.name, 'Ali Veli'); assert.equal(i.govde.surname, 'Kaya');
});

test('sonuc: sorgu tamamlandı + tutar eşit → odendi; checkstatus hash v2 (invoice_id|merchant_key), v1 seçilirse çözülebilir', async () => {
  let { ctx, istekler } = ctxOlustur(isleyici());
  assert.equal((await sp.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: {} })).durum, 'odendi');
  assert.equal(istekler[1].govde.hash_key, v2(['S100', A.merchant_key]));
  ({ ctx, istekler } = ctxOlustur(isleyici()));
  assert.equal((await sp.sonuc(ctx, A1, { islemNo: 'S100', tutar: 150.5, govde: {} })).durum, 'odendi');
  assert.deepEqual(await hashKeyCoz(istekler[1].govde.hash_key, A.app_secret), ['S100', A.merchant_key]);
});
test('hash v2: SDK algoritmasıyla aynı (değerler kırpılır)', async () => {
  assert.equal(await hashKeyV2(['100', 'TRY', 'MK', 'INV-1'], 'sec'), v2(['100', 'TRY', 'MK', 'INV-1'], 'sec'));
  assert.equal(await hashKeyV2([' 100 ', 'TRY'], 'sec'), v2(['100', 'TRY'], 'sec'));
});
test('sonuc: yanlış tutar → kontrol (ödendi değil)', async () => {
  const { ctx } = ctxOlustur(isleyici({ transaction_amount: 1 }));
  assert.equal((await sp.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: {} })).durum, 'kontrol');
});
test('sonuc: sorgu başka fatura döndürürse ödendi sayılmaz', async () => {
  const { ctx } = ctxOlustur(isleyici({ invoice_id: 'BASKA' }));
  assert.notEqual((await sp.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, govde: {} })).durum, 'odendi');
});
test('sonuc: başarısız sorgu + iptal dönüşü → red', async () => {
  const { ctx } = ctxOlustur(isleyici({ transaction_status: 'Failed' }));
  assert.equal((await sp.sonuc(ctx, A, { islemNo: 'S100', tutar: 150.5, sorgu: new URLSearchParams('d=f') })).durum, 'red');
});

test('bildirim: sahte hash reddedilir; başka islemNo’lu hash reddedilir; doğrusu kabul edilir', async () => {
  const { ctx } = ctxOlustur(isleyici());
  assert.equal((await sp.bildirim(ctx, A, { invoice_id: 'S100', hash_key: 'sahte' })).gecerli, false);
  const baskasi = await hashKeyUret(['1', '150.50', 'BASKA', 'O-9', 'TRY'], A.app_secret);
  assert.equal((await sp.bildirim(ctx, A, { invoice_id: 'S100', hash_key: baskasi })).gecerli, false);
  const yanlisSecret = await hashKeyUret(['1', '150.50', 'S100', 'O-9', 'TRY'], 'baska-secret');
  assert.equal((await sp.bildirim(ctx, A, { invoice_id: 'S100', hash_key: yanlisSecret })).gecerli, false);
  const dogru = await hashKeyUret(['1', '150.50', 'S100', 'O-9', 'TRY'], A.app_secret);
  const r = await sp.bildirim(ctx, A, { invoice_id: 'S100', hash_key: dogru, status_code: '100' });
  assert.equal(r.gecerli, true); assert.equal(r.durum, 'odendi'); assert.equal(sp.bildirimTutarUyar(r, 150.5), true); assert.equal(sp.bildirimTutarUyar(r, 99), false);
});
test('bildirim v2: HMAC(status|total|invoice_id|order_id|currency_code); alan değişirse ya da başka sipariş ise ret', async () => {
  const { ctx } = ctxOlustur(isleyici());
  const b = { status: 'Completed', total: '150.50', invoice_id: 'S100', order_id: 'O-9', currency_code: 'TRY' };
  const h = v2([b.status, b.total, b.invoice_id, b.order_id, b.currency_code]);
  assert.equal((await sp.bildirim(ctx, A, { ...b, hash_key: h })).durum, 'odendi');
  assert.equal((await sp.bildirim(ctx, A, { ...b, total: '1.00', hash_key: h })).gecerli, false);
  assert.equal((await sp.bildirim(ctx, A, { ...b, invoice_id: 'S101', hash_key: h })).gecerli, false);
  assert.equal((await sp.bildirim(ctx, A, { ...b, hash_key: v2([b.status, b.total, b.invoice_id, b.order_id, b.currency_code], 'baska') })).gecerli, false);
  // geçerli imzalı bildirim ama sorguda başka fatura → ödendi değil
  const { ctx: c2 } = ctxOlustur(isleyici({ invoice_id: 'BASKA' }));
  assert.notEqual((await sp.bildirim(c2, A, { ...b, hash_key: h })).durum, 'odendi');
});

test('iade: hash amount|invoice_id|merchant_key (v2 ve v1)', async () => {
  let { ctx, istekler } = ctxOlustur(isleyici());
  const iadeIstegi = () => istekler.find((i) => i.url.endsWith('/api/refund'));
  assert.equal((await sp.iade(ctx, A, { islemNo: 'S100', tutar: 20 })).ok, true);
  assert.equal(iadeIstegi().govde.hash_key, v2(['20.00', 'S100', A.merchant_key])); assert.equal(iadeIstegi().govde.amount, '20.00');
  ({ ctx, istekler } = ctxOlustur(isleyici()));
  assert.equal((await sp.iade(ctx, A1, { islemNo: 'S100', tutar: 20 })).ok, true);
  assert.deepEqual(await hashKeyCoz(iadeIstegi().govde.hash_key, A.app_secret), ['20.00', 'S100', A.merchant_key]);
});
test('aciklama lisans notunu içerir', () => { assert.match(sp.aciklama, /kısmi durdurma/); assert.match(sp.aciklama, /yürütmesini durdurdu/); });

test('test(): token hatası', async () => {
  const { ctx } = ctxOlustur(() => ({ govde: { status_code: 30, status_description: 'Invalid credentials' } }));
  const r = await sp.test(ctx, A); assert.equal(r.ok, false); assert.match(r.mesaj, /Invalid/);
});
