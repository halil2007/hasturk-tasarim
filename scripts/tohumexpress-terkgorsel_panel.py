# Terk edilen sepet detayı (TERKGORSEL_PANEL): ürün görseli kayıttaki görselden (yoksa katalogdan); görsel yoksa boş kutu (kırık resim yok)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TERKGORSEL_PANEL' in s:
    print('zaten'); raise SystemExit
a = """<div class="u"><img src="${u ? IMG(u[5]) : ''}" alt="" loading="lazy">"""
assert s.count(a) == 1
s = s.replace(a, """<div class="u">${(x.gorsel || u) ? `<img src="${esc(x.gorsel || IMG(u[5]))}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'tgYok'}))">` : '<span class="tgYok"></span>'}""")
s = s.replace('</head>', '<style>/* TERKGORSEL_PANEL */.tgYok{display:inline-block;width:44px;height:44px;border-radius:8px;background:#f1f5f9;border:1px solid var(--line);flex:none}</style></head>', 1)
open(P, 'w', encoding='utf-8').write(s); print('terkgorsel ok')
