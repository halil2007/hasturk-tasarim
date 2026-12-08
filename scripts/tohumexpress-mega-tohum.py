# Üst menü (mega menü) › Tohumlar: ana tohum kategorileri ve alt kategorileri (Sebze › Biber Tohumu …).
# Kaynak: veri/tohumexpress/tohum-alt.json (alt kategori atamaları). Bağlantı: /kategori?k=<kat>&alt=<ad>
# (kategori sayfası ?alt= ile o alt kategoriyi seçili açar). Her çalıştırmada güncel listeyle yeniden yazılır (MEGAT işareti).
# Çalıştırma: python3 scripts/tohumexpress-mega-tohum.py  (ardından tohumexpress-taslak-yayinla.py)
import glob, json, os, re
from urllib.parse import quote

R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
VAR = set(json.load(open(os.path.join(R, 'veri/tohumexpress/tohum-alt.json'), encoding='utf-8'))['alt'].values())
K = lambda k, alt=None: 'tohumexpress-kategori.html?k=' + k + ('&alt=' + quote(alt) if alt else '')
tr = lambda a: a.replace('Ç', 'C~').replace('Ö', 'O~').replace('Ş', 'S~').replace('İ', 'I~').replace('Ü', 'U~').replace('Ğ', 'G~')
sirala = lambda L: sorted(L, key=lambda a: (a.startswith('Diğer'), tr(a)))
AROMA = ['Aromatik Bitki Tohumu', 'Maydanoz Tohumu', 'Dereotu Tohumu', 'Roka Tohumu', 'Tere Tohumu']
CICEK = ['Mevsimlik Çiçek Tohumu', 'Çok Yıllık Çiçek Tohumu', 'Sarmaşık Çiçek Tohumu']
SEBZE = sirala([a for a in VAR if a not in AROMA + CICEK])
AROMA, CICEK = [a for a in AROMA if a in VAR], [a for a in CICEK if a in VAR]
kisa = lambda a: a.replace(' Tohumları', '').replace(' Tohumu', '')

def grup(k, baslik, altlar):
    return (f'<li><a class="m3b" href="{K(k)}">{baslik}</a>' + (('<ul class="m3">' + ''.join(
        f'<li><a href="{K(k, a)}">{kisa(a)}</a></li>' for a in altlar) + '</ul>') if altlar else '') + '</li>')

tek = lambda k, b: f'<li><a class="m3b" href="{K(k)}">{b}</a></li>'
YENI = ('<!--MEGAT--><div class="m3g mtg"><ul class="mts">' + grup('sebze', 'Sebze Tohumları', SEBZE) + '</ul><ul>'
        + grup('aroma', 'Aromatik ve Yeşillik', AROMA) + grup('cicek', 'Çiçek Tohumları', CICEK) + '</ul><ul>'
        + tek('ata', 'Ata Tohumları') + tek('cim', 'Çim ve Yonca') + tek('meyve', 'Meyve Tohumu') + tek('set', 'Aylık Tohum Setleri')
        + '</ul></div><!--/MEGAT-->')
TOHUM_UL = re.compile(r'(<div class="mh"><b>Tohumlar</b><a href="[^"]*">Tümünü gör ›</a></div>)(?:<ul>.*?</ul>|<!--MEGAT-->.*?<!--/MEGAT-->)', re.S)
CSS = ('  /* MEGAT */ .ust-nav .ms .mtg { grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr) minmax(0, 1fr); }'
       ' .ust-nav .ms .mtg ul.mts ul.m3 { columns: 2; column-gap: 24px; } .ust-nav .ms .mtg ul.m3 li { break-inside: avoid; }'
       ' .ust-nav .ms .mtg > ul > li + li { margin-top: 14px; }\n')

n = 0
for f in sorted(glob.glob(os.path.join(R, 'taslak', '*.html'))):
    s = open(f, encoding='utf-8').read()
    eski = s
    if not TOHUM_UL.search(s):
        continue
    s = re.sub(r'  /\* MEGAT \*/[^\n]*\n', '', s)
    s = TOHUM_UL.sub(lambda m: m.group(1) + YENI, s, count=1)
    if '/* MEGA3 */' in s:
        s = re.sub(r'(\n  /\* MEGA3 \*/[^\n]*\n)', lambda m: m.group(1) + CSS, s, count=1)
    else:
        s = s.replace('</style>', '\n' + CSS + '</style>', 1)
    if s != eski:
        open(f, 'w', encoding='utf-8').write(s); n += 1
print('mega menü tohum alt kategorileri:', n, 'sayfa;', len(SEBZE), 'sebze,', len(AROMA), 'aroma,', len(CICEK), 'çiçek')
