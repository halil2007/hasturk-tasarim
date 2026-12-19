# Serinova Trendyol yorumlarını TE ürünlerine eşleştirir (ürün + varyant), eler ve veri/tohumexpress/yorumlar-serinova.json yazar.
# Kullanım: python3 -I scripts/tohumexpress-serinova-yorum.py <Serinova_Trendyol_Yorumlari.xlsx> <katalog.json> <çıktı klasörü> [<indirilen görsel klasörü>]
#   Görsel klasörü verilirse (adlar: sha1(url)[:20].webp) veri/tohumexpress/yorumlar-serinova.json yazılır; görseller /g/ty-yorum/ altına yüklenir.
# Kurallar (kullanıcı isteği, 19 Aralık 2026):
#  - 1-2 yıldız alınmaz; 3 yıldız yalnız hafif eleştiriyse (kırık/iade/eksik/yanlış ürün/fiyat şikâyeti yok)
#  - Trendyol, satıcı adı, bağlantı, telefon geçen yorum alınmaz
#  - aynı metni farklı kişilerin yazdığı yorumlar ayrı ayrı kalır; yalnız aynı ürün+metin+tarih+puan tekrarı (aynı yorumun iki ilanda görünmesi) bir kez sayılır
#  - a:1 = başka platformdan aktarılan yorum: sayfada görünür, arama motorlarına (JSON-LD) bildirilmez
import sys, json, re, unicodedata, hashlib, openpyxl

XLSX, KAT, CIK = sys.argv[1], sys.argv[2], sys.argv[3]
K = json.load(open(KAT))
SITE = {s: u for s, u in K.items() if s.startswith('serinova-')}

def kucuk(s): return (s or '').replace('İ', 'i').replace('I', 'ı').lower()
def sade(s):
    s = kucuk(s); return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').replace('ı', 'i')

# Ölçü tabloları: açıklamadaki "N NO … X L" satırları
def tablo(s):
    t = re.sub(r'\s+', ' ', re.sub('<[^>]+>', ' ', SITE[s].get('aciklama') or '')); m = {}
    for x in re.finditer(r'(\d{1,2}) NO\b(.{0,60}?)(\d+(?:,\d+)?) ?(L|litre|lt)\b', t, re.I):
        n = int(x.group(1)); m.setdefault(n, float(x.group(3).replace(',', '.')))
    return m
LT = {s: tablo(s) for s in SITE}
LT['serinova-kumsal-vazo-saksi'] = {1: 5.5, 2: 9.0, 3: 13.7}   # açıklamadaki tablo cm veriyor; Trendyol ilanlarındaki hacimler
LT['serinova-lilyum-vazo-saksi'] = {1: 9.0}
LT['serinova-sulama-kabi'] = {}   # açıklamadaki tablo hacmi ayırmıyor; yalnız renk

# Model ailesi → site ürünü (sıra önemli: özelden genele)
AILE = [
    (r'kaktus dikim|dikim soku|dikim seti', 'serinova-kaktus-dikim-seti'),
    (r'depolama sand', 'serinova-bahce-depolama-sandigi-320-l-kapakli'),
    (r'bahce arabas', 'serinova-bahce-arabasi-tekerlekli'),
    (r'sulama bidon|sb06', 'serinova-sulama-bidonu'),
    (r'sulama kab', 'serinova-sulama-kabi'),
    (r'fanus|hobi seras|yetistirme seras', None),  # aşağıda ayrıca
    (r'konik kesme', 'serinova-konik-kesme-cicek-vazosu'),
    (r'lotus tabak', 'serinova-lotus-tabakli-saksi'),
    (r'lotus vazo', 'serinova-lotus-vazo'),
    (r'pamukkale', 'serinova-pamukkale-saksi-4lu-set'),
    (r'palmiye', 'serinova-palmiye-saksi'),
    (r'lilyum', 'serinova-lilyum-vazo-saksi'),
    (r'kuple', 'serinova-kuple-saksi'),
    (r'kumsal', 'serinova-kumsal-vazo-saksi'),
    (r'\blale\b', 'serinova-lale-bahce-saksisi'),
    (r'kure saks|^kure\b', 'serinova-kure-saksi'),
    (r'kapodokya balkon|kapadokya balkon', 'serinova-kapadokya-balkon-saksi-kristal-seffaf'),
    (r'sumela', 'serinova-sumela-saksi'),
    (r'hasir balkon', 'serinova-hasir-balkon-saksi'),
    (r'hasir saks', 'serinova-hasir-saksi'),
    (r'hisar.*tabag', None),                 # yalnız tabak: ürün yok
    (r'hisar|hk0\d', 'serinova-hisar-kare-saksi'),
    (r'kemer balkon', 'serinova-kemer-balkon-saksi'),
    (r'kemer bahce|kbt0', 'serinova-kemer-bahce-saksi'),
    (r'donence', 'serinova-donence-saksi-3lu-set'),
    (r'ova balkon', 'serinova-ova-balkon-saksi'),
    (r'safir makrome', 'serinova-safir-makrome-askili-saksi'),
    (r'damla makrome', 'serinova-damla-makrome-askili-saksi'),
    (r'damla.*duvar', 'serinova-damla-duvar-saksi'),
    (r'damla|^d0\d\d', 'serinova-damla-saksi'),
    (r'vega', 'serinova-vega-saksi'),
    (r'villa ayakli', 'serinova-villa-ayakli-bahce-saksisi-fanussuz'),
    (r'villa kare|vk0\d', 'serinova-villa-kare-saksi'),
    (r'villa balkon|v620', 'serinova-villa-balkon-saksi'),
    (r'villa bahce', 'serinova-villa-bahce-saksi'),
    (r'villa|v5\d\d', 'serinova-villa-saksi'),
    (r'yali balkon|yb0\d', 'serinova-yali-balkon-saksi'),
    (r'yali|ys0\d|ys7', 'serinova-yali-saksi-tabakli'),
    (r'yakut|yk0\d|yas6', 'serinova-yakut-saksi'),
    (r'luks ayakli', 'serinova-ayakli-bahce-saksisi'),
    (r'luks sak', 'serinova-luks-saksi'),
    (r'orkide kab', 'serinova-orkide-kabi-seffaf'),
    (r'orkide saksi(si)? papatya', None),
    (r'orkide', 'serinova-orkide-saksi-seffaf'),
    (r'papatya', 'serinova-papatya-saksi'),
    (r'ayakli bahce sera|sera saksisi fanuslu', 'serinova-ayakli-bahce-sera-saksisi-fanuslu'),
    (r'ayakli bahce|bahce cit saks|ab01', 'serinova-ayakli-bahce-saksisi'),
    (r'istanbul balkon saksi metal aski', 'serinova-istanbul-balkon-saksi-askisi'),
    (r'istanbul.*balkon|istanbul cit balkon|balkon saksisi aski apartli', 'serinova-istanbul-balkon-saksi'),
    (r'istanbul|is02', 'serinova-istanbul-saksi'),
    (r'tombik', 'serinova-tombik-askili-balkon-saksi'),
    (r'elvan aranjman|elvan arajman', 'serinova-elvan-arajman-saksi'),
    (r'amasra-elvan', None),
    (r'amasra', 'serinova-amasra-saksi'),
    (r'elvan', 'serinova-elvan-kaktus-saksi'),
    (r'kayik', None),
    (r'arajman|aranjman', 'serinova-arajman-saksi'),
    (r'nergi[sz]|kapionu saksisi', 'serinova-nergiz-saksi'),
    (r'^9,8 litre saksi dekoratif', 'serinova-nergiz-saksi'),   # 9,8 L Kırık Beyaz ilanı: Nergiz 9,8 L
    (r'atlas', 'serinova-atlas-saksi'),
    (r'^3 litre 19cap.*yali', 'serinova-yali-saksi-tabakli'),
]
def aile(ad):
    a = re.sub(r'^(serinova )+', '', sade(ad).strip())
    if re.search(r'kapadokya kristal desenli orkide', a): return None   # beyaz desenli model; sitedeki şeffaf orkide saksısı değil
    if re.search(r'villa ayakli', a): return 'serinova-villa-ayakli-bahce-saksisi-fanussuz'
    if re.search(r'sera saksisi fanuslu', a): return 'serinova-ayakli-bahce-sera-saksisi-fanuslu'
    if re.search(r'fanus|hobi seras|yetistirme seras', a): return 'serinova-fide-yetistirme-fanusu'
    for d, s in AILE:
        if re.search(d, a): return s
    return None

def litre(*metin):
    for m in metin:
        a = sade(m).replace(',', '.')
        x = re.search(r'(\d+(?:\.\d+)?) ?(?:l\b|lt|litre|litr)', a)
        if x:
            v = float(x.group(1))
            if v >= 60 and re.search(r'\b(98|76|66) ?(?:l|lt|litre)', a) and '9.8' not in a: pass
            if v == 98: v = 9.8   # "98 Litre Nergis" yazım hatası
            return v
    return None
def no_bul(*metin):
    for m in metin:
        a = sade(m)
        x = re.search(r'(?:no[:.]? ?|numara ?)(\d{1,2})\b', a) or re.search(r'\b(\d{1,2}) ?no\b', a) or re.search(r'\b(?:ys|yk|hk|vk|dm|dd|kbt|is|or|n-?0)0?(\d)\b', a)
        if x: return int(x.group(1))
    return None

RENK = [('kirik beyaz', 'Kirli Beyaz'), ('kirlibeyaz', 'Kirli Beyaz'), ('kirli beyaz', 'Kirli Beyaz'), ('krem', 'Kirli Beyaz'), ('tas beyaz', 'Taş Beyaz'),
        ('antrasit', 'Antrasit'), ('acik gri', 'Antrasit'), ('gri', 'Antrasit'), ('mokka', 'Mocha'), ('moka', 'Mocha'), ('mocha', 'Mocha'), ('kahverengi', 'Kahverengi'), ('kahve', 'Kahverengi'),
        ('beyaz', 'Beyaz'), ('siyah', 'Siyah'), ('kiremit', 'Kiremit'), ('kremit', 'Kiremit'), ('turuncu', 'Kiremit'), ('yesil', 'Yeşil'), ('seffaf', 'Şeffaf'), ('visne', 'Vişne'), ('bej', 'Kum Beji'), ('altin', 'Altın'), ('gold', 'Altın')]
def renk(s, var, *metin):
    C = {v['deger'].split(' / ')[0] for v in (SITE[s].get('secenekler') or [])}
    for m in metin:
        a = sade(m)
        if re.search(r'cok renkli|karma|karisik|asorti|[a-z], ?[a-z]', a): return None
        for k, r in RENK:
            if k in a:
                al = {'Kirli Beyaz': ['Kirli Beyaz', 'Taş Beyaz', 'Beyaz', 'Süt Beyaz'], 'Beyaz': ['Beyaz', 'Kirli Beyaz', 'Taş Beyaz', 'Süt Beyaz'], 'Taş Beyaz': ['Taş Beyaz', 'Kirli Beyaz'],
                      'Siyah': ['Siyah', 'S.Siyah'], 'Yeşil': ['Yeşil', 'Yeni Yeşil'], 'Kahverengi': ['Kahverengi', 'Mocha'], 'Mocha': ['Mocha', 'Kahverengi'], 'Kum Beji': ['Kum Beji', 'Mocha'], 'Antrasit': ['Antrasit']}.get(r, [r])
                for x in al:
                    if x in C: return x
                return None
    return None

def varyant(s, ad, var):
    V = [v['deger'] for v in (SITE[s].get('secenekler') or [])]
    if not V: return None
    T = LT.get(s) or {}
    L = litre(ad, var); n = None
    if L and T:
        b = min(T, key=lambda k: abs(T[k] - L))
        if abs(T[b] - L) <= max(0.15 * T[b], 0.12): n = b
    if n is None:
        n0 = no_bul(ad, var)
        if n0 is not None and s not in ('serinova-nergiz-saksi', 'serinova-tombik-askili-balkon-saksi', 'serinova-sulama-kabi') and (not T or n0 in T): n = n0
    r = renk(s, var, var, ad)
    has_no = any(' No' in v for v in V)
    if r and n is not None and (r + ' / ' + str(n) + ' No') in V: return r + ' / ' + str(n) + ' No'
    if n is not None and has_no and any(v.endswith(' / ' + str(n) + ' No') or v == str(n) + ' No' for v in V): return str(n) + ' No' + (' · ' + r if r and any(v.startswith(r + ' /') for v in V) else '')
    if r and any(v == r or v.startswith(r + ' /') for v in V): return r
    return None

# Her puanda elenen: platform/satıcı adı, bağlantı, telefon, fiyat tutarı, kargo hasarı, yanlış/eksik ürün
YER = re.compile(r'trendyol|k[ıi]tay|poliva|ucuzz|r[üu]zgar|alpya|b[ıi] ?d[üu]nya|meka home|peronline|sak[sş][ıi] ?world|defora|cosar|balmo|serkanhome|kanyon|fidanmarket|renk sepeti|bahar botanik|mf botanik|http|www\.|\.com|\d{10}|@'
                 r'|\b\d+ ?(tl|lira)\b|₺', re.I)
HASAR = re.compile(r'k[ıi]r[ıi]k (gel|[çc][ıi]k|ula[şs]|yolla|g[öo]nder|var|teslim)|k[ıi]r[ıi]lm[ıi][şs]|k[ıi]r[ıi]ld[ıi]|[çc]atla|hasar(?!s[ıi]z)|par[çc]alan|iade|eksik(?!siz)|yanl[ıi][şs]|fark[lı]+ renk|ba[şs]ka renk|renk.{0,25}(g[öo]nder|farkl|yanl)|sahte|dolandır|muhatap', re.I)
# Her puanda: öfkeli şikâyet / satıcıyla anlaşmazlık (puan yüksek verilmiş olsa da)
OFKE = re.compile(r'[şs]ikayet|haram|hakk[ıi]m[ıi] helal|ilgisiz|ma[gğ]dur|cevap verm|yan[ıi]t verm|d[öo]n[üu][şs] yapm|rezalet|berbat|dolandır|sahtekar|tedarik[ -]?[üu]r[üu]n|hayal k[ıi]r[ıi]kl[ıi]', re.I)
# 3 yıldızda ayrıca: sert memnuniyetsizlik
SERT = re.compile(r'rezalet|berbat|kalitesiz|[çc][öo]p\b|sak[ıi]n al|tavsiye etmem|[öo]nermem|pi[şs]man|kötü|k[öo]t[üu]|para(n[ıi]z)?a? de[gğ]mez|ince plastik|[çc]ok ince|dayan[ıi]ks[ıi]z', re.I)
def uygun(y, m):
    if y <= 2 or not m or len(m.strip()) < 2: return False
    if YER.search(m) or HASAR.search(m) or OFKE.search(m): return False
    if y == 3 and SERT.search(m): return False
    return True

wb = openpyxl.load_workbook(XLSX, read_only=True)
P = list(wb['Ürünler'].iter_rows(values_only=True))[1:]
Y = list(wb['Yorumlar'].iter_rows(values_only=True))[1:]
ES = {}; rapor = []
for r in P:
    s = aile(r[2])
    if s == 'serinova-orkide-saksi-seffaf' and 'seffaf' not in sade(str(r[2]) + ' ' + str(r[3] or '')): s = None   # beyaz/gri orkide saksısı sitede yok
    ES[str(r[0])] = (s, varyant(s, r[2], r[3] or '') if s else None)
    rapor.append([r[0], r[2], r[3], s or '— (sitede yok)', ES[str(r[0])][1] or '', r[9]])

def tarih(t):
    x = re.match(r'(\d\d)\.(\d\d)\.(\d{4})', str(t or '')); return x.group(3) + '-' + x.group(2) + '-' + x.group(1) if x else None
OUT = {}; gor = set(); say = {'toplam': len(Y), 'eslesmeyen': 0, 'elenen': 0, 'tekrar': 0, 'alinan': 0, 'gorsel': 0}
for r in Y:
    s, v = ES.get(str(r[0]), (None, None))
    if not s: say['eslesmeyen'] += 1; continue
    y = int(r[7] or 0); m = re.sub(r'\s+', ' ', str(r[9] or '')).strip()
    if not uygun(y, m): say['elenen'] += 1; continue
    t = tarih(r[11]); k = (s, m, t, y)
    if k in gor: say['tekrar'] += 1; continue
    gor.add(k)
    G = [u for u in re.split(r'[\s,;|]+', str(r[14] or '')) if u.startswith('https://cdn.dsmcdn.com/')][:4]
    o = {'y': y, 'm': m[:1000], 't': t, 'k': 'Müşteri', 'a': 1}
    if int(r[12] or 0) > 0: o['l'] = int(r[12])   # beğeni: yalnız sıralamada kullanılır, gösterilmez
    if v: o['v'] = v
    if G: o['fk'] = G; say['gorsel'] += len(G)
    OUT.setdefault(s, []).append(o); say['alinan'] += 1
for s in list(OUT):
    L = OUT[s]
    while L and sum(o['y'] for o in L) / len(L) < 4:
        i = min(range(len(L)), key=lambda i: (L[i]['y'], len(L[i]['m'])))
        L.pop(i); say['alinan'] -= 1; say['ortalama_icin'] = say.get('ortalama_icin', 0) + 1
for s in OUT: OUT[s].sort(key=lambda o: (0 if o.get('fk') else 1, -(len(o['m']) > 40), o['t'] or ''), reverse=False)
json.dump(OUT, open(CIK + '/yorumlar-serinova-ham.json', 'w'), ensure_ascii=False)
json.dump(rapor, open(CIK + '/eslestirme.json', 'w'), ensure_ascii=False)
print(json.dumps(say, ensure_ascii=False))
for s in sorted(OUT, key=lambda s: -len(OUT[s])): L = OUT[s]; print(s, len(L), round(sum(o['y'] for o in L) / len(L), 2), sum(1 for o in L if o.get('fk')))

if len(sys.argv) > 4:
    import os
    D = sys.argv[4]; eksik = 0; Son = {}
    for s_, L in OUT.items():
        for o in L:
            fk = o.pop('fk', [])
            f = []
            for u in fk:
                h = hashlib.sha1(u.encode()).hexdigest()[:20]
                if os.path.exists(os.path.join(D, h + '.webp')): f.append('/g/ty-yorum/' + h + '.webp')
                else: eksik += 1
            if f: o['f'] = f
        Son[s_] = L
    kok = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    json.dump(Son, open(os.path.join(kok, 'veri/tohumexpress/yorumlar-serinova.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('veri yazıldı; inmeyen görsel:', eksik)
