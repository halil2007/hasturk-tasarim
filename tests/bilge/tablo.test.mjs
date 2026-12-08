// Bilge Bey (hasturk-arama) bitkiye özel karışım tablosu: /tarif (src/formul.js) ve sohbetteki tarif (src/akbilge.js).
// Sunucu kodu geçici bir kopyadan yüklenir (JSON içe aktarımları Node biçimine çevrilir; scripts/bitki-denetim.mjs gibi).
// node --import ./tests/odeme/cf-yukle.mjs --test tests/bilge/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { formulAdla, formulBul, karsilikla, ESKI_KARSILIK } from '../../src/karisim-bul.js';
import { KAR_AD } from '../../src/toprak.js';

const src = resolve('src'), tabloYol = resolve('veri/tohumexpress/karisim-formuller.json'), dir = mkdtempSync(join(tmpdir(), 'bilge-tablo-'));
const T = JSON.parse(readFileSync(tabloYol, 'utf8'));
const jsonAl = (ad, yol) => `import ${ad} from '${yol}' with { type: 'json' };`;
writeFileSync(join(dir, 'ak.mjs'), readFileSync(join(src, 'akbilge.js'), 'utf8')
  .replace("import Anthropic from '@anthropic-ai/sdk';", 'const Anthropic = null;')
  .replace("import HAVUZ_HAM from './akbilge-havuz.json';", jsonAl('HAVUZ_HAM', join(src, 'akbilge-havuz.json')))
  .replace("import TARIM from './akbilge-tarim.json';", jsonAl('TARIM', join(src, 'akbilge-tarim.json')))
  .replace("import URUN_KART from './akbilge-urun.json';", jsonAl('URUN_KART', join(src, 'akbilge-urun.json')))
  .replace("import KARISIM_TABLO from '../veri/tohumexpress/karisim-formuller.json';", jsonAl('KARISIM_TABLO', tabloYol))
  .replace("from './toprak.js'", `from '${join(src, 'toprak.js')}'`)
  .replace("from './karisim-bul.js'", `from '${join(src, 'karisim-bul.js')}'`));
writeFileSync(join(dir, 'formul.mjs'), readFileSync(join(src, 'formul.js'), 'utf8')
  .replace("import ENC from './formul.enc.json';", 'const ENC = null;')
  .replace("import TABLO from '../veri/tohumexpress/karisim-formuller.json';", jsonAl('TABLO', tabloYol))
  .replace("from './toprak.js'", `from '${join(src, 'toprak.js')}'`)
  .replace("from './karisim-bul.js'", `from '${join(src, 'karisim-bul.js')}'`));
const ak = await import(join(dir, 'ak.mjs'));
const formul = await import(join(dir, 'formul.mjs'));

// Ürün Bul'un (public/pm-search.js) tanıdığı anahtarlar: dere kumu ve zeolit yok
const pm = readFileSync('public/pm-search.js', 'utf8');
const KAHVE = [[4, 'sphagnum'], [2.5, 'cocopeat'], [1.5, 'kalin-perlit'], [1, 'solucan'], [1, 'leonardit']];
const top = (p) => Math.round(p.reduce((a, r) => a + r[0], 0) * 1000) / 1000;
const ozel = T.bitkiler.filter((b) => b.parts.some(([, k]) => k in ESKI_KARSILIK));

test('Ürün Bul (HasTürk) dere kumu ve zeoliti tanımaz; karşılıkları tanır; metin adları tam', () => {
  for (const k of ['dere-kumu', 'zeolit']) assert.ok(!pm.includes(`"${k}"`), k);
  for (const k of Object.values(ESKI_KARSILIK)) assert.ok(pm.includes(`${k}:`) || pm.includes(`"${k}"`), k);
  assert.equal(KAR_AD['dere-kumu'], 'dere kumu'); assert.equal(KAR_AD.zeolit, 'zeolit');
  for (const b of T.bitkiler) for (const [, k] of b.parts) assert.ok(KAR_AD[k], `${b.ad}: ${k} adı yok`);
});

test('karşılık: dere kumu → pomza, zeolit → vermikülit, ölçüler birleşir, toplam 10 kalır', () => {
  assert.ok(ozel.length >= 10);
  for (const b of ozel) {
    const x = karsilikla(b.parts);
    assert.ok(!x.some(([, k]) => k in ESKI_KARSILIK), b.ad);
    assert.equal(top(x), 10, b.ad);
    assert.equal(new Set(x.map((r) => r[1])).size, x.length, b.ad + ': bileşen tekrarsız');
  }
  assert.deepEqual(karsilikla([[1, 'pomza'], [2, 'dere-kumu'], [1, 'zeolit'], [6, 'sphagnum']]), [[3, 'pomza'], [1, 'vermikulit'], [6, 'sphagnum']]);
});

test('bilinen bitki adıyla eşleşme birebir: asıl ad, ek adlar yalnız çok kelimeli ya da Latince', () => {
  for (const a of ['Kahve', 'Kahve bitkisi', 'Kahve ağacı', 'Coffea arabica', 'kahve bitkisi, coffea']) assert.equal(formulAdla(T, a).ad, 'Kahve Bitkisi', a);
  assert.equal(formulAdla(T, 'Kauçuk, kauçuk ağacı, ficus elastica').ad, 'Kauçuk Ağacı');
  assert.equal(formulAdla(T, 'Afrika menekşesi, menekşe, saintpaulia').ad, 'Menekşe');
  assert.equal(formulAdla(T, 'Keman yapraklı incir, ficus lyrata'), null, 'İncir değil');
  assert.equal(formulAdla(T, 'Trabzon hurması, cennet hurması, hurma'), null, 'Hurma Palmiyesi değil');
  assert.equal(formulAdla(T, 'Bilinmeyen Bitki'), null);
  assert.equal(formulAdla(T, ''), null);
  // Serbest metin araması (Tohum Express sihirbazı) aynen çalışır
  assert.equal(formulBul(T, 'kahvem için toprak').ad, 'Kahve Bitkisi');
});

test('sohbet tarifi: kahve tablodan, metinde ölçüler ve gerçek adlar', () => {
  const t = ak.tabloTarifi('Kahve', 'hasturk');
  assert.equal(t.kaynak, 'hg-tablo'); assert.equal(t.bitki, 'Kahve Bitkisi');
  assert.deepEqual(t.parts, KAHVE);
  assert.match(t.metin, /4 ölçü sphagnum torf \+ 2,5 ölçü cocopeat \+ 1,5 ölçü kalın perlit \+ 1 ölçü solucan gübresi \+ 1 ölçü leonardit\.$/);
  assert.match(t.metin, /Kendi Toprak Karışımını Oluştur/);
  assert.equal(ak.tabloTarifi('Keman yapraklı incir', 'hasturk'), null);
  assert.equal(ak.tabloTarifi('', 'hasturk'), null);
});

test('sohbet tarifi: Tohum Express gerçek anahtarlar, diğer siteler karşılık; metin her yerde dere kumu / zeolit', () => {
  const b = ozel.find((x) => x.parts.some(([, k]) => k === 'dere-kumu')) , z = ozel.find((x) => x.parts.some(([, k]) => k === 'zeolit'));
  for (const x of [b, z]) {
    const te = ak.tabloTarifi(x.ad, 'tohumexpress'), hs = ak.tabloTarifi(x.ad, 'hasturk'), td = ak.tabloTarifi(x.ad, 'tarim');
    assert.deepEqual(te.parts, x.parts, x.ad);
    for (const r of [hs, td]) { assert.deepEqual(r.parts, karsilikla(x.parts)); assert.ok(!r.parts.some(([, k]) => k in ESKI_KARSILIK)); }
    assert.equal(te.metin, hs.metin);
  }
  assert.match(ak.tabloTarifi(b.ad, 'hasturk').metin, /dere kumu/);
  assert.match(ak.tabloTarifi(z.ad, 'hasturk').metin, /zeolit/);
});

const tarifIste = async (q) => { const r = await formul.tarif(new Request('https://x.test/tarif?' + q), {}); return { st: r.status, j: await r.json() }; };

test('/tarif: bitki adı (b=) tablodaysa tablo oranları (kaynak hg-tablo, Ürün Bul anahtarları)', async () => {
  const { st, j } = await tarifIste('s=genel-saksi-topragi-ozel-karisim&p=23222d&g=Salon&b=' + encodeURIComponent('Kahve'));
  assert.equal(st, 200); assert.equal(j.ok, true); assert.equal(j.kaynak, 'hg-tablo'); assert.equal(j.bitki, 'Kahve Bitkisi');
  assert.deepEqual(j.parts, KAHVE);
  assert.equal((await tarifIste('bitki=kahvem')).j.kaynak, 'hg-tablo', 'bitki= de olur');
  for (const x of ozel) {
    const r = (await tarifIste('b=' + encodeURIComponent(x.ad))).j;
    assert.equal(r.kaynak, 'hg-tablo', x.ad); assert.ok(!r.parts.some(([, k]) => k in ESKI_KARSILIK), x.ad); assert.equal(top(r.parts), 10);
  }
});

test('/tarif: bitki adı yoksa ya da tabloda yoksa eski davranış', async () => {
  const k = await tarifIste('s=genel-saksi-topragi-ozel-karisim&p=23222d&g=Salon');
  assert.equal(k.j.kaynak, 'kural');
  const y = await tarifIste('s=genel-saksi-topragi-ozel-karisim&p=23222d&g=Salon&b=' + encodeURIComponent('bilinmeyen bitki'));
  assert.deepEqual(y.j, k.j);
  assert.equal((await tarifIste('s=x')).st, 400);
});

// Sohbet (POST /ak), hazır havuzdaki bitkinin toprak kartı: yapay zekâ ve veritabanı olmadan
const P = JSON.parse(readFileSync('public/products.json', 'utf8')).items.map((p) => ({ s: p.s, n: String(p.n || '').trim(), st: p.st, h: p.h || 0 }));
const sor = async (q, s) => (await ak.handle(new Request('https://x.test/ak', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-ak-test': '1' }, body: JSON.stringify({ q, s }) }),
  {}, { waitUntil() {} }, { aiKey: '', originOk: true, products: async () => P, formul: null })).json();

test('sohbet: kendi karışımını isteyen müşteriye tablodaki tarif (metin + tarif alanı); site ayrımı', async () => {
  const q = 'zeytin ağacı için toprak karışımını kendim hazırlamak istiyorum', Z = T.bitkiler.find((b) => b.ad === 'Zeytin Ağacı');
  const hs = await sor(q, 'hasturk'), te = await sor(q, 'tohumexpress');
  for (const j of [hs, te]) {
    assert.equal(j.dinamik, 'toprak'); assert.equal(j.kendim, true); assert.equal(j.tarif.kaynak, 'hg-tablo'); assert.equal(j.tarif.bitki, 'Zeytin Ağacı');
    assert.match(j.cevap, /tarif ve fiyatı aşağıda/);
    assert.match(j.cevap, /Zeytin Ağacı için karışım tarifi .*: 3 ölçü sphagnum torf \+ .*0,5 ölçü dere kumu/);
  }
  assert.deepEqual(te.tarif.parts, Z.parts);
  assert.deepEqual(hs.tarif.parts, karsilikla(Z.parts));
});

test('sohbet: kendi karışımı istenmeyen toprak sorusunda ve tabloda olmayan bitkide eski cevap', async () => {
  const j = await sor('monstera için hangi toprak', 'hasturk');
  assert.equal(j.dinamik, 'toprak'); assert.equal(j.tarif, undefined); assert.doesNotMatch(j.cevap, /ölçü/);
  const k = await sor('keman yapraklı incir toprağını kendim hazırlamak istiyorum', 'hasturk');
  assert.equal(k.tarif, undefined); assert.doesNotMatch(String(k.cevap), /karışım tarifi \(/);
});
