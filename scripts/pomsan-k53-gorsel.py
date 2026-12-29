#!/usr/bin/env python3
# Pomsan 2 Lt Basınçlı İlaçlama Pompası (K-53) görselleri: sahibinin gönderdiği iki ürün fotoğrafı (ön ve arka, Aralık 2026; 1254 px kare, beyaz zemin).
# Fotoğraflar kırpılmaz, içerikleri değiştirilmez (etiketteki yazılar ürünün kendi etiketidir); kare değilse beyaz zeminle kareye tamamlanır.
# 360/540/720/1080 boyutları gunomac-tirpan-gorsel.py kuralıyla (Lanczos, WEBP kalite 64, method 6) tohumexpress.com/g/<KLASOR>/<slug>[-2]/
# deposuna 29 Aralık 2026'da yüklendi. Konteyner yeniden başlayınca 1254 px kaynaklar kayboldu; depodaki kaynak kopyalar
# (veri/tohumexpress/gorsel/<KLASOR>/<slug>[-2].webp) bu yüklenmiş image_1080.webp dosyalarından geri alındı.
#   python3 scripts/pomsan-k53-gorsel.py [--kaynak ön.webp arka.webp] [--yukle] [--ikas <klasör>]   # --ikas: 0.jpg (ön), 1.jpg (arka)
import io, os, sys, tempfile, urllib.request
from PIL import Image
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SLUG = 'pomsan-2-lt-basincli-ilaclama-pompasi-k-53'
KLASOR = '31bb53f8-0891-5f95-869f-fc3c7c4cd54f'   # bu ürünün görsel klasörü (sabit; uuid5 URL 'hasturk:gorsel:pomsan-k53')
UA = {'User-Agent': 'te-gorsel-yukle'}
YOLLAR = [KLASOR + '/' + SLUG, KLASOR + '/' + SLUG + '-2']

def kare(im):
    im = im.convert('RGB'); n = max(im.size)
    if im.width == im.height: return im
    z = Image.new('RGB', (n, n), (255, 255, 255)); z.paste(im, ((n - im.width) // 2, (n - im.height) // 2)); return z

kaynak = sys.argv[sys.argv.index('--kaynak') + 1:sys.argv.index('--kaynak') + 3] if '--kaynak' in sys.argv else None
ikas = sys.argv[sys.argv.index('--ikas') + 1] if '--ikas' in sys.argv else None
if ikas: os.makedirs(ikas, exist_ok=True)
anahtar = None
if '--yukle' in sys.argv:
    anahtar = os.environ.get('GORSEL_YUKLE') or open(os.path.join(tempfile.gettempdir(), 'te-gorsel-anahtar.txt')).read().strip()
for i, yol in enumerate(YOLLAR):
    hedef = os.path.join(KOK, 'veri/tohumexpress/gorsel', yol + '.webp')
    if kaynak:
        im = kare(Image.open(kaynak[i])); os.makedirs(os.path.dirname(hedef), exist_ok=True); im.save(hedef, 'WEBP', quality=86, method=6)
    if not os.path.exists(hedef):
        ham = urllib.request.urlopen(urllib.request.Request('https://tohumexpress.com/g/' + yol + '/image_1080.webp', headers=UA), timeout=60).read()
        os.makedirs(os.path.dirname(hedef), exist_ok=True); open(hedef, 'wb').write(ham)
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
