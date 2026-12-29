#!/usr/bin/env python3
# HG pomzalar 5 / 10 / 35 Lt varyantlı (sahibinin isteği, 29 Aralık 2026): üç ayrı ürün kalır, hacim varyanttır.
# metin.json'daki beş metni (te, tk, hg, td, hasturk_asil) bir kez dönüştürür:
#   - satış adı ve meta başlık "35 Lt" olmadan (4 sitede aynı; adres değişmez)
#   - Hacim satırı üç seçenekle; kırmızılarda ağırlık 35 Lt ortalamasına oranlanmış yaklaşık değerle (beyazda ağırlık bilgisi yok, yazılmaz)
#   - "Beyaz çuvalda gönderilecektir." notu (üç hacim için)
#   - 5 ve 10 litrelik paketlerin kullanım yeri (küçük saksı, balkon, yüzey yenileme, ilk deneme); her sitede farklı anlatım
#   - "Bir çuval ne kadar gelir?" cevabına küçük paketlerin drenaj alanı (5 L / 2–3 cm = 0,17–0,25 m²; 10 L = 0,33–0,5 m²)
#   - meta açıklamadan hacim çıkarılır (boy listesi yok)
# Fiyat kuralı: litre başına 35 Lt, 5 Lt'den %15, 10 Lt'den %10 ucuz → 895/35/0,85×5 = 150,42; 895/35/0,90×10 = 284,13 (KDV dahil).
#   python3 scripts/hg-pomza-varyant-metin.py
import json, os, re
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, R, R2 = 'hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-35-lt', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm-35-lt'
KOD = {W: 'HG-PMZ-', R: 'HG-KPZ-', R2: 'HG-KPZ816-'}
F5, F10, F35 = round(895 / 35 / 0.85 * 5, 2), round(895 / 35 / 0.90 * 10, 2), 895
assert (F5, F10) == (150.42, 284.13)
MM = {W: '4-8', R: '4-8', R2: '8-16'}
# Ürüne göre küçük paketlerin işi (yalnız ürün metnindeki kullanımlardan)
A5 = {W: 'balkon ve pencere önündeki küçük saksılar, birkaç kaktüs ya da sukulent karışımı ve saksı yüzeyindeki örtünün yenilenmesi',
      R: 'balkon ve pencere önündeki küçük saksılar, birkaç kaktüs ya da sukulent karışımı, küçük bir teraryum ve saksı yüzeyindeki renkli örtünün yenilenmesi',
      R2: 'birkaç büyük saksının ya da balkon saksılığının dibine serilecek drenaj katmanı ve birkaç saksının yüzeyindeki dekoratif örtünün yenilenmesi'}
A10 = {W: 'birkaç saksının karışımı ile dip drenajı ya da bir bonsai saksısının yenilenmesi',
       R: 'birkaç saksının karışımı ile dip drenajı, bonsai saksısı ya da daha büyük bir teraryum',
       R2: 'birden çok büyük saksının drenaj katmanı ile yüzey örtüsü'}
B35 = {W: 'bahçe toprağı ve çok sayıda saksı', R: 'bahçe toprağı, bahçe yüzeyi ve çok sayıda saksı', R2: 'bahçe yatakları, geniş yüzeyler ve çok sayıda büyük saksı'}
HACIM = {'te': '5, 10 ve 35 litre seçenekleri (her biri ±%10)', 'tk': '5 Lt, 10 Lt ya da 35 Lt (hacim ±%10 sapabilir)', 'hg': '5 / 10 / 35 litre (±%10)',
         'td': '5, 10 veya 35 litre (±%10)', 'hasturk_asil': '5, 10 ve 35 litre (her pakette ±%10)'}
AGIRLIK = ('35 Lt ortalama 20 kg; 5 Lt yaklaşık 3 kg, 10 Lt yaklaşık 6 kg (küçük paketlerin ağırlığı 35 litrenin ortalamasına oranla hesaplanmış '
           'yaklaşık değerdir; doğal taş olduğundan tane dağılımına ve neme göre değişebilir)')
ALAN = {'te': ' Küçük paketlerde 5 litre 2–3 cm drenaj katmanıyla yaklaşık 0,17–0,25 m², 10 litre yaklaşık 0,33–0,5 m² alanı karşılar.',
        'tk': ' 5 litrelik paket aynı kalınlıkta yaklaşık 0,17–0,25 m², 10 litrelik paket yaklaşık 0,33–0,5 m² drenaj katmanı serer.',
        'td': ' 5 litrelik paket 2–3 cm drenaj katmanı için yaklaşık 0,17–0,25 m², 10 litrelik paket yaklaşık 0,33–0,5 m² alana yeter.',
        'hasturk_asil': ' Aynı hesapla 5 litre yaklaşık 0,17–0,25 m², 10 litre yaklaşık 0,33–0,5 m² alana 2–3 cm drenaj katmanı serer.'}

def kucuk(site, s):
    mm = MM[s]
    if site == 'te':
        return ('<p><strong>Not:</strong> Beyaz çuvalda gönderilecektir. Bu 5, 10 ve 35 litrelik paketlerin hepsi için geçerlidir.</p>'
                '<h2>5 ve 10 litrelik paketler</h2><p>Az miktar gereken işler için ürünün 5 ve 10 litrelik paketleri de vardır. '
                f'<strong>5 litre</strong>; {A5[s]} gibi küçük işler için yeterli bir miktardır; taşı karışımda ilk kez deneyecekler için de uygundur. '
                f'<strong>10 litre</strong>; {A10[s]} içindir. {B35[s][0].upper() + B35[s][1:]} için 35 litrelik çuval kullanılır. '
                f'Tane boyu ({mm} mm) ve hacim toleransı (±%10) üç pakette aynıdır.</p>')
    if site == 'tk':
        return ('<p><strong>Gönderim notu:</strong> Beyaz çuvalda gönderilecektir; 5, 10 ve 35 litrelik paketlerin tümü aynı çuvalla gelir.</p>'
                '<h2>Küçük paketler: 5 ve 10 litre</h2><p>35 litrelik çuvalın yanında 5 ve 10 litrelik paketler de bulunur. '
                f'5 litre {A5[s]} için ayrılmıştır; taşı önce az miktarda denemek isteyenlere de elverişlidir. '
                f'10 litre {A10[s]} için yeterlidir. {B35[s][0].upper() + B35[s][1:]} için 35 litre seçilir. '
                f'Her pakette tane boyu {mm} mm, hacim toleransı ±%10’dur.</p>')
    if site == 'td':
        return ('<h2>5 ve 10 Litrelik Paketler Ne Zaman Seçilir?</h2>'
                f'<p>5 litrelik paket; {A5[s]} gibi az malzeme gereken işler içindir ve taşı ilk kez kullanacaklar için bir deneme miktarıdır. '
                f'10 litrelik paket {A10[s]} için uygundur. {B35[s][0].upper() + B35[s][1:]} için 35 litrelik çuval tercih edilir. '
                f'Üç pakette de tane boyu {mm} mm, hacim toleransı ±%10’dur.</p>')
    if site == 'hg':
        kisa = 'birkaç saksının drenaj katmanı, balkon saksılıkları, yüzey örtüsünün yenilenmesi' if s == R2 else 'küçük saksılar, balkon, saksı yüzeyinin yenilenmesi'
        return (f'<p>5 ve 10 litrelik paketler {kisa} ve ilk deneme gibi az miktar gereken işler içindir; '
                f'35 litrelik çuval {B35[s]} için kullanılır. Beyaz çuvalda gönderilecektir.</p>')
    return ('<p><strong>Not:</strong> Beyaz çuvalda gönderilecektir (5, 10 ve 35 Lt).</p>'
            '<h2>Hangi Paket? 5, 10 ve 35 Litre</h2><table><thead><tr><th>Paket</th><th>Uygun işler</th></tr></thead><tbody>'
            f'<tr><td>5 Lt</td><td>{A5[s][0].upper() + A5[s][1:]}; taşı ilk kez denemek</td></tr>'
            f'<tr><td>10 Lt</td><td>{A10[s][0].upper() + A10[s][1:]}</td></tr>'
            f'<tr><td>35 Lt</td><td>{B35[s][0].upper() + B35[s][1:]}</td></tr></tbody></table>'
            f'<p>Tane boyu ({mm} mm) ve hacim toleransı (±%10) üç pakette aynıdır.</p>')

def bir(rep, eski, yeni, say=1):
    assert rep.count(eski) == say, (eski[:80], rep.count(eski)); return rep.replace(eski, yeni)

for s in (W, R, R2):
    yol = os.path.join(KOK, 'veri/tohumexpress/yeni-topraklar', s, 'metin.json'); M = json.load(open(yol, encoding='utf-8'))
    if 'varyant' in M: print('zaten dönüştürülmüş:', s); continue
    eski_ad = M['ad']; assert eski_ad.endswith(' 35 Lt'); ad = eski_ad[:-6]
    for site in ('te', 'tk', 'hg', 'td', 'hasturk_asil'):
        T = M[site]; a = T['aciklama']
        a = a.replace(eski_ad, ad)
        a = bir(a, '<tr><th>Hacim</th><td>35 litre (±%10)</td></tr>', '<tr><th>Hacim</th><td>' + HACIM[site] + '</td></tr>')
        if s != W: a = bir(a, '<tr><th>Ağırlık</th><td>Ortalama 20 kg (doğal taş; tane dağılımına ve neme göre değişebilir)</td></tr>', '<tr><th>Ağırlık</th><td>' + AGIRLIK + '</td></tr>')
        a = bir(a, '<tr><th>Ambalaj</th><td>Beyaz çuval</td></tr>', '<tr><th>Ambalaj</th><td>Beyaz çuval (üç hacimde de)</td></tr>')
        a = a.replace('<p><strong>Not:</strong> Ürün beyaz çuvalda gönderilmektedir.</p>', '').replace('<p><strong>Gönderim:</strong> Ürün beyaz çuval içinde gönderilir.</p>', '')
        if site == 'td':
            a = bir(a, '35 litrelik (±%10) beyaz çuvalda gönderilir.', '5, 10 ve 35 litrelik (±%10) paketleri vardır; beyaz çuvalda gönderilecektir.')
        i = a.index('</tbody></table>') + len('</tbody></table>'); a = a[:i] + kucuk(site, s) + a[i:]
        if site in ALAN:
            if s == W: a = bir(a, 'Çuval 35 litredir (±%10). 2–3 cm', '35 litrelik çuval (±%10) 2–3 cm') if site != 'tk' else a
            elif site != 'tk': a = bir(a, 'Çuval 35 litredir (±%10) ve ortalama 20 kg gelir. 2–3 cm', '35 litrelik çuval (±%10) ortalama 20 kg gelir ve 2–3 cm')
            m = re.search(r'<p><strong>Bir çuval ne kadar (?:gelir|iş görür)\?</strong>.*?</p>', a); assert m, (s, site)
            a = a[:m.end() - 4] + ALAN[site] + a[m.end() - 4:]
        assert eski_ad not in a and '35 litredir' not in a, (s, site)
        meta = re.sub(r'[,;] 35 litre(?: çuval)?(?=[.;,])', '', T['meta'])
        assert 'litre' not in meta and 'HG' not in meta and 110 <= len(meta) <= 160, (s, site, len(meta), meta)
        M[site] = {'aciklama': a, 'metab': ad, 'meta': meta}
    M['ad'] = ad; M['fiyat'] = F5
    M['varyant'] = [['5 Lt', F5, KOD[s] + '5L'], ['10 Lt', F10, KOD[s] + '10L'], ['35 Lt', F35, M['sku']]]
    open(yol, 'w', encoding='utf-8').write(json.dumps(M, ensure_ascii=False, indent=1) + '\n')
    print(s, '|', ad, '|', ' / '.join('%s %s TL %s' % tuple(v) for v in M['varyant']))
