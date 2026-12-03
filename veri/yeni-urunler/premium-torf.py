# HG Güçlendirilmiş Premium Torf 70 Lt: iki mağaza (HasTürk Gübre, Tarım Dünyası) için ürün dosyası üretir.
# Ad, fiyat, stok kodu, kategori ve özellikler iki mağazada aynıdır; açıklama, meta (başlık + açıklama) ve ürün adresi her mağaza için ayrıdır.
# Bilgi kaynağı: ürün görseli ve ürün sahibinin verdiği özellikler (bileşen oranları, kullanım alanları, uygun olmayan alanlar). Fiyat açıklamada geçmez.
# Çıktı: veri/yeni-urunler/cikti/hg-guclendirilmis-premium-torf-hasturk.json, ...-tarim.json  (scripts/ikas-urun-ekle.mjs ile eklenir)
import json

AD = 'HG Güçlendirilmiş Premium Torf 70 Lt – Solucan Gübreli'
SLUG = {'hasturk': 'hg-guclendirilmis-premium-torf-70-lt', 'tarim': 'hg-guclendirilmis-premium-torf-70-litre'}  # iki mağazada adres farklı
SKU = 'HG-PRM-70L'
FIYAT = 1495
STOK = 1000
GORSEL = 'https://raw.githubusercontent.com/halil2007/hasturk-tasarim/936967bf9dc9fc8a9a0d6d560b304fec34f1f118/public/gorsel/hg-guclendirilmis-premium-torf-70-lt.webp'
KATEGORILER = [{'name': 'Topraklar', 'slug': 'topraklar', 'pageTitle': 'Topraklar', 'description': 'Topraklar', 'children': [
    {'name': 'Toprak Düzenleyiciler ve Katkı Maddeleri', 'slug': 'toprak-duzenleyiciler-ve-katki-maddeleri', 'pageTitle': 'Toprak Düzenleyiciler ve Katkı Maddeleri',
     'description': 'Toprak düzenleyiciler ve katkı maddeleri', 'children': [
         {'name': 'Torf', 'slug': 'torf', 'pageTitle': 'Torf', 'description': 'Torf'}]}]}]

def ul(items): return '<ul>' + ''.join(f'<li>{i}</li>' for i in items) + '</ul>'

TABLO = ('<table><thead><tr><th>Bileşen</th><th>Oran (hacimce)</th><th>Karışımdaki görevi</th></tr></thead><tbody>'
         '<tr><td>Cocopeat</td><td>%30</td><td>Nemi tutar, karışımı hafif ve havadar tutar.</td></tr>'
         '<tr><td>Sphagnum torf</td><td>%20</td><td>Lifli yapısıyla su tutmaya ve hafifliğe katkı sağlar.</td></tr>'
         '<tr><td>Tarım perliti</td><td>%30</td><td>Suyun süzülmesini ve köklerin havalanmasını sağlar.</td></tr>'
         '<tr><td>Solucan gübresi</td><td>%20</td><td>Organik besin kaynağıdır.</td></tr></tbody></table>')

BILGI = ('<h2>Ürün Bilgisi</h2>' + ul([
    '<strong>Marka:</strong> HG', '<strong>Stok kodu:</strong> ' + SKU, '<strong>Paket:</strong> 70 Lt',
    '<strong>İçerik (hacimce):</strong> %30 cocopeat, %20 sphagnum torf, %30 tarım perliti, %20 solucan gübresi',
    '<strong>pH:</strong> Nötre yakın']) +
    '<p><strong>Not:</strong> Ürün beyaz çuvalda gönderilecektir.</p>')

UYGUN_DEGIL_HASTURK = ul([
    '<strong>Asit seven bitkiler:</strong> Yaban mersini, ortanca, açelya ve kamelya düşük pH ister. Bu karışımın pH değeri nötre yakındır.',
    '<strong>Orkide:</strong> Orkidenin kökü havada durur, toprakta durmaz; ona çam kabuğu ortamı gerekir.',
    '<strong>Topraksız (hidroponik) tarım:</strong> Solucan gübresi besin kontrolünü bozar; gübresiz bir cocopeat-perlit karışımı gerekir.'])
UYGUN_DEGIL_TARIM = ul([
    '<strong>Yaban mersini, ortanca, açelya, kamelya:</strong> Bu bitkiler düşük pH ister; karışımın pH değeri nötre yakın olduğu için uygun değildir.',
    '<strong>Orkide:</strong> Kökleri havada durur; toprak yerine çam kabuğu ortamında yetişir.',
    '<strong>Hidroponik (topraksız) sistemler:</strong> İçindeki solucan gübresi besin çözeltisinin kontrolünü zorlaştırır; bu sistemlerde gübresiz cocopeat-perlit karışımı kullanılır.'])

ACIKLAMA = {
 'hasturk': (
  '<p>HG Güçlendirilmiş Premium Torf, 70 litrelik hazır bir saksı ve fide toprağıdır. Hacimce %30 cocopeat, %20 sphagnum torf, %30 tarım perliti ve %20 solucan gübresinden oluşur. '
  'Saksı, balkon, fide yetiştirme ve yükseltilmiş bahçe yataklarında doğrudan kullanılır; pH değeri nötre yakındır.</p>'
  '<h2>İçindekiler ve Oranlar</h2>' + TABLO +
  '<h2>Doğrudan Kullanılabileceği Alanlar</h2><p>Başka malzeme eklemeden şu alanlarda kullanılabilir:</p>' + ul([
    '<strong>Saksı ve iç mekân bitkileri:</strong> Salon bitkileri, çiçekler, sarmaşıklar ve saksı ağaçları.',
    '<strong>Balkon ve teras:</strong> Domates, biber, çilek ve marul gibi sebze ve meyveler; fesleğen, nane ve maydanoz gibi aromatik bitkiler.',
    '<strong>Fide yetiştirme ve tohum çimlendirme:</strong> Viyolde ya da küçük saksıda sebze ve çiçek fidesi.',
    '<strong>Saksı değişimi ve şaşırtma:</strong> Bitkiyi büyük saksıya alırken ya da fideyi yerine dikerken.',
    '<strong>Sera ve hobi bahçesi:</strong> Saksılı ve torbalı sebze yetiştiriciliği.',
    '<strong>Yükseltilmiş bahçe yatakları:</strong> Ahşap ve galvaniz bahçe kasaları. Kendin Tasarla ile oluşturduğunuz yatakla birlikte sipariş edilebilir.',
    '<strong>Fidan dikimi:</strong> Meyve ve süs fidanlarında dikim çukurunu doldurmak için.']) +
  '<h2>Karıştırarak Kullanılabileceği Alanlar</h2>' + ul([
    '<strong>Sukulent ve kaktüs:</strong> Aynı miktarda perlit ya da pomza ekleyin; süzülme artar.',
    '<strong>Monstera ve aroid bitkileri:</strong> Biraz çam kabuğu ekleyin; kökler daha iyi havalanır.']) +
  '<h2>Uygun Olmadığı Alanlar</h2>' + UYGUN_DEGIL_HASTURK +
  '<h2>Nasıl Kullanılır?</h2><ol>'
  '<li>Çuvalı açın ve karışımı elinizle ya da kürekle gevşetin.</li>'
  '<li>Saksıyı ya da yatağı doldurun, bitkiyi yerleştirip yanlarını karışımla kapatın.</li>'
  '<li>İlk sulamayı bol yapın; karışım suyu çekip oturur, gerekirse üstüne ekleme yapın.</li>'
  '<li>Sonraki sulamalarda toprağın üst kısmını parmakla kontrol edin; kuruduysa sulayın.</li></ol>'
  + BILGI +
  '<h2>Sık Sorulan Sorular</h2>'
  '<h3>HG Güçlendirilmiş Premium Torfun içinde ne var?</h3><p>Hacimce %30 cocopeat, %20 sphagnum torf, %30 tarım perliti ve %20 solucan gübresi.</p>'
  '<h3>Başka malzeme karıştırmadan kullanabilir miyim?</h3><p>Evet. Salon bitkileri, balkon sebzeleri, fide yetiştirme ve yükseltilmiş bahçe yataklarında doğrudan kullanılır. Sukulent, kaktüs, monstera ve aroid bitkileri için karışıma ek malzeme önerilir.</p>'
  '<h3>Yaban mersini ve ortanca için uygun mu?</h3><p>Hayır. Bu bitkiler düşük pH ister; karışımın pH değeri nötre yakındır.</p>'
  '<h3>Orkide ve hidroponik tarım için uygun mu?</h3><p>Hayır. Orkide çam kabuğu ortamında yetişir; hidroponik sistemlerde solucan gübresi besin kontrolünü bozar.</p>'
  '<h3>70 litrelik çuval kaç saksıya yeter?</h3><p>Yaklaşık yedi adet 10 litrelik saksıyı doldurur.</p>'),
 'tarim': (
  '<p>Fide, sera ve balkon yetiştiriciliğinde en çok sorulan şey şudur: toprak karışımını kendim mi hazırlamalıyım? '
  'HG Güçlendirilmiş Premium Torf hazır bir cevaptır: hacimce %30 cocopeat, %20 sphagnum torf, %30 tarım perliti ve %20 solucan gübresinden oluşan, nötre yakın pH değerli 70 litrelik bir karışımdır.</p>'
  '<h2>Karışımın Bileşenleri Nelerdir?</h2>' + TABLO +
  '<h2>Hangi Bitkilerde Doğrudan Kullanılır?</h2>' + ul([
    'Salon bitkileri, çiçekler, sarmaşıklar ve saksı ağaçları (saksı ve iç mekân).',
    'Balkon ve terasta domates, biber, çilek, marul; fesleğen, nane ve maydanoz gibi aromatik bitkiler.',
    'Sebze ve çiçek fidesi: viyolde ya da küçük saksıda yetiştirme ve tohum çimlendirme.',
    'Saksı değişimi ve şaşırtma: bitkiyi büyük saksıya alırken ya da fideyi yerine dikerken.',
    'Sera ve hobi bahçesinde saksılı ve torbalı sebze yetiştiriciliği.',
    'Ahşap ve galvaniz bahçe kasaları gibi yükseltilmiş bahçe yatakları.',
    'Meyve ve süs fidanlarının dikim çukurunu doldurmak için.']) +
  '<h2>Hangi Bitkilerde Karıştırarak Kullanılır?</h2>' + ul([
    'Sukulent ve kaktüs: aynı miktarda perlit ya da pomza ekleyin; süzülme artar.',
    'Monstera ve aroid bitkileri: biraz çam kabuğu ekleyin; kökler daha iyi havalanır.']) +
  '<h2>Hangi Bitkiler ve Sistemler İçin Uygun Değildir?</h2>' + UYGUN_DEGIL_TARIM +
  '<h2>Kullanım Adımları</h2><ol>'
  '<li>Çuvaldaki karışımı gevşetip dolgu malzemesi olarak doğrudan kullanın.</li>'
  '<li>Saksı, viyol ya da yatağı doldurun; bitkiyi dikin ve etrafını kapatın.</li>'
  '<li>Dikimden sonra iyice sulayın; karışım oturursa eksilen kısmı tamamlayın.</li>'
  '<li>Perlit sayesinde su süzülür; sulamayı toprağın üst kısmı kuruyunca tekrarlayın.</li></ol>'
  + BILGI +
  '<h2>Sık Sorulan Sorular</h2>'
  '<h3>Karışımın pH değeri nedir?</h3><p>Nötre yakındır. Bu yüzden düşük pH isteyen yaban mersini, ortanca, açelya ve kamelya için uygun değildir.</p>'
  '<h3>İçindeki solucan gübresi oranı nedir?</h3><p>Hacimce %20.</p>'
  '<h3>Fide yetiştirmede kullanılır mı?</h3><p>Evet. Viyolde ya da küçük saksıda sebze ve çiçek fidesi yetiştirmek ve tohum çimlendirmek için doğrudan kullanılır.</p>'
  '<h3>Sukulent ve kaktüs için nasıl kullanılır?</h3><p>Aynı miktarda perlit ya da pomza ile karıştırın; süzülme artar.</p>'
  '<h3>70 litre kaç saksıya yeter?</h3><p>Yaklaşık yedi adet 10 litrelik saksıyı doldurur.</p>'),
}

META = {
 'hasturk': ('HG Güçlendirilmiş Premium Torf 70 Lt | HasTürk Gübre',
             'HG Güçlendirilmiş Premium Torf 70 Lt: %30 cocopeat, %20 sphagnum torf, %30 tarım perliti, %20 solucan gübresi. Saksı, balkon ve fide için hazır karışım.'),
 'tarim': ('Premium Torf Karışımı 70 Lt, Cocopeat Perlit | Tarım Dünyası',
           'Cocopeat, sphagnum torf, tarım perliti ve solucan gübresi içeren 70 litrelik HG torf karışımı. Fide, sera ve yükseltilmiş yataklarda doğrudan kullanılır.'),
}

for site in ('hasturk', 'tarim'):
    t, d = META[site]
    assert 30 <= len(t) <= 60, (site, len(t), t)
    assert 110 <= len(d) <= 160, (site, len(d), d)
    a = ACIKLAMA[site]
    assert 'beyaz çuvalda gönderilecektir' in a and '%30' in a and '%20' in a and 'nötre yakın' in a
    assert '1495' not in a and 'TL' not in a  # fiyat açıklamada geçmez
assert META['hasturk'][0] != META['tarim'][0] and META['hasturk'][1] != META['tarim'][1]
assert ACIKLAMA['hasturk'] != ACIKLAMA['tarim'] and SLUG['hasturk'] != SLUG['tarim']
assert 'Kendin Tasarla' in ACIKLAMA['hasturk'] and 'Kendin Tasarla' not in ACIKLAMA['tarim']  # Kendin Tasarla yalnız HasTürk'te var

for site in ('hasturk', 'tarim'):
    plan = {'site': site, 'kategoriler': KATEGORILER, 'urunler': [{
        'ad': AD, 'marka': 'HG', 'sku': SKU, 'kategoriler': ['Torf', 'Topraklar'], 'fiyat': FIYAT, 'etiketler': ['kdv_20'],
        'gorseller': [GORSEL], 'stok': STOK, 'stoksuzSat': False,
        'metaData': {'slug': SLUG[site], 'pageTitle': META[site][0], 'description': META[site][1]},
        'aciklama': ACIKLAMA[site]}]}
    with open(f'veri/yeni-urunler/cikti/hg-guclendirilmis-premium-torf-{site}.json', 'w', encoding='utf-8') as f:
        json.dump(plan, f, ensure_ascii=False, indent=1)
    print(site, 'tamam', len(META[site][0]), len(META[site][1]), len(ACIKLAMA[site]))
