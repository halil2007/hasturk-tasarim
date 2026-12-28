#!/usr/bin/env python3
# Gunomac Akülü Tırpan: Tohum Express (te) ve Toprak Karışımları (tk) KV kataloglarına yeni ürün (sahibinin onayıyla, Aralık 2026).
# Adımlar hg-ozel-toprak-kv.py ile aynı: kilit → katalog yedeği (katalog-yedek-gunomac-akulu-tirpan-oncesi) → adres/ad/SKU denetimi
# → tek kayıt eklenir, diğer kayıtların değişmediği denetlenir → urunbul-canli silinir → geri okuma.
# Kayıt ekipman ürünlerinin biçiminde (tohumexpress-ekipman-ekle.py): urun_id/id = HasTürk ikas ürün/varyant kimliği (entegrasyon eşleşmesi),
# kategori ekipman › Bahçe El Aletleri / Budama, Çim, Çit Makasları ve Testereleri, marka Gunomac, KDV 20, Google kategorisi 1223,
# 6.500 TL (indirimsiz), stok 100. Metin: veri/tohumexpress/gunomac-akulu-tirpan/metin.json (te / tk).
#   python3 scripts/gunomac-tirpan-kv.py <te|tk> [--kv]
import json, os, sys, tempfile, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
NS = {'te': 'bbb7fc66714d485d868ba1fcfde25a30', 'tk': '988168cafa494e919f76280adfa6965f'}
site = sys.argv[1]
assert site in NS, 'kullanım: <te|tk> [--kv]'
D = json.load(open(os.path.join(KOK, 'veri/tohumexpress/gunomac-akulu-tirpan/metin.json'), encoding='utf-8'))
SLUG, M = D['slug'], D[site]
IKAS_URUN, IKAS_VARYANT = '2e94664c-51eb-4b6b-9431-2684035b8041', 'd7a75ee5-427c-4b12-8ff5-db16e1ee6cc7'   # HasTürk ikas (gunomac-tirpan-ikas.mjs hg)
KLASOR = '5c0b6a1e-7d3f-5e2a-9b41-6f0c2d8e3a17'
G = [KLASOR + '/' + SLUG + ('-%d' % (i + 1) if i else '') for i in range(len(D['gorsel']))]
C = {'yeni': True, 'aktif': True, 'urun_id': IKAS_URUN, 'id': IKAS_VARYANT, 'ad': D['ad'], 'marka': D['marka'], 'kategori': 'ekipman',
     'alt': ['Bahçe El Aletleri', 'Budama, Çim, Çit Makasları ve Testereleri'], 'fiyat': float(D['fiyat']), 'eski': None, 'stok': D['stok'],
     'kdv': D['kdv'], 'sku': D['sku'], 'barkod': '', 'img': G[0] + '/image_540.webp', 'galeri': [g + '/image_1080.webp' for g in G],
     'aciklama': M['aciklama'], 'metab': M['metab'], 'meta': M['meta'], 'desi': None, 'gkat': D['google']}
assert len(C['metab']) <= 60 and 120 <= len(C['meta']) <= 160 and 'style=' not in C['aciklama']
YEDEK = 'katalog-yedek-%s-oncesi' % SLUG
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock' if site == 'te' else 'katalog-tk.lock')
API = 'https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/namespaces/%s' % (HESAP, NS[site])
def istek(yontem, yol, veri=None):
    q = urllib.request.Request(API + yol, data=veri, method=yontem, headers={'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(q, timeout=120) as r: return r.read()
    except urllib.error.HTTPError as h:
        if h.code == 429 or b'10048' in (h.read() or b''): sys.exit('KV sınırı (429/10048): durduruldu')
        raise
def al(k):
    try: return json.loads(istek('GET', '/values/' + urllib.parse.quote(k, safe='')))
    except urllib.error.HTTPError as h:
        if h.code == 404: return None
        raise
norm = lambda s: ' '.join(str(s or '').casefold().split())
print('%s: %s | %s | %.0f TL | stok %d | %s' % (site, SLUG, C['sku'], C['fiyat'], C['stok'], C['metab']))
if '--kv' not in sys.argv: sys.exit(0)

if site == 'te':
    KIMLIK = json.dumps(json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8')), ensure_ascii=False).upper()
    if '"' + SLUG.upper() + '"' in KIMLIK or '"' + C['sku'] + '"' in KIMLIK: sys.exit('temel katalogda bu adres ya da SKU var')
for i in range(120):
    try: os.mkdir(KILIT); break
    except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
else: sys.exit('kilit alınamadı')
try:
    ham = istek('GET', '/values/katalog'); K = json.loads(ham)
    if al(YEDEK) is None: istek('PUT', '/values/' + YEDEK, ham)
    for i in range(8):
        Y = al(YEDEK)
        if Y is not None and (SLUG in K or Y == K): break
        time.sleep(10)
    else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
    print('yedek:', YEDEK, len(Y), 'kayıt')
    if SLUG in K: sys.exit('bu adresle ürün zaten var: ' + SLUG)
    if any(isinstance(c, dict) and (norm(c.get('ad')) == norm(C['ad']) or 'tırpan' in norm(c.get('ad'))) for c in K.values()): sys.exit('aynı adla / tırpan ürünü var')
    kod = {str(c.get('sku') or '').upper() for c in K.values() if isinstance(c, dict)} | {str(s.get('sku') or '').upper() for c in K.values() if isinstance(c, dict) for s in (c.get('secenekler') or [])}
    if C['sku'] in kod: sys.exit('SKU çakışması: ' + C['sku'])
    simdi = datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')
    K2 = json.loads(json.dumps(K)); K2[SLUG] = {**C, 'guncelleme': simdi}
    assert set(K2) - set(K) == {SLUG} and all(K2[k] == K[k] for k in K), 'diğer ürünler değişti'
    istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
    try: istek('DELETE', '/values/urunbul-canli')
    except urllib.error.HTTPError as h:
        if h.code != 404: raise
    for i in range(8):
        O = json.loads(istek('GET', '/values/katalog'))
        if O.get(SLUG) == K2[SLUG]: break
        time.sleep(10)
    assert O.get(SLUG) == K2[SLUG], 'okunan katalogda yeni kayıt yok'
    print('katalog yazıldı:', len(O), 'kayıt')
finally:
    os.rmdir(KILIT)

if site == 'te':
    yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
    Y = json.load(open(yol, encoding='utf-8'))
    Y[SLUG] = [C['ad'], C['marka'], C['fiyat'], None, 1, C['img'], C['alt'][0], 'ekipman']
    open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
else:
    yol = os.path.join(KOK, 'veri/toprakkarisimlari/metin/urun.json')
    T = json.load(open(yol, encoding='utf-8'))
    T[SLUG] = {'aciklama': C['aciklama'], 'meta': C['meta'], 'metab': C['metab']}
    open(yol, 'w', encoding='utf-8').write(json.dumps(T, ensure_ascii=False, indent=1))
print('yerel veri güncellendi:', os.path.relpath(yol, KOK))
