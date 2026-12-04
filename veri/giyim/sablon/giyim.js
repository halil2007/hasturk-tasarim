/* GIYIM: Giyim teması istemci uygulaması (kart, kategori, ürün, sepet satırı, hesabım, ana sayfa şeritleri, mega menü).
   Ortak altyapı: URUN/VARY/CANLI (sayfa betiği), sepeteKoy (sepet), teFavori + data-fav (favoriler), /api/uye (üyelik), /api/moda (Moda ve Beden).
   Veri: window.GY (tema: kategoriler, renk kodları, kombinler, bakım adları), window.GY_OZ (ürün özellikleri; demoda örnek), window.GY_MODA (demoda beden tabloları). */
(function () {
  'use strict';
  var d = document, W = window, GY = W.GY || {}, OZ = W.GY_OZ || {}, DEMO = !!W.GY_DEMO;
  var GY_ESIK = 975, GY_KARGO = 110, GY_WA = '905051182929', IADE = +W.GY_IADE || 14; // magazaUygula: eşik, kargo ve WhatsApp numarası mağaza ayarından
  var e = gyEsc, tl = gyTL, $ = function (i) { return d.getElementById(i); };
  var nr = function (s) { return String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9 ]+/g, ' ').trim(); };
  var sv = function (y, c) { return '<svg' + (c ? ' class="' + c + '"' : '') + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + y + '</svg>'; };
  var IK = { x: '<path d="M6 6l12 12M18 6 6 18"/>', art: '<path d="M12 5v14M5 12h14"/>', ok: '<path d="m9 6 6 6-6 6"/>', sol: '<path d="m15 6-6 6 6 6"/>', flt: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    kalp: '<path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z"/>', g2: '<rect x="4" y="4" width="7" height="16"/><rect x="13" y="4" width="7" height="16"/>',
    g3: '<rect x="3" y="4" width="4.5" height="16"/><rect x="9.75" y="4" width="4.5" height="16"/><rect x="16.5" y="4" width="4.5" height="16"/>', g4: '<rect x="2.5" y="4" width="3.5" height="16"/><rect x="7.5" y="4" width="3.5" height="16"/><rect x="12.5" y="4" width="3.5" height="16"/><rect x="17.5" y="4" width="3.5" height="16"/>', g1: '<rect x="6" y="3" width="12" height="18"/>' };
  var oku = function (k, v) { try { var x = JSON.parse(localStorage.getItem(k) || 'null'); return x == null ? v : x; } catch (er) { return v; } };
  var yaz = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (er) {} };
  var yol = function () { return decodeURIComponent(location.pathname).replace(/\/+$/, '') || '/'; };
  var KAT = {}; (GY.kat || []).forEach(function (k) { KAT[k.k] = k; });
  var RENK = GY.renk || {};
  var renkKod = function (r, s) { var o = OZ[s]; if (o && o.r) for (var i = 0; i < o.r.length; i++) if (o.r[i][0] === r) return o.r[i][1]; if (RENK[r]) return RENK[r]; var w = nr(r).split(' '); for (var k in RENK) if (w.indexOf(nr(k)) >= 0) return RENK[k]; return '#d9d4cc'; };

  // ---------- ürün verisi (CANLI → düz liste) ----------
  var L = null;
  function urunler() {
    if (L) return L; var C = W.CANLI || {}, G = W.GIZLI_U || {}; L = [];
    Object.keys(C).forEach(function (s) {
      var c = C[s]; if (!c || c.aktif === false || !c.ad || G[s]) return;
      var o = OZ[s] || {}, v = (typeof VARY !== 'undefined' && VARY[s] && VARY[s].v) || c.v || [];
      var rb = gyRenkBeden({ v: v, renkler: o.r }), st = v.length ? v.some(function (x) { return x[3]; }) : c.stok == null || c.stok > 0;
      var fy = +c.fiyat || 0, es = c.eski && c.eski > fy ? +c.eski : null;
      if (v.length) { var a = v.find(function (x) { return x[3]; }) || v[0]; fy = +a[1] || fy; es = a[2] && a[2] > fy ? +a[2] : es; }
      L.push({ s: s, ad: c.ad, fiyat: fy, eski: es, img: c.img || '/tohumexpress-foto/gy-yer.webp', img2: (c.galeri && c.galeri[1]) || o.g2 || '', kat: c.kategori || '', alt: (c.alt || [])[0] || '', v: v, rb: rb, stok: st,
        t: Date.parse(String(c.t || '').replace(' ', 'T')) || 0, oz: o, yeni: !!o.yeni, sira: o.sira == null ? 999 : o.sira });
    });
    return L;
  }
  var bul = function (s) { return urunler().find(function (u) { return u.s === s; }); };
  var indirim = function (u) { return u.eski ? Math.round((1 - u.fiyat / u.eski) * 100) : 0; };
  var tekBeden = function (u) { return u.rb.beden.length === 1 && /^(standart|tek beden|std)$/i.test(u.rb.beden[0]); };
  var stokta = function (u, r, b) { return !!u.rb.stok[r + '|' + b]; };
  var ilkRenk = function (u) { return u.rb.renk.filter(function (r) { return u.rb.beden.some(function (b) { return stokta(u, r, b); }); })[0] || u.rb.renk[0] || ''; };
  var anahtar = function (u, r, b) { return u.s + '|' + r + ' / ' + b; };

  // ---------- sepete ekleme (ortak sepet: sepeteKoy) ----------
  function sepete(k, n, git) {
    if (typeof W.sepeteKoy === 'function' || typeof sepeteKoy === 'function') { try { sepeteKoy(k, n || 1); } catch (er) { yedekEkle(k, n); } }
    else yedekEkle(k, n);
    if (git) location.href = '/odeme';
  }
  function yedekEkle(k, n) { var S = oku('teSepet', []); var i = S.findIndex(function (x) { return x[0] === k; }); if (i < 0) S.push([k, n || 1]); else S[i][1] += n || 1; yaz('teSepet', S); try { localStorage.setItem('teSepet_t', Date.now()); } catch (er) {}
    d.querySelectorAll('.cnt').forEach(function (c) { c.textContent = S.reduce(function (t, x) { return t + x[1]; }, 0); }); }

  // ---------- ürün kartı ----------
  var favMi = function (s) { return oku('teFavori', []).indexOf(s) >= 0; };
  function kart(u, opt) {
    opt = opt || {}; var r0 = ilkRenk(u), ind = indirim(u), R = u.rb.renk, img2 = u.img2 && u.img2 !== u.img ? u.img2 : '';
    var rozet = (ind ? '<em class="gyK-r ind">%' + ind + '</em>' : '') + (u.yeni ? '<em class="gyK-r">Yeni</em>' : '') + (!u.stok ? '<em class="gyK-r yok">Tükendi</em>' : '');
    var rk = R.length > 1 ? '<div class="gyK-rk" aria-label="' + R.length + ' renk">' + R.slice(0, 5).map(function (r) { return '<button type="button" class="gyK-rb' + (r === r0 ? ' on' : '') + '" data-gyr="' + e(r) + '" title="' + e(r) + '" aria-label="' + e(r) + '"><i style="background:' + e(renkKod(r, u.s)) + '"></i></button>'; }).join('') + (R.length > 5 ? '<small>+' + (R.length - 5) + '</small>' : '') + '</div>' : '';
    var hz = u.stok && u.v.length ? '<div class="gyK-hz" role="group" aria-label="Hızlı ekle: beden seçin"><span>' + (tekBeden(u) ? 'Hızlı ekle' : 'Beden seçin') + '</span><div>' + (tekBeden(u) ? '<button type="button" data-gyq="' + e(anahtar(u, r0, u.rb.beden[0])) + '">Sepete ekle</button>' :
      u.rb.beden.map(function (b) { var ok = stokta(u, r0, b); return '<button type="button" data-gyb="' + e(b) + '"' + (ok ? '' : ' class="yok" disabled aria-label="' + e(b) + ' – tükendi"') + '>' + e(b) + '</button>'; }).join('')) + '</div></div>' : '';
    return '<article class="gyK" data-gys="' + e(u.s) + '" data-gyrk="' + e(r0) + '">'
      + '<div class="gyK-g"><a class="gyK-im' + (img2 ? ' iki' : '') + '" href="/' + e(u.s) + '" tabindex="-1" aria-hidden="true"><span class="gyK-k"><img class="a" src="' + e(u.img) + '" alt="" loading="lazy" width="600" height="800">' + (img2 ? '<img class="b" src="' + e(img2) + '" alt="" loading="lazy" width="600" height="800">' : '') + '</span></a>'
      + (rozet ? '<div class="gyK-rz">' + rozet + '</div>' : '') + '<span role="button" tabindex="0" class="fav gyK-fv' + (favMi(u.s) ? ' on' : '') + '" data-fav="' + e(u.s) + '" aria-pressed="' + favMi(u.s) + '" aria-label="Favorilere ekle">' + sv(IK.kalp) + '</span>'
      + (u.stok && u.v.length ? '<button type="button" class="gyK-art" data-gyac="' + e(u.s) + '" aria-label="' + e(u.ad) + ': beden seçip sepete ekle">' + sv(IK.art) + '</button>' : '') + hz + (img2 ? '<span class="gyK-nk" aria-hidden="true"><i class="on"></i><i></i></span>' : '') + '</div>'
      + '<div class="gyK-b"><a class="gyK-ad" href="/' + e(u.s) + '">' + e(u.ad) + '</a><div class="gyK-fy"><b>' + tl(u.fiyat) + '</b>' + (u.eski ? '<s>' + tl(u.eski) + '</s>' : '') + '</div>' + rk + '</div></article>';
  }
  // kart davranışı (belge düzeyinde, tek sefer)
  function kartRenk(k, r) {
    var u = bul(k.getAttribute('data-gys')); if (!u) return; k.setAttribute('data-gyrk', r);
    k.querySelectorAll('.gyK-rb').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-gyr') === r); });
    var g = u.rb.gorsel[r], im = k.querySelector('img.a'); if (g && im) im.src = g;
    k.querySelectorAll('[data-gyb]').forEach(function (b) { var ok = stokta(u, r, b.getAttribute('data-gyb')); b.disabled = !ok; b.classList.toggle('yok', !ok); });
  }
  d.addEventListener('click', function (ev) {
    var t = ev.target, b;
    if ((b = t.closest('.gyK-rb'))) { ev.preventDefault(); kartRenk(b.closest('.gyK'), b.getAttribute('data-gyr')); return; }
    if ((b = t.closest('[data-gyb]'))) { ev.preventDefault(); var k = b.closest('.gyK'), u = bul(k.getAttribute('data-gys')); if (u && !b.disabled) sepete(anahtar(u, k.getAttribute('data-gyrk'), b.getAttribute('data-gyb')), 1); return; }
    if ((b = t.closest('[data-gyq]'))) { ev.preventDefault(); sepete(b.getAttribute('data-gyq'), 1); hizliKapat(); return; }
    if ((b = t.closest('[data-gyac]'))) { ev.preventDefault(); hizliAc(b.getAttribute('data-gyac')); return; }
    if (t.closest('[data-gyhk]')) { hizliKapat(); }
  });
  // telefonda kartta görseller arası kaydırma: nokta göstergesi
  d.addEventListener('scroll', function (ev) { var g = ev.target; if (!g.classList || !g.classList.contains('gyK-im')) return; var i = Math.round(g.scrollLeft / Math.max(1, g.clientWidth)), n = g.parentNode.querySelector('.gyK-nk'); if (n) [].forEach.call(n.children, function (x, j) { x.classList.toggle('on', j === i); }); }, true);

  // hızlı ekleme penceresi (telefon ve klavye): renk + beden
  var HZ = null;
  function hizliAc(s) {
    var u = bul(s); if (!u) return; hizliKapat(); var r = ilkRenk(u);
    HZ = d.createElement('div'); HZ.className = 'gyHz-o'; HZ.setAttribute('role', 'dialog'); HZ.setAttribute('aria-modal', 'true'); HZ.setAttribute('aria-label', u.ad + ': beden seçin');
    var ciz = function () {
      HZ.innerHTML = '<div class="gyHz-p"><button type="button" class="gyX" data-gyhk aria-label="Kapat">' + sv(IK.x) + '</button><div class="gyHz-u"><img src="' + e(u.rb.gorsel[r] || u.img) + '" alt=""><div><b>' + e(u.ad) + '</b><span>' + tl(u.fiyat) + (u.eski ? ' <s>' + tl(u.eski) + '</s>' : '') + '</span></div></div>'
        + (u.rb.renk.length > 1 ? '<p class="gyHz-h">Renk: <b>' + e(r) + '</b></p><div class="gyRk">' + u.rb.renk.map(function (x) { return '<button type="button" class="gyRk-b' + (x === r ? ' on' : '') + '" data-gyhr="' + e(x) + '" aria-label="' + e(x) + '" aria-pressed="' + (x === r) + '"><i style="background:' + e(renkKod(x, u.s)) + '"></i></button>'; }).join('') + '</div>' : '')
        + '<p class="gyHz-h">' + (tekBeden(u) ? 'Tek beden' : 'Beden') + '</p><div class="gyBd">' + u.rb.beden.map(function (b) { var ok = stokta(u, r, b); return '<button type="button" class="gyBd-b' + (ok ? '' : ' yok') + '"' + (ok ? ' data-gyq="' + e(anahtar(u, r, b)) + '"' : ' disabled') + '>' + e(b) + '</button>'; }).join('') + '</div>'
        + '<a class="gyLk gyHz-l" href="/' + e(u.s) + '">Ürün sayfasına git</a></div>';
      var f = HZ.querySelector('.gyBd-b:not([disabled])') || HZ.querySelector('.gyX'); if (f) f.focus();
    };
    HZ.addEventListener('click', function (ev) { var b = ev.target.closest('[data-gyhr]'); if (b) { r = b.getAttribute('data-gyhr'); ciz(); } else if (ev.target === HZ) hizliKapat(); });
    HZ.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') hizliKapat(); });
    d.body.appendChild(HZ); ciz(); d.body.classList.add('gyKilit');
  }
  function hizliKapat() { if (HZ) { HZ.remove(); HZ = null; d.body.classList.remove('gyKilit'); } }

  // ---------- ana sayfa ve diğer şeritler ----------
  function serit(el) {
    var t = el.getAttribute('data-gy-rail'), q = el.getAttribute('data-k'), U = urunler().slice(), n = +el.getAttribute('data-n') || 10;
    if (q) U = U.filter(function (u) { return u.kat === q; });
    if (t === 'yeni') U = U.filter(function (u) { return u.yeni; }).sort(function (a, b) { return b.t - a.t || a.sira - b.sira; });
    else if (t === 'indirim') U = U.filter(function (u) { return u.eski; }).sort(function (a, b) { return indirim(b) - indirim(a); });
    else U.sort(function (a, b) { return a.sira - b.sira; });
    U = U.filter(function (u) { return u.stok; }).slice(0, n);
    if (!U.length) { var s = el.closest('section'); if (s) s.hidden = true; return; }
    el.innerHTML = U.map(function (u) { return kart(u); }).join('');
  }
  function kombinler() {
    var K = d.querySelector('[data-gy-kombin]'); if (!K) return;
    if (!(GY.kombin || []).some(function (k) { return k.slugs.some(bul); })) { K.hidden = true; return; }
    var sec = function (id) {
      var k = (GY.kombin || []).find(function (x) { return x.id === id; }) || (GY.kombin || [])[0]; if (!k) return;
      K.querySelectorAll('[data-gykb]').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-gykb') === k.id); });
      var U = k.slugs.map(bul).filter(Boolean), top = U.reduce(function (t, u) { return t + u.fiyat; }, 0);
      var lst = K.querySelector('.gyKb-l'), im = K.querySelector('.gyKb-f img'), m = K.querySelector('.gyKb-m');
      if (im && k.f) { im.src = k.f; im.alt = k.ad; }
      if (m) m.textContent = k.metin;
      if (lst) lst.innerHTML = U.map(function (u, i) { return '<li><a href="/' + e(u.s) + '"><span class="no">' + (i + 1) + '</span><img src="' + e(u.img) + '" alt="" loading="lazy"><span class="ad">' + e(u.ad) + '<small>' + e(u.alt) + '</small></span><b>' + tl(u.fiyat) + '</b></a></li>'; }).join('')
        + '<li class="top"><span>Kombinin toplamı</span><b>' + tl(top) + '</b></li>';
    };
    K.addEventListener('click', function (ev) { var b = ev.target.closest('[data-gykb]'); if (b) sec(b.getAttribute('data-gykb')); });
    sec((GY.kombin || [{}])[0].id);
  }

  // ---------- kategori sayfası ----------
  var BOY_SIRA = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'];
  var bedenSira = function (a, b) { var i = BOY_SIRA.indexOf(a), j = BOY_SIRA.indexOf(b); if (i >= 0 && j >= 0) return i - j; if (i >= 0) return -1; if (j >= 0) return 1; var x = parseFloat(a), y = parseFloat(b); if (!isNaN(x) && !isNaN(y)) return x - y; return String(a).localeCompare(String(b), 'tr'); };
  var bedenGrup = function (b) { return BOY_SIRA.indexOf(b) >= 0 ? 'Harf beden' : /yaş|ay$/i.test(b) ? 'Yaş' : /^\d{2}$/.test(b) ? (+b >= 35 && +b <= 46 ? 'Numara' : 'Numara') : 'Diğer'; };
  function kategori() {
    var main = $('gyKat'); if (!main) return;
    var q = new URLSearchParams(location.search), k = q.get('k') || '', alt = q.get('alt') || '', ara = (q.get('q') || '').trim(), sz = q.get('sezon') || '';
    var F = { beden: [], renk: [], kumas: [], kalip: [], boy: [], yaka: [], kol: [], min: '', max: '', ind: false };
    Object.keys(F).forEach(function (x) { var v = q.get(x); if (v == null) return; if (Array.isArray(F[x])) F[x] = v.split(',').filter(Boolean); else if (x === 'ind') F.ind = v === '1'; else F[x] = v; });
    var sira = q.get('sira') || 'onerilen', sut = +oku('gySut', 0) || 0, sayfa = 1, BOY = 24;
    var KT = KAT[k], bas = ara ? '“' + ara + '” için sonuçlar' : alt || (KT ? KT.ad : sz === 'yeni' ? 'Yeni sezon' : sz === 'indirim' ? 'İndirimdekiler' : 'Tüm ürünler');
    var taban = urunler().filter(function (u) {
      if (k && u.kat !== k) return false; if (alt && u.alt !== alt) return false;
      if (sz === 'yeni' && !u.yeni) return false; if (sz === 'indirim' && !u.eski) return false;
      if (ara) { var m = nr(u.ad + ' ' + u.alt + ' ' + ((KAT[u.kat] || {}).ad || '') + ' ' + u.rb.renk.join(' ') + ' ' + (u.oz.kumas || '')); if (!nr(ara).split(' ').every(function (w) { return m.indexOf(w) >= 0 || (w.length > 3 && m.indexOf(w.slice(0, -1)) >= 0); })) return false; }
      return true;
    });
    // başlık, sayfa yolu, alt kategoriler
    d.title = bas + ' | ' + (d.title.split(' | ').pop() || '');
    $('gyKH').textContent = bas;
    $('gyKCr').innerHTML = '<a href="/">Ana sayfa</a><span>/</span>' + (KT ? (alt ? '<a href="/kategori?k=' + e(k) + '">' + e(KT.ad) + '</a><span>/</span><span aria-current="page">' + e(alt) + '</span>' : '<span aria-current="page">' + e(KT.ad) + '</span>') : '<span aria-current="page">' + e(bas) + '</span>');
    var ac = $('gyKAc'); if (ac) ac.textContent = KT && !alt ? KT.kisa || '' : '';
    var ch = $('gyKAlt');
    if (ch) { var A = KT ? KT.alt.map(function (a) { return [a.ad, '/kategori?k=' + k + '&alt=' + encodeURIComponent(a.ad), a.ad === alt, urunler().filter(function (u) { return u.kat === k && u.alt === a.ad; }).length]; }).filter(function (x) { return x[3]; })
        : (GY.kat || []).map(function (x) { return [x.ad, '/kategori?k=' + x.k, false, 1]; });
      if (KT) A.unshift(['Tümü', '/kategori?k=' + k, !alt, 1]);
      ch.innerHTML = A.map(function (x) { return '<a href="' + e(x[1]) + '"' + (x[2] ? ' aria-current="page"' : '') + '>' + e(x[0]) + '</a>'; }).join(''); }
    // filtre seçenekleri (yalnız bu listede bulunan değerler)
    var deger = function (fn) { var S = {}; taban.forEach(function (u) { (fn(u) || []).forEach(function (v) { if (v) S[v] = (S[v] || 0) + 1; }); }); return S; };
    var G = [
      ['beden', 'Beden', deger(function (u) { return u.rb.beden.filter(function (b) { return !/^standart$/i.test(b) && u.rb.renk.some(function (r) { return stokta(u, r, b); }); }); })],
      ['renk', 'Renk', deger(function (u) { return u.rb.renk; })],
      ['kumas', 'Kumaş', deger(function (u) { var m = nr(u.oz.kumas || ''), o = []; [['pamuk', 'Pamuk'], ['keten', 'Keten'], ['viskon', 'Viskon'], ['yun', 'Yün'], ['polyester', 'Polyester'], ['denim', 'Denim'], ['deri', 'Deri'], ['saten', 'Saten'], ['triko', 'Triko'], ['akrilik', 'Akrilik']].forEach(function (x) { if (m.indexOf(x[0]) >= 0 && !(x[0] === 'deri' && /gorunumlu|suni/.test(m))) o.push(x[1]); }); return o; })],
      ['kalip', 'Kalıp', deger(function (u) { return [u.oz.kalip]; })],
      ['boy', 'Boy', deger(function (u) { return [u.oz.boy !== 'Normal' ? u.oz.boy : '']; })],
      ['yaka', 'Yaka', deger(function (u) { return [u.oz.yaka]; })],
      ['kol', 'Kol', deger(function (u) { return [u.oz.kol]; })]];
    var kumasVar = function (u, ad) { var m = nr(u.oz.kumas || ''); return m.indexOf(nr(ad)) >= 0 && !(ad === 'Deri' && /gorunumlu|suni/.test(m)); };
    var uyar = function (u, haric) {
      if (haric !== 'beden' && F.beden.length && !F.beden.some(function (b) { return u.rb.renk.some(function (r) { return (!F.renk.length || F.renk.indexOf(r) >= 0) && stokta(u, r, b); }); })) return false;
      if (haric !== 'renk' && F.renk.length && !F.renk.some(function (r) { return u.rb.renk.indexOf(r) >= 0; })) return false;
      if (haric !== 'kumas' && F.kumas.length && !F.kumas.some(function (x) { return kumasVar(u, x); })) return false;
      for (var i = 0, a = ['kalip', 'boy', 'yaka', 'kol']; i < a.length; i++) if (haric !== a[i] && F[a[i]].length && F[a[i]].indexOf(u.oz[a[i]]) < 0) return false;
      if (F.min && u.fiyat < +F.min) return false; if (F.max && u.fiyat > +F.max) return false; if (F.ind && !u.eski) return false;
      return true;
    };
    var etiket = function (g, v) { return g === 'renk' ? '<i class="gyRn" style="background:' + e(renkKod(v)) + '"></i>' + e(v) : e(v); };
    var grupHtml = function (g, ad, S, mobil) {
      var ks = Object.keys(S); if (!ks.length || (ks.length < 2 && !F[g].length)) return '';
      if (g === 'beden') ks.sort(bedenSira); else ks.sort(function (a, b) { return a.localeCompare(b, 'tr'); });
      var ic;
      if (g === 'beden') { var GR = {}; ks.forEach(function (b) { (GR[bedenGrup(b)] = GR[bedenGrup(b)] || []).push(b); });
        ic = Object.keys(GR).map(function (x) { return (Object.keys(GR).length > 1 ? '<p class="gyF-g">' + e(x) + '</p>' : '') + '<div class="gyF-bd">' + GR[x].map(function (b) { return '<label class="gyF-kb"><input type="checkbox" data-f="beden" value="' + e(b) + '"' + (F.beden.indexOf(b) >= 0 ? ' checked' : '') + '><span>' + e(b) + '</span></label>'; }).join('') + '</div>'; }).join(''); }
      else if (g === 'renk') ic = '<div class="gyF-rn">' + ks.map(function (r) { return '<label class="gyF-r"><input type="checkbox" data-f="renk" value="' + e(r) + '"' + (F.renk.indexOf(r) >= 0 ? ' checked' : '') + '><i style="background:' + e(renkKod(r)) + '"></i><span>' + e(r) + '</span></label>'; }).join('') + '</div>';
      else ic = '<div class="gyF-l">' + ks.map(function (v) { return '<label><input type="checkbox" data-f="' + g + '" value="' + e(v) + '"' + (F[g].indexOf(v) >= 0 ? ' checked' : '') + '><span>' + e(v) + '</span><small>' + S[v] + '</small></label>'; }).join('') + '</div>';
      return mobil ? '<details class="gyF-m"' + (F[g].length ? ' open' : '') + '><summary>' + e(ad) + (F[g].length ? ' <b>' + F[g].length + '</b>' : '') + '</summary><div>' + ic + '</div></details>'
        : '<div class="gyF-d" data-g="' + g + '"><button type="button" class="gyF-b" aria-expanded="false">' + e(ad) + (F[g].length ? ' <b>' + F[g].length + '</b>' : '') + sv('<path d="m6 9 6 6 6-6"/>') + '</button><div class="gyF-p" hidden>' + ic + '</div></div>';
    };
    var fiyatHtml = function (mobil) { var ic = '<div class="gyF-fy"><label>En az<input type="number" inputmode="numeric" min="0" data-f="min" value="' + e(F.min) + '" placeholder="₺"></label><label>En çok<input type="number" inputmode="numeric" min="0" data-f="max" value="' + e(F.max) + '" placeholder="₺"></label></div>';
      return mobil ? '<details class="gyF-m"' + (F.min || F.max ? ' open' : '') + '><summary>Fiyat</summary><div>' + ic + '</div></details>' : '<div class="gyF-d" data-g="fiyat"><button type="button" class="gyF-b" aria-expanded="false">Fiyat' + (F.min || F.max ? ' <b>1</b>' : '') + sv('<path d="m6 9 6 6 6-6"/>') + '</button><div class="gyF-p" hidden>' + ic + '</div></div>'; };
    var indHtml = '<label class="gyF-t"><input type="checkbox" data-f="ind"' + (F.ind ? ' checked' : '') + '><span>İndirimli</span></label>';
    var siraHtml = '<label class="gyF-s"><span>Sırala</span><select id="gySira">' + [['onerilen', 'Önerilen'], ['yeni', 'En yeniler'], ['artan', 'Fiyat: artan'], ['azalan', 'Fiyat: azalan'], ['indirim', 'İndirim oranı']].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === sira ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>';
    var sutHtml = function () { var mob = matchMedia('(max-width:760px)').matches, S = mob ? [1, 2] : [2, 3, 4], v = sut && S.indexOf(sut) >= 0 ? sut : mob ? 2 : 4;
      return '<div class="gyF-c" role="group" aria-label="Sütun sayısı">' + S.map(function (n) { return '<button type="button" data-sut="' + n + '" aria-pressed="' + (n === v) + '" aria-label="' + n + ' sütun">' + sv(IK['g' + n]) + '</button>'; }).join('') + '</div>'; };
    function filtreCiz() {
      var bar = $('gyFBar'); if (!bar) return;
      bar.innerHTML = '<div class="gyF-sol"><button type="button" class="gyF-ac" id="gyFAc">' + sv(IK.flt) + 'Filtrele' + (aktifSay() ? ' <b>' + aktifSay() + '</b>' : '') + '</button>' + G.map(function (x) { return grupHtml(x[0], x[1], x[2]); }).join('') + fiyatHtml() + indHtml + '</div><div class="gyF-sag">' + siraHtml + sutHtml() + '</div>';
      var ak = $('gyFAkt'), C = [];
      G.forEach(function (x) { F[x[0]].forEach(function (v) { C.push([x[0], v, (x[0] === 'renk' ? '' : '') + v]); }); });
      if (F.min || F.max) C.push(['fiyat', '', (F.min ? tl(F.min) : '') + ' – ' + (F.max ? tl(F.max) : '')]); if (F.ind) C.push(['ind', '', 'İndirimli']);
      ak.innerHTML = C.length ? C.map(function (c) { return '<button type="button" data-kald="' + e(c[0]) + '" data-v="' + e(c[1]) + '">' + (c[0] === 'renk' ? '<i class="gyRn" style="background:' + e(renkKod(c[1])) + '"></i>' : '') + e(c[2]) + sv(IK.x) + '</button>'; }).join('') + '<button type="button" class="tm" data-kald="*">Tümünü temizle</button>' : '';
    }
    var aktifSay = function () { return G.reduce(function (t, x) { return t + F[x[0]].length; }, 0) + (F.min || F.max ? 1 : 0) + (F.ind ? 1 : 0); };
    function liste() {
      var U = taban.filter(function (u) { return uyar(u); });
      U.sort(sira === 'artan' ? function (a, b) { return a.fiyat - b.fiyat; } : sira === 'azalan' ? function (a, b) { return b.fiyat - a.fiyat; } : sira === 'yeni' ? function (a, b) { return b.t - a.t; } : sira === 'indirim' ? function (a, b) { return indirim(b) - indirim(a); } : function (a, b) { return (b.stok - a.stok) || (b.yeni - a.yeni) || a.sira - b.sira; });
      return U;
    }
    function ciz(ek) {
      var U = liste(), g = $('gyGrid'), n = Math.min(U.length, sayfa * BOY);
      $('gyKSay').textContent = U.length + ' ürün';
      var mob = matchMedia('(max-width:760px)').matches, v = sut && (mob ? [1, 2] : [2, 3, 4]).indexOf(sut) >= 0 ? sut : mob ? 2 : 4; g.setAttribute('data-sut', v);
      if (!U.length) g.innerHTML = '<div class="gyBos"><b>Bu seçime uyan ürün yok.</b><p>Filtrelerden birini kaldırmayı deneyin.</p><button type="button" class="gyBtn2" data-kald="*">Filtreleri temizle</button></div>';
      else if (ek) g.insertAdjacentHTML('beforeend', U.slice((sayfa - 1) * BOY, n).map(function (u) { return kart(u); }).join(''));
      else g.innerHTML = U.slice(0, n).map(function (u) { return kart(u); }).join('');
      if (F.renk.length === 1) g.querySelectorAll('.gyK').forEach(function (k) { var u = bul(k.getAttribute('data-gys')); if (u && u.rb.renk.indexOf(F.renk[0]) >= 0) kartRenk(k, F.renk[0]); });
      var dm = $('gyDaha'); dm.hidden = n >= U.length; dm.textContent = 'Daha fazla göster (' + (U.length - n) + ')';
      var mb = $('gyFMSay'); if (mb) mb.textContent = U.length + ' ürünü gör';
      urlYaz();
    }
    function urlYaz() { var p = new URLSearchParams(); if (k) p.set('k', k); if (alt) p.set('alt', alt); if (ara) p.set('q', ara); if (sz) p.set('sezon', sz);
      ['beden', 'renk', 'kumas', 'kalip', 'boy', 'yaka', 'kol'].forEach(function (x) { if (F[x].length) p.set(x, F[x].join(',')); }); if (F.min) p.set('min', F.min); if (F.max) p.set('max', F.max); if (F.ind) p.set('ind', '1'); if (sira !== 'onerilen') p.set('sira', sira);
      try { history.replaceState(null, '', location.href.split(/[?#]/)[0] + (p.toString() ? '?' + p.toString() : '')); } catch (er) {} }
    function hepsi() { sayfa = 1; filtreCiz(); ciz(); mobilCiz(); }
    function degis(t) {
      var f = t.getAttribute('data-f'); if (!f) return;
      if (f === 'min' || f === 'max') F[f] = t.value.replace(/\D/g, ''); else if (f === 'ind') F.ind = t.checked;
      else { var i = F[f].indexOf(t.value); if (t.checked && i < 0) F[f].push(t.value); if (!t.checked && i >= 0) F[f].splice(i, 1); }
      var acik = d.querySelector('.gyF-d[data-open]'), g = acik && acik.getAttribute('data-g'); hepsi();
      if (g) { var y = d.querySelector('.gyF-d[data-g="' + g + '"]'); if (y) panel(y, true); }
    }
    function panel(dd, ac) { d.querySelectorAll('.gyF-d[data-open]').forEach(function (x) { if (x !== dd) { x.removeAttribute('data-open'); x.querySelector('.gyF-p').hidden = true; x.querySelector('.gyF-b').setAttribute('aria-expanded', 'false'); } });
      if (!dd) return; if (ac) dd.setAttribute('data-open', ''); else dd.removeAttribute('data-open'); dd.querySelector('.gyF-p').hidden = !ac; dd.querySelector('.gyF-b').setAttribute('aria-expanded', String(!!ac)); }
    main.addEventListener('change', function (ev) { var t = ev.target; if (t.id === 'gySira') { sira = t.value; sayfa = 1; ciz(); return; } if (t.closest('#gyFM')) return; degis(t); });
    main.addEventListener('click', function (ev) {
      var t = ev.target, b;
      if ((b = t.closest('.gyF-b'))) { var dd = b.parentNode; panel(dd, !dd.hasAttribute('data-open')); return; }
      if ((b = t.closest('[data-sut]'))) { sut = +b.getAttribute('data-sut'); yaz('gySut', sut); filtreCiz(); ciz(); return; }
      if ((b = t.closest('[data-kald]'))) { var g = b.getAttribute('data-kald'), v = b.getAttribute('data-v');
        if (g === '*') { ['beden', 'renk', 'kumas', 'kalip', 'boy', 'yaka', 'kol'].forEach(function (x) { F[x] = []; }); F.min = F.max = ''; F.ind = false; }
        else if (g === 'fiyat') F.min = F.max = ''; else if (g === 'ind') F.ind = false; else F[g] = F[g].filter(function (x) { return x !== v; });
        hepsi(); return; }
      if (t.closest('#gyDaha')) { sayfa++; ciz(true); return; }
      if (t.closest('#gyFAc')) { mobilAc(); return; }
    });
    d.addEventListener('click', function (ev) { if (!ev.target.closest('.gyF-d')) panel(null); });
    d.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') panel(null); });
    // telefon: tam ekran filtre penceresi
    var MF = null;
    function mobilCiz() { if (!MF) return; MF.querySelector('.gyFM-i').innerHTML = G.map(function (x) { return grupHtml(x[0], x[1], x[2], true); }).join('') + fiyatHtml(true) + '<div class="gyF-m gyF-mt">' + indHtml + '</div>'; }
    function mobilAc() {
      if (!MF) { MF = d.createElement('div'); MF.id = 'gyFM'; MF.className = 'gyFM'; MF.setAttribute('role', 'dialog'); MF.setAttribute('aria-modal', 'true'); MF.setAttribute('aria-label', 'Filtrele');
        MF.innerHTML = '<div class="gyFM-h"><b>Filtrele</b><button type="button" class="gyX" data-fmk aria-label="Kapat">' + sv(IK.x) + '</button></div><div class="gyFM-i"></div><div class="gyFM-a"><button type="button" class="gyBtn2" data-kald="*">Temizle</button><button type="button" class="gyBtn" data-fmk id="gyFMSay"></button></div>';
        main.appendChild(MF);
        MF.addEventListener('change', function (ev) { var o = [].map.call(MF.querySelectorAll('details[open] summary'), function (s) { return s.textContent.replace(/\s*\d+$/, ''); }); degis(ev.target); MF.querySelectorAll('details').forEach(function (x) { if (o.indexOf(x.querySelector('summary').textContent.replace(/\s*\d+$/, '')) >= 0) x.open = true; }); });
        MF.addEventListener('click', function (ev) { if (ev.target.closest('[data-fmk]')) { MF.classList.remove('on'); d.body.classList.remove('gyKilit'); } }); }
      mobilCiz(); ciz(); MF.classList.add('on'); d.body.classList.add('gyKilit'); var x = MF.querySelector('.gyX'); if (x) x.focus();
    }
    addEventListener('resize', function () { clearTimeout(main._r); main._r = setTimeout(function () { filtreCiz(); ciz(); }, 200); });
    filtreCiz(); ciz();
  }

  // ---------- ürün sayfası ----------
  var BEDEN_K = 'gyBeden';
  function modaVeri(s) { // Moda ve Beden uygulaması: beden tablosu, model/kumaş bilgisi (demoda örnek tablo)
    if (W.GY_MODA && W.GY_MODA[s]) return Promise.resolve(W.GY_MODA[s]);
    return fetch('/api/moda/urun?u=' + encodeURIComponent(s), { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
  }
  function urunSayfa() {
    var host = $('gyUrunYer'), u0 = $('gyU');
    var s = u0 ? u0.getAttribute('data-slug') : (new URLSearchParams(location.search).get('u') || yol().slice(1)).split('|')[0];
    var u = bul(s); if (!u0 && !host) return;
    if (!u) { if (!u0 && host) host.innerHTML = '<div class="gyBos"><b>Ürün bulunamadı.</b><p>Ürün kaldırılmış ya da adresi değişmiş olabilir.</p><a class="gyBtn2" href="/kategori">Ürünlere göz atın</a></div>'; return; }
    if (!u0) { // sunucu doldurmadıysa aynı işaretleme tarayıcıda
      var c = (W.CANLI || {})[s] || {}, A = (typeof ACK_C !== 'undefined' && ACK_C[s]) || '';
      host.innerHTML = gyUrunHtml({ slug: s, ad: u.ad, kat: u.kat, katAd: (KAT[u.kat] || {}).ad || '', alt: u.alt, fiyat: u.fiyat, eski: u.eski, img: u.img, galeri: c.galeri || [u.img].concat(u.img2 ? [u.img2] : []), v: u.v, renkler: u.oz.r, oz: u.oz, kisa: u.oz.kisa || '', aciklama: A, stok: u.stok ? 1 : 0 }, { bakim: GY.bakim, iade: IADE, esik: GY_ESIK });
      u0 = $('gyU'); d.title = u.ad + ' | ' + (d.title.split(' | ').pop() || '');
    }
    var rk = (u0.querySelector('.gyRk-b.on') || {}).getAttribute ? u0.querySelector('.gyRk-b.on').getAttribute('data-renk') : ilkRenk(u), bd = '', MD = null;
    if (tekBeden(u)) bd = u.rb.beden[0];
    var gal = $('gyGal'), uy = $('gyUy');
    var mesaj = function (m, h) { if (!uy) return; uy.innerHTML = m; uy.classList.toggle('h', !!h); };
    function renkSec(r) {
      rk = r; var a = $('gyRkAd'); if (a) a.textContent = r;
      u0.querySelectorAll('.gyRk-b').forEach(function (b) { var on = b.getAttribute('data-renk') === r; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
      u0.querySelectorAll('.gyBd-b').forEach(function (b) { var ok = stokta(u, r, b.getAttribute('data-beden')); b.classList.toggle('yok', !ok); b.setAttribute('aria-label', b.getAttribute('data-beden') + (ok ? '' : ' – tükendi')); });
      var g = u.rb.gorsel[r], im = gal && gal.querySelector('img'); if (g && im && im.getAttribute('src') !== g) { im.src = g; }
      if (bd) bedenSec(bd, true);
    }
    function bedenSec(b, sessiz) {
      bd = b; var a = $('gyBdAd'); if (a) a.textContent = b;
      u0.querySelectorAll('.gyBd-b').forEach(function (x) { var on = x.getAttribute('data-beden') === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
      if (!stokta(u, rk, b)) mesaj('<b>' + e(rk) + ' / ' + e(b) + '</b> şu an tükendi. <button type="button" class="gyLk" data-gy-haber>Gelince haber ver</button>', true);
      else if (!sessiz || (uy && uy.classList.contains('h'))) mesaj('');
      var ek = $('gyEkle'); if (ek) ek.textContent = stokta(u, rk, b) ? 'Sepete ekle' : 'Bu beden tükendi';
    }
    function ekle(git) {
      if (!bd) { mesaj('Lütfen bir beden seçin.', true); var g = u0.querySelector('.gyBd'); if (g) { g.classList.remove('salla'); void g.offsetWidth; g.classList.add('salla'); g.scrollIntoView({ block: 'center', behavior: 'smooth' }); } return; }
      if (!stokta(u, rk, bd)) { mesaj('<b>' + e(rk) + ' / ' + e(bd) + '</b> tükendi; başka bir beden ya da renk seçin.', true); return; }
      sepete(anahtar(u, rk, bd), 1, git);
    }
    u0.addEventListener('click', function (ev) {
      var t = ev.target, b;
      if ((b = t.closest('.gyRk-b'))) return renkSec(b.getAttribute('data-renk'));
      if ((b = t.closest('.gyBd-b'))) return bedenSec(b.getAttribute('data-beden'));
      if (t.closest('#gyEkle')) return ekle(false);
      if (t.closest('#gyHemen')) return ekle(true);
      if (t.closest('[data-gy-tablo]')) return tabloAc(false);
      if (t.closest('[data-gy-bul]')) return tabloAc(true);
      if (t.closest('[data-gy-haber]')) return haberForm();
      if ((b = t.closest('[data-gy-onerisec]'))) { bedenSec(b.getAttribute('data-gy-onerisec')); return; }
    });
    var wa = $('gyWa'); if (wa) wa.addEventListener('click', function () { var m = 'Merhaba, bu ürünle ilgili bilgi almak istiyorum: ' + u.ad + (bd ? ' (' + rk + ' / ' + bd + ')' : rk ? ' (' + rk + ')' : '') + ' ' + location.href; wa.href = 'https://wa.me/' + (DEMO ? '' : GY_WA) + '?text=' + encodeURIComponent(m); });
    // galeri: telefonda kaydırma noktaları
    var nk = u0.querySelector('.gyG-n'); if (gal && nk) gal.addEventListener('scroll', function () { var i = Math.round(gal.scrollLeft / Math.max(1, gal.clientWidth)); [].forEach.call(nk.children, function (x, j) { x.classList.toggle('on', j === i); }); }, { passive: true });
    // bakım simgeleri (Moda ve Beden uygulamasının simgeleri)
    if (W.gyBakimIkon) u0.querySelectorAll('.gyBk li[data-bk]').forEach(function (li) { li.insertAdjacentHTML('afterbegin', W.gyBakimIkon(li.getAttribute('data-bk'))); });
    // stok bildirimi
    function haberForm() {
      mesaj('<form class="gyHb" novalidate><label for="gyHbE">' + e(rk) + ' / ' + e(bd) + ' gelince e-posta ile haber verelim</label><div><input id="gyHbE" type="email" autocomplete="email" placeholder="E-posta adresiniz" required><button class="gyBtn">Haber ver</button></div><small id="gyHbS" role="status"></small></form>', true);
      var f = uy.querySelector('form'); f.addEventListener('submit', function (ev) { ev.preventDefault(); var v = $('gyHbE').value.trim(), S = $('gyHbS'); if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)) { S.textContent = 'Geçerli bir e-posta adresi yazın.'; return; }
        fetch('/api/stok-bildirim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urun: anahtar(u, rk, bd), eposta: v, onay: true }) }).then(function (r) { return r.json().then(function (j) { return [r.ok, j]; }); })
          .then(function (x) { S.textContent = x[0] ? 'Kaydedildi. Bu beden stoğa girince e-posta göndereceğiz.' : (x[1].hata || 'Kaydedilemedi.'); }).catch(function () { S.textContent = 'Bağlantı sorunu; tekrar deneyin.'; }); });
      $('gyHbE').focus();
    }
    // beden tablosu ve "Bedenimi bul" (Moda ve Beden uygulamasının bedenOner işlevi)
    var tabloP = modaVeri(s).then(function (m) { MD = m && m.tablo ? m : null; try { bilgiEkle(m); } catch (er) {} profilOner(); return MD; });
    function bilgiEkle(m) { // Moda ve Beden uygulamasının ürün bilgisi (kumaş, bakım, kalıp, model ölçüsü): şablonda yoksa eklenir
      var b = m && m.bilgi; if (!b || u0.querySelector('.gyBk')) return; var son = u0.querySelectorAll('.gyA'), yer = son[son.length - 1]; if (!yer) return;
      var bk = (b.bakim || []).map(function (x) { return '<li data-bk="' + e(x[0]) + '">' + (W.gyBakimIkon ? W.gyBakimIkon(x[0]) : '') + e(x[1]) + '</li>'; }).join('');
      if (b.kumas || bk) yer.insertAdjacentHTML('beforebegin', '<details class="gyA"><summary>Kumaş ve bakım</summary><div class="gyA-i">' + (b.kumas ? '<p><b>İçerik:</b> ' + e(b.kumas) + '</p>' : '') + (bk ? '<ul class="gyBk">' + bk + '</ul>' : '') + '</div></details>');
      if ((b.kalip || b.model) && !u0.querySelector('.gyKl')) { var ek = $('gyEkle'); if (ek) ek.insertAdjacentHTML('beforebegin', '<p class="gyKl">' + (b.kalip ? '<b>Kalıp: ' + e(b.kalip) + '</b>' + (b.kalip_not ? ' — ' + e(b.kalip_not) : '') : '') + (b.model ? (b.kalip ? '<br>' : '') + '<span>' + e(b.model) + '</span>' : '') + '</p>'); }
    }
    function profilOner() { var p = oku(BEDEN_K, null), o = $('gyOner'); if (!o || !MD || !p || !(p.boy > 0) || !(p.kilo > 0) || typeof bedenOner !== 'function') return;
      var r = bedenOner(MD.tablo.satirlar, p.boy, p.kilo, p.tercih); if (!r || u.rb.beden.indexOf(r.beden) < 0) return;
      o.hidden = false; o.innerHTML = 'Beden profilinize göre: <button type="button" class="gyLk" data-gy-onerisec="' + e(r.beden) + '">' + e(r.beden) + '</button>'; }
    var DL = null;
    function tabloAc(bulOdak) {
      tabloP.then(function () {
        if (DL) DL.remove(); DL = d.createElement('div'); DL.className = 'gyDlg'; DL.setAttribute('role', 'dialog'); DL.setAttribute('aria-modal', 'true'); DL.setAttribute('aria-labelledby', 'gyDlgB');
        var T = MD && MD.tablo, p = oku(BEDEN_K, {}) || {};
        var tablo = T ? '<div class="gyTb"><table><thead><tr><th scope="col">Beden</th>' + T.sutunlar.map(function (x) { return '<th scope="col">' + e(x) + '</th>'; }).join('') + '</tr></thead><tbody>' + T.satirlar.map(function (r) { return '<tr data-b="' + e(r.beden) + '"><th scope="row">' + e(r.beden) + '</th>' + (r.degerler || []).map(function (x) { return '<td>' + e(x) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' + (T.not ? '<p class="gyNot">' + e(T.not) + '</p>' : '')
          : '<p class="gyNot">Bu ürün için beden tablosu eklenmemiş. Bedeninizden emin değilseniz WhatsApp ya da iletişim formundan bize yazın.</p>';
        var bulF = T && T.satirlar.some(function (r) { return r.boy || r.kilo; }) && typeof bedenOner === 'function' ? '<form class="gyBul" id="gyBulF" novalidate><h3>Bedenimi bul</h3><p>Boy ve kilonuzu yazın; tablodaki aralıklara göre beden önerelim.</p><div class="gyBul-g"><label>Boy (cm)<input id="gyBoy" type="number" inputmode="numeric" min="50" max="230" value="' + e(p.boy || '') + '" required></label><label>Kilo (kg)<input id="gyKilo" type="number" inputmode="numeric" min="3" max="250" value="' + e(p.kilo || '') + '" required></label>'
          + '<label>Tercih<select id="gyTerc"><option value="">Normal</option><option value="dar"' + (p.tercih === 'dar' ? ' selected' : '') + '>Dar</option><option value="rahat"' + (p.tercih === 'rahat' ? ' selected' : '') + '>Rahat</option></select></label></div><label class="gyCk"><input type="checkbox" id="gyHat" checked> Ölçülerimi bu cihazda beden profilime kaydet</label><button class="gyBtn">Beden öner</button><div id="gyBulS" class="gyBul-s" role="status" aria-live="polite"></div></form>' : '';
        DL.innerHTML = '<div class="gyDlg-p"><div class="gyDlg-h"><h2 id="gyDlgB">' + e(T ? T.ad || 'Beden tablosu' : 'Beden tablosu') + '</h2><button type="button" class="gyX" data-dk aria-label="Kapat">' + sv(IK.x) + '</button></div>'
          + (u.oz.kalip ? '<p class="gyNot"><b>' + e(u.oz.kalip) + ' kalıp.</b> ' + (u.oz.model ? e(u.oz.model) + '.' : '') + '</p>' : '') + tablo + bulF + '<p class="gyNot k">Nasıl ölçülür: göğsü en geniş yerinden, beli en ince yerinden, baseni kalçanın en geniş yerinden mezura yere paralel olacak biçimde ölçün.</p></div>';
        d.body.appendChild(DL); d.body.classList.add('gyKilit');
        var son = d.activeElement, kapat = function () { DL.remove(); DL = null; d.body.classList.remove('gyKilit'); if (son && son.focus) son.focus(); };
        DL.addEventListener('click', function (ev) { if (ev.target === DL || ev.target.closest('[data-dk]')) kapat(); var b = ev.target.closest('[data-gy-onerisec]'); if (b) { bedenSec(b.getAttribute('data-gy-onerisec')); kapat(); } });
        DL.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') kapat(); if (ev.key === 'Tab') { var F = DL.querySelectorAll('button,input,select,a[href]'), a = F[0], z = F[F.length - 1]; if (ev.shiftKey && d.activeElement === a) { ev.preventDefault(); z.focus(); } else if (!ev.shiftKey && d.activeElement === z) { ev.preventDefault(); a.focus(); } } });
        var f = $('gyBulF');
        if (f) f.addEventListener('submit', function (ev) { ev.preventDefault(); var by = +$('gyBoy').value, kl = +$('gyKilo').value, tc = $('gyTerc').value, S = $('gyBulS');
          if (!(by >= 50 && by <= 230) || !(kl >= 3 && kl <= 250)) { S.innerHTML = '<span class="h">Boyu santimetre, kiloyu kilogram olarak yazın.</span>'; return; }
          if ($('gyHat').checked) { var P = oku(BEDEN_K, {}) || {}; P.boy = by; P.kilo = kl; P.tercih = tc; yaz(BEDEN_K, P); }
          var r = bedenOner(T.satirlar, by, kl, tc);
          DL.querySelectorAll('tr[data-b]').forEach(function (x) { x.classList.toggle('on', !!r && x.getAttribute('data-b') === r.beden); });
          if (!r) { S.innerHTML = '<span class="h">Bu ölçülere uygun bir öneri bulamadık.</span>'; return; }
          var var1 = u.rb.beden.indexOf(r.beden) >= 0, ok = var1 && stokta(u, rk, r.beden);
          S.innerHTML = '<p>Önerimiz: <b class="gyBul-b">' + e(r.beden) + '</b>' + (r.tam ? '' : ' <small>(ölçüleriniz tablodaki aralıkların dışında; en yakın beden)</small>') + '</p>' + (var1 ? ok ? '<button type="button" class="gyBtn" data-gy-onerisec="' + e(r.beden) + '">' + e(r.beden) + ' bedeni seç</button>' : '<p class="h">' + e(rk) + ' renkte ' + e(r.beden) + ' beden şu an tükendi.</p>' : '');
          profilOner(); });
        var od = bulOdak && f ? $('gyBoy') : DL.querySelector('.gyX'); if (od) od.focus();
      });
    }
    // telefonda sabit satın alma çubuğu
    var ek = $('gyEkle'), sb = d.createElement('div'); sb.className = 'gySb'; sb.innerHTML = '<div><b>' + tl(u.fiyat) + '</b><small>' + e(u.ad) + '</small></div><button type="button" class="gyBtn">Sepete ekle</button>'; d.body.appendChild(sb);
    sb.querySelector('button').addEventListener('click', function () { ekle(false); });
    if (ek && 'IntersectionObserver' in W) new IntersectionObserver(function (x) { var on = !x[0].isIntersecting && x[0].boundingClientRect.top < 0; sb.classList.toggle('on', on); d.body.classList.toggle('gySbAcik', on); }).observe(ek);
    // kombini tamamla ve benzer ürünler
    var kb = (GY.kombin || []).find(function (k) { return k.slugs.indexOf(s) >= 0; }), K = kb ? kb.slugs.filter(function (x) { return x !== s; }).map(bul).filter(Boolean) : [];
    if (!K.length) { var tam = { 'Elbise': ['Ceket ve Mont', 'Ayakkabı', 'Çanta'], 'Pantolon ve Jean': ['Bluz ve Gömlek', 'Gömlek', 'Tişört', 'Triko', 'Ayakkabı'], 'Tişört': ['Pantolon ve Jean', 'Ceket ve Mont'], 'Tişört ve Polo': ['Pantolon ve Jean', 'Ceket ve Mont'], 'Gömlek': ['Pantolon ve Jean', 'Triko ve Sweatshirt'], 'Bluz ve Gömlek': ['Pantolon ve Jean', 'Etek'] }[u.alt] || ['Ceket ve Mont', 'Pantolon ve Jean', 'Ayakkabı'];
      tam.forEach(function (a) { var x = urunler().find(function (y) { return y.kat === u.kat && y.alt === a && y.s !== s && y.stok; }); if (x) K.push(x); }); }
    var kh = $('gyKombin'); if (kh) { if (K.length) { var kr = kh.querySelector('.gyRail'); kr.innerHTML = K.slice(0, 5).map(function (x) { return kart(x); }).join(''); kr.style.setProperty('--n', Math.min(K.length, 4)); if (kb) kh.querySelector('.gyBs p').textContent = kb.metin; } else kh.hidden = true; }
    var bn = urunler().filter(function (x) { return x.s !== s && x.kat === u.kat && (x.alt === u.alt) && x.stok; }).concat(urunler().filter(function (x) { return x.s !== s && x.kat === u.kat && x.alt !== u.alt && x.stok; })).slice(0, 10);
    var bh = $('gyBenzer'); if (bh) { if (bn.length) bh.querySelector('.gyRail').innerHTML = bn.map(function (x) { return kart(x); }).join(''); else bh.hidden = true; }
    // son bakılanlar (tarayıcıda)
    var sbk = oku('gySon', []).filter(function (x) { return x !== s; }); sbk.unshift(s); yaz('gySon', sbk.slice(0, 12));
    if (rk) renkSec(rk);
  }

  // ---------- sepet: satırda renk ve beden değişikliği ----------
  function sepetSayfa() {
    if (typeof satirB !== 'function' || !$('cartArea')) return;
    var esk = satirB;
    W.satirB = satirB = function (s, n) {
      var h = esk(s, n), p = String(s).split('|'), u = bul(p[0]), rb = p[1] && gyRB(p[1]);
      if (!u || !rb) return h;
      var sel = function (ad, L, v, fn) { return '<label class="gySt-s"><span>' + ad + '</span><select data-gyst="' + e(s) + '" data-t="' + ad + '">' + L.map(function (x) { var ok = fn(x); return '<option value="' + e(x) + '"' + (x === v ? ' selected' : '') + (ok ? '' : ' disabled') + '>' + e(x) + (ok ? '' : ' (tükendi)') + '</option>'; }).join('') + '</select></label>'; };
      var ek = '<div class="gySt">' + (u.rb.renk.length > 1 ? sel('Renk', u.rb.renk, rb[0], function (r) { return stokta(u, r, rb[1]) || u.rb.beden.some(function (b) { return stokta(u, r, b); }); }) : '<span class="gySt-t">Renk: <b>' + e(rb[0]) + '</b></span>')
        + (tekBeden(u) ? '' : sel('Beden', u.rb.beden, rb[1], function (b) { return stokta(u, rb[0], b); })) + '</div>';
      return h.replace('<div class="acts2">', ek + '<div class="acts2">').replace(/(<a class="nm"[^>]*>)[^<]*(<\/a>)/, '$1' + e(u.ad) + '$2');
    };
    d.addEventListener('change', function (ev) {
      var t = ev.target; if (!t.matches || !t.matches('[data-gyst]')) return;
      var k = t.getAttribute('data-gyst'), p = k.split('|'), u = bul(p[0]), rb = gyRB(p[1]); if (!u || !rb) return;
      var r = t.getAttribute('data-t') === 'Renk' ? t.value : rb[0], b = t.getAttribute('data-t') === 'Beden' ? t.value : rb[1];
      if (!stokta(u, r, b)) { b = u.rb.beden.filter(function (x) { return stokta(u, r, x); })[0]; if (!b) return; }
      var yeni = anahtar(u, r, b); if (yeni === k) return;
      var i = SEPET.findIndex(function (x) { return x[0] === k; }), j = SEPET.findIndex(function (x) { return x[0] === yeni; }); if (i < 0) return;
      if (j >= 0) { SEPET[j][1] += SEPET[i][1]; SEPET.splice(i, 1); } else SEPET[i][0] = yeni;
      kaydet(); ciz();
    });
    var b = d.querySelector('.gySepNot'); if (!b) { var m = d.querySelector('main'); if (m) m.insertAdjacentHTML('beforeend', '<p class="gySepNot">Beden uymazsa teslimattan sonra ' + IADE + ' gün içinde Hesabım › İade ve değişim bölümünden ücretsiz değişim talep edebilirsiniz.</p>'); }
    try { ciz(); } catch (er) {}
  }

  // ---------- hesabım ----------
  var DUR = { yeni: ['Alındı', ''], odeme_bekleniyor: ['Ödeme bekleniyor', 'u'], hazirlaniyor: ['Hazırlanıyor', ''], kargoda: ['Kargoda', 'k'], teslim_edildi: ['Teslim edildi', 'ok'], iptal: ['İptal edildi', 'x'], iade: ['İade edildi', 'x'] };
  function hesabim() {
    var H = $('gyHes'); if (!H) return;
    var U = null, SIP = [], DG = null;
    var api = function (y, m, b) {
      if (DEMO && W.GY_HESAP_DEMO) { var D = W.GY_HESAP_DEMO; if (!m || m === 'GET') return Promise.resolve(y === 'ben' ? { data: D.ben } : y === 'siparisler' ? { data: D.siparisler } : { data: [] }); }
      return fetch('/api/uye/' + y, { method: m || 'GET', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 401) { location.href = '/giris?don=/hesabim'; throw new Error('oturum'); } if (!r.ok) throw new Error(j.hata || 'Bir sorun oluştu.'); return j; }); });
    };
    var bolum = function () { var h = (location.hash || '#siparisler').slice(1); if (!$('gyH-' + h)) h = 'siparisler';
      H.querySelectorAll('.gyH-sek a').forEach(function (a) { var on = a.getAttribute('href') === '#' + h; a.setAttribute('aria-current', on ? 'page' : 'false'); });
      H.querySelectorAll('.gyH-b').forEach(function (x) { x.hidden = x.id !== 'gyH-' + h; }); };
    addEventListener('hashchange', bolum); bolum();
    if (location.hash === '#favori') { location.hash = '#favoriler'; }
    var tarih = function (t) { try { return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (er) { return ''; } };
    function ust() { var p = String(U.ad || '').trim().split(/\s+/); $('gyHAd').textContent = 'Merhaba, ' + (p[0] || ''); $('gyHAlt').textContent = U.eposta || ''; }
    function siparisler() {
      var el = $('gyHSip'); if (!SIP.length) { el.innerHTML = '<div class="gyBos"><b>Henüz siparişiniz yok.</b><p>Yeni sezon ürünlerine göz atın.</p><a class="gyBtn2" href="/kategori?sezon=yeni">Yeni sezon</a></div>'; return; }
      el.innerHTML = SIP.map(function (o) { var du = DUR[o.durum] || [o.durum, ''];
        return '<article class="gyO"><div class="gyO-u"><div><b>#' + e(o.no) + '</b><span>' + e(tarih(o.tarih || o.t)) + '</span></div><em class="gyO-d ' + du[1] + '">' + e(du[0]) + '</em><strong>' + tl(o.toplam) + '</strong></div>'
          + '<ul>' + (o.kalemler || []).map(function (x) { var p = String(x.slug || '').split('|'), uu = bul(p[0]), rb = gyRB(p[1]); return '<li><img src="' + e((uu && (uu.rb.gorsel[rb ? rb[0] : ''] || uu.img)) || '/tohumexpress-foto/gy-yer.webp') + '" alt=""><div><a href="/' + e(p[0]) + '">' + e(uu ? uu.ad : x.ad) + '</a><small>' + (rb ? 'Renk: ' + e(rb[0]) + ' · Beden: ' + e(rb[1]) + ' · ' : '') + x.adet + ' adet</small></div><b>' + tl(x.fiyat * x.adet) + '</b></li>'; }).join('') + '</ul>'
          + '<div class="gyO-a">' + (o.kargo_takip ? '<a class="gyLk" href="' + e(o.kargo_takip) + '" target="_blank" rel="noopener">Kargo takibi</a>' : '') + (o.durum === 'teslim_edildi' ? '<a class="gyBtn2" href="#iade" data-iade-no="' + e(o.no) + '">İade ya da değişim talep et</a>' : '') + '</div></article>'; }).join('');
    }
    function favoriler() { var F = oku('teFavori', []).map(bul).filter(Boolean), el = $('gyHFav');
      el.innerHTML = F.length ? '<div class="gyGrid" data-sut="4">' + F.map(function (u) { return kart(u); }).join('') + '</div>' : '<div class="gyBos"><b>Favori listeniz boş.</b><p>Beğendiğiniz ürünlerde kalp simgesine dokunarak listenize ekleyin.</p><a class="gyBtn2" href="/kategori">Ürünlere göz atın</a></div>';
      var n = $('gyHFavN'); if (n) n.textContent = F.length ? F.length : ''; }
    d.addEventListener('favori', function () { setTimeout(favoriler, 0); });
    // iade ve değişim
    function iade() {
      var el = $('gyHIade'), dg = DG && DG.aktif ? DG : null, tes = SIP.filter(function (o) { return o.durum === 'teslim_edildi'; });
      var dgH = dg ? '<section class="gyBx"><h3>Beden değişimi</h3><p class="gyNot">Teslimattan sonra ' + (dg.gun || IADE) + ' gün içinde, aynı ürünün başka bedeniyle değişim talep edebilirsiniz. Talebiniz onaylanınca ürünü kargoya verirsiniz; yeni beden size gönderilir.</p>'
        + ((dg.uygun || []).length ? dg.uygun.map(function (x, i) { var sec = (x.secenekler || []).map(function (s) { return '<option value="' + e(s.ad) + '"' + (s.stokta ? '' : ' disabled') + '>' + e(s.beden) + (s.stokta ? '' : ' (tükendi)') + '</option>'; }).join('');
            return '<form class="gyDg" data-dg="' + i + '"><div><b>' + e(x.urun) + '</b><small>Sipariş #' + e(x.no) + ' · ' + e(x.renk) + ' / ' + e(x.beden) + ' · Son gün: ' + e(tarih(x.son)) + '</small></div>' + (x.talep ? '<p class="gyO-d k">Talep: ' + e(x.talep.durum_ad || x.talep.durum) + '</p>' : '<label>Yeni beden<select required><option value="">Seçin</option>' + sec + '</select></label><label>Not <small>(isteğe bağlı)</small><input maxlength="300" placeholder="Ör. bir beden büyük"></label><button class="gyBtn">Değişim iste</button><p class="gyDg-s" role="status"></p>') + '</form>'; }).join('')
          : '<p class="gyNot">Şu an değişime uygun ürününüz yok. Değişim, teslim edilmiş ve süresi dolmamış siparişlerde açılır.</p>')
        + ((dg.talepler || []).length ? '<h4>Talepleriniz</h4><ul class="gyTl">' + dg.talepler.map(function (t) { return '<li><b>' + e(t.urun) + '</b> <span>' + e(String(t.eski || '').split('|')[1] || '') + ' → ' + e(String(t.yeni || '').split('|')[1] || '') + '</span><em class="gyO-d">' + e(t.durum_ad || t.durum) + '</em></li>'; }).join('') + '</ul>' : '') + '</section>' : '';
      var iH = '<section class="gyBx" id="iade"><h3>İade talebi</h3><p class="gyNot">Teslimattan sonra ' + IADE + ' gün içinde cayma hakkınızı kullanabilirsiniz. Ürün kullanılmamış, etiketi üzerinde ve orijinal ambalajında olmalıdır. Talebinizi aldıktan sonra iade kargo bilgisini e-postayla iletiriz.</p>'
        + '<form class="gyIf" id="gyIadeF" novalidate><div class="gyF2"><label>Sipariş<select id="gyIfNo" required><option value="">Seçin</option>' + tes.map(function (o) { return '<option value="' + e(o.no) + '">#' + e(o.no) + ' · ' + e(tarih(o.tarih || o.t)) + '</option>'; }).join('') + '</select></label>'
        + '<label>Ürün<select id="gyIfU" required><option value="">Önce sipariş seçin</option></select></label><label>Neden<select id="gyIfN" required><option value="">Seçin</option><option>Beden uymadı</option><option>Ürün beklentimi karşılamadı</option><option>Kusurlu ya da hasarlı ürün</option><option>Yanlış ürün gönderildi</option><option>Diğer</option></select></label></div>'
        + '<label>Açıklama <small>(isteğe bağlı)</small><textarea id="gyIfA" rows="3" maxlength="800"></textarea></label><button class="gyBtn">İade talebi gönder</button><p class="gyDg-s" id="gyIfS" role="status"></p></form>' + (tes.length ? '' : '<p class="gyNot">Teslim edilmiş siparişiniz olduğunda buradan iade talep edebilirsiniz.</p>') + '</section>';
      el.innerHTML = dgH + iH;
      var no = $('gyIfNo'), uu = $('gyIfU');
      no.addEventListener('change', function () { var o = SIP.find(function (x) { return x.no === no.value; }); uu.innerHTML = '<option value="">Seçin</option>' + (o ? o.kalemler.map(function (x) { return '<option>' + e(x.ad) + '</option>'; }).join('') : ''); });
      $('gyIadeF').addEventListener('submit', function (ev) { ev.preventDefault(); var S = $('gyIfS');
        if (!no.value || !uu.value || !$('gyIfN').value) { S.textContent = 'Sipariş, ürün ve iade nedenini seçin.'; return; }
        var p = String(U.ad || '').split(' ');
        fetch('/api/iletisim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ad: p[0] || '', soyad: p.slice(1).join(' '), eposta: U.eposta, tel: U.tel || '', konu: 'İade talebi', siparis: no.value, mesaj: 'İade talebi\nÜrün: ' + uu.value + '\nNeden: ' + $('gyIfN').value + ($('gyIfA').value.trim() ? '\nAçıklama: ' + $('gyIfA').value.trim() : ''), onay: true }) })
          .then(function (r) { return r.json().then(function (j) { return [r.ok, j]; }); }).then(function (x) { S.textContent = x[0] ? 'Talebiniz alındı. İade kargo bilgisini e-postayla ileteceğiz.' : (x[1].hata || 'Gönderilemedi.'); }).catch(function () { S.textContent = 'Bağlantı sorunu; tekrar deneyin.'; }); });
      el.querySelectorAll('form.gyDg').forEach(function (f) { f.addEventListener('submit', function (ev) { ev.preventDefault(); var x = dg.uygun[+f.getAttribute('data-dg')], sl = f.querySelector('select'), S = f.querySelector('.gyDg-s');
        if (!sl.value) { S.textContent = 'Yeni bedeni seçin.'; return; }
        fetch('/api/moda/degisim', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ no: x.no, satir: x.satir, yeni: sl.value, adet: 1, neden: f.querySelector('input').value }) })
          .then(function (r) { return r.json().then(function (j) { return [r.ok, j]; }); }).then(function (y) { S.textContent = y[0] ? 'Talebiniz alındı. Onaylandığında e-posta göndereceğiz.' : (y[1].hata || 'Gönderilemedi.'); }).catch(function () { S.textContent = 'Bağlantı sorunu; tekrar deneyin.'; }); }); });
    }
    H.addEventListener('click', function (ev) { var b = ev.target.closest('[data-iade-no]'); if (!b) return; setTimeout(function () { var s = $('gyIfNo'); if (s) { s.value = b.getAttribute('data-iade-no'); s.dispatchEvent(new Event('change')); } }, 50); });
    // beden profili (tarayıcıda)
    function profil() {
      var p = oku(BEDEN_K, {}) || {}, f = $('gyBpF'); if (!f) return;
      ['boy', 'kilo', 'tercih', 'ust', 'alt', 'ayk'].forEach(function (k) { var i = f.querySelector('[name=' + k + ']'); if (i && p[k] != null) i.value = p[k]; });
      f.addEventListener('submit', function (ev) { ev.preventDefault(); var o = {}, S = $('gyBpS'); ['boy', 'kilo', 'tercih', 'ust', 'alt', 'ayk'].forEach(function (k) { var i = f.querySelector('[name=' + k + ']'); o[k] = i.type === 'number' ? (+i.value || '') : i.value; });
        if ((o.boy && (o.boy < 50 || o.boy > 230)) || (o.kilo && (o.kilo < 3 || o.kilo > 250))) { S.textContent = 'Boyu santimetre, kiloyu kilogram olarak yazın.'; return; }
        yaz(BEDEN_K, o); S.textContent = 'Kaydedildi. Ürün sayfalarında bu bilgilerle beden önerisi göreceksiniz.'; });
      var sil = $('gyBpSil'); if (sil) sil.addEventListener('click', function () { try { localStorage.removeItem(BEDEN_K); } catch (er) {} f.reset(); $('gyBpS').textContent = 'Beden profiliniz silindi.'; });
    }
    // adresler
    function adresler() {
      var el = $('gyHAdr'), A = U.adresler || [];
      el.innerHTML = (A.length ? '<div class="gyAd">' + A.map(function (a, i) { return '<div class="gyAd-k' + (a.varsayilan ? ' on' : '') + '"><b>' + e(a.baslik || 'Adres') + (a.varsayilan ? ' <em>Varsayılan</em>' : '') + '</b><p>' + e(a.ad) + '<br>' + e([a.mahalle, a.adres].filter(Boolean).join(', ')) + '<br>' + e(a.ilce) + ' / ' + e(a.il) + '<br>' + e(a.tel || '') + '</p><div>' + (a.varsayilan ? '' : '<button type="button" class="gyLk" data-av="' + i + '">Varsayılan yap</button>') + '<button type="button" class="gyLk" data-as="' + i + '">Sil</button></div></div>'; }).join('') + '</div>' : '<p class="gyNot">Kayıtlı adresiniz yok.</p>')
        + '<details class="gyBx gyAdF"><summary>Yeni adres ekle</summary><form id="gyAdF" novalidate><div class="gyF2"><label>Adres başlığı<input name="baslik" maxlength="40" placeholder="Ev, iş…"></label><label>Alıcı adı soyadı<input name="ad" maxlength="80" autocomplete="name" value="' + e(U.ad || '') + '"></label><label>Telefon<input name="tel" type="tel" inputmode="tel" autocomplete="tel" value="' + e(U.tel || '') + '"></label>'
        + '<label>İl<select name="il"><option value="">İl seçin</option></select></label><label>İlçe<select name="ilce"><option value="">Önce il seçin</option></select></label><label>Mahalle<select name="mahalle"><option value="">Önce ilçe seçin</option></select></label></div><label>Açık adres<textarea name="adres" rows="2" maxlength="250"></textarea></label><label class="gyCk"><input type="checkbox" name="varsayilan"> Varsayılan adres yap</label><button class="gyBtn">Adresi kaydet</button><p class="gyDg-s" id="gyAdS" role="status"></p></form></details>';
      var f = $('gyAdF'), il = f.il, ilce = f.ilce, mh = f.mahalle, al = function (u) { return fetch(u).then(function (r) { return r.json(); }); }, sec = function (s, L, b) { s.innerHTML = '<option value="">' + b + '</option>' + L.map(function (x) { return '<option value="' + e(x[0]) + '">' + e(x[1]) + '</option>'; }).join(''); };
      var detay = el.querySelector('.gyAdF'); detay.addEventListener('toggle', function () { if (detay.open && il.options.length < 2) al('/adres/iller.json').then(function (L) { sec(il, L.map(function (x) { return [x[0] + '|' + x[1], x[1]]; }), 'İl seçin'); }).catch(function () {}); });
      il.onchange = function () { sec(mh, [], 'Önce ilçe seçin'); if (!il.value) return sec(ilce, [], 'Önce il seçin'); al('/adres/' + il.value.split('|')[0] + '.json').then(function (D) { ilce._d = D; sec(ilce, Object.keys(D).sort(function (a, b) { return a.localeCompare(b, 'tr'); }).map(function (x) { return [x, x]; }), 'İlçe seçin'); }); };
      ilce.onchange = function () { var D = ilce._d || {}; sec(mh, (D[ilce.value] || []).map(function (x) { return [x[0], x[0]]; }), 'Mahalle seçin'); };
      var kaydet = function (Y) { return api('ben', 'PUT', { adresler: Y }).then(function (j) { U = j.data; adresler(); }); };
      el.onclick = function (ev) { var b = ev.target.closest('[data-av],[data-as]'); if (!b) return; if (b.hasAttribute('data-as') && !confirm('Bu adres silinsin mi?')) return;
        var Y = (U.adresler || []).slice(); if (b.hasAttribute('data-av')) Y = Y.map(function (x, i) { return Object.assign({}, x, { varsayilan: i === +b.getAttribute('data-av') }); }); else Y.splice(+b.getAttribute('data-as'), 1);
        kaydet(Y).catch(function (er) { alert(er.message); }); };
      f.addEventListener('submit', function (ev) { ev.preventDefault(); var a = { baslik: f.baslik.value || 'Adres', ad: f.ad.value, tel: f.tel.value, il: (il.value.split('|')[1] || ''), ilce: ilce.value, mahalle: mh.value, adres: f.adres.value, varsayilan: f.varsayilan.checked }, S = $('gyAdS');
        if (a.ad.trim().length < 3 || !a.il || !a.ilce || !a.mahalle || a.adres.trim().length < 5) { S.textContent = 'Alıcı adı, il, ilçe, mahalle ve açık adres gerekli.'; return; }
        var Y = (U.adresler || []).slice(); if (a.varsayilan) Y = Y.map(function (x) { return Object.assign({}, x, { varsayilan: false }); }); Y.push(a);
        kaydet(Y).catch(function (er) { S.textContent = er.message; }); });
    }
    function bilgiler() {
      var f = $('gyBiF'); if (!f) return; f.ad.value = U.ad || ''; f.tel.value = U.tel || ''; f.eposta.value = U.eposta || '';
      f.onsubmit = function (ev) { ev.preventDefault(); var S = $('gyBiS'); api('ben', 'PUT', { ad: f.ad.value, tel: f.tel.value }).then(function (j) { U = j.data; ust(); S.textContent = 'Kaydedildi.'; }).catch(function (er) { S.textContent = er.message; }); };
      var c = $('gyCikis'); if (c) c.onclick = function () { fetch('/api/uye/cikis', { method: 'POST', credentials: 'same-origin' }).finally(function () { location.href = '/'; }); };
    }
    favoriler(); profil();
    api('ben').then(function (j) { U = j.data || {}; ust(); adresler(); bilgiler();
      return Promise.all([api('siparisler'), DEMO && W.GY_HESAP_DEMO ? Promise.resolve(W.GY_HESAP_DEMO.degisim) : fetch('/api/moda/degisim', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })]); })
      .then(function (x) { SIP = (x[0] && x[0].data) || []; DG = x[1]; siparisler(); iade(); var n = $('gyHSipN'); if (n) n.textContent = SIP.length || ''; H.classList.add('hazir'); })
      .catch(function () {});
  }

  // ---------- mega menü (klavye ve dokunmatik) ----------
  function mega() {
    var N = d.querySelector('.gyNav'); if (!N) return;
    var kapat = function (x) { N.querySelectorAll('.gyNav-i.ac').forEach(function (i) { if (i !== x) { i.classList.remove('ac'); var b = i.querySelector('.gyNav-a'); if (b) b.setAttribute('aria-expanded', 'false'); } }); };
    N.querySelectorAll('.gyNav-i').forEach(function (i) {
      var a = i.querySelector('.gyNav-a'), p = i.querySelector('.gyMega'); if (!p) return; var t = 0;
      i.addEventListener('mouseenter', function () { clearTimeout(t); t = setTimeout(function () { kapat(i); i.classList.add('ac'); a.setAttribute('aria-expanded', 'true'); }, 90); });
      i.addEventListener('mouseleave', function () { clearTimeout(t); t = setTimeout(function () { i.classList.remove('ac'); a.setAttribute('aria-expanded', 'false'); }, 140); });
      a.addEventListener('keydown', function (ev) { if (ev.key === 'ArrowDown' || ev.key === ' ') { ev.preventDefault(); kapat(i); i.classList.add('ac'); a.setAttribute('aria-expanded', 'true'); var f = p.querySelector('a'); if (f) f.focus(); } });
      a.addEventListener('touchstart', function (ev) { if (!i.classList.contains('ac')) { ev.preventDefault(); kapat(i); i.classList.add('ac'); a.setAttribute('aria-expanded', 'true'); } }, { passive: false });
      i.addEventListener('focusout', function () { setTimeout(function () { if (!i.contains(d.activeElement)) { i.classList.remove('ac'); a.setAttribute('aria-expanded', 'false'); } }, 0); });
    });
    d.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { var o = N.querySelector('.gyNav-i.ac'); kapat(null); if (o) o.querySelector('.gyNav-a').focus(); } });
  }

  function basla() {
    try { mega(); } catch (er) {}
    d.querySelectorAll('[data-gy-rail]').forEach(function (el) { try { serit(el); } catch (er) {} });
    try { kombinler(); } catch (er) {}
    try { kategori(); } catch (er) { if (W.console) console.error(er); }
    try { urunSayfa(); } catch (er) { if (W.console) console.error(er); }
    try { sepetSayfa(); } catch (er) {}
    try { hesabim(); } catch (er) { if (W.console) console.error(er); }
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', basla); else basla();
})();
