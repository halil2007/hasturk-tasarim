#!/usr/bin/env python3
# Toptan Cocopeat Palet görseli: veri/tohumexpress/gorsel/953a2786-…/toptan-cocopeat-palet-1-1-ton.webp (1600×1600, beyaz zemin;
# sahibinin gönderdiği stüdyo fotoğrafından EDSR ×2 + Lanczos, hafif keskinleştirme, zemin #FFFFFF) → 360/540/720/1080 boyutları
# yayın betiğinin kuralıyla (tohumexpress-taslak-yayinla.py _boyutla) üretilip yalnız bu dosyalar tohumexpress.com/g/ deposuna yüklenir.
#   python3 scripts/cocopeat-palet-gorsel.py      (anahtar: GORSEL_YUKLE ya da tohumexpress-gorsel-yukle.py'nin geçici dosyası)
import os, sys, tempfile, urllib.request
from PIL import Image
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
YOL = '953a2786-2703-4f73-8ce6-cd126f76e942/toptan-cocopeat-palet-1-1-ton'
KAYNAK = os.path.join(KOK, 'veri/tohumexpress/gorsel', YOL + '.webp')
a = os.environ.get('GORSEL_YUKLE') or open(os.path.join(tempfile.gettempdir(), 'te-gorsel-anahtar.txt')).read().strip()
im = Image.open(KAYNAK); im.load(); d = tempfile.mkdtemp()
for n in (360, 540, 720, 1080):
    f = os.path.join(d, '%d.webp' % n)
    im.resize((n, round(im.height * n / im.width)), Image.LANCZOS).save(f, 'WEBP', quality=64, method=6)
    y = '%s/image_%d.webp' % (YOL, n)
    q = urllib.request.Request('https://tohumexpress.com/api/gorsel?y=' + urllib.request.quote(y), data=open(f, 'rb').read(), method='PUT', headers={'x-yukle': a, 'User-Agent': 'te-gorsel-yukle'})
    print(y, urllib.request.urlopen(q, timeout=120).read().decode())
