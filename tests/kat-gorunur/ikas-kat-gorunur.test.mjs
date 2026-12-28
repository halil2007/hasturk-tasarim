// ikas boş kategori gizleme planı (ikas-kat-gorunur.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ikasPlan, ikasKatGirdi, ikasSatista, ikasKatMagaza } from '../../src/tohumexpress/ikas-kat-gorunur.js';

const SF = 'sf';
const kat = (id, parentId, status = 'VISIBLE', o = {}) => ({ id, name: id, parentId, salesChannels: [{ id: SF, status }, { id: 'app', status: 'VISIBLE' }], metaData: { id: 'm' + id, slug: id, disableIndex: null }, ...o });
const urun = (c, o = {}) => ({ id: 'u' + c + Math.random(), categoryIds: [c], salesChannels: [{ id: SF, status: 'VISIBLE' }], variants: [{ isActive: true, prices: [{ sellPrice: 10, priceListId: null }] }], ...o });

test('satıştaki ürün: vitrin kanalı, fiyat, etkin seçenek; stok aranmaz', () => {
  assert.equal(ikasSatista(urun('a'), SF), true);
  assert.equal(ikasSatista(urun('a', { salesChannels: [{ id: SF, status: 'PASSIVE' }] }), SF), false);
  assert.equal(ikasSatista(urun('a', { hiddenSalesChannelIds: [SF] }), SF), false);
  assert.equal(ikasSatista(urun('a', { variants: [{ isActive: true, prices: [{ sellPrice: 0 }] }] }), SF), false);
  assert.equal(ikasSatista(urun('a', { variants: [{ isActive: false, prices: [{ sellPrice: 5 }] }] }), SF), false);
});

test('alt ağaç sayılır; yalnız boş ve görünür kategori gizlenir; elle gizlenene dokunulmaz', () => {
  const K = [kat('kok'), kat('dolu', 'kok'), kat('bos', 'kok'), kat('ust', null), kat('alt', 'ust'), kat('elle', null, 'HIDDEN'), kat('pasif', null, 'PASSIVE'), kat('oto', null, 'VISIBLE', { isAutomated: true })];
  const P = ikasPlan(K, [urun('dolu'), urun('alt'), urun('bos', { salesChannels: [{ id: SF, status: 'PASSIVE' }] })], SF, {});
  assert.deepEqual(P.gizle.map((c) => c.id).sort(), ['bos']);
  assert.equal(P.goster.length, 0);
  assert.equal(P.sayilar.get('kok'), 1); assert.equal(P.sayilar.get('ust'), 1);
});

test('bu işin gizlediği kategori ürün gelince görünür, disableIndex geri döner; elle açılan kayıttan düşer', () => {
  const K = [kat('a', null, 'HIDDEN', { metaData: { id: 'ma', slug: 'a', disableIndex: true } }), kat('b', null, 'VISIBLE'), kat('c', null, 'HIDDEN')];
  const P = ikasPlan(K, [urun('a'), urun('b')], SF, { a: { idx: null }, b: { idx: false }, sil: { idx: null } });
  assert.deepEqual(P.goster.map((c) => c.id), ['a']); assert.deepEqual(P.dus.sort(), ['b', 'sil']); assert.deepEqual(P.gizle.map((c) => c.id), []);
  const g = ikasKatGirdi(K[0], SF, 'VISIBLE', null);
  assert.deepEqual(g.salesChannels, [{ id: SF, status: 'VISIBLE' }, { id: 'app', status: 'VISIBLE' }]); assert.equal('disableIndex' in g.metaData, false); assert.equal(g.name, 'a');
});

test('güvenlik: kategorilerin yarısından fazlası gizlenecekse hiçbir şey yazılmaz', async () => {
  const K = [kat('a'), kat('b'), kat('c')], U = Array.from({ length: 60 }, () => urun('a'));
  let yazim = 0; const f = async () => { yazim++; return { ok: true, json: async () => ({}) }; };
  const r = await ikasKatMagaza({ store: 's', id: 'i', secret: 'x' }, {}, { f, veri: { sf: SF, kategoriler: [...K, kat('d', null, 'VISIBLE'), kat('e')], urunler: U } });
  assert.ok(r.durduruldu); assert.equal(yazim, 0);
});
