// node --import ./tests/odeme/cf-yukle.mjs --test tests/serinova/takip.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { serinovaTakip, haritaYollari, sayfaCoz, karsilastir, bizdekiler, DURUM, RAPOR } from '../../src/tohumexpress/serinova-takip.js';

const kv = (ilk = {}) => { const m = new Map(Object.entries(ilk).map(([k, v]) => [k, JSON.stringify(v)])); return { m, get: async (k, o) => (m.has(k) ? (o && (o.type === 'json' || o === 'json') ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); } }; };
const sayfa = (id, sku, stok, gruplar = []) => `<script>pageParams = {product: {id: "${id}",sku: "${sku}",parentId: "0",fullName: "Ürün ${id}",salePrice: 99.9,tax: 20}};</script>
<select data-stockamount='${stok}'></select>` + gruplar.map((g) => `<div class="variant-list-group" data-group-id="${g.id}">` + g.ops.map((o) => `<span data-option-id="${o}" data-option-title="O${o}" class="x">`).join('') + '</div>').join('');

test('site haritası ve sayfa çözümü', () => {
  assert.deepEqual(haritaYollari('<loc>https://www.serinovashop.com/urun/a</loc><loc> https://www.serinovashop.com/kategori/b </loc><loc>https://www.serinovashop.com/urun/a</loc>'), ['/urun/a']);
  const s = sayfaCoz(sayfa('10', 'KOD', 7, [{ id: '2', ops: ['4', '5', '4'] }, { id: '3', ops: ['6'] }]));
  assert.equal(s.id, '10'); assert.equal(s.sku, 'KOD'); assert.equal(s.stok, 7); assert.equal(s.fiyat, 99.9);
  assert.deepEqual(s.gruplar.map((g) => [g.id, g.ops.map((o) => o.id)]), [['2', ['4', '5']], ['3', ['6']]]);
  assert.equal(sayfaCoz('<html></html>'), null);
});

test('karşılaştırma: kapanan, açılan, yeni, değişen, eşik, çelişki', () => {
  const once = { A: { stok: 5, u: '/urun/a' }, B: { stok: 0, u: '/urun/a' }, C: { stok: 20, u: '/urun/c' }, D: { stok: 3, u: '/urun/d' }, E: { stok: 30, u: '/urun/a' } };
  const simdi = { A: { stok: 0 }, B: { stok: 4 }, C: { stok: 12 }, E: { stok: 8 }, F: { stok: 1 } };
  const biz = { A: { ad: 'Biz A', stok: 5, aktif: true }, B: { ad: 'Biz B', stok: 0, aktif: true }, X: { ad: 'Biz X', stok: 2, aktif: false } };
  const k = karsilastir(once, simdi, biz, 10, ['/urun/a', '/urun/c', '/urun/d'], ['/urun/a', '/urun/c', '/urun/yeni'], true);
  assert.deepEqual(k.kapanan.map((x) => x.sku).sort(), ['A', 'D']);
  assert.match(k.kapanan.find((x) => x.sku === 'D').d, /kaldırıldı/);
  assert.deepEqual(k.acilan.map((x) => x.sku), ['B']);
  assert.deepEqual(k.yeni.map((x) => x.sku || x.ad), ['F', 'yeni']);
  assert.deepEqual(k.degisen.map((x) => x.sku).sort(), ['C', 'E']);
  assert.deepEqual(k.esikAlti.map((x) => [x.sku, x.yeniDustu]), [['F', false], ['B', false], ['E', true]]);
  assert.deepEqual(k.celiski.map((x) => x.sku).sort(), ['A', 'B'], 'pasif ürün (X) çelişki sayılmaz');
  const g = karsilastir(once, { A: { stok: 5 } }, {}, 10, [], [], false);
  assert.equal(g.kapanan.length, 0, 'güvensiz turda kaldırılan raporlanmaz');
});

test('bizdeki Serinova ürünleri (seçenekli ve seçeneksiz)', () => {
  const M = bizdekiler({ 'serinova-a': { marka: 'Serinova', ad: 'A', secenekler: [{ deger: 'Beyaz / 1 No', sku: 'S1', stok: 3 }] }, 'serinova-b': { marka: 'Serinova', ad: 'B', sku: 'S2', stok: 0 }, 'hg-x': { marka: 'HG', sku: 'H1' } });
  assert.deepEqual(Object.keys(M).sort(), ['S1', 'S2']); assert.equal(M.S1.ad, 'A – Beyaz / 1 No'); assert.equal(M.S2.stok, 0);
});

test('tur partilerle ilerler, ikinci turda fark e-postası; katalog değişmez', async () => {
  let stokA = 9; const S = 'https://www.serinovashop.com';
  const f = async (u, init) => { const y = u.replace(S, '');
    const sf = { '/xml/sitemap_product_1.xml': '<loc>' + S + '/urun/a</loc><loc>' + S + '/urun/b</loc>', '/urun/a': sayfa('1', 'A', stokA), '/urun/b': sayfa('2', 'PB', 99, [{ id: '2', ops: ['4'] }]) };
    if (y === '/product/related-options') { assert.match(init.body, /parent_product_id=2/); return { ok: true, status: 200, json: async () => ({ data: { options: [{ product_sku: 'B1', product_name: 'B 1', product_stock_amount: 12 }] } }) }; }
    return { ok: !!sf[y], status: sf[y] ? 200 : 404, text: async () => sf[y] }; };
  const K = { 'serinova-a': { marka: 'Serinova', ad: 'A', sku: 'A', stok: 9 } }, env = { SIPARIS: kv({ katalog: K }) }, mail = [];
  const kat0 = env.SIPARIS.m.get('katalog');
  await serinovaTakip(env, { fetch: f, bekle: 0, istek: 1, bildir: async (r) => mail.push(r), ayar: { serinova_esik: 10 } });
  assert.equal(JSON.parse(env.SIPARIS.m.get(DURUM)).i, 1, 'parti sınırı: yalnız ilk ürün okunur');
  await serinovaTakip(env, { fetch: f, bekle: 0, istek: 2, bildir: async (r) => mail.push(r), ayar: { serinova_esik: 10 } });
  const r1 = JSON.parse(env.SIPARIS.m.get(RAPOR)); assert.equal(r1.okunan, 2); assert.equal(r1.ilk, true); assert.equal(mail.length, 1, 'ilk turda eşik altı varsa e-posta');
  assert.equal(await serinovaTakip(env, { fetch: f, bekle: 0, bildir: async (r) => mail.push(r) }), null, 'aynı gün yeni tur yok');
  stokA = 0;
  await serinovaTakip(env, { fetch: f, bekle: 0, zorla: true, simdi: Date.now() + 864e5, bildir: async (r) => mail.push(r), ayar: { serinova_esik: 10 } });
  const r2 = JSON.parse(env.SIPARIS.m.get(RAPOR));
  assert.deepEqual(r2.kapanan.map((x) => x.sku), ['A']); assert.deepEqual(r2.celiski.map((x) => x.sku), ['A']); assert.equal(mail.length, 2);
  assert.equal(env.SIPARIS.m.get('katalog'), kat0, 'katalog değişmez');
});
