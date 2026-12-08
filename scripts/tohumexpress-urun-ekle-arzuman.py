#!/usr/bin/env python3
# Yeni ürünler (Tohum Express): Arzuman tohumlarından katalogda olmayanlar (Aralık 2026). Kayıtlar
# scripts/tohumexpress-urun-ekle-arzuman.mjs ile panelin "Yeni ürün" koduyla oluşturulur (yöntem chrysamed betiğiyle aynı).
#   --hazirla <kaynak klasörü> <ham görsel klasörü>: kaynak karşılaştırma çıktısı (sonuc.json) ve özgün metinlerden
#       (aciklama-*.json; depoya girmez) veri/tohumexpress/arzuman-yeni.json'u yazar, görselleri webp'ye çevirir
#       (veri/tohumexpress/gorsel/<KLASOR>/<adres>[-n].webp). Kurallar:
#       · sonuc.json "yeni" + kullanıcının onayladığı 13 adet 100 g dökme paket (bizde hiç 100 g tohum yok); dışarıda
#         bırakılanlar HARIC'te (gerekçeli).
#       · Ad = özgün metindeki ad (marka başta değilse "Arzuman " eklenir); marka Arzuman; KDV %20; stok 0, aktif.
#         Growland paketli 6 F1 ürün (MARKA alanı) önceki veriden aynen korunur: scripts/tohumexpress-growland-marka.py.
#       · SKU = görsel dosya adındaki stok kodu. Arzuman'da başka bir sayfada da geçen kod küçük pakete aittir:
#         100 g kayıtta boş. Katalogla (urun-kimlik.json, canlı katalog) çakışan kod boş.
#       · Barkod: EAN-13 denetim hanesi tutmuyorsa, Arzuman'da birden çok sayfada geçiyorsa ya da katalogla/eklenenlerle
#         çakışıyorsa boş.
#   (her zaman) node .mjs → kayıtlar; veri/tohumexpress/yeni-urunler-site.json satırları (stok 0 → stokta değil).
#   --kv: kilit (mkdir, atomik) → KV "katalog" yedeği "katalog-yedek-arzuman-oncesi" (okunup doğrulanır) → adres, ad, SKU ve
#       barkod çakışma denetimi → tek yazım → diğer ürünlerin hiçbir alanının değişmediği ve okunan kataloğun yazılanla
#       aynı olduğu denetlenir → kilit kaldırılır.
#   KATALOG_KILIT=<kilit klasörü> CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-arzuman.py [--hazirla <kaynak> <ham>] [--kv]
import glob, importlib.util, json, os, re, subprocess, sys, tempfile, time, unicodedata, urllib.error
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
YEDEK = 'katalog-yedek-arzuman-oncesi'
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock')
KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942'
VERI = os.path.join(KOK, 'veri/tohumexpress/arzuman-yeni.json')

# Kullanıcının eklenmesini onayladığı 100 g dökme paketler (şüpheli listeden): kategori, alt kategori
EK100 = {
    'aci-kil-100-gr': ('sebze', 'Biber Tohumu'), 'biber-tatli-kil-100-g': ('sebze', 'Biber Tohumu'),
    'yaglik-kapya-biber-100-g': ('sebze', 'Biber Tohumu'), 'd-giant-italiana-maydanoz-ithal-100-gr': ('aroma', ''),
    'dereotu-derem-100-g': ('aroma', ''), 'roka-rota-100-g': ('aroma', ''), 'tere-helen-100-g': ('aroma', ''),
    'semizotu-yesim-100-g': ('sebze', ''), 'hiyar-beith-alpha-100-g': ('sebze', 'Salatalık Tohumu'),
    'iri-kirmizi-turp-100-g': ('sebze', 'Turp Tohumu'), 'ispanak-matador-100-g': ('sebze', ''),
    'lahana-beyaz-yalova-sarmalik-100-g': ('sebze', 'Lahana Tohumu'), 'marul-yedikule-100-g': ('sebze', 'Marul Tohumu'),
}
FIYAT100 = {150: 209, 200: 269, 300: 409, 350: 479, 400: 549, 450: 609}
HARIC = {
    'beybegendi-30-adet': 'zinya; katalogda Arzuman Zinya / Kirli Hanım (30 adet) var',
    'beybenibegendi-30-adet': 'zinya; katalogda Arzuman Zinya / Kirli Hanım (30 adet) var',
    'silor-badem-sirik-hiyar-f1': 'başlığı OTURAK diyen Silor kopyası',
}


def slugla(t):
    t = t.replace('İ', 'i').replace('I', 'ı').lower().translate(str.maketrans('çğıöşüâîû', 'cgiosuaiu'))
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')


def ean13(b):
    if not re.fullmatch(r'\d{13}', b or ''): return False
    t = sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(b[:12]))
    return (10 - t % 10) % 10 == int(b[12])


def norm(t):
    t = unicodedata.normalize('NFKD', (t or '').replace('ı', 'i').replace('İ', 'i')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', t).strip()


def kimlik_kodlari():
    """urun-kimlik.json'daki (temel katalog) tüm SKU ve barkodlar, büyük harf."""
    kod = set()
    for v in json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8')).values():
        kod |= {(v.get('sku') or '').upper(), (v.get('barkod') or '').upper()}
    kod.discard(''); return kod


def kv_kodlari(K):
    kod = set()
    for c in K.values():
        if not isinstance(c, dict): continue
        kod |= {(c.get('sku') or '').upper(), (c.get('barkod') or '').upper()}
        for x in c.get('secenekler') or []: kod |= {(x.get('sku') or '').upper(), (x.get('barkod') or '').upper()}
    kod.discard(''); return kod


def temel_adresler():
    s = importlib.util.spec_from_file_location('ty', os.path.join(KOK, 'scripts/tohumexpress-taslak-yayinla.py')); T = importlib.util.module_from_spec(s); s.loader.exec_module(T)
    return T.temel()['urun']


def hazirla(kay, ham):
    from PIL import Image
    S = json.load(open(os.path.join(kay, 'sonuc.json'), encoding='utf-8'))
    A = {}
    for f in sorted(glob.glob(os.path.join(kay, 'aciklama-*.json'))): A.update(json.load(open(f, encoding='utf-8')))
    L = [dict(y) for y in S['yeni'] if y['slug'] not in HARIC]
    for y in S['supheli']:
        if y['slug'] in EK100:
            y = dict(y); y['kategori'], y['alt_kategori'] = EK100[y['slug']]
            assert y['onerilen_fiyat'] == FIYAT100[int(y['fiyat'])], y['slug']
            L.append(y)
    assert len(L) == len({y['slug'] for y in L})
    # Arzuman genelinde (tüm ürün sayfaları) birden çok sayfada geçen barkod ve stok kodları
    sc = json.load(open(os.path.join(kay, 'scrape.json'), encoding='utf-8'))
    bsay, ssay = {}, {}
    for x in sc:
        if x.get('barkod'): bsay.setdefault(x['barkod'], set()).add(x['slug'])
        if x.get('sku_gorsel'): ssay.setdefault(x['sku_gorsel'].upper(), set()).add(x['slug'])
    for y in L:
        if y.get('barkod'): bsay.setdefault(y['barkod'], set()).add(y['slug'])
        if y.get('sku'): ssay.setdefault(y['sku'].upper(), set()).add(y['slug'])
    kod = kimlik_kodlari()
    rapor = {'eksik_metin': [], 'gorselsiz': [], 'barkod_bos': [], 'sku_bos': [], 'meta_hata': [], 'ad_marka_eklendi': []}
    out = []
    hedef = os.path.join(KOK, 'veri/tohumexpress/gorsel', KLASOR)
    temel = temel_adresler(); tadlar = {norm(u[0]) for u in temel.values()}
    rapor['katalogda_var'] = []
    for y in L:
        s = y['slug']; a = A.get(s)
        if not a: rapor['eksik_metin'].append(s); continue
        G = []
        for f in sorted(glob.glob(os.path.join(ham, s + '-[0-9]*.jpg')), key=lambda f: int(f.rsplit('-', 1)[1][:-4])):
            try: im = Image.open(f); im.load(); G.append(f)
            except Exception: pass
        if not G: rapor['gorselsiz'].append(s); continue
        ad = a['ad'].strip()
        if not ad.startswith('Arzuman'): ad = 'Arzuman ' + ad; rapor['ad_marka_eklendi'].append(s)
        ac = re.sub(r'<p>Paket üzerinde marka bilgisi[^<]*</p>', '', a['aciklama'])
        ac = re.sub(r'\s*Paket üzerinde marka bilgisi[^.<]*\.', '', ac)
        assert 'marka bilgisi' not in ac, s
        metab, meta = a['metab'].strip(), a['meta'].strip()
        if len(metab) > 60 or not 140 <= len(meta) <= 160 or re.search(r'\bHG\b', metab + ' ' + meta): rapor['meta_hata'].append(s); continue
        is100 = (y.get('paket') or '').replace(' ', '').lower() in ('100gr', '100g')
        sku = (y.get('sku') or '').strip(); neden = ''
        if sku and len(ssay.get(sku.upper(), ())) > 1 and is100: neden = 'Arzuman\'da küçük pakete ait (' + ', '.join(sorted(ssay[sku.upper()] - {s})) + ')'
        elif sku and sku.upper() in kod: neden = 'katalogda (urun-kimlik.json) kullanılıyor'
        if neden: rapor['sku_bos'].append([s, sku, neden]); sku = ''
        b = (y.get('barkod') or '').strip(); neden = ''
        if b and not ean13(b): neden = 'EAN-13 denetim hanesi tutmuyor'
        elif b and len(bsay.get(b, ())) > 1: neden = 'Arzuman\'da başka sayfada da var (' + ', '.join(sorted(bsay[b] - {s})) + ')'
        elif b and b.upper() in kod: neden = 'katalogda kullanılıyor'
        if b and neden: rapor['barkod_bos'].append([s, b, neden]); b = ''
        S2 = slugla(ad)
        if S2 in temel or norm(ad) in tadlar: rapor['katalogda_var'].append([s, S2]); continue
        out.append({'S': S2, 'KAYNAK': s, 'AD': ad, 'KAT': y['kategori'], 'ALT': [y['alt_kategori']] if y.get('alt_kategori') else [],
                    'F': y['onerilen_fiyat'], 'SKU': sku, 'BARKOD': b, 'G': len(G), 'metab': metab, 'meta': meta,
                    'aciklama': ac, 'galt': a.get('alt', ''), '_g': G})
    # Alt kategori: tohum ürünlerinin ortak kaynağı (veri/tohumexpress/tohum-alt.json; scripts/tohumexpress-tohum-kategori.py)
    TA = json.load(open(os.path.join(KOK, 'veri/tohumexpress/tohum-alt.json'), encoding='utf-8'))['alt']
    for x in out: x['ALT'] = [TA[x['S']]] if TA.get(x['S']) else []
    # eklenenler arasında SKU / adres / ad tekrarı olmasın
    for k in ('S', 'AD'):
        t = [x[k] for x in out]; assert len(t) == len(set(t)), k
    t = [x['SKU'].upper() for x in out if x['SKU']]; assert len(t) == len(set(t)), 'SKU tekrarı'
    t = [x['BARKOD'] for x in out if x['BARKOD']]; assert len(t) == len(set(t)), 'barkod tekrarı'
    # Growland markalı paketler (scripts/tohumexpress-growland-marka.py): adres, ad, marka ve metin önceki veriden korunur
    if os.path.exists(VERI):
        ONCE = {x['KAYNAK']: x for x in json.load(open(VERI, encoding='utf-8')) if x.get('MARKA') == 'Growland'}
        for j, x in enumerate(out):
            if x['KAYNAK'] in ONCE: out[j] = {**ONCE[x['KAYNAK']], '_g': x['_g']}
    n = 0
    for x in out:
        for i, f in enumerate(x.pop('_g'), 1):
            im = Image.open(f); im.load(); im = im.convert('RGB')
            if max(im.size) > 1200: im.thumbnail((1200, 1200), Image.LANCZOS)
            im.save(os.path.join(hedef, x['S'] + ('' if i == 1 else '-%d' % i) + '.webp'), 'WEBP', quality=84, method=6); n += 1
    open(VERI, 'w', encoding='utf-8').write(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
    rapor['haric'] = HARIC
    print(json.dumps(rapor, ensure_ascii=False, indent=1))
    print('hazırlandı:', len(out), 'ürün,', n, 'webp')


if '--hazirla' in sys.argv:
    i = sys.argv.index('--hazirla'); hazirla(sys.argv[i + 1], sys.argv[i + 2])

with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'kayit.json')
    subprocess.run(['node', os.path.join(KOK, 'scripts/tohumexpress-urun-ekle-arzuman.mjs'), f], check=True)
    CIKTI = json.load(open(f, encoding='utf-8'))
YENI = {s: x['kayit'] for s, x in CIKTI.items()}

SKU, BAR = [], []
for s, C in YENI.items():
    assert len(C['metab']) <= 60, (s, len(C['metab']))
    assert 140 <= len(C['meta']) <= 160, (s, len(C['meta']))
    assert not re.search(r'\bHG\b', C['metab'] + ' ' + C['meta']), s
    assert C['aktif'] is True and C['stok'] == 0 and C['fiyat'] > 0 and C['eski'] is None, s
    assert C['kategori'] in ('sebze', 'aroma', 'cicek') and C['kdv'] == 20 and C['marka'] in ('Arzuman', 'Growland'), s
    assert re.fullmatch(r'[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}', C['id']), s
    if C.get('sku'): SKU.append(C['sku'])
    if C.get('barkod'): BAR.append(C['barkod'])
    for g in C['galeri']:
        assert os.path.exists(os.path.join(KOK, 'veri/tohumexpress/gorsel', g.rsplit('/', 1)[0] + '.webp')), 'görsel yok: ' + g
assert len(set(SKU)) == len(SKU) and len(set(BAR)) == len(BAR)
print('kayıt:', len(YENI), 'ürün;', len(SKU), 'SKU,', len(BAR), 'barkod')

yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
Y = json.load(open(yol, encoding='utf-8'))
for s, C in YENI.items():
    Y[s] = [C['ad'], C['marka'], float(C['fiyat']), None, 0, C['img'], (C.get('alt') or [None])[0], C['kategori']]
open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
print('yeni-urunler-site.json:', len(YENI), 'satır')

if '--kv' in sys.argv:
    for i in range(120):   # kilit: mkdir atomiktir; varsa başka iş yazıyordur
        try: os.mkdir(KILIT); break
        except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
    else: sys.exit('kilit alınamadı: ' + KILIT)
    try:
        ham = E.istek('GET', '/values/katalog'); K = json.loads(ham)
        E.istek('PUT', '/values/' + YEDEK, ham)
        for i in range(8):   # yedeği okuyup doğrula (gecikmeli tutarlılık)
            try:
                if json.loads(E.istek('GET', '/values/' + YEDEK)) == K: break
            except urllib.error.HTTPError as h:
                if h.code != 404: raise
            time.sleep(10)
        else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
        print('yedek:', YEDEK, len(K), 'kayıt')
        temel = temel_adresler()
        var_slug = [s for s in YENI if s in K or s in temel]
        if var_slug: sys.exit('bu adresle ürün zaten var: ' + ', '.join(var_slug))
        adlar = {norm(c.get('ad')) for c in K.values() if isinstance(c, dict) and c.get('ad')} | {norm(u[0]) for u in temel.values()}
        ayni_ad = [s for s, C in YENI.items() if norm(C['ad']) in adlar]
        if ayni_ad: sys.exit('aynı adla ürün var: ' + ', '.join(ayni_ad))
        kod = kv_kodlari(K) | kimlik_kodlari()
        cak = [x for x in SKU + BAR if x.upper() in kod]
        if cak: sys.exit('SKU/barkod çakışması: ' + ', '.join(cak))
        simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
        K2 = json.loads(json.dumps(K))
        for s, C in YENI.items(): K2[s] = {**C, 'guncelleme': simdi}
        assert set(K2) - set(K) == set(YENI) and all(K2[k] == K[k] for k in K), 'diğer ürünler değişti'
        E.istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
        for i in range(8):
            G = json.loads(E.istek('GET', '/values/katalog'))
            if all(s in G for s in YENI): break
            time.sleep(10)
        assert G == K2, 'okunan katalog yazılanla aynı değil'
        print('KV katalog yazıldı:', len(YENI), 'ürün;', len(G), 'kayıt')
    finally:
        os.rmdir(KILIT); print('kilit kaldırıldı')
