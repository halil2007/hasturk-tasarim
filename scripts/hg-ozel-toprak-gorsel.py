#!/usr/bin/env python3
# Yeni HG özel toprağı görseli: veri/tohumexpress/yeni-topraklar/<slug>/kaynak.webp (sahibinin paket görseli, olduğu gibi; HG toprakları 1254×1254)
# → veri/tohumexpress/gorsel/953a2786-…/<slug>.webp olarak saklanır; 360/540/720/1080 boyutları yayın betiğinin kuralıyla
# (tohumexpress-taslak-yayinla.py _boyutla; Lanczos, WEBP kalite 64, method 6) üretilip yalnız bu dosyalar tohumexpress.com/g/ deposuna yüklenir
# ve geri okunur. Yöntem scripts/cocopeat-palet-gorsel.py ile aynı.
#   python3 scripts/hg-ozel-toprak-gorsel.py <slug>   (anahtar: GORSEL_YUKLE ya da tohumexpress-gorsel-yukle.py'nin geçici dosyası)
import io, os, shutil, sys, tempfile, urllib.request
from PIL import Image
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SLUG = sys.argv[1]
YOL = '953a2786-2703-4f73-8ce6-cd126f76e942/' + SLUG
PAKET = os.path.join(KOK, 'veri/tohumexpress/yeni-topraklar', SLUG, 'kaynak.webp')
KAYNAK = os.path.join(KOK, 'veri/tohumexpress/gorsel', YOL + '.webp')
if not os.path.exists(KAYNAK) or open(KAYNAK, 'rb').read() != open(PAKET, 'rb').read(): shutil.copyfile(PAKET, KAYNAK)
a = os.environ.get('GORSEL_YUKLE') or open(os.path.join(tempfile.gettempdir(), 'te-gorsel-anahtar.txt')).read().strip()
im = Image.open(KAYNAK); im.load(); im = im.convert('RGB'); d = tempfile.mkdtemp()
for n in (360, 540, 720, 1080):
    f = os.path.join(d, '%d.webp' % n)
    im.resize((n, round(im.height * n / im.width)), Image.LANCZOS).save(f, 'WEBP', quality=64, method=6)
    y = '%s/image_%d.webp' % (YOL, n)
    q = urllib.request.Request('https://tohumexpress.com/api/gorsel?y=' + urllib.request.quote(y), data=open(f, 'rb').read(), method='PUT', headers={'x-yukle': a, 'User-Agent': 'te-gorsel-yukle'})
    print(y, urllib.request.urlopen(q, timeout=120).read().decode())
    r = urllib.request.urlopen(urllib.request.Request('https://tohumexpress.com/g/' + y, headers={'User-Agent': 'te-gorsel-yukle'}), timeout=60).read()
    assert Image.open(io.BytesIO(r)).size == (n, n), y
print('görseller yayında:', SLUG)
