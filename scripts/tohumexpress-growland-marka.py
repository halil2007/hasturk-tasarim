#!/usr/bin/env python3
# Tohum Express: Arzuman'dan eklenen 6 F1 (10 adet) ürünün markası düzeltildi (Aralık 2026). Paketler GROWLAND markalı,
# üretici/paketleyici Sim Arzuman Tarım Ürünleri (paket arka yüzü). Ürünler aynı gün eklendiği için adresler de
# growland-... yapıldı; eski arzuman-... adresleri 301 ile yenilerine gider (scripts/tohumexpress-taslak-yayinla.py YONLENDIR).
# Değişen: marka, ad (baştaki "Arzuman" → "Growland"), adres, görsel yolu, açıklama/meta/görsel alt metnindeki marka ve
# paket bilgisiyle çelişen ya da kaynaksız birkaç cümle (DUZ). Kimlikler (urun_id, id), SKU, barkod, fiyat, stok,
# kategori ve alt kategori aynı kalır.
#   (her zaman) veri/tohumexpress/arzuman-yeni.json, yeni-urunler-site.json, tohum-alt.json kayıtları ve görsel dosyaları
#       (veri/tohumexpress/gorsel/<KLASOR>/growland-...webp kopyası; eskiler de kalır) güncellenir. Tekrar çalışması zararsız.
#   --kv: kilit (mkdir, atomik) → KV "katalog" yedeği "katalog-yedek-growland-oncesi" (taşıma yapılmışsa
#       "katalog-yedek-growland-kategori-oncesi"; okunup doğrulanır) → yalnız bu 6 kayıt
#       yeni adrese taşınır, KAT_DUZ'daki 2 ürünün kategori/alt alanı düzeltilir → diğer kayıtların aynı kaldığı denetlenir → yazım → geri okuma → kilit kaldırılır.
#   KATALOG_KILIT=<kilit klasörü> CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-growland-marka.py [--kv]
import importlib.util, json, os, re, shutil, sys, tempfile, time, urllib.error
from datetime import datetime, timezone
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(KOK, 'veri/tohumexpress')
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
YEDEK = 'katalog-yedek-growland-oncesi'
KILIT = os.environ.get('KATALOG_KILIT') or os.path.join(tempfile.gettempdir(), 'katalog.lock')
KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942'

GECIS = {
    'arzuman-kavun-tohumu-ananas-f1-10-adet': 'growland-kavun-tohumu-ananas-f1-10-adet',
    'arzuman-karpuz-tohumu-f1-10-adet': 'growland-karpuz-tohumu-f1-10-adet',
    'arzuman-sari-karpuz-tohumu-f1-10-adet': 'growland-sari-karpuz-tohumu-f1-10-adet',
    'arzuman-kavun-tohumu-kirkagac-f1-10-adet': 'growland-kavun-tohumu-kirkagac-f1-10-adet',
    'arzuman-hiyar-tohumu-kornison-f1-10-adet': 'growland-hiyar-tohumu-kornison-f1-10-adet',
    'arzuman-biber-tohumu-tatli-demre-f1-10-adet': 'growland-biber-tohumu-tatli-demre-f1-10-adet',
}
TERS = {y: e for e, y in GECIS.items()}
# Ana kategorisi adresten yanlış türetilen (adreste "cicek" yok → sebze) iki ürün: KV'de "kategori" alanı sitedeki türetmeyi
# geçersiz kılar (KAT_C / seo-sunucu). Adres değişmez; yalnız kategori ve alt kategori.
KAT_DUZ = {
    'arzuman-kiz-gozu-cicegi-tohumu-100-adet': ('cicek', ['Mevsimlik Çiçek Tohumu']),   # Coreopsis, açıklamada "tek yıllık"
    'fare-kulagi-tohumu-500-gr': ('cim', []),                                             # Dichondra repens, yer örtücü
}
URETICI = '<p>Paket Growland markalıdır; tohumlar Sim Arzuman Tarım Ürünleri tarafından üretilip paketlenir.</p>'
# Açıklama düzeltmeleri (eski adrese göre): (eski metin, yeni metin); her eski metin bir kez geçmeli.
DUZ = {
    'arzuman-sari-karpuz-tohumu-f1-10-adet': [
        # paket: "Güneş 25-30 °C" (gelişme sıcaklığı); çimlenme sıcaklığı yazmıyor
        ('<li>25–30 °C civarında çimlenme 8–12 gün sürer; bu dönemde toprağı nemli tutun.</li>',
         '<li>Çimlenme 8–12 gün sürer; bu dönemde toprağı nemli tutun.</li>'),
        # paket takvimi: ekim ilkbahar ve yaz boyunca
        ("<p>Açık tarlada toprak sıcaklığı 20 °C'ye ulaştığında, genellikle ilkbahar sonu ve yaz başında ekilir.</p>",
         "<p>Paketteki takvime göre ilkbahar ve yaz aylarında ekilir; açık tarlada toprak sıcaklığının en az 20 °C olması gerekir.</p>"),
    ],
    'arzuman-hiyar-tohumu-kornison-f1-10-adet': [
        # kaynakta "uzunluk/kg 3:1" (anlamı belirsiz) ve aynı metinde "yüksek ve düşük sıcaklıklardan hoşlanmaz": çelişen ve belirsiz iddialar çıkarıldı
        ('iç boşluk yapmayan özelliktedir; meyve uzunluğunun çapına oranı yaklaşık 3:1’dir. Üretici açıklamasına göre adaptasyon kabiliyeti yüksektir ve sıcaklara dayanıklıdır.',
         'iç boşluk yapmayan özelliktedir. Üretici açıklamasına göre adaptasyon kabiliyeti yüksektir.'),
    ],
    'arzuman-biber-tohumu-tatli-demre-f1-10-adet': [
        # paket arka yüzü: "meyveleri koyu yeşil, hafif kalın, tatlı ve verimlidir"; takvim: ekim ilkbaharda
        ('<p>Tatlı Demre F1, hibrit bir biber çeşididir. Biber',
         '<p>Tatlı Demre F1, hibrit bir biber çeşididir. Paket bilgisine göre meyveleri koyu yeşil, hafif kalın ve tatlıdır. Biber'),
        ('<td>Fide için Şubat – Mart; şaşırtma son donlardan sonra</td>', '<td>İlkbahar (fide için); şaşırtma son donlardan sonra</td>'),
        ('<li>Fide için Şubat–Mart aylarında viyol', '<li>Fide için ilkbaharda viyol'),
    ],
}


def marka_degis(t):
    return re.sub(r'\bArzuman\b', 'Growland', t or '')


def ad_duzelt(ad):
    if ad.startswith('Growland '): return ad
    assert ad.startswith('Arzuman '), ad
    return 'Growland ' + ad[len('Arzuman '):]


def aciklama_duzelt(eski, ac):
    if URETICI in ac: return ac   # zaten düzeltilmiş
    for a, b in DUZ.get(eski, []):
        assert ac.count(a) == 1, (eski, a[:60])
        ac = ac.replace(a, b)
    ac = marka_degis(ac)
    i = ac.index('</p>') + 4
    ac = ac[:i] + URETICI + ac[i:]
    return ac


def meta_denetle(s, metab, meta):
    assert len(metab) <= 60, (s, len(metab))
    assert 140 <= len(meta) <= 160, (s, len(meta))
    assert not re.search(r'\bHG\b', metab + ' ' + meta), s
    assert 'Arzuman' not in metab + meta, s


def gorsel_yol(t):
    for e, y in GECIS.items(): t = t.replace('/' + e + '/', '/' + y + '/').replace('/' + e + '-', '/' + y + '-')
    return t


def dosyalar():
    yol = os.path.join(V, 'arzuman-yeni.json'); AR = json.load(open(yol, encoding='utf-8')); n = 0
    for x in AR:
        e = x['S'] if x['S'] in GECIS else TERS.get(x['S'])
        if not e: continue
        if x['S'] == e:
            x['S'] = GECIS[e]; x['KIMLIK'] = e; x['MARKA'] = 'Growland'
            x['AD'] = ad_duzelt(x['AD']); x['aciklama'] = aciklama_duzelt(e, x['aciklama'])
            x['metab'] = marka_degis(x['metab']); x['meta'] = marka_degis(x['meta']); x['galt'] = marka_degis(x['galt'])
            n += 1
        assert x.get('KIMLIK') == e and x.get('MARKA') == 'Growland' and x['AD'].startswith('Growland ') and 'Arzuman' not in x['galt']
        meta_denetle(x['S'], x['metab'], x['meta'])
        g = os.path.join(V, 'gorsel', KLASOR)
        for i in range(1, x['G'] + 1):
            k = '' if i == 1 else '-%d' % i
            a, b = os.path.join(g, e + k + '.webp'), os.path.join(g, x['S'] + k + '.webp')
            if not os.path.exists(b): shutil.copyfile(a, b)
            assert open(a, 'rb').read() == open(b, 'rb').read(), b
    assert sum(1 for x in AR if x['S'] in TERS) == len(GECIS)
    open(yol, 'w', encoding='utf-8').write(json.dumps(AR, ensure_ascii=False, indent=1) + '\n')
    print('arzuman-yeni.json:', n, 'ürün taşındı')
    AD = {x['S']: x['AD'] for x in AR if x['S'] in TERS}
    yol = os.path.join(V, 'yeni-urunler-site.json'); Y = json.load(open(yol, encoding='utf-8')); n = 0
    Y2 = {}
    for s, r in Y.items():
        if s in GECIS:
            r = list(r); r[0] = AD[GECIS[s]]; r[1] = 'Growland'; r[5] = gorsel_yol('/' + r[5])[1:]; s = GECIS[s]; n += 1
        Y2[s] = r
    assert all(y in Y2 and Y2[y][1] == 'Growland' for y in TERS)
    open(yol, 'w', encoding='utf-8').write(json.dumps(Y2, ensure_ascii=False, separators=(',', ':')))
    print('yeni-urunler-site.json:', n, 'satır taşındı')
    yol = os.path.join(V, 'tohum-alt.json')
    if os.path.exists(yol):
        T = json.load(open(yol, encoding='utf-8')); n = 0
        for b in ('alt', 'altsiz'):
            T[b] = {GECIS.get(k, k): v for k, v in T[b].items()}
        for k, (kat, alt) in KAT_DUZ.items():
            T['alt'].pop(k, None); T['altsiz'].pop(k, None)
            if alt: T['alt'][k] = alt[0]
            else: T['altsiz'][k] = {'cim': 'yer örtücü (Dichondra repens); ana kategorisi Çim & Yonca, bu kategoride alt kategori yok'}[kat]
        n = sum(1 for b in ('alt', 'altsiz') for k in T[b] if k in TERS)
        open(yol, 'w', encoding='utf-8').write(json.dumps(T, ensure_ascii=False, indent=1) + '\n')
        print('tohum-alt.json:', n, 'adres')
    return {x['S']: x for x in AR if x['S'] in TERS}


AR = dosyalar()

if '--kv' in sys.argv:
    for i in range(120):   # kilit: mkdir atomiktir; varsa başka iş yazıyordur
        try: os.mkdir(KILIT); break
        except FileExistsError: print('kilit dolu, bekleniyor…'); time.sleep(15)
    else: sys.exit('kilit alınamadı: ' + KILIT)
    try:
        ham = E.istek('GET', '/values/katalog'); K = json.loads(ham)
        if not any(e in K for e in GECIS): YEDEK = 'katalog-yedek-growland-kategori-oncesi'   # Growland taşıması yapılmış; ilk yedek korunur
        simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
        K2 = {}; degisen = []
        for s, c in K.items():
            if s in KAT_DUZ:
                kat, alt = KAT_DUZ[s]; c2 = json.loads(json.dumps(c))
                if c.get('kategori') != kat or (c.get('alt') or []) != alt:
                    c2['kategori'] = kat; c2['alt'] = alt; c2['guncelleme'] = simdi; degisen.append(s)
                K2[s] = c2; continue
            if s not in GECIS: K2[s] = c; continue
            assert GECIS[s] not in K, 'iki adres birden var: ' + s
            y = GECIS[s]; c2 = json.loads(json.dumps(c))
            c2['marka'] = 'Growland'; c2['ad'] = ad_duzelt(c['ad']); c2['aciklama'] = aciklama_duzelt(s, c['aciklama'])
            c2['metab'] = marka_degis(c['metab']); c2['meta'] = marka_degis(c['meta'])
            c2['img'] = gorsel_yol('/' + c['img'])[1:]; c2['galeri'] = [gorsel_yol('/' + g)[1:] for g in c['galeri']]
            assert y in c2['img'] and all(y in g for g in c2['galeri'])
            meta_denetle(y, c2['metab'], c2['meta'])
            assert c2['ad'] == AR[y]['AD'] and c2['aciklama'] == AR[y]['aciklama'] and c2['metab'] == AR[y]['metab'] and c2['meta'] == AR[y]['meta'], 'depodaki veriyle farklı: ' + y
            assert re.sub(r'Sim Arzuman', '', c2['aciklama']).find('Arzuman') < 0, y
            for f in ('urun_id', 'id', 'sku', 'barkod', 'fiyat', 'eski', 'stok', 'kategori', 'alt', 'kdv', 'aktif'):
                assert c2.get(f) == c.get(f), (y, f)
            c2['guncelleme'] = simdi
            K2[y] = c2; degisen.append(y)
        assert all(y in K2 and K2[y]['marka'] == 'Growland' for y in TERS) and not any(e in K2 for e in GECIS)
        assert all(s in K2 and K2[s]['kategori'] == KAT_DUZ[s][0] and K2[s]['alt'] == KAT_DUZ[s][1] for s in KAT_DUZ)
        if not degisen: print('KV zaten güncel; yazılmadı'); sys.exit(0)
        assert set(degisen) <= set(TERS) | set(KAT_DUZ)
        assert set(K2) == (set(K) - set(GECIS)) | set(TERS)
        for k in K2:
            if k not in degisen: assert K2[k] == K[k], 'değişmemesi gereken kayıt değişti: ' + k
        for k in KAT_DUZ:
            if k in degisen:
                a, b = dict(K[k]), dict(K2[k])
                for f in ('kategori', 'alt', 'guncelleme'): a.pop(f, None); b.pop(f, None)
                assert a == b, 'kategori dışında alan değişti: ' + k
        # yedek yalnız yazım olacaksa alınır (tekrar çalışma önceki yedeği ezmesin)
        E.istek('PUT', '/values/' + YEDEK, ham)
        for i in range(8):   # yedeği okuyup doğrula (gecikmeli tutarlılık)
            try:
                if json.loads(E.istek('GET', '/values/' + YEDEK)) == K: break
            except urllib.error.HTTPError as h:
                if h.code != 404: raise
            time.sleep(10)
        else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
        print('yedek:', YEDEK, len(K), 'kayıt')
        E.istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
        for i in range(8):
            G = json.loads(E.istek('GET', '/values/katalog'))
            if G == K2: break
            time.sleep(10)
        assert G == K2, 'okunan katalog yazılanla aynı değil'
        print('KV katalog yazıldı; değişen:', ', '.join(degisen), '|', len(G), 'kayıt')
    finally:
        os.rmdir(KILIT); print('kilit kaldırıldı')
