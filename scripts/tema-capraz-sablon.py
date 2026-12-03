#!/usr/bin/env python3
# Tema havuzu: çapraz şablon setleri. Tohum sitesinde "pompa" teması, Pompa sitesinde "tohum" teması.
# Sıfırdan yazılmaz: matbaa ve petshop gibi ilaclamapompasi yayın hattı (TE taslak sayfaları → İP dönüşümü) aynen çalıştırılır;
# bu betik yalnız siteye özgü parçaları (marka, menü, kategoriler, ana sayfa, arama, metinler) nötr yer tutuculara çevirir.
# Tema yalnız görünümü getirir: menü, kategori kartları, ana sayfa rafları ve arama çalışma anında sitenin KENDİ kategori ağacından
# (src/tohumexpress/tema-agac.js agacDoldur) ve kataloğundan (katalog-api.js temaVitrin → window.CANLI) dolar.
#
# Çıktı: { '/~<id>/tohumexpress-<sayfa>.html': [tür, 0, html], '/tv-*.js': … }   (id: 'pompa' | 'tohum')
#   'pompa' seti Tohum sitesinin paketine, 'tohum' seti Pompa sitesinin paketine eklenir.
#   Çapraz sette ip-* ve favicon-* görselleri ÜRETİLMEZ (tema-havuz.js yerelTema site kimliğini ip-logo.webp varlığından okur).
#
# İşaretçiler (agacDoldur doldurur): <!--TEMA_MENU--> <!--TEMA_MOBIL--> <!--TEMA_KAT_LI--> <!--TEMA_KATS--> <!--TEMA_HERO-->
#   <!--TEMA_KATKART--> <!--TEMA_SAYFA--> ; window.TEMA_KAT / TEMA_COK / TEMA_RAF betikleri <head> başına eklenir.
# Marka: "Firma Adı" ve tema-alan.invalid yer tutucuları çalışma anında markaDoldur ile doldurulur.
#
#   python3 scripts/tema-capraz-sablon.py --olc [pompa|tohum]   # sayfa boyutları
#   python3 scripts/tema-capraz-sablon.py --agac tohum|pompa     # o sitenin kategori ağacı (A verisi, JSON)
#   python3 scripts/tema-capraz-sablon.py --harita               # Tohum sitesi temel ürünlerinin kategori haritası (temaVitrin için)
import html as H, importlib.util, json, os, re, sys
from urllib.parse import quote

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALAN_YER = 'tema-alan.invalid'
AD_YER = 'Firma Adı'
SETLER = {'pompa': 'Teknik Ekipman', 'tohum': 'Tohum ve Bahçe'}  # tema adı (marka adı değil)
TE_AD = 'Tohum' + ' Express'  # İP hattı JS modüllerinde bitişik metni değiştirir; burada ayrık yazılır

def _ip(id):
    spec = importlib.util.spec_from_file_location('ip_capraz_' + id, os.path.join(KOK, 'scripts', 'ilaclamapompasi-yayinla.py'))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

def V(id): return os.path.join(KOK, 'veri', 'tema-' + id)

# ---------- işaretçiler: İP hattının menü/kategori üreten işlevleri yerine
def menu_html(): return '<!--TEMA_MENU-->'
def mobil_menu(): return '<div class="kl"><!--TEMA_MOBIL--></div>'

def ana_sayfa(id):
    def f(h):
        t = open(os.path.join(V(id), 'ana-sayfa.html'), encoding='utf-8').read()
        i = h.find('<main'); j = h.find('</main>')
        return h[:h.find('>', i) + 1] + t + h[j:]
    return f

# ---------- arama: İP arama penceresi, ürünler çalışma anında window.CANLI'dan, kategoriler window.TEMA_KAT'tan
ARAMA = r"""<style>
#ipAra{position:fixed;inset:0;z-index:9999;display:none;background:rgba(10,20,16,.45);backdrop-filter:blur(3px)}#ipAra.ac{display:block}
#ipAra .kt{max-width:720px;margin:70px auto 0;background:#fff;border-radius:20px;box-shadow:0 30px 70px rgba(0,0,0,.25);overflow:hidden}
#ipAra form{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--line,#e3e7e1)}#ipAra form svg{width:22px;height:22px;color:var(--g);flex:none}
#ipAra input{flex:1;min-width:0;border:0;outline:0;font:inherit;font-size:17px;padding:8px 2px;background:transparent}
#ipAra .kp{border:0;background:var(--g-s);color:var(--g-dd);border-radius:10px;width:44px;height:44px;font-size:20px;cursor:pointer;flex:none}
#ipAra .sn{max-height:min(60vh,520px);overflow:auto}#ipAra .sn a{display:flex;gap:14px;align-items:center;padding:10px 16px;text-decoration:none;color:inherit;border-bottom:1px solid #f0f2ef}
#ipAra .sn a:hover,#ipAra .sn a.se{background:var(--g-s)}#ipAra .sn img{width:54px;height:54px;object-fit:contain;background:#fff;border-radius:10px;border:1px solid #eef1ee;flex:none}
#ipAra .sn b{display:block;font-size:14.5px;font-weight:600;line-height:1.35}#ipAra .sn small{color:var(--muted);font-size:12.5px}
#ipAra .sn .fy{margin-left:auto;text-align:right;white-space:nowrap;font-weight:700;color:var(--g-dd)}#ipAra .sn .fy s{display:block;font-weight:400;font-size:12px;color:#98a2b3}
#ipAra .sn .yk{color:#b42318;font-weight:600;font-size:12.5px}#ipAra .ip{padding:14px 16px 16px}#ipAra .ip p{margin:0 0 10px;font-size:13px;color:var(--muted);font-weight:600}
#ipAra .ip div{display:flex;flex-wrap:wrap;gap:8px}#ipAra .ip a{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 13px;font-size:13.5px;color:var(--g-dd);text-decoration:none;min-height:36px;display:inline-flex;align-items:center}
#ipAra .hep{display:block;text-align:center;padding:13px;font-weight:700;color:var(--g);text-decoration:none;background:#f8faf8}#ipAra .yok{padding:22px 16px;color:var(--muted)}
@media (max-width:760px){#ipAra .kt{margin:0;border-radius:0;min-height:100%}#ipAra .sn{max-height:calc(100vh - 140px)}}
</style>
<div id="ipAra" role="dialog" aria-modal="true" aria-label="Ürün ara"><div class="kt">
 <form action="/kategori" role="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input name="q" type="search" placeholder="Ürün, marka ya da kategori ara" autocomplete="off" aria-label="Arama"><button class="kp" type="button" aria-label="Kapat">×</button></form>
 <div class="sn"></div>
</div></div>
<script>/* TEMA_ARAMA */(function(){
var A=document.getElementById('ipAra'),I=A.querySelector('input'),S=A.querySelector('.sn'),se=-1,U=null;
var n=function(s){return String(s||'').toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c').replace(/[^a-z0-9 ]+/g,' ')};
var gs=function(x){x=String(x||'');return !x?'':/^(https?:)?\//.test(x)?x:'/g/'+x};
function liste(){if(U)return U;var C=window.CANLI||{};U=Object.keys(C).filter(function(s){var c=C[s];return c&&c.ad&&c.aktif!==false&&!c.gizle}).map(function(s){var c=C[s];return{l:s,a:c.ad,m:c.marka||'',k:(c.alt||[]).join(' '),f:+c.fiyat||0,o:c.eski,s:c.stok==null||c.stok>0,g:gs(c.img)}});U.forEach(function(u){u.n=n(u.a+' '+u.m+' '+u.k)});return U}
var e=function(x){return String(x).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
var tl=function(x){return '₺'+Number(x).toLocaleString('tr-TR',{maximumFractionDigits:2})};
function bul(q){var t=n(q).split(' ').filter(Boolean);if(!t.length)return[];
 return liste().map(function(u){var p=0;for(var i=0;i<t.length;i++){var w=t[i];if(u.n.indexOf(w)>=0)p+=2;else if(w.length>3&&u.n.indexOf(w.slice(0,-1))>=0)p+=1;else return null}return[p+(u.s?1:0),u]}).filter(Boolean).sort(function(a,b){return b[0]-a[0]}).map(function(x){return x[1]})}
function satir(u){return '<a href="/'+e(u.l)+'">'+(u.g?'<img src="'+e(u.g)+'" alt="" loading="lazy">':'')+'<span><b>'+e(u.a)+'</b><small>'+e(u.m)+'</small>'+(u.s?'':' <span class="yk">· Stokta yok</span>')+'</span><span class="fy">'+(u.f?tl(u.f):'')+(u.o&&u.o>u.f?'<s>'+tl(u.o)+'</s>':'')+'</span></a>'}
function bos(){var K=window.TEMA_KAT||{},L=Object.keys(K).map(function(k){return[K[k][0],K[k][3]||'/kategori?k='+k]});S.innerHTML=L.length?'<div class="ip"><p>Kategoriler</p><div>'+L.map(function(k){return'<a href="'+e(k[1])+'">'+e(k[0])+'</a>'}).join('')+'</div></div>':''}
function goster(){var q=I.value.trim();se=-1;if(!q)return bos();var R=bul(q);
 S.innerHTML=R.length?R.slice(0,8).map(satir).join('')+(R.length>8?'<a class="hep" href="/kategori?q='+encodeURIComponent(q)+'">Tüm sonuçları gör ('+R.length+')</a>':''):'<div class="yok">“'+e(q)+'” için ürün bulunamadı. Farklı bir kelime deneyin.</div>'}
I.addEventListener('input',goster);
I.addEventListener('keydown',function(ev){var L=S.querySelectorAll('a:not(.hep)');if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();se=Math.max(-1,Math.min(L.length-1,se+(ev.key==='ArrowDown'?1:-1)));L.forEach(function(a,i){a.classList.toggle('se',i===se)})}else if(ev.key==='Enter'&&se>=0&&L[se]){ev.preventDefault();location.href=L[se].href}else if(ev.key==='Escape')kapat()});
A.querySelector('form').addEventListener('submit',function(ev){if(!I.value.trim()){ev.preventDefault();I.focus()}});
function kapat(){A.classList.remove('ac');document.documentElement.style.overflow=''}
A.querySelector('.kp').onclick=kapat;A.addEventListener('click',function(ev){if(ev.target===A)kapat()});
window.UrunArama={open:function(){A.classList.add('ac');document.documentElement.style.overflow='hidden';goster();setTimeout(function(){I.focus()},30)}};
document.addEventListener('keydown',function(ev){if(ev.key==='/'&&!/input|textarea|select/i.test((document.activeElement||{}).tagName||'')){ev.preventDefault();UrunArama.open()}});
})();</script>"""
ESLES = ("<script>window.ipEsles=function(m,q){var n=function(s){return String(s||'').toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c').replace(/[^a-z0-9 ]+/g,' ')};"
         "var x=n(m),t=n(q).split(' ').filter(Boolean);return t.every(function(w){return x.indexOf(w)>=0||(w.length>3&&x.indexOf(w.slice(0,-1))>=0)})};</script>")
def arama_ekle(h):
    h = re.sub(r'<!-- URUNBUL --><script src="/urunbul/kopru\.js"></script><script src="/urunbul/pm-search\.js"[^>]*></script>', '', h)
    h = h.replace("KK === 'ara' ? nrm(URUN[s][0] + ' ' + URUN[s][1]).includes(nrm(QQ))", "KK === 'ara' ? ipEsles(URUN[s][0] + ' ' + URUN[s][1] + ' ' + ((typeof ALTM !== 'undefined' && ALTM[s]) || []).join(' '), QQ)")
    h = h.replace('</head>', ESLES + '</head>', 1)
    return h.replace('</body>', ARAMA + '</body>', 1) if 'class="ara-ac"' in h else h

# ---------- metinler: TE'ye özgü (ekim/tohum) metinler nötr karşılıklarıyla (her iki sette; Pompa sitesinde TE metni kalmaz)
METIN = [
    ('Her tohumda ekim zamanı, derinlik ve çimlenme bilgisi', 'Her üründe özellik, seçenek ve kullanım bilgisi'),
    ('Ekim zamanı geldiğinde haber verelim', 'Yeni ürünlerden haberdar olun'),
    ('Ayda bir e-posta: o ay ne ekilir, yeni gelen tohumlar.', 'Ayda en fazla bir e-posta: yeni ürünler ve duyurular.'),
    ('Abone olarak ekim hatırlatmaları ve yeni ürünlerle', 'Abone olarak duyurular ve yeni ürünlerle'),
    ('Sebze, çiçek, çim, aromatik ve ata tohumları; fide toprağı ve doğal gübreler. Her tohumda ekim bilgisiyle.', 'Kategorilere göz atın; her ürünün özellikleri ve seçenekleri kendi sayfasında.'),
    ('<b>Bize sorun</b> ekim ve bakım', '<b>Bize sorun</b> ürün ve kullanım'), ('Ekim rehberi ve ürün detayları ↓', 'Ürün bilgisi ve detaylar ↓'),
    ('Bu ay ekebileceğiniz tohumlara göz atın.', 'Ürünlerimize göz atın.'), ('Bu ay ne ekilir? →', 'Ürünleri incele →'),
    ('Ekim zamanı hatırlatmaları ve yeni tohumlardan e-posta ile haberdar olmak istiyorum.', 'Duyurular ve yeni ürünlerden e-posta ile haberdar olmak istiyorum.'),
    ('Tohumlarınız, siparişleriniz ve ekim takviminiz tek yerde.', 'Siparişleriniz, adresleriniz ve favorileriniz tek yerde.'),
    ('Aldığınız tohumların ekim zamanı gelince hatırlatalım', 'Siparişinizin durumunu adım adım takip edin'),
    ('Sipariş, ürün ve ekim konusundaki', 'Sipariş ve ürün konusundaki'), ('Ürün ve ekim sorusu', 'Ürün sorusu'),
    ('Ekim ve yetiştirme rehberi →', 'Rehber →'), ('Tüm tohumlar →', 'Tüm ürünler →'), ('Ekim ve yetiştirme rehberi', 'Rehber'),
    ('Ne zaman ne ekilir, fide nasıl yetiştirilir, sebze yatağı nasıl kurulur: tohumdan hasada uygulamalı bilgiler.', 'Ürün seçimi, kullanım ve bakım üzerine uygulamalı bilgiler.'),
    ('>Ekim rehberi<', '>Rehber<'), (' | Sebze, Çiçek ve Ata Tohumları', ''),
]
# İP hattının pompa sitesine yazdığı metinlerin nötr karşılıkları (donustur sonunda)
NOTR = [('Pompanızla birlikte sık tercih edilenler.', 'Bu ürünlerle birlikte sık tercih edilenler.'), ('Sepetim | İlaçlama Pompası', 'Sepetim · ' + AD_YER), ('Ödeme | İlaçlama Pompası', 'Ödeme · ' + AD_YER),
        ('placeholder="Pompa ara…"', 'placeholder="Ürün ara…"'), ('Pompa ara…', 'Ürün ara…'), ('📖 İlaçlama rehberi', '📖 Rehber'), ('İlaçlama Rehberi', 'Rehber'), ('İlaçlama rehberi', 'Rehber'),
        ('Pompaları incele', 'Ürünleri incele'), ('Tüm ilaçlama pompaları', 'Tüm ürünler'), ('Tüm pompalar', 'Tüm ürünler')]

# TE taslağından İP hattına geçip kalan TE'ye özgü durağan metinler (başlık, açıklama, arama ipucu, hesabım ekim bölümleri): nötr
TE_NOTR = [
    ('placeholder="Tohum, bitki ya da marka arayın: domates, lavanta, Arzuman…"', 'placeholder="Ürün ya da marka arayın…"'),
    ('content="Sebze, çiçek, çim, aromatik ve ata tohumları; her tohumun ne zaman ve nasıl ekileceği bilgisiyle."', 'content="' + AD_YER + ' çevrim içi mağazası."'),
    ('content="Ne zaman ne ekilir, tohum nasıl çimlendirilir, sebze yatağı nasıl kurulur: ' + AD_YER + ' ekim ve yetiştirme rehberi."', 'content="Ürün seçimi, kullanım ve bakım üzerine yazılar: ' + AD_YER + ' rehberi."'),
    ('content="' + AD_YER + ' kimdir, neler sunar: tohum, fide, toprak, gübre, bahçe yatağı ve saksılar."', 'content="' + AD_YER + ' hakkında: kim olduğumuz ve neler sunduğumuz."'),
    ('<span>tohumun ekim zamanı</span>', '<span>hatırlatma</span>'), ('Tohumlarım ve ekim takvimim', 'Hatırlatmalar'), ('Ekim zamanı gelen tohumlarınız', 'Hatırlatmalar'),
    ('Ekim takvimim →', 'Tümü →'), ('Aldığınız tohumlar ve ne zaman ekileceği.', ''), ('Ekim, bakım ya da siparişiniz hakkında bize yazın.', 'Ürün ya da siparişiniz hakkında bize yazın.'),
    ('Ekim zamanı yaklaşan tohumlarınız için e-posta hatırlatması almak istiyorsanız açık bırakın.', 'E-posta hatırlatması almak istiyorsanız açık bırakın.'),
    ('Aldığınız tohumların ekim zamanı geldiğinde', 'Hatırlatma e-postaları'), ('Ekim zamanı hatırlatmaları ve yeni ürünlerden', 'Duyurular ve yeni ürünlerden'),
    ('Ekim zamanı hatırlatmaları', 'E-posta hatırlatmaları'), ('Ekim hatırlatmaları', 'Hatırlatmalar'),
    ('Yorumunuz, tohum seçen diğer müşterilere', 'Yorumunuz, diğer müşterilere'), ('placeholder="Çimlenme nasıldı? Fideler nasıl gelişti?"', 'placeholder="Ürünü nasıl kullandınız, sonuçtan memnun kaldınız mı?"'),
    ('<a href="/">Bu ay ne ekilir?</a>', '<a href="/">Ana sayfaya dön</a>'), ('“Bu ay ne ekilir?” bülteni ve yeni ürünler', 'Duyurular ve yeni ürünler'), ('<span id="kC">Topraklar</span>', '<span id="kC">Tüm ürünler</span>'),
]
HESAP_GIZ = '<style>a[href="#tohumlar"],a[data-k="tohumlar"],#s-tohumlar,.bx:has(#uEkOzet),.nrow:has(#uHat2){display:none!important}</style>'  # ekim takvimi (TE'ye özgü, veri çapraz sette boş)

LOGO = '<span class="mtLogo"><b data-marka>' + AD_YER + '</b><i>LOGO</i></span>'  # markaDoldur mağaza logosunu ya da adını koyar
def stil(id):
    bf = 'Fraunces, Georgia, serif' if id == 'tohum' else 'Inter, system-ui, sans-serif'
    return ('<style id="tmStil">'
            '.mtLogo{display:inline-flex;align-items:center;gap:8px;height:100%;white-space:nowrap}'
            '.mtLogo b{font-family:' + bf + ';font-weight:800;font-size:22px;letter-spacing:-.01em;color:var(--g-dd)}'
            '.mtLogo i{font-style:normal;font-size:10.5px;font-weight:800;letter-spacing:.08em;color:#fff;background:var(--g);border-radius:6px;padding:3px 6px}'
            'header.top .logo{width:auto!important;min-width:150px;display:flex;align-items:center}footer .flogo{display:inline-flex!important;align-items:center;width:auto!important;background:#fff;border-radius:14px;padding:10px 14px}'
            '.facts,.yearbar,.upsell,.tpBar,.tpO,.tpP,.teSy{display:none!important}'  # ekim/toprak bilgi kutuları (TE'ye özgü) gizli
            '.kl a:not(:has(img)),.kl summary:not(:has(img)){min-height:48px;display:flex;align-items:center}'
            '@media (max-width:860px){.mtLogo b{font-size:18px}}'
            '</style>')

# yeşil (TE) palet: İP hattının giriş sayfasına yazdığı lacivert geçiş yeşile döner
GIRIS_IP = 'linear-gradient(150deg,#0b2545 0%,#13406f 55%,#1d5c96 100%)'
GIRIS_TE = 'linear-gradient(150deg,#0a2e16 0%,#0f4220 55%,#1d6b34 100%)'

def donustur(h, f, id):
    h = re.sub(r'<img[^>]*src="/tohumexpress-foto/ip-logo\.webp"[^>]*>', LOGO, h)
    h = h.replace('"logo": "/tohumexpress-foto/ip-logo.webp"', '"logo": "/tohumexpress-foto/favicon-192.png"').replace('/tohumexpress-foto/ip-logo.webp', '/tohumexpress-foto/favicon-192.png')
    # kategori sayfası: tek "pompa" anahtarı yerine sitenin her kategori anahtarı (window.TEMA_KAT); adres boşsa tüm ürünler
    if f in ('kategori', 'ana-sayfa'):
        h = re.sub(r"const KATL = \{ pompa: \[.*?\] \};",
                   "const KATL = new Proxy({ ara: ['Arama sonuçları', '', ''] }, { get: (o, k) => o[k] || (typeof k === 'string' ? (window.TEMA_KAT && TEMA_KAT[k] ? [TEMA_KAT[k][0], TEMA_KAT[k][1], ''] : [k.charAt(0).toLocaleUpperCase('tr') + k.slice(1), '', '']) : undefined) });",
                   h, count=1, flags=re.S)
        h = h.replace("|| 'pompa'", "|| 'ara'").replace("? 'ara' : 'pompa')", "? 'ara' : 'ara')")
        h = h.replace("KK === 'ara' ? '“' + QQ + '” için sonuçlar' : bas", "KK === 'ara' ? (QQ ? '“' + QQ + '” için sonuçlar' : 'Tüm ürünler') : bas")
        h = h.replace("(KK === 'ara' ? '“' + QQ + '” araması' : bas)", "(KK === 'ara' ? (QQ ? '“' + QQ + '” araması' : 'Tüm ürünler') : bas)")
    if f == 'urun':
        h = h.replace("KAT_C[s] ? KATN[KAT_C[s]] :", "KAT_C[s] ? (KATN[KAT_C[s]] || (window.TEMA_KAT && TEMA_KAT[KAT_C[s]] ? TEMA_KAT[KAT_C[s]][0] : 'Ürünler')) :")
        h = h.replace("KATK[kat]", "(KATK[kat] || (window.TEMA_KAT ? Object.keys(TEMA_KAT).find(function (k) { return TEMA_KAT[k][0] === kat; }) : '') || '')")
        h = h.replace(", pompa: 'İlaçlama Pompaları' }", ' }').replace(", 'İlaçlama Pompaları': 'pompa' }", ' }')  # İP'nin tek kategorisi; adlar TEMA_KAT'tan
    # İP'nin kendi adresli alt kategori çözücüsü (__ipq): çapraz sette yok, kategori sayfası adresi olduğu gibi okur
    h = re.sub(r'<script>function __ipq\(\)\{.*?</script>', '', h, count=1, flags=re.S).replace('new URLSearchParams(__ipq())', 'new URLSearchParams(location.search)')
    h = h.replace('return t.length>0&&t.every(', 'return t.every(')  # boş aramada tüm ürünler
    h = h.replace('href="/kategori?k=pompa"', 'href="/kategori"').replace("'?q='+encodeURIComponent(v):'?k=sebze')", "'?q='+encodeURIComponent(v):'')")
    # alt bilgi ve gizli kategori çubuğu: sitenin kendi kategorileri
    h = re.sub(r'<div><h4>Kategoriler</h4><ul>.*?</ul></div>', '<div><h4>Kategoriler</h4><ul><!--TEMA_KAT_LI--></ul></div>', h, count=1, flags=re.S)
    h = re.sub(r'(<nav class="cats wrap" aria-label="Kategoriler"><ul>).*?(</ul>)', r'\1<!--TEMA_KAT_LI-->\2', h, count=1, flags=re.S)
    h = re.sub(r'<div class="kats">.*?</div>', '<div class="kats"><!--TEMA_KATS--></div>', h, count=1, flags=re.S)
    # pompa sitesinin "Hangi pompa size uygun?" rehber kutusu (iletişim/kurumsal sayfalar): nötr
    h = re.sub(r'<div class="vurgu"><span class="ust-et">Rehber</span>.*?</div>', '<div class="vurgu"><span class="ust-et">Rehber</span><h3>Sorunuz mu var?</h3><p>Ürün seçimi ve kullanımı üzerine yazılarımıza göz atın ya da bize yazın.</p><a href="/blog">Rehbere git →</a></div>', h, flags=re.S)
    if f == 'ana-sayfa':
        h = re.sub(r'<title>[^<]*</title>', '<title>' + AD_YER + '</title>', h, count=1)
        h = re.sub(r'(<meta name="description" content=")[^"]*(")', r'\1' + AD_YER + ' çevrim içi mağazası: kategorilere göz atın, ürün özelliklerini ve seçeneklerini inceleyin.\2', h, count=1)
    BAS = {'sepet': 'Sepetim', 'odeme': 'Ödeme', 'hesabim': 'Hesabım', 'giris': 'Giriş yap', 'hakkimizda': 'Hakkımızda', 'iletisim': 'İletişim'}
    if f in BAS: h = re.sub(r'<title>[^<]*</title>', '<title>' + BAS[f] + ' · ' + AD_YER + '</title>', h, count=1)
    for x, y in NOTR + TE_NOTR: h = h.replace(x, y)
    if f == 'hesabim': h = h.replace('</head>', HESAP_GIZ + '</head>', 1)
    if f == 'kategori':  # durağan varsayılan başlık (sayfa betiği kategoriye göre yazar)
        h = re.sub(r'<title>[^<]*</title>', '<title>Tüm ürünler | ' + ALAN_YER + '</title>', h, count=1)
        h = re.sub(r'(<meta name="description" content=")[^"]*(")', r'\1' + AD_YER + ' ürünleri: kategoriye göre listeleyin, özelliklere göre filtreleyin.\2', h, count=1)
        h = re.sub(r'<h1 id="kH">[^<]*</h1><p id="kP">[^<]*</p>', '<h1 id="kH">Tüm ürünler</h1><p id="kP"></p>', h)
    if f == 'urun':  # durağan örnek ürün başlığı (sunucu ve sayfa betiği açık ürünle yazar)
        h = re.sub(r'<title>[^<]*</title>', '<title>Ürün | ' + ALAN_YER + '</title>', h, count=1)
        h = re.sub(r'(<meta name="description" content=")[^"]*(")', r'\1' + AD_YER + ' ürün sayfası.\2', h, count=1)
    h = re.sub(r'<a class="wa3"[^>]*>.*?</a>', '', h, flags=re.S)  # gizli WhatsApp kısayolu: numara mağaza ayarından gelmediği sürece basılmaz
    if id == 'tohum': h = h.replace(GIRIS_IP, GIRIS_TE)
    h = h.replace('</head>', stil(id) + '</head>', 1)
    return h

def dosyalar(id):
    assert id in SETLER, id
    IP = _ip(id)
    IP.V = V(id); IP.AD, IP.ALAN = AD_YER, ALAN_YER
    IP.KAT = [('Kategori', 'kategori', '')]; IP.ADRES = {}; IP.KATK = lambda a: '/kategori'  # tek yer tutucu; sayfalarda işaretçilerle değişir
    IP.METIN = METIN
    if id == 'tohum': IP.RENK = {}  # TE'nin yeşil paleti (sayfalar TE taslağından gelir)
    IP.menu_html = menu_html; IP.mobil_menu = mobil_menu; IP.ana_sayfa = ana_sayfa(id)
    IP.gorseller = lambda out: None  # ip-*, favicon-* üretilmez
    IP.arama_ekle = arama_ekle
    F = IP.dosyalar()
    out, on = {}, '/~' + id
    for yol, v in F.items():
        if yol.endswith('.html'):
            if re.search(r'panel|eposta', yol): continue  # yönetim paneli ve e-posta şablonları temadan bağımsız
            f = yol.split('tohumexpress-', 1)[1][:-5]
            out[on + yol] = [v[0], v[1], donustur(v[2], f, id)]
        elif yol.startswith('/tv-'):
            out[yol] = v
    return out

# ---------- sitenin kendi kategori ağacı (A verisi; yayın betikleri F['@agac'] olarak pakete koyar)
def _te():
    spec = importlib.util.spec_from_file_location('te_capraz', os.path.join(KOK, 'scripts', 'tohumexpress-taslak-yayinla.py'))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

def _sabit(h, ad):
    m = re.search(r'\b' + ad + r'\s*=\s*(?=[{\[])', h)
    return json.JSONDecoder().raw_decode(h, m.end())[0] if m else {}

TE_SIRA = ['fide', 'sebze', 'ata', 'aroma', 'cicek', 'cim', 'meyve', 'set', 'toprak', 'gubre', 'yatak', 'saksi', 'ekipman', 'hasere']
TE_AD_EK = {'toprak': 'Topraklar', 'gubre': 'Gübreler', 'ekipman': 'Bahçe Ekipmanları', 'hasere': 'Halk Sağlığı Ürünleri'}

def te_kat_harita():
    """Tohum sitesi temel ürünleri (BASE.urun) → [kategori, [alt kategori]]: sayfalardaki katOf2 ile aynı kural (YS_KAT, FDALT, PA, ad kalıpları)."""
    TE = _te(); h = open(os.path.join(TE.TASLAK, 'tohumexpress-kategori.html'), encoding='utf-8').read()
    FD, PA, YS = _sabit(h, 'FDALT'), _sabit(h, 'PA'), _sabit(h, 'YS_KAT')
    def kat(s):
        if s in YS: return YS[s]
        if s in FD: return 'fide'
        if s in PA: return PA[s].get('ana') or 'toprak'
        for k, r in (('set', r'ayi-sebze'), ('ata', r'ata-tohumu'), ('cim', r'cim|yonca|ucgul'), ('cicek', r'cicek|lavanta|kadife|karagoz|menekse|nergis|papatya|petunya|karanfil|zinya|gazanya|sebboy|gelincik'),
                     ('meyve', r'cilek'), ('aroma', r'biberiye|nane|reyhan|feslegen|kekik|tarhun|maydanoz|dereotu|dere-otu|tere|roka')):
            if re.search(r, s): return k
        return 'sebze'
    out = {}
    for s in TE.temel()['urun']:
        alt = FD.get(s) or (PA.get(s) or {}).get('alt')
        out[s] = [kat(s), [alt] if alt else []]
    return out

def te_agac():
    TE = _te(); h = open(os.path.join(TE.TASLAK, 'tohumexpress-kategori.html'), encoding='utf-8').read()
    KL = dict((k, (a, b)) for k, a, b in re.findall(r"(\w+): \['([^']*)', '((?:[^'\\]|\\.)*)', '[^']*'\]", re.search(r'const KATL = \{.*?\};', h, re.S).group(0)))
    FD, PA, YS = _sabit(h, 'FDALT'), _sabit(h, 'PA'), _sabit(h, 'YS_KAT')
    alt = {k: [] for k in TE_SIRA}
    for s, a in FD.items():
        k = YS.get(s, 'fide')
        if a not in alt[k]: alt[k].append(a)
    for s, x in PA.items():
        k, a = x.get('ana') or 'toprak', x.get('alt')
        if a and a not in alt.setdefault(k, []): alt[k].append(a)
    for _, k, a in TE.EKIPMAN_MENU:
        if a and a not in alt[k]: alt[k].append(a)
    foto = os.path.join(TE.TASLAK, 'tohumexpress-foto')
    kat = []
    for k in TE_SIRA:
        ad, kisa = KL.get(k, (TE_AD_EK.get(k, k), ''))
        L = '/kategori?k=' + k
        kat.append({'k': k, 'ad': ad, 'kisa': kisa, 'img': '/tohumexpress-foto/kat-' + k + '.webp' if os.path.exists(os.path.join(foto, 'kat-' + k + '.webp')) else '',
                    'link': L, 'alt': [{'ad': a, 'link': L + '&alt=' + quote(a)} for a in alt.get(k, [])]})
    hero = ['/tohumexpress-foto/hero-' + x + '.webp' for x in ('tohum', 'fide', 'hasat') if os.path.exists(os.path.join(foto, 'hero-' + x + '.webp'))]
    return {'kat': kat, 'hero': hero}

def ip_agac():
    IP = _ip('agac'); KM = {}
    p = os.path.join(IP.V, 'kategori-metin.json')
    if os.path.exists(p): KM = json.load(open(p, encoding='utf-8')).get('pompa', {})
    alt = [{'ad': a, 'link': IP.ADRES.get(a) or IP.KATK(a), 'kisa': kisa, 'img': '/tohumexpress-foto/ip-k-' + s + '.webp'} for a, s, kisa in IP.KAT]
    return {'kat': [{'k': 'pompa', 'ad': 'İlaçlama Pompaları', 'kisa': 'Manuel, akülü ve el tipi ilaçlama pompaları ile yedek parçaları.', 'img': '/tohumexpress-foto/ip-tum.webp', 'link': '/kategori?k=pompa', 'alt': alt}],
            'hero': ['/tohumexpress-foto/ip-hero-1.webp', '/tohumexpress-foto/ip-hero-2.webp', '/tohumexpress-foto/ip-hero-3.webp'],
            'cok': []}

def agac_verisi(site): return te_agac() if site == 'tohum' else ip_agac()

if __name__ == '__main__':
    a = sys.argv[1:]
    if '--agac' in a: print(json.dumps(agac_verisi(a[a.index('--agac') + 1]), ensure_ascii=False, indent=1)); sys.exit()
    if '--harita' in a: print(json.dumps(te_kat_harita(), ensure_ascii=False)); sys.exit()
    if '--olc' in a:
        import gzip
        for id in [x for x in a if x in SETLER] or list(SETLER):
            F = dosyalar(id); top = 0
            for k, v in sorted(F.items()):
                n = len(v[2].encode()); top += n; print(f'{n:>9}  {k}')
            print(id, 'toplam', top, 'sıkıştırılmış ~', len(gzip.compress(json.dumps(F).encode())))
