# Market blog şablonları: liste (tohumexpress-blog.html) ve tarif/yazı (tohumexpress-blog-sablon.html).
# İçerik sunucuda doldurulur (src/tohumexpress/market-blog.js): liste <!--MK_BLOG_LISTE--> / <!--MK_BLOG_HEAD-->, yazı <!--BLOG_GOVDE--> / <!--BLOG_HEAD-->.
# Örnek tarifler (yalnız /market-demo): blog-demo.json. Kaynakça bölümü yoktur.
import os, re

D = os.path.dirname(os.path.abspath(__file__))
_oku = lambda a: open(os.path.join(D, a), encoding='utf-8').read()

LISTE = ('<main class="wrap mkBlog">'
         '<nav class="mkYol" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span aria-hidden="true">›</span><span>Tarifler</span></nav>'
         '<header class="mkBlog-b"><h1>Tarifler ve mutfak rehberi</h1><p>Market alışverişinizdeki ürünlerle hazırlayabileceğiniz kolay tarifler, saklama ve mutfak ipuçları.</p></header>'
         '<!--MK_BLOG_LISTE-->')

CSS = ('.mkBlog{padding-top:14px;padding-bottom:30px}.mkBlog-b{margin:0 0 18px}.mkBlog-b h1{font-size:clamp(26px,3vw,36px);margin:0 0 6px}.mkBlog-b p{color:var(--muted);margin:0;max-width:640px;font-size:16px;line-height:1.55}'
       '.mkBs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 0 16px}.mkBs button{flex:none;height:40px;border-radius:999px;border:1.5px solid var(--line);background:#fff;font:inherit;font-weight:700;padding:0 14px;cursor:pointer;display:flex;gap:6px;align-items:center}'
       '.mkBs button small{color:var(--muted);font-weight:600}.mkBs button[aria-pressed=true]{background:var(--g);border-color:var(--g);color:#fff}.mkBs button[aria-pressed=true] small{color:#fff}'
       '.mkBl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.mkBk a{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:16px;overflow:hidden;color:var(--ink);height:100%}'
       '.mkBk a:hover{border-color:var(--g)}.mkBk img{width:100%;aspect-ratio:3/2;object-fit:cover}.mkBk div{padding:14px 16px 16px;display:flex;flex-direction:column;gap:6px;flex:1}'
       '.mkBk-c{display:inline-block;align-self:flex-start;background:var(--o-s);color:var(--o-d);border-radius:7px;font-size:12.5px;font-weight:800;padding:4px 9px}'
       '.mkBk h2{font-size:19px;margin:0;line-height:1.25}.mkBk p{margin:0;color:var(--muted);font-size:14.5px;line-height:1.5}.mkBk small{margin-top:auto;color:var(--g-dd);font-weight:700;font-size:13.5px}'
       '.mkYz{padding-top:14px;padding-bottom:30px}.mkYz-b{max-width:760px}.mkYz-b h1{font-size:clamp(28px,3.4vw,40px);margin:10px 0 8px;line-height:1.15}.mkYz-b>p{font-size:17px;color:var(--muted);line-height:1.55;margin:0 0 14px}'
       '.mkYz-b>small{color:var(--muted)}.mkTs{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px;padding:0}.mkTs li{border:1px solid var(--line);border-radius:12px;padding:8px 14px;display:grid}'
       '.mkTs small{color:var(--muted);font-size:12.5px}.mkTs b{font-size:16px}.mkYz-k{margin:18px 0 22px}.mkYz-k img{width:100%;max-height:520px;object-fit:cover;border-radius:18px}'
       '.mkYz-g{display:grid;grid-template-columns:330px minmax(0,1fr);gap:26px;align-items:start}.mkYz-g.tek{grid-template-columns:minmax(0,760px)}'
       '.mkMz{position:sticky;top:150px;border:1px solid var(--line);border-radius:18px;padding:18px;background:var(--cream)}.mkMz h2{font-size:19px;margin:0 0 10px}'
       '.mkMz ul{list-style:none;margin:0 0 12px;padding:0}.mkMz li{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--line);font-size:15px}.mkMz li b{font-weight:600;color:var(--muted);text-align:right}'
       '.mkMz li[data-mkmz] span{font-weight:700}.mkMz .mkBtn{width:100%}.mkMz-n{font-size:13.5px;color:var(--g-dd);margin:8px 0 0;font-weight:600}'
       '.mkYp h2{font-size:22px;margin:0 0 12px}.mkYp ol{margin:0;padding:0;list-style:none;counter-reset:a;display:grid;gap:12px}.mkYp li{counter-increment:a;display:grid;grid-template-columns:36px minmax(0,1fr);gap:12px;font-size:16px;line-height:1.6}'
       '.mkYp li::before{content:counter(a);width:36px;height:36px;border-radius:50%;background:var(--g);color:#fff;font-weight:800;display:grid;place-items:center}'
       '.mkIp{margin-top:18px;background:var(--g-s);border-radius:14px;padding:14px 16px}.mkIp b{display:block;color:var(--g-dd);margin-bottom:4px}.mkIp p{margin:0;line-height:1.6}'
       '.mkYz-h{font-size:16.5px;line-height:1.7;margin-bottom:18px}.mkYz-h h2{font-size:22px;margin:22px 0 8px}.mkYz-h img{max-width:100%;border-radius:12px}'
       '@media (max-width:860px){.mkBl{grid-template-columns:1fr}.mkYz-g{grid-template-columns:1fr}.mkMz{position:static}.mkYz-k img{border-radius:14px;max-height:300px}}')

JS = r"""(function(){var d=document;d.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-mkbk]');if(!b)return;var k=b.getAttribute('data-mkbk');
[].forEach.call(d.querySelectorAll('[data-mkbk]'),function(x){x.setAttribute('aria-pressed',x===b?'true':'false')});[].forEach.call(d.querySelectorAll('.mkBk'),function(a){a.hidden=!!k&&a.getAttribute('data-k')!==k})});
addEventListener('DOMContentLoaded',function(){var bt=d.getElementById('mkMzEkle');if(!bt)return;var S=[].map.call(d.querySelectorAll('[data-mkmz]'),function(l){return l.getAttribute('data-mkmz')}).filter(function(s){return typeof URUN!=='undefined'&&URUN[s]&&URUN[s][4]});
if(!S.length||!window.mkSet)return;bt.hidden=false;bt.addEventListener('click',function(){var n=0;S.forEach(function(s){var L=[];try{L=JSON.parse(localStorage.getItem('teSepet')||'[]')}catch(e){}if(!L.some(function(x){return x[0]===s})){mkSet(s,window.MK_U&&MK_U[s]&&MK_U[s].t?2:1);n++}});
d.getElementById('mkMzN').textContent=n?n+' ürün sepete eklendi.':'Bu malzemeler zaten sepetinizde.'})})})();"""

def uygula(h, f):
    if f not in ('blog', 'blog-sablon'): return h
    ek = '<style>' + CSS + '</style><script>' + JS + '</script>'
    if f == 'blog':
        h = re.sub(r'<title>[^<]*</title>', '<title>Tarifler ve Mutfak Rehberi | market-alan.invalid</title>', h, count=1)
        h = re.sub(r'(<meta name="description" content=")[^"]*(")', r'\1Kolay yemek tarifleri, saklama ipuçları ve mutfak rehberi: malzemeler, hazırlık süresi ve adım adım yapılış.\2', h, count=1)
        h = re.sub(r'<script type="application/ld\+json">\{"@context": "https://schema.org", "@type": "Blog".*?</script>', '', h, count=1, flags=re.S)
        h = re.sub(r'<main class="wrap blog">.*?(?=<div hidden>)', lambda m: LISTE, h, count=1, flags=re.S)
        return h.replace('</head>', ek + '<!--MK_BLOG_HEAD--></head>', 1)
    h = h.replace('<main class="wrap blog"><!--BLOG_GOVDE-->', '<main class="wrap mkBlog"><!--BLOG_GOVDE-->', 1)
    return h.replace('</head>', ek + '</head>', 1)

def demo():
    return _oku('blog-demo.json')
