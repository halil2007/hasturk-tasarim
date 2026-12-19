// Değerlendirme daveti SMS'i: teslimden 24 saat sonra, bir kez, kısa bağlantıyla; gönderim siparişin zaman çizelgesine yazılır (sahte KV ve sahte NetGSM)
import test from 'node:test';
import assert from 'node:assert/strict';
import { smsSiparisGonder, degSmsZamanla } from '../../src/tohumexpress/sms.js';

const kv = () => { const M = new Map(); return { M, async get(k, t) { const v = M.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, async put(k, v) { M.set(k, String(v)); }, async delete(k) { M.delete(k); }, async list() { return { keys: [] }; } }; };

test('teslim → sıraya girer; 24 saat dolunca tek SMS, zaman çizelgesine yazılır', async () => {
  const S = kv(), env = { SIPARIS: S }, giden = [];
  S.M.set('ayar:sms', JSON.stringify({ kullanici: 'k', sifre: 's', baslik: 'B', olay: { teslim: false } }));
  const o = { no: 10900, durum: 'teslim_edildi', musteri: { ad: 'Deneme Kişi', tel: '05550000000', eposta: 'deneme@example.com' }, kalemler: [{ slug: 'a', adet: 1 }] };
  S.M.set('siparis:10900', JSON.stringify(o));
  const f0 = globalThis.fetch; globalThis.fetch = async (u, x) => { giden.push(JSON.parse(x.body)); return new Response(JSON.stringify({ code: '00', jobid: '1' })); };
  try {
    await smsSiparisGonder(env, o, 'teslim');
    assert.equal(giden.length, 0, 'teslim SMS kapalı; davet hemen gitmez');
    const L = JSON.parse(S.M.get('deg-sms-bekleyen')); assert.equal(L.length, 1);
    const yardim = { kisaLink: async (x) => 'https://tohumexpress.com/d/' + x.no + '/0123456789abcdef', degerlendirildi: async () => false };
    await degSmsZamanla(env, yardim); assert.equal(giden.length, 0, '24 saat dolmadı');
    L[0].t = new Date(Date.now() - 25 * 3600e3).toISOString(); S.M.set('deg-sms-bekleyen', JSON.stringify(L));
    await degSmsZamanla(env, yardim); assert.equal(giden.length, 1);
    const m = giden[0].messages[0].msg; assert.ok(m.includes('/d/10900/') && m.length <= 155, m);
    const o2 = JSON.parse(S.M.get('siparis:10900')); assert.ok(o2.sms.yorum); assert.match(o2.gecmis.at(-1).m, /SMS ile gönderildi/);
    assert.equal(JSON.parse(S.M.get('deg-sms-bekleyen')).length, 0);
    await smsSiparisGonder(env, o2, 'teslim'); assert.equal(JSON.parse(S.M.get('deg-sms-bekleyen')).length, 0, 'gönderilmiş siparişe ikinci kez sıra yok');
  } finally { globalThis.fetch = f0; }
});

test('tüm ürünler değerlendirildiyse SMS gitmez', async () => {
  const S = kv(), env = { SIPARIS: S }, giden = [];
  S.M.set('ayar:sms', JSON.stringify({ kullanici: 'k', sifre: 's', baslik: 'B' }));
  S.M.set('siparis:10901', JSON.stringify({ no: 10901, durum: 'teslim_edildi', musteri: { tel: '05550000000', eposta: 'd@example.com' } }));
  S.M.set('deg-sms-bekleyen', JSON.stringify([{ no: 10901, t: new Date(Date.now() - 30 * 3600e3).toISOString() }]));
  const f0 = globalThis.fetch; globalThis.fetch = async (u, x) => { giden.push(1); return new Response('{"code":"00"}'); };
  try { await degSmsZamanla(env, { kisaLink: async () => 'x', degerlendirildi: async () => true }); assert.equal(giden.length, 0); } finally { globalThis.fetch = f0; }
});
