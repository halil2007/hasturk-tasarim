#!/usr/bin/env python3
# Yeni HG fideleri ve iki vakumlu üretim saksısı (HGF-0001…, HGVS-09L-50, HGVS-25L-50; Aralık 2026): ürün görselleri.
# Her ürüne TEK görsel (gözle denetlenmiş ana görsel ya da filigransız yedek görsel; diğer görsellerde silik tedarikçi izi kaldığı için
# galeriye eklenmedi). Seçim dosyası çalışma klasöründe tutulur (SKU → kaynak dosya); depoya yalnız sonuç görseli girer.
# Kare 1080×1080, beyaz zemin (kare olmayan görsel ortalanır, küçük görsel Lanczos ile büyütülür), WebP q88:
#   veri/tohumexpress/gorsel/953a2786-2703-4f73-8ce6-cd126f76e942/<adres>.webp
# Yükleme (360/540/720/1080): scripts/tohumexpress-gorsel-yukle.py (yalnız eksik dosyaları gönderir).
#   python3 scripts/fide-fl-gorsel.py <FL çalışma klasörü (plan.json)> <seçim.json>
import json, os, sys
from PIL import Image
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HEDEF = os.path.join(KOK, 'veri/tohumexpress/gorsel/953a2786-2703-4f73-8ce6-cd126f76e942')
IS, SEC = sys.argv[1], json.load(open(sys.argv[2], encoding='utf-8'))
P = {x['sku']: x for x in json.load(open(os.path.join(IS, 'plan.json'), encoding='utf-8'))['yeni']}
n = 0
for sku, kaynak in SEC.items():
    hedef = os.path.join(HEDEF, P[sku]['slug'] + '.webp')
    if os.path.exists(hedef): continue
    im = Image.open(kaynak); im.load()
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA'); z = Image.new('RGB', im.size, (255, 255, 255)); z.paste(im, mask=im.split()[3]); im = z
    else: im = im.convert('RGB')
    k = max(im.size); kare = Image.new('RGB', (k, k), (255, 255, 255)); kare.paste(im, ((k - im.width) // 2, (k - im.height) // 2))
    kare.resize((1080, 1080), Image.LANCZOS).save(hedef, 'WEBP', quality=88, method=6); n += 1
print('yazıldı:', n, '| seçim:', len(SEC))
