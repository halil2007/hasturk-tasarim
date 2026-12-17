#!/usr/bin/env python3
# Üst menü: "Saksılar ve Bahçe Yatakları" açılır menüsü HasTürk'teki gibi 3 sütun (yataklar | saksılar | fide ve aksesuar),
# menü yazı tipi Poppins, "Çok satanlar" kutusu içerik boyunda ve sıkı (ad en çok 2 satır). Saksı menüsünde çok satanlar
# saksılardan seçilir. Bağlantılar eski menüyle aynıdır. Her çalıştırmada yeniden yazılır (MEGASK işareti).
#   python3 scripts/tohumexpress-mega-saksi.py
import glob, os, re
from urllib.parse import quote

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = lambda k, alt=None: 'tohumexpress-kategori.html?k=' + k + ('&alt=' + quote(alt) if alt else '')
YATAK = ['Klasik Sebze Yatakları', 'Dikey Tarım Kuleleri', 'Çiçeklik Serisi Yataklar', 'Şekilli Sebze Yatakları',
         'Balkon ve Teras Sebze Yatakları', 'Bitki Destek Üniteleri', 'Uzun Sebze Yatakları']
ORTA = ['İç Mekân Saksıları', 'Bahçe ve Dış Mekân Saksıları', 'Balkon Saksıları', 'Askılı ve Duvar Saksıları', 'Dekoratif Saksılar', 'Vazolar']
SAG = ['Viyoller', 'Fide Yetiştirme Setleri', 'Saksı Aksesuarları']
b = lambda href, ad: f'<li><a class="m3b" href="{href}">{ad}</a></li>'
YENI = ('<!--MEGASK--><div class="m3g"><ul><li><a class="m3b" href="' + K('yatak') + '">Bahçe Yatakları ve Kuleleri</a><ul class="m3">'
        + ''.join(f'<li><a href="{K("yatak", a)}">{a}</a></li>' for a in YATAK) + '</ul></li></ul><ul>'
        + ''.join(b(K('saksi', a), a) for a in ORTA) + '</ul><ul>' + ''.join(b(K('saksi', a), a) for a in SAG) + '</ul></div><!--/MEGASK-->')
COK = [('serinova-lale-bahce-saksisi', 'Serinova Lale Bahçe Saksısı'), ('serinova-klasik-saksi', 'Serinova Klasik Saksı'),
       ('45-goz-yuvarlak-fide-viyolu', '45 Göz Yuvarlak Fide Viyolü'), ('moduler-yukseltilmis-bahce-yatagi-108-litre', 'Modüler Yükseltilmiş Bahçe Sebze Yatağı No:1 (60x60)')]
MCS = ('<div class="mcs"><span class="mt">Çok satanlar</span>' + ''.join(
    f'<a class="mc" href="tohumexpress-urun.html?u={s}"><img data-u="{s}" alt="" loading="lazy"><span><i class="mn">{a}</i><b data-f="{s}"></b></span></a>' for s, a in COK)
    + '<a class="mtum" href="' + K('saksi') + '">Tüm saksılar ›</a></div>')
SAKSI = re.compile(r'(<div class="mh"><b>Saksılar ve Bahçe Yatakları</b><a href="[^"]*">Tümünü gör ›</a></div>)(?:<ul>.*?</ul>|<!--MEGASK-->.*?<!--/MEGASK-->)(</div>)<div class="mcs">.*?</div>(</div></div></li>)', re.S)
# Diğer menülerin çok satan adları da iki satırla sınırlansın: ad <i class="mn"> içine alınır (fiyat ayrı satırda kalır)
MC_AD = re.compile(r'(<a class="mc" href="[^"]*"><img [^>]*><span>)(?!<i class="mn">)([^<]+)(<b data-f=)')
CSS = ('\n  /* MEGASK */ .ust-nav .mega, .ust-nav .mega a, .ust-nav .mega b, .ust-nav .mega span { font-family: Poppins, Inter, system-ui, sans-serif; }'
       ' .ust-nav .mega .mg { grid-template-columns: minmax(0, 1fr) 290px; gap: 36px; padding: 24px 24px 26px; }'
       ' .ust-nav .mega .mh b { font-family: Poppins, Inter, sans-serif; font-size: 19px; font-weight: 700; letter-spacing: -.01em; }'
       ' .ust-nav .mega .ms .m3g a.m3b { font-weight: 600; font-size: 14.5px; padding: 0 0 12px; }'
       ' .ust-nav .mega .ms .m3g ul.m3 li a { padding: 4px 0 4px 12px; font-size: 13.5px; }'
       ' .ust-nav .mega .mcs { align-self: start; padding: 14px; gap: 8px; border-radius: 14px; }'
       ' .ust-nav .mega .mc { grid-template-columns: 48px minmax(0, 1fr); gap: 10px; font-size: 13px; font-weight: 500; line-height: 1.35; }'
       ' .ust-nav .mega .mc img { width: 48px; height: 48px; border-radius: 10px; }'
       ' .ust-nav .mega .mc span { display: block; min-width: 0; }'
       ' .ust-nav .mega .mc .mn { font-style: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }'
       ' .ust-nav .mega .mc b { font-weight: 700; font-size: 13px; margin-top: 1px; }'
       ' .ust-nav .mega .mtum { min-height: 40px; font-size: 13.5px; font-weight: 600; }\n')
FONT_ESKI = 'family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap'
FONT_YENI = 'family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=Poppins:wght@400;500;600;700&display=swap'
n = 0
for f in sorted(glob.glob(os.path.join(R, 'taslak', '*.html'))):
    s = open(f, encoding='utf-8').read()
    if 'class="mega"' not in s: continue
    o = s
    s = SAKSI.sub(lambda m: m.group(1) + YENI + m.group(2) + MCS + m.group(3), s)
    s = MC_AD.sub(r'\1<i class="mn">\2</i>\3', s)
    s = s.replace(FONT_ESKI, FONT_YENI)
    s = re.sub(r'\n  /\* MEGASK \*/[^\n]*\n', '\n', s)
    s = s.replace('  /* UST_MENU */', CSS.lstrip('\n') + '  /* UST_MENU */', 1) if '  /* UST_MENU */' in s else s.replace('</style>', CSS + '</style>', 1)
    if s != o:
        open(f, 'w', encoding='utf-8').write(s); n += 1
    print(os.path.basename(f), 'saksı:', s.count('<!--MEGASK-->'), 'poppins:', 'Poppins:wght' in s)
print('güncellenen dosya', n)
