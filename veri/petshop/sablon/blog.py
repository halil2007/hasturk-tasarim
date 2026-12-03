# Pet Shop blog şablonları: liste (tohumexpress-blog.html) ve yazı (tohumexpress-blog-sablon.html).
# İçerik sunucuda doldurulur (src/tohumexpress/petshop-blog.js): liste <!--PS_BLOG_LISTE--> / <!--PS_BLOG_HEAD-->, yazı <!--BLOG_GOVDE--> / <!--BLOG_HEAD-->.
# Stil ve istemci betiği: blog.css, blog.js. Örnek yazılar (yalnız /petshop-demo): blog-demo.json.
import os, re

D = os.path.dirname(os.path.abspath(__file__))
_oku = lambda a: open(os.path.join(D, a), encoding='utf-8').read()
TUR = [('kedi', 'tur-kedi', 'Kedi'), ('kopek', 'tur-kopek', 'Köpek'), ('kus', 'tur-kus', 'Kuş'), ('akvaryum', 'tur-balik', 'Akvaryum'), ('kemirgen', 'tur-kemirgen', 'Kemirgen')]

LISTE = ('<main class="wrap psBlog">'
         '<nav class="psB-crumb" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span aria-hidden="true">›</span>Bakım rehberi</nav>'
         '<header class="psB-bas"><div><span class="psB-ust">Bakım rehberi</span><h1>Evcil dostunuz için bakım ve beslenme rehberi</h1>'
         '<p>Kedi, köpek, kuş, akvaryum ve kemirgen bakımı üzerine uygulamalı bilgiler: beslenme, kum ve tüy bakımı, su kalitesi ve sağlıklı bir yaşam için günlük alışkanlıklar.</p></div>'
         '<div class="psB-tur" aria-label="Türe göre yazılar">' + ''.join(f'<a href="/blog?konu={k}" title="{ad}"><img src="/tohumexpress-foto/ps-{f}.webp" alt="{ad}" width="62" height="62" loading="lazy"></a>' for k, f, ad in TUR) + '</div></header>'
         '<!--PS_BLOG_LISTE-->')

def uygula(h, f):
    if f not in ('blog', 'blog-sablon'): return h
    ek = '<style>' + _oku('blog.css') + '</style><script>' + _oku('blog.js') + '</script>'
    if f == 'blog':
        h = re.sub(r'<title>[^<]*</title>', '<title>Bakım Rehberi: Kedi, Köpek, Kuş ve Akvaryum Bakımı | petshop-alan.invalid</title>', h, count=1)
        h = re.sub(r'(<meta name="description" content=")[^"]*(")', r'\1Kedi, köpek, kuş, akvaryum ve kemirgen bakımı: beslenme, kum ve tüy bakımı, su değişimi ve sağlık üzerine uygulamalı rehber yazıları.\2', h, count=1)
        h = re.sub(r'<script type="application/ld\+json">\{"@context": "https://schema.org", "@type": "Blog".*?</script>', '', h, count=1, flags=re.S)  # İP/TE hattının yazı listesi (bu temada yok)
        h = re.sub(r'<main class="wrap blog">.*?(?=<div hidden>)', lambda m: LISTE, h, count=1, flags=re.S)
        return h.replace('</head>', ek + '<!--PS_BLOG_HEAD--></head>', 1)
    h = h.replace('<main class="wrap blog"><!--BLOG_GOVDE-->', '<main class="wrap psBlog"><!--BLOG_GOVDE-->', 1)
    return h.replace('</head>', ek + '</head>', 1)

def demo():  # /petshop-demo için örnek yazılar (şablona gömülü; KV'ye yazılmaz)
    return _oku('blog-demo.json')
