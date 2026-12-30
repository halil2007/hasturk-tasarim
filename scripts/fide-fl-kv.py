#!/usr/bin/env python3
# Yeni HG fideleri (HGF-…) ve iki vakumlu üretim saksısı (HGVS-09L-50, HGVS-25L-50): Tohum Express (te) ve Toprak Karışımları (tk)
# KV kataloğuna yazım (Aralık 2026, sahibinin isteği). Kayıtlar scripts/fide-fl-te.mjs ile panelin "Yeni ürün" koduyla oluşturulur;
# te ve tk kaydı aynı (kimlik, ad, fiyat, stok, kategori), yalnız açıklama / meta başlık / meta açıklama siteye özel.
# Aynı yazımda fide alt kategori taşıması: KV'deki HF-0046…HF-0049 kayıtlarında yalnız "alt" dizisi değişir
# (Fideler › Sebze Fideleri › Marul ve Salata / Lahanagil; kategori-plan.json "urun_tasima"). Başka kayda dokunulmaz.
# Adımlar (fide-pf61-kv.py ve hg-pomza-kv.py ile aynı): kilit → katalog yedeği (katalog-yedek-fide-fl-oncesi) → adres/ad/SKU denetimi →
# yalnız yeni adresler eklenir ve 4 kaydın alt dizisi değişir (assert) → tek yazım → urunbul-canli silinir → geri okuma.
# KV 429 ya da 10048 dönerse durur. Kuru çalıştırma (varsayılan) hiçbir yere yazmaz.
# Yerel veri (yalnız --kv ile): te → veri/tohumexpress/yeni-urunler-site.json, fide-alt-ek.json; tk → veri/toprakkarisimlari/metin/urun.json.
#   python3 scripts/fide-fl-kv.py <te|tk> <çalışma klasörü> [--kv] [--ek]  (--ek: yalnız katalogda henüz olmayanlar, yedek anahtarı …-ek)
import importlib.util, json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request, unicodedata
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
NS = {'te': 'bbb7fc66714d485d868ba1fcfde25a30', 'tk': '988168cafa494e919f76280adfa6965f'}
site = sys.argv[1] if len(sys.argv) > 1 else ''
assert site in NS and len(sys.argv) > 2, 'kullanım: <te|tk> <çalışma klasörü> [--kv]'
IS = sys.argv[2]
YEDEK = 'katalog-yedek-fide-fl-oncesi'
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock' if site == 'te' else 'katalog-tk.lock')
API = 'https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/namespaces/%s' % (HESAP, NS[site])
GK = os.path.join(KOK, 'veri/tohumexpress/gorsel')


def istek(yontem, yol, veri=None):
    q = urllib.request.Request(API + yol, data=veri, method=yontem, headers={'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(q, timeout=180) as r: return r.read()
    except urllib.error.HTTPError as h:
        govde = h.read().decode('utf-8', 'replace')
        if h.code == 429 or '10048' in govde: sys.exit('KV sınırı (429/10048): durduruldu')
        h.govde = govde; raise


def al(k):
    try: return json.loads(istek('GET', '/values/' + urllib.parse.quote(k, safe='')))
    except urllib.error.HTTPError as h:
        if h.code == 404: return None
        raise


def norm(t):
    t = unicodedata.normalize('NFKD', (t or '').replace('ı', 'i').replace('İ', 'i')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', t).strip()


def temel():
    s = importlib.util.spec_from_file_location('ty', os.path.join(KOK, 'scripts/tohumexpress-taslak-yayinla.py')); T = importlib.util.module_from_spec(s); s.loader.exec_module(T)
    return T.temel()['urun']


def kimlik_kodlari():
    kod = set()
    for v in json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8')).values():
        kod |= {(v.get('sku') or '').upper(), (v.get('barkod') or '').upper()}
    kod.discard(''); return kod


# ---- kayıtlar (panel kodu)
with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'k.json')
    subprocess.run(['node', '--import', os.path.join(KOK, 'tests/odeme/cf-yukle.mjs'), os.path.join(KOK, 'scripts/fide-fl-te.mjs'), IS, f], check=True)
    CIK = json.load(open(f, encoding='utf-8'))
YENI = CIK[site]
PLAN = {x['slug']: x for x in json.load(open(os.path.join(IS, 'plan.json'), encoding='utf-8'))['yeni']}
KP = json.load(open(os.path.join(IS, 'kategori-plan.json'), encoding='utf-8'))
TASI = {x['slug']: x['yeni_alt'] for x in KP['urun_tasima']['tohumexpress' if site == 'te' else 'toprakkarisimlari'] if x['degisir'] and 'KV' in x['kaynak']}
assert set(TASI) == {'lolorosso-kirmizi-kivircik-marul-fidesi-12-adet', 'paris-island-gobekli-marul-fidesi-12-adet', 'kivircik-kale-fidesi-curly-siberian-6-adet', 'kirmizi-hindiba-radicchio-rosso-fidesi-6-adet'}, TASI

YASAK = re.compile(r'farmer\s*life|farmerlife|perlit|whatsapp|₺|\bTL\b|\blira\b|fiyat|indirim|kampanya|ucuz|tedarik', re.I)
SKU = []
for s, C in YENI.items():
    u = PLAN[s]
    assert C['ad'] == u['ad'] and C['fiyat'] == u['satis'] and C['stok'] == u['stok'] and C['kdv'] == u['kdv'] and C['sku'] == u['sku'], s
    assert C['stok'] == (50 if u['fl_stokta'] else 0) and C['aktif'] is True and C['eski'] is None and C['fiyat'] > 0, s
    assert re.fullmatch(r'HGF-0\d{3}|HGVS-(09|25)L-50', C['sku']), s
    if C['sku'].startswith('HGVS'): assert C['kategori'] == 'saksi' and C['marka'] == 'HG' and C['kdv'] == 20, s
    else: assert C['kategori'] == 'fide' and C['marka'] == 'HG Fide' and C['kdv'] in (1, 20) and C['alt'], s
    assert len(C['metab']) <= 60 and 140 <= len(C['meta']) <= 160, (s, len(C['metab']), len(C['meta']))
    assert not re.search(r'\bHG\b', C['meta']), s
    for alan in ('aciklama', 'metab', 'meta'):
        m = YASAK.search(re.sub(r'<[^>]+>', ' ', C[alan]))
        assert not m, (s, alan, m.group(0))
    assert 'alis' not in C and len(C['galeri']) == 1, s
    assert os.path.exists(os.path.join(GK, C['img'].rsplit('/', 1)[0] + '.webp')), 'görsel yok: ' + s
    SKU.append(C['sku'])
assert len(SKU) == len(set(SKU))

K = json.loads(istek('GET', '/values/katalog'))
EK = '--ek' in sys.argv  # ek yazım: ilk yazımdan sonra kalan (katalogda olmayan) ürünler; alt taşıma yapılmaz
if EK:
    YENI = {s: C for s, C in YENI.items() if s not in K}; TASI = {}; SKU = [C['sku'] for C in YENI.values()]
T = temel()
var = [s for s in YENI if s in K or s in T]
adlar = {norm(c.get('ad')) for c in K.values() if isinstance(c, dict) and c.get('ad')} | {norm(u[0]) for u in T.values()}
ayni = [s for s, C in YENI.items() if norm(C['ad']) in adlar]
kod = {(x.get('sku') or '').upper() for c in K.values() if isinstance(c, dict) for x in [c] + (c.get('secenekler') or [])} | kimlik_kodlari()
cak = [x for x in SKU if x.upper() in kod]
eksik_tasi = [s for s in TASI if s not in K]
# Açıklamadaki ürün bağlantıları: hedef bu sitede (temel katalog, KV ya da bu yazım) olmalı
hedef = set(T) | set(K) | set(YENI)
KATS = set(re.findall(r"'([a-z0-9-]+)'", re.search(r'KAT_SLUG = \{([^}]*)\}', open(os.path.join(KOK, 'src/tohumexpress/kat-yol.js'), encoding='utf-8').read()).group(1)))
kirik = sorted({(s, h) for s, C in YENI.items() for h in re.findall(r'href="/([a-z0-9-]+)"', C['aciklama']) if h not in hedef and h not in KATS})
print('%s: %d yeni kayıt (%d stokta, %d stoksuz), %d görselsiz atlandı; KV katalog %d kayıt, %.1f MB' % (site, len(YENI), sum(1 for c in YENI.values() if c['stok']), sum(1 for c in YENI.values() if not c['stok']), len(CIK['gorselsiz']), len(K), len(json.dumps(K, ensure_ascii=False).encode()) / 1e6))
print('  adres çakışması:', var or 'yok', '| aynı ad:', ayni or 'yok', '| SKU çakışması:', cak or 'yok', '| taşınacak kayıt eksik:', eksik_tasi or 'yok')
print('  kırık ürün bağlantısı:', len(kirik), kirik[:10])
for s, a in TASI.items(): print('  alt:', s, (K.get(s) or {}).get('alt'), '→', a)
if var or ayni or cak or eksik_tasi or kirik: sys.exit('denetim başarısız; yazılmadı')
if '--kv' not in sys.argv: sys.exit(0)

for i in range(120):
    try: os.mkdir(KILIT); break
    except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
else: sys.exit('kilit alınamadı: ' + KILIT)
try:
    ham = istek('GET', '/values/katalog'); K = json.loads(ham)
    yk = YEDEK + ('-ek' if EK else '')
    if EK: YENI = {s: C for s, C in YENI.items() if s not in K}
    if al(yk) is None: istek('PUT', '/values/' + yk, ham)
    for i in range(8):
        Y = al(yk)
        if Y is not None and (Y == K or all(s in K for s in YENI)): break
        time.sleep(10)
    else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
    print('yedek:', yk, len(Y), 'kayıt')
    if any(s in K for s in YENI): sys.exit('bu adreslerle ürün var (yarım kalmış yazım?)')
    simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
    K2 = json.loads(json.dumps(K))
    for s, C in YENI.items(): K2[s] = {**C, 'guncelleme': simdi}
    for s, a in TASI.items(): K2[s]['alt'] = a
    assert set(K2) - set(K) == set(YENI) and set(K) <= set(K2)
    for k in K:
        if k in TASI: assert {x: v for x, v in K2[k].items() if x != 'alt'} == {x: v for x, v in K[k].items() if x != 'alt'}, k
        else: assert K2[k] == K[k], k
    istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
    try: istek('DELETE', '/values/urunbul-canli')
    except urllib.error.HTTPError as h:
        if h.code != 404: raise
    for i in range(10):
        G = json.loads(istek('GET', '/values/katalog'))
        if G == K2: break
        time.sleep(10)
    assert G == K2, 'okunan katalog yazılanla aynı değil'
    print('KV katalog yazıldı:', len(YENI), 'yeni,', len(TASI), 'alt taşıma;', len(G), 'kayıt')
finally:
    os.rmdir(KILIT); print('kilit kaldırıldı')

# ---- yerel veri
if site == 'te':
    yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json'); Yv = json.load(open(yol, encoding='utf-8'))
    for s, C in YENI.items(): Yv[s] = [C['ad'], C['marka'], float(C['fiyat']), None, 1 if C['stok'] else 0, C['img'], C['alt'][0], C['kategori']]
    for s, a in TASI.items():
        if s in Yv: Yv[s][6] = a[0]
    open(yol, 'w', encoding='utf-8').write(json.dumps(Yv, ensure_ascii=False, separators=(',', ':')))
    yol = os.path.join(KOK, 'veri/tohumexpress/fide-alt-ek.json'); FE = json.load(open(yol, encoding='utf-8'))
    for s, C in list(YENI.items()) + [(s, {'alt': a}) for s, a in TASI.items()]:
        if len(C['alt']) == 2: FE['alt'][s] = C['alt'][1]
    json.dump(FE, open(yol, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('yeni-urunler-site.json ve fide-alt-ek.json güncellendi')
else:
    yol = os.path.join(KOK, 'veri/toprakkarisimlari/metin/urun.json'); U = json.load(open(yol, encoding='utf-8'))
    for s, C in YENI.items(): U[s] = {'aciklama': C['aciklama'], 'meta': C['meta'], 'metab': C['metab']}
    s0 = open(yol, encoding='utf-8').read()
    open(yol, 'w', encoding='utf-8').write(json.dumps(U, ensure_ascii=False, indent=1 if '\n ' in s0[:20] else None))
    print('toprakkarisimlari/metin/urun.json güncellendi')
