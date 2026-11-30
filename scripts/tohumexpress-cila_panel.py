# Panel görsel cilası (CILA_PANEL, Impeccable taraması 30 Kasım 2026; masaüstü 1440 / tablet 834 / telefon 390):
#  • Kart başlığı + açıklama: dar ekranda açıklama başlığın altına iner (başlık 3 satıra kırılmaz)
#  • Başlıktaki "?" yardım düğmesi başlığın hemen yanında, diğer simgelerle aynı ölçüde
#  • Yorumlar sayaçları kart görünümünde; Ürün katalogları satırları telefonda alt alta; uzun adres/kod satırları kırılır
#  • Stok tahmini tablosunda ürün sütunu daha geniş; "← Tüm ayarlar" ve küçük onay kutuları dokunmaya uygun
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'CILA_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = '''<style>/* CILA_PANEL */
.card h3{flex-wrap:wrap;align-items:baseline;row-gap:2px}.card h3 small{flex:1 1 240px;font-size:12.5px;line-height:1.45;font-weight:400}
.card code,.card .kN,.card small{overflow-wrap:anywhere}
.hbar #pTitle:has(+ #pYrd){margin-right:0}.hbar #pYrd{margin-right:auto}
.yrd{width:26px!important;height:26px!important;font-size:13px!important;transition:background .15s,color .15s,border-color .15s}.yrd:hover{background:var(--g-s,#eef3ff);color:var(--p,#2563eb);border-color:currentColor}
#yK{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-bottom:14px}#yK .seg{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px;display:grid;gap:4px}#yK .seg small{color:var(--muted);font-size:12.5px}#yK .seg b{font-size:22px;font-variant-numeric:tabular-nums;line-height:1.2}
#stL td:first-child,#stL th:first-child{min-width:220px}#stL td{vertical-align:middle}
.ayGeri{padding:10px 0!important;margin:-6px 0 4px!important;min-height:40px}
table.t td,table.t th{font-variant-numeric:tabular-nums}
body{overflow-x:clip}.app,main{min-width:0;max-width:100%}.kSec4+div,.kSec4+label,.kSec4+.f,.kSec4+[id]{margin-top:14px}.kSec4{margin-bottom:4px}
.nav a .bd.o{background:#b45309!important}.months span.t{background:#3f7d1f!important}:root{--muted:#56627a}
label.f[hidden],.f[hidden],section [hidden]:not(.modal){display:none!important}#onGw span input{min-width:0;width:auto!important;flex:1 1 0}
@media(max-width:860px){.k2Ust .sg{justify-content:flex-end}.k2Ust .sg .btn{flex:0 0 auto;min-width:96px;justify-content:center}}
@media(max-width:700px){#yK{grid-template-columns:1fr 1fr}#kaL .sw{flex-direction:column;align-items:stretch!important;gap:10px}#kaL .sw>span:last-child{justify-content:flex-start}
 .card .hd{flex-wrap:wrap}}
</style>'''
s = s.replace('</head>', CSS + '</head>', 1)
open(P, 'w', encoding='utf-8').write(s); print('cila ok')
