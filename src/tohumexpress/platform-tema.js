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
  const U = (d.ust || []).filter((u) => u && SLUG.test(u.slug || ''));
  return (VC = { f, K, M, KS, S, U });
}
export const plMakineVar = (F, s) => { const V = SLUG.test(String(s || '')) && plVeri(F); return !!(V && V.S[s]); };

const mAd = (m) => (m.marka ? m.marka + ' ' : '') + m.model;
const ONAY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 6 9 17l-5-5"/></svg>';
const SAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const kgSayi = (t) => (String(t || '').match(/\d+(?:[.,]\d+)?/g) || []).map((x) => +x.replace(',', '.'));
const aralik = (L, f, b) => { const x = L.map(f).filter((n) => n > 0); if (!x.length) return ''; const a = Math.min(...x), z = Math.max(...x); return a === z ? sayi(a) + ' ' + b : sayi(a) + ' – ' + sayi(z) + ' ' + b; };
const enerjiL = (L) => [...new Set(L.map((m) => (m.anahtar || {}).enerji).filter(Boolean))];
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
    + '<div class="plKart-i"><p class="plKart-k">' + (m.marka ? '<b>' + esc(m.marka) + '</b> · ' : '') + esc(k.tur || k.ad || '') + '</p>'
    + '<' + h + '><a href="/' + m.slug + '">' + esc(m.model) + '</a></' + h + '>' + ozet(m, true)
    + '<div class="plKart-a"><a class="plBtn plBtn-o" href="/teklif-al?makine=' + m.slug + '">Teklif İste</a><a class="plBtn plBtn-c" href="/' + m.slug + '" aria-label="' + esc(mAd(m)) + ' teknik özellikler">İncele</a></div></div></article>';
}

// ---------- öne çıkanlar: her gruptan orta yükseklikteki model ----------
function oneCikan(V) {
  const L = V.K.map((k) => { const G = V.M.filter((m) => m.kat === k.slug); return G[Math.floor((G.length - 1) / 2)]; }).filter(Boolean);
  return L.map((m) => plKart(m, V)).join('') + '<a class="plKart-t" href="/makineler"><b>Tüm makineler</b><span>Her modelin çalışma yüksekliği, kapasitesi ve ölçüleri</span><span class="plBtn plBtn-o">Makineleri incele</span></a>';
}

// ---------- makine listesi / kategori sayfası ----------
const ARALIK = [['', 'Tümü'], ['0-10', '10 m’ye kadar'], ['10-20', '10–20 m'], ['20-30', '20–30 m'], ['30', '30 m üzeri']];
function karsilastir(L, V) {
  const yat = L.some((m) => (m.anahtar || {}).yatay), en = L.some((m) => (m.anahtar || {}).enerji);
  return '<section class="plKs" aria-labelledby="plKsH"><h2 id="plKsH">Modelleri karşılaştırın</h2><div class="plTw"><table class="plKsT"><thead><tr><th scope="col">Model</th><th scope="col">Çalışma yüksekliği</th>'
    + (yat ? '<th scope="col">Yatay erişim</th>' : '') + '<th scope="col">Kapasite</th>' + (en ? '<th scope="col">Güç</th>' : '') + '<th scope="col"><span class="plGz">Teklif</span></th></tr></thead><tbody>'
    + L.map((m) => { const a = m.anahtar || {}; return '<tr><th scope="row"><a href="/' + m.slug + '">' + esc(mAd(m)) + '</a></th><td>' + (a.calisma ? sayi(a.calisma) + ' m' : '–') + '</td>'
      + (yat ? '<td>' + (a.yatay ? sayi(a.yatay) + ' m' : '–') + '</td>' : '') + '<td>' + esc(a.kapasite || '–') + '</td>' + (en ? '<td>' + esc(a.enerji || '–') + '</td>' : '')
      + '<td><a class="plKsT-t" href="/teklif-al?makine=' + m.slug + '">Teklif iste</a></td></tr>'; }).join('')
    + '</tbody></table></div></section>';
}
function liste(V, k) {
  const kat = V.KS[k] || null, L = kat ? V.M.filter((m) => m.kat === k) : V.M;
  const UST = V.U.length ? V.U : [{ slug: '', ad: '' }];
  const cip = '<nav class="plCip plCip-k" aria-label="Makine grupları"><a href="/makineler"' + (kat ? '' : ' class="on" aria-current="page"') + '>Tümü</a>'
    + V.K.map((x) => '<a href="/makineler?k=' + x.slug + '"' + (x.slug === k ? ' class="on" aria-current="page"' : '') + '>' + esc(x.ad) + '</a>').join('') + '</nav>';
  const say = (f) => L.filter(f).length;
  const ar = ARALIK.filter(([v]) => !v || say((m) => { const h = (m.anahtar || {}).calisma || 0, r = v.split('-'); return h > +r[0] && h <= (r[1] ? +r[1] : 1e9); }) > 0);
  const en = enerjiL(L);
  const flt = '<div class="plFlt" role="group" aria-label="Filtreler">'
    + (ar.length > 2 ? '<div class="plFlt-s"><span>Çalışma yüksekliği</span><div class="plCip">' + ar.map(([v, a]) => '<button type="button" data-fh="' + v + '" aria-pressed="' + (v ? 'false' : 'true') + '">' + esc(a) + '</button>').join('') + '</div></div>' : '')
    + (en.length > 1 ? '<div class="plFlt-s"><span>Güç kaynağı</span><div class="plCip"><button type="button" data-fe="" aria-pressed="true">Tümü</button>' + en.map((x) => '<button type="button" data-fe="' + esc(x) + '" aria-pressed="false">' + esc(x) + '</button>').join('') + '</div></div>' : '')
    + '</div>';
  const fltV = ar.length > 2 || en.length > 1;
  const yol = '<nav class="plYol" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span aria-hidden="true">›</span>' + (kat ? '<a href="/makineler">Makineler</a><span aria-hidden="true">›</span><span aria-current="page">' + esc(kat.ad) + '</span>' : '<span aria-current="page">Makineler</span>') + '</nav>';
  let bas;
  if (kat) {
    const bil = [['Çalışma yüksekliği', aralik(L, (m) => (m.anahtar || {}).calisma, 'm')], ['Yatay erişim', aralik(L, (m) => (m.anahtar || {}).yatay, 'm')],
      ['Kapasite', aralik(L, (m) => Math.max(0, ...kgSayi((m.anahtar || {}).kapasite)), 'kg')], ['Güç kaynağı', enerjiL(L).join(' / ')]].filter((x) => x[1]);
    const ust = V.U.find((u) => u.slug === kat.ust), kom = V.K.filter((x) => x.ust && x.ust === kat.ust && x.slug !== kat.slug);
    bas = '<header class="plKb"><div class="plKb-m">' + (ust ? '<p class="plUstB">' + esc(ust.ad) + '</p>' : '') + '<h1>Kiralık ' + esc(kat.ad) + '</h1><p>' + esc(kat.aciklama) + '</p>'
      + (kat.secim ? '<div class="plKb-s"><b>Ne zaman tercih edilir?</b><span>' + esc(kat.secim) + '</span></div>' : '')
      + (bil.length ? '<dl class="plKb-b">' + bil.map(([t, d]) => '<div><dt>' + esc(t) + '</dt><dd>' + esc(d) + '</dd></div>').join('') + '</dl>' : '')
      + '<div class="plKb-c"><a class="plBtn plBtn-o" href="/teklif-al?k=' + kat.slug + '">Bu grup için teklif iste ' + SAG + '</a>' + (kom.length ? '<span class="plKb-l">Aynı türde: ' + kom.map((x) => '<a href="/makineler?k=' + x.slug + '">' + esc(x.ad) + '</a>').join(', ') + '</span>' : '') + '</div></div>'
      + (kat.foto ? '<div class="plKb-g"><img src="' + FY + kat.foto + '.webp" alt="' + esc(kat.ad) + '" width="900" height="675" fetchpriority="high"></div>' : '') + '</header>';
  } else {
    bas = '<header class="plLs-u"><h1>Kiralık platformlar ve iş makineleri</h1><p>Makaslı, dikey, çekilebilir, eklemli, teleskopik, römorklu ve araçüstü platformlar. Her modelin teknik özelliklerine bakın, uygun makine için teklif isteyin.</p></header>';
  }
  return '<div class="plW plSy">' + yol + bas + cip + (fltV ? flt : '') + '<p class="plGz" id="plSonuc" role="status" aria-live="polite"></p>'
    + '<div class="plIz" id="plListe">' + L.map((m) => plKart(m, V, 'h2')).join('') + '</div>'
    + '<div class="plBos" id="plBos" hidden><p>Bu filtrelere uyan makine yok.</p><button type="button" class="plBtn plBtn-c" id="plSifirla">Filtreleri temizle</button></div>'
    + (kat && L.length > 1 ? karsilastir(L, V) : '') + '</div>';
}

// ---------- makine sayfası ----------
const OGRUP = [['e', 'Erişim ve kapasite'], ['o', 'Ölçüler ve ağırlık'], ['h', 'Hareket, güç ve donanım']];
function teknik(m) {
  const R = (m.ozellik || []).filter((r) => r && r[0] && r[1]);
  if (!R.length) return '<p>Teknik özellikler için bize ulaşın.</p>';
  const satir = (r) => '<tr><th scope="row">' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>';
  const G = OGRUP.map(([g, ad]) => [ad, R.filter((r) => (r[2] || 'h') === g)]).filter((x) => x[1].length);
  return '<div class="plTk2">' + G.map(([ad, L]) => '<div class="plTkG"><h3>' + esc(ad) + '</h3><table class="plTab"><tbody>' + L.map(satir).join('') + '</tbody></table></div>').join('') + '</div>';
}
function detay(V, m, formH) {
  const k = V.KS[m.kat] || {}, n = Math.max(1, +m.g || 1), ad = mAd(m), a = m.anahtar || {};
  const gor = Array.from({ length: n }, (_, i) => FY + 'm-' + m.slug + '-' + (i + 1) + '.webp');
  const gal = '<div class="plGal"><div class="plGal-a"><img id="plGalA" src="' + gor[0] + '" alt="' + esc(ad) + '" width="900" height="900" fetchpriority="high"></div>'
    + (n > 1 ? '<div class="plGal-k" role="group" aria-label="Görseller">' + gor.map((g, i) => '<button type="button" data-src="' + g + '" data-alt="' + esc(ad + ' görsel ' + (i + 1)) + '" aria-current="' + (i ? 'false' : 'true') + '" aria-label="' + (i + 1) + '. görsel"><img src="' + g + '" alt="" loading="lazy" width="76" height="76"></button>').join('') + '</div>' : '') + '</div>';
  const wa = 'https://wa.me/905051182929?text=' + encodeURIComponent('Merhaba, ' + ad + ' için kiralama teklifi almak istiyorum.');
  const yol = '<nav class="plYol" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span aria-hidden="true">›</span><a href="/makineler">Makineler</a><span aria-hidden="true">›</span><a href="/makineler?k=' + m.kat + '">' + esc(k.ad || '') + '</a><span aria-hidden="true">›</span><span aria-current="page">' + esc(m.model) + '</span></nav>';
  const kb = [['Çalışma yüksekliği', a.calisma ? sayi(a.calisma) + ' m' : ''], ['Yatay erişim', a.yatay ? sayi(a.yatay) + ' m' : ''], ['Platform kapasitesi', a.kapasite || ''], ['Güç kaynağı', a.enerji || '']].filter((x) => x[1]);
  const ac = (m.aciklama || []).map((p) => '<p>' + govdeTemiz(p) + '</p>').join('');
  const benz = V.M.filter((x) => x.kat === m.kat && x.slug !== m.slug).sort((x, y) => Math.abs(((x.anahtar || {}).calisma || 0) - (a.calisma || 0)) - Math.abs(((y.anahtar || {}).calisma || 0) - (a.calisma || 0))).slice(0, 4);
  const sec = '<div class="plMkSec"><img src="' + FY + 'k-' + m.slug + '.webp" alt="" width="44" height="44"><span>' + esc(ad) + '</span></div>';
  const fh = String(formH || '').replace('__MAKINE__', 'm:' + m.slug).replace('</h2>', '</h2>' + sec);
  const sek = [['plTeknik', 'Teknik özellikler'], ...(ac ? [['plHakkinda', 'Makine hakkında']] : []), ['plFormMk', 'Teklif al'], ...(benz.length ? [['plBenz', 'Benzer makineler']] : [])];
  return '<div class="plW plSy">' + yol + '<div class="plMk">' + gal
    + '<div class="plMk-y"><div class="plMk-b"><p class="plMk-e"><a href="/makineler?k=' + m.kat + '">' + esc(k.tur || k.ad || '') + '</a>' + (m.marka ? '<span>' + esc(m.marka) + '</span>' : '') + '</p>'
    + '<h1>' + esc(ad) + '<span>' + esc(k.tur || '') + '</span></h1>'
    + (m.ozet ? '<p class="plMk-oz">' + esc(m.ozet) + '</p>' : '')
    + (kb.length ? '<dl class="plMk-k n' + kb.length + '">' + kb.map(([t, d]) => '<div><dt>' + esc(t) + '</dt><dd>' + esc(d) + '</dd></div>').join('') + '</dl>' : '')
    + '<div class="plMk-c"><a class="plBtn plBtn-o" href="#plFormMk">Bu makine için teklif al ' + SAG + '</a><a class="plBtn plBtn-b" href="tel:+905051182929">Ara</a><a class="plBtn plBtn-w" href="' + esc(wa) + '" rel="noopener" target="_blank">WhatsApp</a></div>'
    + '<ul class="plMk-g"><li>' + ONAY + 'Günlük, haftalık, aylık ya da proje bazlı kiralama</li><li>' + ONAY + 'Operatörlü ya da operatörsüz seçenek</li><li>' + ONAY + 'Fiyat, teslim ve nakliye teklifte yazılı bildirilir</li></ul></div></div></div>'
    + '<nav class="plMkN" aria-label="Sayfa bölümleri"><div>' + sek.map(([id, t]) => '<a href="#' + id + '">' + esc(t) + '</a>').join('') + '</div></nav>'
    + '<div class="plMk-d"><div class="plMk-s"><section id="plTeknik" class="plMk-bl" aria-labelledby="plTeknikH"><h2 id="plTeknikH">Teknik özellikler</h2>' + teknik(m)
    + '<p class="plMk-dn">Değerler üretici teknik verileridir; sahadaki koşullara göre uygunluk teklif aşamasında birlikte değerlendirilir.</p></section>'
    + (ac ? '<section id="plHakkinda" class="plMk-bl plAc" aria-labelledby="plAcH"><h2 id="plAcH">Makine hakkında</h2>' + ac + '</section>' : '') + '</div>'
    + '<aside class="plMk-f" aria-label="Teklif formu"><div class="plKut">' + fh + '</div></aside></div>'
    + (benz.length ? '<section class="plBenz" id="plBenz" aria-labelledby="plBenzH"><div class="plB-u"><h2 id="plBenzH">Benzer makineler</h2><a class="plB-l" href="/makineler?k=' + m.kat + '">Tüm ' + esc((k.ad || '').toLocaleLowerCase('tr')) + ' ' + SAG + '</a></div><div class="plIz">' + benz.map((x) => plKart(x, V)).join('') + '</div></section>' : '')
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
    if (kat) h = h.replace('</head>', () => ld({ '@context': 'https://schema.org', '@type': 'ItemList', name: kat.ad, itemListElement: V.M.filter((m) => m.kat === k).map((m, i) => ({ '@type': 'ListItem', position: i + 1, url: ALAN + '/' + m.slug, name: mAd(m) })) }) + '</head>');
    h = h.replace('</head>', () => ld({ '@context': 'https://schema.org', ...izKutu([['Ana sayfa', '/'], ['Makineler', '/makineler'], ...(kat ? [[kat.ad, '/makineler?k=' + k]] : [])]) }) + '</head>');
  }
  if (h.includes('<!--PL_MAKINE-->')) {
    const m = V.S[opt.slug]; if (!m) return h;
    const fh = (F['/~platform/form-makine.html'] || [])[2] || '';
    h = h.replace('<!--PL_MAKINE-->', () => detay(V, m, fh));
    const k = V.KS[m.kat] || {};
    h = kesKan(kesAc(kesBas(h, mAd(m) + ' ' + (k.tur || '') + ' Kiralama | Firma Adı'), m.ozet || (mAd(m) + ' teknik özellikleri ve kiralama teklifi.')), '/' + m.slug)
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
