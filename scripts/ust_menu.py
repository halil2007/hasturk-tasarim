# Üst menü: tek satır (logo · açılır kategori menüleri · arama/hesap/sepet simgeleri). Arama simgesi Ürün Bul'u açar. (UST_MENU)
import json, re
from urllib.parse import quote
R = '/home/user/hasturk-tasarim/'
A = R + 'taslak/tohumexpress-ana-sayfa.html'
s = open(A).read()
# önceki sürümü sil (her çalıştırmada güncel menü)
s = re.sub(r'\n  /\* UST_MENU \*/.*?(?=</style>)', '\n', s, count=1, flags=re.S)
s = re.sub(r'<nav class="ust-nav".*?</nav>\n    <div class="acts"><button class="ara-ac".*?</button>', '<div class="acts">', s, count=1, flags=re.S)
s = re.sub(r'// UST_MENU_JS.*?\n(?=// Kategoriler)', '', s, count=1, flags=re.S)
TG = json.load(open(R + 'veri/tohumexpress/toprak-gubre-site.json')); FD = json.load(open(R + 'veri/tohumexpress/fide-site.json')); YS = json.load(open(R + 'veri/tohumexpress/yatak-saksi-site.json'))
YR = json.load(open(R + 'veri/tohumexpress/yorumlar-site.json'))
URUN = json.loads(re.search(r'const URUN=(\{.*?\});\n', s, re.S).group(1))
for d in (TG, FD, YS):
    for k, v in d.items(): URUN.setdefault(k, v[:6])
def cok(L, n=3): return sorted([x for x in L if x in URUN and URUN[x][4]], key=lambda x: -len(YR.get(x, [])))[:n]
def altlar(d, f=lambda v: True): return list(dict.fromkeys(v[6] for v in d.values() if f(v)))
K = lambda k, alt=None: 'tohumexpress-kategori.html?k=' + k + ('&alt=' + quote(alt) if alt else '')
tohumlar = [x for x in URUN if x not in TG and x not in FD and x not in YS]
MENU = [
 ('Tohumlar', K('sebze'), [('Sebze Tohumları', K('sebze')), ('Ata Tohumları', K('ata')), ('Aromatik ve Yeşillik', K('aroma')), ('Çiçek Tohumları', K('cicek')), ('Çim ve Yonca', K('cim')), ('Meyve Tohumu', K('meyve')), ('Aylık Tohum Setleri', K('set'))], cok(tohumlar)),
 ('Fideler', K('fide'), [(a, K('fide', a)) for a in altlar(FD)], cok(list(FD))),
 ('Topraklar', K('toprak'), [(a, K('toprak', a)) for a in altlar(TG, lambda v: v[7] == 'toprak')], cok([k for k, v in TG.items() if v[7] == 'toprak'])),
 ('Gübreler', K('gubre'), [(a, K('gubre', a)) for a in altlar(TG, lambda v: v[7] == 'gubre')], cok([k for k, v in TG.items() if v[7] == 'gubre'])),
 ('Saksı & Bahçe Yatağı', K('yatak'), [('#Bahçe Yatakları ve Kuleleri', K('yatak'))] + [(a, K('yatak', a)) for a in altlar(YS, lambda v: v[7] == 'yatak')] + [('#Saksılar', K('saksi'))] + [(a, K('saksi', a)) for a in altlar(YS, lambda v: v[7] == 'saksi')], cok([k for k, v in YS.items() if v[7] == 'yatak'])),
]
OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
ARA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>'
def li(ad, url, subs, cs):
    sub = ''.join(f'<li class="gb"><a href="{u}">{a[1:]}</a></li>' if a.startswith('#') else f'<li><a href="{u}">{a}</a></li>' for a, u in subs)
    cc = ''.join(f'<a class="mc" href="/{x}"><img data-u="{x}" alt="" loading="lazy"><span>{URUN[x][0]}<b data-f="{x}"></b></span></a>' for x in cs)
    return (f'<li class="md"><a href="{url}" class="mdl">{ad}{OK}</a><div class="mega"><div class="wrap mg"><div class="ms"><div class="mh"><b>{ad.replace('Saksı & Bahçe Yatağı', 'Saksılar ve Bahçe Yatakları')}</b><a href="{url}">Tümünü gör ›</a></div><ul>{sub}</ul></div>'
            + (f'<div class="mcs"><span class="mt">Çok satanlar</span>{cc}<a class="mtum" href="{url}">Tüm {ad.lower().replace("saksı & bahçe yatağı", "bahçe yatakları")} ›</a></div>' if cc else '') + '</div></div></li>')
NAV = '<nav class="ust-nav" aria-label="Kategoriler"><ul>' + ''.join(li(*m) for m in MENU) + '<li class="hl"><a href="#planla" class="mdl">Bu ay ne ekilir?</a></li></ul></nav>'
CSS = """
  /* UST_MENU */
  header.top .bar { height: 76px; gap: 22px; } header.top .bar .logo { flex: none; width: 210px; height: 70px; }
  header.top .bar > form.search, header.top .msearch, header.top nav.cats { display: none !important; }
  .ust-nav { flex: 1; min-width: 0; } .ust-nav > ul { display: flex; gap: 4px; list-style: none; margin: 0; padding: 0; align-items: center; justify-content: center; }
  .ust-nav .mdl { display: inline-flex; align-items: center; gap: 3px; height: 76px; padding: 0 9px; font-weight: 700; font-size: 14.5px; color: var(--ink); white-space: nowrap; border-bottom: 2px solid transparent; }
  .ust-nav .mdl svg { width: 14px; height: 14px; color: var(--muted); transition: transform .15s; }
  .ust-nav .md:hover > .mdl, .ust-nav .md:focus-within > .mdl { color: var(--g); border-bottom-color: var(--g); } .ust-nav .md:hover > .mdl svg { transform: rotate(180deg); color: var(--g); }
  .ust-nav .hl .mdl { color: var(--o-d, #b45f00); }
  .ust-nav .mega { position: absolute; left: 0; right: 0; top: 100%; background: #fff; border-top: 1px solid var(--line); box-shadow: 0 24px 40px rgba(16, 40, 22, .12); opacity: 0; visibility: hidden; transform: translateY(6px); transition: opacity .15s, transform .15s, visibility .15s; z-index: 30; }
  .ust-nav .md:hover .mega, .ust-nav .md:focus-within .mega { opacity: 1; visibility: visible; transform: none; transition-delay: .08s; }
  .ust-nav .mg { display: grid; grid-template-columns: minmax(0, 1fr) 330px; gap: 40px; padding: 26px 24px 30px; }
  .ust-nav .mh { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid var(--line); padding-bottom: 12px; margin-bottom: 12px; } .ust-nav .mh b { font-size: 20px; color: var(--g-dd); font-family: Fraunces, Georgia, serif; } .ust-nav .mh a { color: var(--g); font-weight: 700; font-size: 14px; }
  .ust-nav .ms ul { list-style: none; margin: 0; padding: 0; columns: 2; column-gap: 30px; } .ust-nav .ms li a { display: block; padding: 7px 0 7px 12px; border-left: 2px solid var(--line); color: #3d4a41; font-size: 14.5px; } .ust-nav .ms li a:hover { color: var(--g); border-left-color: var(--g); }
  .ust-nav .ms li.gb { break-before: column; } .ust-nav .ms li.gb:first-child { break-before: auto; } .ust-nav .ms li.gb a { border-left: 0; padding: 4px 0 6px; font-weight: 800; color: var(--g-dd); font-size: 15px; }
  /* Sol alt: WhatsApp ve hemen ara */
  .hizli { position: fixed; left: 18px; bottom: 22px; z-index: 40; display: grid; gap: 10px; } .hizli a { width: 52px; height: 52px; min-height: 0; padding: 0; margin: 0; line-height: 0; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; box-shadow: 0 8px 22px rgba(0,0,0,.22); transition: transform .15s; } .hizli a:hover { transform: scale(1.07); } .hizli a.wa { background: #25d366; } .hizli a.tl { background: var(--g); } .hizli svg { width: 26px; height: 26px; display: block; margin: 0; flex: none; }
  @media (max-width: 1023px) { .hizli { left: 12px; bottom: 84px; gap: 8px; } .hizli a { width: 46px; height: 46px; } .hizli svg { width: 23px; height: 23px; } }
  .ust-nav .mcs { background: #f6f8f5; border-radius: 16px; padding: 16px; display: grid; gap: 10px; align-content: start; } .ust-nav .mt { font-size: 12px; font-weight: 800; letter-spacing: .07em; text-transform: uppercase; color: var(--muted); }
  .ust-nav .mc { display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: 12px; align-items: center; color: var(--ink); font-size: 13.5px; font-weight: 600; line-height: 1.3; } .ust-nav .mc img { width: 56px; height: 56px; object-fit: contain; background: #fff; border: 1px solid var(--line); border-radius: 12px; }
  .ust-nav .mc span { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; } .ust-nav .mc b { display: block; color: var(--g); margin-top: 2px; }
  .ust-nav .mtum { display: flex; justify-content: center; align-items: center; min-height: 44px; border-radius: 12px; background: var(--g); color: #fff; font-weight: 700; font-size: 14px; margin-top: 4px; }
  header.top .acts { gap: 6px; } header.top .acts a span { display: none; } header.top .acts a, header.top .ara-ac { width: 44px; height: 44px; display: grid; place-items: center; border-radius: 50%; position: relative; color: var(--ink); background: none; border: 0; cursor: pointer; }
  header.top .acts a:hover, header.top .ara-ac:hover { background: var(--g-s); } header.top .acts svg, header.top .ara-ac svg { width: 24px; height: 24px; } header.top .acts .cnt { position: absolute; top: 2px; right: 0; }
  @media (max-width: 1180px) { .ust-nav .mdl { padding: 0 6px; font-size: 13.5px; } header.top .bar { gap: 12px; } }
  @media (max-width: 1023px) { .ust-nav { display: none; } header.top .bar { height: 62px; } header.top .bar .logo { margin-right: auto; width: 140px; height: 48px; } }
"""
if 'UST_MENU' not in s:
    s = s.replace('</style>', CSS + '</style>', 1)
    s = s.replace('<div class="acts">', NAV + '\n    <div class="acts"><button class="ara-ac" type="button" aria-label="Ara" onclick="window.UrunArama ? UrunArama.open() : location.href=\'tohumexpress-kategori.html\'">' + ARA + '</button>', 1)
    JS = """// UST_MENU_JS: açılır menüdeki ürün görselleri ve fiyatları (sayfadaki güncel veriden)
addEventListener('DOMContentLoaded', () => { if (!document.querySelector('.hizli')) document.body.insertAdjacentHTML('beforeend', '<div class="hizli"><a class="wa" href="https://wa.me/905051182929" target="_blank" rel="noopener" aria-label="WhatsApp ile yazın"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg></a><a class="tl" href="tel:+905537272929" aria-label="Hemen arayın"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/></svg></a></div>'); document.querySelectorAll('.ust-nav img[data-u]').forEach((i) => { const u = URUN[i.dataset.u]; if (u) i.src = IMG(u[5]); }); document.querySelectorAll('.ust-nav b[data-f]').forEach((b) => { const u = URUN[b.dataset.f]; if (u) b.textContent = (VARY[b.dataset.f] ? '' : '') + Math.round(u[2]).toLocaleString('tr-TR') + ' TL' + (VARY[b.dataset.f] ? "'den" : ''); }); });
"""
    s = s.replace('// Kategoriler', JS + '// Kategoriler', 1)
open(A, 'w').write(s)
print('üst menü', s.count('UST_MENU'))
