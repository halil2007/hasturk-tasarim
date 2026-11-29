/*! Mağaza arama widget'ı — ikas için. Tek satırla eklenir (async: sitenin büyük paketlerini beklemeden çalışır):
 *  <script src="https://hasturk-arama.halilc2007.workers.dev/pm-search.js" async fetchpriority="high"></script>
 *  Kaynak: widget/pm-search.js — derleme: node scripts/build-widget.mjs
 *  İsteğe bağlı data-* ayarları:
 *   data-selector  hangi arama kutuları yakalansın (CSS seçici)
 *   data-trigger   tıklanınca aramayı açacak ek öğeler (örn. büyüteç ikonu)
 *   data-json      products.json adresi (varsayılan: script ile aynı klasör)
 *   data-site      ikinci mağaza klasörü (örn. "tarim" → tarim/products.json, tarim/menu.json; kendi ürün ve renkleri)
 *   data-store     mağaza adresi (varsayılan: bulunulan site)
 *   data-fab       "off" → sağ alttaki "Ürün Bul" butonunu gösterme
 *   data-akfab     "off" → sol alttaki "Bilge Bey'e sor" butonunu gösterme (asistan yine Ürün Bul içinde)
 *   data-auto      "off" → sitedeki arama butonlarını otomatik tanıma
 */
(function () {
  'use strict';
  if (window.UrunArama || window.name === 'ua-sepet-cercevesi') return;

  var script = document.currentScript || document.querySelector('script[src*="pm-search"]');
  var ds = (script && script.dataset) || {};
  var BASE = script ? new URL('.', script.src).href : '/';
  // data-site="tarim": ikinci mağazanın verisi (public/tarim/: kendi ürünleri, fiyatları, ayar ve renkleri)
  var SITE_DIR = /^[a-z0-9-]+$/.test(ds.site || '') ? ds.site + '/' : '';
  var JSON_URL = ds.json || BASE + SITE_DIR + 'products.json';
  // Tarım Dünyası ana sayfası: widget hazır olana kadar sitenin kendi ana sayfası görünmesin (ilk anda eski sayfa parlamasın).
  // Yeni ana sayfa çizilince (ya da ayar kapalıysa / 4 sn içinde hazır olmazsa) bu gizleme kalkar; ?td-eski=1 ile hiç uygulanmaz.
  try {
    if (SITE_DIR && location.pathname.replace(/\/+$/, '') === '' && !/[?&]td-eski=1/.test(location.search)) {
      var tdPre = document.createElement('style');
      tdPre.id = 'tdh-pre';
      tdPre.textContent = 'html.tdh-pre main{visibility:hidden!important}';
      (document.head || document.documentElement).appendChild(tdPre);
      document.documentElement.classList.add('tdh-pre');
      setTimeout(function () { document.documentElement.classList.remove('tdh-pre'); }, 4000);
    }
  } catch (e) {}
  var MENU_URL = ds.menu === 'off' ? '' : (ds.menuJson || BASE + SITE_DIR + 'menu.json'); // ~5 KB: menü/ana ekran anında açılsın
  var STORE = (ds.store || location.origin).replace(/\/$/, '');
  // Mağaza dışı sayfa (ör. blog.hasturkgubre.com.tr; data-store mağazayı gösterir): panel, arama, Bilge Bey çalışır;
  // sayfanın kendi arama kutuları yakalanmaz, mağazaya özel eklemeler (menü, alt bilgi, ürün sayfası kartları) yapılmaz,
  // "Sepete ekle" ürünü bu tarayıcıda biriktirir; "Sepete git" mağazayı açar ve hepsi orada sepete eklenir (?ua-ekle=), Kendin Tasarla mağazada açılır
  var OFFSITE = STORE !== location.origin;
  var SELECTOR = ds.selector || (OFFSITE ? 'input.ua-yok' : 'input[type="search"], input[name="q"], input[name="s"], input[placeholder]');
  var TRIGGER = ds.trigger || '';
  var CACHE_KEY = 'ua-data-v5'; // veri/ayar biçimi değişince artır (eski önbellek kullanılmasın)
  var RECENT_KEY = 'ua-recent';
  var CACHE_MS = 20 * 60 * 1000;
  var PAGE = 10;
  var DM_NEED = false, PREP_NOW = null; // masaüstü menü veriyi hemen ister / panel açılınca bekleyen hazırlık hemen yapılır
  var T_EXEC = window.performance && performance.now ? Math.round(performance.now()) : 0; // #ua-debug: kod ne zaman çalıştı
  var idle = window.requestIdleCallback ? function (f, t) { window.requestIdleCallback(f, { timeout: t }); } : function (f, t) { setTimeout(f, Math.min(t, 200)); };
  // Yavaş bağlantı / veri tasarrufu: ürün görselleri daha küçük boyutta istenir
  function slowNet() { var c = navigator.connection; return !!(c && (c.saveData || /(^|-)2g|3g/.test(c.effectiveType || ''))); }

  // ---------------- Türkçe normalizasyon ----------------
  var FOLD = { 'ı': 'i', 'ş': 's', 'ğ': 'g', 'ü': 'u', 'ö': 'o', 'ç': 'c', 'â': 'a', 'î': 'i', 'û': 'u' };
  var FOLD_RE = /[ışğüöçâîû]/g, foldCh = function (c) { return FOLD[c]; };
  function fold(s) {
    // Tüm metni bir kerede küçült (harf harf yapmaktan ~17 kat hızlı, sonuç aynı)
    return String(s || '').toLocaleLowerCase('tr-TR').replace(FOLD_RE, foldCh).replace(/\u0307/g, '');
  }
  function words(s) { return s.split(/[^a-z0-9]+/).filter(Boolean); }
  function lev(a, b) {
    var m = a.length, n = b.length;
    if (Math.abs(m - n) > 1) return 2;
    var prev = [], cur, i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur = [i];
      for (j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function tl(n) {
    return Number(n).toLocaleString('tr-TR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' TL';
  }
  // Sepet tutarı (ücretsiz kargo çubuğu için): sitenin sepet/GraphQL yanıtlarındaki ikas sepet nesnesinden okunur
  var CART = null, CART_N = null, CART_ID = null, CART_KEY = 'ua-cart';
  try { var cs0 = JSON.parse(sessionStorage.getItem(CART_KEY) || 'null'); if (cs0 && Date.now() - cs0.t < 6 * 3600e3) { CART = cs0.v; CART_N = cs0.n != null ? cs0.n : null; CART_ID = cs0.id || null; CART_LINES = cs0.l || null; } } catch (e) {}
  function findCart(o, d) {
    if (!o || typeof o !== 'object' || d > 7) return null;
    if (Array.isArray(o.orderLineItems) && (o.totalFinalPrice != null || o.totalPrice != null)) return o;
    for (var k in o) if (o[k] && typeof o[k] === 'object') { var r = findCart(o[k], d + 1); if (r) return r; }
    return null;
  }
  // Sepetteki satırlar: varyant kimliği → adet
  var CART_LINES; // yukarıda oturumdan okunan değer silinmesin (var tanımı değer atamaz)
  function lineQty(c) {
    var m = {};
    (c.orderLineItems || []).forEach(function (it) {
      var id = it && (it.variant && it.variant.id || it.variantId || it.productVariantId);
      if (id) m[id] = (m[id] || 0) + (+it.quantity || 1);
    });
    return m;
  }
  function setCart(o, isAdd) {
    var c = findCart(o, 0);
    if (!c) return;
    var v = c.orderLineItems.length ? +(c.totalFinalPrice != null ? c.totalFinalPrice : c.totalPrice) : 0;
    if (isNaN(v)) return;
    CART = v;
    CART_N = c.orderLineItems.reduce(function (a, it) { return a + (+(it && it.quantity) || 1); }, 0);
    var prevLines = CART_LINES;
    CART_LINES = lineQty(c);
    // Sitenin herhangi bir yerinden sepete eklenen ürünler (ikas'ın kendi butonu dahil) eğilim verisine yazılır
    // isAdd: ana sayfanın kendi "sepete ekle" isteği; sepet daha önce okunmamış olsa da (ilk ürün) eklenen tanınır
    if (prevLines || isAdd) for (var vid in CART_LINES) if (CART_LINES[vid] > ((prevLines || {})[vid] || 0)) cartAdded(vid, isAdd);
    if (c.id) CART_ID = c.id;
    try { sessionStorage.setItem(CART_KEY, JSON.stringify({ v: v, n: CART_N, t: Date.now(), id: CART_ID, l: CART_LINES })); } catch (e) {}
    updateShip();
  }
  // Ana sayfadaki "sepete ekle" isteği (ikas: op=addItemToCart): sitenin kendi butonuyla eklemeyi kesin tanımak için
  var ADD_RE = /add\w*to\w*cart|saveitemtocart|additem/i;
  function sniffCart(w) {
    var main = w === window;
    try {
      var of = w.fetch;
      if (of && !of.__uaCart) {
        w.fetch = function (u, o) {
          // Sadece sepetle ilgili istekler (adresinde ya da gövdesinde "cart" geçen); ürün listesi vb. cevaplar açılmaz
          var isCartReq = false, isAdd = false;
          try {
            var us = String(u && u.url || u), bs = o && typeof o.body === 'string' ? o.body.slice(0, 2000) : '';
            isCartReq = /cart|sepet/i.test(us) || /cart/i.test(bs);
            isAdd = main && isCartReq && (ADD_RE.test(us) || ADD_RE.test(bs));
          } catch (e) {}
          return of.apply(this, arguments).then(function (r) {
            try {
              if (isCartReq && r && /json/i.test(r.headers.get('content-type') || '')) r.clone().json().then(function (j) { setCart(j, isAdd); }, function () {});
            } catch (e) {}
            return r;
          });
        };
        w.fetch.__uaCart = true;
      }
      var X = w.XMLHttpRequest && w.XMLHttpRequest.prototype;
      if (X && !X.__uaCart) {
        X.__uaCart = true;
        var oo = X.open, os = X.send;
        X.open = function (m, u) { this.__uaU = u; return oo.apply(this, arguments); };
        X.send = function (b) {
          var bs = typeof b === 'string' ? b.slice(0, 2000) : '', us = String(this.__uaU || '');
          var isAdd = main && (ADD_RE.test(us) || ADD_RE.test(bs));
          if (/cart|sepet/i.test(us) || /cart/i.test(bs)) this.addEventListener('load', function () {
            try { setCart(this.responseType === 'json' ? this.response : JSON.parse(this.responseText), isAdd); } catch (e) {}
          });
          return os.apply(this, arguments);
        };
      }
    } catch (e) {}
  }
  sniffCart(window);
  var HIDDEN_TAG = /^kdv[\s_-]*\d+$/i; // muhasebe etiketleri aramada/rozette görünmesin

  // ---------------- Veri ----------------
  var DATA = null, CATS_BY_ID = {}, KIDS = {}, SYN = {}, CFG = {}, loading = null, BY_VAR = {}, BY_SLUG = {};
  // Hızlı menü verisi (menu.json): kategoriler + ana ekran ayarları. Ürün verisi (DATA) gelene kadar ☰ menüsü ve
  // Ürün Bul ana ekranı bununla çizilir; ürün listeleri ve arama ürün verisini bekler.
  var LITE = null, liteLoading = null;
  function SRC() { return DATA || LITE; }
  function itemCount() { return DATA ? DATA.items.length : LITE ? LITE.n || 0 : 0; }
  function catsIndex(cats) {
    CATS_BY_ID = {};
    KIDS = {};
    cats.forEach(function (c) { CATS_BY_ID[c.id] = c; c.f = fold(c.n); });
    cats.forEach(function (c) { if (c.p && CATS_BY_ID[c.p]) (KIDS[c.p] = KIDS[c.p] || []).push(c); });
  }
  // Menü düzeni (config.json > desktopMenu): masaüstü çubuğu ile telefon paneli aynı kategori sırasını, adlarını ve
  // gizlemeyi kullanır (hide: pasifteki / geri plandaki kategoriler; items: sıra; labels: gösterilen ad).
  // Yalnız kategori listesi etkilenir; ürünler aramada ve üst kategorinin sayfasında yine bulunur. Telefonda kapatmak: desktopMenu.mobil: false
  function dmOpt() { var o = CFG.desktopMenu; return o && typeof o === 'object' && o.mobil !== false ? o : null; }
  function menuHidden(c) {
    var o = dmOpt();
    return !!o && (o.hide || []).some(function (n) { return fold(n) === c.f; });
  }
  function catLabel(c) { var o = dmOpt(); return (o && o.labels && o.labels[c.n]) || c.n; }
  function visKids(id) { return (KIDS[id] || []).filter(function (k) { return !menuHidden(k); }); }
  function loadLite() {
    if (DATA || LITE || liteLoading || !MENU_URL) return liteLoading || Promise.resolve();
    liteLoading = getJson(MENU_URL, {})
      .then(function (m) {
        if (DATA || !m || !m.cats) return;
        LITE = m;
        CFG = m.config || {};
        catsIndex(m.cats);
        applyConfig();
      })
      .catch(function () {}); // menü verisi yoksa ürün verisi beklenir (eski davranış)
    return liteLoading;
  }

  function prepare(d) {
    DATA = d;
    CFG = d.config || {};
    SYN = {};
    Object.keys(CFG.synonyms || {}).forEach(function (k) {
      SYN[fold(k)] = (CFG.synonyms[k] || []).map(fold);
    });
    SOIL = null;
    catsIndex(d.cats);
    d.items.forEach(function (p) {
      p.t = (p.t || []).filter(function (t) { return !HIDDEN_TAG.test(t); });
      var catNames = p.c.map(function (id) { return CATS_BY_ID[id] ? CATS_BY_ID[id].n : ''; }).join(' ');
      var varNames = (p.v || []).map(function (v) { return v.name || ''; }).join(' ');
      p.nf = fold(p.n);
      p.hay = fold([p.n, p.b || '', catNames, p.t.join(' '), varNames].join(' '));
      p.w = words(p.hay);
      p.nw = words(p.nf);
      var leaf = p.c.map(function (id) { return CATS_BY_ID[id]; }).filter(Boolean)
        .sort(function (a, b) { return (b.p ? 1 : 0) - (a.p ? 1 : 0); })[0];
      p.cn = leaf ? leaf.n : '';
    });
    // Satış önceliği: config.json > boost'taki ürünler (sıraya göre) ve mağaza markası öne,
    // ton/toptan gibi büyük hacimli ürünler (bulkPattern veya bulkPrice üstü) geriye
    var boost = (CFG.boost || []).slice().reverse(), ownB = new RegExp(CFG.brandPattern || 'has ?t[uü]rk|^hg$', 'i');
    var bulk = new RegExp(CFG.bulkPattern || '\\b\\d+([.,]\\d+)? ?ton\\b', 'i'), bulkPrice = CFG.bulkPrice || 40000;
    d.items.forEach(function (p) {
      var b = boost.indexOf(p.s);
      p.own = ownB.test(p.b || '');
      // "Çok satan": config'deki liste + gerçek siparişlerde en çok satanlar (sync.mjs > trend.best)
      p.best = (CFG.bestsellers || CFG.boost || []).indexOf(p.s) !== -1 || ((d.trend || {}).best || []).indexOf(p.s) !== -1;
      p.r = (b !== -1 ? 4 + b / Math.max(boost.length, 1) : 0) + (p.own ? 2 : 0) + (p.st ? Math.min(2, (p.h || 0) / 50) : 0);
      if (bulk.test(p.n) || (p.p || 0) >= bulkPrice) p.r -= 8;
    });
    // Kategori görseli: config.json > categoryImages'daki ürün; yoksa kategorideki (alt kategoriler dahil)
    // stoktaki mağaza markalı ürün; o da yoksa stoktaki ilk görselli ürün
    var bySlug = {}, cover = {}, own = new RegExp(CFG.brandPattern || 'has ?t[uü]rk|^hg$', 'i');
    d.items.forEach(function (p) { bySlug[p.s] = p; });
    BY_SLUG = bySlug;
    BY_VAR = {};
    d.items.forEach(function (p) {
      if (p.v1) BY_VAR[p.v1] = p;
      (p.v || []).forEach(function (v) { if (v.id) BY_VAR[v.id] = p; });
    });
    evData();
    Object.keys(CFG.categoryImages || {}).forEach(function (n) { cover[fold(n)] = bySlug[CFG.categoryImages[n]]; });
    // Kapak görselleri artık senkronda hesaplanıp veride geliyor; eski veri ise burada hesapla
    if (!d.cats.some(function (c) { return c.img === undefined; })) { applyConfig(); return; }
    // Her ürün, kendi kategorileri ve onların üst kategorileri altında bir kez listelenir (tek geçiş)
    var byCat = {};
    d.items.forEach(function (p) {
      if (!p.img) return;
      var seen = {};
      p.c.forEach(function (id) {
        for (var c = CATS_BY_ID[id], n = 0; c && !seen[c.id] && n < 10; c = CATS_BY_ID[c.p], n++) {
          seen[c.id] = 1;
          (byCat[c.id] = byCat[c.id] || []).push(p);
        }
      });
    });
    d.cats.forEach(function (c) {
      var inCat = byCat[c.id] || [];
      var inStock = inCat.filter(function (p) { return p.st; });
      var pick = (cover[c.f] && cover[c.f].img ? cover[c.f] : null) ||
        inStock.filter(function (p) { return own.test(p.b || ''); })[0] || inStock[0] || inCat[0];
      c.img = pick ? pick.img : '';
    });
    applyConfig();
  }

  // Bir anlık ağ / sunucu hatasında (mobil veri, sağlayıcı yavaşlığı) 1,5 sn sonra bir kez daha istenir
  function getJson(u, init) {
    init.credentials = 'omit';
    // Tarayıcı önbellekteki kopyayı sormadan kullanmasın: her açılışta sunucuya "değişti mi" diye sorar (değişmediyse
    // küçük 304 cevabı). Yoksa yeni eklenen ürün / değişen fiyat 24 saate kadar eski görünebiliyordu.
    init.cache = 'no-cache';
    var once = function () { return fetch(u, init).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); };
    return once().catch(function (e) { uaErr('veri ' + String(u).split('/').pop() + ' ' + String(e && e.message || e).slice(0, 30)); return new Promise(function (res) { setTimeout(res, 1500); }).then(once); });
  }
  function fetchData(pri) {
    var init = {};
    if (pri) init.priority = pri; // boşta önceden indirme düşük öncelikli: banner'ların önüne geçmez
    return getJson(JSON_URL, init);
  }
  function load(pri) {
    if (DATA) return Promise.resolve(DATA);
    // Düşük öncelikli önceden indirme sürerken müşteri beklemeye başladıysa (panel/menü açtı) yüksek öncelikli
    // ikinci bir indirme başlat; hangisi önce biterse o kullanılır
    if (loading && (!loading.low || pri === 'low')) return loading;
    // 280 KB'lık veriyi localStorage'a yazmak/okumak telefonu kilitliyordu; tarayıcının HTTP önbelleği yeterli
    try { localStorage.removeItem(CACHE_KEY); localStorage.removeItem('ua-data-v4'); } catch (e) {}
    var prev = loading && loading.raw, mine = fetchData(pri);
    var raw = !prev ? mine : new Promise(function (res, rej) {
      var fails = 0, fail = function (e) { if (++fails === 2) rej(e); };
      prev.then(res, fail);
      mine.then(res, fail);
    });
    var pr = raw.then(function (d) {
      if (DATA) return DATA;
      // Müşteri beklemiyorsa (panel kapalı) hazırlığı tarayıcı boşa çıkınca yap; sayfa kaydırması takılmasın
      return new Promise(function (res) { if (isOpen || DM_NEED) return res(); PREP_NOW = res; idle(res, 1500); }).then(function () {
        PREP_NOW = null;
        if (!DATA) prepare(d);
        return DATA;
      });
    }).catch(function (e) { if (loading === pr) loading = null; throw e; });
    pr.raw = raw;
    pr.low = pri === 'low';
    loading = pr;
    return pr;
  }


  // ---------------- Arama ----------------
  function scoreToken(p, tok) {
    var alts = [tok].concat(SYN[tok] || []), best = 0, hit = null;
    for (var i = 0; i < alts.length; i++) {
      var a = alts[i], s = 0;
      if (p.nw.some(function (w) { return w.indexOf(a) === 0; })) s = 5;
      else if (p.w.some(function (w) { return w.indexOf(a) === 0; })) s = 3;
      else if (a.length >= 3 && p.hay.indexOf(a) !== -1) s = 2;
      else if (a.length >= 4 && p.w.some(function (w) { return lev(w.slice(0, a.length), a) <= 1 || lev(w, a) <= 1; })) s = 1;
      if (s > best) { best = s; hit = a; }
    }
    return [best, hit];
  }

  // Türkçe tamlamada asıl ürün sondaki isimdir: "Saksı Toprağı" bir topraktır, "saksı" onu niteler.
  // Kelime adda sadece böyle niteleyici olarak geçiyorsa (ve katalogda o kelimenin asıl ürün olduğu
  // yeterince ürün varsa) sonuç geriye düşer; kategorisinin adı o kelimeyle bitenler öne çıkar.
  var HEAD = /^(topra[gk]|gubre|tohum|fide|altli[gk]|tabag|harc|karisim|besin|ilac|aski)/;
  function nameRole(p, tok, tokens) {
    var w = p.nw, found = false;
    for (var i = 0; i < w.length; i++) {
      if (w[i].indexOf(tok) !== 0) continue;
      found = true;
      var nx = w[i + 1];
      var mod = nx && HEAD.test(nx) && !tokens.some(function (t) { return t !== tok && nx.indexOf(t) === 0; });
      if (!mod) return 'head';
    }
    return found ? 'mod' : '';
  }
  function catHead(p, tok) {
    return p.c.some(function (id) {
      var c = CATS_BY_ID[id], ws = c ? words(c.f) : [];
      return ws.length && ws[ws.length - 1].indexOf(tok) === 0;
    });
  }
  function search(q) {
    var qn = fold(q).trim();
    if (!qn || !DATA) return { items: [], cats: [], tokens: [] };
    var tokens = qn.split(/\s+/).filter(Boolean), res = [], heads = {};
    DATA.items.forEach(function (p) {
      var total = 0, hits = [], roles = [];
      for (var i = 0; i < tokens.length; i++) {
        var r = scoreToken(p, tokens[i]);
        if (!r[0]) return;
        total += r[0]; hits.push(r[1]);
        var role = tokens[i].length >= 3 ? nameRole(p, tokens[i], tokens) : '';
        roles.push(role);
        if (role === 'head') heads[tokens[i]] = (heads[tokens[i]] || 0) + 1;
        if (tokens[i].length >= 3 && catHead(p, tokens[i])) total += 3;
      }
      if (p.nf.indexOf(qn) === 0) total += 4;
      else if (p.nf.indexOf(qn) !== -1) total += 2;
      if (!p.st) total -= 4;
      total += p.r || 0;
      res.push({ p: p, s: total, h: hits, roles: roles });
    });
    res.forEach(function (x) {
      x.roles.forEach(function (role, i) { if (role === 'mod' && (heads[tokens[i]] || 0) >= 3) x.s -= 5; });
    });
    res.sort(function (a, b) { return b.s - a.s || a.p.n.length - b.p.n.length; });
    var cats = DATA.cats.filter(function (c) {
      return tokens.every(function (t) {
        return c.f.indexOf(t) !== -1 || (SYN[t] || []).some(function (a) { return c.f.indexOf(a) !== -1; });
      });
    }).sort(function (a, b) { return b.k - a.k; });
    return { items: res, cats: cats, tokens: tokens };
  }

  // ---- "Bunu mu demek istediniz?": yazım hatalı kelime (ponza, vermekulit) ürün ve kategori adlarındaki en yakın
  // kelimeye çevrilir. Yazarken yarım kalan kelimeye (yabanmer) ve katalogda olan kelimeye dokunulmaz.
  var VOC = null;
  function vocab() {
    if (VOC && VOC.d === DATA) return VOC;
    var n = {}, disp = {}, bitisik = {}, urun = {};
    var add = function (w, k, ham) { if (w.length < 3 || /\d/.test(w)) return; n[w] = (n[w] || 0) + k; if (ham && !disp[w]) disp[w] = ham; };
    DATA.items.forEach(function (p) {
      var hs = String(p.n || '').split(/[^0-9A-Za-zÇĞİÖŞÜçğıöşüâîû]+/).filter(Boolean);
      hs.forEach(function (h, i) {
        var w = fold(h); if (w) { add(w, p.st ? 2 : 1, h.toLocaleLowerCase('tr-TR')); urun[w] = 1; }
        // Bitişik yazılan iki kelime ("yabanmersini" → yaban mersini)
        var h2 = hs[i + 1], w2 = h2 && fold(h2);
        if (w2 && w.length >= 3 && w2.length >= 3 && !/\d/.test(w + w2) && !bitisik[w + w2]) bitisik[w + w2] = [w + ' ' + w2, (h + ' ' + h2).toLocaleLowerCase('tr-TR')];
      });
    });
    DATA.cats.forEach(function (c) { words(c.f).forEach(function (w) { add(w, 3); }); });
    Object.keys(SYN).forEach(function (k) { words(k).forEach(function (w) { add(w, 1); }); });
    VOC = { d: DATA, w: Object.keys(n), n: n, disp: disp, b: bitisik, bw: Object.keys(bitisik), u: urun };
    return VOC;
  }
  function duzelt(qn) {
    var V = vocab(), degisti = false, goster = [];
    var out = qn.split(/\s+/).filter(Boolean).map(function (t) {
      var ok = function () { goster.push(V.disp[t] || t); return t; };
      if (t.length < 4 || V.n[t] || /\d/.test(t) || SYN[t]) return ok();
      if (V.w.some(function (w) { return V.u[w] && w.indexOf(t) === 0; })) return ok();
      var bb = V.bw.filter(function (w) { return w.indexOf(t) === 0 && t.length > w.indexOf(V.b[w][0].split(' ')[1], 3); }).sort(function (a, b) { return a.length - b.length; })[0];
      if (bb) { degisti = true; goster.push(V.b[bb][1]); return V.b[bb][0]; }
      var k = t.length >= 7 ? 2 : 1, best = '', bd = 9;
      V.w.forEach(function (w) {
        if (Math.abs(w.length - t.length) > k) return;
        var d = mesafe(t, w);
        if (d <= k && (d < bd || (d === bd && V.n[w] > V.n[best]))) { bd = d; best = w; }
      });
      if (!best) return ok();
      degisti = true; goster.push(V.disp[best] || best);
      return best;
    });
    return degisti ? { q: out.join(' '), ad: goster.join(' ') } : null;
  }

  function highlight(text, nf, hits) {
    var mark = new Array(text.length);
    hits.filter(Boolean).forEach(function (h) {
      var i = -1;
      while ((i = nf.indexOf(h, i + 1)) !== -1) {
        if (i === 0 || /[^a-z0-9]/.test(nf[i - 1])) for (var k = i; k < i + h.length; k++) mark[k] = true;
      }
    });
    var out = '', open = false;
    for (var i = 0; i < text.length; i++) {
      if (mark[i] && !open) { out += '<mark>'; open = true; }
      if (!mark[i] && open) { out += '</mark>'; open = false; }
      out += esc(text[i]);
    }
    return out + (open ? '</mark>' : '');
  }

  // ---------------- Son aramalar ----------------
  function getRecent() {
    try { var a = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function setRecent(a) { try { localStorage.setItem(RECENT_KEY, JSON.stringify(a.slice(0, 6))); } catch (e) {} }
  function addRecent(q) {
    q = String(q || '').trim();
    if (q.length < 2) return;
    var f = fold(q);
    setRecent([q].concat(getRecent().filter(function (x) { return fold(x) !== f; })));
  }

  // ---------------- Arayüz ----------------
  function svg(d, w) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (w || 2) +
      '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  }
  var I = {
    search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 2.2),
    mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', 2.2),
    back: svg('<path d="M15 5l-7 7 7 7"/>', 2.4),
    x: svg('<path d="M6 6l12 12M18 6 6 18"/>', 2.2),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    trend: svg('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
    right: svg('<path d="m9 6 6 6-6 6"/>', 2.4),
    arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>', 2.2),
    yapi: svg('<path d="M3 20V11l9-7 9 7v9"/><path d="M3 11h18M12 4v16M7 20v-5h4v5"/>'),
    sprout: svg('<path d="M12 21v-8"/><path d="M12 13c0-4 3-6 7-6 0 4-3 6-7 6zM12 11C12 8 10 6 5 6c0 3 2 5 7 5z"/>'),
    grid: svg('<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>'),
    calc: svg('<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7M8.5 11h1M12 11h1M8.5 14.5h1M12 14.5h1M8.5 18h1M12 18h1M15.5 11v7"/>'),
    doc: svg('<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>'),
    book: svg('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5M8 7.5h8M8 11h5"/>'),
    shield: svg('<path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-4.5"/>'),
    leaf: svg('<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19 13 11"/>'),
    star: svg('<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>'),
    drop: svg('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'),
    phone: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
    chat: svg('<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z"/><path d="M9 10.5c.5 2 2 3.5 4.5 4.5l1.2-1.2 1.8.8"/>'),
    minus: svg('<path d="M6 12h12"/>', 2.4),
    plus: svg('<path d="M12 6v12M6 12h12"/>', 2.4),
    cart: svg('<path d="M3 4h2l2.2 11h11l2-8H6.3"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>'),
    check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 2.6),
    truck: svg('<path d="M3 6h11v10H3zM14 9.5h4l3 3.5V16h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/>'),
    tag: svg('<path d="M3 12V4h8l9.5 9.5-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>'),
    bag: svg('<path d="M6 7h12l1.5 13h-15z"/><path d="M9 7V5.5a3 3 0 0 1 6 0V7"/><path d="M7.5 13c2 1.3 7 1.3 9 0"/>'),
    bot: svg('<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M12 13.5c0-2.6 1.6-4.3 4-4.3 0 2.6-1.6 4.3-4 4.3zM12 13.5c-.2-2-1.5-3.3-3.5-3.3 0 2 1.4 3.3 3.5 3.3z"/>'),
    send: svg('<path d="M4 12 20 4l-4 16-4-7z"/><path d="m12 13 8-9"/>', 2.1)
  };

  var CSS = [
    ':host{all:initial}',
    '*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}',
    'button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}',
    'a{color:inherit;text-decoration:none}',
    'svg{display:block}',
    '.root{--pr:#0b5d73;--prd:#07404f;--soft:#e8f3f6;--bg:#f3f6f7;--ln:#e3e8eb;--ink:#14212b;--mu:#66737c;--ac:#d7372f;--ok:#1f8a5b;--hov:#d6eaf0;--lt:#cfe3e9;--lt2:#b9d3db;--dash:#9cc7d3;',
    ' font-family:inherit;color:var(--ink);-webkit-font-smoothing:antialiased;font-size:15px;line-height:1.35}',

    /* Ürün Bul butonu */
    '.fab{position:fixed;z-index:2147482990;bottom:calc(var(--fb,20px) + var(--lift,0px) + env(safe-area-inset-bottom,0px));right:20px;display:flex;align-items:center;gap:10px;',
    ' height:52px;padding:0 20px 0 8px;border-radius:26px;background:var(--pr);color:#fff;font-weight:700;font-size:15px;',
    ' box-shadow:0 10px 28px rgba(7,50,64,.3);transition:padding .25s,gap .25s,transform .2s,opacity .25s,bottom .35s cubic-bezier(.2,.8,.2,1)}',
    /* Hareket: yayılan halka, parıltı, arada "etrafa bakan" büyüteç, girişte zıplama */
    '.fab::before{content:"";position:absolute;inset:-3px;border-radius:inherit;border:2px solid var(--pr);opacity:0;pointer-events:none;animation:fring 2.8s ease-out infinite}',
    '@keyframes fring{0%{transform:scale(1);opacity:.6}75%,100%{transform:scale(1.12,1.4);opacity:0}}',
    '.fab .gl{position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none}',
    // Parıltı sadece transform ile kayar (ekran kartında; sayfayı yeniden çizdirmez)
    '.fab .gl::after{content:"";position:absolute;top:0;bottom:0;left:0;width:35%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.38),transparent);transform:translateX(-130%) skewX(-18deg);animation:fshine 5.5s ease-in-out infinite 1.2s;will-change:transform}',
    '@keyframes fshine{0%,62%{transform:translateX(-130%) skewX(-18deg)}82%,100%{transform:translateX(345%) skewX(-18deg)}}',
    '.fab .fi svg{animation:flook 6.5s ease-in-out infinite 2s;transform-origin:45% 45%}',
    '@keyframes flook{0%,80%,100%{transform:none}84%{transform:rotate(-16deg) scale(1.12)}88%{transform:rotate(12deg) scale(1.12)}92%{transform:rotate(-6deg)}96%{transform:none}}',
    '.fab.in{animation:fpop .55s cubic-bezier(.3,1.5,.5,1)}',
    '@keyframes fpop{0%{transform:translateY(24px) scale(.8);opacity:0}100%{transform:none;opacity:1}}',
    '.fab.still::before,.fab.still .gl::after,.fab.still .fi svg{animation:none}',
    '@media(prefers-reduced-motion:reduce){.fab::before,.fab .gl::after,.fab .fi svg,.fab.in{animation:none!important}}',
    '.fab.blocked{opacity:0;pointer-events:none}',
    '.fab .fi{width:36px;height:36px;border-radius:50%;background:#fff;color:var(--pr);display:grid;place-items:center;flex:none}',
    '.fab .fi svg{width:19px;height:19px}',
    '.fab.left{right:auto;left:20px}',
    '.fab span.t{max-width:120px;overflow:hidden;white-space:nowrap;transition:max-width .25s,opacity .2s}',
    '.fab.mini{padding:0 8px;gap:0}.fab.mini span.t{max-width:0;opacity:0}',
    '.fab:hover{transform:translateY(-2px)}',
    '.fab.hide{opacity:0;pointer-events:none;transform:translateY(12px)}',
    '@media(max-width:759px){.fab{right:14px;height:50px}.fab.left{left:14px}}',
    /* Ak Bilge butonu: Ürün Bul'un karşı köşesinde (varsayılan sol alt), beyaz zeminli, maskot avatarıyla */
    '.fab.akfab{right:auto;left:20px;background:#fff;color:var(--pr);border:1px solid var(--ln);padding:0 18px 0 6px;box-shadow:0 10px 28px rgba(7,50,64,.22)}',
    '.fab.akfab::before{border-color:var(--pr);animation-delay:1.4s}',
    '.fab.akfab .gl::after{background:linear-gradient(100deg,transparent,rgba(11,93,115,.12),transparent)}',
    '.fab.akfab .fi{width:40px;height:40px;background:var(--soft);overflow:hidden}',
    '.fab.akfab .fi img{width:40px;height:40px;object-fit:cover;display:block}',
    '.fab.akfab.right{left:auto;right:20px}',
    '.fab.akfab.mini{padding:0 6px}',
    // "Bu ürünü Bilge Bey'e sor" 120 px'e sığmıyordu (yazı kesiliyordu)
    '.fab.akfab:not(.mini) span.t{max-width:260px;text-overflow:ellipsis}',
    '@media(max-width:759px){.fab.akfab{left:14px}.fab.akfab.right{left:auto;right:14px}}',

    /* Panel */
    '.ov{position:fixed;inset:0;z-index:2147483000;display:none;background:rgba(10,24,32,.5)}',
    // Arka plan bulanıklığı sadece geniş ekranda (telefonda panel tüm ekranı kaplar; görünmeyen bulanıklık işlemciyi yorar)
    '@media(min-width:760px){.ov{-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}}',
    '.ov.on{display:block}',
    '.panel{position:absolute;inset:0;background:#fff;display:flex;flex-direction:column;overflow:hidden;animation:up .22s cubic-bezier(.2,.8,.2,1)}',
    '@keyframes up{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}',
    '@media(min-width:760px){.panel{inset:5vh auto auto 50%;transform:translateX(-50%);width:min(1000px,calc(100vw - 32px));height:min(84vh,760px);',
    ' border-radius:24px;box-shadow:0 30px 90px rgba(5,25,35,.35);animation:none}}',

    '.top{flex:none;display:flex;align-items:center;gap:8px;padding:10px 12px}',
    '.cbtn{position:relative;width:42px;height:42px;display:grid;place-items:center;border-radius:50%;flex:none;background:var(--soft);color:var(--prd)}',
    '.cbtn svg{width:21px;height:21px}.cbtn:hover{background:var(--hov)}',
    '.cn{position:absolute;top:-3px;right:-3px;min-width:19px;height:19px;padding:0 5px;border-radius:10px;background:var(--ac);color:#fff;font-size:11px;font-weight:800;line-height:19px;text-align:center;box-shadow:0 0 0 2px #fff;display:none}',
    '.cn.on{display:block;animation:cnpop .35s cubic-bezier(.3,1.6,.5,1)}',
    '@keyframes cnpop{from{transform:scale(.3)}}',
    '.back,.xbtn{width:42px;height:42px;display:grid;place-items:center;border-radius:50%;flex:none}',
    '.back{background:var(--bg)}.back svg{width:22px;height:22px}',
    '.back{display:none;background:var(--bg)}.panel.sub .back{display:grid}.xbtn{display:grid;background:var(--ac);color:#fff;box-shadow:0 3px 10px rgba(215,55,47,.35)}.xbtn svg{width:22px;height:22px;stroke-width:2.8}.xbtn:hover{filter:brightness(.92)}.xbtn:active{transform:scale(.94)}',
    '.field{flex:1;display:flex;align-items:center;gap:10px;height:48px;padding:0 6px 0 16px;border-radius:24px;background:var(--bg);min-width:0;border:2px solid transparent;transition:border-color .15s,background .15s}',
    '.field:focus-within{border-color:var(--pr);background:#fff}',
    '.field>svg{width:20px;height:20px;color:var(--pr);flex:none}',
    '.field input{flex:1;min-width:0;border:0;outline:0;background:transparent;font:inherit;font-size:16px;color:var(--ink);-webkit-appearance:none;appearance:none}',
    '.field input::placeholder{color:#8d989f}',
    '.field input::-webkit-search-cancel-button{display:none}',
    '.clr{width:32px;height:32px;border-radius:50%;display:none;place-items:center;color:var(--mu);background:#fff}',
    '.clr.on{display:grid}.clr svg{width:16px;height:16px}',
    '@media(min-width:760px){.xbtn{display:grid}.top{padding:16px 16px 12px 20px;border-bottom:1px solid var(--ln)}.field{height:52px}.field input{font-size:17px}}',

    '.mid{flex:1;display:flex;min-height:0}',
    '.main{flex:1;min-width:0;display:flex;flex-direction:column;position:relative}',

    /* Masaüstü sol menü */
    '.rail{display:none;flex:none;width:236px;flex-direction:column;gap:4px;padding:14px 12px;border-right:1px solid var(--ln)}',
    '@media(min-width:760px){.rail{display:flex}}',
    '.nav{display:flex;align-items:center;gap:12px;height:46px;padding:0 14px;border-radius:14px;font-size:14.5px;font-weight:600;color:#4b5963;text-align:left}',
    '.nav svg{width:20px;height:20px;flex:none}',
    '.nav:hover{background:var(--bg)}',
    '.nav.on{background:var(--soft);color:var(--pr)}',
    '.typing .nav.on{background:none;color:#4b5963}',
    '.help{margin-top:auto;padding:14px;border-radius:18px;background:var(--prd);color:#fff}',
    '.help b{display:block;font-size:14px}',
    '.help p{font-size:12.5px;color:var(--lt2);margin:2px 0 10px}',
    '.help a{display:flex;align-items:center;gap:7px;height:40px;padding:0 10px;border-radius:12px;font-size:13px;font-weight:700;margin-top:6px;white-space:nowrap}',
    '.help a svg{width:18px;height:18px;flex:none}',
    '.help .wa{background:#25a162}',
    '.help .tel{background:rgba(255,255,255,.12)}',

    /* Mobil alt çubuk */
    '.mfoot{flex:none;display:none;gap:8px;padding:8px 12px calc(8px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--ln);background:#fff}',
    '.mfoot.on{display:flex}',

    '.mfoot .tel .tl{display:none}@media(min-width:760px){.mfoot .tel .tl{display:inline}}',
    '@media(max-width:759px){.typing .mfoot{display:none!important}}',
    '.mfoot a{flex:1;display:flex;align-items:center;justify-content:center;gap:8px;height:44px;border-radius:22px;font-weight:700;font-size:14px}',
    '.mfoot a svg{width:18px;height:18px}',
    '.mfoot .wa{background:#25a162;color:#fff}',
    '.mfoot .tel{background:var(--bg);color:var(--ink)}',

    '.tools{flex:none;display:none;gap:8px;padding:10px 16px;border-bottom:1px solid var(--ln);overflow-x:auto;scrollbar-width:none;white-space:nowrap}',
    '.tools::-webkit-scrollbar{display:none}',
    '.typing .tools.on{display:flex}',
    '.opt{height:34px;padding:0 14px;border-radius:17px;background:var(--bg);font-size:13.5px;font-weight:600;color:#44525c;flex:none;display:flex;align-items:center;gap:7px}',
    '.opt.on{background:var(--ink);color:#fff}',
    '.opt i{width:8px;height:8px;border-radius:50%;background:var(--ok);display:block}',

    '.body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding-bottom:16px}',
    '.idle{display:block}.results{display:none}.typing .idle{display:none}.typing .results{display:block}',
    '.pane{display:none}.pane.on{display:block}',
    '.h{display:flex;align-items:center;justify-content:space-between;padding:18px 16px 10px;font-size:16px;font-weight:800;color:var(--ink)}',
    '.h small{font-weight:600;font-size:13px;color:var(--mu)}',
    '.h button{font-size:13px;color:var(--pr);font-weight:700}',
    '@media(min-width:760px){.h{padding:20px 20px 10px}}',
    '.mo{display:block}@media(min-width:760px){.mo{display:none}}',

    '.recent{display:flex;gap:8px;padding:0 16px 4px;overflow-x:auto;scrollbar-width:none}',
    '.recent::-webkit-scrollbar{display:none}',
    '.rc{flex:none;display:flex;align-items:center;gap:6px;height:36px;padding:0 6px 0 12px;border-radius:18px;border:1px solid var(--ln);font-size:14px}',
    '.rc svg{width:15px;height:15px;color:#9aa5ac}',
    '.rc .del{width:26px;height:26px;border-radius:50%;display:grid;place-items:center}',
    '.rc .del svg{width:13px;height:13px}',

    '.trend{display:flex;gap:8px;padding:0 16px 4px;overflow-x:auto;scrollbar-width:none}',
    '.trend::-webkit-scrollbar{display:none}',
    '@media(min-width:760px){.trend,.recent{flex-wrap:wrap;padding:0 20px 4px}}',
    '.tq.rc{background:#fff;border:1px solid var(--ln);color:var(--ink);font-weight:500}.tq.rc svg{color:#9aa5ac}',
    '.tq{flex:none;display:flex;align-items:center;gap:6px;height:38px;padding:0 16px 0 12px;border-radius:19px;background:var(--soft);color:var(--prd);font-size:14px;font-weight:600}',
    '.tq svg{width:15px;height:15px}',
    '.tq:hover{background:var(--hov)}',
    '.center{justify-content:center;flex-wrap:wrap}',

    /* Hesaplayıcı banner */
    '.feat{display:grid;grid-template-columns:1fr;gap:14px;padding:0 16px 4px}',
    '@media(min-width:760px){.feat{grid-template-columns:1fr 1fr;gap:16px;padding:0 20px 4px}}',
    '.ft{display:block;min-width:0;width:100%;text-align:left}',
    '.ft .fi{display:block;border-radius:18px;overflow:hidden;background:var(--bg);box-shadow:0 1px 0 var(--ln)}',
    /* Görsel kırpılmadan, kendi oranıyla */
    '.ft .fi{aspect-ratio:2/1}',
    '.ft .fi img{width:100%;height:100%;object-fit:contain;display:block;transition:transform .35s}',
    '.ft:hover .fi img{transform:scale(1.05)}',
    '.ft .fn{display:flex;align-items:baseline;justify-content:space-between;gap:6px;padding:8px 2px 0}',
    '.ft .fn b{font-size:14px;font-weight:700;line-height:1.25;min-width:0}',
    '.ft .fn small{flex:none;font-size:12px;color:var(--mu)}',
    '.promo{margin:12px 16px 0;border-radius:18px;overflow:hidden;background:linear-gradient(135deg,var(--prd),var(--pr));color:#fff}',
    '@media(min-width:760px){.promo{margin:18px 20px 0}}',
    '.pm1{display:flex;align-items:center;gap:12px;padding:14px}',
    '.pbadge{width:42px;height:42px;border-radius:12px;background:rgba(255,255,255,.15);display:grid;place-items:center;flex:none}',
    '.pbadge svg{width:22px;height:22px}',
    '.pm1 .tx{flex:1;min-width:0}.pm1 b{display:block;font-size:15px}.pm1 .tx span{display:block;font-size:12.5px;color:var(--lt);margin-top:1px}',
    '.pcode{flex:none;display:flex;flex-direction:column;align-items:center;padding:6px 12px;border-radius:12px;background:#fff;color:var(--prd);border:2px dashed var(--dash)}',
    '.pcode b{font-size:14px;font-weight:800;letter-spacing:.04em}.pcode em{font-style:normal;font-size:11px;font-weight:700;color:var(--mu)}',
    '.pm2{display:flex;align-items:center;gap:8px;padding:10px 14px;background:rgba(0,0,0,.18);font-size:13px;font-weight:600}',
    '.pm2 svg{width:18px;height:18px;flex:none}',
    '.pmship b{color:#ffe08a}',
    '.xsell{flex:none;display:none;margin:0 10px 8px;padding:10px 12px 12px;border-radius:18px;background:#fff;border:1px solid var(--ln);box-shadow:0 -6px 24px rgba(7,64,79,.12)}',
    '.xsell.on{display:block;animation:xsin .3s ease-out}',
    '@keyframes xsin{from{opacity:0;transform:translateY(14px)}}',
    '@media(min-width:760px){.xsell{margin:0 20px 10px}}',
    '.xs-ok{display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:700;color:var(--ink)}',
    '.xs-ok>svg{width:18px;height:18px;color:#1f8a4c;flex:none}.xs-ok span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.xs-ok a{font-size:12.5px;font-weight:700;color:var(--pr);white-space:nowrap}',
    '.xs-ok button{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;color:var(--mu);flex:none}.xs-ok button svg{width:15px;height:15px}',
    '.xs-h{font-size:12px;font-weight:700;color:var(--mu);margin:8px 0 6px;letter-spacing:.02em}',
    '.xs-l{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.xs-i{display:flex;align-items:center;gap:8px;min-width:0;padding:6px;border-radius:12px;background:var(--bg)}',
    '.xs-i .im{position:relative;width:52px;height:52px;border-radius:10px;flex:none;background:#fff;overflow:hidden;display:grid;place-items:center}',
    '.xs-i .im img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;padding:3px;background:#fff}.xs-i .im>svg{width:20px;height:20px;color:var(--mu)}',
    '.xs-i .tx{flex:1;min-width:0}.xs-i .tx a{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12px;font-weight:600;line-height:1.25;color:var(--ink)}',
    '.xs-i .tx b{display:block;font-size:12.5px;margin-top:2px;color:var(--prd)}',
    '.xs-i .add{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:var(--pr);color:#fff;padding:0}.xs-i .add svg{width:17px;height:17px}',
    '.xs-i .add span{display:none}',
    '.xsn{display:block;font-size:11px;font-weight:600;color:var(--ok);margin-top:1px;line-height:1.2}',
    '.kt{margin:8px 0 6px}.kt-h{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:var(--prd)}.kt-h svg{width:17px;height:17px;color:var(--pr);flex:none}',
    '.kt .sbr{margin-top:6px}.kt .sbr i{animation:none}.kt small{display:block;font-size:12px;color:var(--mu);margin-top:5px}',
    '.soil{margin:12px 16px 0;padding:12px;border-radius:18px;background:#f1f8ec;border:1px solid #d9ead0}',
    '@media(min-width:760px){.soil{margin:14px 20px 0}}',
    '.so-h{display:flex;gap:10px;align-items:flex-start}.so-h>svg{width:22px;height:22px;flex:none;color:#3f7d4f;margin-top:1px}',
    '.so-h b{display:block;font-size:15px;color:#2d5a38}.so-h span{display:block;font-size:12.5px;color:#4b5f52;margin-top:2px;line-height:1.4}',
    '.so-l{display:grid;gap:6px;margin-top:10px}@media(min-width:760px){.so-l{grid-template-columns:1fr 1fr}}',
    '.so-or{font-size:12px;color:#4b5f52;margin:10px 2px 6px}.so-h span a{color:#2d5a38;font-weight:700;text-decoration:underline}',
    '.soil .xs-i{background:#fff}.xs-i .tx b em{font-style:normal;font-weight:600;font-size:11.5px;color:#3f7d4f}',
    '.shipbar{flex:none;display:none;padding:8px 14px 10px;border-top:1px solid var(--ln);background:#fff}',
    '.shipbar.on{display:block;animation:sbin .35s ease-out}',
    '@keyframes sbin{from{opacity:0;transform:translateY(8px)}}',
    '.sbt{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--ink);line-height:1.3}',
    '.sbi{width:26px;height:26px;border-radius:50%;background:var(--soft);color:var(--pr);display:grid;place-items:center;flex:none}.sbi svg{width:16px;height:16px}',
    '.sbx{flex:1;min-width:0}.sbx b{color:var(--prd)}.sbx small{float:right;color:var(--mu);font-size:12px;margin-left:8px}',
    '.sbr{height:8px;border-radius:4px;background:var(--bg);overflow:hidden;margin-top:7px}',
    '.sbr i{display:block;height:100%;width:0;border-radius:4px;transition:width .8s cubic-bezier(.2,.8,.2,1);',
    'background:linear-gradient(90deg,var(--pr),#2aa3b8);background-size:200% 100%;animation:sbmove 1.6s linear infinite}',
    '@keyframes sbmove{from{background-position:200% 0}to{background-position:0 0}}',
    '.shipbar.ok .sbi{background:#e5f6ec;color:#1f8a4c}.shipbar.ok .sbx b{color:#1f8a4c}.shipbar.ok .sbr i{background:#2fa35f}',
    '@media(min-width:760px){.shipbar{padding:10px 20px 12px}}',
    '.sh-ship{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:12px;font-size:12.5px;font-weight:600;color:var(--mu)}',
    '.sh-ship svg{width:16px;height:16px;color:var(--ok)}',
    '.banner{display:flex;align-items:center;gap:14px;margin:16px 16px 0;padding:16px;border-radius:20px;background:linear-gradient(135deg,var(--prd),var(--pr));color:#fff;text-align:left;width:calc(100% - 32px)}',
    '@media(min-width:760px){.banner{margin:20px 20px 0;width:calc(100% - 40px)}}',
    '.banner .bi{width:48px;height:48px;border-radius:14px;background:rgba(255,255,255,.14);display:grid;place-items:center;flex:none}',
    '.banner .bi svg{width:26px;height:26px}',
    '.banner div.tx{flex:1;min-width:0}',
    '.banner b{display:block;font-size:16px}',
    '.banner span{display:block;font-size:13px;color:var(--lt);margin-top:2px}',
    '.banner>svg{width:22px;height:22px;flex:none}',

    /* Kategoriler */
    // Sekmeler sığmazsa yana kayar (sıkışıp iç içe girmesin); yarım görünen son sekme kaydırılabildiğini gösterir
    '.tabs{flex:none;display:flex;gap:6px;padding:8px 10px;border-bottom:1px solid var(--ln);background:var(--bg);overflow-x:auto;overflow-y:hidden;scrollbar-width:none;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity;scroll-padding:0 10px}.tabs::-webkit-scrollbar{display:none}',
    '.tb .tl{display:none}',

    '.tb{flex:none;display:flex;align-items:center;justify-content:center;gap:6px;height:38px;padding:0 14px 0 12px;border-radius:19px;border:1.5px solid var(--ln);background:#fff;font-size:13.5px;font-weight:700;color:#4b5963;white-space:nowrap;scroll-snap-align:start;transition:background .15s,color .15s,border-color .15s}',
    '.tb svg{display:block;width:16px;height:16px;flex:none}',
    // Karışım sekmesi hafifçe öne çıkar (yeni araç)
    // Toprağını Hazırla sekmesi: çevresinde dönen ışık şeridi (yalnız transform; hareket azaltma tercihinde durur)
    '.tb[data-v="mix"]{position:relative;overflow:hidden;isolation:isolate;border-color:transparent;color:var(--prd);background:transparent}.tb[data-v="mix"] svg{color:var(--pr)}',
    '.tb[data-v="mix"]::before{content:"";position:absolute;left:50%;top:50%;width:240%;aspect-ratio:1;transform:translate(-50%,-50%);background:conic-gradient(from 0deg,var(--soft) 0 38%,var(--pr) 52%,#5cc46a 64%,#ffd54a 76%,#ff9a3c 84%,var(--soft) 96%);animation:mxspin 2.4s linear infinite;z-index:-2}',
    '.tb[data-v="mix"]::after{content:"";position:absolute;inset:2.5px;border-radius:15px;background:linear-gradient(135deg,#fff 45%,var(--soft));z-index:-1}',
    '.tb[data-v="mix"].on{color:#fff;background:transparent;border-color:transparent}.tb[data-v="mix"].on::after{background:var(--pr)}.tb[data-v="mix"].on svg{color:#fff}',
    '@keyframes mxspin{to{transform:translate(-50%,-50%) rotate(360deg)}}',
    '@media(prefers-reduced-motion:reduce){.tb[data-v="mix"]::before{animation:none;background:var(--pr)}}',
    '@media(max-width:379px){.tb{font-size:13px;padding:0 12px 0 10px}}',
    '.mx{padding:12px 14px 0;background:var(--bg);min-height:100%}',
    '.mxh{display:flex;align-items:center;gap:12px;padding:4px 2px 12px}.mxh .mxi{width:46px;height:46px;border-radius:14px;background:var(--pr);color:#fff;display:grid;place-items:center;flex:none}.mxh .mxi svg{width:26px;height:26px}.mxh b{display:block;font-size:17px;color:var(--prd)}.mxh span{display:block;font-size:13px;color:var(--mu);line-height:1.4;margin-top:2px}',
    '.mxseg{display:flex;background:#fff;border:1.5px solid var(--ln);border-radius:14px;padding:4px;gap:4px;margin-bottom:10px}.mxseg button{flex:1;height:38px;border-radius:10px;font-size:13.5px;font-weight:800;color:var(--mu)}.mxseg button.on{background:var(--soft);color:var(--prd)}',
    '.mxk{background:#fff;border:1px solid var(--ln);border-radius:16px;padding:14px;margin-bottom:10px}',
    '.lhac{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:44px;margin-top:10px;border-radius:12px;border:1.5px dashed var(--pr);color:var(--pr);font-weight:800;font-size:14px;background:#fff}.lhac svg,.lh-h svg{width:18px;height:18px}',
    '.lh{margin-top:10px;background:#fff;border:1.5px solid var(--pr);border-radius:16px;padding:12px}.lh-h{display:flex;align-items:center;gap:8px;color:var(--prd);margin-bottom:8px}.lh-h b{font-size:15px}',
    '.lh-s{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 -2px 10px;padding:0 2px}.lh-s::-webkit-scrollbar{display:none}.lh-s button{flex:none;height:34px;padding:0 12px;border-radius:17px;border:1.5px solid var(--ln);font-size:13px;font-weight:700;color:var(--ink);background:#fff;white-space:nowrap}.lh-s .on{border-color:var(--pr);background:var(--soft);color:var(--prd)}',
    '.lh-f{display:flex;gap:8px;flex-wrap:wrap}.lh-f label{flex:1;min-width:80px;display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:700;color:var(--mu)}.lh-f input{height:42px;border:1.5px solid var(--ln);border-radius:12px;padding:0 10px;font:inherit;font-size:16px;font-weight:800;color:var(--ink);width:100%;min-width:0}.lh-f input:focus{outline:0;border-color:var(--pr)}.lh-f input::placeholder{font-size:13px;font-weight:600}',
    '.lh-r{margin-top:10px}.lh-i{font-size:13px;color:var(--mu);margin:0}.lh-t b{display:block;font-size:22px;color:var(--prd)}.lh-t span{font-size:12.5px;color:var(--mu)}',
    '.lh-o{display:flex;align-items:center;gap:10px;margin-top:10px;padding:10px;border-radius:12px;background:var(--bg)}.lh-o span{flex:1;min-width:0;font-size:13.5px}.lh-o small{display:block;font-size:12px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lh-o button{flex:none;display:flex;align-items:center;gap:6px;height:38px;padding:0 12px;border-radius:12px;background:var(--pr);color:#fff;font-weight:800;font-size:13px}.lh-o button svg{width:16px;height:16px}.lh .kbtn{margin-top:10px}',
    '.mxw{display:flex;gap:6px;margin-bottom:12px}.mxw button{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:5px;padding:8px 4px;border-radius:12px;background:#fff;border:1.5px solid var(--ln);color:var(--mu);font-size:12px;font-weight:800}.mxw i{font-style:normal;width:26px;height:26px;border-radius:50%;background:var(--bg);display:grid;place-items:center;font-size:13px}.mxw i svg{width:15px;height:15px}.mxw span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}.mxw .on{border-color:var(--pr);color:var(--prd);background:var(--soft)}.mxw .on i{background:var(--pr);color:#fff}.mxw .ok{color:var(--prd)}.mxw .ok i{background:var(--soft);color:var(--prd)}.mxw button[disabled]{opacity:.5}',
    '.mxip{font-size:13px;color:var(--mu);line-height:1.45;margin:0 0 10px}.mxip b{color:var(--prd)}.mxs2{font-size:12px;font-weight:800;color:var(--mu);margin:12px 0 6px}.mxgb{display:inline-flex;align-items:center;gap:6px;color:var(--pr);font-weight:800;font-size:13.5px;padding:6px 2px 12px}.mxgb svg{width:16px;height:16px}',
    '.mx .mxq button{width:36px;height:36px;border-color:var(--pr);color:var(--pr)}.mx .mxq svg{width:16px;height:16px}.mx .mxq b{min-width:64px}',
    '.mxlq{display:flex;align-items:center;gap:10px;margin-top:12px}.mxlq button{width:44px;height:44px;border-radius:50%;border:1.5px solid var(--pr);color:var(--pr);display:grid;place-items:center;background:#fff;flex:none}.mxlq svg{width:18px;height:18px}.mxlq label{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;color:var(--mu)}.mxlq input{width:110px;height:44px;border:1.5px solid var(--ln);border-radius:12px;padding:0 12px;font:inherit;font-size:18px;font-weight:800;text-align:right;color:var(--ink)}.mxlq input:focus{outline:0;border-color:var(--pr)}',
    '.mxs{display:flex;align-items:center;gap:10px;margin-bottom:10px}.mxs i{font-style:normal;width:26px;height:26px;border-radius:50%;background:var(--soft);color:var(--prd);display:grid;place-items:center;font-size:13px;font-weight:800;flex:none}.mxs b{font-size:15px;flex:1}.mxs small{font-size:12px;color:var(--mu);font-weight:400}.mxs .mx0{color:var(--pr);font-weight:700;font-size:13px}',
    '.mx-f{display:flex;gap:8px;margin:0 0 10px}.mx-f input{flex:1;min-width:0;height:44px;border:1.5px solid var(--ln);border-radius:12px;padding:0 12px;font:inherit;font-size:15px;background:var(--bg)}.mx-f input:focus{outline:0;border-color:var(--pr);background:#fff}.mx-f button{flex:none;height:44px;padding:0 16px;border-radius:12px;background:var(--pr);color:#fff;font-weight:800;font-size:14px}',
    '.mx-c{display:flex;flex-wrap:wrap;gap:6px}.mx-c button{padding:6px 11px;border-radius:15px;border:1px solid var(--ln);font-size:12.5px;font-weight:700;background:#fff;color:#4b5963}.mx-c button:hover{border-color:var(--pr);color:var(--pr)}',
    '.mx-m{font-size:13px;color:var(--prd);background:var(--soft);border-radius:10px;padding:8px 10px;margin:10px 0 0}.mx-w{color:#9a5b00;background:#fff6e5}',
    '.mxo{background:var(--bg);border-radius:14px;padding:12px 14px;margin-bottom:12px}.mxo-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.mxo-h b{font-size:16px;color:var(--prd)}.mxt{font-size:11.5px;font-weight:800;color:var(--prd);background:var(--soft);border-radius:10px;padding:3px 9px}',
    '.mxo-p{font-size:26px;font-weight:800;color:var(--prd);margin:6px 0 2px;letter-spacing:-.3px}.mxo-d{font-size:13px;color:var(--mu)}.mxo-k{display:inline-flex;align-items:center;gap:6px;margin-top:8px;font-size:12.5px;font-weight:700;color:#4b5963;background:#fff;border:1px solid var(--ln);border-radius:14px;padding:4px 10px}.mxo-k svg{width:16px;height:16px}.mxo-k.ok{color:var(--prd);border-color:var(--pr)}',
    '.mxbr{display:flex;height:12px;border-radius:6px;overflow:hidden;margin:2px 0 6px;background:var(--bg)}.mxbr span{display:block;height:100%;transition:width .2s}',
    '.mx .kr{gap:10px}.mx .kr .dot{width:12px;height:12px;border-radius:4px;flex:none;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}.mx .kn small{display:block;font-size:12px;color:var(--mu)}.mx .kq b{min-width:58px;font-size:13px}.mx .kr:last-child{border-bottom:0}',
    '.mx-f1 .mxs{margin-top:14px}.mx-f1 .mxs:first-child{margin-top:0}.mx-go{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:48px;margin-top:14px;border-radius:12px;background:var(--pr);color:#fff;font-weight:800;font-size:15.5px}.mx-go svg{width:18px;height:18px}',
    '.mxe{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:42px;margin-top:12px;border-radius:12px;border:1.5px dashed var(--pr);color:var(--pr);font-weight:800;font-size:14px;background:#fff}.mxe svg{width:17px;height:17px}',
    '.mxa{margin-top:12px}.mxa .mxa-t{font-size:12.5px;font-weight:700;color:var(--mu);margin-bottom:8px}.mxa .mxa-t small{font-weight:400}.mxa .mx-c button{display:flex;align-items:center;gap:6px}.mxa .mx-c .dot{width:10px;height:10px;border-radius:3px}',
    '.mx-l{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.mx-l .vo{padding:8px 12px}.mx-l label{display:flex;align-items:center;gap:6px;font-size:13.5px;font-weight:700;color:var(--mu)}.mx-l input{width:96px;height:40px;border:1.5px solid var(--ln);border-radius:12px;padding:0 10px;font:inherit;font-size:15px;font-weight:800;text-align:right;color:var(--ink)}.mx-l input:focus{outline:0;border-color:var(--pr)}.mxk .hint{font-size:12px;color:var(--mu);margin:8px 0 0;line-height:1.4}',
    '.mx-s{position:sticky;bottom:0;z-index:3;margin:0 -14px;padding:10px 14px calc(10px + env(safe-area-inset-bottom));background:#fff;border-top:1px solid var(--ln);box-shadow:0 -6px 18px rgba(0,0,0,.06)}.mx-s .sh-f{margin-top:0}.mx-s .bhint{margin:6px 0 0;font-size:11.5px;color:var(--mu)}.mx-s .pk{font-size:12px;color:var(--mu);margin-bottom:6px}',

    /* Kullanım rehberi */
    '.gd{padding:16px 16px 8px}',
    '@media(min-width:760px){.gd{padding:20px}}',
    '.gd-h b{display:block;font-size:22px;font-weight:800}',
    '.gd-h p{font-size:14px;color:var(--mu);margin-top:4px}',
    '.field.gq{margin-top:14px;height:50px;background:#fff;border-color:var(--pr)}',
    '.field.gq>svg{color:var(--ok)}',
    '.gres .gcard{margin:12px 0 0}',
    '.gsw{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:14px 0 4px}',
    '.gsw::-webkit-scrollbar{display:none}',
    '.gsw button{flex:none;height:38px;padding:0 16px;border-radius:19px;border:1.5px solid var(--ln);font-size:14px;font-weight:700}',
    '.gsw button.on{background:var(--pr);border-color:var(--pr);color:#fff}',
    '.gcat{margin:18px 0 8px;font-size:12.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--mu)}',
    '.gg{border:1px solid var(--ln);border-radius:16px;margin-bottom:8px;overflow:hidden}',
    '.gg summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:10px;padding:12px 14px}',
    '.gg summary::-webkit-details-marker{display:none}',
    '.gg summary div{flex:1;min-width:0}',
    '.gg summary b{display:block;font-size:15px}',
    '.gg summary small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12.5px;color:var(--mu);margin-top:2px}',
    '.gg summary>svg{width:18px;height:18px;color:var(--mu);flex:none;transition:transform .2s}',
    '.gg[open] summary>svg{transform:rotate(90deg)}',
    '.gg[open] summary{border-bottom:1px solid var(--ln)}',
    '.gg .pl{padding:10px 14px 0;font-size:12.5px;color:var(--mu)}',
    '.steps{padding:8px 14px 12px}',
    '.sr{display:grid;grid-template-columns:1fr auto;gap:2px 12px;padding:9px 0;align-items:center}',
    '.sr+.sr{border-top:1px dashed var(--ln)}',
    '.sr b{font-size:14px}',
    '.sr span{grid-column:1;font-size:12.5px;color:var(--mu)}',
    '.sr em{grid-row:1/span 2;grid-column:2;font-style:normal;text-align:right;font-size:14.5px;font-weight:800;color:var(--prd);background:var(--soft);padding:6px 10px;border-radius:10px;white-space:nowrap}',
    '.sr em small{display:block;font-size:11px;font-weight:600;color:var(--mu)}',
    '.glink{display:flex;align-items:center;gap:8px;margin:4px 14px 12px;font-size:13.5px;font-weight:700;color:var(--pr)}',
    '.glink svg{width:16px;height:16px}',
    '.gprod{display:flex;align-items:center;gap:12px;margin-top:16px;padding:10px;border-radius:16px;background:var(--bg)}',
    '.gprod .im{width:56px;height:56px;background:#fff}.gprod .im img{object-fit:contain}',
    '.gprod div.tx{flex:1;min-width:0}.gprod b{display:block;font-size:14px}.gprod small{font-size:12.5px;color:var(--mu)}',
    '.gprod>svg{width:18px;height:18px;color:var(--pr)}',
    '.gnote{margin-top:14px;padding:12px 14px;border-radius:14px;background:#fff6e5;color:#6b4a00;font-size:12.5px;line-height:1.45}',
    '.gcard{margin:12px 16px 0;border:1.5px solid var(--pr);border-radius:18px;overflow:hidden}',
    '@media(min-width:760px){.gcard{margin:14px 20px 0}}',
    '.gcard .gc-h{display:flex;align-items:center;gap:10px;padding:12px 14px;background:var(--soft)}',
    '.gcard .gc-h>svg{width:22px;height:22px;color:var(--pr);flex:none}',
    '.gcard .gc-h b{display:block;font-size:15px;color:var(--prd)}.gcard .gc-h small{font-size:12.5px;color:var(--mu)}',
    '.gcard .gc-f{display:flex;gap:8px;padding:0 14px 12px}',
    '.gcard .gc-f a{flex:1;display:flex;align-items:center;justify-content:center;height:38px;border-radius:12px;font-size:13px;font-weight:700;background:var(--bg)}',
    '.gcard .gc-f a.pri{background:var(--pr);color:#fff}',
    /* Ak Bilge */
    '.akt{display:none;flex:1;min-width:0;font-size:16px;font-weight:800;color:var(--prd);padding-left:4px}',
    '.akm .field{display:none}.akm .akt{display:block}.akm .cta,.akm .xsell{display:none!important}',
    '.mxm .field{display:none}.mxm .akt{display:block}.mxm .cta,.mxm .xsell{display:none!important}',
    // Kendin Tasarla sekmesi: araç panelin tamamını kullanır (masaüstünde panel genişler)
    '.tsm .field{display:none}.tsm .akt{display:block}.tsm .cta,.tsm .xsell,.tsm .shipbar,.tsm .mfoot,.tsm .tools{display:none!important}',
    '.tsm .body{overflow:hidden;padding:0}.tsm .idle,.tsm .pane.tasar.on{height:100%}.pane.tasar.on{display:block}',
    '.pane.tasar .tsy{display:grid;place-items:center;height:100%;min-height:300px;color:#5f6b70;font-size:14px}',
    '@media(min-width:760px){.panel.tsm{width:min(1360px,calc(100vw - 32px));height:min(92vh,880px);top:3vh}}',
    '.akf{display:none;flex:none;gap:8px;align-items:flex-end;padding:8px 12px calc(8px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--ln);background:#fff}',
    '.akm .akf{display:flex}',
    '.akf textarea{flex:1;min-width:0;height:46px;min-height:46px;max-height:156px;border-radius:23px;border:2px solid var(--ln);padding:11px 16px;font:inherit;font-size:16px;line-height:1.35;color:var(--ink);background:var(--bg);outline:0;resize:none;overflow-y:auto;display:block}',
    '.akf textarea:focus{border-color:var(--pr);background:#fff}',
    '.akf .akmic{background:var(--soft);color:var(--pr)}.akf .akmic.on{background:var(--ac);color:#fff;animation:mic 1.2s ease-in-out infinite}',
    '@keyframes mic{0%,100%{box-shadow:0 0 0 0 rgba(215,55,47,.45)}50%{box-shadow:0 0 0 8px rgba(215,55,47,0)}}',
    '.akf button{flex:none;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;background:var(--pr);color:#fff}.akf button svg{width:20px;height:20px}',
    '.akh{display:flex;align-items:center;gap:12px;padding:14px 16px 6px}',
    '.akh img{width:64px;height:64px;flex:none;object-fit:contain}',
    '.akh b{display:block;font-size:17px;color:var(--prd)}.akh span{display:block;font-size:13px;color:var(--mu);line-height:1.35;margin-top:2px}',
    '.akh>div{flex:1;min-width:0}.aknew{flex:none;font-size:12.5px;font-weight:700;color:var(--pr);padding:8px 10px;border-radius:12px;background:var(--soft)}',
    '.akwrap{padding:4px 12px 12px}',
    '.akm-b{display:flex;gap:8px;align-items:flex-end;margin:10px 0 0}',
    '.akav{width:44px;height:44px;flex:none;object-fit:contain}',
    '.akbub{max-width:min(560px,calc(100% - 52px));padding:10px 14px;border-radius:18px;font-size:14.5px;line-height:1.45;word-wrap:break-word}',
    '.akm-b .akbub{background:var(--bg);border-bottom-left-radius:6px;color:var(--ink)}',
    '.akbub p+p,.akbub ul+p,.akbub p+ul{margin-top:6px}.akbub ul{padding-left:18px}.akbub li{margin:2px 0}',
    '.akbub .aks{font-size:11.5px;color:var(--mu);margin-top:8px}.akbub .akn{font-size:12px;color:var(--mu);margin-top:8px}',
    '.akm-u{display:flex;justify-content:flex-end;margin:14px 0 0}.akm-u .akbub{background:var(--pr);color:#fff;border-bottom-right-radius:6px}',
    /* Açılış ekranı: konu kartları, açılan sorular, çok satanlar şeridi */
    '.akbas{margin:12px 0 0}',
    '.akpg{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:8px 12px 8px 8px;margin:0 0 8px;border-radius:14px;background:var(--soft);border:1.5px solid var(--lt)}',
    '.akpg .im{width:46px;height:46px;flex:none;border-radius:10px;overflow:hidden;background:#fff;display:grid;place-items:center}.akpg .im img{width:100%;height:100%;object-fit:contain}',
    '.akpg small{display:block;font-size:11.5px;color:var(--mu)}.akpg b{display:block;font-size:13.5px;color:var(--prd);line-height:1.3}',
    '.akgo{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.akgo button{display:flex;align-items:center;gap:9px;text-align:left;padding:10px;border-radius:14px;background:#fff;border:1.5px solid var(--lt);min-height:60px;transition:border-color .15s,background .15s}',
    '.akgo button:hover{border-color:var(--pr)}.akgo button.on{border-color:var(--pr);background:var(--soft)}',
    '.akgo i{width:34px;height:34px;border-radius:50%;background:var(--soft);color:var(--pr);display:grid;place-items:center;flex:none}.akgo button.on i{background:#fff}',
    '.akgo i svg{width:17px;height:17px}.akgo span{min-width:0}',
    '.akgo b{display:block;font-size:13.5px;color:var(--prd);line-height:1.25}.akgo small{display:block;font-size:11.5px;color:var(--mu);line-height:1.3;margin-top:2px}',
    '.akopts{display:none;flex-wrap:wrap;gap:6px;margin:8px 0 0}.akopts.on{display:flex}',
    '.akopts button{font-size:13px;font-weight:600;color:var(--pr);background:#fff;border:1.5px solid var(--lt);border-radius:16px;padding:7px 12px;text-align:left}',
    '.akopts button:hover{border-color:var(--pr)}',
    '.akkargo{display:inline-flex;align-items:center;gap:6px;margin:12px 0 0;font-size:13px;font-weight:600;color:var(--pr);padding:6px 2px}.akkargo svg{width:16px;height:16px}',
    '.akpw{margin:8px 0 0 52px}.akpw .soil{margin:0}.akp{display:grid;gap:6px}@media(min-width:760px){.akp{grid-template-columns:1fr 1fr}}',
    '.akc{margin:8px 0 0 52px}.akc p{font-size:13px;color:var(--mu);margin-bottom:6px}.akc-l{display:flex;gap:8px;flex-wrap:wrap}',
    '.akc a{display:flex;align-items:center;gap:7px;height:40px;padding:0 14px;border-radius:20px;font-size:13.5px;font-weight:700}.akc a svg{width:18px;height:18px}',
    '.akc .wa{background:#25a162;color:#fff}.akc .tel{background:var(--bg);color:var(--ink)}',
    '.aklive{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:0 16px 6px 92px;font-size:12.5px;color:var(--mu)}',
    '.aklive a{display:inline-flex;align-items:center;gap:5px;font-weight:700;color:var(--pr)}.aklive a svg{width:15px;height:15px}',
    '@media(min-width:760px){.aklive{padding:0 20px 6px 96px}}',
    '.akfb{display:flex;align-items:center;gap:8px;margin:6px 0 0 52px;font-size:12.5px;color:var(--mu)}',
    '.akfb button{font-size:12.5px;font-weight:700;color:var(--pr);border:1.5px solid var(--lt);border-radius:14px;padding:4px 12px;background:#fff}',
    '.akfb button:hover{border-color:var(--pr)}',
    '.akdots{display:flex;gap:5px;padding:4px 2px}.akdots i{width:7px;height:7px;border-radius:50%;background:var(--mu);opacity:.35;animation:akd 1s infinite}',
    '.akdots i:nth-child(2){animation-delay:.15s}.akdots i:nth-child(3){animation-delay:.3s}',
    '@keyframes akd{0%,100%{opacity:.25}50%{opacity:.9}}',
    '@media(min-width:760px){.akh{padding:18px 20px 6px}.akwrap{padding:4px 20px 14px}.akf{padding:10px 20px 12px}}',
    '.tb.on{background:var(--pr);border-color:var(--pr);color:#fff}.tb.on svg{color:#fff}',
    '.hw{display:block}.cside{display:none}',
    '@media(min-width:760px){.hw{display:grid;grid-template-columns:250px minmax(0,1fr);align-items:start}',
    ' .cside{display:block;position:sticky;top:0;max-height:calc(min(84vh,760px) - 170px);overflow-y:auto;padding:0 8px 16px 12px;border-right:1px solid var(--ln);scrollbar-width:thin}',
    ' .hw .catsec{display:none}.hm{min-width:0}}',
    '.cside .h{padding:18px 8px 8px}',
    '.tr{display:flex;align-items:center;gap:8px;width:100%;min-height:40px;padding:8px 10px;border-radius:12px;text-align:left;font-size:14px;font-weight:600;color:#33414b}',
    '.tr:hover{background:var(--bg)}',
    '.tr>svg{width:16px;height:16px;flex:none;color:var(--mu);transition:transform .2s}',
    '.tr>i{width:16px;flex:none}',
    '.tr.op>svg{transform:rotate(90deg)}',
    '.tr span{flex:1;min-width:0;line-height:1.3}',
    '.tr small{flex:none;font-size:12px;font-weight:600;color:var(--mu);background:var(--bg);border-radius:10px;padding:1px 8px}',
    '.tr.on{background:var(--soft);color:var(--prd)}.tr.on small{background:#fff}',
    '.tr.d1{padding-left:34px;font-weight:500;min-height:36px;font-size:13.5px}',
    '.tr.d2{padding-left:48px;font-weight:500;min-height:34px;font-size:13px}',
    '.catsec{margin:12px 16px 0;border-radius:18px;background:var(--soft);overflow:hidden}',
    '.cx{display:flex;align-items:center;gap:12px;width:100%;padding:12px 14px;text-align:left}',
    '.cxi{width:42px;height:42px;border-radius:13px;background:var(--pr);color:#fff;display:grid;place-items:center;flex:none}',
    '.cxi svg{width:20px;height:20px}',
    '.cxt{flex:1;min-width:0}.cxt b{display:block;font-size:15.5px;font-weight:800;color:var(--prd)}',
    '.cxt small{display:block;font-size:12.5px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:1px}',
    '.cxa{width:32px;height:32px;border-radius:50%;background:#fff;display:grid;place-items:center;color:var(--pr);flex:none}',
    '.cxa svg{width:16px;height:16px;transform:rotate(90deg);transition:transform .2s}',
    '.catsec.open .cxa svg{transform:rotate(-90deg)}',
    '.catsec .clist{background:#fff;margin:0 6px 6px;border-radius:14px;padding:0 6px}',
    '.clist{padding:0 8px}',
    '@media(min-width:760px){.clist{display:grid;grid-template-columns:1fr 1fr;gap:4px 8px;padding:0 12px}}',
    '.li{display:flex;align-items:center;gap:12px;width:100%;padding:8px;border-radius:16px;text-align:left}',
    '.li:hover{background:var(--bg)}',
    '.li .im{width:56px;height:56px;border-radius:14px;background:#fff;border:1px solid var(--ln)}',
    '.li .im img{object-fit:contain;padding:4px}',
    '@media(max-width:759px){.clist .li,.list .li{border-radius:0;padding:10px 8px}.clist .li+.li,.list .li+.li{border-top:1px solid var(--ln)}}',
    '.li .n{flex:1;min-width:0;font-size:15px;font-weight:600}',
    '.li .n small{display:block;color:var(--mu);font-size:13px;font-weight:500;margin-top:1px}',
    '.li>svg{width:18px;height:18px;color:#a7b1b7;flex:none}',
    '.li .ico{width:44px;height:44px;border-radius:14px;background:var(--soft);display:grid;place-items:center;color:var(--pr);flex:none}',
    '.li .ico svg{width:20px;height:20px}',
    '.list{padding:0 8px}',
    '@media(min-width:760px){.list{padding:0 12px}}',

    '.crumb{display:flex;align-items:center;gap:8px;padding:12px 10px 0}',
    '.crumb button{display:flex;align-items:center;gap:4px;height:36px;padding:0 12px 0 6px;border-radius:18px;font-size:14px;font-weight:600;color:var(--mu)}',
    '.crumb button:hover{background:var(--bg)}',
    '.crumb svg{width:18px;height:18px}',
    '.ctitle{display:flex;align-items:baseline;justify-content:space-between;gap:2px 10px;padding:16px 16px 12px;font-size:22px;font-weight:800}',
    '.ctitle small{font-size:13px;font-weight:600;color:var(--mu)}',
    '.ctitle{flex-wrap:wrap}.ctitle span{flex:1;min-width:0}.ctitle em{flex-basis:100%;font-style:normal;font-size:12.5px;font-weight:700;color:var(--mu);letter-spacing:.02em}',
    '.cban{margin:8px 16px 4px;border-radius:18px;overflow:hidden;background:var(--bg)}',
    '@media(min-width:760px){.cban{margin:8px 20px 4px}}',
    '.cban img{width:100%;height:auto;display:block}',
    '.ctools{display:flex;gap:8px;padding:12px 16px 12px;overflow-x:auto;scrollbar-width:none;white-space:nowrap}',
    '.ctools::-webkit-scrollbar{display:none}',
    '@media(min-width:760px){.ctools{padding:12px 20px}}',
    '@media(min-width:760px){.ctitle{padding:18px 20px 12px}}',
    '.all-in{display:flex;align-items:center;justify-content:space-between;margin:0 16px 10px;padding:14px 16px;border-radius:16px;background:var(--pr);color:#fff;font-weight:700;font-size:14.5px}',
    '.all-in{width:calc(100% - 32px);text-align:left}',
    '@media(min-width:760px){.all-in{margin:0 20px 10px;width:calc(100% - 40px)}}',
    '.all-in svg{width:18px;height:18px}',

    '.im{flex:none;border-radius:12px;background:var(--bg);overflow:hidden;display:grid;place-items:center;color:#a9c3cc;position:relative}',
    '.im img{width:100%;height:100%;object-fit:cover;display:block;opacity:0;transition:opacity .25s}',
    '.im img.ok{opacity:1}',
    // Görsel inene kadar sade yer tutucu (animasyonsuz: kaydırırken telefonu yormaz)
    '.im:has(img:not(.ok)){background:#eef2f3 !important}',
    '.im>svg{width:42%;height:42%}',

    /* Sonuçlar */
    '.cats{display:flex;gap:8px;padding:12px 16px 0;overflow-x:auto;scrollbar-width:none}',
    '@media(min-width:760px){.cats{padding:14px 20px 0}}',
    '.cats::-webkit-scrollbar{display:none}',
    '.cc{flex:none;display:flex;align-items:center;gap:6px;height:34px;padding:0 14px;border-radius:17px;border:1.5px solid var(--ln);font-size:13.5px;font-weight:600;white-space:nowrap}',
    '.cc small{color:var(--mu);font-weight:500}',
    '.cc:hover{border-color:var(--pr);color:var(--pr)}',
    '.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:0 12px}',
    '@media(min-width:760px){.grid{grid-template-columns:repeat(3,1fr);gap:14px;padding:0 20px}}',
    '@media(min-width:960px){.grid{grid-template-columns:repeat(4,1fr)}}',
    '.card{display:flex;flex-direction:column;border-radius:18px;border:1px solid var(--ln);overflow:hidden;background:#fff;transition:box-shadow .15s,border-color .15s;min-width:0}',
    '.card:hover,.card.sel{border-color:#c8d5da;box-shadow:0 8px 22px rgba(10,40,55,.08)}',
    '.card>a.ph{position:relative;display:block;aspect-ratio:1/1;background:#fff}',
    '.card>a.ph .im{position:absolute;inset:0;border-radius:0;background:#fff;width:auto;height:auto}',
    // Görsel kutunun içinde mutlak konumlu: yükseklik ızgara hücresinden çözülmüyordu, dikey görseller taşıp kırpılıyordu
    '.card>a.ph img{position:absolute;inset:0;object-fit:contain;padding:8px;box-sizing:border-box}',
    '.off{position:absolute;left:8px;top:8px;background:var(--ac);color:#fff;font-size:11.5px;font-weight:800;padding:3px 8px;border-radius:8px}',
    '.oosb{position:absolute;left:8px;bottom:8px;background:rgba(20,33,43,.78);color:#fff;font-size:11.5px;font-weight:700;padding:3px 8px;border-radius:8px}',
    '.cb{flex:1;display:flex;flex-direction:column;gap:6px;padding:10px 12px 12px}',
    // Ad 4 satıra kadar tam görünür (uzun ölçülü adlar kesilmesin); aynı sıradaki kartlar ızgarada eşit boyda kalır
    '.pname{font-size:14px;font-weight:600;line-height:1.3;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;min-height:2.6em}',
    '@media(max-width:759px){.pname{font-size:13px}}',
    'mark{background:none;color:var(--pr);font-weight:800}',
    '.vchip{align-self:flex-start;font-size:11.5px;font-weight:700;color:var(--prd);background:var(--soft);padding:3px 8px;border-radius:7px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.badges{display:flex;flex-wrap:wrap;gap:4px}',
    '.hot{display:flex;gap:10px;overflow-x:auto;padding:0 16px 6px;scrollbar-width:none;scroll-snap-type:x proximity}',
    '.hot::-webkit-scrollbar{display:none}',
    '@media(min-width:760px){.hot{padding:0 20px 6px}}',
    '.hp{flex:0 0 138px;scroll-snap-align:start;display:flex;flex-direction:column;border:1px solid var(--ln);border-radius:16px;padding:8px;background:#fff}',
    '.hp:hover{border-color:var(--pr)}',
    '.hp .im{width:100%;height:112px;background:#fff}.hp .im img{object-fit:contain}',
    '.hp .hb{align-self:flex-start;margin-top:7px;font-size:11px;font-weight:700;padding:2px 7px;border-radius:8px;background:#fff3d6;color:#8a5a00}',
    '.hp b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:6px;font-size:13px;font-weight:600;line-height:1.3;min-height:34px}',
    '.hp small{margin-top:4px;font-size:14px;font-weight:800;color:var(--prd)}',
    '.badge.best,.badge.own{display:inline-flex;align-items:center;gap:3px}.badge svg{width:11px;height:11px}',
    '.badge.best{background:#fff3d6;color:#8a5a00}.badge.own{background:var(--soft);color:var(--prd)}',
    '.trust{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 16px 0}',
    '@media(min-width:760px){.trust{margin:12px 20px 0}}',
    '.tru{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 6px;border-radius:14px;border:1px solid var(--ln);text-align:center}',
    '.tru>svg{width:22px;height:22px;color:var(--pr)}',
    '.tru b{display:block;font-size:12.5px;line-height:1.25;color:var(--ink)}.tru small{display:block;font-size:11px;color:var(--mu);margin-top:2px;line-height:1.3}',
    '@media(min-width:760px){.tru{flex-direction:row;text-align:left;padding:10px 12px}.tru b{font-size:13px}}',
    '.badge{align-self:flex-start;background:#fdecea;color:var(--ac);font-weight:700;font-size:11px;padding:2px 7px;border-radius:6px}',
    '.pr{margin-top:auto;display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}',
    '.pr b{font-size:16px;font-weight:800}',
    '.pr b.dsc{color:var(--ac)}',
    '.pr s{font-size:12px;color:#99a4ab}',
    '.pr small{width:100%;font-size:11px;color:var(--mu);margin-top:-4px}',
    '.acts{display:flex;gap:6px}',
    '.acts a,.acts button{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;height:38px;border-radius:12px;font-size:13px;font-weight:700;white-space:nowrap}',
    '.acts .see{background:var(--bg);color:var(--ink)}',
    '.acts .add{background:var(--pr);color:#fff}',
    '.acts .add svg{width:17px;height:17px}',
    '.acts .add[disabled]{background:#d5dde1;color:#7b878e;cursor:default}',
    '.acts .add.ok{background:var(--ok)}',
    '@media(max-width:380px){.acts .see{flex:0 0 auto;padding:0 10px}.acts .add span{display:none}}',
    '.more{display:block;margin:16px auto 4px;height:42px;padding:0 22px;border-radius:21px;background:var(--bg);font-size:14px;font-weight:700}',
    '.more:hover{background:var(--ln)}',

    '.cta{flex:none;display:none;padding:10px 16px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--ln);background:#fff}',
    '.typing .cta.on{display:block}',
    '.cta a{display:flex;align-items:center;justify-content:center;gap:8px;height:46px;border-radius:23px;background:var(--ink);color:#fff;font-weight:700;font-size:14.5px}',
    '.cta a span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.cta svg{width:18px;height:18px;flex:none}',

    '.empty{padding:40px 24px 12px;text-align:center}',
    '.dym{margin:12px 16px 2px;padding:10px 14px;border-radius:14px;background:var(--soft);color:var(--prd);font-size:14px;line-height:1.45}',
    '.dym button{color:var(--pr);font-weight:700;text-decoration:underline;text-underline-offset:2px}',
    '.dym small{display:block;color:var(--mut,#5b6b70);font-size:13px;margin-top:2px}',
    '.empty .ic{width:60px;height:60px;border-radius:50%;background:var(--soft);display:grid;place-items:center;margin:0 auto 14px;color:var(--pr)}',
    '.empty .ic svg{width:26px;height:26px}',
    '.empty b{display:block;font-size:17px;margin-bottom:6px}',
    '.empty p{color:var(--mu);font-size:14.5px}',
    '.empty p a{color:var(--pr);font-weight:700}',
    '.spin{width:28px;height:28px;border:3px solid var(--ln);border-top-color:var(--pr);border-radius:50%;margin:48px auto;animation:sp .8s linear infinite}',
    '@keyframes sp{to{transform:rotate(360deg)}}',

    /* Varyant seçimi (alttan açılan) */
    '.sheet{position:absolute;inset:0;z-index:5;display:none;background:rgba(10,24,32,.35)}',
    '.sheet.on{display:flex;align-items:flex-end}',
    '.sh-in{width:100%;max-height:80%;overflow-y:auto;background:#fff;border-radius:22px 22px 0 0;padding:16px 16px calc(16px + env(safe-area-inset-bottom,0px));animation:up .2s ease-out}',
    '@media(min-width:760px){.sheet.on{align-items:center;justify-content:center}.sh-in{width:440px;border-radius:22px}}',
    '.sh-h{display:flex;gap:12px;align-items:center}',
    '.sh-h .im{width:64px;height:64px;background:#fff;border:1px solid var(--ln)}',
    '.sh-h .im img{object-fit:contain}',
    '.sh-h b{flex:1;font-size:15px;line-height:1.3}',
    '.sh-h button{width:36px;height:36px;border-radius:50%;background:var(--bg);display:grid;place-items:center;flex:none}',
    '.sh-h button svg{width:16px;height:16px}',
    '.sh-l{font-size:13px;font-weight:700;color:var(--mu);margin:16px 0 8px}',
    /* Bilge Bey "Hepsini sepete ekle" penceresi */
    '.so-tf{margin:8px 0 6px;padding:10px 12px;border-radius:12px;background:var(--soft);font-size:13.5px;line-height:1.45}.so-tf b{display:block;font-size:13px;margin-bottom:3px}.so-tf small{display:block;margin-top:4px;color:var(--mu);font-size:12px}',
    '.kbtn{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;height:40px;margin:9px 0 0;border-radius:20px;background:var(--pr);color:#fff;font-weight:800;font-size:13.5px}.kbtn svg{width:16px;height:16px}',
    '.kar .kr{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--ln)}.kar .kn{flex:1;min-width:0;font-size:13.5px}.kar .kq{display:flex;align-items:center;gap:6px}.kar .kq b{min-width:44px;text-align:center;font-size:13.5px}',
    '.kar .kq button{width:28px;height:28px;border-radius:50%;border:1px solid var(--ln);display:grid;place-items:center;background:#fff}.kar .kq button[disabled]{opacity:.35}.kar .kq svg{width:14px;height:14px}.kar .kp{width:84px;text-align:right;font-weight:700;font-size:13.5px}',
    '.kar .sh-l small{font-weight:400;color:var(--mu)}.kar .kek{margin:10px 0 2px}.kar .kek summary{cursor:pointer;color:var(--pr);font-weight:700;font-size:13.5px;margin-bottom:8px}.kar .ksum{display:flex;justify-content:space-between;padding:10px 0 4px;color:var(--mu);font-size:13px}',
    '.akmore{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;height:40px;margin:8px 0 0;border-radius:20px;border:1px solid var(--ln);background:#fff;color:var(--pr);font-weight:700;font-size:14px;text-decoration:none}.akmore svg{width:16px;height:16px}',
    '.akall{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:42px;margin:8px 0 0;border-radius:21px;background:var(--pr);color:#fff;font-weight:800;font-size:14px}.akall svg{width:17px;height:17px}',
    '.bun .sh-h b{font-size:16px;color:var(--prd)}.bhint{font-size:12.5px;color:var(--mu);margin:4px 0 6px}',
    '.akbl{display:flex;gap:10px;align-items:flex-start;padding:10px 0;border-top:1px solid var(--ln)}.akoff .im,.akoff .blt{opacity:.45}',
    '.bck{width:26px;height:26px;border-radius:8px;border:2px solid var(--pr);background:var(--pr);color:#fff;display:grid;place-items:center;flex:none;margin-top:13px}.akoff .bck{background:#fff}.bck svg{width:16px;height:16px}',
    '.akbl .im{width:52px;height:52px;border-radius:10px;background:#fff;border:1px solid var(--ln)}.akbl .im img{object-fit:contain;padding:2px}',
    '.blt{flex:1;min-width:0}.blt b{display:block;font-size:13.5px;line-height:1.3;margin:2px 0 6px}.blt>small{font-weight:700;color:var(--prd)}',
    '.blt .vopts{gap:6px}.blt .vo{padding:5px 9px;font-size:12.5px}.blt .vo small{font-size:11px}',
    '.btot{display:flex;flex-direction:column;flex:none}.btot small{font-size:12px;color:var(--mu)}.btot b{font-size:17px;color:var(--prd)}.sh-go[disabled]{opacity:.6}',
    '.vopts{display:flex;flex-wrap:wrap;gap:8px}',
    '.vo{display:flex;flex-direction:column;align-items:flex-start;padding:8px 12px;border-radius:12px;border:1.5px solid var(--ln);font-size:13.5px;font-weight:700;text-align:left}',
    '.vo small{font-size:12px;font-weight:600;color:var(--mu)}',
    '.vo.on{border-color:var(--pr);background:var(--soft);color:var(--prd)}',
    '.vo[disabled]{opacity:.45;cursor:default;text-decoration:line-through}',
    '.sh-f{display:flex;gap:10px;align-items:center;margin-top:18px}',
    '.qty{display:flex;align-items:center;gap:4px;height:46px;border-radius:23px;background:var(--bg);padding:0 4px;flex:none}',
    '.qty button{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.1)}',
    '.qty button svg{width:15px;height:15px}',
    '.qty input{width:36px;text-align:center;border:0;outline:0;background:transparent;font:inherit;font-size:16px;font-weight:700;color:var(--ink)}',
    '.sh-go{flex:1;display:flex;align-items:center;justify-content:center;gap:8px;height:46px;border-radius:23px;background:var(--pr);color:#fff;font-weight:800;font-size:15px}',
    '.sh-go svg{width:18px;height:18px}',
    '.toast{position:absolute;left:50%;bottom:84px;transform:translateX(-50%);z-index:6;display:none;align-items:center;gap:8px;padding:10px 16px;border-radius:22px;background:var(--ink);color:#fff;font-size:14px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,.25);white-space:nowrap}',
    // Sitenin kendi "Sepete ekle" butonundan sonra çıkan "Bunu alanlar bunları da aldı" kartı (panel kapalıyken)
    '.sxs{position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483000;display:none;width:min(440px,calc(100vw - 24px));padding:12px 14px 14px;border-radius:18px;background:#fff;border:1px solid var(--ln);box-shadow:0 12px 36px rgba(7,64,79,.22);font-size:14px;color:var(--ink)}',
    '.sxs.on{display:block;animation:sxsin .25s ease-out}@keyframes sxsin{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}',
    '.sxs-h{display:flex;align-items:center;gap:8px;margin-bottom:8px}.sxs-h b{flex:1;font-size:14px}.sxs-h button{border:0;background:none;padding:4px;cursor:pointer;color:var(--mut,#667)}.sxs-h svg{width:18px;height:18px}',
    '.sxs-i{display:flex;align-items:center;gap:10px;padding:6px 0;border-top:1px solid var(--ln)}.sxs-i:first-of-type{border-top:0}.sxs-i .tx{flex:1;min-width:0}.sxs-i .tx a{display:block;color:inherit;text-decoration:none;font-weight:600;line-height:1.3;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.sxs-i .tx b{font-size:13px;color:var(--prd,var(--ac))}',
    '.sxs-i .im{width:52px;height:52px;border-radius:10px;background:#fff;border:1px solid var(--ln)}.sxs-i .im img{width:100%;height:100%;object-fit:contain;padding:3px}.sxs-i .im>svg{width:20px;height:20px}',
    '.sxs-i .tx a{font-size:13.5px}.sxs-i .xsn{display:block;font-size:11.5px;color:var(--ok);margin-top:1px}',
    '@media(max-width:759px){.sxs{bottom:calc(78px + env(safe-area-inset-bottom,0px));padding:10px 12px 12px}}',
    '.sxs-i .add{flex:none;display:inline-flex;align-items:center;gap:4px;padding:8px 12px;border-radius:12px;border:0;background:var(--pr);color:#fff;font-weight:700;font-size:13px;cursor:pointer;text-decoration:none}.sxs-i .add svg{width:14px;height:14px}',
    '.ptoast{position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483001;display:none;align-items:center;gap:10px;max-width:calc(100vw - 32px);padding:12px 18px;border-radius:16px;background:var(--ink);color:#fff;font-size:14px;font-weight:600;line-height:1.35;box-shadow:0 10px 30px rgba(0,0,0,.3)}',
    '.ptoast span{min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}',
    '.ptoast span{flex:1}.ptoast{width:min(440px,calc(100vw - 32px))}',
    '.root.sbon .ptoast{bottom:calc(150px + env(safe-area-inset-bottom,0px))}',
    '.ptoast a{flex:none;margin-left:4px;padding:6px 12px;border-radius:10px;background:#fff;color:var(--ink);font-size:13px;font-weight:700;white-space:nowrap}',
    '.bspin{width:15px;height:15px;border:2px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:sp .7s linear infinite;flex:none}',
    '.ptoast.on{display:flex}.ptoast svg{width:20px;height:20px;flex:none;color:#7ee2a8}.ptoast.warn svg{color:#ffd27a}',
    '.toast.on{display:flex}.toast svg{width:18px;height:18px;color:#7ee2a8}',

    /* Toprak hesaplayıcı */
    '.calc{padding:16px 16px 8px;max-width:680px}',
    '@media(min-width:760px){.calc{padding:20px}}',
    '.c-head b{display:block;font-size:22px;font-weight:800}',
    '.c-head p{font-size:14px;color:var(--mu);margin-top:4px}',
    '.step{position:relative;margin-top:20px;padding-left:42px}',
    '.step:before{content:"";position:absolute;left:14px;top:32px;bottom:-16px;width:2px;background:var(--ln)}',
    '.step:last-child:before{display:none}',
    '.sn{position:absolute;left:0;top:0;width:30px;height:30px;border-radius:50%;background:var(--bg);color:var(--mu);font-size:13px;font-weight:800;display:grid;place-items:center}',
    '.step.done .sn{background:var(--pr);color:#fff}',
    '.st-t{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:30px;font-size:15.5px;font-weight:800;margin-bottom:10px}',
    '.chips{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '@media(min-width:760px){.chips{grid-template-columns:repeat(4,1fr)}}',
    '.sh{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 8px;border-radius:16px;border:1.5px solid var(--ln);font-size:13px;font-weight:700;text-align:center}',
    '.sh svg{width:28px;height:28px;color:var(--mu)}',
    '.sh:hover{border-color:#c4d2d8}',
    '.sh.on{border-color:var(--pr);background:var(--soft);color:var(--prd)}.sh.on svg{color:var(--pr)}',
    '.unit{display:flex;padding:3px;border-radius:18px;background:var(--bg)}',
    '.unit button{height:30px;padding:0 14px;border-radius:15px;font-size:13px;font-weight:700;color:var(--mu)}',
    '.unit button.on{background:#fff;color:var(--ink);box-shadow:0 1px 2px rgba(0,0,0,.12)}',
    '.dims{display:grid;gap:12px;padding:14px;border-radius:18px;background:var(--bg)}',
    '@media(min-width:560px){.dims{grid-template-columns:230px 1fr;align-items:center}}',
    '.fig{background:#fff;border-radius:14px;padding:6px}',
    '.fig svg{width:100%;height:auto;max-height:190px}',
    '@media(max-width:559px){.fig svg{max-height:150px}}',
    '.fig .body-f{fill:#e6f0f3;stroke:#37515e;stroke-width:1.8;stroke-linejoin:round}',
    '.fig .edge{fill:none;stroke:#37515e;stroke-width:1.8}',
    '.fig .soil{fill:#6b4a36}',
    '.fig .dl{stroke:#9aaab2;stroke-width:1.3}',
    '.fig .pl rect{fill:#fff;stroke:#cfdbe0}',
    '.fig .pl text{fill:#44525c;font-size:13px;font-weight:700;text-anchor:middle}',
    '.fig .pl.v rect{fill:var(--ink);stroke:var(--ink)}.fig .pl.v text{fill:#fff}',
    '.fig .pl.on rect{fill:var(--pr);stroke:var(--pr)}.fig .pl.on text{fill:#fff}',
    '.fig .dm.on .dl{stroke:var(--pr);stroke-width:2}',
    '.inputs{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
    '.inp label{display:block;font-size:12.5px;font-weight:700;color:var(--mu);margin-bottom:5px}',
    '.inp div.b{display:flex;align-items:center;height:46px;border-radius:14px;background:#fff;padding:0 12px;border:2px solid transparent}',
    '.inp div.b:focus-within{border-color:var(--pr)}',
    '.inp input{flex:1;min-width:0;width:100%;border:0;outline:0;background:transparent;font:inherit;font-size:16px;font-weight:700;color:var(--ink)}',
    '.inp em{font-style:normal;font-size:13px;color:var(--mu);font-weight:700}',
    '.inp .qty{background:#fff;width:100%;justify-content:space-between}',
    '.inp .qty button{background:var(--bg);box-shadow:none}',
    '.tip{grid-column:1/-1;font-size:12.5px;color:var(--mu)}',
    '.wait{padding:14px;border-radius:14px;border:1.5px dashed var(--ln);color:var(--mu);font-size:14px}',
    '.res{display:flex;align-items:center;gap:14px;padding:18px;border-radius:20px;background:linear-gradient(135deg,var(--prd),var(--pr));color:#fff}',
    '.res .ic{width:52px;height:52px;border-radius:16px;background:rgba(255,255,255,.14);display:grid;place-items:center;flex:none}',
    '.res .ic svg{width:28px;height:28px}',
    '.res b{display:block;font-size:30px;font-weight:800;letter-spacing:-.01em;line-height:1.1}',
    '.res span{display:block;font-size:13px;color:var(--lt);margin-top:3px}',
    '.note{display:flex;gap:8px;align-items:flex-start;margin-top:10px;padding:10px 12px;border-radius:12px;background:var(--bg);font-size:13px;color:#44525c;line-height:1.45}.note>svg{width:17px;height:17px;flex:none;color:var(--pr);margin-top:1px}',
    '.fx{margin-top:10px;padding:12px 14px;border-radius:14px;background:var(--bg);font-size:13.5px;line-height:1.55;font-variant-numeric:tabular-nums;word-break:break-word}',
    '.fx b{display:block;font-size:12px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--mu);margin-bottom:2px}',
    '.fx small{display:block;font-size:12px;color:var(--mu);margin-top:2px}',
    '.rec{display:flex;gap:10px;align-items:flex-start;margin-top:10px;padding:12px 14px;border-radius:14px;border:1.5px solid var(--pr)}',
    '.rec>svg{width:20px;height:20px;color:var(--pr);flex:none;margin-top:1px}',
    '.rec b{display:block;font-size:15px;color:var(--prd)}.rec span{display:block;font-size:12.5px;color:var(--mu);margin-top:2px}',
    '.big{margin-top:10px;padding:10px 12px;border-radius:12px;background:#fff6e5;color:#7a4b00;font-size:13px}',
    '.big a{font-weight:700;text-decoration:underline}',
    '.go{margin-top:16px;font-size:14px;font-weight:700}',
    '.go small{display:block;font-weight:500;color:var(--mu);font-size:13px;margin-top:2px}',
    '.gocats{display:grid;gap:8px;margin-top:10px}',
    '@media(min-width:560px){.gocats{grid-template-columns:1fr 1fr}}',
    '.gc{display:flex;align-items:center;gap:10px;padding:8px 12px 8px 8px;border-radius:16px;border:1.5px solid var(--ln)}',
    '.gc:hover{border-color:var(--pr)}',
    '.gc .im{width:48px;height:48px}',
    '.gc .tx{flex:1;min-width:0}.gc b{display:block;font-size:14px;line-height:1.25}.gc small{font-size:12px;color:var(--mu)}',
    '.gc>svg{width:18px;height:18px;color:var(--pr);flex:none}',
    /* Masaüstü geçersiz kılmaları (temel kurallardan sonra) */
    '@media(min-width:760px){',
    ' .tabs{justify-content:flex-start;gap:4px;padding:8px 16px 0;background:var(--bg);border-bottom:1px solid var(--ln)}',
    ' .tb{flex:none;padding:0 18px;height:44px;font-size:14px;border-radius:12px 12px 0 0;border:1px solid transparent;border-bottom:0;margin-bottom:-1px;color:#4b5963;background:transparent}',
    ' .tb svg{display:block;width:18px;height:18px}.tb .tl{display:inline}.tb .ts{display:none}',
    ' .tb:hover{color:var(--ink)}',
    ' .tb.on{background:#fff;border-color:var(--ln);color:var(--pr)}.tb.on svg{color:var(--pr)}',
    ' .tb[data-v="mix"]{border-radius:12px 12px 0 0}.tb[data-v="mix"]::after{border-radius:10px 10px 0 0;bottom:0}.tb[data-v="mix"].on{color:var(--pr)}.tb[data-v="mix"].on::after{background:#fff}.tb[data-v="mix"].on svg{color:var(--pr)}',
    ' .mfoot{justify-content:flex-start;padding:10px 20px}.mfoot a{flex:none;padding:0 18px;height:42px}',
    ' .mfoot .tel .ts{display:none}',
    ' .cban{display:flex;justify-content:center;background:var(--bg)}.cban img{width:auto;max-width:100%;max-height:300px}',
    '}'
  ].join('\n');

  var $mix, $tasar, host, root, $wrap, $ov, $panel, $q, $clr, $rail, $tools, $res, $idle, $home, $calc, $pages, $body, $cta, $mfoot, $help, $fab, $akfab, $sheet, $toast;
  var $guide, GID = null, $ak, $akf;
  var isOpen = false, sel = -1, pushed = false;
  var catOpen = false, onlyStock = false, sortMode = 'rel', shown = PAGE, view = null, tab = 'home', VSTACK = [];
  // Geri tuşu için gezinme geçmişi (görünüm, arama, kaydırma konumu)
  function pushView() {
    VSTACK.push({ v: view, q: $q ? $q.value : '', s: $body ? $body.scrollTop : 0, n: CSHOWN });
    if (VSTACK.length > 20) VSTACK.shift();
  }
  var TABS = [['ak', 'Bilge Bey', 'bot', 'Bilge Bey'], ['mix', 'Toprağını Hazırla', 'sprout', 'Toprağını Hazırla'], ['tasar', 'Kendin Tasarla', 'yapi', 'Tasarla'], ['home', 'Kategoriler', 'grid', 'Kategoriler'], ['calc', 'Kaç Litre Toprak?', 'calc', 'Kaç Litre?'], ['guide', 'Kullanım Rehberi', 'book', 'Rehber'], ['pages', 'Sayfalar', 'doc', 'Sayfalar']];
  var BY_ID = {};

  function build() {
    if (host) return;
    host = document.createElement('div');
    host.id = 'urun-arama-root';
    root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    root.innerHTML =
      '<style>' + CSS + '</style><div class="root">' +
      '<button class="fab hide" type="button" aria-label="Ürün bul"><span class="gl"></span><span class="fi">' + I.search + '</span><span class="t">Ürün Bul</span></button>' +
      '<button class="fab akfab hide" type="button" aria-label="Bilge Bey\'e sor"><span class="gl"></span><span class="fi"></span><span class="t">Bilge Bey\'e sor</span></button>' +
      '<div class="ptoast" role="status"></div>' +
      '<div class="sxs" role="dialog" aria-label="Birlikte alınan ürünler"></div>' +
      '<div class="ov"><div class="panel" role="dialog" aria-modal="true" aria-label="Ürün arama">' +
      '<div class="tabs" role="tablist">' + TABS.map(function (t) {
        return '<button class="tb" type="button" role="tab" data-act="tab" data-v="' + t[0] + '">' + I[t[2]] + '<span class="tl">' + t[1] + '</span><span class="ts">' + t[3] + '</span></button>';
      }).join('') + '</div>' +
      '<div class="top"><button class="back" type="button" data-act="back" aria-label="Geri">' + I.back + '</button>' +
      '<b class="akt"></b><label class="field">' + I.search +
      '<input type="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Ara">' +
      '<button class="clr" type="button" data-act="clear" aria-label="Temizle">' + I.x + '</button></label>' +
      '<a class="cbtn" data-kind="page" data-name="Sepet" aria-label="Sepetim">' + I.cart + '<b class="cn"></b></a>' +
      '<button class="xbtn" type="button" data-act="close" aria-label="Kapat">' + I.x + '</button></div>' +
      '<div class="mid"><div class="help" hidden></div>' +
      '<div class="main"><div class="tools"></div>' +
      '<div class="body"><div class="idle"><div class="pane ak"></div><div class="pane home on"></div><div class="pane mix"></div><div class="pane tasar"></div><div class="pane calc-p"></div><div class="pane guide"></div><div class="pane pages"></div></div>' +
      '<div class="results" aria-live="polite"></div></div>' +
      '<form class="akf" autocomplete="off"></form><div class="cta"></div><div class="xsell"></div><div class="shipbar"></div><div class="mfoot"></div>' +
      '<div class="sheet"></div><div class="toast"></div></div></div>' +
      '</div></div></div>';
    document.body.appendChild(host);
    var setFont = function () { host.style.fontFamily = getComputedStyle(document.body).fontFamily; };
    setFont();
    // Erken kurulumda sitenin CSS'i henüz inmemiş olabilir: yazı tipi sayfa yüklenince tekrar alınır
    if (document.readyState !== 'complete') window.addEventListener('load', setFont);
    $wrap = root.querySelector('.root');
    $fab = root.querySelector('.fab');
    $akfab = root.querySelector('.akfab');
    $ov = root.querySelector('.ov');
    $panel = root.querySelector('.panel');
    $q = root.querySelector('.top input');
    $clr = root.querySelector('.clr');
    $help = root.querySelector('.help');
    $tools = root.querySelector('.tools');
    $res = root.querySelector('.results');
    $idle = root.querySelector('.idle');
    $home = root.querySelector('.pane.home');
    $calc = root.querySelector('.pane.calc-p');
    $mix = root.querySelector('.pane.mix');
    $tasar = root.querySelector('.pane.tasar');
    $pages = root.querySelector('.pane.pages');
    $guide = root.querySelector('.pane.guide');
    $ak = root.querySelector('.pane.ak');
    $akf = root.querySelector('.akf');
    $body = root.querySelector('.body');
    $cta = root.querySelector('.cta');
    $mfoot = root.querySelector('.mfoot');
    updateShip();
    $sheet = root.querySelector('.sheet');
    $toast = root.querySelector('.toast');
    $q.placeholder = 'Ürün veya kategori ara';

    $q.addEventListener('input', function () { shown = PAGE; render(); });
    $q.addEventListener('keydown', onKey);
    $fab.addEventListener('click', function () { open(); });
    $akfab.addEventListener('click', function () { open(undefined, 'ak'); });
    $ov.addEventListener('click', function (e) { if (e.target === $ov) close(); });
    $sheet.addEventListener('click', function (e) { if (e.target === $sheet) closeSheet(); });
    root.addEventListener('error', function (e) {
      var t = e.target;
      if (!t || t.tagName !== 'IMG' || !t.parentNode) return;
      // Bu boyut CDN'de yoksa bir kez standart boyutu dene, o da olmazsa simge göster
      var src = t.getAttribute('src') || '', alt = src.replace(/\/(\d+)\/([^/]+\.webp)$/, '/360/$2');
      if (alt !== src && !t.getAttribute('data-retry')) { t.setAttribute('data-retry', '1'); t.setAttribute('src', alt); return; }
      t.parentNode.innerHTML = I.sprout;
    }, true);
    root.addEventListener('click', onClick);
    // Parmak "Ekle"ye değdiği an ürün sayfasını gizli çerçevede açmaya başla (tıklama gelene kadar ~150-300 ms kazanç)
    root.addEventListener('pointerdown', function (e) {
      var b = e.target.closest && e.target.closest('[data-act="add"]');
      if (b && BY_ID[b.getAttribute('data-v')] && typeof window.UrunAramaSepet !== 'function' && cartOn()) prepAdd(BY_ID[b.getAttribute('data-v')]);
      if (e.target.closest && e.target.closest('.fab')) load().catch(function () {});
      var lk = e.target.closest && e.target.closest('a[data-kind="product"], a.li[href]');
      if (lk) prefetchRoute(lk.href);
    }, true);
    root.addEventListener('mouseover', function (e) { var lk = e.target.closest && e.target.closest('a[data-kind="product"]'); if (lk) prefetchRoute(lk.href); });
    // Görsel tamamen inince göster (mobil veride yarım çizilmiş görsel görünmesin)
    root.addEventListener('load', function (e) { if (e.target && e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);
    root.addEventListener('input', function (e) {
      if (e.target === $q) return;
      if (e.target.tagName === 'TEXTAREA' && e.target.parentNode === $akf) { akGrow(e.target); return; }
      if (e.target.getAttribute('data-k') === 'gq') { GQ = e.target.value; guideSearch(); return; }
      if (e.target.getAttribute('data-k') === 'mxL') { mixLitre(e.target.value); return; }
      if (e.target.getAttribute('data-k') === 'lh') { lhGir(e.target); return; }
      calcInput(e.target);
    });
    root.addEventListener('submit', function (e) { var fm = e.target; if (fm && fm.classList && (fm.classList.contains('mx-f') || fm.classList.contains('mx-f1'))) { e.preventDefault(); mixPlant((fm.querySelector('input[data-k="mxb"]') || fm.querySelector('input') || {}).value || ''); } });
    root.addEventListener('focusin', function (e) { calcFocus(e.target, true); });
    root.addEventListener('focusout', function (e) { calcFocus(e.target, false); });
    $panel.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || e.target === $q) return;
      if ($sheet.classList.contains('on')) closeSheet(); else close();
    });
    setupFab();
    setTab(tab);
    if (DATA) applyConfig();
  }

  function onClick(e) {
    var t = e.target.closest ? e.target : e.target.parentElement;
    var b = t.closest('[data-act]');
    if (!b) {
      var a = t.closest('a[data-kind]');
      if (a) {
        if ($q.value.trim()) addRecent($q.value);
        track(a.getAttribute('data-kind'), a.getAttribute('data-name'));
        if (a.getAttribute('data-kind') === 'product') ev('c', slugOf(a.href));
        spaFromPanel(e, a);
      }
      return;
    }
    var act = b.getAttribute('data-act'), v = b.getAttribute('data-v');
    if (act === 'close') close();
    else if (act === 'back') {
      // Geri: önce aramayı temizle; sonra gelinen yere (ana bölüm, arama sonucu ya da önceki kategori) kaldığı konumla dön
      if ($q.value) { $q.value = ''; render(); }
      else if (VSTACK.length) {
        var e = VSTACK.pop();
        view = e.v; CSHOWN = e.n || 12;
        if (e.q) { $q.value = e.q; render(); }
        renderIdle();
        $body.scrollTop = e.s || 0;
      }
      else if (view) {
        var vc = CATS_BY_ID[inCatp() ? view.slice(2) : view], par = vc && vc.p && CATS_BY_ID[vc.p];
        view = par ? (inCatp() ? 'p:' + par.id : par.id) : null;
        CSHOWN = 12; renderIdle(); $body.scrollTop = 0;
      }
    }
    else if (act === 'clear') { $q.value = ''; render(); $q.focus(); }
    else if (act === 'akq') akAsk(v);
    else if (act === 'akgrp') akGroup(v);
    else if (act === 'akall') akAll(v);
    else if (act === 'akmore') { track('akbilge_tumu', v); setTab('home'); $q.value = v; shown = PAGE; render(); }
    else if (act === 'akmic') akMic();
    else if (act === 'bt' || act === 'bv') akBundleAct(act, v);
    else if (act === 'bgo') akBundleGo();
    else if (act === 'akoy') akVote(v);
    else if (act === 'akyeni') { AK.log = []; akSave(); AK.built = false; akBuild(); }
    else if (act === 'q') { $q.value = v; shown = PAGE; render(); $q.focus(); }
    else if (act === 'del') { e.stopPropagation(); var f = fold(v); setRecent(getRecent().filter(function (x) { return fold(x) !== f; })); renderIdle(); }
    else if (act === 'delall') { setRecent([]); renderIdle(); }
    else if (act === 'catx') { catOpen = !catOpen; renderIdle(); }
    else if (act === 'cat') { pushView(); view = v || null; renderIdle(); $body.scrollTop = 0; }
    else if (act === 'stock') { onlyStock = !onlyStock; shown = PAGE; CSHOWN = 12; render(); if (inCatp()) renderIdle(); }
    else if (act === 'sort') { sortMode = v; shown = PAGE; CSHOWN = 12; render(); if (inCatp()) renderIdle(); }
    else if (act === 'cmore') { CSHOWN += 12; renderIdle(); }
    else if (act === 'catp') {
      if (view !== 'p:' + v) pushView();
      view = 'p:' + v; CSHOWN = 12;
      if ($q.value) { $q.value = ''; render(); }
      track('category', CATS_BY_ID[v] ? CATS_BY_ID[v].n : v);
      setTab('home'); renderIdle(); $body.scrollTop = 0;
    }
    else if (act === 'more') { shown += PAGE; render(); }
    else if (act === 'copy') copyText(v);
    else if (act === 'tab') { if ($q.value) { $q.value = ''; render(); } view = null; VSTACK = []; renderIdle(); setTab(v); }
    else if (act === 'gocalc') { $q.value = ''; render(); setTab('calc'); }
    else if (act === 'gotasar') { $q.value = ''; render(); tasarAc(v || ''); }
    else if (act === 'guide') { GID = v; renderGuide(); }
    else if (act === 'goguide') { GID = v; $q.value = ''; render(); setTab('guide'); }
    else if (act === 'goguideq') { GQ = v; $q.value = ''; render(); setTab('guide'); }
    else if (act === 'add') {
      var xs = !!b.getAttribute('data-xs'); if (xs) { track('cross_sell_add', v); if (BY_ID[v]) ev('xa', BY_ID[v].s); }
      if (b.closest && b.closest('.pane.ak') && BY_ID[v]) { track('akbilge_add', v); ev('ka', BY_ID[v].s); } // Ak Bilge önerisi işe yaradı mı
      openAdd(v, xs);
    }
    else if (act === 'xsx') hideCross();
    else if (act === 'sxsx') hideSiteCross();
    else if (act === 'vo') pickVariant(v);
    else if (act === 'sq') { SH.qty = Math.max(1, Math.min(99, SH.qty + (+v))); $sheet.querySelector('.qty input').value = SH.qty; }
    else if (act === 'shx') closeSheet();
    else if (act === 'shgo') doAdd();
    else if (act === 'kar') karAc(v);
    else if (act === 'lhac') { var li = AK.log[+v]; if (li) { lhDurum(li).ac = true; akSave(); akRenderLog(); } }
    else if (act === 'lhs') { var lv = String(v).split(':'), lit = AK.log[+lv[0]]; if (lit) { lhDurum(lit).sekil = lv[1]; akSave(); lhCiz(+lv[0]); } }
    else if (act === 'lhh') lhSepet(+v);
    else if (act === 'lhk') { var lk = lhOzet(+v); if (lk && lk.x) { KAR_LT[lk.pl.n] = lk.x.top; track('litre_karisim', lk.pl.n + ' ' + lk.x.top + ' L'); karAc(lk.pl.n); } }
    else if (act === 'karL' || act === 'mxp' || act === 'mxb' || act === 'mx0' || act === 'mxm' || act === 'mxn' || act === 'mxl' || act === 'mxd') mixAct(act, v);
    else if (act === 'kargo') karGo();
    else if (act === 'tocm') { e.preventDefault(); var ub = $calc.querySelector('.unit [data-v="cm"]'); if (ub) calcAction('unit', 'cm', ub); }
    else if (act === 'shape' || act === 'unit' || act === 'qty') calcAction(act, v, b);
  }

  function inCatp() { return view && view.indexOf('p:') === 0; }
  function tabOk(t) {
    if (t === 'ak') return akOn();
    if (t === 'calc') return calcEnabled();
    if (t === 'mix') return karAcik() && !!(CFG.soilMatch && CFG.soilMatch.custom);
    if (t === 'pages') return (CFG.pages || []).length > 0;
    if (t === 'tasar') return !!CFG.tasarla && !SITE_DIR;
    if (t === 'guide') return (CFG.guides || []).length > 0;
    return true;
  }
  // ---------------- Ak Bilge (tarım danışmanı sohbeti; isim config.json > akbilge.name) ----------------
  // Soru sunucuya (src/akbilge.js) gider: önce hazır soru havuzu, yoksa Claude. config.json > akbilge.enabled: false iken
  // yalnız siteye ?akbilge=1 ile girenler görür (deneme); ?akbilge=0 kapatır.
  var AK_URL = ds.ak === 'off' ? '' : (ds.ak || BASE + 'ak' + (SITE_DIR ? '?s=' + ds.site : ''));
  var AK = { log: [], busy: false, built: false };
  var AK_PREV = (function () {
    var m = location.search.match(/[?&]akbilge=([01])/);
    try { if (m) localStorage.setItem('ua-ak', m[1]); return localStorage.getItem('ua-ak') === '1'; } catch (e) { return !!(m && m[1] === '1'); }
  })();
  try { AK.log = JSON.parse(sessionStorage.getItem('ua-ak-log') || '[]') || []; } catch (e) { AK.log = []; }
  function akOn() { var c = CFG.akbilge; return !!(AK_URL && c && (c.enabled || AK_PREV)); }
  // Sol alttaki buton yazısı: ürün sayfasında "Bu ürünü sor" (telefonda kısa), diğer sayfalarda "Bilge Bey'e sor"
  function akFabText() {
    if (!$akfab) return;
    var akf = (CFG.akbilge || {}).fab || {}, pg = akPage() || akUrunSanisi();
    var t = akf.text || (pg ? (window.innerWidth < 760 ? 'Bu ürünü sor' : 'Bu ürünü ' + akName() + akYe(akName()) + ' sor') : akName() + akYe(akName()) + ' sor');
    var el = $akfab.querySelector('span.t');
    if (el.textContent !== t) el.textContent = t;
    $akfab.setAttribute('aria-label', pg ? 'Bu ürünü ' + akName() + akYe(akName()) + ' sor' : t);
  }
  // Ürün listesi henüz inmediyse (telefonda geç iner) ürün sayfası adresten tahmin edilir: tek parçalı adres, kategori
  // (menü verisi) ya da bilinen sayfa (blog, sepet, hesap…) değilse ürün sayfasıdır (ikas ürün adresi /urun-adi)
  function akUrunSanisi() {
    if (DATA || OFFSITE) return '';
    var path = location.pathname.replace(/\/+$/, ''), s = slugOf(location.href);
    if (!s || path.split('/').length !== 2 || !/^[a-z0-9-]{3,140}$/.test(s)) return '';
    if (/^(home|anasayfa|blog|pages|sayfa|account|hesap|cart|sepet|checkout|odeme|search|arama|kategori|kampanyalar|iletisim|hakkimizda|sss|favoriler|login|giris|kayit)$/.test(s)) return '';
    var cats = (LITE && LITE.cats) || [];
    for (var i = 0; i < cats.length; i++) if (cats[i].s === s) return '';
    return LITE ? s : '';
  }
  function akName() { return (CFG.akbilge && CFG.akbilge.name) || 'Bilge Bey'; }
  // Yönelme eki (isim değişirse "…'ye / …'ya / …'e / …'a sor" doğru çıksın)
  function akYe(n) {
    var w = String(n).toLocaleLowerCase('tr-TR').replace(/[^a-zçğıöşü]+$/, ''), v = (w.match(/[aeıioöuü]/g) || ['e']).pop();
    return "'" + (/[aeıioöuü]$/.test(w) ? 'y' : '') + (/[aıou]/.test(v) ? 'a' : 'e');
  }
  function akImg(pose) { return BASE + 'akbilge/' + pose + '.webp'; }
  function akSave() { try { sessionStorage.setItem('ua-ak-log', JSON.stringify(AK.log.slice(-150))); } catch (e) {} }
  function akPage() {
    if (OFFSITE) return ''; // blog vb. mağaza dışı sayfalar ürün sayfası değildir
    var s = slugOf(location.href);
    return s && /^[a-z0-9-]{2,140}$/.test(s) && BY_SLUG[s] ? s : '';
  }
  // Cevap metni: "• " ile başlayan satırlar liste, "Kaynak:" satırı küçük not, boş satır paragraf
  function akText(t) {
    var out = '', ul = false;
    String(t || '').split('\n').forEach(function (ln) {
      var x = ln.trim();
      if (/^[•\-]\s+/.test(x)) { if (!ul) { out += '<ul>'; ul = true; } out += '<li>' + esc(x.replace(/^[•\-]\s+/, '')) + '</li>'; return; }
      if (ul) { out += '</ul>'; ul = false; }
      if (!x) return;
      if (/^Kaynak:/.test(x)) return; // kaynak satırı müşteriye gösterilmez
      if (/^[^•.!?]{2,60} — [^.!?]{2,40}:$/.test(x)) { out += '<p><b>' + esc(x) + '</b></p>'; return; } // "Monstera — sulama:" başlığı
      out += '<p>' + esc(x) + '</p>';
    });
    return out + (ul ? '</ul>' : '');
  }
  function akBot(pose, html) {
    return '<div class="akm-b"><img class="akav" src="' + esc(akImg(pose)) + '" alt="" width="44" height="44" loading="lazy"><div class="akbub">' + html + '</div></div>';
  }
  function akContact(q, lead) {
    var tel = CFG.phone ? 'tel:' + CFG.phone.replace(/[^\d+]/g, '') : '';
    if (!CFG.whatsapp && !tel) return '';
    return '<div class="akc">' + (lead ? '<p>' + esc(lead) + '</p>' : '') + '<div class="akc-l">' +
      (CFG.whatsapp ? '<a class="wa" data-kind="whatsapp" data-name="akbilge" target="_blank" rel="noopener" href="' + esc(waHref(q ? 'Merhaba, şunu sormak istiyorum: ' + q : 'Merhaba')) + '">' + I.chat + '<span>WhatsApp\'tan yazın</span></a>' : '') +
      (tel ? '<a class="tel" data-kind="phone" data-name="akbilge" href="' + esc(tel) + '">' + I.phone + '<span>Arayın</span></a>' : '') + '</div></div>';
  }
  // "İşinize yaradı mı?" — olumsuz oyda iletişim düğmeleri hemen çıkar; oylar sunucuda incelenir
  function akVoteHtml(it, idx) {
    if (it.oy === 1) return '<div class="akfb"><span>Teşekkürler!</span></div>';
    if (it.oy === 0) return '<div class="akfb"><span>Geri bildiriminiz için teşekkürler.</span></div>' + akContact(it.q, 'Müşteri hizmetlerimizden doğru bilgiyi alabilirsiniz:');
    return '<div class="akfb"><span>İşinize yaradı mı?</span><button type="button" data-act="akoy" data-v="1:' + idx + '">Evet</button><button type="button" data-act="akoy" data-v="0:' + idx + '">Hayır</button></div>';
  }
  // Başlıktaki küçük canlı destek satırı: varsayılan kapalı (sohbet sade kalsın; iletişim düğmeleri yalnız gerektiğinde
  // cevabın altında çıkar). config.json > akbilge.liveLine: true açar
  function akLive() {
    if (!(CFG.akbilge || {}).liveLine) return '';
    var tel = CFG.phone ? 'tel:' + CFG.phone.replace(/[^\d+]/g, '') : '';
    if (!CFG.whatsapp && !tel) return '';
    return '<div class="aklive"><span>Müşteri hizmetleri:</span>' +
      (CFG.whatsapp ? '<a data-kind="whatsapp" data-name="akbilge-ust" target="_blank" rel="noopener" href="' + esc(waHref('Merhaba')) + '">' + I.chat + 'WhatsApp</a>' : '') +
      (tel ? '<a data-kind="phone" data-name="akbilge-ust" href="' + esc(tel) + '">' + I.phone + esc(CFG.phone) + '</a>' : '') + '</div>';
  }
  function akAnswerHtml(it, idx) {
    var d = it.d || {}, q = it.q, html = '', pose = 'fikir';
    if (it.wait) return akBot('dusunuyor', '<div class="akdots"><i></i><i></i><i></i></div>');
    if (d.kaynak === 'yonlendir' && d.cevap) return akBot('tesekkur', akText(d.cevap)) + (d.neden === 'konu_disi' ? '' : akContact(q, ''));
    if (d.cevap) {
      html = akText(d.cevap);
      var prods = '';
      if (d.dinamik === 'toprak' && d.bitki && DATA) { var pl = plantFor(fold(d.bitki)) || aiPlant(d); if (pl) { KAR_LT[pl.n] = d.litre > 0 ? Math.min(20000, d.litre) : 0; LH_PL[idx] = pl; prods = soilCard(pl, q, d.kendim) + lhHtml(it, idx); pose = 'fide'; } }
      // Müşteri karışımı kendisi yapmak istiyorsa (cevap havuzdan gelmese de) bitkinin toprak kartı tarifle gösterilir
      if (!prods && DATA && KENDIM_RE.test(fold(q || ''))) { var kpl = plantFor(fold(q)); if (kpl) { prods = soilCard(kpl, q); pose = 'fide'; } }
      if (!prods && DATA) {
        var list = akListe(d.urunler || []);
        if (list.length) prods = '<div class="akp">' + list.map(function (x) { return soilRow(x, x.__yerine ? 'stokta olmayan ' + akKisa(x.__yerine) + ' yerine' : ''); }).join('') + '</div>' +
          (list.length >= 2 && cartOn() && akHepsi(list) ? '<button type="button" class="akall" data-act="akall" data-v="' + idx + '">' + I.cart + 'Hepsini sepete ekle</button>' : '') + akMore(list, q, d);
      }
      // Galvaniz yapı sorusunda (sera, masa, kemer, gölgelik …): hazır ölçüler yanında "ölçünüze göre tasarlayın" düğmesi
      var tsm = akTasar(q, d); if (tsm != null) prods += '<button type="button" class="akmore" data-act="gotasar" data-v="' + esc(tsm) + '">' + I.yapi + 'İstediğiniz ölçüde tasarlayın' + I.right + '</button>';
      if (d.kaynak === 'ai') html += '<p class="akn">Bu cevabı yapay zekâ hazırladı; önemli kararlarda müşteri hizmetlerimize danışabilirsiniz.</p>';
      // Cevap müşteriyi bize yönlendiriyorsa ("müşteri hizmetleri", "WhatsApp'tan yazın") düğmeler hemen altında olsun
      // İletişim düğmeleri her cevabın altına konmaz: yalnız cevap esas olarak bize yönlendiriyorsa (bilgi kısmı çok kısaysa)
      // çıkar. Bilgi veren uzun cevabın sonundaki "müşteri hizmetlerimizden destek alabilirsiniz" cümlesi düğme çıkarmaz.
      var CRE = /whatsapp|müşteri hizmet|ustamız|bize yazın|bizi arayın|uzmanımız/i;
      var bilgi = (String(d.cevap).match(/[^.!?\n]+[.!?]*/g) || []).filter(function (x) { return !CRE.test(x); }).join(' ').replace(/\s+/g, ' ').trim();
      var refer = CRE.test(d.cevap) && bilgi.length < 160 && it.oy == null;
      return akBot(pose, html) + (prods ? '<div class="akpw">' + prods + '</div>' : '') + (refer ? akContact(q, '') : '') + akVoteHtml(it, idx);
    }
    var why = d.ok === false || d.neden === 'hata' ? 'Şu an bağlantıda bir sorun oldu.'
      : d.neden === 'emin-degil' ? 'Bu konuda size kesin ve doğru bilgi verebilmem için müşteri hizmetlerimizin bakması daha doğru olur.'
      : 'Bu soruya henüz hazır bir cevabım yok.';
    return akBot('tesekkur', '<p>' + esc(why) + ' Müşteri hizmetlerimizden destek alabilirsiniz:</p>') + akContact(q, '');
  }
  // "Hepsini sepete ekle": Bilge Bey cevabındaki ürünler tek pencerede, her biri için boy seçilerek sırayla eklenir.
  // Önceden seçili boy soruya göre: saksı / çiçek / balkon → en küçük boy; bahçe / sebze / ağaç / tarla → büyükçe boy
  // (seçeneklerin ortası, ör. 1–20 kg arasında 5 kg). İçindekiler zaten listede olan set ("…Set", "…Seti") işaretsiz gelir. Stokta olmayan boy seçilemez; istenmeyen ürünün işareti kaldırılır.
  // Cevaptaki ürünler: stoktakiler; stokta olmayan ürünün yerine aynı kategoriden, adı benzeyen (ortak kelimeli) ve çok
  // satan stoktaki ürün konur (aynı ürün iki kez gösterilmez)
  // "Tüm çeşitleri gör": cevapta 2–4 ürün gösterilir; aynı türden çok çeşit varsa (ör. 12 domates tohumu) hepsini
  // Ürün Bul'da listeleyen düğme. Gösterilen ürünlerin ortak adıyla (ör. "Domates Tohumu") arama yapılır; ortak ad yoksa
  // (tohum, saksı, toprak cevaplarında ya da "hangi / çeşit / neler" sorularında) ortak kategorinin sayfasına bağlantı.
  // En az gösterilenden 2 fazla çeşit yoksa çıkmaz.
  var AK_KEL = /^(hasturk|hastürk|hg|özel|ozel|için|icin|ve|ile|adet|organik|doğal|dogal|profesyonel|premium|yerli|ata)$/i;
  var AK_GENEL = /^(tohumu|tohum|toprağı|toprak|gübresi|gübre|besini|besin|saksı|saksısı|seti|set|ilacı|pompası)$/i;
  // Bilge Bey cevabına Kendin Tasarla düğmesi: soru tasarlanabilen bir galvaniz yapıyla ilgiliyse yapı türünün harfi, değilse null
  var AK_TASAR = [[/sera/, 'S'], [/(calisma |saksi |kargo )?(masa|tezgah)/, 'D'], [/kurutma/, 'Y'], [/ari kovan|kovan sehpa/, 'A'], [/bahce kemer|gul kemer|sarmasik kemer|pergola|kemer/, 'G'],
    [/arac golgelig|araba golgelig|carport|oto golgelik|garaj golgelig/, 'O'], [/klima|kompresor|isi pompa/, 'L'], [/cop (konteyner|kova|bidon)|cop muhafaza|konteyner muhafaza/, 'U'],
    [/gunes paneli sehpa|panel sehpa|gunes paneli (ayak|stand|iskelet)/, 'P'], [/hareketli kumes|seyyar kumes|tasinabilir kumes/, 'J'], [/kopek (evi|kulube|kafes)/, 'X'], [/yatak destek|domates (iskelet|destek)/, 'Z']];
  function akTasar(q, d) {
    if (!CFG.tasarla || SITE_DIR) return null;
    var qf = ' ' + fold(q || '') + ' ', i;
    if (!/galvaniz|iskelet|olcu|metre|\d\s*(m|cm|metre)\b|\d+\s*x\s*\d+|boyut|tasarla|ozel|sera|kemer|golgelik|kovan|kafes|muhafaza|masa|tezgah|kumes|kopek|panel/.test(qf)) return null;
    if (/gubre|topra|tohum|fide|ilac|naylon|ortu/.test(qf) && !/iskelet|galvaniz/.test(qf)) return null;
    var tm = tasarModul(qf); if (tm) return tm;
    for (i = 0; i < AK_TASAR.length; i++) if (AK_TASAR[i][0].test(qf)) return AK_TASAR[i][1];
    return null;
  }
  function akMore(list, q, d) {
    if (!DATA || !list.length) return '';
    var tur = d.tur || '';
    // Sunucu "çeşitler" sorusunu tanıdıysa (ara): o aramayla tüm çeşitler
    if (d.ara) return d.n > list.length ? '<button type="button" class="akmore" data-act="akmore" data-v="' + esc(d.ara) + '">Tüm çeşitleri gör (' + d.n + ')' + I.right + '</button>' : '';
    var liste = /çeşit|cesit|neler|\bvar( m[ıi])?\b|seçenek|secenek/i.test(q);
    if (list.length < 2 && !liste) return '';
    var ws = function (n) { return akKisa(n).split(/[\s,/()-]+/).filter(function (w) { return w.length >= 3 && !AK_KEL.test(w) && !/\d/.test(w); }); };
    // Kök karşılaştırma (biber / biberi, çiçek / çiçeği): son harf düşer, en çok 5 harf
    var kok = function (w) { w = fold(w); return w.slice(0, w.length <= 3 ? 3 : Math.min(5, w.length - 1)); };
    var w0 = ws(list[0].n), ortak = w0.filter(function (w) { return list.every(function (x) { return ws(x.n).map(kok).indexOf(kok(w)) !== -1; }); });
    if (ortak.length && ortak.length <= 3 && !ortak.every(function (w) { return AK_GENEL.test(w); })) {
      var qq = ortak.join(' '), n = search(qq).items.filter(function (r) { return r.p.st; }).length;
      if (n >= list.length + 2) return '<button type="button" class="akmore" data-act="akmore" data-v="' + esc(qq) + '">Tüm ' + esc(qq.toLocaleLowerCase('tr-TR')) + ' çeşitleri (' + n + ')' + I.right + '</button>';
    }
    if (!liste && !/^(tohum|saksi|pompa)/.test(tur)) return '';
    // Ortak kategori (üst kategoriler dahil); en dar olanı
    var ata = function (x) { var o = {}; (x.c || []).forEach(function (id) { for (var k = 0; id && k < 6; k++) { o[id] = 1; id = (CATS_BY_ID[id] || {}).p; } }); return o; };
    var sets = list.map(ata), best = null;
    for (var id in sets[0]) {
      var c = CATS_BY_ID[id];
      if (!c || !c.k || c.k < list.length + 2 || !sets.every(function (o) { return o[id]; })) continue;
      if (!best || c.k < best.k) best = c;
    }
    return best ? '<a class="akmore" href="' + esc(dmHref(best.s)) + '" data-n="' + esc(best.n) + '">Tüm ' + esc(best.n) + ' (' + best.k + ')' + I.right + '</a>' : '';
  }
  // "Hepsini sepete ekle" yalnız birlikte kullanılan ürünlerde: birbirinin yerine geçen topraklar ya da bileşensiz
  // "Kendi Toprak Karışımını Oluştur" varken çıkmaz
  function akHepsi(list) {
    var oz = CFG.soilMatch && CFG.soilMatch.custom, top = 0;
    for (var i = 0; i < list.length; i++) { if (list[i].s === oz) return false; if (/topra|torf|karisim/.test(list[i].s)) top++; }
    return top < 2;
  }
  function akListe(slugs) {
    var out = [], used = {};
    slugs.forEach(function (s) { if (BY_SLUG[s]) used[s] = 1; });
    var oz = !karAcik() && ((CFG.soilMatch && CFG.soilMatch.custom) || KAR_SLUG);
    slugs.forEach(function (s) {
      var x = BY_SLUG[s];
      if (!x || out.length >= 4 || s === oz) return;
      if (x.st) { out.push(x); return; }
      var alt = akAlt(x, used);
      if (alt) { used[alt.s] = 1; out.push(Object.assign ? Object.assign({}, alt, { __yerine: x.n }) : alt); }
    });
    return out;
  }
  var KAMP = /kampanya|\bset(i)?\b|\+|\bton\b|toptan/i;
  function akAlt(p, used) {
    if (!DATA) return null;
    var kel = function (n) { return fold(n).split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 4 && !/^(hasturk|organik|ozel|bitki|bitkiler)$/.test(w); }); };
    var pw = kel(p.n), c0 = (p.c || [])[0], best = (DATA.trend || {}).best || [], top = null, ts = 0;
    DATA.items.forEach(function (x) {
      if (!x.st || used[x.s] || x.s === p.s || !c0 || (x.c || []).indexOf(c0) === -1) return;
      // Kampanya paketi / set / toptan ürün, tek ürünün yerine önerilmez; fiyatı 4 katından fazla farklı olan da
      if (KAMP.test(x.n) && !KAMP.test(p.n)) return;
      var pp = price(p), px = price(x), oran = pp && px ? Math.max(pp, px) / Math.min(pp, px) : 1;
      if (oran > 4) return;
      var xw = kel(x.n), ort = pw.filter(function (w) { return xw.indexOf(w) !== -1; }).length;
      if (!ort) return;
      var bi = best.indexOf(x.s), sc = ort * 3 + (bi === -1 ? 0 : Math.max(0, 2 - bi / 20)) - Math.log(oran);
      if (sc > ts) { ts = sc; top = x; }
    });
    return top;
  }
  // Sesle soru: tarayıcının kendi konuşma tanıması (Chrome, Android, iPhone Safari; ücretsiz, ses bize gelmez).
  // Konuşma yazıya dönüp kutuya yazılır; müşteri kontrol edip "Gönder"e basar. Desteklemeyen tarayıcıda düğme çıkmaz.
  function akGrow(el) { if (!el) return; if (!el.value) { el.style.height = ''; el.style.borderRadius = ''; return; } el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight + 4, 156) + 'px'; el.style.borderRadius = el.scrollHeight > 50 ? '18px' : ''; }
  var AK_MAX = 1000; // soru uzunluğu (karakter): müşteri birkaç bitkisinin derdini tek mesajda yazabilsin
  var AK_SR = window.SpeechRecognition || window.webkitSpeechRecognition || null, AK_REC = null;
  function akMic() {
    var inp = $akf.querySelector('textarea'), btn = $akf.querySelector('.akmic');
    if (!AK_SR || !inp) return;
    if (AK_REC) { try { AK_REC.stop(); } catch (e) {} return; }
    var rec;
    try { rec = new AK_SR(); } catch (e) { return; }
    // Sürekli dinleme: müşteri uzun derdini nefes alarak anlatabilsin (ilk duraklamada kesilmesin); mikrofona tekrar
    // dokununca ya da uzun sessizlikte biter
    rec.lang = 'tr-TR'; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = true;
    var once = inp.value ? inp.value + ' ' : '';
    rec.onresult = function (e) {
      var t = [];
      for (var i = 0; i < e.results.length; i++) t.push(e.results[i][0].transcript);
      inp.value = (once + t.join(' ')).replace(/\s+/g, ' ').trim().slice(0, AK_MAX);
      akGrow(inp); inp.scrollTop = inp.scrollHeight;
    };
    rec.onerror = function (e) { if (e && (e.error === 'not-allowed' || e.error === 'service-not-allowed')) ptoast('Mikrofon izni verilmedi. Sorunuzu yazarak da sorabilirsiniz.', true); };
    rec.onend = function () {
      AK_REC = null;
      if (btn) { btn.classList.remove('on'); btn.setAttribute('aria-label', 'Sesle sorun'); }
      inp.placeholder = 'Sorunuzu yazın ya da konuşun…';
      if (inp.value) { try { inp.focus(); } catch (e) {} }
    };
    try { rec.start(); } catch (e) { return; }
    AK_REC = rec;
    track('akbilge_ses', 'basladi');
    if (btn) { btn.classList.add('on'); btn.setAttribute('aria-label', 'Dinlemeyi durdur'); }
    inp.placeholder = 'Dinliyorum… konuşun';
  }
  var BUNDLE = null;
  function akVsOk(p) { return (p.v || []).filter(function (v) { return v.id && vOk(v); }).sort(function (a, b) { return (vPrice(a) || 0) - (vPrice(b) || 0); }); }
  function akBundleItems(it) {
    var d = (it && it.d) || {};
    return akListe(d.urunler || []).map(function (x) { return BY_SLUG[x.s] || x; });
  }
  function akDefVariant(p, txt) {
    var vs = akVsOk(p);
    if (!vs.length) return { id: p.v1, p: p.p, d: p.d, st: p.st, name: '' };
    var buyuk = /bahçe|bahce|sebze|bostan|ağaç|agac|fidan|meyve|tarla|dekar|zeytin|fındık|findik|ceviz|bağ\b|asma|çim\b|cim\b/i.test(txt) && !/saksı|saksi|balkon|salon|ev bitki|çiçeğim|orkide|kaktüs|monstera/i.test(txt);
    return buyuk ? vs[Math.floor((vs.length - 1) / 2)] : vs[0];
  }
  function akAll(idx) {
    var it = AK.log[+idx], list = akBundleItems(it);
    if (list.length < 2) return;
    var txt = it.q + ' ' + ((it.d && it.d.cevap) || '').slice(0, 200);
    var SET = /\bset(i)?\b/i, tek = list.some(function (p) { return !SET.test(p.n); });
    BUNDLE = { idx: +idx, items: list.map(function (p) { return { p: p, v: akDefVariant(p, it.q + ' ' + txt), on: !(tek && SET.test(p.n)) }; }) };
    track('akbilge_hepsi_ac', it.q);
    akBundleDraw();
    $sheet.classList.add('on');
  }
  function akBundleDraw() {
    if (!BUNDLE) return;
    var total = 0, n = 0;
    var rows = BUNDLE.items.map(function (b, i) {
      var vs = (b.p.v || []).filter(function (v) { return v.id; });
      if (b.on) { total += vPrice(b.v) || price(b.p) || 0; n++; }
      return '<div class="akbl' + (b.on ? '' : ' akoff') + '"><button type="button" class="bck" data-act="bt" data-v="' + i + '" aria-pressed="' + b.on + '" aria-label="' + (b.on ? 'Çıkar' : 'Ekle') + '">' + (b.on ? I.check : '') + '</button>' +
        thumb(b.p.img, 120) + '<div class="blt"><b>' + esc(b.p.n) + '</b>' +
        (vs.length > 1 ? '<div class="vopts">' + vs.map(function (v) {
          return '<button class="vo' + (v.id === b.v.id ? ' on' : '') + '" type="button" data-act="bv" data-v="' + i + ':' + esc(v.id) + '"' + (vOk(v) ? '' : ' disabled') + '>' + esc(v.name || 'Seçenek') + (vPrice(v) != null ? '<small>' + tl(vPrice(v)) + '</small>' : '') + '</button>';
        }).join('') + '</div>' : '<small>' + (vPrice(b.v) != null ? tl(vPrice(b.v)) : '') + '</small>') + '</div></div>';
    }).join('');
    var lim = shipLimit(), kalan = lim && CART != null ? lim - CART - total : 0;
    var ship = lim && CART != null ? (kalan <= 0 ? 'Bu ürünlerle kargonuz ücretsiz!' : 'Ücretsiz kargoya ' + tl(Math.ceil(kalan)) + ' kaldı') : (CFG.promo && CFG.promo.shipping) || '';
    $sheet.innerHTML = '<div class="sh-in bun" role="dialog" aria-label="Hepsini sepete ekle"><div class="sh-h"><b>Önerilen ürünler</b>' +
      '<button type="button" data-act="shx" aria-label="Kapat">' + I.x + '</button></div>' +
      '<p class="bhint">Boyu değiştirebilir, istemediğiniz ürünün işaretini kaldırabilirsiniz.</p>' + rows +
      '<div class="sh-f"><div class="btot"><small>Toplam</small><b>' + tl(total) + '</b></div>' +
      '<button class="sh-go" type="button" data-act="bgo"' + (n ? '' : ' disabled') + '>' + I.cart + (n ? n + ' ürünü sepete ekle' : 'Ürün seçin') + '</button></div>' +
      (ship ? '<div class="sh-ship">' + I.truck + esc(ship) + '</div>' : '') + '</div>';
  }
  function akBundleAct(act, v) {
    if (!BUNDLE) return;
    if (act === 'bt') { var b = BUNDLE.items[+v]; if (b) b.on = !b.on; }
    else if (act === 'bv') {
      var m = String(v).split(':'), x = BUNDLE.items[+m[0]], nv = x && (x.p.v || []).filter(function (y) { return y.id === m[1]; })[0];
      if (nv && vOk(nv)) x.v = nv;
    }
    akBundleDraw();
  }
  // Ürün sepete eklenir (sitenin sepet yöntemi ya da gizli ürün sayfası); Promise döner
  function addP(p, v) {
    var fn = window.UrunAramaSepet;
    if (typeof fn === 'function') return Promise.resolve().then(function () { return fn(v.id, 1, { productId: p.id, slug: p.s, name: p.n }); });
    setBusy(p.id, true);
    return addCore(p, v, 1).then(function (how) { setBusy(p.id, false); return how; }, function (e) { setBusy(p.id, false); throw e; });
  }
  function akBundleGo() {
    if (!BUNDLE || BUNDLE.busy) return;
    var sel = BUNDLE.items.filter(function (b) { return b.on && b.v && b.v.id; });
    if (!sel.length) return;
    BUNDLE.busy = true;
    var go = $sheet.querySelector('[data-act="bgo"]');
    if (go) { go.disabled = true; go.innerHTML = '<span class="bspin"></span><span>Ekleniyor…</span>'; }
    if (typeof window.UrunAramaSepet !== 'function' && !winOn()) prepAdd(sel[0].p); // gizli çerçeve gerekiyorsa yalnız ilki önceden (hepsi birden telefonu yorar)
    track('akbilge_hepsi', sel.length + ' ürün');
    var ok = 0, fail = [], frame = false;
    sel.reduce(function (pr, b) {
      return pr.then(function () {
        return addP(b.p, b.v).then(function (how) { ok++; if (how !== 'win') frame = true; ev('a', b.p.s); ev('ka', b.p.s); track('add_to_cart_ok', b.p.n); }, function () { fail.push(b.p); track('add_to_cart_fail', b.p.n + ' (hepsi)'); });
      });
    }, Promise.resolve()).then(function () {
      BUNDLE = null;
      closeSheet();
      if (frame) syncSiteCart();
      if (!fail.length) ptoast(ok + ' ürün sepete eklendi', false, true);
      else ptoast(ok + ' ürün eklendi; ' + fail.map(function (p) { return p.n; }).join(', ') + ' eklenemedi. Ürün sayfasından ekleyebilirsiniz.', true, false, url(fail[0].s), 'Ürün sayfasına git');
    });
  }
  function akRenderLog() {
    var log = root.querySelector('.aklog');
    if (!log) return;
    log.innerHTML = AK.log.map(function (it, i) { return '<div class="akm-u"><div class="akbub">' + esc(it.q) + '</div></div>' + akAnswerHtml(it, i); }).join('');
  }
  function akBuild() {
    if (!$ak) return;
    // Sunucuyu ısıt: ilk konunun ilk sorusu önden (sunucunun soru dizini ilk istekte kurulur, ~0,2 sn)
    var g0 = akGroups()[0];
    if (g0 && g0.q && g0.q[0]) akPre([g0.q[0]]);
    if (!AK.built) {
      var c = CFG.akbilge || {}, name = akName(), pg = akPage();
      $ak.innerHTML = '<div class="akh"><img src="' + esc(akImg('avatar')) + '" alt="" width="64" height="64"><div><b>' + esc(name) + '</b><span>' +
        esc(c.subtitle || 'Gübre, toprak, tohum, saksı ve bitki bakımı sorularınızı cevaplarım.') + '</span></div>' +
        (AK.log.length ? '<button type="button" class="aknew" data-act="akyeni">Yeni sohbet</button>' : '') + '</div>' + akLive() +
        '<div class="akwrap">' + akBot('selam', '<p>' + esc(c.greet || ('Merhaba, ben ' + name + '! Bitkiniz ya da ürünlerimizle ilgili sorunuzu yazın.')) + '</p>') +
        '<div class="akbas">' + akStart(pg) + '</div>' +
        '<div class="aklog" aria-live="polite"></div></div>';
      // Çok satırlı kutu: uzun soru yazıldıkça aşağı doğru büyür (en çok ~6 satır), müşteri yazdığının tamamını görür
      $akf.innerHTML = '<textarea rows="1" maxlength="' + AK_MAX + '" enterkeyhint="send" placeholder="' + (AK_SR ? 'Sorunuzu yazın ya da konuşun…' : 'Sorunuzu yazın…') + '" aria-label="' + esc(name + akYe(name)) + ' sorun"></textarea>' +
        (AK_SR ? '<button type="button" class="akmic" data-act="akmic" aria-label="Sesle sorun">' + I.mic + '</button>' : '') +
        '<button type="submit" aria-label="Gönder">' + I.send + '</button>';
      if (!$akf.getAttribute('data-on')) {
        $akf.setAttribute('data-on', '1');
        $akf.addEventListener('submit', function (e) { e.preventDefault(); var inp = $akf.querySelector('textarea'); var v = inp.value; inp.value = ''; akGrow(inp); akAsk(v); });
        // Enter gönderir (klavyedeki "Gönder"); Shift+Enter yeni satır
        $akf.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' || e.shiftKey || e.isComposing || !e.target || e.target.tagName !== 'TEXTAREA') return;
          e.preventDefault();
          if ($akf.requestSubmit) $akf.requestSubmit(); else $akf.dispatchEvent(new Event('submit', { cancelable: true }));
        });
      }
      AK.built = true;
      if (!DATA) load().then(function () { if (!AK.log.length) { AK.built = false; akBuild(); } else akRenderLog(); }, function () {});
    }
    akRenderLog();
  }
  // Öne çıkan sorular (rastgele değil): 1) müşterilerin Ak Bilge'ye en çok sorduğu sorular (sunucu, son 30 gün),
  // 2) bu ayın ekim sorusu, 3) en çok satan ürünün kullanımı, 4) şu an yükselen (sezonu gelen) tohum, 5) en çok aranan bitki.
  // config.json > akbilge.samples doluysa o liste kullanılır.
  var AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  // Kısa ürün adı (soru metni için): marka, paket ölçüsü, açıklama eki atılır ("HG Tarım Perliti" → "Tarım Perliti")
  var AK_MARKA = /^(has ?türk|hasturk|hg|altınvadi|arzuman|uzman|arom|tarm|florist|chrysamed|gartengold|güzelbahçe|klasmann|qts|icl|biosas|serinova|raco|sgs|gold valley|ilposan|delta|pomsan|lıtolan|litolan|guanokalong)\s+/i;
  function akKisa(n) {
    var k = String(n || '').replace(/\s*[|–—].*$/, '').replace(/\s+-\s+.*$/, '').replace(/\s*\([^)]*\)/g, ' ')
      .replace(/\s+\d+([.,]\d+)?(\s*[-–x×]\s*\d+([.,]\d+)?)?\s*(gr|g|kg|lt|l|ml|adet|cm)\b.*$/i, '').replace(/[\/,;:]+\s*$/, '').replace(/\s+/g, ' ').trim();
    for (var i = 0; i < 2; i++) k = k.replace(AK_MARKA, '');
    return k.replace(/\s+ata\s+tohumu/i, ' tohumu');
  }
  // Açılış ekranı: 4 konu kartı (dokununca o konunun soruları açılır) ve kargo sorusu.
  // Buradaki her soru hazır cevap havuzundan gelir (anında, ücretsiz). config.json > akbilge.groups ile konular değişir:
  // [{ "title": "…", "sub": "…", "icon": "leaf", "q": ["…", "…"] }]
  function akGroups() {
    var c = CFG.akbilge || {}, ay = AYLAR[new Date().getMonth()];
    if (c.groups && c.groups.length) return c.groups;
    var tr = (DATA && DATA.trend) || {}, seen = {}, seeds = [];
    (tr.rising || []).concat(tr.best || []).forEach(function (s) {
      var x = BY_SLUG[s];
      if (!x || !x.st || !/tohum/i.test(x.n) || /çim|mama/i.test(x.n)) return;
      var k = akKisa(x.n).replace(/\s*tohumu.*$/i, '');
      if (k && !seen[k] && seeds.length < 2) { seen[k] = 1; seeds.push(k + ' tohumu nasıl ekilir?'); }
    });
    return [
      { title: 'Bitkimde sorun var', sub: 'Sararma, solma, zararlılar', icon: 'leaf', q: ['Yapraklar neden sararır?', 'Saksıda küçük sinekler var', 'Çiçeğim neden açmıyor?', 'Yaprak biti nasıl geçer?'] },
      { title: 'Hangi gübre?', sub: 'Saksı, bahçe, fide, ağaç', icon: 'drop', q: ['Saksı çiçeklerine hangi gübre?', 'Sebze bahçesine hangi gübre?', 'Fidelere hangi gübre?', 'Meyve ağaçlarına hangi gübre?'] },
      { title: 'Toprak ve saksı', sub: 'Hangi toprak, kaç litre', icon: 'sprout', q: ['Monstera için hangi toprak?', 'Kaktüs için hangi toprak?', '20 cm saksı kaç litre?', 'Saksı ne zaman değiştirilir?'] },
      { title: 'Ne ekebilirim?', sub: 'Bu ayın ekim takvimi', icon: 'clock', q: [ay + ' ayında ne ekilir?'].concat(seeds, ['Tohum kaç cm derine ekilir?', 'Hangi sebzeler fide ile yetiştirilir?']).slice(0, 4) }
    ];
  }
  function akChip(x) { return '<button type="button" data-act="akq" data-v="' + esc(x) + '">' + esc(x) + '</button>'; }
  function akStart(pg) {
    var c = CFG.akbilge || {}, h = '', G = akGroups();
    if (c.samples && c.samples.length) return '<div class="akopts on">' + c.samples.map(akChip).join('') + '</div>';
    // Ürün sayfasındaysa o ürünle ilgili soru en üstte; değilse sepetteki (mama/kum dışı) ilk ürünün kullanımı
    var sp = null;
    if (!pg && CART_LINES && DATA) for (var vid in CART_LINES) { var cx = BY_VAR[vid]; if (cx && !/mama|kedi|köpek|kumu|ödül/i.test(cx.n)) { sp = cx; break; } }
    if (sp) h += '<button type="button" class="akpg" data-act="akq" data-v="' + esc(akKisa(sp.n) + ' nasıl kullanılır?') + '">' + thumb(sp.img, 120) + '<span><small>Sepetinizdeki ürün</small><b>' + esc(akKisa(sp.n)) + ' nasıl kullanılır?</b></span></button>';
    if (pg && BY_SLUG[pg]) {
      var p = BY_SLUG[pg], pq = akKisa(p.n) + ' nasıl kullanılır?';
      h += '<button type="button" class="akpg" data-act="akq" data-v="' + esc(pq) + '">' + thumb(p.img, 120) + '<span><small>Bu ürün hakkında</small><b>' + esc(pq) + '</b></span></button>';
    }
    var pq0 = [];
    if (sp) pq0.push(akKisa(sp.n) + ' nasıl kullanılır?');
    if (pg && BY_SLUG[pg]) pq0.push(akKisa(BY_SLUG[pg].n) + ' nasıl kullanılır?');
    if (pq0.length) setTimeout(function () { akPre(pq0); }, 0);
    h += '<div class="akgo">' + G.map(function (g, i) {
      return '<button type="button" data-act="akgrp" data-v="' + i + '"' + (AK.grp === i ? ' class="on" aria-expanded="true"' : ' aria-expanded="false"') + '><i>' + (I[g.icon] || I.leaf) + '</i><span><b>' + esc(g.title) + '</b><small>' + esc(g.sub || '') + '</small></span></button>';
    }).join('') + '</div>';
    h += '<div class="akopts' + (G[AK.grp] ? ' on' : '') + '">' + (G[AK.grp] ? G[AK.grp].q.map(akChip).join('') : '') + '</div>';
    if (c.kargo) h += '<button type="button" class="akkargo" data-act="akq" data-v="Siparişim ne zaman gelir?">' + I.truck + 'Siparişim ne zaman gelir?</button>';
    return h;
  }
  function akGroup(v) {
    var i = +v, box = root.querySelector('.akbas');
    AK.grp = AK.grp === i ? null : i;
    if (AK.grp != null) { track('akbilge_konu', (akGroups()[i] || {}).title || ''); akPre((akGroups()[i] || {}).q || []); }
    if (box) box.innerHTML = akStart(akPage());
  }
  function akVote(v) {
    var m = String(v).split(':'), it = AK.log[+m[1]];
    if (!it || it.oy != null || !it.d) return;
    it.oy = +m[0]; akSave(); akRenderLog();
    track('akbilge_oy', (it.oy ? 'evet' : 'hayir') + ' ' + (it.d.kaynak || ''));
    if (AK_URL) fetch(AK_URL.replace(/\/ak(\?|$)/, '/ak/oy$1'), { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: it.q, k: it.d.kaynak || '', h: it.d.id || '', oy: it.oy, s: SITE_DIR ? ds.site : 'hasturk' }) }).catch(function () {});
  }
  // Öneri düğmelerinin cevabı önceden: konu açılınca (ve ürün / sepet sorusu görününce) o soruların hazır havuz cevabı
  // arkada alınır (on: 1 → yalnız havuz; Claude'a gidilmez, kayda geçmez). Müşteri dokununca cevap beklemeden görünür;
  // soru yine sayılsın diye asıl istek arkada ayrıca gönderilir. Yavaş bağlantıda / veri tasarrufunda yapılmaz.
  var AK_PRE = {};
  // g: bu sohbetteki önceki soruların tamamı; su: son cevapta önerilen ürünler — "peki ne kadar sulayayım", "bunu nasıl
  // kullanırım" gibi bağlı soruları sunucu anlasın (müşteri derdini baştan anlatmak zorunda kalmasın)
  // sc: son cevabın ilk satırı (konusu) — "neden?", "peki ya kışın" gibi kısa soruları sunucu doğru anlasın
  function akBody(q, on, g, su, sc) { return JSON.stringify({ q: q, p: akPage(), s: SITE_DIR ? ds.site : 'hasturk', n: akName(), on: on ? 1 : undefined, g: g && g.length ? g : undefined, su: su && su.length ? su : undefined, sc: sc || undefined }); }
  function akPre(qs) {
    if (!AK_URL || slowNet()) return;
    qs.forEach(function (q) {
      if (!q || AK_PRE[q]) return;
      AK_PRE[q] = fetch(AK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: akBody(q, true) })
        .then(function (r) { return r.json(); })
        .then(function (d) { return d && d.ok && d.kaynak === 'havuz' && d.cevap ? d : null; }, function () { return null; });
    });
  }
  function akAsk(q) {
    q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, AK_MAX);
    if (q.length < 2 || AK.busy || !AK_URL) return;
    var gec = AK.log.map(function (x) { return x.q; }).filter(Boolean); // sohbetin tamamı (Bilge Bey hepsini hatırlasın)
    var sonU = []; for (var li = AK.log.length - 1; li >= 0 && !sonU.length; li--) { var ld = AK.log[li].d; if (ld && ld.urunler && ld.urunler.length) sonU = ld.urunler.slice(0, 3); }
    var sonD = AK.log.length ? AK.log[AK.log.length - 1].d : null, sonC = sonD && sonD.cevap ? String(sonD.cevap).split('\n')[0].slice(0, 160) : '';
    var it = { q: q, wait: true };
    AK.log.push(it); AK.busy = true;
    akRenderLog(); akScroll();
    var done = function (d) {
      it.wait = false; it.d = d; AK.busy = false; akSave();
      track('akbilge', (d && d.kaynak) || 'hata');
      var fin = function () { akRenderLog(); akScroll(true); };
      if (DATA) fin(); else load().then(fin, fin);
    };
    var body = akBody(q, false, gec, sonU, sonC);
    var t = setTimeout(function () { if (it.wait) done({ ok: false }); }, 30000);
    var send = function () { return fetch(AK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body }).then(function (r) { return r.json(); }); };
    var ask = function () { send().then(function (d) { clearTimeout(t); if (it.wait) done(d || { ok: false }); }, function () { clearTimeout(t); if (it.wait) done({ ok: false }); }); };
    var pre = gec.length ? null : AK_PRE[q];
    if (!pre) return ask();
    pre.then(function (d) {
      if (!it.wait) return;
      if (!d) return ask();
      clearTimeout(t);
      done(d);
      send().catch(function () {}); // soru sayılsın (kayıt)
    });
  }
  // Yeni cevabın başı görünsün (uzun cevapta en alta atlamasın)
  function akScroll(answer) {
    var log = root.querySelector('.aklog');
    if (!log || !$body) return;
    var last = log.lastElementChild;
    if (answer) { var u = log.querySelectorAll('.akm-u'); last = u[u.length - 1] || last; }
    if (last) $body.scrollTop = Math.max(0, last.offsetTop - 12);
  }
  function setTab(t) {
    if (!tabOk(t)) t = 'home';
    tab = t;
    [].forEach.call(root.querySelectorAll('[data-act="tab"]'), function (b) {
      var v = b.getAttribute('data-v');
      b.classList.toggle('on', v === t);
      b.setAttribute('aria-current', v === t ? 'page' : 'false');
      b.style.display = tabOk(v) && (v !== 'mix' || sekmeAcik()) ? '' : 'none';
    });
    $home.classList.toggle('on', t === 'home');
    $panel.classList.toggle('sub', !!view && t === 'home');
    $calc.classList.toggle('on', t === 'calc');
    $mix.classList.toggle('on', t === 'mix');
    if ($tasar) $tasar.classList.toggle('on', t === 'tasar');
    $panel.classList.toggle('tsm', t === 'tasar');
    $pages.classList.toggle('on', t === 'pages');
    $guide.classList.toggle('on', t === 'guide');
    $ak.classList.toggle('on', t === 'ak');
    $panel.classList.toggle('akm', t === 'ak');
    $panel.classList.toggle('mxm', t === 'mix');
    var akt = root.querySelector('.akt'); if (akt) akt.textContent = t === 'mix' ? 'Toprağını Hazırla' : t === 'tasar' ? 'Kendin Tasarla' : '';
    if (t === 'ak') { if ($q.value) { $q.value = ''; render(); } akBuild(); }
    if (t === 'guide') renderGuide();
    if (t === 'calc') calcBuild();
    if (t === 'mix') mixBuild();
    if (t === 'tasar') tasarKur();
    $body.scrollTop = 0;
    // Sekme çubuğu yana kayar: seçili sekme görünür alana gelsin
    try { var on = root.querySelector('.tb.on'), bar = on && on.parentNode; if (bar && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = Math.max(0, on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2); } catch (e) {}
  }

  function applyConfig() {
    try { hideNative(); } catch (e) {}
    if (!$wrap) return;
    var c = CFG.colors || {};
    if (c.primary) $wrap.style.setProperty('--pr', c.primary);
    if (c.dark) $wrap.style.setProperty('--prd', c.dark);
    if (c.soft) $wrap.style.setProperty('--soft', c.soft);
    if (c.accent) $wrap.style.setProperty('--ac', c.accent);
    // İkinci site paleti için ara tonlar (config > colors: hover, light, light2, dash, bg, line)
    [['hover', '--hov'], ['light', '--lt'], ['light2', '--lt2'], ['dash', '--dash'], ['bg', '--bg'], ['line', '--ln']].forEach(function (x) { if (c[x[0]]) $wrap.style.setProperty(x[1], c[x[0]]); });
    if (CFG.placeholder) $q.placeholder = CFG.placeholder;
    var fab = CFG.fab || {};
    $fab.querySelector('span.t').textContent = fab.text || 'Ürün Bul';
    $fab.classList.toggle('left', fab.side === 'left');
    // Ak Bilge butonu Ürün Bul'un karşı köşesinde durur; config.json > akbilge.fab: false kapatır, { "text": "…" } yazıyı değiştirir
    var akf = (CFG.akbilge || {}).fab || {};
    $akfab.classList.toggle('right', fab.side === 'left');
    akFabText();
    if (!$akfab.querySelector('img') && akOn()) $akfab.querySelector('.fi').innerHTML = '<img src="' + esc(akImg('avatar')) + '" alt="" width="40" height="40">';
    if (fab.bottom != null) $wrap.style.setProperty('--fb', (+fab.bottom || 0) + 'px');
    updateFab();
    BY_ID = {};
    if (DATA) DATA.items.forEach(function (p) { BY_ID[p.id] = p; });

    // İletişim: masaüstünde sol menünün altında, mobilde alt çubukta
    var telHref = CFG.phone ? 'tel:' + CFG.phone.replace(/[^\d+]/g, '') : '';
    var wa = CFG.whatsapp ? '<a class="wa" data-kind="whatsapp" data-name="whatsapp" target="_blank" rel="noopener" href="' + esc(waHref()) + '">' + I.chat + '<span>WhatsApp</span></a>' : '';
    $help.innerHTML = wa || telHref ? '<b>Yardım mı lazım?</b><p>Doğru ürünü birlikte seçelim.</p>' + wa +
      (telHref ? '<a class="tel" data-kind="phone" data-name="phone" href="' + esc(telHref) + '">' + I.phone + '<span>' + esc(CFG.phone) + '</span></a>' : '') : '';
    $help.style.display = wa || telHref ? '' : 'none';
    $mfoot.innerHTML = wa + (telHref ? '<a class="tel" data-kind="phone" data-name="phone" href="' + esc(telHref) + '">' + I.phone + '<span class="ts">Bizi arayın</span><span class="tl">' + esc(CFG.phone) + '</span></a>' : '');
    // Ak Bilge açıkken alttaki sabit WhatsApp/Ara çubuğu gösterilmez (iletişim Ak Bilge'nin içinde, gerektiği anda çıkar);
    // config.json > "contactBar": true ile yine gösterilir
    $mfoot.classList.toggle('on', !!(wa || telHref) && (!akOn() || CFG.contactBar === true));
    var akb = root.querySelector('[data-act="tab"][data-v="ak"]');
    if (akb) { akb.querySelector('.tl').textContent = akName(); akb.querySelector('.ts').textContent = akName(); }
    // Panel kapalıyken ana ekranı boşuna hazırlama (açılınca open() zaten çizer); veri yüklenirken telefonu yormasın
    if (isOpen) { renderIdle(); setTab(tab); }
  }

  function waHref(text) {
    return 'https://wa.me/' + String(CFG.whatsapp || '').replace(/\D/g, '') + (text ? '?text=' + encodeURIComponent(text) : '');
  }
  function pageHref(u) { return /^(https?:|tel:|mailto:)/.test(u) ? u : STORE + '/' + String(u || '').replace(/^\//, ''); }
  function url(slug) { return STORE + '/' + String(slug).replace(/^\//, ''); }

  function imgSrc(img, size) {
    if (/^https?:\/\//.test(img || '')) return img; // tam adres (kategori kapak görseli)
    var m = (SRC() || {}).merchant;
    if (!img || !m) return '';
    var parts = img.split('/');
    return 'https://cdn.myikas.com/images/' + m + '/' + parts[0] + '/' + size + '/' + encodeURIComponent(parts[1] || 'image') + '.webp';
  }
  // hi: ekranda ilk görünecek görsel → beklemeden ve öncelikli indir; diğerleri kaydırınca (lazy)
  function thumb(img, size, extra, hi) {
    var src = imgSrc(img, size);
    return '<div class="im">' + (src ? '<img ' + (hi ? 'fetchpriority="high"' : 'loading="lazy"') + ' decoding="async" alt="" src="' + esc(src) + '">' : I.sprout) + (extra || '') + '</div>';
  }


  // ---- Keşfet ----
  // Sıra: categoryOrder'dakiler verilen sırayla, sonra diğerleri (çok üründen aza), en sonda categoryLast
  function topCats() {
    var o = dmOpt(), fx = o ? (o.items || []).map(fold) : [];
    var first = fx.concat((CFG.categoryOrder || []).map(fold).filter(function (f) { return fx.indexOf(f) === -1; })), last = (CFG.categoryLast || []).map(fold);
    var rank = function (c) {
      var i = first.indexOf(c.f), j = last.indexOf(c.f);
      return i >= 0 ? i : j >= 0 ? 1000 + j : 500;
    };
    return SRC().cats.filter(function (c) { return (!c.p || !CATS_BY_ID[c.p]) && !menuHidden(c); })
      .sort(function (a, b) { return rank(a) - rank(b) || b.k - a.k; });
  }
  function catRow(c) {
    var inner = thumb(c.img, 180) + '<span class="n">' + esc(catLabel(c)) + '<small>' + c.k + ' ürün</small></span>' + I.right;
    return visKids(c.id).length
      ? '<button class="li" type="button" data-act="cat" data-v="' + esc(c.id) + '">' + inner + '</button>'
      : '<button class="li" type="button" data-act="catp" data-v="' + esc(c.id) + '">' + inner + '</button>';
  }
  function pageRows() {
    return (CFG.pages || []).map(function (pg) {
      return '<a class="li" data-kind="page" data-name="' + esc(pg.title) + '" href="' + esc(pageHref(pg.url)) + '">' +
        '<span class="ico">' + I.doc + '</span><span class="n">' + esc(pg.title) + '</span>' + I.right + '</a>';
    }).join('');
  }

  // Görselli menü: öne çıkan kategoriler (config.json > featured: [{ category, img }])
  function featuredHtml() {
    var list = (CFG.featured || []).map(function (f) {
      // { tab, title, sub, img }: kategori yerine paneldeki bir sekmeyi açan kutu (örn. "mix": Kendi Toprak Karışımını Oluştur)
      if (f.tab) return f.img && f.title && (f.tab !== 'mix' || (tabOk('mix') && sekmeAcik())) ? { tab: f.tab, img: f.img, title: f.title, sub: f.sub || '' } : null;
      var ff = fold(f.category), c = SRC().cats.filter(function (x) { return x.f === ff; })[0];
      return c && f.img ? { c: c, img: f.img, title: f.title || c.n } : null;
    }).filter(Boolean);
    if (!list.length) return '';
    return '<div class="h">Öne çıkan kategoriler</div><div class="feat">' + list.map(function (x) {
      if (x.tab) return '<button class="ft" type="button" data-act="tab" data-v="' + esc(x.tab) + '">' +
        '<span class="fi"><img loading="lazy" alt="' + esc(x.title) + '" src="' + esc(x.img) + '"></span>' +
        '<span class="fn"><b>' + esc(x.title) + '</b>' + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + '</span></button>';
      return '<button class="ft" type="button" data-act="catp" data-v="' + esc(x.c.id) + '">' +
        '<span class="fi"><img loading="lazy" alt="' + esc(x.title) + '" src="' + esc(x.img) + '"></span>' +
        '<span class="fn"><b>' + esc(x.title) + '</b><small>' + x.c.k + ' ürün</small></span></button>';
    }).join('') + '</div>';
  }
  // "Şu sıralar çok tercih edilenler": eğilim algoritmasının seçtikleri (sync.mjs > trend):
  // bu hafta hızla yükselenler, geçmiş yıllarda bu dönemde satan ve bu yıl da tutan sezon ürünleri, çok satanlar.
  // Sadece stoktaki ürünler; yeterli veri yoksa (4 üründen az) bölüm gösterilmez. Kapatmak: "trendBlock": false
  function hotHtml() {
    if (!DATA) return '';
    var t = DATA.trend || {};
    if (CFG.trendBlock === false || !t.src || !(t.src.orders || t.src.events)) return '';
    var tag = {}, list = [], seen = {};
    [['rising', 'Yükselen'], ['season', 'Sezonun ürünü'], ['best', 'Çok satan']].forEach(function (k) {
      (t[k[0]] || []).forEach(function (s) { if (!tag[s]) tag[s] = k[1]; });
    });
    // Ton/toptan gibi büyük hacimli ürünler (sıralamada geriye atılanlar) burada gösterilmez
    var push = function (p) { if (p && p.st && p.img && p.r > -4 && !seen[p.s] && list.length < 8) { seen[p.s] = 1; list.push(p); } };
    // Sıra: yükselen ve sezon önce (zamanlı fırsat), sonra çok satan, kalan yer eğilim puanına göre
    (t.rising || []).concat(t.season || [], t.best || []).forEach(function (s) { push(BY_SLUG[s]); });
    DATA.items.filter(function (p) { return p.h; }).sort(function (a, b) { return b.h - a.h; }).forEach(push);
    if (list.length < 4) return '';
    return '<div class="h">Şu sıralar çok tercih edilenler</div><div class="hot">' + list.map(function (p) {
      return '<a class="hp" data-kind="product" data-name="' + esc(p.n) + '" href="' + esc(url(p.s)) + '">' + thumb(p.img, 180) +
        (tag[p.s] ? '<span class="hb">' + esc(tag[p.s]) + '</span>' : '') + '<b>' + esc(p.n) + '</b><small>' + tl(price(p)) + '</small></a>';
    }).join('') + '</div>';
  }
  // Kampanya kartı (config.json > promo): ilk sipariş kodu ve ücretsiz kargo eşiği
  function promoHtml() {
    var pr = CFG.promo;
    if (!pr || (!pr.code && !pr.shipping)) return '';
    return '<div class="promo">' + (pr.code ? '<div class="pm1"><span class="pbadge">' + I.tag + '</span><div class="tx"><b>' + esc(pr.title || 'İlk siparişe özel indirim') + '</b>' +
      (pr.note ? '<span>' + esc(pr.note) + '</span>' : '') + '</div>' +
      '<button class="pcode" type="button" data-act="copy" data-v="' + esc(pr.code) + '"><b>' + esc(pr.code) + '</b><em>Kopyala</em></button></div>' : '') +
      (pr.shipping ? '<div class="pm2">' + I.truck + '<span class="pmship">' + shipText(true) + '</span></div>' : '') + '</div>';
  }
  // Güven şeridi (config.json > trust: [{ icon: leaf|shield|chat|truck, title, text }])
  function trustHtml() {
    var list = CFG.trust || [];
    if (!list.length) return '';
    return '<div class="trust">' + list.map(function (t) {
      return '<div class="tru">' + (I[t.icon] || I.check) + '<span><b>' + esc(t.title) + '</b>' + (t.text ? '<small>' + esc(t.text) + '</small>' : '') + '</span></div>';
    }).join('') + '</div>';
  }
  // ---- Ücretsiz kargo ilerlemesi: sepet tutarı ikas'ın kendi sepet yanıtlarından okunur ----
  function shipLimit() {
    var pr = CFG.promo || {};
    if (pr.freeShipping) return +pr.freeShipping;
    var m = String(pr.shipping || '').replace(/\./g, '').match(/(\d+)\s*(tl|₺)/i);
    return m ? +m[1] : 0;
  }
  function shipText(inPromo) {
    var lim = shipLimit(), c = CART;
    if (!lim || c == null) return esc((CFG.promo || {}).shipping || '');
    var left = lim - c;
    if (left <= 0) return '<b>Tebrikler, kargonuz ücretsiz!</b>';
    return (inPromo && c <= 0 ? esc((CFG.promo || {}).shipping || '') : 'Ücretsiz kargo için <b>' + tl(Math.ceil(left)) + '</b>\'lik daha ürün ekleyin');
  }
  // ---- Çapraz satış: ürün eklenince onayla birlikte en fazla 2 tamamlayıcı ürün (config.json > crossSell) ----
  // [{ "when": ["Kategori adı", ...], "offer": ["ürün-slug", "#Kategori adı" (kategorinin en iyisi)] }]
  var XS_MAX = 3, ADDED = {}, xsTimer = null;
  function catChain(p) {
    var out = [];
    p.c.forEach(function (id) { for (var c = CATS_BY_ID[id]; c; c = c.p && CATS_BY_ID[c.p]) if (out.indexOf(c.f) === -1) out.push(c.f); });
    return out;
  }
  // ---- Ücretsiz kargo tamamlayıcı: sepet ücretsiz kargo sınırının altındaysa (fark en çok config.json >
  // kargoTamamla.max TL) farkı kapatan, eklenen ürünle birlikte kullanılan en fazla 3 ürün. Önce gerçek siparişlerde
  // birlikte alınanlar ve config.json > crossSell, sonra aynı ana kategori, mağaza markası ve çok satanlar. Aynı alt
  // kategoriden (birbirinin yerine geçen) ürün önerilmez; farkı tek başına ve az farkla kapatan ürün öne geçer.
  function ktAyar() { var k = CFG.kargoTamamla; return k === false ? null : { max: (k && k.max) || 600, adet: (k && k.adet) || 3 }; }
  function kokKat(x) { var ids = []; x.c.forEach(function (id) { for (var c = CATS_BY_ID[id]; c; c = c.p && CATS_BY_ID[c.p]) if (!c.p && ids.indexOf(c.id) === -1) ids.push(c.id); }); return ids; }
  function kargoFor(p) {
    var A = ktAyar(), lim = shipLimit(), gap = lim && CART != null ? lim - CART : 0;
    if (!A || !DATA || !(gap > 0 && gap <= A.max)) return null;
    var kok = kokKat(p), yap = {}, oz = (CFG.soilMatch && CFG.soilMatch.custom) || KAR_SLUG, chain = catChain(p);
    var tr = DATA.trend || {}, best = tr.best || [], sez = (tr.season || []).concat(tr.rising || []);
    (p.x || []).forEach(function (s, i) { yap[s] = Math.max(yap[s] || 0, 6 - i * 0.5); });
    (CFG.crossSell || []).forEach(function (r) {
      if (!(r.when || []).some(function (n) { return chain.indexOf(fold(n)) !== -1; })) return;
      (r.offer || []).forEach(function (o) { if (o.charAt(0) !== '#') yap[o] = Math.max(yap[o] || 0, 4); });
    });
    // Eklenen ürünün kök dışındaki kategorileri (Topraklar, İlaçlama Pompaları…): oradaki ürünler birbirinin yerine
    // geçer, yalnız birlikte alınıyorsa önerilir
    var zincir = function (x) { var ids = []; x.c.forEach(function (id) { for (var c = CATS_BY_ID[id]; c && c.p; c = CATS_BY_ID[c.p]) if (ids.indexOf(c.id) === -1) ids.push(c.id); }); return ids; };
    var yaprak = zincir(p);
    var aday = DATA.items.map(function (x) {
      var pr = price(x);
      if (!x.st || x.id === p.id || ADDED[x.id] || x.s === oz || pr == null || pr <= 0 || x.r <= -8) return null;
      if (!yap[x.s] && zincir(x).some(function (id) { return yaprak.indexOf(id) !== -1; })) return null;
      var ayniKok = kokKat(x).some(function (id) { return kok.indexOf(id) !== -1; });
      if (!yap[x.s] && !ayniKok) return null;
      var sc = (yap[x.s] || 0) + (ayniKok ? 2 : 0) + (x.own ? 1 : 0) + (best.indexOf(x.s) !== -1 ? 1 : 0) + (sez.indexOf(x.s) !== -1 ? 0.5 : 0);
      var kapat = pr >= gap;
      sc += kapat ? (pr <= gap + 250 ? 4 : pr <= gap * 2 ? 2 : -3) : 3 * pr / gap;
      return { x: x, sc: sc, kapat: kapat, pr: pr };
    }).filter(Boolean).sort(function (a, b) { return b.sc - a.sc; });
    var out = [], kul = {};
    for (var i = 0; i < aday.length && out.length < A.adet; i++) {
      var c = aday[i], yk = c.x.c.filter(function (id) { return !(KIDS[id] && KIDS[id].length); }).join(',');
      if (kul[yk]) continue;
      kul[yk] = 1;
      c.x.xsNote = c.kapat ? 'Bununla kargonuz ücretsiz' : 'Kargoya ' + tl(Math.ceil(gap - c.pr)) + ' kalır';
      out.push(c.x);
    }
    if (!out.length) return null;
    out.gap = gap; out.pct = Math.max(4, Math.min(100, Math.round(CART / lim * 100)));
    return out;
  }
  function ktSay(inc) { var n = 0; try { n = +sessionStorage.getItem('ua-kt') || 0; if (inc) sessionStorage.setItem('ua-kt', n + 1); } catch (e) {} return n; }
  function ktBaslik(list) {
    return '<div class="kt"><div class="kt-h">' + I.truck + '<span>Ücretsiz kargoya ' + tl(Math.ceil(list.gap)) + ' kaldı</span></div>' +
      '<div class="sbr"><i style="width:' + list.pct + '%"></i></div><small>Birini ekleyin, kargonuz ücretsiz olsun:</small></div>';
  }
  // Önce gerçek siparişlerde birlikte alınanlar (sync: p.x), yetmezse config.json > crossSell kuralları
  // Seçim (alışveriş psikolojisi araştırmalarına göre): en fazla 2 öneri (az ve ilgili seçenek karar vermeyi kolaylaştırır);
  // gerçek sipariş sayısı gösterilir ("N siparişte birlikte alındı": satın alma sayısı güven verir, görüntülenme sayısı vermez);
  // sepet ücretsiz kargo sınırının az altındaysa sınırı geçiren ürün öne alınır; eşit durumda sezonu gelen ürün önce gelir.
  function crossFor(p) {
    var chain = catChain(p), picked = [], bySlug = BY_SLUG, ok = function (x) { return x && x.st && x.id !== p.id && !ADDED[x.id] && picked.indexOf(x) === -1; };
    var tr = DATA.trend || {}, season = (tr.season && tr.season.length ? tr.season : tr.rising) || [], lim = shipLimit(), gap = lim && CART != null && CART < lim ? lim - CART : 0;
    var cand = [];
    (p.x || []).forEach(function (s, i) { var x = bySlug[s]; if (ok(x)) cand.push({ x: x, n: (p.xn || [])[i] || 0, i: i }); });
    // Sezonu gelen ürün en fazla bir sıra öne geçer (birlikte alınma sırası esas kalır)
    var key = function (c) { return c.i - (season.indexOf(c.x.s) !== -1 ? 1.5 : 0); };
    cand.sort(function (a, b) { return key(a) - key(b); });
    // Kargo: sınıra 300 TL'den az kaldıysa, aradaki farkı kapatan en ucuz öneri ilk sıraya
    if (gap > 0 && gap <= 300) {
      var closer = cand.filter(function (c) { var pr = price(c.x); return pr != null && pr >= gap; })
        .sort(function (a, b) { return price(a.x) - price(b.x); })[0];
      if (closer && price(closer.x) <= gap * 3) { cand.splice(cand.indexOf(closer), 1); cand.unshift(closer); closer.ship = true; }
    }
    cand.slice(0, 2).forEach(function (c) { c.x.xsNote = c.ship ? 'Bununla kargonuz ücretsiz' : c.n >= 3 ? c.n + ' siparişte birlikte alındı' : ''; picked.push(c.x); });
    picked.fromData = picked.length;
    (CFG.crossSell || []).forEach(function (r) {
      if (!(r.when || []).some(function (n) { return chain.indexOf(fold(n)) !== -1; })) return;
      (r.offer || []).forEach(function (o) {
        var cands = [];
        if (o.charAt(0) === '#') {
          var cf = fold(o.slice(1)), cat = DATA.cats.filter(function (c) { return c.f === cf; })[0];
          if (cat) cands = DATA.items.filter(function (x) { return catChain(x).indexOf(cat.f) !== -1; })
            .sort(function (a, b) { return (b.r || 0) - (a.r || 0); });
        } else if (bySlug[o]) cands = [bySlug[o]];
        for (var i = 0; i < cands.length; i++) {
          var x = cands[i];
          if (ok(x)) { x.xsNote = ''; picked.push(x); break; }
        }
      });
    });
    var out = picked.slice(0, 2);
    out.fromData = picked.fromData;
    return out;
  }
  function xsCount(inc) {
    var n = 0;
    try { n = +sessionStorage.getItem('ua-xs') || 0; if (inc) sessionStorage.setItem('ua-xs', n + 1); } catch (e) {}
    return n;
  }
  function hideCross() { var el = root && root.querySelector('.xsell'); if (el) el.classList.remove('on'); clearTimeout(xsTimer); }
  // Sepete eklendi onayı: öneri varsa kartta, yoksa normal bildirim
  function addedMsg(p, v, fromXs) {
    OWN_ADD_T = Date.now();
    hideSiteCross();
    ADDED[p.id] = 1;
    var msg = 'Sepete eklendi' + (v.name ? ': ' + v.name : '') + shipNote();
    var kt = isOpen && ktSay() < 4 ? kargoFor(p) : null;
    var list = kt || (!fromXs && isOpen && DATA && (CFG.crossSell || []).length && xsCount() < XS_MAX ? crossFor(p) : []);
    if (!list.length) { hideCross(); ptoast(msg, false, true); return; }
    if (kt) { ktSay(true); msg = 'Sepete eklendi' + (v.name ? ': ' + v.name : ''); } else xsCount(true);
    var pt = root.querySelector('.ptoast');
    if (pt) { pt.classList.remove('on'); clearTimeout(ptoast.t); }
    var el = root.querySelector('.xsell');
    el.innerHTML = '<div class="xs-ok">' + I.check + '<span>' + esc(msg) + '</span><a href="' + esc(cartHref()) + '">Sepete git</a>' +
      '<button type="button" data-act="xsx" aria-label="Kapat">' + I.x + '</button></div>' +
      (kt ? ktBaslik(kt) : '<div class="xs-h">' + (list.fromData ? 'Bunu alanlar bunları da aldı' : 'Yanına iyi gider') + '</div>') + '<div class="xs-l">' + list.map(function (x) {
        var href = esc(url(x.s));
        return '<div class="xs-i">' + thumb(x.img, 180) + '<div class="tx"><a data-kind="product" data-name="' + esc(x.n) + '" href="' + href + '">' + esc(x.n) + '</a>' +
          (price(x) != null ? '<b>' + (x.multi ? tl(price(x)) + '\'den' : tl(price(x))) + '</b>' : '') + (x.xsNote ? '<small class="xsn">' + esc(x.xsNote) + '</small>' : '') + '</div>' +
          '<button class="add" type="button" data-act="add" data-xs="1" data-v="' + esc(x.id) + '" aria-label="Sepete ekle">' + I.plus + '<span>Ekle</span></button></div>';
      }).join('') + '</div>';
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    track(kt ? 'kargo_tamamla_show' : 'cross_sell_show', p.n);
    list.forEach(function (x) { ev('xs', x.s); });
    var arm = function (ms) { clearTimeout(xsTimer); xsTimer = setTimeout(hideCross, ms); };
    arm(12000);
    el.onpointerenter = function () { clearTimeout(xsTimer); };
    el.onpointerleave = function () { arm(6000); };
  }
  function shipNote() {
    var lim = shipLimit();
    if (!lim || CART == null) return '';
    return CART >= lim ? ' · Kargonuz ücretsiz!' : ' · Ücretsiz kargoya ' + tl(Math.ceil(lim - CART)) + ' kaldı';
  }
  function updateShip() {
    if (!root) return;
    var cb = root.querySelector('.cbtn');
    if (cb) cb.setAttribute('href', cartHref());
    var cn = root.querySelector('.cn');
    if (cn) {
      var had = cn.textContent, txt = CART_N > 99 ? '99+' : CART_N > 0 ? String(CART_N) : '';
      cn.textContent = txt;
      cn.classList.toggle('on', !!txt);
      if (txt && had && had !== txt) { cn.classList.remove('on'); void cn.offsetWidth; cn.classList.add('on'); }
    }
    [].forEach.call(root.querySelectorAll('.pmship'), function (el) { el.innerHTML = shipText(true); });
    var bar = root.querySelector('.shipbar'), lim = shipLimit();
    if (!bar) return;
    var on = lim > 0 && CART != null && CART > 0;
    bar.classList.toggle('on', on);
    if ($wrap) $wrap.classList.toggle('sbon', on);
    if (!on) return;
    var pct = Math.min(100, Math.round(CART / lim * 100)), ok = CART >= lim;
    if (!bar.firstChild) bar.innerHTML = '<div class="sbt"><span class="sbi"></span><span class="sbx"></span></div><div class="sbr"><i></i></div>';
    bar.classList.toggle('ok', ok);
    bar.querySelector('.sbi').innerHTML = ok ? I.check : I.truck;
    bar.querySelector('.sbx').innerHTML = shipText(false) + (ok ? '' : '<small>Sepetiniz: ' + tl(CART) + '</small>');
    var fill = bar.querySelector('.sbr i');
    requestAnimationFrame(function () { fill.style.width = pct + '%'; });
  }
  function copyText(t) {
    var ok = function () { ptoast('"' + t + '" kopyalandı, ödeme adımında kullanabilirsiniz.'); };
    try { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).then(ok, fallback); } catch (e) {}
    fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = t; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
      ok();
    }
  }
  function renderIdle() {
    if (!$home) return;
    $panel.classList.toggle('sub', !!view);
    $pages.innerHTML = '<div class="h">Sayfalar</div><div class="list">' + pageRows() + '</div>';
    if (!SRC() || (!DATA && view && view.indexOf('p:') === 0)) { $home.innerHTML = '<div class="spin"></div>'; return; }
    if (view && view.indexOf('p:') === 0 && CATS_BY_ID[view.slice(2)]) { $home.innerHTML = homeWrap(renderCatProducts(CATS_BY_ID[view.slice(2)])); return; }
    if (view && CATS_BY_ID[view]) { $home.innerHTML = homeWrap(renderCat(CATS_BY_ID[view])); return; }
    view = null;
    var html = '';
    var rec = getRecent(), pop = popular();
    var seen = rec.map(fold);
    pop = pop.filter(function (t) { return seen.indexOf(fold(t)) === -1; });
    if (rec.length || pop.length) {
      html += '<div class="h">' + (rec.length ? 'Son ve sık aramalar<button type="button" data-act="delall">Geçmişi temizle</button>' : 'Sık arananlar') + '</div><div class="trend">' +
        rec.map(function (t) { return '<button class="tq rc" type="button" data-act="q" data-v="' + esc(t) + '">' + I.clock + esc(t) + '</button>'; }).join('') +
        pop.map(function (t) { return '<button class="tq" type="button" data-act="q" data-v="' + esc(t) + '">' + I.trend + esc(t) + '</button>'; }).join('') +
        '</div>';
    }
    // Mobil: tüm kategoriler en üstte açılır-kapanır kart (masaüstünde soldaki liste var)
    var tops = topCats();
    if (tops.length) {
      html += '<div class="catsec' + (catOpen ? ' open' : '') + '"><button class="cx" type="button" data-act="catx" aria-expanded="' + catOpen + '">' +
        '<span class="cxi">' + I.grid + '</span><span class="cxt"><b>Tüm kategoriler</b><small>' + tops.length + ' ana kategori · ' + itemCount() + ' ürün</small></span>' +
        '<span class="cxa">' + I.right + '</span></button>' +
        (catOpen ? '<div class="clist">' + tops.map(catRow).join('') + '</div>' : '') + '</div>';
    }
    html += promoHtml() + trustHtml() + hotHtml() + featuredHtml();
    $home.innerHTML = homeWrap(html);
    updateShip();
  }

  // Masaüstü: solda her zaman görünen kategori listesi (seçili olan ve üstleri açık), sağda içerik
  function homeWrap(main) {
    var cur = view ? CATS_BY_ID[view.indexOf('p:') === 0 ? view.slice(2) : view] : null, open = {};
    for (var c = cur; c; c = c.p && CATS_BY_ID[c.p]) open[c.id] = 1;
    var row = function (c, depth) {
      var kids = visKids(c.id).sort(function (a, b) { return b.k - a.k; });
      var isOpen = open[c.id] && kids.length;
      return '<button class="tr d' + depth + (cur && cur.id === c.id ? ' on' : '') + (isOpen ? ' op' : '') + '" type="button" data-act="catp" data-v="' + esc(c.id) + '">' +
        (depth ? '' : (kids.length ? I.right : '<i></i>')) + '<span>' + esc(catLabel(c)) + '</span><small>' + c.k + '</small></button>' +
        (isOpen ? kids.map(function (k) { return row(k, depth + 1); }).join('') : '');
    };
    return '<div class="hw"><aside class="cside"><div class="h">Kategoriler</div>' +
      '<button class="tr d0' + (!cur ? ' on' : '') + '" type="button" data-act="cat" data-v="">' + I.grid + '<span>Tümü</span><small>' + itemCount() + '</small></button>' +
      topCats().map(function (c) { return row(c, 0); }).join('') + '</aside><div class="hm">' + main + '</div></div>';
  }

  function renderCat(c) {
    var parent = c.p && CATS_BY_ID[c.p];
    return '<div class="ctitle">' + (parent ? '<em>' + esc(catLabel(parent)) + '</em>' : '') + '<span>' + esc(catLabel(c)) + '</span></div>' +
      '<button class="all-in" type="button" data-act="catp" data-v="' + esc(c.id) + '"><span>Tüm ' + esc(catLabel(c)) + ' (' + c.k + ')</span>' + I.arrow + '</button>' +
      '<div class="clist">' + visKids(c.id).sort(function (a, b) { return b.k - a.k; }).map(catRow).join('') + '</div>';
  }

  // Kategori ürünleri panelin içinde (ikas'a gitmeden): kapak görseli, alt kategoriler, filtre ve ürün kartları
  var CSHOWN = 12;
  function catIds(id) { return [id].concat((KIDS[id] || []).reduce(function (a, k) { return a.concat(catIds(k.id)); }, [])); }
  function renderCatProducts(c) {
    var parent = c.p && CATS_BY_ID[c.p], set = {};
    catIds(c.id).forEach(function (x) { set[x] = 1; });
    var items = DATA.items.filter(function (p) { return p.c.some(function (x) { return set[x]; }); });
    if (onlyStock) items = items.filter(function (p) { return p.st; });
    items = items.map(function (p, i) { return { p: p, h: [], i: i }; });
    items.sort(sortMode === 'rel'
      ? function (a, b) { return (b.p.st ? 1 : 0) - (a.p.st ? 1 : 0) || (b.p.r || 0) - (a.p.r || 0) || a.i - b.i; }
      : function (a, b) {
        var pa = price(a.p), pb = price(b.p);
        if (pa == null) return 1;
        if (pb == null) return -1;
        return sortMode === 'asc' ? pa - pb : pb - pa;
      });
    var html = '<div class="ctitle">' + (parent ? '<em>' + esc(catLabel(parent)) + '</em>' : '') + '<span>' + esc(catLabel(c)) + '</span><small>' + items.length + ' ürün</small></div>';
    var kids = visKids(c.id).sort(function (a, b) { return b.k - a.k; });
    if (kids.length) {
      html += '<div class="cats" style="padding-top:0">' + kids.map(function (k) {
        return '<button class="cc" type="button" data-act="catp" data-v="' + esc(k.id) + '">' + esc(k.n) + ' <small>' + k.k + '</small></button>';
      }).join('') + '</div>';
    }
    html += '<div class="ctools">' +
      '<button class="opt' + (onlyStock ? ' on' : '') + '" type="button" data-act="stock"><i></i>Stoktakiler</button>' +
      [['rel', 'Önerilen'], ['asc', 'En ucuz'], ['desc', 'En pahalı']].map(function (o) {
        return '<button class="opt' + (sortMode === o[0] ? ' on' : '') + '" type="button" data-act="sort" data-v="' + o[0] + '">' + o[1] + '</button>';
      }).join('') + '</div>';
    if (!items.length) return html + '<div class="empty"><b>Stokta ürün yok</b><p>Filtreyi kaldırıp tükenen ürünleri de görebilirsiniz.</p></div>';
    html += '<div class="grid">' + items.slice(0, CSHOWN).map(card).join('') + '</div>';
    schedulePrewarm(items[0].p);
    if (items.length > CSHOWN) html += '<button class="more" type="button" data-act="cmore">Daha fazla göster (' + (items.length - CSHOWN) + ')</button>';
    return html;
  }

  // ---- Sonuçlar ----
  function price(p) { return p.d != null ? p.d : p.p; }
  function vPrice(v) { return v.d != null ? v.d : v.p; }
  function vOk(v) { return v.st > 0 || !!v.oos; }

  function card(x, i) {
    var p = x.p, badges = CFG.badges || {};
    var off = p.d != null && p.p ? Math.round((1 - p.d / p.p) * 100) : 0;
    var tagBadges = (p.best ? '<span class="badge best">' + I.star + 'Çok satan</span>' : '') +
      (p.t || []).filter(function (t) { return badges[t]; })
      .map(function (t) { return '<span class="badge">' + esc(badges[t]) + '</span>'; }).join('');
    if (tagBadges) tagBadges = '<div class="badges">' + tagBadges + '</div>';
    var vnames = (p.v || []).map(function (v) { return v.name; }).filter(Boolean);
    var chip = vnames.length > 1 ? vnames.length + ' seçenek · ' + vnames[0] + ' – ' + vnames[vnames.length - 1] : vnames[0] || '';
    var pr = p.p == null ? '' :
      (p.d != null ? '<b class="dsc">' + tl(p.d) + '</b><s>' + tl(p.p) + '</s>' : '<b>' + tl(p.p) + '</b>') +
      (p.multi ? '<small>başlayan fiyatlarla</small>' : '');
    var href = esc(url(p.s));
    return '<div class="card"><a class="ph" data-kind="product" data-name="' + esc(p.n) + '" href="' + href + '">' +
      thumb(p.img, slowNet() ? 180 : 360, (off >= 1 ? '<span class="off">-%' + off + '</span>' : '') + (p.st ? '' : '<span class="oosb">Tükendi</span>'), i < 4) + '</a>' +
      '<div class="cb"><a class="pname" data-kind="product" data-name="' + esc(p.n) + '" title="' + esc(p.n) + '" href="' + href + '">' + highlight(p.n, p.nf, x.h) + '</a>' +
      (chip ? '<span class="vchip">' + esc(chip) + '</span>' : '') + tagBadges +
      '<div class="pr">' + pr + '</div>' +
      '<div class="acts"><a class="see" data-kind="product" data-name="' + esc(p.n) + '" href="' + href + '">İncele</a>' +
      (cartOn() ? '<button class="add" type="button" data-act="add" data-v="' + esc(p.id) + '"' + (p.st ? '' : ' disabled') + '>' + I.cart + '<span>' + (p.st ? 'Ekle' : 'Tükendi') + '</span></button>' : '') +
      '</div></div></div>';
  }

  function render() {
    if (!$q) return;
    var q = $q.value;
    var typing = q.trim().length > 0;
    $panel.classList.toggle('typing', typing);
    $clr.classList.toggle('on', q.length > 0);
    sel = -1;
    if (!typing) { $res.innerHTML = ''; $tools.classList.remove('on'); $cta.classList.remove('on'); return; }
    if (!DATA) { $res.innerHTML = '<div class="spin"></div>'; return; }

    var r = search(q), html = '', dym = '';
    // Yazım hatası: "Bunu mu demek istediniz?"; aranan kelimeyle hiç ürün çıkmadıysa düzeltilmiş aramanın sonuçları
    var dz = duzelt(fold(q).trim());
    if (dz) {
      var r2 = search(dz.q), bos = !r.items.length;
      if (bos && r2.items.length) r = r2;
      if (r2.items.length) {
        dym = '<div class="dym">Bunu mu demek istediniz: <button type="button" data-act="q" data-v="' + esc(dz.ad) + '">' + esc(dz.ad) + '</button>?' +
          (bos ? '<small>Aramanızda bu ürünleri bulduk.</small>' : '') + '</div>';
        if (render.dz !== dz.q) { render.dz = dz.q; track('did_you_mean', q.trim() + ' → ' + dz.ad); }
      }
    }
    var items = r.items;
    noteQuery(q, r.items.length);
    if (onlyStock) items = items.filter(function (x) { return x.p.st; });
    if (sortMode !== 'rel') {
      items = items.slice().sort(function (a, b) {
        var pa = price(a.p), pb = price(b.p);
        if (pa == null) return 1;
        if (pb == null) return -1;
        return sortMode === 'asc' ? pa - pb : pb - pa;
      });
    }

    $tools.innerHTML =
      '<button class="opt' + (onlyStock ? ' on' : '') + '" type="button" data-act="stock"><i></i>Stoktakiler</button>' +
      [['rel', 'Önerilen'], ['asc', 'En ucuz'], ['desc', 'En pahalı']].map(function (o) {
        return '<button class="opt' + (sortMode === o[0] ? ' on' : '') + '" type="button" data-act="sort" data-v="' + o[0] + '">' + o[1] + '</button>';
      }).join('');
    $tools.classList.toggle('on', r.items.length > 1);

    if (r.items.length) {
      $cta.classList.remove('on');
    } else $cta.classList.remove('on');

    html += dym + guideCards(r.tokens);
    var spl = plantFor(fold(q));
    if (spl) html += soilCard(spl, q);
    if (calcEnabled() && r.tokens.some(function (t) { return /^(hacim|litre|kac|hesap|olcu|metrekup)/.test(t); })) {
      html += '<button class="banner" type="button" data-act="gocalc"><span class="bi">' + I.calc + '</span><div class="tx"><b>Toprak hesaplayıcı</b>' +
        '<span>Ölçüleri gir, kaç litre gerektiğini öğren</span></div>' + I.arrow + '</button>';
    }
    if (tabOk('tasar') && TASAR_RE.test(' ' + fold(q) + ' ')) {
      var tm = tasarModul(fold(q));
      html += '<button class="banner" type="button" data-act="gotasar" data-v="' + esc(tm) + '"><span class="bi">' + I.yapi + '</span><div class="tx"><b>Kendin Tasarla</b>' +
        '<span>Sera, kümes, masa, kemer… Ölçünü seç, 3B gör, kesim listesi hazır gelsin</span></div>' + I.arrow + '</button>';
    }
    var pages = (CFG.pages || []).filter(function (pg) {
      var f = fold(pg.title);
      return r.tokens.every(function (t) { return words(f).some(function (w) { return w.indexOf(t) === 0; }); });
    });
    if (pages.length) {
      html += '<div class="list" style="padding-top:10px">' + pages.slice(0, 3).map(function (pg) {
        return '<a class="li" data-kind="page" data-name="' + esc(pg.title) + '" href="' + esc(pageHref(pg.url)) + '">' +
          '<span class="ico">' + I.doc + '</span><span class="n">' + esc(pg.title) + '</span>' + I.right + '</a>';
      }).join('') + '</div>';
    }

    if (!items.length && !r.cats.length && html === dym) {
      var pop = popular();
      var sugg = pop.filter(function (p) {
        return r.tokens.some(function (t) { return lev(fold(p).slice(0, t.length), t) <= 2; });
      }).slice(0, 4);
      if (!sugg.length) sugg = pop.slice(0, 4);
      var filtered = onlyStock && r.items.length;
      $res.innerHTML = '<div class="empty"><div class="ic">' + I.search + '</div><b>' +
        (filtered ? 'Stokta eşleşen ürün yok' : '“' + esc(q.trim()) + '” için sonuç yok') + '</b><p>' +
        (filtered ? 'Filtreyi kaldırıp tükenen ürünleri de görebilirsiniz.' :
          'Yazımı kontrol edin ya da daha genel bir kelime deneyin.' +
          (CFG.whatsapp ? ' Bulamadıysanız <a target="_blank" rel="noopener" href="' + esc(waHref('Merhaba, "' + q.trim() + '" arıyorum.')) + '">WhatsApp\'tan sorun</a>.' : '')) +
        '</p></div>' +
        (filtered ? '<div class="trend center"><button class="tq" type="button" data-act="stock">Tüm ürünleri göster</button></div>'
          : '<div class="trend center">' + (akOn() ? '<button class="tq" type="button" data-act="akq" data-v="' + esc(q.trim()) + '">' + I.bot + akName() + '\'e sorun</button>' : '') + sugg.map(function (t) { return '<button class="tq" type="button" data-act="q" data-v="' + esc(t) + '">' + I.trend + esc(t) + '</button>'; }).join('') + '</div>');
      if (!filtered) track('no_results', q);
      return;
    }

    if (r.cats.length) {
      html += '<div class="cats">' + r.cats.slice(0, 6).map(function (c) {
        return '<button class="cc" type="button" data-act="catp" data-v="' + esc(c.id) + '">' + esc(c.n) + ' <small>' + c.k + '</small></button>';
      }).join('') + '</div>';
    }
    if (items.length) {
      html += '<div class="h">Ürünler<small>' + items.length + ' sonuç</small></div><div class="grid">' +
        items.slice(0, shown).map(card).join('') + '</div>';
      if (items.length > shown) {
        html += '<button class="more" type="button" data-act="more">Daha fazla göster (' + (items.length - shown) + ')</button>';
      }
    }
    $res.innerHTML = html;
    if (items.length) schedulePrewarm(items[0].p);
  }

  function onKey(e) {
    if (e.key === 'Escape') { close(); return; }
    var els = [].slice.call($res.querySelectorAll('.card'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') sel = Math.min(sel + 1, els.length - 1);
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') sel = Math.max(sel - 1, -1);
    else if (e.key === 'Enter') {
      e.preventDefault();
      var q = $q.value.trim();
      if (!q) return;
      if (sel >= 0 && els[sel]) els[sel].querySelector('a.ph').click();
      else { addRecent(q); track('enter', q); $q.blur(); }
      return;
    } else return;
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && $q.selectionStart !== $q.value.length) { return; }
    e.preventDefault();
    els.forEach(function (el, i) { el.classList.toggle('sel', i === sel); });
    if (els[sel]) els[sel].scrollIntoView({ block: 'nearest' });
  }

  function track(kind, name) {
    if (BOT) return;
    try {
      (window.dataLayer = window.dataLayer || []).push({ event: 'urun_arama', search_action: kind, search_term: $q.value, search_target: name });
    } catch (e) {}
  }

  // ---------------- Hızlı sayfa geçişi ----------------
  // ikas sitesi Next.js ile çalışır; kendi linkleri sayfayı yenilemeden geçer. Panelden ve masaüstü menüden ürün /
  // kategori sayfalarına da aynı yönlendiriciyle geçilir (tam sayfa yeniden yüklenmez, çok daha hızlı).
  // Yönlendirici yoksa, hata verirse ya da 8 sn içinde bitmezse normal geçiş yapılır. Sepet, ödeme ve hesap
  // sayfalarına her zaman normal geçilir. Kapatmak: config.json > "spaNav": false
  var NO_SPA = /^\/(cart|sepet|checkout|odeme|account|hesap|login|giris|kayit|register|search|arama|pages)(\/|$)/i, PENDING_NAV = null;
  function nextRouter() {
    var n = window.next, r = n && n.router;
    return CFG.spaNav !== false && r && typeof r.push === 'function' && r.events && typeof r.events.on === 'function' ? r : null;
  }
  function sameOrigin(href) { try { var u = new URL(href, location.href); return u.origin === location.origin ? u : null; } catch (e) { return null; } }
  // Niyet anında (parmak değince / fare üstüne gelince) sayfanın kodunu önceden indir; geçiş ve sepete ekleme hızlanır
  function prefetchRoute(href) {
    var r = nextRouter(), u = r && typeof r.prefetch === 'function' && sameOrigin(href);
    if (!u || NO_SPA.test(u.pathname) || prefetchRoute[u.pathname]) return;
    prefetchRoute[u.pathname] = 1;
    try { var pr = r.prefetch(u.pathname + u.search); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
  }
  function spaTarget(e, a) {
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return null;
    var r = nextRouter(), u = r && sameOrigin(a.href);
    if (!u || NO_SPA.test(u.pathname) || (u.pathname === location.pathname && u.search === location.search)) return null;
    return { r: r, u: u };
  }
  function routerPush(t) {
    var r = t.r, u = t.u, done = false, to;
    var cleanup = function () { clearTimeout(to); try { r.events.off('routeChangeComplete', onOk); r.events.off('routeChangeError', onErr); } catch (x) {} };
    var hard = function () { if (done) return; done = true; cleanup(); location.assign(u.href); };
    var onOk = function () { if (done) return; done = true; cleanup(); };
    var onErr = function (err) { if (err && err.cancelled) return; hard(); };
    to = setTimeout(hard, 8000);
    try {
      r.events.on('routeChangeComplete', onOk);
      r.events.on('routeChangeError', onErr);
      var pr = r.push(u.pathname + u.search + u.hash);
      if (pr && pr.then) pr.then(function (res) { if (res !== false) onOk(); }, hard);
    } catch (x) { hard(); }
  }
  // Panelden geçiş: önce panelin açtığı geçmiş kaydı geri alınır (geri tuşu düzgün çalışsın), sonra yönlendirilir
  function spaFromPanel(e, a) {
    var t = spaTarget(e, a);
    if (!t) return false;
    e.preventDefault();
    var go = function () { routerPush(t); };
    if (isOpen && pushed) {
      pushed = false;
      PENDING_NAV = go;
      try { history.back(); } catch (x) {}
      setTimeout(function () { if (PENDING_NAV === go) { PENDING_NAV = null; close(true); go(); } }, 450);
    } else { close(true); go(); }
    return true;
  }
  // Panel açıkken basılan geri tuşu sadece paneli kapatsın: Next.js bunu sayfa geçişi sanıp sayfayı yeniden
  // çizmesin / en üste kaydırmasın (Next'in resmi beforePopState kancası; sitenin kendi kancası varsa korunur)
  function hookNextPop() {
    var r = window.next && window.next.router;
    if (!r || typeof r.beforePopState !== 'function' || r.__uaPop) return;
    r.__uaPop = true;
    var prev = r._bps;
    try {
      r.beforePopState(function (st) {
        if (isOpen || PENDING_NAV || (st && st.urunArama)) return false;
        return typeof prev === 'function' ? prev(st) : true;
      });
    } catch (e) {}
  }

  // ---------------- Ziyaretçi eğilimleri ----------------
  // Anonim olarak (IP/çerez/kimlik yok) neyin arandığı, tıklandığı, görüntülendiği ve sepete eklendiği sayılır.
  // Olaylar toplu halde, sayfadan çıkarken tek istekle gönderilir; aynı olay bir oturumda bir kez sayılır.
  // Günlük toplamlar Cloudflare'de tutulur, scripts/sync.mjs 2 saatte bir okuyup sıralama ve önerilere işler.
  // Kapatmak: config.json > "analytics": false ya da script etiketine data-collect="off"
  // Otomatik tarayıcılar (canlı sepet testleri, botlar: navigator.webdriver) eğilim verisine ve istatistiğe yazılmaz
  var BOT = (function () { try { return !!navigator.webdriver; } catch (e) { return false; } })();
  var EVQ = [], EV_SEEN = {}, EV_T = 0, EV_URL = ds.collect === 'off' || BOT ? '' : (ds.collect || BASE + 'e');
  // Sağlık kaydı (#ua-debug olmadan da): widget'ın sayfa açıldıktan kaç sn sonra çalıştığı (kova) ve kendi hatalarımız.
  // "Bazen hiç görünmüyor" şikâyetini veriyle ayırmak için: geç mi yükleniyor, hata mı veriyor. Kişisel veri yok.
  function uaErr(m) { try { ev('er', (SITE_DIR ? SITE_DIR.slice(0, -1) : 'hasturk') + ' ' + String(m).replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').slice(0, 54)); } catch (e) {} }
  function uaYuk() {
    var t = T_EXEC / 1000, k = t < 2 ? '0-2' : t < 4 ? '2-4' : t < 7 ? '4-7' : t < 12 ? '7-12' : '12+';
    ev('yt', (SITE_DIR ? SITE_DIR.slice(0, -1) : 'hasturk') + ' ' + k + ' sn' + (wideScreen() ? ' pc' : ' tel'));
  }
  try { EV_SEEN = JSON.parse(sessionStorage.getItem('ua-ev') || '{}') || {}; } catch (e) {}
  function ev(k, x) {
    if (!EV_URL || !x || CFG.analytics === false) return;
    x = String(x).slice(0, 80);
    var key = k + '|' + x, n = 0;
    if (EV_SEEN[key]) return;
    for (var z in EV_SEEN) if (++n > 400) return;
    EV_SEEN[key] = 1;
    try { sessionStorage.setItem('ua-ev', JSON.stringify(EV_SEEN)); } catch (e) {}
    EVQ.push([k, x]);
    clearTimeout(EV_T);
    // Sayfadan çıkaran tıklamalar (ürün/menü bağlantısı) hemen gönderilir; diğerleri birkaç saniye biriktirilir
    EV_T = setTimeout(evFlush, EVQ.length >= 15 || k === 'c' || k === 'm' ? 0 : 4000);
  }
  function evFlush() {
    clearTimeout(EV_T);
    if (!EVQ.length || !EV_URL) return;
    var body = JSON.stringify({ e: EVQ.splice(0, 40) });
    try { if (navigator.sendBeacon && navigator.sendBeacon(EV_URL, body)) return; } catch (e) {}
    try { fetch(EV_URL, { method: 'POST', body: body, keepalive: true, mode: 'no-cors', credentials: 'omit' }); } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) evFlush(); });
  window.addEventListener('pagehide', evFlush);
  // Aranan kelime: yazmayı 1,5 sn bırakınca (her harf ayrı sayılmasın); sonuçsuz aramalar ayrı tutulur
  function noteQuery(q, n) {
    clearTimeout(noteQuery.t);
    q = String(q).toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();
    if (q.length < 2) return;
    noteQuery.t = setTimeout(function () { ev(n ? 'q' : 'q0', q); }, 1500);
  }
  function cartAdded(vid, siteAdd) {
    if (WIN_OWN) return; // Ürün Bul / Bilge Bey'in kendi eklemesi (window.addToCart) ana sayfanın isteği olarak da görünür; çift sayılmasın
    if (DATA) { var p = BY_VAR[vid]; if (p) ev('a', p.s); } else ev('a', String(vid).toLowerCase());
    if (siteAdd) siteCross(vid);
  }
  // Müşteri ürünü sitenin kendi "Sepete ekle" butonuyla eklediğinde (panel kapalı): "Bunu alanlar bunları da aldı"
  // kartı. Öneriler gerçek siparişlerden (p.x), yoksa config.json > crossSell kurallarından; sadece stoktakiler.
  // Ürün Bul'dan eklemede bu kart çıkmaz (orada panel içi öneri var). Varsayılan KAPALI (mağaza isteği: ürün sayfasında
  // sepete ekleyince pencere çıkmasın; öneriler Bilge Bey ve Ürün Bul içinde). Açmak: config.json > "siteCross": true
  // (bir ziyarette bir kez, en fazla 2 ürün, 8 sn) ya da "her" (her eklemede).
  var OWN_ADD_T = 0, SXS_T = 0;
  function sxsSeen() { try { return sessionStorage.getItem('ua-sxs') === '1'; } catch (e) { return !!sxsSeen.v; } }
  function siteCross(vid) {
    // Sitenin kendi "Sepete ekle" butonu: kargo sınırına az kaldıysa kargo tamamlayıcı (oturumda en çok 4 kez), yoksa
    // config.json > siteCross açıksa "Bunu alanlar bunları da aldı"
    var ktAcik = !!ktAyar() && ktSay() < 4;
    if ((!CFG.siteCross && !ktAcik) || isOpen || ADDING || Date.now() - OWN_ADD_T < 10000 || !root) return;
    load('low').then(function () {
      var p = BY_VAR[vid];
      if (!p || isOpen || ADDING) return;
      ADDED[p.id] = 1;
      var kt = ktAcik ? kargoFor(p) : null;
      if (!kt && (!CFG.siteCross || (CFG.siteCross !== 'her' && sxsSeen()))) return;
      var list = kt || crossFor(p);
      if (!list.length) return;
      if (!kt && list.length > 2) { var fd = list.fromData; list = list.slice(0, 2); list.fromData = fd; }
      var el = root.querySelector('.sxs');
      if (!el) return;
      if (kt) ktSay(true); else try { sessionStorage.setItem('ua-sxs', '1'); } catch (e) { sxsSeen.v = 1; }
      el.innerHTML = '<div class="sxs-h">' + I.check + '<b>' + (kt ? 'Sepete eklendi' : list.fromData ? 'Bunu alanlar bunları da aldı' : 'Yanına iyi gider') + '</b>' +
        '<button type="button" data-act="sxsx" aria-label="Kapat">' + I.x + '</button></div>' + (kt ? ktBaslik(kt) : '') + list.map(function (x) {
          var multi = (x.v || []).filter(function (v) { return v.id; }).length > 1, href = esc(url(x.s));
          return '<div class="sxs-i">' + thumb(x.img, 120) + '<div class="tx"><a data-kind="product" data-name="' + esc(x.n) + '" href="' + href + '">' + esc(x.n) + '</a>' +
            (price(x) != null ? '<b>' + (x.multi ? tl(price(x)) + '\'den' : tl(price(x))) + '</b>' : '') + (x.xsNote ? '<small class="xsn">' + esc(x.xsNote) + '</small>' : '') + '</div>' +
            (multi ? '<a class="add" href="' + href + '">İncele</a>'
              : '<button class="add" type="button" data-act="add" data-xs="1" data-v="' + esc(x.id) + '" aria-label="Sepete ekle">' + I.plus + '<span>Ekle</span></button>') + '</div>';
        }).join('');
      el.classList.add('on');
      list.forEach(function (x) { ev('xs', x.s); });
      track(kt ? 'kargo_tamamla_site' : 'site_cross_show', p.n);
      var arm = function (ms) { clearTimeout(SXS_T); SXS_T = setTimeout(hideSiteCross, ms); };
      arm(kt ? 12000 : 8000);
      el.onpointerenter = function () { clearTimeout(SXS_T); };
      el.onpointerleave = function () { arm(6000); };
    }, function () {});
  }
  function hideSiteCross() { var el = root && root.querySelector('.sxs'); if (el) el.classList.remove('on'); clearTimeout(SXS_T); }
  // Ürün sayfası görüntüleme (ikas sayfa yenilemeden geçiş yapar; adres değişimi de izlenir)
  // Ürün verisi gerekmez: adres tek parçalıysa (ikas ürün adresi /urun-adi) gönderilir; kategori sayfaları menü
  // verisinden ayıklanır, ürün olmayan adresleri sync.mjs zaten yok sayar
  function evPage() {
    var path = location.pathname.replace(/\/+$/, ''), s = slugOf(location.href);
    if (!s || !/^[a-z0-9-]{2,140}$/.test(s) || path.split('/').length !== 2 || HIDE_PATHS.test(path) || /^(search|arama|pages|blog|account|hesap)$/.test(s)) return;
    if (DATA ? !BY_SLUG[s] : SRC() && SRC().cats.some(function (c) { return c.s === s; })) return;
    ev('v', s);
  }
  // "Sık arananlar": ziyaretçilerin son 30 günde en çok aradığı ve sonuç bulduğu kelimeler (sync.mjs > trend.q),
  // eksik kalırsa config.json > popular ile tamamlanır. config.json > "trendPopular": false sadece elle listeyi kullanır.
  function hasHit(f) {
    var toks = words(f).filter(function (w) { return w.length >= 2; });
    if (!toks.length) return false;
    for (var i = 0; i < DATA.items.length; i++) {
      var h = DATA.items[i].hay, ok = true;
      for (var j = 0; j < toks.length && ok; j++) if (h.indexOf(toks[j].length > 4 ? toks[j].slice(0, toks[j].length - 1) : toks[j]) === -1) ok = false;
      if (ok) return true;
    }
    return false;
  }
  function popular() {
    if (popular.c && popular.d === SRC()) return popular.c;
    var list = CFG.trendPopular === false ? [] : (((SRC() || {}).trend || {}).q || []), out = [], seen = {};
    list.concat(CFG.popular || []).forEach(function (t) {
      var f = fold(t);
      if (out.length >= 8 || seen[f]) return;
      seen[f] = 1;
      // Sadece bugün de sonuç veren kelimeler (ürün kaldırılmış olabilir); tam arama yerine hızlı kontrol:
      // kelimenin her parçası en az bir ürünün metninde geçiyor mu
      if (DATA && list.indexOf(t) !== -1 && !hasHit(f)) return;
      out.push(t);
    });
    popular.d = SRC();
    return (popular.c = out);
  }
  function evData() {
    evPage();
  }
  (function () {
    var last = location.pathname;
    var chk = function () { if (location.pathname !== last) { last = location.pathname; evPage(); dmActive(); try { ksKur(); } catch (e) {} } };
    ['pushState', 'replaceState'].forEach(function (m) {
      var o = history[m];
      if (typeof o !== 'function') return;
      history[m] = function () { var r = o.apply(this, arguments); setTimeout(chk, 0); return r; };
    });
    window.addEventListener('popstate', function () { setTimeout(chk, 0); });
  })();

  // ---------------- Kullanım rehberi ----------------
  // config.json > guides: [{ id, title, product (slug), url (rehber sayfası), keywords, note, groups: [{ cat, name, plants[], steps: [[zaman, şekil, doz]] }] }]
  function guides() { return CFG.guides || []; }
  function doseHtml(d) {
    // Ev ve bahçe kullanıcıları için küçük alan karşılığı:
    // 1 kg/dekar = 1 g/m² · 100 cc/dekar = 1 ml/10 m² · 1 L/dekar = 10 ml/10 m²
    var m = String(d).match(/^([\d.,]+)(?:\s*-\s*([\d.,]+))?\s*(kg|cc|L)\/dekar$/);
    if (!m) return esc(d);
    var k = m[3] === 'kg' ? 1 : m[3] === 'cc' ? 0.01 : 10, unit = m[3] === 'kg' ? ' g/m²' : ' ml / 10 m²';
    var f = function (x) { return (parseFloat(x.replace(',', '.')) * k).toLocaleString('tr-TR', { maximumFractionDigits: 1 }); };
    return esc(d) + '<small>≈ ' + f(m[1]) + (m[2] ? '-' + f(m[2]) : '') + unit + '</small>';
  }
  function stepsHtml(steps) {
    return '<div class="steps">' + steps.map(function (st) {
      return '<div class="sr"><b>' + esc(st[1]) + '</b><span>' + esc(st[0]) + '</span><em>' + doseHtml(st[2]) + '</em></div>';
    }).join('') + '</div>';
  }
  function guideGroup(gd, gr, open) {
    return '<details class="gg"' + (open ? ' open' : '') + '><summary><div><b>' + esc(gr.name) + '</b><small>' + esc(gr.plants.join(' · ')) + '</small></div>' + I.right + '</summary>' +
      (gr.steps && gr.steps.length ? stepsHtml(gr.steps) + (gr.note ? '<div class="gnote" style="margin:0 14px 12px">Not: ' + esc(gr.note) + '</div>' : '')
        : '<a class="glink" data-kind="guide" data-name="' + esc(gd.title) + '" href="' + esc(pageHref(gd.url)) + '">Dozları rehber sayfasında gör' + I.arrow + '</a>') +
      '</details>';
  }
  // Bitki adı eşleşmesi: kelimenin tamamı ya da (min harften uzunsa) başı
  function plantHit(gd, toks, min) {
    // Önce tam kelime ("elma" → Elma), bulunamazsa kelime başı ("elm" → Elma, "dom" → Domates)
    var find = function (exact) {
      var hit = null;
      (gd.groups || []).some(function (gr) {
        return gr.plants.some(function (pl) {
          var ws = words(fold(pl));
          var ok = toks.some(function (t) { return ws.some(function (w) { return exact ? w === t : t.length >= min && w.indexOf(t) === 0; }); });
          if (ok) hit = { gr: gr, pl: pl };
          return ok;
        });
      });
      return hit;
    };
    return find(true) || find(false);
  }
  function doseCard(gd, hit) {
    var has = hit && hit.gr.steps && hit.gr.steps.length;
    return '<div class="gcard"><div class="gc-h">' + I.book + '<div><b>' + (hit ? esc(hit.pl) + ' için ' : '') + esc(gd.title) + '</b><small>' +
      (hit ? esc(hit.gr.name) + ' · ' : '') + (has ? 'kullanım dozu' : 'doz bilgisi rehber sayfamızda') + '</small></div></div>' +
      (has ? stepsHtml(hit.gr.steps) + (hit.gr.note ? '<div class="gnote" style="margin:0 14px 12px">Not: ' + esc(hit.gr.note) + '</div>' : '') : '') +
      '<div class="gc-f"' + (has ? '' : ' style="padding-top:12px"') + '><a data-kind="guide" data-name="' + esc(gd.title) + '" href="' + esc(pageHref(gd.url)) + '">' + (has ? 'Tüm rehber' : 'Rehberi aç') + '</a>' +
      (gd.product ? '<a class="pri" data-kind="product" data-name="' + esc(gd.title) + '" href="' + esc(url(gd.product)) + '">Ürünü gör</a>' : '') + '</div></div>';
  }
  var GQ = '';
  // Rehber içi arama: "Hangi bitkide kullanacaksınız?" — tüm ürünlerin dozlarını birlikte göster
  // ---------------- Bitkiye göre toprak ----------------
  // config.json > soilMatch: bitki ve toprak profilleri (docs/bitki-toprak-eslestirme.xlsx). Yeni topraklar kendiliğinden
  // tanınır: (1) adında listedeki bir bitki geçiyorsa o bitkinin özel toprağı olur; (2) ikas'ta "pH:asidik",
  // "Drenaj:yüksek", "Su:orta", "Besin:zengin", "Yapı:havalı" (+ isteğe bağlı "Grup:salon", "Genel") etiketleri
  // varsa benzerlik önerilerine de girer.
  var SOIL = null;
  var TAGV = {
    ph: { asidik: 1, 'hafif asidik': 2, notr: 3, kirecli: 4, alkali: 4 },
    drenaj: { orta: 1, yuksek: 2, 'cok yuksek': 3 },
    su: { dusuk: 1, orta: 2, yuksek: 3 },
    besin: { dusuk: 1, orta: 2, zengin: 3, yuksek: 3 },
    yapi: { kumlu: 'k', havali: 'h', dengeli: 'd' }
  };
  function soilData() {
    if (SOIL) return SOIL;
    var sm = CFG.soilMatch || {}, bySlug = {}, soils = {}, groups = {};
    DATA.items.forEach(function (x) { bySlug[x.s] = x; });
    // Toprak: "pH drenaj su besin yapı|grup|bayraklar" (g=genel, o=sadece kendi bitkisi, v=tariften doğrulandı)
    var parse = function (str) {
      var a = String(str || '').split('|'), pr = a[0] || '';
      if (!/^[1-4][1-3][1-3][1-3][khd]$/.test(pr)) return null;
      return { ph: +pr[0], dr: +pr[1], su: +pr[2], bs: +pr[3], yp: pr[4], grp: fold(a[1] || ''), gen: /g/.test(a[2] || ''), only: /o/.test(a[2] || ''), v: /v/.test(a[2] || '') };
    };
    // Bitki: "pHmin pHmax drenaj su besin yapı"
    var parseP = function (pr) {
      pr = String(pr || '');
      if (!/^[1-4][1-4][1-3][1-3][1-3][khd]$/.test(pr)) return null;
      return { ph: +pr[0], ph2: +pr[1], dr: +pr[2], su: +pr[3], bs: +pr[4], yp: pr[5] };
    };
    Object.keys(sm.soils || {}).forEach(function (sl) { var pf = parse(sm.soils[sl]); if (pf && bySlug[sl]) soils[sl] = pf; });
    (sm.plants || []).forEach(function (pl) { groups[fold(pl[2] || '')] = 1; });
    // ikas etiketinden profil (yeni eklenen topraklar)
    DATA.items.forEach(function (x) {
      if (soils[x.s]) return;
      var v = {};
      (x.t || []).forEach(function (t) {
        var m = fold(t).match(/^(ph|drenaj|su|besin|yapi|grup)\s*[:=]\s*(.+)$/);
        if (m) v[m[1]] = m[2].trim(); else if (/^genel( amacli)?$/.test(fold(t))) v.gen = 1;
      });
      var ph = TAGV.ph[v.ph], dr = TAGV.drenaj[v.drenaj], su = TAGV.su[v.su], bs = TAGV.besin[v.besin], yp = TAGV.yapi[v.yapi];
      if (ph && dr && su && bs && yp) soils[x.s] = { ph: ph, dr: dr, su: su, bs: bs, yp: yp, grp: fold(v.grup || ''), gen: !!v.gen, only: false, v: true };
    });
    var plants = (sm.plants || []).map(function (pl) {
      var pf = parseP(pl[3]);
      if (!pf) return null;
      var names = [pl[0]].concat(String(pl[1] || '').split(',')).map(function (n) { return fold(n).trim(); }).filter(function (n) { return n.length >= 3; });
      return { n: pl[0], names: names, grp: fold(pl[2] || ''), pf: pf, special: pl[4] || '', strict: pl[5] === 's',
        // Kelimenin kendisi ya da kısa bir ekle (güller, limonun); "gülhatmi", "narenciye" eşleşmez
        res: names.map(function (n) { var e = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); if (n.length >= 6 && /[iu]$/.test(n)) e += '?'; return new RegExp('(^| )' + e + '[a-z]{0,' + (n.length <= 3 ? 3 : 4) + '}( |$)'); }) };
    }).filter(Boolean);
    // Adında bitki geçen toprak ürünleri (etiket gerekmeden): "HG Philodendron Toprağı" → Philodendron'un özel toprağı
    var soilCat = DATA.cats.filter(function (c) { return c.f === 'topraklar'; })[0];
    var soilItems = !soilCat ? [] : DATA.items.filter(function (x) {
      return !x.bn && /topra|torf|karisim/.test(x.nf) && catChain(x).indexOf(soilCat.f) !== -1;
    }).map(function (x) { return { x: x, nm: words(x.nf).join(' ') }; });
    var adEs = function (pl, nm) { for (var i = 0; i < pl.res.length; i++) if (pl.res[i].test(nm)) return pl.names[i]; return ''; };
    plants.forEach(function (pl) {
      pl.auto = soilItems.filter(function (o) {
        var a = adEs(pl, o.nm);
        return a && !plants.some(function (q) { var b = q !== pl && adEs(q, o.nm); return b && b.length > a.length && b.indexOf(a.replace(/[iu]$/, '')) !== -1; });
      }).map(function (o) { return o.x; }).sort(function (a, b) { return (b.st ? 1 : 0) - (a.st ? 1 : 0) || (b.r || 0) - (a.r || 0); });
    });
    SOIL = { soils: soils, plants: plants, bySlug: bySlug, w: sm.weights || [3, 2, 2, 1, 1, 12], add: sm.addons || {}, yakin: sm.yakin || {},
      min: sm.minFit != null ? +sm.minFit : 0.85, custom: karAcik() && sm.custom && bySlug[sm.custom] };
    return SOIL;
  }
  // Listede olmayan bitki: Bilge Bey'in (yapay zekâ) verdiği toprak profili (d.prof "23322h", d.grup). Karışım sekmesi ve
  // "Bu tarifle hazırlat" da bulabilsin diye bitki listesine eklenir.
  function aiPlant(d) {
    var S = soilData(), n = String(d.bitki || '').trim(), pr = String(d.prof || '');
    if (n.length < 3 || !/^[1-4][1-4][1-3][1-3][1-3][khd]$/.test(pr)) return null;
    var ex = S.plants.filter(function (x) { return x.n === n; })[0];
    if (ex) return ex;
    var nf = words(fold(n)).join(' ');
    if (nf.length < 3) return null;
    var pl = { n: n, names: [nf], grp: fold(d.grup || ''), pf: { ph: +pr[0], ph2: +pr[1], dr: +pr[2], su: +pr[3], bs: +pr[4], yp: pr[5] }, special: '', strict: false, auto: [],
      res: [new RegExp('(^| )' + nf.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-z]{0,4}( |$)')] };
    S.plants.push(pl);
    return pl;
  }
  // Başka bir ürün türü aranıyorsa (domates tohumu, limon gübresi) toprak kartı çıkmaz
  var NOT_SOIL = /^(tohum|gubre|ilac|pompa|saksi|besin|vitamin|mama|fidesi|fidan|hormon|kok|sprey)/;
  function plantFor(qn) {
    if (!DATA || !CFG.soilMatch || qn.replace(/\s/g, '').length < 3) return null;
    var S = soilData(), ws = words(qn.replace(/['’‘`´]/g, '')), q = ws.join(' '), best = null, bl = 0;
    S.plants.forEach(function (pl) {
      pl.res.forEach(function (re, i) { var n = pl.names[i]; if (re.test(q) && n.length > bl) { best = pl; bl = n.length; } });
    });
    if (!best && /topra|karisim|harc/.test(q)) best = plantFuzzy(ws, S.plants);
    var own = best ? words(best.names.join(' ')) : [];
    if (best && ws.some(function (w) { return NOT_SOIL.test(w) && own.indexOf(w) === -1; })) return null;
    return best;
  }
  // Yazım hatalı bitki adı ("bengovil" → begonvil): ilk harf aynı, 5+ harfli addan en çok 1 (7+ harfte 2) harf farkı
  var FUZ_SKIP = /^(topra|karis|harc|saksi|lazim|icin|hazir|kendi|olust|istiy)/;
  function mesafe(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; for (j = 1; j <= b.length; j++) d[i][j] = i ? 0 : j; }
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  function plantFuzzy(ws, plants) {
    var best = null, bd = 9;
    ws.forEach(function (w) {
      if (w.length < 5 || FUZ_SKIP.test(w)) return;
      plants.forEach(function (pl) {
        pl.names.forEach(function (n) {
          if (n.indexOf(' ') !== -1 || n.length < 5 || n.charAt(0) !== w.charAt(0)) return;
          var k = n.length >= 7 ? 2 : 1, m = Math.min(mesafe(w, n), mesafe(w.slice(0, n.length), n));
          if (m <= k && m < bd) { bd = m; best = pl; }
        });
      });
    });
    return best;
  }
  function soilScore(pl, pf) {
    var w = soilData().w, a = pl.pf;
    // Toprağın pH'ı bitkinin aralığı içindeyse fark yok
    var d = w[0] * Math.max(0, a.ph - pf.ph, pf.ph - a.ph2) + w[1] * Math.abs(a.dr - pf.dr) + w[2] * Math.abs(a.su - pf.su) + w[3] * Math.abs(a.bs - pf.bs) + w[4] * (a.yp === pf.yp ? 0 : 1);
    return Math.max(0, 1 - d / w[5]);
  }
  // Öneri: özel toprak (ayarlardaki, yoksa adından bulunan) → yoksa profili en yakın toprak + eksik özellik için katkı
  function soilFor(pl) {
    var S = soilData();
    var sp = pl.special && S.bySlug[pl.special];
    if (sp && sp.st) return { p: sp, exact: true, adds: [] };
    var au = (pl.auto || []).filter(function (x) { return x.st; })[0];
    if (au) return { p: au, exact: true, adds: [] };
    // Ortamı çok özel bitkiler (orkide, asit sevenler…): özel toprak yoksa benzerini önermeyiz
    if (pl.strict) return { none: true, strict: true };
    // Aynı aileden / aynı kullanımdan en yakın HG toprağı (config.json > soilMatch.yakin) yeterince uyuyorsa o önerilir
    var yk = yakinToprak(pl), yx = yk && S.bySlug[yk];
    if (yx && yx.st && soilScore(pl, S.soils[yk]) >= S.min) return { p: yx, exact: false, fit: Math.min(1, soilScore(pl, S.soils[yk])), adds: addonsFor(pl, S.soils[yk]) };
    var best = null, bs = -1;
    Object.keys(S.soils).forEach(function (sl) {
      var pf = S.soils[sl], x = S.bySlug[sl];
      // Sadece tarifi doğrulanmış (ya da ikas'ta etiketlenmiş) topraklar benzerlik önerisine girer
      if (!x || !x.st || pf.only || !pf.v || !(pf.gen || (pf.grp && pf.grp === pl.grp))) return;
      var sc = soilScore(pl, pf) + (pf.grp === pl.grp ? 0.002 : 0) + (pf.gen ? 0.001 : 0);
      if (sc > bs) { bs = sc; best = x; }
    });
    // Yeterince benzer hazır karışım yoksa (uyum < minFit) hiçbirini önermeyiz
    if (!best || bs < S.min) return { none: true };
    return { p: best, exact: false, fit: Math.min(1, bs), adds: addonsFor(pl, S.soils[best.s]) };
  }
  function yakinToprak(pl) {
    var S = soilData(), sl = S.yakin[pl.n], pf = sl && S.soils[sl];
    return pf && pf.v && !pf.only ? sl : '';
  }
  function addonsFor(pl, pf) {
    if (!pf) return [];
    var S = soilData(), a = pl.pf, out = [];
    var push = function (key, why) { var x = S.bySlug[S.add[key]]; if (x && x.st) out.push({ p: x, why: why }); };
    if (a.dr > pf.dr) push('drenaj', 'daha iyi süzülmesi için');
    if (a.ph2 < pf.ph) push('ph', 'pH\'ı düşürmek için');
    if (a.su > pf.su) push('su', 'nemi daha iyi tutması için');
    if (a.bs > pf.bs) push('besin', 'besin desteği için');
    return out.slice(0, 2);
  }
  function plantDesc(pf) {
    var PH = { 1: 'asidik', 2: 'hafif asidik', 3: 'nötr', 4: 'kireçli' };
    return [pf.ph2 && pf.ph2 !== pf.ph ? PH[pf.ph] + '–' + PH[pf.ph2] : PH[pf.ph], { 2: 'iyi süzen', 3: 'çok iyi süzen' }[pf.dr],
      { 1: 'çabuk kuruyan', 3: 'nemini koruyan' }[pf.su], { 1: 'besini az', 3: 'besince zengin' }[pf.bs],
      { k: 'kumlu', h: 'havalı' }[pf.yp]].filter(Boolean).join(', ');
  }
  // Kendi karışımı için ölçü oranlı tarif (ölçü = aynı kap): bitkinin toprak profili ve grubuna göre "Kendi Toprak
  // Karışımını Oluştur" ürünündeki bileşenlerle. Sunucudaki src/toprak.js ile birebir aynı (scripts/toprak-esit.mjs).
  // Tarif parçaları: [ölçü, bileşen anahtarı] (anahtar public/karisim.json > bilesen.k ile eşleşir)
  var KAR_AD = { sphagnum: 'sphagnum torf', asidik: 'asidik torf', cocopeat: 'cocopeat', pomza: 'pomza', 'ince-perlit': 'ince perlit', 'kalin-perlit': 'kalın perlit', vermikulit: 'vermikülit', solucan: 'solucan gübresi', leonardit: 'leonardit', orman: 'orman toprağı', bentonit: 'bentonit', biochar: 'tarım kömürü (biochar)', 'coco-fiber': 'coco fiber', 'coco-chips': 'coco chips', 'beyaz-pomza': 'beyaz pomza' };
  // Bileşen parçaları [ölçü, anahtar], toplam 10 ölçü (10 litrede 1 ölçü = 1 litre). Mantık: HG karışımları — torf +
  // cocopeat taban, perlit / pomza süzülme, solucan gübresi %10–20; çiçek-sebzeye leonardit, ağaçlara orman toprağı, su
  // bitkisine bentonit. Kaktüste %60–70 mineral, asit severde asidik torf, nötr-kireçli sevene torf yerine cocopeat.
  // Tarım kömürü (biochar) tariflere otomatik konmaz (pahalı; her bitkiye uygun değil): müşteri sohbette isterse eklenir
  // (bioParts), sihirbazda da kendisi ekleyebilir.
  // Yalnız doğal bileşenler (kimyasal gübre yok).
  function soilParts(pf, grp) {
    var g = String(grp || ''), asit = pf.ph2 <= 1 || (pf.ph <= 1 && pf.ph2 <= 2), kirec = pf.ph >= 3;
    var torf = asit ? 'asidik' : kirec ? 'cocopeat' : 'sphagnum', sol = pf.bs >= 3 ? 2 : pf.bs === 2 ? 1 : 0, x = [];
    var ek = function (n, k) { if (n <= 0) return; for (var i = 0; i < x.length; i++) if (x[i][1] === k) { x[i][0] += n; return; } x.push([n, k]); };
    if (/^ozel/.test(g)) { ek(6, 'sphagnum'); ek(4, 'ince-perlit'); return x; }
    if (/^su /.test(g)) { ek(4, 'sphagnum'); ek(3, 'bentonit'); ek(1, 'cocopeat'); ek(1, 'solucan'); ek(1, 'leonardit'); return x; }
    if (pf.yp === 'k') {
      // Kaktüs / sukulentte %70 mineral; kurak seven diğerlerinde %50–60; saksıda zeytin, badem, çam gibi ağaçlarda orman
      // toprağı + %40–50 mineral
      var agac = /^meyve/.test(g) || /^bahce/.test(g); sol = Math.min(sol, 1);
      var m = (agac ? 5 : /^sukulent/.test(g) && pf.dr >= 3 && pf.su <= 1 ? 7 : pf.dr >= 3 && pf.su <= 1 ? 6 : 5) - sol;
      ek(agac ? 3 : 0, 'orman'); ek(10 - (agac ? 3 : 0) - m - sol, torf); ek(Math.ceil(m / 2), 'pomza'); ek(Math.floor(m / 2), 'kalin-perlit'); ek(sol, 'solucan');
    } else if (pf.yp === 'h') {
      var nem = pf.su >= 3, kuru = pf.su <= 1, d = kuru ? 4 : 3, o = 10 - d - sol;
      // Kuru seven epifitlerde (orkide, guzmanya, hoya, peperomya, zamioculcas) ince cocopeat yerine iri coco husk
      // chips: havalandırır, hızlı drene eder, kökü ıslak tutmaz (kök çürümesini önler). Nemli/normal epifitlerde cocopeat.
      ek(Math.ceil(o / 2), torf); ek(Math.floor(o / 2), kuru ? 'coco-chips' : 'cocopeat');
      if (kuru) { ek(2, 'pomza'); ek(2, 'kalin-perlit'); } else { ek(d - 1, nem ? 'ince-perlit' : 'kalin-perlit'); ek(1, nem ? 'vermikulit' : 'pomza'); }
      ek(sol, 'solucan');
    } else if (asit) {
      ek(5, 'asidik'); ek(2, 'orman'); ek(2, pf.dr >= 3 ? 'kalin-perlit' : 'ince-perlit'); ek(1, 'solucan');
    } else if (pf.bs <= 1) {
      ek(4, torf); ek(2, 'cocopeat'); ek(2, 'vermikulit'); ek(2, 'ince-perlit');
    } else if ((/^meyve/.test(g) || /^bahce/.test(g)) && !(pf.bs >= 3 && pf.dr <= 2)) {
      ek(3, 'orman'); ek(4 - sol, torf); ek(2, 'pomza'); ek(1, 'kalin-perlit'); ek(sol, 'solucan');
    } else {
      var dd = pf.dr >= 3 ? 3 : 2, lb = pf.bs >= 3 ? 1 : 0, v = pf.su >= 3 ? 1 : 0, ob = 10 - dd - sol - lb;
      ek(ob - 2, torf); ek(2, 'cocopeat'); ek(dd - v, pf.dr >= 3 ? 'kalin-perlit' : 'ince-perlit'); ek(v, 'vermikulit'); ek(sol, 'solucan'); ek(lb, 'leonardit');
    }
    return x;
  }


  // HG formülleri sunucuda gizli (src/formul.js); tarif /tarif'ten gelir: bitkinin kendi toprağı → formül birebir, benzer
  // toprak → o formül + küçük ayar. Gelmezse (Tarım Dünyası, etçil bitki, bağlantı hatası) yukarıdaki kural tarifi kullanılır.
  // Hazır toprağı olan bitkide tarif yalnız müşteri karışımı kendisi yapmak istediğini söylerse gösterilir (KENDIM_RE).
  var TARIF = {}, TARIF_IST = {}, TARIF_K = {}, KAR_KEY = {}, KAR_LT = {};
  // Sunucudaki src/toprak.js > KENDIM ile aynı
  var KENDIM_RE = /kendim|kendi (toprak )?karisim|karisim(i|ini)? (yap|hazirla|olustur)|karistir|hazirla(yabilir|r mi|r misin|yin|sana|mak)|hazir (istemiyorum|almak istemiyorum|olmasin)|olusturur? (mu|musun|misin)|(den|dan) (yap|hazirla|olustur)/;
  function tarifKaynak(pl, r) {
    if (r.exact) return { s: r.p.s, t: 1 };
    // Kendi toprağı olmayan bitkide çıkış noktası: aynı aileden / aynı kullanımdan HG toprağı (stokta olmasa da formülü var)
    var yk = yakinToprak(pl);
    if (yk) return { s: yk };
    if (r.p) return { s: r.p.s };
    // Yeterince benzer hazır toprak yoksa da en yakın HG toprağının formülü çıkış noktasıdır (aynı gruptakiler önce)
    var S = soilData(), best = null, bs = -1;
    Object.keys(S.soils).forEach(function (sl) {
      var pf = S.soils[sl]; if (pf.only || !pf.v) return;
      var sc = soilScore(pl, pf) + (pf.grp === pl.grp ? 0.15 : 0);
      if (sc > bs) { bs = sc; best = sl; }
    });
    return best ? { s: best } : null;
  }
  // Tarım kömürü (biochar) yalnız müşteri isterse ("biochar da ekle"): en büyük taban bileşeninden 1 ölçü yerine konur.
  // Asit seven bitkiye konmaz (pH'ı yükseltir).
  var BIO = {}, BIO_RE = /biochar|bio ?char|biyo ?(c|ch|s)?ar|biyokomur|komur/, BIO_YOK = /istemiyorum|olmasin|eklemeyin|\bekleme\b|\bkoyma(yin)?\b|haric|(char|komur)(siz|suz)/;
  var bioAsit = function (pf) { return pf.ph2 <= 1 || (pf.ph <= 1 && pf.ph2 <= 2); };
  function bioParts(pl, parts) {
    if (!parts || !BIO[pl.n] || bioAsit(pl.pf) || parts.some(function (a) { return a[1] === 'biochar'; })) return parts;
    var x = parts.map(function (a) { return [a[0], a[1]]; }), t = null;
    x.forEach(function (a) { if (/^(sphagnum|asidik|cocopeat|orman)$/.test(a[1]) && (!t || a[0] > t[0])) t = a; });
    if (t && t[0] >= 2) t[0] -= 1;
    x.push([1, 'biochar']);
    return x;
  }
  function tarifSunucu(pl) { return !SITE_DIR && !/^ozel/.test(pl.grp); }
  function tarifText(parts, pf) {
    return parts.map(function (a) { return String(a[0]).replace('.', ',') + ' ölçü ' + KAR_AD[a[1]]; }).join(' + ') +
      (pf.bs <= 1 && !parts.some(function (a) { return a[1] === 'solucan' || a[1] === 'leonardit'; }) ? ' (gübre eklemeyin)' : '') +
      (pf.ph >= 3 ? '; nötr-kireçli toprağı sever, asidik torf kullanmayın' : '') + '.';
  }
  function tarifIste(pl, k, key) {
    if (TARIF[key] || TARIF_IST[key] || !k || !tarifSunucu(pl)) return;
    var sp = soilData().soils[k.s], pf = pl.pf;
    var qs = 's=' + encodeURIComponent(k.s) + (k.t ? '&t=1' : '&p=' + pf.ph + pf.ph2 + pf.dr + pf.su + pf.bs + pf.yp + '&g=' + encodeURIComponent(pl.grp) +
      (sp ? '&sp=' + sp.ph + sp.dr + sp.su + sp.bs + sp.yp : ''));
    TARIF_IST[key] = fetch(BASE + 'tarif?' + qs, { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { var hg = d && d.ok && d.parts && d.parts.length && /^hg/.test(d.kaynak); TARIF[key] = hg ? d.parts : soilParts(pl.pf, pl.grp); TARIF_K[key] = hg ? d.kaynak : 'kural'; }, function () { TARIF[key] = soilParts(pl.pf, pl.grp); })
      .then(function () { tarifYaz(key, pl); });
  }
  function tarifYaz(key, pl) {
    if (!root || !root.querySelectorAll) return;
    [].forEach.call(root.querySelectorAll('.so-tf[data-tk]'), function (el) {
      if (el.getAttribute('data-tk') !== key) return;
      var t = el.querySelector('.tf-t'), p = el.querySelector('.kbtn .kp');
      if (t) t.textContent = tarifText(bioParts(pl, TARIF[key]), pl.pf);
      var Lk = KAR_LT[pl.n] || 10, kpl = KAR ? mixPlan(bioParts(pl, TARIF[key]), Lk) : null;
      if (p && kpl) p.textContent = ' · ' + Lk + ' L ' + tl(kpl.tot);
    });
  }

  // ---- Kaç litre toprak lazım: saksı ölçüsünden hesap → hazır toprak paketi ya da o litrede karışım ----
  // Hacim (scripts/akbilge-saksi.mjs ve Bilge Bey'in saksı cevaplarıyla aynı): standart (yukarı genişleyen) saksı
  // 0,72 × π × (çap/2)² × yükseklik (yükseklik yazılmazsa çapın 0,95'i), düz saksı π × (çap/2)² × yükseklik,
  // kare/dikdörtgen saksı 0,7 × en × boy × yükseklik, bahçe yatağı / kasa en × boy × derinlik. Toprak hacmin %90'ı
  // (üstte sulama payı); sulayınca çöktüğü için %10 fazlası alınır.
  var LH_S = [['k', 'Standart saksı'], ['y', 'Düz saksı'], ['d', 'Kare / dikdörtgen'], ['b', 'Bahçe yatağı / kasa']], LH_PL = {};
  function lhDurum(it) {
    var sk = (it.d && it.d.saksi) || {};
    return it.lh || (it.lh = { sekil: 'k', cap: sk.cap || '', h: '', en: '', boy: '', adet: sk.adet || 1, ac: !!it.d.saksi });
  }
  function lhSayi(x) { var n = parseFloat(String(x == null ? '' : x).replace(',', '.')); return n > 0 && n < 100000 ? n : 0; }
  function lhHesap(s) {
    var a = Math.max(1, Math.min(999, Math.round(lhSayi(s.adet) || 1))), c = lhSayi(s.cap), h = lhSayi(s.h), en = lhSayi(s.en), boy = lhSayi(s.boy), V = 0;
    if (s.sekil === 'k' && c) V = 0.72 * Math.PI * c * c / 4 * (h || c * 0.95);
    else if (s.sekil === 'y' && c && h) V = Math.PI * c * c / 4 * h;
    else if (s.sekil === 'd' && en && boy && h) V = 0.7 * en * boy * h;
    else if (s.sekil === 'b' && en && boy && h) V = en * boy * h;
    if (!V) return null;
    var tek = V / 1000 * 0.9;
    return { adet: a, tek: tek, top: Math.max(1, Math.ceil(tek * a * 1.1)) };
  }
  // Hazır toprağın litre seçenekleriyle L litreyi en ucuza karşılayan paketler (yarım litre adımlarla)
  function lhPaket(p, L) {
    var vs = (p.v || []).filter(function (v) { return (v.st == null || v.st > 0) && /\d\s*(l|lt|litre)\b/i.test(v.name || ''); }).map(function (v) {
      return { v: v, u: Math.round(parseFloat(v.name.match(/(\d+(?:[.,]\d+)?)/)[1].replace(',', '.')) * 2), f: v.d != null && v.d < v.p ? v.d : v.p };
    }).filter(function (x) { return x.u > 0 && x.f > 0; });
    if (!vs.length || L > 4000) return null;
    var hedef = Math.ceil(L * 2), N = hedef + Math.max.apply(null, vs.map(function (x) { return x.u; })), cost = [0], from = [-1], i, j;
    for (i = 1; i <= N; i++) { cost[i] = Infinity; for (j = 0; j < vs.length; j++) if (i >= vs[j].u && cost[i - vs[j].u] + vs[j].f < cost[i]) { cost[i] = cost[i - vs[j].u] + vs[j].f; from[i] = j; } }
    var bu = -1; for (i = hedef; i <= N; i++) if (cost[i] < Infinity && (bu < 0 || cost[i] < cost[bu])) bu = i;
    if (bu < 0) return null;
    var say = {}; for (i = bu; i > 0; i -= vs[from[i]].u) say[from[i]] = (say[from[i]] || 0) + 1;
    var list = Object.keys(say).map(function (k) { return { v: vs[k].v, n: say[k], l: vs[k].u / 2 }; }).sort(function (a, b) { return b.l - a.l; });
    return { list: list, lt: bu / 2, tl: cost[bu] };
  }
  function lhOzet(idx) {
    var it = AK.log[idx], pl = LH_PL[idx];
    if (!it || !pl) return null;
    var r = soilFor(pl), hazir = r && r.p && r.p.st ? r.p : null;
    return { it: it, pl: pl, x: lhHesap(lhDurum(it)), hazir: hazir };
  }
  function lhSonuc(idx) {
    var o = lhOzet(idx); if (!o) return '';
    var x = o.x, s = o.it.lh;
    if (!x) return '<p class="lh-i">' + (s.sekil === 'k' ? 'Saksının üst çapını yazın; yüksekliğini bilmiyorsanız boş bırakın.' : 'Ölçüleri yazın, sonuç hemen çıksın.') + '</p>';
    var lt = function (n) { return nf(n < 10 ? Math.round(n * 10) / 10 : Math.round(n), 1); };
    var h = '<div class="lh-t"><b>≈ ' + x.top + ' L toprak</b><span>' + (x.adet > 1 ? x.adet + ' × ' : 'saksı başına ') + lt(x.tek) + ' L, sulayınca çöktüğü için %10 fazlası</span></div>';
    var hp = o.hazir ? lhPaket(o.hazir, x.top) : null;
    if (hp && cartOn()) h += '<div class="lh-o"><span><small>' + esc(o.hazir.n) + '</small><b>' + hp.list.map(function (z) { return (z.n > 1 ? z.n + ' × ' : '') + nf(z.l, 1) + ' L'; }).join(' + ') + '</b> · ' + tl(hp.tl) + '</span>' +
      '<button type="button" data-act="lhh" data-v="' + idx + '">' + I.cart + 'Sepete ekle</button></div>';
    var S = soilData(), oz = S.custom && S.custom.st && (karOn() || (!KAR && karAcik() && winOn()));
    if (oz) {
      var key = KAR_KEY[o.pl.n], parts = bioParts(o.pl, (key && TARIF[key]) || soilParts(o.pl.pf, o.pl.grp)), mp = KAR ? mixPlan(parts, x.top) : null;
      h += '<button type="button" class="kbtn" data-act="lhk" data-v="' + idx + '">' + I.cart + (hp ? 'ya da bu tarifle ' : 'Bu tarifle ') + x.top + ' L hazırlat' + (mp ? '<span class="kp"> · ' + tl(mp.tot) + '</span>' : '') + '</button>';
    }
    return h;
  }
  function lhHtml(it, idx) {
    var s = lhDurum(it);
    if (!s.ac) return '<button type="button" class="lhac" data-act="lhac" data-v="' + idx + '">' + I.calc + 'Kaç litre toprak lazım? Hesaplayın</button>';
    var f = function (k, t, ph) { return '<label><span>' + t + '</span><input data-k="lh" data-i="' + idx + '" data-f="' + k + '" inputmode="decimal" autocomplete="off" value="' + esc(String(s[k] || '')) + '"' + (ph ? ' placeholder="' + ph + '"' : '') + '></label>'; };
    var alan = s.sekil === 'k' ? f('cap', 'Üst çap, cm') + f('h', 'Yükseklik, cm', 'bilmiyorum') : s.sekil === 'y' ? f('cap', 'Çap, cm') + f('h', 'Yükseklik, cm') :
      f('en', 'En, cm') + f('boy', 'Boy, cm') + f('h', s.sekil === 'b' ? 'Derinlik, cm' : 'Yükseklik, cm');
    return '<div class="lh" data-i="' + idx + '"><div class="lh-h">' + I.calc + '<b>Kaç litre toprak lazım?</b></div>' +
      '<div class="lh-s">' + LH_S.map(function (z) { return '<button type="button" data-act="lhs" data-v="' + idx + ':' + z[0] + '" class="' + (s.sekil === z[0] ? 'on' : '') + '">' + z[1] + '</button>'; }).join('') + '</div>' +
      '<div class="lh-f">' + alan + f('adet', 'Adet') + '</div><div class="lh-r">' + lhSonuc(idx) + '</div></div>';
  }
  function lhCiz(idx) { var el = root.querySelector('.lh[data-i="' + idx + '"]'); if (el) el.outerHTML = lhHtml(AK.log[idx], idx); }
  function lhGir(inp) {
    var idx = +inp.getAttribute('data-i'), it = AK.log[idx]; if (!it) return;
    lhDurum(it)[inp.getAttribute('data-f')] = inp.value;
    var el = root.querySelector('.lh[data-i="' + idx + '"] .lh-r'); if (el) el.innerHTML = lhSonuc(idx);
    clearTimeout(lhGir.t); lhGir.t = setTimeout(akSave, 600);
  }
  function lhSepet(idx) {
    var o = lhOzet(idx), hp = o && o.x && o.hazir ? lhPaket(o.hazir, o.x.top) : null;
    if (!hp || lhSepet.busy) return;
    lhSepet.busy = true;
    var bt = root.querySelector('.lh[data-i="' + idx + '"] [data-act="lhh"]'); if (bt) { bt.disabled = true; bt.innerHTML = '<span class="bspin"></span>'; }
    track('litre_hazir', o.hazir.n + ' ' + hp.lt + ' L');
    var fn = window.UrunAramaSepet, ok = 0, frame = false;
    hp.list.reduce(function (pr, z) {
      return pr.then(function () {
        var a = typeof fn === 'function' ? Promise.resolve().then(function () { return fn(z.v.id, z.n, { productId: o.hazir.id, slug: o.hazir.s, name: o.hazir.n }); }) : addCore(o.hazir, z.v, z.n);
        return a.then(function (how) { ok++; if (how !== 'win') frame = true; ev('a', o.hazir.s); ev('ka', o.hazir.s); });
      });
    }, Promise.resolve()).then(function () { return true; }, function () { return false; }).then(function (tam) {
      lhSepet.busy = false; lhCiz(idx);
      if (frame) syncSiteCart();
      if (tam) ptoast(o.hazir.n + ': ' + hp.lt + ' L sepete eklendi', false, true);
      else ptoast((ok ? 'Paketlerin bir kısmı eklendi. ' : '') + 'Ürün sayfasından ekleyebilirsiniz.', true, false, url(o.hazir.s), 'Ürün sayfasına git');
    });
  }
  function karAc(kn) {
    var ko = function () { karOpen(kn); };
    if (KAR) ko(); else { var kl = karLoad(); if (kl) kl.then(function () { if (KAR) ko(); else ptoast('Karışım fiyatları yüklenemedi.', true, false, url('kendi-toprak-karisimini-olustur'), 'Ürün sayfasına git'); }); }
  }

  // ---- Kendi karışımını hazırlat: tarif + litre → bileşen bileşen fiyat, toplam, tek dokunuşla sepete ----
  // Veri: karisim.json (ürün sayfasındaki ikas seçenek seti; senkron 2 saatte bir yeniler). Sepete ikas'ın kendi işleviyle
  // (window.addToCart, options: bileşen kutusu + litre seçimi) eklenir; sepetteki fiyat hesaplananla aynı olmalı.
  var KAR = null, KAR_LOAD = null;
  function karLoad() {
    if (KAR || KAR_LOAD) return KAR_LOAD; // Tarım Dünyası'nda tarim/karisim.json (o mağazanın ürün sayfasından)
    KAR_LOAD = fetch(JSON_URL.replace(/products\.json(\?.*)?$/, 'karisim.json'), { credentials: 'omit', cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.bilesen && d.bilesen.length && d.varyant) KAR = d; return KAR; }, function () { return null; });
    return KAR_LOAD;
  }
  function karB(k) { if (!KAR) return null; for (var i = 0; i < KAR.bilesen.length; i++) if (KAR.bilesen[i].k === k) return KAR.bilesen[i]; return null; }
  // Hedef litreye en yakın satılan değer (0 = yok)
  function karSnap(b, l) { var best = null; b.d.forEach(function (x) { if (!best || Math.abs(x[0] - l) < Math.abs(best[0] - l)) best = x; }); return best; }
  function karFromParts(parts, L) {
    var S = parts.reduce(function (a, x) { return a + x[0]; }, 0);
    var rows = parts.map(function (x) { var b = karB(x[1]); if (!b) return null; var v = karSnap(b, x[0] / S * L); return { k: x[1], v: v, n: x[0] }; }).filter(Boolean);
    // Litre adımları (1–10, sonra 5'er) yüzünden toplam şaşarsa en büyük bileşen toplamı hedefe en yakın getirecek değere çekilir
    if (rows.length) {
      var big = rows.reduce(function (a, r) { return r.n > a.n ? r : a; }, rows[0]), diger = rows.reduce(function (a, r) { return a + (r === big ? 0 : r.v[0]); }, 0);
      karB(big.k).d.forEach(function (x) { if (Math.abs(diger + x[0] - L) < Math.abs(diger + big.v[0] - L)) big.v = x; });
    }
    return rows;
  }
  function karTot(rows) { return (KAR ? KAR.taban : 0) + rows.reduce(function (a, r) { return a + (r.v ? r.v[2] : 0); }, 0); }
  function karOn() { return !!(karAcik() && KAR && winOn() && cartOn()); }
  // "Kendi Toprak Karışımını Oluştur" (tarif, sihirbaz, "Bu tarifle hazırlat", ürün sayfası kartı): config.json > karisim:
  // false iken hiçbiri görünmez; Bilge Bey hazır toprak önerir (sunucuda src/toprak.js > KARISIM_ACIK)
  // İki sitede de açık (Tarım Dünyası'nda ürün ve fiyatlar tarim/karisim.json'dan gelir); kapatmak: config.json / config.tarim.json > karisim: false
  function karAcik() { return CFG.karisim !== false; }
  // Üstteki "Toprağını Hazırla" sekmesi ve ürün sayfasındaki Bilge Bey kartı: config.json > karisimSekme: false iken gizli.
  // Bilge Bey'in tarifi ve "Bu tarifle hazırlat" (karışım kutusu) çalışmaya devam eder.
  function sekmeAcik() { return CFG.karisimSekme !== false; }
  // ---- Karışım sekmesi: müşteri bileşenleri ve oranları kendisi seçer (ya da bitkinin tarifiyle başlar), istediği
  // litreyi yazar. Bir pakette bileşen başına en çok ~100 L satılabildiği için büyük miktar eşit paketlere bölünür
  // (adet = paket sayısı; hazırlama ücreti paket başına). En az paketle, her bileşen kendi en büyük seçeneğine sığacak şekilde.
  var MX = { parts: [], L: 10, ad: '', msg: '', busy: false, mode: 'bitki', adim: 1, duzen: false };
  function karMax(b) { return b.d[b.d.length - 1][0]; }
  function mixPlan(parts, L) {
    parts = parts.filter(function (x) { return x[0] > 0 && karB(x[1]); });
    var S = parts.reduce(function (a, x) { return a + x[0]; }, 0);
    if (!S || !(L > 0)) return null;
    var Q = Math.max(1, Math.ceil(L / 100));
    for (; Q < 2000; Q++) if (parts.every(function (x) { return x[0] / S * (L / Q) <= karMax(karB(x[1])) + 1e-9; })) break;
    var rows = karFromParts(parts, L / Q), lt = rows.reduce(function (a, r) { return a + (r.v ? r.v[0] : 0); }, 0), unit = karTot(rows);
    return { Q: Q, rows: rows, unitL: lt, unit: unit, lt: lt * Q, tot: unit * Q };
  }
  // "Kendi Toprak Karışımını Oluştur" ürün sayfasında, seçeneklerin üstüne Bilge Bey kartı: düğmeye basınca Toprağını
  // Hazırla sihirbazı açılır (1. adım bitki adı + litre, 2. adım hazır oranlar; isterse düzenler, sepete ekler). Kart sayfanın
  // kendi DOM'una eklenir (ikas teması: .options-main / fiyat kutusu); bulunamazsa hiçbir şey eklenmez.
  var KAR_SLUG = 'kendi-toprak-karisimini-olustur';
  function karKart() {
    if (OFFSITE) return;
    var var_ = document.getElementById('pmk'), ozel = (CFG.soilMatch && CFG.soilMatch.custom) || KAR_SLUG;
    // Hafif açılış verisinde (menu.json) soilMatch yok: ürün adresi bilinen karışım ürünüyse kart yine konur
    if (!karAcik() || !sekmeAcik() || !ozel || slugOf(location.href) !== ozel) { if (var_ && var_.parentNode) var_.parentNode.removeChild(var_); return; }
    // Site açılışta sayfayı bir kez yeniden kurar (React hydration) ve bu sırada araya giren kartın içini boşaltabilir:
    // sayfa tam yüklenmeden ekleme; eklenmiş kart bozulduysa (düğmesi yoksa) kaldırıp yeniden kur
    if (var_) { if (var_.querySelector('.pmk-u') && var_.querySelector('button')) return; if (var_.parentNode) var_.parentNode.removeChild(var_); }
    if (document.readyState !== 'complete') return;
    var yer = document.querySelector('.options-main'), fiyat = document.querySelector('.product-detail-page-detail-price-box');
    if (!yer && !fiyat) return;
    var c = CFG.colors || {}, pr = c.primary || '#0b5d73', prd = c.dark || '#07404f', ad = akName();
    var d = document.createElement('div');
    d.id = 'pmk'; karKart.n = (karKart.n || 0) + 1; d.setAttribute('data-n', karKart.n); // kaçıncı kez eklendi (tema kartı silerse artar)
    d.innerHTML = '<style>#pmk{box-sizing:border-box;margin:14px 0 18px;padding:14px;border:1.5px solid ' + pr + ';border-radius:14px;background:linear-gradient(135deg,#f3faf9,#fff);font:inherit;color:#1f2a2e}' +
      '#pmk *{box-sizing:border-box}#pmk .pmk-u{display:flex;gap:10px;align-items:center}#pmk img{width:46px;height:46px;flex:0 0 46px;border-radius:50%;background:#fff}' +
      '#pmk b{display:block;font-size:16px;line-height:1.3;color:' + prd + '}#pmk p{margin:3px 0 0;font-size:13px;line-height:1.4;color:#4a5a60}' +
      '#pmk button{height:44px;padding:0 16px;border:0;border-radius:10px;background:' + pr + ';color:#fff;font-weight:700;font-size:15px;cursor:pointer;white-space:nowrap;width:100%;margin-top:12px}#pmk button:hover{background:' + prd + '}' +
      '</style>' +
      '<div class="pmk-u"><img src="' + esc(akImg('fikir')) + '" alt="" width="52" height="52"><div><b>' + esc(ad) + ' toprağınızı hazırlasın</b>' +
      '<p>Bitkinizi ve istediğiniz litreyi yazın; karışım oranlarını ' + esc(ad) + ' hazırlasın, isterseniz düzenleyip sepete ekleyin.</p></div></div>' +
      '<button type="button">Toprak karışımı hazırla</button>';
    var git = function () {
      track('karisim_sayfa', '-');
      MX.mode = 'bitki'; MX.adim = 1; MX.msg = ''; MX.bilinmez = 0;
      open('', tabOk('mix') ? 'mix' : 'home');
      // Tam veri (soilMatch, bitkiler) inince sihirbazın 1. adımı (bitki adı + litre) açılır
      load().then(function () {
        setTab('mix');
        var odak = function () { var i = $mix && $mix.querySelector('input[data-k="mxb"]'); if (i && window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches) i.focus(); };
        if (KAR) odak(); else { var kl = karLoad(); if (kl) kl.then(odak); }
      });
    };
    d.querySelector('button').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); git(); });
    if (yer && yer.parentNode) yer.parentNode.insertBefore(d, yer);
    else fiyat.parentNode.insertBefore(d, fiyat.nextSibling);
  }
  // Bilge Bey / arama / rehber kartındaki "Bu tarifle hazırlat": karışım sekmesi o bitkinin tarifiyle açılır
  function karOpen(name) {
    var pl = soilData().plants.filter(function (x) { return x.n === name; })[0];
    if (!pl) return;
    var key = KAR_KEY[pl.n];
    if (key && !TARIF[key] && TARIF_IST[key]) { TARIF_IST[key].then(function () { karOpen(name); }); return; }
    mixSet(pl, (key && TARIF[key]) || soilParts(pl.pf, pl.grp), key && TARIF_K[key]);
    MX.L = KAR_LT[pl.n] || 10; MX.mode = 'bitki'; MX.adim = 2; MX.duzen = false;
    track('karisim_ac', pl.n);
    setTab('mix');
  }
  function mixSet(pl, parts, kaynak) {
    MX.parts = parts.map(function (a) { return [a[0], a[1]]; });
    MX.ad = pl ? pl.n : '';
    MX.kaynak = kaynak || 'kural'; MX.degisti = false;
    MX.msg = pl ? pl.n + ' için karışım hazır. İsterseniz oranları düzenleyin, sonra sepete ekleyin.' : '';
  }
  // Bitki adından tarif: kendi toprağı varsa onun formülü, yoksa en yakın formül (sunucudan); bulunamazsa kullanıcı seçer
  function mixPlant(v) {
    v = String(v || '').trim();
    if (v.length < 2) { MX.msg = 'Bitkinizin adını yazın.'; MX.bilinmez = 1; mixDraw(); return; }
    MX.ad = v; // tarif beklenirken yeniden çizilen formda yazılan ad kaybolmasın
    var pl = plantFor(fold(v + ' toprak'));
    // Listede yoksa Bilge Bey'e (yapay zekâ) sorulur; bitkiyi tanırsa toprak profiliyle tarif hazırlanır
    if (!pl && AK_URL) {
      MX.msg = 'Tarif hazırlanıyor…'; mixDraw();
      var tm = new Promise(function (r) { setTimeout(r, 30000); });
      Promise.race([tm, fetch(AK_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: akBody(v + ' için toprak karışımı hazırla') })
        .then(function (r) { return r.json(); })]).then(function (d) { return d && d.dinamik === 'toprak' && d.bitki ? plantFor(fold(d.bitki)) || aiPlant(d) : null; }, function () { return null; })
        .then(function (p) { mixPlantGo(p, v); });
      return;
    }
    mixPlantGo(pl, v);
  }
  function mixPlantGo(pl, v) {
    if (!pl) { MX.msg = '"' + v + '" bitkisini tanıyamadık. Adını farklı yazmayı deneyin ya da bileşenleri kendiniz seçin.'; MX.bilinmez = 1; mixDraw(); return; }
    MX.bilinmez = 0;
    var r = soilFor(pl), tk = tarifKaynak(pl, r), key = pl.n + '|' + (tk ? tk.s + (tk.t ? '!' : '') : '');
    KAR_KEY[pl.n] = key;
    tarifIste(pl, tk, key);
    var done = function () { mixSet(pl, bioParts(pl, TARIF[key] || soilParts(pl.pf, pl.grp)), TARIF_K[key]); MX.adim = 2; MX.duzen = false; track('karisim_bitki', pl.n); mixDraw(); };
    if (TARIF[key] || !TARIF_IST[key]) done(); else { MX.msg = 'Tarif hazırlanıyor…'; mixDraw(); TARIF_IST[key].then(done); }
  }
  function mixBuild() {
    if (KAR) { mixDraw(); return; }
    $mix.innerHTML = '<div class="mx"><div class="mx-h"><b>Kendi toprak karışımınızı hazırlayın</b><p>Bileşen fiyatları yükleniyor…</p></div></div>';
    var kl = karLoad();
    if (kl) kl.then(function () { if (KAR) mixDraw(); else $mix.innerHTML = '<div class="mx"><div class="mx-h"><b>Kendi toprak karışımınızı hazırlayın</b><p>Fiyatlar yüklenemedi. <a href="' + esc(url(CFG.soilMatch.custom)) + '">Ürün sayfasından hazırlayabilirsiniz.</a></p></div></div>'; });
  }
  // Bileşen renkleri (karışım şeridi ve satırdaki nokta): toprak tonları, taşlar, beyaz perlit
  var MX_RENK = { sphagnum: '#8a5a33', asidik: '#5e3b20', cocopeat: '#c08b55', orman: '#4d6b2f', 'ince-perlit': '#f1eee6', 'kalin-perlit': '#d9d4c7', pomza: '#b44a30', vermikulit: '#d4aa2c', biochar: '#1d1d1b', bentonit: '#9aa5ab', solucan: '#2f2a25', leonardit: '#55493d', 'coco-fiber': '#a9743f', 'coco-chips': '#7a4a28', 'beyaz-pomza': '#e6e3dd' };
  // İki adım: 1) bitki adı + litre (ya da "bileşenleri kendim seçeceğim") → 2) karışım hazır: oranlar ve fiyat, isterse
  // "Oranları düzenle" ile artır / azalt, bileşen ekle; sepete ekle.
  function mixDraw() {
    if (!KAR || !$mix) return;
    var plan = mixPlan(MX.parts, MX.L), serbest = MX.mode === 'serbest', A = MX.adim || 1, var_ = !!plan;
    if (A > 1 && !var_ && !serbest) A = MX.adim = 1;
    if (A > 2) A = MX.adim = 2;
    var yol = [['Bitki ve litre', 1], ['Karışım ve sepet', 2]].map(function (x) {
      var n = x[1], ok = n === 1 || var_ || serbest;
      return '<button type="button" class="' + (n === A ? 'on' : n < A ? 'ok' : '') + '" data-act="mxn" data-v="' + n + '"' + (ok ? '' : ' disabled') + '><i>' + (n < A ? I.check : n) + '</i><span>' + x[0] + '</span></button>';
    }).join('');
    var body = '';
    if (A === 1) {
      // Bitki adı ve litre aynı adımda; "Karışımı göster" ile oranlar hazır gelir
      body = '<form class="mxk mx-f1" autocomplete="off"><div class="mxs"><b>Ne yetiştiriyorsunuz?</b></div>' +
        '<div class="mx-f"><input type="search" data-k="mxb" enterkeyhint="go" placeholder="Bitkinizin adını yazın" value="' + esc(MX.ad) + '"></div>' +
        (MX.msg ? '<p class="mx-m' + (MX.bilinmez ? ' mx-w' : '') + '">' + esc(MX.msg) + '</p>' : '') +
        '<div class="mxs"><b>Kaç litre hazırlayalım?</b></div><div class="mx-l">' + [10, 20, 50, 100, 250, 500, 1000].map(function (L) { return '<button type="button" class="vo' + (L === MX.L ? ' on' : '') + '" data-act="karL" data-v="' + L + '">' + L + ' L</button>'; }).join('') + '</div>' +
        '<div class="mxlq"><button type="button" data-act="mxl" data-v="-10" aria-label="10 litre azalt">' + I.minus + '</button><label><input data-k="mxL" inputmode="decimal" aria-label="Litre" value="' + MX.L + '"> litre</label><button type="button" data-act="mxl" data-v="10" aria-label="10 litre artır">' + I.plus + '</button></div>' +
        '<p class="hint">Bir pakete bileşen başına en çok 100 litre girdiğinden büyük miktarlar eşit paketlere bölünür.</p>' +
        '<button type="submit" class="mx-go">Karışımı göster' + I.arrow + '</button>' +
        '<button type="button" class="mxe" data-act="mxm" data-v="serbest">' + I.calc + 'Bitki yok, bileşenleri kendim seçeceğim</button></form>';
    } else {
      var lt = String(+MX.L.toFixed(1)).replace('.', ',') + ' L';
      body = '<section class="mxk"><div class="mxs"><b>' + (MX.ad ? esc(MX.ad) + ' karışımı · ' + lt : 'Bileşenleri seçin · ' + lt) + '</b>' +
        '<button type="button" class="mx0" data-act="mxn" data-v="1">Değiştir</button></div>' +
        (MX.msg && MX.ad && !MX.duzen ? '<p class="mx-m">' + esc(MX.msg) + '</p>' : '') +
        (MX.duzen ? '<p class="mxip">Her bileşenin miktarını <b>−</b> ve <b>+</b> ile değiştirin. Ölçü = aynı kap (ör. bir kova); oranı belirler, toplam litre değişmez.</p>' : '') +
        '<div class="mx-r">' + mixRows(plan, !!MX.duzen) + '</div>' +
        (MX.duzen ? (var_ ? '<button type="button" class="mxe" data-act="mxd" data-v="0">' + I.check + 'Düzenlemeyi bitir</button>' : '') + (MX.parts.length ? '<button type="button" class="mxe" data-act="mx0">Temizle</button>' : '')
          : '<button type="button" class="mxe" data-act="mxd" data-v="1">' + I.calc + 'Oranları düzenle</button>') + '</section>';
    }
    $mix.innerHTML = '<div class="mx kar"><div class="mxh"><span class="mxi">' + I.sprout + '</span><div><b>Toprağınızı hazırlayalım</b><span>Bitkinizi ve litreyi yazın; karışım oranları hazır gelsin, isterseniz düzenleyip sepete ekleyin.</span></div></div>' +
      '<div class="mxw">' + yol + '</div>' + body +
      (A > 1 ? '<div class="mx-s">' + mixSum(plan) + '</div>' : '') + '</div>';
  }
  // Bileşenler (renk, oran, bu litredeki miktar ve fiyat) + oran şeridi; duzen: artır / azalt ve bileşen ekleme. Litre
  // yazılırken yalnız bu kısım ve alt çubuk yenilenir (kutu odakta kalır)
  function mixRows(plan, duzen) {
    var S = MX.parts.reduce(function (a, x) { return a + x[0]; }, 0), pn = {};
    MX.parts.forEach(function (x) { pn[x[1]] = x[0]; });
    var lit = {}; if (plan) plan.rows.forEach(function (r) { lit[r.k] = r; });
    var bes = KAR.bilesen.filter(function (b) { return b.k && KAR_AD[b.k]; });
    var secili = bes.filter(function (b) { return pn[b.k]; }).sort(function (a, b) { return pn[b.k] - pn[a.k]; }), diger = bes.filter(function (b) { return !pn[b.k]; });
    return (duzen ? '' : mixOzet(plan)) + (secili.length ? '<div class="mxbr" aria-hidden="true">' + secili.map(function (b) { return '<span style="width:' + (pn[b.k] / S * 100).toFixed(1) + '%;background:' + (MX_RENK[b.k] || '#999') + '" title="' + esc(b.ad) + '"></span>'; }).join('') + '</div>' : '<p class="mx-m">Henüz bileşen yok. Aşağıdan ekleyin.</p>') +
      secili.map(function (b) {
        var n = pn[b.k], r = lit[b.k];
        return '<div class="kr"><span class="dot" style="background:' + (MX_RENK[b.k] || '#999') + '"></span><span class="kn">' + esc(b.ad) + '<small>%' + Math.round(n / S * 100) + (r && plan && !duzen ? ' · ' + String(+(r.v[0] * plan.Q).toFixed(1)).replace('.', ',') + ' L' : '') + '</small></span>' +
          (duzen ? '<span class="kq mxq"><button type="button" data-act="mxp" data-v="' + esc(b.k) + ':-1" aria-label="Azalt">' + I.minus + '</button><b>' + String(n).replace('.', ',') + ' ölçü</b>' +
            '<button type="button" data-act="mxp" data-v="' + esc(b.k) + ':1" aria-label="Artır">' + I.plus + '</button></span>' : '<span class="kq"><b>' + String(n).replace('.', ',') + ' ölçü</b></span><span class="kp">' + (r && plan ? tl(r.v[2] * plan.Q) : '') + '</span>') + '</div>';
      }).join('') +
      (duzen && diger.length ? '<div class="mxa"><div class="mxa-t">' + (secili.length ? 'Başka bileşen ekleyin' : 'Bileşenler') + '</div><div class="mx-c">' + diger.map(function (b) { return '<button type="button" data-act="mxp" data-v="' + esc(b.k) + ':1"><span class="dot" style="background:' + (MX_RENK[b.k] || '#999') + '"></span>+ ' + esc(KAR_AD[b.k]) + '</button>'; }).join('') + '</div></div>' : '');
  }
  // Sonuç özeti: tarifin kaynağı, toplam, litre fiyatı, yaklaşık ağırlık (kargo / taşıma için) ve ücretsiz kargo durumu
  // (sepetteki ürünlerle birlikte). Ağırlık nemli, gevşek hacim için yaklaşık kg/L.
  var MX_KG = { sphagnum: 0.3, asidik: 0.3, cocopeat: 0.25, orman: 0.6, 'ince-perlit': 0.1, 'kalin-perlit': 0.09, pomza: 0.65, vermikulit: 0.12, bentonit: 0.9, solucan: 0.6, leonardit: 0.7, biochar: 0.25, 'coco-fiber': 0.12, 'coco-chips': 0.15, 'beyaz-pomza': 0.65 };
  function mixOzet(plan) {
    if (!plan) return '';
    var kg = plan.rows.reduce(function (a, r) { return a + r.v[0] * (MX_KG[r.k] || 0.4); }, 0) * plan.Q;
    var rozet = MX.degisti ? 'Kendi oranlarınız' : MX.kaynak === 'hg' ? 'HasTürk tarifi' : MX.kaynak === 'hg-uyarla' ? 'HasTürk tarifinden uyarlandı' : MX.ad ? 'Önerilen tarif' : 'Kendi oranlarınız';
    var lim = shipLimit(), kalan = lim ? lim - (CART || 0) - plan.tot : 0;
    return '<div class="mxo"><div class="mxo-h"><b>' + esc(MX.ad || 'Kendi karışımınız') + '</b><span class="mxt">' + rozet + '</span></div>' +
      '<div class="mxo-p">' + tl(plan.tot) + '</div>' +
      '<div class="mxo-d">' + String(+plan.lt.toFixed(1)).replace('.', ',') + ' L · litresi ' + tl(Math.round(plan.tot / plan.lt * 100) / 100) + ' · yaklaşık ' + (kg < 10 ? String(+kg.toFixed(1)).replace('.', ',') : Math.round(kg)) + ' kg' + (plan.Q > 1 ? ' · ' + plan.Q + ' paket' : '') + '</div>' +
      (lim ? '<div class="mxo-k' + (kalan <= 0 ? ' ok' : '') + '">' + I.truck + (kalan <= 0 ? 'Kargo ücretsiz' : 'Ücretsiz kargoya ' + tl(Math.ceil(kalan)) + ' kaldı') + '</div>' : '') + '</div>';
  }
  function mixSum(plan) {
    if (!plan) return '<div class="sh-f"><div class="btot"><small>Toplam</small><b>—</b></div><button class="sh-go" type="button" disabled>Önce bileşen ekleyin</button></div>';
    return '<div class="pk">' + (plan.Q > 1 ? plan.Q + ' paket × ' + String(+plan.unitL.toFixed(1)).replace('.', ',') + ' L · ' : '') + 'hazırlama ' + (plan.Q > 1 ? plan.Q + ' × ' : '') + tl(KAR.taban) + ' dahil</div>' +
      '<div class="sh-f"><div class="btot"><small>Toplam · ' + String(+plan.lt.toFixed(1)).replace('.', ',') + ' L</small><b>' + tl(plan.tot) + '</b></div>' +
      '<button class="sh-go" type="button" data-act="kargo"' + (MX.busy || !karOn() ? ' disabled' : '') + '>' + (MX.busy ? '<span class="bspin"></span><span>Ekleniyor…</span>' : I.cart + 'Karışımı sepete ekle') + '</button></div>' +
      (karOn() ? '' : '<p class="bhint"><a href="' + esc(url(CFG.soilMatch.custom)) + '">Ürün sayfasından</a> bu oranlarla hazırlayabilirsiniz.</p>');
  }
  function mixLitre(v) {
    var L = Math.min(20000, Math.max(0, parseFloat(String(v).replace(',', '.')) || 0));
    MX.L = L;
    [].forEach.call($mix.querySelectorAll('[data-act="karL"]'), function (b) { b.classList.toggle('on', +b.getAttribute('data-v') === L); });
    var plan = mixPlan(MX.parts, MX.L), box = $mix.querySelector('.mx-s'), rw = $mix.querySelector('.mx-r');
    if (rw) rw.innerHTML = mixRows(plan, !!MX.duzen);
    var li = $mix.querySelector('input[data-k="mxL"]'); if (li && root.activeElement !== li) li.value = String(L).replace('.', ',');
    if (box) box.innerHTML = mixSum(plan);
  }
  function mixAct(act, v) {
    if (MX.busy) return;
    if (act === 'karL') { mixLitre(+v); return; }
    else if (act === 'mxb') { mixPlant(v); return; }
    else if (act === 'mx0') { MX.parts = []; MX.ad = ''; MX.msg = ''; MX.kaynak = ''; MX.degisti = false; MX.duzen = true; }
    else if (act === 'mxm') { MX.mode = v === 'serbest' ? 'serbest' : 'bitki'; if (MX.mode === 'serbest') { MX.adim = 2; MX.duzen = true; MX.ad = ''; MX.msg = ''; MX.parts = []; MX.kaynak = ''; MX.degisti = false; } track('karisim_mod', MX.mode); }
    else if (act === 'mxd') { MX.duzen = v === '1'; if (MX.duzen) track('karisim_oran', MX.ad || ''); }
    else if (act === 'mxn') { MX.adim = Math.max(1, Math.min(2, +v || 1)); if (MX.adim === 1) MX.mode = 'bitki'; mixDraw(); if ($body) $body.scrollTop = 0; return; }
    else if (act === 'mxl') { mixLitre(Math.max(1, Math.round((MX.L + +v) / 10) * 10 || 10)); return; }
    else if (act === 'mxp') {
      var m = String(v).split(':'), k = m[0], d = +m[1] * 0.5, x = MX.parts.filter(function (p) { return p[1] === k; })[0];
      MX.degisti = true;
      if (!x) { if (d > 0) MX.parts.push([1, k]); }
      else { x[0] = Math.max(0, Math.min(20, x[0] + d)); if (!x[0]) MX.parts = MX.parts.filter(function (p) { return p !== x; }); }
    }
    mixDraw();
  }
  function mixNot(plan) {
    var S = plan.rows.reduce(function (a, r) { return a + r.v[0]; }, 0) || 1;
    // Notta yalnız bitki ve oranlar (tarifin kaynağı yazılmaz; not alanı kısa)
    return (MX.ad ? MX.ad + ' toprağı' : 'Kendi karışımı') + ' · ' + plan.rows.map(function (r) { return '%' + Math.round(r.v[0] / S * 100) + ' ' + (KAR_AD[r.k] || r.k); }).join(', ') +
      (plan.Q > 1 ? ' · ' + plan.Q + ' paket × ' + String(+plan.unitL.toFixed(1)).replace('.', ',') + ' L' : '');
  }
  function karGo() {
    var plan = mixPlan(MX.parts, MX.L);
    if (!plan || MX.busy || !karOn()) return;
    var opts = [], unit = plan.unit, tot = plan.tot, Q = plan.Q;
    plan.rows.forEach(function (r) { var b = karB(r.k); opts.push({ productOptionId: b.cb, productOptionsSetId: KAR.set, values: ['true'] }, { productOptionId: b.ch, productOptionsSetId: KAR.set, values: [r.v[1]] }); });
    // Üründe metin (not) seçeneği varsa karışımın adı ve tarifi yazılır: sipariş gelince hangi bitki için, hangi oranlarla
    // hazırlanacağı görünür (karisim.json > not; ikas'ta seçenek setine "Metin" türünde seçenek eklenince senkron bulur)
    if (KAR.not && KAR.not.id) opts.push({ productOptionId: KAR.not.id, productOptionsSetId: KAR.set, values: [mixNot(plan).slice(0, KAR.not.max || 250)] });
    MX.busy = true; mixDraw();
    track('karisim_ekle', (MX.ad || 'serbest') + ' ' + plan.lt + ' L ' + Math.round(tot) + ' TL');
    var bitir = function (ok) {
      MX.busy = false; mixDraw();
      if (ok) { ptoast('Karışımınız sepete eklendi (' + (Q > 1 ? Q + ' paket, ' : '') + tl(tot) + ')', false, true); syncSiteCart(); }
      else { ptoast('Karışım sepete eklenemedi. Ürün sayfasından hazırlayabilirsiniz.', true, false, url(CFG.soilMatch.custom), 'Ürün sayfasına git'); track('karisim_hata', MX.ad || ''); }
    };
    WIN_OWN++;
    Promise.resolve().then(function () { return window.addToCart({ variantId: KAR.varyant, quantity: Q, options: opts }); }).then(function (x) {
      setTimeout(function () { WIN_OWN--; }, 400);
      var d = x && x.response && x.response.data, its = d ? (d.items || d.orderLineItems || []) : [];
      // Sepette bu seçeneklerle, hesaplanan paket fiyatında bir satır olmalı (fiyat değiştiyse eklenen satır yine sepette kalır)
      var ok = x && x.success && its.some(function (it) { return it && it.variant && it.variant.id === KAR.varyant && Math.abs((+(it.finalPrice != null ? it.finalPrice : it.price) || 0) - unit) < 1; });
      if (d) setCart(d.items && !d.orderLineItems ? { orderLineItems: d.items, totalFinalPrice: d.totalFinalPrice != null ? d.totalFinalPrice : d.totalPrice, id: d.id } : d);
      bitir(!!(x && x.success) && (ok || its.length > 0));
    }, function () { setTimeout(function () { WIN_OWN--; }, 400); bitir(false); });
  }
  // "Kendi Toprak Karışımını Oluştur" bileşensiz (yalnız taban ücretiyle) sepete eklenmez: bitki biliniyorsa düğme karışımı
  // açar, bilinmiyorsa ürün sayfasına gider
  function soilRow(x, note, karBitki) {
    var href = esc(url(x.s)), oz = CFG.soilMatch && x.s === CFG.soilMatch.custom;
    return '<div class="xs-i">' + thumb(x.img, 180) + '<div class="tx"><a data-kind="product" data-name="' + esc(x.n) + '" href="' + href + '">' + esc(x.n) + '</a>' +
      '<b>' + (price(x) != null ? (x.multi ? tl(price(x)) + '\'den' : tl(price(x))) : '') + (note ? ' <em>' + esc(note) + '</em>' : '') + '</b></div>' +
      (oz ? (karBitki && (karOn() || (!KAR && karAcik() && winOn())) ? '<button class="add" type="button" data-act="kar" data-v="' + esc(karBitki) + '" aria-label="Karışımı hazırla">' + I.plus + '<span>Hazırla</span></button>' :
        '<a class="add" href="' + href + '" aria-label="Ürün sayfası">' + I.arrow + '<span>Seç</span></a>') :
      cartOn() ? '<button class="add" type="button" data-act="add" data-v="' + esc(x.id) + '" aria-label="Sepete ekle">' + I.plus + '<span>Ekle</span></button>' : '') + '</div>';
  }
  function soilCard(pl, q, kendim) {
    var r = soilFor(pl), S = soilData();
    var qf = fold(q || '');
    kendim = !!kendim || KENDIM_RE.test(qf);
    if (BIO_RE.test(qf)) BIO[pl.n] = BIO_YOK.test(qf) ? 0 : 1;
    if (!soilCard.seen) soilCard.seen = {};
    if (!soilCard.seen[pl.n]) { soilCard.seen[pl.n] = 1; track('soil_match', pl.n + ' → ' + (r.p ? r.p.n : 'yok')); }
    var custom = S.custom && S.custom.st ? soilRow(S.custom, 'bitkine göre hazırlatın', pl.n) : '';
    var tarifHtml = function () {
      var tk = tarifKaynak(pl, r), key = pl.n + '|' + (tk ? tk.s + (tk.t ? '!' : '') : '');
      KAR_KEY[pl.n] = key;
      tarifIste(pl, tk, key);
      var parts = bioParts(pl, TARIF[key] || (tarifSunucu(pl) && tk ? null : soilParts(pl.pf, pl.grp)));
      karLoad();
      var Lk = KAR_LT[pl.n] || 10, kpl = KAR && parts ? mixPlan(parts, Lk) : null, kp = kpl ? kpl.tot : 0;
      return '<div class="so-tf" data-tk="' + esc(key) + '"><b>' + (r.exact ? 'Bu toprağın tarifiyle kendi karışımınız' : 'Kendi karışımınız için tarif') + '</b><span class="tf-t">' +
        (parts ? esc(tarifText(parts, pl.pf)) : 'Tarif hazırlanıyor…') + '</span><small>Ölçü: aynı kap (ör. bir kova); 10 litrede 1 ölçü = 1 litre. Bu bileşenlerle istediğiniz litrede hazırlatabilirsiniz.' +
        (BIO[pl.n] && bioAsit(pl.pf) ? ' Tarım kömürü (biochar) asit seven bitkide toprağın pH\'ını yükselttiği için eklenmedi.' : '') + '</small>' +
        (karOn() || (!KAR && karAcik() && winOn()) ? '<button type="button" class="kbtn" data-act="kar" data-v="' + esc(pl.n) + '">' + I.cart + 'Bu tarifle hazırlat<span class="kp">' + (kp ? ' · ' + Lk + ' L ' + tl(kp) : '') + '</span></button>' : '') + '</div>';
    };
    var ask = CFG.whatsapp ? ' <a target="_blank" rel="noopener" href="' + esc(waHref('Merhaba, ' + pl.n + ' için hangi toprağı kullanmalıyım?')) + '">Müşteri hizmetlerimize sorun</a>' : '';
    var head = function (txt) { return '<div class="soil"><div class="so-h">' + I.sprout + '<div><b>' + esc(pl.n) + ' için toprak</b><span>' + txt + '</span></div></div>'; };
    if (r.exact) return head(esc(pl.n) + ' için önerdiğimiz toprak:') + '<div class="so-l">' + soilRow(r.p, '') + '</div>' +
      (kendim && custom ? '<div class="so-or">Hazır almak istemezseniz aynı tarifle kendiniz hazırlatabilirsiniz:</div>' + tarifHtml() + '<div class="so-l">' + custom + '</div>' : '') + '</div>';
    if (r.none) {
      return head(r.strict
        ? esc(pl.n) + ' çok özel bir yetiştirme ortamı ister (' + esc(plantDesc(pl.pf)) + '); buna uygun hazır toprağımız yok. Yanlış toprak bitkiye zarar verebilir; ' + (custom ? 'aşağıdaki tarifle hazırlatabilirsiniz.' : 'müşteri hizmetlerimizden destek alabilirsiniz.') + ask
        : esc(pl.n) + ' için hazır karışımlarımızdan hiçbiri yeterince uygun değil. Bu bitki ' + esc(plantDesc(pl.pf)) + ' toprak sever' + (custom ? '; ihtiyacına göre karışım hazırlatabilirsiniz.' : '.') + ask) +
        (custom ? tarifHtml() + '<div class="so-l">' + custom + '</div>' : '') + '</div>';
    }
    // Müşteri karışım istiyorsa önce tarif, sonra en yakın hazır toprak
    if (kendim && custom) return head(esc(pl.n) + ' için özel toprağımız yok. Bu bitki ' + esc(plantDesc(pl.pf)) + ' toprak sever; karışımınız:') +
      tarifHtml() + '<div class="so-l">' + custom + '</div><div class="so-or">Hazır isterseniz özellikleri en yakın toprağımız:</div><div class="so-l">' + soilRow(r.p, '%' + Math.round(r.fit * 100) + ' uyum') + '</div></div>';
    return head(esc(pl.n) + ' için özel toprağımız yok. Bu bitki ' + esc(plantDesc(pl.pf)) + ' toprak sever. Özellikleri en yakın hazır karışımımız' +
      (r.adds.length ? ' ve eksik kalan özelliği tamamlayan ürün' : '') + ':') +
      '<div class="so-l">' + soilRow(r.p, '%' + Math.round(r.fit * 100) + ' uyum') +
      r.adds.map(function (a) { return soilRow(a.p, '+ ' + a.why); }).join('') + '</div>' +
      (custom ? '<div class="so-or">ya da bitkinizin ihtiyacına göre kendi karışımınızı hazırlatın:</div>' + tarifHtml() + '<div class="so-l">' + custom + '</div>' : '') + '</div>';
  }
  function guideSearch() {
    var res = $guide.querySelector('.gres'), lst = $guide.querySelector('.glist');
    if (!res) return;
    var toks = fold(GQ).trim().split(/\s+/).filter(function (t) { return t.length >= 2; });
    if (!toks.length) { res.innerHTML = ''; lst.style.display = ''; return; }
    lst.style.display = 'none';
    var hits = guides().map(function (gd) { return { gd: gd, hit: plantHit(gd, toks, 3) }; });
    var any = hits.some(function (x) { return x.hit; });
    var gpl = plantFor(fold(GQ)), soilHtml = gpl ? soilCard(gpl, GQ) : '';
    if (!any && soilHtml) { res.innerHTML = soilHtml; return; }
    if (!any) {
      res.innerHTML = '<div class="empty" style="padding:28px 8px 8px"><div class="ic">' + I.sprout + '</div><b>“' + esc(GQ.trim()) + '” rehberde yok</b><p>Bitki adını farklı yazmayı deneyin (örn. biber, elma, çim).' +
        (CFG.whatsapp ? ' Ya da <a target="_blank" rel="noopener" href="' + esc(waHref('Merhaba, ' + GQ.trim() + ' için gübre kullanım miktarını öğrenmek istiyorum.')) + '">WhatsApp\'tan sorun</a>.' : '') + '</p></div>';
      return;
    }
    // Dozu olanlar önce; eşleşme olmayan ama grubu olmayan (henüz verisi girilmemiş) rehberler bağlantı olarak
    hits.sort(function (a, b) { return (b.hit && b.hit.gr.steps.length ? 1 : 0) - (a.hit && a.hit.gr.steps.length ? 1 : 0); });
    res.innerHTML = soilHtml + hits.filter(function (x) { return x.hit || !(x.gd.groups || []).length; }).map(function (x) {
      return doseCard(x.gd, x.hit);
    }).join('');
  }
  function renderGuide() {
    var list = guides();
    if (!list.length || !$guide) return;
    var gd = list.filter(function (x) { return x.id === GID; })[0] || list[0];
    GID = gd.id;
    var html = '<div class="gd"><div class="gd-h"><b>Kullanım rehberi</b><p>Bitkinin adını yazın, tüm ürünlerimizin kullanım miktarlarını birlikte gösterelim.</p></div>' +
      '<label class="field gq">' + I.sprout + '<input type="search" data-k="gq" autocomplete="off" enterkeyhint="search" placeholder="Hangi bitkide kullanacaksınız?" value="' + esc(GQ) + '"></label>' +
      '<div class="gres"></div><div class="glist">' +
      '<div class="gsw">' + list.map(function (x) {
        return '<button type="button" data-act="guide" data-v="' + esc(x.id) + '" class="' + (x === gd ? 'on' : '') + '">' + esc(x.title) + '</button>';
      }).join('') + '</div>';
    var groups = gd.groups || [], lastCat = null;
    if (!groups.length) {
      html += '<a class="gprod" data-kind="guide" data-name="' + esc(gd.title) + '" href="' + esc(pageHref(gd.url)) + '"><span class="im" style="display:grid;place-items:center;color:var(--pr)">' + I.book + '</span>' +
        '<div class="tx"><b>' + esc(gd.title) + ' kullanım rehberi</b><small>Bitkiye göre dozlar rehber sayfamızda</small></div>' + I.arrow + '</a>';
    }
    groups.forEach(function (gr) {
      if (gr.cat !== lastCat) { html += '<div class="gcat">' + esc(gr.cat) + '</div>'; lastCat = gr.cat; }
      html += guideGroup(gd, gr, false);
    });
    var p = DATA && gd.product ? DATA.items.filter(function (x) { return x.s === gd.product; })[0] : null;
    if (p) {
      html += '<a class="gprod" data-kind="product" data-name="' + esc(p.n) + '" href="' + esc(url(p.s)) + '">' + thumb(p.img, 180) +
        '<div class="tx"><b>' + esc(p.n) + '</b><small>' + (p.p != null ? tl(price(p)) + (p.multi ? ' başlayan fiyatlarla' : '') : '') + '</small></div>' + I.arrow + '</a>';
    }
    if (gd.note) html += '<div class="gnote">' + esc(gd.note) + '</div>';
    $guide.innerHTML = html + '</div></div>';
    guideSearch();
  }
  // Doz ve oranlar yalnız Kullanım Rehberi sekmesinde gösterilir (arama sonuçları kalabalıklaşmasın). Aramada yalnız
  // müşteri kullanımı açıkça sorarsa ("solucan gübresi nasıl kullanılır", "domates doz") rehbere giden tek satır çıkar.
  function guideCards(tokens) {
    var toks = tokens.filter(function (t) { return t.length >= 3; });
    if (!toks.length || !toks.some(function (t) { return /^(kullan|doz|nasil|miktar|rehber|oran)/.test(t); })) return '';
    var q = toks.join(' ');
    var named = function (gd) { return (gd.keywords || []).some(function (k) { return q.indexOf(fold(k)) !== -1; }); };
    var list = guides().filter(named);
    if (list.length > 1) list = list.filter(function (gd) { return !list.some(function (o) { return o !== gd && (o.keywords || []).some(function (k) { return (gd.keywords || []).some(function (g) { return fold(k).indexOf(fold(g)) !== -1 && fold(k) !== fold(g); }); }); }); });
    var bant = function (act, v, baslik) {
      return '<button class="banner" type="button" data-act="' + act + '" data-v="' + esc(v) + '" style="background:var(--soft);color:var(--prd)">' +
        '<span class="bi" style="background:#fff;color:var(--pr)">' + I.book + '</span><div class="tx"><b>' + esc(baslik) + '</b>' +
        '<span style="color:var(--mu)">Bitkiye göre doz ve uygulama zamanı Kullanım Rehberi\'nde</span></div>' + I.arrow + '</button>';
    };
    if (list.length === 1 && (list[0].groups || []).length) return bant('goguide', list[0].id, list[0].title + ' kullanım rehberi');
    var hit = null;
    guides().some(function (gd) { hit = plantHit(gd, toks, 4); return !!hit; });
    return hit ? bant('goguideq', hit.pl, hit.pl + ' için kullanım dozları') : '';
  }

  // ---------------- Sepete ekle ----------------
  // Sitenin sepetine ekleme yöntemi site koduna bağlıdır. window.UrunAramaSepet(varyantId, adet, ürün)
  // tanımlıysa (Promise dönebilir) o kullanılır; yoksa ürün sayfası seçili varyantla açılır.
  var SH = { p: null, v: null, qty: 1 };
  function cartOn() { return (CFG.cart || {}).enabled !== false; }

  function openAdd(id, xs) {
    var p = BY_ID[id];
    if (!p) return;
    var vs = (p.v || []).filter(function (v) { return v.id; });
    if (typeof window.UrunAramaSepet !== 'function') prepAdd(p);
    if (vs.length <= 1) { SH = { p: p, v: vs[0] || { id: p.v1, p: p.p, d: p.d, st: p.st }, qty: 1, xs: xs }; doAdd(); return; }
    var first = vs.filter(vOk)[0] || vs[0];
    SH = { p: p, v: first, qty: 1, xs: xs };
    $sheet.innerHTML = '<div class="sh-in" role="dialog" aria-label="Seçenek seç"><div class="sh-h">' + thumb(p.img, 180) + '<b>' + esc(p.n) + '</b>' +
      '<button type="button" data-act="shx" aria-label="Kapat">' + I.x + '</button></div>' +
      '<div class="sh-l">Seçenek</div><div class="vopts">' + vs.map(function (v) {
        var pr = vPrice(v);
        return '<button class="vo' + (v === first ? ' on' : '') + '" type="button" data-act="vo" data-v="' + esc(v.id) + '"' + (vOk(v) ? '' : ' disabled') + '>' +
          esc(v.name || 'Seçenek') + (pr != null ? '<small>' + tl(pr) + '</small>' : '') + '</button>';
      }).join('') + '</div>' +
      '<div class="sh-f">' + (typeof window.UrunAramaSepet === 'function' || winOn() ? '<div class="qty"><button type="button" data-act="sq" data-v="-1" aria-label="Azalt">' + I.minus + '</button>' +
      '<input value="1" inputmode="numeric" aria-label="Adet" readonly><button type="button" data-act="sq" data-v="1" aria-label="Artır">' + I.plus + '</button></div>' : '') +
      '<button class="sh-go" type="button" data-act="shgo">' + I.cart + 'Sepete ekle</button></div>' +
      (CFG.promo && CFG.promo.shipping ? '<div class="sh-ship">' + I.truck + esc(CFG.promo.shipping) + '</div>' : '') + '</div>';
    $sheet.classList.add('on');
  }
  function pickVariant(id) {
    var v = (SH.p.v || []).filter(function (x) { return x.id === id; })[0];
    if (!v || !vOk(v)) return;
    SH.v = v;
    [].forEach.call($sheet.querySelectorAll('.vo'), function (b) { b.classList.toggle('on', b.getAttribute('data-v') === id); });
  }
  function closeSheet() { $sheet.classList.remove('on'); $sheet.innerHTML = ''; if (BUNDLE && !BUNDLE.busy) BUNDLE = null; }
  function toast(msg) {
    $toast.innerHTML = I.check + esc(msg);
    $toast.classList.add('on');
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { $toast.classList.remove('on'); }, 2200);
  }
  function doAdd() {
    var p = SH.p, v = SH.v, qty = SH.qty, xs = SH.xs;
    if (!p || !v || BUSY[p.id]) return;
    track('add_to_cart', p.n);
    var fn = window.UrunAramaSepet;
    if (typeof fn === 'function') {
      Promise.resolve().then(function () { return fn(v.id, qty, { productId: p.id, slug: p.s, name: p.n }); }).then(function () {
        closeSheet();
        ptoast('Sepete eklendi', false, true);
      }, function () { addFailed(p); });
      return;
    }
    // Ürün sayfasını görünmez bir çerçevede aç; seçeneği seçip sitenin kendi "Sepete Ekle" butonuna bas.
    // Müşteri arama panelinden ayrılmaz.
    setBusy(p.id, true);
    addCore(p, v, qty).then(function (how) {
      setBusy(p.id, false);
      if (SH.p === p) closeSheet();
      // Sepet yanıtı kanıt anında işlendi (kalan ücretsiz kargo tutarı güncel); bildirim beklemeden gösterilir
      addedMsg(p, v, xs);
      if (how !== 'win') syncSiteCart();
      track('add_to_cart_ok', p.n);
      ev('a', p.s);
    }, function (why) {
      setBusy(p.id, false);
      track('add_to_cart_fail', p.n + ' (' + why + ')');
      addFailed(p);
    });
  }
  function addFailed(p) {
    if (SH.p === p) closeSheet();
    ptoast('Sepete eklenemedi. Ürün sayfasından ekleyebilirsiniz.', true, false, url(p.s), 'Ürün sayfasına git');
  }
  function setBusy(id, on) {
    if (!!BUSY[id] === !!on) return;
    BUSY[id] = !!on;
    ADDING += on ? 1 : -1;
    var bs = root.querySelectorAll('[data-act="add"][data-v="' + id + '"]' + (SH.p && SH.p.id === id ? ', [data-act="shgo"]' : ''));
    [].forEach.call(bs, function (b) {
      if (on) { b.setAttribute('data-html', b.innerHTML); b.innerHTML = '<span class="bspin"></span><span>Ekleniyor</span>'; b.disabled = true; }
      else if (b.getAttribute('data-html') != null) { b.innerHTML = b.getAttribute('data-html'); b.removeAttribute('data-html'); b.disabled = false; }
    });
  }

  var FRAME = 'ua-sepet-cercevesi';
  // Çerçevedeki sayfanın sepet isteklerini izle (ikas sepete eklemeyi fetch/XHR ile yapar; adında "cart" geçer)
  // Çerçevedeki sayfanın isteklerini izle: istek gövdesi, durum ve cevap metni doğrulama için iletilir
  function watchCart(w, cb, onStart) {
    var interesting = function (u, body) { return /cart|sepet|graphql/i.test(String(u || '')) || (typeof body === 'string' && body.length < 20000); };
    try {
      var of = w.fetch;
      if (of) w.fetch = function (u, o) {
        var url = String(u && u.url || u), body = o && typeof o.body === 'string' ? o.body : '';
        var hit = interesting(url, body);
        if (hit && onStart) try { onStart({ url: url, body: body }); } catch (e) {}
        return of.apply(this, arguments).then(function (r) {
          if (hit && r) {
            try { r.clone().text().then(function (t) { cb({ url: url, body: body, ok: r.ok, status: r.status, text: t }); }, function () { cb({ url: url, body: body, ok: r.ok, status: r.status, text: '' }); }); } catch (e) {}
          }
          return r;
        });
      };
      var X = w.XMLHttpRequest && w.XMLHttpRequest.prototype;
      if (X) {
        var oo = X.open, os = X.send;
        X.open = function (m, u) { this.__ua = String(u); return oo.apply(this, arguments); };
        X.send = function (b) {
          var url = this.__ua, body = typeof b === 'string' ? b : '';
          if (interesting(url, body) && onStart) try { onStart({ url: url, body: body }); } catch (e) {}
          if (interesting(url, body)) this.addEventListener('load', function () {
            var t = '';
            try { t = this.responseType === '' || this.responseType === 'text' ? this.responseText : JSON.stringify(this.response); } catch (e) {}
            cb({ url: url, body: body, ok: this.status >= 200 && this.status < 300, status: this.status, text: t || '' });
          });
          return os.apply(this, arguments);
        };
      }
    } catch (e) {}
  }
  // İstek bir sepet işlemi mi (ikas: /api/sf/graphql?op=addItemToCart; gövdede mutation adı da aranır)
  function cartOp(info) {
    var u = String(info.url || ''), b = String(info.body || '').slice(0, 600);
    if (/[?&]op=/.test(u)) return /[?&]op=[^&]*cart/i.test(u);
    return /cart|sepet/i.test(u) || /mutation\s+\w*cart/i.test(b);
  }
  // Son eklemelerin kaydı (#ua-debug ile görülür): canlıda sorun olursa nedenini anlamak için
  function addLog(entry) {
    try {
      var a = JSON.parse(localStorage.getItem('ua-addlog') || '[]');
      a.unshift(entry); localStorage.setItem('ua-addlog', JSON.stringify(a.slice(0, 5)));
    } catch (e) {}
  }
  function addLogPatch(o) {
    try {
      var a = JSON.parse(localStorage.getItem('ua-addlog') || '[]');
      if (a[0]) { for (var k in o) a[0][k] = o[k]; localStorage.setItem('ua-addlog', JSON.stringify(a)); }
    } catch (e) {}
  }
  // Ürün sayfasını görünmez çerçevede önceden yükle (müşteri "Ekle"ye bastığı an; seçenek seçerken hazır olur)
  var FRAMES = {};
  function loadFrame(p) {
    var c = FRAMES[p.id];
    if (c && Date.now() - c.t < 90000) return c.pr;
    if (c && c.f.parentNode) c.f.parentNode.removeChild(c.f);
    var f = document.createElement('iframe');
    f.name = FRAME;
    f.setAttribute('aria-hidden', 'true');
    f.tabIndex = -1;
    // Masaüstü genişliğinde aç: telefonda da ürün sayfasının masaüstü düzeni kullanılır
    f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1280px;height:1000px;border:0;opacity:0;pointer-events:none;';
    var entry = { f: f, t: Date.now(), cbs: [], starts: [] };
    entry.pr = new Promise(function (resolve, reject) {
      var to = setTimeout(function () { reject('timeout'); }, 20000), done = false, poll;
      var ready = function (early) {
        if (done) return;
        entry.early = early === true;
        var w, d;
        try { w = f.contentWindow; d = f.contentDocument; if (!d || !d.body) throw 0; } catch (e) { done = true; clearTimeout(to); clearInterval(poll); return reject('blocked'); }
        done = true;
        clearTimeout(to);
        clearInterval(poll);
        watchCart(w, function (info) { entry.cbs.forEach(function (cb) { cb(info); }); }, function (info) { entry.starts.forEach(function (cb) { cb(info); }); });
        sniffCart(w);
        learnAdd(w);
        resolve({ f: f, w: w, d: d, entry: entry });
      };
      f.onload = function () {
        entry.loaded = true;
        ready(false);
        var g = entry.onLoaded;
        entry.onLoaded = null;
        if (g) g();
      };
      // Sayfanın tüm görsellerinin inmesini bekleme: "Sepete ekle" butonu görünür ve React tarafından
      // çalışır hale getirilmişse (tıklama işleyicisi bağlı) hemen devam et. Mobil veride birkaç saniye kazandırır.
      poll = setInterval(function () { try { if (frameUsable(f)) ready(true); } catch (e) {} }, 120);
    });
    entry.pr.catch(function () { delete FRAMES[p.id]; });
    f.src = url(p.s) + (url(p.s).indexOf('?') < 0 ? '?' : '&') + 'ua_frame=1';
    document.body.appendChild(f);
    FRAMES[p.id] = entry;
    // Kullanılmazsa 90 sn sonra kaldır
    setTimeout(function () { if (FRAMES[p.id] === entry) { delete FRAMES[p.id]; if (f.parentNode) f.parentNode.removeChild(f); } }, 95000);
    return entry.pr;
  }
  // Gizli çerçeveden eklenen ürün sunucudaki sepete yazılır ama açık sayfadaki ikas sepeti (üstteki sayaç, açılır
  // sepet) kendini yenilemez; sayfa sepeti boş sanıp sonraki eklemede yeni sepet açabilir. Eklemeden sonra sitenin
  // kendi sepet deposunu (React ağacındaki store.cartStore) bulup getCart() ile sepeti yeniden okutur.
  var SITE_CS = null;
  function siteCartStore() {
    if (SITE_CS) return SITE_CS;
    try {
      var el = document.getElementById('__next'), ks = el ? Object.keys(el) : [], ck = null;
      for (var i = 0; i < ks.length; i++) if (ks[i].indexOf('__reactContainer$') === 0) { ck = ks[i]; break; }
      if (!ck) return null;
      var stack = [el[ck]], n = 0, t0 = Date.now();
      while (stack.length && n < 5000 && Date.now() - t0 < 60) {
        var f = stack.pop(), pr = f.memoizedProps;
        n++;
        if (pr && typeof pr === 'object') {
          var st = pr.store, cs = st && typeof st === 'object' && st.cartStore;
          if (cs && typeof cs.getCart === 'function') return (SITE_CS = cs);
        }
        if (f.sibling) stack.push(f.sibling);
        if (f.child) stack.push(f.child);
      }
    } catch (e) {}
    return null;
  }
  // Kanıt (addItemToCart cevabı) geldiği an çerçevedeki site sepet kimliğini henüz kaydetmemiş olabilir; ikas
  // getCart() kimliği localStorage'dan okur. Kimlik görünene kadar (en fazla ~3 sn) bekleyip sonra okutur.
  function syncSiteCart() {
    var n = 0;
    (function tick() {
      var id = null;
      try { id = localStorage.getItem('cartId'); } catch (e) {}
      if ((!id || (CART_ID && id !== CART_ID)) && ++n < 20) return setTimeout(tick, 150);
      var st = 'depo-yok';
      try {
        var cs = siteCartStore();
        if (cs) {
          var r = cs.getCart();
          st = 'yenilendi';
          if (r && r.then) r.then(null, function () {});
        }
      } catch (e) { st = 'hata'; }
      addLogPatch({ sayfaSepeti: st, bekleme: n });
    })();
  }
  // ---- Hızlı ekleme 1: sitenin sepete ekleme isteğini bir kez öğren, sonra sayfa açmadan doğrudan gönder ----
  var TPL_KEY = 'ua-addtpl', ADD_TPL = null, PENDING = null;
  try { ADD_TPL = JSON.parse(localStorage.getItem(TPL_KEY) || 'null'); } catch (e) {}
  function plainHeaders(h, w) {
    var o = {};
    try {
      if (!h) return o;
      if (w && w.Headers && h instanceof w.Headers || typeof h.forEach === 'function' && !Array.isArray(h)) h.forEach(function (v, k) { o[k] = v; });
      else if (Array.isArray(h)) h.forEach(function (x) { o[x[0]] = x[1]; });
      else for (var k in h) o[k] = h[k];
    } catch (e) {}
    return o;
  }
  function keepTpl(t, json) {
    if (!json || json.errors || !findCart(json)) return;
    var c = findCart(json);
    if (c.id) CART_ID = c.id;
    ADD_TPL = t;
    try { localStorage.setItem(TPL_KEY, JSON.stringify(t)); } catch (e) {}
  }
  function learnAdd(w) {
    try {
      var of = w.fetch;
      if (of && !of.__uaLearn) {
        w.fetch = function (u, o) {
          var pd = PENDING, body = o && typeof o.body === 'string' ? o.body : '', t = null;
          if (pd && body && body.indexOf(pd.vid) !== -1) {
            t = { url: new w.URL(u && u.url || String(u), w.location.href).href, method: (o.method || 'POST'), headers: plainHeaders(o.headers, w),
              body: body, cred: o.credentials || '', vid: pd.vid, pid: pd.pid };
          }
          return of.apply(this, arguments).then(function (r) {
            if (t && r && r.ok) r.clone().json().then(function (j) { keepTpl(t, j); }, function () {});
            return r;
          });
        };
        w.fetch.__uaLearn = true;
      }
      var X = w.XMLHttpRequest && w.XMLHttpRequest.prototype;
      if (X && !X.__uaLearn) {
        X.__uaLearn = true;
        var oo = X.open, os = X.send, sh = X.setRequestHeader;
        X.open = function (m, u) { this.__uaM = m; this.__uaL = new w.URL(String(u), w.location.href).href; this.__uaH = {}; return oo.apply(this, arguments); };
        X.setRequestHeader = function (k, v) { if (this.__uaH) this.__uaH[k] = v; return sh.apply(this, arguments); };
        X.send = function (b) {
          var pd = PENDING;
          if (pd && typeof b === 'string' && b.indexOf(pd.vid) !== -1) {
            var t = { url: this.__uaL, method: this.__uaM || 'POST', headers: this.__uaH || {}, body: b, cred: this.withCredentials ? 'include' : '', vid: pd.vid, pid: pd.pid };
            this.addEventListener('load', function () {
              if (this.status < 400) try { keepTpl(t, this.responseType === 'json' ? this.response : JSON.parse(this.responseText)); } catch (e) {}
            });
          }
          return os.apply(this, arguments);
        };
      }
    } catch (e) {}
  }
  // ---- Hızlı ekleme 0: sitenin (ikas) kendi sepet işlevi window.addToCart({ variantId, quantity, itemId }) ----
  // Açık sayfanın sepetine, ürün sayfası açmadan ekler (~0,3 sn); üstteki sepet sayacı da hemen güncellenir.
  // ikas'ta quantity satırın TOPLAM adedidir: ürün sepette zaten varsa o satırın kimliğiyle (itemId) mevcut adet + yeni adet
  // gönderilir (yoksa adet 1'e iner). Başarı ancak dönen sepette bu seçeneğin adedi artmışsa sayılır; olmazsa eski yönteme
  // (gizli çerçeve) düşülür. Süre aşımında düşülmez (geç de olsa eklenmiş olabilir; çift eklenmesin). Kapatmak: cart.win: false
  var WIN_OWN = 0, WINQ = Promise.resolve();
  function winOn() { return (CFG.cart || {}).win !== false && typeof window.addToCart === 'function'; }
  function lineOf(c, vid) {
    var ls = (c && (c.items || c.orderLineItems)) || [];
    for (var i = 0; i < ls.length; i++) if (ls[i] && ((ls[i].variant && ls[i].variant.id) || ls[i].variantId) === vid) return ls[i];
    return null;
  }
  function winAdd(p, v, qty) {
    if (!winOn() || !v || !v.id) return Promise.reject('no-win');
    var run = WINQ.then(function () {
      var cs = siteCartStore();
      if (!cs) throw 'no-store'; // satır kimliği okunamazsa sepetteki adet ezilebilir; eski yönteme
      var cur = cs.cart ? lineOf(cs.cart, v.id) : null, had = cur ? (+cur.quantity || 0) : 0, n = qty || 1, to;
      var arg = { variantId: v.id, quantity: had + n };
      if (cur && cur.id) arg.itemId = cur.id;
      WIN_OWN++;
      var end = function () { clearTimeout(to); setTimeout(function () { WIN_OWN--; }, 400); };
      return Promise.race([
        Promise.resolve().then(function () { return window.addToCart(arg); }),
        new Promise(function (res, rej) { to = setTimeout(function () { rej('win-timeout'); }, 12000); })
      ]).then(function (r) {
        end();
        var d = r && r.response && r.response.data, ln = d ? lineOf(d, v.id) : null;
        if (!r || !r.success || !ln || (+ln.quantity || 0) < had + n) throw 'win-' + ((r && r.response && (r.response.errorCodes || [])[0]) || 'fail');
        if (d.items && !d.orderLineItems) setCart({ orderLineItems: d.items, totalFinalPrice: d.totalFinalPrice != null ? d.totalFinalPrice : d.totalPrice, id: d.id });
        else setCart(d);
        track('add_win', p.n);
        return 'win';
      }, function (e) { end(); throw e; });
    });
    WINQ = run.catch(function () {});
    return run;
  }
  // Sepete ekleme sırası: sitenin işlevi → (açıksa) öğrenilmiş istek → gizli çerçeve
  function addCore(p, v, qty) {
    return winAdd(p, v, qty).catch(function (e) {
      if (e === 'win-timeout') throw e;
      if (e !== 'no-win') addLog({ t: new Date().toISOString(), urun: p.n, secenek: v.name || '', adim: 'pencere-islevi-olmadi', neden: String(e) });
      return directAdd(p, v).catch(function () { return queueFrameAdd(p, v); });
    });
  }
  function directAdd(p, v) {
    var t = ADD_TPL;
    if (!t || p.bn || !v || !v.id || (CFG.cart || {}).direct !== true) return Promise.reject('no-template');
    var body = t.body.split(t.vid).join(v.id).split(t.pid).join(p.id), hasCart = false;
    try {
      var j = JSON.parse(body);
      (function walk(o) {
        if (!o || typeof o !== 'object') return;
        for (var k in o) {
          if (k === 'cartId') { if (CART_ID) o[k] = CART_ID; hasCart = !!o[k]; }
          else walk(o[k]);
        }
      })(j);
      body = JSON.stringify(j);
    } catch (e) {}
    if (!hasCart) return Promise.reject('no-cart'); // yeni sepet açıp sitenin sepetinden ayrı düşmesin
    var ctl = window.AbortController ? new AbortController() : null;
    var to = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    var init = { method: t.method, headers: t.headers, body: body, signal: ctl ? ctl.signal : undefined };
    if (t.cred) init.credentials = t.cred;
    return fetch(t.url, init).then(function (r) {
      clearTimeout(to);
      if (!r.ok) throw 'http-' + r.status;
      return r.json();
    }).then(function (j) {
      if (j && j.errors && j.errors.length) throw 'gql';
      setCart(j);
      track('add_direct', p.n);
      return 'direct';
    }).catch(function (e) {
      clearTimeout(to);
      // Şablon artık geçmiyorsa (sepet kapandı, kural değişti) unut; bir sonraki eklemede tekrar öğrenilir
      if (e === 'gql' || /^http-4/.test(String(e))) { ADD_TPL = null; try { localStorage.removeItem(TPL_KEY); } catch (x) {} }
      throw e;
    });
  }

  // ---- Hızlı ekleme 2: sıcak çerçeve ----
  // İlk BAŞARILI eklemeden sonra o gizli çerçeve kapatılmaz ("sıcak" kalır). Sonraki eklemelerde çerçeve, sitenin
  // kendi Next.js yönlendiricisiyle yeni ürüne sayfa yenilemeden geçer: site uygulaması baştan çalışmaz, yavaş
  // telefonda saniyeler kazanılır. Butona basmadan önce çerçevedeki sayfanın gerçekten o ürün olduğu (adres + ürün
  // başlığı) doğrulanır; doğrulanamazsa ürün kendi sayfasında tazeden açılır. Kapatmak: config.json > cart.warm: false
  var WARM = null, WARM_OFF = false, ADDQ = Promise.resolve(), BUSY = {}, ADDING = 0;
  function pathOf(p) { try { return new URL(url(p.s), location.href).pathname; } catch (e) { return ''; } }
  function warmOn() { return !WARM_OFF && (CFG.cart || {}).warm !== false; }
  function promoteWarm(fr) {
    if (!warmOn() || WARM || !fr || fr.warm) return false;
    var r;
    try { r = fr.w.next && fr.w.next.router; } catch (e) { return false; }
    if (!r || typeof r.push !== 'function' || !r.events || typeof r.events.on !== 'function') return false;
    for (var k in FRAMES) if (FRAMES[k] === fr.entry) delete FRAMES[k]; // 90 sn sonra silinmesin
    fr.warm = true;
    WARM = { fr: fr, last: Date.now() };
    return true;
  }
  function dropWarm() {
    if (WARM && WARM.fr && WARM.fr.f.parentNode) WARM.fr.f.parentNode.removeChild(WARM.fr.f);
    WARM = null;
  }
  // Kullanılmayan sıcak çerçeve (panel kapalı, 2 dk) bellekte tutulmaz
  // Panel kapanınca sıcak çerçeve 10 sn içinde kaldırılır (arkada site uygulaması çalışıp telefonu yormasın)
  setInterval(function () { if (WARM && !isOpen && !ADDING && Date.now() - WARM.last > 10000) dropWarm(); }, 5000);
  // Sıcak çerçevede ürüne geç (sitenin kendi yönlendiricisiyle, tam sayfa yüklemeden)
  function navWarm(p) {
    if (!WARM || !WARM.fr) return Promise.reject('no-warm');
    var fr = WARM.fr, path = pathOf(p), w, r;
    WARM.last = Date.now();
    try { w = fr.w; r = w.next && w.next.router; if (!r || typeof r.push !== 'function' || !path) throw 0; if (w.location.pathname === path) { fr.d = w.document; return Promise.resolve(fr); } } catch (e) { return Promise.reject('no-router'); }
    return new Promise(function (resolve, reject) {
      var done = false;
      var end = function (ok) {
        if (done) return;
        done = true;
        try { r.events.off('routeChangeComplete', okH); r.events.off('routeChangeError', errH); } catch (e) {}
        if (ok) setTimeout(function () { fr.d = w.document; resolve(fr); }, 80); else reject('route');
      };
      var okH = function () { try { end(w.location.pathname === path); } catch (e) { end(false); } };
      var errH = function (err) { if (!(err && err.cancelled)) end(false); };
      r.events.on('routeChangeComplete', okH);
      r.events.on('routeChangeError', errH);
      setTimeout(function () { end(false); }, 7000);
      try { var pr = r.push(path); if (pr && pr.catch) pr.catch(function () { end(false); }); } catch (e) { end(false); }
    });
  }
  function frameFor(p, fresh) {
    if (!fresh && warmOn() && WARM && WARM.fr) return navWarm(p).catch(function () { dropWarm(); return loadFrame(p); });
    return loadFrame(p);
  }
  // Çerçevedeki sayfa gerçekten bu ürünün sayfası mı (sıcak çerçevede yanlış ürüne basılmasın)
  function pageShows(p, fr) {
    try {
      if (fr.w.location.pathname !== pathOf(p)) return false;
      var want = fold(p.n).replace(/\s+/g, ' ').trim().slice(0, 22), hs = fr.d.querySelectorAll('h1, h2, [class*="title"], [class*="name"]');
      for (var i = 0; i < hs.length && i < 60; i++) if (fold(hs[i].textContent || '').replace(/\s+/g, ' ').indexOf(want) !== -1) return true;
    } catch (e) {}
    return false;
  }
  // Ürünler ekranda ve müşteri 1,2 sn duraksadıysa (yazmıyor/basmıyor) ilk ürünün sayfasını gizli çerçevede
  // önceden hazırla: ilk "Ekle" de sıcak çerçeveyle ~1 sn'de olur. Yavaş bağlantıda / veri tasarrufunda yapılmaz.
  var PREWARM_T = 0;
  function schedulePrewarm(p) {
    clearTimeout(PREWARM_T);
    // Varsayılan kapalı (gerçek ürün sayfası arkada çalışırken telefonda kaydırma takılabilir); config.json > cart.prewarm: true açar
    if ((CFG.cart || {}).prewarm !== true || winOn() || !p || !p.st || WARM || ADDING || !cartOn() || !warmOn() || slowNet() || typeof window.UrunAramaSepet === 'function') return;
    PREWARM_T = setTimeout(function () {
      if (!isOpen || WARM || ADDING || document.hidden) return;
      loadFrame(p).then(function (fr) { if (!WARM && !ADDING) promoteWarm(fr); }, function () {});
    }, 1200);
  }
  // Eklemeler sırayla (aynı gizli çerçeve iki ürüne aynı anda gitmesin)
  function queueFrameAdd(p, v) {
    var run = ADDQ.then(function () { return addViaFrame(p, v); });
    ADDQ = run.catch(function () {});
    return run;
  }
  // "Ekle"ye basılınca / parmak değince: ürünü gizli çerçevede şimdiden aç (ekleme sürerken sıcak çerçeveye dokunma)
  function prepAdd(p) {
    if (BUSY[p.id] || winOn()) return;
    if (warmOn() && WARM && WARM.fr) { if (!ADDING) navWarm(p).catch(function () {}); return; }
    loadFrame(p).catch(function () {});
  }
  function addViaFrame(p, v, fresh) {
    return frameFor(p, fresh).then(function (fr) {
      return new Promise(function (resolve, reject) {
        var d = fr.d, done = false, clicked = false, before = null;
        var finish = function (ok, why) {
          if (done) return;
          done = true;
          clearTimeout(timer);
          fr.entry.cbs = [];
          PENDING = null;
          // Başarılı ilk ekleme çerçevesi sıcak çerçeve olur (sonraki eklemeler hızlı); diğerleri kaldırılır
          if (!fr.warm && !(ok && promoteWarm(fr))) {
            delete FRAMES[p.id];
            setTimeout(function () { if (fr.f.parentNode) fr.f.parentNode.removeChild(fr.f); }, 10000);
          }
          if (ok) resolve(); else if (why === 'warm-mismatch') resolve(addViaFrame(p, v, true)); else reject(why);
        };
        var seen = [], started = false, log = { t: new Date().toISOString(), urun: p.n, secenek: v.name || '', vid: v.id, adim: 'basladi', istekler: seen, erken: !!fr.entry.early };
        // Tıklamadan sonra site sepete/ürüne dair bir istek BAŞLATTI mı (cevabı beklemeden)
        fr.entry.starts = [function (info) {
          if (!clicked || done) return;
          if (cartOp(info)) started = true;
        }];
        var timer = setTimeout(function () { log.adim = clicked ? 'tiklandi-kanit-yok' : 'buton-bulunamadi'; addLog(log); finish(false, clicked ? 'no-proof' : 'timeout'); }, 15000);
        // Başarı ancak KANITLA: butona basıldıktan sonra sitenin kendi kodu bu seçeneği (varyant ya da ürün kimliği)
        // içeren bir istek gönderip hatasız cevap almalı. Kanıt yoksa "eklendi" denmez.
        // Sadece SEPET işlemleri sayılır (ör. ikas: op=addItemToCart). Ürün yorumları, ürün verisi gibi bu ürünün
        // kimliğini içeren başka istekler kanıt değildir (Tarım Dünyası'nda "eklendi" deyip eklememe hatası buydu).
        fr.entry.cbs.push(function (info) {
          if (!clicked || done || !info) return;
          var op = cartOp(info);
          if (!op) return;
          var hasId = (info.body + ' ' + info.url).indexOf(v.id) !== -1 || (v.id !== p.id && (info.body + ' ' + info.url).indexOf(p.id) !== -1);
          var gqlErr = /"errors"\s*:\s*\[\s*\{/.test(info.text || '');
          // Dönen sepet okunabiliyorsa: bu seçenek sepette olmalı ve adedi tıklamadan öncekinden fazla olmalı
          var grew = null, c2 = null;
          if (info.ok && !gqlErr) {
            try { c2 = findCart(JSON.parse(info.text)); } catch (e) {}
            if (c2) { var q2 = lineQty(c2); grew = before ? (q2[v.id] || 0) > (before[v.id] || 0) : hasId ? (q2[v.id] || 0) > 0 : null; }
          }
          seen.push({ url: String(info.url).slice(0, 80), durum: info.status, kimlik: hasId, artis: grew, hata: gqlErr });
          if (grew === true || (grew === null && hasId && info.ok && !gqlErr)) {
            log.adim = 'kanitlandi'; addLog(log);
            try { setCart(JSON.parse(info.text)); } catch (e) {}
            finish(true);
          } else if (hasId && (!info.ok || gqlErr || grew === false)) {
            log.adim = 'site-hata-verdi'; addLog(log);
            finish(false, 'site-error');
          }
        });
        var tries = 0, picked = !((p.v || []).length > 1);
        (function step() {
          if (done) return;
          tries++;
          d = fr.d;
          // Sıcak çerçevede önce sayfanın doğru ürün olduğunu doğrula; 3 sn'de doğrulanamazsa tazeden aç
          if (fr.warm && !pageShows(p, fr)) {
            if (tries > 25) { WARM_OFF = true; dropWarm(); log.adim = 'sicak-cerceve-dogrulanamadi'; addLog(log); return finish(false, 'warm-mismatch'); }
            return setTimeout(step, 120);
          }
          var btn = findAddBtn(d);
          if (btn && !picked) {
            if (pickOnPage(v.name, d)) { picked = true; return setTimeout(step, 350); }
          } else if (btn) {
            clicked = true;
            before = CART_LINES ? JSON.parse(JSON.stringify(CART_LINES)) : null;
            PENDING = { vid: v.id, pid: p.id };
            btn.click();
            // Butona basıldıktan sonra en fazla 8 sn kanıt beklenir
            clearTimeout(timer);
            timer = setTimeout(function () { log.adim = 'tiklandi-kanit-yok'; addLog(log); finish(false, 'no-proof'); }, 8000);
            // Sayfa tam yüklenmeden basıldıysa ve site 1,5 sn içinde hiç istek başlatmadıysa (tıklama erken kaldı),
            // sayfa yüklenince BİR kez daha bas. İstek başlamışsa asla ikinci kez basılmaz (çift ekleme olmaz).
            if (fr.entry.early && !fr.entry.loaded) setTimeout(function () {
              if (done || started) return;
              var again = function () {
                if (done || started) return;
                var b2 = findAddBtn(fr.d);
                if (!b2) return;
                log.tekrar = true;
                b2.click();
                clearTimeout(timer);
                timer = setTimeout(function () { log.adim = 'tiklandi-kanit-yok'; addLog(log); finish(false, 'no-proof'); }, 8000);
              };
              if (fr.entry.loaded) again(); else fr.entry.onLoaded = again;
            }, 1500);
            return;
          }
          if (tries < 100) setTimeout(step, 120); else finish(false, btn ? 'variant' : 'button');
        })();
      });
    });
  }

  function ptoast(msg, warn, cartLink, href, label) {
    if (!root) return;
    if (OFFSITE && cartLink && !warn && CART_N) msg += ' · Sepetinizde ' + CART_N + ' ürün';
    var el = root.querySelector('.ptoast');
    var link = cartLink ? '<a href="' + esc(cartHref()) + '">Sepete git</a>' : href ? '<a href="' + esc(href) + '">' + esc(label || 'Git') + '</a>' : '';
    el.innerHTML = (warn ? svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>', 2.2) : I.check) + '<span>' + esc(msg) + '</span>' + link;
    el.classList.toggle('warn', !!warn);
    el.classList.add('on');
    clearTimeout(ptoast.t);
    ptoast.t = setTimeout(function () { el.classList.remove('on'); }, warn ? 7000 : 5000);
  }
  function visible(el) { return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length)); }
  function squash(t) { return fold(t).replace(/\s+/g, ''); }
  function frameUsable(f) {
    var d = f.contentDocument, w = f.contentWindow;
    if (!d || !d.body || d.readyState === 'loading' || String(d.location && d.location.href).indexOf('ua_frame=1') === -1) return false;
    var b = findAddBtn(d);
    if (!b) return false;
    // React (Next.js) sayfası değilse erken başlatma; normal yüklenme beklenir
    if (!(w.__NEXT_DATA__ || d.getElementById('__next'))) return false;
    for (var n = b, i = 0; n && i < 4; n = n.parentElement, i++) {
      var ks = Object.keys(n);
      for (var j = 0; j < ks.length; j++) if (/^__reactProps\$/.test(ks[j]) && n[ks[j]] && typeof n[ks[j]].onClick === 'function') return true;
    }
    return false;
  }
  function findAddBtn(d) {
    var els = d.querySelectorAll('button,[role="button"],a,input[type="submit"]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (isOurs(el) || !visible(el) || el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
      var t = fold(el.value || el.textContent || '').replace(/\s+/g, ' ').trim();
      if (/sepete ?(ekle|at)|add to (cart|basket|bag)/.test(t) && t.length < 40) return el;
    }
    return null;
  }
  // Ürün sayfasında adı varyant adıyla birebir aynı olan seçeneği bul (buton, etiket, liste öğesi ya da select)
  function pickOnPage(name, d) {
    var want = squash(name), w = d.defaultView || window;
    if (!want) return false;
    var sels = d.querySelectorAll('select');
    for (var i = 0; i < sels.length; i++) {
      for (var j = 0; j < sels[i].options.length; j++) {
        if (squash(sels[i].options[j].text) === want) {
          var setter = Object.getOwnPropertyDescriptor(w.HTMLSelectElement.prototype, 'value').set;
          setter.call(sels[i], sels[i].options[j].value);
          sels[i].dispatchEvent(new w.Event('change', { bubbles: true }));
          return true;
        }
      }
    }
    var all = d.body.querySelectorAll('button,[role="radio"],[role="option"],label,li,a,span,div,p');
    for (var k = 0; k < all.length; k++) {
      var el = all[k];
      if (el.children.length > 3 || !visible(el) || el.closest('header,nav,footer')) continue;
      if (squash(el.textContent) !== want) continue;
      var hit = el.closest('button,[role="radio"],[role="option"],label,a,li') || el;
      hit.click();
      return true;
    }
    return false;
  }

  // ---------------- Toprak hesaplayıcı ----------------
  // f: [anahtar, etiket, sabit birim (yoksa seçilen birim)]
  var SHAPES = {
    cyl: { n: 'Yuvarlak saksı', f: [['d', 'Çap'], ['h', 'Yükseklik']],
      v: function (x) { return Math.PI * Math.pow(x.d / 2, 2) * x.h; } },
    cone: { n: 'Konik saksı', f: [['d1', 'Ağız çapı'], ['d2', 'Taban çapı'], ['h', 'Yükseklik']],
      v: function (x) { return Math.PI * x.h / 12 * (x.d1 * x.d1 + x.d1 * x.d2 + x.d2 * x.d2); } },
    box: { n: 'Dikdörtgen saksı', f: [['w', 'En'], ['l', 'Boy'], ['h', 'Yükseklik']],
      v: function (x) { return x.w * x.l * x.h; } },
    bed: { n: 'Bahçe yatağı', f: [['bw', 'En'], ['bl', 'Boy'], ['bd', 'Toprak derinliği']],
      v: function (x) { return x.bw * x.bl * x.bd; } }
  };
  var SHAPE_ICON = {
    cyl: svg('<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6"/>'),
    cone: svg('<ellipse cx="12" cy="5.5" rx="8.5" ry="2.5"/><path d="M3.5 5.5 6.3 18.3c.3 1.3 2.8 2.2 5.7 2.2s5.4-.9 5.7-2.2l2.8-12.8"/>'),
    box: svg('<path d="M4 8.5 8 5h12v10.5L16 19H4z"/><path d="M4 8.5h12V19M16 8.5 20 5"/>'),
    bed: svg('<path d="M2 12.5 6 9.5h16v4l-4 3.5H2z"/><path d="M2 12.5h16V17M18 12.5l4-3"/>')
  };
  var C = { shape: 'cyl', val: {}, unit: { cyl: 'cm', cone: 'cm', box: 'cm', bed: 'cm' }, qty: 1, built: false };
  // Hesabın açık yazımı (değerler cm cinsinden): müşteri sonucu kendisi doğrulayabilsin
  function nf(n, d) { return n.toLocaleString('tr-TR', { maximumFractionDigits: d == null ? 2 : d }); }


  function calcEnabled() { return (CFG.calc || {}).enabled !== false; }
  function unitOf(k) {
    var f = SHAPES[C.shape].f.filter(function (x) { return x[0] === k; })[0];
    return (f && f[2]) || C.unit[C.shape];
  }

  // Ölçü çizgisi + etiket: uçlarda dik çentik, etiket (lx,ly) merkezli
  function dim(k, x1, y1, x2, y2, lx, ly) {
    var dx = x2 - x1, dy = y2 - y1, L = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L * 5, ny = dx / L * 5;
    var tick = function (x, y) { return '<line class="dl" x1="' + (x - nx) + '" y1="' + (y - ny) + '" x2="' + (x + nx) + '" y2="' + (y + ny) + '"/>'; };
    return '<g class="dm" data-k="' + k + '"><line class="dl" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>' +
      tick(x1, y1) + tick(x2, y2) +
      '<g class="pl" data-k="' + k + '" data-x="' + lx + '" data-y="' + ly + '"><rect rx="11" height="22"/><text></text></g></g>';
  }
  function figure(shape) {
    var o = '<svg viewBox="0 0 260 200" aria-hidden="true">';
    if (shape === 'cyl') {
      o += '<path class="body-f" d="M70 52V152A60 14 0 0 0 190 152V52"/><ellipse class="soil" cx="130" cy="62" rx="58" ry="12.5"/>' +
        '<ellipse class="edge" cx="130" cy="52" rx="60" ry="14"/>' +
        dim('d', 70, 22, 190, 22, 130, 22) + dim('h', 214, 52, 214, 152, 214, 102);
    } else if (shape === 'cone') {
      o += '<path class="body-f" d="M62 50 88 152A42 10 0 0 0 172 152L198 50"/><ellipse class="soil" cx="130" cy="61" rx="64" ry="13"/>' +
        '<ellipse class="edge" cx="130" cy="50" rx="68" ry="15"/>' +
        dim('d1', 62, 18, 198, 18, 130, 18) + dim('d2', 88, 182, 172, 182, 130, 182) + dim('h', 222, 50, 222, 152, 222, 101);
    } else if (shape === 'box') {
      o += '<path class="body-f" d="M58 78 98 50H214V140L174 168H58Z"/><path class="soil" d="M62 86 98 60H208L172 86Z"/>' +
        '<path class="edge" d="M58 78H174V168M174 78 214 50"/>' +
        dim('w', 58, 186, 174, 186, 116, 186) + dim('l', 184, 176, 224, 148, 226, 180) + dim('h', 36, 78, 36, 168, 30, 123);
    } else {
      o += '<path class="body-f" d="M18 104 60 78H242V112L200 138H18Z"/><path class="soil" d="M22 110 60 84H236L198 110Z"/>' +
        '<path class="edge" d="M18 104H200V138M200 104 242 78M78 104V138M140 104V138"/>' +
        dim('bl', 18, 160, 200, 160, 109, 160) + dim('bw', 208, 150, 248, 124, 222, 172) + dim('bd', 250, 78, 250, 112, 222, 56);
    }
    return o + '</svg>';
  }
  function setLabel(k) {
    var g = $calc.querySelector('.pl[data-k="' + k + '"]');
    if (!g) return;
    var f = SHAPES[C.shape].f.filter(function (x) { return x[0] === k; })[0];
    var n = num(C.val[k]);
    var txt = n ? n.toLocaleString('tr-TR') + ' ' + unitOf(k) : f[1];
    var w = Math.round(txt.length * 7.6 + 18), x = +g.getAttribute('data-x'), y = +g.getAttribute('data-y');
    w = Math.min(w, 140);
    x = Math.max(w / 2 + 1, Math.min(260 - w / 2 - 1, x));
    var r = g.querySelector('rect'), t = g.querySelector('text');
    r.setAttribute('x', x - w / 2); r.setAttribute('y', y - 11); r.setAttribute('width', w);
    t.setAttribute('x', x); t.setAttribute('y', y + 4.5); t.textContent = txt;
    g.classList.toggle('v', !!n);
  }

  function calcBuild() {
    if (!C.built) {
      C.built = true;
      $calc.innerHTML = '<div class="calc">' +
        '<div class="c-head"><b>Kaç litre toprak lazım?</b><p>Saksını ya da yatağını seç, ölçülerini gir; kaç litre toprak alman gerektiğini söyleyelim.</p></div>' +
        '<div class="step s1"><span class="sn">1</span><div class="st-t">Ne dolduracaksın?</div><div class="chips">' +
        Object.keys(SHAPES).map(function (k) {
          return '<button class="sh" type="button" data-act="shape" data-v="' + k + '">' + SHAPE_ICON[k] + esc(SHAPES[k].n) + '</button>';
        }).join('') + '</div></div>' +
        '<div class="step s2"><span class="sn">2</span><div class="st-t">İç ölçüleri gir<div class="unit"></div></div>' +
        '<div class="dims"><div class="fig"></div><div class="inputs"></div></div></div>' +
        '<div class="step s3"><span class="sn">3</span><div class="st-t">Sonuç</div><div class="out"></div></div>' +
        '</div>';
    }
    calcShape(C.shape);
  }

  function calcShape(k) {
    C.shape = k;
    var s = SHAPES[k], u = C.unit[k];
    [].forEach.call($calc.querySelectorAll('.sh'), function (b) { b.classList.toggle('on', b.getAttribute('data-v') === k); });
    $calc.querySelector('.unit').innerHTML = ['cm', 'm'].map(function (x) {
      return '<button type="button" data-act="unit" data-v="' + x + '" class="' + (u === x ? 'on' : '') + '">' + x + '</button>';
    }).join('');
    $calc.querySelector('.fig').innerHTML = figure(k);
    $calc.querySelector('.inputs').innerHTML = s.f.map(function (f) {
      return '<div class="inp"><label for="ua-' + f[0] + '">' + esc(f[1]) + '</label><div class="b">' +
        '<input id="ua-' + f[0] + '" data-k="' + f[0] + '" inputmode="decimal" autocomplete="off" placeholder="0" value="' + esc(C.val[f[0]] || '') + '">' +
        '<em data-u="' + f[0] + '">' + unitOf(f[0]) + '</em></div></div>';
    }).join('') +
      '<div class="inp"><label>' + (k === 'bed' ? 'Kaç yatak?' : 'Kaç saksı?') + '</label><div class="qty">' +
      '<button type="button" data-act="qty" data-v="-1" aria-label="Azalt">' + I.minus + '</button>' +
      '<input data-k="qty" inputmode="numeric" value="' + C.qty + '" aria-label="Adet">' +
      '<button type="button" data-act="qty" data-v="1" aria-label="Artır">' + I.plus + '</button></div></div>' +
      '<p class="tip">' + (k === 'bed' ? 'Sebze yatağında toprak derinliği en az 25–30 cm olmalı.' : 'Kenar kalınlığını saymadan, içten ölçün.') + '</p>';
    s.f.forEach(function (f) { setLabel(f[0]); });
    calcUpdate();
  }

  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return n > 0 ? n : 0; }

  function calcInput(el) {
    var k = el.getAttribute && el.getAttribute('data-k');
    if (!k || !$calc || !$calc.contains(el)) return;
    if (k === 'qty') { C.qty = Math.max(1, Math.min(999, parseInt(el.value, 10) || 1)); calcUpdate(); return; }
    C.val[k] = el.value;
    setLabel(k);
    calcUpdate();
  }
  function calcFocus(el, on) {
    var k = el.getAttribute && el.getAttribute('data-k');
    if (!k || !$calc || !$calc.contains(el)) return;
    var g = $calc.querySelector('.dm[data-k="' + k + '"]');
    if (g) { g.classList.toggle('on', on); g.querySelector('.pl').classList.toggle('on', on); }
  }
  function calcAction(act, v, b) {
    if (act === 'shape') calcShape(v);
    else if (act === 'unit') {
      C.unit[C.shape] = v;
      [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); });
      SHAPES[C.shape].f.forEach(function (f) {
        var em = $calc.querySelector('em[data-u="' + f[0] + '"]');
        if (em) em.textContent = unitOf(f[0]);
        setLabel(f[0]);
      });
      calcUpdate();
    } else if (act === 'qty') {
      C.qty = Math.max(1, Math.min(999, C.qty + (+v)));
      $calc.querySelector('.qty input').value = C.qty;
      calcUpdate();
    }
  }

  function need() {
    var s = SHAPES[C.shape], x = {}, ok = true;
    s.f.forEach(function (f) {
      var n = num(C.val[f[0]]);
      if (!n) ok = false;
      x[f[0]] = n * (unitOf(f[0]) === 'm' ? 100 : 1);
    });
    if (!ok) return null;
    var cm3 = s.v(x), one = cm3 / 1000;
    return { x: x, cm3: cm3, one: one, total: one * C.qty };
  }
  // 1 litre = 1.000 cm³; küçük hacimlerde 2, büyüklerde 1 ondalık
  function fmtL(n) { return nf(n, n < 100 ? 2 : 1) + ' litre'; }

  // Sonuçtan sonra yönlendirilecek toprak kategorileri
  function soilCats() {
    var cfg = CFG.calc || {};
    var names = ((cfg.recommend || {})[C.shape === 'bed' ? 'bed' : 'pot'] || []).map(fold);
    var picked = [];
    names.forEach(function (n) {
      var c = DATA.cats.filter(function (x) { return x.f === n; })[0];
      if (c && picked.indexOf(c) === -1) picked.push(c);
    });
    if (!picked.length) {
      var roots = (cfg.categories || ['Topraklar']).map(fold);
      DATA.cats.forEach(function (c) {
        if (c.p && CATS_BY_ID[c.p] && roots.indexOf(CATS_BY_ID[c.p].f) !== -1) picked.push(c);
      });
      picked.sort(function (a, b) { return b.k - a.k; });
    }
    return picked.slice(0, 6);
  }

  // En az litre (paket katına yuvarlanmış), sonra en az torba: 26 L → 30 L = 1 × 20 L + 1 × 10 L
  function packs(l) {
    var sizes = ((CFG.calc || {}).packs || [5, 10, 20, 40]).slice().sort(function (a, b) { return b - a; });
    var step = sizes[sizes.length - 1], total = Math.max(step, Math.ceil(l / step - 1e-9) * step), left = total, parts = [];
    sizes.forEach(function (z) { var n = Math.floor(left / z + 1e-9); if (n) { parts.push(n + ' × ' + z + ' L'); left -= n * z; } });
    return { total: total, text: total >= 1000 ? 'Toplu alımda size özel fiyat verelim.' : parts.join(' + ') + ' torba' };
  }
  function calcUpdate() {
    var out = $calc.querySelector('.out');
    if (!out) return;
    var r = need();
    $calc.querySelector('.s2').classList.toggle('done', !!r);
    $calc.querySelector('.s1').classList.add('done');
    if (!r) {
      $calc.querySelector('.s3').classList.remove('done');
      out.innerHTML = '<div class="wait">Ölçüleri girdiğinde gereken toprak miktarını burada göreceksin.</div>';
      return;
    }
    $calc.querySelector('.s3').classList.add('done');
    var extra = (CFG.calc || {}).extra != null ? +CFG.calc.extra : 10;
    // Sulandıkça oturma payı dahil gereken miktar; alım önerisi eldeki paket boyutlarına yuvarlanır
    var want = +(r.total * (1 + extra / 100)).toFixed(6), pk = packs(want), rec = pk.total;
    var big = SHAPES[C.shape].f.some(function (f) { return num(C.val[f[0]]) > 20; }) && C.unit[C.shape] === 'm';
    var html = (big ? '<div class="big">Metre seçiliyken 20\'den büyük değer girdiniz. Ölçüler santimetre mi? <a href="#" data-act="tocm">cm\'ye çevir</a></div>' : '') +
      '<div class="res"><div class="ic">' + I.bag + '</div><div><b>' + fmtL(want) + '</b><span>' +
      (C.qty > 1 ? C.qty + ' adet ' + SHAPES[C.shape].n.toLocaleLowerCase('tr') + ' için' : SHAPES[C.shape].n + ' için') +
      ' gereken toprak</span></div></div>' +
      '<div class="note">' + I.drop + '<span>Toprak sulandıkça yaklaşık %' + extra + ' oturur; bu pay hesaba <b>dahildir</b>' +
      (extra ? ' (net hacim ' + fmtL(r.total) + ')' : '') + '.</span></div>' +
      '<div class="rec">' + I.check + '<div><b>Önerilen alım: ' + nf(rec, 0) + ' litre</b><span>' + pk.text + '</span></div></div>';
    if (r.total >= 1000) {
      html += '<div class="big">Bu yaklaşık ' + (r.total / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' m³ ediyor. ' +
        (CFG.whatsapp ? '<a target="_blank" rel="noopener" href="' + esc(waHref('Merhaba, yaklaşık ' + rec + ' litre toprak almak istiyorum.')) + '">Toplu alım için bize yazın</a>'
          : CFG.phone ? 'Toplu alım için arayın: <a href="tel:' + esc(CFG.phone.replace(/[^\d+]/g, '')) + '">' + esc(CFG.phone) + '</a>' : 'Toplu alımlarda bizimle iletişime geçin.') + '</div>';
    }
    if (DATA) {
      var cats = soilCats();
      if (cats.length) {
        html += '<p class="go">Şimdi uygun toprağı seç' + (rec < 1000 ? '<small>Ürün sayfasında ' + esc(pk.text) + ' seçebilirsin.</small>' : '') + '</p>' +
          '<div class="gocats">' + cats.map(function (c, i) {
            return '<button type="button" data-act="catp" data-v="' + esc(c.id) + '" class="gc' + (i === 0 ? ' first' : '') + '">' +
              thumb(c.img, 180) + '<div class="tx"><b>' + esc(c.n) + '</b><small>' + c.k + ' ürün</small></div>' + I.arrow + '</button>';
          }).join('') + '</div>';
      }
    }
    out.innerHTML = html;
  }

  // ---------------- Ürün Bul butonu ----------------
  var HIDE_PATHS = /\/(checkout|cart|sepet|odeme|account\/login)(\/|$)/i;
  function fabEnabled() {
    if (ds.fab === 'off') return false;
    var f = CFG.fab || {};
    if (f.enabled === false) return false;
    return !HIDE_PATHS.test(location.pathname);
  }
  var fabShown = false;
  function updateFab() {
    if (!$fab) return;
    var hide = isOpen || !fabEnabled();
    $fab.classList.toggle('hide', hide);
    if (!hide && !fabShown) { fabShown = true; $fab.classList.add('in'); setTimeout(function () { $fab.classList.remove('in'); }, 700); }
    $fab.classList.toggle('still', (CFG.fab || {}).animate === false);
    if ($akfab) {
      var akh = isOpen || HIDE_PATHS.test(location.pathname) || !akOn() || ds.akfab === 'off' || (CFG.akbilge || {}).fab === false;
      $akfab.classList.toggle('hide', akh);
      $akfab.classList.toggle('still', (CFG.fab || {}).animate === false);
      if (!akh) akFabText();
    }
    fabSpace();
  }
  // Çerez uyarısı, WhatsApp balonu, alt "Sepete Ekle" çubuğu gibi altta sabit duran bir şey butonun yerini
  // kaplıyorsa buton onun üstüne çıkar; kaybolunca eski yerine döner. Ekranı kaplayan pencerede gizlenir.
  function fixedAncestor(el) {
    for (var n = el, i = 0; n && n.nodeType === 1 && n !== document.body && n !== document.documentElement && i < 10; n = n.parentElement, i++) {
      var ps = getComputedStyle(n).position;
      if (ps === 'fixed' || ps === 'sticky') return n;
    }
    return null;
  }
  function fabSpace() { [$fab, $akfab].forEach(function (b) { if (b) fabSpaceFor(b); }); }
  function fabSpaceFor($fab) {
    if ($fab.classList.contains('hide') || !document.elementsFromPoint) return;
    var W = window.innerWidth, H = window.innerHeight, rc = $fab.getBoundingClientRect();
    var base = parseFloat(getComputedStyle($wrap).getPropertyValue('--fb')) || 20;
    var x1 = Math.max(0, rc.left), x2 = Math.min(W, rc.right || x1 + 140);
    var ys = [H - base - 4, H - base - 26, H - base - 48];
    var xs = [x1 + 6, (x1 + x2) / 2, x2 - 6];
    var top = H, cover = false, seen = [];
    xs.forEach(function (x) {
      ys.forEach(function (y) {
        if (y < 0) return;
        document.elementsFromPoint(x, y).forEach(function (el) {
          if (isOurs(el) || el === document.body || el === document.documentElement || seen.indexOf(el) !== -1) return;
          seen.push(el);
          var fa = fixedAncestor(el);
          if (!fa || isOurs(fa)) return;
          var r = fa.getBoundingClientRect();
          if (r.height < 8 || r.width < 8 || r.bottom < H - base - 60) return;
          if (r.height > H * 0.6 && r.width > W * 0.6) { cover = true; return; }
          top = Math.min(top, r.top);
        });
      });
    });
    var lift = top < H ? Math.max(0, H - top + 12 - base) : 0;
    if (lift > H * 0.5) lift = 0;
    $fab.style.setProperty('--lift', Math.round(lift) + 'px');
    $fab.classList.toggle('blocked', cover);
  }
  function setupFab() {
    var lastY = window.pageYOffset, ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var y = window.pageYOffset;
        if (Math.abs(y - lastY) > 12) { var mn = y > lastY && y > 200; $fab.classList.toggle('mini', mn); if ($akfab) $akfab.classList.toggle('mini', mn); lastY = y; }
        ticking = false;
      });
    }, { passive: true });
    // ikas sayfalar arası geçişte sayfayı yenilemez; sepet/ödeme sayfasında butonu gizle
    ['pushState', 'replaceState'].forEach(function (m) {
      var orig = history[m];
      history[m] = function () { var r = orig.apply(this, arguments); setTimeout(updateFab, 0); return r; };
    });
    // Alt kısımdaki sabit öğeleri izle (çerez uyarısı geç gelebilir, onaylanınca kaybolur)
    var pend = false;
    var later = function () { if (pend) return; pend = true; setTimeout(function () { pend = false; fabSpace(); }, 250); };
    window.addEventListener('resize', later);
    window.addEventListener('scroll', later, { passive: true });
    document.addEventListener('click', function () { setTimeout(later, 400); }, true);
    // Çerez uyarısı / alt çubuk genelde body'ye doğrudan eklenir; tüm sayfa değişikliklerini izlemek (slider vb.) ağırdı
    if (window.MutationObserver) new MutationObserver(later).observe(document.body, { childList: true });
    setInterval(function () { if (!document.hidden && !isOpen) fabSpace(); }, 5000);
    updateFab();
  }

  // ---------------- Aç / kapat ----------------
  var prevOverflow = '';
  function open(initial, startTab) {
    build();
    if (!DATA) loadLite().then(function () { if (isOpen && !DATA) { renderIdle(); setTab(tab); } });
    if (PREP_NOW) { var go = PREP_NOW; PREP_NOW = null; go(); } // veri inmiş, boşta hazırlanmayı bekliyorsa beklemeden hazırla
    if (!isOpen) {
      isOpen = true;
      view = null;
      VSTACK = [];
      setTab(startTab || 'home');
      $ov.classList.add('on');
      updateFab();
      prevOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      hookNextPop();
      try { history.pushState({ urunArama: 1 }, ''); pushed = true; } catch (e) {}
    }
    if (typeof initial === 'string') $q.value = initial;
    if (tab === 'ak') { var ai = $akf.querySelector('textarea'); if (ai && window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches) ai.focus(); }
    else if (tab !== 'calc') $q.focus();
    shown = PAGE;
    render();
    renderIdle();
    load().then(function () {
      renderIdle(); render(); if (tab === 'calc') calcUpdate();
    }, function () {
      $home.innerHTML = '<div class="empty"><b>Arama şu an yüklenemedi</b><p>Lütfen sayfayı yenileyip tekrar deneyin.</p></div>';
    });
  }

  function close(fromHistory) {
    if (!isOpen) return;
    isOpen = false;
    $ov.classList.remove('on');
    document.documentElement.style.overflow = prevOverflow;
    $q.blur();
    updateFab();
    if (pushed && fromHistory !== true) { pushed = false; try { history.back(); } catch (e) {} }
    pushed = false;
  }

  window.addEventListener('popstate', function () {
    if (isOpen) { pushed = false; close(true); }
    updateFab();
    // Panelden hızlı geçiş: geçmiş kaydı geri alındı, şimdi git. Bir sonraki adımda gidilir ki Next.js aynı geri
    // hareketini (sırası bizden sonra gelse bile) PENDING_NAV dolu görüp yok saysın
    if (PENDING_NAV) { var go = PENDING_NAV; setTimeout(function () { if (PENDING_NAV === go) { PENDING_NAV = null; go(); } }, 0); }
  });

  // Sitedeki arama kutularını yakala
  function isOurs(el) { return host && (el === host || host.contains(el)); }
  function matches(el, s) { try { return s && el && el.matches && el.matches(s); } catch (e) { return false; } }

  // Sitenin arama kutusu: odak/dokunma olaylarını ikas'a hiç iletme (yoksa ikas kendi aramasını açar)
  // Arama kutusu mu? type=search, name=q/s ya da yer tutucusu "ara/arama/aradığınız/search" kelimesiyle başlayan bir kelime içeriyorsa
  function isSearchInput(el) {
    if (!el || !matches(el, SELECTOR)) return false;
    if (ds.selector) return true;
    if (el.type === 'search' || el.name === 'q' || el.name === 's') return true;
    // ara, arayın, arama, aramak, aramıştınız, aradığınız, aranan, search… ("araba", "aralık", "parola" hariç)
    return words(fold(el.getAttribute('placeholder') || '')).some(function (w) { return /^(ara|aray[a-z]*|aram[a-z]*|arad[a-z]*|aran[a-z]*|search[a-z]*)$/.test(w); });
  }
  function siteInput(el) { return el && !isOurs(el) && isSearchInput(el) && !(el.ownerDocument && el.ownerDocument !== document); }
  document.addEventListener('focusin', function (e) {
    var t = e.target;
    if (!siteInput(t)) return;
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    var v = t.value;
    t.blur();
    // Bir butona basıldıktan hemen sonra ikas'ın panelindeki kutu odaklandıysa: paneli kapat, butonu öğren
    if (lastTap.el !== t && tapTrusted() && (lastTap.pre || []).indexOf(t) === -1) { var tp = lastTap.el; lastTap = { el: null, t: 0 }; closeNative(t, tp); learn(tp); }
    open(v);
  }, true);

  // Sitenin kendi arama butonuna (büyüteç vb.) basılınca ikas'ın eski araması açılmadan bizimki açılsın.
  // data-trigger / config.json "triggers" ile seçici verilebilir; verilmezse "search"/"ara" içeren
  // buton ve bağlantılar otomatik tanınır (data-auto="off" ile kapatılır).
  var TRIGGER_RE = /(^|[^a-z])(search|arama|ara)([^a-z]|$)/;  // attrs() katlanmış metin; "parola" gibi içinde geçenler eşleşmez
  function attrs(n) {
    var c = n.getAttribute('class') || '';
    return fold([n.getAttribute('aria-label'), n.getAttribute('title'), n.id, c, n.getAttribute('data-testid'), n.getAttribute('name')].join(' '));
  }
  function triggerOf(el) {
    if (!el || !el.closest || isOurs(el)) return null;
    var sel = TRIGGER || (CFG.triggers || '');
    if (sel) { try { var t = el.closest(sel); if (t) return t; } catch (e) {} }
    var ln = learnedOf(el);
    if (ln) return ln;
    if (ds.auto === 'off' || OFFSITE || CFG.autoTrigger === false) return null;
    var n = el.closest('a,button,[role="button"]');
    if (n) {
      var path = (n.getAttribute('href') || '').replace(/^https?:\/\/[^/]+/, '');
      if (/^\/(search|arama)([?\/#]|$)/i.test(path) && !/[?&](s|q)=./.test(path)) return n;
      if (isPageLink(n)) return null;
      return TRIGGER_RE.test(attrs(n)) && !n.closest('form') ? n : null;
    }
    // İkon sarmalayıcı div/span (küçük ve içinde ikon olan)
    if (isPageLink(el)) return null;
    n = el.closest('[class*="search" i],[id*="search" i],[aria-label*="ara" i]');
    if (!n || /^(input|textarea|form|body|html)$/i.test(n.tagName) || n.querySelector('input,textarea')) return null;
    var r = n.getBoundingClientRect();
    return r.width <= 160 && r.height <= 100 && n.querySelector('svg,img,i') && TRIGGER_RE.test(attrs(n)) ? n : null;
  }
  function stopAll(e) { e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); }
  ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend'].forEach(function (ev) {
    document.addEventListener(ev, function (e) { if (triggerOf(e.target) || siteInput(e.target)) stopAll(e); }, true);
    // Menü düğmesi: pencere seviyesinde yakala (sitenin hiçbir dinleyicisi dokunuşu görmesin)
    window.addEventListener(ev, function (e) { if (menuOf(e.target)) stopAll(e); }, true);
  });
  window.addEventListener('click', function (e) {
    if (!menuOf(e.target)) return;
    e.preventDefault(); stopAll(e); openMenu();
  }, true);
  var lastTap = { el: null, t: 0, path: '' };
  document.addEventListener('click', function (e) {
    if (siteInput(e.target)) { stopAll(e); open(e.target.value); return; }
    var t = triggerOf(e.target);
    if (!t) {
      if (!isOurs(e.target) && !isOpen) {
        // Menü çekmecesi kontrolü sadece telefonda ve başlık bölgesine dokunulunca (her dokunuşta sayfayı taramamak için)
        var hdr = false;
        try { hdr = replaceMenuOn() && e.target.getBoundingClientRect().top < 160; } catch (x) {}
        lastTap = { el: e.target, t: Date.now(), path: location.pathname, pre: visibleSearchInputs(), preMenu: hdr ? menuDrawers() : [] };
        [150, 400, 800].forEach(function (ms) { setTimeout(checkNewSearch, ms); if (hdr) setTimeout(checkMenuDrawer, ms); });
      }
      return;
    }
    e.preventDefault();
    stopAll(e);
    open();
  }, true);

  // ---- Telefonda sitenin menüsü (☰) yerine bizim panel ----
  // config.json > replaceMenu (varsayılan açık), menuTrigger: menü düğmesinin CSS seçicisi (#ua-debug çıktısından).
  // Seçici verilmezse: başlıktaki "menu/hamburger/drawer…" adlı düğme tanınır; o da olmazsa ikas menüsü açıldığı
  // an kapatılıp bizimki açılır ve düğme hatırlanır (bir dahaki basışta ikas menüsü hiç açılmaz).
  var MENU_KEY = 'ua-menu', menuLearned = [];
  try { menuLearned = JSON.parse(localStorage.getItem(MENU_KEY) || '[]') || []; } catch (e) {}
  var MENU_RE = /(^|[^a-z])(menu|menü|hamburger|burger|drawer|offcanvas|off-canvas|nav-?toggle|navbar-toggler|mobile-?nav|mobile-?menu|sidebar-?toggle|bars)([^a-z]|$)/;
  var NOT_MENU_RE = /(search|arama|cart|sepet|basket|bag|account|hesap|user|uye|login|giris|favori|wish|close|kapat|back|geri|prev|return|arrow|ok-|chevron|share|paylas|filter|filtre|sort|sirala)/;
  // Sadece telefon/tablet: dar ekran VE dokunmatik (masaüstünde pencere daraltılsa bile ikas menüsüne dokunulmaz)
  function isTouchPhone() {
    var coarse = false;
    try { coarse = window.matchMedia('(hover: none) and (pointer: coarse)').matches; } catch (e) {}
    return coarse || /Android|iPhone|iPod|Mobi/i.test(navigator.userAgent || '');
  }
  function replaceMenuOn() { return CFG.replaceMenu !== false && ds.menu !== 'off' && window.innerWidth < 760 && isTouchPhone(); }
  // ☰ simgesi: 3 çizgi/dikdörtgen ya da 3 ayrı yatay çizgili path
  function burgerIcon(b) {
    var svg = b.querySelector('svg');
    if (!svg) return false;
    if (svg.querySelectorAll('line,rect').length === 3) return true;
    var d = [].map.call(svg.querySelectorAll('path'), function (x) { return x.getAttribute('d') || ''; }).join(' ');
    return (d.match(/[Mm]/g) || []).length >= 3 && /[hH]|[Ll]\s*[\d.]+[\s,]+[\d.]+/.test(d) && !/[aAcCqQ]/.test(d);
  }
  function menuOf(el) {
    if (!el || !el.closest || isOurs(el) || !replaceMenuOn()) return null;
    var sel = CFG.menuTrigger || ds.menuTrigger;
    if (sel) { try { var m = el.closest(sel); if (m) return m; } catch (e) {} }
    for (var n = el, i = 0; n && n.nodeType === 1 && i < 5; n = n.parentElement, i++) if (menuLearned.indexOf(sig(n)) !== -1) return n;
    var b = el.closest('button,a,[role="button"],label,[onclick]'), plain = false;
    if (!b) {
      // Düğme olmayan tıklanabilir kutu: ☰ simgesinin hemen kapsayıcısı
      var sv = el.closest('svg');
      b = sv ? sv.parentElement : el.closest('div,span,i');
      plain = true;
    }
    if (!b || b === document.body || isPageLink(b) || b.closest('form')) return null;
    var r = b.getBoundingClientRect();
    if (r.top > 140 || r.width > 120 || r.height > 120) return null; // başlıktaki küçük düğme
    // Düğmenin ve içindeki simgelerin adları (ör. <i class="icon-menu">, <svg class="bars">)
    var a = attrs(b) + ' ' + fold(b.textContent || '') + ' ' + [].slice.call(b.querySelectorAll('[class],[aria-label]'), 0, 6).map(attrs).join(' ');
    if (NOT_MENU_RE.test(a)) return null;
    if (MENU_RE.test(a) || burgerIcon(b)) return b;
    if (plain) return null; // düz kutuda sadece ad ya da ☰ simgesiyle karar ver
    // Başlığın sol köşesinde yazısız tek simgeli düğme (ikas temalarında menü düğmesi burada)
    var txt = (b.textContent || '').replace(/\s+/g, '');
    if (!txt && b.querySelector('svg,img,i') && r.left < window.innerWidth * 0.25 && r.width <= 64 && r.height <= 64 && !triggerOf(b) &&
      (b.closest('header,nav,[class*="header" i],[id*="header" i]') || fixedAncestor(b))) return b;
    return null;
  }
  // Sitenin açık menü çekmecesi: ana kategori adlarını taşıyan ≥3 bağlantılı, ekranı kaplayan bir kutu
  function menuDrawers() {
    if (!DATA || !replaceMenuOn()) return [];
    var names = {}; topCats().forEach(function (c) { names[c.f] = 1; });
    var boxes = [];
    [].forEach.call(document.querySelectorAll('a,button,li,summary,[role="menuitem"]'), function (el) {
      var tx = el.textContent || '';
      if (tx.length > 40 || el.children.length > 3 || isOurs(el) || !names[fold(tx.trim())] || !visible(el)) return;
      var box = fixedAncestor(el);
      if (!box || isOurs(box)) return;
      var r = box.getBoundingClientRect();
      if (r.width < window.innerWidth * 0.6 || r.height < window.innerHeight * 0.5) return;
      box.__uaHits = (boxes.indexOf(box) === -1 ? 0 : box.__uaHits) + 1;
      if (boxes.indexOf(box) === -1) boxes.push(box);
    });
    return boxes.filter(function (b) { return b.__uaHits >= 3; });
  }
  function closeDrawer(box) {
    var btns = box.querySelectorAll('button,[role="button"],a');
    for (var j = 0; j < btns.length; j++) {
      var b = btns[j], a = fold((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '') + ' ' + (b.getAttribute('class') || '') + ' ' + (b.textContent || '')).trim();
      if (/(^|[\s_-])(kapat|close|iptal|vazgec)([\s_-]|$)|^[x×✕✖]$/.test(a)) { b.click(); break; }
    }
    try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true })); } catch (e) {}
    setTimeout(function () { if (visible(box)) box.style.setProperty('display', 'none', 'important'); }, 200);
  }
  function learnMenu(el) {
    var n = el && el.closest && (el.closest('a,button,[role="button"]') || el);
    if (!n || n === document.body || isPageLink(n)) return;
    var sg = sig(n);
    if (menuLearned.indexOf(sg) !== -1) return;
    menuLearned = [sg].concat(menuLearned).slice(0, 3);
    try { localStorage.setItem(MENU_KEY, JSON.stringify(menuLearned)); } catch (e) {}
  }
  function checkMenuDrawer() {
    if (isOpen || !tapTrusted() || !replaceMenuOn()) return;
    var pre = lastTap.preMenu || [];
    var fresh = menuDrawers().filter(function (b) { return pre.indexOf(b) === -1; });
    if (!fresh.length) return;
    var tp = lastTap.el;
    lastTap = { el: null, t: 0 };
    closeDrawer(fresh[0]);
    learnMenu(tp);
    openMenu();
  }
  // Menü düğmesi: panel "Ürün Bul" ile birebir aynı açılır (Tüm kategoriler kapalı)
  function openMenu() {
    track('menu', 'open');
    catOpen = false;
    open('', 'home');
  }
  // Emniyet: ikas'ın arama paneli yine de açılırsa (tanımadığımız bir butondan) onu kapat, bizimkini aç
  // ve o butonu hatırla; sonraki basışlarda ikas'ınki hiç açılmaz.
  var LEARN_KEY = 'ua-trig2', learned = [];
  try { localStorage.removeItem('ua-trig'); } catch (e) {} // eski sürümün yanlış öğrendiklerini sil
  function isPageLink(el) {
    var a = el && el.closest && el.closest('a[href]');
    if (!a) return false;
    var h = (a.getAttribute('href') || '').trim();
    return !!h && h.charAt(0) !== '#' && !/^javascript:/i.test(h);
  }
  function tapTrusted() {
    return lastTap.el && Date.now() - lastTap.t < 1500 && lastTap.path === location.pathname && !isPageLink(lastTap.el);
  }
  try { learned = JSON.parse(localStorage.getItem(LEARN_KEY) || '[]') || []; } catch (e) {}
  function sig(n) { return n.tagName + '|' + (n.getAttribute('class') || '') + '|' + (n.getAttribute('aria-label') || ''); }
  function learnedOf(el) {
    for (var n = el, i = 0; n && n.nodeType === 1 && i < 5; n = n.parentElement, i++) if (learned.indexOf(sig(n)) !== -1) return n;
    return null;
  }
  function learn(el) {
    if (isPageLink(el)) return;
    var n = el.closest && (el.closest('a,button,[role="button"]') || el);
    if (!n || n === document.body || n.querySelector('input')) return;
    var sg = sig(n);
    if (learned.indexOf(sg) !== -1) return;
    learned = [sg].concat(learned).slice(0, 5);
    try { localStorage.setItem(LEARN_KEY, JSON.stringify(learned)); } catch (e) {}
  }
  function closeNative(input, tapped) {
    // En yakın sabit konumlu kapsayıcıyı bul (ikas'ın arama paneli)
    var box = input, cand = null;
    for (var i = 0; box && box !== document.body && i < 12; box = box.parentElement, i++) {
      var ps = getComputedStyle(box).position;
      if (ps === 'fixed' || ps === 'absolute') cand = box;
    }
    // Tıklanan buton da aynı kapsayıcıdaysa bu bir panel değil sitenin başlığıdır; dokunma
    if (cand && tapped && cand.contains(tapped)) cand = null;
    if (!cand) return false;
    var scope = cand;
    var btns = scope.querySelectorAll('button,[role="button"],a');
    for (var j = 0; j < btns.length; j++) {
      var b = btns[j], a = fold((b.getAttribute('aria-label') || '') + ' ' + (b.getAttribute('title') || '') + ' ' + (b.textContent || '')).trim();
      if (/(^|\s)(kapat|close|iptal|vazgec)(\s|$)|^[x×✕✖]$/.test(a)) { b.click(); break; }
    }
    try { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true })); } catch (e) {}
    setTimeout(function () { if (cand && visible(input)) cand.style.setProperty('display', 'none', 'important'); }, 150);
    rememberOverlay(cand);
    return true;
  }
  // ikas'ın arama penceresi: gördüğümüzü kaydet (#ua-debug ile görülür, config.json'a eklenip herkese uygulanır)
  var OVL_KEY = 'ua-ovl', ovl = [];
  try { ovl = JSON.parse(localStorage.getItem(OVL_KEY) || '[]') || []; } catch (e) {}
  function rememberOverlay(n) {
    var cls = (n.getAttribute('class') || '').split(/\s+/).filter(function (c) { return /^[a-z_-][\w-]*$/i.test(c); });
    var sl = n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (cls.length ? '.' + cls.join('.') : '');
    if (ovl.indexOf(sl) !== -1) return;
    ovl = [sl].concat(ovl).slice(0, 3);
    try { localStorage.setItem(OVL_KEY, JSON.stringify(ovl)); } catch (e) {}
  }
  // config.json > hideNative: ikas'ın arama penceresinin seçicisi; tüm ziyaretçilerde hiç görünmez
  function hideNative() {
    if (!CFG.hideNative || document.getElementById('ua-hide-native')) return;
    var st = document.createElement('style');
    st.id = 'ua-hide-native';
    st.textContent = CFG.hideNative + '{display:none!important}';
    (document.head || document.documentElement).appendChild(st);
  }
  // Arama formu gönderilirse (Enter / ara butonu) ikas'ın sonuç sayfasına gitme, bizimkini aç
  document.addEventListener('submit', function (e) {
    var f = e.target, inp = f && f.querySelector && [].filter.call(f.querySelectorAll(SELECTOR), function (x) { return !isOurs(x) && isSearchInput(x); })[0];
    if (!inp || isOurs(f)) return;
    e.preventDefault(); stopAll(e);
    open(inp.value || '');
  }, true);
  function visibleSearchInputs() {
    return [].filter.call(document.querySelectorAll(SELECTOR), function (el) { return !isOurs(el) && isSearchInput(el) && visible(el); });
  }
  // İkas'ın arama paneli açıldı: onu kapat, açan butonu öğren, bizimkini aç
  function handleNative(inp) {
    var tapped = lastTap.el;
    lastTap = { el: null, t: 0 };
    closeNative(inp, tapped);
    learn(tapped);
    open(inp.value || '');
  }
  function checkNewSearch() {
    if (isOpen || !tapTrusted()) return;
    var pre = lastTap.pre || [];
    var fresh = visibleSearchInputs().filter(function (el) { return pre.indexOf(el) === -1; });
    if (fresh.length) handleNative(fresh[0]);
  }
  if (window.MutationObserver) {
    new MutationObserver(function (muts) {
      if (Date.now() - lastTap.t > 1500 || !lastTap.el) return;
      for (var i = 0; i < muts.length; i++) {
        for (var j = 0; j < muts[i].addedNodes.length; j++) {
          var n = muts[i].addedNodes[j];
          if (n.nodeType !== 1 || isOurs(n)) continue;
          var inp = isSearchInput(n) ? n : [].filter.call(n.querySelectorAll ? n.querySelectorAll(SELECTOR) : [], isSearchInput)[0];
          if (!inp || isOurs(inp) || !visible(inp)) continue;
          if (!tapTrusted() || (lastTap.pre || []).indexOf(inp) !== -1) return;
          handleNative(inp);
          return;
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  // ---------------- Masaüstü ana menü ----------------
  // Sadece masaüstünde (geniş ekran + fare): ikas'ın üst menüsündeki kategori bağlantıları (Gübreler, Topraklar …)
  // bulunur, öğeleri gizlenip yerine düzenli bir çubuk konur. Üzerine gelince geniş bir panel açılır:
  // alt kategoriler sütunlar halinde, kategorinin çok satanları ve "Tümünü gör". Menü bulunamazsa hiçbir şeye
  // dokunulmaz; telefon ve tablet menüsü etkilenmez. Kapatmak: config.json > "desktopMenu": false
  //
  // ikas'tan önce devreye girmesi için: script çalışır çalışmaz ikas menüsü görünmez yapılır (yeri korunur,
  // sayfa kaymaz). Menünün küçük bir özeti tarayıcıda saklanır (ua-dnav), ürün verisi beklenmeden kurulur.
  // ikas sayfası React ile çalışır; React menüyü "canlandırmadan" önce içine öğe eklemek sayfanın yeniden
  // çizilmesine yol açacağı için bizim çubuk menü canlandığı an eklenir. 6 sn içinde kurulamazsa ikas menüsü geri gelir.
  var DN = null, DM = null, DM_KEY = 'ua-dnav-v1', PRE = null, PRE_T = 0, DM_WAIT = false, HYD = false;
  function wideScreen() {
    return window.innerWidth >= 1024 && !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  }
  function dmenuOn() { return !!DM && !DM.off && ds.dmenu !== 'off' && wideScreen(); }
  function slugOf(href) {
    try {
      var u = new URL(href, location.href);
      if (u.origin !== location.origin) return null;
      return decodeURIComponent(u.pathname).replace(/\/+$/, '').split('/').pop().toLowerCase();
    } catch (e) { return null; }
  }
  // Kategorinin öne çıkan 3 ürünü: config.json > desktopMenu.picks["Kategori adı"] (elle onaylanan) önce,
  // sonra ziyaretçi eğilimi + gerçek satışlara göre (p.h), veri yoksa çok satan/mağaza markası
  function dmProducts(c) {
    if (!DATA) return ((LITE || {}).dmp || {})[c.id] || [];
    var set = {}, picks = ((dmCfgObj().picks || {})[c.n] || []).map(function (s) { return BY_SLUG[s]; })
      .filter(function (p) { return p && p.st && p.img; });
    (function add(id) { set[id] = 1; (KIDS[id] || []).forEach(function (k) { add(k.id); }); })(c.id);
    var rest = DATA.items.filter(function (p) { return p.st && p.img && p.r >= 0 && picks.indexOf(p) === -1 && p.c.some(function (x) { return set[x]; }); })
      .sort(function (a, b) { return (b.h || 0) - (a.h || 0) || (b.best ? 3 : 0) + b.r - ((a.best ? 3 : 0) + a.r); });
    return picks.concat(rest).slice(0, 3);
  }
  function dmCfgObj() { return CFG.desktopMenu && typeof CFG.desktopMenu === 'object' ? CFG.desktopMenu : {}; }
  // Menü özeti (ürün verisinden; tarayıcıda saklanır): kategoriler, alt kategoriler, çok satanlar
  function dmModel() {
    var dc = CFG.desktopMenu, o = dmCfgObj(), hidden = {}, up = {};
    (o.hide || []).forEach(function (n) { hidden[fold(n)] = 1; });
    var keep = function (c) { return c.k > 0 && !hidden[c.f]; };
    SRC().cats.forEach(function (c) {
      var t = c;
      while (t.p && CATS_BY_ID[t.p]) t = CATS_BY_ID[t.p];
      up[c.s] = t.s;
    });
    // config.json > desktopMenu.items: çubukta hangi ana kategoriler hangi sırayla (ikas menüsünde olmasa da) gösterilsin
    var tops = topCats(), fixed = (o.items || []).map(fold);
    if (fixed.length) tops = fixed.map(function (f) { return tops.filter(function (c) { return c.f === f; })[0]; }).filter(Boolean);
    var cats = tops.filter(function (c) { return !hidden[c.f]; }).map(function (c) {
      return {
        n: c.n, l: (o.labels || {})[c.n] || c.n, s: c.s,
        k: (KIDS[c.id] || []).filter(keep).map(function (k) {
          return { n: k.n, s: k.s, k: (KIDS[k.id] || []).filter(keep).map(function (g) { return { n: g.n, s: g.s }; }) };
        }),
        p: o.products === false ? [] : dmProducts(c).map(function (p) {
          // menu.json'daki hazır seçimde fiyat (p) ve eski fiyat (o) zaten hesaplı gelir
          return DATA ? { n: p.n, s: p.s, i: imgSrc(p.img, 180), p: price(p), o: p.d != null && p.p > p.d ? p.p : 0 } : { n: p.n, s: p.s, i: imgSrc(p.img, 180), p: p.p, o: p.o };
        })
      };
    });
    return { v: 1, off: dc === false, sel: CFG.desktopNav || '', fixed: fixed.length > 0, cats: cats, up: up, ac: (CFG.colors || {}).accent || '' };
  }
  // Satırdaki boş alan: menünün solundaki (logo) ve sağındaki (ikonlar) öğeler arasında kalan genişlik
  function rowSpace(el) {
    var a = el, r = el.getBoundingClientRect();
    while (a.parentElement && a.parentElement !== document.body) {
      var sib = [].filter.call(a.parentElement.children, function (x) {
        if (x === a || x.id === 'ua-mega') return false;
        var q = x.getBoundingClientRect();
        return q.width > 0 && q.height > 0 && q.top < r.bottom && q.bottom > r.top;
      });
      if (sib.length) {
        var L = a.parentElement.getBoundingClientRect().left, R = a.parentElement.getBoundingClientRect().right;
        sib.forEach(function (x) {
          var q = x.getBoundingClientRect();
          if (q.right <= r.left + 2) L = Math.max(L, q.right); else if (q.left >= r.right - 2) R = Math.min(R, q.left);
        });
        return { w: R - L, l: L, row: a.parentElement };
      }
      a = a.parentElement;
    }
    return { w: r.width, l: r.left, row: el.parentElement };
  }
  // Ortak ata + güvenlik: logo, arama kutusu, sepet veya hesap içeren bir kapsayıcıya dokunma; sayfanın en üstünde
  // ya da sabit/yapışkan başlıkta olmalı (sayfa kaydırılmışken altbilgi menüsü seçilmesin)
  function navOf(links) {
    var nav = links[0].parentElement, y = window.pageYOffset || 0;
    while (nav && !links.every(function (a) { return nav.contains(a); })) nav = nav.parentElement;
    if (!nav || nav === document.body || nav === document.documentElement) return null;
    if (nav.querySelector('input,textarea,select,a[href*="cart"],a[href*="sepet"],a[href*="account"],a[href*="hesap"],a[href*="login"]')) return null;
    var nr = nav.getBoundingClientRect();
    if (nr.height > 120) return null;
    if (nr.top + y > 260) {
      for (var pe = nav; pe && pe !== document.body; pe = pe.parentElement) if (/fixed|sticky/.test(getComputedStyle(pe).position)) break;
      if (!pe || pe === document.body) return null;
    }
    return nav;
  }
  // ikas bazı sayfalarda menü bağlantısını adresini doldurmadan çizer (href="/[slug]"): böyle adresler kullanılmaz,
  // kategori bağlantının yazısından tanınır
  function badHref(s) { return /[\[\]]/.test(s || ''); }
  function findNav(M) {
    var tops = {}, byName = {};
    M.cats.forEach(function (c) { tops[c.s] = c; byName[fold(c.n)] = c; byName[fold(c.l || c.n)] = c; });
    var hits = [], seen = {}, as = [];
    if (M.sel) { var cn = document.querySelector(M.sel); if (cn) as = cn.querySelectorAll('a[href]'); }
    else as = document.querySelectorAll('a[href]');
    for (var i = 0; i < as.length; i++) {
      var a = as[i], s = slugOf(a.href), c0 = s && !badHref(s) ? tops[s] : null;
      if (!c0 && s != null && (badHref(s) || !tops[s])) c0 = byName[fold((a.textContent || '').replace(/\s+/g, ' ').trim())] || null;
      if (!c0 || seen[c0.s] || isOurs(a)) continue;
      // Konum sayfanın başına göre: sayfa aşağı kaydırılmışken (ikas bazı geçişlerde başa kaydırmıyor) de bulunur
      var r = a.getBoundingClientRect();
      if (!r.width || !r.height || (r.top > 260 && r.top + (window.pageYOffset || 0) > 260)) continue;
      seen[c0.s] = 1;
      hits.push({ a: a, c: c0, r: r });
    }
    // Menü satırı: en çok kategori bağlantısının bulunduğu satır (sayfadaki yol/kırıntı bağlantıları gibi başka
    // satırlardaki aynı kategoriler elenir)
    var best = null;
    hits.forEach(function (h) {
      var n = hits.filter(function (x) { return Math.abs(x.r.top - h.r.top) <= 24; }).length;
      if (!best || n > best.n) best = { n: n, top: h.r.top };
    });
    if (best) hits = hits.filter(function (x) { return Math.abs(x.r.top - best.top) <= 24; });
    if (hits.length < 3) return null;
    seen = {};
    hits.forEach(function (h) { seen[h.c.s] = 1; });
    var nav = navOf(hits.map(function (h) { return h.a; }));
    if (!nav) return null;
    // Kategori olmayan görünür bağlantılar (Blog, İletişim …) çubuğun sonunda korunur; "Anasayfa" atlanır (logo zaten oraya gider)
    var hrefs = {}, extra = [], ex = {};
    [].forEach.call(nav.querySelectorAll('a[href]'), function (a) {
      var s = slugOf(a.href);
      if (s == null || badHref(s)) return;
      if (M.up[s]) { if (!hrefs[s]) hrefs[s] = a.href; return; }
      var r = a.getBoundingClientRect(), t = (a.textContent || '').replace(/\s+/g, ' ').trim();
      if (s && t && !ex[s] && r.width && Math.abs(r.top - hits[0].r.top) < 24) { ex[s] = 1; extra.push({ t: t, href: a.href }); }
    });
    var cats = M.fixed ? M.cats : M.cats.filter(function (c) { return seen[c.s]; });
    return { nav: nav, cats: cats, hrefs: hrefs, extra: extra, space: rowSpace(nav), w0: nav.getBoundingClientRect().width };
  }
  // İlk ziyarette (özet yokken) ikas menüsünü tahmin et: başlıktaki aynı satırda duran en az 4 kısa bağlantı.
  // Sadece görünmez yapılır; 6 sn içinde bizim menü kurulmazsa geri gelir.
  function guessNav() {
    var as = document.querySelectorAll('header a[href], nav a[href]'), rows = {}, best = null;
    for (var i = 0; i < as.length; i++) {
      var a = as[i], s = slugOf(a.href), t = (a.textContent || '').trim();
      if (!s || /\//.test(s) || t.length < 2 || t.length > 40) continue;
      var r = a.getBoundingClientRect();
      if (!r.width || !r.height || r.top > 220 || r.bottom < 0) continue;
      var k = Math.round(r.top / 8);
      (rows[k] = rows[k] || []).push(a);
    }
    Object.keys(rows).forEach(function (k) { if (rows[k].length >= 4 && (!best || rows[k].length > best.length)) best = rows[k]; });
    return best ? navOf(best) : null;
  }
  function dmStyle() {
    if (document.getElementById('ua-dnav-css')) return;
    var st = document.createElement('style');
    st.id = 'ua-dnav-css';
    st.textContent = '[data-ua-pre]>:not(.ua-dnav){visibility:hidden!important}' +
      '[data-ua-nav]>:not(.ua-dnav){display:none!important}[data-ua-nav]{overflow:visible!important}';
    (document.head || document.documentElement).appendChild(st);
  }
  function preHide(el) {
    dmStyle();
    if (PRE && PRE !== el) PRE.removeAttribute('data-ua-pre');
    PRE = el;
    el.setAttribute('data-ua-pre', '');
    clearTimeout(PRE_T);
    PRE_T = setTimeout(function () { if (!DN) clearPre(); }, 6000);
  }
  function clearPre() {
    clearTimeout(PRE_T);
    if (PRE) PRE.removeAttribute('data-ua-pre');
    PRE = null;
  }
  // React menüyü canlandırdı mı? (React değilse hemen)
  function hydrated(el) {
    if (HYD || !(window.__NEXT_DATA__ || document.getElementById('__NEXT_DATA__') || document.getElementById('__next'))) return true;
    var ks = Object.keys(el);
    for (var i = 0; i < ks.length; i++) if (/^__react(Fiber|InternalInstance|Props)\$/.test(ks[i])) return true;
    return false;
  }
  function whenHydrated(el, cb) {
    if (HYD || hydrated(el) && !document.getElementById('__next')) { HYD = true; return cb(); }
    var t0 = Date.now(), seen = 0;
    (function poll() {
      if (!el.isConnected || Date.now() - t0 > 8000) { HYD = true; return cb(); }
      // Canlandığı görüldükten sonra React'in işi bitirmesi için kısa bir süre daha bekle
      if (hydrated(el)) { if (!seen) seen = Date.now(); else if (Date.now() - seen > 120) { HYD = true; return cb(); } }
      setTimeout(poll, 40);
    })();
  }

  var DCSS = [
    ':host{all:initial;display:block;font-family:inherit}',
    '*{box-sizing:border-box;margin:0;padding:0;font-family:inherit}',
    'a{color:inherit;text-decoration:none}',
    '.bar{--ac:var(--uac,#d7372f);--ink:#1d2a23;display:flex;align-items:center;justify-content:center;gap:2px;height:100%;min-height:44px;white-space:nowrap;--fs:15px;--px:13px}',
    '.bar.s1{--fs:14px;--px:11px}.bar.s2{--fs:13.5px;--px:9px}.bar.s3{--fs:12.5px;--px:7px}.bar.s4{--fs:12px;--px:5px;gap:1px}.bar.s5{--fs:11.5px;--px:3px;gap:0}',
    // Hiçbir boyut sığmazsa soldan hizala: içerik iki yana taşıp ilk öğeyi logonun üstüne bindirmesin
    '.bar.ov{justify-content:flex-start;overflow:hidden}',
    '.ti{position:relative;display:flex;align-items:center;gap:5px;height:44px;padding:0 var(--px);font-size:var(--fs);font-weight:650;color:var(--ink);letter-spacing:.1px;border-radius:10px;transition:color .15s,background .15s}',
    '.ti svg{width:13px;height:13px;transform:rotate(90deg);opacity:.55;transition:transform .2s,opacity .2s}',
    '.ti::after{content:"";position:absolute;left:var(--px);right:var(--px);bottom:5px;height:2.5px;border-radius:2px;background:var(--ac);transform:scaleX(0);transition:transform .2s}',
    '.ti:hover,.ti.op,.ti.on{color:var(--ac)}',
    '.ti:hover::after,.ti.op::after,.ti.on::after{transform:scaleX(1)}',
    '.ti.op svg{transform:rotate(-90deg);opacity:1}',
    '.ti:focus-visible{outline:2px solid var(--ac);outline-offset:-2px}',
    // Açılan panel
    '.bd{position:fixed;left:0;right:0;bottom:0;top:var(--t,80px);background:rgba(16,24,20,.22);opacity:0;pointer-events:none;transition:opacity .18s}',
    '.mg{position:fixed;left:0;right:0;top:var(--t,80px);background:#fff;border-top:1px solid #eceeed;box-shadow:0 18px 40px rgba(16,24,20,.16);opacity:0;transform:translateY(-6px);pointer-events:none;transition:opacity .16s,transform .16s;max-height:calc(100vh - var(--t,80px) - 24px);overflow-y:auto}',
    '.on .bd{opacity:1;pointer-events:auto}.on .mg{opacity:1;transform:none;pointer-events:auto}',
    '.in{--ac:var(--uac,#d7372f);--ink:#1d2a23;--mu:#6b756f;max-width:1240px;margin:0 auto;padding:26px 32px 30px;display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:36px;color:var(--ink)}',
    '.in.nos{grid-template-columns:minmax(0,1fr)}',
    '.hd{display:flex;align-items:baseline;gap:12px;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid #eceeed}',
    '.hd b{font-size:20px;font-weight:800}',
    '.hd a{margin-left:auto;font-size:13.5px;font-weight:700;color:var(--ac);display:flex;align-items:center;gap:4px}',
    '.hd a svg{width:14px;height:14px}.hd a:hover{text-decoration:underline}',
    '.cols{columns:3 190px;column-gap:28px}',
    '.grp{break-inside:avoid;padding:2px 0 14px}',
    '.g{display:block;font-size:14.5px;font-weight:750;line-height:1.3;padding:5px 0}',
    '.g:hover{color:var(--ac)}',
    '.s{display:block;font-size:13.5px;line-height:1.35;color:#4a554f;padding:4px 0 4px 12px;border-left:2px solid #eceeed}',
    '.s:hover{color:var(--ac);border-left-color:var(--ac)}',
    '.side{background:#f6f8f6;border-radius:16px;padding:16px;align-self:start}',
    '.side .h{font-size:12.5px;font-weight:800;letter-spacing:.6px;text-transform:uppercase;color:var(--mu);margin-bottom:8px}',
    '.pr{display:flex;align-items:center;gap:12px;padding:8px;margin:0 -8px;border-radius:12px}',
    '.pr:hover{background:#fff}',
    '.pr i{width:58px;height:58px;flex:none;border-radius:12px;background:#fff;border:1px solid #eceeed;display:grid;place-items:center;overflow:hidden}',
    '.pr img{width:100%;height:100%;object-fit:contain;padding:3px}',
    '.pr span{min-width:0;flex:1}',
    '.pr em{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-style:normal;font-size:13px;font-weight:600;line-height:1.3}',
    '.pr b{display:block;margin-top:3px;font-size:14px;font-weight:800;color:var(--ac)}',
    '.pr s{font-size:12px;font-weight:500;color:var(--mu);margin-left:6px}',
    '.all{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:10px;height:40px;border-radius:12px;background:var(--ac);color:#fff;font-size:13.5px;font-weight:700}',
    '.all:hover{filter:brightness(1.07)}.all svg{width:14px;height:14px}'
  ].join('');

  function dmCat(s) { for (var i = 0; DN && i < DN.cats.length; i++) if (DN.cats[i].s === s) return DN.cats[i]; return null; }
  function dmHref(s) { return (DN && DN.hrefs[s]) || url(s); }
  function megaHtml(c) {
    var all = '<a href="' + esc(dmHref(c.s)) + '" data-n="' + esc(c.n) + '">Tümünü gör' + I.right + '</a>';
    var cols = c.k.map(function (k) {
      return '<div class="grp"><a class="g" href="' + esc(dmHref(k.s)) + '" data-n="' + esc(k.n) + '">' + esc(k.n) + '</a>' +
        k.k.map(function (g) { return '<a class="s" href="' + esc(dmHref(g.s)) + '" data-n="' + esc(g.n) + '">' + esc(g.n) + '</a>'; }).join('') + '</div>';
    }).join('');
    var side = c.p.length ? '<aside class="side"><div class="h">Çok satanlar</div>' + c.p.map(function (p) {
      return '<a class="pr" href="' + esc(url(p.s)) + '" data-n="' + esc(p.n) + '"><i>' + (p.i ? '<img loading="lazy" alt="" src="' + esc(p.i) + '">' : I.sprout) + '</i>' +
        '<span><em>' + esc(p.n) + '</em><b>' + tl(p.p) + (p.o ? '<s>' + tl(p.o) + '</s>' : '') + '</b></span></a>';
    }).join('') + '<a class="all" href="' + esc(dmHref(c.s)) + '" data-n="' + esc(c.n) + '">Tüm ' + esc(c.n) + I.right + '</a></aside>' : '';
    // config.json > desktopMenu.ozel["Kategori"]: kategorinin başında öne çıkan bağlantı (örn. Kendi Seranı Tasarla)
    var oz = ((dmCfgObj().ozel || {})[c.n] || []).map(function (o) {
      return '<a href="' + esc(o.tasarla != null ? '#tasarla=' + o.tasarla : dmHref(o.s)) + '" data-n="' + esc(o.ad) + '" style="display:flex;align-items:center;gap:12px;margin:0 0 14px;padding:12px 14px;border-radius:12px;background:#eef6ef;border:1px solid #cfe3d3;color:#1d4d2b;text-decoration:none">' +
        '<span style="flex:none;width:34px;height:34px;border-radius:9px;background:#1f6b3a;display:grid;place-items:center"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><path d="M3 20V11l9-7 9 7v9z"/><path d="M3 11h18M12 4v16"/></svg></span>' +
        '<span><b style="display:block;font-size:14.5px">' + esc(o.ad) + '</b>' + (o.alt ? '<small style="display:block;font-size:12.5px;color:#4a6a52">' + esc(o.alt) + '</small>' : '') + '</span></a>';
    }).join('');
    return '<div class="in' + (side ? '' : ' nos') + '"><div><div class="hd"><b>' + esc(c.n) + '</b>' + all + '</div>' + oz +
      (cols ? '<div class="cols">' + cols + '</div>' : '') + '</div>' + side + '</div>';
  }

  // Çubuğu kutusuna sığdır: önce yazıyı ve boşlukları kademeli küçült (s1..s5); yine sığmıyorsa soldan hizala (içerik
  // logonun altına taşmasın) ve sığmayan son öğeleri (önce Blog/İletişim gibi ek bağlantılar) gizle.
  // 1180-1366 px dizüstü genişliklerinde s3 bile yetmeyip ilk öğenin logonun üstüne binmesi bunun yokluğundandı.
  function fitBar(bar, w) {
    var cls = ['', 's1', 's2', 's3', 's4', 's5'], i;
    for (i = 0; i < cls.length; i++) {
      bar.className = 'bar ' + cls[i];
      if (bar.scrollWidth <= w() + 1) return;
    }
    bar.className = 'bar s5 ov';
    var tis = bar.querySelectorAll('.ti');
    for (i = tis.length - 1; i > 3 && bar.scrollWidth > w() + 1; i--) tis[i].style.display = 'none';
  }
  function dmFit() { fitBar(DN.bar, function () { return DN.host.clientWidth; }); }
  function dmTop() {
    var r = (DN.row && DN.row.closest && DN.row.closest('header')) || DN.row || DN.host;
    var b = Math.max(r.getBoundingClientRect().bottom, DN.host.getBoundingClientRect().bottom);
    DN.mwrap.style.setProperty('--t', Math.max(0, Math.round(b)) + 'px');
  }
  function dmOpen(s) {
    clearTimeout(DN.tc);
    var c = dmCat(s);
    if (!c || !c.k.length) return dmClose();
    if (DN.cur !== s) {
      DN.cur = s;
      DN.mg.innerHTML = megaHtml(c);
      DN.mg.scrollTop = 0;
    }
    [].forEach.call(DN.bar.querySelectorAll('.ti'), function (a) { a.classList.toggle('op', a.getAttribute('data-s') === s); });
    dmTop();
    DN.mwrap.classList.add('on');
  }
  // Sayfa yenilenmeden geçildiğinde çubukta bulunulan kategoriyi güncelle
  function dmActive() {
    if (!DN || !DM) return;
    var act = DM.up[slugOf(location.href)] || '';
    [].forEach.call(DN.bar.querySelectorAll('.ti'), function (a) { a.classList.toggle('on', !!act && a.getAttribute('data-s') === act); });
  }
  function dmClose() {
    clearTimeout(DN.to);
    clearTimeout(DN.tc);
    DN.cur = null;
    DN.mwrap.classList.remove('on');
    [].forEach.call(DN.bar.querySelectorAll('.ti.op'), function (a) { a.classList.remove('op'); });
  }
  function dmLater() { clearTimeout(DN.to); clearTimeout(DN.tc); DN.tc = setTimeout(dmClose, 220); }

  function unmountNav() {
    if (!DN) return;
    try { dmClose(); } catch (e) {}
    DN.nav.removeAttribute('data-ua-nav');
    if (DN.host.parentNode) DN.host.parentNode.removeChild(DN.host);
    if (DN.mhost.parentNode) DN.mhost.parentNode.removeChild(DN.mhost);
    DN = null;
  }
  function mountNav() {
    if (DN || DM_WAIT || !dmenuOn()) return;
    var f;
    try { f = findNav(DM); } catch (e) { f = null; }
    if (!f) return;
    preHide(f.nav);
    DM_WAIT = true;
    var ghost = null;
    if (!HYD) try { ghost = dmGhost(f); } catch (e) {}
    whenHydrated(f.nav, function () {
      DM_WAIT = false;
      if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
      if (DN || !dmenuOn()) return;
      var g;
      try { g = f.nav.isConnected ? findNav(DM) : null; } catch (e) { g = null; }
      if (g) buildNav(g); else clearPre();
    });
  }
  function barHtml(f) {
    var active = DM.up[slugOf(location.href)] || '';
    return '<style>' + DCSS + '</style><nav class="bar" aria-label="Kategoriler">' + f.cats.map(function (c) {
      var has = c.k.length > 0;
      return '<a class="ti' + (c.s === active ? ' on' : '') + '" href="' + esc(f.hrefs[c.s] || url(c.s)) + '" data-s="' + esc(c.s) + '" data-n="' + esc(c.n) + '"' +
        (has ? ' aria-haspopup="true"' : '') + '>' + esc(c.l) + (has ? I.right : '') + '</a>';
    }).join('') + f.extra.map(function (x) {
      return '<a class="ti" href="' + esc(x.href) + '" data-n="' + esc(x.t) + '">' + esc(x.t) + '</a>';
    }).join('') + '</nav>';
  }
  // ikas sayfayı canlandırana kadar menünün yeri boş kalmasın: aynı çubuğun geçici bir kopyası tam üstünde durur
  // (sayfanın dışında, React'in alanına dokunmadan); asıl menü yerleşince kaldırılır
  function dmGhost(f) {
    var r = f.nav.getBoundingClientRect(), w = Math.max(f.w0, f.space.w - 24), fixed = false;
    for (var pe = f.nav; pe && pe !== document.body; pe = pe.parentElement) if (getComputedStyle(pe).position === 'fixed') { fixed = true; break; }
    var left = f.w0 >= f.space.w - 24 ? r.left : f.space.l + 12;
    var g = document.createElement('div');
    g.id = 'ua-dnav-ghost';
    g.style.cssText = 'position:' + (fixed ? 'fixed' : 'absolute') + ';z-index:2147481000;top:' + (r.top + (fixed ? 0 : window.pageYOffset)) + 'px;left:' +
      (left + (fixed ? 0 : window.pageXOffset)) + 'px;width:' + w + 'px;height:' + Math.max(44, r.height) + 'px;font-family:' + getComputedStyle(f.nav).fontFamily;
    if (DM && DM.ac) g.style.setProperty('--uac', DM.ac);
    var gr = g.attachShadow ? g.attachShadow({ mode: 'open' }) : g;
    gr.innerHTML = barHtml(f);
    document.body.appendChild(g);
    fitBar(gr.querySelector('.bar'), function () { return w; });
    // Hizalama: kopyayı ikas menüsünün dikey ortasına koy; sayfa yüklenirken düzen kayarsa (görsel, yazı tipi) takip et
    var place = function () {
      var q = f.nav.getBoundingClientRect();
      g.style.top = (q.top + (fixed ? 0 : window.pageYOffset) + (q.height - g.offsetHeight) / 2) + 'px';
      if (left === r.left) g.style.left = (q.left + (fixed ? 0 : window.pageXOffset)) + 'px';
    };
    place();
    var k = 0;
    (function follow() { if (g.isConnected && f.nav.isConnected && ++k < 90) { place(); requestAnimationFrame(follow); } })();
    return g;
  }
  function buildNav(f) {
    var font = getComputedStyle(f.nav).fontFamily;
    var host = document.createElement('div');
    host.className = 'ua-dnav';
    host.style.cssText = 'display:block;flex:1 1 auto;min-width:0;list-style:none;align-self:stretch;width:' + Math.max(f.w0, f.space.w - 24) + 'px;max-width:100%;font-family:' + font;
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    root.innerHTML = barHtml(f);
    var mhost = document.createElement('div');
    mhost.id = 'ua-mega';
    mhost.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:2147482000;font-family:' + font;
    // Vurgu rengi (config > colors.accent; ikinci sitenin paleti) gölge DOM'a CSS değişkeniyle geçer
    if (DM && DM.ac) { host.style.setProperty('--uac', DM.ac); mhost.style.setProperty('--uac', DM.ac); }
    var mroot = mhost.attachShadow ? mhost.attachShadow({ mode: 'open' }) : mhost;
    mroot.innerHTML = '<style>' + DCSS + '</style><div class="mw"><div class="bd"></div><div class="mg" role="region" aria-label="Alt kategoriler"></div></div>';
    if (PRE && PRE !== f.nav) clearPre();
    f.nav.setAttribute('data-ua-nav', '');
    f.nav.appendChild(host);
    clearPre();
    document.body.appendChild(mhost);
    DN = { nav: f.nav, row: f.space.row, hrefs: f.hrefs, cats: f.cats, host: host, mhost: mhost, bar: root.querySelector('.bar'),
      mwrap: mroot.querySelector('.mw'), mg: mroot.querySelector('.mg'), cur: null };
    dmFit();
    var bar = DN.bar;
    bar.addEventListener('mouseover', function (e) {
      var a = e.target.closest && e.target.closest('.ti');
      if (!a) return;
      var s = a.getAttribute('data-s'), c = s && dmCat(s);
      clearTimeout(DN.to); clearTimeout(DN.tc);
      if (!c || !c.k.length) { DN.tc = setTimeout(dmClose, 120); return; }
      // Panel zaten açıksa hemen geç; değilse fare yanlışlıkla üzerinden geçerken açılmasın
      if (DN.cur) dmOpen(s); else DN.to = setTimeout(function () { dmOpen(s); }, 110);
    });
    bar.addEventListener('mouseleave', dmLater);
    bar.addEventListener('focusin', function (e) {
      var a = e.target.closest && e.target.closest('.ti'), s = a && a.getAttribute('data-s');
      if (s) dmOpen(s); else dmClose();
    });
    DN.mg.addEventListener('mouseenter', function () { clearTimeout(DN.tc); clearTimeout(DN.to); });
    DN.mg.addEventListener('mouseleave', dmLater);
    mroot.querySelector('.bd').addEventListener('mouseenter', dmLater);
    mroot.querySelector('.bd').addEventListener('click', dmClose);
    [bar, DN.mg].forEach(function (el) {
      el.addEventListener('click', function (e) {
        var a = e.target.closest && e.target.closest('a[data-n]');
        if (!a) return;
        track('menu-desktop', a.getAttribute('data-n'));
        if (a.className === 'pr') ev('c', slugOf(a.href)); else ev('m', a.getAttribute('data-n'));
        var t = spaTarget(e, a);
        if (t) { e.preventDefault(); dmClose(); routerPush(t); }
      });
      // Fare bir linkin üstüne gelince o sayfanın kodunu önceden indir
      el.addEventListener('mouseover', function (e) { var a = e.target.closest && e.target.closest('a[href]'); if (a) prefetchRoute(a.href); });
    });
    DN.mg.addEventListener('keydown', function (e) { if (e.key === 'Escape') { dmClose(); try { bar.querySelector('.ti.on, .ti').focus(); } catch (x) {} } });
  }
  // Ürün verisi gelince özeti yenile; değiştiyse menüyü aynı anda (arada ikas menüsü görünmeden) yeniden kur
  function dmRefresh() {
    var M = dmModel(), js = JSON.stringify(M);
    try { localStorage.setItem(DM_KEY, js); } catch (e) {}
    if (DM && JSON.stringify(DM) === js && DN) return;
    DM = M;
    if (M.off) { unmountNav(); clearPre(); return; }
    unmountNav();
    mountNav();
    if (!DN && !DM_WAIT) clearPre();
  }
  (function dmInit() {
    if (ds.dmenu === 'off' || OFFSITE || !wideScreen()) return;
    try { DM = JSON.parse(localStorage.getItem(DM_KEY) || 'null'); } catch (e) { DM = null; }
    if (DM && DM.v !== 1) DM = null;
    var started = false;
    var go = function () {
      if (started) return;
      started = true;
      try {
        if (DM) mountNav();
        else { var g = guessNav(); if (g) preHide(g); }
      } catch (e) {}
      // Menü özeti küçük menu.json'dan (~5 KB, öne çıkan ürünler sunucuda hazırlanmış) kurulur; 300 KB'lık ürün
      // verisi beklenmez. menu.json yoksa / eskiyse ürün verisine düşülür.
      loadLite().then(function () {
        if (DATA || (LITE && LITE.dmp)) return dmRefresh();
        DM_NEED = true;
        return load().then(dmRefresh);
      }).catch(function () { if (!DN) clearPre(); });
    };
    if (document.readyState !== 'loading') return go();
    document.addEventListener('DOMContentLoaded', go);
    // "async" etiketle kod sayfa HTML'i bitmeden çalışabilir: başlıktaki menü oluşur oluşmaz devreye gir
    // (DOMContentLoaded sitenin büyük paketlerinin çalışmasını bekler; ikas menüsü o arada görünmesin)
    var n = 0;
    (function early() {
      if (started || document.readyState !== 'loading') return;
      try { if (document.body && (DM ? findNav(DM) : guessNav())) return go(); } catch (e) {}
      if (++n < 300) requestAnimationFrame(early);
    })();
  })();
  // Ekran boyutu değişince yeniden kur (masaüstünden çıkınca ikas menüsü geri gelir);
  // ikas başlığı yeniden çizerse (sayfa geçişi) menüyü tekrar yerleştir
  (function () {
    var t;
    window.addEventListener('resize', function () {
      if (!DM) return;
      clearTimeout(t);
      t = setTimeout(function () { unmountNav(); mountNav(); }, 250);
    });
    window.addEventListener('scroll', function () { if (DN && DN.cur) dmTop(); }, { passive: true });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && DN && DN.cur) dmClose(); });
    // ikas sayfa geçişinde başlığı yeniden çizer: bizim çubuk silinir ya da ikas'ın öğeleri geri gelir.
    // Kontrol: başlık aynı kaldıysa çubuk anında geri takılır (yeniden kurulmaz, titreme olmaz); başlık değiştiyse
    // yeni başlıkta kurulur. Sayfa geçişinden sonraki 5 sn boyunca 100 ms'de bir, sonra 1,5 sn'de bir bakılır.
    // Deneme sayacı her sayfa geçişinde sıfırlanır (önceden toplam 5 denemeden sonra menü kalıcı olarak düşüyordu).
    var check = function () {
      if (document.hidden || !DM) return;
      if (DN) {
        if (!DN.nav.isConnected) { unmountNav(); }
        else {
          if (!DN.host.isConnected || DN.host.parentNode !== DN.nav) DN.nav.appendChild(DN.host);
          if (!DN.nav.hasAttribute('data-ua-nav')) DN.nav.setAttribute('data-ua-nav', '');
          if (!DN.mhost.isConnected) document.body.appendChild(DN.mhost);
          // ikas aynı yere yeni bir menü daha çizdiyse (eski kaldı ama görünen başka) yeni olana taşı
          var g = null;
          try { g = findNav(DM); } catch (e) {}
          if (g && g.nav !== DN.nav && !DN.nav.getBoundingClientRect().height) unmountNav();
        }
      }
      if (!DN && dmenuOn()) mountNav();
    };
    // Arka plan kontrolü hiç durmaz (1,5 sn'de bir, çok hafif); sık kontroller sadece sayfa geçişinden sonraki 15 sn
    setInterval(check, 1500);
    // Başlık değiştiği anda (aynı karede) yakala: sayfa değişikliklerinde sadece birkaç özellik kontrol edilir,
    // menü düşmüşse bir sonraki karede kontrol çalışır (ikas menüsü göz açıp kapayıncaya kadar bile görünmesin)
    var since = Date.now(), lastTry = 0, raf = 0;
    var lost = function () { return !DN ? dmenuOn() : !DN.host.isConnected || !DN.nav.isConnected || DN.host.parentNode !== DN.nav || !DN.nav.hasAttribute('data-ua-nav'); };
    if (window.MutationObserver && document.body) new MutationObserver(function () {
      if (raf || !DM || !lost()) return;
      // Menü yoksa ve kurulamıyorsa (başlık henüz hazır değil) yoğun sayfa değişikliklerinde en fazla 150 ms'de bir dene
      if (!DN && (Date.now() - since > 15000 || Date.now() - lastTry < 150)) return;
      raf = requestAnimationFrame(function () { raf = 0; lastTry = Date.now(); check(); });
    }).observe(document.body, { childList: true, subtree: true });
    var burst = function () {
      since = Date.now();
      var n = 0;
      (function f() { check(); if (++n < 80) setTimeout(f, 100); })();
    };
    ['pushState', 'replaceState'].forEach(function (m) {
      var o = history[m];
      if (typeof o !== 'function') return;
      history[m] = function () { var r = o.apply(this, arguments); if (DM) setTimeout(burst, 0); return r; };
    });
    window.addEventListener('popstate', function () { if (DM) setTimeout(burst, 0); });
  })();

  // Ctrl/Cmd+K ve "/" kısayolları (masaüstü)
  document.addEventListener('keydown', function (e) {
    if (isOpen) return;
    var typing = /input|textarea|select/i.test((document.activeElement || {}).tagName || '');
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); open(); }
  });

  // Açılış: "Ürün Bul" butonu sayfanın gövdesi oluşur oluşmaz kurulur (birkaç ms; ikas'ın betiklerinin ve banner'ların
  // bitmesi beklenmez — canlı sitede telefonda HTML hazır olması ~7 sn sürüyor). Menü verisi (~5 KB) hemen iner;
  // ana ekran, kategoriler, masaüstü menüsü ve ziyaretçi eğilimi kaydı onunla çalışır.
  // Ürün verisi (300 KB): bilgisayarda sayfa tamamen yüklendikten sonra boşta; telefonda sadece müşteri Ürün Bul'a /
  // menüye dokununca iner (Ürün Bul'u kullanmayan ziyaretçinin telefonu hiç yorulmaz).
  function prefetch(why) {
    if (prefetch.done) return;
    prefetch.done = true;
    load(why === 'idle' ? 'low' : '').catch(function () {});
  }
  // ---------------- Alt bilgi (footer) bağlantıları ----------------
  // ikas temasının alt bilgisindeki bağlantı sütunları (Kurumsal, Kategoriler …) gizlenir, yerine
  // config.json > footerMenu.columns sütunları konur (masaüstü ve telefon). İletişim kutusu, sosyal medya ve
  // kart logolarına dokunulmaz; kart logoları eşit kutulara alınır. Kapatmak: config.json > "footerMenu": false
  var FTC = null;
  function ftCss() {
    if (document.getElementById('ua-ft-css')) return;
    var st = document.createElement('style');
    st.id = 'ua-ft-css';
    // Eski sütunlar: işaretli olan ve (destekleyen tarayıcıda) bağlantı başlığı taşıyan tema ızgaraları gizlenir;
    // ikas ızgarayı yeniden çizip işareti silse bile :has kuralı geçerli kalır
    st.textContent = '[data-ua-ft]{display:none!important}' +
      '@supports selector(:has(a)){footer .grid.desktop-footer:has(p.footer-title):not(:has(.hasturk-footer-contact)),' +
      'footer .grid.mobile-footer:has(p.footer-title):not(:has(.hasturk-footer-contact)){display:none!important}}' +
      '.ua-ft-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px}' +
      '.ua-ft-g .footer-title{margin-bottom:14px}' +
      '.ua-ft-g .footer-title:after{content:"";display:block;width:28px;height:2px;background:#b5121b;margin-top:8px;border-radius:2px}' +
      '.ua-ft-g ul{list-style:none;margin:0;padding:0}.ua-ft-g li{margin:0 0 10px}' +
      '.ua-ft-g a{text-decoration:none}.ua-ft-g a:hover{color:#b5121b}' +
      '.ua-ft-m .ua-ft-g{grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 16px;margin:8px 0 24px}' +
      'footer .payment-cards-main>span{display:inline-flex!important;align-items:center;justify-content:center;width:52px;height:34px;' +
      'background:#fff;border:1px solid #e3e3e3;border-radius:6px;box-shadow:0 1px 2px rgba(0,0,0,.05);margin:0 0 0 8px!important}' +
      'footer .payment-cards-main>span img{width:38px!important;height:24px!important;object-fit:contain}';
    (document.head || document.documentElement).appendChild(st);
  }
  function ftHtml(cls) {
    var h = '<div class="ua-ft ' + cls + '"><div class="ua-ft-g">';
    (FTC.columns || []).forEach(function (c) {
      h += '<div><p class="footer-title">' + esc(c.t) + '</p><ul class="footer-links">';
      (c.links || []).forEach(function (l) { h += '<li><a href="' + esc(l[1]) + '">' + esc(l[0]) + '</a></li>'; });
      h += '</ul></div>';
    });
    return h + '</div></div>';
  }
  function ftKur() {
    if (OFFSITE) return;
    if (CFG && CFG.footerMenu === false) FTC = null;
    else if (CFG && CFG.footerMenu && CFG.footerMenu.columns) FTC = CFG.footerMenu;
    if (!FTC || ds.footer === 'off') return;
    var ft = document.querySelector('footer');
    if (!ft) return;
    ftCss();
    [['desktop-footer', 'ua-ft-d'], ['mobile-footer', 'ua-ft-m']].forEach(function (k) {
      var grid = [].filter.call(ft.querySelectorAll('.grid.' + k[0]), function (g) {
        return g.querySelector('p.footer-title') && !g.querySelector('.hasturk-footer-contact');
      })[0];
      if (!grid) return;
      if (!grid.hasAttribute('data-ua-ft')) grid.setAttribute('data-ua-ft', '');
      var nx = grid.nextElementSibling;
      if (nx && nx.className && String(nx.className).indexOf(k[1]) !== -1) return;
      var w = document.createElement('div');
      w.innerHTML = ftHtml(k[0] + ' ' + k[1]);
      grid.parentNode.insertBefore(w.firstChild, grid.nextSibling);
    });
  }
  // Mağaza dışı sayfada "Sepete ekle": seçilenler (aynı anda birden çok olabilir: birlikte al) adres ekiyle mağazaya taşınır
  // Mağaza dışı sayfada (blog) "Sepete ekle" ürünü bu tarayıcıda biriktirir (7 gün saklanır); müşteri okumaya devam eder.
  // "Sepete git" mağazanın sepet sayfasını ?ua-ekle=varyant:adet,… ile açar, mağaza hepsini kendi sepetine ekler.
  var OFF_KEY = 'ua-off-sepet';
  function offList() {
    try { var o = JSON.parse(localStorage.getItem(OFF_KEY) || 'null'); if (o && o.l && Date.now() - o.t < 7 * 864e5) return o.l; } catch (e) {}
    return [];
  }
  function offSave(l) {
    try { if (l.length) localStorage.setItem(OFF_KEY, JSON.stringify({ t: Date.now(), l: l })); else localStorage.removeItem(OFF_KEY); } catch (e) {}
    CART_N = l.reduce(function (a, x) { return a + x.n; }, 0);
    try { updateShip(); } catch (e) {}
  }
  // Mağazaya henüz gönderilmemiş adetler (g: gönderilen adet). Mağazaya giden her bağlantıya (İncele, ürün, Sepete git)
  // yalnız bunlar eklenir; böylece daha önce gönderilenler mağaza sepetine ikinci kez eklenmez.
  function offYeni(l) {
    return (l || offList()).filter(function (x) { return x.n > (x.g || 0); }).map(function (x) { return x.v + ':' + (x.n - (x.g || 0)); }).join(',');
  }
  function offGonderildi() {
    var l = offList(), t = Date.now();
    l.forEach(function (x) { if (x.n > (x.g || 0)) { x.g = x.n; x.gt = t; } });
    offSave(l);
  }
  function cartHref() {
    var u = pageHref(CFG.cartUrl || '/cart');
    if (!OFFSITE) return u;
    var yeni = offYeni();
    // Ana sayfaya gidilir (sepete ekleme işlevi orada hazır); mağaza yeni ürünleri ekleyip sepet sayfasını açar
    return yeni ? STORE + '/?ua-ekle=' + encodeURIComponent(yeni) + '&ua-git=sepet' : u;
  }
  if (OFFSITE) {
    // Mağazaya gönderilmiş satırlar 12 saat sonra listeden düşer (sipariş tamamlanmış sayılır)
    (function () { var l = offList(), t = Date.now(), k = l.filter(function (x) { return !(x.g >= x.n && x.gt && t - x.gt > 432e5); }); if (k.length !== l.length) offSave(k); })();
    CART_N = offList().reduce(function (a, x) { return a + x.n; }, 0);
    if (typeof window.UrunAramaSepet !== 'function') {
      window.UrunAramaSepet = function (vid, qty) {
        var l = offList(), n = Math.max(1, Math.min(99, +qty || 1)), f = null;
        for (var i = 0; i < l.length; i++) if (l[i].v === vid) f = l[i];
        if (f) f.n = Math.min(99, f.n + n); else if (l.length < 40) l.push({ v: vid, n: n }); else return Promise.reject('dolu');
        offSave(l);
        try { track('blog_sepet', vid); } catch (e) {}
        return Promise.resolve();
      };
    }
    var STORE_HOST = (function () { try { return new URL(STORE).host; } catch (e) { return ''; } })();
    document.addEventListener('click', function (e) {
      var pth = e.composedPath ? e.composedPath() : [], a = null, i;
      for (i = 0; i < pth.length && i < 14; i++) if (pth[i] && pth[i].tagName === 'A' && pth[i].href) { a = pth[i]; break; }
      // Blog kartındaki "Sepete ekle": tek seçenekli ürün blog sepetine girer, seçenekli üründe seçenek penceresi açılır
      var b = null;
      for (i = 0; i < pth.length && i < 14; i++) if (pth[i] && pth[i].getAttribute && pth[i].getAttribute('data-ua-ekle')) { b = pth[i]; break; }
      if (b) { e.preventDefault(); e.stopPropagation(); blogEkle(b.getAttribute('data-ua-ekle')); return; }
      if (!a) return;
      var href = String(a.href), host = '';
      try { host = new URL(href).host; } catch (x) {}
      // İşaretleme tıklama bittikten sonra: hemen yapılırsa Sepete git düğmesinin adresi (yeni ürün kalmadı diye) tıklama sırasında
      // düz sepet adresine döner ve yeni ürünler gönderilmez
      if (href.indexOf('ua-ekle=') !== -1) { try { track('magazaya_sepet', String(CART_N)); } catch (x) {} setTimeout(offGonderildi, 0); return; }
      // Mağazaya (ya da blogun sayaçlı /git/ yönlendirmesine) giden bağlantı: bekleyen ürünler de birlikte gider
      var magaza = host === STORE_HOST || (host === location.host && /^\/git\//.test(new URL(href).pathname));
      var yeni = magaza ? offYeni() : '';
      if (!yeni) return;
      var eski = a.getAttribute('href');
      a.setAttribute('href', href + (href.indexOf('?') < 0 ? '?' : '&') + 'ua-ekle=' + encodeURIComponent(yeni));
      setTimeout(offGonderildi, 0);
      try { track('magazaya_sepet_inceleme', yeni.split(',').length + ''); } catch (x) {}
      setTimeout(function () { try { a.setAttribute('href', eski); } catch (x) {} }, 400);
    }, true);
    window.addEventListener('pageshow', function () { offSave(offList()); });
  }
  // Blog sayfasındaki ürün kartından sepete ekleme (data-ua-ekle="ürün-adresi"): tek seçenekli ürün doğrudan blog
  // sepetine girer; seçenekli üründe Ürün Bul açılıp seçenek penceresi gösterilir
  function blogEkle(slug) {
    load('high').then(function () {
      var p = BY_SLUG[slug];
      if (!p) { location.href = url(slug); return; }
      if (!p.st) { ptoast('Bu ürün şu an stokta yok.', true, false, url(p.s), 'Ürüne git'); return; }
      track('blog_kart_ekle', p.n);
      var vs = (p.v || []).filter(function (v) { return v && v.id; });
      if (vs.length > 1 && !isOpen) open();
      openAdd(p.id, false);
    });
  }
  // Mağazada: başka sayfadan (blog) gelen ?ua-ekle=varyant:adet,… ürünleri sepete eklenir; ek adresten silinir
  function uaEkleGelen() {
    var m = /[?&]ua-ekle=([^&#]+)/.exec(location.search);
    if (OFFSITE || !m) return;
    var git = /[?&]ua-git=sepet/.test(location.search);
    try { history.replaceState(history.state, '', location.pathname + location.search.replace(/[?&](ua-ekle|ua-git)=[^&#]*/g, '').replace(/^&/, '?').replace(/^\?$/, '') + location.hash); } catch (e) {}
    var istek = decodeURIComponent(m[1]).split(',').map(function (x) { var k = x.split(':'); return { vid: k[0], n: Math.max(1, Math.min(99, parseInt(k[1], 10) || 1)) }; }).slice(0, 40);
    var bekle = function (i) { return new Promise(function (ok) { (function t(j) { if (typeof window.addToCart === 'function' || j > 40) ok(); else setTimeout(function () { t(j + 1); }, 250); })(0); }); };
    if (git) try { ptoast('Ürünleriniz sepete ekleniyor…'); } catch (e) {}
    // Sepetteki satır adedi (ikas sepet deposundan); okunamazsa null
    var adet = function (vid) { try { var cs = siteCartStore(), ln = cs && cs.cart ? lineOf(cs.cart, vid) : null; return cs && cs.cart ? (ln ? +ln.quantity || 0 : 0) : null; } catch (e) { return null; } };
    var tazele = function () { try { var cs = siteCartStore(), r = cs && cs.getCart(); return Promise.resolve(r).then(null, function () {}); } catch (e) { return Promise.resolve(); } };
    var bir = function (r) {
      var p = BY_VAR[r.vid];
      if (!p) { r.hata = 'urun-yok'; return Promise.resolve(false); }
      var v = (p.v || []).filter(function (x) { return x.id === r.vid; })[0] || { id: p.v1, p: p.p, d: p.d, st: p.st, name: '' };
      r.p = p;
      if (r.once == null) r.once = adet(r.vid);
      return addCore(p, v, r.n).then(function () { return true; }, function (e) {
        r.hata = String(e);
        // Yanıt geç geldiyse ürün yine de eklenmiş olabilir: sepeti yeniden okuyup bak, eklenmemişse bir kez daha dene
        return new Promise(function (ok) { setTimeout(ok, 1200); }).then(tazele).then(function () {
          var simdi = adet(r.vid);
          if (r.once != null && simdi != null && simdi >= r.once + r.n) return true;
          if (r.tekrar) return false;
          r.tekrar = 1;
          return bir(r);
        });
      });
    };
    // Müşterinin mağazada açık bir sepeti varsa site onu yükleyene kadar beklenir; yoksa ekleme yeni bir sepete düşer ve
    // sepet sayfası eski sepeti gösterir (yeni ürün kaybolmuş görünür)
    var sepetHazir = function () {
      return new Promise(function (ok) {
        var id = null, j = 0;
        try { id = localStorage.getItem('cartId'); } catch (e) {}
        if (!id) return ok();
        (function t() {
          var cs = siteCartStore();
          if (cs && cs.cart && (!cs.cart.id || cs.cart.id === id)) { CART_ID = cs.cart.id || id; return ok(); }
          if (cs && (j === 6 || j === 24)) try { var r = cs.getCart(); if (r && r.then) r.then(null, function () {}); } catch (e) {}
          if (++j > 48) return ok();
          setTimeout(t, 250);
        })();
      });
    };
    // Sepet sayfasına geçmeden önce sitenin sepet kimliğini kaydetmesi beklenir (en çok ~5 sn)
    var kimlikBekle = function () {
      return new Promise(function (ok) {
        var j = 0;
        (function t() {
          var id = null;
          try { id = localStorage.getItem('cartId'); } catch (e) {}
          if ((id && (!CART_ID || id === CART_ID)) || ++j > 25) return ok();
          setTimeout(t, 200);
        })();
      });
    };
    // Tanı kaydı (sepet sayfasında okunur; son aktarımın adımları)
    var iz = { bas: (function () { try { return localStorage.getItem('cartId'); } catch (e) { return null; } })(), adim: [] };
    var izYaz = function () { try { sessionStorage.setItem('ua-ekle-iz', JSON.stringify(iz)); } catch (e) {} };
    load('high').then(bekle).then(sepetHazir).then(function () {
      var cs0 = siteCartStore();
      iz.hazir = { win: typeof window.addToCart === 'function', depo: !!cs0, sepet: cs0 && cs0.cart ? cs0.cart.id || '?' : null, CART_ID: CART_ID };
      var zincir = Promise.resolve(), tamam = 0, ad = '', eksik = [];
      istek.forEach(function (r) {
        zincir = zincir.then(function () { return bir(r); }).then(function (ok) {
          var cs1 = siteCartStore();
          iz.adim.push({ v: r.vid.slice(0, 8), ok: ok, h: r.hata || '', CART_ID: CART_ID, depo: cs1 && cs1.cart ? cs1.cart.id : null, ls: (function () { try { return localStorage.getItem('cartId'); } catch (e) { return null; } })() });
          if (ok) { tamam++; ad = r.p.n; ev('a', r.p.s); }
          else { eksik.push(r); uaErr('ua-ekle eksik ' + r.vid + ' ' + (r.hata || '')); }
        });
      });
      return zincir.then(function () {
        track('magazaya_sepet_ok', tamam + '/' + istek.length);
        iz.son = { tamam: tamam, eksik: eksik.length }; izYaz();
        var es = eksik.filter(function (r) { return r.p; }).map(function (r) { return { n: r.p.n, s: r.p.s }; });
        if (es.length || eksik.length) try { sessionStorage.setItem('ua-ekle-eksik', JSON.stringify({ t: Date.now(), l: es, k: eksik.length })); } catch (e) {}
        if (tamam && git) { syncSiteCart(); return kimlikBekle().then(function () { setTimeout(function () { location.href = pageHref(CFG.cartUrl || '/cart'); }, 400); }); }
        if (eksik.length) return eksikGoster();
        if (tamam) { ptoast(tamam > 1 ? tamam + ' ürün sepetinize eklendi' : 'Sepetinize eklendi: ' + ad, false, true); syncSiteCart(); }
      });
    }).catch(function (e) { uaErr('ua-ekle ' + (e && e.message || e)); });
  }
  // Blogdan gelen ürünlerden eklenemeyen kaldıysa sepet sayfasında müşteriye adıyla söylenir (sessiz kaybolmasın)
  function eksikGoster() {
    var o = null;
    try { o = JSON.parse(sessionStorage.getItem('ua-ekle-eksik') || 'null'); sessionStorage.removeItem('ua-ekle-eksik'); } catch (e) {}
    if (!o || Date.now() - o.t > 120000 || !o.k) return;
    var l = o.l || [], ilk = l[0];
    var msg = o.k === 1 ? (ilk ? '"' + ilk.n + '" sepete eklenemedi (stokta kalmamış olabilir).' : '1 ürün sepete eklenemedi.')
      : o.k + ' ürün sepete eklenemedi' + (l.length ? ': ' + l.map(function (x) { return x.n; }).join(', ') : '') + '.';
    setTimeout(function () { ptoast(msg, true, false, ilk ? url(ilk.s) : '', 'Ürüne git'); }, 1200);
  }
  function boot() {
    if (boot.done) return;
    boot.done = true;
    // "Kendi Seranı Tasarla" yalnız tasarımın sepete eklendiği kişiselleştirilmiş üründür: sayfasına gelen müşteri seçenekleri
    // tek tek doldurmasın, doğrudan Kendin Tasarla aracına (sera) geçsin. ?kalsin=1 ile sayfa kontrol için açık kalır.
    if (!SITE_DIR && /^\/kendi-serani-tasarla\/?$/i.test(location.pathname) && !/[?&]kalsin=1/.test(location.search)) {
      try { track('tasarla_yonlendir', 'urun-sayfasi'); } catch (e) {}
      try { location.replace('/#tasarla=S'); return; } catch (e) {}
    }
    try { build(); }
    catch (e) {
      // Açılışta beklenmedik hata: kaydet, yarım kalan kutuyu kaldır ve 1 sn sonra bir kez daha kur
      uaErr('kurulum ' + (e && e.message || e));
      try { if (host && host.parentNode) host.parentNode.removeChild(host); } catch (x) {}
      host = null;
      setTimeout(function () { try { build(); } catch (e2) { uaErr('kurulum2 ' + (e2 && e2.message || e2)); } }, 1000);
    }
    try { uaYuk(); } catch (e) {}
    try { if (!OFFSITE) eksikGoster(); } catch (e) {}
    try { uaEkleGelen(); } catch (e) {}
    // Bekçi: site sayfa geçişinde ya da yeniden çizerken kutumuzu sayfadan silerse geri takılır (durum korunur)
    setInterval(function () {
      try { karKart(); } catch (e) {}
      try { ksKur(); } catch (e) {}
      try { ftKur(); } catch (e) {}
      try { tsKart(); } catch (e) {}
      try { ymKart(); } catch (e) {}
      try { if (TD.bagli) tdKur(); } catch (e) {}
      if (!host || host.isConnected || !document.body) return;
      document.body.appendChild(host);
      uaErr('kutu silinmisti, geri takildi');
    }, 2000);
    var tasHash = function () { try { var th = decodeURIComponent(location.hash || '').match(/#tasarla=([A-Za-z0-9_.~\-]*)/); if (th) { loadLite().then(function () { if (CFG.tasarla) tasarAc(th[1]); }); try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {} } } catch (e) {} };
    tasHash(); window.addEventListener('hashchange', tasHash);
    loadLite().then(function () { evPage(); try { karKart(); } catch (e) {} try { ksKur(); } catch (e) {} try { ftKur(); } catch (e) {} try { tsKart(); } catch (e) {} try { ymKart(); } catch (e) {} try { ppKur(); } catch (e) {} try { tdSayfa(); } catch (e) {} });
    var later = function () { setTimeout(function () { idle(function () { prefetch('idle'); }, 4000); }, 1500); };
    if (!wideScreen() || slowNet()) return;
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later);
  }
  if (document.body) boot();
  else {
    document.addEventListener('DOMContentLoaded', boot);
    (function waitBody() { if (document.body) boot(); else if (!boot.done) setTimeout(waitBody, 50); })();
  }

  // ---------------- Kategori sayfası: sol kategori ve filtre paneli ----------------
  // ikas kategori sayfasındaki (category-products-main) sade "Alt Kategoriler" listesinin yerine düzenli bir panel:
  // üst kategoriye dönüş, alt kategoriler (görselli bağlantı + ürün sayısı), fiyat / stok / marka / seçenek filtreleri.
  // ikas sayfa başına 20 ürün gösterdiği için filtre seçilince sonuçlar ürün verisinden (bütün sayfalar) çizilir;
  // filtreler temizlenince ikas'ın kendi listesi geri gelir. Telefonda ikas'ın "Filtrele" düğmesi aynı paneli alttan açar,
  // başlığın altına alt kategoriler kaydırmalı çipler olarak eklenir. Kapatmak: config.json > "categoryPage": false
  var KS = { path: null, c: null, f: {}, side: null, res: null, chips: null, sheet: null, shown: 24, tries: 0 };
  function ksOn() { return CFG.categoryPage !== false && ds.catpage !== 'off'; }
  function ksCat() {
    var s = decodeURIComponent(location.pathname).replace(/\/+$/, '').split('/').pop().toLowerCase(), cats = (SRC() || {}).cats || [];
    for (var i = 0; i < cats.length; i++) if (cats[i].s === s) return cats[i];
    return null;
  }
  function ksItems(c) {
    var set = {};
    (function add(id) { set[id] = 1; (KIDS[id] || []).forEach(function (k) { add(k.id); }); })(c.id);
    return DATA.items.filter(function (p) { return p.c.some(function (x) { return set[x]; }); });
  }
  function ksEmpty(o) { for (var k in o) if (o[k]) return false; return true; }
  function ksActive() { var f = KS.f; return !!(f.stok || f.min != null || f.max != null || !ksEmpty(f.pr || {}) || !ksEmpty(f.mk || {}) || f.sira); }
  function ksMatch(p) {
    var f = KS.f, pr = price(p);
    if (f.stok && !p.st) return false;
    if (f.min != null && pr < f.min) return false;
    if (f.max != null && pr > f.max) return false;
    if (!ksEmpty(f.pr || {}) && !ksRg().some(function (r, i) { return f.pr[i] && ksIn(r, pr); })) return false;
    if (!ksEmpty(f.mk || {}) && !f.mk[p.b || '']) return false;
    return true;
  }
  // Fiyat aralıkları (pazaryerlerindeki gibi işaretlenen basamaklar): sınırlar 1-1,5-2-2,5-3-4-5-7,5 basamaklarından seçilir,
  // her aralığa kabaca eşit sayıda ürün düşecek şekilde (en çok 6 aralık). Birden çok aralık birlikte seçilebilir.
  function ksRanges(items) {
    var ps = items.map(price).filter(function (x) { return x > 0; }).sort(function (a, b) { return a - b; });
    var n = ps.length, lad = [], m;
    if (n < 4) return [];
    for (m = 1; m <= 1e6; m *= 10) [1, 1.5, 2, 2.5, 3, 4, 5, 7.5].forEach(function (k) { lad.push(k * m); });
    var below = function (v) { var c = 0; while (c < n && ps[c] < v) c++; return c; };
    var bands = Math.min(6, Math.max(2, Math.round(n / 4))), hedef = n / bands, cuts = [], son = 0;
    for (var i = 0; i < lad.length && cuts.length < bands - 1; i++) {
      var v = lad[i], c = below(v);
      if (v <= ps[0] || v > ps[n - 1]) continue;
      if (c - son >= hedef * 0.8 && n - c >= Math.max(2, hedef * 0.5)) { cuts.push(v); son = c; }
    }
    if (!cuts.length) return [];
    var out = [], lo = 0;
    cuts.forEach(function (x) { out.push([lo, x]); lo = x; });
    out.push([lo, null]);
    return out;
  }
  function ksRg() { if (KS.rgFor !== KS.c.id) { KS.rg = ksRanges(ksItems(KS.c)); KS.rgFor = KS.c.id; } return KS.rg; }
  function ksIn(r, x) { return x >= r[0] && (r[1] == null || x < r[1]); }
  function ksN(x) { return tl(x).replace(/ TL$/, ''); }
  function ksRl(r) { return r[1] == null ? tl(r[0]) + ' ve üzeri' : ksN(r[0]) + ' – ' + tl(r[1]); }
  function ksMmL(a, b) { return a != null && b != null ? ksN(a) + ' – ' + tl(b) : a != null ? tl(a) + ' ve üzeri' : tl(b) + ' ve altı'; }
  function ksFacets(items) {
    var mk = {};
    items.forEach(function (p) { if (p.b) mk[p.b] = (mk[p.b] || 0) + 1; });
    var top = function (o, n) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a] || a.localeCompare(b, 'tr'); }).slice(0, n).map(function (k) { return [k, o[k]]; }); };
    return { mk: Object.keys(mk).length > 1 ? top(mk, 12) : [] };
  }
  var KCSS = [
    ':host{all:initial;display:block;font-family:inherit;color:#1f2a30;--k:var(--uac,' + '#2f8f3a' + ')}',
    '*{box-sizing:border-box;font-family:inherit}a{color:inherit;text-decoration:none}button{font:inherit;cursor:pointer;border:0;background:none;color:inherit}',
    '.ks{display:flex;flex-direction:column;gap:14px}',
    '.up{display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:#5b6b72}.up:hover{color:var(--k)}.up svg{width:14px;height:14px}',
    '.t{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#5b6b72;margin:2px 2px -6px}',
    '.sub{display:flex;flex-direction:column;gap:2px;border:1px solid #e6ece8;border-radius:14px;padding:6px;background:#fff}',
    '.it{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;font-size:13.5px;line-height:1.25;transition:background .12s}',
    '.it:hover{background:#f2f6f3}.it.on{background:#eaf5ec;color:#1d5e26;font-weight:700}',
    '.th{flex:none;width:34px;height:34px;border-radius:9px;background:#f4f6f5;overflow:hidden;display:grid;place-items:center}.th img{width:100%;height:100%;object-fit:contain}',
    '.nm{flex:1;min-width:0}.ct{flex:none;min-width:26px;text-align:center;font-size:11.5px;font-weight:700;color:#5b6b72;background:#f1f4f2;border-radius:10px;padding:2px 7px}.it.on .ct{background:#d4ecd8;color:#1d5e26}',
    '.fl{border:1px solid #e6ece8;border-radius:14px;padding:12px;background:#fff;display:flex;flex-direction:column;gap:14px}',
    '.fh{display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:700}.fh button{font-size:12.5px;font-weight:600;color:#c0392b}',
    '.sec b{display:block;font-size:13px;font-weight:700;margin-bottom:8px}',
    '.chips{display:flex;flex-wrap:wrap;gap:6px}.chip{padding:6px 10px;border-radius:16px;border:1.5px solid #dfe6e2;font-size:12.5px;font-weight:600;background:#fff}.chip.on{border-color:var(--k);background:#eaf5ec;color:#1d5e26}',
    '.mm{display:flex;align-items:center;gap:6px;margin-top:8px}.mm input{flex:1;width:0;min-width:0;height:34px;border:1.5px solid #dfe6e2;border-radius:9px;padding:0 8px;font:inherit;font-size:13px}.mm span{color:#9aa}',
    '.mm button{flex:none;width:34px;height:34px;border-radius:9px;background:#1f2a30;color:#fff;display:grid;place-items:center}.mm button svg{width:15px;height:15px}',
    '.ck{display:flex;align-items:center;gap:9px;padding:5px 0;font-size:13.5px;cursor:pointer}.ck input{width:17px;height:17px;accent-color:var(--k);margin:0;flex:none}.ck small{margin-left:auto;color:#8a989e;font-size:12px}',
    '.ld{font-size:13px;color:#7a8a90}',
    // Sonuçlar
    '.rh{display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between;margin:0 0 14px}.rh b{font-size:15px}.rh b small{font-weight:500;color:#6b7b80;margin-left:6px}',
    '.rh select{height:36px;border:1.5px solid #dfe6e2;border-radius:10px;padding:0 10px;font:inherit;font-size:13px;background:#fff}',
    '.rh .clr{height:36px;padding:0 12px;border-radius:10px;background:#f3f5f4;font-size:13px;font-weight:600}',
    '.af{display:flex;flex-wrap:wrap;gap:6px;width:100%}.af button{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:14px;background:#eaf5ec;color:#1d5e26;font-size:12.5px;font-weight:600}',
    '.g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}@media(min-width:640px){.g{grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}}@media(min-width:1180px){.g{grid-template-columns:repeat(4,minmax(0,1fr))}}',
    '.pc{display:flex;flex-direction:column;border:1px solid #2faf01;border-radius:4px;padding:12px;background:#fff;min-width:0}',
    '.pi{position:relative;aspect-ratio:1/1;margin-bottom:10px}.pi img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}',
    '.pb{font-size:14px;font-weight:700}.pn{font-size:13.5px;line-height:1.4;margin-top:2px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;min-height:2.8em}',
    '.pp{margin-top:auto;padding-top:10px;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.pp b{font-size:16px;font-weight:800}.pp s{font-size:12.5px;color:#9aa4a8}.pp .oos{font-size:12px;color:#c0392b;font-weight:700}',
    '.go{display:flex;align-items:center;justify-content:center;height:40px;margin-top:10px;border:1.5px solid #1f2a30;font-size:13px;font-weight:700;letter-spacing:.04em}.go:hover{background:#1f2a30;color:#fff}',
    '.more{display:block;margin:18px auto 4px;height:42px;padding:0 22px;border-radius:21px;background:#f1f4f2;font-size:14px;font-weight:700}',
    '.none{padding:30px 10px;text-align:center;color:#6b7b80;font-size:14px}',
    // Telefon: alt kategori çipleri ve alttan açılan panel
    '.cr{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 0 4px}.cr::-webkit-scrollbar{display:none}',
    '.cr a{flex:none;display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px 0 4px;border-radius:18px;border:1.5px solid #e1e8e4;background:#fff;font-size:13px;font-weight:600;white-space:nowrap}',
    '.cr a.up2{padding:0 12px;color:#5b6b72}.cr a .th{width:28px;height:28px;border-radius:14px}.cr a.on{border-color:var(--k);background:#eaf5ec;color:#1d5e26}',
    '.bg{position:fixed;inset:0;background:rgba(10,24,20,.4);z-index:2147482995;display:flex;align-items:flex-end}',
    '.sh{width:100%;max-height:86vh;overflow-y:auto;background:#f7f9f8;border-radius:20px 20px 0 0;padding:14px 14px calc(14px + env(safe-area-inset-bottom,0px));animation:ku .2s ease-out}@keyframes ku{from{transform:translateY(30px);opacity:.6}}',
    '.shh{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;font-size:17px;font-weight:800}.shh button{width:36px;height:36px;border-radius:18px;background:#fff;font-size:20px;line-height:1}',
    '.shf{position:sticky;bottom:calc(-14px - env(safe-area-inset-bottom,0px));margin:14px -14px calc(-14px - env(safe-area-inset-bottom,0px));padding:12px 14px calc(12px + env(safe-area-inset-bottom,0px));background:#fff;border-top:1px solid #e6ece8;display:flex;gap:8px}',
    '.shf button{flex:1;height:46px;border-radius:23px;font-weight:800;font-size:14.5px}.shf .ok{background:var(--k);color:#fff}.shf .cl{flex:0 0 auto;padding:0 18px;background:#eef1ef}'
  ].join('');
  var KI = { up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>' };
  // Ürün sayısı: ikas'ın kendi listesindeki sayı (müşteri tıklayınca aynısını görür); yoksa bizim verimizdeki sayı
  function ksIkasCnt(df) {
    var o = {}, n = 0;
    [].forEach.call(df.querySelectorAll('.sub-categories-main > span'), function (sp) {
      var ad = fold((sp.firstChild && sp.firstChild.nodeValue || '').trim()), m = /\(\s*(\d+)\s*\)/.exec(sp.textContent || '');
      if (ad && m) { o[ad] = +m[1]; n++; }
    });
    return n ? o : null;
  }
  function ksK(k) { var v = KS.cnt && KS.cnt[fold(k.n)]; return v != null ? v : k.k; }
  function ksThumb(c) { var s = c.img ? imgSrc(c.img, 180) : ''; return '<span class="th">' + (s ? '<img loading="lazy" alt="" src="' + esc(s) + '">' : '') + '</span>'; }
  // Panel içeriği (masaüstü yan kutu ve telefon alt paneli aynı içeriği kullanır)
  function ksPanelHtml() {
    var c = KS.c, par = c.p && CATS_BY_ID[c.p], kids = visKids(c.id).filter(function (k) { return k.k > 0; });
    var list = kids.length ? kids : par ? visKids(par.id).filter(function (k) { return k.k > 0; }) : [];
    var h = '<div class="ks">' + (par ? '<a class="up" href="' + esc(url(par.s)) + '">' + KI.up + esc(par.n) + '</a>' : '') +
      (list.length ? '<div class="t">' + (kids.length ? 'Alt kategoriler' : esc(par.n)) + '</div>' : '');
    if (list.length) h += '<nav class="sub" aria-label="Alt kategoriler">' + list.slice().sort(function (a, b) { return a.n.localeCompare(b.n, 'tr'); }).map(function (k) {
      return '<a class="it' + (k.id === c.id ? ' on' : '') + '" href="' + esc(url(k.s)) + '">' + ksThumb(k) + '<span class="nm">' + esc(k.n) + '</span><span class="ct">' + ksK(k) + '</span></a>';
    }).join('') + '</nav>';
    h += '<div class="fl" data-fl="1">' + ksFilterHtml() + '</div></div>';
    return h;
  }
  function ksFilterHtml() {
    if (!DATA) return '<div class="fh">Filtrele</div><div class="ld">Filtreler hazırlanıyor…</div>';
    var items = ksItems(KS.c), fc = ksFacets(items), f = KS.f, rg = ksRg();
    var h = '<div class="fh">Filtrele' + (ksActive() ? '<button type="button" data-k="clr">Temizle</button>' : '') + '</div>';
    h += '<div class="sec"><b>Fiyat</b>' + rg.map(function (r, i) {
      var n = items.filter(function (p) { return ksIn(r, price(p)); }).length;
      return n ? '<label class="ck"><input type="checkbox" data-k="pr" data-v="' + i + '"' + ((f.pr || {})[i] ? ' checked' : '') + '>' + esc(ksRl(r)) + '<small>' + n + '</small></label>' : '';
    }).join('') + '<div class="mm"><input inputmode="numeric" placeholder="En az" aria-label="En az fiyat" data-k="min" value="' + (f.min != null ? f.min : '') + '"><span>–</span>' +
      '<input inputmode="numeric" placeholder="En çok" aria-label="En çok fiyat" data-k="max" value="' + (f.max != null ? f.max : '') + '">' +
      '<button type="button" data-k="mm" aria-label="Fiyatı uygula"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></button></div></div>';
    h += '<div class="sec"><label class="ck"><input type="checkbox" data-k="stok"' + (f.stok ? ' checked' : '') + '>Sadece stoktakiler</label></div>';
    if (fc.mk.length) h += '<div class="sec"><b>Marka</b>' + fc.mk.map(function (m) {
      return '<label class="ck"><input type="checkbox" data-k="mk" data-v="' + esc(m[0]) + '"' + ((f.mk || {})[m[0]] ? ' checked' : '') + '>' + esc(m[0]) + '<small>' + m[1] + '</small></label>';
    }).join('') + '</div>';
    return h;
  }
  function ksResults() {
    var all = ksItems(KS.c), f = KS.f, hits = all.filter(ksMatch);
    if (f.sira === 'ucuz') hits.sort(function (a, b) { return price(a) - price(b); });
    else if (f.sira === 'pahali') hits.sort(function (a, b) { return price(b) - price(a); });
    else hits.sort(function (a, b) { return (b.st ? 1 : 0) - (a.st ? 1 : 0) || (b.r || 0) - (a.r || 0); });
    var chips = [];
    ksRg().forEach(function (r, i) { if ((f.pr || {})[i]) chips.push(['pr:' + i, ksRl(r)]); });
    if (f.min != null || f.max != null) chips.push(['fiyat', ksMmL(f.min, f.max)]);
    if (f.stok) chips.push(['stok', 'Stoktakiler']);
    Object.keys(f.mk || {}).forEach(function (k) { if (f.mk[k]) chips.push(['mk:' + k, k]); });
    var h = '<div class="rh"><b>' + hits.length + ' ürün bulundu<small>' + esc(KS.c.n) + '</small></b><span style="display:flex;gap:8px">' +
      '<select data-k="sira" aria-label="Sırala"><option value="">Önerilen</option><option value="ucuz"' + (f.sira === 'ucuz' ? ' selected' : '') + '>Fiyat artan</option>' +
      '<option value="pahali"' + (f.sira === 'pahali' ? ' selected' : '') + '>Fiyat azalan</option></select><button type="button" class="clr" data-k="clr">Filtreleri temizle</button></span>' +
      (chips.length ? '<div class="af">' + chips.map(function (x) { return '<button type="button" data-k="rm" data-v="' + esc(x[0]) + '">' + esc(x[1]) + ' ✕</button>'; }).join('') + '</div>' : '') + '</div>';
    if (!hits.length) return h + '<div class="none">Bu filtrelere uyan ürün yok. Bir filtreyi kaldırmayı deneyin.</div>';
    h += '<div class="g">' + hits.slice(0, KS.shown).map(function (p) {
      var s = imgSrc(p.img, 360);
      return '<a class="pc" href="' + esc(url(p.s)) + '"><span class="pi">' + (s ? '<img loading="lazy" alt="' + esc(p.n) + '" src="' + esc(s) + '">' : '') + '</span>' +
        (p.b ? '<span class="pb">' + esc(p.b) + '</span>' : '') + '<span class="pn">' + esc(p.n) + '</span>' +
        '<span class="pp">' + (p.d != null ? '<b>' + tl(p.d) + '</b><s>' + tl(p.p) + '</s>' : '<b>' + tl(p.p) + '</b>') + (p.st ? '' : '<span class="oos">Tükendi</span>') + '</span>' +
        '<span class="go">İNCELE</span></a>';
    }).join('') + '</div>' + (hits.length > KS.shown ? '<button type="button" class="more" data-k="more">Daha fazla göster (' + (hits.length - KS.shown) + ')</button>' : '');
    return h;
  }
  // ikas'ın ürün listesi (ızgara + sayfa numaraları) — filtre açıkken gizlenir
  function ksIkasList() {
    var card = document.querySelector('.category-products-main div[data-id] > a[href]');
    var box = card && card.closest('.flex-1');
    return box || document.querySelector('.category-products-main .flex-1');
  }
  function ksMount(cls, where, before) {
    var h = document.createElement('div');
    h.className = cls;
    var r = h.attachShadow ? h.attachShadow({ mode: 'open' }) : h;
    r.innerHTML = '<style>' + KCSS + '</style><div class="in"></div>';
    if (DM && DM.ac) h.style.setProperty('--uac', DM.ac);
    if (before) where.parentNode.insertBefore(h, where); else where.appendChild(h);
    h.addEventListener('click', ksClick);
    r.addEventListener('change', ksChange); // change olayı gölge kökün dışına çıkmaz; köke takılır
    h.addEventListener('keydown', function (e) { var t = e.composedPath ? e.composedPath()[0] : e.target; if (e.key === 'Enter' && t && t.getAttribute && /^(min|max)$/.test(t.getAttribute('data-k') || '')) ksApplyMM(h); });
    return { host: h, root: r, in: r.querySelector('.in') };
  }
  function ksRender() {
    // Alt kategori listesi bir kez çizilir; filtre değişince yalnız filtre kutusu yenilenir (görseller yeniden yüklenmesin)
    [KS.side && KS.side.in, KS.sheet && KS.sheet.root.querySelector('.bd')].forEach(function (box) {
      if (!box) return;
      var fl = box.querySelector('[data-fl]');
      if (fl && box.getAttribute('data-c') === KS.c.id) fl.innerHTML = ksFilterHtml();
      else { box.innerHTML = ksPanelHtml(); box.setAttribute('data-c', KS.c.id); }
    });
    var list = ksIkasList();
    if (!list) return;
    var on = ksActive() && !!DATA;
    [].forEach.call(list.children, function (ch) { if (ch !== (KS.res && KS.res.host)) ch.style.display = on ? 'none' : ''; });
    // ikas'ın sıralama çubuğu filtreli sonuçları sıralamaz; filtre açıkken gizlenir (bizim sonuç başlığında sıralama var)
    var srt = document.querySelector('.category-products-main .desktop-sort-template');
    if (srt) srt.style.visibility = on ? 'hidden' : '';
    if (on) {
      if (!KS.res || !KS.res.host.isConnected) { KS.res = ksMount('ua-kres', list, false); list.insertBefore(KS.res.host, list.firstChild); }
      KS.res.host.style.display = '';
      KS.res.in.innerHTML = ksResults();
    } else if (KS.res) KS.res.host.style.display = 'none';
    if (KS.sheet) { var n = DATA ? ksItems(KS.c).filter(ksMatch).length : 0, ok = KS.sheet.root.querySelector('.ok'); if (ok) ok.textContent = 'Sonuçları göster (' + n + ')'; }
  }
  function ksSet(fn) { fn(KS.f); KS.shown = 24; ksRender(); if (ksActive()) track('kategori-filtre', KS.c.n); }
  function ksApplyMM(h) {
    var r = h.shadowRoot || h, num = function (k) { var v = (r.querySelector('[data-k="' + k + '"]') || {}).value; v = parseInt(String(v || '').replace(/\D/g, ''), 10); return isNaN(v) ? null : v; };
    var a = num('min'), b = num('max');
    ksSet(function (f) { f.min = a; f.max = b; });
  }
  function ksPath(e) { return e.composedPath ? e.composedPath() : [e.target]; }
  function ksClick(e) {
    var path = ksPath(e), el = null, a = null;
    for (var i = 0; i < path.length; i++) { var x = path[i]; if (!x || !x.getAttribute) continue; if (!el && x.getAttribute('data-k')) el = x; if (!a && x.tagName === 'A' && x.href) a = x; }
    if (el && el.tagName !== 'INPUT') {
      var k = el.getAttribute('data-k'), v = el.getAttribute('data-v');
      if (k === 'clr') ksSet(function (f) { for (var q in f) delete f[q]; });
      else if (k === 'mm') ksApplyMM(e.currentTarget);
      else if (k === 'more') { KS.shown += 24; ksRender(); }
      else if (k === 'rm') ksSet(function (f) { if (v === 'fiyat') { f.min = f.max = null; } else if (v === 'stok') f.stok = false; else { var p = v.split(':'), o = f[p[0]] || {}; delete o[p.slice(1).join(':')]; } });
      else if (k === 'shx') ksSheetClose();
      else if (k === 'ok') { ksSheetClose(); var l = ksIkasList(); if (l) l.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      return;
    }
    if (a) {
      track('kategori-panel', a.textContent.trim().slice(0, 60));
      var t = spaTarget(e, a);
      if (t) { e.preventDefault(); ksSheetClose(); routerPush(t); }
    }
  }
  function ksChange(e) {
    var t = ksPath(e)[0], k = t && t.getAttribute && t.getAttribute('data-k'), v = t && t.getAttribute('data-v');
    if (k === 'stok') ksSet(function (f) { f.stok = t.checked; });
    else if (k === 'mk' || k === 'pr') ksSet(function (f) { f[k] = f[k] || {}; if (t.checked) f[k][v] = 1; else delete f[k][v]; });
    else if (k === 'sira') ksSet(function (f) { f.sira = t.value; });
  }
  function ksSheetOpen() {
    if (KS.sheet) return;
    var h = document.createElement('div');
    h.className = 'ua-ksheet';
    var r = h.attachShadow ? h.attachShadow({ mode: 'open' }) : h;
    r.innerHTML = '<style>' + KCSS + '</style><div class="bg"><div class="sh" role="dialog" aria-label="Filtrele"><div class="shh">Kategoriler ve filtreler<button type="button" data-k="shx" aria-label="Kapat">×</button></div>' +
      '<div class="bd"></div><div class="shf"><button type="button" class="cl" data-k="clr">Temizle</button><button type="button" class="ok" data-k="ok">Sonuçları göster</button></div></div></div>';
    if (DM && DM.ac) h.style.setProperty('--uac', DM.ac);
    document.body.appendChild(h);
    r.querySelector('.bg').addEventListener('click', function (e) { if (e.target === e.currentTarget) ksSheetClose(); });
    h.addEventListener('click', ksClick);
    r.addEventListener('change', ksChange);
    KS.sheet = { host: h, root: r };
    if (!DATA) load('').then(ksRender, function () {});
    ksRender();
  }
  function ksSheetClose() { if (KS.sheet) { KS.sheet.host.remove(); KS.sheet = null; } }
  // ikas'ın telefondaki "Filtrele" düğmesi: kendi paneli yerine bizimki açılır
  document.addEventListener('click', function (e) {
    if (!KS.c || !ksOn()) return;
    var t = e.target, b = t && t.closest && t.closest('.mobil-filters');
    if (!b || !/Filtrele/i.test(b.textContent || '') || /Sırala/i.test(b.textContent || '') && !/^\s*Filtrele\s*$/i.test((t.closest('.mobil-filters.w-2\\/5') || t).textContent || '')) return;
    if (t.closest('.mobil-sorting-icon')) return;
    e.preventDefault(); e.stopPropagation();
    ksSheetOpen();
  }, true);
  function ksChips() {
    var c = KS.c, par = c.p && CATS_BY_ID[c.p], kids = visKids(c.id).filter(function (k) { return k.k > 0; });
    var list = kids.length ? kids : par ? visKids(par.id).filter(function (k) { return k.k > 0; }) : [];
    if (!list.length) return '';
    return '<div class="cr">' + (par ? '<a class="up2" href="' + esc(url(par.s)) + '">‹ ' + esc(par.n) + '</a>' : '') + list.slice().sort(function (a, b) { return a.n.localeCompare(b.n, 'tr'); }).map(function (k) {
      return '<a class="' + (k.id === c.id ? 'on' : '') + '" href="' + esc(url(k.s)) + '">' + ksThumb(k) + esc(k.n) + '</a>';
    }).join('') + '</div>';
  }
  // ---------------- Kendin Tasarla (galvaniz yapılar, 3B) ----------------
  // Araç Worker'daki tasarla/uygulama.js modülüdür; panelin "Kendin Tasarla" sekmesinde kendi gölge kökünde açılır (sayfa stilleri karışmaz).
  // config.json > tasarla.eslesme: [ürün adresinde geçen parça, araç türü ya da HG tasarım kodu] → o ürün sayfasında "Kendin tasarla" kartı.
  var TS = { api: null, yuk: null, kod: '', adres: '' };
  var TASAR_RE = / (tasarla|tasarim|tasarlayin|kendin (yap|tasarla|kur)|kendi seran|olcuye gore|ozel olcu|sera iskelet|seri iskelet|galvaniz (yapi|iskelet|sera|kumes|masa|kemer)|profil iskelet|kendim (yap|kur))/;
  function tasarModul(qf) {
    var E = (CFG.tasarla || {}).eslesme || [];
    for (var i = 0; i < E.length; i++) if (qf.indexOf(fold(E[i][0]).replace(/-/g, ' ')) !== -1) return E[i][1];
    return /sera/.test(qf) ? 'S' : /kumes|tavuk/.test(qf) ? 'J' : /masa|tezgah/.test(qf) ? 'D' : '';
  }
  function tasarAc(kod, adres) {
    if (OFFSITE) { track('tasarla_magaza', kod || '-'); location.href = STORE + '/#tasarla=' + encodeURIComponent(kod || ''); return; }
    TS.kod = kod || ''; TS.adres = adres || '';
    if (!isOpen) open('', 'tasar'); else setTab('tasar');
    if (TS.api && kod) { TS.api.ac(kod, TS.adres); setTimeout(function () { TS.api.yenile(); }, 60); }
    track('tasarla_ac', kod || '-');
  }
  function tasarKur() {
    if (OFFSITE) {
      $tasar.innerHTML = '<div class="tsy">Kendin Tasarla mağazamızda açılır: istediğiniz ölçüde 3B tasarlayın, fiyatı anında görün ve sepete ekleyin.<br><br>' +
        '<a href="' + esc(STORE + '/#tasarla=') + '" style="display:inline-block;padding:10px 16px;border-radius:10px;background:#1d6b3a;color:#fff;font-weight:700;text-decoration:none">Kendin Tasarla\'yı aç</a></div>';
      return;
    }
    if (TS.api) { setTimeout(function () { TS.api.yenile(); }, 60); return; }
    if (!$tasar.firstChild) $tasar.innerHTML = '<div class="tsy">3B tasarım aracı yükleniyor…</div>';
    if (TS.yuk) return;
    var three = window.THREE ? Promise.resolve() : new Promise(function (ok, no) { var sc = document.createElement('script'); sc.src = BASE + 'tasarla/three.min.js'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
    // Araç ES modülüdür; paket ES5 kaldığı için modül ayrı bir yükleyici betikle (type=module) açılır, o da window.__htTasarla'ya bırakır
    var modul = function () { return window.__htTasarla ? Promise.resolve(window.__htTasarla) : new Promise(function (ok, no) { var sc = document.createElement('script'); sc.type = 'module'; sc.src = BASE + 'tasarla/yukle.js';
      var bit = function () { window.removeEventListener('ht-tasarla', bit); window.__htTasarla ? ok(window.__htTasarla) : no(new Error('tasarla')); }; window.addEventListener('ht-tasarla', bit); sc.onerror = no; document.head.appendChild(sc); }); };
    TS.yuk = three.then(modul).then(function (m) {
      $tasar.innerHTML = '';
      var kab = document.createElement('div'); kab.style.cssText = 'height:100%'; $tasar.appendChild(kab);
      var kok = kab.attachShadow ? kab.attachShadow({ mode: 'open' }) : kab;
      TS.api = m.kur(kok, { gomulu: true, kod: TS.kod, adres: TS.adres, paylas: function (k) { return location.origin + '/#tasarla=' + encodeURIComponent(k); },
        // Sepete ekleme ikas'ın kendi işleviyle (tek ürün + seçenekler); Ürün Bul'un ekleme sayacı çift saymasın, sepet görünümü yenilensin
        ekle: function (istek) { WIN_OWN++; return Promise.resolve().then(function () { return window.addToCart(istek); }).then(function (x) { setTimeout(function () { WIN_OWN--; }, 400); return x; }, function (e) { setTimeout(function () { WIN_OWN--; }, 400); throw e; }); },
        whatsapp: String(CFG.whatsapp || '').replace(/\D/g, '') || undefined, olay: function (ad, v) { track(ad, v); },
        sepet: function (msj) { track(msj.ok ? 'tasarla_sepet' : 'tasarla_sepet_hata', msj.kod + ' ' + Math.round(msj.tutar || 0) + ' TL'); if (msj.ok) syncSiteCart(); } });
      setTimeout(function () { TS.api.yenile(); }, 80);
    }).catch(function (e) { TS.yuk = null; uaErr('tasarla ' + (e && e.message || e)); $tasar.innerHTML = '<div class="tsy">Tasarım aracı yüklenemedi. Lütfen sayfayı yenileyin.</div>'; });
  }
  // Galvaniz model sayfası: "Bu yapıyı ölçünüze göre tasarlayın" kartı (toprak karışımı kartıyla aynı yerde)
  function tsKart() {
    if (OFFSITE) return;
    var T = CFG.tasarla, sl = slugOf(location.href), var_ = document.getElementById('ua-tsk'), kod = '';
    if (T && !SITE_DIR && sl) { var E = T.eslesme || []; for (var i = 0; i < E.length; i++) if (sl.indexOf(E[i][0]) !== -1) { kod = E[i][1]; break; } }
    // Kategori: ürün verisinden ya da sayfadaki içerik yolundan (Galvaniz Modüler Yapılar > Bahçe Kemerleri)
    if (T && !SITE_DIR && sl && !kod && T.kategori) {
      var it = BY_SLUG[sl], adlar = [];
      if (it) (it.c || []).forEach(function (cid) { for (var t = CATS_BY_ID[cid]; t; t = CATS_BY_ID[t.p]) adlar.push(t.n); });
      else [].slice.call(document.querySelectorAll('a'), 0, 400).forEach(function (a) { var x = (a.textContent || '').trim(); if (x && x.length < 60) adlar.push(x); });
      for (var j = 0; j < adlar.length && !kod; j++) if (T.kategori[adlar[j]]) kod = T.kategori[adlar[j]];
    }
    if (!kod) { if (var_ && var_.parentNode) var_.parentNode.removeChild(var_); return; }
    if (var_ && var_.isConnected && var_.querySelector('button')) return;
    if (document.readyState !== 'complete') return;
    var yer = document.querySelector('.options-main'), fiyat = document.querySelector('.product-detail-page-detail-price-box');
    if (!yer && !fiyat) return;
    var c = CFG.colors || {}, pr = c.primary || '#0b5d73', prd = c.dark || '#07404f';
    var d = document.createElement('div');
    d.id = 'ua-tsk';
    d.innerHTML = '<style>#ua-tsk{box-sizing:border-box;margin:14px 0 18px;padding:14px;border:1.5px solid ' + pr + ';border-radius:14px;background:linear-gradient(135deg,#f1f8f3,#fff);font:inherit;color:#1f2a2e}' +
      '#ua-tsk *{box-sizing:border-box}#ua-tsk .u{display:flex;gap:12px;align-items:center}#ua-tsk .i{flex:0 0 46px;width:46px;height:46px;border-radius:12px;background:' + pr + ';display:grid;place-items:center}' +
      '#ua-tsk .i svg{width:26px;height:26px;stroke:#fff}#ua-tsk b{display:block;font-size:16px;line-height:1.3;color:' + prd + '}#ua-tsk p{margin:3px 0 0;font-size:13px;line-height:1.4;color:#4a5a60}' +
      '#ua-tsk button{height:44px;padding:0 16px;border:0;border-radius:10px;background:' + pr + ';color:#fff;font-weight:700;font-size:15px;cursor:pointer;white-space:nowrap;width:100%;margin-top:12px}#ua-tsk button:hover{background:' + prd + '}</style>' +
      '<div class="u"><span class="i">' + I.yapi + '</span><div><b>Ölçünüze göre tasarlayın</b><p>Bu yapıyı kendi ölçünüze göre 3B tasarlayın; kesim ve parça listesi hazır gelsin.</p></div></div>' +
      '<button type="button">Kendin tasarla</button>';
    d.querySelector('button').addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); tasarAc(kod, sl); });
    if (yer && yer.parentNode) yer.parentNode.insertBefore(d, yer); else fiyat.parentNode.insertBefore(d, fiyat.nextSibling);
  }
  // Müşteri yorumları: sera ve araç gölgeliği KATEGORİ sayfalarının altında, dört yorum yan yana (ürün sayfasında ve menüde yok).
  // Veri yorumlar.json (yorum metni değiştirilmez; yalnız ad + soyadın baş harfi gösterilir, il yok). "sayfalar": kategori adresleri.
  var YM = null, YM_ISTEK = false;
  function ymKart() {
    if (OFFSITE) return;
    var sl = slugOf(location.href), var_ = document.getElementById('ua-ym');
    if (!sl || (YM && (YM.sayfalar || []).indexOf(sl) === -1)) { if (var_ && var_.parentNode) var_.parentNode.removeChild(var_); return; }
    if (var_ && var_.isConnected && var_.firstChild) return;
    if (YM === null) {
      if (!YM_ISTEK) { YM_ISTEK = true; fetch(BASE + 'yorumlar.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) { YM = j && j.yorumlar ? j : { sayfalar: [], yorumlar: [] }; ymKart(); }, function () { YM = { sayfalar: [], yorumlar: [] }; }); }
      return;
    }
    var L = (YM.yorumlar || []).filter(function (y) { return y.yorum; });
    if (!L.length) return;
    if (document.readyState !== 'complete') return;
    // Kategori sayfasının ürün listesi (ksKur ile aynı ayrım: ikas aynı sınıfla boş bir kutu daha çizer)
    var main = null, ms = document.querySelectorAll('.category-products-main');
    for (var mi = 0; mi < ms.length && !main; mi++) if (ms[mi].querySelector('.desktop-filters,.mobil-filters-bg,div[data-id]')) main = ms[mi];
    if (!main || !main.parentNode) return;
    var c = CFG.colors || {}, pr = c.primary || '#0b5d73', prd = c.dark || '#07404f';
    var star = function (n) { var o = ''; for (var i = 1; i <= 5; i++) o += '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path fill="' + (i <= n ? '#f5a623' : '#d9dfe2') + '" d="M10 1.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6L10 15l-5.4 3 1.2-6L1.3 7.8l6.1-.7z"/></svg>'; return o; };
    var d = document.createElement('div');
    d.id = 'ua-ym';
    d.innerHTML = '<style>#ua-ym{box-sizing:border-box;clear:both;width:100%;max-width:1320px;margin:28px auto 32px;padding:0 16px;font:inherit;color:#1f2a2e}#ua-ym *{box-sizing:border-box}#ua-ym h2{margin:0 0 14px;font-size:22px;line-height:1.3;color:' + prd + '}' +
      '#ua-ym .l{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}' +
      '#ua-ym .k{border:1px solid #dfe7ea;border-radius:12px;background:#fff;overflow:hidden;display:flex;flex-direction:column}' +
      '#ua-ym .k img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;background:#eef3f4}#ua-ym .t{padding:12px 14px 14px;display:flex;flex-direction:column;flex:1}#ua-ym .s{display:flex;gap:2px;margin-bottom:6px}' +
      '#ua-ym p{margin:0 0 10px;font-size:14px;line-height:1.5;color:#2a373c;flex:1}#ua-ym .a{display:block;font-size:14px;font-weight:700;color:#1f2a2e}#ua-ym .u{display:block;font-size:13px;color:' + pr + '}' +
      '@media(max-width:1000px){#ua-ym .l{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
      '@media(max-width:560px){#ua-ym .l{display:flex;overflow-x:auto;scroll-snap-type:x proximity;padding-bottom:6px}#ua-ym .k{flex:0 0 82%;scroll-snap-align:start}}</style>' +
      '<h2>Müşteri yorumları</h2><div class="l">' + L.map(function (y) {
        return '<div class="k">' + (y.foto ? '<img src="' + esc(/^https?:/.test(y.foto) ? y.foto : BASE + y.foto) + '" alt="' + esc(y.alt || 'Müşteri fotoğrafı') + '" loading="lazy" width="320" height="320">' : '') +
          '<div class="t"><div class="s" aria-label="' + (y.yildiz || 5) + ' yıldız">' + star(y.yildiz || 5) + '</div><p>' + esc(y.yorum) + '</p><span class="a">' + esc(y.ad) + '</span>' + (y.urun ? '<span class="u">' + esc(y.urun) + '</span>' : '') + '</div></div>';
      }).join('') + '</div>';
    main.parentNode.insertBefore(d, main.nextSibling);
  }
  function ksKur() {
    if (OFFSITE) return;
    if (!ksOn() || !document.body) return;
    // ikas sayfada aynı sınıfla boş bir kutu daha çiziyor (menü çekmecesi): filtreleri/ürünleri içeren alınır
    var main = null, ms = document.querySelectorAll('.category-products-main');
    for (var mi = 0; mi < ms.length && !main; mi++) if (ms[mi].querySelector('.desktop-filters,.mobil-filters-bg,div[data-id]')) main = ms[mi];
    var c = main && ksCat();
    if (KS.path !== location.pathname) {
      KS.path = location.pathname; KS.f = {}; KS.shown = 24; KS.tries = 0; ksSheetClose();
      [KS.side, KS.res, KS.chips].forEach(function (m) { if (m && m.host) m.host.remove(); });
      KS.side = KS.res = KS.chips = null; KS.c = null; KS.cnt = null;
    }
    if (!c) { if (main && ++KS.tries < 20) setTimeout(ksKur, 300); return; }
    var yeni = KS.c !== c;
    KS.c = c;
    var df = main.querySelector('.desktop-filters');
    // ikas sayfayı yeniden çizerse kendi listesi geri gelebilir: her turda gizlenir
    if (df) [].forEach.call(df.children, function (ch) { if (!KS.side || ch !== KS.side.host) ch.style.display = 'none'; });
    if (df && !KS.cnt) KS.cnt = ksIkasCnt(df);
    if (df && (!KS.side || !KS.side.host.isConnected)) {
      KS.side = ksMount('ua-kside', df, false); yeni = true;
      KS.side.host.style.cssText = 'display:block;position:sticky;top:96px;max-height:calc(100vh - 110px);overflow-y:auto;scrollbar-width:thin;padding-bottom:84px;box-sizing:border-box';
      if (wideScreen() && !DATA) load('').then(ksRender, function () {});
    }
    var mb = main.querySelector('.mobil-filters-bg');
    if (mb && !wideScreen() && (!KS.chips || !KS.chips.host.isConnected)) {
      var html = ksChips();
      if (html) { KS.chips = ksMount('ua-kchips', mb, true); KS.chips.host.style.cssText = 'display:block;margin:0 16px 10px;min-width:0;max-width:calc(100% - 32px);align-self:stretch;overflow:hidden'; KS.chips.in.innerHTML = html; }
    }
    // Bekçi her 2 sn'de bir buraya gelir: panel yalnız yeni kurulunca, veri gelince ya da sonuç kutusu silinince
    // yeniden çizilir (aksi hâlde müşterinin yazdığı fiyat ya da tıkladığı kutu her turda silinirdi)
    if (yeni || KS.dv !== !!DATA || (ksActive() && KS.res && !KS.res.host.isConnected)) { KS.dv = !!DATA; ksRender(); }
  }

  // Menüye "#hacim-hesapla" veya "#urun-ara" bağlantısı eklenerek açılabilir
  function fromHash() {
    var h = location.hash;
    if (h !== '#hacim-hesapla' && h !== '#urun-ara') return;
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
    var go = function () { open('', h === '#hacim-hesapla' ? 'calc' : 'home'); };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  }
  // #ua-debug: telefonda öğrenilen ikas arama butonu/penceresini gösterir ve kopyalar (config.json'a eklemek için)
  function debugHash() {
    if (location.hash !== '#ua-debug') return;
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
    var show = function () {
      var alog = []; try { alog = JSON.parse(localStorage.getItem('ua-addlog') || '[]'); } catch (e) {}
      // Hız bilgisi: kod sayfa açılışından kaç ms sonra çalıştı, HTML ve tüm sayfa ne zaman hazır oldu, etiket türü
      var nav = (window.performance && performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
      var hiz = { kodCalisti: T_EXEC, htmlHazir: Math.round(nav.domContentLoadedEventEnd || 0), tamYuklendi: Math.round(nav.loadEventEnd || 0),
        etiket: script ? (script.async ? 'async' : script.defer ? 'defer' : 'normal') : '?', baglanti: (navigator.connection || {}).effectiveType || '?', next: !!(window.next && window.next.router) };
      window.prompt('Bu metni kopyalayıp gönderin:', JSON.stringify({ hiz: hiz, trig: learned, ovl: ovl, menu: menuLearned, ekleme: alog }));
    };
    // Sayfa tamamen yüklendikten sonra göster (süreler dolu gelsin)
    if (document.readyState === 'complete') setTimeout(show, 300); else window.addEventListener('load', function () { setTimeout(show, 300); });
  }

  window.addEventListener('hashchange', debugHash);
  debugHash();
  window.addEventListener('hashchange', fromHash);
  fromHash();

  // ikas'ın arama sonuç sayfasına bir şekilde gelinirse (eski bağlantı, Google vb.) bizim paneli o aramayla aç
  (function fromSearchPage() {
    if (!/^\/(search|arama)\/?$/i.test(location.pathname) || ds.searchPage === 'off') return;
    var m = location.search.match(/[?&](q|s|query|keyword)=([^&]*)/);
    var q = m ? decodeURIComponent(m[2].replace(/\+/g, ' ')) : '';
    var go = function () { open(q); };
    if (document.body) setTimeout(go, 0); else document.addEventListener('DOMContentLoaded', go);
  })();

  window.addEventListener('error', function (e) {
    var f = String((e && e.filename) || '');
    if (f.indexOf('pm-search') !== -1) uaErr('js ' + (e.message || '') + ' @' + (e.lineno || 0));
  });

  // ---------------- Tarım Dünyası ana sayfası (config.tarim.json > anaSayfa) ----------------
  // Yalnız Tarım Dünyası'nın ana sayfasında (data-site="tarim", adres "/") çizilir; HasTürk'te hiçbir şey yapmaz.
  // Düzen: slayt, kategori kutuları, öne çıkan + Bilge Bey + karışım, güven şeridi, ürün rafları, üç adım, kategori listesi.
  // Sitenin kendi ana sayfa içeriği (<main>) gizlenir, silinmez: ?td-eski=1 ile ya da config'de aktif:false ile geri gelir.
  // Ürünler adresle verilir (stoksuz / olmayan atlanır); fiyatlar canlı veriden gelir. İçerik tamamen config'dedir.
  var TD = { el: null, bagli: false, idx: null, slayt: 0, zaman: 0 };
  function tdAyar() { var a = CFG && CFG.anaSayfa; return SITE_DIR && !OFFSITE && a && a.aktif !== false ? a : null; }
  function tdAnaMi() { return location.pathname.replace(/\/+$/, '') === '' && !/[?&]td-eski=1/.test(location.search); }
  function tdKaldir() {
    if (TD.zaman) { clearInterval(TD.zaman); TD.zaman = 0; }
    if (TD.el && TD.el.parentNode) TD.el.parentNode.removeChild(TD.el);
    TD.el = null;
    document.documentElement.classList.remove('tdh-on');
  }
  function tdUrun(slug) {
    if (!DATA) return null;
    if (!TD.idx) { TD.idx = {}; DATA.items.forEach(function (p) { TD.idx[p.s] = p; }); }
    var p = TD.idx[slug];
    return p && p.st ? p : null;
  }
  function tdLink(h) { return esc(pageHref(h || '/')); }
  function tdKampanya(a) {
    var k = a.kampanya, t = Date.now();
    return k && t >= Date.parse(k.baslangic) && t <= Date.parse(k.bitis) ? k : null;
  }
  function tdKat(slug) {
    if (!DATA) return null;
    for (var i = 0; i < DATA.cats.length; i++) if (DATA.cats[i].s === slug) return DATA.cats[i];
    return null;
  }
  var TD_OK = '<svg class="tdh-ok" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  var TD_IK = {
    kargo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 6h12v10H2zM14 9h4l3 3v4h-7M6.5 19a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6zM17.5 19a1.8 1.8 0 100-3.6 1.8 1.8 0 000 3.6z"/></svg>',
    etiket: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12V4h8l10 10-8 8zM7.5 8.5h.01"/></svg>',
    sohbet: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4zM8 9h8M8 12h5"/></svg>',
    filiz: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21v-9M12 12c0-4 2.5-6.5 7-6.5 0 4-2.5 6.5-7 6.5zM12 14.5c0-3-2-5-6-5 0 3 2 5 6 5z"/></svg>',
    sol: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>',
    sag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>'
  };
  function tdFiyat(p) { return tl(price(p)); }
  function tdUrunKart(slug) {
    var p = tdUrun(slug);
    if (!p) return '';
    var off = p.d != null && p.p ? Math.round((1 - p.d / p.p) * 100) : 0, src = imgSrc(p.img, slowNet() ? 360 : 540);
    return '<a class="tdh-pc" href="' + tdLink(p.s) + '"><span class="tdh-pi">' + (src ? '<img loading="lazy" decoding="async" alt="' + esc(p.n) + '" src="' + esc(src) + '">' : '') + (off >= 5 ? '<em>%' + off + ' indirim</em>' : '') + '</span>' +
      '<span class="tdh-pn">' + esc(p.n) + '</span>' +
      '<span class="tdh-pp"><b>' + tdFiyat(p) + '</b>' + (p.d != null ? '<s>' + tl(p.p) + '</s>' : '') + (p.multi ? '<small>başlayan fiyat</small>' : '') + '</span>' +
      '<span class="tdh-pb">İncele</span></a>';
  }
  function tdRaf(r) {
    var k = (r.urunler || []).map(tdUrunKart).filter(Boolean).slice(0, 6).join('');
    if (DATA && !k) return '';
    return '<section class="tdh-sec"><div class="tdh-w"><div class="tdh-bh"><div>' + (r.ust ? '<span class="tdh-ey">' + esc(r.ust) + '</span>' : '') + '<h2>' + esc(r.baslik || '') + '</h2></div>' +
      (r.href ? '<a class="tdh-all" href="' + tdLink(r.href) + '">' + esc(r.hrefAd || 'Tümünü gör') + ' →</a>' : '') + '</div>' +
      '<div class="tdh-rail">' + (k || '<i class="tdh-sk"></i><i class="tdh-sk"></i><i class="tdh-sk"></i><i class="tdh-sk"></i><i class="tdh-sk"></i>') + '</div></div></section>';
  }
  function tdSlayt(sl, i) {
    var imgs = (sl.gorseller || []).map(function (g) {
      var p = tdUrun(g);
      if (!p) return '';
      var src = imgSrc(p.img, 540);
      return '<a class="tdh-sf" href="' + tdLink(p.s) + '" tabindex="-1">' + (src ? '<img alt="' + esc(p.n) + '" src="' + esc(src) + '">' : '') + '</a>';
    }).join('');
    var en = null;
    (sl.fiyatUrunleri || []).forEach(function (g) { var p = tdUrun(g); if (p && (en == null || price(p) < en)) en = price(p); });
    var fp = sl.foto ? tdUrun(sl.foto) : null, fsrc = fp ? imgSrc(fp.img, slowNet() ? 540 : 1080) : '', bn = sl.gorsel || null;
    if (bn) fsrc = BASE + String(bn.d).replace(/^\//, '');
    return '<div class="tdh-sl tdh-sl' + ((i % 4) + 1) + (i === 0 ? ' on' : '') + (fsrc ? ' tdh-fo' : '') + '" data-i="' + i + '"' + (bn && bn.bg ? ' style="background:linear-gradient(180deg,' + esc(bn.bg[0]) + ',' + esc(bn.bg[1]) + ')"' : '') + '>' + (fsrc ? '<div class="tdh-ph' + (bn ? ' tdh-bnr' : '') + '"><picture>' + (bn && bn.m ? '<source media="(max-width:760px)" srcset="' + esc(BASE + String(bn.m).replace(/^\//, '')) + '">' : '') + '<img alt="" src="' + esc(fsrc) + '"></picture></div>' : '') + '<div class="tdh-st"><span class="tdh-ey tdh-eyw">' + esc(sl.ust || '') + '</span><h2>' + esc(sl.baslik) + '</h2><p>' + esc(sl.metin || '') + '</p>' +
      (en != null ? '<p class="tdh-from"><b>' + tl(en) + '</b>\'den başlayan fiyatlarla</p>' : '') +
      '<a class="tdh-bw" href="' + tdLink(sl.href) + '">' + esc(sl.dugme) + ' →</a></div>' + (fsrc ? '' : '<div class="tdh-sg">' + (imgs || '') + '</div>') + '</div>';
  }
  function tdSlaytlar(a) {
    var kp = tdKampanya(a), list = (a.slaytlar || []).slice();
    if (kp && a.kampanyaSlayt) list.splice(Math.min(3, list.length), 0, { ust: kp.alt, baslik: kp.kisa, metin: a.kampanyaSlayt.metin, dugme: a.kampanyaSlayt.dugme, href: a.kampanyaSlayt.href, gorseller: a.kampanyaSlayt.gorseller, fiyatUrunleri: [] });
    if (!list.length) return '';
    return '<section class="tdh-hero"><div class="tdh-w"><div class="tdh-slides" aria-roledescription="carousel">' + list.map(tdSlayt).join('') +
      '<button type="button" class="tdh-nv tdh-pv" data-nav="-1" aria-label="Önceki">' + TD_IK.sol + '</button><button type="button" class="tdh-nv tdh-nx" data-nav="1" aria-label="Sonraki">' + TD_IK.sag + '</button>' +
      '<div class="tdh-dots">' + list.map(function (x, i) { return '<button type="button" data-go="' + i + '" class="' + (i === 0 ? 'on' : '') + '" aria-label="' + (i + 1) + '. slayt"></button>'; }).join('') + '</div></div></div></section>';
  }
  function tdKutular(a) {
    var k = a.kutular || [];
    return '<section class="tdh-sec tdh-tl"><div class="tdh-w"><div class="tdh-tiles">' + k.map(function (x) {
      var p = tdUrun(x.urun), src = p ? imgSrc(p.img, 360) : '', c = tdKat((x.href || '').replace(/^\//, '')), n = c && c.k ? c.k : 0;
      return '<a class="tdh-tile" href="' + tdLink(x.href) + '"><span class="tdh-tim">' + (src ? '<img loading="lazy" decoding="async" alt="" src="' + esc(src) + '">' : '') + '</span><b>' + esc(x.ad) + '</b>' + (n ? '<small>' + n + ' ürün</small>' : '') + '</a>';
    }).join('') + '</div></div></section>';
  }
  function tdYan(a) {
    var of = [].concat(a.oneCikan || []), mx = a.karisim, by = a.yardim;
    var sol = '', ok = 0;
    of.forEach(function (o, i) {
      var p = tdUrun(o.urun);
      if (!p) return;
      var src = imgSrc(p.img, 540), off = p.d != null && p.p ? Math.round((1 - p.d / p.p) * 100) : 0;
      sol += '<div class="tdh-fs' + (ok === 0 ? ' on' : '') + '" data-f="' + ok + '">' +
        '<div class="tdh-ft"><span class="tdh-tag">' + esc(o.ust || 'Öne çıkan') + '</span><h3>' + esc(p.n) + '</h3>' +
        '<ul class="tdh-fl">' + (o.maddeler || []).map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' +
        '<div class="tdh-fp"><b>' + tdFiyat(p) + '</b>' + (p.d != null ? '<s>' + tl(p.p) + '</s>' : '') + (off >= 5 ? '<em>%' + off + ' indirim</em>' : '') + '</div>' +
        '<a class="tdh-bp" href="' + tdLink(p.s) + '">Ürüne git →</a></div>' +
        '<a class="tdh-fi" href="' + tdLink(p.s) + '" tabindex="-1">' + (src ? '<img alt="' + esc(p.n) + '" src="' + esc(src) + '">' : '') + '</a></div>';
      ok++;
    });
    if (ok) sol = '<div class="tdh-feat">' + sol + (ok > 1 ? '<div class="tdh-fd">' + Array.apply(null, Array(ok)).map(function (x, i) { return '<button type="button" data-fgo="' + i + '" class="' + (i === 0 ? 'on' : '') + '" aria-label="' + (i + 1) + '. ürün"></button>'; }).join('') + '</div>' : '') + '</div>';
    else if (!DATA) sol = '<div class="tdh-feat"><i class="tdh-sk"></i></div>';
    var sag = '';
    if (by) {
      sag += '<div class="tdh-ask"><div class="tdh-bub tdh-me">' + esc(by.soru) + '</div><div class="tdh-bub tdh-bot"><b>Bilge Bey</b>' + esc(by.cevap) + '</div>' +
        '<h3>' + esc(by.baslik) + '</h3><a class="tdh-lk" href="' + tdLink('/') + '" data-sekme="ak">' + esc(by.dugme) + ' →</a></div>';
    }
    if (mx) {
      sag += '<div class="tdh-calc"><ul>' + (mx.malzemeler || []).slice(0, 3).map(function (m) { return '<li><span><i style="background:' + esc(m.renk) + '"></i>' + esc(m.ad) + '</span><em>Sen seç</em></li>'; }).join('') + '<li><span>Fiyat</span><em class="tdh-live">Anında hesaplanır</em></li></ul>' +
        '<h3>' + esc(mx.baslik) + '</h3><a class="tdh-lk" href="' + tdLink(mx.href) + '" data-sekme="mix">' + esc(mx.dugme) + ' →</a></div>';
    }
    return '<section class="tdh-sec"><div class="tdh-w tdh-two">' + sol + '<div class="tdh-col">' + sag + '</div></div></section>';
  }
  function tdSerit(a) {
    var kp = tdKampanya(a), it = (a.guven || []).slice();
    if (kp) it.splice(1, 0, { ik: 'etiket', b: kp.kisa, t: kp.alt });
    return '<div class="tdh-w"><ul class="tdh-trust">' + it.slice(0, 4).map(function (x) {
      return '<li>' + (TD_IK[x.ik] || '') + '<span><b>' + esc(x.b) + '</b><small>' + esc(x.t) + '</small></span></li>';
    }).join('') + '</ul></div>';
  }
  function tdHtml(a) {
    var raflar = a.raflar || [], ad = a.adimlar;
    var s = tdSlaytlar(a) + tdKutular(a) + tdYan(a) + tdSerit(a);
    s += raflar[0] ? tdRaf(raflar[0]) : '';
    s += raflar[1] ? tdRaf(raflar[1]) : '';
    s += raflar[2] ? tdRaf(raflar[2]) : '';
    if (ad) {
      s += '<section class="tdh-sec"><div class="tdh-w"><div class="tdh-bh"><div><span class="tdh-ey">' + esc(ad.ust || '') + '</span><h2>' + esc(ad.baslik || '') + '</h2></div></div><div class="tdh-steps">' +
        (ad.adimlar || []).map(function (c, i) { return '<div class="tdh-step"><i>' + (i + 1) + '</i><b>' + esc(c.ad) + '</b><span>' + esc(c.metin) + '</span></div>'; }).join('') + '</div></div></section>';
    }
    s += raflar[3] ? tdRaf(raflar[3]) : '';
    s += '<section class="tdh-sec tdh-idx"><div class="tdh-w"><div class="tdh-bh"><div><h2>Tüm kategoriler</h2></div></div><ul class="tdh-cats">' +
      (a.kategoriler || []).map(function (k) { return '<li><a href="' + tdLink(k.href) + '">' + esc(k.ad) + '</a></li>'; }).join('') + '</ul></div></section>';
    return s;
  }
  var TD_CSS = '#tdh{--ink:#14231a;--g:#1e5622;--p:#2d7a31;--a:#e07b1a;--soft:#f3f7f1;--line:#e3eadf;--mut:#5b6b60;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;font-size:15px;color:var(--ink);background:#fff;line-height:1.5;-webkit-font-smoothing:antialiased;overflow:hidden}' +
    '#tdh *{box-sizing:border-box}#tdh a{color:inherit;text-decoration:none}#tdh h2,#tdh h3{font-family:inherit;margin:0;letter-spacing:-.02em;color:var(--ink)}#tdh p,#tdh ul{margin:0;padding:0}#tdh li{list-style:none}#tdh button{font-family:inherit}' +
    '#tdh a:focus-visible,#tdh button:focus-visible{outline:3px solid var(--a);outline-offset:2px;border-radius:6px}#tdh ::selection{background:var(--p);color:#fff}' +
    '.tdh-w{max-width:1840px;margin:0 auto;padding:0 clamp(14px,3.2vw,60px)}.tdh-sec{padding:44px 0 0}' +
    '.tdh-hero{padding:18px 0 0}.tdh-slides{position:relative;border-radius:24px;overflow:hidden;min-height:470px;background:var(--g)}' +
    '.tdh-sl{position:absolute;inset:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);align-items:center;gap:20px;padding:0 90px;color:#fff;opacity:0;visibility:hidden;transition:opacity .6s ease,visibility .6s}.tdh-sl.on{opacity:1;visibility:visible}' +
    '.tdh-sl1{background:linear-gradient(120deg,#1b4d21,#2d7a31)}.tdh-sl2{background:linear-gradient(120deg,#17483a,#2a7a5a)}.tdh-sl3{background:linear-gradient(120deg,#2b4a17,#4f7f2c)}.tdh-sl4{background:linear-gradient(120deg,#1d3f2a,#35764a)}' +
        '#tdh .tdh-st h2{color:#fff;font-size:clamp(30px,3.7vw,50px);line-height:1.08;font-weight:800}#tdh .tdh-st p{color:rgba(255,255,255,.9);font-size:17px;margin-top:14px;max-width:30em}#tdh .tdh-st .tdh-from{color:#fff;font-size:16px;margin-top:14px}#tdh .tdh-from b{color:#ffd27a;font-size:24px}' +
    '.tdh-ey{display:inline-block;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--p);margin-bottom:6px}#tdh .tdh-eyw{color:#ffd27a;margin-bottom:14px}.tdh-ey:before{content:"";display:inline-block;width:22px;height:2px;background:currentColor;vertical-align:middle;margin-right:10px}' +
    '#tdh .tdh-bw{display:inline-flex;margin-top:24px;background:#fff;color:var(--ink);font-weight:700;padding:14px 24px;border-radius:10px;transition:background .2s,transform .2s}#tdh .tdh-bw:hover{background:#ffd27a;transform:translateY(-2px)}' +
    '.tdh-sg{display:flex;gap:18px;justify-content:center;align-items:center}.tdh-sf{display:block;width:min(240px,42%);aspect-ratio:3/4;border-radius:16px;overflow:hidden;background:#fff;box-shadow:0 18px 40px rgba(0,0,0,.28)}.tdh-sf:nth-child(2){margin-top:44px}.tdh-sf img{width:100%;height:100%;object-fit:contain;display:block}' +
    '.tdh-ph{position:absolute;top:0;right:0;bottom:0;width:56%;-webkit-mask-image:linear-gradient(90deg,transparent,#000 38%);mask-image:linear-gradient(90deg,transparent,#000 38%)}#tdh .tdh-ph img{width:100%;height:100%;object-fit:cover;display:block}#tdh .tdh-bnr img{width:auto;height:100%;margin-left:auto}.tdh-fo .tdh-st{position:relative;z-index:1}.tdh-ph.tdh-bnr{width:auto;aspect-ratio:1500/976;-webkit-mask-image:linear-gradient(90deg,transparent,#000 22%);mask-image:linear-gradient(90deg,transparent,#000 22%)}.tdh-bnr picture{display:block;height:100%}.tdh-bnr img{height:100%;width:auto}' +
    '.tdh-nv{position:absolute;top:50%;transform:translateY(-50%);width:46px;height:46px;border-radius:50%;border:0;background:#fff;color:var(--ink);display:grid;place-items:center;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.2);z-index:3;transition:transform .2s}.tdh-nv:hover{transform:translateY(-50%) scale(1.08)}.tdh-nv svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}.tdh-pv{left:14px}.tdh-nx{right:14px}' +
    '.tdh-dots{position:absolute;left:0;right:0;bottom:16px;display:flex;justify-content:center;gap:9px;z-index:3}.tdh-dots button{width:9px;height:9px;padding:0;border-radius:99px;border:0;background:rgba(255,255,255,.5);cursor:pointer;transition:width .25s,background .25s}.tdh-dots button.on{width:30px;background:#fff}' +
    '.tdh-tiles{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:14px}.tdh-tile{display:flex;flex-direction:column;border-radius:16px;background:var(--soft);padding:10px 10px 14px;transition:transform .25s cubic-bezier(.2,.8,.2,1),box-shadow .25s}.tdh-tile:hover{transform:translateY(-4px);box-shadow:0 12px 26px rgba(30,86,34,.16)}' +
    '.tdh-tim{display:block;aspect-ratio:1;border-radius:12px;background:#fff;overflow:hidden;margin-bottom:10px}.tdh-tim img{width:100%;height:100%;object-fit:contain;display:block}.tdh-tile b{font-size:14.5px;line-height:1.25}.tdh-tile small{color:var(--mut);font-size:12.5px}' +
    '.tdh-two{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:18px;align-items:stretch}.tdh-feat{position:relative;background:var(--soft);border:1px solid var(--line);border-radius:20px;overflow:hidden;min-height:400px}' +
    '.tdh-fs{position:absolute;inset:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;opacity:0;visibility:hidden;transition:opacity .5s,visibility .5s}.tdh-fs.on{opacity:1;visibility:visible}' +
    '.tdh-ft{padding:38px 16px 54px 38px;display:flex;flex-direction:column;justify-content:center;gap:14px}.tdh-tag{align-self:flex-start;background:var(--p);color:#fff;border-radius:99px;padding:4px 14px;font-size:12px;font-weight:700;letter-spacing:.02em}#tdh .tdh-ft h3{font-size:clamp(22px,2.3vw,30px);line-height:1.15;font-weight:800}' +
    '#tdh .tdh-fl{display:flex;flex-direction:column;gap:6px}#tdh .tdh-fl li{position:relative;padding-left:24px;color:var(--mut);font-size:14.5px}#tdh .tdh-fl li:before{content:"";position:absolute;left:2px;top:.45em;width:12px;height:7px;border-left:2.5px solid var(--p);border-bottom:2.5px solid var(--p);transform:rotate(-45deg)}' +
    '.tdh-fp{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;font-variant-numeric:tabular-nums}.tdh-fp b{font-size:30px;color:var(--g);letter-spacing:-.02em}.tdh-fp s{color:var(--mut)}.tdh-fp em{font-style:normal;background:var(--a);color:#fff;font-weight:700;font-size:12px;padding:3px 10px;border-radius:99px}' +
    '#tdh .tdh-bp{align-self:flex-start;display:inline-flex;gap:10px;align-items:center;background:var(--p);color:#fff;font-weight:700;padding:13px 24px;border-radius:10px;transition:background .2s,transform .2s}#tdh .tdh-bp:hover{background:var(--g);transform:translateY(-2px)}' +
    '.tdh-fi{display:block;position:relative;background:#fff;margin:14px 14px 14px 0;border-radius:16px;overflow:hidden}.tdh-fi img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}' +
    '.tdh-fd{position:absolute;left:38px;bottom:20px;display:flex;gap:8px;z-index:2}.tdh-fd button{width:9px;height:9px;padding:0;border:0;border-radius:99px;background:#c3d2bf;cursor:pointer;transition:width .25s,background .25s}.tdh-fd button.on{width:28px;background:var(--p)}' +
    '.tdh-col{display:grid;grid-template-rows:auto 1fr;gap:18px}.tdh-ask{background:#14663a;color:#fff;border-radius:20px;padding:22px 24px;display:flex;flex-direction:column;gap:10px}.tdh-bub{max-width:92%;font-size:13.5px;line-height:1.4;padding:9px 13px;border-radius:12px;color:var(--ink)}.tdh-me{align-self:flex-end;background:#dcf8c6}.tdh-bot{background:#fff}.tdh-bot b{display:block;color:var(--p);font-size:12.5px;margin-bottom:2px}' +
    '#tdh .tdh-ask h3,#tdh .tdh-calc h3{color:#fff;font-size:20px;font-weight:800;line-height:1.2;margin-top:6px}#tdh .tdh-lk{font-weight:700;color:#fff;border-bottom:2px solid rgba(255,255,255,.5);align-self:flex-start;transition:border-color .2s}#tdh .tdh-lk:hover{border-color:#fff}' +
    '.tdh-calc{background:var(--g);color:#fff;border-radius:20px;padding:22px 24px;display:flex;flex-direction:column;gap:10px}#tdh .tdh-calc ul{background:#fff;color:var(--ink);border-radius:12px;padding:4px 14px}.tdh-calc li{display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid var(--line);font-size:14px}.tdh-calc li:last-child{border:0}.tdh-calc li span{display:flex;align-items:center;gap:9px;color:var(--mut)}.tdh-calc i{width:14px;height:14px;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.18)}.tdh-calc em{font-style:normal;font-weight:700}.tdh-live{color:var(--p)}.tdh-live:before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--p);margin-right:6px}' +
    '#tdh .tdh-trust{display:grid;grid-template-columns:repeat(4,1fr);background:var(--soft);border-radius:16px;margin-top:28px}.tdh-trust li{display:flex;align-items:center;gap:14px;padding:18px 22px;border-left:1px solid var(--line)}.tdh-trust li:first-child{border:0}.tdh-trust svg{width:38px;height:38px;padding:9px;border-radius:50%;background:#fff;color:var(--p);fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none}.tdh-trust b{display:block;font-size:14.5px;line-height:1.25}.tdh-trust small{display:block;color:var(--mut);font-size:12.5px}' +
    '.tdh-bh{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:22px}#tdh .tdh-bh h2{font-size:clamp(26px,2.8vw,36px);line-height:1.1;font-weight:800}#tdh .tdh-all{font-weight:700;color:var(--p);font-size:14.5px;white-space:nowrap}#tdh .tdh-all:hover{text-decoration:underline}' +
    '.tdh-rail{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px}.tdh-rail>.tdh-pc:nth-child(n+6){display:none}@media(min-width:1500px){.tdh-rail{grid-template-columns:repeat(6,minmax(0,1fr))}.tdh-rail>.tdh-pc:nth-child(n+6){display:flex}.tdh-slides{min-height:540px}}.tdh-pc{display:flex;flex-direction:column;gap:8px;background:#fff;border-radius:16px;padding:10px 10px 12px;box-shadow:0 1px 10px rgba(20,35,26,.09);transition:box-shadow .25s,transform .25s cubic-bezier(.2,.8,.2,1);min-width:0}.tdh-pc:hover{box-shadow:0 10px 26px rgba(20,35,26,.16);transform:translateY(-3px)}' +
    '.tdh-pi{position:relative;display:block;aspect-ratio:1;border-radius:12px;background:#fff;overflow:hidden}.tdh-pi img{width:100%;height:100%;object-fit:contain;display:block}.tdh-pi em{position:absolute;left:8px;top:8px;background:var(--a);color:#fff;font-style:normal;font-weight:700;font-size:12px;padding:3px 10px;border-radius:99px}' +
    '.tdh-pn{font-size:13.5px;line-height:1.35;text-align:center;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.7em;padding:0 4px}.tdh-pp{display:flex;justify-content:center;align-items:baseline;flex-wrap:wrap;gap:2px 8px;font-variant-numeric:tabular-nums}.tdh-pp b{font-size:18px;color:var(--g)}.tdh-pp s{color:var(--mut);font-size:13px}.tdh-pp small{color:var(--mut);font-size:12px;width:100%;text-align:center}' +
    '.tdh-pb{margin-top:auto;text-align:center;background:var(--p);color:#fff;font-weight:700;padding:10px;border-radius:10px;transition:background .2s}.tdh-pc:hover .tdh-pb{background:var(--g)}' +
    '.tdh-sk{display:block;height:300px;border-radius:16px;background:linear-gradient(90deg,#eef3ec,#fff,#eef3ec);background-size:200% 100%;animation:tdhsk 1.4s infinite}@keyframes tdhsk{to{background-position:-200% 0}}' +
    '.tdh-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.tdh-step{display:flex;flex-direction:column;gap:6px;background:var(--soft);border-radius:16px;padding:24px}.tdh-step i{width:34px;height:34px;border-radius:50%;background:var(--p);color:#fff;font-style:normal;font-weight:700;display:grid;place-items:center;margin-bottom:6px}.tdh-step b{font-size:17px}.tdh-step span{color:var(--mut)}' +
    '.tdh-idx{padding-bottom:64px}.tdh-cats{display:grid;grid-template-columns:repeat(4,1fr);gap:0 24px}.tdh-cats a{display:flex;justify-content:space-between;padding:14px 2px;border-top:1px solid var(--line);font-weight:600;transition:color .2s,padding .2s}.tdh-cats a:hover{color:var(--p);padding-left:8px}' +
    'html.tdh-on main{display:none!important}' +
    '@media(prefers-reduced-motion:reduce){.tdh-sl{transition:none}}' +
    '@media(max-width:1100px){.tdh-tiles{grid-template-columns:repeat(4,minmax(0,1fr))}.tdh-rail{grid-template-columns:repeat(3,minmax(0,1fr))}.tdh-two{grid-template-columns:1fr}#tdh .tdh-trust{grid-template-columns:repeat(2,1fr)}.tdh-trust li:nth-child(3){border-left:0}.tdh-cats{grid-template-columns:repeat(2,1fr)}}' +
    '@media(max-width:760px){.tdh-w{padding:0 14px}.tdh-hero{padding-top:12px}.tdh-slides{min-height:620px;border-radius:22px}#tdh .tdh-bnr img{object-position:50% 0}.tdh-sl{grid-template-columns:1fr;grid-template-rows:auto auto;align-content:end;gap:6px;padding:26px 22px 52px}.tdh-sg{order:-1;justify-content:center;gap:12px;margin-bottom:10px}.tdh-sf{width:42%;aspect-ratio:1}.tdh-sf:nth-child(2){margin-top:0}.tdh-sf:nth-child(n+3){display:none}.tdh-nv{display:none}#tdh .tdh-st p{font-size:15.5px;margin-top:10px}#tdh .tdh-st h2{font-size:30px}' +
    '.tdh-fo .tdh-ph,.tdh-ph.tdh-bnr{inset:0;width:100%;aspect-ratio:auto;-webkit-mask-image:none;mask-image:none}.tdh-fo .tdh-ph:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,30,12,0) 20%,rgba(8,30,12,.55) 55%,rgba(8,30,12,.94) 100%)}.tdh-fo{align-content:end}' +
    '.tdh-tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.tdh-tile{padding:8px 8px 12px}.tdh-tim{aspect-ratio:1.15;margin-bottom:8px}.tdh-feat{min-height:0}.tdh-fs{position:relative;display:none;grid-template-columns:1fr;opacity:1;visibility:visible}.tdh-fs.on{display:grid}.tdh-fi{order:-1;margin:12px 12px 0;aspect-ratio:1;min-height:0}.tdh-ft{padding:18px 20px 52px}.tdh-fd{left:20px}' +
    '.tdh-rail{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.tdh-rail>.tdh-pc:nth-child(n+5){display:none}.tdh-steps{grid-template-columns:1fr}.tdh-bh{flex-direction:column;align-items:flex-start;gap:8px}.tdh-sec{padding-top:34px}#tdh .tdh-trust{grid-template-columns:1fr}.tdh-trust li{padding:14px 16px;border-left:0;border-top:1px solid var(--line)}.tdh-trust li:first-child{border-top:0}.tdh-pn{font-size:13px}.tdh-cats{grid-template-columns:1fr 1fr}}';
  function tdSlaytGit(el, i) {
    var sl = el.querySelectorAll('.tdh-sl'), dt = el.querySelectorAll('.tdh-dots button');
    if (!sl.length) return;
    TD.slayt = (i + sl.length) % sl.length;
    for (var k = 0; k < sl.length; k++) { sl[k].classList.toggle('on', k === TD.slayt); if (dt[k]) dt[k].classList.toggle('on', k === TD.slayt); }
  }
  function tdOneGit(el, i) {
    var fs = el.querySelectorAll('.tdh-fs'), dt = el.querySelectorAll('.tdh-fd button');
    if (!fs.length) return;
    TD.one = (i + fs.length) % fs.length;
    for (var k = 0; k < fs.length; k++) { fs[k].classList.toggle('on', k === TD.one); if (dt[k]) dt[k].classList.toggle('on', k === TD.one); }
  }
  function tdKur() {
    var a = tdAyar();
    if (!a || !tdAnaMi()) { if (TD.el) tdKaldir(); return; }
    if (TD.el && TD.el.isConnected) return;
    var main = document.querySelector('main');
    if (!main || !main.parentNode) return;
    if (!document.getElementById('tdh-font')) {
      var f = document.createElement('link');
      f.id = 'tdh-font'; f.rel = 'stylesheet';
      f.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap';
      document.head.appendChild(f);
    }
    var el = document.createElement('div');
    el.id = 'tdh';
    el.innerHTML = '<style>' + TD_CSS + '</style><div id="tdh-in"></div>';
    main.parentNode.insertBefore(el, main);
    TD.el = el; TD.slayt = 0;
    document.documentElement.classList.add('tdh-on');
    tdPreKaldir();
    var ciz = function () {
      try { el.querySelector('#tdh-in').innerHTML = tdHtml(a); tdSlaytGit(el, TD.slayt); tdOneGit(el, TD.one || 0); } catch (e) { uaErr('anasayfa ' + (e && e.message || e)); tdKaldir(); }
    };
    ciz();
    el.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-sekme],[data-nav],[data-go],[data-fgo]') : null;
      if (!t) return;
      if (t.hasAttribute('data-fgo')) { tdOneGit(el, Number(t.getAttribute('data-fgo'))); return; }
      if (t.hasAttribute('data-nav')) { tdSlaytGit(el, TD.slayt + Number(t.getAttribute('data-nav'))); return; }
      if (t.hasAttribute('data-go')) { tdSlaytGit(el, Number(t.getAttribute('data-go'))); return; }
      var sk = t.getAttribute('data-sekme');
      if (sk === 'mix' && !(tabOk('mix') && sekmeAcik())) return; // sekme kapalıysa bağlantı normal açılır
      e.preventDefault();
      try { open('', sk); } catch (x) {}
    });
    var dur = false;
    el.addEventListener('mouseenter', function () { dur = true; });
    el.addEventListener('mouseleave', function () { dur = false; });
    if (TD.zaman) clearInterval(TD.zaman);
    var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!rm) TD.zaman = setInterval(function () { if (!dur && !document.hidden && TD.el === el) { tdSlaytGit(el, TD.slayt + 1); if (TD.slayt % 2 === 0) tdOneGit(el, (TD.one || 0) + 1); } }, 6500);
    if (!DATA) load().then(function () { if (TD.el === el) { TD.idx = null; ciz(); } }).catch(function () { if (TD.el === el) tdKaldir(); });
  }
  function tdPreKaldir() { try { document.documentElement.classList.remove('tdh-pre'); } catch (e) {} }
  function tdSayfa() {
    if (!tdAyar() || !tdAnaMi()) tdPreKaldir();
    if (!TD.bagli) {
      TD.bagli = true;
      ['pushState', 'replaceState'].forEach(function (n) {
        var o = history[n];
        history[n] = function () { var r = o.apply(this, arguments); setTimeout(function () { try { tdKur(); } catch (e) {} }, 0); return r; };
      });
      window.addEventListener('popstate', function () { try { tdKur(); } catch (e) {} });
    }
    tdKur();
  }

  // ---------------- Kampanya penceresi (config.json > popup) ----------------
  // Belirli tarihler arasında, ziyaretçiye kampanya boyunca TOPLAM BİR KEZ gösterilen duyuru: görsel + başlık + kısa metin + düğme.
  // Hangi sayfadan girerse girsin (ana sayfa, ürün, kategori, blog) ilk uygun sayfada çıkar; bir daha çıkmaz. İşaret hem
  // localStorage'a hem üst alan adının çerezine yazılır: blog.hasturkgubre.com.tr ile hasturkgubre.com.tr aynı ziyaretçiyi tanır.
  // Ayar: { id, baslangic, bitis (ISO, +03:00), resim ("{site}" yerine hasturk/tarim gelir), baslik, metin, dugme, dugmeBlog, gecikme (sn) }
  // Bitiş tarihi geçince kendiliğinden kapanır; kaldırmak için config.json'dan "popup" silinir. Sepet, ödeme ve hesap sayfalarında açılmaz.
  var PP = { kuruldu: false, acik: false };
  function ppAlan() {
    var h = location.hostname;
    if (h.indexOf('.') < 0 || /^\d+\.\d+\.\d+\.\d+$/.test(h)) return '';
    var p = h.split('.'), n = /\.(com|net|org|gov|edu)\.tr$/.test(h) ? 3 : 2;
    return '.' + p.slice(-n).join('.');
  }
  function ppGorulmus(id) {
    try { if (localStorage.getItem('ua-pp-' + id)) return true; } catch (x) {}
    try { return new RegExp('(?:^|;\\s*)ua-pp-' + id + '=1').test(document.cookie || ''); } catch (x) { return false; }
  }
  function ppIsaretle(pp) {
    try { localStorage.setItem('ua-pp-' + pp.id, String(Date.now())); } catch (x) {}
    try {
      var sn = Math.max(3600, Math.round((Date.parse(pp.bitis) - Date.now()) / 1000) + 86400), a = ppAlan();
      document.cookie = 'ua-pp-' + pp.id + '=1; path=/; max-age=' + sn + '; SameSite=Lax' + (a ? '; domain=' + a : '');
    } catch (x) {}
  }
  function ppOnizleme() { return /[?&]ua-kampanya=goster(&|$)/.test(location.search) || location.hash === '#kampanya'; }
  function ppGorev(pp) {
    if (!pp || !pp.id || window.top !== window) return false;
    if (ppOnizleme()) { var be = Date.parse(pp.bitis || ''); return !isNaN(be) && Date.now() <= be; }
    var now = Date.now(), b = Date.parse(pp.baslangic || ''), e = Date.parse(pp.bitis || '');
    if (isNaN(e) || now > e || (!isNaN(b) && now < b)) return false;
    if (/^\/(sepet|cart|odeme|checkout|siparis|orders?|account|hesap|login|giris|kayit|register|yonetim|admin)(\/|$)/i.test(location.pathname) || /[?&]ua-ekle=/.test(location.search)) return false;
    return !ppGorulmus(pp.id);
  }
  function ppKapat(pp, neden) {
    var h = PP.host;
    if (!h) return;
    PP.host = null; PP.acik = false;
    try { document.removeEventListener('keydown', PP.tus, true); } catch (x) {}
    try { h.firstChild.classList.remove('on'); } catch (x) {}
    setTimeout(function () { try { h.parentNode && h.parentNode.removeChild(h); } catch (x) {} }, 260);
    try { (window.dataLayer = window.dataLayer || []).push({ event: 'ua_kampanya', kampanya_id: pp.id, kampanya_islem: neden }); } catch (x) {}
    try { if (PP.onceki && PP.onceki.focus) PP.onceki.focus(); } catch (x) {}
  }
  function ppGoster(pp, img) {
    if (PP.acik || isOpen || !document.body) return;
    PP.acik = true;
    if (!ppOnizleme()) ppIsaretle(pp);
    var c = CFG.colors || {}, pr = c.primary || '#0b5d73', prd = c.dark || '#07404f';
    var kalan = Math.ceil((Date.parse(pp.bitis) - Date.now()) / 86400e3);
    var rozet = kalan <= 1 ? 'Son gün' : (kalan <= 7 ? 'Son ' + kalan + ' gün' : '');
    var h = document.createElement('div');
    h.id = 'ua-pp';
    var r = h.attachShadow ? h.attachShadow({ mode: 'open' }) : h;
    r.innerHTML = '<style>' +
      '.ov{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(6,28,36,.6);opacity:0;transition:opacity .22s;font-family:inherit,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
      '.ov.on{opacity:1}' +
      '.cd{position:relative;width:min(100%,460px);max-height:calc(100vh - 32px);overflow:auto;background:#fff;border-radius:22px;box-shadow:0 30px 80px rgba(0,0,0,.45);transform:translateY(14px) scale(.96);transition:transform .26s cubic-bezier(.2,.9,.3,1.2)}' +
      '.ov.on .cd{transform:none}' +
      '.im{display:block;width:100%;height:auto;aspect-ratio:1200/630;background:' + prd + '}' +
      '.x{position:absolute;top:10px;right:10px;width:38px;height:38px;border:0;border-radius:50%;background:rgba(255,255,255,.95);color:#233;font-size:22px;line-height:38px;text-align:center;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.25)}' +
      '.x:hover{background:#fff;transform:scale(1.06)}' +
      '.rz{display:inline-block;margin:0 0 8px;background:#d7372f;color:#fff;font-weight:700;font-size:12px;letter-spacing:.4px;padding:5px 12px;border-radius:20px}' +
      '.cd{outline:none}.bt:focus{outline:none}.bt:focus-visible{outline:3px solid ' + pr + ';outline-offset:2px}' +
      '.bd{padding:18px 22px 22px;text-align:center}' +
      'h2{margin:0 0 6px;font-size:20px;line-height:1.3;color:' + prd + '}' +
      'p{margin:0 0 16px;font-size:14px;line-height:1.5;color:#4a5a62}' +
      '.bt{display:block;width:100%;border:0;border-radius:12px;padding:14px;background:' + pr + ';color:#fff;font:inherit;font-weight:700;font-size:15px;cursor:pointer}' +
      '.bt:hover{background:' + prd + '}' +
      '@media (prefers-reduced-motion:reduce){.ov,.cd{transition:none}}' +
      '</style><div class="ov" role="dialog" aria-modal="true" aria-label="' + esc(pp.baslik || 'Kampanya') + '"><div class="cd">' +
      (img ? '<img class="im" src="' + esc(img) + '" width="1200" height="630" alt="' + esc(pp.baslik || '') + '">' : '') +
      '<button class="x" type="button" aria-label="Kapat" data-k="x">&times;</button>' +
      '<div class="bd">' + (rozet ? '<span class="rz">' + esc(rozet) + '</span>' : '') + '<h2>' + esc(pp.baslik || '') + '</h2>' + (pp.metin ? '<p>' + esc(pp.metin) + '</p>' : '') +
      '<button class="bt" type="button" data-k="d">' + esc(OFFSITE ? (pp.dugmeBlog || 'Mağazaya git') : (pp.dugme || 'Alışverişe devam et')) + '</button></div></div></div>';
    document.body.appendChild(h);
    PP.host = h; PP.onceki = document.activeElement;
    var ov = r.querySelector('.ov');
    r.addEventListener('click', function (e) {
      var t = e.target, k = t && t.getAttribute && t.getAttribute('data-k');
      if (k === 'x') ppKapat(pp, 'kapat');
      else if (k === 'd') { ppKapat(pp, 'devam'); if (OFFSITE) { try { location.href = STORE + '/'; } catch (x) {} } }
      else if (t === ov) ppKapat(pp, 'disari');
    });
    PP.tus = function (e) { if (e.key === 'Escape' && PP.acik) { e.stopPropagation(); ppKapat(pp, 'esc'); } };
    document.addEventListener('keydown', PP.tus, true);
    setTimeout(function () { ov.classList.add('on'); try { var cdk = r.querySelector('.cd'); cdk.setAttribute('tabindex', '-1'); cdk.focus({ preventScroll: true }); } catch (x) {} }, 20);
    try { (window.dataLayer = window.dataLayer || []).push({ event: 'ua_kampanya', kampanya_id: pp.id, kampanya_islem: 'goster' }); } catch (x) {}
  }
  function ppKur() {
    if (PP.kuruldu) return;
    var pp = CFG.popup;
    if (!ppGorev(pp)) return;
    PP.kuruldu = true;
    var src = pp.resim ? BASE + String(pp.resim).replace('{site}', SITE_DIR ? 'tarim' : 'hasturk') : '';
    var dene = 0;
    var ac = function () {
      if (!ppGorev(pp)) return;
      // Arama paneli ya da başka bir pencere açıksa biraz bekle (en çok 6 kez)
      if ((isOpen || document.visibilityState === 'hidden') && dene++ < 6) return setTimeout(ac, 3000);
      if (!src) return ppGoster(pp, '');
      var im = new Image(), bitti = false, git = function (ok) { if (bitti) return; bitti = true; ppGoster(pp, ok ? src : ''); };
      im.onload = function () { git(true); }; im.onerror = function () { git(false); };
      setTimeout(function () { git(false); }, 3500);
      im.src = src;
    };
    setTimeout(ac, (ppOnizleme() ? 1 : Math.max(1, +pp.gecikme || 4)) * 1000);
  }

  window.UrunArama = window.PMSearch = { kampanya: function () { var pp = CFG.popup; if (!pp) return 'kampanya ayarı yok (menü verisi yüklenmedi ya da kaldırıldı)'; PP.acik = false; ppGoster(pp, pp.resim ? BASE + String(pp.resim).replace('{site}', SITE_DIR ? 'tarim' : 'hasturk') : ''); return 'açıldı'; }, open: open, close: close, calc: function () { open('', 'calc'); }, search: function (q) { return load().then(function () { return search(q); }); } };
})();
