#!/usr/bin/env python3
# Tohum Express: tüm tohum ürünlerinin alt kategorisi (Aralık 2026). Kaynak: veri/tohumexpress/tohum-alt.json
# ("alt": adres → alt kategori adı; "altsiz": alt kategorisi bilerek boş bırakılanlar ve nedeni).
# Yalnız KV katalog kayıtlarının "alt" alanı değişir; ana kategori, ad, fiyat, stok, SKU, açıklama, görsel aynı kalır.
# Alt kategori sayfalarının metinleri: veri/tohumexpress/alt-kategori-metin.json ("<kategori>|<alt adı>").
#   (her zaman) veri/tohumexpress/arzuman-yeni.json ALT ve yeni-urunler-site.json alt sütunu tohum-alt.json'a eşitlenir
#   --kv: kilit (mkdir, atomik) → KV "katalog" yedeği "katalog-yedek-tohum-kategori-oncesi" (okunup doğrulanır) →
#         yalnız tohum ürünlerinin "alt" alanı → diğer her şeyin aynı kaldığı denetlenir → yazım → geri okuma → kilit kaldırılır.
#   KATALOG_KILIT=<kilit klasörü> CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-tohum-kategori.py [--kv]
import importlib.util, json, os, sys, tempfile, time, urllib.error
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(KOK, 'veri/tohumexpress')
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
YEDEK = 'katalog-yedek-tohum-kategori-oncesi'
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock')
TOHUM_KAT = {'sebze', 'ata', 'aroma', 'cicek', 'cim', 'meyve', 'set'}

TA = json.load(open(os.path.join(V, 'tohum-alt.json'), encoding='utf-8'))
ALT, ALTSIZ = TA['alt'], TA['altsiz']
assert not set(ALT) & set(ALTSIZ)
AM = json.load(open(os.path.join(V, 'alt-kategori-metin.json'), encoding='utf-8'))
AMAD = {k.split('|', 1)[1] for k in AM}
eksik = sorted({a for a in ALT.values() if a not in AMAD})
assert not eksik, 'metni olmayan alt kategori: ' + ', '.join(eksik)
say = {}
for a in ALT.values(): say[a] = say.get(a, 0) + 1
assert min(say.values()) >= 3, 'üçten az ürünlü alt kategori: ' + str({a: n for a, n in say.items() if n < 3})

# Depodaki kaynaklar: Arzuman ekleme verisi ve site satırları (betik yeniden çalışırsa geri dönmesin)
yol = os.path.join(V, 'arzuman-yeni.json'); AR = json.load(open(yol, encoding='utf-8')); n = 0
for x in AR:
    yeni = [ALT[x['S']]] if ALT.get(x['S']) else []
    assert x['S'] in ALT or x['S'] in ALTSIZ, 'tohum-alt.json\'da yok: ' + x['S']
    if x['ALT'] != yeni: x['ALT'] = yeni; n += 1
open(yol, 'w', encoding='utf-8').write(json.dumps(AR, ensure_ascii=False, indent=1) + '\n')
yol2 = os.path.join(V, 'yeni-urunler-site.json'); Y = json.load(open(yol2, encoding='utf-8')); n2 = 0
for s, r in Y.items():
    if s in ALT or s in ALTSIZ:
        a = ALT.get(s)
        if r[6] != a: r[6] = a; n2 += 1
open(yol2, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
print('arzuman-yeni.json:', n, 'ürün; yeni-urunler-site.json:', n2, 'satır güncellendi')

if '--kv' in sys.argv:
    for i in range(120):   # kilit: mkdir atomiktir; varsa başka iş yazıyordur
        try: os.mkdir(KILIT); break
        except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
    else: sys.exit('kilit alınamadı: ' + KILIT)
    try:
        ham = E.istek('GET', '/values/katalog'); K = json.loads(ham)
        E.istek('PUT', '/values/' + YEDEK, ham)
        for i in range(8):   # yedeği okuyup doğrula (gecikmeli tutarlılık)
            try:
                if json.loads(E.istek('GET', '/values/' + YEDEK)) == K: break
            except urllib.error.HTTPError as h:
                if h.code != 404: raise
            time.sleep(10)
        else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
        print('yedek:', YEDEK, len(K), 'kayıt')
        # Katalogda kategorisi yazılı olup tohum-alt.json'da bulunmayan tohum ürünü kalmasın
        bilinmeyen = [s for s, c in K.items() if isinstance(c, dict) and c.get('kategori') in TOHUM_KAT and s not in ALT and s not in ALTSIZ]
        if bilinmeyen: sys.exit('tohum-alt.json\'da olmayan tohum ürünü: ' + ', '.join(bilinmeyen))
        K2 = json.loads(json.dumps(K)); degisen = []; kvde_yok = []
        for s in list(ALT) + list(ALTSIZ):
            c = K2.get(s)
            if not isinstance(c, dict): kvde_yok.append(s); continue
            if c.get('kategori') not in (None, *TOHUM_KAT): sys.exit('tohum olmayan kategori: ' + s + ' ' + str(c.get('kategori')))
            yeni = [ALT[s]] if ALT.get(s) else []
            if (c.get('alt') or []) != yeni:
                if yeni or 'alt' in c: c['alt'] = yeni
                degisen.append(s)
        if [s for s in kvde_yok if s in ALT]: sys.exit('alt kategorisi olan ama KV kaydı olmayan ürün: ' + ', '.join(s for s in kvde_yok if s in ALT))
        # Denetim: yalnız tohum ürünlerinin "alt" alanı değişti
        assert set(K2) == set(K)
        for k in K:
            if k in degisen:
                a, b = dict(K[k]), dict(K2[k]); a.pop('alt', None); b.pop('alt', None)
                assert a == b, 'alt dışında alan değişti: ' + k
            else: assert K2[k] == K[k], 'değişmemesi gereken kayıt değişti: ' + k
        print('değişen:', len(degisen), 'ürün; KV kaydı olmayan (alt gerekmiyor):', kvde_yok)
        E.istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
        for i in range(8):
            G = json.loads(E.istek('GET', '/values/katalog'))
            if G == K2: break
            time.sleep(10)
        assert G == K2, 'okunan katalog yazılanla aynı değil'
        print('KV katalog yazıldı:', len(degisen), 'ürünün alt kategorisi;', len(G), 'kayıt')
    finally:
        os.rmdir(KILIT); print('kilit kaldırıldı')
