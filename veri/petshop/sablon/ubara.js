/* Pet Shop Ürün Bul arama çekirdeği (yalnız bu tema). Tarayıcıda window.PSARA; testler dosyayı vm ile çalıştırır (tests/petshop/ubara.test.mjs).
   - Türkçe harf, büyük/küçük harf ve birleşik nokta (Ki̇ng) duyarsız; kelime sırası önemsiz, her kelime eşleşmeli (VE).
   - Kelime başından eşleşme (yazarken "kıs" → kısırlaştırılmış), ek toleransı (mamaları → mama), birkaç eş anlam (sterilised → kısır).
   - Ürünün adı, markası, kategori/alt kategori adları ve ad/kategoriden çıkarılan özellikleri (Kuru mama, Yavru, Kısırlaştırılmış…) aranır.
   - Kelimenin ortasından eşleşme yok ("kin" yetişkin'i bulmaz): sonuçlar yazdıkça daralır.
   - Sonuç yoksa: en yakın yazımlı kelimeyle öneri (kopke → köpek) ve kelimelerin bir kısmıyla eşleşen ürünler. */
(function (kok) {
  'use strict';
  var HARF = { 'ı': 'i', 'ş': 's', 'ğ': 'g', 'ü': 'u', 'ö': 'o', 'ç': 'c', 'â': 'a', 'î': 'i', 'û': 'u' };
  function nr(s) {
    s = String(s == null ? '' : s).replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase();
    try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) { /* eski tarayıcı */ }
    return s.replace(/[ışğüöçâîû]/g, function (c) { return HARF[c]; })
      .replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }
  var kelimeler = function (s) { var t = nr(s); return t ? t.split(' ') : []; };
  var BOS = { ve: 1, ile: 1, icin: 1, bir: 1, en: 1, cok: 1 };
  var sorgu = function (q) { var T = kelimeler(q), Y = T.filter(function (w) { return !BOS[w]; }); return Y.length ? Y : T; }; // "için", "ve" gibi bağlaçlar aranmaz
  // Türkçe çekim ekleri: en uzun ek bir kez atılır (kök en az 3 harf; 1–2 harflik eklerde 4 harf: "canin" → "can" olmaz)
  var EK = ['larinin', 'lerinin', 'lardan', 'lerden', 'larini', 'lerini', 'larin', 'lerin', 'lari', 'leri', 'lar', 'ler', 'sinin', 'sunun', 'sini', 'sunu',
    'nin', 'nun', 'si', 'su', 'li', 'lu', 'in', 'un', 'ya', 'ye', 'da', 'de', 'ta', 'te', 'i', 'u'];
  function govde(w) {
    for (var i = 0; i < EK.length; i++) { var e = EK[i]; if (w.length - e.length >= (e.length > 2 ? 3 : 4) && w.slice(-e.length) === e) return w.slice(0, -e.length); }
    return w;
  }
  // eş anlamlar (normalize edilmiş yazımla): sorgu kelimesi → üründe aranacak başka kelimeler
  var ES = { kisir: ['steril', 'neutered'], kisirlastirilmis: ['kisir', 'steril', 'neutered'], steril: ['kisir'], yavru: ['kitten', 'puppy', 'junior', 'baby'],
    yetiskin: ['adult'], yasli: ['senior', 'mature'], konserve: ['pouch', 'yas'], yas: ['konserve', 'pouch'], odul: ['treat', 'stick', 'kraker'],
    kedi: ['cat', 'kitten'], kopek: ['dog', 'puppy'], kum: ['litter'], somon: ['salmon'], tavuk: ['chicken'], kuzu: ['lamb'], ton: ['tuna'], hindi: ['turkey'],
    ordek: ['duck'], tahilsiz: ['grain'], litre: ['lt'], l: ['lt'], g: ['gr'], gram: ['gr'], kilo: ['kg'] };

  // u: { ad, m (marka), a: [alt kategori adları], kt (tür adı), oz: [özellik adları] } → arama alanları
  function hazirla(u) {
    var A = [[kelimeler(u.ad), 6], [kelimeler(u.m), 5], [kelimeler((u.a || []).join(' ') + ' ' + (u.kt || '')), 3], [kelimeler((u.oz || []).join(' ')), 3]];
    u._a = A; u._ad = kelimeler(u.ad);
    return u;
  }
  // tek sorgu kelimesinin üründeki en iyi puanı (0 = yok)
  function kelimePuan(u, w) {
    var g = govde(w), E = (ES[w] || []).concat(g !== w ? ES[g] || [] : []), best = 0;
    for (var f = 0; f < u._a.length; f++) {
      var L = u._a[f][0], k = u._a[f][1];
      for (var i = 0; i < L.length; i++) {
        var x = L[i], p = 0;
        if (x === w) p = k + 2;
        else if (x.indexOf(w) === 0) p = k + (w.length >= 3 ? 1 : 0);
        else if (g !== w && g.length >= 3 && x.indexOf(g) === 0) p = k;
        else if (/^\d+$/.test(w)) p = 0; // sayı yalnız kendisiyle ya da başıyla eşleşir
        else for (var j = 0; j < E.length; j++) if (x.indexOf(E[j]) === 0) { p = k - 1; break; }
        if (p > best) best = p;
      }
    }
    return best;
  }
  function puan(u, T) { var p = 0; for (var i = 0; i < T.length; i++) { var m = kelimePuan(u, T[i]); if (!m) return 0; p += m; } return p; }
  // L: hazirla'dan geçmiş ürünler; q: sorgu; suz(u) → false ise ürün elenir. Dönüş: puana, stoğa, indirime göre sıralı ürünler
  function ara(L, q, suz) {
    var T = sorgu(q), R = [];
    for (var i = 0; i < L.length; i++) {
      var u = L[i]; if (suz && !suz(u)) continue;
      var p = T.length ? puan(u, T) : 1; if (!p) continue;
      R.push([p + (u.st ? 4 : 0), u]);
    }
    R.sort(function (a, b) { return b[0] - a[0] || (b[1].o ? 1 : 0) - (a[1].o ? 1 : 0); });
    return R.map(function (x) { return x[1]; });
  }
  // yazım yakınlığı (Damerau–Levenshtein, sınırlı)
  function uzaklik(a, b, sinir) {
    if (Math.abs(a.length - b.length) > sinir) return sinir + 1;
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) {
      var en = 1e9;
      for (j = 1; j <= b.length; j++) {
        var c = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        if (d[i][j] < en) en = d[i][j];
      }
      if (en > sinir) return sinir + 1;
    }
    return d[a.length][b.length];
  }
  // Sonuç yoksa yardım: { duzelt: 'köpek maması' gibi düzeltilmiş sorgu (yoksa ''), yakin: kelimelerin çoğuyla eşleşen ürünler }
  function oneri(L, q, suz) {
    var T = sorgu(q), soz = {}, gor = {};
    L.forEach(function (u) { u._a.forEach(function (f) { f[0].forEach(function (x) { if (x.length > 2 && !/^\d+$/.test(x)) soz[x] = (soz[x] || 0) + 1; }); }); });
    // gösterim için: normalize kelime → üründe geçtiği gibi yazımı
    L.forEach(function (u) { String(u.ad + ' ' + u.m + ' ' + (u.a || []).join(' ')).split(/[^0-9A-Za-zÇĞİÖŞÜçğıöşüÂÎÛâîû]+/).forEach(function (w) { var n = nr(w); if (n && !gor[n]) gor[n] = w.toLocaleLowerCase ? w.toLocaleLowerCase('tr') : w.toLowerCase(); }); });
    var degisti = false, D = T.map(function (w) {
      var tek = L.some(function (u) { return kelimePuan(u, w) > 0; }); if (tek) return w;
      var sinir = w.length >= 5 ? 2 : w.length >= 4 ? 1 : 0, en = null, ed = sinir + 1;
      if (!sinir) return w;
      Object.keys(soz).forEach(function (x) { var t = uzaklik(w, x.slice(0, Math.max(w.length, Math.min(x.length, w.length + 1))), sinir), t2 = uzaklik(w, x, sinir); t = Math.min(t, t2);
        if (t < ed || (t === ed && en && soz[x] > soz[en])) { ed = t; en = x; } });
      if (en && ed <= sinir) { degisti = true; return en; }
      return w;
    });
    var duzelt = '';
    if (degisti) { var q2 = D.join(' '); if (ara(L, q2, suz).length) duzelt = D.map(function (w) { return gor[w] || w; }).join(' '); }
    // kelimelerin bir kısmı: en çok kelimesi tutan ürünler
    var yakin = [];
    if (T.length > 1) {
      var R = [];
      L.forEach(function (u) { if (suz && !suz(u)) return; var n = 0, p = 0; T.forEach(function (w) { var m = kelimePuan(u, w); if (m) { n++; p += m; } }); if (n) R.push([n * 100 + p + (u.st ? 4 : 0), u]); });
      R.sort(function (a, b) { return b[0] - a[0]; }); yakin = R.slice(0, 12).map(function (x) { return x[1]; });
    }
    return { duzelt: duzelt, yakin: yakin };
  }
  // Ürün adında sorgu kelimeleriyle başlayan kelimeleri <mark> içine alır (metin kaçışlı)
  function vurgula(ad, q, es) {
    var T = kelimeler(q).map(function (w) { return [w, govde(w)]; });
    return String(ad).split(/(\s+)/).map(function (p) {
      var n = nr(p), ok = n && T.some(function (t) { return n.split(' ').some(function (x) { return x.indexOf(t[0]) === 0 || (t[1].length >= 3 && t[1] !== t[0] && x.indexOf(t[1]) === 0); }); });
      return ok ? '<mark>' + es(p) + '</mark>' : es(p);
    }).join('');
  }
  // Kategori sayfasındaki arama (?q=) için: metin içinde her sorgu kelimesi geçiyor mu (aynı kurallar)
  function metinEsles(metin, q) { var T = sorgu(q); if (!T.length) return true; var u = hazirla({ ad: metin, m: '', a: [], oz: [] }); return puan(u, T) > 0; }
  var API = { nr: nr, govde: govde, hazirla: hazirla, ara: ara, oneri: oneri, vurgula: vurgula, metinEsles: metinEsles, uzaklik: uzaklik };
  kok.PSARA = API;
})(typeof window !== 'undefined' ? window : globalThis);
