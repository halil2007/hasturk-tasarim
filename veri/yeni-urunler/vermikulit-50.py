# HG Vermikülit 50 Lt: iki mağaza (HasTürk Gübre, Tarım Dünyası) için ürün dosyası üretir.
# Ad, fiyat, stok kodu, kategori ve özellikler iki mağazada aynıdır; açıklama, meta (başlık + açıklama) ve ürün adresi her mağaza için ayrıdır.
# Bilgi kaynağı: ürün görseli (HG Vermikülit toprak düzenleyici, 0–2 mm, ince tane, 50 LT), ürün sahibinin verdiği bilgiler ve
# mağazadaki mevcut HG Vermikülit sayfası (nem tutma, havalandırma, tohum çimlendirme, %10–30 karışım oranı). Fiyat açıklamada geçmez.
# Çıktı: veri/yeni-urunler/cikti/hg-vermikulit-50-lt-hasturk.json, ...-tarim.json  (scripts/ikas-urun-ekle.mjs ile eklenir)
import json, sys

AD = 'HG Vermikülit 50 Lt'
SLUG = {'hasturk': 'hg-vermikulit-50-lt', 'tarim': 'hg-vermikulit-50-litre'}  # iki mağazada adres farklı
SKU = 'HG-VRM-50L'
FIYAT = 1375
STOK = 1000
GORSEL = sys.argv[1] if len(sys.argv) > 1 else None  # görselin kalıcı adresi; verilmezse ürün görselsiz üretilir
KATEGORILER = [{'name': 'Topraklar', 'slug': 'topraklar', 'pageTitle': 'Topraklar', 'description': 'Topraklar', 'children': [
    {'name': 'Toprak Düzenleyiciler ve Katkı Maddeleri', 'slug': 'toprak-duzenleyiciler-ve-katki-maddeleri', 'pageTitle': 'Toprak Düzenleyiciler ve Katkı Maddeleri',
     'description': 'Toprak düzenleyiciler ve katkı maddeleri', 'children': [
         {'name': 'Vermikülit', 'slug': 'vermikulit', 'pageTitle': 'Vermikülit', 'description': 'Vermikülit'}]}]}]

def ul(items): return '<ul>' + ''.join(f'<li>{i}</li>' for i in items) + '</ul>'

OZELLIK = ('<table><thead><tr><th>Özellik</th><th>Değer</th></tr></thead><tbody>'
           '<tr><td>Ürün türü</td><td>Vermikülit, toprak düzenleyici</td></tr>'
           '<tr><td>Tane boyutu</td><td>0–2 mm (ince)</td></tr>'
           '<tr><td>Paket</td><td>50 Lt</td></tr>'
           '<tr><td>Marka</td><td>HG</td></tr></tbody></table>')

BILGI = ('<h2>Ürün Bilgisi</h2>' + ul([
    '<strong>Marka:</strong> HG', '<strong>Stok kodu:</strong> ' + SKU, '<strong>Paket:</strong> 50 Lt',
    '<strong>Tane boyutu:</strong> 0–2 mm (ince)', '<strong>Ürün türü:</strong> Vermikülit, toprak düzenleyici']) +
    '<p><strong>Not:</strong> Ürün beyaz çuvalda gönderilmektedir.</p>')

ACIKLAMA = {
 'hasturk': (
  '<p>HG Vermikülit 50 Lt, 0–2 mm ince tane boyutlu bir toprak düzenleyicidir. Suyu tutup bitkinin ihtiyacı oldukça geri verir, karışımı hafifletir ve köklere hava sağlar. '
  'Tohum çimlendirme, fide yetiştirme ve saksı toprağı karışımlarında kullanılır.</p>'
  '<h2>Ürün Özellikleri</h2>' + OZELLIK +
  '<h2>Vermikülit Ne İşe Yarar?</h2>' + ul([
    '<strong>Nem dengesi:</strong> Suyu sünger gibi depolar, ihtiyaç oldukça geri verir; sulama aralıklarını düzenler.',
    '<strong>Havalandırma ve köklenme:</strong> Karışımı gevşek tutar, köklerin oksijen almasına yardım eder; fideler daha hızlı köklenir.',
    '<strong>Steril ve inorganik yapı:</strong> Yabani ot tohumu, böcek ve hastalık etmeni taşımaz.',
    '<strong>Fazla nemin dengelenmesi:</strong> Suyun ortamda dengeli dağılmasına yardımcı olur.']) +
  '<h2>Nerede Kullanılır?</h2>' + ul([
    '<strong>Tohum çimlendirme ve fide viyolleri:</strong> Ekim kaplarında tek başına ya da torfla karıştırılarak kullanılır. Tohumların üzerine ince bir örtü tabakası olarak serilebilir.',
    '<strong>Saksı toprağı karışımları:</strong> Torf, cocopeat gibi saksı toprağına hacimce %10–30 oranında homojen karıştırılır.']) +
  '<h2>Dikkat Edilecek Noktalar</h2>' + ul([
    'Vermikülit besin kaynağı değildir; bitkinin gübre ihtiyacını ayrıca karşılayın.',
    'Çok süzek ortam isteyen kaktüs ve sukulentlerde, vermikülit yerine perlit ya da pomza tercih edilir.',
    'Suyu iyi tuttuğu için sulamayı ortamın üst kısmı kuruyunca yapın.']) +
  '<h2>Nasıl Kullanılır?</h2><ol>'
  '<li>Vermikülit çuvaldan alınıp doğrudan kullanılabilir; kuru kullanılacaksa karışımı hafifçe nemlendirin.</li>'
  '<li>Saksı karışımı için torf ya da cocopeat ile hacimce %10–30 oranında karıştırın.</li>'
  '<li>Tohum ekiminde viyolü doldurup tohumu yerleştirin, üstünü ince bir vermikülit tabakasıyla örtün.</li>'
  '<li>İlk sulamayı yavaş ve düzenli yapın; sonraki sulamaları ortamın üst kısmı kuruyunca tekrarlayın.</li></ol>'
  + BILGI +
  '<h2>Sık Sorulan Sorular</h2>'
  '<h3>HG Vermikülit 50 Lt hangi tane boyutundadır?</h3><p>0–2 mm, ince tanelidir.</p>'
  '<h3>Saksı toprağına ne kadar karıştırılır?</h3><p>Torf, cocopeat gibi saksı toprağına hacimce %10–30 oranında homojen karıştırılır.</p>'
  '<h3>Tohum çimlendirmede nasıl kullanılır?</h3><p>Ekim kaplarında tek başına ya da torfla karıştırılarak kullanılır; tohumların üzerine ince bir örtü tabakası olarak serilebilir.</p>'
  '<h3>Vermikülit ile perlit arasındaki fark nedir?</h3><p>Vermikülit suyu tutup geri verir; perlit ise suyun süzülmesini ve havalanmayı artırır. Nemli kalmasını istediğiniz karışımlarda vermikülit, süzek karışımlarda perlit kullanılır.</p>'
  '<h3>50 litrelik çuval kaç saksıya yeter?</h3><p>Yalnız vermikülitle doldurulsa yaklaşık beş adet 10 litrelik saksıya yeter; karışımın %10–30\'u olarak kullanıldığında çok daha fazla saksıya yeter.</p>'),
 'tarim': (
  '<p>Tohumun çimlenmesi ve fidenin köklenmesi, ortamın nemi dengeli tutmasına bağlıdır. HG Vermikülit 50 Lt bu iş için kullanılan, 0–2 mm ince tane boyutlu, '
  'suyu tutan ve karışımı hafifleten bir toprak düzenleyicidir.</p>'
  '<h2>Teknik Bilgiler</h2>' + OZELLIK +
  '<h2>Vermikülit Karışıma Ne Katar?</h2>' + ul([
    'Su tutma: suyu depolar ve bitki ihtiyaç duydukça geri verir; sulama aralıklarını düzenler.',
    'Havalanma: ortamı gevşek tutar; kök bölgesine oksijen girişini kolaylaştırır.',
    'Steril yapı: inorganik olduğu için yabani ot tohumu, böcek ya da hastalık etmeni taşımaz.',
    'Nem dengesi: fazla suyun ortamda dengeli dağılmasına yardımcı olur.']) +
  '<h2>Hangi İşlerde Kullanılır?</h2>' + ul([
    'Tohum çimlendirme ve fide viyollerinde: tek başına ya da torfla karıştırılarak kullanılır, tohumun üzerine ince örtü tabakası olarak serilebilir.',
    'Saksı toprağı karışımlarında: torf ya da cocopeat içine hacimce %10–30 oranında karıştırılır.']) +
  '<h2>Hangi Durumlarda Tercih Edilmez?</h2>' + ul([
    'Çok süzek ortam isteyen kaktüs ve sukulentlerde perlit ya da pomza daha uygundur.',
    'Besin içermez; gübreleme ayrıca planlanmalıdır.']) +
  '<h2>Kullanım Adımları</h2><ol>'
  '<li>Vermikülit çuvaldan alınıp doğrudan kullanılabilir.</li>'
  '<li>Fide karışımı için torf ya da cocopeat ile hacimce %10–30 oranında karıştırın.</li>'
  '<li>Ekimde tohumu yerleştirin, üstünü ince bir vermikülit tabakasıyla kapatın.</li>'
  '<li>Sulamayı yavaş yapın; vermikülit suyu tuttuğu için sonraki sulamaları ortamın üstü kuruyunca yapın.</li></ol>'
  + BILGI +
  '<h2>Sık Sorulan Sorular</h2>'
  '<h3>Vermikülit ne için kullanılır?</h3><p>Toprağın nem dengesini iyileştirmek, karışımı hafifletmek ve kök gelişimini desteklemek için kullanılan bir toprak düzenleyicidir.</p>'
  '<h3>Tane boyutu nedir?</h3><p>0–2 mm, ince tane.</p>'
  '<h3>Saksı karışımındaki oran ne olmalı?</h3><p>Hacimce %10–30 oranında homojen karıştırmak yeterlidir.</p>'
  '<h3>Perlit yerine kullanılır mı?</h3><p>Hayır, işlevleri farklıdır. Vermikülit suyu tutar, perlit suyun süzülmesini sağlar. İhtiyaca göre biri ya da ikisi birlikte seçilir.</p>'
  '<h3>50 litre ne kadar karışım yapar?</h3><p>Yalnız vermikülitle doldurulsa yaklaşık beş adet 10 litrelik saksıyı doldurur; karışımın %10–30\'u olarak kullanıldığında çok daha fazla karışım hazırlar.</p>'),
}

META = {
 'hasturk': ('HG Vermikülit 50 Lt, 0-2 mm İnce Tane | HasTürk Gübre',
             'HG Vermikülit 50 Lt: 0–2 mm ince tane toprak düzenleyici. Suyu tutar, kökleri havalandırır; tohum çimlendirme, fide ve saksı karışımları için.'),
 'tarim': ('Vermikülit 50 Litre, İnce Tane | Tarım Dünyası',
           'Tohum çimlendirme ve fide yetiştirmede nemi dengeleyen 50 litrelik HG vermikülit. 0–2 mm ince tane; saksı karışımına hacimce %10–30 katılır.'),
}

for site in ('hasturk', 'tarim'):
    t, d = META[site]
    assert 30 <= len(t) <= 60, (site, len(t), t)
    assert 110 <= len(d) <= 160, (site, len(d), d)
    a = ACIKLAMA[site]
    assert 'beyaz çuvalda gönderilmektedir' in a and '0–2 mm' in a and 'TL' not in a
assert META['hasturk'][0] != META['tarim'][0] and META['hasturk'][1] != META['tarim'][1]
assert ACIKLAMA['hasturk'] != ACIKLAMA['tarim'] and SLUG['hasturk'] != SLUG['tarim']

for site in ('hasturk', 'tarim'):
    plan = {'site': site, 'kategoriler': KATEGORILER, 'urunler': [{
        'ad': AD, 'marka': 'HG', 'sku': SKU, 'kategoriler': ['Vermikülit'], 'fiyat': FIYAT, 'etiketler': ['kdv_20'],
        'gorseller': [GORSEL] if GORSEL else [], 'stok': STOK, 'stoksuzSat': False,
        'metaData': {'slug': SLUG[site], 'pageTitle': META[site][0], 'description': META[site][1]},
        'aciklama': ACIKLAMA[site]}]}
    with open(f'veri/yeni-urunler/cikti/hg-vermikulit-50-lt-{site}.json', 'w', encoding='utf-8') as f:
        json.dump(plan, f, ensure_ascii=False, indent=1)
    print(site, 'tamam', len(META[site][0]), len(META[site][1]), len(ACIKLAMA[site]), 'görsel' if GORSEL else 'GÖRSELSİZ')
