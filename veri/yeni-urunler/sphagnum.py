# HG Asidik Sphagnum Torfu 70 Lt: iki mağaza (HasTürk Gübre, Tarım Dünyası) için ürün dosyası üretir.
# Ad, fiyat, stok kodu, kategori ve özellikler iki mağazada aynıdır; açıklama ve meta (başlık + açıklama) her mağaza için ayrı yazılır.
# Bilgi kaynağı: ürün görseli (pH 3,5–4,5; 70 LT; yaban mersini, böğürtlen ve ortanca için) ve mağazadaki HG Asidik Torf sayfası.
# Çıktı: veri/yeni-urunler/cikti/hg-asidik-sphagnum-torfu-hasturk.json, ...-tarim.json  (scripts/ikas-urun-ekle.mjs ile eklenir)
import json

AD = 'HG Asidik Sphagnum Torfu 70 Lt'
SLUG = 'hg-asidik-sphagnum-torfu-70-lt'  # HasTürk adresi
SLUG_TARIM = 'hg-asidik-sphagnum-torfu-70-litre'  # Tarım Dünyası adresi (iki mağazada adres farklı olsun diye)
SKU = 'HG-SPH-70L'
FIYAT = 1250
STOK = 1000
GORSEL = 'https://raw.githubusercontent.com/halil2007/hasturk-tasarim/9457e24f2d136dc1db40fcb577acd50d2d7ff1fd/public/gorsel/hg-asidik-sphagnum-torfu-70-lt.webp'
KATEGORILER = [{'name': 'Topraklar', 'slug': 'topraklar', 'pageTitle': 'Topraklar', 'description': 'Topraklar', 'children': [
    {'name': 'Toprak Düzenleyiciler ve Katkı Maddeleri', 'slug': 'toprak-duzenleyiciler-ve-katki-maddeleri', 'pageTitle': 'Toprak Düzenleyiciler ve Katkı Maddeleri',
     'description': 'Toprak düzenleyiciler ve katkı maddeleri', 'children': [
         {'name': 'Torf', 'slug': 'torf', 'pageTitle': 'Torf', 'description': 'Torf'}]}]}]

BILGI = ('<h2>Ürün Bilgisi</h2><ul><li><strong>Marka:</strong> HG</li><li><strong>Stok kodu:</strong> ' + SKU + '</li>'
         '<li><strong>Paket:</strong> 70 Lt</li><li><strong>pH:</strong> 3,5–4,5</li>'
         '<li><strong>Hedef bitkiler:</strong> Yaban mersini, böğürtlen, ortanca</li></ul>'
         '<p><strong>Not:</strong> Ürün beyaz çuvalda gönderilmektedir.</p>')

ACIKLAMA = {
 'hasturk': (
  '<p>HG Asidik Sphagnum Torfu, pH değeri 3,5–4,5 aralığında olan 70 litrelik bir torf ürünüdür. Asit seven bitkilerin toprak ortamını hazırlarken karışıma katılır; '
  'ürün üzerinde yaban mersini, böğürtlen ve ortanca için olduğu belirtilir.</p>'
  '<h2>Öne Çıkanlar</h2><ul>'
  '<li><strong>pH 3,5–4,5:</strong> Asidik karakterli torf; karışımın pH değerini düşük tutmaya yardımcı olur.</li>'
  '<li><strong>Sphagnum torfu:</strong> Sphagnum (turba yosunu) kökenli, lifli bir yapıdır; karışımda havalanma ve su tutma dengesi için kullanılır.</li>'
  '<li><strong>70 litre:</strong> Dikim çukurları ve birden fazla saksı için tek torbada geniş hacim.</li>'
  '<li><strong>Asit seven bitkiler için:</strong> Yaban mersini, böğürtlen ve ortanca.</li></ul>'
  '<h2>Nerede Kullanılır?</h2>'
  '<p>Yaban mersini ve böğürtlen dikim çukurlarında, ortanca ve benzeri asit seven bitkilerin saksı karışımlarında kullanılır. Bahçe toprağınız kireçliyse torf, kök bölgesindeki ortamı asidik tarafa yaklaştırmaya yardımcı olur; '
  'kalıcı bir pH düzeltmesi için toprak analizi yaptırmanız önerilir.</p>'
  '<h2>Nasıl Kullanılır?</h2><ol>'
  '<li>Kuru torf suyu zor alır; kullanmadan önce torfu nemlendirip birkaç saat bekletin.</li>'
  '<li>Dikim çukurunda ya da saksıda nemlendirilmiş torfu bahçe toprağı, perlit veya cocopeat gibi malzemelerle karıştırın. Genel öneri olarak torf, karışımın hacimce yaklaşık üçte biri ile yarısı arasında olabilir; bitkinin ihtiyacına göre ayarlayın.</li>'
  '<li>Fideyi dikin ve bol su verin; sonraki günlerde karışımın hem kurumasına hem de suda kalmasına dikkat edin.</li>'
  '<li>Torf tek başına besin kaynağı değildir; asit seven bitkilere uygun gübre programını ayrıca uygulayın.</li></ol>'
  + BILGI +
  '<h2>Sık Sorulan Sorular</h2>'
  '<h3>Asidik sphagnum torfu hangi bitkiler için kullanılır?</h3><p>Ürün üzerinde yaban mersini, böğürtlen ve ortanca için olduğu belirtilir. Benzer şekilde asit seven bitkilerin karışımlarında da kullanılabilir.</p>'
  '<h3>Torfu tek başına kullanabilir miyim?</h3><p>Saksı ve dikim karışımlarında genellikle diğer malzemelerle birlikte kullanılır. Torf tek başına besin sağlamaz; gübreyi ayrıca vermeniz gerekir.</p>'
  '<h3>70 litrelik torba kaç saksıya yeter?</h3><p>10 litrelik bir saksının tamamı torfla doldurulsa yaklaşık yedi saksılık hacimdir. Torf karışımın bir bölümü olarak kullanıldığında daha fazla saksıya yeter.</p>'),
 'tarim': (
  '<p>Yaban mersini, böğürtlen ve ortanca gibi asit seven bitkiler, nötr ya da kireçli toprakta sarararak gelişimi yavaşlatabilir. HG Asidik Sphagnum Torfu, bu bitkiler için asidik bir kök ortamı hazırlamak üzere kullanılan, '
  'pH değeri 3,5–4,5 aralığında olan 70 litrelik bir torftur.</p>'
  '<h2>Neden Asidik Torf?</h2>'
  '<p>Sphagnum (turba yosunu) torfu lifli yapısıyla karışıma hava ve su tutma kazandırır; pH değerinin düşük olması da dikim ortamını asit seven bitkilerin istediği tarafa çeker. '
  'Ortancada çiçek rengi büyük ölçüde toprak pH değerine bağlıdır: asidik ortam mavi tonları destekler, pH yükseldikçe renk pembeye kayar. Renk hedefliyorsanız toprak pH değerini ölçmeniz gerekir; yalnızca torfa güvenmeyin.</p>'
  '<h2>Dikim Çukuru ve Saksı İçin Hazırlık</h2><ol>'
  '<li>Torfu kullanmadan önce nemlendirin; kuru torf suyu zor kabul eder.</li>'
  '<li>Dikim çukurundan çıkan toprakla nemli torfu karıştırın. Genel öneri olarak torf karışımın hacimce üçte biri ile yarısı arasında tutulabilir; saksıda perlit ya da cocopeat ile birlikte kullanılabilir.</li>'
  '<li>Fideyi dikip iyice sulayın; ilk haftalarda karışımın nemini kontrol edin.</li>'
  '<li>Torf besin sağlamaz; asit seven bitkilere uygun gübre programını ayrıca planlayın.</li></ol>'
  '<h2>Hangi Bitkilerde Kullanılır?</h2>'
  '<p>Ürün üzerinde yaban mersini, böğürtlen ve ortanca için olduğu belirtilir. Aynı asit isteğine sahip diğer bitkilerin karışımlarında da değerlendirilebilir.</p>'
  + BILGI +
  '<h2>Sık Sorulan Sorular</h2>'
  '<h3>Bu torfun pH değeri nedir?</h3><p>Ürün üzerinde pH 3,5–4,5 olarak belirtilir.</p>'
  '<h3>Kireçli toprağa torf eklemek yeterli olur mu?</h3><p>Torf karışımı asidik tarafa yaklaştırmaya yardımcı olur ama kalıcı bir düzeltme garantisi vermez. Toprak pH değerini ölçüp gerekirse yeniden kontrol etmek en doğrusudur.</p>'
  '<h3>70 litre ne kadar alan için yeter?</h3><p>10 litrelik bir saksının tamamı torfla doldurulsa yaklaşık yedi saksılık hacimdir. Dikim çukurunda karışımın bir bölümü olarak kullanıldığında daha fazla çukura yeter.</p>'),
}

META = {
 'hasturk': ('HG Asidik Sphagnum Torfu 70 Lt pH 3,5–4,5 | HasTürk Gübre',
             'HG Asidik Sphagnum Torfu 70 Lt: pH 3,5–4,5 aralığında torf. Yaban mersini, böğürtlen ve ortanca için saksı ve dikim karışımlarına katılır.'),
 'tarim': ('HG Sphagnum Torfu 70 Lt, Asit Seven Bitkiler | Tarım Dünyası',
           'Yaban mersini, böğürtlen ve ortancada asidik kök ortamı için 70 litrelik HG sphagnum torfu. pH 3,5–4,5; dikim çukuru ve saksı karışımında kullanılır.'),
}

for site in ('hasturk', 'tarim'):
    t, d = META[site]
    assert 30 <= len(t) <= 60, (site, len(t), t)
    assert 110 <= len(d) <= 160, (site, len(d), d)
assert META['hasturk'][0] != META['tarim'][0] and META['hasturk'][1] != META['tarim'][1]
assert ACIKLAMA['hasturk'] != ACIKLAMA['tarim']

for site in ('hasturk', 'tarim'):
    plan = {'site': site, 'kategoriler': KATEGORILER, 'urunler': [{
        'ad': AD, 'marka': 'HG', 'sku': SKU, 'kategoriler': ['Torf'], 'fiyat': FIYAT, 'etiketler': ['kdv_20'],
        'gorseller': [GORSEL], 'stok': STOK, 'stoksuzSat': False,
        'metaData': {'slug': SLUG_TARIM if site == 'tarim' else SLUG, 'pageTitle': META[site][0], 'description': META[site][1]},
        'aciklama': ACIKLAMA[site]}]}
    with open(f'veri/yeni-urunler/cikti/hg-asidik-sphagnum-torfu-{site}.json', 'w', encoding='utf-8') as f:
        json.dump(plan, f, ensure_ascii=False, indent=1)
    print(site, 'tamam', len(META[site][0]), len(META[site][1]))

# Mağazada zaten ekli ürünün açıklamasını güncelleme planı (ikas-aciklama-yaz iş akışı; yalnız açıklamaya dokunur)
plan = {'not': 'HG Asidik Sphagnum Torfu 70 Lt: açıklamaya "beyaz çuvalda gönderilmektedir" notu eklendi',
        'urunler': [{'site': site, 'slug': SLUG, 'ad': AD, 'aciklama': ACIKLAMA[site]} for site in ('hasturk', 'tarim')]}
with open('veri/urun-guncelle/hg-sphagnum-not.json', 'w', encoding='utf-8') as f:
    json.dump(plan, f, ensure_ascii=False, indent=1)
