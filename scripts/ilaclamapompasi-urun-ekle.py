#!/usr/bin/env python3
# ilaclamapompasi.com.tr ürünleri: Tohum Express'e eklenen listedeki (veri/tohumexpress/ekipman-urunler.json) ilaçlama pompaları
# ve yedek parçaları; fiyat, stok, ikas kimlikleri, SKU, barkod ve görseller oradan, açıklama/meta bu siteye özel
# (veri/ilaclamapompasi/aciklama.json). Yorumlar Tohum Express'teki yorum dosyasından (veri/tohumexpress/yorumlar-ek.json).
#   python3 scripts/ilaclamapompasi-urun-ekle.py            # veri dosyaları
#   CLOUDFLARE_API_TOKEN=... python3 scripts/ilaclamapompasi-urun-ekle.py --kv [--metin]   # canlı kataloğa yaz
import json, os, sys, urllib.request

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(KOK, 'veri', 'ilaclamapompasi')
API = 'https://api.cloudflare.com/client/v4/accounts/b2b24cfb7e9f7306c5b8f438c49c9bb1/storage/kv/namespaces/499a639b3f1b4d54a09ccd87c6407b5a'

def istek(yontem, yol, veri=None):
    q = urllib.request.Request(API + yol, data=veri, method=yontem, headers={'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected'), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(q, timeout=60) as r: return r.read()
    except urllib.error.HTTPError as e:
        if e.code == 404: return None
        raise

# Bu sitede alt kategori adları tam ve tutarlı yazılır (kullanıcı isteği): Tohum Express'teki adlar buraya çevrilir
ADLAR = {'Akülü / Şarjlı İlaçlama Pompaları': 'Akülü İlaçlama Pompaları', 'El Tipi İlaçlama Pompası': 'El Tipi İlaçlama Pompaları',
         'İlaçlama Pompası Yedek Parçası': 'Pompa Yedek Parçaları'}

def main():
    te = json.load(open(os.path.join(KOK, 'veri', 'tohumexpress', 'ekipman-urunler.json'), encoding='utf-8'))
    ack = json.load(open(os.path.join(V, 'aciklama.json'), encoding='utf-8')) if os.path.exists(os.path.join(V, 'aciklama.json')) else {}
    U = {}
    for s, c in te.items():
        if 'İlaçlama Pompaları' not in c['alt']: continue
        u = dict(c); u['kategori'] = 'pompa'; u['alt'] = [ADLAR.get(a, a) for a in c['alt'] if a != 'İlaçlama Pompaları']
        if 'litolan' in s: u['stok'] = 0; u['aktif'] = True  # Litolan pompaları gelmeyecek: sitede "stokta yok" görünür (kullanıcı isteği)
        a = ack.get(s) or {}
        u['aciklama'], u['metab'], u['meta'] = a.get('aciklama', ''), a.get('meta_baslik', ''), a.get('meta', '')
        U[s] = u
    # Yalnız bu siteye (Tohum Express ekipman listesinin dışından) eklenen ürünler, ör. Pomsan K-53 (scripts/pomsan-k53-kv.py)
    ek = os.path.join(V, 'ek-urunler.json')
    for s, u in (json.load(open(ek, encoding='utf-8')) if os.path.exists(ek) else {}).items():
        if s not in U:
            a = ack.get(s) or {}
            U[s] = {**u, 'aciklama': a.get('aciklama', u.get('aciklama', '')), 'metab': a.get('meta_baslik', u.get('metab', '')), 'meta': a.get('meta', u.get('meta', ''))}
    os.makedirs(V, exist_ok=True)
    json.dump(U, open(os.path.join(V, 'urunler.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    Y = json.load(open(os.path.join(KOK, 'veri', 'tohumexpress', 'yorumlar-ek.json'), encoding='utf-8'))
    json.dump({s: L for s, L in Y.items() if s in U}, open(os.path.join(V, 'yorumlar.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    eksik = [s for s, u in U.items() if not u['aciklama']]
    print(len(U), 'ürün;', sum(u['aktif'] for u in U.values()), 'aktif; yorumlu', sum(1 for s in U if s in Y), '; açıklaması eksik', len(eksik))
    if '--kv' not in sys.argv: return
    if eksik: sys.exit('açıklaması eksik ürün var')
    b = istek('GET', '/values/katalog'); K = json.loads(b) if b else {}
    n = m = 0
    for s, u in U.items():
        if s not in K: K[s] = u; n += 1
        if 'litolan' in s: K[s]['stok'] = 0; K[s]['aktif'] = True
        if s in K and '--metin' in sys.argv and K[s] is not u:
            for f in ('aciklama', 'metab', 'meta', 'alt', 'kategori', 'galeri', 'img'): K[s][f] = u[f]
            m += 1
    istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode())
    print('KV: eklenen', n, '| güncellenen', m)

if __name__ == '__main__':
    main()
