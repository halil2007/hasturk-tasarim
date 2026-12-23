#!/usr/bin/env python3
"""HasTürk Tahsilat worker'ını Cloudflare API ile yayınlar (wrangler gerekmez).
Kullanım: python3 scripts/hasturk-tahsilat-yayinla.py
- Canlı ayarları okur; KV (TAHSILAT) ve var olan sırlar (keep_bindings) korunur, zamanlayıcıya dokunulmaz.
- Alt klasörlerdeki modüller (saglayici/, sayfa/) yollarıyla yüklenir."""
import json, os, subprocess, sys, time, urllib.request, uuid

HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
AD = 'hasturk-tahsilat'
KV_ID = 'eb49ad6f8da747a1b609fced9bfccc1b'
KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'hasturk-tahsilat')
API = 'https://api.cloudflare.com/client/v4/accounts/%s/workers/scripts/%s' % (HESAP, AD)
TOKEN = os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected')


def istek(yol, govde=None, yontem='GET', tur='application/json'):
    for deneme in range(6):
        r = urllib.request.Request(API + yol, data=govde, method=yontem, headers={'Authorization': 'Bearer ' + TOKEN, 'Content-Type': tur})
        try:
            j = json.loads(urllib.request.urlopen(r, timeout=120).read())
        except urllib.error.HTTPError as e:
            j = json.loads(e.read() or b'{}')
        if any(x.get('code') == 971 for x in j.get('errors') or []):
            time.sleep(15 * (deneme + 1)); continue
        break
    if not j.get('success'): sys.exit('Hata (%s %s): %s' % (yontem, yol or '/', j.get('errors')))
    return j


def main():
    canli = istek('/settings')['result']
    baglar = canli.get('bindings') or []
    kv = [b for b in baglar if b.get('type') == 'kv_namespace']
    if not any(b.get('name') == 'TAHSILAT' and b.get('namespace_id') == KV_ID for b in kv):
        sys.exit('Canlı KV bağlantısı beklenenden farklı, durduruldu: %s' % kv)
    print('canlı bağlantılar:', ', '.join('%s(%s)' % (b.get('name'), b.get('type')) for b in baglar))
    subprocess.run(['node', os.path.join(KOK, 'statik-paketle.mjs')], check=True)
    moduller = []
    for kok, klasorler, dosyalar in os.walk(KOK):
        klasorler[:] = [k for k in klasorler if k != 'statik']
        for f in dosyalar:
            if f.endswith('.js'): moduller.append(os.path.relpath(os.path.join(kok, f), KOK))
    moduller.sort()
    meta = {'main_module': 'worker.js', 'compatibility_date': canli.get('compatibility_date') or '2026-11-01',
            'compatibility_flags': canli.get('compatibility_flags') or [],
            'bindings': [b for b in baglar if b.get('type') not in ('secret_text', 'secret_key')],
            'keep_bindings': ['secret_text', 'secret_key']}
    sinir = '----ht' + uuid.uuid4().hex
    parca = [('--%s\r\nContent-Disposition: form-data; name="metadata"\r\nContent-Type: application/json\r\n\r\n%s\r\n' % (sinir, json.dumps(meta))).encode()]
    for f in moduller:
        parca.append(('--%s\r\nContent-Disposition: form-data; name="%s"; filename="%s"\r\nContent-Type: application/javascript+module\r\n\r\n' % (sinir, f, f)).encode())
        parca.append(open(os.path.join(KOK, f), 'rb').read() + b'\r\n')
    parca.append(('--%s--\r\n' % sinir).encode())
    istek('', b''.join(parca), 'PUT', 'multipart/form-data; boundary=' + sinir)
    print('kod yüklendi:', ', '.join(moduller))
    print('yayında: https://%s.halilc2007.workers.dev' % AD)


if __name__ == '__main__':
    main()
