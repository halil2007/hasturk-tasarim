// Öneri motorunun (src/tohumexpress/oneri.js) Node girdileri: sayfadaki ürün verisiyle aynı kaynaklar.
//   URUN, EKIM: taslak/tohumexpress-urun.html (const URUN=, Object.assign(URUN, …), const EKIM=, const YS_KAT =)
//   FALT: veri/tohumexpress/fide-site.json (fide → alt kategori)       KAT_C/TM_ALT: yeni-urunler-site.json, ekipman-site.json
//   ek: veri/tohumexpress/urun-profil.json (açıklamalardan zararlı, pompa) + HasTürk Gübre'nin gerçek sipariş verisi
//       (public/products.json > items[].x birlikte alınanlar, h ilgi/satış puanı, trend.best) — yalnız bu sitede olan ürünler.
// Tarayıcıda aynı girdiler sayfadan gelir (CANLI kategori/alt güncel katalogdan); ek veri bloğa gömülür (oneri-esitle.mjs).
import { readFileSync, existsSync } from 'node:fs';
import { oneriMotoru } from '../src/tohumexpress/oneri.js';

export const K = new URL('..', import.meta.url).pathname;
const oku = (f, v) => (existsSync(K + f) ? JSON.parse(readFileSync(K + f, 'utf8')) : v);
function jsDeger(H, isaret, bas = 0) {
  let i = H.indexOf(isaret, bas); if (i < 0) throw new Error('bulunamadı: ' + isaret); i += isaret.length;
  while (!'{['.includes(H[i])) i++;
  let d = 0, q = null;
  for (let j = i; j < H.length; j++) { const c = H[j];
    if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c; else if (c === '{' || c === '[') d++; else if ((c === '}' || c === ']') && --d === 0) return JSON.parse(H.slice(i, j + 1)); }
  throw new Error('kapanmadı: ' + isaret);
}

export function sayfaVerisi() {
  const H = readFileSync(K + 'taslak/tohumexpress-urun.html', 'utf8');
  const URUN = jsDeger(H, 'const URUN=');
  for (const m of H.matchAll(/Object\.assign\(URUN,/g)) Object.assign(URUN, jsDeger(H, 'Object.assign(URUN,', m.index));
  const EKIM = jsDeger(H, 'const EKIM='), YS_KAT = jsDeger(H, 'const YS_KAT =');
  const FALT = Object.fromEntries(Object.entries(oku('veri/tohumexpress/fide-site.json', {})).map(([s, r]) => [s, r[6]]));
  const KAT_C = {}, TM_ALT = {};
  for (const f of ['yeni-urunler-site.json', 'ekipman-site.json']) for (const [s, r] of Object.entries(oku('veri/tohumexpress/' + f, {}))) { if (!URUN[s]) URUN[s] = r.slice(0, 6); if (r[7]) KAT_C[s] = r[7]; if (r[6]) TM_ALT[s] = [r[6]]; }
  for (const [s, k] of Object.entries(YS_KAT)) if (!KAT_C[s]) KAT_C[s] = k;
  const PR = oku('veri/tohumexpress/urun-profil.json', { urunler: {} }).urunler || {};
  for (const [s, p] of Object.entries(PR)) if (p.alt && p.alt.length && URUN[s]) TM_ALT[s] = p.alt; // güncel katalogdaki alt kategoriler (sitede CANLI.alt)
  const ay = new Date().getMonth() + 1, ay2 = ay % 12 + 1;
  const sezon = (s) => { const a = EKIM[s]; return !a ? 0 : a.includes(ay) ? 2 : a.includes(ay2) ? 1 : 0; };
  return { URUN, EKIM, YS_KAT, FALT, KAT_C, TM_ALT, sezon, ek: ekVeri(URUN, PR) };
}

// Bloğa gömülen ek veri: zararlı hedefleri ve pompayla uygulama (ürün açıklamasından), birlikte alınanlar ve ilgi puanı
export function ekVeri(URUN, PR) {
  const z = {}, p = {}, bx = {}, pop = {};
  for (const [s, r] of Object.entries(PR || {})) { if (!URUN[s]) continue; if (r.zararli && r.zararli.length) z[s] = r.zararli; if (r.pompa) p[s] = 1; }
  const HT = oku('public/products.json', { items: [], trend: {} });
  for (const it of HT.items || []) {
    if (!URUN[it.s]) continue;
    const L = (it.x || []).filter((x) => URUN[x] && x !== it.s); if (L.length) bx[it.s] = L.slice(0, 4);
    if (it.h) pop[it.s] = Math.round(it.h);
  }
  for (const s of (HT.trend && HT.trend.best) || []) if (URUN[s]) pop[s] = (pop[s] || 0) + 25;
  // Canlı bitkiler: tedarikçinin çok satan sırası (veri/tohumexpress/bitki-sira.json); ilk sıradaki en yüksek puan
  const BS = oku('veri/tohumexpress/bitki-sira.json', { sira: [] }).sira || [];
  // (yalnız tedarikçinin listelerinde görünen ilk 186 ürün; geri kalanı listede yok, sayfaya gömülen veriyi büyütmesin)
  BS.slice(0, 186).forEach((s, i) => { if (URUN[s]) pop[s] = (pop[s] || 0) + Math.max(1, Math.round((200 - i) / 4)); });
  return { z, p, bx, pop };
}

export function motor(V = sayfaVerisi()) {
  return oneriMotoru({ urun: V.URUN, kat: V.KAT_C, alt: V.TM_ALT, fide: V.FALT, ys: V.YS_KAT, sezon: V.sezon, ek: V.ek });
}
