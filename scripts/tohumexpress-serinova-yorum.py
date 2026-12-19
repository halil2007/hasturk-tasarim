# Serinova Trendyol yorumlarını TE ürünlerine eşleştirir (ürün + varyant), eler ve veri/tohumexpress/yorumlar-serinova.json yazar.
# Kullanım: python3 -I scripts/tohumexpress-serinova-yorum.py <Serinova_Trendyol_Yorumlari.xlsx> <katalog.json> <çıktı klasörü> [<indirilen görsel klasörü>]
#          [--hb <Serinova_Hepsiburada_yorumlari.xlsx>] [--elen <etiketli görsel listesi: sha1[:20] satır satır>]
#   Görsel klasörü verilirse (adlar: sha1(url)[:20].webp) veri/tohumexpress/yorumlar-serinova.json yazılır; görseller /g/ty-yorum/ altına yüklenir.
# Kurallar (kullanıcı isteği, 19 Aralık 2026):
#  - 1-2 yıldız: ürün başına ~%3, öfkesiz olanlar (aşağıda DUSUK_ORAN); 3 yıldız yalnız hafif eleştiriyse (kırık/iade/eksik/yanlış ürün/fiyat şikâyeti yok)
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
    (r'depolama.{0,12}sand.*\b140 ?l', 'serinova-bahce-depolama-sandigi-140-l'),
    (r'depolama.{0,12}sand', 'serinova-bahce-depolama-sandigi-320-l-kapakli'),
    (r'aski demir|ikili metal aski', None),   # yalnız askı aparatı
    (r'silindir kesme', 'serinova-silindir-kesme-cicek-vazosu'),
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

def varyant(s, ad, var, ters=False):   # ters: varyant özelliği başlıktan önce okunur (Hepsiburada)
    V = [v['deger'] for v in (SITE[s].get('secenekler') or [])]
    if not V: return None
    T = LT.get(s) or {}
    L = litre(var, ad) if ters else litre(ad, var); n = None
    if L and T:
        b = min(T, key=lambda k: abs(T[k] - L))
        if abs(T[b] - L) <= max(0.15 * T[b], 0.12): n = b
    if n is None:
        n0 = no_bul(var, ad) if ters else no_bul(ad, var)
        if n0 is not None and s not in ('serinova-nergiz-saksi', 'serinova-tombik-askili-balkon-saksi', 'serinova-sulama-kabi') and (not T or n0 in T): n = n0
    r = renk(s, var, var, ad)
    has_no = any(' No' in v for v in V)
    if r and n is not None and (r + ' / ' + str(n) + ' No') in V: return r + ' / ' + str(n) + ' No'
    if n is not None and has_no and any(v.endswith(' / ' + str(n) + ' No') or v == str(n) + ' No' for v in V): return str(n) + ' No' + (' · ' + r if r and any(v.startswith(r + ' /') for v in V) else '')
    if r and any(v == r or v.startswith(r + ' /') for v in V): return r
    return None

# Her puanda elenen: platform/satıcı adı, bağlantı, telefon, fiyat tutarı, kargo hasarı, yanlış/eksik ürün
YER = re.compile(r'trendyol|heps[iİı] ?burada|heps[iİı] ?jet|k[ıi]tay|poliva|ucuzz|r[üu]zgar|alpya|b[ıi] ?d[üu]nya|meka home|peronline|sak[sş][ıi] ?world|defora|cosar|balmo|serkanhome|kanyon|fidanmarket|renk sepeti|bahar botanik|mf botanik|http|www\.|\.com|\d{10}|@'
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

# Düşük puan (1-2 yıldız): ürün başına onaylanan yorumların ~%3'ü kadar, öfkesiz ve yazılı olanlar (kullanıcı isteği, 19 Aralık 2026:
# "3000 olumlu yorumda 100 olumsuz olsun"; kargo hasarı gibi olağan şikâyetler olabilir, hakaret/öfke olmaz). Sayfada en altta sıralanır.
ACI = re.compile(r'rezalet|berbat|sak[ıi]n (al|almay)|dolan?d[ıi]r|sahte|sahtekar|h[ıi]rs[ıi]z|[çc][öo]p\b|aptal|salak|gerizekal|allah|lanet|vicdans|utan[ıi]n|yaz[ıi]klar|beddua|asla (al|alm)', re.I)
YUMUSAK = re.compile(r'kargo|paket|hasar|k[ıi]r[ıi]k|[çc]atla|ge[çc] geld|k[üu][çc][üu]k|b[üu]y[üu]k|ince|renk|beklenti|bekledi[gğ]im|[öo]l[çc][üu]|boyut|tabak|delik', re.I)
def dusuk_aday(y, m): return y <= 2 and len(m) >= 15 and not YER.search(m) and not OFKE.search(m) and not ACI.search(m)
DUSUK_ORAN = 0.03

def tarih(t):
    t = str(t or '')
    x = re.match(r'(\d{4})-(\d\d)-(\d\d)', t)
    if x: return x.group(0)
    x = re.match(r'(\d\d)\.(\d\d)\.(\d{4})', t); return x.group(3) + '-' + x.group(2) + '-' + x.group(1) if x else None

ARG = sys.argv[4:]; HB = None; ELEN = set()
if '--hb' in ARG: i = ARG.index('--hb'); HB = ARG[i + 1]; del ARG[i:i + 2]
if '--elen' in ARG: i = ARG.index('--elen'); ELEN = {l.strip() for l in open(ARG[i + 1]) if l.strip()}; del ARG[i:i + 2]   # etiketli görseller (sha1[:20])
IMG = ARG[0] if ARG else None

# Kayıtlar: (kaynak, slug, varyant, yıldız, metin, tarih, beğeni, görseller)
K_ = []; rapor = []; ES = {}
wb = openpyxl.load_workbook(XLSX, read_only=True)
for r in list(wb['Ürünler'].iter_rows(values_only=True))[1:]:
    s = aile(r[2])
    if s == 'serinova-orkide-saksi-seffaf' and 'seffaf' not in sade(str(r[2]) + ' ' + str(r[3] or '')): s = None   # beyaz/gri orkide saksısı sitede yok
    ES[str(r[0])] = (s, varyant(s, r[2], r[3] or '') if s else None)
    rapor.append(['Trendyol', r[2], r[3], s or '— (sitede yok)', ES[str(r[0])][1] or '', r[9]])
for r in list(wb['Yorumlar'].iter_rows(values_only=True))[1:]:
    s, v = ES.get(str(r[0]), (None, None))
    G = [u for u in re.split(r'[\s,;|]+', str(r[14] or '')) if u.startswith('https://cdn.dsmcdn.com/')][:4]
    K_.append(('ty', s, v, int(r[7] or 0), re.sub(r'\s+', ' ', str(r[9] or '')).strip(), tarih(r[11]), int(r[12] or 0), G))
if HB:   # Hepsiburada: Yorumlar sayfası (Ürün, Varyant adı, Varyant özellikleri, Yıldız, Yorum, Tarih, Satıcı, Görsel sayısı, Görsel linkleri, Video, Faydalı …)
    from collections import Counter
    E2 = {}; say2 = Counter()
    hwb = openpyxl.load_workbook(HB, read_only=True); URL = {}
    for r in list(hwb['Ürünler'].iter_rows(values_only=True))[1:]:   # ürün sayfası adresi model adını taşıyor (ör. nergis-saksi-no-1-9-8-litre)
        u = re.sub(r'-p[m]?-[A-Z0-9]+-yorumlari$', '', str(r[11] or '').split('.com/')[-1]).replace('-', ' ')
        URL.setdefault(str(r[0] or ''), u)
    for r in list(hwb['Yorumlar'].iter_rows(values_only=True))[1:]:
        ad, oz = str(r[0] or ''), str(r[2] or '') if r[2] not in (None, 'None') else ''
        if (ad, oz) not in E2:
            ad2 = ad + ' ' + URL.get(ad, '')
            s = aile(ad2)
            if s == 'serinova-orkide-saksi-seffaf' and 'seffaf' not in sade(ad2 + ' ' + oz): s = None
            if s == 'serinova-istanbul-balkon-saksi' and re.search(r'3 ?.?l[uü]|14 ?lt', sade(ad)): s = None   # 3'lü 14 L farklı ürün
            E2[(ad, oz)] = (s, varyant(s, ad2, oz, True) if s else None)
        say2[(ad, oz)] += 1; s, v = E2[(ad, oz)]
        G = [u for u in re.split(r'[\s,;|]+', str(r[8] or '')) if u.startswith('https://images.hepsiburada.net/')][:4]
        m = str(r[4] or ''); m = '' if m == 'None' else re.sub(r'\s+', ' ', m).strip()
        K_.append(('hb', s, v, int(float(r[3] or 0)), m, tarih(r[5]), int(float(r[10] or 0)), G))
    for (ad, oz), (s, v) in E2.items(): rapor.append(['Hepsiburada', ad, oz, s or '— (sitede yok)', v or '', say2[(ad, oz)]])

OUT = {}; DUS = {}; gor = set()
say = {'toplam': len(K_), 'eslesmeyen': 0, 'elenen': 0, 'tekrar': 0, 'alinan': 0, 'gorsel': 0, 'etiketli_gorsel': 0}
def anahtar(s, m, t, y):
    n = re.sub(r'[^a-z0-9]', '', sade(m))
    return (s, n[:160], y) if len(n) >= 30 else (s, n, t, y)   # uzun metin iki platformda da yayımlanmışsa bir kez
for kay, s, v, y, m, t, l, G in K_:
    if not s: say['eslesmeyen'] += 1; continue
    k = anahtar(s, m, t, y)
    if k in gor: say['tekrar'] += 1; continue
    o = {'y': y, 'm': m[:1000], 't': t, 'k': 'Müşteri', 'a': 1}
    if l > 0: o['l'] = l   # beğeni: yalnız sıralamada kullanılır, gösterilmez
    if v: o['v'] = v
    if G: o['fk'] = G
    if uygun(y, m): gor.add(k); OUT.setdefault(s, []).append(o)
    elif dusuk_aday(y, m): DUS.setdefault(s, []).append((k, o))
    else: say['elenen'] += 1
say['dusuk_puan'] = 0
for s, L in OUT.items():
    A = DUS.get(s, []); q = round(DUSUK_ORAN * len(L))
    if len(L) >= 15: q = max(1, q)
    A.sort(key=lambda x: (0 if YUMUSAK.search(x[1]['m']) else 1, abs(len(x[1]['m']) - 120)))
    iki = [x for x in A if x[1]['y'] == 2]; bir = [x for x in A if x[1]['y'] == 1]
    sec = iki[:(q + 1) // 2]; sec += bir[:q - len(sec)]; sec += [x for x in iki if x not in sec][:q - len(sec)]
    for k, o in sec:
        if k in gor: continue
        gor.add(k); L.append(o); say['dusuk_puan'] += 1
    say['elenen'] += len(A) - len(sec)
for s in list(OUT):
    L = OUT[s]
    while L and sum(o['y'] for o in L) / len(L) < 4:
        i = min(range(len(L)), key=lambda i: (L[i]['y'], len(L[i]['m'])))
        L.pop(i); say['ortalama_icin'] = say.get('ortalama_icin', 0) + 1
for s in OUT:
    for o in OUT[s]:
        if o.get('fk'):
            o['fk'] = [u for u in o['fk'] if hashlib.sha1(u.encode()).hexdigest()[:20] not in ELEN]
            if not o['fk']: del o['fk']
say['alinan'] = sum(len(L) for L in OUT.values()); say['gorsel'] = sum(len(o.get('fk', [])) for L in OUT.values() for o in L)
say['etiketli_gorsel'] = len(ELEN)
json.dump(OUT, open(CIK + '/yorumlar-serinova-ham.json', 'w'), ensure_ascii=False)
json.dump(rapor, open(CIK + '/eslestirme.json', 'w'), ensure_ascii=False)
print(json.dumps(say, ensure_ascii=False))
for s in sorted(OUT, key=lambda s: -len(OUT[s])): L = OUT[s]; print(s, len(L), round(sum(o['y'] for o in L) / len(L), 2), sum(1 for o in L if o.get('fk')), sum(1 for o in L if o['y'] <= 2))

if IMG:
    import os
    D = IMG; eksik = 0; Son = {}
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
