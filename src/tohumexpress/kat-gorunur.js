// Boş kategoriler müşteriden gizlenir (kullanıcı isteği, 28 Aralık 2026): kendisinde ve alt kategorilerinde satışta ürünü
// (aktif, fiyatlı, listede gizli olmayan) bulunmayan kategori menüde, kategori listelerinde, ana sayfa kutularında, Ürün Bul'da,
// site haritasında ve sayfa içi bağlantılarda görünmez; adresi doğrudan açılırsa üst kategoriye 302 ile gider (geri gelebilir).
// Kategori arka planda kalır; liste elle tutulmaz, her istekte canlı katalogdan hesaplanır: kategoriye fiyatlı bir ürün girdiği an
// (ör. UM-UT orkidelerine fiyat verilince Orkideler) kendiliğinden yeniden görünür. Tükenen ürün de üründür: ürünlerinin hepsi
// stokta olmayan kategori boş sayılmaz, gizlenmez.
// Üyelik kategori sayfasının sunucu çiziminde (seo-sunucu.js > kategoriSayfasi) kullanılan kaynakla aynı: Ürün Bul verisindeki
// kategori ağacı (alt ağaç dahil) + katalogdaki kategori/alt kategori alanları; Topraklar üçüncü seviyesi ALT3 listeleri.
import { urunDisa } from './katalog-api.js';
import { katYolu, KAT_SLUG, altAdlari } from './kat-yol.js';

// Ürün satışta mı: aktif, en az bir seçeneği fiyatlı, listede gizli değil (stok aranmaz)
export function satista(s, BASE, K) {
  const c = K && Object.hasOwn(K, s) ? K[s] : null;
  if (c && c.gizle) return false;
  let u = null; try { u = urunDisa(s, BASE, K || {}); } catch (e) { return false; }
  return !!(u && u.active && Array.isArray(u.variants) && u.variants.some((v) => v && v.price != null && +v.price > 0));
}

// Ürün Bul products.json → { kat: { k: Set }, alt: { 'k|alt': Set } } (alt ağaç dahil; seo-sunucu.js ubOku ile aynı kural)
let UBK = '', UBV = null;
function ubUyelik(str) {
  const anahtar = str ? str.length + ':' + str.slice(0, 64) + str.slice(-64) : '';
  if (UBV && UBK === anahtar) return UBV;
  const kat = {}, alt = {}; let d = null;
  try { d = str ? JSON.parse(str) : null; } catch (e) {}
  const cats = new Map(((d && d.cats) || []).map((c) => [c.id, c]));
  const kokK = (id) => { let c = cats.get(id), g = 0; while (c && g++ < 8) { const m = /kategori\?k=([a-z]+)/.exec(c.s || ''); if (m) return m[1]; c = cats.get(c.p); } return null; };
  for (const it of (d && d.items) || []) for (const cid of it.c || []) {
    const k = kokK(cid); if (!k) continue; (kat[k] = kat[k] || new Set()).add(it.s);
    for (let c = cats.get(cid), g = 0; c && g < 4; c = cats.get(c.p), g++) {
      const am = /[?&]alt=([^&]+)/.exec(c.s || ''); let an = null; try { an = am ? decodeURIComponent(am[1]) : c.p ? c.n : null; } catch (e) {}
      if (an) (alt[k + '|' + an] = alt[k + '|' + an] || new Set()).add(it.s);
    }
  }
  UBK = anahtar; UBV = { kat, alt }; return UBV;
}

// Görünürlük hesabı: { bosMu(k, alt, alt2), bosYollar: Set(temiz yol), bosAltlar: Set('k|alt'), bosAlt3: Set(ad) }.
// Aynı katalog nesnesi için bir kez; worker'da (onbellek) en çok 30 sn bellekte: fiyat girilen kategori en geç 30 sn'de görünür.
let SON = null;
export function katGorunurluk({ BASE, K, ubStr, ALT3 = {}, ALT3_UST = '', adlar = {}, onbellek = false }) {
  K = K || {};
  if (SON && SON.ub === ubStr && (SON.K === K || (onbellek && Date.now() - SON.t < 30e3))) return SON.v; // aynı katalog nesnesi ya da (worker) 30 sn içinde
  const U = ubUyelik(ubStr), sat = new Map();
  const satisVar = (L) => { for (const s of L) { if (!sat.has(s)) sat.set(s, satista(s, BASE, K)); if (sat.get(s)) return true; } return false; };
  const katU = (k) => { const L = new Set(U.kat[k] || []); for (const [s, c] of Object.entries(K)) if (c && c.kategori === k) L.add(s); return L; };
  const altU = (k, a) => {
    const L = new Set(U.alt[k + '|' + a] || []);
    for (const [s, c] of Object.entries(K)) if (c && c.kategori === k && Array.isArray(c.alt) && c.alt.includes(a)) L.add(s);
    if (k === 'toprak' && a === ALT3_UST) for (const x of Object.values(ALT3)) for (const s of x || []) L.add(s); // üçüncü seviye alt ağaç
    return L;
  };
  const M = new Map();
  const bosMu = (k, alt, alt2) => {
    const key = k + '|' + (alt || '') + '|' + (alt2 || '');
    if (!M.has(key)) M.set(key, alt2 ? !satisVar(ALT3[alt2] || []) : alt ? !satisVar(altU(k, alt)) : !satisVar(katU(k)));
    return M.get(key);
  };
  // Bilinen tüm kategoriler: ana kategoriler, alt kategoriler (Ürün Bul ağacı, katalog, adlar = { k: [alt…] }, kat-yol kaydı), üçüncü seviye
  const altlar = {};
  const ekle = (k, a) => { if (!Object.hasOwn(KAT_SLUG, k) || !a) return; (altlar[k] = altlar[k] || new Set()).add(a); };
  for (const x of Object.keys(U.alt)) { const i = x.indexOf('|'); ekle(x.slice(0, i), x.slice(i + 1)); }
  for (const c of Object.values(K)) if (c && Array.isArray(c.alt)) for (const a of c.alt) ekle(c.kategori, a);
  for (const [k, L] of Object.entries(adlar || {})) for (const a of L || []) ekle(k, a);
  for (const k of Object.keys(KAT_SLUG)) for (const a of altAdlari(k)) ekle(k, a); // adres kaydındaki tüm alt kategoriler (sayfa bağlantıları, alt kategori metinleri, katalog)
  const bosYollar = new Set(), bosAltlar = new Set(), bosAlt3 = new Set(), bosKat = new Set();
  for (const k of Object.keys(KAT_SLUG)) {
    if (bosMu(k)) { bosKat.add(k); const y = katYolu(k); if (y) bosYollar.add(y); }
    for (const a of altlar[k] || []) if (bosMu(k, a)) { bosAltlar.add(k + '|' + a); const y = katYolu(k, a); if (y && y !== katYolu(k)) bosYollar.add(y); }
  }
  for (const a2 of Object.keys(ALT3)) if (bosMu('toprak', ALT3_UST, a2)) { bosAlt3.add(a2); const y = katYolu('toprak', ALT3_UST, a2); if (y && y !== katYolu('toprak', ALT3_UST)) bosYollar.add(y); }
  const v = { bosMu, bosYollar, bosAltlar, bosAlt3, bosKat };
  SON = { K, ub: ubStr, v, t: Date.now() }; return v;
}

// Gizli kategorinin üst adresi: üçüncü seviye → üst alt kategori (o da boşsa ana kategori), alt → ana kategori, ana → ana sayfa
export function ustAdres(G, k, alt, alt2) {
  if (alt2) { const ust = alt || ''; return ust && !G.bosMu(k, ust) ? katYolu(k, ust) : G.bosKat.has(k) ? '/' : katYolu(k); }
  if (alt) return G.bosKat.has(k) ? '/' : katYolu(k);
  return '/';
}

// Adres gizli bir kategoriye mi gidiyor (temiz yol; alan adlı ya da göreli, sorgu/çapa hariç)
const yolAl = (h) => { let y = String(h || '').trim().replace(/^https?:\/\/[^/]+/i, ''); if (!y.startsWith('/')) y = '/' + y; y = y.split(/[?#]/)[0].replace(/\/+$/, '') || '/'; try { y = decodeURIComponent(y); } catch (e) {} return y.toLowerCase(); };
export const gizliAdres = (G, h) => G.bosYollar.size > 0 && G.bosYollar.has(yolAl(h));

// HTML'den gizli kategori bağlantıları. 1) İlk bağlantısı gizli kategoriye giden menü öğesi bütünüyle çıkar: <li> (menü satırı,
// mega menüdeki ana başlık ve açılır paneli), <details> (telefon menüsündeki kategori bölümü), mega menü bloğu (div.mgb: başlık ve
// alt listesi); 2) kalan bağlantılar (telefon menüsü listesi, ana sayfa kutuları, çipler) bütünüyle, düz metin içindeki bağlantının
// (paragraf, sayfa yazısı) yalnız metni kalır; 3) boşalan liste ve mega menü sütunları temizlenir. Betik, stil ve JSON-LD değişmez.
const ARALIK = /<(script|style|template|textarea)\b[\s\S]*?<\/\1>/gi;
const hrefAl = (t) => { const m = /\shref\s*=\s*(["'])([^"']*)\1/i.exec(t); return m ? m[2].replace(/&amp;/g, '&') : null; };
function ogeCikar(t, G) {
  const R = /<(\/?)(li|details|div|a)\b([^>]*)>/gi, Y = [], sil = []; let m;
  while ((m = R.exec(t))) {
    const kap = m[1] === '/', tag = m[2].toLowerCase();
    if (tag === 'a') { if (kap) continue; const h = hrefAl(m[0]); if (h == null) continue;
      for (let i = Y.length - 1; i >= 0; i--) { const o = Y[i]; if (!o.aday || o.ilk) continue; o.ilk = true; if (gizliAdres(G, h)) o.sil = true; }
      continue; }
    if (!kap) { Y.push({ tag, bas: m.index, aday: tag !== 'div' || /\bclass\s*=\s*["'][^"']*\bmgb\b/i.test(m[3]), ilk: false, sil: false }); continue; }
    let i = Y.length - 1; while (i >= 0 && Y[i].tag !== tag) i--; if (i < 0) continue;
    const o = Y[i]; Y.length = i;
    if (o.sil) sil.push([o.bas, m.index + m[0].length]);
  }
  if (!sil.length) return t;
  sil.sort((x, y) => x[0] - y[0] || y[1] - x[1]);
  let out = '', son = 0;
  for (const [a, b] of sil) { if (a < son) continue; out += t.slice(son, a); son = b; }
  return out + t.slice(son);
}
export function gizliBaglantilariCikar(html, G) {
  if (typeof html !== 'string' || !G || !G.bosYollar.size || !/<a\b/i.test(html)) return html;
  const parcalar = []; let son = 0;
  html.replace(ARALIK, (m, _t, i) => { parcalar.push([html.slice(son, i), true], [m, false]); son = i + m.length; return m; });
  parcalar.push([html.slice(son), true]);
  return parcalar.map(([t, isle]) => {
    if (!isle || !/<a\b/i.test(t)) return t;
    const t0 = t;
    t = ogeCikar(t, G);
    t = t.replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, (m, ic, i, s) => {
      const h = hrefAl(m); if (h == null || !gizliAdres(G, h)) return m;
      const once = s.slice(Math.max(0, i - 160), i).replace(/<\/?(b|strong|em|i)>/gi, '');
      const metinde = /[A-Za-zÇĞİÖŞÜçğıöşü0-9.,;:(]\s*$/.test(once) && !/<[^>]*$/.test(once);
      return metinde && !/<(img|div|span|svg|b|picture)\b/i.test(ic) ? ic : '';
    });
    if (t === t0) return t;
    for (let g = 0; g < 3; g++) t = t.replace(/<ul\b[^>]*>\s*<\/ul>/gi, '').replace(/<div class="(mgc|mgb)">\s*<\/div>/g, '').replace(/<div class="alt">\s*<\/div>/g, '');
    return t;
  }).join('');
}

// Site haritası: gizli kategori adresleri çıkar (temiz yol ya da eski /kategori?k=… biçimi)
export function haritaSuz(L, G, cevir) {
  if (!G || !G.bosYollar.size) return L;
  return L.filter((u) => { const y = cevir ? cevir(u) : u; return !gizliAdres(G, y); });
}

// Ürün Bul menu.json / products.json: gizli kategori ve alt ağacı (cats) çıkar; ürünlerin kategori bağları temizlenir
export function urunbulSuz(str, G, cevir) {
  if (!G || !G.bosYollar.size || typeof str !== 'string') return str;
  let J; try { J = JSON.parse(str); } catch (e) { return str; }
  if (!J || !Array.isArray(J.cats)) return str;
  const gizli = new Set();
  for (const c of J.cats) if (c && c.id && c.s && gizliAdres(G, cevir ? cevir('/' + String(c.s).replace(/^\/+/, '')) : c.s)) gizli.add(c.id);
  if (!gizli.size) return str;
  const ust = {}; for (const c of J.cats) if (c && c.id) ust[c.id] = c.p;
  const altinda = (id) => { for (let c = id, g = 0; c && g++ < 20; c = ust[c]) if (gizli.has(c)) return true; return false; };
  const sil = new Set(J.cats.filter((c) => c && c.id && altinda(c.id)).map((c) => c.id));
  const silAd = new Set(J.cats.filter((c) => c && sil.has(c.id)).map((c) => c.n));
  J.cats = J.cats.filter((c) => !(c && sil.has(c.id)));
  if (Array.isArray(J.items)) for (const it of J.items) if (it && Array.isArray(it.c) && it.c.some((x) => sil.has(x))) it.c = it.c.filter((x) => !sil.has(x));
  if (J.config && Array.isArray(J.config.featured)) J.config.featured = J.config.featured.filter((f) => !(f && silAd.has(f.category) && !J.cats.some((c) => c && c.n === f.category)));
  return JSON.stringify(J);
}
