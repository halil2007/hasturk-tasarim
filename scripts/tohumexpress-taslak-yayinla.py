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
import hashlib, base64, json, os, re, shutil, subprocess, sys, tempfile

HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
TASLAK = os.path.join(KOK, 'taslak')
VERI = os.path.join(KOK, 'veri', 'tohumexpress')
TUR = {'.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.json': 'application/json; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg'}
ALAN = 'https://tohumexpress.com'

URUN_PARCA = {}  # ürün sayfasından ayrılan, isteğe göre yalnız ilgili ürünü gönderilen veriler

# Ürün Bul'un Tohum Express kopyası: public/pm-search.js değiştirilmez; yalnız TE'ye giden kopyada karışım bileşen
# listelerine (ad, renk, litre ağırlığı kg/L) sette olan dere kumu ve zeolit eklenir (kullanıcı isteği, Aralık 2026).
# Desen bulunamazsa dosya olduğu gibi yayınlanır ve uyarı basılır (sihirbaz tarifi o zaman bu ikisini en yakın bileşenle gösterir).
UB_EK = [('"beyaz-pomza":"beyaz pomza"}', '"beyaz-pomza":"beyaz pomza","dere-kumu":"dere kumu",zeolit:"zeolit"}'),
         ('"beyaz-pomza":"#e6e3dd"}', '"beyaz-pomza":"#e6e3dd","dere-kumu":"#c9a66b",zeolit:"#b8c4b0"}'),
         ('"beyaz-pomza":.65}', '"beyaz-pomza":.65,"dere-kumu":1.5,zeolit:.9}')]
def urunbul_widget(js):
    for a, b in UB_EK:
        if js.count(a) == 1: js = js.replace(a, b)
        else: print('UYARI: Ürün Bul bileşen listesi bulunamadı:', a)
    # Üst menünün açılır paneli (sticky başlığın içinde) kısa ekranlarda düğmenin hizasına iniyor; düğme onu engel sayıp
    # yukarı kaçıyor, menü kapanınca geri iniyordu. Açılır menü paneli engel sayılmaz (kullanıcı bildirimi, Aralık 2026).
    a = 'function Gr(t){for(var e=t,'
    if js.count(a) == 1: js = js.replace(a, 'function Gr(t){if(t&&t.closest&&t.closest(".mega,.mmenu"))return null;for(var e=t,')
    else: print('UYARI: Ürün Bul engel denetimi bulunamadı')
    # Ayar (menu.json) gelene kadar düğme varsayılan mavi görünüyordu; sitenin yeşili varsayılan olsun
    return js.replace('||"#0b5d73"', '||"#1d6b34"')

def urun_sayfasi_ayir(h):
    dec = json.JSONDecoder()
    for ad, isaret in (('YALL', 'const YALL = '), ('DESC', 'const DESC = '), ('META', ', META = '), ('METAB', ', METAB = ')):
        i = h.index(isaret) + len(isaret)
        veri, j = dec.raw_decode(h, i)
        URUN_PARCA[ad] = veri
        h = h[:i] + '__' + ad + '__' + h[j:]
    return h

# Uzantısız adresler: sayfa içindeki bağlantılar /kategori, /sepet, /urun-adi biçimine çevrilir (kaynak dosyalar değişmez)
TEMIZ_ADLAR = ['hakkimizda', 'iletisim', 'teslimat-ve-iade', 'on-bilgilendirme-formu', 'mesafeli-satis-sozlesmesi', 'gizlilik-politikasi', 'kategori', 'sepet', 'odeme', 'giris', 'hesabim', 'bilgi', 'yorum-yap', 'panel', 'eposta-sablonlari', 'eposta-yorum', 'bulunamadi']
def temiz(h):
    h = h.replace('/tohumexpress-odeme*', '/odeme*')
    h = h.replace('<a href="tohumexpress-bilgi.html#mesafeli">Ön Bilgilendirme Formu</a>', '<a href="/on-bilgilendirme-formu" target="_blank">Ön Bilgilendirme Formu</a>').replace('<a href="tohumexpress-bilgi.html#mesafeli">Mesafeli Satış Sözleşmesi</a>', '<a href="/mesafeli-satis-sozlesmesi" target="_blank">Mesafeli Satış Sözleşmesi</a>')
    for x, y in (('hakkimizda', 'hakkimizda'), ('iletisim', 'iletisim'), ('teslimat', 'teslimat-ve-iade'), ('mesafeli', 'mesafeli-satis-sozlesmesi'), ('gizlilik', 'gizlilik-politikasi'), ('uyelik', 'gizlilik-politikasi')):
        h = h.replace('tohumexpress-bilgi.html#' + x, '/' + y)
    h = h.replace('tohumexpress-bilgi.html', '/hakkimizda')
    h = re.sub(r'/?tohumexpress-urun\.html\?u=', '/', h)
    h = re.sub(r'/?tohumexpress-ana-sayfa\.html', '/', h).replace('com//', 'com/').replace('"/#', '"/#')
    h = re.sub(r'/?tohumexpress-(' + '|'.join(TEMIZ_ADLAR) + r')\.html', r'/\1', h)
    return h

# Ürün görselleri: veri/tohumexpress/gorsel/ altındaki ana dosyalardan (1080 px) /g/<yol>/image_<boyut>.webp dosyaları üretilir
# ve Worker statik dosyaları olarak yayınlanır. İki parçalı yollar (hesap/görsel.webp) boyutlanır, diğerleri olduğu gibi kopyalanır.
GORSEL = os.path.join(VERI, 'gorsel')
G_BOYUT = (360, 540, 720, 1080)
G_ONBELLEK = os.path.join(tempfile.gettempdir(), 'te-gorsel-onbellek')

def _boyutla(is_):
    from PIL import Image
    kaynak, hedefler = is_
    im = None
    for n, h in hedefler:
        if os.path.exists(h): continue
        if im is None: im = Image.open(kaynak); im.load()
        os.makedirs(os.path.dirname(h), exist_ok=True)
        if im.width <= n: shutil.copyfile(kaynak, h); continue
        k = im.resize((n, round(im.height * n / im.width)), Image.LANCZOS)
        k.save(h, 'WEBP', quality=64, method=6)

def gorsel_hazirla(hedef):
    from concurrent.futures import ThreadPoolExecutor
    isler, kopya = [], []
    for kok, _, dosyalar_ in os.walk(GORSEL):
        for f in dosyalar_:
            tam = os.path.join(kok, f); yol = os.path.relpath(tam, GORSEL).replace(os.sep, '/')
            if yol.count('/') == 1 and yol.endswith('.webp'):
                ana = yol[:-5]
                isler.append((tam, [(n, os.path.join(G_ONBELLEK, ana, 'image_%d.webp' % n)) for n in G_BOYUT]))
            else: kopya.append((tam, yol))
    with ThreadPoolExecutor(8) as havuz: list(havuz.map(_boyutla, isler))
    g = os.path.join(hedef, 'g'); adet = 0
    for kaynak, hs in isler:
        for n, h in hs:
            y = os.path.join(g, os.path.relpath(h, G_ONBELLEK)); os.makedirs(os.path.dirname(y), exist_ok=True)
            try: os.link(h, y)
            except OSError: shutil.copyfile(h, y)
            adet += 1
    for tam, yol in kopya:
        y = os.path.join(g, yol); os.makedirs(os.path.dirname(y), exist_ok=True); shutil.copyfile(tam, y); adet += 1
    open(os.path.join(hedef, '_headers'), 'w').write('/g/*\n  Cache-Control: public, max-age=31536000, immutable\n  X-Content-Type-Options: nosniff\n  Access-Control-Allow-Origin: *\n')
    print('görseller:', adet, 'dosya')

# Sayfalardaki ikas görsel/video adresleri kendi alanımıza çevrilir (görüntüleyici sabiti göreli, diğerleri mutlak).
def ikas_cevir(h):
    h = h.replace("const CDN = 'https://cdn.myikas.com/images/'", "const CDN = '/g/'")
    return h.replace('https://cdn.myikas.com/images/', 'https://tohumexpress.com/g/').replace('https://cdn.myikas.com/videos/', 'https://tohumexpress.com/g/videos/')

# Kalıcı sepet: sepet tarayıcıda (localStorage) 30 gün saklanır; sekme kapansa da kaybolmaz. Ziyaretçi yeni bir oturumda geri
# geldiğinde sepette ürün varsa küçük bir hatırlatma çıkar. E-posta gönderilmez; sepet alışverişin zorunlu işlevidir.
SEPET_HATIRLAT = """<script>/* KALICI_SEPET */(function(){try{var L=localStorage,S=sessionStorage,G=30*864e5,t=+L.getItem('teSepet_t')||0;
if(!L.getItem('teSepet')&&S.getItem('teSepet'))L.setItem('teSepet',S.getItem('teSepet'));
if(t&&Date.now()-t>G)L.removeItem('teSepet');var n=0;try{n=(JSON.parse(L.getItem('teSepet')||'[]')||[]).reduce(function(a,x){return a+(+x[1]||0)},0)}catch(e){}
var simdi=Date.now(),uzak=t&&simdi-t>30*6e4,son=+L.getItem('teSepet_h')||0;if(n)L.setItem('teSepet_t',simdi);var yeni=!S.getItem('te_oturum');S.setItem('te_oturum','1');
if(!yeni||!n||!uzak||simdi-son<6*36e5||/^\\/(sepet|odeme|giris|hesabim)/.test(location.pathname))return;
L.setItem('teSepet_h',simdi);document.addEventListener('DOMContentLoaded',function(){setTimeout(function(){var d=document.createElement('div');d.id='teSepetHat';d.setAttribute('role','status');
d.style.cssText='position:fixed;left:16px;bottom:16px;z-index:9998;background:#fff;color:#163a24;border:1px solid #dfe7dd;border-radius:14px;padding:12px 12px 12px 16px;display:flex;gap:12px;align-items:center;font:500 14.5px/1.35 inherit;box-shadow:0 12px 30px rgba(0,0,0,.14);max-width:calc(100vw - 32px)';
d.innerHTML='<span>\\uD83D\\uDED2 Sepetinizde <b>'+n+' ürün</b> sizi bekliyor.</span><a href="/sepet" style="background:#1f7a3f;color:#fff;border-radius:10px;padding:8px 12px;text-decoration:none;font-weight:600;white-space:nowrap">Sepete git</a><button type="button" aria-label="Kapat" style="border:0;background:none;font-size:20px;line-height:1;color:#6b7a6e;cursor:pointer;padding:4px">\\u00D7</button>';
d.querySelector('button').onclick=function(){d.remove()};var alt=12;['.tabbar','#teCerez'].forEach(function(q){var e=document.querySelector(q);if(e&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden'){var r=e.getBoundingClientRect();if(r.height&&r.top<innerHeight)alt=Math.max(alt,innerHeight-r.top+10)}});d.style.bottom=alt+'px';document.body.appendChild(d);setTimeout(function(){d.remove()},15000)},1200)})}catch(e){}})();</script>"""

def kalici_sepet(h):
    h = h.replace("sessionStorage.getItem('teSepet')", "localStorage.getItem('teSepet')").replace("sessionStorage.setItem('teSepet'", "localStorage.setItem('teSepet'").replace("sessionStorage.removeItem('teSepet')", "localStorage.removeItem('teSepet')")
    if 'teSepet' in h: h = h.replace('<head>', '<head>\n' + SEPET_HATIRLAT, 1)
    return h

# Sayfa hızı (sayfa görselleri): /tohumexpress-foto/*.webp yeniden sıkıştırılır ve 480 px genişlikte küçük kopyası üretilir;
# sayfalardaki <img src="…tohumexpress-foto/X.webp"> etiketlerine srcset eklenir (telefon küçüğünü indirir).
def foto_kucult(veri):
    import io
    from PIL import Image
    im = Image.open(io.BytesIO(veri)); im.load()
    def kaydet(g, q):
        b = io.BytesIO(); g.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
    ana = kaydet(im, 70); ana = ana if len(ana) < len(veri) else veri
    if im.width <= 520: return ana, None
    k = im.resize((480, round(im.height * 480 / im.width)), Image.LANCZOS)
    return ana, kaydet(k, 66)

# Alt bilgideki ödeme logoları (kullanıcı isteği): Mastercard, American Express, VISA ve Troy. Vektör (net görünür).
_L = lambda ic, ad: f'<i class="pl" role="img" aria-label="{ad}"><svg viewBox="0 0 50 30" width="50" height="30">{ic}</svg></i>'
ODEME_LOGOLAR = ('<style>.pay{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.pay .pl{display:inline-flex;line-height:0}.pay .pl svg{border-radius:5px;box-shadow:0 0 0 1px rgba(0,0,0,.08)}'
    '.pay .eft{background:#fff;color:#1f3b2a;font:700 11px/1 Inter,system-ui,sans-serif;border-radius:5px;padding:0 9px;height:30px;display:inline-flex;align-items:center;box-shadow:0 0 0 1px rgba(0,0,0,.08)}</style>'
    '<div class="pay">'
    + _L('<rect width="50" height="30" fill="#fff"/><circle cx="20" cy="15" r="9" fill="#EB001B"/><circle cx="30" cy="15" r="9" fill="#F79E1B"/><path d="M25 7.5a9 9 0 0 1 0 15 9 9 0 0 1 0-15z" fill="#FF5F00"/>', 'Mastercard')
    + _L('<rect width="50" height="30" fill="#2E77BC"/><text x="25" y="13.2" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="6.6" font-weight="700" fill="#fff" letter-spacing=".3">AMERICAN</text><text x="25" y="21.8" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="6.6" font-weight="700" fill="#fff" letter-spacing=".3">EXPRESS</text>', 'American Express')
    + _L('<rect width="50" height="30" fill="#fff"/><text x="25" y="20" text-anchor="middle" font-family="Arial Black,Arial,Helvetica,sans-serif" font-size="13" font-style="italic" font-weight="900" fill="#1A1F71" letter-spacing="-.3">VISA</text>', 'VISA')
    + _L('<rect width="50" height="30" fill="#fff"/><text x="25" y="19.5" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="12.5" font-weight="700" fill="#1D2E5C" letter-spacing="-.2">tr<tspan fill="#00A0AF">o</tspan>y</text>', 'Troy')
    + '</div>')  # Havale/EFT rozeti kaldırıldı (kullanıcı isteği)

def hizli_sayfa(h):
    # Görseller: küçük kopya + boyut ipucu; ana sayfadaki ilk büyük görsel (LCP) yüksek öncelikli
    def img(m):
        t, yol = m.group(0), m.group(2)
        if 'srcset' in t or yol.endswith('-480.webp'): return t
        k = '/tohumexpress-foto/' + yol + '-480.webp'
        return t.replace(m.group(1), f'{m.group(1)} srcset="{k} 480w, /tohumexpress-foto/{yol}.webp 960w" sizes="(max-width: 700px) 60vw, 480px"', 1)
    h = re.sub(r'(src="/?tohumexpress-foto/((?:hero|kat|blog)-[a-z0-9-]+)\.webp")[^>]*>', img, h)
    h = h.replace('<img loading="lazy" src="tohumexpress-foto/kat-${k === \'toprak\' ? \'toprak2\' : k}.webp"', '<img loading="lazy" src="tohumexpress-foto/kat-${k === \'toprak\' ? \'toprak2\' : k}.webp" srcset="/tohumexpress-foto/kat-${k === \'toprak\' ? \'toprak2\' : k}-480.webp 480w, /tohumexpress-foto/kat-${k === \'toprak\' ? \'toprak2\' : k}.webp 960w" sizes="(max-width: 700px) 50vw, 300px"')
    h = h.replace('<img src="tohumexpress-foto/hero-tohum.webp"', '<img fetchpriority="high" src="tohumexpress-foto/hero-tohum.webp"', 1)
    # Kategori: ürün ızgarası betikle dolana kadar yer ayrılır (alttaki metin kaymasın)
    if '<section class="katbilgi"' in h:
        h = h.replace('</head>', '<style>.kt:not(.hazir){min-height:110vh}</style></head>', 1)
        i = h.rfind('</body>'); h = h[:i] + '<script>(function(){var k=document.querySelector(".kt");if(k)k.classList.add("hazir")})()</script>' + h[i:]
    # Blog listesi: ilk kartın görseli ekranın en büyük öğesi; tembel yüklenmez
    i = h.find('<img class="kg"')
    if i >= 0:
        j = h.find('>', i); h = h[:i] + h[i:j].replace(' loading="lazy"', ' fetchpriority="high"') + h[j:]
    h = h.replace('sizes="(max-width: 700px) 60vw, 480px" alt="" loading="lazy" width="960" height="640"', 'sizes="(max-width: 700px) 92vw, 480px" alt="" loading="lazy" width="960" height="640"')
    # Google Merchant "yanlış beyan" kuralları: sitede olmayan ödeme yöntemi gösterilmez, satıcı ünvanı görünür, sabit fiyat yazılmaz
    h = h.replace('<div class="pay"><span>VISA</span><span>Mastercard</span><span>TROY</span></div>', ODEME_LOGOLAR)
    h = h.replace('<small>Premium Fide Toprağı · ₺249</small>', '<small>Premium Fide Toprağı</small>')
    h = h.replace('<b>Uzmanımıza sorun</b>', '<b>Bize sorun</b>')
    # ikas artık kullanılmıyor
    h = h.replace('<link rel="preconnect" href="https://cdn.myikas.com" crossorigin>', '')
    # Yazı tipleri sayfa çizimini bekletmez
    h = re.sub(r'<link href="(https://fonts\.googleapis\.com/css2[^"]+)" rel="stylesheet">', lambda m: f'<link rel="preload" as="style" href="{m.group(1)}" onload="this.onload=null;this.rel=\'stylesheet\'"><noscript><link rel="stylesheet" href="{m.group(1)}"></noscript>', h)
    return h

# Bahçe ekipmanları ve halk sağlığı ürünleri (canlı katalogdaki "yeni" ürünler, scripts/tohumexpress-ekipman-ekle.py).
# Kategori yapısı ikas'takiyle aynı: ana kategori → alt kategori → (ilaçlama pompalarında) alt-alt kategori; bir ürün birden çok
# alt kategoride olabilir (canlı katmanda "alt" listesi). Menüler, kategori ve ürün sayfaları burada bu yapıya göre genişletilir.
EKIPMAN_MENU = [
    ('#İlaçlama Pompaları', 'ekipman', 'İlaçlama Pompaları'), ('Manuel İlaçlama Pompaları', 'ekipman', 'Manuel İlaçlama Pompaları'),
    ('Akülü / Şarjlı İlaçlama Pompaları', 'ekipman', 'Akülü / Şarjlı İlaçlama Pompaları'), ('El Tipi İlaçlama Pompası', 'ekipman', 'El Tipi İlaçlama Pompası'),
    ('İlaçlama Pompası Yedek Parçası', 'ekipman', 'İlaçlama Pompası Yedek Parçası'),
    ('#Bahçe El Aletleri', 'ekipman', 'Bahçe El Aletleri'), ('El Aletleri', 'ekipman', 'El Aletleri'),
    ('Budama, Çim, Çit Makasları ve Testereleri', 'ekipman', 'Budama, Çim, Çit Makasları ve Testereleri'),
    ('Çim, Çit ve Çiçek Ayırıcılar', 'ekipman', 'Çim, Çit ve Çiçek Ayırıcılar'), ('Sulama Malzemeleri', 'ekipman', 'Sulama Malzemeleri'),
    ('#Halk Sağlığı Ürünleri', 'hasere', None), ('Böcek İlaçları', 'hasere', 'Böcek İlaçları'), ('Sinek İlaçları', 'hasere', 'Sinek İlaçları'),
    ('Hamamböceği ve Karınca İlaçları', 'hasere', 'Hamamböceği ve Karınca İlaçları'), ('Tahtakurusu İlaçları', 'hasere', 'Tahtakurusu İlaçları'),
    ('Kene ve Akar Ürünleri', 'hasere', 'Kene ve Akar Ürünleri'), ('Fare İlaçları', 'hasere', 'Fare İlaçları'),
]
def ekipman_sayfa(h, f):
    from urllib.parse import quote
    import html as _h
    K = lambda k, a=None: '/kategori?k=' + k + ('&amp;alt=' + quote(a) if a else '')
    # Masaüstü üst menü
    m = re.search(r'<svg[^>]*><path d="m6 9 6 6 6-6"/></svg>', h)
    _n = re.search(r'<nav class="ust-nav".*?</nav>', h, re.S)
    if m and _n and '<li class="hl">' in _n.group(0) and 'k=ekipman' not in _n.group(0):
        sub = ''.join(f'<li class="gb"><a href="{K(k, a)}">{_h.escape(ad[1:])}</a></li>' if ad.startswith('#') else f'<li><a href="{K(k, a)}">{_h.escape(ad)}</a></li>' for ad, k, a in EKIPMAN_MENU)
        li = (f'<li class="md"><a href="{K("ekipman")}" class="mdl">Bahçe Ekipmanları{m.group(0)}</a><div class="mega"><div class="wrap mg"><div class="ms"><div class="mh"><b>Bahçe Ekipmanları ve Halk Sağlığı</b><a href="{K("ekipman")}">Tümünü gör ›</a></div>'
              f'<ul style="columns:2;column-gap:28px">{sub}</ul></div></div></div></li>')
        h = h.replace('<li class="hl">', li + '<li class="hl">', 1)
    # Telefon menüsü
    i = h.find('<nav class="pan"')
    if i >= 0 and 'kat-ekipman' not in h:
        j = h.find('</div>\n  <div class="vurgu">', i)
        if j > 0:
            alt = lambda k: ''.join(f'<a href="{K(kk, a)}">{_h.escape(ad.lstrip("#"))}</a>' for ad, kk, a in EKIPMAN_MENU if kk == k and a)
            ek = (f'\n   <details class="ac"><summary><img src="tohumexpress-foto/kat-ekipman.webp" alt="" loading="lazy">Bahçe Ekipmanları</summary><div class="alt"><a href="{K("ekipman")}">Tüm bahçe ekipmanları</a>{alt("ekipman")}</div></details>'
                  f'\n   <details class="ac"><summary><img src="tohumexpress-foto/kat-hasere.webp" alt="" loading="lazy">Halk Sağlığı Ürünleri</summary><div class="alt"><a href="{K("hasere")}">Tüm halk sağlığı ürünleri</a>{alt("hasere")}</div></details>\n  ')
            h = h[:j] + ek + h[j:]
    # Kategori sayfası: başlıklar, çoklu alt kategori
    if f == 'tohumexpress-kategori.html':
        h = h.replace("ara: ['Arama sonuçları', '', 'kat-sebze'] };", "ekipman: ['Bahçe Ekipmanları', 'İlaçlama pompaları, bahçe el aletleri, budama makas ve testereleri, çim ve çiçek ayırıcıları, sulama malzemeleri.', 'kat-ekipman'], hasere: ['Halk Sağlığı Ürünleri', 'Böcek, sinek, hamamböceği, karınca, tahtakurusu, kene ve akar ile fare mücadelesinde kullanılan ürünler.', 'kat-hasere'], ara: ['Arama sonuçları', '', 'kat-sebze'] };", 1)
        h = h.replace('const katOf2 = (s) => KAT_C[s] || katOf2_(s);', "const katOf2 = (s) => KAT_C[s] || katOf2_(s);\nconst ALTM = {}; Object.entries((typeof window !== 'undefined' && window.CANLI) || {}).forEach(([s, c]) => { if (Array.isArray(c.alt) && c.alt.length) ALTM[s] = c.alt; });", 1)
        h = h.replace('!G.alt.has(FDALT[s])', '!(ALTM[s] || [FDALT[s]]).some((a) => G.alt.has(a))').replace('GSL.map((s) => FDALT[s])', 'GSL.flatMap((s) => ALTM[s] || [FDALT[s]])').replace('(s, v) => FDALT[s] === v', '(s, v) => (ALTM[s] || [FDALT[s]]).includes(v)')
        sira = json.dumps([a for _, _, a in EKIPMAN_MENU if a], ensure_ascii=False)
        h = h.replace('GSL.flatMap((s) => ALTM[s] || [FDALT[s]]).filter(Boolean))]', 'GSL.flatMap((s) => ALTM[s] || [FDALT[s]]).filter(Boolean))].sort((a, b) => ((' + sira + ').indexOf(a) + 1 || 99) - ((' + sira + ').indexOf(b) + 1 || 99))', 1)
    # Ürün sayfası: kategori adı ve alt kategori
    if f == 'tohumexpress-urun.html':
        h = h.replace("yatak: 'Bahçe Yatakları ve Kuleleri', saksi: 'Saksılar' }", "yatak: 'Bahçe Yatakları ve Kuleleri', saksi: 'Saksılar', ekipman: 'Bahçe Ekipmanları', hasere: 'Halk Sağlığı Ürünleri' }")
        h = h.replace("'Bahçe Yatakları ve Kuleleri': 'yatak', 'Saksılar': 'saksi' }", "'Bahçe Yatakları ve Kuleleri': 'yatak', 'Saksılar': 'saksi', 'Bahçe Ekipmanları': 'ekipman', 'Halk Sağlığı Ürünleri': 'hasere' }")
        h = re.sub(r'(\nconst KATAD_ = [^\n]*\n)', r"\1Object.entries((typeof window !== 'undefined' && window.CANLI) || {}).forEach(([s, c]) => { if (Array.isArray(c.alt) && c.alt.length) ALTK[s] = c.alt[c.alt.length - 1]; });\n", h, count=1)
    return h

# Canlı bitkiler (kullanıcı isteği, 17 Aralık 2026; ürünler scripts/tohumexpress-urun-ekle-bitki.py). Ana kategori "bitki" →
# alt kategoriler; bir bitki birden çok alt kategoride olabilir (canlı katmanda "alt").
# Bitki ağacı (kullanıcı onayı, 26 Aralık 2026; veri/tohumexpress/bitki-agaci.json): ana başlık (İç Mekân, Çiçekli Saksı, Orkideler …) ›
# bitki türü (Deve Tabanı, Draçena, Paşa Kılıcı …). Başlık bağlantısı ana başlığın sayfasına gider. Satıştaki ürünü 3 ya da daha az olan
# tür menüde gösterilmez (sayfası açık kalır). Boy, az ışık ve evcil hayvan dostu artık menüde değil; ürünlerde filtre/etiket olarak durur.
def _bitki_menu():
    try: A = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'veri', 'tohumexpress', 'bitki-agaci.json'), encoding='utf-8'))
    except FileNotFoundError: return []
    M = []
    for ust, turler in A['agac']:
        if not any(aktif for _t, _n, aktif in turler): continue   # satışta ürünü olmayan başlık menüde gösterilmez (28 Aralık 2026)
        M.append(('#' + ust, 'bitki', ust))
        M += [(t, 'bitki', t) for t, _n, aktif in turler if aktif > 3]
    return M
# Yapay bitkiler (bitkim.com) ve bitkim.com canlı bitkileri 28 Aralık 2026'da kaldırıldı (kullanıcı isteği); yapay alt kategoriler 301 ile /bitkiler'e.
BITKI_MENU = _bitki_menu()
BITKI_ACK = 'Salon, balkon ve bahçe için canlı bitkiler: iç mekân bitkileri, kaktüs ve sukulentler, dış mekân ve bahçe bitkileri.'
# Tek seçenekli ürün (kullanıcı isteği, 17 Aralık 2026): kartta "1 seçenek · Seç" yerine "Sepete ekle"; tıklayınca o seçenek doğrudan sepete girer, "'den başlayan" yazmaz
def tek_secenek(h):
    h = h.replace("VARY[s] ? `${VARY[s].v.length} seçenek · Seç`", "VARY[s] && VARY[s].v.length > 1 ? `${VARY[s].v.length} seçenek · Seç`")
    h = h.replace("${VARY[s] ? '<small style=\"font-weight:500;color:var(--muted);font-size:12.5px\">\\'den başlayan</small>' : ''}", "${VARY[s] && VARY[s].v.length > 1 ? '<small style=\"font-weight:500;color:var(--muted);font-size:12.5px\">\\'den başlayan</small>' : ''}")
    h = h.replace("  if (VARY[s] && URUN[s][4] && typeof hizliSec === 'function') { hizliSec(s); return; }", "  if (VARY[s] && VARY[s].v.length === 1 && URUN[s][4] && VARY[s].v[0][3]) { sepeteKoy(s + '|' + VARY[s].v[0][0], 1); return; }\n  if (VARY[s] && URUN[s][4] && typeof hizliSec === 'function') { hizliSec(s); return; }")
    return h

def bitki_sayfa(h, f):
    from urllib.parse import quote
    import html as _h
    K = lambda k, a=None: '/kategori?k=' + k + ('&amp;alt=' + quote(a) if a else '')
    # Masaüstü üst menü: Fideler'den sonra
    m = re.search(r'<svg[^>]*><path d="m6 9 6 6 6-6"/></svg>', h)
    _c = re.search(r'<li class="md"><a href="(?:tohumexpress-kategori\.html|/kategori)\?k=toprak" class="mdl">', h)
    _n = re.search(r'<nav class="ust-nav".*?</nav>', h, re.S)
    capa = _c.group(0) if _c else None
    if m and capa and _n and 'k=bitki' not in _n.group(0):
        gr, cur = [], None
        for ad, k, a in BITKI_MENU:
            if ad.startswith('#'): cur = [ad[1:], [], a]; gr.append(cur)
            else: cur[1].append(f'<li><a href="{K(k, a)}">{_h.escape(ad)}</a></li>')
        sub = ''.join(f'<li class="gb"><a href="{K("bitki", ba)}">{_h.escape(b)}</a></li>' + ''.join(L) for b, L, ba in gr)
        li = (f'<li class="md"><a href="{K("bitki")}" class="mdl">Bitkiler{m.group(0)}</a><div class="mega"><div class="wrap mg"><div class="ms"><div class="mh"><b>Bitkiler</b><a href="{K("bitki")}">Tümünü gör ›</a></div>'
              f'<ul style="columns:3;column-gap:28px">{sub}</ul></div></div></div></li>')
        h = h.replace(capa, li + capa, 1)
    # Telefon menüsü: Fideler'den sonra
    _f = re.search(r'<a href="(?:tohumexpress-kategori\.html|/kategori)\?k=fide"><img src="tohumexpress-foto/kat-fide\.webp" alt="" loading="lazy">Fideler</a>', h)
    fc = _f.group(0) if _f else None
    if fc and 'kat-bitki' not in h:
        alt = ''.join(f'<a href="{K(kk, a)}"><b>{_h.escape(ad[1:])}</b></a>' if ad.startswith('#') else f'<a href="{K(kk, a)}">{_h.escape(ad)}</a>' for ad, kk, a in BITKI_MENU if a)
        h = h.replace(fc, fc + f'\n   <details class="ac"><summary><img src="tohumexpress-foto/kat-bitki.webp" alt="" loading="lazy">Bitkiler</summary><div class="alt"><a href="{K("bitki")}">Tüm canlı bitkiler</a>{alt}</div></details>', 1)
    # Bitki görselleri gri fonlu fotoğraf: kartı kenardan kenara doldurur (tohum paketi vb. görseller aynen kalır)
    if 'id="bitkiGorsel"' not in h:
        h = h.replace('</head>', '<style id="bitkiGorsel">.card .im img[src*="1bd8a6bb-5159-4881-ae71-b696741a3491"]{inset:0;width:100%;height:100%;object-fit:cover}</style>\n</head>', 1)
    # Kategori sayfası geniş ekranda (kullanıcı isteği, 17 Aralık 2026): içerik genişliği ekrana göre büyür, kartlar büyük görünür
    if f == 'tohumexpress-kategori.html' and 'id="genisVitrin"' not in h:
        # Geniş ekranda kartlar büyük, ama kenarlarda beyaz boşluk kalsın (sol filtre ekrana yapışmasın)
        h = h.replace('</head>', '<style id="genisVitrin">@media(min-width:1500px){.wrap{max-width:1680px;padding-left:40px;padding-right:40px}}@media(min-width:1800px){.wrap{max-width:1720px;padding-left:48px;padding-right:48px}}</style>\n</head>', 1)
    if f == 'tohumexpress-kategori.html' and 'window.BKS=' not in h:
        # Bitkiler: varsayılan (Önerilen) ve Çok satanlar sıralaması tedarikçinin çok satan sırasına göre (veri/tohumexpress/bitki-sira.json).
        # Sırada olmayan ürünler (bitki dışı) için 1e6: diğer kategorilerin sıralaması değişmez.
        try:
            _bs = json.load(open(os.path.join(KOK, 'veri', 'tohumexpress', 'bitki-sira.json'), encoding='utf-8'))['sira']
            h = h.replace('</head>', '<script>window.BKS=' + json.dumps({x: i for i, x in enumerate(_bs)}, ensure_ascii=False, separators=(',', ':')) + '</script>\n</head>', 1)
            _d = "(((window.BKS || {})[a] ?? 1e6) - ((window.BKS || {})[b] ?? 1e6))"
            for _o, _y in [("L.sort(so === 'cok' ? (a, b) => PA[b].yc", "L.sort(so === 'cok' ? (a, b) => " + _d + " || PA[b].yc"),
                           (": (a, b) => sk[b] - sk[a]); /* STOK_SON */", ": (a, b) => " + _d + " || sk[b] - sk[a]); /* STOK_SON */"),
                           (".sort(so === 'cok' ? (a, b) => (YC[b] || [0])[0]", ".sort(so === 'cok' ? (a, b) => " + _d + " || (YC[b] || [0])[0]"),
                           (": (a, b) => sk(b) - sk(a)).sort((a, b) => /* STOK_SON2 */", ": (a, b) => " + _d + " || sk(b) - sk(a)).sort((a, b) => /* STOK_SON2 */")]:
                h = h.replace(_o, _y, 1)
        except FileNotFoundError:
            pass
    if 'id="menuSigdir"' not in h and '<nav class="ust-nav"' in h:
        # Masaüstü üst menü 8 başlıkla logo ve simgelere taşmasın: dar masaüstünde yazı küçülür, iki satıra bölünebilir
        h = h.replace('</head>', '<style id="menuSigdir">@media(min-width:861px){.ust-nav>ul{justify-content:safe center;gap:0}.ust-nav .mdl{padding:0 6px;font-size:14px}}@media(min-width:861px) and (max-width:1400px){.ust-nav .mdl{font-size:13px;padding:0 4px;white-space:normal;line-height:1.15;text-align:center;max-width:112px}}</style>\n</head>', 1)
    if f == 'tohumexpress-kategori.html':
        h = h.replace("ara: ['Arama sonuçları', '', 'kat-sebze'] };", "bitki: ['Bitkiler', '" + BITKI_ACK + "', 'kat-bitki'], ara: ['Arama sonuçları', '', 'kat-sebze'] };", 1)
        sira = json.dumps([a for _, _, a in BITKI_MENU if a], ensure_ascii=False)
        if '.sort((a, b) => (([' in h: h = h.replace('.sort((a, b) => (([', '.sort((a, b) => (([' + sira[1:-1] + ',')
        else: print('UYARI: kategori sayfasında alt kategori sıralaması bulunamadı (bitki)')
    if f == 'tohumexpress-urun.html':
        h = h.replace("hasere: 'Halk Sağlığı Ürünleri' }", "hasere: 'Halk Sağlığı Ürünleri', bitki: 'Bitkiler' }")
        h = h.replace("'Halk Sağlığı Ürünleri': 'hasere' }", "'Halk Sağlığı Ürünleri': 'hasere', 'Bitkiler': 'bitki' }")
    return h

# Temiz kategori adresleri (src/tohumexpress/kat-yol.js; kullanıcı isteği, Aralık 2026): /kategori?k=sebze&alt=… → /sebze-tohumlari/…
# Sayfadaki eski bağlantıları ve kategori sayfasının k/alt okumasını (__kq, window.KATQ) Worker yanıtta çevirir; burada yalnız betikle
# kurulan adresler: arama kutusu /ara?q=…, ürün sayfası yolu verisi. Yalnız Tohum Express sayfalarında (ilaçlama pompası bu işlevi çağırmaz).
KAT_KODLAR = ['fide', 'sebze', 'ata', 'aroma', 'cicek', 'cim', 'meyve', 'set', 'toprak', 'gubre', 'yatak', 'saksi', 'ekipman', 'hasere', 'bitki']
def kat_yol_sayfa(h, f):
    h = h.replace("location.href='/kategori'+(v?'?q='+encodeURIComponent(v):'?k=sebze')", "location.href=(v?'/ara?q='+encodeURIComponent(v):'/sebze-tohumlari')")
    h = h.replace("UrunArama.open() : location.href='/kategori'", "UrunArama.open() : location.href='/topraklar'")
    if f == 'tohumexpress-urun.html':  # sayfa yolu yapılandırılmış verisi (betikte kurulur; bağlantılar Worker'ın tarayıcı betiğiyle çevrilir)
        e = "item: 'https://tohumexpress.com/kategori?k=' + (KATK[kat] || 'sebze') }"
        if e in h: h = h.replace(e, "item: 'https://tohumexpress.com' + ((window.teKatYol && teKatYol('/kategori?k=' + (KATK[kat] || 'sebze'))) || '/kategori?k=' + (KATK[kat] || 'sebze')) }")
        else: print('UYARI: ürün sayfası sayfa yolu verisi bulunamadı')
    if f == 'tohumexpress-kategori.html' and 'new URLSearchParams(location.search)' not in h: print('UYARI: kategori sayfasında URLSearchParams(location.search) bulunamadı (Worker k/alt değerini buradan verir)')
    return h

def kat_altlar(F):
    """Sitedeki bağlantılarda geçen alt kategori adları ({k: [ad]}): Worker yeni yoldan alt kategoriyi bunlarla bulur."""
    from urllib.parse import unquote_plus
    import html as _h
    A = {}
    desen = re.compile(r'(?:tohumexpress-kategori\.html|kategori)\?k=([a-z]+)(?:&amp;|&)alt=([^"\'&<>\s#`\\)]+)')
    metinler = [v[2] for k, v in F.items() if not v[1] and not k.startswith('/~') and (k.endswith('.html') or k.endswith('.json'))]
    metinler.append(open(os.path.join(VERI, 'blog', 'yazilar.json'), encoding='utf-8').read())
    for t in metinler:
        for k, a in desen.findall(t.replace('\\u0026', '&')):
            if k not in KAT_KODLAR or '{' in a or '$' in a: continue
            ad = unquote_plus(_h.unescape(a)).strip()
            if ad and ad not in A.setdefault(k, []): A[k].append(ad)
    for _, k, a in EKIPMAN_MENU + BITKI_MENU:
        if a and a not in A.setdefault(k, []): A[k].append(a)
    return A

# Ürün kartı: fareyle üzerine gelince ürünün ikinci görseli (kullanıcı isteği, 17 Aralık 2026). Yalnız fareli cihazlarda;
# ikinci görseli olmayan üründe hiçbir şey değişmez. Görsel ilk fare hareketinde yüklenir (sayfa açılışını yavaşlatmaz).
KART2_JS = """<style>/* KART2 */@media (hover:hover) and (pointer:fine){.card .im img.im2{opacity:0;transition:opacity .28s ease;pointer-events:none}.card:hover .im img.im2.hz{opacity:1}.card:hover .im img.im1x{opacity:0;transition:opacity .28s ease}}</style>
<script>/* KART2 */(function(){if(!matchMedia('(hover:hover) and (pointer:fine)').matches)return;
var G=function(){try{return typeof GAL!=='undefined'?GAL:null}catch(e){return null}},I=function(x){try{return typeof IMG==='function'?IMG(x):x}catch(e){return x}};
var slug=function(c){var b=c.querySelector('[data-add]');if(b&&b.dataset.add)return b.dataset.add;var h=c.getAttribute('href')||'',m=h.match(/[?&]u=([^&#]+)/);if(m)return decodeURIComponent(m[1]);m=h.match(/^\/([^/?#]+)/);return m?decodeURIComponent(m[1]):''};
var S=null,yukle=function(){if(!S)S=fetch('/api/kart2').then(function(r){return r.ok?r.json():{}}).catch(function(){return {}});return S};
var kur=function(c,K){
 var im=c.querySelector('.im'),a=im&&im.querySelector('img:not(.im2)'),s=slug(c),g=G(),L=g&&g[s];if(!a)return;
 var src=a.getAttribute('src')||'',id=function(x){var p=String(x).split('/');return p.length>1?p[p.length-2]:x};
 var y=(L&&L.length>1&&(L.find(function(x){return x&&src.indexOf(id(x))<0})||L[1]))||(K&&K[s]);if(!y||src.indexOf(id(y))>=0)return;
 var b=new Image();b.className='im2';b.alt='';b.setAttribute('aria-hidden','true');b.decoding='async';if(getComputedStyle(im).position==='static')im.style.position='relative';var r=a.getBoundingClientRect(),q=im.getBoundingClientRect(),cs=getComputedStyle(a);b.style.cssText='position:absolute;margin:0;max-width:none;left:'+(r.left-q.left)+'px;top:'+(r.top-q.top)+'px;width:'+r.width+'px;height:'+r.height+'px;object-fit:'+(cs.objectFit||'contain');
 b.onload=function(){if(!b.naturalWidth)return;b.classList.add('hz');a.classList.add('im1x')};b.onerror=function(){b.remove()};
 b.src=I(String(y).replace('image_1080','image_540'));a.after(b)};
document.addEventListener('mouseover',function(e){var c=e.target&&e.target.closest&&e.target.closest('.card');if(!c||c.dataset.k2)return;c.dataset.k2='1';yukle().then(function(K){if(c.matches(':hover'))kur(c,K);else delete c.dataset.k2})},{passive:true})})();</script>"""
# Masaüstü mega menüler: tüm menüler tek düzende (aynı sütun yapısı, yazı boyutu, başlık/alt bağlantı biçimi)
# ve her birinde "Çok satanlar" kutusu. Kutuya satış sayısına göre (ONERI_EK.pop; bitkilerde veri/tohumexpress/bitki-sira.json sırası)
# farklı alt kategorilerden adaylar konur; sayfada stokta olan ve gizli olmayan ilk 4 aday gösterilir.
MEGA_GRUP = {'sebze': ('te-sebze', 'te-ata', 'te-aroma', 'te-cicek', 'te-cim', 'te-meyve', 'te-set'), 'fide': ('te-fide',), 'bitki': ('te-bitki',),
             'toprak': ('te-toprak',), 'gubre': ('te-gubre',), 'yatak': ('te-yatak', 'te-saksi'), 'saksi': ('te-yatak', 'te-saksi'), 'ekipman': ('te-ilaclama', 'te-elaleti', 'te-hasere')}
MEGA_TUM = {'bitki': 'Tüm bitkiler ›', 'ekipman': 'Tüm ekipmanlar ›'}
_MEGA_ADAY = {}
def mega_adaylar(k):
    if k in _MEGA_ADAY: return _MEGA_ADAY[k]
    on = MEGA_GRUP.get(k)
    if not on: return []
    try:
        d = json.load(open(os.path.join(TASLAK, 'tohumexpress-urunbul', 'products.json'), encoding='utf-8'))
        hk = open(os.path.join(TASLAK, 'tohumexpress-kategori.html'), encoding='utf-8').read()
        m = re.search(r'ONERI_EK = (\{.*?\});\n', hk)
        pop = json.loads(m.group(1)).get('pop', {}) if m else {}
    except Exception:
        return []
    try: bs = {s: i for i, s in enumerate(json.load(open(os.path.join(KOK, 'veri', 'tohumexpress', 'bitki-sira.json'), encoding='utf-8')).get('sira', []))}
    except Exception: bs = {}
    L = []
    for it in d.get('items', []):
        cs = [c for c in it.get('c', []) if c.startswith(on)]
        if not cs or not it.get('st'): continue
        alt = max(cs, key=len)
        ana = next(o for o in on if alt.startswith(o))
        L.append(((-(pop.get(it['s'], 0)), bs.get(it['s'], 9999), -(it.get('h') or 0)), it['s'], it.get('n') or it['s'], alt, ana))
    L.sort()
    # Çeşitlilik: önce her ana gruptan en çok satan, sonra her alt kategoriden, sonra kalanlar
    A, B, C, ga, gs = [], [], [], set(), set()
    for r in L:
        if r[4] not in ga: A.append(r)
        elif r[3] not in gs: B.append(r)
        else: C.append(r)
        ga.add(r[4]); gs.add(r[3])
    _MEGA_ADAY[k] = [(r[1], r[2]) for r in (A + B + C)[:12]]
    return _MEGA_ADAY[k]

def _mega_bloklar(ms):
    """Sol bölümü (başlık, [alt bağlantılar]) gruplarına ayırır; üç farklı eski biçimi de okur."""
    A = lambda x: re.findall(r'<a [^>]*?href="([^"]*)"[^>]*>(.*?)</a>', x, re.S)
    G = []
    if 'class="m3g' in ms:
        for li in re.findall(r'<li>(<a[^>]*>.*?</a>)(?:<ul class="m3">(.*?)</ul>)?</li>', ms, re.S):
            h = A(li[0])[0]; G.append([h, A(li[1]) if li[1] else []])
    elif 'class="gb"' in ms:
        for cls, a in re.findall(r'<li( class="gb")?>(<a[^>]*>.*?</a>)</li>', ms, re.S):
            if cls or not G: G.append([A(a)[0], []])
            else: G[-1][1].append(A(a)[0])
    else:
        for a in re.findall(r'<li>(<a[^>]*>.*?</a>)</li>', ms, re.S): G.append([A(a)[0], []])
    return G

def _mega_sutun(G):
    B = []  # (başlık ya da None, altlar, ağırlık)
    for h, s in G:
        if len(s) > 9:
            y = (len(s) + 1) // 2; B.append((h, s[:y])); B.append((None, s[y:]))
        else: B.append((h, s))
    C = 4 if sum(1 for _, x in B if x) >= 4 else min(3, len(B))
    w = [1.6 + len(s) for _, s in B]
    n = len(B)
    best = {}
    def dp(i, c):  # B[i:] c sütuna: (en uzun sütun, kareler toplamı, bölüş)
        if (i, c) in best: return best[(i, c)]
        if c == 1: r = (sum(w[i:]), sum(w[i:]) ** 2, [n])
        else:
            r = None
            for j in range(n - c + 1, i, -1):
                t = sum(w[i:j]); m, q, p = dp(j, c - 1)
                a = (max(t, m), t * t + q, [j] + p)
                if r is None or a[:2] < r[:2]: r = a
        best[(i, c)] = r; return r
    cut = [0] + dp(0, C)[2] if C > 1 else [0, n]
    return C, [B[cut[i]:cut[i + 1]] for i in range(len(cut) - 1)]

MEGA_CSS = ('<style id="megaDuzen">'
  '.ust-nav .mega .mg{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:40px;align-items:start;padding:24px 24px 26px}'
  '.ust-nav .mega .mh{margin-bottom:18px}'
  '.ust-nav .mega .mgr{display:grid;gap:0 32px}'
  '.ust-nav .mega .mgb+.mgb{margin-top:16px}.ust-nav .mega .mgb.dv{margin-top:0;padding-top:30px}'
  '.ust-nav .mega .ms a.mgh{display:block;border:0;padding:0 0 8px;font-size:14.5px;font-weight:700;line-height:1.35;color:var(--g-dd)}'
  '.ust-nav .mega .ms a.mgh:hover{color:var(--g)}'
  '.ust-nav .mega .ms ul.mgs{list-style:none;margin:0;padding:0;columns:auto}'
  '.ust-nav .mega .ms ul.mgs li a{display:block;padding:5px 0 5px 12px;border-left:2px solid var(--line);font-size:14px;line-height:1.35;color:#46534b}'
  '.ust-nav .mega .ms ul.mgs li a:hover{color:var(--g);border-left-color:var(--g)}'
  '.ust-nav .mega .mcs{align-self:start;padding:14px;gap:8px;border-radius:14px}'
  '.ust-nav .mega .mcs .mc{display:grid;grid-template-columns:52px minmax(0,1fr);gap:12px;align-items:center;min-height:56px;padding:2px;border-radius:12px}'
  '.ust-nav .mega .mcs .mc:hover{background:#fff}'
  '.ust-nav .mega .mcs .mc img{width:52px;height:52px;object-fit:contain;background:#fff;border:1px solid var(--line);border-radius:10px;color:transparent}'
  '.ust-nav .mega .mcs .mc.mx{display:none}'
  '.ust-nav .mega .mcs .mn{font-style:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;font-weight:500;line-height:1.35}'
  '.ust-nav .mega .mcs .mc b{display:block;font-size:13px;font-weight:700;margin-top:2px;min-height:17px}'
  '.ust-nav .mega .mtum{min-height:40px;margin-top:4px;font-size:13.5px;font-weight:600}'
  '</style>')
MEGA_JS = ('<script>addEventListener("DOMContentLoaded",function(){var U=typeof URUN!=="undefined"?URUN:null,Gz=window.GIZLI_U||{};'
  'document.querySelectorAll(".ust-nav .mcs[data-mk]").forEach(function(b){var n=0,a=b.querySelectorAll("a.mc"),i,s,u,ok;'
  'for(i=0;i<a.length;i++){s=a[i].getAttribute("data-s");u=U&&U[s];ok=n<4&&(U?(u&&u[4]&&!Gz[s]):i<4);a[i].classList.toggle("mx",!ok);if(ok)n++;}'
  'if(!n)b.style.display="none";});});</script>')

# Fide alt kategorileri (Aralık 2026): Fideler > Sebze Fideleri > Domates, Biber … (adresler /fideler/<slug>, ikinci seviye; ürün hem
# Sebze Fideleri'nde hem alt kategorisinde). Ağaç ve sıra: veri/tohumexpress/fide-alt-ek.json "agac"; temel katalog fidelerinin ikinci alt
# kategorisi aynı dosyanın "alt" alanında (KV ürünlerinde katalog "alt" dizisi). Üst menüde Sebze Fideleri başlığının altında listelenir;
# kategori sayfası süzgecinde (ALTM) temel fideler iki alt kategoriyle görünür.
def _fide_ek():
    try: return json.load(open(os.path.join(VERI, 'fide-alt-ek.json'), encoding='utf-8'))
    except FileNotFoundError: return {}
FIDE_EK = _fide_ek()
def fide_sayfa(h, f):
    from urllib.parse import quote
    import html as _h
    A = FIDE_EK.get('agac')
    nv = re.search(r'<nav class="ust-nav".*?</nav>', h, re.S)
    if A and nv and 'data-fide-agac' not in nv.group(0):
        m = re.search(r'(<div class="mh"><b>Fideler</b><a href="([^"]*?)\?k=fide">[^<]*</a></div>)<ul>(.*?)</ul>', nv.group(0), re.S)
        if m:
            on = m.group(2)
            K = lambda a: f'{on}?k=fide&alt={quote(a)}'
            li = ''.join(f'<li class="gb"><a href="{K(ust)}">{_h.escape(ust)}</a></li>' + ''.join(f'<li><a href="{K(a)}">{_h.escape(a)}</a></li>' for a in alt) for ust, alt in A)
            yeni = nv.group(0).replace(m.group(0), m.group(1) + '<ul data-fide-agac="1">' + li + '</ul>', 1)
            h = h[:nv.start()] + yeni + h[nv.end():]
    if f == 'tohumexpress-kategori.html' and FIDE_EK.get('alt'):
        a = 'ALTM[s] = c.alt; });'
        if a in h and 'FIDE_EK' not in h:
            ek = json.dumps({s: ['Sebze Fideleri', x] for s, x in FIDE_EK['alt'].items()}, ensure_ascii=False, separators=(',', ':'))
            h = h.replace(a, a + ' const FIDE_EK = ' + ek + '; Object.entries(FIDE_EK).forEach(([s, L]) => { if (!ALTM[s]) ALTM[s] = L; });', 1)
    return h

def mega_duzen(h):
    import html as _h
    nv = re.search(r'<nav class="ust-nav".*?</nav>', h, re.S)
    if not nv or 'megaDuzen' in h: return h
    def li_cevir(m):
        li = m.group(0)
        k = re.search(r'class="md"><a href="[^"]*\?k=(\w+)"', li)
        ms = re.search(r'<div class="ms">(<div class="mh">.*?</div>)(.*?)</div>(?=<div class="mcs"|</div></div></li>)', li, re.S)
        if not k or not ms: return li
        k = k.group(1)
        G = _mega_bloklar(ms.group(2))
        if not G: return li
        C, S = _mega_sutun(G)
        def blok(hd, s):
            o = (f'<a class="mgh" href="{hd[0]}">{hd[1]}</a>' if hd else '')
            if s: o += '<ul class="mgs">' + ''.join(f'<li><a href="{a}">{t}</a></li>' for a, t in s) + '</ul>'
            return f'<div class="mgb{"" if hd else " dv"}">{o}</div>'
        sol = f'<div class="mgr" style="grid-template-columns:repeat({C},minmax(0,1fr))">' + ''.join('<div class="mgc">' + ''.join(blok(hd, s) for hd, s in c) + '</div>' for c in S) + '</div>'
        mt = re.search(r'<a class="mtum" href="([^"]*)">([^<]*)</a>', li)
        tum = mt.groups() if mt else (re.search(r'class="md"><a href="([^"]*)"', li).group(1), MEGA_TUM.get(k, 'Tümünü gör ›'))
        ad = mega_adaylar(k)
        if ad:
            kutu = (f'<div class="mcs" data-mk="{k}"><span class="mt">Çok satanlar</span>'
                    + ''.join(f'<a class="mc{" mx" if i >= 4 else ""}" data-s="{s}" href="tohumexpress-urun.html?u={s}"><img data-u="{s}" alt="" loading="lazy" width="52" height="52"><span><i class="mn">{_h.escape(n)}</i><b data-f="{s}"></b></span></a>' for i, (s, n) in enumerate(ad))
                    + f'<a class="mtum" href="{tum[0]}">{tum[1]}</a></div>')
        else:
            kutu = re.search(r'<div class="mcs">.*?</div>(?=</div></div></li>)', li, re.S)
            kutu = kutu.group(0) if kutu else ''
        return re.sub(r'<div class="wrap mg">.*?</div></div></li>$', lambda _: f'<div class="wrap mg"><div class="ms">{ms.group(1)}{sol}</div>{kutu}</div></div></li>', li, flags=re.S)
    yeni = re.sub(r'<li class="md">.*?</div></div></div></li>', li_cevir, nv.group(0), flags=re.S)
    h = h[:nv.start()] + yeni + h[nv.end():]
    h = h.replace('</head>', MEGA_CSS + '</head>', 1)
    i = h.rfind('</body>')
    if i > 0: h = h[:i] + MEGA_JS + h[i:]
    return h

def kart_hover(h):
    if 'class="card' not in h or '/* KART2 */' in h: return h
    return h.replace('</body>', KART2_JS + '</body>', 1)

def dosyalar():
    out = {}
    for f in sorted(os.listdir(TASLAK)):
        if f.startswith('tohumexpress-') and f.endswith('.html'):
            h = open(os.path.join(TASLAK, f), encoding='utf-8').read()
            if f == 'tohumexpress-urun.html': h = urun_sayfasi_ayir(h)
            if f == 'tohumexpress-urun.html': h = re.sub(r'<div class="thumbs">.*?</div>', '<div class="thumbs"></div>', h, count=1, flags=re.S)  # şablondaki örnek küçük görseller indirilmesin (betik doldurur)
            h = soru_balonu(h)
            h = teklif_sayfa(oturum_izle(hesap_cuzdan(capraz_odeme(indirim_odeme(kart_odeme(stok_sinir(saat_kaldir(satici_unvan(tukeniyor(kategoriler_dugme(alt_bilgi_duzelt(marka_yorum(yc_ekle(ikas_cevir(temiz(h))))))), f))), f), f), f), f)), f)
            if not re.search(r'panel|eposta', f): h = kart_hover(hizli_sayfa(kalici_sepet(tek_secenek(mega_duzen(fide_sayfa(bitki_sayfa(ekipman_sayfa(h, f), f), f))))))
            else: h = h.replace("yatak: 'Bahçe yatakları', saksi: 'Saksılar' }", "yatak: 'Bahçe yatakları', saksi: 'Saksılar', ekipman: 'Bahçe ekipmanları', hasere: 'Halk sağlığı ürünleri', bitki: 'Canlı bitkiler' }")
            h = kat_yol_sayfa(h, f)
            if f in ('tohumexpress-sepet.html', 'tohumexpress-odeme.html', 'tohumexpress-hesabim.html'): h = h.replace('</head>', '<style>main.wrap{min-height:72vh}</style></head>', 1)  # içerik betikle dolar; alt bilgi kaymasın
            out['/' + f] = [TUR['.html'], 0, h]
    foto = os.path.join(TASLAK, 'tohumexpress-foto')
    for f in sorted(os.listdir(foto)):
        ext = os.path.splitext(f)[1]
        if ext in ('.webp', '.png', '.jpg'):
            veri = open(os.path.join(foto, f), 'rb').read()
            if ext == '.webp': veri, kucuk = foto_kucult(veri)
            out['/tohumexpress-foto/' + f] = [TUR[ext], 1, base64.b64encode(veri).decode()]
            if ext == '.webp' and kucuk: out['/tohumexpress-foto/' + f[:-5] + '-480.webp'] = [TUR[ext], 1, base64.b64encode(kucuk).decode()]
    # Ürün Bul (arama penceresi): derlenmiş widget public/pm-search.js aynen; Tohum Express verisi ve köprü taslak/tohumexpress-urunbul/
    ub = os.path.join(TASLAK, 'tohumexpress-urunbul')
    if os.path.isdir(ub):
        out['/urunbul/pm-search.js'] = [TUR['.js'], 0, urunbul_widget(open(os.path.join(KOK, 'public', 'pm-search.js'), encoding='utf-8').read())]
        for f in sorted(os.listdir(ub)):
            ext = os.path.splitext(f)[1]
            if ext in ('.json', '.js'): out['/urunbul/' + f] = [TUR[ext], 0, ikas_cevir(open(os.path.join(ub, f), encoding='utf-8').read())]
        # Bilge Bey maskot görselleri (Ürün Bul'da Bilge Bey açıldığında; kaynak public/akbilge, değiştirilmeden)
        ak = os.path.join(KOK, 'public', 'akbilge')
        if os.path.isdir(ak):
            for f in sorted(os.listdir(ak)):
                if f.endswith('.webp'): out['/urunbul/akbilge/' + f] = [TUR['.webp'], 1, base64.b64encode(open(os.path.join(ak, f), 'rb').read()).decode()]
    menu_logo(out)
    ortak_veri(out)
    return out

# Sayfa hızı: her sayfada aynen tekrar eden büyük veri sabitleri (ürün listesi, seçenekler, görseller…) tek bir ortak dosyaya alınır.
# Dosya adı içeriğin özetidir (/tv-<özet>.js) ve tarayıcıda uzun süre saklanır; sayfada yerine window.__TV["…"] kalır.
def ortak_veri(out):
    dec = json.JSONDecoder(); V = {}
    desen = re.compile(r'((?:const|let|var)\s+[A-Za-z_][A-Za-z0-9_]*\s*=\s*|Object\.assign\(URUN,\s*)(?=[\[{])')
    for yol, (tur, ikili, h) in list(out.items()):
        if ikili or not yol.endswith('.html') or re.search(r'panel|eposta', yol): continue
        parca, son, degisti = [], 0, False
        for m in desen.finditer(h):
            i = m.end()
            if i < son: continue
            try: deger, j = dec.raw_decode(h, i)
            except ValueError: continue
            if j - i < 3000: continue
            metin = h[i:j]; k = hashlib.sha1(metin.encode()).hexdigest()[:10]; V[k] = metin
            parca.append(h[son:i] + 'window.__TV["' + k + '"]'); son = j; degisti = True
        if not degisti: continue
        h = ''.join(parca) + h[son:]
        out[yol] = [tur, ikili, h]
    if not V: return
    js = 'window.__TV={' + ','.join(json.dumps(k) + ':' + v for k, v in sorted(V.items())) + '};'
    ad = '/tv-' + hashlib.sha1(js.encode()).hexdigest()[:12] + '.js'
    out[ad] = [TUR['.js'], 0, js]
    for yol, (tur, ikili, h) in list(out.items()):
        if yol.endswith('.html') and 'window.__TV["' in h:
            i = h.find('window.__TV["'); j = h.rfind('<script', 0, i)
            h = h[:j] + '<script src="' + ad + '"></script>' + h[j:] if j > h.find('<body') > 0 else h.replace('<head>', '<head>\n<script src="' + ad + '"></script>', 1)
            out[yol] = [tur, ikili, h.replace('<head>', '<head>\n<link rel="preload" href="' + ad + '" as="script">', 1)]
    print('ortak veri:', ad, len(js) // 1024, 'KB,', len(V), 'parça')

def urunler():
    s = open(os.path.join(TASLAK, 'tohumexpress-ana-sayfa.html'), encoding='utf-8').read()
    U = set(re.findall(r"""['"]([a-z0-9-]+)['"]: \[['"]""", s))
    for f in ('toprak-gubre-site.json', 'fide-site.json'):
        U |= set(json.load(open(os.path.join(VERI, f), encoding='utf-8')))
    return sorted(u for u in U if len(u) > 3)

K = '/kategori'
B = '/bilgi'
# ikas'taki eski adresler → yeni adresler (301). Ürün adresleri aynı kaldığı için burada yalnız değişenler var.
YONLENDIR = {
    '/marka/hasturk': '/marka/hasturk-gubre',  # tek ürünlü HasTürk markası Hastürk Gübre'ye taşındı (Aralık 2026)
    # ürünler (ikas'taki adresi farklı olanlar)
    '/premium-fide-topragi': '/hg-premium-fide-topragi',
    '/premium-sebze-yetistirme-topragi': '/hg-bol-verimli-sebze-topragi',
    '/dsv-lippa-lisuna-6-mix-cim-tohumu-1-kg': '/dsv-lippa-lisuna-6-mix-cim-tohumu',
    '/dsv-lippa-special4s-cim-tohumu-1-kg': '/dsv-lippa-special-4s-cim-tohumu',
    '/dsv-lippa-tamu-5-mix-cim-tohumu-1-kg': '/dsv-lippa-tamu-5-mix-cim-tohumu',
    '/altinvadi-5li-sebze-tohumu-seti': '/aylik-tohum-setleri',
    '/tigem-ata-tohumu-dere-otu': '/ata-tohumlari',
    # Growland paketli 6 F1 ürün: Arzuman markasıyla eklenip aynı gün düzeltildi (scripts/tohumexpress-growland-marka.py)
    '/arzuman-kavun-tohumu-ananas-f1-10-adet': '/growland-kavun-tohumu-ananas-f1-10-adet',
    '/arzuman-karpuz-tohumu-f1-10-adet': '/growland-karpuz-tohumu-f1-10-adet',
    '/arzuman-sari-karpuz-tohumu-f1-10-adet': '/growland-sari-karpuz-tohumu-f1-10-adet',
    '/arzuman-kavun-tohumu-kirkagac-f1-10-adet': '/growland-kavun-tohumu-kirkagac-f1-10-adet',
    '/arzuman-hiyar-tohumu-kornison-f1-10-adet': '/growland-hiyar-tohumu-kornison-f1-10-adet',
    '/arzuman-biber-tohumu-tatli-demre-f1-10-adet': '/growland-biber-tohumu-tatli-demre-f1-10-adet',
    # kategoriler ve markalar
    # kategori hedefleri temiz adreslerle (src/tohumexpress/kat-yol.js); /kategori?… biçimine yönlendirme zinciri olmasın
    '/tohumlar': '/sebze-tohumlari', '/sebze-tohumu-1': '/sebze-tohumlari', '/ata-tohumu': '/ata-tohumlari', '/tigem': '/ata-tohumlari',
    '/cicek-tohumu-1': '/cicek-tohumlari', '/cim-tohumu-1': '/cim-ve-yonca-tohumlari', '/organik-toprak-dogal-gubreler': '/topraklar',
    '/kati-solucan-gubresi': '/hasturk-kati-solucan-gubresi',
    '/altinvadi': K + '?m=Altınvadi', '/arzuman': K + '?m=Arzuman', '/dsv-lippa': K + '?m=Dsv-Lippa', '/hg-': K + '?m=HG', '/hasturk-gubre': K + '?m=Hastürk Gübre',
    # sayfalar
    '/pages/iletisim': '/iletisim', '/pages/hakkimizda': '/hakkimizda', '/pages/teslimat-ve-iade-kosullari': '/teslimat-ve-iade', '/bilgi': '/hakkimizda',
    '/pages/gizlilik-politikasi': '/gizlilik-politikasi', '/pages/mesafeli-satis-sozlesmesi': '/mesafeli-satis-sozlesmesi', '/pages/on-bilgilendirme-formu': '/on-bilgilendirme-formu', '/pages/sss': '/#sss',
    '/pages/order-tracking': '/hesabim#siparisler', '/pages/brands': K + '?m=Altınvadi',
    # ikas'ın eski alt site haritaları → yeni site haritası
    '/pages.xml': '/sitemap.xml', '/products.xml': '/sitemap.xml', '/collections.xml': '/sitemap.xml',
    '/account': '/giris', '/account/login': '/giris', '/cart': '/sepet', '/search': K,
}
# Arama motorlarına hiçbir zaman açılmayacak sayfalar
GIZLI = ['/tohumexpress-panel.html', '/tohumexpress-hesabim.html', '/tohumexpress-giris.html', '/tohumexpress-sepet.html', '/tohumexpress-bulunamadi.html', '/tohumexpress-odeme.html',
         '/tohumexpress-yorum-yap.html', '/tohumexpress-eposta-sablonlari.html', '/tohumexpress-eposta-yorum.html']

def temel():
    """Sayfalara gömülü ürün temeli: ürünler, seçenekler, paketler, ikas kimlikleri (Worker'daki API için)."""
    s = open(os.path.join(TASLAK, 'tohumexpress-ana-sayfa.html'), encoding='utf-8').read()
    dec = json.JSONDecoder()
    def al(isaret):
        i = s.index(isaret) + len(isaret)
        while s[i] in ' =(': i += 1
        return dec.raw_decode(s, i)[0]
    urun = al('URUN=')
    urun.update(al('Object.assign(URUN,'))
    if '/* YATAK_SAKSI */ Object.assign(URUN,' in s: urun.update(al('/* YATAK_SAKSI */ Object.assign(URUN,'))
    paket = al('const PAKET =')
    pt = os.path.join(VERI, 'paket-tanim.json')  # set ürünlerinin içeriği (veri/tohumexpress/paket-tanim.json)
    if os.path.exists(pt):
        for k, v in json.load(open(pt, encoding='utf-8')).items():
            if not k.startswith('_') and k in urun: paket[k] = v
    # KDV varsayılanı: solucan gübresi %0 (kullanıcı bilgisi); diğerleri %20 (Worker'da)
    tg = json.load(open(os.path.join(VERI, 'toprak-gubre-site.json'), encoding='utf-8'))
    kdv = {k: 0 for k, v in tg.items() if len(v) > 7 and v[7] == 'gubre' and v[6] == 'Solucan Gübresi'}
    # Ekim takvimi (ekim hatırlatma e-postası için): ürün → tür, tür → ekim/dikim ayları
    hs = open(os.path.join(TASLAK, 'tohumexpress-hesabim.html'), encoding='utf-8').read()
    def al2(isaret):
        i = hs.index(isaret) + len(isaret)
        while hs[i] in ' =(': i += 1
        return dec.raw_decode(hs, i)[0]
    try: ekim = {'turu': al2('TURU'), 'tur2': al2('const TUR2')}
    except ValueError: ekim = {'turu': {}, 'tur2': {}}
    return {'urun': urun, 'vary': al('const VARY ='), 'paket': paket, 'kdv': kdv, 'ekim': ekim,
            'kimlik': json.load(open(os.path.join(VERI, 'urun-kimlik.json'), encoding='utf-8'))}

SRC = os.path.join(KOK, 'src', 'tohumexpress')

# Ana kategori sayfalarının sunucuda yazılan başlığı ve açıklaması (arama motorları için; önceden hepsi aynıydı)
KAT_BASLIK = {
    'fide': 'Fide Çeşitleri: Sebze, Çiçek, Çilek ve Aromatik Fideler', 'sebze': 'Sebze Tohumları: Domates, Biber, Salatalık ve Fazlası',
    'ata': 'Ata Tohumları: Yerli ve Yerel Sebze Tohumları', 'aroma': 'Aromatik ve Yeşillik Tohumları: Nane, Fesleğen, Roka',
    'cicek': 'Çiçek Tohumları: Balkon ve Bahçe Çiçekleri', 'cim': 'Çim ve Yonca Tohumu: Gölge, Güneş ve Spor Karışımları',
    'meyve': 'Meyve Tohumu ve Çilek Tohumu', 'set': 'Aylık Sebze Tohumu Setleri', 'toprak': 'Toprak Çeşitleri: Fide, Sebze, Çiçek ve Özel Bitki Toprakları',
    'gubre': 'Gübreler: Solucan Gübresi, Hümik Asit, Leonardit, Bitki Besini', 'yatak': 'Bahçe Yatakları ve Kuleleri: Yükseltilmiş Sebze Yatağı',
    'saksi': 'Saksılar: İç ve Dış Mekân Dekoratif Saksı, Viyol', 'ekipman': 'Bahçe Ekipmanları: İlaçlama Pompası ve Bahçe El Aletleri',
    'hasere': 'Halk Sağlığı Ürünleri: Böcek, Sinek ve Fare İlaçları',
    'bitki': 'Canlı Bitkiler: Salon, Balkon ve Bahçe Bitkileri',
}
def kat_seo():
    h = open(os.path.join(TASLAK, 'tohumexpress-kategori.html'), encoding='utf-8').read()
    ack = {m.group(1): m.group(3) for m in re.finditer(r"(\w+): \['([^']*)', '([^']*)', 'kat-", h)}
    ack['ekipman'] = 'İlaçlama pompaları (manuel, akülü, el tipi), bahçe el aletleri, budama makas ve testereleri, çim ve çiçek ayırıcıları, sulama malzemeleri.'
    ack['gubre'] = 'Solucan gübresi, sıvı solucan gübresi, hümik asit, leonardit, biochar ve sıvı bitki besinleri: sebze, meyve, çim ve saksı bitkileri için.'
    ack['hasere'] = 'Böcek, sinek, hamamböceği, karınca, tahtakurusu, kene ve akar ile fare mücadelesinde kullanılan halk sağlığı ürünleri.'
    ack['bitki'] = BITKI_ACK
    return {k: [t, (ack.get(k) or '')[:158]] for k, t in KAT_BASLIK.items()}

# Sonradan eklenen ürünlerin (bahçe ekipmanı, halk sağlığı) eski mağazadaki müşteri yorumları: veri/tohumexpress/yorumlar-ek.json
def yorum_ekle(P):
    f = os.path.join(VERI, 'yorumlar-ek.json')
    if os.path.exists(f) and 'YALL' in P:
        for s, L in json.load(open(f, encoding='utf-8')).items():
            var = P['YALL'].setdefault(s, []); metin = {(r.get('m') or '').strip() for r in var if r.get('m')}
            var.extend(r for r in L if not (r.get('m') and r['m'].strip() in metin))
            var.sort(key=lambda r: str(r.get('t') or ''), reverse=True)
    return P

# Kategori kartlarındaki "★ 5 · 4 değerlendirme" satırı YC sabitinden gelir (slug → [adet, ortalama]).
# Sonradan eklenen ürünlerin yorumları (yorumlar-ek.json ya da başka sitenin yorum dosyası) buraya da işlenir.
def yc_ekle(h, Y=None):
    ty = {}
    if Y is None:
        f = os.path.join(VERI, 'yorumlar-ek.json')
        Y = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else {}
        ty = serinova_yorum()
    i = h.find('const YC = ')
    if i < 0 or not (Y or ty): return h
    i += len('const YC = ')
    YC, j = json.JSONDecoder().raw_decode(h, i)
    for s, L in Y.items():
        P = [r['y'] for r in L if r.get('y')]
        if P and s not in YC: YC[s] = [len(P), round(sum(P) / len(P), 1)]
    for s, L in ty.items():  # pazaryeri yorumları mevcut sayıya eklenir (ayrı kaynak, aynı ürün)
        P = [r['y'] for r in L if r.get('y')]
        if not P: continue
        n0, o0 = YC.get(s, [0, 0]); n = n0 + len(P)
        YC[s] = [n, round((n0 * o0 + sum(P)) / n, 1)]
    return h[:i] + json.dumps(YC, ensure_ascii=False) + h[j:]

# Serinova ürünlerinin pazaryeri yorumları (scripts/tohumexpress-serinova-yorum.py üretir). Pakete gömülmez:
# yayında KV "yorum-ty:<slug>" anahtarlarına yazılır, Worker /api/yorumlar ile sayfa sayfa sunar. a:1 → Google'a bildirilmez.
_TY = None
def serinova_yorum():
    global _TY
    if _TY is None:
        f = os.path.join(VERI, 'yorumlar-serinova.json')
        _TY = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else {}
    return _TY

# Marka sayfası (/kategori?m=<marka>): ürünlerin altında o markanın tüm ürünlerine yapılmış değerlendirmeler (Worker: /marka-yorumlari)
MARKA_YORUM = """<style>
#mYor{margin:56px auto 10px}#mYor>.muted{color:var(--muted)}#mYor h2{font-size:clamp(22px,2.6vw,30px);margin:0 0 6px;color:var(--g-dd)}#mYor .oz{display:flex;flex-wrap:wrap;gap:22px 40px;align-items:center;background:var(--g-s,#f2f6f3);border-radius:18px;padding:18px 22px;margin:14px 0 18px}
#mYor .op b{font-size:40px;line-height:1;color:var(--g-dd);display:block}#mYor .op span{color:#f5a623;letter-spacing:2px}#mYor .op small{display:block;color:var(--muted);font-size:13px;margin-top:4px}
#mYor .cb{flex:0 1 460px;min-width:220px;display:grid;gap:5px}#mYor .cb div{display:grid;grid-template-columns:34px 1fr 34px;gap:8px;align-items:center;font-size:13px;color:var(--muted)}#mYor .cb i{display:block;height:7px;border-radius:9px;background:#e4e8e5;overflow:hidden}#mYor .cb i em{display:block;height:100%;background:#f5a623}
#mYor .ls{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}#mYor .yr{border:1px solid var(--line,#e3e7e4);border-radius:16px;padding:16px 18px;background:#fff}#mYor .yr .st{color:#f5a623;letter-spacing:1px;font-size:14px}#mYor .yr p{margin:8px 0 10px;color:#2a3442;line-height:1.55;font-size:14.5px}#mYor .yr small{color:var(--muted);font-size:12.5px}#mYor .yr a{color:var(--g-d,#1d5b3a);font-weight:600;text-decoration:none}
#mYor .dh{margin-top:16px;border:1px solid var(--line,#e3e7e4);background:#fff;border-radius:12px;padding:11px 18px;font-weight:700;cursor:pointer;color:var(--g-dd)}
</style>
<script>
(function(){var Q=(new URLSearchParams(location.search).get('m')||'').trim();if(!Q)return;
fetch('/marka-yorumlari?m='+encodeURIComponent(Q)).then(function(r){return r.json()}).then(function(d){if(!d||!d.n)return;
var e=function(x){return String(x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
var yz=function(n){return'★★★★★'.slice(0,n)+'☆☆☆☆☆'.slice(0,5-n)};
var cb=d.yildiz.map(function(c,i){return'<div><span>'+(5-i)+' ★</span><i><em style="width:'+Math.round(c/d.n*100)+'%"></em></i><span>'+c+'</span></div>'}).join('');
var kart=function(r){var t=r.t?new Date(r.t).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'}):'';return'<div class="yr"><div class="st">'+yz(r.y)+'</div><p>'+e(r.m)+'</p><small>'+e(r.k||'Müşteri')+(t?' · '+t:'')+'<br><a href="/'+e(r.s)+'">'+e(r.u)+'</a></small></div>'};
var s=document.createElement('section');s.id='mYor';s.className='wrap';
s.innerHTML='<h2 class="serif">'+e(Q)+' yorumları</h2><div class="muted">'+e(Q)+' ürünlerini alan müşterilerimizin değerlendirmeleri.</div><div class="oz"><div class="op"><b>'+d.ort.toLocaleString('tr-TR',{minimumFractionDigits:1})+'</b><span>'+yz(Math.round(d.ort))+'</span><small>'+d.n+' değerlendirme</small></div><div class="cb">'+cb+'</div></div><div class="ls"></div>';
var ls=s.querySelector('.ls'),N=12,goster=function(){ls.innerHTML=d.yorumlar.slice(0,N).map(kart).join('');var b=s.querySelector('.dh');if(N<d.yorumlar.length){if(!b){b=document.createElement('button');b.className='dh';b.type='button';b.onclick=function(){N+=12;goster()};s.appendChild(b)}b.textContent='Daha fazla yorum göster ('+(d.yorumlar.length-N)+')'}else if(b)b.remove()};goster();
var f=document.querySelector('footer');f?f.parentNode.insertBefore(s,f):document.body.appendChild(s)}).catch(function(){})})();
</script>"""
# Alt bilgi: telefonda ".wrap{padding:0 16px}" kuralı sütunların üst/alt boşluğunu sıfırlıyordu; ayırıcı çizgi son satıra yapışıyordu
# Yeni açılan sayfa her zaman en üstten başlar (kullanıcı kaydırmadıkça; "geri" ile dönüş ve #bağlantılar hariç)
UST_JS = ("<script>(function(){try{var n=performance.getEntriesByType('navigation')[0];if(!n||n.type!=='navigate'||location.hash)return;"
          "var d=false;['wheel','touchstart','keydown','mousedown'].forEach(function(e){addEventListener(e,function(){d=true},{once:true,passive:true})});"
          "var u=function(){if(!d&&scrollY>0)scrollTo(0,0)};addEventListener('DOMContentLoaded',u);addEventListener('load',function(){u();setTimeout(u,350)})}catch(e){}})();</script>")
def alt_bilgi_duzelt(h):
    return h.replace('</head>', '<style>header.top .mega{overflow-x:hidden}footer .fgrid{padding-top:48px;padding-bottom:44px}.mmenu .pan{overflow-x:hidden;overscroll-behavior:contain}@media (max-width:860px){footer .fgrid{padding:36px 16px 36px}footer .fbot .wrap{padding-top:22px;padding-bottom:22px}}</style>' + UST_JS + '</head>', 1) if 'class="wrap fgrid"' in h else h

# Telefondaki alt çubukta "Kategoriler" yalnız tohumları (?k=sebze) açıyordu: artık tüm kategorilerin olduğu menüyü (☰) açar
# Ana sayfadaki "soru balonu" boş bağlantıydı (#): İletişim sayfasına gider
def soru_balonu(h):
    return h.replace('<a class="ask" href="#">', '<a class="ask" href="/iletisim">')

def kategoriler_dugme(h):
    return re.sub(r'<a href="((?:tohumexpress-)?/?kategori(?:\.html)?\?k=(?:sebze|pompa))">(<svg[^>]*><rect x="4" y="4")',
                  lambda m: '<a href="' + m.group(1) + '" onclick="var b=document.querySelector(\'.burger\');if(b&&document.getElementById(\'mMenu\')){event.preventDefault();b.click()}">' + m.group(2), h)

# Telefon menüsündeki logo: kaynak görselde logonun çevresi geniş saydam boşluk; kırpılmış kopya büyük ve net görünür
def menu_logo(out):
    from PIL import Image
    import io
    im = Image.open(os.path.join(VERI, 'gorsel', 'theme-images', 'eebd094d-0ef6-4a42-9105-720bb3f2f004.webp')).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda x: 255 if x > 20 else 0).getbbox())
    b = io.BytesIO(); im.save(b, 'WEBP', quality=90); out['/tohumexpress-foto/te-logo-menu.webp'] = [TUR['.webp'], 1, base64.b64encode(b.getvalue()).decode()]
    for k, v in out.items():
        if k.endswith('.html') and isinstance(v[2], str) and '<div class="bas"><img' in v[2]:
            v[2] = re.sub(r'<div class="bas"><img src="[^"]*"', '<div class="bas"><img src="/tohumexpress-foto/te-logo-menu.webp" width="236" height="63"', v[2]).replace('</head>', '<style>.mmenu .bas{padding:14px 12px 14px 18px}.mmenu .bas img{height:auto;width:236px;max-width:calc(100% - 52px)}.mmenu.on{z-index:2147483646}.mmenu .kl>a,.mmenu .ac>summary{box-sizing:border-box;width:100%;padding-right:16px}.mmenu .kl>a::after,.mmenu .ac>summary::after{position:static;flex:none;width:22px;text-align:center;font-weight:600;margin-left:auto;font-size:22px;color:var(--muted)}</style></head>', 1)

# Google Merchant: satıcı firmanın ünvanı İletişim sayfasında ve kurum verisinde (legalName) görünür.
# Alt bilgideki ünvan geçicidir (Merchant incelemesi sürerken); ALT_UNVAN = False yapılınca kalkar.
ALT_UNVAN = True
UNVAN = 'Hastürk Gübre San. ve Tic. Ltd. Şti.'
def satici_unvan(h, f):
    if ALT_UNVAN: h = h.replace('© 2026 Tohum Express. Tüm hakları saklıdır.', '© 2026 Tohum Express · ' + UNVAN + ' Tüm hakları saklıdır.')
    h = h.replace('"@type": "OnlineStore", "name": "Tohum Express",', '"@type": "OnlineStore", "name": "Tohum Express", "legalName": "' + UNVAN + '",')
    if f == 'tohumexpress-iletisim.html':
        h = h.replace('<!--/SAYFA--></div><div class="kartlar">', '<!--/SAYFA--></div><p style="margin:0 0 18px;color:var(--muted);font-size:14.5px">Tohum Express, <b style="color:var(--ink)">' + UNVAN + '</b> tarafından işletilir. Adres: Kızılcaali Mah. Karakoçan Çıkmazı Sk. No:7/1, 34540 Çatalca / İstanbul</p><div class="kartlar">', 1)
    return h

# "Tükeniyor": stoğu 5'in altına düşen ürünlerde kartta etiket, ürün sayfasında "Tükeniyor · son N adet" (veri: CANLI[slug].az / .vaz)
TUKENIYOR = ("<style>.card .im .badge.az{top:auto;bottom:12px;left:12px;background:#c2410c}"
             "#azUst{display:inline-flex;align-items:center;gap:8px;margin:2px 0 12px;padding:9px 14px;border-radius:12px;background:#fff1e8;border:1.5px solid #f4a26b;color:#b23c06;font-weight:800;font-size:15.5px;line-height:1.2}"
             "#azUst i{width:9px;height:9px;border-radius:50%;background:#e4570e;box-shadow:0 0 0 4px rgba(228,87,14,.18);animation:azN 1.4s ease-in-out infinite}#azUst small{font-weight:600;color:#9a3a0b;font-size:13.5px}"
             "@keyframes azN{50%{box-shadow:0 0 0 7px rgba(228,87,14,0)}}</style>"
             "<script>window.AZN=function(s,d){var c=(window.CANLI||{})[s];if(!c)return 0;return (d&&c.vaz?c.vaz[d]:(d?0:c.az))||0};"
             "window.AZB=function(s){var c=(window.CANLI||{})[s];return c&&(c.az||(c.vaz&&Object.keys(c.vaz).length))?'<span class=\"badge az\">Tükeniyor</span>':''};"
             "window.AZG=function(s,d){var n=AZN(s,d),e=document.getElementById('azUst'),p=document.querySelector('.buy .price');if(!p)return;"
             "if(!n){if(e)e.remove();return}if(!e){e=document.createElement('div');e.id='azUst';p.parentNode.insertBefore(e,p)}"
             "e.innerHTML='<i></i>Tükeniyor <small>· stokta son '+n+' adet kaldı</small>'};"
             "addEventListener('DOMContentLoaded',function(){if(typeof UU==='undefined'||(typeof VARY!=='undefined'&&VARY[UU]))return;AZG(UU)});</script>")
# Sepette stok sınırı: bir ürün/seçenek sepete stoktaki adetten fazla eklenemez (sunucu da siparişte ayrıca denetler)
STOK_SINIR = ("""<script>/* STOK_SINIR */
window.STOKMAX=function(k){var p=String(k).split('|'),c=(window.CANLI||{})[p[0]];if(!c)return 1e9;if(p.length>1){return c.vs&&c.vs[p[1]]!=null?c.vs[p[1]]:1e9}return c.stok!=null?Math.max(0,+c.stok):1e9};
window.STOKBILDIR=function(m,istenen,sepette){var t=document.getElementById('teStokUy');if(!t){t=document.createElement('div');t.id='teStokUy';t.setAttribute('role','alert');
 t.style.cssText='position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:2147483647;background:#b42318;color:#fff;border-radius:12px;padding:12px 18px;font-weight:700;font-size:14.5px;line-height:1.45;box-shadow:0 10px 30px rgba(0,0,0,.25);max-width:92vw;text-align:center';document.body.appendChild(t)}
 t.textContent=m<=0?'Bu ürün şu an stokta yok.':sepette===2?'Stokta yalnız '+m+' adet kalmış; sepetinizdeki adet '+m+' olarak güncellendi.':sepette?'Bu üründen stokta '+m+' adet var; sepetinizde zaten '+m+' adet bulunuyor.':'Stokta yalnız '+m+' adet kalmış. Sepetinize '+m+' adet eklendi.';
 t.style.display='block';clearTimeout(t._z);t._z=setTimeout(function(){t.style.display='none'},4500)};
window.STOKUYARI=function(k){var m=STOKMAX(k);STOKBILDIR(m,0,true)};
window.STOKKIRP=function(L){return (L||[]).map(function(x){var m=STOKMAX(x[0]);return m<1e9&&x[1]>m?[x[0],m].concat(x.slice(2)):x}).filter(function(x){return x[1]>0})};
window.STOKUYGUN=function(k,ekle,mevcut){var m=STOKMAX(k);if(mevcut+ekle<=m)return ekle;STOKBILDIR(m,mevcut+ekle,mevcut>=m);return Math.max(0,m-mevcut)};
// Sepet hangi yoldan kaydedilirse kaydedilsin stok sınırı uygulanır (ürün sayfası, sepet, çekmece, hızlı seçim, hemen al)
(function(){var eski={};var yenile=function(){['ciz','cekmece','sayac','sayacGuncelle','kargo','tutar'].forEach(function(f){try{if(typeof window[f]==='function')window[f]()}catch(e){}});try{if(typeof ciz==='function')ciz()}catch(e){}try{if(typeof sayacGuncelle==='function')sayacGuncelle()}catch(e){}try{if(typeof tutar==='function')tutar()}catch(e){}};
 var acilis=null;[window.localStorage,window.sessionStorage].forEach(function(st){try{var orj=st.setItem.bind(st);
  // Açılışta: önceden stoktan fazla adetle kalmış sepet düzeltilir ve müşteriye söylenir
  try{var L0=JSON.parse(st.getItem('teSepet')||'[]');if(Array.isArray(L0)){var d0=null,Y0=L0.map(function(x){var m=STOKMAX(x[0]);if(m<1e9&&x[1]>m){d0={m:m};return [x[0],m].concat(x.slice(2))}return x}).filter(function(x){return x[1]>0});if(d0){orj('teSepet',JSON.stringify(Y0));acilis=d0}}}catch(e){}
  st.setItem=function(k,v){if(k==='teSepet'){try{var L=JSON.parse(v),E={};try{(JSON.parse(st.getItem('teSepet')||'[]')||[]).forEach(function(x){E[x[0]]=x[1]})}catch(e){}if(Array.isArray(L)){var degisti=null;L=L.map(function(x){var m=STOKMAX(x[0]);if(m<1e9&&x[1]>m){degisti={m:m,s:x[0],zaten:(E[x[0]]||0)>=m};return [x[0],m].concat(x.slice(2))}return x}).filter(function(x){return x[1]>0});
   if(degisti){v=JSON.stringify(L);try{if(typeof SEPET!=='undefined'&&Array.isArray(SEPET)){SEPET.forEach(function(x){var m=STOKMAX(x[0]);if(m<1e9&&x[1]>m)x[1]=m});for(var i=SEPET.length-1;i>=0;i--)if(SEPET[i][1]<=0)SEPET.splice(i,1)}}catch(e){}
    STOKBILDIR(degisti.m,0,degisti.zaten);setTimeout(yenile,0)}}}catch(e){}}return orj(k,v)}}catch(e){}});
 if(acilis)document.addEventListener('DOMContentLoaded',function(){STOKBILDIR(acilis.m,0,2)});})();
// Ürün sayfası adet kutusu ve +/− : stoktan fazlası seçilemez
document.addEventListener('DOMContentLoaded',function(){var q=document.querySelector('.buy input[aria-label="Adet"]');if(!q||typeof UU==='undefined')return;
 var anahtar=function(){var d=document.getElementById('vSec');d=d&&d.textContent.trim();return UU+(d&&typeof VARY!=='undefined'&&VARY[UU]?'|'+d:'')};
 var sinirla=function(){var m=STOKMAX(anahtar());if(m>=1e9)return;q.max=m;var v=parseInt(q.value,10)||1;if(v>m&&m>0){q.value=m;STOKBILDIR(m,v,false);document.getElementById('teStokUy').textContent='Stokta yalnız '+m+' adet kalmış; en çok '+m+' adet ekleyebilirsiniz.'}};
 q.addEventListener('input',function(){setTimeout(sinirla,0)});q.addEventListener('change',function(){setTimeout(sinirla,0)});
 document.addEventListener('click',function(e){if(e.target.closest('.qty button, .buy button'))sinirla()});sinirla()}); /* kabarcık evresinde: sayfanın +/− işleyicisinden hemen sonra */
</script>""")
def stok_sinir(h):
    h2 = h.replace("  if (typeof SEPET !== 'undefined' && typeof kaydet === 'function') {\n    const i = SEPET.findIndex((x) => x[0] === s); if (i < 0) SEPET.push([s, n]); else SEPET[i][1] += n; kaydet();",
                   "  if (window.STOKUYGUN) { let mv = 0; try { mv = ((typeof SEPET !== 'undefined' ? SEPET : sepetOku()).find((x) => x[0] === s) || [0, 0])[1]; } catch (e) {} n = STOKUYGUN(s, n, mv); if (n < 1) return; }\n  if (typeof SEPET !== 'undefined' && typeof kaydet === 'function') {\n    const i = SEPET.findIndex((x) => x[0] === s); if (i < 0) SEPET.push([s, n]); else SEPET[i][1] += n; kaydet();")
    h2 = h2.replace("else { SEPET[i][1] += d; if (SEPET[i][1] < 1) SEPET.splice(i, 1); }", "else { if (d > 0 && window.STOKMAX && SEPET[i][1] + d > STOKMAX(s)) { STOKUYARI(s); return; } SEPET[i][1] += d; if (SEPET[i][1] < 1) SEPET.splice(i, 1); }")
    h2 = h2.replace("let SEPET = []; try { SEPET = (JSON.parse(sessionStorage.getItem('teSepet') || '[]') || []).filter((x) => URUN[x[0]]); } catch (e) {}",
                    "let SEPET = []; try { SEPET = (JSON.parse(sessionStorage.getItem('teSepet') || '[]') || []).filter((x) => URUN[x[0]]); } catch (e) {}\nif (window.STOKKIRP) { const ks = JSON.stringify(SEPET); SEPET = STOKKIRP(SEPET); if (JSON.stringify(SEPET) !== ks) try { sessionStorage.setItem('teSepet', JSON.stringify(SEPET)); } catch (e) {} }")
    return h2.replace('</head>', STOK_SINIR + '</head>', 1) if (h2 != h or 'teSepet' in h) else h  # sepete dokunan her sayfa

def tukeniyor(h):
    h2 = h.replace('${badge}${favBtn(s)}', "${badge}${window.AZB ? AZB(s) : ''}${favBtn(s)}")
    h2 = h2.replace("sk.textContent = 'Stokta'; sk.style.color = '';", "sk.textContent = 'Stokta'; sk.style.color = ''; if (window.AZG) AZG(UU, d);")
    h2 = h2.replace("sk.textContent = d + ' şu an stokta yok';", "sk.textContent = d + ' şu an stokta yok'; if (window.AZG) AZG(UU, '');")
    return h2.replace('</head>', TUKENIYOR + '</head>', 1) if h2 != h else h

# Çalışma saati hiçbir yerde yazılmaz (kullanıcı isteği, 30 Kasım 2026)
def saat_kaldir(h):
    return (h.replace('<br>Hafta içi 09:00–18:00', '').replace('Mesajlarınıza mesai saatleri içinde en kısa sürede dönüş yapıyoruz.', 'Mesajlarınıza en kısa sürede dönüş yapıyoruz.')
             .replace('<input value="Hafta içi 09:00–18:00', '<input placeholder="Boş bırakılabilir" value="'))

# Kartla ödeme (Ziraat Katılım, 3D Host): POS panelden açıksa ödeme sayfasında kart seçeneği açılır; kart bilgisi bankanın
# güvenli sayfasında girilir (sitede kart alanı gösterilmez), 3D Secure şifresi zorunludur. Sipariş oluşunca bankaya yönlendirilir.
KART_JS = """
<script>/* KART_ODEME */
(function(){
  var gonder=function(no,t,kart){return fetch('/api/odeme/baslat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({no:no,t:t||window.__odT||'',pay:!!kart})}).then(function(r){return r.json().then(function(d){if(!r.ok||!d.gateway)throw new Error(d.hata||'Ödeme başlatılamadı');var f=document.createElement('form');f.method='POST';f.action=d.gateway;var ek=function(k,v){var i=document.createElement('input');i.type='hidden';i.name=k;i.value=v;f.appendChild(i)};Object.keys(d.inputs).forEach(function(k){ek(k,d.inputs[k])});if(kart){ek('CardHolderName',kart.ad);ek('Pan',kart.no);ek('Expiry',kart.skt);ek('Cvv2',kart.cvv)}document.body.appendChild(f);f.submit();setTimeout(function(){if(document.visibilityState==='visible'&&!document.hidden){var b=document.getElementById('payBtn');if(b&&/yönlendiriliyor/.test(b.textContent)){b.disabled=false;b.textContent='Bankaya git';b.onclick=function(e){e.preventDefault();f.submit()}}}},12000)})})};
  window.teKartOde=gonder;
  var qs=new URLSearchParams(location.search),q=qs.get('tekrar'),qt=qs.get('t')||'';
  if(q){document.addEventListener('DOMContentLoaded',function(){var m=document.querySelector('main');if(!m)return;
    var st='height:48px;border:1.5px solid #dfe5dc;border-radius:12px;padding:0 14px;font:inherit;font-size:16px;width:100%;box-sizing:border-box';
    m.innerHTML='<div style="max-width:460px;margin:40px auto;padding:0 16px"><h1 class="serif" style="font-size:24px;margin:0 0 6px">Kartla ödemeyi tamamlayın</h1><p style="margin:0 0 16px;color:#5b6b60">Sipariş no <b>'+String(q).replace(/\D/g,'')+'</b>. Kart bilgilerinizi girin; ardından bankanızın 3D Secure ekranında telefonunuza gelen şifreyle onaylayın.</p>'
     +'<div style="display:grid;gap:10px"><input id="rAd" placeholder="Kart üzerindeki ad soyad" autocomplete="cc-name" style="'+st+'"><input id="rNo" placeholder="Kart numarası" inputmode="numeric" autocomplete="cc-number" maxlength="23" style="'+st+'"><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><input id="rSkt" placeholder="AA/YY" inputmode="numeric" maxlength="5" autocomplete="cc-exp" style="'+st+'"><input id="rCvv" placeholder="CVV" inputmode="numeric" maxlength="4" autocomplete="cc-csc" style="'+st+'"></div>'
     +'<p id="rHata" style="margin:0;color:#b42318;font-weight:600;font-size:14px"></p><button id="rGo" type="button" style="height:54px;border:0;border-radius:14px;background:var(--g,#1d6b34);color:#fff;font-weight:800;font-size:17px;cursor:pointer">Ödemeye geç</button><small style="color:#6b7a70;line-height:1.5">Kart bilgileriniz doğrudan bankaya iletilir, sitemizde saklanmaz.</small></div></div>';
    var g=function(i){return document.getElementById(i)};g('rSkt').oninput=function(e){var d=e.target.value.replace(/\D/g,'').slice(0,4);e.target.value=d.length>2?d.slice(0,2)+'/'+d.slice(2):d};g('rNo').oninput=function(e){e.target.value=e.target.value.replace(/\D/g,'').slice(0,19).replace(/(\d{4})(?=\d)/g,'$1 ')};
    g('rGo').onclick=function(){var no=g('rNo').value.replace(/\D/g,''),sk=g('rSkt').value.replace(/\D/g,''),cv=g('rCvv').value.replace(/\D/g,''),ad=g('rAd').value.trim(),h='';
      var lu=function(n){var t=0,c=false;for(var i=n.length-1;i>=0;i--){var d=+n[i];if(c){d*=2;if(d>9)d-=9}t+=d;c=!c}return t%10===0},ay=+sk.slice(0,2),yl=+sk.slice(2),now=new Date(),yy=now.getFullYear()%100;
      if(ad.length<3)h='Kart üzerindeki adı yazın.';else if(no.length<15||!lu(no))h='Kart numarasını kontrol edin.';else if(sk.length!==4||ay<1||ay>12||yl<yy||(yl===yy&&ay<now.getMonth()+1))h='Son kullanma tarihini AA/YY biçiminde yazın.';else if(cv.length<3)h='Güvenlik kodunu (CVV) yazın.';
      g('rHata').textContent=h;if(h)return;var b=g('rGo');b.disabled=true;b.textContent='Bankaya yönlendiriliyor…';
      gonder(q,qt,{ad:ad.slice(0,50),no:no,skt:sk,cvv:cv}).catch(function(e){b.disabled=false;b.textContent='Ödemeye geç';g('rHata').textContent=String(e.message)})}})}
  fetch('/api/odeme/durum').then(function(r){return r.json()}).then(function(d){if(!d.kart)return;
    var k=document.querySelector('input[name=od][value=kart]');if(!k)return;var l=k.closest('label');k.disabled=false;l.style.opacity='';l.style.cursor='';
    var sm=l.querySelector('small');if(sm)sm.textContent='Visa, Mastercard, Troy · 3D Secure ile güvenli ödeme';
    var cw=document.querySelector('.cardwrap');if(cw){var ins=cw.querySelector('.inst');if(ins)ins.style.display='none';var cf=cw.querySelector('.cfields');if(cf)cf.insertAdjacentHTML('beforeend','<small id="kHata" style="grid-column:1/-1;color:#b42318;font-weight:600;font-size:13.5px"></small>')}
    window.teKartAl=function(){var g=function(s){var x=document.querySelector(s);return x?(x.value||'').trim():''};var no=g('#kNo').replace(/\\D/g,''),sk=g('#kSkt').replace(/\\D/g,''),cv=g('input[autocomplete=cc-csc]').replace(/\\D/g,''),ad=g('#kAd'),h=document.getElementById('kHata'),hata='';
      var luhn=function(n){var t=0,c=false;for(var i=n.length-1;i>=0;i--){var d=+n[i];if(c){d*=2;if(d>9)d-=9}t+=d;c=!c}return t%10===0};var ay=+sk.slice(0,2),yl=+sk.slice(2,4),now=new Date(),yy=now.getFullYear()%100;
      if(ad.length<3)hata='Kart üzerindeki adı yazın.';else if(no.length<15||no.length>19||!luhn(no))hata='Kart numarasını kontrol edin.';else if(sk.length!==4||ay<1||ay>12||yl<yy||(yl===yy&&ay<now.getMonth()+1))hata='Son kullanma tarihini AA/YY biçiminde yazın.';else if(cv.length<3)hata='Güvenlik kodunu (CVV) yazın.';
      if(h)h.textContent=hata;if(hata){var e0=document.getElementById(hata.indexOf('ad')>0&&hata.indexOf('Kart üzerindeki')===0?'kAd':hata.indexOf('numara')>0?'kNo':'kSkt');if(e0)e0.focus();return null}return {ad:ad.slice(0,50),no:no,skt:sk,cvv:cv}};
    setTimeout(function(){try{window.dispatchEvent(new Event('teKartHazir'))}catch(e){}},0);
    /* Havale/EFT üstte, kart altta */ var pb=document.getElementById('paybox'),e=document.querySelector('input[name=od][value=eft]'),el=e&&e.closest('label'),eb=pb&&pb.querySelector('.eftbox');
    if(pb&&el&&eb&&cw){pb.insertBefore(eb,pb.firstChild);pb.insertBefore(el,eb);el.style.borderTop='';l.style.borderTop='1px solid var(--line)';pb.appendChild(l);pb.appendChild(cw)}
    /* Hiçbiri seçili gelmez; müşteri seçince ilgili alan açılır */ if(pb&&e){e.checked=false;k.checked=false;pb.classList.remove('eft');pb.classList.add('secYok');var st=document.createElement('style');st.textContent='.paybox.secYok .cardwrap,.paybox.secYok .eftbox{display:none!important}';document.head.appendChild(st);
      [e,k].forEach(function(r){r.addEventListener('change',function(){pb.classList.remove('secYok')})});var tx=document.getElementById('payTx');if(tx)tx.textContent='Ödeme yöntemini seçin'}
  }).catch(function(){});
})();
</script>"""
# Terk edilen sepet takibi: ödeme sayfasında geçerli e-posta yazılınca sepet sunucuya kaydedilir (/api/sepet-iz);
# siparişe oturum kimliği eklenir, böylece sonradan gelen sipariş sepeti "kurtarıldı" yapar.
SEPET_IZ_JS = """
<script>/* SEPET_IZ */
(function(){var sid=function(){try{return sessionStorage.getItem('teSid')||''}catch(e){return ''}};var z,son='';
var gonder=function(){var e=document.querySelector('[name=eposta]');if(!e)return;var ep=(e.value||'').trim();if(!/^[^\\s@]+@[^\\s@]+\\.[a-z]{2,}$/i.test(ep))return;
var L=(typeof SEPET!=='undefined'?SEPET:[]).map(function(x){return [x[0],x[1]]});if(!L.length||!sid())return;
var v=function(n){var i=document.querySelector('[name='+n+']');return i?(i.value||'').trim():''};
var ot=null;try{ot=JSON.parse(sessionStorage.getItem('teOt')||'null')}catch(x){}var g=JSON.stringify({sid:sid(),eposta:ep,oturum:ot,ad:(v('tad')+' '+v('tsoyad')).trim(),tel:v('tel'),tckn:v('tckn'),kupon:(function(){var k=document.getElementById('kupKod');var x=k?(k.value||'').trim():'';if(!x)try{x=sessionStorage.getItem('teKuponOn')||''}catch(e){}return x})(),adres:{il:v('til'),ilce:v('tilce'),mahalle:v('tmah'),adres:v('tadres')},kalemler:L});if(g===son)return;son=g;
try{fetch('/api/sepet-iz',{method:'POST',headers:{'Content-Type':'application/json'},body:g,keepalive:true}).then(function(r){return r.json()}).then(function(d){if(d&&d.s)try{localStorage.setItem('teTerk',d.s)}catch(e){}})['catch'](function(){})}catch(x){}};
document.addEventListener('input',function(ev){if(ev.target&&/^(eposta|tel|tad|tsoyad|tckn|tadres)$/.test(ev.target.name||'')){clearTimeout(z);z=setTimeout(gonder,1500)}});
/* Kurtarma bağlantısından gelen müşterinin iletişim bilgileri (boş alanlara) */try{var od=JSON.parse(sessionStorage.getItem('teOnDoldur')||'null');if(od){sessionStorage.removeItem('teOnDoldur');document.addEventListener('DOMContentLoaded',function(){var d=function(n,x){var i=document.querySelector('[name='+n+']');if(i&&!i.value&&x){i.value=x;i.dispatchEvent(new Event('input',{bubbles:true}))}};var p=String(od.ad||'').trim().split(/\s+/);d('eposta',od.eposta);d('tel',String(od.tel||'').replace(/^\+?90/,''));if(p.length>1){d('tsoyad',p.pop());d('tad',p.join(' '))}else d('tad',p[0])})}}catch(e){}
document.addEventListener('change',function(ev){if(ev.target&&(ev.target.name==='eposta'||ev.target.id==='kupKod'))gonder()});document.addEventListener('click',function(ev){if(ev.target&&ev.target.closest&&ev.target.closest('#kupUy')){clearTimeout(z);z=setTimeout(gonder,1200)}});
window.addEventListener('pagehide',gonder);})();
</script>"""

# Ödeme sayfası: müşteriye özel indirim kuponu ve mağaza puanı (giriş yapmış üye). Tutarlar sunucuda yeniden hesaplanır.
IND_HTML = ('<div class="indKutu" style="margin:10px 0;padding:12px 0;border-top:1px solid var(--line);display:grid;grid-template-columns:minmax(0,1fr);gap:8px">'
            '<div style="display:flex;gap:8px"><input id="kupKod" placeholder="İndirim kuponu" autocomplete="off" style="flex:1;min-width:0;height:42px;border:1.5px solid var(--line);border-radius:10px;padding:0 12px;font:inherit;text-transform:uppercase">'
            '<button type="button" id="kupUy" style="height:42px;border:1.5px solid var(--g);background:#fff;color:var(--g);border-radius:10px;padding:0 14px;font-weight:700;cursor:pointer">Uygula</button></div>'
            '<small id="kupMsj" style="font-size:12.5px"></small>'
            '<label id="puanSat" hidden style="display:flex;gap:8px;align-items:center;font-size:14px;cursor:pointer"><input type="checkbox" id="puanKul" style="width:18px;height:18px;accent-color:var(--g)"><span>Mağaza puanımı kullan <b id="puanBak"></b></span></label>'
            '<small id="puanGir" hidden style="font-size:12.5px;color:var(--muted)">Mağaza puanınız varsa kullanmak için <a href="/giris?don=/odeme" style="color:var(--g);font-weight:600">giriş yapın</a>.</small></div>')
IND_JS = """
<script>/* INDIRIM_ODEME */
window.IND={kupon:null,puan:0,puanAcik:false};
window.teIndHesap=function(top){var I=window.IND,k=I.kupon?(I.kupon.min&&top<I.kupon.min?0:I.kupon.kargo?(!window.teKgSor&&window.teKgVar?KARGO:0):(I.kupon.tutar?Math.min(I.kupon.tutar,top):Math.round(top*I.kupon.oran)/100)):0,p=I.puanAcik&&I.puan?Math.min(I.puan,Math.max(0,top-k)):0;k=Math.round(k*100)/100;p=Math.round(p*100)/100;
 var fy=function(n){return '−'+n.toLocaleString('tr-TR',{style:'currency',currency:'TRY'})};var a=document.getElementById('indK'),b=document.getElementById('indP');
 if(a){a.style.display=k?'':'none';var x=a.querySelector('.oKupon');if(x)x.textContent=fy(k)}if(b){b.style.display=p?'':'none';var y=b.querySelector('.oPuan');if(y)y.textContent=fy(p)}return k+p};
(function(){var $i=function(i){return document.getElementById(i)};var ep=function(){var e=document.querySelector('[name=eposta]');return e?(e.value||'').trim():''};
 var sor=function(kup){return fetch('/api/indirim',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({kupon:kup||'',eposta:ep(),ara:(function(){try{return typeof ara==='function'?ara():0}catch(e){return 0}})()})}).then(function(r){return r.json()})};
 var yenile=function(){try{if(typeof tutar==='function')tutar()}catch(e){}};
 document.addEventListener('DOMContentLoaded',function(){
  sor('').then(function(d){if(!d.puan_acik)return;if(d.dogrulanmadi){var g=$i('puanGir');g.hidden=false;g.textContent='Mağaza puanınızı kullanmak için üyelik e-postanızdaki doğrulama bağlantısına tıklayın.';return}if(d.uye&&d.puan>0){IND.puan=d.puan;$i('puanSat').hidden=false;$i('puanBak').textContent='('+d.puan.toLocaleString('tr-TR',{style:'currency',currency:'TRY'})+')'}else if(!d.uye){$i('puanGir').hidden=false}}).catch(function(){});
  $i('puanKul')&&($i('puanKul').onchange=function(e){IND.puanAcik=e.target.checked;yenile()});
  $i('kupUy')&&($i('kupUy').onclick=function(){var k=($i('kupKod').value||'').trim(),m=$i('kupMsj');if(!k){IND.kupon=null;m.textContent='';yenile();return}
   m.style.color='var(--muted)';m.textContent='Kontrol ediliyor…';sor(k).then(function(d){if(d.kupon&&d.kupon.kampanya){IND.kupon=d.kupon;m.style.color='var(--muted)';m.textContent='Kontrol ediliyor…';yenile();return}if(d.kupon&&d.kupon.hediye){IND.kupon=d.kupon;m.style.color='var(--g)';m.textContent='✓ Hediye kartı uygulandı (bakiye '+d.kupon.tutar.toLocaleString('tr-TR',{style:'currency',currency:'TRY'})+').';yenile();return}if(d.kupon){IND.kupon=d.kupon;m.style.color='var(--g)';m.textContent='✓ '+(d.kupon.kargo?'Ücretsiz kargo':(d.kupon.tutar?d.kupon.tutar.toLocaleString('tr-TR',{style:'currency',currency:'TRY'}):'%'+d.kupon.oran)+' indirim')+' uygulandı.'+(d.kupon.min?' (en az '+d.kupon.min.toLocaleString('tr-TR',{style:'currency',currency:'TRY'})+' alışverişte)':'')}else{IND.kupon=null;m.style.color='#b42318';m.textContent=d.kupon_hata||'Kupon geçersiz.'}yenile()}).catch(function(){m.textContent='Kontrol edilemedi, tekrar deneyin.'})});
 });})();
</script>"""
def indirim_odeme(h, f):
    if f != 'tohumexpress-odeme.html' or '<div class="r"><span>Kargo</span><span class="oKargo"></span></div>' not in h: return h
    h = h.replace('<div class="r"><span>Kargo</span><span class="oKargo"></span></div>', '<div class="r"><span>Kargo</span><span class="oKargo"></span></div><div class="r" id="indK" style="display:none"><span>İndirim kuponu</span><span class="oKupon"></span></div><div class="r" id="indP" style="display:none"><span>Mağaza puanı</span><span class="oPuan"></span></div>', 1)
    h = h.replace('<div class="r t"><span>Toplam <small style="color:var(--muted)">KDV dahil</small></span><b class="gTop"></b></div>', IND_HTML + '<div class="r t"><span>Toplam <small style="color:var(--muted)">KDV dahil</small></span><b class="gTop"></b></div>', 1)
    # Toplam = ara toplam + kargo − tüm indirimler (kupon, puan, kampanya…; teIndHesap zinciri). Satır değişirse yayın durur:
    # aksi halde ödeme sayfası indirimsiz toplamı gösterir (sepetle ödeme sayfası farklı rakam gösterme hatası, 17 Aralık 2026).
    h, n = re.subn(r"(function tutar\(\) \{\s*const top = ara\(\), k = [^\n;]*?), g = top \+ k;", r"\1, g = Math.max(0, Math.round((top + k - (window.teIndHesap ? teIndHesap(top) : 0)) * 100) / 100);", h, count=1)
    if n != 1: raise SystemExit('indirim_odeme: ödeme sayfasındaki toplam satırı bulunamadı (tutar)')
    # Ücretsiz kargo eşiği indirimli tutara göre (kullanıcı isteği, 17 Aralık 2026; sunucu: siparis-api.js): önce kargo dışı indirimler
    # (teKgSor=1 iken kargo karşılığı indirimler 0 döner) hesaplanır, kalan ödenecek ürün tutarı eşiğin altındaysa kargo alınır (teKgVar).
    KG = "const top = ara(), dj = !!(window.teDijTam && window.teDijTam()); window.teKgSor = 1; const d0 = window.teIndHesap ? teIndHesap(top) : 0; window.teKgSor = 0; window.teKgD0 = d0; window.teKgVar = !dj && Math.round((top - d0) * 100) / 100 < ESIK; const k = window.teKgVar ? KARGO : 0, g ="
    h, n = re.subn(r"const top = ara\(\), k = \(window\.teDijTam && window\.teDijTam\(\)\) \? 0 : \(top < ESIK \? KARGO : 0\), g =", lambda m: KG, h, count=1)
    if n != 1: raise SystemExit('indirim_odeme: kargo satırı bulunamadı (tutar)')
    for a, b in (("kargoHtml(top);", "kargoHtml(Math.round((top - d0) * 100) / 100);"),
                 ("(ara() >= ESIK ? 'Ücretsiz' : para(KARGO))", "(!window.teKgVar ? 'Ücretsiz' : para(KARGO))"),
                 ("kgA = (window.teDijTam && window.teDijTam()) ? 0 : (topA < ESIK ? KARGO : 0)", "kgA = window.teKgVar ? KARGO : 0")):
        if h.count(a) != 1: raise SystemExit('indirim_odeme: kargo gösterimi bulunamadı: ' + a)
        h = h.replace(a, b)
    h = h.replace("no = String(d.no);", "no = String(d.no); window.__odT = d.odeme_anahtari || '';", 1)
    h = h.replace("  const veri = { sid:", "  const veri = { kupon: (window.IND && IND.kupon && IND.kupon.kod) || '', puan_kullan: !!(window.IND && IND.puanAcik), sid:", 1)
    return h.replace('</body>', IND_JS + '</body>', 1)

# Hesabım: mağaza puanı ve müşteriye özel kuponlar (Özet'in başında)
CUZDAN_JS = """
<script>/* HESAP_CUZDAN */
(function(){fetch('/api/uye/cuzdan',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(d){d=d&&d.data;if(!d||!d.ayar||!d.ayar.aktif)return;
 if(d.dogrulanmadi){var s0=document.getElementById('s-ozet');if(s0)s0.insertAdjacentHTML('afterbegin','<div class="bx" id="uDogrula" style="border-color:#f3dfb0;background:#fff8e6"><b>E-posta adresinizi doğrulayın</b><p style="margin:6px 0 10px;font-size:14px">Önceki siparişlerinizin hesabınıza bağlanması ve mağaza puanınızı kullanabilmeniz için üyelik e-postanızdaki bağlantıya tıklayın.</p><button type="button" id="uDogGon" style="border:1.5px solid var(--g);background:#fff;color:var(--g);border-radius:10px;padding:8px 14px;font-weight:700;cursor:pointer">Doğrulama e-postasını tekrar gönder</button> <small id="uDogMsj"></small></div>');
  var bt=document.getElementById('uDogGon');if(bt)bt.onclick=function(){bt.disabled=true;fetch('/api/uye/dogrula-gonder',{method:'POST',credentials:'same-origin'}).then(function(r){return r.json()}).then(function(x){document.getElementById('uDogMsj').textContent=x.hata||'Gönderildi; gelen kutunuzu (ve istenmeyen klasörünü) kontrol edin.'})};return}
 var tl=function(n){return (+n||0).toLocaleString('tr-TR',{style:'currency',currency:'TRY'})},e=function(x){return String(x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
 var K=d.kuponlar.filter(function(k){return k.gecerli});
 var h='<div class="bx" id="uCuzdan"><div class="bx-h"><h3>Mağaza puanım ve kuponlarım</h3></div><div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center"><div style="flex:1;min-width:200px"><div style="font-size:30px;font-weight:800;color:var(--g)">'+tl(d.bakiye)+'</div><div style="color:var(--muted);font-size:13.5px">Ödeme sayfasında "Mağaza puanımı kullan" ile siparişinizden düşebilirsiniz.</div></div>'
  +(K.length?'<div style="display:grid;gap:6px">'+K.map(function(k){return '<div style="border:1.5px dashed var(--g);border-radius:10px;padding:8px 12px;font-size:13.5px"><b style="letter-spacing:1px">'+e(k.kod)+'</b> · %'+e(k.oran)+' indirim · '+new Date(k.son).toLocaleDateString('tr-TR')+' tarihine kadar</div>'}).join('')+'</div>':'')+'</div>'
  +'<p style="margin:12px 0 0;font-size:13.5px;color:var(--muted)">'+(d.ayar.yorum&&!d.yorumOdulAlindi?'Teslim edilen bir ürününüze yazdığınız ilk yorum onaylandığında bir kerelik <b>'+tl(d.ayar.yorum)+'</b> puan kazanırsınız. ':'')+(d.ayar.oran?'İkinci siparişinizden itibaren her teslim edilen siparişte tutarın %'+d.ayar.oran+'\\'si puan olarak hesabınıza eklenir.':'')+'</p>'
  +(d.hareket.length?'<details style="margin-top:10px;font-size:13.5px"><summary style="cursor:pointer;font-weight:600">Puan hareketleri</summary><div style="display:grid;gap:4px;margin-top:8px">'+d.hareket.map(function(x){return '<div style="display:flex;justify-content:space-between;gap:10px"><span>'+e(x.neden)+' <small style="color:var(--muted)">'+new Date(x.t).toLocaleDateString('tr-TR')+'</small></span><b style="color:'+(x.tutar>0?'var(--g)':'#b42318')+'">'+(x.tutar>0?'+':'')+tl(x.tutar)+'</b></div>'}).join('')+'</div></details>':'')+'</div>';
 var s=document.getElementById('s-ozet');if(s)s.insertAdjacentHTML('afterbegin',h);}).catch(function(){})})();
</script>"""
def hesap_cuzdan(h, f):
    return h.replace('</body>', CUZDAN_JS + '</body>', 1) if f == 'tohumexpress-hesabim.html' and 'id="s-ozet"' in h else h

# Ödeme sayfası (profesyonel görünüm): kart şeması logoları, kart türü tanıma, alan bazında hata, sade kart formu, güven satırı
ODEME_PRO = """
<style>/* ODEME_PRO */
.opt .odLogo{margin-left:auto;display:flex;gap:6px;align-items:center;flex:none}
.odLogo svg,.badges .lg svg{height:24px;width:auto;display:block;background:#fff;border:1px solid #e3e7ea;border-radius:5px;padding:3px 5px;box-sizing:border-box}
.opt .odBank{margin-left:auto;flex:none;width:30px;height:30px;border-radius:8px;background:#f1f5f2;display:grid;place-items:center;color:#4b5a50}.opt .odBank svg{width:18px;height:18px}
.cardwrap .ccard{display:none!important}
.cardwrap{grid-template-columns:minmax(0,1fr)!important;padding:18px 18px 16px!important;background:#fafbf9!important}
.cardwrap .cfields{display:grid;grid-template-columns:1fr 1fr;gap:12px 12px}
.cardwrap .cfields .f{margin:0}.cardwrap .cfields .f.full{grid-column:1/-1}
.cardwrap .cfields .f>span:first-child{font-size:13px;font-weight:600;color:#334155}
.cardwrap .cfields input{height:50px!important;border:1.5px solid #d5dbd6!important;border-radius:10px!important;font-size:16px!important;background:#fff!important;letter-spacing:.02em;transition:border-color .15s,box-shadow .15s}
.cardwrap .cfields input:focus{border-color:var(--g)!important;box-shadow:0 0 0 3px rgba(29,107,52,.14)!important;outline:0}
.cardwrap .cfields .ic>svg{display:none}
.cardwrap .cfields .ic{position:relative}
.cardwrap .cfields .f>span:first-child{white-space:nowrap}
.cardwrap .kWrap{position:relative;display:block}.cardwrap .kWrap input{width:100%;padding-right:64px!important}
.cardwrap .kBrand{position:absolute;right:10px;top:50%;transform:translateY(-50%);height:28px;display:flex;align-items:center;pointer-events:none}
.cardwrap .kBrand svg{height:24px;width:auto;border:1px solid #e3e7ea;border-radius:5px;padding:3px 5px;background:#fff;box-sizing:border-box}
.cardwrap .kBrand svg{position:static!important;display:block!important;top:auto!important;right:auto!important;width:auto!important}
.cardwrap .kBrand .kilit{width:18px!important;height:18px;border:0;padding:0;background:none;color:#94a3b8}
.cardwrap .kCvvY{display:inline-grid;place-items:center;width:16px;height:16px;border-radius:50%;background:#e2e8f0;color:#475569;font-size:11px;font-weight:700;margin-left:6px;cursor:help;vertical-align:1px}
.cardwrap .f.kErr input{border-color:#d92d20!important;background:#fff7f6!important}
.cardwrap .kMsj{display:none;color:#b42318;font-size:12.5px;font-weight:600;margin-top:5px}.cardwrap .f.kErr .kMsj{display:block}
.cardwrap #kHata{display:none!important}
.kGuven{grid-column:1/-1;display:flex;gap:10px;align-items:flex-start;background:#fff;border:1px solid #e3e9e1;border-radius:10px;padding:10px 12px;font-size:12.8px;line-height:1.5;color:#4b5a50}
.kGuven svg{width:20px;height:20px;flex:none;color:var(--g);margin-top:1px}.kGuven b{color:#17201a}
.badges{gap:8px!important}.badges .lg{display:flex;gap:6px;align-items:center}
.badges .pil{display:inline-flex;align-items:center;gap:5px;border:1px solid #e3e7ea;border-radius:6px;padding:3px 8px;background:#fff;font-weight:600;color:#475569;font-size:11.5px}
.badges .pil svg{width:14px;height:14px;color:var(--g)}
.paybtn:disabled{background:#e7ebe8!important;color:#7b8a80!important;box-shadow:none!important}
#odOnayIp{text-align:center;font-size:12.5px;color:#7b8a80;margin:8px 0 0}
.tkSec{grid-column:1/-1;margin-top:4px}.tkB{font-size:13px;font-weight:600;color:#334155;margin:0 0 8px}
.tkR{display:flex;align-items:center;gap:12px;background:#fff;border:1.5px solid var(--g);border-radius:12px;padding:14px 16px}
.tkC{width:24px;height:24px;border-radius:50%;background:var(--g);color:#fff;display:grid;place-items:center;flex:none}.tkC svg{width:14px;height:14px}
.tkR b{font-size:15.5px;font-weight:600;color:#17201a}.tkT{margin-left:auto;font-weight:800;font-size:16px;color:#17201a;font-variant-numeric:tabular-nums}
.odGuv{display:flex;align-items:center;justify-content:center;gap:7px;color:#7b8a80;font-size:13.5px;margin:14px 0 0}.odGuv svg{width:15px;height:15px;color:#9aa6a0}
.odYasal{display:flex;justify-content:center;flex-wrap:wrap;gap:4px 10px;margin:18px 0 4px;font-size:12.5px;color:#8a968f}
.odYasal a{color:#8a968f;text-decoration:none}.odYasal a:hover{text-decoration:underline}.odYasal i{font-style:normal;color:#c2cac5}
#odSoz{position:fixed;inset:0;z-index:2147483600;display:none;background:rgba(15,23,42,.5)}#odSoz.on{display:flex;align-items:flex-end;justify-content:center}
#odSoz .ks{background:#fff;width:100%;max-width:760px;height:92dvh;border-radius:18px 18px 0 0;display:flex;flex-direction:column;box-shadow:0 -10px 40px rgba(0,0,0,.2)}
@media(min-width:760px){#odSoz.on{align-items:center}#odSoz .ks{height:86vh;border-radius:18px}}
#odSoz .kh{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid #e5e9e6}#odSoz .kh b{font-size:16px}
#odSoz .kx{width:40px;height:40px;border:0;background:#f1f4f2;border-radius:10px;font-size:22px;line-height:1;cursor:pointer;color:#334155}
#odSoz .kb{overflow-y:auto;padding:18px 22px 30px;font-size:14.5px;line-height:1.65;color:#334155;-webkit-overflow-scrolling:touch}#odSoz .kb h1{font-size:21px;line-height:1.3}#odSoz .kb h2{font-size:17px}
@media(max-width:560px){.paybox .opt{flex-wrap:wrap}.opt .odLogo{order:3;width:100%;margin:8px 0 0 34px;gap:5px}.opt .odLogo svg{height:22px}}
</style>
<script>/* ODEME_PRO */
(function(){
  var L={visa:'<svg viewBox="0 0 50 18" aria-label="Visa"><text x="25" y="14" text-anchor="middle" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-style="italic" font-size="15" letter-spacing=".5" fill="#1a1f71">VISA</text></svg>',
    mc:'<svg viewBox="0 0 34 22" aria-label="Mastercard"><circle cx="13" cy="11" r="8" fill="#eb001b"/><circle cx="21" cy="11" r="8" fill="#f79e1b"/><path d="M17 4.2a8 8 0 0 1 0 13.6 8 8 0 0 1 0-13.6z" fill="#ff5f00"/></svg>',
    troy:'<svg viewBox="0 0 46 18" aria-label="Troy"><text x="23" y="14" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="15" fill="#1d1d1b">tr<tspan fill="#14a7b4">o</tspan>y</text></svg>',
    amex:'<svg viewBox="0 0 46 18" aria-label="American Express"><rect width="46" height="18" rx="2" fill="#1f72cd"/><text x="23" y="13" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="9" fill="#fff">AMEX</text></svg>'};
  var KILIT='<svg class="kilit" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
  var tur=function(n){if(/^4/.test(n))return 'visa';if(/^(5[1-5]|2(2[2-9]|[3-6]\\d|7[01]|720))/.test(n))return 'mc';if(/^(9792|65)/.test(n))return 'troy';if(/^3[47]/.test(n))return 'amex';return ''};
  var luhn=function(n){var t=0,c=false;for(var i=n.length-1;i>=0;i--){var d=+n[i];if(c){d*=2;if(d>9)d-=9}t+=d;c=!c}return t%10===0};
  var $=function(s){return document.querySelector(s)};
  // Sabit kısımlar: alt rozetler, ödeme düğmesi ipucu
  document.addEventListener('DOMContentLoaded',function(){
    var bd=$('.badges');if(bd){bd.innerHTML='<span class="lg">'+L.visa+L.mc+L.troy+'</span>';bd.insertAdjacentHTML('beforebegin','<p class="odGuv"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 10V7A5 5 0 0 0 7 7v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-8-3a3 3 0 0 1 6 0v3H9z"/></svg>Ödemeler güvenli ve şifrelidir</p>');bd.insertAdjacentHTML('afterend','<nav class="odYasal" aria-label="Sözleşmeler"><a href="/teslimat-ve-iade" data-soz>İade Politikası</a><i>•</i><a href="/gizlilik-politikasi" data-soz>Gizlilik Politikası</a><i>•</i><a href="/mesafeli-satis-sozlesmesi" data-soz>Satış Sözleşmesi</a></nav>')}
    var pb=$('#payBtn'),on=$('#onay');if(pb&&on){var ip=document.createElement('p');ip.id='odOnayIp';pb.after(ip);var g=function(){ip.textContent=on.checked?'':'Ödemeye geçmek için yukarıdaki sözleşme onayını işaretleyin.'};on.addEventListener('change',g);g()}
    var e=document.querySelector('input[name=od][value=eft]'),el=e&&e.closest('label');if(el&&!el.querySelector('.odBank'))el.insertAdjacentHTML('beforeend','<span class="odBank" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10h18M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18M12 3l9 5H3z"/></svg></span>');
  });
  // Sözleşme penceresi: müşteri ödeme sayfasından ayrılmaz
  var SOZ={};document.addEventListener('click',function(e){var a=e.target.closest('.confirm a[href], .odYasal a[href]');if(!a)return;var u=a.getAttribute('href');if(!/^\\/[a-z-]+$/.test(u))return;e.preventDefault();
    var m=document.getElementById('odSoz');if(!m){document.body.insertAdjacentHTML('beforeend','<div id="odSoz" role="dialog" aria-modal="true"><div class="ks"><div class="kh"><b></b><button type="button" class="kx" aria-label="Kapat">×</button></div><div class="kb"></div></div></div>');m=document.getElementById('odSoz');
      var kap=function(){m.classList.remove('on');document.body.style.overflow=''};m.addEventListener('click',function(x){if(x.target===m||x.target.closest('.kx'))kap()});addEventListener('keydown',function(x){if(x.key==='Escape')kap()})}
    m.querySelector('.kh b').textContent=a.textContent.trim();var kb=m.querySelector('.kb');kb.innerHTML='<p style="color:#8a968f">Yükleniyor…</p>';kb.scrollTop=0;m.classList.add('on');document.body.style.overflow='hidden';
    (SOZ[u]?Promise.resolve(SOZ[u]):fetch(u,{credentials:'same-origin'}).then(function(r){return r.text()}).then(function(t){var d=new DOMParser().parseFromString(t,'text/html'),x=d.querySelector('article.metin')||d.querySelector('main');if(!x)throw 0;x.querySelectorAll('script,style,iframe').forEach(function(z){z.remove()});return SOZ[u]=x.innerHTML})).then(function(h){kb.innerHTML=h}).catch(function(){kb.innerHTML='<p>Metin yüklenemedi. <a href="'+u+'" target="_blank" rel="noopener">Yeni sekmede açın</a>.</p>'})});
  // Kart açıldığında: logolar, kart türü, alan bazında hata
  window.addEventListener('teKartHazir',function(){
    var k=document.querySelector('input[name=od][value=kart]'),kl=k&&k.closest('label');if(kl&&!kl.querySelector('.odLogo')){kl.insertAdjacentHTML('beforeend','<span class="odLogo">'+L.visa+L.mc+L.troy+'</span>');var sm=kl.querySelector('small');if(sm)sm.textContent='Tek çekim · 3D Secure ile güvenli ödeme'}
    var no=$('#kNo'),sk=$('#kSkt'),cv=$('input[autocomplete=cc-csc]'),ad=$('#kAd');if(!no)return;
    no.setAttribute('autocomplete','cc-number');no.placeholder='1234 5678 9012 3456';if(ad)ad.placeholder='Kart üzerinde yazdığı gibi';if(cv){cv.placeholder='3 hane';cv.setAttribute('aria-label','Güvenlik kodu')}
    var lb=no.closest('.f');if(lb&&!lb.querySelector('.kBrand')){var wr=document.createElement('span');wr.className='kWrap';no.parentNode.insertBefore(wr,no);wr.appendChild(no);wr.insertAdjacentHTML('beforeend','<span class="kBrand">'+KILIT+'</span>')}
    var cl=cv&&cv.closest('.f');if(cl){var t=cl.querySelector('span');if(t&&!t.querySelector('.kCvvY'))t.insertAdjacentHTML('beforeend','<i class="kCvvY" title="Kartınızın arka yüzündeki 3 haneli kod">?</i>')}
    [ad,no,sk,cv].forEach(function(i){if(!i)return;var f=i.closest('.f');if(f&&!f.querySelector('.kMsj'))f.insertAdjacentHTML('beforeend','<span class="kMsj"></span>');i.addEventListener('input',function(){f.classList.remove('kErr')})});
    var cf=document.querySelector('.cardwrap .cfields');if(cf&&!cf.querySelector('.tkSec'))cf.insertAdjacentHTML('beforeend','<div class="tkSec" hidden><div class="tkB">Taksit Seçenekleri</div><div class="tkR"><span class="tkC"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span><b>Tek Çekim</b><span class="tkT"></span></div></div>');
    var tk=cf&&cf.querySelector('.tkSec'),tkT=tk&&tk.querySelector('.tkT'),tkG=function(){if(!tk)return;var n=no.value.replace(/\\D/g,'');tk.hidden=!(n.length>=15&&luhn(n));var g=document.querySelector('.gTop');if(tkT&&g)tkT.textContent=g.textContent};
    no.addEventListener('input',tkG);var gt=document.querySelector('.gTop');if(gt&&window.MutationObserver)new MutationObserver(tkG).observe(gt,{childList:true,characterData:true,subtree:true});tkG();
    var kb=lb&&lb.querySelector('.kBrand');
    no.addEventListener('input',function(){var n=no.value.replace(/\\D/g,''),t=tur(n);if(kb)kb.innerHTML=t?L[t]:KILIT;if(n.length===16&&luhn(n)&&sk&&!sk.value)sk.focus()});
    if(sk)sk.addEventListener('input',function(){if(sk.value.replace(/\\D/g,'').length===4&&cv&&!cv.value)cv.focus()});
    var hata=function(i,m){var f=i&&i.closest('.f');if(!f)return;f.classList.add('kErr');var s=f.querySelector('.kMsj');if(s)s.textContent=m};
    window.teKartAl=function(){var n=no.value.replace(/\\D/g,''),d=(sk?sk.value:'').replace(/\\D/g,''),c=(cv?cv.value:'').replace(/\\D/g,''),a=(ad?ad.value:'').trim(),ay=+d.slice(0,2),yl=+d.slice(2,4),now=new Date(),yy=now.getFullYear()%100,ilk=null;
      [ad,no,sk,cv].forEach(function(i){var f=i&&i.closest('.f');if(f)f.classList.remove('kErr')});
      if(a.length<3){hata(ad,'Kart üzerindeki adı yazın.');ilk=ilk||ad}
      if(n.length<15||n.length>19||!luhn(n)){hata(no,n.length?'Kart numarası hatalı görünüyor, kontrol edin.':'Kart numarasını yazın.');ilk=ilk||no}
      if(d.length!==4||ay<1||ay>12||yl<yy||(yl===yy&&ay<now.getMonth()+1)){hata(sk,d.length?'Son kullanma tarihi geçersiz (AA/YY).':'Son kullanma tarihini yazın.');ilk=ilk||sk}
      if(c.length<3){hata(cv,'Güvenlik kodunu yazın.');ilk=ilk||cv}
      if(ilk){ilk.focus();ilk.scrollIntoView({behavior:'smooth',block:'center'});return null}
      return {ad:a.slice(0,50),no:n,skt:d,cvv:c}};
  });
})();
</script>"""

# Çapraz satış teklifi (ödeme sayfası): sepette olmayan bir ürün süreli indirimle önerilir; kabul edilirse sepete eklenir.
# İndirim sunucuda yeniden hesaplanır (src/tohumexpress/capraz.js). Panel: Ayarlar › Çapraz satış teklifleri.
# Yeni ödeme sağlayıcıları (PayTR, iyzico, Paratika …): yalnız panelde açıkça seçilip etkinleştirilince devreye girer.
# /api/odeme/durum yanıtında "saglayici" yoksa (Ziraat Katılım ya da kart kapalı) bu betik HİÇBİR ŞEY yapmaz; KART_JS ve ODEME_PRO aynen çalışır.
ODEME_YENI_JS = """
<script src="/api/odeme/istemci.js"></script>
<script>/* ODEME_YENI */
(function(){
  var D=null,hz=false,adE=function(){return String(D&&D.ad||'ödeme kuruluşu').replace(/[<>&"]/g,'')};
  var KIL='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
  var uygula=function(){if(!D||!hz)return;var cf=document.querySelector('.cardwrap .cfields');if(!cf)return;
    if(D.kartAlani){/* kart alanları sitede kalır (ODEME_PRO doğrulaması aynen); yalnız güven notu sağlayıcıya göre */
      if(!cf.querySelector('.kDis'))cf.insertAdjacentHTML('afterbegin','<div class="kGuven kDis">'+KIL+'<span>'+(D.kartSunucuda?'Kart bilgileriniz şifreli bağlantıyla <b>'+adE()+'</b> ödeme altyapısına iletilir, sitemizde saklanmaz.':'Kart bilgileriniz tarayıcınızdan doğrudan <b>'+adE()+'</b> ödeme altyapısına gönderilir, sitemize gelmez.')+' Onay bankanızın 3D Secure ekranında yapılır. Tek çekim.</span></div>');
      return}
    cf.querySelectorAll('.f').forEach(function(x){x.style.display='none'});
    if(!cf.querySelector('.kDis'))cf.insertAdjacentHTML('afterbegin','<div class="kGuven kDis">'+KIL+'<span>Kart bilgilerinizi siparişi onayladıktan sonra <b>'+adE()+'</b> güvenli ödeme sayfasında gireceksiniz. Kart bilgileriniz sitemize gelmez.</span></div>');
    if(!cf.querySelector('.tkSec')){cf.insertAdjacentHTML('beforeend','<div class="tkSec"><div class="tkB">Taksit Seçenekleri</div><div class="tkR"><span class="tkC"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span><b>Tek Çekim</b><span class="tkT"></span></div></div>');
      var tT=cf.querySelector('.tkT'),gT=document.querySelector('.gTop'),yz=function(){if(tT&&gT)tT.textContent=gT.textContent};if(gT&&window.MutationObserver)new MutationObserver(yz).observe(gT,{childList:true,characterData:true,subtree:true});yz()}
    window.teKartAl=function(){return {}}};
  window.addEventListener('teKartHazir',function(){hz=true;setTimeout(uygula,0)});
  var gonder=function(no,t){return fetch('/api/odeme/baslat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({no:no,t:t||window.__odT||''})}).then(function(r){return r.json().then(function(d){
    if(!r.ok||!d.tip||!window.teOdemeGit)throw new Error(d.hata||'Ödeme başlatılamadı');var b=document.getElementById('payBtn');if(b)b.textContent='Ödeme sayfası açılıyor…';
    window.teOdIfrKapat=function(){location.href='/odeme?tekrar='+encodeURIComponent(no)+'&t='+encodeURIComponent(t||window.__odT||'')};window.teOdemeGit(d)})})};
  /* Kart alanı sitede olan sağlayıcı: kart sunucuya (POST /odeme/3d/siparis) ya da tarayıcıdan doğrudan sağlayıcının formuna gider */
  var gonderK=function(no,t,kart){if(!kart||!kart.no||!window.teKartliOde)return Promise.reject(new Error('Kart bilgilerini kontrol edin.'));var b=document.getElementById('payBtn');if(b)b.textContent='Bankanıza yönlendiriliyor…';
    return window.teKartliOde({sunucu:!!D.kartSunucuda,tur:'siparis',adres:'/api/odeme/baslat',govde:{no:no,t:t||window.__odT||''}},kart)};
  fetch('/api/odeme/durum').then(function(r){return r.json()}).then(function(d){if(!d||!d.kart||!d.saglayici)return;
    D=d;window.teKartOde=d.kartAlani?gonderK:gonder;if(window.teKartAl)hz=true;uygula();
    var qs=new URLSearchParams(location.search),q=qs.get('tekrar'),qt=qs.get('t')||'';if(!q)return;
    var ciz=function(){var m=document.querySelector('main');if(!m)return;var no=String(q).replace(/[^0-9]/g,''),st='height:48px;border:1.5px solid #dfe5dc;border-radius:12px;padding:0 14px;font:inherit;font-size:16px;width:100%;box-sizing:border-box';
      var kf=d.kartAlani?'<div style="display:grid;gap:10px;margin:0 0 12px"><input id="rAd" placeholder="Kart üzerindeki ad soyad" autocomplete="cc-name" maxlength="50" aria-label="Kart üzerindeki ad soyad" style="'+st+'"><input id="rNo" placeholder="Kart numarası" inputmode="numeric" autocomplete="cc-number" maxlength="23" aria-label="Kart numarası" style="'+st+'"><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><input id="rSkt" placeholder="AA/YY" inputmode="numeric" maxlength="5" autocomplete="cc-exp" aria-label="Son kullanma tarihi" style="'+st+'"><input id="rCvv" placeholder="CVV" inputmode="numeric" maxlength="4" autocomplete="cc-csc" aria-label="Güvenlik kodu" style="'+st+'"></div></div>':'';
      var ac=d.kartAlani?(d.kartSunucuda?'Kart bilgileriniz şifreli bağlantıyla '+adE()+' ödeme altyapısına iletilir, sitemizde saklanmaz; ardından bankanızın 3D Secure ekranında onaylayın.':'Kart bilgileriniz doğrudan '+adE()+' ödeme altyapısına gönderilir, sitemize gelmez; ardından bankanızın 3D Secure ekranında onaylayın.'):'Kart bilgilerinizi '+adE()+' güvenli ödeme sayfasında girip onaylayacaksınız.';
      m.innerHTML='<div style="max-width:460px;margin:40px auto;padding:0 16px"><h1 class="serif" style="font-size:24px;margin:0 0 6px">Kartla ödemeyi tamamlayın</h1><p style="margin:0 0 16px;color:#5b6b60">Sipariş no <b>'+no+'</b>. '+ac+' Tek çekim.</p>'+kf+'<p id="rHata" role="alert" style="margin:0 0 10px;color:#b42318;font-weight:600;font-size:14px"></p><button id="rGo" type="button" style="width:100%;height:54px;border:0;border-radius:14px;background:var(--g,#1d6b34);color:#fff;font-weight:800;font-size:17px;cursor:pointer">Ödemeye geç</button></div>';
      var g=function(i){return document.getElementById(i)},b=g('rGo'),hE=g('rHata');
      if(d.kartAlani){g('rSkt').oninput=function(e){var x=e.target.value.replace(/\\D/g,'').slice(0,4);e.target.value=x.length>2?x.slice(0,2)+'/'+x.slice(2):x};g('rNo').oninput=function(e){e.target.value=e.target.value.replace(/\\D/g,'').slice(0,19).replace(/(\\d{4})(?=\\d)/g,'$1 ')}}
      var kartAl=function(){var n=g('rNo').value.replace(/\\D/g,''),sk=g('rSkt').value.replace(/\\D/g,''),cv=g('rCvv').value.replace(/\\D/g,''),ad=g('rAd').value.trim(),t=0,c=false,ay=+sk.slice(0,2),yl=+sk.slice(2),nw=new Date(),yy=nw.getFullYear()%100,h='';
        for(var i=n.length-1;i>=0;i--){var x=+n[i];if(c){x*=2;if(x>9)x-=9}t+=x;c=!c}
        if(ad.length<3)h='Kart üzerindeki adı yazın.';else if(n.length<15||n.length>19||t%10)h='Kart numarasını kontrol edin.';else if(sk.length!==4||ay<1||ay>12||yl<yy||(yl===yy&&ay<nw.getMonth()+1))h='Son kullanma tarihini AA/YY biçiminde yazın.';else if(cv.length<3)h='Güvenlik kodunu (CVV) yazın.';
        hE.textContent=h;return h?null:{ad:ad.slice(0,50),no:n,skt:sk,cvv:cv}};
      b.onclick=function(){var k=null;if(d.kartAlani){k=kartAl();if(!k)return}b.disabled=true;b.textContent=d.kartAlani?'Bankanıza yönlendiriliyor…':'Ödeme sayfası açılıyor…';
        (d.kartAlani?gonderK(q,qt,k):gonder(q,qt)).catch(function(e){b.disabled=false;b.textContent='Ödemeye geç';hE.textContent=String(e.message)})}};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(ciz,0)});else ciz()
  }).catch(function(){});
})();
</script>"""

CAPRAZ_JS = """
<style>/* CAPRAZ */
.tkX{border:1px solid var(--line,#e2e6e3);border-radius:14px;background:#fff;padding:14px 16px;margin:12px 0 0}
.tkX .tH{display:flex;align-items:center;gap:8px;margin:0 0 10px}.tkX .tH b{flex:1;min-width:0;font-size:14px;color:#17201a}.tkX .tH .ty{display:inline-block;font-size:11.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#5b6660;margin-right:2px}
.tkX .tH button{width:28px;height:28px;flex:none;border:0;border-radius:50%;background:#f2f4f2;color:#5b6660;cursor:pointer;display:grid;place-items:center;padding:0}.tkX .tH button:hover{background:#e6e9e6;color:#17201a}
.tkX .tm{margin:-4px 0 10px;color:#5b6660;font-size:13px;line-height:1.45}
.tkX .tR{display:grid;grid-template-columns:56px minmax(0,1fr) auto;gap:12px;align-items:center}
.tkX .tI{width:56px;height:56px;border-radius:10px;border:1px solid #eceeec;background:#f7f8f6;object-fit:contain;display:block}.tkX .tI.yok{display:block;background:#f2f4f2 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 24 24' fill='none' stroke='%23a3aca6' stroke-width='1.6'%3E%3Crect x='3' y='3' width='18' height='18' rx='3'/%3E%3Ccircle cx='9' cy='9' r='2'/%3E%3Cpath d='m21 15-5-5L5 21'/%3E%3C/svg%3E") center/22px no-repeat}
.tkX .tA{font-size:13.5px;line-height:1.35;color:#17201a;overflow:hidden}
.tkX .tF{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px;margin-top:3px}.tkX .tF b{font-size:14.5px;color:#17201a}.tkX .tF s{font-size:12.5px;color:#98a29c}.tkX .tF i{font-style:normal;font-size:11.5px;font-weight:700;color:#1d6b34;background:#eaf5ee;border-radius:6px;padding:1px 6px}
.tkX .tE{height:36px;border:1.5px solid var(--g,#1f6b3a);background:var(--g,#1f6b3a);color:#fff;border-radius:10px;padding:0 14px;font:inherit;font-weight:700;font-size:13.5px;cursor:pointer;white-space:nowrap}.tkX .tE:hover{filter:brightness(1.08)}.tkX .tE.o{background:#fff;color:var(--g,#1f6b3a)}
.tkX select{margin-top:10px;width:100%;height:38px;border:1px solid var(--line,#e2e6e3);border-radius:9px;padding:0 10px;font:inherit;font-size:13.5px;background:#fff}
.tkX .tS{display:flex;align-items:center;gap:5px;margin-top:10px;font-size:12px;color:#5b6660}.tkX .tS b{font-variant-numeric:tabular-nums;color:#17201a}
.tkX .tOk{display:inline-flex;align-items:center;gap:5px;font-size:13px;font-weight:700;color:#1d6b34}
@media(max-width:520px){.tkX{padding:12px 14px}.tkX .tR{grid-template-columns:48px minmax(0,1fr) auto}.tkX .tI{width:48px;height:48px}}
</style>
<script>/* CAPRAZ */
(function(){
  var SS=function(k,v){try{if(v===undefined)return sessionStorage.getItem(k);if(v===null)sessionStorage.removeItem(k);else sessionStorage.setItem(k,v)}catch(e){return null}};
  var tl=function(n){return (+n||0).toLocaleString('tr-TR',{style:'currency',currency:'TRY'})},es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var bilgi=function(){try{return JSON.parse(SS('teTeklif')||'null')}catch(e){return null}};
  var olay=function(id,o){try{fetch('/api/teklif',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:id,olay:o}),keepalive:true})}catch(e){}};
  var yenile=function(){try{if(typeof tutar==='function')tutar()}catch(e){}};
  // Teklif indirimi özet ve toplamda (kabul edilmiş ve ürün sepette ise; 1 adet)
  var fyH=function(t,f,e){var b=t.fiyat==='satis'&&e>f?e:f,y=t.oranTur==='tutar'?b-t.oran:b*(100-t.oran)/100;return Math.round(Math.max(0,Math.min(f,y))*100)/100};
  var tInd=function(){var b=bilgi();if(!b||typeof SEPET==='undefined')return 0;var x=SEPET.find(function(y){return y[0]===b.anahtar});if(!x||!URUN[b.anahtar])return 0;var f=URUN[b.anahtar][2];return Math.round((f-fyH(b,f,b.eski))*100)/100};
  window.teTeklifVeri=function(){var b=bilgi();return b&&tInd()>0?{id:b.id,tid:b.tid||0}:null};
  var kur=function(){var eski=window.teIndHesap;window.teIndHesap=function(top){var d=eski?eski(top):0,t=tInd(),r=document.getElementById('indT');if(r){r.style.display=t?'':'none';var z=r.querySelector('.oTek');if(z)z.textContent='−'+tl(t)}return d+t};
    var k=document.getElementById('indK');if(k&&!document.getElementById('indT'))k.insertAdjacentHTML('beforebegin','<div class="r" id="indT" style="display:none"><span>Teklif indirimi</span><span class="oTek"></span></div>');yenile()};
  var gorsel=function(u){return u?'<img class="tI" src="'+es(u)+'" alt="" loading="lazy">':'<span class="tI yok"></span>'};
  window.teYok=function(m){var y=document.createElement('span');y.className='tI yok';m.replaceWith(y)};
  window.teGorselYedek=function(k){if(k)k.querySelectorAll('img.tI').forEach(function(m){if(m.complete&&m.src&&!m.naturalWidth)teYok(m)})};
  document.addEventListener('error',function(e){var m=e.target;if(m&&m.tagName==='IMG'&&m.classList.contains('tI'))teYok(m)},true);
  var KAPAT='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',SAAT='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',TIK='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  var goster=function(t){
    var u=t.urun,son=+SS('teTeklifG:'+t.id);if(!son){son=Date.now()+(t.sure||600)*60000;SS('teTeklifG:'+t.id,String(son));olay(t.id,'g')}if(t.sure&&Date.now()>son)return;
    var yer=document.querySelector('.osum .obox.items')||document.querySelector('.osum .obox');if(!yer)return;
    var sec=u.secenekler,ilk=sec[0],fy=function(v){return fyH(t,v.fiyat,v.eski)},etk=t.oranTur==='tutar'?tl(t.oran)+' İndirim':'%'+es(t.oran)+' İndirim';
    var h='<section id="tkTeklif" class="tkX" aria-label="Siparişinize ekleyebileceğiniz ürün"><div class="tH"><b><span class="ty">Öneri</span> '+es(t.baslik||'Siparişinize ekleyin')+'</b><button type="button" id="tkRed" aria-label="Öneriyi kapat">'+KAPAT+'</button></div>'+(t.metin?'<p class="tm">'+es(t.metin)+'</p>':'')+(t.kaynak?'<p class="tm">Sepetinizdeki '+es(t.kaynak.ad)+' yerine</p>':'')
      +'<div class="tR">'+gorsel(u.img)+'<div style="min-width:0"><span class="tA">'+es(u.ad)+'</span><div class="tF"><b id="tkY">'+tl(fy(ilk))+'</b><s id="tkE">'+tl(ilk.fiyat)+'</s><i>'+(t.oranTur==='tutar'?'−'+tl(t.oran):'%'+es(t.oran))+'</i></div></div><span id="tkSag"><button type="button" class="tE" id="tkKab">Ekle</button></span></div>'
      +(u.tek?'':'<select id="tkSec" aria-label="Seçenek">'+sec.map(function(v,i){return '<option value="'+i+'">'+es(v.ad)+'</option>'}).join('')+'</select>')
      +(t.sure?'<div class="tS">'+SAAT+'Bu fiyat <b id="tkSure">--:--</b> boyunca geçerli</div>':'')+'</section>';
    yer.insertAdjacentHTML('afterend',h);var kutu=document.getElementById('tkTeklif');teGorselYedek(kutu);
    var sv=function(){var sl=document.getElementById('tkSec');return sec[sl?+sl.value:0]};
    var sl=document.getElementById('tkSec');if(sl)sl.onchange=function(){var v=sv();document.getElementById('tkE').textContent=tl(v.fiyat);document.getElementById('tkY').textContent=tl(fy(v))};
    var sayac=!t.sure?0:setInterval(function(){var k=Math.max(0,son-Date.now()),m=Math.floor(k/60000),s=Math.floor(k/1000)%60;var e=document.getElementById('tkSure');if(e)e.textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');if(!k){clearInterval(sayac);if(kutu&&!kutu.classList.contains('ok'))kutu.remove()}},500);
    document.getElementById('tkRed').onclick=function(){SS('teTeklifR:'+t.id,'1');olay(t.id,'r');clearInterval(sayac);kutu.remove()};
    document.getElementById('tkKab').onclick=function(){var v=sv(),anahtar=u.slug+(v.ad?'|'+v.ad:'');
      if(typeof SEPET==='undefined'||typeof URUN==='undefined')return;
      if(!URUN[anahtar])try{Object.defineProperty(URUN,anahtar,{value:[u.ad+(v.ad?' – '+v.ad:''),'',v.fiyat,null,1,v.img||u.img],enumerable:false,configurable:true})}catch(e){}
      if(t.kaynak){for(var q=SEPET.length-1;q>=0;q--)if(String(SEPET[q][0]).split('|')[0]===t.kaynak.slug)SEPET.splice(q,1)}if(!SEPET.some(function(x){return x[0]===anahtar}))SEPET.push([anahtar,1]);try{if(typeof kaydet==='function')kaydet()}catch(e){}
      SS('teTeklif',JSON.stringify({id:t.id,tid:t.tid||0,anahtar:anahtar,oran:t.oran,oranTur:t.oranTur,fiyat:t.fiyat,eski:v.eski||null}));olay(t.id,'k');clearInterval(sayac);
      kutu.classList.add('ok');document.getElementById('tkSag').innerHTML='<span class="tOk">'+TIK+'Eklendi</span>';var x1=document.getElementById('tkSec');if(x1)x1.disabled=true;var x2=kutu.querySelector('.tS');if(x2)x2.remove();var x3=document.getElementById('tkRed');if(x3)x3.remove();
      ['ciz','cizSepet','sepetCiz'].forEach(function(f){try{if(typeof window[f]==='function')window[f]()}catch(e){}});yenile()};
  };
  document.addEventListener('DOMContentLoaded',function(){
    kur();
    if(typeof SEPET==='undefined'||!SEPET.length)return;var b=bilgi();if(b&&SEPET.some(function(x){return x[0]===b.anahtar}))return; // zaten kabul edilmiş
    var q=SEPET.map(function(x){return x[0]}).join(','),a=0;try{a=typeof ara==='function'?ara():0}catch(e){}
    fetch('/api/teklif?sayfa=odeme&s='+encodeURIComponent(q)+'&ara='+a).then(function(r){return r.json()}).then(function(d){var t=d&&d.teklif;if(!t||SS('teTeklifR:'+t.id))return;goster(t)}).catch(function(){});
  });
})();
</script>"""
# Kampanyalar (otomatik indirim, kampanya kuponu, ücretsiz kargo): ödeme sayfası özetinde gösterilir; hesap sunucuda (/api/kampanya)
KAMPANYA_JS = """
<script>/* KAMPANYA_JS */
(function(){
  window.KMP={indirim:0,kargo:false,satirlar:[]};var imza='',bekle=null;
  var tl=function(n){return (+n||0).toLocaleString('tr-TR',{style:'currency',currency:'TRY'})},es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
  var kod=function(){return window.IND&&IND.kupon&&IND.kupon.kampanya?IND.kupon.kod:''};
  var ep=function(){var e=document.querySelector('[name=eposta]');return e?(e.value||'').trim():''};
  var ciz=function(){var yer=document.getElementById('indK');if(!yer)return;var k=document.getElementById('kmpSat');if(!k){yer.insertAdjacentHTML('beforebegin','<div id="kmpSat"></div>');k=document.getElementById('kmpSat')}
    k.innerHTML=KMP.satirlar.filter(function(x){return x.tutar>0}).map(function(x){return '<div class="r"><span>'+es(x.baslik)+'</span><span>−'+tl(x.tutar)+'</span></div>'}).join('')
;
    var hy=document.getElementById('kmpOneri'),ib=document.querySelector('.osum .obox.items');if(!hy&&ib){ib.insertAdjacentHTML('afterend','<div id="kmpOneri"></div>');hy=document.getElementById('kmpOneri')}
    var gr=function(u){return u?'<img class="tI" src="'+es(u)+'" alt="" loading="lazy">':'<span class="tI yok"></span>'};
    if(hy)hy.innerHTML=(KMP.oneri||[]).map(function(o,i){return '<section class="tkX kmpHd" aria-label="Kampanya hediyesi"><div class="tH"><b><span class="ty">'+(o.oran>=100?'Hediye':'Kampanya')+'</span> '+es(o.kampanya)+'</b></div><div class="tR">'+gr(o.gorsel)+'<div style="min-width:0"><span class="tA">'+es(o.ad)+(o.secenek?' – '+es(o.secenek):'')+'</span><div class="tF">'+(o.oran>=100?'<b style="color:#1d6b34">Ücretsiz</b><s>'+tl(o.fiyat)+'</s>':'<b>'+tl(Math.round(o.fiyat*(100-o.oran))/100)+'</b><s>'+tl(o.fiyat)+'</s><i>%'+o.oran+'</i>')+'</div></div><button type="button" class="tE o" data-hd="'+i+'">Ekle</button></div></section>'}).join('');
    if(window.teGorselYedek)teGorselYedek(hy);
    (hy||k).querySelectorAll('[data-hd]').forEach(function(b){b.onclick=function(){var o=KMP.oneri[+b.dataset.hd],an=o.urun+(o.secenek?'|'+o.secenek:'');if(typeof URUN!=='undefined'&&!URUN[an])try{Object.defineProperty(URUN,an,{value:[o.ad+(o.secenek?' – '+o.secenek:''),'',o.fiyat,null,1,o.gorsel],enumerable:false,configurable:true})}catch(e){}
      if(!SEPET.some(function(x){return x[0]===an}))SEPET.push([an,1]);try{if(typeof kaydet==='function')kaydet()}catch(e){}['ciz','cizSepet','sepetCiz'].forEach(function(f){try{if(typeof window[f]==='function')window[f]()}catch(e){}});imza='';try{tutar()}catch(e){}}})};
  var sor=function(){if(typeof SEPET==='undefined')return;var L=SEPET.map(function(x){return [x[0],x[1]]}),tk=window.teTeklifVeri?teTeklifVeri():null,s=JSON.stringify([L,ep(),kod(),tk]);if(s===imza)return;imza=s;clearTimeout(bekle);
    bekle=setTimeout(function(){fetch('/api/kampanya',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({kalemler:L,eposta:ep(),kupon:kod(),teklif:tk,kargo:typeof KARGO!=='undefined'?KARGO:0})}).then(function(r){return r.json()}).then(function(d){
      KMP={indirim:+d.indirim||0,kargo:!!d.kargo_bedava,satirlar:d.satirlar||[],oneri:d.hediye_oneri||[]};
      var m=document.getElementById('kupMsj');if(kod()&&m){if(d.kupon_ok){var t=(d.satirlar||[]).find(function(x){return x.kod});m.style.color='var(--g)';m.textContent='✓ '+(t?t.baslik:'Kupon')+' uygulandı.'}else if(d.kupon_hata){m.style.color='#b42318';m.textContent=d.kupon_hata;IND.kupon=null}}
      ciz();esk()}).catch(function(){})},250)};
  var esk=null;
  document.addEventListener('DOMContentLoaded',function(){
    if(typeof tutar!=='function')return;esk=tutar;
    var eskiH=window.teIndHesap;window.teIndHesap=function(top){var d=eskiH?eskiH(top):0,kg=KMP.kargo&&!window.teKgSor&&window.teKgVar?KARGO:0;return d+(+KMP.indirim||0)+kg};
    tutar=function(){esk();if(KMP.kargo){document.querySelectorAll('.oKargo,.kgF').forEach(function(el){el.innerHTML='<span class="free">Ücretsiz</span>'})}sor()};
    esk=(function(f){return function(){f();if(KMP.kargo)document.querySelectorAll('.oKargo,.kgF').forEach(function(el){el.innerHTML='<span class="free">Ücretsiz</span>'})}})(esk);
    document.addEventListener('change',function(e){if(e.target&&e.target.name==='eposta')sor()});
    tutar();
  });
})();
</script>"""

# Oturum izi (sipariş detayındaki "Dönüşüm detayları" için): ilk sayfa, yönlendiren, UTM, gezilen sayfalar, başlangıç zamanı.
# Yalnız bu sekmenin sessionStorage'ında tutulur; dışarı gönderilmez; yalnız sipariş verilirse siparişle sunucuya gider.
OTURUM_JS = """<script>/* OTURUM_JS */(function(){try{var k='teOt',o=JSON.parse(sessionStorage.getItem(k)||'null'),u=location.pathname+location.search,r=document.referrer||'',ic=r&&r.indexOf(location.origin)===0;
if(!o){var q=new URLSearchParams(location.search),m={};['source','medium','campaign','term','content'].forEach(function(x){var v=q.get('utm_'+x);if(v)m[x]=v.slice(0,120)});o={b:Date.now(),ilk:location.href.slice(0,300),ref:ic?'':r.slice(0,300),utm:m,s:[]}}
var L=o.s[o.s.length-1];if(!L||L.u!==u){o.s.push({u:u.slice(0,200),t:Date.now()});o.s=o.s.slice(-40)}sessionStorage.setItem(k,JSON.stringify(o))}catch(e){}})();</script>"""
FAV_ESKI = "try { localStorage.setItem(FAV_K, JSON.stringify(on ? [s, ...L] : L.filter((x) => x !== s))); } catch (err) {}"
# Ürün kişiselleştirmeleri (panel › Ürünler › Tanımlamalar › Kişiselleştirmeler) ve ürün grupları: sitede form, sepet satırı ve ödeme
KIS_HEAD = """<script>/* KIS_HEAD */window.teKisTanimla=function(){try{if(typeof URUN==='undefined')return;var M=JSON.parse(sessionStorage.getItem('teKis')||'{}');for(var k in M){var x=M[k];if(!x||URUN[k]||!URUN[x.b])continue;var b=URUN[x.b],a=b.slice();a[0]=b[0]+' ('+x.o+')';a[2]=Math.round((+b[2]+(+x.e||0))*100)/100;a[3]=null;Object.defineProperty(URUN,k,{value:a,enumerable:false,configurable:true,writable:true})}}catch(e){}};</script>"""
KIS_URUN = r"""<style>.teKis{margin:14px 0 4px;display:grid;gap:12px;border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:14px 14px 12px;background:#fbfcfa}.teKis h3{margin:0;font-size:15.5px}.teKis .kp{font-size:13px;color:#5b6660;margin:-6px 0 0}.teKis .kO{display:grid;gap:6px}.teKis .kO>b{font-size:14px}.teKis .kO>b i{color:#b42318;font-style:normal}.teKis .kO small{color:#5b6660;font-size:12.5px}
.teKis select,.teKis input[type=text],.teKis input[type=date],.teKis textarea{width:100%;box-sizing:border-box;border:1.5px solid #dfe3de;border-radius:10px;padding:0 12px;height:44px;font:inherit;font-size:14.5px;background:#fff}.teKis textarea{height:auto;padding:10px 12px;min-height:84px;resize:vertical}
.teKis .kC{display:flex;gap:8px;align-items:center;font-size:14.5px;cursor:pointer}.teKis .kC input{width:20px;height:20px;accent-color:var(--g,#1f6b3a)}.teKis .kR{display:flex;flex-wrap:wrap;gap:8px}.teKis .kR button{display:inline-flex;gap:6px;align-items:center;border:1.5px solid #dfe3de;background:#fff;border-radius:999px;padding:6px 12px;font:inherit;font-size:13.5px;cursor:pointer}.teKis .kR button.on{border-color:var(--g,#1f6b3a);background:#eef7f0;font-weight:600}.teKis .kR i{width:16px;height:16px;border-radius:50%;border:1px solid rgba(0,0,0,.15)}
.teKis .kT{display:flex;justify-content:space-between;font-weight:700;font-size:14.5px;border-top:1px dashed #dfe3de;padding-top:10px}.teKis .kH{color:#b42318;font-size:13px;min-height:0}.teKis [hidden]{display:none!important}
.teGrp{margin:10px 0 2px}.teGrp b{display:block;font-size:13.5px;margin-bottom:6px}.teGrp div{display:flex;flex-wrap:wrap;gap:8px}.teGrp a{display:inline-flex;gap:6px;align-items:center;border:1.5px solid #dfe3de;border-radius:10px;padding:5px 10px;font-size:13.5px;text-decoration:none;color:inherit;background:#fff}.teGrp a.on{border-color:var(--g,#1f6b3a);font-weight:700}.teGrp img{width:28px;height:28px;border-radius:6px;object-fit:cover}.teGrp i{width:16px;height:16px;border-radius:50%;border:1px solid rgba(0,0,0,.15)}</style>
<script>/* KIS_URUN */(function(){var sl=String(new URLSearchParams(location.search).get('u')||decodeURIComponent(location.pathname.slice(1))).split('|')[0],c=(window.CANLI||{})[sl]||{},K=c.kis,es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(z){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]})},tl=function(n){return (+n||0).toLocaleString('tr-TR',{style:'currency',currency:'TRY'})};
var S={},yer=function(){return document.querySelector('.buy .vary')||document.querySelector('.buy .price')};
var gor=function(o){if(!o.kosul)return true;var k=S[o.kosul.secenek];if(k==null||k===false||k===''||(Array.isArray(k)&&!k.length))return false;if(!o.kosul.deger)return true;return Array.isArray(k)?k.indexOf(o.kosul.deger)>=0:String(k)===o.kosul.deger};
var ek=function(){var t=0;K.secenekler.forEach(function(o){if(!gor(o))return;var d=S[o.id];if(d==null||d===''||d===false)return;if(o.tur==='evet')t+=o.fiyat;else if(o.tur==='secim'||o.tur==='renk'){var v=o.degerler.filter(function(y){return y.ad===d})[0];if(v)t+=v.fiyat}else if(o.tur==='coklu')(d||[]).forEach(function(a){var v=o.degerler.filter(function(y){return y.ad===a})[0];if(v)t+=v.fiyat})});return Math.round(t*100)/100};
var fy=function(f){return f>0?' (+'+tl(f)+')':''};
var ciz=function(){var w=document.getElementById('teKis');if(!w)return;K.secenekler.forEach(function(o){var e=w.querySelector('[data-o="'+o.id+'"]');if(e){var g=gor(o);e.hidden=!g;if(!g)delete S[o.id]}});var e=ek(),t=document.getElementById('teKisT');t.hidden=!e;t.innerHTML='<span>Kişiselleştirme</span><span>+'+tl(e)+'</span>'};
var kur=function(){if(!K||!K.secenekler||!K.secenekler.length||document.getElementById('teKis'))return;var y=yer();if(!y)return;
 var h='<div class="teKis" id="teKis"><h3>Ürünü kişiselleştirin</h3>'+(K.aciklama?'<p class="kp">'+es(K.aciklama)+'</p>':'')+K.secenekler.map(function(o){var b='<b>'+es(o.baslik)+(o.zorunlu?' <i>*</i>':'')+'</b>',a=o.aciklama?'<small>'+es(o.aciklama)+'</small>':'';
  if(o.tur==='evet')return '<div class="kO" data-o="'+o.id+'"><label class="kC"><input type="checkbox" data-k="'+o.id+'"> '+es(o.baslik)+fy(o.fiyat)+(o.zorunlu?' <i style="color:#b42318;font-style:normal">*</i>':'')+'</label>'+a+'</div>';
  if(o.tur==='secim')return '<div class="kO" data-o="'+o.id+'">'+b+a+'<select data-k="'+o.id+'"><option value="">Seçiniz</option>'+o.degerler.map(function(d){return '<option value="'+es(d.ad)+'">'+es(d.ad)+fy(d.fiyat)+'</option>'}).join('')+'</select></div>';
  if(o.tur==='coklu'||o.tur==='renk')return '<div class="kO" data-o="'+o.id+'">'+b+a+'<div class="kR" data-k="'+o.id+'" data-t="'+o.tur+'">'+o.degerler.map(function(d){return '<button type="button" data-v="'+es(d.ad)+'">'+(d.renk?'<i style="background:'+es(d.renk)+'"></i>':'')+es(d.ad)+fy(d.fiyat)+'</button>'}).join('')+'</div>'+(o.tur==='coklu'&&(o.min||o.max)?'<small>'+(o.min?'En az '+o.min:'')+(o.min&&o.max?', ':'')+(o.max?'en çok '+o.max:'')+' seçim</small>':'')+'</div>';
  if(o.tur==='tarih')return '<div class="kO" data-o="'+o.id+'">'+b+a+'<input type="date" data-k="'+o.id+'" min="'+new Date().toISOString().slice(0,10)+'"></div>';
  if(o.tur==='paragraf')return '<div class="kO" data-o="'+o.id+'">'+b+a+'<textarea data-k="'+o.id+'" maxlength="'+(o.uzunluk||1000)+'"></textarea></div>';
  return '<div class="kO" data-o="'+o.id+'">'+b+a+'<input type="text" data-k="'+o.id+'" maxlength="'+(o.uzunluk||200)+'"></div>'}).join('')+'<div class="kT" id="teKisT" hidden></div><div class="kH" id="teKisH"></div></div>';
 y.insertAdjacentHTML('afterend',h);var w=document.getElementById('teKis');if(sl==='kendi-toprak-karisimini-olustur')w.insertAdjacentHTML('beforebegin','<div class="options-main"></div>');/* Ürün Bul: Bilge Bey karışım kartı buraya (widget ikas yapısını arar) */
 w.addEventListener('change',function(e){var k=e.target.dataset.k;if(!k)return;S[k]=e.target.type==='checkbox'?e.target.checked:e.target.value;ciz()});w.addEventListener('input',function(e){var k=e.target.dataset.k;if(k&&e.target.type!=='checkbox'&&e.target.tagName!=='SELECT')S[k]=e.target.value});
 w.addEventListener('click',function(e){var b=e.target.closest('.kR button');if(!b)return;var r=b.parentNode,k=r.dataset.k,o=K.secenekler.filter(function(x){return x.id===k})[0];if(r.dataset.t==='renk'){r.querySelectorAll('button').forEach(function(x){x.classList.toggle('on',x===b&&!x.classList.contains('on'))});var on=r.querySelector('.on');S[k]=on?on.dataset.v:''}else{if(!b.classList.contains('on')&&o.max&&r.querySelectorAll('.on').length>=o.max){document.getElementById('teKisH').textContent='“'+o.baslik+'” için en çok '+o.max+' seçim yapabilirsiniz.';return}b.classList.toggle('on');S[k]=[].map.call(r.querySelectorAll('.on'),function(x){return x.dataset.v})}document.getElementById('teKisH').textContent='';ciz()});ciz()};
window.teKisAnahtar=function(s){if(!K||!document.getElementById('teKis')||String(s).split('|')[0]!==sl)return s;var h=document.getElementById('teKisH');h.textContent='';var sat=[];
 for(var i=0;i<K.secenekler.length;i++){var o=K.secenekler[i];if(!gor(o))continue;var d=S[o.id],bos=d==null||d===''||d===false||(Array.isArray(d)&&!d.length);if(bos){if(o.zorunlu){h.textContent='“'+o.baslik+'” alanını doldurun.';document.getElementById('teKis').scrollIntoView({behavior:'smooth',block:'center'});return null}continue}
  if(o.tur==='coklu'&&o.min&&d.length<o.min){h.textContent='“'+o.baslik+'”: en az '+o.min+' seçim yapın.';return null}
  sat.push(o.baslik+': '+(o.tur==='evet'?'Evet':Array.isArray(d)?d.join(', '):o.tur==='tarih'?String(d).split('-').reverse().join('.'):String(d)))}
 if(K.enAz&&K.secenekler.filter(function(o){return o.tur==='evet'&&gor(o)&&S[o.id]===true}).length<K.enAz){h.textContent=K.enAz>1?'En az '+K.enAz+' seçim yapın.':'En az bir seçim yapın.';document.getElementById('teKis').scrollIntoView({behavior:'smooth',block:'center'});return null}
 if(!sat.length)return s;var sec={};for(var k in S)if(S[k]!=null&&S[k]!==''&&S[k]!==false)sec[k]=S[k];var j=JSON.stringify(sec),z=0;for(i=0;i<j.length;i++){z=(z*31+j.charCodeAt(i))|0}var key=s+'~'+(z>>>0).toString(36);
 try{var M=JSON.parse(sessionStorage.getItem('teKis')||'{}');M[key]={b:s,e:ek(),o:sat.join('; ').slice(0,300),secim:sec};sessionStorage.setItem('teKis',JSON.stringify(M))}catch(e){}window.teKisTanimla&&teKisTanimla();return key};
var grup=function(){var g=c.grp;if(!g||!g.u||g.u.length<2||document.querySelector('.teGrp'))return;var y=document.querySelector('.buy');if(!y)return;y.insertAdjacentHTML('beforebegin','<div class="teGrp"><b>'+es(g.b)+'</b><div>'+g.u.map(function(x){return '<a href="/'+es(x[0])+'" class="'+(x[0]===sl?'on':'')+'">'+(x[3]?'<i style="background:'+es(x[3])+'"></i>':x[2]?'<img src="'+es(x[2])+'" alt="" loading="lazy">':'')+es(x[1])+'</a>'}).join('')+'</div></div>')};
addEventListener('DOMContentLoaded',function(){setTimeout(function(){try{kur();grup()}catch(e){}},50)})})();</script>"""
def oturum_izle(h):
    if '/* KIS_HEAD */' not in h and '</head>' in h: h = h.replace('</head>', KIS_HEAD + '</head>', 1)
    h = h.replace("let SEPET = []; try { SEPET = ", "try { window.teKisTanimla && teKisTanimla(); } catch (e) {} let SEPET = []; try { SEPET = ", 1)
    h = h.replace("function sepeteKoy(s, n, sessiz) {\n", "function sepeteKoy(s, n, sessiz) {\n  if (window.teKisAnahtar) { s = teKisAnahtar(s); if (!s) return; } /* KIS */\n", 1)
    h = h.replace("b.addEventListener('click', () => { const s = window.SECILI || ", "b.addEventListener('click', () => { let s = window.SECILI || ", 1)
    h = h.replace("n = Math.max(1, +q.value || 1); if (!URUN[s][4])", "n = Math.max(1, +q.value || 1); window.teKisRed = false; if (window.teKisAnahtar) { s = teKisAnahtar(s); if (!s) { window.teKisRed = true; return; } } if (!URUN[s][4])", 1)
    h = h.replace("add2').click(); location.href = '/odeme';", "add2').click(); if (window.teKisRed) return; location.href = '/odeme';", 1)
    if 'id="rich"' in h and '/* KIS_URUN */' not in h and '<div class="buy">' in h: h = h.replace('</body>', KIS_URUN + '</body>', 1)
    # favori sayacı (Raporlar › Favori ürünler): ekleme/çıkarma sunucuya bildirilir (kişisel veri yok)
    if FAV_ESKI in h and '/api/fav' not in h: h = h.replace(FAV_ESKI, FAV_ESKI + " try { navigator.sendBeacon('/api/fav', JSON.stringify({ s: s, on: !!on })); } catch (err) {}", 1)
    # iOS Safari 16px altındaki giriş kutusuna dokunulunca sayfayı yakınlaştırır: telefonda en az 16px
    if '</head>' in h and 'id="girisBoyut"' not in h: h = h.replace('</head>', '<style id="girisBoyut">@media (max-width:860px){input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]),select,textarea{font-size:16px!important}}</style></head>', 1)
    return h.replace('</head>', OTURUM_JS + '</head>', 1) if '</head>' in h and 'OTURUM_JS' not in h else h

# Kampanya teklifleri: ürün sayfasında (koşula uyan ürün) ve havale/EFT sipariş sonrası ekranında (/teklif.js)
TEKLIF_SAYFA_JS = {
 'tohumexpress-urun.html': """<style>.teOz{margin:18px 0 0;border:1px solid var(--line,#e5e7eb);border-radius:14px;overflow:hidden}.teOz h3{margin:0;padding:12px 16px;font-size:16px;background:#f6f8f4}.teOz table{width:100%;border-collapse:collapse;font-size:14.5px}.teOz td{padding:10px 16px;border-top:1px solid var(--line,#e5e7eb);vertical-align:top}.teOz td:first-child{color:#5b6660;width:42%}.teBf{display:block;font-size:13px;color:#5b6660;font-weight:500;margin-top:2px}</style>
<script>/* URUN_EK: özellikler tablosu ve birim fiyat (panel › Ürünler › Tanımlamalar) */addEventListener('DOMContentLoaded',function(){try{var s=String(new URLSearchParams(location.search).get('u')||decodeURIComponent(location.pathname.slice(1))).split('|')[0],c=(window.CANLI||{})[s];if(!c)return;
var es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(z){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]})};
if(c.oz&&c.oz.length){var r=document.getElementById('rich');if(r){var d=document.createElement('div');d.className='teOz';d.innerHTML='<h3>Ürün özellikleri</h3><table>'+c.oz.map(function(x){return '<tr><td>'+es(x[0])+'</td><td>'+es(x[1])+'</td></tr>'}).join('')+'</table>';r.parentNode.insertBefore(d,r.nextSibling)}}
if(c.bf){var pr=document.querySelector('.buy .price');if(!pr)return;var ciz=function(){var o=pr.querySelector('.teBf');var v=document.getElementById('vSec'),ad=v?v.textContent.trim():'',m=c.bf.m[ad]||c.bf.m['']||(Object.keys(c.bf.m).length===1?c.bf.m[Object.keys(c.bf.m)[0]]:0);var t=(pr.childNodes[0]&&pr.childNodes[0].textContent)||pr.textContent,f=parseFloat(String(t).replace(/[^\d,.]/g,'').replace(/\./g,'').replace(',','.'));
 var h=m&&f?'('+(f/m).toLocaleString('tr-TR',{style:'currency',currency:'TRY',maximumFractionDigits:2})+' / '+es(c.bf.k)+')':'';if(o){if(o.textContent!==h)o.textContent=h}else if(h)pr.insertAdjacentHTML('beforeend','<span class="teBf">'+h+'</span>')};ciz();new MutationObserver(function(){ciz()}).observe(pr,{childList:true,subtree:true});var vs=document.getElementById('vSec');if(vs)new MutationObserver(ciz).observe(vs,{childList:true,characterData:true,subtree:true})}}catch(e){}});</script>
<script src="/teklif.js" defer></script><script>/* TEKLIF_SAYFA */addEventListener('load',function(){try{var u=new URLSearchParams(location.search).get('u')||decodeURIComponent(location.pathname.slice(1));u=String(u).split('|')[0];var y=document.getElementById('ship');if(!y||!window.teTeklifGoster)return;var d=document.createElement('div');y.parentNode.insertBefore(d,y.nextSibling);var s=(typeof SEPET!=='undefined'?SEPET:[]),a=0;try{a=s.reduce(function(t,x){return t+URUN[x[0]][2]*x[1]},0)}catch(e){}teTeklifGoster('urun',d,s.map(function(x){return String(x[0]).split('|')[0]}),a,u)}catch(e){}});</script>""",
 'tohumexpress-odeme.html': """<script>/* SEPET_LINKI_KUPON */addEventListener('load',function(){try{var k=sessionStorage.getItem('teKuponOn');if(!k)return;sessionStorage.removeItem('teKuponOn');var i=document.getElementById('kupKod'),b=document.getElementById('kupUy');if(i&&b&&!i.value){i.value=k;setTimeout(function(){b.click()},600)}}catch(e){}});</script><script src="/teklif.js" defer></script><script>/* TEKLIF_SAYFA */(function(){var son=null,bitti=false;setInterval(function(){try{if(typeof SEPET!=='undefined'&&SEPET.length)son={s:SEPET.map(function(x){return String(x[0]).split('|')[0]}),a:SEPET.reduce(function(t,x){return t+URUN[x[0]][2]*x[1]},0)}}catch(e){}
 var h=document.querySelector('main h1');if(!bitti&&son&&h&&/Siparişiniz alındı/.test(h.textContent)&&window.teTeklifGoster){bitti=true;var d=document.createElement('div');h.parentNode.appendChild(d);teTeklifGoster('sonra',d,son.s,son.a)}},700)})();</script>""",
}
def teklif_sayfa(h, f):
    k = TEKLIF_SAYFA_JS.get(f)
    return h.replace('</body>', k + '</body>', 1) if k and 'TEKLIF_SAYFA' not in h else h

def capraz_odeme(h, f):
    if f != 'tohumexpress-odeme.html' or "  const veri = { kupon:" not in h: return h
    h = h.replace("  const veri = { kupon:", "  const veri = { cerez: (() => { try { return localStorage.getItem('te_cerez'); } catch (e) { return null; } })(), kisisel: (() => { try { const M = JSON.parse(sessionStorage.getItem('teKis') || '{}'), o = {}; SEPET.forEach((x) => { if (M[x[0]]) o[x[0]] = M[x[0]]; }); return o; } catch (e) { return {}; } })(), kurtar: (() => { try { return sessionStorage.getItem('teKurtar') || ''; } catch (e) { return ''; } })(), oturum: (() => { try { return JSON.parse(sessionStorage.getItem('teOt') || 'null'); } catch (e) { return null; } })(), teklif: (window.teTeklifVeri ? window.teTeklifVeri() : null), kupon:", 1)
    return h.replace('</body>', CAPRAZ_JS + KAMPANYA_JS + '</body>', 1)

def kart_odeme(h, f):
    if f != 'tohumexpress-odeme.html': return h
    h = h.replace("  /* SIPARIS_KAYIT: sipariş sunucuya kaydedilir */", "  if (!$('input[name=od]:checked')) { const pb0 = $('#paybox'); if (pb0) { pb0.style.outline = '2px solid #b42318'; pb0.scrollIntoView({ behavior: 'smooth', block: 'center' }); let m0 = $('#odSecMsj'); if (!m0) { m0 = document.createElement('p'); m0.id = 'odSecMsj'; m0.style.cssText = 'color:#b42318;font-weight:700;margin:8px 0 0'; pb0.after(m0); } m0.textContent = 'Lütfen ödeme yöntemini seçin: Havale/EFT ya da kredi/banka kartı.'; $$('input[name=od]').forEach((r) => r.addEventListener('change', () => { pb0.style.outline = ''; m0.textContent = ''; }, { once: true })); } return; }\n  if (!eft && window.teKartAl) { window.__kart = window.teKartAl(); if (!window.__kart) return; }\n  /* SIPARIS_KAYIT: sipariş sunucuya kaydedilir */", 1)
    h = h.replace("  const veri = { odeme: eft ? 'eft' : 'kart',", "  const veri = { sid: (() => { try { return sessionStorage.getItem('teSid') || ''; } catch (e) { return ''; } })(), odeme: eft ? 'eft' : 'kart',", 1).replace('</body>', SEPET_IZ_JS + '</body>', 1)
    a = "  try { sessionStorage.setItem('teSepet', '[]'); } catch (e) {}\n  const kopya ="
    if a not in h: a = a.replace('sessionStorage', 'localStorage')  # pompa sitesinde sepet localStorage'da
    if a not in h: raise SystemExit('kart_odeme: ödeme sayfasında beklenen satır yok (' + f + ')')
    h = h.replace(a, "  if (!eft && window.teKartOde) { $('#payBtn').textContent = 'Bankaya yönlendiriliyor…'; try { await window.teKartOde(no, '', window.__kart || null); window.__kart = null; } catch (err) { $('#payBtn').disabled = false; alert(err.message + ' Siparişiniz ' + no + ' numarasıyla kaydedildi; Siparişlerim sayfasından tekrar ödeme yapabilir ya da bizi arayabilirsiniz.'); } return; }\n" + a, 1)
    h = h.replace("  $('#payTx').textContent = (($('input[name=od]:checked') || {}).value === 'eft') ? 'Siparişi oluştur · ' + para(g) : para(g) + ' öde';",
                  "  { const od = ($('input[name=od]:checked') || {}).value; $('#payTx').textContent = !od ? 'Ödeme yöntemini seçin' : od === 'eft' ? 'Siparişi oluştur · ' + para(g) : para(g) + ' öde'; }", 1)
    return h.replace('</body>', KART_JS + ODEME_PRO + ODEME_YENI_JS + '</body>', 1)

def marka_yorum(h):
    return h.replace('</body>', MARKA_YORUM + '</body>', 1) if 'QM = (QS.get(' in h else h

def _matbaa():  # Tema havuzu: Matbaa ve Promosyon şablon seti (/~matbaa/…)
    import importlib.util as _iu
    sp = _iu.spec_from_file_location('matbaa_sablon', os.path.join(KOK, 'scripts', 'matbaa-sablon.py')); m = _iu.module_from_spec(sp); sp.loader.exec_module(m)
    return m.dosyalar()

def _petshop():  # Tema havuzu: Pet Shop şablon seti (/~petshop/…)
    import importlib.util as _iu
    sp = _iu.spec_from_file_location('petshop_sablon', os.path.join(KOK, 'scripts', 'petshop-sablon.py')); m = _iu.module_from_spec(sp); sp.loader.exec_module(m)
    return m.dosyalar()

def _giyim():  # Tema havuzu: Giyim şablon seti (/~giyim/…)
    import importlib.util as _iu
    sp = _iu.spec_from_file_location('giyim_sablon', os.path.join(KOK, 'scripts', 'giyim-sablon.py')); m = _iu.module_from_spec(sp); sp.loader.exec_module(m)
    return m.dosyalar()

def _platform():  # Tema havuzu: İş Makinesi Kiralama şablon seti (/~platform/…; talep toplama, sepet/ödeme yok)
    import importlib.util as _iu
    sp = _iu.spec_from_file_location('platform_sablon', os.path.join(KOK, 'scripts', 'platform-sablon.py')); m = _iu.module_from_spec(sp); sp.loader.exec_module(m)
    return m.dosyalar()

def _market():  # Tema havuzu: Market şablon seti (/~market/…)
    import importlib.util as _iu
    sp = _iu.spec_from_file_location('market_sablon', os.path.join(KOK, 'scripts', 'market-sablon.py')); m = _iu.module_from_spec(sp); sp.loader.exec_module(m)
    return m.dosyalar()

# Tema demolarının (matbaa, petshop, giyim, market, platform) ikili görselleri Worker paketine gömülmez: yayın sırasında sitenin KV'sine
# 'tema-gorsel:<sha>' anahtarıyla yazılır (Cloudflare REST bulk API); paket 10 MB gzip sınırına sayılmaz. F'de yerine
# [tür, 2, '<sha>'] işareti kalır: F[yol] varlık denetimleri aynı çalışır, worker içeriği env.SIPARIS'ten verir.
# (Workers Static Assets denendi; yükleme oturumu bu ortamın vekil sunucusundan geçemiyor.)
def tema_dosyalari():
    T = {}
    for fn in (_matbaa, _petshop, _giyim, _market, _platform): T.update(fn())
    return T
def tema_gorsel_ayir(F, T, taban, kv):
    if kv is None: return 0, 0
    n = b = 0
    for k, v in T.items():
        if k in taban or F.get(k) is not v or v[1] != 1 or not str(v[0]).startswith('image/'): continue
        veri = base64.b64decode(v[2]); sha = hashlib.sha256(veri).hexdigest()[:24]
        kv['tema-gorsel:' + sha] = v[2]; F[k] = [v[0], 2, sha]; n += 1; b += len(veri)
    print('tema görselleri KV için ayrıldı:', n, 'dosya,', b // 1024, 'KB')
    return n, b
# Hız (9 Aralık 2026): paket 28 MB'a çıkmıştı; her yeni Worker örneği bunu okuyup ayrıştırırken istekler 1–2 sn bekliyordu
# (menü görselleri, Ürün Bul). Sık kullanılmayan büyük dosyalar pakete gömülmez, KV'ye yazılır:
#  - sitenin kendi görselleri → [tür, 2, sha] ('tema-gorsel:<sha>'; worker KV'den verir, kenar önbelleğinde tutar)
#  - tema demolarının metin dosyaları (tema başına bir paket) ve yönetim paneli → [tür, 3, '<paket anahtarı>']; worker ilk
#    gerektiğinde paketi bir kez okur ve F'yi yerinde doldurur (bkz. worker.js > paketYukle).
def paket_disi_ayir(F, T, taban, kv):
    if kv is None: return
    n = b = 0
    for k, v in list(F.items()):
        if k in taban and v[1] == 1 and str(v[0]).startswith('image/'):
            veri = base64.b64decode(v[2]); sha = hashlib.sha256(veri).hexdigest()[:24]
            kv['tema-gorsel:' + sha] = v[2]; F[k] = [v[0], 2, sha]; n += 1; b += len(veri)
    gruplar = {}
    for k, v in F.items():
        if v[1] != 0: continue
        if k not in taban and k.startswith('/~'): gruplar.setdefault('tema-' + k.split('/')[1][1:], {})[k] = v[2]
        elif k == '/tohumexpress-panel.html': gruplar.setdefault('panel', {})[k] = v[2]
    for ad, d in gruplar.items():
        govde = json.dumps(d, ensure_ascii=False, sort_keys=True).encode('utf-8')
        anahtar = 'site-paket:' + ad + ':' + hashlib.sha256(govde).hexdigest()[:24]
        kv[anahtar] = base64.b64encode(govde).decode()
        for k in d: F[k] = [F[k][0], 3, anahtar]
        b += len(govde)
    print('paket dışı (KV):', n, 'görsel,', len(gruplar), 'metin paketi,', b // 1024, 'KB')
def kv_yukle(kv_id, kv):
    """Tema görsellerini sitenin KV'sine tek bulk istekle yazar (base64). Başarısızsa yayın yapılmaz."""
    import urllib.request
    if not kv: return
    govde = json.dumps([{'key': k, 'value': v, 'base64': True} for k, v in kv.items()]).encode()
    r = urllib.request.Request('https://api.cloudflare.com/client/v4/accounts/%s/storage/kv/namespaces/%s/bulk' % (HESAP, kv_id), data=govde, method='PUT',
                               headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected')})
    j = json.loads(urllib.request.urlopen(r, timeout=120).read())
    if not j.get('success'): sys.exit('Hata: tema görselleri KV\'ye yazılamadı, yayın yapılmadı: %s' % j.get('errors'))
    print('tema görselleri KV\'ye yazıldı:', len(kv), 'anahtar')

def worker_kodu(kv=None):
    if kv is not None:
        for sl, L in serinova_yorum().items():
            kv['yorum-ty:' + sl] = base64.b64encode(json.dumps(L, ensure_ascii=False, separators=(',', ':')).encode('utf-8')).decode()
    U = urunler()
    F = dosyalar(); taban = set(F)
    T = tema_dosyalari(); F.update(T)
    tema_gorsel_ayir(F, T, taban, kv)
    KA = kat_altlar(F)  # paket dışı ayrılmadan önce (panel dahil tüm sayfalardaki bağlantılar)
    paket_disi_ayir(F, T, taban, kv)
    bas = '\n'.join([
        '// --- yayın betiğinin eklediği veriler ---',
        'const YAYIN_SURUM = ' + json.dumps(str(int(__import__('time').time()))) + ';',  # kalkan.js: sayfa kenar önbelleği her yayında yenilenir
        'const F = ' + json.dumps(F, ensure_ascii=False) + ';',
        'const URUNLER = new Set(' + json.dumps(U) + ');',
        'const YONLENDIR = ' + json.dumps(YONLENDIR, ensure_ascii=False) + ';',
        'const KAT_ALTLAR = ' + json.dumps(KA, ensure_ascii=False, separators=(',', ':')) + ';',
        'const GIZLI = new Set(' + json.dumps(GIZLI) + ');',
        'const BASE = ' + json.dumps(temel(), ensure_ascii=False, separators=(',', ':')) + ';',
        'const URUN_PARCA = ' + json.dumps({**yorum_ekle(URUN_PARCA), 'TYS': sorted(serinova_yorum())}, ensure_ascii=False, separators=(',', ':')) + ';',
        'const KAT_METIN = ' + json.dumps(json.load(open(os.path.join(KOK, 'veri/tohumexpress/kategori-metin.json'), encoding='utf-8')), ensure_ascii=False, separators=(',', ':')) + ';',
        'const KAT_SEO = ' + json.dumps(kat_seo(), ensure_ascii=False, separators=(',', ':')) + ';',
        'const BLOG_STATIK = ' + json.dumps([{k: y.get(k) for k in ('slug', 'baslik', 'meta', 'ozet', 'kategori', 'icerik', 'sss')} for y in json.load(open(os.path.join(VERI, 'blog', 'yazilar.json'), encoding='utf-8'))], ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + ';',
        # Toprağını Hazırla: bitkiye özel karışım tablosu (src/tohumexpress/karisim.js > /urunbul/tarif; dosya yoksa boş)
        'const KARISIM_FORMUL = ' + (json.dumps(json.load(open(os.path.join(KOK, 'veri/tohumexpress/karisim-formuller.json'), encoding='utf-8')), ensure_ascii=False, separators=(',', ':')) if os.path.exists(os.path.join(KOK, 'veri/tohumexpress/karisim-formuller.json')) else 'null') + ';',
        'const MARKA_SEO = ' + (json.dumps(json.load(open(os.path.join(KOK, 'veri/tohumexpress/marka-seo.json'), encoding='utf-8')), ensure_ascii=False, separators=(',', ':')) if os.path.exists(os.path.join(KOK, 'veri/tohumexpress/marka-seo.json')) else '{}') + ';',
        'const ALT_METIN = ' + (json.dumps(json.load(open(os.path.join(KOK, 'veri/tohumexpress/alt-kategori-metin.json'), encoding='utf-8')), ensure_ascii=False, separators=(',', ':')) if os.path.exists(os.path.join(KOK, 'veri/tohumexpress/alt-kategori-metin.json')) else '{}') + ';',
        ''])
    w = open(os.path.join(SRC, 'worker.js'), encoding='utf-8').read()
    w = w.replace("from './katalog-api.js'", "from '" + os.path.join(SRC, 'katalog-api.js') + "'").replace("from './siparis-api.js'", "from '" + os.path.join(SRC, 'siparis-api.js') + "'").replace("from './yetki-api.js'", "from '" + os.path.join(SRC, 'yetki-api.js') + "'").replace("from './oturum.js'", "from '" + os.path.join(SRC, 'oturum.js') + "'").replace("from './kargonomi-api.js'", "from '" + os.path.join(SRC, 'kargonomi-api.js') + "'").replace("from './canli.js'", "from '" + os.path.join(SRC, 'canli.js') + "'").replace("from './google.js'", "from '" + os.path.join(SRC, 'google.js') + "'").replace("from './eposta.js'", "from '" + os.path.join(SRC, 'eposta.js') + "'").replace("from './temizlik.js'", "from '" + os.path.join(SRC, 'temizlik.js') + "'").replace("from './blog-api.js'", "from '" + os.path.join(SRC, 'blog-api.js') + "'").replace("from './uye-api.js'", "from '" + os.path.join(SRC, 'uye-api.js') + "'").replace("from './indexnow.js'", "from '" + os.path.join(SRC, 'indexnow.js') + "'").replace("from './hatirlatma.js'", "from '" + os.path.join(SRC, 'hatirlatma.js') + "'").replace("from './gorsel.js'", "from '" + os.path.join(SRC, 'gorsel.js') + "'")
    w = re.sub(r"from '\./([\w/-]+\.js)'", lambda m: "from '" + os.path.join(SRC, m.group(1)) + "'", w)  # kalan tüm yerel modüller (ör. sms.js)
    i = w.index('const KAPALI')
    return w[:i] + bas + w[i:]

# Kalkan (src/tohumexpress/kalkan.js): Cloudflare Rate Limiting bağları; IP başına, veri merkezi genelinde sayılır.
# Sınırlar kalkan.js > BAG ile aynı: DAR 10, ORTA 60, GENIS 600 istek / 60 sn. namespace_id hesapta site başına benzersiz olmalı.
def kalkan_sinirlari(taban):
    return [{'name': ad, 'namespace_id': str(taban + i), 'simple': {'limit': n, 'period': 60}} for i, (ad, n) in enumerate((('KALKAN_DAR', 10), ('KALKAN_ORTA', 60), ('KALKAN_GENIS', 600)))]

def main():
    if len(sys.argv) > 1 and sys.argv[1].startswith('-') and not (len(sys.argv) > 2 and sys.argv[1] == '--yerel'):
        sys.exit('Hata: bilinmeyen ya da eksik seçenek (--yerel <klasör>). Yayın yapılmadı.')
    if len(sys.argv) > 2 and sys.argv[1] == '--yerel':
        kv = {}; open(os.path.join(sys.argv[2], 'worker.mjs'), 'w', encoding='utf-8').write(worker_kodu(kv))
        json.dump([{'key': k, 'value': v, 'base64': True} for k, v in kv.items()], open(os.path.join(sys.argv[2], 'tema-kv.json'), 'w')); print('worker.mjs ve tema-kv.json yazıldı'); return
    d = tempfile.mkdtemp(prefix='tohumexpress-')
    kv = {}; open(os.path.join(d, 'worker.js'), 'w', encoding='utf-8').write(worker_kodu(kv))
    kv_yukle('bbb7fc66714d485d868ba1fcfde25a30', kv)  # önce görseller: yeni worker yayına çıktığında KV'de hazır olsun
    json.dump({'name': 'tohumexpress', 'main': 'worker.js', 'compatibility_date': '2025-09-01', 'workers_dev': False, 'preview_urls': False,
               'kv_namespaces': [{'binding': 'SIPARIS', 'id': 'bbb7fc66714d485d868ba1fcfde25a30'}],
               'ratelimits': kalkan_sinirlari(7101),  # kalkan.js: IP başına sınırlar (veri merkezi genelinde)
               'services': [{'binding': 'BILGE', 'service': 'hasturk-arama'}],  # Bilge Bey: soru bu bağla iletilir (bkz. src/tohumexpress/bilge.js)
               'durable_objects': {'bindings': [{'name': 'CANLI', 'class_name': 'Canli'}, {'name': 'GORSEL', 'class_name': 'Gorsel'}]}, 'triggers': {'crons': ['5 6 * * *', '12 * * * *', '*/5 * * * *']},
               'migrations': [{'tag': 'v1', 'new_sqlite_classes': ['Canli']}, {'tag': 'v2', 'new_sqlite_classes': ['Gorsel']}]},
              open(os.path.join(d, 'wrangler.json'), 'w'))
    print('yayınlanıyor...')
    env = {**os.environ, 'CLOUDFLARE_ACCOUNT_ID': HESAP}
    env.setdefault('CLOUDFLARE_API_TOKEN', 'proxy-injected')
    r = subprocess.run(['npx', '-y', 'wrangler@4', 'deploy'], cwd=d, env=env)
    shutil.rmtree(d, ignore_errors=True)
    sys.exit(r.returncode)

if __name__ == '__main__':
    main()
