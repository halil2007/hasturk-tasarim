#!/usr/bin/env python3
# Toprak Karışımları: panelde (KV kataloğu) açıklaması tutulan ürünlere bu siteye özel metinleri yazar
# (açıklama, meta başlık, meta açıklama; kaynak: veri/toprakkarisimlari/metin/urun.json). Yalnız Toprak Karışımları
# deposuna yazar; Tohum Express'e dokunmaz. Fiyat, stok ve diğer alanlar değişmez. Değerler ekrana yazılmaz.
#
#   CLOUDFLARE_API_TOKEN=... python3 scripts/toprakkarisimlari-kv-metin.py [--dene]
import json, os, sys, urllib.request

HESAP, TK_KV = 'b2b24cfb7e9f7306c5b8f438c49c9bb1', '988168cafa494e919f76280adfa6965f'
TOK = os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected')
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def api(yol, veri=None, yontem='GET'):
    r = urllib.request.Request('https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/namespaces/%s/%s' % (HESAP, TK_KV, yol), data=veri, method=yontem,
                               headers={'Authorization': 'Bearer ' + TOK, 'Content-Type': 'application/json'})
    return urllib.request.urlopen(r, timeout=120).read()

def main():
    U = json.load(open(os.path.join(KOK, 'veri', 'toprakkarisimlari', 'metin', 'urun.json'), encoding='utf-8'))
    K = json.loads(api('values/katalog')); n = 0
    for slug, c in K.items():
        x = U.get(slug)
        if not x: continue
        d = False
        for alan in ('aciklama', 'meta', 'metab'):
            if c.get(alan) and x.get(alan) and c[alan] != x[alan]: c[alan] = x[alan]; d = True
        n += d
    eksik = [s for s, c in K.items() if c.get('aciklama') and s not in U]
    print('güncellenecek ürün:', n, '| kendi metni olmayan (panelde açıklamalı):', len(eksik))
    if '--dene' in sys.argv: return
    j = json.loads(api('bulk', json.dumps([{'key': 'katalog', 'value': json.dumps(K, ensure_ascii=False)}]).encode(), 'PUT'))
    if not j.get('success'): sys.exit('Hata: yazılamadı: %s' % j.get('errors'))
    print('yazıldı')

if __name__ == '__main__':
    main()
