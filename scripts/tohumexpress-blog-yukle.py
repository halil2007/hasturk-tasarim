#!/usr/bin/env python3
# Zamanlı blog yazılarını (veri/tohumexpress/blog/takvim/*.json) Tohum Express KV deposuna yazar: "blog:<slug>" + "blog:dizin".
# Yazı "tarih" anına kadar sitede görünmez (src/tohumexpress/blog-api.js), o an gelince kendiliğinden yayına girer ve
# saatlik zamanlayıcı adresini IndexNow ile arama motorlarına bildirir.
# Panelden düzenlenmiş yazıların (kaynak alanı "plan" olmayan) üzerine yazılmaz. Önce kalite kapısı çalıştırılır.
#   CLOUDFLARE_API_TOKEN=... python3 scripts/tohumexpress-blog-yukle.py [--dene]
import hashlib, html, json, os, subprocess, sys, urllib.request

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIZIN = os.path.join(KOK, 'veri', 'tohumexpress', 'blog', 'takvim')
KAPAK = os.path.join(KOK, 'veri', 'tohumexpress', 'gorsel', 'blog', 'kapak')
HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
NS = 'bbb7fc66714d485d868ba1fcfde25a30'
API = f'https://api.cloudflare.com/client/v4/accounts/{HESAP}/storage/kv/namespaces/{NS}'
TOKEN = os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected')
e = lambda s: html.escape(str(s or ''), quote=True)

def istek(yontem, yol, veri=None, ham=False):
    q = urllib.request.Request(API + yol, data=None if veri is None else json.dumps(veri).encode(), method=yontem,
                               headers={'Authorization': 'Bearer ' + TOKEN, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(q, timeout=60) as r: b = r.read()
    except urllib.error.HTTPError as x:
        if x.code == 404 and ham: return None
        raise
    return b if ham else json.loads(b)

def kv_oku(k):
    b = istek('GET', '/values/' + urllib.request.quote(k, safe=''), ham=True)
    return json.loads(b) if b else None

def html_yap(y):
    h = y['icerik'].strip()
    if y.get('sss'): h += '\n<h2>Sık sorulanlar</h2>\n' + '\n'.join(f"<h3>{e(q['soru'])}</h3>\n<p>{e(q['cevap'])}</p>" for q in y['sss'])
    if y.get('kaynaklar'): h += '\n<h2>Kaynaklar</h2>\n<ul>' + ''.join(f'<li><a href="{e(k["url"])}" rel="noopener" target="_blank">{e(k["ad"])}</a></li>' for k in y['kaynaklar']) + '</ul>'
    return h

KAYNAKLAR = json.load(open(os.path.join(KAPAK, 'KAYNAK.json'), encoding='utf-8')) if os.path.exists(os.path.join(KAPAK, 'KAYNAK.json')) else {}

def main():
    dene = '--dene' in sys.argv
    r = subprocess.run(['node', 'scripts/tohumexpress-blog-kontrol.mjs'], cwd=KOK, env={**os.environ, 'TAM': '1'})
    if r.returncode: sys.exit('kalite kapısı geçilmedi; yükleme yapılmadı')
    Y = [json.load(open(os.path.join(DIZIN, f), encoding='utf-8')) for f in sorted(os.listdir(DIZIN)) if f.endswith('.json')]
    D = kv_oku('blog:dizin') or []
    var = {x['slug']: x for x in D}
    yaz, atla = [], []
    for y in Y:
        kapak = f"/g/blog/kapak/{y['slug']}.webp" if os.path.exists(os.path.join(KAPAK, y['slug'] + '.webp')) else None
        kk = KAYNAKLAR.get(y['slug']) or {}
        govde = {'slug': y['slug'], 'baslik': y['baslik'], 'metab': y.get('seo_baslik') or y['baslik'], 'meta': y['meta'], 'ozet': y['ozet'],
                 'kategori': y['kategori'], 'kapak': kapak, 'kapak_alt': y.get('kapak_alt') or y['baslik'],
                 'kapak_atif': (f"{kk.get('yazar') or 'Wikimedia Commons'}, {kk.get('lisans')}" if kapak and kk and not str(kk.get('lisans', '')).upper().startswith(('CC0', 'PUBLIC', 'PD', 'PDM')) else None), 'html': html_yap(y), 'sss': y.get('sss', []), 'urunler': y.get('urunler', []),
                 'durum': 'yayinda', 'tarih': y['tarih'], 'guncelleme': y['tarih'], 'statik': False, 'gizli': False, 'kaynak': 'plan'}
        surum = hashlib.sha1(json.dumps(govde, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:12]
        govde['surum'] = surum
        o = var.get(y['slug'])
        if o and o.get('surum') == surum: continue
        if o:
            mevcut = kv_oku('blog:' + y['slug'])
            if mevcut and mevcut.get('kaynak') != 'plan': atla.append(y['slug']); continue
        yaz.append(govde)
    print(f'{len(Y)} yazı · yazılacak {len(yaz)} · panelde düzenlendiği için atlanan {len(atla)}')
    if dene or not yaz: return
    for i in range(0, len(yaz), 100):
        istek('PUT', '/bulk', [{'key': 'blog:' + g['slug'], 'value': json.dumps(g, ensure_ascii=False)} for g in yaz[i:i + 100]])
    oz = lambda g: {'slug': g['slug'], 'baslik': g['baslik'], 'ozet': g['ozet'], 'kategori': g['kategori'], 'kapak': g['kapak'], 'durum': g['durum'],
                    'tarih': g['tarih'], 'guncelleme': g['guncelleme'], 'statik': False, 'gizli': False, 'surum': g['surum']}
    yeni = {g['slug'] for g in yaz}
    D = [x for x in (kv_oku('blog:dizin') or []) if x['slug'] not in yeni] + [oz(g) for g in yaz]
    istek('PUT', '/bulk', [{'key': 'blog:dizin', 'value': json.dumps(D, ensure_ascii=False)}])
    print('yüklendi:', len(yaz), '| dizin:', len(D))

if __name__ == '__main__':
    main()
