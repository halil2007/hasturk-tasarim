// Kazı kazan: ziyarete göre kademeli indirim (1.–2. %5, 3.–4. %7, 5.+ %10; sipariş veren %5) — sahte KV ile
import test from 'node:test';
import assert from 'node:assert/strict';
import { oyunIstek, kademeDeger } from '../../src/tohumexpress/oyun.js';

const kv = () => { const M = new Map(); return { M, async get(k, t) { const v = M.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, async put(k, v) { M.set(k, String(v)); }, async delete(k) { M.delete(k); }, async list() { return { keys: [] }; } }; };
const j = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json' } });
const AYAR = { aktif: true, tur: 'kazi', min_tutar: 0, gun: 1, dilimler: [{ id: 'd1', etiket: '%5', tur: 'yuzde', deger: 5, agirlik: 1 }, { id: 'd2', etiket: '%10', tur: 'yuzde', deger: 10, agirlik: 0 }], kademe: { aktif: true, alan: 5, esik: [{ z: 1, d: 5 }, { z: 3, d: 7 }, { z: 5, d: 10 }] } };
const istek = (env, p, govde, ip = '203.0.113.7') => oyunIstek(new Request('https://tohumexpress.com' + p, { method: 'POST', headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': ip }, body: JSON.stringify(govde) }), env, p, j).then((r) => r.json());
const kim = 'deneme-kimlik-0001';
async function ziyaret(env, M) { const z = JSON.parse(M.get('oyun-z:' + kim) || '{"n":0,"son":0}'); z.son = 0; M.set('oyun-z:' + kim, JSON.stringify(z)); return istek(env, '/api/oyun/ziyaret', { kimlik: kim }); }

test('kademe hesabı', () => {
  const k = AYAR.kademe;
  assert.deepEqual([1, 2, 3, 4, 5, 9].map((n) => kademeDeger(k, n, false)), [5, 5, 7, 7, 10, 10]);
  assert.equal(kademeDeger(k, 9, true), 5);
});

test('sipariş vermeyen: ziyaret arttıkça kod yükselir, eski kod kapanır', async () => {
  const S = kv(), env = { SIPARIS: S }; S.M.set('app:oyun', JSON.stringify({ ...AYAR, _t: Date.now() }));
  await ziyaret(env, S.M); let r = await istek(env, '/api/oyun', { kimlik: kim }); assert.equal(r.sonuc.kd, 5); const k1 = r.sonuc.kod;
  await ziyaret(env, S.M); r = await istek(env, '/api/oyun', { kimlik: kim }); assert.equal(r.onceki, true); assert.equal(r.sonuc.kd, 5); // 2. ziyaret: aynı kod
  const z3 = await ziyaret(env, S.M); assert.equal(z3.yukselt, true); // 3. ziyaret: yükseldi
  r = await istek(env, '/api/oyun', { kimlik: kim }); assert.equal(r.sonuc.kd, 7); assert.notEqual(r.sonuc.kod, k1);
  assert.equal(JSON.parse(S.M.get('kupon:' + k1)).aktif, false, 'eski kod kapandı');
  assert.equal(JSON.parse(S.M.get('kupon:' + r.sonuc.kod)).deger, 7);
  await ziyaret(env, S.M); await ziyaret(env, S.M); r = await istek(env, '/api/oyun', { kimlik: kim }); assert.equal(r.sonuc.kd, 10);
});

test('30 dakikadan kısa aralık aynı ziyaret sayılır', async () => {
  const S = kv(), env = { SIPARIS: S }; S.M.set('app:oyun', JSON.stringify(AYAR));
  for (let i = 0; i < 6; i++) await istek(env, '/api/oyun/ziyaret', { kimlik: kim });
  assert.equal(JSON.parse(S.M.get('oyun-z:' + kim)).n, 1);
});

test('sipariş veren hep %5 kalır; iptal edilen sipariş sayılmaz', async () => {
  const S = kv(), env = { SIPARIS: S }; S.M.set('app:oyun', JSON.stringify(AYAR));
  for (let i = 0; i < 6; i++) await ziyaret(env, S.M);
  S.M.set('siparis:10001', JSON.stringify({ no: 10001, durum: 'iptal', odeme: 'kart' }));
  await istek(env, '/api/oyun/aldi', { kimlik: kim, no: '10001' });
  let r = await istek(env, '/api/oyun', { kimlik: kim }, '203.0.113.8'); assert.equal(r.sonuc.kd, 10, 'iptal sipariş sayılmaz');
  const S2 = kv(), env2 = { SIPARIS: S2 }; S2.M.set('app:oyun', JSON.stringify(AYAR));
  for (let i = 0; i < 6; i++) await ziyaret(env2, S2.M);
  S2.M.set('siparis:10002', JSON.stringify({ no: 10002, durum: 'hazirlaniyor', odeme: 'eft' }));
  await istek(env2, '/api/oyun/aldi', { kimlik: kim, no: '10002' });
  r = await istek(env2, '/api/oyun', { kimlik: kim }); assert.equal(r.sonuc.kd, 5);
  const yok = await istek(env2, '/api/oyun/aldi', { kimlik: kim, no: '99999' }); assert.ok(yok.hata, 'olmayan sipariş kaydedilmez');
});
