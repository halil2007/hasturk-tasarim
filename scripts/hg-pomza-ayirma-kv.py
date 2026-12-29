#!/usr/bin/env python3
# HG pomzalar TE / TK KV: 35 Lt yeniden TEK ürün, 5 ve 10 Lt yeni VARYANTLI ürün (sahibinin düzeltmesi, 29 Aralık 2026).
#   35 Lt (adres, kayıt id'si, urun_id aynı): ad "… 35 Lt", seçenek yok, üst düzey fiyat 895 / sku / stok 1000 (varyant öncesi biçim,
#     kaynak a13e4064 te.json / tk.json; metin hg-pomza-ayirma-metin.py ile metin.json'dan).
#   Yeni ürün (adres hg-pomza-ayirma-metin.py YENI): secenekTip "Farklı Paket Seçeneği", 5 Lt 150,42 / 10 Lt 284,13, stok 1000;
#     seçenek id'leri ve SKU'ları 35 Lt kaydındaki 5/10 seçeneklerinden taşınır (sepetteki kalemler bozulmasın), görseller -5-lt / -10-lt yolları.
# KV: kilit (paylaşılan) → katalog kilit altında, yazımdan hemen önce okunur → yedek katalog-yedek-hg-pomza-ayirma-oncesi
#   → yalnız bu altı kayıt değişir/eklenir, diğerleri aynı (başka ajanların eklediği kayıtlar korunur) → urunbul-canli silinir → geri okuma.
#   KV 429 ya da 10048 dönerse durur.
#   python3 scripts/hg-pomza-ayirma-kv.py <te|tk> [--kv]
import json, os, subprocess, sys, tempfile, time, uuid, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
NS = {'te': 'bbb7fc66714d485d868ba1fcfde25a30', 'tk': '988168cafa494e919f76280adfa6965f'}
site = sys.argv[1] if len(sys.argv) > 1 else ''
assert site in NS, 'kullanım: <te|tk> [--kv]'
W, R, R2 = 'hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-35-lt', 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm-35-lt'
YENI = {W: 'hg-premium-elenmis-beyaz-pomza-4-8-mm', R: 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-4-8-mm', R2: 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm'}
GK = '953a2786-2703-4f73-8ce6-cd126f76e942/'
YEDEK = 'katalog-yedek-hg-pomza-ayirma-oncesi'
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
def git(yol): return json.loads(subprocess.run(['git', '-C', KOK, 'show', 'a13e4064:' + yol], capture_output=True, check=True).stdout)
norm = lambda v: ' '.join(str(v or '').casefold().split())

def kayitlar(K):
    """K: KV kataloğu → {slug: kayıt} (altı kayıt, guncelleme yok)."""
    Y = {}
    for s in (W, R, R2):
        M = json.load(open(os.path.join(paket(s), 'metin.json'), encoding='utf-8')); T = M[site]
        E = git('veri/tohumexpress/yeni-topraklar/%s/%s.json' % (s, site))   # varyant öncesi kayıt
        assert 'secenekler' not in E and E['ad'] == M['ad'] and E['sku'] == M['sku'], s
        C = {**E, 'aciklama': T['aciklama'], 'metab': T['metab'], 'meta': T['meta']}
        assert C['fiyat'] == 895 and C['stok'] == 1000 and C['kdv'] == 20 and C['metab'] == C['ad'] and C['ad'].endswith(' 35 Lt'), s
        Y[s] = C
        # yeni ürün
        ys = YENI[s]; N = json.load(open(os.path.join(paket(ys), 'metin.json'), encoding='utf-8')); T = N[site]
        eski = {x['sku']: x for x in ((K.get(s) or {}).get('secenekler') or [])}
        sec = []
        for d, f, k in N['varyant']:
            g = GK + s + '-' + d.split()[0] + '-lt'
            assert os.path.exists(os.path.join(KOK, 'veri/tohumexpress/gorsel', g + '.webp')), g
            sid = (eski.get(k) or {}).get('id') or str(uuid.uuid5(uuid.NAMESPACE_URL, 'hg-pomza:secenek:' + s + ':' + d))
            sec.append({'deger': d, 'fiyat': f, 'eski': None, 'stok': 1000, 'var': True, 'img': g + '/image_540.webp', 'id': sid, 'sku': k, 'barkod': ''})
        Y[ys] = {'yeni': True, 'aktif': True, 'urun_id': str(uuid.uuid5(uuid.NAMESPACE_URL, 'hg-pomza:urun:' + ys)), 'ad': N['ad'], 'marka': 'HG', 'kategori': 'toprak',
                 'alt': ['Toprak Düzenleyiciler ve Katkı Maddeleri'], 'fiyat': sec[0]['fiyat'], 'eski': None, 'kdv': 20, 'barkod': '',
                 'img': sec[0]['img'], 'galeri': [x['img'].replace('image_540', 'image_1080') for x in sec],
                 'aciklama': T['aciklama'], 'metab': T['metab'], 'meta': T['meta'], 'secenekTip': 'Farklı Paket Seçeneği', 'secenekler': sec}
        assert T['metab'] == N['ad'] and 'HG' not in T['meta'] and [x['fiyat'] for x in sec] == [150.42, 284.13], ys
    return Y

def denetle(K, Y):
    diger = {k: c for k, c in K.items() if k not in Y and isinstance(c, dict)}
    kod = {str(x.get('sku') or '').strip().upper() for c in diger.values() for x in [c] + (c.get('secenekler') or [])} - {''}
    yk = [str(x.get('sku') or '').upper() for c in Y.values() for x in [c] + (c.get('secenekler') or []) if x.get('sku')]
    assert len(yk) == len(set(yk)) == 9 and not kod & set(yk), 'SKU çakışması: %s' % (kod & set(yk))
    assert not {norm(c.get('ad')) for c in diger.values()} & {norm(c['ad']) for c in Y.values()}, 'aynı adla başka ürün var'
    ids = [x['id'] for c in Y.values() for x in ([c] if 'id' in c else []) + (c.get('secenekler') or [])]
    assert len(ids) == len(set(ids)) == 9, 'kimlik çakışması'
    for ys in YENI.values(): assert ys not in K or K[ys] == Y[ys] or (K[ys].get('urun_id') == Y[ys]['urun_id']), 'adres başka üründe: ' + ys

K = json.loads(istek('GET', '/values/katalog'))
Y = kayitlar(K); denetle(K, Y)
if site == 'te':
    KIMLIK = json.dumps(json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8')), ensure_ascii=False).upper()
    yk = [x['sku'] for c in Y.values() for x in [c] + (c.get('secenekler') or []) if x.get('sku')]
    assert not any('"' + ys.upper() + '"' in KIMLIK for ys in YENI.values()) and not any('"' + k.upper() + '"' in KIMLIK for k in yk), 'temel katalogda adres ya da SKU var'
for s, C in Y.items():
    json.dump(C, open(os.path.join(paket(s), site + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(site, s, '|', 'var' if s in K else 'YENİ', '|', C['ad'], '|', ' / '.join('%s %s %s TL stok %s id %s' % (x['deger'], x['sku'], x['fiyat'], x['stok'], x['id']) for x in C.get('secenekler') or [dict(deger='-', sku=C['sku'], fiyat=C['fiyat'], stok=C['stok'], id=C['id'])]))
if '--kv' not in sys.argv: sys.exit(0)

for i in range(120):
    try: os.mkdir(KILIT); break
    except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
else: sys.exit('kilit alınamadı')
try:
    ham = istek('GET', '/values/katalog'); K = json.loads(ham)   # kilit altında, yazımdan hemen önce
    Y = kayitlar(K); denetle(K, Y)
    if al(YEDEK) is None: istek('PUT', '/values/' + YEDEK, ham)
    for i in range(8):
        B = al(YEDEK)
        if B is not None: break
        time.sleep(10)
    else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
    print('yedek:', YEDEK, len(B), 'kayıt')
    if json.loads(istek('GET', '/values/katalog')) != K: sys.exit('katalog okuma ile yazma arasında değişti; yeniden çalıştırın')
    simdi = datetime.now(timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')
    K2 = json.loads(json.dumps(K))
    for s, C in Y.items(): K2[s] = {**C, 'guncelleme': simdi}
    assert set(K2) - set(K) <= set(YENI.values()) and set(K) <= set(K2) and all(K2[k] == K[k] for k in K if k not in Y), 'diğer ürünler değişti'
    istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
    try: istek('DELETE', '/values/urunbul-canli')
    except urllib.error.HTTPError as h:
        if h.code != 404: raise
    for i in range(8):
        G = json.loads(istek('GET', '/values/katalog'))
        if all(G.get(s) == K2[s] for s in Y): break
        time.sleep(10)
    assert all(G.get(s) == K2[s] for s in Y), 'okunan katalogda kayıtlar yok'
    print('katalog yazıldı:', len(G), 'kayıt')
finally:
    os.rmdir(KILIT)
