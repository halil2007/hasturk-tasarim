// Bilge Bey bu sitede (src/tohumexpress/bilge.js): kapalıyken çalışmaz; açıkken soruyu Bilge Bey'e iletir,
// cevaptaki HasTürk Gübre numarasını Mağaza bilgilerindeki numarayla değiştirir; Ürün Bul ayarı ve sayfa etiketi.
// node --import ./tests/odeme/cf-yukle.mjs --test tests/bilge/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bilgeVekil, bilgeAcik, numaraDegistir, telBicim } from '../../src/tohumexpress/bilge.js';
import { ayarTemizle, uygula, urunbulHtml, OZELLIKLER } from '../../src/tohumexpress/urunbul.js';

const kv = (o = {}) => { const M = new Map(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)])); return { M, get: async (k, t) => { const v = M.get(k); if (v == null) return null; return (t === 'json' || (t && t.type === 'json')) ? JSON.parse(v) : v; }, put: async (k, v) => { M.set(k, v); } }; };

test('telefon biçimi ve numara değişimi (her yazılış, bağlantı içi, başka numaralara dokunmaz)', () => {
  assert.deepEqual(telBicim('0505 118 29 29'), { goster: '+90 505 118 29 29', rakam: '905051182929' });
  assert.equal(telBicim('12'), null);
  const s = JSON.stringify({ cevap: 'Müşteri hizmetlerimiz: +90 553 727 2929 (telefon ve WhatsApp). Ayrıca 0553 727 29 29, 553-727-29-29.', wa: 'https://wa.me/905537272929?text=x', baska: '0212 000 00 00', uzun: '155372729290' });
  const y = JSON.parse(numaraDegistir(s, '0505 118 29 29'));
  assert.equal(y.cevap, 'Müşteri hizmetlerimiz: +90 505 118 29 29 (telefon ve WhatsApp). Ayrıca +90 505 118 29 29, +90 505 118 29 29.');
  assert.equal(y.wa, 'https://wa.me/905051182929?text=x');
  assert.equal(y.baska, '0212 000 00 00');
  assert.equal(y.uzun, '155372729290');
  assert.equal(numaraDegistir(s, ''), s, 'numara yoksa dokunmaz');
});

test('Ürün Bul: Bilge Bey özelliği varsayılan kapalı, yalnız açıkça açılır; diğer özellikler aynı', () => {
  const o = OZELLIKLER.find((x) => x.k === 'bilge'); assert.equal(o.varsayilan, false);
  assert.equal(ayarTemizle({}).ozellik.bilge, false);
  assert.equal(ayarTemizle({}).ozellik.buton, true);
  assert.equal(ayarTemizle({ ozellik: { bilge: true } }).ozellik.bilge, true);
  assert.equal(ayarTemizle({}, { ozellik: { bilge: true } }).ozellik.bilge, true, 'ayar sayfası kaydı açık özelliği kapatmaz');
  assert.equal(ayarTemizle({ ozellik: { bilge: false } }, { ozellik: { bilge: true } }).ozellik.bilge, false);
  const base = { config: { phone: '+90 505 118 29 29' }, cats: [] };
  assert.equal(uygula(base, { ozellik: { bilge: false } }, null, 'menu').config.akbilge, undefined);
  assert.deepEqual(uygula(base, { aktif: true, ozellik: { bilge: true } }, null, 'menu').config.akbilge, { name: 'Bilge Bey', enabled: true });
  assert.equal(bilgeAcik({ ozellik: {} }), false); assert.equal(bilgeAcik({ aktif: false, ozellik: { bilge: true } }), false); assert.equal(bilgeAcik({ ozellik: { bilge: true } }), true);
});

// Not: Ürün Bul ayarı 30 sn bellekte tutulur; bu dosyada ayar hep "Bilge Bey açık" (kapalı hâli bilgeAcik ile sınanır)
test('sayfa etiketi: açıkken Bilge Bey /urunbul/ak ile bağlanır, diğer öznitelikler aynen kalır', async () => {
  const H = '<p>x</p><!-- URUNBUL --><script src="/urunbul/kopru.js"></script><script src="/urunbul/pm-search.js" async data-json="/urunbul/products.json" data-menu-json="/urunbul/menu.json" data-akfab="off" data-ak="off" data-collect="off" data-dmenu="off"></script></body>';
  const acik = await urunbulHtml({ SIPARIS: kv({ 'app:urunbul': { aktif: true, ozellik: { bilge: true } } }) }, H);
  const ozel = (s) => s.replace('<!-- URUNBUL -->', '<!-- URUNBUL --><script src="/urunbul/ozel.js?v=0" defer></script>');
  assert.equal(acik, ozel(H.replace(' data-akfab="off" data-ak="off"', ' data-ak="/urunbul/ak"')));
});

test('vekil: açıkken iletir, site adını yazar, numarayı değiştirir, oy da iletilir', async () => {
  const giden = [];
  const BILGE = { fetch: async (r) => { giden.push({ url: r.url, origin: r.headers.get('origin'), govde: await r.json() });
    return new Response(JSON.stringify({ ok: true, kaynak: 'yonlendir', cevap: 'Sipariş durumu için müşteri hizmetlerimiz: +90 553 727 2929 (telefon ve WhatsApp).', urunler: [{ s: 'solucan-gubresi' }] }), { headers: { 'Content-Type': 'application/json' } }); } };
  const env = { SIPARIS: kv({ 'app:urunbul': { aktif: true, ozellik: { bilge: true } }, 'ayar:magaza': { tel: '0505 118 29 29' } }), BILGE };
  const url = new URL('https://www.tohumexpress.com/urunbul/ak');
  const r = await bilgeVekil(new Request(url, { method: 'POST', body: JSON.stringify({ q: 'siparişim nerede', s: 'hasturk' }) }), env, '/urunbul/ak', url);
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.match(d.cevap, /\+90 505 118 29 29/); assert.doesNotMatch(d.cevap, /553/);
  assert.equal(giden[0].url, 'https://hasturk-arama.halilc2007.workers.dev/ak');
  assert.equal(giden[0].govde.s, 'tohumexpress'); assert.equal(giden[0].govde.q, 'siparişim nerede');
  assert.equal(giden[0].origin, 'https://www.hasturkgubre.com.tr');
  const r2 = await bilgeVekil(new Request(url, { method: 'POST', body: '{"q":"x","oy":1}' }), env, '/urunbul/ak/oy', url);
  assert.equal(r2.status, 200); assert.equal(giden[1].url, 'https://hasturk-arama.halilc2007.workers.dev/ak/oy');
  assert.equal((await bilgeVekil(new Request(url, { method: 'GET' }), env, '/urunbul/ak', url)).status, 405);
  assert.equal((await bilgeVekil(new Request(url, { method: 'POST', body: 'x' }), env, '/urunbul/ak', url)).status, 400);
  assert.equal((await bilgeVekil(new Request(url, { method: 'POST', body: '"a'.padEnd(50000, 'a') + '"' }), env, '/urunbul/ak', url)).status, 413);
  assert.equal(await bilgeVekil(new Request(url), env, '/urunbul/baska', url), null);
  // Bilge Bey'e ulaşılamazsa düzgün hata
  const env2 = { ...env, BILGE: { fetch: async () => { throw new Error('ağ'); } } };
  const r3 = await bilgeVekil(new Request(url, { method: 'POST', body: '{"q":"merhaba"}' }), env2, '/urunbul/ak', url);
  assert.equal(r3.status, 502); assert.equal((await r3.json()).why, 'baglanti');
});
