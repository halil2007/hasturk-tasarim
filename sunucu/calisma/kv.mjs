// Cloudflare KV ad alanının (env.SIPARIS) birebir karşılığı: get / getWithMetadata / put / delete / list.
// Değerler bayt olarak saklanır; metin UTF-8. Süresi dolan anahtar okunurken yok sayılır ve silinir.
import { anaVt } from './depo.mjs';

const enc = new TextEncoder(), dec = new TextDecoder();
const simdi = () => Math.floor(Date.now() / 1000);

async function bayta(v) {
  if (v == null) throw new TypeError('KV put: değer boş olamaz');
  if (typeof v === 'string') return enc.encode(v);
  if (v instanceof ArrayBuffer) return new Uint8Array(v);
  if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  if (typeof v.getReader === 'function') return new Uint8Array(await new Response(v).arrayBuffer());
  return enc.encode(String(v));
}

function cevir(b, tur) {
  // boş değer SQLite'ta NULL olarak durur: satır varsa boş metin/bayt döner
  const u = b == null ? new Uint8Array(0) : b instanceof Uint8Array ? b : new Uint8Array(b);
  switch (tur || 'text') {
    case 'json': return JSON.parse(dec.decode(u));
    case 'arrayBuffer': return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength);
    case 'stream': return new Response(u).body;
    default: return dec.decode(u);
  }
}

export class YerelKV {
  constructor(ns) {
    this.ns = ns; const db = anaVt();
    this.s = {
      al: db.prepare('SELECT v, exp, meta FROM kv WHERE ns = ? AND k = ?'),
      koy: db.prepare('INSERT INTO kv (ns, k, v, exp, meta) VALUES (?, ?, ?, ?, ?) ON CONFLICT (ns, k) DO UPDATE SET v = excluded.v, exp = excluded.exp, meta = excluded.meta'),
      sil: db.prepare('DELETE FROM kv WHERE ns = ? AND k = ?'),
      liste: db.prepare('SELECT k, exp, meta FROM kv WHERE ns = ? AND k >= ? AND k > ? AND (exp IS NULL OR exp > ?) ORDER BY k LIMIT ?'),
      temizle: db.prepare('DELETE FROM kv WHERE exp IS NOT NULL AND exp <= ?'),
    };
  }
  satir(k) {
    const r = this.s.al.get(this.ns, String(k));
    if (!r) return null;
    if (r.exp != null && r.exp <= simdi()) { this.s.sil.run(this.ns, String(k)); return null; }
    return r;
  }
  async get(k, o) {
    const tur = typeof o === 'string' ? o : o && o.type;
    const r = this.satir(k); return r ? cevir(r.v, tur) : null;
  }
  async getWithMetadata(k, o) {
    const tur = typeof o === 'string' ? o : o && o.type;
    const r = this.satir(k); if (!r) return { value: null, metadata: null };
    return { value: cevir(r.v, tur), metadata: r.meta ? JSON.parse(r.meta) : null };
  }
  async put(k, v, o = {}) {
    let exp = null;
    if (o.expiration) exp = Math.floor(+o.expiration);
    else if (o.expirationTtl) exp = simdi() + Math.max(60, Math.floor(+o.expirationTtl));
    this.s.koy.run(this.ns, String(k), await bayta(v), exp, o.metadata != null ? JSON.stringify(o.metadata) : null);
  }
  async delete(k) { this.s.sil.run(this.ns, String(k)); }
  async list(o = {}) {
    const onek = String(o.prefix || ''), sinir = Math.min(Math.max(+o.limit || 1000, 1), 1000);
    const son = o.cursor ? Buffer.from(String(o.cursor), 'base64url').toString('utf8') : '';
    // önekle başlayan anahtarlar: k >= önek ve k < önek + U+10FFFF; satırları önekle süzerek ilerle
    const L = [], R = this.s.liste.all(this.ns, onek, son, simdi(), sinir + 1);
    let tamam = true;
    for (const r of R) {
      if (!r.k.startsWith(onek)) break;
      if (L.length === sinir) { tamam = false; break; }
      const x = { name: r.k }; if (r.exp != null) x.expiration = r.exp; if (r.meta) x.metadata = JSON.parse(r.meta);
      L.push(x);
    }
    const sonuc = { keys: L, list_complete: tamam, cacheStatus: null };
    if (!tamam && L.length) sonuc.cursor = Buffer.from(L[L.length - 1].name, 'utf8').toString('base64url');
    return sonuc;
  }
  // Süresi dolanları siler (zamanlayıcıdan çağrılır)
  temizle() { return this.s.temizle.run(simdi()).changes; }
}
