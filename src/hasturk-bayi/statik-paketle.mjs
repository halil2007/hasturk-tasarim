// statik/ klasörünü worker'a gömülecek statik.gen.js dosyasına çevirir: node statik-paketle.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
const kok = new URL('./statik/', import.meta.url).pathname, T = { '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const S = {};
for (const a of readdirSync(kok).sort()) if (T[extname(a)]) S['/' + a] = { t: T[extname(a)], b: readFileSync(kok + a).toString('base64') };
writeFileSync(new URL('./statik.gen.js', import.meta.url), '// Otomatik üretilir (statik-paketle.mjs); elle düzenlemeyin.\nexport const STATIK = ' + JSON.stringify(S) + ';\n');
console.log(Object.keys(S).join(' '));
