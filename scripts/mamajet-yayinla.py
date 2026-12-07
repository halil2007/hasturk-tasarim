#!/usr/bin/env python3
# mamajet.net — Pet Shop temasıyla evcil hayvan ürünleri mağazası (satıcı: HasTürk Gübre; sözleşmeler ve iletişim onun bilgileri).
# Altyapı ilaclamapompasi.com.tr ile aynı (scripts/ilaclamapompasi-yayinla.py): ortak çekirdek src/tohumexpress/*.js,
# ayrı Worker ("mamajet"), ayrı KV deposu, ayrı Durable Object'ler (siparişler, üyeler, stok diğer sitelerden ayrıdır).
# Mağaza sayfaları Pet Shop şablonudur (scripts/petshop-sablon.py); pompa sayfaları bu sitede yayınlanmaz.
# Ürünler canlı katalogda (KV "katalog", "yeni" ürünler): scripts/mamajet-urun-ekle.py
#
#   CLOUDFLARE_API_TOKEN=... python3 scripts/mamajet-yayinla.py            # yayınla
#   python3 scripts/mamajet-yayinla.py --yerel <klasör>                      # yerel deneme (worker.mjs)
import base64, importlib.util, io, json, os, re, shutil, subprocess, sys, tempfile

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('ip', os.path.join(KOK, 'scripts', 'ilaclamapompasi-yayinla.py'))
IP = importlib.util.module_from_spec(spec); spec.loader.exec_module(IP)
TE = IP.TE
V = os.path.join(KOK, 'veri', 'mamajet')
AD, ALAN = 'MamaJet', 'mamajet.net'
KV_ID = 'bce5c68384e14ef2babe98de4d25c091'
IP.AD, IP.ALAN = AD, ALAN

PK = json.load(open(os.path.join(KOK, 'veri', 'petshop', 'kategoriler.json'), encoding='utf-8'))
AGAC = sorted([a for a in PK['agac'] if a.get('menude', True)], key=lambda a: a.get('sira', 99))
KATS = [a['slug'] for a in AGAC]

# llms.txt: bu sitenin kategorileri ve ürünleri
LLMS_JS = ("async function llmsMetni(env) {\n"
    "  const K = await katalogOku(env), A = 'https://" + ALAN + "';\n"
    "  const kat = " + json.dumps([[a['ad'], a['slug']] for a in AGAC], ensure_ascii=False) + ";\n"
    "  const urunler = Object.entries(K).filter(([, c]) => c.yeni && c.aktif !== false && !c.noindex).map(([s, c]) => `- [${c.ad}](${A}/${s})`);\n"
    "  const bh = await blogSiteHaritasi(env);\n"
    "  return ['# " + AD + "', '', '> Türkiye merkezli çevrim içi evcil hayvan ürünleri mağazası: kedi, köpek, kuş, akvaryum ve kemirgen için mama, kum, ödül, bakım ürünleri ve aksesuarlar. Satıcı: Hastürk Gübre San. ve Tic. Ltd. Şti.', '',\n"
    "    'Ödeme: kredi/banka kartı (tek çekim, 3D Secure) veya havale/EFT. İletişim: 0505 118 29 29, info@hasturkgubre.com.tr. Adres: Kızılcaali Mah., Karakoçan Çıkmazı Sk. No:7/1, 34540 Çatalca / İstanbul.', '',\n"
    "    '## Kategoriler', `- [Tüm ürünler](${A}/kategori)`, ...kat.map(([a, k]) => `- [${a}](${A}/kategori?k=${k})`), '',\n"
    "    '## Bilgi', `- [Hakkımızda](${A}/hakkimizda)`, `- [İletişim](${A}/iletisim)`, `- [Teslimat ve iade koşulları](${A}/teslimat-ve-iade)`, `- [Mesafeli satış sözleşmesi](${A}/mesafeli-satis-sozlesmesi)`, `- [Gizlilik politikası ve KVKK](${A}/gizlilik-politikasi)`, ...(bh.ek.length ? [`- [Blog](${A}/blog)`] : []), '',\n"
    "    '## Ürünler', ...urunler, ''].join('\\n');\n"
    "}\n")
IP.LLMS_JS = LLMS_JS

def moduller(hedef):
    """Pompa çekirdeği (marka ve alan adı bu siteninki), ardından pompaya özgü kategori kalıntıları Pet Shop kategorileriyle değiştirilir."""
    adres = IP.ADRES; IP.ADRES = {}  # pompanın kendi kategori adresleri bu sitede yok
    try: IP.moduller(hedef)
    finally: IP.ADRES = adres
    def duzelt(ad, *ciftler):
        p = os.path.join(hedef, ad); s = open(p, encoding='utf-8').read()
        for a, b in ciftler:
            assert a in s, ad + ': bulunamadı: ' + a[:60]
            s = s.replace(a, b)
        open(p, 'w', encoding='utf-8').write(s)
    duzelt('katalog-api.js', ("export const KATEGORILER = ['pompa'];", 'export const KATEGORILER = ' + json.dumps(KATS) + ';'))
    duzelt('worker.js', ("url.searchParams.get('k') || 'pompa'", "url.searchParams.get('k') || ''"),
           ("const kat = ['pompa'], A =", 'const kat = ' + json.dumps(KATS) + ', A ='),
           ("if ((p === '/kategori' || p === '/tohumexpress-kategori.html') && url.searchParams.get('k') && url.searchParams.get('k') !== 'pompa') return Response.redirect(url.origin + '/kategori', 301); // bu sitede tek ana kategori var",
            "if ((p === '/kategori' || p === '/tohumexpress-kategori.html') && url.searchParams.get('k') && !" + json.dumps(KATS) + ".includes(url.searchParams.get('k'))) return Response.redirect(url.origin + '/kategori', 301); // bilinmeyen kategori"))
    duzelt('magaza.js', ("/ilaclamapompasi/.test(String(host || '')) ? 'İlaçlama Pompası' : '" + AD + "'", "'" + AD + "'"))

def gorseller():
    """Logo (MamaJet) ve simgeler: ip-logo.webp üst bilgi ve e-postalarda; ps-favicon-* Pet Shop sayfalarında, favicon-* panelde."""
    from PIL import Image
    out = {}
    def koy(ad, im, fmt='WEBP', q=90):
        b = io.BytesIO(); im.save(b, fmt, **({'quality': q} if fmt == 'WEBP' else {})); out['/tohumexpress-foto/' + ad] = ['image/' + fmt.lower(), 1, base64.b64encode(b.getvalue()).decode()]
    logo = Image.open(os.path.join(V, 'logo.png')).convert('RGB'); koy('ip-logo.webp', logo)
    simge = logo.crop((0, 0, logo.height, logo.height))  # soldaki pembe daire (pati)
    for n, s in (('32', 32), ('180', 180), ('192', 192)):
        im = simge.resize((s, s), Image.LANCZOS); koy('favicon-' + n + '.png', im, 'PNG'); koy('ps-favicon-' + n + '.png', im, 'PNG')
    return out

def worker_kodu(src, kv=None):
    T = IP._petshop()
    F = {}
    for k, v in T.items():  # Pet Shop sayfaları bu sitenin kendi sayfalarıdır (site-tema ayarı silinse de pompa sayfası çıkmaz)
        if k.startswith('/~petshop/tohumexpress-') and k.endswith('.html'):
            F[k[len('/~petshop'):]] = [v[0], v[1], v[2].replace(' | petshop-alan.invalid', ' | ' + AD).replace('petshop-alan.invalid', ALAN).replace('Firma Adı', AD)]
    # Yönetim paneli ve e-posta sayfaları pompa yayın akışından (marka ve alan adı bu sitenin)
    P = IP.dosyalar()
    for k in ('/tohumexpress-panel.html', '/tohumexpress-eposta-sablonlari.html', '/tohumexpress-eposta-yorum.html'): F[k] = P[k]
    for k, v in P.items():
        if not k.endswith('.html') and not k.startswith('/tohumexpress-foto/ip-'): F.setdefault(k, v)  # ortak veri dosyaları (il/ilçe listeleri vb.)
    F.update(gorseller())
    for g in sorted(os.listdir(V)):  # arama motoru doğrulama dosyaları (Google Search Console: google<kod>.html)
        if re.fullmatch(r'google[0-9a-f]+\.html', g): F['/' + g] = ['text/html; charset=utf-8', 0, open(os.path.join(V, g), encoding='utf-8').read()]
    taban = set(F); F.update(T)
    TE.tema_gorsel_ayir(F, T, taban, kv)  # tema görselleri sitenin KV'sine
    km = json.load(open(os.path.join(KOK, 'veri', 'petshop', 'kategori-metinleri.json'), encoding='utf-8')).get('kategoriler') or {}
    KAT_SEO = {a['slug']: [a['ad'] + ' | ' + AD, a.get('kisa', '')] for a in AGAC}
    bas = '\n'.join([
        '// --- mamajet yayın betiğinin eklediği veriler ---',
        'const F = ' + json.dumps(F, ensure_ascii=False) + ';',
        'const URUNLER = new Set([]);',
        'const YONLENDIR = {};',
        'const GIZLI = new Set([]);',
        'const BASE = ' + json.dumps({'urun': {}, 'vary': {}, 'paket': {}, 'kdv': {}, 'ekim': {'turu': {}, 'tur2': {}}, 'kimlik': {}}) + ';',
        'const URUN_PARCA = ' + json.dumps({'YALL': {}, 'DESC': {}, 'META': {}, 'METAB': {}}) + ';',
        'const KAT_METIN = {};',
        'const KAT_SEO = ' + json.dumps(KAT_SEO, ensure_ascii=False) + ';',
        'const BLOG_STATIK = [];',
        'const ALT_METIN = {};',
        ''])
    w = open(os.path.join(src, 'worker.js'), encoding='utf-8').read()
    w = re.sub(r"from '\./([a-z0-9/-]+\.js)'", lambda m: "from '" + os.path.join(src, m.group(1)) + "'", w)
    i = w.index('const KAPALI')
    return w[:i] + bas + w[i:]

def main():
    src = tempfile.mkdtemp(prefix='mj-src-'); moduller(src)
    if len(sys.argv) > 1 and sys.argv[1].startswith('-') and not (len(sys.argv) > 2 and sys.argv[1] == '--yerel'):
        sys.exit('Hata: bilinmeyen ya da eksik seçenek (--yerel <klasör>). Yayın yapılmadı.')
    if len(sys.argv) > 2 and sys.argv[1] == '--yerel':
        kv = {}; open(os.path.join(sys.argv[2], 'worker.mjs'), 'w', encoding='utf-8').write(worker_kodu(src, kv))
        json.dump([{'key': k, 'value': v, 'base64': True} for k, v in kv.items()], open(os.path.join(sys.argv[2], 'tema-kv.json'), 'w')); print('worker.mjs ve tema-kv.json yazıldı'); return
    d = tempfile.mkdtemp(prefix='mj-')
    kv = {}; open(os.path.join(d, 'worker.js'), 'w', encoding='utf-8').write(worker_kodu(src, kv))
    AD_K = os.path.join(KOK, 'veri', 'tohumexpress', 'adres')  # ödeme ve hesap sayfası il → ilçe → mahalle listeleri (/adres/<plaka>.json, KV "adres:<plaka>")
    for f in sorted(os.listdir(AD_K)):
        if re.fullmatch(r'\d+\.json', f): kv['adres:' + f[:-5]] = base64.b64encode(open(os.path.join(AD_K, f), 'rb').read()).decode()
    TE.kv_yukle(KV_ID, kv)
    json.dump({'name': 'mamajet', 'main': 'worker.js', 'compatibility_date': '2025-09-01', 'workers_dev': True, 'preview_urls': False,
               'kv_namespaces': [{'binding': 'SIPARIS', 'id': KV_ID}],
               'durable_objects': {'bindings': [{'name': 'CANLI', 'class_name': 'Canli'}, {'name': 'GORSEL', 'class_name': 'Gorsel'}]},
               'triggers': {'crons': ['5 6 * * *', '12 * * * *']},
               'migrations': [{'tag': 'v1', 'new_sqlite_classes': ['Canli', 'Gorsel']}]},
              open(os.path.join(d, 'wrangler.json'), 'w'))
    env = {**os.environ, 'CLOUDFLARE_ACCOUNT_ID': TE.HESAP}; env.setdefault('CLOUDFLARE_API_TOKEN', 'proxy-injected')
    r = subprocess.run(['npx', '-y', 'wrangler@4', 'deploy'], cwd=d, env=env)
    shutil.rmtree(d, ignore_errors=True); shutil.rmtree(src, ignore_errors=True)
    sys.exit(r.returncode)

if __name__ == '__main__':
    main()
