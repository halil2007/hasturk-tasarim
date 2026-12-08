#!/usr/bin/env node
// Yeni ürünler (Tohum Express): HG Soğanlı ve Yumrulu Bitkiler Toprağı + HG Zamia Saksı Toprağı (KV katalog, "yeni" ürün, 4 seçenek).
// Yöntem scripts/tohumexpress-urun-ekle-lahanagiller.mjs ile aynı: kayıt panelin "Yeni ürün" isteğiyle (POST /api/v1/products →
// katalog-api.js urunApi) bellekteki bir KV üzerinde oluşturulur, çıktı JSON'a yazılır. KV yazımı/yedek/denetim:
//   scripts/tohumexpress-urun-ekle-soganli-zamia.py (bu betiği çağırır).
// Bilgiler kullanıcıdan: HG, 5/10/20/40 Lt = 249/349/549/1075 TL, stok 1000, KDV %20, indirim yok; kategori toprak › Özel Bitki Toprakları.
// Meta başlıkta "HG" yazılmaz (kullanıcı kuralı); ürün adında kalır.
//   node scripts/tohumexpress-urun-ekle-soganli-zamia.mjs <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { writeFileSync } from 'node:fs';

const KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942/';
const FIYAT = [['5 Lt', 249, '05L'], ['10 Lt', 349, '10L'], ['20 Lt', 549, '20L'], ['40 Lt', 1075, '40L']];
const tablo = (satir) => '<h2>Karışımda neler var?</h2><table><tr><th>Malzeme</th><th>Oran</th><th>Karışımdaki işlevi</th></tr>'
  + satir.map(([m, o, i]) => `<tr><td>${m}</td><td>%${o}</td><td>${i}</td></tr>`).join('')
  + '<tr><th>Toplam</th><th>%100</th><th></th></tr></table>';
const litre = (satir) => '<h2>Hangi litreyi seçmeliyim?</h2><p>Gereken toprak miktarı kabın hacmine eşittir: uzunluk × genişlik × derinlik (cm) ÷ 1000 = litre. Yuvarlak saksıda yaklaşık hacim: yarıçap × yarıçap × 3,14 × derinlik (cm) ÷ 1000. Toprak sulandıkça biraz oturduğu için hesaplanan miktara küçük bir pay ekleyin.</p>'
  + '<table><tr><th>Hacim</th><th>Uygun kullanım</th></tr>' + satir.map(([h, k]) => `<tr><td>${h}</td><td>${k}</td></tr>`).join('') + '</table>';
const SAKLAMA = '<h2>Saklama</h2><p>Ambalajın ağzını kapalı tutun; serin, kuru ve doğrudan güneş almayan bir yerde saklayın. Toprak kurumuşsa kullanmadan önce biraz nemlendirin.</p>';
const sss = (s) => '<h3>Sık sorulanlar</h3>' + s.map(([q, a]) => `<p><strong>${q}</strong> ${a}</p>`).join('');

export const URUNLER = [
  {
    S: 'hg-soganli-ve-yumrulu-bitkiler-topragi', AD: 'HG Soğanlı ve Yumrulu Bitkiler Toprağı', KOD: 'HG-SYB-',
    metab: 'Soğanlı ve Yumrulu Bitkiler Toprağı – Lale, Sümbül, Zambak',
    meta: 'Lale, sümbül, nergis, zambak, glayöl, siklamen ve dahlia için süzek karışım. Perlit, pomza ve dere kumu fazla suyu süzer, soğan çürümesini azaltır. 5–40 Lt.',
    aciklama: (AD) => [
      `<p><strong>${AD}</strong>, soğan, yumru ve kök gövde ile çoğalan çiçekler için hazırlanmış, suyu hızlı süzen bir yetiştirme karışımıdır. Lale, sümbül, nergis, zambak, glayöl, amaryllis, düğün çiçeği (ranunculus), siklamen, dahlia ve begonya yumrusu bu grubun yaygın yetiştirilen türleridir. `,
      'Karışımın %40’ını perlit, beyaz pomza ve dere kumu gibi süzücü malzemeler oluşturur; böylece sulamadan sonra fazla su saksıda birikmez ve soğanın ya da yumrunun çürüme riski azalır. Saksıda, balkon kasasında ve yükseltilmiş bahçe yatağında kullanılır.</p>',
      tablo([
        ['Orman Toprağı', 20, 'Karışıma gövde ve organik madde katar'],
        ['Torf', 20, 'Nemi dengeli tutar, karışıma gevşek bir yapı verir'],
        ['Perlit', 20, 'Fazla suyun süzülmesini ve köklerin havalanmasını sağlar'],
        ['Cocopeat', 10, 'Suyu tutar, karışımın sıkışmasını azaltır'],
        ['Beyaz Pomza', 10, 'Gözenekli yapısıyla drenajı ve havalanmayı artırır'],
        ['Dere Kumu', 10, 'Karışımı ağırlaştırıp süzekliğini artırır, saksının devrilmesini zorlaştırır'],
        ['Solucan Gübresi', 10, 'Organik madde ve besin desteği sağlar'],
      ]),
      '<h2>Soğanlı ve yumrulu bitkiler nasıl bir toprak ister?</h2><ul>',
      '<li><strong>İyi drenaj:</strong> Soğan ve yumrular besin ve su depolayan etli organlardır. Su biriken, havasız toprakta kolayca çürür ve mantar hastalıklarına açık hâle gelirler; bu yüzden bu grubun en temel toprak isteği fazla suyun hızla uzaklaşmasıdır.</li>',
      '<li><strong>Gevşek, sıkışmayan yapı:</strong> Kökler ve yeni sürgünler gevşek toprakta rahat gelişir; ağır ve sıkışmış toprak hem sürgünün çıkışını zorlaştırır hem de suyu tutar.</li>',
      '<li><strong>Ölçülü besin:</strong> Soğan, ilk gelişim için gereken besinin bir kısmını kendi içinde taşır. Organik maddece orta düzeyde, aşırı gübrelenmemiş bir toprak genellikle yeterlidir.</li></ul>',
      '<h2>Nasıl kullanılır?</h2><ol>',
      '<li><strong>Kabı seçin.</strong> Mutlaka drenaj delikli bir <a href="/kategori?k=saksi">saksı</a> ya da kasa kullanın. Delik yoksa fazla su dipte birikir ve soğan çürüyebilir.</li>',
      '<li><strong>Doldurun.</strong> Kabın bir kısmını toprakla doldurun; soğanları yerleştireceğiniz derinliği hesaba katın.</li>',
      '<li><strong>Doğru derinliğe dikin.</strong> Genel kural, soğanı kendi boyunun 2–3 katı derinliğe sivri ucu yukarı bakacak şekilde dikmektir. Yumrularda büyüme noktası (göz) yukarıda kalmalıdır. Siklamen ve amaryllis gibi bazı türlerde soğan ya da yumrunun bir kısmı toprak yüzeyinin üstünde bırakılır; türün dikim önerisine bakın.</li>',
      '<li><strong>Bir kez sulayıp bekleyin.</strong> Dikimden sonra toprağı oturtacak kadar sulayın. Sürgün görünene kadar toprağı ıslak değil, hafif nemli tutun; saksı altında su bırakmayın.</li>',
      '<li><strong>Gelişme döneminde sulamayı ayarlayın.</strong> Yapraklar büyürken toprağın üst kısmı kurudukça sulayın. Çiçeklenmeden sonra yapraklar sararana kadar bırakın; soğan bu dönemde bir sonraki yılın besinini depolar. Gerekirse çiçekli bitkilere uygun bir <a href="/kategori?k=gubre">gübre</a> kullanın ve etiketteki doza uyun.</li></ol>',
      litre([
        ['5 Lt', 'Küçük saksılar; tek amaryllis, siklamen ya da birkaç sümbül soğanı'],
        ['10 Lt', 'Orta boy saksılar ve kısa balkon kasaları; lale, nergis ve ranunculus grupları'],
        ['20 Lt', 'Büyük saksılar ve uzun balkon kasaları; zambak, glayöl ve dahlia'],
        ['40 Lt', 'Yükseltilmiş bahçe yatakları, birden çok büyük saksı, bahçede dikim çukurları'],
      ]),
      SAKLAMA,
      sss([
        ['Soğanları ne kadar derine dikmeliyim?', 'Genel kural soğanın kendi boyunun 2–3 katı derinliktir; örneğin 5 cm boyundaki bir lale soğanı için 10–15 cm. Siklamen ve amaryllis gibi bazı türler daha sığ dikilir.'],
        ['Bu toprak soğan çürümesini tamamen önler mi?', 'Hayır. Süzek yapı suyun birikmesini ve çürüme riskini azaltır, ancak aşırı sulama, drenajsız kap ya da hastalıklı soğan kullanıldığında çürüme yine görülebilir.'],
        ['Bahçe toprağıyla karıştırmam gerekir mi?', 'Saksı, kasa ve yükseltilmiş yatakta karışım kendi başına kullanılır. Ağır ve killi bahçe topraklarında dikim çukuruna ya da toprağın üst katmanına karıştırılarak drenaj iyileştirilebilir.'],
        ['İçinde gübre var mı?', 'Karışımın %10’u solucan gübresidir ve organik besin desteği sağlar. Birden çok yıl aynı saksıda kalacak bitkilerde ek gübreleme gerekebilir.'],
        ['Soğanlar çiçeklendikten sonra saksıda kalabilir mi?', 'Yapraklar sararıp kuruyana kadar soğanı yerinde bırakın. Lale ve sümbül gibi türlerde soğanlar daha sonra çıkarılıp serin, kuru ve havadar bir yerde saklanabilir; dahlia ve begonya yumruları da dondan korunacak şekilde kışın kaldırılır.'],
      ]),
    ].join(''),
  },
  {
    S: 'hg-zamia-saksi-topragi', AD: 'HG Zamia Saksı Toprağı', KOD: 'HG-ZMA-',
    metab: 'Zamia (ZZ Bitkisi) Saksı Toprağı – Süzek Karışım',
    meta: 'Zamia (ZZ bitkisi) için ham torf, tarım perliti, pomza, solucan gübresi ve leonardit içeren süzek karışım. Rizom çürümesi riskini azaltır. 5–40 litre.',
    aciklama: (AD) => [
      `<p><strong>${AD}</strong>, Zamia ya da ZZ bitkisi olarak bilinen <em>Zamioculcas zamiifolia</em> için hazırlanmış, suyu hızlı süzen bir saksı karışımıdır. `,
      'Zamia suyunu toprak altındaki kalın rizomlarında depoladığı için sık sulamaya değil, süzek ve havalı bir toprağa ihtiyaç duyar. Karışımın %45’ini oluşturan tarım perliti ve pomza fazla suyun saksıda birikmesini önler, rizom çürümesi riskini azaltır.</p>',
      tablo([
        ['Sphagnum Ham Torf', 40, 'Nemi dengeli tutar, karışıma hafif ve gevşek bir yapı verir'],
        ['Tarım Perliti', 25, 'Fazla suyun süzülmesini ve köklerin havalanmasını sağlar'],
        ['Pomza', 20, 'Gözenekli yapısıyla drenajı artırır, karışımın zamanla sıkışmasını azaltır'],
        ['Solucan Gübresi', 10, 'Organik madde ve besin desteği sağlar'],
        ['Leonardit', 5, 'Hümik madde kaynağıdır; toprağın besin tutma kapasitesine katkı yapar'],
      ]),
      '<h2>Zamia nasıl bir toprak ister?</h2><ul>',
      '<li><strong>Süzek ve havalı yapı:</strong> Zamia’nın toprak altındaki kalın rizomları su ve besin depolar. Sürekli ıslak kalan toprakta rizomlar ve kökler havasız kalır, yumuşayıp çürüyebilir; Zamia’da en sık görülen sorun aşırı sulamadır.</li>',
      '<li><strong>Sıkışmayan karışım:</strong> Rizomlar büyüdükçe saksıyı doldurur. Gevşek toprak hem kök gelişimini kolaylaştırır hem de suyun dipte birikmesini önler.</li>',
      '<li><strong>Az besin isteği:</strong> Zamia yavaş büyüyen bir bitkidir ve az besinle yetinir. Organik maddece orta düzeyde bir toprak genellikle yeterlidir.</li></ul>',
      '<h2>Nasıl kullanılır?</h2><ol>',
      '<li><strong>Kabı seçin.</strong> Drenaj delikli bir <a href="/kategori?k=saksi">saksı</a> kullanın; mevcut saksıdan bir boy büyük olması yeterlidir. Çok büyük saksıda fazla toprak uzun süre ıslak kalır.</li>',
      '<li><strong>Bitkiyi çıkarın ve kontrol edin.</strong> Bitkiyi eski saksısından çıkarın, rizomları kontrol edin; yumuşamış ya da kararmış kısımlar varsa temiz bir aletle ayıklayın.</li>',
      '<li><strong>Dikin.</strong> Saksının dibine bir miktar toprak koyun, bitkiyi rizomların üst kısmı eski seviyesinde kalacak şekilde yerleştirin ve çevresini toprakla doldurup hafifçe bastırın.</li>',
      '<li><strong>Dikimden sonra az sulayın.</strong> Toprağı oturtacak kadar sulayın ve fazla suyun saksı altından akmasını bekleyin; saksı altında su bırakmayın.</li>',
      '<li><strong>Toprak iyice kuruyunca sulayın.</strong> Sonraki sulamayı toprak büyük ölçüde kuruduğunda yapın; parmağınızı toprağa batırarak kontrol edin. Kışın ve az ışıklı ortamda sulama aralığı daha da uzar.</li></ol>',
      '<h2>Işık ve konum</h2><p>Zamia az ışığa toleranslı bir bitkidir; yine de en iyi gelişimi parlak, dolaylı ışıkta gösterir. Doğrudan öğle güneşi yapraklarda yanıklara yol açabilir. Az ışıklı ortamda büyüme yavaşlar ve bitki daha az su tüketir; sulamayı buna göre azaltın.</p>',
      litre([
        ['5 Lt', 'Küçük ve orta boy saksılar; genç Zamia bitkileri'],
        ['10 Lt', 'Orta ve büyük saksılar; birkaç küçük saksının yenilenmesi'],
        ['20 Lt', 'Büyük saksılar; olgun ve geniş Zamia bitkileri'],
        ['40 Lt', 'Çok sayıda saksının toprağının yenilenmesi, büyük zemin saksıları'],
      ]),
      SAKLAMA,
      sss([
        ['Zamia ne sıklıkla sulanmalı?', 'Sabit bir takvim yerine toprağın durumuna bakın: toprak iyice kuruduğunda sulayın. Işık, sıcaklık ve saksı boyutuna göre bu aralık değişir; kışın genellikle uzar.'],
        ['Zamia’nın yaprakları neden sararır?', 'En yaygın neden aşırı sulama ve buna bağlı rizom ya da kök çürümesidir. Yaprak sararırsa sulamayı azaltın, rizomları kontrol edin ve gerekirse bitkiyi süzek bir toprağa aktarın.'],
        ['Zamia ne zaman saksı değiştirilir?', 'Rizomlar saksıyı doldurup saksıyı zorlamaya ya da kökler drenaj deliğinden çıkmaya başladığında, tercihen ilkbahar veya yaz başında, bir boy büyük saksıya aktarılır.'],
        ['İçinde gübre var mı?', 'Karışımın %10’u solucan gübresi, %5’i leonardittir; bunlar organik besin desteği sağlar. Zamia az besin ister; gerekirse büyüme döneminde salon bitkilerine uygun bir gübre seyreltilerek ve etiketteki doza uyularak kullanılabilir.'],
        ['Başka bitkilerde kullanılır mı?', 'Kuraklığa dayanıklı, kökleri ya da gövdesi su depolayan ve süzek toprak isteyen sansevieria (paşa kılıcı) gibi salon bitkilerinde de kullanılabilir.'],
      ]),
    ].join(''),
  },
];

export async function kayit(u, K0 = {}) {
  const K = JSON.parse(JSON.stringify(K0));
  const G = KLASOR + u.S;
  const GOVDE = {
    name: u.AD, brand: 'HG', active: true, tax_rate: 20, category: 'toprak', subcategories: ['Özel Bitki Toprakları'],
    description: u.aciklama(u.AD), meta_title: u.metab, meta_description: u.meta,
    images: ['https://tohumexpress.com/g/' + G + '/image_1080.webp'],
    variant_type: 'Farklı Paket Seçeneği',
    variants: FIYAT.map(([d, f, k]) => ({ variant_name: d, price: f, list_price: null, quantity: 1000, sku: u.KOD + k, barcode: '' })),
  };
  const env = { SIPARIS: { get: async () => K, put: async (k, v) => { Object.assign(K, JSON.parse(v)); } } };
  const BASE = { urun: {}, vary: {}, kimlik: {}, paket: {} };
  const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
  let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
  await urunApi(req, env, '/products', BASE, j);
  if (durum !== 201) throw new Error('ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
  const c = K[u.S];
  c.img = G + '/image_540.webp'; c.galeri = [G + '/image_1080.webp'];
  for (const x of c.secenekler) x.img = c.img;
  return c;
}

if (process.argv[1] && process.argv[1].endsWith('tohumexpress-urun-ekle-soganli-zamia.mjs')) {
  const cikti = {};
  for (const u of URUNLER) { const c = await kayit(u); cikti[u.S] = c; console.error(u.S, 'metab', c.metab.length, '· meta', c.meta.length); }
  writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(cikti, null, 1));
}
