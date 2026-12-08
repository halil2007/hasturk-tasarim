// Reklam ölçümü (src/tohumexpress/olcum.js) ve ürün akışı kimliği (katalog-api.js akisKimlik): Meta content_ids katalogla eşleşir,
// sepete ekleme tek noktadan bildirilir, Conversions API açıkken kartlı siparişte tarayıcı Purchase gitmez, CAPI gövdesi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { merchantAkisi, akisKimlik, akisKimlikleri, urunAkisKimlikleri } from '../../src/tohumexpress/katalog-api.js';
import { olcumAyar, olcumBetik, olcumSatis, olcumKimlikKaynagi, metaGovde, metaNormal } from '../../src/tohumexpress/olcum.js';

const h = (s) => createHash('sha256').update(s).digest('hex');
const UZUN = 'cok-uzun-bir-urun-adi-ki-elli-karakteri-rahatca-asar-ve-kisaltilir';
const BASE = {
  urun: {
    'domates-tohumu': ['Domates Tohumu', 'Altınvadi', 45, null, 1, 'a/b.webp'],
    'fide-toprak': ['Fide Toprağı', 'HG', 249, 299, 1, 'c/d.webp'],
    'kimliksiz-cok': ['Kimliksiz Seçenekli', 'HG', 100, null, 1, 'e/f.webp'],
    [UZUN]: ['Uzun Adlı Ürün', 'HG', 10, null, 1, 'g/h.webp'],
    'stoksuz-ilk': ['Stoksuz İlk Seçenek', 'HG', 50, null, 1, 'i/j.webp'],
  },
  vary: {
    'fide-toprak': { t: 'Paket boyutu', v: [['5 Lt', 249, 299, 1, ''], ['10 Lt', 399, null, 1, ''], ['20 Lt', 0, null, 1, '']] },
    'kimliksiz-cok': { t: 'Paket boyutu', v: [['1 Kg', 100, null, 1, ''], ['5 Kg', 400, null, 1, '']] },
    'stoksuz-ilk': { t: 'Paket boyutu', v: [['Küçük', 50, null, 0, ''], ['Büyük', 90, null, 1, '']] },
  },
  kimlik: {
    'domates-tohumu': { id: '11111111-1111-1111-1111-111111111111', urun_id: 'u-dom' },
    'fide-toprak|5 Lt': { id: '22222222-2222-2222-2222-222222222222', urun_id: 'u-fide' },
    'fide-toprak|10 Lt': { sku: 'HG-FT-10' },
    'stoksuz-ilk|Küçük': { id: 'k-kucuk' }, 'stoksuz-ilk|Büyük': { id: 'k-buyuk' },
  },
  paket: {}, kdv: {},
};
const K = { 'yeni-urun': { yeni: true, ad: 'Yeni Ürün', marka: 'X', fiyat: 20, img: 'y/z.webp', aktif: true, sku: 'YN-1' } };
const URUNLER = Object.keys(BASE.urun);

// Değişiklikten önceki g:id kuralı (merchantAkisi içindeki satırların aynısı): çıktı bununla birebir aynı kalmalı
const eskiKimlik = (slug, v, i, cok) => { let id = v.variant_id || v.sku || (slug + (cok ? '-' + (i + 1) : '')); if (String(id).length > 50) { let hh = 5381; for (const ch of String(id)) hh = ((hh * 33) ^ ch.charCodeAt(0)) >>> 0; id = String(id).slice(0, 38) + '-' + hh.toString(36); } return id; };

test('ürün akışı: g:id kuralı ortak yardımcıda, çıktı eski kuralla aynı', () => {
  const xml = merchantAkisi(BASE, K, URUNLER);
  const ids = [...xml.matchAll(/<g:id>([^<]*)<\/g:id>/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'HG-FT-10', 'kimliksiz-cok-1', 'kimliksiz-cok-2', eskiKimlik(UZUN, {}, 0, false), 'k-kucuk', 'k-buyuk', 'YN-1']);
  assert.equal(akisKimlik(UZUN, {}, 0, false).length <= 50, true);
  for (const [slug, v, i, cok] of [['a', { variant_id: 'x' }, 0, true], ['a', { sku: 's' }, 2, true], ['abc', {}, 1, true], ['abc', {}, 0, false], [UZUN, {}, 3, true]]) assert.equal(akisKimlik(slug, v, i, cok), eskiKimlik(slug, v, i, cok));
});

test('sepet anahtarı → akış kimliği: seçenek, tek ürün, kişiselleştirme eki, seçeneksiz yazılmış çok seçenekli ürün', () => {
  const M = akisKimlikleri(BASE, K, ['domates-tohumu', 'fide-toprak|5 Lt', 'fide-toprak|10 Lt', 'fide-toprak|20 Lt', 'kimliksiz-cok|5 Kg', 'fide-toprak|5 Lt~abc12', 'yeni-urun', 'stoksuz-ilk', 'yok-boyle|x', 'fide-toprak|99 Lt']);
  assert.deepEqual(M, {
    'domates-tohumu': '11111111-1111-1111-1111-111111111111', 'fide-toprak|5 Lt': '22222222-2222-2222-2222-222222222222', 'fide-toprak|10 Lt': 'HG-FT-10', 'fide-toprak|20 Lt': 'fide-toprak-3',
    'kimliksiz-cok|5 Kg': 'kimliksiz-cok-2', 'fide-toprak|5 Lt~abc12': '22222222-2222-2222-2222-222222222222', 'yeni-urun': 'YN-1', 'stoksuz-ilk': 'k-buyuk',
  });
  // Akıştaki her satırın kimliği, o satırın sepet anahtarından bulunanla aynı
  const xml = merchantAkisi(BASE, K, URUNLER), akis = new Set([...xml.matchAll(/<g:id>([^<]*)<\/g:id>/g)].map((m) => m[1]));
  for (const v of Object.values(urunAkisKimlikleri(BASE, K, 'fide-toprak')).filter((x) => x !== 'fide-toprak-3')) assert.ok(akis.has(v), v); // 0 TL seçenek akışa girmez
  assert.deepEqual(urunAkisKimlikleri(BASE, K, 'fide-toprak'), { 'fide-toprak': '22222222-2222-2222-2222-222222222222', 'fide-toprak|5 Lt': '22222222-2222-2222-2222-222222222222', 'fide-toprak|10 Lt': 'HG-FT-10', 'fide-toprak|20 Lt': 'fide-toprak-3' });
  assert.deepEqual(urunAkisKimlikleri(BASE, K, 'domates-tohumu'), { 'domates-tohumu': '11111111-1111-1111-1111-111111111111' });
  assert.deepEqual(urunAkisKimlikleri(BASE, K, 'olmayan'), {});
});

// ---- Tarayıcı kodu: küçük bir sahte pencerede çalıştırılır ----
class Depo { constructor() { this.v = {}; } getItem(k) { return Object.hasOwn(this.v, k) ? this.v[k] : null; } setItem(k, v) { this.v[k] = String(v); } removeItem(k) { delete this.v[k]; } }
const kvEnv = (olcum) => ({ SIPARIS: { get: async (k) => (k === 'olcum' ? olcum : null), put: async () => {} } });
async function pencere(olcum, ek, { odeme = null, eskiTeGA = true } = {}) {
  const env = kvEnv(olcum); await olcumAyar(env, true);
  const kod = (await olcumBetik(env, ek)).replace(/^<script>/, '').replace(/<\/script>$/, '');
  const fb = [], ga = [], istek = [];
  const URUN = { 'fide-toprak': ['Fide Toprağı', 'HG', 249], 'domates-tohumu': ['Domates Tohumu', 'Altınvadi', 45], 'yeni-urun': ['Yeni Ürün', 'X', 20] };
  Object.defineProperty(URUN, 'fide-toprak|10 Lt', { value: ['Fide Toprağı – 10 Lt', 'HG', 399], enumerable: false });
  const w = {
    localStorage: new Depo(), sessionStorage: new Depo(), URUN, setTimeout: () => 0, Date, JSON, Object, Array, String, Math,
    document: { querySelector: (q) => (q === 'input[name=od]:checked' && odeme ? { value: odeme } : null), createElement: () => ({}), head: { appendChild() {} }, getElementsByTagName: () => [{ parentNode: { insertBefore() {} } }] },
    fbq: (...a) => fb.push(a),
    fetch: (u) => { istek.push(decodeURIComponent(u)); return Promise.resolve({ json: () => Promise.resolve({ data: { 'yeni-urun': 'YN-1' } }) }); },
  };
  w.window = w; w.fbq.loaded = true;
  w.teKalem = (k, n) => { const u = URUN[k]; if (!u) return null; const p = String(k).split('|'); return { item_id: p[0], item_name: u[0], item_brand: u[1], item_variant: p[1] || undefined, price: u[2], quantity: n || 1 }; };
  if (eskiTeGA) w.teGA = (ev, p) => ga.push([ev, p]);
  vm.runInNewContext(kod, w);
  return { w, fb: () => JSON.parse(JSON.stringify(fb.filter((x) => x[0] === 'track' && x[1] !== 'PageView'))), ga, istek };
}
const META = { meta_pixel: '1234567890', ga4: '' };

test('tarayıcı: content_ids ürün akışı kimliği; sepete ekleme tek noktadan (çift sayılmaz)', async () => {
  const ek = { kimlik: async () => urunAkisKimlikleri(BASE, K, 'fide-toprak') };
  const P = await pencere(META, ek);
  P.w.teGA('view_item', { value: 249, items: [P.w.teKalem('fide-toprak', 1)] });
  // sayfa kodu: önce kendi add_to_cart'ını çağırır, sonra sepeti kaydeder → yalnız bir AddToCart
  P.w.teGA('add_to_cart', { value: 399 * 2, items: [P.w.teKalem('fide-toprak|10 Lt', 2)] });
  P.w.localStorage.setItem('teSepet', JSON.stringify([['fide-toprak|10 Lt', 2]]));
  P.w.localStorage.setItem('teSepet', JSON.stringify([['fide-toprak|10 Lt', 2]])); // aynı içerik: olay yok
  P.w.localStorage.setItem('teSepet', JSON.stringify([['fide-toprak|10 Lt', 1]])); // azalma: olay yok
  const L = P.fb();
  assert.deepEqual(L.map((x) => [x[1], x[2].content_ids, x[2].value, x[2].num_items]), [['ViewContent', ['22222222-2222-2222-2222-222222222222'], 249, 1], ['AddToCart', ['HG-FT-10'], 798, 2]]);
  assert.equal(L[1][2].content_type, 'product'); assert.deepEqual(L[1][2].contents, [{ id: 'HG-FT-10', quantity: 2, item_price: 399 }]);
  assert.deepEqual(P.ga.map((x) => x[0]), ['view_item', 'add_to_cart']); // GA4 de aynı noktadan, bir kez
  assert.equal(P.ga[1][1].items[0].quantity, 2);
  assert.equal(JSON.parse(P.w.localStorage.getItem('teSepet'))[0][1], 1); // sepet yazımı bozulmadı
});

test('tarayıcı: gömülü eşlemede olmayan anahtar /api/olcum/kimlik ile alınır ve oturumda saklanır', async () => {
  const P = await pencere(META, null);
  P.w.sessionStorage.setItem('teSepet', JSON.stringify([['yeni-urun', 1]]));
  await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
  assert.equal(P.istek.length, 1); assert.match(P.istek[0], /^\/api\/olcum\/kimlik\?k=\["yeni-urun"\]$/);
  assert.deepEqual(P.fb().map((x) => [x[1], x[2].content_ids]), [['AddToCart', ['YN-1']]]);
  assert.equal(JSON.parse(P.w.sessionStorage.getItem('te_fid'))['yeni-urun'], 'YN-1');
});

test('tarayıcı: Conversions API açıkken kartlı siparişte Meta Purchase gönderilmez; havalede ve anahtar yokken gönderilir', async () => {
  const sat = (P, o) => P.w.teGA('purchase', { transaction_id: 10600, value: 45, items: [P.w.teKalem('domates-tohumu', 1)] }, o);
  const ek = { kimlik: { 'domates-tohumu': '11111111-1111-1111-1111-111111111111' } };
  let P = await pencere({ ...META, meta_token: 'x'.repeat(50) }, ek);
  sat(P, { odeme: 'kart' }); assert.equal(P.fb().length, 0); assert.equal(P.ga.length, 1); // GA4 tarafı aynen
  sat(P, { odeme: 'eft' }); assert.deepEqual(P.fb().map((x) => [x[1], x[2].content_ids, x[3]]), [['Purchase', ['11111111-1111-1111-1111-111111111111'], { eventID: 'sip-10600' }]]);
  P = await pencere({ ...META, meta_token: 'x'.repeat(50) }, ek, { odeme: 'kart' }); sat(P); assert.equal(P.fb().length, 0); // üçüncü değişken yoksa sayfadaki seçim
  P = await pencere(META, ek); sat(P, { odeme: 'kart' }); assert.deepEqual(P.fb().map((x) => x[1]), ['Purchase']); // CAPI yok: eski davranış
});

test('tarayıcı: ölçüm reddedildiyse hiçbir kod çalışmaz; sayfada teGA yoksa (Pet Shop) URUN verisiyle çalışır', async () => {
  const env = kvEnv(META); await olcumAyar(env, true);
  const w = { localStorage: new Depo(), sessionStorage: new Depo(), document: {}, fbq: () => { throw new Error('çağrılmamalı'); } }; w.window = w;
  w.localStorage.setItem('te_cerez', 'red'); vm.runInNewContext((await olcumBetik(env)).replace(/^<script>|<\/script>$/g, ''), w);
  assert.equal(w.teGA, undefined);
  const P = await pencere(META, { kimlik: { 'domates-tohumu': 'D1' } }, { eskiTeGA: false }); delete P.w.teKalem;
  P.w.localStorage.setItem('teSepet', JSON.stringify([['domates-tohumu', 3]]));
  assert.deepEqual(P.fb().map((x) => [x[1], x[2].content_ids, x[2].value]), [['AddToCart', ['D1'], 135]]);
  const bos = kvEnv({}); await olcumAyar(bos, true); assert.equal(await olcumBetik(bos), ''); // hiçbir kod girilmemişse sayfaya bir şey eklenmez
});

const SIP = {
  no: 10601, tarih: '2026-12-08T10:00:00.000Z', toplam: 1043, kargo: 0, odeme: 'kart',
  musteri: { ad: 'Şükrü Ali Çağlayan', tel: '5051112233', eposta: ' Musteri@Ornek.com ' },
  teslimat: { ad: 'Şükrü Ali Çağlayan', il: 'İstanbul', ilce: 'Çatalca', posta_kodu: '34540' },
  kalemler: [{ anahtar: 'fide-toprak|10 Lt', adet: 2, birim: 399, varyant_id: null, sku: 'HG-FT-10' }, { anahtar: 'domates-tohumu', adet: 1, birim: 245, varyant_id: '11111111-1111-1111-1111-111111111111' }, { anahtar: 'kimliksiz-cok|1 Kg', adet: 1, birim: 100, iptal: 1 }],
  olcum: { izin: true, ip: '1.2.3.4', ua: 'UA', fbp: 'fb.1.1.2', fbc: null }, oturum: { ilk: 'https://tohumexpress.com/?utm_source=ig&fbclid=IwAR0abc-_x', sure: 600 },
};

test('Conversions API gövdesi: ad/soyad, şehir, ülke, external_id, fbclid → fbc, akış kimlikleri', async () => {
  const g = await metaGovde(SIP, 'https://tohumexpress.com', { 'fide-toprak|10 Lt': 'HG-FT-10' });
  const d = g.data[0], u = d.user_data;
  assert.equal(d.event_name, 'Purchase'); assert.equal(d.event_id, 'sip-10601'); assert.equal(d.event_source_url, 'https://tohumexpress.com/odeme'); assert.equal(d.action_source, 'website');
  assert.deepEqual(u.em, [h('musteri@ornek.com')]); assert.deepEqual(u.ph, [h('905051112233')]);
  assert.deepEqual(u.fn, [h('sukruali')]); assert.deepEqual(u.ln, [h('caglayan')]); assert.deepEqual(u.ct, [h('istanbul')]); assert.deepEqual(u.zp, [h('34540')]);
  assert.deepEqual(u.country, [h('tr')]); assert.deepEqual(u.external_id, [h('musteri@ornek.com')]);
  assert.equal(u.fbc, 'fb.1.' + (Date.parse(SIP.tarih) - 600e3) + '.IwAR0abc-_x'); assert.equal(u.fbp, 'fb.1.1.2'); assert.equal(u.client_ip_address, '1.2.3.4');
  assert.deepEqual(d.custom_data.content_ids, ['HG-FT-10', '11111111-1111-1111-1111-111111111111']); // iptal edilen satır yok; kaynaksız satırda seçenek kimliği
  assert.equal(d.custom_data.num_items, 3); assert.equal(d.custom_data.content_type, 'product'); assert.equal(g.test_event_code, undefined);
  // çerezdeki fbc öncelikli; fbclid yoksa fbc yok; tek kelimelik ad yalnız fn
  const g2 = await metaGovde({ ...SIP, musteri: { ad: 'Ayşe' }, olcum: { fbc: 'fb.1.9.c' }, oturum: {} }, 'https://x.com/', {}, 'TEST1');
  assert.equal(g2.data[0].user_data.fbc, 'fb.1.9.c'); assert.deepEqual(g2.data[0].user_data.fn, [h('ayse')]); assert.equal(g2.data[0].user_data.ln, undefined); assert.equal(g2.test_event_code, 'TEST1');
  assert.equal((await metaGovde({ ...SIP, olcum: {}, oturum: { ilk: 'https://x.com/' } }, 'https://x.com', {})).data[0].user_data.fbc, undefined);
  assert.equal(metaNormal('IŞIL Öz-Güç'), 'isilozguc');
});

test('olcumSatis: kayıtlı kaynakla akış kimliği gider; test satışı akışı aynen', async () => {
  const gid = []; const fetch0 = globalThis.fetch;
  globalThis.fetch = async (u, o) => { gid.push([String(u), JSON.parse(o.body)]); return { ok: true, status: 200, text: async () => '{}' }; };
  try {
    const env = kvEnv({ meta_pixel: '1234567890', meta_token: 'x'.repeat(50) }); await olcumAyar(env, true);
    olcumKimlikKaynagi(async (e, L) => akisKimlikleri(BASE, K, L));
    await olcumSatis(env, SIP, 'https://tohumexpress.com');
    assert.equal(gid.length, 1); assert.match(gid[0][0], /graph\.facebook\.com\/v21\.0\/1234567890\/events/);
    assert.deepEqual(gid[0][1].data[0].custom_data.content_ids, ['HG-FT-10', '11111111-1111-1111-1111-111111111111']);
    await olcumSatis(env, { no: 'TEST1', tarih: new Date().toISOString(), toplam: 1, kargo: 0, kalemler: [{ anahtar: 'test', ad: 'Test', adet: 1, birim: 1 }], musteri: {}, olcum: { izin: true } }, 'https://tohumexpress.com', 'TEST123');
    assert.equal(gid[1][1].test_event_code, 'TEST123'); assert.deepEqual(gid[1][1].data[0].custom_data.content_ids, ['test']);
    await olcumSatis(env, { ...SIP, olcum: { izin: false } }, 'https://tohumexpress.com'); assert.equal(gid.length, 2); // reddeden müşteri: gönderilmez
  } finally { globalThis.fetch = fetch0; olcumKimlikKaynagi(null); }
});
