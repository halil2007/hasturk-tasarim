#!/usr/bin/env python3
# Tema havuzu: "Matbaa ve Promosyon" şablon seti.
# Sıfırdan yazılmaz: ilaclamapompasi yayın hattı (TE taslak sayfaları → başka sektör dönüşümü) aynen çalıştırılır,
# yalnız sektöre özgü parçalar (renk, yazı tipi, menü, ana sayfa, metinler, logo, arama) bu betikte değiştirilir.
# Sepet, ödeme, üyelik, hesabım, yasal sayfalar ve ortak betikler İP/TE hattındakiyle aynıdır.
#
# Çıktı: { '/~matbaa/tohumexpress-<sayfa>.html': [tür, 0, html], '/tohumexpress-foto/mt-*.png': …, '/tv-*.js': … }
# Worker, aktif tema "matbaa" iken (KV "site-tema") ya da panel önizlemesinde sayfayı bu ön ekli kopyadan verir.
# Marka: "Firma Adı" yer tutucusu ve alan adı yer tutucusu (matbaa-alan.invalid) çalışma anında tema-havuz.js'te doldurulur.
#
#   python3 scripts/matbaa-sablon.py --olc     # sayfa boyutlarını yazdırır
import html as H, importlib.util, io, base64, json, os, re, sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ON = '/~matbaa'
ALAN_YER = 'matbaa-alan.invalid'
AD_YER = 'Firma Adı'

def _ip():
    spec = importlib.util.spec_from_file_location('ip_matbaa', os.path.join(KOK, 'scripts', 'ilaclamapompasi-yayinla.py'))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

GRUP = [('Kartvizit', 'kartvizit', 'Standart, kabartma lak, yaldız ve özel kesim kartlar.'),
        ('Broşür ve El İlanı', 'brosur', 'Tek sayfa, iki ve üç kırımlı broşürler, el ilanları ve kataloglar.'),
        ('Etiket ve Sticker', 'sticker', 'Rulo etiket, kuşe, şeffaf ve kraft etiketler.'),
        ('Afiş ve Poster', 'afis', 'İç ve dış mekân afiş ve poster baskıları.'),
        ('Bayrak ve Branda', 'bayrak', 'Masa, gönder ve yelken bayrak; vinil branda.'),
        ('Promosyon', 'promosyon', 'Kupa, kalem, ajanda, takvim ve anahtarlık.'),
        ('Tekstil Baskı', 'tekstil', 'Tişört, sweatshirt, şapka ve önlük baskısı.'),
        ('Ambalaj ve Kutu', 'ambalaj', 'Kutu, çanta, kargo etiketi ve teşekkür kartı.')]
ARAMA = {'Kartvizit': 'Kartvizit', 'Broşür ve El İlanı': 'Broşür', 'Etiket ve Sticker': 'Sticker', 'Afiş ve Poster': 'Afiş', 'Bayrak ve Branda': 'Bayrak',
         'Promosyon': 'Promosyon', 'Tekstil Baskı': 'Tişört', 'Ambalaj ve Kutu': 'Kutu'}
LINK = lambda ad: '/kategori?q=' + ARAMA.get(ad, ad).replace(' ', '%20')

# Özgün palet (matbaa-analiz.md 6.3): TE değişkenleri → matbaa değerleri
RENK = {'--g: #1d6b34': '--g: #1F6FEB', '--g-d: #0f4220': '--g-d: #1557C0', '--g-dd: #0a2e16': '--g-dd: #16202E', '--g-l: #6fae3c': '--g-l: #12A15A',
        '--g-s: #eef5e8': '--g-s: #E8F0FE', '--o: #f08a00': '--o: #FF6B4A', '--o-d: #c86f00': '--o-d: #E2553A', '--o-s: #fff3e2': '--o-s: #FFF0EC',
        '--cream: #f5f7f4': '--cream: #FBFAF7', '--sand: #eef1ec': '--sand: #F2F5F9', '--ink: #17201a': '--ink: #16202E',
        '--muted: #5d685f': '--muted: #5B6678', '--line: #e3e7e1': '--line: #E3E8EF'}

METIN = [
    ('Her tohumda ekim zamanı, derinlik ve çimlenme bilgisi', 'Her üründe ölçü, malzeme ve adet seçenekleri'),
    ('Ekim zamanı geldiğinde haber verelim', 'Kampanya ve yeni ürünlerden haberdar olun'),
    ('Ayda bir e-posta: o ay ne ekilir, yeni gelen tohumlar.', 'Ayda en fazla bir e-posta: yeni ürünler, kampanyalar ve dosya hazırlama ipuçları.'),
    ('Abone olarak ekim hatırlatmaları ve yeni ürünlerle', 'Abone olarak kampanyalar ve yeni ürünlerle'),
    ('Sebze, çiçek, çim, aromatik ve ata tohumları; fide toprağı ve doğal gübreler. Her tohumda ekim bilgisiyle.', 'Kartvizit, broşür, etiket, afiş, bayrak, promosyon ve tekstil baskı. Her üründe ölçü, malzeme ve adet seçenekleriyle.'),
    ('<b>Bize sorun</b> ekim ve bakım', '<b>Bize sorun</b> dosya ve baskı'), ('Ekim rehberi ve ürün detayları ↓', 'Ürün bilgisi ve baskı detayları ↓'),
    ('Bu ay ekebileceğiniz tohumlara göz atın.', 'Baskı ürünlerimize göz atın.'), ('Bu ay ne ekilir? →', 'Ürünleri incele →'),
    ('Ekim zamanı hatırlatmaları ve yeni tohumlardan e-posta ile haberdar olmak istiyorum.', 'Kampanya ve yeni ürünlerden e-posta ile haberdar olmak istiyorum.'),
    ('Tohumlarınız, siparişleriniz ve ekim takviminiz tek yerde.', 'Siparişleriniz, dosyalarınız ve adresleriniz tek yerde.'),
    ('Aldığınız tohumların ekim zamanı gelince hatırlatalım', 'Siparişinizin durumunu adım adım takip edin'),
    ('Sipariş, ürün ve ekim konusundaki', 'Sipariş, ürün ve baskı konusundaki'), ('Ürün ve ekim sorusu', 'Ürün ve baskı sorusu'),
    ('Ekim ve yetiştirme rehberi →', 'Baskı rehberi →'), ('Tüm tohumlar →', 'Tüm ürünler →'),
    ('Ekim ve yetiştirme rehberi', 'Baskı rehberi'),
    ('Ne zaman ne ekilir, fide nasıl yetiştirilir, sebze yatağı nasıl kurulur: tohumdan hasada uygulamalı bilgiler.', 'Dosya hazırlama, kâğıt ve yüzey seçimi, renk ve ölçü üzerine uygulamalı bilgiler.'),
    ('>Ekim rehberi<', '>Baskı rehberi<'), (' | Sebze, Çiçek ve Ata Tohumları', ' | Matbaa, Reklam ve Promosyon Baskı'),
]

def menu_html():
    li = ''.join(f'<li class="md"><a href="{LINK(a)}" class="mdl">{H.escape(a)}</a></li>' for a, _, _ in GRUP)
    return '<nav class="ust-nav" aria-label="Kategoriler"><ul>' + li + '<li class="md"><a href="/teklif-iste" class="mdl mt-tk">Teklif iste</a></li></ul></nav>'

def mobil_menu():
    k = ''.join(f'<a href="{LINK(a)}"><span class="mt-mi">{H.escape(a[:1])}</span>{H.escape(a)}</a>' for a, _, _ in GRUP)
    return f'<div class="kl">\n   <a href="/kategori"><span class="mt-mi">★</span>Tüm ürünler</a>\n   {k}\n  </div>'

def ana_sayfa(IP):
    def f(h):
        t = open(os.path.join(IP.V, 'ana-sayfa.html'), encoding='utf-8').read()
        i = h.find('<main'); j = h.find('</main>')
        return h[:h.find('>', i) + 1] + t + h[j:]
    return f

def gorseller(out):
    """Logo yok: metin logo kullanılır. Yalnız sade bir simge (favicon) üretilir."""
    from PIL import Image, ImageDraw
    for n, s in (('mt-favicon-32.png', 32), ('mt-favicon-180.png', 180), ('mt-favicon-192.png', 192)):
        im = Image.new('RGB', (s, s), (31, 111, 235)); d = ImageDraw.Draw(im)
        r = s // 5; d.rectangle((r, r, s - r, s - r), outline=(255, 255, 255), width=max(2, s // 14)); d.rectangle((s // 2 - s // 10, s // 2 - s // 10, s // 2 + s // 10, s // 2 + s // 10), fill=(255, 107, 74))
        b = io.BytesIO(); im.save(b, 'PNG'); out['/tohumexpress-foto/' + n] = ['image/png', 1, base64.b64encode(b.getvalue()).decode()]

LOGO = '<span class="mtLogo"><b data-marka>' + AD_YER + '</b><i>LOGO</i></span>'
STIL = ('<style id="mtStil">'
        '.mtLogo{display:inline-flex;align-items:center;gap:8px;height:100%;white-space:nowrap}'
        '.mtLogo b{font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif;font-weight:800;font-size:21px;letter-spacing:-.02em;color:var(--g-dd)}'
        '.mtLogo i{font-style:normal;font-size:10.5px;font-weight:800;letter-spacing:.08em;color:#fff;background:var(--g);border-radius:6px;padding:3px 6px}'
        'header.top .logo{width:auto!important;min-width:150px;display:flex;align-items:center}footer .flogo{display:inline-flex;align-items:center;background:#fff;border-radius:14px;padding:10px 14px}'
        '.mt-mi{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:10px;background:var(--g-s);color:var(--g);font-weight:800;margin-right:10px;flex:none}'
        '.ust-nav .mt-tk{color:var(--o)!important}'
        '.facts,.yearbar{display:none!important}'
        '@media (max-width:860px){.mtLogo b{font-size:18px}}'
        '</style>')

def donustur(h, f):
    # yazı tipi: başlıklar grotesk (Plus Jakarta Sans), gövde Inter
    h = h.replace('family=Fraunces:opsz,wght@9..144,600;9..144,700&', 'family=Plus+Jakarta+Sans:wght@600;700;800&').replace('Fraunces, Georgia, serif', '"Plus Jakarta Sans", Inter, system-ui, sans-serif')
    # logo: görsel yerine metin logo
    h = re.sub(r'<img[^>]*src="/tohumexpress-foto/ip-logo\.webp"[^>]*>', LOGO, h)
    h = h.replace('/tohumexpress-foto/favicon-', '/tohumexpress-foto/mt-favicon-')
    # kategori sayfası: tek "pompa" anahtarı yerine her kategori anahtarı çalışır; adres boşsa tüm ürünler
    if f in ('kategori', 'ana-sayfa'):
        h = re.sub(r"const KATL = \{ pompa: \[.*?\] \};",
                   "const KATL = new Proxy({ ara: ['Arama sonuçları', '', ''], sebze: ['Ürünler', '', ''] }, { get: (o, k) => o[k] || (typeof k === 'string' ? [typeof KAT_AD === 'object' && KAT_AD[k] || (k.charAt(0).toLocaleUpperCase('tr') + k.slice(1)), '', ''] : undefined) });",
                   h, count=1, flags=re.S)
        h = h.replace("|| 'pompa'", "|| 'ara'").replace("? 'ara' : 'pompa')", "? 'ara' : 'ara')")
        h = h.replace("KK === 'ara' ? '“' + QQ + '” için sonuçlar' : bas", "KK === 'ara' ? (QQ ? '“' + QQ + '” için sonuçlar' : 'Tüm ürünler') : bas")
        h = h.replace("(KK === 'ara' ? '“' + QQ + '” araması' : bas)", "(KK === 'ara' ? (QQ ? '“' + QQ + '” araması' : 'Tüm ürünler') : bas)")
    h = h.replace('</head>', STIL + '</head>', 1)
    h = h.replace('placeholder="Tohum, bitki ya da marka arayın: domates, lavanta, Arzuman…"', 'placeholder="Ne bastırmak istersiniz? Kartvizit, sticker, afiş…"')
    h = h.replace('href="/kategori?k=pompa"', 'href="/kategori"').replace('"logo": "/tohumexpress-foto/ip-logo.webp"', '"logo": "/tohumexpress-foto/mt-favicon-192.png"')
    if f == 'ana-sayfa':
        h = re.sub(r'<title>[^<]*</title>', '<title>' + AD_YER + ': Kartvizit, Broşür, Etiket ve Promosyon Baskı</title>', h, count=1)
        h = re.sub(r'(<meta name="description" content=")[^"]*(")', r'\1Kartvizit, broşür, etiket, afiş, bayrak, promosyon ve tekstil baskı: ölçü, malzeme ve adet seçin, fiyatı ve kargo gününü sipariş öncesi görün.\2', h, count=1)
    for x, y in (('İlaçlama pompası', 'Baskı ürünü'), ('ilaçlama pompası', 'baskı ürünü'), ('İlaçlama Pompaları', 'Baskı ürünleri'), ('ilaçlama pompaları', 'baskı ürünleri'),
                 ('İlaçlama rehberi', 'Baskı rehberi'), ('Pompaları incele', 'Ürünleri incele'), ('Pompa ara…', 'Ürün ara…')):
        h = h.replace(x, y)
    return h

def dosyalar():
    IP = _ip()
    IP.V = os.path.join(KOK, 'veri', 'matbaa'); IP.AD, IP.ALAN = AD_YER, ALAN_YER
    IP.KAT = GRUP; IP.ADRES = {a: LINK(a) for a, _, _ in GRUP}; IP.KATK = LINK
    IP.RENK = RENK; IP.METIN = METIN
    IP.menu_html = menu_html; IP.mobil_menu = mobil_menu; IP.ana_sayfa = ana_sayfa(IP); IP.gorseller = gorseller
    F = IP.dosyalar()
    out = {}
    for yol, v in F.items():
        if yol.endswith('.html'):
            if re.search(r'panel|eposta', yol): continue  # yönetim paneli ve e-posta şablonları temadan bağımsız
            f = yol.split('tohumexpress-', 1)[1][:-5]
            out[ON + yol] = [v[0], v[1], donustur(v[2], f)]
        elif yol.startswith('/tv-') or '/mt-' in yol:
            out[yol] = v
    return out

if __name__ == '__main__':
    F = dosyalar()
    if '--olc' in sys.argv:
        import gzip
        top = 0
        for k, v in sorted(F.items()):
            n = len(v[2].encode()); top += n; print(f'{n:>9}  {k}')
        print('toplam', top, 'sıkıştırılmış ~', len(gzip.compress(json.dumps(F).encode())))
