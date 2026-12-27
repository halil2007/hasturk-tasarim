#!/usr/bin/env python3
# Yeni HG özel toprakları: Tohum Express (te) ve Toprak Karışımları (tk) KV kataloglarına yeni ürün (sahibinin onayıyla, Aralık 2026).
# Kayıt: veri/tohumexpress/yeni-topraklar/<slug>/te.json | tk.json (scripts/hg-ozel-toprak-paket.mjs üretir; biçim o klasörün README.md'si).
# Adımlar (fide-pf61-kv.py / cocopeat-palet-kv.py ile aynı): kilit → katalog yedeği (katalog-yedek-<slug>-oncesi) → adres/ad/SKU denetimi
# → tek kayıt eklenir, diğer kayıtların değişmediği denetlenir → urunbul-canli silinir (katalogYaz ile aynı) → geri okuma.
# Yerel veri: te → veri/tohumexpress/yeni-urunler-site.json satırı; tk → veri/toprakkarisimlari/metin/urun.json girdisi.
#   python3 scripts/hg-ozel-toprak-kv.py <te|tk> <slug> [--kv]
import json, os, sys, tempfile, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
NS = {'te': 'bbb7fc66714d485d868ba1fcfde25a30', 'tk': '988168cafa494e919f76280adfa6965f'}
site, SLUG = sys.argv[1], sys.argv[2]
assert site in NS, 'kullanım: <te|tk> <slug> [--kv]'
C = json.load(open(os.path.join(KOK, 'veri/tohumexpress/yeni-topraklar', SLUG, site + '.json'), encoding='utf-8'))
YEDEK = 'katalog-yedek-%s-oncesi' % SLUG
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock' if site == 'te' else 'katalog-tk.lock')
API = 'https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/namespaces/%s' % (HESAP, NS[site])
def istek(yontem, yol, veri=None):
    q = urllib.request.Request(API + yol, data=veri, method=yontem, headers={'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'})
    with urllib.request.urlopen(q, timeout=120) as r: return r.read()
def al(k):
    try: return json.loads(istek('GET', '/values/' + urllib.parse.quote(k, safe='')))
    except urllib.error.HTTPError as h:
        if h.code == 404: return None
        raise
norm = lambda s: ' '.join(str(s or '').casefold().split())
SKU = [x['sku'] for x in C['secenekler']]
assert C['aktif'] is True and C['kdv'] == 20 and C['kategori'] == 'toprak' and C['marka'] == 'HG' and len(set(SKU)) == 4
assert len(C['metab']) <= 60 and 'HG' not in C['metab'] and 'HG' not in C['meta'], C['metab']
print('%s: %s | %s | %s' % (site, SLUG, ', '.join('%s %d TL' % (x['deger'], x['fiyat']) for x in C['secenekler']), ', '.join(SKU)))
if '--kv' not in sys.argv: sys.exit(0)

if site == 'te':
    KIMLIK = json.dumps(json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8')), ensure_ascii=False).upper()
    if '"' + SLUG.upper() + '"' in KIMLIK or any('"' + s.upper() + '"' in KIMLIK for s in SKU): sys.exit('temel katalogda bu adres ya da SKU var')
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
    if any(isinstance(c, dict) and norm(c.get('ad')) == norm(C['ad']) for c in K.values()): sys.exit('aynı adla ürün var')
    kod = {str(c.get('sku') or '').upper() for c in K.values() if isinstance(c, dict)} | {str(s.get('sku') or '').upper() for c in K.values() if isinstance(c, dict) for s in (c.get('secenekler') or [])}
    cak = [s for s in SKU if s.upper() in kod]
    if cak: sys.exit('SKU çakışması: ' + ', '.join(cak))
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
    print('katalog yazıldı:', len(G), 'kayıt')
finally:
    os.rmdir(KILIT)

if site == 'te':
    yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
    Y = json.load(open(yol, encoding='utf-8'))
    Y[SLUG] = [C['ad'], 'HG', float(C['fiyat']), None, 1, C['img'], C['alt'][0], 'toprak']
    open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
else:
    yol = os.path.join(KOK, 'veri/toprakkarisimlari/metin/urun.json')
    T = json.load(open(yol, encoding='utf-8'))
    T[SLUG] = {'aciklama': C['aciklama'], 'meta': C['meta'], 'metab': C['metab']}
    open(yol, 'w', encoding='utf-8').write(json.dumps(T, ensure_ascii=False, indent=1))
print('yerel veri güncellendi:', os.path.relpath(yol, KOK))
