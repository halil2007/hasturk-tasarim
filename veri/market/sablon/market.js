/* MK: Market teması istemci katmanı. Veri: window.MK_KAT (reyon ağacı), window.MK_U (ürün ölçü/tür bilgisi, varsa), window.MK_AYAR (teslimat ayarları),
   sayfanın ürünleri (URUN / CANLI). Sepet altyapısı ortaktır (localStorage teSepet, SEPET/kaydet); tartılı üründe 1 adet = 0,5 kg. */
(function () {
  'use strict';
  var d = document, W = window, B = d.body, K = W.MK_KAT || [], SAY = W.MK_SAYFA || '', UX = W.MK_U || {};
  var A = (function (a) { var v = { bolge: 'Teslimat bölgesi', bolgeler: [], saatler: ['09:00-12:00', '12:00-15:00', '15:00-18:00', '18:00-21:00'], hazirlik: 2, gun: 4, min: 250, slot: true, yoksa: true };
    for (var k in a) if (a[k] != null) v[k] = a[k]; return v; })(W.MK_AYAR || {});
  var KI = {}; K.forEach(function (k, i) { KI[k[0]] = { s: k[0], ad: k[1], kisa: k[2], ac: k[3], g: k[4], alt: k[5] || [], i: i }; });
  var ALTAD = {}; K.forEach(function (k) { (k[5] || []).forEach(function (a) { ALTAD[k[0] + '|' + a[1]] = a[0]; ALTAD[k[0] + '|' + a[0]] = a[0]; }); });
  var YER = '/tohumexpress-foto/mk-yer.webp';
  // önizleme (/market-demo) altında çalışırken yol öneki: __dp demo betiğince tanımlanır (sayfadaki yol, önek olmadan)
  var YOL = typeof __dp !== 'undefined' ? __dp : location.pathname, P0 = location.pathname.replace(/\/+$/, '') || '/';
  var KOK = typeof __dp !== 'undefined' ? P0.slice(0, P0.length - (__dp === '/' ? 0 : __dp.length)).replace(/\/$/, '') : '';
  var git = function (u) { location.href = KOK + u; };
  var $ = function (id) { return d.getElementById(id); };
  var es = mkEsc, tl = mkTl, sy = function (n) { return (+n || 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 }); };
  var nr = function (s) { return String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/î/g, 'i').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); };
  var sv = function (y) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + y + '</svg>'; };
  var IK = { x: '<path d="M6 6l12 12M18 6 6 18"/>', ara: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', ekle: '<path d="M12 5v14M5 12h14"/>', sil: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    bul: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M8 10.5h5M10.5 8v5"/>', sol: '<path d="m15 6-6 6 6 6"/>', sag: '<path d="m9 6 6 6-6 6"/>',
    ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', saat: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' };
  var ls = { al: function (k, v) { try { var x = JSON.parse(localStorage.getItem(k)); return x == null ? v : x; } catch (e) { return v; } }, yaz: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

  // ---------- ürünler ----------
  var _L = null, _I = {};
  function tahmin(ad) { // ölçü bilgisi yoksa addan (500 g, 1 L, 10'lu…)
    var m = String(ad || '').match(/(\d+(?:[.,]\d+)?)\s*(kg|gr|g|lt|l|ml|cl)\b/i), o = { b: '', o: 0 };
    if (m) { var n = parseFloat(m[1].replace(',', '.')), b = m[2].toLowerCase(); o = b === 'kg' ? { b: 'kg', o: n } : b === 'g' || b === 'gr' ? { b: 'kg', o: n / 1000 } : b === 'ml' ? { b: 'L', o: n / 1000 } : b === 'cl' ? { b: 'L', o: n / 100 } : { b: 'L', o: n }; o.m = m[0]; }
    else { var a = String(ad || '').match(/(\d+)\s*(?:'?l[ıiuü]|adet)\b/i); if (a) o = { b: 'adet', o: +a[1], m: a[1] + ' adet' }; }
    return o;
  }
  function urunler() {
    if (_L) return _L;
    var C = W.CANLI || {}, U = typeof URUN !== 'undefined' ? URUN : {}, KC = typeof KAT_C !== 'undefined' ? KAT_C : {}, GZ = W.GIZLI_U || {}, L = [], g = {};
    var im = function (x) { return x ? (/^https?:|^\//.test(x) ? x : typeof IMG === 'function' ? IMG(x) : x) : YER; };
    var ekle = function (s, ad, m, f, o, st, img, k, alt) {
      if (g[s] || !ad) return; g[s] = 1; var x = UX[s] || {}, t = x.b ? x : tahmin(ad);
      k = x.k || k || ''; var a = x.a || (alt && ALTAD[k + '|' + alt]) || '';
      var u = { s: s, ad: ad, m: m || '', f: +f || 0, o: +o > +f ? +o : 0, st: !!st, sn: x.st != null ? +x.st : st ? 99 : 0, g: im(img), k: k, a: a, q: x.m || t.m || '', ol: +(x.o || t.o) || 0, b: x.b || t.b || '',
        t: !!x.t, oz: x.oz || [], mn: x.mn || '', cs: x.cs || 0, tr: x.tr || '', y: x.y || '' };
      if (u.t) u.q = '1 kg';
      L.push(u); _I[s] = u;
    };
    Object.keys(U).forEach(function (s) { var u = U[s], c = C[s] || {}; if (!u || c.aktif === false || c.gizle || GZ[s]) return; ekle(s, u[0], u[1], u[2], u[3], u[4], u[5], KC[s] || c.kategori, (c.alt || [])[0]); });
    Object.keys(C).forEach(function (s) { var c = C[s]; if (!c || c.aktif === false || c.gizle) return; ekle(s, c.ad, c.marka, c.fiyat, c.eski, c.stok == null || c.stok > 0, c.img, c.kategori, (c.alt || [])[0]); });
    L.forEach(function (u) { var k = KI[u.k]; u.n = ' ' + nr(u.ad + ' ' + u.m + ' ' + (k ? k.ad : '') + ' ' + altAd(u.k, u.a)) + ' '; u.na = ' ' + nr(u.ad) + ' '; });
    return (_L = L);
  }
  function altAd(k, a) { var x = KI[k]; if (!x || !a) return ''; var r = x.alt.filter(function (y) { return y[0] === a; })[0]; return r ? r[1] : ''; }
  var bul = function (s) { urunler(); return _I[s]; };
  var kgF = function (u) { return u.t ? u.f * 2 : u.f; };
  var birim = function (u) {
    if (u.t || !u.ol || !u.b) return ''; if (u.b === 'adet') return u.ol > 1 ? tl(u.f / u.ol) + ' / adet' : ''; if (u.ol === 1) return '';
    return tl(u.f / u.ol) + ' / ' + u.b;
  };
  var birimSay = function (u) { return u.t ? u.f * 2 : u.ol && u.b !== 'adet' ? u.f / u.ol : u.f; };
  var miktar = function (u, n) { return u && u.t ? sy(n * 0.5) + ' kg' : n + ' adet'; };
  var maks = function (u) { return !u ? 99 : u.t ? Math.max(2, Math.min(40, u.sn * 2 || 40)) : Math.max(1, Math.min(99, u.sn || 99)); };

  // ---------- sepet ----------
  var sepetL = function () { if (typeof SEPET !== 'undefined') return SEPET; var L = ls.al('teSepet', []); return Array.isArray(L) ? L.filter(function (x) { return x && bul(x[0]); }) : []; };
  var adetOf = function (s) { var x = sepetL().filter(function (y) { return y[0] === s; })[0]; return x ? x[1] : 0; };
  var toplam = function () { return sepetL().reduce(function (t, x) { var u = bul(x[0]) || (typeof P === 'function' && P(x[0])) || { f: 0 }; return t + (u.f != null ? u.f : u.fiyat || 0) * x[1]; }, 0); };
  var kalemSay = function () { return sepetL().length; };
  var ESK = function () { return typeof ESIK !== 'undefined' ? ESIK : A.esik != null ? +A.esik : 975; }, UCR = function () { return typeof KARGO !== 'undefined' ? KARGO : +A.ucret || 0; };
  function mkSet(s, n) {
    var u = bul(s); n = Math.max(0, Math.min(maks(u), Math.round(n))); var once = adetOf(s);
    if (typeof SEPET !== 'undefined') {
      var i = SEPET.findIndex(function (x) { return x[0] === s; });
      if (n <= 0) { if (i >= 0) SEPET.splice(i, 1); } else if (i < 0) SEPET.push([s, n]); else SEPET[i][1] = n;
      if (typeof kaydet === 'function') kaydet();
    } else {
      var L = ls.al('teSepet', []); if (!Array.isArray(L)) L = []; var j = L.findIndex(function (x) { return x[0] === s; });
      if (n <= 0) { if (j >= 0) L.splice(j, 1); } else if (j < 0) L.push([s, n]); else L[j][1] = n; ls.yaz('teSepet', L);
    }
    if (n > once) { var S = ls.al('mkSik', {}); S[s] = (S[s] || 0) + 1; ls.yaz('mkSik', S); try { var it = W.teKalem && teKalem(s, n - once); if (it && W.teGA) teGA('add_to_cart', { value: it.price * (n - once), items: [it] }); } catch (e) {} }
    if (typeof ciz === 'function') { try { ciz(); } catch (e) {} } else if (typeof sayacGuncelle === 'function') sayacGuncelle();
    yenile();
  }
  W.mkSet = mkSet;
  function adim(s, kucuk) { // kart/satır: Sepete ekle ya da − miktar +
    var u = bul(s), n = adetOf(s);
    if (!u) return '';
    if (!u.st) return '<button type="button" class="mkEk yok" data-add="' + es(s) + '">Gelince haber ver</button>';
    if (!n) return '<button type="button" class="mkEk" data-mkek="' + es(s) + '" aria-label="' + es(u.ad) + ' sepete ekle">' + sv(IK.ekle) + (kucuk ? 'Ekle' : 'Sepete ekle') + '</button>';
    return '<div class="mkAd" role="group" aria-label="' + es(u.ad) + ' sepetteki miktar"><button type="button" data-mkd="' + es(s) + '" data-y="-1" aria-label="Azalt">−</button><output aria-live="polite">' + miktar(u, n) + '</output><button type="button" data-mkd="' + es(s) + '" data-y="1" aria-label="Arttır"' + (n >= maks(u) ? ' disabled' : '') + '>+</button></div>';
  }
  function kart(s, etiket) {
    var u = bul(s); if (!u) return '';
    var ind = u.o ? Math.round((1 - u.f / u.o) * 100) : 0, az = u.st && !u.t && u.sn > 0 && u.sn <= 5;
    var rz = (ind >= 5 ? '<span class="mkRz">%' + ind + '</span>' : '') + (u.oz.indexOf('Organik') >= 0 ? '<span class="mkRz y">Organik</span>' : '') + (az ? '<span class="mkRz s">Son ' + u.sn + ' adet</span>' : '') + (etiket ? '<span class="mkRz c">' + es(etiket) + '</span>' : '');
    var fv = typeof favBtn === 'function' ? '<div class="mkK-fav">' + favBtn(s) + '</div>' : '';
    var bf = u.t ? '' : birim(u);
    return '<li class="mkK" data-mks="' + es(s) + '">' + fv + '<a class="mkK-g' + (/\/mk-yer\./.test(u.g) ? ' mkK-yok' : '') + '" href="/' + encodeURIComponent(s) + '" tabindex="-1" aria-hidden="true">' + (/\/mk-yer\./.test(u.g) ? '<span class="mkK-yt">' + es(altAd(u.k, u.a) || (KI[u.k] ? KI[u.k].ad : '')) + '</span>' : '<img src="' + es(u.g) + '" alt="" loading="lazy" width="300" height="300">') + '<span class="mkK-rz">' + rz + '</span>' + (/\/mk-kat-/.test(u.g) ? '<span class="mkK-tm">Temsilî görsel</span>' : '') + '</a>'
      + '<div class="mkK-b"><div class="mkK-f' + (ind ? ' ind' : '') + '"><b>' + tl(kgF(u)) + (u.t ? '<small style="font-size:12px;font-weight:700"> /kg</small>' : '') + '</b>' + (u.o ? '<s>' + tl(u.t ? u.o * 2 : u.o) + '</s>' : '') + '</div>'
      + '<a class="mkK-a" href="/' + encodeURIComponent(s) + '">' + es(u.ad) + '</a>'
      + '<span class="mkK-u">' + (u.t ? 'Kg fiyatı · 0,5 kg adım' : es(u.q || '') + (bf ? ' · ' + bf : '')) + '</span>'
      + '<div class="mkK-s" data-mkst="' + es(s) + '">' + adim(s, 1) + '</div></div></li>';
  }
  W.mkKart = kart;
  function satirK(u) { // Ürün Bul ve arama önerisi satırı
    return '<div class="mkSat" data-mks="' + es(u.s) + '"><img src="' + es(u.g) + '" alt="" loading="lazy"><div><a href="/' + encodeURIComponent(u.s) + '">' + es(u.ad) + '</a><small>' + es([u.m, u.t ? 'Tartılı' : u.q].filter(Boolean).join(' · ')) + '</small></div>'
      + '<div style="text-align:right"><span class="fy">' + tl(kgF(u)) + (u.t ? '/kg' : '') + '</span><div class="mkK-s" data-mkst="' + es(u.s) + '">' + adim(u.s, 1) + '</div></div></div>';
  }
  function yenile() {
    [].forEach.call(d.querySelectorAll('[data-mkst]'), function (x) { x.innerHTML = adim(x.getAttribute('data-mkst'), !x.closest('.mkU')); });
    var top = toplam(), n = sepetL().reduce(function (t, x) { return t + x[1]; }, 0);
    [].forEach.call(d.querySelectorAll('.cnt'), function (c) { c.textContent = kalemSay(); c.classList.toggle('mkBos0', !kalemSay()); });
    var ut = $('mkUstTop'); if (ut) ut.textContent = tl(top);
    var um = $('mkUstMin'), ub2 = $('mkUstBarI'), mn = +A.min || 0;
    if (um) um.textContent = !kalemSay() ? 'Sepetim' : mn && top < mn ? 'Min. sepete ' + tl(mn - top) : kalemSay() + ' ürün';
    if (ub2) { ub2.style.width = (mn ? Math.min(100, top / mn * 100) : 100).toFixed(1) + '%'; ub2.parentNode.classList.toggle('ok', !mn || top >= mn); ub2.parentNode.hidden = !kalemSay() || !mn; }
    var sb = d.querySelector('.mkSepetB'); if (sb) sb.setAttribute('aria-label', 'Sepetim: ' + kalemSay() + ' ürün, ' + tl(top));
    if (_cek && _cek.classList.contains('acik')) cekCiz();
    mini(top);
    if (SAY === 'urun') urunSepetNot();
    return n;
  }
  W.mkYenile = yenile;
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-mkek],[data-mkd]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.hasAttribute('data-mkek')) { var s = b.getAttribute('data-mkek'), u = bul(s); mkSet(s, u && u.t ? 2 : 1); var y = d.querySelector('[data-mkst="' + s + '"] output'); if (y) { var bb = y.parentNode.querySelector('[data-y="1"]'); if (bb && b === d.activeElement) bb.focus(); } duyur((u ? u.ad : 'Ürün') + ' sepete eklendi'); bildir(u); return; }
    var s2 = b.getAttribute('data-mkd'), n = adetOf(s2) + (+b.getAttribute('data-y')); mkSet(s2, n);
    var o = d.querySelector('[data-mkst="' + s2 + '"] [data-y="' + b.getAttribute('data-y') + '"]'); if (o) o.focus();
  }, true);
  var _ts, _tz; function bildir(u) { // görsel bildirim; ekran okuyucuya duyur() söyler
    if (!u || SAY === 'sepet') return;
    if (!_ts) { _ts = d.createElement('div'); _ts.className = 'mkTst'; _ts.setAttribute('aria-hidden', 'true'); B.appendChild(_ts); _ts.addEventListener('click', function (e) { if (e.target.closest('[data-mkcek]')) { e.preventDefault(); _ts.classList.remove('acik'); cekAc(); } }); }
    _ts.innerHTML = '<img src="' + es(u.g) + '" alt=""><div><small>' + sv(IK.ok) + 'Sepete eklendi</small><b>' + es(u.ad) + '</b></div><button type="button" data-mkcek tabindex="-1">Sepeti aç</button>';
    _ts.classList.add('acik'); clearTimeout(_tz); _tz = setTimeout(function () { _ts.classList.remove('acik'); }, 2800);
  }
  var _du; function duyur(t) { if (!_du) { _du = d.createElement('div'); _du.className = 'mkSr'; _du.setAttribute('role', 'status'); B.appendChild(_du); } _du.textContent = ''; setTimeout(function () { _du.textContent = t; }, 30); }

  // ---------- teslimat aralıkları ----------
  var GUNAD = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'], AYAD = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var ymd = function (t) { return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); };
  function gunler() {
    var R = [], now = new Date();
    // demo önizlemede saat sabit (09:30): ziyaret saatine göre bugünün aralıkları hep dolu görünmesin
    if (KOK) now = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 30);
    var sa = (A.saatler || []).filter(function (x) { return /^\d\d:\d\d-\d\d:\d\d$/.test(x); });
    for (var i = 0; i < Math.max(1, Math.min(7, +A.gun || 4)); i++) {
      var t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      R.push({ id: ymd(t), ad: i === 0 ? 'Bugün' : i === 1 ? 'Yarın' : GUNAD[t.getDay()], tarih: t.getDate() + ' ' + AYAD[t.getMonth()], uzun: t.getDate() + ' ' + AYAD[t.getMonth()] + ' ' + GUNAD[t.getDay()],
        s: sa.map(function (x) { var h = x.split('-')[0].split(':'), bas = new Date(t.getFullYear(), t.getMonth(), t.getDate(), +h[0], +h[1]); return { id: x, ad: x.replace('-', '–'), ok: bas - now >= (+A.hazirlik || 0) * 36e5 }; }) });
    }
    return R;
  }
  function ilkSlot() { var G = gunler(); for (var i = 0; i < G.length; i++) for (var j = 0; j < G[i].s.length; j++) if (G[i].s[j].ok) return { g: G[i], s: G[i].s[j] }; return null; }
  function secili() { var v = String(ls.al('mkSlot', '') || ''), p = v.split('|'), G = gunler(); for (var i = 0; i < G.length; i++) if (G[i].id === p[0]) for (var j = 0; j < G[i].s.length; j++) if (G[i].s[j].id === p[1] && G[i].s[j].ok) return { g: G[i], s: G[i].s[j] }; return null; }
  var YOKSA = [['degistir', 'Benzeriyle değiştirin', 'Aynı türde, yakın fiyatta bir ürünle değiştiririz.'], ['ara', 'Beni arayın', 'Hazırlık sırasında sizi arar, birlikte karar veririz.'], ['iptal', 'Ürünü iptal edin', 'Ürün siparişten çıkarılır, tutarı alınmaz.']];
  var yoksa = function () { var v = ls.al('mkYoksa', 'degistir'); return YOKSA.some(function (x) { return x[0] === v; }) ? v : 'degistir'; };
  var bolgeAd = function () { var bl = (A.bolgeler || []).filter(Boolean), v = ls.al('mkBolge', ''); return bl.indexOf(v) >= 0 ? v : A.bolge || bl[0] || 'Bölge seçin'; };
  var gunKisa = function (g) { return g.ad === 'Bugün' || g.ad === 'Yarın' ? g.ad : g.tarih; };
  function serit() {
    var b = $('mkTesBolge'), s = $('mkTesSaat'); if (b) b.textContent = bolgeAd();
    var x = secili(), ilk = ilkSlot();
    if (s) s.textContent = !A.slot ? 'Teslimat bilgisi' : x ? gunKisa(x.g) + ' ' + x.s.ad : ilk ? gunKisa(ilk.g) + ' ' + ilk.s.ad : 'Saat seçin';
    var t = d.querySelector('.mkTsec'); if (t) t.setAttribute('aria-label', 'Teslimat: ' + bolgeAd() + ', ' + (s ? s.textContent : '') + '. Bölge ve saati değiştir');
  }
  W.mkMik = function (sl, n, kisa) { var u = bul(sl), m = miktar(u, n); return kisa ? (u && u.t ? m : String(n)) : m; }; // ödeme özeti: tartılı üründe rozet ve satır kg gösterir
  W.mkNot = function (not) { // ödeme: teslimat zamanı, eksik ürün tercihi ve tartılı ürünler sipariş notuna eklenir
    var P2 = [], x = A.slot ? secili() || null : null;
    if (x) P2.push('Teslimat: ' + x.g.uzun + ' ' + x.s.ad);
    if (A.yoksa) { var y = yoksa(); P2.push('Ürün bulunamazsa: ' + YOKSA.filter(function (z) { return z[0] === y; })[0][1]); }
    var T = sepetL().map(function (z) { var u = bul(z[0]); return u && u.t ? u.ad + ' ' + miktar(u, z[1]) : ''; }).filter(Boolean);
    if (T.length) P2.push('Tartılı ürünler (1 adet = 0,5 kg): ' + T.join(', '));
    var n = String(not || '').trim(); return (P2.join(' · ') + (n ? ' · Not: ' + n : '')).slice(0, 1000);
  };
  var _pg = '';
  function pencere(odak) {
    var p = $('mkPen'); if (!p) { p = d.createElement('div'); p.id = 'mkPen'; p.className = 'mkPen'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-labelledby', 'mkPenB'); B.appendChild(p);
      p.addEventListener('click', function (e) {
        if (e.target === p || e.target.closest('[data-kapat]')) { p.classList.remove('acik'); var o = d.querySelector('.mkTsec'); if (o) o.focus(); return; }
        var bg = e.target.closest('[data-pbol]'); if (bg) { ls.yaz('mkBolge', bg.getAttribute('data-pbol')); serit(); pencere('[data-pbol="' + bg.getAttribute('data-pbol') + '"]'); return; }
        var gg = e.target.closest('[data-pgun]'); if (gg) { _pg = gg.getAttribute('data-pgun'); pencere('[data-pgun="' + _pg + '"]'); return; }
        var ss = e.target.closest('[data-psaat]'); if (ss) { ls.yaz('mkSlot', ss.getAttribute('data-psaat')); serit(); tesYenile(); pencere('[data-psaat="' + ss.getAttribute('data-psaat') + '"]'); }
      });
      p.addEventListener('keydown', function (e) { if (e.key !== 'Tab') return; var F = p.querySelectorAll('button:not([disabled]),a[href]'), f = F[0], l = F[F.length - 1]; if (e.shiftKey && d.activeElement === f) { e.preventDefault(); l.focus(); } else if (!e.shiftKey && d.activeElement === l) { e.preventDefault(); f.focus(); } });
    }
    var G = gunler(), bl = (A.bolgeler || []).filter(Boolean), x = secili(), ilk = ilkSlot();
    var gs = _pg || (x ? x.g.id : ilk ? ilk.g.id : G[0].id), g = G.filter(function (z) { return z.id === gs; })[0] || G[0];
    var h = '<div><div class="mkPen-h"><h2 id="mkPenB">Teslimat bölgesi ve saati</h2><button type="button" class="mkUB-x" data-kapat aria-label="Kapat">' + sv(IK.x) + '</button></div>';
    h += '<h3>Bölge</h3>' + (bl.length > 1 ? '<div class="mkPen-c" role="group" aria-label="Teslimat bölgesi">' + bl.map(function (b) { return '<button type="button" data-pbol="' + es(b) + '" aria-pressed="' + (b === bolgeAd()) + '">' + es(b) + '</button>'; }).join('') + '</div>' : '<p class="mkPen-b">' + es(bolgeAd()) + '</p>');
    if (A.slot) {
      h += '<h3>Gün</h3><div class="mkGun" role="group" aria-label="Teslimat günü">' + G.map(function (z) { var ok = z.s.some(function (t) { return t.ok; }); return '<button type="button" data-pgun="' + z.id + '" aria-pressed="' + (z.id === g.id) + '"' + (ok ? '' : ' disabled') + '><b>' + es(z.ad) + '</b><small>' + es(ok ? z.tarih : 'Dolu') + '</small></button>'; }).join('') + '</div>';
      h += '<h3>Saat aralığı</h3><div class="mkSaat" role="group" aria-label="Saat aralığı">' + g.s.map(function (t) { var on = x && x.g.id === g.id && x.s.id === t.id; return '<button type="button" data-psaat="' + g.id + '|' + t.id + '" aria-pressed="' + !!on + '"' + (t.ok ? '' : ' disabled') + '>' + es(t.ad) + (t.ok ? '' : '<small>Dolu</small>') + '</button>'; }).join('') + '</div>';
    }
    h += '<ul class="mkPen-i">' + (A.min ? '<li><span>Minimum sepet tutarı</span><b>' + tl(A.min) + '</b></li>' : '') + '<li><span>Teslimat ücreti</span><b>' + (UCR() ? tl(UCR()) + ' · ' + tl(ESK()) + ' ve üzeri ücretsiz' : 'Ücretsiz') + '</b></li></ul>'
      + '<button type="button" class="mkBtn" data-kapat style="width:100%">' + (x ? 'Tamam' : 'Kapat') + '</button></div>';
    p.innerHTML = h; p.classList.add('acik');
    var f = odak && p.querySelector(odak); (f || p.querySelector('[aria-pressed=true]') || p.querySelector('button')).focus();
  }
  d.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-mkbolge]')) { e.preventDefault(); _pg = ''; pencere(); } });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var p = $('mkPen'); if (p) p.classList.remove('acik'); ubKapat(); onKapat(); filtKapat(); megaKapat(); cekKapat(); } });

  // ---------- mini sepet ----------
  var _mini;
  function mini(top) {
    if (SAY === 'sepet' || SAY === 'odeme') return;
    if (!_mini) { _mini = d.createElement('div'); _mini.className = 'mkMini'; _mini.setAttribute('aria-label', 'Sepet özeti'); B.appendChild(_mini); }
    var n = kalemSay(); _mini.hidden = !n; B.classList.toggle('mkMiniAcik', !!n); if (!n) return;
    var mn = +A.min || 0, es2 = ESK(), m, y, ok;
    if (mn && top < mn) { m = 'Minimum sepete ' + tl(mn - top) + ' kaldı'; y = top / mn * 100; ok = 0; }
    else if (UCR() && top < es2) { m = 'Ücretsiz teslimata ' + tl(es2 - top) + ' kaldı'; y = top / es2 * 100; ok = 0; }
    else { m = 'Teslimat ücretsiz'; y = 100; ok = 1; }
    _mini.innerHTML = '<div class="mkMini-i"><b>' + n + ' ürün · ' + tl(top) + '</b><small>' + m + '</small><span class="mkBar2' + (ok ? ' ok' : '') + '"><i style="width:' + Math.min(100, y).toFixed(1) + '%"></i></span></div><a href="/sepet">Sepete git</a>';
  }

  // ---------- yan sepet çekmecesi (masaüstü) ----------
  var _cek, _cekOnce;
  function cekCiz() {
    var S = sepetL(), top = toplam();
    _cek.querySelector('.mkCek-p').innerHTML = '<div class="mkCek-h"><h2 id="mkCekB">Sepetim <small>' + (S.length ? S.length + ' ürün' : '') + '</small></h2><button type="button" class="mkUB-x" data-cekk aria-label="Kapat">' + sv(IK.x) + '</button></div>'
      + (S.length ? '<div class="mkCek-m">' + minHtml(top) + '</div><div class="mkCek-l">' + S.map(function (x) { var u = bul(x[0]); return u ? satirK(u) : ''; }).join('') + '</div>'
        + '<div class="mkCek-a"><div><span>Ara toplam</span><b>' + tl(top) + '</b></div><a class="mkBtn" href="/sepet">Sepete git</a></div>'
        : '<div class="mkCek-bos"><b>Sepetiniz boş</b><p>Ürün kartlarındaki Ekle düğmesiyle sepete ürün ekleyebilirsiniz.</p><button type="button" class="mkBtn ik" data-cekk>Alışverişe devam et</button></div>');
  }
  function cekKapat() { if (!_cek || !_cek.classList.contains('acik')) return; _cek.classList.remove('acik'); B.style.overflow = ''; if (_cekOnce && _cekOnce.focus) _cekOnce.focus(); }
  function cekAc() {
    _cekOnce = d.activeElement;
    if (!_cek) { _cek = d.createElement('div'); _cek.className = 'mkCek'; _cek.setAttribute('role', 'dialog'); _cek.setAttribute('aria-modal', 'true'); _cek.setAttribute('aria-labelledby', 'mkCekB');
      _cek.innerHTML = '<div class="mkCek-o" data-cekk></div><aside class="mkCek-p"></aside>'; B.appendChild(_cek);
      _cek.addEventListener('click', function (e) { if (e.target.closest('[data-cekk]')) cekKapat(); });
      _cek.addEventListener('keydown', function (e) { if (e.key !== 'Tab') return; var F = _cek.querySelectorAll('button:not([disabled]),a[href]'), f = F[0], l = F[F.length - 1]; if (e.shiftKey && d.activeElement === f) { e.preventDefault(); l.focus(); } else if (!e.shiftKey && d.activeElement === l) { e.preventDefault(); f.focus(); } }); }
    cekCiz(); _cek.classList.add('acik'); B.style.overflow = 'hidden'; setTimeout(function () { var x = _cek.querySelector('.mkUB-x'); if (x) x.focus(); }, 30);
  }
  W.mkSepetAc = cekAc;
  d.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a.mkSepetB'); if (!a || SAY === 'sepet' || SAY === 'odeme' || W.innerWidth < 901) return; e.preventDefault(); e.stopPropagation(); cekAc(); }, true);

  // ---------- mega menü (Tüm kategoriler) ----------
  var _mg = $('mkMega'), _mgB = d.querySelector('[data-mkmega]');
  function megaKapat() { if (!_mg || _mg.hidden) return; _mg.hidden = true; B.classList.remove('mkMegaAcik'); if (_mgB) _mgB.setAttribute('aria-expanded', 'false'); }
  function megaReyon(k) {
    var x = KI[k]; if (!x) return; var S = sayilar();
    [].forEach.call(_mg.querySelectorAll('.mkMega-l a'), function (a) { a.classList.toggle('on', a.getAttribute('data-k') === k); });
    _mg.querySelector('.mkMega-r').innerHTML = '<div><h3>' + es(x.ad) + '</h3><p>' + es(x.ac) + '</p><ul>' + x.alt.map(function (a) { return '<li><a href="/kategori?k=' + k + '&alt=' + a[0] + '">' + es(a[1]) + '<small>' + (S.a[k + '|' + a[0]] || 0) + '</small></a></li>'; }).join('') + '</ul><a class="mkMega-t" href="/kategori?k=' + k + '">Tüm ' + es(x.ad) + ' ürünleri (' + (S.n[k] || 0) + ')</a></div><img src="' + es(x.g) + '" alt="" loading="lazy">';
  }
  function megaAc() {
    if (!_mg.firstChild) {
      _mg.innerHTML = '<div class="wrap"><nav class="mkMega-l" aria-label="Reyonlar">' + K.map(function (k) { return '<a href="/kategori?k=' + k[0] + '" data-k="' + k[0] + '"><img src="' + es(k[4]) + '" alt="" loading="lazy">' + es(k[1]) + '</a>'; }).join('') + '</nav><div class="mkMega-r"></div></div>';
      var z; _mg.querySelector('.mkMega-l').addEventListener('mouseover', function (e) { var a = e.target.closest('a[data-k]'); if (!a) return; clearTimeout(z); z = setTimeout(function () { megaReyon(a.getAttribute('data-k')); }, 60); });
      _mg.querySelector('.mkMega-l').addEventListener('focusin', function (e) { var a = e.target.closest('a[data-k]'); if (a) megaReyon(a.getAttribute('data-k')); });
    }
    var kq = new URLSearchParams(location.search).get('k'); megaReyon(KI[kq] ? kq : K[0][0]);
    _mg.hidden = false; B.classList.add('mkMegaAcik'); _mgB.setAttribute('aria-expanded', 'true');
  }
  if (_mg && _mgB) {
    _mgB.addEventListener('click', function (e) { e.preventDefault(); if (W.innerWidth < 901) { ub(); return; } if (_mg.hidden) { megaAc(); var f = _mg.querySelector('.mkMega-l a.on') || _mg.querySelector('a'); if (f && e.detail === 0) f.focus(); } else megaKapat(); });
    d.addEventListener('click', function (e) { if (!_mg.hidden && !_mg.contains(e.target) && !_mgB.contains(e.target)) megaKapat(); });
  }

  // ---------- başlık: kaydırınca tek satır ----------
  (function () { var h = $('mkH'); if (!h) return; var k = false, t = 0;
    var bak = function () { var y = W.scrollY || 0; if (!k && y > 160) { k = true; h.classList.add('mkKucuk'); megaKapat(); } else if (k && y < 40) { k = false; h.classList.remove('mkKucuk'); } };
    W.addEventListener('scroll', function () { if (!t) t = requestAnimationFrame(function () { t = 0; bak(); }); }, { passive: true }); bak(); })();

  // ---------- yatay raflar: masaüstünde oklar ----------
  function raflar() {
    [].forEach.call(d.querySelectorAll('ul.mkRaf'), function (r) {
      if (r.parentNode.classList.contains('mkRafK')) { durum(r); return; }
      var k = d.createElement('div'); k.className = 'mkRafK'; r.parentNode.insertBefore(k, r); k.appendChild(r);
      k.insertAdjacentHTML('beforeend', '<button type="button" class="mkRafO o" aria-label="Önceki ürünler" tabindex="-1">' + sv(IK.sol) + '</button><button type="button" class="mkRafO s" aria-label="Sonraki ürünler" tabindex="-1">' + sv(IK.sag) + '</button>');
      k.addEventListener('click', function (e) { var b = e.target.closest('.mkRafO'); if (!b) return; r.scrollBy({ left: (b.classList.contains('o') ? -1 : 1) * r.clientWidth * 0.9, behavior: 'smooth' }); });
      r.addEventListener('scroll', function () { durum(r); }, { passive: true }); durum(r);
    });
    function durum(r) { var k = r.parentNode; k.classList.toggle('bas', r.scrollLeft < 8); k.classList.toggle('son', r.scrollLeft + r.clientWidth > r.scrollWidth - 8); }
  }
  W.mkRaflar = raflar;

  // ---------- arama ----------
  function ara(q, k) {
    var t = nr(q).split(' ').filter(Boolean); if (!t.length) return [];
    var R = [];
    urunler().forEach(function (u) {
      if (k && u.k !== k) return; var p = 0;
      for (var i = 0; i < t.length; i++) { var w = t[i], m = u.n.indexOf(' ' + w) >= 0 ? 3 : u.n.indexOf(w) >= 0 ? 2 : w.length > 3 && u.n.indexOf(' ' + w.slice(0, -1)) >= 0 ? 1 : w.length > 4 && u.n.indexOf(' ' + w.slice(0, -2)) >= 0 ? 1 : 0; if (!m) return; p += m + (u.na.indexOf(' ' + w) >= 0 ? 2 : 0); }
      R.push([p + (u.st ? 2 : 0) + (u.cs ? 1 : 0), u]);
    });
    return R.sort(function (a, b) { return b[0] - a[0]; }).map(function (x) { return x[1]; });
  }
  function katEslesen(q) {
    var t = nr(q).split(' ').filter(Boolean), R = []; if (!t.length) return R;
    K.forEach(function (k) {
      var x = ' ' + nr(k[1]) + ' '; if (t.every(function (w) { return x.indexOf(' ' + w) >= 0 || (w.length > 3 && x.indexOf(' ' + w.slice(0, -1)) >= 0); })) R.push([k[1], '/kategori?k=' + k[0]]);
      (k[5] || []).forEach(function (a) { var y = ' ' + nr(a[1]) + ' '; if (t.every(function (w) { return y.indexOf(' ' + w) >= 0 || (w.length > 3 && y.indexOf(' ' + w.slice(0, -1)) >= 0); })) R.push([a[1], '/kategori?k=' + k[0] + '&alt=' + a[0]]); });
    });
    return R.slice(0, 6);
  }
  function gruplu(q, n, gs) { // sonuçlar reyona göre gruplu
    var L = ara(q), G = {}, S = [];
    L.forEach(function (u) { var k = u.k || '_'; if (!G[k]) { G[k] = []; S.push(k); } G[k].push(u); });
    S.sort(function (a, b) { return (KI[a] ? KI[a].i : 99) - (KI[b] ? KI[b].i : 99); });
    var kt = katEslesen(q);
    if (!L.length) return '<p class="mkUB-bos">“' + es(q) + '” için ürün bulunamadı. Farklı bir kelime deneyin ya da reyonlara göz atın.</p>' + (kt.length ? '<div class="mkUB-kat">' + kt.map(function (x) { return '<a href="' + es(x[1]) + '">' + es(x[0]) + '</a>'; }).join('') + '</div>' : '');
    return (kt.length ? '<div class="mkUB-kat">' + kt.map(function (x) { return '<a href="' + es(x[1]) + '">' + es(x[0]) + '</a>'; }).join('') + '</div>' : '')
      + S.slice(0, gs || 12).map(function (k) { var x = KI[k]; return '<div class="mkUB-grp"><h4><span>' + es(x ? x.ad : 'Diğer') + ' (' + G[k].length + ')</span>' + (x ? '<a href="/kategori?k=' + k + '&q=' + encodeURIComponent(q) + '">Tümü →</a>' : '') + '</h4>' + G[k].slice(0, n).map(satirK).join('') + '</div>'; }).join('')
      + '<a class="mkOn-t" href="/kategori?q=' + encodeURIComponent(q) + '">' + L.length + ' sonucun tümünü gör</a>';
  }
  // üst arama kutusu: canlı öneriler
  var _on, _oz;
  function onKapat() { if (_on) _on.classList.remove('acik'); var i = d.querySelector('.mkAra input'); if (i) i.setAttribute('aria-expanded', 'false'); }
  (function () {
    var f = d.querySelector('form.mkAra'); if (!f) return; var i = f.querySelector('input');
    _on = d.createElement('div'); _on.className = 'mkOn'; _on.id = 'mkOn'; f.appendChild(_on); i.setAttribute('aria-controls', 'mkOn'); i.setAttribute('aria-expanded', 'false');
    var q0 = new URLSearchParams(location.search).get('q'); if (q0 && SAY === 'kategori') i.value = q0;
    i.addEventListener('input', function () { clearTimeout(_oz); _oz = setTimeout(function () { var v = i.value.trim(); if (v.length < 2) { bos(); return; } _on.innerHTML = gruplu(v, 3, 4); _on.classList.add('acik'); i.setAttribute('aria-expanded', 'true'); }, 120); });
    var POP = ['süt', 'ekmek', 'yumurta', 'domates', 'peynir', 'makarna', 'deterjan', 'muz'];
    var bos = function () { var S = ls.al('mkSonAra', []); if (!Array.isArray(S)) S = [];
      _on.innerHTML = (S.length ? '<div class="mkOn-b"><h4><span>Son aramalar</span><button type="button" data-onsil>Temizle</button></h4><div class="mkOn-c">' + S.slice(0, 6).map(function (q) { return '<a href="/kategori?q=' + encodeURIComponent(q) + '" data-onq="' + es(q) + '">' + sv(IK.saat) + es(q) + '</a>'; }).join('') + '</div></div>' : '')
        + '<div class="mkOn-b"><h4><span>Popüler aramalar</span></h4><div class="mkOn-c">' + POP.map(function (q) { return '<a href="/kategori?q=' + encodeURIComponent(q) + '" data-onq="' + es(q) + '">' + sv(IK.ara) + es(q) + '</a>'; }).join('') + '</div></div>'
        + '<div class="mkOn-b"><h4><span>Reyonlar</span></h4><div class="mkOn-k">' + K.map(function (k) { return '<a href="/kategori?k=' + k[0] + '"><img src="' + es(k[4]) + '" alt="" loading="lazy">' + es(k[2]) + '</a>'; }).join('') + '</div></div>';
      _on.classList.add('acik'); i.setAttribute('aria-expanded', 'true'); };
    var kaydet2 = function (q) { q = String(q || '').trim().slice(0, 60); if (!q) return; var S = ls.al('mkSonAra', []); if (!Array.isArray(S)) S = []; S = [q].concat(S.filter(function (x) { return x !== q; })).slice(0, 8); ls.yaz('mkSonAra', S); };
    f.addEventListener('submit', function () { kaydet2(i.value); }, true);
    _on.addEventListener('click', function (e) { if (e.target.closest('[data-onsil]')) { e.preventDefault(); ls.yaz('mkSonAra', []); bos(); i.focus(); return; } var q = e.target.closest('[data-onq]'); if (q) kaydet2(q.getAttribute('data-onq')); });
    i.addEventListener('focus', function () { var v = i.value.trim(); if (v.length >= 2) { _on.innerHTML = gruplu(v, 3, 4); _on.classList.add('acik'); i.setAttribute('aria-expanded', 'true'); } else bos(); });
    d.addEventListener('click', function (e) { if (!f.contains(e.target)) onKapat(); });
  })();

  // ---------- Ürün Bul: reyonlar + canlı arama ----------
  var _ub, _ubOnce;
  function ubKapat() { if (!_ub || !_ub.classList.contains('acik')) return; _ub.classList.remove('acik'); B.style.overflow = ''; var b = d.querySelector('.burger'); if (b) b.setAttribute('aria-expanded', 'false'); if (_ubOnce && _ubOnce.focus) _ubOnce.focus(); }
  function sayilar() { var n = {}, a = {}; urunler().forEach(function (u) { n[u.k] = (n[u.k] || 0) + 1; if (u.a) a[u.k + '|' + u.a] = (a[u.k + '|' + u.a] || 0) + 1; }); return { n: n, a: a }; }
  function ubReyon(k) {
    var x = KI[k], S = sayilar(), r = _ub.querySelector('.mkUB-r'); if (!x) return;
    [].forEach.call(_ub.querySelectorAll('.mkUB-l button'), function (b) { b.setAttribute('aria-current', b.getAttribute('data-k') === k ? 'true' : 'false'); });
    var on = urunler().filter(function (u) { return u.k === k && u.st; }).sort(function (a, b) { return (a.cs || 99) - (b.cs || 99) || (b.o ? 1 : 0) - (a.o ? 1 : 0); }).slice(0, 6);
    r.innerHTML = '<h3>' + es(x.ad) + '<a href="/kategori?k=' + k + '">Tümünü gör →</a></h3><div class="mkUB-alt">' + x.alt.map(function (a) { return '<a href="/kategori?k=' + k + '&alt=' + a[0] + '">' + es(a[1]) + '<small>' + (S.a[k + '|' + a[0]] || 0) + '</small></a>'; }).join('') + '</div>'
      + (on.length ? '<div class="mkUB-grp"><h4><span>Bu reyonda çok alınanlar</span></h4>' + on.map(satirK).join('') + '</div>' : '');
  }
  function ub(q) {
    _ubOnce = d.activeElement;
    if (!_ub) {
      var S = sayilar();
      _ub = d.createElement('div'); _ub.className = 'mkUB'; _ub.id = 'mkUB'; _ub.setAttribute('role', 'dialog'); _ub.setAttribute('aria-modal', 'true'); _ub.setAttribute('aria-labelledby', 'mkUBb');
      _ub.innerHTML = '<div class="mkUB-o" data-ubk></div><div class="mkUB-p"><div class="mkUB-h"><h2 id="mkUBb">Ürün Bul</h2><label class="mkUB-s">' + sv(IK.ara) + '<span class="mkSr">Ürün ara</span><input type="search" placeholder="Ürün, marka ya da reyon yazın" autocomplete="off" enterkeyhint="search"></label><button type="button" class="mkUB-x" data-ubk aria-label="Kapat">' + sv(IK.x) + '</button></div>'
        + '<div class="mkUB-g"><nav class="mkUB-l" aria-label="Reyonlar">' + K.map(function (k) { return '<button type="button" data-k="' + k[0] + '"><img src="' + es(k[4]) + '" alt="" loading="lazy"><span>' + es(k[2]) + '</span><small>' + (S.n[k[0]] || 0) + '</small></button>'; }).join('') + '</nav><div class="mkUB-r" aria-live="polite"></div></div></div>';
      B.appendChild(_ub);
      _ub.addEventListener('click', function (e) { if (e.target.closest('[data-ubk]')) { ubKapat(); return; } var b = e.target.closest('.mkUB-l button'); if (b) { _ub.querySelector('input').value = ''; ubReyon(b.getAttribute('data-k')); } });
      var inp = _ub.querySelector('input'), zz;
      inp.addEventListener('input', function () { clearTimeout(zz); zz = setTimeout(function () { var v = inp.value.trim(); if (v.length < 2) { ubReyon((_ub.querySelector('.mkUB-l [aria-current=true]') || {}).getAttribute ? _ub.querySelector('.mkUB-l [aria-current=true]').getAttribute('data-k') : K[0][0]); return; } [].forEach.call(_ub.querySelectorAll('.mkUB-l button'), function (b) { b.setAttribute('aria-current', 'false'); }); _ub.querySelector('.mkUB-r').innerHTML = '<h3>Arama sonuçları</h3>' + gruplu(v, 4); }, 110); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var v = inp.value.trim(); if (v) git('/kategori?q=' + encodeURIComponent(v)); } });
      _ub.addEventListener('keydown', function (e) { if (e.key !== 'Tab') return; var F = _ub.querySelectorAll('input,button,a[href]'), f = F[0], l = F[F.length - 1]; if (e.shiftKey && d.activeElement === f) { e.preventDefault(); l.focus(); } else if (!e.shiftKey && d.activeElement === l) { e.preventDefault(); f.focus(); } });
    }
    var kq = new URLSearchParams(location.search).get('k');
    ubReyon(KI[kq] ? kq : K[0][0]);
    _ub.classList.add('acik'); B.style.overflow = 'hidden'; var bb = d.querySelector('.burger'); if (bb) bb.setAttribute('aria-expanded', 'true');
    var i = _ub.querySelector('input'); i.value = q || ''; if (q) i.dispatchEvent(new Event('input'));
    setTimeout(function () { i.focus(); }, 30);
  }
  W.UrunArama = { open: function () { ub(); }, close: ubKapat };
  d.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.burger,[data-mkub],.mkFab'); if (!b) return; e.preventDefault(); e.stopPropagation(); ub(); }, true);
  (function () { if (SAY === 'odeme') return; var f = d.createElement('button'); f.type = 'button'; f.className = 'mkFab'; f.innerHTML = sv(IK.bul) + 'Ürün Bul'; f.setAttribute('aria-haspopup', 'dialog'); B.appendChild(f);
    // ilk ekranda gizli (üst arama kutusu zaten görünür); sayfa aşağı kayınca belirir, içeriğin üstüne binmesin
    var gor = function () { B.classList.toggle('mkFabGor', (window.scrollY || 0) > 520); }; window.addEventListener('scroll', gor, { passive: true }); gor(); })();
  // kategori çubuğunda bulunulan reyon
  (function () { var k = new URLSearchParams(location.search).get('k'); if (!k) return; var a = d.querySelector('.mkKb a[data-k="' + k + '"]'); if (a) { a.setAttribute('aria-current', 'page'); try { a.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) {} } })();

  // ---------- ana sayfa ----------
  function anaSayfa() {
    var L = urunler().filter(function (u) { return u.st; });
    // vitrin
    var V = d.querySelectorAll('.mkVit-s'), Vn = d.querySelectorAll('.mkVit-n button'), vi = 0, vz;
    var git = function (i) { vi = (i + V.length) % V.length; [].forEach.call(V, function (x, j) { x.classList.toggle('on', j === vi); x.setAttribute('aria-hidden', j === vi ? 'false' : 'true'); }); [].forEach.call(Vn, function (x, j) { x.setAttribute('aria-current', j === vi ? 'true' : 'false'); }); };
    [].forEach.call(Vn, function (b, j) { b.addEventListener('click', function () { git(j); clearInterval(vz); }); });
    if (V.length > 1 && !(W.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) { vz = setInterval(function () { git(vi + 1); }, 6000); var vt = d.querySelector('.mkVit'); if (vt) { vt.addEventListener('mouseenter', function () { clearInterval(vz); }); vt.addEventListener('focusin', function () { clearInterval(vz); }); } }
    git(0);
    // aktüel: indirimli ürünler, reyon sekmeli
    var IN = L.filter(function (u) { return u.o; }).sort(function (a, b) { return (b.o - b.f) / b.o - (a.o - a.f) / a.o; });
    var fs = $('mkFirsatSek'), fr = $('mkFirsat');
    if (fr) {
      var ks = []; IN.forEach(function (u) { if (u.k && ks.indexOf(u.k) < 0) ks.push(u.k); }); ks.sort(function (a, b) { return KI[a].i - KI[b].i; });
      var goster = function (k) { fr.innerHTML = IN.filter(function (u) { return !k || u.k === k; }).slice(0, 12).map(function (u) { return kart(u.s); }).join(''); if (fs) [].forEach.call(fs.children, function (b) { b.setAttribute('aria-selected', b.getAttribute('data-k') === (k || '') ? 'true' : 'false'); }); };
      if (fs) { fs.innerHTML = '<button type="button" role="tab" data-k="">Tümü</button>' + ks.slice(0, 8).map(function (k) { return '<button type="button" role="tab" data-k="' + k + '">' + es(KI[k].kisa) + '</button>'; }).join(''); fs.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) goster(b.getAttribute('data-k')); }); }
      goster('');
    }
    // yeniden al (bu tarayıcıda sepete eklenenler, sıklığa göre)
    var ys = $('mkYeniden'), SK = ls.al('mkSik', {}), YL = Object.keys(SK || {}).filter(function (s) { var u = bul(s); return u && u.st; }).sort(function (a, b) { return SK[b] - SK[a]; }).slice(0, 14);
    if (ys && YL.length) { ys.innerHTML = YL.map(function (s) { return kart(s); }).join(''); $('mkYdS').hidden = false; }
    // taze ürünler
    var tz = $('mkTaze'); if (tz) tz.innerHTML = L.filter(function (u) { return u.t || u.k === 'meyve-sebze' || u.k === 'et-tavuk-balik' || u.k === 'firin-pastane'; }).sort(function (a, b) { return (a.cs || 99) - (b.cs || 99); }).slice(0, 14).map(function (u) { return kart(u.s); }).join('');
    // çok satanlar
    var cs = $('mkCok'); if (cs) { var C2 = L.filter(function (u) { return u.cs; }).sort(function (a, b) { return a.cs - b.cs; }); if (C2.length < 14) C2 = C2.concat(L.filter(function (u) { return !u.cs; }).slice(0, 14 - C2.length)); cs.innerHTML = C2.slice(0, 14).map(function (u, i) { return kart(u.s, i < 3 ? (i + 1) + '. en çok' : ''); }).join(''); }
    // reyon bölümleri
    var rb = $('mkReyon'); if (rb) {
      var R = (rb.getAttribute('data-k') || '').split(',').filter(function (k) { return KI[k]; });
      rb.innerHTML = R.map(function (k) { var x = KI[k], U2 = L.filter(function (u) { return u.k === k; }).sort(function (a, b) { return (a.cs || 99) - (b.cs || 99); }).slice(0, 10); if (!U2.length) return '';
        return '<section class="mkBlk mkRey" aria-labelledby="mkR-' + k + '"><div class="mkBas"><h2 id="mkR-' + k + '"><img src="' + es(x.g) + '" alt="" loading="lazy">' + es(x.ad) + '</h2><a href="/kategori?k=' + k + '">Tümünü gör</a></div>'
          + '<div class="mkSek mkSek-a">' + x.alt.slice(0, 6).map(function (a) { return '<a href="/kategori?k=' + k + '&alt=' + a[0] + '">' + es(a[1]) + '</a>'; }).join('') + '</div>'
          + '<ul class="mkRaf">' + U2.map(function (u) { return kart(u.s); }).join('') + '</ul></section>'; }).join('');
    }
    tamamla(); raflar();
    // markalar
    var mr = $('mkMarka'); if (mr) { var M = {}; urunler().forEach(function (u) { if (u.m) M[u.m] = (M[u.m] || 0) + 1; }); mr.innerHTML = Object.keys(M).sort(function (a, b) { return M[b] - M[a]; }).slice(0, 14).map(function (m) { return '<a href="/kategori?marka=' + encodeURIComponent(m) + '">' + es(m) + '<small>' + M[m] + ' ürün</small></a>'; }).join(''); }
  }
  var TEMEL = ['ekmek', 'sut', 'yumurta', 'su', 'cay', 'makarna', 'peynir', 'sivi-yag', 'bulasik', 'kagit-urunleri', 'seker-tuz', 'meyve'];
  function tamamla() {
    var el = $('mkTamamla'); if (!el) return; var S = sepetL(), h = $('mkTamamlaB'), p = $('mkTamamlaP'), var2 = {};
    S.forEach(function (x) { var u = bul(x[0]); if (u) var2[u.a] = 1; });
    var L = urunler().filter(function (u) { return u.st && !adetOf(u.s) && TEMEL.indexOf(u.a) >= 0 && !var2[u.a]; }).sort(function (a, b) { return TEMEL.indexOf(a.a) - TEMEL.indexOf(b.a) || (a.cs || 99) - (b.cs || 99); });
    var g = {}, R = []; L.forEach(function (u) { if (!g[u.a]) { g[u.a] = 1; R.push(u); } });
    if (h) h.textContent = S.length ? 'Sepetinizi tamamlayın' : 'Temel ihtiyaçlar';
    if (p) p.textContent = S.length ? 'Sepetinizde olmayan günlük ürünler.' : 'Ekmek, süt, yumurta ve evin günlük eksikleri.';
    el.innerHTML = R.slice(0, 12).map(function (u) { return kart(u.s); }).join('');
  }

  // ---------- kategori sayfası ----------
  var FT = {};
  function filtKapat() { B.classList.remove('mkFiltAcik'); var b = $('mkFiltB'); if (b) b.setAttribute('aria-expanded', 'false'); }
  function kategori() {
    var Q = new URLSearchParams(location.search), st = { k: Q.get('k') || '', alt: Q.get('alt') || '', q: Q.get('q') || '', marka: (Q.get('marka') || '').split(',').filter(Boolean), ind: Q.get('ind') === '1', oz: (Q.get('oz') || '').split(',').filter(Boolean),
      b: (Q.get('b') || '').split(',').filter(Boolean), mn: (Q.get('mn') || '').split(',').filter(Boolean), fmin: +Q.get('fmin') || 0, fmax: +Q.get('fmax') || 0, sira: Q.get('sira') || (Q.get('cs') ? 'cok' : Q.get('yeni') ? 'yeni' : 'oner'), sayfa: 1 };
    FT = st;
    var x = KI[st.k];
    var temel = function () { return (st.q ? ara(st.q) : urunler().slice()).filter(function (u) { return (!st.k || u.k === st.k) && (!st.alt || u.a === st.alt); }); };
    var uyar = function (u, haric) {
      if (haric !== 'marka' && st.marka.length && st.marka.indexOf(u.m) < 0) return false;
      if (haric !== 'ind' && st.ind && !u.o) return false;
      if (haric !== 'oz' && st.oz.length && !st.oz.every(function (o) { return u.oz.indexOf(o) >= 0; })) return false;
      if (haric !== 'b' && st.b.length && st.b.indexOf(u.t ? 'kg' : u.b || 'adet') < 0) return false;
      if (haric !== 'mn' && st.mn.length && st.mn.indexOf(/^Türkiye/.test(u.mn) ? 'yerli' : u.mn ? 'ithal' : '') < 0) return false;
      if (haric !== 'f' && ((st.fmin && kgF(u) < st.fmin) || (st.fmax && kgF(u) > st.fmax))) return false;
      return true;
    };
    var urlYaz = function () {
      var p = new URLSearchParams(); if (st.k) p.set('k', st.k); if (st.alt) p.set('alt', st.alt); if (st.q) p.set('q', st.q); if (st.marka.length) p.set('marka', st.marka.join(',')); if (st.ind) p.set('ind', '1');
      if (st.oz.length) p.set('oz', st.oz.join(',')); if (st.b.length) p.set('b', st.b.join(',')); if (st.mn.length) p.set('mn', st.mn.join(',')); if (st.fmin) p.set('fmin', st.fmin); if (st.fmax) p.set('fmax', st.fmax); if (st.sira !== 'oner') p.set('sira', st.sira);
      try { history.replaceState(null, '', location.href.split(/[?#]/)[0] + (p.toString() ? '?' + p : '')); } catch (e) {}
    };
    var baslik = st.q ? '“' + st.q + '” için sonuçlar' : st.alt && x ? altAd(st.k, st.alt) : x ? x.ad : st.ind ? 'İndirimli ürünler' : st.marka.length === 1 ? st.marka[0] : 'Tüm ürünler';
    $('mkKatH').textContent = baslik; d.title = baslik + ' | ' + ((d.title.split('|')[1] || '').trim() || 'Market');
    $('mkKatYol').innerHTML = '<a href="/">Ana sayfa</a><span aria-hidden="true">›</span>' + (x ? (st.alt ? '<a href="/kategori?k=' + st.k + '">' + es(x.ad) + '</a><span aria-hidden="true">›</span><span>' + es(altAd(st.k, st.alt)) + '</span>' : '<span>' + es(x.ad) + '</span>') : '<span>' + es(baslik) + '</span>');
    // alt reyon çipleri (telefon ve masaüstü)
    var cp = $('mkAltCip'), S = sayilar();
    cp.innerHTML = x ? '<a href="/kategori?k=' + st.k + '"' + (st.alt ? '' : ' aria-current="page"') + '>Tümü</a>' + x.alt.filter(function (a) { return S.a[st.k + '|' + a[0]]; }).map(function (a) { return '<a href="/kategori?k=' + st.k + '&alt=' + a[0] + '"' + (st.alt === a[0] ? ' aria-current="page"' : '') + '>' + es(a[1]) + '</a>'; }).join('')
      : K.map(function (k) { return '<a href="/kategori?k=' + k[0] + '"><img src="' + es(k[4]) + '" alt="">' + es(k[2]) + '</a>'; }).join('');
    var ac = cp.querySelector('[aria-current]'); if (ac) try { cp.scrollLeft = ac.offsetLeft - 16; } catch (e) {}
    var ciz2 = function () {
      var T = temel(), R = T.filter(function (u) { return uyar(u); });
      var so = { oner: function (a, b) { return (b.st - a.st) || (a.cs || 99) - (b.cs || 99) || (b.o ? 1 : 0) - (a.o ? 1 : 0); }, cok: function (a, b) { return (a.cs || 99) - (b.cs || 99); }, ucuz: function (a, b) { return kgF(a) - kgF(b); }, pahali: function (a, b) { return kgF(b) - kgF(a); },
        birim: function (a, b) { return birimSay(a) - birimSay(b); }, indirim: function (a, b) { return (b.o ? (b.o - b.f) / b.o : 0) - (a.o ? (a.o - a.f) / a.o : 0); }, yeni: function (a, b) { return String(b.y).localeCompare(String(a.y)); } };
      if (!st.q || st.sira !== 'oner') R.sort(so[st.sira] || so.oner); else R.sort(function (a, b) { return b.st - a.st; });
      var n = st.sayfa * 40;
      $('mkIz').innerHTML = R.slice(0, n).map(function (u) { return kart(u.s); }).join('');
      $('mkKatN').textContent = R.length + ' ürün';
      $('mkBos').hidden = !!R.length; if (!R.length) $('mkBos').innerHTML = '<p>Bu seçimlere uyan ürün yok.</p><button type="button" class="mkBtn ik" data-mkft="temizle">Filtreleri temizle</button>';
      $('mkDaha').hidden = R.length <= n;
      // yan panel: reyonlar ve filtreler (sayılar diğer filtrelere göre)
      var say = function (h, f) { var m = {}; T.forEach(function (u) { if (uyar(u, h)) { var v = f(u); if (v) m[v] = (m[v] || 0) + 1; } }); return m; };
      var MB = say('marka', function (u) { return u.m; }), OZ = {}, BR = say('b', function (u) { return u.t ? 'kg' : u.b || 'adet'; }), MN = say('mn', function (u) { return /^Türkiye/.test(u.mn) ? 'yerli' : u.mn ? 'ithal' : ''; }), IND = T.filter(function (u) { return u.o && uyar(u, 'ind'); }).length;
      T.forEach(function (u) { if (uyar(u, 'oz')) u.oz.forEach(function (o) { OZ[o] = (OZ[o] || 0) + 1; }); });
      var cb = function (grp, v, ad, n, on) { return '<label><input type="checkbox" data-mkft="' + grp + '" value="' + es(v) + '"' + (on ? ' checked' : '') + '>' + es(ad) + '<small>' + (n || 0) + '</small></label>'; };
      var ry = '<ul class="mkRy">' + K.map(function (k) { var o = k[0] === st.k; return '<li><a href="/kategori?k=' + k[0] + '"' + (o && !st.alt ? ' aria-current="page"' : '') + '>' + es(k[1]) + '<small>' + (S.n[k[0]] || 0) + '</small></a>' + (o ? '<ul>' + k[5].filter(function (a) { return S.a[k[0] + '|' + a[0]]; }).map(function (a) { return '<li><a href="/kategori?k=' + k[0] + '&alt=' + a[0] + '"' + (st.alt === a[0] ? ' aria-current="page"' : '') + '>' + es(a[1]) + '<small>' + S.a[k[0] + '|' + a[0]] + '</small></a></li>'; }).join('') + '</ul>' : '') + '</li>'; }).join('') + '</ul>';
      var mk = Object.keys(MB).sort(function (a, b) { return MB[b] - MB[a]; }).concat(st.marka.filter(function (m) { return !MB[m]; }));
      $('mkYan').innerHTML = '<div class="mkYan-h"><b>Filtrele</b><button type="button" class="mkUB-x" data-mkft="kapat" aria-label="Filtreleri kapat">' + sv(IK.x) + '</button></div>'
        + '<section><h3>Reyonlar</h3>' + ry + '</section>'
        + '<section><h3>Fırsat</h3><div class="mkSc">' + cb('ind', '1', 'İndirimli ürünler', IND, st.ind) + '</div></section>'
        + (mk.length ? '<section><h3>Marka</h3><div class="mkSc">' + mk.slice(0, 14).map(function (m) { return cb('marka', m, m, MB[m], st.marka.indexOf(m) >= 0); }).join('') + '</div></section>' : '')
        + '<section><h3>Fiyat (₺)</h3><div class="mkFy"><input type="number" inputmode="numeric" min="0" placeholder="En az" aria-label="En düşük fiyat" id="mkFmin" value="' + (st.fmin || '') + '"><input type="number" inputmode="numeric" min="0" placeholder="En çok" aria-label="En yüksek fiyat" id="mkFmax" value="' + (st.fmax || '') + '"><button type="button" data-mkft="fiyat">Uygula</button></div></section>'
        + '<section><h3>Satış birimi</h3><div class="mkSc">' + [['kg', 'Kilogram (kg)'], ['adet', 'Adet / paket'], ['L', 'Litre (L)']].filter(function (b) { return BR[b[0]] || st.b.indexOf(b[0]) >= 0; }).map(function (b) { return cb('b', b[0], b[1], BR[b[0]], st.b.indexOf(b[0]) >= 0); }).join('') + '</div></section>'
        + (Object.keys(OZ).length || st.oz.length ? '<section><h3>Özellik</h3><div class="mkSc">' + ['Organik', 'Glütensiz', 'Vegan', 'Laktozsuz', 'Şekersiz'].filter(function (o) { return OZ[o] || st.oz.indexOf(o) >= 0; }).map(function (o) { return cb('oz', o, o, OZ[o], st.oz.indexOf(o) >= 0); }).join('') + '</div></section>' : '')
        + (MN.yerli || MN.ithal ? '<section><h3>Menşei</h3><div class="mkSc">' + cb('mn', 'yerli', 'Yerli üretim', MN.yerli, st.mn.indexOf('yerli') >= 0) + cb('mn', 'ithal', 'İthal', MN.ithal, st.mn.indexOf('ithal') >= 0) + '</div></section>' : '')
        + '<div class="mkYan-f"><button type="button" class="mkBtn" data-mkft="kapat">' + R.length + ' ürünü göster</button></div>';
      // etkin filtreler
      var E = [];
      st.marka.forEach(function (m) { E.push(['marka', m, m]); }); if (st.ind) E.push(['ind', '1', 'İndirimli']); st.oz.forEach(function (o) { E.push(['oz', o, o]); });
      st.b.forEach(function (b) { E.push(['b', b, b === 'kg' ? 'kg' : b === 'L' ? 'Litre' : 'Adet']); }); st.mn.forEach(function (m) { E.push(['mn', m, m === 'yerli' ? 'Yerli' : 'İthal']); });
      if (st.fmin || st.fmax) E.push(['f', '', (st.fmin ? tl(st.fmin) : '') + '–' + (st.fmax ? tl(st.fmax) : '')]);
      if (st.q) E.push(['q', '', 'Arama: ' + st.q]);
      $('mkAktif').innerHTML = E.map(function (e) { return '<button type="button" data-mkfs="' + e[0] + '" data-v="' + es(e[1]) + '" aria-label="' + es(e[2]) + ' filtresini kaldır">' + es(e[2]) + ' ×</button>'; }).join('') + (E.length > 1 ? '<button type="button" class="tm" data-mkft="temizle">Tümünü temizle</button>' : '');
      $('mkFiltS').textContent = E.filter(function (e) { return e[0] !== 'q'; }).length || '';
      urlYaz();
    };
    var y = $('mkKat');
    y.addEventListener('change', function (e) { var c = e.target.closest('[data-mkft]'); if (!c || c.type !== 'checkbox') return; var g = c.getAttribute('data-mkft');
      if (g === 'ind') st.ind = c.checked; else { var L = st[g], i = L.indexOf(c.value); if (c.checked && i < 0) L.push(c.value); if (!c.checked && i >= 0) L.splice(i, 1); }
      st.sayfa = 1; ciz2(); var z = $('mkYan').querySelector('[data-mkft="' + g + '"][value="' + (W.CSS && CSS.escape ? CSS.escape(c.value) : c.value) + '"]'); if (z) z.focus(); });
    y.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mkft],[data-mkfs]'); if (!b || b.type === 'checkbox') return;
      var g = b.getAttribute('data-mkft');
      if (g === 'kapat') { filtKapat(); return; }
      if (g === 'fiyat') { st.fmin = Math.max(0, +$('mkFmin').value || 0); st.fmax = Math.max(0, +$('mkFmax').value || 0); }
      else if (g === 'temizle') { st.marka = []; st.oz = []; st.b = []; st.mn = []; st.ind = false; st.fmin = st.fmax = 0; }
      else if (b.hasAttribute('data-mkfs')) { var f = b.getAttribute('data-mkfs'), v = b.getAttribute('data-v'); if (f === 'ind') st.ind = false; else if (f === 'f') st.fmin = st.fmax = 0; else if (f === 'q') st.q = ''; else st[f].splice(st[f].indexOf(v), 1); if (f === 'q') { var i2 = d.querySelector('.mkAra input'); if (i2) i2.value = ''; } }
      st.sayfa = 1; ciz2();
    });
    $('mkSir').value = st.sira; if ($('mkSir').value !== st.sira) $('mkSir').value = st.sira = 'oner';
    $('mkSir').addEventListener('change', function () { st.sira = this.value; st.sayfa = 1; ciz2(); });
    $('mkDahaB').addEventListener('click', function () { st.sayfa++; ciz2(); });
    $('mkFiltB').addEventListener('click', function () { B.classList.add('mkFiltAcik'); this.setAttribute('aria-expanded', 'true'); var z = $('mkYan').querySelector('button,input'); if (z) z.focus(); });
    d.addEventListener('click', function (e) { if (B.classList.contains('mkFiltAcik') && !e.target.closest('.mkYan') && !e.target.closest('#mkFiltB')) filtKapat(); });
    ciz2();
  }

  // ---------- ürün sayfası ----------
  var _q = 1, _us = '';
  function urunSepetNot() { var u = bul(_us), n = adetOf(_us), sp = $('mkSp'); if (sp && u) sp.textContent = n ? 'Sepetinizde ' + miktar(u, n) + ' var.' : ''; }
  function urunSayfa() {
    var Q = new URLSearchParams(location.search), s = String(Q.get('u') || YOL.replace(/^\//, '').split('/')[0] || '').split('|')[0];
    try { s = decodeURIComponent(s); } catch (e) {}
    var u = bul(s), kap = $('mkUrun'); if (!kap) return; _us = s;
    if (!u) { if (!kap.hasAttribute('data-hazir')) kap.innerHTML = '<div class="mkBos" style="margin:30px 0"><p>Ürün bulunamadı.</p><a class="mkBtn" href="/kategori">Ürünlere göz at</a></div>'; return; }
    if (!kap.hasAttribute('data-hazir') && typeof mkUrunHtml === 'function') { // canlı mağaza: tarayıcıda çizilir
      var x = W.MK_DETAY && W.MK_DETAY.slug === s ? W.MK_DETAY : { slug: s, ad: u.ad, marka: u.m, miktar: u.q, olcu: u.ol, olcu_birim: u.b, tartili: u.t, mensei: u.mn, ozellik: u.oz, kat: u.k, alt: u.a, tur: u.tr };
      var ac = typeof ACK_C !== 'undefined' && ACK_C[s] ? ACK_C[s] : '';
      kap.innerHTML = mkUrunHtml(x, { fiyat: u.f, eski: u.o, stok: u.st ? (u.sn || 1) : 0, img: u.g, galeri: typeof GAL !== 'undefined' && GAL[s] ? GAL[s].map(function (g) { return typeof IMG === 'function' ? IMG(g) : g; }) : null },
        { katAd: KI[u.k] ? KI[u.k].ad : '', altAd: altAd(u.k, u.a), aciklama: ac, min: A.min });
    }
    var ilk = ilkSlot(), te = $('mkUTes'); if (te && ilk) te.textContent = 'En erken teslimat: ' + ilk.g.ad + ' ' + ilk.s.ad;
    _q = u.t ? 2 : 1;
    var qo = $('mkQ'), qy = function () { if (qo) qo.textContent = miktar(u, _q); };
    kap.addEventListener('click', function (e) {
      var q = e.target.closest('[data-mkq]'); if (q) { _q = Math.max(u.t ? 1 : 1, Math.min(maks(u), _q + (+q.getAttribute('data-mkq')))); qy(); return; }
      var g = e.target.closest('[data-mkgal]'); if (g) { $('mkGorsel').src = g.getAttribute('data-mkgal'); [].forEach.call(kap.querySelectorAll('[data-mkgal]'), function (b) { b.setAttribute('aria-current', b === g ? 'true' : 'false'); }); return; }
      if (e.target.closest('#mkEkle')) { mkSet(s, adetOf(s) + _q); duyur(u.ad + ' sepete eklendi'); return; }
      if (e.target.closest('#mkHemen')) { if (adetOf(s) < _q) mkSet(s, _q); git('/odeme'); }
    });
    qy();
    var wa = $('mkWa'); if (wa) { var no = ''; try { no = String(WA_NO || '').replace(/\D/g, ''); } catch (e) {} wa.href = 'https://wa.me/' + no + '?text=' + encodeURIComponent(u.ad + ' hakkında bilgi almak istiyorum: ' + location.href); }
    // benzer ve birlikte alınanlar
    var L = urunler().filter(function (v) { return v.st && v.s !== s; });
    var bz = L.filter(function (v) { return v.k === u.k && v.a === u.a; }).concat(L.filter(function (v) { return v.k === u.k && v.a !== u.a; })).slice(0, 10);
    var ESL = { 'meyve-sebze': ['sut-kahvaltilik', 'temel-gida'], 'et-tavuk-balik': ['meyve-sebze', 'temel-gida'], 'sut-kahvaltilik': ['firin-pastane', 'icecek'], 'temel-gida': ['meyve-sebze', 'sut-kahvaltilik'], 'atistirmalik': ['icecek'], 'icecek': ['atistirmalik'],
      'firin-pastane': ['sut-kahvaltilik'], 'dondurulmus': ['meyve-sebze', 'icecek'], 'temizlik': ['ev-yasam', 'kisisel-bakim'], 'kisisel-bakim': ['temizlik'], 'bebek': ['kisisel-bakim', 'temizlik'], 'ev-yasam': ['temizlik'] };
    var ek = ESL[u.k] || [], bl = L.filter(function (v) { return ek.indexOf(v.k) >= 0; }).sort(function (a, b) { return (a.cs || 99) - (b.cs || 99); }).slice(0, 10);
    if (bz.length && $('mkBenzer')) { $('mkBenzer').innerHTML = bz.map(function (v) { return kart(v.s); }).join(''); $('mkBenzerB').hidden = false; }
    if (bl.length && $('mkBirlikte')) { $('mkBirlikte').innerHTML = bl.map(function (v) { return kart(v.s); }).join(''); $('mkBirlikteB').hidden = false; }
    urunSepetNot();
  }

  // ---------- sepet sayfası ----------
  function teslimatSec(yer) { // sepet ve ödeme: gün + saat aralığı ve "ürün yoksa"
    var h = '';
    if (A.slot) {
      var G = gunler(), x = secili(), gs = x ? x.g.id : (ilkSlot() || { g: G[0] }).g.id, g = G.filter(function (z) { return z.id === gs; })[0] || G[0];
      h += '<section class="mkKt" aria-labelledby="mkTsB"><h2 id="mkTsB">Teslimat zamanı <small>' + (x ? es(x.g.uzun + ' ' + x.s.ad) : 'Seçilmedi') + '</small></h2>'
        + '<div class="mkGun" role="group" aria-label="Teslimat günü">' + G.map(function (z) { var ok = z.s.some(function (t) { return t.ok; }); return '<button type="button" data-mkgun="' + z.id + '" aria-pressed="' + (z.id === g.id) + '"' + (ok ? '' : ' disabled') + '><b>' + es(z.ad) + '</b><small>' + es(z.tarih) + '</small></button>'; }).join('') + '</div>'
        + '<div class="mkSaat" role="group" aria-label="Saat aralığı">' + g.s.map(function (t) { var on = x && x.g.id === g.id && x.s.id === t.id; return '<button type="button" data-mksaat="' + g.id + '|' + t.id + '" aria-pressed="' + !!on + '"' + (t.ok ? '' : ' disabled') + '>' + es(t.ad) + '</button>'; }).join('') + '</div></section>';
    }
    if (A.yoksa) { var y = yoksa(); h += '<section class="mkKt" aria-labelledby="mkYkB"><h2 id="mkYkB">Ürün stokta kalmazsa</h2><div class="mkYk" role="radiogroup" aria-labelledby="mkYkB">' + YOKSA.map(function (z) { return '<label><input type="radio" name="mkYoksa' + yer + '" value="' + z[0] + '"' + (z[0] === y ? ' checked' : '') + '><span><b>' + z[1] + '</b><small>' + z[2] + '</small></span></label>'; }).join('') + '</div></section>'; }
    return h;
  }
  function minHtml(top) {
    var h = '', mn = +A.min || 0;
    if (mn) { var ok = top >= mn; h += '<div class="mkMin"><p>' + (ok ? 'Minimum sepet tutarı (' + tl(mn) + ') tamamlandı.' : 'Minimum sepet tutarı ' + tl(mn) + '. Siparişi tamamlamak için <b>' + tl(mn - top) + '</b> daha ekleyin.') + '</p><span class="mkBar2' + (ok ? ' ok' : '') + '"><i style="width:' + Math.min(100, top / mn * 100).toFixed(1) + '%"></i></span></div>'; }
    if (UCR()) { var e2 = ESK(), ok2 = top >= e2; h += '<div class="mkMin"><p>' + (ok2 ? '<b>Teslimat ücretsiz.</b>' : 'Ücretsiz teslimat için <b>' + tl(e2 - top) + '</b> daha ekleyin.') + '</p><span class="mkBar2' + (ok2 ? ' ok' : '') + '"><i style="width:' + Math.min(100, top / e2 * 100).toFixed(1) + '%"></i></span></div>'; }
    return h;
  }
  function sepetSayfa() {
    var S = sepetL(), top = toplam(), ar = $('cartArea'); if (!ar) return;
    var pc = $('pcount'); if (pc) pc.textContent = S.length ? S.length + ' ürün' : '';
    B.classList.add('mkSepetS');
    if (!S.length) { ar.innerHTML = '<div class="mkBosS"><h2>Sepetiniz boş</h2><p>Reyonlara göz atın ya da aradığınız ürünü yazın.</p><a class="mkBtn" href="/">Alışverişe başla</a></div><section class="mkBlk"><div class="mkBas"><div><h2 id="mkTamamlaB">Temel ihtiyaçlar</h2><p id="mkTamamlaP"></p></div></div><ul class="mkIz g6" id="mkTamamla"></ul></section>'; tamamla(); mobGo(0, 0); return; }
    var G = {}, Sx = []; S.forEach(function (x) { var u = bul(x[0]), k = u ? u.k : '_'; if (!G[k]) { G[k] = []; Sx.push(k); } G[k].push(x); });
    Sx.sort(function (a, b) { return (KI[a] ? KI[a].i : 99) - (KI[b] ? KI[b].i : 99); });
    var mn = +A.min || 0, alt = mn && top < mn, uc = S.length && UCR() && top < ESK() ? UCR() : 0, eski = 0;
    S.forEach(function (x) { var u = bul(x[0]); if (u && u.o) eski += (u.o - u.f) * x[1]; });
    var satirS = function (x) { var u = bul(x[0]) || {}, n = x[1];
      return '<div class="mkSs"><img src="' + es(u.g || YER) + '" alt="" loading="lazy"><div><a class="ad" href="/' + encodeURIComponent(x[0]) + '">' + es(u.ad || x[0]) + '</a><small>' + es([u.m, u.t ? tl(kgF(u)) + ' / kg' : (u.q ? u.q + ' · ' : '') + tl(u.f) + ' / adet'].filter(Boolean).join(' · ')) + '</small></div>'
        + '<div class="mkK-s" data-mkst="' + es(x[0]) + '" style="padding:0">' + adim(x[0]) + '</div><span class="tt">' + tl(u.f * n) + (u.o ? '<s>' + tl(u.o * n) + '</s>' : '') + '</span>'
        + '<button type="button" class="sl" data-mkd="' + es(x[0]) + '" data-y="-999" aria-label="' + es(u.ad) + ' sepetten çıkar">' + sv(IK.sil) + '</button></div>'; };
    ar.innerHTML = '<div class="mkSp"><div>' + minHtml(top)
      + Sx.map(function (k) { return '<section class="mkGrup"><h3>' + es(KI[k] ? KI[k].ad : 'Diğer') + '<small>' + G[k].length + ' ürün</small></h3>' + G[k].map(satirS).join('') + '</section>'; }).join('')
      + '<div class="mkSpAlt"><a href="/">← Alışverişe devam et</a><button type="button" data-mkbosalt>Sepeti boşalt</button></div>' + teslimatSec('S')
      + '<section class="mkBlk"><div class="mkBas"><div><h2 id="mkTamamlaB">Sepetinizi tamamlayın</h2><p id="mkTamamlaP"></p></div></div><ul class="mkRaf" id="mkTamamla"></ul></section></div>'
      + '<aside class="mkSp-s" aria-label="Sipariş özeti"><h2>Sipariş özeti</h2><div class="mkSp-r"><span>Ürünler (' + S.length + ')</span><span>' + tl(top + eski) + '</span></div>'
      + (eski ? '<div class="mkSp-r"><span>İndirim</span><span style="color:var(--o-d)">−' + tl(eski) + '</span></div>' : '')
      + '<div class="mkSp-r"><span>Teslimat ücreti' + (uc ? '<small>' + tl(ESK()) + ' ve üzeri ücretsiz</small>' : '') + '</span><span>' + (uc ? tl(uc) : 'Ücretsiz') + '</span></div>'
      + (A.slot ? '<div class="mkSp-r"><span>Teslimat</span><span style="text-align:right">' + (secili() ? es(secili().g.ad + ' ' + secili().s.ad) : '<span style="color:var(--o-d)">Seçilmedi</span>') + '</span></div>' : '')
      + '<div class="mkSp-r t"><span>Toplam<small>KDV dahil</small></span><b>' + tl(top + uc) + '</b></div>'
      + (alt ? '<button type="button" class="mkBtn" disabled aria-describedby="mkSpU">Ödemeye geç</button><p class="mkSp-u" id="mkSpU">Minimum sepet tutarına ' + tl(mn - top) + ' kaldı.</p>' : '<a class="mkBtn go2" href="/odeme">Ödemeye geç</a>' + (A.slot && !secili() ? '<p class="mkSp-u">Teslimat zamanını şimdi ya da ödeme adımında seçebilirsiniz.</p>' : ''))
      + '</aside></div>';
    tamamla(); mobGo(top + uc, alt);
  }
  function mobGo(t, alt) {
    var m = d.querySelector('.mkMobGo'); if (!m) { m = d.createElement('div'); m.className = 'mkMobGo'; B.appendChild(m); }
    m.hidden = !t; m.style.display = t ? '' : 'none';
    m.innerHTML = '<div><b>' + tl(t) + '</b><small>' + (alt ? 'Minimum sepete ' + tl(+A.min - toplam()) + ' kaldı' : 'KDV dahil toplam') + '</small></div>' + (alt ? '<button type="button" class="mkBtn" disabled>Ödemeye geç</button>' : '<a class="mkBtn" href="/odeme">Ödemeye geç</a>');
  }
  d.addEventListener('click', function (e) {
    var g = e.target.closest && e.target.closest('[data-mkgun]'); if (g) { var z = gunler().filter(function (x) { return x.id === g.getAttribute('data-mkgun'); })[0], t = z && z.s.filter(function (x) { return x.ok; })[0]; if (t) ls.yaz('mkSlot', z.id + '|' + t.id); tesYenile(); var b = d.querySelector('[data-mkgun="' + z.id + '"]'); if (b) b.focus(); return; }
    var s = e.target.closest && e.target.closest('[data-mksaat]'); if (s) { ls.yaz('mkSlot', s.getAttribute('data-mksaat')); tesYenile(); var b2 = d.querySelector('[data-mksaat="' + s.getAttribute('data-mksaat') + '"]'); if (b2) b2.focus(); return; }
    if (e.target.closest && e.target.closest('[data-mkbosalt]')) { sepetL().slice().forEach(function (x) { mkSet(x[0], 0); }); }
  });
  d.addEventListener('change', function (e) { if (e.target.name && /^mkYoksa/.test(e.target.name)) ls.yaz('mkYoksa', e.target.value); });
  function tesYenile() { if (SAY === 'sepet') sepetSayfa(); var o = $('mkOdT'); if (o) o.innerHTML = teslimatSec('O'); }

  // ---------- ödeme ----------
  function odeme() {
    var y = $('mkOdT'); if (y) y.innerHTML = teslimatSec('O');
    var mn = +A.min || 0, top = toplam();
    if (mn && top < mn) {
      var m = d.querySelector('main'), u = d.createElement('div'); u.className = 'mkMin'; u.style.margin = '14px 0';
      u.innerHTML = '<p><b>Minimum sepet tutarı ' + tl(mn) + '.</b> Siparişi tamamlamak için sepetinize ' + tl(mn - top) + ' daha ürün ekleyin. <a href="/sepet" style="color:var(--g);font-weight:700">Sepete dön</a></p>';
      if (m) m.insertBefore(u, m.firstChild);
      d.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('#payBtn'); if (b && toplam() < mn) { e.preventDefault(); e.stopPropagation(); u.scrollIntoView({ block: 'center' }); } }, true);
    }
  }

  // ---------- hesabım: sık aldıklarım ----------
  function hesabim() {
    var S = ls.al('mkSik', {}), L = Object.keys(S).filter(function (s) { var u = bul(s); return u; }).sort(function (a, b) { return S[b] - S[a]; });
    var bos = '<p class="empty2">Henüz sık aldığınız ürün yok. Sepete eklediğiniz ürünler burada sıklığına göre listelenir.</p>';
    var a = $('mkSik'); if (a) a.innerHTML = L.length ? '<ul class="mkSik" style="list-style:none;padding:0;margin:0">' + L.slice(0, 24).map(function (s) { return kart(s); }).join('') + '</ul>' : bos;
    var o = $('mkSikOzet'); if (o) o.innerHTML = L.length ? '<ul class="mkSik" style="list-style:none;padding:0;margin:0">' + L.slice(0, 4).map(function (s) { return kart(s); }).join('') + '</ul>' : bos;
    var t = $('mkSikTum'); if (t) t.hidden = !L.length;
    d.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#mkSikTum')) { L.forEach(function (s) { var u = bul(s); if (u && u.st && !adetOf(s)) mkSet(s, u.t ? 2 : 1); }); duyur('Sık aldıklarınız sepete eklendi'); } });
  }

  // ---------- başlat ----------
  // ortak sepet çekmecesi: satırlar kg/adet ve market adımlarıyla, kargo yerine minimum sepet ve teslimat
  try { if (typeof satir === 'function') satir = function (s, n) { var u = bul(s) || {}; return '<div class="li"><a class="pi" href="/' + encodeURIComponent(s) + '"><img src="' + es(u.g || YER) + '" alt=""></a><div><span class="br2">' + es(u.m || '') + '</span><div class="nm">' + es(u.ad || s) + '</div><span class="up">' + (u.t ? tl(kgF(u)) + ' / kg · ' + miktar(u, n) : tl(u.f) + ' / adet') + '</span></div><div class="rt"><span class="lt">' + tl((u.f || 0) * n) + '</span><div class="mkK-s" data-mkst="' + es(s) + '" style="padding:0;width:124px">' + adim(s, 1) + '</div></div></div>'; }; } catch (e) {}
  try { if (typeof kargoHtml === 'function') kargoHtml = function (t) { return minHtml(t); }; } catch (e) {}
  serit();
  try {
    if (SAY === 'ana-sayfa') anaSayfa();
    else if (SAY === 'kategori') kategori();
    else if (SAY === 'urun') urunSayfa();
    else if (SAY === 'sepet') { ciz = function () { if (typeof sayac === 'function') sayac(); sepetSayfa(); }; sepetSayfa(); }
    else if (SAY === 'odeme') odeme();
    else if (SAY === 'hesabim') hesabim();
  } catch (e) { if (W.console) console.error(e); }
  try { raflar(); } catch (e) {}
  yenile();
  addEventListener('storage', function (e) { if (e.key === 'teSepet') { if (typeof SEPET !== 'undefined') { try { var L = JSON.parse(e.newValue || '[]'); SEPET.length = 0; L.forEach(function (x) { SEPET.push(x); }); } catch (er) {} } if (SAY === 'sepet') sepetSayfa(); yenile(); } });
})();
