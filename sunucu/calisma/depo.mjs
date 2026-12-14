// Türk sunucusu: tüm kalıcı veri yerel SQLite dosyalarında (node:sqlite, Node 22.13+).
// Cloudflare'deki karşılıkları: KV ad alanı → kv tablosu; Durable Object deposu → do_kv tablosu + nesne başına ayrı SQL dosyası.
// Birden çok Node süreci aynı dosyayı kullanabilir (WAL + bekleme süresi).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const ACIK = new Map();

export function veriDizini() {
  const d = process.env.VERI_DIZIN || join(new URL('.', import.meta.url).pathname, 'veri');
  mkdirSync(d, { recursive: true });
  return d;
}

// Aynı dosya için süreç içinde tek bağlantı
export function vt(dosya) {
  const yol = join(veriDizini(), dosya);
  if (ACIK.has(yol)) return ACIK.get(yol);
  const db = new DatabaseSync(yol);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 10000; PRAGMA foreign_keys = OFF;');
  ACIK.set(yol, db);
  return db;
}

// Ana veri dosyası: KV ve Durable Object anahtar/değer deposu
export function anaVt() {
  const db = vt('tohumexpress.db');
  if (!db.__hazir) {
    db.exec(`CREATE TABLE IF NOT EXISTS kv (ns TEXT NOT NULL, k TEXT NOT NULL, v BLOB, exp INTEGER, meta TEXT, PRIMARY KEY (ns, k)) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS kv_exp ON kv (exp) WHERE exp IS NOT NULL;
      CREATE TABLE IF NOT EXISTS do_kv (ns TEXT NOT NULL, ad TEXT NOT NULL, k TEXT NOT NULL, v BLOB NOT NULL, PRIMARY KEY (ns, ad, k)) WITHOUT ROWID;`);
    db.__hazir = true;
  }
  return db;
}

// Yazmaları tek işlemde toplar (hata olursa geri alınır)
export function islem(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { try { db.exec('ROLLBACK'); } catch (e2) {} throw e; }
}
