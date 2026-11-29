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
HK_CSS = """<style>
.hk { padding: 28px 0 70px; }
.tohum-about { width: 100%; max-width: 1200px; margin: 0 auto; padding: 56px; background: linear-gradient(135deg, #fdfbf7 0%, #f4f9f4 100%); border-radius: 24px; position: relative; overflow: hidden; }
.tohum-about * { box-sizing: border-box; }
.tohum-about::before { content: ''; position: absolute; top: -100px; right: -100px; width: 350px; height: 350px; background: rgba(245, 147, 30, .05); border-radius: 50%; }
.tohum-about::after { content: ''; position: absolute; bottom: -120px; left: -120px; width: 400px; height: 400px; background: rgba(11, 112, 56, .05); border-radius: 50%; }
.tohum-content { position: relative; z-index: 1; }
.tohum-header { text-align: center; margin-bottom: 46px; }
.tohum-badge { display: inline-block; background: linear-gradient(135deg, #0b7038, #168c48); color: #fff; padding: 9px 26px; border-radius: 30px; font-size: 13px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; margin: 0 0 22px; }
.tohum-title { font-size: 36px; font-weight: 700; color: #2d3a2e; margin: 0; line-height: 1.3; }
.tohum-title span { color: #f5931e; }
.tohum-main { display: flex; gap: 48px; margin-bottom: 46px; }
.tohum-left { flex: 1.2; } .tohum-right { flex: .8; display: flex; flex-direction: column; gap: 18px; }
.tohum-intro { font-size: 18px; color: #0b7038; font-weight: 600; margin: 0 0 26px; padding: 20px 24px; border-left: 4px solid #f5931e; background: rgba(255, 255, 255, .75); border-radius: 0 12px 12px 0; line-height: 1.7; }
.tohum-text { font-size: 16px; line-height: 1.85; color: #4a5a4b; margin: 0 0 20px; }
.tohum-stat { background: #fff; padding: 24px; border-radius: 16px; text-align: center; box-shadow: 0 6px 25px rgba(11, 112, 56, .08); border: 1px solid rgba(11, 112, 56, .05); }
.tohum-stat-title { font-size: 22px; font-weight: 700; color: #f5931e; margin-bottom: 6px; }
.tohum-stat-label { font-size: 13px; color: #6b7c6c; text-transform: uppercase; letter-spacing: 1px; font-weight: 600; }
.tohum-features { padding: 38px; background: #fff; border-radius: 20px; box-shadow: 0 6px 25px rgba(11, 112, 56, .05); }
.tohum-features-title { font-size: 24px; font-weight: 700; color: #2d3a2e; margin: 0 0 30px; text-align: center; }
.tohum-features-grid { display: flex; gap: 26px; }
.tohum-feature-item { flex: 1; text-align: center; padding: 24px 20px; background: #fdfbf7; border-radius: 16px; border: 1px solid rgba(245, 147, 30, .15); transition: transform .3s ease; }
.tohum-feature-item:hover { transform: translateY(-5px); }
.tohum-feature-icon { display: inline-flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #f5931e, #f8b133); color: #fff; width: 50px; height: 50px; border-radius: 50%; font-size: 20px; margin-bottom: 16px; }
.tohum-feature-name { font-size: 16px; font-weight: 700; color: #0b7038; margin: 0 0 10px; }
.tohum-feature-text { font-size: 14px; color: #4a5a4b; line-height: 1.6; margin: 0; }
.tohum-footer { margin-top: 38px; text-align: center; padding: 28px; background: rgba(255, 255, 255, .55); border-radius: 16px; }
.tohum-footer-text { font-size: 17px; color: #4a5a4b; line-height: 1.7; margin: 0 0 18px; }
.tohum-footer-text strong { color: #0b7038; }
.tohum-location { display: inline-flex; align-items: center; gap: 8px; padding: 11px 24px; background: linear-gradient(135deg, #0b7038, #168c48); border-radius: 30px; font-size: 14px; color: #fff; font-weight: 600; }
@media (max-width: 1024px) { .tohum-about { padding: 46px 36px; } .tohum-main { gap: 32px; } .tohum-title { font-size: 31px; } .tohum-features-grid { gap: 18px; } }
@media (max-width: 768px) { .hk { padding: 16px 0 50px; } .tohum-about { padding: 34px 20px; border-radius: 20px; } .tohum-header { margin-bottom: 30px; } .tohum-badge { font-size: 11px; padding: 8px 20px; margin-bottom: 18px; } .tohum-title { font-size: 25px; }
  .tohum-main { flex-direction: column; gap: 26px; margin-bottom: 32px; } .tohum-right { flex-direction: row; flex-wrap: wrap; gap: 12px; } .tohum-stat { flex: 1; min-width: calc(50% - 6px); padding: 18px 12px; } .tohum-stat-title { font-size: 19px; } .tohum-stat-label { font-size: 11px; }
  .tohum-intro { font-size: 16px; padding: 16px 18px; } .tohum-text { font-size: 15px; } .tohum-features { padding: 26px 16px; } .tohum-features-title { font-size: 20px; margin-bottom: 22px; } .tohum-features-grid { flex-direction: column; gap: 14px; }
  .tohum-footer { margin-top: 28px; padding: 22px 16px; } .tohum-footer-text { font-size: 15px; } .tohum-location { font-size: 13px; padding: 10px 18px; } }
@media (max-width: 400px) { .tohum-about { padding: 28px 16px; } .tohum-title { font-size: 22px; } }
</style>"""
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
    if ad == 'hakkimizda': govde = f'<main class="wrap hk">{CSS}{HK_CSS}<!--SAYFA-->{ic}<!--/SAYFA-->{GIZLI}</main>'
    if ad == 'iletisim': govde = f'<main class="wrap ilet">{CSS}{ILET_CSS}<div class="ust"><!--SAYFA-->{ic}<!--/SAYFA--></div>{ILET}{GIZLI}</main>'
    s = h[:a] + govde + h[b:]
    s = re.sub(r'<title>.*?</title>', '<title>' + H.escape(baslik) + ' | Tohum Express</title>', s, count=1, flags=re.S)
    s = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="' + H.escape(aciklama) + '">', s, count=1)
    s = s.replace('<head>', '<head>\n<base href="/">', 1).replace('</head>', f'<link rel="canonical" href="https://tohumexpress.com/{ad}"></head>', 1)
    s = s.replace('href="#planla"', 'href="tohumexpress-ana-sayfa.html#planla"')
    open(T + 'tohumexpress-' + ad + '.html', 'w').write(s)
print(len(SAYFA), 'sayfa')
