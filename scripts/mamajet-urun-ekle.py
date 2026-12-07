#!/usr/bin/env python3
# mamajet.net ürünleri: Pet Shop kataloğu (veri/petshop/urunler.json, ikas dışa aktarımı) canlı katalog biçimine çevrilir.
# Ad, marka, açıklama, meta, fiyat, indirimli fiyat, stok, KDV, SKU, barkod, desi ve görseller kaynaktan aynen alınır.
# Kategori: kategori_yolu ("Kedi Ürünleri>Kedi Kumu") → Pet Shop kategori ağacı (veri/petshop/kategoriler.json).
# Görseller Tohum Express görsel deposunda (/g/petshop/…); mamajet.net bunları kendi adresinden verir (gorsel.js).
#   python3 scripts/mamajet-urun-ekle.py                    # veri/mamajet/urunler.json yazar, özet
#   CLOUDFLARE_API_TOKEN=... python3 scripts/mamajet-urun-ekle.py --kv    # canlı kataloğa ekler (var olan ürünlere dokunmaz)
#   ... --kv --kategori                                                   # var olan ürünlerin yalnız kategori/alt kategorisini de günceller
import importlib.util, json, os, re, sys, urllib.request

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(KOK, 'veri', 'mamajet')
API = 'https://api.cloudflare.com/client/v4/accounts/b2b24cfb7e9f7306c5b8f438c49c9bb1/storage/kv/namespaces/bce5c68384e14ef2babe98de4d25c091'
sp = importlib.util.spec_from_file_location('petshop_sablon', os.path.join(KOK, 'scripts', 'petshop-sablon.py'))
PS = importlib.util.module_from_spec(sp); sp.loader.exec_module(PS)

def istek(yontem, yol, veri=None):
    q = urllib.request.Request(API + yol, data=veri, method=yontem, headers={'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(q, timeout=60) as r: return r.read()
    except urllib.error.HTTPError as e:
        if e.code == 404: return None
        raise

def sayi(x):
    try: return float(x) if x not in (None, '', 'None') else None
    except (TypeError, ValueError): return None

def gorsel(g, boy):  # '/g/petshop/<id>/image_1080.webp' → 'petshop/<id>/image_<boy>.webp'
    return re.sub(r'/image_\d+\.', '/image_' + str(boy) + '.', g[3:]) if isinstance(g, str) and g.startswith('/g/') else ''

def kucuk(t): return str(t).replace('I', 'ı').replace('İ', 'i').lower()

# Alt kırılım (3. seviye) ürün adından, yalnız adda açıkça yazıyorsa; yanlış 2. seviyede olanlar düzeltilir.
# Dönüş: [2. seviye, 3. seviye…] (kategori süzgeci listedeki her adla eşleşir; 2. seviye bağlantısı tümünü gösterir)
def alt_duzelt(ad, kat, alt):
    a = kucuk(ad); L = []
    if 'krema kaşığı' in a: alt = 'Kedi Aksesuarları'; L = ['Kedi Mama ve Su Kabı']  # mama değil, besleme kaşığı
    elif alt == 'Kedi Maması':
        if 'yavru' in a or 'kitten' in a: L = ['Yavru Kedi Maması']
        elif 'kısır' in a or 'sterilised' in a or 'urinary' in a: L = ['Kısırlaştırılmış Kedi Maması']
        else: L = ['Yetişkin Kedi Maması']
    elif alt == 'Kedi Kumu':
        if 'koku giderici' in a: L = ['Kedi Kumu Koku Giderici']
        elif 'bentonit' in a: L = ['Bentonit Kedi Kumu']
    elif alt == 'Kedi Aksesuarları':
        if 'tuvalet' in a: L = ['Kedi Tuvaleti ve Kum Kabı']
        elif 'taşıma' in a: L = ['Kedi Taşıma Çantası']
        elif 'tasma' in a: L = ['Kedi Tasması']
        elif any(x in a for x in ('tarağ', 'tarak', 'fırça', 'tüy')): L = ['Kedi Tüy ve Tırnak Bakımı']
    elif alt == 'Vitaminler ve Ek Besinler':
        if 'macun' in a or 'paste' in a: L = ['Kedi Macunu']
        elif 'çimi' in a: L = ['Kedi Çimi']
    elif alt == 'Köpek Maması':
        if 'yavru' in a or 'puppy' in a: L = ['Yavru Köpek Maması']
        else: L = ['Yetişkin Köpek Maması']
        if 'büyük ırk' in a: L.append('Büyük Irk Köpek Maması')
    elif alt == 'Köpek Aksesuarları':
        if 'ped' in a: L = ['Çiş Pedi ve Dışkı Torbası']
    return [alt] + L if alt else []

def donustur(u):
    yol = PS._yol(u); a = PS._ana_bul(yol); alt = PS._alt_bul(a, yol) if a else ''
    fiyat, ind = sayi(u.get('fiyat')) or 0, sayi(u.get('indirimli'))
    eski = None
    if ind and 0 < ind < fiyat: eski, fiyat = fiyat, ind
    G = [g for g in (u.get('gorseller') or []) if isinstance(g, str) and g.startswith('/g/')]
    st = sayi(u.get('stok'))
    c = {'yeni': True, 'aktif': u.get('aktif') is not False, 'urun_id': u.get('id') or '', 'ad': u['ad'], 'marka': u.get('marka') or '',
         'kategori': a['slug'] if a else 'kedi', 'alt': alt_duzelt(u['ad'], a['slug'] if a else 'kedi', alt), 'fiyat': round(fiyat, 2), 'eski': round(eski, 2) if eski else None,
         'stok': None if u.get('stoksuz_sat') else int(st or 0), 'kdv': int(sayi(u.get('kdv')) or 20), 'sku': u.get('sku') or '', 'barkod': u.get('barkod') or '',
         'img': gorsel(G[0], 540) if G else '', 'galeri': [gorsel(g, 1080) for g in G[:8]],
         'aciklama': u.get('aciklama') or '', 'metab': u.get('metab') or '', 'meta': u.get('meta') or '', 'desi': sayi(u.get('desi'))}
    if u.get('google_kategori'): c['gkat'] = str(u['google_kategori'])
    S = []
    for x in u.get('varyantlar') or []:
        if not isinstance(x, dict) or not x.get('ad') or x.get('aktif') is False: continue
        f, i = sayi(x.get('fiyat')) or 0, sayi(x.get('indirimli')); e = None
        if i and 0 < i < f: e, f = f, i
        xs = sayi(x.get('stok'))
        S.append({'deger': str(x['ad'])[:60], 'fiyat': round(f, 2), 'eski': round(e, 2) if e else None, 'stok': int(xs or 0), 'var': bool(xs and xs > 0),
                  'img': gorsel(x.get('gorsel'), 540), 'id': x.get('id') or '', 'sku': x.get('sku') or '', 'barkod': x.get('barkod') or ''})
    if S:
        c['secenekler'] = S; tip = ((u['varyantlar'][0].get('degerler') or [{}])[0].get('tip') or 'Seçenek'); c['secenekTip'] = str(tip)[:40]
        uc = [x for x in S if x['var']] or S; en = min(uc, key=lambda x: x['fiyat']); c['fiyat'], c['eski'] = en['fiyat'], en['eski']
        c['stok'] = sum(x['stok'] for x in S)
    return c

def main():
    d = json.load(open(os.path.join(KOK, 'veri', 'petshop', 'urunler.json'), encoding='utf-8'))
    L = d['urunler'] if isinstance(d, dict) else d
    U = {u['slug']: donustur(u) for u in L if re.fullmatch(r'[a-z0-9-]{2,120}', u.get('slug') or '')}
    os.makedirs(V, exist_ok=True)
    json.dump(U, open(os.path.join(V, 'urunler.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    from collections import Counter
    print(len(U), 'ürün; aktif', sum(c['aktif'] for c in U.values()), '; stokta', sum(1 for c in U.values() if c['stok'] is None or c['stok'] > 0),
          '; görselsiz', sum(1 for c in U.values() if not c['img']), '; açıklamasız', sum(1 for c in U.values() if not c['aciklama']))
    print('kategoriler', dict(Counter(c['kategori'] for c in U.values())), '; alt kategorisiz', sum(1 for c in U.values() if not c['alt']))
    if '--kv' not in sys.argv: return
    b = istek('GET', '/values/katalog'); K = json.loads(b) if b else {}
    n = m = 0
    for s, c in U.items():
        if s not in K: K[s] = c; n += 1
        elif '--kategori' in sys.argv and (K[s].get('alt') != c['alt'] or K[s].get('kategori') != c['kategori']):  # yalnız kategori alanları güncellenir
            K[s]['alt'], K[s]['kategori'] = c['alt'], c['kategori']; m += 1
    istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode())
    print('KV: eklenen', n, '| kategorisi güncellenen', m, '| toplam', len(K))

if __name__ == '__main__':
    main()
