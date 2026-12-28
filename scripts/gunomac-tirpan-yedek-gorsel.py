#!/usr/bin/env python3
# Gunomac Akülü Tırpan yedek parçaları (şarj adaptörü, batarya) görselleri: Gunomac'ın kendi ürün fotoğrafları (sahibinin izniyle,
# olduğu gibi). Fotoğraflar 2560×1920; ürün ortada olduğundan ortadan 1920×1920 kare kesilip
# veri/tohumexpress/gunomac-tirpan-yedek/<ad>.webp olarak saklanır. Bu betik onları veri/tohumexpress/gorsel/953a2786-…/ altına kopyalar,
# 360/540/720/1080 boyutlarını hg-ozel-toprak-gorsel.py ile aynı kuralla (Lanczos, WEBP kalite 64, method 6) tohumexpress.com/g/ deposuna yükler
# ve geri okur. Anahtar: GORSEL_YUKLE ya da tohumexpress-gorsel-yukle.py'nin geçici dosyası.
#   python3 scripts/gunomac-tirpan-yedek-gorsel.py
import io, os, shutil, tempfile, urllib.request
from PIL import Image
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942/'
ADLAR = ['gunomac-akulu-tirpan-sarj-adaptoru', 'gunomac-akulu-tirpan-bataryasi', 'gunomac-akulu-tirpan-bataryasi-2']
a = os.environ.get('GORSEL_YUKLE') or open(os.path.join(tempfile.gettempdir(), 'te-gorsel-anahtar.txt')).read().strip()
for ad in ADLAR:
    PAKET = os.path.join(KOK, 'veri/tohumexpress/gunomac-tirpan-yedek', ad + '.webp')
    KAYNAK = os.path.join(KOK, 'veri/tohumexpress/gorsel', KLASOR + ad + '.webp')
    if not os.path.exists(KAYNAK) or open(KAYNAK, 'rb').read() != open(PAKET, 'rb').read(): shutil.copyfile(PAKET, KAYNAK)
    im = Image.open(KAYNAK); im.load(); im = im.convert('RGB'); d = tempfile.mkdtemp()
    assert im.width == im.height, ad
    for n in (360, 540, 720, 1080):
        f = os.path.join(d, '%d.webp' % n)
        im.resize((n, n), Image.LANCZOS).save(f, 'WEBP', quality=64, method=6)
        y = '%s%s/image_%d.webp' % (KLASOR, ad, n)
        q = urllib.request.Request('https://tohumexpress.com/api/gorsel?y=' + urllib.request.quote(y), data=open(f, 'rb').read(), method='PUT', headers={'x-yukle': a, 'User-Agent': 'te-gorsel-yukle'})
        print(y, urllib.request.urlopen(q, timeout=120).read().decode())
        r = urllib.request.urlopen(urllib.request.Request('https://tohumexpress.com/g/' + y, headers={'User-Agent': 'te-gorsel-yukle'}), timeout=60).read()
        assert Image.open(io.BytesIO(r)).size == (n, n), y
print('görseller yayında:', ', '.join(ADLAR))
