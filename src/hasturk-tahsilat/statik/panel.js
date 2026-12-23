// HasTürk Tahsilat — personel paneli (bağımlılıksız). Tüm çağrılar /api/p/* üzerinden, X-CSRF başlığıyla.
(function () {
  'use strict';
  var CSRF = (document.querySelector('meta[name="csrf"]') || {}).content || '';
  var IC = document.getElementById('ic'), YAN = document.getElementById('yan'), MOD = document.getElementById('modal');
  var BEN = null, KULLAR = null;

  // ---------- yardımcılar ----------
  function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tl(n) { return (Number(n) || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL'; }
  function tlk(n) { n = Number(n) || 0; return n >= 1e6 ? (n / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' M TL' : n >= 1e4 ? Math.round(n).toLocaleString('tr-TR') + ' TL' : tl(n); }
  function tarih(s, kisa) { if (!s) return '-'; var d = new Date(s); return d.toLocaleString('tr-TR', kisa ? { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' } : { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }); }
  function gun(d) { return new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }); }
  function y(k) { return !!(BEN && BEN.kul.yetkiler.indexOf(k) >= 0); }
  function $(s, k) { return (k || document).querySelector(s); }
  function $$(s, k) { return Array.prototype.slice.call((k || document).querySelectorAll(s)); }
  function deger(f) { var o = {}; $$('[name]', f).forEach(function (e) { if (e.type === 'checkbox') { if (e.dataset.cok) { o[e.name] = o[e.name] || []; if (e.checked) o[e.name].push(e.value); } else o[e.name] = e.checked; } else if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else o[e.name] = e.value; }); return o; }
  var DURUM = { bekliyor: 'Ödeme bekleniyor', '3d': '3D doğrulamada', odendi: 'Ödendi', basarisiz: 'Başarısız', kontrol: 'Kontrol gerekli', iptal: 'İptal edildi', iade: 'İade edildi', kismi_iade: 'Kısmi iade', link_iptal: 'Link iptal', suresi_doldu: 'Süresi doldu' };
  function rozet(d) { return '<span class="rz ' + h(d === '3d' ? 'd3d' : d) + '">' + h(DURUM[d] || d) + '</span>'; }
  var SAG = { ziraat: 'Ziraat Katılım', paratika: 'Paratika', paytr: 'PayTR', tami: 'Tami', iyzico: 'iyzico' };

  function api(yol, ops) {
    ops = ops || {};
    var b = { method: ops.method || (ops.body ? 'POST' : 'GET'), headers: { 'X-CSRF': CSRF }, credentials: 'same-origin' };
    if (ops.body) { b.headers['Content-Type'] = 'application/json'; b.body = JSON.stringify(ops.body); }
    return fetch('/api/p' + yol, b).then(function (r) {
      if (r.status === 401) { location.href = '/giris'; throw new Error('Oturum kapandı'); }
      if (ops.blob) return r.ok ? r.blob() : r.json().then(function (x) { throw new Error(x.hata || 'Hata'); });
      return r.json().catch(function () { return { hata: 'Sunucu yanıtı okunamadı.' }; }).then(function (x) { if (!r.ok || x.hata) throw new Error(x.hata || 'İşlem yapılamadı.'); return x; });
    });
  }
  function bildir(m, hata) { var d = document.createElement('div'); if (hata) d.className = 'h'; d.textContent = m; $('#bil').appendChild(d); setTimeout(function () { d.remove(); }, hata ? 6000 : 3500); }
  function hataGoster(e) { bildir(e && e.message ? e.message : 'İşlem yapılamadı.', true); }

  // ---------- modal ----------
  var MKAPAT = null;
  function modal(o) {
    if (MKAPAT) MKAPAT();
    MOD.innerHTML = '<div class="mod" role="dialog" aria-modal="true" aria-label="' + h(o.baslik) + '"><div class="mk' + (o.genis ? ' gn' : '') + '"><div class="mb"><h3>' + h(o.baslik) + '</h3><button class="kap" data-kapat aria-label="Kapat">×</button></div><div class="mi">' + o.govde + '</div>' +
      (o.dugmeler && o.dugmeler.length ? '<div class="ma">' + o.dugmeler.map(function (d, i) { return '<button class="btn ' + (d.sinif || '') + '" data-md="' + i + '">' + h(d.ad) + '</button>'; }).join('') + '</div>' : '') + '</div></div>';
    var kok = $('.mod', MOD);
    function kapat() { if (MKAPAT === kapat) MKAPAT = null; if (MOD.contains(kok)) MOD.innerHTML = ''; document.removeEventListener('keydown', esc); }
    MKAPAT = kapat;
    function esc(e) { if (e.key === 'Escape') kapat(); }
    document.addEventListener('keydown', esc);
    kok.addEventListener('click', function (e) { if (e.target === kok || e.target.closest('[data-kapat]')) kapat(); });
    (o.dugmeler || []).forEach(function (d, i) { $('[data-md="' + i + '"]', kok).addEventListener('click', function (e) { if (!d.fn) return kapat(); var b = e.currentTarget; b.disabled = true; Promise.resolve(d.fn(kok, kapat)).then(function (r) { b.disabled = false; if (r !== false) kapat(); }, function (er) { b.disabled = false; hataGoster(er); }); }); });
    var ilk = $('input,select,textarea', kok); if (ilk) ilk.focus();
    if (o.acildi) o.acildi(kok, kapat);
    return kapat;
  }
  function onayla(baslik, metin, ad, tehlike) { return new Promise(function (coz) { modal({ baslik: baslik, govde: '<p style="margin:0">' + metin + '</p>', dugmeler: [{ ad: 'Vazgeç', fn: function () { coz(false); } }, { ad: ad || 'Onayla', sinif: tehlike ? 'k' : 'a', fn: function () { coz(true); } }] }); }); }

  // ---------- menü ----------
  var MENU = [
    ['Tahsilat', [['ozet', 'Özet', 1], ['yeni', 'Yeni tahsilat', function () { return y('tahsilat_yap') || y('link_olustur'); }], ['tahsilatlar', 'Tahsilatlar', 1], ['onaylar', 'Onay bekleyenler', function () { return y('iade_onay'); }]]],
    ['Analiz', [['analiz', 'Kullanıcı analizi', function () { return y('kullanici_analiz'); }], ['rapor', 'Raporlar', function () { return y('rapor'); }], ['denetim', 'Denetim kaydı', function () { return y('denetim'); }]]],
    ['Yönetim', [['kullanicilar', 'Kullanıcılar ve yetkiler', function () { return y('kullanici_yonet'); }], ['poslar', 'POS hesapları', function () { return y('pos_yonet'); }], ['markalar', 'Markalar ve slip', function () { return y('marka_yonet'); }], ['ayarlar', 'SMS ve genel ayarlar', function () { return y('marka_yonet') || y('pos_yonet'); }], ['entegrasyonlar', 'Entegrasyonlar (API)', function () { return !!BEN.entegrasyon_yetki; }]]],
  ];
  var IKON = {"entegrasyonlar": "<path d=\"M9 7H6a4 4 0 000 8h3M15 7h3a4 4 0 010 8h-3M8 11h8\"/>", "ozet": "<path d=\"M3 12l9-8 9 8M5 10v10h14V10\"/>", "yeni": "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 8v8M8 12h8\"/>", "tahsilatlar": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M3 10h18\"/>", "onaylar": "<path d=\"M9 12l2 2 4-4\"/><circle cx=\"12\" cy=\"12\" r=\"9\"/>", "analiz": "<circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 010 7M18 14c2 .7 3 3 3 6\"/>", "rapor": "<path d=\"M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3\"/>", "denetim": "<path d=\"M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z\"/>", "kullanicilar": "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8\"/>", "poslar": "<rect x=\"5\" y=\"2\" width=\"14\" height=\"20\" rx=\"2\"/><path d=\"M9 6h6M9 18h6\"/>", "markalar": "<path d=\"M20 12l-8 8-9-9V3h8z\"/><circle cx=\"7.5\" cy=\"7.5\" r=\"1.5\"/>", "ayarlar": "<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z\"/>"};
  function ik(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (IKON[k] || '') + '</svg>'; }
  var ONAY_SAYI = 0;
  function menuCiz() {
    var aktif = (location.hash.slice(1).split('/')[0]) || 'ozet';
    var s = '<div class="lg"><div class="lt"><img src="/logo/hasturk.webp" alt="HasTürk Gübre"></div><span><i></i>Tahsilat Merkezi</span></div><nav>';
    MENU.forEach(function (g) {
      var L = g[1].filter(function (x) { return x[2] === 1 || x[2](); }); if (!L.length) return;
      s += '<div class="gr">' + h(g[0]) + '</div>' + L.map(function (x) { return '<a href="#' + x[0] + '"' + (aktif === x[0] || (aktif === 't' && x[0] === 'tahsilatlar') ? ' class="ak"' : '') + '>' + ik(x[0]) + h(x[1]) + (x[0] === 'onaylar' && ONAY_SAYI ? '<span class="rz">' + ONAY_SAYI + '</span>' : '') + '</a>'; }).join('');
    });
    s += '</nav><div class="kul"><div class="av">' + h(BEN.kul.ad.split(' ').map(function (w) { return w.charAt(0); }).slice(0, 2).join('').toLocaleUpperCase('tr')) + '</div><div><b>' + h(BEN.kul.ad) + '</b>' + h(BEN.kul.rol_ad) + '<br><a href="#hesap">Hesabım</a> · <a href="/cikis">Çıkış</a></div></div>';
    YAN.innerHTML = s;
    var bul = null; MENU.forEach(function (g) { g[1].forEach(function (x) { if (x[0] === aktif || (aktif === 't' && x[0] === 'tahsilatlar')) bul = [g[0], x[1]]; }); }); if (aktif === 'hesap') bul = ['Hesap', 'Hesabım'];
    setTimeout(function () { var ug = document.getElementById('ug'), us = document.getElementById('us'); if (ug && bul) { ug.textContent = bul[0]; us.textContent = bul[1]; } }, 0);
    var U = document.getElementById('ust');
    if (U && !U.dataset.k) {
      U.dataset.k = '1';
      U.innerHTML = '<button class="btn kc mb-ac" data-menu aria-label="Menü">☰</button><div class="yol"><small id="ug"></small><b id="us"></b></div><form id="ua"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input name="q" placeholder="Tahsilat no ya da müşteri ara…" autocomplete="off"></form><div class="bos2"></div><span class="tarih">' + h(new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) + '</span>' + (y('tahsilat_yap') || y('link_olustur') ? '<a class="btn a kc" href="#yeni" style="height:38px">+ Yeni tahsilat</a>' : '');
      document.getElementById('ua').addEventListener('submit', function (e) { e.preventDefault(); FILTRE = { sayfa: 1, q: e.target.q.value.trim() }; if (location.hash === '#tahsilatlar') SAYFALAR.tahsilatlar(); else location.hash = '#tahsilatlar'; });
    }
  }
  function bas(baslik, alt, sag) { return '<div class="bas"><div><h1>' + h(baslik) + '</h1>' + (alt ? '<p>' + alt + '</p>' : '') + '</div>' + (sag ? '<div style="display:flex;gap:8px;flex-wrap:wrap">' + sag + '</div>' : '') + '</div>'; }
  document.addEventListener('click', function (e) { if (e.target.closest('[data-menu]')) { YAN.classList.toggle('ac'); return; } if (e.target.closest('#yan a')) YAN.classList.remove('ac'); });

  // ---------- yönlendirme ----------
  var SAYFALAR = {};
  function git() {
    var p = location.hash.slice(1).split('/'), f = SAYFALAR[p[0]] || SAYFALAR.ozet;
    if (MKAPAT) MKAPAT(); menuCiz(); IC.innerHTML = '<div class="bos">Yükleniyor…</div>'; window.scrollTo(0, 0);
    if (BEN.kul.iki_adim_zorunlu && !BEN.kul.iki_adim && p[0] !== 'hesap') { if (location.hash !== '#hesap') { location.hash = '#hesap'; setTimeout(function () { bildir('Menüleri kullanmak için önce iki adımlı doğrulamayı kurun (Kurulumu başlat).', 'k'); var b = document.getElementById('ikb'); if (b) b.focus(); }, 250); } return; }
    Promise.resolve(f(p.slice(1))).catch(function (e) { IC.innerHTML = bas('Hata') + '<div class="kt bos"><b>Sayfa yüklenemedi</b>' + h(e.message) + '</div>'; });
  }
  window.addEventListener('hashchange', git);

  function kullaniciAd(id) { if (!KULLAR) return ''; var k = KULLAR.find(function (x) { return x.id === id; }); return k ? k.ad : ''; }
  function kullanicilariAl() { if (KULLAR || !(y('kullanici_yonet') || y('kullanici_analiz'))) return Promise.resolve(KULLAR || []); return api('/kullanicilar').then(function (x) { KULLAR = x.liste; return KULLAR; }).catch(function () { return []; }); }
  function markaAd(k) { var m = BEN.markalar.find(function (x) { return x.kod === k; }); return m ? m.ad : k; }
  function posAd(k) { var m = BEN.poslar.find(function (x) { return x.id === k; }); return m ? m.ad : k; }

  // ---------- Özet ----------
  var IK2 = { para: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>', tik: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.6 2.6L16 9.5"/>', ort: '<path d="M4 19h16M7 15l3-4 3 2 4-6"/>', saat: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', iade: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>' };
  function ik2(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + IK2[k] + '</svg>'; }
  function fark(a, b, ters) { if (!b) return a ? '<span class="df n">Yeni</span>' : '<span class="df n">—</span>'; var d = Math.round((a - b) / b * 1000) / 10, iyi = ters ? d <= 0 : d >= 0; return '<span class="df ' + (d === 0 ? 'n' : iyi ? 'a' : 'e') + '">' + (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + String(Math.abs(d)).replace('.', ',') + '%</span>'; }
  function harf(ad) { return h(String(ad || '?').split(' ').map(function (w) { return w.charAt(0); }).slice(0, 2).join('').toLocaleUpperCase('tr')); }
  function markaLogo(kod) { var mm = BEN.markalar.find(function (x) { return x.kod === kod; }); return mm && mm.logo ? '<img class="ml" src="' + h(mm.logo) + '" alt="' + h(mm.ad) + '">' : h(markaAd(kod)); }
  var PANO_GUN = 30;
  SAYFALAR.ozet = function () {
    return Promise.all([api('/pano?gun=' + PANO_GUN), kullanicilariAl()]).then(function (r) {
      var P = r[0], K = P.kpi, O = P.onceki, adlar = { 1: 'Bugün', 7: 'Son 7 gün', 30: 'Son 30 gün', 90: 'Son 90 gün' };
      var hizli = (y('tahsilat_yap') || y('link_olustur') ? '<a class="btn a" href="#yeni">+ Yeni tahsilat</a>' : '');
      var seg = '<div class="seg">' + [1, 7, 30, 90].map(function (g) { return '<button data-gun="' + g + '"' + (g === PANO_GUN ? ' class="ak"' : '') + '>' + (g === 1 ? 'Bugün' : g + ' gün') + '</button>'; }).join('') + '</div>';
      var kap = ({ tum: 'Tüm tahsilatlar', ozel: 'Size açılan kullanıcı ve markalar dahil', kendi: 'Yalnız sizin tahsilatlarınız' })[BEN.kul.gorunum.kapsam];
      var toplamM = P.marka.reduce(function (t, x) { return t + x.ciro; }, 0) || 1, toplamP = P.pos.reduce(function (t, x) { return t + x.ciro; }, 0) || 1, toplamT = P.taksit.reduce(function (t, x) { return t + x.adet; }, 0) || 1;
      var yz = function (a, b) { return String(Math.round(a / b * 1000) / 10).replace('.', ',') + '%'; };
      var dagilim = function (L, top, logo, adetle) { return L.length ? '<ul class="dg' + (logo ? '' : ' sade') + '">' + L.map(function (x) { var v = adetle ? x.adet : x.ciro; return '<li>' + (logo ? '<span class="lo">' + (x.logo ? '<img src="' + h(x.logo) + '" alt="">' : '') + '</span>' : '') + '<span class="ad">' + h(x.ad) + '<span class="yz">' + yz(v, top) + '</span></span><span class="tu">' + (adetle ? x.adet + ' işlem' : tlk(x.ciro)) + '</span><span class="cb"><i style="width:' + Math.max(2, Math.round(v / top * 100)) + '%"></i></span></li>'; }).join('') + '</ul>' : '<div class="bosk"><b>Bu dönemde tahsilat yok</b>Dönem değiştirerek bakabilirsiniz.</div>'; };
      var satir = function (x, ac) { return '<tr class="tk" data-t="' + h(x.id) + '"><td><b>' + h(x.a) + '</b><br><small style="color:var(--sol)" class="no">' + h(x.no) + '</small></td><td>' + markaLogo(x.m) + '</td><td style="color:var(--sol);white-space:nowrap">' + h(tarih(x.ts, 1)) + '</td><td class="sg"><b>' + tl(ac ? x.tt : (x.c || x.tt)) + '</b></td><td class="sg">' + rozet(x.d) + '</td></tr>'; };
      var tablo = function (L, ac, bos) { return L.length ? '<div class="ky"><table class="tb"><thead><tr><th>Müşteri</th><th>Marka</th><th>Tarih</th><th class="sg">Tutar</th><th class="sg">Durum</th></tr></thead><tbody>' + L.map(function (x) { return satir(x, ac); }).join('') + '</tbody></table></div>' : '<div class="bosk">' + bos + '</div>'; };
      IC.innerHTML = bas('Genel bakış', h(adlar[P.gun]) + ' · ' + h(kap), seg) +
        '<div class="ızg"><div class="k4">' +
        kpi('Tahsilat', tlk(K.ciro), fark(K.ciro, O.ciro) + 'önceki döneme göre', 'para') +
        kpi('Başarılı işlem', K.basarili, 'Başarı oranı %' + String(K.oran).replace('.', ',') + ' · ' + K.taksitli + ' taksitli', 'tik', 'm') +
        kpi('Ortalama tutar', tlk(K.ortalama), fark(K.ortalama, O.ortalama) + 'önceki döneme göre', 'ort', 's') +
        kpi('Ödeme bekleyen', P.bekleyen, 'Açık link ve 3D adımı' + (y('iade_onay') && ONAY_SAYI ? ' · <a href="#onaylar">' + ONAY_SAYI + ' iade onayı</a>' : ''), 'saat', 'k') +
        '</div><div class="pg"><div class="kt"><div class="kh"><div><h2>Tahsilat grafiği</h2><small>Günlük başarılı tahsilat · toplam ' + tl(K.ciro) + ' · net ' + tl(K.net) + '</small></div></div><div class="cz" style="position:relative" id="cz"></div></div>' +
        '<div class="kt"><div class="kh"><div><h2>Markalara göre</h2><small>' + h(adlar[P.gun]) + '</small></div></div>' + dagilim(P.marka, toplamM, true) + '</div></div>' +
        '<div class="p3"><div class="kt"><div class="kh"><div><h2>POS hesaplarına göre</h2><small>Tahsilat tutarı</small></div></div>' + dagilim(P.pos, toplamP) + '</div>' +
        '<div class="kt"><div class="kh"><div><h2>Çekim şekli</h2><small>Link ' + P.kanal.link + ' · sanal POS ' + P.kanal.sanal + '</small></div></div>' + dagilim(P.taksit, toplamT, false, true) + '</div>' +
        '<div class="kt"><div class="kh"><div><h2>Personel sıralaması</h2><small>En çok tahsilat yapanlar</small></div>' + (y('kullanici_analiz') ? '<a href="#analiz">Analiz</a>' : '') + '</div>' + (P.personel ? (P.personel.length ? P.personel.map(function (x, i) { return '<div class="ld"><span class="av' + (i === 0 ? ' b1' : '') + '">' + harf(x.ad) + '</span><div><b>' + h(x.ad) + '</b><small>' + x.adet + ' başarılı · ' + x.link + ' link</small></div><span class="sg">' + tlk(x.ciro) + '</span></div>'; }).join('') : '<div class="bosk"><b>Henüz işlem yok</b></div>') : '<div class="bosk">Personel sıralaması için analiz yetkisi gerekir.</div>') + '</div></div>' +
        '<div class="k2"><div class="kt"><div class="kh"><div><h2>Açık ödeme linkleri</h2><small>Müşterinin ödemesi bekleniyor</small></div><a href="#tahsilatlar">Tümü</a></div>' + tablo(P.acik, true, '<b>Açık link yok</b>Bekleyen ödeme bulunmuyor.') + '</div>' +
        '<div class="kt"><div class="kh"><div><h2>Son işlemler</h2><small>' + h(adlar[P.gun]) + '</small></div><a href="#tahsilatlar">Tümü</a></div>' + tablo(P.son, false, '<b>Henüz tahsilat yok</b>' + (hizli ? 'İlk ödeme linkini oluşturun.' : '')) + '</div></div></div>';
      grafik($('#cz'), P.seri);
      $$('[data-gun]', IC).forEach(function (b) { b.addEventListener('click', function () { PANO_GUN = +b.dataset.gun; SAYFALAR.ozet(); }); });
      tBagla();
    });
  };
  function grafik(kok, S) {
    var W = 760, H = 260, pl = 64, pr = 12, pt = 14, pb = 30, en = Math.max.apply(null, S.map(function (x) { return x.ciro; }).concat([0]));
    var adim = function (v) { var p = Math.pow(10, Math.floor(Math.log10(v || 1))), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }, ust = en ? adim(en / 4) * 4 : 1000;
    var X = function (i) { return pl + (S.length < 2 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (S.length - 1)); }, Yy = function (v) { return pt + (H - pt - pb) * (1 - v / ust); };
    var g = '';
    for (var k = 0; k <= 4; k++) { var v = ust * k / 4, yy = Yy(v); g += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + yy + '" y2="' + yy + '" stroke="#eef0f3"/><text x="' + (pl - 10) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="11" fill="#98a2b3">' + h(tlk(v).replace(' TL', '')) + '</text>'; }
    var her = Math.max(1, Math.ceil(S.length / 8));
    S.forEach(function (x, i) { if ((i % her === 0 && S.length - 1 - i >= her / 2) || i === S.length - 1) g += '<text x="' + X(i) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="#98a2b3">' + h(x.g.slice(8, 10) + '.' + x.g.slice(5, 7)) + '</text>'; });
    var yol = S.map(function (x, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Yy(x.ciro).toFixed(1); }).join(' ');
    var alan = yol + ' L' + X(S.length - 1).toFixed(1) + ' ' + Yy(0) + ' L' + X(0).toFixed(1) + ' ' + Yy(0) + ' Z';
    g += '<defs><linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#1f8a45" stop-opacity=".28"/><stop offset="1" stop-color="#1f8a45" stop-opacity="0"/></linearGradient></defs><path d="' + alan + '" fill="url(#ga)"/><path d="' + yol + '" fill="none" stroke="#1d7a3c" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>';
    S.forEach(function (x, i) { if (x.ciro) g += '<circle cx="' + X(i) + '" cy="' + Yy(x.ciro) + '" r="3.4" fill="#fff" stroke="#1d7a3c" stroke-width="2"/>'; });
    var gen = (W - pl - pr) / Math.max(1, S.length - 1);
    S.forEach(function (x, i) { g += '<rect data-i="' + i + '" x="' + (X(i) - gen / 2) + '" y="' + pt + '" width="' + gen + '" height="' + (H - pt - pb) + '" fill="transparent"/>'; });
    kok.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Günlük tahsilat grafiği">' + g + '</svg><div class="tt" hidden></div>';
    var tt = $('.tt', kok), sv = $('svg', kok);
    $$('rect[data-i]', kok).forEach(function (r) { r.addEventListener('mouseenter', function () { var x = S[+r.dataset.i], b = sv.getBoundingClientRect(), kb = kok.getBoundingClientRect(); tt.hidden = false; tt.innerHTML = '<b>' + tl(x.ciro) + '</b>' + h(x.g.split('-').reverse().join('.')) + ' · ' + x.adet + ' işlem'; tt.style.left = (b.left - kb.left + X(+r.dataset.i) / W * b.width) + 'px'; tt.style.top = (b.top - kb.top + Yy(x.ciro) / H * b.height) + 'px'; }); });
    sv.addEventListener('mouseleave', function () { tt.hidden = true; });
  }
  function kpi(ad, d, alt, ikon, ton) { return '<div class="kt kpi"><span>' + h(ad) + '</span>' + (ikon ? '<div class="ki ' + (ton || '') + '">' + ik2(ikon) + '</div>' : '') + '<b>' + h(d) + '</b><small>' + (alt || '') + '</small></div>'; }
  function tBagla() { $$('[data-t]', IC).forEach(function (e) { e.addEventListener('click', function () { tahsilatDetay(e.dataset.t); }); }); }

  // ---------- Yeni tahsilat ----------
  SAYFALAR.yeni = function () {
    if (!BEN.markalar.length || !BEN.poslar.length) { IC.innerHTML = bas('Yeni tahsilat') + '<div class="kt bos"><b>Kullanabileceğiniz ' + (!BEN.markalar.length ? 'marka' : 'POS hesabı') + ' yok</b>' + (y('pos_yonet') ? 'POS hesaplarından bir hesap tanımlayıp açın.' : 'Yöneticinizden yetki isteyin.') + '</div>'; return; }
    var enCok = BEN.en_cok_taksit;
    IC.innerHTML = bas('Yeni tahsilat', 'Müşteriye özel ödeme linki oluşturun ya da kart bilgisini şimdi girin.') +
      '<form id="yf" class="k2" style="align-items:start" autocomplete="off"><div class="ızg"><div class="kt p"><h2>1 · Marka</h2><div class="sec" id="mk">' + BEN.markalar.map(function (m, i) { return '<label><input type="radio" name="marka" value="' + h(m.kod) + '"' + (i === 0 ? ' checked' : '') + '>' + (m.logo ? '<img src="' + h(m.logo) + '" alt="" style="height:20px;max-width:90px;object-fit:contain">' : '') + h(m.ad) + '</label>'; }).join('') + '</div></div>' +
      '<div class="kt p"><h2>2 · Tutar ve ödeme</h2><div class="sat"><label class="al"><span>Tutar (TL)</span><input class="gi" name="tutar" inputmode="decimal" placeholder="0,00" style="font-size:20px;font-weight:700;height:50px" required></label>' +
      '<label class="al"><span>POS hesabı</span><select class="gi" name="pos" id="ps"></select><small id="psn"></small></label>' +
      '<div class="al"><span>Çekim şekli</span><div class="cs" id="cs">' +
        '<label><input type="radio" name="vade" value="tek" checked><b>Tek çekim</b><small>Tutarın tamamı tek seferde</small></label>' +
        '<label data-tks><input type="radio" name="vade" value="pesin"><b>Peşin fiyatına taksit</b><small>Müşteri aynı tutarı taksitle öder; vade farkı firmada kalır</small></label>' +
        '<label data-tks><input type="radio" name="vade" value="vade"><b>Vade farklı taksit</b><small>Müşteri vade farkını öder; bankanın oranları otomatik gelir, isterseniz artırabilirsiniz</small></label>' +
        '<label data-tks><input type="radio" name="vade" value="ozel"><b>Taksite özel fiyat</b><small>Her taksit için müşterinin ödeyeceği toplamı yazarsınız</small></label></div><small id="tkn"></small></div>' +
      '<div class="al" id="tkl"><span>Müşteriye sunulacak taksitler</span><div id="tkr" style="display:grid;gap:6px"></div>' +
        '<label style="display:flex;gap:8px;align-items:center;margin-top:6px;font-size:13.5px"><input type="checkbox" id="tkTek" checked> Tek çekim de seçilebilsin (tutar: istenen tutar)</label>' +
        '<small>Yalnız işaretlediğiniz taksitler müşterinin ödeme sayfasında çıkar. Örn. yalnız 3 taksiti işaretlerseniz müşteri tek çekim ya da 3 taksit seçebilir. Yetkiniz: en çok ' + enCok + ' taksit.</small></div>' +
      '<div id="onz"></div></div></div></div>' +
      '<div class="ızg"><div class="kt p"><h2>3 · Müşteri</h2><div class="sat"><label class="al"><span>Ad soyad / firma unvanı</span><input class="gi" name="ad" maxlength="80" required></label><div class="sat2"><label class="al"><span>Cep telefonu</span><input class="gi" name="tel" inputmode="tel" placeholder="5XX XXX XX XX"></label><label class="al"><span>E-posta (isteğe bağlı)</span><input class="gi" name="eposta" type="email"></label></div>' +
      '<label class="al"><span>Açıklama (müşteri görür)</span><input class="gi" name="aciklama" maxlength="200" placeholder="Örn. 12 Aralık faturası"></label><div class="sat2"><label class="al"><span>İç referans (fatura/sipariş no)</span><input class="gi" name="referans" maxlength="60"></label><label class="al"><span>Link geçerliliği</span><select class="gi" name="sure_saat"><option value="24">24 saat</option><option value="48">2 gün</option><option value="72" selected>3 gün</option><option value="168">7 gün</option><option value="336">14 gün</option><option value="720">30 gün</option></select></label></div>' +
      '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="sms" checked> Linki müşterinin telefonuna SMS ile gönder</label></div></div>' +
      '<div class="kt p" style="display:grid;gap:10px">' + (y('link_olustur') ? '<button class="btn a" type="button" data-kanal="link" style="height:48px">Ödeme linki oluştur</button>' : '') + (y('tahsilat_yap') ? '<button class="btn" type="button" data-kanal="sanal" style="height:48px">Kart bilgisini şimdi gir (sanal POS)</button><small style="color:var(--ik)">Sanal POS ekranı yeni sekmede açılır; 3D şifresi müşterinin telefonuna gelir.</small>' : '') + '</div></div></form>';
    var f = $('#yf');
    function posDoldur() {
      var mk = (deger(f).marka), L = BEN.poslar.filter(function (p) { return p.markalar.indexOf('*') >= 0 || p.markalar.indexOf(mk) >= 0; });
      $('#ps').innerHTML = L.length ? L.map(function (p) { return '<option value="' + h(p.id) + '">' + h(p.ad) + ' · ' + h(SAG[p.saglayici] || p.saglayici) + (p.test ? ' (TEST)' : '') + '</option>'; }).join('') : '<option value="">Bu marka için POS yok</option>';
      taksitDoldur();
    }
    function secPos() { return BEN.poslar.find(function (x) { return x.id === $('#ps').value; }); }
    function izinliTaksit(p) { var L = p && p.taksit ? p.taksit : []; return L.filter(function (n) { return n >= 2 && n <= enCok; }); }
    function sayiOku(x) { return +String(x || '').replace(/\s|TL/gi, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.') || 0; }
    function taksitDoldur() {
      var p = secPos(), L = izinliTaksit(p), var_ = L.length > 0, onceki = {}, ayniPos = !!p && f.dataset.pos === p.id; f.dataset.pos = p ? p.id : '';
      $$('#tkr [data-n]', f).forEach(function (r) { if (ayniPos) onceki[r.dataset.n] = { c: $('input[type=checkbox]', r).checked, o: $('[data-o]', r).value, t: $('[data-t]', r).value }; });
      $$('[data-tks]', f).forEach(function (e) { e.hidden = !var_; });
      if (!var_) $('[name=vade][value=tek]', f).checked = true;
      $('#tkn').textContent = !p ? '' : enCok < 2 ? 'Hesabınızda taksit yetkisi yok; yalnız tek çekim yapılabilir.' : !L.length ? 'Bu POS hesabında taksit kapalı.' : '';
      $('#tkr').innerHTML = L.map(function (n) {
        var o = ((p.oranlar || []).find(function (x) { return +x.n === n; }) || {}).oran, k = onceki[n] || {};
        return '<div data-n="' + n + '" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:6px 10px;border:1px solid #e3e7ec;border-radius:10px"><label style="display:flex;gap:8px;align-items:center;min-width:100px;font-weight:600"><input type="checkbox"' + (k.c ? ' checked' : '') + '> ' + n + ' taksit</label>' +
          '<label data-ov style="display:flex;gap:6px;align-items:center;font-size:13px">Vade farkı %<input class="gi" data-o inputmode="decimal" style="width:80px;height:34px" value="' + h(k.o != null ? k.o : (o != null ? String(o).replace('.', ',') : '')) + '" placeholder="' + (o != null ? h(String(o).replace('.', ',')) : 'oran') + '"' + (o != null ? ' data-min="' + h(o) + '"' : '') + '><small style="color:var(--ik)">' + (o != null ? 'Banka oranı %' + h(String(o).replace('.', ',')) + ' (en az)' : 'Banka oranı tanımlı değil') + '</small></label>' +
          '<label data-tv style="display:flex;gap:6px;align-items:center;font-size:13px">Müşteri toplam öder (TL)<input class="gi" data-t inputmode="decimal" style="width:130px;height:34px" value="' + h(k.t || '') + '" placeholder="0,00"></label><small data-ay style="color:var(--ik)"></small></div>';
      }).join('');
      $$('#tkr input', f).forEach(function (e) { e.addEventListener('input', onizle); e.addEventListener('change', onizle); });
      $('#psn').textContent = p && p.test ? 'Test modunda: gerçek çekim yapılmaz.' : '';
      onizle();
    }
    function planAl(tutar) {
      var tur = deger(f).vade, L = [];
      $$('#tkr [data-n]', f).forEach(function (r) {
        if (!$('input[type=checkbox]', r).checked) return;
        var n = +r.dataset.n, oran = 0, top = tutar, ov = $('[data-o]', r).value, tv = $('[data-t]', r).value;
        if (tur === 'vade') { var mn = $('[data-o]', r).dataset.min; oran = String(ov).trim() === '' && mn != null ? +mn : sayiOku(ov); top = Math.round(tutar * (1 + oran / 100) * 100) / 100; }
        if (tur === 'ozel') { top = sayiOku(tv); oran = tutar ? Math.round((top / tutar - 1) * 10000) / 100 : 0; }
        L.push({ n: n, oran: oran, toplam: top, ham_o: ov, ham_t: tv });
      });
      return L;
    }
    function onizle() {
      var p = secPos(), v = deger(f), tutar = sayiOku(v.tutar), tur = v.vade, tk = tur !== 'tek';
      $('#tkl').hidden = !tk;
      $$('#tkr [data-ov]', f).forEach(function (e) { e.style.display = tur === 'vade' ? 'flex' : 'none'; });
      $$('#tkr [data-tv]', f).forEach(function (e) { e.style.display = tur === 'ozel' ? 'flex' : 'none'; });
      $$('#tkr [data-n]', f).forEach(function (r) { var n = +r.dataset.n, a = $('[data-ay]', r), c = $('input[type=checkbox]', r).checked, top = tur === 'vade' ? tutar * (1 + (String($('[data-o]', r).value).trim() === '' && $('[data-o]', r).dataset.min != null ? +$('[data-o]', r).dataset.min : sayiOku($('[data-o]', r).value)) / 100) : tur === 'ozel' ? sayiOku($('[data-t]', r).value) : tutar; a.textContent = c && tutar && top ? n + ' × ' + tl(Math.round(top / n * 100) / 100) : ''; });
      if (!p) { $('#onz').innerHTML = ''; return; }
      var P = tk ? planAl(tutar) : [], L = (!tk || $('#tkTek').checked ? [{ n: 1, oran: 0, toplam: tutar }] : []).concat(P);
      if (!L.length) { $('#onz').innerHTML = '<div class="onz"><div class="onzb">En az bir seçenek işaretleyin.</div></div>'; return; }
      $('#onz').innerHTML = '<div class="onz"><div class="onzb">Müşterinin ödeme sayfasında göreceği seçenekler</div><table class="tb"><thead><tr><th>Seçenek</th><th class="sg">Aylık</th><th class="sg">Müşteri öder</th>' + (tk ? '<th class="sg">Fark</th>' : '') + '</tr></thead><tbody>' +
        L.map(function (o) { var top = o.toplam, fark = Math.round((top - tutar) * 100) / 100; return '<tr><td><b>' + (o.n === 1 ? 'Tek çekim' : o.n + ' taksit') + '</b></td><td class="sg">' + (tutar && top ? tl(top / o.n) : '-') + '</td><td class="sg"><b>' + (tutar && top ? tl(top) : '-') + '</b></td>' + (tk ? '<td class="sg">' + (o.n === 1 ? '-' : tur === 'pesin' ? '<span style="color:var(--sar)">Vade farkı firmada</span>' : (tutar && top ? (fark >= 0 ? '+' : '') + tl(fark) + ' · %' + String(o.oran).replace('.', ',') : '-')) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table></div>';
    }
    $$('[name=vade]', f).forEach(function (e) { e.addEventListener('change', onizle); }); $('#tkTek').addEventListener('change', onizle); $('[name=tutar]', f).addEventListener('input', onizle);
    $$('[name="marka"]', f).forEach(function (e) { e.addEventListener('change', posDoldur); }); $('#ps').addEventListener('change', taksitDoldur); posDoldur();
    $$('[data-kanal]', f).forEach(function (b) {
      b.addEventListener('click', function () {
        var v = deger(f); v.kanal = b.dataset.kanal; var tutarS = sayiOku(v.tutar); v.tutar = String(tutarS); v.plan_tur = v.vade; v.vade = undefined; v.taksit_en_cok = undefined; if (v.plan_tur !== 'tek') { v.plan = planAl(tutarS).map(function (x) { return { n: x.n, oran: x.ham_o, toplam: x.ham_t }; }); v.plan_tek = $('#tkTek').checked; if (!v.plan.length) { bildir('Müşteriye sunulacak en az bir taksit işaretleyin.', true); return; } }
        b.disabled = true;
        api('/tahsilat', { body: v }).then(function (x) {
          b.disabled = false;
          if (v.kanal === 'sanal') { window.open(x.url, '_blank', 'noopener'); bildir(x.no + ' açıldı; sanal POS ekranı yeni sekmede.'); location.hash = '#tahsilatlar'; setTimeout(function () { tahsilatDetay(x.id); }, 300); return; }
          linkGoster(x, v);
        }, function (e) { b.disabled = false; hataGoster(e); });
      });
    });
  };
  function linkGoster(x, v) {
    var metin = (v.ad ? 'Sayın ' + v.ad + ', ' : '') + markaAd(v.marka) + ' ödemeniz için güvenli bağlantı: ' + x.url;
    modal({ baslik: 'Ödeme linki hazır · ' + x.no, govde: '<div class="sat">' + (x.sms ? '<div class="not' + (x.sms.ok ? '' : ' s') + '">' + (x.sms.ok ? 'Link SMS ile gönderildi.' : 'SMS gönderilemedi: ' + h(x.sms.hata)) + '</div>' : '') +
      '<label class="al"><span>Müşteriye özel link</span><div class="lnk"><input class="gi" readonly value="' + h(x.url) + '" id="lk"><button class="btn" id="kp">Kopyala</button></div></label>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(metin) + '">WhatsApp ile paylaş</a><a class="btn" target="_blank" rel="noopener" href="' + h(x.url) + '">Önizle</a><button class="btn" id="dt">Tahsilat detayı</button></div>' +
      '<small style="color:var(--ik)">Link yalnız bu müşteri ve tutar için geçerlidir; ödeme sonrası kendiliğinden kapanır.</small></div>', dugmeler: [{ ad: 'Yeni tahsilat', fn: function () { SAYFALAR.yeni(); } }, { ad: 'Tamam', sinif: 'a' }],
      acildi: function (k, kapat) { $('#kp', k).addEventListener('click', function () { kopyala(x.url); }); $('#dt', k).addEventListener('click', function () { kapat(); tahsilatDetay(x.id); }); } });
  }
  function kopyala(s) { (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(function () { bildir('Kopyalandı.'); }, function () { var i = document.createElement('textarea'); i.value = s; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); bildir('Kopyalandı.'); } catch (e) { bildir('Kopyalanamadı; elle seçin.', true); } i.remove(); }); }

  // ---------- Tahsilatlar ----------
  var FILTRE = { sayfa: 1 };
  SAYFALAR.tahsilatlar = function () {
    return kullanicilariAl().then(function () {
      var q = Object.keys(FILTRE).filter(function (k) { return FILTRE[k]; }).map(function (k) { return k + '=' + encodeURIComponent(FILTRE[k]); }).join('&');
      return api('/tahsilatlar?' + q).then(function (r) {
        var o = r.ozet, sel = function (ad, L, bos) { return '<select class="gi" name="' + ad + '"><option value="">' + bos + '</option>' + L.map(function (x) { return '<option value="' + h(x[0]) + '"' + (FILTRE[ad] === x[0] ? ' selected' : '') + '>' + h(x[1]) + '</option>'; }).join('') + '</select>'; };
        IC.innerHTML = bas('Tahsilatlar', o.adet + ' kayıt', y('rapor') ? '<a class="btn" href="#rapor">Rapor ve Excel</a>' : '') +
          '<div class="ızg"><div class="k4">' + kpi('Tahsil edilen', tlk(o.ciro), o.basarili + ' başarılı') + kpi('İade', tlk(o.iade), '') + kpi('Net', tlk(o.ciro - o.iade), '') + kpi('Bekleyen / başarısız', o.bekleyen, '') + '</div>' +
          '<div class="kt"><form class="flt" id="fl"><label class="al" style="flex:1;min-width:200px"><span>Ara</span><input class="gi" name="q" placeholder="Müşteri, tahsilat no ya da sipariş ref" value="' + h(FILTRE.q || '') + '"></label>' +
          '<label class="al"><span>Durum</span>' + sel('durum', [['basarili', 'Başarılı (tümü)']].concat(Object.keys(DURUM).map(function (k) { return [k, DURUM[k]]; })), 'Tümü') + '</label>' +
          '<label class="al"><span>Marka</span>' + sel('marka', BEN.markalar.map(function (m) { return [m.kod, m.ad]; }), 'Tümü') + '</label>' +
          '<label class="al"><span>Kanal</span>' + sel('kanal', [['link', 'Ödeme linki'], ['sanal', 'Sanal POS']], 'Tümü') + '</label>' +
          (BEN.kul.gorunum.kapsam !== 'kendi' && KULLAR && KULLAR.length ? '<label class="al"><span>Kullanıcı</span>' + sel('kul', KULLAR.map(function (k) { return [k.id, k.ad]; }), 'Herkes') + '</label>' : '') +
          '<label class="al"><span>Başlangıç</span><input class="gi" type="date" name="bas" value="' + h(FILTRE.bas || '') + '"></label><label class="al"><span>Bitiş</span><input class="gi" type="date" name="bit" value="' + h(FILTRE.bit || '') + '"></label>' +
          '<button class="btn a" style="height:38px">Filtrele</button>' + (q.replace('sayfa=1', '') ? '<button class="btn" type="button" id="tem" style="height:38px">Temizle</button>' : '') + '</form>' +
          (r.liste.length ? '<div class="ky"><table class="tb"><thead><tr><th>Tarih</th><th>Tahsilat no</th><th>Müşteri</th><th>Marka</th><th>POS</th>' + (KULLAR ? '<th>Kullanıcı</th>' : '') + '<th class="sg">Tutar</th><th class="sg">Çekilen</th><th>Taksit</th><th>Durum</th></tr></thead><tbody>' +
            r.liste.map(function (x) { return '<tr class="tk" data-t="' + h(x.id) + '"><td>' + h(tarih(x.ts, 1)) + '</td><td class="no">' + h(x.no) + '</td><td><b>' + h(x.a) + '</b>' + (x.e ? '<br><small style="color:var(--mav)">Kaynak: ' + h(x.e) + (x.r ? ' · ' + h(x.r) : '') + '</small>' : '') + '</td><td>' + h(markaAd(x.m)) + '</td><td>' + h(posAd(x.p)) + (x.kn === 'sanal' ? ' <small style="color:var(--sol)">· sanal</small>' : '') + '</td>' + (KULLAR ? '<td>' + h(kullaniciAd(x.k)) + '</td>' : '') + '<td class="sg">' + tl(x.tt) + '</td><td class="sg"><b>' + (x.c ? tl(x.c) : '-') + '</b>' + (x.i ? '<br><small style="color:var(--krm)">−' + tl(x.i) + '</small>' : '') + '</td><td>' + (x.n > 1 ? x.n + ' taksit' : 'Tek') + '</td><td>' + rozet(x.d) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
            (r.toplam_sayfa > 1 ? '<div style="display:flex;gap:8px;justify-content:flex-end;padding:12px"><button class="btn kc" id="on"' + (r.sayfa <= 1 ? ' disabled' : '') + '>‹ Önceki</button><span style="align-self:center">' + r.sayfa + ' / ' + r.toplam_sayfa + '</span><button class="btn kc" id="sn"' + (r.sayfa >= r.toplam_sayfa ? ' disabled' : '') + '>Sonraki ›</button></div>' : '')
            : '<div class="bos"><b>Kayıt bulunamadı</b>Filtreleri değiştirip yeniden deneyin.</div>') + '</div></div>';
        $('#fl').addEventListener('submit', function (e) { e.preventDefault(); FILTRE = deger(e.target); FILTRE.sayfa = 1; SAYFALAR.tahsilatlar(); });
        if ($('#tem')) $('#tem').addEventListener('click', function () { FILTRE = { sayfa: 1 }; SAYFALAR.tahsilatlar(); });
        if ($('#on')) { $('#on').addEventListener('click', function () { FILTRE.sayfa = r.sayfa - 1; SAYFALAR.tahsilatlar(); }); $('#sn').addEventListener('click', function () { FILTRE.sayfa = r.sayfa + 1; SAYFALAR.tahsilatlar(); }); }
        tBagla();
      });
    });
  };
  SAYFALAR.t = function (p) { return SAYFALAR.tahsilatlar().then(function () { if (p[0]) tahsilatDetay(p[0]); }); };

  // ---------- Tahsilat detayı ----------
  function tahsilatDetay(id) {
    return api('/tahsilat/' + id).then(function (r) {
      var t = r.t, o = t.odeme, z = r.izin, kalan = Math.round(((t.cekilen || 0) - (t.iade_toplam || 0)) * 100) / 100;
      var bekl = (t.iadeler || []).filter(function (i) { return i.durum === 'onay_bekliyor'; })[0];
      var dl = function (L) { return '<dl class="dl">' + L.filter(Boolean).map(function (x) { return '<dt>' + h(x[0]) + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>'; };
      var IADE_D = { onay_bekliyor: 'Onay bekliyor', tamam: 'Tamamlandı', reddedildi: 'Reddedildi', basarisiz: 'Banka reddetti', belirsiz: 'Sonuç belirsiz — POS panelinden kontrol edin' };
      var g = '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:16px;flex-wrap:wrap"><div><div style="font-size:28px;font-weight:800;letter-spacing:-.02em">' + tl(t.cekilen || t.tutar) + '</div><div style="color:var(--ik)">' + h(t.musteri.ad) + ' · ' + h(t.marka_ad) + '</div></div>' + rozet(t.durum) + '</div>' +
        (bekl ? '<div class="not s" style="margin-bottom:14px"><b>' + (bekl.tur === 'iptal' ? 'İptal' : 'İade') + ' talebi onay bekliyor:</b> ' + tl(bekl.tutar) + ' · ' + h(bekl.sebep) + ' · talep eden ' + h(bekl.talep.ad) + '</div>' : '') +
        '<div class="k2" style="gap:20px"><div><h2 style="font-size:14px;margin:0 0 10px">Tahsilat</h2>' + dl([['Tahsilat no', '<span class="no">' + h(t.no) + '</span>'], ['Oluşturan', h(r.olusturan.ad) + (t.entegrasyon ? ' <span class="rz d3d">Entegrasyon</span>' : '')], t.entegrasyon ? ['Kaynak', h(t.entegrasyon.ad) + ' · sipariş <span class="no">' + h(t.entegrasyon.ref) + '</span>'] : null, ['Oluşturma', h(tarih(t.t))], ['Kanal', t.kanal === 'sanal' ? 'Sanal POS (personel)' : 'Ödeme linki'], ['POS', h(t.pos_ad)], ['İstenen tutar', tl(t.tutar)], ['Çekim şekli', t.plan ? h({ pesin: 'Peşin fiyatına taksit', vade: 'Vade farklı taksit', ozel: 'Taksite özel fiyat' }[t.plan.tur] || 'Taksitli') + '<br><small>' + (t.plan.tek === false ? '' : 'Tek çekim ' + tl(t.tutar) + ' · ') + t.plan.secenekler.map(function (x) { return x.n + ' taksit ' + tl(x.toplam); }).join(' · ') + '</small>' : t.taksit_en_cok > 1 ? 'En çok ' + t.taksit_en_cok + ' taksit · ' + (t.vade === 'firma' ? 'peşin fiyatına' : 'vade farkı müşteriye') : 'Tek çekim'], t.aciklama ? ['Açıklama', h(t.aciklama)] : null, t.referans ? ['Referans', h(t.referans)] : null, t.link_son && !o ? ['Link son geçerlilik', h(tarih(t.link_son))] : null]) + '</div>' +
        '<div><h2 style="font-size:14px;margin:0 0 10px">' + (o ? 'Ödeme' : 'Müşteri') + '</h2>' + dl(o ? [['Ödeme tarihi', h(tarih(o.tarih))], ['Kart', h(o.kart || '-')], ['Taksit', o.taksit > 1 ? o.taksit + ' taksit' : 'Tek çekim'], t.vade_farki ? ['Vade farkı', tl(t.vade_farki)] : null, ['Onay kodu', h(o.onay || '-')], ['Referans', h(o.ref || '-')], ['İşlem no', '<span class="no">' + h(o.islemNo) + '</span>'], t.iade_toplam ? ['İade toplamı', '<span style="color:var(--krm)">' + tl(t.iade_toplam) + '</span>'] : null, ['Müşteri tel', h(t.musteri.tel || '-')]] : [['Ad', h(t.musteri.ad)], ['Telefon', h(t.musteri.tel || '-')], ['E-posta', h(t.musteri.eposta || '-')]]) + '</div></div>';
      if (t.denemeler && t.denemeler.length) g += '<h2 style="font-size:14px;margin:22px 0 8px">Ödeme denemeleri</h2><div class="ky"><table class="tb"><thead><tr><th>Zaman</th><th>İşlem no</th><th>Taksit</th><th class="sg">Tutar</th><th>Sonuç</th></tr></thead><tbody>' + t.denemeler.slice().reverse().map(function (d) { return '<tr><td>' + h(tarih(d.t, 1)) + '</td><td class="no">' + h(d.islemNo) + '</td><td>' + (d.taksit > 1 ? d.taksit : 'Tek') + '</td><td class="sg">' + tl(d.tutar) + '</td><td>' + h(d.mesaj || d.durum) + (d.kod ? ' <small>(' + h(d.kod) + ')</small>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
      if (t.iadeler && t.iadeler.length) g += '<h2 style="font-size:14px;margin:22px 0 8px">İade ve iptal</h2><div class="ky"><table class="tb"><thead><tr><th>Talep</th><th>Tür</th><th class="sg">Tutar</th><th>Sebep</th><th>Onay</th><th>Durum</th></tr></thead><tbody>' + t.iadeler.map(function (i) { return '<tr><td>' + h(i.talep.ad) + '<br><small>' + h(tarih(i.talep.t, 1)) + '</small></td><td>' + (i.tur === 'iptal' ? 'İptal' : 'İade') + '</td><td class="sg">' + tl(i.tutar) + '</td><td>' + h(i.sebep) + '</td><td>' + (i.karar ? h(i.karar.ad) : '-') + '</td><td>' + h(IADE_D[i.durum] || i.durum) + (i.sonuc && i.sonuc.mesaj ? '<br><small>' + h(i.sonuc.mesaj) + '</small>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
      g += '<h2 style="font-size:14px;margin:22px 0 10px">Geçmiş</h2><ul class="zc">' + (t.gecmis || []).slice().reverse().map(function (x) { return '<li><b>' + h(x.olay) + '</b><small>' + h(tarih(x.t)) + ' · ' + h(x.kim) + '</small>' + (x.detay ? '<p>' + h(x.detay) + '</p>' : '') + '</li>'; }).join('') + '</ul>';
      g += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px;padding-top:16px;border-top:1px solid var(--ci)" id="eyl">' +
        (r.slip_url ? '<a class="btn a kc" target="_blank" rel="noopener" href="' + h(r.slip_url) + '">Tahsilat belgesi (A4)</a><a class="btn kc" target="_blank" rel="noopener" href="' + h(r.slip_url) + '?bicim=80">80 mm slip</a><button class="btn kc" data-e="slipkop">Belge linkini kopyala</button>' : '') +
        (t.link_url && ['bekliyor', 'basarisiz', '3d'].indexOf(t.durum) >= 0 ? '<button class="btn kc" data-e="lkop">Ödeme linkini kopyala</button>' : '') +
        (z.sms ? '<button class="btn kc" data-e="sms">Linki SMS ile gönder</button>' : '') +
        (z.sorgu ? '<button class="btn kc" data-e="sorgu">Bankadan sorgula</button>' : '') +
        (z.iade && !bekl ? '<button class="btn kc k" data-e="iade">İade / iptal</button>' : '') +
        (bekl && z.onay && bekl.talep.id !== BEN.kul.id ? '<button class="btn kc a" data-e="onay">Talebi onayla</button><button class="btn kc k" data-e="red">Reddet</button>' : '') +
        (z.link_iptal ? '<button class="btn kc k" data-e="liptal">Linki iptal et</button>' : '') +
        '<button class="btn kc" data-e="not">Not ekle</button></div>';
      modal({ baslik: 'Tahsilat ' + t.no, govde: g, genis: true, acildi: function (k, kapat) {
        var yenile = function () { kapat(); tahsilatDetay(id); };
        var E = {
          slipkop: function () { kopyala(location.origin + r.slip_url); },
          lkop: function () { kopyala(location.origin + t.link_url); },
          sms: function () { api('/tahsilat/' + id + '/sms', { body: {} }).then(function () { bildir('SMS gönderildi.'); yenile(); }, hataGoster); },
          sorgu: function () { api('/tahsilat/' + id + '/sorgula', { body: {} }).then(function (x) { bildir(x.mesaj || 'Sorgulandı.'); yenile(); }, hataGoster); },
          iade: function () { iadeFormu(t, kalan, yenile); },
          onay: function () { kararFormu(t, bekl, true, yenile); },
          red: function () { kararFormu(t, bekl, false, yenile); },
          liptal: function () { modal({ baslik: 'Linki iptal et', govde: '<p style="margin-top:0">Müşteri bu linkle artık ödeme yapamaz.</p><label class="al"><span>Sebep</span><input class="gi" name="sebep" maxlength="200"></label>', dugmeler: [{ ad: 'Vazgeç' }, { ad: 'Linki iptal et', sinif: 'k', fn: function (m) { return api('/tahsilat/' + id + '/link-iptal', { body: deger(m) }).then(function () { bildir('Link iptal edildi.'); tahsilatDetay(id); }); } }] }); },
          not: function () { modal({ baslik: 'Not ekle', govde: '<label class="al"><span>Not (geçmişe kaydedilir)</span><textarea class="gi" name="metin" maxlength="400"></textarea></label>', dugmeler: [{ ad: 'Vazgeç' }, { ad: 'Kaydet', sinif: 'a', fn: function (m) { return api('/tahsilat/' + id + '/not', { body: deger(m) }).then(function () { tahsilatDetay(id); }); } }] }); },
        };
        $$('[data-e]', k).forEach(function (b) { b.addEventListener('click', function () { E[b.dataset.e](); }); });
      } });
    }, hataGoster);
  }
  function iadeFormu(t, kalan, sonra) {
    var limit = BEN.kul.iade.limit || 0;
    modal({ baslik: 'İade / iptal · ' + t.no, govde: '<div class="sat"><div class="not">İade edilebilir tutar: <b>' + tl(kalan) + '</b>. Ödeme bugün yapıldıysa ve tamamı iade ediliyorsa işlem <b>iptal</b> olarak gider (karta yansımaz); diğer durumlarda <b>iade</b> yapılır.</div>' +
      '<label class="al"><span>Tutar (TL)</span><input class="gi" name="tutar" inputmode="decimal" value="' + h(String(kalan).replace('.', ',')) + '"></label><label class="al"><span>Sebep</span><input class="gi" name="sebep" maxlength="200" placeholder="Örn. müşteri siparişi iptal etti"></label>' +
      '<small style="color:var(--ik)">' + (limit >= 1e9 ? 'Onaysız iade yetkiniz var.' : limit > 0 ? tl(limit) + ' üzerindeki iadeler ikinci bir yetkilinin onayına düşer.' : 'Talebiniz ikinci bir yetkilinin onayından sonra bankaya gönderilir.') + '</small></div>',
      dugmeler: [{ ad: 'Vazgeç' }, { ad: 'İadeyi başlat', sinif: 'k', fn: function (m) { var v = deger(m); v.tutar = String(v.tutar).replace(/\./g, '').replace(',', '.'); return api('/tahsilat/' + t.id + '/iade', { body: v }).then(function (x) { bildir(x.mesaj || (x.ok ? 'İade yapıldı.' : 'İşlem tamamlandı.')); sonra(); }); } }] });
  }
  function kararFormu(t, i, onay, sonra) {
    modal({ baslik: (onay ? 'İade talebini onayla' : 'İade talebini reddet') + ' · ' + t.no, govde: '<div class="sat"><dl class="dl"><dt>Tutar</dt><dd>' + tl(i.tutar) + '</dd><dt>Tür</dt><dd>' + (i.tur === 'iptal' ? 'İptal' : 'İade') + '</dd><dt>Sebep</dt><dd>' + h(i.sebep) + '</dd><dt>Talep eden</dt><dd>' + h(i.talep.ad) + '</dd></dl>' + (onay ? '<div class="not s">Onayladığınızda iade hemen bankaya gönderilir.</div>' : '') + '<label class="al"><span>Not</span><input class="gi" name="not" maxlength="200"></label></div>',
      dugmeler: [{ ad: 'Vazgeç' }, { ad: onay ? 'Onayla ve iade et' : 'Reddet', sinif: onay ? 'a' : 'k', fn: function (m) { return api('/tahsilat/' + t.id + '/iade-karar', { body: { iade: i.id, onay: onay, not: deger(m).not } }).then(function (x) { bildir(onay ? (x.mesaj || 'İade yapıldı.') : 'Talep reddedildi.'); onaySay(); sonra(); }); } }] });
  }

  // ---------- Onaylar ----------
  function onaySay() { if (!y('iade_onay')) return; api('/onaylar').then(function (x) { ONAY_SAYI = x.liste.filter(function (z) { return !z.kendi; }).length; menuCiz(); }, function () {}); }
  SAYFALAR.onaylar = function () {
    return api('/onaylar').then(function (r) {
      ONAY_SAYI = r.liste.filter(function (z) { return !z.kendi; }).length; menuCiz();
      IC.innerHTML = bas('Onay bekleyen iadeler', 'Çift onay: talebi başlatan kişi kendi talebini onaylayamaz.') + '<div class="kt">' + (r.liste.length ? '<div class="ky"><table class="tb"><thead><tr><th>Tahsilat</th><th>Müşteri</th><th class="sg">Çekilen</th><th class="sg">İade</th><th>Sebep</th><th>Talep eden</th><th></th></tr></thead><tbody>' +
        r.liste.map(function (x, n) { return '<tr><td class="no">' + h(x.no) + '</td><td>' + h(x.musteri) + '</td><td class="sg">' + tl(x.cekilen) + '</td><td class="sg"><b>' + tl(x.iade.tutar) + '</b><br><small>' + (x.iade.tur === 'iptal' ? 'İptal' : 'İade') + '</small></td><td>' + h(x.iade.sebep) + '</td><td>' + h(x.iade.talep.ad) + '<br><small>' + h(tarih(x.iade.talep.t, 1)) + '</small></td><td class="sg">' + (x.kendi ? '<small style="color:var(--sol)">Sizin talebiniz</small>' : '<button class="btn kc a" data-o="' + n + '">Onayla</button> <button class="btn kc k" data-r="' + n + '">Reddet</button>') + ' <button class="btn kc" data-t="' + h(x.id) + '">Detay</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="bos"><b>Onay bekleyen talep yok</b>Yeni talepler burada görünür.</div>') + '</div>';
      $$('[data-o],[data-r]', IC).forEach(function (b) { b.addEventListener('click', function () { var x = r.liste[+(b.dataset.o || b.dataset.r)]; kararFormu({ id: x.id, no: x.no }, x.iade, !!b.dataset.o, SAYFALAR.onaylar); }); });
      tBagla();
    });
  };

  // ---------- Kullanıcı analizi ----------
  var AGUN = 30;
  function cubuk(L, deg, etiket) { var en = Math.max.apply(null, L.map(deg).concat([1])); return '<div class="cub">' + (L.length ? L.map(function (x) { return '<div><span title="' + h(x.ad) + '">' + h(x.ad) + '</span><i style="width:' + Math.max(1, deg(x) / en * 100) + '%"></i><span>' + etiket(x) + '</span></div>'; }).join('') : '<small style="color:var(--sol)">Veri yok</small>') + '</div>'; }
  function gunSecici() { return '<select class="gi" id="gs" style="height:38px;width:auto">' + [[7, 'Son 7 gün'], [30, 'Son 30 gün'], [90, 'Son 90 gün'], [365, 'Son 1 yıl']].map(function (x) { return '<option value="' + x[0] + '"' + (AGUN === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>'; }
  SAYFALAR.analiz = function (p) {
    var hedef = p[0] || '';
    return api('/analiz?gun=' + AGUN + (hedef ? '&kul=' + hedef : '')).then(function (r) {
      if (!hedef) {
        IC.innerHTML = bas('Kullanıcı analizi', 'Hangi kullanıcı ne kadar tahsilat yaptı; satıra tıklayıp tüm hareketlerini görün.', gunSecici()) + '<div class="kt"><div class="ky"><table class="tb"><thead><tr><th>Kullanıcı</th><th>Rol</th><th class="sg">İşlem</th><th class="sg">Başarılı</th><th class="sg">Başarı</th><th class="sg">Tahsilat</th><th class="sg">İade</th><th class="sg">Net</th><th class="sg">Ortalama</th><th class="sg">Taksitli</th></tr></thead><tbody>' +
          r.kullanicilar.map(function (k) { return '<tr class="tk" data-k="' + h(k.id) + '"><td><b>' + h(k.ad) + '</b>' + (k.aktif ? '' : ' <span class="rz gri">Pasif</span>') + '</td><td>' + h(k.rol) + '</td><td class="sg">' + k.adet + '</td><td class="sg">' + k.basarili + '</td><td class="sg">%' + k.oran + '</td><td class="sg"><b>' + tl(k.ciro) + '</b></td><td class="sg">' + tl(k.iade) + '</td><td class="sg">' + tl(k.net) + '</td><td class="sg">' + tl(k.ortalama) + '</td><td class="sg">' + k.taksitli + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
        $$('[data-k]', IC).forEach(function (e) { e.addEventListener('click', function () { location.hash = '#analiz/' + e.dataset.k; }); });
      } else {
        var o = r.ozet, k = r.kullanici, en = Math.max.apply(null, r.gunluk.map(function (x) { return x.ciro; }).concat([1])), es = Math.max.apply(null, r.saat.map(function (x) { return x.adet; }).concat([1]));
        IC.innerHTML = bas(k.ad, h(k.rol_ad) + ' · ' + h(k.eposta) + ' · son giriş ' + h(tarih(k.son_giris)), '<select class="gi" id="ks" style="height:38px;width:auto">' + r.kullanicilar.map(function (x) { return '<option value="' + h(x.id) + '"' + (x.id === k.id ? ' selected' : '') + '>' + h(x.ad) + '</option>'; }).join('') + '</select>' + gunSecici() + '<a class="btn" href="#analiz">Tüm kullanıcılar</a>') +
          '<div class="ızg"><div class="k4">' + kpi('Tahsilat', tlk(o.ciro), o.basarili + ' başarılı / ' + o.adet + ' işlem') + kpi('Başarı oranı', '%' + o.oran, 'Link iptalleri hariç') + kpi('İade', tlk(o.iade), 'Net ' + tlk(o.net)) + kpi('Ortalama işlem', tlk(o.ortalama), o.taksitli + ' taksitli · ' + o.link + ' link') + '</div>' +
          '<div class="k2"><div class="kt p"><h2>Günlük tahsilat</h2><div class="grf">' + (r.gunluk.length ? r.gunluk.map(function (x) { return '<div title="' + h(x.gun + ': ' + tl(x.ciro) + ' · ' + x.adet + ' işlem') + '" style="height:' + Math.max(2, x.ciro / en * 100) + '%"></div>'; }).join('') : '') + '</div></div><div class="kt p"><h2>Saatlere göre işlem</h2><div class="grf">' + r.saat.map(function (x) { return '<div title="' + x.saat + ':00 · ' + x.adet + ' işlem" style="height:' + Math.max(2, x.adet / es * 100) + '%;opacity:' + (x.adet ? .85 : .2) + '"></div>'; }).join('') + '</div><div style="display:flex;justify-content:space-between;color:var(--sol);font-size:12px"><span>00</span><span>12</span><span>23</span></div></div></div>' +
          '<div class="k2">' + [['POS hesabına göre', r.pos], ['Markaya göre', r.marka], ['Duruma göre', r.durum], ['Taksite göre', r.taksit]].map(function (g) { return '<div class="kt p"><h2>' + g[0] + '</h2>' + cubuk(g[1], function (x) { return x.ciro || x.adet; }, function (x) { return tl(x.ciro) + ' · ' + x.adet; }) + '</div>'; }).join('') + '</div>' +
          '<div class="kt"><div class="sek" style="padding:0 12px;margin:0" id="sk"><button class="ak" data-s="i">Tahsilatları (' + r.islemler.length + ')</button><button data-s="h">Tüm hareketleri (' + r.hareket.length + ')</button><button data-s="d">İadeleri (' + r.iadeler.length + ')</button></div><div id="skg"></div></div></div>';
        var SK = {
          i: function () { return r.islemler.length ? '<div class="ky"><table class="tb"><thead><tr><th>Tarih</th><th>No</th><th>Müşteri</th><th>Marka</th><th>POS</th><th>Kanal</th><th class="sg">Çekilen</th><th>Taksit</th><th>Durum</th></tr></thead><tbody>' + r.islemler.map(function (x) { return '<tr class="tk" data-t="' + h(x.id) + '"><td>' + h(tarih(x.ts, 1)) + '</td><td class="no">' + h(x.no) + '</td><td>' + h(x.a) + '</td><td>' + h(markaAd(x.m)) + '</td><td>' + h(posAd(x.p)) + '</td><td>' + (x.kn === 'sanal' ? 'Sanal POS' : 'Link') + '</td><td class="sg">' + (x.c ? tl(x.c) : tl(x.tt)) + '</td><td>' + (x.n > 1 ? x.n : 'Tek') + '</td><td>' + rozet(x.d) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="bos">Bu dönemde tahsilat yok.</div>'; },
          h: function () { return r.hareket.length ? '<div style="padding:18px"><ul class="zc">' + r.hareket.map(function (d) { return '<li><b>' + h(olayAd(d.olay)) + '</b><small>' + h(tarih(d.t)) + ' · IP ' + h(d.ip || '-') + '</small>' + (olayDetay(d) ? '<p>' + h(olayDetay(d)) + '</p>' : '') + '</li>'; }).join('') + '</ul></div>' : '<div class="bos">Hareket kaydı yok.</div>'; },
          d: function () { return r.iadeler.length ? '<div class="ky"><table class="tb"><thead><tr><th>Tahsilat</th><th>Tür</th><th class="sg">Tutar</th><th>Sebep</th><th>Talep</th><th>Onay</th><th>Durum</th></tr></thead><tbody>' + r.iadeler.map(function (i) { return '<tr class="tk" data-t="' + h(i.id) + '"><td class="no">' + h(i.no) + '</td><td>' + (i.tur === 'iptal' ? 'İptal' : 'İade') + '</td><td class="sg">' + tl(i.tutar) + '</td><td>' + h(i.sebep) + '</td><td>' + h(i.talep.ad) + '</td><td>' + h(i.karar ? i.karar.ad : '-') + '</td><td>' + h(i.durum) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="bos">İade yok.</div>'; },
        };
        var sec = function (s) { $$('#sk button').forEach(function (b) { b.classList.toggle('ak', b.dataset.s === s); }); $('#skg').innerHTML = SK[s](); tBagla(); };
        $$('#sk button').forEach(function (b) { b.addEventListener('click', function () { sec(b.dataset.s); }); }); sec('i');
        $('#ks').addEventListener('change', function (e) { location.hash = '#analiz/' + e.target.value; });
      }
      $('#gs').addEventListener('change', function (e) { AGUN = +e.target.value; SAYFALAR.analiz(p); });
    });
  };
  var OLAY = { giris: 'Giriş yaptı', giris_hatali: 'Hatalı giriş denemesi', kurulum: 'Sistem kurulumu', sifre_degisti: 'Şifresini değiştirdi', '2fa_acildi': 'İki adımlı doğrulamayı açtı', '2fa_kapandi': 'İki adımlı doğrulamayı kapattı', sanal_pos: 'Sanal POS tahsilatı açtı', link_olustur: 'Ödeme linki oluşturdu', link_iptal: 'Linki iptal etti', iade_talep: 'İade talebi açtı', iade: 'İade yaptı', iptal: 'İptal yaptı', iade_red: 'İade talebini reddetti', tahsilat_odendi: 'Tahsilat ödendi', kullanici_ekle: 'Kullanıcı ekledi', kullanici_guncelle: 'Kullanıcı yetkilerini değiştirdi', kullanici_sifre_sifirla: 'Kullanıcı şifresini sıfırladı', kullanici_oturum_kapat: 'Kullanıcının oturumlarını kapattı', kullanici_2fa_sifirla: 'Kullanıcının 2 adımlı doğrulamasını sıfırladı', pos_guncelle: 'POS ayarını değiştirdi', pos_test: 'POS bağlantı testi', marka_guncelle: 'Marka ayarını değiştirdi', ayar_guncelle: 'Genel ayarları değiştirdi', rapor_excel: 'Excel raporu indirdi' };
  function olayAd(o) { return OLAY[o] || o; }
  function olayDetay(d) { var L = []; if (d.no) L.push(d.no); if (d.tutar) L.push(tl(d.tutar)); if (d.pos) L.push(posAd(d.pos)); if (d.marka) L.push(markaAd(d.marka)); if (d.hedef_ad) L.push(d.hedef_ad); if (d.eposta) L.push(d.eposta); if (d.ok === false) L.push('başarısız'); if (d.alanlar) L.push(d.alanlar); return L.join(' · '); }

  // ---------- Raporlar ----------
  var RAP = { bas: gun(Date.now() - 29 * 864e5), bit: gun(Date.now()), grup: 'g' };
  SAYFALAR.rapor = function () {
    var q = 'bas=' + RAP.bas + '&bit=' + RAP.bit + '&grup=' + RAP.grup;
    return api('/rapor?' + q).then(function (r) {
      var G = { g: 'Gün', k: 'Kullanıcı', p: 'POS', m: 'Marka' }, tp = r.toplam;
      IC.innerHTML = bas('Raporlar', 'Seçilen dönemde tahsilat, iade ve net tutarlar', '<button class="btn a" id="xl">Excel indir</button>') +
        '<div class="ızg"><div class="kt"><form class="flt" id="rf"><label class="al"><span>Başlangıç</span><input class="gi" type="date" name="bas" value="' + RAP.bas + '"></label><label class="al"><span>Bitiş</span><input class="gi" type="date" name="bit" value="' + RAP.bit + '"></label><label class="al"><span>Gruplama</span><select class="gi" name="grup">' + Object.keys(G).map(function (k) { return '<option value="' + k + '"' + (RAP.grup === k ? ' selected' : '') + '>' + G[k] + 'e göre</option>'; }).join('').replace('Güne göree', 'Güne göre') + '</select></label><button class="btn a" style="height:38px">Göster</button></form>' +
        '<div class="k4" style="padding:14px">' + kpi('İşlem', tp.adet, tp.basarili + ' başarılı') + kpi('Tahsilat', tlk(tp.ciro), '') + kpi('İade', tlk(tp.iade), '') + kpi('Net', tlk(tp.net), '') + '</div>' +
        (r.satir.length ? '<div class="ky"><table class="tb"><thead><tr><th>' + G[r.grup] + '</th><th class="sg">İşlem</th><th class="sg">Başarılı</th><th class="sg">Tahsilat</th><th class="sg">İade</th><th class="sg">Net</th><th class="sg">Taksitli</th></tr></thead><tbody>' + r.satir.map(function (s) { return '<tr><td><b>' + h(r.grup === 'g' ? s.ad.split('-').reverse().join('.') : s.ad) + '</b></td><td class="sg">' + s.adet + '</td><td class="sg">' + s.basarili + '</td><td class="sg">' + tl(s.ciro) + '</td><td class="sg">' + tl(s.iade) + '</td><td class="sg"><b>' + tl(s.net) + '</b></td><td class="sg">' + s.taksitli + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="bos"><b>Bu dönemde kayıt yok</b></div>') + '</div></div>';
      $('#rf').addEventListener('submit', function (e) { e.preventDefault(); RAP = deger(e.target); SAYFALAR.rapor(); });
      $('#xl').addEventListener('click', function (e) { var b = e.currentTarget; b.disabled = true; api('/rapor.xlsx?' + q, { blob: true }).then(function (bl) { b.disabled = false; var a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = 'tahsilat-raporu-' + RAP.bas + '_' + RAP.bit + '.xlsx'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }, function (er) { b.disabled = false; hataGoster(er); }); });
    });
  };

  // ---------- Denetim ----------
  SAYFALAR.denetim = function () {
    var L = [], c = null, hedef = '';
    function yukle(ek) { return api('/denetim?' + (hedef ? 'kul=' + hedef + '&' : '') + (ek && c ? 'c=' + encodeURIComponent(c) : '')).then(function (r) { L = ek ? L.concat(r.liste) : r.liste; c = r.sonraki; ciz(); }); }
    function ciz() {
      IC.innerHTML = bas('Denetim kaydı', 'Giriş, tahsilat, iade, yetki ve ayar değişikliklerinin tamamı. Kayıtlar 3 yıl saklanır.', KULLAR && KULLAR.length ? '<select class="gi" id="dk" style="height:38px;width:auto"><option value="">Tüm kullanıcılar</option>' + KULLAR.map(function (k) { return '<option value="' + h(k.id) + '"' + (hedef === k.id ? ' selected' : '') + '>' + h(k.ad) + '</option>'; }).join('') + '</select>' : '') +
        '<div class="kt">' + (L.length ? '<div class="ky"><table class="tb"><thead><tr><th>Zaman</th><th>Kullanıcı</th><th>Olay</th><th>Ayrıntı</th><th>IP</th></tr></thead><tbody>' + L.map(function (d) { return '<tr' + (d.tahsilat ? ' class="tk" data-t="' + h(d.tahsilat) + '"' : '') + '><td>' + h(tarih(d.t)) + '</td><td>' + h(d.ad) + '</td><td><b>' + h(olayAd(d.olay)) + '</b></td><td>' + h(olayDetay(d)) + '</td><td class="no">' + h(d.ip || '') + '</td></tr>'; }).join('') + '</tbody></table></div>' + (c ? '<div style="padding:12px;text-align:center"><button class="btn" id="dm">Daha eski kayıtlar</button></div>' : '') : '<div class="bos">Kayıt yok.</div>') + '</div>';
      if ($('#dk')) $('#dk').addEventListener('change', function (e) { hedef = e.target.value; yukle(false); });
      if ($('#dm')) $('#dm').addEventListener('click', function () { yukle(true); });
      tBagla();
    }
    return kullanicilariAl().then(function () { return yukle(false); });
  };

  // ---------- Kullanıcılar ----------
  SAYFALAR.kullanicilar = function () {
    KULLAR = null;
    return Promise.all([kullanicilariAl(), y('pos_yonet') ? api('/poslar').then(function (x) { return x.liste; }) : Promise.resolve(BEN.poslar)]).then(function (r) {
      var PL = r[1];
      IC.innerHTML = bas('Kullanıcılar ve yetkiler', 'Her kullanıcı için yetki, kullanabileceği POS ve marka, taksit ve tutar sınırları ayrı ayrı belirlenir.', '<button class="btn a" id="ke">+ Kullanıcı ekle</button>') +
        '<div class="kt"><div class="ky"><table class="tb"><thead><tr><th>Ad</th><th>Rol</th><th>POS</th><th>Taksit</th><th class="sg">İşlem limiti</th><th class="sg">Onaysız iade</th><th>2 adım</th><th>Son giriş</th><th>Durum</th></tr></thead><tbody>' +
        KULLAR.map(function (k) { return '<tr class="tk" data-ku="' + h(k.id) + '"><td><b>' + h(k.ad) + '</b>' + (k.sahip ? ' <span class="rz yes">Sahip</span>' : '') + '<br><small style="color:var(--sol)">' + h(k.eposta) + '</small></td><td>' + h(k.rol_ad) + '<br><small style="color:var(--sol)">' + k.yetkiler.length + ' yetki</small></td><td>' + (k.poslar.indexOf('*') >= 0 ? 'Tümü' : k.poslar.length ? h(k.poslar.map(function (p) { var x = PL.find(function (z) { return z.id === p; }); return x ? x.ad : p; }).join(', ')) : '<span style="color:var(--krm)">Yok</span>') + '</td><td>' + (k.taksit.izin ? 'En çok ' + k.taksit.en_cok : 'Yok') + '</td><td class="sg">' + (k.limit.islem ? tl(k.limit.islem) : 'Sınırsız') + '</td><td class="sg">' + (k.iade.limit >= 1e9 ? 'Sınırsız' : k.iade.limit ? tl(k.iade.limit) : 'Hep onaylı') + '</td><td>' + (k.iki_adim ? '<span class="rz yes">Açık</span>' : k.iki_adim_zorunlu ? '<span class="rz kontrol">Zorunlu, kurulmadı</span>' : '<span class="rz gri">Kapalı</span>') + '</td><td>' + h(tarih(k.son_giris, 1)) + '</td><td>' + (k.aktif ? '<span class="rz yes">Aktif</span>' : '<span class="rz gri">Pasif</span>') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
      $('#ke').addEventListener('click', function () { kullaniciFormu(null, PL); });
      $$('[data-ku]', IC).forEach(function (e) { e.addEventListener('click', function () { kullaniciFormu(KULLAR.find(function (k) { return k.id === e.dataset.ku; }), PL); }); });
    });
  };
  function kullaniciFormu(k, PL) {
    var yeni = !k; k = k || { ad: '', eposta: '', tel: '', rol: 'tahsilat', yetkiler: BEN.roller.tahsilat.yetkiler, poslar: [], markalar: [], taksit: BEN.roller.tahsilat.taksit, limit: BEN.roller.tahsilat.limit, iade: BEN.roller.tahsilat.iade, aktif: true, iki_adim_zorunlu: false };
    var gruplar = {}; BEN.yetki_katalog.forEach(function (x) { (gruplar[x.grup] = gruplar[x.grup] || []).push(x); });
    var gk = k.gorunum || (BEN.roller[k.rol] || {}).gorunum || { kapsam: 'kendi', kullanicilar: [], markalar: [] };
    var kendisi = !yeni && k.id === BEN.kul.id, ver = function (kod) { return BEN.kul.sahip || BEN.kul.yetkiler.indexOf(kod) >= 0; };
    var coklu = function (ad, L, sec) { var hep = sec.indexOf('*') >= 0; return '<div class="sec"><label><input type="checkbox" data-cok="1" name="' + ad + '" value="*"' + (hep ? ' checked' : '') + '><b>Tümü</b></label>' + L.map(function (x) { return '<label><input type="checkbox" data-cok="1" name="' + ad + '" value="' + h(x[0]) + '"' + (!hep && sec.indexOf(x[0]) >= 0 ? ' checked' : '') + '>' + h(x[1]) + '</label>'; }).join('') + '</div>'; };
    var g = '<form class="sat" autocomplete="off"><div class="sat2"><label class="al"><span>Ad soyad</span><input class="gi" name="ad" value="' + h(k.ad) + '" maxlength="80"></label><label class="al"><span>E-posta (giriş)</span><input class="gi" name="eposta" type="email" value="' + h(k.eposta) + '"' + (yeni ? '' : ' disabled') + '></label></div>' +
      '<div class="sat2"><label class="al"><span>Cep telefonu</span><input class="gi" name="tel" value="' + h(k.tel) + '"></label>' + (yeni ? '<label class="al"><span>İlk şifre</span><input class="gi" name="sifre" type="password" autocomplete="new-password"><small>En az 8 karakter, harf ve rakam.</small></label>' : '<label class="al"><span>Rol şablonu</span><select class="gi" name="rol" id="rl">' + rolSec(k.rol) + '</select></label>') + '</div>' +
      (yeni ? '<label class="al"><span>Rol şablonu</span><select class="gi" name="rol" id="rl">' + rolSec(k.rol) + '</select><small>Şablon seçince yetkiler ve sınırlar doldurulur; aşağıdan kişiye özel değiştirebilirsiniz.</small></label>' : '') +
      '<div><div class="al"><span>Yetkiler</span></div><div class="yk">' + Object.keys(gruplar).map(function (gr) { return '<div class="gb">' + h(gr) + '</div>' + gruplar[gr].map(function (x) { return '<label><input type="checkbox" data-cok="1" name="yetkiler" value="' + x.kod + '"' + (k.yetkiler.indexOf(x.kod) >= 0 ? ' checked' : '') + (ver(x.kod) ? '' : ' disabled') + '><span><b>' + h(x.ad) + '</b><small>' + h(x.aciklama) + '</small></span></label>'; }).join(''); }).join('') + '</div></div>' +
      '<div class="kt p" style="background:#fafbfc"><div class="al"><span>Hangi tahsilatları görebilir?</span></div><div class="cs" id="gk">' + Object.keys(BEN.kapsamlar).map(function (kp) { return '<label><input type="radio" name="gor_kapsam" value="' + kp + '"' + (gk.kapsam === kp ? ' checked' : '') + '><b>' + h(BEN.kapsamlar[kp]) + '</b><small>' + ({ kendi: 'Yalnız kendi oluşturduğu linkler ve çekimler', ozel: 'Kendi işlemleri + aşağıda seçtiğiniz kullanıcıların ve markaların işlemleri', tum: 'Sistemdeki bütün tahsilatlar' })[kp] + '</small></label>'; }).join('') + '</div>' +
        '<div id="gko"' + (gk.kapsam === 'ozel' ? '' : ' hidden') + ' style="margin-top:12px"><div class="al"><span>Görebileceği kullanıcıların işlemleri</span></div><div class="sec">' + (KULLAR || []).filter(function (u) { return yeni || u.id !== k.id; }).map(function (u) { return '<label><input type="checkbox" data-cok="1" name="gor_kul" value="' + h(u.id) + '"' + (gk.kullanicilar.indexOf(u.id) >= 0 ? ' checked' : '') + '>' + h(u.ad) + '</label>'; }).join('') + '</div>' +
        '<div class="al" style="margin-top:10px"><span>Görebileceği markaların tüm işlemleri</span></div><div class="sec">' + BEN.markalar.map(function (mm) { return '<label><input type="checkbox" data-cok="1" name="gor_marka" value="' + h(mm.kod) + '"' + (gk.markalar.indexOf(mm.kod) >= 0 ? ' checked' : '') + '>' + h(mm.ad) + '</label>'; }).join('') + '</div></div></div>' +
      '<div><div class="al"><span>Kullanabileceği POS hesapları</span></div>' + coklu('poslar', PL.map(function (p) { return [p.id, p.ad + ' · ' + (SAG[p.saglayici] || p.saglayici)]; }), k.poslar) + '</div>' +
      '<div><div class="al"><span>Adına tahsilat yapabileceği markalar</span></div>' + coklu('markalar', BEN.markalar.map(function (m) { return [m.kod, m.ad]; }), k.markalar) + '</div>' +
      '<div class="sat3"><label class="al"><span>Taksit yetkisi</span><select class="gi" name="taksit_izin"><option value="1"' + (k.taksit.izin ? ' selected' : '') + '>Var</option><option value="0"' + (k.taksit.izin ? '' : ' selected') + '>Yok (yalnız tek çekim)</option></select></label><label class="al"><span>En çok taksit</span><select class="gi" name="taksit_en_cok">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) { return '<option' + (k.taksit.en_cok === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label><label class="al"><span>Onaysız iade limiti (TL)</span><input class="gi" name="iade_limit" inputmode="decimal" value="' + (k.iade.limit >= 1e9 ? '' : k.iade.limit) + '" placeholder="Sınırsız"><small>0: her iade onaya düşer.</small></label></div>' +
      '<div class="sat2"><label class="al"><span>Tek işlem üst sınırı (TL)</span><input class="gi" name="limit_islem" inputmode="decimal" value="' + (k.limit.islem || '') + '" placeholder="Sınırsız"></label><label class="al"><span>Günlük toplam sınır (TL)</span><input class="gi" name="limit_gunluk" inputmode="decimal" value="' + (k.limit.gunluk || '') + '" placeholder="Sınırsız"></label></div>' +
      '<label style="display:flex;gap:8px"><input type="checkbox" name="iki_adim_zorunlu"' + (k.iki_adim_zorunlu ? ' checked' : '') + '> İki adımlı doğrulama zorunlu</label>' +
      '<label style="display:flex;gap:8px"><input type="checkbox" name="aktif"' + (k.aktif ? ' checked' : '') + (kendisi ? ' disabled' : '') + '> Hesap aktif</label>' +
      (yeni ? '' : '<div style="display:flex;gap:8px;flex-wrap:wrap;border-top:1px solid var(--ci);padding-top:14px"><button type="button" class="btn kc" data-ka="sifre">Şifre belirle</button><button type="button" class="btn kc" data-ka="oturum">Tüm oturumlarını kapat</button>' + (k.iki_adim ? '<button type="button" class="btn kc k" data-ka="2fa-sifirla">2 adımlı doğrulamayı sıfırla</button>' : '') + '</div>') + '</form>';
    modal({ baslik: yeni ? 'Kullanıcı ekle' : k.ad, govde: g, genis: true, acildi: function (m) {
      var rl = $('#rl', m); if (rl) rl.addEventListener('change', function () { var R = BEN.roller[rl.value]; if (!R) return; $$('[name="yetkiler"]', m).forEach(function (e) { if (!e.disabled) e.checked = R.yetkiler.indexOf(e.value) >= 0; }); $('[name="taksit_izin"]', m).value = R.taksit.izin ? '1' : '0'; $('[name="taksit_en_cok"]', m).value = String(R.taksit.en_cok); $('[name="iade_limit"]', m).value = R.iade.limit >= 1e9 ? '' : R.iade.limit; $('[name="limit_islem"]', m).value = R.limit.islem || ''; $('[name="limit_gunluk"]', m).value = R.limit.gunluk || ''; if (R.gorunum) { var gr = $('[name="gor_kapsam"][value="' + R.gorunum.kapsam + '"]', m); if (gr) { gr.checked = true; $('#gko', m).hidden = R.gorunum.kapsam !== 'ozel'; } } });
      $$('[name="gor_kapsam"]', m).forEach(function (e) { e.addEventListener('change', function () { $('#gko', m).hidden = e.value !== 'ozel'; }); });
      $$('[data-cok][value="*"]', m).forEach(function (e) { e.addEventListener('change', function () { if (e.checked) $$('[name="' + e.name + '"]', m).forEach(function (z) { if (z !== e) z.checked = false; }); }); });
      $$('[data-cok]:not([value="*"])', m).forEach(function (e) { if (e.name === 'yetkiler') return; e.addEventListener('change', function () { if (e.checked) $('[name="' + e.name + '"][value="*"]', m).checked = false; }); });
      $$('[data-ka]', m).forEach(function (b) { b.addEventListener('click', function () { var a = b.dataset.ka; if (a === 'sifre') { modal({ baslik: 'Şifre belirle · ' + k.ad, govde: '<label class="al"><span>Yeni şifre</span><input class="gi" type="password" name="sifre" autocomplete="new-password"><small>Kullanıcının açık oturumları kapanır.</small></label>', dugmeler: [{ ad: 'Vazgeç' }, { ad: 'Kaydet', sinif: 'a', fn: function (x) { return api('/kullanici/' + k.id + '/sifre', { body: deger(x) }).then(function () { bildir('Şifre değiştirildi.'); }); } }] }); return; } onayla(a === 'oturum' ? 'Oturumları kapat' : 'İki adımlı doğrulamayı sıfırla', a === 'oturum' ? h(k.ad) + ' tüm cihazlardan çıkış yapacak.' : h(k.ad) + ' bir sonraki girişte yeniden kurmalı.', 'Devam', true).then(function (ok) { if (ok) api('/kullanici/' + k.id + '/' + a, { body: {} }).then(function () { bildir('Yapıldı.'); SAYFALAR.kullanicilar(); }, hataGoster); }); }); });
    }, dugmeler: [{ ad: 'Vazgeç' }, { ad: yeni ? 'Kullanıcıyı ekle' : 'Kaydet', sinif: 'a', fn: function (m) {
      var v = deger($('form', m)), sayi = function (s) { return String(s || '').replace(/\./g, '').replace(',', '.') || '0'; };
      var b = { ad: v.ad, tel: v.tel, rol: v.rol, yetkiler: v.yetkiler || [], poslar: v.poslar || [], markalar: v.markalar || [], taksit: { izin: v.taksit_izin === '1', en_cok: v.taksit_en_cok }, limit: { islem: sayi(v.limit_islem), gunluk: sayi(v.limit_gunluk) }, iade: { limit: v.iade_limit === '' ? 1e9 : sayi(v.iade_limit) }, iki_adim_zorunlu: v.iki_adim_zorunlu, gorunum: { kapsam: v.gor_kapsam || 'kendi', kullanicilar: v.gor_kul || [], markalar: v.gor_marka || [] } };
      if (!kendisi) b.aktif = v.aktif; if (yeni) { b.eposta = v.eposta; b.sifre = v.sifre; } else b.id = k.id;
      if (!b.poslar.length) b.poslar = []; return api('/kullanici', { body: b }).then(function () { bildir(yeni ? 'Kullanıcı eklendi.' : 'Kaydedildi.'); SAYFALAR.kullanicilar(); });
    } }] });
  }
  function rolSec(s) { return Object.keys(BEN.roller).map(function (r) { return '<option value="' + r + '"' + (s === r ? ' selected' : '') + '>' + h(BEN.roller[r].ad) + '</option>'; }).join(''); }

  // ---------- POS hesapları ----------
  SAYFALAR.poslar = function () {
    return api('/poslar').then(function (r) {
      IC.innerHTML = bas('POS hesapları', 'Kart bilgisi her zaman bizim ödeme sayfamızda girilir; yalnız 3D şifre adımı bankanın ekranıdır.', '<button class="btn a" id="pe">+ POS hesabı ekle</button>') +
        (r.liste.length ? '<div class="k3">' + r.liste.map(function (p, i) { return '<div class="kt p" style="display:grid;gap:10px"><div style="display:flex;justify-content:space-between;gap:8px"><div><b style="font-size:15.5px">' + h(p.ad || p.saglayici_ad) + '</b><div style="color:var(--ik);font-size:13px">' + h(p.saglayici_ad) + '</div></div><div>' + (p.aktif ? '<span class="rz yes">Açık</span>' : '<span class="rz gri">Kapalı</span>') + (p.test ? ' <span class="rz kontrol">Test</span>' : '') + '</div></div>' +
          '<dl class="dl" style="font-size:13px"><dt>Taksit</dt><dd>' + (p.taksit.acik && p.taksit.secenekler.length ? p.taksit.secenekler.map(function (t) { return t.n; }).join(', ') + ' · vade ' + (p.taksit.vade === 'firma' ? 'firmada' : 'müşteride') : 'Kapalı') + '</dd><dt>Markalar</dt><dd>' + (p.markalar.indexOf('*') >= 0 ? 'Tümü' : h(p.markalar.map(markaAd).join(', '))) + '</dd><dt>Bilgiler</dt><dd>' + (p.hazir || !p.aktif && Object.values(p.kimlik).every(Boolean) ? 'Tamam' : '<span style="color:var(--sar)">Eksik</span>') + '</dd>' + (p.son_test ? '<dt>Son test</dt><dd>' + (p.son_test.uyari ? '⚠ ' : p.son_test.ok ? '✓ ' : '✕ ') + h(p.son_test.mesaj) + ' <small style="color:var(--sol)">' + h(tarih(p.son_test.t, 1)) + '</small></dd>' : '') + '</dl>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn kc" data-pd="' + i + '">Düzenle</button><button class="btn kc" data-pt="' + h(p.id) + '">Bağlantıyı test et</button>' + ((BEN.saglayicilar.find(function (s) { return s.kod === p.saglayici; }) || {}).oranApi ? '<button class="btn kc" data-por="' + h(p.id) + '">Taksit oranlarını getir</button>' : '') + '</div>' + (p.oran_kaynak ? '<small style="color:var(--ik);display:block;margin-top:6px">Taksit oranları ' + h(SAG[p.saglayici] || p.saglayici) + (p.saglayici === 'iyzico' ? '’dan' : '’den') + ' alındı: ' + h(tarih(p.oran_kaynak, 1)) + '</small>' : '') + '</div>'; }).join('') + '</div>' : '<div class="kt bos"><b>Henüz POS hesabı yok</b>Ziraat Katılım, Paratika, PayTR, Tami ya da iyzico hesabınızı ekleyin.</div>');
      $('#pe').addEventListener('click', function () { modal({ baslik: 'Sağlayıcı seçin', govde: '<div class="yk">' + BEN.saglayicilar.map(function (s) { return '<label><input type="radio" name="s" value="' + h(s.kod) + '"><span><b>' + h(s.ad) + '</b><small>' + h(s.tur) + (s.kartTarayicidan ? ' · kart bilgisi doğrudan sağlayıcıya gider' : ' · kart bilgisi sunucumuzdan geçer (saklanmaz)') + '</small></span></label>'; }).join('') + '</div>', dugmeler: [{ ad: 'Vazgeç' }, { ad: 'Devam', sinif: 'a', fn: function (m) { var s = deger(m).s; if (!s) { bildir('Sağlayıcı seçin.', true); return false; } setTimeout(function () { posFormu({ saglayici: s, ad: '', aktif: false, test: true, kimlik: {}, taksit: { acik: false, vade: 'musteri', secenekler: [] }, markalar: ['*'] }); }, 0); } }] }); });
      $$('[data-pd]', IC).forEach(function (b) { b.addEventListener('click', function () { posFormu(r.liste[+b.dataset.pd]); }); });
      $$('[data-por]', IC).forEach(function (b) { b.addEventListener('click', function () { b.disabled = true; api('/pos/' + b.dataset.por + '/oranlar', { body: {} }).then(function (x) { b.disabled = false; bildir('Taksit oranları alındı: ' + x.secenekler.map(function (o) { return o.n + ' taksit %' + String(o.oran).replace('.', ','); }).join(', ')); benYenile().then(SAYFALAR.poslar); }, function (e) { b.disabled = false; hataGoster(e); }); }); });
      $$('[data-pt]', IC).forEach(function (b) { b.addEventListener('click', function () { b.disabled = true; api('/pos/' + b.dataset.pt + '/test', { body: {} }).then(function (x) { b.disabled = false; bildir((x.uyari ? 'Kısmen çalışıyor: ' : x.ok ? 'Bağlantı başarılı: ' : 'Bağlantı kurulamadı: ') + (x.mesaj || ''), !x.ok || x.uyari); SAYFALAR.poslar(); }, function (e) { b.disabled = false; hataGoster(e); }); }); });
    });
  };
  function posFormu(p) {
    var S = BEN.saglayicilar.find(function (s) { return s.kod === p.saglayici; }), sec = {}; (p.taksit.secenekler || []).forEach(function (t) { sec[t.n] = t.oran; });
    var g = '<form class="sat" autocomplete="off"><div class="sat2"><label class="al"><span>Görünen ad</span><input class="gi" name="ad" value="' + h(p.ad || S.ad) + '" maxlength="60"></label><div class="al"><span>Durum</span><div class="sec"><label><input type="checkbox" name="aktif"' + (p.aktif ? ' checked' : '') + '> Açık</label><label><input type="checkbox" name="test"' + (p.test ? ' checked' : '') + '> Test modu</label></div></div></div>' +
      (S.not && S.not.length ? '<div class="not">' + S.not.map(h).join('<br>') + '</div>' : '') +
      '<div class="sat2">' + S.alanlar.map(function (f) { return '<label class="al"><span>' + h(f.etiket) + (f.zorunlu ? '' : ' (isteğe bağlı)') + '</span><input class="gi" name="k_' + h(f.ad) + '"' + (f.gizli ? ' type="password" autocomplete="new-password" placeholder="' + (p.kimlik[f.ad] ? '•••••• (kayıtlı; değiştirmek için yazın)' : '') + '"' : ' value="' + h(p.kimlik[f.ad] || '') + '"') + '></label>'; }).join('') + '</div>' +
      '<div class="kt p" style="background:#fafbfc"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><b>Taksit</b><div class="sec"><label><input type="checkbox" name="t_acik"' + (p.taksit.acik ? ' checked' : '') + '> Taksit açık</label><label><input type="radio" name="t_vade" value="musteri"' + (p.taksit.vade !== 'firma' ? ' checked' : '') + '> Vade farkı müşteriye</label><label><input type="radio" name="t_vade" value="firma"' + (p.taksit.vade === 'firma' ? ' checked' : '') + '> Vade farkı firmada</label></div></div>' +
      '<small style="color:var(--ik);display:block;margin:8px 0">Bankanızın/kuruluşunuzun izin verdiği taksitleri işaretleyin. Oran: müşteriye yansıtılacak vade farkı (%).</small><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px">' +
      [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (n) { return '<label style="display:flex;gap:6px;align-items:center;border:1px solid var(--ci);border-radius:9px;padding:6px 8px;background:#fff"><input type="checkbox" data-tn="' + n + '"' + (n in sec ? ' checked' : '') + '><b style="min-width:20px">' + n + '</b><input class="gi" data-to="' + n + '" value="' + (n in sec ? String(sec[n]).replace('.', ',') : '') + '" placeholder="%" style="height:30px;padding:0 6px"></label>'; }).join('') + '</div></div>' +
      '<div><div class="al"><span>Bu POS hangi markalar için kullanılabilir</span></div><div class="sec"><label><input type="checkbox" data-cok="1" name="markalar" value="*"' + (p.markalar.indexOf('*') >= 0 ? ' checked' : '') + '><b>Tümü</b></label>' + BEN.markalar.map(function (m) { return '<label><input type="checkbox" data-cok="1" name="markalar" value="' + h(m.kod) + '"' + (p.markalar.indexOf(m.kod) >= 0 ? ' checked' : '') + '>' + h(m.ad) + '</label>'; }).join('') + '</div></div></form>';
    modal({ baslik: (p.id ? '' : 'Yeni · ') + S.ad, govde: g, genis: true, dugmeler: [{ ad: 'Vazgeç' }, { ad: 'Kaydet', sinif: 'a', fn: function (m) {
      var v = deger($('form', m)), kimlik = {}; S.alanlar.forEach(function (f) { kimlik[f.ad] = v['k_' + f.ad]; });
      var secenekler = $$('[data-tn]', m).filter(function (e) { return e.checked; }).map(function (e) { return { n: +e.dataset.tn, oran: ($('[data-to="' + e.dataset.tn + '"]', m).value || '0').replace(',', '.') }; });
      return api('/pos', { body: { id: p.id, saglayici: p.saglayici, ad: v.ad, aktif: v.aktif, test: v.test, kimlik: kimlik, taksit: { acik: v.t_acik, vade: v.t_vade, secenekler: secenekler }, markalar: v.markalar || ['*'] } }).then(function (x) { bildir(x.uyari || 'POS kaydedildi.', !!x.uyari); benYenile().then(SAYFALAR.poslar); });
    } }] });
  }

  // ---------- Markalar ----------
  SAYFALAR.markalar = function () {
    return api('/markalar').then(function (r) {
      IC.innerHTML = bas('Markalar ve slip', 'Ödeme sayfası ve tahsilat belgesinde görünen logo, unvan ve iletişim bilgileri.', '<button class="btn" id="me">+ Marka ekle</button>') +
        '<div class="k2">' + r.liste.map(function (m, i) { var logo = m.logo_kv ? '/marka-logo/' + m.kod + '?v=' + (m.logo_surum || 1) : m.logo; return '<div class="kt p" style="display:grid;gap:12px;border-top:4px solid ' + h(m.renk || '#888') + '"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div style="height:46px;display:flex;align-items:center">' + (logo ? '<img src="' + h(logo) + '" alt="' + h(m.ad) + '" style="max-height:46px;max-width:200px">' : '<span class="rz kontrol">Logo yüklenmedi</span>') + '</div>' + (m.aktif === false ? '<span class="rz gri">Pasif</span>' : '<span class="rz yes">Aktif</span>') + '</div>' +
          '<dl class="dl" style="font-size:13px"><dt>Marka</dt><dd>' + h(m.ad) + '</dd><dt>Unvan</dt><dd>' + h(m.unvan || '-') + '</dd><dt>İletişim</dt><dd>' + h([m.tel, m.eposta, m.site].filter(Boolean).join(' · ') || '-') + '</dd><dt>Alt not</dt><dd>' + (m.kurulus_notu ? '“' + h(m.ad) + ' bir HasTürk Gübre kuruluşudur.”' : 'Yok') + '</dd></dl><div><button class="btn kc" data-md="' + i + '">Düzenle</button></div></div>'; }).join('') + '</div>';
      $$('[data-md]', IC).forEach(function (b) { b.addEventListener('click', function () { markaFormu(r.liste[+b.dataset.md]); }); });
      $('#me').addEventListener('click', function () { markaFormu({ kod: '', ad: '', renk: '#1d6b34', kurulus_notu: true, aktif: true, yeni: true }); });
    });
  };
  function markaFormu(m) {
    var logo = null, alan = function (ad, et, ek) { return '<label class="al"><span>' + et + '</span><input class="gi" name="' + ad + '" value="' + h(m[ad] || '') + '"' + (ek || '') + '></label>'; };
    modal({ baslik: m.yeni ? 'Marka ekle' : m.ad, genis: true, govde: '<form class="sat">' + (m.yeni ? alan('kod', 'Kısa kod (harf, rakam, tire)', ' maxlength="40"') : '') + '<div class="sat2">' + alan('ad', 'Marka adı') + alan('unvan', 'Ticari unvan') + '</div>' + alan('adres', 'Adres') + '<div class="sat3">' + alan('tel', 'Telefon') + alan('eposta', 'E-posta') + alan('site', 'Web sitesi') + '</div><div class="sat3">' + alan('vergi', 'Vergi dairesi / no') +
      '<label class="al"><span>Tema rengi</span><input class="gi" type="color" name="renk" value="' + h(m.renk || '#1d6b34') + '" style="padding:4px"></label><label class="al"><span>Logo (PNG/WEBP/JPEG, en çok 300 KB)</span><input class="gi" type="file" id="lg" accept="image/png,image/webp,image/jpeg" style="padding:8px"></label></div>' +
      '<div id="lo" style="min-height:10px"></div><label style="display:flex;gap:8px"><input type="checkbox" name="kurulus_notu"' + (m.kurulus_notu ? ' checked' : '') + '> Ödeme sayfası ve belgenin altında “… bir HasTürk Gübre kuruluşudur.” yazsın</label><label style="display:flex;gap:8px"><input type="checkbox" name="aktif"' + (m.aktif !== false ? ' checked' : '') + '> Aktif (yeni tahsilatlarda seçilebilir)</label></form>',
      acildi: function (k) { $('#lg', k).addEventListener('change', function (e) { var f = e.target.files[0]; if (!f) return; if (f.size > 300 * 1024) { bildir('Logo en çok 300 KB olabilir.', true); e.target.value = ''; return; } var r = new FileReader(); r.onload = function () { logo = r.result; $('#lo', k).innerHTML = '<img src="' + h(logo) + '" alt="" style="max-height:60px;border:1px solid var(--ci);border-radius:8px;padding:6px">'; }; r.readAsDataURL(f); }); },
      dugmeler: [{ ad: 'Vazgeç' }, { ad: 'Kaydet', sinif: 'a', fn: function (k) { var v = deger($('form', k)); if (!m.yeni) v.kod = m.kod; if (logo) v.logo = logo; return api('/marka', { body: v }).then(function () { bildir('Marka kaydedildi.'); benYenile().then(SAYFALAR.markalar); }); } }] });
  }

  // ---------- Ayarlar ----------
  SAYFALAR.ayarlar = function () {
    return api('/ayarlar').then(function (a) {
      IC.innerHTML = bas('SMS ve genel ayarlar') + '<form id="af" class="k2" style="align-items:start" autocomplete="off"><div class="ızg"><div class="kt p"><h2>NetGSM SMS hesabı</h2><div class="sat"><div class="sat2"><label class="al"><span>Kullanıcı adı (abone no)</span><input class="gi" name="sms_kullanici" value="' + h(a.sms.kullanici) + '"></label><label class="al"><span>Şifre</span><input class="gi" type="password" name="sms_sifre" autocomplete="new-password" placeholder="' + (a.sms.sifre_var ? '•••••• (kayıtlı)' : '') + '"></label></div><label class="al"><span>Gönderici başlığı</span><input class="gi" name="sms_baslik" value="' + h(a.sms.baslik) + '" maxlength="20"><small>NetGSM’de onaylı başlık.</small></label></div></div>' +
        '<div class="kt p"><h2>Tahsilat kuralları</h2><div class="sat"><label class="al"><span>Varsayılan link geçerliliği (saat)</span><input class="gi" name="link_sure_saat" inputmode="numeric" value="' + h(a.link_sure_saat) + '"></label><label style="display:flex;gap:8px"><input type="checkbox" name="iade_onay"' + (a.iade_onay !== false ? ' checked' : '') + '> Limit üstü iadelerde çift onay (önerilir)' + (BEN.kul.sahip ? '' : ' — yalnız sistem sahibi kapatabilir') + '</label><label style="display:flex;gap:8px"><input type="checkbox" name="slip_sms"' + (a.slip_sms !== false ? ' checked' : '') + '> Ödeme sonrası tahsilat belgesi linkini müşteriye SMS ile gönder</label><label style="display:flex;gap:8px"><input type="checkbox" name="iki_adim_herkes"' + (a.iki_adim_herkes ? ' checked' : '') + '> İki adımlı doğrulama tüm kullanıcılar için zorunlu (kapalıysa yalnız kullanıcı ayarında zorunlu işaretlenenler için)</label></div></div>' +
        '<div class="kt p"><h2>Bot doğrulaması (Cloudflare Turnstile)</h2><div class="sat"><div class="not">Anahtarları Cloudflare panelinde Turnstile bölümünden alın; alan adına bu sitenin adresini ekleyin. Açmadan önce aşağıdaki doğrulama bir kez denenir; böylece yanlış anahtar girişi kilitlemez.</div>' +
        '<label style="display:flex;gap:8px"><input type="checkbox" name="bot_acik"' + (a.bot.acik ? ' checked' : '') + '> Bot doğrulaması açık</label><label class="al"><span>Site anahtarı (site key)</span><input class="gi" name="bot_site" value="' + h(a.bot.site_key) + '" placeholder="0x4AAAA…"></label><label class="al"><span>Gizli anahtar (secret key)</span><input class="gi" type="password" name="bot_gizli" autocomplete="new-password" placeholder="' + (a.bot.gizli_var ? '•••••• (kayıtlı; değiştirmek için yazın)' : '') + '"></label>' +
        '<div><div class="al"><span>Hangi sayfalarda çalışsın</span></div><div class="sec">' + Object.keys(a.bot_yerleri).map(function (k) { return '<label><input type="checkbox" name="bot_' + k + '"' + (a.bot[k] ? ' checked' : '') + '> ' + h(a.bot_yerleri[k]) + '</label>'; }).join('') + '</div></div>' +
        '<div><button type="button" class="btn kc" id="btd">Doğrulamayı dene</button> <span id="btm" style="font-size:13px;color:var(--ik)"></span><div id="btw" style="margin-top:10px"></div></div></div></div></div>' +
        '<div class="ızg"><div class="kt p"><h2>SMS metinleri</h2><div class="sat"><label class="al"><span>Ödeme linki SMS’i</span><textarea class="gi" name="sb_link" maxlength="600">' + h(a.sms_sablon.link) + '</textarea></label><label class="al"><span>Tahsilat belgesi SMS’i</span><textarea class="gi" name="sb_slip" maxlength="600">' + h(a.sms_sablon.slip) + '</textarea></label><small style="color:var(--ik)">Kullanılabilir alanlar: {marka} {ad} {tutar} {link} {no}</small></div></div><div><button class="btn a" style="height:46px;width:100%">Ayarları kaydet</button></div></div></form>';
      var deneme = '';
      $('#btd').addEventListener('click', function () {
        var sk = $('[name=bot_site]').value.trim(); if (!sk) { bildir('Önce site anahtarını yazın.', true); return; }
        $('#btm').textContent = 'Yükleniyor…'; deneme = '';
        var ciz = function () { $('#btw').innerHTML = ''; try { window.turnstile.render('#btw', { sitekey: sk, language: 'tr', callback: function (t) { deneme = t; $('#btm').textContent = '✓ Doğrulama tamam; şimdi kaydedebilirsiniz.'; }, 'error-callback': function () { $('#btm').textContent = 'Site anahtarı bu alan adında çalışmadı.'; } }); $('#btm').textContent = ''; } catch (x) { $('#btm').textContent = 'Doğrulama yüklenemedi.'; } };
        if (window.turnstile) return ciz();
        var s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = ciz; s.onerror = function () { $('#btm').textContent = 'Cloudflare doğrulama betiği yüklenemedi.'; }; document.head.appendChild(s);
      });
      $('#af').addEventListener('submit', function (e) {
        e.preventDefault(); var v = deger(e.target), b = { link_sure_saat: v.link_sure_saat, slip_sms: v.slip_sms, iki_adim_herkes: v.iki_adim_herkes, sms: { kullanici: v.sms_kullanici, baslik: v.sms_baslik, sifre: v.sms_sifre }, sms_sablon: { link: v.sb_link, slip: v.sb_slip } };
        b.bot = { acik: v.bot_acik, site_key: v.bot_site, gizli: v.bot_gizli, deneme: deneme }; Object.keys(a.bot_yerleri).forEach(function (k) { b.bot[k] = v['bot_' + k]; });
        if (v.iade_onay || BEN.kul.sahip) b.iade_onay = v.iade_onay;
        api('/ayarlar', { body: b }).then(function () { bildir('Ayarlar kaydedildi.'); SAYFALAR.ayarlar(); }, hataGoster);
      });
    });
  };

  // ---------- Entegrasyonlar (API) ----------
  function anahtarGoster(ad, anahtar) {
    modal({ baslik: 'API anahtarı · ' + ad, govde: '<div class="sat"><div class="not s"><b>Bu anahtar yalnız şimdi gösterilir.</b> Kopyalayıp bayi sitesinin ayarına girin; kapattıktan sonra yeniden görüntülenemez (gerekirse yenileyebilirsiniz).</div><div class="lnk"><input class="gi" readonly id="eak" value="' + h(anahtar) + '"><button class="btn a" type="button" id="eakk">Kopyala</button></div><small style="color:var(--ik)">İstekler <code>Authorization: Bearer &lt;anahtar&gt;</code> başlığıyla gönderilir; dönüş ve bildirim imzaları bu anahtarla (HMAC-SHA256) atılır.</small></div>', dugmeler: [{ ad: 'Kopyaladım, kapat', sinif: 'a' }], acildi: function (k) { $('#eakk', k).addEventListener('click', function () { kopyala(anahtar); }); $('#eak', k).addEventListener('focus', function (e) { e.target.select(); }); } });
  }
  SAYFALAR.entegrasyonlar = function () {
    return api('/entegrasyonlar').then(function (r) {
      IC.innerHTML = bas('Entegrasyonlar (API)', 'Bayi sitesi gibi sistemler bu bağlantıyla sipariş tutarına özel ödeme linki açar; kart bilgisi yalnız bizim ödeme sayfamızda girilir, ödemeden sonra ödeyen kendiliğinden o siteye döner.', '<button class="btn a" id="ee">+ Entegrasyon ekle</button>') +
        (r.liste.length ? '<div class="k2">' + r.liste.map(function (e, i) { return '<div class="kt p" style="display:grid;gap:10px"><div style="display:flex;justify-content:space-between;gap:8px"><div><b style="font-size:15.5px">' + h(e.ad) + '</b><div style="color:var(--ik);font-size:13px">' + h(markaAd(e.marka)) + ' · ' + h(posAd(e.pos)) + '</div></div><div>' + (e.aktif ? '<span class="rz yes">Açık</span>' : '<span class="rz gri">Kapalı</span>') + '</div></div>' +
          '<dl class="dl" style="font-size:13px"><dt>Taksit</dt><dd>' + (e.taksit === 'vade' ? 'Vade farkıyla, en çok ' + e.taksit_en_cok + ' taksit' : 'Yalnız tek çekim') + '</dd><dt>Link geçerliliği</dt><dd>' + h(e.sure_dk) + ' dk</dd><dt>Dönüş adresleri</dt><dd>' + h(e.hostlar.join(', ')) + '</dd><dt>Bildirim adresi</dt><dd style="word-break:break-all">' + h(e.bildirim_url || '—') + '</dd><dt>Anahtar</dt><dd>' + h(tarih(e.anahtar_tarih, 1)) + ' tarihinde üretildi</dd><dt>Kimlik</dt><dd class="no">' + h(e.id) + '</dd></dl>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn kc" data-ed="' + i + '">Düzenle</button><button class="btn kc k" data-ey="' + h(e.id) + '">Anahtarı yenile</button><a class="btn kc" href="#tahsilatlar" data-et="' + h(e.ad) + '">Tahsilatları</a></div></div>'; }).join('') + '</div>' : '<div class="kt bos"><b>Henüz entegrasyon yok</b>Örneğin “HasTürk Bayi” için bir bağlantı ekleyin.</div>');
      $('#ee').addEventListener('click', function () { entFormu({ ad: 'HasTürk Bayi', marka: (BEN.markalar[0] || {}).kod, pos: '', taksit: 'tek', taksit_en_cok: 0, sure_dk: 60, hostlar: [], bildirim_url: '', aktif: true }); });
      $$('[data-ed]', IC).forEach(function (b) { b.addEventListener('click', function () { entFormu(r.liste[+b.dataset.ed]); }); });
      $$('[data-et]', IC).forEach(function (b) { b.addEventListener('click', function () { FILTRE = { sayfa: 1, q: b.dataset.et }; }); });
      $$('[data-ey]', IC).forEach(function (b) { b.addEventListener('click', function () {
        if (!b.dataset.onay) { b.dataset.onay = '1'; b.textContent = 'Emin misiniz? Eski anahtar hemen geçersiz olur'; setTimeout(function () { if (document.body.contains(b)) { delete b.dataset.onay; b.textContent = 'Anahtarı yenile'; } }, 5000); return; }
        b.disabled = true; var e = r.liste.find(function (x) { return x.id === b.dataset.ey; });
        api('/entegrasyon/' + b.dataset.ey + '/anahtar', { body: {} }).then(function (x) { SAYFALAR.entegrasyonlar().then(function () { anahtarGoster(e.ad, x.anahtar); }); }, function (er) { b.disabled = false; hataGoster(er); });
      }); });
    });
  };
  function entFormu(e) {
    var posSec = function (mk) { return BEN.poslar.filter(function (p) { return p.markalar.indexOf('*') >= 0 || p.markalar.indexOf(mk) >= 0; }); };
    var g = '<form class="sat" autocomplete="off"><div class="sat2"><label class="al"><span>Ad</span><input class="gi" name="ad" maxlength="60" value="' + h(e.ad) + '"></label><div class="al"><span>Durum</span><div class="sec"><label><input type="checkbox" name="aktif"' + (e.aktif ? ' checked' : '') + '> Açık</label></div></div></div>' +
      '<div class="sat2"><label class="al"><span>Marka (ödeme sayfası ve belge)</span><select class="gi" name="marka">' + BEN.markalar.map(function (m) { return '<option value="' + h(m.kod) + '"' + (m.kod === e.marka ? ' selected' : '') + '>' + h(m.ad) + '</option>'; }).join('') + '</select></label><label class="al"><span>POS hesabı</span><select class="gi" name="pos" id="epos"></select><small>Yalnız bu markada kullanılabilen açık POS hesapları.</small></label></div>' +
      '<div class="kt p" style="background:#fafbfc"><b>Taksit</b><div class="sec" style="margin:8px 0"><label><input type="radio" name="taksit" value="tek"' + (e.taksit !== 'vade' ? ' checked' : '') + '> Yalnız tek çekim</label><label><input type="radio" name="taksit" value="vade"' + (e.taksit === 'vade' ? ' checked' : '') + '> Vade farkıyla taksit</label></div><label class="al" id="eenw"><span>En çok taksit</span><select class="gi" name="taksit_en_cok" id="eenc"></select><small>Vade farkı POS hesabındaki banka oranıyla ödeyene yansır; oranı tanımlı olmayan taksit gösterilmez. Peşin fiyatına taksit bu bağlantıda yoktur.</small></label></div>' +
      '<div class="sat2"><label class="al"><span>Link geçerliliği (dakika)</span><input class="gi" name="sure_dk" inputmode="numeric" value="' + h(e.sure_dk || 60) + '"></label><label class="al"><span>Bildirim adresi (webhook, https)</span><input class="gi" name="bildirim_url" placeholder="https://…/api/odeme-bildirim" value="' + h(e.bildirim_url || '') + '"></label></div>' +
      '<label class="al"><span>İzinli dönüş adresleri (alan adı; her satıra bir tane)</span><textarea class="gi" name="hostlar" placeholder="hasturk-bayi.example.workers.dev" style="min-height:70px">' + h((e.hostlar || []).join('\n')) + '</textarea><small>Ödeme sonrası yalnız bu alan adlarındaki https adreslerine dönülür.</small></label></form>';
    modal({ baslik: e.id ? e.ad : 'Yeni entegrasyon', genis: true, govde: g, acildi: function (k) {
      var f = $('form', k);
      var cizTaksit = function () { var p = BEN.poslar.find(function (x) { return x.id === f.pos.value; }), L = p ? (p.oranlar || []).filter(function (o) { return +o.n >= 2 && +o.oran > 0; }).map(function (o) { return +o.n; }) : [], v = f.taksit.value === 'vade'; $('#eenw', k).hidden = !v;
        $('#eenc', k).innerHTML = L.length ? L.map(function (n) { return '<option value="' + n + '"' + (n === +e.taksit_en_cok || (!+e.taksit_en_cok && n === L[L.length - 1]) ? ' selected' : '') + '>' + n + ' taksit</option>'; }).join('') : '<option value="">Bu POS’ta oranı tanımlı taksit yok</option>'; };
      var cizPos = function () { var L = posSec(f.marka.value), sec = f.pos.value || e.pos; $('#epos', k).innerHTML = L.length ? L.map(function (p) { return '<option value="' + h(p.id) + '"' + (p.id === sec ? ' selected' : '') + '>' + h(p.ad) + (p.test ? ' (test)' : '') + '</option>'; }).join('') : '<option value="">Bu markada açık POS yok</option>'; cizTaksit(); };
      f.marka.addEventListener('change', cizPos); f.pos.addEventListener('change', cizTaksit); $$('[name=taksit]', f).forEach(function (x) { x.addEventListener('change', cizTaksit); }); cizPos();
    }, dugmeler: [{ ad: 'Vazgeç' }, { ad: e.id ? 'Kaydet' : 'Oluştur ve anahtar üret', sinif: 'a', fn: function (m) {
      var v = deger($('form', m)); v.id = e.id; v.hostlar = String(v.hostlar || '').split(/[\s,;]+/).filter(Boolean);
      return api('/entegrasyon', { body: v }).then(function (x) { bildir('Entegrasyon kaydedildi.'); SAYFALAR.entegrasyonlar().then(function () { if (x.anahtar) anahtarGoster(x.entegrasyon.ad, x.anahtar); }); });
    } }] });
  }

  // ---------- Hesabım ----------
  SAYFALAR.hesap = function () {
    var k = BEN.kul;
    IC.innerHTML = bas('Hesabım', h(k.eposta) + ' · ' + h(k.rol_ad)) + (k.iki_adim_zorunlu && !k.iki_adim ? '<div class="not k" style="margin-bottom:16px">Hesabınız için iki adımlı doğrulama zorunludur. Devam etmek için aşağıdan kurun.</div>' : '') +
      '<div class="k2" style="align-items:start"><div class="kt p"><h2>İki adımlı doğrulama</h2>' + (k.iki_adim_zorunlu || k.iki_adim ? '' : '<p style="margin-top:0"><span class="rz gri">İsteğe bağlı</span> Girişte şifreye ek olarak telefonunuzdaki uygulamanın ürettiği kod istenir.</p>') + (k.iki_adim ? '<p><span class="rz yes">Açık</span> Girişte doğrulama uygulamanızdaki 6 haneli kod istenir.</p>' + (k.iki_adim_zorunlu ? '' : '<form id="ikk" class="sat"><label class="al"><span>Kapatmak için güncel kod</span><input class="gi" name="kod" inputmode="numeric" maxlength="6"></label><button class="btn k">Kapat</button></form>') : '<p style="color:var(--ik);margin-top:0">Google Authenticator, Microsoft Authenticator ya da benzeri bir uygulama kullanın.</p><div id="ika"><button class="btn a" id="ikb">Kurulumu başlat</button></div>') + '</div>' +
      '</div>';
    if ($('#ikk')) $('#ikk').addEventListener('submit', function (e) { e.preventDefault(); api('/2fa/kapat', { body: deger(e.target) }).then(function () { bildir('Kapatıldı.'); benYenile().then(SAYFALAR.hesap); }, hataGoster); });
    if ($('#ikb')) $('#ikb').addEventListener('click', function () {
      api('/2fa/baslat', { body: {} }).then(function (x) {
        $('#ika').innerHTML = '<div class="sat"><div class="not">Uygulamada “Kurulum anahtarı gir” seçeneğini seçip aşağıdaki anahtarı yazın (hesap adı: HasTürk Tahsilat). Telefonda bu sayfadaysanız bağlantıya dokunabilirsiniz.</div><div class="lnk"><input class="gi" readonly value="' + h(x.gizli.replace(/(.{4})/g, '$1 ').trim()) + '"><button class="btn" type="button" id="gk">Kopyala</button></div><a href="' + h(x.uri) + '">Doğrulama uygulamasında aç</a><form id="iko" class="sat"><label class="al"><span>Uygulamadaki 6 haneli kod</span><input class="gi" name="kod" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label><button class="btn a">Doğrula ve aç</button></form></div>';
        $('#gk').addEventListener('click', function () { kopyala(x.gizli); });
        $('#iko').addEventListener('submit', function (e) { e.preventDefault(); api('/2fa/onay', { body: deger(e.target) }).then(function () { bildir('İki adımlı doğrulama açıldı.'); benYenile().then(function () { location.hash = '#ozet'; git(); }); }, hataGoster); });
      }, hataGoster);
    });
  };

  function benYenile() { return api('/ben').then(function (x) { BEN = x; KULLAR = null; return x; }); }
  benYenile().then(function () { onaySay(); git(); }, function (e) { IC.innerHTML = '<div class="bos"><b>Panel açılamadı</b>' + h(e.message) + '</div>'; });
})();
