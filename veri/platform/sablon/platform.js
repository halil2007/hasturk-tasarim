// İş Makinesi Kiralama teması (tema havuzu: platform): menü, slayt, liste filtreleri, galeri ve teklif formu (POST /api/talep).
(function () {
  'use strict';
  var $ = function (s, k) { return (k || document).querySelector(s); }, $$ = function (s, k) { return Array.prototype.slice.call((k || document).querySelectorAll(s)); };

  // ---------- menü (telefon) ----------
  var menu = $('#plMenu'), burger = $('.plBurger'), son = null;
  function menuAc(ac) {
    if (!menu) return; menu.hidden = !ac; burger && burger.setAttribute('aria-expanded', ac ? 'true' : 'false');
    document.documentElement.style.overflow = ac ? 'hidden' : '';
    if (ac) { son = document.activeElement; var x = $('.plMenu-x', menu); x && x.focus(); } else if (son) son.focus();
  }
  burger && burger.addEventListener('click', function () { menuAc(true); });
  menu && menu.addEventListener('click', function (e) { if (e.target === menu || e.target.closest('.plMenu-x') || e.target.closest('a')) menuAc(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu && !menu.hidden) menuAc(false); });
  // mega menü: klavye ve dokunmatik için aria-expanded
  $$('.plNav-m').forEach(function (li) {
    var a = $('.plNav-mb', li), s = function (v) { a.setAttribute('aria-expanded', v ? 'true' : 'false'); li.classList.toggle('ac', v); };
    li.addEventListener('mouseenter', function () { s(true); }); li.addEventListener('mouseleave', function () { s(false); });
    li.addEventListener('focusout', function (e) { if (!li.contains(e.relatedTarget)) s(false); });
    li.addEventListener('keydown', function (e) { if (e.key === 'Escape') { s(false); a.focus(); } });
  });

  // ---------- slayt ----------
  var slr = $('#plSlr');
  if (slr) {
    var S = $$('.plSl', slr), N = $$('.plSlr-n button'), i = 0, t = null, az = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var git = function (n) {
      i = (n + S.length) % S.length;
      S.forEach(function (x, k) { var on = k === i; x.classList.toggle('on', on); if (on) x.removeAttribute('aria-hidden'); else x.setAttribute('aria-hidden', 'true'); var a = $('a', x); a && (a.tabIndex = on ? 0 : -1); var im = $('img', x); if (on && im && im.loading === 'lazy') im.loading = 'eager'; });
      N.forEach(function (b, k) { b.classList.toggle('on', k === i); b.setAttribute('aria-current', k === i ? 'true' : 'false'); });
    };
    var bas = function () { if (az || S.length < 2) return; dur(); t = setInterval(function () { git(i + 1); }, 6500); }, dur = function () { clearInterval(t); };
    N.forEach(function (b, k) { b.addEventListener('click', function () { git(k); bas(); }); });
    var p = $('.plSlr-p'), n = $('.plSlr-s');
    p && p.addEventListener('click', function () { git(i - 1); bas(); }); n && n.addEventListener('click', function () { git(i + 1); bas(); });
    var h = slr.parentNode; h.addEventListener('mouseenter', dur); h.addEventListener('mouseleave', bas); h.addEventListener('focusin', dur); h.addEventListener('focusout', bas);
    var x0 = null; slr.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    slr.addEventListener('touchend', function (e) { if (x0 === null) return; var d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 40) { git(i + (d < 0 ? 1 : -1)); bas(); } x0 = null; });
    document.addEventListener('visibilitychange', function () { if (document.hidden) dur(); else bas(); });
    git(0); bas();
  }

  // ---------- liste filtreleri (makineler sayfası) ----------
  var iz = $('#plListe');
  if (iz) {
    var F = { h: '', e: '' }, sn = $('#plSonuc');
    var uygula = function () {
      var n = 0;
      $$('.plKart', iz).forEach(function (k) {
        var h = +k.getAttribute('data-h') || 0, en = k.getAttribute('data-e') || '', ok = true;
        if (F.h) { var r = F.h.split('-'), a = +r[0], b = r[1] ? +r[1] : 1e9; ok = h > a && h <= b; }
        if (ok && F.e) ok = en === F.e;
        k.hidden = !ok; if (ok) n++;
      });
      if (sn) sn.textContent = n ? 'Liste güncellendi' : 'Bu filtrelere uyan makine yok';
      var bos = $('#plBos'); if (bos) bos.hidden = n > 0;
    };
    $$('[data-fh],[data-fe]').forEach(function (b) {
      b.addEventListener('click', function () {
        var tur = b.hasAttribute('data-fh') ? 'h' : 'e', v = b.getAttribute(tur === 'h' ? 'data-fh' : 'data-fe');
        F[tur] = v; $$(tur === 'h' ? '[data-fh]' : '[data-fe]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        uygula();
      });
    });
    var sf = $('#plSifirla'); sf && sf.addEventListener('click', function () { F = { h: '', e: '' }; $$('[data-fh],[data-fe]').forEach(function (x) { x.setAttribute('aria-pressed', x.getAttribute('data-fh') === '' || x.getAttribute('data-fe') === '' ? 'true' : 'false'); }); uygula(); });
  }

  // ---------- galeri (makine sayfası) ----------
  var ana = $('#plGalA');
  if (ana) $$('.plGal-k button').forEach(function (b) {
    b.addEventListener('click', function () { ana.src = b.getAttribute('data-src'); ana.alt = b.getAttribute('data-alt') || ana.alt; $$('.plGal-k button').forEach(function (x) { x.setAttribute('aria-current', x === b ? 'true' : 'false'); }); });
  });

  // ---------- makine sayfası bölüm gezinmesi: görünen bölüm işaretlenir ----------
  var mkn = $$('.plMkN a');
  if (mkn.length && 'IntersectionObserver' in window) {
    var hedef = mkn.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); }).filter(Boolean);
    var io = new IntersectionObserver(function (E) {
      E.forEach(function (e) { if (!e.isIntersecting) return; var id = e.target.id; mkn.forEach(function (a) { var on = a.getAttribute('href') === '#' + id; a.classList.toggle('on', on); }); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    hedef.forEach(function (h) { io.observe(h); });
  }

  // ---------- teklif formu ----------
  var bugun = function () { var d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  var q = new URLSearchParams(location.search);
  // Uygulamalar › Kiralama ve teklif ayarı (GET /api/talep): gizli/zorunlu alanlar, süre seçenekleri; kapalıysa form yerine telefon notu. Önizlemede (demo) uygulanmaz.
  var AYAR = null, ALAN = ['firma', 'eposta', 'baslangic', 'il', 'ilce', 'operator', 'not'];
  var uygula = function (f) {
    if (!AYAR) return;
    if (!AYAR.aktif) { var k = document.createElement('div'); k.className = 'plForm-ok plForm-kapali'; k.setAttribute('role', 'status'); var b = document.createElement('b'); b.textContent = 'Çevrimiçi teklif formu şu an kapalı'; var p = document.createElement('p'); p.textContent = 'Teklif için lütfen bizi telefonla arayın ya da WhatsApp’tan yazın.'; k.appendChild(b); k.appendChild(p); f.replaceWith(k); return; }
    var L = AYAR.alanlar || {};
    ALAN.forEach(function (n) { var el = f.elements[n]; if (!el || !el.closest) return; var w = el.closest('.plAlan') || el.parentNode, et = $('span', w);
      if (L[n] === 'gizli') { w.hidden = true; el.disabled = true; return; }
      el.required = L[n] === 'zorunlu'; if (et) { var i = $('i', et); if (L[n] === 'zorunlu') { if (i) i.remove(); if (!/\*\s*$/.test(et.textContent)) et.appendChild(document.createTextNode(' *')); } else et.textContent = et.textContent.replace(/\s*\*\s*$/, ''); } });
    var izin = (AYAR.sureler || []).map(function (x) { return x[0]; }), ilk = null;
    $$('input[name=sure]', f).forEach(function (r) { var w = r.closest('label') || r.parentNode; if (izin.indexOf(r.value) < 0) { w.hidden = true; r.disabled = true; r.checked = false; } else if (!ilk) ilk = r; });
    if (!izin.length) { var fs = $('.plSure', f); if (fs) fs.hidden = true; } else if (!$('input[name=sure]:checked', f) && ilk) ilk.checked = true;
  };
  if (!document.querySelector('meta[name="pl-demo"]') && $('form[data-pl]')) fetch('/api/talep', { headers: { Accept: 'application/json' }, credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (a) { if (a && typeof a.aktif === 'boolean') { AYAR = a; $$('form[data-pl]').forEach(uygula); } }).catch(function () {});
  $$('form[data-pl]').forEach(function (f) {
    var tarih = f.elements.baslangic; if (tarih) tarih.min = bugun();
    var sec = f.elements.makine; // ?makine=<slug> ya da ?k=<grup> ile seçili gelir (sunucu da seçer; JS kapalıyken de çalışır)
    if (sec && sec.tagName === 'SELECT' && !sec.value) { var v = q.get('makine') ? 'm:' + q.get('makine') : q.get('k') ? 'k:' + q.get('k') : ''; if (v && $('option[value="' + v.replace(/[^a-z0-9:-]/g, '') + '"]', sec)) sec.value = v; }
    var msg = $('.plForm-m', f), btn = $('.plForm-b', f);
    var hata = function (el, m) { if (el) { el.setAttribute('aria-invalid', 'true'); } msg.className = 'plForm-m h'; msg.textContent = m; if (el && el.focus) el.focus(); return false; };
    f.addEventListener('input', function (e) { if (e.target.removeAttribute) e.target.removeAttribute('aria-invalid'); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      $$('[aria-invalid]', f).forEach(function (x) { x.removeAttribute('aria-invalid'); });
      var E = f.elements, g = function (n) { return E[n] ? String(E[n].value || '').trim() : ''; };
      var sure = ($('input[name=sure]:checked', f) || {}).value || '';
      if (g('ad').length < 2) return hata(E.ad, 'Adınızı ve soyadınızı yazın.');
      if (g('tel').replace(/\D/g, '').length < 10) return hata(E.tel, 'Telefon numaranızı yazın (ör. 0532 000 00 00).');
      if (E.eposta && g('eposta') && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(g('eposta'))) return hata(E.eposta, 'E-posta adresini kontrol edin ya da boş bırakın.');
      if (E.makine && !g('makine')) return hata(E.makine, 'Makineyi ya da makine grubunu seçin.');
      if (!sure && $('input[name=sure]:not(:disabled)', f)) return hata($('input[name=sure]', f), 'Kiralama süresini seçin.');
      if (E.il && !E.il.disabled && (AYAR ? E.il.required : true) && g('il').length < 2) return hata(E.il, 'Şantiyenin bulunduğu ili yazın.');
      var eks = ALAN.filter(function (n) { return n !== 'il' && E[n] && E[n].required && !E[n].disabled && !g(n); })[0]; if (eks) return hata(E[eks], 'Zorunlu alanları doldurun.');
      if (!E.kvkk.checked) return hata(E.kvkk, 'Devam etmek için aydınlatma metni onayını işaretleyin.');
      var v = { ad: g('ad'), firma: g('firma'), tel: g('tel'), eposta: g('eposta'), makine: g('makine'), sure: sure, baslangic: g('baslangic'), il: g('il'), ilce: g('ilce'), operator: g('operator'), not: g('not'), kvkk: true, web: g('web'), sayfa: location.pathname.slice(0, 160) };
      btn.disabled = true; var eski = btn.innerHTML; btn.textContent = 'Gönderiliyor…'; msg.className = 'plForm-m'; msg.textContent = '';
      fetch(f.getAttribute('action') || '/api/talep', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(v) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (x) {
          if (!x.ok || !x.d || !x.d.ok) throw new Error((x.d && x.d.hata) || 'Talep gönderilemedi. Lütfen tekrar deneyin ya da bizi arayın.');
          var ok = document.createElement('div'); ok.className = 'plForm-ok'; ok.setAttribute('role', 'status'); ok.tabIndex = -1;
          var b = document.createElement('b'); b.textContent = 'Talebiniz alındı'; var p = document.createElement('p');
          p.textContent = 'Talep numaranız: ' + x.d.no + '. Bilgilerinizi inceleyip verdiğiniz telefon numarası üzerinden sizinle iletişime geçeceğiz.';
          ok.appendChild(b); ok.appendChild(p); f.replaceWith(ok); ok.focus();
        })
        .catch(function (er) { btn.disabled = false; btn.innerHTML = eski; msg.className = 'plForm-m h'; msg.textContent = er.message; });
    });
  });
})();
