#!/usr/bin/env python3
# Gunomac Akülü Tırpan yedek parçaları: Tohum Express (te) ve Toprak Karışımları (tk) KV kataloglarına yeni ürün (sahibinin isteği, Aralık 2026).
# Kayıt: scripts/gunomac-tirpan-yedek-kayit.mjs (urunApi). Adımlar hg-ozel-toprak-kv.py ile aynı: kilit → yazımdan hemen önce katalog
# yeniden okunur → yedek (katalog-yedek-<adres>-oncesi) → adres/ad/SKU denetimi (te: temel katalog da) → tek kayıt eklenir, diğer
# kayıtların değişmediği denetlenir → urunbul-canli silinir → geri okuma. KV 429 ya da 10048 dönerse durur.
#   python3 scripts/gunomac-tirpan-yedek-kv.py <te|tk> <adres> [--kv]
import importlib.util, json, os, re, subprocess, sys, tempfile, time, unicodedata, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
NS = {'te': 'bbb7fc66714d485d868ba1fcfde25a30', 'tk': '988168cafa494e919f76280adfa6965f'}
site, SLUG = sys.argv[1], sys.argv[2]
assert site in NS, 'kullanım: <te|tk> <adres> [--kv]'
with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'k.json'); subprocess.run(['node', os.path.join(KOK, 'scripts/gunomac-tirpan-yedek-kayit.mjs'), f], check=True)
    C = json.load(open(f, encoding='utf-8'))[site][SLUG]
YEDEK = 'katalog-yedek-%s-oncesi' % SLUG
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock' if site == 'te' else 'katalog-tk.lock')
API = 'https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/namespaces/%s' % (HESAP, NS[site])
def istek(yontem, yol, veri=None):
    q = urllib.request.Request(API + yol, data=veri, method=yontem, headers={'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(q, timeout=120) as r: return r.read()
    except urllib.error.HTTPError as h:
        govde = h.read().decode('utf-8', 'replace')
        if h.code == 429 or '10048' in govde: sys.exit('KV sınırı (%s): durduruldu' % h.code)
        h.govde = govde; raise
def al(k):
    try: return json.loads(istek('GET', '/values/' + urllib.parse.quote(k, safe='')))
    except urllib.error.HTTPError as h:
        if h.code == 404: return None
        raise
def norm(t):
    t = unicodedata.normalize('NFKD', (t or '').replace('ı', 'i').replace('İ', 'i')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', t).strip()
assert C['aktif'] is True and C['kdv'] == 20 and C['marka'] == 'Gunomac' and C['kategori'] == 'ekipman' and C['alt'] == ['Bahçe El Aletleri']
assert C['stok'] == 100 and C['eski'] is None and C['fiyat'] in (400, 950) and len(C['metab']) <= 60 and 120 <= len(C['meta']) <= 160
print('%s: %s | %s | %s TL | stok %s | %s' % (site, SLUG, C['ad'], C['fiyat'], C['stok'], C['metab']))
if '--kv' not in sys.argv: sys.exit(0)

temel_ad, temel_kod = set(), set()
if site == 'te':
    for v in json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8')).values():
        temel_kod |= {(v.get('sku') or '').upper(), (v.get('barkod') or '').upper()}
    s = importlib.util.spec_from_file_location('ty', os.path.join(KOK, 'scripts/tohumexpress-taslak-yayinla.py')); T = importlib.util.module_from_spec(s); s.loader.exec_module(T)
    temel = T.temel()['urun']
    if SLUG in temel: sys.exit('temel katalogda bu adres var')
    temel_ad = {norm(u[0]) for u in temel.values()}
    temel_kod.discard('')
    if C['sku'].upper() in temel_kod: sys.exit('temel katalogda bu SKU var')
    if norm(C['ad']) in temel_ad: sys.exit('temel katalogda aynı adla ürün var')
for i in range(120):
    try: os.mkdir(KILIT); break
    except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
else: sys.exit('kilit alınamadı')
try:
    ham = istek('GET', '/values/katalog'); K = json.loads(ham)
    if SLUG in K: sys.exit('bu adresle ürün zaten var: ' + SLUG)
    if any(isinstance(c, dict) and norm(c.get('ad')) == norm(C['ad']) for c in K.values()): sys.exit('aynı adla ürün var')
    kod = {str(c.get('sku') or '').upper() for c in K.values() if isinstance(c, dict)} | {str(x.get('sku') or '').upper() for c in K.values() if isinstance(c, dict) for x in (c.get('secenekler') or [])}
    if C['sku'].upper() in kod: sys.exit('SKU çakışması: ' + C['sku'])
    istek('PUT', '/values/' + YEDEK, ham)
    for i in range(8):
        if al(YEDEK) == K: break
        time.sleep(10)
    else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
    print('yedek:', YEDEK, len(K), 'kayıt')
    K = json.loads(istek('GET', '/values/katalog'))   # yazımdan hemen önce yeniden oku
    if SLUG in K: sys.exit('bu adresle ürün zaten var: ' + SLUG)
    simdi = datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')
    K2 = json.loads(json.dumps(K)); K2[SLUG] = {**C, 'guncelleme': simdi}
    assert set(K2) - set(K) == {SLUG} and all(K2[k] == K[k] for k in K), 'diğer ürünler değişti'
    istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
    try: istek('DELETE', '/values/urunbul-canli')
    except urllib.error.HTTPError as h:
        if h.code != 404: raise
    for i in range(8):
        G = json.loads(istek('GET', '/values/katalog'))
        if G.get(SLUG) == K2[SLUG]: break
        time.sleep(10)
    assert G.get(SLUG) == K2[SLUG], 'okunan katalogda yeni kayıt yok'
    assert all(k in G for k in K), 'okunan katalogda eksik kayıt var'
    print('katalog yazıldı:', len(G), 'kayıt')
finally:
    os.rmdir(KILIT)

if site == 'te':
    yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
    Y = json.load(open(yol, encoding='utf-8'))
    Y[SLUG] = [C['ad'], C['marka'], float(C['fiyat']), None, 1, C['img'], C['alt'][0], C['kategori']]
    open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
else:
    yol = os.path.join(KOK, 'veri/toprakkarisimlari/metin/urun.json')
    T2 = json.load(open(yol, encoding='utf-8'))
    T2[SLUG] = {'aciklama': C['aciklama'], 'meta': C['meta'], 'metab': C['metab']}
    open(yol, 'w', encoding='utf-8').write(json.dumps(T2, ensure_ascii=False, indent=1))
print('yerel veri güncellendi:', os.path.relpath(yol, KOK))
