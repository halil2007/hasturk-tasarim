# Panel telefonda (2): tablolar kart görünümü (ürünler, siparişler, genel bakış), düğme satırları ve formlar sığar (MOBIL2_PANEL)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'MOBIL2_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = """<style>/* MOBIL2_PANEL */
.drawer:not(.on){box-shadow:none}
@media (max-width:860px){
 main .top{flex-wrap:wrap;gap:10px}
 main .top .r,main .r,main .acts,main .tb{flex-wrap:wrap!important;gap:8px}
 main .top .r .btn,main .r .btn{height:40px}
 main .two,main .uc,main .three,main .iki,main .form,main .g2,main .g3,main .g22,main .grid2{grid-template-columns:minmax(0,1fr)!important}
 main .f,main label{min-width:0}
 main input,main select,main textarea{max-width:100%;min-width:0;box-sizing:border-box}
 main .card{max-width:100%;min-width:0}
 /* genel: kutuya sığmayan tablo kutunun içinde yana kayar, sayfa taşmaz */
 main table.t{display:block;overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}
 main table.t tbody{display:table;width:100%}
 /* Ürünler: kart satırı */
 #pList{overflow:visible}#pList tbody{display:block}
 #pList tr:first-child{display:none}
 #pList tr{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px 12px;align-items:center;padding:12px 14px;border-bottom:1px solid var(--line)}
 #pList td{display:block;padding:0!important;border:0!important;min-width:0}
 #pList td:nth-child(1){grid-column:1/-1}
 #pList td:nth-child(4),#pList td:nth-child(5),#pList td:nth-child(6),#pList td:nth-child(8){display:none}
 #pList td:nth-child(3)::before{content:'Stok ';color:var(--muted);font-weight:400;font-size:12.5px}
 #pList td:nth-child(7){text-align:right;font-weight:700}
 #pList .pn span{white-space:normal}
 /* Siparişler: kart satırı */
 #oList{overflow:visible}#oList tbody{display:block}
 #oList tr:first-child{display:none}
 #oList tr{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"no du" "mu mu" "ur ur" "tu ak";gap:8px 12px;align-items:center;padding:14px;border-bottom:1px solid var(--line)}
 #oList td{display:block;padding:0!important;border:0!important;min-width:0}
 #oList td:nth-child(1),#oList td:nth-child(6){display:none}
 #oList td:nth-child(2){grid-area:no}#oList td:nth-child(3){grid-area:mu}#oList td:nth-child(4){grid-area:ur}#oList td:nth-child(5){grid-area:tu;text-align:left}#oList td:nth-child(7){grid-area:du;justify-self:end}#oList td:nth-child(8){grid-area:ak;justify-self:end}
 #oList .pn span{max-width:none!important}
 /* Genel bakış son siparişler (kısa) */
 #gOrders{overflow:visible}#gOrders tbody{display:block}
 #gOrders tr:first-child{display:none}
 #gOrders tr{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"no du" "mu tu";gap:6px 12px;align-items:center;padding:12px 14px;border-bottom:1px solid var(--line)}
 #gOrders td{display:block;padding:0!important;border:0!important;min-width:0}
 #gOrders td:nth-child(1){grid-area:no}#gOrders td:nth-child(2){grid-area:mu}#gOrders td:nth-child(3){grid-area:tu;text-align:right}#gOrders td:nth-child(4){grid-area:du;justify-self:end}
 /* sekmeler yana kayar */
 main .tabs{overflow-x:auto;flex-wrap:nowrap!important;-webkit-overflow-scrolling:touch}
 main .tabs button{white-space:nowrap;flex:none}
 .pg{flex-wrap:wrap;gap:8px}
}
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)
open(P, 'w', encoding='utf-8').write(s); print('mobil2 panel ok')
