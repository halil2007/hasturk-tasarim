// node --import ./tests/odeme/cf-yukle.mjs --test tests/tedarik/ozet.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { serinovaTakip, eslesecek, RAPOR as SR } from '../../src/tohumexpress/serinova-takip.js';
import { tedarikOzet, SON } from '../../src/tohumexpress/tedarik-ozet.js';
import { SABLON } from '../../src/tohumexpress/eposta.js';

const kv = (ilk = {}) => { const m = new Map(Object.entries(ilk).map(([k, v]) => [k, JSON.stringify(v)])); return { m, get: async (k, o) => (m.has(k) ? (o && (o.type === 'json' || o === 'json') ? JSON.parse(m.get(k)) : m.get(k)) : null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); } }; };
const sayfa = (id, sku, stok) => `<script>pageParams = {product: {id: "${id}",sku: "${sku}",parentId: "0",fullName: "Ürün ${id}",salePrice: 99.9,tax: 20}};</script><select data-stockamount='${stok}'></select>`;

test('eşitlenecek stoklar: tükenen 0, gelen açılır, okunamayan sayfaya dokunulmaz', () => {
  const biz = { A: { a: 'sa|1', ad: 'A', stok: 5 }, B: { a: 'sb', ad: 'B', stok: 0 }, C: { a: 'sc', ad: 'C', stok: 4 }, D: { a: 'sd', ad: 'D', stok: 3 }, E: { a: 'se', ad: 'E', stok: 7 } };
  const simdi = { A: { stok: 0, u: '/urun/a' }, B: { stok: 12, u: '/urun/b' }, C: { stok: 9, u: '/urun/hata' }, E: { stok: 7, u: '/urun/e' } };
  const r = eslesecek(simdi, biz, ['/urun/hata'], true);
  assert.deepEqual(r.S.map((x) => [x[0], x[1]]), [['sa|1', 0], ['sb', 12]], 'C okunamadı, D hata varken kaybolan: dokunulmaz');
  assert.deepEqual(eslesecek(simdi, biz, [], true).S.map((x) => x[0]).sort(), ['sa|1', 'sb', 'sc', 'sd'], 'hata yokken kaldırılan D kapanır');
  assert.equal(eslesecek(simdi, biz, [], false).S.some((x) => x[0] === 'sd'), false, 'güvensiz turda kaldırılan kapanmaz');
  const cok = {}; for (let i = 0; i < 30; i++) cok['K' + i] = { a: 'k' + i, ad: 'K', stok: 5 };
  assert.equal(eslesecek({}, cok, [], true).fazla, true, 'yarısından fazlası birden kapanırsa uygulanmaz');
});

test('Serinova turu bitince stok bizde eşitlenir (ilk turda değil), fiyat Serinova × 1,25', async () => {
  let stokA = 9, stokB = 0; const S = 'https://www.serinovashop.com';
  const f = async (u) => { const y = u.replace(S, ''); const sf = { '/xml/sitemap_product_1.xml': `<loc>${S}/urun/a</loc><loc>${S}/urun/b</loc>`, '/urun/a': sayfa('1', 'A', stokA), '/urun/b': sayfa('2', 'B', stokB) };
    return { ok: !!sf[y], status: sf[y] ? 200 : 404, text: async () => sf[y] }; };
  const K = { 'serinova-a': { marka: 'Serinova', ad: 'A', sku: 'A', stok: 9, fiyat: 150, yeni: true }, 'serinova-b': { marka: 'Serinova', ad: 'B', sku: 'B', stok: 0, fiyat: 80, yeni: true } };
  const env = { SIPARIS: kv({ katalog: K }) }, BASE = { urun: {}, vary: {}, kimlik: {} }, mail = [], o = { fetch: f, bekle: 0, BASE, bildir: async (r) => mail.push(r), ayar: {} };
  await serinovaTakip(env, o);
  assert.equal(JSON.parse(env.SIPARIS.m.get(SR)).uygulanan.otomatik, false, 'ilk tur uygulanmaz');
  stokA = 0; stokB = 25;
  await serinovaTakip(env, { ...o, zorla: true, simdi: Date.now() + 864e5 });
  const k = JSON.parse(env.SIPARIS.m.get('katalog')), r = JSON.parse(env.SIPARIS.m.get(SR));
  assert.equal(k['serinova-a'].stok, 0); assert.equal(k['serinova-b'].stok, 25); assert.equal(k['serinova-a'].fiyat, 124.88, '99,90 × 1,25 = 124,875 → 124,88');
  assert.equal(r.uygulanan.stok.length, 2); assert.equal(r.celiski.length, 0); assert.equal(mail.length, 2);
  stokA = 5; await serinovaTakip(env, { ...o, zorla: true, simdi: Date.now() + 2 * 864e5, ayar: { serinova_otomatik: false } });
  assert.equal(JSON.parse(env.SIPARIS.m.get('katalog'))['serinova-a'].stok, 0, 'otomatik kapalıyken değişmez');
});

test('günlük özet: saatinde bir kez, yeni tarama ayrımı, fideler ilk bölüm', async () => {
  const f = { tarih: '2026-12-18T05:00:00Z', okunan: 61, pm: [{ sku: 'PF-0001', ad: 'Domates fidesi', d: '12 → 14 TL' }], elle: [{ sku: 'HF-0002', ad: 'Biber', d: 'Perlit Market\'te tükendi' }], degisen: [], yeni: [] };
  const s = { tarih: '2026-12-18T04:00:00Z', guvenli: true, esik: 10, kapanan: [{ sku: 'S1', ad: 'Küre 1 No', d: 'Tükendi' }], acilan: [], degisen: [], yeni: [], celiski: [], esikAlti: [], hata: [], uygulanan: { otomatik: true, stok: [{ sku: 'S1', ad: 'Küre 1 No', d: 'Stok 4 → 0' }], onay: [] } };
  const I = { son: { td: { ad: 'Tarım Dünyası', eksik: [{ sku: 'PF-0061', ad: 'Roka', fiyat: 453 }] } }, kayit: [{ t: Date.UTC(2026, 11, 18, 4), store: 'hg', magaza: 'HasTürk', ad: 'Biber', sku: 'HF-0002', d: 'stok 5 → 0 (Perlit Market\'te tükendi)' }] };
  const env = { SIPARIS: kv({ 'fide-esitle:rapor': f, 'serinova-takip:rapor': s, 'fide-ikas:durum': I }) }, giden = [], bildir = async (v) => giden.push(v);
  const saat = (h, gun = 18) => Date.UTC(2026, 11, gun, h - 3, 30);
  assert.equal(await tedarikOzet(env, { simdi: saat(8), bildir }), null, 'saatinden önce gönderilmez');
  await tedarikOzet(env, { simdi: saat(9), bildir }); assert.equal(giden.length, 1);
  assert.equal(await tedarikOzet(env, { simdi: saat(15), bildir }), null, 'günde bir kez');
  assert.equal(giden[0].fide.yeni, true); assert.equal(giden[0].bitkim, null);
  const h = SABLON.tedarik_ozet(giden[0]).html;
  assert.ok(h.indexOf('>Fideler (Perlit Market') > 0 && h.indexOf('>Fideler (Perlit Market') < h.indexOf('>Saksılar (Serinova)<'), 'fide bölümü önce');
  assert.match(h, /Perlit Market'te değişen fideler/); assert.match(h, /PF-0001/); assert.doesNotMatch(h, /otomatik değiştirilmez/); assert.match(h, /Stok 4 → 0/);
  assert.match(h, /HasTürk ve Tarım Dünyası&#39;nda otomatik yapılanlar|HasTürk ve Tarım Dünyası'nda otomatik yapılanlar/); assert.match(h, /HasTürk: Biber/); assert.match(h, /Tarım Dünyası: yok · 453 TL/);
  await tedarikOzet(env, { simdi: saat(9, 19), bildir }); assert.equal(giden.length, 2, 'değişiklik/tarama olmasa da ertesi gün gider');
  assert.equal(giden[1].fide.yeni, false); assert.match(SABLON.tedarik_ozet(giden[1]).html, /yeni tarama tamamlanmadı/);
  assert.equal(await tedarikOzet(env, { simdi: saat(10, 20), bildir, ayar: { tedarik_ozet: false } }), null, 'kapalıyken gitmez');
  assert.ok(JSON.parse(env.SIPARIS.m.get(SON)).gun === '2026-12-19');
  assert.equal(await tedarikOzet({ SIPARIS: kv({}) }, { simdi: saat(10), bildir }), null, 'takip edilen tedarikçi yoksa gitmez');
});

test('eksik turda okunan sayfalar uygulanır, okunamayan ürüne dokunulmaz', async () => {
  const S = 'https://www.serinovashop.com'; let acik = true, stokA = 9, stokB = 3;
  const f = async (u) => { const y = u.replace(S, ''); const sf = { '/xml/sitemap_product_1.xml': `<loc>${S}/urun/a</loc><loc>${S}/urun/b</loc>`, '/urun/a': sayfa('1', 'A', stokA), '/urun/b': acik ? sayfa('2', 'B', stokB) : null };
    return { ok: !!sf[y], status: sf[y] ? 200 : 504, text: async () => sf[y] }; };
  const K = { 'serinova-a': { marka: 'Serinova', ad: 'A', sku: 'A', stok: 9, yeni: true }, 'serinova-b': { marka: 'Serinova', ad: 'B', sku: 'B', stok: 3, yeni: true } };
  const env = { SIPARIS: kv({ katalog: K }) }, o = { fetch: f, bekle: 0, BASE: { urun: {}, vary: {}, kimlik: {} }, bildir: async () => 0, ayar: {} };
  await serinovaTakip(env, o); acik = false; stokA = 0; stokB = 0;
  await serinovaTakip(env, { ...o, zorla: true, simdi: Date.now() + 864e5 });
  const k = JSON.parse(env.SIPARIS.m.get('katalog')), r = JSON.parse(env.SIPARIS.m.get(SR));
  assert.equal(r.hata.length, 1); assert.equal(k['serinova-a'].stok, 0, 'okunan uygulandı'); assert.equal(k['serinova-b'].stok, 3, 'okunamayan korunur');
});
