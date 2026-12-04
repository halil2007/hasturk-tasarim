// Kiralama ve teklif uygulaması: /api/talep (form ayarı, kayıt, bal küpü, hız sınırı, köken, kapalı uygulama), ayarlar, panel, tema → uygulama.
// node --import ./tests/odeme/cf-yukle.mjs --test tests/talep/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { talepKaydet, talepTemizle, talepPanel, talepFormAyar, ayniKoken, KVAR, KIRALAMA_JS } from '../../src/tohumexpress/kiralama-talep.js';
import { havuzApi } from '../../src/tohumexpress/tema-havuz.js';

const kv = () => { const M = new Map(); return { M, get: async (k, t) => { const v = M.get(k); if (v == null) return null; const tt = typeof t === 'string' ? t : t && t.type; return tt === 'json' ? JSON.parse(v) : v; }, put: async (k, v) => { M.set(k, String(v)); }, delete: async (k) => { M.delete(k); }, list: async ({ prefix = '', limit = 1000 } = {}) => ({ keys: [...M.keys()].filter((k) => k.startsWith(prefix)).sort().slice(0, limit).map((name) => ({ name })), list_complete: true }) }; };
const ortam = (app) => { const SIPARIS = kv(); if (app) SIPARIS.M.set('app:kiralama', JSON.stringify(app)); return { SIPARIS }; };
const j = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json' } });
const URL0 = 'https://ornek.test/api/talep';
const istek = (govde, bas = {}, yontem = 'POST') => new Request(URL0, { method: yontem, headers: { 'content-type': 'application/json', origin: 'https://ornek.test', 'cf-connecting-ip': '203.0.113.7', ...bas }, body: yontem === 'POST' ? JSON.stringify(govde) : undefined });
const MAK = { 'optimum-8': { ad: 'Optimum 8 Akülü Makaslı Platform', kat: 'Akülü Makaslı Platform' } };
const opt = { makineBul: async (s) => MAK[s] || null, grupBul: (s) => (s === 'akulu-makasli-platform' ? 'Akülü Makaslı Platform' : null) };
const yarin = new Date(Date.now() + 3 * 3600e3 + 86400e3).toISOString().slice(0, 10);
const gecerli = { ad: 'Ayşe Yılmaz', firma: 'Örnek İnşaat', tel: '0532 000 00 00', eposta: 'ayse@ornek.test', makine: 'm:optimum-8', sure: 'haftalik', baslangic: yarin, il: 'İstanbul', ilce: 'Başakşehir', operator: 'operatorsuz', not: '<b>3. kat</b> cephe', kvkk: true, web: '', sayfa: '/teklif-al' };
const ACIK = { aktif: true, kurulu: '2026-12-01T00:00:00Z' };

test('uygulama kapalıyken /api/talep 404, form ayarı aktif:false', async () => {
  const env = ortam(null);
  const r = await talepKaydet(istek(gecerli), env, j, null, opt); assert.equal(r.status, 404);
  assert.deepEqual(await talepFormAyar(env), { aktif: false });
  const env2 = ortam({ aktif: false, kurulu: null, kaldirildi: true });
  assert.equal((await talepKaydet(istek(gecerli), env2, j, null, opt)).status, 404);
  assert.equal(env.SIPARIS.M.size, 0);
});

test('geçerli talep kaydedilir, dizine eklenir; ad sunucudan, metin temizlenir', async () => {
  const env = ortam(ACIK);
  const r = await talepKaydet(istek(gecerli), env, j, null, opt); const d = await r.json();
  assert.equal(r.status, 200); assert.equal(d.ok, true); assert.match(d.no, /^T-\d{6}-[0-9A-F]{6}$/);
  const anah = [...env.SIPARIS.M.keys()], k = anah.find((x) => x.startsWith('talep:'));
  assert.ok(k); assert.ok(anah.some((x) => x.startsWith('talep-i:'))); assert.ok(anah.some((x) => x.startsWith('talep-ip:')));
  const x = JSON.parse(env.SIPARIS.M.get(k));
  assert.equal(x.makine_ad, MAK['optimum-8'].ad); assert.equal(x.durum, 'yeni'); assert.equal(x.sure, 'haftalik'); assert.ok(!/[<>]/.test(x.not)); assert.equal(x.no, d.no);
  // istemcinin gönderdiği ürün adı kullanılmaz; bilinmeyen ürün reddedilir
  const r2 = await talepKaydet(istek({ ...gecerli, makine: 'm:yok-boyle' }), env, j, null, opt); assert.equal(r2.status, 422);
  // grup seçimi
  const r3 = await talepKaydet(istek({ ...gecerli, makine: 'k:akulu-makasli-platform' }), env, j, null, opt); assert.equal(r3.status, 200);
});

test('bal küpü doluysa başarılı görünür ama kaydedilmez', async () => {
  const env = ortam(ACIK);
  const r = await talepKaydet(istek({ ...gecerli, web: 'http://spam.test' }), env, j, null, opt);
  assert.equal(r.status, 200); assert.equal((await r.json()).ok, true);
  assert.ok(![...env.SIPARIS.M.keys()].some((x) => x.startsWith('talep')));
});

test('başka köken 403, JSON olmayan gövde 415, yöntem 405', async () => {
  const env = ortam(ACIK);
  assert.equal((await talepKaydet(istek(gecerli, { origin: 'https://kotu.test' }), env, j, null, opt)).status, 403);
  assert.equal((await talepKaydet(istek(gecerli, { 'sec-fetch-site': 'cross-site' }), env, j, null, opt)).status, 403);
  assert.equal((await talepKaydet(istek(gecerli, { 'content-type': 'text/plain' }), env, j, null, opt)).status, 415);
  assert.equal((await talepKaydet(new Request(URL0, { method: 'PUT' }), env, j, null, opt)).status, 405);
  assert.equal(ayniKoken(new Request(URL0, { headers: { origin: 'https://ornek.test' } })), true);
});

test('hız sınırı: aynı IP ağından saatte 5 talep, 6. talep 429', async () => {
  const env = ortam(ACIK);
  for (let i = 0; i < 5; i++) assert.equal((await talepKaydet(istek(gecerli), env, j, null, opt)).status, 200);
  const r = await talepKaydet(istek(gecerli), env, j, null, opt); assert.equal(r.status, 429);
  assert.equal([...env.SIPARIS.M.keys()].filter((x) => x.startsWith('talep:')).length, 5);
});

test('doğrulama: telefon, süre, il, KVKK, tarih', async () => {
  const bak = (v) => talepTemizle({ ...gecerli, ...v }, { makine: MAK['optimum-8'] }, KVAR).hata;
  assert.ok(bak({ tel: '123' })); assert.ok(bak({ sure: 'yillik' })); assert.ok(bak({ il: '' })); assert.ok(bak({ kvkk: 'true' })); assert.ok(bak({ baslangic: '2001-01-01' })); assert.ok(bak({ eposta: 'yanlis' }));
  assert.equal(bak({}), undefined);
});

test('ayarlar: gizli alan atılır, zorunlu alan istenir, kapalı süre seçilemez', async () => {
  const A = { ...KVAR, sureler: { gunluk: true, haftalik: false, aylik: false, proje: false }, alanlar: { ...KVAR.alanlar, firma: 'zorunlu', not: 'gizli', il: 'gizli' } };
  const t = (v) => talepTemizle({ ...gecerli, ...v }, { makine: MAK['optimum-8'] }, A);
  assert.ok(t({}).hata); // haftalık kapalı
  assert.ok(t({ sure: 'gunluk', firma: '' }).hata); // firma zorunlu
  const r = t({ sure: 'gunluk', il: '' }); assert.equal(r.hata, undefined); assert.equal(r.m.not, ''); assert.equal(r.m.il, '');
  const hic = { ...KVAR, sureler: { gunluk: false, haftalik: false, aylik: false, proje: false } };
  assert.equal(talepTemizle({ ...gecerli, sure: '' }, { makine: MAK['optimum-8'] }, hic).hata, undefined); // süre sorulmuyor
});

test('panel: ayar kaydı doğrular; liste, durum, not ve silme yetkisi', async () => {
  const env = ortam(ACIK);
  const pr = (p, m = 'GET', b) => new Request('https://ornek.test/api/v1' + p, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
  let r = await talepPanel(pr('/apps/rental', 'PUT', { bildirim_eposta: 'yanlis' }), env, '/apps/rental', j); assert.equal(r.status, 422);
  r = await talepPanel(pr('/apps/rental', 'PUT', { sureler: { proje: false }, alanlar: { firma: 'zorunlu', not: 'olmaz' }, whatsapp: '0532 111 22 33', dugme: '<i>Fiyat sor</i>' }), env, '/apps/rental', j);
  const A = (await r.json()).data.ayar; assert.equal(A.sureler.proje, false); assert.equal(A.sureler.gunluk, true); assert.equal(A.alanlar.firma, 'zorunlu'); assert.equal(A.alanlar.not, 'istege'); assert.ok(!/[<>]/.test(A.dugme));
  const fa = await talepFormAyar(env); assert.equal(fa.aktif, true); assert.equal(fa.whatsapp, '905321112233'); assert.ok(!('bildirim_eposta' in fa)); assert.ok(!fa.sureler.some((x) => x[0] === 'proje'));
  await talepKaydet(istek({ ...gecerli, sure: 'gunluk' }), env, j, null, opt);
  const L = (await (await talepPanel(pr('/rental-requests'), env, '/rental-requests', j)).json()).data; assert.equal(L.talepler.length, 1); assert.equal(L.sayilar.yeni, 1); assert.equal(L.aktif, true);
  const id = L.talepler[0].id, yol = '/rental-requests/' + id;
  assert.equal((await talepPanel(pr(yol, 'PATCH', { durum: 'uydurma' }), env, yol, j)).status, 422);
  const x = (await (await talepPanel(pr(yol, 'PATCH', { durum: 'kaybedildi', panel_not: '<script>x</script> fiyat yüksek bulundu' }), env, yol, j, { kim: 'Personel' })).json()).data;
  assert.equal(x.durum, 'kaybedildi'); assert.equal(x.durum_ad, 'Kaybedildi'); assert.ok(!/<script/i.test(x.panel_not)); assert.equal(x.gecmis.length, 2);
  assert.equal((await talepPanel(pr(yol, 'DELETE'), env, yol, j, { ana: false })).status, 403);
  assert.equal((await talepPanel(pr(yol, 'DELETE'), env, yol, j, { ana: true })).status, 200);
  assert.equal([...env.SIPARIS.M.keys()].filter((k) => k.startsWith('talep:') || k.startsWith('talep-i:')).length, 0);
  assert.equal(await talepPanel(pr('/orders'), env, '/orders', j), null);
});

test('uygulama kapatılınca kayıtlar silinmez; liste aktif:false döner', async () => {
  const env = ortam(ACIK);
  await talepKaydet(istek(gecerli), env, j, null, opt);
  env.SIPARIS.M.set('app:kiralama', JSON.stringify({ ...ACIK, aktif: false }));
  const pr = new Request('https://ornek.test/api/v1/rental-requests');
  const d = (await (await talepPanel(pr, env, '/rental-requests', j)).json()).data;
  assert.equal(d.aktif, false); assert.equal(d.talepler.length, 1);
  assert.equal((await talepKaydet(istek(gecerli, { 'cf-connecting-ip': '198.51.100.9' }), env, j, null, opt)).status, 404);
});

test('platform teması etkinleşince Kiralama ve teklif uygulaması açılır', async () => {
  const env = ortam(null), F = { '/~platform/tohumexpress-ana-sayfa.html': ['text/html', 0, ''] };
  const r = await havuzApi(new Request('https://ornek.test/api/v1/themes/activate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: 'platform' }) }), env, '/themes/activate', j, { F });
  const d = (await r.json()).data; assert.equal(d.aktif, 'platform'); assert.ok(d.acilan.some((x) => x.key === 'kiralama'));
  const app = JSON.parse(env.SIPARIS.M.get('app:kiralama')); assert.equal(app.aktif, true); assert.ok(app.kurulu);
  assert.equal(env.SIPARIS.M.get('site-tema'), 'platform');
});

test('mağaza betiği: sözdizimi geçerli ve kaçışlama kullanıyor', () => {
  assert.doesNotThrow(() => new Function(KIRALAMA_JS));
  assert.match(KIRALAMA_JS, /es\(r\.no\)/); assert.match(KIRALAMA_JS, /\/api\/talep/);
});

test('panel: talep için istenen tutarda ödeme linki; POS kapalıysa 409, kapatma ve durum', async () => {
  const env = { ...ortam(ACIK), API_ANAHTARI: 'test-anahtari-0123456789' };
  const pr = (p, m = 'GET', b) => new Request('https://ornek.test/api/v1' + p, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
  await talepKaydet(istek(gecerli), env, j, null, opt);
  const id = (await (await talepPanel(pr('/rental-requests'), env, '/rental-requests', j)).json()).data.talepler[0].id, yol = '/rental-requests/' + id;
  // kartla ödeme kapalı: link oluşmaz
  let r = await talepPanel(pr(yol + '/payments', 'POST', { tutar: '12.500' }), env, yol + '/payments', j); assert.equal(r.status, 409);
  assert.equal((await (await talepPanel(pr(yol), env, yol, j)).json()).data.kart, false);
  env.SIPARIS.M.set('ayar:pos', JSON.stringify({ aktif: true, mbr: '5', isyeri: '1', kullanici: 'k', sifre: 's', anahtar: 'a' }));
  r = await talepPanel(pr(yol + '/payments', 'POST', { tutar: 'abc' }), env, yol + '/payments', j); assert.equal(r.status, 422);
  r = await talepPanel(pr(yol + '/payments', 'POST', { tutar: '12.500', aciklama: 'Kapora <b>' }), env, yol + '/payments', j, { kim: 'Personel' });
  assert.equal(r.status, 201); let x = (await r.json()).data;
  assert.equal(x.odemeler.length, 1); const o = x.odemeler[0];
  assert.equal(o.tutar, 12500); assert.equal(o.durum, 'bekliyor'); assert.match(o.url, /^https:\/\/ornek\.test\/tahsil\/\d+\/[a-f0-9]{24}$/); assert.ok(!/[<>]/.test(o.aciklama));
  const th = JSON.parse(env.SIPARIS.M.get('tahsilat:' + o.id)); assert.equal(th.ref, 'kiralama-' + id); assert.equal(th.tutar, 12500); assert.equal(th.tel, gecerli.tel);
  // ikinci link (kalan tutar) ayrı kayıt
  x = (await (await talepPanel(pr(yol + '/payments', 'POST', { tutar: 2000.5 }), env, yol + '/payments', j)).json()).data; assert.equal(x.odemeler.length, 2);
  // başka talebin tahsilat no'su kapatılamaz; kendi linki kapatılır, ikinci kez kapatılamaz
  assert.equal((await talepPanel(pr(yol + '/payments/9999999/cancel', 'POST', {}), env, yol + '/payments/9999999/cancel', j)).status, 404);
  const ky = yol + '/payments/' + o.id + '/cancel';
  x = (await (await talepPanel(pr(ky, 'POST', {}), env, ky, j)).json()).data; assert.equal(x.odemeler[0].durum, 'iptal');
  assert.equal((await talepPanel(pr(ky, 'POST', {}), env, ky, j)).status, 409);
  // ödenen kayıt "Ödendi" görünür; tutar ya da ref uyuşmazsa durum verilmez
  const k2 = 'tahsilat:' + x.odemeler[1].id, t2 = JSON.parse(env.SIPARIS.M.get(k2)); env.SIPARIS.M.set(k2, JSON.stringify({ ...t2, durum: 'odendi' }));
  x = (await (await talepPanel(pr(yol), env, yol, j)).json()).data; assert.equal(x.odemeler[1].durum, 'odendi');
  env.SIPARIS.M.set(k2, JSON.stringify({ ...t2, durum: 'odendi', ref: 'baska' }));
  x = (await (await talepPanel(pr(yol), env, yol, j)).json()).data; assert.equal(x.odemeler[1].durum, 'bilinmiyor');
  assert.ok(x.gecmis.some((g) => /Ödeme linki oluşturuldu/.test(g.m)));
});
