// Ayarlar › Tema: ana sayfayı kodsuz düzenleme (bölüm sırası, gizle/göster, metin/görsel/bağlantı değişikliği,
// yeni bloklar: banner, ürün rafı, kategori kartları, görsel+metin, metin, duyuru, video, SSS, güven rozetleri, boşluk).
// KV: "tema:ana" (yayında), "tema:ana:taslak" (taslak), "tema:ana:gecmis" (son 10 yayın).
// Tema kaydı yoksa sayfa BİREBİR aynı kalır (temaUygula girdiyi değiştirmeden döner).
// Sayfa ayrıştırma sunucuda yapılır: <main> içindeki üst düzey öğeler sıralarına göre b0, b1… kimliği alır.
// İleride kategori/ürün sayfası için SAYFALAR'a yeni giriş eklemek yeterli olacak şekilde yazıldı.
import { katalogOku, urunDisa } from './katalog-api.js';

export const SAYFALAR = { '/tohumexpress-ana-sayfa.html': 'ana', '/tohumexpress-kategori.html': 'kategori', '/tohumexpress-urun.html': 'urun' };
const SAYFA_YOL = { ana: '/tohumexpress-ana-sayfa.html', kategori: '/tohumexpress-kategori.html', urun: '/tohumexpress-urun.html', genel: '/tohumexpress-ana-sayfa.html' };
const SAYFA_AD = ['ana', 'kategori', 'urun', 'genel'];
// ns: tema havuzunda sitenin kendi teması dışındaki tema (ör. 'matbaa'); kendi temasında boş → eski anahtarlar aynen
const NS = (ns) => ns && /^[a-z0-9-]{2,30}$/.test(ns) ? ns + ':' : '';
const KY = (s, ns) => 'tema:' + NS(ns) + s, KT = (s, ns) => 'tema:' + NS(ns) + s + ':taslak', KG = (s, ns) => 'tema:' + NS(ns) + s + ':gecmis';
const BLOK_TUR = ['banner', 'urun', 'kategori', 'gorselmetin', 'metin', 'duyuru', 'video', 'sss', 'rozet', 'bosluk'];
const MAX_BLOK = 60;

// ---------- yardımcılar ----------
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const guvUrl = (u) => { u = String(u || '').trim(); if (/^https?:\/\/[^\s"'<>]+$/i.test(u)) return u; if (/^\/(?![\/\\])[^\s"'<>]*$/.test(u) || /^#[A-Za-z0-9_-]*$/.test(u)) return u; if (/^tohumexpress-[a-z0-9-]+\.html([?#][^\s"'<>]*)?$/i.test(u)) return u; return ''; };
const renk = (x) => /^#[0-9a-f]{6}$/i.test(String(x || '')) ? String(x).toLowerCase() : '';
const metin = (x, n = 300) => String(x ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n);
const sayi = (x, a, b, d) => { const n = Number(x); return Number.isFinite(n) ? Math.max(a, Math.min(b, Math.round(n))) : d; };
const sec = (x, L, d) => L.includes(x) ? x : d;
// Basit biçim: **kalın**, *vurgu*; satır sonu → <br> (yalnız çok satırlı alanlarda)
const bicim = (t, satir) => { let s = esc(t).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>'); if (satir) s = s.replace(/\r?\n/g, '<br>'); return s; };
const ytId = (u) => { const m = String(u || '').match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : (/^[A-Za-z0-9_-]{11}$/.test(String(u || '')) ? u : ''); };
const tl = (n) => '₺' + Number(n || 0).toLocaleString('tr-TR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });

// ---------- sayfa ayrıştırma ----------
const BOS = new Set(['img', 'br', 'input', 'meta', 'link', 'hr', 'source', 'wbr', 'area', 'col', 'embed', 'track', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'ellipse', 'use', 'stop']);
const TAGRE = () => /<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?(\/?)>/g;
function ustOgeler(h, a, e) { // [a,e) aralığındaki üst düzey öğeler: [{s, e, ac}]
  const re = TAGRE(); re.lastIndex = a; const L = []; let d = 0, cur = null, m;
  while ((m = re.exec(h)) && m.index < e) {
    const t = m[0]; if (!m[2]) { if (d === 0 && /^<script/i.test(t)) L.push({ s: m.index, e: m.index + t.length, ac: t, script: true }); continue; }
    const name = m[2].toLowerCase(); if (BOS.has(name) || m[3]) { if (d === 0 && name !== 'br') L.push({ s: m.index, e: m.index + t.length, ac: t }); continue; }
    if (!m[1]) { if (d === 0) cur = { s: m.index, ac: t, ad: name }; d++; }
    else { d--; if (d === 0 && cur) { cur.e = m.index + t.length; L.push(cur); cur = null; } if (d < 0) d = 0; }
  }
  return L;
}
const duzMetin = (x) => String(x).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const BILINEN = [ // kategori/ürün şablonunun bölümleri (içerik her sayfada değiştiği için başlık yerine görevine göre adlandırılır)
  [/^<nav class="crumb"/, 'Sayfa yolu'], [/^<div class="pd"/, 'Ürün görseli ve satın alma kutusu'], [/^<section class="blk" id="ekim"/, (h) => (/ekim|tohum|fide|çimlen/i.test(duzMetin(h.slice(0, 1500))) ? 'Ekim rehberi' : 'Kullanım rehberi')], [/^<section class="blk about"/, 'Ürün açıklaması ve özeti'],
  [/id="birlikte"/, 'Birlikte iyi gider'], [/id="benzer"/, 'Benzer ürünler'], [/^<section class="blk" id="yorumlar"/, 'Müşteri yorumları'], [/^<section class="blk faq"/, 'Sık sorulanlar'],
  [/^<section class="blk wrap" id="psTrio"/, 'Öne çıkan ürün ve alışveriş kutuları'], // Pet Shop ana sayfası
  [/^<div class="kt-h"/, 'Kategori başlığı ve alt kategoriler'], [/^<div class="kt"/, 'Filtre ve ürün ızgarası'], [/^<section class="katbilgi"/, 'Kategori bilgi metni'],
];
function bolumAdi(html, i) {
  for (const [re, ad] of BILINEN) if (re.test(re.source[0] === '^' ? html.slice(0, 200) : html)) return typeof ad === 'function' ? ad(html) : ad;
  const h = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i) || html.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i);
  if (/class="[^"]*\bhero\b/.test(html.slice(0, 200)) || /class="[^"]*-hero\b/.test(html.slice(0, 200))) return 'Giriş (hero)';
  if (/class="[^"]*\btrust\b/.test(html.slice(0, 200))) return 'Güven şeridi';
  const h3 = html.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i), bb = html.match(/<b\b[^>]*>([\s\S]*?)<\/b>/i);
  const t = h ? duzMetin(h[1]) : h3 ? duzMetin(h3[1]) : bb ? duzMetin(bb[1]) + ' …' : '';
  return (t || 'Bölüm ' + (i + 1)).slice(0, 60);
}
// Sayfanın düzenlenebilir bölgesi: <main> içi (tek sarmalayıcı varsa onun içi); yoksa ilk <section>'dan <footer>'a
export function ayristir(html) {
  let a = -1, e = -1; const mm = html.match(/<main\b[^>]*>/i);
  if (mm) { a = mm.index + mm[0].length; e = html.indexOf('</main>', a); }
  if (a < 0 || e < 0) { const b = Math.max(0, html.search(/<body\b/i)); a = html.indexOf('<section', b); e = html.indexOf('<footer', a); if (a < 0) return null; if (e < 0) e = html.length; }
  let L = ustOgeler(html, a, e).filter((x) => !x.script);
  for (let k = 0; k < 3; k++) { // tek görünür sarmalayıcı (ör. <div class="ipa">, yanında gizli yardımcı div): içine in
    const G = L.filter((x) => !/\shidden[\s>=]/.test(x.ac)); if (G.length !== 1 || /^<section/i.test(G[0].ac)) break;
    const w = G[0], ic = w.s + w.ac.length, son = html.lastIndexOf('</', w.e - 1); const L2 = ustOgeler(html, ic, son).filter((x) => !x.script); if (L2.length < 2) break; a = ic; e = son; L = L2;
  }
  L = L.filter((x) => x.ad && x.e); if (L.length < 1) return null;
  const S = ustOgeler(html, a, e).filter((x) => x.script && x.s > L[0].s && x.e < L[L.length - 1].e); // bölümler arasındaki üst düzey betikler: bölümlerin sonunda, sırasıyla korunur
  const parcalar = L.map((x, i) => ({ id: 'b' + i, ad: bolumAdi(html.slice(x.s, x.e), i), html: html.slice(x.s, x.e) }));
  return { once: html.slice(0, L[0].s), sonra: html.slice(L[L.length - 1].e), parcalar, betikler: S.map((x) => html.slice(x.s, x.e)), a: L[0].s, e: L[L.length - 1].e };
}

// Bir bölümdeki düzenlenebilir alanlar: başlıklar, paragraflar, üst yazılar, bağlantı/düğmeler, görseller.
// Anahtarlar türe göre sıra numarasıdır (h2:0, p:1, a:0, img:2) ve özgün HTML üzerinden hesaplanır.
const IZINLI_IC = /^(?:[^<]|<\/?(?:em|strong|b|i|br)\s*\/?>)*$/i;
const bicimeCevir = (ic) => duzMetin(String(ic).replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, '**$2**').replace(/<em>([\s\S]*?)<\/em>/gi, '*$1*').replace(/<br\s*\/?>/gi, '\n')).replace(/ ?\n ?/g, '\n');
export function alanlar(blok) {
  const A = [], say = {}, k = (t) => t + ':' + (say[t] = (say[t] ?? -1) + 1);
  const disla = []; // svg/script içleri
  blok.replace(/<(svg|script|style)\b[\s\S]*?<\/\1>/gi, (m0, _t, off) => { disla.push([off, off + m0.length]); return m0; });
  const disarda = (i) => !disla.some(([x, y]) => i >= x && i < y);
  // metinler
  const reM = /<(h1|h2|h3|h4|p|b|small|figcaption)\b([^>]*)>([\s\S]*?)<\/\1>|<span\b([^>]*\bclass="[^"]*\b(?:eyebrow|eyb|lbl)\b[^"]*"[^>]*)>([\s\S]*?)<\/span>/gi; let m;
  while ((m = reM.exec(blok))) {
    if (!disarda(m.index)) continue; const tag = (m[1] || 'span').toLowerCase(), at = m[2] ?? m[4], ic = m[3] ?? m[5], key = k(tag);
    if (/\bid=/.test(at)) continue; // JS ile doldurulan öğe
    let ic2 = ic, on = '';
    if (tag === 'span') { const im = ic.match(/^\s*(<i\b[^>]*>[\s\S]*?<\/i>)/i); if (im) { on = im[1]; ic2 = ic.slice(im[0].length); } }
    if (!IZINLI_IC.test(ic2)) continue;
    const ici = m.index + m[0].indexOf('>') + 1 + (on ? ic.indexOf(on) + on.length : 0);
    A.push({ k: key, tur: 'metin', etiket: tag, deger: bicimeCevir(ic2), s: ici, e: m.index + m[0].length - ('</' + (m[1] || 'span') + '>').length, uzun: tag === 'p' || tag === 'figcaption' });
  }
  { const U = A.filter((x) => !['b', 'small'].includes(x.etiket)); for (let i = A.length - 1; i >= 0; i--) { const x = A[i]; if (['b', 'small'].includes(x.etiket) && U.some((y) => y.s <= x.s && y.e >= x.e)) A.splice(i, 1); } } // p/h içindeki kalın yazı ayrı alan olmaz
  // bağlantılar
  const reA = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  while ((m = reA.exec(blok))) {
    if (!disarda(m.index)) continue; const key = k('a'), hm = m[1].match(/\bhref="([^"]*)"/i); if (!hm) continue;
    const hs = m.index + 2 + m[1].indexOf(hm[0]) + 6, he = hs + hm[1].length;
    const ic = m[2], icS = m.index + m[0].indexOf('>') + 1, metinli = !/<(?!\/?(?:span|em|strong|b|i)\b)[a-z]/i.test(ic) && duzMetin(ic).length > 0;
    A.push({ k: key, tur: 'baglanti', href: hm[1].replace(/&amp;/g, '&'), deger: metinli ? duzMetin(ic) : null, hs, he, s: metinli ? icS : null, e: metinli ? icS + ic.length : null });
  }
  // görseller
  const reI = /<img\b([^>]*)>/gi;
  while ((m = reI.exec(blok))) {
    if (!disarda(m.index)) continue; const key = k('img'), sm = m[1].match(/\bsrc="([^"]*)"/i), am = m[1].match(/\balt="([^"]*)"/i); if (!sm) continue;
    A.push({ k: key, tur: 'gorsel', src: sm[1].replace(/&amp;/g, '&'), alt: am ? am[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&') : '', is: m.index, ie: m.index + m[0].length, at: m[1] });
  }
  return A.filter((x) => !(x.tur === 'baglanti' && /\btab=|javascript:/i.test(x.href)));
}
export const alanlarDisa = (blok) => alanlar(blok).map((x) => x.tur === 'metin' ? { k: x.k, tur: 'metin', etiket: x.etiket, deger: x.deger, uzun: x.uzun } : x.tur === 'baglanti' ? { k: x.k, tur: 'baglanti', href: x.href, deger: x.deger } : { k: x.k, tur: 'gorsel', src: x.src, alt: x.alt });

function alanUygula(blok, D) {
  if (!D || !Object.keys(D).length) return blok;
  const E = []; // [s, e, yeni]
  for (const x of alanlar(blok)) {
    const d = D[x.k]; if (!d || typeof d !== 'object') continue;
    if (x.tur === 'metin' && typeof d.t === 'string') E.push([x.s, x.e, bicim(d.t, x.uzun)]);
    if (x.tur === 'baglanti') { if (typeof d.h === 'string' && guvUrl(d.h)) E.push([x.hs, x.he, esc(guvUrl(d.h))]); if (typeof d.t === 'string' && x.s != null) E.push([x.s, x.e, esc(d.t)]); }
    if (x.tur === 'gorsel') { let at = x.at; if (typeof d.s === 'string' && guvUrl(d.s)) at = at.replace(/\bsrc="[^"]*"/i, 'src="' + esc(guvUrl(d.s)) + '"').replace(/\s(srcset|sizes)="[^"]*"/gi, ''); if (typeof d.a === 'string') at = /\balt="/i.test(at) ? at.replace(/\balt="[^"]*"/i, 'alt="' + esc(d.a) + '"') : at + ' alt="' + esc(d.a) + '"'; if (at !== x.at) E.push([x.is, x.ie, '<img' + at + '>']); }
  }
  E.sort((p, q) => q[0] - p[0]); let s = blok, son = Infinity;
  for (const [a, b, y] of E) { if (b > son) continue; s = s.slice(0, a) + y + s.slice(b); son = a; }
  return s;
}

// ---------- tema verisi ----------
export const VARSAYILAN = () => ({ surum: 1, genel: {}, bloklar: [] });
const BG_PAD = (b, x) => { const o = { gizli: !!x.gizli, gm: !!x.gm, gd: !!x.gd }; const bg = renk(x.bg); if (bg) o.bg = bg; if (b) { o.pad = sec(x.pad, ['yok', 'az', 'orta', 'cok'], 'orta'); o.gen = sec(x.gen, ['dar', 'normal', 'tam'], 'normal'); const rk = renk(x.yazi); if (rk) o.yazi = rk; } return o; };
const OGE = {
  banner: (o) => ({ gorsel: guvUrl(o.gorsel), mgorsel: guvUrl(o.mgorsel), baslik: metin(o.baslik, 120), alt: metin(o.alt, 240), dugme: metin(o.dugme, 40), link: guvUrl(o.link), konum: sec(o.konum, ['sol', 'orta', 'sag', 'alt', 'yok'], 'sol'), koyu: o.koyu !== false }),
  kategori: (o) => ({ gorsel: guvUrl(o.gorsel), ad: metin(o.ad, 60), alt: metin(o.alt, 120), link: guvUrl(o.link) }),
  sss: (o) => ({ s: metin(o.s, 240), c: metin(o.c, 2000) }),
  rozet: (o) => ({ ikon: sec(o.ikon, Object.keys(IKON), 'kargo'), baslik: metin(o.baslik, 60), alt: metin(o.alt, 120) }),
};
const AYAR = {
  banner: (a) => ({ baslik: metin(a.baslik, 120), alt: metin(a.alt, 240), duzen: sec(a.duzen, ['1', '2', '3', '4', 'slider'], '1'), oran: sec(a.oran, ['21/9', '16/9', '3/1', '4/3', '1/1', '3/4'], '16/9'), otomatik: !!a.otomatik, ogeler: (Array.isArray(a.ogeler) ? a.ogeler : []).slice(0, 12).map(OGE.banner) }),
  urun: (a) => ({ baslik: metin(a.baslik, 120), alt: metin(a.alt, 240), ust: metin(a.ust, 40), kaynak: sec(a.kaynak, ['elle', 'kategori', 'indirimli', 'yeni'], 'elle'), kategori: metin(a.kategori, 40), urunler: (Array.isArray(a.urunler) ? a.urunler : []).map((x) => String(x).replace(/[^a-z0-9-]/g, '').slice(0, 160)).filter(Boolean).slice(0, 24), adet: sayi(a.adet, 2, 24, 8), sutun: sayi(a.sutun, 2, 6, 4), tumu: metin(a.tumu, 40), tumu_link: guvUrl(a.tumu_link), stoktaki: a.stoktaki !== false }),
  kategori: (a) => ({ baslik: metin(a.baslik, 120), alt: metin(a.alt, 240), sutun: sayi(a.sutun, 2, 6, 4), stil: sec(a.stil, ['kart', 'yuvarlak', 'kapak'], 'kart'), ogeler: (Array.isArray(a.ogeler) ? a.ogeler : []).slice(0, 18).map(OGE.kategori) }),
  gorselmetin: (a) => ({ gorsel: guvUrl(a.gorsel), alt_metin: metin(a.alt_metin, 160), ust: metin(a.ust, 40), baslik: metin(a.baslik, 140), metin: metin(a.metin, 2000), dugme: metin(a.dugme, 40), link: guvUrl(a.link), yon: sec(a.yon, ['sol', 'sag'], 'sol') }),
  metin: (a) => ({ ust: metin(a.ust, 40), baslik: metin(a.baslik, 140), metin: metin(a.metin, 4000), hiza: sec(a.hiza, ['sol', 'orta'], 'sol'), dugme: metin(a.dugme, 40), link: guvUrl(a.link) }),
  duyuru: (a) => ({ metin: metin(a.metin, 200), link: guvUrl(a.link), dugme: metin(a.dugme, 40), renk: renk(a.renk) || '', yazi: renk(a.yazi) || '' }),
  video: (a) => ({ baslik: metin(a.baslik, 120), alt: metin(a.alt, 240), url: ytId(a.url) ? 'https://www.youtube.com/watch?v=' + ytId(a.url) : '', oran: sec(a.oran, ['16/9', '9/16', '4/3'], '16/9') }),
  sss: (a) => ({ baslik: metin(a.baslik, 120), alt: metin(a.alt, 240), ogeler: (Array.isArray(a.ogeler) ? a.ogeler : []).slice(0, 30).map(OGE.sss) }),
  rozet: (a) => ({ baslik: metin(a.baslik, 120), ogeler: (Array.isArray(a.ogeler) ? a.ogeler : []).slice(0, 6).map(OGE.rozet) }),
  bosluk: (a) => ({ yukseklik: sayi(a.yukseklik, 0, 200, 40), cizgi: !!a.cizgi }),
};
const alanTemizle = (D) => { const o = {}; for (const [k, v] of Object.entries(D || {}).slice(0, 200)) { if (!/^(h1|h2|h3|h4|p|b|small|figcaption|span|a|img):\d{1,3}$/.test(k) || !v || typeof v !== 'object') continue; const x = {}; if (typeof v.t === 'string') x.t = metin(v.t, 2000); if (typeof v.h === 'string' && guvUrl(v.h)) x.h = guvUrl(v.h); if (typeof v.s === 'string' && guvUrl(v.s)) x.s = guvUrl(v.s); if (typeof v.a === 'string') x.a = metin(v.a, 200); if (Object.keys(x).length) o[k] = x; } return o; };
export function temizle(t, sayfa = 'ana') {
  t = t && typeof t === 'object' ? t : {}; const g = t.genel || {};
  const genel = {}; for (const k of ['ana', 'vurgu', 'koyu']) if (renk(g[k])) genel[k] = renk(g[k]);
  if (g.kose != null && g.kose !== '') genel.kose = sayi(g.kose, 0, 32, 18);
  if (g.font) genel.font = sec(g.font, ['inter', 'sistem', 'georgia'], 'inter');
  if (g.bfont) genel.bfont = sec(g.bfont, ['fraunces', 'inter', 'sistem', 'georgia'], 'fraunces');
  if (Array.isArray(g.duyuru)) { const d = g.duyuru.slice(0, 3).map((x) => ({ metin: metin(x && x.metin, 160), link: guvUrl(x && x.link) })).filter((x) => x.metin); if (d.length) genel.duyuru = d; }
  const goruldu = new Set(), bloklar = [];
  for (const b of (Array.isArray(t.bloklar) ? t.bloklar : []).slice(0, MAX_BLOK)) {
    if (!b || typeof b !== 'object') continue; const id = String(b.id || ''); if (!/^(b\d{1,3}|n[a-z0-9]{4,16})$/.test(id) || goruldu.has(id)) continue; goruldu.add(id);
    if (id[0] === 'b') { bloklar.push({ id, tur: 'mevcut', ...BG_PAD(false, b), alanlar: alanTemizle(b.alanlar) }); continue; }
    if (!BLOK_TUR.includes(b.tur)) continue;
    const o = { id, tur: b.tur, ...BG_PAD(true, b), ayar: AYAR[b.tur](b.ayar || {}) };
    if (sayfa === 'kategori' || sayfa === 'urun') { const k = kosulTemizle(b.kosul); if (k) o.kosul = k; if (sayfa === 'urun' && b.yer === 'buy') o.yer = 'buy'; }
    bloklar.push(o);
  }
  const r = { surum: 1, genel, bloklar, not: metin(t.not, 80) || undefined };
  if (sayfa === 'kategori' || sayfa === 'urun') { const sa = sayfaAyarTemizle(sayfa, t.sayfa); if (sa) r.sayfa = sa; }
  return r;
}
// Blok koşulu (kategori/ürün sayfası): tüm sayfalarda ya da seçilen kategori(ler)de / ürün(ler)de
const katAnahtar = (x) => String(x || '').replace(/[\u0000-\u001f<>"]/g, '').slice(0, 120);
function kosulTemizle(k) {
  if (!k || typeof k !== 'object' || !['kategori', 'urun'].includes(k.tur)) return null;
  const kat = (Array.isArray(k.kat) ? k.kat : []).map(katAnahtar).filter(Boolean).slice(0, 40), urun = (Array.isArray(k.urun) ? k.urun : []).map((x) => String(x).replace(/[^a-z0-9-]/g, '').slice(0, 160)).filter(Boolean).slice(0, 40);
  return k.tur === 'kategori' ? (kat.length ? { tur: 'kategori', kat } : null) : (urun.length || kat.length ? { tur: 'urun', urun, kat } : null);
}
const KAT_SIRA = ['oner', 'cok', 'puan', 'ucuz', 'pahali'];
function sayfaAyarTemizle(sayfa, a) {
  a = a && typeof a === 'object' ? a : {}; const o = {};
  if (sayfa === 'kategori') { if ([3, 4, 5].includes(+a.masa)) o.masa = +a.masa; if ([1, 2].includes(+a.tel)) o.tel = +a.tel; if ([20, 24, 36, 48].includes(+a.adet)) o.adet = +a.adet; if (KAT_SIRA.includes(a.sira)) o.sira = a.sira; }
  if (sayfa === 'urun') {
    if (Array.isArray(a.minis)) o.minis = a.minis.slice(0, 4).map((x) => ({ b: metin(x && x.b, 40), t: metin(x && x.t, 80) })).filter((x) => x.b || x.t);
    if (a.minis_gizli) o.minis_gizli = true;
  }
  if (a.sabit && typeof a.sabit === 'object') { const L = SABIT[sayfa] || [], S = {}; for (const d of L) if (typeof a.sabit[d.k] === 'string' && a.sabit[d.k].trim()) S[d.k] = metin(a.sabit[d.k], d.n || 120); if (Object.keys(S).length) o.sabit = S; }
  return Object.keys(o).length ? o : null;
}

// ---------- blok çizimi ----------
const IKON = {
  kargo: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  guvenli: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  destek: '<path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/>',
  takvim: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4m6-4v4"/>',
  iade: '<path d="M4 12a8 8 0 1 0 3-6.3"/><path d="M4 4v4h4"/>',
  yaprak: '<path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15"/><path d="M5 19c3-4 6-7 10-9"/>',
  yildiz: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  kutu: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
};
const hd = (a) => (a.ust || a.baslik || a.alt) ? `<div class="tm-hd">${a.ust ? `<span class="tm-ust">${esc(a.ust)}</span>` : ''}${a.baslik ? `<h2>${bicim(a.baslik)}</h2>` : ''}${a.alt ? `<p>${bicim(a.alt)}</p>` : ''}</div>` : '';
const dugme = (y, l, cls = 'tm-btn') => y && l ? `<a class="${cls}" href="${esc(l)}">${esc(y)}</a>` : '';
function bannerCiz(a) {
  const L = a.ogeler.filter((o) => o.gorsel || o.baslik); if (!L.length) return '';
  const oge = (o, i) => { const ic = `<picture>${o.mgorsel ? `<source media="(max-width:700px)" srcset="${esc(o.mgorsel)}">` : ''}${o.gorsel ? `<img src="${esc(o.gorsel)}" alt="${esc(o.baslik || '')}" loading="${i ? 'lazy' : 'eager'}" decoding="async">` : ''}</picture>${o.konum !== 'yok' && (o.baslik || o.alt || o.dugme) ? `<div class="tm-bm tm-k-${o.konum}${o.koyu ? ' tm-koyu' : ''}">${o.baslik ? `<b>${bicim(o.baslik)}</b>` : ''}${o.alt ? `<span>${bicim(o.alt)}</span>` : ''}${o.dugme ? `<i class="tm-btn">${esc(o.dugme)}</i>` : ''}</div>` : ''}`;
    return o.link ? `<a class="tm-bo" href="${esc(o.link)}">${ic}</a>` : `<div class="tm-bo">${ic}</div>`; };
  if (a.duzen === 'slider') return hd(a) + `<div class="tm-sl" data-oto="${a.otomatik ? 1 : 0}" style="--oran:${a.oran}"><div class="tm-slr">${L.map(oge).join('')}</div>${L.length > 1 ? `<button type="button" class="tm-sp" aria-label="Önceki">‹</button><button type="button" class="tm-sn" aria-label="Sonraki">›</button><div class="tm-sd">${L.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>` : ''}</div>`;
  return hd(a) + `<div class="tm-bg tm-c${a.duzen}" style="--oran:${a.oran}">${L.map(oge).join('')}</div>`;
}
function urunListe(a, BASE, K) {
  if (!BASE || !K) return [];
  const tum = () => [...new Set([...Object.keys(BASE.urun || {}), ...Object.keys(K).filter((s) => K[s] && K[s].yeni)])];
  let S = a.kaynak === 'elle' ? a.urunler : a.kaynak === 'yeni' ? Object.keys(K).filter((s) => K[s] && K[s].yeni).reverse() : tum();
  const U = []; for (const s of S) { const u = urunDisa(s, BASE, K); if (!u || !u.active || !u.variants || !u.variants.length) continue;
    const v = u.variants.find((x) => x.in_stock) || u.variants[0], ok = u.variants.some((x) => x.in_stock);
    if (a.kaynak === 'kategori' && (!a.kategori || u.category !== a.kategori)) continue;
    if (a.kaynak === 'indirimli' && !(v.list_price > v.price)) continue;
    if (a.stoktaki && a.kaynak !== 'elle' && !ok) continue;
    U.push({ s, ad: u.name, img: u.image, fiyat: v.price, eski: v.list_price > v.price ? v.list_price : null, ok }); if (U.length >= (a.kaynak === 'elle' ? 24 : a.adet)) break; }
  return U;
}
function urunCiz(a, BASE, K) {
  const U = urunListe(a, BASE, K);
  const kart = (u) => `<a class="tm-uk" href="/${esc(u.s)}"><span class="tm-ug">${u.img ? `<img src="${esc(u.img)}" alt="${esc(u.ad)}" loading="lazy" decoding="async">` : ''}${!u.ok ? '<em>Tükendi</em>' : u.eski ? `<em class="i">%${Math.round((1 - u.fiyat / u.eski) * 100)}</em>` : ''}</span><b>${esc(u.ad)}</b><span class="tm-uf">${tl(u.fiyat)}${u.eski ? ` <s>${tl(u.eski)}</s>` : ''}</span></a>`;
  const meta = { k: a.kaynak, c: a.kategori, n: a.adet, st: a.stoktaki ? 1 : 0, s: a.kaynak === 'elle' ? a.urunler : U.map((u) => u.s) };
  return `<div class="tm-hdr">${hd(a)}${dugme(a.tumu, a.tumu_link, 'tm-tumu')}</div><div class="tm-ur" style="--sut:${a.sutun}" data-tm-urun="${esc(JSON.stringify(meta))}">${U.map(kart).join('')}</div>`;
}
const kategoriCiz = (a) => { const L = a.ogeler.filter((o) => o.ad); if (!L.length) return ''; return hd(a) + `<div class="tm-kt tm-kt-${a.stil}" style="--sut:${a.sutun}">${L.map((o) => `<a href="${esc(o.link || '#')}"><span class="tm-kg">${o.gorsel ? `<img src="${esc(o.gorsel)}" alt="${esc(o.ad)}" loading="lazy" decoding="async">` : ''}</span><span class="tm-km"><b>${esc(o.ad)}</b>${o.alt ? `<small>${esc(o.alt)}</small>` : ''}</span></a>`).join('')}</div>`; };
const gmCiz = (a) => `<div class="tm-gm tm-gm-${a.yon}"><div class="tm-gmg">${a.gorsel ? `<img src="${esc(a.gorsel)}" alt="${esc(a.alt_metin || a.baslik || '')}" loading="lazy" decoding="async">` : ''}</div><div class="tm-gmt">${a.ust ? `<span class="tm-ust">${esc(a.ust)}</span>` : ''}${a.baslik ? `<h2>${bicim(a.baslik)}</h2>` : ''}${a.metin ? a.metin.split(/\n{2,}/).map((p) => `<p>${bicim(p, true)}</p>`).join('') : ''}${dugme(a.dugme, a.link)}</div></div>`;
const metinCiz = (a) => `<div class="tm-mt tm-h-${a.hiza}">${a.ust ? `<span class="tm-ust">${esc(a.ust)}</span>` : ''}${a.baslik ? `<h2>${bicim(a.baslik)}</h2>` : ''}${a.metin ? a.metin.split(/\n{2,}/).map((p) => `<p>${bicim(p, true)}</p>`).join('') : ''}${dugme(a.dugme, a.link)}</div>`;
const duyuruCiz = (a) => a.metin ? `<div class="tm-dy"${a.renk || a.yazi ? ` style="${a.renk ? 'background:' + a.renk + ';' : ''}${a.yazi ? 'color:' + a.yazi : ''}"` : ''}><span>${bicim(a.metin)}</span>${a.link && a.dugme ? `<a href="${esc(a.link)}">${esc(a.dugme)} →</a>` : ''}</div>` : '';
const videoCiz = (a) => { const id = ytId(a.url); if (!id) return ''; return hd(a) + `<div class="tm-vd" style="--oran:${a.oran}"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="${esc(a.baslik || 'Video')}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>`; };
const sssCiz = (a) => { const L = a.ogeler.filter((o) => o.s && o.c); if (!L.length) return ''; return hd(a) + `<div class="tm-ss">${L.map((o) => `<details><summary>${esc(o.s)}</summary><div>${o.c.split(/\n{2,}/).map((p) => `<p>${bicim(p, true)}</p>`).join('')}</div></details>`).join('')}</div>`; };
const rozetCiz = (a) => { const L = a.ogeler.filter((o) => o.baslik); if (!L.length) return ''; return (a.baslik ? hd({ baslik: a.baslik }) : '') + `<div class="tm-rz" style="--sut:${Math.min(4, L.length)}">${L.map((o) => `<div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IKON[o.ikon]}</svg><span><b>${esc(o.baslik)}</b>${o.alt ? `<small>${esc(o.alt)}</small>` : ''}</span></div>`).join('')}</div>`; };
const boslukCiz = (a) => `<div class="tm-bs" style="height:${a.yukseklik}px">${a.cizgi ? '<hr>' : ''}</div>`;
export function blokCiz(b, BASE, K) {
  const a = b.ayar || {};
  const ic = b.tur === 'banner' ? bannerCiz(a) : b.tur === 'urun' ? urunCiz(a, BASE, K) : b.tur === 'kategori' ? kategoriCiz(a) : b.tur === 'gorselmetin' ? gmCiz(a) : b.tur === 'metin' ? metinCiz(a) : b.tur === 'duyuru' ? duyuruCiz(a) : b.tur === 'video' ? videoCiz(a) : b.tur === 'sss' ? sssCiz(a) : b.tur === 'rozet' ? rozetCiz(a) : b.tur === 'bosluk' ? boslukCiz(a) : '';
  if (!ic) return '';
  const st = (b.bg ? 'background:' + b.bg + ';' : '') + (b.yazi ? 'color:' + b.yazi + ';' : '');
  return `<section class="tm-b tm-${b.tur} tm-p-${b.pad || 'orta'}${b.gm ? ' tm-gm-m' : ''}${b.gd ? ' tm-gm-d' : ''}" data-tb="${b.id}"${st ? ` style="${st}"` : ''}><div class="tm-w tm-w-${b.gen || 'normal'}">${ic}</div></section>`;
}
function mevcutCiz(p, b) {
  let h = alanUygula(p.html, b && b.alanlar);
  const cls = (b && b.gm ? ' tm-gm-m' : '') + (b && b.gd ? ' tm-gm-d' : ''), st = b && b.bg ? 'background:' + b.bg + ';' : '';
  h = h.replace(/^<([a-zA-Z0-9-]+)\b([^>]*?)(\/?)>/, (m0, tag, at, sl) => {
    let a = at;
    if (cls) a = /\bclass="/.test(a) ? a.replace(/\bclass="([^"]*)"/, (x, c) => `class="${c}${cls}"`) : a + ` class="${cls.trim()}"`;
    if (st) a = /\bstyle="/.test(a) ? a.replace(/\bstyle="([^"]*)"/, (x, c) => `style="${c.replace(/;?\s*$/, ';')}${st}"`) : a + ` style="${st}"`;
    return `<${tag}${a} data-tb="${p.id}"${sl}>`;
  });
  return h;
}

// ---------- stiller ----------
const CSS = `.tm-b{position:relative}.tm-p-yok{padding:0}.tm-p-az{padding:20px 0}.tm-p-orta{padding:48px 0}.tm-p-cok{padding:80px 0}
.tm-w{max-width:1320px;margin:0 auto;padding:0 24px}.tm-w-dar{max-width:880px}.tm-w-tam{max-width:none;padding:0}
.tm-hd{margin:0 0 22px}.tm-hd h2,.tm-gmt h2,.tm-mt h2{font-family:var(--tm-bf,Fraunces,Georgia,serif);font-size:clamp(24px,3vw,36px);line-height:1.12;margin:0;color:inherit}.tm-b:not([style*="color"]) .tm-hd h2,.tm-b:not([style*="color"]) .tm-gmt h2,.tm-b:not([style*="color"]) .tm-mt h2{color:var(--g-dd,#0a2e16)}
.tm-hd p{margin:8px 0 0;color:var(--muted,#5d685f);font-size:16px}.tm-ust{display:block;font-size:12px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--o-d,#c86f00);margin-bottom:6px}
.tm-btn{display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 24px;border-radius:999px;background:var(--g,#1d6b34);color:#fff!important;font-weight:600;font-style:normal;text-decoration:none;margin-top:14px}.tm-btn:hover{background:var(--g-d,#0f4220)}
.tm-hdr{display:flex;justify-content:space-between;align-items:end;gap:16px;flex-wrap:wrap}.tm-hdr .tm-hd{margin-bottom:22px}.tm-tumu{font-weight:700;color:var(--g,#1d6b34);margin-bottom:24px;white-space:nowrap}
.tm-bg{display:grid;gap:16px}.tm-c1{grid-template-columns:1fr}.tm-c2{grid-template-columns:repeat(2,minmax(0,1fr))}.tm-c3{grid-template-columns:repeat(3,minmax(0,1fr))}.tm-c4{grid-template-columns:repeat(4,minmax(0,1fr))}
.tm-bo{position:relative;display:block;border-radius:var(--r,18px);overflow:hidden;background:var(--sand,#eef1ec);aspect-ratio:var(--oran);color:#fff;text-decoration:none}.tm-w-tam .tm-bo{border-radius:0}
.tm-bo picture,.tm-bo img{display:block;width:100%;height:100%}.tm-bo img{object-fit:cover;transition:transform .4s}a.tm-bo:hover img{transform:scale(1.03)}
.tm-bm{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;gap:6px;padding:clamp(16px,4vw,48px);max-width:640px}.tm-bm b{font-family:var(--tm-bf,Fraunces,Georgia,serif);font-size:clamp(20px,3vw,40px);line-height:1.1}.tm-bm span{font-size:clamp(14px,1.5vw,17px);opacity:.95}.tm-bm .tm-btn{align-self:flex-start}
.tm-k-orta{max-width:none;align-items:center;text-align:center}.tm-k-orta .tm-btn{align-self:center}.tm-k-sag{left:auto;right:0;align-items:flex-end;text-align:right}.tm-k-sag .tm-btn{align-self:flex-end}.tm-k-alt{justify-content:flex-end;max-width:none}
.tm-koyu{background:linear-gradient(90deg,rgba(0,0,0,.55),rgba(0,0,0,.05) 75%)}.tm-k-sag.tm-koyu{background:linear-gradient(270deg,rgba(0,0,0,.55),rgba(0,0,0,.05) 75%)}.tm-k-orta.tm-koyu{background:rgba(0,0,0,.35)}.tm-k-alt.tm-koyu{background:linear-gradient(0deg,rgba(0,0,0,.6),rgba(0,0,0,0) 65%)}
.tm-c3 .tm-bm b,.tm-c4 .tm-bm b{font-size:clamp(17px,1.8vw,24px)}
.tm-sl{position:relative}.tm-slr{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;gap:0;border-radius:var(--r,18px)}.tm-slr::-webkit-scrollbar{display:none}.tm-slr>.tm-bo{flex:0 0 100%;scroll-snap-align:start;border-radius:0}
.tm-sp,.tm-sn{position:absolute;top:50%;transform:translateY(-50%);width:42px;height:42px;border-radius:50%;border:0;background:rgba(255,255,255,.9);color:#17201a;font-size:26px;line-height:1;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.15)}.tm-sp{left:12px}.tm-sn{right:12px}
.tm-sd{position:absolute;left:0;right:0;bottom:12px;display:flex;justify-content:center;gap:6px;pointer-events:none}.tm-sd i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.55)}.tm-sd i.on{background:#fff;width:22px;border-radius:4px}
.tm-ur{display:grid;grid-template-columns:repeat(var(--sut),minmax(0,1fr));gap:18px}.tm-uk{display:flex;flex-direction:column;gap:6px;background:#fff;border:1px solid var(--line,#e3e7e1);border-radius:var(--r,18px);overflow:hidden;padding-bottom:14px;color:var(--ink,#17201a);text-decoration:none}.tm-uk:hover{box-shadow:0 10px 30px -14px rgba(0,0,0,.25)}
.tm-ug{position:relative;display:block;aspect-ratio:1;background:var(--cream,#f5f7f4)}.tm-ug img{width:100%;height:100%;object-fit:contain}.tm-ug em{position:absolute;left:10px;top:10px;font-style:normal;font-size:12px;font-weight:700;background:#475569;color:#fff;border-radius:999px;padding:3px 9px}.tm-ug em.i{background:var(--o,#f08a00)}
.tm-uk b{font-weight:600;font-size:14.5px;line-height:1.35;padding:0 14px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:39px}.tm-uf{padding:0 14px;font-weight:700;color:var(--g-dd,#0a2e16)}.tm-uf s{color:var(--muted,#5d685f);font-weight:500;font-size:13px;margin-left:4px}
.tm-kt{display:grid;grid-template-columns:repeat(var(--sut),minmax(0,1fr));gap:16px}.tm-kt a{display:flex;flex-direction:column;gap:10px;color:var(--ink,#17201a);text-decoration:none}.tm-kg{display:block;aspect-ratio:1;border-radius:var(--r,18px);overflow:hidden;background:var(--sand,#eef1ec)}.tm-kg img{width:100%;height:100%;object-fit:cover;transition:transform .3s}.tm-kt a:hover img{transform:scale(1.04)}
.tm-km b{display:block;font-weight:700;font-size:15.5px}.tm-km small{color:var(--muted,#5d685f);font-size:13px}.tm-kt-yuvarlak .tm-kg{border-radius:50%}.tm-kt-yuvarlak a{text-align:center}
.tm-kt-kapak a{position:relative}.tm-kt-kapak .tm-kg{aspect-ratio:4/5}.tm-kt-kapak .tm-km{position:absolute;left:0;right:0;bottom:0;padding:16px;color:#fff;background:linear-gradient(0deg,rgba(0,0,0,.6),transparent);border-radius:0 0 var(--r,18px) var(--r,18px)}.tm-kt-kapak .tm-km small{color:#fff;opacity:.9}
.tm-gm{display:grid;grid-template-columns:1fr 1fr;gap:clamp(20px,4vw,56px);align-items:center}.tm-gm-sag .tm-gmg{order:2}.tm-gmg img{width:100%;border-radius:var(--r,18px);display:block}.tm-gmt p,.tm-mt p{font-size:16.5px;line-height:1.65;margin:12px 0 0}
.tm-mt{max-width:820px}.tm-h-orta{margin:0 auto;text-align:center}
.tm-dy{display:flex;justify-content:center;align-items:center;gap:14px;flex-wrap:wrap;background:var(--g-s,#eef5e8);color:var(--g-dd,#0a2e16);border-radius:var(--r,18px);padding:14px 20px;font-weight:600;text-align:center}.tm-w-tam .tm-dy{border-radius:0}.tm-dy a{text-decoration:underline;font-weight:700;color:inherit}
.tm-vd{position:relative;aspect-ratio:var(--oran);border-radius:var(--r,18px);overflow:hidden;background:#000;max-height:80vh;margin:0 auto}.tm-vd iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.tm-ss{display:grid;gap:10px;max-width:900px}.tm-ss details{background:#fff;border:1px solid var(--line,#e3e7e1);border-radius:14px;padding:0 18px}.tm-ss summary{cursor:pointer;font-weight:600;padding:16px 0;list-style:none;display:flex;justify-content:space-between;gap:12px;color:var(--ink,#17201a)}.tm-ss summary::after{content:"+";font-size:20px;line-height:1;color:var(--g,#1d6b34)}.tm-ss details[open] summary::after{content:"−"}.tm-ss details div{padding:0 0 14px;color:var(--muted,#5d685f)}.tm-ss p{margin:0 0 8px}
.tm-rz{display:grid;grid-template-columns:repeat(var(--sut),minmax(0,1fr));gap:14px}.tm-rz>div{display:flex;gap:12px;align-items:center;background:var(--cream,#f5f7f4);border-radius:var(--r,18px);padding:16px}.tm-rz svg{width:30px;height:30px;flex:none;color:var(--g,#1d6b34)}.tm-rz b{display:block;font-size:14.5px}.tm-rz small{color:var(--muted,#5d685f);font-size:13px}
.tm-yer{border:2px dashed #93c5fd;background:#f8fbff;color:#1d4ed8;border-radius:14px;padding:26px;text-align:center;font:600 14px/1.4 system-ui,sans-serif}
.tm-bs hr{border:0;border-top:1px solid var(--line,#e3e7e1);margin:0;position:relative;top:50%}
@media(max-width:900px){.tm-c3,.tm-c4{grid-template-columns:repeat(2,minmax(0,1fr))}.tm-ur,.tm-kt{grid-template-columns:repeat(min(var(--sut),3),minmax(0,1fr))}.tm-rz{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:700px){.tm-w{padding:0 16px}.tm-w-tam{padding:0}.tm-c2,.tm-c3{grid-template-columns:1fr}.tm-c4{grid-template-columns:repeat(2,minmax(0,1fr))}.tm-ur,.tm-kt{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.tm-gm{grid-template-columns:1fr}.tm-gm-sag .tm-gmg{order:0}.tm-rz{grid-template-columns:1fr}.tm-p-orta{padding:32px 0}.tm-p-cok{padding:52px 0}.tm-gm-m{display:none!important}.tm-sp,.tm-sn{display:none}.tm-bm{max-width:none}.tm-c1 .tm-bo,.tm-sl .tm-bo{aspect-ratio:var(--moran,var(--oran))}}
@media(min-width:701px){.tm-gm-d{display:none!important}}`;
// Sitenin kendi kart tasarımı varsa (Tohum Express: card(), URUN) ürün rafı onunla yeniden çizilir; slider düğmeleri
const SITE_JS = `(function(){document.querySelectorAll('.tm-sl').forEach(function(s){var r=s.querySelector('.tm-slr'),d=s.querySelectorAll('.tm-sd i'),n=r.children.length,i=0;if(n<2)return;var git=function(k){i=(k+n)%n;r.scrollTo({left:r.clientWidth*i,behavior:'smooth'})};r.addEventListener('scroll',function(){var k=Math.round(r.scrollLeft/Math.max(1,r.clientWidth));if(k!==i){i=k}d.forEach(function(x,j){x.classList.toggle('on',j===k)})},{passive:true});var p=s.querySelector('.tm-sp'),q=s.querySelector('.tm-sn');p&&(p.onclick=function(){git(i-1)});q&&(q.onclick=function(){git(i+1)});if(s.dataset.oto==='1'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){var t=setInterval(function(){if(!document.hidden)git(i+1)},5500);s.addEventListener('pointerdown',function(){clearInterval(t)},{once:true})}});
var dene=function(){if(typeof card!=='function'||typeof URUN==='undefined')return;document.querySelectorAll('[data-tm-urun]').forEach(function(el){try{var m=JSON.parse(el.getAttribute('data-tm-urun')),L=m.s||[];var G=window.GIZLI_U||{};if(m.k==='kategori'&&typeof katOfA==='function'){L=Object.keys(URUN).filter(function(s){return !G[s]&&katOfA(s)===m.c})}else if(m.k==='indirimli'){L=Object.keys(URUN).filter(function(s){return !G[s]&&URUN[s][3]>URUN[s][2]})}if(m.k!=='elle'){if(m.st)L=L.filter(function(s){return URUN[s]&&URUN[s][4]});L=L.slice(0,m.n)}var h=L.filter(function(s){return URUN[s]}).map(function(s){return card(s)}).join('');if(h){el.innerHTML=h;el.classList.add('tm-site')}}catch(e){}})};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',dene);else dene()})();`;
const SITE_CSS2 = `.tm-ur.tm-site{gap:18px}@media(max-width:700px){.tm-ur.tm-site{gap:12px}}`;
// Önizleme (panel iframe'i): bölüme tıklayınca panele bildirir, bağlantılar gezinmez
const ONIZLE_JS = `(function(){var st=document.createElement('style');st.textContent='[data-tb]{cursor:pointer;transition:outline-color .1s}[data-tb]:hover{outline:2px dashed rgba(37,99,235,.55);outline-offset:-2px}[data-tb].tm-secili{outline:2px solid #2563eb;outline-offset:-2px}.tm-onz{position:fixed;left:12px;bottom:12px;z-index:2147483000;background:#111827;color:#fff;font:600 12px/1 system-ui,sans-serif;padding:8px 12px;border-radius:999px;opacity:.85;pointer-events:none}';document.head.appendChild(st);if(window.top===window){var b=document.createElement('div');b.className='tm-onz';b.textContent='Taslak önizleme';document.body.appendChild(b);}
document.addEventListener('click',function(e){var a=e.target.closest('a,button,form');var t=e.target.closest('[data-tb]');if(a&&!(a.closest('.tm-sl')&&a.tagName==='BUTTON')&&!(a.tagName==='SUMMARY'))e.preventDefault();if(t){e.preventDefault();try{parent.postMessage({tema:'sec',id:t.getAttribute('data-tb')},location.origin)}catch(x){}}},true);document.addEventListener('submit',function(e){e.preventDefault()},true);
addEventListener('message',function(e){if(e.origin!==location.origin||!e.data||!e.data.tema)return;if(e.data.tema==='vurgula'){document.querySelectorAll('.tm-secili').forEach(function(x){x.classList.remove('tm-secili')});var el=e.data.id&&document.querySelector('[data-tb="'+e.data.id+'"]');if(el){el.classList.add('tm-secili');if(e.data.kaydir)el.scrollIntoView({block:'center',behavior:'smooth'})}}});
try{var y=sessionStorage.getItem('tmY');if(y)addEventListener('load',function(){scrollTo(0,+y)});addEventListener('scroll',function(){sessionStorage.setItem('tmY',scrollY)},{passive:true})}catch(x){}try{parent.postMessage({tema:'hazir'},location.origin)}catch(x){}})();`;

function genelCss(g) {
  if (!g) return ''; let s = '';
  const v = []; if (g.ana) v.push('--g:' + g.ana, '--g-d:' + koyulas(g.ana, .25), '--g-dd:' + koyulas(g.ana, .55), '--g-s:' + acilas(g.ana, .9));
  if (g.vurgu) v.push('--o:' + g.vurgu, '--o-d:' + koyulas(g.vurgu, .2), '--o-s:' + acilas(g.vurgu, .9));
  if (g.koyu) v.push('--g-dd:' + g.koyu);
  if (g.kose != null) v.push('--r:' + g.kose + 'px');
  const F = { inter: 'Inter,system-ui,sans-serif', sistem: 'system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif', georgia: 'Georgia,"Times New Roman",serif', fraunces: 'Fraunces,Georgia,serif' };
  if (g.bfont) v.push('--tm-bf:' + F[g.bfont]);
  if (v.length) s += ':root{' + v.join(';') + '}';
  if (g.font && g.font !== 'inter') s += 'body{font-family:' + F[g.font] + '}';
  if (g.bfont && g.bfont !== 'fraunces') s += '.serif{font-family:' + F[g.bfont] + '!important}';
  return s;
}
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (r) => '#' + r.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
const koyulas = (h, k) => hex(hx(h).map((x) => x * (1 - k)));
const acilas = (h, k) => hex(hx(h).map((x) => x + (255 - x) * k));

// ---------- sabit yazılar (kategori/ürün şablonundaki, sayfa betiğinin değiştirmediği yazılar) ----------
// bag: yazının bulunduğu bölgeyi gösteren benzersiz parça; re: yazıyı yakalayan ifade (1. grup = yazı). Sayfada bulunmayan tanım panelde gösterilmez.
const SABIT = {
  urun: [
    { k: 'hemen', ad: '“Hemen al” düğmesi', bag: 'class="row2"', re: /<button class="now2">([^<]{1,60})<\/button>/, n: 40 },
    { k: 'more2', ad: 'Rehbere inen bağlantı yazısı', bag: 'class="qlinks"', re: /<a class="more2"[^>]*>([^<]{1,120})<\/a>/ },
    { k: 'eyb_ekim', ad: 'Rehber bölümünün üst yazısı', bag: 'id="ekim"', re: /<span class="eyb"[^>]*>([^<]{1,60})<\/span>/, n: 60 },
    { k: 'eyb_about', ad: '“Ürün hakkında” üst yazısı', bag: 'class="blk about"', re: /<span class="eyb"[^>]*>([^<]{1,60})<\/span>/, n: 60 },
    { k: 'ozet', ad: 'Ürün özeti kutusu başlığı', bag: 'class="side-box"', re: /<h3>([^<]{1,60})<\/h3>/, n: 60 },
    { k: 'faq_h2', ad: 'Sık sorulanlar başlığı', bag: 'class="blk faq"', re: /<h2 class="serif">([^<]{1,80})<\/h2>/, n: 80 },
    { k: 'faq_p', ad: 'Sık sorulanlar açıklaması', bag: 'class="blk faq"', re: /<\/h2><p>([^<]{1,240})<\/p>/, n: 240 },
  ],
  kategori: [
    { k: 'filtre', ad: 'Filtre paneli başlığı', bag: 'class="fhead"', re: /<b>([^<]{1,40})<\/b>/, n: 40 },
    { k: 's_oner', ad: 'Sıralama: Önerilen', bag: 'id="sort"', re: /<option value="oner">([^<]{1,40})<\/option>/, n: 40 },
    { k: 's_cok', ad: 'Sıralama: Çok satanlar', bag: 'id="sort"', re: /<option value="cok">([^<]{1,40})<\/option>/, n: 40 },
    { k: 's_puan', ad: 'Sıralama: En yüksek puan', bag: 'id="sort"', re: /<option value="puan">([^<]{1,40})<\/option>/, n: 40 },
    { k: 's_ucuz', ad: 'Sıralama: Fiyat artan', bag: 'id="sort"', re: /<option value="ucuz">([^<]{1,40})<\/option>/, n: 40 },
    { k: 's_pahali', ad: 'Sıralama: Fiyat azalan', bag: 'id="sort"', re: /<option value="pahali">([^<]{1,40})<\/option>/, n: 40 },
  ],
};
function sabitBul(html, d) { const i = html.indexOf(d.bag); if (i < 0) return null; const p = html.slice(i, i + 6000), m = p.match(d.re); if (!m) return null; const s = i + m.index + m[0].indexOf(m[1]); return { s, e: s + m[1].length, deger: duzMetin(m[1]) }; }
export const sabitlerDisa = (html, sayfa) => (SABIT[sayfa] || []).map((d) => { const x = sabitBul(html, d); return x ? { k: d.k, ad: d.ad, deger: x.deger, n: d.n || 120 } : null; }).filter(Boolean);
// Bir öğenin bitişini bul (i: açılış etiketinin başı) → kapanış etiketinin sonu
function ogeSonu(h, i) { const re = TAGRE(); re.lastIndex = i; let d = 0, m; while ((m = re.exec(h))) { if (!m[2]) continue; const ad = m[2].toLowerCase(); if (BOS.has(ad) || m[3]) { if (d === 0) return m.index + m[0].length; continue; } if (!m[1]) d++; else { d--; if (d <= 0) return m.index + m[0].length; } } return -1; }
const icBas = (h, i) => h.indexOf('>', i) + 1; // açılış etiketinin hemen sonrası
const icSon = (h, e) => h.lastIndexOf('</', e - 1); // kapanış etiketinin başı
function sayfaAyarUygula(h, sayfa, A) {
  if (!A) return h;
  if (A.sabit) { const E = []; for (const d of SABIT[sayfa] || []) { if (!A.sabit[d.k]) continue; const x = sabitBul(h, d); if (x) E.push([x.s, x.e, esc(A.sabit[d.k])]); } E.sort((a, b) => b[0] - a[0]); for (const [a, b, y] of E) h = h.slice(0, a) + y + h.slice(b); }
  if (sayfa === 'kategori') {
    let css = '';
    if (A.masa) css += `@media(min-width:1101px){#grid.grid3{grid-template-columns:repeat(${A.masa},minmax(0,1fr))!important}}`;
    if (A.tel) css += `@media(max-width:860px){#grid.grid3{grid-template-columns:repeat(${A.tel},minmax(0,1fr))!important}}`;
    if (css) h = h.replace('</head>', `<style id="temaKat">${css}</style>\n</head>`);
    if (A.adet) h = h.replace('const ADET = 20;', 'const ADET = ' + A.adet + ';');
    if (A.sira && A.sira !== 'oner') h = h.replace(new RegExp('(<select id="sort"[^>]*>[\\s\\S]{0,600}?)<option value="' + A.sira + '">'), '$1<option value="' + A.sira + '" selected>');
  }
  if (sayfa === 'urun' && (A.minis || A.minis_gizli)) {
    const i = h.indexOf('<div class="minis">'); const e = i >= 0 ? ogeSonu(h, i) : -1;
    if (e > 0) h = h.slice(0, i) + (A.minis_gizli || !A.minis.length ? '' : `<div class="minis">${A.minis.map((x) => `<div>${x.b ? `<b>${esc(x.b)}</b> ` : ''}${esc(x.t)}</div>`).join('')}</div>`) + h.slice(e);
  }
  return h;
}

// ---------- site geneli (üst bilgi, menüler, alt bilgi) ----------
const hrefHam = (a) => { const m = a.match(/\bhref="([^"]*)"/i); return m ? m[1].replace(/&amp;/g, '&') : ''; };
// eşleştirme anahtarı: sayfadan sayfaya yazımı değişen bağlantılar aynı sayılır (ana sayfada "#planla", diğerlerinde "/#planla")
const hrefAl = (a) => hrefHam(a).replace(/^\/(?=#)/, '');
// Bir listenin (<ul>…</ul>) üst düzey <li> öğeleri → [{h, ad, html}]; anahtar h (aynı adres ikinciyse "~2")
function liListe(h, ulS) {
  const ulE = ogeSonu(h, ulS); if (ulE < 0) return null; const a = icBas(h, ulS), e = icSon(h, ulE), say = {};
  const L = ustOgeler(h, a, e).filter((x) => x.ad === 'li').map((x) => { const li = h.slice(x.s, x.e), am = li.match(/<a\b[^>]*>([\s\S]*?)(?:<svg|<\/a>)/i); let k = am ? hrefAl(am[0]) : ''; say[k] = (say[k] || 0) + 1; if (say[k] > 1) k += '~' + say[k]; return { h: k, ad: am ? duzMetin(am[1]) : duzMetin(li), html: li }; });
  return { L, a, e, ulE };
}
const hrefDegis = (t, link) => link ? t.replace(/(<a\b[^>]*?\bhref=")[^"]*(")/, (m0, a, b) => a + esc(link) + b) : t;
const liAdDegis = (li, ad) => li.replace(/(<a\b[^>]*>)([\s\S]*?)(<svg|<\/a>)/i, (m0, a, ic, son) => a + esc(ad) + son);
function listeUygula(h, ulS, M, yeniLi) { // M: [{h, ad, gizli, yeni, link}] istenen sıra
  const R = liListe(h, ulS); if (!R || !Array.isArray(M) || !M.length) return h;
  const P = new Map(R.L.map((x) => [x.h, x])), gor = new Set(), out = [];
  for (const m of M) { if (m.yeni) { if (!m.gizli && m.ad && m.link) out.push(yeniLi(m)); continue; } const x = P.get(m.h); if (!x || gor.has(m.h)) continue; gor.add(m.h); if (m.gizli) continue; out.push(hrefDegis(m.ad && m.ad !== x.ad ? liAdDegis(x.html, m.ad) : x.html, m.link)); }
  R.L.forEach((x) => { if (!gor.has(x.h)) out.push(x.html); }); // sonradan eklenen (kayıtta olmayan) öğeler sona
  return h.slice(0, R.a) + out.join('') + h.slice(R.e);
}
const ulBul = (h, navRe) => { const m = h.match(navRe); if (!m) return -1; return h.indexOf('<ul', m.index); };
const NAV_UST = /<nav class="ust-nav"[^>]*>/, NAV_SERIT = /<nav class="cats\b[^"]*"[^>]*>/;
function footerYapi(h) {
  const fs = h.lastIndexOf('<footer'); if (fs < 0) return null; const o = {};
  const fn = h.indexOf('<div class="fnews"', fs);
  if (fn > 0) { const p = h.slice(fn, fn + 3000); const g = (re) => { const m = p.match(re); return m ? duzMetin(m[1]) : null; }; o.abone = { baslik: g(/<h3[^>]*>([^<]*)<\/h3>/), metin: g(/<\/h3><p>([^<]*)<\/p>/), dugme: g(/<button>([^<]*)<\/button>/), onay: g(/<small class="te-abone-n"[^>]*>([^<]*)<\/small>/) }; }
  const fg = h.indexOf('<div class="wrap fgrid">', fs);
  if (fg > 0) { const fe = ogeSonu(h, fg); const C = ustOgeler(h, icBas(h, fg), icSon(h, fe)); o.sutunlar = [];
    C.forEach((c, i) => { const ch = h.slice(c.s, c.e); if (i === 0) { const m = ch.match(/<\/div><p>([^<]*)<\/p>/); o.aciklama = m ? duzMetin(m[1]) : null; return; } const t = ch.match(/<h4>([^<]*)<\/h4>/); if (!t) return; const ct = /<ul class="ct"/.test(ch); const ul = c.s + ch.indexOf('<ul'); const R = liListe(h, ul); o.sutunlar.push({ baslik: duzMetin(t[1]), iletisim: ct, linkler: ct || !R ? [] : R.L.map((x) => ({ h: x.h, ad: x.ad })) }); }); }
  return o;
}
function tabYapi(h) { const i = h.indexOf('<nav class="tabbar"'); if (i < 0) return null; const e = ogeSonu(h, i), p = h.slice(i, e), L = [], re = /<a\b[^>]*>(?:<svg[\s\S]*?<\/svg>)?([^<]*)/gi; let m; while ((m = re.exec(p))) L.push({ h: hrefAl(m[0]), ad: duzMetin(m[1]) }); return L; }

// ---------- üst menü: açılır (mega) menü alt bağlantıları, telefon yan menüsü ----------
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const altUlBul = (li) => { const m = li.indexOf('<div class="ms"'); return m < 0 ? -1 : li.indexOf('<ul', m); };
const ustLiYapi = (li) => { const ac = (li.match(/^<li\b[^>]*>/) || [''])[0], u = altUlBul(li), R = u >= 0 ? liListe(li, u) : null;
  return { vurgu: /\bclass="[^"]*\bhl\b/.test(ac), mega: li.includes('<div class="mega"'), alt: R ? R.L.map((x) => ({ h: x.h, ad: x.ad })) : [] }; };
const yeniAltLi = (m) => `<li><a href="${esc(m.link)}">${esc(m.ad)}</a></li>`;
const altGor = (A) => (A || []).filter((x) => !x.gizli && (!x.yeni || (x.ad && x.link)));
const megaHtml = (ad, link, A) => `<div class="mega"><div class="wrap mg"><div class="ms"><div class="mh"><b>${esc(ad)}</b>${link ? `<a href="${esc(link)}">Tümünü gör ›</a>` : ''}</div><ul>${A.map(yeniAltLi).join('')}</ul></div></div></div>`;
const sinifAyarla = (li, k, var_) => li.replace(/^<li\b([^>]*)>/, (m0, at) => { let c = (at.match(/\bclass="([^"]*)"/) || [, ''])[1].split(/\s+/).filter(Boolean); c = c.filter((x) => x !== k); if (var_) c.push(k); const yeni = c.length ? ` class="${c.join(' ')}"` : ''; return '<li' + (/\bclass="/.test(at) ? at.replace(/\s*\bclass="[^"]*"/, yeni) : at + yeni) + '>'; });
function ustLiUygula(li, m) {
  if (m.link) li = hrefDegis(li, m.link);
  if (m.ad) { li = liAdDegis(li, m.ad); li = li.replace(/(<div class="mh"><b>)[^<]*(<\/b>)/, (a0, a, b) => a + esc(m.ad) + b); }
  if (typeof m.vurgu === 'boolean') li = sinifAyarla(li, 'hl', m.vurgu);
  if (Array.isArray(m.alt) && m.alt.length) { const u = altUlBul(li);
    if (u >= 0) li = listeUygula(li, u, m.alt, yeniAltLi);
    else { const A = altGor(m.alt).filter((x) => x.yeni); if (A.length) { const h = hrefHam((li.match(/<a\b[^>]*>/) || [''])[0]); li = sinifAyarla(li, 'md', true).replace(/(<a\b[^>]*>)([\s\S]*?)(<\/a>)/, (a0, a, ic, b) => (/class="/.test(a) ? a : a.replace('<a', '<a class="mdl"')) + ic.replace(/<svg[\s\S]*?<\/svg>/, '') + CHEV + b); li = li.replace(/<\/li>$/, megaHtml(m.ad || duzMetin(li), h, A) + '</li>'); } } }
  return li;
}
const yeniUstLi = (m) => { const A = altGor(m.alt); return `<li class="md${m.vurgu ? ' hl' : ''}"><a href="${esc(m.link)}" class="mdl">${esc(m.ad)}${A.length ? CHEV : ''}</a>${A.length ? megaHtml(m.ad, m.link, A) : ''}</li>`; };
function ustUygula(h, M) {
  const u = ulBul(h, NAV_UST); const R = u > 0 ? liListe(h, u) : null; if (!R || !Array.isArray(M) || !M.length) return h;
  const P = new Map(R.L.map((x) => [x.h, x])), gor = new Set(), out = [];
  for (const m of M) { if (m.yeni) { if (!m.gizli && m.ad && m.link) out.push(yeniUstLi(m)); continue; } const x = P.get(m.h); if (!x || gor.has(m.h)) continue; gor.add(m.h); if (m.gizli) continue; out.push(ustLiUygula(x.html, m)); }
  R.L.forEach((x) => { if (!gor.has(x.h)) out.push(x.html); });
  h = h.slice(0, R.a) + out.join('') + h.slice(R.e);
  // menü özgün hâlinden belirgin uzunsa (yazı + öğe başına boşluk) masaüstünde kademeli sıkışır: önce yazı/boşluk küçülür, gerekirse uzun adlar iki satıra iner; logo ve simgelerin üstüne taşmaz
  const uz = (L) => L.reduce((t, x) => t + duzMetin(x).length + 4, 0), o0 = uz(R.L.map((x) => x.html.match(/<a\b[^>]*>([\s\S]*?)(?:<svg|<\/a>)/i)?.[1] || '')), o1 = uz(out.map((x) => x.match(/<a\b[^>]*>([\s\S]*?)(?:<svg|<\/a>)/i)?.[1] || '')), r = o0 ? o1 / o0 : 1;
  if (r > 1.06) h = h.replace('</head>', `<style id="temaUst">@media(min-width:861px){.ust-nav>ul{justify-content:safe center;gap:0}.ust-nav .mdl{padding:0 ${r > 1.2 ? 5 : 7}px;font-size:${r > 1.2 ? 13 : 13.5}px}}${r > 1.2 ? `@media(min-width:861px) and (max-width:1499px){.ust-nav .mdl{white-space:normal;line-height:1.15;text-align:center;max-width:${r > 1.4 ? 112 : 150}px}}` : ''}</style>\n</head>`);
  return h;
}
// Doğrudan <a> çocuklarından oluşan kap (telefon menüsünün alt listesi) → sıra/gizle/ad/yeni
function aListeUygula(ic, M) { const say = {}, A = [...ic.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map((m) => { let k = hrefAl(m[0]); say[k] = (say[k] || 0) + 1; if (say[k] > 1) k += '~' + say[k]; return { h: k, html: m[0] }; });
  if (!A.length && !M.some((x) => x.yeni)) return ic; const P = new Map(A.map((x) => [x.h, x])), gor = new Set(), out = [];
  for (const m of M) { if (m.yeni) { if (!m.gizli && m.ad && m.link) out.push(`<a href="${esc(m.link)}">${esc(m.ad)}</a>`); continue; } const x = P.get(m.h); if (!x || gor.has(m.h)) continue; gor.add(m.h); if (m.gizli) continue; out.push(hrefDegis(m.ad ? x.html.replace(/(<a\b[^>]*>(?:<img[^>]*>)?)[\s\S]*?(<\/a>)$/, (a0, a, b) => a + esc(m.ad) + b) : x.html, m.link)); }
  A.forEach((x) => { if (!gor.has(x.h)) out.push(x.html); }); return out.join(''); }
const hKok = (h) => String(h || '').replace(/~\d+$/, '');
const onEk = (t) => (String(t).match(/^[^\p{L}\p{N}]+/u) || [''])[0];
function panUygula(h, M, O) { // O: özgün üst menü yapısı [{h, ad, alt}]
  const ps = h.indexOf('<nav class="pan"'); if (ps < 0 || !Array.isArray(M) || !M.length) return h; const pe = ogeSonu(h, ps); if (pe < 0) return h;
  let p = h.slice(ps, pe); const OM = new Map((O || []).map((x) => [x.h, x]));
  const kl = p.indexOf('<div class="kl">');
  if (kl >= 0) { const ke = ogeSonu(p, kl), a = icBas(p, kl), e = icSon(p, ke), C = ustOgeler(p, a, e).filter((c) => c.ad === 'a' || c.ad === 'details');
    const es = new Map(); // üst menü anahtarı → çocuk sırası
    C.forEach((c, i) => { const ch = p.slice(c.s, c.e); let k = null;
      if (c.ad === 'a') { const hh = hrefAl(ch); k = [...OM.keys()].find((x) => hKok(x) === hh) || null; }
      else { const sm = ch.match(/<summary>([\s\S]*?)<\/summary>/), ad = sm ? duzMetin(sm[1]) : '', ih = [...ch.matchAll(/<a\b[^>]*>/g)].map((m) => hrefAl(m[0]));
        k = [...OM.values()].find((o) => o.ad === ad)?.h || [...OM.values()].find((o) => ih.includes(hKok(o.h)) || (o.alt || []).some((s) => ih.includes(hKok(s.h))))?.h || null; }
      if (k && !es.has(k)) es.set(k, i); });
    const grup = []; let ilk = -1;
    for (const m of M) { if (m.yeni) { if (m.gizli || !m.ad || !m.link || m.vurgu) continue; const A = altGor(m.alt); grup.push(A.length ? `<details class="ac"><summary>${esc(m.ad)}</summary><div class="alt"><a href="${esc(m.link)}">Tümünü gör</a>${A.map((x) => `<a href="${esc(x.link)}">${esc(x.ad)}</a>`).join('')}</div></details>` : `<a href="${esc(m.link)}">${esc(m.ad)}</a>`); continue; }
      if (!es.has(m.h)) continue; const i = es.get(m.h); if (ilk < 0 || i < ilk) ilk = i; if (m.gizli) continue; const c = C[i]; let ch = p.slice(c.s, c.e);
      if (c.ad === 'a') { if (m.link) ch = hrefDegis(ch, m.link); if (m.ad) ch = ch.replace(/(<a\b[^>]*>(?:\s*<img[^>]*>)?)[\s\S]*?(<\/a>)$/, (a0, a, b) => a + esc(m.ad) + b); const A = altGor(m.alt).filter((x) => x.yeni); if (A.length) { const im = (ch.match(/<img[^>]*>/) || [''])[0]; ch = `<details class="ac"><summary>${im}${esc(m.ad || duzMetin(ch))}</summary><div class="alt"><a href="${esc(hrefAl(ch))}">Tümünü gör</a>${A.map((x) => `<a href="${esc(x.link)}">${esc(x.ad)}</a>`).join('')}</div></details>`; } }
      else { if (m.ad) ch = ch.replace(/(<summary>(?:\s*<img[^>]*>)?)[\s\S]*?(<\/summary>)/, (a0, a, b) => a + esc(m.ad) + b); if (Array.isArray(m.alt) && m.alt.length) { const ai = ch.indexOf('<div class="alt">'); if (ai >= 0) { const ae = ogeSonu(ch, ai), aa = icBas(ch, ai), az = icSon(ch, ae); ch = ch.slice(0, aa) + aListeUygula(ch.slice(aa, az), m.alt) + ch.slice(az); } } }
      grup.push(ch); }
    const MK = new Set(M.filter((m) => !m.yeni).map((m) => m.h)); [...es].filter(([k]) => !MK.has(k)).sort((x, y) => x[1] - y[1]).forEach(([, i]) => { if (ilk < 0 || i < ilk) ilk = i; grup.push(p.slice(C[i].s, C[i].e)); }); // kayıtta olmayan öğeler sona
    if (ilk >= 0 || grup.length) { const out = []; let kondu = false; C.forEach((c, i) => { const eslesti = [...es.values()].includes(i); if (eslesti) { if (!kondu && i === ilk) { out.push(...grup); kondu = true; } return; } out.push(p.slice(c.s, c.e)); }); if (!kondu) out.push(...grup);
      p = p.slice(0, a) + '\n   ' + out.join('\n   ') + '\n  ' + p.slice(e); } }
  // vurgulu bağlantılar (ör. “Bu ay ne ekilir?”) telefon menüsünde ayrı kutuda
  const vi = p.indexOf('<div class="vurgu">');
  if (vi >= 0) { const ve = ogeSonu(p, vi), va = icBas(p, vi), vz = icSon(p, ve); let ic = p.slice(va, vz);
    ic = ic.replace(/<a\b[^>]*>[\s\S]*?<\/a>/g, (t) => { const hh = hrefAl(t), m = M.find((x) => !x.yeni && hKok(x.h) === hh && OM.get(x.h) && OM.get(x.h).vurgu); if (!m) return t; if (m.gizli) return ''; t = hrefDegis(t, m.link); if (!m.ad) return t; const eski = duzMetin(t); return t.replace(/(<a\b[^>]*>)[\s\S]*?(<\/a>)/, (a0, a, b) => a + esc(onEk(eski)) + esc(m.ad) + b); });
    ic += M.filter((m) => m.yeni && m.vurgu && !m.gizli && m.ad && m.link).map((m) => `<a class="hl" href="${esc(m.link)}">${esc(m.ad)}</a>`).join('');
    p = p.slice(0, va) + ic + p.slice(vz); }
  return h.slice(0, ps) + p + h.slice(pe);
}
// ---------- alt bilgi: sosyal medya ----------
const SOSYAL = { instagram: ['Instagram', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>'],
  facebook: ['Facebook', '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14 8h3V4h-3c-2.8 0-4 1.8-4 4v2H7v4h3v8h4v-8h3l1-4h-4V8.5c0-.3.2-.5.5-.5z"/></svg>'],
  youtube: ['YouTube', '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M22 8.2a3 3 0 0 0-2-2C18 5.7 12 5.7 12 5.7s-6 0-8 .5a3 3 0 0 0-2 2A31 31 0 0 0 1.6 12 31 31 0 0 0 2 15.8a3 3 0 0 0 2 2c2 .5 8 .5 8 .5s6 0 8-.5a3 3 0 0 0 2-2 31 31 0 0 0 .4-3.8 31 31 0 0 0-.4-3.8zM10 15V9l5 3z"/></svg>'],
  tiktok: ['TikTok', '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 3c.3 2.2 1.6 3.6 3.8 3.8v3.1a7 7 0 0 1-3.8-1.2v6.2A5.9 5.9 0 1 1 10.6 9v3.2a2.8 2.8 0 1 0 2.8 2.8V3z"/></svg>'],
  x: ['X', '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.8 3h3.1l-6.8 7.8L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.3-8.3L2 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z"/></svg>'],
  whatsapp: ['WhatsApp', '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-1.7-.1-.4-.1-.9-.3-1.5-.6-2.7-1.2-4.4-3.9-4.6-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.3z"/></svg>'] };
const SOSYAL_K = Object.keys(SOSYAL);
const sosyalTur = (ar) => { const a = String(ar || '').toLowerCase(); return SOSYAL_K.find((k) => a.includes(k === 'x' ? 'twitter' : k)) || (a === 'x' ? 'x' : null); };
export function genelYapi(h) {
  const o = {};
  const an = h.match(/<div class="announce"[^>]*>\s*<div class="wrap"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/); if (an) o.duyuru = [...an[1].matchAll(/<span>([\s\S]*?)<\/span>/g)].map((m) => ({ metin: bicimeCevir(m[1].replace(/<a\b[^>]*>|<\/a>/g, '')), link: (m[1].match(/href="([^"]*)"/) || [])[1] || '' }));
  const ar = h.match(/<header[\s\S]*?<input type="search" placeholder="([^"]*)"/); if (ar) o.arama = ar[1];
  const ms = h.match(/<div class="msearch">[\s\S]*?<input type="search" placeholder="([^"]*)"/); if (ms) o.arama_m = ms[1];
  for (const [k, re] of [['ust', NAV_UST], ['serit', NAV_SERIT]]) { const u = ulBul(h, re); const R = u > 0 ? liListe(h, u) : null; if (R) o[k] = R.L.map((x) => k === 'ust' ? { h: x.h, ad: x.ad, ...ustLiYapi(x.html) } : { h: x.h, ad: x.ad }); }
  o.pan = h.includes('<nav class="pan"');
  Object.assign(o, footerYapi(h) || {}); const t = tabYapi(h); if (t) o.tab = t;
  const fb = h.indexOf('<div class="fbot"'); if (fb > 0) { const p = h.slice(fb, ogeSonu(h, fb)); const tm = p.match(/<div class="wrap">\s*<span>([^<]*)<\/span>/); if (tm) o.telif = duzMetin(tm[1]); const sc = p.match(/<div class="soc">([\s\S]*?)<\/div>/); if (sc) o.sosyal = [...sc[1].matchAll(/<a\b[^>]*>/g)].map((m) => ({ ag: sosyalTur((m[0].match(/aria-label="([^"]*)"/) || [])[1]), h: hrefAl(m[0]) })).filter((x) => x.ag); o.odeme = /<div class="pay"/.test(p); o.sosyal_turler = SOSYAL_K.map((k) => ({ k, ad: SOSYAL[k][0] })); }
  return o;
}
const ogeT = (x, alt) => ({ h: metin(x && x.h, 300), ad: metin(x && x.ad, 60), gizli: !!(x && x.gizli), ...(x && x.yeni ? { yeni: true, link: guvUrl(x.link) } : (x && x.link && guvUrl(x.link) ? { link: guvUrl(x.link) } : {})), ...(alt && x && typeof x.vurgu === 'boolean' ? { vurgu: x.vurgu } : {}), ...(alt && x && Array.isArray(x.alt) && x.alt.length ? { alt: x.alt.slice(0, 40).map((y) => ogeT(y)).filter((y) => y.h || y.yeni) } : {}) });
const listeT = (L, n = 30, alt) => Array.isArray(L) ? L.slice(0, n).map((x) => ogeT(x, alt)).filter((x) => x.h || x.yeni) : undefined;
export function genelTemizle(t) {
  t = t && typeof t === 'object' ? t : {}; const o = { surum: 1, tur: 'genel' };
  const g = t.renk || {}, r = {}; for (const k of ['ana', 'vurgu', 'koyu']) if (renk(g[k])) r[k] = renk(g[k]);
  if (g.kose != null && g.kose !== '') r.kose = sayi(g.kose, 0, 32, 18); if (g.font) r.font = sec(g.font, ['inter', 'sistem', 'georgia'], 'inter'); if (g.bfont) r.bfont = sec(g.bfont, ['fraunces', 'inter', 'sistem', 'georgia'], 'fraunces');
  if (Object.keys(r).length) o.renk = r;
  if (Array.isArray(t.duyuru)) { const d = t.duyuru.slice(0, 4).map((x) => ({ metin: metin(x && x.metin, 160), link: guvUrl(x && x.link) })).filter((x) => x.metin); if (d.length || t.duyuru_gizli) o.duyuru = d; }
  if (t.duyuru_gizli) o.duyuru_gizli = true;
  for (const k of ['arama', 'arama_m']) if (typeof t[k] === 'string' && t[k].trim()) o[k] = metin(t[k], 80);
  { const L = listeT(t.ust, 30, true); if (L && L.length) o.ust = L; } { const L = listeT(t.serit); if (L && L.length) o.serit = L; }
  if (t.abone && typeof t.abone === 'object') { const a = {}; for (const [k, n] of [['baslik', 120], ['metin', 240], ['dugme', 30], ['onay', 300]]) if (typeof t.abone[k] === 'string' && t.abone[k].trim()) a[k] = metin(t.abone[k], n); if (t.abone.gizli) a.gizli = true; if (Object.keys(a).length) o.abone = a; }
  if (typeof t.aciklama === 'string' && t.aciklama.trim()) o.aciklama = metin(t.aciklama, 300);
  if (Array.isArray(t.sutunlar)) { const S = t.sutunlar.slice(0, 8).map((c) => ({ baslik: metin(c && c.baslik, 60), ad: metin(c && c.ad, 60), gizli: !!(c && c.gizli), ...(c && c.yeni ? { yeni: true } : {}), linkler: listeT(c && c.linkler) || [] })).filter((c) => c.baslik && (!c.yeni || c.ad)); if (S.length) o.sutunlar = S; }
  if (typeof t.telif === 'string' && t.telif.trim()) o.telif = metin(t.telif, 160);
  if (t.sosyal && typeof t.sosyal === 'object') { const so = {}; for (const k of SOSYAL_K) if (typeof t.sosyal[k] === 'string') so[k] = guvUrl(t.sosyal[k]); o.sosyal = so; }
  if (t.odeme_gizli) o.odeme_gizli = true;
  if (Array.isArray(t.tab)) { const L = t.tab.slice(0, 6).map((x) => ({ h: metin(x && x.h, 300), ad: metin(x && x.ad, 20), ...(x && x.gizli ? { gizli: true } : {}), ...(x && x.link ? { link: guvUrl(x.link) } : {}) })).filter((x) => x.h); if (L.length) o.tab = L; }
  return o;
}
export function genelHtml(h, G, opt = {}) {
  if (!G) return h;
  const css = genelCss(G.renk); if (css) h = h.replace('</head>', `<style id="temaGenel">${css}</style>\n</head>`);
  if (G.duyuru_gizli) h = h.replace(/<div class="announce"/, '<div class="announce" hidden style="display:none"');
  else if (G.duyuru && G.duyuru.length) h = h.replace(/(<div class="announce"[^>]*>\s*<div class="wrap"[^>]*>)[\s\S]*?(<\/div>\s*<\/div>)/, (m0, a, b) => a + G.duyuru.map((x) => x.link ? `<span><a href="${esc(x.link)}">${bicim(x.metin)}</a></span>` : `<span>${bicim(x.metin)}</span>`).join('') + b);
  if (G.arama) h = h.replace(/(<header[\s\S]*?<input type="search" placeholder=")[^"]*(")/, (m0, a, b) => a + esc(G.arama) + b);
  if (G.arama_m) h = h.replace(/(<div class="msearch">[\s\S]*?<input type="search" placeholder=")[^"]*(")/, (m0, a, b) => a + esc(G.arama_m) + b);
  if (G.ust) { const O = (genelYapi(h).ust || []); h = ustUygula(h, G.ust); h = panUygula(h, G.ust, O); }
  if (G.serit) { const u = ulBul(h, NAV_SERIT); if (u > 0) h = listeUygula(h, u, G.serit, (m) => `<li><a href="${esc(m.link)}">${esc(m.ad)}</a></li>`); }
  const fs = h.lastIndexOf('<footer');
  if (fs > 0 && G.abone) { const fn = h.indexOf('<div class="fnews"', fs); if (fn > 0) { const fe = ogeSonu(h, fn); let p = h.slice(fn, fe); const A = G.abone;
    if (A.gizli) p = p.replace('<div class="fnews"', '<div class="fnews" hidden style="display:none"');
    if (A.baslik) p = p.replace(/(<h3[^>]*>)[^<]*(<\/h3>)/, (m0, a, b) => a + esc(A.baslik) + b); if (A.metin) p = p.replace(/(<\/h3><p>)[^<]*(<\/p>)/, (m0, a, b) => a + esc(A.metin) + b);
    if (A.dugme) p = p.replace(/(<button>)[^<]*(<\/button>)/, (m0, a, b) => a + esc(A.dugme) + b); if (A.onay) p = p.replace(/(<small class="te-abone-n"[^>]*>)[^<]*(<\/small>)/, (m0, a, b) => a + esc(A.onay) + b);
    h = h.slice(0, fn) + p + h.slice(fe); } }
  if (fs > 0 && G.aciklama) { const fg = h.indexOf('<div class="wrap fgrid">', fs); if (fg > 0) h = h.slice(0, fg) + h.slice(fg).replace(/(<div class="flogo">[\s\S]*?<\/div><p>)[^<]*(<\/p>)/, (m0, a, b) => a + esc(G.aciklama) + b); }
  if (fs > 0 && G.sutunlar) { const fg = h.indexOf('<div class="wrap fgrid">', h.lastIndexOf('<footer')); if (fg > 0) { const fe = ogeSonu(h, fg), a = icBas(h, fg), e = icSon(h, fe), C = ustOgeler(h, a, e);
    const ilk = C[0] ? h.slice(C[0].s, C[0].e) : '', O = C.slice(1).map((c) => { const ch = h.slice(c.s, c.e), t = ch.match(/<h4>([^<]*)<\/h4>/); return { ch, b: t ? duzMetin(t[1]) : null }; }), gor = new Set(), out = [];
    const sutun = (S, ch) => { if (S.ad && S.ad !== S.baslik) ch = ch.replace(/(<h4>)[^<]*(<\/h4>)/, (m0, x, y) => x + esc(S.ad) + y); if (S.linkler && S.linkler.length && !/<ul class="ct"/.test(ch)) { const u = ch.indexOf('<ul'); if (u >= 0) ch = listeUygula(ch, u, S.linkler, (m) => `<li><a href="${esc(m.link)}">${esc(m.ad)}</a></li>`); } return ch; };
    for (const S of G.sutunlar) { if (S.yeni) { if (S.gizli) continue; const L = (S.linkler || []).filter((x) => x.yeni && !x.gizli && x.ad && x.link); out.push(`<div><h4>${esc(S.ad)}</h4><ul>${L.map((m) => `<li><a href="${esc(m.link)}">${esc(m.ad)}</a></li>`).join('')}</ul></div>`); continue; }
      const k = O.findIndex((x, i) => !gor.has(i) && x.b === S.baslik); if (k < 0) continue; gor.add(k); if (S.gizli) continue; out.push(sutun(S, O[k].ch)); }
    O.forEach((x, i) => { if (!gor.has(i)) out.push(x.ch); });
    h = h.slice(0, a) + '\n    ' + [ilk, ...out].filter(Boolean).join('\n    ') + '\n  ' + h.slice(e);
    const n = out.length; if (n !== O.length) h = h.replace('</head>', `<style id="temaAlt">@media(min-width:1101px){footer .fgrid{grid-template-columns:1.4fr repeat(${Math.max(1, n)},minmax(0,1fr))!important}}</style>\n</head>`); } }
  { const fb = h.indexOf('<div class="fbot"', Math.max(0, h.lastIndexOf('<footer'))); if (fb > 0 && (G.telif || G.sosyal || G.odeme_gizli)) { const fe = ogeSonu(h, fb); let p = h.slice(fb, fe);
    if (G.telif) p = p.replace(/(<div class="wrap">\s*<span>)[^<]*(<\/span>)/, (m0, a, b) => a + esc(G.telif) + b);
    if (G.sosyal) { const so = G.sosyal, L = SOSYAL_K.filter((k) => so[k]).map((k) => `<a href="${esc(so[k])}" aria-label="${SOSYAL[k][0]}" target="_blank" rel="noopener">${SOSYAL[k][1]}</a>`).join('');
      p = /<div class="soc">/.test(p) ? p.replace(/<div class="soc">[\s\S]*?<\/div>/, L ? `<div class="soc">${L}</div>` : '') : (L ? p.replace(/(<div class="wrap">\s*<span>[^<]*<\/span>)/, `$1<div class="soc">${L}</div>`) : p); }
    if (G.odeme_gizli) p = p.replace(/<div class="pay">[\s\S]*?<\/div>/, '');
    h = h.slice(0, fb) + p + h.slice(fe); } }
  if (G.tab) { let bas = 0; for (;;) { const i = h.indexOf('<nav class="tabbar"', bas); if (i < 0) break; const e = ogeSonu(h, i); if (e < 0) break; let p = h.slice(i, e); const a0 = icBas(p, 0), z0 = icSon(p, p.length), A = [...p.slice(a0, z0).matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].map((m) => m[0]), gor = new Set(), out = [];
    const isle = (t, x) => { if (x.link && x.link !== hrefAl(t)) t = t.replace(/\bhref="[^"]*"/, `href="${esc(x.link)}"`).replace(/\s*onclick="[^"]*"/, ''); if (x.ad) t = t.replace(/(<a\b[^>]*>(?:\s*<svg[\s\S]*?<\/svg>)?)[^<]*(<\/a>)$/, (m0, a, b) => a + esc(x.ad) + b); return t; };
    for (const x of G.tab) { const k = A.findIndex((t, j) => !gor.has(j) && hrefAl(t) === x.h); if (k < 0) continue; gor.add(k); if (x.gizli) continue; out.push(isle(A[k], x)); } A.forEach((t, j) => { if (!gor.has(j)) out.push(t); });
    p = p.slice(0, a0) + '\n  ' + out.join('\n  ') + '\n' + p.slice(z0); h = h.slice(0, i) + p + h.slice(e); bas = i + p.length; } }
  if (opt.onizle) { // önizlemede bölgeler seçilebilir
    h = h.replace(/<div class="announce"/, '<div data-tb="g-duyuru" class="announce"').replace(/<header class="top"/, '<header data-tb="g-ust" class="top"');
    const f2 = h.lastIndexOf('<footer'); if (f2 > 0) h = h.slice(0, f2) + '<footer data-tb="g-alt"' + h.slice(f2 + 7);
    h = h.replace(/<nav class="tabbar"/, '<nav data-tb="g-tab" class="tabbar"');
  }
  return h;
}

// Koşul eşleşmesi: ctx = { kat: Set(kategori anahtarları: "k", "k|alt", sayfa yolu), urun: ürün adresi }
export function kosulUyar(k, ctx) { if (!k) return true; if (!ctx) return false; const K = ctx.kat || new Set();
  if (k.tur === 'kategori') return (k.kat || []).some((x) => K.has(x));
  if (k.tur === 'urun') return (k.urun || []).includes(ctx.urun) || (k.kat || []).some((x) => K.has(x));
  return true; }
// ---------- sayfaya uygula ----------
let C = {}, CT = {};
export async function temaOku(env, sayfa, taslak, ns) {
  const k = taslak ? KT(sayfa, ns) : KY(sayfa, ns);
  if (!taslak && C[k] !== undefined && Date.now() - CT[k] < 30e3) return C[k];
  let v = null; try { v = await env.SIPARIS.get(k, 'json'); } catch (e) {}
  if (taslak && !v) v = await temaOku(env, sayfa, false, ns);
  if (!taslak) { C[k] = v; CT[k] = Date.now(); }
  return v;
}
export function temaHtml(html, T, opt = {}) { // saf işlev (test edilebilir): html + tema → yeni html
  if (!T) return html;
  const R = ayristir(html); if (!R) return html;
  const P = Object.fromEntries(R.parcalar.map((x) => [x.id, x])), S = new Map();
  // sıra: kayıttaki sıra; kayıtta olmayan (sonradan eklenmiş) özgün bölümler önceki komşusunun arkasına
  const sira = [...(T.bloklar || []).filter((b) => b.id[0] !== 'b' || P[b.id])];
  (T.bloklar || []).forEach((b) => S.set(b.id, b));
  R.parcalar.forEach((p, i) => { if (S.has(p.id)) return; const onceki = i ? R.parcalar[i - 1].id : null, j = onceki ? sira.findIndex((x) => x.id === onceki) : -1; sira.splice(j + 1, 0, { id: p.id, tur: 'mevcut' }); S.set(p.id, sira[j + 1]); });
  const ADLAR = { banner: 'Banner', urun: 'Ürün rafı', kategori: 'Kategori kartları', gorselmetin: 'Görsel + metin', metin: 'Metin', duyuru: 'Duyuru şeridi', video: 'Video', sss: 'Sık sorulanlar', rozet: 'Güven rozetleri', bosluk: 'Boşluk' };
  const sayfa = opt.sayfa || 'ana', yumusak = sayfa !== 'ana'; // kategori/ürün: sayfa betiği bölümlere kimlikleriyle eriştiği için gizlenen bölüm DOM'da kalır
  const uygun = (b) => !b.kosul || kosulUyar(b.kosul, opt.ctx);
  const yer = (b, x) => x || (opt.onizle ? `<section class="tm-b tm-p-az" data-tb="${b.id}"><div class="tm-w"><div class="tm-yer">${ADLAR[b.tur] || 'Blok'}: ${b.kosul && !uygun(b) ? 'bu sayfada gösterilmiyor (koşul: seçilen ' + (b.kosul.tur === 'urun' ? 'ürünler' : 'kategoriler') + ')' : 'içerik eklenince burada görünür'} (yalnız önizlemede)</div></div></section>` : '');
  const govde = sira.map((b) => { if (b.id[0] === 'b') { if (b.gizli && !yumusak) return ''; const x = mevcutCiz(P[b.id], b, yumusak); return b.gizli ? x.replace(/^<([a-zA-Z0-9-]+)\b([^>]*?)class="/, '<$1$2class="tm-gizli ').replace(/^<([a-zA-Z0-9-]+)\b(?![^>]*class=)/, '<$1 class="tm-gizli"') : x; }
    if (b.gizli || b.yer === 'buy') return ''; if (!uygun(b)) return opt.onizle ? yer(b, '') : ''; return yer(b, blokCiz(b, opt.BASE, opt.K)); }).join('\n');
  let h = html.slice(0, R.a) + govde + (R.betikler.length ? '\n' + R.betikler.join('\n') : '') + html.slice(R.e);
  // ürün sayfası: satın alma kutusunun içine (düğmelerin altına) yerleşen bloklar
  const buy = sira.filter((b) => b.yer === 'buy' && !b.gizli && uygun(b)); if (buy.length) { const i = h.indexOf('<div class="buy">'), e = i >= 0 ? ogeSonu(h, i) : -1; if (e > 0) { const ic = buy.map((b) => blokCiz({ ...b, pad: 'yok', gen: 'tam' }, opt.BASE, opt.K).replace('<section class="tm-b', '<div class="tm-buy tm-b').replace(/<\/section>$/, '</div>')).join(''); const k = icSon(h, e); h = h.slice(0, k) + ic + h.slice(k); } }
  if (sayfa !== 'ana') h = sayfaAyarUygula(h, sayfa, T.sayfa);
  // genel görünüm
  const g = T.genel || {}; let css = genelCss(g);
  const yeni = sira.some((b) => b.id[0] === 'n' && !b.gizli && (uygun(b) || opt.onizle));
  if (yeni) css += CSS + SITE_CSS2 + '.tm-buy{margin-top:14px}.tm-buy .tm-w{padding:0}.tm-buy .tm-hd{margin-bottom:10px}.tm-buy .tm-hd h2{font-size:20px}'; else css += '@media(max-width:700px){.tm-gm-m{display:none!important}}@media(min-width:701px){.tm-gm-d{display:none!important}}';
  if (yumusak && sira.some((b) => b.gizli && b.id[0] === 'b')) css += '.tm-gizli{display:none!important}';
  if (css) h = h.replace('</head>', `<style id="temaCss">${css}</style>\n</head>`);
  if (g.duyuru && g.duyuru.length) h = h.replace(/(<div class="announce"[^>]*>\s*<div class="wrap"[^>]*>)[\s\S]*?(<\/div>\s*<\/div>)/, (m0, a, b) => a + g.duyuru.map((x) => x.link ? `<span><a href="${esc(x.link)}">${esc(x.metin)}</a></span>` : `<span>${esc(x.metin)}</span>`).join('') + b);
  if (yeni) h = h.replace('</body>', `<script>${SITE_JS}</script>\n</body>`);
  if (opt.onizle) h = h.replace('</body>', `<script>${ONIZLE_JS}</script>\n</body>`);
  return h;
}
// worker: sayfa gövdesi → temalı gövde. onizle: panel oturumu + ?tema-onizle (taslağı gösterir).
// opt: { onizle, BASE, url } — url: kategori/ürün koşulları için (k, alt parametreleri; ürün adresi)
const PANEL_DISI = (p) => /\.html$/.test(p) && !/panel|eposta-/.test(p);
async function baglam(env, sayfa, url, BASE, K) {
  if (!url || (sayfa !== 'kategori' && sayfa !== 'urun')) return null;
  const kat = new Set();
  if (sayfa === 'kategori') { const k = url.searchParams.get('k') || '', alt = url.searchParams.get('alt') || ''; if (k) kat.add(k); if (k && alt) kat.add(k + '|' + alt); kat.add(decodeURIComponent(url.pathname).replace(/\/+$/, '') || '/'); return { kat }; }
  const slug = String(url.searchParams.get('u') || decodeURIComponent(url.pathname).slice(1)).split('|')[0].replace(/[^a-z0-9-]/g, '');
  let u = null; try { u = BASE && K ? urunDisa(slug, BASE, K) : null; } catch (e) {}
  if (u && u.category) { kat.add(u.category); (u.subcategories || []).forEach((a) => kat.add(u.category + '|' + a)); }
  return { kat, urun: slug };
}
export async function temaUygula(env, p, govde, opt = {}) {
  if (!env || !env.SIPARIS || !PANEL_DISI(p)) return govde;
  const sayfa = SAYFALAR[p]; let h = govde;
  try {
    const G = await temaOku(env, 'genel', !!opt.onizle, opt.ns);
    if (G || opt.onizle) h = genelHtml(h, G ? genelTemizle(G) : null, opt);
  } catch (e) { h = govde; }
  if (!sayfa) return h;
  const T = await temaOku(env, sayfa, !!opt.onizle, opt.ns); if (!T && !opt.onizle) return h;
  const t = T ? temizle(T, sayfa) : VARSAYILAN();
  const ihtiyac = t.bloklar.some((b) => b.tur === 'urun' && !b.gizli) || (sayfa === 'urun' && t.bloklar.some((b) => b.kosul));
  const K = ihtiyac ? await katalogOku(env).catch(() => ({})) : null;
  const ctx = await baglam(env, sayfa, opt.url, opt.BASE, K);
  try { return temaHtml(h, t, { ...opt, K, sayfa, ctx }); } catch (e) { return h; }
}

// ---------- panel API (yalnız 'ana' yetki: /theme) ----------
// opt: { html: (p) => özgün sayfa HTML'i, BASE }
export async function temaApi(req, env, p, j, opt = {}) {
  const m = p.match(/^\/theme(?:\/([a-z]+))?(?:\/([a-z]+))?$/); if (!m) return null;
  const ns = typeof opt.ns === 'function' ? await opt.ns(req) : opt.ns || null; // tema havuzu: düzenlenen tema
  const U = new URL(req.url), sayfa = SAYFA_AD.includes(U.searchParams.get('sayfa')) ? U.searchParams.get('sayfa') : 'ana', yol = SAYFA_YOL[sayfa], alt = m[1] || '';
  const tem = (x) => sayfa === 'genel' ? genelTemizle(x) : temizle(x, sayfa), bos = () => sayfa === 'genel' ? { surum: 1, tur: 'genel' } : VARSAYILAN();
  const yayin = async () => (await env.SIPARIS.get(KY(sayfa, ns), 'json')) || null;
  const taslak = async () => (await env.SIPARIS.get(KT(sayfa, ns), 'json')) || (await yayin()) || bos();
  const gecmis = async () => (await env.SIPARIS.get(KG(sayfa, ns), 'json')) || [];
  const gov = async (b) => { try { return await req.json(); } catch (e) { return b; } };
  const yaz = async (k, v) => env.SIPARIS.put(k, JSON.stringify(v));
  if (!alt && req.method === 'GET') {
    const html = opt.html ? opt.html(yol, ns) : null;
    const t = tem(await taslak()), y = await yayin(), G = await gecmis();
    const d = { sayfa, tema: ns, taslak: t, yayinda: !!y, degisti: JSON.stringify(t) !== JSON.stringify(y ? tem(y) : bos()), gecmis: G.map((x, i) => ({ i, t: x.t, not: x.not || '', blok: (x.tema.bloklar || []).length })), turler: BLOK_TUR };
    if (sayfa === 'genel') d.yapi = html ? genelYapi(html) : {};
    else { const R = html ? ayristir(html) : null; d.yapi = R ? R.parcalar.map((x) => ({ id: x.id, ad: x.ad, alanlar: sayfa === 'ana' ? alanlarDisa(x.html) : [] })) : []; if (sayfa !== 'ana' && html) d.sabit = sabitlerDisa(html, sayfa);
      if (sayfa === 'urun' && html) { const i = html.indexOf('<div class="minis">'); d.minis = i >= 0 ? [...html.slice(i, ogeSonu(html, i)).matchAll(/<div><b>([^<]*)<\/b>\s*([^<]*)<\/div>/g)].map((m) => ({ b: duzMetin(m[1]), t: duzMetin(m[2]) })) : []; } }
    if (sayfa !== 'ana' && opt.html) { const g = genelYapi(opt.html(SAYFA_YOL.genel, ns)), K = new Map(); // kategori seçenekleri: menü ve alt bilgi bağlantıları
      const ekle = (h, ad) => { if (!h) return; let v = null; try { const x = new URL(h, 'https://x'); if (x.pathname === '/kategori' && x.searchParams.get('k')) v = x.searchParams.get('k') + (x.searchParams.get('alt') ? '|' + x.searchParams.get('alt') : ''); else if (/^\/[a-z0-9-]+$/.test(x.pathname) && !/^\/(hesabim|sepet|blog|iletisim|hakkimizda|kategori)$/.test(x.pathname)) v = x.pathname; } catch (e) {} if (v && !K.has(v)) K.set(v, ad); };
      [...(g.ust || []), ...(g.serit || []), ...((g.sutunlar || []).find((c) => /kategori/i.test(c.baslik)) || { linkler: [] }).linkler].forEach((x) => ekle(x.h, x.ad));
      const html0 = opt.html(SAYFA_YOL.genel, ns) || ''; [...html0.matchAll(/<a href="(\/kategori\?k=[^"]+)">([^<]{1,60})<\/a>/g)].forEach((m) => ekle(m[1].replace(/&amp;/g, '&'), duzMetin(m[2])));
      d.kategoriler = [...K].map(([v, ad]) => ({ v, ad })); }
    return j({ data: d });
  }
  if (!alt && req.method === 'PUT') { const b = await gov({}); const t = tem(b.data || b); t.guncelleme = new Date().toISOString(); await yaz(KT(sayfa, ns), t); return j({ data: t }); }
  if (alt === 'publish' && req.method === 'POST') {
    const t = tem(await taslak()), y = await yayin(), G = await gecmis(), b = await gov({});
    if (y) G.unshift({ t: y.yayin || y.guncelleme || new Date().toISOString(), not: y.not || '', tema: y });
    t.yayin = new Date().toISOString(); if (b && b.not) t.not = metin(b.not, 80);
    await yaz(KY(sayfa, ns), t); await yaz(KG(sayfa, ns), G.slice(0, 10)); await env.SIPARIS.delete(KT(sayfa, ns)); C = {}; CT = {};
    return j({ data: { ok: true, yayin: t.yayin } });
  }
  if (alt === 'discard' && req.method === 'POST') { await env.SIPARIS.delete(KT(sayfa, ns)); return j({ data: { ok: true } }); }
  if (alt === 'reset' && req.method === 'POST') { const t = bos(); t.guncelleme = new Date().toISOString(); await yaz(KT(sayfa, ns), t); return j({ data: t }); } // taslak = bugünkü özgün sayfa (yayınlamadan önce görülür)
  if (alt === 'restore' && req.method === 'POST') { const b = await gov({}), G = await gecmis(), x = G[sayi(b.i, 0, 9, -1)]; if (!x) return j({ hata: 'Sürüm bulunamadı.' }, 404); const t = tem(x.tema); t.guncelleme = new Date().toISOString(); await yaz(KT(sayfa, ns), t); return j({ data: t }); }
  if (alt === 'products' && req.method === 'GET') { // ürün seçici: ad/adres araması
    const BASE = opt.BASE || { urun: {} }, K = await katalogOku(env), q = (U.searchParams.get('q') || '').toLocaleLowerCase('tr').trim(), sl = (U.searchParams.get('s') || '').split(',').filter(Boolean).slice(0, 40);
    const L = sl.length ? sl : [...new Set([...Object.keys(BASE.urun || {}), ...Object.keys(K).filter((s) => K[s] && K[s].yeni)])];
    const out = []; for (const s of L) { const u = urunDisa(s, BASE, K); if (!u) continue; if (q && !(u.name + ' ' + s).toLocaleLowerCase('tr').includes(q)) continue; const v = u.variants && u.variants[0]; out.push({ slug: s, ad: u.name, gorsel: u.image, fiyat: v ? v.price : null, aktif: u.active, stok: u.variants ? u.variants.some((x) => x.in_stock) : false, kategori: u.category }); if (out.length >= 40) break; }
    return j({ data: out });
  }
  return j({ hata: 'bilinmeyen tema işlemi' }, 404);
}
