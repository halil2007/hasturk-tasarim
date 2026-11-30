# Panel › Ürün düzenleyici tam sayfa (URUNGENIS_PANEL, kullanıcı isteği 30 Kasım 2026): yarım sayfa çekmece yerine
# sol menü açık kalacak şekilde içerik alanının tamamında açılır (siparişler gibi); alanlar ortalanmış geniş sütunda, kartlar beyaz.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'URUNGENIS_PANEL' in s:
    print('zaten'); raise SystemExit
a = "@media(max-width:700px){#ue .iki,#ue .uc{grid-template-columns:1fr}}`;"
assert s.count(a) == 1
s = s.replace(a, "@media(max-width:700px){#ue .iki,#ue .uc{grid-template-columns:1fr}}\n/* URUNGENIS_PANEL */#ue{background:var(--bg,#f4f6f3);justify-content:stretch;z-index:60}#ue .k{width:100%;max-width:none;background:var(--bg,#f4f6f3);box-shadow:none}#ue .ust{background:#fff;padding:14px max(20px,calc((100% - 1120px)/2))}#ue .ust h3{font-size:20px}#ue .ic{padding:20px max(20px,calc((100% - 1120px)/2)) 28px;align-content:start}#ue fieldset{background:#fff;padding:16px 18px}#ue .alt{padding:12px max(20px,calc((100% - 1120px)/2));background:#fff}#ue textarea#ueAck{min-height:320px}`;", 1)
a = "w.className = 'on'; w.innerHTML = '<div class=\"k\"><div class=\"ust\"><h3>Yükleniyor…</h3></div></div>';"
assert s.count(a) == 2
s = s.replace(a, "{ const yer = () => { const sd = document.querySelector('.side'), r = sd && sd.getBoundingClientRect(), sabit = sd && getComputedStyle(sd).position === 'fixed'; w.style.left = r && r.width && !sabit && innerWidth > 900 ? Math.round(r.right) + 'px' : '0'; }; yer(); if (!w.dataset.yer) { w.dataset.yer = 1; addEventListener('resize', yer); } } /* URUNGENIS_PANEL: tam sayfa */ " + a)
open(P, 'w', encoding='utf-8').write(s); print('urungenis ok')
