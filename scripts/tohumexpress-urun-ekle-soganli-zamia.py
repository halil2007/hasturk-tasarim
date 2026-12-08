#!/usr/bin/env python3
# Yeni ürünler (Tohum Express): HG Soğanlı ve Yumrulu Bitkiler Toprağı + HG Zamia Saksı Toprağı. Kayıtlar
# scripts/tohumexpress-urun-ekle-soganli-zamia.mjs ile panelin "Yeni ürün" koduyla oluşturulur. Yöntem lahanagiller betiğiyle aynı:
#   1) veri/tohumexpress/yeni-urunler-site.json satırları (ardından scripts/tohumexpress-urunbul-veri.py)
#   2) --kv: KV "katalog" yedeği → "katalog-yedek-soganli-zamia-oncesi"; SKU çakışma denetimi; iki ürün tek yazımda eklenir.
#      Ayrıca hg-lahanagiller-topragi meta başlığından "HG " öneki kaldırılır (kullanıcı kuralı: meta başlıkta HG yok).
#      Diğer ürünlerin tüm alanlarının değişmediği denetlenip yazılır.
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-soganli-zamia.py [--kv]
import importlib.util, json, os, subprocess, sys, tempfile, time, urllib.error
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
YEDEK = 'katalog-yedek-soganli-zamia-oncesi'
LHN = 'hg-lahanagiller-topragi'; LHN_ESKI = 'HG Lahanagiller Toprağı – Lahana, Brokoli, Karnabahar'; LHN_YENI = 'Lahanagiller Toprağı – Lahana, Brokoli, Karnabahar'

with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'kayit.json')
    subprocess.run(['node', os.path.join(KOK, 'scripts/tohumexpress-urun-ekle-soganli-zamia.mjs'), f], check=True)
    YENI = json.load(open(f, encoding='utf-8'))
SKU = []
for s, C in YENI.items():
    assert len(C['metab']) <= 60 and 'HG' not in C['metab'], C['metab']
    assert 140 <= len(C['meta']) <= 160, len(C['meta'])
    SKU += [x['sku'] for x in C['secenekler']]
assert len(set(SKU)) == 8

yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
Y = json.load(open(yol, encoding='utf-8'))
for s, C in YENI.items():
    Y[s] = [C['ad'], 'HG', float(C['fiyat']), None, 1, C['img'], C['alt'][0], 'toprak']
open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))

if '--kv' in sys.argv:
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
    for s in YENI:
        if s in K: sys.exit('bu adresle ürün zaten var: ' + s)
    var = {(c.get('sku') or '').upper() for c in K.values() if isinstance(c, dict)} | {(x.get('sku') or '').upper() for c in K.values() if isinstance(c, dict) for x in c.get('secenekler') or []}
    metin = json.dumps(json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8')), ensure_ascii=False).upper()
    cak = [s for s in SKU if s.upper() in var or '"' + s.upper() + '"' in metin]
    if cak: sys.exit('SKU çakışması: ' + ', '.join(cak))
    assert K[LHN]['metab'] in (LHN_ESKI, LHN_YENI), K[LHN]['metab']
    K2 = json.loads(json.dumps(K)); K2.update(YENI); K2[LHN]['metab'] = LHN_YENI
    assert set(K2) - set(K) == set(YENI) and all(K2[k] == K[k] for k in K if k != LHN), 'diğer ürünler değişti'
    assert {k: v for k, v in K2[LHN].items() if k != 'metab'} == {k: v for k, v in K[LHN].items() if k != 'metab'}
    E.istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
    for i in range(8):
        G = json.loads(E.istek('GET', '/values/katalog'))
        if all(s in G for s in YENI) and G[LHN]['metab'] == LHN_YENI: break
        time.sleep(10)
    assert G == K2, 'okunan katalog yazılanla aynı değil'
    print('KV katalog yazıldı:', ', '.join(YENI), '+', LHN, 'metab;', len(G), 'kayıt')
