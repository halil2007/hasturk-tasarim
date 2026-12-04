#!/usr/bin/env python3
# Tema havuzu: "İş Makinesi Kiralama" şablon seti (id: platform). Satış değil talep toplama sitesi: sepet, ödeme, fiyat yok;
# her makine sayfası teklif formuna götürür. Bu yüzden İP sepet/ödeme hattından türetilmez; sayfalar burada sıfırdan kurulur,
# ortak altyapı (tema havuzu, F['/~platform/…'], markaDoldur, magazaUygula, tema görselleri KV'de, kurumsal sayfa düzenleme) aynıdır.
#
# Girdi : veri/platform/makineler.json (scripts/platform-veri.py üretir; fiyat/stok yok), veri/platform/foto/*.webp (makine görselleri),
#         veri/platform/gorsel/ (logo.png, banner-1..3.webp: kullanıcının verdiği marka görselleri)
# Çıktı : { '/~platform/tohumexpress-<sayfa>.html', '/~platform/makineler.json', '/tohumexpress-foto/pl-*.(webp|png|css|js)' }
#         Makine listesi, makine sayfası ve öne çıkanlar çalışma anında src/tohumexpress/platform-tema.js ile doldurulur (<!--PL_*-->).
# Marka : "Firma Adı" ve platform-alan.invalid yer tutucuları çalışma anında (tema-havuz.js > markaDoldur) doldurulur; telefon, WhatsApp,
#         e-posta, adres ve çalışma saatleri mağaza bilgilerinin varsayılan değerleriyle yazılır (magaza.js > magazaUygula günceller).
#
#   python3 scripts/platform-sablon.py --olc          # dosya boyutları
#   python3 scripts/platform-sablon.py --yaz <klasör> # sayfaları incelemek için yazar
import base64, hashlib, html as H, io, json, os, re, sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(KOK, 'veri', 'platform')
FOTO, GORSEL = os.path.join(V, 'foto'), os.path.join(V, 'gorsel')
ON, AD_YER, ALAN_YER = '/~platform', 'Firma Adı', 'platform-alan.invalid'
FY = '/tohumexpress-foto/pl-'
# mağaza bilgilerinin varsayılanları (magaza.js > VARSAYILAN): canlıda panelden girilen değerlerle, demoda yer tutucularla değişir
TEL, TEL_L, WA, EPOSTA = '0505 118 29 29', 'tel:+905051182929', 'https://wa.me/905051182929', 'info@hasturkgubre.com.tr'
ADRES, SAAT = 'Kızılcaali Mah., Karakoçan Çıkmazı Sk. No:7/1, 34540 Çatalca / İstanbul', 'Hafta içi 09:00–18:00'
e = lambda x: H.escape(str(x or ''), quote=True)

D = json.load(open(os.path.join(V, 'makineler.json'), encoding='utf-8'))
KAT, M = D['kategoriler'], D['makineler']
KAD = {k['slug']: k['ad'] for k in KAT}
def km(k): return [m for m in M if m['kat'] == k]
def sayi(n): return ('%g' % n).replace('.', ',')
def aralik(L):
    h = [m['anahtar'].get('calisma') for m in L if m['anahtar'].get('calisma')]
    return '' if not h else (sayi(min(h)) + ' m' if min(h) == max(h) else sayi(min(h)) + ' – ' + sayi(max(h)) + ' m')
def foto_var(ad): return os.path.exists(os.path.join(FOTO, ad))
# kategori kutusunda sahada çekilmiş fotoğraf: galerilerdeki görsellerin bir kısmı teknik föy (yazılı sayfa) olduğundan
# grup başına elle seçildi (gözle bakılarak); dosya yoksa ya da yeni grup gelirse ilk makinenin ürün görseli (-1, beyaz fon)
KAT_SECIM = {'akulu-makasli-platform': ('compact-8nae-akulu-makasli-platform', 3), 'dizel-eklemli-platform': ('ha16-rtj-dizel-eklemli-platform', 3),
             'dizel-teleskopik-platform': ('haulotte-ht-16-rtj-pro-dizel-teleskopik-platform', 2), 'akulu-dikey-platform': ('haulotte-star-6-crawler-akulu-dikey-platform', 2),
             'cekilebilir-platform': ('haulotte-quick-up-12-cekilebilir-platform', 2), 'romorklu-platform': ('hta13p-romorklu-platform', 2),
             'aracustu-platform': ('steiger-t-510-hf', 2)}
KAT_FOTO = {}
for k in KAT:
    L = km(k['slug']); sec = KAT_SECIM.get(k['slug'])
    if sec and not (any(m['slug'] == sec[0] for m in L) and foto_var('m-%s-%d.webp' % sec)): sec = None
    if not sec and L: sec = (L[0]['slug'], 1)
    KAT_FOTO[k['slug']] = sec

# ---------- ikonlar (yalnız küçük işlevsel çizgi simgeleri) ----------
def ik(y, c=''):
    return f'<svg{" class=" + chr(34) + c + chr(34) if c else ""} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">{y}</svg>'
I_TEL = '<path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'
I_WA = '<path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3.2 3.1z"/><path d="M9 9.5c.3 2 2.2 4.1 4.5 4.6l1.2-1.2 1.8.9c-.3 1-1.2 1.7-2.3 1.6C11 15.1 8.8 13 8.4 10.2c-.1-1 .5-1.9 1.5-2.2l.9 1.8z"/>'
I_MAIL = '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'
I_SAAT = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
I_KONUM = '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'
I_MENU = '<path d="M4 7h16M4 12h16M4 17h16"/>'
I_KAPAT = '<path d="M6 6l12 12M18 6 6 18"/>'
I_SAG = '<path d="M5 12h14M13 6l6 6-6 6"/>'
I_ASAGI = '<path d="m6 9 6 6 6-6"/>'
I_SOL_O = '<path d="m15 6-6 6 6 6"/>'
I_SAG_O = '<path d="m9 6 6 6-6 6"/>'
I_FORM = '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h4"/>'
I_TAKVIM = '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'
I_KAMYON = '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>'
I_ONAY = '<path d="M20 6 9 17l-5-5"/>'
I_ISCI = '<path d="M5 13a7 7 0 0 1 14 0"/><path d="M3 13h18v2H3zM12 6v3"/><path d="M8 18c1 2 7 2 8 0"/>'
I_SEKTOR = {
    'insaat': '<path d="M3 21h18M6 21V9l6-4 6 4v12"/><path d="M10 21v-5h4v5"/>',
    'fabrika': '<path d="M3 21V10l5 3V10l5 3V6h4v15z"/><path d="M3 21h18"/>',
    'depo': '<path d="M3 21V8l9-5 9 5v13"/><path d="M7 21v-8h10v8M7 17h10"/>',
    'cephe': '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
    'elektrik': '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
    'etkinlik': '<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/><path d="M4 9h16"/>',
    'peyzaj': '<path d="M12 21v-6"/><path d="M12 15c-4 0-6-3-6-6a6 6 0 0 1 12 0c0 3-2 6-6 6z"/>',
    'tabela': '<rect x="3" y="4" width="18" height="10" rx="1"/><path d="M8 14v7M16 14v7M7 9h10"/>',
}

LOGO = f'<img class="plLogoImg" src="{FY}logo.webp" alt="{AD_YER}" width="300" height="93" decoding="async">'

ILLER = ('Adana Adıyaman Afyonkarahisar Ağrı Aksaray Amasya Ankara Antalya Ardahan Artvin Aydın Balıkesir Bartın Batman Bayburt Bilecik Bingöl Bitlis Bolu Burdur '
         'Bursa Çanakkale Çankırı Çorum Denizli Diyarbakır Düzce Edirne Elazığ Erzincan Erzurum Eskişehir Gaziantep Giresun Gümüşhane Hakkari Hatay Iğdır Isparta '
         'İstanbul İzmir Kahramanmaraş Karabük Karaman Kars Kastamonu Kayseri Kırıkkale Kırklareli Kırşehir Kilis Kocaeli Konya Kütahya Malatya Manisa Mardin Mersin '
         'Muğla Muş Nevşehir Niğde Ordu Osmaniye Rize Sakarya Samsun Siirt Sinop Sivas Şanlıurfa Şırnak Tekirdağ Tokat Trabzon Tunceli Uşak Van Yalova Yozgat Zonguldak').split()

# ---------- ortak parçalar ----------
def mega():
    li = ''.join(f'<li><a href="/makineler?k={k["slug"]}"><img src="{FY}k-{KAT_FOTO[k["slug"]][0]}.webp" alt="" width="56" height="56" loading="lazy"><span><b>{e(k["ad"])}</b><small>{len(km(k["slug"]))} model · {e(aralik(km(k["slug"])))}</small></span></a></li>' for k in KAT)
    return f'<div class="plMega" id="plMega"><ul>{li}</ul><a class="plMega-t" href="/makineler">Tüm makineler {ik(I_SAG)}</a></div>'

def ust():
    return (f'<div class="plUst"><div class="plW plUst-i"><span>{ik(I_SAAT)}{SAAT}</span><a href="mailto:{EPOSTA}">{ik(I_MAIL)}{EPOSTA}</a><a href="{TEL_L}">{ik(I_TEL)}{TEL}</a></div></div>'
            '<header class="plH" id="plH"><div class="plW plH-i">'
            f'<a class="plLogo" href="/" aria-label="{AD_YER} ana sayfa">{LOGO}</a>'
            '<nav class="plNav" aria-label="Ana menü"><ul>'
            f'<li class="plNav-m"><a href="/makineler" class="plNav-mb" aria-haspopup="true" aria-expanded="false" aria-controls="plMega">Makineler{ik(I_ASAGI)}</a>{mega()}</li>'
            '<li><a href="/#nasil">Kiralama süreci</a></li><li><a href="/#rehber">Makine seçimi</a></li><li><a href="/#sektorler">Sektörler</a></li>'
            '<li><a href="/hakkimizda">Hakkımızda</a></li><li><a href="/iletisim">İletişim</a></li></ul></nav>'
            f'<div class="plH-a"><a class="plTel" href="{TEL_L}">{ik(I_TEL)}<span><small>Bize ulaşın</small><b>{TEL}</b></span></a>'
            f'<a class="plBtn plBtn-o plH-t" href="/teklif-al">Teklif Al</a>'
            f'<button class="plBurger" type="button" aria-controls="plMenu" aria-expanded="false" aria-label="Menüyü aç">{ik(I_MENU)}</button></div>'
            '</div></header>'
            '<div class="plMenu" id="plMenu" hidden><div class="plMenu-p" role="dialog" aria-modal="true" aria-label="Menü">'
            f'<div class="plMenu-u"><b>Menü</b><button type="button" class="plMenu-x" aria-label="Menüyü kapat">{ik(I_KAPAT)}</button></div>'
            '<p class="plMenu-b">Makineler</p><ul class="plMenu-k">'
            + ''.join(f'<li><a href="/makineler?k={k["slug"]}">{e(k["ad"])}<small>{len(km(k["slug"]))}</small></a></li>' for k in KAT)
            + '<li><a href="/makineler">Tüm makineler</a></li></ul><p class="plMenu-b">Kurumsal</p><ul class="plMenu-k">'
            '<li><a href="/#nasil">Kiralama süreci</a></li><li><a href="/#rehber">Makine seçimi</a></li><li><a href="/#sektorler">Sektörler</a></li><li><a href="/hakkimizda">Hakkımızda</a></li><li><a href="/iletisim">İletişim</a></li></ul>'
            f'<div class="plMenu-a"><a class="plBtn plBtn-o" href="/teklif-al">Teklif Al</a><a class="plBtn plBtn-c" href="{TEL_L}">{ik(I_TEL)}Ara</a></div></div></div>')

WA_METIN = '?text=' + 'Merhaba%2C%20makine%20kiralama%20i%C3%A7in%20teklif%20almak%20istiyorum.'
def alt_bilgi():
    kat = ''.join(f'<li><a href="/makineler?k={k["slug"]}">{e(k["ad"])}</a></li>' for k in KAT)
    return ('<footer class="plF"><div class="plW">'
            '<div class="plF-cta"><div><h2>Projeniz için makine mi arıyorsunuz?</h2><p>Makineyi, süreyi ve şantiye bilgisini iletin; teklifinizi hazırlayıp size dönelim.</p></div>'
            f'<div class="plF-ctaB"><a class="plBtn plBtn-o" href="/teklif-al">Teklif Al {ik(I_SAG)}</a><a class="plBtn plBtn-b" href="{WA}{WA_METIN}" rel="noopener" target="_blank">{ik(I_WA)}WhatsApp</a></div></div>'
            '<div class="plF-g">'
            f'<div class="plF-m"><a class="plLogo plLogo-f" href="/">{LOGO}</a><p data-duzenle="footer">Makaslı, eklemli, teleskopik, dikey, römorklu ve araçüstü platform kiralama. Günlük, haftalık, aylık ve proje bazlı kiralama seçenekleri.</p></div>'
            f'<div><h3>Makineler</h3><ul>{kat}</ul></div>'
            '<div><h3>Kurumsal</h3><ul><li><a href="/hakkimizda">Hakkımızda</a></li><li><a href="/iletisim">İletişim</a></li><li><a href="/teklif-al">Teklif formu</a></li><li><a href="/gizlilik-politikasi">KVKK aydınlatma metni</a></li></ul></div>'
            f'<div><h3>İletişim</h3><ul class="plF-i"><li>{ik(I_TEL)}<a href="{TEL_L}">{TEL}</a></li><li>{ik(I_MAIL)}<a href="mailto:{EPOSTA}">{EPOSTA}</a></li><li>{ik(I_KONUM)}<span>{ADRES}</span></li><li>{ik(I_SAAT)}<span>{SAAT}</span></li></ul></div>'
            f'</div><div class="plF-a"><span>© {AD_YER}</span><span>Fiyat bilgisi teklifle verilir; sitede satış yapılmaz.</span></div></div></footer>'
            f'<nav class="plAlt" aria-label="Hızlı iletişim"><a href="{TEL_L}">{ik(I_TEL)}Ara</a><a href="{WA}{WA_METIN}" rel="noopener" target="_blank">{ik(I_WA)}WhatsApp</a><a href="/teklif-al" class="plAlt-t">{ik(I_FORM)}Teklif Al</a></nav>')

def secenekler(bos='Makine ya da makine grubu seçin'):
    o = f'<option value="">{e(bos)}</option>'
    for k in KAT:
        o += f'<optgroup label="{e(k["ad"])}"><option value="k:{k["slug"]}">{e(k["ad"])} (model fark etmez)</option>'
        o += ''.join(f'<option value="m:{m["slug"]}">{e(m["marka"] + " " + m["model"] if m["marka"] else m["model"])}</option>' for m in km(k['slug']))
        o += '</optgroup>'
    return o

SURE = [('gunluk', 'Günlük'), ('haftalik', 'Haftalık'), ('aylik', 'Aylık'), ('proje', 'Proje bazlı')]
def form(fid, tur='tam', baslik='', makine=''):
    """tur: tam (teklif sayfası), kisa (ana sayfa, iletişim), makine (makine sayfası: makine seçili ve gizli)."""
    sure = ''.join(f'<label class="plSec"><input type="radio" name="sure" value="{k}"{" checked" if k == "gunluk" else ""}><span>{a}</span></label>' for k, a in SURE)
    il = f'<datalist id="{fid}-iller">' + ''.join(f'<option value="{x}">' for x in ILLER) + '</datalist>'
    alan = lambda ad, et, ic, cls='': f'<label class="plAlan{(" " + cls) if cls else ""}"><span>{et}</span>{ic}</label>'
    mak = (f'<input type="hidden" name="makine" value="{e(makine)}">' if tur == 'makine' else
           alan('makine', 'Makine / makine grubu', f'<select name="makine" required>{secenekler()}</select>', 'plAlan-g'))
    ust = (alan('ad', 'Ad soyad *', '<input name="ad" autocomplete="name" required maxlength="80">')
           + alan('tel', 'Telefon *', '<input name="tel" type="tel" inputmode="tel" autocomplete="tel" required maxlength="20" placeholder="05XX XXX XX XX">'))
    if tur != 'kisa':
        ust += (alan('firma', 'Firma <i>(isteğe bağlı)</i>', '<input name="firma" autocomplete="organization" maxlength="120">')
                + alan('eposta', 'E-posta <i>(isteğe bağlı)</i>', '<input name="eposta" type="email" autocomplete="email" maxlength="160">'))
    is_ = mak + f'<fieldset class="plAlan plAlan-g plSure"><legend>Kiralama süresi *</legend><div>{sure}</div></fieldset>'
    is_ += alan('baslangic', 'Başlangıç tarihi', '<input name="baslangic" type="date">') if tur != 'kisa' else ''
    is_ += alan('il', 'Şantiye ili *', f'<input name="il" list="{fid}-iller" required maxlength="40" autocomplete="address-level1">{il}')
    if tur != 'kisa':
        is_ += alan('ilce', 'İlçe', '<input name="ilce" maxlength="60" autocomplete="address-level2">')
        is_ += alan('operator', 'Operatör tercihi', '<select name="operator"><option value="">Fark etmez</option><option value="operatorlu">Operatörlü</option><option value="operatorsuz">Operatörsüz</option></select>', 'plAlan-g')
        is_ += alan('not', 'Not <i>(iş tanımı, çalışma yüksekliği, zemin…)</i>', '<textarea name="not" rows="3" maxlength="2000"></textarea>', 'plAlan-g')
    kvkk = ('<label class="plOnay"><input type="checkbox" name="kvkk" required><span><a href="/gizlilik-politikasi" target="_blank">KVKK aydınlatma metnini</a> okudum; '
            'teklif hazırlanması için bilgilerimin işlenmesini ve benimle iletişime geçilmesini kabul ediyorum.</span></label>')
    return (f'<form class="plForm plForm-{tur}" id="{fid}" method="post" action="/api/talep" data-pl novalidate>{baslik}'
            f'<div class="plForm-g">{ust}{is_}</div>'
            '<div class="plGiz" aria-hidden="true"><label>Web sitesi<input name="web" tabindex="-1" autocomplete="off"></label></div>'
            f'{kvkk}<button class="plBtn plBtn-o plForm-b" type="submit">Teklif İste {ik(I_SAG)}</button>'
            '<p class="plForm-m" role="status" aria-live="polite"></p></form>')

FONT = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
        '<link href="https://fonts.googleapis.com/css2?family=Barlow+Semi+Condensed:wght@600;700&family=Barlow:wght@400;500;600;700&display=swap" rel="stylesheet">')

def sayfa(ad, baslik, aciklama, govde, yol='/', ek_head=''):
    kan = 'https://' + ALAN_YER + yol
    return ('<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
            f'<title>{e(baslik)}</title><meta name="description" content="{e(aciklama)}"><link rel="canonical" href="{kan}">'
            f'<meta name="theme-color" content="#0d2b6b"><meta property="og:site_name" content="{AD_YER}"><meta property="og:image" content="https://{ALAN_YER}{FY}banner-1.webp">'
            f'<link rel="icon" href="{FY}favicon-32.png" sizes="32x32"><link rel="apple-touch-icon" href="{FY}favicon-180.png">{FONT}'
            f'<link rel="stylesheet" href="{CSS_YOL}">{ek_head}</head>'
            f'<body class="pl pl-{ad}">{ust()}<main id="plAna">{govde}</main>{alt_bilgi()}<script src="{JS_YOL}" defer></script></body></html>')

# ---------- ana sayfa ----------
SEKTOR = [('insaat', 'İnşaat ve şantiye', 'Kaba ve ince inşaat, çelik ve beton yapı işleri'), ('fabrika', 'Fabrika ve endüstriyel tesis', 'Bakım, onarım ve montaj işleri'),
          ('depo', 'Depo ve lojistik', 'Raf araları, tavan ve aydınlatma bakımı'), ('cephe', 'Cephe ve cam işleri', 'Dış cephe, cam ve mantolama uygulamaları'),
          ('elektrik', 'Elektrik ve tesisat', 'Kablo, aydınlatma ve mekanik tesisat'), ('etkinlik', 'Etkinlik ve fuar', 'Sahne, ışık ve stant kurulumları'),
          ('peyzaj', 'Peyzaj ve ağaç bakımı', 'Ağaç budama ve park bahçe işleri'), ('tabela', 'Reklam ve tabela', 'Tabela, pano ve dış mekân reklam montajı')]
TURLER = [('Günlük', 'Kısa süreli ve tek seferlik işler için.'), ('Haftalık', 'Birkaç gün süren bakım ve montaj işleri için.'),
          ('Aylık', 'Uzun süren şantiye ve tesis işleri için.'), ('Proje bazlı', 'Birden fazla makine ya da belirli bir proje takvimi için.')]
REHBER = [('İç mekân, düz zemin; dikey erişim', 'akulu-makasli-platform', 'Akülü çalışır, sessiz ve emisyonsuzdur; geniş platformda birden fazla kişi çalışabilir.'),
          ('Dar koridor, raf arası; tek kişilik iş', 'akulu-dikey-platform', 'Kompakt gövdeyle dar alanlara girer.'),
          ('Hafif iş, hassas zemin, standart kapıdan geçiş', 'cekilebilir-platform', 'Hafif yapısıyla elle konumlandırılır.'),
          ('Engebeli arazi; engel üzerinden erişim', 'dizel-eklemli-platform', 'Eklemli bom engellerin üzerinden ve yana uzanır.'),
          ('Yükseğe ve uzağa erişim', 'dizel-teleskopik-platform', 'Teleskopik bom geniş yatay erişim sağlar.'),
          ('Sahadan sahaya sık taşıma', 'romorklu-platform', 'Araçla çekilir; stabilizer ayaklarla kurulur.'),
          ('Çok yüksek çalışma, yol kenarı ve cephe', 'aracustu-platform', 'Kamyon şasisinde gelir; en yüksek çalışma yüksekliği bu gruptadır.')]
def ana():
    sl = [('banner-1', 'Makaslı platform kiralama'), ('banner-2', 'Yüksekte güvenilir çözümler'), ('banner-3', 'Makaslı ve eklemli platformlar')]
    slide = ''.join(f'<li class="plSl{" on" if i == 0 else ""}" aria-roledescription="slayt" aria-label="{i + 1} / {len(sl)}"{"" if i == 0 else " aria-hidden=" + chr(34) + "true" + chr(34)}><a href="/teklif-al" tabindex="{0 if i == 0 else -1}">'
                    f'<picture><source media="(max-width:700px)" srcset="{FY}{b}-m.webp"><img src="{FY}{b}.webp" alt="{e(a)}" width="1600" height="640"{" fetchpriority=" + chr(34) + "high" + chr(34) if i == 0 else " loading=" + chr(34) + "lazy" + chr(34)}></picture></a></li>' for i, (b, a) in enumerate(sl))
    noktalar = ''.join(f'<button type="button" class="{"on" if i == 0 else ""}" aria-label="{i + 1}. slayt"></button>' for i in range(len(sl)))
    hmin = min(m['anahtar']['calisma'] for m in M if m['anahtar'].get('calisma')); hmax = max(m['anahtar']['calisma'] for m in M if m['anahtar'].get('calisma'))
    kat = ''.join(f'<li><a class="plKt" href="/makineler?k={k["slug"]}"><span class="plKt-g"><img src="{FY}m-{KAT_FOTO[k["slug"]][0]}-{KAT_FOTO[k["slug"]][1]}.webp" alt="{e(k["ad"])}" loading="lazy" width="640" height="480"></span>'
                  f'<span class="plKt-i"><b>{e(k["ad"])}</b><small>{len(km(k["slug"]))} model · {e(aralik(km(k["slug"])))} çalışma yüksekliği</small><span class="plKt-o">Makineleri gör {ik(I_SAG)}</span></span></a></li>' for k in KAT)
    adim = [(I_FORM, 'Makineyi ve süreyi belirleyin', 'Makine sayfalarındaki teknik özelliklere bakın ya da yalnız işinizi ve çalışma yüksekliğini yazın.'),
            (I_TEL, 'Teklif isteyin', 'Formu doldurun, arayın ya da WhatsApp’tan yazın. Şantiye ili, başlangıç tarihi ve süre teklif için yeterlidir.'),
            (I_TAKVIM, 'Teklifinizi alın', 'Fiyat, teslim tarihi, nakliye ve kiralama şartları teklifte yazılı olarak bildirilir.'),
            (I_KAMYON, 'Makine sahada', 'Teslim, kurulum ve iade ayrıntıları onayladığınız teklife göre planlanır.')]
    ad_ = ''.join(f'<li><span class="plAd-n">{i + 1}</span>{ik(y)}<h3>{a}</h3><p>{b}</p></li>' for i, (y, a, b) in enumerate(adim))
    tur = ''.join(f'<li><b>{a}</b><span>{b}</span></li>' for a, b in TURLER)
    sek = ''.join(f'<li>{ik(I_SEKTOR[k])}<b>{a}</b><span>{b}</span></li>' for k, a, b in SEKTOR)
    reh = ''.join(f'<tr><td>{e(a)}</td><td><a href="/makineler?k={k}">{e(KAD[k])}</a><small>{e(aralik(km(k)))}</small></td><td>{e(b)}</td></tr>' for a, k, b in REHBER)
    return f'''<section class="plHero" aria-roledescription="slayt gösterisi" aria-label="Öne çıkanlar"><ul class="plSlr" id="plSlr">{slide}</ul>
<button type="button" class="plSlr-o plSlr-p" aria-label="Önceki slayt">{ik(I_SOL_O)}</button><button type="button" class="plSlr-o plSlr-s" aria-label="Sonraki slayt">{ik(I_SAG_O)}</button><div class="plSlr-n" role="group" aria-label="Slaytlar">{noktalar}</div></section>
<section class="plGiris"><div class="plW plGiris-i"><div><p class="plUstB">Platform ve iş makinesi kiralama</p><h1>Yüksekte çalışma için kiralık platform</h1>
<p>Makaslı, eklemli, teleskopik, dikey, çekilebilir, römorklu ve araçüstü platformlar. Günlük, haftalık, aylık ya da proje bazlı kiralama için teklif isteyin.</p>
<div class="plGiris-b"><a class="plBtn plBtn-o" href="/teklif-al">Teklif Al {ik(I_SAG)}</a><a class="plBtn plBtn-b" href="/makineler">Makineleri incele</a></div></div>
<ul class="plSay"><li><b>{len(M)}</b><span>makine modeli</span></li><li><b>{len(KAT)}</b><span>makine grubu</span></li><li><b>{sayi(hmin)} – {sayi(hmax)} m</b><span>çalışma yüksekliği</span></li></ul></div></section>
<section class="plB plW" id="makineler" aria-labelledby="plKatH"><div class="plB-u"><div><p class="plUstB">Makine parkı</p><h2 id="plKatH">Makine grupları</h2></div><a class="plB-l" href="/makineler">Tüm makineler {ik(I_SAG)}</a></div>
<ul class="plKtL">{kat}</ul></section>
<section class="plB plB-z" id="nasil" aria-labelledby="plNasilH"><div class="plW"><div class="plB-u"><div><p class="plUstB">Kiralama süreci</p><h2 id="plNasilH">Kiralama nasıl işler?</h2></div></div>
<ol class="plAd">{ad_}</ol>
<div class="plTur"><div><h3>Kiralama seçenekleri</h3><p data-duzenle="kiralama">Süreyi teklif formunda seçersiniz; operatörlü ya da operatörsüz kiralama tercihinizi de belirtebilirsiniz. Uygunluk ve şartlar makineye ve projeye göre teklifte bildirilir.</p></div><ul>{tur}</ul></div></div></section>
<section class="plB plW" aria-labelledby="plOneH"><div class="plB-u"><div><p class="plUstB">Her gruptan</p><h2 id="plOneH">Öne çıkan makineler</h2></div><a class="plB-l" href="/makineler">Tümünü gör {ik(I_SAG)}</a></div>
<div class="plIz plIz-4"><!--PL_ONE--></div></section>
<section class="plB plB-k" id="rehber" aria-labelledby="plRehH"><div class="plW"><div class="plB-u"><div><p class="plUstB">Makine seçimi</p><h2 id="plRehH">İşinize uygun makine grubu</h2></div></div>
<p class="plB-a">Çalışma yüksekliği, platform yüksekliğinin yaklaşık 2 m fazlasıdır: platformda duran kişinin erişebildiği yüksekliktir. Emin değilseniz teklif formuna işinizi ve yüksekliği yazmanız yeterli.</p>
<div class="plTw"><table class="plReh"><thead><tr><th>İşin koşulu</th><th>Makine grubu</th><th>Neden</th></tr></thead><tbody>{reh}</tbody></table></div></div></section>
<section class="plB plW" id="sektorler" aria-labelledby="plSekH"><div class="plB-u"><div><p class="plUstB">Kullanım alanları</p><h2 id="plSekH">Hizmet verilen sektörler</h2></div></div><ul class="plSek">{sek}</ul></section>
<section class="plB plB-f" id="teklif" aria-labelledby="plHizH"><div class="plW plHiz"><div class="plHiz-m"><p class="plUstB">Hızlı teklif</p><h2 id="plHizH">Birkaç bilgiyle teklif isteyin</h2>
<p>Makineyi, süreyi ve şantiye ilini yazın; size telefonla dönelim. Ayrıntılı bilgi vermek isterseniz <a href="/teklif-al">teklif formunu</a> kullanın.</p>
<ul class="plIl"><li>{ik(I_TEL)}<a href="{TEL_L}">{TEL}</a></li><li>{ik(I_WA)}<a href="{WA}{WA_METIN}" rel="noopener" target="_blank">WhatsApp’tan yazın</a></li><li>{ik(I_SAAT)}<span>{SAAT}</span></li></ul></div>
{form("plFormAna", "kisa")}</div></section>'''

# ---------- diğer sayfalar ----------
def yol_(ad, son): return f'<nav class="plYol" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span aria-hidden="true">›</span>{ad}<span aria-current="page">{e(son)}</span></nav>'
def teklif():
    yan = (f'<aside class="plTk-y"><div class="plKut"><h2>Nasıl ilerler?</h2><ol class="plMini"><li>Formu gönderin.</li><li>Bilgileri kontrol edip sizi arayalım; gerekirse şantiye koşullarını soralım.</li>'
           '<li>Fiyat, teslim tarihi ve şartları içeren teklifi iletelim.</li></ol></div>'
           f'<div class="plKut plKut-k"><h2>Formla uğraşmak istemiyor musunuz?</h2><a class="plBtn plBtn-b" href="{TEL_L}">{ik(I_TEL)}{TEL}</a><a class="plBtn plBtn-w" href="{WA}{WA_METIN}" rel="noopener" target="_blank">{ik(I_WA)}WhatsApp’tan yazın</a><p>{SAAT}</p></div></aside>')
    return (f'<div class="plW plSy">{yol_("", "Teklif Al")}<div class="plSy-u"><h1>Kiralama teklifi isteyin</h1><p>Yıldızlı alanlar zorunludur. Bilgileriniz yalnız teklif hazırlamak ve sizinle iletişim kurmak için kullanılır.</p></div>'
            f'<div class="plTk"><div class="plKut plKut-f">{form("plFormTam", "tam")}</div>{yan}</div></div>')
def iletisim():
    k = lambda y, b, ic: f'<li>{ik(y)}<div><b>{b}</b>{ic}</div></li>'
    bil = ('<ul class="plIk">' + k(I_TEL, 'Telefon', f'<a href="{TEL_L}">{TEL}</a>') + k(I_WA, 'WhatsApp', f'<a href="{WA}{WA_METIN}" rel="noopener" target="_blank">Mesaj gönderin</a>')
           + k(I_MAIL, 'E-posta', f'<a href="mailto:{EPOSTA}">{EPOSTA}</a>') + k(I_KONUM, 'Adres', f'<span>{ADRES}</span>') + k(I_SAAT, 'Çalışma saatleri', f'<span>{SAAT}</span>') + '</ul>')
    return (f'<div class="plW plSy">{yol_("", "İletişim")}<div class="plSy-u"><h1>İletişim</h1><p>Kiralama teklifi, makine uygunluğu ve teknik sorularınız için bize ulaşın.</p></div>'
            f'<div class="plTk"><div><!--SAYFA-->{bil}<!--/SAYFA--></div><div class="plKut plKut-f"><h2 class="plKut-h">Teklif isteyin</h2>{form("plFormIl", "kisa")}</div></div></div>')
def hakkimizda():
    gr = ''.join(f'<li><a href="/makineler?k={k["slug"]}">{e(k["ad"])}</a> <small>{len(km(k["slug"]))} model</small></li>' for k in KAT)
    return (f'<div class="plW plSy plMetin">{yol_("", "Hakkımızda")}<div class="plSy-u"><h1>Hakkımızda</h1></div><!--SAYFA-->'
            '<p class="plDuz">Bu metin örnektir: firmanızın kuruluşunu, hizmet bölgenizi ve çalışma biçiminizi anlatan metni panelde <b>Sayfalar › Hakkımızda</b> bölümünden yazın.</p>'
            f'<p>{AD_YER}, yüksekte çalışma gerektiren işler için platform ve iş makinesi kiralama hizmeti verir. Makine parkındaki her modelin çalışma yüksekliği, kapasite ve ölçüleri makine sayfalarında yer alır.</p>'
            f'<h2>Makine grupları</h2><ul>{gr}</ul>'
            '<h2>Kiralama</h2><p>Günlük, haftalık, aylık ve proje bazlı kiralama için teklif verilir. Fiyat, teslim, nakliye ve kiralama şartları her iş için ayrı teklifte yazılı olarak bildirilir.</p>'
            '<!--/SAYFA--></div>')
def kvkk():
    return (f'<div class="plW plSy plMetin">{yol_("", "KVKK aydınlatma metni")}<div class="plSy-u"><h1>Kişisel verilerin korunması aydınlatma metni</h1></div><!--SAYFA-->'
            '<p class="plDuz">Bu metin örnek bir taslaktır; yayımlamadan önce hukuk danışmanınızla gözden geçirip panelde <b>Sayfalar › Gizlilik politikası</b> bölümünden güncelleyin.</p>'
            '<h2>Veri sorumlusu</h2><p>[Firma unvanı] (“Şirket”), 6698 sayılı Kişisel Verilerin Korunması Kanunu (“KVKK”) kapsamında veri sorumlusudur. Adres: ' + ADRES + ', e-posta: ' + EPOSTA + '.</p>'
            '<h2>İşlenen kişisel veriler</h2><p>Teklif formu ve iletişim kanalları üzerinden ilettiğiniz ad soyad, firma adı, telefon numarası, e-posta adresi; kiralama talebinize ilişkin makine, süre, başlangıç tarihi, şantiye il ve ilçesi ile not alanına yazdığınız bilgiler; formun güvenliği için IP adresinizin kısaltılmış hâli.</p>'
            '<h2>İşleme amaçları ve hukuki sebep</h2><p>Veriler; kiralama teklifinin hazırlanması, sizinle iletişime geçilmesi, sözleşme öncesi görüşmelerin yürütülmesi ve formun kötüye kullanımının önlenmesi amacıyla, KVKK m. 5/2-c (sözleşmenin kurulması ile doğrudan ilgili olması) ve m. 5/2-f (meşru menfaat) hukuki sebeplerine dayanılarak işlenir.</p>'
            '<h2>Aktarım</h2><p>Veriler, teklif hazırlanması için gerekli olduğu ölçüde ve hizmet aldığımız barındırma ve e-posta altyapısı sağlayıcıları dışında üçüncü kişilerle paylaşılmaz; yasal zorunluluk hâlinde yetkili kurumlara aktarılabilir.</p>'
            '<h2>Saklama süresi</h2><p>Talep bilgileri, talebin sonuçlanmasından sonra ilgili mevzuatta öngörülen süreler boyunca saklanır, süre sonunda silinir ya da anonim hâle getirilir.</p>'
            '<h2>Haklarınız</h2><p>KVKK m. 11 kapsamındaki haklarınızı (verilerinizin işlenip işlenmediğini öğrenme, düzeltme, silme, itiraz vb.) ' + EPOSTA + ' adresine yazılı olarak başvurarak kullanabilirsiniz.</p>'
            '<!--/SAYFA--></div>')

# ---------- biçim ve betik ----------
SAB = os.path.join(V, 'sablon')
CSS = open(os.path.join(SAB, 'platform.css'), encoding='utf-8').read()
JS = open(os.path.join(SAB, 'platform.js'), encoding='utf-8').read()
CSS_YOL = FY + 'stil-' + hashlib.sha1(CSS.encode()).hexdigest()[:10] + '.css'
JS_YOL = FY + 'betik-' + hashlib.sha1(JS.encode()).hexdigest()[:10] + '.js'

def ld_site():
    return ('<script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@graph': [
        {'@type': 'WebSite', 'name': AD_YER, 'url': 'https://' + ALAN_YER + '/'},
        {'@type': 'LocalBusiness', 'name': AD_YER, 'url': 'https://' + ALAN_YER + '/', 'telephone': TEL, 'email': EPOSTA, 'address': ADRES,
         'image': 'https://' + ALAN_YER + FY + 'logo.webp'}]}, ensure_ascii=False).replace('</', '<\\/') + '</script>')

def sayfalar():
    S = {
        'ana-sayfa': sayfa('ana', AD_YER + ': Makaslı Platform ve İş Makinesi Kiralama', 'Makaslı, eklemli, teleskopik, dikey, römorklu ve araçüstü platform kiralama. Günlük, haftalık, aylık ve proje bazlı kiralama için teklif isteyin.', ana(), '/', ld_site()),
        'makineler': sayfa('liste', 'Kiralık Platformlar ve İş Makineleri | ' + AD_YER, 'Kiralık makaslı, eklemli, teleskopik, dikey, römorklu ve araçüstü platformlar: çalışma yüksekliği, kapasite ve enerji bilgisiyle. Teklif isteyin.', '<!--PL_LISTE-->', '/makineler'),
        'makine': sayfa('makine', 'Makine | ' + AD_YER, 'Makine teknik özellikleri ve kiralama teklifi.', '<!--PL_MAKINE-->', '/makineler'),
        'teklif-al': sayfa('teklif', 'Kiralama Teklifi Al | ' + AD_YER, 'Platform ve iş makinesi kiralama teklifi isteyin: makine, süre, başlangıç tarihi ve şantiye bilgisi.', teklif(), '/teklif-al'),
        'iletisim': sayfa('iletisim', 'İletişim | ' + AD_YER, 'Telefon, WhatsApp, e-posta ve adres bilgileri; kiralama teklifi formu.', iletisim(), '/iletisim'),
        'hakkimizda': sayfa('hakkimizda', 'Hakkımızda | ' + AD_YER, 'Platform ve iş makinesi kiralama: makine grupları ve kiralama seçenekleri.', hakkimizda(), '/hakkimizda'),
        'gizlilik-politikasi': sayfa('kvkk', 'KVKK Aydınlatma Metni | ' + AD_YER, 'Teklif formu ve iletişim kanallarıyla toplanan kişisel verilere ilişkin aydınlatma metni.', kvkk(), '/gizlilik-politikasi'),
    }
    return S

# makine sayfası formu (çalışma anında makine değeri yazılır): şablona gizli olarak gömülür, platform-tema.js kopyalar
FORM_MAKINE = form('plFormMk', 'makine', '<h2 class="plKut-h">Bu makine için teklif al</h2>', '__MAKINE__')

# ---------- görseller ----------
def gorseller(out):
    from PIL import Image
    def koy(ad, im, q, en=None, tur='WEBP'):
        if en: im = im.copy(); im.thumbnail((en, en * 3))
        b = io.BytesIO(); im.save(b, tur, **({'quality': q, 'method': 6} if tur == 'WEBP' else {'optimize': True}))
        out[FY + ad] = ['image/webp' if tur == 'WEBP' else 'image/png', 1, base64.b64encode(b.getvalue()).decode()]
    logo = Image.open(os.path.join(GORSEL, 'logo.webp')).convert('RGB')
    koy('logo.webp', logo, 82, 600)
    ic = logo.crop((0, 0, 279, 279))  # logonun sol kısmı: makaslı platform simgesi
    for s in (32, 180, 192): koy('favicon-%d.png' % s, ic.resize((s, s), Image.LANCZOS).quantize(48), 0, None, 'PNG')
    for i in (1, 2, 3):
        b = Image.open(os.path.join(GORSEL, 'banner-%d.webp' % i)).convert('RGB')
        koy('banner-%d.webp' % i, b, 62, 1600); koy('banner-%d-m.webp' % i, b, 60, 900)
    for m in M:
        for i in range(1, 5):
            p = os.path.join(FOTO, 'm-%s-%d.webp' % (m['slug'], i))
            if not os.path.exists(p): continue
            out[FY + 'm-%s-%d.webp' % (m['slug'], i)] = ['image/webp', 1, base64.b64encode(open(p, 'rb').read()).decode()]
            if i == 1:  # kart görseli
                im = Image.open(p).convert('RGB'); koy('k-%s.webp' % m['slug'], im, 70, 440)

def veri_json():
    L = []
    for m in M:
        n = len([1 for i in range(1, 5) if foto_var('m-%s-%d.webp' % (m['slug'], i))])
        L.append({k: m[k] for k in ('slug', 'ad', 'model', 'marka', 'kat', 'ozet', 'metab', 'aciklama', 'ozellik', 'anahtar')} | {'g': n})
    return json.dumps({'kategoriler': KAT, 'makineler': L}, ensure_ascii=False, separators=(',', ':'))

def dosyalar():
    out = {}
    for ad, h in sayfalar().items(): out[ON + '/tohumexpress-' + ad + '.html'] = ['text/html; charset=utf-8', 0, h]
    out[ON + '/makineler.json'] = ['application/json; charset=utf-8', 0, veri_json()]
    out[ON + '/form-makine.html'] = ['text/html; charset=utf-8', 0, FORM_MAKINE]
    out[CSS_YOL] = ['text/css; charset=utf-8', 0, CSS]
    out[JS_YOL] = ['application/javascript; charset=utf-8', 0, JS]
    gorseller(out)
    return out

if __name__ == '__main__':
    F = dosyalar()
    if '--olc' in sys.argv:
        import gzip
        top = gz = 0
        for k, v in sorted(F.items()):
            n = len(v[2].encode()) if not v[1] else len(base64.b64decode(v[2])); top += n
            if not v[1]: gz += len(gzip.compress(v[2].encode()))
            print(f'{n:>9}  {k}')
        print('toplam', top, '· paketteki metin (gzip) ~', gz)
    if '--yaz' in sys.argv:
        d = sys.argv[sys.argv.index('--yaz') + 1]; os.makedirs(d, exist_ok=True)
        for k, v in F.items():
            if not v[1]: open(os.path.join(d, k.split('/')[-1]), 'w', encoding='utf-8').write(v[2])
