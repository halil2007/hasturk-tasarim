#!/usr/bin/env python3
# Toprak Karışımları: başlangıç verisini Tohum Express'in KV deposundan kopyalar (yalnız izin listesindeki anahtarlar).
# Kopyalanır: katalog (ürün, fiyat, stok), depo stokları, ödeme (Ziraat Katılım + havale/IBAN), e-posta ve SMS ayarları,
# uygulama ayarları, genel kuponlar, kişiselleştirme setleri, Ürün Bul verisi.
# Kopyalanmaz: siparişler, müşteriler, üyeler, mesajlar, sepetler, istatistik, blog yazıları ve alan adına bağlı ayarlar
# (Turnstile, arama motoru doğrulama, IndexNow, Google/ölçüm): bunlar yeni sitenin panelinden ayrıca girilir.
# Değerler ekrana yazılmaz. Panel ayrı olduğundan bu kopya sonradan kendiliğinden eşitlenmez; yeniden çalıştırmak
# Toprak Karışımları panelinde bu anahtarlarda yapılan değişikliklerin üzerine yazar.
#
#   CLOUDFLARE_API_TOKEN=... python3 scripts/toprakkarisimlari-kv-kopya.py
import json, os, sys, urllib.parse, urllib.request

HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
TE_KV, TK_KV = 'bbb7fc66714d485d868ba1fcfde25a30', '988168cafa494e919f76280adfa6965f'
TAM = {'katalog', 'depolar', 'depo-stok', 'dijital-urun', 'kisisel-setler', 'kupon-genel', 'urunbul-veri', 'urunbul-canli', 'urunbul-taslak',
       'ayar:pos', 'ayar:eposta', 'ayar:sms'}
ONEK = ('app:',)
MARKA_YOK = {'ayar:pos', 'ayar:sms'}  # olduğu gibi kopyalanır (banka ve SMS başlığı ayarları)
TOK = os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected')

def api(yol, veri=None, yontem='GET', tur='application/json'):
    r = urllib.request.Request('https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/namespaces/%s' % (HESAP, yol), data=veri, method=yontem,
                               headers={'Authorization': 'Bearer ' + TOK, 'Content-Type': tur})
    return urllib.request.urlopen(r, timeout=120).read()

def anahtarlar(ns):
    out, c = [], None
    while True:
        j = json.loads(api(ns + '/keys?limit=1000' + ('&cursor=' + c if c else '')))
        out += [k['name'] for k in j['result']]; c = j.get('result_info', {}).get('cursor')
        if not c: return out

def main():
    sec = [k for k in anahtarlar(TE_KV) if k in TAM or k.startswith(ONEK)]
    toplu = []
    for k in sec:
        v = api(TE_KV + '/values/' + urllib.parse.quote(k, safe='')).decode('utf-8')
        if k not in MARKA_YOK: v = v.replace('Tohum Express', 'Toprak Karışımları')  # görünen mağaza/gönderen adı; e-posta adresleri aynen
        if k == 'katalog':  # bu siteye özel ürün metinleri (açıklama, meta) korunur
            try: eski = json.loads(api(TK_KV + '/values/katalog'))
            except Exception: eski = {}
            yeni = json.loads(v)
            for s, c in yeni.items():
                for alan in ('aciklama', 'meta', 'metab'):
                    if (eski.get(s) or {}).get(alan): c[alan] = eski[s][alan]
            v = json.dumps(yeni, ensure_ascii=False)
        toplu.append({'key': k, 'value': v})
    j = json.loads(api(TK_KV + '/bulk', json.dumps(toplu).encode(), 'PUT'))
    if not j.get('success'): sys.exit('Hata: yazılamadı: %s' % j.get('errors'))
    print('kopyalandı:', len(toplu), 'anahtar:', ', '.join(sorted(sec)))

if __name__ == '__main__':
    main()
