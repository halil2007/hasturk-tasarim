#!/usr/bin/env python3
# Gunomac 16 Lt Pompa Bataryası 12V 8Ah: Tohum Express (te) ve Toprak Karışımları (tk) KV kataloglarına yeni ürün (sahibinin onayıyla, Aralık 2026).
# Kayıt: scripts/gunomac-pompa-bataryasi-te.mjs (panelin "Yeni ürün" kodu). Yöntem scripts/hg-ozel-toprak-kv.py ile aynı:
#   --gorsel: veri/tohumexpress/gorsel/953a2786-…/<slug>.webp → 360/540/720/1080 WEBP (Lanczos, kalite 64, method 6) tohumexpress.com/g/ deposuna, geri okunur
#   --kv te|tk: kilit (aynı kilit klasörü; paralel katalog yazımları birbirini beklerken ezmez) → katalog yazımdan hemen önce yeniden okunur
#     → yedek katalog-yedek-<slug>-oncesi → adres/ad/SKU denetimi → tek kayıt eklenir, diğer kayıtlar aynı → urunbul-canli silinir → geri okuma.
#   KV 429 ya da 10048 dönerse durur. Yerel veri: te → veri/tohumexpress/yeni-urunler-site.json satırı; tk → veri/toprakkarisimlari/metin/urun.json girdisi.
#   python3 scripts/gunomac-pompa-bataryasi-kv.py [--gorsel] [--kv te] [--kv tk]
import io, json, os, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
NS = {'te': 'bbb7fc66714d485d868ba1fcfde25a30', 'tk': '988168cafa494e919f76280adfa6965f'}
SLUG = 'gunomac-16-lt-pompa-bataryasi-12v-8ah'
YOL = '953a2786-2703-4f73-8ce6-cd126f76e942/' + SLUG
YEDEK = 'katalog-yedek-%s-oncesi' % SLUG

with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'kayit.json')
    subprocess.run(['node', os.path.join(KOK, 'scripts/gunomac-pompa-bataryasi-te.mjs'), f], check=True, stderr=subprocess.DEVNULL)
    KAYIT = json.load(open(f, encoding='utf-8'))
for s, C in KAYIT.items():
    assert C['aktif'] is True and C['kdv'] == 20 and C['kategori'] == 'ekipman' and C['marka'] == 'Gunomac' and C['fiyat'] == 1050 and C['eski'] is None and C['stok'] == 100, s
    assert len(C['metab']) <= 60 and 120 <= len(C['meta']) <= 160, s
assert KAYIT['te']['ad'] == KAYIT['tk']['ad'] == 'Gunomac 16 Lt Pompa Bataryası 12V 8Ah'

if '--gorsel' in sys.argv:
    from PIL import Image
    a = os.environ.get('GORSEL_YUKLE') or open(os.path.join(tempfile.gettempdir(), 'te-gorsel-anahtar.txt')).read().strip()
    im = Image.open(os.path.join(KOK, 'veri/tohumexpress/gorsel', YOL + '.webp')); im.load(); im = im.convert('RGB'); d = tempfile.mkdtemp()
    for n in (360, 540, 720, 1080):
        f = os.path.join(d, '%d.webp' % n)
        im.resize((n, round(im.height * n / im.width)), Image.LANCZOS).save(f, 'WEBP', quality=64, method=6)
        y = '%s/image_%d.webp' % (YOL, n)
        q = urllib.request.Request('https://tohumexpress.com/api/gorsel?y=' + urllib.request.quote(y), data=open(f, 'rb').read(), method='PUT', headers={'x-yukle': a, 'User-Agent': 'te-gorsel-yukle'})
        print(y, urllib.request.urlopen(q, timeout=120).read().decode())
        r = urllib.request.urlopen(urllib.request.Request('https://tohumexpress.com/g/' + y, headers={'User-Agent': 'te-gorsel-yukle'}), timeout=60).read()
        assert Image.open(io.BytesIO(r)).size == (n, n), y
    print('görseller yayında')

norm = lambda s: ' '.join(str(s or '').casefold().split())
siteler = [sys.argv[i + 1] for i, x in enumerate(sys.argv) if x == '--kv']
for site in siteler:
    C = KAYIT[site]
    API = 'https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/namespaces/%s' % (HESAP, NS[site])
    def istek(yontem, yol, veri=None):
        q = urllib.request.Request(API + yol, data=veri, method=yontem, headers={'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(q, timeout=120) as r: return r.read()
        except urllib.error.HTTPError as h:
            if h.code == 429: sys.exit('KV 429: durduruldu')
            if h.code != 404:
                g = h.read().decode(errors='replace')
                if '10048' in g: sys.exit('KV 10048: durduruldu')
                raise
            raise
    def al(k):
        try: return json.loads(istek('GET', '/values/' + urllib.parse.quote(k, safe='')))
        except urllib.error.HTTPError as h:
            if h.code == 404: return None
            raise
    if site == 'te':
        KIMLIK = json.dumps(json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8')), ensure_ascii=False).upper()
        if '"' + SLUG.upper() + '"' in KIMLIK or '"' + C['sku'].upper() + '"' in KIMLIK: sys.exit('temel katalogda bu adres ya da SKU var')
    KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock' if site == 'te' else 'katalog-tk.lock')
    for i in range(120):
        try: os.mkdir(KILIT); break
        except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
    else: sys.exit('kilit alınamadı')
    try:
        ham = istek('GET', '/values/katalog'); K = json.loads(ham)   # kilit altında, yazımdan hemen önce
        if al(YEDEK) is None: istek('PUT', '/values/' + YEDEK, ham)
        for i in range(8):
            Y = al(YEDEK)
            if Y is not None and (SLUG in K or Y == K): break
            time.sleep(10)
        else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
        print(site, 'yedek:', YEDEK, len(Y), 'kayıt')
        if SLUG in K: sys.exit('bu adresle ürün zaten var: ' + SLUG)
        if any(isinstance(c, dict) and norm(c.get('ad')) == norm(C['ad']) for c in K.values()): sys.exit('aynı adla ürün var')
        kod = {str(c.get('sku') or '').upper() for c in K.values() if isinstance(c, dict)} | {str(s.get('sku') or '').upper() for c in K.values() if isinstance(c, dict) for s in (c.get('secenekler') or [])}
        if C['sku'].upper() in kod: sys.exit('SKU çakışması: ' + C['sku'])
        ham2 = istek('GET', '/values/katalog')   # son anda yeniden oku: paralel yazım olduysa dur
        if json.loads(ham2) != K: sys.exit('katalog okuma ile yazma arasında değişti; yeniden çalıştırın')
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
        assert all(G.get(k) == K[k] for k in K), 'geri okumada diğer kayıtlar farklı'
        print(site, 'katalog yazıldı:', len(G), 'kayıt')
    finally:
        os.rmdir(KILIT)
    if site == 'te':
        yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
        Y = json.load(open(yol, encoding='utf-8'))
        Y[SLUG] = [C['ad'], C['marka'], float(C['fiyat']), None, 1, C['img'], C['alt'][-1], 'ekipman']
        open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
    else:
        yol = os.path.join(KOK, 'veri/toprakkarisimlari/metin/urun.json')
        T = json.load(open(yol, encoding='utf-8'))
        T[SLUG] = {'aciklama': C['aciklama'], 'meta': C['meta'], 'metab': C['metab']}
        open(yol, 'w', encoding='utf-8').write(json.dumps(T, ensure_ascii=False, indent=1))
    print('yerel veri güncellendi:', os.path.relpath(yol, KOK))
