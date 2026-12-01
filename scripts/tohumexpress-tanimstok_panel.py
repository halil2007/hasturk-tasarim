# Depolar, Transferler ve Stok sayımı Tanımlamalar içinde (TANIMSTOK_PANEL): menüden kalkar, Tanımlamalar'da kart olur;
# bu sayfalarda "← Tanımlamalar" dönüşü ve menüde Tanımlamalar seçili
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TANIMSTOK_PANEL' in s:
    print('zaten'); raise SystemExit
def r(a, b, n=1):
    global s
    assert s.count(a) == n, (a[:80], s.count(a))
    s = s.replace(a, b)
for v, ad in [('depolar', 'Depolar'), ('transferler', 'Transferler'), ('stok-sayim', 'Stok sayımı')]:
    r('<a href="#%s" data-v="%s">%s</a>' % (v, v, ad), '<a href="#%s" data-v="%s" hidden>%s</a>' % (v, v, ad))
r("'sepet-linki': L.length };", "'sepet-linki': L.length, depolar: '', transferler: '', 'stok-sayim': '' }; // TANIMSTOK_PANEL")
SV = lambda d: "SVG('%s')" % d
r("""['sepet-linki', 'Sepet linki', 'Seçtiğiniz ürünlerle dolu sepete götüren hazır bağlantı.', SVG('<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>')]]""",
  """['sepet-linki', 'Sepet linki', 'Seçtiğiniz ürünlerle dolu sepete götüren hazır bağlantı.', SVG('<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>')],
    ['depolar', 'Depolar', 'Ürünlerin tutulduğu depolar, adresleri ve depo bazında stok.', SVG('<path d="M3 21V9l9-6 9 6v12"/><path d="M9 21v-6h6v6"/>'), '#depolar'],
    ['transferler', 'Depolar arası transfer', 'Ürünleri bir depodan diğerine gönderin, teslim alın.', SVG('<path d="M4 8h13l-3-3M20 16H7l3 3"/>'), '#transferler'],
    ['stok-sayim', 'Stok sayımı', 'Raftaki adetleri sayın, sistemdeki stoğu düzeltin.', SVG('<path d="M9 5h11M9 12h11M9 19h11"/><path d="m3 5 1.5 1.5L7 4M3 12l1.5 1.5L7 11M3 19l1.5 1.5L7 18"/>'), '#stok-sayim']]""")
r("  const ALT = { kategoriler: 'Kategoriler', tedarikciler: 'Tedarikçiler', tanim: '' };", "  const ALT = { kategoriler: 'Kategoriler', tedarikciler: 'Tedarikçiler', tanim: '', depolar: '', transferler: '', 'stok-sayim': '' };")
r("  const ekle = () => ['kategoriler', 'tedarikciler'].forEach((v) =>", "  const ekle = () => ['kategoriler', 'tedarikciler', 'depolar', 'transferler', 'stok-sayim'].forEach((v) =>")
s = s.replace('</head>', '<style>/* TANIMSTOK_PANEL */.t2K .n:empty{display:none}</style></head>', 1)
open(P, 'w', encoding='utf-8').write(s); print('tanimstok ok')
