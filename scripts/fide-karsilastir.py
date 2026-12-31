#!/usr/bin/env python3
"""HasTürk Gübre fideleri ile tedarikçi Perlit Market fidelerini karşılaştırır.

Eşleştirme ürün koduyla (SKU, ör. PF-0002) yapılır; iki sitede adres (slug) farklı olabilir.
Rapor: satış durumu farkları, fiyat farkları, yalnız bir tarafta olan ürünler.

Kullanım: python3 scripts/fide-karsilastir.py [--site https://tarim-dunyasi.com] [--json cikti.json]
"""
import json, re, sys, html, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

HG = sys.argv[sys.argv.index('--site') + 1].rstrip('/') if '--site' in sys.argv else 'https://hasturkgubre.com.tr'  # Tarım Dünyası: --site https://tarim-dunyasi.com
PM = 'https://perlitmarket.com'
UA = {'User-Agent': 'Mozilla/5.0 (fide-karsilastir)'}


def al(url):
    for _ in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return r.status, r.read().decode('utf-8', 'ignore')
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return 404, ''
        except Exception:
            pass
    return 0, ''


def ldjson(s):
    out = []
    for m in re.finditer(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', s, re.S):
        try:
            out.append(json.loads(m.group(1)))
        except Exception:
            pass
    return out


def next_data(s):
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', s, re.S)
    return json.loads(m.group(1)) if m else None


def fiyat(x):
    try:
        return round(float(x), 2)
    except Exception:
        return None


# ---------- Perlit Market ----------
def perlit():
    st, s = al(PM + '/fideler')
    if st != 200:
        raise SystemExit(f'Perlit Market fideler sayfası açılmadı ({st})')
    linkler = []
    for d in ldjson(s):
        if d.get('@type') == 'ItemList':
            for it in d['itemListElement']:
                linkler.append(it['item']['offers']['url'])

    def urun(url):
        st, s = al(url)
        for d in ldjson(s):
            if d.get('@type') == 'Product':
                of = d['offers'][0] if isinstance(d['offers'], list) else d['offers']
                return {'sku': d.get('sku'), 'ad': html.unescape(d['name']), 'fiyat': fiyat(of.get('price')),
                        'satista': of.get('availability', '').endswith('InStock'), 'url': url.split('?')[0]}
        return {'sku': None, 'ad': url, 'fiyat': None, 'satista': False, 'url': url, 'hata': st}

    with ThreadPoolExecutor(8) as ex:
        return list(ex.map(urun, linkler))


# ---------- HasTürk (ikas) ----------
def hasturk():
    adaylar = set()
    st, s = al(HG + '/fideler')
    if st != 200:
        raise SystemExit(f'HasTürk fideler sayfası açılmadı ({st})')
    for d in ldjson(s):
        if d.get('@type') == 'ItemList':
            for it in d['itemListElement']:
                adaylar.add(it['item']['offers']['url'])
    # liste sayfası yalnız ilk 20 ürünü verir; geri kalanı site haritasından
    st, x = al(HG + '/products.xml')
    for u in re.findall(r'<loc>([^<]+)</loc>', x):
        if 'fide' in u.lower():
            adaylar.add(u.strip())

    t = str(int(time.time()))

    def urun(url):
        st, s = al(url + ('&' if '?' in url else '?') + 't=' + t)  # önbellek atlatma: güncel stok
        if st != 200:
            return None
        nd = next_data(s)
        p = nd and nd['props']['pageProps'].get('pageSpecificData')
        if not p or 'variants' not in p:
            return None
        yol = set()
        for c in p.get('categories') or []:
            yol.add(c.get('slug'))
            for y in c.get('path') or []:
                yol.add(y.get('slug'))
        if 'fideler' not in yol:
            return None
        v = [v for v in p['variants'] if not v.get('deleted')]
        v0 = v[0] if v else {}
        stok = sum((s.get('stockCount') or 0) for x in v for s in (x.get('stocks') or []))
        gorunur = any(c.get('status') == 'VISIBLE' for c in (p.get('salesChannels') or []))
        aktif = any(x.get('isActive') for x in v)
        satista = gorunur and aktif and (stok > 0 or any(x.get('sellIfOutOfStock') for x in v))
        pr = (v0.get('prices') or [{}])[0]
        f = pr.get('discountPrice') or pr.get('sellPrice')
        return {'sku': v0.get('sku'), 'ad': p['name'], 'fiyat': fiyat(f), 'satista': satista, 'stok': stok,
                'url': HG + '/' + p['metaData']['slug']}

    with ThreadPoolExecutor(8) as ex:
        return [r for r in ex.map(urun, sorted(adaylar)) if r]


def kod(sku):
    # Perlit kodları PF-0002, bizimkiler PF-0002 / HG-0002 / HF-0046 olabilir: bu öneklerde numarayla eşleşir.
    # Farmer Life fideleri (HGF-0001…) Perlit karşılığı değildir; numaraları PF ile çakışır, eşleştirilmez.
    m = re.fullmatch(r'\s*(?:PF|HF|HG)-0*(\d+)\s*', (sku or '').upper())
    return str(int(m.group(1))) if m else None


def tl(x):
    return '-' if x is None else (f'{x:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.').replace(',00', '') + ' TL')


def main():
    P, H = perlit(), hasturk()
    pm = {kod(u['sku']): u for u in P if kod(u['sku'])}
    hg = {kod(u['sku']): u for u in H if kod(u['sku'])}
    r = {'kapat': [], 'ac': [], 'fiyat': [], 'yalniz_perlit': [], 'yalniz_hasturk': []}
    for sku in sorted(set(pm) | set(hg), key=int):
        a, b = hg.get(sku), pm.get(sku)
        if a and not b:
            r['yalniz_hasturk'].append(a)
            continue
        if b and not a:
            r['yalniz_perlit'].append(b)
            continue
        if a['satista'] and not b['satista']:
            r['kapat'].append(a)
        elif b['satista'] and not a['satista']:
            r['ac'].append(a)
        if a['fiyat'] != b['fiyat']:
            r['fiyat'].append({**a, 'bizim': a['fiyat'], 'perlit': b['fiyat']})

    print(f'Perlit Market fideler: {len(P)} ürün ({sum(u["satista"] for u in P)} satışta)')
    print(f'HasTürk fideler:       {len(H)} ürün ({sum(u["satista"] for u in H)} satışta)\n')
    def bol(baslik, L, f):
        print(f'## {baslik} ({len(L)})')
        for u in L:
            print('  - ' + f(u))
        if not L:
            print('  (yok)')
        print()
    bol('Perlit kapattı, bizde açık → KAPATILACAK', r['kapat'], lambda u: f'{u["sku"]} {u["ad"]}')
    bol('Perlit satışta, bizde kapalı → AÇILABİLİR', r['ac'], lambda u: f'{u["sku"]} {u["ad"]} (stok {u["stok"]})')
    bol('Fiyat farkı → Perlit fiyatına çekilecek', r['fiyat'],
        lambda u: f'{u["sku"]} {u["ad"]}: bizde {tl(u["bizim"])}, Perlit {tl(u["perlit"])}')
    bol('Yalnız Perlit\'te var (bizde fideler kategorisinde yok)', r['yalniz_perlit'],
        lambda u: f'{u["sku"]} {u["ad"]} — {tl(u["fiyat"])}, {"satışta" if u["satista"] else "kapalı"}')
    bol('Yalnız bizde var (Perlit fidelerinde yok)', r['yalniz_hasturk'],
        lambda u: f'{u["sku"]} {u["ad"]} — {"satışta" if u["satista"] else "kapalı"}')
    if '--json' in sys.argv:
        json.dump({'perlit': P, 'hasturk': H, 'rapor': r}, open(sys.argv[sys.argv.index('--json') + 1], 'w'),
                  ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
