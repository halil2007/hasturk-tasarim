#!/usr/bin/env node
// Türk sunucusu için yükleme paketi üretir: node sunucu/paketle.mjs [--tk] [çıkış-klasörü]
//   --tk: Toprak Karışımları sitesi (scripts/toprakkarisimlari-yayinla.py); yoksa Tohum Express
// 1) Cloudflare yayınıyla aynı worker kodunu üretir (scripts/tohumexpress-taslak-yayinla.py --yerel)
// 2) esbuild ile tek dosyaya paketler (cloudflare:sockets → node net/tls uyarlayıcısı)
// 3) Çalışma katmanını (sunucu.mjs, kv/do/depo/soket/kuresel) ve app.js'i kopyalar
// Çıkan klasör sunucuya olduğu gibi yüklenir. Gizli anahtarlar pakette YOK: sunucuda .env dosyasına girilir.
import { execFileSync } from 'node:child_process';
import { mkdirSync, copyFileSync, readdirSync, existsSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const BURADA = dirname(fileURLToPath(import.meta.url)), KOK = resolve(BURADA, '..');
const TK = process.argv.includes('--tk'), ARG = process.argv.slice(2).filter((a) => a !== '--tk');
const CIKIS = resolve(ARG[0] || join(KOK, TK ? 'dist-sunucu-tk' : 'dist-sunucu'));
const GECICI = join(CIKIS, '.uret');
rmSync(CIKIS, { recursive: true, force: true }); mkdirSync(GECICI, { recursive: true });

console.log('1/3 worker kodu üretiliyor…');
execFileSync('python3', [join(KOK, TK ? 'scripts/toprakkarisimlari-yayinla.py' : 'scripts/tohumexpress-taslak-yayinla.py'), '--yerel', GECICI], { cwd: KOK, stdio: 'inherit' });

console.log('2/3 paketleniyor…');
function esbuildBul() {
  try { return require.resolve('esbuild'); } catch (e) {}
  const npx = join(process.env.HOME || '/root', '.npm/_npx');
  if (existsSync(npx)) for (const d of readdirSync(npx)) { const p = join(npx, d, 'node_modules/esbuild/bin/esbuild'); if (existsSync(p)) return p; }
  return null;
}
const esb = esbuildBul();
const arg = [join(GECICI, 'worker.mjs'), '--bundle', '--format=esm', '--platform=node', '--target=node22',
  '--alias:cloudflare:sockets=' + join(BURADA, 'calisma/soket.mjs'), '--legal-comments=none',
  '--outfile=' + join(CIKIS, 'worker.bundle.mjs')];
if (esb) execFileSync(esb, arg, { stdio: 'inherit' });
else execFileSync('npx', ['-y', 'esbuild@0.25', ...arg], { stdio: 'inherit' });

console.log('3/3 çalışma dosyaları kopyalanıyor…');
for (const f of readdirSync(join(BURADA, 'calisma'))) if (f.endsWith('.mjs') && f !== 'soket.mjs') copyFileSync(join(BURADA, 'calisma', f), join(CIKIS, f));
copyFileSync(join(BURADA, 'app.js'), join(CIKIS, 'app.js'));
copyFileSync(join(BURADA, 'ornek.env'), join(CIKIS, 'ornek.env'));
copyFileSync(join(GECICI, 'tema-kv.json'), join(CIKIS, 'tema-kv.json'));
writeFileSync(join(CIKIS, 'package.json'), JSON.stringify({ name: TK ? 'toprakkarisimlari-sunucu' : 'tohumexpress-sunucu', private: true, main: 'app.js', engines: { node: '>=22.13' }, scripts: { start: 'node sunucu.mjs', kontrol: 'node kontrol.mjs', 'tema-yukle': 'node veri-yukle.mjs tema-kv.json', aktar: TK ? 'node aktar.mjs --kv 988168cafa494e919f76280adfa6965f --site https://toprakkarisimlari.com' : 'node aktar.mjs', 'aktar-yeni': TK ? 'node aktar.mjs --yalniz-yeni --kv 988168cafa494e919f76280adfa6965f --site https://toprakkarisimlari.com' : 'node aktar.mjs --yalniz-yeni' } }, null, 2) + '\n');
rmSync(GECICI, { recursive: true, force: true });
const mb = (statSync(join(CIKIS, 'worker.bundle.mjs')).size / 1048576).toFixed(1);
console.log('Hazır:', CIKIS, '(worker ' + mb + ' MB). Sunucuda ilk kurulumda: node veri-yukle.mjs tema-kv.json');
