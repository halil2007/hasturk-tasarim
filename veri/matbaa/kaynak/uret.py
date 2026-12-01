# veri/matbaa/ içerik paketini üretir. Çalıştır: python3 uret.py
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from kategoriler import K, U, SABLONLAR, SIMGELER
from metinler import M
from anasayfa import A

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
os.makedirs(OUT, exist_ok=True)

# --- kategoriler ---
by = {}
seviye = {}
for slug, ad, ust, kisa, simge, sablon, menude in K:
    assert slug not in by, slug
    assert ust is None or ust in by, (slug, ust)
    assert simge in SIMGELER, simge
    assert sablon is None or sablon in SABLONLAR, sablon
    seviye[slug] = 1 if ust is None else seviye[ust] + 1
    assert seviye[slug] <= 3
    by[slug] = dict(slug=slug, ad=ad, ust=ust, seviye=seviye[slug], kisa=kisa, simge=simge, varsayilan_sablon=sablon, menude=menude)
liste = []
sira = {}
for slug, *_ in K:
    u = by[slug]['ust']; sira[u] = sira.get(u, 0) + 1
    liste.append({**by[slug], 'sira': sira[u]})
ana = [x['slug'] for x in liste if x['seviye'] == 1]
assert len(ana) == 13, len(ana)
assert set(ana) == set(M), set(ana) ^ set(M)

def agac(ust):
    return [{**{k: v for k, v in x.items() if k != 'ust'}, 'alt': agac(x['slug'])} for x in liste if x['ust'] == ust]

json.dump({'surum': 1, 'aciklama': 'Matbaa ve Promosyon teması kategori ağacı (3 seviye). Düz liste + ağaç; simge anahtarları ikon setiyle eşleşir.',
           'simgeler': SIMGELER, 'liste': liste, 'agac': agac(None)},
          open(f'{OUT}/kategoriler.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# --- örnek ürünler ---
ur = []
for slug, ad, kat, kisa, sab in U:
    assert kat in by, (slug, kat); assert sab in SABLONLAR, (slug, sab)
    yol = []; k = kat
    while k: yol.insert(0, k); k = by[k]['ust']
    ur.append(dict(slug=slug, ad=ad, kategori=kat, kategori_yolu=yol, kisa=kisa, sablon=sab, fiyat=None, gorsel=None, ornek=True))
for a in ana:
    assert any(x['kategori_yolu'][0] == a for x in ur), a
assert len({x['slug'] for x in ur}) == len(ur)
json.dump({'surum': 1, 'aciklama': 'Örnek ürün YAPILARI. Fiyat, görsel ve marka yok; ornek=true kayıtlar yayına alınmadan önce düzenlenmelidir. sablon = src/tohumexpress/baski-hazir.js HAZIR anahtarı.',
           'urunler': ur}, open(f'{OUT}/urunler-ornek.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# --- kategori metinleri ---
def kelime(t): return len(t.split())
km = {}
for a in ana:
    m = M[a]; n = kelime(m['aciklama'])
    assert 120 <= n <= 200, (a, n)
    assert 4 <= len(m['sss']) <= 6, a
    km[a] = dict(baslik=m['baslik'], meta=m['meta'], aciklama=m['aciklama'], paragraflar=[p.strip() for p in m['aciklama'].split('\n\n')],
                 sss=[{'soru': s, 'cevap': c} for s, c in m['sss']], kelime=n)
json.dump({'surum': 1, 'kategoriler': km}, open(f'{OUT}/kategori-metinleri.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
with open(f'{OUT}/kategori-metinleri.md', 'w', encoding='utf-8') as f:
    f.write('# Kategori metinleri (Matbaa ve Promosyon teması)\n\nMakine için kaynak: `kategori-metinleri.json`. Bu dosya okuma kolaylığı içindir.\n')
    for a in ana:
        m = km[a]
        f.write(f"\n## {by[a]['ad']} (`{a}`)\n\n**Sayfa başlığı:** {m['baslik']}  \n**Meta açıklama:** {m['meta']}  \n_{m['kelime']} kelime_\n\n{m['aciklama']}\n\n### Sık sorulanlar\n")
        for q in m['sss']: f.write(f"\n**{q['soru']}**  \n{q['cevap']}\n")

# --- ana sayfa ---
json.dump({'surum': 1, **A}, open(f'{OUT}/ana-sayfa-metinleri.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for s in A['sektorler']:
    for k in s['kategoriler']: assert k in by, (s['slug'], k)
with open(f'{OUT}/ana-sayfa-metinleri.md', 'w', encoding='utf-8') as f:
    f.write('# Ana sayfa metinleri\n\nMakine için kaynak: `ana-sayfa-metinleri.json`.\n\n## Hero seçenekleri\n')
    for i, h in enumerate(A['hero'], 1): f.write(f"\n{i}. **{h['baslik']}**  \n{h['alt']}  \nDüğmeler: {h['dugme']} · {h['dugme2']}\n")
    f.write(f"\nArama kutusu: _{A['arama_ipucu']}_\n\n## Güven şeridi\n")
    for g in A['guven']: f.write(f"- **{g['baslik']}:** {g['metin']}\n")
    f.write('\n## Nasıl çalışır\n')
    for g in A['nasil_calisir']: f.write(f"{g['adim']}. **{g['baslik']}:** {g['metin']}\n")
    f.write('\n## Sektöre göre çözümler\n')
    for g in A['sektorler']: f.write(f"- **{g['baslik']}:** {g['metin']}\n")
    f.write('\n## Bölüm başlıkları\n')
    for k, g in A['bolum_basliklari'].items(): f.write(f"- `{k}`: **{g['baslik']}** — {g['alt']}\n")

# --- kurumsal sayfaların indeksi ---
sy = []
for fn in sorted(os.listdir(f'{OUT}/sayfalar')):
    t = open(f'{OUT}/sayfalar/{fn}', encoding='utf-8').read(); bas = t.split('---')[1]
    d = {l.split(':', 1)[0].strip(): l.split(':', 1)[1].strip() for l in bas.strip().splitlines()}
    sy.append({'dosya': 'sayfalar/' + fn, **d})
sy.append({'dosya': 'malzeme-kutuphanesi.md', 'baslik': 'Malzeme kütüphanesi', 'slug': 'malzeme-kutuphanesi'})
json.dump({'surum': 1, 'sayfalar': sy}, open(f'{OUT}/sayfalar.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('kategori', len(liste), '(ana', len(ana), ') ürün', len(ur), 'sayfa', len(sy))
print({a: km[a]['kelime'] for a in ana})
