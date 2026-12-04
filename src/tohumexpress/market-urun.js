// Market teması ürün sayfası: ürün türüne göre düzen (gıda, taze/tartılı, temizlik, kişisel bakım, ev, bebek).
// Tek kaynak: aynı işlevler hem sunucuda (tema-havuz.js > marketDemoYanit: ilk HTML'de ürünün kendi bilgisi) hem tarayıcıda
// (scripts/market-sablon.py bu dosyayı "export" sözcükleri silinerek sayfa betiğine gömer) çalışır. Bu yüzden dosyada import yoktur.
// Tohum Express ve ilaclamapompasi sayfalarına dokunmaz; yalnız /~market/ şablonları ve /market-demo kullanır.

export function mkEsc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
export function mkTl(n) { n = +n || 0; return '₺' + n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
export function mkSayi(n) { return (+n || 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 }); }

// Ürün türü: veri alanı yoksa kategoriden
export function mkTur(u) {
  if (u.tur) return u.tur;
  var k = u.kat || '';
  return k === 'temizlik' ? 'temizlik' : k === 'kisisel-bakim' ? 'bakim' : k === 'ev-yasam' ? 'ev' : k === 'bebek' ? 'bebek' : u.tartili ? 'taze' : 'gida';
}
// Satış birimi: tartılı ürünlerde fiyat 0,5 kg içindir (sepet tam sayı adetle çalışır: 1 adet = 0,5 kg)
export function mkMiktar(u, n) { return u.tartili ? mkSayi(n * 0.5) + ' kg' : n + ' adet'; }
export function mkKgFiyat(u, fiyat) { return u.tartili ? fiyat * 2 : fiyat; }
// Birim fiyat (₺/kg, ₺/L, ₺/adet): ambalajlı ürünlerde ölçüden hesaplanır
export function mkBirim(u, fiyat) {
  if (u.tartili) return '';
  var o = +u.olcu || 0, b = u.olcu_birim || '';
  if (!o || !b) return '';
  if (b === 'adet') return o > 1 ? mkTl(fiyat / o) + ' / adet' : '';
  if (o === 1) return '';
  return mkTl(fiyat / o) + ' / ' + b;
}

var IK = {
  ekle: '<path d="M12 5v14M5 12h14"/>', saat: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', sepet: '<path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  kamyon: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>', degis: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>',
  wa: '<path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3 3z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.1-2.1l.8-1-1-2z"/>'
};
export function mkIk(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (IK[k] || '') + '</svg>'; }

function bolum(baslik, ic, sinif) { return ic ? '<section class="mkBb' + (sinif ? ' ' + sinif : '') + '"><h2>' + baslik + '</h2>' + ic + '</section>' : ''; }
function p(t) { return t && t !== '—' ? '<p>' + mkEsc(t) + '</p>' : ''; }
function besinTablo(b, bebek) {
  if (!b) return '';
  var S = [['Enerji', b.enerji, ' kcal'], ['Yağ', b.yag, ' g'], ['Doymuş yağ', b.doymus, ' g', 1], ['Karbonhidrat', b.karb, ' g'], ['Şekerler', b.seker, ' g', 1], ['Lif', b.lif, ' g'], ['Protein', b.protein, ' g'], ['Tuz', b.tuz, ' g']];
  var r = S.filter(function (x) { return x[1] != null; }).map(function (x) { return '<tr' + (x[3] ? ' class="ic"' : '') + '><th scope="row">' + x[0] + '</th><td>' + mkSayi(x[1]) + x[2] + '</td></tr>'; }).join('');
  return '<table class="mkBesin"><caption>Ortalama besin değerleri · ' + mkEsc(b.baz || '100 g') + (bebek ? ' (hazırlanmamış toz)' : '') + '</caption><tbody>' + r + '</tbody></table>';
}
function spec(L) {
  L = L.filter(function (x) { return x[1] && x[1] !== '—'; });
  return L.length ? '<dl class="mkSpec">' + L.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + mkEsc(x[1]) + '</dd>'; }).join('') + '</dl>' : '';
}

// u: ürün bilgisi (ornek-urunler.json biçimi), c: { fiyat, eski, stok, img, galeri } (fiyat tartılıda 0,5 kg içindir),
// o: { katAd, altAd, kok ('' ya da '/market-demo'), aciklama (temiz HTML), tes: teslimat satırı metni, min: minimum sepet }
export function mkUrunHtml(u, c, o) {
  o = o || {}; c = c || {};
  var kok = o.kok || '', tur = mkTur(u), ad = u.ad || u.slug, fiyat = +c.fiyat || 0, eski = +c.eski > fiyat ? +c.eski : 0;
  var kgF = mkKgFiyat(u, fiyat), kgE = eski ? mkKgFiyat(u, eski) : 0, ind = eski ? Math.round((1 - fiyat / eski) * 100) : 0;
  var stok = c.stok == null ? 1 : +c.stok, az = !u.tartili && stok > 0 && stok <= 5;
  var katU = kok + '/kategori?k=' + encodeURIComponent(u.kat || ''), altU = katU + '&alt=' + encodeURIComponent(u.alt || '');
  var gorsel = (c.galeri && c.galeri[0]) || c.img || '/tohumexpress-foto/mk-yer.webp';
  var yol = '<nav class="mkYol" aria-label="Sayfa yolu"><a href="' + kok + '/">Ana sayfa</a><span aria-hidden="true">›</span>' + (o.katAd ? '<a href="' + mkEsc(katU) + '">' + mkEsc(o.katAd) + '</a><span aria-hidden="true">›</span>' : '')
    + (o.altAd ? '<a href="' + mkEsc(altU) + '">' + mkEsc(o.altAd) + '</a><span aria-hidden="true">›</span>' : '') + '<span>' + mkEsc(ad) + '</span></nav>';
  var rz = (ind ? '<span class="mkRz">%' + ind + ' indirim</span>' : '') + ((u.ozellik || []).indexOf('Organik') >= 0 ? '<span class="mkRz y">Organik</span>' : '');
  var gal = (c.galeri && c.galeri.length > 1) ? '<div class="mkU-k">' + c.galeri.slice(0, 6).map(function (g, i) { return '<button type="button" data-mkgal="' + mkEsc(g) + '" aria-label="Görsel ' + (i + 1) + '"' + (i ? '' : ' aria-current="true"') + '><img src="' + mkEsc(g) + '" alt="" loading="lazy"></button>'; }).join('') + '</div>' : '';
  var mq = [];
  if (u.tartili) mq.push('Tartılı satış · <b>0,5 kg</b> adımlarla');
  else if (u.miktar) mq.push('<b>' + mkEsc(u.miktar) + '</b>');
  if (u.mensei) mq.push('Menşei: <b>' + mkEsc(u.mensei) + '</b>');
  if (u.yas_beden) mq.push('<b>' + mkEsc(u.yas_beden) + '</b>');
  var bf = u.tartili ? '1 kg fiyatı · sepette 0,5 kg = ' + mkTl(fiyat) : mkBirim(u, fiyat) ? 'Birim fiyat: ' + mkBirim(u, fiyat) : '';
  var st = stok <= 0 ? '<p class="mkU-st yok">Şu an stokta yok</p>' : az ? '<p class="mkU-st az">Son ' + stok + ' adet</p>' : '<p class="mkU-st">Stokta</p>';
  var tn = u.tartili ? '<div class="mkU-tn"><b>Tartı farkı hakkında</b>Meyve, sebze ve tartılı ürünler tek tek seçilip tartılarak hazırlanır; teslim edilen ağırlık seçtiğiniz miktardan biraz farklı olabilir. Tutar, seçtiğiniz miktar üzerinden hesaplanır.</div>' : '';
  var al = '<div class="mkU-al" id="mkAl" data-s="' + mkEsc(u.slug) + '">'
    + '<div class="mkU-fy' + (ind ? ' ind' : '') + '"><b>' + mkTl(kgF) + (u.tartili ? '<small style="font-size:16px;font-weight:700"> / kg</small>' : '') + '</b>' + (kgE ? '<s>' + mkTl(kgE) + '</s><span class="mkRz">%' + ind + '</span>' : '') + '</div>'
    + (bf ? '<p class="mkU-bf">' + bf + '</p>' : '<p class="mkU-bf">KDV dahil</p>') + st + tn
    + (stok > 0 ? '<div class="mkU-sa"><div class="mkAd b" role="group" aria-label="Miktar"><button type="button" data-mkq="-1" aria-label="Azalt">−</button><output id="mkQ" aria-live="polite">' + (u.tartili ? '1 kg' : '1 adet') + '</output><button type="button" data-mkq="1" aria-label="Arttır">+</button></div>'
      + '<button type="button" class="mkBtn" id="mkEkle">' + mkIk('sepet') + 'Sepete ekle</button></div><p class="mkU-sp" id="mkSp" aria-live="polite"></p>'
      + '<div class="mkU-r2"><button type="button" class="mkBtn ik" id="mkHemen">Hemen al</button><a class="mkBtn mkWa" id="mkWa" href="#" target="_blank" rel="noopener">' + mkIk('wa') + 'WhatsApp\'tan sor</a></div>'
      : '<button type="button" class="mkBtn ik" style="width:100%" data-add="' + mkEsc(u.slug) + '">Gelince haber ver</button>')
    + '<div class="mkU-tes"><div>' + mkIk('saat') + '<span><b id="mkUTes">' + mkEsc(o.tes || 'Teslimat saatinizi sepette seçin') + '</b><small>Teslimat gün ve saat aralığı sepet adımında seçilir.</small></span></div>'
    + (o.min ? '<div>' + mkIk('kamyon') + '<span>Minimum sepet tutarı ' + mkTl(o.min) + '</span></div>' : '')
    + '<div>' + mkIk('degis') + '<span>Ürün stokta kalmazsa ne yapılacağını sepette siz seçersiniz.</span></div></div></div>';
  var ust = yol + '<div class="mkU"><div class="mkU-g"><div class="mkU-gi' + (/\/mk-yer\./.test(gorsel) ? ' mkK-yok' : '') + '">' + (/\/mk-yer\./.test(gorsel) ? '<span class="mkK-yt">' + mkEsc(o.altAd || o.katAd || '') + '</span>' : '<img id="mkGorsel" src="' + mkEsc(gorsel) + '" alt="' + mkEsc(ad) + '" fetchpriority="high">') + '<div class="mkK-rz">' + rz + '</div>' + (/\/mk-kat-/.test(gorsel) ? '<span class="mkK-tm">Temsilî görsel</span>' : '') + '</div>' + gal + '</div>'
    + '<div class="mkU-i">' + (u.marka ? '<a class="mkU-mr" href="' + kok + '/kategori?marka=' + encodeURIComponent(u.marka) + '">' + mkEsc(u.marka) + '</a>' : '') + '<h1>' + mkEsc(ad) + '</h1>'
    + '<div class="mkU-mq">' + mq.join('<span aria-hidden="true">·</span>') + '</div>'
    + ((u.ozellik || []).length ? '<div class="mkOz">' + u.ozellik.map(function (x) { return '<span>' + mkEsc(x) + '</span>'; }).join('') + '</div>' : '') + al + '</div></div>';

  // ---------- ayrıntılar: türe göre ----------
  var ac = o.aciklama || p(u.kisa);
  var sol = '', sag = '';
  var gida = tur === 'gida' || tur === 'taze' || (tur === 'bebek' && u.besin);
  if (gida) {
    sol += bolum('Ürün bilgisi', ac);
    sol += bolum('İçindekiler', p(u.icindekiler));
    sol += bolum('Alerjen bilgisi', u.alerjen ? '<p><b>' + mkEsc(u.alerjen) + '</b></p>' : '<p>Ambalaj bilgisine göre bilinen bir alerjen bildirilmemiştir. Alerjiniz varsa ambalajdaki etiketi kontrol edin.</p>', 'al');
    if (tur === 'bebek') sol += bolum('Kullanım', p(u.kullanim)) + bolum('Önemli uyarı', p(u.uyari), 'uy');
    sag += bolum('Besin değerleri', besinTablo(u.besin, tur === 'bebek'));
    sag += bolum('Saklama ve raf ömrü', spec([['Saklama', u.saklama], ['Raf ömrü', u.raf_omru], ['Menşei', u.mensei], [u.tartili ? 'Satış' : 'Miktar', u.tartili ? '0,5 kg adımlarla, tartılı' : u.miktar], ['Yaş', u.yas_beden]]));
  } else {
    sol += bolum('Ürün bilgisi', ac);
    sol += bolum(tur === 'bebek' ? 'Kullanım ve beden' : 'Kullanım', p(u.kullanim));
    sol += bolum('İçerik', p(u.icindekiler));
    sol += bolum('Uyarılar', p(u.uyari), 'uy');
    sag += bolum('Ürün özellikleri', spec([[tur === 'bebek' ? 'Yaş / beden' : '', tur === 'bebek' ? u.yas_beden : ''], [u.olcu_birim === 'L' ? 'Hacim' : u.olcu_birim === 'adet' ? 'Adet / ölçü' : 'Ağırlık', u.miktar],
      ['Birim fiyat', mkBirim(u, fiyat)], ['Marka', u.marka], ['Menşei', u.mensei], ['Saklama', u.saklama], ['Kullanım süresi', u.raf_omru]].filter(function (x) { return x[0]; })));
  }
  var alt = '<div class="mkU-d"><div>' + sol + '</div><div>' + sag + '</div></div>'
    + '<section class="mkBlk" id="mkBirlikteB" hidden><div class="mkBas"><div><h2>Birlikte alınanlar</h2><p>Bu ürünle sık sepete eklenenler.</p></div></div><ul class="mkRaf" id="mkBirlikte"></ul></section>'
    + '<section class="mkBlk" id="mkBenzerB" hidden><div class="mkBas"><div><h2>Benzer ürünler</h2></div><a href="' + mkEsc(u.alt ? altU : katU) + '">Tümünü gör →</a></div><ul class="mkRaf" id="mkBenzer"></ul></section>';
  return ust + alt;
}
