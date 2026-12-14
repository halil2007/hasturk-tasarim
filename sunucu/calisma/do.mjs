// Durable Object karşılığı (env.CANLI, env.GORSEL).
// Cloudflare'de her nesne tek kopya ve tek iş parçacıklıdır. Paylaşımlı hostingde birden çok Node süreci çalışabilir;
// bu yüzden nesneler yalnız "lider" süreçte yaşar, diğer süreçler isteklerini yerel bir Unix soketi üzerinden lidere iletir.
// Lider kapanırsa ilk iletemeyen süreç liderliği devralır. Nesne verisi SQLite'ta durduğu için devirde veri kaybolmaz
// (bellekteki, henüz yazılmamış birkaç saniyelik sayaç dışında).
import http from 'node:http';
import { existsSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { serialize, deserialize } from 'node:v8';
import { anaVt, vt, veriDizini, islem } from './depo.mjs';

const SINIFLAR = new Map(); // ns → { sinif, env }
const NESNELER = new Map(); // ns:ad → örnek
let lider = null; // http.Server (bu süreç liderse)
let liderSoz = null;

const soketYolu = () => process.env.DO_SOKET || join(veriDizini(), 'do.sock');

// ---- nesne deposu (ctx.storage) ----
class Depo {
  constructor(ns, ad) {
    this.ns = ns; this.ad = ad; const db = anaVt(); this.db = db;
    this.s = {
      al: db.prepare('SELECT v FROM do_kv WHERE ns = ? AND ad = ? AND k = ?'),
      koy: db.prepare('INSERT INTO do_kv (ns, ad, k, v) VALUES (?, ?, ?, ?) ON CONFLICT (ns, ad, k) DO UPDATE SET v = excluded.v'),
      sil: db.prepare('DELETE FROM do_kv WHERE ns = ? AND ad = ? AND k = ?'),
      hepsiniSil: db.prepare('DELETE FROM do_kv WHERE ns = ? AND ad = ?'),
      liste: db.prepare('SELECT k, v FROM do_kv WHERE ns = ? AND ad = ? AND k >= ? AND k < ? ORDER BY k'),
    };
    this._sql = null;
  }
  get sql() { // Cloudflare SQLite API'sinin kullanılan kısmı: exec(sorgu, ...parametreler) → imleç
    if (!this._sql) {
      const db = vt('do-' + (this.ns + '-' + this.ad).replace(/[^A-Za-z0-9_-]/g, '_') + '.db');
      this._sql = {
        exec(q, ...p) {
          const st = db.prepare(q); const okur = /^\s*(SELECT|PRAGMA|WITH)\b/i.test(q) || /\bRETURNING\b/i.test(q);
          let satirlar = [], yazilan = 0;
          if (okur) satirlar = st.all(...p).map((r) => { for (const k in r) if (r[k] instanceof Uint8Array) r[k] = r[k].buffer.slice(r[k].byteOffset, r[k].byteOffset + r[k].byteLength); return r; });
          else yazilan = Number(st.run(...p.map((x) => (x instanceof ArrayBuffer ? new Uint8Array(x) : x))).changes || 0);
          return { toArray: () => satirlar, one: () => { if (satirlar.length !== 1) throw new Error('tek satır beklenirken ' + satirlar.length); return satirlar[0]; },
            [Symbol.iterator]: () => satirlar[Symbol.iterator](), rowsRead: satirlar.length, rowsWritten: yazilan, columnNames: satirlar[0] ? Object.keys(satirlar[0]) : [] };
        },
        get databaseSize() { return 0; },
      };
    }
    return this._sql;
  }
  async get(k) {
    if (Array.isArray(k)) { const m = new Map(); for (const x of k) { const r = this.s.al.get(this.ns, this.ad, x); if (r) m.set(x, deserialize(r.v)); } return m; }
    const r = this.s.al.get(this.ns, this.ad, String(k)); return r ? deserialize(r.v) : undefined;
  }
  async put(k, v) {
    if (typeof k === 'object' && k !== null) { islem(this.db, () => { for (const [a, b] of Object.entries(k)) this.s.koy.run(this.ns, this.ad, a, serialize(b)); }); return; }
    this.s.koy.run(this.ns, this.ad, String(k), serialize(v));
  }
  async delete(k) {
    if (Array.isArray(k)) { let n = 0; for (const x of k) n += Number(this.s.sil.run(this.ns, this.ad, x).changes); return n; }
    return Number(this.s.sil.run(this.ns, this.ad, String(k)).changes) > 0;
  }
  async deleteAll() { this.s.hepsiniSil.run(this.ns, this.ad); }
  async list(o = {}) {
    const bas = o.start != null ? String(o.start) : String(o.prefix || ''), bit = o.end != null ? String(o.end) : String(o.prefix || '') + '￿';
    let R = this.s.liste.all(this.ns, this.ad, bas, bit);
    if (o.prefix) R = R.filter((r) => r.k.startsWith(o.prefix));
    if (o.reverse) R.reverse();
    if (o.limit) R = R.slice(0, +o.limit);
    return new Map(R.map((r) => [r.k, deserialize(r.v)]));
  }
  async transaction(fn) { return fn(this); }
  async sync() {}
}

function ornek(ns, ad) {
  const anahtar = ns + ':' + ad;
  if (!NESNELER.has(anahtar)) {
    const t = SINIFLAR.get(ns); if (!t) throw new Error('Durable Object sınıfı yok: ' + ns);
    const storage = new Depo(ns, ad), bekleyen = [];
    const ctx = { id: { name: ad, toString: () => ad, equals: (x) => String(x) === ad }, storage,
      waitUntil: (p) => { bekleyen.push(Promise.resolve(p).catch(() => {})); }, blockConcurrencyWhile: async (fn) => fn(), abort() {} };
    // Cloudflare tek iş parçacığı: aynı nesneye gelen istekler sırayla değil iç içe de girebilir (await noktalarında); aynı davranış korunur
    NESNELER.set(anahtar, new t.sinif(ctx, t.env));
  }
  return NESNELER.get(anahtar);
}

// ---- lider seçimi ve iletim ----
async function liderOl() {
  if (lider) return true;
  if (liderSoz) return liderSoz;
  liderSoz = new Promise((coz) => {
    const yol = soketYolu();
    const sunucu = http.createServer(async (q, s) => {
      try {
        const ns = q.headers['x-do-ns'], ad = q.headers['x-do-ad'];
        const govde = ['GET', 'HEAD'].includes(q.method) ? undefined : Buffer.concat(await q.toArray());
        const basliklar = Object.fromEntries(Object.entries(q.headers).filter(([k]) => !k.startsWith('x-do-')));
        const r = await ornek(ns, ad).fetch(new Request(q.headers['x-do-url'], { method: q.method, headers: basliklar, body: govde }));
        const b = r.body ? Buffer.from(await r.arrayBuffer()) : null;
        s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(b);
      } catch (e) { s.writeHead(500); s.end(String(e && e.stack || e)); }
    });
    const dene = (ikinci) => {
      sunucu.once('error', async (e) => {
        if (e.code === 'EADDRINUSE' && !ikinci) {
          // soket dosyası var: canlı bir lider mi yoksa ölü süreçten kalma mı?
          if (await liderCanli()) { liderSoz = null; return coz(false); }
          try { unlinkSync(yol); } catch (e2) {}
          return dene(true);
        }
        liderSoz = null; coz(false);
      });
      sunucu.listen(yol, () => { lider = sunucu; coz(true); });
    };
    dene(false);
  });
  return liderSoz;
}

function liderCanli() {
  return new Promise((coz) => {
    const q = http.request({ socketPath: soketYolu(), path: '/', method: 'HEAD', headers: { 'x-do-ns': '__yokla' }, timeout: 1500 }, (s) => { s.resume(); coz(true); });
    q.on('error', () => coz(false)); q.on('timeout', () => { q.destroy(); coz(false); }); q.end();
  });
}

async function ilet(ns, ad, req) {
  const govde = ['GET', 'HEAD'].includes(req.method) ? null : Buffer.from(await req.arrayBuffer());
  return new Promise((coz, red) => {
    const basliklar = { ...Object.fromEntries(req.headers), 'x-do-ns': ns, 'x-do-ad': ad, 'x-do-url': req.url };
    if (govde) basliklar['content-length'] = String(govde.length);
    const q = http.request({ socketPath: soketYolu(), path: '/', method: req.method, headers: basliklar }, async (s) => {
      const b = Buffer.concat(await s.toArray());
      const h = new Headers(); for (const [k, v] of Object.entries(s.headers)) if (v != null && k !== 'content-length' && k !== 'transfer-encoding' && k !== 'connection') h.set(k, Array.isArray(v) ? v.join(', ') : v);
      coz(new Response([101, 204, 205, 304].includes(s.statusCode) ? null : b, { status: s.statusCode, headers: h }));
    });
    q.on('error', red); q.end(govde || undefined);
  });
}

async function doFetch(ns, ad, girdi, init) {
  const req = girdi instanceof Request && !init ? girdi : new Request(girdi, init);
  for (let i = 0; i < 3; i++) {
    if (lider || (await liderOl())) return ornek(ns, ad).fetch(req);
    try { return await ilet(ns, ad, req.clone()); } catch (e) { /* lider düştü: yeniden seçim */ }
  }
  throw new Error('Durable Object lideri bulunamadı: ' + ns);
}

export class YerelDONamespace {
  constructor(ns, sinif, env) { this.ns = ns; SINIFLAR.set(ns, { sinif, env }); }
  idFromName(ad) { const s = String(ad); return { name: s, toString: () => s, equals: (x) => String(x) === s }; }
  idFromString(s) { return this.idFromName(s); }
  newUniqueId() { return this.idFromName(crypto.randomUUID().replace(/-/g, '')); }
  get(id) { const ad = String(id), ns = this.ns; return { id, name: ad, fetch: (g, i) => doFetch(ns, ad, g, i) }; }
  getByName(ad) { return this.get(this.idFromName(ad)); }
}

// Süreç kapanırken lider soketini bırak
export function doKapat() { if (lider) { try { lider.close(); } catch (e) {} try { if (existsSync(soketYolu())) unlinkSync(soketYolu()); } catch (e) {} lider = null; } }
