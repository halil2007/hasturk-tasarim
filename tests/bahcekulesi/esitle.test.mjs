// node --import ./tests/odeme/cf-yukle.mjs --test tests/bahcekulesi/esitle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { sayfaOku, haritaYollari, tekFiyat, ciziliFiyat, kapsamda, setMi, hedefBul, karar, plan, turDegerlendir, teUygula, ikasUygula, ikasFiyat, bahcekulesiZamanla, baslamali, ESLES, DURUM, RAPOR, AYAR_BK, ACIK_STOK } from '../../src/tohumexpress/bahcekulesi-esitle.js';
import { SABLON } from '../../src/tohumexpress/eposta.js';

const kv = (ilk = {}) => { const m = new Map(Object.entries(ilk).map(([k, v]) => [k, JSON.stringify(v)])); return { m, get: async (k, o) => (m.has(k) ? (o && (o.type === 'json' || o === 'json') ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } }; };
const sayfa = (d, kat = ['Anasayfa', 'Klasik Sebze Yatakları', d.n]) => `<html><script type="application/ld+json">{"@type":"BreadcrumbList","itemListElement":${JSON.stringify(kat.map((name, i) => ({ '@type': 'ListItem', position: i + 1, name })))}}</script><script type="application/json" id="pd">${JSON.stringify(d)}</script></html>`;
const pd = (id, n, v, o = {}) => ({ id, n, p: v[0] ? v[0].p : 0, s: 0, o: [{ n: 'Renk' }], v, ...o });
const E2 = [
  { a: 'y1|bej', url: '/product-page/y1.html', id: 'P1', sec: 'Bej', ad: 'Yatak 1 / Bej', te: { slug: 'yatak-1', deger: 'Bej' }, hasturk: { productId: 'h1', variantId: 'hv1' }, td: { productId: 't1', variantId: 'tv1' } },
  { a: 'y1|gri', url: '/product-page/y1.html', id: 'P1', sec: 'Gri', ad: 'Yatak 1 / Gri', te: { slug: 'yatak-1', deger: 'Gri' }, hasturk: { productId: 'h1', variantId: 'hv2' }, td: { productId: 't1', variantId: 'tv2' } },
  { a: 'kule', url: '/product-page/kule.html', id: 'P2', sec: '', ad: 'Kule', te: { slug: 'kule', deger: null }, hasturk: { productId: 'h2', variantId: 'hv3' }, td: { productId: 't2', variantId: 'tv3' } },
];

test('sayfa çözümleme: pd/tpd, seçenekler, kırıntı, yakında; bozuk sayfa null', () => {
  const v = sayfaOku(sayfa(pd('P1', 'Yatak 1', [{ c: { Renk: 'Bej' }, p: 1000, s: 700, st: true }, { c: { Renk: 'Gri' }, p: 1000, s: 0, st: false }])));
  assert.equal(v.id, 'P1'); assert.equal(v.kat, 'Klasik Sebze Yatakları');
  assert.deepEqual(v.sec.map((x) => [x.c, x.p, x.s, x.st]), [['Bej', 1000, 700, true], ['Gri', 1000, 0, false]]);
  const t = sayfaOku(sayfa(pd('P9', 'Gübre', [{ c: {}, p: 1, s: 0, st: false }], { soon: true })).replace('id="pd"', 'id="tpd"'));
  assert.equal(t.soon, true); assert.equal(t.sec[0].c, '');
  assert.equal(sayfaOku('<html>yok</html>'), null); assert.equal(sayfaOku('<script type="application/json" id="pd">{bozuk</script>'), null);
  assert.equal(sayfaOku(sayfa(pd('P1', 'x', []))), null, 'seçeneksiz veri çözümlenmiş sayılmaz');
  assert.deepEqual(haritaYollari('<url><loc>https://www.bahcekulesi.com/product-page/a.html</loc></url><url><loc>https://www.bahcekulesi.com/bahce-market.html</loc></url><loc>https://www.bahcekulesi.com/product-page/a.html</loc>'), ['/product-page/a.html']);
});

test('fiyat kuralı: 0 < s < p ise s (çizili p), değilse p; kapsam ve set', () => {
  assert.equal(tekFiyat(1000, 700), 700); assert.equal(ciziliFiyat(1000, 700), 1000);
  assert.equal(tekFiyat(1000, 0), 1000); assert.equal(ciziliFiyat(1000, 0), null);
  assert.equal(tekFiyat(1000, 1200), 1000, 's ≥ p ise p'); assert.equal(ciziliFiyat(1000, 1000), null);
  assert.ok(kapsamda('Şekilli Sebze Yatakları') && kapsamda('Dikey Tarım Kuleleri > Yonca Dikey Tarım Kulesi') && kapsamda('Balkon Bahçeciliği') && kapsamda('Çiçeklik Serisi') && kapsamda('Evde Tarım Hazır Setleri'));
  assert.ok(!kapsamda('Bahçe Market > Fide') && !kapsamda('Bahçe Kemerleri') && !kapsamda('Modüler Kümesler') && !kapsamda('Sera ve Bahçe Rafları') && !kapsamda('Bahçe Market > Toprak ve Harçlar'));
  assert.ok(setMi('Yediveren 6 Kat Topraklı Set') && setMi('Sehpalı Sebze Yatağı Tam Set') && !setMi('Sebze Yatağı Uzatma Seti (2 Adet)'));
  // ikas yazımı: çizili varsa sellPrice = çizili, discountPrice = fiyat
  assert.deepEqual(ikasFiyat({ yeni: 700, cizili: 1000 }, { currency: 'TRY', buyPrice: null }), { sellPrice: 1000, discountPrice: 700, currency: 'TRY' });
  assert.deepEqual(ikasFiyat({ yeni: 4500, cizili: null }, null), { sellPrice: 4500, discountPrice: null });
});

test('hedef ve karar: fiyat, ×3 onay, tükendi, yeniden açma yalnız bizim kapattığımızda', () => {
  const S = { '/product-page/y1.html': { d: 'ok', v: { id: 'P1', soon: false, sec: [{ c: 'Bej', p: 2700, s: 0, st: true }, { c: 'Gri', p: 2700, s: 0, st: false }] } }, '/product-page/kule.html': { d: 'yok' } };
  assert.deepEqual(hedefBul(E2[0], S), { durum: 'ok', fiyat: 2700, cizili: null, stokta: true });
  assert.equal(hedefBul(E2[1], S).stokta, false); assert.equal(hedefBul(E2[2], S).durum, 'kalkti');
  assert.equal(hedefBul({ ...E2[0], id: 'BASKA' }, S).durum, 'okunamadi', 'kimlik değişmişse dokunulmaz');
  assert.equal(hedefBul({ ...E2[0], sec: 'Mavi' }, S).durum, 'kalkti');
  const h = { durum: 'ok', fiyat: 2700, cizili: null, stokta: true };
  assert.deepEqual(karar({ fiyat: 2200, stok: 250, acik: true }, h).fiyat, { once: 2200, yeni: 2700, cizili: null });
  assert.equal(karar({ fiyat: 2700, stok: 250, acik: true }, h).fiyat, undefined);
  assert.ok(karar({ fiyat: 800, stok: 250, acik: true }, h).onay && !karar({ fiyat: 800, stok: 250, acik: true }, h).fiyat, '×3 üstü onaya');
  assert.ok(karar({ fiyat: 9000, stok: 250, acik: true }, h).onay, '÷3 altı onaya');
  assert.deepEqual(karar({ fiyat: 2700, stok: 250, acik: true }, { ...h, stokta: false }).kapat, { once: 250 });
  assert.deepEqual(karar({ fiyat: 2700, stok: 0, acik: false }, h, { stok: 248 }).ac, { yeni: 248 });
  assert.deepEqual(karar({ fiyat: 2700, stok: 0, acik: false }, h, { stok: 0 }).ac, { yeni: ACIK_STOK });
  const el = karar({ fiyat: 2700, stok: 0, acik: false }, h); assert.ok(!el.ac && el.bizdeKapali, 'elle kapatılan açılmaz');
  assert.equal(karar({ fiyat: 2700, stok: 250, acik: true }, { durum: 'kalkti' }, undefined, { kalkanUyg: false }).kapat, undefined);
  assert.deepEqual(karar({ fiyat: 2700, stok: 0, acik: false }, { durum: 'okunamadi' }), {});
  assert.equal(karar({ fiyat: 2700, stok: 9, acik: true }, { durum: 'ok', fiyat: null, stokta: false }).fiyat, undefined, 'yakında: fiyata dokunulmaz');
});

test('güvenlik: yarıdan fazlası kapanacaksa mağazaya yazılmaz', () => {
  const E = Array.from({ length: 12 }, (_, i) => ({ a: 'k' + i, ad: 'Ürün ' + i }));
  const H = Object.fromEntries(E.map((e, i) => [e.a, { durum: 'ok', fiyat: 100, stokta: i < 5 }]));
  const P = plan(E.map((e) => ({ e, cur: { fiyat: 100, stok: 250, acik: true } })), H);
  assert.equal(P.is.length, 0); assert.match(P.durdur, /7 seçenek birden kapanacaktı/);
  const H2 = Object.fromEntries(E.map((e, i) => [e.a, { durum: 'ok', fiyat: 120, stokta: i > 2 }]));
  const P2 = plan(E.map((e) => ({ e, cur: { fiyat: 100, stok: 250, acik: true } })), H2);
  assert.equal(P2.durdur, null); assert.equal(P2.is.length, 12); assert.equal(P2.kapanacak, 3);
});

test('tur değerlendirme: %80 okuma ve %10 çözümleme sınırı, kalkan sınırı, yeniler', () => {
  const E = Array.from({ length: 20 }, (_, i) => ({ a: 'k' + i, url: '/product-page/u' + i + '.html', id: 'P' + i, sec: '', ad: 'Ürün ' + i }));
  const ok = (i, sec = [{ c: '', p: 100, s: 0, st: true }]) => ({ d: 'ok', v: { id: 'P' + i, ad: 'Ürün ' + i, soon: false, sec } });
  const S = Object.fromEntries(E.map((e, i) => [e.url, i < 15 ? ok(i) : { d: 'hata' }]));
  let T = turDegerlendir({ sayfa: S }, E); assert.equal(T.guvenli, false); assert.match(T.neden, /15 okunabildi/);
  assert.ok(Object.values(T.H).every((h) => h.durum === 'okunamadi'), 'güvenli değilse hiçbir hedef yok');
  S['/product-page/u15.html'] = ok(15); S['/product-page/u16.html'] = { d: 'yok' };
  T = turDegerlendir({ sayfa: S }, E); assert.equal(T.guvenli, true); assert.equal(T.kalkanUyg, true);
  for (let i = 0; i < 3; i++) S['/product-page/u' + i + '.html'] = { d: 'bozuk' };
  S['/product-page/u17.html'] = ok(17); S['/product-page/u18.html'] = ok(18); S['/product-page/u19.html'] = ok(19);
  T = turDegerlendir({ sayfa: S }, E); assert.equal(T.guvenli, false); assert.match(T.neden, /çözümlenemedi/);
  for (let i = 0; i < 20; i++) S['/product-page/u' + i + '.html'] = i < 4 ? { d: 'yok' } : ok(i, i === 5 ? [{ c: '', p: 100, s: 0, st: true }, { c: '10 Kat', p: 600, s: 0, st: true }] : undefined);
  T = turDegerlendir({ sayfa: S, sinif: { '/product-page/set.html': { ad: 'Yonca 6 Kat Topraklı Set', kapsam: true, set: true, fiyat: 3700, stokta: true }, '/product-page/fide.html': { ad: 'Fide', kapsam: false } } }, E);
  assert.equal(T.guvenli, true); assert.equal(T.kalkanUyg, false, '4 sayfa kalkmış (en çok 2): kapatılmaz');
  assert.deepEqual(T.yeni.map((y) => [y.tur, y.fiyat]), [['seçenek', 600], ['set', 3700]]);
});

test('Tohum Express: fiyat, üstü çizili, kapatma ve bizim kapattığımızı açma; yalnız rapor modunda yazılmaz', async () => {
  const BASE = { urun: { 'yatak-1': ['Yatak 1', 'Bahçe Kulesi', 2200, 2800, 1, 'g'], kule: ['Kule', 'Bahçe Kulesi', 3100, null, 1, 'g'], baska: ['Başka', 'X', 10, null, 1, 'g'] }, vary: { 'yatak-1': { t: 'Renk', v: [['Bej', 2200, 2800, 1, 'g'], ['Gri', 2200, 2500, 1, 'g']] } }, kimlik: {} };
  const SIPARIS = kv({ katalog: { 'yatak-1': { secenekler: [{ deger: 'Bej', fiyat: 2200, eski: 2800, stok: 250, var: true }, { deger: 'Gri', fiyat: 2200, eski: 2500, stok: 0, var: false }] }, baska: { fiyat: 10 } } });
  const env = { SIPARIS };
  const H = { 'y1|bej': { durum: 'ok', fiyat: 2700, cizili: null, stokta: true }, 'y1|gri': { durum: 'ok', fiyat: 2700, cizili: null, stokta: true }, kule: { durum: 'ok', fiyat: 3700, cizili: null, stokta: false } };
  const D = { kapatilan: { te: { 'y1|gri': { stok: 249 } } } };
  const R0 = await teUygula(env, BASE, H, D, { uygula: false, E: E2 });
  assert.equal(R0.degisen.length, 3); assert.equal(JSON.parse(SIPARIS.m.get('katalog'))['yatak-1'].secenekler[0].fiyat, 2200, 'yalnız rapor: yazılmadı');
  const R = await teUygula(env, BASE, H, D, { uygula: true, E: E2 });
  assert.equal(R.dogrulama, undefined); assert.equal(R.yazilan, 3);
  const K = JSON.parse(SIPARIS.m.get('katalog'));
  assert.deepEqual(K['yatak-1'].secenekler.map((x) => [x.fiyat, x.eski, x.stok, x.var]), [[2700, 2800, 250, true], [2700, null, 249, true]], 'çizili 2800 > 2700 kalır, 2500 ≤ 2700 kalkar; Gri bizim kapattığımız için 249 ile açılır');
  assert.deepEqual([K.kule.fiyat, K.kule.stok], [3700, 0]); assert.deepEqual(K.baska, { fiyat: 10 }, 'eşleşme dışı ürüne dokunulmaz');
  assert.deepEqual(D.kapatilan.te, { kule: { stok: null, t: R.t } }); assert.equal(D.kapatilan.te['y1|gri'], undefined);
});

// ikas taklidi: listProduct (id eq/in), saveVariantPrices, saveProductStockLocations
function ikasTaklit(urunler) {
  const P = new Map(urunler.map((p) => [p.id, p])), yazim = [];
  const f = async (u, o) => {
    if (u.includes('/oauth/token')) return new Response(JSON.stringify({ access_token: 't' }));
    const { query, variables } = JSON.parse(o.body);
    if (query.includes('saveVariantPrices')) { for (const x of variables.input.variantPriceInputs) { const v = P.get(x.productId).variants.find((y) => y.id === x.variantId); const pr = v.prices.find((y) => !y.priceListId); pr.sellPrice = x.price.sellPrice; pr.discountPrice = x.price.discountPrice; yazim.push(['fiyat', x.variantId, x.price]); } return new Response(JSON.stringify({ data: { saveVariantPrices: true } })); }
    if (query.includes('saveProductStockLocations')) { for (const x of variables.input.productStockLocationInputs) { const v = P.get(x.productId).variants.find((y) => y.id === x.variantId); v.stocks = [{ stockLocationId: x.stockLocationId, stockCount: x.stockCount }]; yazim.push(['stok', x.variantId, x.stockCount]); } return new Response(JSON.stringify({ data: { saveProductStockLocations: true } })); }
    if (query.includes('listProduct')) { const id = variables.id || {}; const L = [...P.values()].filter((p) => (id.eq ? p.id === id.eq : id.in ? id.in.includes(p.id) : true)); return new Response(JSON.stringify({ data: { listProduct: { hasNext: false, data: JSON.parse(JSON.stringify(L)) } } })); }
    throw new Error('beklenmeyen sorgu ' + query.slice(0, 40));
  };
  return { f, P, yazim };
}
const iv = (id, sell, disc, stok) => ({ id, sku: '', sellIfOutOfStock: false, prices: [{ sellPrice: sell, discountPrice: disc, currency: 'TRY', buyPrice: null, priceListId: null }, { sellPrice: 1, priceListId: 'b2b' }], stocks: [{ stockCount: stok, stockLocationId: 'L1' }] });

test('ikas: indirimli fiyat karşılaştırılır, eşitse dokunulmaz; yazım doğrulanır; yalnız rapor yazmaz', async () => {
  const T = ikasTaklit([{ id: 'h1', name: 'Yatak 1', type: 'PHYSICAL', variants: [iv('hv1', 3300, 2700, 250), iv('hv2', 3300, 2700, 250)] }, { id: 'h2', name: 'Kule', type: 'PHYSICAL', variants: [iv('hv3', 4350, 3700, 250)] }]);
  const H = { 'y1|bej': { durum: 'ok', fiyat: 2700, cizili: null, stokta: true }, 'y1|gri': { durum: 'ok', fiyat: 2900, cizili: 3200, stokta: true }, kule: { durum: 'ok', fiyat: 3700, cizili: null, stokta: false } };
  const m = { k: 'hasturk', store: 'hasturkgubre', ad: 'HasTürk', id: 'i', secret: 's' };
  const R0 = await ikasUygula(m, H, {}, { uygula: false, f: T.f, E: E2 });
  assert.deepEqual(R0.degisen.map((x) => x.ad), ['Yatak 1 / Gri', 'Kule']); assert.equal(T.yazim.length, 0);
  const D = {}; const R = await ikasUygula(m, H, D, { uygula: true, f: T.f, E: E2 });
  assert.equal(R.dogrulama, undefined); assert.equal(R.yazilan, 2);
  assert.deepEqual(T.yazim, [['fiyat', 'hv2', { sellPrice: 3200, discountPrice: 2900, currency: 'TRY' }], ['stok', 'hv3', 0]]);
  const v1 = T.P.get('h1').variants[0].prices[0]; assert.deepEqual([v1.sellPrice, v1.discountPrice], [3300, 2700], 'ödenen fiyat aynı: dokunulmadı');
  assert.equal(T.P.get('h1').variants[1].prices[1].sellPrice, 1, 'fiyat listesine (B2B) dokunulmaz');
  assert.deepEqual(D.kapatilan.hasturk.kule.stok, 250);
  // ertesi gün yeniden stokta: bizim kapattığımız 250 ile açılır
  const R2 = await ikasUygula(m, { ...H, kule: { ...H.kule, stokta: true } }, D, { uygula: true, f: T.f, E: E2 });
  assert.deepEqual(R2.degisen.map((x) => x.d), ['yeniden stokta, stok 250']); assert.equal(D.kapatilan.hasturk.kule, undefined);
});

test('zamanlayıcı: TSİ 05.00 sonrası günde bir tur, sayfa partileri, yalnız rapor, rapor ve yeni ürün uyarısı bir kez', async () => {
  const sayfalar = {
    '/sitemap-bahcekulesi.xml': ['/product-page/y1.html', '/product-page/kule.html', '/product-page/set.html', '/product-page/fide.html'].map((u) => `<url><loc>https://www.bahcekulesi.com${u}</loc></url>`).join(''),
    '/product-page/y1.html': sayfa(pd('P1', 'Yatak 1', [{ c: { Renk: 'Bej' }, p: 2700, s: 0, st: true }, { c: { Renk: 'Gri' }, p: 2700, s: 0, st: true }])),
    '/product-page/kule.html': sayfa(pd('P2', 'Kule', [{ c: { 'Kat Sayısı': '' }, p: 3700, s: 0, st: true }, { c: { 'Kat Sayısı': '10 Kat' }, p: 6000, s: 0, st: true }]), ['Anasayfa', 'Balkon Bahçeciliği', 'Kule']).replace('"Kat Sayısı":""', ''),
    '/product-page/set.html': sayfa(pd('P3', 'Yonca 6 Kat Topraklı Set', [{ c: {}, p: 4142, s: 3700, st: true }]), ['Anasayfa', 'Dikey Tarım Kuleleri', 'x']),
    '/product-page/fide.html': sayfa(pd('P4', 'Domates Fidesi', [{ c: {}, p: 100, s: 0, st: true }]), ['Anasayfa', 'Bahçe Market', 'Fide', 'x']),
  };
  const istek = [], f = async (u) => { const y = u.replace(/^https:\/\/[^/]+/, ''); if (y.startsWith('/product-page') || y.startsWith('/sitemap')) istek.push(y); return sayfalar[y] ? new Response(sayfalar[y]) : new Response('yok', { status: 404 }); };
  const SIPARIS = kv({ katalog: {} }), env = { SIPARIS }, uyari = [];
  const BASE = { urun: { 'yatak-1': ['Yatak 1', 'Bahçe Kulesi', 2200, null, 1, 'g'], kule: ['Kule', 'Bahçe Kulesi', 3100, null, 1, 'g'] }, vary: { 'yatak-1': { t: 'Renk', v: [['Bej', 2200, null, 1, 'g'], ['Gri', 2200, null, 1, 'g']] } }, kimlik: {} };
  const o = (simdi) => ({ simdi, fetch: f, BASE, E: E2, istek: 2, ara: 0, uyar: async (k, b, a, L) => { uyari.push([k, b, L]); }, kapat: async () => {} });
  const t0 = Date.UTC(2026, 11, 28, 1, 0); // TSİ 04.00
  assert.equal(await bahcekulesiZamanla(env, o(t0)), null, '05.00 öncesi tur başlamaz');
  assert.equal(baslamali({ sonGun: '2026-12-28' }, Date.UTC(2026, 11, 28, 3)), false); assert.equal(baslamali({ sonGun: '2026-12-28', iste: 1 }, Date.UTC(2026, 11, 28, 3)), true);
  let t = Date.UTC(2026, 11, 28, 2, 5), r;
  r = await bahcekulesiZamanla(env, o(t)); assert.equal(r.asama, 'basladi'); assert.equal(r.sayfa, 4);
  for (let n = 0; n < 10 && (!r || r.asama !== 'bitti'); n++) r = await bahcekulesiZamanla(env, o((t += 3e5)));
  assert.equal(r.asama, 'bitti');
  const R = JSON.parse(SIPARIS.m.get(RAPOR));
  assert.equal(R.guvenli, true); assert.equal(R.uygula, false);
  assert.deepEqual(R.magaza.te.degisen.map((x) => x.d), ['fiyat 2200 → 2700 TL', 'fiyat 2200 → 2700 TL', 'fiyat 3100 → 3700 TL']);
  assert.match(R.magaza.hasturk.hata, /ikas bilgileri kayıtlı değil/);
  assert.deepEqual(R.yeni.map((y) => [y.ad, y.tur, y.fiyat]), [['Kule / 10 Kat', 'seçenek', 6000], ['Yonca 6 Kat Topraklı Set', 'set', 3700]]);
  assert.equal(JSON.parse(SIPARIS.m.get('katalog'))['yatak-1'], undefined, 'yalnız rapor: katalog değişmedi');
  assert.ok(uyari.some(([k, , L]) => k === 'yeni' && L.length === 2));
  // aynı gün yeniden başlamaz; ertesi gün yalnız eşleşen sayfalar okunur, yeni ürün yeniden e-postalanmaz
  assert.equal(await bahcekulesiZamanla(env, o(t + 36e5)), null);
  await SIPARIS.put(AYAR_BK, JSON.stringify({ uygula: true })); uyari.length = 0; istek.length = 0;
  t = Date.UTC(2026, 11, 29, 2, 5); r = await bahcekulesiZamanla(env, o(t)); assert.equal(r.sayfa, 2);
  for (let n = 0; n < 10 && (!r || r.asama !== 'bitti'); n++) r = await bahcekulesiZamanla(env, o((t += 3e5)));
  assert.deepEqual(istek.filter((y) => y.startsWith('/product-page')), ['/product-page/y1.html', '/product-page/kule.html']);
  assert.ok(!uyari.some(([k]) => k === 'yeni'));
  const K = JSON.parse(SIPARIS.m.get('katalog')); assert.deepEqual([K['yatak-1'].secenekler[0].fiyat, K.kule.fiyat], [2700, 3700]);
  assert.equal(JSON.parse(SIPARIS.m.get(DURUM)).sonBasarili, undefined, 'ikas anahtarı yokken tur başarılı sayılmaz (26 saat uyarısı)');
});

test('zamanlayıcı: site haritası açılmazsa uyarı, hiçbir şey yazılmaz; e-posta şablonu', async () => {
  const SIPARIS = kv({ katalog: { a: 1 } }), uyari = [];
  const r = await bahcekulesiZamanla({ SIPARIS }, { simdi: Date.UTC(2026, 11, 28, 4), fetch: async () => new Response('x', { status: 503 }), uyar: async (k) => uyari.push(k), kapat: async () => {} });
  assert.equal(r.asama, 'hata'); assert.deepEqual(uyari, ['okuma']); assert.deepEqual(JSON.parse(SIPARIS.m.get('katalog')), { a: 1 });
  assert.equal(baslamali(JSON.parse(SIPARIS.m.get(DURUM)), Date.UTC(2026, 11, 28, 5)), false, '2 saat dolmadan yeniden denenmez');
  const s = SABLON.bahcekulesi_uyari({ kod: 'yeni', baslik: 'bahcekulesi.com\'da 2 yeni ürün', ayrinti: 'x', liste: [{ ad: 'Yonca <Set>', d: '3700 TL' }], t: new Date().toISOString() });
  assert.match(s.konu, /Bahçe Kulesi eşitleme/); assert.match(s.html, /Yonca &lt;Set&gt;/); assert.doesNotMatch(s.html, /takip edil/i);
  assert.equal(ESLES.length, 122); assert.equal(new Set(ESLES.map((e) => e.a)).size, 122);
});
