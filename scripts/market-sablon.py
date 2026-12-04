#!/usr/bin/env python3
# Tema havuzu: "Market" şablon seti (Pet Shop/Matbaa ile aynı altyapı: İP yayın hattı → başka sektör dönüşümü).
# Altyapı ortak: sepet, ödeme, üyelik, hesap, yasal sayfalar, renk değişkenleri ve tema düzenleyici İP/TE hattından gelir.
# Yüz tamamen markete özgüdür: üst bilgi (teslimat şeridi, arama, kategori çubuğu), ana sayfa, kategori sayfası (kalıcı kenar menü,
# yoğun ızgara, market filtreleri), ürün kartı (birim fiyat, +/−, 0,5 kg adım), ürün sayfası (ürün türüne göre: gıda, taze, temizlik,
# kişisel bakım, ev, bebek), sepet (minimum tutar, teslimat aralığı, "ürün yoksa"), ödeme notu, hesabım (sık aldıklarım) ve tarif blogu.
#
# Girdi (veri/market/): kategoriler.json, metinler.json (isteğe bağlı), urunler-ornek.json (ya da urunler.json), foto/foto.json + foto/*.webp
#   Şablon parçaları: veri/market/sablon/ (ana-sayfa.html, market.js, market.css, sayfalar.py, blog.py, blog-demo.json, arama.html, …)
# Çıktı: { '/~market/tohumexpress-<sayfa>.html': [...], '/tohumexpress-foto/mk-*.webp|png': …, '/~market/ornek-urunler.json', '/~market/blog-demo.json' }
# Marka: "Firma Adı" ve market-alan.invalid yer tutucuları çalışma anında (tema-havuz.js > markaDoldur) doldurulur.
#
#   python3 scripts/market-sablon.py --olc     # sayfa boyutlarını yazdırır
import html as H, importlib.util as _iu, io, base64, json, os, re, sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(KOK, 'veri', 'market')
SAB = os.path.join(V, 'sablon')
FOTO = os.path.join(V, 'foto')
ON = '/~market'
ALAN_YER = 'market-alan.invalid'
AD_YER = 'Firma Adı'

def _oku(ad, vars=None):
    p = os.path.join(V, ad)
    if not os.path.exists(p): return vars
    try: return json.load(open(p, encoding='utf-8'))
    except Exception: return vars
def _yukle(ad, yol):
    sp = _iu.spec_from_file_location(ad, yol); m = _iu.module_from_spec(sp); sp.loader.exec_module(m); return m
def _ip(): return _yukle('ip_market', os.path.join(KOK, 'scripts', 'ilaclamapompasi-yayinla.py'))
TEMA_RENK = _yukle('tema_renk', os.path.join(KOK, 'scripts', 'tema_renk.py'))
SAYFA = _yukle('mk_sayfalar', os.path.join(SAB, 'sayfalar.py'))
BLOG = _yukle('mk_blog', os.path.join(SAB, 'blog.py'))
_s = lambda a: open(os.path.join(SAB, a), encoding='utf-8').read()

# ---------- kategori ağacı ----------
AGAC = sorted([a for a in (_oku('kategoriler.json', {}) or {}).get('agac', []) if a.get('menude', True)], key=lambda a: a.get('sira', 99))
for a in AGAC: a['alt'] = sorted([b for b in a.get('alt', []) if b.get('menude', True)], key=lambda b: b.get('sira', 99))
KLINK = lambda a, b=None: '/kategori?k=' + a['slug'] + ('&alt=' + b['slug'] if b else '')
KISA = lambda a: a.get('kisa_ad') or a['ad']

# ---------- fotoğraflar ----------
FJ = _oku('foto/foto.json', {}) or {}
if isinstance(FJ.get('fotolar'), dict): FJ = FJ['fotolar']
def foto_var(k): x = FJ.get(k); return bool(isinstance(x, dict) and os.path.exists(os.path.join(FOTO, x.get('dosya') or k + '.webp')))
def foto(k): return '/tohumexpress-foto/mk-' + k + '.webp' if foto_var(k) else '/tohumexpress-foto/mk-yer.webp'
def foto_alt(k, vars=''): return (FJ.get(k) or {}).get('alt') or vars
# Market kategori verisi (istemci): [slug, ad, kısa ad, açıklama, foto, [[alt slug, alt ad], …]]
MK_KAT = [[a['slug'], a['ad'], KISA(a), a.get('kisa', ''), foto('kat-' + a['slug']), [[b['slug'], b['ad']] for b in a['alt']]] for a in AGAC]

# ---------- renk: TE değişkenleri → market paleti (taze yeşil + domates kırmızısı vurgu) ----------
RENK = {'--g: #1d6b34': '--g: #0E7C66', '--g-d: #0f4220': '--g-d: #0B6453', '--g-dd: #0a2e16': '--g-dd: #123B33', '--g-l: #6fae3c': '--g-l: #3FA34D',
        '--g-s: #eef5e8': '--g-s: #E7F4F0', '--o: #f08a00': '--o: #E5532D', '--o-d: #c86f00': '--o-d: #C2401C', '--o-s: #fff3e2': '--o-s: #FDEEE8',
        '--cream: #f5f7f4': '--cream: #F5F7F6', '--sand: #eef1ec': '--sand: #EDF1EF', '--ink: #17201a': '--ink: #1B2A26',
        '--muted: #5d685f': '--muted: #5D6B67', '--line: #e3e7e1': '--line: #E3E8E6'}
# İP'den kalan sabit tonlar (mavi pompa paleti ve TE yeşilleri) → market paleti
HEX = [('#1f6b3a', '#0E7C66'), ('#1d6b34', '#0E7C66'), ('#163a24', '#123B33'), ('#17201a', '#1B2A26'), ('#121a26', '#1B2A26'),
       ('#0b4a9a', '#0E7C66'), ('#083a7a', '#0B6453'), ('#062a58', '#123B33'), ('#eaf1fb', '#E7F4F0'), ('#1f8a3a', '#E5532D'), ('#176b2c', '#C2401C'), ('#e8f5ea', '#FDEEE8'),
       ('#f4f7fb', '#F5F7F6'), ('#eef2f7', '#EDF1EF'), ('#f1f3ef', '#F5F7F6'), ('#f0f2ef', '#F1F4F3'), ('#eef1ec', '#F1F4F3'), ('#f7f9f6', '#FAFBFB'),
       ('#dfe5dc', '#E3E8E6'), ('#dfe3de', '#E3E8E6'), ('#dfe4dd', '#E3E8E6'), ('#e4e8e3', '#E3E8E6'), ('#eef7f0', '#E7F4F0'), ('#f3faf5', '#F2F8F6'),
       ('#1f3b2a', '#123B33'), ('#e6f1e0', '#E3F1EC'), ('#ffc46b', '#FFB59E'), ('#cfdcc6', '#C5E3D9'),
       ('rgba(6,20,40,.45)', 'rgba(18,59,51,.45)'), ('rgba(17,32,22,.55)', 'rgba(18,59,51,.55)'), ('rgba(6,30,14,.82)', 'rgba(18,59,51,.82)'), ('rgba(6,30,14,.15)', 'rgba(18,59,51,.15)')]

# ---------- ikonlar (yalnız küçük işlevsel çizgi simgeleri) ----------
def ik(y, c=''): return f'<svg{" class=" + chr(34) + c + chr(34) if c else ""} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">{y}</svg>'
I_ARA = '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'
I_MENU = '<path d="M4 7h16M4 12h16M4 17h16"/>'
I_KONUM = '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'
I_SAAT = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
I_SEPET = '<path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.6a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>'
I_HESAP = '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
I_FAV = '<path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z"/>'
I_EV = '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>'
I_IZ = '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'
I_SIP = '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'
I_SEPETMIN = '<path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'

I_ASAGI = '<path d="m6 9 6 6 6-6"/>'
# metin logosu: küçük işlevsel sepet simgesi + mağaza adı (panelde logo yüklenince markaDoldur bunu görselle değiştirir)
LOGO = '<span class="mtLogo mkLogo"><i class="mkLogo-i">' + ik(I_SEPETMIN) + '</i><b data-marka>' + AD_YER + '</b></span>'

def ust_bilgi():
    """Market üst bilgisi: logo, teslimat seçici, arama, hesap/sepet ve kategori çubuğu (mega menü). Ortak betiklerin kullandığı sınıflar korunur
    (.burger, form.search, .acts .cnt, .ara-ac, header.top). Kaydırınca tek satıra iner (market.js > mkKucuk)."""
    kat = ''.join(f'<li><a href="{H.escape(KLINK(a))}" data-k="{a["slug"]}">{H.escape(KISA(a))}</a></li>' for a in AGAC)
    return ('<header class="top mkH" id="mkH">\n  <div class="wrap bar mkBar">'
            f'<button class="burger" type="button" aria-label="Kategoriler ve arama" aria-haspopup="dialog" aria-controls="mkUB" aria-expanded="false">{ik(I_MENU)}</button>'
            f'<a class="logo" href="/" aria-label="{AD_YER} ana sayfa">{LOGO}</a>'
            f'<button type="button" class="mkTsec" data-mkbolge aria-haspopup="dialog">{ik(I_KONUM)}<span><small>Teslimat · <span id="mkTesBolge">Bölge seçin</span></small><b id="mkTesSaat">Saat seçin</b></span>{ik(I_ASAGI, "mkTsec-o")}</button>'
            '<form class="search mkAra" role="search" action="/kategori" onsubmit="var v=this.querySelector(\'input\').value.trim();location.href=\'/kategori\'+(v?\'?q=\'+encodeURIComponent(v):\'\');return false">'
            f'{ik(I_ARA)}<input type="search" name="q" placeholder="Ürün, marka ya da kategori arayın" aria-label="Ürün ara" autocomplete="off" enterkeyhint="search"><button type="submit">Ara</button></form>'
            '<div class="acts">'
            f'<button class="ara-ac" type="button" aria-label="Ara" onclick="window.UrunArama ? UrunArama.open() : location.href=\'/kategori\'">{ik(I_ARA)}</button>'
            f'<a href="/hesabim" class="acc">{ik(I_HESAP)}<span>Hesabım</span></a>'
            f'<a href="/hesabim#favori" class="mkFavB" aria-label="Favorilerim">{ik(I_FAV)}<span>Favoriler</span></a>'
            f'<a href="/sepet" class="mkSepetB" aria-label="Sepetim">{ik(I_SEPET)}<i class="cnt">0</i><span class="mkSepetT"><b id="mkUstTop">₺0,00</b><small id="mkUstMin">Sepetim</small><i class="mkUstBar" aria-hidden="true"><i id="mkUstBarI"></i></i></span></a>'
            '</div></div>\n'
            f'  <nav class="mkKb" aria-label="Kategoriler"><div class="wrap"><button type="button" class="mkKb-t" data-mkmega aria-expanded="false" aria-controls="mkMega">{ik(I_IZ)}Tüm kategoriler{ik(I_ASAGI, "mkKb-o")}</button>'
            f'<ul>{kat}<li class="mkKb-f"><a href="/kategori?ind=1">İndirimler</a></li></ul></div></nav>'
            '<div class="mkMega" id="mkMega" hidden></div>\n</header>')

TABBAR = ('<nav class="tabbar mkTab" aria-label="Alt menü">'
          f'<a href="/">{ik(I_EV)}Ana sayfa</a>'
          f'<a href="/kategori" data-mkub>{ik(I_IZ)}Kategoriler</a>'
          f'<a href="/hesabim#siparis">{ik(I_SIP)}Siparişler</a>'
          f'<a href="/sepet" class="mkTabS">{ik(I_SEPETMIN)}<i class="cnt">0</i>Sepetim</a>'
          f'<a href="/hesabim">{ik(I_HESAP)}Hesabım</a></nav>')

# ---------- yazı tipi ve sayfa geneli ----------
BF = '"Plus Jakarta Sans", Inter, system-ui, sans-serif'
METIN = [
    ('Her tohumda ekim zamanı, derinlik ve çimlenme bilgisi', 'Taze ürün, temel gıda ve temizlik: tek sepette'),
    ('Ekim zamanı geldiğinde haber verelim', 'Haftanın fırsatlarından haberdar olun'),
    ('Ayda bir e-posta: o ay ne ekilir, yeni gelen tohumlar.', 'Haftada en fazla bir e-posta: aktüel ürünler ve yeni tarifler.'),
    ('Abone olarak ekim hatırlatmaları ve yeni ürünlerle', 'Abone olarak kampanyalar ve yeni ürünlerle'),
    ('Sebze, çiçek, çim, aromatik ve ata tohumları; fide toprağı ve doğal gübreler. Her tohumda ekim bilgisiyle.', 'Meyve ve sebzeden temizliğe günlük market alışverişi; belirlediğiniz saat aralığında kapınıza.'),
    ('<b>Bize sorun</b> ekim ve bakım', '<b>Bize sorun</b> sipariş ve teslimat'), ('Ekim rehberi ve ürün detayları ↓', 'Ürün bilgisi ↓'),
    ('Bu ay ekebileceğiniz tohumlara göz atın.', 'Haftanın fırsatlarına göz atın.'), ('Bu ay ne ekilir? →', 'Ürünleri incele →'),
    ('Ekim zamanı hatırlatmaları ve yeni tohumlardan e-posta ile haberdar olmak istiyorum.', 'Kampanya ve yeni ürünlerden e-posta ile haberdar olmak istiyorum.'),
    ('Tohumlarınız, siparişleriniz ve ekim takviminiz tek yerde.', 'Siparişleriniz, adresleriniz ve sık aldıklarınız tek yerde.'),
    ('Aldığınız tohumların ekim zamanı gelince hatırlatalım', 'Sık aldıklarınızı tek dokunuşla yeniden sepete ekleyin'),
    ('Sipariş, ürün ve ekim konusundaki', 'Sipariş, ürün ve teslimat konusundaki'), ('Ürün ve ekim sorusu', 'Ürün ve teslimat sorusu'),
    ('Ekim ve yetiştirme rehberi →', 'Tarifler ve mutfak rehberi →'), ('Tüm tohumlar →', 'Tüm ürünler →'), ('Ekim ve yetiştirme rehberi', 'Tarifler ve mutfak rehberi'),
    ('Ne zaman ne ekilir, fide nasıl yetiştirilir, sebze yatağı nasıl kurulur: tohumdan hasada uygulamalı bilgiler.', 'Kolay tarifler, saklama ipuçları ve mutfak rehberi.'),
    ('>Ekim rehberi<', '>Tarifler<'), ('Siparişlerinizi ve kargonuzu takip edin', 'Siparişlerinizin durumunu takip edin'), (' | Sebze, Çiçek ve Ata Tohumları', ' | Online Market'),
]
YASAL = [(' (canlı bitki ve fideler bu kapsamdadır)', ' (taze meyve, sebze, et, süt ürünleri ve fırın ürünleri bu kapsamdadır)'),
         ('(ambalajı açılmış toprak, torf, gübre ve benzeri dökme ürünler)', '(ambalajı açılmış gıda, kişisel bakım ve hijyen ürünleri)'),
         ('Tohum paketlerinin iade edilebilmesi için ambalajlarının', 'Ambalajlı ürünlerin iade edilebilmesi için ambalajlarının'),
         ('Çabuk bozulma tehlikesi olan canlı bitki ve fideler, ambalajı açılmış toprak, torf, gübre ve benzeri dökme ürünler ile ambalajı açılmış tohum paketleri gibi',
          'Çabuk bozulma tehlikesi olan ya da son kullanma tarihi geçebilecek gıdalar, ambalajı açılmış kişisel bakım ve hijyen ürünleri gibi'),
         ('yeni ürün ve ekim hatırlatması gibi', 'yeni ürün ve kampanya gibi')]

GENEL_CSS = _s('market.css')
# ürün sayfası düzeni tek kaynaktan: src/tohumexpress/market-urun.js (sunucu ve tarayıcı aynı işlevleri kullanır)
URUN_JS = re.sub(r'^export ', '', open(os.path.join(KOK, 'src', 'tohumexpress', 'market-urun.js'), encoding='utf-8').read(), flags=re.M)
GENEL_JS = URUN_JS + '\n' + _s('market.js')
# Ortak biçim ve betik sayfalara gömülmez: içerik özetli adla tek dosya (uzun önbellek, Worker paketinde bir kez; 18 sayfada tekrar etmez).
# Biçim, sayfa içi <style> blokları gibi renk değişkenlerine bağlanır (tema_renk; panel › Renkler).
import hashlib as _hl
GENEL_CSS = TEMA_RENK._css(GENEL_CSS, TEMA_RENK._hazirla('market'))
CSS_YOL = '/tohumexpress-foto/mk-stil-' + _hl.sha1(GENEL_CSS.encode()).hexdigest()[:10] + '.css'
JS_YOL = '/tohumexpress-foto/mk-betik-' + _hl.sha1(GENEL_JS.encode()).hexdigest()[:10] + '.js'

def ana_html():
    t = _s('ana-sayfa.html')
    kd = ''.join(f'<li><a href="{H.escape(KLINK(a))}"><span class="mkKd-g"><img src="{foto("kat-" + a["slug"])}" alt="" loading="lazy" width="96" height="96"></span><span>{H.escape(KISA(a))}</span></a></li>' for a in AGAC)
    BY = (json.loads(BLOG.demo()) or {}).get('yazilar', [])[:3]
    tr = ''.join(f'<a href="/blog/{H.escape(y["slug"])}"><img src="{foto("blog-" + str(i + 1))}" alt="" loading="lazy" width="1200" height="800"><div><small>{H.escape(y.get("kategori", ""))} · {(y.get("sure") or {}).get("hazirlik", 0) + (y.get("sure") or {}).get("pisirme", 0)} dk</small><h3>{H.escape(y["baslik"])}</h3><p>{H.escape(y.get("ozet", ""))}</p></div></a>' for i, y in enumerate(BY))
    # aktüel kartları: reyon fotoğrafı + kısa başlık (fiyat ya da abartı yok)
    AKT = [('sut-kahvaltilik', 'Kahvaltı sofrası', 'Peynir, zeytin, yumurta'), ('atistirmalik', 'Atıştırmalık rafı', 'Kuruyemiş, bisküvi, çikolata'),
           ('kisisel-bakim', 'Kişisel bakım', 'Şampuan, diş macunu, sabun')]
    ak = ''.join(f'<a href="/kategori?k={k}"><div><h3>{H.escape(b)}</h3><p>{H.escape(c)}</p><b>Reyona git</b></div><img src="{foto("kat-" + k)}" alt="" loading="lazy" width="300" height="300"></a>' for k, b, c in AKT)
    t = t.replace('__TARIF__', tr).replace('__AKTUEL__', ak)
    return t.replace('__KAT_DAIRE__', kd).replace('__HERO1__', foto('hero-1')).replace('__HERO2__', foto('hero-2')).replace('__HERO3__', foto('hero-3')) \
            .replace('__BANNER1__', foto('banner-1')).replace('__BANNER2__', foto('banner-2')).replace('__BLOG1__', foto('blog-1')).replace('__BLOG2__', foto('blog-2')).replace('__BLOG3__', foto('blog-3')) \
            .replace('__HERO1_ALT__', H.escape(foto_alt('hero-1'))).replace('__HERO2_ALT__', H.escape(foto_alt('hero-2'))).replace('__HERO3_ALT__', H.escape(foto_alt('hero-3')))

def main_degis(h, yeni):
    i = h.find('<main'); j = h.find('</main>')
    return h[:i] + yeni + h[j + 7:] if i >= 0 and j > i else h

# kategori sayfası: TE filtre betiği zararsız çalışsın diye kimlikleri gizli kapta kalır; görünen düzen market.js'te
KAT_MAIN = ('<main class="wrap mkKat" id="mkKat"><nav class="mkYol" aria-label="Sayfa yolu" id="mkKatYol"><a href="/">Ana sayfa</a><span aria-hidden="true">›</span><span>Ürünler</span></nav>'
            '<div class="mkKat-g"><aside class="mkYan" id="mkYan" aria-label="Kategoriler ve filtreler"></aside>'
            '<section class="mkKat-s" aria-labelledby="mkKatH"><div class="mkKat-bas"><div><h1 id="mkKatH">Ürünler</h1><p id="mkKatN" role="status" aria-live="polite"></p></div>'
            '<div class="mkKat-a"><button type="button" class="mkFiltB" id="mkFiltB" aria-controls="mkYan" aria-expanded="false">Filtrele<i id="mkFiltS"></i></button>'
            '<label class="mkSir"><span>Sırala</span><select id="mkSir"><option value="oner">Önerilen</option><option value="cok">Çok satanlar</option><option value="ucuz">Fiyat: artan</option>'
            '<option value="pahali">Fiyat: azalan</option><option value="birim">Birim fiyat: artan</option><option value="indirim">İndirim oranı</option><option value="yeni">En yeniler</option></select></label></div></div>'
            '<div class="mkCip" id="mkAltCip" role="list"></div><div class="mkAktif" id="mkAktif"></div><ul class="mkIz" id="mkIz" aria-label="Ürünler"></ul>'
            '<div class="mkBos" id="mkBos" hidden></div><div class="mkDaha" id="mkDaha" hidden><button type="button" id="mkDahaB">Daha fazla ürün göster</button></div></section></div>'
            '<div hidden aria-hidden="true"><div id="kC"></div><h2 id="kH"></h2><p id="kP"></p><div id="subs"></div><div id="flt"></div><div id="fBox"></div><button id="fApply"></button><span id="fCnt"></span>'
            '<span id="nRes"></span><div id="actF"></div><select id="sort"><option value="oner">x</option></select><div id="grid"></div><section id="katBilgi"></section></div></main>')

# ana sayfa: ortak ana sayfa betiği (kategori sayıları, takvim, listeler) yarıda kesilmesin diye beklediği kimlikler gizli kapta durur
ANA_GIZLI = ('<div hidden aria-hidden="true"><div id="cats"></div><div id="plist"></div><div id="months"></div><div id="chipList"></div><span id="chipAy"></span>'
             '<div id="cal"></div><div id="steps"></div><div id="ataRail"></div><select id="vSec"></select></div>')

def donustur(h, f):
    for a, b in YASAL: h = h.replace(a, b)
    h = h.replace("markasının Firma Adı'teki ürünleri.", 'markasının ürünleri.')
    h = h.replace('family=Fraunces:opsz,wght@9..144,600;9..144,700&', 'family=Plus+Jakarta+Sans:wght@600;700;800&').replace('Fraunces, Georgia, serif', BF)
    h = re.sub(r'<img[^>]*src="/tohumexpress-foto/ip-logo\.webp"[^>]*>', LOGO, h)
    h = h.replace('/tohumexpress-foto/favicon-', '/tohumexpress-foto/mk-favicon-').replace('"logo": "/tohumexpress-foto/ip-logo.webp"', '"logo": "/tohumexpress-foto/mk-favicon-192.png"')
    ust = '<header class="top">' in h
    if ust:
        h = re.sub(r'<div class="announce">.*?</div></div>\s*', '', h, count=1, flags=re.S)
        h = re.sub(r'<header class="top">.*?</header>', lambda m: ust_bilgi(), h, count=1, flags=re.S)
        h = re.sub(r'<div class="mmenu" id="mMenu".*?<!-- /mMenu -->', '', h, count=1, flags=re.S)
        _tb = list(re.finditer(r'\n*<nav class="tabbar"[^>]*>(?:(?!</nav>).)*</nav>', h, flags=re.S))
        for n, _m in enumerate(reversed(_tb)): h = h[:_m.start()] + ('' if n < len(_tb) - 1 else TABBAR) + h[_m.end():]
    if f == 'kategori':
        h = main_degis(h, KAT_MAIN)
        h = re.sub(r'<title>[^<]*</title>', '<title>Ürünler | ' + AD_YER + '</title>', h, count=1)
        h = re.sub(r"const KATL = \{ pompa: \[.*?\] \};", "const KATL = new Proxy({}, { get: (o, k) => ['Ürünler', '', ''] });", h, count=1, flags=re.S)
    if f == 'ana-sayfa':
        h = main_degis(h, '<main class="mkAna" id="mkAna">' + ana_html() + ANA_GIZLI + '</main>')
        h = re.sub(r'<title>[^<]*</title>', '<title>' + AD_YER + ': Online Market, Taze Meyve Sebze ve Günlük Alışveriş</title>', h, count=1)
        h = re.sub(r'(<meta name="description" content=")[^"]*(")', r'\g<1>Meyve ve sebze, et, süt ürünleri, temel gıda, içecek, temizlik ve kişisel bakım ürünleri. Teslimat saatini seçin, siparişiniz kapınıza gelsin.\g<2>', h, count=1)
    if f == 'hakkimizda': h = h.replace('__HAKKIMIZDA__', 'Günlük market alışverişinizi tek sepette tamamlayabilmeniz için taze ürünlerden temel gıdaya, temizlikten kişisel bakıma geniş bir ürün yelpazesini çevrim içi sunuyoruz. Siparişinizi seçtiğiniz teslimat aralığında hazırlayıp kapınıza getiriyoruz.')
    h = h.replace('return t.length>0&&t.every(', 'return t.every(')
    for x in ('Tohum, bitki ya da marka arayın: domates, lavanta, Arzuman…', 'Pompa, marka ya da litre arayın: akülü, Uzman, 16 litre…', 'Pompa ara…', 'Ürün ara…', 'Mama, kum, oyuncak ya da marka arayın…'):
        h = h.replace('placeholder="' + x + '"', 'placeholder="Ürün, marka ya da kategori arayın"')
    h = h.replace('href="/kategori?k=pompa"', 'href="/kategori"').replace("'?q='+encodeURIComponent(v):'?k=sebze')", "'?q='+encodeURIComponent(v):'')")
    for x, y in HEX: h = h.replace(x, y).replace(x.upper(), y)
    for x, y in (('İlaçlama pompası', 'Market ürünü'), ('ilaçlama pompası', 'market ürünü'), ('İlaçlama Pompaları', 'Market Ürünleri'), ('ilaçlama pompaları', 'market ürünleri'),
                 ('İlaçlama rehberi', 'Tarifler'), ('İlaçlama Rehberi', 'Tarifler'), ('Pompaları incele', 'Ürünleri incele'), ('Tüm pompalar', 'Tüm ürünler'),
                 ('/^\\/matbaa-demo/', '/^\\/(?:matbaa|petshop|market)-demo/'), ('Sepetim | İlaçlama Pompası', 'Sepetim · ' + AD_YER), ('Ödeme | İlaçlama Pompası', 'Ödeme · ' + AD_YER)):
        h = h.replace(x, y)
    h = re.sub(r'<a class="wa3"[^>]*>.*?</a>', '', h, flags=re.S)
    BAS = {'sepet': 'Sepetim', 'odeme': 'Ödeme', 'hesabim': 'Hesabım', 'giris': 'Giriş yap', 'hakkimizda': 'Hakkımızda', 'iletisim': 'İletişim'}
    if f in BAS: h = re.sub(r'<title>[^<]*</title>', '<title>' + BAS[f] + ' · ' + AD_YER + '</title>', h, count=1)
    h = SAYFA.uygula(h, f)
    h = BLOG.uygula(h, f)
    if ust or f == 'odeme':  # market katmanı (ödeme sayfasının kendi sade başlığı var; teslimat seçimi ve minimum sepet için betik orada da çalışır): kategori verisi, ayar varsayılanları, biçim ve betik (her sayfada aynı)
        vk = '<script>window.MK_KAT=' + json.dumps(MK_KAT, ensure_ascii=False).replace('</', '<\\/') + ';window.MK_SAYFA=' + json.dumps(f) + ';</script>'
        h = h.replace('</head>', '<link rel="stylesheet" id="mkStil" href="' + CSS_YOL + '">' + vk + '</head>', 1)
        i = h.rfind('</body>'); h = h[:i] + '<script src="' + JS_YOL + '"></script>' + h[i:]
    return h

# ---------- görseller ----------
def gorseller(out):
    from PIL import Image, ImageDraw, ImageFont
    for n, s in (('mk-favicon-32.png', 32), ('mk-favicon-180.png', 180), ('mk-favicon-192.png', 192)):
        im = Image.new('RGB', (s, s), (14, 124, 102)); d = ImageDraw.Draw(im)
        r = s * 0.24; d.ellipse((s / 2 - r, s / 2 - r, s / 2 + r, s / 2 + r), fill=(229, 83, 45))
        b = io.BytesIO(); im.save(b, 'PNG'); out['/tohumexpress-foto/' + n] = ['image/png', 1, base64.b64encode(b.getvalue()).decode()]
    im = Image.new('RGB', (600, 600), (243, 246, 245)); d = ImageDraw.Draw(im)
    try: fn = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Medium.otf', 24)
    except Exception: fn = ImageFont.load_default()
    c = (172, 186, 181); d.rounded_rectangle((255, 220, 345, 292), radius=8, outline=c, width=4); d.ellipse((272, 236, 286, 250), outline=c, width=4); d.line((345, 276, 318, 252, 278, 292), fill=c, width=4, joint='curve')
    t = 'Görsel eklenecek'; w = d.textlength(t, font=fn); d.text(((600 - w) / 2, 318), t, fill=(120, 134, 129), font=fn)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=78); out['/tohumexpress-foto/mk-yer.webp'] = ['image/webp', 1, base64.b64encode(b.getvalue()).decode()]
    for k, x in FJ.items():
        if not isinstance(x, dict) or not re.fullmatch(r'[a-z0-9-]{2,60}', k) or not foto_var(k): continue
        p = os.path.join(FOTO, x.get('dosya') or k + '.webp')
        im = Image.open(p).convert('RGB')
        en = 1280 if k.startswith('hero') else 720 if k.startswith('banner') else 800 if k.startswith('blog') else 300  # kategori görseli küçük daire/kart: 300 px yeterli
        q = 52 if k.startswith('hero') else 56 if k.startswith(('banner', 'blog')) else 66
        im.thumbnail((en, en)); bb = io.BytesIO(); im.save(bb, 'WEBP', quality=q, method=6); veri = bb.getvalue()
        if len(veri) > os.path.getsize(p): veri = open(p, 'rb').read()
        out['/tohumexpress-foto/mk-' + k + '.webp'] = ['image/webp', 1, base64.b64encode(veri).decode()]

# ---------- demo ürünleri ----------
def demo_urunler():
    gercek = _oku('urunler.json', None)
    L = (gercek or {}).get('urunler') if isinstance(gercek, dict) else None
    kaynak = 'gercek' if L else 'ornek'
    if not L: L = (_oku('urunler-ornek.json', {}) or {}).get('urunler', [])
    alt_ad = {(a['slug'], b['slug']): b['ad'] for a in AGAC for b in a['alt']}
    out = []
    for u in L:
        if not isinstance(u, dict) or not re.fullmatch(r'[a-z0-9-]{2,120}', u.get('slug') or ''): continue
        yol = u.get('kategori_yolu') or ['', '']
        tart = bool(u.get('tartili'))
        f = float(u.get('fiyat') or 0); e = float(u['eski']) if u.get('eski') else None
        x = {k: u.get(k) for k in ('slug', 'ad', 'marka', 'miktar', 'olcu', 'olcu_birim', 'mensei', 'ozellik', 'kisa', 'icindekiler', 'alerjen', 'saklama', 'raf_omru', 'besin',
                                    'tur', 'kullanim', 'uyari', 'yas_beden', 'cok_satan', 'stok') if u.get(k) not in (None, '', [])}
        x.update({'kat': yol[0], 'alt': yol[1] if len(yol) > 1 else '', 'alt_ad': alt_ad.get(tuple(yol[:2]), ''), 'tartili': tart, 't': str(u.get('olusturma') or '')[:16],
                  # tartılı üründe satış birimi 0,5 kg: sepet ve ödeme altyapısı tam sayı adetle çalışır (1 adet = 0,5 kg)
                  'fiyat': round(f / 2, 2) if tart else f, 'eski': (round(e / 2, 2) if tart else e) if e else None})
        if kaynak == 'gercek' and isinstance(u.get('aciklama'), str): x['aciklama'] = u['aciklama']
        out.append(x)
    return out, kaynak

def dosyalar():
    IP = _ip()
    IP.V = SAB; IP.AD, IP.ALAN = AD_YER, ALAN_YER
    GRUP = [(a['ad'], a['slug'], a.get('kisa', '')) for a in AGAC]
    IP.KAT = GRUP; IP.ADRES = {a['ad']: KLINK(a) for a in AGAC}; IP.KATK = lambda ad: next((KLINK(a) for a in AGAC if a['ad'] == ad), '/kategori')
    IP.RENK = RENK; IP.METIN = METIN
    IP.menu_html = lambda: '<nav class="ust-nav" aria-label="Kategoriler"><ul></ul></nav>'
    IP.mobil_menu = lambda: '<div class="kl"></div>'
    IP.ana_sayfa = lambda h: h; IP.gorseller = gorseller
    IP.arama_ekle = lambda h: re.sub(r'<!-- URUNBUL --><script src="/urunbul/kopru\.js"></script><script src="/urunbul/pm-search\.js"[^>]*></script>', '', h)
    F = IP.dosyalar()
    out = {}
    for yol, v in F.items():
        if yol.endswith('.html'):
            if re.search(r'panel|eposta', yol): continue
            f = yol.split('tohumexpress-', 1)[1][:-5]
            out[ON + yol] = [v[0], v[1], TEMA_RENK.uygula(donustur(v[2], f), 'market')]
        elif yol.startswith('/tv-') or '/mk-' in yol:
            out[yol] = v
    out[CSS_YOL] = ['text/css; charset=utf-8', 0, GENEL_CSS]
    out[JS_YOL] = ['application/javascript; charset=utf-8', 0, GENEL_JS]
    L, kaynak = demo_urunler()
    out[ON + '/ornek-urunler.json'] = ['application/json; charset=utf-8', 0, json.dumps({'kaynak': kaynak, 'urunler': L}, ensure_ascii=False, separators=(',', ':'))]
    out[ON + '/blog-demo.json'] = ['application/json; charset=utf-8', 0, BLOG.demo()]
    return out

if __name__ == '__main__':
    F = dosyalar()
    if '--olc' in sys.argv:
        import gzip
        top = 0
        for k, v in sorted(F.items()):
            n = len(v[2].encode()); top += n; print(f'{n:>9}  {k}')
        print('toplam', top, 'sıkıştırılmış ~', len(gzip.compress(json.dumps(F).encode())))
    if '--yaz' in sys.argv:  # sayfaları incelemek için klasöre yazar
        d = sys.argv[sys.argv.index('--yaz') + 1]; os.makedirs(d, exist_ok=True)
        for k, v in F.items():
            if k.endswith('.html') or k.endswith('.json'): open(os.path.join(d, k.split('/')[-1]), 'w', encoding='utf-8').write(v[2])
