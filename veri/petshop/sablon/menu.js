/* PS_MENU: Pet Shop Ürün Bul (hamburger, üst menü ve arama düğmesinden), canlı arama. Veri: window.PSM (kategori ağacı) + sayfanın ürünleri (URUN/KAT_C ya da CANLI).
   Arama çekirdeği window.PSARA (ubara.js): Türkçe harf/büyük-küçük harf duyarsız, kelime sırası önemsiz, kelime başından eşleşme.
   Tek ekran: arama kutusu + katalogdan üretilen hızlı süzgeç çipleri (tür, ürün tipi, yaş ve özel ihtiyaç, stok) + anında değişen sonuç listesi. */
(function () {
  'use strict';
  var d = document, B = d.body, P = window.PSM || { t: [], i: [] }, TUR = {}, PSUB_ESIK = 975, A = window.PSARA;
  if (!A) return;
  P.t.forEach(function (t) { TUR[t.k] = t; });
  var es = function (x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var tl = function (n) { return '₺' + (+n).toLocaleString('tr-TR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
  var sv = function (y, c) { return '<svg' + (c ? ' class="' + c + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + y + '</svg>'; };
  var IK = { x: '<path d="M6 6l12 12M18 6 6 18"/>', ara: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', bul: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M8 10.5h5M10.5 8v5"/>',
    ok: '<path d="m9 6 6 6-6 6"/>', ekle: '<path d="M12 5v14M5 12h14"/>', kat: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    wa: '<path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3 3z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.1-2.1l.8-1-1-2z"/>',
    hesap: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    favori: '<path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z"/>',
    blog: '<path d="M5 4h11l3 3v13H5z"/><path d="M9 10h6M9 14h6M9 18h4"/>', bilgi: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    posta: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>' };
  var telefon = function () { return window.matchMedia('(max-width:860px)').matches; };
  var SAYFA = 24; // bir seferde gösterilen sonuç

  // ---------- ürünler: yalnız Pet Shop türlerindekiler (TE kategorileri hiç gelmez) ----------
  // İhtiyaç grubu (kum, aksesuar, vitamin): ürünün alt kategorisinden (PSM ağacı); mama tipi (kuru/yaş/ödül) ürün adından (ozellik.js psOz)
  var IHT = {}, ALT_IHT = {}; (P.i || []).forEach(function (x) { IHT[x[0]] = x[1]; });
  P.t.forEach(function (t) { (t.a || []).forEach(function (a) { ALT_IHT[t.k + '|' + a[0]] = a[2]; }); });
  var _L = null;
  function urunler() {
    if (_L) return _L;
    var C = window.CANLI || {}, U = typeof URUN !== 'undefined' ? URUN : {}, KC = typeof KAT_C !== 'undefined' ? KAT_C : {}, AL = typeof ALTM !== 'undefined' ? ALTM : {},
      VY = typeof VARY !== 'undefined' ? VARY : {}, GZ = window.GIZLI_U || {}, L = [], g = {};
    var im = function (x) { return x ? (typeof IMG === 'function' ? IMG(x) : x) : '/tohumexpress-foto/ps-yer.webp'; };
    Object.keys(U).forEach(function (s) {
      var u = U[s], c = C[s] || {}, k = KC[s] || c.kategori; if (!u || !TUR[k] || c.aktif === false || c.gizle || GZ[s]) return; g[s] = 1;
      L.push({ s: s, ad: u[0], m: u[1] || '', f: +u[2] || 0, o: +u[3] > +u[2] ? +u[3] : 0, st: !!u[4], g: im(u[5]), k: k, a: c.alt || AL[s] || [], v: !!VY[s], sep: true });
    });
    Object.keys(C).forEach(function (s) {
      var c = C[s]; if (g[s] || !c || c.aktif === false || c.gizle || !c.ad || !TUR[c.kategori]) return;
      L.push({ s: s, ad: c.ad, m: c.marka || '', f: +c.fiyat || 0, o: +c.eski > +c.fiyat ? +c.eski : 0, st: c.stok == null || c.stok > 0, g: c.img || '/tohumexpress-foto/ps-yer.webp', k: c.kategori, a: c.alt || [], v: !!(c.v && c.v.length) });
    });
    L.forEach(function (u) {
      var o = window.psOz ? window.psOz(u.s) : { tip: [], yas: [], ozel: [], tat: [] }, ih = {};
      u.a.forEach(function (a) { var x = ALT_IHT[u.k + '|' + a]; if (x) ih[x] = 1; });
      // ürün tipi süzgeci: mama ise kuru/yaş/ödül; değilse alt kategorinin ihtiyaç grubu (kum ve hijyen, aksesuar…)
      u.tip = o.tip.length ? o.tip.slice(0, 1) : Object.keys(ih).filter(function (x) { return x !== 'mama'; }).map(function (x) { return IHT[x]; }).filter(Boolean);
      if (!u.tip.length && ih.mama) u.tip = [IHT.mama];
      u.yas = o.yas; u.ozel = o.ozel; u.kt = (TUR[u.k] || {}).tam || '';
      u.oz = u.tip.concat(o.yas, o.ozel, o.tat || []);
      A.hazirla(u);
    });
    return (_L = L);
  }
  function sayilar() {
    var L = urunler(), n = {}, a = {};
    L.forEach(function (u) { n[u.k] = (n[u.k] || 0) + 1; u.a.forEach(function (x) { var y = u.k + '|' + x; a[y] = (a[y] || 0) + 1; }); });
    return { n: n, a: a, top: L.length };
  }
  var _K = null;
  function katlar() { // kategori önerileri (ürünü olanlar)
    if (_K) return _K; var S = sayilar(), K = [];
    P.t.forEach(function (t) {
      if (S.top && !S.n[t.k]) return;
      K.push({ ad: t.tam, ust: '', l: t.l, n: S.n[t.k] || 0, x: A.hazirla({ ad: t.tam + ' ' + t.ad, m: '', a: [], oz: [] }) });
      (t.a || []).forEach(function (a) { var c = S.a[t.k + '|' + a[0]] || 0; if (S.top && !c) return; K.push({ ad: a[0], ust: t.ad, l: a[1], n: c, x: A.hazirla({ ad: a[0], m: '', a: [t.tam], oz: [] }) }); });
    });
    return (_K = K);
  }
  function katAra(q) { var R = A.ara(katlar().map(function (k) { k.x.k0 = k; k.x.st = 1; return k.x; }), q); return R.map(function (x) { return x.k0; }).sort(function (a, b) { return b.n - a.n; }); }
  window.psAra = function (q) { return { u: A.ara(urunler(), q), k: katAra(q) }; };
  var sonucUrl = function (q) { return '/kategori?q=' + encodeURIComponent(q); };

  function sepetToplam() {
    try { var L = JSON.parse(localStorage.getItem('teSepet') || '[]') || [], U = typeof URUN !== 'undefined' ? URUN : null; if (!U) return null;
      return L.reduce(function (t, x) { var u = U[String(x[0]).split('|')[0]]; return [t[0] + (+x[1] || 0), t[1] + (u ? (+u[2] || 0) * (+x[1] || 0) : 0)]; }, [0, 0]); } catch (e) { return null; }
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

  // ---------- Ürün Bul: arama + süzgeç çipleri + anında sonuç ----------
  var UB = null, IC, GV, Q, TEMIZ, DURUM, FL, onc2 = null, gecmis = false;
  var F = { tur: {}, tip: {}, yas: {}, ozel: {}, stok: false }, q = '', adet = SAYFA;
  var GRUP = [['tur', 'Tür'], ['tip', 'Ürün tipi'], ['yas', 'Yaş'], ['ozel', 'İhtiyaç']];
  var deger = function (u, g) { return g === 'tur' ? [u.k] : u[g] || []; };
  var secili = function (g) { return Object.keys(F[g]); };
  var suzVar = function () { return F.stok || GRUP.some(function (g) { return secili(g[0]).length; }); };
  function gecer(u, haric) { // süzgeçler: grup içinde VEYA, gruplar arasında VE
    if (F.stok && haric !== 'stok' && !u.st) return false;
    for (var i = 0; i < GRUP.length; i++) { var g = GRUP[i][0]; if (g === haric) continue; var S = secili(g); if (!S.length) continue;
      var v = deger(u, g); if (!S.some(function (x) { return v.indexOf(x) >= 0; })) return false; }
    return true;
  }
  var SIRA = { tip: ['Kuru mama', 'Yaş mama', 'Ödül maması'], yas: ['Yavru', 'Yetişkin', 'Yaşlı'] };
  function cipler(R0) { // R0: sorguya uyan (süzgeçsiz) ürünler → her grubun değerleri ve sayıları katalogdan
    var h = '';
    var grup = function (g, ad, ust) {
      var say = {}; R0.forEach(function (u) { if (!gecer(u, g)) return; deger(u, g).forEach(function (v) { say[v] = (say[v] || 0) + 1; }); });
      secili(g).forEach(function (v) { if (!say[v]) say[v] = 0; });
      var V = Object.keys(say);
      if (g === 'tur') V.sort(function (a, b) { return P.t.findIndex(function (t) { return t.k === a; }) - P.t.findIndex(function (t) { return t.k === b; }); });
      else if (SIRA[g]) { var ic = Object.keys(IHT).map(function (k) { return IHT[k]; }), o = SIRA[g].concat(ic); V.sort(function (a, b) { return ((o.indexOf(a) + 1) || 99) - ((o.indexOf(b) + 1) || 99) || say[b] - say[a]; }); }
      else V.sort(function (a, b) { return say[b] - say[a]; });
      if (ust) V = V.filter(function (v, i) { return i < ust || F[g][v]; });
      if (V.length < (g === 'tur' ? 2 : 1) && !secili(g).length) return '';
      return '<span class="psub-fe" aria-hidden="true">' + ad + '</span>' + V.map(function (v) {
        var on = !!F[g][v], et = g === 'tur' ? (TUR[v] || {}).ad || v : v;
        return '<button type="button" class="psub-c' + (on ? ' on' : '') + '" data-f="' + g + '|' + es(v) + '" aria-pressed="' + on + '">' + es(et) + '<small>' + say[v] + '</small></button>';
      }).join('');
    };
    var r1 = grup('tur', 'Tür') + grup('tip', 'Ürün tipi'), r2 = grup('yas', 'Yaş') + grup('ozel', 'İhtiyaç', 4);
    var stS = R0.filter(function (u) { return u.st && gecer(u, 'stok'); }).length;
    if (R0.length || F.stok) r2 += '<button type="button" class="psub-c st' + (F.stok ? ' on' : '') + '" data-f="stok|" aria-pressed="' + F.stok + '">Stokta olanlar<small>' + stS + '</small></button>';
    if (suzVar()) r2 += '<button type="button" class="psub-c sil" data-f="sil|">' + sv(IK.x) + 'Süzgeçleri temizle</button>';
    h = (r1 ? '<div class="psub-fr" role="group" aria-label="Tür ve ürün tipi">' + r1 + '</div>' : '') + (r2 ? '<div class="psub-fr" role="group" aria-label="Yaş, ihtiyaç ve stok">' + r2 + '</div>' : '');
    return h;
  }
  var LINK = [['/hesabim', 'hesap', 'Hesabım'], ['/hesabim#favori', 'favori', 'Favoriler'], ['/blog', 'blog', 'Blog'], ['/hakkimizda', 'bilgi', 'Hakkımızda'], ['/iletisim', 'posta', 'İletişim']];
  function altBlok() {
    return '<div class="psub-alt"><div class="psub-kargo">' + kargoHtml() + '</div><nav class="psub-lk" aria-label="Hızlı bağlantılar">'
      + LINK.map(function (x) { return '<a href="' + x[0] + '">' + sv(IK[x[1]]) + '<span>' + x[2] + '</span></a>'; }).join('')
      + '<a class="tel" href="tel:+905051182929">' + sv(IK.tel) + '<span>Bizi arayın</span></a><a class="wa" href="https://wa.me/905051182929" target="_blank" rel="noopener">' + sv(IK.wa) + '<span>WhatsApp</span></a></nav></div>';
  }
  function ubKur() {
    if (UB) return UB;
    UB = d.createElement('div'); UB.className = 'psub'; UB.id = 'psUB'; UB.hidden = true;
    UB.innerHTML = '<div class="psub-ort" data-ubk></div><div class="psub-k" role="dialog" aria-modal="true" aria-labelledby="psubB" aria-describedby="psubA">'
      + '<div class="psub-bas"><div class="psub-bh"><div><h2 id="psubB">Ürün Bul</h2><p id="psubA">Yazmaya başlayın ya da aşağıdan seçin; sonuçlar anında değişir.</p></div>'
      + '<button type="button" class="psub-x" data-ubk aria-label="Ürün Bul\'u kapat">' + sv(IK.x) + '<span>Kapat</span></button></div>'
      + '<form class="psub-ara" role="search" action="/kategori"><label class="psm-gz" for="psubQ">Ürünlerde ara</label>' + sv(IK.ara)
      + '<input id="psubQ" name="q" type="search" placeholder="Ürün, marka ya da ihtiyaç: kısır somon, yavru köpek…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-controls="psubS" aria-describedby="psubD">'
      + '<button type="button" class="psub-temiz" aria-label="Aramayı temizle" hidden>' + sv(IK.x) + '</button></form>'
      + '<div class="psub-fl"></div></div>'
      + '<div class="psub-govde" id="psubS" tabindex="-1"><div class="psub-ic"></div><p class="psm-gz" id="psubD" role="status" aria-live="polite"></p></div></div>';
    B.appendChild(UB);
    IC = UB.querySelector('.psub-ic'); GV = UB.querySelector('.psub-govde'); Q = UB.querySelector('#psubQ'); TEMIZ = UB.querySelector('.psub-temiz'); DURUM = UB.querySelector('[role=status]'); FL = UB.querySelector('.psub-fl');
    var zm = 0;
    Q.addEventListener('input', function () { clearTimeout(zm); TEMIZ.hidden = !Q.value; zm = setTimeout(function () { if (q !== Q.value) { q = Q.value; adet = SAYFA; ciz(); } }, 120); });
    UB.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); var v = Q.value.trim(); if (v) location.href = sonucUrl(v); else odak(Q); });
    TEMIZ.addEventListener('click', function () { Q.value = ''; q = ''; TEMIZ.hidden = true; adet = SAYFA; ciz(); odak(Q); });
    UB.addEventListener('click', function (e) {
      var t = e.target;
      if (t.closest('[data-ubk]')) { ubKapat(); return; }
      var b = t.closest('[data-f]');
      if (b) { var v = b.getAttribute('data-f'), i = v.indexOf('|'), g = v.slice(0, i), x = v.slice(i + 1);
        if (g === 'stok') F.stok = !F.stok; else if (g === 'sil') { GRUP.forEach(function (y) { F[y[0]] = {}; }); F.stok = false; }
        else if (F[g][x]) delete F[g][x]; else F[g][x] = 1;
        adet = SAYFA; ciz(); var n = UB.querySelector('[data-f="' + v.replace(/"/g, '\\"') + '"]') || Q; odak(n); return; }
      var qq = t.closest('[data-q]'); if (qq) { Q.value = qq.getAttribute('data-q'); q = Q.value; TEMIZ.hidden = !q; adet = SAYFA; ciz(); odak(Q); return; }
      if (t.closest('[data-daha]')) { adet += SAYFA; var n0 = IC.querySelectorAll('.psub-ra').length; ciz(); var L = IC.querySelectorAll('.psub-ra'); odak(L[n0] || L[L.length - 1]); return; }
    });
    window.addEventListener('click', function (e) { if (!UB.hidden && e.target.closest && e.target.closest('#psUB [data-add]')) setTimeout(kargo, 150); }, true); // sepete ekleme işleyicisi yakalama evresinde yayılımı durdurur
    UB.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); ubKapat(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { // arama kutusu ↔ sonuç satırları arasında ok tuşlarıyla gezinme
        var L = [].slice.call(IC.querySelectorAll('.psub-ra')), a = d.activeElement, i = L.indexOf(a);
        if (a === Q && e.key === 'ArrowDown' && L.length) { e.preventDefault(); odak(L[0]); L[0].scrollIntoView({ block: 'nearest' }); }
        else if (i >= 0) { e.preventDefault(); var n = i + (e.key === 'ArrowDown' ? 1 : -1); if (n < 0) odak(Q); else if (n < L.length) { odak(L[n]); L[n].scrollIntoView({ block: 'nearest' }); } }
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && d.activeElement && d.activeElement.classList.contains('psub-ra')) { odak(Q); } // satırdayken yazmaya devam: arama kutusuna
      tuzak(e, UB.querySelector('.psub-k'));
    });
    d.addEventListener('focusin', function (e) { if (!UB.hidden && !UB.contains(e.target) && !e.target.closest('#hs,#teToast,#teCerez')) odak(Q); });
    window.addEventListener('popstate', function () { if (gecmis && UB && !UB.hidden) { gecmis = false; ubKapat(true); } }); // telefonda geri tuşu Ürün Bul'u kapatır
    return UB;
  }
  function ubAc(kaynak, ara) {
    ubKur(); onc2 = kaynak || d.activeElement;
    if (UB.hidden) {
      _L = null; _K = null; UB.hidden = false; kilit(true); B.classList.add('psub-acik'); if (BUR) BUR.setAttribute('aria-expanded', 'true');
      try { if (!gecmis) { history.pushState({ psub: 1 }, ''); gecmis = true; } } catch (e) {}
    }
    ciz();
    setTimeout(function () { odak(ara || !telefon() ? Q : UB.querySelector('.psub-x')); }, 60);
  }
  function ubKapat(gerideN) {
    if (!UB || UB.hidden) return; UB.hidden = true; kilit(false); B.classList.remove('psub-acik'); if (BUR) BUR.setAttribute('aria-expanded', 'false');
    if (gecmis && !gerideN) { gecmis = false; try { history.back(); } catch (e) {} }
    if (onc2 && d.contains(onc2) && onc2.getClientRects().length) odak(onc2); else odak(BUR);
  }
  window.psUrunBul = { ac: ubAc, kapat: ubKapat };

  function satir(u, n, qq) {
    var ind = u.o ? Math.round((1 - u.f / u.o) * 100) : 0, ekle = u.sep && u.st;
    return '<li class="psub-r' + (u.st ? '' : ' yok') + '"><a class="psub-ra" id="psubR' + n + '" href="/' + encodeURIComponent(u.s) + '">'
      + '<span class="psub-g"><img src="' + es(u.g) + '" alt=""' + (n > 7 ? ' loading="lazy"' : '') + ' decoding="async" onerror="this.onerror=null;this.src=\'/tohumexpress-foto/ps-yer.webp\'"></span>'
      + '<span class="psub-rt">' + (u.m ? '<span class="psub-m">' + es(u.m) + '</span>' : '') + '<b class="psub-ad">' + (qq ? A.vurgula(u.ad, qq, es) : es(u.ad)) + '</b>'
      + '<span class="psub-f">' + (u.f ? '<b>' + tl(u.f) + '</b>' + (u.o ? '<s>' + tl(u.o) + '</s>' + (ind > 0 ? '<i>%' + ind + '</i>' : '') : '') : '')
      + (u.st ? '<em class="var">Stokta</em>' : '<em class="yok">Stokta yok</em>') + '</span></span></a>'
      + (ekle ? '<button type="button" class="psub-ekle" data-add="' + es(u.s) + '" aria-label="' + es(u.ad) + (u.v ? ': seçenek seç' : ': sepete ekle') + '">' + (u.v ? 'Seçenek seç' : sv(IK.ekle) + '<span>Sepete ekle</span>') + '</button>'
        : '<a class="psub-ekle ik" href="/' + encodeURIComponent(u.s) + '" tabindex="-1" aria-hidden="true">İncele</a>') + '</li>';
  }
  function liste(R, qq) {
    return '<ul class="psub-ls">' + R.slice(0, adet).map(function (u, i) { return satir(u, i, qq); }).join('') + '</ul>'
      + (R.length > adet ? '<button type="button" class="psub-daha" data-daha>Daha fazla göster <small>(' + (R.length - adet) + ' ürün daha)</small></button>' : '');
  }
  function ciz() {
    var L = urunler(), S = sayilar(), qq = (q || '').trim(), h = '', durum = '';
    var R0 = qq ? A.ara(L, qq) : A.ara(L, ''), R = R0.filter(function (u) { return gecer(u); });
    FL.innerHTML = cipler(R0);
    if (!qq && !suzVar()) { // başlangıç: tür kartları, en çok ürünü olan alt kategoriler, öne çıkanlar
      var tur = P.t.filter(function (t) { return !S.top || S.n[t.k]; }), top = [];
      P.t.forEach(function (t) { (t.a || []).forEach(function (a) { var c = S.a[t.k + '|' + a[0]] || 0; if (c) top.push([a[0], a[1], c]); }); });
      top.sort(function (a, b) { return b[2] - a[2]; });
      h = (tur.length > 1 ? '<h3 class="psub-h">Hangi dostunuz için?</h3><ul class="psub-turler">' + tur.map(function (t) {
          return '<li><button type="button" class="psub-tk" data-f="tur|' + es(t.k) + '" aria-pressed="false"><img src="' + es(t.f) + '" alt="" decoding="async"><span><b>' + es(t.ad) + '</b><small>' + (S.n[t.k] ? S.n[t.k] + ' ürün' : es(t.kisa)) + '</small></span></button></li>'; }).join('') + '</ul>' : '')
        + (top.length ? '<h3 class="psub-h">Çok ürünlü kategoriler</h3><div class="psub-ko">' + top.slice(0, 8).map(function (x) { return '<a href="' + es(x[1]) + '">' + es(x[0]) + '<small>' + x[2] + '</small></a>'; }).join('') + '</div>' : '');
      var on = L.filter(function (u) { return u.st && u.o && !/ps-yer/.test(u.g); }).sort(function (a, b) { return (b.o - b.f) / b.o - (a.o - a.f) / a.o; }).slice(0, 6);
      if (on.length) h += '<h3 class="psub-h">İndirimdeki ürünler</h3>' + '<ul class="psub-ls">' + on.map(function (u, i) { return satir(u, i, ''); }).join('') + '</ul>';
      durum = S.top + ' ürün arasında arayın ya da süzün';
    } else {
      var K = qq ? katAra(qq) : [], stN = R.filter(function (u) { return u.st; }).length;
      var bas = qq ? '“' + es(qq) + '”' : 'Seçiminize uyan ürünler';
      var link = qq ? sonucUrl(qq) : '/kategori' + (secili('tur').length === 1 ? '?k=' + encodeURIComponent(secili('tur')[0]) : '');
      h = (K.length ? '<div class="psub-kk" aria-label="Kategori önerileri"><span>Kategoriler:</span>' + K.slice(0, 4).map(function (k) { return '<a href="' + es(k.l) + '">' + sv(IK.kat) + es(k.ad) + (k.ust ? ' <small>' + es(k.ust) + '</small>' : '') + '</a>'; }).join('') + '</div>' : '')
        + '<div class="psub-sb"><h3 class="psub-h">' + bas + '</h3><span class="psub-say"><b>' + R.length + '</b> ürün' + (R.length && stN < R.length ? ' · ' + stN + ' stokta' : '') + '</span>'
        + (R.length ? '<a class="psub-git" href="' + es(link) + '">Listede gör' + sv(IK.ok) + '</a>' : '') + '</div>';
      if (R.length) h += liste(R, qq);
      else h += yardim(L, qq, R0);
      durum = R.length ? R.length + ' ürün bulundu' + (stN < R.length ? ', ' + stN + ' tanesi stokta' : '') + '. Sonuçlara aşağı ok tuşuyla geçebilirsiniz.' : 'Sonuç bulunamadı';
    }
    IC.innerHTML = h + altBlok(); DURUM.textContent = durum;
  }
  function yardim(L, qq, R0) { // sonuç yoksa: süzgeç uyarısı, yazım önerisi, yakın sonuçlar, markalar
    var h = '<div class="psub-bos"><b>' + (qq ? '“' + es(qq) + '” için sonuç yok' : 'Bu seçimle ürün yok') + '</b>', O = qq ? A.oneri(L, qq, function (u) { return gecer(u); }) : { duzelt: '', yakin: [] };
    if (R0.length && suzVar()) h += '<p>Aramanıza uyan ' + R0.length + ' ürün var ama seçtiğiniz süzgeçlere uymuyor.</p><button type="button" class="psub-c sil" data-f="sil|">' + sv(IK.x) + 'Süzgeçleri temizle</button>';
    if (O.duzelt) h += '<p>Bunu mu demek istediniz? <button type="button" class="psub-dz" data-q="' + es(O.duzelt) + '">' + es(O.duzelt) + '</button></p>';
    if (!R0.length) {
      var M = {}; L.forEach(function (u) { if (u.m) M[u.m] = (M[u.m] || 0) + 1; });
      var mk = Object.keys(M).sort(function (a, b) { return M[b] - M[a]; }).slice(0, 10);
      h += '<p>Daha kısa ya da farklı bir kelime deneyin. Mağazadaki markalar:</p><div class="psub-ko">' + mk.map(function (m) { return '<button type="button" data-q="' + es(m) + '">' + es(m) + '<small>' + M[m] + '</small></button>'; }).join('') + '</div>';
    }
    h += '</div>';
    if (O.yakin.length) h += '<h3 class="psub-h">Kelimelerin bir kısmıyla eşleşenler</h3><ul class="psub-ls">' + O.yakin.slice(0, 8).map(function (u, i) { return satir(u, i, qq); }).join('') + '</ul>';
    return h;
  }
  function kargoHtml() {
    var t = sepetToplam(); if (!t || !t[0]) return '<p>' + tl(PSUB_ESIK) + ' ve üzeri siparişlerde <b>kargo ücretsiz</b></p>';
    var k = PSUB_ESIK - t[1], y = Math.max(0, Math.min(100, t[1] / PSUB_ESIK * 100));
    return '<p>' + (k > 0 ? 'Ücretsiz kargoya <b>' + tl(Math.ceil(k)) + '</b> kaldı' : '<b>Kargonuz ücretsiz</b>') + ' · Sepet: ' + tl(t[1]) + '</p><div class="cb" role="progressbar" aria-label="Ücretsiz kargo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(y) + '"><i style="width:' + y + '%"></i></div>';
  }
  function kargo() { var k = UB && UB.querySelector('.psub-kargo'); if (k) k.innerHTML = kargoHtml(); }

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
      var q2 = I.value.trim(); if (!q2) { kapa(); return; }
      var U = A.ara(urunler(), q2), K = katAra(q2), n = 0, id = function () { return 'psaraO' + (n++); };
      var h = (K.length ? '<div class="psara-b" role="presentation">Kategoriler</div>' + K.slice(0, 4).map(function (k) { return '<a role="option" aria-selected="false" id="' + id() + '" class="psara-k" href="' + es(k.l) + '">' + sv(IK.kat) + '<span><b>' + es(k.ad) + '</b><small>' + es(k.ust || 'Tüm ürünler') + (k.n ? ' · ' + k.n + ' ürün' : '') + '</small></span></a>'; }).join('') : '')
        + (U.length ? '<div class="psara-b" role="presentation">Ürünler</div>' + U.slice(0, 6).map(function (u) { return '<a role="option" aria-selected="false" id="' + id() + '" class="psara-u" href="/' + encodeURIComponent(u.s) + '"><img src="' + es(u.g) + '" alt="" decoding="async"><span><b>' + es(u.ad) + '</b><small>' + es(u.m) + (u.st ? '' : ' · Stokta yok') + '</small></span><em>' + (u.f ? tl(u.f) : '') + (u.o ? '<s>' + tl(u.o) + '</s>' : '') + '</em></a>'; }).join('')
          + '<a role="option" aria-selected="false" id="' + id() + '" class="psara-hep" href="' + es(sonucUrl(q2)) + '">“' + es(q2) + '” için tüm sonuçlar (' + U.length + ')' + sv(IK.ok) + '</a>'
          : '<div class="psara-yok">“' + es(q2) + '” için ürün bulunamadı. Farklı bir kelime deneyin.</div>');
      D.innerHTML = h; D.hidden = false; I.setAttribute('aria-expanded', 'true'); se = -1; I.removeAttribute('aria-activedescendant');
    };
    I.addEventListener('input', function () { clearTimeout(zm); zm = setTimeout(ciz2, 120); });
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
  window.UrunArama = { open: function () { ubAc(d.querySelector('.ara-ac') || d.activeElement, true); } }; // arama düğmesi ve "/" kısayolu
  var basla = function () {
    try { ustMenu(); } catch (e) {}
    try { aramaKutusu(d.querySelector('header.top form.search')); } catch (e) {}
    try { ubKur(); } catch (e) {}
    if (FAB) { fabYer(); addEventListener('scroll', fabIz, { passive: true }); addEventListener('resize', fabIz); setInterval(fabYer, 1200); }
  };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', basla); else basla();
})();
