# TohumExpress'e eklenecek toprak ve gübre ürünleri (HasTürk ikas dosyasından seçildi, 29 Kasım 2026).
# Açıklama, SEO başlığı ve SEO açıklaması Excel/CSV metninden kopyalanmadı; içerik bilgisi alınarak yeniden yazıldı.
# Çalıştırma: python3 veri/tohumexpress/toprak-gubre-secim.py <ikas-urunler.csv>
import csv, json, sys, re, os

K_FIDE = 'Toprak & Gübre > Fide ve Tohum Toprakları'
K_SEBZE = 'Toprak & Gübre > Sebze, Çilek ve Aromatik Toprakları'
K_CIM = 'Toprak & Gübre > Çim Toprağı;Çim & Yonca'
K_DUZ = 'Toprak & Gübre > Toprak Düzenleyiciler'
K_GUB = 'Toprak & Gübre > Solucan Gübresi'

def html(giris, icerik, kullanim, uygun):
    return (f'<p>{giris}</p><h3>İçinde ne var?</h3><ul>' + ''.join(f'<li>{x}</li>' for x in icerik) +
            '</ul><h3>Nasıl kullanılır?</h3><ul>' + ''.join(f'<li>{x}</li>' for x in kullanim) +
            f'</ul><p><strong>Hangi bitkiler için?</strong> {uygun}</p>')

URUNLER = [
 dict(slug='hg-premium-fide-topragi', kat=K_FIDE,
  seo_baslik='Premium Fide Toprağı | Tohum Çimlendirme Karışımı | Tohum Express',
  seo_aciklama='Vermikülitli, solucan gübreli hafif fide toprağı. Viyolde tohum çimlendirme ve fide şaşırtma için; sulanınca çamurlaşmaz, nemi dengeli tutar.',
  aciklama=html('Tohumun çimlendiği ve fidenin ilk köklerini saldığı haftalar, yetiştiriciliğin en hassas dönemidir. Premium Fide Toprağı bu dönem için hazırlanmış, ince ve hafif yapılı bir karışımdır; viyol gözlerine kolay dolar, sulandığında çamurlaşmaz.',
   ['Vermikülit: suyu ve besini tutup yavaş yavaş köklere verir','Solucan gübresi ve leonardit: genç kökleri yormayan organik destek','İnce elenmiş yapı: tohumun toprak yüzeyine rahat çıkmasını sağlar'],
   ['Viyol ya da küçük saksıyı doldurun, hafifçe bastırıp nemlendirin','Tohumu paketinde yazan derinliğe ekin, üzerini ince bir katmanla örtün','Çimlenene kadar toprağı nemli tutun; yüzeyin kurumamasına dikkat edin'],
   'Domates, biber, patlıcan, lahana gibi fideyle yetiştirilen sebzeler ve çiçek tohumları.')),
 dict(slug='hg-fide-topragi', kat=K_FIDE,
  seo_baslik='Fide Toprağı | Solucan Gübreli ve Leonarditli | Tohum Express',
  seo_aciklama='Tohum çimlendirme ve genç fide dönemi için solucan gübresi, leonardit ve orman toprağı içeren fide toprağı. Viyol ve saksıda kullanılır.',
  aciklama=html('Fide Toprağı, tohumun ekildiği günden fidenin dikime hazır olduğu güne kadar kullanılan organik içerikli bir karışımdır. Orman toprağı tabanı sayesinde biraz daha besleyicidir; viyolde de küçük saksıda da kullanılabilir.',
   ['Solucan gübresi: toprağa organik madde ve canlılık katar','Leonardit: kök gelişimini destekleyen hümik içerik','Elenmiş orman toprağı: dengeli, doğal bir taban'],
   ['Kabı doldurup toprağı önceden nemlendirin','Tohumları ekin ve üzerini ince örtün','Fideler 2–4 gerçek yaprak çıkarınca daha büyük kaba ya da toprağa alın'],
   'Sebze, çiçek ve aromatik bitki tohumları.')),
 dict(slug='fide-sasirtma-topragi', kat=K_FIDE,
  seo_baslik='Fide Şaşırtma Toprağı | Torf, Cocopeat, Perlit | Tohum Express',
  seo_aciklama='Fideyi viyolden saksıya aktarırken kullanılan havadar şaşırtma toprağı. Torf, cocopeat, perlit ve vermikülit içerir.',
  aciklama=html('Şaşırtma, fideyi viyolden daha büyük bir kaba aktarma işidir ve bitki için kısa bir stres dönemidir. Bu karışım kökün yeni ortama çabuk tutunması için havadar ve nemi dengeli tutan bir yapıda hazırlandı.',
   ['Torf ve cocopeat: nemi tutar, toprağın çabuk kurumasını önler','Perlit ve vermikülit: havalanma ve süzülme sağlar, kökün boğulmasını önler','Organik katkılar: aktarma sonrası gelişimi destekler'],
   ['Fideyi aktarmadan önce viyoldeki toprağı nemlendirin','Kökü dağıtmadan çıkarın, yeni kaptaki toprağa aynı derinlikte yerleştirin','Can suyu verin ve birkaç gün doğrudan sert güneşten koruyun'],
   'Domates, biber, patlıcan, hıyar ve lahana fideleri.')),
 dict(slug='klasmann-potgrond-h-70-litre-ithal-fide-torfu', kat=K_FIDE,
  seo_baslik='Klasmann Potgrond H 70 L | İthal Fide Torfu | Tohum Express',
  seo_aciklama='Viyolde tohum ekimi ve fide yetiştiriciliği için kullanıma hazır ithal Klasmann Potgrond H torf, 70 litre.',
  aciklama=html('Klasmann Potgrond H, profesyonel fide üretiminde yaygın kullanılan, kullanıma hazır bir torf karışımıdır. 70 litrelik ambalajı çok sayıda viyol dolduracak ya da sezon boyu fide yetiştirecek olanlar için uygundur.',
   ['İnce ve homojen torf yapısı','Kullanıma hazır, ek karıştırma gerektirmez'],
   ['Viyolleri doldurup sulayın, ardından tohumu ekin','Açılan torbanın ağzını kapatarak serin ve kuru yerde saklayın'],
   'Seracılık ve toplu fide yetiştiriciliği; domates, biber, patlıcan, hıyar fideleri.')),
 dict(slug='solucan-gubreli-sebze-topragi', kat=K_SEBZE,
  seo_baslik='Organik Sebze Yetiştirme Toprağı | Solucan Gübreli | Tohum Express',
  seo_aciklama='Saksıda ve yatakta sebze yetiştirmek için solucan gübreli, leonarditli organik toprak. Domates, biber, marul ve yeşillikler için uygundur.',
  aciklama=html('Sebzeler çiçeklere göre daha çok besin ve daha düzenli nem ister. Organik Sebze Yetiştirme Toprağı, balkondaki saksıda ya da bahçe yatağında domates, biber ve yeşillik yetiştirenler için organik içeriği yüksek bir karışımdır.',
   ['Solucan gübresi: organik madde ve besin','Leonardit: besinlerin köke ulaşmasına yardım eden hümik içerik','Hindistan cevizi torfu: nem dengesi'],
   ['Saksının dibine drenaj için birkaç santim çakıl ya da kil bilyesi koyun','Toprağı doldurup fideyi dikin ya da tohumu ekin','Büyüme döneminde düzenli sulayın; gerekirse sıvı solucan gübresiyle destekleyin'],
   'Domates, biber, patlıcan, hıyar, marul, roka, maydanoz.')),
 dict(slug='hg-bol-verimli-sebze-topragi', kat=K_SEBZE,
  seo_baslik='Premium Sebze Yetiştirme Toprağı | Saksı ve Yatak İçin | Tohum Express',
  seo_aciklama='Saksı, bahçe yatağı ve balkonda sebze yetiştirmek için nem tutan, besleyici premium sebze toprağı. 5, 10, 20, 40 litre.',
  aciklama=html('Premium Sebze Yetiştirme Toprağı, sıcak yaz günlerinde çabuk kuruyan saksılarda nemi daha uzun tutması için hazırlanmış besleyici bir karışımdır. Fideleri dikimden hasada kadar aynı toprakta yetiştirebilirsiniz.',
   ['Solucan gübresi ve leonardit: organik besin desteği','Nem tutan torf ve cocopeat: sulama aralarını uzatır','Havalandırıcı katkılar: kök bölgesinin sıkışmasını önler'],
   ['Saksı ya da yatağı doldurun, fideyi kök topuyla birlikte dikin','İlk sulamayı bol yapın, sonra toprak üstü kurudukça sulayın','Boylanan sebzeleri sırık ya da askıyla destekleyin'],
   'Domates, biber, patlıcan, kabak, hıyar ve yeşillikler.')),
 dict(slug='hg-cilek-topragi', kat=K_SEBZE,
  seo_baslik='Çilek Toprağı Özel Karışım | Saksı ve Bahçe | Tohum Express',
  seo_aciklama='Çilek için iyi süzülen ve nemi dengeli tutan özel toprak karışımı. Saksı, balkon, bahçe ve sera yetiştiriciliği için.',
  aciklama=html('Çilek kökleri yüzeyde yayılır; hem fazla suda çürür hem de kuruyan toprakta çabuk strese girer. Çilek Toprağı bu ikisi arasındaki dengeyi kurmak için iyi süzülen ama nemi tutan bir yapıda hazırlandı.',
   ['Sphagnum torf ve cocopeat: dengeli nem','Havalandırıcı katkılar: suyun saksıda birikmesini önler','Organik besin katkıları: çiçeklenme ve meyve dönemine destek'],
   ['Drenaj delikli saksı ya da kule kullanın','Fideyi kök boğazı toprak yüzeyinde kalacak şekilde dikin','Sabah sulayın; meyveye toprak değmemesi için altına saman serebilirsiniz'],
   'Çilek tohumu ve çilek fidesi; Çilek Yetiştirme Seti ile birlikte.')),
 dict(slug='hg-aromatik-bitkiler-icin-saksi-topragi', kat=K_SEBZE,
  seo_baslik='Aromatik Bitki Toprağı | Fesleğen, Nane, Maydanoz | Tohum Express',
  seo_aciklama='Fesleğen, nane, maydanoz ve kekik gibi mutfak bitkileri için yumuşak, havadar saksı toprağı. Balkon ve pencere önü saksılarına uygundur.',
  aciklama=html('Fesleğen, nane, maydanoz gibi aromatik bitkiler sıkışan ve su tutan toprakta kök sorunu yaşar, kuruyan toprakta ise yaprak vermeyi yavaşlatır. Bu karışım, pencere önündeki ve balkondaki mutfak bitkileri için yumuşak ve havadar bir ortam sunar.',
   ['Sphagnum torf ve cocopeat: yumuşak doku, dengeli nem','Perlit: fazla suyu süzer, kökü havalandırır','Solucan gübresi ve leonardit: sürekli yaprak veren bitkiye organik destek'],
   ['Drenaj delikli bir saksı seçin','Tohumu yüzeysel ekin; maydanoz ve dereotu tohumunu çok hafif örtün','Toprak üstü kurudukça sulayın, saksı altında su bırakmayın'],
   'Fesleğen, nane, maydanoz, dereotu, roka, tere, kekik, biberiye.')),
 dict(slug='cim-kapama-topragi-leonarditli-formul', kat=K_CIM,
  seo_baslik='Çim Kapama Toprağı | Leonarditli Çim Tohumu Örtüsü | Tohum Express',
  seo_aciklama='Çim tohumu ekiminden sonra üzerini örtmek için leonarditli, solucan gübreli kapama toprağı. Tohumu kurumaya ve kuşlara karşı örter.',
  aciklama=html('Çim tohumu ekildikten sonra üzerinin ince bir toprakla örtülmesi, tohumun kurumasını ve kuşlar tarafından toplanmasını önler. Çim Kapama Toprağı bu iş için elenmiş, ince yapılı ve organik katkılı bir örtü karışımıdır.',
   ['Elenmiş orman toprağı: ince ve düzgün yayılan taban','Perlit: tohumun etrafında havalanma','Leonardit ve solucan gübresi: çimlenme sonrası köklenmeye destek'],
   ['Çim tohumunu ektikten sonra yüzeye yaklaşık 0,5 cm kalınlığında serin','Hafifçe merdaneleyin ya da bastırın','Çimlenene kadar yüzeyi her gün ince ince nemlendirin'],
   'Çim tohumu karışımları ve süs yoncası.')),
 dict(slug='hindistan-cevizi-torfu-tablet-cocopeat-12-adet', kat=K_DUZ,
  seo_baslik='Cocopeat Tablet 12 Adet | Tohum Çimlendirme Tableti | Tohum Express',
  seo_aciklama='Suda şişen hindistan cevizi torfu tablet, 12 adet. Tohum çimlendirmek için pratik, temiz ve hazır ortam.',
  aciklama=html('Cocopeat tabletler, suyla şişip küçük bir çimlendirme ortamına dönüşen sıkıştırılmış hindistan cevizi torfudur. Toprak dökmeden, az sayıda tohum çimlendirmek isteyenler için pratiktir; fide tabletiyle birlikte saksıya aktarılır.',
   ['%100 hindistan cevizi lifi ve tozu','Paket içinde 12 tablet'],
   ['Tabletleri bir kaba dizin, üzerlerine ılık su dökün; birkaç dakikada şişerler','Her tablete 1–2 tohum ekin','Fide köklerini tabletin dışına çıkarınca tabletle birlikte saksıya dikin'],
   'Domates, biber, fesleğen, çiçek tohumları; az sayıda fide yetiştirecekler.')),
 dict(slug='kullanima-hazir-cocopeat-torfu', kat=K_DUZ,
  seo_baslik='Kullanıma Hazır Cocopeat Torfu | Yıkanmış | Tohum Express',
  seo_aciklama='Yıkanmış, kullanıma hazır hindistan cevizi torfu. Tohum çimlendirme, fide ve toprak karışımlarında nem tutucu olarak kullanılır.',
  aciklama=html('Kullanıma Hazır Cocopeat, sıkıştırılmış blok gibi suda açma gerektirmeyen, torbadan çıktığı gibi kullanılan hindistan cevizi torfudur. Tek başına çimlendirme ortamı olarak ya da kendi toprak karışımınıza nem tutucu olarak eklenir.',
   ['Yıkanmış hindistan cevizi torfu','Ambalaj bilgisine göre pH yaklaşık 5,8–6,8 ve düşük tuz (EC)'],
   ['Çimlendirmede tek başına ya da perlitle karıştırarak kullanın','Toprak karışımlarına yaklaşık üçte bir oranında ekleyebilirsiniz','Kullanmadan önce hafifçe nemlendirin'],
   'Her türlü sebze, çiçek ve aromatik bitki tohumu.')),
 dict(slug='cocopeat-hindistan-cevizi-torfu-5-kg', kat=K_DUZ,
  seo_baslik='Sıkıştırılmış Cocopeat Blok 4-5 Kg / 65 Lt | Tohum Express',
  seo_aciklama='Suyla açıldığında yaklaşık 65 litre olan sıkıştırılmış hindistan cevizi torfu blok. Fide, sera ve toprak karışımları için.',
  aciklama=html('Sıkıştırılmış cocopeat blok, az yer kaplayan ama suyla açıldığında yaklaşık 65 litre yetiştirme ortamı veren ekonomik bir seçenektir. Sezon boyunca çok fide yetiştirenler ve kendi toprak karışımını hazırlayanlar için uygundur.',
   ['Sıkıştırılmış hindistan cevizi torfu, 4–5 kg','Ambalaj bilgisine göre düşük tuz (EC) değeri'],
   ['Bloğu geniş bir kaba koyun, parça parça su ekleyerek açın','Tamamen açılınca elinizle ufalayıp havalandırın','Perlit, solucan gübresi ya da toprakla karıştırarak kullanın'],
   'Seracılık, toplu fide yetiştiriciliği, bahçe yatakları.')),
 dict(slug='tarim-perliti', kat=K_DUZ,
  seo_baslik='Tarım Perliti | Toprak Havalandırıcı | Tohum Express',
  seo_aciklama='Toprağı hafifleten ve süzülmeyi artıran tarım perliti. Fide, çimlendirme ve saksı karışımları için 5–40 litre.',
  aciklama=html('Perlit, ısıl işlemle genleştirilmiş doğal bir mineraldir. Toprağa karıştırıldığında sıkışmayı azaltır, fazla suyun süzülmesini kolaylaştırır ve kök bölgesine hava taşır.',
   ['Genleştirilmiş doğal perlit','Steril, inorganik yapı'],
   ['Fide ve çimlendirme karışımlarına yaklaşık %20–30 oranında ekleyin','Ağır, killi toprakları hafifletmek için karıştırın','Dökerken toz kalkmaması için hafifçe nemlendirin'],
   'Tüm fide karışımları; özellikle su tutan ağır topraklarda.')),
 dict(slug='hg-vermikulit', kat=K_DUZ,
  seo_baslik='Vermikülit | Tohum Çimlendirme ve Fide İçin | Tohum Express',
  seo_aciklama='Suyu tutup yavaş veren hafif vermikülit. Tohum örtüsü, çimlendirme ve fide karışımları için; nem seven fidelerin toprağına katılır.',
  aciklama=html('Vermikülit, suyu ve besini süngergibi tutup yavaş yavaş geri veren hafif bir mineraldir. Tohumun üzerini örtmek için de kullanılır: yüzeyin kurumasını geciktirir, ışığı kısmen geçirir.',
   ['Genleştirilmiş doğal vermikülit, ince granül'],
   ['Ekilen tohumun üzerine ince bir katman serperek örtün','Fide toprağına yaklaşık %10–20 oranında karıştırın','Perlitle birlikte kullanıldığında hem nem hem havalanma dengesi kurulur'],
   'İnce tohumlar (marul, maydanoz, çiçek tohumları) ve tüm fide yetiştiriciliği.').replace('süngergibi','sünger gibi')),
 dict(slug='leonardit-organik-toprak-duzenleyici', kat=K_DUZ,
  seo_baslik='Leonardit | Organik Toprak Düzenleyici | Tohum Express',
  seo_aciklama='Hümik içeriği yüksek doğal leonardit. Bahçe, sebze yatağı ve saksı topraklarının yapısını iyileştirir, su ve besin tutmasını artırır.',
  aciklama=html('Leonardit, hümik ve fülvik maddelerce zengin doğal bir organik maddedir. Toprağa karıştırıldığında yapısını iyileştirir, su tutma kapasitesini artırır ve besinlerin köke ulaşmasına yardım eder.',
   ['Doğal leonardit, katkısız'],
   ['Ekim ya da dikimden önce toprağın üst katmanına karıştırın','Saksı topraklarına az miktarda ekleyin; ambalajdaki doz önerisine uyun','Solucan gübresiyle birlikte kullanılabilir'],
   'Sebze bahçesi, bahçe yatakları, çim alanları ve saksılar.')),
 dict(slug='hasturk-kati-solucan-gubresi', kat=K_GUB,
  seo_baslik='Solucan Gübresi | Organik Katı Gübre 1–20 Kg | Tohum Express',
  seo_aciklama='Kırmızı Kaliforniya solucanlarından elde edilen organik katı solucan gübresi. Sebze, fide, bahçe ve saksı toprağına organik madde katar.',
  aciklama=html('Katı solucan gübresi, kırmızı Kaliforniya solucanlarının organik atıkları sindirmesiyle oluşan doğal bir gübredir. Toprağa organik madde kazandırır, besinleri yavaş ve dengeli verir; sebze bahçesinden balkondaki saksıya kadar kullanılır.',
   ['%100 organik solucan gübresi','1, 2, 3, 5, 10, 15 ve 20 kg ambalaj seçenekleri'],
   ['Dikim çukuruna ya da saksı toprağına karıştırın','Büyüyen bitkilerin dibine serpip toprağa hafifçe karıştırın ve sulayın','Ambalajdaki doz önerisine göre sezon içinde tekrarlayın'],
   'Tüm sebzeler, çilek, aromatik bitkiler ve fideler.')),
 dict(slug='hasturk-sivi-solucan-gubresi', kat=K_GUB,
  seo_baslik='Sıvı Solucan Gübresi | Sulama ve Yapraktan | Tohum Express',
  seo_aciklama='Sulama suyuna karıştırılarak ya da yapraktan uygulanan organik sıvı solucan gübresi. Sebze, meyve, fide ve saksı bitkilerinde kullanılır.',
  aciklama=html('Sıvı solucan gübresi, katı solucan gübresinden elde edilen konsantre bir sıvıdır. Sulama suyuna karıştırıldığı için büyüme döneminde düzenli besleme yapmak kolaydır; saksı ve fide için küçük, bahçe ve sera için büyük ambalajlar vardır.',
   ['Organik sıvı solucan gübresi','250 ml, 500 ml, 1, 5, 10, 20 ve 25 litre seçenekleri'],
   ['Ambalajda yazan oranda suyla seyreltip kök bölgesine verin','Yapraktan uygulamayı sabah ya da akşam serinliğinde yapın','Fidelerde daha düşük dozla başlayın'],
   'Fideler, sebzeler, çilek ve aromatik bitkiler.')),
]

# Ek ürünler (torf, biyoçar, hümik asit, meyve ağacı ve özel bitki toprakları): metinler toprak-ek-aciklama.json'da, özgün yazıldı
_ek = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'toprak-ek-aciklama.json')
if os.path.exists(_ek):
    for _s, _v in json.load(open(_ek, encoding='utf-8')).items():
        URUNLER.append(dict(slug=_s, kat=_v['kat'], seo_baslik=_v['seo_baslik'], seo_aciklama=_v['seo_aciklama'],
                            aciklama=html(_v['giris'], _v['icerik'], _v['kullanim'], _v['uygun'])))

# Kategoriler ikas listesindeki yapıya göre (kullanıcı isteği, 29 Kasım 2026): Topraklar ve Gübreler ayrı ana kategoriler
GUBRE = {'hasturk-kati-solucan-gubresi': 'Solucan Gübresi', 'hasturk-sivi-solucan-gubresi': 'Solucan Gübresi', 'kati-solucan-gubresi-20-kg': 'Solucan Gübresi',
         'hasturk-humix-sivi-humik-asit': 'Hümik Asit', 'leonardit-organik-toprak-duzenleyici': 'Leonardit', 'biochar-mese-odunu-bazli-karbon-toprak-duzenleyici': 'Biochar'}
def ikas_kat(u):
    if u['slug'] in GUBRE: return 'Gübreler > ' + GUBRE[u['slug']]
    k = u['kat']
    if k.startswith('Topraklar > ') or k.startswith('Gübreler > '): return k
    if 'Fide ve Tohum' in k or 'Sebze, Çilek' in k or u['slug'] == 'hg-fidan-topragi': return 'Topraklar > Sebze ve Meyve Yetiştirme Toprakları'
    if 'Çim Toprağı' in k: return 'Topraklar > Özel Amaçlı Ürünler ve Setler'
    if 'Toprak Düzenleyiciler' in k or 'klasmann' in u['slug']: return 'Topraklar > Toprak Düzenleyiciler ve Katkı Maddeleri'
    if 'Genel Kullanım' in k: return 'Topraklar > Genel Kullanım ve Saksı Toprakları'
    return 'Topraklar > Özel Bitki Toprakları'

def main(csv_yolu):
    raw = open(csv_yolu, encoding='utf-8-sig').read()
    d = csv.Sniffer().sniff(raw[:5000]).delimiter
    rows = list(csv.DictReader(raw.splitlines(), delimiter=d))
    out_rows, site = [], {}
    for u in URUNLER:
        u = dict(u, kat=ikas_kat(u))
        vs = [r for r in rows if r['Slug'].strip() == u['slug'] and r.get('Silindi mi?') != 'true']
        assert vs, u['slug']
        for r in vs:
            r2 = dict(r)
            r2['Kategoriler'] = u['kat']; r2['Açıklama'] = u['aciklama']
            r2['Metadata Başlık'] = u['seo_baslik']; r2['Metadata Açıklama'] = u['seo_aciklama']
            if not TAM_KLASOR: r2['Alış Fiyatı'] = ''  # depo herkese açık: alış fiyatı yalnız --tam çıktısında
            out_rows.append(r2)
        r = vs[0]
        img = r['Resim URL'].split(';')[0].replace('https://cdn.myikas.com/images/', '').replace('/image_1950.webp', '/image_540.webp')
        site[u['slug']] = [r['İsim'].strip(), r['Marka'] or 'HG', float(r['İndirimli Fiyatı'] or r['Satış Fiyatı']), float(r['Satış Fiyatı']) if r['İndirimli Fiyatı'] else None, 1 if sum(float(v['Stok:HasTürk Gübre Bağcılar Depo'] or 0) for v in vs) > 0 else 0, img, u['kat'].split(';')[0].split(' > ')[1], 'gubre' if u['kat'].startswith('Gübreler') else 'toprak']
    ana = TAM_KLASOR or os.path.dirname(__file__)
    with open(os.path.join(ana, 'toprak-gubre-ikas.csv'), 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), delimiter=d); w.writeheader(); w.writerows(out_rows)
    json.dump(site, open(os.path.join(ana, 'toprak-gubre-site.json'), 'w'), ensure_ascii=False, indent=1)
    print(len(URUNLER), 'ürün,', len(out_rows), 'satır (varyantlarla)')

TAM_KLASOR = sys.argv[sys.argv.index('--tam') + 1] if '--tam' in sys.argv else None
if __name__ == '__main__':
    main(sys.argv[1])
