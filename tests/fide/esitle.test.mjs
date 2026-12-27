import test from 'node:test';
import assert from 'node:assert/strict';
import { fideEsitle, izgaraYollari, urunLd, uygula, pmDegisim, pmKarsiligi, skuHaritasi, pmHedef, DURUM, RAPOR } from '../../src/tohumexpress/fide-esitle.js';

const ld = (sku, fiyat, stok) => `<script type="application/ld+json">{"@type":"Product","sku":"${sku}","name":"Ürün ${sku}","offers":[{"price":"${fiyat}","availability":"https://schema.org/${stok ? 'InStock' : 'OutOfStock'}"}]}</script>`;
const kv = () => { const m = new Map(); return { m, get: async (k, o) => (m.has(k) ? (o && (o.type === 'json' || o === 'json') ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); } }; };

test('ızgara ve LD okunur', () => {
  assert.deepEqual(izgaraYollari('x<ul class="pmv-izgara"><li><a href="/a"><b>A</b></a></li><li><a href="/b"></a></li><li><a href="/pages/x"></a></li></ul>'), ['/a', '/b']);
  assert.deepEqual(urunLd(ld('PF-0001', 335, true)), { sku: 'PF-0001', ad: 'Ürün PF-0001', fiyat: 335, stokta: true });
});

test('uygula: fiyat, tükendi, yeniden stok (elle kapatılan da Perlit Market stokta ise açılır)', () => {
  const BASE = { urun: { a: ['A', '', 300, 350, 1, ''] } };
  let K = {}; assert.match(uygula(K, BASE, 'a', { fiyat: 379, stokta: true }), /300 → 379/); assert.equal(K.a.fiyat, 379); assert.equal(K.a.eski, null);
  assert.equal(uygula(K, BASE, 'a', { fiyat: 379, stokta: true }), null);
  assert.match(uygula(K, BASE, 'a', { fiyat: 379, stokta: false }), /tükendi/); assert.equal(K.a.stok, 0);
  assert.match(uygula(K, BASE, 'a', { fiyat: 379, stokta: true }), /yeniden stokta/); assert.equal(K.a.stok, 50);
  K = { a: { stok: 0 } }; assert.match(uygula(K, BASE, 'a', { fiyat: 300, stokta: true }), /yeniden stokta/, 'birebir: bizde 0, Perlit Market stokta → açılır');
  K = { h: { yeni: true, sku: 'HF-0051', fiyat: 600, eski: null, stok: 50 } };
  assert.match(uygula(K, BASE, 'h', { fiyat: 600, stokta: false }), /tükendi/, 'panelden eklenen HG Fide de eşitlenir'); assert.equal(K.h.stok, 0);
  assert.equal(uygula(K, BASE, 'yok', { fiyat: 1, stokta: true }), null);
  K = { a: { fiyat: 453, eski: 512 } }; assert.match(uygula(K, BASE, 'a', { fiyat: 453, stokta: true }), /üstü çizili 512/); assert.equal(K.a.eski, null);
});

test('HG Fide (HF-00NN) Perlit Market PF-00NN ile eşleşir', () => {
  assert.equal(pmKarsiligi('HF-0046'), 'PF-0046'); assert.equal(pmKarsiligi('PF-0001'), 'PF-0001'); assert.equal(pmKarsiligi('HG-0001'), null);
  const M = skuHaritasi({ urun: { a: [] }, kimlik: { a: { sku: 'PF-0001' }, 'a|x': { sku: 'PF-0009' } } }, { h: { yeni: true, sku: 'HF-0046' }, z: { sku: 'HF-0047' } });
  assert.deepEqual(M, { 'PF-0001': ['a'], 'PF-0046': ['h'] });
});

test('tur partilerle ilerler, sonunda rapor ve kalkanlar', async () => {
  const sku = Array.from({ length: 32 }, (_, i) => 'PF-' + String(i + 1).padStart(4, '0'));
  const BASE = { urun: {}, kimlik: {} };
  sku.forEach((s, i) => { BASE.urun['f' + i] = ['F' + i, '', 100, null, 1, '']; BASE.kimlik['f' + i] = { sku: s }; });
  BASE.urun.kalkan = ['K', '', 100, null, 1, '']; BASE.kimlik.kalkan = { sku: 'PF-0099' };
  const sayfa = { '/fideler': '<ul class="pmv-izgara">' + sku.map((s) => `<li><a href="/${s}"></a></li>`).join('') + '<li><a href="/PF-0500"></a></li></ul>' };
  sku.forEach((s, i) => { sayfa['/' + s] = ld(s, i === 0 ? 150 : 100, i !== 1); }); sayfa['/PF-0500'] = ld('PF-0500', 200, true);
  const f = async (u) => { const y = u.replace('https://perlitmarket.com', ''); return { ok: !!sayfa[y], status: sayfa[y] ? 200 : 404, text: async () => sayfa[y] }; };
  const env = { SIPARIS: kv() }; let n = 0; const B = []; const bildir = async (v) => { B.push(v); };
  const U = []; const uyar = async (k, b) => { U.push(k); };
  do { await fideEsitle(env, BASE, { fetch: f, simdi: 1e12, bildir, uyar, parti: 6 }); n++; } while (!env.SIPARIS.m.has(RAPOR) && n < 20);
  assert.equal(n, 6, '33 ürün / 6 = 6 çalışma'); assert.deepEqual(U, [], 'sorun yok, uyarı yok');
  const K = JSON.parse(env.SIPARIS.m.get('katalog')), R = JSON.parse(env.SIPARIS.m.get(RAPOR));
  assert.equal(K.f0.fiyat, 150); assert.equal(K.f1.stok, 0); assert.equal(K.kalkan.stok, 0);
  assert.equal(R.okunan, 33); assert.deepEqual(R.yeni.map((x) => x.sku), ['PF-0500']); assert.deepEqual(R.kalkan, ['kalkan']);
  assert.equal(await fideEsitle(env, BASE, { fetch: f, simdi: 1e12 + 36e5 }), null, 'aynı gün yeni tur başlamaz');
  const D = JSON.parse(env.SIPARIS.m.get(DURUM)); assert.ok(D.bitis); assert.equal(D.sonBasarili, 1e12);
  const H = pmHedef(D); assert.equal(H.P['PF-0001'].fiyat, 150); assert.equal(H.kalkanMi('PF-0099'), true); assert.equal(H.kalkanMi('PF-0001'), false);
});

test('Perlit Market açılmazsa ya da az ürün okunursa uyarı; kalkanlara dokunulmaz', async () => {
  const BASE = { urun: { a: ['A', '', 100, null, 1, ''] }, kimlik: { a: { sku: 'PF-0001' } } };
  const env = { SIPARIS: kv() }, U = [];
  const uyar = async (k) => { U.push(k); };
  await fideEsitle(env, BASE, { fetch: async () => ({ ok: false, status: 503 }), uyar, simdi: 1e12 });
  assert.deepEqual(U, ['pm-okuma']);
  const sayfa = { '/fideler': '<ul class="pmv-izgara"><li><a href="/x"></a></li></ul>', '/x': ld('PF-0002', 10, true) };
  const f = async (u) => { const y = u.replace('https://perlitmarket.com', ''); return { ok: !!sayfa[y], status: sayfa[y] ? 200 : 404, text: async () => sayfa[y] }; };
  await fideEsitle(env, BASE, { fetch: f, uyar, simdi: 1e12, bildir: async () => 0 });
  assert.deepEqual(U, ['pm-okuma', 'pm-az']);
  const K = JSON.parse(env.SIPARIS.m.get('katalog') || '{}'); assert.notEqual((K.a || {}).stok, 0, 'az okunan turda kalkan kapatılmaz');
  assert.equal(pmHedef(JSON.parse(env.SIPARIS.m.get(DURUM))).kalkanMi('PF-0001'), false);
});

test('Perlit Market değişiklikleri iki tur arasında bulunur ve bildirilir', async () => {
  assert.deepEqual(pmDegisim({}, { A: { fiyat: 1, stokta: true } }), [], 'ilk turda karşılaştırma yok');
  const L = pmDegisim({ A: { ad: 'a', fiyat: 100, stokta: true }, B: { ad: 'b', fiyat: 5, stokta: true }, C: { ad: 'c', fiyat: 5, stokta: false } },
    { A: { ad: 'a', fiyat: 120, stokta: false }, C: { ad: 'c', fiyat: 5, stokta: true }, D: { ad: 'd', fiyat: 9, stokta: true } });
  assert.deepEqual(L.map((x) => x.sku + ':' + x.tur), ['A:fiyat', 'A:stok', 'C:stok', 'D:yeni', 'B:kalkan']);
  const { SABLON } = await import('../../src/tohumexpress/eposta.js');
  const e = SABLON.fide_degisim({ okunan: 45, pm: L, yeni: [{ sku: 'D', ad: 'd', fiyat: 9 }], degisen: [{ ad: 'a', sku: 'A', d: 'fiyat 100 → 120' }] });
  assert.match(e.konu, /Fide değişikliği: 5 ürün/); assert.match(e.html, /Fiyat 100 TL → 120 TL/); assert.match(e.html, /otomatik yapılanlar/);
});
