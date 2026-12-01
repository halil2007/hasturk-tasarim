// Baskı ve Promosyon Stüdyosu: SAF hesap çekirdeği. Worker (baski.js) ve tarayıcı (baski-site.js, Function.toString ile gömülür)
// AYNI kodu çalıştırır; bu yüzden içe aktarma, dış değişken ve ES5 dışı sözdizimi kullanılmaz (var, function).
//  baskiDurum(sab, secim, oto)  → kurallara göre görünür gruplar, seçilebilir değerler, etkin seçim
//  baskiKademeler(sab, secim)   → seçime göre adet kademeleri (fiyat tablosu varsa kombinasyon satırı)
//  baskiMotor(sab, A, sec, oran) → fiyat, satırlar, süre, uyarılar (oran: döviz şablonunda 1 birim dövizin TL karşılığı)
//  baskiTeslim(gun, tatil, kesim, simdi) → kargoya teslim günü (YYYY-AA-GG; kesim saati TSİ)
//  baskiDosyaUyari(olcum, olcuCm) → yüklenen dosya için abartısız uyarılar [{d:'k'|'b', m}]
// Kural biçimi: grup ya da değer üzerinde kosul: { <grupId>: [izinli değer adları] } — tüm koşullar sağlanırsa görünür/seçilebilir.

export function baskiKosul(k, sec) {
  if (!k) return true;
  for (var g in k) { if (!Object.prototype.hasOwnProperty.call(k, g)) continue; var L = k[g]; if (!L || !L.length) continue; if (L.indexOf(sec[g]) < 0) return false; }
  return true;
}

export function baskiDurum(sab, S, oto) {
  var G = (sab && sab.secenekler) || [], sec = {}, gor = {}, akt = {}, i, p;
  S = S || {};
  for (i = 0; i < G.length; i++) { var v0 = S[G[i].id]; if (v0 != null && v0 !== '') sec[G[i].id] = String(v0); }
  for (p = 0; p < 3; p++) {
    for (i = 0; i < G.length; i++) {
      var g = G[i], ok = baskiKosul(g.kosul, sec); gor[g.id] = ok;
      if (!ok) { delete sec[g.id]; akt[g.id] = []; continue; }
      var A = []; for (var j = 0; j < g.degerler.length; j++) if (baskiKosul(g.degerler[j].kosul, sec)) A.push(g.degerler[j].ad);
      akt[g.id] = A; var v = S[g.id];
      if (v == null || v === '') { if (oto && g.zorunlu !== false && A.length) sec[g.id] = A[0]; else delete sec[g.id]; }
      else if (A.indexOf(String(v)) < 0) { if (oto) { if (g.zorunlu !== false && A.length) sec[g.id] = A[0]; else delete sec[g.id]; } else sec[g.id] = String(v); }
      else sec[g.id] = String(v);
    }
  }
  return { gor: gor, akt: akt, secim: sec };
}

export function baskiKademeler(sab, sec) {
  var ft = sab && sab.fiyat_tablosu;
  if (ft && ft.gruplar && ft.gruplar.length) { var a = []; for (var i = 0; i < ft.gruplar.length; i++) a.push(sec[ft.gruplar[i]] == null ? '' : sec[ft.gruplar[i]]); return (ft.satirlar && ft.satirlar[a.join('|')]) || []; }
  return (sab && sab.kademeler) || [];
}

export function baskiMotor(sab, A, sec, oran) {
  var r2 = function (n) { return Math.round((+n || 0) * 100) / 100; };
  var say = function (x) { return +String(x == null ? '' : x).replace(/\s/g, '').replace(',', '.') || 0; };
  sec = sec && typeof sec === 'object' ? sec : {}; A = A || {}; var O = A.ozellik || {};
  if (sab.doviz && !(oran > 0)) return { hata: 'Kur bilgisi alınamadı; lütfen biraz sonra tekrar deneyin.' };
  var k = sab.doviz ? oran : 1, birimAd = sab.birim_ad || 'adet';
  var D = baskiDurum(sab, sec.secim || {}, false), secim = D.secim;
  var qty, base, alan = 0, satir = [], i;
  for (i = 0; i < (sab.secenekler || []).length; i++) {
    var g0 = sab.secenekler[i]; if (!D.gor[g0.id]) continue; var v0 = secim[g0.id];
    if (v0 == null || v0 === '') { if (g0.zorunlu !== false && D.akt[g0.id].length) return { hata: '“' + g0.baslik + '” seçin.' }; continue; }
    if (D.akt[g0.id].indexOf(v0) < 0) return { hata: '“' + g0.baslik + '” için seçtiğiniz değer bu seçimlerle kullanılamaz.' };
  }
  if (sab.mod === 'm2') {
    var m = sab.m2, en = r2(say(sec.en)), boy = r2(say(sec.boy)); qty = Math.round(say(sec.adet)) || 1;
    if (!(en >= m.en_min && en <= m.en_max)) return { hata: 'En ' + m.en_min + '–' + m.en_max + ' cm arasında olmalı.' };
    if (!(boy >= m.boy_min && boy <= m.boy_max)) return { hata: 'Boy ' + m.boy_min + '–' + m.boy_max + ' cm arasında olmalı.' };
    if (!(qty >= 1 && qty <= m.adet_max)) return { hata: 'Adet 1–' + m.adet_max + ' arasında olmalı.' };
    if (!(m.fiyat > 0)) return { hata: 'Bu ürünün m² fiyatı henüz girilmedi; teklif isteyebilirsiniz.', fiyatsiz: true };
    alan = en * boy / 10000; base = Math.max((m.min_ucret || 0) * k, alan * qty * m.fiyat * k);
    satir.push({ baslik: 'Ölçü', deger: String(en).replace('.', ',') + ' × ' + String(boy).replace('.', ',') + ' cm, ' + qty + ' ' + birimAd + ' (' + (alan * qty).toFixed(2).replace('.', ',') + ' m²)', fiyat: r2(base) });
  } else {
    var L = baskiKademeler(sab, secim), ad = Math.round(say(sec.adet)), kd = null;
    for (i = 0; i < L.length; i++) if (L[i].adet === ad) kd = L[i];
    if (!kd) return { hata: L.length ? 'Lütfen listedeki adetlerden birini seçin.' : 'Bu seçim için fiyat tanımlı değil; teklif isteyebilirsiniz.', fiyatsiz: !L.length };
    if (!(kd.fiyat > 0)) return { hata: 'Bu adet için fiyat henüz girilmedi; teklif isteyebilirsiniz.', fiyatsiz: true };
    qty = kd.adet; base = kd.fiyat * k; satir.push({ baslik: 'Adet', deger: qty.toLocaleString('tr-TR') + ' ' + birimAd, fiyat: r2(base) });
  }
  var ek = 0, gun = null, uyari = [], olc = null, ftG = (sab.fiyat_tablosu && sab.fiyat_tablosu.gruplar) || [], cikti = {};
  for (i = 0; i < (sab.secenekler || []).length; i++) {
    var g = sab.secenekler[i]; if (!D.gor[g.id]) continue; var v = secim[g.id]; if (v == null || v === '') continue;
    var d = null; for (var j = 0; j < g.degerler.length; j++) if (g.degerler[j].ad === v) d = g.degerler[j];
    if (!d) return { hata: '“' + g.baslik + '” için geçersiz seçim.' };
    var f = 0;
    if (ftG.indexOf(g.id) < 0) f = d.tip === 'yuzde' ? base * d.deger / 100 : d.tip === 'birim' ? d.deger * qty * k : d.tip === 'm2' ? d.deger * alan * qty * k : d.deger * k;
    ek += f; cikti[g.id] = d.ad; satir.push({ baslik: g.baslik, deger: d.ad, fiyat: r2(f) });
    if (d.gun != null && d.gun !== '') gun = gun == null ? +d.gun : Math.max(gun, +d.gun);
    if (d.uyari) uyari.push(d.uyari);
    if (d.olcu && d.olcu.length === 2 && !olc) olc = d.olcu;
  }
  var toplam = Math.max(0, base + ek), T = sab.tasarim, tasarim = !!(T && T.acik && sec.tasarim === 'istiyorum');
  if (tasarim) { var tf = T.tip === 'yuzde' ? toplam * (+T.ucret || 0) / 100 : (+T.ucret || 0) * k; toplam += tf; satir.push({ baslik: 'Tasarım', deger: 'Tasarım hizmeti istiyorum', fiyat: r2(tf) }); }
  else if (T && T.acik) satir.push({ baslik: 'Tasarım', deger: 'Tasarımım hazır', fiyat: 0 });
  var acil = !!(A.aktif !== false && O.acil !== false && sab.acil && sec.acil);
  if (acil) { var af = toplam * (+A.acil_yuzde || 0) / 100; toplam += af; satir.push({ baslik: 'Acil üretim', deger: 'Evet', fiyat: r2(af) }); }
  var not = sab.not_alani !== false ? String(sec.not == null ? '' : sec.not).trim().slice(0, 500) : ''; if (not) satir.push({ baslik: 'Not', deger: not, fiyat: 0 });
  toplam = r2(toplam); if (!(toplam > 0)) return { hata: 'Bu seçimlerle fiyat hesaplanamadı.' };
  var oz = []; for (i = 0; i < satir.length; i++) if (satir[i].baslik !== 'Not') oz.push(satir[i].deger);
  return { toplam: toplam, qty: qty, alan: alan, acil: acil, secim: cikti, not: not, satir: satir, ozet: oz.join(' · ').slice(0, 300), birim: r2(toplam / qty), gun: gun, uyarilar: uyari, tasarim: tasarim, olcu: olc || (sab.mod === 'm2' ? [r2(say(sec.en)), r2(say(sec.boy))] : sab.olcu ? [sab.olcu.en, sab.olcu.boy] : null) };
}

export function baskiTeslim(gun, tatil, kesim, simdi) {
  var n = simdi ? new Date(simdi) : new Date(), tr = new Date(n.getTime() + 3 * 3600e3), T = {}, i;
  for (i = 0; i < (tatil || []).length; i++) T[tatil[i]] = 1;
  var d = new Date(Date.UTC(tr.getUTCFullYear(), tr.getUTCMonth(), tr.getUTCDate(), 12));
  var isg = function () { var w = d.getUTCDay(); return w !== 0 && w !== 6 && !T[d.toISOString().slice(0, 10)]; };
  var km = typeof kesim === 'string' ? /^(\d{1,2})[:.](\d{2})$/.exec(kesim.trim()) : null, ks = km ? +km[1] + km[2] / 60 : kesim == null || kesim === '' ? null : +kesim; // "14:00" ya da 14
  if (ks != null && isFinite(ks) && (!isg() || tr.getUTCHours() + tr.getUTCMinutes() / 60 >= ks)) { do { d.setUTCDate(d.getUTCDate() + 1); } while (!isg()); }
  var g = Math.max(0, gun | 0);
  while (g > 0) { d.setUTCDate(d.getUTCDate() + 1); if (isg()) g--; }
  while (!isg()) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function baskiDosyaUyari(o, olcu) {
  var U = []; if (!o) return U;
  var cm = olcu && olcu[0] > 0 && olcu[1] > 0 ? olcu : null, f = function (x) { return String(Math.round(x * 10) / 10).replace('.', ','); };
  if (o.px && cm) {
    var a = Math.min(o.px[0] / (cm[0] / 2.54), o.px[1] / (cm[1] / 2.54)), b = Math.min(o.px[1] / (cm[0] / 2.54), o.px[0] / (cm[1] / 2.54)), x = Math.round(Math.max(a, b));
    if (x < 150) U.push({ d: 'k', m: 'Çözünürlük düşük (≈' + x + ' dpi); baskı bulanık çıkabilir. En az 300 dpi önerilir.' });
    else if (x < 250) U.push({ d: 'b', m: 'Çözünürlük ≈' + x + ' dpi; 300 dpi önerilir.' });
  }
  if (o.renk === 'RGB') U.push({ d: 'b', m: 'Dosya RGB renk modunda; baskıda CMYK’ya çevrilir, canlı renkler biraz farklı görünebilir.' });
  if (o.mm && cm) {
    var w = o.mm[0], h = o.mm[1], nw = cm[0] * 10, nh = cm[1] * 10, yak = function (p, q, t) { return Math.abs(p - q) <= t; };
    var es = function (pw, ph, t) { return (yak(w, pw, t) && yak(h, ph, t)) || (yak(w, ph, t) && yak(h, pw, t)); };
    if (es(nw + 6, nh + 6, 1.6)) { /* taşma payıyla doğru */ }
    else if (es(nw, nh, 1.6)) U.push({ d: 'b', m: 'Sayfa ölçüsü net ölçüye eşit (' + f(w) + '×' + f(h) + ' mm); her kenardan 3 mm taşma payı önerilir.' });
    else U.push({ d: 'k', m: 'Sayfa ölçüsü (' + f(w) + '×' + f(h) + ' mm) ürün ölçüsüyle (' + f(nw) + '×' + f(nh) + ' mm) uyuşmuyor; baskıda ölçeklenebilir ya da kırpılabilir.' });
  }
  if (o.sayfa > 2) U.push({ d: 'b', m: 'Dosyada ' + o.sayfa + ' sayfa var; hangi sayfanın basılacağını not olarak yazın.' });
  return U;
}
