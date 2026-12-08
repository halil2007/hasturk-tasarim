#!/usr/bin/env python3
# Yeni ürün (Tohum Express): HG Lahanagiller Toprağı. Kayıt scripts/tohumexpress-urun-ekle-lahanagiller.mjs ile panelin
# "Yeni ürün" koduyla (katalog-api.js urunApi) oluşturulur. Bu betik:
#   1) veri/tohumexpress/yeni-urunler-site.json satırı (Ürün Bul ve site listeleri; ardından scripts/tohumexpress-urunbul-veri.py)
#   2) --kv: KV "katalog" yedeği → "katalog-yedek-lahanagiller-oncesi"; SKU çakışma denetimi; yalnız yeni ürün eklenir,
#      diğer ürünlerin tüm alanlarının değişmediği denetlenip yazılır.
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-lahanagiller.py [--kv]
import importlib.util, json, os, subprocess, sys, tempfile
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
S = 'hg-lahanagiller-topragi'; YEDEK = 'katalog-yedek-lahanagiller-oncesi'

with tempfile.TemporaryDirectory() as d:
    f = os.path.join(d, 'kayit.json')
    subprocess.run(['node', os.path.join(KOK, 'scripts/tohumexpress-urun-ekle-lahanagiller.mjs'), f], check=True)
    C = json.load(open(f, encoding='utf-8'))
assert len(C['metab']) <= 60, C['metab']
assert 140 <= len(C['meta']) <= 160, len(C['meta'])
SKU = [x['sku'] for x in C['secenekler']]

yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
Y = json.load(open(yol, encoding='utf-8'))
Y[S] = [C['ad'], 'HG', float(C['fiyat']), None, 1, C['img'], C['alt'][0], 'toprak']
open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))

if '--kv' in sys.argv:
    ham = E.istek('GET', '/values/katalog'); K = json.loads(ham)
    E.istek('PUT', '/values/' + YEDEK, ham)
    import time, urllib.error
    for i in range(8):   # yedeği okuyup doğrula (gecikmeli tutarlılık)
        try:
            if json.loads(E.istek('GET', '/values/' + YEDEK)) == K: break
        except urllib.error.HTTPError as h:
            if h.code != 404: raise
        time.sleep(10)
    else: sys.exit('yedek doğrulanamadı; katalog yazılmadı')
    print('yedek:', YEDEK, len(K), 'kayıt')
    if S in K: sys.exit('bu adresle ürün zaten var: ' + S)
    # SKU çakışması: KV'deki tüm ürün ve seçenekler + yayındaki temel ürün kimlikleri
    var = {(c.get('sku') or '').upper() for c in K.values() if isinstance(c, dict)} | {(x.get('sku') or '').upper() for c in K.values() if isinstance(c, dict) for x in c.get('secenekler') or []}
    kim = json.load(open(os.path.join(KOK, 'veri/tohumexpress/urun-kimlik.json'), encoding='utf-8'))
    metin = json.dumps(kim, ensure_ascii=False).upper()
    cak = [s for s in SKU if s.upper() in var or '"' + s.upper() + '"' in metin]
    if cak: sys.exit('SKU çakışması: ' + ', '.join(cak))
    once = json.dumps(K, sort_keys=True, ensure_ascii=False)
    K2 = dict(K); K2[S] = C
    assert set(K2) - set(K) == {S} and all(K2[k] == K[k] for k in K), 'diğer ürünler değişti'
    E.istek('PUT', '/values/katalog', json.dumps(K2, ensure_ascii=False).encode())
    for i in range(8):   # KV okumaları gecikmeli tutarlı: yazılanı görene kadar bekle
        G = json.loads(E.istek('GET', '/values/katalog'))
        if S in G: break
        time.sleep(10)
    assert G.get(S) == C, 'yeni ürün okunamadı'
    assert json.dumps({k: v for k, v in G.items() if k != S}, sort_keys=True, ensure_ascii=False) == once, 'diğer ürünler değişti (okuma)'
    print('KV katalog yazıldı:', S, len(G), 'kayıt')
