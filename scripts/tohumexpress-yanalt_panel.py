# Sol menü (YANALT_PANEL): "Mağaza açık" kutusu menünün en altına sabit; menü uzunsa yalnız bağlantılar kayar
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'YANALT_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = """<style>/* YANALT_PANEL */
.side{display:flex;flex-direction:column;overflow:hidden!important}
.side>nav{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
.side>.foot{margin-top:auto!important;flex:none}
</style></head>"""
s = s.replace('</head>', CSS, 1)
open(P, 'w', encoding='utf-8').write(s); print('yanalt ok')
