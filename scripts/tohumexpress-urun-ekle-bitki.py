#!/usr/bin/env python3
# DEVRE DIŞI (kullanıcı isteği, 28 Aralık 2026): bitkim.com ürünleri tüm mağazalardan kaldırıldı, bir daha eklenmez.
# Veri dosyası boşaltıldı; betik çalıştırılınca hemen çıkar. (Aşağıdaki yardımcılar tohumexpress-urun-ekle-umut.py'de kullanılıyor.)
# Yeni ürünler (Tohum Express): Canlı Bitkiler (tedarikçi bitkim.com; fiyat tedarikçi müşteri fiyatı × 1,20; Aralık 2026).
# Kayıtlar scripts/tohumexpress-urun-ekle-bitki.mjs ile panelin "Yeni ürün" koduyla oluşturulur (yöntem fide-hf betiğiyle aynı).
# Veri: veri/tohumexpress/bitki-urunler.json; görseller veri/tohumexpress/gorsel/<KLASOR>/<adres>[-n].webp (kare, beyaz kenarsız
# dolgu); seçenek görseli kendi ürününün galerisinden. KDV %20, aktif; stok tedarikçi sayfasındaki seçenek stoğu.
#   --kv: kilit → KV "katalog" yedeği "katalog-yedek-bitki-oncesi" → adres/ad/SKU/barkod çakışma denetimi → tek yazım → doğrulama.
#   KATALOG_KILIT=<kilit klasörü> CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-bitki.py [--kv]
import glob, importlib.util, json, os, re, subprocess, sys, tempfile, time, unicodedata, urllib.error
if __name__ == '__main__': sys.exit('bitkim.com ürün ekleme kapalı: ürünler 28 Aralık 2026\'da kaldırıldı')
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
YEDEK = 'katalog-yedek-bitki-oncesi'
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock')


def norm(t):
    t = unicodedata.normalize('NFKD', (t or '').replace('ı', 'i').replace('İ', 'i')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', t).strip()


def kimlik_kodlari():
    """urun-kimlik.json'daki (temel katalog) tüm SKU ve barkodlar, büyük harf."""
    kod = set()
    for v in json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8')).values():
        kod |= {(v.get('sku') or '').upper(), (v.get('barkod') or '').upper()}
    kod.discard(''); return kod


def kv_kodlari(K):
    kod = set()
    for c in K.values():
        if not isinstance(c, dict): continue
        kod |= {(c.get('sku') or '').upper(), (c.get('barkod') or '').upper()}
        for x in c.get('secenekler') or []: kod |= {(x.get('sku') or '').upper(), (x.get('barkod') or '').upper()}
    kod.discard(''); return kod


def temel_adresler():
    s = importlib.util.spec_from_file_location('ty', os.path.join(KOK, 'scripts/tohumexpress-taslak-yayinla.py')); T = importlib.util.module_from_spec(s); s.loader.exec_module(T)
    return T.temel()['urun']



with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'kayit.json')
    subprocess.run(['node', os.path.join(KOK, 'scripts/tohumexpress-urun-ekle-bitki.mjs'), f], check=True)
    CIKTI = json.load(open(f, encoding='utf-8'))
YENI = {s: x['kayit'] for s, x in CIKTI.items()}

SKU, BAR = [], []
KDIR = os.path.join(KOK, 'veri/tohumexpress/gorsel')
for s, C in YENI.items():
    assert len(C['metab']) <= 60, (s, len(C['metab']))
    assert 120 <= len(C['meta']) <= 165, (s, len(C['meta']))
    assert not re.search(r'\bHG\b', C['metab'] + ' ' + C['meta']), s
    assert C['aktif'] is True and C['kdv'] == 20 and C.get('alt') and C['kategori'] == 'bitki' and C.get('kaynak', '').startswith('https://bitkim.com/'), s
    assert 'bitkim' not in (C['aciklama'] + C['meta'] + C['metab'] + C['ad']).lower() and 'style=' not in C['aciklama'], s
    assert re.fullmatch(r'[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}', C['urun_id']), s
    for x in C.get('secenekler') or [C]:
        assert x['fiyat'] > 0 and x.get('eski') is None and x['stok'] is not None, s
        if x.get('sku'): SKU.append(x['sku'])
        if x.get('barkod'): BAR.append(x['barkod'])
        if x.get('img'): assert os.path.exists(os.path.join(KDIR, x['img'].rsplit('/', 1)[0] + '.webp')), 'görsel yok: ' + x['img']
    for g in C['galeri']:
        assert os.path.exists(os.path.join(KDIR, g.rsplit('/', 1)[0] + '.webp')), 'görsel yok: ' + g
assert len(set(SKU)) == len(SKU), [x for x in SKU if SKU.count(x) > 1]
assert len(set(BAR)) == len(BAR), [x for x in BAR if BAR.count(x) > 1]
print('kayıt:', len(YENI), 'ürün;', sum(len(C.get('secenekler') or []) for C in YENI.values()), 'seçenek;', len(SKU), 'SKU,', len(BAR), 'barkod')

yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
Y = json.load(open(yol, encoding='utf-8'))
for s, C in YENI.items():
    var = any((x['stok'] or 0) > 0 for x in (C.get('secenekler') or [C]))
    Y[s] = [C['ad'], C['marka'], float(C['fiyat']), None, 1 if var else 0, C['img'], (C.get('alt') or [None])[0], C['kategori']]
open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
print('yeni-urunler-site.json:', len(YENI), 'satır')

if '--kv-aciklama' in sys.argv:
    # Yayındaki bitki ürünlerinde yalnız açıklama alanı güncellenir (ör. saksı çapı tedarikçi açıklamasındaki değere çekildi);
    # fiyat, stok, seçenek ve panelde yapılmış diğer düzenlemeler korunur. Liste: argv'de --liste=<json dosyası> (adres listesi).
    LISTE = json.load(open([a[8:] for a in sys.argv if a.startswith('--liste=')][0]))
    for i in range(120):
        try: os.mkdir(KILIT); break
        except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
    else: sys.exit('kilit alınamadı: ' + KILIT)
    try:
        ham = E.istek('GET', '/values/katalog'); K = json.loads(ham)
        YD = 'katalog-yedek-bitki-aciklama'
        E.istek('PUT', '/values/' + YD, ham)
        for i in range(8):
            try:
                if json.loads(E.istek('GET', '/values/' + YD)) == K: break
            except urllib.error.HTTPError as h:
                if h.code != 404: raise
            time.sleep(10)
        else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
        DEG = [s for s in LISTE if s in YENI and isinstance(K.get(s), dict) and K[s].get('urun_id') == YENI[s]['urun_id'] and K[s].get('aciklama') != YENI[s]['aciklama']]
        print('açıklaması değişecek:', len(DEG), '/', len(LISTE))
        if not DEG: sys.exit('değişecek ürün yok')
        simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
        K2 = json.loads(json.dumps(K))
        for s in DEG: K2[s]['aciklama'] = YENI[s]['aciklama']; K2[s]['guncelleme'] = simdi
        assert all(K2[k] == K[k] for k in K if k not in DEG) and set(K2) == set(K), 'diğer ürünler değişti'
        E.istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
        for i in range(8):
            G = json.loads(E.istek('GET', '/values/katalog'))
            if all(G[s]['aciklama'] == K2[s]['aciklama'] for s in DEG): break
            time.sleep(10)
        assert all(G[s]['aciklama'] == K2[s]['aciklama'] for s in DEG), 'okunan katalog yazılanla aynı değil'
        print('KV açıklamalar güncellendi:', len(DEG), 'ürün')
    finally:
        os.rmdir(KILIT); print('kilit kaldırıldı')

if '--kv-secenek' in sys.argv:
    # Yayındaki bitki ürünlerinde seçenek listesi kaynaktan eksik çekildiyse (tek gruplu ürünler) yalnız seçenek alanları güncellenir;
    # ad, açıklama, kategori ve panelde yapılmış diğer düzenlemeler korunur.
    for i in range(120):
        try: os.mkdir(KILIT); break
        except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
    else: sys.exit('kilit alınamadı: ' + KILIT)
    try:
        ham = E.istek('GET', '/values/katalog'); K = json.loads(ham)
        YD = 'katalog-yedek-bitki-secenek'
        E.istek('PUT', '/values/' + YD, ham)
        for i in range(8):
            try:
                if json.loads(E.istek('GET', '/values/' + YD)) == K: break
            except urllib.error.HTTPError as h:
                if h.code != 404: raise
            time.sleep(10)
        else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
        DEG = [s for s, C in YENI.items() if isinstance(K.get(s), dict) and K[s].get('urun_id') == C['urun_id'] and C.get('secenekler')
               and [x['deger'] for x in K[s].get('secenekler') or []] != [x['deger'] for x in C['secenekler']]]
        print('seçenekleri değişecek:', DEG)
        if not DEG: sys.exit('değişecek ürün yok')
        kod = set()
        for s2, c in K.items():
            if s2 in DEG or not isinstance(c, dict): continue
            for x in [c] + (c.get('secenekler') or []):
                for k in ('sku', 'barkod'):
                    if x.get(k): kod.add(str(x[k]).upper())
        cak = [x.get(k) for s in DEG for x in YENI[s]['secenekler'] for k in ('sku', 'barkod') if x.get(k) and str(x[k]).upper() in kod]
        if cak: sys.exit('SKU/barkod çakışması: ' + ', '.join(cak))
        simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
        K2 = json.loads(json.dumps(K))
        for s in DEG:
            C = YENI[s]
            for k in ('secenekler', 'secenekTip', 'fiyat', 'stok', 'sku', 'barkod'):
                if k in C: K2[s][k] = C[k]
                else: K2[s].pop(k, None)
            K2[s]['guncelleme'] = simdi
        assert all(K2[k] == K[k] for k in K if k not in DEG) and set(K2) == set(K), 'diğer ürünler değişti'
        E.istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
        for i in range(8):
            G = json.loads(E.istek('GET', '/values/katalog'))
            if G == K2: break
            time.sleep(10)
        assert G == K2, 'okunan katalog yazılanla aynı değil'
        print('KV seçenekler güncellendi:', len(DEG), 'ürün')
    finally:
        os.rmdir(KILIT); print('kilit kaldırıldı')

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
        # Aktarım partiler hâlinde yapılır: önceki partide yazılmış bitki kayıtları atlanır (üzerine yazılmaz).
        onceki = [s for s in YENI if isinstance(K.get(s), dict) and K[s].get('urun_id') == YENI[s]['urun_id']]
        for s in onceki: del YENI[s]
        print('önceki partide yazılmış, atlandı:', len(onceki), '| bu partide yazılacak:', len(YENI))
        if not YENI: sys.exit('yazılacak yeni ürün yok')
        SKU = [x for C in YENI.values() for x in [y.get('sku') for y in (C.get('secenekler') or [C])] if x]
        BAR = [x for C in YENI.values() for x in [y.get('barkod') for y in (C.get('secenekler') or [C])] if x]
        var_slug = [s for s in YENI if s in K or s in temel]
        if var_slug: sys.exit('bu adresle ürün zaten var: ' + ', '.join(var_slug))
        adlar = {norm(c.get('ad')) for c in K.values() if isinstance(c, dict) and c.get('ad')} | {norm(u[0]) for u in temel.values()}
        ayni_ad = [s for s, C in YENI.items() if norm(C['ad']) in adlar]
        if ayni_ad: sys.exit('aynı adla ürün var: ' + ', '.join(ayni_ad))
        kod = kv_kodlari(K) | kimlik_kodlari()
        cak = [x for x in SKU + BAR if x.upper() in kod]
        if cak: sys.exit('SKU/barkod çakışması: ' + ', '.join(cak))
        simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
        K2 = json.loads(json.dumps(K))
        for s, C in YENI.items(): K2[s] = {**C, 'guncelleme': simdi}
        assert set(K2) - set(K) == set(YENI) and all(K2[k] == K[k] for k in K), 'diğer ürünler değişti'
        E.istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
        for i in range(8):
            G = json.loads(E.istek('GET', '/values/katalog'))
            if all(s in G for s in YENI): break
            time.sleep(10)
        assert G == K2, 'okunan katalog yazılanla aynı değil'
        print('KV katalog yazıldı:', len(YENI), 'ürün;', len(G), 'kayıt')
    finally:
        os.rmdir(KILIT); print('kilit kaldırıldı')
