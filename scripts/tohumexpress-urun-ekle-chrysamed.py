#!/usr/bin/env python3
# Yeni ürünler (Tohum Express): Chrysamed halk sağlığı ürünlerinden katalogda olmayanlar (toplu). Kayıtlar
# scripts/tohumexpress-urun-ekle-chrysamed.mjs ile panelin "Yeni ürün" koduyla oluşturulur. Yöntem osmocote/yasemin
# betikleriyle aynı, çok ürüne genelleştirildi:
#   --gorsel <klasör>: kaynak görselleri (<kaynak-adres>-<sıra>.jpg) webp'ye çevirip
#       veri/tohumexpress/gorsel/<KLASOR>/<adres>[-n].webp olarak yazar (ham indirmeler depoya girmez).
#   (her zaman) veri/tohumexpress/yeni-urunler-site.json satırları (stok 0 → stokta değil); ardından tohumexpress-urunbul-veri.py
#   --kv: kilit (mkdir, atomik; başka iş katalog yazarken bekler) → KV "katalog" yedeği "katalog-yedek-chrysamed-oncesi"
#       (okunup doğrulanır) → adres, ad, SKU ve barkod çakışma denetimi → tek yazım → diğer ürünlerin hiçbir alanının
#       değişmediği ve okunan kataloğun yazılanla aynı olduğu denetlenir → kilit kaldırılır.
#   KATALOG_KILIT=<kilit klasörü> CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-chrysamed.py [--gorsel <klasör>] [--kv]
import importlib.util, json, os, re, subprocess, sys, tempfile, time, unicodedata, urllib.error
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
YEDEK = 'katalog-yedek-chrysamed-oncesi'
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock')
KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942'

with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'kayit.json')
    subprocess.run(['node', os.path.join(KOK, 'scripts/tohumexpress-urun-ekle-chrysamed.mjs'), f], check=True)
    CIKTI = json.load(open(f, encoding='utf-8'))
YENI = {s: x['kayit'] for s, x in CIKTI.items()}

# Kayıt denetimi: meta uzunlukları, stok 0 + aktif, fiyat, kimlikler
SKU = []
for s, C in YENI.items():
    assert len(C['metab']) <= 60, (s, len(C['metab']))
    assert 140 <= len(C['meta']) <= 160, (s, len(C['meta']))
    assert C['aktif'] is True and C['stok'] == 0 and C['fiyat'] > 0 and C['eski'] is None, s
    assert C['kategori'] == 'hasere' and C['kdv'] == 20 and C['marka'] == 'Chrysamed', s
    assert re.fullmatch(r'[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}', C['id']), s
    SKU.append(C['sku'])
assert len(set(SKU)) == len(SKU) == len(YENI)

# Görseller: kaynak jpg → webp (en uzun kenar en çok 1200 px)
if '--gorsel' in sys.argv:
    from PIL import Image
    kay = sys.argv[sys.argv.index('--gorsel') + 1]
    hedef = os.path.join(KOK, 'veri/tohumexpress/gorsel', KLASOR); n = 0
    for s, x in CIKTI.items():
        for i in range(1, x['gorsel'] + 1):
            src = os.path.join(kay, '%s-%d.jpg' % (x['kaynak'], i))
            im = Image.open(src); im.load(); im = im.convert('RGB')
            if max(im.size) > 1200: im.thumbnail((1200, 1200), Image.LANCZOS)
            im.save(os.path.join(hedef, s + ('' if i == 1 else '-%d' % i) + '.webp'), 'WEBP', quality=84, method=6); n += 1
    print('görsel:', n, 'webp yazıldı')
for s, C in YENI.items():
    for g in C['galeri']:
        assert os.path.exists(os.path.join(KOK, 'veri/tohumexpress/gorsel', g.rsplit('/', 1)[0] + '.webp')), 'görsel yok: ' + g

yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
Y = json.load(open(yol, encoding='utf-8'))
for s, C in YENI.items():
    Y[s] = [C['ad'], C['marka'], float(C['fiyat']), None, 0, C['img'], C['alt'][0], 'hasere']
open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
print('yeni-urunler-site.json:', len(YENI), 'satır')

def norm(t):
    t = unicodedata.normalize('NFKD', (t or '').replace('ı', 'i').replace('İ', 'i')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', t).strip()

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
        var_slug = [s for s in YENI if s in K]
        if var_slug: sys.exit('bu adresle ürün zaten var: ' + ', '.join(var_slug))
        adlar = {norm(c.get('ad')): s for s, c in K.items() if isinstance(c, dict)}
        ayni_ad = [s for s, C in YENI.items() if norm(C['ad']) in adlar]
        if ayni_ad: sys.exit('aynı adla ürün var: ' + ', '.join(ayni_ad))
        kod = set()
        for c in K.values():
            if not isinstance(c, dict): continue
            kod |= {(c.get('sku') or '').upper(), (c.get('barkod') or '').upper()}
            for x in c.get('secenekler') or []: kod |= {(x.get('sku') or '').upper(), (x.get('barkod') or '').upper()}
        kod.discard('')
        metin = json.dumps(json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8')), ensure_ascii=False).upper()
        cak = [x for x in SKU if x.upper() in kod or '"' + x.upper() + '"' in metin]
        if cak: sys.exit('SKU çakışması: ' + ', '.join(cak))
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
