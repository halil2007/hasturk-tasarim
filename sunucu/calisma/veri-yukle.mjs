#!/usr/bin/env node
// KV verisini SQLite'a yükler. Biçim: [{key, value, base64?, expiration?, metadata?}, ...] (wrangler kv bulk biçimi)
// Kullanım: node veri-yukle.mjs tema-kv.json [aktarim-kv.json ...]   (VERI_DIZIN .env'den ya da ortamdan)
import { readFileSync, existsSync } from 'node:fs';
import { anaVt, islem } from './depo.mjs';

const ENV = new URL('.env', import.meta.url).pathname;
if (existsSync(ENV) && !process.env.VERI_DIZIN) {
  const m = readFileSync(ENV, 'utf8').match(/^VERI_DIZIN=(.+)$/m); if (m && m[1].trim()) process.env.VERI_DIZIN = m[1].trim();
}
const db = anaVt();
const ekle = db.prepare('INSERT OR REPLACE INTO kv (ns, k, v, exp, meta) VALUES (?, ?, ?, ?, ?)');
for (const dosya of process.argv.slice(2)) {
  const liste = JSON.parse(readFileSync(dosya, 'utf8')); let n = 0;
  islem(db, () => {
    for (const x of liste) {
      const v = x.base64 ? Buffer.from(x.value, 'base64') : Buffer.from(String(x.value), 'utf8');
      ekle.run(x.ns || 'SIPARIS', x.key, v, x.expiration || null, x.metadata == null ? null : JSON.stringify(x.metadata)); n++;
    }
  });
  console.log(dosya + ':', n, 'kayıt yüklendi');
}
