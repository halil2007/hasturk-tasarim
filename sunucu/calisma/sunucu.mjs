// Tohum Express: Cloudflare Worker kodunu Node.js üzerinde çalıştıran sunucu.
// Worker kodu değişmez; KV → SQLite, Durable Object → yerel lider süreç, cron → /__zamanla ile tetiklenir.
import './kuresel.mjs';
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { YerelKV } from './kv.mjs';
import { YerelDONamespace, doKapat } from './do.mjs';
import { veriDizini } from './depo.mjs';

// ---- .env (KEY=değer satırları; tırnak isteğe bağlı) ----
function envOku(yol) {
  if (!existsSync(yol)) return;
  for (const s of readFileSync(yol, 'utf8').split(/\r?\n/)) {
    const m = s.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if (!m) continue;
    let v = m[2]; if (/^(["']).*\1$/.test(v)) v = v.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
}
const KOK = new URL('.', import.meta.url).pathname;
envOku(process.env.ENV_DOSYA || join(KOK, '.env'));

const worker = await import(process.env.WORKER_DOSYA || './worker.bundle.mjs');
const isleyici = worker.default;

// Worker'ın gördüğü env: gizli anahtarlar .env'den, KV ve DO yerel.
const GIZLILER = ['PANEL_SIFRE', 'API_ANAHTARI', 'TURNSTILE_SITEKEY', 'TURNSTILE_SECRET', 'KARGONOMI_TOKEN', 'GORSEL_YUKLE'];
const env = {};
for (const k of GIZLILER) if (process.env[k]) env[k] = process.env[k];
for (const [k, v] of Object.entries(process.env)) if (k.startsWith('TE_')) env[k.slice(3)] = v; // ek değişkenler: TE_X=… → env.X
env.SIPARIS = new YerelKV('SIPARIS');
if (worker.Canli) env.CANLI = new YerelDONamespace('CANLI', worker.Canli, env);
if (worker.Gorsel) env.GORSEL = new YerelDONamespace('GORSEL', worker.Gorsel, env);
// Bilge Bey: bağ yoksa kod hasturk-arama adresine doğrudan fetch eder (bilge.js > UZAK). BILGE_URL yalnız adres değişirse.
if (process.env.BILGE_URL) {
  const hedef = new URL(process.env.BILGE_URL);
  env.BILGE = { fetch: (g, i) => { const r = new Request(g, i), u = new URL(r.url); u.protocol = hedef.protocol; u.host = hedef.host; return fetch(new Request(u, r)); } };
}

// ---- ctx.waitUntil: arka plan işleri; kapanışta beklenir ----
const bekleyen = new Set();
function ctxYap() {
  return {
    waitUntil(p) { const s = Promise.resolve(p).catch((e) => console.error('waitUntil:', e?.stack || e)).finally(() => bekleyen.delete(s)); bekleyen.add(s); },
    passThroughOnException() {},
  };
}

// ---- Gelen isteğin istemci IP'si: yalnız güvenilen vekil (Plesk/nginx, Passenger) başlıklarına bakılır ----
const GUVENILEN = (process.env.GUVENILEN_VEKIL || '127.0.0.1,::1,::ffff:127.0.0.1').split(',').map((s) => s.trim()).filter(Boolean);
// Vekil (nginx/Passenger) istemci adresini X-Forwarded-For'un SONUNA ekler; baştaki değerleri istemci uydurabilir.
// IP_BASLIK ile başka bir başlık seçilebilir (ör. x-real-ip, vekil bunu her istekte kendisi yazıyorsa).
const IP_BASLIK = (process.env.IP_BASLIK || 'x-forwarded-for').toLowerCase();
function istemciIp(req) {
  const uzak = req.socket.remoteAddress || '';
  const vekilden = GUVENILEN.includes(uzak) || uzak.startsWith('unix') || !uzak;
  if (vekilden) {
    const x = String(req.headers[IP_BASLIK] || '').split(',').pop().trim();
    if (x) return x.replace(/^::ffff:/, '');
  }
  return uzak.replace(/^::ffff:/, '');
}

const CRON_ANAHTAR = process.env.CRON_ANAHTAR || '';
const GOVDESIZ = new Set(['GET', 'HEAD']);

async function istekIsle(req, res) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() || (process.env.HTTPS_VARSAY === '0' ? 'http' : 'https');
  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost';
  const url = new URL(req.url, proto + '://' + host);

  // Zamanlanmış işler: hosting cron'u → curl -H "x-cron: <anahtar>" https://site/__zamanla?c=12+*+*+*+*
  if (url.pathname === '/__zamanla') {
    const verilen = req.headers['x-cron'] || url.searchParams.get('k') || ''; // Plesk "URL çağır" görevi başlık gönderemez: ?k= de kabul edilir
    if (!CRON_ANAHTAR || CRON_ANAHTAR.length < 32 || verilen !== CRON_ANAHTAR) { res.writeHead(404); return res.end(); }
    const cron = url.searchParams.get('c') || '12 * * * *', ctx = ctxYap();
    try { await isleyici.scheduled({ cron, scheduledTime: Date.now(), type: 'scheduled' }, env, ctx); await Promise.allSettled([...bekleyen]); res.writeHead(200, { 'content-type': 'text/plain' }); res.end('tamam ' + cron); }
    catch (e) { console.error('zamanla:', e?.stack || e); res.writeHead(500); res.end('hata'); }
    return;
  }

  const basliklar = new Headers();
  for (let i = 0; i < req.rawHeaders.length; i += 2) {
    const k = req.rawHeaders[i].toLowerCase();
    if (k.startsWith(':') || k === 'cf-connecting-ip' || k === 'x-cron') continue; // dışarıdan gelen sahte IP başlığı atılır
    basliklar.append(k, req.rawHeaders[i + 1]);
  }
  const ip = istemciIp(req);
  basliklar.set('cf-connecting-ip', ip);
  if (!basliklar.has('cf-ipcountry')) basliklar.set('cf-ipcountry', process.env.VARSAYILAN_ULKE || 'TR');

  const ac = new AbortController();
  res.on('close', () => { if (!res.writableFinished) ac.abort(); });
  const istek = new Request(url, {
    method: req.method, headers: basliklar, signal: ac.signal,
    body: GOVDESIZ.has(req.method) ? undefined : req, duplex: 'half',
  });
  Object.defineProperty(istek, 'cf', { value: { country: basliklar.get('cf-ipcountry'), city: req.headers['x-ulke-sehir'] || undefined, colo: 'IST' }, enumerable: false });

  let yanit;
  try { yanit = await isleyici.fetch(istek, env, ctxYap()); }
  catch (e) { console.error('fetch:', url.pathname, e?.stack || e); res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('Sunucu hatası'); }
  if (!(yanit instanceof Response)) { res.writeHead(500); return res.end(); }

  const cikis = {};
  for (const [k, v] of yanit.headers) { if (k === 'set-cookie') continue; cikis[k] = v; }
  const cerez = yanit.headers.getSetCookie(); if (cerez.length) cikis['set-cookie'] = cerez;
  res.writeHead(yanit.status, yanit.statusText || undefined, cikis);
  if (!yanit.body || req.method === 'HEAD' || yanit.status === 204 || yanit.status === 304) return res.end();
  const okuyucu = yanit.body.getReader();
  try {
    for (;;) {
      const { done, value } = await okuyucu.read(); if (done) break;
      if (!res.write(value)) await new Promise((r) => res.once('drain', r));
    }
  } catch (e) { if (!ac.signal.aborted) console.error('akış:', e?.message); }
  res.end();
}

// Node fetch() gövdeyi açılmış verir ama content-encoding başlığını bırakır; worker bu yanıtı aynen döndürürse
// tarayıcı bozuk görür. Bu yüzden sıkıştırma başlıkları dış fetch yanıtından atılır (Workers'taki davranışla aynı sonuç).
const asilFetch = globalThis.fetch;
globalThis.fetch = async (...a) => {
  const y = await asilFetch(...a);
  if (!y.headers.get('content-encoding')) return y;
  const h = new Headers(y.headers); h.delete('content-encoding'); h.delete('content-length');
  const n = new Response(y.body, { status: y.status, statusText: y.statusText, headers: h });
  Object.defineProperty(n, 'url', { value: y.url }); Object.defineProperty(n, 'redirected', { value: y.redirected });
  return n;
};

const sunucu = http.createServer((req, res) => { istekIsle(req, res).catch((e) => { console.error(e); try { res.writeHead(500); res.end(); } catch (x) {} }); });
sunucu.keepAliveTimeout = 65000; sunucu.headersTimeout = 66000; sunucu.requestTimeout = 120000;

// Süresi dolan KV kayıtlarını saatte bir temizle
setInterval(() => { try { env.SIPARIS.temizle(); } catch (e) {} }, 3600 * 1000).unref();

// Passenger kendi portunu/soketini PORT ile verir; yoksa 3000.
const PORT = process.env.PORT || 3000;
sunucu.listen(/^\d+$/.test(String(PORT)) ? +PORT : PORT, () => console.log('Tohum Express hazır:', PORT, 'veri:', veriDizini()));

async function kapan() {
  sunucu.close();
  await Promise.race([Promise.allSettled([...bekleyen]), new Promise((r) => setTimeout(r, 10000))]);
  doKapat(); process.exit(0);
}
process.on('SIGTERM', kapan); process.on('SIGINT', kapan);
process.on('unhandledRejection', (e) => console.error('unhandledRejection:', e?.stack || e));
