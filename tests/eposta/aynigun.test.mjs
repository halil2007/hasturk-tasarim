// Aynı gün kargo: saat hesabı (Türkiye saati, kargo günleri, tatiller) ve panel ayar doğrulaması
import test from 'node:test';
import assert from 'node:assert/strict';
import { AYG_JS, aygPanelApi, aygIstemci, AYG_VARSAYILAN } from '../../src/tohumexpress/aynigun.js';

const kod = AYG_JS.slice(AYG_JS.indexOf('var GUN'), AYG_JS.indexOf('function sure'));
const plan = new Function(kod + '; return plan;')();
const A = aygIstemci({ ...AYG_VARSAYILAN, tatil: ['2026-12-21'] });
const t = (s) => Date.parse(s);

test('15:00 öncesi iş günü: bugün kargoda, kalan süre doğru', () => {
  const P = plan(A, t('2026-12-17T09:20:00Z')); // Perşembe 12:20 TSİ
  assert.equal(P.bugun, 1); assert.equal(P.kalan, (2 * 60 + 40) * 60e3);
});
test('15:00 sonrası Cuma: Pazartesi tatilse Salı', () => {
  assert.deepEqual(plan(A, t('2026-12-18T12:00:00Z')), { bugun: 0, gun: 'Salı' }); // Cuma 15:00 TSİ (tam kesim) ve Pazartesi 21 Aralık tatil
  assert.deepEqual(plan(aygIstemci(AYG_VARSAYILAN), t('2026-12-18T13:30:00Z')), { bugun: 0, gun: 'Pazartesi' });
});
test('akşam saatinde ertesi gün "yarın"; TSİ gece yarısı geçişi doğru', () => {
  assert.deepEqual(plan(A, t('2026-12-16T18:00:00Z')), { bugun: 0, gun: 'yarın' }); // Çarşamba 21:00 TSİ
  assert.equal(plan(A, t('2026-12-16T21:30:00Z')).bugun, 1); // UTC hâlâ Çarşamba, TSİ Perşembe 00:30
});
test('sabit resmî tatil (29 Ekim) kargo günü sayılmaz', () => {
  assert.deepEqual(plan(A, t('2027-10-29T06:00:00Z')), { bugun: 0, gun: 'Pazartesi' }); // 29 Ekim 2027 Cuma
});

function kv() { const m = new Map(); return { m, get: async (k, x) => (m.has(k) ? (x === 'json' ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => m.set(k, v) }; }
const istek = (b) => new Request('https://x/api/v1/settings/same-day', { method: 'PUT', body: JSON.stringify(b) });
const j = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
test('panel ayarı: geçersiz saat, boş gün ve hatalı tarih reddedilir; geçerli kaydedilir', async () => {
  const env = { SIPARIS: kv() };
  assert.equal((await aygPanelApi(istek({ saat: '25:00' }), env, '/settings/same-day', j)).status, 422);
  assert.equal((await aygPanelApi(istek({ gunler: [] }), env, '/settings/same-day', j)).status, 422);
  assert.equal((await aygPanelApi(istek({ tatil: '2027-13-40' }), env, '/settings/same-day', j)).status, 422);
  const r = await aygPanelApi(istek({ saat: '14:30', gunler: [1, 2, 3, 4, 5, 6], tatil: '2027-03-09\n2027-03-10', haric_marka: ['HG Fide'], aktif: true }), env, '/settings/same-day', j);
  assert.equal(r.status, 200); const k = JSON.parse(env.SIPARIS.m.get('ayar:aynigun'));
  assert.equal(k.saat, '14:30'); assert.deepEqual(k.gunler, [1, 2, 3, 4, 5, 6]); assert.deepEqual(k.tatil, ['2027-03-09', '2027-03-10']); assert.deepEqual(k.haric_marka, ['HG Fide']);
});
