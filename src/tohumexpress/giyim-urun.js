// Giyim teması: ürün sayfası gövdesi (galeri + yapışkan satın alma paneli). Aynı işlev iki yerde çalışır:
//  - sunucuda (tema-havuz.js > giyimDemoYanit, worker > giyim teması ürün sayfası): ilk HTML'de ürünün kendi bilgisi bulunur;
//  - tarayıcıda (scripts/giyim-sablon.py bu dosyayı "export" sözcükleri çıkarılmış olarak sayfaya gömer): sunucu doldurmadıysa aynı işaretlemeyi çizer.
// Veri: P = { slug, ad, kat, katAd, alt, fiyat, eski, img, galeri[], v: [[ "Renk / Beden", fiyat, eski, stok(0|1), görsel, kod ], …],
//             renkler?: [[ad, #rrggbb]], oz?: { kumas, kalip, boy, yaka, kol, model, bakim[], olcu }, kisa, aciklama (temiz HTML) }
// opt = { bakim: { kod: ad } (Moda ve Beden > BAKIM), iade: gün, esik: TL }
export function gyEsc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
export function gyTL(n) { n = +n || 0; return '₺' + n.toLocaleString('tr-TR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
export function gyRB(ad) { var p = String(ad || '').split(' / '); return p.length === 2 && p[0].trim() && p[1].trim() ? [p[0].trim(), p[1].trim()] : null; }
// Varyantlardan renk ve beden listeleri (sıra korunur); renkler kodsuzsa adından tahmin edilmez, gri yuvarlak + ad gösterilir
export function gyRenkBeden(P) {
  var R = [], B = [], S = {}, G = {};
  (P.v || []).forEach(function (x) { var rb = gyRB(x[0]); if (!rb) return; if (R.indexOf(rb[0]) < 0) R.push(rb[0]); if (B.indexOf(rb[1]) < 0) B.push(rb[1]); S[rb[0] + '|' + rb[1]] = x[3] ? 1 : 0; if (!G[rb[0]] && x[4]) G[rb[0]] = x[4]; });
  var K = {}; (P.renkler || []).forEach(function (r) { K[r[0]] = r[1]; });
  return { renk: R, beden: B, stok: S, gorsel: G, kod: K };
}
var KALIP = { Slim: 'Vücudu saran dar kesim. İki beden arasında kalırsanız büyük olanı seçin.', Regular: 'Standart kesim. Her zamanki bedeninizi seçebilirsiniz.', Oversize: 'Bol ve rahat kesim. Daha oturan bir görünüm için bir beden küçük seçebilirsiniz.' };
export function gyUrunHtml(P, opt) {
  opt = opt || {}; var e = gyEsc, o = P.oz || {}, rb = gyRenkBeden(P), r0 = rb.renk.filter(function (r) { return rb.beden.some(function (b) { return rb.stok[r + '|' + b]; }); })[0] || rb.renk[0] || '';
  var G = (P.galeri && P.galeri.length ? P.galeri : [P.img]).filter(Boolean); if (!G.length) G = ['/tohumexpress-foto/gy-yer.webp'];
  var ind = P.eski && P.eski > P.fiyat ? Math.round((1 - P.fiyat / P.eski) * 100) : 0, iade = +opt.iade || 14, esik = +opt.esik || 975;
  var kat = '/kategori?k=' + encodeURIComponent(P.kat || ''), altU = kat + '&alt=' + encodeURIComponent(P.alt || '');
  var gal = G.map(function (g, i) { return '<figure class="gyG-f"><img src="' + e(g) + '" alt="' + e(P.ad) + (i ? ' – görsel ' + (i + 1) : '') + '"' + (i ? ' loading="lazy"' : ' fetchpriority="high"') + ' width="900" height="1200"></figure>'; }).join('');
  var nokta = G.length > 1 ? '<div class="gyG-n" aria-hidden="true">' + G.map(function (_, i) { return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('') + '</div>' : '';
  var renk = rb.renk.length ? '<div class="gyS"><div class="gyS-h"><span>Renk: <b id="gyRkAd">' + e(r0) + '</b></span></div><div class="gyRk" role="radiogroup" aria-label="Renk">' + rb.renk.map(function (r) {
    var k = rb.kod[r]; return '<button type="button" role="radio" class="gyRk-b' + (r === r0 ? ' on' : '') + '" data-renk="' + e(r) + '" aria-checked="' + (r === r0) + '" aria-label="' + e(r) + '" title="' + e(r) + '"><i style="background:' + e(k || '#d9d4cc') + '"></i></button>'; }).join('') + '</div></div>' : '';
  var tek = rb.beden.length === 1 && /^(standart|tek beden|std)$/i.test(rb.beden[0]);
  var beden = rb.beden.length && !tek ? '<div class="gyS"><div class="gyS-h"><span>Beden: <b id="gyBdAd">Seçin</b></span><button type="button" class="gyLk" data-gy-tablo>Beden tablosu</button></div><div class="gyBd" role="radiogroup" aria-label="Beden">' + rb.beden.map(function (b) {
    var var1 = rb.stok[r0 + '|' + b]; return '<button type="button" role="radio" class="gyBd-b' + (var1 ? '' : ' yok') + '" data-beden="' + e(b) + '" aria-checked="false"' + (var1 ? '' : ' aria-label="' + e(b) + ' – tükendi"') + '>' + e(b) + '</button>'; }).join('') + '</div>'
    + '<div class="gyS-a"><button type="button" class="gyLk" data-gy-bul>Bedenimi bul</button><span id="gyOner" class="gyOner" hidden></span></div><p class="gyUy" id="gyUy" role="status" aria-live="polite"></p></div>' : '<p class="gyUy" id="gyUy" role="status" aria-live="polite"></p>';
  var kalip = o.kalip ? '<p class="gyKl"><b>Kalıp: ' + e(o.kalip) + '</b>' + (KALIP[o.kalip] ? ' — ' + e(KALIP[o.kalip]) : '') + (o.model ? '<br><span>' + e(o.model) + '</span>' : '') + '</p>' : o.model ? '<p class="gyKl"><span>' + e(o.model) + '</span></p>' : '';
  var bk = (o.bakim || []).filter(function (k) { return !opt.bakim || opt.bakim[k]; });
  var oz = [['Kumaş', o.kumas], ['Kalıp', o.kalip], ['Boy', o.boy && o.boy !== 'Normal' ? o.boy : ''], ['Yaka', o.yaka], ['Kol', o.kol], ['Ölçü', o.olcu]].filter(function (x) { return x[1]; });
  var acik = P.aciklama || ('<p>' + e(P.kisa || '') + '</p>');
  var ak = '<details class="gyA" open><summary>Ürün açıklaması</summary><div class="gyA-i">' + acik + (oz.length ? '<dl class="gyDl">' + oz.map(function (x) { return '<dt>' + e(x[0]) + '</dt><dd>' + e(x[1]) + '</dd>'; }).join('') + '</dl>' : '') + '</div></details>'
    + (o.kumas || bk.length ? '<details class="gyA"><summary>Kumaş ve bakım</summary><div class="gyA-i">' + (o.kumas ? '<p><b>İçerik:</b> ' + e(o.kumas) + '</p>' : '') + (bk.length ? '<ul class="gyBk">' + bk.map(function (k) { return '<li data-bk="' + e(k) + '">' + e(opt.bakim ? opt.bakim[k] : k) + '</li>'; }).join('') + '</ul>' : '') + '</div></details>' : '')
    + (o.kalip || o.model ? '<details class="gyA"><summary>Kalıp ve model ölçüsü</summary><div class="gyA-i">' + (o.kalip ? '<p><b>' + e(o.kalip) + ' kalıp.</b> ' + e(KALIP[o.kalip] || '') + '</p>' : '') + (o.model ? '<p>' + e(o.model) + '.</p>' : '') + '<p><button type="button" class="gyLk" data-gy-tablo>Beden tablosunu aç</button></p></div></details>' : '')
    + '<details class="gyA"><summary>Teslimat, iade ve değişim</summary><div class="gyA-i"><ul><li>Stoktaki ürünler 1–2 iş günü içinde kargoya verilir.</li><li><b>975 TL</b> ve üzeri siparişlerde kargo ücretsizdir.</li><li>Teslimattan sonra <b>' + iade + ' gün</b> içinde iade ya da beden değişimi talep edebilirsiniz; ürün kullanılmamış ve etiketi üzerinde olmalıdır.</li><li>Ayrıntılar <a href="/teslimat-ve-iade">Teslimat ve İade</a> sayfasındadır.</li></ul></div></details>';
  return '<div class="gyU" id="gyU" data-slug="' + e(P.slug) + '">'
    + '<nav class="gyCr" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span>/</span>' + (P.katAd ? '<a href="' + e(kat) + '">' + e(P.katAd) + '</a><span>/</span>' : '') + (P.alt && P.katAd ? '<a href="' + e(altU) + '">' + e(P.alt) + '</a><span>/</span>' : '') + '<span aria-current="page">' + e(P.ad) + '</span></nav>'
    + '<div class="gyU-g"><div class="gyG" id="gyGal" data-n="' + G.length + '" aria-label="Ürün görselleri">' + gal + '</div>' + nokta
    + '<aside class="gyU-p" aria-label="Satın alma"><div class="gyU-pi">'
    + '<p class="gyU-kat">' + e([P.katAd, P.alt].filter(Boolean).join(' · ')) + '</p><h1 class="gyU-h">' + e(P.ad) + '</h1>'
    + '<div class="gyFy" id="gyFy"><b>' + gyTL(P.fiyat) + '</b>' + (ind ? '<s>' + gyTL(P.eski) + '</s><em>%' + ind + ' indirim</em>' : '') + '</div><p class="gyKdv">KDV dahil</p>'
    + renk + beden + kalip
    + '<button type="button" class="gyEkle" id="gyEkle"' + (P.stok === 0 ? ' disabled' : '') + '>' + (P.stok === 0 ? 'Tükendi' : 'Sepete ekle') + '</button>'
    + '<div class="row2 gyRow"><button type="button" class="now2" id="gyHemen">Hemen al</button><a class="wa2" id="gyWa" href="https://wa.me/905051182929?text=' + encodeURIComponent(P.ad) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .1-1.3c0-.1-.2-.2-.4-.3z"/></svg>WhatsApp<span class="wk">’tan sor</span></a></div>'
    + '<ul class="gyHz"><li><b>Kargo:</b> 1–2 iş günü içinde kargoda</li><li><b>Ücretsiz kargo:</b> ' + gyTL(esik).replace('₺', '') + ' TL ve üzeri</li><li><b>İade ve değişim:</b> ' + iade + ' gün içinde, ücretsiz</li></ul>'
    + ak + '</div></aside></div></div>';
}
