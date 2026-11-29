# 404 sayfası: sitenin üst menüsü ve alt bilgisiyle "Sayfa bulunamadı" (tohumexpress-bulunamadi.html)
import re
T = '/home/user/hasturk-tasarim/taslak/'
ana = open(T + 'tohumexpress-ana-sayfa.html').read()
a, b = ana.index('<main>'), ana.index('</main>') + 7
ids = sorted(set(re.findall(r"(?:getElementById|sira)\('([\w-]+)'", ana)) - set(re.findall(r'id="([\w-]+)"', ana[:a] + ana[b:])) - {'yokRail'})
GIZLI = '<div hidden>' + ''.join(f'<div id="{i}"></div>' for i in ids) + '</div>'
KAT = [('sebze', 'Sebze Tohumları'), ('fide', 'Fideler'), ('ata', 'Ata Tohumları'), ('cicek', 'Çiçek Tohumları'), ('aroma', 'Aromatik & Yeşillik'), ('cim', 'Çim Tohumları'), ('toprak', 'Toprak & Gübre'), ('yatak', 'Bahçe Yatakları ve Kuleleri'), ('saksi', 'Saksılar')]
govde = f"""<main class="wrap yok404">
<style>
.yok404 {{ padding: 46px 0 70px; }} .yok404 .ust {{ text-align: center; max-width: 640px; margin: 0 auto 34px; }}
.yok404 .kod {{ display: inline-block; font-weight: 800; color: var(--g); background: var(--g-s); border-radius: 999px; padding: 6px 14px; font-size: 14px; letter-spacing: .04em; }}
.yok404 h1 {{ font-size: clamp(30px, 5vw, 46px); color: var(--g-dd); margin: 14px 0 10px; line-height: 1.12; }}
.yok404 .ust p {{ color: var(--muted); font-size: 17px; margin: 0 0 22px; }}
.yok404 .dg {{ display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }}
.yok404 .dg a {{ display: inline-flex; align-items: center; min-height: 46px; padding: 0 22px; border-radius: 999px; font-weight: 700; border: 1.5px solid var(--g); color: var(--g); }}
.yok404 .dg a.ana {{ background: var(--g); color: #fff; }}
.yok404 .kats {{ display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; margin: 0 auto 40px; max-width: 900px; }}
.yok404 .kats a {{ display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border: 1.5px solid var(--line); border-radius: 999px; background: #fff; color: var(--ink); font-weight: 600; font-size: 14.5px; }}
#yokRail {{ display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }} @media (max-width: 960px) {{ #yokRail {{ grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }} }}
.yok404 .kats a:hover {{ border-color: var(--g); }} .yok404 h2 {{ font-size: 26px; color: var(--g-dd); margin: 0 0 14px; }}
</style>
<div class="ust"><span class="kod">404</span><h1 class="serif">Aradığınız sayfa bulunamadı</h1>
<p>Bu adres taşınmış ya da kaldırılmış olabilir. Aşağıdaki kategorilerden ya da üstteki arama kutusundan devam edebilirsiniz.</p>
<div class="dg"><a class="ana" href="tohumexpress-ana-sayfa.html">Ana sayfaya dön</a><a href="/blog">Ekim rehberi</a></div></div>
<div class="kats">{''.join(f'<a href="tohumexpress-kategori.html?k={k}">{ad}</a>' for k, ad in KAT)}</div>
<h2 class="serif">Çok tercih edilenler</h2><div class="yokg" id="yokRail"></div>
{GIZLI}</main>"""
s = ana[:a] + govde + ana[b:]
s = re.sub(r'<title>.*?</title>', '<title>Sayfa bulunamadı | Tohum Express</title>', s, count=1, flags=re.S)
s = s.replace('<head>', '<head>\n<base href="/"><meta name="robots" content="noindex">', 1)
s = s.replace('</body>', "<script>addEventListener('DOMContentLoaded', () => sira('yokRail', ['altinvadi-koy-tipi-domates-tohumu-5-gr', 'arzuman-yaglik-kapya-biber-tohumu-10-gr-salcalik', 'hg-premium-fide-topragi', 'arzuman-nane-tohumu', 'arzuman-lavanta-tohumu-100-adet', 'altinvadi-cherry-domates-tohumu-5-gr', 'hasturk-sivi-solucan-gubresi', 'altinvadi-salatalik-tohumu-sirik-f1-5-gr'], 8));</script>\n</body>", 1)
open(T + 'tohumexpress-bulunamadi.html', 'w').write(s)
print('404 hazır')
