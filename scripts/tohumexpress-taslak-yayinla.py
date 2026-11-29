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
const KAPALI = new Set(['/tohumexpress-panel.html', '/tohumexpress-hesabim.html', '/tohumexpress-eposta-sablonlari.html', '/tohumexpress-eposta-yorum.html']);
const SITEMAP = __SM__;
// Sipariş kaydı (Cloudflare KV: SIPARIS). Panel girişi kurulunca panelde listelenecek.
async function siparisKaydet(req, env) {
  const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  if (!env || !env.SIPARIS) return j({ hata: 'kayıt alanı yok' }, 503);
  const ham = await req.text(); if (ham.length > 60000) return j({ hata: 'çok büyük' }, 413);
  let v; try { v = JSON.parse(ham); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const K = Array.isArray(v.kalemler) ? v.kalemler.slice(0, 100) : [];
  const m = v.musteri || {}, tel = String(m.tel || '').replace(/\\D/g, '');
  if (!K.length || String(m.ad || '').trim().length < 3 || tel.length < 10) return j({ hata: 'eksik bilgi' }, 422);
  const n = (parseInt(await env.SIPARIS.get('sayac'), 10) || 10500) + 1;
  await env.SIPARIS.put('sayac', String(n));
  const kayit = { no: n, tarih: new Date().toISOString(), durum: 'yeni', odeme: v.odeme === 'kart' ? 'kart' : 'eft', tutar: String(v.tutar || ''),
    kalemler: K.map((x) => [String(x[0]).slice(0, 200), Math.max(1, Math.min(999, +x[1] || 1)), String(x[2] || '').slice(0, 200), +x[3] || 0]),
    musteri: { ad: String(m.ad).slice(0, 120), tel: tel.slice(-12), eposta: String(m.eposta || '').slice(0, 160) },
    teslimat: String(v.teslimat || '').slice(0, 600), fatura: v.fatura || {}, not: String(v.not || '').slice(0, 1000), ip: req.headers.get('cf-connecting-ip') || '' };
  await env.SIPARIS.put('siparis:' + n, JSON.stringify(kayit));
  return j({ no: n });
}
// ---------- Sipariş API'si (v1) ----------
const DURUMLAR = ['yeni', 'odeme_bekleniyor', 'hazirlaniyor', 'kargoda', 'teslim_edildi', 'iptal', 'iade'];
async function apiV1(req, env, yol) {
  const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  const anahtar = (req.headers.get('authorization') || '').replace(/^Bearer\\s+/i, '').trim();
  if (!env || !env.API_ANAHTARI || !anahtar || anahtar.length !== env.API_ANAHTARI.length) return j({ hata: 'yetkisiz' }, 401);
  let f = 0; for (let i = 0; i < anahtar.length; i++) f |= anahtar.charCodeAt(i) ^ env.API_ANAHTARI.charCodeAt(i);
  if (f) return j({ hata: 'yetkisiz' }, 401);
  if (!env.SIPARIS) return j({ hata: 'kayıt alanı yok' }, 503);
  const p = yol.replace(/^\\/api\\/v1/, '');
  if (p === '/orders' && req.method === 'GET') {
    const u = new URL(req.url), durum = u.searchParams.get('status'), sayfa = Math.max(1, +u.searchParams.get('page') || 1), adet = Math.min(100, Math.max(1, +u.searchParams.get('per_page') || 50));
    const sonra = u.searchParams.get('since');
    let anahtarlar = [], c; do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: c }); anahtarlar.push(...r.keys.map((k) => k.name)); c = r.list_complete ? null : r.cursor; } while (c);
    anahtarlar.sort((a, b) => +b.split(':')[1] - +a.split(':')[1]);
    let L = (await Promise.all(anahtarlar.map((k) => env.SIPARIS.get(k, 'json')))).filter(Boolean);
    if (durum) L = L.filter((x) => x.durum === durum);
    if (sonra) L = L.filter((x) => (x.guncelleme || x.tarih) > sonra);
    return j({ data: L.slice((sayfa - 1) * adet, sayfa * adet).map(disa), meta: { page: sayfa, per_page: adet, total: L.length } });
  }
  const m = p.match(/^\\/orders\\/(\\d+)$/);
  if (m) {
    const k = 'siparis:' + m[1], o = await env.SIPARIS.get(k, 'json');
    if (!o) return j({ hata: 'sipariş bulunamadı' }, 404);
    if (req.method === 'GET') return j({ data: disa(o) });
    if (req.method === 'PATCH') {
      let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
      if (v.status !== undefined) { if (!DURUMLAR.includes(v.status)) return j({ hata: 'geçersiz durum', gecerli: DURUMLAR }, 422); o.durum = v.status; }
      if (v.shipment) { const s = v.shipment; o.kargo = { firma: String(s.carrier || '').slice(0, 60), takip_no: String(s.tracking_number || '').slice(0, 80), takip_url: String(s.tracking_url || '').slice(0, 300) }; if (v.status === undefined && o.durum !== 'teslim_edildi') o.durum = 'kargoda'; }
      if (v.note) o.notlar = [...(o.notlar || []), { t: new Date().toISOString(), m: String(v.note).slice(0, 1000) }];
      o.guncelleme = new Date().toISOString();
      await env.SIPARIS.put(k, JSON.stringify(o));
      return j({ data: disa(o) });
    }
    return j({ hata: 'yöntem' }, 405);
  }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
// Dışa verilen sipariş biçimi (İngilizce alan adları, entegrasyonlar için)
const disa = (o) => ({
  order_no: o.no, created_at: o.tarih, updated_at: o.guncelleme || o.tarih, status: o.durum, payment_method: o.odeme === 'kart' ? 'card' : 'bank_transfer', total: o.tutar,
  customer: { name: o.musteri.ad, phone: o.musteri.tel, email: o.musteri.eposta },
  shipping_address: o.teslimat,
  invoice: o.fatura && o.fatura.tip === 'kurumsal' ? { type: 'corporate', company: o.fatura.unvan || '', tax_number: o.fatura.vkn || '', tax_office: o.fatura.vd || '', address: o.fatura.adres || '' } : { type: 'individual', name: (o.fatura && o.fatura.ad) || o.musteri.ad, national_id: (o.fatura && o.fatura.tckn) || '', address: (o.fatura && o.fatura.adres) || o.teslimat },
  items: o.kalemler.map(([k, n, ad, f]) => ({ product_slug: String(k).split('|')[0], variant: String(k).split('|')[1] || null, name: ad, quantity: n, unit_price: f, line_total: Math.round(f * n * 100) / 100 })),
  note: o.not || '', shipment: o.kargo || null,
});
const bin = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
export default {
  async fetch(req, env) {
    const url = new URL(req.url), taslak = url.hostname.endsWith('workers.dev') || url.hostname === 'localhost';
    if (url.hostname === 'www.tohumexpress.com') return Response.redirect('https://tohumexpress.com' + url.pathname + url.search, 301);
    let p = decodeURIComponent(url.pathname).replace(/\\/+$/, '') || '/';
    if (p === '/api/siparis') return siparisKaydet(req, env);
    if (p.startsWith('/api/v1/')) return apiV1(req, env, p);
    const robots = (yol) => taslak || GIZLI.has(yol) ? { 'X-Robots-Tag': 'noindex, nofollow' } : {};
    if (p === '/robots.txt') return new Response(taslak ? 'User-agent: *\\nDisallow: /\\n' : 'User-agent: *\\nDisallow: /tohumexpress-panel\\nDisallow: /tohumexpress-hesabim\\nDisallow: /tohumexpress-odeme\\nDisallow: /tohumexpress-sepet\\nSitemap: https://tohumexpress.com/sitemap.xml\\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (p === '/sitemap.xml') return new Response(SITEMAP, { headers: { 'Content-Type': 'application/xml; charset=utf-8', ...robots('') } });
    if (YONLENDIR[p]) return Response.redirect(url.origin + encodeURI(YONLENDIR[p]), 301);
    // Canlı alan adında henüz açılmayan sayfalar (panel girişi ve üyelik kurulana kadar); test adresinde açık
    if (!taslak && KAPALI.has(p.replace(/\\.html$/, '') + '.html')) return p.startsWith('/tohumexpress-hesabim') ? Response.redirect(url.origin + '/tohumexpress-giris.html', 302) : new Response('Bulunamadı', { status: 404, headers: { 'X-Robots-Tag': 'noindex' } });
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
    json.dump({'name': 'tohumexpress', 'main': 'worker.js', 'compatibility_date': '2025-09-01', 'workers_dev': True, 'preview_urls': False,
               'kv_namespaces': [{'binding': 'SIPARIS', 'id': 'bbb7fc66714d485d868ba1fcfde25a30'}]},
              open(os.path.join(d, 'wrangler.json'), 'w'))
    print('yayınlanıyor...')
    env = {**os.environ, 'CLOUDFLARE_ACCOUNT_ID': HESAP}
    env.setdefault('CLOUDFLARE_API_TOKEN', 'proxy-injected')
    r = subprocess.run(['npx', '-y', 'wrangler@4', 'deploy'], cwd=d, env=env)
    shutil.rmtree(d, ignore_errors=True)
    sys.exit(r.returncode)

if __name__ == '__main__':
    main()
