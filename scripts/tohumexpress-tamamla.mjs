// Ürün sayfasındaki "Birlikte iyi gider" eşleştirmesini (taslak/tohumexpress-urun.html > TAMAMLA_BAS … TAMAMLA_SON)
// sayfanın dışında çalıştırır ve her ürün için tamamlayıcı ürün listesini JSON olarak yazar. Ürün Bul verisi
// (scripts/tohumexpress-urunbul-veri.py) bunu ürün düzeyinde çapraz satış (items[].x) için kullanır; böylece
// "çilek fidesi → çilek toprağı", "çilek toprağı → çilek fideleri", "sebze fidesi → sebze toprağı" gibi eşleşmeler
// ürün sayfasıyla Ürün Bul'da aynıdır (kural tek yerde: TAMAMLA).
// Kullanım: node scripts/tohumexpress-tamamla.mjs [slug …]  → stdout: {"slug": ["tamamlayıcı", …], …}
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const K = new URL('..', import.meta.url).pathname;
const H = readFileSync(K + 'taslak/tohumexpress-urun.html', 'utf8');
const satir = (bas) => { const i = H.indexOf(bas); if (i < 0) throw new Error('bulunamadı: ' + bas); return H.slice(i, H.indexOf('\n', i)); };
const blok = (bas, son) => { const i = H.indexOf(bas), j = H.indexOf(son, i); if (i < 0 || j < 0) throw new Error('blok yok: ' + bas); return H.slice(i, j); };

// Yalnız eşleştirmenin ihtiyaç duyduğu tanımlar (ürünler, ekim ayları, yatak/saksı kategorileri, seçenekler)
const parca = [
  satir('const URUN='), satir('const EKIM='), satir('const AY_NOW'), satir('const sezon ='),
  ...[...H.matchAll(/^(?:\/\* YATAK_SAKSI \*\/ )?Object\.assign\(URUN,.*$/gm)].map((m) => m[0]),
  satir('const VARY'),
];
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(parca.join('\n') + '\n;var KAT_C = {};\n' + blok('// TAMAMLA_BAS', '// TAMAMLA_SON')
  + '\n;globalThis.__T = { TAMAMLA, URUN, KAT_C, YS_KAT, TM_ALT };', ctx);
const { TAMAMLA, URUN, KAT_C, YS_KAT, TM_ALT } = ctx.__T;

// Katalogda sonradan eklenen ürünlerin kategorisi ve alt kategorisi (ürün sayfasında CANLI'dan gelir): yeni ürünler ve ekipman
for (const f of ['yeni-urunler-site.json', 'ekipman-site.json']) {
  let d = {}; try { d = JSON.parse(readFileSync(K + 'veri/tohumexpress/' + f, 'utf8')); } catch (e) {}
  for (const [s, r] of Object.entries(d)) { if (!URUN[s]) URUN[s] = r.slice(0, 6); if (r[7]) KAT_C[s] = r[7]; if (r[6] && !TM_ALT[s]) TM_ALT[s] = [r[6]]; }
}
for (const [s, k] of Object.entries(YS_KAT)) if (!KAT_C[s]) KAT_C[s] = k;

const istenen = process.argv.slice(2);
const out = {};
for (const s of istenen.length ? istenen : Object.keys(URUN)) {
  if (!URUN[s]) continue;
  try { const L = TAMAMLA(s).liste; if (L.length) out[s] = L; } catch (e) {}
}
process.stdout.write(JSON.stringify(out));
