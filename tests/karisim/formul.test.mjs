// Bitkiye özel karışım tablosu (veri/tohumexpress/karisim-formuller.json) ve /urunbul/tarif (src/tohumexpress/karisim.js)
// node --import ./tests/odeme/cf-yukle.mjs --test tests/karisim/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { karisimYanit, formulBul, tabloTarif, widgetParca, katla, WIDGET_KARSILIK } from '../../src/tohumexpress/karisim.js';

const T = JSON.parse(readFileSync('veri/tohumexpress/karisim-formuller.json', 'utf8'));
const dosya = join(mkdtempSync(join(tmpdir(), 'kar-')), 'kv.json');
execFileSync('python3', ['scripts/tohumexpress-urun-ekle-karisim.py', '--yerel', dosya, '--deneme'], { stdio: 'pipe' });
const { set } = JSON.parse(readFileSync(dosya, 'utf8'));
const SET = new Set(set.secenekler.filter((x) => x.tur === 'evet').map((x) => x.id));
// Ürün Bul'un tanıdığı anahtarlar (public/pm-search.js > KAR_AD)
const WIDGET = new Set(['sphagnum', 'asidik', 'cocopeat', 'pomza', 'ince-perlit', 'kalin-perlit', 'vermikulit', 'solucan', 'leonardit', 'orman', 'bentonit', 'biochar', 'coco-fiber', 'coco-chips', 'beyaz-pomza', 'dere-kumu', 'zeolit']);  // dere-kumu, zeolit: TE kopyasına yayında eklenir
const top = (p) => Math.round(p.reduce((a, r) => a + r[0], 0) * 1000) / 1000;

test('tabloda 164 bitki; her bitkinin adı, eşleştirme adları ve oranları var', () => {
  assert.equal(T.bitkiler.length, 164);
  for (const b of T.bitkiler) {
    assert.ok(b.ad && b.parts.length, b.ad);
    assert.ok(b.adlar.length && b.adlar.every((a) => a === katla(a)), b.ad + ': adlar küçük harf ve Türkçe harfsiz olmalı');
  }
});

test('her formülün toplamı 10 ölçü (= %100); ölçüler pozitif, bileşen tekrarsız', () => {
  for (const b of T.bitkiler) {
    assert.equal(top(b.parts), 10, b.ad);
    assert.ok(b.parts.every(([n]) => n > 0), b.ad);
    assert.equal(new Set(b.parts.map((r) => r[1])).size, b.parts.length, b.ad);
  }
});

test('her bileşen anahtarı karışım setinde var; sihirbaza gidenler Ürün Bul\'un tanıdıkları', () => {
  for (const b of T.bitkiler) {
    for (const [, k] of b.parts) assert.ok(SET.has(k), b.ad + ': ' + k);
    const w = widgetParca(b.parts);
    assert.equal(top(w), 10, b.ad);
    for (const [, k] of w) assert.ok(WIDGET.has(k) && SET.has(k), b.ad + ' (sihirbaz): ' + k);
  }
  for (const [a, b] of Object.entries(WIDGET_KARSILIK)) assert.ok(SET.has(a) && SET.has(b));
});

test('bitki eşleştirme: Türkçe ad, Latince ad, kısa ad, ekli yazım', () => {
  assert.equal(formulBul(T, 'Kahve Bitkisi').ad, 'Kahve Bitkisi');
  assert.equal(formulBul(T, 'Coffea arabica').ad, 'Kahve Bitkisi');
  assert.equal(formulBul(T, 'kahve').ad, 'Kahve Bitkisi');
  assert.equal(formulBul(T, 'Ranunculus').ad, 'Ranunculus');
  assert.equal(formulBul(T, 'RANUNCULUS ASIATICUS').ad, 'Ranunculus');
  assert.equal(formulBul(T, 'hercai menekşe').ad, 'Hercai Menekşe');
  assert.equal(formulBul(T, 'Afrika menekşesi').ad, 'Menekşe');
  assert.equal(formulBul(T, 'zeytin ağacım').ad, 'Zeytin Ağacı');
  assert.equal(formulBul(T, 'domates'), null);
  assert.equal(formulBul(T, 'x'), null);
  assert.equal(formulBul(null, 'kahve'), null);
});

test('tarif yanıtı Bilge Bey biçiminde; dere kumu ve zeolit gerçek anahtarlarıyla gider (TE widget kopyası tanır)', () => {
  const r = tabloTarif(T, 'Ranunculus');
  assert.equal(r.ok, true); assert.match(r.kaynak, /^hg/); assert.equal(top(r.parts), 10);
  assert.ok(r.parts.some(([, k]) => k === 'dere-kumu'));
  assert.deepEqual(widgetParca([[1.2, 'dere-kumu'], [2.5, 'pomza'], [0.5, 'zeolit']]), [[1.2, 'dere-kumu'], [2.5, 'pomza'], [0.5, 'zeolit']]);
});

test('yayın: Ürün Bul TE kopyasına dere kumu ve zeolit eklenir, public/pm-search.js değişmez', () => {
  const js = readFileSync('public/pm-search.js', 'utf-8');
  const py = "import importlib.util,sys;s=importlib.util.spec_from_file_location('y','scripts/tohumexpress-taslak-yayinla.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m);sys.stdout.write(m.urunbul_widget(sys.stdin.read()))";
  const out = execFileSync('python3', ['-c', py], { input: js, encoding: 'utf-8', maxBuffer: 64e6 });
  for (const k of ['"dere-kumu":"dere kumu"', 'zeolit:"zeolit"', '"dere-kumu":"#c9a66b"', '"dere-kumu":1.5']) assert.ok(out.includes(k), k);
  assert.equal(out.length - js.length > 0, true);
});

test('/urunbul/tarif: b= ile tablodan; bilinmeyen bitki ve adsız istek Bilge Bey\'e iletilir', async () => {
  const env = { BILGE: { fetch: async (r) => new Response(JSON.stringify({ ok: true, kaynak: 'kural', u: r.url })) } };
  const ist = async (q) => { const u = new URL('https://www.tohumexpress.com/urunbul/tarif?' + q); return (await karisimYanit(new Request(u), env, u.pathname, u, null, T)).json(); };
  const a = await ist('s=hg-cilek-topragi&p=23223d&g=salon&b=' + encodeURIComponent('Kahve Bitkisi'));
  assert.equal(a.kaynak, 'hg-tablo'); assert.equal(a.bitki, 'Kahve Bitkisi');
  assert.deepEqual(a.parts, [[4, 'sphagnum'], [2.5, 'cocopeat'], [1.5, 'kalin-perlit'], [1, 'solucan'], [1, 'leonardit']]);
  assert.equal((await ist('s=x&bitki=Coffea%20arabica')).bitki, 'Kahve Bitkisi');
  const b = await ist('s=hg-cilek-topragi&t=1&b=domates');
  assert.equal(b.u, 'https://hasturk-arama.halilc2007.workers.dev/tarif?s=hg-cilek-topragi&t=1&b=domates');
  const c = await ist('s=hg-cilek-topragi&t=1');
  assert.equal(c.u, 'https://hasturk-arama.halilc2007.workers.dev/tarif?s=hg-cilek-topragi&t=1');
  // Tablo yoksa (dışa aktarılan depo) eski davranış
  const u = new URL('https://www.tohumexpress.com/urunbul/tarif?s=a&b=kahve');
  assert.match((await (await karisimYanit(new Request(u), env, u.pathname, u, null, null)).json()).u, /\/tarif\?s=a&b=kahve$/);
});
