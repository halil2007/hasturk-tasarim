#!/usr/bin/env python3
"""HasTürk Bayi worker'ını Cloudflare API ile yayınlar (wrangler gerekmez).
Kullanım: CLOUDFLARE_API_TOKEN=... python3 scripts/hasturk-bayi-yayinla.py
- Statik dosyaları statik.gen.js'e paketler, modülleri tek istekle yükler.
- KV bağlantısı (BAYI), workers.dev adresi ve sabah hatırlatma zamanlayıcısı ayarlanır.
Ürün/örnek veri yüklemez: bkz. scripts/hasturk-bayi-urunler.mjs ve scripts/hasturk-bayi-demo.mjs."""
import json, os, subprocess, sys, urllib.request, uuid

HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
AD = 'hasturk-bayi'
KV_ID = '554e3b5231cf425c8d7b3bc4ccc32e21'
CRON = ['5 6 * * *']  # 09:05 TSİ
KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'hasturk-bayi')
API = 'https://api.cloudflare.com/client/v4/accounts/%s/workers/scripts/%s' % (HESAP, AD)
TOKEN = os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected')


def istek(yol, govde=None, yontem='GET', tur='application/json'):
    r = urllib.request.Request(API + yol, data=govde, method=yontem, headers={'Authorization': 'Bearer ' + TOKEN, 'Content-Type': tur})
    try:
        j = json.loads(urllib.request.urlopen(r, timeout=120).read())
    except urllib.error.HTTPError as e:
        j = json.loads(e.read() or b'{}')
    if not j.get('success'): sys.exit('Hata (%s %s): %s' % (yontem, yol or '/', j.get('errors')))
    return j


def main():
    subprocess.run(['node', os.path.join(KOK, 'statik-paketle.mjs')], check=True)
    moduller = sorted(f for f in os.listdir(KOK) if f.endswith('.js'))
    meta = {'main_module': 'worker.js', 'compatibility_date': '2026-11-01',
            'bindings': [{'type': 'kv_namespace', 'name': 'BAYI', 'namespace_id': KV_ID}]}
    sinir = '----hb' + uuid.uuid4().hex
    parca = [('--%s\r\nContent-Disposition: form-data; name="metadata"\r\nContent-Type: application/json\r\n\r\n%s\r\n' % (sinir, json.dumps(meta))).encode()]
    for f in moduller:
        parca.append(('--%s\r\nContent-Disposition: form-data; name="%s"; filename="%s"\r\nContent-Type: application/javascript+module\r\n\r\n' % (sinir, f, f)).encode())
        parca.append(open(os.path.join(KOK, f), 'rb').read() + b'\r\n')
    parca.append(('--%s--\r\n' % sinir).encode())
    istek('', b''.join(parca), 'PUT', 'multipart/form-data; boundary=' + sinir)
    print('kod yüklendi:', ', '.join(moduller))
    istek('/subdomain', json.dumps({'enabled': True, 'previews_enabled': False}).encode(), 'POST')
    istek('/schedules', json.dumps([{'cron': c} for c in CRON]).encode(), 'PUT')
    print('yayında: https://%s.halilc2007.workers.dev' % AD)


if __name__ == '__main__':
    main()
