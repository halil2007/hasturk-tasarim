// Öneri motorunu (src/tohumexpress/oneri.js) taslak sayfalardaki TAMAMLA_BAS … TAMAMLA_SON bloğuna yazar.
// Blok: fide alt kategorileri (FALT), açıklamalardan çıkan ek veri (zararlı, pompa), HasTürk Gübre'nin sipariş verisinden
// birlikte alınanlar ve ilgi puanı (ONERI_EK), motorun kodu ve sayfanın eski adlarıyla uyumlu kısa sarmalayıcılar
// (TAMAMLA, turTespit, tmAyniAile, ekleAnahtar, sepetOneri). Ödeme sayfası (tohumexpress-odeme.html) bilinçli olarak
// eşitlenmez: ödeme akışına dokunulmaz, oradaki çekmece eski bloğu kullanır.
// Kullanım: node scripts/tohumexpress-oneri-esitle.mjs [--kontrol]   (--kontrol: yazmaz, farklı sayfa varsa 1 ile çıkar)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { K, sayfaVerisi } from './tohumexpress-oneri-veri.mjs';

const HARIC = new Set(['tohumexpress-odeme.html']);
export function blokUret(V = sayfaVerisi()) {
  const kod = readFileSync(K + 'src/tohumexpress/oneri.js', 'utf8').replace(/^\/\/.*\n/gm, '').replace(/^export (const|function) /gm, '$1 ').trim();
  const ek = { z: V.ek.z, p: V.ek.p, bx: V.ek.bx, pop: V.ek.pop };
  return `// TAMAMLA_BAS: ürüne özgü tamamlayıcı ürünler. Öneri motoru: src/tohumexpress/oneri.js (tek kaynak); bu blok
// scripts/tohumexpress-oneri-esitle.mjs ile üretilir, elle değiştirmeyin. Ürün sayfası, sepet, kategori ve Ürün Bul aynı kuralları kullanır.
const FALT = ${JSON.stringify(V.FALT)};
const ONERI_EK = ${JSON.stringify(ek)};
${kod}
const TP = ONERI_TP, TPS = new Set(Object.values(TP));
const TM_ALT = {}; Object.entries((typeof window !== 'undefined' && window.CANLI) || {}).forEach(([s, c]) => { if (Array.isArray(c.alt) && c.alt.length) TM_ALT[s] = c.alt; });
// Bu sitenin siparişlerinde birlikte alınanlar (sunucu window.TE_BX olarak verir) öne, HasTürk Gübre verisi arkada
const oneriBx = () => { const B = { ...ONERI_EK.bx }, T = (typeof window !== 'undefined' && window.TE_BX) || {}; Object.entries(T).forEach(([s, L]) => { B[s] = [...new Set([...(L || []).map((z) => (Array.isArray(z) ? z[0] : z)), ...(B[s] || [])])]; }); return B; };
let OM_ = null;
const OM = () => OM_ || (OM_ = oneriMotoru({ urun: URUN, kat: KAT_C, alt: TM_ALT, fide: FALT, ys: typeof YS_KAT !== 'undefined' ? YS_KAT : {}, gizli: (s) => typeof window !== 'undefined' && !!(window.GIZLI_U && window.GIZLI_U[s]), sezon: (s) => { try { return sezon(s); } catch (e) { return 0; } }, ek: { ...ONERI_EK, bx: oneriBx() } }));
const turTespit = (s) => { try { return OM().tur(s); } catch (e) { return ''; } };
const tmAyniAile = (a, b) => { try { return OM().ayniAile(a, b); } catch (e) { return a === b; } };
function TAMAMLA(s) {
  try { return OM().liste(s); } catch (e) { return { baslik: '', alt: '', liste: [], neden: {} }; }
}
// Sepete doğrudan eklenebilecek anahtar: seçenekli üründe stoktaki ilk seçenek
const ekleAnahtar = (s) => { const o = VARY[s]; if (!o) return s; const v = o.v.find((x) => x[3]) || o.v[0]; return s + '|' + v[0]; };
// Sepetteki ürünlere göre öneri: sepetteki ürünleri tamamlayan, sepette olmayan, sepettekinin yerine geçmeyen ürünler;
// ücretsiz kargoya az kaldıysa farkı kapatan uygun ürün öne. Gerekçe etiketi ONERI_NEDEN[anahtar].
const ONERI_NEDEN = {};
const sepetOneri = (L) => { try { const ic = L.map((x) => anaSlug(x[0])); let kalan = 0; try { kalan = ic.length ? ESIK - ara() : 0; } catch (e) {} const r = OM().sepet(ic, { liste: TAMAMLA, kalan }); return r.liste.map((x) => { const k = ekleAnahtar(x); ONERI_NEDEN[k] = r.neden[x] || ''; return k; }); } catch (e) { return []; } };
// TAMAMLA_SON`;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const kontrol = process.argv.includes('--kontrol');
  const B = blokUret(); let n = 0, fark = [];
  for (const f of readdirSync(K + 'taslak').filter((x) => /^tohumexpress-.*\.html$/.test(x) && !HARIC.has(x))) {
    const yol = K + 'taslak/' + f, H = readFileSync(yol, 'utf8'), i = H.indexOf('// TAMAMLA_BAS'), j = H.indexOf('// TAMAMLA_SON');
    if (i < 0 || j < 0) continue;
    const Y = H.slice(0, i) + B + H.slice(j + '// TAMAMLA_SON'.length);
    if (Y !== H) { fark.push(f); if (!kontrol) writeFileSync(yol, Y); }
    n++;
  }
  console.log(`${n} sayfa, ${fark.length} ${kontrol ? 'farklı' : 'güncellendi'}${fark.length ? ': ' + fark.join(', ') : ''}`);
  if (kontrol && fark.length) process.exit(1);
}
