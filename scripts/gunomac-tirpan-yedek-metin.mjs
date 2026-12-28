#!/usr/bin/env node
// Gunomac Akülü Tırpan yedek parçaları (sahibinin isteği, Aralık 2026): şarj adaptörü ve batarya (GNM-B01).
// Bilgiler yalnız Gunomac ürün sayfalarından (gunomac.com.tr/urun/guno-mac-akulu-tirpan-sarj-adaptoru/ ve
// /guno-mac-akulu-tirpan-batarya/, 28 Aralık 2026). Sayfada olmayan değer (adaptör çıkışı, şarj süresi, ağırlık) yazılmaz.
// Ad 4 mağazada harfi harfine aynı (sahibinin kuralı); açıklama, meta başlık ve meta açıklama her mağazada farklı.
// Tırpanın kendisi (gunomac-akulu-tirpan) yayındaysa TIRPAN=1 ile adı bağlantılı yazılır.
//   TIRPAN=1 node scripts/gunomac-tirpan-yedek-metin.mjs   → veri/tohumexpress/gunomac-tirpan-yedek/metin.json
import { writeFileSync, mkdirSync } from 'node:fs';

const LINK = process.env.TIRPAN === '1';
const T = LINK ? '<a href="/gunomac-akulu-tirpan">Gunomac Akülü Tırpan</a>' : 'Gunomac Akülü Tırpan';
const ADP = '<a href="/gunomac-akulu-tirpan-sarj-adaptoru">Gunomac Akülü Tırpan Şarj Adaptörü</a>';
const BAT = '<a href="/gunomac-akulu-tirpan-bataryasi">Gunomac Akülü Tırpan Bataryası</a>';
const tablo = (b, s) => `<h2>${b}</h2><table><tbody>` + s.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('') + '</tbody></table>';
const liste = (b, s, ol) => `<h2>${b}</h2><${ol ? 'ol' : 'ul'}>` + s.map((x) => `<li>${x}</li>`).join('') + `</${ol ? 'ol' : 'ul'}>`;
const sss = (s) => '<h2>Sık sorulan sorular</h2>' + s.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('');

const ADP_TABLO = [
  ['Marka', 'Gunomac (GUNO MAC)'],
  ['Ürün türü', 'Orijinal yedek şarj adaptörü'],
  ['Uyumlu cihaz', 'GUNO MAC Akülü Tırpan'],
  ['Şarj ettiği akü', '21V 4.0Ah Li-ion akü (model GNM-B01)'],
  ['Adaptör tipi', 'Duvar tipi, standart iki pimli priz fişi'],
  ['Aküye bağlantı', 'Uzun kablo ucunda yuvarlak DC şarj fişi'],
];
const BAT_TABLO = [
  ['Marka', 'Gunomac (GUNO MAC)'],
  ['Model', 'GNM-B01'],
  ['Gerilim', '21V'],
  ['Kapasite', '4.0Ah'],
  ['Akü tipi', 'Lityum iyon (Li-ion)'],
  ['Uyumlu cihaz', 'GUNO MAC Akülü Tırpan'],
  ['Çalışma süresi', 'Tek şarjla 45 dakikaya kadar'],
  ['Takma şekli', 'Kızaklı yapı; tırpana takılıp çıkarılır'],
  ['İşaret', 'CE'],
];
const BAT_UYARI = [
  'Aküyü 50°C’nin üzerindeki sıcaklıklarda bırakmayın ve doğrudan güneş altında saklamayın.',
  'Ateşe atmayın.',
  'Suya sokmayın, ıslak ortamda bırakmayın.',
  'Ömrü dolan aküyü evsel çöpe atmayın; atık pil toplama noktalarına teslim edin.',
];
const ADP_UYARI = [
  'Şarj sırasında adaptörü ve aküyü kuru, serin ve iyi havalanan bir yerde tutun.',
  'Islak ya da hasarlı kabloyla şarj etmeyin.',
  'Şarj tamamlandığında adaptörü prizden çıkarın.',
];

export const URUNLER = {
  'gunomac-akulu-tirpan-sarj-adaptoru': {
    ad: 'Gunomac Akülü Tırpan Şarj Adaptörü', sku: 'GNM-TRP-SRJ', fiyat: 400, google: '4564',
    kaynak: 'https://gunomac.com.tr/urun/guno-mac-akulu-tirpan-sarj-adaptoru/',
    gorsel: ['gunomac-akulu-tirpan-sarj-adaptoru'],
    hg: {
      metab: 'Gunomac Akülü Tırpan Şarj Adaptörü – 21V 4.0Ah Akü İçin',
      meta: 'Gunomac akülü tırpanın 21V 4.0Ah Li-ion aküsünü (GNM-B01) şarj eden orijinal yedek adaptör. Duvar prizine takılır, yuvarlak DC fişle aküye bağlanır.',
      aciklama: [
        `<p><strong>Gunomac Akülü Tırpan Şarj Adaptörü</strong>, ${T}’ın 21V 4.0Ah Li-ion aküsünü (model GNM-B01) şarj etmek için üretilmiş orijinal yedek şarj adaptörüdür.</p>`,
        '<p>Duvar tipi bir adaptördür: doğrudan standart ev prizine takılır, uzun kablosunun ucundaki yuvarlak DC fişle aküye bağlanır. Şarj cihazınız kaybolduysa, kablosu hasar gördüyse ya da artık şarj etmiyorsa tırpanı değiştirmeniz gerekmez; yalnızca adaptörü yenilemeniz yeterlidir. Kompakt yapısı az yer kaplar ve kolay taşınır.</p>',
        tablo('Teknik özellikler', ADP_TABLO),
        '<p>Üretici sayfasında adaptörün çıkış gerilimi, çıkış akımı, kablo uzunluğu ve şarj süresi belirtilmemiştir.</p>',
        liste('Satın almadan önce uyumluluğu nasıl kontrol ederim?', [
          '<strong>Cihazı doğrulayın.</strong> Adaptör GUNO MAC Akülü Tırpan için üretilmiştir. Tırpanınızın markasını ve modelini cihazın üzerindeki etiketten kontrol edin.',
          '<strong>Akü etiketine bakın.</strong> Akünün üzerinde 21V, 4.0Ah, Li-ion ve model GNM-B01 bilgileri yer almalıdır. Farklı gerilimdeki ya da başka marka bir aküyü bu adaptörle şarj etmeyin.',
          '<strong>Fişi karşılaştırın.</strong> Adaptör aküye yuvarlak bir DC fişle bağlanır. Akünüzün şarj girişinin bu tip fişe uygun olduğunu kontrol edin.',
          '<strong>Kılavuza başvurun.</strong> Emin değilseniz tırpanın kullanım kılavuzundaki şarj bölümüne bakın.',
        ], true),
        liste('Güvenli şarj için', [
          ...ADP_UYARI,
          'Çalışmadan sonra ısınmış aküyü bir süre soğumaya bırakın, ardından şarj edin.',
          'Şarjı çocukların ulaşamayacağı, yanıcı malzemelerden uzak bir yerde yapın.',
          'Kabloyu ezmeyin, keskin biçimde bükmeyin; prizden çıkarırken kablodan değil fişten tutun.',
        ]),
        liste('Saklama ve akü bakımı', [
          'Adaptörü kullanmadığınızda kuru bir yerde, kablosunu gevşek sararak saklayın.',
          'Aküyü 50°C’nin üzerindeki sıcaklıklarda ve doğrudan güneş altında bırakmayın; yaz günü kapalı araç içinde unutmayın.',
          'Uzun süre kullanmayacağınız aküyü serin ve kuru bir yerde saklayın; sezonun ilk işinden önce şarj edin.',
          'Kasası çatlamış, şişmiş ya da ıslanmış bir aküyü şarj etmeyin.',
          'Ömrü dolan aküyü evsel çöpe atmayın; atık pil toplama noktasına teslim edin.',
        ]),
        `<h2>Yedek aküyle birlikte kullanım</h2><p>Adaptör, ${BAT} (GNM-B01) ile de kullanılır. İki akünüz olduğunda biri tırpanda çalışırken diğerini şarj edebilir, uzun süren ot biçme işlerine ara vermeden devam edebilirsiniz.</p>`,
        sss([
          ['Gunomac akülü tırpan şarj adaptörü hangi aküyü şarj eder?', 'GUNO MAC Akülü Tırpan’ın 21V 4.0Ah Li-ion aküsünü (model GNM-B01) şarj eder. Tırpanla gelen akü ve ayrıca satılan yedek akü aynı modeldir.'],
          ['Tırpanın şarj aleti kaybolursa yeni tırpan almak gerekir mi?', 'Gerekmez. Şarj adaptörü ayrı satılan orijinal yedek parçadır; yalnızca adaptörü yenileyerek tırpanı kullanmaya devam edebilirsiniz.'],
          ['Adaptör prize ve aküye nasıl bağlanır?', 'Adaptör standart iki pimli ev prizine doğrudan takılır. Kablonun ucundaki yuvarlak DC fiş aküye bağlanır.'],
          ['Adaptörün çıkış değerleri ve şarj süresi nedir?', 'Üretici sayfasında çıkış değerleri ve şarj süresi belirtilmemiştir. Şarj süresi için tırpanın kullanım kılavuzuna bakın.'],
          ['Başka marka bir akü bu adaptörle şarj edilebilir mi?', 'Adaptör GUNO MAC Akülü Tırpan’ın 21V 4.0Ah Li-ion aküsü için tasarlanmıştır. Başka marka ya da farklı gerilimdeki aküleri bu adaptörle şarj etmeyin.'],
        ]),
      ].join(''),
    },
    td: {
      metab: 'Gunomac Tırpan Şarj Adaptörü, 21V Li-ion Akü Uyumlu',
      meta: 'Gunomac akülü tırpan için orijinal yedek şarj adaptörü: 21V 4.0Ah Li-ion GNM-B01 aküyü şarj eder. İki pimli priz fişi ve yuvarlak DC çıkış fişi vardır.',
      aciklama: [
        `<p>Bu ürün, ${T}’ın aküsünü şarj eden orijinal yedek adaptördür; 21V 4.0Ah Li-ion GNM-B01 aküyle kullanılır.</p>`,
        '<p>Şarj aleti kaybolan, kablosu zarar gören ya da şarj etmeyi bırakan tırpanlarda yalnızca adaptör değiştirilerek makine yeniden çalışır hâle gelir. Adaptör duvar prizine takılır; aküye uzun kablonun ucundaki yuvarlak DC fişle bağlanır.</p>',
        tablo('Özellikler', ADP_TABLO),
        liste('Uyumluluk kontrolü', [
          'Tırpanınız GUNO MAC Akülü Tırpan mı? Cihaz etiketinden kontrol edin.',
          'Akü etiketinde 21V, 4.0Ah, Li-ion ve GNM-B01 yazıyor mu? Bakın.',
          'Akünün şarj girişi yuvarlak DC fişe uygun mu? Karşılaştırın.',
        ], true),
        liste('Şarj ederken', [...ADP_UYARI, 'Sıcak aküyü işten hemen sonra değil, soğuduktan sonra şarj edin.']),
        liste('Akü ömrü için', [
          'Aküyü sıcak, güneş alan ve nemli yerlerde bırakmayın.',
          'Sezon sonunda aküyü serin, kuru bir yerde saklayın; yeni sezonda kullanmadan önce şarj edin.',
          `Uzun işlerde ikinci bir akü (${BAT}) kullanmak, biri çalışırken diğerini şarj etmeye imkân verir.`,
        ]),
        sss([
          ['Gunomac tırpan şarj cihazı ayrı satılıyor mu?', 'Evet. Bu adaptör, GUNO MAC Akülü Tırpan için ayrı satılan orijinal yedek parçadır.'],
          ['Bu adaptör hangi aküyle uyumlu?', '21V 4.0Ah Li-ion GNM-B01 aküyle; yani tırpanın kendi aküsü ve yedek aküsüyle.'],
          ['Adaptörün şarj süresi belli mi?', 'Üretici sayfasında şarj süresi verilmemiştir; tırpanın kullanım kılavuzuna bakın.'],
          ['Şarjdan sonra adaptör prizde kalabilir mi?', 'Üretici, şarj tamamlandığında adaptörün prizden çıkarılmasını ister.'],
        ]),
      ].join(''),
    },
    te: {
      metab: 'Gunomac Akülü Tırpan Şarj Cihazı (21V 4.0Ah Akü)',
      meta: 'Gunomac akülü tırpan şarj adaptörü: 21V 4.0Ah Li-ion GNM-B01 aküyü şarj eden duvar tipi orijinal yedek parça. Aküye yuvarlak DC fişle bağlanır.',
      aciklama: [
        `<p><strong>Gunomac Akülü Tırpan Şarj Adaptörü</strong>, ${T} ile kullanılan 21V 4.0Ah Li-ion aküyü (GNM-B01) şarj eden orijinal yedek şarj cihazıdır.</p>`,
        '<p>Adaptör doğrudan ev prizine takılan duvar tipindedir. Aküye, uzun kablosunun ucundaki yuvarlak DC fişle bağlanır. Asıl şarj cihazı kaybolduğunda ya da arızalandığında tırpanın yerine yalnızca adaptör alınır.</p>',
        tablo('Teknik bilgiler', ADP_TABLO),
        '<p>Çıkış gerilimi, çıkış akımı ve şarj süresi üretici sayfasında yer almıyor.</p>',
        liste('Doğru adaptör mü? Siparişten önce kontrol edin', [
          'Cihaz: GUNO MAC Akülü Tırpan.',
          'Akü: etiketinde 21V, 4.0Ah, Li-ion ve GNM-B01 yazmalı.',
          'Bağlantı: akünün şarj girişi yuvarlak DC fişe uymalı.',
          'Başka marka ya da farklı gerilimdeki aküler için kullanmayın.',
        ], true),
        liste('Şarj ve saklama', [
          ...ADP_UYARI,
          'Kullanımdan sonra ısınan aküyü soğuduktan sonra şarj edin.',
          'Adaptörü ve aküyü kuru, serin, güneş almayan bir yerde saklayın.',
          'Kullanılmayan aküyü sezon başında ilk işten önce şarj edin.',
        ]),
        `<p>Uzun süren ot biçme işlerinde ${BAT} ile ikinci bir akü bulundurulabilir: biri çalışırken diğeri bu adaptörle şarj edilir.</p>`,
        sss([
          ['Gunomac akülü tırpan şarj aleti hangi aküye uyar?', 'GUNO MAC Akülü Tırpan’ın 21V 4.0Ah Li-ion aküsüne (GNM-B01).'],
          ['Tırpan şarj cihazı prize nasıl takılır?', 'Standart iki pimli priz fişiyle doğrudan duvar prizine takılır; aküye yuvarlak DC fişle bağlanır.'],
          ['Adaptör kaç saatte şarj eder?', 'Şarj süresi üretici sayfasında belirtilmemiştir. Tırpanın kullanım kılavuzuna bakın.'],
          ['Kablosu hasarlı adaptörle şarj yapılabilir mi?', 'Hayır. Üretici ıslak ya da hasarlı kabloyla şarj yapılmamasını belirtir; hasarlı adaptör yenisiyle değiştirilmelidir.'],
        ]),
      ].join(''),
    },
    tk: {
      metab: 'Gunomac Tırpan Şarj Adaptörü – Orijinal Yedek Parça',
      meta: 'Gunomac akülü tırpanın 21V 4.0Ah Li-ion GNM-B01 aküsü için orijinal şarj adaptörü. Duvar prizine takılır, aküye yuvarlak DC fişle bağlanır.',
      aciklama: [
        `<p>Gunomac Akülü Tırpan Şarj Adaptörü, ${T}’ın 21V 4.0Ah Li-ion aküsünü (GNM-B01) şarj eden orijinal yedek parçadır.</p>`,
        '<p>Kaybolan ya da arızalanan şarj cihazının yerine kullanılır; tırpanı değiştirmeden yalnızca adaptör yenilenir. Duvar prizine takılır, aküye yuvarlak DC fişle bağlanır.</p>',
        tablo('Özellikler', ADP_TABLO),
        liste('Uyumluluğu kontrol edin', [
          'Tırpanınızın GUNO MAC Akülü Tırpan olduğunu cihaz etiketinden doğrulayın.',
          'Akü etiketinde 21V, 4.0Ah, Li-ion ve GNM-B01 bilgilerini arayın.',
          'Akünün şarj girişinin yuvarlak DC fişe uygun olduğunu kontrol edin.',
        ], true),
        liste('Güvenli kullanım', [...ADP_UYARI, 'Aküyü sıcak ve güneş alan yerlerde bırakmayın; serin ve kuru bir yerde saklayın.']),
        sss([
          ['Gunomac tırpan adaptörü hangi aküyü şarj eder?', '21V 4.0Ah Li-ion GNM-B01 aküyü; tırpanın kendi aküsünü ve yedek aküyü.'],
          ['Şarj aleti bozulursa ne yapılır?', 'Tırpanı değiştirmeye gerek yoktur; bu orijinal yedek adaptör alınarak kullanıma devam edilir.'],
          ['Şarj süresi ne kadar?', 'Üretici sayfasında belirtilmemiştir; tırpanın kullanım kılavuzuna bakın.'],
        ]),
      ].join(''),
    },
  },
  'gunomac-akulu-tirpan-bataryasi': {
    ad: 'Gunomac Akülü Tırpan Bataryası', sku: 'GNM-TRP-BAT', fiyat: 950, google: '7333',
    kaynak: 'https://gunomac.com.tr/urun/guno-mac-akulu-tirpan-batarya/',
    gorsel: ['gunomac-akulu-tirpan-bataryasi', 'gunomac-akulu-tirpan-bataryasi-2'],
    hg: {
      metab: 'Gunomac Akülü Tırpan Bataryası 21V 4.0Ah Li-ion GNM-B01',
      meta: 'Gunomac akülü tırpan için orijinal 21V 4.0Ah Li-ion yedek akü (GNM-B01). Tek şarjla 45 dakikaya kadar çalışır, kızaklı yapısıyla tırpana takılır.',
      aciklama: [
        `<p><strong>Gunomac Akülü Tırpan Bataryası</strong>, ${T} için üretilmiş orijinal 21V 4.0Ah lityum iyon (Li-ion) yedek aküdür (model GNM-B01) ve tek şarjla 45 dakikaya kadar kesintisiz çalışma sağlar.</p>`,
        '<p>Tırpanla gelen akünün ömrü dolduğunda, akü kaybolduğunda ya da daha uzun çalışmak istediğinizde kullanılır. Geniş bahçelerde ve uzun süren ot biçme işlerinde ikinci bir akü bulundurursanız, biri biterken diğerini şarj ederek işe ara vermeden devam edebilirsiniz.</p>',
        '<p>Li-ion yapısı eski tip akülere göre daha hafiftir ve akü kullanılmadığı dönemlerde şarjını uzun süre korur. Kızaklı yapısı sayesinde tırpana kolayca takılır ve çıkarılır.</p>',
        tablo('Teknik özellikler', BAT_TABLO),
        '<p>Üretici sayfasında akünün ağırlığı ve şarj süresi belirtilmemiştir.</p>',
        liste('Satın almadan önce uyumluluğu nasıl kontrol ederim?', [
          '<strong>Cihazı doğrulayın.</strong> Akü GUNO MAC Akülü Tırpan için üretilmiştir. Tırpanınızın markasını ve modelini cihaz etiketinden kontrol edin.',
          '<strong>Eski akünün etiketine bakın.</strong> Mevcut akünüzde 21V, 4.0Ah, Li-ion ve model GNM-B01 bilgileri yazıyorsa bu akü onun yedeğidir.',
          '<strong>Takma şeklini karşılaştırın.</strong> Bu akü tırpana kızaklı yapıyla takılır. Farklı bağlantılı bir akü yuvasına uymaz.',
          `<strong>Şarj cihazını kontrol edin.</strong> Akü, tırpanın orijinal şarj adaptörüyle şarj edilir. Adaptörünüz yoksa ${ADP} ayrıca bulunur.`,
        ], true),
        liste('Kullanım ve güvenlik uyarıları (akü etiketindeki işaretlere göre)', BAT_UYARI),
        liste('Şarj, saklama ve akü bakımı', [
          'Aküyü tırpanın orijinal şarj adaptörüyle şarj edin; başka cihazların şarj aletlerini kullanmayın.',
          'Çalışmadan sonra ısınmış aküyü bir süre soğumaya bırakın, ardından şarj edin.',
          'Şarjı kuru, serin ve iyi havalanan bir yerde yapın; şarj bitince adaptörü prizden çıkarın.',
          'Aküyü kapalı araç içinde, sobanın ya da ısıtıcının yanında bırakmayın.',
          'Sezon sonunda aküyü serin ve kuru bir yerde saklayın; yeni sezonun ilk işinden önce şarj edin.',
          'Akü kutuplarına metal nesnelerin değmesini önleyin; aküyü anahtar, çivi gibi parçalarla aynı çantada taşımayın.',
          'Kasası çatlamış, şişmiş, ıslanmış ya da düşmüş ve hasar görmüş bir aküyü kullanmayın ve şarj etmeyin.',
        ]),
        sss([
          ['Gunomac akülü tırpan aküsü kaç volt ve kaç amper?', 'Gunomac Akülü Tırpan Bataryası 21V gerilimde ve 4.0Ah kapasitededir; akü tipi lityum iyondur (Li-ion). Model kodu GNM-B01’dir.'],
          ['Gunomac tırpan aküsü tek şarjla ne kadar çalışır?', 'Üretici, tek şarjla 45 dakikaya kadar kesintisiz kullanım bildirir.'],
          ['Yedek akü hangi şarj cihazıyla şarj edilir?', `GUNO MAC Akülü Tırpan’ın orijinal şarj adaptörüyle. Adaptörünüz kaybolduysa ya da arızalandıysa ${ADP} ayrıca satılır.`],
          ['Akünün şarj süresi ne kadar?', 'Şarj süresi üretici sayfasında belirtilmemiştir. Tırpanın kullanım kılavuzuna bakın.'],
          ['Ömrü dolan tırpan aküsü nereye atılır?', 'Evsel çöpe atılmaz. Atık pil toplama noktalarına teslim edilmelidir.'],
        ]),
      ].join(''),
    },
    td: {
      metab: 'Gunomac Tırpan Yedek Aküsü 21V 4Ah, 45 Dakika Çalışma',
      meta: 'Gunomac akülü tırpan için 21V 4.0Ah Li-ion yedek akü, model GNM-B01. Tek şarjla 45 dakikaya kadar çalışır; kızaklı yapısıyla tırpana kolayca takılır.',
      aciklama: [
        `<p>Bu ürün, ${T} için orijinal 21V 4.0Ah Li-ion yedek aküdür (GNM-B01); tek şarjla 45 dakikaya kadar çalışır.</p>`,
        '<p>Bahçede ve tarlada uzun süren ot biçme işlerinde ikinci akü, şarj beklemeden çalışmayı sürdürmeyi sağlar: biri tırpanda çalışırken diğeri şarj edilir. Akünün ömrü dolduğunda ya da kaybolduğunda da yerine kullanılır. Kızaklı yapısıyla tırpana takılıp çıkarılır.</p>',
        tablo('Özellikler', BAT_TABLO),
        liste('Uyumluluk kontrolü', [
          'Tırpanınız GUNO MAC Akülü Tırpan mı? Cihaz etiketinden bakın.',
          'Mevcut akünüzde 21V, 4.0Ah, Li-ion ve GNM-B01 yazıyor mu? Kontrol edin.',
          'Akü yuvası kızaklı mı? Bu akü kızaklı yapıyla takılır.',
        ], true),
        liste('Etiketteki uyarılar', BAT_UYARI),
        liste('Bakım ve saklama', [
          'Aküyü tırpanın orijinal adaptörüyle şarj edin.',
          'İşten sonra ısınan aküyü soğuyunca şarj edin.',
          'Kış aylarında aküyü serin ve kuru bir yerde saklayın; sezon başında şarj edip kullanın.',
          'Hasarlı, şişmiş ya da ıslanmış aküyü kullanmayın.',
        ]),
        sss([
          ['Gunomac tırpan aküsü ayrı satılıyor mu?', 'Evet. GNM-B01 model 21V 4.0Ah Li-ion akü, GUNO MAC Akülü Tırpan için ayrı satılan orijinal yedek parçadır.'],
          ['Tek akü ile ne kadar ot biçilir?', 'Üretici tek şarjla 45 dakikaya kadar çalışma bildirir. Daha uzun işler için ikinci akü kullanılabilir.'],
          ['Akü hangi adaptörle şarj olur?', `Tırpanın orijinal şarj adaptörüyle; adaptör ayrıca da bulunur: ${ADP}.`],
          ['Eski akü çöpe atılabilir mi?', 'Hayır. Ömrü dolan akü atık pil toplama noktalarına teslim edilmelidir.'],
        ]),
      ].join(''),
    },
    te: {
      metab: 'Gunomac 21V 4.0Ah Tırpan Bataryası, Li-ion GNM-B01',
      meta: 'Gunomac akülü tırpan bataryası: 21V 4.0Ah Li-ion GNM-B01 orijinal yedek akü. Tek şarjla 45 dakikaya kadar çalışma, kızaklı takma yapısı, CE işaretli.',
      aciklama: [
        `<p><strong>Gunomac Akülü Tırpan Bataryası</strong>, ${T} ile kullanılan GNM-B01 model, 21V 4.0Ah Li-ion orijinal yedek aküdür; tek şarjla 45 dakikaya kadar çalışır.</p>`,
        '<p>Akünün ömrü dolduğunda ya da akü kaybolduğunda yerine takılır. Uzun işlerde ikinci akü olarak da kullanılır: biri biterken diğeri şarj edilir. Li-ion yapısı eski tip akülere göre hafiftir ve kullanılmadığı dönemde şarjını uzun süre korur. Kızaklı yapısıyla tırpana takılıp çıkarılır.</p>',
        tablo('Teknik bilgiler', BAT_TABLO),
        '<p>Ağırlık ve şarj süresi üretici sayfasında yer almıyor.</p>',
        liste('Doğru akü mü? Siparişten önce kontrol edin', [
          'Cihaz: GUNO MAC Akülü Tırpan.',
          'Mevcut akü etiketi: 21V, 4.0Ah, Li-ion, GNM-B01.',
          'Takma şekli: kızaklı akü yuvası.',
          `Şarj: tırpanın orijinal adaptörüyle; gerekirse ${ADP}.`,
        ], true),
        liste('Güvenlik uyarıları', BAT_UYARI),
        liste('Şarj ve saklama', [
          'Isınan aküyü soğuduktan sonra şarj edin; şarjı kuru ve iyi havalanan bir yerde yapın.',
          'Aküyü kapalı araç içinde ya da ısı kaynağının yanında bırakmayın.',
          'Uzun süre kullanılmayacaksa serin ve kuru bir yerde saklayın; sezon başında şarj edin.',
          'Kutuplara metal nesnelerin değmemesine dikkat edin.',
        ]),
        sss([
          ['Gunomac akülü tırpan aküsü kaç volt?', '21V; kapasitesi 4.0Ah, tipi Li-ion, model kodu GNM-B01.'],
          ['Gunomac tırpan bataryası kaç dakika gider?', 'Üretici tek şarjla 45 dakikaya kadar kesintisiz kullanım bildirir.'],
          ['Tırpan bataryası nasıl takılır?', 'Kızaklı yapısıyla tırpanın akü yuvasına sürülerek takılır ve aynı şekilde çıkarılır.'],
          ['Batarya CE işaretli mi?', 'Evet, üretici sayfasında akünün CE işaretli olduğu belirtilir.'],
        ]),
      ].join(''),
    },
    tk: {
      metab: 'Gunomac Akülü Tırpan Yedek Akü – 21V 4.0Ah Li-ion',
      meta: 'Gunomac akülü tırpan için orijinal GNM-B01 yedek akü: 21V, 4.0Ah, Li-ion. Tek şarjla 45 dakikaya kadar çalışır; tırpana kızaklı yapıyla takılır.',
      aciklama: [
        `<p>Gunomac Akülü Tırpan Bataryası, ${T} için orijinal 21V 4.0Ah Li-ion yedek aküdür (GNM-B01); tek şarjla 45 dakikaya kadar kullanım sağlar.</p>`,
        '<p>Ömrü dolan ya da kaybolan akünün yerine, ya da uzun işlerde ikinci akü olarak kullanılır. Kızaklı yapısıyla tırpana kolayca takılır ve çıkarılır.</p>',
        tablo('Özellikler', BAT_TABLO),
        liste('Uyumluluğu kontrol edin', [
          'Tırpanınızın GUNO MAC Akülü Tırpan olduğunu cihaz etiketinden doğrulayın.',
          'Mevcut akü etiketinde 21V, 4.0Ah, Li-ion ve GNM-B01 bilgilerini arayın.',
          `Aküyü tırpanın orijinal adaptörüyle şarj edin (${ADP}).`,
        ], true),
        liste('Güvenlik ve saklama', [...BAT_UYARI, 'Uzun süre kullanmayacaksanız aküyü serin ve kuru bir yerde saklayın.']),
        sss([
          ['Gunomac tırpan aküsünün özellikleri neler?', '21V gerilim, 4.0Ah kapasite, Li-ion tip; model GNM-B01, CE işaretli.'],
          ['Tek şarjla ne kadar çalışır?', 'Üretici tek şarjla 45 dakikaya kadar çalışma bildirir.'],
          ['Ömrü dolan akü ne yapılmalı?', 'Evsel çöpe atılmamalı, atık pil toplama noktasına teslim edilmelidir.'],
        ]),
      ].join(''),
    },
  },
};

if (process.argv[1] && process.argv[1].endsWith('gunomac-tirpan-yedek-metin.mjs')) {
  const hata = [];
  for (const [s, u] of Object.entries(URUNLER)) for (const m of ['hg', 'td', 'te', 'tk']) {
    const x = u[m];
    if (x.metab.length > 60) hata.push(`${s} ${m} metab ${x.metab.length}`);
    if (x.meta.length < 120 || x.meta.length > 160) hata.push(`${s} ${m} meta ${x.meta.length}`);
    if (/₺|TL\b|indirim|fırsat|kaçırma|en iyi|uygun fiyat|\d+\s*(?:Lt|lt|L)\b/.test(x.metab + ' ' + x.meta)) hata.push(`${s} ${m} meta yasak kelime`);
    if (/₺|\bTL\b|indirim|fırsat/.test(x.aciklama)) hata.push(`${s} ${m} açıklamada fiyat/satış dili`);
    console.log(s, m, x.metab.length, x.meta.length, x.aciklama.length, '|', x.metab);
  }
  const say = new Set(Object.values(URUNLER).flatMap((u) => ['hg', 'td', 'te', 'tk'].map((m) => u[m].aciklama)));
  if (say.size !== 8) hata.push('açıklamalar mağazalar arasında farklı değil');
  if (hata.length) { console.error(hata.join('\n')); process.exit(1); }
  mkdirSync(new URL('../veri/tohumexpress/gunomac-tirpan-yedek/', import.meta.url), { recursive: true });
  writeFileSync(new URL('../veri/tohumexpress/gunomac-tirpan-yedek/metin.json', import.meta.url), JSON.stringify({ tirpanBaglanti: LINK, urunler: URUNLER }, null, 1) + '\n');
  console.log('metin.json yazıldı; tırpan bağlantısı:', LINK);
}
