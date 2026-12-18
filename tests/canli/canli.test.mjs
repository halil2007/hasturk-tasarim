// Canlı takip DO: bugünkü şehir sayıları, sipariş şehirleri ve trafik kaynakları (/olay → /durum)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Canli, kaynakTuru } from '../../src/tohumexpress/canli.js';

const depo = () => { const M = new Map(); return { M, get: async (k) => structuredClone(M.get(k)), put: async (k, v) => { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) M.set(a, structuredClone(b)); else M.set(k, structuredClone(v)); }, delete: async (k) => M.delete(k), list: async ({ prefix = '' } = {}) => new Map([...M].filter(([k]) => k.startsWith(prefix))) }; };
const kur = () => { const st = depo(), K = new Map(); const env = { SIPARIS: { get: async (k, t) => { const v = K.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; } } }; return { d: new Canli({ storage: st }, env), st, K }; };
const olay = (d, v) => d.fetch(new Request('https://canli/olay', { method: 'POST', body: JSON.stringify({ ipk: 'x' + Math.random(), sayfa: '/', ...v }) }));
const durum = async (d) => (await d.fetch(new Request('https://canli/durum'))).json();

test('bugunSehir tekil ziyaretçiyi şehir bazında sayar, siparisSehir siparişleri', async () => {
  const { d, K } = kur();
  await olay(d, { sid: 'aaaaaaaa1', tur: 'gor', ref: 'https://www.google.com/', geo: { sehir: 'Ankara', ulke: 'TR', lat: 39.93, lon: 32.85 } });
  await olay(d, { sid: 'aaaaaaaa1', tur: 'kalp', geo: { sehir: 'Ankara', ulke: 'TR', lat: 39.93, lon: 32.85 } }); // aynı oturum ikinci kez sayılmaz
  await olay(d, { sid: 'bbbbbbbb2', tur: 'gor', ref: 'https://l.instagram.com/', geo: { sehir: 'Ankara', ulke: 'TR', lat: 39.9, lon: 32.8 } });
  await olay(d, { sid: 'cccccccc3', tur: 'gor', geo: { sehir: 'Berlin', ulke: 'DE', lat: 52.52, lon: 13.4 } });
  K.set('siparis:20001', JSON.stringify({ no: 20001, tarih: new Date().toISOString(), toplam: 150, durum: 'yeni', odeme: 'eft' }));
  await olay(d, { sid: 'bbbbbbbb2', tur: 'siparis', no: 20001, geo: { sehir: 'Ankara', ulke: 'TR', lat: 39.9, lon: 32.8 } });
  const r = await durum(d);
  assert.equal(r.bugunSehir.Ankara.n, 2); assert.equal(r.bugunSehir.Berlin.n, 1); assert.equal(r.bugunSehir.Berlin.ulke, 'DE');
  assert.deepEqual([r.bugunSehir.Ankara.lat, r.bugunSehir.Ankara.lon], [39.9, 32.8]); // son bilinen konum
  assert.equal(r.siparisSehir.Ankara.n, 1); assert.equal(r.siparisSehir.Berlin, undefined);
  assert.deepEqual(Object.fromEntries(r.kaynaklar), { Google: 1, 'Instagram/Facebook': 1, 'Doğrudan': 1 });
  assert.ok(r.noktalar.every((n) => 'ulke' in n));
  // eski alanlar yerinde
  for (const k of ['anlik', 'mobil', 'bugun', 'dakika', 'hareket30', 'asamaAnlik', 'noktalar', 'sayfalar', 'sehirler', 'akis']) assert.ok(k in r, k);
  assert.equal(r.bugun.ziyaretci, 3); assert.equal(r.bugun.siparis, 1);
});

test('şehir haritası en çok 200 şehir tutar ve günlük kayda yazılır', async () => {
  const { d, st } = kur();
  for (let i = 0; i < 230; i++) await olay(d, { sid: 'sehir' + String(i).padStart(5, '0'), tur: 'gor', geo: { sehir: 'Sehir' + i, ulke: 'TR', lat: 39, lon: 33 } });
  const r = await durum(d); assert.equal(Object.keys(r.bugunSehir).length, 200);
  await new Promise((ok) => setTimeout(ok, 5200)); // kayıt 5 sn'de bir birleştirilir
  const k = [...st.M.keys()].find((x) => x.startsWith('sehir:')); assert.ok(k); assert.equal(Object.keys(st.M.get(k).z).length, 200);
  const g = await (await d.fetch(new Request('https://canli/gunluk'))).json(); assert.ok(!('z' in g[0]) && !('sehir' in g[0])); // /gunluk (dönüşüm raporu) değişmedi
});

test('kaynak türü', () => {
  assert.equal(kaynakTuru('https://www.google.com.tr/', '/'), 'Google');
  assert.equal(kaynakTuru('', '/?gclid=abc'), 'Google reklam');
  assert.equal(kaynakTuru('https://chatgpt.com/', '/'), 'Yapay zekâ');
  assert.equal(kaynakTuru('', '/?utm_source=%E0%A4'), 'Diğer site'); // bozuk kodlama hata vermez
  assert.equal(kaynakTuru('', '/'), 'Doğrudan');
});
