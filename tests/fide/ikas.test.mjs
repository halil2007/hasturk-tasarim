import test from 'node:test';
import assert from 'node:assert/strict';
import { fidePlan, magazaFide, fideIkasZamanla, DURUM } from '../../src/tohumexpress/fide-ikas.js';
import { fideUyar, UYARI } from '../../src/tohumexpress/fide-uyari.js';
import { SABLON } from '../../src/tohumexpress/eposta.js';

const kv = (ilk = {}) => { const m = new Map(Object.entries(ilk).map(([k, v]) => [k, JSON.stringify(v)])); return { m, get: async (k, o) => (m.has(k) ? (o && (o.type === 'json' || o === 'json') ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } }; };
const urun = (id, sku, fiyat, stok, o = {}) => ({ id, name: 'Fide ' + sku, type: 'PHYSICAL', categoryIds: ['c1'], brandId: 'b', tagIds: [], salesChannels: [{ id: 'ch', status: 'VISIBLE' }], metaData: { slug: id }, variants: [{ id: 'v' + id, sku, sellIfOutOfStock: o.sio ?? false, prices: [{ sellPrice: fiyat, discountPrice: o.indirim ?? null, currency: 'TRY', priceListId: null }, { sellPrice: 1, priceListId: 'b2b' }], stocks: stok == null ? [] : [{ stockCount: stok, stockLocationId: 'L1' }] }] });
const H = (P, kalkan = []) => ({ surum: 5, tam: { t: 4, okunan: 61, guvenli: true }, P, kalkanMi: (s) => kalkan.includes(s) });
const pm = (fiyat, stokta = true) => ({ fiyat, stokta, ad: 'x' });

test('plan: fiyat, tükendi, yeniden stok, HF ↔ PF, kalkan, eksik', () => {
  const U = [urun('1', 'PF-0001', 300, 10), urun('2', 'HF-0046', 453, 20), urun('3', 'PF-0003', 100, 0), urun('4', 'PF-0004', 100, null), urun('5', 'PF-0005', 100, 5), urun('6', 'PF-0006', 100, 7), urun('7', 'XX-1', 1, 1)];
  const P = fidePlan(U, H({ 'PF-0001': pm(335), 'PF-0046': pm(453, false), 'PF-0003': pm(100), 'PF-0004': pm(100), 'PF-0006': pm(100), 'PF-0061': pm(453) }, ['PF-0005']));
  const d = Object.fromEntries(P.is.map((x) => [x.sku, x]));
  assert.deepEqual(d['PF-0001'].fiyat.yeni, 335); assert.deepEqual([d['PF-0001'].stok.once, d['PF-0001'].stok.yeni], [10, 50], 'açık fide her zaman 50 (sahibinin kuralı)');
  assert.deepEqual([d['HF-0046'].stok.once, d['HF-0046'].stok.yeni], [20, 0], 'HG Fide PF twin ile kapanır');
  assert.deepEqual([d['PF-0003'].stok.yeni, d['PF-0004'].stok.yeni, d['PF-0004'].stok.yer], [50, 50, 'L1'], 'yeniden stok; depo kaydı yoksa mağazanın deposu');
  assert.deepEqual([d['PF-0005'].stok.yeni, d['PF-0005'].kalkan], [0, true], 'kalkan kapanır');
  assert.equal(d['PF-0006'].stok.yeni, 50, 'açık fide 7 adetteyse de 50 yapılır'); assert.equal(d['XX-1'], undefined);
  assert.deepEqual(P.eksik.map((x) => x.sku), ['PF-0061']);
});

test('plan: indirimli fiyat ve stoksuz satış düzeltilir; güvenlik sınırları', () => {
  const P = fidePlan([urun('1', 'PF-0001', 335, 0, { indirim: 300, sio: true })], H({ 'PF-0001': pm(335, false) }));
  assert.ok(P.is[0].fiyat && P.is[0].sio && !P.is[0].stok);
  const cok = Array.from({ length: 12 }, (_, i) => urun(String(i), 'PF-' + String(i + 1).padStart(4, '0'), 10, 5));
  const K = fidePlan(cok, H({}, cok.map((u) => u.variants[0].sku)));
  assert.match(K.durdur, /12 fide Perlit Market'te görülmedi/); assert.equal(K.is.length, 0, 'çok kalkan: kalkanlara dokunulmaz');
  const T = fidePlan(cok, H(Object.fromEntries(cok.map((u, i) => [u.variants[0].sku, pm(10, i < 3)]))));
  assert.match(T.durdur, /birden kapanacaktı/); assert.equal(T.is.length, 0);
});

// ikas taklidi: token, kategori, ürün listesi, fiyat/stok/ürün yazımı
function ikasTaklit(urunler, { bozuk = false, giris = 200 } = {}) {
  const yazim = [];
  const f = async (u, o) => {
    if (u.includes('/oauth/token')) return { ok: giris === 200, status: giris, json: async () => ({ access_token: 't' }) };
    const { query, variables } = JSON.parse(o.body);
    const yanit = (data) => ({ ok: true, status: 200, json: async () => ({ data }) });
    if (query.includes('listCategory')) return yanit({ listCategory: [{ id: 'c1', name: 'Fideler', parentId: null }] });
    if (query.includes('saveVariantPrices')) { for (const x of variables.input.variantPriceInputs) { const v = urunler.find((p) => p.id === x.productId).variants[0]; v.prices[0] = { ...v.prices[0], ...x.price }; } yazim.push('fiyat'); if (bozuk) urunler[0].name = 'değişti'; return yanit({ saveVariantPrices: true }); }
    if (query.includes('saveProductStockLocations')) { for (const x of variables.input.productStockLocationInputs) { const v = urunler.find((p) => p.id === x.productId).variants[0]; v.stocks = [{ stockCount: x.stockCount, stockLocationId: x.stockLocationId }]; } yazim.push('stok'); return yanit({ saveProductStockLocations: true }); }
    if (query.includes('listProduct')) return yanit({ listProduct: { hasNext: false, data: JSON.parse(JSON.stringify(urunler)) } });
    throw new Error('beklenmeyen sorgu ' + query.slice(0, 60));
  };
  return { f, yazim };
}

test('mağaza: yazar, yeniden okur, doğrular; başka alan değişirse bildirir', async () => {
  const U = [urun('1', 'PF-0001', 300, 10), urun('2', 'HF-0046', 453, 20)];
  const { f, yazim } = ikasTaklit(U);
  const r = await magazaFide({ ad: 'HasTürk', store: 'hg', id: 'i', secret: 's' }, H({ 'PF-0001': pm(335), 'PF-0046': pm(453, false) }), { f });
  assert.deepEqual(yazim, ['fiyat', 'stok']); assert.equal(r.degisen.length, 2); assert.equal(r.dogrulama, undefined);
  assert.equal(U[0].variants[0].prices[0].sellPrice, 335); assert.equal(U[0].variants[0].prices[1].sellPrice, 1, 'fiyat listesine dokunulmaz');
  const U2 = [urun('1', 'PF-0001', 300, 10)], b = ikasTaklit(U2, { bozuk: true });
  const r2 = await magazaFide({ ad: 'HasTürk', store: 'hg', id: 'i', secret: 's' }, H({ 'PF-0001': pm(335) }), { f: b.f });
  assert.match(r2.dogrulama.join(), /başka bir alan|dışında bir alan/);
});

test('zamanlayıcı: giriş hatasında uyarı (12 saatte bir), TK koruması, 26 saat denetimi', async () => {
  const D = { bitis: 1e12, t: 1e12, guvenli: true, okunan: 61, sonBasarili: 1e12, gorulen: Object.fromEntries(Array.from({ length: 31 }, (_, i) => ['PF-' + String(i + 1).padStart(4, '0'), { fiyat: 10, stokta: true, ad: 'x' }])) };
  const env = { SIPARIS: kv({ 'fide-esitle:durum': D, 'ikas-esitle:ayar': { acik: true, magazalar: [{ ad: 'HasTürk', store: 'hg', id: 'i', secret: 's' }] } }) };
  const giden = [], bildir = async (v) => giden.push(v), uyar = (k, b, a) => fideUyar(env, k, b, a, { simdi: 1e12 + 1000, bildir });
  const { f } = ikasTaklit([], { giris: 401 });
  const r = await fideIkasZamanla(env, { simdi: 1e12 + 1000, fetch: f, uyar });
  assert.match(r.hata, /401/); assert.equal(giden.length, 1); assert.match(giden[0].baslik, /HasTürk/);
  await fideIkasZamanla(env, { simdi: 1e12 + 1000, fetch: f, uyar, zorla: true }); assert.equal(giden.length, 1, 'aynı sorun 12 saatte bir');
  const S = JSON.parse(env.SIPARIS.m.get(DURUM)); assert.ok(S.son.hg.sonHata); assert.equal(S.son.hg.tamam, 0);
  const u2 = (k, b, a) => fideUyar(env, k, b, a, { simdi: 1e12 + 27 * 36e5, bildir });
  await fideIkasZamanla(env, { simdi: 1e12 + 27 * 36e5, fetch: f, uyar: u2 });
  assert.ok(giden.some((x) => /26 saattir/.test(x.baslik))); assert.ok(JSON.parse(env.SIPARIS.m.get(UYARI))['tur-gecikme']);
  const e = SABLON.fide_uyari(giden[0]); assert.match(e.konu, /Fide eşitleme uyarısı/); assert.doesNotMatch(e.html, /takip ed/);
});
