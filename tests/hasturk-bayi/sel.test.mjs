// Bayi hız sınırı: selde istek başına KV yazımı yapılmaz (bellek önkontrolü); ödeme dönüşü/bildirimi önkontrolün dışında.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hizSiniri } from '../../src/hasturk-bayi/guvenlik.js';
const kv = () => { const M = new Map(), s = { put: 0 }; return { s, async get(k) { return M.get(k) ?? null; }, async put(k, v) { s.put++; M.set(k, v); } }; };
const istek = (ip) => new Request('https://bayi.example/giris', { headers: { 'CF-Connecting-IP': ip } });
test('giriş seli: 20 istekten sonrası KV yazmadan reddedilir', async () => {
  const env = { BAYI: kv() }; let red = 0;
  for (let i = 0; i < 300; i++) if (await hizSiniri(env, istek('1.1.1.1'), 'giris', 20)) red++;
  assert.equal(red, 280); assert.ok(env.BAYI.s.put <= 20, 'yazma: ' + env.BAYI.s.put);
});
test('ödeme dönüşü ve bildirim önkontrole girmez (davranış eskisi gibi KV sayacıyla)', async () => {
  const env = { BAYI: kv() };
  for (let i = 0; i < 60; i++) assert.equal(await hizSiniri(env, istek('2.2.2.2'), 'donus', 60), false);
  assert.equal(env.BAYI.s.put, 60);
});
