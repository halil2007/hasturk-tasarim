/* PS_MENU: Pet Shop Ürün Bul (hamburger, üst menü ve yüzen düğmeden), canlı arama. Veri: window.PSM (kategori ağacı) + sayfanın ürünleri (URUN/KAT_C ya da CANLI). */
(function () {
  'use strict';
  var d = document, B = d.body, P = window.PSM || { t: [], i: [], p: [] }, TUR = {}, PSUB_ESIK = 975;
  P.t.forEach(function (t) { TUR[t.k] = t; });
  var es = function (x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var nr = function (s) { return String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/î/g, 'i').replace(/û/g, 'u').replace(/[^a-z0-9 ]+/g, ' '); };
  var tl = function (n) { return '₺' + (+n).toLocaleString('tr-TR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
  var sv = function (y, c) { return '<svg' + (c ? ' class="' + c + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + y + '</svg>'; };
  var IK = { x: '<path d="M6 6l12 12M18 6 6 18"/>', ara: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', bul: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M8 10.5h5M10.5 8v5"/>',
    ok: '<path d="m9 6 6 6-6 6"/>', geri: '<path d="m15 6-6 6 6 6"/>', ekle: '<path d="M12 5v14M5 12h14"/>', kat: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    wa: '<path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3 3z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.1-2.1l.8-1-1-2z"/>',
    hesap: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    favori: '<path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z"/>',
    blog: '<path d="M5 4h11l3 3v13H5z"/><path d="M9 10h6M9 14h6M9 18h4"/>', bilgi: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    posta: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    mama: '<path d="M3 12h18a9 7 0 0 1-18 0z"/><path d="M9 8.5c-.6-1.4.4-2.4 0-3.8M13.5 8.5c-.6-1.4.4-2.4 0-3.8"/>',
    kum: '<path d="M4 10h16l-1.6 9H5.6z"/><path d="M8 10V6.5a4 4 0 0 1 8 0V10"/>',
    aksesuar: '<circle cx="12" cy="12" r="8"/><path d="M4.6 9h14.8M4.6 15h14.8"/>',
    saglik: '<path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6z"/><path d="M12 9v6M9 12h6"/>' };
  var telefon = function () { return window.matchMedia('(max-width:860px)').matches; };

  // ---------- ürünler: yalnız Pet Shop türlerindekiler (TE kategorileri hiç gelmez) ----------
  var _L = null;
  function urunler() {
    if (_L) return _L;
    var C = window.CANLI || {}, U = typeof URUN !== 'undefined' ? URUN : {}, KC = typeof KAT_C !== 'undefined' ? KAT_C : {}, AL = typeof ALTM !== 'undefined' ? ALTM : {},
      VY = typeof VARY !== 'undefined' ? VARY : {}, GZ = window.GIZLI_U || {}, L = [], g = {};
    var im = function (x) { return x ? (typeof IMG === 'function' ? IMG(x) : x) : '/tohumexpress-foto/ps-yer.webp'; };
    Object.keys(U).forEach(function (s) {
      var u = U[s], c = C[s] || {}, k = KC[s] || c.kategori; if (!u || !TUR[k] || c.aktif === false || c.gizle || GZ[s]) return; g[s] = 1;
      L.push({ s: s, ad: u[0], m: u[1] || '', f: +u[2] || 0, o: +u[3] > +u[2] ? +u[3] : 0, st: !!u[4], g: im(u[5]), k: k, a: c.alt || AL[s] || [], v: !!VY[s] });
    });
    Object.keys(C).forEach(function (s) {
      var c = C[s]; if (g[s] || !c || c.aktif === false || c.gizle || !c.ad || !TUR[c.kategori]) return;
      L.push({ s: s, ad: c.ad, m: c.marka || '', f: +c.fiyat || 0, o: +c.eski > +c.fiyat ? +c.eski : 0, st: c.stok == null || c.stok > 0, g: c.img || '/tohumexpress-foto/ps-yer.webp', k: c.kategori, a: c.alt || [], v: !!(c.v && c.v.length) });
    });
    L.sort(function (a, b) { return (b.st - a.st) || ((b.o ? 1 : 0) - (a.o ? 1 : 0)); });
    L.forEach(function (u) { u.n = ' ' + nr(u.ad + ' ' + u.m + ' ' + u.a.join(' ') + ' ' + ((TUR[u.k] || {}).tam || '')) + ' '; u.na = ' ' + nr(u.ad) + ' '; });
    return (_L = L);
  }
  function sayilar() {
    var L = urunler(), n = {}, a = {};
    L.forEach(function (u) { n[u.k] = (n[u.k] || 0) + 1; u.a.forEach(function (x) { var y = u.k + '|' + x; a[y] = (a[y] || 0) + 1; }); });
    return { n: n, a: a, top: L.length };
  }

  // ---------- arama: Türkçe harf ve kelime sırası duyarsız; ek ve eş anlam toleranslı ----------
  var ES = { mama: ['mamasi', 'mamalari'], kum: ['kumu', 'kumlari'], yavru: ['kitten', 'puppy', 'junior'], konserve: ['yas mama', 'pouch'], yas: ['konserve', 'pouch'],
    odul: ['stick', 'kraker'], kisir: ['sterilised', 'sterilized', 'kisirlastirilmis'], kisirlastirilmis: ['sterilised', 'sterilized'], tasma: ['tasmasi', 'gezdirme'],
    oyuncak: ['oyuncagi', 'oyuncaklari'], kedi: ['cat'], kopek: ['dog'], balik: ['akvaryum'], kus: ['muhabbet'] };
  var eslesW = function (x, w) {
    if (x.indexOf(w) >= 0) return x.indexOf(' ' + w) >= 0 ? 3 : 2;
    var S = ES[w] || []; for (var i = 0; i < S.length; i++) if (x.indexOf(S[i]) >= 0) return 1;
    if (w.length > 4 && x.indexOf(w.slice(0, -2)) >= 0) return 1; // mamaları → mamal…, kumları → kuml…
    if (w.length > 3 && x.indexOf(w.slice(0, -1)) >= 0) return 1;
    return 0;
  };
  var _K = null;
  function katlar() {
    if (_K) return _K; var S = sayilar(), K = [];
    P.t.forEach(function (t) {
      if (S.top && !S.n[t.k]) return;
      K.push({ ad: t.tam, ust: '', l: t.l, n: S.n[t.k] || 0, x: ' ' + nr(t.tam + ' ' + t.ad) + ' ' });
      (t.a || []).forEach(function (a) { var c = S.a[t.k + '|' + a[0]] || 0; if (S.top && !c) return; K.push({ ad: a[0], ust: t.ad, l: a[1], n: c, x: ' ' + nr(a[0] + ' ' + t.tam) + ' ' }); });
    });
    return (_K = K);
  }
  function ara(q, tur) {
    var t = nr(q).split(' ').filter(Boolean); if (!t.length) return { u: [], k: [] };
    var R = [];
    urunler().forEach(function (u) {
      if (tur && u.k !== tur) return; var p = 0;
      for (var i = 0; i < t.length; i++) { var m = eslesW(u.n, t[i]); if (!m) return; p += m + (u.na.indexOf(t[i]) >= 0 ? 1 : 0); }
      R.push([p + (u.st ? 2 : 0), u]);
    });
    R.sort(function (a, b) { return b[0] - a[0]; });
    var K = katlar().map(function (k) { var p = 0; for (var i = 0; i < t.length; i++) { var m = eslesW(k.x, t[i]); if (!m) return null; p += m; } return [p * 1000 + k.n, k]; })
      .filter(Boolean).sort(function (a, b) { return b[0] - a[0]; }).map(function (x) { return x[1]; });
    return { u: R.map(function (x) { return x[1]; }), k: K };
  }
  window.psAra = ara;
  var sonucUrl = function (q) { return '/kategori?q=' + encodeURIComponent(q); };

  function sepetToplam() {
    try { var L = JSON.parse(localStorage.getItem('teSepet') || '[]') || [], U = typeof URUN !== 'undefined' ? URUN : null; if (!U) return null;
      return L.reduce(function (t, x) { var u = U[x[0]]; return [t[0] + (+x[1] || 0), t[1] + (u ? (+u[2] || 0) * (+x[1] || 0) : 0)]; }, [0, 0]); } catch (e) { return null; }
  }

  // ---------- ortak: kaydırma kilidi, odak kapanı ----------
  var kN = 0, kY = 0;
  function kilit(x) {
    var s = B.style;
    if (x) { if (kN++) return; kY = window.scrollY || 0; s.position = 'fixed'; s.top = -kY + 'px'; s.left = '0'; s.right = '0'; s.width = '100%'; s.overflow = 'hidden'; }
    else { if (!kN || --kN) return; s.position = s.top = s.left = s.right = s.width = ''; s.overflow = ''; window.scrollTo(0, kY); }
  }
  function odaklanir(k) {
    return [].filter.call(k.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])'), function (x) {
      return !x.closest('[hidden]') && x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden'; });
  }
  function tuzak(e, k) {
    if (e.key !== 'Tab') return; var F = odaklanir(k); if (!F.length) return;
    var i = F[0], s = F[F.length - 1];
    if (e.shiftKey && (d.activeElement === i || !k.contains(d.activeElement))) { e.preventDefault(); s.focus(); }
    else if (!e.shiftKey && (d.activeElement === s || !k.contains(d.activeElement))) { e.preventDefault(); i.focus(); }
  }
  var odak = function (x) { if (!x) return; try { x.focus({ preventScroll: true }); } catch (e) { x.focus(); } };
  var BUR = d.querySelector('.burger');

  function ustMenu() { // masaüstü mega menü: ürünü olmayan türler gizli
    var S = sayilar(); if (!S.top) return;
    [].forEach.call(d.querySelectorAll('.ust-nav .ps-grp, .ust-nav .ps-tur'), function (li) {
      var a = li.querySelector('a[href*="k="]'), k = a && (a.getAttribute('href').match(/[?&]k=([a-z0-9-]+)/) || [])[1];
      if (k && TUR[k] && !S.n[k]) li.hidden = true;
    });
    var tg = d.querySelector('.ust-nav .ps-tg'); if (tg) { var n = tg.querySelectorAll('.ps-grp:not([hidden])').length; if (n) tg.style.gridTemplateColumns = 'repeat(' + Math.max(n, 4) + ',minmax(0,1fr))'; }
  }

  // ---------- Ürün Bul: tür → ihtiyaç → alt kategori/ürünler ----------
  var UB = null, IC, GV, ADIM, Q, TEMIZ, DURUM, KRG, onc2 = null, st = { t: '', i: '', a: '', q: '' };
  var IHT = {}; (P.i || []).forEach(function (x) { IHT[x[0]] = x[1]; });
  var LINK = [['/hesabim', 'hesap', 'Hesabım'], ['/hesabim#favori', 'favori', 'Favoriler'], ['/blog', 'blog', 'Blog'], ['/hakkimizda', 'bilgi', 'Hakkımızda'], ['/iletisim', 'posta', 'İletişim']];
  function ubKur() {
    if (UB) return UB;
    UB = d.createElement('div'); UB.className = 'psub'; UB.id = 'psUB'; UB.hidden = true;
    UB.innerHTML = '<div class="psub-ort" data-ubk></div><div class="psub-k" role="dialog" aria-modal="true" aria-labelledby="psubB" aria-describedby="psubA">'
      + '<div class="psub-bas"><div class="psub-bh"><span class="psub-ik">' + sv(IK.bul) + '</span><div><h2 id="psubB">Ürün Bul</h2><p id="psubA">Evcil dostunuzun türünü ve ihtiyacını seçin ya da arayın.</p></div>'
      + '<button type="button" class="psub-x" data-ubk aria-label="Ürün Bul\'u kapat">' + sv(IK.x) + '</button></div>'
      + '<form class="psub-ara" role="search" action="/kategori"><label class="psm-gz" for="psubQ">Ürünlerde ara</label>' + sv(IK.ara)
      + '<input id="psubQ" name="q" type="search" placeholder="Mama, kum ya da marka ara" autocomplete="off" enterkeyhint="search"><button type="button" class="psub-temiz" aria-label="Aramayı temizle" hidden>' + sv(IK.x) + '</button></form>'
      + '<nav class="psub-adim" aria-label="Ürün Bul adımları"></nav></div>'
      + '<div class="psub-govde" tabindex="-1"><div class="psub-ic"></div><p class="psm-gz" role="status" aria-live="polite"></p></div>'
      + '<div class="psub-alt"><div class="psub-kargo"></div><nav class="psub-lk" aria-label="Hızlı bağlantılar">'
      + LINK.map(function (x) { return '<a href="' + x[0] + '">' + sv(IK[x[1]]) + '<span>' + x[2] + '</span></a>'; }).join('')
      + '<a class="tel" href="tel:+905051182929">' + sv(IK.tel) + '<span>Bizi arayın</span></a><a class="wa" href="https://wa.me/905051182929" target="_blank" rel="noopener">' + sv(IK.wa) + '<span>WhatsApp</span></a></nav></div></div>';
    B.appendChild(UB);
    IC = UB.querySelector('.psub-ic'); GV = UB.querySelector('.psub-govde'); ADIM = UB.querySelector('.psub-adim'); Q = UB.querySelector('#psubQ'); TEMIZ = UB.querySelector('.psub-temiz'); DURUM = UB.querySelector('[role=status]'); KRG = UB.querySelector('.psub-kargo');
    var zm = 0;
    Q.addEventListener('input', function () { clearTimeout(zm); TEMIZ.hidden = !Q.value; zm = setTimeout(function () { st.q = Q.value; ciz(); }, 90); });
    UB.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); var v = Q.value.trim(); if (v) location.href = sonucUrl(v); else odak(Q); });
    TEMIZ.addEventListener('click', function () { Q.value = ''; st.q = ''; TEMIZ.hidden = true; ciz(); odak(Q); });
    UB.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-ubk]')) { ubKapat(); return; }
      var b = t.closest('[data-ub]'); if (b) { var v = b.getAttribute('data-ub').split('|'), k = v[0], x = v.slice(1).join('|');
        if (k === 'q') { Q.value = x; st.q = x; TEMIZ.hidden = false; }
        else if (k === 'adim') { if (x === '0') st = { t: '', i: '', a: '', q: '' }; else if (x === '1') { st.i = ''; st.a = ''; } Q.value = ''; TEMIZ.hidden = true; st.q = ''; }
        else if (k === 'geri') { if (st.q) { st.q = ''; Q.value = ''; TEMIZ.hidden = true; } else if (st.i) { st.i = ''; st.a = ''; } else st.t = ''; }
        else if (k === 't') { st.t = x; st.i = ''; st.a = ''; if (st.q) { ciz(); return; } }
        else if (k === 'i') { st.i = x; st.a = ''; }
        else if (k === 'a') st.a = x;
        ciz(true); return; }
    });
    window.addEventListener('click', function (e) { if (!UB.hidden && e.target.closest && e.target.closest('#psUB [data-add]')) setTimeout(kargo, 150); }, true); // sepete ekleme işleyicisi yakalama evresinde yayılımı durdurur
    UB.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); ubKapat(); } else tuzak(e, UB.querySelector('.psub-k')); });
    d.addEventListener('focusin', function (e) { if (!UB.hidden && !UB.contains(e.target) && !e.target.closest('#hs,#teToast,#teCerez')) odak(Q); });
    return UB;
  }
  function ubAc(kaynak, ara) {
    ubKur(); onc2 = kaynak || d.activeElement;
    if (UB.hidden) { _L = null; _K = null; UB.hidden = false; kilit(true); B.classList.add('psub-acik'); if (BUR) BUR.setAttribute('aria-expanded', 'true'); kargo(); }
    ciz();
    setTimeout(function () { odak(ara || !telefon() ? Q : UB.querySelector('.psub-x')); }, 60);
  }
  function ubKapat() {
    if (!UB || UB.hidden) return; UB.hidden = true; kilit(false); B.classList.remove('psub-acik'); if (BUR) BUR.setAttribute('aria-expanded', 'false');
    if (onc2 && d.contains(onc2) && onc2.getClientRects().length) odak(onc2); else odak(BUR);
  }
  window.psUrunBul = { ac: ubAc, kapat: ubKapat };

  function adimCiz() {
    var t = TUR[st.t], ad = [['0', 'Tür', t ? t.ad : ''], ['1', 'İhtiyaç', st.i ? (st.i === '*' ? 'Tümü' : IHT[st.i]) : ''], ['2', 'Ürünler', '']];
    var cur = st.q ? -1 : !st.t ? 0 : !st.i ? 1 : 2, h = (st.t || st.q) ? '<button type="button" class="geri" data-ub="geri|">' + sv(IK.geri) + (st.q ? 'Aramadan çık' : 'Geri') + '</button>' : '';
    if (st.q) { ADIM.innerHTML = h; return; }
    h += ad.map(function (x, n) { var ok = n < cur && cur >= 0, son = n === 2;
      return (n ? sv(IK.ok, 'ay') : '') + '<button type="button"' + (son || n === cur ? ' disabled' : ' data-ub="adim|' + x[0] + '"') + (n === cur ? ' aria-current="step"' : '') + (ok ? ' class="ok"' : '') + (n > cur && !son && cur >= 0 ? ' disabled' : '') + '><i>' + (n + 1) + '</i>' + es(x[2] && ok ? x[2] : x[1]) + '</button>'; }).join('');
    ADIM.innerHTML = h;
  }
  function kart(u) {
    var ekle = typeof URUN !== 'undefined' && URUN[u.s] && u.st, ind = u.o ? Math.round((1 - u.f / u.o) * 100) : 0;
    return '<li class="psub-u"><a class="psub-ua" href="/' + encodeURIComponent(u.s) + '"><span class="psub-g"><img src="' + es(u.g) + '" alt="" loading="lazy" decoding="async">' + (ind > 0 ? '<i>%' + ind + '</i>' : '') + '</span>'
      + (u.m ? '<span class="psub-m">' + es(u.m) + '</span>' : '') + '<b class="psub-ad">' + es(u.ad) + '</b>'
      + '<span class="psub-f">' + (u.f ? '<b>' + tl(u.f) + '</b>' + (u.o ? '<s>' + tl(u.o) + '</s>' : '') : '') + (u.st ? '' : '<span class="psub-yok">Stokta yok</span>') + '</span></a>'
      + (ekle ? '<button type="button" class="psub-ekle" data-add="' + es(u.s) + '" aria-label="' + es(u.ad) + (u.v ? ': seçenek seç' : ': sepete ekle') + '">' + (u.v ? 'Seçenek seç' : sv(IK.ekle) + 'Sepete ekle') + '</button>'
        : '<a class="psub-ekle ik" href="/' + encodeURIComponent(u.s) + '" aria-label="' + es(u.ad) + ': incele">İncele</a>') + '</li>';
  }
  function izgara(R, link, linkAd) {
    if (!R.length) return '<div class="psub-bos"><b>Eşleşen ürün bulunamadı</b>Farklı bir kelime deneyin ya da türlere göz atın.</div>';
    return '<ul class="psub-iz">' + R.slice(0, 24).map(kart).join('') + '</ul>' + (link ? '<a class="psub-hepsi" href="' + es(link) + '">' + es(linkAd || 'Tümünü gör') + (R.length > 24 ? ' (' + R.length + ')' : '') + sv(IK.ok) + '</a>' : '');
  }
  function ihtiyaclar(t, S) {
    var G = {}; (TUR[t].a || []).forEach(function (x) { var c = S.a[t + '|' + x[0]] || 0; if (S.top && !c) return; (G[x[2]] = G[x[2]] || { n: 0, a: [] }).a.push([x[0], c]); G[x[2]].n += c; });
    return (P.i || []).map(function (x) { return G[x[0]] ? [x[0], x[1], G[x[0]]] : null; }).filter(Boolean);
  }
  var katOneri = function (K) { return K.length ? '<div class="psub-ko" aria-label="Kategori önerileri">' + K.slice(0, 6).map(function (k) { return '<a href="' + es(k.l) + '">' + sv(IK.kat) + '<span><b>' + es(k.ad) + '</b>' + (k.ust || k.n ? '<small>' + es(k.ust ? k.ust : 'Tüm ürünler') + (k.n ? ' · ' + k.n + ' ürün' : '') + '</small>' : '') + '</span></a>'; }).join('') + '</div>' : ''; };
  function ciz(yukari) {
    var L = urunler(), S = sayilar(), q = (st.q || '').trim(), h = '', durum = '';
    adimCiz();
    var turlist = P.t.filter(function (t) { return !S.top || S.n[t.k]; });
    if (q) {
      var A = ara(q), R = st.t ? A.u.filter(function (u) { return u.k === st.t; }) : A.u, tk = {};
      A.u.forEach(function (u) { tk[u.k] = (tk[u.k] || 0) + 1; });
      var tc = Object.keys(tk);
      h = katOneri(A.k)
        + '<h3 class="psub-h">“' + es(q) + '” için ürünler<small>' + R.length + ' ürün</small></h3>'
        + (tc.length > 1 ? '<div class="psub-cip" role="group" aria-label="Türe göre süz"><button type="button" data-ub="t|" aria-pressed="' + !st.t + '">Tümü</button>' + tc.map(function (k) { return '<button type="button" data-ub="t|' + es(k) + '" aria-pressed="' + (st.t === k) + '">' + es(TUR[k].ad) + '<small>' + tk[k] + '</small></button>'; }).join('') + '</div>' : '')
        + izgara(R, sonucUrl(q), 'Tüm sonuçları gör');
      durum = R.length + ' ürün, ' + A.k.length + ' kategori bulundu';
    } else if (!st.t) {
      var pop = (P.p || []).filter(function (x) { return !S.top || ara(x).u.length; });
      h = (pop.length ? '<h3 class="psub-h">Sık arananlar</h3><div class="psub-cip">' + pop.map(function (x) { return '<button type="button" data-ub="q|' + es(x) + '">' + es(x) + '</button>'; }).join('') + '</div>' : '')
        + '<h3 class="psub-h">Hangi dostunuz için?</h3><ul class="psub-turler">' + turlist.map(function (t) {
          return '<li><button type="button" class="psub-tk" data-ub="t|' + es(t.k) + '"><img src="' + es(t.f) + '" alt="" loading="lazy" decoding="async"><span><b>' + es(t.ad) + '</b><small>' + (S.n[t.k] ? S.n[t.k] + ' ürün' : es(t.kisa)) + '</small></span></button></li>'; }).join('') + '</ul>'
        + '<a class="psub-tumu" href="/kategori">' + sv(IK.kat) + 'Tüm ürünler' + sv(IK.ok) + '</a>';
      var on = L.filter(function (u) { return u.st && u.o && !/ps-yer/.test(u.g); }).sort(function (a, b) { return (b.o - b.f) / b.o - (a.o - a.f) / a.o; }).slice(0, telefon() ? 4 : 5);
      if (on.length) h += '<div class="psub-on"><h3 class="psub-h">İndirimdeki ürünler</h3><ul class="psub-iz">' + on.map(kart).join('') + '</ul></div>';
      durum = 'Tür seçin ya da arayın';
    } else if (!st.i) {
      var t = TUR[st.t], I = ihtiyaclar(st.t, S);
      h = '<h3 class="psub-h">' + es(t.ad) + ' için ne arıyorsunuz?' + (S.n[st.t] ? '<small>' + S.n[st.t] + ' ürün</small>' : '') + '</h3><ul class="psub-ih">' + I.map(function (x) {
        return '<li><button type="button" class="psub-ik2" data-ub="i|' + x[0] + '">' + sv(IK[x[0]] || IK.aksesuar) + '<span><b>' + es(x[1]) + '</b><small>' + es(x[2].a.map(function (y) { return y[0]; }).join(', ')) + '</small>' + (x[2].n ? '<em>' + x[2].n + ' ürün</em>' : '') + '</span></button></li>'; }).join('') + '</ul>'
        + '<button type="button" class="psub-tum" data-ub="i|*">Tüm ' + es(t.ad.toLocaleLowerCase('tr')) + ' ürünlerini göster' + sv(IK.ok) + '</button>';
      var one = L.filter(function (u) { return u.k === st.t && u.st && !/ps-yer/.test(u.g); }).slice(0, telefon() ? 4 : 5);
      if (one.length) h += '<div class="psub-on"><h3 class="psub-h">Öne çıkan ' + es(t.ad.toLocaleLowerCase('tr')) + ' ürünleri</h3><ul class="psub-iz">' + one.map(kart).join('') + '</ul></div>';
      durum = t.ad + ': ihtiyaç seçin';
    } else {
      var t2 = TUR[st.t], I2 = st.i === '*' ? null : (ihtiyaclar(st.t, S).filter(function (x) { return x[0] === st.i; })[0] || [0, 0, { a: [] }])[2].a;
      var alts = I2 ? I2.map(function (y) { return y[0]; }) : (t2.a || []).map(function (x) { return x[0]; }).filter(function (a) { return !S.top || S.a[st.t + '|' + a]; });
      var R2 = L.filter(function (u) { return u.k === st.t && (st.a ? u.a.indexOf(st.a) >= 0 : !I2 || u.a.some(function (a) { return alts.indexOf(a) >= 0; })); });
      var lk = '/kategori?k=' + encodeURIComponent(st.t) + (st.a ? '&alt=' + encodeURIComponent(st.a) : alts.length === 1 && I2 ? '&alt=' + encodeURIComponent(alts[0]) : '');
      h = '<h3 class="psub-h">' + es(st.a || (st.i === '*' ? 'Tüm ' + t2.ad.toLocaleLowerCase('tr') + ' ürünleri' : t2.ad + ': ' + IHT[st.i])) + '<small>' + R2.length + ' ürün</small></h3>'
        + (alts.length > 1 ? '<div class="psub-cip" role="group" aria-label="Alt kategori"><button type="button" data-ub="a|" aria-pressed="' + !st.a + '">Tümü</button>' + alts.map(function (a) { return '<button type="button" data-ub="a|' + es(a) + '" aria-pressed="' + (st.a === a) + '">' + es(a) + (S.a[st.t + '|' + a] ? '<small>' + S.a[st.t + '|' + a] + '</small>' : '') + '</button>'; }).join('') + '</div>' : '')
        + izgara(R2, lk, 'Kategoride tümünü gör');
      durum = R2.length + ' ürün listelendi';
    }
    IC.innerHTML = h; DURUM.textContent = durum;
    if (yukari) { GV.scrollTop = 0; var f = IC.querySelector('[aria-pressed="true"]') || IC.querySelector('button,a'); if (f && !st.q) odak(f); }
    else if (q) GV.scrollTop = 0;
  }
  function kargo() {
    if (!KRG) return; var t = sepetToplam(); if (!t || !t[0]) { KRG.innerHTML = '<p>' + tl(PSUB_ESIK) + ' ve üzeri siparişlerde <b>kargo ücretsiz</b></p>'; return; }
    var k = PSUB_ESIK - t[1], y = Math.max(0, Math.min(100, t[1] / PSUB_ESIK * 100));
    KRG.innerHTML = '<p>' + (k > 0 ? 'Ücretsiz kargoya <b>' + tl(Math.ceil(k)) + '</b> kaldı' : '<b>Kargonuz ücretsiz</b>') + ' · Sepet: ' + tl(t[1]) + '</p><div class="cb" role="progressbar" aria-label="Ücretsiz kargo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(y) + '"><i style="width:' + y + '%"></i></div>';
  }

  // ---------- üst bilgideki arama kutusu: canlı öneri listesi (masaüstü) ----------
  function aramaKutusu(f) {
    var I = f && f.querySelector('input'); if (!I || f.__ps) return; f.__ps = 1;
    var D = d.createElement('div'); D.className = 'psara'; D.id = 'psaraL'; D.hidden = true; D.setAttribute('role', 'listbox'); D.setAttribute('aria-label', 'Arama önerileri');
    f.classList.add('psara-f'); f.appendChild(D);
    I.setAttribute('role', 'combobox'); I.setAttribute('aria-autocomplete', 'list'); I.setAttribute('aria-expanded', 'false'); I.setAttribute('aria-controls', 'psaraL'); I.setAttribute('autocomplete', 'off');
    if (!I.getAttribute('aria-label')) I.setAttribute('aria-label', 'Ürün ara');
    var se = -1, zm = 0;
    var kapa = function () { D.hidden = true; I.setAttribute('aria-expanded', 'false'); I.removeAttribute('aria-activedescendant'); se = -1; };
    var sec = function (n) { var L = D.querySelectorAll('[role=option]'); if (!L.length) return; se = (n + L.length) % L.length;
      [].forEach.call(L, function (a, i) { a.classList.toggle('se', i === se); a.setAttribute('aria-selected', i === se ? 'true' : 'false'); }); I.setAttribute('aria-activedescendant', L[se].id); L[se].scrollIntoView({ block: 'nearest' }); };
    var ciz2 = function () {
      var q = I.value.trim(); if (!q) { kapa(); return; }
      var A = ara(q), n = 0, id = function () { return 'psaraO' + (n++); };
      var h = (A.k.length ? '<div class="psara-b" role="presentation">Kategoriler</div>' + A.k.slice(0, 4).map(function (k) { return '<a role="option" aria-selected="false" id="' + id() + '" class="psara-k" href="' + es(k.l) + '">' + sv(IK.kat) + '<span><b>' + es(k.ad) + '</b><small>' + es(k.ust || 'Tüm ürünler') + (k.n ? ' · ' + k.n + ' ürün' : '') + '</small></span></a>'; }).join('') : '')
        + (A.u.length ? '<div class="psara-b" role="presentation">Ürünler</div>' + A.u.slice(0, 6).map(function (u) { return '<a role="option" aria-selected="false" id="' + id() + '" class="psara-u" href="/' + encodeURIComponent(u.s) + '"><img src="' + es(u.g) + '" alt="" decoding="async"><span><b>' + es(u.ad) + '</b><small>' + es(u.m) + (u.st ? '' : ' · Stokta yok') + '</small></span><em>' + (u.f ? tl(u.f) : '') + (u.o ? '<s>' + tl(u.o) + '</s>' : '') + '</em></a>'; }).join('')
          + '<a role="option" aria-selected="false" id="' + id() + '" class="psara-hep" href="' + es(sonucUrl(q)) + '">“' + es(q) + '” için tüm sonuçlar (' + A.u.length + ')' + sv(IK.ok) + '</a>'
          : '<div class="psara-yok">“' + es(q) + '” için ürün bulunamadı. Farklı bir kelime deneyin.</div>');
      D.innerHTML = h; D.hidden = false; I.setAttribute('aria-expanded', 'true'); se = -1; I.removeAttribute('aria-activedescendant');
    };
    I.addEventListener('input', function () { clearTimeout(zm); zm = setTimeout(ciz2, 80); });
    I.addEventListener('focus', function () { if (I.value.trim()) ciz2(); });
    I.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (D.hidden) ciz2(); e.preventDefault(); sec(se + (e.key === 'ArrowDown' ? 1 : -1)); }
      else if (e.key === 'Enter' && se >= 0 && !D.hidden) { var L = D.querySelectorAll('[role=option]'); if (L[se]) { e.preventDefault(); L[se].click(); } }
      else if (e.key === 'Escape' && !D.hidden) { e.preventDefault(); kapa(); }
    });
    f.addEventListener('submit', function (e) { var v = I.value.trim(); if (!v) { e.preventDefault(); e.stopImmediatePropagation(); I.focus(); } }, true);
    d.addEventListener('click', function (e) { if (!f.contains(e.target)) kapa(); });
    f.addEventListener('focusout', function () { setTimeout(function () { if (!f.contains(d.activeElement)) kapa(); }, 120); });
  }

  // ---------- yüzen Ürün Bul düğmesi: alt çubuk, satın al çubuğu, çerez kutusu ve WhatsApp düğmesiyle çakışmaz ----------
  var FAB = d.querySelector('.psub-fab');
  function fabYer() {
    if (!FAB) return; var h = window.innerHeight, w = window.innerWidth, ust = h;
    [].forEach.call(d.querySelectorAll('.tabbar,.stickybuy,#teCerez,.toD,.wa3,#waBtn,.wa-float,.whatsapp-float,a.wa[href*="wa.me"]'), function (el) {
      if (el === FAB || FAB.contains(el) || (UB && UB.contains(el))) return;
      var cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return;
      var r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      if (r.top < h && r.bottom > h - 260 && r.top > h * 0.4 && r.right > w - 200) ust = Math.min(ust, r.top);
    });
    FAB.style.bottom = Math.max(16, h - ust + 12) + 'px';
  }
  var fz = 0, sonY = 0, fabIz = function () { if (fz) return; fz = requestAnimationFrame(function () { fz = 0; fabYer();
    // telefonda aşağı kaydırırken düğme çekilir (ürün kartlarının üstünü kapatmasın), yukarı kaydırınca ya da sayfa başında geri gelir
    var y = window.scrollY || 0; if (telefon() && Math.abs(y - sonY) > 6) { FAB.classList.toggle('gizle', y > sonY && y > 240); sonY = y; } else if (!telefon()) FAB.classList.remove('gizle'); }); };

  // ---------- bağlama ----------
  d.addEventListener('click', function (e) { // hamburger: doğrudan Ürün Bul (yan menü kaldırıldı); yakalama evresinde ortak menü işleyicisinden önce
    var b = e.target.closest && e.target.closest('.burger'); if (!b) return; e.preventDefault(); e.stopPropagation(); ubAc(b);
  }, true);
  d.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-psub]'); if (!b) return; e.preventDefault(); ubAc(b); });
  window.UrunArama = { open: function () { ubAc(d.querySelector('.ara-ac') || d.activeElement, true); } }; // telefondaki arama düğmesi ve "/" kısayolu
  var basla = function () {
    try { ustMenu(); } catch (e) {}
    try { aramaKutusu(d.querySelector('header.top form.search')); } catch (e) {}
    try { ubKur(); } catch (e) {}
    if (FAB) { fabYer(); addEventListener('scroll', fabIz, { passive: true }); addEventListener('resize', fabIz); setInterval(fabYer, 1200); }
  };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', basla); else basla();
})();
