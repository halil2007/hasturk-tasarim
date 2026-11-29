# TohumExpress "Fideler" kategorisi (HasTürk ikas fide dosyasından, 29 Kasım 2026).
# Ürün adları değiştirilmez. Açıklama, meta başlık ve meta açıklama SEO odaklı olarak yeniden yazıldı;
# kaynak metnin "Hızlı Bilgi" tablosundaki ölçü/mevsim verileri tabloya veri olarak aktarılır.
# Çalıştırma: python3 veri/tohumexpress/fide-secim.py <ikas-urunler_4.csv>
import csv, json, re, sys, os

K = {'Bitkiler>Fideler>Sebze Fideleri': 'Fideler > Sebze Fideleri',
     'Bitkiler>Fideler>Yeşillik ve Aromatik Fideler': 'Fideler > Yeşillik ve Aromatik Fideler',
     'Bitkiler>Fideler>Çilek Fideleri': 'Fideler > Çilek Fideleri',
     'Bitkiler>Fideler>Fide Paketleri': 'Fideler > Fide Paketleri'}

# slug: (odak ifade, giriş paragrafı, [(soru, cevap), ...], meta başlık, meta açıklama)
M = {
'beyaz-lahana-fidesi-6-adet': ('beyaz lahana fidesi',
 'Beyaz lahana fidesi, kışlık bahçenin en bilinen sebzesini fideden başlatmak isteyenler için hazırlandı. Basık ve yuvarlak baş yapan bu standart çeşit; turşu, sarma ve lahana yemeği için iri, sıkı başlar verir. Pakette tüplü ve kök topaklı 6 fide bulunur, bu yüzden dikimden sonra kök şoku az olur.',
 [('Beyaz lahana fidesi ne zaman dikilir?', 'Sonbaharda ve erken ilkbaharda dikilir. Kışı ılık geçen kıyı bölgelerinde kış boyunca da dikim yapılabilir.'), ('Bir lahana başı ne kadar büyür?', 'Bakım ve toprağa göre değişmekle birlikte olgun baş 3–4 kg civarına ulaşabilir.')],
 'Beyaz Lahana Fidesi 6 Adet | Kışlık Lahana Fidesi', 'Basık yuvarlak baş yapan beyaz lahana fidesi, 6 adet tüplü fide. Ne zaman dikilir, aralık, sulama ve hasat bilgisiyle.'),
'pak-choi-fidesi-6-adet': ('pak choi fidesi',
 'Pak choi (bebek Çin lahanası), sulu sapları ve yumuşak yapraklarıyla Asya mutfağının sevilen yaprak sebzesidir. Çin lahanasından daha çabuk hasada gelir; dış yaprakları birer birer toplanabilir ya da bitki bütün olarak kesilebilir. Serin havayı sever, sıcak günlerde sapa kalkabilir.',
 [('Pak choi saksıda yetişir mi?', 'Evet. Derin ve geniş bir saksıda, güneş ya da yarı gölge alan balkonda yetişir.'), ('Pak choi ne zaman dikilir?', 'Sonbaharda ve erken ilkbaharda. Yaz sıcağında çiçeğe (sapa) kalkma eğilimi artar.')],
 'Pak Choi Fidesi 6 Adet | Bebek Çin Lahanası Fidesi', 'Hızlı gelişen pak choi fidesi, 6 adet. Sote ve salata için; saksıda ve bahçede yetişir. Dikim zamanı ve bakım bilgisi.'),
'cin-lahanasi-fidesi-6-adet': ('çin lahanası fidesi',
 'Çin lahanası (Çin marulu), ince ve kıvrımlı yaprakları çiğ de pişmiş de yenebilen serin mevsim sebzesidir. Salatada marul gibi, yemekte lahana gibi kullanılır. Kök topaklı 6 fide, sonbahar ya da ilkbahar bahçesini hızla doldurmak için uygundur.',
 [('Çin lahanası fidesi ne zaman dikilir?', 'Sonbahar ve erken ilkbahar en uygun zamandır; sıcakta sapa kalkar.'), ('Çin lahanası güneş ister mi?', 'Tam güneşte ya da yarı gölgede yetişir.')],
 'Çin Lahanası Fidesi 6 Adet | Çin Marulu Fidesi', 'Çin lahanası (Çin marulu) fidesi, 6 adet kök topaklı fide. Salata ve yemek için serin mevsim sebzesi; dikim ve bakım rehberi.'),
'bruksel-lahanasi-fidesi-6-adet': ('brüksel lahanası fidesi',
 'Brüksel lahanası, gövde boyunca aşağıdan yukarıya doğru dizilen ceviz büyüklüğünde minik başlar verir. Sonbaharın serin günlerinde lezzeti belirgin şekilde tatlanır. Bahçede uzun süre hasat veren, kışlık sebze bahçesinin dikkat çeken bitkisidir.',
 [('Brüksel lahanası ne zaman dikilir?', 'Yaz sonu ve sonbaharda dikilir; başlar serin havada olgunlaşır.'), ('Brüksel lahanası nasıl hasat edilir?', 'Başlar gövdenin altından başlayarak büyür; alttakiler sıkılaştıkça tek tek toplanır.')],
 'Brüksel Lahanası Fidesi 6 Adet | Kışlık Sebze Fidesi', 'Gövde boyunca minik başlar veren brüksel lahanası fidesi, 6 adet. Yaz sonu dikimi, bakım ve hasat bilgisi.'),
'kara-lahana-fidesi-6-adet': ('kara lahana fidesi',
 'Kara lahana, Karadeniz mutfağının vazgeçilmezi olan, göbek yapmayan yaprak lahanasıdır. Yapraklar alttan başlayarak tek tek toplanır ve bitki aylarca ürün vermeye devam eder. Soğuğa dayanıklıdır; çorba, sarma ve kavurma için bahçede birkaç bitki bile yeter.',
 [('Kara lahana kaç günde olgunlaşır?', 'Ortalama 60–120 gün içinde yaprak hasadına gelir.'), ('Kara lahana her bölgede yetişir mi?', 'Evet, soğuğa dayanıklıdır ve tüm bölgelerde yetiştirilebilir.')],
 'Kara Lahana Fidesi 6 Adet | Göbek Yapmayan Yaprak Lahanası', 'Karadeniz usulü çorba ve sarma için kara lahana fidesi, 6 adet. Soğuğa dayanıklı; dikim, sulama ve yaprak hasadı bilgisi.'),
'kirmizi-lahana-fidesi-6-adet': ('kırmızı lahana fidesi',
 'Kırmızı (mor) lahana, renkli salataların ve turşuların temel sebzesidir. Verimli ve nemli toprakta sıkı, koyu mor başlar yapar. Olgun başlar hafif donlara dayandığı için sonbahar bahçesinde uzun süre tarlada bekletilebilir.',
 [('Mor lahana fidesi ne zaman dikilir?', 'Sonbahar ve erken ilkbaharda; ılıman kıyı bölgelerinde kışın da dikilebilir.'), ('Ne zaman hasat edilir?', 'Baş sıkılaşıp kullanılabilir büyüklüğe geldiğinde kesilir.')],
 'Kırmızı Lahana Fidesi 6 Adet | Mor Lahana Fidesi', 'Salata ve turşuluk kırmızı (mor) lahana fidesi, 6 adet tüplü fide. Dikim aralığı, sulama ve hasat zamanı bilgisiyle.'),
'mor-kivircik-lahana-kale-fidesi-6-adet': ('mor kale fidesi',
 'Mor kıvırcık lahana (kale), bordo ve menekşe tonlarındaki kıvırcık yapraklarıyla hem sebze bahçesini hem de süs tarhını renklendirir. Soğuğa oldukça dayanıklıdır; hafif don gördükçe yaprakları tatlanır. Smoothie, salata ve kale cipsi için toplanır.',
 [('Kale kışın yetişir mi?', 'Evet, soğuğa dayanıklıdır ve kış boyunca yaprak verir; hafif don lezzetini artırır.'), ('Kale nasıl hasat edilir?', 'Dış yapraklar tek tek toplanır, bitkinin ortası büyümeye devam eder.')],
 'Mor Kıvırcık Lahana (Kale) Fidesi 6 Adet | Kale Fidesi', 'Soğuğa dayanıklı mor kale fidesi, 6 adet. Salata ve kale cipsi için kıvırcık yapraklar; dikim ve bakım rehberi.'),
'palmiye-kale-fidesi-dinozor-lahanasi-6-adet': ('dinozor lahanası fidesi',
 'Palmiye kale (dinozor lahanası, Lacinato), koyu mavi-yeşil ve kabarcıklı uzun yapraklarıyla tanınır. Alt yapraklar toplandıkça gövde uzar ve bitki küçük bir palmiyeye benzer. Soğuğa dayanıklıdır; kış boyunca yemeklik ve salatalık yaprak verir.',
 [('Dinozor lahanası ile kale aynı mı?', 'Evet, bir kale (yaprak lahanası) çeşididir; yaprakları daha uzun ve kabarcıklıdır.'), ('Kışın yetişir mi?', 'Soğuğa dayanıklıdır; sonbaharda dikilip kış boyunca hasat edilebilir.')],
 'Palmiye Kale Fidesi 6 Adet | Dinozor Lahanası Fidesi', 'Palmiye kale (dinozor lahanası) fidesi, 6 adet. Uzun, kabarcıklı yapraklar; soğuğa dayanıklı. Dikim ve hasat bilgisi.'),
'jersey-lahana-fidesi-6-adet': ('jersey lahana fidesi',
 'Jersey lahana, konik (sivri) baş yapan erkenci bir çeşittir. Başları en fazla 1,5–2 kg olur ve gevrek yapısıyla salata ile sarmada çok sevilir. Küçük bahçe ve bahçe yatakları için ideal boyuttadır.',
 [('Konik lahana normal lahanadan farklı mı?', 'Başı sivri ve daha küçüktür, yaprakları daha ince ve gevrektir; daha erken hasada gelir.'), ('Ne zaman dikilir?', 'Sonbaharda ve erken ilkbaharda.')],
 'Jersey Lahana Fidesi 6 Adet | Erkenci Konik Lahana', 'Erkenci jersey (konik) lahana fidesi, 6 adet. Küçük bahçe için 1,5–2 kg gevrek başlar. Dikim aralığı ve bakım bilgisi.'),
'alabas-kohlrabi-fidesi-6-adet': ('alabaş fidesi',
 'Alabaş (kohlrabi, yer lahanası, gulumbra), toprağın hemen üstünde top gibi şişen gövdesi için yetiştirilir. Çiğken turp ile lahana arası, gevrek ve hafif tatlı bir tadı vardır. Dikimden 2–3 ay sonra hasat edilir; bahçede ve geniş saksıda yetişir.',
 [('Alabaş nasıl yenir?', 'Kabuğu soyulup çiğ olarak salatada, haşlanarak ya da yemeklerde kullanılır.'), ('Alabaş saksıda yetişir mi?', 'Evet, geniş ve derin bir saksıda tam güneşte yetişir.')],
 'Alabaş (Kohlrabi) Fidesi 6 Adet | Yer Lahanası Fidesi', 'Alabaş (kohlrabi) fidesi, 6 adet. 2–3 ayda hasat; bahçe ve saksı için. Ne zaman dikilir, nasıl bakılır, ne zaman toplanır.'),
'karnabahar-fidesi-6-adet': ('karnabahar fidesi',
 'Bu karnabahar fidesi, süt beyazı ve sıkı baş yapan 90–95 günlük bir çeşittir. Geniş yaprakları başı örterek güneşten korur, böylece baş beyaz kalır. Hem taze tüketim hem kızartma ve turşu için uygundur.',
 [('Karnabahar fidesi ne zaman dikilir?', 'Sonbaharda ve erken ilkbaharda; baş serin havada oluşur.'), ('Karnabahar kaç günde hasat edilir?', 'Bu çeşit yaklaşık 90–95 günde baş yapar.')],
 'Karnabahar Fidesi 6 Adet | Süt Beyazı Sıkı Baş', 'Süt beyazı, sıkı baş yapan karnabahar fidesi, 6 adet. 90–95 günde hasat. Dikim aralığı, sulama ve bakım bilgisi.'),
'brokoli-fidesi-6-adet': ('brokoli fidesi',
 'Brokoli, ana baş kesildikten sonra da küçük yan sürgünler vermeyi sürdüren cömert bir serin mevsim sebzesidir. Bir miktar soğuğa dayanır; ilk hafif sonbahar donlarından sonra büyümeye devam eder. Pakette 6 yeşil başlı brokoli fidesi bulunur.',
 [('Brokoli bir kez mi hasat edilir?', 'Hayır. Ana baştan sonra yan sürgünler küçük başlar verir; birkaç hafta daha toplanabilir.'), ('Brokoli fidesi ne zaman dikilir?', 'Sonbaharda ve erken ilkbaharda.')],
 'Brokoli Fidesi 6 Adet | Yeşil Baş Brokoli Fidesi', 'Yeşil başlı brokoli fidesi, 6 adet. Ana baştan sonra yan sürgün verir. Ne zaman dikilir, aralık ve hasat bilgisi.'),
'erkenci-bordo-brokoli-fidesi-6-adet': ('mor brokoli fidesi',
 'Erkenci bordo brokoli, klasik yeşil brokoliden daha erken hasada gelen, bordo-mor renkli bir çeşittir. Pişirildiğinde rengi yeşile döner, tadı yumuşaktır. Ana baş kesildikten sonra yan sürgün vermeyi sürdürür.',
 [('Mor brokoli pişince rengi değişir mi?', 'Evet, pişirildiğinde yeşile döner.'), ('Ne zaman dikilir?', 'Sonbaharda ve erken ilkbaharda; serin havada iyi gelişir.')],
 'Erkenci Bordo Brokoli Fidesi 6 Adet | Mor Brokoli', 'Erkenci bordo (mor) brokoli fidesi, 6 adet. Serin havada hızlı gelişir, yan sürgün verir. Dikim ve bakım rehberi.'),
'romanesco-piramit-karnabahar-fidesi-6-adet': ('romanesco fidesi',
 'Romanesco, açık yeşil ve sarmal piramitlerden oluşan başıyla bahçenin en ilginç sebzesidir. Karnabahar ve brokoli ile aynı türdendir; aroması daha belirgin ve cevizsidir. 75–100 günde olgunlaşır.',
 [('Romanesco karnabahar mı brokoli mi?', 'İkisiyle de aynı türdendir; görünüşü ve tadı ikisinin arasındadır.'), ('Kaç günde olgunlaşır?', 'Yaklaşık 75–100 gün.')],
 'Romanesco Piramit Karnabahar Fidesi 6 Adet', 'Sarmal piramit başlı romanesco karnabahar fidesi, 6 adet. 75–100 günde hasat. Ne zaman dikilir, nasıl bakılır.'),
'tatsoi-fidesi-6-adet': ('tatsoi fidesi',
 'Tatsoi (yaprak hardalı), koyu yeşil, parlak ve kaşık biçimli yaprakları rozet gibi dizilen bir Asya yeşilliğidir. Pak choi ile akrabadır; tadı hafif hardalımsıdır. Bebek yaprak olarak salataya, büyüyünce sotelere girer.',
 [('Tatsoi nasıl tüketilir?', 'Genç yaprakları çiğ salatada, olgun yaprakları sote ve çorbada kullanılır.'), ('Ne zaman dikilir?', 'Sonbahar ve erken ilkbahar; sıcakta sapa kalkar.')],
 'Tatsoi Fidesi 6 Adet | Yaprak Hardalı Fidesi', 'Tatsoi (yaprak hardalı) fidesi, 6 adet. Salata ve sote için parlak yeşil yapraklar. Dikim zamanı ve bakım bilgisi.'),
'genis-yaprak-pazi-fidesi-6-adet': ('pazı fidesi',
 'Geniş yapraklı pazı, aynı bitkiden defalarca hasat alınan pratik bir yaprak sebzesidir. Dış yaprakları kullanılabilir boya geldikçe toplanır, ortadan yenileri çıkar. Pazı kavurma, sarma ve börek için bahçede birkaç bitki yeterlidir.',
 [('Pazı bir kez mi toplanır?', 'Hayır. Dış yapraklar toplandıkça bitki yeni yaprak verir; uzun süre hasat edilir.'), ('Pazı gölgede yetişir mi?', 'Tam güneşte ya da yarı gölgede yetişir.')],
 'Geniş Yaprak Pazı Fidesi 6 Adet | Pazı Fidesi', 'Geniş yapraklı pazı fidesi, 6 adet. Aynı bitkiden tekrar tekrar yaprak hasadı. İlkbahar ve sonbahar dikimi, bakım bilgisi.'),
'kirmizi-yaprakli-hardal-otu-fidesi-6-adet': ('hardal otu fidesi',
 'Kırmızı yapraklı hardal otu, salatalara hem renk hem de hafif acımsı bir tat katan bol verimli bir yeşilliktir. Yapraklar büyüdükçe aroması güçlenir. Taze ya da pişmiş tüketilir; fazlası dondurularak saklanabilir.',
 [('Hardal otu yaprağı acı mı?', 'Genç yapraklar hafiftir; yaprak büyüdükçe hardal aroması artar.'), ('Ne zaman dikilir?', 'Sonbahar ve erken ilkbaharda; sıcakta sapa kalkar.')],
 'Kırmızı Yapraklı Hardal Otu Fidesi 6 Adet', 'Kırmızı yapraklı hardal otu fidesi, 6 adet. Salataya renk ve hafif acılık katar. Dikim, bakım ve hasat bilgisi.'),
'kuzu-kulagi-eksi-ot-fidesi-12-adet': ('kuzu kulağı fidesi',
 'Kuzu kulağı (ekşi ot, turşu otu), mayhoş ve limonumsu tadıyla salatalara ferahlık katan bir yeşilliktir. İlkbahardan dona kadar yaprak verir. Pakette 12 fide bulunur; küçük bir köşede ya da saksıda yetiştirilebilir.',
 [('Kuzu kulağı neden ekşi?', 'Yapraklarındaki doğal asit ekşimsi tadı verir.'), ('Ne zaman hasat edilir?', 'İlkbahardan dona kadar yapraklar ihtiyaç oldukça toplanır.')],
 'Kuzu Kulağı (Ekşi Ot) Fidesi 12 Adet', 'Mayhoş tatlı kuzu kulağı (ekşi ot) fidesi, 12 adet. Salata için ilkbahardan dona kadar yaprak. Dikim ve bakım bilgisi.'),
'sugarloaf-hindiba-fidesi-6-adet': ('hindiba fidesi',
 'Sugarloaf (şeker somunu) hindiba, uzun ve sıkı başıyla marula benzeyen bir hindibadır. Hafif acılığı sonbahar ve kış soğuklarıyla azalır, yerini gevrek ve lezzetli bir tada bırakır. Kış salataları için iyi bir seçenektir.',
 [('Hindiba acı mı?', 'Hafif acılığı vardır; serin havada belirgin şekilde azalır.'), ('Ne zaman dikilir?', 'Sonbahar ve erken ilkbaharda.')],
 'Sugarloaf Hindiba Fidesi 6 Adet | Şeker Somunu', 'Sugarloaf (şeker somunu) hindiba fidesi, 6 adet. Kış salataları için gevrek baş. Dikim aralığı ve bakım rehberi.'),
'dev-kivircik-marul-fidesi-12-adet': ('kıvırcık marul fidesi',
 'Dev kıvırcık marul, iri baş yapan ve yaprakları sık dizilen erkenci bir çeşittir. Sapa kalkmaya karşı toleransı sayesinde hasadı daha uzun sürer. Sonbahar ve ilkbaharda serada da açık alanda da yetişir; pakette 12 fide vardır.',
 [('Kıvırcık marul ne zaman dikilir?', 'Sonbahar ve ilkbaharda; sıcak ve uzun yaz günlerinde sapa kalkabilir.'), ('Marul gölge ister mi?', 'Tam güneşi sever; sıcak bölgelerde öğleden sonra hafif gölge iyi gelir.')],
 'Dev Kıvırcık Marul Fidesi 12 Adet | Erkenci İri Baş', 'İri baş yapan erkenci kıvırcık marul fidesi, 12 adet. Sera ve bahçe için; dikim zamanı, aralık ve sulama bilgisi.'),
'yedikule-marul-fidesi-12-adet': ('yedikule marul fidesi',
 'Yedikule marulu, İstanbul bostanlarından gelen, uzun ve dik yapraklı geleneksel göbek marulumuzdur. Gevrek, sulu yaprakları ve yaklaşık 900 g gelen başıyla salatanın klasiğidir. Soğuğa dayanıklıdır; sonbahar dikimine çok uygundur.',
 [('Yedikule marulu ne zaman dikilir?', 'Sonbahar ve ilkbaharda dikilir; soğuğa dayanıklıdır.'), ('Bir baş ne kadar gelir?', 'Olgun baş ortalama 900 g civarındadır.')],
 'Yedikule Marul Fidesi 12 Adet | Göbek Marul Fidesi', 'Geleneksel Yedikule marul fidesi, 12 adet. Gevrek, dik yapraklı göbek marul; soğuğa dayanıklı. Dikim ve bakım bilgisi.'),
'rhodos-kivircik-hindiba-endive-fidesi-6-adet': ('endive fidesi',
 'Rhodos kıvırcık hindiba (endive), ince ve kıvır kıvır yapraklarıyla salatalara hafif acımsı, gevrek bir doku katar. Bebek yaprak olarak erken ya da tam baş olarak geç hasat edilebilir. Serin havada acılığı azalır.',
 [('Endive ile hindiba aynı mı?', 'Endive, hindibanın kıvırcık yapraklı bir türüdür (Cichorium endivia).'), ('Ne zaman dikilir?', 'Sonbahar ve erken ilkbaharda.')],
 'Rhodos Kıvırcık Hindiba (Endive) Fidesi 6 Adet', 'Kıvırcık hindiba (endive) fidesi, 6 adet. Salata için gevrek, hafif acı yapraklar. Dikim zamanı ve bakım rehberi.'),
'kok-rezene-fidesi-6-adet': ('rezene fidesi',
 'Kök rezene, toprağın üstünde beyaz, katmanlı ve şişkin bir soğan oluşturan aromatik bir kış sebzesidir. Kereviz gibi çıtır, anasonu andıran hafif tatlı bir aroması vardır. Çiğ salatada, fırında ve zeytinyağlılarda kullanılır.',
 [('Rezenenin hangi kısmı yenir?', 'Toprak üstündeki şişkin soğan kısmı; ince yaprakları da baharat gibi kullanılır.'), ('Ne zaman dikilir?', 'Serin mevsimde, sonbahar ve erken ilkbaharda.')],
 'Kök Rezene Fidesi 6 Adet | Rezene Fidesi', 'Kök rezene fidesi, 6 adet. Anason aromalı, çıtır beyaz soğan yapar. Ne zaman dikilir, aralık ve bakım bilgisi.'),
'ananas-adacayi-fidesi-6-adet': ('ananas adaçayı fidesi',
 'Ananas adaçayı, yaprakları ezildiğinde ananası andıran meyvemsi bir koku yayan, kırmızı çiçekli bir adaçayıdır. Hem aromatik bitki hem süs bitkisi olarak bahçeye ve balkona renk katar; çiçekleri arıları ve kelebekleri çeker. Dona hassastır.',
 [('Ananas adaçayı kışın dışarıda kalır mı?', 'Dona hassastır; soğuk bölgelerde kışın korunaklı yere alınmalıdır.'), ('Ne zaman dikilir?', 'İlkbaharda, don tehlikesi geçtikten sonra.')],
 'Ananas Adaçayı Fidesi 6 Adet | Kırmızı Çiçekli', 'Ananas kokulu, kırmızı çiçekli adaçayı fidesi, 6 adet. Balkon ve bahçe için aromatik bitki. Dikim ve bakım bilgisi.'),
'dereotu-fidesi-12-adet': ('dereotu fidesi',
 'Dereotu fidesi, tohumdan çimlendirme zahmetine girmeden mutfak yeşilliğine hızlı başlamanın en kolay yoludur. Yapraklar çiçek salkımları açılana kadar toplanır; olgunlaşan tohumları da baharat olarak kullanılır. Soğuğa dayanıklıdır.',
 [('Dereotu saksıda yetişir mi?', 'Evet, günde 6–8 saat güneş alan bir balkonda saksıda yetişir.'), ('Ne zaman dikilir?', 'İlkbaharda ve sonbaharda.')],
 'Dereotu Fidesi 12 Adet | Mutfak Yeşilliği Fidesi', 'Dereotu fidesi, 12 adet. Balkon ve bahçe için hızlı başlangıç; soğuğa dayanıklı. Dikim, sulama ve hasat bilgisi.'),
'kivircik-maydanoz-fidesi-12-adet': ('kıvırcık maydanoz fidesi',
 'Kıvırcık (frenk) maydanoz, süsleme ve tabbouleh için sevilen, sık kıvırcık yapraklı bir maydanozdur. Kesildikçe yeniden sürer ve soğuğa dayanıklıdır. İki yıllık bir bitkidir ama çoğunlukla tek yıllık yetiştirilir.',
 [('Maydanoz kesilince tekrar çıkar mı?', 'Evet, dıştaki saplar kesildikçe ortadan yenileri çıkar.'), ('Maydanoz ne zaman dikilir?', 'İlkbaharda ve sonbaharda.')],
 'Kıvırcık Maydanoz Fidesi (Frenk) 12 Adet', 'Kıvırcık (frenk) maydanoz fidesi, 12 adet. Kesildikçe yeniden sürer, soğuğa dayanıklı. Saksı ve bahçe için bakım bilgisi.'),
'cikolata-kokulu-nane-fidesi-6-adet': ('çikolata nanesi fidesi',
 'Çikolata kokulu nane, yapraklarında hafif bir çikolata ve nane karışımı koku taşır. Tatlılarda, sıcak çikolatada ve çayda kullanılır. Çok yıllık ve soğuğa dayanıklıdır; yayılıcı olduğu için saksıda yetiştirmek kolaylık sağlar.',
 [('Nane saksıda mı yetiştirilmeli?', 'Kökleriyle hızla yayıldığı için saksıda yetiştirmek kontrolü kolaylaştırır.'), ('Nane kışın kurur mu?', 'Toprak üstü kışın geriler ama çok yıllıktır; ilkbaharda yeniden sürer.')],
 'Çikolata Kokulu Nane Fidesi 6 Adet', 'Çikolata kokulu nane fidesi, 6 adet. Tatlı ve çay için aromatik, çok yıllık nane. Saksıda yetiştirme ve bakım bilgisi.'),
'genis-yaprak-maydanoz-fidesi-12-adet': ('maydanoz fidesi',
 'Geniş yapraklı (düz yapraklı) maydanoz, koyu yeşil ve aromatik yapraklarıyla mutfakta en çok kullanılan maydanozdur. Fide dikiminden yaklaşık 20–35 gün sonra ilk kesime gelir. Pakette 12 fide vardır.',
 [('Maydanoz fidesi kaç günde hasat edilir?', 'Dikimden ortalama 20–35 gün sonra ilk yapraklar kesilebilir.'), ('Maydanoz güneş ister mi?', 'Güneşli yeri sever; sıcak bölgelerde öğleden sonra gölge iyi gelir.')],
 'Geniş Yaprak Maydanoz Fidesi 12 Adet | Düz Maydanoz', 'Düz (geniş) yapraklı maydanoz fidesi, 12 adet. Dikimden 20–35 günde ilk kesim. Saksı ve bahçe için bakım rehberi.'),
'gul-damlasi-itir-fidesi-6-adet': ('ıtır fidesi',
 'Gül damlası ıtır (kokulu sardunya), yaprakları gül, amber ve limonu andıran bir koku yayan, ilkbaharda soluk pembe çiçek açan bir bitkidir. Asıl olarak kokulu yaprakları için yetiştirilir. Saksıda, güneşli balkonda kolay yetişir; dona hassastır.',
 [('Itır kışın dışarıda kalır mı?', 'Dona hassastır; soğuk bölgelerde kışın içeri alınmalıdır.'), ('Itır ne kadar güneş ister?', 'Günde 6 saat ve üzeri doğrudan güneş ister.')],
 'Gül Damlası Itır Fidesi 6 Adet | Kokulu Sardunya', 'Gül kokulu ıtır (kokulu sardunya) fidesi, 6 adet. Güneşli balkon ve saksı için. Dikim zamanı ve bakım bilgisi.'),
'bergamot-kokulu-nane-fidesi-6-adet': ('bergamot nanesi fidesi',
 'Bergamot kokulu nane, yapraklarında Earl Grey çayını hatırlatan bergamot kokusu taşıyan bir nanedir. Çay, limonata ve tatlılarda kullanılır. Çok yıllık ve soğuğa çok dayanıklıdır; sık kesildikçe gürleşir.',
 [('Bergamot nanesi nerede kullanılır?', 'Çayda, limonatada, şerbette ve tatlılarda.'), ('Ne zaman dikilir?', 'İlkbaharda, havalar ılımaya başlayınca.')],
 'Bergamot Kokulu Nane Fidesi 6 Adet', 'Bergamot kokulu nane fidesi, 6 adet. Çay ve içecekler için çok yıllık, soğuğa dayanıklı nane. Dikim ve bakım rehberi.'),
'greyfurt-kokulu-nane-fidesi-6-adet': ('greyfurt nanesi fidesi',
 'Greyfurt kokulu nane, yapraklarına adını veren ferah narenciye kokusuyla içeceklere ve salatalara canlılık katar. Çok yıllıktır, soğuğa çok dayanıklıdır ve kesildikçe yeni sürgün verir.',
 [('Greyfurt nanesi saksıda yetişir mi?', 'Evet, yayılıcı olduğu için saksıda yetiştirmek kolaylık sağlar.'), ('Ne zaman dikilir?', 'İlkbaharda, havalar ılımaya başlayınca.')],
 'Greyfurt Kokulu Nane Fidesi 6 Adet', 'Greyfurt kokulu nane fidesi, 6 adet. İçecek ve salata için ferah narenciye kokusu; çok yıllık. Dikim ve bakım bilgisi.'),
'kokulu-nane-fidesi-karisik-set-6-adet': ('kokulu nane seti',
 'Kokulu nane karışık seti, üç farklı aromayı bir arada denemek isteyenler için hazırlandı: bergamot, elma ve greyfurt kokulu naneden ikişer fide. Stok durumuna göre çeşitlerde değişiklik olabilir. Hepsi çok yıllık ve soğuğa dayanıklıdır.',
 [('Sette hangi naneler var?', 'Bergamot, elma ve greyfurt kokulu naneden ikişer adet (toplam 6 fide).'), ('Aynı saksıya dikilebilir mi?', 'Her çeşidi ayrı saksıya dikmek aromaların karışmasını ve birbirini bastırmasını önler.')],
 'Kokulu Nane Fidesi Karışık Set 3 Çeşit 6 Adet', 'Bergamot, elma ve greyfurt kokulu nane fidesi seti, 6 adet. Çay ve içecekler için üç aroma bir arada. Bakım bilgisi.'),
'portakal-kokulu-nane-fidesi-6-adet': ('portakal nanesi fidesi',
 'Portakal kokulu nane, yapraklarında taze portakal kabuğunu andıran tatlı bir koku taşır. Buzlu çay, kokteyl ve meyve salatalarına yakışır. Çok yıllık, soğuğa dayanıklıdır; sık kesim onu gürleştirir.',
 [('Portakal nanesi nasıl kullanılır?', 'Taze yaprakları çay, limonata ve meyve salatalarında kullanılır.'), ('Kışın ne olur?', 'Toprak üstü geriler; çok yıllık olduğu için ilkbaharda yeniden sürer.')],
 'Portakal Kokulu Nane Fidesi 6 Adet', 'Portakal kokulu nane fidesi, 6 adet. İçecek ve tatlılar için çok yıllık aromatik nane. Saksıda yetiştirme ve bakım.'),
'altin-pancar-fidesi-6-adet': ('sarı pancar fidesi',
 'Altın (sarı) pancar, klasik kırmızı pancara göre daha hafif ve tatlı bir tada sahiptir ve ellerde leke bırakmaz. Fırınlandığında yumuşar; salata, çorba ve garnitürlerde kullanılır. Hafif donlara dayanır.',
 [('Sarı pancar kırmızı pancardan farklı mı?', 'Tadı daha hafif ve tatlıdır, kesildiğinde etrafı boyamaz.'), ('Az güneşte yetişir mi?', 'Günde 4–6 saat doğrudan ışık yeterlidir.')],
 'Altın Pancar Fidesi 6 Adet | Sarı Pancar Fidesi', 'Tatlı ve leke bırakmayan altın (sarı) pancar fidesi, 6 adet. İlkbahar ve sonbahar dikimi; bakım ve hasat bilgisi.'),
'mor-taze-soğan-fidesi-6-adet': None,
'mor-taze-sogan-fidesi-6-adet': ('mor taze soğan fidesi',
 'Mor taze soğan, salatalara hem renk hem keskin bir tat katar. Pakette 6 demet bulunur ve her demette 5–10 fide vardır; dikmeden önce fideler birbirinden ayrılır. Tam güneşte daha iyi gelişir.',
 [('Bir pakette kaç fide var?', '6 demet; her demette 5–10 fide bulunur.'), ('Taze soğan fidesi nasıl dikilir?', 'Fideler ayrılıp yaklaşık 5 cm derin karıklara, aralarında 2,5 cm kalacak şekilde dikilir.')],
 'Mor Taze Soğan Fidesi 6 Adet (Demet) | Soğan Fidesi', 'Mor taze soğan fidesi, 6 demet (her demette 5–10 fide). İlkbahar ve sonbahar dikimi; nasıl dikilir, bakım bilgisi.'),
'nantes-havuc-fidesi-6-adet': ('havuç fidesi',
 'Nantes havuç, orta-uzun, silindirik ve küt uçlu, tatlı ve gevrek kökler veren erkenci bir çeşittir. Pakette 6 demet bulunur ve her demette 5–10 fide vardır. Hafif, kumlu-tınlı toprakta en düzgün kökleri verir.',
 [('Havuç fideyle yetişir mi?', 'Evet; kök topaklı fideler dikkatle ayrılıp dikildiğinde düzgün kök yapar.'), ('Havuç için hangi toprak uygun?', 'Hafif, kumlu-tınlı ve taşsız toprak; pH 6,0–7,0.')],
 'Nantes Havuç Fidesi 6 Adet (Demet) | Erkenci Havuç', 'Tatlı ve gevrek Nantes havuç fidesi, 6 demet (her demette 5–10 fide). Dikim, toprak ve bakım bilgisi.'),
'yesil-taze-sogan-fidesi-6-adet': ('taze soğan fidesi',
 'Yeşil taze soğan, salatanın ve kahvaltının vazgeçilmez yeşilliğidir. Pakette 6 demet vardır ve her demette 5–10 fide bulunur; dikmeden önce ayrılması gerekir. Bahçede de geniş saksıda da yetişir.',
 [('Taze soğan saksıda yetişir mi?', 'Evet, derin ve geniş bir saksıda tam güneşte yetişir.'), ('Ne zaman dikilir?', 'İlkbaharda ve sonbaharda.')],
 'Yeşil Taze Soğan Fidesi 6 Adet (Demet)', 'Yeşil taze soğan fidesi, 6 demet (her demette 5–10 fide). Bahçe ve saksı için; dikim derinliği, aralık ve bakım.'),
'kuskonmaz-fidesi-6-adet': ('kuşkonmaz fidesi',
 'Kuşkonmaz çok yıllık bir sebzedir: iyi kurulmuş bir kuşkonmaz yatağı 15 yıl ya da daha uzun süre ürün verebilir. İlkbaharda topraktan çıkan genç sürgünler hasat edilir. Fideyle başlamak, tohumdan yetiştirmeye göre hasada ulaşmayı kısaltır.',
 [('Kuşkonmaz ne kadar ürün verir?', 'İyi kurulmuş bir yatak 15 yıl ya da daha uzun süre hasat verebilir.'), ('Ne zaman dikilir?', 'İlkbaharda, don tehlikesi geçtikten sonra.')],
 'Kuşkonmaz Fidesi 6 Adet | Çok Yıllık Sebze Fidesi', 'Çok yıllık kuşkonmaz fidesi, 6 adet. Yıllarca ürün veren yatak için; dikim zamanı, toprak ve bakım bilgisi.'),
'albion-cilek-fidesi-6-adet': ('albion çilek fidesi',
 'Albion, gün uzunluğundan bağımsız çiçek açan (gün nötr) yediveren bir çilek çeşididir. Bu sayede uygun koşullarda dikimden sonbahar donlarına kadar tekrar tekrar meyve verir. Fideler tüplü ve kök topaklıdır; açık köklü fidelere göre daha kolay tutunur.',
 [('Yediveren çilek ne demek?', 'Sezon boyunca tekrar tekrar çiçek açıp meyve veren çeşit demektir.'), ('Albion çilek saksıda yetişir mi?', 'Evet; saksı, kule ve balkon yetiştiriciliğine uygundur.')],
 'Albion Çilek Fidesi 6 Adet | Yediveren Tüplü Fide', 'Yediveren Albion çilek fidesi, 6 adet tüplü fide. Sezon boyu meyve verir; saksı ve bahçe için dikim ve bakım bilgisi.'),
'albion-cilek-fidesi-ciceli-12-adet': ('çiçekli çilek fidesi',
 'Bu pakette Albion yediveren çileğin çiçekli, meyve vermeye hazır 12 fidesi bulunur. Çiçekli fide dikildiğinde ilk meyveler çok daha kısa sürede gelir. Balkonda, saksıda ve bahçe yatağında yetiştirilebilir.',
 [('Çiçekli fide ne avantaj sağlar?', 'Bitki çiçek aşamasında olduğu için ilk meyveler daha kısa sürede olgunlaşır.'), ('12 fide için ne kadar alan gerekir?', 'Bitkiler arası 30–35 cm bırakılır; bir bahçe yatağı ya da birkaç uzun saksı yeterlidir.')],
 'Albion Çilek Fidesi Çiçekli 12 Adet | Meyveye Hazır', 'Çiçekli, meyve vermeye hazır Albion yediveren çilek fidesi, 12 adet. Balkon ve bahçe için dikim ve bakım rehberi.'),
'albion-cilek-fidesi-ciceli-30-adet': ('toptan çilek fidesi',
 'Geniş bir çilek yatağı, sera ya da bahçe dikimi için 30 adet çiçekli Albion çilek fidesi. Fideler tüplü ve kök topaklıdır, meyve vermeye hazır gelir. Yediveren olduğu için sezon boyunca hasat sağlar.',
 [('30 fide ne kadar alana yeter?', 'Bitkiler arası 30–35 cm bırakıldığında yaklaşık birkaç metrekarelik bir yatağa yeter.'), ('Seraya uygun mu?', 'Evet, sera ve tünel yetiştiriciliğine de uygundur.')],
 'Albion Çilek Fidesi Çiçekli 30 Adet | Bahçe ve Sera', 'Bahçe ve sera için 30 adet çiçekli Albion yediveren çilek fidesi. Tüplü, kök topaklı; dikim aralığı ve bakım bilgisi.'),
'kis-sebze-bahcesi-fide-paketi-24-fide': ('kışlık sebze fidesi',
 'Kış sebze bahçesini tek siparişte kurmak isteyenler için dört serin mevsim sebzesi bir arada: beyaz lahana, karnabahar, brokoli ve alabaştan altışar fide, toplam 24 kök topaklı fide. Sonbahar dikimiyle kış boyunca hasat almanın en pratik yolu.',
 [('Pakette neler var?', '6 beyaz lahana, 6 karnabahar, 6 brokoli ve 6 alabaş fidesi.'), ('Ne zaman dikilir?', 'Sonbaharda ya da erken ilkbaharda; bu sebzeler serin havada baş yapar.')],
 'Kış Sebze Bahçesi Fide Paketi 24 Fide | Kışlık Fide', 'Lahana, karnabahar, brokoli ve alabaş: 24 kışlık sebze fidesi tek pakette. Sonbahar dikimi için hazır set.'),
'salata-bahcesi-fide-paketi-36-fide': ('salata fidesi paketi',
 'Kendi salatanızı yetiştirmek için dört yeşillik tek pakette: dev kıvırcık marul ve Yedikule marulundan 12’şer, sugarloaf hindiba ve kırmızı yapraklı hardal otundan 6’şar fide; toplam 36 fide. Farklı tat ve dokuları aynı tabakta buluşturur.',
 [('Pakette neler var?', '12 dev kıvırcık marul, 12 Yedikule marul, 6 sugarloaf hindiba, 6 kırmızı yapraklı hardal otu.'), ('Ne zaman dikilir?', 'Sonbaharda ve ilkbaharda.')],
 'Salata Bahçesi Fide Paketi 36 Fide | Marul Fidesi', 'Marul, hindiba ve hardal otu: 36 salata fidesi tek pakette. Sonbahar ve ilkbahar dikimi için hazır set.'),
'mutfak-yesilligi-fide-paketi-42-fide': ('maydanoz dereotu fidesi',
 'Mutfakta en çok kullanılan yeşillikler bir arada: geniş yaprak ve kıvırcık maydanozdan 12’şer, dereotundan 12 ve yeşil taze soğandan 6 demet; toplam 42 fide. Balkonda birkaç saksıyla bütün sezon taze yeşillik sağlar.',
 [('Pakette neler var?', '12 geniş yaprak maydanoz, 12 kıvırcık maydanoz, 12 dereotu ve 6 demet yeşil taze soğan.'), ('Balkonda yetişir mi?', 'Evet, güneş alan bir balkonda saksılarda yetişir.')],
 'Mutfak Yeşilliği Fide Paketi 42 Fide | Maydanoz, Dereotu', 'Maydanoz, dereotu ve taze soğan: 42 mutfak yeşilliği fidesi tek pakette. Balkon ve bahçe için hazır set.'),
'cilek-ve-yesillik-fide-paketi-54-fide': ('çilek ve yeşillik fidesi',
 'Hem meyve hem yeşillik isteyenler için en kapsamlı paket: 6 Albion çilek, 12 dev kıvırcık marul, 12 Yedikule marul, 12 geniş yaprak ve 12 kıvırcık maydanoz fidesi; toplam 54 fide. Küçük bir bahçeyi tek siparişte doldurur.',
 [('Pakette neler var?', '6 Albion çilek, 12 dev kıvırcık marul, 12 Yedikule marul, 12 geniş yaprak maydanoz, 12 kıvırcık maydanoz.'), ('Ne kadar alan gerekir?', 'Küçük bir bahçe ya da birkaç bahçe yatağı için uygundur.')],
 'Çilek ve Yeşillik Fide Paketi 54 Fide', 'Çilek, marul ve maydanoz: 54 fide tek pakette. Küçük bahçeyi tek siparişte kurmak için hazır set; dikim bilgisiyle.'),
}

ALAN = [('Dikim zamanı', 'Dikim mevsimi'), ('Işık', 'Işık'), ('Toprak', 'Toprak'), ('Dikim aralığı', 'Dikim aralığı'), ('Sulama', 'Sulama'), ('Hasat', 'Hasat'), ('Bitki grubu', 'Bitki grubu'), ('Çeşit tipi', 'Çeşit tipi')]
LINK = {'Fideler > Sebze Fideleri': 'Dikimde <a href="/hg-bol-verimli-sebze-topragi">sebze yetiştirme toprağı</a> ve büyüme döneminde <a href="/hasturk-sivi-solucan-gubresi">sıvı solucan gübresi</a> kullanabilirsiniz.',
        'Fideler > Yeşillik ve Aromatik Fideler': 'Saksıda yetiştirecekseniz <a href="/hg-aromatik-bitkiler-icin-saksi-topragi">aromatik bitki toprağı</a> iyi süzülen ve havadar bir ortam sağlar.',
        'Fideler > Çilek Fideleri': 'Çilek için <a href="/hg-cilek-topragi">çilek toprağı</a> ve <a href="/cilek-yetistirme-seti">çilek yetiştirme seti</a> sayfalarına göz atın.',
        'Fideler > Fide Paketleri': 'Her çeşidin ayrıntılı dikim bilgisi kendi fide sayfasında yer alır.'}

def kv_oku(html):
    t = re.sub(r'<[^>]+>', '|', html); t = re.sub(r'\s*\|\s*(\|\s*)*', '|', t).replace('&amp;', '&')
    i = t.find('Hızlı Bilgi'); cells = [c.strip() for c in t[i:i + 1500].split('|') if c.strip()] if i >= 0 else []
    keys = {b for _, b in ALAN} | {'Marka', 'Ürün kodu', 'Paket içeriği', 'Fide formu', 'İçerikteki ürün kodları'}
    return {c: cells[j + 1] for j, c in enumerate(cells[:-1]) if c in keys and cells[j + 1] not in keys}

# fide-bilgi.json: Hızlı Bilgi değerlerinin aynı ölçü ve olgularla kendi sözlerimizle yazılmış hâli
# ({slug: [[etiket, değer], ...]}); kaynak metinle birebir örtüşmeyi önler. Dosya yoksa kaynak tablo kullanılır.
BILGI_YOL = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fide-bilgi.json')
BILGI = json.load(open(BILGI_YOL, encoding='utf-8')) if os.path.exists(BILGI_YOL) else None
TOPRAK_ETIKET = 'Toprak tercihi'

def aciklama(ad, m, kv, kat, bilgi=None):
    odak, giris, sss = m[0], m[1], m[2]
    if bilgi is not None:
        tablo = ''.join(f'<tr><th>{a}</th><td>{b}</td></tr>' for a, b in bilgi)
        toprak = dict(bilgi).get(TOPRAK_ETIKET)
    else:
        tablo = ''.join(f'<tr><th>{a}</th><td>{kv[b]}</td></tr>' for a, b in ALAN if kv.get(b))
        tablo = f'<tr><th>Paket</th><td>{kv.get("Paket içeriği", "")}</td></tr><tr><th>Fide tipi</th><td>{kv.get("Fide formu", "")}</td></tr>' + tablo
        toprak = kv.get('Toprak')
    adimlar = ['Fideyi aldığınız gün gölgede dinlendirin, kök topağını kurutmayın.',
               f'Dikim yerini hazırlayın: {toprak.split(";")[0].lower()} en iyisidir.' if toprak else 'Dikim yerini çapalayıp organik gübreyle zenginleştirin.',
               'Fideyi kök topağı bozulmadan, saksıdaki derinliğiyle aynı seviyede dikin ve can suyu verin.',
               'İlk hafta toprağı nemli tutun; tutunduktan sonra toprak üstü kurudukça sulayın.']
    return (f'<p>{giris}</p>'
            f'<h2>{ad.split(",")[0].split(" – ")[0]}: hızlı bilgi</h2><table>{tablo}</table>'
            f'<h2>{odak[0].upper() + odak[1:]} nasıl dikilir?</h2><ol>' + ''.join(f'<li>{x}</li>' for x in adimlar) + '</ol>'
            f'<p>{LINK[kat]}</p>'
            '<h2>Sık sorulan sorular</h2>' + ''.join(f'<h3>{q}</h3><p>{a}</p>' for q, a in sss))

def main(yol):
    raw = open(yol, encoding='utf-8-sig').read(); d = csv.Sniffer().sniff(raw[:5000]).delimiter
    rows = list(csv.DictReader(raw.splitlines(), delimiter=d)); out, site = [], {}
    for r in rows:
        m = M.get(r['Slug']); assert m, r['Slug']
        kat = K[r['Kategoriler']]; kv = kv_oku(r['Açıklama'])
        r2 = dict(r); r2['Kategoriler'] = kat
        r2['Açıklama'] = aciklama(r['İsim'], m, kv, kat, BILGI[r['Slug']] if BILGI else None)
        r2['Metadata Başlık'] = m[3]; r2['Metadata Açıklama'] = m[4]
        if not TAM_KLASOR: r2['Alış Fiyatı'] = ''  # depo herkese açık: alış fiyatı yalnız --tam çıktısında
        assert len(m[3]) <= 60, (r['Slug'], len(m[3])); assert len(m[4]) <= 160, (r['Slug'], len(m[4]))
        out.append(r2)
        img = r['Resim URL'].split(';')[0].replace('https://cdn.myikas.com/images/', '').replace('/image_1950.webp', '/image_540.webp')
        stok = float(r['Stok:HasTürk Gübre Bağcılar Depo'] or 0) > 0
        site[r['Slug']] = [r['İsim'].strip(), r['Marka'] or 'HG Fide', float(r['İndirimli Fiyatı'] or r['Satış Fiyatı']), float(r['Satış Fiyatı']) if r['İndirimli Fiyatı'] else None, 1 if stok else 0, img, kat.split(' > ')[1]]
    ana = TAM_KLASOR or os.path.dirname(__file__)
    with open(os.path.join(ana, 'fide-ikas.csv'), 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), delimiter=d); w.writeheader(); w.writerows(out)
    json.dump(site, open(os.path.join(ana, 'fide-site.json'), 'w'), ensure_ascii=False, indent=1)
    print(len(out), 'fide; stokta', sum(v[4] for v in site.values()))

TAM_KLASOR = sys.argv[sys.argv.index('--tam') + 1] if '--tam' in sys.argv else None
if __name__ == '__main__':
    main(sys.argv[1])
