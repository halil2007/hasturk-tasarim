#!/usr/bin/env python3
# Gunomac Akülü Tırpan görselleri (sahibinin izniyle Gunomac'ın kendi 6 ürün fotoğrafı, Aralık 2026).
# Fotoğraflar kırpılmaz, içerikleri değiştirilmez: yalnız beyaz zeminle kareye tamamlanır (TE ürün görselleri karedir).
# Kaynak: veri/tohumexpress/gunomac-akulu-tirpan/metin.json "gorsel" (gunomac.com.tr/wp-content/uploads/2026/12/<ad>).
# Çıktı: veri/tohumexpress/gorsel/<KLASOR>/gunomac-akulu-tirpan[-n].webp (1600 px kaynak) ve ikas için aynı karelerin JPEG'i
# (scratch: --ikas <klasör>). 360/540/720/1080 boyutları hg-ozel-toprak-gorsel.py kuralıyla (Lanczos, WEBP kalite 64, method 6)
# tohumexpress.com/g/ deposuna yüklenip geri okunur.
#   python3 scripts/gunomac-tirpan-gorsel.py [--yukle] [--ikas <klasör>]
import io, json, os, sys, tempfile, urllib.request
from PIL import Image
Image.MAX_IMAGE_PIXELS = 60_000_000
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = json.load(open(os.path.join(KOK, 'veri/tohumexpress/gunomac-akulu-tirpan/metin.json'), encoding='utf-8'))
SLUG = D['slug']
KLASOR = '5c0b6a1e-7d3f-5e2a-9b41-6f0c2d8e3a17'   # bu ürünün görsel klasörü (sabit)
UA = {'User-Agent': 'te-gorsel-yukle'}
yollar = [KLASOR + '/' + SLUG + ('-%d' % (i + 1) if i else '') for i in range(len(D['gorsel']))]

def kare(im):
    im = im.convert('RGB'); n = max(im.size)
    z = Image.new('RGB', (n, n), (255, 255, 255)); z.paste(im, ((n - im.width) // 2, (n - im.height) // 2)); return z

ikas = sys.argv[sys.argv.index('--ikas') + 1] if '--ikas' in sys.argv else None
if ikas: os.makedirs(ikas, exist_ok=True)
anahtar = None
if '--yukle' in sys.argv:
    anahtar = os.environ.get('GORSEL_YUKLE') or open(os.path.join(tempfile.gettempdir(), 'te-gorsel-anahtar.txt')).read().strip()
for i, (ad, yol) in enumerate(zip(D['gorsel'], yollar)):
    hedef = os.path.join(KOK, 'veri/tohumexpress/gorsel', yol + '.webp')
    if not os.path.exists(hedef):
        ham = urllib.request.urlopen(urllib.request.Request('https://gunomac.com.tr/wp-content/uploads/2026/12/' + ad, headers=UA), timeout=120).read()
        im = kare(Image.open(io.BytesIO(ham))); im = im.resize((1600, 1600), Image.LANCZOS)
        os.makedirs(os.path.dirname(hedef), exist_ok=True); im.save(hedef, 'WEBP', quality=86, method=6)
    im = Image.open(hedef); im.load(); im = im.convert('RGB')
    print(yol, im.size)
    if ikas: im.save(os.path.join(ikas, '%d.jpg' % i), 'JPEG', quality=90)
    if not anahtar: continue
    d = tempfile.mkdtemp()
    for n in (360, 540, 720, 1080):
        f = os.path.join(d, '%d.webp' % n); im.resize((n, n), Image.LANCZOS).save(f, 'WEBP', quality=64, method=6)
        y = '%s/image_%d.webp' % (yol, n)
        q = urllib.request.Request('https://tohumexpress.com/api/gorsel?y=' + urllib.request.quote(y), data=open(f, 'rb').read(), method='PUT', headers={'x-yukle': anahtar, **UA})
        print(' ', y, urllib.request.urlopen(q, timeout=120).read().decode()[:80])
        r = urllib.request.urlopen(urllib.request.Request('https://tohumexpress.com/g/' + y, headers=UA), timeout=60).read()
        assert Image.open(io.BytesIO(r)).size == (n, n), y
print('görseller hazır:', SLUG, '(yüklendi)' if anahtar else '')
