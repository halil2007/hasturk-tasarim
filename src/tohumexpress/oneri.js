// Tohum Express öneri motoru (çapraz satış): ürün sayfası "Birlikte iyi gider", sepet ve kategori sayfasındaki sepet
// çekmecesi önerileri ve Ürün Bul'un "Yanına iyi gider" kartı (items[].x) hep bu kurallarla üretilir.
// Tek kaynak bu dosyadır: scripts/tohumexpress-oneri-esitle.mjs bu dosyayı (export'suz) taslak sayfalardaki
// TAMAMLA_BAS … TAMAMLA_SON bloğuna yazar; scripts/tohumexpress-tamamla.mjs ve Ürün Bul verisi (urunbul-veri.py)
// Node'da aynı işlevi çağırır. Bağımlılık yok; tarayıcıda ve Node'da aynen çalışır.
//
// Girdi D:
//   urun  { slug: [ad, marka, fiyat, eski, stok(0/1), görsel] }  (sayfadaki URUN; numaralanabilir anahtarlar = ürünler)
//   kat   { slug: 'hasere' | 'ekipman' | 'yatak' | 'saksi' | 'toprak' | 'gubre' | 'fide' | 'sebze' | … }  (KAT_C; yoksa tahmin)
//   alt   { slug: ['alt kategori', …] }   (CANLI.alt)      fide { slug: 'Sebze Fideleri' | … }  (FALT)
//   ys    { slug: 'yatak' | 'saksi' }      (YS_KAT)         gizli(s) → bool       sezon(s) → 0..2 (ekim ayı yakınlığı)
//   ek    { z: { slug: [zararlı] }, p: { slug: 1 } (açıklamasında pompayla uygulandığı yazan ilaç),
//           bx: { slug: [slug] } (gerçek siparişlerde birlikte alınan), pop: { slug: puan } (satış/ilgi) }
// Kurallar yalnız ürün adı, kategori, alt kategori ve ürün açıklamasından çıkarılan alanlara dayanır; uydurma eşleşme yok.
// Gerekçe etiketleri kısa ve dürüsttür ("Ekim için", "Aynı zararlıya karşı"); satış dili ve istatistik yok.

export const ONERI_TP = { PF: 'hg-premium-fide-topragi', FT: 'hg-fide-topragi', CT: 'hg-tohum-cimlendirme-topragi', SAS: 'fide-sasirtma-topragi', POT: 'klasmann-potgrond-h-70-litre-ithal-fide-torfu',
  SST: 'solucan-gubreli-sebze-topragi', BV: 'hg-bol-verimli-sebze-topragi', CIL: 'hg-cilek-topragi', ARO: 'hg-aromatik-bitkiler-icin-saksi-topragi', CK: 'cim-kapama-topragi-leonarditli-formul',
  TAB: 'hindistan-cevizi-torfu-tablet-cocopeat-12-adet', COC: 'kullanima-hazir-cocopeat-torfu', COC5: 'cocopeat-hindistan-cevizi-torfu-5-kg', PER: 'tarim-perliti', VER: 'hg-vermikulit',
  LEO: 'leonardit-organik-toprak-duzenleyici', KSG: 'hasturk-kati-solucan-gubresi', SSG: 'hasturk-sivi-solucan-gubresi', GST: 'genel-saksi-topragi-ozel-karisim', LH: 'hg-lahanagiller-topragi', CIC: 'hg-cicek-topragi', CICO: 'cicek-actiran-osmocoteli-saksi-topragi-akilli-gubreli', KIL: 'hg-kil-bilyesi', KARISIM: 'kendi-toprak-karisimini-olustur' };
// Sepette biri varken ötekini önermenin anlamı olmayan (birbirinin yerine geçen) türler
// (pompaların el/manuel/akülü türleri tek grup: sepette bir pompa varken ikinci pompa önerilmez)
export const ONERI_YERINE = /^(toprak-|pompa-(el|manuel|akulu)$|yatak$|kule$|gubre-duzenleyici$)/;
export const oneriGrup = (t) => (/^pompa-(el|manuel|akulu)$/.test(t) ? 'pompa' : t);

export function oneriMotoru(D) {
  const U = D.urun || {}, KAT = D.kat || {}, ALT = D.alt || {}, FALT = D.fide || {}, YS = D.ys || {}, EK = D.ek || {};
  const Z = EK.z || {}, PZ = EK.p || {}, BX = EK.bx || {}, POP = EK.pop || {};
  const gizli = D.gizli || (() => false), sezon = D.sezon || (() => 0), TP = ONERI_TP;
  const TPS = new Set(Object.values(TP));
  const ad = (s) => String(U[s] ? U[s][0] : '').toLocaleLowerCase('tr');
  const altVar = (s, a) => (ALT[s] || []).includes(a);
  const fAlt = (s) => FALT[s] || (ALT[s] || []).find((a) => /Fide/.test(a)) || ''; // fide alt kategorisi (yeni fidelerde sabit liste yok; katalogdaki alt kategori)
  const LAHANAGIL = /lahana|brokoli|karnabahar|kale|alabas|pak-choi|tatsoi|romanesco|hardal/;
  const FIDELI = /domates|biber|patl[ıi]can|lahana|brokoli|karnabahar|marul|kereviz|p[ıi]rasa|enginar|kabak|h[ıi]yar|salatal[ıi]k|karpuz|kavun|bamya|alaba[sş]|kuşkonmaz|kuskonmaz/i;
  const AROMA_FIDE = /nane|maydanoz|dereotu|adacayi|itir|feslegen|reyhan|kekik|biberiye|rezene/;
  // Bitki grupları: besin adı ↔ özel toprak adı (orkide besini → orkide toprağı …)
  const BITKI = [['orkide', /orkide|orchid/, /orkide/], ['kaktus', /kaktüs|sukulent|cactus/, /kaktüs|sukulent|aloe|paşa kılıcı/],
    ['yaprak', /yeşil yapraklı|salon|evergreen/, /salon|monstera|benjamin|sarmaşı|difenbahya|para ağacı|şeflera|fil kulağı|ejder|yuka|kauçuk|areka|pilea|zamia|dua çiçeği|barış çiçeği/],
    ['cicekli', /çiçekli|petal/, /^(?!.*(lotus|nilüfer)).*(çiçe|menekşe|sardunya|begonvil|antoryum|yasemin|hibiscus|gül)/]]; // su bitkisi (nilüfer) toprağı saksı çiçeğine değil
  const bitkiGrup = (s, i) => { const a = ad(s); const g = BITKI.find((b) => b[i].test(a)); return g ? (i === 2 && g[0] === 'cicekli' && BITKI[2][2].test(a) ? 'yaprak' : g[0]) : ''; };

  // Ürün ailesi: aynı ürünün başka boyutu (addaki ilk ölçüye kadar; "İnsektisit Plus 500 Ml" = "İnsektisit Plus 1 Lt")
  const AILE = {};
  const aile = (s) => { if (AILE[s] !== undefined) return AILE[s]; const w = ad(s).replace(/ı/g, 'i').split(/\s[|+(]|\s[-–]\s/)[0].replace(/[^a-z0-9çğöşü]+/g, ' ').trim().split(' ');
    const i = w.findIndex((x) => /^\d/.test(x)); return (AILE[s] = (i >= 2 ? w.slice(0, i) : w.filter((x) => !/^\d/.test(x) && !/^(lt|l|ml|gr|g|kg|litre|adet|cm|mm|m|x)$/.test(x))).join(' ')); };
  // Adın başı aynı ama türü farklı ürünler (kule ↔ kat ilavesi, yatak ↔ destek ünitesi) aile sayılmaz; ilaçta biçim farkı (sprey ↔ sıvı) yine ailedir
  const ayniAile = (a, b) => { if (a === b) return true; const x = aile(a), y = aile(b); if (x === y) return true;
    if (tur(a) !== tur(b) && !(/^hasere/.test(tur(a)) && /^hasere/.test(tur(b)))) return false;
    return (/ /.test(x) && y.startsWith(x + ' ')) || (/ /.test(y) && x.startsWith(y + ' ')); };

  // Ana kategori (canlı katalogdaki kategori; yoksa sayfadaki veriden tahmin)
  const katOf = (s) => {
    if (s === TP.KARISIM) return 'toprak';
    if (KAT[s]) return KAT[s];
    if (fAlt(s)) return 'fide';
    if (YS[s]) return YS[s];
    const a = ad(s);
    if (TPS.has(s) || (!/tohum/.test(a) && /toprağı|toprak\b|torf|perlit|vermik|cocopeat|kokopit|coco|pomza|bilye|hidroton|taş(?![a-zçğıöşü])|gübre|leonardit|biochar|hümik|humix|hümix|besin|sprey|boncuk|parlatıcı|set\b|seti/.test(a))) return /gübre|leonardit|biochar|hümik|hümix|humix|besin|sprey|boncuk|parlatıcı/.test(a) && !/toprağı|torf|cocopeat/.test(a) ? 'gubre' : 'toprak';
    if (/ayi-sebze/.test(s)) return 'set';
    if (/cim|yonca|ucgul/.test(s)) return 'cim';
    if (/cicek|lavanta|kadife|karagoz|menekse|nergis|papatya|petunya|karanfil|zinya|gazanya|sebboy|gelincik/.test(s)) return 'cicek';
    if (/cilek/.test(s)) return 'meyve';
    if (/biberiye|nane|reyhan|feslegen|kekik|tarhun|maydanoz|dereotu|dere-otu|tere|roka/.test(s)) return 'aroma';
    return 'sebze';
  };

  // ---- Ürün türü (öneri kurallarının anahtarı) ----
  const TUR = {};
  const tur = (s) => {
    if (TUR[s]) return TUR[s];
    const a = ad(s), k = katOf(s), u = U[s];
    let t = '';
    if (!u) t = '';
    else if (s === TP.KARISIM) t = 'karisim';
    else if (!(+u[2] > 0)) t = 'dijital';
    else if (k === 'hasere') t = altVar(s, 'Fare İlaçları') || /fare|sıçan/.test(a) ? 'hasere-fare' : /\bset\b|seti|paketi/.test(a) ? 'hasere-set'
      : PZ[s] || (/konsantre/.test(a) || (/\d+([.,]\d+)?\s*(lt|litre)\b/.test(a) && !/sprey|kovucu/.test(a))) ? 'hasere-sivi' : 'hasere-hazir';
    else if (k === 'ekipman') {
      if (/bahçe arabası tekerleği/.test(a)) t = 'araba-parca';
      else if (/bahçe arabası/.test(a)) t = 'bahce-arabasi';
      else if (/sulama aparatı/.test(a)) t = 'sulama-aparat';
      else if (/sulama bidonu|sulama kabı/.test(a)) t = 'sulama-kap';
      else if (/bahçe çiti/.test(a)) t = 'cit';
      else if (altVar(s, 'Bahçe Mobilyası ve Depolama') || /depolama sandığı|tabure|sehpa/.test(a)) t = 'mobilya';
      else if (altVar(s, 'İlaçlama Pompası Yedek Parçası') || /yedek parça|uyumlu .*(çubu|tetik|hortum)/.test(a)) t = 'pompa-parca';
      else if (altVar(s, 'İlaçlama Pompaları') || /pompa|püskürtücü|pulverizatör/.test(a)) t = altVar(s, 'Akülü / Şarjlı İlaçlama Pompaları') || /akülü|şarjlı|lityum|elektrikli/.test(a) ? 'pompa-akulu'
        : altVar(s, 'El Tipi İlaçlama Pompası') || /püskürtücü|el tipi/.test(a) ? 'pompa-el' : 'pompa-manuel';
      else if (/hortum/.test(a)) t = 'sulama-hortum';
      else if (/tabanca/.test(a)) t = 'sulama-tabanca';
      else if (/fide dikme|soğanı ekme|dikim/.test(a)) t = 'alet-dikim';
      else if (/makas|testere/.test(a)) t = 'alet-budama';
      else if (/kenar çiti|ayırıcı|ayracı/.test(a)) t = 'alet-ayirici';
      else if (/karıştırma kabı/.test(a)) t = 'alet-kap';
      else t = 'alet-toprak';
    } else if (k === 'bitki') t = (/\byapay\b/.test(a) && !/yapay çiçekli/.test(a)) || ['Yapay Ağaçlar ve Bitkiler', 'Yapay Çiçekler ve Buketler', 'Yapay Yılbaşı Ağaçları'].some((x) => altVar(s, x)) ? 'bitki-yapay' : altVar(s, 'Kaktüs ve Sukulentler') || /kaktüs|sukulent/.test(a) ? 'bitki-kaktus' : /orkide/.test(a) || altVar(s, 'Orkideler') ? 'bitki-orkide' : 'bitki';
    else if (k === 'yatak') t = /kat ilavesi|tekerlek seti/.test(a) ? 'kule-ek' : /kule/.test(a) ? 'kule' : /destek ünitesi|uzatma seti/.test(a) ? 'yatak-ek' : 'yatak';
    else if (k === 'saksi') t = /viyol|fide yetiştirme fanusu/.test(a) ? 'viyol' : /hidroponik/.test(a) ? 'hidroponik' : /dikim seti/.test(a) ? 'alet-kaktus'
      : /askısı/.test(a) || altVar(s, 'Saksı Aksesuarları') ? 'saksi-aksesuar' : altVar(s, 'Vazolar') || /kesme çiçek vazosu|\svazo$/.test(a) ? 'vazo'
      : /orkide/.test(a) ? 'saksi-orkide' : /kaktüs|arajman|aranjman/.test(a) ? 'saksi-kaktus' : /sera saksısı|ayaklı bahçe saksısı/.test(a) ? 'saksi-sera'
      : altVar(s, 'Balkon Saksıları') || altVar(s, 'Askılı ve Duvar Saksıları') || /balkon|askılı|duvar saksı|makrome/.test(a) ? 'saksi-balkon'
      : altVar(s, 'Bahçe ve Dış Mekân Saksıları') || /bahçe saksı/.test(a) ? 'saksi-bahce' : 'saksi';
    else if (k === 'fide' || fAlt(s)) { const f = fAlt(s); t = /Çilek/.test(f) ? 'fide-cilek' : /Paket/.test(f) ? (/cilek/.test(s) ? 'fide-paket-cilek' : 'fide-paket') : /Çiçek/.test(f) ? 'fide-cicek' : AROMA_FIDE.test(s) ? 'fide-aroma' : LAHANAGIL.test(s) ? 'fide-lahana' : 'fide-sebze'; }
    else if (k === 'toprak' || k === 'gubre') {
      if (/\bset\b|seti|paketi|kampanya/.test(a)) t = 'set';
      else if (/tablet/.test(a)) t = 'toprak-fide';
      else if (/cocopeat|kokopit|coco /.test(a) && !/toprağı/.test(a)) t = 'katki-cocopeat';
      else if (/çim kapama/.test(a)) t = 'toprak-cim';
      else if (/düzenleyici|\bleonardit\b|biochar|hümik asit|hümix/.test(a)) t = 'gubre-duzenleyici';
      else if (/çimlendirme|fide toprağı|fide torfu/.test(a)) t = 'toprak-fide';
      else if (/şaşırtma/.test(a)) t = 'toprak-sasirtma';
      else if (/toprağı|toprak\b/.test(a)) t = /çilek/.test(a) ? 'toprak-cilek' : /aromatik/.test(a) ? 'toprak-aroma' : /sebze|lahanagil/.test(a) ? 'toprak-sebze'
        : /genel|bitki toprağı|organik toprak|orman toprağı|akıllı bitki|mezar/.test(a) ? 'toprak-genel' : 'toprak-ozel';
      else if (/perlit/.test(a)) t = 'katki-perlit';
      else if (/vermik/.test(a)) t = 'katki-vermikulit';
      else if (/torf|sphagnum/.test(a)) t = 'katki-torf';
      else if (/bilye|hidroton|pomza|taş(?![a-zçğıöşü])/.test(a)) t = 'katki-drenaj';
      else if (/solucan/.test(a)) t = 'gubre-solucan';
      else if (/besin/.test(a)) t = 'besin';
      else if (/sprey|parlatıcı|boncuk|hijyen/.test(a)) t = 'bakim';
      else t = 'diger';
    } else if (k === 'set') t = 'tohum-set';
    else if (k === 'cim') t = 'tohum-cim';
    else if (k === 'cicek') t = 'tohum-cicek';
    else if (k === 'meyve') t = /cilek/.test(s) || /çilek/.test(a) ? 'tohum-cilek' : 'tohum-dogrudan';
    else if (k === 'aroma') t = 'tohum-aroma';
    else if (['sebze', 'ata'].includes(k)) t = FIDELI.test(a) ? 'tohum-fideli' : 'tohum-dogrudan';
    else t = 'diger';
    return (TUR[s] = t);
  };

  // ---- Aday havuzları ----
  const TUM = Object.keys(U);
  const satilir = (x) => U[x] && U[x][4] && +U[x][2] > 0 && !gizli(x);
  const SIRA = {}; TUM.forEach((x, i) => { SIRA[x] = i; });
  // Havuz sırası: gerçek siparişlerde birlikte alınan, popüler (satış/ilgi), ekim zamanı gelen, sitedeki sıra
  const sirala = (L, s) => { const bx = new Set(BX[s] || []); return L.slice().sort((a, b) => (bx.has(b) - bx.has(a)) || ((POP[b] || 0) - (POP[a] || 0)) || (sezon(b) - sezon(a)) || (SIRA[a] - SIRA[b])); };
  const HAV = {};
  const havuz = (...K) => { const k = K.join(','); return HAV[k] || (HAV[k] = TUM.filter((x) => K.includes(tur(x)) && satilir(x))); };
  const T = (s, ...K) => sirala(havuz(...K), s);
  const P = (...k) => k.map((x) => TP[x]);
  const zarar = (s) => { const L = (Z[s] || []).slice(); (ALT[s] || []).forEach((a) => { const m = { 'Hamamböceği ve Karınca İlaçları': ['hamamböceği', 'karınca'], 'Tahtakurusu İlaçları': ['tahtakurusu'], 'Sinek İlaçları': ['sinek'], 'Kene ve Akar Ürünleri': ['kene', 'akar'], 'Fare İlaçları': ['fare'] }[a]; (m || []).forEach((z) => { if (!L.includes(z)) L.push(z); }); }); return L; };
  const BICIM = (x) => (/jel|gel/.test(ad(x)) ? 'jel' : /sprey/.test(ad(x)) ? 'sprey' : /toz/.test(ad(x)) ? 'toz' : /blok|pasta|tane|yem/.test(ad(x)) ? 'yem' : tur(x) === 'hasere-sivi' ? 'sivi' : 'diger');
  // Aynı zararlıya karşı: ortak hedef sayısı, farklı uygulama biçimi (jel ↔ sıvı) önde, aynı aile değil
  const ayniHedef = (s) => { const A = zarar(s), b = BICIM(s); return havuz('hasere-sivi', 'hasere-hazir', 'hasere-fare').filter((x) => !ayniAile(x, s))
    .map((x) => [x, zarar(x).filter((z) => A.includes(z)).length, BICIM(x) !== b ? 1 : 0]).filter((x) => x[1] > 0)
    .sort((p, q) => (q[1] + q[2] * 0.5) - (p[1] + p[2] * 0.5) || ((POP[q[0]] || 0) - (POP[p[0]] || 0)) || SIRA[p[0]] - SIRA[q[0]]).map((x) => x[0]); };
  const litre = (s) => { const m = ad(s).match(/(\d+([.,]\d+)?)\s*(lt|litre|l)\b/); return m ? +m[1].replace(',', '.') : 0; };
  // Sıvı ilaç için pompa: küçük ambalaja el tipi (2 Lt), 5 Lt ve üstüne 5–10 Lt basınçlı pompa
  const ilacPompa = (s) => { const v = litre(s), el = T(s, 'pompa-el').filter((x) => !/köpük|şarjlı/.test(ad(x))).sort((a, b) => (/\b2 lt\b/.test(ad(b)) - /\b2 lt\b/.test(ad(a)))),
      bas = T(s, 'pompa-manuel').filter((x) => { const l = litre(x); return l >= 5 && l <= 10; }); return v >= 5 ? [...bas.slice(0, 1), ...el.slice(0, 1)] : [...el.slice(0, 1), ...bas.slice(0, 1)]; };
  // Pompayla uygulanan ilaç (açıklamasında pompa geçen ya da konsantre); el pompasına küçük ambalaj önde
  // Pompa türünden bağımsız: ambalajı pompanın haznesine sığan (el tipinde hazne yazmıyorsa 2 Lt) önde, sonra ucuzdan pahalıya
  const pompaIlac = (s) => { const L = sirala(havuz('hasere-sivi').filter((x) => PZ[x] || /konsantre/.test(ad(x))), s), h = litre(s) || (tur(s) === 'pompa-el' ? 2 : Infinity), sig = (x) => (litre(x) <= h ? 0 : 1);
    return L.sort((a, b) => sig(a) - sig(b) || +U[a][2] - +U[b][2]); };
  const parcaUyum = (x) => /^(uzman|pomsan|delta)\b/.test(ad(x)) && tur(x) === 'pompa-manuel';
  const fideler = (s, re, sl) => sirala(TUM.filter((x) => fAlt(x) && satilir(x) && re.test(fAlt(x)) && (!sl || sl.test(x))), s);
  const sebzeFide = (s) => { const A = fideler(s, /Paket/, /^(?!cilek)/), B = fideler(s, /Sebze/).sort((a, b) => /kuskonmaz/.test(a) - /kuskonmaz/.test(b)) /* çok yıllık, kalıcı yer isteyen kuşkonmaz genel listede sonda */, C = fideler(s, /Yeşillik/).filter((x) => !AROMA_FIDE.test(x)), L = [...A.slice(0, 1)];
    for (let i = 0; i < Math.max(B.length, C.length); i++) { if (B[i]) L.push(B[i]); if (C[i]) L.push(C[i]); } return L; };
  const aromaFide = (s) => fideler(s, /Yeşillik/, AROMA_FIDE);
  const tohum = (s, ...K) => T(s, ...K.map((k) => 'tohum-' + k));
  // Yatak: balkon/teras ve küçük modüler yataklar önde (fide ve toprakla birlikte en sık kurulanlar)
  const yataklar = (s) => sirala(havuz('yatak').filter((x) => /no:(1|4) |balkon|sehpalı/.test(ad(x))), s);
  const enDar = (s) => { const m = ad(s).match(/\((\d+)\s*[x×]\s*(\d+)\)/); return m ? Math.min(+m[1], +m[2]) : 0; };
  const seri = (s) => (/yonca/.test(ad(s)) ? 'yonca' : /yediveren/.test(ad(s)) ? 'yediveren' : '');
  const besinGrup = (s, g) => T(s, 'besin').filter((x) => bitkiGrup(x, 1) === g);
  const toprakGrup = (s, g) => { const L = T(s, 'toprak-ozel').filter((x) => bitkiGrup(x, 2) === g), b = BITKI.find((y) => y[0] === g), on = (x) => b[1].test(ad(x)) || (g === 'cicekli' && (x === TP.CIC || x === TP.CICO));
    return b ? [...L.filter(on), ...L.filter((x) => !on(x))] : L; }; // adı doğrudan gruba uyan (kaktüs toprağı; çiçekli grupta çiçek toprakları) önde
  const ilk = (L, n) => L.filter((x) => satilir(x)).slice(0, n);
  const genelBesin = (s) => T(s, 'besin').filter((x) => /genel|tüm bitki/.test(ad(x)));
  const SAKSI = ['saksi', 'saksi-balkon', 'saksi-bahce']; // genel amaçlı saksılar (orkide/kaktüs/sera saksısı ayrı)
  const sulama = (s) => T(s, 'sulama-kap', 'sulama-aparat').filter((x) => x !== s);
  // ---- Canlı bitkiler: türe özel toprak, bitki grubuna göre besin, boya göre dekoratif saksı ----
  // Türe özel toprak: bitkinin adındaki tür adı ↔ toprağın adındaki tür adı (ilk eşleşen); yoksa iç mekân / çiçekli / dış mekân genel toprağı
  const BTOP = [[/atatürk çiçeği|ponsetya|poinsettia/, 'hg-ataturk-cicegi-topragi'], [/zeytin/, 'hg-zeytin-agaci-topragi'], [/bonsai|ginseng|ligustrum/, 'hg-bonsai-saksi-topragi'],
    [/limon/, 'limon-agaci-topragi-ozel-organik-karisim'], [/areka|dypsis/, 'areka-palmiyesi-topragi'], [/monstera|deve taban|philodendron|rhaphidophora/, 'hg-monstera-deve-tabani-topragi'],
    [/patos|pothos|epipremnum|scindapsus|syngonium|ok başı|sarmaşı|hedera/, 'hg-salon-sarmasigi-topragi'], [/pilea|çin para/, 'hg-cin-para-cicegi-pilea-saksi-topragi'],
    [/paşa kılıcı|sansevieria/, 'pasa-kilici-sansevieria-topragi'], [/kauçuk|elastica|lyrata/, 'kaucuk-agaci-topragi'], [/benjamin|ağlayan incir|ficus/, 'hg-benjamin-saksi-topragi'],
    [/dua çiçeği|kalatya|calathea/, 'hg-dua-cicegi-saksi-topragi'], [/starliçe|strelitzia|cennet kuşu/, 'hg-starlice-cennet-kusu-topragi'], [/fil kulağı|alocasia/, 'hg-fil-kulagi-topragi'],
    [/dracaena|dracena|draçena|dragon|kordilin|cordyline/, 'hg-ejder-agaci-topragi'], [/fil ayağı|nolina|beaucarnea/, 'kaktus-ve-sukulent-topragi'], [/yuka|yucca/, 'yuka-yucca-topragi-ozel-karisim'],
    [/aloe/, 'hg-aloe-vera-topragi'], [/barış çiçeği|spatifilyum|spathiphyllum/, 'baris-cicegi-spathiphyllum-topragi'], [/difenbahya|dieffenbachia/, 'hg-difenbahya-saksi-topragi'],
    [/para ağacı|pachira/, 'hg-para-agaci-saksi-topragi'], [/şeflera|schefflera/, 'hg-seflera-schefflera-topragi'], [/antoryum|anthurium/, 'hg-antoryum-cicegi-topragi'],
    [/zamia|zamioculcas/, 'hg-zamia-saksi-topragi'], [/\bgül\b/, 'hg-gul-topragi-gullere-ozel-toprak-karisimi'], [/açelya|azalea|funda|calluna/, 'yaban-mersini-ve-ortanca-topragi'],
    [/lilyum|zambak|gala çiçeği|zantedeschia/, 'hg-soganli-ve-yumrulu-bitkiler-topragi'], [/orkide|phalaenopsis|cymbidium/, 'gartengold-orkide-topragi'],
    [/kaktüs|sukulent|crassula|echeveria|eçeverya|euphorbia|sedum|senecio|tesbih|ceropegia|kalp kalbe|opuntia|cereus|rhipsalis|kalanşo|kalanchoe|dikenler tacı/, 'kaktus-ve-sukulent-topragi'],
    [/picea|çam ağacı|şimşir|buxus|mersin/, TP.GST]];
  const CICEKLI = /antoryum|anthurium|barış çiçeği|spatifilyum|guzman|vriesea|alev kılıcı|aechmea|eşmeya|begony|sıklamen|cyclamen|kalanşo|kalanchoe|medine gülü|atatürk çiçeği|açelya|funda|lilyum|gala çiçeği|kasımpatı|\bgül\b|yasemin|ruj çiçeği|hoya|yılbaşı çiçeği|ateş kirazı|dikenler tacı|turuncu çiçek/;
  const PARLAK = /kauçuk|ficus|benjamin|ağlayan incir|monstera|deve taban|philodendron|zamia|şeflera|antoryum|anthurium|difenbahya|herdemyeşil|aglaonema|kroton|para ağacı|dracaena|dracena|draçena|dragon|kordilin|salon yaprağı|patos|pothos|syngonium|fil kulağı|alocasia|areka|kentia|palmiye|yuka|starliçe/;
  const canli = (s) => katOf(s) === 'bitki' && tur(s) !== 'bitki-yapay';
  const havaBitkisi = (s) => /hava bitkisi|tillandsia|şans bambusu|bamboo/.test(ad(s)); // toprak önerilmez (hava bitkisi; suda tutulabilen şans bambusu aranjmanı)
  const hediye = (s) => /hediye|mum seti|kokulu mum|kutulu|dekor seti|kış dekoru/.test(ad(s));
  const bitkiToprak = (s) => { if (!canli(s) || havaBitkisi(s) || hediye(s)) return ''; const a = ad(s), r = BTOP.find((x) => x[0].test(a)); if (r) return r[1];
    return ((altVar(s, 'Dış Mekân Bitkileri') && !altVar(s, 'İç Mekân Bitkileri')) || altVar(s, 'Dış Mekân ve Bahçe Bitkileri')) ? TP.GST : bGrup(s) === 'cicekli' ? TP.CIC : 'salon-bitkilerine-ozel-toprak-karisimi'; };
  const bGrup = (s) => { const t = tur(s), a = ad(s); if (t === 'bitki-orkide') return 'orkide'; if (t === 'bitki-kaktus' || bitkiToprak0(s) === 'kaktus-ve-sukulent-topragi') return 'kaktus';
    return CICEKLI.test(a) || (altVar(s, 'Çiçekli Bitkiler') && !altVar(s, 'Yeşil Yapraklı Bitkiler')) || altVar(s, 'Çiçekli Saksı Bitkileri') ? 'cicekli' : 'yaprak'; };
  const bitkiToprak0 = (s) => { const r = BTOP.find((x) => x[0].test(ad(s))); return r ? r[1] : ''; };
  // Boy: addaki ilk "40-50 cm" aralığının üst değeri; yoksa alt kategori (Büyük/Orta/Küçük) ya da XL/XXL
  const boy = (s) => { const m = ad(s).match(/(\d{2,3})(?:\s*[-–]\s*(\d{2,3}))?\s*cm/); if (m) { const h = +(m[2] || m[1]); return h >= 75 ? 'b' : h >= 40 ? 'o' : 'k'; }
    return altVar(s, 'Büyük Bitkiler (75 cm ve üzeri)') || /\bxx?l\b/.test(ad(s)) ? 'b' : altVar(s, 'Küçük Bitkiler (15-40 cm)') || altVar(s, 'Mini Bitkiler (0-15 cm)') ? 'k' : 'o'; };
  const SAKSI_B = /palmiye|luna|vega|sahra|kumsal|lilyum vazo|villa bahçe|lale bahçe|kuple/, SAKSI_O = /küre|atlas|istanbul|hasır|hisar|villa kare|kemer bahçe/;
  const saksiBoy = (x) => (SAKSI_B.test(ad(x)) ? 'b' : SAKSI_O.test(ad(x)) ? 'o' : 'k');
  // Mekâna göre: dış mekân bitkisine bahçe ve dış mekân saksısı, öbürlerine (iç mekân, yapay) iç mekân ve dekoratif saksı; sarkan bitkiye askılı/makrome saksı
  const disMekan = (s) => ((altVar(s, 'Dış Mekân Bitkileri') && !altVar(s, 'İç Mekân Bitkileri')) || altVar(s, 'Dış Mekân ve Bahçe Bitkileri'));
  const dekorSaksi = (s, b) => { if ((altVar(s, 'Sarkan ve Sarmaşık Bitkiler') || altVar(s, 'Patos, Philodendron ve Sarkan Bitkiler')) && b !== 'b') return T(s, 'saksi-balkon').filter((x) => /askılı|makrome/.test(ad(x)));
    return T(s, disMekan(s) ? 'saksi-bahce' : 'saksi').filter((x) => !/vakum|\bset\b|\d'l[ıiuü] set/.test(ad(x)) && saksiBoy(x) === b); };
  // Bitki kendi dekoratif saksısıyla geliyorsa (Seramik Saksılı, Askılı, set, hediye kutusu) saksı önerilmez
  const saksiVar = (s) => /saksılı|saksıda|askılı|\bset\b|seti\b|\d'l[ıiuü]|paket|hediye|kutulu|toptan/.test(ad(s));
  // Meyve ağacı, zeytin ve dış mekân bitkisine (toprağı salon/çiçek toprağı değil) genel bitki besini; hava bitkisine de genel besin
  const DIS_TOPRAK = new Set(['hg-zeytin-agaci-topragi', 'limon-agaci-topragi-ozel-organik-karisim', 'hg-gul-topragi-gullere-ozel-toprak-karisimi', TP.GST]);
  const bitkiBesin = (s) => { const g = bGrup(s); if (havaBitkisi(s) || DIS_TOPRAK.has(bitkiToprak(s))) return genelBesin(s); return [...besinGrup(s, g === 'cicekli' ? 'cicekli' : g), ...genelBesin(s)]; };
  // Ters yön: bu toprağa / besine / saksıya uyan, satışta olan canlı bitkiler (tedarikçinin çok satan sırasıyla, ek.pop)
  const BITKILER = () => HAV._bitki || (HAV._bitki = TUM.filter((x) => canli(x) && satilir(x) && !hediye(x)));
  const topragaUygun = (s) => sirala(BITKILER().filter((x) => bitkiToprak(x) === s), s);
  const besineUygun = (s) => { const g = bitkiGrup(s, 1); return g ? sirala(BITKILER().filter((x) => bGrup(x) === g && !havaBitkisi(x)), s) : []; };
  const saksiyaUygun = (s) => { const b = saksiBoy(s); return sirala(BITKILER().filter((x) => !saksiVar(x) && !havaBitkisi(x) && boy(x) === b && tur(x) !== 'bitki-orkide'), s); };
  // Bakım ve yetiştirme setleri: içerik adından grup (setin içindeki ürünlerin tekli hali sete, set de içindekilere önerilmez)
  const setGrup = (s) => { const a = ad(s); return /orkide/.test(a) ? 'orkide' : /kaktüs|sukulent/.test(a) ? 'kaktus' : /limon/.test(a) ? 'limon' : /yaban mersini/.test(a) ? 'yaban' : /çiçek toprağı/.test(a) ? 'cicek'
    : /çilek/.test(a) ? 'cilek' : /solucan|gübre|hümix|üçlü set|canlandırma/.test(a) ? 'gubre' : /cocopeat|perlit/.test(a) ? 'karisim' : ''; };
  const setler = (s, g) => (g ? T(s, 'set').filter((x) => setGrup(x) === g) : []);
  const SET_TOPRAK = { 'limon-agaci-topragi-ozel-organik-karisim': 'limon', 'yaban-mersini-ve-ortanca-topragi': 'yaban', [TP.CIC]: 'cicek' }; // türe özel toprağı bir bakım setinde olan bitkiler

  // ---- Kurallar: tür → [başlık, alt başlık, [[gerekçe, aday listesi, en çok], …]] ----
  const KURAL = {
    'tohum-fideli': (s) => ['Tohumu fide toprağında başlatın', 'Viyolde çimlendirme ve fide yetiştirme için', [['Ekim için', [...P('PF', 'CT', 'TAB', 'FT'), ...T(s, 'toprak-fide')], 2], ['Fide yetiştirmek için', T(s, 'viyol'), 1], ['Şaşırtma için', P('SAS'), 1], ['Beslemek için', P('SSG'), 1]]],
    'tohum-dogrudan': (s) => ['Ekeceğiniz toprağı hazırlayın', 'Doğrudan toprağa ekilen sebzeler için', [['Ekim toprağı', [...P('BV', 'SST'), ...T(s, 'toprak-sebze')], 2], ['Beslemek için', P('KSG', 'SSG'), 2], ['Yetiştirme alanı', yataklar(s), 1]]],
    'tohum-aroma': (s) => ['Aromatik bitkiler için toprak', 'Çimlendirme ve saksıda yetiştirme için', [['Saksı toprağı', P('ARO'), 1], ['Ekim için', P('PF', 'TAB', 'CT'), 2], ['Fide yetiştirmek için', T(s, 'viyol'), 1], ['Beslemek için', P('SSG'), 1]]],
    'tohum-cicek': (s) => ['Çiçek tohumunu ince yapılı toprakta çimlendirin', 'Çimlendirme ve saksıya şaşırtma için', [['Ekim için', P('PF', 'CT'), 2], ['Fide yetiştirmek için', T(s, 'viyol'), 1], ['Karışım için', P('VER', 'PER'), 1], ['Beslemek için', P('SSG'), 1]]],
    'tohum-cilek': (s) => ['Çilek için hazır toprak', 'Saksıda ve yatakta çilek yetiştirme için', [['Çilek toprağı', P('CIL'), 1], ['Ekim için', P('PF', 'TAB'), 2], ['Hazır fide', fideler(s, /Çilek/), 2], ['Beslemek için', P('SSG'), 1]]],
    'tohum-cim': (s) => ['Ekimden sonra tohumun üstünü örtün', 'Çim ekimi ve bakımı için', [['Tohumu örtmek için', P('CK'), 1], ['Toprak düzenleyici', P('LEO'), 1], ['Beslemek için', P('KSG'), 1], ['Çim alanı kenarı', T(s, 'alet-ayirici'), 1]]],
    'tohum-set': (s) => ['Seti fide toprağında başlatın', 'Aylık setteki tohumları çimlendirmek için', [['Ekim için', P('PF', 'TAB', 'CT'), 2], ['Fide yetiştirmek için', T(s, 'viyol'), 1], ['Beslemek için', P('SSG'), 1]]],
    'fide-sebze': (s) => ['Fideyi besleyici toprağa dikin', 'Dikim çukuru, saksı ve yatak için', [['Dikim toprağı', [...P('BV', 'SST'), ...T(s, 'toprak-sebze')], 2], ['Beslemek için', P('KSG', 'SSG'), 2], ['Dikim için', T(s, 'alet-dikim'), 1], ['Yetiştirme alanı', [...yataklar(s).slice(0, 1), ...T(s, 'saksi-sera')], 2]]],
    'fide-lahana': (s) => ['Lahanagil fidesini lahanagiller toprağına dikin', 'Lahana, brokoli, karnabahar ve kale için', [['Dikim toprağı', [...P('LH', 'BV', 'SST')], 2], ['Beslemek için', P('KSG', 'SSG'), 2], ['Dikim için', T(s, 'alet-dikim'), 1], ['Yetiştirme alanı', yataklar(s), 1]]],
    'fide-cicek': (s) => ['Çiçek fidesini çiçek toprağına dikin', 'Saksı, balkon kasası ve bahçe için', [['Saksı toprağı', P('CIC', 'CICO'), 2], ['Saksı', T(s, 'saksi-balkon', 'saksi'), 1], ['Beslemek için', P('SSG'), 1], ['Saksı dibine drenaj', P('KIL'), 1]]],
    'fide-paket': (s) => ['Fideleri besleyici toprağa dikin', 'Bahçe yatağı, saksı ve dikim çukuru için', [['Dikim toprağı', [...P('BV', 'SST'), ...T(s, 'toprak-sebze')], 2], ['Beslemek için', P('KSG', 'SSG'), 2], ['Yetiştirme alanı', yataklar(s), 2], ['Dikim için', T(s, 'alet-dikim'), 1]]],
    'fide-paket-cilek': (s) => ['Çilek ve yeşillik fideleri için toprak', 'Çilekler çilek toprağına, yeşillikler sebze toprağına', [['Çilek toprağı', P('CIL'), 1], ['Dikim toprağı', P('BV'), 1], ['Beslemek için', P('SSG', 'KSG'), 2], ['Yetiştirme alanı', [...T(s, 'kule'), ...yataklar(s)], 2]]],
    'fide-aroma': (s) => ['Aromatik fideler için saksı toprağı', 'Saksıya dikim ve bakım için', [['Saksı toprağı', P('ARO'), 1], ['Beslemek için', P('SSG', 'KSG'), 2], ['Dikim için', T(s, 'alet-dikim'), 1], ['Yetiştirme alanı', [...T(s, 'kule').slice(0, 1), ...T(s, 'saksi-balkon')], 2]]],
    'fide-cilek': (s) => ['Çilek fidesini çilek toprağına dikin', 'Saksı, yatak ve kule için', [['Çilek toprağı', P('CIL'), 1], ['Beslemek için', P('SSG', 'KSG'), 2], ['Yetiştirme alanı', T(s, 'kule'), 2]]],
    'karisim': (s) => ['Karışımınıza dikebilecekleriniz', 'Fideler ve gübre', [['Dikmek için', [...sebzeFide(s).slice(0, 4), ...fideler(s, /Çilek/).slice(0, 1), ...aromaFide(s).slice(0, 1)], 6], ['Beslemek için', P('SSG', 'KSG'), 2]]],
    'toprak-fide': (s) => ['Bu toprakla çimlendirebileceğiniz tohumlar', 'Fideyle başlatılan sebze, aromatik ve çiçek tohumları', [['Ekim için', [...tohum(s, 'fideli').slice(0, 4), ...tohum(s, 'aroma').slice(0, 2), ...tohum(s, 'cicek').slice(0, 2)], 8], ['Fide yetiştirmek için', T(s, 'viyol'), 1], ['Karışım için', P('PER', 'VER'), 2], ['Beslemek için', P('SSG'), 1]]],
    'toprak-sasirtma': (s) => ['Şaşırtacağınız fideler için tohumlar', 'Viyolden saksıya alınan sebzeler', [['Ekim için', tohum(s, 'fideli'), 6], ['Fide yetiştirmek için', [...P('PF'), ...T(s, 'viyol')], 2], ['Beslemek için', P('SSG'), 1]]],
    'toprak-sebze': (s) => { const lh = /lahana/.test(ad(s)); return ['Bu toprağa dikebileceğiniz fideler', lh ? 'Lahanagil fideleri ve gübre' : 'Sebze fideleri, yatak ve gübre', [['Dikmek için', lh ? fideler(s, /Sebze|Yeşillik/, LAHANAGIL) : sebzeFide(s), 6], ['Beslemek için', P('KSG', 'SSG'), 2], ['Yetiştirme alanı', yataklar(s), 2], ['Doğrudan ekim', tohum(s, 'dogrudan'), 3]]]; },
    'toprak-cilek': (s) => ['Bu toprağa dikebileceğiniz çilekler', 'Çilek fideleri, tohumu ve gübre', [['Dikmek için', [...fideler(s, /Çilek/), ...fideler(s, /Paket/, /cilek/), ...tohum(s, 'cilek')], 4], ['Beslemek için', P('SSG'), 1], ['Yetiştirme alanı', T(s, 'kule'), 2]]],
    'toprak-aroma': (s) => ['Bu toprakla yetiştirebileceğiniz aromatikler', 'Aromatik fide ve tohumlar', [['Dikmek için', aromaFide(s), 4], ['Ekim için', tohum(s, 'aroma'), 3], ['Beslemek için', P('SSG'), 1], ['Saksı', T(s, 'saksi-balkon'), 1]]],
    'toprak-cim': (s) => ['Bu toprakla örteceğiniz çim tohumları', 'Çim ve yonca tohumları', [['Ekim için', tohum(s, 'cim'), 4], ['Toprak düzenleyici', P('LEO'), 1], ['Beslemek için', P('KSG'), 1]]],
    'toprak-ozel': (s) => { const g = bitkiGrup(s, 2); if (s === TP.CIC || s === TP.CICO) return ['Bu toprağa dikebileceğiniz çiçekler', 'Çiçek fideleri, gübre ve drenaj', [['Dikmek için', fideler(s, /Çiçek/), 4], ['Beslemek için', P('SSG'), 1], ['Saksı', T(s, 'saksi-balkon'), 1], ['Saksı dibine drenaj', P('KIL'), 1]]];
      const bk = topragaUygun(s); if (bk.length) return ['Bu toprakla yetiştirilen bitkiler', 'Bitkiler, bitkiye özel besin ve drenaj', [['Bu toprağa uygun bitki', bk, 3], ['Bitkiye özel besin', g ? besinGrup(s, g) : bitkiBesin(bk[0]), 2], ['Beslemek için', P('SSG'), 1], ['Saksı dibine drenaj', g === 'orkide' ? [] : P('KIL'), 1]]];
      return ['Bu toprakla kullanılan besin ve gübreler', 'Bitkiye özel besin, solucan gübresi ve drenaj', [['Bitkiye özel besin', g ? besinGrup(s, g) : [], 2], ['Beslemek için', P('SSG', 'KSG'), 2], ['Saksı', g === 'orkide' ? T(s, 'saksi-orkide') : g === 'kaktus' ? T(s, 'saksi-kaktus') : [], 1], ['Saksı dibine drenaj', P('KIL'), 1]]]; },
    'toprak-genel': (s) => ['Bu toprakla kullanılanlar', 'Bitki besini, solucan gübresi, drenaj ve saksı', [['Beslemek için', [...P('SSG'), ...besinGrup(s, '')], 2], ['Saksı dibine drenaj', P('KIL'), 1], ['Saksı', T(s, 'saksi', 'saksi-bahce'), 1], ['Karışım için', P('PER'), 1]]],
    'katki-perlit': (s) => ['Karışıma eklenecekler', 'Kendi fide ve saksı toprağınızı hazırlamak için', [['Karışım için', [...P('COC', 'VER', 'POT'), ...T(s, 'katki-torf')], 3], ['Karıştırmak için', T(s, 'alet-kap'), 1], ['Ekim için', P('PF'), 1]]],
    'katki-vermikulit': (s) => ['Karışıma eklenecekler', 'Kendi fide ve saksı toprağınızı hazırlamak için', [['Karışım için', [...P('PER', 'COC', 'POT'), ...T(s, 'katki-torf')], 3], ['Karıştırmak için', T(s, 'alet-kap'), 1], ['Ekim için', P('PF'), 1]]],
    'katki-cocopeat': (s) => ['Karışıma eklenecekler', 'Kendi fide ve saksı toprağınızı hazırlamak için', [['Karışım için', P('PER', 'VER'), 2], ['Karıştırmak için', T(s, 'alet-kap'), 1], ['Ekim için', [...tohum(s, 'fideli').slice(0, 2)], 2], ['Beslemek için', P('SSG'), 1]]],
    'katki-torf': (s) => ['Karışıma eklenecekler', 'Kendi fide ve saksı toprağınızı hazırlamak için', [['Karışım için', P('PER', 'VER', 'COC'), 3], ['Karıştırmak için', T(s, 'alet-kap'), 1], ['Beslemek için', P('SSG'), 1]]],
    'katki-drenaj': (s) => ['Saksı ve yatakta birlikte kullanılanlar', 'Drenaj katmanının üstüne toprak', [['Saksı toprağı', P('GST', 'ARO'), 2], ['Karışım için', P('PER'), 1], ['Beslemek için', P('SSG'), 1], ['Saksı', T(s, ...SAKSI), 1]]],
    'gubre-solucan': (s) => { const sivi = /sıvı/.test(ad(s)); return ['Gübreyle birlikte', 'Sebze toprakları ve dikime hazır fideler', [['Dikim toprağı', P('BV', 'SST'), 2], ['Dikmek için', sebzeFide(s), 3], [sivi ? 'Toprağa karıştırmak için' : 'Sulama suyuyla vermek için', P(sivi ? 'KSG' : 'SSG'), 1], ['Toprak düzenleyici', P('LEO'), 1]]]; },
    'gubre-duzenleyici': (s) => { const leo = /leonardit/.test(ad(s)); return ['Toprak düzenleyiciyle birlikte', 'Bahçe, çim ve saksı toprağı için', [...(leo ? [['Çim ekimi için', [...P('CK'), ...tohum(s, 'cim').slice(0, 2)], 2]] : []), ['Dikim toprağı', P('BV', 'SST'), 1], ['Beslemek için', P('KSG', 'SSG'), 2]]]; },
    'besin': (s) => { const g = bitkiGrup(s, 1); return ['Bu besinin uygun olduğu bitkiler için toprak', '', [['Bu bitkiler için toprak', g ? toprakGrup(s, g) : P('GST'), 3], ['Saksı', g === 'orkide' ? T(s, 'saksi-orkide') : g === 'kaktus' ? T(s, 'saksi-kaktus') : [], 1], ['Bakım için', g ? T(s, 'bakim').filter((x) => /yaprak|parlatıcı/.test(ad(x)) === (g === 'yaprak')) : [], 1], ['Beslemek için', P('SSG'), 1], ['Bu besine uygun bitki', besineUygun(s), 2]]]; },
    'bakim': (s) => ['Bitki bakımı için', 'Besin ve diğer bakım ürünleri', [['Bakım için', T(s, 'bakim').filter((x) => !ayniAile(x, s)), 2], ['Beslemek için', [...T(s, 'besin').filter((x) => /genel|tüm bitki/.test(ad(x))), ...P('SSG')], 2]]],
    'bitki': (s) => { if (hediye(s)) return ['Bitkinizin bakımı için', 'Besin ve yaprak bakımı', [['Bitkiye uygun besin', bitkiBesin(s), 1], ['Yaprak bakımı', PARLAK.test(ad(s)) ? T(s, 'bakim').filter((x) => /parlatıcı/.test(ad(x))) : [], 1], ['Bitki bakımı', T(s, 'bakim').filter((x) => /unlu bit/.test(ad(x))), 1]]];
      if (havaBitkisi(s)) return ['Bitkinizin bakımı için', 'Besin', [['Bitkiye uygun besin', bitkiBesin(s), 1]]];
      const sk = saksiVar(s) ? [] : dekorSaksi(s, boy(s));
      return ['Bitkinizin bakımı için', 'Türüne uygun toprak, besin' + (sk.length ? ' ve saksı' : ' ve bakım'), [['Saksı değişimi için toprak', [bitkiToprak(s)], 1], ['Bitkiye uygun besin', bitkiBesin(s), 1], ['Dekoratif saksı', sk, 1],
        ['Yaprak bakımı', PARLAK.test(ad(s)) ? T(s, 'bakim').filter((x) => /parlatıcı/.test(ad(x))) : [], 1], ['Saksı dibine drenaj', saksiVar(s) ? [] : P('KIL'), 1], ['Bitki bakımı', T(s, 'bakim').filter((x) => /unlu bit/.test(ad(x))), 1], ['Sulamak için', T(s, 'sulama-kap'), 1], ['Bakım seti', setler(s, SET_TOPRAK[bitkiToprak(s)] || ''), 1]]]; },
    'bitki-kaktus': (s) => { const b = boy(s), sk = saksiVar(s) ? [] : b === 'k' ? T(s, 'saksi-kaktus') : dekorSaksi(s, b);
      return ['Kaktüs ve sukulent bakımı için', 'Süzek toprak, besin ve drenaj', [['Kaktüs toprağı', [bitkiToprak(s) || 'kaktus-ve-sukulent-topragi', ...toprakGrup(s, 'kaktus')], 1], ['Bitkiye özel besin', besinGrup(s, 'kaktus'), 1], ['Saksı', sk, 1], ['Saksı dibine drenaj', saksiVar(s) ? [] : P('KIL'), 1], ['Bitki bakımı', T(s, 'bakim').filter((x) => /unlu bit/.test(ad(x))), 1], ['Bakım seti', setler(s, 'kaktus'), 1]]]; },
    'bitki-orkide': (s) => ['Orkide bakımı için', 'Orkide toprağı, besini ve saksısı', [['Orkide toprağı', toprakGrup(s, 'orkide'), 1], ['Bitkiye özel besin', besinGrup(s, 'orkide'), 1], ['Saksı', saksiVar(s) ? [] : T(s, 'saksi-orkide'), 1], ['Yaprak bakımı', T(s, 'bakim').filter((x) => /yaprak bakım/.test(ad(x))), 1], ['Bakım seti', setler(s, 'orkide'), 1]]],
    'bitki-yapay': (s) => { const a = ad(s); if ((/çam ağacı|elf|ren geyiği/.test(a) && !/buket/.test(a)) || hediye(s) || /kutuda/.test(a)) return ['', '', []]; // kutulu ve hediye ürün vazo istemez
      return /buket|dal\b|dalı|aranjman|kasımpatı|gül/.test(a) && !/ağacı|ağaç/.test(a) ? ['Yapay çiçek için', 'Vazo', [['Vazo', T(s, 'vazo'), 2]]] : ['Yapay bitki için', 'Dekoratif saksı', [['Dekoratif saksı', dekorSaksi(s, boy(s)), 2]]]; },
    'saksi': (s) => ['Saksıyı doldurmak için', 'Saksı toprağı, drenaj ve gübre', [['Saksı toprağı', P('GST', 'CIC', 'ARO'), 2], ['Saksı dibine drenaj', P('KIL'), 1], ['Beslemek için', [...P('SSG'), ...genelBesin(s)], 1], ['Dikebileceğiniz bitki', /vakum|\bset\b|\d'l[ıiuü] set/.test(ad(s)) ? [] : saksiyaUygun(s), 2], ['Sulamak için', sulama(s), 1]]],
    'saksi-balkon': (s) => ['Balkon saksısını doldurmak ve dikmek için', 'Çiçek toprağı, çiçek fideleri ve gübre', [['Saksıyı asmak için', /istanbul balkon/.test(ad(s)) ? T(s, 'saksi-aksesuar') : [], 1], ['Çiçek toprağı', P('CICO', 'CIC'), 1], ['Dikmek için', fideler(s, /Çiçek/), 3], ['Beslemek için', P('SSG'), 1], ['Sulamak için', sulama(s), 1]]],
    'saksi-bahce': (s) => ['Büyük saksıyı doldurmak için', 'Saksı toprağı, drenaj ve gübre', [['Saksı toprağı', P('GST', 'BV'), 2], ['Saksı dibine drenaj', P('KIL'), 1], ['Beslemek için', P('KSG'), 1], ['Dikebileceğiniz bitki', saksiyaUygun(s), 2], ['Sulamak için', T(s, 'sulama-kap'), 1]]],
    'saksi-sera': (s) => ['Sera saksısını doldurmak ve dikmek için', 'Sebze toprağı, dikime hazır fideler ve gübre', [['Doldurmak için', P('BV', 'SST'), 2], ['Dikmek için', sebzeFide(s), 3], ['Beslemek için', P('KSG', 'SSG'), 1], ['Taban drenajı', P('KIL'), 1]]],
    'saksi-orkide': (s) => ['Orkide için toprak ve besin', 'Orkide saksısıyla birlikte kullanılanlar', [['Orkide toprağı', toprakGrup(s, 'orkide'), 1], ['Bitkiye özel besin', besinGrup(s, 'orkide'), 1], ['Dikebileceğiniz orkide', sirala(BITKILER().filter((x) => tur(x) === 'bitki-orkide' && !saksiVar(x)), s), 1], ['Bakım için', T(s, 'bakim').filter((x) => /yaprak|parlatıcı/.test(ad(x))), 1], ['Bakım seti', setler(s, 'orkide'), 1]]],
    'saksi-kaktus': (s) => ['Kaktüs ve sukulent dikimi için', 'Toprak, besin ve drenaj', [['Kaktüs toprağı', toprakGrup(s, 'kaktus'), 1], ['Bitkiye özel besin', besinGrup(s, 'kaktus'), 1], ['Dikebileceğiniz bitki', sirala(BITKILER().filter((x) => bGrup(x) === 'kaktus' && boy(x) === 'k' && !saksiVar(x)), s), 1], ['Dikim için', T(s, 'alet-kaktus'), 1], ['Saksı dibine drenaj', P('KIL'), 1], ['Bakım seti', setler(s, 'kaktus'), 1]]],
    'saksi-aksesuar': (s) => ['Askıyla kullanılan saksı', 'Balkon korkuluğuna asılan saksı ve dikim için', [['Askıyla kullanılır', T(s, 'saksi-balkon').filter((x) => /istanbul balkon/.test(ad(x))), 1], ['Çiçek toprağı', P('CICO', 'CIC'), 1], ['Dikmek için', fideler(s, /Çiçek/), 2]]],
    'vazo': (s) => ['Kesme çiçek için', 'Diğer vazolar ve kesme çiçek tohumları', [['Diğer vazo', T(s, 'vazo').filter((x) => x !== s), 2], ['Vazoya yapay çiçek', sirala(TUM.filter((x) => tur(x) === 'bitki-yapay' && satilir(x) && !hediye(x) && /buket|dalı|aranjman/.test(ad(x)) && !/ağacı|ağaç/.test(ad(x))), s), 2], ['Kesme çiçek yetiştirmek için', tohum(s, 'cicek'), 2]]],
    'hidroponik': (s) => ['Sette yetiştirebileceğiniz bitkiler', 'Aromatik ve yeşillik tohumları', [['Ekim için', tohum(s, 'aroma'), 3], ['Yeşillik için', [...tohum(s, 'dogrudan'), ...tohum(s, 'fideli')].filter((x) => /marul|roka|tere|ıspanak|semizotu/.test(ad(x))), 2]]],
    'sulama-kap': (s) => ['Sulamayla birlikte', 'Sulama suyuyla verilen gübre ve sulanan saksılar', [['Sulama suyuyla vermek için', P('SSG'), 1], ['Bitki besini', genelBesin(s), 1], ['Sulanacak saksılar', T(s, ...SAKSI), 2]]],
    'sulama-aparat': (s) => ['Sulama aparatıyla birlikte', 'Aparatın takıldığı saksılar ve gübre', [['Aparatla sulanır', T(s, 'saksi', 'saksi-balkon'), 2], ['Sulama suyuyla vermek için', P('SSG'), 1], ['Sulamak için', sulama(s), 1]]],
    'bahce-arabasi': (s) => ['Bahçe arabasıyla birlikte', 'Taşınacak toprak, gübre ve yedek parça', [['Yedek parça', T(s, 'araba-parca'), 1], ['Taşınacak toprak', P('BV'), 1], ['Beslemek için', P('KSG'), 1], ['Bahçe işleri için', T(s, 'alet-toprak'), 2]]],
    'araba-parca': (s) => ['Uyumlu bahçe arabası', '', [['Uyumlu araba', T(s, 'bahce-arabasi'), 1]]],
    'mobilya': (s) => ['Bahçe ve balkon için', 'Diğer bahçe mobilyası ve sulama', [['Bahçe ve balkon için', T(s, 'mobilya').filter((x) => x !== s), 2], ['Sulamak için', T(s, 'sulama-kap'), 1]]],
    'cit': (s) => ['Çitle çevireceğiniz alan için', 'Çiçeklik ve sebze yatağı kenarı', [['Dikmek için', fideler(s, /Çiçek/), 3], ['Çiçek toprağı', P('CIC'), 1], ['Yetiştirme alanı', yataklar(s), 1]]],
    'alet-kaktus': (s) => ['Kaktüs ve sukulent dikimi için', 'Toprak, besin ve saksı', [['Kaktüs toprağı', toprakGrup(s, 'kaktus'), 1], ['Bitkiye özel besin', besinGrup(s, 'kaktus'), 1], ['Saksı', T(s, 'saksi-kaktus'), 1]]],
    'viyol': (s) => ['Viyolü doldurup ekmek için', 'Fide toprağı ve fideyle başlatılan tohumlar', [['Viyolü doldurmak için', P('PF', 'CT', 'FT'), 2], ['Ekim için', tohum(s, 'fideli'), 4], ['Şaşırtma için', P('SAS'), 1]]],
    'yatak': (s) => { const en = enDar(s), mod = /modüler yükseltilmiş bahçe sebze yatağı/.test(ad(s)); return ['Yatağı doldurmak ve dikmek için', 'Sebze yetiştirme toprağı, gübre ve dikime hazır fideler', [['Doldurmak için', P('BV', 'SST'), 2], ['Beslemek için', P('KSG'), 1], ['Dikmek için', sebzeFide(s), 3], ['Sarılıcı sebzeler için destek', mod && en ? T(s, 'yatak-ek').filter((x) => new RegExp('destek ünitesi - ' + en + ' cm').test(ad(x))) : [], 1], ['Taban drenajı', P('KIL'), 1]]]; },
    'yatak-ek': (s) => { const en = (ad(s).match(/(\d+) cm genişlik/) || [])[1], kemer = /kemer tipi/.test(ad(s)), boyu = (x) => { const m = ad(x).match(/\((\d+)\s*[x×]\s*(\d+)\)/); return m ? Math.max(+m[1], +m[2]) : 0; };
      // Destek ünitesi yatak enine göre; kemer tipi aynı boydaki iki yatak arasına (110/140/165/190 cm); uzatma seti modüler yataklara
      const uy = T(s, 'yatak').filter((x) => /modüler yükseltilmiş bahçe sebze yatağı/.test(ad(x)) && (en ? enDar(x) === +en : kemer ? [110, 140, 165, 190].includes(boyu(x)) : /uzatma seti/.test(ad(s))));
      return ['Bu parçayla kullanılan yataklar', 'Modüler sebze yatakları ve toprak', [['Uyumlu yatak', uy, 2], ['Doldurmak için', P('BV'), 1]]]; },
    'kule': (s) => { const sr = seri(s); return ['Kuleyi doldurmak ve dikmek için', 'Toprak, gübre ve kuleye uygun fideler', [['Doldurmak için', P('BV', 'CIL'), 2], ['Dikmek için', [...fideler(s, /Çilek/), ...aromaFide(s)], 3], ['Beslemek için', P('SSG'), 1], ['Kule için', T(s, 'kule-ek').filter((x) => seri(x) === sr || (/tekerlek/.test(ad(x)) && sr)), 2]]]; },
    'kule-ek': (s) => { const sr = seri(s); return ['Bu parçayla kullanılan kuleler', '', [['Uyumlu kule', T(s, 'kule').filter((x) => !sr || seri(x) === sr || /tekerlek/.test(ad(s))), 2], ['Kule için', T(s, 'kule-ek').filter((x) => x !== s && (seri(x) === sr || /tekerlek/.test(ad(x)))), 1]]]; },
    'pompa-el': (s) => ['Pompayla uygulanan ilaçlar', '', [['Pompayla uygulanır', pompaIlac(s), 3]]],
    'pompa-manuel': (s) => ['Pompanız için yedek parça ve ilaç', '', [['Yedek parça', parcaUyum(s) ? T(s, 'pompa-parca') : [], 3], ['Pompayla uygulanır', pompaIlac(s), 2]]],
    'pompa-akulu': (s) => ['Pompayla uygulanan ilaçlar', '', [['Pompayla uygulanır', pompaIlac(s), 3]]],
    'pompa-parca': (s) => ['Uyumlu pompalar ve diğer parçalar', 'Uzman, Pomsan ve Delta pompalarıyla uyumlu', [['Diğer yedek parça', T(s, 'pompa-parca').filter((x) => x !== s), 2], ['Uyumlu pompa', T(s, 'pompa-manuel').filter(parcaUyum), 2]]],
    'hasere-sivi': (s) => { const P0 = ilacPompa(s); return [P0.length ? 'Uygulama için pompa ve tamamlayıcı ürünler' : 'Aynı zararlıya karşı diğer ürünler', P0.length ? 'Sıvı ilaç pompayla püskürtülerek uygulanır' : '', [['Uygulamak için', P0, 1], ['Aynı zararlıya karşı', ayniHedef(s), 3]]]; },
    'hasere-hazir': (s) => ['Aynı zararlıya karşı diğer ürünler', '', [['Aynı zararlıya karşı', ayniHedef(s), 3]]],
    'hasere-fare': (s) => ['Aynı zararlıya karşı diğer ürünler', '', [['Aynı zararlıya karşı', ayniHedef(s), 3]]],
    'hasere-set': (s) => ['Aynı zararlıya karşı diğer ürünler', '', [['Aynı zararlıya karşı', ayniHedef(s), 3]]],
    'sulama-hortum': (s) => ['Sulama için birlikte kullanılanlar', 'Hortumun ucuna takılan sulama tabancası', [['Hortuma takılır', T(s, 'sulama-tabanca'), 2]]],
    'sulama-tabanca': (s) => ['Sulama için birlikte kullanılanlar', 'Tabancayla kullanılan bahçe hortumları', [['Tabancayla kullanılır', T(s, 'sulama-hortum'), 2]]],
    'alet-dikim': (s) => ['Dikim için birlikte', 'Fideler ve diğer el aletleri', [['Dikmek için', sebzeFide(s).filter((x) => !/Paket/.test(fAlt(x))), 2], ['Bahçe işleri için', T(s, 'alet-toprak'), 2]]],
    'alet-toprak': (s) => ['Diğer bahçe el aletleri', 'Toprak işleme, dikim ve bakım için', [['Bahçe işleri için', T(s, 'alet-toprak', 'alet-dikim').filter((x) => x !== s), 3], ['Dikim toprağı', P('BV'), 1]]],
    'alet-budama': (s) => ['Diğer bahçe el aletleri', 'Toprak işleme ve bakım için', [['Bahçe işleri için', T(s, 'alet-toprak', 'alet-budama').filter((x) => x !== s), 3]]],
    'alet-ayirici': (s) => ['Çim ve çiçek alanı için', 'Çim tohumu ve bakım', [['Çim ekimi için', [...tohum(s, 'cim').slice(0, 2), ...P('CK')], 2], ['Bahçe işleri için', T(s, 'alet-toprak'), 1]]],
    'dijital': (s) => (/perlit/.test(ad(s)) ? ['Rehberdeki karışımlar için', 'Perlit ve karışım bileşenleri', [['Rehberde anlatılan', T(s, 'katki-perlit'), 2], ['Karışım için', P('COC', 'VER'), 1]]] : ['', '', []]),
    'alet-kap': (s) => ['Karışım hazırlamak için', 'Kendi toprağınızın bileşenleri', [['Karışım için', P('COC', 'PER', 'VER', 'POT'), 3], ['Beslemek için', P('KSG'), 1]]],
    'set': (s) => { const g = setGrup(s), uy = 'Bu sete uygun bitki';
      if (g === 'orkide') return ['Orkide bakım setiyle birlikte', 'Orkide, şeffaf orkide saksısı ve yaprak bakımı', [[uy, sirala(BITKILER().filter((x) => tur(x) === 'bitki-orkide' && !saksiVar(x)), s), 2], ['Saksı', T(s, 'saksi-orkide'), 1], ['Yaprak bakımı', T(s, 'bakim').filter((x) => /yaprak bakım/.test(ad(x))), 1]]];
      if (g === 'kaktus') return ['Kaktüs ve sukulent setiyle birlikte', 'Kaktüs saksısı, bitki ve drenaj', [['Saksı', T(s, 'saksi-kaktus'), 1], [uy, sirala(BITKILER().filter((x) => bGrup(x) === 'kaktus' && boy(x) === 'k' && !saksiVar(x)), s), 2], ['Dikim için', /dikim/.test(ad(s)) ? [] : T(s, 'alet-kaktus'), 1], ['Saksı dibine drenaj', P('KIL'), 1]]];
      if (g === 'cicek') return ['Çiçek toprağı setiyle birlikte', 'Çiçek fideleri, saksı ve drenaj', [['Dikmek için', fideler(s, /Çiçek/), 3], [uy, topragaUygun(TP.CIC), 2], ['Saksı', T(s, 'saksi-balkon', 'saksi'), 1], ['Saksı dibine drenaj', P('KIL'), 1]]];
      if (g === 'limon' || g === 'yaban') return ['Bakım setiyle birlikte', 'Sete uygun bitki, büyük saksı ve drenaj', [[uy, topragaUygun(g === 'limon' ? 'limon-agaci-topragi-ozel-organik-karisim' : 'yaban-mersini-ve-ortanca-topragi'), 2], ['Saksı', T(s, 'saksi-bahce'), 1], ['Saksı dibine drenaj', P('KIL'), 1]]];
      if (g === 'cilek') return ['Çilek setiyle birlikte', 'Fide yetiştirme, besleme ve yetiştirme alanı', [['Fide yetiştirmek için', T(s, 'viyol'), 1], ['Beslemek için', P('SSG'), 1], ['Hazır fide', fideler(s, /Çilek/), 1], ['Yetiştirme alanı', T(s, 'kule'), 1]]];
      if (g === 'gubre') return ['Gübre setiyle birlikte', 'Sebze toprağı ve dikime hazır fideler', [['Dikim toprağı', P('BV', 'SST'), 2], ['Dikmek için', sebzeFide(s), 3], ['Yetiştirme alanı', yataklar(s), 1]]];
      if (g === 'karisim') return ['Karışımla birlikte', 'Fide yetiştirme ve karıştırma', [['Ekim için', tohum(s, 'fideli').slice(0, 2), 2], ['Fide yetiştirmek için', T(s, 'viyol'), 1], ['Karıştırmak için', T(s, 'alet-kap'), 1]]];
      return ['', '', []]; },
  };
  // Gerçek siparişlerde birlikte alınanlar: kuralların dışında kalan ama türü uygun olan ürün en sona eklenir
  // (set sayfasına ve sete sipariş verisinden ürün eklenmez: setin içindekiler tekli hâliyle gelir; birbirinin yerine geçen iki ürün de eklenmez: iki toprak, iki düzenleyici)
  const UYMAZ = /^(dijital|set)$/, yg = (t) => (ONERI_YERINE.test(t) ? oneriGrup(t).split('-')[0] : '');
  const bxUygun = (s, x) => { const a = tur(s), b = tur(x); if (a === 'set' || UYMAZ.test(b) || (yg(a) && yg(a) === yg(b))) return false; const h = (t) => /^hasere/.test(t), p = (t) => /^pompa/.test(t);
    if (h(a) || h(b)) return (h(a) && h(b)) || (h(a) && p(b)) || (p(a) && h(b)); return !(p(a) && !h(b) && !p(b)); };

  // Neden etiketiyle birleştir: gruplardan sırayla birer birer (çeşit görünsün), her gruptan en çok "max"
  function liste(s) {
    const t = tur(s), K = KURAL[t]; let r = K ? K(s) : ['', '', []];
    const G = r[2].map(([n, L, m]) => [n, L.filter((x) => x !== s && satilir(x) && tur(x) !== 'dijital' && !ayniAile(x, s)), m || 3]);
    const bx = (BX[s] || []).filter((x) => x !== s && satilir(x) && !ayniAile(x, s) && bxUygun(s, x));
    if (bx.length) G.push(['Birlikte iyi gider', bx, 2]);
    const out = [], N = {}, al = {}, kul = (x) => out.some((y) => ayniAile(x, y));
    for (let i = 0; G.some(([, l]) => i < l.length); i++) G.forEach(([n, l, m], gi) => { const x = l[i]; if (!x || N[x] || (al[gi] || 0) >= m || kul(x)) return; out.push(x); N[x] = n; al[gi] = (al[gi] || 0) + 1; });
    // Fiyat: ilk üçe ürünün 8 katından pahalı ürün alınmaz (yerine uygun fiyatlı olan); pahalı ürün listede 4. sıradan sonra kalır
    const f = +U[s][2], pah = (x) => f > 0 && +U[x][2] > f * 8;
    if (out.slice(0, 3).some(pah)) { const on = out.filter((x) => !pah(x)).slice(0, 3); out.splice(0, out.length, ...on, ...out.filter((x) => !on.includes(x))); }
    // Çeşitlilik: ilk üçte aynı türden ikinci ürün varsa sonraki farklı türlü (ve pahalı olmayan) ürün öne alınır
    for (let i = 1; i < Math.min(3, out.length); i++) {
      if (!out.slice(0, i).some((y) => tur(y) === tur(out[i]))) continue;
      const j = out.findIndex((x, k) => k > i && !pah(x) && !out.slice(0, i).some((y) => tur(y) === tur(x)));
      if (j > 0) out.splice(i, 0, out.splice(j, 1)[0]);
    }
    return { baslik: out.length ? r[0] : '', alt: out.length ? r[1] : '', liste: out, neden: N, k: t };
  }
  // Sepet bağlamı: sepetteki ürünleri tamamlayan, sepette olmayan, sepetteki bir ürünün yerine geçmeyen ürünler;
  // ücretsiz kargoya az kaldıysa farkı kapatan uygun ürün öne (opt.kalan: eşiğe kalan tutar)
  function sepet(S, opt = {}) {
    const ic = [...new Set(S.filter((x) => U[x]))], tic = new Set(ic.map((x) => oneriGrup(tur(x)))), P = {}, N = {}, liste0 = opt.liste || liste;
    ic.forEach((s) => { const r = liste0(s); r.liste.slice(0, 6).forEach((x, i) => { const p = 10 - i; if (!P[x] || P[x] < p) N[x] = r.neden[x]; P[x] = (P[x] || 0) + p; }); });
    let R = Object.keys(P).filter((x) => satilir(x) && !ic.some((y) => ayniAile(x, y)) && !(ONERI_YERINE.test(tur(x)) && tic.has(oneriGrup(tur(x))))
      && !(tur(x) === 'set' && ic.some((y) => /^(set$|toprak-|besin$|gubre-solucan$)/.test(tur(y))))) // sepette toprak/besin ya da set varken bakım seti önerilmez
      .sort((a, b) => P[b] - P[a] || ((POP[b] || 0) - (POP[a] || 0)) || SIRA[a] - SIRA[b]);
    const D2 = []; R.forEach((x) => { if (!D2.some((y) => ayniAile(x, y))) D2.push(x); }); R = D2;
    for (let i = 1; i < Math.min(3, R.length); i++) { if (!R.slice(0, i).some((y) => tur(y) === tur(R[i]))) continue; const j = R.findIndex((x, k) => k > i && !R.slice(0, i).some((y) => tur(y) === tur(x))); if (j > 0) R.splice(i, 0, R.splice(j, 1)[0]); }
    const k = +opt.kalan || 0;
    if (k > 0 && k <= (opt.kargoMax || 500)) { const j = R.slice(0, 8).map((x, i) => [x, i, +U[x][2]]).filter((z) => z[2] >= k && z[2] <= k + 300).sort((a, b) => a[2] - b[2])[0]; if (j) { R.splice(j[1], 1); R.unshift(j[0]); N[j[0]] = 'Bununla kargo ücretsiz'; } }
    return { liste: R, neden: N };
  }
  return { tur, liste, sepet, ayniAile, aile, zarar, katOf };
}
