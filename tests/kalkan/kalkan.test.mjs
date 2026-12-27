// Kalkan (src/tohumexpress/kalkan.js): saldırı yoklamaları, IP başına sınırlar, bot muafiyeti, ödeme yollarının dışarıda kalması,
// sayfa kenar önbelleği, Saldırı modu, Durable Object özeti ve panel API'si. Gerçek ağ yok; KV, önbellek ve DO sahtedir.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { kalkanSar, kademe, sondaMi, botTuru, istemciAgi, maskele, onbellekAnahtari, kalkanDOIstek, kalkanApi, uyariHtml, SINIR, _sifirla, _bosaltZorla } from '../../src/tohumexpress/kalkan.js';

const GOOGLE_UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
const KROM = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

function sahteKV(ilk = {}) {
  const M = new Map(Object.entries(ilk)), say = { get: 0, put: 0 };
  return { say, M, async get(k, t) { say.get++; const v = M.get(k); if (v == null) return null; return t === 'json' || (t && t.type === 'json') ? JSON.parse(v) : v; }, async put(k, v) { say.put++; M.set(k, v); }, async delete(k) { M.delete(k); } };
}
function sahteCache() {
  const M = new Map();
  return { M, async match(r) { const x = M.get(r.url); return x ? x.clone() : undefined; }, async put(r, y) { M.set(r.url, new Response(await y.arrayBuffer(), { status: y.status, headers: y.headers })); } };
}
function ctxYap() { const bekle = []; return { bekle, waitUntil: (p) => bekle.push(p), async bitir() { while (bekle.length) await bekle.shift(); } }; }
function istek(yol, { ip = '85.105.12.34', ua = KROM, yontem = 'GET', cerez = '', cf = {} } = {}) {
  const h = { 'cf-connecting-ip': ip, 'user-agent': ua }; if (cerez) h.cookie = cerez;
  const r = new Request('https://tohumexpress.com' + yol, { method: yontem, headers: h, body: yontem === 'GET' || yontem === 'HEAD' ? undefined : '{}' });
  Object.defineProperty(r, 'cf', { value: cf }); return r;
}
const sayfa = (govde = '<html>ok</html>', ek = {}) => new Response(govde, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', ...ek } });

let env, ctx, cache, islenen;
const islem = async (req) => { islenen.push(new URL(req.url).pathname); return sayfa('<html>' + new URL(req.url).pathname + '</html>'); };
const sar = (req, o = {}) => kalkanSar(req, env, ctx, o.islem || islem, { surum: 't1', cache, ...o });
beforeEach(() => { _sifirla(); env = { SIPARIS: sahteKV() }; ctx = ctxYap(); cache = sahteCache(); islenen = []; });

test('saldırı yoklamaları KV okunmadan küçük 404 alır; meşru adresler yoklama sayılmaz', async () => {
  for (const y of ['/wp-login.php', '/wp-admin/', '/xmlrpc.php', '/.env', '/.env.local', '/.git/config', '/phpmyadmin/index.php', '/cgi-bin/luci', '/index.php', '/a/../../etc/passwd', '/vendor/phpunit/x', '/backup.sql', '/config.yml']) {
    const r = await sar(istek(y));
    assert.equal(r.status, 404, y); assert.ok((await r.text()).length < 20, y);
  }
  assert.equal(islenen.length, 0); assert.equal(env.SIPARIS.say.get, 0);
  for (const y of ['/', '/sebze-tohumlari', '/blog/domates-yetistirme', '/.well-known/security.txt', '/sitemap.xml', '/ara', '/g/a/b/image_540.webp', '/odeme/donus/ziraat']) assert.equal(sondaMi(y), false, y);
});

test('normal gezinme sınırlanmaz: tek IP\'den 120 sayfa ve 40 arama', async () => {
  for (let i = 0; i < 120; i++) assert.equal((await sar(istek('/urun-' + i))).status, 200);
  for (let i = 0; i < 40; i++) assert.equal((await sar(istek('/ara?q=domates' + i))).status, 200);
});

test('aramaya 300 isteklik sel: sınırdan sonrası 429, Retry-After ve Türkçe sayfa', async () => {
  let ok = 0, z = 0, son = null;
  for (let i = 0; i < 300; i++) { const r = await sar(istek('/ara?q=x' + i)); if (r.status === 200) ok++; else if (r.status === 429) { z++; son = r; } }
  assert.ok(ok >= SINIR.ara[0] && ok <= SINIR.ara[0] * 2, 'geçen: ' + ok); assert.ok(z > 0);
  assert.ok(+son.headers.get('Retry-After') >= 1); assert.match(await son.text(), /çok fazla istek/);
  // başka IP etkilenmez
  assert.equal((await sar(istek('/ara?q=y', { ip: '88.230.1.2' }))).status, 200);
});

test('API sel yanıtı JSON (hata alanı) döner', async () => {
  let r; for (let i = 0; i < 30; i++) r = await sar(istek('/api/uye/giris', { yontem: 'POST' }));
  assert.equal(r.status, 429); assert.match(r.headers.get('Content-Type'), /json/); assert.match((await r.json()).hata, /saniye/);
});

test('Googlebot kullanıcı aracısı aramada sınırlanmaz; ASN ile doğrulanan hiç sınırlanmaz', async () => {
  for (let i = 0; i < 300; i++) assert.equal((await sar(istek('/ara?q=g' + i, { ua: GOOGLE_UA, ip: '66.249.66.1' }))).status, 200);
  for (let i = 0; i < 2000; i++) assert.equal((await sar(istek('/urun-' + (i % 50), { ua: GOOGLE_UA, ip: '66.249.66.2', cf: { asn: 15169 } }))).status, 200);
  assert.equal(botTuru(istek('/', { ua: GOOGLE_UA, cf: { asn: 15169 } })), 'dogrulanmis');
  assert.equal(botTuru(istek('/', { ua: GOOGLE_UA, cf: { asn: 12345 } })), 'bot');
  assert.equal(botTuru(istek('/', { ua: 'Mozilla/5.0 (compatible; bingbot/2.0)', cf: { asn: 8075 } })), 'dogrulanmis');
  assert.equal(botTuru(istek('/', { ua: KROM, cf: { botManagement: { verifiedBot: true } } })), 'dogrulanmis');
  assert.equal(botTuru(istek('/', { ua: KROM })), null);
});

test('Saldırı modunda doğrulanmış botlar etkilenmez, insanlara sıkı sınır uygulanır', async () => {
  env.SIPARIS.M.set('ayar:guvenlik', JSON.stringify({ saldiri: true }));
  for (let i = 0; i < 1500; i++) assert.equal((await sar(istek('/s' + (i % 10), { ua: GOOGLE_UA, ip: '66.249.66.9', cf: { asn: 15169 } }))).status, 200);
  let ok = 0; for (let i = 0; i < 200; i++) if ((await sar(istek('/s' + i, { ip: '5.5.5.5' }))).status === 200) ok++;
  assert.ok(ok >= SINIR.sayfa[1] && ok < SINIR.sayfa[0], 'geçen: ' + ok);
});

test('ödeme, banka dönüşü, tahsilat, kargo bildirimi ve /api/v1 hiç sınırlanmaz ve önbelleğe alınmaz', async () => {
  const Y = ['/api/odeme/baslat', '/odeme/donus/ziraat', '/odeme/bildirim/paytr', '/odeme/3d/siparis', '/odeme/sonuc', '/tahsil/abc', '/tahsilat/donus/x', '/tahsilat/sonuc', '/api/tahsilat/baslat', '/ode/abc', '/kargonomi/webhook', '/api/v1/orders', '/api/odeme-ayar', '/tedarikci/x'];
  for (const y of Y) assert.equal(kademe('POST', y), null, y);
  for (const y of Y) for (let i = 0; i < 400; i++) { const r = await sar(istek(y, { yontem: i % 2 ? 'POST' : 'GET', ip: '9.9.9.9' })); assert.equal(r.status, 200, y); }
  await ctx.bitir();
  assert.equal(cache.M.size, 0);
  // Saldırı modunda da
  _sifirla(); env.SIPARIS.M.set('ayar:guvenlik', JSON.stringify({ saldiri: true }));
  for (let i = 0; i < 400; i++) assert.equal((await sar(istek('/odeme/donus/ziraat', { yontem: 'POST', ip: '9.9.9.9' }))).status, 200);
});

test('Rate Limiting bağı başarısız derse 429 (veri merkezi genelinde sınır)', async () => {
  env.KALKAN_DAR = { limit: async () => ({ success: false }) };
  const r = await sar(istek('/api/iletisim', { yontem: 'POST' }));
  assert.equal(r.status, 429);
  env.KALKAN_GENIS = { limit: async ({ key }) => { assert.match(key, /^sayfa:/); return { success: true }; } };
  assert.equal((await sar(istek('/'))).status, 200);
});

test('panel oturumu sınırlanmaz ve önbellekten verilmez', async () => {
  const oturumVar = async (req) => /te_oturum=gecerli/.test(req.headers.get('cookie') || '');
  for (let i = 0; i < 500; i++) assert.equal((await sar(istek('/yonetim', { cerez: 'te_oturum=gecerli' }), { oturumVar })).status, 200);
  let z = 0; for (let i = 0; i < 400; i++) if ((await sar(istek('/yonetim', { cerez: 'te_oturum=sahte', ip: '7.7.7.7' }), { oturumVar })).status === 429) z++;
  assert.ok(z > 0, 'sahte çerez muaf olmamalı');
});

test('kenar önbelleği: anonim sayfa ikinci istekte önbellekten; üye, önizleme ve çerezli yanıt önbelleğe girmez', async () => {
  await sar(istek('/sebze-tohumlari?alt=domates')); await ctx.bitir();
  const r = await sar(istek('/sebze-tohumlari?alt=domates'));
  assert.match(r.headers.get('X-Onbellek') || '', /^HIT/); assert.equal(r.headers.get('Cache-Control'), 'public, max-age=0, must-revalidate');
  assert.equal(islenen.filter((x) => x === '/sebze-tohumlari').length, 1);
  // izleme parametresi: aynı kopya verilir
  assert.match((await sar(istek('/sebze-tohumlari?utm_source=x&alt=domates'))).headers.get('X-Onbellek') || '', /^HIT/);
  // üye çerezi, önizleme, sepet/ödeme/hesap ve Set-Cookie
  assert.equal((await sar(istek('/sebze-tohumlari?alt=domates', { cerez: 'te_uye=abc' }))).headers.get('X-Onbellek'), null);
  assert.equal(onbellekAnahtari(istek('/?tema-onizle=1'), new URL('https://tohumexpress.com/?tema-onizle=1'), '/', 't'), null);
  for (const y of ['/sepet', '/odeme', '/giris', '/hesabim', '/yonetim', '/api/kampanya', '/g/x/image_540.webp']) assert.equal(onbellekAnahtari(istek(y), new URL('https://tohumexpress.com' + y), y, 't'), null, y);
  await sar(istek('/cerezli'), { islem: async () => sayfa('x', { 'Set-Cookie': 'a=b' }) }); await ctx.bitir();
  assert.equal([...cache.M.keys()].some((k) => k.includes('/cerezli')), false);
  // yeni yayın (sürüm) eski kopyayı kullanmaz
  assert.equal((await sar(istek('/sebze-tohumlari?alt=domates'), { surum: 't2' })).headers.get('X-Onbellek'), null);
});

test('bayat kopya hemen verilir ve arka planda bir kez yenilenir; 3 dakikadan eski kopya kullanılmaz (Saldırı modunda 1 saat)', async () => {
  await sar(istek('/ana')); await ctx.bitir();
  const k = [...cache.M.keys()][0], eski = cache.M.get(k), h = new Headers(eski.headers);
  h.set('X-Kalkan-T', String(Date.now() - 90e3)); cache.M.set(k, new Response(await eski.clone().text(), { headers: h }));
  islenen = [];
  assert.match((await sar(istek('/ana'))).headers.get('X-Onbellek'), /^HIT 9\ds/); await ctx.bitir();
  assert.equal(islenen.length, 1); // arka plan yenilemesi
  h.set('X-Kalkan-T', String(Date.now() - 600e3)); cache.M.set(k, new Response('eski', { headers: h })); islenen = [];
  assert.equal((await sar(istek('/ana'))).headers.get('X-Onbellek'), null); assert.equal(islenen.length, 1);
  await ctx.bitir();
  _sifirla(); env.SIPARIS.M.set('ayar:guvenlik', JSON.stringify({ saldiri: true }));
  h.set('X-Kalkan-T', String(Date.now() - 1800e3)); cache.M.set(k, new Response('eski', { headers: h }));
  assert.match((await sar(istek('/ana'))).headers.get('X-Onbellek'), /^HIT/);
});

test('IP ağı ve maskeleme: IPv6 /64, son hane gizli', () => {
  assert.equal(istemciAgi(istek('/', { ip: '2a02:ff0:3:4:aaaa::1' })), '2a02:ff0:3:4::/64');
  assert.equal(istemciAgi(istek('/', { ip: '2a02:ff0::1' })), '2a02:ff0:0:0::/64');
  assert.equal(maskele('85.105.12.34'), '85.105.12.x');
  assert.equal(maskele('2a02:ff0:3:4::/64'), '2a02:ff0:3:x::/64');
});

test('sayaçlar dakikada bir DO\'ya gider; özet ve saatte bir uyarı', async () => {
  const depo = new Map(), d = { ctx: { storage: { async list({ prefix }) { return new Map([...depo].filter(([k]) => k.startsWith(prefix))); }, async get(k) { return depo.get(k); }, async put(k, v) { if (typeof k === 'object') for (const [a, b] of Object.entries(k)) depo.set(a, b); else depo.set(k, v); }, async delete(k) { depo.delete(k); } } } };
  const gelen = [];
  env.CANLI = { idFromName: (n) => { assert.equal(n, 'kalkan'); return n; }, get: () => ({ fetch: async (u, o) => { const r = new Request(u, o); gelen.push(1); return (await kalkanDOIstek(d, r, new URL(r.url))) || new Response('yok', { status: 404 }); } }) };
  for (let i = 0; i < 80; i++) await sar(istek('/ara?q=' + i, { cf: { country: 'NL' } }));
  await sar(istek('/wp-login.php', { cf: { country: 'CN' } }));
  await sar(istek('/yok'), { islem: async () => new Response('yok', { status: 404 }) });
  assert.equal(gelen.length, 0); // dakika dolmadan gönderilmez
  _bosaltZorla(); let uyari = null;
  await sar(istek('/'), { uyari: async (e, o) => { uyari = o; } }); await ctx.bitir();
  assert.equal(gelen.length, 1);
  const oz = await (await kalkanDOIstek(d, new Request('https://canli/kalkan/ozet?saat=24'), new URL('https://canli/kalkan/ozet?saat=24'))).json();
  assert.ok(oz.sinir >= 20 && oz.sonda === 1 && oz.n404 === 1 && oz.top >= 83, JSON.stringify(oz));
  assert.deepEqual(oz.ulkeler[0], ['NL', oz.sinir]); assert.equal(oz.y404[0][0], '/yok'); assert.equal(oz.zaman.length, 24);
  assert.ok(oz.ipler[0][0].endsWith('.x'));
  assert.equal(uyari, null); // eşik (1000) aşılmadı
  // eşik aşılınca bir kez uyarı, ikinci kez saat dolmadan yok
  const yolla = async (n) => (await kalkanDOIstek(d, new Request('https://canli/kalkan', { method: 'POST', body: JSON.stringify({ top: n, sinir: n, esik: 100 }) }), new URL('https://canli/kalkan'))).json();
  const a = await yolla(500); assert.equal(a.uyar, true); assert.ok(a.ozet.olay >= 500);
  assert.equal((await yolla(500)).uyar, false);
  assert.match(uyariHtml(a.ozet, 'tohumexpress.com'), /Saldırı modu/);
});

test('panel API: Saldırı modu ve eşik kaydı; yalnız panel/ana yetki', async () => {
  const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
  assert.equal((await kalkanApi(new Request('https://x/api/v1/security/shield'), env, '/security/shield', j, { izinler: [] })).status, 403);
  assert.equal(await kalkanApi(new Request('https://x/'), env, '/baska', j, { panel: true }), null);
  let r = await kalkanApi(new Request('https://x/', { method: 'PUT', body: JSON.stringify({ saldiri: true, esik: 500 }) }), env, '/security/shield', j, { panel: true, ad: 'Panel oturumu' });
  let d = (await r.json()).data; assert.equal(d.ayar.saldiri, true); assert.equal(d.ayar.esik, 500); assert.equal(JSON.parse(env.SIPARIS.M.get('ayar:guvenlik')).saldiri, true);
  assert.ok(d.sinirlar.find((x) => x.k === 'ara'));
  r = await kalkanApi(new Request('https://x/', { method: 'PUT', body: JSON.stringify({ esik: 5 }) }), env, '/security/shield', j, { panel: true }); assert.equal(r.status, 422);
  r = await kalkanApi(new Request('https://x/'), env, '/security/shield', j, { ana: true }); d = (await r.json()).data; assert.equal(d.ayar.saldiri, true);
});

test('KV istek başına okunmaz ya da yazılmaz (ayar 30 sn bellekte)', async () => {
  for (let i = 0; i < 200; i++) await sar(istek('/p' + (i % 5), { ip: '1.2.3.' + (i % 200) }));
  assert.equal(env.SIPARIS.say.put, 0); assert.ok(env.SIPARIS.say.get <= 1, 'okuma: ' + env.SIPARIS.say.get);
});
