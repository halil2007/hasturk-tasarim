#!/usr/bin/env python3
# Tema havuzu: "Matbaa ve Promosyon" şablon seti.
# Sıfırdan yazılmaz: ilaclamapompasi yayın hattı (TE taslak sayfaları → başka sektör dönüşümü) aynen çalıştırılır,
# yalnız sektöre özgü parçalar (renk, yazı tipi, menü, ana sayfa, metinler, logo, arama) bu betikte değiştirilir.
# Sepet, ödeme, üyelik, hesabım, yasal sayfalar ve ortak betikler İP/TE hattındakiyle aynıdır.
#
# Çıktı: { '/~matbaa/tohumexpress-<sayfa>.html': [tür, 0, html], '/tohumexpress-foto/mt-*.png': …, '/tv-*.js': … }
# Worker, aktif tema "matbaa" iken (KV "site-tema") ya da panel önizlemesinde sayfayı bu ön ekli kopyadan verir.
# Marka: "Firma Adı" yer tutucusu ve alan adı yer tutucusu (matbaa-alan.invalid) çalışma anında tema-havuz.js'te doldurulur.
#
#   python3 scripts/matbaa-sablon.py --olc     # sayfa boyutlarını yazdırır
import html as H, importlib.util, io, base64, json, os, re, sys
from urllib.parse import quote

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ON = '/~matbaa'
ALAN_YER = 'matbaa-alan.invalid'
AD_YER = 'Firma Adı'

def _ip():
    spec = importlib.util.spec_from_file_location('ip_matbaa', os.path.join(KOK, 'scripts', 'ilaclamapompasi-yayinla.py'))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

# Kategori ağacı (veri/matbaa/kategoriler.json): menü, alt bilgi, ana sayfa grupları ve kategori sayfası aynı ağaçtan
AGAC = [a for a in json.load(open(os.path.join(KOK, 'veri', 'matbaa', 'kategoriler.json'), encoding='utf-8'))['agac'] if a.get('menude', True)]
KLINK = lambda a, b=None: '/kategori?k=' + a['slug'] + ('&alt=' + quote(b['ad']) if b else '')
GRUP = [(a['ad'], a['slug'], a.get('kisa', '')) for a in AGAC]
ARAMA = {}
LINK = lambda ad: next((KLINK(a) for a in AGAC if a['ad'] == ad), '/kategori')
# kategori sayfası için ad ve açıklamalar (KATL), alt kategori adları
MT_KAT = {a['slug']: [a['ad'], a.get('kisa', ''), [b['ad'] for b in a.get('alt', [])]] for a in AGAC}

# Özgün palet (matbaa-analiz.md 6.3): TE değişkenleri → matbaa değerleri
RENK = {'--g: #1d6b34': '--g: #1F6FEB', '--g-d: #0f4220': '--g-d: #1557C0', '--g-dd: #0a2e16': '--g-dd: #16202E', '--g-l: #6fae3c': '--g-l: #12A15A',
        '--g-s: #eef5e8': '--g-s: #E8F0FE', '--o: #f08a00': '--o: #FF6B4A', '--o-d: #c86f00': '--o-d: #E2553A', '--o-s: #fff3e2': '--o-s: #FFF0EC',
        '--cream: #f5f7f4': '--cream: #FBFAF7', '--sand: #eef1ec': '--sand: #F2F5F9', '--ink: #17201a': '--ink: #16202E',
        '--muted: #5d685f': '--muted: #5B6678', '--line: #e3e7e1': '--line: #E3E8EF'}

METIN = [
    ('Her tohumda ekim zamanı, derinlik ve çimlenme bilgisi', 'Her üründe ölçü, malzeme ve adet seçenekleri'),
    ('Ekim zamanı geldiğinde haber verelim', 'Kampanya ve yeni ürünlerden haberdar olun'),
    ('Ayda bir e-posta: o ay ne ekilir, yeni gelen tohumlar.', 'Ayda en fazla bir e-posta: yeni ürünler, kampanyalar ve dosya hazırlama ipuçları.'),
    ('Abone olarak ekim hatırlatmaları ve yeni ürünlerle', 'Abone olarak kampanyalar ve yeni ürünlerle'),
    ('Sebze, çiçek, çim, aromatik ve ata tohumları; fide toprağı ve doğal gübreler. Her tohumda ekim bilgisiyle.', 'Kartvizit, broşür, etiket, afiş, bayrak, promosyon ve tekstil baskı. Her üründe ölçü, malzeme ve adet seçenekleriyle.'),
    ('<b>Bize sorun</b> ekim ve bakım', '<b>Bize sorun</b> dosya ve baskı'), ('Ekim rehberi ve ürün detayları ↓', 'Ürün bilgisi ve baskı detayları ↓'),
    ('Bu ay ekebileceğiniz tohumlara göz atın.', 'Baskı ürünlerimize göz atın.'), ('Bu ay ne ekilir? →', 'Ürünleri incele →'),
    ('Ekim zamanı hatırlatmaları ve yeni tohumlardan e-posta ile haberdar olmak istiyorum.', 'Kampanya ve yeni ürünlerden e-posta ile haberdar olmak istiyorum.'),
    ('Tohumlarınız, siparişleriniz ve ekim takviminiz tek yerde.', 'Siparişleriniz, dosyalarınız ve adresleriniz tek yerde.'),
    ('Aldığınız tohumların ekim zamanı gelince hatırlatalım', 'Siparişinizin durumunu adım adım takip edin'),
    ('Sipariş, ürün ve ekim konusundaki', 'Sipariş, ürün ve baskı konusundaki'), ('Ürün ve ekim sorusu', 'Ürün ve baskı sorusu'),
    ('Ekim ve yetiştirme rehberi →', 'Baskı rehberi →'), ('Tüm tohumlar →', 'Tüm ürünler →'),
    ('Ekim ve yetiştirme rehberi', 'Baskı rehberi'),
    ('Ne zaman ne ekilir, fide nasıl yetiştirilir, sebze yatağı nasıl kurulur: tohumdan hasada uygulamalı bilgiler.', 'Dosya hazırlama, kâğıt ve yüzey seçimi, renk ve ölçü üzerine uygulamalı bilgiler.'),
    ('>Ekim rehberi<', '>Baskı rehberi<'), (' | Sebze, Çiçek ve Ata Tohumları', ' | Matbaa, Reklam ve Promosyon Baskı'),
]

NAV = ['kartvizitler', 'el-ilani-brosur', 'sticker-etiket', 'promosyon', 'tekstil', 'buyuk-format']  # menü satırındaki kısayollar
OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
YAN = ('<div class="mcs"><span class="mt">Size özel</span><p class="mt-mp">Listede olmayan ölçü, adet ya da malzeme için ihtiyacınızı yazın; fiyat ve süre bildirelim.</p>'
       '<a class="mtum" href="/teklif-iste">Teklif iste ›</a></div>')
def menu_html():
    def mega(bas, link, ul, ms=''):
        return f'<div class="mega"><div class="wrap mg"><div class="ms{ms}"><div class="mh"><b>{H.escape(bas)}</b><a href="{link}">Tümünü gör ›</a></div><ul>{ul}</ul></div>{YAN}</div></div>'
    alt = lambda a: ''.join(f'<li><a href="{KLINK(a, b)}">{H.escape(b["ad"])}</a></li>' for b in a.get('alt', []))
    tum = ''.join(f'<li class="mt-grp"><a class="mt-gb" href="{KLINK(a)}">{H.escape(a["ad"])}</a><ul>{alt(a)}</ul></li>' for a in AGAC)  # grup bölünmesin (break-inside)
    li = f'<li class="md mt-tum"><a href="/kategori" class="mdl"><span class="mt-hb" aria-hidden="true">☰</span> Tüm Ürünler{OK}</a>' + mega('Tüm ürünler', '/kategori', tum, ' mt-ms4') + '</li>'
    for a in [x for k in NAV for x in AGAC if x['slug'] == k]:
        li += f'<li class="md"><a href="{KLINK(a)}" class="mdl">{H.escape(a["ad"])}{OK}</a>' + mega(a['ad'], KLINK(a), alt(a)) + '</li>'
    li += '<li class="md hl"><a href="/teklif-iste" class="mdl">Teklif iste</a></li>'
    return '<nav class="ust-nav" aria-label="Kategoriler"><ul>' + li + '</ul></nav>'

UB = ('<div class="mt-ub"><div class="wrap"><nav aria-label="Yardım"><a href="/#nasil">Nasıl sipariş verilir?</a><a href="/#dosya">Dosya hazırlama</a><a href="/teklif-iste">Teklif iste</a></nav>'
      '<nav aria-label="Hesap"><a href="/hesabim">Siparişlerim</a><a href="/iletisim">Yardım ve iletişim</a><a href="/blog">Blog</a></nav></div></div>')

def mobil_menu():
    ok = '<svg class="mt-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>'
    k = ''.join(f'<a class="mt-ml" href="{LINK(a)}">{H.escape(a)}{ok}</a>' for a, _, _ in GRUP)
    return f'<div class="kl">\n   <a class="mt-ml mt-mlt" href="/kategori">Tüm ürünler{ok}</a>\n   {k}\n  </div>'

def ana_sayfa(IP):
    def f(h):
        t = open(os.path.join(IP.V, 'ana-sayfa.html'), encoding='utf-8').read()
        i = h.find('<main'); j = h.find('</main>')
        return h[:h.find('>', i) + 1] + t + h[j:]
    return f

def gorseller(out):
    """Logo yok: metin logo kullanılır. Yalnız sade bir simge (favicon) üretilir."""
    from PIL import Image, ImageDraw
    for n, s in (('mt-favicon-32.png', 32), ('mt-favicon-180.png', 180), ('mt-favicon-192.png', 192)):
        im = Image.new('RGB', (s, s), (31, 111, 235)); d = ImageDraw.Draw(im)
        r = s // 5; d.rectangle((r, r, s - r, s - r), outline=(255, 255, 255), width=max(2, s // 14)); d.rectangle((s // 2 - s // 10, s // 2 - s // 10, s // 2 + s // 10, s // 2 + s // 10), fill=(255, 107, 74))
        b = io.BytesIO(); im.save(b, 'PNG'); out['/tohumexpress-foto/' + n] = ['image/png', 1, base64.b64encode(b.getvalue()).decode()]
    # nötr fotoğraf yer tutucusu (çizim değil): ürün görseli eklenmemiş örnek ürünler için
    from PIL import ImageFont
    im = Image.new('RGB', (800, 800), (241, 243, 246)); d = ImageDraw.Draw(im)  # sitenin diğer yer tutucularıyla aynı: düz zemin, ince görsel simgesi, küçük yazı
    try: f = ImageFont.truetype('/usr/share/fonts/opentype/inter/Inter-Medium.otf', 28)
    except Exception: f = ImageFont.load_default()
    c = (152, 162, 179); d.rounded_rectangle((350, 300, 450, 380), radius=8, outline=c, width=4); d.ellipse((370, 318, 386, 334), outline=c, width=4); d.line((450, 360, 420, 332, 375, 380), fill=c, width=4, joint='curve')
    t = 'Görsel eklenecek'; w = d.textlength(t, font=f); d.text(((800 - w) / 2, 410), t, fill=(102, 112, 133), font=f)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=80); out['/tohumexpress-foto/mt-yer.webp'] = ['image/webp', 1, base64.b64encode(b.getvalue()).decode()]


# ---------- kategori sayfası: sol kategori ağacı, etiket filtreleri, kart rozetleri (adet · fiyat, kargo günü) ----------
# window.MT_KADEME = { slug: [en düşük adet, o adedin fiyatı | null, en kısa üretim günü, örnek?] } sayfaya verilirse kartlar "100 adet · ₺X'den" ve "Perşembe kargoda" gösterir.
ORTAK_JS = r"""window.mtTes=function(g){var x=new Date(new Date().toLocaleString('en-US',{timeZone:'Europe/Istanbul'}));if(x.getHours()>=14)x.setDate(x.getDate()+1);var n=Math.max(0,g|0),ok=function(){var w=x.getDay();return w&&w<6};while(!ok())x.setDate(x.getDate()+1);while(n>0){x.setDate(x.getDate()+1);if(ok())n--}var b=new Date(new Date().toLocaleString('en-US',{timeZone:'Europe/Istanbul'}));b.setHours(0,0,0,0);var y=new Date(x);y.setHours(0,0,0,0);var f=Math.round((y-b)/864e5);return f===0?'Bugün kargoda':f===1?'Yarın kargoda':x.toLocaleDateString('tr-TR',{weekday:'long'})+' kargoda'};
window.mtTl=function(n){return '₺'+(+n).toLocaleString('tr-TR',{maximumFractionDigits:0})};
window.mtKart=function(g){var M=window.MT_KADEME||{};g.querySelectorAll('a.card').forEach(function(c){if(c.dataset.mt)return;c.dataset.mt=1;var s=decodeURIComponent((c.getAttribute('href')||'').split('?')[0].split('/').pop()),m=M[s],pr=c.querySelector('.pr'),bd=c.querySelector('.bd');if(!m||!pr)return;
   pr.innerHTML=m[1]!=null?'<span class="mtAdA">'+m[0].toLocaleString('tr-TR')+' adet için</span><b class="mtAd">'+mtTl(m[1])+'</b>':'<span class="mtAdA">Fiyat seçimlere göre</span><b class="mtAd">'+m[0].toLocaleString('tr-TR')+' adetten başlar</b>';
   if(m[2]!=null&&bd)pr.insertAdjacentHTML('afterend','<span class="mtTes">En erken '+mtTes(m[2]).toLocaleLowerCase('tr')+'</span>')})};"""
KAT_EK = '<style>' + (
    '.mt-agac{border-bottom:1px solid var(--line);padding:0 0 14px;margin:0 0 14px}.mt-agac>b{display:block;font-size:15px;color:var(--g-dd);margin:2px 0 10px}'
    '.mt-agac ul{list-style:none;margin:0;padding:0}.mt-agac li a{display:block;padding:6px 8px;border-radius:8px;font-size:14px;color:#344054}.mt-agac li a:hover{background:var(--sand)}'
    '.mt-agac li.on>a{background:var(--g-s);color:var(--g);font-weight:700}.mt-agac ul ul{margin:2px 0 6px 10px;border-left:2px solid var(--line);padding-left:6px}.mt-agac ul ul a{font-size:13.5px;padding:5px 8px}'
    '.mt-et{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}.mt-et button{border:1.5px solid var(--line);background:#fff;border-radius:999px;padding:7px 14px;font:inherit;font-size:13.5px;font-weight:600;color:#344054;cursor:pointer}'
    '.mt-et button.on{border-color:var(--g);background:var(--g-s);color:var(--g)}.card.mt-gz{display:none!important}'
    '') + '</style><script>' + ORTAK_JS + r"""
addEventListener('DOMContentLoaded',function(){var q=new URLSearchParams(location.search),k=q.get('k')||'',alt=q.get('alt')||'',K=window.MT_KAT||{},f=document.getElementById('flt'),fb=document.getElementById('fBox');
 if(f&&fb&&Object.keys(K).length){var es=function(x){return String(x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
  var h='<div class="mt-agac"><b>Kategoriler</b><ul><li class="'+(k?'':'on')+'"><a href="/kategori">Tüm ürünler</a></li>'+Object.keys(K).map(function(s){var a=K[s],on=s===k;return '<li class="'+(on&&!alt?'on':'')+'"><a href="/kategori?k='+s+'">'+es(a[0])+'</a>'+(on&&a[2].length?'<ul>'+a[2].map(function(b){return '<li class="'+(b===alt?'on':'')+'"><a href="/kategori?k='+s+'&alt='+encodeURIComponent(b)+'">'+es(b)+'</a></li>'}).join('')+'</ul>':'')+'</li>'}).join('')+'</ul></div>';
  fb.insertAdjacentHTML('beforebegin',h)}
 var ET=[['Ekspres üretim',/ekspres|hızlı|1 iş günü/i],['Premium yüzey',/premium|kabartma|lak|sıvama|soft|yaldız|sedef/i],['Kraft ve doğal',/kraft|doğal|geri dönüşüm/i],['Şeffaf',/şeffaf/i],['Kurumsal',/antetli|zarf|kartvizit|makbuz|kaşe|bloknot|dosya/i],['Büyük format',/afiş|poster|branda|bayrak|roll|foreks|pano/i]],sec={};
 var b2=document.querySelector('.bar2');if(b2){var et=document.createElement('div');et.className='mt-et';et.innerHTML=ET.map(function(x,i){return '<button type="button" data-i="'+i+'">'+x[0]+'</button>'}).join('');b2.insertAdjacentElement('afterend',et);
  et.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var i=b.dataset.i;if(sec[i])delete sec[i];else sec[i]=1;b.classList.toggle('on');uyg()})}
 var uyg=function(){var g=document.getElementById('grid');if(!g)return;var L=Object.keys(sec);g.querySelectorAll('.card').forEach(function(c){var t=(c.querySelector('h3')||c).textContent;c.classList.toggle('mt-gz',L.length>0&&!L.some(function(i){return ET[i][1].test(t)}))});
  mtKart(g);duzen()};
 // matbaaya uymayan filtreler gizli (puan, stok, tek değerli marka); çipler yalnız bu listede karşılığı varsa
 var duzen=function(){var g=document.getElementById('grid');if(fb)[].forEach.call(fb.children,function(x){var sm=x.querySelector('summary'),t=(sm?sm.textContent:x.textContent).trim();
   if(/^Puan/.test(t)||/Yalnız stoktakiler/.test(x.textContent)||(/^Marka/.test(t)&&x.querySelectorAll('input').length<2))x.style.display='none';
   if(/^Alt kategori/.test(t)&&k&&K[k]){var op=x.querySelector('.op'),V=[].map.call(x.querySelectorAll('input[data-gk="alt"]'),function(i){return i.value});if(op)K[k][2].forEach(function(b){if(V.indexOf(b)<0&&!op.querySelector('[data-mt0="'+b.replace(/"/g,'')+'"]'))op.insertAdjacentHTML('beforeend','<label class="mt-0" data-mt0="'+es(b)+'"><input type="checkbox" disabled>'+es(b)+'<em>0</em></label>')})}});
  var et=document.querySelector('.mt-et');if(et&&g){var T=[].map.call(g.querySelectorAll('.card'),function(c){return (c.querySelector('h3')||c).textContent});[].forEach.call(et.querySelectorAll('button'),function(b){b.hidden=!b.classList.contains('on')&&!T.some(function(t){return ET[b.dataset.i][1].test(t)})});et.hidden=![].some.call(et.querySelectorAll('button'),function(b){return !b.hidden})}
  // alt kategori: başlık ve yol alt kategori adıyla; ürünü yoksa boş durum (tüm ürünler gösterilmez)
  if(alt&&k&&K[k]&&K[k][2].indexOf(alt)>=0){var kh=document.getElementById('kH'),kc=document.getElementById('kC');if(kh&&kh.textContent!==alt)kh.textContent=alt;if(kc&&kc.textContent!==alt)kc.innerHTML='<a href="/kategori?k='+k+'">'+es(K[k][0])+'</a> / '+es(alt);
   var var0=fb&&[].some.call(fb.querySelectorAll('input[data-gk="alt"]'),function(i){return i.value===alt});
   if(!var0&&g&&!document.querySelector('.mt-bos')){g.hidden=true;var pg=document.querySelector('.pager,.pg,#pager');if(pg)pg.hidden=true;g.insertAdjacentHTML('afterend','<div class="mt-bos"><b>Bu alt kategoride henüz ürün yok.</b><p>'+es(K[k][0])+' kategorisindeki diğer ürünlere göz atabilir ya da ihtiyacınız için teklif isteyebilirsiniz.</p><a href="/kategori?k='+k+'">Tüm '+es(K[k][0].toLocaleLowerCase('tr'))+' ›</a><a href="/teklif-iste">Teklif iste ›</a></div>')}}};
 var g=document.getElementById('grid');if(g){new MutationObserver(uyg).observe(g,{childList:true});uyg()}});
</script>"""

# ---------- ürün sayfası: galeri | seçenekler (baskı yapılandırıcısı) | sabit fiyat ve sepet kutusu ----------
URUN_EK = '<style>' + (
    '@media (min-width:1100px){.pd{grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr) 330px!important;gap:28px!important}.pd>.buy{position:sticky;top:132px;align-self:start;margin:0}'
    '.pd>.info{min-width:0}.gal{top:132px!important}}'
    '.pd>.buy{background:#fff;border:1px solid var(--line);border-radius:16px;padding:20px;box-shadow:0 10px 30px -18px rgba(22,32,46,.25)}'
    '.mt-ozb{font-size:12.5px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:0 0 6px}'
    '.stickybuy .wa3{display:none!important}.stickybuy.gizli{transform:none!important}.stickybuy.mtGiz{transform:translateY(140%)!important}.stickybuy b{display:grid;line-height:1.15;font-size:19px}.stickybuy b small{font-size:11px;font-weight:700;color:var(--muted);letter-spacing:.02em}'
    '.info .tb{margin-top:18px}.mt-tes2{display:flex;align-items:center;gap:8px;margin:12px 0 0;font-size:13.5px;font-weight:700;color:var(--g-d)}.mt-tes2::before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:var(--g)}') + '</style><script>' + ORTAK_JS + r"""
addEventListener('DOMContentLoaded',function(){var pd=document.querySelector('.pd'),buy=document.querySelector('.buy'),info=document.querySelector('.pd>.info');if(!pd||!buy||!info)return;
 if(!buy.querySelector('.mt-ozb'))buy.insertAdjacentHTML('afterbegin','<div class="mt-ozb">Toplam fiyat</div>');
 var yerles=function(){if(matchMedia('(min-width:1100px)').matches){if(buy.parentNode!==pd)pd.appendChild(buy)}else if(buy.parentNode!==info){var q=info.querySelector('.qlinks');info.insertBefore(buy,q||null)}
  var tb=document.getElementById('tb');if(tb&&tb.parentNode!==info){var sub=info.querySelector('.sub');(sub||info.querySelector('h1')).insertAdjacentElement('afterend',tb)}};
 // telefonda alt sabit çubuk: seçimlerle güncellenen toplam fiyat + Sepete ekle; satın al kutusu ekrandayken gizlenir
 var sb=document.querySelector('.stickybuy'),pr=buy.querySelector('.price');if(sb&&pr){var sbB=sb.querySelector('b'),es=function(){var t=(pr.firstChild&&pr.firstChild.nodeType===3?pr.firstChild.textContent:pr.textContent.replace(/KDV.*$/,'')).trim();if(sbB&&t){var ka=document.querySelector('.tbKr.on>b'),an=ka&&ka.firstChild&&ka.firstChild.nodeType===3?ka.firstChild.textContent.trim():'';sbB.innerHTML='<small>'+(an?an.replace(/[<>&]/g,'')+' · toplam':'Toplam fiyat')+'</small>'+t}};es();new MutationObserver(es).observe(pr,{childList:true,characterData:true,subtree:true});
  var bt=sb.querySelector('button');if(bt){var b2=bt.cloneNode(false);b2.textContent='Sepete ekle';b2.onclick=function(){var a=buy.querySelector('.add2');if(a)a.click()};bt.replaceWith(b2)}
  if('IntersectionObserver' in window)new IntersectionObserver(function(E){E.forEach(function(e){sb.classList.toggle('mtGiz',e.isIntersecting)})}).observe(buy)}
 [300,1500].forEach(function(t){setTimeout(function(){mtKart(document)},t)});
 yerles();addEventListener('resize',yerles);var n=0,t=setInterval(function(){yerles();if(document.getElementById('tb')||++n>40)clearInterval(t)},150);
 var K=window.TE_BASKI;if(K&&K.sab&&!buy.querySelector('.mt-tes2')){var g=Math.min.apply(null,((K.sab.secenekler||[]).filter(function(x){return x.id==='sure'})[0]||{degerler:[{gun:K.sure||3}]}).degerler.map(function(d){return d.gun==null?(K.sure||3):d.gun}));buy.insertAdjacentHTML('beforeend','<div class="mt-tes2">'+(window.__bTes?'Bu seçimlerle tahmini kargoya teslim: <b>'+window.__bTes+'</b>':'Şimdi sipariş verirseniz '+mtTes(g).toLocaleLowerCase('tr'))+'</div>')}});
</script>"""

LOGO = '<span class="mtLogo"><b data-marka>' + AD_YER + '</b><i>LOGO</i></span>'
STIL = ('<style id="mtStil">'
        # yapılandırıcı (baski-site.js) için açık renk değişkenleri; tema renkleri değişince bunlar da izler
        ':root{--mb-ana:var(--g);--mb-ana-koyu:var(--g-d);--mb-ana-acik:var(--g-s);--mb-metin:var(--ink);--mb-baslik:var(--g-dd);--mb-soluk:var(--muted);--mb-cizgi:var(--line);--mb-zemin:var(--sand);--mb-vurgu:var(--o);--mb-vurgu-koyu:var(--o-d);--mb-vurgu-acik:var(--o-s);--mb-basari:var(--g-l);--mb-kart:#fff;--mb-radius:14px}'
        '.mtTes{display:inline-block;margin:6px 0 10px;font-size:12px;font-weight:700;color:var(--g-d);background:var(--g-s);border-radius:6px;padding:3px 8px}'
        '.card .pr{display:grid;gap:1px}.card .pr .mtAdA{font-size:12.5px;font-weight:500;color:var(--muted);line-height:1.3}.card .pr .mtAd{font-weight:800;font-size:17px;color:var(--g-dd);white-space:nowrap;line-height:1.25}.card .pr .mtOr{display:none}'
        '.mtLogo{display:inline-flex;align-items:center;gap:8px;height:100%;white-space:nowrap}'
        '.mtLogo b{font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif;font-weight:800;font-size:21px;letter-spacing:-.02em;color:var(--g-dd)}'
        '.mtLogo i{font-style:normal;font-size:10.5px;font-weight:800;letter-spacing:.08em;color:#fff;background:var(--g);border-radius:6px;padding:3px 6px}'
        'header.top .logo{width:auto!important;min-width:150px;display:flex;align-items:center}footer .flogo{display:inline-flex;align-items:center;background:#fff;border-radius:14px;padding:10px 14px}'
        '.mt-mi{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:10px;background:var(--g-s);color:var(--g);font-weight:800;margin-right:10px;flex:none}'
        '.mt-ub{background:#F2F5F9;border-bottom:1px solid var(--line);font-size:12.5px}.mt-ub .wrap{display:flex;justify-content:space-between;gap:12px;height:34px;align-items:center}'
        '.mt-ub nav{display:flex;gap:18px}.mt-ub a{color:#475467;font-weight:500}.mt-ub a:hover{color:var(--g)}'
        '.announce{background:var(--g-dd)}.announce b{color:#ffb39f}'
        '@media (min-width:861px){header.top .bar{display:grid!important;grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"logo ara akt" "nav nav nav";column-gap:28px;row-gap:0;height:auto!important;padding-top:14px}'
        'header.top .bar .logo{grid-area:logo;height:52px!important}header.top .bar>form.search{grid-area:ara;display:flex!important;max-width:none;height:48px;border-radius:12px;background:#F2F5F9;border:1.5px solid #E3E8EF}'
        'header.top .bar>form.search button{border-radius:9px;height:36px;background:var(--g);font-weight:700}header.top .bar>form.search:focus-within{background:#fff;border-color:var(--g)}'
        'header.top .acts{grid-area:akt}header.top .ara-ac{display:none!important}header.top .acts a span{display:inline!important;font-weight:600}header.top .acts a{width:auto!important;height:44px;padding:0 12px;border-radius:12px;display:flex!important;gap:8px}'
        'header.top .acts .cnt{left:22px;right:auto}header.top .bar .ust-nav{grid-area:nav;display:block!important;margin-top:12px;border-top:1px solid var(--line)}'
        'header.top .ust-nav>ul{justify-content:flex-start;gap:0;flex-wrap:nowrap;overflow-x:auto;overflow-y:visible;scrollbar-width:none}header.top .ust-nav>ul::-webkit-scrollbar{display:none}header.top .ust-nav .mdl{height:48px;font-size:13.5px;padding:0 10px}'
        'header.top .ust-nav .mt-tum .mdl{background:var(--g);color:#fff;border-radius:10px;height:38px;margin:5px 10px 5px 0;border:0}header.top .ust-nav .mt-tum .mdl svg{color:#fff}'
        'header.top .ust-nav .hl{margin-left:auto}header.top .ust-nav .hl .mdl{color:var(--o-d,#E2553A)}}'
        '.ust-nav .mt-ms4 ul{columns:4!important}.ust-nav .mt-ms4 li.gb{break-before:auto!important;margin-top:12px}.ust-nav .mt-ms4 li.gb:first-child{margin-top:0}.ust-nav .mt-ms4 li{break-inside:avoid}.ust-nav .mt-mp{margin:0;color:var(--muted);font-size:13.5px;line-height:1.5}'
        '.ust-nav .mh b{font-family:"Plus Jakarta Sans",Inter,system-ui,sans-serif}'
        '.facts,.yearbar,.upsell,.tpBar,.tpO,.tpP,.teSy{display:none!important}'
        '.tabbar{grid-template-columns:repeat(5,1fr)!important}.tabbar a.mt-tk2 svg{color:var(--o-d,#E2553A)}.tabbar a.mt-tk2 svg{background:var(--o-s,#FFF0EC);border-radius:9px;padding:3px;box-sizing:content-box;width:20px;height:20px}'
        '@media (max-width:860px){.mtLogo b{font-size:18px}.mt-ub{display:none}}'
        '</style>')


# ---------- son katman (tasarım denetimi düzeltmeleri): tüm matbaa sayfalarında ----------
# Renk: TE/İP'den kalan yeşil tonlar matbaa paletine çevrilir (yalnız matbaa kopyasında; diğer sitelere dokunmaz)
HEX = [('#1f6b3a', '#1F6FEB'), ('#1d6b34', '#1F6FEB'), ('#93ad93', '#98A2B3'), ('#163a24', '#16202E'), ('#f1f3ef', '#F2F4F7'), ('#f0f2ef', '#EEF1F5'),
       ('#eef1ec', '#EEF1F5'), ('#f7f9f6', '#F7F8FA'), ('#384239', '#344054'), ('#17201a', '#16202E'), ('#dfe5dc', '#E3E8EF'), ('#dfe3de', '#E3E8EF'),
       ('#dfe4dd', '#E3E8EF'), ('#e4e8e3', '#E3E8EF'), ('#5b6660', '#5B6678'), ('#6b7a6e', '#667085'), ('#5f6b62', '#5B6678'), ('#cfdcc6', '#C7D7F5'), ('#3b4a3c', '#344054'),
       ('#eef7f0', '#E8F0FE'), ('#f3faf5', '#F2F6FE'), ('#f1f4ef', '#F2F4F7'), ('#1f3b2a', '#16202E'),
       ('rgba(17,32,22,.55)', 'rgba(16,24,40,.55)'), ('rgba(6,30,14,.82)', 'rgba(16,24,40,.82)'), ('rgba(6,30,14,.15)', 'rgba(16,24,40,.15)'), ('rgba(16,40,24,.14)', 'rgba(16,24,40,.14)'),
       ('rgba(16, 40, 22, .12)', 'rgba(16,24,40,.12)'), ('rgba(15,66,32,.16)', 'rgba(22,32,46,.16)'), ('rgba(15,66,32,.07)', 'rgba(22,32,46,.07)'), ('rgba(111,174,60,.28)', 'rgba(31,111,235,.22)'),
       ('rgba(10, 20, 12, .45)', 'rgba(16,24,40,.45)'), ('rgba(10,30,16,.45)', 'rgba(16,24,40,.45)'), ('rgba(23,32,26,.08)', 'rgba(16,24,40,.08)')]
SON_CSS = ('<style id="mtSon">'
           'footer .ct svg{color:#8DB8FF!important;stroke:currentColor}footer .soc,footer .soc svg,footer .pl{color:#CBD5E1!important}footer .soc:hover{color:#fff!important}' # alt bilgi simgeleri: matbaa mavisi / nötr (tohum yeşili kalmasın)
    # kapalı çekmeceler kenara gölge bırakmasın
    '.mmenu .pan{box-shadow:none!important;visibility:hidden;transition:transform .25s ease,visibility 0s linear .25s!important}.mmenu.on .pan{box-shadow:8px 0 30px rgba(16,24,40,.14)!important;visibility:visible;transition:transform .25s ease,visibility 0s!important}'
    '.drawer{box-shadow:none!important;visibility:hidden;transition:transform .3s ease,visibility 0s linear .3s!important}body.dopen .drawer{box-shadow:-20px 0 40px rgba(16,24,40,.14)!important;visibility:visible;transition:transform .3s ease,visibility 0s!important}'
    # marka/örnek etiketleri nötr; çerez bandı tema renginde ve 44px
    '.info .brand,.br2,.card .br{color:var(--muted)!important}'
    '#teCerez .tc-ic{border-color:var(--line)!important;color:#344054!important}#teCerez a{color:var(--g)!important}#teCerez button{height:44px!important;min-width:44px;border-color:var(--g)!important;color:var(--g)!important;border-radius:10px!important}#teCerez .tc-k{background:var(--g)!important;color:#fff!important}'
    # kenar boşlukları ve hizalar
    '.hk{padding-left:24px!important;padding-right:24px!important}footer .fgrid{padding-left:24px!important;padding-right:24px!important}'
    '@media (max-width:860px){.hk,footer .fgrid{padding-left:16px!important;padding-right:16px!important}}'
    # ürün sayfası
    '.info h1{text-wrap:balance;font-size:clamp(26px,2.3vw,34px)!important;line-height:1.15!important}'
    'body.mtBaski .pd>.buy .stock,body.mtBaski .info>.buy .stock,body.mtBaski .buy .ship{display:none!important}'
    '.buy .minis{display:grid!important;grid-template-columns:1fr 1fr;gap:8px}.buy .minis>div{font-size:12.5px!important;color:var(--muted)!important;line-height:1.35}.buy .minis>div b{display:block;color:var(--g-dd);font-weight:700;font-size:13px}'
    '@media (max-width:1099px){body.mtBaski .info>.buy{display:none!important}}'
    '@media (max-width:860px){body.mtBaski .tabbar{display:none!important}body.mtBaski .stickybuy{bottom:0!important}}'
    '.blk.about>div{min-width:0}.mtTab{margin:18px 0 0;min-width:0;max-width:100%}.mtTab [role=tablist]{display:flex;gap:4px;border-bottom:1px solid var(--line);overflow-x:auto;scrollbar-width:none}.mtTab [role=tablist]::-webkit-scrollbar{display:none}'
    '.mtTab [role=tab]{flex:none;border:0;background:none;font:inherit;font-size:14.5px;font-weight:600;color:var(--muted);padding:12px 14px;min-height:44px;border-bottom:2px solid transparent;margin-bottom:-1px;cursor:pointer}'
    '.mtTab [role=tab][aria-selected=true]{color:var(--g-dd);border-bottom-color:var(--g)}.mtTab [role=tabpanel]{padding:16px 0 0;color:#344054;font-size:15px;line-height:1.65}.mtTab [role=tabpanel] ol,.mtTab [role=tabpanel] ul{margin:0;padding-left:20px;display:grid;gap:6px}'
    '.mtTab details{border-bottom:1px solid var(--line);padding:10px 0}.mtTab summary{cursor:pointer;font-weight:700;color:var(--g-dd);min-height:32px;display:flex;align-items:center}.mtTab details p{margin:6px 0 0}'
    '#benzer.mtAz{grid-auto-flow:row!important;grid-template-columns:repeat(var(--n),minmax(0,240px))!important}'
    # sepet: baskı kalemi
    '.mtSec{margin-top:4px;font-size:12px;line-height:1.45;color:var(--muted);font-weight:400;min-width:0;overflow-wrap:anywhere;white-space:normal}.mtSec span+span::before{content:" · "}'
    '.sug.mtBos,.near.mtBos{display:none!important}'
    # kategori sayfası
    '@media (min-width:861px){#flt{position:static!important;max-height:none!important;overflow:visible!important}}'
    '@media (max-width:860px){.mt-agac li a{min-height:44px;display:flex;align-items:center}#flt label{min-height:44px}}'
    # dokunma hedefleri
    '.card .fav{width:44px!important;height:44px!important}.tbI{position:relative}.tbI::before{content:"";position:absolute;inset:-12px}'
    'label:has(#tbKdv){min-height:44px;display:flex!important;align-items:center;gap:10px}'
    '@media (max-width:860px){footer li a{display:inline-flex;align-items:center;min-height:40px}.rail{scroll-padding-inline:16px}}'
    # mega menü: ekran yüksekliğini aşmaz, gruplar sütunlar arasında bölünmez
    '.ust-nav .mega{max-height:calc(100vh - 250px);overflow-y:auto;overscroll-behavior:contain}'
    '.ust-nav .mt-ms4>ul>li.mt-grp{display:block;break-inside:avoid;page-break-inside:avoid;margin:0 0 16px}'
    '.ust-nav .mt-ms4 .mt-grp ul{columns:1!important;list-style:none;margin:4px 0 0;padding:0}.ust-nav .mt-ms4 .mt-gb{font-weight:700;color:var(--g-dd)}'
    # telefon menüsü: baş harf kutuları yerine sade liste ve ok
    '.mmenu .kl a.mt-ml{display:flex!important;align-items:center;justify-content:space-between;gap:10px;min-height:48px}.mt-ok{width:18px;height:18px;color:#98A2B3;flex:none}.mmenu .kl>a.mt-ml::after{content:none!important;display:none!important}.mmenu .kl a.mt-mlt{font-weight:700}'
    # kategori: boş alt kategori ve sıfır sayılı seçenek
    '#fBox .mt-0{opacity:.55;cursor:default}.mt-bos{border:1px dashed var(--line);border-radius:14px;padding:28px 24px;text-align:center;background:#fff;margin:8px 0 24px}'
    '.mt-bos b{display:block;font-size:17px;color:var(--g-dd);margin-bottom:6px}.mt-bos p{margin:0 0 14px;color:var(--muted)}.mt-bos a{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;font-weight:700;color:var(--g)}'
    '.mt-et button[hidden]{display:none!important}.mt-et[hidden]{display:none!important}'
    '</style>')
SON_JS = r"""<script>/* MT_SON */(function(){
var of=window.fetch;if(of&&!window.__uyeD){window.__uyeD=1;window.fetch=function(u,o){var s=String(u&&u.url||u||''),m=((o&&o.method)||'GET').toUpperCase();if(m==='GET'&&/\/api\/uye\/ben(\?|$)/.test(s)){return of('/api/uye/durum',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():{giris:true}}).then(function(d){return d&&d.giris?of(u,o):new Response('{"hata":"Giriş yapılmadı."}',{status:401,headers:{'Content-Type':'application/json'}})})['catch'](function(){return of(u,o)})}return of.apply(this,arguments)}}
var d=document,es=function(x){return String(x==null?'':x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
var kis=function(){try{return JSON.parse(sessionStorage.getItem('teKis')||'{}')}catch(e){return {}}};
function sepet(){var M=kis(),K=Object.keys(M).filter(function(k){return /~p/.test(k)&&M[k]&&M[k].o});if(K.length)d.querySelectorAll('.nm:not([data-mts])').forEach(function(n){var t=n.textContent;for(var i=0;i<K.length;i++){var x=M[K[i]],e=' ('+x.o+')';if(t.slice(-e.length)!==e)continue;n.dataset.mts=1;var ad=t.slice(0,t.length-e.length);if(n.tagName==='A'){n.textContent=ad}else n.textContent=ad;
  var L=(x.l&&x.l.length?x.l:x.o.split(' · ').map(function(v){return ['',v]})).filter(function(r){return r[1]&&r[1]!=='Yok'||r[0]});var sc=d.createElement('div');sc.className='mtSec';sc.innerHTML=L.map(function(r){return '<span>'+(r[0]?es(r[0])+': ':'')+es(r[1])+'</span>'}).join('');if(n.closest('.oItems'))n.appendChild(sc);else n.insertAdjacentElement('afterend',sc);
  var up=n.parentElement&&n.parentElement.querySelector('.up');if(up)up.textContent='1 iş'+(x.q?' · '+(+x.q).toLocaleString('tr-TR')+' '+(x.ba||'adet'):'');break}});
 d.querySelectorAll('a[href*="~"]').forEach(function(a){var h=a.getAttribute('href');if(/^\/|^tohumexpress-urun/.test(h))a.setAttribute('href',h.replace(/~[^?#"]*/,''))});
 d.querySelectorAll('.sug').forEach(function(g){g.classList.toggle('mtBos',!g.querySelector('a,img,button'))});d.querySelectorAll('.near').forEach(function(g){var ng=g.querySelector('.ng');g.classList.toggle('mtBos',!!ng&&!ng.children.length)})}
function urun(){var V=window.TE_BASKI;if(!V)return;d.body.classList.add('mtBaski');
 var sb=d.querySelector('.side-box dl');if(sb&&!sb.dataset.mt){sb.dataset.mt=1;var MK=(window.MT_KADEME||{})[V.s];[].forEach.call(sb.querySelectorAll('dt'),function(dt){var dd=dt.nextElementSibling,t=dt.textContent.trim();if(!dd)return;
  if(t==='Marka'&&/Örnek ürün/.test(dd.textContent)){dt.remove();dd.remove()}
  else if(t==='Fiyat'){if(MK&&MK[1]!=null){dd.textContent=MK[0].toLocaleString('tr-TR')+' adet için '+(window.mtTl?mtTl(MK[1]):MK[1])+"'den başlar"}else{dt.remove();dd.remove()}}})}
 var mi=d.querySelectorAll('.buy .minis>div');if(mi.length===2&&!mi[0].dataset.mt){mi[0].dataset.mt=1;mi[0].innerHTML='<b>Güvenli ödeme</b>3D Secure ile kart ve havale';mi[1].innerHTML='<b>Sorunuz mu var?</b>Dosya ve baskı desteği'}
 var bz=d.getElementById('benzer');if(bz){var n=bz.children.length;bz.classList.toggle('mtAz',n>0&&n<5&&innerWidth>860);bz.style.setProperty('--n',n)}
 var ab=d.querySelector('.blk.about > div'),ri=d.getElementById('rich');if(ab&&ri&&!d.querySelector('.mtTab')){var T=[['Ürün hakkında',null],['Sipariş süreci','<ol><li>Baskı tekniğini, ölçüyü, kâğıdı ve adedi seçin; fiyat ve kargo günü anında görünür.</li><li>Siparişinizi tamamlayıp ödemeyi yapın.</li><li>Baskı dosyanızı sipariş e-postasındaki bağlantıdan ya da Hesabım › Baskı işlerim bölümünden yükleyin; tasarım hizmeti seçtiyseniz tasarımınızı biz hazırlarız.</li><li>Dosyanız ölçü ve çözünürlük açısından kontrol edilir, onayınıza sunulur.</li><li>Onaydan sonra üretim başlar ve siparişiniz kargoya verilir.</li></ol>'],['Ödeme ve iade','<p>Kredi ve banka kartıyla (3D Secure) ya da havale/EFT ile ödeyebilirsiniz.</p><p>Size özel üretilen baskı ürünlerinde, Mesafeli Sözleşmeler Yönetmeliği gereği cayma hakkı kullanılamaz. Üretimden kaynaklanan bir sorunda koşullar <a href="/teslimat-ve-iade">Teslimat ve İade</a> sayfasında yer alır.</p>'],['Dosya hazırlama','<ul><li>Her kenardan 3 mm taşma payı bırakın.</li><li>Yazı ve önemli öğeleri kesim çizgisinden en az 3 mm içeride tutun.</li><li>Renk modu CMYK, çözünürlük en az 300 dpi olsun.</li><li>Yazı tiplerini eğriye çevirin ya da PDF içine gömün.</li></ul>'],['Sık sorulanlar','<details><summary>Tasarımım yoksa ne yapmalıyım?</summary><p>Seçeneklerde “Tasarım istiyorum”u işaretleyin; tasarımınızı hazırlayıp onayınıza sunarız.</p></details><details><summary>Dosyamı ne zaman yüklerim?</summary><p>Ödemeden sonra; sipariş e-postanızdaki bağlantıdan ya da Hesabım sayfasından.</p></details><details><summary>Listede olmayan adet ya da ölçü istiyorum.</summary><p><a href="/teklif-iste">Teklif isteyin</a>; size özel fiyat ve süre bildirelim.</p></details>']];
  var w=d.createElement('div');w.className='mtTab';w.innerHTML='<div role="tablist" aria-label="Ürün bilgileri">'+T.map(function(t,i){return '<button type="button" role="tab" id="mtT'+i+'" aria-controls="mtP'+i+'" aria-selected="'+(i?'false':'true')+'" tabindex="'+(i?-1:0)+'">'+t[0]+'</button>'}).join('')+'</div>'+T.map(function(t,i){return '<div role="tabpanel" id="mtP'+i+'" aria-labelledby="mtT'+i+'"'+(i?' hidden':'')+'>'+(t[1]||'')+'</div>'}).join('');
  ri.insertAdjacentElement('beforebegin',w);var p0=d.getElementById('mtP0');p0.appendChild(ri);var mb=d.getElementById('moreb');if(mb)p0.appendChild(mb);
  var sec=function(i){[].forEach.call(w.querySelectorAll('[role=tab]'),function(b,j){b.setAttribute('aria-selected',j===i);b.tabIndex=j===i?0:-1;d.getElementById('mtP'+j).hidden=j!==i})};
  w.addEventListener('click',function(e){var b=e.target.closest('[role=tab]');if(b)sec(+b.id.slice(3))});w.addEventListener('keydown',function(e){var b=e.target.closest('[role=tab]');if(!b)return;var i=+b.id.slice(3),n=T.length;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();i=(i+(e.key==='ArrowRight'?1:n-1))%n;sec(i);d.getElementById('mtT'+i).focus()}})}}
function kategori(){var q=new URLSearchParams(location.search),k=q.get('k'),qq=q.get('q');if(d.getElementById('kH')&&!k&&!qq){var c=d.getElementById('kC');if(c&&c.textContent!=='Tüm ürünler')c.textContent='Tüm ürünler'}
 if(!k){var fb=d.getElementById('fBox');if(fb)[].forEach.call(fb.children,function(g){var h=g.querySelector('b,h4,summary,.gh');if(h&&/^Alt kategori/.test(h.textContent.trim()))g.style.display='none'})}}
var t=0,calis=function(){clearTimeout(t);t=setTimeout(function(){try{sepet()}catch(e){}try{urun()}catch(e){}try{kategori()}catch(e){}},60)};
addEventListener('DOMContentLoaded',function(){calis();new MutationObserver(calis).observe(d.body,{childList:true,subtree:true})});
})();</script>"""

def donustur(h, f):
    # yazı tipi: başlıklar grotesk (Plus Jakarta Sans), gövde Inter
    h = h.replace('family=Fraunces:opsz,wght@9..144,600;9..144,700&', 'family=Plus+Jakarta+Sans:wght@600;700;800&').replace('Fraunces, Georgia, serif', '"Plus Jakarta Sans", Inter, system-ui, sans-serif')
    # logo: görsel yerine metin logo
    h = re.sub(r'<img[^>]*src="/tohumexpress-foto/ip-logo\.webp"[^>]*>', LOGO, h)
    h = h.replace('/tohumexpress-foto/favicon-', '/tohumexpress-foto/mt-favicon-')
    # kategori sayfası: tek "pompa" anahtarı yerine her kategori anahtarı çalışır; adres boşsa tüm ürünler
    if f in ('kategori', 'ana-sayfa'):
        h = re.sub(r"const KATL = \{ pompa: \[.*?\] \};",
                   "const KATL = new Proxy({ ara: ['Arama sonuçları', '', ''], sebze: ['Ürünler', '', ''] }, { get: (o, k) => o[k] || (typeof k === 'string' ? (window.MT_KAT && MT_KAT[k] ? [MT_KAT[k][0], MT_KAT[k][1], ''] : [k.charAt(0).toLocaleUpperCase('tr') + k.slice(1), '', '']) : undefined) });",
                   h, count=1, flags=re.S)
        h = h.replace("|| 'pompa'", "|| 'ara'").replace("? 'ara' : 'pompa')", "? 'ara' : 'ara')")
        h = h.replace("KK === 'ara' ? '“' + QQ + '” için sonuçlar' : bas", "KK === 'ara' ? (QQ ? '“' + QQ + '” için sonuçlar' : 'Tüm ürünler') : bas")
        h = h.replace("(KK === 'ara' ? '“' + QQ + '” araması' : bas)", "(KK === 'ara' ? (QQ ? '“' + QQ + '” araması' : 'Tüm ürünler') : bas)")
    h = h.replace('</head>', STIL + '<script>' + ORTAK_JS + '</script></head>', 1)
    # ürün sayfasında alt menü iki kez yer alıyor: yalnız ilki kalsın
    _tb = list(re.finditer(r'\n*<nav class="tabbar"[^>]*>(?:(?!</nav>).)*</nav>', h, flags=re.S))
    for _m in reversed(_tb[1:]): h = h[:_m.start()] + h[_m.end():]
    # telefon alt menüsü: Ana sayfa · Kategoriler · Teklif iste · Sepetim · Hesabım (tema düzenleyicisinde düzenlenebilir); alt bilgide de Teklif iste
    h = re.sub(r'<a href="/blog"><svg[^>]*>(?:(?!</svg>).)*</svg>Rehber</a>', '<a href="/teklif-iste" class="mt-tk2"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>Teklif iste</a>', h, count=1, flags=re.S)
    h = re.sub(r'(<nav class="tabbar"[^>]*>(?:(?!</nav>).)*<a href="/sepet">(?:(?!</a>).)*</a>)', lambda m: m.group(1) + '<a href="/hesabim"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>Hesabım</a>', h, count=1, flags=re.S)
    h = h.replace('<div><h4>Kurumsal</h4><ul>', '<div><h4>Kurumsal</h4><ul><li><a href="/teklif-iste">Teklif iste</a></li>', 1)
    if f == 'kategori': h = h.replace('</head>', '<script>window.MT_KAT=' + json.dumps(MT_KAT, ensure_ascii=False).replace('</', '<\\/') + ';</script>' + KAT_EK + '</head>', 1)
    if f == 'urun':
        h = h.replace('</head>', '<script>window.MT_KAT=' + json.dumps(MT_KAT, ensure_ascii=False).replace('</', '<\\/') + ';</script>' + URUN_EK + '</head>', 1)
        h = h.replace("KAT_C[s] ? KATN[KAT_C[s]] :", "KAT_C[s] ? (KATN[KAT_C[s]] || (window.MT_KAT && MT_KAT[KAT_C[s]] ? MT_KAT[KAT_C[s]][0] : 'Ürünler')) :")
        h = h.replace("KATK[kat]", "(KATK[kat] || (window.MT_KAT ? Object.keys(MT_KAT).find(function (k) { return MT_KAT[k][0] === kat; }) : '') || '')")
    h = h.replace('return t.length>0&&t.every(', 'return t.every(')  # boş aramada tüm ürünler
    h = h.replace('placeholder="Tohum, bitki ya da marka arayın: domates, lavanta, Arzuman…"', 'placeholder="Ne bastırmak istersiniz? Kartvizit, sticker, afiş…"')
    h = h.replace('href="/kategori?k=pompa"', 'href="/kategori"')
    h = h.replace("'?q='+encodeURIComponent(v):'?k=sebze')", "'?q='+encodeURIComponent(v):'')")
    h = h.replace('<div class="announce">', UB + '<div class="announce">', 1).replace('"logo": "/tohumexpress-foto/ip-logo.webp"', '"logo": "/tohumexpress-foto/mt-favicon-192.png"')
    if f == 'ana-sayfa':
        h = re.sub(r'<title>[^<]*</title>', '<title>' + AD_YER + ': Kartvizit, Broşür, Etiket ve Promosyon Baskı</title>', h, count=1)
        h = re.sub(r'(<meta name="description" content=")[^"]*(")', r'\1Kartvizit, broşür, etiket, afiş, bayrak, promosyon ve tekstil baskı: ölçü, malzeme ve adet seçin, fiyatı ve kargo gününü sipariş öncesi görün.\2', h, count=1)
    for x, y in HEX: h = h.replace(x, y).replace(x.upper(), y)
    h = h.replace('</head>', SON_CSS + SON_JS + '</head>', 1)
    BAS = {'sepet': 'Sepetim', 'odeme': 'Ödeme', 'hesabim': 'Hesabım', 'giris': 'Giriş yap', 'hakkimizda': 'Hakkımızda', 'iletisim': 'İletişim'}
    if f in BAS: h = re.sub(r'<title>[^<]*</title>', '<title>' + BAS[f] + ' · ' + AD_YER + '</title>', h, count=1)
    # gizli WhatsApp kısayolu (telefonda alt çubuk): matbaa temasında basılmaz; numara mağaza ayarından gelmediği sürece gerçek numaraya gitmesin
    h = re.sub(r'<a class="wa3"[^>]*>.*?</a>', '', h, flags=re.S)
    h = h.replace('Pompanızla birlikte sık tercih edilenler.', 'Bu ürünlerle birlikte sık tercih edilenler.').replace('Sepetim | İlaçlama Pompası', 'Sepetim · ' + AD_YER).replace('Ödeme | İlaçlama Pompası', 'Ödeme · ' + AD_YER)
    # pompa sitesinin "Hangi pompa size uygun?" rehber kutusu (iletişim/kurumsal sayfalar) matbaaya uygun içerikle
    h = re.sub(r'<div class="vurgu"><span class="ust-et">Rehber</span>.*?</div>', '<div class="vurgu"><span class="ust-et">Teklif</span><h3>Özel iş mi düşünüyorsunuz?</h3><p>Ölçü, malzeme ve adet bilgisini yazın; dosyanızı ekleyin. Fiyatlandırıp aynı gün teklif bağlantınızı gönderelim.</p><a href="/teklif-iste">Teklif iste →</a></div>', h, flags=re.S)
    for x, y in (('İlaçlama pompası', 'Baskı ürünü'), ('ilaçlama pompası', 'baskı ürünü'), ('İlaçlama Pompaları', 'Baskı ürünleri'), ('ilaçlama pompaları', 'baskı ürünleri'),
                 ('İlaçlama rehberi', 'Baskı rehberi'), ('İlaçlama Rehberi', 'Baskı Rehberi'), ('Pompaları incele', 'Ürünleri incele'), ('Pompa ara…', 'Ürün ara…')):
        h = h.replace(x, y)
    return h

def dosyalar():
    IP = _ip()
    IP.V = os.path.join(KOK, 'veri', 'matbaa'); IP.AD, IP.ALAN = AD_YER, ALAN_YER
    IP.KAT = GRUP; IP.ADRES = {a: LINK(a) for a, _, _ in GRUP}; IP.KATK = LINK
    IP.RENK = RENK; IP.METIN = METIN
    IP.menu_html = menu_html; IP.mobil_menu = mobil_menu; IP.ana_sayfa = ana_sayfa(IP); IP.gorseller = gorseller
    F = IP.dosyalar()
    out = {}
    for yol, v in F.items():
        if yol.endswith('.html'):
            if re.search(r'panel|eposta', yol): continue  # yönetim paneli ve e-posta şablonları temadan bağımsız
            f = yol.split('tohumexpress-', 1)[1][:-5]
            out[ON + yol] = [v[0], v[1], donustur(v[2], f)]
        elif yol.startswith('/tv-') or '/mt-' in yol:
            out[yol] = v
    # /matbaa-demo için örnek ürün YAPILARI (fiyat/görsel yok; tema-havuz.js demoYanit kullanır)
    p = os.path.join(KOK, 'veri', 'matbaa', 'urunler-ornek.json')
    if os.path.exists(p):
        AD2 = {b['slug']: b['ad'] for a in AGAC for b in a.get('alt', [])}
        L = json.load(open(p, encoding='utf-8')).get('urunler', [])
        for u in L:  # kategori sayfası: ana grup anahtarı ve alt kategori adı
            y = u.get('kategori_yolu') or []; u['kat'] = y[0] if y else ''; u['alt_ad'] = AD2.get(y[1], '') if len(y) > 1 else ''
        out[ON + '/ornek-urunler.json'] = ['application/json; charset=utf-8', 0, json.dumps(L, ensure_ascii=False)]
    return out

if __name__ == '__main__':
    F = dosyalar()
    if '--olc' in sys.argv:
        import gzip
        top = 0
        for k, v in sorted(F.items()):
            n = len(v[2].encode()); top += n; print(f'{n:>9}  {k}')
        print('toplam', top, 'sıkıştırılmış ~', len(gzip.compress(json.dumps(F).encode())))
