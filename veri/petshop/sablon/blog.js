/* PS_BLOG: liste (konu sekmeleri, öne çıkan yazı, sayfalama) ve yazı sayfası (okuma çubuğu, içindekiler, paylaş, ilgili ürünler) */
(function () {
  var d = document, N = 9;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var para = function (n) { return (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' TL'; };
  var nrm = function (s) { return String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var yol = function () { return location.href.split(/[?#]/)[0]; };

  function liste() {
    var L = d.querySelector('.psBlog .psB-liste:not(.uc)'); if (!L) return;
    var K = [].slice.call(L.children), S = d.querySelector('.psB-sek'), P = d.querySelector('.psB-sayfa'), B = d.querySelector('.psB-kbos');
    var q = new URLSearchParams(location.search), konu = q.get('konu') || '', sy = Math.max(1, parseInt(q.get('sayfa'), 10) || 1);
    var adres = function (k, s) { var u = new URLSearchParams(); if (k) u.set('konu', k); if (s > 1) u.set('sayfa', s); var x = u.toString(); return yol() + (x ? '?' + x : ''); };
    function ciz() {
      var F = K.filter(function (k) { return !konu || (' ' + k.getAttribute('data-k') + ' ').indexOf(' ' + konu + ' ') >= 0; });
      var top = Math.max(1, Math.ceil((F.length - 1) / N)); if (sy > top) sy = top;
      var G = sy === 1 ? F.slice(0, 1 + N) : F.slice(1 + (sy - 1) * N, 1 + sy * N);
      K.forEach(function (k) { k.hidden = true; k.classList.remove('one'); });
      G.forEach(function (k, i) { k.hidden = false; if (sy === 1 && i === 0) { k.classList.add('one'); var im = k.querySelector('img'); if (im) im.loading = 'eager'; } });
      if (B) B.hidden = F.length > 0;
      if (S) [].forEach.call(S.querySelectorAll('a[data-konu]'), function (a) { if (a.getAttribute('data-konu') === konu) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      if (P) {
        P.hidden = top < 2; var h = '';
        if (top > 1) {
          h += '<a href="' + esc(adres(konu, sy - 1)) + '" data-s="' + (sy - 1) + '" class="' + (sy === 1 ? 'yok' : '') + '" aria-label="Önceki sayfa">←</a>';
          for (var i = 1; i <= top; i++) {
            if (top > 7 && i > 1 && i < top && Math.abs(i - sy) > 1) { if (i === 2 || i === top - 1) h += '<span aria-hidden="true">…</span>'; continue; }
            h += '<a href="' + esc(adres(konu, i)) + '" data-s="' + i + '"' + (i === sy ? ' aria-current="page"' : '') + '>' + i + '</a>';
          }
          h += '<a href="' + esc(adres(konu, sy + 1)) + '" data-s="' + (sy + 1) + '" class="' + (sy === top ? 'yok' : '') + '" aria-label="Sonraki sayfa">→</a>';
        }
        P.innerHTML = h;
      }
      var etk = S && S.querySelector('a[aria-current] '); d.title = d.title.replace(/^(?:[^|·]+ · )?/, konu && etk ? etk.firstChild.textContent.trim() + ' · ' : '');
    }
    function git(k, s) { konu = k; sy = s; ciz(); try { history.pushState({ psb: 1 }, '', adres(konu, sy)); } catch (e) {} var t = (S || L).getBoundingClientRect().top + scrollY - 110; if (scrollY > t) scrollTo({ top: t, behavior: 'smooth' }); }
    // Pencere yakalama evresinde: sekme ve sayfa bağlantıları sayfa yenilenmeden çalışır
    addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('.psB-sek a[data-konu], .psB-kbos a[data-konu], .psB-sayfa a[data-s], .psB-c[href*="konu="], .psB-tur a');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      e.preventDefault(); e.stopPropagation();
      if (a.hasAttribute('data-s')) git(konu, +a.getAttribute('data-s'));
      else if (a.hasAttribute('data-konu')) git(a.getAttribute('data-konu'), 1);
      else git(new URLSearchParams(a.getAttribute('href').split('?')[1]).get('konu') || '', 1);
    }, true);
    addEventListener('popstate', function () { var q = new URLSearchParams(location.search); konu = q.get('konu') || ''; sy = Math.max(1, parseInt(q.get('sayfa'), 10) || 1); ciz(); });
    ciz();
    var ak = S && S.querySelector('a[aria-current]'); if (ak && ak.scrollIntoView && konu) S.scrollLeft = ak.offsetLeft - 16;
  }

  function yazi() {
    var A = d.getElementById('psYazi'); if (!A) return;
    // okuma ilerleme çubuğu
    var bar = d.querySelector('.psY-bar i'), bek = 0;
    var olc = function () { bek = 0; var r = A.getBoundingClientRect(), h = A.offsetHeight - innerHeight * 0.6, p = h > 0 ? Math.min(1, Math.max(0, -r.top / h)) : 1; if (bar) bar.style.transform = 'scaleX(' + p.toFixed(4) + ')'; };
    addEventListener('scroll', function () { if (!bek) { bek = 1; requestAnimationFrame(olc); } }, { passive: true }); addEventListener('resize', olc); olc();
    // içindekiler: telefonda kapalı başlar, okunan bölüm vurgulanır
    var T = d.querySelector('.psY-ic'), dar = matchMedia('(max-width:1100px)').matches;
    if (T && dar) T.open = false;
    if (T) {
      var L = [].slice.call(T.querySelectorAll('a[href^="#"]')), H = L.map(function (a) { return d.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))); });
      T.addEventListener('click', function (e) { var a = e.target.closest('a[href^="#"]'); if (!a) return; var h = d.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))); if (!h) return; e.preventDefault(); e.stopPropagation(); h.scrollIntoView({ behavior: 'smooth', block: 'start' }); try { history.replaceState(history.state, '', '#' + h.id); } catch (er) {} if (dar) T.open = false; }, true);
      var isle = function () { var k = -1; H.forEach(function (h, i) { if (h && h.getBoundingClientRect().top < 140) k = i; }); L.forEach(function (a, i) { a.classList.toggle('on', i === k); }); };
      var b2 = 0; addEventListener('scroll', function () { if (!b2) { b2 = 1; requestAnimationFrame(function () { b2 = 0; isle(); }); } }, { passive: true }); isle();
    }
    // paylaş
    d.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.psY-pay button'); if (!b) return;
      var url = (d.querySelector('[data-pay="kopya"]') || {}).getAttribute ? d.querySelector('[data-pay="kopya"]').getAttribute('data-url') : location.href;
      if (b.getAttribute('data-pay') === 'yerel' && navigator.share) { navigator.share({ title: d.querySelector('.psY-bas h1').textContent, url: url }).catch(function () {}); return; }
      var ok = b.querySelector('.psY-ok'), goster = function (t) { if (!ok) return; ok.textContent = t; ok.classList.add('on'); setTimeout(function () { ok.classList.remove('on'); }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { goster('Bağlantı kopyalandı'); }, function () { goster(url); });
      else goster(url);
    });
    if (navigator.share && matchMedia('(pointer:coarse)').matches) [].forEach.call(d.querySelectorAll('[data-pay="yerel"]'), function (b) { b.hidden = false; });
    urunler();
  }

  // İlgili ürünler: sayfadaki güncel katalogdan (window.CANLI) yazının türüne ve anahtar kelimelerine göre; satışta olmayan ürün gösterilmez
  function urunler() {
    var U = window.PS_BLOG_U || {}, C = window.CANLI || {}, sec = d.getElementById('psYUrun');
    var kart = function (s, c) {
      var ind = c.eski && c.eski > c.fiyat ? Math.round((1 - c.fiyat / c.eski) * 100) : 0;
      return '<a class="psY-up" href="/' + esc(s) + '"><span class="psY-ui"><img src="' + esc(c.img || '') + '" alt="' + esc(c.ad) + '" loading="lazy" width="300" height="300"></span>' + (ind >= 3 ? '<em>%' + ind + '</em>' : '')
        + '<span class="psY-un">' + esc(c.ad) + '</span><span class="psY-uf"><b>' + para(c.fiyat) + '</b>' + (ind >= 3 ? '<s>' + para(c.eski) + '</s>' : '') + '</span><span class="psY-ub">Ürünü incele</span></a>';
    };
    var sat = function (c) { return c && c.ad && c.aktif !== false && !c.gizle && c.fiyat > 0 && c.stok !== 0; };
    [].forEach.call(d.querySelectorAll('[data-psu]'), function (a) { var c = C[a.getAttribute('data-psu')]; if (!sat(c)) { a.remove(); return; } a.querySelector('img').src = c.img || ''; a.querySelector('i').textContent = c.ad; a.querySelector('b').textContent = para(c.fiyat); a.hidden = false; });
    if (!sec) return;
    var W = (U.kelime || []).map(nrm).filter(Boolean), S = U.slugs || [], L = [];
    Object.keys(C).forEach(function (s) {
      var c = C[s]; if (!sat(c)) return;
      var ac = S.indexOf(s) >= 0; if (!ac && (!U.tur || c.kategori !== U.tur)) return;
      var t = ' ' + nrm(c.ad + ' ' + (c.alt || []).join(' ')), p = ac ? 100 : 0;
      W.forEach(function (w) { if (t.indexOf(' ' + w) >= 0) p += 3; });
      if (c.eski && c.eski > c.fiyat) p += 0.5;
      L.push([s, c, p]);
    });
    L.sort(function (a, b) { return b[2] - a[2] || a[1].fiyat - b[1].fiyat; });
    L = L.slice(0, 4); if (!L.length) return;
    sec.querySelector('.psY-ug').innerHTML = L.map(function (x) { return kart(x[0], x[1]); }).join('');
    sec.hidden = false;
  }

  var basla = function () { try { liste(); } catch (e) {} try { yazi(); } catch (e) {} };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', basla); else basla();
})();
