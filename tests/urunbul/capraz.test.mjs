// Ürün Bul çapraz satış (Tohum Express): ürün eşleştirmesi (items[].x, temel dosya) + bu sitenin siparişleri (urunbul-veri)
// node --import ./tests/odeme/cf-yukle.mjs --test tests/urunbul/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { uygula, xBirlestir, ayarTemizle, urunbulHtml } from '../../src/tohumexpress/urunbul.js';

test('ürün eşleştirmesi: çilek fidesi ↔ çilek toprağı, sebze fidesi ↔ sebze toprağı, aromatik ↔ aromatik toprak', () => {
  const T = JSON.parse(execFileSync('node', ['scripts/tohumexpress-tamamla.mjs', 'albion-cilek-fidesi-6-adet', 'hg-cilek-topragi', 'yedikule-marul-fidesi-12-adet',
    'hg-bol-verimli-sebze-topragi', 'cikolata-kokulu-nane-fidesi-6-adet', 'hg-aromatik-bitkiler-icin-saksi-topragi', 'kendi-toprak-karisimini-olustur'], { encoding: 'utf8' }));
  assert.equal(T['albion-cilek-fidesi-6-adet'][0], 'hg-cilek-topragi');
  // Öneri motoru (src/tohumexpress/oneri.js): ilk sıra eşleşen fide, ardından farklı türden tamamlayıcılar (gübre, yetiştirme alanı)
  assert.match(T['hg-cilek-topragi'][0], /cilek-fidesi/);
  assert.equal(T['yedikule-marul-fidesi-12-adet'][0], 'hg-bol-verimli-sebze-topragi', 'yapraklı sebze fidesi sebze toprağına');
  assert.match(T['hg-bol-verimli-sebze-topragi'][0], /fide/);
  assert.equal(T['cikolata-kokulu-nane-fidesi-6-adet'][0], 'hg-aromatik-bitkiler-icin-saksi-topragi');
  assert.match(T['hg-aromatik-bitkiler-icin-saksi-topragi'][0], /fide/);
  assert.ok(T['hg-aromatik-bitkiler-icin-saksi-topragi'].filter((s) => /fide/.test(s)).every((s) => !/marul|pazi|hardal|tatsoi/.test(s)));
  assert.ok(!T['kendi-toprak-karisimini-olustur'].some((s) => /topra/.test(s)), 'karışım kendi yerine geçen toprak önermez');
});

test('Ürün Bul verisi: x ürün düzeyinde, sipariş sayısı (xn) yok; trend yalnız bu sitedeki ürünler; başlık "Yanına iyi gider"', () => {
  const d = JSON.parse(readFileSync('taslak/tohumexpress-urunbul/products.json', 'utf8'));
  const I = Object.fromEntries(d.items.map((x) => [x.s, x]));
  assert.equal(I['albion-cilek-fidesi-6-adet'].x[0], 'hg-cilek-topragi');
  assert.ok(I['hg-cilek-topragi'].x.some((s) => s.startsWith('albion-cilek-fidesi'))); // 6'lı ya da 30'lu paket (ortak satış verisine göre)
  assert.ok(d.items.every((x) => !x.xn && (x.x || []).every((s) => I[s] && s !== x.s)));
  for (const k of ['best', 'rising', 'season']) assert.ok((d.trend[k] || []).every((s) => I[s]));
  assert.equal(d.config.teUB.metin['Bunu alanlar bunları da aldı'], 'Yanına iyi gider');
});

test('bu sitenin siparişleri: ayar kaydedilmemişken de öne eklenir, eşleştirme arkada kalır; çok satanlar', () => {
  const base = { config: { teUB: { metin: { a: 'b' } } }, cats: [], items: [{ s: 'f', x: ['t1', 't2'] }, { s: 'g' }] };
  const veri = { t: '1', x: { f: [['k', 4], ['t2', 2]], g: [['g', 9]] }, best: ['k'] };
  const o = uygula(base, null, veri, 'products');
  assert.deepEqual(o.items[0].x, ['k', 't2', 't1']); assert.deepEqual(o.items[0].xn, [4, 2]);
  assert.equal(o.items[1].x, undefined, 'kendisiyle eşleşme atılır');
  assert.deepEqual(o.config.bestsellers, ['k']);
  assert.equal(uygula(base, null, null, 'products'), base);
  // Panel ayarı varken: varsayılan "ikisi" + otomatik çok satan; temel metinler panel metinleriyle birleşir
  const A = ayarTemizle({ metinler: { 'Sepete ekle': 'Ekle' } });
  assert.equal(A.capraz.mod, 'ikisi'); assert.equal(A.capraz.cokSatan, 'otomatik');
  const o2 = uygula(base, A, veri, 'products');
  assert.deepEqual(o2.items[0].x, ['k', 't2', 't1']); assert.deepEqual(o2.config.teUB.metin, { a: 'b', 'Sepete ekle': 'Ekle' });
  assert.deepEqual(xBirlestir({ s: 'a', x: ['b'] }, []), { s: 'a', x: ['b'] });
});

test('sayfa etiketi: ayar yokken de ek betik eklenir (varsayılan metinler)', async () => {
  const H = '<!-- URUNBUL --><script src="/urunbul/kopru.js"></script><script src="/urunbul/pm-search.js" async></script>';
  const kv = { get: async () => null };
  assert.equal(await urunbulHtml({ SIPARIS: kv }, H), H.replace('<!-- URUNBUL -->', '<!-- URUNBUL --><script src="/urunbul/ozel.js?v=0" defer></script>'));
});

test('sipariş algoritması (HasTürk ile aynı): en az 2 sipariş, kaldıraç ≥ 1, toptan sipariş çift üretmez; çok satan ve yükselen', async () => {
  const { urunbulVeriHesapla_ } = await import('../../src/tohumexpress/urunbul.js');
  const now = Date.parse('2026-12-05T12:00:00Z'), gun = (g) => new Date(now - g * 864e5).toISOString();
  const S = (g, ...L) => ({ durum: 'yeni', odeme: 'havale', tarih: gun(g), kalemler: L.map((a) => ({ anahtar: a, adet: 1 })) });
  const L = [S(1, 'fide', 'toprak|5 Lt'), S(2, 'fide', 'toprak|10 Lt'), S(3, 'fide', 'gubre'), S(40, 'toprak|5 Lt', 'x'), S(1, 'fide'),
    { ...S(1, 'fide', 'gubre'), durum: 'iptal' }, S(5, ...Array.from({ length: 16 }, (_, i) => 'k' + i))];
  const v = urunbulVeriHesapla_(L, now, '2026-01-01');
  assert.equal(urunbulVeriHesapla_(L, now).siparis, 0, 'varsayılan başlangıçtan (6 Aralık 2026) önceki test siparişleri sayılmaz');
  assert.deepEqual(v.x.fide, [['toprak', 2]]); assert.deepEqual(v.x.toprak, [['fide', 2]]);
  assert.equal(v.x.gubre, undefined, 'tek siparişte birlikte: çift sayılmaz');
  assert.equal(v.x.k0, undefined, 'toptan sipariş çift üretmez');
  assert.deepEqual(v.best.slice(0, 2), ['fide', 'toprak']);
  assert.ok(v.rising.includes('fide')); assert.equal(v.siparis, 6);
  const o = uygula({ config: {}, cats: [], items: [], trend: { best: ['h1', 'fide'], rising: ['h2'] } }, null, v, 'products');
  assert.deepEqual(o.trend.best.slice(0, 3), ['fide', 'toprak', 'h1']); assert.equal(o.trend.rising[o.trend.rising.length - 1], 'h2');
});

test('Ürün Bul: canlı fiyat ve stok (katalog) products.json\'a uygulanır', async () => {
  const { urunbulCanli } = await import('../../src/tohumexpress/urunbul.js');
  const s = JSON.stringify({ items: [
    { s: 'a', p: 424, st: 1 }, { s: 'b', p: 100, st: 0 }, { s: 'c', p: 50, st: 1, v: [{ name: '1 KG', p: 50, st: 1 }, { name: '5 KG', p: 200, st: 1 }] }, { s: 'yok', p: 1, st: 1 }] });
  const U = {
    a: { active: true, variant_type: null, variants: [{ price: 512, list_price: null, in_stock: false }] },
    b: { active: true, variant_type: null, variants: [{ price: 90, list_price: 120, in_stock: true }] },
    c: { active: true, variant_type: 'Paket boyutu', variants: [{ variant_name: '1 KG', price: 60, in_stock: false }, { variant_name: '5 KG', price: 210, in_stock: true }] },
  };
  const J = JSON.parse(urunbulCanli(s, (sl) => U[sl] || null));
  assert.deepEqual(J.items[0], { s: 'a', p: 512, st: 0 });
  assert.deepEqual(J.items[1], { s: 'b', p: 120, d: 90, st: 1 });
  assert.equal(J.items[2].st, 1); assert.equal(J.items[2].p, 210, 'başlayan fiyat: stoktaki en ucuz seçenek'); assert.equal(J.items[2].v[0].st, 0); assert.equal(J.items[2].v[0].p, 60);
  assert.deepEqual(J.items[3], { s: 'yok', p: 1, st: 1 });
  assert.equal(urunbulCanli('bozuk', () => null), 'bozuk');
});

test('Ürün Bul: canlı harita 6 saatte bir yenilenir, yayından sonra hemen', async () => {
  const { urunbulCanliHarita, CANLI_ARA } = await import('../../src/tohumexpress/urunbul.js');
  const m = new Map(), env = { SIPARIS: { get: async (k) => (m.has(k) ? JSON.parse(m.get(k)) : null), put: async (k, v) => { m.set(k, v); } } };
  let okuma = 0, stok = false; const kat = async () => { okuma++; return {}; };
  const dis = (sl) => ({ active: true, variant_type: null, variants: [{ price: 10, list_price: null, in_stock: stok }] });
  const base = JSON.stringify({ items: [{ s: 'a', p: 10, st: 1 }] });
  assert.equal((await urunbulCanliHarita(env, base, kat, dis, 1000)).a.variants[0].in_stock, false); assert.equal(okuma, 1);
  stok = true;
  assert.equal((await urunbulCanliHarita(env, base, kat, dis, 1000 + CANLI_ARA - 1)).a.variants[0].in_stock, false, '6 saat dolmadan eski görüntü'); assert.equal(okuma, 1);
  assert.equal((await urunbulCanliHarita(env, base, kat, dis, 1000 + CANLI_ARA)).a.variants[0].in_stock, true, '6 saatte yenilenir'); assert.equal(okuma, 2);
  await urunbulCanliHarita(env, base + ' ', kat, dis, 1001 + CANLI_ARA); assert.equal(okuma, 3, 'yayından sonra (temel dosya değişti) hemen yenilenir');
});

test('ortak veri (üç site): ilgi puanı ve çok satanlar canlı gelir; bu sitenin siparişleri önde, sitede olmayan ürün önerilmez', async () => {
  const { ortakOzet, uygula } = await import('../../src/tohumexpress/urunbul.js');
  const base = { items: [{ s: 'a', x: ['b'], h: 1 }, { s: 'b' }, { s: 'c' }], trend: { best: ['c'] }, config: {} };
  const o = ortakOzet({ updated: 't', items: [{ s: 'a', h: 9, x: ['yok', 'c', 'b'] }, { s: 'yok', h: 5 }], trend: { best: ['yok', 'b'], q: ['saksı'] } });
  const r = uygula(base, null, { t: 'v', x: { a: [['c', 2]] }, best: ['a'], ortak: o }, 'products');
  const A = r.items.find((i) => i.s === 'a');
  assert.equal(A.h, 9);
  assert.deepEqual(A.x, ['c', 'b']); // kendi sipariş (c) önde, eşleştirme (b), ortak veride olup sitede olmayan (yok) yok
  assert.deepEqual(r.trend.best.slice(0, 3), ['a', 'b', 'c']);
  assert.deepEqual(r.trend.q, ['saksı']);
  assert.equal(JSON.stringify(uygula(base, null, null, 'products')), JSON.stringify(base)); // veri yoksa aynen
});

test('Ürün Bul: tükenen ürün aramada ve önerilerde yok, kategori sayısı kalanlara göre; temel dosya değişmez', async () => {
  const { urunbulYanit, urunbulStoktakiler } = await import('../../src/tohumexpress/urunbul.js');
  const cats = [{ id: 'k', n: 'Tohum', k: 3 }, { id: 'k1', n: 'Sebze', p: 'k', k: 3 }];
  const base = JSON.stringify({ config: { crossSell: [{ when: ['Tohum'], offer: ['a', 'b'] }] }, cats, trend: { best: ['a', 'b', 'c'], rising: ['b'] }, items: [
    { s: 'a', c: ['k1'], st: 1, x: ['b', 'c'], xr: ['bir', 'iki'] },
    { s: 'b', c: ['k1'], st: 1 },
    { s: 'c', c: ['k1'], st: 1, v: [{ name: '1 KG', st: 0 }, { name: '5 KG', st: 0 }] }] });
  const dis = (sl) => (sl === 'b' ? { active: true, variant_type: null, variants: [{ price: 5, in_stock: false }] } : null);
  const P = JSON.parse(await (await urunbulYanit(null, '/urunbul/products.json', base, {}, { canli: dis })).text());
  assert.deepEqual(P.items.map((x) => x.s), ['a'], 'canlı stokta biten (b) ve bütün seçenekleri biten (c) çıkar');
  assert.deepEqual(P.items[0].x, []); assert.deepEqual(P.items[0].xr, []);
  assert.deepEqual(P.trend, { best: ['a'], rising: [] });
  assert.deepEqual(P.config.crossSell[0].offer, ['a']);
  assert.deepEqual(P.cats.map((c) => c.k), [1, 1]);
  const menu = JSON.stringify({ cats, trend: { best: ['a', 'b'] }, dmp: { k: ['b', 'a'] } });
  const M = JSON.parse(await (await urunbulYanit(null, '/urunbul/menu.json', menu, {}, { urunlerStr: base, canli: dis })).text());
  assert.deepEqual(M.trend.best, ['a']); assert.deepEqual(M.dmp.k, ['a']); assert.deepEqual(M.cats.map((c) => c.k), [1, 1]);
  assert.equal(JSON.parse(base).items.length, 3, 'temel dosya (kategori ve ürün sayfaları) aynen');
  const hepsi = JSON.stringify({ items: [{ s: 'a', st: 1 }] }); assert.equal(urunbulStoktakiler(hepsi), hepsi, 'tükenen yoksa bayt bayt aynı');
});
