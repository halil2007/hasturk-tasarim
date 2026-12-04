# Giyim teması: kategori ağacı, örnek ürünler (yalnız /giyim-demo), beden tabloları, kombinler ve metinler.
# Gerçek marka kullanılmaz; ürün adları geneldir, fiyatlar örnektir. Varyant adları Moda ve Beden uygulamasının biçimindedir: "Renk / Beden".
# scripts/giyim-sablon.py içe aktarır.
import hashlib

AGAC = [
    {'slug': 'kadin', 'ad': 'Kadın', 'kisa': 'Elbise, gömlek, jean, triko, dış giyim, ayakkabı ve çanta', 'foto': 'koleksiyon-kadin', 'alt': [
        {'ad': 'Elbise', 'foto': 'kat-elbise'}, {'ad': 'Bluz ve Gömlek', 'foto': 'kat-gomlek'}, {'ad': 'Tişört', 'foto': 'kat-tisort'},
        {'ad': 'Pantolon ve Jean', 'foto': 'kat-pantolon'}, {'ad': 'Etek'}, {'ad': 'Ceket ve Mont', 'foto': 'kat-ceket'}, {'ad': 'Triko', 'foto': 'kat-triko'},
        {'ad': 'İç Giyim ve Pijama'}, {'ad': 'Ayakkabı', 'foto': 'kat-ayakkabi'}, {'ad': 'Çanta', 'foto': 'kat-canta'}]},
    {'slug': 'erkek', 'ad': 'Erkek', 'kisa': 'Gömlek, tişört, jean, kaban, triko ve ayakkabı', 'foto': 'koleksiyon-erkek', 'alt': [
        {'ad': 'Gömlek', 'foto': 'kat-gomlek'}, {'ad': 'Tişört ve Polo', 'foto': 'kat-tisort'}, {'ad': 'Pantolon ve Jean', 'foto': 'kat-pantolon'},
        {'ad': 'Ceket ve Mont', 'foto': 'kat-ceket'}, {'ad': 'Triko ve Sweatshirt', 'foto': 'kat-triko'}, {'ad': 'İç Giyim'}, {'ad': 'Ayakkabı', 'foto': 'kat-ayakkabi'}]},
    {'slug': 'cocuk', 'ad': 'Çocuk', 'kisa': 'Kız ve erkek çocuk, bebek giyim ve çocuk ayakkabısı', 'foto': 'koleksiyon-cocuk', 'alt': [
        {'ad': 'Kız Çocuk'}, {'ad': 'Erkek Çocuk'}, {'ad': 'Bebek'}, {'ad': 'Çocuk Ayakkabı'}]},
    {'slug': 'aksesuar', 'ad': 'Aksesuar', 'kisa': 'Çanta, kemer, şapka, atkı, çorap ve takı', 'foto': 'koleksiyon-aksesuar', 'alt': [
        {'ad': 'Çanta', 'foto': 'kat-canta'}, {'ad': 'Kemer'}, {'ad': 'Şapka ve Bere'}, {'ad': 'Atkı ve Şal'}, {'ad': 'Çorap'}, {'ad': 'Takı'}]},
]

# Renk adı → renk kodu (renk yuvarlakları). Moda ve Beden uygulamasının renk adlarıyla uyumlu.
RENK = {'Siyah': '#1b1b1b', 'Beyaz': '#f7f7f5', 'Ekru': '#ece4d4', 'Krem': '#f1e9d8', 'Bej': '#d6c2a5', 'Camel': '#b08353', 'Vizon': '#a69585',
        'Kahverengi': '#6f4a32', 'Taba': '#a0623a', 'Haki': '#6b6a45', 'Zeytin': '#5d6439', 'Lacivert': '#1f2a44', 'Mavi': '#3c6ea8',
        'Açık Mavi': '#a9c3df', 'Koyu Mavi': '#2f4466', 'Gri Melanj': '#a7a9ac', 'Antrasit': '#3a3c40', 'Bordo': '#6d2130', 'Kırmızı': '#b3262e',
        'Pudra': '#e8c4c0', 'Lila': '#b9a6cf', 'Yeşil': '#3f6b4e', 'Mint': '#b8dcc9', 'Sarı': '#e2c04f', 'Altın': '#c9a54a', 'Ekose': '#7a3b33'}

# Beden kümeleri
HK = ['XS', 'S', 'M', 'L', 'XL']; HK2 = HK + ['2XL']; HE = ['S', 'M', 'L', 'XL', '2XL', '3XL']
NK = ['36', '38', '40', '42', '44', '46']; NE = ['30', '32', '34', '36', '38']
AK = ['36', '37', '38', '39', '40', '41']; AE = ['40', '41', '42', '43', '44', '45']
YAS = ['2-3 Yaş', '4-5 Yaş', '6-7 Yaş', '8-9 Yaş', '10-11 Yaş']; AY = ['0-3 Ay', '3-6 Ay', '6-12 Ay', '12-18 Ay']; AC = ['26', '28', '30', '32', '34']
STD = ['Standart']

# Beden tabloları (Moda ve Beden uygulamasının "moda-tablolar" biçimi: sutunlar, satirlar[{beden, degerler, boy, kilo}])
TABLOLAR = {
    'kadin-ust': {'ad': 'Kadın üst giyim', 'sutunlar': ['Göğüs (cm)', 'Bel (cm)', 'Basen (cm)'], 'not': 'Ölçüler vücut ölçüsüdür. İki beden arasında kalırsanız kalıp bilgisine bakın.',
                  'satirlar': [['XS', ['80–84', '62–66', '88–92'], [150, 162], [42, 50]], ['S', ['84–88', '66–70', '92–96'], [155, 167], [48, 56]], ['M', ['88–94', '70–76', '96–102'], [158, 170], [54, 63]],
                               ['L', ['94–100', '76–82', '102–108'], [160, 173], [61, 71]], ['XL', ['100–106', '82–88', '108–114'], [162, 176], [69, 79]], ['2XL', ['106–112', '88–95', '114–120'], [163, 178], [77, 88]]]},
    'kadin-alt': {'ad': 'Kadın pantolon, etek ve elbise (numara)', 'sutunlar': ['Bel (cm)', 'Basen (cm)', 'İç bacak (cm)'], 'not': 'Jean ve kumaş pantolonlarda iç bacak boyu standart kesimdir.',
                  'satirlar': [['36', ['64–67', '90–93', '78'], [155, 168], [47, 54]], ['38', ['68–71', '94–97', '78'], [157, 170], [53, 60]], ['40', ['72–75', '98–101', '79'], [158, 172], [59, 66]],
                               ['42', ['76–80', '102–105', '79'], [160, 174], [65, 73]], ['44', ['81–85', '106–110', '80'], [161, 176], [72, 80]], ['46', ['86–91', '111–116', '80'], [162, 178], [79, 88]]]},
    'erkek-ust': {'ad': 'Erkek üst giyim', 'sutunlar': ['Göğüs (cm)', 'Bel (cm)', 'Kol boyu (cm)'], 'not': 'Ölçüler vücut ölçüsüdür. Oversize kalıplarda her zamanki bedeninizi seçin.',
                  'satirlar': [['S', ['88–94', '76–82', '62'], [165, 176], [58, 68]], ['M', ['94–100', '82–88', '63'], [170, 181], [66, 76]], ['L', ['100–106', '88–94', '64'], [174, 185], [74, 85]],
                               ['XL', ['106–112', '94–100', '65'], [177, 189], [83, 94]], ['2XL', ['112–118', '100–108', '66'], [179, 192], [92, 104]], ['3XL', ['118–126', '108–116', '67'], [180, 195], [102, 116]]]},
    'erkek-alt': {'ad': 'Erkek pantolon ve jean (bel numarası)', 'sutunlar': ['Bel (cm)', 'Basen (cm)', 'İç bacak (cm)'], 'not': 'Numara, inç cinsinden bel ölçüsüdür.',
                  'satirlar': [['30', ['76–79', '94–97', '82'], [168, 178], [60, 68]], ['32', ['80–84', '98–101', '82'], [171, 182], [67, 76]], ['34', ['85–89', '102–105', '83'], [174, 186], [75, 85]],
                               ['36', ['90–95', '106–110', '83'], [176, 189], [84, 95]], ['38', ['96–101', '111–115', '84'], [178, 192], [93, 105]]]},
    'ayakkabi': {'ad': 'Ayakkabı numarası', 'sutunlar': ['Ayak uzunluğu (cm)'], 'not': 'Ayağınızı akşam saatinde, topuktan en uzun parmağın ucuna kadar ölçün; iki ayak arasında büyük olanı esas alın.',
                 'satirlar': [[n, [x], None, None] for n, x in (('36', '23,0'), ('37', '23,7'), ('38', '24,4'), ('39', '25,0'), ('40', '25,7'), ('41', '26,4'), ('42', '27,0'), ('43', '27,7'), ('44', '28,4'), ('45', '29,0'))]},
    'cocuk': {'ad': 'Çocuk giyim', 'sutunlar': ['Boy (cm)', 'Göğüs (cm)'], 'not': 'Yaş aralıkları yaklaşıktır; çocuğunuzun boyunu esas alın.',
              'satirlar': [['2-3 Yaş', ['92–98', '52–54'], [92, 98], [12, 15]], ['4-5 Yaş', ['104–110', '56–58'], [104, 110], [16, 19]], ['6-7 Yaş', ['116–122', '60–62'], [116, 122], [20, 24]],
                           ['8-9 Yaş', ['128–134', '64–67'], [128, 134], [25, 30]], ['10-11 Yaş', ['140–146', '68–72'], [140, 146], [31, 38]]]},
}

def tablo_json(k):
    t = TABLOLAR[k]
    return {'ad': t['ad'], 'sutunlar': t['sutunlar'], 'not': t['not'],
            'satirlar': [{'beden': b, 'degerler': d, 'boy': by, 'kilo': kl} for b, d, by, kl in t['satirlar']]}

# Ürünler: (ad, kategori, alt, fiyat, eski|None, renkler, bedenler, tablo, öz)
#   öz: kumaş, kalıp (Slim/Regular/Oversize), boy, yaka, kol, model, bakım kodları (moda.js > BAKIM), yeni (yeni sezon)
M = lambda b, m: f'Model {b} m, {m} beden giyiyor'
B_PAM = ['y30', 'camasir_suyu_yok', 'utu_orta', 'kurutma_dusuk']; B_HAS = ['elde', 'camasir_suyu_yok', 'utu_dusuk', 'kurutma_yok', 'serme']
B_YUN = ['elde', 'camasir_suyu_yok', 'utu_dusuk', 'kurutma_yok', 'serme']; B_JEAN = ['y30', 'camasir_suyu_yok', 'utu_orta', 'kurutma_yok']
B_KUR = ['yikama_yok', 'camasir_suyu_yok', 'utu_dusuk', 'kurutma_yok']; B_YOK = []
U = [
    # ---- Kadın
    ('Saten Midi Elbise', 'kadin', 'Elbise', 1499, None, ['Siyah', 'Bordo', 'Pudra'], HK, 'kadin-ust', dict(kumas='%100 polyester saten', kalip='Regular', boy='Midi', yaka='V yaka', kol='Kolsuz', model=M('1,77', 'S'), bakim=B_HAS, yeni=1)),
    ('Keten Gömlek Elbise', 'kadin', 'Elbise', 1299, 1699, ['Ekru', 'Haki', 'Siyah'], HK, 'kadin-ust', dict(kumas='%55 keten, %45 viskon', kalip='Regular', boy='Midi', yaka='Gömlek yaka', kol='Uzun kol', model=M('1,75', 'S'), bakim=B_PAM)),
    ('Örme Kalem Elbise', 'kadin', 'Elbise', 999, None, ['Siyah', 'Camel', 'Gri Melanj'], HK, 'kadin-ust', dict(kumas='%70 viskon, %30 poliamid', kalip='Slim', boy='Midi', yaka='Balıkçı yaka', kol='Uzun kol', model=M('1,78', 'XS'), bakim=B_YUN, yeni=1)),
    ('Çiçek Desenli Maxi Elbise', 'kadin', 'Elbise', 1399, 1899, ['Lacivert', 'Bej'], HK2, 'kadin-ust', dict(kumas='%100 viskon', kalip='Regular', boy='Maxi', yaka='Kare yaka', kol='Kısa kol', model=M('1,76', 'S'), bakim=B_HAS)),
    ('Poplin Oversize Gömlek', 'kadin', 'Bluz ve Gömlek', 849, None, ['Beyaz', 'Açık Mavi', 'Siyah'], HK, 'kadin-ust', dict(kumas='%100 pamuk poplin', kalip='Oversize', boy='Uzun', yaka='Gömlek yaka', kol='Uzun kol', model=M('1,77', 'S'), bakim=B_PAM, yeni=1)),
    ('Saten Görünümlü Bluz', 'kadin', 'Bluz ve Gömlek', 699, 899, ['Krem', 'Siyah', 'Yeşil'], HK, 'kadin-ust', dict(kumas='%100 polyester', kalip='Regular', boy='Normal', yaka='V yaka', kol='Uzun kol', model=M('1,75', 'S'), bakim=B_HAS)),
    ('Keten Karışımlı Gömlek', 'kadin', 'Bluz ve Gömlek', 899, None, ['Beyaz', 'Bej', 'Mavi'], HK2, 'kadin-ust', dict(kumas='%60 keten, %40 pamuk', kalip='Regular', boy='Normal', yaka='Gömlek yaka', kol='Uzun kol', model=M('1,74', 'M'), bakim=B_PAM)),
    ('Basic Pamuklu Tişört', 'kadin', 'Tişört', 349, None, ['Beyaz', 'Siyah', 'Gri Melanj', 'Lacivert'], HK2, 'kadin-ust', dict(kumas='%100 pamuk, 180 g/m²', kalip='Regular', boy='Normal', yaka='Bisiklet yaka', kol='Kısa kol', model=M('1,76', 'S'), bakim=B_PAM)),
    ('Ribanalı Crop Tişört', 'kadin', 'Tişört', 299, 399, ['Ekru', 'Siyah', 'Mint'], HK, 'kadin-ust', dict(kumas='%95 pamuk, %5 elastan', kalip='Slim', boy='Kısa', yaka='Bisiklet yaka', kol='Kısa kol', model=M('1,75', 'XS'), bakim=B_PAM)),
    ('Oversize Baskısız Tişört', 'kadin', 'Tişört', 399, None, ['Beyaz', 'Siyah', 'Lila'], HK, 'kadin-ust', dict(kumas='%100 pamuk, 220 g/m²', kalip='Oversize', boy='Normal', yaka='Bisiklet yaka', kol='Kısa kol', model=M('1,78', 'S'), bakim=B_PAM, yeni=1)),
    ('Yüksek Bel Mom Jean', 'kadin', 'Pantolon ve Jean', 1099, None, ['Mavi', 'Açık Mavi', 'Siyah'], NK, 'kadin-alt', dict(kumas='%100 pamuk denim', kalip='Regular', boy='Bilek boy', yaka='', kol='', model=M('1,77', '36'), bakim=B_JEAN)),
    ('Wide Leg Kumaş Pantolon', 'kadin', 'Pantolon ve Jean', 999, 1299, ['Siyah', 'Bej', 'Antrasit'], NK, 'kadin-alt', dict(kumas='%68 polyester, %30 viskon, %2 elastan', kalip='Oversize', boy='Uzun', yaka='', kol='', model=M('1,76', '36'), bakim=B_HAS, yeni=1)),
    ('Straight Fit Jean', 'kadin', 'Pantolon ve Jean', 1149, None, ['Koyu Mavi', 'Mavi'], NK, 'kadin-alt', dict(kumas='%99 pamuk, %1 elastan', kalip='Regular', boy='Uzun', yaka='', kol='', model=M('1,75', '38'), bakim=B_JEAN)),
    ('Pileli Palazzo Pantolon', 'kadin', 'Pantolon ve Jean', 899, None, ['Krem', 'Siyah'], NK, 'kadin-alt', dict(kumas='%100 polyester krep', kalip='Oversize', boy='Uzun', yaka='', kol='', model=M('1,78', '36'), bakim=B_HAS)),
    ('Pileli Midi Etek', 'kadin', 'Etek', 799, None, ['Siyah', 'Camel', 'Yeşil'], HK, 'kadin-ust', dict(kumas='%100 polyester', kalip='Regular', boy='Midi', yaka='', kol='', model=M('1,76', 'S'), bakim=B_HAS, yeni=1)),
    ('Denim Mini Etek', 'kadin', 'Etek', 649, 849, ['Mavi', 'Siyah'], NK, 'kadin-alt', dict(kumas='%100 pamuk denim', kalip='Slim', boy='Mini', yaka='', kol='', model=M('1,75', '36'), bakim=B_JEAN)),
    ('Kaşe Uzun Kaban', 'kadin', 'Ceket ve Mont', 3499, None, ['Camel', 'Siyah', 'Gri Melanj'], HK, 'kadin-ust', dict(kumas='%50 yün, %50 polyester; astar %100 viskon', kalip='Oversize', boy='Uzun', yaka='Kruvaze yaka', kol='Uzun kol', model=M('1,78', 'S'), bakim=B_KUR, yeni=1)),
    ('Oversize Blazer Ceket', 'kadin', 'Ceket ve Mont', 1899, 2399, ['Siyah', 'Bej', 'Ekose'], HK, 'kadin-ust', dict(kumas='%64 polyester, %34 viskon, %2 elastan', kalip='Oversize', boy='Normal', yaka='Ceket yaka', kol='Uzun kol', model=M('1,76', 'S'), bakim=B_KUR)),
    ('Kapitone Şişme Mont', 'kadin', 'Ceket ve Mont', 2799, None, ['Siyah', 'Krem', 'Haki'], HK2, 'kadin-ust', dict(kumas='Dış %100 naylon; dolgu %100 polyester elyaf', kalip='Regular', boy='Kısa', yaka='Dik yaka', kol='Uzun kol', model=M('1,75', 'S'), bakim=['y30', 'camasir_suyu_yok', 'utu_yok', 'kurutma_dusuk'])),
    ('Balıkçı Yaka Triko Kazak', 'kadin', 'Triko', 1099, None, ['Ekru', 'Camel', 'Siyah', 'Bordo'], HK, 'kadin-ust', dict(kumas='%30 yün, %70 akrilik', kalip='Regular', boy='Normal', yaka='Balıkçı yaka', kol='Uzun kol', model=M('1,77', 'S'), bakim=B_YUN, yeni=1)),
    ('Örgü Düğmeli Hırka', 'kadin', 'Triko', 949, 1249, ['Krem', 'Vizon', 'Lacivert'], HK, 'kadin-ust', dict(kumas='%50 pamuk, %50 akrilik', kalip='Regular', boy='Normal', yaka='V yaka', kol='Uzun kol', model=M('1,76', 'S'), bakim=B_YUN)),
    ('V Yaka İnce Triko', 'kadin', 'Triko', 749, None, ['Siyah', 'Bej', 'Bordo'], HK2, 'kadin-ust', dict(kumas='%80 viskon, %20 poliamid', kalip='Slim', boy='Normal', yaka='V yaka', kol='Uzun kol', model=M('1,74', 'S'), bakim=B_YUN)),
    ('Pamuklu Pijama Takımı', 'kadin', 'İç Giyim ve Pijama', 799, None, ['Pudra', 'Lacivert', 'Gri Melanj'], HK2, 'kadin-ust', dict(kumas='%100 pamuk', kalip='Regular', boy='Uzun', yaka='Gömlek yaka', kol='Uzun kol', model=M('1,75', 'S'), bakim=B_PAM)),
    ('Deri Loafer', 'kadin', 'Ayakkabı', 1799, None, ['Siyah', 'Taba'], AK, 'ayakkabi', dict(kumas='Saya %100 deri; taban kauçuk', kalip='Regular', boy='', yaka='', kol='', model='', bakim=B_YOK, yeni=1)),
    ('Kalın Taban Sneaker', 'kadin', 'Ayakkabı', 1499, 1899, ['Beyaz', 'Siyah'], AK, 'ayakkabi', dict(kumas='Saya suni deri ve tekstil; taban EVA', kalip='Regular', boy='', yaka='', kol='', model='', bakim=B_YOK)),
    ('Deri Görünümlü Omuz Çantası', 'kadin', 'Çanta', 899, None, ['Siyah', 'Taba', 'Krem'], STD, None, dict(kumas='Poliüretan; astar %100 polyester', kalip='', boy='', yaka='', kol='', model='', bakim=B_YOK, olcu='28 × 18 × 9 cm, askı 55 cm')),
    # ---- Erkek
    ('Oxford Gömlek', 'erkek', 'Gömlek', 899, None, ['Beyaz', 'Açık Mavi', 'Lacivert'], HE, 'erkek-ust', dict(kumas='%100 pamuk oxford', kalip='Regular', boy='Normal', yaka='Düğmeli yaka', kol='Uzun kol', model=M('1,86', 'M'), bakim=B_PAM)),
    ('Keten Gömlek', 'erkek', 'Gömlek', 999, 1299, ['Beyaz', 'Bej', 'Haki'], HE, 'erkek-ust', dict(kumas='%100 keten', kalip='Regular', boy='Normal', yaka='Gömlek yaka', kol='Uzun kol', model=M('1,84', 'M'), bakim=B_PAM)),
    ('Flanel Ekose Gömlek', 'erkek', 'Gömlek', 949, None, ['Ekose', 'Lacivert'], HE, 'erkek-ust', dict(kumas='%100 pamuk flanel', kalip='Regular', boy='Normal', yaka='Gömlek yaka', kol='Uzun kol', model=M('1,85', 'M'), bakim=B_PAM, yeni=1)),
    ('Bisiklet Yaka Basic Tişört', 'erkek', 'Tişört ve Polo', 349, None, ['Beyaz', 'Siyah', 'Lacivert', 'Gri Melanj'], HE, 'erkek-ust', dict(kumas='%100 pamuk, 180 g/m²', kalip='Slim', boy='Normal', yaka='Bisiklet yaka', kol='Kısa kol', model=M('1,87', 'M'), bakim=B_PAM)),
    ('Ağır Gramajlı Oversize Tişört', 'erkek', 'Tişört ve Polo', 449, None, ['Siyah', 'Ekru', 'Zeytin'], HE, 'erkek-ust', dict(kumas='%100 pamuk, 240 g/m²', kalip='Oversize', boy='Normal', yaka='Bisiklet yaka', kol='Kısa kol', model=M('1,85', 'L'), bakim=B_PAM, yeni=1)),
    ('Pike Polo Yaka Tişört', 'erkek', 'Tişört ve Polo', 549, 699, ['Lacivert', 'Beyaz', 'Yeşil'], HE, 'erkek-ust', dict(kumas='%100 pamuk pike', kalip='Regular', boy='Normal', yaka='Polo yaka', kol='Kısa kol', model=M('1,84', 'M'), bakim=B_PAM)),
    ('Slim Fit Jean', 'erkek', 'Pantolon ve Jean', 1099, None, ['Koyu Mavi', 'Siyah'], NE, 'erkek-alt', dict(kumas='%98 pamuk, %2 elastan', kalip='Slim', boy='Uzun', yaka='', kol='', model=M('1,86', '32'), bakim=B_JEAN)),
    ('Chino Pantolon', 'erkek', 'Pantolon ve Jean', 949, 1199, ['Bej', 'Lacivert', 'Haki'], NE, 'erkek-alt', dict(kumas='%97 pamuk, %3 elastan gabardin', kalip='Regular', boy='Uzun', yaka='', kol='', model=M('1,85', '32'), bakim=B_PAM)),
    ('Kargo Pantolon', 'erkek', 'Pantolon ve Jean', 1049, None, ['Haki', 'Siyah', 'Bej'], NE, 'erkek-alt', dict(kumas='%100 pamuk', kalip='Oversize', boy='Uzun', yaka='', kol='', model=M('1,87', '32'), bakim=B_PAM, yeni=1)),
    ('Yün Karışımlı Kaban', 'erkek', 'Ceket ve Mont', 3799, None, ['Lacivert', 'Camel', 'Antrasit'], HE, 'erkek-ust', dict(kumas='%60 yün, %40 polyester; astar %100 viskon', kalip='Regular', boy='Uzun', yaka='Ceket yaka', kol='Uzun kol', model=M('1,86', 'M'), bakim=B_KUR, yeni=1)),
    ('Denim Ceket', 'erkek', 'Ceket ve Mont', 1399, 1799, ['Mavi', 'Siyah'], HE, 'erkek-ust', dict(kumas='%100 pamuk denim', kalip='Regular', boy='Kısa', yaka='Gömlek yaka', kol='Uzun kol', model=M('1,84', 'M'), bakim=B_JEAN)),
    ('Su İtici Parka', 'erkek', 'Ceket ve Mont', 2999, None, ['Haki', 'Siyah', 'Lacivert'], HE, 'erkek-ust', dict(kumas='Dış %100 polyester, su itici kaplama; astar %100 polyester', kalip='Regular', boy='Uzun', yaka='Kapüşonlu', kol='Uzun kol', model=M('1,85', 'M'), bakim=['y30', 'camasir_suyu_yok', 'utu_yok', 'kurutma_yok'])),
    ('Yarım Fermuarlı Triko', 'erkek', 'Triko ve Sweatshirt', 1099, None, ['Lacivert', 'Ekru', 'Kahverengi'], HE, 'erkek-ust', dict(kumas='%40 yün, %60 akrilik', kalip='Regular', boy='Normal', yaka='Dik yaka', kol='Uzun kol', model=M('1,86', 'M'), bakim=B_YUN, yeni=1)),
    ('Kapüşonlu Sweatshirt', 'erkek', 'Triko ve Sweatshirt', 849, 1099, ['Gri Melanj', 'Siyah', 'Lacivert'], HE, 'erkek-ust', dict(kumas='%80 pamuk, %20 polyester, içi şardonlu', kalip='Oversize', boy='Normal', yaka='Kapüşonlu', kol='Uzun kol', model=M('1,84', 'L'), bakim=B_PAM)),
    ('Bisiklet Yaka Kazak', 'erkek', 'Triko ve Sweatshirt', 899, None, ['Antrasit', 'Bordo', 'Krem'], HE, 'erkek-ust', dict(kumas='%50 pamuk, %50 akrilik', kalip='Regular', boy='Normal', yaka='Bisiklet yaka', kol='Uzun kol', model=M('1,87', 'M'), bakim=B_YUN)),
    ('Pamuklu Boxer 3’lü Paket', 'erkek', 'İç Giyim', 399, None, ['Siyah', 'Lacivert'], HE, 'erkek-ust', dict(kumas='%95 pamuk, %5 elastan', kalip='Slim', boy='', yaka='', kol='', model='', bakim=B_PAM)),
    ('Süet Chelsea Bot', 'erkek', 'Ayakkabı', 2299, None, ['Kahverengi', 'Siyah'], AE, 'ayakkabi', dict(kumas='Saya süet deri; taban kauçuk', kalip='Regular', boy='', yaka='', kol='', model='', bakim=B_YOK, yeni=1)),
    ('Beyaz Deri Sneaker', 'erkek', 'Ayakkabı', 1699, 2099, ['Beyaz'], AE, 'ayakkabi', dict(kumas='Saya %100 deri; taban kauçuk', kalip='Regular', boy='', yaka='', kol='', model='', bakim=B_YOK)),
    # ---- Çocuk
    ('Fırfırlı Pamuklu Elbise', 'cocuk', 'Kız Çocuk', 499, None, ['Pudra', 'Ekru'], YAS, 'cocuk', dict(kumas='%100 pamuk', kalip='Regular', boy='Midi', yaka='Bisiklet yaka', kol='Kısa kol', model='', bakim=B_PAM)),
    ('Desenli Tayt 2’li', 'cocuk', 'Kız Çocuk', 299, 399, ['Lila', 'Lacivert'], YAS, 'cocuk', dict(kumas='%95 pamuk, %5 elastan', kalip='Slim', boy='Uzun', yaka='', kol='', model='', bakim=B_PAM)),
    ('Çocuk Kapüşonlu Sweatshirt', 'cocuk', 'Erkek Çocuk', 449, None, ['Lacivert', 'Gri Melanj', 'Haki'], YAS, 'cocuk', dict(kumas='%80 pamuk, %20 polyester', kalip='Regular', boy='Normal', yaka='Kapüşonlu', kol='Uzun kol', model='', bakim=B_PAM, yeni=1)),
    ('Jogger Eşofman Altı', 'cocuk', 'Erkek Çocuk', 399, None, ['Siyah', 'Gri Melanj'], YAS, 'cocuk', dict(kumas='%70 pamuk, %30 polyester', kalip='Regular', boy='Uzun', yaka='', kol='', model='', bakim=B_PAM)),
    ('Organik Pamuk Zıbın Seti', 'cocuk', 'Bebek', 549, None, ['Ekru', 'Mint'], AY, None, dict(kumas='%100 organik pamuk', kalip='Regular', boy='', yaka='Zarf yaka', kol='Uzun kol', model='', bakim=B_PAM)),
    ('Örgü Bebek Hırka', 'cocuk', 'Bebek', 449, 599, ['Krem', 'Pudra'], AY, None, dict(kumas='%100 pamuk', kalip='Regular', boy='Normal', yaka='V yaka', kol='Uzun kol', model='', bakim=B_YUN)),
    ('Cırt Cırtlı Spor Ayakkabı', 'cocuk', 'Çocuk Ayakkabı', 799, None, ['Beyaz', 'Lacivert'], AC, None, dict(kumas='Saya suni deri ve tekstil; taban kauçuk', kalip='Regular', boy='', yaka='', kol='', model='', bakim=B_YOK)),
    ('Su Geçirmez Çocuk Botu', 'cocuk', 'Çocuk Ayakkabı', 999, None, ['Siyah', 'Bordo'], AC, None, dict(kumas='Saya su geçirmez tekstil; iç astar polar', kalip='Regular', boy='', yaka='', kol='', model='', bakim=B_YOK, yeni=1)),
    # ---- Aksesuar
    ('Kanvas Tote Çanta', 'aksesuar', 'Çanta', 449, None, ['Ekru', 'Siyah'], STD, None, dict(kumas='%100 pamuk kanvas', kalip='', boy='', yaka='', kol='', model='', bakim=['y30', 'utu_orta'], olcu='40 × 38 × 12 cm')),
    ('Mini Çapraz Çanta', 'aksesuar', 'Çanta', 699, 899, ['Siyah', 'Taba', 'Bordo'], STD, None, dict(kumas='Poliüretan; astar %100 polyester', kalip='', boy='', yaka='', kol='', model='', bakim=B_YOK, olcu='20 × 14 × 6 cm, ayarlanabilir askı')),
    ('Klasik Deri Kemer', 'aksesuar', 'Kemer', 549, None, ['Siyah', 'Kahverengi'], ['85', '90', '95', '100'], None, dict(kumas='%100 deri; metal toka', kalip='', boy='', yaka='', kol='', model='', bakim=B_YOK, olcu='Genişlik 3,5 cm')),
    ('Yün Karışımlı Bere', 'aksesuar', 'Şapka ve Bere', 299, None, ['Siyah', 'Ekru', 'Bordo', 'Haki'], STD, None, dict(kumas='%30 yün, %70 akrilik', kalip='', boy='', yaka='', kol='', model='', bakim=B_YUN, yeni=1)),
    ('Pamuklu Kep Şapka', 'aksesuar', 'Şapka ve Bere', 349, 449, ['Lacivert', 'Bej', 'Siyah'], STD, None, dict(kumas='%100 pamuk', kalip='', boy='', yaka='', kol='', model='', bakim=['elde'], olcu='Arkadan ayarlanabilir')),
    ('Yün Karışımlı Atkı', 'aksesuar', 'Atkı ve Şal', 599, None, ['Camel', 'Gri Melanj', 'Ekose'], STD, None, dict(kumas='%50 yün, %50 akrilik', kalip='', boy='', yaka='', kol='', model='', bakim=B_YUN, olcu='180 × 35 cm')),
    ('Desenli Viskon Şal', 'aksesuar', 'Atkı ve Şal', 399, None, ['Lacivert', 'Pudra'], STD, None, dict(kumas='%100 viskon', kalip='', boy='', yaka='', kol='', model='', bakim=B_HAS, olcu='180 × 90 cm')),
    ('Pamuklu Çorap 5’li', 'aksesuar', 'Çorap', 249, None, ['Siyah', 'Beyaz'], ['36-40', '41-45'], None, dict(kumas='%80 pamuk, %18 poliamid, %2 elastan', kalip='', boy='', yaka='', kol='', model='', bakim=B_PAM)),
    ('Altın Renkli Halka Küpe', 'aksesuar', 'Takı', 299, None, ['Altın'], STD, None, dict(kumas='Paslanmaz çelik, altın renkli kaplama', kalip='', boy='', yaka='', kol='', model='', bakim=B_YOK, olcu='Çap 2,5 cm')),
]

# Kombinler (ana sayfa "Kombin önerisi" ve ürün sayfası "Kombini tamamla")
KOMBIN = [
    {'id': 'sehir', 'ad': 'Şehirde hafta içi', 'metin': 'Oversize blazer, poplin gömlek ve geniş paça pantolon: ofisten akşam yemeğine aynı kombinle.', 'foto': 'hero-2',
     'urunler': ['Oversize Blazer Ceket', 'Poplin Oversize Gömlek', 'Wide Leg Kumaş Pantolon', 'Deri Loafer', 'Deri Görünümlü Omuz Çantası']},
    {'id': 'hafta-sonu', 'ad': 'Hafta sonu rahat', 'metin': 'Örgü hırka, basic tişört ve mom jean; kalın taban sneaker ile gün boyu rahat.', 'foto': 'hero-3',
     'urunler': ['Örgü Düğmeli Hırka', 'Basic Pamuklu Tişört', 'Yüksek Bel Mom Jean', 'Kalın Taban Sneaker', 'Kanvas Tote Çanta']},
    {'id': 'erkek-ofis', 'ad': 'Erkek: sade ve düzenli', 'metin': 'Yün karışımlı kaban, oxford gömlek ve chino pantolon; süet bot ile tamamlanır.', 'foto': 'koleksiyon-erkek',
     'urunler': ['Yün Karışımlı Kaban', 'Oxford Gömlek', 'Chino Pantolon', 'Süet Chelsea Bot', 'Klasik Deri Kemer']},
    {'id': 'erkek-rahat', 'ad': 'Erkek: hafta sonu', 'metin': 'Kapüşonlu sweatshirt, slim jean ve beyaz sneaker; serin günlerde bere ile.', 'foto': 'koleksiyon-erkek',
     'urunler': ['Kapüşonlu Sweatshirt', 'Slim Fit Jean', 'Beyaz Deri Sneaker', 'Yün Karışımlı Bere']},
]

TR = str.maketrans('çğıöşüÇĞİÖŞÜâîû’\'', 'cgiosuCGIOSUaiu  ')
def slug(s):
    import re
    s = s.translate(TR).lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

def _h(*p):  # kararlı sözde rastgele (yayından yayına aynı)
    return int(hashlib.md5('|'.join(map(str, p)).encode()).hexdigest()[:8], 16)

ACIK = {  # alt kategoriye göre kısa açıklama kalıbı (satış dili yok)
    'Elbise': 'Gün içinde ve akşam giyilebilen, sade kesimli bir elbise.',
    'Bluz ve Gömlek': 'Pantolon, etek ya da jean ile kombinlenebilen gündelik bir parça.',
    'Gömlek': 'İş ve gündelik kullanım için düzgün duruşlu bir gömlek.',
    'Tişört': 'Tek başına ya da katmanlı kombinlerde kullanılabilen temel parça.', 'Tişört ve Polo': 'Tek başına ya da katmanlı kombinlerde kullanılabilen temel parça.',
    'Pantolon ve Jean': 'Günlük kullanıma uygun, rahat hareket alanı bırakan bir kesim.',
    'Etek': 'Triko, gömlek ya da tişörtle kombinlenebilen bir etek.',
    'Ceket ve Mont': 'Serin ve soğuk günler için dış giyim parçası.',
    'Triko': 'Katmanlı giyime uygun, yumuşak dokulu bir triko.', 'Triko ve Sweatshirt': 'Katmanlı giyime uygun, yumuşak dokulu bir parça.',
    'İç Giyim ve Pijama': 'Evde rahat kullanım için yumuşak dokulu bir takım.', 'İç Giyim': 'Günlük kullanım için yumuşak ve esnek iç giyim.',
    'Ayakkabı': 'Gün boyu kullanım için tasarlanmış, kombinlere uyumlu bir model.', 'Çanta': 'Günlük eşyalarınız için kullanışlı bir çanta.',
    'Kız Çocuk': 'Oyun ve gündelik kullanım için rahat bir parça.', 'Erkek Çocuk': 'Oyun ve gündelik kullanım için rahat bir parça.',
    'Bebek': 'Hassas ciltler için yumuşak dokulu bebek giyimi.', 'Çocuk Ayakkabı': 'Kolay giyilip çıkarılabilen çocuk ayakkabısı.',
    'Kemer': 'Jean ve kumaş pantolonlarla kullanılabilen klasik bir kemer.', 'Şapka ve Bere': 'Serin günler ve güneşli havalar için tamamlayıcı aksesuar.',
    'Atkı ve Şal': 'Kaban ve montlarla kullanılabilen tamamlayıcı aksesuar.', 'Çorap': 'Günlük kullanım için çok renkli paket.', 'Takı': 'Sade ve hafif bir takı.',
}

def urunler(foto_sec):
    """foto_sec(alt, i, ad, kat) → [görsel anahtarı, …]; dönüş: ornek-urunler biçiminde liste."""
    out, adlar = [], {}
    for i, (ad, kat, alt, fiyat, eski, renkler, bedenler, tablo, oz) in enumerate(U):
        s = slug(ad); adlar[ad] = s
        G = foto_sec(alt, i, ad, kat)
        V = []
        for ri, r in enumerate(renkler):
            for bi, b in enumerate(bedenler):
                h = _h(s, r, b)
                yok = (h % 7 == 0) or (bi == len(bedenler) - 1 and h % 3 == 0) or (b == 'XS' and h % 2 == 0)
                if ri == 0 and bi in (1, 2): yok = False  # ilk rengin orta bedenleri stokta (önizleme düzgün görünsün)
                if len(bedenler) == 1: yok = (ri == len(renkler) - 1 and len(renkler) > 2)
                V.append([f'{r} / {b}', fiyat, eski, 0 if yok else 1, G[ri % len(G)], f'GY{i + 1:03d}-{ri + 1}{bi + 1:02d}'])
        o = dict(oz); o['tablo'] = tablo
        mt = [x for x in (o.get('kumas'), o.get('kalip') and o['kalip'] + ' kalıp', o.get('boy') if o.get('boy') not in ('', 'Normal') else '') if x]
        kisa = ACIK.get(alt, '') + (' ' + ', '.join(mt[:2]).capitalize() + '.' if mt else '')
        out.append({'slug': s, 'ad': ad, 'kat': kat, 'alt_ad': alt, 'fiyat': fiyat, 'eski': eski, 'stok': 1, 'img': G[0], 'galeri': G[:4],
                    'renkler': [[r, RENK.get(r, '#cccccc')] for r in renkler], 'bedenler': bedenler, 'v': V, 'oz': o, 'kisa': kisa,
                    't': f'2026-{11 if o.get("yeni") else 9:02d}-{1 + i % 27:02d} 10:00', 'sira': i})
    for k in KOMBIN: k['slugs'] = [adlar[x] for x in k['urunler'] if x in adlar]
    for u in out:
        k = next((k for k in KOMBIN if u['slug'] in k['slugs']), None)
        u['kombin'] = k['id'] if k else ''
    return out

# ---------- metinler ----------
DUYURU = 'Seçili ürünlerde sezon indirimi · 975 TL üzeri ücretsiz kargo · 14 gün içinde ücretsiz değişim'
SEO = {'title': 'Firma Adı: Kadın, Erkek ve Çocuk Giyim, Ayakkabı ve Aksesuar',
       'description': 'Kadın, erkek ve çocuk giyim; elbise, gömlek, jean, triko, dış giyim, ayakkabı ve aksesuar. Beden tablosu, kumaş ve kalıp bilgisiyle seçin.'}
HAKKIMIZDA = ['Kadın, erkek ve çocuk giyim ile ayakkabı ve aksesuarları çevrim içi satıyoruz. Her ürün sayfasında kumaş içeriği, kalıp, model ölçüsü ve bakım bilgisini açıkça paylaşıyoruz.',
              'Doğru bedeni seçmeniz için ürünlerde beden tablosu ve boy-kilo bilgisine göre beden önerisi bulunur. Beden uymazsa değişim talebinizi Hesabım sayfasından iletebilirsiniz.']
