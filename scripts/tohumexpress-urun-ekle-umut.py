#!/usr/bin/env python3
# Yeni ürünler (Tohum Express): UM-UT Süs Bitkileri canlı bitkileri (bitkim.com yerine yeni tedarikçi; Aralık 2026).
# Kayıtlar scripts/tohumexpress-urun-ekle-umut.mjs ile panelin "Yeni ürün" koduyla oluşturulur (yöntem bitki betiğiyle aynı).
# Veri: veri/tohumexpress/umut-urunler.json; görseller veri/tohumexpress/gorsel/<KLASOR>/<adres>[-n].webp (kare, beyaz zemin, ürün
# kesilip ortalanmış; tedarikçi fotoğraflarından yerel araçlarla, scripts/tohumexpress-umut-gorsel.py). Hepsi stok 0; fiyatsızlar pasif.
#   --kv: kilit → KV "katalog" yedeği "katalog-yedek-umut-oncesi" → adres/ad/SKU çakışma denetimi → tek yazım → doğrulama.
#   KATALOG_KILIT=<kilit klasörü> CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-umut.py [--kv]
import importlib.util, json, os, re, subprocess, sys, tempfile, time, unicodedata, urllib.error
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
YEDEK = ([a[8:] for a in sys.argv if a.startswith('--yedek=')] or ['katalog-yedek-umut-oncesi'])[0]   # ikinci yazımda ayrı ad: ilk yedek korunur
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock')
# bitki betiğinin yardımcıları (norm, kimlik_kodlari, kv_kodlari, temel_adresler) — betik içe aktarılınca çalışmasın diye kaynaktan alınır
_kod = open(os.path.join(KOK, 'scripts/tohumexpress-urun-ekle-bitki.py'), encoding='utf-8').read()
exec(_kod[_kod.index('def norm('):_kod.index('with tempfile.TemporaryDirectory()')])

with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'kayit.json')
    subprocess.run(['node', os.path.join(KOK, 'scripts/tohumexpress-urun-ekle-umut.mjs'), f], check=True)
    CIKTI = json.load(open(f, encoding='utf-8'))
YENI = {s: x['kayit'] for s, x in CIKTI.items()}

KDIR = os.path.join(KOK, 'veri/tohumexpress/gorsel')
for s, C in YENI.items():
    assert len(C['metab']) <= 60, (s, len(C['metab']))
    assert 120 <= len(C['meta']) <= 165, (s, len(C['meta']))
    assert not re.search(r'\bHG\b|umut|um-ut', C['metab'] + ' ' + C['meta'] + ' ' + C['aciklama'] + ' ' + C['ad'], re.I), s
    assert C['kdv'] == 20 and C.get('alt') and C['kategori'] == 'bitki' and C['marka'] == 'HG Bitki' and C.get('kaynak', '').startswith('https://umutsusbitkileri.com.tr/'), s
    assert 'style=' not in C['aciklama'] and not C.get('secenekler'), s
    assert C['stok'] == 0 and C.get('eski') is None, s                       # hepsi stokta yok
    assert (C['fiyat'] > 0) == (C['aktif'] is True), s                      # fiyatsız ürün pasif, fiyatlı ürün aktif
    assert re.fullmatch(r'UMK?\d+', C['sku']), s
    assert re.fullmatch(r'[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}', C['urun_id']), s
    for g in C['galeri']:
        assert os.path.exists(os.path.join(KDIR, g.rsplit('/', 1)[0] + '.webp')), 'görsel yok: ' + g
SKU = [C['sku'] for C in YENI.values()]
assert len(set(SKU)) == len(SKU), SKU
print('kayıt:', len(YENI), 'ürün;', sum(C['aktif'] for C in YENI.values()), 'aktif (fiyatlı),', sum(not C['aktif'] for C in YENI.values()), 'pasif (fiyatsız)')

# Ürün Bul ve site listeleri (yayında etkin olur): yalnız aktif ürünler
yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
Y = json.load(open(yol, encoding='utf-8')); n = 0
for s, C in YENI.items():
    if not C['aktif']: Y.pop(s, None); continue
    Y[s] = [C['ad'], C['marka'], float(C['fiyat']), None, 0, C['img'], (C.get('alt') or [None])[0], C['kategori']]; n += 1
open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
print('yeni-urunler-site.json:', n, 'satır')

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
        temel = temel_adresler()
        onceki = [s for s in YENI if isinstance(K.get(s), dict) and K[s].get('urun_id') == YENI[s]['urun_id']]
        # önceden yazılmış ürünler: yalnız görsel alanları (img, galeri) güncellenir (sonradan hazırlanan görseller); fiyat, stok vb. korunur
        GAL = {s: (YENI[s]['img'], YENI[s]['galeri']) for s in onceki if (K[s].get('img'), K[s].get('galeri')) != (YENI[s]['img'], YENI[s]['galeri'])}
        for s in onceki: del YENI[s]
        print('görseli güncellenecek:', len(GAL), ', '.join(GAL))
        print('önceden yazılmış, atlandı:', len(onceki), '| yazılacak:', len(YENI))
        if not YENI and not GAL: sys.exit('yazılacak yeni ürün ya da görsel yok')
        var_slug = [s for s in YENI if s in K or s in temel]
        if var_slug: sys.exit('bu adresle ürün zaten var: ' + ', '.join(var_slug))
        adlar = {norm(c.get('ad')) for c in K.values() if isinstance(c, dict) and c.get('ad')} | {norm(u[0]) for u in temel.values()}
        ayni_ad = [s for s, C in YENI.items() if norm(C['ad']) in adlar]
        if ayni_ad: sys.exit('aynı adla ürün var: ' + ', '.join(ayni_ad))
        kod = kv_kodlari(K) | kimlik_kodlari()
        cak = [C['sku'] for C in YENI.values() if C['sku'].upper() in kod]
        if cak: sys.exit('SKU çakışması: ' + ', '.join(cak))
        simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
        K2 = json.loads(json.dumps(K))
        for s, C in YENI.items(): K2[s] = {**C, 'guncelleme': simdi}
        for s, (im, ga) in GAL.items(): K2[s]['img'] = im; K2[s]['galeri'] = ga; K2[s]['guncelleme'] = simdi
        dis = lambda C: {k: v for k, v in C.items() if k not in ('img', 'galeri', 'guncelleme')}
        assert set(K2) - set(K) == set(YENI) and all(K2[k] == K[k] if k not in GAL else dis(K2[k]) == dis(K[k]) for k in K), 'diğer ürünler değişti'
        E.istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
        for i in range(8):
            G = json.loads(E.istek('GET', '/values/katalog'))
            if G == K2: break
            time.sleep(10)
        assert G == K2, 'okunan katalog yazılanla aynı değil'
        print('KV katalog yazıldı:', len(YENI), 'ürün;', len(G), 'kayıt')
    finally:
        os.rmdir(KILIT); print('kilit kaldırıldı')
