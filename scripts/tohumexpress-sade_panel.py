# Panel sadeleştirme (SADE_PANEL, kullanıcı isteği 30 Kasım 2026):
#  • Üst çubuktaki genel arama kutusu kaldırıldı (sayfaların kendi arama kutuları yeterli)
#  • Ürünler: Tümü / Yayında / Gizli / Tükenen düğmeleri kaldırıldı (Filtre menüsünde Satış durumu ve Stok durumu var)
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'SADE_PANEL' in s:
    print('zaten'); raise SystemExit
n0 = len(s)
s = re.sub(r'\n  <label class="sr"><svg[^>]*>.*?</svg><input placeholder="Sipariş, ürün, müşteri veya SKU ara"></label>', '', s, count=1, flags=re.S)
assert len(s) < n0
a = '<div class="pfSeg" id="pfSeg"><button class="chip on" data-f="">Tümü</button><button class="chip" data-f="aktif">Yayında</button><button class="chip" data-f="taslak">Gizli</button><button class="chip" data-f="az">Tükenen</button></div>'
assert s.count(a) == 1
s = s.replace(a, '', 1)
s = s.replace('</head>', '<style>/* SADE_PANEL */.hbar #pTitle{margin-right:auto}.pfM[hidden],.pfE[hidden]{display:none!important}</style></head>', 1)
s = s.replace('<a class="btn" href="#urun-excel">Excel ile aktar</a><a class="btn pri" href="#urun-ekle">+ Ürün ekle</a>', '<a class="btn" href="#urun-excel">Excel ile aktar</a>', 1)
open(P, 'w', encoding='utf-8').write(s); print('sade ok')
