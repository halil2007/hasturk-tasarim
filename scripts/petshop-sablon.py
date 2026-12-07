#!/usr/bin/env python3
# Tema havuzu: "Pet Shop" şablon seti (Matbaa ve Promosyon temasıyla aynı mimari: scripts/matbaa-sablon.py).
# Sıfırdan yazılmaz: ilaclamapompasi yayın hattı (TE taslak sayfaları → başka sektör dönüşümü) aynen çalıştırılır,
# yalnız sektöre özgü parçalar (renk, yazı tipi, tek satır üst menü, ana sayfa, metinler, logo, arama) bu betikte değiştirilir.
# Sepet, ödeme, üyelik, hesabım, yasal sayfalar ve ortak betikler İP/TE hattındakiyle aynıdır.
#
# Girdi (veri/petshop/): kategoriler.json (ağaç), metinler.json, kategori-metinleri.json, foto/foto.json + foto/*.webp,
#   urunler.json (gerçek katalog; varsa demo bunu gösterir) ya da urunler-ornek.json. Eksik dosyada yerleşik varsayılanlar kullanılır.
#   Şablon parçaları: veri/petshop/sablon/ (ana-sayfa.html, arama.html, hakkimizda.html, yorumlar.json, urunler.json).
# Çıktı: { '/~petshop/tohumexpress-<sayfa>.html': [tür, 0, html], '/tohumexpress-foto/ps-*.webp|png': …, '/~petshop/ornek-urunler.json' }
# Marka: "Firma Adı" yer tutucusu ve alan adı yer tutucusu (petshop-alan.invalid) çalışma anında tema-havuz.js'te doldurulur.
#
#   python3 scripts/petshop-sablon.py --olc     # sayfa boyutlarını yazdırır
import html as H, importlib.util, io, base64, json, os, re, sys, unicodedata
from urllib.parse import quote

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(KOK, 'veri', 'petshop')
SAB = os.path.join(V, 'sablon')
FOTO = os.path.join(V, 'foto')
ON = '/~petshop'
ALAN_YER = 'petshop-alan.invalid'
AD_YER = 'Firma Adı'
ESIK = '975'  # mağaza ayarındaki ücretsiz kargo eşiğinin varsayılanı; çalışma anında magazaUygula "975 TL" kalıbını günceller

def _oku(ad, vars=None):
    p = os.path.join(V, ad)
    if not os.path.exists(p): return vars
    try: return json.load(open(p, encoding='utf-8'))
    except Exception: return vars

def _ip():
    spec = importlib.util.spec_from_file_location('ip_petshop', os.path.join(KOK, 'scripts', 'ilaclamapompasi-yayinla.py'))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

import importlib.util as _iu
_sp = _iu.spec_from_file_location('ps_filtre', os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'veri', 'petshop', 'sablon', 'filtre.py')); FILTRE = _iu.module_from_spec(_sp); _sp.loader.exec_module(FILTRE)
_sp = _iu.spec_from_file_location('tema_renk', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tema_renk.py')); TEMA_RENK = _iu.module_from_spec(_sp); _sp.loader.exec_module(TEMA_RENK)
_sp = _iu.spec_from_file_location('ps_blog', os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'veri', 'petshop', 'sablon', 'blog.py')); BLOG = _iu.module_from_spec(_sp); _sp.loader.exec_module(BLOG)  # blog: liste ve yazı şablonu
_sp = _iu.spec_from_file_location('ps_menu', os.path.join(KOK, 'veri', 'petshop', 'sablon', 'menu.py')); MENU = _iu.module_from_spec(_sp); _sp.loader.exec_module(MENU)  # telefon yan menüsü ve Ürün Bul
OZ_JS = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'veri', 'petshop', 'sablon', 'ozellik.js'), encoding='utf-8').read()
_sp2 = _iu.spec_from_file_location('ps_sayfalar', os.path.join(SAB, 'sayfalar.py')); SAYFA = _iu.module_from_spec(_sp2); _sp2.loader.exec_module(SAYFA)  # ürün, hesabım, giriş: veri/petshop/sablon/sayfalar.py
def nrm(s):  # Türkçe harf duyarsız karşılaştırma anahtarı
    s = str(s or '').replace('İ', 'i').replace('I', 'ı').lower()
    s = s.translate(str.maketrans('ıışğüöç', 'iisguoc'))
    s = unicodedata.normalize('NFKD', s); s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

# ---------- kategori ağacı ----------
VARS_AGAC = [
    {'slug': 'kedi', 'ad': 'Kedi', 'kisa': 'Mama, konserve, ödül maması, kum ve bakım ürünleri', 'alt': [
        {'slug': 'kedi-mamasi', 'ad': 'Kedi Maması', 'alt': [{'slug': 'yetiskin-kedi-mamasi', 'ad': 'Yetişkin Kedi Maması'}, {'slug': 'kisirlastirilmis-kedi-mamasi', 'ad': 'Kısırlaştırılmış Kedi Maması'}, {'slug': 'yavru-kedi-mamasi', 'ad': 'Yavru Kedi Maması'}]},
        {'slug': 'kedi-konserve-mamasi', 'ad': 'Kedi Konserve Maması'}, {'slug': 'kedi-odul-mamasi', 'ad': 'Kedi Ödül Maması'},
        {'slug': 'kedi-kumu', 'ad': 'Kedi Kumu', 'alt': [{'slug': 'kedi-kumu-koku-giderici', 'ad': 'Kedi Kumu Koku Giderici'}]},
        {'slug': 'kedi-aksesuarlari', 'ad': 'Kedi Aksesuarları'},
        {'slug': 'kedi-vitamin-ek-besin', 'ad': 'Vitaminler ve Ek Besinler', 'alt': [{'slug': 'kedi-macunu', 'ad': 'Kedi Macunu'}, {'slug': 'kedi-cimi', 'ad': 'Kedi Çimi'}]}]},
    {'slug': 'kopek', 'ad': 'Köpek', 'kisa': 'Kuru ve yaş mama, ödül maması ve aksesuarlar', 'alt': [
        {'slug': 'kopek-mamasi', 'ad': 'Köpek Maması', 'alt': [{'slug': 'yetiskin-kopek-mamasi', 'ad': 'Yetişkin Köpek Maması'}, {'slug': 'yavru-kopek-mamasi', 'ad': 'Yavru Köpek Maması'}]},
        {'slug': 'kopek-konserve-mamasi', 'ad': 'Köpek Konserve Maması'}, {'slug': 'kopek-odul-mamasi', 'ad': 'Köpek Ödül Maması'}, {'slug': 'kopek-aksesuarlari', 'ad': 'Köpek Aksesuarları'}]},
    {'slug': 'kus', 'ad': 'Kuş', 'kisa': 'Yem, kafes ve kafes aksesuarları', 'alt': [{'slug': 'kus-yemi', 'ad': 'Kuş Yemi'}, {'slug': 'kus-kafes-aksesuar', 'ad': 'Kafes ve Aksesuarlar'}, {'slug': 'kus-vitamin', 'ad': 'Kuş Vitaminleri'}]},
    {'slug': 'akvaryum', 'ad': 'Akvaryum ve Balık', 'kisa': 'Balık yemi, akvaryum ekipmanı ve su bakımı', 'alt': [{'slug': 'balik-yemi', 'ad': 'Balık Yemi'}, {'slug': 'akvaryum-ekipmanlari', 'ad': 'Akvaryum Ekipmanları'}, {'slug': 'su-bakimi', 'ad': 'Su Bakım Ürünleri'}]},
    {'slug': 'kemirgen', 'ad': 'Kemirgen ve Küçük Hayvan', 'kisa': 'Hamster, tavşan ve guinea pig için yem ve kafes', 'alt': [{'slug': 'kemirgen-yemi', 'ad': 'Kemirgen Yemi'}, {'slug': 'kemirgen-kafes-talas', 'ad': 'Kafes ve Talaş'}, {'slug': 'kemirgen-odul', 'ad': 'Ödül ve Kemirme Ürünleri'}]},
]
_K = _oku('kategoriler.json', {}) or {}
AGAC = [a for a in (_K.get('agac') or VARS_AGAC) if a.get('menude', True)]
AGAC.sort(key=lambda a: a.get('sira', 99))
for a in AGAC: a['alt'] = sorted([b for b in a.get('alt', []) if b.get('menude', True)], key=lambda b: b.get('sira', 99))
KISA = lambda a: a.get('kisa_ad') or re.sub(r'\s+(ürünleri|Ürünleri)$', '', a['ad'].split(' ve ')[0]).strip()  # menüdeki kısa ad: "Akvaryum ve Balık" → "Akvaryum"
KLINK = lambda a, b=None: '/kategori?k=' + a['slug'] + ('&alt=' + quote(b['ad']) if b else '')
KLINK_H = lambda a, b=None: H.escape(KLINK(a, b))
GRUP = [(a['ad'], a['slug'], a.get('kisa', '')) for a in AGAC]
LINK = lambda ad: next((KLINK(a) for a in AGAC if a['ad'] == ad), '/kategori')
PS_KAT = {a['slug']: [a['ad'], a.get('kisa', ''), [b['ad'] for b in a.get('alt', [])]] for a in AGAC}

# ---------- fotoğraflar (veri/petshop/foto/foto.json) ----------
FJ = {}
try: FJ = json.load(open(os.path.join(FOTO, 'foto.json'), encoding='utf-8'))
except Exception: FJ = {}
if isinstance(FJ, dict) and isinstance(FJ.get('fotolar'), dict): FJ = FJ['fotolar']
ES = {'hero-kopek': 'hero-kopek-gezinti', 'hero-karisik': 'hero-kedi-kopek-mama', 'banner-yatak': 'banner-kopek-yatak', 'banner-tasima': 'banner-kedi-tasima', 'kat-akvaryum': 'tur-balik'}  # içerik anahtarı → foto.json anahtarı
_es = lambda k: k if k in FJ else ES.get(k) or ('tur-' + k[4:] if k.startswith('kat-') else k)
def foto_var(k): k = _es(k); x = FJ.get(k) if isinstance(FJ, dict) else None; return bool(x and os.path.exists(os.path.join(FOTO, x.get('dosya') or (k + '.webp'))))
def foto(k): return '/tohumexpress-foto/ps-' + _es(k) + '.webp' if foto_var(k) else '/tohumexpress-foto/ps-yer.webp'
def foto_alt(k, vars=''): x = FJ.get(_es(k)) if isinstance(FJ, dict) else None; return (x or {}).get('alt') or vars

# ---------- metinler (veri/petshop/metinler.json; eksik alanlar varsayılanla) ----------
VARS_METIN = {
    'hero': [
        {'foto': 'hero-kedi', 'etiket': 'Kedi', 'baslik': 'Kediniz için mama, kum ve bakım', 'metin': 'Yaşına, kısırlaştırılıp kısırlaştırılmadığına ve damak zevkine göre kuru ve yaş mamalar; topaklanan ve kokusuz kumlar.', 'dugme': 'Kedi ürünleri', 'link': '/kategori?k=kedi'},
        {'foto': 'hero-kopek', 'etiket': 'Köpek', 'baslik': 'Köpeğinizin günlük ihtiyaçları', 'metin': 'Irk büyüklüğü ve yaşa göre kuru mamalar, konserveler, ödül mamaları ve gezdirme aksesuarları.', 'dugme': 'Köpek ürünleri', 'link': '/kategori?k=kopek'},
        {'foto': 'hero-karisik', 'etiket': 'Tüm evcil hayvanlar', 'baslik': 'Kedi, köpek, kuş, balık ve kemirgen', 'metin': 'Türüne göre düzenlenmiş kategorilerde aradığınız ürünü kolayca bulun.', 'dugme': 'Tüm ürünler', 'link': '/kategori'}],
    'banner': [
        {'foto': 'banner-yatak', 'ust': 'Kedi ve köpek', 'baslik': 'Yatak, tırmalama ve oyuncak', 'link': '/kategori?k=kedi&alt=' + quote('Kedi Aksesuarları'), 'dugme': 'Aksesuarlar'},
        {'foto': 'banner-tasima', 'ust': 'Yolculuk ve veteriner', 'baslik': 'Taşıma çantaları ve tasmalar', 'link': '/kategori?k=kopek&alt=' + quote('Köpek Aksesuarları'), 'dugme': 'İncele'}],
    'guven': [
        {'ikon': 'kargo', 'baslik': '{kargo_esik} TL üzeri ücretsiz kargo', 'metin': 'Altındaki siparişlerde sabit kargo ücreti'},
        {'ikon': 'kart', 'baslik': 'Güvenli ödeme', 'metin': '3D Secure ile kart ve havale'},
        {'ikon': 'iade', 'baslik': '14 gün içinde iade', 'metin': 'Açılmamış ürünlerde cayma hakkı'},
        {'ikon': 'destek', 'baslik': 'Ürün seçiminde destek', 'metin': 'Telefon ve WhatsApp ile bize ulaşın'}],
    'bolum': {'tur': ['Türüne göre alışveriş', 'Evcil dostunuzun türünü seçin, ihtiyacı olan ürünlere hızlıca ulaşın.'],
              'indirim': ['İndirimdeki ürünler', 'Fiyatı düşen mama ve bakım ürünleri.'],
              'kedi': ['Kedi ürünleri', 'Kuru ve yaş mama, kum ve bakım.'], 'kopek': ['Köpek ürünleri', 'Mama, ödül maması ve aksesuar.'],
              'rehber': ['Mama seçim rehberi', 'Doğru mamayı seçmek için bilmeniz gerekenler.']},
    'kampanya': {'etiket': 'Mama değişikliği', 'baslik': 'Yeni mamaya geçişi kademeli yapın', 'metin': 'Mamayı aniden değiştirmek sindirimi bozabilir. Genel öneri, eski mamaya yenisini 7–10 gün boyunca giderek artan oranda karıştırmaktır. Evcil hayvanınızın özel bir sağlık durumu varsa veterinerinize danışın.',
                 'dugme': 'Mamaları incele', 'link': '/kategori?k=kedi&alt=' + quote('Kedi Maması'), 'foto': 'hero-karisik'},
    'rehber': [
        {'foto': 'rehber-1', 'baslik': 'Yaşa göre mama', 'metin': 'Yavru, yetişkin ve yaşlı dönemde enerji ve besin ihtiyacı değişir. Ambalajdaki yaş aralığına ve besleme tablosuna bakın.', 'link': '/kategori?k=kedi&alt=' + quote('Kedi Maması'), 'dugme': 'Kedi mamaları'},
        {'foto': 'rehber-2', 'baslik': 'Kısırlaştırılmış kediler', 'metin': 'Kısırlaştırma sonrası enerji ihtiyacı azalabilir; kilo kontrolüne yönelik formüller bu dönem için hazırlanır.', 'link': '/kategori?k=kedi&alt=' + quote('Kedi Maması'), 'dugme': 'Mamalara bak'},
        {'foto': 'rehber-3', 'baslik': 'Kuru ve yaş mama', 'metin': 'Kuru mama pratik ve uzun ömürlüdür; yaş mama su alımını destekler. İkisi birlikte de kullanılabilir.', 'link': '/kategori?k=kopek', 'dugme': 'Köpek mamaları'}],
    'sss': [
        {'soru': 'Siparişim ne zaman kargoya verilir?', 'cevap': 'Stokta olan ürünler genellikle 1–2 iş günü içinde kargoya verilir; kargo takip bilgisi e-posta ile gönderilir.'},
        {'soru': 'Mama iade edilebilir mi?', 'cevap': 'Ambalajı açılmamış ürünlerde teslimattan sonra 14 gün içinde cayma hakkınızı kullanabilirsiniz. Ayrıntılar Teslimat ve İade sayfasındadır.'},
        {'soru': 'Hangi mamayı seçeceğimden emin değilim.', 'cevap': 'Evcil hayvanınızın türünü, yaşını ve varsa özel durumunu yazın; uygun seçenekleri birlikte değerlendirelim. Sağlık sorunlarında veterinerinize danışın.'},
        {'soru': 'Kargo ücreti ne kadar?', 'cevap': '{kargo_esik} TL ve üzeri siparişlerde kargo ücretsizdir; altındaki siparişlerde sabit kargo ücreti sepette gösterilir.'}],
    'bulten': {'baslik': 'Kampanya ve yeni ürünlerden haberdar olun', 'metin': 'Ayda en fazla bir e-posta: yeni ürünler, kampanyalar ve bakım önerileri.'},
    'hakkimizda': 'Evcil hayvanlarınızın günlük ihtiyaçlarını tek yerden karşılayabilmeniz için kedi, köpek, kuş, akvaryum ve kemirgen ürünlerini çevrim içi satıyoruz. Ürünleri türüne ve yaşına göre düzenliyor, ürün sayfalarında içerik ve kullanım bilgisini açıkça paylaşıyoruz.',
    'alt_bilgi': 'Kedi, köpek, kuş, akvaryum ve kemirgen ürünleri. Mama, kum, ödül maması ve aksesuarları türüne göre düzenlenmiş kategorilerde bulun.',
    'seo': {'title': AD_YER + ': Kedi ve Köpek Maması, Kum ve Evcil Hayvan Ürünleri', 'description': 'Kedi ve köpek maması, konserve, ödül maması, kedi kumu, kuş, akvaryum ve kemirgen ürünleri. Türüne ve yaşına göre ürün seçin, fiyatları karşılaştırın.'},
}
_M = _oku('metinler.json', {}) or {}
def M(k):  # metinler.json'daki alan, yoksa varsayılan (biçim uyuşmazsa varsayılan)
    v = _M.get(k); d = VARS_METIN.get(k)
    if v is None: return d
    if isinstance(d, list) and not (isinstance(v, list) and v and isinstance(v[0], dict)): return d
    if isinstance(d, dict) and not isinstance(v, dict): return d
    if isinstance(d, dict): return {**d, **v}
    return v
def T(s): return str(s or '').replace('{kargo_esik}', ESIK).replace('{magaza}', AD_YER).replace('{firma_adi}', AD_YER).replace('{telefon}', '0505 118 29 29').replace('{eposta}', 'info@hasturkgubre.com.tr')

# ---------- renk, metin ----------
# Sıcak, güven veren palet: derin lacivert (ana) + mercan turuncu (vurgu) + açık krem zemin
RENK = {'--g: #1d6b34': '--g: #1E4E8C', '--g-d: #0f4220': '--g-d: #173E70', '--g-dd: #0a2e16': '--g-dd: #13294B', '--g-l: #6fae3c': '--g-l: #2E8B57',
        '--g-s: #eef5e8': '--g-s: #EAF1FA', '--o: #f08a00': '--o: #F26B3A', '--o-d: #c86f00': '--o-d: #D9521F', '--o-s: #fff3e2': '--o-s: #FFF0E8',
        '--cream: #f5f7f4': '--cream: #F6F7F9', '--sand: #eef1ec': '--sand: #EEF0F3', '--ink: #17201a': '--ink: #1D2738',
        '--muted: #5d685f': '--muted: #5E6878', '--line: #e3e7e1': '--line: #E6E8EC'}
BUL = M('bulten') or {}
METIN = [
    ('Her tohumda ekim zamanı, derinlik ve çimlenme bilgisi', 'Mama, kum ve aksesuar: türüne ve yaşına göre seçin'),
    ('Ekim zamanı geldiğinde haber verelim', T(BUL.get('baslik'))),
    ('Ayda bir e-posta: o ay ne ekilir, yeni gelen tohumlar.', T(BUL.get('alt') or BUL.get('metin'))),
    ('Abone olarak ekim hatırlatmaları ve yeni ürünlerle', 'Abone olarak kampanyalar ve yeni ürünlerle'),
    ('Sebze, çiçek, çim, aromatik ve ata tohumları; fide toprağı ve doğal gübreler. Her tohumda ekim bilgisiyle.', T((M('alt_bilgi') or {}).get('tanitim') if isinstance(M('alt_bilgi'), dict) else M('alt_bilgi'))),
    ('<b>Bize sorun</b> ekim ve bakım', '<b>Bize sorun</b> ürün seçimi'), ('Ekim rehberi ve ürün detayları ↓', 'Ürün bilgisi ve detaylar ↓'),
    ('Bu ay ekebileceğiniz tohumlara göz atın.', 'Evcil hayvan ürünlerimize göz atın.'), ('Bu ay ne ekilir? →', 'Ürünleri incele →'),
    ('Ekim zamanı hatırlatmaları ve yeni tohumlardan e-posta ile haberdar olmak istiyorum.', 'Kampanya ve yeni ürünlerden e-posta ile haberdar olmak istiyorum.'),
    ('Tohumlarınız, siparişleriniz ve ekim takviminiz tek yerde.', 'Siparişleriniz, favorileriniz ve adresleriniz tek yerde.'),
    ('Aldığınız tohumların ekim zamanı gelince hatırlatalım', 'Siparişinizin durumunu adım adım takip edin'),
    ('Sipariş, ürün ve ekim konusundaki', 'Sipariş, ürün ve mama seçimi konusundaki'), ('Ürün ve ekim sorusu', 'Ürün ve mama sorusu'),
    ('Ekim ve yetiştirme rehberi →', 'Bakım rehberi →'), ('Tüm tohumlar →', 'Tüm ürünler →'),
    ('Ekim ve yetiştirme rehberi', 'Bakım rehberi'),
    ('Ne zaman ne ekilir, fide nasıl yetiştirilir, sebze yatağı nasıl kurulur: tohumdan hasada uygulamalı bilgiler.', 'Mama seçimi, beslenme, tüy ve kum bakımı üzerine uygulamalı bilgiler.'),
    ('>Ekim rehberi<', '>Bakım rehberi<'), (' | Sebze, Çiçek ve Ata Tohumları', ' | Evcil Hayvan Ürünleri'),
]

# ---------- üst menü: tek satır (logo · Kategoriler + türler · arama · hesap · favori · sepet) ----------
OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
def _alt_ul(a):
    def li(b):
        ic = ''.join(f'<li class="ps-l3"><a href="{KLINK_H(a, c)}">{H.escape(c["ad"])}</a></li>' for c in b.get('alt', []))
        return f'<li><a href="{KLINK_H(a, b)}">{H.escape(b["ad"])}</a></li>' + ic
    return ''.join(li(b) for b in a.get('alt', []))
def menu_html():
    tum = ''.join(f'<li class="ps-grp"><a class="ps-gb" href="{KLINK_H(a)}"><img src="{foto("kat-" + a["slug"])}" alt="" loading="lazy" width="40" height="40">{H.escape(a["ad"])}</a>'
                  f'<ul>{"".join(f"<li><a href=\"{KLINK_H(a, b)}\">{H.escape(b["ad"])}</a></li>" for b in a.get("alt", []))}</ul></li>' for a in AGAC)
    li = (f'<li class="md ps-tum"><a href="/kategori" class="mdl"><svg class="ps-hb" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>Kategoriler{OK}</a>'
          f'<div class="mega"><div class="wrap mg"><div class="ms ps-ms"><div class="mh"><b>Tüm kategoriler</b><a href="/kategori">Tüm ürünler ›</a></div><ul class="ps-tg">{tum}</ul></div></div></div></li>')
    for a in AGAC:
        yan = (f'<a class="ps-myan" href="{KLINK_H(a)}"><img src="{foto("kat-" + a["slug"])}" alt="{H.escape(foto_alt("kat-" + a["slug"], a["ad"]))}" loading="lazy">'
               f'<span><b>{H.escape(a["ad"])}</b><small>{H.escape(a.get("kisa", ""))}</small><i>Tümünü gör ›</i></span></a>')
        li += (f'<li class="md ps-tur"><a href="{KLINK_H(a)}" class="mdl">{H.escape(KISA(a))}{OK}</a>'
               f'<div class="mega"><div class="wrap mg"><div class="ms"><div class="mh"><b>{H.escape(a["ad"])}</b><a href="{KLINK_H(a)}">Tümünü gör ›</a></div><ul>{_alt_ul(a)}</ul></div>{yan}</div></div></li>')
    return '<nav class="ust-nav" aria-label="Kategoriler"><ul>' + li + '</ul></nav>'

def mobil_menu():
    ok = '<svg class="ps-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>'
    k = ''
    for a in AGAC:
        alt = ''.join(f'<a href="{KLINK_H(a, b)}">{H.escape(b["ad"])}</a>' for b in a.get('alt', []))
        k += (f'<details class="ac ps-mac"><summary><img src="{foto("kat-" + a["slug"])}" alt="" loading="lazy">{H.escape(a["ad"])}</summary>'
              f'<div class="alt"><a href="{KLINK_H(a)}"><b>Tüm {H.escape(KISA(a).lower())} ürünleri</b></a>{alt}</div></details>')
    return f'<div class="kl">\n   <a class="ps-ml ps-mlt" href="/kategori">Tüm ürünler{ok}</a>\n   {k}\n  </div>'

# ---------- ana sayfa ----------
IK = {  # küçük işlevsel ikonlar (güven şeridi)
    'kargo': '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/>',
    'kart': '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>',
    'iade': '<path d="M4 12a8 8 0 1 0 2.3-5.6"/><path d="M4 4v4h4"/>',
    'destek': '<path d="M21 12a8 8 0 0 1-11.6 7.2L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 11h.01M12 11h.01M15 11h.01"/>',
    'guven': '<path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    'saat': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
}
def svg(k): return f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{IK.get(k, IK["guven"])}</svg>'
def e(x): return H.escape(T(x))

def fk(*ks):  # ilk mevcut fotoğraf anahtarı (metinler.json anahtarı, sonra sözleşmedeki anahtar)
    for k in ks:
        if k and foto_var(k): return k
    return ks[0] if ks else ''
def MJ(*yol, vars=None):  # metinler.json içinde yol; yoksa varsayılan
    v = _M
    for k in yol:
        if not isinstance(v, dict) or k not in v: return vars
        v = v[k]
    return v
def ana_html():
    t = open(os.path.join(SAB, 'ana-sayfa.html'), encoding='utf-8').read()
    he = MJ('hero', vars=[]) or []
    h0 = he[0] if he else {}
    yb = MJ('yan_banner', vars=[]) or []
    # hero sağ: 3 fotoğraf (ana görsel + 2 yan afiş)
    fig = []
    ana_k = fk(h0.get('foto_anahtar'), 'hero-karisik', 'hero-kedi')
    fig.append((ana_k, h0.get('link') or '/kategori', 'Tüm ürünler', 'Kedi, köpek, kuş, balık ve kemirgen', AGAC[0]['slug'] if AGAC else ''))
    yed = ['hero-kedi', 'hero-kopek']; ykat = ['kedi', 'kopek']
    for n, b in enumerate(yb[:2]):
        k = fk(b.get('foto_anahtar'), ['banner-yatak', 'banner-tasima'][n], yed[n])
        fig.append((k, b.get('link') or '/kategori', b.get('ust') or '', b.get('baslik') or '', ykat[n]))
    trip = ''.join(f'<figure><a href="{H.escape(l)}"><img src="{foto(k)}" alt="{e(foto_alt(k, b2))}" data-yedek="{yk}"{"" if n == 0 else " loading=\"lazy\""}></a><figcaption><b>{e(b1)}</b>{e(b2)}</figcaption></figure>'
                   for n, (k, l, b1, b2, yk) in enumerate(fig))
    bas = T(h0.get('baslik') or 'Kedi ve köpeğiniz için mama, kum ve bakım ürünleri')
    # başlıktaki "mama, kum ve bakım" kısmı vurgulu (TE'deki <em> gibi)
    m = re.search(r'(mama.*)$', bas)
    h1 = H.escape(bas[:m.start()]) + '<em>' + H.escape(m.group(1)) + '</em>' if m else H.escape(bas)
    gv = ''.join(f'<div>{svg({"kilit": "kart"}.get(g.get("simge"), g.get("simge")))}<div><b>{e(g.get("baslik"))}</b><small>{e(g.get("metin"))}</small></div></div>' for g in (MJ('guven', vars=[]) or [])[:4])
    tg = MJ('turune_gore', vars={}) or {}
    tl = tg.get('turler') or [{'slug': a['slug'], 'ad': a['ad'], 'metin': a.get('kisa', ''), 'link': KLINK(a)} for a in AGAC]
    tur = ''.join(f'<a class="cat" data-k="{H.escape(x.get("slug", ""))}" href="{H.escape(x.get("link") or "/kategori")}"><img src="{foto(fk(x.get("foto_anahtar"), "kat-" + x.get("slug", "")))}" alt="{e(x.get("ad"))}" data-yedek="{H.escape(x.get("slug", ""))}" loading="lazy">'
                  f'<div class="tx"><b>{e(x.get("ad"))}</b><small>{e(x.get("metin"))}</small></div><span class="go" aria-hidden="true">→</span></a>' for x in tl)
    bb = MJ('bolum_basliklari', vars={}) or {}
    rafs = ''
    for key, tur_k, q, lk in (('indirimli', 'indirim', '', '/kategori'), ('kedi', 'kedi', 'mama|kum', '/kategori?k=kedi'), ('kopek', 'kopek', 'mama|ödül', '/kategori?k=kopek')):
        b = bb.get(key) or {}
        rafs += (f'<section class="blk wrap"><div class="head"><div><h2 class="serif">{e(b.get("baslik"))}</h2><p>{e(b.get("alt"))}</p></div>'
                 f'<a class="more" href="{H.escape(lk)}">{e(b.get("dugme") or "Tümünü gör")}</a></div>'
                 f'<div class="rail" data-ps-rail="{tur_k}"{" data-q=\"" + q + "\"" if q else ""}></div></section>')
    mr = MJ('mama_rehberi', vars={}) or {}
    IKR = ['<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', '<path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6z"/>', '<path d="M4 12a8 8 0 1 0 2.3-5.6"/><path d="M4 4v4h4"/>',
           '<path d="M3 12h18M6 12a6 6 0 0 0 12 0"/><path d="M8 8h8"/>', '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>', '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>']
    rh = ''.join(f'<div class="guide"><div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{IKR[n % 6]}</svg></div>'
                 f'<h3>{e(k.get("baslik"))}</h3><p>{e(k.get("metin"))}</p></div>' for n, k in enumerate(mr.get('kutular') or []))
    rafs += (f'<section class="blk wrap" id="rehber"><div class="head"><div><span class="eyb">Rehber</span><h2 class="serif">{e(mr.get("baslik") or "Mama seçim rehberi")}</h2><p>{e(mr.get("alt"))}</p></div></div>'
             f'<div class="guides ps6">{rh}</div></section>') if rh else ''
    sss = ''.join(f'<details><summary>{e(q.get("soru"))}</summary><p>{e(q.get("cevap"))}</p></details>' for q in (VARS_METIN['sss']))
    cols = ''.join(f'<div><b>{H.escape(a["ad"])}</b><ul>' + ''.join(f'<li><a href="{KLINK_H(a, b)}">{H.escape(b["ad"])}</a></li>' for b in a.get('alt', [])[:5]) + '</ul></div>' for a in AGAC[:4])
    sor = MJ('bize_sorun', vars={}) or {}
    sets = ''.join(f'<a href="{KLINK_H(a, b)}">{H.escape(b["ad"])}</a>' for a in AGAC[:2] for b in a.get('alt', [])[:2])
    ar = ' '.join(f'<a href="/kategori?q={quote(x)}">{x}</a>' for x in ['kedi maması', 'kedi kumu', 'köpek maması', 'ödül maması'])
    for a, b in (('__EYEBROW__', 'Kedi, köpek, kuş, akvaryum ve kemirgen'), ('__H1__', h1), ('__LEAD__', e(h0.get('alt'))), ('__BTN1__', e(h0.get('buton') or 'Alışverişe başla')),
                 ('__BTN1_L__', H.escape(h0.get('link') or '/kategori')), ('__ARANAN__', ar), ('__TRIP__', trip), ('__ESIK__', ESIK), ('__TRUST__', gv),
                 ('__B_TUR__', e(tg.get('baslik') or 'Türüne göre alışveriş')), ('__B_TUR_P__', e(tg.get('alt'))), ('__TUR__', tur), ('__RAFLAR__', rafs),
                 ('__SOR_B__', e(sor.get('baslik') or 'Hangi ürün size uygun?')), ('__SOR_M__', 'WhatsApp\'tan yazın, birlikte seçelim.'), ('__SETS__', sets),
                 ('__SEO_COLS__', cols), ('__SSS__', sss)):
        t = t.replace(a, b)
    return t

def ana_sayfa(IP):
    def f(h):
        i = h.find('<main'); j = h.find('</main>')
        return h[:h.find('>', i) + 1] + ana_html() + h[j:]
    return f

def gorseller(out):
    """Favicon (sade simge), nötr fotoğraf yer tutucusu ve veri/petshop/foto fotoğrafları (ps-<anahtar>.webp)."""
    from PIL import Image, ImageDraw, ImageFont
    for n, s in (('ps-favicon-32.png', 32), ('ps-favicon-180.png', 180), ('ps-favicon-192.png', 192)):
        im = Image.new('RGB', (s, s), (30, 78, 140)); d = ImageDraw.Draw(im)
        r = s * 0.22; d.ellipse((s / 2 - r, s / 2 - r, s / 2 + r, s / 2 + r), fill=(242, 107, 58))
        b = io.BytesIO(); im.save(b, 'PNG'); out['/tohumexpress-foto/' + n] = ['image/png', 1, base64.b64encode(b.getvalue()).decode()]
    im = Image.new('RGB', (800, 800), (243, 239, 233)); d = ImageDraw.Draw(im)  # sitenin diğer yer tutucularıyla aynı: düz zemin, ince görsel simgesi, küçük yazı
    try: f = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Medium.otf', 28)
    except Exception: f = ImageFont.load_default()
    c = (170, 160, 146); d.rounded_rectangle((350, 300, 450, 380), radius=8, outline=c, width=4); d.ellipse((370, 318, 386, 334), outline=c, width=4); d.line((450, 360, 420, 332, 375, 380), fill=c, width=4, joint='curve')
    t = 'Görsel eklenecek'; w = d.textlength(t, font=f); d.text(((800 - w) / 2, 410), t, fill=(120, 112, 100), font=f)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=80); out['/tohumexpress-foto/ps-yer.webp'] = ['image/webp', 1, base64.b64encode(b.getvalue()).decode()]
    if isinstance(FJ, dict):
        for k, x in FJ.items():
            if not isinstance(x, dict) or not re.fullmatch(r'[a-z0-9-]{2,60}', k): continue
            p = os.path.join(FOTO, x.get('dosya') or (k + '.webp'))
            if not os.path.exists(p): continue
            veri = open(p, 'rb').read()
            if len(veri) > 450_000:  # Worker paketine gömülür: büyük dosyalar küçültülür
                im = Image.open(p).convert('RGB'); im.thumbnail((1600, 1600)); bb = io.BytesIO(); im.save(bb, 'WEBP', quality=78); veri = bb.getvalue()
            out['/tohumexpress-foto/ps-' + k + '.webp'] = ['image/webp', 1, base64.b64encode(veri).decode()]

def kaynak_html():  # Kullanıcı isteği (Ara 2026): bu temada kaynakça gösterilmez; gösterilecek alanlar kullanıcıya sorulup onayla açılır.
    return ''
    L = []
    for k, x in (FJ.items() if isinstance(FJ, dict) else []):
        if not isinstance(x, dict) or not foto_var(k): continue
        lis = str(x.get('lisans') or '')
        if not re.search(r'\bBY\b', lis, re.I): continue
        yz = H.escape(str(x.get('yazar') or 'Bilinmiyor')); kn = str(x.get('kaynak') or '')
        kl = f'<a href="{H.escape(kn)}" rel="nofollow noopener" target="_blank">kaynak</a>' if re.match(r'^https://', kn) else H.escape(kn)
        L.append(f'<li>{H.escape(str(x.get("alt") or k))}: {yz} · {H.escape(lis)} · {kl}</li>')
    if not L: return ''
    return ('<details class="ps-kay"><summary>Görsel kaynakları</summary><p>Sitede kullanılan bazı fotoğraflar Creative Commons lisansıyla paylaşılmıştır:</p><ul>' + ''.join(L) + '</ul></details>'
            '<style>.ps-kay{margin-top:18px;background:#fff;border:1px solid var(--line);border-radius:16px;padding:0 20px}.ps-kay summary{cursor:pointer;font-weight:700;color:var(--g-dd);min-height:52px;display:flex;align-items:center}'
            '.ps-kay p{margin:0 0 8px;color:var(--muted);font-size:14px}.ps-kay ul{margin:0 0 16px;padding-left:18px;color:var(--muted);font-size:13.5px;line-height:1.6;overflow-wrap:anywhere}.ps-kay a{color:var(--g);text-decoration:underline}</style>')

# ---------- kategori sayfası: sol kategori ağacı, tür etiketleri, sıralama ----------
KAT_EK = '<style>' + (
    # sol panel: derli toplu, pet shop'a özgü gruplar (TE filtre arayüzü korunur)
    '#flt{background:#fff}#fBox .fg3 summary{font-size:14.5px;color:var(--g-dd);min-height:32px;align-items:center}#fBox .fg3 .op{gap:0}'
    '#fBox .fg3 label{font-size:14px;min-height:36px;padding:2px 0;color:#3A4456}#fBox .fg3 label em{background:#F2F4F7;border-radius:999px;padding:1px 8px;font-size:12px}'
    '#fBox .fg3.psUzun:not(.psAcik) .op label.psFz:not(:has(input:checked)){display:none}'
    '.psTum{border:0;background:none;font:inherit;font-size:13.5px;font-weight:700;color:var(--g);padding:8px 0 0;min-height:40px;cursor:pointer}'
    '.psAra{width:100%;height:40px;border:1px solid var(--line);border-radius:10px;padding:0 12px;font:inherit;font-size:14px;margin:0 0 6px;background:#fff}.psAra:focus{outline:2px solid var(--g-s);border-color:var(--g)}'
    '#fBox .psTek{display:grid;gap:0}'
    '.ps-agac{border-bottom:1px solid var(--line);padding:0 0 12px;margin:0 0 12px}.ps-agac>b{display:block;font-size:14.5px;color:var(--g-dd);margin:0 0 8px}'
    '.ps-agac ul{list-style:none;margin:0;padding:0}.ps-agac a{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:36px;padding:5px 10px;border-radius:10px;font-size:14px;color:#3A4456}.ps-agac a:hover{background:#F2F4F7}'
    '.ps-agac a small{color:var(--muted);font-size:12px}.ps-agac li.on>a{background:var(--g-s);color:var(--g);font-weight:700}.ps-agac li.ac>a{font-weight:700;color:var(--g-dd)}'
    '.ps-agac ul ul{margin:2px 0 6px 14px;border-left:2px solid var(--line);padding-left:6px}.ps-agac ul ul a{font-size:13.5px;min-height:34px}'
    '.psHiz{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}.psHiz button{border:1px solid var(--line);background:#fff;border-radius:999px;min-height:40px;padding:6px 14px;font:inherit;font-size:13.5px;font-weight:600;color:#3A4456;cursor:pointer}'
    '.psHiz button:hover{border-color:#C9CFD8}.psHiz button.on{border-color:var(--g);background:var(--g-s);color:var(--g)}.psHiz[hidden]{display:none!important}'
    '.psHiz .psSt{display:inline-flex;align-items:center;gap:6px}.psHiz .psSt::before{content:"";width:8px;height:8px;border-radius:50%;background:#12b76a}.psHiz .psSt small{font-size:12px;color:var(--muted)}'
    '.psSira{display:inline-flex;align-items:center;gap:8px;margin-left:auto}.psSira>span{font-size:14px;font-weight:600;color:var(--muted);white-space:nowrap}'
    '#actF button{border-radius:999px!important}#actF .clr{font-weight:700;color:var(--o-d)!important}'
    '.ps-bos{border:1px dashed var(--line);border-radius:16px;padding:28px 24px;text-align:center;background:#fff;margin:8px 0 24px}.ps-bos b{display:block;font-size:17px;color:var(--g-dd);margin-bottom:6px}.ps-bos p{margin:0 0 14px;color:var(--muted)}.ps-bos a{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;font-weight:700;color:var(--g)}'
    '.kt>section,.kt>aside{min-width:0}'
    '@media (max-width:860px){.ps-agac a,.ps-agac ul ul a{min-height:44px}.flt .fhead button{min-width:44px;min-height:44px;font-size:24px}#fBox .fg3 label{min-height:44px}.psHiz{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0 -16px 14px;padding:0 16px}.psHiz::-webkit-scrollbar{display:none}.psHiz button{flex:none;min-height:44px}}'
    ) + '</style><script>' + r"""
(function(){var d=document,acik={},kapali={},ara={};
 var es=function(x){return String(x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
 // uzun listeler: ilk 7 + "Tümünü göster"; 10'dan uzunsa arama kutusu. Açık/kapalı durumu yeniden çizimde korunur.
 window.psFbSonra=function(){var fb=d.getElementById('fBox');if(!fb)return;[].forEach.call(fb.querySelectorAll('details.fg3'),function(g){var sm=g.querySelector('summary'),ad=sm?sm.textContent.trim():'',op=g.querySelector('.op');if(!op)return;
   if(kapali[ad])g.open=false;else if(acik[ad])g.open=true;
   g.addEventListener('toggle',function(){if(g.open){acik[ad]=1;delete kapali[ad]}else{kapali[ad]=1;delete acik[ad]}});
   if(!g.querySelector('#gMin'))[].forEach.call(op.querySelectorAll('label.dis'),function(l){if(!l.querySelector('input:checked'))op.appendChild(l)});
   var L=op.querySelectorAll('label');if(L.length<=8||g.querySelector('#gMin'))return;g.classList.add('psUzun');if(acik['+'+ad])g.classList.add('psAcik');
   [].forEach.call(L,function(l,i){if(i>=7)l.classList.add('psFz')});
   if(L.length>10){var q=d.createElement('input');q.type='search';q.className='psAra';q.placeholder=ad+' ara';q.setAttribute('aria-label',ad+' içinde ara');q.value=ara[ad]||'';op.insertBefore(q,op.firstChild);
     var sz=function(){var t=q.value.trim().toLocaleLowerCase('tr');ara[ad]=q.value;if(t)g.classList.add('psAcik');else if(!acik['+'+ad])g.classList.remove('psAcik');[].forEach.call(L,function(l){l.style.display=t&&l.textContent.toLocaleLowerCase('tr').indexOf(t)<0?'none':''})};
     q.addEventListener('input',sz);if(q.value)sz()}
   var b=d.createElement('button');b.type='button';b.className='psTum';var yaz=function(){b.textContent=g.classList.contains('psAcik')?'Daha az göster':'Tümünü göster ('+L.length+')'};yaz();
   b.addEventListener('click',function(){g.classList.toggle('psAcik');if(g.classList.contains('psAcik'))acik['+'+ad]=1;else delete acik['+'+ad];yaz()});op.appendChild(b)})};
 addEventListener('DOMContentLoaded',function(){var q=new URLSearchParams(location.search),k=q.get('k')||'',alt=q.get('alt')||'',K=window.PS_KAT||{},fb=d.getElementById('fBox');
  var U=typeof URUN!=='undefined'?URUN:{},C=window.CANLI||{},say=function(s,a){return Object.keys(U).filter(function(x){var c=C[x]||{};return (typeof KAT_C!=='undefined'?KAT_C[x]:c.kategori)===s&&(!a||(c.alt||[]).indexOf(a)>=0)}).length};
  if(fb&&Object.keys(K).length){
   var h='<nav class="ps-agac" aria-label="Kategori ağacı"><b>Kategoriler</b><ul><li class="'+(k||q.get('q')?'':'on')+'"><a href="/kategori">Tüm ürünler<small>'+Object.keys(U).length+'</small></a></li>'+Object.keys(K).map(function(s){var a=K[s],on=s===k,n=say(s);if(!n&&!on)return '';
     return '<li class="'+(on?(alt?'ac':'on'):'')+'"><a href="/kategori?k='+s+'"'+(on&&!alt?' aria-current="page"':'')+'>'+es(a[0])+'<small>'+n+'</small></a>'+(on&&a[2].length?'<ul>'+a[2].map(function(b){var m=say(s,b);return m||b===alt?'<li class="'+(b===alt?'on':'')+'"><a href="/kategori?k='+s+'&alt='+encodeURIComponent(b)+'"'+(b===alt?' aria-current="page"':'')+'>'+es(b)+'<small>'+m+'</small></a></li>':''}).join('')+'</ul>':'')+'</li>'}).join('')+'</ul></nav>';
   fb.insertAdjacentHTML('beforebegin',h)}
  if(alt&&k&&K[k]){var kh=d.getElementById('kH'),kc=d.getElementById('kC');if(kh)kh.textContent=alt;if(kc)kc.innerHTML='<a href="/kategori?k='+k+'">'+es(K[k][0])+'</a> / '+es(alt);
   if(!say(k,alt)){var g=d.getElementById('grid');if(g){g.hidden=true;g.insertAdjacentHTML('afterend','<div class="ps-bos"><b>Bu kategoride henüz ürün yok.</b><p>'+es(K[k][0])+' kategorisindeki diğer ürünlere göz atabilirsiniz.</p><a href="/kategori?k='+k+'">Tüm '+es(K[k][0].toLocaleLowerCase('tr'))+' ›</a></div>')}}}});
})();
</script>"""

URUN_OZ = r"""<script>/* PS_OZET: ürün özetine yaş, özel ihtiyaç, protein ve ambalaj (ürün adından; yoksa satır eklenmez) */addEventListener('load',function(){try{if(typeof UU==='undefined'||!window.psOz)return;var o=psOz(UU),dl=document.querySelector('.side-box dl');if(!dl)return;
var es=function(x){return String(x).replace(/[&<>"]/g,'')},R=[['Mama tipi',o.tip.join(', ')],['Yaş dönemi',o.yas.join(', ')],['Özel ihtiyaç',o.ozel.join(', ')],['Ana protein / tat',o.tat.join(', ')],['Ambalaj',o.agrT]].filter(function(x){return x[1]});
var fy=[].filter.call(dl.querySelectorAll('dt'),function(d){return d.textContent.trim()==='Fiyat'})[0];R.forEach(function(x){var t=document.createElement('dt'),d=document.createElement('dd');t.textContent=x[0];d.textContent=es(x[1]);if(fy){dl.insertBefore(t,fy);dl.insertBefore(d,fy)}else{dl.append(t,d)}})}catch(e){}});</script>"""
# ---------- ürün sayfası: stok durumu açık (yalnız bu tema) ----------
# Seçili ürün/seçenek stokta yoksa: fiyatın üstünde "Stokta yok" etiketi, adet seçici pasif, "Tükeniyor · son N adet" etiketi gösterilmez
# (ortak AZG stoksuz seçenekte ürünün toplam az stoğunu gösteriyordu). Stoktaysa "Stokta" etiketi (Tükeniyor etiketi varsa o yeterli).
# Tükenmiş seçenek düğmesinde "Tükendi" yazar; telefondaki sabit satın al çubuğu da "Gelince haber ver" der. Sepete ekleme engeli ortak koddadır
# (stoksuz ürün/seçenek sepete girmez; düğme "Gelince haber ver" penceresini açar).
URUN_STOK = r"""<style>#psStok{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px 8px;margin:2px 0 12px;padding:8px 14px;border-radius:12px;font-weight:800;font-size:15px;line-height:1.3}
#psStok i{width:9px;height:9px;border-radius:50%;background:currentColor;flex:none}#psStok small{font-weight:600;font-size:13px}
#psStok.var{background:#ecfdf3;color:#067647;border:1.5px solid #abefc6}#psStok.yok{background:#fef3f2;color:#b42318;border:1.5px solid #fecdca}#psStok.gizli{display:none}
.buy .qty button:disabled,.buy .qty input:disabled{opacity:.4;cursor:not-allowed}
.buy .vb button.yok{text-decoration:none!important}.buy .vb button.yok small{text-decoration:line-through}.buy .vb button.yok::after{content:"Tükendi";display:block;margin-top:2px;font-size:11.5px;font-weight:800;color:#b42318}
#psStok.yok small{flex-basis:100%;font-weight:600}</style>
<script>/* PS_STOK */(function(){var d=document,es=function(x){return String(x).replace(/[&<>"]/g,'')};
var sar=function(){if(!window.AZG||AZG.__ps)return;var az=AZG;window.AZG=function(s,v){if(v===''&&typeof VARY!=='undefined'&&VARY[s]){var e=d.getElementById('azUst');if(e)e.remove();return}return az(s,v)};AZG.__ps=1};sar();
function durum(){var b=d.querySelector('.buy'),p=b&&b.querySelector('.price');if(!p||typeof UU==='undefined')return;
 var vr=typeof VARY!=='undefined'&&VARY[UU],on=b.querySelector('[data-vi].on'),U=typeof URUN!=='undefined'?URUN[UU]:null,yok=vr?!!(on&&on.classList.contains('yok')):!!(U&&!U[4]);
 var e=d.getElementById('psStok'),az=d.getElementById('azUst'),vs=d.getElementById('vSec');
 if(!e){e=d.createElement('div');e.id='psStok';e.setAttribute('role','status');e.setAttribute('aria-live','polite')}
 if(e.nextSibling!==p&&!(az&&az.nextSibling===p&&e.nextSibling===az))p.parentNode.insertBefore(e,p);
 if(yok){if(az)az.remove();e.className='yok';e.innerHTML='<i></i>Stokta yok <small>'+(vr&&vs&&vs.textContent?es(vs.textContent.trim())+' seçeneği tükendi'+(b.querySelector('[data-vi]:not(.yok)')?'; stokta olan bir seçenek seçebilirsiniz':''):'Stoğa girince haber almak için “Gelince haber ver” düğmesini kullanın')+'</small>'}
 else{e.className=az?'gizli':'var';e.innerHTML='<i></i>Stokta'}
 [].forEach.call(b.querySelectorAll('.qty button,.qty input'),function(x){x.disabled=yok});
 var sb=d.querySelector('.stickybuy button');if(sb&&/^(Sepete ekle|Gelince haber ver)$/.test(sb.textContent.trim()))sb.textContent=yok?'Gelince haber ver':'Sepete ekle'}
var calis=function(){sar();try{durum()}catch(x){}};
d.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('.buy [data-vi]'))setTimeout(calis,0)});
addEventListener('DOMContentLoaded',function(){calis();setTimeout(calis,300)});addEventListener('load',calis)})();</script>"""
# ---------- ürün sayfası: sekmeler (açıklama · besleme notu · teslimat ve iade) ----------
URUN_EK = r"""<script>/* PS_URUN */addEventListener('DOMContentLoaded',function(){var d=document,t0=0,kur=function(){
 var ab=d.querySelector('.blk.about > div'),ri=d.getElementById('rich');if(!ab||!ri||d.querySelector('.psTab'))return;
 var h1=(d.querySelector('.info h1')||{}).textContent||'',mama=/mama|konserve|pouch|yem\b|ödül/i.test(h1);
 var T=[['Ürün açıklaması',null]];
 if(mama)T.push(['Besleme notu','<ul><li>Günlük miktar için ambalajdaki besleme tablosunu esas alın; miktar yaş, kilo ve hareket düzeyine göre değişir.</li><li>Yeni mamaya geçişi 7–10 gün içinde, eski mamayla giderek artan oranda karıştırarak yapın.</li><li>Kuru mama kullanırken temiz ve taze suyu her zaman erişilebilir tutun.</li><li>Özel bir sağlık durumu, alerji ya da diyet ihtiyacında veterinerinize danışın.</li></ul>']);
 T.push(['Teslimat ve iade','<ul><li>Stokta olan ürünler genellikle 1–2 iş günü içinde kargoya verilir; takip bilgisi e-posta ile gönderilir.</li><li><b>975 TL</b> ve üzeri siparişlerde kargo ücretsizdir.</li><li>Ambalajı açılmamış ürünlerde teslimattan sonra 14 gün içinde cayma hakkınızı kullanabilirsiniz. Ayrıntılar <a href="/teslimat-ve-iade">Teslimat ve İade</a> sayfasındadır.</li></ul>']);
 var w=d.createElement('div');w.className='psTab';w.innerHTML='<div role="tablist" aria-label="Ürün bilgileri">'+T.map(function(t,i){return '<button type="button" role="tab" id="psT'+i+'" aria-controls="psP'+i+'" aria-selected="'+(i?'false':'true')+'" tabindex="'+(i?-1:0)+'">'+t[0]+'</button>'}).join('')+'</div>'+T.map(function(t,i){return '<div role="tabpanel" id="psP'+i+'" aria-labelledby="psT'+i+'"'+(i?' hidden':'')+'>'+(t[1]||'')+'</div>'}).join('');
 ri.insertAdjacentElement('beforebegin',w);var p0=d.getElementById('psP0');p0.appendChild(ri);var mb=d.getElementById('moreb');if(mb)p0.appendChild(mb);
 var sec=function(i){[].forEach.call(w.querySelectorAll('[role=tab]'),function(b,j){b.setAttribute('aria-selected',j===i);b.tabIndex=j===i?0:-1;d.getElementById('psP'+j).hidden=j!==i})};
 w.addEventListener('click',function(e){var b=e.target.closest('[role=tab]');if(b)sec(+b.id.slice(3))});w.addEventListener('keydown',function(e){var b=e.target.closest('[role=tab]');if(!b)return;var i=+b.id.slice(3),n=T.length;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();i=(i+(e.key==='ArrowRight'?1:n-1))%n;sec(i);d.getElementById('psT'+i).focus()}})};
 kur();var n=0,t=setInterval(function(){kur();if(d.querySelector('.psTab')||++n>30)clearInterval(t)},200)});</script>"""

LOGO = '<span class="mtLogo psLogo"><b data-marka>' + AD_YER + '</b><i>LOGO</i></span>'
FAV = ('<a href="/hesabim#favori" class="ps-fav" aria-label="Favorilerim"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
       '<path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z"/></svg><span>Favoriler</span></a>')
BF = '"Nunito", Inter, system-ui, sans-serif'
# Ürünü olmayan türler (ör. mağazada yalnız kedi ve köpek ürünü varsa Kuş, Akvaryum, Kemirgen) menüde, kategori ızgarasında ve alt bilgide gizlenir;
# masaüstü üst menüde sığmayan tür bağlantıları sondan kapanır (kalanlar Kategoriler menüsünde). Ürün verisi yoksa hiçbir şey gizlenmez.
PS_MENU_JS = ("(function(){var d=document;function bos(){var C=window.CANLI,n={},v=0;if(!C)return null;for(var s in C){var c=C[s];if(!c||!c.yeni||c.aktif===false)continue;v=1;n[c.kategori]=(n[c.kategori]||0)+1}return v?n:null}"
  "function k(a){var m=/^\\/kategori\\?k=([a-z0-9-]+)$/.exec(a.getAttribute('href')||'');return m?m[1]:null}"
  "function altlar(){var C=window.CANLI,A={};for(var s in C){var c=C[s];if(!c||!c.yeni||c.aktif===false||!c.alt)continue;c.alt.forEach(function(x){A[c.kategori+'|'+x]=1})}return A}"
  "function gizle(){var n=bos();if(!n)return;var A=altlar();d.querySelectorAll('header.top .ust-nav a[href*=\"&alt=\"],header.top nav.cats a[href*=\"&alt=\"],footer a[href*=\"&alt=\"]').forEach(function(a){var m=/^\\/kategori\\?k=([a-z0-9-]+)&(?:amp;)?alt=([^&]+)$/.exec(a.getAttribute('href')||'');if(!m)return;var x;try{x=decodeURIComponent(m[2])}catch(e){return}if(!A[m[1]+'|'+x]){var li=a.closest('li');(li||a).classList.add('ps-bos')}});d.querySelectorAll('header.top .ust-nav li.ps-tur>a,header.top .ust-nav li.ps-grp>a.ps-gb,header.top nav.cats li>a,footer li>a,a.cat[data-k]').forEach(function(a){var s=k(a);if(!s||n[s])return;(a.classList.contains('cat')?a:a.closest('li')).classList.add('ps-bos')})}"
  # Hızlı bağlantılar: ürünü en çok olan alt kategoriler (tür bağlantılarından sonra; boş alan kalırsa görünür)
  "function hizli(){var C=window.CANLI,ul=d.querySelector('header.top .ust-nav>ul');if(!C||!ul||ul.querySelector('.ps-hizli'))return;var n={},sl={};for(var s in C){var c=C[s];if(!c||!c.yeni||c.aktif===false||!c.alt||!c.alt[0])continue;var x=c.kategori+'|'+c.alt[0];n[x]=(n[x]||0)+1}"
  "var T=Object.keys(n).filter(function(x){return n[x]>=3}).sort(function(a,b){return n[b]-n[a]}).slice(0,8);T.forEach(function(x,i){var p=x.split('|'),li=d.createElement('li'),a=d.createElement('a');li.className='ps-hizli'+(i?'':' ilk');a.className='mdl';a.href='/kategori?k='+encodeURIComponent(p[0])+'&alt='+encodeURIComponent(p[1]);a.textContent=p[1];li.appendChild(a);ul.appendChild(li)})}"
  "function sigdir(){var nv=d.querySelector('header.top .ust-nav'),ul=nv&&nv.querySelector('ul');if(!ul)return;var H=[].slice.call(ul.querySelectorAll(':scope>li.ps-hizli')),L=[].slice.call(ul.querySelectorAll(':scope>li.ps-tur:not(.ps-bos)'));H.concat(L).forEach(function(x){x.classList.remove('ps-sigmaz')});"
  "if(innerWidth<861)return;var Z=L.concat(H);for(var i=Z.length-1;i>=0&&ul.scrollWidth>nv.clientWidth+1;i--)Z[i].classList.add('ps-sigmaz')}"
  "function basla(){try{gizle()}catch(e){}try{hizli()}catch(e){}sigdir();addEventListener('resize',sigdir);if(d.fonts&&d.fonts.ready)d.fonts.ready.then(sigdir)}"
  "if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',basla);else basla()})();")
STIL = ('<style id="psStil">'
        'body{background:#fff!important}'
        '.serif,h1,h2,h3{font-family:' + BF + '}.serif{letter-spacing:-.01em}'
        '.mtLogo{display:inline-flex;align-items:center;gap:8px;height:100%;white-space:nowrap}'
        '.mtLogo b{font-family:' + BF + ';font-weight:900;font-size:23px;letter-spacing:-.02em;color:var(--g-dd)}'
        '.mtLogo i{font-style:normal;font-size:10.5px;font-weight:800;letter-spacing:.08em;color:#fff;background:var(--o);border-radius:999px;padding:3px 8px}'
        'header.top .logo{width:auto!important;min-width:140px;display:flex;align-items:center}footer .flogo{display:inline-flex;align-items:center;background:#fff;border-radius:16px;padding:10px 16px;width:auto!important;height:auto!important}'
        '.announce{background:var(--g-dd)!important;color:#E8EEF7!important}.announce b{color:#FFB08F!important}.announce .wrap>span~span{display:none!important}.announce .wrap>span:first-child::after,.announce .wrap>span:first-child::before{content:none!important;display:none!important}'
        'header.top{box-shadow:0 1px 0 var(--line),0 6px 18px -14px rgba(19,41,75,.25);border-bottom:0!important}'
        # masaüstü: tek satır — logo · menü · arama · hesap/favori/sepet
        '@media (min-width:861px){header.top .bar{display:grid!important;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"logo nav akt";column-gap:20px;height:80px!important;align-items:center}'
        'header.top .bar .logo{grid-area:logo;height:52px!important}header.top .bar .ust-nav{grid-area:nav;display:block!important;position:static;min-width:0}'
        'header.top .bar>form.search{display:none!important}header.top .bar>form.search.x{grid-area:ara;display:flex!important;max-width:none;height:48px;border-radius:999px;background:var(--cream);border:1.5px solid var(--line);padding-left:16px}'
        'header.top .bar>form.search input{min-width:0}header.top .bar>form.search button{border-radius:999px;height:38px;min-width:44px;background:var(--g);font-weight:700;padding:0 18px}header.top .bar>form.search:focus-within{background:#fff;border-color:var(--g)}'
        'header.top .acts{grid-area:akt;gap:4px}header.top .ara-ac{display:flex!important;align-items:center;justify-content:center;width:46px;height:46px;border-radius:999px;background:none;border:0;color:var(--g-dd);cursor:pointer}header.top .ara-ac:hover{background:var(--cream)}header.top .ara-ac svg{width:22px;height:22px}header.top .acts a{width:auto!important;min-width:44px;height:46px;padding:0 10px;border-radius:999px;display:flex!important;align-items:center;gap:8px}'
        'header.top .acts a:hover{background:var(--cream)}header.top .acts a{padding:0!important;justify-content:center;width:46px!important}header.top .acts a span:not(.cnt){display:none!important}header.top .acts .cnt{left:auto;right:2px}'
        'header.top .ust-nav>ul{display:flex;gap:2px;flex-wrap:nowrap;align-items:center;justify-content:flex-start!important;margin:0 0 0 12px;padding:0}header.top .ust-nav .mdl{height:46px;font-size:14.5px;font-weight:700;padding:0 10px;border-radius:999px;color:var(--g-dd);white-space:nowrap}'
        'header.top .ust-nav .md:hover>.mdl{background:var(--cream)}header.top .ust-nav .ps-tum .mdl{background:var(--g);color:#fff;padding:0 16px 0 14px;gap:8px;margin-right:6px}header.top .ust-nav .ps-tum .mdl svg{color:#fff}header.top .ust-nav .ps-tum:hover>.mdl{background:var(--g-d)}'
        '.ps-hb{width:18px;height:18px}'
        '.ust-nav .mega{top:100%!important}'
        '}'
        '.psub-fab{display:none!important}'  # yüzen Ürün Bul düğmesi yok: çerez kutusu ve alt çubuklara göre yer değiştiriyordu; masaüstünde üst menüde, telefonda ☰ ve Kategoriler'de açılır
        '.ps-bos,header.top .ust-nav .ps-sigmaz{display:none!important}header.top .ust-nav .ps-hizli{display:none}'
        '@media (min-width:861px){header.top .ust-nav .ps-hizli{display:list-item}header.top .ust-nav .ps-hizli .mdl{font-weight:600;color:var(--ink,#13294B);font-size:14px}header.top .ust-nav .ps-hizli .mdl:hover{color:var(--o-d)}'
        'header.top .ust-nav li.ps-hizli.ilk{margin-left:6px;padding-left:8px;border-left:1px solid var(--line)}}'
        # mega menü
        '.ust-nav .mega{border-radius:0 0 20px 20px}.ust-nav .mg{display:flex!important;gap:28px}.ust-nav .mg>.ms{flex:1;min-width:0}'
        '.ust-nav .ms>ul{columns:2;column-gap:28px;list-style:none;margin:0;padding:0}.ust-nav .ms>ul>li{break-inside:avoid}.ust-nav .ms>ul>li>a{display:block;padding:7px 0;font-weight:600;color:var(--g-dd)}.ust-nav .ms>ul>li.ps-l3>a{padding:4px 0 4px 14px;font-weight:500;color:var(--muted);font-size:13.5px}'
        '.ust-nav .ms>ul>li>a:hover{color:var(--o-d)}.ust-nav .mh b{font-family:' + BF + ';font-size:18px}'
        '.ust-nav .ps-ms ul.ps-tg{columns:auto!important;display:grid!important;grid-template-columns:repeat(' + str(max(1, min(len(AGAC), 6))) + ',minmax(0,1fr));gap:22px}'
        '.ust-nav .ps-grp ul{list-style:none;margin:8px 0 0;padding:0}.ust-nav .ps-grp ul a{display:block;padding:5px 0;font-size:14px;color:var(--muted);font-weight:500}.ust-nav .ps-grp ul a:hover{color:var(--o-d)}'
        '.ust-nav .ps-gb{display:flex!important;align-items:center;gap:10px;font-weight:800;color:var(--g-dd);font-size:15px}.ust-nav .ps-gb img{width:40px;height:40px;border-radius:50%;object-fit:cover;background:var(--sand);flex:none}'
        '.ust-nav .ps-myan{flex:0 0 300px;display:flex;flex-direction:column;background:var(--cream);border-radius:18px;overflow:hidden;color:var(--g-dd)}.ust-nav .ps-myan img{width:100%;aspect-ratio:16/10;object-fit:cover;background:var(--sand)}'
        '.ust-nav .ps-myan span{padding:14px 16px 16px;display:grid;gap:4px}.ust-nav .ps-myan b{font-size:16px}.ust-nav .ps-myan small{color:var(--muted);font-size:13px;line-height:1.45}.ust-nav .ps-myan i{font-style:normal;font-weight:700;color:var(--o-d);font-size:13.5px;margin-top:4px}'
        '.ust-nav .mega{max-height:calc(100vh - 140px);overflow-y:auto;overscroll-behavior:contain}'
        # telefon menüsü
        '.mmenu .kl a.ps-ml{display:flex!important;align-items:center;justify-content:space-between;gap:10px;min-height:48px;font-weight:700}.ps-ok{width:18px;height:18px;color:#98A2B3;flex:none}.mmenu .kl>a.ps-ml::after{content:none!important;display:none!important}'
        '.mmenu .ps-mac summary img{border-radius:50%;object-fit:cover}.mmenu .ps-mac .alt a{min-height:44px;display:flex;align-items:center}'
        # kartlar
        '.card{border-radius:18px!important;border:1px solid var(--line)!important;background:#fff!important;transition:box-shadow .15s,transform .15s}.card:hover{box-shadow:0 14px 30px -16px rgba(19,41,75,.28)}'
        '.card .im{border-radius:14px;background:#fff}.card .im img{object-fit:contain!important}.card .br{font-size:12px!important;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)!important;font-weight:700}'
        '.card h3{font-family:Inter,system-ui,sans-serif!important;font-weight:600!important;color:var(--ink)!important}'
        '.card .pr b{color:var(--g-dd)!important;font-weight:800}.card .pr s{color:#98A2B3!important}'
        '.card .badge{background:var(--o)!important;color:#fff!important;border-radius:999px!important;font-weight:800}.card .badge.out{background:#667085!important}'
        '.card .add{border-radius:999px!important;min-height:44px;background:var(--g-s)!important;color:var(--g)!important;border:0!important;font-weight:700}.card .add:hover{background:var(--g)!important;color:#fff!important}'
        '.card .fav{width:44px!important;height:44px!important}'
        '.psRoz{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 2px}.psRoz i{font-style:normal;font-size:11.5px;font-weight:600;line-height:1;padding:5px 8px;border-radius:999px;background:#F2F4F7;color:#475467;white-space:nowrap}.psRoz i:first-child{background:var(--g-s);color:var(--g)}'
        '.tbI{position:relative}.tbI::before{content:"";position:absolute;inset:-12px}'
        '.facts,.yearbar,.tpBar,.tpO,.tpP,.teSy{display:none!important}'
        '.tabbar{grid-template-columns:repeat(5,1fr)!important}'
        '@media (max-width:860px){.mtLogo b{font-size:19px}header.top .acts .ps-fav span{display:none}}'
        '@media (max-width:420px){header.top .acts .ps-fav{display:none!important}.mtLogo i{display:none}}'
        '</style>')

# ---------- son katman: TE/İP'den kalan yeşil tonlar pet paletine (yalnız bu kopyada) ----------
HEX = [('#1f6b3a', '#1E4E8C'), ('#1d6b34', '#1E4E8C'), ('#93ad93', '#A3A9B3'), ('#163a24', '#13294B'), ('#f1f3ef', '#F6F7F9'), ('#f0f2ef', '#F2F4F7'),
       ('#eef1ec', '#F2F4F7'), ('#f7f9f6', '#FAFBFC'), ('#384239', '#3A4456'), ('#17201a', '#1D2738'), ('#dfe5dc', '#E6E8EC'), ('#dfe3de', '#E6E8EC'),
       ('#dfe4dd', '#E6E8EC'), ('#e4e8e3', '#E6E8EC'), ('#5b6660', '#5E6878'), ('#6b7a6e', '#6B7484'), ('#5f6b62', '#5E6878'), ('#cfdcc6', '#C9D8EE'), ('#3b4a3c', '#3A4456'),
       ('#eef7f0', '#EAF1FA'), ('#f3faf5', '#F3F7FC'), ('#f1f4ef', '#F6F7F9'), ('#1f3b2a', '#13294B'), ('#e6f1e0', '#E8EEF7'), ('#ffc46b', '#FFB08F'),
       ('#0b4a9a', '#1E4E8C'), ('#083a7a', '#173E70'), ('#062a58', '#13294B'), ('#eaf1fb', '#EAF1FA'), ('#1f8a3a', '#F26B3A'), ('#176b2c', '#D9521F'), ('#e8f5ea', '#FFF0E8'),
       ('#f4f7fb', '#F6F7F9'), ('#eef2f7', '#EEF0F3'), ('#121a26', '#1D2738'),
       ('rgba(17,32,22,.55)', 'rgba(19,41,75,.55)'), ('rgba(6,30,14,.82)', 'rgba(19,41,75,.82)'), ('rgba(6,30,14,.15)', 'rgba(19,41,75,.15)'), ('rgba(16,40,24,.14)', 'rgba(19,41,75,.14)'),
       ('rgba(16, 40, 22, .12)', 'rgba(19,41,75,.12)'), ('rgba(15,66,32,.16)', 'rgba(19,41,75,.16)'), ('rgba(15,66,32,.07)', 'rgba(19,41,75,.07)'), ('rgba(111,174,60,.28)', 'rgba(30,78,140,.22)'),
       ('rgba(10, 20, 12, .45)', 'rgba(19,41,75,.45)'), ('rgba(10,30,16,.45)', 'rgba(19,41,75,.45)'), ('rgba(23,32,26,.08)', 'rgba(19,41,75,.08)'), ('rgba(6,20,40,.45)', 'rgba(19,41,75,.45)')]
SON_CSS = ('<style id="psSon">'
    'footer{background:var(--g-dd)!important}footer .ct svg{color:#FFB08F!important;stroke:currentColor}footer .soc,footer .soc svg,footer .pl{color:#CBD5E1!important}footer .soc:hover{color:#fff!important}'
    'footer .fnews{background:#0F2140!important}footer .te-abone button{background:var(--o)!important;border-radius:999px!important}footer .te-abone input{border-radius:999px!important}'
    '.mmenu .pan{box-shadow:none!important;visibility:hidden;transition:transform .25s ease,visibility 0s linear .25s!important}.mmenu.on .pan{box-shadow:8px 0 30px rgba(19,41,75,.14)!important;visibility:visible;transition:transform .25s ease,visibility 0s!important}'
    '.drawer{box-shadow:none!important;visibility:hidden;transition:transform .3s ease,visibility 0s linear .3s!important}body.dopen .drawer{box-shadow:-20px 0 40px rgba(19,41,75,.14)!important;visibility:visible;transition:transform .3s ease,visibility 0s!important}'
    '.info .brand,.br2{color:var(--muted)!important}'
    '#teCerez .tc-ic{border-color:var(--line)!important;color:#3A4456!important}#teCerez a{color:var(--g)!important}#teCerez button{height:44px!important;min-width:44px;border-color:var(--g)!important;color:var(--g)!important;border-radius:999px!important}#teCerez .tc-k{background:var(--g)!important;color:#fff!important}'
    '.hk{padding-left:24px!important;padding-right:24px!important}footer .fgrid{padding-left:24px!important;padding-right:24px!important}'
    '@media (max-width:860px){.hk,footer .fgrid{padding-left:16px!important;padding-right:16px!important}}'
    '.info h1{text-wrap:balance;font-size:clamp(24px,2.2vw,32px)!important;line-height:1.2!important;font-family:' + BF + '!important}'
    '.buy{border-radius:20px}.buy .add2,.buy .now2,.stickybuy button{border-radius:999px!important}.buy .add2{background:var(--o)!important;border-color:var(--o)!important;color:#fff!important}.buy .add2:hover{background:var(--o-d)!important}'
    '.blk.about>div{min-width:0}.psTab{margin:18px 0 0;min-width:0;max-width:100%}.psTab [role=tablist]{display:flex;gap:4px;border-bottom:1px solid var(--line);overflow-x:auto;scrollbar-width:none}.psTab [role=tablist]::-webkit-scrollbar{display:none}'
    '.psTab [role=tab]{flex:none;border:0;background:none;font:inherit;font-size:14.5px;font-weight:600;color:var(--muted);padding:12px 14px;min-height:44px;border-bottom:2px solid transparent;margin-bottom:-1px;cursor:pointer}'
    '.psTab [role=tab][aria-selected=true]{color:var(--g-dd);border-bottom-color:var(--o)}.psTab [role=tabpanel]{padding:16px 0 0;color:#3A4456;font-size:15px;line-height:1.65}.psTab [role=tabpanel] ul{margin:0;padding-left:20px;display:grid;gap:6px}'
    '.sug.psBos,.near.psBos{display:none!important}'
    'label:has(#tbKdv){min-height:44px;display:flex!important;align-items:center;gap:10px}'
    '@media (max-width:860px){footer li a{display:inline-flex;align-items:center;min-height:40px}.rail{scroll-padding-inline:16px}}'
    '</style>')
SON_JS = r"""<script>/* PS_SON */(function(){var d=document;
function sepet(){d.querySelectorAll('.sug').forEach(function(g){g.classList.toggle('psBos',!g.querySelector('a,img,button'))});d.querySelectorAll('.near').forEach(function(g){var ng=g.querySelector('.ng');g.classList.toggle('psBos',!!ng&&!ng.children.length)})}
function kategori(){var q=new URLSearchParams(location.search),k=q.get('k'),qq=q.get('q');if(d.getElementById('kH')&&!k&&!qq){var c=d.getElementById('kC');if(c&&c.textContent!=='Tüm ürünler')c.textContent='Tüm ürünler'}}
var t=0,calis=function(){clearTimeout(t);t=setTimeout(function(){try{sepet()}catch(e){}try{kategori()}catch(e){}},60)};
addEventListener('DOMContentLoaded',function(){calis();new MutationObserver(calis).observe(d.body,{childList:true,subtree:true})});
})();</script>"""

# arama penceresi: canlı katalogdan (window.CANLI) ürün listesi; sabit liste yok
def arama_ekle(h):
    blok = open(os.path.join(SAB, 'arama.html'), encoding='utf-8').read().replace('__ARA_KAT__', json.dumps([[a['ad'], KLINK(a)] for a in AGAC], ensure_ascii=False))
    h = re.sub(r'<!-- URUNBUL --><script src="/urunbul/kopru\.js"></script><script src="/urunbul/pm-search\.js"[^>]*></script>', '', h)
    es = ("<script>window.ipEsles=function(m,q){if(window.PSARA)return PSARA.metinEsles(m,q);var n=function(s){return String(s||'').toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c').replace(/[^a-z0-9 ]+/g,' ')};"
          "var E={mama:'mamasi',mamasi:'mama',kum:'kumu',kumu:'kum',yavru:'kitten',kopek:'kopek',konserve:'yas'};"
          "var x=n(m),t=n(q).split(' ').filter(Boolean);return t.length>0&&t.every(function(w){return x.indexOf(w)>=0||(E[w]&&x.indexOf(E[w])>=0)||(w.length>3&&x.indexOf(w.slice(0,-1))>=0)})};</script>")
    # ?q= araması Ürün Bul'la aynı eşleşme (ubara.js metinEsles); ürün adından çıkarılan özellikler (Kuru mama, Yavru, Kısırlaştırılmış…) da aranır
    h = h.replace("KK === 'ara' ? nrm(URUN[s][0] + ' ' + URUN[s][1]).includes(nrm(QQ))", "KK === 'ara' ? ipEsles(URUN[s][0] + ' ' + URUN[s][1] + ' ' + ((typeof ALTM !== 'undefined' && ALTM[s]) || []).join(' ') + (window.psOz ? ' ' + [].concat(psOz(s).tip, psOz(s).yas, psOz(s).ozel, psOz(s).tat).join(' ') : ''), QQ)")
    h = h.replace('</head>', es + '</head>', 1)
    return h.replace('</body>', blok + '</body>', 1) if 'class="ara-ac"' in h else h

# yasal metinlerde (ortak hat) tohum/toprağa özgü örnekler: pet shop karşılıkları. Mağaza yasal metni kendi gözden geçirmelidir.
YASAL = [(' (canlı bitki ve fideler bu kapsamdadır)', ''),
         ('(ambalajı açılmış toprak, torf, gübre ve benzeri dökme ürünler)', '(ambalajı açılmış kedi kumu ve benzeri dökme ürünler)'),
         ('Tohum paketlerinin iade edilebilmesi için ambalajlarının', 'Mama, ödül maması ve kumun iade edilebilmesi için ambalajlarının'),
         ('Çabuk bozulma tehlikesi olan canlı bitki ve fideler, ambalajı açılmış toprak, torf, gübre ve benzeri dökme ürünler ile ambalajı açılmış tohum paketleri gibi',
          'Çabuk bozulma tehlikesi olan ürünler, ambalajı açılmış kedi kumu ve benzeri dökme ürünler ile ambalajı açılmış mama ve ödül maması gibi'),
         ('yeni ürün ve ekim hatırlatması gibi', 'yeni ürün ve bakım önerileri gibi')]
def donustur(h, f):
    for _a, _b in YASAL: h = h.replace(_a, _b)
    h = h.replace("markasının Firma Adı'teki ürünleri.", 'markasının ürünleri.')
    if f == 'kategori': h = re.sub(r'<title>[^<]*</title>', '<title>Ürünler | ' + AD_YER + '</title>', h, count=1)
    # yazı tipi: başlıklar yuvarlak hatlı Nunito, gövde Inter
    h = h.replace('family=Fraunces:opsz,wght@9..144,600;9..144,700&', 'family=Nunito:wght@700;800;900&').replace('Fraunces, Georgia, serif', BF)
    h = re.sub(r'<img[^>]*src="/tohumexpress-foto/ip-logo\.webp"[^>]*>', LOGO, h)
    h = h.replace('/tohumexpress-foto/favicon-', '/tohumexpress-foto/ps-favicon-')
    # üst bilgi: favori bağlantısı (hesap ile sepet arasında)
    h = re.sub(r'(<div class="acts">.*?<a href="/hesabim" class="acc">.*?</a>)', lambda m: m.group(1) + '\n      ' + FAV, h, count=1, flags=re.S)
    if f in ('kategori', 'ana-sayfa'):
        h = re.sub(r"const KATL = \{ pompa: \[.*?\] \};",
                   "const KATL = new Proxy({ ara: ['Arama sonuçları', '', ''], sebze: ['Ürünler', '', ''] }, { get: (o, k) => o[k] || (typeof k === 'string' ? (window.PS_KAT && PS_KAT[k] ? [PS_KAT[k][0], PS_KAT[k][1], ''] : [k.charAt(0).toLocaleUpperCase('tr') + k.slice(1), '', '']) : undefined) });",
                   h, count=1, flags=re.S)
        h = h.replace("|| 'pompa'", "|| 'ara'").replace("? 'ara' : 'pompa')", "? 'ara' : 'ara')")
        h = h.replace("KK === 'ara' ? '“' + QQ + '” için sonuçlar' : bas", "KK === 'ara' ? (QQ ? '“' + QQ + '” için sonuçlar' : 'Tüm ürünler') : bas")
        h = h.replace("(KK === 'ara' ? '“' + QQ + '” araması' : bas)", "(KK === 'ara' ? (QQ ? '“' + QQ + '” araması' : 'Tüm ürünler') : bas)")
    pk = '<script>window.PS_KAT=' + json.dumps(PS_KAT, ensure_ascii=False).replace('</', '<\\/') + ';</script>'
    pk += '<script>' + OZ_JS + '</script>'
    pk += '<script>' + PS_MENU_JS + '</script>'
    h = h.replace('<h3>${esc(p.ad)}</h3>', "<h3>${esc(p.ad)}</h3>${window.psRoz ? psRoz(s) : ''}").replace("esc(p.marka || 'TİGEM')", "esc(p.marka || '')")
    h = h.replace('</head>', STIL + pk + '</head>', 1)
    _tb = list(re.finditer(r'\n*<nav class="tabbar"[^>]*>(?:(?!</nav>).)*</nav>', h, flags=re.S))
    for _m in reversed(_tb[1:]): h = h[:_m.start()] + h[_m.end():]
    # telefon alt menüsü: Ana sayfa · Kategoriler · Favoriler · Sepetim · Hesabım
    h = re.sub(r'<a href="/blog"><svg[^>]*>(?:(?!</svg>).)*</svg>Rehber</a>', '<a href="/hesabim#favori"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z"/></svg>Favoriler</a>', h, count=1, flags=re.S)
    h = re.sub(r'(<nav class="tabbar"[^>]*>(?:(?!</nav>).)*<a href="/sepet">(?:(?!</a>).)*</a>)', lambda m: m.group(1) + '<a href="/hesabim"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>Hesabım</a>', h, count=1, flags=re.S)
    if f == 'kategori': h = FILTRE.uygula(h.replace('</head>', KAT_EK + '</head>', 1))
    if f == 'urun':
        h = h.replace('</head>', URUN_EK + URUN_OZ + URUN_STOK + '</head>', 1)
        # Ürün özeti kutusunda "Tümünü gör" düğmesi yok: ortak betik onu doldururken hata verip sepete ekleme ve galeri bağlanmıyordu
        h = h.replace("document.querySelector('.side-box .btn').textContent = 'Tüm ' + kat.toLocaleLowerCase('tr') + ' →'; document.querySelector('.side-box .btn').href =",
                      "const sbB = document.querySelector('.side-box .btn'); if (sbB) sbB.textContent = 'Tüm ' + kat.toLocaleLowerCase('tr') + ' →'; if (sbB) sbB.href =")
        h = h.replace("KAT_C[s] ? KATN[KAT_C[s]] :", "KAT_C[s] ? (KATN[KAT_C[s]] || (window.PS_KAT && PS_KAT[KAT_C[s]] ? PS_KAT[KAT_C[s]][0] : 'Ürünler')) :")
        h = h.replace("KATK[kat]", "(KATK[kat] || (window.PS_KAT ? Object.keys(PS_KAT).find(function (k) { return PS_KAT[k][0] === kat; }) : '') || '')")
    h = h.replace('return t.length>0&&t.every(', 'return t.every(')  # boş aramada tüm ürünler
    for x in ('Tohum, bitki ya da marka arayın: domates, lavanta, Arzuman…', 'Pompa, marka ya da litre arayın: akülü, Uzman, 16 litre…', 'Pompa ara…', 'Ürün ara…'):
        h = h.replace('placeholder="' + x + '"', 'placeholder="Mama, kum, oyuncak ya da marka arayın…"')
    h = h.replace('href="/kategori?k=pompa"', 'href="/kategori"')
    h = h.replace("'?q='+encodeURIComponent(v):'?k=sebze')", "'?q='+encodeURIComponent(v):'')")
    h = h.replace('"logo": "/tohumexpress-foto/ip-logo.webp"', '"logo": "/tohumexpress-foto/ps-favicon-192.png"')
    if f == 'ana-sayfa':
        seo = M('seo') or {}
        h = re.sub(r'<title>[^<]*</title>', '<title>' + H.escape(T(seo.get('title'))) + '</title>', h, count=1)
        h = re.sub(r'(<meta name="description" content=")[^"]*(")', lambda m: m.group(1) + H.escape(T(seo.get('description'))) + m.group(2), h, count=1)
    if f == 'hakkimizda': h = h.replace('__HAKKIMIZDA__', '</p><p>'.join(H.escape(T(x)) for x in (((M('hakkimizda') or {}).get('paragraflar') or [VARS_METIN['hakkimizda']]) if isinstance(M('hakkimizda'), dict) else [M('hakkimizda')]))).replace('__KAYNAK__', kaynak_html())
    for x, y in HEX: h = h.replace(x, y).replace(x.upper(), y)
    h = h.replace('</head>', SON_CSS + SON_JS + '</head>', 1)
    BAS = {'sepet': 'Sepetim', 'odeme': 'Ödeme', 'hesabim': 'Hesabım', 'giris': 'Giriş yap', 'hakkimizda': 'Hakkımızda', 'iletisim': 'İletişim'}
    if f in BAS: h = re.sub(r'<title>[^<]*</title>', '<title>' + BAS[f] + ' · ' + AD_YER + '</title>', h, count=1)
    h = re.sub(r'<a class="wa3"[^>]*>.*?</a>', '', h, flags=re.S)
    h = h.replace('Pompanızla birlikte sık tercih edilenler.', 'Bu ürünlerle birlikte sık tercih edilenler.').replace('Sepetim | İlaçlama Pompası', 'Sepetim · ' + AD_YER).replace('Ödeme | İlaçlama Pompası', 'Ödeme · ' + AD_YER)
    h = re.sub(r'<div class="vurgu"><span class="ust-et">Rehber</span>.*?</div>', '<div class="vurgu"><span class="ust-et">Rehber</span><h3>Hangi mama uygun?</h3><p>Yaş, kısırlaştırma durumu ve kuru/yaş mama tercihine göre seçenekleri karşılaştırın.</p><a href="/kategori">Ürünleri incele →</a></div>', h, flags=re.S)
    h = re.sub(r'<div class="vurgu"><a class="hl2" href="/blog">[^<]*</a></div>', '<div class="vurgu"><a class="hl2" href="/blog">Bakım rehberi</a></div>', h)
    for x, y in (('İlaçlama pompası', 'Evcil hayvan ürünü'), ('ilaçlama pompası', 'evcil hayvan ürünü'), ('İlaçlama Pompaları', 'Evcil Hayvan Ürünleri'), ('ilaçlama pompaları', 'evcil hayvan ürünleri'),
                 ('İlaçlama rehberi', 'Bakım rehberi'), ('İlaçlama Rehberi', 'Bakım Rehberi'), ('Pompaları incele', 'Ürünleri incele'), ('Tüm pompalar', 'Tüm ürünler'),
                 ('/^\\/matbaa-demo/', '/^\\/(?:matbaa|petshop)-demo/')):
        h = h.replace(x, y)
    h = SAYFA.uygula(h, f, AGAC, foto)
    return MENU.uygula(BLOG.uygula(h, f), f, AGAC, foto, foto_alt, KLINK, KISA, LOGO)

# ---------- demo ürünleri: gerçek katalog (urunler.json) varsa o, yoksa örnek ürünler ----------
def _alt_bul(a, yol):  # ürünün kategori yolundaki 2. (ve 3.) düzey adını ağaçtaki alt kategoriyle eşle
    if len(yol) < 2: return ''
    hedef = nrm(yol[1]); A = a.get('alt', [])
    for b in A:
        if nrm(b['ad']) == hedef or nrm(b.get('slug', '')).replace(' ', '-') == yol[1]: return b['ad']
    for b in A:  # esnek: kelime kümesi kapsaması
        x, y = set(nrm(b['ad']).split()), set(hedef.split())
        if x and y and (x <= y or y <= x): return b['ad']
    for b in A:
        for c in b.get('alt', []):
            if nrm(c['ad']) == hedef: return b['ad']
    return ''
def _ana_bul(yol):
    if not yol: return None
    h = nrm(yol[0]).replace(' urunleri', '').replace(' urunler', '')
    for a in AGAC:
        x = nrm(a['ad']); s = a['slug'].replace('-', ' ')
        if h == x or h == s or h.split()[0] == x.split()[0] or h.split()[0] == s.split()[0]: return a
    for a in AGAC:
        if yol[0] == a['slug']: return a
    return None
def _yol(u):
    y = u.get('kategori_yolu') or []
    if isinstance(y, str): y = [x.strip() for x in y.split('>') if x.strip()]
    return y
def _varyant(u):  # [ad, fiyat, eski, stok, görsel, sku] (CANLI biçimi)
    V = []
    for x in (u.get('varyantlar') or []):
        if not isinstance(x, dict) or not x.get('ad'): continue
        try: f = float(x.get('fiyat') or 0); i = float(x['indirimli']) if x.get('indirimli') not in (None, '') else None
        except Exception: continue
        st = x.get('stok'); g = x.get('gorsel') or ''; g = ('https://tohumexpress.com' + g.replace('/image_1080.', '/image_540.')) if isinstance(g, str) and g.startswith('/g/') else ''
        V.append([str(x['ad'])[:60], i if i and 0 < i < f else f, f if i and 0 < i < f else None, 0 if isinstance(st, (int, float)) and st <= 0 else 1, g, ''])
    return V or None
def demo_urunler():
    gercek = _oku('urunler.json', None)
    L = (gercek or {}).get('urunler') if isinstance(gercek, dict) else (gercek if isinstance(gercek, list) else None)
    kaynak = 'gercek'
    if not L:
        L = (_oku('urunler-ornek.json', {}) or {}).get('urunler', []); kaynak = 'ornek'
    out = []
    for u in L:
        if not isinstance(u, dict) or not re.fullmatch(r'[a-z0-9-]{2,120}', u.get('slug') or '') or u.get('aktif') is False: continue
        yol = _yol(u)
        if kaynak == 'ornek' and u.get('kategori_yolu') and isinstance(u['kategori_yolu'], list):  # örnek: slug yolu
            a = next((x for x in AGAC if x['slug'] == yol[0]), None) or _ana_bul(yol)
            alt = ''
            if a and len(yol) > 1: alt = next((b['ad'] for b in a.get('alt', []) if b.get('slug') == yol[1]), '') or _alt_bul(a, yol)
        else:
            a = _ana_bul(yol); alt = _alt_bul(a, yol) if a else ''
        fiyat = u.get('fiyat'); ind = u.get('indirimli'); eski = u.get('eski')
        try: fiyat = float(fiyat) if fiyat is not None else None
        except Exception: fiyat = None
        if ind not in (None, '') and fiyat:
            try:
                ind = float(ind)
                if 0 < ind < fiyat: eski, fiyat = fiyat, ind
            except Exception: pass
        try: eski = float(eski) if eski not in (None, '') and float(eski) > (fiyat or 0) else None
        except Exception: eski = None
        G = [g for g in (u.get('gorseller') or ([u['gorsel']] if u.get('gorsel') else [])) if isinstance(g, str) and re.match(r'^(/g/|https://)[^\s"<>]+$', g)]
        G = ['https://tohumexpress.com' + g if g.startswith('/g/') else g for g in G]  # görseller Tohum Express görsel deposunda; demo her sitede aynı adresten gösterir
        if not G and u.get('foto_anahtar') and foto_var(u['foto_anahtar']): G = ['/tohumexpress-foto/ps-' + u['foto_anahtar'] + '.webp']
        st = u.get('stok'); stok = 1 if st is None or (isinstance(st, (int, float)) and st > 0) or u.get('stoksuz_sat') else 0
        out.append({'slug': u['slug'], 'ad': str(u.get('ad') or u['slug'])[:160], 'marka': str(u.get('marka') or '')[:60] if kaynak == 'gercek' else '',
                    'kat': a['slug'] if a else '', 'alt_ad': alt, 'fiyat': round(fiyat or 0, 2), 'eski': round(eski, 2) if eski else None, 'stok': stok,
                    'img': G[0].replace('/image_1080.', '/image_540.') if G else '', 'galeri': G[:8], 'kisa': str(u.get('kisa') or u.get('meta') or '')[:300],
                    'v': _varyant(u), 't': str(u.get('olusturma') or '')[:16],
                    'aciklama': u.get('aciklama') if kaynak == 'gercek' and isinstance(u.get('aciklama'), str) else '', 'metab': u.get('metab') or '', 'meta': u.get('meta') or ''})
    return out, kaynak

def dosyalar():
    IP = _ip()
    IP.V = SAB; IP.AD, IP.ALAN = AD_YER, ALAN_YER
    IP.KAT = GRUP; IP.ADRES = {a: LINK(a) for a, _, _ in GRUP}; IP.KATK = LINK
    IP.RENK = RENK; IP.METIN = METIN
    IP.menu_html = menu_html; IP.mobil_menu = mobil_menu; IP.ana_sayfa = ana_sayfa(IP); IP.gorseller = gorseller; IP.arama_ekle = arama_ekle
    F = IP.dosyalar()
    out = {}
    for yol, v in F.items():
        if yol.endswith('.html'):
            if re.search(r'panel|eposta', yol): continue  # yönetim paneli ve e-posta şablonları temadan bağımsız
            f = yol.split('tohumexpress-', 1)[1][:-5]
            out[ON + yol] = [v[0], v[1], TEMA_RENK.uygula(donustur(v[2], f), 'petshop')]  # renkler CSS değişkenine bağlı (panel › Temalar › Renkler)
        elif yol.startswith('/tv-') or '/ps-' in yol:
            out[yol] = v
    L, kaynak = demo_urunler()
    out[ON + '/ornek-urunler.json'] = ['application/json; charset=utf-8', 0, json.dumps({'kaynak': kaynak, 'urunler': L}, ensure_ascii=False, separators=(',', ':'))]
    out[ON + '/blog-demo.json'] = ['application/json; charset=utf-8', 0, BLOG.demo()]  # yalnız /petshop-demo blogu
    return out

if __name__ == '__main__':
    F = dosyalar()
    if '--olc' in sys.argv:
        import gzip
        top = 0
        for k, v in sorted(F.items()):
            n = len(v[2].encode()); top += n; print(f'{n:>9}  {k}')
        print('toplam', top, 'sıkıştırılmış ~', len(gzip.compress(json.dumps(F).encode())))
