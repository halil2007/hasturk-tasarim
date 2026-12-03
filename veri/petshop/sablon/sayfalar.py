# Pet Shop teması: ürün, hesabım, giriş, sepet ve ödeme sayfalarına özgü dönüşümler (scripts/petshop-sablon.py > donustur sonunda çağrılır).
# Ortak hattan (TE → İP → Pet Shop) gelen tohum/ekim içerikli örnek metinler burada Pet Shop karşılığına dönüşür ya da nötr iskelete iner.
# Tohum Express ve ilaclamapompasi sayfalarına dokunmaz; yalnız /~petshop/ kopyası değişir.
#
#   uygula(h, f, agac, foto)  h: sayfa HTML'i, f: sayfa adı (urun, hesabim, giris, sepet, odeme, ...), agac: kategori ağacı, foto: anahtar → görsel adresi
import html as H, json, re

YER = '/tohumexpress-foto/ps-yer.webp'

def _d(h, a, b, n=1, ad=''):
    """Düz metin değişimi; beklenen parça yoksa yayını durdurur (sessizce eski metin kalmasın)."""
    if a not in h: raise SystemExit('petshop sayfalar: beklenen parça yok (' + (ad or a[:60]) + ')')
    return h.replace(a, b, n)

def _r(h, desen, yeni, ad, bayrak=0):
    h2, n = re.subn(desen, yeni, h, count=1, flags=bayrak)
    if not n: raise SystemExit('petshop sayfalar: beklenen parça yok (' + ad + ')')
    return h2

# ---------- tüm sayfalar: ürün adları kesilmez, kartlar hizalı ----------
AD_CSS = ('<style id="psAdTam">'
    # ürün kartı: ad tam görünür; rozet, fiyat ve düğme kartın altında hizalı
    '.card h3{display:block!important;-webkit-line-clamp:unset!important;-webkit-box-orient:initial!important;overflow:visible!important;min-height:0!important;overflow-wrap:anywhere;hyphens:auto}'
    '.card .bd{display:flex;flex-direction:column;flex:1}.card .psRoz{margin-top:auto;padding-top:2px}.card .psRoz~.pr{margin-top:8px!important}'
    '.rail>.card,.grid>.card{height:auto;align-self:stretch}'
    # sepet, çekmece, öneri şeritleri ve ödeme özetindeki adlar
    '.nc b,.tkX .tA,.sug .it b,.drawer .nm,.li .nm,.ryaz b,.rv2 b,.sw2 b{display:block!important;-webkit-line-clamp:unset!important;overflow:visible!important;white-space:normal!important;text-overflow:clip!important;overflow-wrap:anywhere}'
    '.crumb{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;overflow-wrap:anywhere}'
    '</style>')

# ---------- ürün sayfası ----------
URUN_CSS = ('<style id="psUrunS">'
    # "Hemen al" ve WhatsApp: Tohum Express'teki gibi iki sütun, Pet Shop renkleri
    '.buy .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}'
    '.buy .now2{height:48px;border-radius:999px!important;border:1.5px solid var(--g)!important;background:#fff!important;color:var(--g)!important;font-weight:700;font-size:15px;cursor:pointer}.buy .now2:hover{background:var(--g-s)!important}'
    '.buy .wa2{height:48px;border-radius:999px;background:#25D366;color:#fff;font-weight:700;font-size:14.5px;display:flex;align-items:center;justify-content:center;gap:8px;white-space:nowrap;padding:0 10px}.buy .wa2:hover{background:#1EBE5A}.buy .wa2 svg{width:20px;height:20px}'
    '@media (max-width:400px){.buy .wa2 .wk{display:none}}'
    '.side-box dd{overflow-wrap:anywhere}'
    '.psSss .side p{color:var(--muted)}'
    '</style>')

SSS = [
    ('Bu ürün evcil hayvanıma uygun mu?', 'Ürün açıklamasındaki tür, yaş ve kullanım bilgisine bakın. Emin olamadığınızda ürün adıyla bize yazın. Sağlık sorunu, alerji ya da özel diyet söz konusuysa veteriner hekiminize danışın.', ''),
    ('Yeni mamaya nasıl geçmeliyim?', 'Mamayı aniden değiştirmek sindirimi bozabilir. Eski mamaya yenisini 7–10 gün boyunca giderek artan oranda karıştırarak geçiş yapın.', 'mama'),
    ('Mamayı nasıl saklamalıyım?', 'Ambalajı kapalı tutun; serin, kuru ve doğrudan güneş almayan bir yerde saklayın. Açtıktan sonra ambalajdaki tüketim süresine uyun.', 'mama'),
    ('Siparişim ne zaman kargoya verilir?', 'Stokta olan ürünler genellikle 1–2 iş günü içinde kargoya verilir; kargo takip bilgisi e-posta ile gönderilir.', ''),
    ('Ürünü iade edebilir miyim?', 'Ambalajı açılmamış ürünlerde teslimattan sonra 14 gün içinde cayma hakkınızı kullanabilirsiniz. Ambalajı açılmış mama, ödül maması ve kum gibi ürünler hijyen nedeniyle iade kapsamı dışındadır. Ayrıntılar <a href="/teslimat-ve-iade">Teslimat ve İade</a> sayfasındadır.', ''),
]
SSS_HTML = ('<section class="blk faq psSss" id="psSss"><div class="side"><h2 class="serif">Sık sorulanlar</h2><p>Sorunuz burada yoksa bize yazın.</p></div><div>'
            + ''.join(f'<details{" data-mama" if m else ""}><summary>{H.escape(q)}</summary><p>{c}</p></details>' for q, c, m in SSS) + '</div></section>')

URUN_JS = r"""<script>/* PS_URUN_SAYFA: ürün özeti ve SSS Pet Shop'a göre */addEventListener('load',function(){try{var d=document,h1=(d.querySelector('.info h1')||{}).textContent||'',mama=/mama|konserve|pouch|yem\b|ödül/i.test(h1);
 [].forEach.call(d.querySelectorAll('#psSss details[data-mama]'),function(x){if(!mama)x.remove()});var s1=d.querySelector('#psSss details');if(s1)s1.open=true;
 var dt=d.querySelectorAll('.side-box dt'),dd=d.querySelectorAll('.side-box dd');[].forEach.call(dt,function(t,i){var v=dd[i],ad=t.textContent.trim(),bos=!v||/^[—-]?$/.test(v.textContent.trim());
  if(/^(Tür|Yetiştirme|Paket|Tohum ekimi|Fide dikimi)$/.test(ad)||(bos&&ad!=='Fiyat')){t.style.display='none';if(v)v.style.display='none'}})}catch(e){}});</script>"""

def urun(h):
    # başlık ve açıklama: sunucu (ürün adı) ya da tarayıcı doldurur; şablonda örnek ürün kalmaz
    h = _r(h, r'<title>[^<]*</title>', '<title>Ürün | Firma Adı</title>', 'title')
    h = _r(h, r'(<meta name="description" content=")[^"]*(")', r'\g<1>Evcil hayvan ürünü: içerik, kullanım, fiyat ve teslimat bilgisi.\g<2>', 'meta')
    h = _r(h, r'(<nav class="crumb"[^>]*>)[\s\S]*?(</nav>)', r'\g<1><a href="/">Ana sayfa</a><span>/</span><a href="/kategori">Ürünler</a>\g<2>', 'crumb')
    h = _r(h, r'<img id="mainImg" src="[^"]*" alt="[^"]*">', '<img id="mainImg" src="' + YER + '" alt="">', 'mainImg')
    h = _r(h, r'(<span class="cnt2" id="imgCnt">)[^<]*(</span>)', r'\g<1>1 / 1\g<2>', 'imgCnt')
    h = _r(h, r'(<div class="info">\s*)<a class="brand" href="[^"]*">[^<]*</a>', r'\g<1><a class="brand" href="/kategori"></a>', 'brand')
    h = _r(h, r'(<div class="info">[\s\S]*?<h1 class="serif">)[^<]*(</h1>)', r'\g<1>\g<2>', 'h1')
    h = _r(h, r'<p class="sub">[^<]*</p>', '<p class="sub"></p>', 'sub')
    h = _r(h, r'<div class="price">[^<]*<small>', '<div class="price"><small>', 'price')
    h = _r(h, r'<div class="upsell">[\s\S]*?</a></div>', '<div class="upsell"><img src="' + YER + '" alt=""><div><b></b><small></small></div><a href="/kategori">+ Ekle</a></div>', 'upsell')
    h = _r(h, r'<div class="minis">[\s\S]*?</div></div>', '<div class="minis"><div><b>Güvenli ödeme</b> 256 bit SSL</div><div><b>Bize sorun</b> ürün seçimi</div></div>', 'minis')
    # tohum bilgi kutuları (ekim, çimlenme, takvim): yapı korunur (ortak betik onlara dokunur), içerik boş ve gizli
    h = _r(h, r'(<div class="facts">)[\s\S]*?(</div>\s*<div class="yearbar">)', r'\g<1><div><small></small><b></b></div><div><small></small><b></b></div><div><small></small><b></b></div>\g<2>', 'facts')
    h = _r(h, r'(<div class="yearbar">\s*<div class="lb">)[\s\S]*?(</div>\s*<div class="yb")', r'\g<1><span></span><span></span>\g<2>', 'yearbar')
    h = _r(h, r'<section class="blk" id="ekim">[\s\S]*?</section>', '<section class="blk" id="ekim" style="display:none"><div class="grow"><span class="eyb"></span><h2 class="serif"></h2><p></p><div class="tl"></div><div class="spec"></div><p class="src"></p></div></section>', 'ekim')
    h = _d(h, 'href="#ekim">', 'href="#hakkinda">', ad='qlinks')
    # ürün hakkında: açıklama ve özet ürünün kendi bilgisiyle dolar
    h = _d(h, '<section class="blk about">', '<section class="blk about" id="hakkinda">')
    h = _r(h, r'(<h2 class="serif t">)[^<]*(</h2>)', r'\g<1>\g<2>', 'about h2')
    h = _r(h, r'(<div class="rich clamp" id="rich">)[\s\S]*?(</div>\s*<button[^>]*id="moreb")', r'\g<1>\g<2>', 'rich')
    gz = ' style="display:none"'
    h = _r(h, r'(<aside class="side-box">\s*<h3>[^<]*</h3>\s*<dl>)[\s\S]*?(</dl>)\s*<a class="btn sec" href="[^"]*">[^<]*</a>',
           r'\g<1><dt>Marka</dt><dd>—</dd><dt>Kategori</dt><dd><a href="/kategori">Ürünler</a></dd><dt>Alt kategori</dt><dd>—</dd>'
           + f'<dt{gz}></dt><dd{gz}></dd><dt{gz}></dt><dd{gz}></dd><dt{gz}></dt><dd{gz}></dd>' + r'<dt>Fiyat</dt><dd>—</dd>\g<2><a class="btn sec" href="/kategori">Tüm ürünler →</a>', 'side-box')
    h = _r(h, r'(<span class="eyb">Birlikte iyi gider</span><h2 class="serif">)[^<]*(</h2>)', r'\g<1>Birlikte alınabilecek ürünler\g<2>', 'birlikte')
    h = _r(h, r'(<div class="head"><div><h2 class="serif">)Diğer [^<]*(</h2><p>)[^<]*(</p>)', r'\g<1>Benzer ürünler\g<2>\g<3>', 'benzer')
    # SSS: örnek ürünün soruları yerine Pet Shop soruları (ortak betiğin gizlediği .faq boş kalır)
    h = _r(h, r'<section class="blk faq">[\s\S]*?</section>', '<section class="blk faq" style="display:none"></section>' + SSS_HTML, 'faq')
    h = _r(h, r'(<div class="stickybuy"><b>)[^<]*(</b>)', r'\g<1>\g<2>', 'stickybuy')
    # betik içindeki örnek ürün görseli ve fiyatı
    h = _r(h, r'let IM = \[[^\]]*\];', 'let IM = ["' + YER + '"];', 'IM')
    h = _r(h, r'let FIYAT_U = [0-9.]+;', 'let FIYAT_U = 0;', 'FIYAT_U')
    h = h.replace('</head>', URUN_CSS + URUN_JS + '</head>', 1)
    # son denetim: görünen HTML'de örnek tohum ürünü kalmasın
    gor = re.sub(r'<(script|style)[\s\S]*?</\1>|<!--[\s\S]*?-->', '', h)
    W = r'Domates|domates|Altınvadi|[Tt]ohum|[Ee]kim (?:zamanı|takvimi|bilgi)|[Çç]imlenme|\b[Ff]ide|[Hh]asat|[Tt]oprağ'
    kal = [x.strip()[:80] for x in re.findall(r'>([^<]+)<', gor) + re.findall(r'(?:alt|title|content|placeholder|aria-label)="([^"]*)"', gor) if re.search(W, x)]
    if kal: raise SystemExit('petshop sayfalar: ürün sayfasında tohum metni kaldı: ' + ' | '.join(kal[:5]))
    return h

# ---------- hesabım ----------
PATI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="10" r="2"/><circle cx="9.5" cy="5.5" r="2"/><circle cx="14.5" cy="5.5" r="2"/><circle cx="18.5" cy="10" r="2"/><path d="M12 12c-3 0-6 3.6-6 6.2 0 1.6 1.3 2.3 3 2.3 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.7 0 3-.7 3-2.3C18 15.6 15 12 12 12z"/></svg>'
HESAP_CSS = ('<style id="psHesap">'
    '.hs-top{background:linear-gradient(120deg,#13294B,#1E4E8C)!important}.hs-top p{color:#C9D6E8!important}'
    '.hs-stats a{background:rgba(255,255,255,.08)}'
    '.psDost{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:14px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}.psDost:last-child{border-bottom:0}'
    '.psDost .av{width:48px;height:48px;border-radius:50%;background:var(--g-s);color:var(--g);display:grid;place-items:center}.psDost .av svg{width:24px;height:24px}'
    '.psDost b{display:block;font-size:15.5px;color:var(--ink)}.psDost small{display:block;color:var(--muted);font-size:13.5px;margin-top:2px}'
    '.psDost .ac{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}.psDost .pill{height:38px;font-size:13.5px}'
    '.psDostF .fg2{grid-template-columns:repeat(3,minmax(0,1fr))}.psDostF label{display:grid;gap:6px;font-size:13.5px;font-weight:600;color:var(--ink)}'
    '.psNot{color:var(--muted);font-size:13px;margin:12px 0 0}'
    '.pill.pri{background:var(--g);border-color:var(--g);color:#fff}'
    '@media (max-width:640px){.psDost{grid-template-columns:40px minmax(0,1fr)}.psDost .av{width:40px;height:40px}.psDost .ac{grid-column:1/-1;justify-content:flex-start}.psDostF .fg2{grid-template-columns:1fr}}'
    '</style>')

def hesap_js(agac):
    T = [[a['slug'], a.get('kisa_ad') or re.sub(r'\s+(ürünleri|Ürünleri)$', '', a['ad'].split(' ve ')[0]).strip()] for a in agac]
    return ('<script>/* PS_DOSTLAR: evcil dostlar yalnız bu tarayıcıda (localStorage) saklanır; hesaba yazılmaz */(function(){var d=document,K="psDostlar",T=' + json.dumps(T, ensure_ascii=False).replace('</', '<\\/') + r""";
var es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var oku=function(){try{var L=JSON.parse(localStorage.getItem(K)||'[]');return Array.isArray(L)?L.filter(function(x){return x&&x.ad}).slice(0,20):[]}catch(e){return []}},yaz=function(L){try{localStorage.setItem(K,JSON.stringify(L))}catch(e){}};
var tad=function(s){var t=T.filter(function(x){return x[0]===s})[0];return t?t[1]:'Diğer'},PATI='""" + PATI.replace('"', '\\"') + r"""';
var yas=function(y){var n=new Date().getFullYear()-(+y);return y&&n>=0&&n<40?(n<1?'1 yaşından küçük':n+' yaşında'):''};
var satir=function(x,i,kisa){var k=T.some(function(t){return t[0]===x.tur});return '<div class="psDost"><span class="av">'+PATI+'</span><div><b>'+es(x.ad)+'</b><small>'+[tad(x.tur),x.yil?es(x.yil)+' doğumlu':'',yas(x.yil)].filter(Boolean).join(' · ')+'</small></div><div class="ac">'+(k?'<a class="pill" href="/kategori?k='+encodeURIComponent(x.tur)+'">'+es(tad(x.tur))+' ürünleri →</a>':'')+(kisa?'':'<button type="button" class="pill" data-psd="'+i+'">Sil</button>')+'</div></div>'};
var ciz=function(){var L=oku(),a=d.getElementById('psDostL'),o=d.getElementById('psDostOzet');
 if(a)a.innerHTML=L.length?L.map(function(x,i){return satir(x,i)}).join(''):'<p class="empty2">Henüz evcil dostunuzu eklemediniz. Aşağıdan ekleyebilirsiniz.</p>';
 if(o)o.innerHTML=L.length?L.slice(0,3).map(function(x,i){return satir(x,i,1)}).join(''):'<p class="empty2">Evcil dostunuzu ekleyin; türüne uygun ürünlere buradan kolayca ulaşın.</p><div class="row2"><a class="pill" href="#dostlar">Evcil dost ekle →</a></div>'};
var fav=function(){var b=d.getElementById('psStFav');if(!b)return;try{b.textContent=(JSON.parse(localStorage.getItem('teFavori')||'[]')||[]).length}catch(e){b.textContent='0'}};
d.addEventListener('DOMContentLoaded',function(){var f=d.getElementById('psDostF'),s=d.getElementById('psTur');if(s)s.innerHTML=T.map(function(t){return '<option value="'+es(t[0])+'">'+es(t[1])+'</option>'}).join('')+'<option value="diger">Diğer</option>';
 var yl=d.getElementById('psYil');if(yl){var y=new Date().getFullYear();yl.max=y;yl.min=y-35}
 if(f)f.addEventListener('submit',function(e){e.preventDefault();var ad=d.getElementById('psDAd').value.trim().slice(0,40),tur=s.value,yil=(d.getElementById('psYil').value||'').replace(/\D/g,'').slice(0,4),m=d.getElementById('psDostH');
  var y=new Date().getFullYear();if(!ad){m.textContent='Evcil dostunuzun adını yazın.';m.hidden=false;return}if(yil&&(+yil<y-35||+yil>y)){m.textContent='Doğum yılını dört haneli yazın (ör. '+(y-2)+').';m.hidden=false;return}
  m.hidden=true;var L=oku();L.push({ad:ad,tur:tur,yil:yil});yaz(L);f.reset();ciz()});
 d.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-psd]');if(!b)return;var L=oku();L.splice(+b.getAttribute('data-psd'),1);yaz(L);ciz()});
 ciz();fav();d.addEventListener('favori',function(){setTimeout(fav,0)})});
})();</script>""")

def hesabim(h, agac):
    h = _d(h, '<a href="#tohumlar"><b id="uStEk">0</b><span>tohumun ekim zamanı</span></a>', '<a href="#favori"><b id="psStFav">0</b><span>favori ürün</span><b id="uStEk" hidden style="display:none"></b></a>', ad='hs-stats')
    h = _r(h, r'<a href="#tohumlar" data-k="tohumlar">(?:<svg[\s\S]*?</svg>)?Tohumlarım ve ekim takvimim</a>', '<a href="#dostlar" data-k="dostlar">' + PATI + 'Evcil dostlarım</a>', 'nav')
    h = _d(h, '<div class="bx"><div class="bx-h"><h3>Ekim zamanı gelen tohumlarınız</h3><a href="#tohumlar">Ekim takvimim →</a></div><div id="uEkOzet"></div></div>',
           '<div class="bx"><div class="bx-h"><h3>Evcil dostlarınız</h3><a href="#dostlar">Düzenle →</a></div><div id="psDostOzet"></div><div id="uEkOzet" hidden></div></div>', ad='ozet')
    h = _d(h, 'Ekim, bakım ya da siparişiniz hakkında bize yazın.', 'Siparişiniz ya da ürünler hakkında bize yazın.')
    h = _d(h, '<section id="s-tohumlar">', '<section id="s-dostlar"><h2>Evcil dostlarım</h2><p class="lead2">Evcil dostlarınızı ekleyin; türüne uygun ürünlere tek dokunuşla ulaşın.</p>'
           '<div class="bx" id="psDostL"></div>'
           '<form class="bx psDostF" id="psDostF" novalidate><div class="bx-h"><h3>Evcil dost ekle</h3></div><div class="fg2">'
           '<label>Adı<input id="psDAd" maxlength="40" autocomplete="off" placeholder="Ör. Pamuk"></label><label>Türü<select id="psTur"></select></label>'
           '<label>Doğum yılı <small style="font-weight:500;color:var(--muted)">(isteğe bağlı)</small><input id="psYil" type="number" inputmode="numeric" placeholder="Ör. 2022"></label></div>'
           '<p class="hata" id="psDostH" hidden></p><div class="row2" style="margin-top:14px"><button class="pill pri">Ekle</button></div>'
           '<p class="psNot">Bu liste yalnız bu cihazdaki tarayıcınızda saklanır; hesabınıza kaydedilmez ve başka cihazda görünmez.</p></form></section>'
           '<section id="s-tohumlar">', ad='s-tohumlar')
    # tohum takvimi bölümü: ortak betiğin yazdığı kutular gizli kalır, metni yok
    h = _r(h, r'<section id="s-tohumlar">[\s\S]*?</section>', '<section id="s-tohumlar" hidden style="display:none!important"><div id="uTohL"></div><button type="button" class="tgl" id="uHat" hidden></button></section>', 's-tohumlar 2')
    h = _r(h, r'<div class="nrow"><div>Ekim zamanı hatırlatmaları<small>[^<]*</small></div>', '<div class="nrow" style="display:none"><div><small></small></div>', 'uHat2')
    h = _d(h, '<div>“Bu ay ne ekilir?” bülteni ve yeni ürünler<small>E-posta</small></div>', '<div>Kampanya ve yeni ürün e-postaları<small>Ayda birkaç e-posta; istediğiniz zaman kapatabilirsiniz</small></div>', ad='uBul')
    h = _d(h, 'placeholder="Ev, iş, bahçe…"', 'placeholder="Ev, iş…"')
    h = _d(h, "'Merhaba ' + (p[0] || '') + ' 🌱'", "'Merhaba ' + (p[0] || '')", ad='merhaba')
    h = _d(h, 'placeholder="Çimlenme nasıldı? Ürün beklentinizi karşıladı mı? (isteğe bağlı)"', 'placeholder="Ürün beklentinizi karşıladı mı? (isteğe bağlı)"')
    return h.replace('</head>', HESAP_CSS + hesap_js(agac) + '</head>', 1)

# ---------- giriş ----------
def giris(h, foto):
    h = _d(h, '<li>Siparişinizin durumunu adım adım takip edin</li>', '<li>Favori ürünlerinizi tek listede saklayın</li>', ad='giris li')
    g = foto('rehber-1')
    css = ('<style id="psGiris">.gi .art{background:#13294B' + (f' url({g}) center/cover no-repeat' if not g.endswith('ps-yer.webp') else '') + '!important}'
           '.gi .art::after{background:linear-gradient(to top,rgba(19,41,75,.92),rgba(19,41,75,.25) 65%)!important}.gi .art li::before{color:#FFB08F!important}</style>')
    return h.replace('</head>', css + '</head>', 1)

ABONE = [('Ekim zamanı hatırlatmaları ve yeni ürünlerden e-postayla haberdar olmak istiyorum.', 'Kampanya ve yeni ürünlerden e-postayla haberdar olmak istiyorum.')]

def uygula(h, f, agac=(), foto=lambda k: YER):
    for a, b in ABONE: h = h.replace(a, b)
    if f == 'urun': h = urun(h)
    elif f == 'hesabim': h = hesabim(h, agac)
    elif f == 'giris': h = giris(h, foto)
    return h.replace('</head>', AD_CSS + '</head>', 1)
