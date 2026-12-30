# Tohum Express için "Ürün Bul" arama penceresi verisi (widget/pm-search.js'in beklediği biçimde)
# Çıktı: taslak/tohumexpress-urunbul/ > products.json, menu.json, kopru.js, yorumlar.json
# Kaynak: taslak/tohumexpress-ana-sayfa.html (URUN, Object.assign(URUN, …), VARY, YS_KAT, KSAY_F, KSAY_T),
#         veri/tohumexpress/{toprak-gubre,fide,yatak-saksi}-site.json (alt kategori), bilgi/tohumlar.json (tohum türü)
# Widget koduna dokunulmaz; Bilge Bey, Toprağını Hazırla, Kendin Tasarla, Kaç Litre, Kullanım Rehberi, kupon,
# masaüstü menü / alt bilgi / kategori sayfası eklemeleri ayarla kapatılır. Çalıştırma: python3 scripts/tohumexpress-urunbul-veri.py
import json, os, os, re, datetime

K = '/home/user/hasturk-tasarim/'
CIKTI = K + 'taslak/tohumexpress-urunbul/'
SITE = 'https://tohumexpress.com'
UB_BANNER = {k: '/g/banner/' + y + '/1200.webp' for k, y in {'sebze': 'sebze-tohumlari', 'fide': 'fideler', 'ata': 'ata-tohumlari', 'cicek': 'cicek-tohumlari', 'cim': 'cim-ve-yonca-tohumlari', 'yatak': 'bahce-yataklari-ve-kuleleri', 'gubre': 'gubreler', 'ilaclama': 'ilaclama-pompalari', 'aroma': 'aromatik-ve-yesillik-tohumlari', 'saksi': 'saksilar', 'toprak': 'topraklar', 'hasere': 'halk-sagligi-urunleri'}.items()}
CDN = 'https://cdn.myikas.com/images/'
KAT_FOTO = SITE + '/tohumexpress-foto/kat-{}.webp'
KARGO_ESIK, KARGO_UCRET = 975, 110

html = open(K + 'taslak/tohumexpress-ana-sayfa.html', encoding='utf-8').read()
dec = json.JSONDecoder()


def js_nesne(isaret, bas=0):
    """isaret'ten sonraki ilk { … } ya da [ … ] JSON değerini okur."""
    i = html.index(isaret, bas) + len(isaret)
    while html[i] not in '{[':
        i += 1
    return dec.raw_decode(html, i)[0]


TOHUM = js_nesne('const URUN=')                      # yalnız tohumlar
URUN = dict(TOHUM)
ekler = [m.start() for m in re.finditer(r'Object\.assign\(URUN,', html)]
for p in ekler:                                       # toprak/gübre/fide ve /* YATAK_SAKSI */ yatak-saksı
    URUN.update(js_nesne('Object.assign(URUN,', p))
VARY = js_nesne('const VARY =')
YS_KAT = js_nesne('const YS_KAT =')
KSAY_F = js_nesne('KSAY_F =')
KSAY_T = js_nesne('KSAY_T =')

TG = json.load(open(K + 'veri/tohumexpress/toprak-gubre-site.json', encoding='utf-8'))
# Katalogda “yeni ürün” olarak eklenen toprak/gübre ürünleri (ör. HG Asidik Sphagnum Torfu 70 Lt): Ürün Bul'da da görünsün
YENI = json.load(open(K + 'veri/tohumexpress/yeni-urunler-site.json', encoding='utf-8')) if os.path.exists(K + 'veri/tohumexpress/yeni-urunler-site.json') else {}
TG.update(YENI)
FD = json.load(open(K + 'veri/tohumexpress/fide-site.json', encoding='utf-8'))
YS = json.load(open(K + 'veri/tohumexpress/yatak-saksi-site.json', encoding='utf-8'))
EK = json.load(open(K + 'veri/tohumexpress/ekipman-site.json', encoding='utf-8')) if os.path.exists(K + 'veri/tohumexpress/ekipman-site.json') else {}  # bahçe ekipmanı ve halk sağlığı (canlı katalogdaki yeni ürünler)
TB = json.load(open(K + 'bilgi/tohumlar.json', encoding='utf-8'))
TUR_AD = {k: v.get('ad', k) for k, v in TB['turler'].items()}
TUR_AD['hiyar'] = 'Salatalık'               # bilgi dosyasında "Hıyar (salatalık)"
TUR_OF = {s: v.get('tur') for s, v in TB['urunler'].items()}
# Tohum ürünlerinin alt kategorisi (KV "alt" ile aynı kaynak; scripts/tohumexpress-tohum-kategori.py)
TOHUM_ALT_ADI = json.load(open(K + 'veri/tohumexpress/tohum-alt.json', encoding='utf-8'))['alt']

# Sitenin ana kategorileri (anahtar → ad); tohumlar "Tohumlar" başlığı altında
ADLAR = {'fide': 'Fideler', 'sebze': 'Sebze Tohumları', 'ata': 'Ata Tohumları', 'aroma': 'Aromatik & Yeşillik',
         'cicek': 'Çiçek Tohumları', 'cim': 'Çim & Yonca', 'meyve': 'Meyve Tohumu', 'set': 'Aylık Tohum Setleri',
         'toprak': 'Topraklar', 'gubre': 'Gübreler', 'yatak': 'Bahçe Yatakları ve Kuleleri', 'saksi': 'Saksılar', 'ilaclama': 'İlaçlama Pompaları', 'elaleti': 'Bahçe El Aletleri', 'hasere': 'Halk Sağlığı Ürünleri', 'bitki': 'Bitkiler'}
TOHUM_ALT = ['sebze', 'ata', 'aroma', 'cicek', 'cim', 'meyve', 'set']
ANA_SIRA = ['tohum', 'fide', 'bitki', 'toprak', 'gubre', 'yatak', 'saksi', 'ilaclama', 'elaleti', 'hasere']
from urllib.parse import quote as _q
# Ürün Bul'daki sanal ana başlıklar → sitedeki kategori adresi
ANA_K = {'ilaclama': 'ekipman&alt=' + _q('İlaçlama Pompaları'), 'elaleti': 'ekipman&alt=' + _q('Bahçe El Aletleri'), 'hasere': 'hasere', 'bitki': 'bitki'}


# Adresten yanlış türeyen ana kategoriler: sitede KV "kategori" alanı (KAT_C) geçerli; burada da aynısı
# (scripts/tohumexpress-growland-marka.py KAT_DUZ ile aynı tutulmalı)
KAT_ISTISNA = {'arzuman-kiz-gozu-cicegi-tohumu-100-adet': 'cicek', 'fare-kulagi-tohumu-500-gr': 'cim'}


def kat_tohum(s):
    # Sitedeki katOfA_ ile aynı kural (taslak/tohumexpress-ana-sayfa.html)
    if s in KAT_ISTISNA: return KAT_ISTISNA[s]
    if s in KSAY_F: return 'fide'
    if s in KSAY_T: return 'toprak'
    if re.search(r'ayi-sebze', s): return 'set'
    if re.search(r'ata-tohumu', s): return 'ata'
    if re.search(r'cim|yonca|ucgul', s): return 'cim'
    if re.search(r'cicek|lavanta|kadife|karagoz|menekse|nergis|papatya|petunya|karanfil|zinya|gazanya|sebboy|gelincik', s): return 'cicek'
    if re.search(r'cilek', s): return 'meyve'
    if re.search(r'biberiye|nane|reyhan|feslegen|kekik|tarhun|maydanoz|dereotu|dere-otu|tere|roka', s): return 'aroma'
    return 'sebze'


def slugla(t):
    t = t.lower().translate(str.maketrans('çğıöşüâîûİ', 'cgiosuaiui'))
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


def img(x):
    return x if re.match(r'^https?://', x or '') else (CDN + x if x else '')


def ana_alt(s):
    """(ana anahtar, alt kategori adı | None)"""
    if s in FD: return 'fide', FD[s][6]
    if s in TG:
        if TG[s][7] == 'ekipman':                     # yeni ekipman ürünleri (ör. Serinova): Ürün Bul'un sanal ana başlıkları
            alt = TG[s][6] or ''
            return ('ilaclama' if 'İlaçlama' in alt else 'elaleti'), (alt if alt not in ('İlaçlama Pompaları', 'Bahçe El Aletleri', '') else None)
        return TG[s][7], TG[s][6]
    if s in YS: return YS[s][7], YS[s][6]
    if s in EK: return ('hasere' if EK[s][7] == 'hasere' else 'ilaclama' if 'İlaçlama' in (EK[s][6] or '') else 'elaleti'), (EK[s][6] if EK[s][6] not in ('İlaçlama Pompaları', 'Bahçe El Aletleri') else None)
    if s in YS_KAT: return YS_KAT[s], None
    if s in TOHUM:
        k = kat_tohum(s)
        if k in ('fide', 'toprak'): return k, None
        return k, TOHUM_ALT_ADI.get(s)
    return 'sebze', None


# ---- Ürünler ----
for _s, _v in EK.items(): URUN.setdefault(_s, _v[:6])
for _s, _v in YENI.items(): URUN.setdefault(_s, _v[:6])
# Serinova ve canlı bitki ürünlerinin seçenekleri (katalogla aynı kaynak: veri/tohumexpress/serinova-urunler.json, bitki-urunler.json)
_SER = K + 'veri/tohumexpress/serinova-urunler.json'; _BIT = K + 'veri/tohumexpress/bitki-urunler.json'
for _p in (json.load(open(_SER, encoding='utf-8')) if os.path.exists(_SER) else []) + (json.load(open(_BIT, encoding='utf-8')) if os.path.exists(_BIT) else []):
    if _p.get('V') and _p['S'] not in VARY:
        _on = (URUN.get(_p['S']) or [''] * 6)[5].split('/')[0]
        VARY[_p['S']] = {'t': _p.get('TIP') or 'Seçenek', 'v': [[x['d'], x['f'], None, 1 if x.get('s') else 0, (_on + '/' + x['img'] + '/image_540.webp') if _on and x.get('img') else '', x.get('sku') or ''] for x in _p['V']]}
urunler = []
for s, u in URUN.items():
    ad, marka, fiyat, eski, stok, gorsel = u[:6]
    ana, alt = ana_alt(s)
    it = {'id': s, 'n': ad, 's': s, 'c': [], 't': [], 'b': marka or '', 'img': img(gorsel), '_ana': ana, '_alt': alt}
    if ana == 'sebze' and TUR_OF.get(s):
        it['_tur'] = TUR_OF[s]
    vr = VARY.get(s)
    if vr and vr.get('v'):
        vs = []
        for d, f, e, st, im, *sku in vr['v']:
            v = {'id': s + '|' + d, 'sku': (sku[0] if sku else '') or '', 'name': d, 'p': e if e else f, 'st': 1 if st else 0}
            if e: v['d'] = f
            vs.append(v)
        it['v'] = vs
        ok = [x for x in vr['v'] if x[3]] or vr['v']
        en = min(ok, key=lambda x: x[1])            # "başlayan fiyatlarla": en düşük (stoktaki) seçenek
        it['p'] = en[2] if en[2] else en[1]
        if en[2]: it['d'] = en[1]
        if len({x[1] for x in vr['v']}) > 1: it['multi'] = 1
        it['st'] = 1 if any(x[3] for x in vr['v']) else 0
        if len(vs) == 1: it['v1'] = vs[0]['id']
    else:
        it['p'] = eski if eski else fiyat
        if eski: it['d'] = fiyat
        it['st'] = 1 if stok else 0
        it['v1'] = s
    urunler.append(it)

# ---- Kategoriler ----
cats, by_id = [], {}


def kat(cid, ad, ana_anahtar, ust=None, gorsel=''):
    c = {'id': cid, 'n': ad, 's': 'kategori?k=' + ana_anahtar, 'k': 0, 'img': gorsel}
    if ust: c['p'] = ust
    cats.append(c); by_id[cid] = c
    return c


kat('te-tohum', 'Tohumlar', 'sebze', gorsel=KAT_FOTO.format('sebze'))
for k in TOHUM_ALT:
    kat('te-' + k, ADLAR[k], k, 'te-tohum', KAT_FOTO.format(k))
for k in ['fide', 'bitki', 'toprak', 'gubre', 'yatak', 'saksi']:
    kat('te-' + k, ADLAR[k], k, gorsel=KAT_FOTO.format(k) if k != 'gubre' else '')
for k in ['ilaclama', 'elaleti', 'hasere']:
    kat('te-' + k, ADLAR[k], ANA_K[k])

# Alt kategoriler (sitenin veri dosyalarındaki v[6]); sebze tohumlarında tür (en az 3 ürün)
tur_say = {}
for it in urunler:
    if it.get('_tur'): tur_say[it['_tur']] = tur_say.get(it['_tur'], 0) + 1
for it in urunler:
    ana, alt, cid = it['_ana'], it['_alt'], 'te-' + it['_ana']
    if alt:
        # Sebze tohumunda alt kategori adı bir tür kategorisiyle aynıysa ("Biber Tohumu") o kategori kullanılır (çift kategori olmasın)
        tid = next((t for t, a in TUR_AD.items() if a + ' Tohumu' == alt), None) if ana == 'sebze' else None
        aid = 'te-sebze-' + tid if tid else cid + '-' + slugla(alt)
        if aid not in by_id: kat(aid, alt, (ANA_K[ana].split('&')[0] + '&alt=' + _q(alt)) if ana in ANA_K else (ana + '&alt=' + _q(alt)) if ana in TOHUM_ALT else ana, cid)
        cid = aid
    elif ana == 'sebze' and tur_say.get(it.get('_tur'), 0) >= 3:
        tur = it['_tur']
        aid = 'te-sebze-' + tur
        if aid not in by_id: kat(aid, TUR_AD.get(tur, tur.title()) + ' Tohumu', 'sebze', 'te-sebze')
        cid = aid
    it['c'] = [cid]

# Fide alt kategorileri: Fideler › Sebze Fideleri › Domates, Biber, Lahanagil … (veri/tohumexpress/fide-alt-ek.json "alt": slug → ikinci alt
# kategori). Ürün alt düğüme konur; üst düğüm (Sebze Fideleri) zincirden sayıldığı için ürün orada da görünür. Sıra "agac" ile aynı.
_FEK_P = K + 'veri/tohumexpress/fide-alt-ek.json'
FEK = json.load(open(_FEK_P, encoding='utf-8')) if os.path.exists(_FEK_P) else {}
_sb = 'te-fide-' + slugla('Sebze Fideleri')
if FEK.get('alt'):
    if _sb not in by_id: kat(_sb, 'Sebze Fideleri', 'fide&alt=' + _q('Sebze Fideleri'), 'te-fide')
    _sira = [a for _u, L in FEK.get('agac', []) for a in L]
    for _a in sorted({a for a in FEK['alt'].values()}, key=lambda a: (_sira.index(a) if a in _sira else 99, a)):
        kat(_sb + '-' + slugla(_a), _a, 'fide&alt=' + _q(_a), _sb)
    for it in urunler:
        _a = FEK['alt'].get(it['s'])
        if _a and it['c'] and it['c'][0] in ('te-fide', _sb): it['c'] = [_sb + '-' + slugla(_a)]

# Üçüncü seviye: Topraklar › Toprak Düzenleyiciler ve Katkı Maddeleri › Cocopeat, Torf, Perlit … (HasTürk sitesindeki yapı).
# Bir ürün birden çok alt kategoride olabilir (ör. bitki yetiştirme seti hem Cocopeat hem Perlit).
TDA = json.load(open(K + 'veri/tohumexpress/toprak-duzenleyici-alt.json', encoding='utf-8'))
_ust = 'te-toprak-' + slugla(TDA['ust'])
if _ust not in by_id: kat(_ust, TDA['ust'], 'toprak&alt=' + _q(TDA['ust']), 'te-toprak')
_by_s = {it['s']: it for it in urunler}
open(K + 'src/tohumexpress/alt3.js', 'w', encoding='utf-8').write("// Topraklar › Toprak Düzenleyiciler ve Katkı Maddeleri › üçüncü seviye alt kategoriler (kaynak: veri/tohumexpress/toprak-duzenleyici-alt.json;\n// scripts/tohumexpress-urunbul-veri.py her çalıştığında yeniden yazılır). Kategori sayfası: /kategori?k=toprak&alt2=<ad>\nexport const ALT3_UST = " + json.dumps(TDA['ust'], ensure_ascii=False) + ";\nexport const ALT3 = " + json.dumps(TDA['alt'], ensure_ascii=False) + ";\nexport const ALT3_METIN = " + json.dumps(json.load(open(K + 'veri/tohumexpress/alt3-metin.json', encoding='utf-8')), ensure_ascii=False) + ";\n")
for _ad, _L in TDA['alt'].items():
    _aid = _ust + '-' + slugla(_ad)
    for _s in _L:
        if _s not in _by_s: continue
        if _aid not in by_id: kat(_aid, _ad, 'toprak&alt=' + _q(TDA['ust']), _ust)
        it = _by_s[_s]
        it['c'] = [c for c in it['c'] if c != _ust]  # üst başlık yerine alt kategorisi
        if _aid not in it['c']: it['c'].append(_aid)

# Sayılar (alt kategoriler dahil, her ürün bir kez) ve eksik kapak görselleri (stoktaki ilk ürün)
def zincir(cid):
    while cid:
        yield cid
        cid = by_id[cid].get('p')


for it in urunler:
    for cid in set(x for c in it['c'] for x in zincir(c)):
        by_id[cid]['k'] += 1
for c in cats:
    if not c['img']:
        alts = {c['id']} | {x['id'] for x in cats if c['id'] in zincir(x['id'])}
        aday = [it for it in urunler if any(x in alts for x in it['c']) and it['img']]
        aday.sort(key=lambda it: (not it['st'], 'solucan' not in it['s']))   # gübre: solucan gübresi görseli
        c['img'] = aday[0]['img'] if aday else ''
cats = [c for c in cats if c['k'] > 0]
# Tohum alt kategorileri alfabetik, "Diğer …" en sonda (menüde düzenli görünsün)
_tsira = lambda c: (0, '') if c.get('p') not in {'te-' + k for k in TOHUM_ALT} else (1 + c['n'].startswith('Diğer'), c['n'].replace('Ç', 'Cz').replace('İ', 'Iz').replace('Ö', 'Oz').replace('Ş', 'Sz').replace('Ü', 'Uz'))
_ti = [i for i, c in enumerate(cats) if _tsira(c)[0]]
for i, c in zip(_ti, sorted((cats[i] for i in _ti), key=_tsira)): cats[i] = c

# Stokta olmayanlar en sona (aynı grupta sitenin sırası korunur)
urunler.sort(key=lambda it: not it['st'])
for it in urunler:
    for k in ('_ana', '_alt', '_tur'): it.pop(k, None)

# ---- Ayarlar ----
POPULER = ['domates tohumu', 'biber tohumu', 'çilek', 'fide toprağı', 'solucan gübresi', 'çim tohumu', 'lavanta', 'sebze yatağı', 'ilaçlama pompası', 'hamam böceği']

# Eş anlamlılar (sorgu kelimesi → ürün adlarında aranacak kelimeler; ASCII katlanmış, widget'ın beklediği biçim)
ESANLAM = {
 'hiyar': ['salatalik'], 'salatalik': ['hiyar'], 'reyhan': ['feslegen'], 'feslegen': ['reyhan'], 'kiraz': ['cherry'], 'cherry': ['kiraz'],
 'kokopit': ['cocopeat'], 'kokopeat': ['cocopeat'], 'hindistan': ['cocopeat'], 'coco': ['cocopeat'], 'turba': ['torf'], 'peat': ['torf'],
 'hidroton': ['kil'], 'leca': ['kil'], 'vermikompost': ['solucan'], 'kompost': ['solucan'], 'biyocar': ['biochar'], 'biyokomur': ['biochar'], 'komur': ['biochar'],
 'humik': ['humix', 'humik'], 'humix': ['humik'], 'gubre': ['gubresi'], 'gubresi': ['gubre'], 'besin': ['gubre', 'besini'],
 'succulent': ['sukulent', 'kaktus'], 'sukulent': ['kaktus'], 'kaktus': ['sukulent'], 'deve': ['monstera'], 'devetabani': ['monstera'], 'monstera': ['deve'],
 'sansevieria': ['pasa'], 'pasa': ['sansevieria'], 'spathiphyllum': ['baris'], 'baris': ['spathiphyllum'], 'starlice': ['cennet'], 'pilea': ['para'],
 'alokazya': ['fil'], 'kamkat': ['kumkuat'], 'kumkuat': ['kamkat'], 'cennet': ['trabzon'], 'blueberry': ['mersini'], 'bluberi': ['mersini'], 'yabanmersini': ['mersini'],
 'narenciye': ['narenciye', 'limon', 'kumkuat'], 'portakal': ['narenciye'], 'mandalina': ['narenciye'], 'limon': ['limon', 'narenciye'],
 'acelya': ['asit', 'ortanca'], 'ortanca': ['ortanca', 'asit'], 'gardenya': ['asit'], 'yatak': ['yatagi', 'yataklari'], 'sebzelik': ['yatagi'], 'yuksek': ['yukseltilmis'],
 'kule': ['kulesi', 'kuleleri'], 'dikey': ['kulesi', 'kule'], 'kasa': ['yatagi'], 'saksi': ['saksisi', 'saksilar'], 'viyol': ['viyolu'], 'fide': ['fidesi', 'fideleri'],
 'tohum': ['tohumu', 'tohumlari'], 'cimen': ['cim'], 'yonca': ['yonca'], 'ata': ['ata'], 'yerel': ['ata'], 'koy': ['koy'], 'patlican': ['patlican'],
 'aromatik': ['aromatik', 'nane', 'feslegen', 'kekik', 'biberiye'], 'yesillik': ['marul', 'roka', 'maydanoz', 'dereotu', 'tere', 'ispanak'], 'cicek': ['cicegi', 'cicek'],
 'balkon': ['balkon', 'teras'], 'teras': ['balkon'], 'orkide': ['orkide'], 'gul': ['gul'], 'zeytin': ['zeytin'], 'avokado': ['avokado'], 'safran': ['safran'],
 # Aralık 2026: arama ölçümünde (scripts/tohumexpress-urunbul-arama.mjs) boş ya da yanlış sonuç veren sorgular
 'yerli': ['ata', 'yerel'], 'kurek': ['kuregi'], 'zehir': ['ilaci', 'yem'], 'zehiri': ['ilaci', 'yem'], 'cocopit': ['cocopeat'], 'kokopet': ['cocopeat'],
 'akulu': ['akulu', 'sarjli'], 'sarjli': ['sarjli', 'akulu'], 'pulverizator': ['pompasi', 'pulverizatoru'], 'pompa': ['pompasi', 'puskurtucu'], 'puskurtucu': ['puskurtucu', 'pompasi'],
 'bocek': ['bocek', 'insektisit', 'hasere'], 'hasere': ['hasere', 'insektisit', 'bocek'], 'tahtakurusu': ['tahtakurusu', 'kurusu'], 'kene': ['kene', 'akar', 'insektisit'], 'hamambocegi': ['hamambocegi', 'hamam'],
 'cicegi': ['cicegi', 'cicek'], 'tohumlari': ['tohumu', 'tohum'], 'fideleri': ['fidesi', 'fide'],
}
ESANLAM['gubre'] = ['gubresi', 'besin', 'besini']
# Çapraz satış: Ürün Bul'da sepete eklenince tamamlayıcı ürünler (kategori → ürün; "#Kategori" o kategorinin en iyisi)
CAPRAZ = [
 {'when': ['Sebze Tohumları', 'Ata Tohumları', 'Çiçek Tohumları'], 'offer': ['hg-premium-fide-topragi', '45-goz-yuvarlak-fide-viyolu', 'hindistan-cevizi-torfu-tablet-cocopeat-12-adet']},
 {'when': ['Aromatik & Yeşillik'], 'offer': ['hg-aromatik-bitkiler-icin-saksi-topragi', 'hg-premium-fide-topragi', 'hasturk-sivi-solucan-gubresi']},
 {'when': ['Meyve Tohumu'], 'offer': ['hg-cilek-topragi', 'hg-premium-fide-topragi', 'hasturk-sivi-solucan-gubresi']},
 {'when': ['Çim & Yonca'], 'offer': ['cim-kapama-topragi-leonarditli-formul', 'hasturk-kati-solucan-gubresi', 'hasturk-humix-sivi-humik-asit']},
 {'when': ['Fideler'], 'offer': ['hg-bol-verimli-sebze-topragi', 'hasturk-kati-solucan-gubresi', 'hasturk-sivi-solucan-gubresi']},
 {'when': ['Topraklar'], 'offer': ['hasturk-sivi-solucan-gubresi', 'tarim-perliti', 'hasturk-humix-sivi-humik-asit']},
 {'when': ['Gübreler'], 'offer': ['hg-bol-verimli-sebze-topragi', 'genel-saksi-topragi-ozel-karisim', 'tarim-perliti']},
 {'when': ['Bahçe Yatakları ve Kuleleri'], 'offer': ['solucan-gubreli-sebze-topragi', 'hasturk-kati-solucan-gubresi', '#Fideler']},
 {'when': ['Saksılar'], 'offer': ['genel-saksi-topragi-ozel-karisim', 'hg-cicek-topragi', 'hasturk-sivi-solucan-gubresi']},
]
# "Sayfalar" sekmesi
SAYFALAR = [{'title': 'Bu ay ne ekilir?', 'url': '/#planla'}, {'title': 'Ekim ve yetiştirme rehberi (Blog)', 'url': '/blog'}, {'title': 'İletişim', 'url': '/iletisim'},
            {'title': 'Hakkımızda', 'url': '/hakkimizda'}, {'title': 'Teslimat ve iade koşulları', 'url': '/teslimat-ve-iade'}, {'title': 'Sepetim', 'url': '/sepet'}, {'title': 'Hesabım', 'url': '/giris'}]
config = {
    'placeholder': 'Tohum, fide, toprak ya da saksı ara',
    'popular': POPULER,
    'trendPopular': True,           # ortak aranan kelimeler (üç site; sunucu günlük ekler, src/tohumexpress/urunbul.js > ortakUygula) önce, sonra bu liste;
                                    # bileşen bu sitede sonuç vermeyen kelimeyi göstermez
    'trendBlock': False,
    # Kategoriler sekmesi kartları (2:1). Kullanıcının hazırladığı bannerlar (Aralık 2026) varsa onlar, yoksa ub-kat-*.webp
    'featured': [{'category': ADLAR[k], 'img': SITE + (UB_BANNER[k] if k in UB_BANNER else '/tohumexpress-foto/ub-kat-' + k + '.webp')} for k in ['sebze', 'fide', 'bitki', 'ata', 'aroma', 'cicek', 'cim', 'toprak', 'yatak', 'saksi', 'gubre', 'ilaclama', 'hasere']]
                + [{'category': ADLAR[k], 'img': by_id['te-' + k]['img']} for k in ['gubre'] if k not in UB_BANNER]
                # Alt kategori kartı (Aralık 2026): Gübreler › Bitki Besinleri bannerı (1950x609, kartta kırpılmadan)
                + [{'category': 'Bitki Besinleri', 'img': SITE + '/g/banner/bitki-besinleri/1200.webp'}],
    'categoryOrder': ['Tohumlar', 'Fideler', 'Bitkiler', 'Topraklar', 'Gübreler', 'Bahçe Yatakları ve Kuleleri', 'Saksılar', 'İlaçlama Pompaları', 'Halk Sağlığı Ürünleri', 'Bahçe El Aletleri'],
    'categoryLast': [],
    'synonyms': ESANLAM,
    # Kupon yok: yalnız ücretsiz kargo bilgisi (eşik freeShipping; kargo çubuğu köprünün bildirdiği sepet tutarıyla)
    'promo': {'shipping': f'{KARGO_ESIK} TL ve üzeri siparişlerde kargo ücretsiz (altında {KARGO_UCRET} TL)', 'freeShipping': KARGO_ESIK},
    'phone': '+90 505 118 29 29',
    'whatsapp': '905051182929',
    'pages': SAYFALAR,
    'calc': {'enabled': False},     # Kaç Litre Toprak? kapalı
    # Toprağını Hazırla (Kendi Toprak Karışımını Oluştur): bileşen/fiyat listesi /urunbul/karisim.json sunucuda ürünün
    # kişiselleştirme setinden üretilir (src/tohumexpress/karisim.js); ürün yoksa/pasifse 404 ve sihirbaz görünmez.
    'karisim': True,
    'karisimSekme': True,
    # win: sihirbaz sepete window.addToCart ile ekler (köprü: seçenekler → kişiselleştirme satırı). Normal eklemeler yine
    # window.UrunAramaSepet ile gider (widget onu önce dener), bu ayar onları değiştirmez.
    'cart': {'enabled': True, 'win': True, 'direct': False, 'warm': False, 'prewarm': False},
    'cartUrl': '/sepet',
    'kargoTamamla': {'max': 500, 'adet': 3},   # ücretsiz kargoya az kaldıysa farkı kapatan tamamlayıcı ürünler
    'crossSell': CAPRAZ,
    # Widget, öneri ürün verisinden (items[].x) gelince başlığa "Bunu alanlar bunları da aldı" yazar. Buradaki x'in çoğu
    # ürün eşleştirmesi (sipariş verisi değil), bu yüzden başlık her zaman "Yanına iyi gider" (ek betik /urunbul/ozel.js
    # uygular; panel › Ürün Bul › Metinler'den değiştirilebilir). Gerçek sipariş sayısı varsa ürünün altında ayrıca yazar.
    'teUB': {'metin': {'Bunu alanlar bunları da aldı': 'Yanına iyi gider'}},
    'siteCross': False,
    'triggers': '',
    'fab': {'enabled': True, 'text': 'Ürün Bul', 'side': 'right', 'bottom': 20},
    'colors': {'primary': '#1d6b34', 'dark': '#0f4220', 'accent': '#f08a00', 'soft': '#eef5e8', 'hover': '#dcebd3',   # sitenin --g, --g-d, --o, --g-s
               'light': '#d6e9cc', 'light2': '#b9dba5', 'dash': '#9cc98a', 'bg': '#f5f7f4', 'line': '#e3e7e1'},
    'footerMenu': False,            # sitenin alt bilgisine dokunma
    'desktopMenu': False,           # sitenin üst menüsüne dokunma
    'categoryPage': False,          # kategori sayfasına filtre paneli ekleme
    'replaceMenu': False,           # telefonda sitenin ☰ menüsünü devralma
    'spaNav': False,
    # Ziyaretçi olayları (arama, tıklama, görüntüleme, sepete ekleme; anonim, çerezsiz) ortak eğilim havuzuna gider: HasTürk Gübre ve
    # Tarım Dünyası ile aynı algoritma (hasturk-arama /e → /trends → sync.mjs). Kabul için hasturk-arama ORIGINS'te tohumexpress.com olmalı.
    'collect': 'https://hasturk-arama.halilc2007.workers.dev/e',
}
# Bitki → toprak eşleştirmesi (Toprağını Hazırla ve Bilge Bey toprak önerisi): HasTürk Gübre'nin listesi aynen (aynı HG toprakları
# bu sitede de satılıyor; widget yalnız bu sitede olan toprakları kullanır)
config['soilMatch'] = json.load(open(K + 'public/products.json', encoding='utf-8'))['config']['soilMatch']
# Bilinçli olarak YOK: akbilge (Bilge Bey; panelden açılır, src/tohumexpress/urunbul.js), tasarla (Kendin Tasarla), guides (Kullanım Rehberi), popup

# ---- Ürün düzeyinde çapraz satış (items[].x) ve eğilim (trend) ----
# Öneri motoru (src/tohumexpress/oneri.js; ürün sayfası ve sepetle aynı kurallar), betik: scripts/tohumexpress-tamamla.mjs --neden.
# Motor ürün türüne göre tamamlayıcıları seçer (tohum → fide toprağı/viyol, fide → dikim toprağı + solucan gübresi, ilaç → pompa ve
# aynı zararlıya karşı diğer biçim, pompa → yedek parça ve pompayla uygulanan ilaç …); HasTürk Gübre'nin gerçek siparişlerinde
# birlikte alınanlar ve ilgi puanı sıralamaya girer. items[].x: en çok 6 öneri, xr: her birinin kısa gerekçesi ("Ekim için"),
# k: ürün türü, fa: ürün ailesi (aynı ürünün başka boyutu) — köprü (kopru.js) sepette olanı, sepettekinin başka boyutunu ve
# sepetteki bir ürünün yerine geçeni (ikinci toprak, ikinci pompa) önermez. Bu sitenin kendi siparişlerinden çıkan birliktelik
# sunucuda en öne eklenir (src/tohumexpress/urunbul.js > uygula).
import subprocess, hashlib
TAM = json.loads(subprocess.run(['node', K + 'scripts/tohumexpress-tamamla.mjs', '--neden'], capture_output=True, text=True, check=True).stdout)
TUR_K, AILE_K = TAM.pop('_tur', {}), TAM.pop('_aile', {})
HT = json.load(open(K + 'public/products.json', encoding='utf-8'))
HT_H = {it['s']: it.get('h') for it in HT['items'] if it.get('h')}
BIZDE = {it['s'] for it in urunler}
PROFIL = json.load(open(K + 'veri/tohumexpress/urun-profil.json', encoding='utf-8')).get('urunler', {}) if os.path.exists(K + 'veri/tohumexpress/urun-profil.json') else {}
# Arama etiketleri (items[].t): ürün açıklamasında ya da alt kategorisinde adı geçen hedef zararlılar (ör. "kene", "hamam böceği");
# bitişik ve ayrı yazılışlarıyla. Yalnız halk sağlığı ve bitki bakım ürünlerinde; diğer ürünlerde etiket yok (arama gürültüsü olmasın).
ZAR_YAZ = {'hamamböceği': ['hamamböceği', 'hamam böceği'], 'tahtakurusu': ['tahtakurusu', 'tahta kurusu'], 'karasinek': ['karasinek', 'sinek'], 'sivrisinek': ['sivrisinek', 'sinek']}
aile_kodu = lambda a: hashlib.md5(a.encode('utf-8')).hexdigest()[:6] if a else ''
for it in urunler:
    s = it['s']
    L = [z for z in TAM.get(s, []) if z[0] in BIZDE and z[0] != s][:6]
    if L: it['x'], it['xr'] = [z[0] for z in L], [z[1] for z in L]
    if TUR_K.get(s): it['k'] = TUR_K[s]
    if AILE_K.get(s): it['fa'] = aile_kodu(AILE_K[s])
    if HT_H.get(s): it['h'] = HT_H[s]   # ilgi/satış puanı (HasTürk Gübre'nin gerçek verisi): aramada stoktaki üründe en çok +2 sıra puanı
    Z = (PROFIL.get(s) or {}).get('zararli') or []
    if Z:
        t = []
        for z in Z:
            for y in ZAR_YAZ.get(z, [z]):
                if y not in t: t.append(y)
        it['t'] = t
# Eğilim: HasTürk Gübre'nin gerçek sipariş/arama verisi (sync.mjs > trend), yalnız bu sitede olan ürünler. "Çok satan"
# rozeti ve sezon önceliği bundan gelir; sık arananlar listesi (q) kullanılmaz (bu sitenin listesi elle).
TR = HT.get('trend') or {}
trend = {k: [x for x in TR.get(k, []) if x in BIZDE] for k in ('best', 'rising', 'season')}
trend = {k: v for k, v in trend.items() if v}

simdi = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
products = {'v': 1, 'updated': simdi, 'config': config, 'cats': cats, 'items': urunler, 'trend': trend}
menu = {'v': 1, 'n': len(urunler), 'config': {k: v for k, v in config.items() if k != 'soilMatch'}, 'cats': cats, 'trend': trend, 'dmp': {}}

# ---- Köprü: Ürün Bul'un sepete ekleme çağrısı → sitenin sepeteKoy / teSepet ----
fiyat = {}
for it in urunler:
    if it.get('v'):
        for v in it['v']: fiyat[v['id']] = v.get('d', v['p'])
    else:
        fiyat[it['s']] = it.get('d', it['p'])
kopru = r"""/*! Tohum Express ↔ Ürün Bul köprüsü (üretici: scripts/tohumexpress-urunbul-veri.py; elle değiştirmeyin)
 * Ürün Bul'un varyant kimliği doğrudan sepet anahtarıdır: seçeneksiz üründe "slug", seçenekli üründe "slug|Seçenek".
 * - window.UrunAramaSepet(vid, adet, ürün): widget'ın site sepeti kancası (Promise). sepeteKoy(anahtar, adet, true).
 * - window.addToCart({ variantId, quantity }): aynı işi yapar, ikas biçiminde { success, response: { data } } döner.
 *   (Widget bunu yalnız ikas'ın React sepet deposunu bulursa kullanır; Tohum Express'te asıl yol UrunAramaSepet.)
 * - Sepet değişince Ürün Bul'un sayacı ve ücretsiz kargo çubuğu güncellenir (teSepet okunur).
 */
(function () {
  'use strict';
  var FIYAT = __FIYAT__;
  var KEY = 'teSepet';
  // Site sepeti kalıcıdır (localStorage teSepet; yayın betiği sayfalarda sessionStorage'ı localStorage'a çevirir)
  function depo() { try { return window.localStorage; } catch (e) { return window.sessionStorage; } }
  function oku() { try { var l = JSON.parse(depo().getItem(KEY) || sessionStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function yaz(l) { try { depo().setItem(KEY, JSON.stringify(l)); } catch (e) {} }
  function koy(k, n) {
    if (typeof window.sepeteKoy === 'function') { window.sepeteKoy(k, n, true); return; }
    var l = oku(), i = -1;
    for (var j = 0; j < l.length; j++) if (l[j][0] === k) { i = j; break; }
    if (i < 0) l.push([k, n]); else l[i][1] += n;
    yaz(l);
  }
  // Sepet özeti ikas sepet nesnesi biçiminde (widget kargo çubuğu ve sayaç için bunu tanır)
  // Kişiselleştirilmiş satır ("slug~iz"): taban fiyat + seçimlerin eki (sessionStorage teKis; ürün sayfasıyla aynı kayıt)
  function kisOku() { try { return JSON.parse(sessionStorage.getItem('teKis') || '{}') || {}; } catch (e) { return {}; } }
  function fiyatOf(k) {
    if (FIYAT[k] != null) return FIYAT[k];
    if (String(k).indexOf('~') < 0) return null;
    var t = kisOku()[k]; return t && FIYAT[t.b] != null ? Math.round((FIYAT[t.b] + (+t.e || 0)) * 100) / 100 : null;
  }
  function ozet() {
    var l = oku(), top = 0, sat = [];
    l.forEach(function (x) { var f = fiyatOf(x[0]); if (f == null) return; var n = +x[1] || 0, v = String(x[0]).split('~')[0]; top += f * n; sat.push({ id: x[0], variant: { id: v }, variantId: v, quantity: n, price: f, finalPrice: f }); });
    return { id: 'teSepet', orderLineItems: sat, items: sat, totalPrice: Math.round(top * 100) / 100, totalFinalPrice: Math.round(top * 100) / 100 };
  }
  // Widget sayfanın fetch'ini dinler ("sepet" geçen JSON yanıtı = sepet). Ağ isteği yapılmaz: data: adresi okunur.
  var bekle = 0;
  // Kargo çubuğundaki sabit turkuaz geçiş rengi ayarla değişmiyor: gölge DOM'a küçük bir stil eklenir
  function renk() {
    try {
      var h = document.getElementById('urun-arama-root'), r = h && h.shadowRoot;
      if (!r || r.getElementById('te-renk')) return;
      var st = document.createElement('style'); st.id = 'te-renk';
      st.textContent = '.sbr i{background:linear-gradient(90deg,var(--pr),#6fae3c)!important;background-size:200% 100%!important}';
      r.appendChild(st);
    } catch (e) {}
  }
  function bildir() {
    if (!window.UrunArama) { if (bekle++ < 75) setTimeout(bildir, 200); return; }
    renk();
    try { fetch('data:application/json;sepet=1,' + encodeURIComponent(JSON.stringify({ data: { sepet: ozet() } }))).catch(function () {}); } catch (e) {}
  }
  function ekle(vid, adet) {
    var k = String(vid || ''), n = Math.max(1, Math.min(99, parseInt(adet, 10) || 1));
    if (!k || fiyatOf(k) == null) return Promise.reject('bilinmeyen-urun');
    try { koy(k, n); } catch (e) { return Promise.reject(String(e && e.message || e)); }
    bildir();
    return Promise.resolve({ anahtar: k, adet: n });
  }
  // Widget, sepete bu kancayla eklenince yalnız kısa bir "Sepete eklendi" bildirimi gösterir (kendi öneri kartı
  // yalnız ikas sepet deposuyla çalışır). Bu yüzden öneri kartını köprü gösterir: widget'ın kendi kartıyla aynı yer ve
  // görünüm (.xsell), aynı veri (products.json > items[].x: öneri motoru src/tohumexpress/oneri.js, ürün sayfası ve sepetle
  // aynı kurallar; bu sitenin siparişlerinde birlikte alınanlar sunucuda öne eklenir), en fazla 2 ürün: stokta, sepette
  // olmayan, sepetteki bir ürünün başka boyutu (fa) ya da yerine geçeni (k: ikinci toprak, ikinci pompa) olmayan, iki farklı
  // türden; sezonu gelen bir sıra öne; ücretsiz kargoya az kaldıysa farkı kapatan uygun öneri başa ("Bununla kargo ücretsiz").
  // Her önerinin altında kısa gerekçesi (xr: "Ekim için"). Oturumda en fazla 3 kez; öneriden eklenen ürün yeni öneri açmaz.
  var UB = null, XS_SON = [];
  function ubVeri() {
    if (!UB) {
      var sc = document.querySelector('script[src*="pm-search"]'), u = (sc && sc.getAttribute('data-json')) || '/urunbul/products.json';
      UB = fetch(u, { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (d) {
        var S = {}; (d.items || []).forEach(function (x) { S[x.s] = x; }); var t = d.trend || {};
        return { S: S, sez: (t.season && t.season.length ? t.season : t.rising) || [], esik: +((d.config || {}).promo || {}).freeShipping || 0 };
      }).catch(function () { UB = null; return null; });
    }
    return UB;
  }
  function es(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function tl(n) { return (Math.round(n * 100) / 100).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' TL'; }
  // Önerinin satın alınabilir en düşük fiyatı (stoktaki seçenekler)
  function fiyN(x) { if (x.v && x.v.length) { var m = null; x.v.forEach(function (v) { var f = v.d != null ? v.d : v.p; if (v.st && (m == null || f < m)) m = f; }); return m; } return x.d != null ? x.d : x.p; }
  function xsSay(art) { var n = 0; try { n = +sessionStorage.getItem('te-xs') || 0; if (art) sessionStorage.setItem('te-xs', n + 1); } catch (e) {} return n; }
  function oner(slug) {
    if (!slug || XS_SON.indexOf(slug) !== -1 || xsSay() >= 3) {
      // Öneriden eklendi (ya da sınır doldu): eski kart kapanır, widget'ın "Sepete eklendi" bildirimi görünür
      try { var e0 = document.getElementById('urun-arama-root').shadowRoot.querySelector('.xsell'); if (e0) e0.classList.remove('on'); } catch (e) {}
      XS_SON = []; return;
    }
    ubVeri().then(function (V) {
      var p = V && V.S[slug]; if (!p || !p.x || !p.x.length) return;
      var ic = {}, fa = {}, kk = {}, YER = /^(toprak-|pompa-(el|manuel|akulu)$|yatak$|kule$|gubre-duzenleyici$)/;
      oku().forEach(function (x) { var s0 = String(x[0]).split('~')[0].split('|')[0], q = V.S[s0]; ic[s0] = 1; if (q && q.fa) fa[q.fa] = 1; if (q && q.k) kk[q.k.replace(/^pompa-(el|manuel|akulu)$/, 'pompa')] = 1; });
      var C = p.x.map(function (s, i) { return { x: V.S[s], n: (p.xr || [])[i] || '', k: i - (V.sez.indexOf(s) !== -1 ? 1.5 : 0) }; })
        .filter(function (c) { return c.x && c.x.st && c.x.s !== slug && !ic[c.x.s] && !(c.x.fa && fa[c.x.fa]) && !(c.x.k && YER.test(c.x.k) && kk[c.x.k.replace(/^pompa-(el|manuel|akulu)$/, 'pompa')]); })
        .sort(function (a, b) { return a.k - b.k; });
      // İkinci öneri ilkinden farklı türden (iki toprak ya da iki ilaç yan yana gelmesin)
      var j = C.length > 2 && C[0].x.k && C[1].x.k === C[0].x.k ? C.findIndex(function (c, i) { return i > 1 && c.x.k !== C[0].x.k; }) : -1;
      if (j > 1) C.splice(1, 0, C.splice(j, 1)[0]);
      // Ücretsiz kargoya az kaldıysa (en çok 500 TL) farkı kapatan, en ucuz uygun öneri başa
      var top = ozet().totalPrice, gap = V.esik && top < V.esik ? V.esik - top : 0;
      if (gap > 0 && gap <= 500) { var kap = C.slice(0, 6).filter(function (c) { var f = fiyN(c.x); return f != null && f >= gap && f <= gap + 300; }).sort(function (a, b) { return fiyN(a.x) - fiyN(b.x); })[0];
        if (kap) { C.splice(C.indexOf(kap), 1); C.unshift(kap); kap.n = 'Bununla kargo ücretsiz'; } }
      var L = C.slice(0, 2).map(function (c) { c.x.xrNot = c.n; return c.x; });
      if (!L.length) return;
      var h = document.getElementById('urun-arama-root'), R = h && h.shadowRoot, el = R && R.querySelector('.xsell');
      if (!el) return;
      xsSay(true); XS_SON = L.map(function (x) { return x.s; });
      var pt = R.querySelector('.ptoast'), ok = pt ? pt.innerHTML : '';
      if (pt) pt.classList.remove('on');
      var fiy = function (x) { if (x.v && x.v.length) { var m = null; x.v.forEach(function (v) { var f = v.d != null ? v.d : v.p; if (v.st && (m == null || f < m)) m = f; }); return m == null ? '' : (x.v.length > 1 ? tl(m) + '\'den' : tl(m)); } var f = x.d != null ? x.d : x.p; return f != null ? tl(f) : ''; };
      el.innerHTML = '<div class="xs-ok">' + (ok || '<span>Sepete eklendi</span>').replace(/<a [^>]*>[^<]*<\/a>/, '') + '<a href="/sepet">Sepete git</a>'
        + '<button type="button" data-act="xsx" aria-label="Kapat"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
        + '<div class="xs-h">Yanına iyi gider</div><div class="xs-l">' + L.map(function (x) {
          return '<div class="xs-i"><div class="im">' + (x.img ? '<img loading="lazy" decoding="async" alt="" src="' + es(x.img) + '">' : '') + '</div><div class="tx"><a data-kind="product" data-name="' + es(x.n) + '" href="/' + es(x.s) + '">' + es(x.n) + '</a>'
            + (fiy(x) ? '<b>' + es(fiy(x)) + '</b>' : '') + (x.xrNot ? '<small class="xsn">' + es(x.xrNot) + '</small>' : '') + '</div><button class="add" type="button" data-act="add" data-xs="1" data-v="' + es(x.id) + '" aria-label="Sepete ekle">'
            + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg><span>Ekle</span></button></div>';
        }).join('') + '</div>';
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
      clearTimeout(oner.t); oner.t = setTimeout(function () { el.classList.remove('on'); }, 12000);
      el.onpointerenter = function () { clearTimeout(oner.t); };
      el.onpointerleave = function () { clearTimeout(oner.t); oner.t = setTimeout(function () { el.classList.remove('on'); }, 6000); };
    });
  }
  window.UrunAramaSepet = function (vid, adet, urun) {
    return ekle(vid, adet).then(function (r) { var s = (urun && urun.slug) || String(vid).split('|')[0]; setTimeout(function () { try { oner(s); } catch (e) {} }, 60); return r; });
  };
  // Toprağını Hazırla sihirbazı (ikas biçimi): { variantId, quantity, options: [{ productOptionId, values: ['true'] | ['10 Litre'] | ['not'] }] }
  // → ürün sayfasındaki kişiselleştirmeyle aynı kayıt (teKis[anahtar] = { b, e, o, secim }) ve "slug~iz" sepet satırı.
  // Fiyat ödemede sunucuda yeniden hesaplanır; buradaki yalnız sepette gösterilen tutardır.
  var KAR = null;
  function karAl() { if (!KAR) KAR = fetch('/urunbul/karisim.json', { credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); return KAR; }
  function karEkle(o) {
    return karAl().then(function (d) {
      if (!d || !d.bilesen || o.variantId !== d.varyant || FIYAT[d.varyant] == null) throw 'bilinmeyen-urun';
      var V = {}, sec = {}, ek = 0, sat = [];
      (o.options || []).forEach(function (x) { var v = x && x.values && x.values[0]; if (v != null && v !== '') V[String(x.productOptionId)] = String(v); });
      d.bilesen.forEach(function (b) {
        if (V[b.cb] !== 'true') return;
        var r = null; b.d.forEach(function (y) { if (y[1] === V[b.ch]) r = y; });
        if (!r) throw 'gecersiz-secim';
        sec[b.cb] = true; sec[b.ch] = r[1]; ek += r[2]; sat.push(b.ad + ' ' + r[1]);
      });
      if (!sat.length) throw 'bos-karisim';
      if (d.not && V[d.not.id]) sec[d.not.id] = V[d.not.id].slice(0, d.not.max || 250);
      var j = JSON.stringify(sec), z = 0; for (var i = 0; i < j.length; i++) z = (z * 31 + j.charCodeAt(i)) | 0;
      var key = d.varyant + '~' + (z >>> 0).toString(36);
      try { var M = kisOku(); M[key] = { b: d.varyant, e: Math.round(ek * 100) / 100, o: sat.join(', ').slice(0, 300), secim: sec }; sessionStorage.setItem('teKis', JSON.stringify(M)); } catch (e) { throw 'depolama'; }
      if (window.teKisTanimla) window.teKisTanimla();
      return ekle(key, o.quantity);
    });
  }
  window.addToCart = function (o) {
    o = o || {};
    if (o.options && o.options.length) return karEkle(o).then(function () { return { success: true, response: { data: ozet() } }; },
      function (e) { return { success: false, response: { errorCodes: [String(e)] } }; });
    var vid = o.variantId, l0 = oku(), had = 0;
    l0.forEach(function (x) { if (x[0] === vid) had = +x[1] || 0; });
    // ikas'ta quantity satırın toplam adedidir (itemId verilmişse); yoksa eklenecek adet
    var n = o.itemId ? Math.max(1, (+o.quantity || 1) - had) : (+o.quantity || 1);
    return ekle(vid, n).then(function () { return { success: true, response: { data: ozet() } }; },
      function (e) { return { success: false, response: { errorCodes: [String(e)] } }; });
  };
  // Sitenin kendisi teSepet'i değiştirince (çekmece, sepet sayfası, ürün sayfası) Ürün Bul da güncellensin
  try {
    var sp = Storage.prototype.setItem;
    if (!sp.__teKopru) {
      Storage.prototype.setItem = function (k, v) { var r = sp.apply(this, arguments); try { if (k === KEY && (this === window.localStorage || this === window.sessionStorage)) setTimeout(bildir, 0); } catch (e) {} return r; };
      Storage.prototype.setItem.__teKopru = true;
    }
  } catch (e) {}
  // Toprağını Hazırla: sihirbazda yazılan bitki adı tarif isteğine eklenir (/urunbul/tarif?…&b=ad). Sunucu bitkiyi karışım
  // tablosunda bulursa oranları tablodan verir (src/tohumexpress/karisim.js); bulamazsa istek eskisi gibi Bilge Bey'e gider.
  // Ad yalnız sihirbazın bitki formu gönderilince (ya da bitki önerisine basılınca) alınır, 35 sn geçerlidir, tek istekte kullanılır.
  var BITKI = null;
  function bitkiTut(ad) { ad = String(ad || '').trim(); BITKI = ad.length >= 2 ? { ad: ad.slice(0, 80), t: Date.now() } : null; }
  function sihirbazaBagla() {
    var h = document.getElementById('urun-arama-root'), r = h && h.shadowRoot;
    if (!r || r.__teBitki) return !!r;
    r.__teBitki = true;
    r.addEventListener('submit', function (e) {
      try { var fm = e.target; if (fm && fm.classList && (fm.classList.contains('mx-f1') || fm.classList.contains('mx-f'))) bitkiTut((fm.querySelector('input[data-k="mxb"]') || fm.querySelector('input') || {}).value); } catch (x) {}
    }, true);
    r.addEventListener('click', function (e) {
      try { var b = e.target && e.target.closest ? e.target.closest('[data-act="mxb"]') : null; if (b) bitkiTut(b.getAttribute('data-v')); } catch (x) {}
    }, true);
    return true;
  }
  try {
    var of = window.fetch;
    if (of && !of.__teTarif) {
      window.fetch = function (u) {
        var a = [].slice.call(arguments);
        try {
          if (BITKI && typeof u === 'string' && /\/urunbul\/tarif\?/.test(u)) {
            if (Date.now() - BITKI.t < 35000 && !/[?&]b=/.test(u)) a[0] = u + '&b=' + encodeURIComponent(BITKI.ad);
            BITKI = null;
          }
          // Bilge Bey sohbeti toprak kartı / karışım tarifi gösterdiyse bitki adı tutulur: kartın tarif isteği aynı bitkinin
          // tablodaki oranlarını alır (sohbetteki tarif ile "Bu tarifle hazırlat" aynı olur)
          if (typeof u === 'string' && /\/urunbul\/ak(\?|$)/.test(u)) {
            return of.apply(window, a).then(function (r) {
              try { r.clone().json().then(function (d) { if (d && d.tarif && d.tarif.bitki) bitkiTut(d.tarif.bitki); else if (d && d.dinamik === 'toprak' && d.bitki) bitkiTut(String(d.bitki).split(',')[0]); }, function () {}); } catch (x) {}
              return r;
            });
          }
        } catch (e) {}
        return of.apply(window, a);
      };
      window.fetch.__teTarif = true;
    }
    if (!sihirbazaBagla() && window.MutationObserver) {
      var mo = new MutationObserver(function () { if (sihirbazaBagla()) mo.disconnect(); });
      var izle = function () { if (document.body) mo.observe(document.body, { childList: true }); };
      if (document.body) izle(); else document.addEventListener('DOMContentLoaded', function () { if (!sihirbazaBagla()) izle(); });
    }
  } catch (e) {}
  // Çok gruplu seçenekler (ör. Renk / Boy): widget'ın "Seçenek seç" penceresi ürün sayfasındaki gibi gruplu gösterilir
  // (renk görselli kutucuk, boy düğmesinde ölçü). Widget'ın kendi düğmeleri gizlenir; seçim onlara tıklanarak yapılır,
  // sepete ekleme widget'ta kalır. VG: üretici betikteki VGRUP.
  var VG = __VGRUP__;
  var GCSS = '.tg{margin:0 0 12px}.tg-h{font-size:13.5px;color:#5b665c;margin:0 0 7px}.tg-h b{color:#1d2a20}.tg-l{display:flex;flex-wrap:wrap;gap:8px}'
    + '.tg-l button{font:inherit;cursor:pointer;border:1.5px solid #e3e7de;background:#fff;border-radius:12px;padding:8px 12px;min-width:64px;display:flex;flex-direction:column;align-items:center;gap:2px;color:#1d2a20;font-weight:700;font-size:14px;line-height:1.2}'
    + '.tg-l button small{font-weight:500;font-size:11.5px;color:#6b766d}.tg-l button.on{border-color:var(--pr,#1f6b3a);box-shadow:inset 0 0 0 1px var(--pr,#1f6b3a);background:#f1f7f0}'
    + '.tg-l button.yok{opacity:.45}.tg-l button.sw{padding:6px;width:86px}.tg-l button.sw img{width:72px;height:72px;object-fit:contain;border-radius:8px;background:#f6f7f3}.tg-l button.sw span{font-size:12.5px;font-weight:600}'
    + '.tg-p{font-size:15px;font-weight:800;margin:2px 0 8px}'
    + '@media(max-width:600px){.tg-l:not(:has(.sw)){display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}.tg-l:not(:has(.sw)) button{min-width:0;padding:8px 4px}.tg-l:has(.sw){display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr))}.tg-l button.sw{width:auto}.tg-l button.sw img{width:58px;height:58px}}';
  function gTrim(x) { return String(x).trim(); }
  function gEsc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function gNo(d) { return String(d).replace(/(\d)\s*No$/i, '$1 NO'); }
  function grupla(R) {
    var sh = R.querySelector('.sh-in'); if (!sh || sh.__teG) return;
    var vo = sh.querySelector('.vopts'), B = vo ? [].slice.call(vo.querySelectorAll('.vo')) : []; if (!B.length) return;
    var id0 = B[0].getAttribute('data-v') || '', slug = id0.split('|')[0], g = VG[slug]; if (!g) return;
    var V = B.map(function (b) { var id = b.getAttribute('data-v') || '', sm = b.querySelector('small'); return { b: b, p: id.slice(slug.length + 1).split(' / ').map(gTrim), st: !b.disabled, f: sm ? sm.textContent : '' }; });
    if (!V.every(function (x) { return x.p.length === g.t.length; })) return;
    sh.__teG = true;
    if (!R.getElementById('te-grup')) { var st = document.createElement('style'); st.id = 'te-grup'; st.textContent = GCSS; R.appendChild(st); }
    var D = g.t.map(function (t, gi) { var d = []; V.forEach(function (x) { if (d.indexOf(x.p[gi]) < 0) d.push(x.p[gi]); }); return d; });
    var cur = V.filter(function (x) { return x.b.classList.contains('on'); })[0] || V.filter(function (x) { return x.st; })[0] || V[0];
    var sel = cur.p.slice(), kutu = document.createElement('div'); kutu.className = 'te-g';
    var lbl = sh.querySelector('.sh-l'); if (lbl) lbl.style.display = 'none'; vo.style.display = 'none'; vo.parentNode.insertBefore(kutu, vo);
    function bul(p) { return V.filter(function (x) { return x.p.join('|') === p.join('|'); })[0]; }
    function ciz() {
      var v = bul(sel);
      kutu.innerHTML = (v && v.f ? '<div class="tg-p">' + gEsc(v.f) + '</div>' : '') + g.t.map(function (t, gi) {
        var renk = g.r && /renk/i.test(t), boy = /boy/i.test(t);
        return '<div class="tg"><div class="tg-h">' + gEsc(t) + ': <b>' + gEsc(gNo(sel[gi])) + '</b></div><div class="tg-l">' + D[gi].map(function (d) {
          var q = sel.slice(); q[gi] = d; var w = bul(q), yok = !(w && w.st), cls = (sel[gi] === d ? 'on' : '') + (yok ? ' yok' : '') + (renk ? ' sw' : '');
          if (renk) return '<button type="button" class="' + cls + '" data-g="' + gi + '" data-d="' + gEsc(d) + '" aria-label="' + gEsc(t + ': ' + d) + '"><img src="' + gEsc(g.r[d] || '') + '" alt="" loading="lazy"><span>' + gEsc(d) + '</span></button>';
          var n = (/(\d+)\s*No$/i.exec(d) || [])[1], ol = boy && g.o && n != null ? g.o[n] : '';
          return '<button type="button" class="' + cls + '" data-g="' + gi + '" data-d="' + gEsc(d) + '">' + gEsc(gNo(d)) + (ol ? '<small>' + gEsc(ol) + '</small>' : '') + '</button>';
        }).join('') + '</div></div>';
      }).join('');
    }
    kutu.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button[data-g]'); if (!b) return;
      var gi = +b.getAttribute('data-g'), d = b.getAttribute('data-d'), q = sel.slice(); q[gi] = d;
      var w = bul(q); if (!w || !w.st) w = V.filter(function (x) { return x.p[gi] === d && x.st; })[0] || w || V.filter(function (x) { return x.p[gi] === d; })[0];
      if (!w) return; sel = w.p.slice(); if (w.st) w.b.click(); ciz();
    });
    ciz();
  }
  function grupBagla() {
    var h = document.getElementById('urun-arama-root'), r = h && h.shadowRoot;
    if (!r || r.__teGrup) return !!r; r.__teGrup = true;
    try { new MutationObserver(function () { try { grupla(r); } catch (e) {} }).observe(r, { childList: true, subtree: true }); } catch (e) {}
    return true;
  }
  try {
    if (!grupBagla() && window.MutationObserver) {
      var mo2 = new MutationObserver(function () { if (grupBagla()) mo2.disconnect(); });
      if (document.body) mo2.observe(document.body, { childList: true }); else document.addEventListener('DOMContentLoaded', function () { if (!grupBagla()) mo2.observe(document.body, { childList: true }); });
    }
  } catch (e) {}
  bildir();
})();
"""
kopru = kopru.replace('__FIYAT__', json.dumps(fiyat, ensure_ascii=False, separators=(',', ':')))

# ---- Çok gruplu seçenekler (ör. "Renk / Boy"): Ürün Bul seçim penceresi ve hızlı sepet ürün sayfasındaki gibi gruplu gösterir ----
# t: grup adları, r: renk değeri → küçük görsel (yalnız renk grubu ve birden çok görsel varsa), o: boy numarası → ölçü
# Ölçüler ürün açıklamasındaki "Boy" tablosundan (taslak/tohumexpress-urun.html VARYANT_UI ile aynı kural)
import html as _html
_ACK = {p['S']: p.get('aciklama') or '' for p in (json.load(open(_SER, encoding='utf-8')) if os.path.exists(_SER) else [])}
_OLCU = re.compile(r'çap|ölçü|uzunluk|genişlik|yükseklik|en ×|boyut', re.I)
def _metin(x): return _html.unescape(re.sub(r'<[^>]+>', '', x)).strip()
def _cm(v):
    if not re.search(r'\bmm\b', v): return v
    def f(m):
        n = float(m.group(1).replace(',', '.')) / 10
        return (f'{n:.1f}'.rstrip('0').rstrip('.')).replace('.', ',')
    return re.sub(r'\bmm\b', 'cm', re.sub(r'(\d+(?:[.,]\d+)?)', f, v), count=1)
def _etk(h):
    for a_, b_ in ((r'\s*\(\s*G\s*×\s*D\s*×\s*Y\s*\)', ': genişlik × derinlik × yükseklik'), (r'\s*\(\s*Ø\s*×\s*Y\s*\)', ': çap × yükseklik'), (r'\s*\(\s*G\s*×\s*Y\s*\)', ': genişlik × yükseklik'), (r'\s*\(\s*G\s*×\s*D\s*\)', ': genişlik × derinlik'), (r'\s*\(\s*En\s*×\s*Derinlik\s*×\s*Y\s*\)', ': en × derinlik × yükseklik')):
        h = re.sub(a_, b_, h, count=1, flags=re.I)
    return h
def boy_olcu(ack):
    BR = {}
    for t in re.findall(r'<table[\s\S]*?</table>', ack or '', re.I):
        h = [_metin(x) for x in re.findall(r'<th[^>]*>([\s\S]*?)</th>', t, re.I)]
        if not h or not re.match(r'boy', h[0], re.I): continue
        for tr in re.findall(r'<tr[^>]*>([\s\S]*?)</tr>', t, re.I):
            td = [_metin(x) for x in re.findall(r'<td[^>]*>([\s\S]*?)</td>', tr, re.I)]
            m = re.match(r'^(\d+)\s*(?:[–-]\s*(\d+))?\s*NO\b', td[0] if td else '', re.I)
            if not m: continue
            for n in range(int(m.group(1)), int(m.group(2) or m.group(1)) + 1):
                r = BR.setdefault(n, [])
                for k, ad in enumerate(h):
                    if not k or k >= len(td) or not td[k] or re.search(r'ürün kodu|koli', ad, re.I) or any(x[0] == ad for x in r): continue
                    r.append([ad, td[k]])
    o = {}
    for n, r in BR.items():
        x = next((y for y in r if _OLCU.search(_etk(y[0]))), None)
        if x: o[str(n)] = _cm(x[1])
    return o
VGRUP = {}
for _s, _vr in VARY.items():
    if not _vr or not _vr.get('v'): continue
    GA = [x.strip() for x in str(_vr.get('t') or '').split(' / ')]
    PR = [[y.strip() for y in str(x[0]).split(' / ')] for x in _vr['v']]
    if len(GA) < 2 or not all(len(p) == len(GA) for p in PR): continue
    g = {'t': GA}
    ri = next((i for i, x in enumerate(GA) if re.search('renk', x, re.I)), -1)
    if ri >= 0 and len({x[4] for x in _vr['v'] if len(x) > 4 and x[4]}) > 1:
        rr = {}
        for p, x in zip(PR, _vr['v']):
            if p[ri] not in rr and len(x) > 4 and x[4]: rr[p[ri]] = re.sub(r'/image_(540|1080)\.', '/image_360.', img(x[4]))
        g['r'] = rr
    if any(re.search('boy', x, re.I) for x in GA):
        o = boy_olcu(_ACK.get(_s, ''))
        if o: g['o'] = o
    VGRUP[_s] = g
kopru = kopru.replace('__VGRUP__', json.dumps(VGRUP, ensure_ascii=False, separators=(',', ':')))

os.makedirs(CIKTI, exist_ok=True)
yaz = lambda ad, veri: open(CIKTI + ad, 'w', encoding='utf-8').write(veri)
yaz('products.json', json.dumps(products, ensure_ascii=False, separators=(',', ':')))
yaz('menu.json', json.dumps(menu, ensure_ascii=False, separators=(',', ':')))
yaz('yorumlar.json', json.dumps({'sayfalar': [], 'yorumlar': []}))   # widget her sayfada bu dosyayı ister (404 olmasın)
yaz('kopru.js', kopru)
yaz('varyant.json', json.dumps(VGRUP, ensure_ascii=False, separators=(',', ':')))   # hızlı sepet penceresi (sitedeki hizliSec) de kullanır

stoksuz = sum(1 for it in urunler if not it['st'])
print(f'{len(urunler)} ürün ({stoksuz} stokta yok), {len(cats)} kategori, {sum(1 for it in urunler if it.get("v"))} seçenekli → {CIKTI}')
for c in cats:
    if not c.get('p'): print(' ', c['n'], c['k'], '|', ', '.join(f"{x['n']} {x['k']}" for x in cats if x.get('p') == c['id']))
