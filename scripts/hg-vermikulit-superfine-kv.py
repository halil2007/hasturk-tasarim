#!/usr/bin/env python3
# HG Vermikülit Superfine 50/70/100 Lt (sahibinin isteği, 29 Aralık 2026): TE ve TK kataloğuna üç AYRI yeni ürün (seçenek yok).
# Fiyat 1437,50 / 1875 / 2150 TL, stok 1000, KDV %20, toprak › Toprak Düzenleyiciler ve Katkı Maddeleri (3. seviye Vermikülit).
# Görsel: ana = çuval (<slug>), 2. = yakın görünüm (<slug>-gorunum). Metin: veri/tohumexpress/yeni-topraklar/<slug>/metin.json (te / tk).
# Diğer ürünlere (hg-vermikulit, hg-vermikulit-50-lt dahil) dokunulmaz. Kayıt te.json / tk.json olarak pakete yazılır.
# KV adımları (hg-pomza-kv.py ile aynı): kilit → katalog kilit içinde yeniden okunur → yedek (katalog-yedek-hg-vermikulit-superfine-oncesi)
# → yalnız bu üç kayıt eklenir, diğerlerinin aynı kaldığı denetlenir → urunbul-canli silinir → geri okuma. 429 ya da 10048 dönerse durur.
#   python3 scripts/hg-vermikulit-superfine-kv.py <te|tk> [--kv]
import json, os, sys, tempfile, time, uuid, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
NS = {'te': 'bbb7fc66714d485d868ba1fcfde25a30', 'tk': '988168cafa494e919f76280adfa6965f'}
site = sys.argv[1] if len(sys.argv) > 1 else ''
assert site in NS, 'kullanım: <te|tk> [--kv]'
SLUGLAR = ['hg-vermikulit-superfine-%d-lt' % n for n in (50, 70, 100)]
GK = '953a2786-2703-4f73-8ce6-cd126f76e942/'
YEDEK = 'katalog-yedek-hg-vermikulit-superfine-oncesi'
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock' if site == 'te' else 'katalog-tk.lock')
API = 'https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/namespaces/%s' % (HESAP, NS[site])
def istek(yontem, yol, veri=None):
    q = urllib.request.Request(API + yol, data=veri, method=yontem, headers={'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(q, timeout=120) as r: return r.read()
    except urllib.error.HTTPError as h:
        govde = h.read().decode('utf-8', 'replace')
        if h.code == 429 or '10048' in govde: sys.exit('KV sınırı (429/10048): durduruldu')
        raise
def al(k):
    try: return json.loads(istek('GET', '/values/' + urllib.parse.quote(k, safe='')))
    except urllib.error.HTTPError as h:
        if h.code == 404: return None
        raise
def paket(s): return os.path.join(KOK, 'veri/tohumexpress/yeni-topraklar', s)

YENI = {}
for s in SLUGLAR:
    M = json.load(open(os.path.join(paket(s), 'metin.json'), encoding='utf-8')); T = M[site]
    assert M['slug'] == s and T['metab'] == M['ad'] and 'HG' not in T['meta'] and 140 <= len(T['meta']) <= 155, s
    for ek in ('', '-gorunum'): assert os.path.exists(os.path.join(KOK, 'veri/tohumexpress/gorsel', GK + s + ek + '.webp')), s + ek
    YENI[s] = {'yeni': True, 'aktif': True, 'urun_id': str(uuid.uuid5(uuid.NAMESPACE_URL, 'hg-vermikulit-superfine:urun:' + s)),
               'id': str(uuid.uuid5(uuid.NAMESPACE_URL, 'hg-vermikulit-superfine:id:' + s)), 'ad': M['ad'], 'marka': 'HG', 'kategori': 'toprak',
               'alt': ['Toprak Düzenleyiciler ve Katkı Maddeleri'], 'fiyat': M['fiyat'], 'eski': None, 'stok': M['stok'], 'kdv': M['kdv'], 'sku': M['sku'], 'barkod': '',
               'img': GK + s + '/image_540.webp', 'galeri': [GK + s + '/image_1080.webp', GK + s + '-gorunum/image_1080.webp'],
               'aciklama': T['aciklama'], 'metab': T['metab'], 'meta': T['meta']}
    json.dump(YENI[s], open(os.path.join(paket(s), site + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(site, s, '|', M['ad'], '|', M['sku'], M['fiyat'], 'TL | stok', M['stok'])

def denetle(K):
    var = [s for s in SLUGLAR if s in K]
    assert not var, 'adres zaten var: %s' % var
    diger = {k: c for k, c in K.items() if isinstance(c, dict)}
    kod = {str(x.get('sku') or '').upper() for c in diger.values() for x in [c] + (c.get('secenekler') or [])}
    yk = [c['sku'].upper() for c in YENI.values()]
    assert len(set(yk)) == 3 and not kod & set(yk), 'SKU çakışması'
    norm = lambda v: ' '.join(str(v or '').casefold().split())
    assert not {norm(c.get('ad')) for c in diger.values()} & {norm(c['ad']) for c in YENI.values()}, 'aynı adla başka ürün var'
K = json.loads(istek('GET', '/values/katalog')); denetle(K)
if site == 'te':
    KIMLIK = json.dumps(json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8')), ensure_ascii=False).upper()
    assert not any('"' + s.upper() + '"' in KIMLIK or '"' + c['sku'] + '"' in KIMLIK for s, c in YENI.items()), 'temel katalogda adres ya da SKU var'
print('denetim tamam (adres, SKU, ad tekil)')
if '--kv' not in sys.argv: sys.exit(0)

simdi = datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')
for i in range(120):
    try: os.mkdir(KILIT); break
    except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
else: sys.exit('kilit alınamadı')
try:
    ham = istek('GET', '/values/katalog'); K = json.loads(ham); denetle(K)
    if al(YEDEK) is None: istek('PUT', '/values/' + YEDEK, ham)
    for i in range(8):
        Y = al(YEDEK)
        if Y is not None: break
        time.sleep(10)
    else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
    print('yedek:', YEDEK, len(Y), 'kayıt')
    K2 = json.loads(json.dumps(K))
    for s, C in YENI.items(): K2[s] = {**C, 'guncelleme': simdi}
    assert set(K2) - set(K) == set(SLUGLAR) and all(K2[k] == K[k] for k in K), 'diğer ürünler değişti'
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
    for s in SLUGLAR:
        if s not in A['alt']['Vermikülit']: A['alt']['Vermikülit'].append(s)
    open(yol, 'w', encoding='utf-8').write(json.dumps(A, ensure_ascii=False, indent=1) + '\n')
    yol = os.path.join(KOK, 'veri/tohumexpress/urun-profil.json'); ham = open(yol, encoding='utf-8').read()
    satir = '"hg-vermikulit-50-lt":'; i = ham.index(satir); j = ham.index('\n', i)
    ek = ''.join('"%s":{"tur":"katki-vermikulit","alt":["Toprak Düzenleyiciler ve Katkı Maddeleri"],"bitki":["marul","maydanoz"],"alan":["saksı","sera"]},\n' % s for s in SLUGLAR if '"' + s + '"' not in ham)
    ham = ham[:j + 1] + ek + ham[j + 1:]; json.loads(ham); open(yol, 'w', encoding='utf-8').write(ham)
else:
    yol = os.path.join(KOK, 'veri/toprakkarisimlari/metin/urun.json'); T = json.load(open(yol, encoding='utf-8'))
    for s, C in YENI.items(): T[s] = {'aciklama': C['aciklama'], 'meta': C['meta'], 'metab': C['metab']}
    open(yol, 'w', encoding='utf-8').write(json.dumps(T, ensure_ascii=False, indent=1))
print('yerel veri güncellendi')
