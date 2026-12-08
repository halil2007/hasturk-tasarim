#!/usr/bin/env python3
# Bitkiye özel karışım tablosu (Tohum Express, Toprağını Hazırla sihirbazı): kullanıcının verdiği tablodan (hacimce %,
# bitki başına bileşen oranları) veri/tohumexpress/karisim-formuller.json üretir. Kullanım:
#   python3 -I scripts/tohumexpress-karisim-formul.py <tablo.xlsx>
# Tablo yalnız sayısal kaynak olarak kullanılır: dosyaya bitki adı, Latince adı, eşleştirme adları ve oranlar yazılır;
# tablonun formül metni, kaynağın adı ve tane boyu (mm) bilgisi yazılmaz.
# Oranlar "ölçü" biçimindedir (toplam 10; 10 litrede 1 ölçü = 1 litre): ölçü = yüzde / 10 (ör. %35 → 3,5; %8 → 0,8),
# böylece yüzdeler birebir korunur. Bileşen anahtarları "Kendi Toprak Karışımını Oluştur" kişiselleştirme setindeki
# kimliklerdir (veri/tohumexpress/toprak-karisim.json).
import json, os, re, sys, unicodedata
import openpyxl

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CIKTI = os.path.join(KOK, 'veri/tohumexpress/karisim-formuller.json')

# Tablo sütunu → set anahtarı. Tane boyları (0-15 / 0-30 mm, 0-4 mm …) dikkate alınmaz.
# Sette karşılığı olmayan üç bileşen en yakın set bileşenine çevrilir:
#   Tarım Kireci      → dere-kumu (Dere Kumu): kullanıcı kararı (Aralık 2026); karışıma ağırlık ve süzülme katar, pH etkisi yoktur.
#   Sepiyolit         → bentonit: ikisi de su ve besin tutan kil minerali.
#   Meşe Odunu Külü   → biochar (Tarım Kömürü): ikisi de odundan elde edilen, pH yükseltici karbonlu madde.
SUTUN = [
    (r'^Sphagnum Ham Torf', 'sphagnum'), (r'^Cocopeat', 'cocopeat'), (r'^Kalın Tarım Perliti', 'kalin-perlit'),
    (r'^İnce Tarım Perliti', 'ince-perlit'), (r'^Leonardit', 'leonardit'), (r'^Solucan Gübresi', 'solucan'),
    (r'^Beyaz Pomza', 'beyaz-pomza'), (r'^Coco Husk', 'coco-chips'), (r'^Longoz Orman Toprağı', 'orman'),
    (r'^Dere Kumu', 'dere-kumu'), (r'^Kırmızı Lav Pomza', 'pomza'), (r'^Zeolit', 'zeolit'), (r'^Fibra Asidik Torf', 'asidik'),
    (r'^Tarım Kireci', 'dere-kumu'), (r'^Sepiyolit', 'bentonit'), (r'^Vermikulit', 'vermikulit'), (r'^Coco Fiber', 'coco-fiber'),
    (r'^Meşe Odunu Külü', 'biochar'), (r'^Tarım Kömürü', 'biochar'),
]
SIRA = ['sphagnum', 'asidik', 'cocopeat', 'coco-fiber', 'coco-chips', 'orman', 'ince-perlit', 'kalin-perlit', 'beyaz-pomza', 'pomza',
        'dere-kumu', 'zeolit', 'vermikulit', 'bentonit', 'biochar', 'solucan', 'leonardit']

TR = str.maketrans({'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u'})
def kat(s):  # küçük harf, Türkçe harfsiz, yalnız harf/rakam ve tek boşluk
    s = str(s or '').replace('I', 'ı').replace('İ', 'i').lower().translate(TR)
    s = unicodedata.normalize('NFKD', s); s = ''.join(c for c in s if not unicodedata.combining(c))
    return ' '.join(re.findall(r'[a-z0-9]+', s))

TURKCE = re.compile(r'[çğıöşüÇĞİÖŞÜ]')
LATINCE_DEGIL = {'bok choy', 'mor yonca', 'aroid bitkileri', 'lahana', 'karnabahar', 'ispanak', 'leyland servisi', 'zz', 'pothos', 'nane', 'kekik'}
NOT = {'gubresiz asidik', 'saksida zeytin', 'bodur kiraz fidani', 'diger orkideler'}  # açıklama; eşleştirme adı değil
GENEL = r' (bitkisi|agaci|cicegi|palmiyesi|bitkiler)$'

def ayir(not_):
    """Tür / Not sütunu → (Latince ad, ek adlar)"""
    lat, ek = [], []
    for par in re.findall(r'\(([^)]*)\)', not_ or ''):
        k = kat(par)
        if k and k not in NOT: (ek if TURKCE.search(par) or k in LATINCE_DEGIL else lat).append(par.strip())
    ana = re.sub(r'\([^)]*\)', ' ', not_ or '')
    for p in re.split(r',| ve ', ana):
        p = p.strip(); k = kat(p)
        if not k or k in NOT: continue
        (ek if TURKCE.search(p) or k in LATINCE_DEGIL else lat).append(p)
    return ', '.join(lat), ek

AD_DUZELT = {
    'telgraf cicegi': {'ad': 'Yeşim Bitkisi', 'ekle': ['yesim bitkisi', 'crassula'], 'cikar': ['telgraf cicegi', 'telgraf']},
    'tradescantia': {'ekle': ['telgraf cicegi', 'telgraf', 'tradeskantya']},
    'hurma palmiyesi': {'cikar': ['hurma']},
    'lahanagiller': {'ekle': ['brokoli', 'bruksel lahanasi', 'kara lahana'], 'cikar': ['ispanak']},
    'aromatik bitkiler': {'cikar': ['kekik']},
    'fasulye': {'ekle': ['barbunya']},
}


def main():
    if len(sys.argv) < 2: sys.exit('Kullanım: tohumexpress-karisim-formul.py <tablo.xlsx>')
    ws = openpyxl.load_workbook(sys.argv[1], data_only=True, read_only=True)['Formüller']
    satir = list(ws.iter_rows(values_only=True)); H = [str(h or '') for h in satir[0]]
    eslem = {}
    for i, h in enumerate(H):
        for desen, k in SUTUN:
            if re.match(desen, h): eslem[i] = k; break
    bilinmeyen = [h for i, h in enumerate(H) if h.endswith('%') and i not in eslem and not h.startswith('Toplam')]
    if bilinmeyen: sys.exit('Hata: eşlenmemiş sütun: %s' % bilinmeyen)
    B = []
    for r in satir[1:]:
        if not r[0]: continue
        yuzde = {}
        for i, k in eslem.items():
            if r[i]: yuzde[k] = yuzde.get(k, 0) + float(r[i])
        if abs(sum(yuzde.values()) - 100) > 0.01: sys.exit('Hata: %s toplamı %s' % (r[0], sum(yuzde.values())))
        lat, ek = ayir(r[1])
        ad = str(r[0]).strip()
        adlar = [kat(ad)] + [kat(x) for x in ek] + [kat(x) for x in re.split(r',| ve ', lat) if x.strip()]
        kisa = re.sub(GENEL, '', kat(ad))   # "Kahve Bitkisi" → "kahve" (kısalan ad 5 harften kısaysa eklenmez: "dua", "para")
        if kisa != kat(ad) and len(kisa) >= 5: adlar.append(kisa)
        adlar = [a for i, a in enumerate(adlar) if a and len(a) >= 3 and a not in adlar[:i]]
        # Sinekkapan asit sever; tarım kömürü (ürün notu: asit seven bitkilerde kullanmayın) payı fibra asidik torfa geçer
        # (kullanıcı kararı, Aralık 2026).
        if kat(ad).startswith('sinekkapan') and yuzde.get('biochar'):
            yuzde['asidik'] = yuzde.get('asidik', 0) + yuzde.pop('biochar')
        parts = [[round(yuzde[k] / 10, 2), k] for k in SIRA if yuzde.get(k)]
        # Ad düzeltmeleri (Bilge denetimi, Aralık 2026; oranlar değişmez): "telgraf çiçeği" halk dilinde Tradescantia'dır,
        # tablodaki Crassula ovata satırı yeşim bitkisidir; "hurma" Trabzon hurmasını da yakaladığı için palmiyeden çıkar;
        # ıspanak lahanagil değildir; kekik kuru-kumlu toprak ister (aromatik nemli karışıma bağlanmaz); barbunya fasulyedir.
        d = AD_DUZELT.get(kat(ad))
        if d:
            ad = d.get('ad', ad)
            adlar = [a for a in d.get('ekle', []) + adlar if a not in d.get('cikar', [])]
            if d.get('ad'): adlar = [kat(ad)] + [a for a in adlar if a != kat(ad)]
        B.append({'ad': ad, 'latin': lat, 'adlar': adlar, 'parts': parts})
    # Aynı eşleştirme adı iki bitkide olmasın (ilk gelen tutar)
    gor = {}
    for b in B:
        b['adlar'] = [a for a in b['adlar'] if gor.setdefault(a, b['ad']) == b['ad']]
    ac = ('Bitkiye özel karışım oranları (Tohum Express /urunbul/tarif). parts: [ölçü, set anahtarı], toplam 10 ölçü (ölçü = hacimce % / 10). '
          'Üretici: scripts/tohumexpress-karisim-formul.py. Sette olmayan bileşenler: tarım kireci → dere kumu, sepiyolit → bentonit, meşe odunu külü → biochar.')
    with open(CIKTI, 'w', encoding='utf-8') as f:   # bitki başına bir satır (farklar okunur kalsın)
        f.write('{"_aciklama": ' + json.dumps(ac, ensure_ascii=False) + ',\n"bitkiler": [\n' +
                ',\n'.join(json.dumps(b, ensure_ascii=False, separators=(',', ':')) for b in B) + '\n]}\n')
    print(len(B), 'bitki yazıldı:', os.path.relpath(CIKTI, KOK))

if __name__ == '__main__':
    main()
