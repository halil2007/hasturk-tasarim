#!/usr/bin/env python3
# ilaclamapompasi.com.tr — Tohum Express altyapısının ilaçlama pompalarına özel sürümü.
# Ortak çekirdek: src/tohumexpress/*.js (panel, sipariş, üyelik, e-posta, Kargonomi, entegrasyon API'si, blog, görsel deposu…)
# ve taslak/tohumexpress-*.html sayfaları. Bu betik onları marka, renk, menü, ana sayfa ve veri bakımından pompa sitesine
# çevirir; ayrı Worker, ayrı KV deposu ve ayrı Durable Object'lerle yayınlar (siparişler, üyeler, stok Tohum Express'ten ayrıdır).
# Ürünler canlı katalogda (KV "katalog", "yeni" ürünler): scripts/ilaclamapompasi-urun-ekle.py
#
#   CLOUDFLARE_API_TOKEN=... python3 scripts/ilaclamapompasi-yayinla.py            # yayınla
#   python3 scripts/ilaclamapompasi-yayinla.py --yerel <klasör>                      # yerel deneme (worker.mjs)
import base64, glob, html as H, importlib.util, io, json, os, re, shutil, subprocess, sys, tempfile
from urllib.parse import quote

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('te', os.path.join(KOK, 'scripts', 'tohumexpress-taslak-yayinla.py'))
TE = importlib.util.module_from_spec(spec); spec.loader.exec_module(TE)
V = os.path.join(KOK, 'veri', 'ilaclamapompasi')
AD, ALAN = 'İlaçlama Pompası', 'ilaclamapompasi.com.tr'
KV_ID = '499a639b3f1b4d54a09ccd87c6407b5a'

# Kategoriler (ikas'taki yapı): tek ana kategori "pompa", dört alt kategori; bir ürün birden çok alt kategoride olabilir
KAT = [('Manuel İlaçlama Pompaları', 'manuel', 'Kollu ve basınçlı, elektrik gerektirmeyen pompalar: 5–20 litre sırt ve omuz tipleri.'),
       ('Akülü / Şarjlı İlaçlama Pompaları', 'akulu', 'Şarj edilebilir aküyle sabit basınç: geniş bahçe, sera ve bağda yorulmadan ilaçlama.'),
       ('El Tipi İlaçlama Pompası', 'eltipi', '0,5–2 litre basınçlı püskürtücüler: saksı, balkon, ev bitkileri ve küçük alanlar.'),
       ('İlaçlama Pompası Yedek Parçası', 'yedek', 'Hortum, çubuk, tetik: pompanızı yenilemeden çalışır hale getiren parçalar.')]
ADRES = {'Manuel İlaçlama Pompaları': '/manuel-ilaclama-pompalari', 'Akülü / Şarjlı İlaçlama Pompaları': '/akulu-ilaclama-pompalari',
         'El Tipi İlaçlama Pompası': '/el-tipi-ilaclama-pompalari', 'İlaçlama Pompası Yedek Parçası': '/ilaclama-pompasi-yedek-parcalari'}
KATK = lambda alt: ADRES.get(alt) or '/kategori?k=pompa&alt=' + quote(alt)

# ---------------------------------------------------------------- Worker modülleri (marka ve alan adı)
def moduller(hedef):
    os.makedirs(hedef, exist_ok=True)
    for f in glob.glob(os.path.join(TE.SRC, '*.js')):
        s = open(f, encoding='utf-8').read()
        s = s.replace('https://tohumexpress.com/g/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp', 'https://' + ALAN + '/tohumexpress-foto/ip-logo.webp')
        s = s.replace('tohumexpress.com', ALAN).replace(' | Tohum Express', ' | ' + ALAN).replace('Tohum Express', AD).replace('TohumExpress', 'IlaclamaPompasi')
        if f.endswith('gorsel.js'):  # ürün görselleri Tohum Express deposunda; burada yoksa oradan verilir
            s = s.replace("const eski = p.startsWith('/g/videos/') ? 'https://cdn.myikas.com/videos/' + p.slice(10) : 'https://cdn.myikas.com/images/' + p.slice(3);", "const eski = 'https://tohumexpress.com' + p;")
        if f.endswith('worker.js'):
            s = s.replace("url.searchParams.get('k') || 'toprak'", "url.searchParams.get('k') || 'pompa'")
            # Ana sayfa da tüm pompalar listesidir: altına kategori bilgi metni ve SSS gelir (başlık ve kanonik adres ana sayfanınki kalır)
            s = s.replace("if (p === '/tohumexpress-kategori.html' && typeof KAT_METIN !== 'undefined') {", "if ((p === '/tohumexpress-kategori.html' || p === '/tohumexpress-ana-sayfa.html') && typeof KAT_METIN !== 'undefined') { const anaS = p === '/tohumexpress-ana-sayfa.html';", 1)
            s = s.replace("      if (kk && KAT_METIN[kk]) { // kanonik adres", "      if (!anaS && kk && KAT_METIN[kk]) { // kanonik adres", 1)
            s = s.replace("      if (!am && kk && typeof KAT_SEO !== 'undefined' && KAT_SEO[kk]) {", "      if (!anaS && !am && kk && typeof KAT_SEO !== 'undefined' && KAT_SEO[kk]) {", 1)
            # Dört ana başlığın kendi adresi: kategori sayfası o alt kategoriyle açılır; kanonik adres de bu adrestir
            harita = json.dumps({v: k for k, v in ADRES.items()}, ensure_ascii=False)
            s = s.replace("    let p = decodeURIComponent(url.pathname).replace(/\\/+$/, '') || '/';",
                          "    let p = decodeURIComponent(url.pathname).replace(/\\/+$/, '') || '/';\n    const IPK = " + harita + ";\n    if (Object.hasOwn(IPK, p)) { url.searchParams.set('k', 'pompa'); url.searchParams.set('alt', IPK[p]); p = '/kategori'; }", 1)
            s = s.replace("const kan = 'https://" + ALAN + "/kategori?k=' + encodeURIComponent(kk) + (am ? '&alt=' + encodeURIComponent(altAd) : '');",
                          "const IPA = " + json.dumps(ADRES, ensure_ascii=False) + "; const kan = am && IPA[altAd] ? 'https://" + ALAN + "' + IPA[altAd] : 'https://" + ALAN + "/kategori?k=' + encodeURIComponent(kk) + (am ? '&alt=' + encodeURIComponent(altAd) : '');", 1)
        open(os.path.join(hedef, os.path.basename(f)), 'w', encoding='utf-8').write(s)

# ---------------------------------------------------------------- Sayfalar
RENK = {'--g: #1d6b34': '--g: #0b4a9a', '--g-d: #0f4220': '--g-d: #083a7a', '--g-dd: #0a2e16': '--g-dd: #062a58', '--g-l: #6fae3c': '--g-l: #2e9b3a',
        '--g-s: #eef5e8': '--g-s: #eaf1fb', '--o: #f08a00': '--o: #1f8a3a', '--o-d: #c86f00': '--o-d: #176b2c', '--o-s: #fff3e2': '--o-s: #e8f5ea',
        '--cream: #f5f7f4': '--cream: #f4f7fb', '--sand: #eef1ec': '--sand: #eef2f7', '--ink: #17201a': '--ink: #121a26'}
SAYFALAR = ['kategori', 'urun', 'sepet', 'odeme', 'giris', 'hesabim', 'iletisim', 'hakkimizda', 'bulunamadi', 'blog', 'blog-sablon', 'panel',
            'teslimat-ve-iade', 'mesafeli-satis-sozlesmesi', 'gizlilik-politikasi', 'on-bilgilendirme-formu', 'yorum-yap', 'eposta-sablonlari', 'eposta-yorum']

def veri_bosalt(h):
    """Tohum Express'in sayfalara gömülü ürün/tohum verileri (büyük JSON sabitleri) boşaltılır; ürünler canlı katalogdan gelir."""
    dec = json.JSONDecoder(); out, son = [], 0
    for m in re.finditer(r'((?:const|let|var)\s+[A-Za-z_][A-Za-z0-9_]*\s*=\s*|Object\.assign\(URUN,\s*)(?=[\[{])', h):
        i = m.end()
        if i < son: continue
        try: deger, j = dec.raw_decode(h, i)
        except ValueError: continue
        if j - i < 400: continue
        out.append(h[son:i] + ('[]' if isinstance(deger, list) else '{}')); son = j
    return ''.join(out) + h[son:]

def menu_html():
    ok = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
    ETK = {'Manuel İlaçlama Pompaları': 'Manuel İlaçlama Pompaları', 'Akülü / Şarjlı İlaçlama Pompaları': 'Akülü İlaçlama Pompaları',
           'El Tipi İlaçlama Pompası': 'El Tipi İlaçlama Pompaları', 'İlaçlama Pompası Yedek Parçası': 'Pompa Yedek Parçaları'}
    li = ''.join(f'<li class="md"><a href="{KATK(a)}" class="mdl">{H.escape(ETK[a])}</a></li>' for a, _, _ in KAT)
    return ('<nav class="ust-nav" aria-label="Kategoriler"><ul>' + li
            + '</ul></nav>')

def mobil_menu():
    k = ''.join(f'<a href="{KATK(a)}"><img src="tohumexpress-foto/ip-{s}.webp" alt="" loading="lazy">{H.escape(a)}</a>' for a, s, _ in KAT)
    return f'<div class="kl">\n   <a href="/kategori?k=pompa"><img src="tohumexpress-foto/ip-manuel.webp" alt="" loading="lazy">Tüm ilaçlama pompaları</a>\n   {k}\n  </div>'

def ana_sayfa(h):
    """Ana sayfa: kategori sayfası şablonu (tüm pompalar, filtreler) + üstte pompaya özel tanıtım ve dört kategori kartı."""
    kart = ''.join(f'<a class="ipk" href="{KATK(a)}"><img src="/tohumexpress-foto/ip-{s}.webp" alt="{H.escape(a)}" width="480" height="320" loading="lazy"><b>{H.escape(a)}</b><small>{H.escape(d)}</small></a>' for a, s, d in KAT)
    ust = f'''<section class="iph"><div class="wrap ipg">
  <div><span class="ipe">Bahçe, bağ, sera ve ev için</span><h1 class="serif">Doğru ilaçlama pompası, <em>doğru iş</em> için.</h1>
  <p>Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçaları. Her ürünün kapasitesi, basıncı ve kullanım alanı sayfasında; yorumlar gerçek müşterilerden.</p>
  <div class="ipb"><a class="btn pri" href="#urunler">Pompaları incele →</a><a class="btn" href="{KATK(KAT[1][0])}">Akülü modeller</a></div>
  <ul class="ipm"><li>975 TL üzeri ücretsiz kargo</li><li>Yedek parça ve servis desteği</li><li>Güvenli ödeme</li></ul></div>
  <div class="ipc">{kart}</div></div></section>'''
    css = '''<style>
.iph{background:linear-gradient(180deg,var(--g-s),#fff);border-bottom:1px solid var(--line);padding:34px 0 28px}
.ipg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:34px;align-items:center}
.iph h1{font-size:clamp(30px,4.4vw,50px);line-height:1.08;margin:12px 0 14px;color:var(--g-dd)} .iph h1 em{font-style:normal;color:var(--o)}
.iph p{color:#3a4656;font-size:17px;line-height:1.6;max-width:560px;margin:0 0 18px}
.ipe{display:inline-block;background:#fff;border:1px solid var(--line);border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700;color:var(--g)}
.ipb{display:flex;gap:10px;flex-wrap:wrap} .ipm{display:flex;gap:16px;flex-wrap:wrap;list-style:none;padding:0;margin:18px 0 0;font-size:13.5px;color:#46505e;font-weight:600}
.ipm li:before{content:"✓ ";color:var(--o);font-weight:800}
.ipc{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}
.ipk{display:grid;background:#fff;border:1px solid var(--line);border-radius:18px;overflow:hidden;color:var(--ink);transition:transform .15s,box-shadow .15s}
.ipk:hover{transform:translateY(-2px);box-shadow:0 12px 28px rgba(11,74,154,.12)} .ipk img{width:100%;height:auto;aspect-ratio:3/2;object-fit:contain;background:#fff;display:block}
.ipk b{padding:10px 14px 2px;font-size:15px} .ipk small{padding:0 14px 14px;color:var(--muted);font-size:13px;line-height:1.4}
@media (max-width:900px){.ipg{grid-template-columns:1fr}.iph{padding:22px 0}.ipk small{display:none}}
</style>'''
    h = h.replace('</head>', css + '</head>', 1)
    i = h.find('<main'); j = h.find('>', i) + 1
    return h[:j] + ust + '<div id="urunler"></div>' + h[j:]

# Tohum Express'e özgü metinlerin pompa sitesindeki karşılıkları
METIN = [
    ('Her tohumda ekim zamanı, derinlik ve çimlenme bilgisi', 'Her pompada kapasite, basınç ve kullanım bilgisi'),
    ('Ekim zamanı geldiğinde haber verelim', 'Yeni ürünlerden ilk siz haberdar olun'),
    ('Ayda bir e-posta: o ay ne ekilir, yeni gelen tohumlar.', 'Ayda en fazla bir e-posta: yeni pompalar, yedek parçalar ve bakım ipuçları.'),
    ('Abone olarak ekim hatırlatmaları ve yeni ürünlerle', 'Abone olarak bakım ipuçları ve yeni ürünlerle'),
    ('Sebze, çiçek, çim, aromatik ve ata tohumları; fide toprağı ve doğal gübreler. Her tohumda ekim bilgisiyle.', 'Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçaları. Her üründe kapasite, basınç ve kullanım bilgisi.'),
    ('<b>Bize sorun</b> ekim ve bakım', '<b>Bize sorun</b> kullanım ve bakım'), ('Ekim rehberi ve ürün detayları ↓', 'Kullanım bilgisi ve ürün detayları ↓'),
    ('Bu ay ekebileceğiniz tohumlara göz atın.', 'İlaçlama pompalarımıza göz atın.'), ('Bu ay ne ekilir? →', 'Pompaları incele →'),
    ('Ekim zamanı hatırlatmaları ve yeni tohumlardan e-posta ile haberdar olmak istiyorum.', 'Bakım ipuçları ve yeni ürünlerden e-posta ile haberdar olmak istiyorum.'),
    ('Tohumlarınız, siparişleriniz ve ekim takviminiz tek yerde.', 'Siparişleriniz, adresleriniz ve favorileriniz tek yerde.'),
    ('Aldığınız tohumların ekim zamanı gelince hatırlatalım', 'Siparişinizin durumunu adım adım takip edin'),
    ('Sipariş, ürün ve ekim konusundaki', 'Sipariş, ürün ve kullanım konusundaki'), ('Ürün ve ekim sorusu', 'Ürün ve kullanım sorusu'),
    ('Ekim ve yetiştirme rehberi →', 'İlaçlama rehberi →'), ('Tüm tohumlar →', 'Tüm pompalar →'),
    ('Ekim ve yetiştirme rehberi', 'İlaçlama rehberi'),
    ('Ne zaman ne ekilir, fide nasıl yetiştirilir, sebze yatağı nasıl kurulur: tohumdan hasada uygulamalı bilgiler.', 'İlaçlama pompası seçimi, kullanımı, bakımı ve güvenli ilaçlama üzerine uygulamalı bilgiler.'),
    ('>Ekim rehberi<', '>İlaçlama rehberi<'), (' | Sebze, Çiçek ve Ata Tohumları', ' | Manuel, Akülü ve El Tipi Pompalar'),
]
def metin_cevir(h):
    for a, b in METIN: h = h.replace(a, b)
    kat = ''.join(f'<li><a href="{KATK(a)}">{H.escape(a)}</a></li>' for a, _, _ in KAT)
    h = re.sub(r'<div><h4>Kategoriler</h4><ul>.*?</ul></div>', '<div><h4>Kategoriler</h4><ul>' + kat + '</ul></div>', h, count=1, flags=re.S)
    h = re.sub(r'<li><a href="[^"]*#planla">Ekim Takvimi</a></li>', '<li><a href="/blog">İlaçlama Rehberi</a></li>', h)
    h = re.sub(r'(<a href=")[^"]*#planla("><svg[^>]*>(?:(?!</svg>).)*</svg>)Ekim takvimi</a>', r'\1/blog\2Rehber</a>', h, flags=re.S)
    h = re.sub(r'<div class="vurgu"><span class="ust-et">Ekim takvimi</span>.*?</div>', '<div class="vurgu"><span class="ust-et">Rehber</span><h3>Hangi pompa size uygun?</h3><p>Manuel, akülü ve el tipi pompaları kapasite ve kullanım alanına göre karşılaştırın.</p><a href="/">Pompaları incele →</a></div>', h, count=1, flags=re.S)
    h = re.sub(r'<a class="y" data-slug="[^"]*" href="[^"]*">.*?</a>', '', h, flags=re.S)  # Tohum Express blog yazı kartları
    h = re.sub(r'<div class="kats">.*?</div>', '<div class="kats">' + ''.join(f'<a href="{KATK(a)}">{H.escape(a)}</a>' for a, _, _ in KAT) + '</div>', h, count=1, flags=re.S)
    return h.replace('href="/#planla"', 'href="/"').replace('#planla', '/')

def sayfa_cevir(h, f):
    h = TE.ekipman_sayfa(h, 'tohumexpress-' + ('kategori' if f == 'ana-sayfa' else f) + '.html')  # çoklu alt kategori desteği (ALTM) burada eklenir
    h = TE.hizli_sayfa(TE.kalici_sepet(h))
    for a, b in RENK.items(): h = h.replace(a, b)
    h = h.replace('</head>', '<style>header.top .bar .logo{width:240px!important}header.top .bar .logo img,.pan .bas img,footer .logo img{width:100%!important;height:100%!important;max-width:none!important;object-fit:contain!important;object-position:left center;transform:none!important}</style></head>', 1)
    h = h.replace('https://tohumexpress.com/g/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp', '/tohumexpress-foto/ip-logo.webp')
    # Menüler
    h = re.sub(r'<nav class="ust-nav".*?</nav>', menu_html(), h, count=1, flags=re.S)
    h = re.sub(r'<div class="kl">.*?(?=<div class="vurgu">)', mobil_menu() + '\n  ', h, count=1, flags=re.S)
    h = re.sub(r'<div class="vurgu">.*?</div>', '<div class="vurgu"><a class="hl2" href="/blog">📖 İlaçlama rehberi</a></div>', h, count=1, flags=re.S)
    # Kategori sayfası: tek ana kategori "pompa"
    if f in ('kategori', 'ana-sayfa'):
        h = re.sub(r"const KATL = \{.*?\};", "const KATL = { pompa: ['İlaçlama Pompaları', 'Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçaları.', 'ip-manuel'], ara: ['Arama sonuçları', '', 'ip-manuel'] };", h, count=1, flags=re.S)
        h = h.replace("|| 'toprak'", "|| 'pompa'").replace("? 'ara' : 'toprak')", "? 'ara' : 'pompa')")
        sira = json.dumps([a for a, _, _ in KAT], ensure_ascii=False)
        h = h.replace('GSL.flatMap((s) => ALTM[s] || [FDALT[s]]).filter(Boolean))]', 'GSL.flatMap((s) => ALTM[s] || [FDALT[s]]).filter(Boolean))].sort((a, b) => ((' + sira + ').indexOf(a) + 1 || 99) - ((' + sira + ').indexOf(b) + 1 || 99))', 1)
    if f == 'urun':
        h = h.replace("hasere: 'Halk Sağlığı Ürünleri' }", "hasere: 'Halk Sağlığı Ürünleri', pompa: 'İlaçlama Pompaları' }").replace("'Halk Sağlığı Ürünleri': 'hasere' }", "'Halk Sağlığı Ürünleri': 'hasere', 'İlaçlama Pompaları': 'pompa' }")
    h = metin_cevir(h)
    h = h.replace('tohumexpress.com', ALAN).replace(' | Tohum Express', ' | ' + ALAN).replace('Tohum Express', AD).replace('tohumExpress', 'ilaclamapompasi')
    h = re.sub(r'(<meta name="description" content=")[^"]*(">)', r'\1Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçaları: kapasite, basınç ve kullanım alanına göre doğru pompayı seçin.\2', h, count=1) if f == 'ana-sayfa' else h
    if f == 'ana-sayfa': h = re.sub(r'<title>[^<]*</title>', '<title>İlaçlama Pompası: Manuel, Akülü ve El Tipi Pompalar | ilaclamapompasi.com.tr</title>', h, count=1)
    return veri_bosalt(h)

def gorseller(out):
    """Logo, simge ve kategori görselleri (ürün fotoğraflarından)."""
    from PIL import Image
    def koy(ad, im, q=82):
        b = io.BytesIO(); im.save(b, 'WEBP', quality=q); out['/tohumexpress-foto/' + ad] = ['image/webp', 1, base64.b64encode(b.getvalue()).decode()]
    logo = Image.open(os.path.join(V, 'logo.png')).convert('RGB'); koy('ip-logo.webp', logo, 90)
    ik = logo.crop((0, 0, 210, 210)).resize((180, 180)); b = io.BytesIO(); ik.save(b, 'PNG')
    for n in ('favicon-32.png', 'favicon-180.png', 'favicon-192.png'): out['/tohumexpress-foto/' + n] = ['image/png', 1, base64.b64encode(b.getvalue()).decode()]
    U = json.load(open(os.path.join(V, 'urunler.json'), encoding='utf-8'))
    for a, s, _ in KAT:
        L = sorted([c for s2, c in U.items() if a in c['alt'] and c['img'] and 'litolan' not in s2 and c['aktif']], key=lambda c: -c['stok'])[:2]  # tanıtım görsellerinde Litolan kullanılmaz
        c = Image.new('RGB', (480, 320), (255, 255, 255))
        for i, u in enumerate(L):
            p = os.path.join(KOK, 'veri', 'tohumexpress', 'gorsel', u['img'].replace('/image_540.webp', '.webp'))
            if not os.path.exists(p): continue
            im = Image.open(p).convert('RGB'); im.thumbnail((240 if len(L) > 1 else 470, 300)); w = 480 // len(L)
            c.paste(im, (i * w + (w - im.width) // 2, (320 - im.height) // 2))
        koy('ip-' + s + '.webp', c)

def dosyalar():
    out = {}
    for f in SAYFALAR + ['ana-sayfa']:
        kaynak = 'kategori' if f == 'ana-sayfa' else f
        h = open(os.path.join(TE.TASLAK, 'tohumexpress-' + kaynak + '.html'), encoding='utf-8').read()
        if kaynak == 'urun': h = TE.urun_sayfasi_ayir(h); h = re.sub(r'<div class="thumbs">.*?</div>', '<div class="thumbs"></div>', h, count=1, flags=re.S)
        h = TE.ikas_cevir(TE.temiz(h))
        if f not in ('panel', 'eposta-sablonlari', 'eposta-yorum'): h = sayfa_cevir(h, f)
        else:
            for a, b in RENK.items(): h = h.replace(a, b)
            h = h.replace('tohumexpress.com', ALAN).replace('Tohum Express', AD).replace('https://' + ALAN + '/g/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp', '/tohumexpress-foto/ip-logo.webp')
            h = veri_bosalt(h)
        if f == 'ana-sayfa': h = ana_sayfa(h)
        if f == 'hakkimizda': h = hakkimizda(h)
        out['/tohumexpress-' + f + '.html'] = [TE.TUR['.html'], 0, h]
    gorseller(out)
    TE.ortak_veri(out)
    return out

def hakkimizda(h):
    m = re.search(r'<!--SAYFA-->.*?<!--/SAYFA-->', h, re.S)
    metin = open(os.path.join(V, 'hakkimizda.html'), encoding='utf-8').read() if os.path.exists(os.path.join(V, 'hakkimizda.html')) else ''
    return h.replace(m.group(0), '<!--SAYFA-->' + metin + '<!--/SAYFA-->') if m and metin else h

# ---------------------------------------------------------------- Worker
def worker_kodu(src):
    F = dosyalar()
    KM = json.load(open(os.path.join(V, 'kategori-metin.json'), encoding='utf-8')) if os.path.exists(os.path.join(V, 'kategori-metin.json')) else {}
    AM = json.load(open(os.path.join(V, 'alt-kategori-metin.json'), encoding='utf-8')) if os.path.exists(os.path.join(V, 'alt-kategori-metin.json')) else {}
    yor = json.load(open(os.path.join(V, 'yorumlar.json'), encoding='utf-8')) if os.path.exists(os.path.join(V, 'yorumlar.json')) else {}
    yon = json.load(open(os.path.join(V, 'yonlendir.json'), encoding='utf-8')) if os.path.exists(os.path.join(V, 'yonlendir.json')) else {}
    bas = '\n'.join([
        '// --- ilaclamapompasi yayın betiğinin eklediği veriler ---',
        'const F = ' + json.dumps(F, ensure_ascii=False) + ';',
        'const URUNLER = new Set([]);',
        'const YONLENDIR = ' + json.dumps(yon, ensure_ascii=False) + ';',
        'const GIZLI = new Set([]);',
        'const BASE = ' + json.dumps({'urun': {}, 'vary': {}, 'paket': {}, 'kdv': {}, 'ekim': {'turu': {}, 'tur2': {}}, 'kimlik': {}}) + ';',
        'const URUN_PARCA = ' + json.dumps({'YALL': yor, 'DESC': {}, 'META': {}, 'METAB': {}}, ensure_ascii=False, separators=(',', ':')) + ';',
        'const KAT_METIN = ' + json.dumps(KM, ensure_ascii=False, separators=(',', ':')) + ';',
        'const KAT_SEO = ' + json.dumps({'pompa': ['İlaçlama Pompaları: Manuel, Akülü ve El Tipi Modeller', 'Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçaları: kapasite, basınç ve kullanım alanına göre karşılaştırın.']}, ensure_ascii=False) + ';',
        'const BLOG_STATIK = [];',
        'const ALT_METIN = ' + json.dumps(AM, ensure_ascii=False, separators=(',', ':')) + ';',
        ''])
    w = open(os.path.join(src, 'worker.js'), encoding='utf-8').read()
    w = re.sub(r"from '\./([a-z-]+\.js)'", lambda m: "from '" + os.path.join(src, m.group(1)) + "'", w)
    i = w.index('const KAPALI')
    return w[:i] + bas + w[i:]

def main():
    src = tempfile.mkdtemp(prefix='ip-src-'); moduller(src)
    if len(sys.argv) > 2 and sys.argv[1] == '--yerel':
        open(os.path.join(sys.argv[2], 'worker.mjs'), 'w', encoding='utf-8').write(worker_kodu(src)); print('worker.mjs yazıldı'); return
    d = tempfile.mkdtemp(prefix='ip-')
    open(os.path.join(d, 'worker.js'), 'w', encoding='utf-8').write(worker_kodu(src))
    json.dump({'name': 'ilaclamapompasi', 'main': 'worker.js', 'compatibility_date': '2025-09-01', 'workers_dev': True, 'preview_urls': False,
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
