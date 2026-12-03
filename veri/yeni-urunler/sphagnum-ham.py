# HG Saf/Ham Sphagnum Torf 70 Lt: iki mağaza (HasTürk Gübre, Tarım Dünyası) için ürün dosyası üretir.
# Ad, fiyat, stok kodu, kategori ve özellikler iki mağazada aynıdır; açıklama, meta (başlık + açıklama) ve ürün adresi her mağaza için ayrıdır.
# Bilgi kaynağı: ürün görseli (saf/ham sphagnum torf; 0–15 mm; pH 5,5–6,5; 70 LT; sebze, meyve ve süs bitkileri için) ve kullanıcının verdiği bilgiler.
# Çıktı: veri/yeni-urunler/cikti/hg-saf-ham-sphagnum-torf-hasturk.json, ...-tarim.json  (scripts/ikas-urun-ekle.mjs ile eklenir)
import json

AD = 'HG Saf/Ham Sphagnum Torf 70 Lt'
SLUG = {'hasturk': 'hg-saf-ham-sphagnum-torf-70-lt', 'tarim': 'hg-saf-ham-sphagnum-torf-70-litre'}  # iki mağazada adres farklı
SKU = 'HG-SHM-70L'
FIYAT = 1250
STOK = 1000
GORSEL = 'https://raw.githubusercontent.com/halil2007/hasturk-tasarim/08edc351ae6b94679777091fec7245ad8c6db893/public/gorsel/hg-saf-ham-sphagnum-torf-70-lt.webp'
KATEGORILER = [{'name': 'Topraklar', 'slug': 'topraklar', 'pageTitle': 'Topraklar', 'description': 'Topraklar', 'children': [
    {'name': 'Toprak Düzenleyiciler ve Katkı Maddeleri', 'slug': 'toprak-duzenleyiciler-ve-katki-maddeleri', 'pageTitle': 'Toprak Düzenleyiciler ve Katkı Maddeleri',
     'description': 'Toprak düzenleyiciler ve katkı maddeleri', 'children': [
         {'name': 'Torf', 'slug': 'torf', 'pageTitle': 'Torf', 'description': 'Torf'}]}]}]

BILGI = ('<h2>Ürün Bilgisi</h2><ul><li><strong>Marka:</strong> HG</li><li><strong>Stok kodu:</strong> ' + SKU + '</li>'
         '<li><strong>Paket:</strong> 70 Lt</li><li><strong>pH:</strong> 5,5–6,5</li><li><strong>Tane boyutu:</strong> 0–15 mm</li>'
         '<li><strong>Kullanım alanı:</strong> Sebze, meyve ve süs bitkileri</li></ul>'
         '<p><strong>Not:</strong> Ürün beyaz çuvalda gönderilmektedir.</p>')

ACIKLAMA = {
 'hasturk': (
  '<p>HG Saf/Ham Sphagnum Torf, pH değeri 5,5–6,5 aralığında olan, 0–15 mm tane boyutlu 70 litrelik bir torf ürünüdür. Ürün üzerinde sebze, meyve ve süs bitkileri için olduğu belirtilir; '
  'saksı ve dikim karışımlarını hazırlarken temel malzeme olarak kullanılır.</p>'
  '<h2>Öne Çıkanlar</h2><ul>'
  '<li><strong>pH 5,5–6,5:</strong> Hafif asidik aralık; sebze, meyve ve süs bitkilerinin birçoğunun istediği değerlere yakındır.</li>'
  '<li><strong>0–15 mm tane boyutu:</strong> İnce lifler ile iri parçalar bir arada; karışımda havalanma ve su tutma dengesi sağlar.</li>'
  '<li><strong>Sphagnum torfu:</strong> Sphagnum (turba yosunu) kökenli, saf/ham torf.</li>'
  '<li><strong>70 litre:</strong> Birden fazla saksı, fide kasası ya da yetiştirme yatağı için tek torbada geniş hacim.</li></ul>'
  '<h2>Nerede Kullanılır?</h2>'
  '<p>Sebze ve meyve fidelerinin saksı karışımlarında, süs bitkilerinin harcında ve yetiştirme yataklarında toprağı hafifletmek ile nem tutmayı artırmak için kullanılır. '
  'Yaban mersini gibi pH 3,5–4,5 aralığı isteyen asit seven bitkiler için daha düşük pH değerli asidik torf gerekir.</p>'
  '<h2>Nasıl Kullanılır?</h2><ol>'
  '<li>Kuru torf suyu zor alır; kullanmadan önce torfu nemlendirip birkaç saat bekletin.</li>'
  '<li>Nemlendirilmiş torfu bahçe toprağı, perlit, cocopeat veya kompost ile karıştırın. Genel öneri olarak torf, karışımın hacimce yaklaşık üçte biri ile yarısı arasında olabilir; bitkinin ihtiyacına göre ayarlayın.</li>'
  '<li>Fideyi dikin ve bol su verin; sonraki günlerde karışımın hem kurumasına hem de suda kalmasına dikkat edin.</li>'
  '<li>Torf tek başına besin kaynağı değildir; bitkinin ihtiyacına uygun gübre programını ayrıca uygulayın.</li></ol>'
  + BILGI +
  '<h2>Sık Sorulan Sorular</h2>'
  '<h3>Bu torfun pH değeri nedir?</h3><p>Ürün üzerinde pH 5,5–6,5 olarak belirtilir.</p>'
  '<h3>Hangi bitkiler için kullanılır?</h3><p>Ürün üzerinde sebze, meyve ve süs bitkileri için olduğu belirtilir. Asit seven bitkiler için pH değeri daha düşük bir asidik torf tercih edilmelidir.</p>'
  '<h3>Torfu tek başına kullanabilir miyim?</h3><p>Saksı ve dikim karışımlarında genellikle diğer malzemelerle birlikte kullanılır. Torf tek başına besin sağlamaz; gübreyi ayrıca vermeniz gerekir.</p>'
  '<h3>70 litrelik torba kaç saksıya yeter?</h3><p>10 litrelik bir saksının tamamı torfla doldurulsa yaklaşık yedi saksılık hacimdir. Torf karışımın bir bölümü olarak kullanıldığında daha fazla saksıya yeter.</p>'),
 'tarim': (
  '<p>Fide yetiştiren, sebze yatağı hazırlayan ya da süs bitkilerini saksıda büyüten herkesin ilk sorusu aynıdır: Toprak karışımı hem nemi tutsun hem de köke hava versin. '
  'HG Saf/Ham Sphagnum Torf, bu karışımların temel malzemelerinden biri olarak kullanılan, pH değeri 5,5–6,5 aralığında, 0–15 mm tane boyutlu 70 litrelik bir torftur.</p>'
  '<h2>Torf Karışımda Ne İşe Yarar?</h2>'
  '<p>Sphagnum (turba yosunu) torfu lifli yapısıyla karışımı hafifletir, suyu tutar ve köke havalanma alanı bırakır. 0–15 mm tane aralığı, ince ve iri parçaların bir arada olduğu bir yapı sağlar. '
  'pH 5,5–6,5 aralığı hafif asidik tarafa denk gelir; sebze, meyve ve süs bitkilerinin birçoğu bu aralığa yakın değerleri sever. Yaban mersini gibi pH 3,5–4,5 isteyen bitkiler için daha asidik bir torf seçilmelidir.</p>'
  '<h2>Karışım Hazırlama Adımları</h2><ol>'
  '<li>Torfu kullanmadan önce nemlendirin; kuru torf suyu zor kabul eder.</li>'
  '<li>Nemli torfu bahçe toprağı, perlit, cocopeat ya da kompostla karıştırın. Genel öneri olarak torf karışımın hacimce üçte biri ile yarısı arasında tutulabilir.</li>'
  '<li>Karışımı saksıya, fide kasasına ya da yetiştirme yatağına doldurup bitkiyi dikin, iyice sulayın.</li>'
  '<li>Torf besin sağlamaz; bitkiye uygun gübre programını ayrıca planlayın.</li></ol>'
  '<h2>Hangi Bitkilerde Kullanılır?</h2>'
  '<p>Ürün üzerinde sebze, meyve ve süs bitkileri için olduğu belirtilir: domates, biber gibi sebze fidelerinde, meyve fidanlarının saksı karışımında ve çiçekli süs bitkilerinin harcında karışım malzemesi olarak değerlendirilebilir.</p>'
  + BILGI +
  '<h2>Sık Sorulan Sorular</h2>'
  '<h3>pH değeri kaç?</h3><p>Ürün üzerinde pH 5,5–6,5 olarak belirtilir.</p>'
  '<h3>Tane boyutu nedir?</h3><p>Ürün üzerinde 0–15 mm olarak belirtilir.</p>'
  '<h3>70 litre ne kadar karışım yapar?</h3><p>10 litrelik bir saksının tamamı torfla doldurulsa yaklaşık yedi saksılık hacimdir. Torf karışımın üçte biri ile yarısı kadar kullanılırsa çok daha fazla karışım hazırlanır.</p>'),
}

META = {
 'hasturk': ('HG Saf/Ham Sphagnum Torf 70 Lt pH 5,5–6,5 | HasTürk Gübre',
             'HG Saf/Ham Sphagnum Torf 70 Lt: pH 5,5–6,5, 0–15 mm. Sebze, meyve ve süs bitkilerinin saksı ve dikim karışımlarına katılan sphagnum torfu.'),
 'tarim': ('Saf Sphagnum Torf 70 Lt, Sebze ve Meyve İçin | Tarım Dünyası',
           'Sebze fideleri, meyve fidanları ve süs bitkileri için 70 litrelik HG sphagnum torfu. pH 5,5–6,5, tane boyutu 0–15 mm; saksı ve yetiştirme karışımı için.'),
}

for site in ('hasturk', 'tarim'):
    t, d = META[site]
    assert 30 <= len(t) <= 60, (site, len(t), t)
    assert 110 <= len(d) <= 160, (site, len(d), d)
assert META['hasturk'][0] != META['tarim'][0] and META['hasturk'][1] != META['tarim'][1]
assert ACIKLAMA['hasturk'] != ACIKLAMA['tarim'] and SLUG['hasturk'] != SLUG['tarim']
for site in ('hasturk', 'tarim'):
    assert 'beyaz çuvalda gönderilmektedir' in ACIKLAMA[site] and '5,5–6,5' in ACIKLAMA[site]

for site in ('hasturk', 'tarim'):
    plan = {'site': site, 'kategoriler': KATEGORILER, 'urunler': [{
        'ad': AD, 'marka': 'HG', 'sku': SKU, 'kategoriler': ['Torf'], 'fiyat': FIYAT, 'etiketler': ['kdv_20'],
        'gorseller': [GORSEL], 'stok': STOK, 'stoksuzSat': False,
        'metaData': {'slug': SLUG[site], 'pageTitle': META[site][0], 'description': META[site][1]},
        'aciklama': ACIKLAMA[site]}]}
    with open(f'veri/yeni-urunler/cikti/hg-saf-ham-sphagnum-torf-{site}.json', 'w', encoding='utf-8') as f:
        json.dump(plan, f, ensure_ascii=False, indent=1)
    print(site, 'tamam', len(META[site][0]), len(META[site][1]))
