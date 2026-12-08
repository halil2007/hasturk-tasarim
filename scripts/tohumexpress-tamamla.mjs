// Ürün sayfasındaki "Birlikte iyi gider" eşleştirmesini (öneri motoru: src/tohumexpress/oneri.js; sayfalarda
// TAMAMLA_BAS … TAMAMLA_SON bloğu) sayfanın dışında çalıştırır ve her ürün için tamamlayıcı ürün listesini JSON olarak yazar.
// Ürün Bul verisi (scripts/tohumexpress-urunbul-veri.py) bunu ürün düzeyinde çapraz satış (items[].x, gerekçe items[].xr)
// için kullanır; böylece ürün sayfası, sepet ve Ürün Bul aynı kurallarla öneri yapar.
// Kullanım: node scripts/tohumexpress-tamamla.mjs [slug …]            → stdout: {"slug": ["tamamlayıcı", …], …}
//           node scripts/tohumexpress-tamamla.mjs --neden [slug …]    → stdout: {"slug": [["tamamlayıcı", "gerekçe", "tür"], …], …}
import { sayfaVerisi, motor } from './tohumexpress-oneri-veri.mjs';

const V = sayfaVerisi(), M = motor(V);
const neden = process.argv.includes('--neden');
const istenen = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const out = {};
for (const s of istenen.length ? istenen : Object.keys(V.URUN)) {
  if (!V.URUN[s]) continue;
  try { const r = M.liste(s); if (r.liste.length) out[s] = neden ? r.liste.map((x) => [x, r.neden[x] || '', M.tur(x)]) : r.liste; } catch (e) {}
}
if (neden) { const T = {}, A = {}; for (const s of Object.keys(V.URUN)) { T[s] = M.tur(s); A[s] = M.aile(s); } out._tur = T; out._aile = A; }
process.stdout.write(JSON.stringify(out));
