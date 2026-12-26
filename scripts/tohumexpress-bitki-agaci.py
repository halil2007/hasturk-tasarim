#!/usr/bin/env python3
# Canlı bitki ağacı (Tohum Express; kullanıcı onayı, 26 Aralık 2026): bitkiler görünüşe göre (yeşil yapraklı, çiçekli, ağaç formlu) değil
# bitkinin ne olduğuna göre gruplanır: ana başlık (İç Mekân, Çiçekli Saksı, Orkideler, Kaktüs ve Sukulentler, Dış Mekân ve Bahçe,
# Hediye ve Yılbaşı) › tür (Deve Tabanı, Draçena, Paşa Kılıcı, Areka …). Veri: veri/tohumexpress/bitki-agaci.json (urun: adres → [ana, tür]).
# Her canlı bitkinin "alt" listesi [ana, korunan etiketler (boy, az ışık, evcil hayvan dostu), tür] olur; kaldırılan eski alt kategoriler
# (Yeşil Yapraklı, Ağaç Formlu, Çiçekli, Sarkan ve Sarmaşık, Palmiyeler, Şans Bambusu ve Bambular, Dış Mekân) yeni düğümlere 301 ile gider.
# Yapay bitkiler değişmez. Yalnız "alt" alanı değişir: fiyat, stok, ad, görsel ve diğer alanlar korunur.
#   (kuru) python3 scripts/tohumexpress-bitki-agaci.py      → değişecek ürünler, yeni-urunler-site.json güncellemesi
#   --kv: kilit → "katalog" yedeği "katalog-yedek-bitki-agaci-oncesi" (okunup doğrulanır) → tek yazım → doğrulama; "yonlendir" de yedeklenip güncellenir.
#   KATALOG_KILIT=<kilit klasörü> CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-bitki-agaci.py --kv
import importlib.util, json, os, re, sys, tempfile, time, unicodedata, urllib.error
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
YEDEK, YEDEK_Y = 'katalog-yedek-bitki-agaci-oncesi', 'yonlendir-yedek-bitki-agaci-oncesi'
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock')
A = json.load(open(os.path.join(KOK, 'veri/tohumexpress/bitki-agaci.json'), encoding='utf-8'))
ETIKET = set(A['etiket'])
TURLER = {u: {t for t, _, _ in L} for u, L in A['agac']}
for s, (u, t) in A['urun'].items(): assert t in TURLER[u], (s, u, t)


def slugla(t):   # src/tohumexpress/kat-yol.js > slugla ile aynı
    t = str(t or '').replace('&', ' ve ').replace('İ', 'i').replace('I', 'ı').lower()
    for a, b in (('ı', 'i'), ('ş', 's'), ('ğ', 'g'), ('ü', 'u'), ('ö', 'o'), ('ç', 'c')): t = t.replace(a, b)
    t = ''.join(c for c in unicodedata.normalize('NFD', t) if not unicodedata.combining(c))
    return re.sub(r'^-+|-+$', '', re.sub(r'[^a-z0-9]+', '-', t))


YON = {'/bitkiler/' + slugla(e): '/bitkiler/' + slugla(y) for e, y in A['eski'].items()}


def uygula(K):
    """Değişen ürünler: {adres: yeni alt}. Ağaçta olmayan canlı bitki (yapay değil) varsa durur."""
    D = {}
    for s, C in K.items():
        if not isinstance(C, dict) or C.get('kategori') != 'bitki': continue
        if s not in A['urun']:
            assert any(a.startswith('Yapay') for a in C.get('alt') or []), 'ağaçta olmayan canlı bitki: ' + s
            continue
        u, t = A['urun'][s]
        y = [u] + [a for a in (C.get('alt') or []) if a in ETIKET and a not in (u, t)] + [t]   # son öğe tür: ürün sayfası yolu son alt kategoriyi gösterir
        if y != C.get('alt'): D[s] = y
    return D


def yedekle(anahtar, ham, nesne):
    E.istek('PUT', '/values/' + anahtar, ham)
    for i in range(8):   # yedeği okuyup doğrula (gecikmeli tutarlılık)
        try:
            if json.loads(E.istek('GET', '/values/' + anahtar)) == nesne: return
        except urllib.error.HTTPError as h:
            if h.code != 404: raise
        time.sleep(10)
    sys.exit('yedek doğrulanamadı: ' + anahtar)


# yeni-urunler-site.json (site listeleri): 7. alan ürünün ilk alt kategorisi
yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
Y = json.load(open(yol, encoding='utf-8')); n = 0
for s, r in Y.items():
    if s in A['urun'] and len(r) > 6 and r[6] != A['urun'][s][0]: r[6] = A['urun'][s][0]; n += 1
open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
print('yeni-urunler-site.json:', n, 'satırın alt kategorisi güncellendi')
print('301:', json.dumps(YON, ensure_ascii=False))
if '--kv' not in sys.argv:
    sys.exit('kuru çalışma; KV için --kv')

for i in range(120):   # kilit: mkdir atomiktir; varsa başka iş yazıyordur
    try: os.mkdir(KILIT); break
    except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
else: sys.exit('kilit alınamadı: ' + KILIT)
try:
    ham = E.istek('GET', '/values/katalog'); K = json.loads(ham)
    yedekle(YEDEK, ham, K); print('yedek:', YEDEK, len(K), 'kayıt')
    D = uygula(K); print('alt kategorisi değişecek:', len(D), 'ürün')
    if D:
        simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
        K2 = json.loads(json.dumps(K))
        for s, y in D.items(): K2[s]['alt'] = y; K2[s]['guncelleme'] = simdi
        dis = lambda C: {k: v for k, v in C.items() if k not in ('alt', 'guncelleme')} if isinstance(C, dict) else C
        assert set(K2) == set(K) and all(dis(K[s]) == dis(K2[s]) for s in K), 'alt dışında alan değişti'
        E.istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
        for i in range(8):
            G = json.loads(E.istek('GET', '/values/katalog'))
            if G == K2: break
            time.sleep(10)
        assert G == K2, 'okunan katalog yazılanla aynı değil'
        print('KV katalog yazıldı:', len(D), 'ürün;', len(G), 'kayıt')
    try: hy = E.istek('GET', '/values/yonlendir'); YO = json.loads(hy)
    except urllib.error.HTTPError as h:
        if h.code != 404: raise
        hy, YO = None, {}
    if hy is not None: yedekle(YEDEK_Y, hy, YO); print('yedek:', YEDEK_Y, len(YO), 'kayıt')
    else: print('yonlendir anahtarı yoktu (yedeklenecek bir şey yok)')
    Y2 = {**YO, **YON}
    if Y2 != YO:
        E.istek('PUT', '/values/yonlendir', json.dumps(Y2, ensure_ascii=False).encode())
        for i in range(8):
            if json.loads(E.istek('GET', '/values/yonlendir')) == Y2: break
            time.sleep(10)
        else: sys.exit('yonlendir doğrulanamadı')
        print('KV yonlendir:', len(Y2), 'kayıt (önce', len(YO), ')')
finally:
    os.rmdir(KILIT); print('kilit kaldırıldı')
