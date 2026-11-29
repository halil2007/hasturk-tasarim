#!/usr/bin/env python3
# Bahçe ekipmanları ve haşere / halk sağlığı ürünlerini (ikas dışa aktarımı, ikas-urunler_6.csv) Tohum Express'e ekler.
# Ürünler "yeni ürün" olarak canlı katalogda (KV "katalog") tutulur: panelden düzenlenir, entegrasyon API'si ile stok/fiyat alır.
# Ürün adları, ikas ürün/seçenek kimlikleri, SKU ve barkodlar aynen kalır (fatura ve entegrasyon eşleşmesi);
# açıklama, meta başlık ve meta açıklama veri/tohumexpress/ekipman-aciklama-*.json'daki özgün metinlerden gelir.
# Alış fiyatı hiçbir çıktıya yazılmaz (depo herkese açık).
#
#   python3 scripts/tohumexpress-ekipman-ekle.py <ikas-urunler_6.csv>            # yalnız veri dosyaları
#   CLOUDFLARE_API_TOKEN=... python3 scripts/tohumexpress-ekipman-ekle.py <csv> --kv   # canlı kataloğa ekle
# --kv ikinci kez çalıştırılırsa yalnız eksik ürünleri ekler; var olan ürünün fiyat/stok/açıklamasına dokunmaz
# (--metin ile açıklama ve meta alanları yenilenir).
import csv, json, os, re, sys, urllib.request
from datetime import datetime, timezone

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(KOK, 'veri', 'tohumexpress')
HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
NS = 'bbb7fc66714d485d868ba1fcfde25a30'
API = f'https://api.cloudflare.com/client/v4/accounts/{HESAP}/storage/kv/namespaces/{NS}'
IMG = re.compile(r'https://cdn\.myikas\.com/images/([0-9a-f-]{36}/[0-9a-f-]{36})/image_\d+\.webp$')

# Kategoriler ikas'taki yapıyla aynı: kök → ana kategori; altındaki her düzey ürünün alt kategori listesine girer
# (ör. "İlaçlama Pompaları" ve "Manuel İlaçlama Pompaları"). Bir ürün birden fazla alt kategoride olabilir.
KOKLER = {'Bahçe Ekipmanları': 'ekipman', 'Halk Sağlığı Ürünleri': 'hasere'}

def sayi(x):
    x = (x or '').strip().replace(',', '.')
    try: return float(x) if x else None
    except ValueError: return None

def kategori(k):
    ana, alt = None, []
    for yol in [x.strip() for x in k.split(';') if x.strip()]:
        p = [x.strip() for x in yol.split('>')]
        ana = ana or KOKLER.get(p[0])
        for a in p[1:]:
            if a not in alt: alt.append(a)
    # Sitede bahçe ekipmanları iki ana başlıkla gösterilir: İlaçlama Pompaları ve Bahçe El Aletleri
    # (kullanıcı isteği). İlaçlama dışındaki alt kategoriler "Bahçe El Aletleri" başlığının altına girer.
    if ana == 'ekipman' and 'İlaçlama Pompaları' not in alt:
        alt = ['Bahçe El Aletleri'] + [('El Aletleri' if a == 'Bahçe El Aletleri' else a) for a in alt]
    return ana or 'ekipman', alt

def oku(f):
    raw = open(f, encoding='utf-8-sig').read()
    return list(csv.DictReader(raw.splitlines(), delimiter=csv.Sniffer().sniff(raw[:5000]).delimiter))

def kayitlar(R):
    ack = {}
    for f in sorted(os.listdir(V)):
        if re.match(r'ekipman-aciklama-\d+\.json$', f): ack.update(json.load(open(os.path.join(V, f), encoding='utf-8')))
    simdi = datetime.now(timezone.utc).isoformat().replace('+00:00', 'Z')
    out = {}
    for r in R:
        if r.get('Silindi mi?') == 'true': continue
        slug = r['Slug'].strip()
        sf, ind = sayi(r['Satış Fiyatı']), sayi(r['İndirimli Fiyatı'])
        fiyat, eski = (ind, sf) if ind and sf and ind < sf else (sf, None)
        stok = int(sum(sayi(v) or 0 for k, v in r.items() if k.startswith('Stok:')))
        gor = [IMG.match(u.strip()).group(1) for u in r['Resim URL'].split(';') if IMG.match(u.strip())]
        ana, alt = kategori(r['Kategoriler'])
        etk = r.get('Etiketler') or ''
        kdv = 10 if 'kdv_10' in etk else 20
        a = ack.get(slug) or {}
        aktif = r.get('Satış Kanalı:hasturkgubre') == 'VISIBLE' and r.get('Varyant Aktiflik') != 'false'
        c = {'yeni': True, 'aktif': aktif, 'urun_id': r['Ürün Grup ID'].strip(), 'id': r['Varyant ID'].strip(),
             'ad': r['İsim'].strip(), 'marka': (r['Marka'] or '').strip(), 'kategori': ana, 'alt': alt,
             'fiyat': fiyat, 'eski': eski, 'stok': stok, 'kdv': kdv,
             'sku': (r['SKU'] or '').strip(), 'barkod': (r['Barkod Listesi'] or '').split(';')[0].strip(),
             'img': gor[0] + '/image_540.webp' if gor else '', 'galeri': [g + '/image_1080.webp' for g in gor[:12]],
             'aciklama': a.get('aciklama', ''), 'metab': a.get('meta_baslik', ''), 'meta': a.get('meta', ''),
             'desi': sayi(r.get('Desi')), 'guncelleme': simdi}
        out[slug] = c
    return out

def istek(yontem, yol, veri=None):
    tok = os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected')
    q = urllib.request.Request(API + yol, data=veri, method=yontem, headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(q, timeout=60) as r: return r.read()

def main():
    if len(sys.argv) < 2: sys.exit('kullanım: tohumexpress-ekipman-ekle.py <csv> [--kv] [--metin]')
    U = kayitlar(oku(sys.argv[1]))
    eksik = [s for s, c in U.items() if not c['aciklama']]
    json.dump(U, open(os.path.join(V, 'ekipman-urunler.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump({s: [c['ad'], c['marka'], c['fiyat'], c['eski'], 1 if c['stok'] > 0 else 0, c['img'], c['alt'][-1] if c['alt'] else '', c['kategori']] for s, c in U.items() if c['aktif']},
              open(os.path.join(V, 'ekipman-site.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(len(U), 'ürün;', sum(c['aktif'] for c in U.values()), 'aktif;', sum(c['kategori'] == 'ekipman' for c in U.values()), 'ekipman;',
          sum(c['kategori'] == 'hasere' for c in U.values()), 'haşere; açıklaması eksik:', len(eksik))
    if '--kv' not in sys.argv: return
    if eksik: sys.exit('açıklaması yazılmamış ürün var, KV\'ye yazılmadı: ' + ', '.join(eksik[:5]))
    K = json.loads(istek('GET', '/values/katalog'))
    yeni = guncel = 0
    for s, c in U.items():
        if s not in K: K[s] = c; yeni += 1
        elif '--metin' in sys.argv and K[s].get('yeni'):
            for f in ('aciklama', 'metab', 'meta', 'alt', 'kategori', 'galeri', 'img'): K[s][f] = c[f]
            guncel += 1
    istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode())
    print('KV: eklenen', yeni, '| metni yenilenen', guncel)

if __name__ == '__main__':
    main()
