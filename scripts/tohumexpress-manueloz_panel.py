# Manuel sipariş özet kutusu (MANUELOZ_PANEL): etiketler ve değerler aynı hizada, giriş kutuları eşit genişlikte, Toplam ayrı çizgiyle; düğmeler tam genişlik
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'MANUELOZ_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = """<style>/* MANUELOZ_PANEL */
.kv:has(#mnAra){grid-template-columns:minmax(0,1fr) 140px!important;align-items:center;gap:10px 0;margin-top:4px}
.kv:has(#mnAra) dt{margin:0;color:#475569;font-size:14px}
.kv:has(#mnAra) dd{margin:0;padding-left:12px;text-align:right;font-size:14px;font-variant-numeric:tabular-nums}
#mnInd,#mnKar{width:100%!important;height:38px!important;box-sizing:border-box;font:inherit;font-size:14px;padding:0 10px!important;background:#fff}
#mnKar{text-align:left}
.kv:has(#mnAra) dt:last-of-type,.kv:has(#mnAra) dd:last-of-type{border-top:1px solid var(--line);padding-top:12px;margin-top:4px;color:#0f172a;font-size:15.5px}
#mnTaslak{width:100%;justify-content:center;margin:10px 0 0!important;height:42px}
</style></head>"""
s = s.replace('</head>', CSS, 1)
open(P, 'w', encoding='utf-8').write(s); print('manueloz ok')
