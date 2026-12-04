// Tema renkleri (panel › Temalar › Renkler): türetilmiş temalarda beş temel renk, yeniden derleme/yayın olmadan.
// Yayın anında (scripts/tema_renk.py) temanın sabit palet renkleri CSS değişkenine bağlanır; burada yalnız :root yazılır.
// KV: "tema-renk:<tema>" = { ana, vurgu, koyu, zemin, dugme, palet?, t } (yalnız #rrggbb). Kayıt yoksa sayfa BİREBİR aynı kalır.
// Açık tonlar ve üzerine gelince (hover) tonları ana renklerden türetilir: sunucuda hesaplanan onaltılık değerler (her tarayıcı)
// + destekleyen tarayıcıda color-mix (panel önizlemesinde yalnız beş temel değişken değiştirilerek canlı güncellenir).
// Şimdilik yalnız Pet Shop etkin; Matbaa/Pompa için RENK_TEMALAR'a giriş + şablonda tema_renk.uygula yeterli.

export const RENK_ALANLAR = [
  { k: 'ana', ad: 'Ana renk', not: 'Düğmeler, bağlantılar, menü' },
  { k: 'vurgu', ad: 'Vurgu rengi', not: 'İndirim rozeti, sepete ekle, öne çıkanlar' },
  { k: 'koyu', ad: 'Koyu renk / başlık', not: 'Başlıklar, üst şerit, alt bilgi zemini' },
  { k: 'zemin', ad: 'Açık zemin', not: 'Arama kutusu, kart ve bölüm zeminleri' },
  { k: 'dugme', ad: 'Düğme metni', not: 'Ana ve vurgu renkli düğmelerin yazısı' },
];
const ALAN = RENK_ALANLAR.map((x) => x.k);

export const RENK_TEMALAR = {
  petshop: {
    varsayilan: { ana: '#1e4e8c', vurgu: '#f26b3a', koyu: '#13294b', zemin: '#f6f7f9', dugme: '#ffffff' },
    paletler: [
      { id: 'lacivert', ad: 'Lacivert ve mercan', r: { ana: '#1e4e8c', vurgu: '#f26b3a', koyu: '#13294b', zemin: '#f6f7f9', dugme: '#ffffff' } },
      { id: 'yesil', ad: 'Orman yeşili', r: { ana: '#2f6b3f', vurgu: '#c2571a', koyu: '#1c3324', zemin: '#f4f6f1', dugme: '#ffffff' } },
      { id: 'mor', ad: 'Mor ve pembe', r: { ana: '#5b3a9e', vurgu: '#d1366f', koyu: '#2a1d4a', zemin: '#f7f5fb', dugme: '#ffffff' } },
      { id: 'turkuaz', ad: 'Turkuaz ve turuncu', r: { ana: '#0e7477', vurgu: '#d0570f', koyu: '#123c3e', zemin: '#f2f7f7', dugme: '#ffffff' } },
      { id: 'bordo', ad: 'Bordo ve hardal', r: { ana: '#8c2f39', vurgu: '#b7791f', koyu: '#3b1519', zemin: '#faf6f2', dugme: '#ffffff' } },
      { id: 'kahve', ad: 'Kahve ve kiremit', r: { ana: '#6b4423', vurgu: '#c0492f', koyu: '#2e1f14', zemin: '#faf7f2', dugme: '#ffffff' } },
    ],
  },
  giyim: {
    varsayilan: { ana: '#1c1c1c', vurgu: '#a2402b', koyu: '#141414', zemin: '#f6f3ef', dugme: '#ffffff' },
    paletler: [
      { id: 'siyah', ad: 'Siyah ve kiremit', r: { ana: '#1c1c1c', vurgu: '#a2402b', koyu: '#141414', zemin: '#f6f3ef', dugme: '#ffffff' } },
      { id: 'lacivert', ad: 'Lacivert ve bakır', r: { ana: '#1f2a44', vurgu: '#a65a2e', koyu: '#141b2d', zemin: '#f5f4f1', dugme: '#ffffff' } },
      { id: 'zeytin', ad: 'Zeytin ve hardal', r: { ana: '#3d4630', vurgu: '#9a6a12', koyu: '#22281a', zemin: '#f6f4ee', dugme: '#ffffff' } },
      { id: 'bordo', ad: 'Bordo ve pudra', r: { ana: '#5e1f2b', vurgu: '#b25c66', koyu: '#2e0f15', zemin: '#faf4f2', dugme: '#ffffff' } },
      { id: 'kahve', ad: 'Kum ve kahve', r: { ana: '#4f3d2f', vurgu: '#9c4a2f', koyu: '#2b2119', zemin: '#f7f2ea', dugme: '#ffffff' } },
    ],
  },
  market: { // scripts/tema_renk.py > TEMALAR['market'] ile aynı varsayılanlar
    varsayilan: { ana: '#0e7c66', vurgu: '#e5532d', koyu: '#123b33', zemin: '#f5f7f6', dugme: '#ffffff' },
    paletler: [
      { id: 'taze', ad: 'Taze yeşil ve domates', r: { ana: '#0e7c66', vurgu: '#e5532d', koyu: '#123b33', zemin: '#f5f7f6', dugme: '#ffffff' } },
      { id: 'kirmizi', ad: 'Kırmızı ve sarı', r: { ana: '#c8102e', vurgu: '#b45309', koyu: '#3a0a12', zemin: '#f8f6f5', dugme: '#ffffff' } },
      { id: 'mavi', ad: 'Mavi ve turuncu', r: { ana: '#1d4ed8', vurgu: '#c2410c', koyu: '#14213d', zemin: '#f4f6fa', dugme: '#ffffff' } },
      { id: 'mor', ad: 'Mor ve yeşil', r: { ana: '#6d28d9', vurgu: '#15803d', koyu: '#2e1065', zemin: '#f7f5fb', dugme: '#ffffff' } },
      { id: 'turuncu', ad: 'Turuncu ve lacivert', r: { ana: '#c2410c', vurgu: '#1e40af', koyu: '#2b1a10', zemin: '#faf6f2', dugme: '#ffffff' } },
    ],
  },
};
export const renkTemaVar = (id) => !!RENK_TEMALAR[id];
const KEY = (id) => 'tema-renk:' + id;

// ---------- doğrulama ----------
export const hexMi = (x) => typeof x === 'string' && /^#[0-9a-fA-F]{6}$/.test(x);
export function renkTemizle(o, id) {
  const V = (RENK_TEMALAR[id] || {}).varsayilan; if (!V || !o || typeof o !== 'object') return null;
  const r = {}; for (const k of ALAN) { const v = o[k]; if (v == null || v === '') { r[k] = V[k]; continue; } if (!hexMi(v)) return null; r[k] = v.toLowerCase(); }
  return r;
}
const varsayilanMi = (r, id) => ALAN.every((k) => r[k] === RENK_TEMALAR[id].varsayilan[k]);
// önizleme parametresi: ?renk=1e4e8c,f26b3a,13294b,f6f7f9,ffffff (yalnız 5 × 6 onaltılık; başka her şey yok sayılır)
export function renkParam(s, id) {
  if (!s || !RENK_TEMALAR[id]) return null; const L = String(s).split(',');
  if (L.length !== ALAN.length || !L.every((x) => /^[0-9a-fA-F]{6}$/.test(x))) return null;
  return renkTemizle(Object.fromEntries(ALAN.map((k, i) => [k, '#' + L[i]])), id);
}
export const renkParamYaz = (r) => ALAN.map((k) => r[k].slice(1)).join(',');

// ---------- renk hesabı (sRGB karışımı = color-mix(in srgb …)) ----------
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (a) => '#' + a.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
export const karistir = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((x, i) => x * t + B[i] * (1 - t))); }; // t: a'nın oranı
export function parlaklik(h) { return rgb(h).map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0); }
export const kontrast = (a, b) => { const x = parlaklik(a), y = parlaklik(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// Okunabilirlik denetimi (WCAG 2.x): metin 4.5:1; kalın/büyük düğme ve rozet yazısı en az 3:1
export function okunabilirlik(r) {
  const D = [
    ['koyu', '#ffffff', 'Başlık ve metin (koyu) beyaz zeminde', 4.5],
    ['koyu', 'zemin', 'Başlık ve metin (koyu) açık zeminde', 4.5],
    ['ana', '#ffffff', 'Bağlantılar (ana renk) beyaz zeminde', 4.5],
    ['dugme', 'ana', 'Düğme metni ana renk üzerinde', 4.5],
    ['dugme', 'vurgu', 'Düğme metni vurgu rengi üzerinde (rozet, sepete ekle)', 3],
  ];
  return D.map(([a, b, ad, esik]) => { const A = r[a] || a, B = r[b] || b, k = kontrast(A, B); return { ad, oran: Math.round(k * 100) / 100, esik, gecti: k >= esik, aa: k >= 4.5 }; });
}

// ---------- CSS ----------
// Türev değişkenler: [değişken, kaynak, karışan, kaynağın oranı] — scripts/tema_renk.py'deki değişkenlerle aynı adlar
const TUREV = [
  ['--g-d', 'ana', '#000000', 0.82], ['--g-s', 'ana', '#ffffff', 0.1], ['--g-ac', 'ana', '#ffffff', 0.12], ['--g-t1', 'ana', '#ffffff', 0.25], ['--g-t2', 'ana', '#ffffff', 0.05], ['--g-t3', 'ana', '#ffffff', 0.16],
  ['--g-ddd', 'koyu', '#000000', 0.78], ['--ink', 'koyu', '#111111', 0.72],
  ['--o-d', 'vurgu', '#000000', 0.84], ['--o-s', 'vurgu', '#ffffff', 0.1], ['--o-l', 'vurgu', '#ffffff', 0.5],
  ['--sand', 'zemin', '#000000', 0.965], ['--ps-z2', 'zemin', 'koyu', 0.97], ['--ps-z1', 'zemin', '#ffffff', 0.4],
];
const TEMEL = { ana: '--g', vurgu: '--o', koyu: '--g-dd', zemin: '--cream', dugme: '--ps-dm' };
const VR = (k) => 'var(' + TEMEL[k] + ')';
export function renkCss(r) {
  const a = Object.entries(TEMEL).map(([k, v]) => v + ':' + r[k]);
  for (const [v, k, m, t] of TUREV) a.push(v + ':' + karistir(r[k], r[m] || m, t));
  const cm = TUREV.map(([v, k, m, t]) => `${v}:color-mix(in srgb,${VR(k)} ${+(t * 100).toFixed(1)}%,${TEMEL[m] ? VR(m) : m})`);
  return ':root{' + a.join(';') + '}@supports (color:color-mix(in srgb,red 50%,blue)){:root{' + cm.join(';') + '}}';
}
// sayfaya ekle: </head>'den önce (temanın kendi değişkenlerinden sonra gelir); tarayıcı adres çubuğu rengi de koyu renk
export function renkEkle(h, r) {
  if (!r) return h;
  h = h.replace(/(<meta name="theme-color" content=")#[0-9a-fA-F]{3,6}(")/, '$1' + r.koyu + '$2');
  return h.replace('</head>', '<style id="temaRenk">' + renkCss(r) + '</style>\n</head>');
}

// ---------- KV ----------
let C = {}, CT = {};
export async function renkOku(env, id, taze) {
  if (!RENK_TEMALAR[id] || !env || !env.SIPARIS) return null;
  if (!taze && C[id] !== undefined && Date.now() - CT[id] < 30e3) return C[id];
  let v = null; try { v = await env.SIPARIS.get(KEY(id), 'json'); } catch (e) {}
  const r = v ? renkTemizle(v, id) : null; C[id] = r; CT[id] = Date.now(); return r;
}
// worker: havuz teması sayfası → kayıtlı renkler (yoksa sayfa olduğu gibi). Panel önizlemesinde ?renk= kaydı geçersiz kılar.
export async function renkUygula(env, id, h, opt = {}) {
  if (!RENK_TEMALAR[id]) return h;
  const p = opt.onizle && opt.url ? renkParam(opt.url.searchParams.get('renk'), id) : null;
  return renkEkle(h, p || (await renkOku(env, id)));
}

// ---------- panel API: /theme-colors?tema=<id> (yetki: ana) ----------
// GET → { tema, alanlar, varsayilan, paletler, renk (kayıtlı ya da varsayılan), kayitli, okunabilirlik }
// PUT { ana, vurgu, koyu, zemin, dugme, palet? } → kaydeder (varsayılanla aynıysa kayıt silinir: sayfa özgün hâline döner)
// DELETE → varsayılana dön
export async function renkApi(req, env, p, j, opt = {}) {
  if (p !== '/theme-colors') return null;
  const U = new URL(req.url), q = U.searchParams.get('tema'), ak = typeof opt.aktif === 'function' ? await opt.aktif() : null;
  const id = q ? q : renkTemaVar(ak) ? ak : 'petshop';
  if (!RENK_TEMALAR[id]) return j({ hata: 'Bu tema için renk ayarı henüz yok.' }, 404);
  const T = RENK_TEMALAR[id], cevap = async () => { const k = await renkOku(env, id, true), r = k || { ...T.varsayilan }, v = await env.SIPARIS.get(KEY(id), 'json').catch(() => null);
    return { tema: id, aktif: ak === id, alanlar: RENK_ALANLAR, varsayilan: T.varsayilan, paletler: T.paletler, renk: r, kayitli: !!k, palet: (v && typeof v.palet === 'string' && T.paletler.some((x) => x.id === v.palet)) ? v.palet : null, guncelleme: (v && v.t) || null, okunabilirlik: okunabilirlik(r), anahtar: KEY(id) }; };
  if (req.method === 'GET') return j({ data: await cevap() });
  if (req.method === 'PUT') {
    let b = {}; try { b = await req.json(); } catch (e) {} b = b && b.data ? b.data : b;
    const r = renkTemizle(b, id); if (!r) return j({ hata: 'Renkler #rrggbb biçiminde olmalı (ör. #1e4e8c).' }, 400);
    if (varsayilanMi(r, id)) await env.SIPARIS.delete(KEY(id));
    else await env.SIPARIS.put(KEY(id), JSON.stringify({ ...r, ...(typeof b.palet === 'string' && T.paletler.some((x) => x.id === b.palet) ? { palet: b.palet } : {}), t: new Date().toISOString() }));
    C = {}; CT = {}; return j({ data: await cevap() });
  }
  if (req.method === 'DELETE') { await env.SIPARIS.delete(KEY(id)); C = {}; CT = {}; return j({ data: await cevap() }); }
  return j({ hata: 'bilinmeyen işlem' }, 405);
}
