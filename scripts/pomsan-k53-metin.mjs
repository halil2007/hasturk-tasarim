#!/usr/bin/env node
// Pomsan 2 Lt Basınçlı İlaçlama Pompası (K-53): beş mağazanın metinleri (HasTürk Gübre, Tarım Dünyası, Tohum Express,
// Toprak Karışımları, İlaçlama Pompası). Sahibinin kararı (Aralık 2026): beş sitede aynı adla; fiyat 299 TL KDV dahil,
// KDV %10, stok 40, marka Pomsan (mağazalardaki mevcut marka). Pazaryerlerine gönderilmez: yalnız mağazaların kendi vitrini.
// Bilgiler YALNIZ sahibinin gönderdiği iki ürün fotoğrafından (ön: Pomsan etiketi "Pressure Sprayer 2L, CE, Made in TÜRKİYE",
// yanında yedek meme başlığı ve conta; arka: 500–2000 ML / 15–70 oz ölçek) ve basınçlı el pompasının genel çalışma biçiminden.
// Basınç (bar), ağırlık, malzeme sınıfı ve ölçüler fotoğrafta yok; yazılmaz.
// Meta kuralı: başlık satış adıyla birebir aynı; açıklama 140–155 karakter, mağaza başına farklı; fiyat, satış dili, seçenek listesi yok.
//   node scripts/pomsan-k53-metin.mjs   → veri/tohumexpress/pomsan-2-lt-basincli-ilaclama-pompasi-k-53/metin.json
import { writeFileSync, mkdirSync } from 'node:fs';

export const AD = 'Pomsan 2 Lt Basınçlı İlaçlama Pompası (K-53)';
export const SLUG = 'pomsan-2-lt-basincli-ilaclama-pompasi-k-53';
export const SKU = 'K-53';
export const FIYAT = 299, STOK = 40, KDV = 10, MARKA = 'Pomsan', GOOGLE = '1967'; // Lawn & Garden Sprayers (K-51 ile aynı)

const tablo = (s) => '<table><tbody>' + s.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('') + '</tbody></table>';
const sss = (b, s) => `<h2>${b}</h2>` + s.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('');
const ul = (s) => '<ul>' + s.map((x) => `<li>${x}</li>`).join('') + '</ul>';
const ol = (s) => '<ol>' + s.map((x) => `<li>${x}</li>`).join('') + '</ol>';

const GUVENLIK = 'Bitki koruma ürünü uygularken o ürünün etiketindeki karışım oranına, koruyucu donanım ve bekleme süresi uyarılarına uyun. Kullanımdan sonra depoyu, memeyi ve tetiği temiz suyla çalkalayın; ilaç kalıntısı olan pompayı içme suyu ya da gıda için kullanmayın.';

// ---------- HasTürk Gübre: en kapsamlı metin ----------
const hg = {
  metab: AD,
  meta: 'Pomsan K-53, üstten pistonla basınçlandırılan 2 litrelik el pompasıdır. Ayarlı meme, basınç tahliye valfi, ml ölçekli depo; yedek meme ve conta dahil.',
  aciklama: [
    `<p><strong>${AD}, depoya üstteki piston topuzuyla hava basılarak çalışan, tetikle püskürten 2 litrelik el tipi basınçlı püskürtücüdür.</strong> Saksı ve balkon bitkilerinde, serada ve küçük bahçede noktasal ilaçlama, yapraktan gübre uygulaması ve yaprak nemlendirme için kullanılır. Etiketinde CE işareti ve "Made in TÜRKİYE" ibaresi yer alır.</p>`,
    '<p>Basınçlı el pompalarında her sıkışta pompalamak gerekmez: birkaç piston hamlesiyle depoda biriken hava basıncı, tetiğe bastıkça sıvıyı memeden dışarı iter. Basınç azaldığında birkaç hamle daha yapmak yeterlidir. Bu yapı, sırt pompasının fazla geleceği küçük alanlarda tek elle rahat çalışmayı sağlar.</p>',
    '<h2>Ürün bilgileri</h2>',
    tablo([
      ['Marka / model', 'Pomsan, K-53'],
      ['Tip', 'Manuel, basınçlı el püskürtücüsü (Pressure Sprayer)'],
      ['Depo hacmi', '2 litre'],
      ['Basınç', 'Üstteki piston topuzuyla elle verilir'],
      ['Basınç tahliyesi', 'Pistonun yanındaki tahliye valfi'],
      ['Meme', 'Ayarlanabilir uç; başlık çevrilerek püskürtme biçimi değişir'],
      ['Tutma', 'Kaymayı azaltan oluklu, ergonomik tetikli sap'],
      ['Ölçek', 'Depo arkasında 500, 1000, 1500, 2000 ml ve 15–70 oz çizgileri'],
      ['İşaret / üretim', 'CE; Türkiye\'de üretilmiştir'],
      ['Kutu içeriği', '1 adet pompa, 1 adet yedek meme başlığı, 1 adet yedek conta'],
    ]),
    '<h2>Nerelerde kullanılır?</h2>',
    ul([
      '<strong>Ev ve balkon bitkileri:</strong> Yaprak nemlendirme, yapraktan sıvı gübre verme ve yaprak biti gibi zararlılara noktasal uygulama.',
      '<strong>Sera ve fide alanı:</strong> Fidelere ve küçük parsellere kontrollü, az miktarda uygulama.',
      '<strong>Küçük bahçe:</strong> Birkaç ağaç dibi, gül, sebze sırası gibi sırt pompası gerektirmeyen işler.',
      '<strong>Ev içi işler:</strong> Temizlik ve dezenfektan çözeltileri. Bu işler için zirai ilaçta kullanılmamış, ayrı bir pompa tercih edin.',
    ]),
    '<h2>Nasıl kullanılır?</h2>',
    ol([
      'Karışımı ayrı bir kapta, uygulayacağınız ürünün etiketindeki orana göre hazırlayın. Depo arkasındaki ml ölçeği su miktarını ölçmenize yardım eder.',
      'Depoyu en fazla 2000 ml çizgisine kadar doldurun; üstte hava payı kalması basıncın oluşması için gereklidir.',
      'Pompa başlığını contası yerinde olacak biçimde sıkıca kapatın.',
      'Üstteki piston topuzunu birkaç kez aşağı yukarı çekerek basınç verin.',
      'Meme başlığını çevirerek püskürtme biçimini ayarlayın, ardından tetiğe basarak uygulayın. Basınç düştüğünde birkaç hamle daha pompalayın.',
      'İş bitince başlığı açmadan önce tahliye valfine basarak içerideki basıncı boşaltın.',
    ]),
    '<h2>Bakım ve yedek parçalar</h2>',
    '<p>Kutudan çıkan yedek meme başlığı ve conta, en çok yıpranan iki parçadır. Meme tıkandığında ya da püskürtme düzensizleştiğinde başlığı değiştirebilir, kapakta sızdırma ya da basınç kaçağı fark ettiğinizde contayı yenileyebilirsiniz. Her kullanımdan sonra depoyu boşaltıp temiz suyla doldurun, biraz pompalayıp memeden su geçirin; böylece uçta kalıntı kurumaz. Pompayı basınçsız, kapağı gevşek ve güneş almayan bir yerde saklayın.</p>',
    '<h2>Güvenlik notu</h2>', `<p>${GUVENLIK} Uygulamayı rüzgârsız havada, sabah erken ya da akşam serinliğinde yapın.</p>`,
    sss('Sık sorulan sorular', [
      ['2 litrelik basınçlı pompa nasıl basınçlandırılır?', 'Depo doldurulup başlık kapatıldıktan sonra üstteki piston topuzu birkaç kez çekilip itilir. Depoda biriken hava basıncı tetiğe basıldığında sıvıyı memeden çıkarır.'],
      ['Basınçlı pompanın kapağı nasıl güvenle açılır?', 'Önce pistonun yanındaki tahliye valfine basarak içerideki havayı boşaltın, basınç tamamen gidince başlığı çevirerek açın.'],
      ['Depo ne kadar doldurulmalı?', 'En fazla 2000 ml çizgisine kadar. Üstte hava payı kalmazsa basınç oluşmaz ve püskürtme zayıf olur.'],
      ['Kutuda yedek parça var mı?', 'Evet. Pompanın yanında bir yedek meme başlığı ve bir yedek conta bulunur.'],
      ['Aynı pompa hem ilaç hem gübre için kullanılır mı?', 'Kullanılabilir, ancak her uygulamadan sonra depo ve meme temiz suyla iyice çalkalanmalıdır. Yabancı ot ilacı kullandığınız pompayı başka bitkilerde kullanmamanız önerilir.'],
    ]),
  ].join(''),
};

// ---------- Tarım Dünyası ----------
const td = {
  metab: AD,
  meta: 'Pomsan K-53 basınçlı el pompası: 2 litre depo, üstten pistonlu basınç, tetikli sap ve ayarlı meme. Yedek meme başlığı ve conta kutudan çıkar. CE işaretli.',
  aciklama: [
    `<p><strong>${AD}, 2 litrelik deposuna elle basınç verilen ve tetikle çalışan el tipi ilaçlama pompasıdır.</strong> Saksı, balkon, sera ve küçük bahçede ilaçlama, yapraktan gübreleme ve nemlendirme işlerinde kullanılır.</p>`,
    '<p>Üstteki piston topuzuyla birkaç hamle pompaladığınızda depoda basınç birikir; tetiğe bastıkça sıvı memeden çıkar. Basınç azalınca birkaç hamle daha yeterlidir.</p>',
    '<h2>Özellikler</h2>',
    tablo([
      ['Model', 'Pomsan K-53'], ['Hacim', '2 litre'], ['Çalışma', 'Elle pistonlu basınç, tetikle püskürtme'],
      ['Meme', 'Ayarlanabilir başlık'], ['Güvenlik', 'Basınç tahliye valfi'], ['Ölçek', '500–2000 ml (15–70 oz)'],
      ['İşaret', 'CE, Türkiye üretimi'], ['Kutu içeriği', 'Pompa, yedek meme başlığı, yedek conta'],
    ]),
    '<h2>Kullanım adımları</h2>',
    ol([
      'Karışımı ürün etiketindeki orana göre hazırlayın ve depoyu 2000 ml çizgisini geçmeyecek şekilde doldurun.',
      'Başlığı sıkıca kapatıp piston topuzuyla basınç verin.',
      'Memeyi çevirerek püskürtmeyi ayarlayın ve tetikle uygulayın.',
      'Bitince tahliye valfiyle basıncı boşaltın, sonra başlığı açın.',
    ]),
    '<h2>Bakım</h2>',
    '<p>Kullanımdan sonra depoya temiz su koyup memeden geçirin. Tıkanan ya da düzensiz püskürten meme için yedek başlığı, kapaktan kaçak olduğunda yedek contayı kullanın.</p>',
    '<h2>Güvenlik</h2>', `<p>${GUVENLIK}</p>`,
    sss('Sık sorulanlar', [
      ['Pomsan K-53 kaç litre?', '2 litre. Depo arkasındaki ölçek 500 ml\'den 2000 ml\'ye kadar işaretlidir.'],
      ['Pompanın basıncı nasıl boşaltılır?', 'Pistonun yanındaki tahliye valfine basarak. Başlığı açmadan önce mutlaka basıncı boşaltın.'],
      ['Yedek parçası var mı?', 'Kutuda bir yedek meme başlığı ve bir yedek conta bulunur.'],
    ]),
  ].join(''),
};

// ---------- Tohum Express: arama odaklı ----------
const te = {
  metab: AD,
  meta: 'Pomsan K-53 2 litre basınçlı ilaçlama pompası: elle basınç, tetikle püskürtme, ayarlanabilir meme ve tahliye valfi. Saksı, balkon, sera ve bahçe için.',
  aciklama: [
    `<p><strong>${AD}, saksı, balkon, sera ve küçük bahçede ilaçlama ile yapraktan gübreleme için kullanılan, elle basınçlandırılan 2 litrelik basınçlı el pompasıdır.</strong> Depoya üstteki pistonla hava basılır, tetiğe basınca sıvı ayarlanabilir memeden püskürür.</p>`,
    '<h2>Basınçlı el pompası nasıl çalışır?</h2>',
    '<p>Piston topuzunu birkaç kez çekip ittiğinizde depoda hava basıncı oluşur. Tetik açıldıkça bu basınç sıvıyı memeye iter; her püskürtmede yeniden pompalamak gerekmez. Basınç düşünce birkaç hamle daha pompalanır. İş bitince basınç tahliye valfiyle boşaltılır.</p>',
    '<h2>Teknik bilgiler</h2>',
    tablo([
      ['Ürün', 'Pomsan K-53 basınçlı el püskürtücüsü'], ['Depo', '2 litre, ml ve oz ölçekli'],
      ['Basınç', 'Elle, üstteki piston topuzuyla'], ['Meme', 'Çevrilerek ayarlanan başlık'],
      ['Tahliye', 'Basınç tahliye valfi'], ['Sap', 'Oluklu, ergonomik tetikli sap'],
      ['Belge / üretim', 'CE işaretli, Türkiye üretimi'], ['Paket içeriği', '1 pompa, 1 yedek meme başlığı, 1 yedek conta'],
    ]),
    '<h2>Kullanım alanları</h2>',
    ul([
      'Ev bitkileri ve balkon çiçeklerinde yaprak nemlendirme ve yapraktan sıvı gübre',
      'Saksı ve küçük bahçede zararlılara noktasal ilaçlama',
      'Serada fide ve küçük parsellerde az miktarlı uygulama',
    ]),
    '<h2>Adım adım kullanım</h2>',
    ol([
      'Karışımı uygulanacak ürünün etiketindeki orana göre hazırlayın; ölçek su miktarını ölçmeyi kolaylaştırır.',
      'Depoyu en fazla 2000 ml çizgisine kadar doldurun, üstte hava payı bırakın.',
      'Başlığı contasıyla birlikte sıkıca kapatın ve pistonla basınç verin.',
      'Memeyi çevirip püskürtmeyi ayarlayın, tetikle uygulayın.',
      'Başlığı açmadan önce tahliye valfiyle basıncı boşaltın.',
    ]),
    '<h2>Güvenlik ve temizlik</h2>', `<p>${GUVENLIK}</p>`,
    sss('Sık sorulan sorular', [
      ['Basınçlı ilaçlama pompası kaç kez pompalanır?', 'Belirli bir sayı yoktur; tetiğe bastığınızda düzenli bir püskürtme alana kadar pompalayın, basınç azalınca birkaç hamle ekleyin.'],
      ['2 litrelik el pompası hangi işler için uygun?', 'Saksı, balkon, sera ve küçük bahçede az miktarlı ilaçlama, yapraktan gübreleme ve nemlendirme için.'],
      ['Meme tıkanırsa ne yapılır?', 'Memeyi temiz suyla yıkayın; düzelmezse kutudaki yedek meme başlığını takın.'],
      ['Kutuda neler var?', 'Pompa, bir yedek meme başlığı ve bir yedek conta.'],
    ]),
  ].join(''),
};

// ---------- Toprak Karışımları ----------
const tk = {
  metab: AD,
  meta: 'Saksı ve balkon bitkileri için Pomsan K-53 el püskürtücüsü. 2 litre depo, pistonla basınç, çevrilen meme; ml ölçeği karışımı ölçmeye yardım eder.',
  aciklama: [
    `<p><strong>${AD}</strong>, saksıdaki, balkondaki ve küçük bahçedeki bitkilere sıvı uygulamak için yapılmış 2 litrelik bir el püskürtücüsüdür. Elektrik ya da pil istemez; basıncı üstteki piston topuzuyla siz verirsiniz.</p>`,
    '<h2>Çalışma prensibi</h2>',
    '<p>Depoyu doldurup kapağı kapattıktan sonra piston topuzunu birkaç kez pompalarsınız. Depoda biriken hava, tetiğe bastıkça sıvıyı memeden dışarı iter. Tek seferde birkaç saksıya ya da küçük bir alana uygulama yapmaya yetecek kadar basınç birikir; azalınca yeniden pompalarsınız.</p>',
    '<h2>Teknik bilgiler</h2>',
    tablo([
      ['Depo', '2 litre'], ['Ölçek', 'Arka yüzde 500, 1000, 1500, 2000 ml çizgileri'],
      ['Meme', 'Başlık çevrilerek ayarlanır'], ['Güvenlik', 'Pistonun yanında basınç tahliye valfi'],
      ['Tutuş', 'Oluklu tetik sapı; tek elle kullanılır'], ['Yedekler', 'Bir meme başlığı ve bir conta kutudan çıkar'],
      ['Üretim', 'Türkiye, CE işaretli'],
    ]),
    '<h2>Kimler için?</h2>',
    '<p>Ev bitkilerinin yaprağını nemlendirenler, saksı bitkilerine yapraktan sıvı gübre verenler, balkonda sebze ve çiçek yetiştirip zararlıyı erkenden noktasal ilaçlamak isteyenler için. Hobi serasındaki fidelere az miktarlı uygulamada da işe yarar.</p>',
    '<h2>Pratik bilgiler</h2>',
    ul([
      'Gübre ya da ilacı ayrı bir kapta karıştırın, depoya karışımı dökün; arka yüzdeki ölçek suyu ölçmeyi kolaylaştırır.',
      '2000 ml çizgisini geçmeyin; hava payı kalmazsa basınç oluşmaz.',
      'Yapraktan uygulamayı güneşin güçlü olmadığı saatlerde yapın.',
      'Kapağı açmadan önce tahliye valfiyle basıncı boşaltın.',
      'Meme tıkanırsa yedek başlığı, kapaktan kaçak olursa yedek contayı kullanın.',
    ]),
    `<p>${GUVENLIK}</p>`,
    sss('Sık sorulanlar', [
      ['Saksı bitkilerine yapraktan gübre bununla verilir mi?', 'Evet. Gübrenin etiketindeki yaprak uygulama oranında hazırlanan karışım memeden yaprak yüzeyine püskürtülür.'],
      ['Pompa kaç litre alır?', '2 litre; arka yüzde 500 ml aralıklarla ölçek vardır.'],
      ['Kapak neden zor açılıyor?', 'İçeride basınç kalmıştır. Tahliye valfine basıp havayı boşaltın, sonra açın.'],
    ]),
  ].join(''),
};

// ---------- İlaçlama Pompası (ilaclamapompasi.com.tr) ----------
const ip = {
  metab: AD,
  meta: '2 litre depolu Pomsan K-53 el tipi basınçlı pompa. Pistonla basınç verilir, tetikle püskürtülür; tahliye valfi, ayarlı uç ve yedek conta ile meme başlığı.',
  aciklama: [
    `<p><strong>${AD}, el tipi pompalar arasında 2 litrelik depo hacmiyle yer alan, elle basınçlandırılan manuel bir püskürtücüdür.</strong> Sırt pompasının gereksiz kalacağı saksı, balkon, sera ve küçük bahçe işleri için tasarlanmıştır.</p>`,
    '<h2>Teknik özellikler</h2>',
    tablo([
      ['Marka / model', 'Pomsan / K-53'], ['Pompa tipi', 'Manuel, el tipi basınçlı'], ['Depo', '2 litre'],
      ['Basınç kaynağı', 'Üstte piston topuzu; elektrik ya da pil gerekmez'], ['Basınç tahliyesi', 'Tahliye valfi'],
      ['Uç', 'Çevrilerek ayarlanan meme başlığı'], ['Sap', 'Oluklu, tetikli tutma sapı'],
      ['Ölçek', '500–2000 ml, 15–70 oz'], ['Belge / menşe', 'CE / Türkiye'],
      ['Kutu içeriği', 'Pompa, yedek meme başlığı, yedek conta'],
    ]),
    '<h2>Hangi işe uygun?</h2>',
    '<p>2 litre, birkaç saksıya, bir balkona ya da birkaç bahçe bitkisine yetecek, elde rahat taşınan bir hacimdir. Daha geniş alanlarda (bağ, bahçe, tarla) manuel ya da akülü sırt pompaları daha az dolum gerektirir. Yapraktan gübreleme, nemlendirme ve noktasal ilaçlamada el tipi pompa daha kontrollü çalışır.</p>',
    '<h2>Kullanım</h2>',
    ol([
      'Karışımı etiketteki orana göre hazırlayın, depoyu 2000 ml çizgisine kadar doldurun.',
      'Başlığı kapatın, piston topuzuyla basınç verin.',
      'Memeyi ayarlayıp tetikle uygulayın; basınç düşünce yeniden pompalayın.',
      'Kapağı açmadan önce tahliye valfiyle basıncı boşaltın.',
    ]),
    '<h2>Bakım ve yedek parça</h2>',
    '<p>Kullanım sonrası depoyu ve memeyi temiz suyla çalkalayın. Kutudaki yedek meme başlığı tıkanan ya da aşınan uç, yedek conta ise kapaktaki sızdırma veya basınç kaçağı için kullanılır.</p>',
    `<p>${GUVENLIK}</p>`,
    sss('Sık sorulan sorular', [
      ['El tipi mi sırt tipi mi pompa almalıyım?', 'Saksı, balkon ve küçük bahçede 2 litrelik el tipi pompa yeterlidir. Geniş alanlarda daha büyük depolu sırt pompaları dolum sayısını azaltır.'],
      ['Pomsan K-53 elektrik ister mi?', 'Hayır. Basınç üstteki piston topuzuyla elle verilir.'],
      ['Basınç nasıl boşaltılır?', 'Pistonun yanındaki tahliye valfine basarak.'],
    ]),
  ].join(''),
};

export const SITELER = ['hg', 'td', 'te', 'tk', 'ip'];
export const METIN = { ad: AD, slug: SLUG, sku: SKU, fiyat: FIYAT, stok: STOK, kdv: KDV, marka: MARKA, google: GOOGLE, hg, td, te, tk, ip };

// Denetim: meta uzunlukları, yasak ibareler, metinlerin birbirinden farklı olması, uydurma değer yokluğu
const YASAK = /\bTL\b|₺|fiyat|indirim|kampanya|en iyi|en ucuz|kaçırma|hemen al|uygun fiyat|\bHG\b/i;
const UYDURMA = /\bbar\b|\bpsi\b|gram|\bkg\b|\bcm\b|\bmm\b|polipropilen|\bPP\b|\bHDPE\b|pirinç|paslanmaz/i;
for (const s of SITELER) {
  const M = METIN[s];
  if (M.metab !== AD) throw new Error(s + ' meta başlık satış adı değil');
  if (M.meta.length < 140 || M.meta.length > 155) throw new Error(s + ' meta ' + M.meta.length);
  if (YASAK.test(M.meta) || YASAK.test(M.aciklama)) throw new Error(s + ' yasak ibare');
  if (UYDURMA.test(M.meta + ' ' + M.aciklama.replace(/<[^>]+>/g, ' '))) throw new Error(s + ' görselde olmayan değer');
}
if (new Set(SITELER.map((s) => METIN[s].aciklama)).size !== 5 || new Set(SITELER.map((s) => METIN[s].meta)).size !== 5) throw new Error('metinler aynı');

if (process.argv[1] && process.argv[1].endsWith('pomsan-k53-metin.mjs')) {
  const d = new URL('../veri/tohumexpress/' + SLUG + '/', import.meta.url);
  mkdirSync(d, { recursive: true });
  writeFileSync(new URL('metin.json', d), JSON.stringify(METIN, null, 1));
  for (const s of SITELER) console.log(s, METIN[s].meta.length, '|', METIN[s].aciklama.length);
}
