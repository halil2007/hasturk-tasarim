#!/usr/bin/env python3
"""Tohum Express: Cloudflare'den Türk sunucusuna DNS geçişi ve geri dönüş.

  python3 sunucu/gecis.py durum
  python3 sunucu/gecis.py dene  --ip 1.2.3.4      # yeni sunucu bu IP'de doğru yanıt veriyor mu (DNS'e dokunmaz)
  python3 sunucu/gecis.py gec   --ip 1.2.3.4      # Custom Domain bağını kaldırır, A kaydı (DNS only) açar, Cloudflare cron'larını kapatır
  python3 sunucu/gecis.py geri                    # A kayıtlarını siler, Custom Domain'i ve cron'ları geri getirir

Cloudflare API'si CLOUDFLARE_API_TOKEN ile çağrılır (Zone DNS Edit + Workers Scripts Edit yetkisi gerekir).
Worker silinmez; geri dönüş her zaman mümkündür.
"""
import json, os, ssl, subprocess, sys, urllib.request

HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
ZONE = '5a5433029802410fc6d24007a491b199'  # tohumexpress.com
WORKER = 'tohumexpress'
ALANLAR = ['tohumexpress.com', 'www.tohumexpress.com']
CRONLAR = ['5 6 * * *', '12 * * * *']
API = 'https://api.cloudflare.com/client/v4'


def istek(yontem, yol, govde=None):
    token = os.environ.get('CLOUDFLARE_API_TOKEN') or sys.exit('CLOUDFLARE_API_TOKEN gerekli')
    ca = os.environ.get('SSL_CERT_FILE') or ('/root/.ccr/ca-bundle.crt' if os.path.exists('/root/.ccr/ca-bundle.crt') else None)
    ctx = ssl.create_default_context(cafile=ca)
    r = urllib.request.Request(API + yol, method=yontem, data=None if govde is None else json.dumps(govde).encode(),
                               headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(r, context=ctx, timeout=60) as y:
            return json.load(y)
    except urllib.error.HTTPError as e:
        j = json.loads(e.read() or b'{}')
        sys.exit(f'Cloudflare hatası {e.code} {yontem} {yol}: {j.get("errors")}')


def ozel_alanlar():
    return [d for d in istek('GET', f'/accounts/{HESAP}/workers/domains')['result'] if d['hostname'] in ALANLAR]


def a_kayitlari():
    return [r for r in istek('GET', f'/zones/{ZONE}/dns_records?per_page=100')['result'] if r['name'] in ALANLAR and r['type'] in ('A', 'AAAA', 'CNAME')]


def durum():
    print('Custom Domain (Cloudflare worker):', [d['hostname'] for d in ozel_alanlar()] or 'yok')
    for r in a_kayitlari():
        print(f"DNS {r['type']} {r['name']} → {r['content']} (Cloudflare proxy: {'açık' if r.get('proxied') else 'kapalı'})")
    print('Cloudflare cron:', [s['cron'] for s in istek('GET', f'/accounts/{HESAP}/workers/scripts/{WORKER}/schedules')['result']['schedules']] or 'kapalı')


def dene(ip):
    hata = 0
    for yol in ['/', '/iletisim', '/sitemap.xml', '/yonetim']:
        c = subprocess.run(['curl', '-s', '-o', '/dev/null', '-w', '%{http_code}', '--max-time', '20', '--resolve', f'tohumexpress.com:443:{ip}',
                            '-A', 'Mozilla/5.0 gecis-denetimi', f'https://tohumexpress.com{yol}'], capture_output=True, text=True).stdout
        beklenen = '200'
        print(f'  {yol}: {c}', '✓' if c == beklenen else '✗')
        hata += c != beklenen
    return hata == 0


def gec(ip):
    if not dene(ip):
        sys.exit('Yeni sunucu her sayfada 200 vermedi: geçiş yapılmadı. (SSL sertifikası henüz yoksa --zorla ekleyin.)') if '--zorla' not in sys.argv else print('--zorla: devam ediliyor')
    for d in ozel_alanlar():
        istek('DELETE', f"/accounts/{HESAP}/workers/domains/{d['id']}"); print('Custom Domain kaldırıldı:', d['hostname'])
    for r in a_kayitlari():
        istek('DELETE', f"/zones/{ZONE}/dns_records/{r['id']}"); print('Eski kayıt silindi:', r['type'], r['name'])
    for ad in ALANLAR:
        istek('POST', f'/zones/{ZONE}/dns_records', {'type': 'A', 'name': ad, 'content': ip, 'proxied': False, 'ttl': 60}); print('A kaydı açıldı:', ad, '→', ip, '(DNS only)')
    istek('PUT', f'/accounts/{HESAP}/workers/scripts/{WORKER}/schedules', []); print('Cloudflare cron tetikleyicileri kapatıldı')
    print('\nŞimdi sunucudaki iki cron görevini açın; 10–15 dk sonra "npm run aktar-yeni" çalıştırın.')
    durum()


def geri():
    for r in a_kayitlari():
        if r['type'] == 'A':
            istek('DELETE', f"/zones/{ZONE}/dns_records/{r['id']}"); print('A kaydı silindi:', r['name'])
    mevcut = {d['hostname'] for d in ozel_alanlar()}
    for ad in ALANLAR:
        if ad not in mevcut:
            istek('PUT', f'/accounts/{HESAP}/workers/domains', {'hostname': ad, 'service': WORKER, 'zone_id': ZONE, 'environment': 'production'}); print('Custom Domain geri bağlandı:', ad)
    istek('PUT', f'/accounts/{HESAP}/workers/scripts/{WORKER}/schedules', [{'cron': c} for c in CRONLAR]); print('Cloudflare cron tetikleyicileri açıldı')
    print('\nSunucudaki cron görevlerini kapatın.')
    durum()


if __name__ == '__main__':
    k = sys.argv[1] if len(sys.argv) > 1 else 'durum'
    ip = sys.argv[sys.argv.index('--ip') + 1] if '--ip' in sys.argv else None
    if k in ('dene', 'gec') and not ip:
        sys.exit('--ip <yeni sunucu IP> gerekli')
    {'durum': durum, 'dene': lambda: dene(ip), 'gec': lambda: gec(ip), 'geri': geri}.get(k, lambda: sys.exit(__doc__))()
