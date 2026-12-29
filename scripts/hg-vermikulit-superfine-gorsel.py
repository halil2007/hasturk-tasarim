#!/usr/bin/env python3
# HG Vermikülit Superfine 50/70/100 Lt görselleri (sahibinin görselleri, 29 Aralık 2026; olduğu gibi, 1254×1254):
#   veri/tohumexpress/yeni-topraklar/<slug>/kaynak.webp  (çuval, ana görsel)  → 953a2786-…/<slug>
#   veri/tohumexpress/yeni-topraklar/<slug>/gorunum.webp (yakın görünüm, 2.)  → 953a2786-…/<slug>-gorunum
# veri/tohumexpress/gorsel/ altında saklanır; 360/540/720/1080 boyutları hg-ozel-toprak-gorsel.py kuralıyla (Lanczos, WEBP kalite 64, method 6)
# üretilip tohumexpress.com/g/ deposuna yüklenir ve geri okunur. Yollar yenidir (/g/ önbelleği yola göre kalıcı).
#   python3 scripts/hg-vermikulit-superfine-gorsel.py [slug …]
import importlib.util, io, os, shutil, sys, tempfile, urllib.request
from PIL import Image
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('gy', os.path.join(KOK, 'scripts', 'tohumexpress-gorsel-yukle.py'))
GY = importlib.util.module_from_spec(spec); spec.loader.exec_module(GY)
SLUGLAR = sys.argv[1:] or ['hg-vermikulit-superfine-%d-lt' % n for n in (50, 70, 100)]
GK = '953a2786-2703-4f73-8ce6-cd126f76e942/'
a = GY.anahtar()
for slug in SLUGLAR:
    for dosya, ek in (('kaynak.webp', ''), ('gorunum.webp', '-gorunum')):
        YOL = GK + slug + ek
        PAKET = os.path.join(KOK, 'veri/tohumexpress/yeni-topraklar', slug, dosya)
        KAYNAK = os.path.join(KOK, 'veri/tohumexpress/gorsel', YOL + '.webp')
        if not os.path.exists(KAYNAK) or open(KAYNAK, 'rb').read() != open(PAKET, 'rb').read(): shutil.copyfile(PAKET, KAYNAK)
        im = Image.open(KAYNAK); im.load(); im = im.convert('RGB'); d = tempfile.mkdtemp()
        assert im.size[0] == im.size[1], KAYNAK
        for n in (360, 540, 720, 1080):
            f = os.path.join(d, '%d.webp' % n)
            im.resize((n, n), Image.LANCZOS).save(f, 'WEBP', quality=64, method=6)
            y = '%s/image_%d.webp' % (YOL, n)
            q = urllib.request.Request('https://tohumexpress.com/api/gorsel?y=' + urllib.request.quote(y), data=open(f, 'rb').read(), method='PUT', headers={'x-yukle': a, 'User-Agent': 'te-gorsel-yukle'})
            print(y, urllib.request.urlopen(q, timeout=120).read().decode())
            r = urllib.request.urlopen(urllib.request.Request('https://tohumexpress.com/g/' + y, headers={'User-Agent': 'te-gorsel-yukle'}), timeout=60).read()
            assert Image.open(io.BytesIO(r)).size == (n, n), y
print('görseller yayında')
