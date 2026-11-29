# Tohum Express sayfalarını Cloudflare Worker'a ("tohumexpress") yayınlar:
#   https://tohumexpress.halilc2007.workers.dev   (her zaman arama motorlarına kapalı)
#   tohumexpress.com bağlandığında: ürün adresleri ikas'takiyle aynı (/ürün-adı), eski kategori/marka/sayfa
#   adresleri yeni karşılıklarına 301 ile yönlenir; robots.txt ve sitemap.xml üretilir.
# hasturk-arama Worker'ına dokunmaz. Sayfalar ve fotoğraflar Worker koduna gömülür (statik dosya
# yüklemesi bu ortamın ağ katmanında çalışmadığı için).
#
# Kullanım (depo kökünden):
#   CLOUDFLARE_API_TOKEN=... python3 scripts/tohumexpress-taslak-yayinla.py
#   (Claude Code bulut oturumunda anahtar ağ katmanından gelir; CLOUDFLARE_API_TOKEN=proxy-injected yeterli)
#   --yerel <klasör> : yayınlamadan worker.mjs üretir (yerel sınama için)
import base64, json, os, re, shutil, subprocess, sys, tempfile

HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
TASLAK = os.path.join(KOK, 'taslak')
VERI = os.path.join(KOK, 'veri', 'tohumexpress')
TUR = {'.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg'}
ALAN = 'https://tohumexpress.com'

def dosyalar():
    out = {}
    for f in sorted(os.listdir(TASLAK)):
        if f.startswith('tohumexpress-') and f.endswith('.html'):
            out['/' + f] = [TUR['.html'], 0, open(os.path.join(TASLAK, f), encoding='utf-8').read()]
    foto = os.path.join(TASLAK, 'tohumexpress-foto')
    for f in sorted(os.listdir(foto)):
        ext = os.path.splitext(f)[1]
        if ext in ('.webp', '.png', '.jpg'):
            out['/tohumexpress-foto/' + f] = [TUR[ext], 1, base64.b64encode(open(os.path.join(foto, f), 'rb').read()).decode()]
    return out

def urunler():
    s = open(os.path.join(TASLAK, 'tohumexpress-ana-sayfa.html'), encoding='utf-8').read()
    U = set(re.findall(r"""['"]([a-z0-9-]+)['"]: \[['"]""", s))
    for f in ('toprak-gubre-site.json', 'fide-site.json'):
        U |= set(json.load(open(os.path.join(VERI, f), encoding='utf-8')))
    return sorted(u for u in U if len(u) > 3)

K = '/tohumexpress-kategori.html'
B = '/tohumexpress-bilgi.html'
# ikas'taki eski adresler → yeni adresler (301). Ürün adresleri aynı kaldığı için burada yalnız değişenler var.
YONLENDIR = {
    # ürünler (ikas'taki adresi farklı olanlar)
    '/premium-fide-topragi': '/hg-premium-fide-topragi',
    '/premium-sebze-yetistirme-topragi': '/hg-bol-verimli-sebze-topragi',
    '/dsv-lippa-lisuna-6-mix-cim-tohumu-1-kg': '/dsv-lippa-lisuna-6-mix-cim-tohumu',
    '/dsv-lippa-special4s-cim-tohumu-1-kg': '/dsv-lippa-special-4s-cim-tohumu',
    '/dsv-lippa-tamu-5-mix-cim-tohumu-1-kg': '/dsv-lippa-tamu-5-mix-cim-tohumu',
    '/altinvadi-5li-sebze-tohumu-seti': K + '?k=set',
    '/tigem-ata-tohumu-dere-otu': K + '?k=ata',
    # kategoriler ve markalar
    '/tohumlar': K + '?k=sebze', '/sebze-tohumu-1': K + '?k=sebze', '/ata-tohumu': K + '?k=ata', '/tigem': K + '?k=ata',
    '/cicek-tohumu-1': K + '?k=cicek', '/cim-tohumu-1': K + '?k=cim', '/organik-toprak-dogal-gubreler': K + '?k=toprak',
    '/kati-solucan-gubresi': '/hasturk-kati-solucan-gubresi',
    '/altinvadi': K + '?m=Altınvadi', '/arzuman': K + '?m=Arzuman', '/dsv-lippa': K + '?m=Dsv-Lippa', '/hg-': K + '?m=HG', '/hasturk-gubre': K + '?m=Hastürk Gübre',
    # sayfalar
    '/pages/iletisim': B + '#iletisim', '/pages/hakkimizda': B + '#hakkimizda', '/pages/teslimat-ve-iade-kosullari': B + '#teslimat',
    '/pages/gizlilik-politikasi': B + '#gizlilik', '/pages/mesafeli-satis-sozlesmesi': B + '#mesafeli', '/pages/sss': '/tohumexpress-ana-sayfa.html#sss',
    '/pages/order-tracking': '/tohumexpress-hesabim.html#siparisler', '/pages/brands': K + '?m=Altınvadi', '/blog': '/',
    # ikas'ın eski alt site haritaları → yeni site haritası
    '/pages.xml': '/sitemap.xml', '/products.xml': '/sitemap.xml', '/collections.xml': '/sitemap.xml',
    '/account': '/tohumexpress-giris.html', '/account/login': '/tohumexpress-giris.html', '/cart': '/tohumexpress-sepet.html', '/search': K,
}
# Arama motorlarına hiçbir zaman açılmayacak sayfalar
GIZLI = ['/tohumexpress-panel.html', '/tohumexpress-hesabim.html', '/tohumexpress-giris.html', '/tohumexpress-sepet.html', '/tohumexpress-odeme.html',
         '/tohumexpress-yorum-yap.html', '/tohumexpress-eposta-sablonlari.html', '/tohumexpress-eposta-yorum.html']

def site_haritasi(U):
    kat = ['fide', 'sebze', 'ata', 'aroma', 'cicek', 'cim', 'meyve', 'set', 'toprak']
    L = [ALAN + '/'] + [f'{ALAN}{K}?k={k}' for k in kat] + [f'{ALAN}/{u}' for u in U] + [ALAN + B]
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'<url><loc>{u.replace("&", "&amp;")}</loc></url>\n' for u in L) + '</urlset>\n'

WORKER = '''// Tohum Express. Dosyalar bu koda gömülüdür.
const F = __F__;
const URUNLER = new Set(__U__);
const YONLENDIR = __Y__;
const GIZLI = new Set(__G__);
const SITEMAP = __SM__;
const bin = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
export default {
  async fetch(req) {
    const url = new URL(req.url), taslak = url.hostname.endsWith('workers.dev') || url.hostname === 'localhost';
    if (url.hostname === 'www.tohumexpress.com') return Response.redirect('https://tohumexpress.com' + url.pathname + url.search, 301);
    let p = decodeURIComponent(url.pathname).replace(/\\/+$/, '') || '/';
    const robots = (yol) => taslak || GIZLI.has(yol) ? { 'X-Robots-Tag': 'noindex, nofollow' } : {};
    if (p === '/robots.txt') return new Response(taslak ? 'User-agent: *\\nDisallow: /\\n' : 'User-agent: *\\nDisallow: /tohumexpress-panel\\nDisallow: /tohumexpress-hesabim\\nDisallow: /tohumexpress-odeme\\nDisallow: /tohumexpress-sepet\\nSitemap: https://tohumexpress.com/sitemap.xml\\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (p === '/sitemap.xml') return new Response(SITEMAP, { headers: { 'Content-Type': 'application/xml; charset=utf-8', ...robots('') } });
    if (YONLENDIR[p]) return Response.redirect(url.origin + encodeURI(YONLENDIR[p]), 301);
    if (p === '/') p = '/tohumexpress-ana-sayfa.html';
    else if (p === '/favicon.ico') p = '/tohumexpress-foto/favicon-32.png';
    else if (URUNLER.has(p.slice(1))) p = '/tohumexpress-urun.html';
    if (!F[p] && F[p + '.html']) p = p + '.html';
    const f = F[p];
    const h = { ...robots(p), 'Cache-Control': p.startsWith('/tohumexpress-foto/') ? 'public, max-age=2592000, immutable' : 'public, max-age=300' };
    if (!f) return new Response('<!doctype html><meta charset="utf-8"><title>Sayfa bulunamadı | Tohum Express</title><p style="font-family:sans-serif;padding:40px">Aradığınız sayfa bulunamadı. <a href="/">Ana sayfaya dönün</a> ya da <a href="/tohumexpress-kategori.html?k=sebze">tohumlara göz atın</a>.</p>', { status: 404, headers: { ...h, 'X-Robots-Tag': 'noindex', 'Content-Type': 'text/html; charset=utf-8' } });
    return new Response(f[1] ? bin(f[2]) : f[2], { headers: { ...h, 'Content-Type': f[0] } });
  },
};
'''

def worker_kodu():
    U = urunler()
    return (WORKER.replace('__F__', json.dumps(dosyalar(), ensure_ascii=False)).replace('__U__', json.dumps(U))
            .replace('__Y__', json.dumps(YONLENDIR, ensure_ascii=False)).replace('__G__', json.dumps(GIZLI))
            .replace('__SM__', json.dumps(site_haritasi(U), ensure_ascii=False)))

def main():
    if len(sys.argv) > 2 and sys.argv[1] == '--yerel':
        open(os.path.join(sys.argv[2], 'worker.mjs'), 'w', encoding='utf-8').write(worker_kodu()); print('worker.mjs yazıldı'); return
    d = tempfile.mkdtemp(prefix='tohumexpress-')
    open(os.path.join(d, 'worker.js'), 'w', encoding='utf-8').write(worker_kodu())
    json.dump({'name': 'tohumexpress', 'main': 'worker.js', 'compatibility_date': '2025-09-01', 'workers_dev': True, 'preview_urls': False},
              open(os.path.join(d, 'wrangler.json'), 'w'))
    print('yayınlanıyor...')
    env = {**os.environ, 'CLOUDFLARE_ACCOUNT_ID': HESAP}
    env.setdefault('CLOUDFLARE_API_TOKEN', 'proxy-injected')
    r = subprocess.run(['npx', '-y', 'wrangler@4', 'deploy'], cwd=d, env=env)
    shutil.rmtree(d, ignore_errors=True)
    sys.exit(r.returncode)

if __name__ == '__main__':
    main()
