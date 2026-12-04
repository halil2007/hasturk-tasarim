// İş Makinesi Kiralama teması (tema havuzu: platform; scripts/platform-sablon.py → F['/~platform/…']): sunucu tarafı.
//  - plSayfa: şablondaki <!--PL_*--> yerlerini doldurur (öne çıkan makineler, makine listesi, makine sayfası, teklif formunda seçili makine).
//    Hem canlı temada (worker: aktif tema platform iken) hem /platform-demo önizlemesinde aynı işlev kullanılır.
//  - plMakineVar: /<slug> adresi tema makinesi mi (worker yönlendirmesi).
//  - platformDemoYanit: /platform-demo ve alt sayfaları (aktif temadan bağımsız, yalnız GET/HEAD, noindex, no-store). Talep formu demoda gönderilmez.
// Veri: F['/~platform/makineler.json'] (veri/platform/makineler.json; fiyat ve stok bilgisi yoktur, bilerek). Görseller F['/tohumexpress-foto/pl-*'] (KV).
import { demoJs, demoYol, demoIletisim, markaDoldur } from './tema-havuz.js';

const PD = '/platform-demo', FY = '/tohumexpress-foto/pl-', ALAN = 'https://platform-alan.invalid';
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const js = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const sayi = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
const SLUG = /^[a-z0-9-]{2,120}$/;
// açıklama paragrafları şablon betiğinde kaçışlanmış metin + <b> olarak üretilir; yine de yalnız <b> bırakılır
const govdeTemiz = (p) => String(p || '').replace(/<(?!\/?b>)[^>]*>/g, '');

let VC = null;
export function plVeri(F) {
  const f = F && F['/~platform/makineler.json'];
  if (!f) return null;
  if (VC && VC.f === f) return VC;
  let d = {}; try { d = JSON.parse(f[2]); } catch (e) {}
  const K = (d.kategoriler || []).filter((k) => k && SLUG.test(k.slug || '')), M = (d.makineler || []).filter((m) => m && SLUG.test(m.slug || ''));
  const KS = {}, S = {}; K.forEach((k) => { KS[k.slug] = k; }); M.forEach((m) => { S[m.slug] = m; });
  return (VC = { f, K, M, KS, S });
}
export const plMakineVar = (F, s) => { const V = SLUG.test(String(s || '')) && plVeri(F); return !!(V && V.S[s]); };

const mAd = (m) => (m.marka ? m.marka + ' ' : '') + m.model;
function ozet(m, kisa) {
  const a = m.anahtar || {}, L = [];
  if (a.calisma) L.push(['Çalışma yüksekliği', sayi(a.calisma) + ' m']);
  if (a.kapasite) L.push([kisa ? 'Kapasite' : 'Platform kapasitesi', a.kapasite]);
  if (!kisa && a.yatay) L.push(['Yatay erişim', sayi(a.yatay) + ' m']);
  if (a.enerji) L.push([kisa ? 'Enerji' : 'Güç kaynağı', a.enerji]);
  else if (kisa && a.yatay) L.push(['Yatay erişim', sayi(a.yatay) + ' m']);
  return L.length ? '<dl class="plOz">' + L.map(([t, d]) => '<div><dt>' + esc(t) + '</dt><dd>' + esc(d) + '</dd></div>').join('') + '</dl>' : '';
}
export function plKart(m, V, h = 'h3') {
  const k = V.KS[m.kat] || {}, a = m.anahtar || {};
  return '<article class="plKart" data-h="' + esc(a.calisma || 0) + '" data-e="' + esc(a.enerji || '') + '">'
    + '<a class="plKart-g" href="/' + m.slug + '" tabindex="-1" aria-hidden="true"><img src="' + FY + 'k-' + m.slug + '.webp" alt="" loading="lazy" width="440" height="440"></a>'
    + '<div class="plKart-i"><p class="plKart-k">' + esc(k.ad || '') + (m.marka ? ' · ' + esc(m.marka) : '') + '</p>'
    + '<' + h + '><a href="/' + m.slug + '">' + esc(m.model) + '</a></' + h + '>' + ozet(m, true)
    + '<div class="plKart-a"><a class="plBtn plBtn-o" href="/teklif-al?makine=' + m.slug + '">Teklif İste</a><a class="plBtn plBtn-c" href="/' + m.slug + '" aria-label="' + esc(mAd(m)) + ' teknik özellikler">İncele</a></div></div></article>';
}

// ---------- öne çıkanlar: her gruptan orta yükseklikteki model ----------
function oneCikan(V) {
  const L = V.K.map((k) => { const G = V.M.filter((m) => m.kat === k.slug); return G[Math.floor((G.length - 1) / 2)]; }).filter(Boolean);
  return L.map((m) => plKart(m, V)).join('') + '<a class="plKart-t" href="/makineler"><b>Tüm makineler</b><span>' + V.M.length + ' modelin çalışma yüksekliği, kapasite ve ölçüleri</span><span class="plBtn plBtn-o">Makineleri incele</span></a>';
}

// ---------- makine listesi ----------
const ARALIK = [['', 'Tümü'], ['0-10', '10 m’ye kadar'], ['10-20', '10–20 m'], ['20-30', '20–30 m'], ['30', '30 m üzeri']];
function liste(V, k) {
  const kat = V.KS[k] || null, L = kat ? V.M.filter((m) => m.kat === k) : V.M;
  const cip = '<nav class="plCip" aria-label="Makine grupları"><a href="/makineler"' + (kat ? '' : ' class="on" aria-current="page"') + '>Tümü <small>' + V.M.length + '</small></a>'
    + V.K.map((x) => '<a href="/makineler?k=' + x.slug + '"' + (x.slug === k ? ' class="on" aria-current="page"' : '') + '>' + esc(x.ad) + ' <small>' + V.M.filter((m) => m.kat === x.slug).length + '</small></a>').join('') + '</nav>';
  const say = (f) => L.filter(f).length;
  const ar = ARALIK.filter(([v]) => !v || say((m) => { const h = (m.anahtar || {}).calisma || 0, r = v.split('-'); return h > +r[0] && h <= (r[1] ? +r[1] : 1e9); }) > 0);
  const en = [...new Set(L.map((m) => (m.anahtar || {}).enerji).filter(Boolean))];
  const flt = '<div class="plFlt" role="group" aria-label="Filtreler">'
    + (ar.length > 2 ? '<div class="plFlt-s"><span>Çalışma yüksekliği</span><div class="plCip">' + ar.map(([v, a]) => '<button type="button" data-fh="' + v + '" aria-pressed="' + (v ? 'false' : 'true') + '">' + esc(a) + '</button>').join('') + '</div></div>' : '')
    + (en.length > 1 ? '<div class="plFlt-s"><span>Güç kaynağı</span><div class="plCip"><button type="button" data-fe="" aria-pressed="true">Tümü</button>' + en.map((x) => '<button type="button" data-fe="' + esc(x) + '" aria-pressed="false">' + esc(x) + '</button>').join('') + '</div></div>' : '')
    + '</div>';
  const fltV = ar.length > 2 || en.length > 1;
  const bas = kat ? kat.ad + ' kiralama' : 'Kiralık platformlar ve iş makineleri';
  const yol = '<nav class="plYol" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span aria-hidden="true">›</span>' + (kat ? '<a href="/makineler">Makineler</a><span aria-hidden="true">›</span><span aria-current="page">' + esc(kat.ad) + '</span>' : '<span aria-current="page">Makineler</span>') + '</nav>';
  return '<div class="plW plSy">' + yol + '<header class="plLs-u"><h1>' + esc(bas) + '</h1><p>' + esc(kat ? kat.aciklama : 'Makaslı, eklemli, teleskopik, dikey, çekilebilir, römorklu ve araçüstü platformlar. Her modelin teknik özelliklerine bakın, uygun makine için teklif isteyin.') + '</p></header>'
    + cip + (fltV ? flt : '') + '<p class="plSonuc" id="plSonuc" role="status" aria-live="polite">' + L.length + ' makine listeleniyor</p>'
    + '<div class="plIz" id="plListe">' + L.map((m) => plKart(m, V, 'h2')).join('') + '</div>'
    + '<div class="plBos" id="plBos" hidden><p>Bu filtrelere uyan makine yok.</p><button type="button" class="plBtn plBtn-c" id="plSifirla">Filtreleri temizle</button></div></div>';
}

// ---------- makine sayfası ----------
function detay(V, m, formH) {
  const k = V.KS[m.kat] || {}, n = Math.max(1, +m.g || 1), ad = mAd(m);
  const gor = Array.from({ length: n }, (_, i) => FY + 'm-' + m.slug + '-' + (i + 1) + '.webp');
  const gal = '<div class="plGal"><div class="plGal-a"><img id="plGalA" src="' + gor[0] + '" alt="' + esc(ad) + '" width="900" height="900" fetchpriority="high"></div>'
    + (n > 1 ? '<div class="plGal-k" role="group" aria-label="Görseller">' + gor.map((g, i) => '<button type="button" data-src="' + g + '" data-alt="' + esc(ad + ' görsel ' + (i + 1)) + '" aria-current="' + (i ? 'false' : 'true') + '" aria-label="' + (i + 1) + '. görsel"><img src="' + g + '" alt="" loading="lazy" width="76" height="76"></button>').join('') + '</div>' : '') + '</div>';
  const wa = 'https://wa.me/905051182929?text=' + encodeURIComponent('Merhaba, ' + ad + ' için kiralama teklifi almak istiyorum.');
  const yol = '<nav class="plYol" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span aria-hidden="true">›</span><a href="/makineler">Makineler</a><span aria-hidden="true">›</span><a href="/makineler?k=' + m.kat + '">' + esc(k.ad || '') + '</a><span aria-hidden="true">›</span><span aria-current="page">' + esc(m.model) + '</span></nav>';
  const tab = (m.ozellik || []).length ? '<table class="plTab"><tbody>' + m.ozellik.map(([a, b]) => '<tr><th scope="row">' + esc(a) + '</th><td>' + esc(b) + '</td></tr>').join('') + '</tbody></table>' : '<p>Teknik özellikler için bize ulaşın.</p>';
  const ac = (m.aciklama || []).map((p) => '<p>' + govdeTemiz(p) + '</p>').join('');
  const benz = V.M.filter((x) => x.kat === m.kat && x.slug !== m.slug).slice(0, 4);
  const sec = '<div class="plMkSec"><img src="' + FY + 'k-' + m.slug + '.webp" alt="" width="44" height="44"><span>' + esc(ad) + '</span></div>';
  const fh = String(formH || '').replace('__MAKINE__', 'm:' + m.slug).replace('</h2>', '</h2>' + sec);
  return '<div class="plW plSy">' + yol + '<div class="plMk">' + gal
    + '<div class="plMk-y"><div class="plMk-b"><p class="plKart-k">' + esc(k.ad || '') + (m.marka ? ' · ' + esc(m.marka) : '') + '</p><h1>' + esc(m.ad) + '</h1>'
    + (m.ozet ? '<p>' + esc(m.ozet) + '</p>' : '') + ozet(m, false)
    + '<div class="plMk-c"><a class="plBtn plBtn-o" href="#plFormMk">Bu makine için teklif al</a><a class="plBtn plBtn-b" href="tel:+905051182929">Ara</a><a class="plBtn plBtn-w" href="' + esc(wa) + '" rel="noopener" target="_blank">WhatsApp</a></div>'
    + '<p class="plNot">Fiyat, uygunluk ve teslim bilgisi teklifle bildirilir.</p></div></div></div>'
    + '<div class="plMk-d"><section aria-labelledby="plTeknikH"><h2 id="plTeknikH">Teknik özellikler</h2>' + tab + '</section>'
    + '<section class="plMk-f" aria-label="Teklif formu"><div class="plKut">' + fh + '</div></section></div>'
    + (ac ? '<section class="plAc plMetin" aria-labelledby="plAcH" style="margin-top:30px"><h2 id="plAcH">Makine hakkında</h2>' + ac + '</section>' : '')
    + (benz.length ? '<section class="plBenz" aria-labelledby="plBenzH"><h2 id="plBenzH">' + esc(k.ad || 'Benzer') + ' grubundaki diğer makineler</h2><div class="plIz">' + benz.map((x) => plKart(x, V)).join('') + '</div></section>' : '')
    + '</div>';
}

const kesBas = (h, t) => h.replace(/<title>[^<]*<\/title>/, '<title>' + esc(t) + '</title>');
const kesAc = (h, t) => h.replace(/(<meta name="description" content=")[^"]*(")/, (_, a, b) => a + esc(t) + b);
const kesKan = (h, y) => h.replace(/(<link rel="canonical" href=")[^"]*(")/, (_, a, b) => a + ALAN + y + b);
const ld = (o) => '<script type="application/ld+json">' + js(o) + '</script>';
const izKutu = (L) => ({ '@type': 'BreadcrumbList', itemListElement: L.map(([n, y], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: ALAN + y })) });

// opt: { sayfa: 'ana-sayfa'|'makineler'|'makine'|'teklif-al'|…, slug, k, makine } → doldurulmuş HTML
export function plSayfa(h, F, opt = {}) {
  const V = plVeri(F); if (!V || typeof h !== 'string') return h;
  const s = opt.sayfa || '';
  if (h.includes('<!--PL_ONE-->')) h = h.replace('<!--PL_ONE-->', () => oneCikan(V));
  if (h.includes('<!--PL_LISTE-->')) {
    const k = V.KS[opt.k] ? opt.k : '', kat = V.KS[k];
    h = h.replace('<!--PL_LISTE-->', () => liste(V, k));
    if (kat) { h = kesKan(kesAc(kesBas(h, kat.ad + ' Kiralama | Firma Adı'), kat.aciklama), '/makineler?k=' + k); }
    h = h.replace('</head>', () => ld({ '@context': 'https://schema.org', ...izKutu([['Ana sayfa', '/'], ['Makineler', '/makineler'], ...(kat ? [[kat.ad, '/makineler?k=' + k]] : [])]) }) + '</head>');
  }
  if (h.includes('<!--PL_MAKINE-->')) {
    const m = V.S[opt.slug]; if (!m) return h;
    const fh = (F['/~platform/form-makine.html'] || [])[2] || '';
    h = h.replace('<!--PL_MAKINE-->', () => detay(V, m, fh));
    const k = V.KS[m.kat] || {};
    h = kesKan(kesAc(kesBas(h, (m.metab || mAd(m)) + ' Kiralama | Firma Adı'), m.ozet || (mAd(m) + ' teknik özellikleri ve kiralama teklifi.')), '/' + m.slug)
      .replace(/(<meta property="og:image" content=")[^"]*(")/, (_, a, b) => a + ALAN + FY + 'm-' + m.slug + '-1.webp' + b);
    h = h.replace('</head>', () => ld({ '@context': 'https://schema.org', '@graph': [izKutu([['Ana sayfa', '/'], ['Makineler', '/makineler'], [k.ad || 'Makineler', '/makineler?k=' + m.kat], [m.model, '/' + m.slug]]),
      { '@type': 'Product', name: m.ad, ...(m.marka ? { brand: { '@type': 'Brand', name: m.marka } } : {}), category: k.ad || undefined, image: ALAN + FY + 'm-' + m.slug + '-1.webp', description: m.ozet || undefined, sku: m.slug }] }) + '</head>');
  }
  // teklif formu: ?makine=<slug> / ?k=<grup> seçili gelir (JS kapalıyken de)
  if (s === 'teklif-al') {
    const v = opt.makine && V.S[opt.makine] ? 'm:' + opt.makine : opt.k && V.KS[opt.k] ? 'k:' + opt.k : '';
    if (v) h = h.replace('<option value="' + v + '">', '<option value="' + v + '" selected>');
  }
  return h;
}

// ---------- /platform-demo ----------
const SAYFA = { '': 'ana-sayfa', makineler: 'makineler', 'teklif-al': 'teklif-al', iletisim: 'iletisim', hakkimizda: 'hakkimizda', 'gizlilik-politikasi': 'gizlilik-politikasi' };
const DEMO_JS = demoJs(PD).replace("if(m!=='get'){", "if(m!=='get'&&!f.hasAttribute('data-pl')){").replace('Demo — sipariş alınmaz, form gönderilmez.', 'Demo — talep gönderilmez; bu sayfa yalnız tasarımı gösterir.');
const DEMO_CSS = '.mtDemoBant{position:relative;z-index:50;background:#081a40;color:#fff;text-align:center;font:600 13px/1.4 Barlow,system-ui,sans-serif;padding:7px 12px;border-bottom:3px solid #f5b301}';
export async function platformDemoYanit(req, env, url, F, opt = {}) {
  const yol = decodeURIComponent(url.pathname).replace(/\/+$/, '');
  if (yol !== PD && !yol.startsWith(PD + '/')) return null;
  const bas = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Demo: yalnız görüntüleme', { status: 405, headers: { Allow: 'GET, HEAD' } });
  const alt = yol.slice(PD.length + 1), ilk = alt.split('/')[0], V = plVeri(F);
  const sayfa = Object.hasOwn(SAYFA, ilk) ? SAYFA[ilk] : V && V.S[ilk] ? 'makine' : null;
  const f = sayfa && !alt.includes('/') && F['/~platform/tohumexpress-' + sayfa + '.html'];
  if (!f) return new Response('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><p>Demo sayfası bulunamadı. <a href="' + PD + '">Demo ana sayfa</a></p>', { status: 404, headers: bas });
  let h = plSayfa(f[2], F, { sayfa, slug: sayfa === 'makine' ? ilk : '', k: url.searchParams.get('k') || '', makine: url.searchParams.get('makine') || '' });
  h = demoYol(demoIletisim(h), PD);
  h = markaDoldur(h, url, { ad: opt.ad || 'HasTürk Platform' });
  const ek = '<meta name="robots" content="noindex,nofollow"><meta name="pl-demo" content="1"><script>var __dp=location.pathname.replace(/^\\/platform-demo(?=\\/|$)/,"")||"/";window.PL_DEMO=1;' + DEMO_JS + '</script><style>' + DEMO_CSS + '</style>';
  h = h.replace(/<meta name="robots"[^>]*>/gi, '').replace('<meta charset="utf-8">', () => '<meta charset="utf-8">' + ek);
  h = h.replace(/<body([^>]*)>/, '<body$1><div class="mtDemoBant">İş Makinesi Kiralama teması · tasarım önizlemesi (demo) — iletişim bilgileri yer tutucudur, talep gönderilmez</div>');
  return new Response(req.method === 'HEAD' ? null : h, { headers: bas });
}
