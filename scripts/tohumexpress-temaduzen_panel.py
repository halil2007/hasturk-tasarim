# Tema editörü tam ekran düzeni (TEMADUZEN_PANEL): sol panel dar, editör ekranın tamamını doldurur (altta boşluk yok). İdempotent.
import sys
P = sys.argv[1] if len(sys.argv) > 1 else 'taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TEMADUZEN_PANEL' in s:
    print('temaduzen zaten'); raise SystemExit
CSS = """<style>/* TEMADUZEN_PANEL */
body.tmTam #v-tema{display:flex;flex-direction:column;padding:10px 12px;overflow:hidden}
body.tmTam #v-tema .tmE{flex:1 1 auto;min-height:0;height:100%;gap:10px}
body.tmTam #v-tema .tmGv{grid-template-columns:292px minmax(0,1fr);grid-template-rows:minmax(0,1fr);flex:1 1 auto;min-height:0;height:100%}
body.tmTam #v-tema .tmSol{position:static;max-height:none;height:100%;min-height:0}
body.tmTam #v-tema .tmCer{position:static;height:100%;min-height:0}
@media(max-width:1280px){body.tmTam #v-tema .tmGv{grid-template-columns:268px minmax(0,1fr)}}
@media(max-width:900px){body.tmTam #v-tema{overflow:auto}body.tmTam #v-tema .tmGv{grid-template-columns:minmax(0,1fr);height:auto}body.tmTam #v-tema .tmSol{height:auto;max-height:none}body.tmTam #v-tema .tmCer{height:72vh}}
</style></head>"""
s = s.replace('</head>', CSS, 1)
open(P, 'w', encoding='utf-8').write(s); print('temaduzen ok')
