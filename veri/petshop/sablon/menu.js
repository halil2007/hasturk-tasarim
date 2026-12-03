/* PS_MENU: Pet Shop telefon yan menüsü ve Ürün Bul. Veri: window.PSM (kategori ağacı) + sayfanın ürünleri (URUN/KAT_C ya da CANLI). */
(function () {
  'use strict';
  var d = document, P = window.PSM || { t: [], i: [], p: [] }, TUR = {}, PSUB_ESIK = 975;
  P.t.forEach(function (t) { TUR[t.k] = t; });
  var es = function (x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var nr = function (s) { return String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9 ]+/g, ' '); };
  var tl = function (n) { return '₺' + (+n).toLocaleString('tr-TR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
  var sv = function (y, c) { return '<svg' + (c ? ' class="' + c + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + y + '</svg>'; };
  var IK = { x: '<path d="M6 6l12 12M18 6 6 18"/>', ara: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', bul: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M8 10.5h5M10.5 8v5"/>',
    ok: '<path d="m9 6 6 6-6 6"/>', geri: '<path d="m15 6-6 6 6 6"/>', ekle: '<path d="M12 5v14M5 12h14"/>',
    tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    wa: '<path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3 3z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.1-2.1l.8-1-1-2z"/>',
    mama: '<path d="M3 12h18a9 7 0 0 1-18 0z"/><path d="M9 8.5c-.6-1.4.4-2.4 0-3.8M13.5 8.5c-.6-1.4.4-2.4 0-3.8"/>',
    kum: '<path d="M4 10h16l-1.6 9H5.6z"/><path d="M8 10V6.5a4 4 0 0 1 8 0V10"/>',
    aksesuar: '<circle cx="12" cy="12" r="8"/><path d="M4.6 9h14.8M4.6 15h14.8"/>',
    saglik: '<path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6z"/><path d="M12 9v6M9 12h6"/>' };

  // ---------- ürünler: yalnız Pet Shop türlerindekiler (TE kategorileri hiç gelmez) ----------
  var _L = null;
  function urunler() {
    if (_L) return _L;
    var C = window.CANLI || {}, U = typeof URUN !== 'undefined' ? URUN : {}, KC = typeof KAT_C !== 'undefined' ? KAT_C : {}, AL = typeof ALTM !== 'undefined' ? ALTM : {},
      VY = typeof VARY !== 'undefined' ? VARY : {}, GZ = window.GIZLI_U || {}, L = [], g = {};
    var im = function (x) { return x ? (typeof IMG === 'function' ? IMG(x) : x) : '/tohumexpress-foto/ps-yer.webp'; };
    Object.keys(U).forEach(function (s) {
      var u = U[s], c = C[s] || {}, k = KC[s] || c.kategori; if (!u || !TUR[k] || c.aktif === false || c.gizle || GZ[s]) return; g[s] = 1;
      L.push({ s: s, ad: u[0], m: u[1] || '', f: +u[2] || 0, o: +u[3] > +u[2] ? +u[3] : 0, st: !!u[4], g: im(u[5]), k: k, a: c.alt || AL[s] || [], v: !!VY[s], ek: 1 });
    });
    Object.keys(C).forEach(function (s) {
      var c = C[s]; if (g[s] || !c || c.aktif === false || c.gizle || !c.ad || !TUR[c.kategori]) return;
      L.push({ s: s, ad: c.ad, m: c.marka || '', f: +c.fiyat || 0, o: +c.eski > +c.fiyat ? +c.eski : 0, st: c.stok == null || c.stok > 0, g: c.img || '/tohumexpress-foto/ps-yer.webp', k: c.kategori, a: c.alt || [], v: !!(c.v && c.v.length), ek: 0 });
    });
    L.sort(function (a, b) { return (b.st - a.st) || ((b.o ? 1 : 0) - (a.o ? 1 : 0)); });
    return (_L = L);
  }
  function sayilar() {
    var L = urunler(), n = {}, a = {};
    L.forEach(function (u) { n[u.k] = (n[u.k] || 0) + 1; u.a.forEach(function (x) { var y = u.k + '|' + x; a[y] = (a[y] || 0) + 1; }); });
    return { n: n, a: a, top: L.length };
  }
  var esles = function (u, q) {
    var m = u.ad + ' ' + u.m + ' ' + u.a.join(' ') + ' ' + ((TUR[u.k] || {}).tam || '');
    if (typeof window.ipEsles === 'function') return window.ipEsles(m, q);
    var x = nr(m), t = nr(q).split(' ').filter(Boolean); return t.length > 0 && t.every(function (w) { return x.indexOf(w) >= 0 || (w.length > 3 && x.indexOf(w.slice(0, -1)) >= 0); });
  };
  function sepetToplam() {
    try { var L = JSON.parse(localStorage.getItem('teSepet') || '[]') || [], U = typeof URUN !== 'undefined' ? URUN : null; if (!U) return null;
      return L.reduce(function (t, x) { var u = U[x[0]]; return [t[0] + (+x[1] || 0), t[1] + (u ? (+u[2] || 0) * (+x[1] || 0) : 0)]; }, [0, 0]); } catch (e) { return null; }
  }

  // ---------- ortak: kaydırma kilidi, odak kapanı ----------
  var kN = 0, kY = 0, B = d.body;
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
  var odak = function (x) { try { x.focus({ preventScroll: true }); } catch (e) { x.focus(); } };

  // ---------- telefon yan menüsü ----------
  var M = d.getElementById('mMenu'), PAN = d.getElementById('psmPan'), BUR = d.querySelector('.burger');
  function menuKur() {
    if (!M || !PAN) return;
    var S = sayilar();
    [].forEach.call(PAN.querySelectorAll('.psm-tur'), function (li) {
      var k = li.getAttribute('data-k'), n = S.n[k] || 0;
      if (S.top && !n) { li.hidden = true; return; }
      var h = li.querySelector('.psm-hep .psm-n'); if (h && n) h.textContent = n;
      [].forEach.call(li.querySelectorAll('[data-alt]'), function (x) { var c = S.a[k + '|' + x.getAttribute('data-alt')] || 0; if (S.top && !c) x.hidden = true; else if (c) x.querySelector('.psm-n').textContent = c; });
    });
    // aç/kapa: bazı sayfalarda (giriş) ortak menü betiği yok; bu işleyiciler ortakla aynı ve tekrar çağrılınca zararsız
    var mAc = function (x) { M.classList.toggle('on', x); M.setAttribute('aria-hidden', x ? 'false' : 'true'); B.style.overflow = x ? 'hidden' : ''; };
    if (BUR) BUR.addEventListener('click', function () { mAc(true); });
    M.addEventListener('click', function (e) { if (e.target.closest('.ort, .kap') || e.target.closest('a')) mAc(false); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && M.classList.contains('on')) mAc(false); });
    var acKapa = function (t, x) { t.setAttribute('aria-expanded', x ? 'true' : 'false'); t.parentNode.classList.toggle('ac', x); };
    PAN.addEventListener('click', function (e) {
      var t = e.target.closest('.psm-tb'); if (!t) return;
      var x = t.getAttribute('aria-expanded') !== 'true';
      [].forEach.call(PAN.querySelectorAll('.psm-tb[aria-expanded="true"]'), function (o) { if (o !== t) acKapa(o, false); });
      acKapa(t, x);
      if (x) setTimeout(function () { var li = t.parentNode, g = PAN.querySelector('.psm-govde'), r = li.getBoundingClientRect(), rg = g.getBoundingClientRect();
        if (r.bottom > rg.bottom) g.scrollBy({ top: Math.min(r.bottom - rg.bottom + 12, r.top - rg.top - 8), behavior: 'smooth' }); }, 300);
    });
    PAN.addEventListener('keydown', function (e) { tuzak(e, PAN); });
    var acik = false, onc = null;
    var sayac = function () { var c = PAN.querySelector('.psm-cnt'), t = sepetToplam(); if (!c) return; var n = t ? t[0] : 0; c.textContent = n; c.hidden = !n; };
    new MutationObserver(function () {
      var on = M.classList.contains('on'); if (on === acik) return; acik = on;
      if (BUR) BUR.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) { onc = d.activeElement; kilit(true); sayac(); setTimeout(function () { odak(PAN.querySelector('.psm-kap')); }, 80); }
      else { kilit(false); if (!M.__ub) odak(onc && d.contains(onc) && onc !== B ? onc : BUR || B); M.__ub = 0; }
    }).observe(M, { attributes: true, attributeFilter: ['class'] });
    d.addEventListener('focusin', function (e) { if (acik && !PAN.contains(e.target) && !(UB && !UB.hidden)) odak(PAN.querySelector('.psm-kap')); });
  }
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
  function ubKur() {
    if (UB) return UB;
    UB = d.createElement('div'); UB.className = 'psub'; UB.id = 'psUB'; UB.hidden = true;
    UB.innerHTML = '<div class="psub-ort" data-ubk></div><div class="psub-k" role="dialog" aria-modal="true" aria-labelledby="psubB" aria-describedby="psubA">'
      + '<div class="psub-bas"><div class="psub-bh"><span class="psub-ik">' + sv(IK.bul) + '</span><div><h2 id="psubB">Ürün Bul</h2><p id="psubA">Evcil dostunuzun türünü ve ihtiyacını seçin, uygun ürünleri görün.</p></div>'
      + '<button type="button" class="psub-x" data-ubk aria-label="Ürün Bul\'u kapat">' + sv(IK.x) + '</button></div>'
      + '<form class="psub-ara" role="search"><label class="psm-gz" for="psubQ">Ürünlerde ara</label>' + sv(IK.ara)
      + '<input id="psubQ" type="search" placeholder="Mama, kum ya da marka ara" autocomplete="off" enterkeyhint="search"><button type="button" class="psub-temiz" aria-label="Aramayı temizle" hidden>' + sv(IK.x) + '</button></form>'
      + '<nav class="psub-adim" aria-label="Ürün Bul adımları"></nav></div>'
      + '<div class="psub-govde" tabindex="-1"><div class="psub-ic"></div><p class="psm-gz" role="status" aria-live="polite"></p></div>'
      + '<div class="psub-alt"><div class="psub-kargo"></div><div class="psub-il"><a href="tel:+905051182929">' + sv(IK.tel) + 'Bizi arayın</a><a href="https://wa.me/905051182929" target="_blank" rel="noopener">' + sv(IK.wa) + 'WhatsApp</a></div></div></div>';
    B.appendChild(UB);
    IC = UB.querySelector('.psub-ic'); GV = UB.querySelector('.psub-govde'); ADIM = UB.querySelector('.psub-adim'); Q = UB.querySelector('#psubQ'); TEMIZ = UB.querySelector('.psub-temiz'); DURUM = UB.querySelector('[role=status]'); KRG = UB.querySelector('.psub-kargo');
    var zm = 0;
    Q.addEventListener('input', function () { clearTimeout(zm); zm = setTimeout(function () { st.q = Q.value; TEMIZ.hidden = !Q.value; ciz(); }, 120); });
    UB.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); var v = Q.value.trim(); if (v) location.href = '/kategori?q=' + encodeURIComponent(v); });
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
    d.addEventListener('focusin', function (e) { if (!UB.hidden && !UB.contains(e.target) && !e.target.closest('#hs,#teToast')) odak(Q); });
    return UB;
  }
  function ubAc(kaynak) {
    ubKur(); if (!UB.hidden) return; onc2 = kaynak || d.activeElement; _L = null; UB.hidden = false; kilit(true); ciz(); kargo();
    setTimeout(function () { odak(window.matchMedia('(max-width:860px)').matches ? UB.querySelector('.psub-x') : Q); }, 60);
  }
  function ubKapat() { if (!UB || UB.hidden) return; UB.hidden = true; kilit(false); if (onc2 && d.contains(onc2) && onc2.getClientRects().length) odak(onc2); else if (BUR) odak(BUR); }
  window.psUrunBul = { ac: ubAc, kapat: ubKapat };

  function adimCiz() {
    var t = TUR[st.t], ad = [['0', 'Tür', t ? t.ad : ''], ['1', 'İhtiyaç', st.i ? (st.i === '*' ? 'Tümü' : IHT[st.i]) : ''], ['2', 'Ürünler', '']];
    var cur = st.q ? -1 : !st.t ? 0 : !st.i ? 1 : 2, h = (st.t || st.q) ? '<button type="button" class="geri" data-ub="geri|">' + sv(IK.geri) + 'Geri</button>' : '';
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
  function ciz(yukari) {
    var L = urunler(), S = sayilar(), q = (st.q || '').trim(), h = '', durum = '';
    adimCiz();
    var turlist = P.t.filter(function (t) { return !S.top || S.n[t.k]; });
    if (q) {
      var R = L.filter(function (u) { return (!st.t || u.k === st.t) && esles(u, q); });
      var tk = {}; L.forEach(function (u) { if (esles(u, q)) tk[u.k] = (tk[u.k] || 0) + 1; });
      var tc = Object.keys(tk);
      h = '<h3 class="psub-h">“' + es(q) + '” için sonuçlar<small>' + R.length + ' ürün</small></h3>'
        + (tc.length > 1 ? '<div class="psub-cip" role="group" aria-label="Türe göre süz"><button type="button" data-ub="t|" aria-pressed="' + !st.t + '">Tümü</button>' + tc.map(function (k) { return '<button type="button" data-ub="t|' + es(k) + '" aria-pressed="' + (st.t === k) + '">' + es(TUR[k].ad) + '<small>' + tk[k] + '</small></button>'; }).join('') + '</div>' : '')
        + izgara(R, '/kategori?q=' + encodeURIComponent(q), 'Tüm sonuçları gör');
      durum = R.length + ' ürün bulundu';
    } else if (!st.t) {
      var pop = (P.p || []).filter(function (x) { return !S.top || L.some(function (u) { return esles(u, x); }); });
      h = (pop.length ? '<h3 class="psub-h">Sık arananlar</h3><div class="psub-cip">' + pop.map(function (x) { return '<button type="button" data-ub="q|' + es(x) + '">' + es(x) + '</button>'; }).join('') + '</div>' : '')
        + '<h3 class="psub-h">Hangi dostunuz için?</h3><ul class="psub-turler">' + turlist.map(function (t) {
          return '<li><button type="button" class="psub-tk" data-ub="t|' + es(t.k) + '"><img src="' + es(t.f) + '" alt="" loading="lazy" decoding="async"><span><b>' + es(t.ad) + '</b><small>' + (S.n[t.k] ? S.n[t.k] + ' ürün' : es(t.kisa)) + '</small></span></button></li>'; }).join('') + '</ul>';
      var on = L.filter(function (u) { return u.st && u.o && !/ps-yer/.test(u.g); }).sort(function (a, b) { return (b.o - b.f) / b.o - (a.o - a.f) / a.o; }).slice(0, window.matchMedia('(max-width:860px)').matches ? 4 : 5);
      if (on.length) h += '<div class="psub-on"><h3 class="psub-h">İndirimdeki ürünler</h3><ul class="psub-iz">' + on.map(kart).join('') + '</ul></div>';
      durum = 'Tür seçin';
    } else if (!st.i) {
      var t = TUR[st.t], I = ihtiyaclar(st.t, S);
      h = '<h3 class="psub-h">' + es(t.ad) + ' için ne arıyorsunuz?' + (S.n[st.t] ? '<small>' + S.n[st.t] + ' ürün</small>' : '') + '</h3><ul class="psub-ih">' + I.map(function (x) {
        return '<li><button type="button" class="psub-ik2" data-ub="i|' + x[0] + '">' + sv(IK[x[0]] || IK.aksesuar) + '<span><b>' + es(x[1]) + '</b><small>' + es(x[2].a.map(function (y) { return y[0]; }).join(', ')) + '</small>' + (x[2].n ? '<em>' + x[2].n + ' ürün</em>' : '') + '</span></button></li>'; }).join('') + '</ul>'
        + '<button type="button" class="psub-tum" data-ub="i|*">Tüm ' + es(t.ad.toLocaleLowerCase('tr')) + ' ürünlerini göster' + sv(IK.ok) + '</button>';
      var one = L.filter(function (u) { return u.k === st.t && u.st && !/ps-yer/.test(u.g); }).slice(0, window.matchMedia('(max-width:860px)').matches ? 4 : 5);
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
  }
  function kargo() {
    if (!KRG) return; var t = sepetToplam(); if (!t || !t[0]) { KRG.innerHTML = '<p>' + tl(PSUB_ESIK) + ' ve üzeri siparişlerde <b>kargo ücretsiz</b></p>'; return; }
    var k = PSUB_ESIK - t[1], y = Math.max(0, Math.min(100, t[1] / PSUB_ESIK * 100));
    KRG.innerHTML = '<p>' + (k > 0 ? 'Ücretsiz kargoya <b>' + tl(Math.ceil(k)) + '</b> kaldı' : '<b>Kargonuz ücretsiz</b>') + ' · Sepet: ' + tl(t[1]) + '</p><div class="cb" role="progressbar" aria-label="Ücretsiz kargo" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(y) + '"><i style="width:' + y + '%"></i></div>';
  }

  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-psub]'); if (!b) return; e.preventDefault();
    if (M && M.contains(b)) { M.__ub = 1; var k = M.querySelector('.kap'); if (k) k.click(); setTimeout(function () { ubAc(BUR); }, 20); }
    else ubAc(b);
  });
  var basla = function () { try { menuKur(); } catch (e) {} try { ustMenu(); } catch (e) {} };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', basla); else basla();
})();
