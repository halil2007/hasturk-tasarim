/* Pet Shop: ürün adı, kategori ve markadan özellik çıkarımı (filtreler, kart rozetleri). Veri yoksa boş döner; uydurma değer üretmez. */
(function () {
  var C = {};
  var KURAL = {
    yas: [['Yavru', /yavru|kitten|puppy|junior|baby cat|starter/], ['Yetişkin', /yetişkin|adult/], ['Yaşlı', /yaşlı|senior|mature|ileri yaş|7\s*\+|\+\s*7/]],
    ozel: [['Kısırlaştırılmış', /kısır|sterili[sz]|neutered/], ['Tahılsız', /tahılsız|grain[\s-]?free/], ['Düşük tahıllı', /low[\s-]?grain|düşük tahıl/],
      ['Hassas sindirim', /hassas|sensitive|digest/], ['Hipoalerjenik', /hipoalerjenik|hypo[\s-]?allergenic/], ['Tüy yumağı kontrolü', /hairball|tüy yumağı/],
      ['Deri ve tüy sağlığı', /hair[\s-]?care|skin|coat|deri ve tüy|tüy sağlığı/], ['Kilo kontrolü', /\blight\b|kilo kontrol|weight/], ['İdrar yolu sağlığı', /urinary|idrar/],
      ['Küçük ırk', /küçük ırk|small breed|\bmini\b/], ['Orta ırk', /orta ırk|medium breed/], ['Büyük ırk', /büyük ırk|large breed|\bmaxi\b/]],
    tat: [['Tavuk', /tavuk|chicken/], ['Somon', /somon|salmon/], ['Ton balığı', /ton balı|tuna/], ['Kuzu', /kuzu|lamb/], ['Dana / biftek', /dana|biftek|beef|sığır/],
      ['Hindi', /hindi|turkey/], ['Ördek', /ördek|duck/], ['Tavşan', /tavşan|rabbit/], ['Geyik', /geyik|venison/], ['Karides', /karides|shrimp/], ['Ciğer', /ciğer|liver/],
      ['Diğer balık', /hamsi|alabalık|trout|ringa|herring|morina|beyaz balık|okyanus balı|sardalya|levrek|çipura/]],
    tip: [['Ödül maması', /ödül|stick|treat|kraker|bisküvi|fileto|fillet|çubu|atıştırma/], ['Yaş mama', /konserve|pouch|sos içinde|jöle|gravy|ezme|paté|pate|loaf|smoothie|sıvı|yaş mama|parça etli/], ['Kuru mama', /mama/]]
  };
  window.PS_SIRA = { yas: ['Yavru', 'Yetişkin', 'Yaşlı'], tip: ['Kuru mama', 'Yaş mama', 'Ödül maması'],
    agr: ['100 gr ve altı', '101–500 gr', '0,5–2 kg', '2–5 kg', '5–10 kg', '10 kg ve üzeri', '5 lt ve altı', '6–10 lt', '10 lt üzeri'] };
  var kova = function (m, b) {
    if (b === 'lt') return m <= 5 ? '5 lt ve altı' : m <= 10 ? '6–10 lt' : '10 lt üzeri';
    var g = b === 'kg' ? m * 1000 : m;
    return g <= 100 ? '100 gr ve altı' : g <= 500 ? '101–500 gr' : g <= 2000 ? '0,5–2 kg' : g < 5000 ? '2–5 kg' : g < 10000 ? '5–10 kg' : '10 kg ve üzeri';
  };
  window.psOz = function (s) {
    if (C[s]) return C[s];
    var u = (typeof URUN !== 'undefined' && URUN[s]) || [], c = (window.CANLI || {})[s] || {};
    var ad = String(u[0] || c.ad || ''), alt = (c.alt || []).join(' ');
    var t = (ad + ' ' + alt).toLocaleLowerCase('tr'), o = { yas: [], ozel: [], tat: [], tip: [], agr: [], agrT: '' };
    var mama = /mama|ödül|konserve|stick|treat|kraker|pouch|food|yem\b/.test(t) && !/kum\b|kumu|kabı|kabi|kase|çanta|tasma|oyuncak|yatak|tarak|şampuan/.test(t);
    KURAL.yas.forEach(function (r) { if (r[1].test(t)) o.yas.push(r[0]); });
    KURAL.ozel.forEach(function (r) { if (r[1].test(t)) o.ozel.push(r[0]); });
    if (mama) {
      KURAL.tat.forEach(function (r) { if (r[1].test(t) && !(r[0] === 'Diğer balık' && (o.tat.indexOf('Somon') >= 0 || o.tat.indexOf('Ton balığı') >= 0))) o.tat.push(r[0]); });
      for (var i = 0; i < KURAL.tip.length; i++) if (KURAL.tip[i][1].test(t)) { o.tip.push(KURAL.tip[i][0]); break; }
    }
    var m = ad.toLocaleLowerCase('tr').match(/(\d+(?:[.,]\d+)?)\s*(kg|gr|g|lt|l)\b/);
    if (m) { var n = parseFloat(m[1].replace(',', '.')), b = m[2] === 'g' || m[2] === 'gr' ? 'gr' : m[2] === 'l' || m[2] === 'lt' ? 'lt' : 'kg';
      if (n > 0) { o.agr.push(kova(n, b)); var x = ad.match(/(\d+)\s*[x×]\s*\d/i); o.agrT = (x ? x[1] + '×' : '') + String(m[1]).replace('.', ',') + ' ' + (b === 'gr' ? 'gr' : b === 'lt' ? 'lt' : 'kg'); } }
    return (C[s] = o);
  };
  window.psInd = function (s) { var u = (typeof URUN !== 'undefined' && URUN[s]) || []; return u[3] && u[3] > u[2] ? (u[3] - u[2]) / u[3] : 0; };
  window.psYeni = function (s) { var c = (window.CANLI || {})[s] || {}; return Date.parse(String(c.t || '').replace(' ', 'T')) || 0; };
  window.psRoz = function (s) {
    var o = window.psOz(s), L = [].concat(o.yas.slice(0, 1), o.ozel.slice(0, 1), o.agrT ? [o.agrT] : []);
    return L.length ? '<span class="psRoz">' + L.map(function (x) { return '<i>' + String(x).replace(/[&<>"]/g, '') + '</i>'; }).join('') + '</span>' : '';
  };
})();
