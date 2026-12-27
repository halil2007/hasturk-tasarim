#!/usr/bin/env python3
# PF-0061 Geniş Yaprak Roka Fidesi (Rota) – 12 Adet: Tohum Express KV kataloğuna yeni ürün (Aralık 2026; Perlit Market'te yeni fide, sahibinin onayıyla).
# Kayıt scripts/fide-pf61-te.mjs ile panelin "Yeni ürün" koduyla oluşturulur. Fide eşitleme (src/tohumexpress/fide-esitle.js) bundan sonra
# fiyat ve stoğu Perlit Market'e göre kendisi tutar (SKU PF-0061). Toprak Karışımları'na yazılmaz (fideler yalnız Tohum Express'te).
# Adımlar (cocopeat-palet-kv.py ile aynı): kilit → katalog yedeği → adres/ad/SKU denetimi → tek yazım → urunbul-canli silinir → doğrulama.
#   python3 scripts/fide-pf61-kv.py [--kv]
import json, os, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = 'https://api.cloudflare.com/client/v4/accounts/b2b24cfb7e9f7306c5b8f438c49c9bb1/storage/kv/namespaces/bbb7fc66714d485d868ba1fcfde25a30'
D = json.load(open(os.path.join(KOK, 'veri/tohumexpress/fide-pf61.json'), encoding='utf-8'))
SLUG, YEDEK = D['slug'], 'katalog-yedek-fide-pf61-oncesi'
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock')
def istek(yontem, yol, veri=None):
    q = urllib.request.Request(API + yol, data=veri, method=yontem, headers={'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'})
    with urllib.request.urlopen(q, timeout=120) as r: return r.read()
def al(k):
    try: return json.loads(istek('GET', '/values/' + urllib.parse.quote(k, safe='')))
    except urllib.error.HTTPError as h:
        if h.code == 404: return None
        raise
norm = lambda s: ' '.join(str(s or '').casefold().split())

with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'k.json')
    subprocess.run(['node', '--import', os.path.join(KOK, 'tests/odeme/cf-yukle.mjs'), os.path.join(KOK, 'scripts/fide-pf61-te.mjs'), f], check=True)
    C = json.load(open(f, encoding='utf-8'))
assert C['fiyat'] == D['fiyat'] and C['stok'] == D['stok'] and C['kdv'] == D['kdv'] and C['aktif'] is True and C['sku'] == D['sku'] and C['kategori'] == 'fide'
print('te: %s | %s | fiyat %d TL | stok %d' % (SLUG, C['sku'], C['fiyat'], C['stok']))
if '--kv' not in sys.argv: sys.exit(0)

KIMLIK = json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8'))
if SLUG in KIMLIK or any(str(v.get('sku') or '').upper() == D['sku'] for v in KIMLIK.values()): sys.exit('temel katalogda bu adres ya da SKU var')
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
    if C['sku'].upper() in kod: sys.exit('SKU çakışması: ' + C['sku'])
    simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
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
