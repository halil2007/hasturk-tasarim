#!/usr/bin/env python3
# Pomsan 2 Lt Basınçlı İlaçlama Pompası (K-53): Tohum Express (te), Toprak Karışımları (tk) ve İlaçlama Pompası (ip, ilaclamapompasi.com.tr)
# KV kataloglarına yeni ürün (sahibinin isteği, Aralık 2026; pazaryerlerine gönderilmez). Kayıt: scripts/pomsan-k53-te.mjs.
# Yöntem scripts/gunomac-pompa-bataryasi-kv.py ile aynı: kilit → katalog yazımdan hemen önce yeniden okunur → yedek katalog-yedek-<slug>-oncesi
#   → adres/ad/SKU denetimi → tek kayıt eklenir, diğer kayıtlar aynı → urunbul-canli silinir → geri okuma. KV 429 ya da 10048 dönerse durur.
# Görseller zaten yüklü (scripts/pomsan-k53-gorsel.py). Yerel veri: te → veri/tohumexpress/yeni-urunler-site.json satırı;
#   tk → veri/toprakkarisimlari/metin/urun.json; ip → veri/ilaclamapompasi/ek-urunler.json ve aciklama.json (ilaclamapompasi-urun-ekle.py okur).
#   python3 scripts/pomsan-k53-kv.py [--kv te] [--kv tk] [--kv ip]
import json, os, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
NS = {'te': 'bbb7fc66714d485d868ba1fcfde25a30', 'tk': '988168cafa494e919f76280adfa6965f', 'ip': '499a639b3f1b4d54a09ccd87c6407b5a'}
KILITAD = {'te': 'katalog.lock', 'tk': 'katalog-tk.lock', 'ip': 'katalog-ip.lock'}
SLUG = 'pomsan-2-lt-basincli-ilaclama-pompasi-k-53'
YEDEK = 'katalog-yedek-%s-oncesi' % SLUG

with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'kayit.json')
    subprocess.run(['node', os.path.join(KOK, 'scripts/pomsan-k53-te.mjs'), f], check=True, stderr=subprocess.DEVNULL)
    KAYIT = json.load(open(f, encoding='utf-8'))
for s, C in KAYIT.items():
    assert C['aktif'] is True and C['kdv'] == 10 and C['marka'] == 'Pomsan' and C['fiyat'] == 299 and C['eski'] is None and C['stok'] == 40 and C['sku'] == 'K-53', s
    assert C['kategori'] == ('pompa' if s == 'ip' else 'ekipman') and C['gkat'] == '1967', s
    assert C['metab'] == C['ad'] == 'Pomsan 2 Lt Basınçlı İlaçlama Pompası (K-53)' and 140 <= len(C['meta']) <= 155, s
    assert len(C['galeri']) == 2, s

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
    KILIT = os.path.join(tempfile.gettempdir(), KILITAD[site])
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
        kod = {str(c.get('sku') or '').strip().upper() for c in K.values() if isinstance(c, dict)} | {str(s.get('sku') or '').strip().upper() for c in K.values() if isinstance(c, dict) for s in (c.get('secenekler') or [])}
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
    elif site == 'tk':
        yol = os.path.join(KOK, 'veri/toprakkarisimlari/metin/urun.json')
        T = json.load(open(yol, encoding='utf-8'))
        T[SLUG] = {'aciklama': C['aciklama'], 'meta': C['meta'], 'metab': C['metab']}
        open(yol, 'w', encoding='utf-8').write(json.dumps(T, ensure_ascii=False, indent=1))
    else:
        yol = os.path.join(KOK, 'veri/ilaclamapompasi/ek-urunler.json')
        E = json.load(open(yol, encoding='utf-8')) if os.path.exists(yol) else {}
        E[SLUG] = {k: v for k, v in C.items() if k != 'guncelleme'}
        open(yol, 'w', encoding='utf-8').write(json.dumps(E, ensure_ascii=False, indent=1))
        ay = os.path.join(KOK, 'veri/ilaclamapompasi/aciklama.json')
        A = json.load(open(ay, encoding='utf-8'))
        A[SLUG] = {'aciklama': C['aciklama'], 'meta_baslik': C['metab'], 'meta': C['meta']}
        open(ay, 'w', encoding='utf-8').write(json.dumps(A, ensure_ascii=False, indent=2))
    print('yerel veri güncellendi:', os.path.relpath(yol, KOK))
