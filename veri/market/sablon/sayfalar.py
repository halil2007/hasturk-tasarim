# Market teması: ürün, sepet, ödeme, hesabım ve giriş sayfalarına özgü dönüşümler (scripts/market-sablon.py > donustur sonunda çağrılır).
# Ortak hattan (TE → İP → Market) gelen tohum/ekim içerikli örnek metinler nötr iskelete iner; görünen düzen market.js ve market-urun.js ile kurulur.
# Tohum Express ve ilaclamapompasi sayfalarına dokunmaz; yalnız /~market/ kopyası değişir.
import re

YER = '/tohumexpress-foto/mk-yer.webp'

def _d(h, a, b, n=1, ad=''):
    if a not in h: raise SystemExit('market sayfalar: beklenen parça yok (' + (ad or a[:60]) + ')')
    return h.replace(a, b, n)

def _r(h, desen, yeni, ad, bayrak=0):
    h2, n = re.subn(desen, yeni, h, count=1, flags=bayrak)
    if not n: raise SystemExit('market sayfalar: beklenen parça yok (' + ad + ')')
    return h2

# ---------- ürün sayfası ----------
# Ortak ürün betiği (galeri, yorumlar, yapılandırılmış veri, stok uyarısı) kimliklerini bulsun diye eski düzen gizli kapta kalır; içindeki örnek tohum metni boşaltılır.
# Görünen düzen: <section id="mkUrun"> (sunucu demo için doldurur: tema-havuz.js > marketDemoYanit; canlı mağazada market.js çizer).
def urun(h):
    h = _r(h, r'<title>[^<]*</title>', '<title>Ürün | Firma Adı</title>', 'title')
    h = _r(h, r'(<meta name="description" content=")[^"]*(")', r'\g<1>Ürün bilgisi: içindekiler, besin değerleri, kullanım, fiyat ve teslimat.\g<2>', 'meta')
    h = _r(h, r'(<nav class="crumb"[^>]*>)[\s\S]*?(</nav>)', r'\g<1><a href="/">Ana sayfa</a>\g<2>', 'crumb')
    h = _r(h, r'<img id="mainImg" src="[^"]*" alt="[^"]*">', '<img id="mainImg" src="' + YER + '" alt="">', 'mainImg')
    h = _r(h, r'(<span class="cnt2" id="imgCnt">)[^<]*(</span>)', r'\g<1>1 / 1\g<2>', 'imgCnt')
    h = _r(h, r'(<div class="info">\s*)<a class="brand" href="[^"]*">[^<]*</a>', r'\g<1><a class="brand" href="/kategori"></a>', 'brand')
    h = _r(h, r'(<div class="info">[\s\S]*?<h1 class="serif">)[^<]*(</h1>)', r'\g<1>\g<2>', 'h1')
    h = _r(h, r'<p class="sub">[^<]*</p>', '<p class="sub"></p>', 'sub')
    h = _r(h, r'<div class="price">[^<]*<small>', '<div class="price"><small>', 'price')
    h = _r(h, r'<div class="upsell"(?: hidden)?>(?:</div>|[\s\S]*?</a></div>)', '<div class="upsell" hidden></div>', 'upsell')  # öneri kutusu betikle dolar; uygun öneri yoksa gizli kalır
    h = _r(h, r'<div class="minis">[\s\S]*?</div></div>', '<div class="minis"><div></div><div></div></div>', 'minis')
    h = _r(h, r'(<div class="facts">)[\s\S]*?(</div>\s*<div class="yearbar">)', r'\g<1><div><small></small><b></b></div><div><small></small><b></b></div><div><small></small><b></b></div>\g<2>', 'facts')
    h = _r(h, r'(<div class="yearbar">\s*<div class="lb">)[\s\S]*?(</div>\s*<div class="yb")', r'\g<1><span></span><span></span>\g<2>', 'yearbar')
    h = _r(h, r'<section class="blk" id="ekim">[\s\S]*?</section>', '<section class="blk" id="ekim"><div class="grow"><span class="eyb"></span><h2 class="serif"></h2><p></p><div class="tl"></div><div class="spec"></div><p class="src"></p></div></section>', 'ekim')
    h = _r(h, r'(<h2 class="serif t">)[^<]*(</h2>)', r'\g<1>\g<2>', 'about h2')
    h = _r(h, r'(<div class="rich clamp" id="rich">)[\s\S]*?(</div>\s*<button[^>]*id="moreb")', r'\g<1>\g<2>', 'rich')
    h = _r(h, r'(<aside class="side-box">\s*<h3>)[^<]*(</h3>\s*<dl>)[\s\S]*?(</dl>)\s*<a class="btn sec" href="[^"]*">[^<]*</a>', r'\g<1>\g<2><dt></dt><dd></dd>\g<3><a class="btn sec" href="/kategori"></a>', 'side-box')
    h = _r(h, r'(<span class="eyb">)Birlikte iyi gider(</span><h2 class="serif">)[^<]*(</h2>)', r'\g<1>\g<2>\g<3>', 'birlikte')
    h = _r(h, r'(<div class="head"><div><h2 class="serif">)Diğer [^<]*(</h2><p>)[^<]*(</p>)', r'\g<1>\g<2>\g<3>', 'benzer')
    h = _r(h, r'<section class="blk faq">[\s\S]*?</section>', '<section class="blk faq"></section>', 'faq')
    h = _r(h, r'(<div class="stickybuy"><b>)[^<]*(</b>)', r'\g<1>\g<2>', 'stickybuy')
    h = _r(h, r'let IM = \[[^\]]*\];', 'let IM = ["' + YER + '"];', 'IM')
    h = _r(h, r'let FIYAT_U = [0-9.]+;', 'let FIYAT_U = 0;', 'FIYAT_U')
    # market reyonları (CANLI.kat: meyve-sebze, temizlik…) ortak KATN sözlüğünde yok; ad boş kalınca ürün betiği yarıda kesiliyordu
    h = _d(h, "KAT_C[s] ? KATN[KAT_C[s]] : KATAD_(s);", "KAT_C[s] ? (KATN[KAT_C[s]] || 'Ürünler') : KATAD_(s);", ad='KATAD')
    # görünen düzen: market ürün alanı; eski düzen gizli
    i = h.find('<main'); j = h.find('>', i) + 1; k = h.find('</main>')
    h = h[:j] + '<section class="mkUr" id="mkUrun" aria-label="Ürün"></section><div hidden aria-hidden="true" class="mkEski">' + h[j:k] + '</div>' + h[k:]
    h = h.replace('class="stickybuy"', 'class="stickybuy" hidden', 1)
    gor = re.sub(r'<(script|style)[\s\S]*?</\1>|<!--[\s\S]*?-->', '', h)
    W = r'Domates|domates|Altınvadi|[Tt]ohum|[Ee]kim (?:zamanı|takvimi|bilgi)|[Çç]imlenme|\b[Ff]ide|[Hh]asat|[Tt]oprağ|[Pp]ompa'
    kal = [x.strip()[:80] for x in re.findall(r'>([^<]+)<', gor) + re.findall(r'(?:alt|title|content|placeholder|aria-label)="([^"]*)"', gor) if re.search(W, x)]
    if kal: raise SystemExit('market sayfalar: ürün sayfasında örnek tohum/pompa metni kaldı: ' + ' | '.join(kal[:5]))
    return h

# ---------- sepet ----------
def sepet(h):
    h = _r(h, r'<div class="steps2">[\s\S]*?</div>', '<div class="steps2"><b>1 Sepet</b><i>→</i><span>2 Adres ve teslimat</span><i>→</i><span>3 Ödeme</span></div>', 'steps2')
    return h

# ---------- ödeme: 4. adım "Teslimat" (gün/saat aralığı ve eksik ürün tercihi siparişin notuna yazılır) ----------
def odeme(h):
    h = _d(h, '<div class="sh"><span class="n">4</span><h2>Kargo</h2>', '<div class="sh"><span class="n">4</span><h2>Teslimat</h2>', ad='adim4')
    h = _d(h, '<label class="opt"><input type="radio" name="kg" checked><div><b>Standart kargo</b><small>Siparişiniz hazırlanınca kargoya verilir; takip numarası e-postanıza ve telefonunuza gönderilir.</small></div><span class="pr2 kgF"></span></label>',
           '<label class="opt"><input type="radio" name="kg" checked><div><b>Adrese teslimat</b><small>Siparişiniz seçtiğiniz gün ve saat aralığında adresinize getirilir.</small></div><span class="pr2 kgF"></span></label><div class="mkOdT" id="mkOdT"></div>', ad='kargo opt')
    h = _d(h, 'placeholder="Örn. Kapıcıya bırakılabilir"', 'placeholder="Örn. Zili çalmayın, kapıya bırakın"')
    h = _d(h, '<span class="pi"><img src="${p.img}" alt=""><i>${n}</i></span><div class="nm">${esc(p.ad)}</div>',
           '<span class="pi"><img src="${p.img}" alt=""><i>${window.mkMik ? mkMik(s, n, 1) : n}</i></span><div class="nm">${esc(p.ad)}<small class="mkOdM">${window.mkMik ? mkMik(s, n) : n + \' adet\'}</small></div>', ad='ozet rozet')
    h = h.replace("<b>Yardım mı lazım?</b>WhatsApp'tan bize yazın", "<b>Sorularınız için</b>WhatsApp hattımızdan bize ulaşabilirsiniz")
    h = _d(h, "not: v('not')", "not: (window.mkNot ? mkNot(v('not')) : v('not'))", ad='not')
    # market dili: kargo yerine teslimat (görünen metinler; değişken ve sınıf adları aynı kalır)
    for x, y in (('Ücretsiz kargo için', 'Ücretsiz teslimat için'), ('>Kargonuz ücretsiz!', '>Teslimat ücretsiz.'), ('<span>Kargo</span><span class="oKargo">', '<span>Teslimat ücreti</span><span class="oKargo">'),
                 ('Sipariş onayı ve kargo takibi bu adrese gelir.', 'Sipariş onayı ve teslimat bilgisi bu adrese gelir.'), ('kargoya verildiğinde e-postayla haber vereceğiz.', 'yola çıktığında e-postayla haber vereceğiz.'),
                 ('Kargo durumunu Hesabım sayfasından takip edebilirsini', 'Sipariş durumunu Hesabım sayfasından takip edebilirsini'), ('(kargo görevlisi arayabilir)', '(teslimat görevlisi arayabilir)'),
                 (', kargo durumunu takip eder', ', sipariş durumunu takip eder'), ('Kargo adımına dön', 'Teslimat adımına dön')):
        h = h.replace(x, y)
    return h

# ---------- hesabım ----------
SEPET_IK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>'
def hesabim(h):
    h = _d(h, '<a href="#tohumlar"><b id="uStEk">0</b><span>tohumun ekim zamanı</span></a>', '<a href="#sik"><b id="mkStSik">—</b><span>sık aldığınız ürün</span><b id="uStEk" hidden style="display:none"></b></a>', ad='hs-stats')
    h = _r(h, r'<a href="#tohumlar" data-k="tohumlar">(?:<svg[\s\S]*?</svg>)?Tohumlarım ve ekim takvimim</a>', '<a href="#sik" data-k="sik">' + SEPET_IK + 'Sık aldıklarım</a>', 'nav')
    h = _d(h, '<div class="bx"><div class="bx-h"><h3>Ekim zamanı gelen tohumlarınız</h3><a href="#tohumlar">Ekim takvimim →</a></div><div id="uEkOzet"></div></div>',
           '<div class="bx"><div class="bx-h"><h3>Sık aldıklarınız</h3><a href="#sik">Tümü →</a></div><div id="mkSikOzet"></div><div id="uEkOzet" hidden></div></div>'
           '<div class="bx"><div class="bx-h"><h3>Teslimat adresleriniz</h3><a href="#adres">Adres ekle →</a></div><p style="margin:0;color:var(--muted)">Ev, iş ya da aile adresinizi kaydedin; ödeme adımında tek dokunuşla seçin.</p></div>', ad='ozet')
    h = _d(h, 'Ekim, bakım ya da siparişiniz hakkında bize yazın.', 'Siparişiniz ya da teslimat hakkında bize yazın.')
    h = _r(h, r'<section id="s-tohumlar">[\s\S]*?</section>',
           '<section id="s-sik"><h2>Sık aldıklarım</h2><p class="lead2">Sepete en sık eklediğiniz ürünler. Tek dokunuşla yeniden sepete ekleyebilirsiniz.</p>'
           '<div class="row2" style="margin:0 0 12px"><button type="button" class="pill pri" id="mkSikTum" hidden>Tümünü sepete ekle</button></div><div id="mkSik"></div>'
           '<p class="mkHs-n">Bu liste bu cihazdaki tarayıcınızda tutulur. Geçmiş siparişlerinizi “Siparişlerim” bölümünden “Tekrar sipariş ver” ile yenileyebilirsiniz.</p></section>'
           '<section id="s-tohumlar" hidden style="display:none!important"><div id="uTohL"></div><button type="button" class="tgl" id="uHat" hidden></button></section>', 's-tohumlar')
    h = _r(h, r'<div class="nrow"><div>Ekim zamanı hatırlatmaları<small>[^<]*</small></div>', '<div class="nrow" style="display:none"><div><small></small></div>', 'uHat2')
    h = _d(h, '<div>“Bu ay ne ekilir?” bülteni ve yeni ürünler<small>E-posta</small></div>', '<div>Kampanya ve yeni ürün e-postaları<small>Haftada en fazla bir e-posta; istediğiniz zaman kapatabilirsiniz</small></div>', ad='uBul')
    h = _d(h, 'placeholder="Ev, iş, bahçe…"', 'placeholder="Ev, iş, annemler…"')
    h = _d(h, "'Merhaba ' + (p[0] || '') + ' 🌱'", "'Merhaba ' + (p[0] || '')", ad='merhaba')
    h = _d(h, 'placeholder="Çimlenme nasıldı? Ürün beklentinizi karşıladı mı? (isteğe bağlı)"', 'placeholder="Ürün beklentinizi karşıladı mı? (isteğe bağlı)"')
    # adres defteri öne: menüde Siparişlerim'in hemen ardından
    m = re.search(r'<a href="#adres" data-k="adres">.*?</a>', h, re.S)
    if m:
        a = m.group(0); h = h.replace(a, '', 1)
        h = _r(h, r'(<a href="#siparisler" data-k="siparisler">.*?</a>)', lambda x: x.group(1) + a, 'nav adres', re.S)
    h = h.replace('</body>', '<script>addEventListener("DOMContentLoaded",function(){try{var S=JSON.parse(localStorage.getItem("mkSik")||"{}"),b=document.getElementById("mkStSik");if(b)b.textContent=Object.keys(S).length}catch(e){}});</script></body>', 1)
    return h

ABONE = [('Ekim zamanı hatırlatmaları ve yeni ürünlerden e-postayla haberdar olmak istiyorum.', 'Kampanya ve yeni ürünlerden e-postayla haberdar olmak istiyorum.')]

def uygula(h, f):
    for a, b in ABONE: h = h.replace(a, b)
    if f == 'urun': h = urun(h)
    elif f == 'hesabim': h = hesabim(h)
    elif f == 'sepet': h = sepet(h)
    elif f == 'odeme': h = odeme(h)
    elif f == 'giris': h = h.replace('<li>Siparişinizin durumunu adım adım takip edin</li>', '<li>Sık aldıklarınızı tek dokunuşla yeniden sepete ekleyin</li>', 1)
    return h
