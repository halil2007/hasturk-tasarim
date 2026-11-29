#!/usr/bin/env python3
# Ürün görsellerini (veri/tohumexpress/gorsel/) boyutlayıp tohumexpress.com/g/ deposuna (Gorsel Durable Object) yükler.
# Yalnız henüz yüklenmemiş dosyalar gönderilir. Yükleme anahtarı depoda tutulmaz: yoksa yenisi üretilir ve Worker gizlisi
# GORSEL_YUKLE olarak kaydedilir (anahtar yalnız bu makinede, geçici klasörde kalır).
#   CLOUDFLARE_API_TOKEN=... python3 scripts/tohumexpress-gorsel-yukle.py
import importlib.util, json, os, secrets, subprocess, sys, tempfile, urllib.request
from concurrent.futures import ThreadPoolExecutor

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('yayin', os.path.join(KOK, 'scripts', 'tohumexpress-taslak-yayinla.py'))
Y = importlib.util.module_from_spec(spec); spec.loader.exec_module(Y)
SITE = os.environ.get('TE_SITE', 'https://tohumexpress.com')
ANAHTAR_DOSYA = os.path.join(tempfile.gettempdir(), 'te-gorsel-anahtar.txt')

def anahtar():
    if os.environ.get('GORSEL_YUKLE'): return os.environ['GORSEL_YUKLE']
    if os.path.exists(ANAHTAR_DOSYA): return open(ANAHTAR_DOSYA).read().strip()
    a = secrets.token_hex(32)
    d = tempfile.mkdtemp(prefix='te-gizli-')
    json.dump({'name': 'tohumexpress', 'main': 'w.js', 'compatibility_date': '2025-09-01'}, open(os.path.join(d, 'wrangler.json'), 'w'))
    open(os.path.join(d, 'w.js'), 'w').write('export default {}')
    env = {**os.environ, 'CLOUDFLARE_ACCOUNT_ID': Y.HESAP}; env.setdefault('CLOUDFLARE_API_TOKEN', 'proxy-injected')
    r = subprocess.run(['npx', '-y', 'wrangler@4', 'secret', 'put', 'GORSEL_YUKLE'], cwd=d, env=env, input=a, text=True)
    if r.returncode: sys.exit('gizli kaydedilemedi')
    open(ANAHTAR_DOSYA, 'w').write(a); os.chmod(ANAHTAR_DOSYA, 0o600)
    return a

def istek(yontem, yol='', veri=None, a=''):
    q = urllib.request.Request(SITE + '/api/gorsel' + yol, data=veri, method=yontem, headers={'x-yukle': a, 'User-Agent': 'te-gorsel-yukle'})
    with urllib.request.urlopen(q, timeout=120) as r: return r.read()

def main():
    a = anahtar()
    hedef = tempfile.mkdtemp(prefix='te-gorsel-')
    Y.gorsel_hazirla(hedef)
    kok = os.path.join(hedef, 'g'); tum = []
    for k, _, fs in os.walk(kok):
        for f in fs: tum.append(os.path.relpath(os.path.join(k, f), kok).replace(os.sep, '/'))
    for deneme in range(10):
        try: var = set(json.loads(istek('GET', a=a))); break
        except Exception as e: print('liste bekleniyor:', e); import time; time.sleep(6)
    else: sys.exit('liste alınamadı')
    eksik = [y for y in sorted(tum) if y not in var]
    print('toplam', len(tum), '| yüklü', len(var), '| yüklenecek', len(eksik))
    def gonder(y):
        for d in range(4):
            try: istek('PUT', '?y=' + urllib.request.quote(y), open(os.path.join(kok, y), 'rb').read(), a); return 1
            except Exception as e: hata = e
        print('HATA', y, hata); return 0
    with ThreadPoolExecutor(6) as h: n = sum(h.map(gonder, eksik))
    print('yüklendi:', n)

if __name__ == '__main__':
    main()
