#!/usr/bin/env node
// Yeni ürünler (Tohum Express): Chrysamed (Kriz Demet) halk sağlığı ürünlerinden katalogda olmayanlar, toplu ekleme.
// Yöntem osmocote / yasemin betikleriyle aynı, çok ürüne genelleştirildi: her kayıt panelin "Yeni ürün" isteğiyle
// (POST /api/v1/products → src/tohumexpress/katalog-api.js urunApi) bellekteki bir KV üzerinde oluşturulur, çıktı JSON'a yazılır.
// KV yazımı, yedek, kilit ve denetimler: scripts/tohumexpress-urun-ekle-chrysamed.py (bu betiği çağırır).
//
// Kaynak: chrysamedonline.com ürün sayfaları (Aralık 2026). Fiyat = sitede müşterinin şu an ödediği fiyat (indirimli fiyat);
// liste fiyatı yalnız LISTE alanında not olarak tutulur, vitrine "eski fiyat" diye yazılmaz (bizde hiç uygulanmamış fiyat).
// Stok 0, aktif: sayfa görünür ve dizinlenir, sipariş alınmaz (siparis-api.js stokta olmayan kalemi 409 ile reddeder).
// SKU = kaynak sitedeki stok kodu. Barkod kaynak sitede yok (sayfa, JSON-LD, meta ve görsel adlarında aranıp bulunamadı).
// Seçenek kimliği (variant_id) ve ürün kimliği SKU'dan türetilen UUIDv5'tir: betik her çalıştığında aynı çıkar.
// Biyosidal metin kuralı: doz, sulandırma oranı ve yerleştirme aralığı yalnız kaynak sayfada yazılıysa verilir; yoksa etikete yönlendirilir.
//   node scripts/tohumexpress-urun-ekle-chrysamed.mjs <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942/';
const AD_UZAY = 'tohumexpress-chrysamed';

// RFC 4122 UUIDv5 (SHA-1, URL ad alanı) — sabit kimlik
const URL_NS = Buffer.from('6ba7b8119dad11d180b400c04fd430c8', 'hex');
export function uuid5(ad) {
  const h = createHash('sha1').update(Buffer.concat([URL_NS, Buffer.from(ad, 'utf8')])).digest();
  h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

const GUVENLIK = '<h2>Güvenlik</h2><p>Biyosidal ürünleri dikkatli kullanın. Kullanmadan önce ambalaj etiketini ve ürün bilgisini okuyun, etiketteki talimatlara uyun. Ürünü çocukların ve evcil hayvanların ulaşamayacağı yerde, gıda, içecek ve hayvan yemlerinden uzak tutun. Uygulama sırasında eldiven kullanın; bu sırada bir şey yemeyin, içmeyin ve sigara kullanmayın. Kullanılmayan ürünü ve boş ambalajı etiketteki talimata göre bertaraf edin.</p>';
const tablo = (satir) => '<table><tbody>' + satir.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('') + '</tbody></table>';
const sss = (s) => '<h2>Sık sorulanlar</h2>' + s.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('');
// Aynı serinin ambalajları: hangi hacim hangi iş için (sayfalar birbirine bağlanır)
const ambalaj = (baslik, satir, bu) => `<h2>${baslik}</h2><table><thead><tr><th>Ambalaj</th><th>Uygun kullanım</th></tr></thead><tbody>`
  + satir.map(([h, k, s]) => `<tr><td>${s && s !== bu ? `<a href="/${s}">${h}</a>` : `<strong>${h}</strong>`}</td><td>${k}</td></tr>`).join('') + '</tbody></table>';

// ---------- Seriler (ortak bilgi yalnız kaynak sayfalardan) ----------
const ENVIRA_AMB = [
  ['500 ml', 'Tek oda, mutfak ve banyo gibi küçük alanlarda nokta uygulama', 'chrysamed-envira-effect-500-ml-kokusuz-hasere-ilaci'],
  ['1 litre', 'Bir evin genelinde ya da küçük bir iş yerinde uygulama', 'chrysamed-envira-effect-1-lt-hasere-ilaci'],
  ['2 litre', 'Geniş daire, müstakil ev, ofis ve tekrar eden uygulamalar', 'chrysamed-envira-effect-2-lt-hasere-ilaci'],
  ['5 litre', 'Otel, restoran, market, okul, çiftlik ve hayvan barınağı gibi büyük alanlar; pulverizatör ve ULV cihazı', 'chrysamed-envira-effect-5-lt-hasere-ilaci'],
];
const envira = (AD, hacim, slug, ek) => [
  `<p><strong>${AD}</strong>, karasinek, sivrisinek, tatarcık, karınca ve hamamböceğine karşı kullanılan, suyla karıştırma gerektirmeyen, kullanıma hazır, su bazlı bir haşere ilacıdır (insektisit). Etken maddeleri Cypermethrin ve Prallethrin'dir. ${ek}</p>`,
  '<h2>Kullanıma hazır ne demek?</h2><p>Konsantre ilaçlar uygulamadan önce suyla belirli bir oranda seyreltilir. Envira Effect seyreltilmez; ambalajından doğrudan püskürtme aparatı ya da pompa ile uygulanır. Oran hesabı gerekmediği için ev ve iş yerinde hızlı uygulama yapılır.</p>',
  '<h2>Özellikleri</h2>', tablo([
    ['Etken maddeler', 'Cypermethrin ve Prallethrin'],
    ['Formül', 'Su bazlı, kullanıma hazır solüsyon; üretici bilgisine göre petrol türevi solvent ve PBO içermez'],
    ['Teknoloji', 'Chrysa nano kapsül teknolojisi'],
    ['Hedef haşereler', 'Karasinek, sivrisinek, tatarcık, karınca, hamamböceği'],
    ['Etki', 'Öldürücü ve uzaklaştırıcı (repellent) etki; üretici bilgisine göre uygulanan yüzeyde 3 aya kadar'],
    ['Koku ve iz', 'Kokusuz; kumaş, ahşap, metal, plastik ve deride leke bırakmayacak şekilde formüle edilmiştir'],
    ['Ambalaj', hacim],
  ]),
  '<h2>Nasıl uygulanır?</h2><ol>',
  '<li>Haşerelerin saklandığı, dinlendiği ve geçtiği noktaları belirleyin: duvar kenarları, süpürgelikler, dolap arkaları, tezgah altları, kapı ve pencere çevreleri, çatlaklar, balkon ve teras.</li>',
  '<li>Ürünü seyreltmeden, yüzeye yaklaşık 1 metre mesafeden ve yüzey hafifçe ıslanıncaya kadar püskürtün.</li>',
  '<li>Üretici bilgisine göre ortama ve haşere türüne bağlı olarak 1 litre ürün 50–100 m² alan için yeterlidir.</li>',
  '<li>Geniş alanlardaki yoğun sorunlarda ULV soğuk sisleme cihazı da kullanılabilir; bu uygulamadan sonra kapı ve pencereleri yaklaşık 1 saat kapalı tutun.</li></ol>',
  ambalaj('Hangi ambalajı seçmeliyim?', ENVIRA_AMB, slug),
  '<h2>Saklama</h2><p>Ürünü doğrudan güneş ışığından koruyun; orijinal ambalajında, 25 ±2 °C sıcaklıkta saklayın.</p>',
  sss([
    ['Envira Effect suyla karıştırılır mı?', 'Hayır. Kullanıma hazır bir solüsyondur, ambalajından doğrudan uygulanır.'],
    ['Hangi haşerelerde kullanılır?', 'Ürün bilgisine göre karasinek, sivrisinek, tatarcık, karınca ve hamamböceğinde kullanılır.'],
    ['Etkisi ne kadar sürer?', 'Üretici, uygulanan yüzeyde 3 aya kadar kalıcı ve uzaklaştırıcı etki bildirmektedir.'],
  ]),
  GUVENLIK,
].join('');

const PLUS_AMB = [
  ['500 ml', 'Ev içinde dar alan ve nokta uygulama', 'chrysamed-insektisit-plus-500-ml-bocek-ilaci'],
  ['1 litre', 'Bir evin genelinde; balkon ve teras dahil', 'chrysamed-insektisit-plus-1-lt-bocek-ilaci'],
  ['2 litre', 'Ev, ofis ve bina çevresi gibi orta ölçekli iç ve dış mekânlar', 'chrysamed-insektisit-plus-2-lt-bocek-ilaci'],
  ['5 litre', 'Ortak kullanım alanları, bina çevreleri ve ticari alanlar gibi geniş mekânlar', 'chrysamed-insektisit-plus-5-lt-bocek-ilaci'],
];
const plus = (AD, hacim, slug, ek) => [
  `<p><strong>${AD}</strong>, hamamböceği, karınca, kene ve akrep gibi yürüyen zararlılara karşı kullanılan, suyla karıştırma gerektirmeyen, kullanıma hazır bir böcek ilacıdır (insektisit). Ambalaj etiketinde su bazlı olduğu, itici gaz ve PBO içermediği, leke yapmadığı ve doğrudan uygulandığı belirtilir. ${ek}</p>`,
  '<h2>Hangi haşerelerde kullanılır?</h2><p>Ürün bilgisine göre hamamböceği, karınca, kene, akrep ve trake sistemiyle solunum yapan diğer böceklerde etkilidir. Hedef haşereyi öldürür; uzaklaştırıcı (repellent) etkisiyle uygulama alanına yeni gelenleri de uzak tutmaya yöneliktir.</p>',
  '<h2>Özellikleri</h2>', tablo([
    ['Form', 'Kullanıma hazır solüsyon (çok düşük hacimli likit); seyreltilmez'],
    ['Etiket bilgisi', 'Su bazlı, itici gaz içermez, PBO içermez, leke yapmaz, doğrudan uygulanır'],
    ['Hedef haşereler', 'Hamamböceği, karınca, kene, akrep'],
    ['Etki', 'Öldürücü ve uzaklaştırıcı etki; üretici bilgisine göre ortamda 3 aya kadar'],
    ['Etken madde', 'Etken madde ve oranı için ambalaj etiketine bakın'],
    ['Ambalaj', hacim],
  ]),
  '<h2>Nerelere uygulanır?</h2><p>Ürün görsellerinde gösterilen uygulama alanları: yaşam alanları, perdeler, pencere ve kapı çerçeveleri, balkon, teras ve evin dış duvarları, park ve bahçeler, oyun parkları, kamp ve konaklama alanları, evcil hayvanların yaşam alanları. Garaj, bodrum ve bina girişleri de kaynakta sayılan alanlar arasındadır.</p>',
  '<h2>Nasıl uygulanır?</h2><ol><li>Haşerelerin geçtiği ve saklandığı noktaları belirleyin: süpürgelikler, kapı eşikleri, pencere kenarları, çatlaklar, gider çevreleri.</li><li>Ürünü seyreltmeden bu yüzeylere püskürtün.</li><li>Miktar, tekrar aralığı ve uygulama sonrası bekleme süresi için ambalaj etiketindeki talimata uyun.</li></ol>',
  ambalaj('Hangi ambalajı seçmeliyim?', PLUS_AMB, slug),
  sss([
    ['İnsektisit Plus ile İnsektisit Max aynı ürün mü?', 'Hayır, ayrı ürünlerdir. İnsektisit Plus yürüyen haşerelere (hamamböceği, karınca, kene, akrep) yöneliktir; <a href="/chrysamed-insektisit-max-1-lt-tahtakurusu-akrep-ilaci">İnsektisit Max</a> ise uçan ve yürüyen haşerelere karşı Permethrin içeren ayrı bir seridir.'],
    ['Suyla karıştırmam gerekir mi?', 'Hayır. Kullanıma hazırdır, ambalajından doğrudan uygulanır.'],
    ['Açık alanda kullanılır mı?', 'Evet. Ürün bilgisinde balkon, teras, bahçe ve bina çevresi gibi dış mekânlar da uygulama alanı olarak sayılır.'],
  ]),
  GUVENLIK,
].join('');

const IMIDA_AMB = [
  ['5 g şırınga', 'Bir mutfak ya da banyo gibi tek noktada başlayan sorunlar', 'chrysamed-imida-gel-5-gr-hamambocegi-jeli'],
  ['35 g şırınga', 'Evin geneli, büyük mutfaklar, restoran, kafe ve işletmeler', 'chrysamed-imida-gel-35-gr-hamambocegi-jeli'],
];
const imida = (AD, hacim, slug, ek) => [
  `<p><strong>${AD}</strong>, hamamböceği, kalorifer böceği ve karıncaya karşı kullanılan, şırınga içinde kullanıma hazır yemli jel ilaçtır. Ambalajında ürün adı Chrysa İmida Gel olarak geçer. ${ek}</p>`,
  '<h2>Yemli jel nasıl çalışır?</h2><p>Jel, haşereyi kendine çeken gıda maddeleri içerir. Ürün bilgisine göre jeli yiyen hamamböceği yuvasına döner ve ilaç yuvadaki diğer bireylere de geçer; bu aktarım kaynakta "domino etkisi" olarak anlatılır. Spreyden farklı olarak jel, haşerenin saklandığı dar noktalara uygulanır ve ortamda koku bırakmaz.</p>',
  '<h2>Özellikleri</h2>', tablo([
    ['Form', 'Kullanıma hazır jel, uygulama uçlu şırınga'],
    ['Hedef haşereler', 'Hamamböceği, kalorifer böceği, karınca'],
    ['Koku ve iz', 'Kokusuz; yüzeylerde leke bırakmayacak şekilde hazırlanmıştır'],
    ['Kullanım yeri', 'İç ve dış mekân'],
    ['Etken madde', 'Etken madde ve oranı için ambalaj etiketine bakın'],
    ['Ambalaj', hacim],
  ]),
  '<h2>Nasıl uygulanır?</h2><ol>',
  '<li>Haşerelerin saklandığı karanlık ve nemli noktaları belirleyin: mutfak dolaplarının menteşe ve arkaları, tezgah ve çekmece altları, evye ve lavabo borusu girişleri, buzdolabı ve bulaşık makinesinin motor arkası, süpürgelik ve pervaz kenarları.</li>',
  '<li>Jeli bu noktalara, kaynakta belirtildiği gibi mercimek tanesi büyüklüğünde damlalar halinde sıkın.</li>',
  '<li>Jel uygulanan noktaları silmeyin; üzerine deterjan, ıslak bez ya da başka kimyasal sürmeyin. Ürün bilgisine göre jel temizlik maddesiyle temas etmedikçe etkisini uzun süre korur.</li>',
  '<li>Uygulama sıklığı ve nokta sayısı için ambalaj etiketindeki talimata uyun.</li></ol>',
  ambalaj('5 g mı, 35 g mı?', IMIDA_AMB, slug),
  sss([
    ['Jel uygulandıktan sonra evi boşaltmak gerekir mi?', 'Ürün bilgisine göre gerekmez; jel noktasal uygulanır ve koku yaymaz.'],
    ['Jel uygulanan yeri silebilir miyim?', 'Ürün bilgisine göre jel noktaları silinmemeli, deterjan ya da kimyasalla temas ettirilmemelidir; jel ancak bu şekilde etkisini uzun süre korur.'],
    ['Karıncada da kullanılır mı?', 'Evet. Ürün bilgisinde hamamböceği ve kalorifer böceğinin yanında karınca da hedef haşereler arasındadır.'],
  ]),
  GUVENLIK,
].join('');

const ratexPlus = (AD, hacim, slug, ek) => [
  `<p><strong>${AD}</strong>, fare ve sıçanlara karşı kullanılan, pasta (hamur) formunda hazır bir kemirgen yemidir (rodentisit). Etken maddesi antikoagülan bir madde olan Brodifacoum'dur (kaynakta Brodifenacoum olarak yazılır). ${ek}</p>`,
  '<h2>Nasıl etki eder?</h2><p>Brodifacoum kanın pıhtılaşmasını engeller. Ürün bilgisine göre öldürücü miktar alındıktan sonra 5–10 gün içinde iç kanama gelişir; kemirgen beslenmeyi bırakır ve çoğunlukla yuvasına çekilir.</p>',
  '<p>Mağazamızdaki <a href="/chrysamed-ratex-pasta-fare-ilaci-100-gr">Ratex Pasta</a> Difenacoum içerir; Ratex Plus Pasta ise Brodifacoum içeren ayrı bir üründür. <a href="/chrysamed-ratex-mum-blok-fare-ilaci-100-gr">Ratex Mum Blok</a> rutubetli alanlar için hazırlanmış blok formdur.</p>',
  '<h2>Özellikleri</h2>', tablo([
    ['Form', 'Hazır pasta yem'],
    ['Etken madde', 'Brodifacoum (antikoagülan); oran için ambalaj etiketine bakın'],
    ['Hedef', 'Fare ve sıçan türleri'],
    ['Etki süresi', 'Ürün bilgisine göre öldürücü miktar alındıktan sonra 5–10 gün'],
    ['Ambalaj', hacim],
  ]),
  '<h2>Nasıl uygulanır?</h2><ol>',
  '<li>Kemirgenlerin gezindiği, yuva yaptığı, pisliklerinin görüldüğü ve zarar verdiği alanları belirleyin.</li>',
  '<li>Kaynakta belirtildiği gibi tespit edilen aktif bölgelerde yemleme noktalarını 5–10 metre aralıklarla oluşturun. Kapalı alanlarda yemi yuva deliklerinin kenarına ve içine, duvar köşelerine ve beslenme noktalarına koyun.</li>',
  '<li>Yemi açıkta bırakmayın; delikli kutu, kap ya da boru gibi yem istasyonları içinde kullanın. Kırsal alanda yem doğrudan kemirgen yuvasına yerleştirilir.</li>',
  '<li>Yemleri eldivenle yerleştirin ve düzenli kontrol edin; nokta başına miktar için etiketteki talimata uyun.</li></ol>',
  ambalaj('Hangi ambalajı seçmeliyim?', [
    ['100 g', 'Ev, dükkân, depo köşesi gibi küçük kapalı alanlar', 'chrysamed-ratex-plus-pasta-100-gr-fare-ilaci'],
    ['5 kg', 'Depo, ambar, çiftlik ve işletme gibi çok sayıda yem istasyonu gereken geniş alanlar', 'chrysamed-ratex-plus-pasta-5-kg-fare-ilaci'],
  ], slug),
  '<h2>Güvenlik</h2><p>Antikoagülan rodentisitler insanlar ve evcil hayvanlar için de zehirlidir. Yemi yalnız çocukların, evcil hayvanların ve hedef dışı canlıların ulaşamayacağı kapalı yem istasyonlarında kullanın; uygulama sırasında eldiven kullanın. Ölü kemirgenleri eldivenle toplayıp etiketteki talimata göre bertaraf edin. Kullanmadan önce ambalaj etiketini okuyun ve talimatlara uyun.</p>',
].join('');

// ---------- Ürünler ----------
// S: adres, AD: ad (kaynaktaki ticari ad, yalnız büyük/küçük harf düzeltildi), SKU: kaynak stok kodu, F: şu an ödenen fiyat,
// LISTE: kaynaktaki liste fiyatı (not), ALT: alt kategoriler, G: kaynak görsel sırası, KAYNAK: chrysamedonline.com adresi
export const URUNLER = [
  { S: 'chrysamed-envira-effect-1-lt-hasere-ilaci', AD: 'Chrysamed Envira Effect 1 Lt', SKU: '1-152-02-01-0195', F: 359, LISTE: 399,
    ALT: ['Böcek İlaçları', 'Sinek İlaçları', 'Hamamböceği ve Karınca İlaçları'], KAYNAK: 'chrysamed-envira-effect-1-lt', G: 5,
    metab: 'Chrysamed Envira Effect 1 Lt Kokusuz Haşere İlacı',
    meta: 'Chrysamed Envira Effect 1 Lt: Cypermethrin ve Prallethrin içeren, su bazlı, kokusuz, kullanıma hazır haşere ilacı. Sinek, karınca ve hamamböceğine karşı.',
    aciklama: (u) => envira(u.AD, '1 litre', u.S, '1 litrelik ambalaj, bir evin genelinde ya da küçük bir iş yerinde yapılacak uygulamalar için uygundur.') },
  { S: 'chrysamed-envira-effect-2-lt-hasere-ilaci', AD: 'Chrysamed Envira Effect 2 Lt', SKU: '1-152-02-01-0109', F: 584, LISTE: 649,
    ALT: ['Böcek İlaçları', 'Sinek İlaçları', 'Hamamböceği ve Karınca İlaçları'], KAYNAK: 'chrysamed-envira-effect-2-lt', G: 5,
    metab: 'Chrysamed Envira Effect 2 Lt Kokusuz Haşere İlacı',
    meta: 'Chrysamed Envira Effect 2 Lt: su bazlı, kokusuz, kullanıma hazır haşere ilacı. Cypermethrin ve Prallethrin içerir; geniş ev ve ofisler için 2 litre ambalaj.',
    aciklama: (u) => envira(u.AD, '2 litre', u.S, '2 litrelik ambalaj, geniş daire, müstakil ev ve ofislerde ya da birkaç kez tekrarlanacak uygulamalarda tercih edilir.') },
  { S: 'chrysamed-envira-effect-5-lt-hasere-ilaci', AD: 'Chrysamed Envira Effect 5 Lt', SKU: '1-152-02-01-0196', F: 827, LISTE: 919,
    ALT: ['Böcek İlaçları', 'Sinek İlaçları', 'Hamamböceği ve Karınca İlaçları'], KAYNAK: 'chrysamed-envira-effect-5-lt', G: 5,
    metab: 'Chrysamed Envira Effect 5 Lt Hazır Haşere İlacı',
    meta: 'Chrysamed Envira Effect 5 Lt: otel, restoran, okul ve çiftlik gibi geniş alanlar için su bazlı, kokusuz, kullanıma hazır haşere ilacı; pompa ve ULV ile.',
    aciklama: (u) => envira(u.AD, '5 litre', u.S, '5 litrelik ambalaj; otel, restoran, market, okul, iş yeri, fırın, hayvan barınağı ve çiftlik gibi geniş alanlarda pulverizatör ya da ULV soğuk sisleme cihazıyla yapılan uygulamalar içindir.') },
  { S: 'chrysamed-imida-gel-5-gr-hamambocegi-jeli', AD: 'Chrysamed İmida Gel 5 Gr', SKU: '1-152-04-01-0018', F: 220, LISTE: 245,
    ALT: ['Hamamböceği ve Karınca İlaçları', 'Böcek İlaçları'], KAYNAK: 'chrysamed-imida-gel-5-gr', G: 3,
    metab: 'Chrysamed İmida Gel 5 Gr Hamamböceği ve Karınca Jeli',
    meta: 'Chrysamed İmida Gel 5 Gr: hamamböceği, kalorifer böceği ve karıncaya karşı şırıngada kokusuz yemli jel. Dolap menteşesi ve tezgah altı gibi dar noktalar için.',
    aciklama: (u) => imida(u.AD, '5 g şırınga', u.S, '5 gramlık şırınga, mutfak ya da banyo gibi tek bir noktada başlayan sorunlar için uygundur.') },
  { S: 'chrysamed-imida-gel-35-gr-hamambocegi-jeli', AD: 'Chrysamed İmida Gel 35 Gr', SKU: '1-152-04-01-0019', F: 405, LISTE: 450,
    ALT: ['Hamamböceği ve Karınca İlaçları', 'Böcek İlaçları'], KAYNAK: 'chrysamed-imida-gel-35-gr', G: 3,
    metab: 'Chrysamed İmida Gel 35 Gr Hamamböceği ve Karınca Jeli',
    meta: 'Chrysamed İmida Gel 35 Gr: hamamböceği, kalorifer böceği ve karıncaya karşı şırıngada yemli jel. Büyük mutfak, restoran ve işletmelerde kullanım için.',
    aciklama: (u) => imida(u.AD, '35 g şırınga', u.S, '35 gramlık şırınga; evin geneli, büyük mutfaklar, restoran, kafe ve işletmeler gibi çok sayıda uygulama noktası olan yerler içindir.') },
  { S: 'chrysamed-insektisit-plus-500-ml-bocek-ilaci', AD: 'Chrysamed İnsektisit Plus 500 Ml', SKU: '1-152-04-01-0011', F: 269, LISTE: 299,
    ALT: ['Böcek İlaçları', 'Hamamböceği ve Karınca İlaçları', 'Kene ve Akar Ürünleri'], KAYNAK: 'chrysamed-insektisit-plus-500-ml', G: 5,
    metab: 'Chrysamed İnsektisit Plus 500 Ml Böcek İlacı',
    meta: 'Chrysamed İnsektisit Plus 500 Ml: hamamböceği, karınca, kene ve akrebe karşı su bazlı, kullanıma hazır sprey böcek ilacı. İtici gaz ve PBO içermez, leke yapmaz.',
    aciklama: (u) => plus(u.AD, '500 ml', u.S, '500 ml ambalaj, ev içinde dar alanlar ve nokta uygulamalar için uygundur.') },
  { S: 'chrysamed-insektisit-plus-1-lt-bocek-ilaci', AD: 'Chrysamed İnsektisit Plus 1 Lt', SKU: '1-152-04-01-0012', F: 359, LISTE: 399,
    ALT: ['Böcek İlaçları', 'Hamamböceği ve Karınca İlaçları', 'Kene ve Akar Ürünleri'], KAYNAK: 'chrysamed-insektisit-plus-1-lt', G: 5,
    metab: 'Chrysamed İnsektisit Plus 1 Lt Böcek İlacı',
    meta: 'Chrysamed İnsektisit Plus 1 Lt: hamamböceği, karınca, kene ve akrebe karşı kullanıma hazır, su bazlı böcek ilacı. Ev içi, balkon, teras ve bahçede uygulanır.',
    aciklama: (u) => plus(u.AD, '1 litre', u.S, '1 litrelik ambalaj, bir evin genelinde; balkon ve teras dahil yapılacak uygulamalar içindir.') },
  { S: 'chrysamed-insektisit-plus-2-lt-bocek-ilaci', AD: 'Chrysamed İnsektisit Plus 2 Lt', SKU: '1-152-04-01-0013', F: 584, LISTE: 649,
    ALT: ['Böcek İlaçları', 'Hamamböceği ve Karınca İlaçları', 'Kene ve Akar Ürünleri'], KAYNAK: 'chrysamed-insektisit-plus-2-lt', G: 5,
    metab: 'Chrysamed İnsektisit Plus 2 Lt Böcek İlacı',
    meta: 'Chrysamed İnsektisit Plus 2 Lt: hamamböceği, karınca, kene ve akrebe karşı kullanıma hazır böcek ilacı. Ev, ofis ve bina çevresinde iç ve dış mekân uygulaması.',
    aciklama: (u) => plus(u.AD, '2 litre', u.S, '2 litrelik ambalaj; ev, ofis ve bina çevresi gibi orta ölçekli iç ve dış mekânlar içindir.') },
  { S: 'chrysamed-insektisit-plus-5-lt-bocek-ilaci', AD: 'Chrysamed İnsektisit Plus 5 Lt', SKU: '1-152-04-01-0015', F: 827, LISTE: 919,
    ALT: ['Böcek İlaçları', 'Hamamböceği ve Karınca İlaçları', 'Kene ve Akar Ürünleri'], KAYNAK: 'chrysamed-insektisit-plus-5-lt', G: 5,
    metab: 'Chrysamed İnsektisit Plus 5 Lt Böcek İlacı',
    meta: 'Chrysamed İnsektisit Plus 5 Lt: hamamböceği, karınca, kene ve akrebe karşı kullanıma hazır böcek ilacı. Ortak alan, bina çevresi ve ticari alanlar için.',
    aciklama: (u) => plus(u.AD, '5 litre', u.S, '5 litrelik ambalaj; ortak kullanım alanları, bina çevreleri ve ticari alanlar gibi geniş iç ve dış mekânlar içindir.') },
  { S: 'chrysamed-konsantre-ec-plus-5-lt-hasere-ilaci', AD: 'Chrysamed Konsantre EC Plus 5 Lt', SKU: '1-152-01-01-0066', F: 8910, LISTE: 9900,
    ALT: ['Böcek İlaçları', 'Kene ve Akar Ürünleri', 'Tahtakurusu İlaçları', 'Sinek İlaçları', 'Hamamböceği ve Karınca İlaçları'], KAYNAK: 'chrysamed-konsantre-ec-plus-5-lt', G: 5,
    metab: 'Chrysamed Konsantre EC Plus 5 Lt Haşere İlacı',
    meta: 'Chrysamed Konsantre EC Plus 5 Lt: PBO içermeyen, su bazlı, kokusuz konsantre haşere ilacı. Pulverizatör ve ULV ile geniş alan profesyonel uygulamalar için.',
    aciklama: (u) => [
      `<p><strong>${u.AD}</strong>, suyla seyreltilerek kullanılan, PBO içermeyen, su bazlı ve kokusuz bir konsantre haşere ilacıdır. 5 litrelik ambalaj, geniş açık alanlarda ULV soğuk sisleme ve yüzeylerde pulverizatörle yapılan profesyonel uygulamalar içindir. Ürün bilgisine göre uygulama uzman denetiminde yapılır.</p>`,
      '<h2>Konsantre ve kullanıma hazır ilaç farkı</h2><p>Konsantre ürün doğrudan uygulanmaz; pompa ya da ULV cihazının deposunda suyla belirli bir oranda seyreltilir. Bu nedenle küçük bir ambalajdan çok miktarda uygulama karışımı elde edilir. Oran, haşerenin türüne ve yöntemine göre değiştiği için etiketteki tabloya göre ayarlanır.</p>',
      '<h2>Özellikleri</h2>', tablo([
        ['Form', 'Konsantre, suyla homojen emülsiyon oluşturur'],
        ['İçerik notu', 'PBO içermez; su bazlı, kokusuz'],
        ['Seyreltme', 'Ürün bilgisine göre haşerenin cinsine ve uygulama yöntemine bağlı olarak 1/40 ile 1/80 arası; kesin oran için etiketteki "Uygulama Alanı ve Şekli" tablosuna uyun'],
        ['Uygulama yöntemi', 'Pulverizatör (yüzey) ve ULV soğuk sisleme (açık alan)'],
        ['Etken madde', 'Etken madde ve oranı için ambalaj etiketine bakın'],
        ['Ambalaj', '5 litre'],
      ]),
      '<h2>Açık alanda ULV uygulaması</h2><ol><li>ULV cihazının deposunu önce gereken suyun yarısıyla doldurun.</li><li>Etikette önerilen dozdaki ürünü depoya ekleyin.</li><li>Kalan suyu ekleyerek depoyu tamamlayın.</li><li>Araçla yapılan uygulamalarda araç hızı 20 km/saati geçmemelidir.</li><li>Rüzgârlı ve yağışlı havada uygulama yapmayın.</li></ol>',
      '<h2>Yüzey uygulaması ve bekleme süresi</h2><p>Yüzey uygulamalarında ürün, etiketteki "Uygulama Alanı ve Şekli" bölümünde belirtilen oranda seyreltilir ve pulverizatörle uygulanır. Uygulama bittikten sonra ortam 30 dakika kapalı tutulur, ardından en az 1 saat havalandırılır.</p>',
      ambalaj('Aynı ürünün diğer ambalajları', [
        ['50 ml', 'Ev ölçeğinde küçük uygulamalar', 'chrysamed-konsantre-ec-hasere-ilaci-50-ml'],
        ['1 litre (ölçekli)', 'Konut, işletme ve sosyal alanlarda tekrarlı uygulama', 'chrysamed-konsantre-ec-hasere-ilaci-1-lt'],
        ['5 litre', 'Geniş açık alanlarda ULV ve profesyonel pulverizatör uygulamaları', 'chrysamed-konsantre-ec-plus-5-lt-hasere-ilaci'],
      ], u.S),
      GUVENLIK,
    ].join('') },
  { S: 'chrysamed-unicid-c10-5-lt-konsantre-hasere-ilaci', AD: 'Chrysamed Unicid C10 5 Lt', SKU: '1-152-01-01-0036', F: 4275, LISTE: 4750,
    ALT: ['Böcek İlaçları', 'Sinek İlaçları', 'Hamamböceği ve Karınca İlaçları'], KAYNAK: 'chrysamed-unicid-c10-5-lt', G: 5,
    metab: 'Chrysamed Unicid C10 5 Lt Konsantre Haşere İlacı',
    meta: 'Chrysamed Unicid C10 5 Lt: %10 Cypermethrin içeren, PBO içermeyen emülsiyon konsantre haşere ilacı. Sinek, sivrisinek, karınca, hamamböceği ve keneye karşı.',
    aciklama: (u) => [
      `<p><strong>${u.AD}</strong>, %10 Cypermethrin içeren, emülsiyon konsantre (EC) formunda profesyonel bir haşere ilacıdır. Suyla seyreltilerek pulverizatör ya da ULV soğuk sisleme cihazıyla uygulanır. 5 litrelik ambalaj, geniş hacimli alanlarda yapılan uygulamalar içindir; ürün bilgisine göre uygulama uzman personel nezaretinde yapılır.</p>`,
      '<h2>Özellikleri</h2>', tablo([
        ['Etken madde', '%10 Cypermethrin'],
        ['Formülasyon', 'Emülsiyon konsantre; üretici bilgisine göre PBO ve zararlı solvent içermez'],
        ['Karışım', 'Suyla homojen karışır, depoda çökelme ve ayrışma yapmayacak şekilde hazırlanmıştır'],
        ['Seyreltme', 'Ürün bilgisine göre haşerenin cinsine, sorunun yoğunluğuna ve yönteme bağlı olarak 1/25 ile 1/250 arası; kesin oran için etikete uyun'],
        ['Hedef haşereler', 'Sivrisinek, karasinek, karınca, hamamböceği, kene ve trake sistemiyle solunum yapan diğer zararlılar'],
        ['Etki', 'Öldürücü ve uzaklaştırıcı (repellent) etki; üretici bilgisine göre 3 aya kadar'],
        ['Ambalaj', '5 litre'],
      ]),
      '<h2>Nasıl uygulanır?</h2><ul>',
      '<li><strong>Pulverizatör:</strong> Etiketteki orana göre seyreltilen ürün, haşerelerin saklanabileceği ya da geçiş yolu olarak kullanabileceği alanlara mümkün olan en ince ayarda ve bol miktarda püskürtülür.</li>',
      '<li><strong>ULV soğuk sisleme:</strong> Cihaz en ince ayarda ve uzun süreli çalıştırılır; uygulama sırasında kapı ve pencereler kapalı tutulur.</li>',
      '<li><strong>Tekrar:</strong> Ürün bilgisine göre normal şartlarda tek uygulama yeterlidir; çok sorunlu alanlarda başlangıçta birkaç kez yinelenebilir, sonrasında yılda 1–2 uygulama yapılır.</li></ul>',
      '<h2>Kullanım alanları</h2><p>Kaynakta sayılan alanlar: siteler, apartmanlar, oteller, yazlıklar, evler, iş yerleri, hastaneler, restoran ve kafeteryalar, fırınlar, marketler, okullar ve yurtlar, bahçeler, balkon ve teraslar, kamp ve piknik alanları, hayvan barınakları, çiftlikler ve mezbahalar.</p>',
      ambalaj('Aynı ürünün diğer ambalajları', [
        ['1 litre (ölçekli)', 'Ev, site ve işletmede tekrarlı uygulama', 'chrysamed-unicid-c10-konsantre-hasere-ilaci-1-lt-olcekli'],
        ['5 litre', 'Geniş alanlar ve profesyonel uygulamalar', 'chrysamed-unicid-c10-5-lt-konsantre-hasere-ilaci'],
      ], u.S),
      GUVENLIK,
    ].join('') },
  { S: 'chrysamed-ratex-mum-blok-5-kg-fare-ilaci', AD: 'Chrysamed Ratex Mum Blok 5 Kg', SKU: '1-152-03-01-0003', F: 1890, LISTE: 2100,
    ALT: ['Fare İlaçları'], KAYNAK: 'chrysamed-ratex-mum-blok-5-kg', G: 3,
    metab: 'Chrysamed Ratex Mum Blok 5 Kg Fare ve Sıçan Yemi',
    meta: 'Chrysamed Ratex Mum Blok 5 Kg: %0,005 Difenacoum içeren, neme dayanıklı parafin blok fare ve sıçan yemi. Depo, fabrika, çiftlik ve geniş alanlar için 5 kg.',
    aciklama: (u) => [
      `<p><strong>${u.AD}</strong>, fare ve sıçanlara karşı kullanılan, parafin (mum) bazlı hazır blok yemdir (rodentisit). Etken maddesi antikoagülan Difenacoum'dur. 5 kg ambalaj; depo, ambar, gıda tesisi, fabrika, ahır, çiftlik ve site yönetimi gibi çok sayıda yem istasyonu gereken geniş alanlar içindir.</p>`,
      '<h2>Bileşim</h2><table><thead><tr><th>Madde</th><th>CAS numarası</th><th>Miktar (%w/w)</th></tr></thead><tbody><tr><td>Difenacoum (saf)</td><td>56073-07-5</td><td>0,005</td></tr><tr><td>Bitrex (saf, acı tat verici)</td><td>3734-33-6</td><td>0,001</td></tr></tbody></table>',
      '<h2>Nasıl etki eder?</h2><p>Difenacoum kanın pıhtılaşmasını engeller. Ürün bilgisine göre yem tüketildikten sonra farelerde 5–7 gün, sıçanlarda 9–10 gün içinde iç kanama gelişir ve hayvan beslenmeyi bırakır. Bitrex, insanlar ve evcil hayvanlar için acı bir tat vererek yemin hedef dışı canlılarca yenme riskini azaltmaya yöneliktir.</p>',
      '<h2>Mum blok neden rutubetli alanlara uygun?</h2><p>Parafin yapı, suya ve neme karşı dayanıklıdır. Ürün bilgisine göre kanalizasyon, rögar, bodrum ve açık alan gibi rutubetli koşullarda erimeye, küflenmeye ve bozulmaya karşı direnç gösterir.</p>',
      '<h2>Yerleştirme aralıkları</h2><p>Ratex Mum Blok ürün bilgisindeki yerleştirme önerisi:</p>',
      '<table><thead><tr><th>Hedef</th><th>Nokta aralığı</th><th>20–25 g\'lık bloklarla</th><th>10 g\'lık bloklarla</th></tr></thead><tbody><tr><td>Sıçan</td><td>5–10 metre</td><td>2–4 adet</td><td>4–8 adet</td></tr><tr><td>Fare</td><td>3–5 metre</td><td>1–2 adet</td><td>2–4 adet</td></tr></tbody></table>',
      '<h2>Nasıl uygulanır?</h2><ol><li>Kemirgenlerin dolaştığı duvar diplerini, köşeleri, boru geçişlerini ve delik ağızlarını belirleyin.</li><li>Blokları elle temas etmeden, eldivenle yerleştirin.</li><li>Mümkün olduğunca plastik kap ya da kapalı yem istasyonu (delikli kutu, kap, boru) kullanın; kırsal alanda bloklar doğrudan kemirgen yuvasına konur.</li><li>İstasyonları düzenli kontrol edin, tükenen yemi yenileyin.</li></ol>',
      ambalaj('Hangi ambalajı seçmeliyim?', [
        ['100 g', 'Ev, dükkân ve küçük depo gibi birkaç istasyonluk alanlar', 'chrysamed-ratex-mum-blok-fare-ilaci-100-gr'],
        ['5 kg', 'Depo, fabrika, çiftlik ve site gibi çok istasyonlu geniş alanlar', 'chrysamed-ratex-mum-blok-5-kg-fare-ilaci'],
      ], u.S),
      '<h2>Güvenlik</h2><p>Antikoagülan rodentisitler insanlar ve evcil hayvanlar için de zehirlidir. Yemi yalnız çocukların, evcil hayvanların ve hedef dışı canlıların ulaşamayacağı kapalı yem istasyonlarında kullanın; uygulama sırasında koruyucu eldiven kullanın. Ölü kemirgenleri eldivenle toplayıp etiketteki talimata göre bertaraf edin. Kullanmadan önce ambalaj etiketini okuyun ve talimatlara uyun.</p>',
    ].join('') },
  { S: 'chrysamed-ratex-plus-pasta-100-gr-fare-ilaci', AD: 'Chrysamed Ratex Plus Pasta 100 Gr', SKU: '1-152-03-01-0021', F: 269, LISTE: 299,
    ALT: ['Fare İlaçları'], KAYNAK: 'chrysamed-ratex-plus-pasta-100-gr', G: 3,
    metab: 'Chrysamed Ratex Plus Pasta 100 Gr Fare ve Sıçan Yemi',
    meta: 'Chrysamed Ratex Plus Pasta 100 Gr: Brodifacoum içeren hazır pasta fare ve sıçan yemi. Ev, dükkân ve küçük kapalı alanlarda yem istasyonu içinde kullanılır.',
    aciklama: (u) => ratexPlus(u.AD, '100 g', u.S, '100 gramlık ambalaj, ev, dükkân ve küçük kapalı alanlardaki kemirgen sorunları için uygundur.') },
  { S: 'chrysamed-ratex-plus-pasta-5-kg-fare-ilaci', AD: 'Chrysamed Ratex Plus Pasta 5 Kg', SKU: '1-152-03-01-0022', F: 2070, LISTE: 2300,
    ALT: ['Fare İlaçları'], KAYNAK: 'chrysamed-ratex-plus-pasta-5-kg', G: 3,
    metab: 'Chrysamed Ratex Plus Pasta 5 Kg Fare ve Sıçan Yemi',
    meta: 'Chrysamed Ratex Plus Pasta 5 Kg: Brodifacoum içeren hazır pasta fare ve sıçan yemi. Depo, ambar, çiftlik ve işletmelerde çok sayıda yem istasyonu için 5 kg.',
    aciklama: (u) => ratexPlus(u.AD, '5 kg', u.S, '5 kg ambalaj; depo, ambar, çiftlik ve işletme gibi çok sayıda yem istasyonu gereken geniş kapalı alanlar içindir.') },
];

export const galeri = (u) => Array.from({ length: u.G }, (_, i) => KLASOR + u.S + (i ? '-' + (i + 1) : ''));

export async function kayit(u, K0 = {}) {
  const K = JSON.parse(JSON.stringify(K0));
  const G = galeri(u);
  const GOVDE = {
    name: u.AD, slug: u.S, brand: 'Chrysamed', active: true, tax_rate: 20, category: 'hasere', subcategories: u.ALT,
    description: u.aciklama(u), meta_title: u.metab, meta_description: u.meta,
    images: G.map((g) => 'https://tohumexpress.com/g/' + g + '/image_1080.webp'),
    price: u.F, list_price: null, quantity: 0, sku: u.SKU, barcode: '',
  };
  const env = { SIPARIS: { get: async () => K, put: async (k, v) => { Object.assign(K, JSON.parse(v)); } } };
  const BASE = { urun: {}, vary: {}, kimlik: {}, paket: {} };
  const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
  let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
  await urunApi(req, env, '/products', BASE, j);
  if (durum !== 201) throw new Error(u.S + ': ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
  const c = K[u.S];
  if (!c) throw new Error('beklenen adres oluşmadı: ' + u.S);
  // sabit kimlikler (her çalıştırmada aynı): ürün ve tek seçenek
  c.urun_id = uuid5(AD_UZAY + ':urun:' + u.SKU); c.id = uuid5(AD_UZAY + ':secenek:' + u.SKU);
  c.img = G[0] + '/image_540.webp'; c.galeri = G.map((g) => g + '/image_1080.webp');
  delete c.guncelleme; // .py yazım anında ekler
  return c;
}

if (process.argv[1] && process.argv[1].endsWith('tohumexpress-urun-ekle-chrysamed.mjs')) {
  const cikti = {};
  for (const u of URUNLER) {
    const c = await kayit(u); cikti[u.S] = { kayit: c, kaynak: u.KAYNAK, liste: u.LISTE, gorsel: u.G };
    console.error(u.S, '| metab', c.metab.length, '| meta', c.meta.length, '| fiyat', c.fiyat, '| stok', c.stok, '| aktif', c.aktif);
  }
  writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(cikti, null, 1));
}
