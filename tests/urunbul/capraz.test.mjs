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
  assert.ok(T['hg-cilek-topragi'].slice(0, 3).every((s) => /cilek-fidesi/.test(s)));
  assert.equal(T['yedikule-marul-fidesi-12-adet'][0], 'hg-bol-verimli-sebze-topragi', 'yapraklı sebze fidesi sebze toprağına');
  assert.ok(T['hg-bol-verimli-sebze-topragi'].slice(0, 5).every((s) => /fide/.test(s)));
  assert.equal(T['cikolata-kokulu-nane-fidesi-6-adet'][0], 'hg-aromatik-bitkiler-icin-saksi-topragi');
  assert.ok(T['hg-aromatik-bitkiler-icin-saksi-topragi'].slice(0, 4).every((s) => /fide/.test(s) && !/marul|pazi|hardal|tatsoi/.test(s)));
  assert.ok(!T['kendi-toprak-karisimini-olustur'].some((s) => /topra/.test(s)), 'karışım kendi yerine geçen toprak önermez');
});

test('Ürün Bul verisi: x ürün düzeyinde, sipariş sayısı (xn) yok; trend yalnız bu sitedeki ürünler; başlık "Yanına iyi gider"', () => {
  const d = JSON.parse(readFileSync('taslak/tohumexpress-urunbul/products.json', 'utf8'));
  const I = Object.fromEntries(d.items.map((x) => [x.s, x]));
  assert.equal(I['albion-cilek-fidesi-6-adet'].x[0], 'hg-cilek-topragi');
  assert.ok(I['hg-cilek-topragi'].x.includes('albion-cilek-fidesi-6-adet'));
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
