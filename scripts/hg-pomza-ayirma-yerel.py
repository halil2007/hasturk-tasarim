#!/usr/bin/env python3
# HG pomzalar (35 Lt ayrı, 5/10 Lt yeni varyantlı ürün; hg-pomza-ayirma-kv.py) yerel site verisi. Yalnız bu altı ürünün girdileri değişir/eklenir:
#   te: veri/tohumexpress/yeni-urunler-site.json (liste satırı), toprak-duzenleyici-alt.json (Dekoratif Taşlar), urun-profil.json
#   tk: veri/toprakkarisimlari/metin/urun.json (aciklama/meta/metab)
# Kaynak: paket klasörlerindeki te.json / tk.json. Ardından Ürün Bul verisi: python3 scripts/tohumexpress-urunbul-veri.py
#   python3 scripts/hg-pomza-ayirma-yerel.py [depo-kökü]
import json, os, sys
KOK = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
YENI = {'hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt': 'hg-premium-elenmis-beyaz-pomza-4-8-mm',
        'hg-premium-elenmis-kirmizi-pomza-lav-tasi-35-lt': 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-4-8-mm',
        'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm-35-lt': 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-8-16-mm'}
SIRA = [x for s, y in YENI.items() for x in (s, y)]
def k(s, site): return json.load(open(os.path.join(KOK, 'veri/tohumexpress/yeni-topraklar', s, site + '.json'), encoding='utf-8'))
V = os.path.join(KOK, 'veri/tohumexpress')

yol = os.path.join(V, 'yeni-urunler-site.json'); Y = json.load(open(yol, encoding='utf-8'))
for s in SIRA:
    C = k(s, 'te'); Y[s] = [C['ad'], 'HG', float(C['fiyat']), None, 1, C['img'], C['alt'][0], 'toprak']
open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))

yol = os.path.join(V, 'toprak-duzenleyici-alt.json'); A = json.load(open(yol, encoding='utf-8')); L = A['alt']['Dekoratif Taşlar']
for s, y in YENI.items():
    if y not in L: L.insert(L.index(s) + 1, y)
open(yol, 'w', encoding='utf-8').write(json.dumps(A, ensure_ascii=False, indent=1) + '\n')

yol = os.path.join(V, 'urun-profil.json'); ham = open(yol, encoding='utf-8').read()
for s, y in YENI.items():
    if '"' + y + '":' in ham: continue
    satir = '"' + s + '":'; i = ham.index(satir); j = ham.index('\n', i)
    ham = ham[:j + 1] + '"' + y + '":' + ham[i + len(satir):j + 1] + ham[j + 1:]
json.loads(ham); open(yol, 'w', encoding='utf-8').write(ham)

yol = os.path.join(KOK, 'veri/toprakkarisimlari/metin/urun.json'); T = json.load(open(yol, encoding='utf-8'))
for s in SIRA:
    C = k(s, 'tk'); T[s] = {'aciklama': C['aciklama'], 'meta': C['meta'], 'metab': C['metab']}
open(yol, 'w', encoding='utf-8').write(json.dumps(T, ensure_ascii=False, indent=1))
print('yerel veri güncellendi:', KOK)
