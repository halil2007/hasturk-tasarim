#!/usr/bin/env python3
# DEVRE DIŞI (28 Aralık 2026): bitkim.com ürünleri kaldırıldı; "bitkim" deposu kapatıldı (aktif/satış kapalı, geçmiş kayıtlar için duruyor).
# bitkim.com deposu (Aralık 2026): "bitkim" adlı sanal depo açılır; Bitkiler kategorisindeki bitkim.com kaynaklı tüm ürünlerin
# (SKU BK + 10 onaltılık) stoğu bu depoya taşınır. Toplam stok değişmez, katalog yazılmaz; yalnız "depolar", "depo-stok" ve
# "depo-hareket" güncellenir. Önce üçünün yedeği alınır. Kuru çalıştırma varsayılan; --kv ile yazar.
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-bitkim-depo.py [--kv]
import importlib.util, json, os, re, sys, time, uuid
sys.exit('bitkim.com deposu kapalı: ürünler 28 Aralık 2026\'da kaldırıldı')
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
BK = re.compile(r'^BK[0-9A-F]{10}$')
oku = lambda k: json.loads(E.istek('GET', '/values/' + k))
K = oku('katalog'); L = oku('depolar'); D = oku('depo-stok'); H = oku('depo-hareket')
simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
S = {}
for slug, c in K.items():
    if not isinstance(c, dict) or not str(c.get('kaynak', '')).startswith('https://bitkim.com/'): continue
    if c.get('secenekler'):
        for x in c['secenekler']:
            assert BK.match(x.get('sku') or ''), (slug, x.get('sku')); S[slug + '|' + x['deger']] = int(x.get('stok') or 0)
    else:
        assert BK.match(c.get('sku') or ''), (slug, c.get('sku')); S[slug] = int(c.get('stok') or 0)
print('bitkim anahtarı:', len(S), 'toplam stok:', sum(S.values()))
if not any(d['id'] == 'bitkim' for d in L):
    L.append({'id': 'bitkim', 'ad': 'bitkim.com', 'kod': 'BITKIM', 'tur': 'sanal', 'il': '', 'ilce': '', 'adres': '', 'tel': '', 'yetkili': '',
              'not': 'Dropshipping: ürünler bitkim.com tarafından gönderilir. Yalnız panelde görünür.', 'aktif': True, 'satis': True, 'oncelik': 2, 'kargonomi_id': None, 'olustur': simdi})
n = 0
for a, adet in S.items():
    once = D.get(a) or {}
    if once == {'bitkim': adet}: continue
    for dep, v in once.items():
        if dep != 'bitkim' and v: H.insert(0, {'id': 'h' + uuid.uuid4().hex[:10], 't': simdi, 'anahtar': a, 'depo': dep, 'fark': -v, 'sonra': 0, 'tur': 'transfer_cikis', 'not': 'bitkim.com deposuna taşındı'})
    D[a] = {'bitkim': adet}; n += 1
    if adet: H.insert(0, {'id': 'h' + uuid.uuid4().hex[:10], 't': simdi, 'anahtar': a, 'depo': 'bitkim', 'fark': adet, 'sonra': adet, 'tur': 'kurulum', 'not': 'bitkim.com deposu açıldı'})
del H[3000:]
print('değişecek anahtar:', n, '| depolar:', [d['ad'] for d in L])
if '--kv' not in sys.argv: sys.exit('kuru çalıştırma; yazmak için --kv')
for k in ('depolar', 'depo-stok', 'depo-hareket'): E.istek('PUT', '/values/' + k + '-yedek-bitkim-oncesi', E.istek('GET', '/values/' + k))
E.istek('PUT', '/values/depo-stok', json.dumps(D, ensure_ascii=False).encode()); E.istek('PUT', '/values/depo-hareket', json.dumps(H, ensure_ascii=False).encode())
E.istek('PUT', '/values/depolar', json.dumps(L, ensure_ascii=False).encode())
for i in range(8):
    if any(d['id'] == 'bitkim' for d in oku('depolar')) and all(oku('depo-stok').get(a) == {'bitkim': v} for a, v in list(S.items())[:20]): break
    time.sleep(10)
print('yazıldı ve doğrulandı')
