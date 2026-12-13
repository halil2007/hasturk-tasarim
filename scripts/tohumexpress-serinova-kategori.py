#!/usr/bin/env python3
# Serinova ürünlerinin alt kategorisini veri/tohumexpress/serinova-urunler.json'daki ALT değerine eşitler (KV "katalog").
# Alt kategori, tedarikçinin her ürün için verdiği kullanım alanına göre seçilir (yalnız iç mekân → İç Mekân Saksıları vb.).
# Yalnız "alt" alanı değişir; kilit → yedek "katalog-yedek-serinova-kategori" → yazım → doğrulama.
#   KATALOG_KILIT=<kilit> CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-serinova-kategori.py
import importlib.util, json, os, sys, tempfile, time
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock')
U = {u['S']: u['ALT'] for u in json.load(open(os.path.join(KOK, 'veri/tohumexpress/serinova-urunler.json'), encoding='utf-8'))}
for i in range(120):
    try: os.mkdir(KILIT); break
    except FileExistsError: time.sleep(15)
else: sys.exit('kilit alınamadı')
try:
    ham = E.istek('GET', '/values/katalog'); K = json.loads(ham)
    E.istek('PUT', '/values/katalog-yedek-serinova-kategori', ham)
    simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z'); n = 0
    for s, alt in U.items():
        c = K.get(s)
        if not isinstance(c, dict) or c.get('marka') not in ('Serinova', 'Dr. Plant'): continue
        if c.get('alt') != alt: c['alt'] = alt; c['guncelleme'] = simdi; n += 1
    if n: E.istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode())
    for i in range(8):
        G = json.loads(E.istek('GET', '/values/katalog'))
        if all(G[s].get('alt') == U[s] for s in U if s in G): break
        time.sleep(10)
    print('alt kategorisi değişen:', n)
finally:
    os.rmdir(KILIT)
