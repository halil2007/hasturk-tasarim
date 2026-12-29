#!/usr/bin/env python3
# HG pomzalar (sahibinin isteği, 29 Aralık 2026): üç AYRI ürün (birleştirilmez). Aynı gün sahibi her birine hacim seçeneği istedi:
# 5 Lt 150,42 / 10 Lt 284,13 / 35 Lt 895 TL, her biri stok 1000 (metin.json "varyant"; scripts/hg-pomza-varyant-metin.py).
# Seçenekler HG topraklarıyla aynı biçimde: secenekTip "Farklı Paket Seçeneği", secenekler [{deger, fiyat, eski, stok, var, img, id, sku, barkod}],
# üst düzey fiyat = en küçük seçenek; üst düzey sku/stok/id yok (35 Lt seçeneği eski kaydın id'sini taşır). Seçenek görselleri yeni yollarda (-5-lt, -10-lt).
#   hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt            HG-PMZ-35L    (TE ve TK'da vardı: metin/meta güncellenir)
#   hg-premium-elenmis-kirmizi-pomza-lav-tasi-35-lt         HG-KPZ-35L    (vardı: ad 4-8 mm ile, yeni görsel, stok 0 → 1000)
#   hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm-35-lt HG-KPZ816-35L (yeni ürün)
# Metinler: veri/tohumexpress/yeni-topraklar/<slug>/metin.json (te / tk). Meta başlık = satış adı (4 sitede aynı); meta açıklamada HG
# ve boy listesi yok. Kayıt te.json / tk.json olarak pakete yazılır (diğer alanlar KV'deki kayıttan korunur).
# KV adımları (hg-ozel-toprak-kv.py ile aynı): kilit → katalog yedeği (katalog-yedek-hg-pomza-oncesi) → yalnız bu üç kayıt değişir,
# diğer kayıtların aynı kaldığı denetlenir → urunbul-canli silinir → geri okuma. KV 429 ya da 10048 dönerse durur.
# Yerel veri: te → yeni-urunler-site.json, toprak-duzenleyici-alt.json (Dekoratif Taşlar), urun-profil.json; tk → toprakkarisimlari/metin/urun.json.
#   python3 scripts/hg-pomza-kv.py <te|tk> [--kv]
import json, os, sys, tempfile, time, uuid, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
NS = {'te': 'bbb7fc66714d485d868ba1fcfde25a30', 'tk': '988168cafa494e919f76280adfa6965f'}
site = sys.argv[1] if len(sys.argv) > 1 else ''
assert site in NS, 'kullanım: <te|tk> [--kv]'
W, R, R2 = 'hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-35-lt', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm-35-lt'
GK = '953a2786-2703-4f73-8ce6-cd126f76e942/'
GORSEL = {W: GK + W, R: GK + R + '-v2', R2: GK + R2}  # kırmızı 4-8: yeni görsel yeni yolda (eski yol önbellekte kalıcı)
YEDEK = os.environ.get('KATALOG_YEDEK') or 'katalog-yedek-hg-pomza-oncesi'
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock' if site == 'te' else 'katalog-tk.lock')
API = 'https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/namespaces/%s' % (HESAP, NS[site])
def istek(yontem, yol, veri=None):
    q = urllib.request.Request(API + yol, data=veri, method=yontem, headers={'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(q, timeout=120) as r: return r.read()
    except urllib.error.HTTPError as h:
        govde = h.read().decode('utf-8', 'replace')
        if h.code == 429 or '10048' in govde: sys.exit('KV sınırı (429/10048): durduruldu')
        h.govde = govde; raise
def al(k):
    try: return json.loads(istek('GET', '/values/' + urllib.parse.quote(k, safe='')))
    except urllib.error.HTTPError as h:
        if h.code == 404: return None
        raise
def paket(s): return os.path.join(KOK, 'veri/tohumexpress/yeni-topraklar', s)

K = json.loads(istek('GET', '/values/katalog'))
simdi = datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')
YENI = {}
for s in (W, R, R2):
    M = json.load(open(os.path.join(paket(s), 'metin.json'), encoding='utf-8')); T = M[site]
    assert T['metab'] == M['ad'] and 'HG' not in T['meta'] and 110 <= len(T['meta']) <= 160, s
    assert os.path.exists(os.path.join(KOK, 'veri/tohumexpress/gorsel', GORSEL[s] + '.webp')), GORSEL[s]
    E = K.get(s) or {'yeni': True, 'urun_id': str(uuid.uuid5(uuid.NAMESPACE_URL, 'hg-pomza:urun:' + s)), 'id': str(uuid.uuid5(uuid.NAMESPACE_URL, 'hg-pomza:id:' + s)), 'barkod': '', 'eski': None}
    C = {**E, 'aktif': True, 'ad': M['ad'], 'marka': 'HG', 'kategori': 'toprak', 'alt': ['Toprak Düzenleyiciler ve Katkı Maddeleri'], 'fiyat': 895, 'stok': 1000, 'kdv': 20,
         'sku': M['sku'], 'img': GORSEL[s] + '/image_540.webp', 'galeri': [GORSEL[s] + '/image_1080.webp'], 'aciklama': T['aciklama'], 'metab': T['metab'], 'meta': T['meta']}
    C.pop('secenekler', None); C.pop('secenekTip', None)
    if M.get('varyant'):
        eskiS = {x.get('deger'): x for x in (E.get('secenekler') or [])}
        def gv(d): return GORSEL[s] if d == '35 Lt' else GK + s + '-' + d.split()[0] + '-lt'
        for d, f, k in M['varyant']: assert os.path.exists(os.path.join(KOK, 'veri/tohumexpress/gorsel', gv(d) + '.webp')), gv(d)
        vid = lambda d: (eskiS.get(d) or {}).get('id') or (E.get('id') if d == '35 Lt' and E.get('id') else str(uuid.uuid5(uuid.NAMESPACE_URL, 'hg-pomza:secenek:' + s + ':' + d)))
        C['secenekTip'] = 'Farklı Paket Seçeneği'
        C['secenekler'] = [{'deger': d, 'fiyat': f, 'eski': None, 'stok': 1000, 'var': True, 'img': gv(d) + '/image_540.webp', 'id': vid(d), 'sku': k, 'barkod': ''} for d, f, k in M['varyant']]
        C['fiyat'] = min(x['fiyat'] for x in C['secenekler'])
        C['galeri'] = [gv(d) + '/image_1080.webp' for d in ('35 Lt', '5 Lt', '10 Lt')]
        for k in ('sku', 'stok', 'id'): C.pop(k, None)
    C.pop('guncelleme', None)
    json.dump(C, open(os.path.join(paket(s), site + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    YENI[s] = C
    print(site, s, '|', 'var' if s in K else 'YENİ', '|', C['ad'], '|', ' / '.join('%s %s %s TL stok %s' % (x['deger'], x['sku'], x['fiyat'], x['stok']) for x in C.get('secenekler') or [dict(deger='-', sku=C['sku'], fiyat=C['fiyat'], stok=C['stok'])]))
# SKU ve ad çakışması (bu üç kayıt dışında)
diger = {k: c for k, c in K.items() if k not in YENI and isinstance(c, dict)}
kod = {str(x.get('sku') or '').upper() for c in diger.values() for x in [c] + (c.get('secenekler') or [])}
yk = [str(x.get('sku') or '').upper() for c in YENI.values() for x in [c] + (c.get('secenekler') or []) if x.get('sku')]
assert len(yk) == len(set(yk)) and not kod & set(yk), 'SKU çakışması'
norm = lambda v: ' '.join(str(v or '').casefold().split())
assert not {norm(c.get('ad')) for c in diger.values()} & {norm(c['ad']) for c in YENI.values()}, 'aynı adla başka ürün var'
if site == 'te':
    KIMLIK = json.dumps(json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8')), ensure_ascii=False).upper()
    assert '"' + R2.upper() + '"' not in KIMLIK and not any('"' + k + '"' in KIMLIK for k in yk), 'temel katalogda 8-16 mm adresi ya da SKU var'
if '--kv' not in sys.argv: sys.exit(0)

for i in range(120):
    try: os.mkdir(KILIT); break
    except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
else: sys.exit('kilit alınamadı')
try:
    ham = istek('GET', '/values/katalog'); K = json.loads(ham)
    if al(YEDEK) is None: istek('PUT', '/values/' + YEDEK, ham)
    for i in range(8):
        Y = al(YEDEK)
        if Y is not None: break
        time.sleep(10)
    else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
    print('yedek:', YEDEK, len(Y), 'kayıt')
    K2 = json.loads(json.dumps(K))
    for s, C in YENI.items(): K2[s] = {**C, 'guncelleme': simdi}
    assert set(K2) - set(K) <= {R2} and set(K) <= set(K2) and all(K2[k] == K[k] for k in K if k not in YENI), 'diğer ürünler değişti'
    istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
    try: istek('DELETE', '/values/urunbul-canli')
    except urllib.error.HTTPError as h:
        if h.code != 404: raise
    for i in range(8):
        G = json.loads(istek('GET', '/values/katalog'))
        if all(G.get(s) == K2[s] for s in YENI): break
        time.sleep(10)
    assert all(G.get(s) == K2[s] for s in YENI), 'okunan katalogda kayıtlar yok'
    print('katalog yazıldı:', len(G), 'kayıt')
finally:
    os.rmdir(KILIT)

if site == 'te':
    yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json'); Y = json.load(open(yol, encoding='utf-8'))
    for s, C in YENI.items(): Y[s] = [C['ad'], 'HG', float(C['fiyat']), None, 1, C['img'], C['alt'][0], 'toprak']
    open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
    yol = os.path.join(KOK, 'veri/tohumexpress/toprak-duzenleyici-alt.json'); A = json.load(open(yol, encoding='utf-8'))
    if R2 not in A['alt']['Dekoratif Taşlar']: A['alt']['Dekoratif Taşlar'].append(R2)
    open(yol, 'w', encoding='utf-8').write(json.dumps(A, ensure_ascii=False, indent=1) + '\n')
    yol = os.path.join(KOK, 'veri/tohumexpress/urun-profil.json'); ham = open(yol, encoding='utf-8').read()
    if '"' + R2 + '"' not in ham:
        satir = '"' + R + '":'; i = ham.index(satir); j = ham.index('\n', i)
        ham = ham[:j + 1] + '"' + R2 + '":' + ham[i + len(satir):j + 1] + ham[j + 1:]
        json.loads(ham); open(yol, 'w', encoding='utf-8').write(ham)
else:
    yol = os.path.join(KOK, 'veri/toprakkarisimlari/metin/urun.json'); T = json.load(open(yol, encoding='utf-8'))
    for s, C in YENI.items(): T[s] = {'aciklama': C['aciklama'], 'meta': C['meta'], 'metab': C['metab']}
    open(yol, 'w', encoding='utf-8').write(json.dumps(T, ensure_ascii=False, indent=1))
print('yerel veri güncellendi')
