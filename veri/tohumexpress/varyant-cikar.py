# Toprak/gübre ve fide ikas CSV'lerinden varyantları (paket seçenekleri) ve ürün galerilerini çıkarır.
# Çıktı: varyant-site.json
#   { slug: { "t": "Paket seçeneği", "v": [[değer, fiyat, eski|null, stok(1/0), görsel540, sku], ...], "g": [galeri görselleri (1080)] } }
# Yalnız birden çok varyantı olan ürünlerde "v" bulunur. Alış fiyatı alınmaz.
# Kullanım (depo kökünden): python3 veri/tohumexpress/varyant-cikar.py [ikas-urunler.xlsx]
#   (tohum listesi xlsx verilirse çim tohumu gibi tohum varyantları da eklenir; xlsx depoda tutulmaz)
import csv, json, os, re, sys

KLAS = os.path.dirname(os.path.abspath(__file__))
CDN = 'https://cdn.myikas.com/images/'

def oku(f):
    raw = open(os.path.join(KLAS, f), encoding='utf-8-sig').read()
    d = csv.Sniffer().sniff(raw[:5000]).delimiter
    return list(csv.DictReader(raw.splitlines(), delimiter=d))

def sayi(x):
    x = (x or '').strip().replace(',', '.')
    return float(x) if x else None

def stok(r):
    return 1 if sum(int(float(v)) for k, v in r.items() if k.startswith('Stok:') and (v or '').strip()) > 0 else 0

def yol(u, boy):
    return u.replace(CDN, '').replace('/image_1950.webp', f'/image_{boy}.webp')

def litre(d):  # sıralama: 250 Ml < 1 Lt < 5 Lt < 2 Kg ...
    m = re.match(r'([\d.,]+)\s*(\w+)', d or '')
    if not m: return 9e9
    n = float(m.group(1).replace(',', '.')); b = m.group(2).lower()
    return n / 1000 if b in ('ml', 'gr', 'g') else n

def deger(r):
    a, b = (r.get('Varyant Değer 1') or '').strip(), (r.get('Varyant Değer 2') or '').strip()
    return a + (' / ' + b if b else '')

def xlsx(f):
    import openpyxl
    ws = openpyxl.load_workbook(f, read_only=True).active
    rows = list(ws.iter_rows(values_only=True)); H = [str(h) for h in rows[0]]
    return [{h: ('' if v is None else str(v)) for h, v in zip(H, r)} for r in rows[1:]]

KAYNAK = [oku('toprak-gubre-ikas.csv'), oku('fide-ikas.csv'), oku('yatak-saksi-ikas.csv')] + [xlsx(f) for f in sys.argv[1:]]
OUT = {}
for liste in KAYNAK:
    gr = {}
    for r in liste:
        if r.get('Silindi mi?') == 'true' or r.get('Varyant Aktiflik') == 'false': continue
        gr.setdefault(r['Slug'].strip(), []).append(r)
    for slug, R in gr.items():
        resim = [u for u in R[0]['Resim URL'].split(';') if u.strip()]
        o = {'g': [yol(u, 1080) for u in resim]}
        if len(R) > 1:
            V = []
            for r in R:
                sf, ind = sayi(r['Satış Fiyatı']), sayi(r['İndirimli Fiyatı'])
                fiyat, eski = (ind, sf) if ind and sf and ind < sf else (sf, None)
                img = [u for u in r['Resim URL'].split(';') if u.strip()]
                V.append([deger(r), fiyat, eski, stok(r), yol(img[0], 540) if img else yol(resim[0], 540), r['SKU']])
            V.sort(key=lambda v: litre(v[0]))
            o['t'] = (R[0].get('Varyant Tip 1') or 'Paket seçeneği') + (' / ' + R[0]['Varyant Tip 2'] if R[0].get('Varyant Tip 2') else '')
            o['v'] = V
        if slug in OUT and 'v' in OUT[slug] and 'v' not in o: continue
        OUT[slug] = o

# Kimlikler: ikas ürün/varyant ID, SKU, barkod (entegrasyonlar ürünleri bunlarla eşleştirir)
KIM = {}
for liste in KAYNAK:
    gr = {}
    for r in liste:
        if r.get('Silindi mi?') == 'true': continue
        gr.setdefault(r['Slug'].strip(), []).append(r)
    for slug, R in gr.items():
        for r in R:
            k = slug + ('|' + deger(r) if len(R) > 1 and r.get('Varyant Değer 1') else '')
            KIM[k] = {'urun_id': r['Ürün Grup ID'], 'id': r['Varyant ID'], 'sku': (r.get('SKU') or '').strip(), 'barkod': (r.get('Barkod Listesi') or '').split(';')[0].strip()}
json.dump(KIM, open(os.path.join(KLAS, 'urun-kimlik.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(KIM), 'kimlik')
json.dump(OUT, open(os.path.join(KLAS, 'varyant-site.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(OUT), 'ürün;', sum(1 for o in OUT.values() if 'v' in o), 'varyantlı')
for s, o in OUT.items():
    if 'v' in o: print(' ', s, '→', ', '.join(f'{v[0]} {v[1]:g}' for v in o['v']))
