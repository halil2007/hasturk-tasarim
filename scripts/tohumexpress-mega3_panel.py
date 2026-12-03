# Üst menü (mega menü) › Topraklar: "Toprak Düzenleyiciler ve Katkı Maddeleri" altında üçüncü seviye
# (Torf, Perlit, Vermikülit, Cocopeat, Dekoratif Taşlar, Kil Bilyesi, Toprak Düzenleyiciler) — HasTürk sitesindeki gibi.
# Kaynak: veri/tohumexpress/toprak-duzenleyici-alt.json. Bağlantı: /kategori?k=toprak&alt2=<ad> (worker.js ürünleri süzer).
# Her çalıştırmada güncel listeyle yeniden yazılır (MEGA3 işareti). Çalıştırma: python3 scripts/tohumexpress-mega3_panel.py
import glob, json, os, re
from urllib.parse import quote

R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
D = json.load(open(os.path.join(R, 'veri/tohumexpress/toprak-duzenleyici-alt.json'), encoding='utf-8'))
UST = D['ust']
SIRA = ['Torf', 'Perlit', 'Vermikülit', 'Cocopeat', 'Dekoratif Taşlar', 'Kil Bilyesi', 'Toprak Düzenleyiciler']  # HasTürk menüsündeki sıra
ADLAR = [a for a in SIRA if a in D['alt']] + [a for a in D['alt'] if a not in SIRA]
K = lambda alt=None, alt2=None: 'tohumexpress-kategori.html?k=toprak' + ('&alt=' + quote(alt) if alt else '') + ('&alt2=' + quote(alt2) if alt2 else '')
SOL = ['Özel Bitki Toprakları', 'Sebze ve Meyve Yetiştirme Toprakları', 'Genel Kullanım ve Saksı Toprakları']
SAG = ['Özel Amaçlı Ürünler ve Setler']
b = lambda a: f'<li><a class="m3b" href="{K(a)}">{a}</a></li>'
ORTA = (f'<li><a class="m3b" href="{K(UST)}">{UST}</a><ul class="m3">'
        + ''.join(f'<li><a href="{K(alt2=a)}">{a}</a></li>' for a in ADLAR) + '</ul></li>')
YENI = ('<!--MEGA3--><div class="m3g"><ul>' + ''.join(b(a) for a in SOL) + '</ul><ul>' + ORTA + '</ul><ul>'
        + ''.join(b(a) for a in SAG) + '</ul></div><!--/MEGA3-->')
TOPRAK_UL = re.compile(r'(<div class="mh"><b>Topraklar</b><a href="[^"]*">Tümünü gör ›</a></div>)(?:<ul>.*?</ul>|<!--MEGA3-->.*?<!--/MEGA3-->)', re.S)
CSS = ('\n  /* MEGA3 */ .ust-nav .ms .m3g { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px 32px; columns: auto; }'
       ' .ust-nav .ms .m3g > ul { list-style: none; margin: 0; padding: 0; columns: auto; } .ust-nav .ms .m3g a.m3b { border-left: 0; padding: 0 0 14px; font-weight: 700; color: var(--g-dd); font-size: 14.5px; line-height: 1.35; }'
       ' .ust-nav .ms .m3g ul.m3 { list-style: none; margin: -6px 0 0; padding: 0; columns: auto; } .ust-nav .ms .m3g ul.m3 li a { padding: 4px 0 4px 12px; font-size: 13.5px; color: #55625a; }\n')

n = 0
for f in sorted(glob.glob(os.path.join(R, 'taslak', '*.html'))):
    s = open(f, encoding='utf-8').read()
    eski = s
    s = re.sub(r'<li class="m3p"><!--MEGA3-->.*?<!--/MEGA3--></li>', '<li><a href="' + K(UST) + '">' + UST + '</a></li>', s, flags=re.S)  # ilk sürüm
    s = re.sub(r'\n  /\* MEGA3 \*/[^\n]*\n', '\n', s)
    if not TOPRAK_UL.search(s):
        continue
    s = TOPRAK_UL.sub(lambda m: m.group(1) + YENI, s, count=1)
    if '/* UST_MENU */' in s:
        s = s.replace('  /* UST_MENU */', CSS.lstrip('\n') + '  /* UST_MENU */', 1)
    else:
        s = s.replace('</style>', CSS + '</style>', 1)
    if s != eski:
        open(f, 'w', encoding='utf-8').write(s); n += 1
print('mega menü üçüncü seviye:', n, 'sayfa')
