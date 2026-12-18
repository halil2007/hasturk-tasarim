// Panel › Canlı takip › Dünya küresi verisini üretir: src/tohumexpress/dunya-veri.js (DUNYA_JS metni).
// Worker bunu yalnız giriş yapmış panele /yonetim/dunya.js adresinden sunar; panel küreyi açınca yükler (çalışma anında dış servis/CDN yok).
// İçerik: d3-geo (ISC, Mike Bostock) izdüşüm ve yol çizimi, topojson-client (ISC) ve world-atlas countries-110m (ISC; veri Natural Earth, kamu malı).
// Kullanım: önce geçici bir klasöre  npm i world-atlas@2.0.2 topojson-client@3.1.0 d3-geo@3.1.1 esbuild@0.24.0
//           sonra (depo kökünden)  node scripts/tohumexpress-dunya-uret.mjs <o klasörün node_modules yolu>
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const NM = path.resolve(process.argv[2] || 'node_modules');
const req = createRequire(path.join(NM, 'x.js')); const esbuild = req('esbuild');
const topo = JSON.parse(fs.readFileSync(path.join(NM, 'world-atlas/countries-110m.json'), 'utf8'));
for (const g of topo.objects.countries.geometries) g.properties = {}; // adlar kullanılmıyor (yalnız kimlik: ISO 3166 sayısal; Türkiye 792)
const giris = `import { geoOrthographic, geoPath, geoGraticule10, geoDistance, geoCentroid } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
const T = ${JSON.stringify(topo)};
const U = feature(T, T.objects.countries).features;
window.TE_DUNYA = { geoOrthographic, geoPath, geoGraticule10, geoDistance, geoCentroid, ulkeler: U, sinir: mesh(T, T.objects.countries, (a, b) => a !== b) };`;
const r = await esbuild.build({ stdin: { contents: giris, resolveDir: NM, loader: 'js' }, bundle: true, minify: true, format: 'iife', write: false, target: 'es2019', legalComments: 'none' });
const js = '/* Tohum Express panel dünya küresi. d3-geo, topojson-client, world-atlas: ISC lisansı (c) Mike Bostock; harita verisi Natural Earth (kamu malı). */\n' + r.outputFiles[0].text;
fs.writeFileSync('src/tohumexpress/dunya-veri.js', '// Üretildi: scripts/tohumexpress-dunya-uret.mjs (elle düzenlemeyin). Lisans: d3-geo, topojson-client, world-atlas ISC (c) Mike Bostock; veri Natural Earth (kamu malı).\nexport const DUNYA_JS = ' + JSON.stringify(js) + ';\n');
console.log('dunya-veri.js', Math.round(js.length / 1024), 'KB');
