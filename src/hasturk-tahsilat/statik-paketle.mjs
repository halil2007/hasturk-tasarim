// statik/ klasörünü worker'a gömülecek statik.gen.js dosyasına çevirir: node statik-paketle.mjs
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
const kok = new URL('./statik/', import.meta.url).pathname, T = { '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const S = {};
(function gez(d) { for (const a of readdirSync(d)) { const p = join(d, a); if (statSync(p).isDirectory()) gez(p); else if (T[extname(a)]) S['/' + relative(kok, p)] = { t: T[extname(a)], b: readFileSync(p).toString('base64') }; } })(kok);
writeFileSync(new URL('./statik.gen.js', import.meta.url), '// Otomatik üretilir (statik-paketle.mjs); elle düzenlemeyin.\nexport const STATIK = ' + JSON.stringify(S) + ';\n');
console.log(Object.keys(S).join('\n'));
