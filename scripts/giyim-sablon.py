#!/usr/bin/env python3
# Tema havuzu: "Giyim" şablon seti (Pet Shop ve Matbaa ile aynı mimari: scripts/petshop-sablon.py).
# Ortak altyapı aynen kullanılır: İP yayın hattı (TE taslak sayfaları → üst/alt bilgi, sepet, ödeme, üyelik, yasal sayfalar ve ortak betikler),
# tema renk sistemi (scripts/tema_renk.py), tema düzenleyici, HAVUZ ve demo sunumu (src/tohumexpress/giyim-tema.js).
# Görünüm ve yerleşim giyime özgüdür ve bu betikte kurulur:
#   - üst bilgi: ortada logo, altında büyük harfli bölüm menüsü ve görselli mega menü; ince ve şık yazı (Bodoni Moda + Jost)
#   - ana sayfa: editoryal tanıtım, kampanya şeridi, koleksiyon blokları, kombin önerisi, stil rehberi
#   - kategori: yatay filtre çubuğu (beden, renk yuvarlakları, kumaş, kalıp, boy, yaka, kol, fiyat, indirim), 2/3/4 sütun, hızlı beden ekleme
#   - ürün: dikey galeri + yapışkan satın alma paneli, renk/beden, beden tablosu ve "Bedenimi bul" (Moda ve Beden uygulaması), kombini tamamla
#   - hesabım: sekmeli; siparişler, iade ve değişim, favoriler, beden profili, adresler
# Girdi (veri/giyim/): sablon/veri.py (kategori, örnek ürün, beden tablosu, kombin), sablon/giyim.css, sablon/giyim.js, sablon/blog-demo.json,
#   foto/foto.json + foto/*.webp (yoksa düz yer tutucu). Ürün Bul betiği Pet Shop'un eski adım adım Ürün Bul'unun dondurulmuş kopyasıdır (veri/giyim/sablon/ub-menu.js/.css; Pet Shop'unki ayrı gelişir), metinleri değiştirilerek okunur.
# Çıktı: { '/~giyim/tohumexpress-<sayfa>.html': [tür, 0, html], '/tohumexpress-foto/gy-*.webp|png', '/~giyim/ornek-urunler.json', '/~giyim/blog-demo.json' }
#
#   python3 scripts/giyim-sablon.py --olc     # sayfa boyutlarını yazdırır
import html as H, importlib.util as _iu, io, base64, json, os, re, sys
from urllib.parse import quote

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(KOK, 'veri', 'giyim')
SAB = os.path.join(V, 'sablon')
FOTO = os.path.join(V, 'foto')
SRC = os.path.join(KOK, 'src', 'tohumexpress')
ON = '/~giyim'
ALAN_YER = 'giyim-alan.invalid'
AD_YER = 'Firma Adı'

def _mod(ad, yol):
    sp = _iu.spec_from_file_location(ad, yol); m = _iu.module_from_spec(sp); sp.loader.exec_module(m); return m
VERI = _mod('gy_veri', os.path.join(SAB, 'veri.py'))
TEMA_RENK = _mod('tema_renk_gy', os.path.join(KOK, 'scripts', 'tema_renk.py'))
_oku = lambda *p: open(os.path.join(*p), encoding='utf-8').read()

AGAC = VERI.AGAC
KLINK = lambda a, b=None: '/kategori?k=' + a['slug'] + ('&alt=' + quote(b['ad']) if b else '')
KH = lambda a, b=None: H.escape(KLINK(a, b))
GRUP = [(a['ad'], a['slug'], a.get('kisa', '')) for a in AGAC]

# ---------- fotoğraflar (veri/giyim/foto/foto.json) ----------
FJ = {}
try: FJ = json.load(open(os.path.join(FOTO, 'foto.json'), encoding='utf-8'))
except Exception: FJ = {}
if isinstance(FJ, dict) and isinstance(FJ.get('fotolar'), dict): FJ = FJ['fotolar']
if isinstance(FJ, list): FJ = {x.get('anahtar') or x.get('key') or os.path.splitext(x.get('dosya', ''))[0]: x for x in FJ if isinstance(x, dict)}
def _fdosya(k):
    x = FJ.get(k) if isinstance(FJ, dict) else None
    for ad in ([(x or {}).get('dosya')] if x else []) + [k + '.webp', k + '.jpg', k + '.jpeg', k + '.png']:
        if ad and os.path.exists(os.path.join(FOTO, ad)): return os.path.join(FOTO, ad)
    return None
def foto_var(k): return bool(k and _fdosya(k))
YER = '/tohumexpress-foto/gy-yer.webp'
def foto(k): return '/tohumexpress-foto/gy-' + k + '.webp' if foto_var(k) else YER
def foto_alt(k, vars=''): x = FJ.get(k) if isinstance(FJ, dict) else None; return (x or {}).get('alt') or vars

def gorseller(out):
    """Favicon (sade harf simgesi değil, düz zemin + ince çizgi), düz yer tutucu ve veri/giyim/foto fotoğrafları (gy-<anahtar>.webp; küçültülür)."""
    from PIL import Image, ImageDraw, ImageFont
    for n, s in (('gy-favicon-32.png', 32), ('gy-favicon-180.png', 180), ('gy-favicon-192.png', 192)):
        im = Image.new('RGB', (s, s), (28, 28, 28)); d = ImageDraw.Draw(im); w = max(1, s // 16)
        d.rectangle((s * .3, s * .3, s * .7, s * .7), outline=(246, 243, 239), width=w)
        b = io.BytesIO(); im.save(b, 'PNG'); out['/tohumexpress-foto/' + n] = ['image/png', 1, base64.b64encode(b.getvalue()).decode()]
    im = Image.new('RGB', (600, 800), (240, 236, 231)); d = ImageDraw.Draw(im)  # düz yer tutucu: sıcak gri zemin, küçük yazı
    try: f = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Regular.otf', 22)
    except Exception: f = ImageFont.load_default()
    t = 'Görsel eklenecek'; w = d.textlength(t, font=f); d.text(((600 - w) / 2, 388), t, fill=(150, 142, 132), font=f)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=70); out['/tohumexpress-foto/gy-yer.webp'] = ['image/webp', 1, base64.b64encode(b.getvalue()).decode()]
    anahtar = set(FJ.keys()) if isinstance(FJ, dict) else set()
    anahtar |= {os.path.splitext(x)[0] for x in (os.listdir(FOTO) if os.path.isdir(FOTO) else []) if re.search(r'\.(webp|jpe?g|png)$', x)}
    for k in sorted(anahtar):
        if not re.fullmatch(r'[a-z0-9-]{2,60}', k or ''): continue
        p = _fdosya(k)
        if not p: continue
        # Worker paketine gömülür; TE paketi 10 MB gzip sınırında (market + giyim birlikte), bu yüzden boyut ve kalite sınırlı
        en = 1280 if k.startswith('hero') else 720 if k.startswith('blog') else 640 if k.startswith('koleksiyon') else 560
        im = Image.open(p).convert('RGB')
        if max(im.size) > en: im.thumbnail((en, en), Image.LANCZOS)
        bb = io.BytesIO(); im.save(bb, 'WEBP', quality=60, method=6); veri = bb.getvalue()
        if p.endswith('.webp') and os.path.getsize(p) < len(veri) and max(Image.open(p).size) <= en: veri = open(p, 'rb').read()
        out['/tohumexpress-foto/gy-' + k + '.webp'] = ['image/webp', 1, base64.b64encode(veri).decode()]

# ürün görselleri: her ürüne anlamca uyan fotoğraf (foto.json alt metinlerine göre elle eşlendi); uyan yoksa en yakın kategori/koleksiyon görseli.
# Liste: [ana görsel, üzerine gelince görünen ikinci görsel]
FOTO_ALT = {('kadin', 'Elbise'): ['kat-elbise', 'koleksiyon-kadin'], ('kadin', 'Bluz ve Gömlek'): ['kat-gomlek', 'hero-2'],
            ('kadin', 'Tişört'): ['kat-tisort', 'urun-7'], ('kadin', 'Pantolon ve Jean'): ['kat-pantolon', 'urun-11'],
            ('kadin', 'Etek'): ['koleksiyon-kadin', 'hero-2'], ('kadin', 'Ceket ve Mont'): ['urun-3', 'kat-ceket'],
            ('kadin', 'Triko'): ['kat-triko', 'urun-10'], ('kadin', 'İç Giyim ve Pijama'): ['koleksiyon-kadin', 'urun-7'],
            ('kadin', 'Ayakkabı'): ['kat-ayakkabi', 'hero-3'], ('kadin', 'Çanta'): ['urun-12', 'kat-canta'],
            ('erkek', 'Gömlek'): ['kat-gomlek', 'koleksiyon-erkek'], ('erkek', 'Tişört ve Polo'): ['urun-7', 'kat-tisort'],
            ('erkek', 'Pantolon ve Jean'): ['kat-pantolon', 'koleksiyon-erkek'], ('erkek', 'Ceket ve Mont'): ['urun-5', 'koleksiyon-erkek'],
            ('erkek', 'Triko ve Sweatshirt'): ['kat-triko', 'urun-10'], ('erkek', 'İç Giyim'): ['kat-tisort', 'urun-7'],
            ('erkek', 'Ayakkabı'): ['kat-ayakkabi', 'hero-3'], ('cocuk', 'Çocuk Ayakkabı'): ['urun-2', 'koleksiyon-cocuk'],
            ('aksesuar', 'Çanta'): ['kat-canta', 'urun-12'], ('aksesuar', 'Kemer'): ['blog-3', 'koleksiyon-aksesuar'],
            ('aksesuar', 'Şapka ve Bere'): ['urun-8', 'koleksiyon-aksesuar'], ('aksesuar', 'Atkı ve Şal'): ['urun-4', 'koleksiyon-aksesuar'],
            ('aksesuar', 'Çorap'): ['koleksiyon-aksesuar', 'urun-7'], ('aksesuar', 'Takı'): ['urun-9', 'koleksiyon-aksesuar']}
FOTO_AD = {'Örme Kalem Elbise': ['hero-2', 'kat-elbise'], 'Keten Gömlek Elbise': ['kat-elbise', 'hero-2'], 'Kaşe Uzun Kaban': ['urun-3', 'kat-ceket'], 'Oversize Blazer Ceket': ['urun-6', 'kat-ceket'], 'Kapitone Şişme Mont': ['kat-ceket', 'urun-6'],
           'Örgü Düğmeli Hırka': ['urun-11', 'kat-triko'], 'Yüksek Bel Mom Jean': ['urun-11', 'kat-pantolon'], 'Kalın Taban Sneaker': ['urun-1', 'urun-2'],
           'Beyaz Deri Sneaker': ['urun-1', 'urun-2'], 'Deri Loafer': ['hero-3', 'kat-ayakkabi'], 'Flanel Ekose Gömlek': ['hero-3', 'kat-gomlek'],
           'Yün Karışımlı Kaban': ['urun-5', 'kat-ceket'], 'Mini Çapraz Çanta': ['urun-12', 'kat-canta'], 'Su Geçirmez Çocuk Botu': ['kat-ayakkabi', 'koleksiyon-cocuk'],
           'Örgü Bebek Hırka': ['kat-triko', 'koleksiyon-cocuk'], 'Ribanalı Crop Tişört': ['urun-7', 'kat-tisort'], 'Pike Polo Yaka Tişört': ['kat-tisort', 'urun-7'],
           'Çiçek Desenli Maxi Elbise': ['koleksiyon-kadin', 'kat-elbise'], 'Yarım Fermuarlı Triko': ['urun-10', 'kat-triko']}
KOL_KAT = {'kadin': 'koleksiyon-kadin', 'erkek': 'koleksiyon-erkek', 'cocuk': 'koleksiyon-cocuk', 'aksesuar': 'koleksiyon-aksesuar'}
def foto_sec(alt, i, ad='', kat=''):
    L = FOTO_AD.get(ad) or FOTO_ALT.get((kat, alt)) or [KOL_KAT.get(kat, 'hero-1')]
    if ad not in FOTO_AD and i % 2: L = L[::-1]  # aynı kategoride art arda gelen kartlar farklı görünsün
    L = [k for k in L if foto_var(k)] or [k for k in (KOL_KAT.get(kat), 'hero-1') if k and foto_var(k)]
    return [foto(k) for k in dict.fromkeys(L)] or [YER]

# ---------- renk ----------
# Sakin, şık palet: antrasit siyah (ana), kiremit (vurgu), sıcak kırık beyaz zemin. Tüm sabit renkler tema_renk ile değişkene bağlanır.
RENK = {'--g: #1d6b34': '--g: #1C1C1C', '--g-d: #0f4220': '--g-d: #0F0F0F', '--g-dd: #0a2e16': '--g-dd: #141414', '--g-l: #6fae3c': '--g-l: #6F6A64',
        '--g-s: #eef5e8': '--g-s: #F1EEEA', '--o: #f08a00': '--o: #A2402B', '--o-d: #c86f00': '--o-d: #84321F', '--o-s: #fff3e2': '--o-s: #F8EDE9',
        '--cream: #f5f7f4': '--cream: #F6F3EF', '--sand: #eef1ec': '--sand: #ECE7E1', '--ink: #17201a': '--ink: #1F1D1B',
        '--muted: #5d685f': '--muted: #6F6A64', '--line: #e3e7e1': '--line: #E6E1DA'}
HEX = [('#1f6b3a', '#1C1C1C'), ('#1d6b34', '#1C1C1C'), ('#93ad93', '#B5AEA6'), ('#163a24', '#141414'), ('#f1f3ef', '#F6F3EF'), ('#f0f2ef', '#F3F1EE'),
       ('#eef1ec', '#F3F1EE'), ('#f7f9f6', '#FBFAF8'), ('#384239', '#3B3835'), ('#17201a', '#1F1D1B'), ('#dfe5dc', '#E6E1DA'), ('#dfe3de', '#E6E1DA'),
       ('#dfe4dd', '#E6E1DA'), ('#e4e8e3', '#E6E1DA'), ('#5b6660', '#6F6A64'), ('#6b7a6e', '#7A746D'), ('#5f6b62', '#6F6A64'), ('#cfdcc6', '#D8D3CC'), ('#3b4a3c', '#3B3835'),
       ('#eef7f0', '#F1EEEA'), ('#f3faf5', '#FAF8F5'), ('#f1f4ef', '#F6F3EF'), ('#1f3b2a', '#141414'), ('#e6f1e0', '#EEEAE4'), ('#ffc46b', '#D9A090'),
       ('#0b4a9a', '#1C1C1C'), ('#083a7a', '#0F0F0F'), ('#062a58', '#141414'), ('#eaf1fb', '#F1EEEA'), ('#1f8a3a', '#A2402B'), ('#176b2c', '#84321F'), ('#e8f5ea', '#F8EDE9'),
       ('#f4f7fb', '#F6F3EF'), ('#1f7a3f', '#141414'), ('#eef2f7', '#ECE7E1'), ('#121a26', '#1F1D1B'), ('#e2e7ef', '#E6E1DA'),
       ('rgba(17,32,22,.55)', 'rgba(20,20,20,.55)'), ('rgba(6,30,14,.82)', 'rgba(20,20,20,.82)'), ('rgba(6,30,14,.15)', 'rgba(20,20,20,.15)'), ('rgba(16,40,24,.14)', 'rgba(20,20,20,.14)'),
       ('rgba(16, 40, 22, .12)', 'rgba(20,20,20,.12)'), ('rgba(15,66,32,.16)', 'rgba(20,20,20,.16)'), ('rgba(15,66,32,.07)', 'rgba(20,20,20,.07)'), ('rgba(111,174,60,.28)', 'rgba(28,28,28,.18)'),
       ('rgba(10, 20, 12, .45)', 'rgba(20,20,20,.45)'), ('rgba(10,30,16,.45)', 'rgba(20,20,20,.45)'), ('rgba(23,32,26,.08)', 'rgba(20,20,20,.08)'), ('rgba(6,20,40,.45)', 'rgba(20,20,20,.45)')]

METIN = [
    ('Her tohumda ekim zamanı, derinlik ve çimlenme bilgisi', 'Her üründe kumaş, kalıp ve beden bilgisi'),
    ('Ekim zamanı geldiğinde haber verelim', 'Yeni sezon ve kampanyalardan haberdar olun'),
    ('Ayda bir e-posta: o ay ne ekilir, yeni gelen tohumlar.', 'Ayda en fazla iki e-posta: yeni gelenler, kampanyalar ve stil rehberi.'),
    ('Abone olarak ekim hatırlatmaları ve yeni ürünlerle', 'Abone olarak kampanyalar ve yeni ürünlerle'),
    ('Sebze, çiçek, çim, aromatik ve ata tohumları; fide toprağı ve doğal gübreler. Her tohumda ekim bilgisiyle.', 'Kadın, erkek ve çocuk giyim; ayakkabı ve aksesuar. Her üründe kumaş, kalıp ve beden bilgisiyle.'),
    ('<b>Bize sorun</b> ekim ve bakım', '<b>Bize sorun</b> beden ve kalıp'), ('Ekim rehberi ve ürün detayları ↓', 'Ürün bilgisi ve detaylar ↓'),
    ('Bu ay ekebileceğiniz tohumlara göz atın.', 'Yeni sezon ürünlerine göz atın.'), ('Bu ay ne ekilir? →', 'Yeni sezon →'),
    ('Ekim zamanı hatırlatmaları ve yeni tohumlardan e-posta ile haberdar olmak istiyorum.', 'Kampanya ve yeni ürünlerden e-posta ile haberdar olmak istiyorum.'),
    ('Tohumlarınız, siparişleriniz ve ekim takviminiz tek yerde.', 'Siparişleriniz, favorileriniz ve beden profiliniz tek yerde.'),
    ('Aldığınız tohumların ekim zamanı gelince hatırlatalım', 'Beden profilinizle ürünlerde beden önerisi alın'),
    ('Sipariş, ürün ve ekim konusundaki', 'Sipariş, beden ve iade konusundaki'), ('Ürün ve ekim sorusu', 'Beden ve ürün sorusu'),
    ('Ekim ve yetiştirme rehberi →', 'Stil rehberi →'), ('Tüm tohumlar →', 'Tüm ürünler →'),
    ('Ekim ve yetiştirme rehberi', 'Stil rehberi'),
    ('Ne zaman ne ekilir, fide nasıl yetiştirilir, sebze yatağı nasıl kurulur: tohumdan hasada uygulamalı bilgiler.', 'Kombin önerileri, beden ölçüsü alma ve kumaş bakımı üzerine kısa rehberler.'),
    ('>Ekim rehberi<', '>Stil rehberi<'), (' | Sebze, Çiçek ve Ata Tohumları', ' | Giyim, Ayakkabı ve Aksesuar'),
]
YASAL = [(' (canlı bitki ve fideler bu kapsamdadır)', ''),
         ('(ambalajı açılmış toprak, torf, gübre ve benzeri dökme ürünler)', '(hijyen nedeniyle ambalajı açılmış iç giyim, mayo ve küpe gibi ürünler)'),
         ('Tohum paketlerinin iade edilebilmesi için ambalajlarının', 'Ürünlerin iade edilebilmesi için etiketlerinin ve ambalajlarının'),
         ('Çabuk bozulma tehlikesi olan canlı bitki ve fideler, ambalajı açılmış toprak, torf, gübre ve benzeri dökme ürünler ile ambalajı açılmış tohum paketleri gibi',
          'Hijyen nedeniyle ambalajı açılmış iç giyim, mayo, çorap ve küpe ile kişiye özel üretilen ürünler gibi'),
         ('yeni ürün ve ekim hatırlatması gibi', 'yeni ürün ve kampanya duyurusu gibi')]

# ---------- ortak parçalar ----------
def svg(yol, cls='', sw='1.5'):
    return (f'<svg{" class=" + chr(34) + cls + chr(34) if cls else ""} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{sw}" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">{yol}</svg>')
IK = {'ara': '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 'hesap': '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
      'kalp': '<path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z"/>',
      'canta': '<path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>', 'menu': '<path d="M4 7h16M4 12h16M4 17h10"/>',
      'bul': '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M8 10.5h5M10.5 8v5"/>', 'ok': '<path d="m9 6 6 6-6 6"/>',
      'kargo': '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/>', 'degisim': '<path d="M4 9h13l-3-3M20 15H7l3 3"/>',
      'kilit': '<rect x="4" y="10" width="16" height="11" rx="1"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>', 'metre': '<path d="M3 15 15 3l6 6L9 21z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>'}
LOGO = '<span class="mtLogo"><b data-marka>' + AD_YER + '</b><i>LOGO</i></span>'

def ust_bilgi():
    nav = ''
    for a in AGAC:
        alt = ''.join(f'<li><a href="{KH(a, b)}">{H.escape(b["ad"])}</a></li>' for b in a['alt'])
        gr = [b for b in a['alt'] if b.get('foto')][:2]
        kart = ''.join(f'<a class="gyMega-k" href="{KH(a, b)}"><img src="{foto(b["foto"])}" alt="" loading="lazy" width="300" height="400"><span>{H.escape(b["ad"])}</span></a>' for b in gr)
        kart = f'<a class="gyMega-k" href="{KH(a)}"><img src="{foto(a["foto"])}" alt="" loading="lazy" width="300" height="400"><span>{H.escape(a["ad"])}: tümü</span></a>' + kart
        nav += (f'<li class="gyNav-i"><a class="gyNav-a" href="{KH(a)}" aria-haspopup="true" aria-expanded="false">{H.escape(a["ad"])}</a>'
                f'<div class="gyMega"><div class="wrap gyMega-i"><div class="gyMega-l"><p class="gyUst">{H.escape(a["ad"])}</p><ul>{alt}</ul>'
                f'<a class="gyMega-t" href="{KH(a)}">Tüm {H.escape(a["ad"].lower())} ürünleri</a></div><div class="gyMega-g">{kart}</div></div></div></li>')
    nav += '<li class="gyNav-i"><a class="gyNav-a" href="/kategori?sezon=yeni">Yeni sezon</a></li><li class="gyNav-i"><a class="gyNav-a gyNav-ind" href="/kategori?sezon=indirim">İndirim</a></li>'
    return ('<header class="top gyTop">\n  <div class="wrap bar">\n'
            f'    <button class="burger" type="button" aria-label="Ürün Bul\'u aç" aria-haspopup="dialog" aria-controls="psUB" aria-expanded="false">{svg(IK["menu"])}</button>\n'
            f'    <div class="gyTop-sol"><button type="button" class="gyUB" data-psub aria-haspopup="dialog">{svg(IK["bul"])}<span>Ürün Bul</span></button>'
            '<form class="search" role="search" onsubmit="var v=this.querySelector(\'input\').value.trim();location.href=\'/kategori\'+(v?\'?q=\'+encodeURIComponent(v):\'\');return false">'
            f'{svg(IK["ara"])}<input type="search" placeholder="Elbise, jean, kaban ara…" aria-label="Ürün ara"><button type="submit">Ara</button></form></div>\n'
            f'    <a class="logo" href="/" aria-label="{AD_YER} ana sayfa">{LOGO}</a>\n'
            f'    <div class="acts"><button class="ara-ac" type="button" aria-label="Ara" data-psub>{svg(IK["ara"])}</button>'
            f'<a href="/hesabim" class="acc" aria-label="Hesabım">{svg(IK["hesap"])}<span>Hesabım</span></a>'
            f'<a href="/hesabim#favoriler" class="gyFavL" aria-label="Favorilerim">{svg(IK["kalp"])}<span>Favoriler</span></a>'
            f'<a href="/sepet" aria-label="Sepetim">{svg(IK["canta"])}<i class="cnt">0</i><span>Sepet</span></a></div>\n'
            '  </div>\n'
            f'  <nav class="gyNav" aria-label="Ana menü"><ul class="wrap">{nav}</ul></nav>\n</header>')

def duyuru():
    p = VERI.DUYURU.split(' · ')
    return '<div class="announce gyDuy"><div class="wrap">' + ''.join(f'<span>{H.escape(x).replace("975 TL", "<b>975 TL</b>")}</span>' for x in p) + '</div></div>'

# ---------- ana sayfa ----------
def _img(k, alt='', cls='', lazy=True, w=900, h=1200):
    return f'<img{" class=" + chr(34) + cls + chr(34) if cls else ""} src="{foto(k)}" alt="{H.escape(foto_alt(k, alt))}"{" loading=" + chr(34) + "lazy" + chr(34) if lazy else " fetchpriority=" + chr(34) + "high" + chr(34)} width="{w}" height="{h}">'
def ana_html():
    A = {a['slug']: a for a in AGAC}
    kol = ''.join(f'<a class="gyKol-k gyKol-{a["slug"]}" href="{KH(a)}"><span class="gyKol-f">{_img(a["foto"], a["ad"] + " koleksiyonu", w=800, h=1000)}</span>'
                  f'<span class="gyKol-t"><b>{H.escape(a["ad"])}</b><small>{H.escape(a["kisa"])}</small><i>Keşfet</i></span></a>' for a in AGAC)
    KT = [('kadin', 'Elbise', 'kat-elbise'), ('kadin', 'Bluz ve Gömlek', 'kat-gomlek'), ('erkek', 'Tişört ve Polo', 'kat-tisort'), ('kadin', 'Pantolon ve Jean', 'kat-pantolon'),
          ('kadin', 'Ceket ve Mont', 'kat-ceket'), ('kadin', 'Triko', 'kat-triko'), ('kadin', 'Ayakkabı', 'kat-ayakkabi'), ('aksesuar', 'Çanta', 'kat-canta')]
    ad = {'Bluz ve Gömlek': 'Gömlek', 'Tişört ve Polo': 'Tişört', 'Pantolon ve Jean': 'Pantolon', 'Ceket ve Mont': 'Dış giyim'}
    kt = ''.join(f'<a class="gyKt-k" href="{H.escape("/kategori?k=" + k + "&alt=" + quote(b))}"><span>{_img(f, b, w=480, h=600)}</span><b>{H.escape(ad.get(b, b))}</b></a>' for k, b, f in KT)
    kb = VERI.KOMBIN
    sek = ''.join(f'<button type="button" role="tab" data-gykb="{k["id"]}" aria-selected="{"true" if i == 0 else "false"}">{H.escape(k["ad"])}</button>' for i, k in enumerate(kb))
    hz = [('kargo', '975 TL üzeri ücretsiz kargo', 'Altındaki siparişlerde sabit kargo ücreti'), ('degisim', '14 gün içinde değişim', 'Beden uymazsa Hesabım’dan talep edin'),
          ('metre', 'Beden tablosu ve öneri', 'Boy ve kilonuza göre beden önerisi'), ('kilit', 'Güvenli ödeme', '3D Secure ile kart ve havale')]
    hzm = ''.join(f'<div>{svg(IK[i])}<b>{H.escape(b)}</b><small>{H.escape(m)}</small></div>' for i, b, m in hz)
    return (f'<div class="gyAna">'
            f'<section class="gyHero" aria-label="Yeni sezon"><div class="gyHero-f">{_img("hero-1", "Yeni sezon", lazy=False, w=1600, h=1000)}</div>'
            f'<div class="gyHero-t"><p class="gyUst">Yeni sezon · Sonbahar–Kış</p><h1>Katmanların<br>mevsimi</h1><p>Yün karışımlı kabanlar, yumuşak trikolar ve her gün giyilecek temel parçalar. Her üründe kumaş, kalıp ve beden bilgisiyle.</p>'
            f'<div class="gyHero-d"><a class="gyBtn" href="/kategori?k=kadin">Kadın</a><a class="gyBtn gyBtn-b" href="/kategori?k=erkek">Erkek</a><a class="gyLk" href="/kategori?sezon=yeni">Yeni gelenler</a></div></div></section>'
            f'<div class="gyKmp" role="note"><div class="wrap"><span><b>Sezon indirimi</b> seçili ürünlerde</span><span><b>975 TL</b> üzeri ücretsiz kargo</span><span><b>14 gün</b> içinde ücretsiz değişim</span><a href="/kategori?sezon=indirim">İndirimdekiler</a></div></div>'
            f'<section class="gyBl wrap"><div class="gyBs"><p class="gyUst">Koleksiyonlar</p><h2>Kime alışveriş yapıyorsunuz?</h2></div><div class="gyKol">{kol}</div></section>'
            f'<section class="gyBl wrap"><div class="gyBs gyBs-y"><div><p class="gyUst">Yeni sezon</p><h2>Yeni gelenler</h2></div><a class="gyLk" href="/kategori?sezon=yeni">Tümünü gör</a></div><div class="gyRail" data-gy-rail="yeni" data-n="12"></div></section>'
            f'<section class="gyBl wrap"><div class="gyBs"><p class="gyUst">Kategoriler</p><h2>Ne arıyorsunuz?</h2></div><div class="gyKt">{kt}</div></section>'
            f'<section class="gyKb" data-gy-kombin aria-labelledby="gyKbB"><div class="wrap gyKb-i"><div class="gyKb-f">{_img(kb[0]["foto"], kb[0]["ad"], w=900, h=1200)}</div>'
            f'<div class="gyKb-t"><p class="gyUst">Kombin önerisi</p><h2 id="gyKbB">Birlikte giyin</h2><div class="gyKb-s" role="tablist" aria-label="Kombinler">{sek}</div>'
            f'<p class="gyKb-m"></p><ol class="gyKb-l"></ol></div></div></section>'
            f'<section class="gyEd wrap"><div class="gyEd-f">{_img("hero-3", "Beden rehberi", w=1000, h=1200)}</div><div class="gyEd-t"><p class="gyUst">Beden rehberi</p><h2>Doğru beden, daha az iade</h2>'
            f'<ol><li><b>Ölçünüzü alın.</b> Göğüs, bel ve basen ölçünüzü mezurayla, yere paralel tutarak alın.</li><li><b>Tabloya bakın.</b> Her ürünün sayfasında o ürünün beden tablosu bulunur.</li><li><b>Kalıbı okuyun.</b> Slim, regular ve oversize kalıplar aynı bedende farklı oturur; ürün sayfası hangi bedeni seçmeniz gerektiğini yazar.</li><li><b>Profilinizi kaydedin.</b> Boy ve kilonuzu Hesabım › Beden profilim bölümüne bir kez yazın; ürünlerde beden önerisi görün.</li></ol>'
            f'<a class="gyBtn gyBtn-b" href="/hesabim#beden">Beden profilimi oluştur</a></div></section>'
            f'<section class="gyBl wrap"><div class="gyBs gyBs-y"><div><p class="gyUst">Fırsatlar</p><h2>İndirimdekiler</h2></div><a class="gyLk" href="/kategori?sezon=indirim">Tümünü gör</a></div><div class="gyRail" data-gy-rail="indirim" data-n="10"></div></section>'
            f'<section class="gyBl wrap gyStil" id="gyStil"><div class="gyBs gyBs-y"><div><p class="gyUst">Stil rehberi</p><h2>Kombin ve bakım yazıları</h2></div><a class="gyLk" href="/blog">Tüm yazılar</a></div><div class="gyStil-g"><!--GY_STIL--></div></section>'
            f'<section class="gyHzm wrap" aria-label="Alışveriş bilgileri">{hzm}</section>'
            '</div>')
def ana_sayfa(h):
    i = h.find('<main'); j = h.find('</main>')
    return h[:i] + '<main class="gyMain">' + ana_html() + h[j:]

# ---------- sayfa gövdeleri (kategori, ürün, hesabım, blog) ----------
KAT_MAIN = ('<main class="wrap gyKat" id="gyKat"><nav class="gyCr" id="gyKCr" aria-label="Sayfa yolu"></nav>'
            '<header class="gyKat-h"><h1 id="gyKH">Ürünler</h1><p id="gyKAc"></p><span id="gyKSay" class="gyKat-s" role="status"></span></header>'
            '<nav class="gyKat-alt" id="gyKAlt" aria-label="Alt kategoriler"></nav><div class="gyFBar" id="gyFBar"></div><div class="gyFAkt" id="gyFAkt"></div>'
            '<div class="gyGrid" id="gyGrid" data-sut="4" aria-live="polite"></div><div class="gyDaha-k"><button type="button" class="gyBtn2" id="gyDaha" hidden>Daha fazla göster</button></div></main>')
URUN_MAIN = ('<main class="wrap gyUrunM"><div id="gyUrunYer"><!--GY_URUN--></div>'
             '<section class="gyBl" id="gyKombin"><div class="gyBs"><p class="gyUst">Kombin</p><h2>Kombini tamamla</h2><p>Bu ürünle birlikte giyilebilecek parçalar.</p></div><div class="gyRail"></div></section>'
             '<section class="gyBl" id="gyBenzer"><div class="gyBs"><p class="gyUst">Benzer ürünler</p><h2>Bunlara da göz atın</h2></div><div class="gyRail"></div></section></main>')
def hesap_main():
    sek = [('siparisler', 'Siparişlerim', '<b id="gyHSipN"></b>'), ('iade', 'İade ve değişim', ''), ('favoriler', 'Favorilerim', '<b id="gyHFavN"></b>'), ('beden', 'Beden profilim', ''), ('adresler', 'Adreslerim', ''), ('bilgiler', 'Hesap bilgileri', '')]
    nav = ''.join(f'<a href="#{k}">{ad}{ek}</a>' for k, ad, ek in sek)
    bed = lambda n, L: '<option value="">Seçin</option>' + ''.join(f'<option>{x}</option>' for x in L)
    return ('<main class="wrap gyHes" id="gyHes"><header class="gyH-ust"><div><p class="gyUst">Hesabım</p><h1 id="gyHAd">Hesabım</h1><p id="gyHAlt"></p></div>'
            '<a class="gyLk" href="/kategori?sezon=yeni">Yeni sezona göz atın</a></header>'
            f'<nav class="gyH-sek" aria-label="Hesap bölümleri">{nav}</nav>'
            '<section class="gyH-b" id="gyH-siparisler"><h2>Siparişlerim</h2><div id="gyHSip"><p class="gyNot">Yükleniyor…</p></div></section>'
            '<section class="gyH-b" id="gyH-iade" hidden><h2>İade ve değişim</h2><div id="gyHIade"><p class="gyNot">Yükleniyor…</p></div></section>'
            '<section class="gyH-b" id="gyH-favoriler" hidden><h2>Favorilerim</h2><div id="gyHFav"></div></section>'
            '<section class="gyH-b" id="gyH-beden" hidden><h2>Beden profilim</h2><p class="gyNot">Boy, kilo ve kalıp tercihinizi bir kez yazın; ürün sayfalarında beden tablosuna göre öneri görün. Bilgiler yalnız bu cihazdaki tarayıcınızda saklanır.</p>'
            '<form class="gyBx gyBp" id="gyBpF" novalidate><div class="gyF2"><label>Boy (cm)<input name="boy" type="number" inputmode="numeric" min="50" max="230" placeholder="Ör. 168"></label><label>Kilo (kg)<input name="kilo" type="number" inputmode="numeric" min="3" max="250" placeholder="Ör. 60"></label>'
            '<label>Kalıp tercihi<select name="tercih"><option value="">Tam oturan (normal)</option><option value="dar">Daha dar</option><option value="rahat">Daha rahat</option></select></label>'
            f'<label>Üst beden<select name="ust">{bed("ust", ["XS", "S", "M", "L", "XL", "2XL", "3XL"])}</select></label><label>Alt beden / numara<select name="alt">{bed("alt", ["30", "32", "34", "36", "38", "40", "42", "44", "46"])}</select></label>'
            f'<label>Ayakkabı numarası<select name="ayk">{bed("ayk", [str(x) for x in range(35, 47)])}</select></label></div>'
            '<div class="gyF2-a"><button class="gyBtn">Kaydet</button><button type="button" class="gyLk" id="gyBpSil">Profili sil</button></div><p class="gyDg-s" id="gyBpS" role="status"></p></form></section>'
            '<section class="gyH-b" id="gyH-adresler" hidden><h2>Adreslerim</h2><div id="gyHAdr"><p class="gyNot">Yükleniyor…</p></div></section>'
            '<section class="gyH-b" id="gyH-bilgiler" hidden><h2>Hesap bilgileri</h2><form class="gyBx" id="gyBiF" novalidate><div class="gyF2"><label>Ad soyad<input name="ad" autocomplete="name" maxlength="120"></label>'
            '<label>Telefon<input name="tel" type="tel" inputmode="tel" autocomplete="tel"></label><label>E-posta<input name="eposta" type="email" readonly></label></div>'
            '<div class="gyF2-a"><button class="gyBtn">Kaydet</button><button type="button" class="gyLk" id="gyCikis">Çıkış yap</button></div><p class="gyDg-s" id="gyBiS" role="status"></p></form></section></main>')
BLOG_MAIN = '<main class="wrap gyBlog"><!--GY_BLOG--></main>'
YAZI_MAIN = '<main class="wrap gyBlog gyYazi"><!--GY_YAZI--></main>'

# ---------- Ürün Bul (Pet Shop'un onaylanmış kalıbı; giyim verisiyle ve metinleriyle) ----------
PS_SAB = os.path.join(KOK, 'veri', 'petshop', 'sablon')
UB_METIN = [("Evcil dostunuzun türünü ve ihtiyacını seçin ya da arayın.", "Bölüm ve ürün türü seçin ya da arayın."),
            ('placeholder="Mama, kum ya da marka ara"', 'placeholder="Elbise, jean, kaban ara"'), ("'Tür seçin ya da arayın'", "'Bölüm seçin ya da arayın'"), ("'Tür'", "'Bölüm'"),
            (' için ne arıyorsunuz?', ' için ne arıyorsunuz?'), ('Farklı bir kelime deneyin ya da türlere göz atın.', 'Farklı bir kelime deneyin ya da bölümlere göz atın.'),
            ('aria-label="Türe göre süz"', 'aria-label="Bölüme göre süz"'), ("': ihtiyaç seçin'", "': ürün türü seçin'"), ('PS_MENU: Pet Shop Ürün Bul', 'GY_MENU: Giyim Ürün Bul'),
            ('Hangi dostunuz için?', 'Kime alışveriş yapıyorsunuz?'), ("'İhtiyaç'", "'Ürün türü'")]
IHT = [('ust', 'Üst giyim', r'gömlek|bluz|tişört|polo|triko|sweat|kız|erkek çocuk|bebek'), ('alt', 'Alt giyim ve elbise', r'pantolon|jean|etek|elbise'),
       ('dis', 'Dış giyim', r'ceket|mont'), ('ayk', 'Ayakkabı ve çanta', r'ayakkabı|çanta'), ('diger', 'Aksesuar ve iç giyim', r'')]
def _iht(ad):
    for k, _, rx in IHT:
        if rx and re.search(rx, ad.lower()): return k
    return 'diger'
def ub_veri():
    return {'t': [{'k': a['slug'], 'ad': a['ad'], 'tam': a['ad'], 'kisa': a['kisa'], 'f': foto(a['foto']), 'l': KLINK(a), 'a': [[b['ad'], KLINK(a, b), _iht(b['ad'])] for b in a['alt']]} for a in AGAC],
            'i': [[k, ad] for k, ad, _ in IHT], 'p': ['elbise', 'mom jean', 'kaban', 'triko', 'sneaker', 'gömlek']}
def _ub_js():
    js = _oku(SAB, 'ub-menu.js')
    for a, b in UB_METIN: js = js.replace(a, b)
    return js
def urun_bul(h, f):
    h = re.sub(r'<div class="mmenu" id="mMenu".*?<!-- /mMenu -->', '', h, count=1, flags=re.S)
    fab = '' if f in ('sepet', 'odeme', 'urun') else ('<button type="button" class="psub-fab" data-psub aria-haspopup="dialog" aria-label="Ürün Bul: bölüm ve ürün türüne göre seçin">' + svg(IK['bul'], sw='1.8') + '<span>Ürün Bul</span></button>')
    i = h.rfind('</body>')
    return h[:i] + fab + '<script>window.PSM=' + json.dumps(ub_veri(), ensure_ascii=False).replace('</', '<\\/') + ';</script>' + h[i:]

# ---------- istemci betiği: Moda ve Beden uygulamasından bedenOner ve bakım simgeleri, ortak ürün gövdesi ----------
def _moda_parcalar():
    m = _oku(SRC, 'moda.js'); ms = _oku(SRC, 'moda-site.js')
    bo = re.search(r'export function bedenOner\(.*?\n\}\n', m, re.S).group(0).replace('export ', '', 1)
    bk = re.search(r'export const BAKIM = (\{.*?\});', m).group(1)
    ik = re.search(r"var IK=\{yika:.*?\};", ms).group(0); ikon = re.search(r"var ikon=function\(k\)\{.*?return s\};", ms).group(0)
    return bo, bk, '(function(){' + ik + ikon + 'window.gyBakimIkon=ikon})();'
BEDEN_ONER, BAKIM_JS, BAKIM_IKON = _moda_parcalar()
URUN_JS = re.sub(r'^export ', '', _oku(SRC, 'giyim-urun.js'), flags=re.M)
GY = {'kat': [{'k': a['slug'], 'ad': a['ad'], 'kisa': a['kisa'], 'alt': [{'ad': b['ad']} for b in a['alt']]} for a in AGAC], 'renk': VERI.RENK}
# Ortak stil ve betik her sayfaya gömülmez, tek dosya olarak sunulur (Worker paketi 10 MB gzip sınırı; tarayıcı önbelleği).
# Sıra korunur: Ürün Bul stili tema katmanından önce; Ürün Bul betiği (PSM satır içi) → ürün gövdesi → beden önerisi → giyim.js.
import hashlib as _hl
GY_CSS = TEMA_RENK._css(_oku(SAB, 'ub-menu.css') + '\n' + _oku(SAB, 'giyim.css'), TEMA_RENK._hazirla('giyim'))
GY_JS = _ub_js() + '\n;' + URUN_JS + '\n' + BEDEN_ONER + BAKIM_IKON + '\n;' + _oku(SAB, 'giyim.js')
CSS_YOL = '/tohumexpress-foto/gy-stil-' + _hl.sha1(GY_CSS.encode()).hexdigest()[:10] + '.css'
JS_YOL = '/tohumexpress-foto/gy-betik-' + _hl.sha1(GY_JS.encode()).hexdigest()[:10] + '.js'
def betik():
    return ('<script>window.GY=' + json.dumps(GY, ensure_ascii=False).replace('</', '<\\/') + ';window.GY.bakim=' + BAKIM_JS + ';window.GY.kombin=window.GY_KOMBIN||[];</script>'
            '<script src="' + JS_YOL + '"></script>')
CSS = lambda: '<link rel="stylesheet" id="gyStil" href="' + CSS_YOL + '">'

# ---------- sayfa dönüşümü ----------
FONT = 'family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;1,6..96,400&family=Jost:wght@300;400;500;600'
def donustur(h, f):
    for a, b in YASAL: h = h.replace(a, b)
    h = h.replace("markasının Firma Adı'teki ürünleri.", 'markasının ürünleri.')
    h = re.sub(r'family=Fraunces:[^&"]*&(?:amp;)?family=Inter:[^&"]*', FONT, h).replace('Fraunces, Georgia, serif', '"Bodoni Moda", Didot, Georgia, serif')
    h = re.sub(r'<img[^>]*src="/tohumexpress-foto/ip-logo\.webp"[^>]*>', LOGO, h)
    h = h.replace('/tohumexpress-foto/favicon-', '/tohumexpress-foto/gy-favicon-').replace('"logo": "/tohumexpress-foto/ip-logo.webp"', '"logo": "/tohumexpress-foto/gy-favicon-192.png"')
    # üst bilgi ve duyuru şeridi: giyime özgü (ortadaki logo, bölüm menüsü, mega menü)
    h = re.sub(r'<div class="announce"><div class="wrap">.*?</div></div>', duyuru(), h, count=1, flags=re.S)
    h = re.sub(r'<header class="top">.*?</header>', lambda m: ust_bilgi(), h, count=1, flags=re.S)
    # telefon alt menüsü: Ana sayfa · Ürün Bul · Favoriler · Sepet · Hesabım
    _tb = list(re.finditer(r'\n*<nav class="tabbar"[^>]*>(?:(?!</nav>).)*</nav>', h, flags=re.S))
    for _m in reversed(_tb[1:]): h = h[:_m.start()] + h[_m.end():]
    def _tab(m):
        t = m.group(0)
        t = re.sub(r'<a href="/kategori[^"]*"[^>]*>\s*(<svg[^>]*>(?:(?!</svg>).)*</svg>)\s*Kategoriler\s*</a>', lambda m: '<a href="/kategori" data-psub>' + svg(IK['bul'], sw='1.8') + 'Ürün Bul</a>', t, count=1, flags=re.S)
        t = re.sub(r'<a href="/blog"><svg[^>]*>(?:(?!</svg>).)*</svg>Rehber</a>', lambda m: '<a href="/hesabim#favoriler">' + svg(IK['kalp'], sw='1.8') + 'Favoriler</a>', t, count=1, flags=re.S)
        if 'href="/hesabim"' not in t: t = re.sub(r'(<a href="/sepet">(?:(?!</a>).)*</a>)', lambda m: m.group(1) + '<a href="/hesabim">' + svg(IK['hesap'], sw='1.8') + 'Hesabım</a>', t, count=1, flags=re.S)
        return t
    h = re.sub(r'<nav class="tabbar"[^>]*>.*?</nav>', _tab, h, flags=re.S)
    h = re.sub(r'(<li><a href="/blog">Stil Rehberi</a></li>)\s*<li><a href="/blog">Blog</a></li>', r'\1', h)
    h = h.replace('<li><a href="/#sss">Sık Sorulan Sorular</a></li>', '<li><a href="/kategori?sezon=yeni">Yeni Sezon</a></li>').replace('<li><a href="/blog">Stil Rehberi</a></li><li><a href="/blog">Blog</a></li>', '<li><a href="/blog">Stil Rehberi</a></li>')
    h = re.sub(r'<a class="wa3"[^>]*>.*?</a>', '', h, flags=re.S)
    h = re.sub(r'<!-- URUNBUL --><script src="/urunbul/kopru\.js"></script><script src="/urunbul/pm-search\.js"[^>]*></script>', '', h)
    for x, y in HEX: h = h.replace(x, y).replace(x.upper(), y)
    for x, y in (('İlaçlama pompası', 'Giyim ürünü'), ('ilaçlama pompası', 'giyim ürünü'), ('İlaçlama Pompaları', 'Giyim ve Aksesuar'), ('ilaçlama pompaları', 'giyim ürünleri'),
                 ('İlaçlama rehberi', 'Stil rehberi'), ('İlaçlama Rehberi', 'Stil Rehberi'), ('Pompaları incele', 'Ürünleri incele'), ('Tüm pompalar', 'Tüm ürünler'),
                 ('Pompanızla birlikte sık tercih edilenler.', 'Bu ürünlerle birlikte sık tercih edilenler.'), ('Sepetim | İlaçlama Pompası', 'Sepetim · ' + AD_YER), ('Ödeme | İlaçlama Pompası', 'Ödeme · ' + AD_YER),
                 ('/^\\/matbaa-demo/', '/^\\/(?:matbaa|giyim)-demo/')):
        h = h.replace(x, y)
    for x in ('Tohum, bitki ya da marka arayın: domates, lavanta, Arzuman…', 'Pompa, marka ya da litre arayın: akülü, Uzman, 16 litre…', 'Pompa ara…', 'Ürün ara…'):
        h = h.replace('placeholder="' + x + '"', 'placeholder="Elbise, jean, kaban ara…"')
    h = h.replace('href="/kategori?k=pompa"', 'href="/kategori"')
    h = re.sub(r'<div class="vurgu"><span class="ust-et">Rehber</span>.*?</div>', '<div class="vurgu"><span class="ust-et">Rehber</span><h3>Bedeninizi bulun</h3><p>Ürün sayfalarındaki beden tablosu ve boy-kilo önerisiyle doğru bedeni seçin.</p><a href="/kategori">Ürünleri incele →</a></div>', h, flags=re.S)
    h = re.sub(r'<div class="vurgu"><a class="hl2" href="/blog">[^<]*</a></div>', '<div class="vurgu"><a class="hl2" href="/blog">Stil rehberi</a></div>', h)
    # alt bilgi tanıtım metni ve iletişim başlığı
    h = h.replace('</head>', CSS() + '</head>', 1)
    BAS = {'sepet': 'Sepetim', 'odeme': 'Ödeme', 'hesabim': 'Hesabım', 'giris': 'Giriş yap', 'hakkimizda': 'Hakkımızda', 'iletisim': 'İletişim', 'kategori': 'Ürünler', 'urun': 'Ürün', 'blog': 'Stil Rehberi'}
    if f in BAS: h = re.sub(r'<title>[^<]*</title>', '<title>' + BAS[f] + ' | ' + AD_YER + '</title>', h, count=1)
    if f == 'ana-sayfa':
        h = re.sub(r'<title>[^<]*</title>', '<title>' + H.escape(VERI.SEO['title']) + '</title>', h, count=1)
        h = re.sub(r'(<meta name="description" content=")[^"]*(")', lambda m: m.group(1) + H.escape(VERI.SEO['description']) + m.group(2), h, count=1)
    MD = {'kategori': 'Kadın, erkek ve çocuk giyim, ayakkabı ve aksesuar: beden, renk, kumaş ve kalıba göre filtreleyin.', 'urun': 'Giyim ürünü: kumaş, kalıp, beden tablosu, fiyat ve teslimat bilgisi.',
          'blog': 'Kombin önerileri, beden ölçüsü alma ve kumaş bakımı üzerine stil rehberi yazıları.'}
    if f in MD: h = re.sub(r'(<meta name="description" content=")[^"]*(")', lambda m: m.group(1) + MD[f] + m.group(2), h, count=1)
    if f == 'blog':
        h = re.sub(r'<title>[^<]*</title>', '<title>Stil Rehberi: Kombin, Beden ve Kumaş Bakımı | ' + ALAN_YER + '</title>', h, count=1)
        h = re.sub(r'<script type="application/ld\+json">\{"@context": "https://schema.org", "@type": "Blog".*?</script>', '', h, count=1, flags=re.S)
    if f == 'hakkimizda': h = h.replace('__HAKKIMIZDA__', '</p><p>'.join(H.escape(x) for x in VERI.HAKKIMIZDA)).replace('__KAYNAK__', '')
    if f == 'giris':
        g = foto('hero-2')
        h = h.replace('<li>Siparişinizin durumunu adım adım takip edin</li>', '<li>Favori ürünlerinizi tek listede saklayın</li>')
        h = h.replace('</head>', '<style>.gi .art{background:var(--g-dd)' + (f' url({g}) center/cover no-repeat' if g != YER else '') + '!important}.gi .art::after{background:linear-gradient(to top,rgba(20,20,20,.85),rgba(20,20,20,.15) 65%)!important}</style></head>', 1)
    h = urun_bul(h, f)
    # Ortak sayfa betiği (Tohum Express kökenli) eski gövdedeki bazı öğeleri arar; gövdesi değişen sayfada boş, gizli yer tutucu konur (betik yarıda kesilmesin)
    var = set(re.findall(r'id="([^"]+)"', h))
    ist = sorted(set(re.findall(r"getElementById\('([A-Za-z0-9_-]+)'\)\.(?:innerHTML|textContent|addEventListener|style|value|classList|onclick|insertAdjacentHTML|querySelector)", h)) - var)
    # <template>: paylaşılan TE betiğinin buraya yazdığı içerik (Tohum Express kategori görselleri vb.) hiç yüklenmez
    if ist and '</main>' in h: h = h.replace('</main>', '<div hidden aria-hidden="true" class="gyYok">' + ''.join(f'<div id="{x}"></div>' if x == 'teStokUy' else f'<template id="{x}"></template>' for x in ist) + '</div></main>', 1)
    i = h.rfind('</body>'); h = h[:i] + betik() + h[i:]
    h = h.replace(' | petshop-alan.invalid', ' | ' + ALAN_YER)
    return h

def gövde_degis(h, main):
    i = h.find('<main'); j = h.find('</main>') + len('</main>')
    return h[:i] + main + h[j:]

# ---------- örnek ürünler (yalnız /giyim-demo) ----------
def demo_urunler():
    L = VERI.urunler(foto_sec)
    TB = {k: VERI.tablo_json(k) for k in VERI.TABLOLAR}
    return L, TB

def dosyalar():
    IP = _mod('ip_giyim', os.path.join(KOK, 'scripts', 'ilaclamapompasi-yayinla.py'))
    IP.V = SAB; IP.AD, IP.ALAN = AD_YER, ALAN_YER
    IP.KAT = GRUP; IP.ADRES = {a: KLINK(next(x for x in AGAC if x['ad'] == a)) for a, _, _ in GRUP}; IP.KATK = lambda ad: IP.ADRES.get(ad) or '/kategori'
    IP.RENK = RENK; IP.METIN = METIN
    IP.menu_html = lambda: '<nav class="ust-nav" aria-label="Kategoriler"><ul></ul></nav>'
    IP.mobil_menu = lambda: '<div class="kl"></div>'
    IP.ana_sayfa = ana_sayfa; IP.gorseller = gorseller; IP.arama_ekle = lambda h: h
    F = IP.dosyalar()
    taban = F['/tohumexpress-hakkimizda.html'][2]  # kendi gövdesini çizen sayfalar: üst/alt bilgi, sepet ve ortak betikler hakkımızda sayfasından
    GOVDE = {'kategori': KAT_MAIN, 'urun': URUN_MAIN, 'hesabim': hesap_main()}
    out = {}
    for yol, v in F.items():
        if yol.endswith('.html'):
            if re.search(r'panel|eposta', yol): continue  # yönetim paneli ve e-posta şablonları temadan bağımsız
            f = yol.split('tohumexpress-', 1)[1][:-5]
            h = v[2]
            if f in GOVDE: h = gövde_degis(taban, GOVDE[f])
            elif f == 'blog': h = gövde_degis(h, BLOG_MAIN)
            elif f == 'blog-sablon': h = gövde_degis(h, YAZI_MAIN)
            out[ON + yol] = [v[0], v[1], TEMA_RENK.uygula(donustur(h, f), 'giyim')]  # renkler CSS değişkenine bağlı (panel › Temalar › Renkler)
        elif yol.startswith('/tv-') or yol.startswith('/tohumexpress-foto/gy-'):
            out[yol] = v
    L, TB = demo_urunler()
    out[CSS_YOL] = ['text/css; charset=utf-8', 0, GY_CSS]
    out[JS_YOL] = ['application/javascript; charset=utf-8', 0, GY_JS]
    out[ON + '/ornek-urunler.json'] = ['application/json; charset=utf-8', 0, json.dumps({'urunler': L, 'tablolar': TB, 'kombin': [{'id': k['id'], 'ad': k['ad'], 'metin': k['metin'], 'f': foto(k['foto']), 'slugs': k['slugs']} for k in VERI.KOMBIN]}, ensure_ascii=False, separators=(',', ':'))]
    out[ON + '/blog-demo.json'] = ['application/json; charset=utf-8', 0, _oku(SAB, 'blog-demo.json')]
    return out

if __name__ == '__main__':
    F = dosyalar()
    if '--olc' in sys.argv:
        import gzip
        top = 0
        for k, v in sorted(F.items()):
            n = len(v[2].encode()); top += n; print(f'{n:>9}  {k}')
        print('toplam', top, 'sıkıştırılmış ~', len(gzip.compress(json.dumps(F).encode())))
