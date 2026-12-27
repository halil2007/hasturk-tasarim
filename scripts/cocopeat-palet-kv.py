#!/usr/bin/env python3
# Toptan Cocopeat Palet 1,1 Ton: Tohum Express (te) ve Toprak Karışımları (tk) KV kataloglarına yeni ürün (sahibinin onayıyla, Aralık 2026).
# Kayıt scripts/cocopeat-palet-te.mjs ile panelin "Yeni ürün" koduyla oluşturulur; her site kendi metniyle (veri/tohumexpress/cocopeat-palet.json).
# Fiyat: 1500 USD KDV hariç × TCMB döviz satış kuru × 1,20 KDV, tam TL'ye yuvarlanır (kur argümanla verilir, ör. 25.12.2026 bülteni 51,5492).
# Kur endeksli fiyat uygulaması açılır (yalnız bu ürünün döviz girdisi var; başka ürünün fiyatı değişmez): app:kur (USD, döviz satış, her yeni
# bültende), kur-fiyat { slug: 1800 USD KDV dahil, tam TL'ye yakın yuvarlama }, kur-uygulanan (bu bülten). Böylece TL fiyat kurla güncellenir.
# Adımlar: kilit → katalog yedeği (katalog-yedek-cocopeat-palet-oncesi) → adres/ad/SKU denetimi → tek yazım → urunbul-canli silinir
# (katalogYaz ile aynı) → doğrulama.
#   KATALOG_KILIT=<klasör> python3 scripts/cocopeat-palet-kv.py <te|tk> <usd_kur> <bülten tarihi YYYY-MM-DD> <bülten no> [--kv]
import json, os, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
NS = {'te': 'bbb7fc66714d485d868ba1fcfde25a30', 'tk': '988168cafa494e919f76280adfa6965f'}
site, kur, tarih, bulten = sys.argv[1], float(sys.argv[2]), sys.argv[3], sys.argv[4]
D = json.load(open(os.path.join(KOK, 'veri/tohumexpress/cocopeat-palet.json'), encoding='utf-8'))
SLUG, USD_DAHIL = D['slug'], D['usd_kdv_haric'] * (1 + D['kdv'] / 100)
FIYAT = round(USD_DAHIL * kur)
YEDEK = 'katalog-yedek-cocopeat-palet-oncesi'
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock' if site == 'te' else 'katalog-tk.lock')
API = 'https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/namespaces/%s' % (HESAP, NS[site])
def istek(yontem, yol, veri=None):
    q = urllib.request.Request(API + yol, data=veri, method=yontem, headers={'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'})
    with urllib.request.urlopen(q, timeout=120) as r: return r.read()
def al(k):
    try: return json.loads(istek('GET', '/values/' + urllib.parse.quote(k, safe='')))
    except urllib.error.HTTPError as h:
        if h.code == 404: return None
        raise
koy = lambda k, v: istek('PUT', '/values/' + urllib.parse.quote(k, safe=''), json.dumps(v, ensure_ascii=False).encode())
norm = lambda s: ' '.join(str(s or '').casefold().split())

with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'k.json')
    subprocess.run(['node', os.path.join(KOK, 'scripts/cocopeat-palet-te.mjs'), site, str(FIYAT), f], check=True)
    C = json.load(open(f, encoding='utf-8'))
assert C['fiyat'] == FIYAT and C['stok'] == D['stok'] and C['kdv'] == 20 and C['aktif'] is True and C['aciklama'] == D[site]['aciklama']
print('%s: %s | fiyat %d TL (1500 USD × %.4f × 1,20) | stok %d' % (site, SLUG, FIYAT, kur, C['stok']))
if '--kv' not in sys.argv: sys.exit(0)

for i in range(120):
    try: os.mkdir(KILIT); break
    except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
else: sys.exit('kilit alınamadı')
try:
    ham = istek('GET', '/values/katalog'); K = json.loads(ham)
    if al(YEDEK) is None: istek('PUT', '/values/' + YEDEK, ham)
    for i in range(8):
        Y = al(YEDEK)
        if Y is not None and (SLUG in K or Y == K): break
        time.sleep(10)
    else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
    print('yedek:', YEDEK, len(Y), 'kayıt')
    if SLUG in K: sys.exit('bu adresle ürün zaten var: ' + SLUG)
    if any(isinstance(c, dict) and norm(c.get('ad')) == norm(C['ad']) for c in K.values()): sys.exit('aynı adla ürün var')
    kod = {str(c.get('sku') or '').upper() for c in K.values() if isinstance(c, dict)} | {str(s.get('sku') or '').upper() for c in K.values() if isinstance(c, dict) for s in (c.get('secenekler') or [])}
    if C['sku'].upper() in kod: sys.exit('SKU çakışması: ' + C['sku'])
    simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
    K2 = json.loads(json.dumps(K)); K2[SLUG] = {**C, 'guncelleme': simdi}
    assert set(K2) - set(K) == {SLUG} and all(K2[k] == K[k] for k in K), 'diğer ürünler değişti'
    istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
    try: istek('DELETE', '/values/urunbul-canli')   # katalogYaz ile aynı: Ürün Bul canlı görüntüsü yenilensin
    except urllib.error.HTTPError as h:
        if h.code != 404: raise
    for i in range(8):
        G = json.loads(istek('GET', '/values/katalog'))
        if G == K2: break
        time.sleep(10)
    assert G == K2, 'okunan katalog yazılanla aynı değil'
    print('katalog yazıldı:', len(G), 'kayıt')
finally:
    os.rmdir(KILIT)

# Kur endeksli fiyat: yalnız bu ürün
F = al('kur-fiyat') or {}
assert not (set(F) - {SLUG}), 'kur-fiyat içinde başka ürün var: elle bakılmalı'
kural = {'yuvarla': 'tam', 'yuvarla_yon': 'yakin'}
e = {'para': 'USD', 'fiyat': USD_DAHIL, 'kural': kural, 'uygulandi': simdi}
e['girdi'] = '/'.join(['USD', ('%g' % USD_DAHIL), '', json.dumps(kural, separators=(',', ':'))])
F[SLUG] = e; koy('kur-fiyat', F)
A = al('app:kur') or {}
A.update({'aktif': True, 'kurulu': A.get('kurulu') or simdi, 'ozellik': {'goster': False, 'onay': True, 'gecmis': True},
          'kaynak': {'tur': 'fs', 'paralar': ['USD'], 'sabit': {}}, 'guncelle': {'mod': 'bulten', 'saat': 16, 'gun': 1}})
koy('app:kur', A)
if not al('kur-uygulanan'): koy('kur-uygulanan', {'tarih': tarih, 'bulten': bulten, 'kurlar': {'USD': kur}, 't': simdi, 'kaynak': 'elle'})
print('kur uygulaması açık; kur-fiyat:', list(F))
