#!/usr/bin/env python3
# KV kataloğunda geçici SKU'ları gerçek kodlarla değiştirir (yalnız "sku" alanı; variant_id, fiyat, stok aynı kalır,
# böylece Meta/Google akışındaki g:id = variant_id değişmez). Önce yedek alınır ve doğrulanır; çakışma varsa yazılmaz.
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-sku-degistir.py ESKI=YENI [ESKI=YENI ...] [--kv]
# --kv olmadan yalnız ne değişeceğini gösterir. Örnek:
#   ... tohumexpress-sku-degistir.py HG-HBS-05L=GERCEK1 HG-HBS-10L=GERCEK2 HG-HBS-20L=GERCEK3 HG-HBS-40L=GERCEK4 --kv
import importlib.util, json, os, sys, time
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
ESLE = dict(a.split('=', 1) for a in sys.argv[1:] if '=' in a)
if not ESLE: sys.exit(__doc__ or 'kullanım: ESKI=YENI ... [--kv]')
ham = E.istek('GET', '/values/katalog'); K = json.loads(ham)
var = {(x.get('sku') or '').upper() for c in K.values() if isinstance(c, dict) for x in [c] + (c.get('secenekler') or [])}
cak = [y for y in ESLE.values() if y.upper() in var]
if cak: sys.exit('yeni SKU katalogda zaten var: ' + ', '.join(cak))
K2 = json.loads(ham); bulunan = set()
for s, c in K2.items():
    for x in (c.get('secenekler') or []) if isinstance(c, dict) else []:
        if x.get('sku') in ESLE:
            print(s, x['deger'], x['sku'], '→', ESLE[x['sku']], '(variant_id', x.get('id'), ')'); bulunan.add(x['sku']); x['sku'] = ESLE[x['sku']]
eksik = set(ESLE) - bulunan
if eksik: sys.exit('bulunamayan SKU: ' + ', '.join(sorted(eksik)))
if '--kv' not in sys.argv: sys.exit('deneme; yazmak için --kv ekleyin')
YEDEK = 'katalog-yedek-sku-degistir-' + time.strftime('%Y%m%d%H%M')
E.istek('PUT', '/values/' + YEDEK, ham)
for i in range(8):
    try:
        if json.loads(E.istek('GET', '/values/' + YEDEK)) == K: break
    except Exception: pass
    time.sleep(10)
else: sys.exit('yedek doğrulanamadı; yazılmadı')
E.istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
print('yazıldı; yedek:', YEDEK, '· ardından: CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-taslak-yayinla.py')
