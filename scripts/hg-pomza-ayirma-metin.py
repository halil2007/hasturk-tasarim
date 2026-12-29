#!/usr/bin/env python3
# HG pomzalar: 35 Lt AYRI ürün, 5 ve 10 Lt ayrı bir VARYANTLI ürün (sahibinin düzeltmesi, 29 Aralık 2026).
# Aynı gün 5/10 Lt, 35 Lt ürününe varyant olarak eklenmişti (hg-pomza-varyant-metin.py); sahibi bunu istemedi.
#  1) 35 Lt ürünlerinin metin.json'u varyant öncesine (a13e4064) döner: ad ve meta başlık "35 Lt" ile, 5/10 Lt anlatımı yok.
#     Gönderim notu her sitede "Beyaz çuvalda gönderilecektir." (te/tk'daki eski not bununla değişir; hg/td/hasturk_asil'e eklenir).
#     35 Lt metnine notun ardından küçük paket ürününe tek satır bağlantı (sahibinin onayı).
#  2) Üç yeni ürün (5 Lt / 10 Lt, "Farklı Paket Seçeneği"): veri/tohumexpress/yeni-topraklar/<yeni-slug>/metin.json.
#     Küçük paket açısı (ev bitkisi, balkon, saksı değiştirme, yüzey örtüsü, ilk deneme); 35 Lt sayfasıyla aynı arama niyetine girmez.
#     Bilgi yalnız ürün metinlerinden: tane boyu, hacim ±%10; kırmızılarda ağırlık 35 Lt = ortalama 20 kg'a oranla yaklaşık (beyazda yok).
#     Miktar hesapları aritmetiktir (litre / oran, saksı tabanı πr² × kalınlık) ve "yaklaşık" diye yazılır.
#     hg (HasTürk) = hasturk_asil (asıl metin doğrudan yayına). Meta başlık = ad; meta açıklamada HG ve boy listesi yok.
# Fiyat: 5 Lt 150,42 / 10 Lt 284,13 TL (litre başına 35 Lt, 5 Lt'den %15, 10 Lt'den %10 ucuz), stok 1000.
#   python3 scripts/hg-pomza-ayirma-metin.py
import json, os, re, subprocess
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, R, R2 = 'hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-35-lt', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm-35-lt'
YENI = {W: 'hg-premium-elenmis-beyaz-pomza-4-8-mm', R: 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-4-8-mm', R2: 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm'}
AD_YENI = {W: 'HG Premium Elenmiş Beyaz Pomza Volkanik Taş 4-8 mm', R: 'HG Premium Elenmiş Kırmızı Pomza Lav Taşı 4-8 mm', R2: 'HG Premium Elenmiş Kırmızı Pomza Lav Taşı 8-16 mm'}
KOD = {W: 'HG-PMZ-', R: 'HG-KPZ-', R2: 'HG-KPZ816-'}
F5, F10 = round(895 / 35 / 0.85 * 5, 2), round(895 / 35 / 0.90 * 10, 2)
assert (F5, F10) == (150.42, 284.13)
NOT = 'Beyaz çuvalda gönderilecektir.'
OLCU = re.compile(r'\d+(?:[.,]\d+)?\s*(?:lt|l|litre|kg|g|gr|ml)?(?:\s*(?:[-–—/|]|,\s|\bve\b|\bile\b)\s*\d+(?:[.,]\d+)?\s*(?:lt|l|litre|kg|g|gr|ml)?)+\s*(?:lt|l|litre|litrelik|kg|g|gr|ml)\b', re.I)
def paket(s): return os.path.join(KOK, 'veri/tohumexpress/yeni-topraklar', s)
def bir(a, eski, yeni):
    assert a.count(eski) == 1, (eski[:70], a.count(eski)); return a.replace(eski, yeni)

# 1) 35 Lt: varyant öncesi metin + gönderim notu
for s in (W, R, R2):
    M = json.loads(subprocess.run(['git', '-C', KOK, 'show', 'a13e4064:veri/tohumexpress/yeni-topraklar/%s/metin.json' % s], capture_output=True, check=True).stdout)
    assert M['ad'].endswith(' 35 Lt') and 'varyant' not in M
    for site in ('te', 'tk', 'hg', 'td', 'hasturk_asil'):
        a = M[site]['aciklama']
        if site == 'te': a = bir(a, '<p><strong>Not:</strong> Ürün beyaz çuvalda gönderilmektedir.</p>', '<p><strong>Not:</strong> ' + NOT + '</p>')
        elif site == 'tk': a = bir(a, '<p><strong>Gönderim:</strong> Ürün beyaz çuval içinde gönderilir.</p>', '<p><strong>Gönderim notu:</strong> ' + NOT + '</p>')
        else:
            i = a.index('</tbody></table>') + len('</tbody></table>')
            a = a[:i] + '<p><strong>Not:</strong> ' + NOT + '</p>' + a[i:]
        assert a.count(NOT) == 1 and not re.search(r'(?<![–\-\d])\b(5|10) ?(Lt|litre)', a), (s, site)
        # Küçük paket ürününe tek satır bağlantı (sahibinin onayı, 29 Aralık 2026); notun hemen ardından, her sitede farklı ifade
        y = '<a href="/%s">%s</a>' % (YENI[s], AD_YENI[s])
        bag = {'te': 'Saksı ve balkon için 5 Lt ve 10 Lt paketler ayrı üründe: %s.',
               'tk': 'Az miktar gereken saksı işleri için 5 ve 10 litrelik paketler ayrı bir üründe bulunur: %s.',
               'td': 'Küçük saksı ve balkon işleri için 5 Lt ve 10 Lt paketler ayrı bir üründür: %s.',
               'hg': 'Birkaç saksı ya da balkon için 5 ve 10 litrelik paketler ayrı üründe sunulur: %s.'}[site if site in ('te', 'tk', 'td') else 'hg'] % y
        i = a.index(NOT) + len(NOT); i = a.index('</p>', i) + 4
        a = a[:i] + '<p>' + bag + '</p>' + a[i:]
        M[site]['aciklama'] = a
        assert M[site]['metab'] == M['ad'] and 'HG' not in M[site]['meta'], (s, site)
    open(os.path.join(paket(s), 'metin.json'), 'w', encoding='utf-8').write(json.dumps(M, ensure_ascii=False, indent=1) + '\n')
    print('35 Lt geri:', s, '|', M['ad'])

# 2) Yeni 5/10 Lt ürünleri
P = {
 W: dict(ad='HG Premium Elenmiş Beyaz Pomza Volkanik Taş 4-8 mm', mm='4-8', tas='beyaz pomza', Tas='Beyaz pomza', kirmizi=False,
         malzeme='Beyaz pomza (doğal volkanik taş), elenmiş',
         bitki='Ev bitkileri, kaktüs, sukulent, bonsai ve kuru ortamı seven saksı bitkileri',
         isler='ev bitkisi, kaktüs ve sukulent saksılarının karışımına katmak, birkaç saksının dibine drenaj katmanı sermek ve saksı yüzeyini örtmek',
         yuzey='Açık renkli taneler saksı yüzeyinde sade bir görünüm verir; perlitten ağır olduğu için sulamada yüzeye çıkıp dağılmaz.',
         esler=[(R, '4-8 mm kırmızı lav taşı'), (R2, '8-16 mm kırmızı lav taşı')]),
 R: dict(ad='HG Premium Elenmiş Kırmızı Pomza Lav Taşı 4-8 mm', mm='4-8', tas='kırmızı lav taşı', Tas='Kırmızı lav taşı', kirmizi=True,
         malzeme='Kırmızı pomza (doğal volkanik lav taşı), elenmiş',
         bitki='Ev bitkileri, kaktüs, sukulent, bonsai ve teraryum bitkileri',
         isler='kaktüs, sukulent ve bonsai saksılarının karışımına katmak, küçük bir teraryumun ya da birkaç saksının dibine drenaj katmanı sermek ve saksı yüzeyine renkli örtü yapmak',
         yuzey='Doğal kırmızı-kahve rengi yeşil yaprakla belirgin bir zıtlık kurar; renk taşın kendisinindir, boya içermez. İlk yıkamada tozdan dolayı su renklenebilir.',
         esler=[(R2, '8-16 mm kırmızı lav taşı'), (W, '4-8 mm beyaz pomza')]),
 R2: dict(ad='HG Premium Elenmiş Kırmızı Pomza Lav Taşı 8-16 mm', mm='8-16', tas='iri taneli kırmızı lav taşı', Tas='İri taneli kırmızı lav taşı', kirmizi=True,
          malzeme='Kırmızı pomza (doğal volkanik lav taşı), elenmiş',
          bitki='Büyük saksılardaki ev ve balkon bitkileri, kaktüs, sukulent, bonsai ve teraryumlar',
          isler='birkaç büyük saksının ya da bir balkon saksılığının dibine drenaj katmanı sermek ve büyük saksıların yüzeyini örtmek',
          yuzey='İri kırmızı-kahve taneler büyük saksıların yüzeyinde belirgin bir doku oluşturur; renk doğaldır, boya içermez.',
          esler=[(R, '4-8 mm kırmızı lav taşı'), (W, '4-8 mm beyaz pomza')]),
}
AGIR = 'Yaklaşık 3 kg (5 Lt), yaklaşık 6 kg (10 Lt); 35 litrenin ortalama 20 kg ağırlığına oranla hesaplanmış yaklaşık değerdir, doğal taşta tane dağılımına ve neme göre değişir'

def miktar(s):
    """[(iş, 5 Lt, 10 Lt)] — aritmetik: karışım = taş / oran; saksı tabanı πr² × 2–3 cm; yüzey = hacim / kalınlık."""
    if s == R2:
        return [('Dip drenajı, 30 cm çaplı saksı (2–3 cm)', 'yaklaşık 2–3 saksı', 'yaklaşık 4–7 saksı'),
                ('Saksılık ya da teraryum tabanı (2–3 cm)', 'yaklaşık 0,17–0,25 m²', 'yaklaşık 0,33–0,5 m²'),
                ('Yüzey örtüsü (yaklaşık 2 cm)', 'yaklaşık 0,25 m²', 'yaklaşık 0,5 m²')]
    r = [('Saksı karışımı, hacimce %20 taş', 'yaklaşık 25 litre karışım', 'yaklaşık 50 litre karışım'),
         ('Kaktüs-sukulent karışımı, taş üçte bir', 'yaklaşık 15 litre karışım', 'yaklaşık 30 litre karışım'),
         ('Dip drenajı, 20 cm çaplı saksı (2–3 cm)', 'yaklaşık 5–7 saksı', 'yaklaşık 10–15 saksı'),
         ('Yüzey örtüsü (yaklaşık 1 cm)', 'yaklaşık 0,5 m²', 'yaklaşık 1 m²')]
    if s == R: r.insert(3, ('Teraryum tabanı (2–3 cm)', 'yaklaşık 0,17–0,25 m²', 'yaklaşık 0,33–0,5 m²'))
    return r

def tablo_ozellik(p):
    t = '<tr><th>Malzeme</th><td>%s</td></tr><tr><th>Tane boyutu</th><td>%s mm</td></tr>' % (p['malzeme'], p['mm'])
    if p['kirmizi']: t += '<tr><th>Renk</th><td>Kırmızı-kahve tonları (doğal, boyasız)</td></tr>'
    t += '<tr><th>Paket</th><td>5 Lt ya da 10 Lt (hacim ±%10)</td></tr>'
    if p['kirmizi']: t += '<tr><th>Ağırlık</th><td>' + AGIR + '</td></tr>'
    t += '<tr><th>Ambalaj</th><td>Beyaz çuval</td></tr><tr><th>Uygun bitkiler</th><td>%s</td></tr>' % p['bitki']
    return '<table><tbody>' + t + '</tbody></table>'

def tablo_miktar(s, basliklar=('İş', '5 Lt', '10 Lt')):
    return ('<table><thead><tr>' + ''.join('<th>%s</th>' % b for b in basliklar) + '</tr></thead><tbody>'
            + ''.join('<tr><td>%s</td><td>%s</td><td>%s</td></tr>' % x for x in miktar(s)) + '</tbody></table>')

def bag35(s, metin): return '<a href="/%s">%s</a>' % (s, metin)
def esler(p, kalip):
    a, b = ['<a href="/%s">%s</a>' % (YENI[e], t) for e, t in p['esler']]
    return kalip % (a, b)

def adimlar(s):
    if s == R2:
        return ['Taşları bir kapta suyla çalkalayıp tozunu giderin ve süzdürün.', 'Saksının ya da saksılığın dibine 2–3 cm taş serin.',
                'Üzerine bitkinin toprağını doldurun ve bitkiyi dikin.', 'İsterseniz toprağın üstüne yaklaşık 2 cm taş serin.']
    return ['Taşları bir kapta suyla çalkalayıp tozunu giderin ve süzdürün.', 'Yeni saksının dibine 2–3 cm taş serin.',
            'Saksı toprağına bitkinin ihtiyacına göre hacimce %5–20 taş karıştırın; kaktüs ve sukulentte payı karışımın üçte biri ile yarısına çıkarın.',
            'Bitkiyi bu karışıma dikin; isterseniz yüzeye ince bir kat taş serin.']

def tane(s, p):
    if s == R2:
        return ('8-16 mm iri tanedir. Taneler arasındaki boşluk büyük olduğu için su hızlı süzülür; bu boy dip drenaj katmanında ve büyük saksıların yüzeyinde kullanılır. '
                'Küçük saksıların karışımında iri taneler eşit dağılmaz; bu iş için ' + '<a href="/%s">4-8 mm boy</a> daha uygundur.' % YENI[R])
    return ('4-8 mm orta tanedir; küçük ve orta boy saksıların karışımına eşit dağılır, saksı yüzeyinde ince ve düzenli bir doku verir.')

def ev(s, site):
    if s == R2: return {'te': 'Büyük saksılarda dip drenajı ve yüzey örtüsü olarak kullanılır.', 'td': 'Büyük saksılarda dipte drenaj, üstte yüzey örtüsü olarak kullanılır.',
                        'ha': 'Ev ve balkondaki büyük saksılarda dip drenajı ve yüzey örtüsü olarak kullanılır; küçük saksı karışımı için 4-8 mm boy seçilir.'}[site]
    return {'te': 'Saksı karışımına katkı, dip drenajı ve yüzey örtüsü olarak kullanılır.', 'td': 'Saksı karışımında katkı, dipte drenaj ve üstte yüzey örtüsü olarak kullanılır.',
            'ha': 'Ev bitkisi saksılarında karışım katkısı, dip drenajı ve yüzey örtüsü olarak kullanılır.'}[site]

def te(s, p):
    a = '<p><strong>%s</strong>, %s mm' % (p['ad'], p['mm'])
    a += (' tane boyunda elenmiş doğal volkanik taşın <strong>5 ve 10 litrelik küçük paketidir</strong>. Az miktarda taş gereken işler içindir: %s. '
          'Taneler gözeneklidir; fazla suyun süzülmesine ve köklerin havalanmasına yardımcı olur. Elendiği için tozu ve ince parçası azdır.</p>') % p['isler']
    a += '<h2>Teknik özellikler</h2>' + tablo_ozellik(p) + '<p><strong>Not:</strong> ' + NOT + '</p>'
    a += '<h2>Küçük paket ne kadar iş görür?</h2><p>Aşağıdaki değerler hacimden yapılan yaklaşık hesaplardır; doğal taşta hacim ±%10 sapabilir.</p>' + tablo_miktar(s)
    a += '<h2>Saksı değiştirirken kullanım</h2><ol>' + ''.join('<li>%s</li>' % x for x in adimlar(s)) + '</ol>'
    a += '<p><em>Oranlar genel kullanım içindir; ürün etiketindeki talimat önceliklidir.</em></p>'
    a += '<h2>Tane boyu: %s mm</h2><p>%s %s</p>' % (p['mm'], tane(s, p), p['yuzey'])
    a += ('<p>Bahçe toprağı, geniş yüzeyler ya da çok sayıda saksı için aynı taşın %s ayrı bir üründür. %s</p>'
          % (bag35(s, '35 litrelik çuvalı'), esler(p, 'Küçük paket olarak ayrıca %s ve %s da bulunur.')))
    a += '<h3>Sık sorulanlar</h3>'
    a += '<p><strong>5 litre mi, 10 litre mi?</strong> %s</p>' % sec(s, 'te')
    a += '<p><strong>Ev içindeki saksılarda kullanılır mı?</strong> Evet. Mineraldir; çürümez, besin içermez. ' + ev(s, 'te') + ' Çuvalda toz olabileceği için kullanmadan önce suda çalkalamak yeterlidir.</p>'
    a += '<p><strong>Küçük pakette taş farklı mı?</strong> Hayır. Tane boyu (%s mm) ve hacim toleransı (±%%10) 35 litrelik çuvalla aynıdır; yalnız paket hacmi küçüktür.</p>' % p['mm']
    return a

def sec(s, site):
    if s == R2:
        t = {'te': '5 litre birkaç büyük saksının dip drenajına ya da yüzeyine yeter; 10 litre bir balkon saksılığının tabanı ya da drenajla yüzey örtüsünün birlikte yapılacağı birkaç saksı içindir.',
             'tk': '5 litre, 30 cm çaplı 2–3 saksının dibine yeter. Bir balkon saksılığının tabanı ya da drenaj ile yüzey örtüsü birlikte yapılacaksa 10 litre seçilir.',
             'td': 'Birkaç büyük saksının dibi ya da yüzeyi için 5 litre yeterlidir; saksılık tabanı ya da birden çok saksıda hem dip hem yüzey için 10 litre seçilir.',
             'ha': '5 litre, 30 cm çaplı yaklaşık 2–3 saksının dip drenajı ya da yaklaşık 0,25 m² yüzey örtüsü içindir. 10 litre bir balkon saksılığının tabanına ya da dip drenajı ile yüzey örtüsünün birlikte yapılacağı birkaç saksıya yeter.'}
    else:
        t = {'te': '5 litre birkaç saksının karışımı ya da taşı ilk kez denemek için yeterlidir; 10 litre birden çok bitkinin saksısını değiştirirken karışım, dip drenajı ve yüzey örtüsünü birlikte yapmaya yeter.',
             'tk': 'Birkaç saksının harcı ya da taşı ilk kez denemek için 5 litre yeterlidir. Aynı gün birkaç bitkinin saksısı değişecek, karışım ve dip katmanı birlikte yapılacaksa 10 litre seçilir.',
             'td': 'Birkaç saksı ya da ilk deneme için 5 litre yeterlidir; birden çok bitkinin saksısı değiştirilecek ve karışımla birlikte dip drenajı da yapılacaksa 10 litre seçilir.',
             'ha': '5 litre, hacimce %20 taşla yaklaşık 25 litre saksı karışımı ya da 20 cm çaplı yaklaşık 5–7 saksının dip drenajı içindir; taşı ilk kez deneyecekler için de bu miktar yeterlidir. 10 litre, birden çok bitkinin saksısı değiştirilirken karışım, dip drenajı ve yüzey örtüsünün birlikte yapılmasına yeter.'}
    return t[site]

def tk(s, p):
    a = '<p><strong>%s</strong>; %s mm boyuna elekten geçirilmiş doğal volkanik taşın 5 ve 10 litrelik paketleridir. ' % (p['ad'], p['mm'])
    a += 'Ev ve balkon bitkilerinde az miktar taş gereken işler için hazırlanmıştır: %s. Gözenekli taneler harcın fazla suyunu akıtır, köklere hava kazandırır; içinde toz ve ufak parça azdır.</p>' % p['isler']
    a += '<h2>Ürün bilgileri</h2>' + tablo_ozellik(p) + '<p><strong>Gönderim notu:</strong> ' + NOT + '</p>'
    a += '<h2>Hangi paket kaç saksıya yeter?</h2><ul>'
    for x in miktar(s): a += '<li><strong>%s:</strong> 5 Lt ile %s, 10 Lt ile %s.</li>' % x
    a += '</ul><p><em>Hesaplar yaklaşıktır; doğal taşta hacim yüzde 10’a kadar farklı olabilir. Ürün etiketindeki talimat önceliklidir.</em></p>'
    a += '<h2>Tane boyu ve görünüm</h2><p>%s %s</p>' % (tane(s, p), p['yuzey'])
    a += '<h2>Saksı yenilerken</h2><p>' + ' '.join(adimlar(s)) + '</p>'
    a += '<p>Bahçe, geniş yüzey ya da çok sayıda saksı söz konusuysa aynı taşın %s ayrı ürün olarak bulunur. %s</p>' % (bag35(s, '35 litrelik çuvalı'), esler(p, 'Aynı küçük paketlerde %s ile %s da vardır.'))
    a += '<h3>Sorular</h3>'
    a += '<p><strong>Hangisi seçilmeli, 5 mi 10 mu?</strong> %s</p>' % sec(s, 'tk')
    a += '<p><strong>Salonda, ev içinde kullanılır mı?</strong> Evet; mineral bir taştır, çürümez ve besin içermez. Toz olmaması için kullanmadan önce suda çalkalanır.</p>'
    a += '<p><strong>35 litrelikten farkı var mı?</strong> Yok; tane boyu %s mm ve hacim toleransı ±%%10 aynıdır, yalnız paket küçüktür.</p>' % p['mm']
    return a

def td(s, p):
    a = '<p><strong>Kısaca:</strong> %s; %s mm boyunda elenmiş doğal volkanik taşın 5 ve 10 litrelik paketidir. ' % (p['ad'], p['mm'])
    a += 'Küçük saksı, balkon ve ev bitkisi işleri içindir: %s. %s</p>' % (p['isler'], NOT)
    a += '<h2>Hızlı Bilgi</h2>' + tablo_ozellik(p)
    a += '<h2>Küçük Paket Hangi İşe Ne Kadar Yeter?</h2>' + tablo_miktar(s, ('Kullanım', '5 Lt', '10 Lt'))
    a += '<p><em>Değerler hacimden yapılmış yaklaşık hesaplardır; doğal taşta hacim ±%10 sapabilir. Ürün etiketindeki talimat önceliklidir.</em></p>'
    a += '<h2>Saksı Değiştirirken Nasıl Kullanılır?</h2><ol>' + ''.join('<li>%s</li>' % x for x in adimlar(s)) + '</ol>'
    a += '<h2>%s mm Tane Ne Demek?</h2><p>%s %s</p>' % (p['mm'], tane(s, p), p['yuzey'])
    a += '<p>Bahçe toprağı ve geniş yüzeyler için aynı taşın %s ayrı bir ürün olarak sunulur.</p>' % bag35(s, '35 litrelik çuvalı')
    a += '<h2>Sık Sorulan Sorular</h2>'
    a += '<p><strong>5 litre mi, 10 litre mi seçilmeli?</strong> %s</p>' % sec(s, 'td')
    a += '<p><strong>Ev bitkilerinde kullanılır mı?</strong> Evet. Mineraldir; çürümez ve besin içermez. ' + ev(s, 'td') + ' Kullanmadan önce suda çalkalamak tozunu giderir.</p>'
    a += '<p><strong>Küçük paketteki taş 35 litrelikle aynı mı?</strong> Evet; tane boyu (%s mm) ve hacim toleransı (±%%10) aynıdır.</p>' % p['mm']
    return a

def ha(s, p):
    a = '<p><strong>Kısaca:</strong> %s, %s mm boyuna elenmiş doğal volkanik taşın 5 ve 10 litrelik küçük paketidir. ' % (p['ad'], p['mm'])
    a += ('Bahçe ölçeğinde değil, saksı ölçeğinde iş görenler için hazırlanmıştır: %s. Taneler gözeneklidir; fazla suyun süzülmesine, köklerin havalanmasına yardımcı olur '
          've karışımın sıkışmasını önler. Mineral olduğu için çürümez, besin içermez; toprağa katılarak ya da toprağın altına ve üstüne serilerek kullanılır.</p>') % p['isler']
    a += '<h2>Ürün Özeti</h2>' + tablo_ozellik(p) + '<p><strong>Not:</strong> ' + NOT + '</p>'
    a += ('<h2>5 ve 10 Litre Hangi İşe Ne Kadar Yeter?</h2><p>Küçük pakette en sık sorulan şey miktarın yetip yetmeyeceğidir. Aşağıdaki değerler hacimden yapılan hesaplardır: '
          'karışım için taş hacmi orana bölünür, saksı dibi için saksı tabanının alanı katman kalınlığıyla çarpılır. Doğal taşta hacim ±%10 sapabildiği için sonuçlar yaklaşıktır.</p>')
    a += tablo_miktar(s, ('Kullanım', '5 Lt paket', '10 Lt paket'))
    a += '<h2>Adım Adım: Saksı Değiştirirken Kullanım</h2><ol>' + ''.join('<li>%s</li>' % x for x in adimlar(s)) + '</ol>'
    a += '<p><em>Oranlar genel kullanım içindir; ürün etiketindeki talimat önceliklidir.</em></p>'
    a += '<h2>Tane Boyutu: %s mm</h2><p>%s</p><h2>Yüzey Örtüsü Olarak</h2><p>Saksı yüzeyine serilen ince taş katmanı toprağın kabuk bağlamasını ve sulamada sıçrayan suyla yaprakların kirlenmesini azaltır. %s</p>' % (p['mm'], tane(s, p), p['yuzey'])
    a += '<h2>Küçük Paket mi, 35 Litrelik Çuval mı?</h2><table><thead><tr><th>İhtiyaç</th><th>Uygun paket</th></tr></thead><tbody>'
    a += '<tr><td>Taşı ilk kez denemek, birkaç saksı</td><td>5 Lt</td></tr><tr><td>Birden çok bitkinin saksısını değiştirmek, karışım ve dip drenajı birlikte</td><td>10 Lt</td></tr>'
    a += '<tr><td>Bahçe toprağı, bahçe yatağı, geniş yüzey, çok sayıda saksı</td><td>%s (ayrı ürün)</td></tr></tbody></table>' % bag35(s, '35 Lt çuval')
    a += '<p>%s</p>' % esler(p, 'Aynı 5 ve 10 litrelik paketlerde %s ve %s da vardır.')
    a += '<h2>Sık Sorulan Sorular</h2>'
    a += '<p><strong>5 litre mi, 10 litre mi?</strong> %s</p>' % sec(s, 'ha')
    a += '<p><strong>Ev içindeki saksılarda kullanılır mı?</strong> Evet. Mineraldir; çürümez, besin içermez. ' + ev(s, 'ha') + ' Çuvalda toz olabileceğinden kullanmadan önce suda çalkalamak yeterlidir.</p>'
    a += '<p><strong>Su tutar mı?</strong> Gözeneklerinde bir miktar nem kalır, ancak su tutan değil süzen bir malzemedir. Nemin uzun kalması istenen karışımlarda torf, cocopeat ya da vermikülit kullanılır.</p>'
    a += '<p><strong>Küçük paketteki taş 35 litrelikle aynı mı?</strong> Evet. Tane boyu (%s mm) ve hacim toleransı (±%%10) aynıdır; yalnız paket hacmi küçüktür.</p>' % p['mm']
    return a

META = {
 W: {'te': 'Küçük paket elenmiş 4-8 mm beyaz pomza: ev bitkisi ve kaktüs saksısında drenaj, saksı değiştirme ve yüzey örtüsü için kaç saksıya yettiğiyle.',
     'tk': 'Elenmiş 4-8 mm beyaz pomzanın küçük paketi; balkon ve ev bitkisi saksılarının harcına, dip drenajına ve yüzeyine yetecek miktarlarla.',
     'td': 'Saksı ölçeğinde işler için küçük paket 4-8 mm beyaz pomza: kaktüs ve ev bitkisi karışımı, dip drenajı, yüzey örtüsü ve miktar hesabı.',
     'ha': 'Küçük paket 4-8 mm beyaz pomza: saksı değiştirirken karışım, dip drenajı ve yüzey örtüsü; kaç litre karışıma ve kaç saksıya yettiği tabloda.'},
 R: {'te': 'Küçük paket elenmiş 4-8 mm kırmızı lav taşı: kaktüs, bonsai ve teraryum saksısında drenaj ile renkli yüzey örtüsü için kaç saksıya yettiğiyle.',
     'tk': 'Elenmiş 4-8 mm kırmızı lav taşının küçük paketi; kaktüs, sukulent ve teraryum saksılarının harcına, dibine ve yüzeyine yetecek miktarlarla.',
     'td': 'Saksı ölçeğinde işler için küçük paket 4-8 mm kırmızı lav taşı: kaktüs karışımı, teraryum tabanı, renkli yüzey örtüsü ve miktar hesabı.',
     'ha': 'Küçük paket 4-8 mm kırmızı lav taşı: saksı değiştirirken karışım, teraryum ve saksı dibi, renkli yüzey örtüsü; kaç saksıya yettiği tabloda.'},
 R2: {'te': 'Küçük paket elenmiş 8-16 mm iri kırmızı lav taşı: büyük saksı ve balkon saksılığı dibinde drenaj, yüzey örtüsü; kaç saksıya yettiğiyle.',
      'tk': 'İri taneli 8-16 mm kırmızı lav taşının küçük paketi; büyük saksı ve saksılık tabanına drenaj, saksı yüzeyine örtü için miktar bilgisiyle.',
      'td': 'Saksı ölçeğinde işler için küçük paket 8-16 mm kırmızı lav taşı: büyük saksı dibinde drenaj, saksılık tabanı ve yüzey örtüsü, miktar hesabı.',
      'ha': 'Küçük paket 8-16 mm iri kırmızı lav taşı: büyük saksı ve balkon saksılığında dip drenajı, yüzey örtüsü; kaç saksıya yettiği tabloda.'},
}
YAZ = {'te': te, 'tk': tk, 'td': td, 'hasturk_asil': ha}
for s in (W, R, R2):
    p, ys = P[s], YENI[s]
    M = {'ad': p['ad'], 'slug': ys, 'kod': KOD[s], 'esdeger_35lt': s, 'fiyat': F5, 'stok': 1000, 'kdv': 20,
         'varyant': [['5 Lt', F5, KOD[s] + '5L'], ['10 Lt', F10, KOD[s] + '10L']]}
    for site, f in YAZ.items():
        a = f(s, p); m = META[s]['ha' if site == 'hasturk_asil' else site]
        assert a.count(NOT) == 1 and ('/' + s + '"') in a and 'HG' not in m and 110 <= len(m) <= 160 and not OLCU.search(m) and not OLCU.search(p['ad']), (s, site, len(m))
        assert not re.search(r'avantaj|kaçırma|en iyi|en kaliteli|uygun fiyat|indirim|hemen al', a + m, re.I), (s, site)
        if not p['kirmizi']: assert 'kg' not in a, (s, site)
        M[site] = {'aciklama': a, 'metab': p['ad'], 'meta': m}
    M['hg'] = dict(M['hasturk_asil'])  # HasTürk: asıl metin doğrudan
    metas = [M[k]['meta'] for k in ('te', 'tk', 'td', 'hasturk_asil')]; assert len(set(metas)) == 4
    os.makedirs(paket(ys), exist_ok=True)
    open(os.path.join(paket(ys), 'metin.json'), 'w', encoding='utf-8').write(json.dumps(M, ensure_ascii=False, indent=1) + '\n')
    print('yeni:', ys, '|', p['ad'], '|', {k: (len(M[k]['aciklama']), len(M[k]['meta'])) for k in ('te', 'tk', 'td', 'hasturk_asil')})
