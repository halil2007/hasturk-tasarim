# Tohum Express blog: /blog (liste) ve /blog/<slug> (yazı) sayfaları; veri: veri/tohumexpress/blog/yazilar.json
import json, re, os, html as H
T = '/home/user/hasturk-tasarim/taslak/'
V = '/home/user/hasturk-tasarim/veri/tohumexpress/blog/yazilar.json'
if not os.path.exists(V): print('yazı yok'); raise SystemExit
Y = json.load(open(V))
ana = open(T + 'tohumexpress-ana-sayfa.html').read()
ana = re.sub(r'<div id="tslk".*?</div>(?=\s*</body>)', '', ana, flags=re.S)
a, b = ana.index('<main>'), ana.index('</main>') + 7
ids = sorted(set(re.findall(r"(?:getElementById|sira)\('([\w-]+)'", ana)) - set(re.findall(r'id="([\w-]+)"', ana[:a] + ana[b:])))
GIZLI = '<div hidden>' + ''.join(f'<div id="{i}"></div>' for i in ids) + '</div>'
CSS = """<style>
.blog { padding-top: 26px; padding-bottom: 70px; } .blog .crumb3 { font-size: 13.5px; color: var(--muted); margin-bottom: 14px; } .blog .crumb3 a { color: var(--muted); }
.blog h1 { font-size: clamp(28px, 4.2vw, 42px); line-height: 1.15; margin: 0 0 12px; color: var(--g-dd); }
.blog .ust { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; color: var(--muted); font-size: 14px; margin-bottom: 18px; }
.blog .etk { background: var(--g-s); color: var(--g); font-weight: 700; font-size: 12.5px; border-radius: 999px; padding: 4px 10px; }
.yazi-g { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 48px; align-items: start; }
.icerik { font-size: 17px; line-height: 1.75; color: #1d2a20; max-width: 740px; }
.icerik > p:first-child { font-size: 18.5px; color: var(--ink); }
.icerik h2 { font-size: 26px; margin: 34px 0 10px; color: var(--g-dd); scroll-margin-top: 140px; } .icerik h3 { font-size: 19px; margin: 22px 0 6px; }
.icerik a { color: var(--g); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
.icerik ul, .icerik ol { padding-left: 22px; } .icerik li { margin: 6px 0; }
.icerik table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 15px; display: block; overflow-x: auto; }
.icerik th, .icerik td { border: 1px solid var(--line); padding: 9px 12px; text-align: left; vertical-align: top; } .icerik th { background: #f5f7f4; }
.yan { position: sticky; top: 120px; display: grid; gap: 14px; }
.kutu { border: 1px solid var(--line); border-radius: 16px; padding: 16px; background: #fff; } .kutu b { display: block; margin-bottom: 8px; }
.kutu ol { margin: 0; padding-left: 18px; font-size: 14px; } .kutu ol a { color: var(--ink); } .kutu li { margin: 5px 0; }
.urunler2 { display: grid; gap: 10px; } .urunler2 a { display: grid; grid-template-columns: 52px minmax(0,1fr); gap: 10px; align-items: center; color: var(--ink); font-size: 14px; font-weight: 600; }
.urunler2 img { width: 52px; height: 52px; object-fit: contain; border: 1px solid var(--line); border-radius: 10px; background: #fff; } .urunler2 small { display: block; color: var(--g); font-weight: 700; }
.kapak { margin: 0 0 26px; } .kapak img { width: 100%; max-height: 440px; aspect-ratio: 3 / 2; object-fit: cover; border-radius: 18px; display: block; background: #eef2ec; }
.kapak figcaption { font-size: 12.5px; color: var(--muted); margin-top: 6px; } .kapak figcaption a { color: var(--muted); }
.liste a.y .kg { aspect-ratio: 3 / 2; width: calc(100% + 40px); max-width: none; height: auto; margin: -20px -20px 4px; object-fit: cover; border-radius: 18px 18px 0 0; display: block; background: #eef2ec; }
.kaynak { font-size: 14px; color: var(--muted); } .kaynak a { color: var(--muted); word-break: break-word; }
.liste { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 18px; margin-top: 10px; }
.liste a.y { display: grid; gap: 8px; border: 1px solid var(--line); border-radius: 18px; padding: 20px; background: #fff; color: var(--ink); transition: border-color .15s, transform .15s; }
.liste a.y:hover { border-color: var(--g); transform: translateY(-2px); } .liste a.y h2 { font-size: 21px; margin: 0; line-height: 1.25; color: var(--g-dd); } .liste a.y p { margin: 0; color: var(--muted); font-size: 15px; line-height: 1.55; }
@media (max-width: 960px) { .yazi-g { grid-template-columns: minmax(0, 1fr); gap: 20px; } .yan { position: static; } .icerik { font-size: 16.5px; } }
</style>"""
def sayfa(baslik, aciklama, govde, kanonik, ld):
    s = ana[:a] + '<main class="wrap blog">' + govde + GIZLI + '</main>' + ana[b:]
    s = re.sub(r'<title>.*?</title>', '<title>' + H.escape(baslik) + ' | Tohum Express</title>', s, count=1, flags=re.S)
    s = re.sub(r'<meta name="description" content="[^"]*">', '<meta name="description" content="' + H.escape(aciklama) + '">', s, count=1)
    s = s.replace('<head>', '<head>\n<base href="/">', 1)
    s = s.replace('</head>', CSS + '<link rel="canonical" href="' + kanonik + '">' + ''.join('<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False).replace('</', '<\\/') + '</script>' for x in ld) + '</head>', 1)
    s = s.replace('href="#planla"', 'href="tohumexpress-ana-sayfa.html#planla"')
    return s
import shutil
FOTO = {'aralik-ayinda-ne-ekilir': 'p1-balkon-kis', 'balkonda-yukseltilmis-sebze-yatagi-kurulumu': 'domates-balkon', 'cim-ekimi-nasil-yapilir': 'p1-cim-tohum',
        'solucan-gubresi-nasil-kullanilir': 'p13-solucan-saklama', 'viyolde-fide-yetistirme': 'p13-marul-fide'}
FK = json.load(open('/home/user/hasturk-tasarim/public/blog-statik/foto/KAYNAK.json'))
def kapak(slug):
    f = FOTO.get(slug)
    if not f: return None
    hedef = T + 'tohumexpress-foto/blog-' + slug + '.webp'
    shutil.copy('/home/user/hasturk-tasarim/public/blog-statik/foto/' + f + '.webp', hedef)
    return '/tohumexpress-foto/blog-' + slug + '.webp', FK.get(f, {})
URUN = json.load(open('/tmp/claude-0/-home-user-hasturk-tasarim/9bcdfcf6-a401-5bad-947a-f41bd64ca3e4/scratchpad/urun-adlari.json'))
for f in os.listdir(T):
    if f.startswith('tohumexpress-blog'): os.remove(T + f)
for y in Y:
    ic = y['icerik']; bas = []
    def h2id(m):
        t = re.sub('<[^>]+>', '', m.group(1)); i = re.sub(r'[^a-z0-9]+', '-', t.lower().translate(str.maketrans('çğıöşü', 'cgiosu'))).strip('-')[:50]
        bas.append((i, t)); return f'<h2 id="{i}">{m.group(1)}</h2>'
    ic = re.sub(r'<h2>(.*?)</h2>', h2id, ic)
    urun = ''.join(f'<a href="/{s}"><img data-u="{s}" alt=""><span>{H.escape(URUN[s])}<small>Ürüne git →</small></span></a>' for s in y.get('urunler', []) if s in URUN)
    sss = ''
    if y.get('sss') and 'Sık sorulanlar' not in ic:
        sss = '<h2 id="sss">Sık sorulanlar</h2>' + ''.join(f'<h3>{H.escape(q["soru"])}</h3><p>{H.escape(q["cevap"])}</p>' for q in y['sss'])
    kay = ''
    if y.get('kaynaklar') and 'Kaynaklar' not in ic:
        kay = '<h2 id="kaynaklar">Kaynaklar</h2><ul class="kaynak">' + ''.join(f'<li><a href="{H.escape(k["url"])}" rel="nofollow noopener" target="_blank">{H.escape(k["ad"])}</a></li>' for k in y['kaynaklar']) + '</ul>'
    url = 'https://tohumexpress.com/blog/' + y['slug']
    kp = kapak(y['slug'])
    kapak_html = (f'<figure class="kapak"><img src="{kp[0]}" alt="{H.escape(y["baslik"])}" width="960" height="640" fetchpriority="high"><figcaption>Fotoğraf: <a href="{H.escape(kp[1].get("kaynak", ""))}" rel="nofollow noopener" target="_blank">{H.escape(kp[1].get("yazar", "Wikimedia Commons"))}</a>, {H.escape(kp[1].get("lisans", ""))}</figcaption></figure>') if kp else ''
    govde = f"""<div class="crumb3"><a href="tohumexpress-ana-sayfa.html">Ana sayfa</a> / <a href="/blog">Blog</a> / {H.escape(y['kategori'])}</div>
<h1 class="serif">{H.escape(y['baslik'])}</h1><div class="ust"><span class="etk">{H.escape(y['kategori'])}</span><span>{y.get('okuma_dk', 6)} dk okuma</span><span>Güncelleme: 29 Kasım 2026</span></div>
{kapak_html}<div class="yazi-g"><article class="icerik">{ic}{sss}{kay}</article>
<aside class="yan"><div class="kutu"><b>Bu yazıda</b><ol>{''.join(f'<li><a href="/blog/{y["slug"]}#{i}">{H.escape(t)}</a></li>' for i, t in bas)}</ol></div>
{f'<div class="kutu"><b>Yazıda geçen ürünler</b><div class="urunler2">{urun}</div></div>' if urun else ''}</aside></div>
<script>addEventListener('DOMContentLoaded', () => document.querySelectorAll('.urunler2 img[data-u]').forEach((i) => {{ const u = URUN[i.dataset.u]; if (u) i.src = IMG(u[5]); }}));</script>"""
    ld = [{'@context': 'https://schema.org', '@type': 'BlogPosting', 'headline': y['baslik'], 'description': y['meta'], 'datePublished': '2026-11-29', 'dateModified': '2026-11-29', 'inLanguage': 'tr-TR', 'mainEntityOfPage': url, **({'image': 'https://tohumexpress.com' + kp[0]} if kp else {}), 'author': {'@type': 'Organization', 'name': 'Tohum Express'}, 'publisher': {'@type': 'Organization', 'name': 'Tohum Express', 'logo': {'@type': 'ImageObject', 'url': 'https://tohumexpress.com/tohumexpress-foto/favicon-192.png'}}},
          {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'Ana sayfa', 'item': 'https://tohumexpress.com/'}, {'@type': 'ListItem', 'position': 2, 'name': 'Blog', 'item': 'https://tohumexpress.com/blog'}, {'@type': 'ListItem', 'position': 3, 'name': y['baslik'], 'item': url}]}]
    if y.get('sss'): ld.append({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q['soru'], 'acceptedAnswer': {'@type': 'Answer', 'text': q['cevap']}} for q in y['sss']]})
    sy = sayfa(y['baslik'], y['meta'], govde, url, ld)
    if kp: sy = sy.replace('</head>', f'<meta property="og:image" content="https://tohumexpress.com{kp[0]}"><meta property="og:type" content="article"><meta property="og:title" content="{H.escape(y["baslik"])}">' + '</head>', 1)
    open(T + f"tohumexpress-blog-{y['slug']}.html", 'w').write(sy)
liste = '<div class="crumb3"><a href="tohumexpress-ana-sayfa.html">Ana sayfa</a> / Blog</div><h1 class="serif">Ekim ve yetiştirme rehberi</h1><p style="color:var(--muted);max-width:720px;font-size:17px;margin:0 0 18px">Ne zaman ne ekilir, fide nasıl yetiştirilir, sebze yatağı nasıl kurulur: tohumdan hasada uygulamalı bilgiler.</p><div class="liste"><!--BLOG_EK-->' + ''.join(f'<a class="y" data-slug="{y["slug"]}" href="/blog/{y["slug"]}">' + (f'<img class="kg" src="/tohumexpress-foto/blog-{y["slug"]}.webp" alt="" loading="lazy" width="960" height="640">' if y['slug'] in FOTO else '') + f'<span class="etk" style="justify-self:start">{H.escape(y["kategori"])}</span><h2>{H.escape(y["baslik"])}</h2><p>{H.escape(y["ozet"])}</p><small style="color:var(--muted)">{y.get("okuma_dk", 6)} dk okuma</small></a>' for y in Y) + '</div>'
open(T + 'tohumexpress-blog.html', 'w').write(sayfa('Ekim ve yetiştirme rehberi (Blog)', 'Ne zaman ne ekilir, tohum nasıl çimlendirilir, sebze yatağı nasıl kurulur: Tohum Express ekim ve yetiştirme rehberi.', liste, 'https://tohumexpress.com/blog',
    [{'@context': 'https://schema.org', '@type': 'Blog', 'name': 'Tohum Express Blog', 'url': 'https://tohumexpress.com/blog', 'blogPost': [{'@type': 'BlogPosting', 'headline': y['baslik'], 'url': 'https://tohumexpress.com/blog/' + y['slug']} for y in Y]}]))
# Panelden yazılan yazılar için şablon (Worker doldurur): /blog/<slug>
open(T + 'tohumexpress-blog-sablon.html', 'w').write(sayfa('__BASLIK__', '__META__', '<!--BLOG_GOVDE-->', '__KANONIK__', []).replace('</head>', '<!--BLOG_HEAD--></head>', 1))
print(len(Y), 'yazı')
