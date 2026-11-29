# Kurumsal sayfalar: Hakkımızda, İletişim ayrı; sözleşmeler (Teslimat ve İade, Ön Bilgilendirme, Mesafeli Satış, Gizlilik) ayrı sayfalar
# İçerik: veri/tohumexpress/sayfalar/<ad>.html. Panelden düzenlenen içerik KV'de ("sayfa:<ad>") tutulur, sunucu <!--SAYFA--> arasını değiştirir.
import re, html as H, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sayfalar_ilet import ILET, ILET_CSS
T = '/home/user/hasturk-tasarim/taslak/'
V = '/home/user/hasturk-tasarim/veri/tohumexpress/sayfalar/'
h = open(T + 'tohumexpress-ana-sayfa.html').read()
a, b = h.index('<main>'), h.index('</main>') + 7
ids = sorted(set(re.findall(r"(?:getElementById|sira)\('([\w-]+)'", h)) - set(re.findall(r'id="([\w-]+)"', h[:a] + h[b:])))
GIZLI = '<div hidden>' + ''.join(f'<div id="{i}"></div>' for i in ids) + '</div>'
SAYFA = [
 ('hakkimizda', 'Hakkımızda', 'Tohum Express kimdir, neler sunar: tohum, fide, toprak, gübre, bahçe yatağı ve saksılar.', None),
 ('iletisim', 'İletişim', 'Tohum Express iletişim bilgileri: telefon, WhatsApp, e-posta ve adres.', None),
 ('teslimat-ve-iade', 'Teslimat ve İade Koşulları', 'Tohum Express teslimat, kargo, cayma hakkı ve iade koşulları.', 'yasal'),
 ('on-bilgilendirme-formu', 'Ön Bilgilendirme Formu', 'Tohum Express ön bilgilendirme formu: satıcı, fiyat, ödeme, teslimat ve cayma hakkı bilgileri.', 'yasal'),
 ('mesafeli-satis-sozlesmesi', 'Mesafeli Satış Sözleşmesi', 'Tohum Express mesafeli satış sözleşmesi.', 'yasal'),
 ('gizlilik-politikasi', 'Gizlilik Politikası ve KVKK', 'Tohum Express gizlilik ve güvenlik politikası, çerezler ve KVKK kapsamındaki haklarınız.', 'yasal'),
]
CSS = """<style>
.kurum { padding: 30px 0 70px; display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 48px; align-items: start; }
.kurum.tek { grid-template-columns: minmax(0, 1fr); max-width: 820px; }
.kurum nav.yan { position: sticky; top: 110px; display: grid; gap: 2px; border: 1px solid var(--line); border-radius: 16px; padding: 10px; background: #fff; }
.kurum nav.yan b { font-size: 12px; letter-spacing: .06em; text-transform: uppercase; color: var(--muted); padding: 6px 12px; }
.kurum nav.yan a { padding: 10px 12px; border-radius: 10px; font-weight: 600; color: var(--ink); font-size: 14.5px; }
.kurum nav.yan a:hover { background: var(--g-s); } .kurum nav.yan a.on { background: var(--g-s); color: var(--g); }
.metin { max-width: 780px; color: #2c3a30; font-size: 16px; line-height: 1.75; }
.metin h1 { font-family: Fraunces, Georgia, serif; font-size: clamp(28px, 4vw, 38px); color: var(--g-dd); margin: 0 0 14px; line-height: 1.15; }
.metin h2 { font-size: 21px; color: var(--g-dd); margin: 30px 0 8px; } .metin h3 { font-size: 17px; margin: 22px 0 6px; }
.metin p { margin: 0 0 12px; } .metin ul, .metin ol { padding-left: 22px; } .metin li { margin: 5px 0; } .metin a { color: var(--g); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
.metin dl { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 8px 16px; margin: 10px 0 16px; background: #f7f9f6; border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; }
.metin dt { font-weight: 700; } .metin dd { margin: 0; word-break: break-word; }
.metin .gnc { color: var(--muted); font-size: 13.5px; margin-top: 26px; }
@media (max-width: 900px) { .kurum { grid-template-columns: minmax(0, 1fr); gap: 18px; } .kurum nav.yan { position: static; display: flex; overflow-x: auto; scrollbar-width: none; } .kurum nav.yan b { display: none; } .kurum nav.yan a { flex: none; } .metin { font-size: 15.5px; } .metin dl { grid-template-columns: 1fr; gap: 2px; } .metin dd { margin-bottom: 8px; } }
</style>"""
YASAL = [x for x in SAYFA if x[3] == 'yasal']
for ad, baslik, aciklama, tur in SAYFA:
    ic = open(V + ad + '.html', encoding='utf-8').read().strip()
    nav = ''
    if tur == 'yasal':
        nav = '<nav class="yan" aria-label="Sözleşmeler"><b>Sözleşmeler</b>' + ''.join(f'<a href="/{x[0]}" class="{"on" if x[0] == ad else ""}">{x[1]}</a>' for x in YASAL) + '</nav>'
    govde = f'<main class="wrap kurum{"" if nav else " tek"}">{CSS}{nav}<article class="metin"><!--SAYFA-->{ic}<!--/SAYFA--><p class="gnc">Son güncelleme: 29 Kasım 2026</p></article>{GIZLI}</main>'
    if ad == 'iletisim': govde = f'<main class="wrap ilet">{CSS}{ILET_CSS}<div class="ust"><!--SAYFA-->{ic}<!--/SAYFA--></div>{ILET}{GIZLI}</main>'
    s = h[:a] + govde + h[b:]
    s = re.sub(r'<title>.*?</title>', '<title>' + H.escape(baslik) + ' | Tohum Express</title>', s, count=1, flags=re.S)
    s = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="' + H.escape(aciklama) + '">', s, count=1)
    s = s.replace('<head>', '<head>\n<base href="/">', 1).replace('</head>', f'<link rel="canonical" href="https://tohumexpress.com/{ad}"></head>', 1)
    s = s.replace('href="#planla"', 'href="tohumexpress-ana-sayfa.html#planla"')
    open(T + 'tohumexpress-' + ad + '.html', 'w').write(s)
print(len(SAYFA), 'sayfa')
