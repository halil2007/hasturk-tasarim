#!/usr/bin/env python3
# Yeni ürünler (Tohum Express): HasTürk fide serisinden 15 yeni fide, HF-0046–HF-0060 (Aralık 2026). Kayıtlar
# scripts/tohumexpress-urun-ekle-fide-hf.mjs ile panelin "Yeni ürün" koduyla oluşturulur (yöntem arzuman betiğiyle aynı).
# Veri: veri/tohumexpress/fide-hf-yeni.json (ad, alt kategori, fiyat, SKU, meta, açıklama); görseller
# veri/tohumexpress/gorsel/<KLASOR>/<adres>.webp. Marka HG Fide, kategori fide, stok 50 adet, KDV %20, aktif.
#   --kv: kilit → KV "katalog" yedeği "katalog-yedek-fide-hf-oncesi" → adres/ad/SKU çakışma denetimi → tek yazım → doğrulama.
#   KATALOG_KILIT=<kilit klasörü> CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-fide-hf.py [--kv]
import glob, importlib.util, json, os, re, subprocess, sys, tempfile, time, unicodedata, urllib.error
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
YEDEK = 'katalog-yedek-fide-hf-oncesi'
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
    subprocess.run(['node', os.path.join(KOK, 'scripts/tohumexpress-urun-ekle-fide-hf.mjs'), f], check=True)
    CIKTI = json.load(open(f, encoding='utf-8'))
YENI = {s: x['kayit'] for s, x in CIKTI.items()}

SKU, BAR = [], []
for s, C in YENI.items():
    assert len(C['metab']) <= 60, (s, len(C['metab']))
    assert 140 <= len(C['meta']) <= 160, (s, len(C['meta']))
    assert not re.search(r'\bHG\b', C['metab'] + ' ' + C['meta']), s
    assert C['aktif'] is True and C['stok'] == 50 and C['fiyat'] > 0 and C['eski'] is None, s
    assert C['kategori'] == 'fide' and C['kdv'] == (20 if 'Çiçek Fideleri' in C['alt'] else 1) and C['marka'] == 'HG Fide' and C.get('alt'), s
    assert re.fullmatch(r'HF-00(4[6-9]|5\d|60)', C['sku']) and 'hasturkgubre.com.tr' not in C['aciklama'], s
    assert re.fullmatch(r'[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}', C['id']), s
    if C.get('sku'): SKU.append(C['sku'])
    if C.get('barkod'): BAR.append(C['barkod'])
    for g in C['galeri']:
        assert os.path.exists(os.path.join(KOK, 'veri/tohumexpress/gorsel', g.rsplit('/', 1)[0] + '.webp')), 'görsel yok: ' + g
assert len(set(SKU)) == len(SKU) and len(set(BAR)) == len(BAR)
print('kayıt:', len(YENI), 'ürün;', len(SKU), 'SKU,', len(BAR), 'barkod')

yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
Y = json.load(open(yol, encoding='utf-8'))
for s, C in YENI.items():
    Y[s] = [C['ad'], C['marka'], float(C['fiyat']), None, 1, C['img'], (C.get('alt') or [None])[0], C['kategori']]
open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
print('yeni-urunler-site.json:', len(YENI), 'satır')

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
