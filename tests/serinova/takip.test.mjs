// node --import ./tests/odeme/cf-yukle.mjs --test tests/serinova/takip.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { serinovaTakip, haritaYollari, altHaritalar, sayfaCoz, sayfaKalem, karsilastir, bizdekiler, bizFiyat, fiyatPlani, eksikler, eklemePlani, secenekParca, degerKur, gorselAdi, ayarHaric, HARIC, DURUM, RAPOR } from '../../src/tohumexpress/serinova-takip.js';
import { ikasPlan } from '../../src/tohumexpress/serinova-ikas.js';

const kv = (ilk = {}) => { const m = new Map(Object.entries(ilk).map(([k, v]) => [k, JSON.stringify(v)])); return { m, get: async (k, o) => (m.has(k) ? (o && (o.type === 'json' || o === 'json') ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } }; };
const sayfa = (id, sku, stok, { ust = '0', fiyat = 99.9, ad = 'Ürün ' + id, gruplar = [], img = '' } = {}) => `<script>pageParams = {product: {id: "${id}",sku: "${sku}",parentId: "${ust}",fullName: "${ad}",priceWithCurrency: 1.5,primaryImageUrl: "${img}",salePrice: ${fiyat},tax: 20}};</script>
${stok == null ? '' : `<select data-stockamount='${stok}'></select>`}<script type="application/ld+json">{"@type":"Product","offers":{"@type":"Offer","price":"${fiyat}","availability":"https://schema.org/${stok ? 'InStock' : 'OutOfStock'}"}}</script>` + gruplar.map((g) => `<div class="variant-list-group" data-group-id="${g.id}">` + g.ops.map((o) => `<span data-option-id="${o}" data-option-title="O${o}" class="x">`).join('') + '</div>').join('');

test('fiyat kuralı: Serinova × 1,25, kuruşa yarım yukarı', () => {
  assert.equal(bizFiyat(1), 1.25);
  assert.equal(bizFiyat(189.9), 237.38, '189,90 × 1,25 = 237,375 → 237,38');
  assert.equal(bizFiyat(199.89996), 249.88, 'Serinova\'nın kayan noktalı fiyatı önce kuruşa yuvarlanır');
  assert.equal(bizFiyat(279.9), 349.88);
  assert.equal(bizFiyat(649.90002), 812.38);
  assert.equal(bizFiyat(1599.90006), 1999.88);
  assert.equal(bizFiyat(100, 1.3), 130);
  assert.equal(bizFiyat(0), null); assert.equal(bizFiyat(null), null);
});

test('site haritası, sayfa çözümü ve üst ürün ayrımı', () => {
  assert.deepEqual(haritaYollari('<loc>https://www.serinovashop.com/urun/a</loc><loc> https://www.serinovashop.com/kategori/b </loc><loc>https://www.serinovashop.com/urun/a</loc>'), ['/urun/a']);
  assert.deepEqual(altHaritalar('<loc>https://www.serinovashop.com/xml/sitemap_product_1.xml?sr=1</loc><loc>https://www.serinovashop.com/xml/sitemap_image_8.xml?sr=2</loc><loc>https://www.serinovashop.com/xml/sitemap_category_1.xml</loc>'), ['/xml/sitemap_product_1.xml', '/xml/sitemap_image_8.xml']);
  const ana = sayfaCoz(sayfa('10', 'KODVTRN', null, { gruplar: [{ id: '2', ops: ['4', '5', '4'] }] }));
  assert.equal(ana.ust, '0'); assert.deepEqual(ana.gruplar.map((g) => g.ops.map((o) => o.id)), [['4', '5']]);
  assert.ok(sayfaKalem(ana, '/urun/x').ana, 'üst ürün sayfası satış kalemi değildir');
  const s = sayfaCoz(sayfa('11', 'K1', 7, { ust: '10', fiyat: 199.89996, img: '//www.serinovashop.com/idea/a/b-lifestyle-1_min.jpg?revision=1', gruplar: [{ id: '2', ops: ['4'] }] }));
  assert.equal(s.ust, '10'); assert.equal(s.stok, 7); assert.equal(s.fiyat, 199.89996); assert.equal(s.img, 'https://www.serinovashop.com/idea/a/b-lifestyle-1.jpg');
  assert.deepEqual(Object.keys(sayfaKalem(s, '/urun/k1').kalem), ['K1']);
  assert.equal(sayfaCoz(sayfa('12', 'K2', null)).stok, 0, 'tükenen sayfada stok alanı yoksa 0');
  const tek = sayfaCoz(sayfa('13', 'ISTVTRN', 5)); assert.ok(sayfaKalem(tek, '/urun/ist').kalem.ISTVTRN, 'seçeneksiz ürün (üst kimliği 0, grup yok) satış kalemidir');
  assert.equal(sayfaCoz('<html></html>'), null);
});

test('karşılaştırma: kapanan, açılan, yeni, değişen, eşik, çelişki', () => {
  const once = { A: { stok: 5, u: '/urun/a' }, B: { stok: 0, u: '/urun/a' }, C: { stok: 20, u: '/urun/c' }, D: { stok: 3, u: '/urun/d' }, E: { stok: 30, u: '/urun/a' } };
  const simdi = { A: { stok: 0 }, B: { stok: 4 }, C: { stok: 12 }, E: { stok: 8 }, F: { stok: 1 } };
  const biz = { A: { ad: 'Biz A', stok: 5, aktif: true }, B: { ad: 'Biz B', stok: 0, aktif: true }, X: { ad: 'Biz X', stok: 2, aktif: false } };
  const k = karsilastir(once, simdi, biz, 10, ['/urun/a', '/urun/c', '/urun/d'], ['/urun/a', '/urun/c', '/urun/yeni'], true);
  assert.deepEqual(k.kapanan.map((x) => x.sku).sort(), ['A', 'D']);
  assert.deepEqual(k.acilan.map((x) => x.sku), ['B']);
  assert.deepEqual(k.yeni.map((x) => x.sku || x.ad), ['F']); // yeni sayfa ayrıca yazılmaz; satılabilir sayfanın stok kodu zaten yeni
  assert.deepEqual(k.degisen.map((x) => x.sku).sort(), ['C', 'E']);
  assert.deepEqual(k.esikAlti.map((x) => [x.sku, x.yeniDustu]), [['F', false], ['B', false], ['E', true]]);
  assert.deepEqual(k.celiski.map((x) => x.sku).sort(), ['A', 'B']);
});

test('bizdeki Serinova ürünleri ve eksikler (hariç tutulanlar sayılmaz)', () => {
  const M = bizdekiler({ 'serinova-a': { marka: 'Serinova', ad: 'A', secenekler: [{ deger: 'Beyaz / 1 No', sku: 'S1', stok: 3, fiyat: 10 }] }, 'serinova-b': { marka: 'Serinova', ad: 'B', sku: 'S2', stok: 0, fiyat: 5 }, 'hg-x': { marka: 'HG', sku: 'H1' } });
  assert.deepEqual(Object.keys(M).sort(), ['S1', 'S2']); assert.equal(M.S1.ad, 'A – Beyaz / 1 No'); assert.equal(M.S1.fiyat, 10);
  const H = ayarHaric({}); assert.ok(HARIC.every((x) => H.has(x)), 'varsayılan: Dr. Plant Cocopeat Toprak');
  const e = eksikler({ S1: { ad: 'a' }, N1: { ad: 'yeni' }, '10-DRTOP111300': { ad: 'cocopeat' }, E1: { ad: 'okunamadı', eski: 1 } }, M, H);
  assert.deepEqual(e.map((x) => x.sku), ['N1']);
});

test('fiyat planı: hedef ×1,25, yalnız okunan sayfalar, ±%40 sıçrama elle kontrole', () => {
  const biz = { A: { slug: 'a', deger: 'x', ad: 'A', fiyat: 100 }, B: { slug: 'a', deger: 'y', ad: 'B', fiyat: 237.38 }, C: { slug: 'c', deger: null, ad: 'C', fiyat: 50 }, D: { slug: 'd', deger: null, ad: 'D', fiyat: 10 }, E: { slug: 'e', deger: null, ad: 'E', fiyat: 125 } };
  const simdi = { A: { fiyat: 189.9 }, B: { fiyat: 189.9 }, C: { fiyat: 300 }, D: { fiyat: 20, eski: 1 }, E: { fiyat: 200 } };
  const once = { C: { fiyat: 100 }, E: { fiyat: 100, kf: 150 } };
  const P = fiyatPlani(simdi, once, biz, 1.25);
  assert.deepEqual(P.yaz.map((x) => [x.sku, x.yeni]), [['A', 237.38], ['E', 250]], 'B zaten doğru; C sıçradı; D okunamadı');
  assert.deepEqual(P.onay.map((x) => x.sku), ['C']); assert.equal(P.kabul.C, 100, 'sıçrayan fiyat kabul edilmez');
  const P2 = fiyatPlani({ C: { fiyat: 300 } }, once, { C: { ...biz.C, fiyat: 375 } }, 1.25);
  assert.equal(P2.onay.length, 0); assert.equal(P2.kabul.C, 300, 'bizdeki fiyat elle hedefe getirildiyse kabul edilir');
});

test('yeni seçenek planı: kardeşi bizdeyse ürüne eklenir, değilse bekler', () => {
  assert.deepEqual(secenekParca('Kaktüs Dikim Seti 1 NO - Yeşil'), { renk: 'Yeşil', boy: '1 No' });
  assert.deepEqual(secenekParca('Fide Yetiştirme Fanusu Fide Yetiştirme Fanusu Set - Antrasit'), { renk: 'Antrasit', boy: 'Set' });
  assert.equal(degerKur('Renk / Boy', { renk: 'Antrasit', boy: '2 No' }), 'Antrasit / 2 No');
  assert.equal(degerKur('Renk', { renk: 'Yeşil', boy: '1 No' }), 'Yeşil');
  assert.equal(gorselAdi('serinova-kure-saksi', 'Antrasit / 1 No'), 'serinova-kure-saksi-v-antrasit-1-no');
  const K = { 'serinova-k': { marka: 'Serinova', ad: 'Serinova K', secenekTip: 'Renk', secenekler: [{ deger: 'Antrasit', sku: 'K-A', fiyat: 1 }] } };
  const simdi = { 'K-A': { ad: 'Kaktüs Dikim Seti 1 NO - Antrasit', p: '5822' }, 'K-Y': { ad: 'Kaktüs Dikim Seti 1 NO - Yeşil', p: '5822', fiyat: 199.9, stok: 49, u: '/urun/k-y' }, 'Y-1': { ad: 'Yepyeni Saksı 1 NO - Beyaz', p: '9000', u: '/urun/y' } };
  const biz = bizdekiler(K), P = eklemePlani(eksikler(simdi, biz, new Set()), simdi, biz, K);
  assert.deepEqual(P.ekle.map((x) => [x.sku, x.slug, x.deger]), [['K-Y', 'serinova-k', 'Yeşil']]);
  assert.deepEqual(P.bekle.map((x) => x.sku), ['Y-1']); assert.match(P.bekle[0].d, /Tamamen yeni ürün/);
});

test('tur: tüm sayfalar okunur; fiyat, stok, yeni seçenek uygulanır; eksik ve eklenen hemen e-postalanır', async () => {
  const S = 'https://www.serinovashop.com'; let stokA = 9, fiyatA = 189.9;
  const f = async (u) => { if (u.startsWith('https://img/')) return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(4) };
    const y = u.replace(S, '');
    const sf = { '/sitemap.xml': `<loc>${S}/xml/sitemap_product_1.xml</loc>`, '/xml/sitemap_product_1.xml': ['k', 'k-a', 'k-y', 'a', 'yeni', 'coco'].map((x) => `<loc>${S}/urun/${x}</loc>`).join(''),
      '/urun/k': sayfa('5822', 'KVTRN', null, { gruplar: [{ id: '2', ops: ['4', '11'] }] }),
      '/urun/k-a': sayfa('6422', 'K-A', 48, { ust: '5822', ad: 'Kaktüs Dikim Seti 1 NO - Antrasit', fiyat: 199.89996, gruplar: [{ id: '2', ops: ['4'] }] }),
      '/urun/k-y': sayfa('6421', 'K-Y', 49, { ust: '5822', ad: 'Kaktüs Dikim Seti 1 NO - Yeşil', fiyat: 199.89996, img: 'https://img/y.jpg', gruplar: [{ id: '2', ops: ['11'] }] }),
      '/urun/a': sayfa('1', 'A', stokA, { fiyat: fiyatA }), '/urun/yeni': sayfa('7', 'YENI-1', 3, { ust: '6', ad: 'Yepyeni Saksı 1 NO - Beyaz' }),
      '/urun/coco': sayfa('6525', '10-DRTOP111300', 49, { ust: '6524', ad: 'DR PLANT Cocopeat Toprak Seri 3 LT' }) };
    return { ok: !!sf[y], status: sf[y] ? 200 : 404, text: async () => sf[y] }; };
  const K = { 'serinova-a': { yeni: true, marka: 'Serinova', ad: 'A', sku: 'A', stok: 9, fiyat: 100 }, 'serinova-kaktus-dikim-seti': { secenekTip: 'Renk', fiyat: 115, secenekler: [{ deger: 'Antrasit', sku: 'K-A', fiyat: 115, stok: 48 }] } };
  const konan = []; const env = { SIPARIS: kv({ katalog: K }), GORSEL: { idFromName: () => 'x', get: () => ({ fetch: async (u) => { konan.push(u); return { ok: true }; } }) } }, acil = [], olagan = [];
  const o = { fetch: f, bekle: 0, BASE: { urun: {}, vary: {}, kimlik: {}, paket: {} }, bildir: async (r) => olagan.push(r), acil: async (r) => acil.push(r), ayar: { serinova_esik: 2 } };
  await serinovaTakip(env, { ...o, istek: 2 });
  assert.equal(JSON.parse(env.SIPARIS.m.get(DURUM)).i, 2, 'parti sınırı');
  await serinovaTakip(env, o);
  const r1 = JSON.parse(env.SIPARIS.m.get(RAPOR)), K1 = JSON.parse(env.SIPARIS.m.get('katalog'));
  assert.equal(r1.okunan, 4, 'üst ürün sayfası sayılmaz, hariç tutulan (cocopeat) atılır'); assert.equal(r1.ust, 1);
  assert.equal(K1['serinova-a'].fiyat, 237.38, 'fiyat × 1,25'); assert.equal(K1['serinova-kaktus-dikim-seti'].secenekler[0].fiyat, 249.88);
  const y = K1['serinova-kaktus-dikim-seti'].secenekler.find((x) => x.sku === 'K-Y'); assert.deepEqual(r1.hatalar, []);
  assert.ok(y, 'yeni seçenek kardeşinin ürününe eklendi'); assert.equal(y.deger, 'Yeşil'); assert.equal(y.fiyat, 249.88); assert.equal(y.stok, 49);
  assert.equal(y.img, '953a2786-2703-4f73-8ce6-cd126f76e942/serinova-kaktus-dikim-seti-v-yesil/image_540.webp'); assert.equal(konan.length, 4, 'görsel dört boyutta kendi depomuza');
  assert.equal(K1['serinova-kaktus-dikim-seti'].fiyat, 249.88);
  assert.deepEqual(r1.eksik.map((x) => x.sku), ['YENI-1'], 'kardeşi olmayan yeni ürün bildirilir; cocopeat bildirilmez');
  assert.equal(acil.length, 1, 'eklenen ve eksik varken e-posta hemen'); assert.equal(olagan.length, 0);
  assert.equal(await serinovaTakip(env, o), null, 'TUR_ARA dolmadan yeni tur yok');
  // ikinci tur: stok ve fiyat değişir; yeni ürün hariç listesine alınmış
  stokA = 0; fiyatA = 199.9;
  await serinovaTakip(env, { ...o, zorla: true, simdi: Date.now() + 864e5, ayar: { serinova_esik: 2, serinova_haric: [...HARIC, 'YENI-1'] } });
  const r2 = JSON.parse(env.SIPARIS.m.get(RAPOR)), K2 = JSON.parse(env.SIPARIS.m.get('katalog'));
  assert.equal(K2['serinova-a'].stok, 0, 'stok Serinova\'ya eşitlendi'); assert.equal(K2['serinova-a'].fiyat, 249.88);
  assert.deepEqual(r2.eksik, []); assert.equal(acil.length, 1, 'olağan değişiklik acil değil'); assert.equal(olagan.length, 1);
  // üçüncü tur: fiyat %60 sıçrar → uygulanmaz, hemen bildirilir
  fiyatA = 319.9;
  await serinovaTakip(env, { ...o, zorla: true, simdi: Date.now() + 2 * 864e5, ayar: { serinova_esik: 2, serinova_haric: [...HARIC, 'YENI-1'] } });
  const r3 = JSON.parse(env.SIPARIS.m.get(RAPOR)), K3 = JSON.parse(env.SIPARIS.m.get('katalog'));
  assert.equal(K3['serinova-a'].fiyat, 249.88); assert.deepEqual(r3.fiyat.onay.map((x) => x.sku), ['A']); assert.equal(acil.length, 2);
});

test('ikas planı: fiyat ve stok farkları, kardeşli yeni seçenek', () => {
  const turler = new Map([['R', { id: 'R', name: 'Renk Seçimi', values: [{ id: 'ant', name: 'Antrasit' }, { id: 'yes', name: 'Yeşil' }] }], ['B', { id: 'B', name: 'Boy', values: [{ id: 'b1', name: '1 No (10 cm)' }, { id: 'b1x', name: '1 No (20 cm)' }] }]]);
  const p = { id: 'P', name: 'Serinova Kaktüs Dikim Seti', productVariantTypes: [{ variantTypeId: 'R', variantValueIds: ['ant'], order: 0 }, { variantTypeId: 'B', variantValueIds: ['b1'], order: 1 }],
    variants: [{ id: 'v1', sku: 'K-A', prices: [{ sellPrice: 132.9, discountPrice: null }], stocks: [{ stockCount: 3, stockLocationId: 'D' }], variantValueIds: [{ variantTypeId: 'R', variantValueId: 'ant' }, { variantTypeId: 'B', variantValueId: 'b1' }] }] };
  const G = { simdi: { 'K-A': { ad: 'Kaktüs Dikim Seti 1 NO - Antrasit', p: '58', fiyat: 199.9, stok: 48, u: '/a' }, 'K-Y': { ad: 'Kaktüs Dikim Seti 1 NO - Yeşil', p: '58', fiyat: 199.9, stok: 49, u: '/y' } }, onceki: {}, carpan: 1.25, haric: new Set() };
  const P = ikasPlan([p], G, turler);
  assert.deepEqual(P.fiyat.map((x) => [x.sku, x.yeni]), [['K-A', 249.88]]);
  assert.deepEqual(P.stok.map((x) => [x.sku, x.once, x.yeni]), [['K-A', 3, 48]]);
  assert.equal(P.ekle.length, 1); assert.deepEqual(P.ekle[0].degerler.map((d) => d.variantValueId), ['yes', 'b1'], 'boy değeri üründe kullanılanlardan seçilir');
  assert.equal(P.ekle[0].fiyat, 249.88); assert.equal(P.ekle[0].depo, 'D');
  const P2 = ikasPlan([p], { ...G, hataYol: ['/a'] }, turler); assert.equal(P2.fiyat.length + P2.stok.length, 0, 'okunamayan sayfa uygulanmaz');
});

test('ikas planı: ayrı ürün olarak açılan seçenek (Serinova kodlu) eşleşir, eklenemeyene düşmez; HGSV01 Antrasit\'e eşlenir', () => {
  const urun = (id, ad, sku, fiyat, stok) => ({ id, name: ad, productVariantTypes: [], variants: [{ id: id + 'v', sku, prices: [{ sellPrice: fiyat }], stocks: [{ stockCount: stok, stockLocationId: 'D' }], variantValueIds: [] }] });
  const G = { simdi: { '20-KDS0111102-200100': { ad: 'Kaktüs Dikim Seti 1 NO - Antrasit', p: '5822', fiyat: 199.89996, stok: 48, u: '/a' }, '20-KDS0110103-200100': { ad: 'Kaktüs Dikim Seti 1 NO - Yeşil', p: '5822', fiyat: 199.89996, stok: 47, u: '/y' } }, onceki: {}, carpan: 1.25, haric: new Set() };
  const P = ikasPlan([urun('A', 'Serinova Kaktüs Dikim Seti', 'HGSV01', 249.88, 48), urun('Y', 'Serinova Kaktüs Dikim Seti Yeşil', '20-KDS0110103-200100', 249.88, 49)], G, new Map());
  assert.equal(P.eslesen, 2); assert.deepEqual(P.ekle, []); assert.deepEqual(P.bekle, []); assert.deepEqual(P.fiyat, []);
  assert.deepEqual(P.stok.map((x) => [x.sku, x.productId, x.once, x.yeni]), [['20-KDS0110103-200100', 'Y', 49, 47]]);
});
