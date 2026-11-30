# Mobil ürün düzenleyici (URUNMOBIL_PANEL): form ekrandan taşmasın (fieldset min-content genişliği), seçenek tablosu telefonda
# her seçenek için etiketli kart olarak dizilsin (Fiyat / Eski fiyat / Stok / SKU / Barkod).
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'URUNMOBIL_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = """<style>/* URUNMOBIL_PANEL */
#ue fieldset{min-width:0;max-width:100%}
#ue .ic.utG>*{min-width:0}
#ue input,#ue select,#ue textarea{max-width:100%}
@media (max-width:700px){
 #ue .ic{overflow-x:clip}
 #ue table:has(tr[data-vi]),#ue table:has(tr[data-vi]) tbody{display:block;width:100%}
 #ue table:has(tr[data-vi]) tr:not([data-vi]){display:none}
 #ue tr[data-vi]{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px 8px;border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:10px;background:#fff}
 #ue tr[data-vi]>td{display:grid;gap:4px;padding:0!important;border:0!important;min-width:0}
 #ue tr[data-vi]>td:first-child{grid-column:1/-1;display:flex!important}
 #ue tr[data-vi]>td:nth-child(2),#ue tr[data-vi]>td:nth-child(3),#ue tr[data-vi]>td:nth-child(4){grid-column:span 2}
 #ue tr[data-vi]>td:nth-child(5),#ue tr[data-vi]>td:nth-child(6){grid-column:span 3}
 #ue tr[data-vi]>td:nth-child(n+2)::before{font-size:12px;font-weight:600;color:var(--muted)}
 #ue tr[data-vi]>td:nth-child(2)::before{content:'Fiyat (TL)'}
 #ue tr[data-vi]>td:nth-child(3)::before{content:'Eski fiyat'}
 #ue tr[data-vi]>td:nth-child(4)::before{content:'Stok'}
 #ue tr[data-vi]>td:nth-child(5)::before{content:'SKU'}
 #ue tr[data-vi]>td:nth-child(6)::before{content:'Barkod'}
 #ue tr[data-vi] input{width:100%!important;height:44px;font-size:16px;padding:0 10px}
}
</style></head>"""
s = s.replace('</head>', CSS, 1)
open(P, 'w', encoding='utf-8').write(s); print('urunmobil ok')
