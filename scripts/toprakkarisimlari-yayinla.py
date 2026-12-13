#!/usr/bin/env python3
# toprakkarisimlari.com — Tohum Express altyapısının toprak ağırlıklı ikinci vitrini (ayrı firma görünümü, aynı ürünler).
# Ortak çekirdek: src/tohumexpress/*.js ve taslak/tohumexpress-*.html. Tüm katalog, sayfalar, panel ve ayar ekranları
# Tohum Express ile birebir; değişen yalnız müşterinin gördüğü taraf: marka adı ve alan adı, logo, renkler, ana sayfa
# (toprak ve gübre önde) ve blog (Tohum Express yazıları burada yayınlanmaz: kopya içerik olmasın).
# Ayrı Worker, ayrı KV deposu ve ayrı Durable Object'ler: siparişler, üyeler, stok ve panel ayarları Tohum Express'ten ayrıdır.
# Başlangıç verisi (katalog, fiyat, stok, ödeme/e-posta/SMS ayarları): scripts/toprakkarisimlari-kv-kopya.py
#
#   CLOUDFLARE_API_TOKEN=... python3 scripts/toprakkarisimlari-yayinla.py          # yayınla
#   python3 scripts/toprakkarisimlari-yayinla.py --yerel <klasör>                    # yerel deneme (worker.mjs)
import base64, glob, importlib.util, json, os, re, shutil, subprocess, sys, tempfile

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('te', os.path.join(KOK, 'scripts', 'tohumexpress-taslak-yayinla.py'))
TE = importlib.util.module_from_spec(spec); spec.loader.exec_module(TE)
V = os.path.join(KOK, 'veri', 'toprakkarisimlari')
AD, ALAN = 'Toprak Karışımları', 'toprakkarisimlari.com'
WORKER = 'toprakkarisimlari'
KV_ID = '988168cafa494e919f76280adfa6965f'
LOGO = '/tohumexpress-foto/tk-logo.webp'
TE_LOGO = ('https://tohumexpress.com/g/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp',
           'https://cdn.myikas.com/images/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp',
           '/g/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp', '/tohumexpress-foto/te-logo-menu.webp')

def marka(s):
    """Marka adı, alan adı ve logo: Tohum Express → Toprak Karışımları (dosya adları ve iç anahtarlar aynen kalır)."""
    for l in TE_LOGO: s = s.replace(l, LOGO)
    return (s.replace('www.tohumexpress.com', 'www.' + ALAN).replace('tohumexpress.com', ALAN)
             .replace('Tohum Express', AD).replace('TohumExpress', 'ToprakKarisimlari').replace('Tohum express', AD))

# ---------------------------------------------------------------- Worker modülleri
def moduller(hedef):
    os.makedirs(hedef, exist_ok=True)
    for f in glob.glob(os.path.join(TE.SRC, '**', '*.js'), recursive=True):
        s = open(f, encoding='utf-8').read()
        s = marka(s)
        if os.path.dirname(f) == TE.SRC: s = s.replace("from '../", "from '" + os.path.join(KOK, 'src') + '/')  # src/ altındaki ortak modüller (ör. karisim-bul.js)
        if os.path.basename(f) == 'gorsel.js':  # ürün görselleri Tohum Express deposunda: burada yoksa oradan alınır, bu alan adından verilir (kenar önbelleği)
            eski = "const eski = p.startsWith('/g/videos/') ? 'https://cdn.myikas.com/videos/' + p.slice(10) : 'https://cdn.myikas.com/images/' + p.slice(3);"
            assert eski in s, 'gorsel.js: kaynak satırı bulunamadı'
            s = s.replace(eski, "const eski = 'https://tohumexpress.com' + p;\n"
                          "  if (req.method === 'GET' && !req.headers.get('range') && !p.startsWith('/g/videos/')) { try { const r = await fetch(eski, { cf: { cacheTtl: 86400, cacheEverything: true } }), tr = r.headers.get('content-type') || '';\n"
                          "    if (r.ok && /^image\\//.test(tr)) { const t = new Response(r.body, { headers: { ...BASLIK, 'Content-Type': tr } }); ctx.waitUntil(onb.put(anahtar, t.clone())); return t; } } catch (e) {} }")
        if os.path.basename(f) == 'worker.js':
            # Alan adı bağlanana kadar (workers.dev) arama motorlarına kapalı: Tohum Express'in kopyası olarak dizine girmesin
            a = '    r = basliklar(r, req);\n'
            assert a in s, 'worker.js: basliklar satırı bulunamadı'
            s = s.replace(a, a + "    if (/\\.workers\\.dev$/.test(new URL(req.url).hostname)) { const h3 = new Headers(r.headers); h3.set('X-Robots-Tag', 'noindex, nofollow'); r = new Response(r.body, { status: r.status, statusText: r.statusText, headers: h3 }); }\n", 1)
            # Blog: yayında yazı yoksa arama motorlarına kapalı ve site haritasına eklenmez
            s = s.replace("...KURUM.map((k) => A + '/' + k), A + '/blog', ", "...KURUM.map((k) => A + '/' + k), ...(bh.ek.length ? [A + '/blog'] : []), ", 1)
            s = s.replace("if (p === '/tohumexpress-blog.html') govde = await blogListe(env, govde);",
                          "if (p === '/tohumexpress-blog.html') { govde = await blogListe(env, govde); if (!/<a class=\"y\" /.test(govde)) govde = govde.replace('</head>', '<meta name=\"robots\" content=\"noindex, follow\">\\n</head>'); }", 1)
        cikti = os.path.join(hedef, os.path.relpath(f, TE.SRC)); os.makedirs(os.path.dirname(cikti), exist_ok=True)
        open(cikti, 'w', encoding='utf-8').write(s)

# ---------------------------------------------------------------- Görünüm: renkler (logodaki toprak kahvesi ve filiz yeşili)
RENK = {'--g: #1d6b34': '--g: #5a3418', '--g-d: #0f4220': '--g-d: #3f2410', '--g-dd: #0a2e16': '--g-dd: #2b180a', '--g-l: #6fae3c': '--g-l: #6fae3c',
        '--g-s: #eef5e8': '--g-s: #f5eee5', '--o: #f08a00': '--o: #357a28', '--o-d: #c86f00': '--o-d: #29611f', '--o-s: #fff3e2': '--o-s: #ebf5e6',
        '--cream: #f5f7f4': '--cream: #faf6f0', '--sand: #eef1ec': '--sand: #f2eadf', '--ink: #17201a': '--ink: #22180f',
        '--line: #e3e7e1': '--line: #e9e0d4', '--muted: #5d685f': '--muted: #6b5f53'}
HEX = {'#1d6b34': '#5a3418', '#0f4220': '#3f2410', '#0a2e16': '#2b180a', '#f08a00': '#357a28', '#c86f00': '#29611f', '#eef5e8': '#f5eee5', '#fff3e2': '#ebf5e6'}
LOGO_CSS = (('.logo img { width: 100%; height: 100%; object-fit: cover; transform: scale(1.18); }', '.logo img { width: auto; height: 100%; max-width: 100%; object-fit: contain; object-position: left center; transform: none; }'),
            ('width: 190px; height: 64px; overflow: hidden;', 'width: 206px; height: 72px; overflow: hidden;'),
            ('.logo { width: 132px; height: 46px; }', '.logo { width: 140px; height: 49px; }'))

def gorunum(h, panel=False):
    if not panel:
        for a, b in RENK.items(): h = h.replace(a, b)
        for a, b in HEX.items(): h = h.replace(a, b).replace(a.upper(), b)
        for a, b in LOGO_CSS: h = h.replace(a, b)
        for x, y in (('Her tohumda ekim zamanı, derinlik ve çimlenme bilgisi', 'Her toprakta içerik, uygun bitki ve kullanım bilgisi'),
                     ('<b>Ekim bilgisi her üründe</b><small>Zaman, derinlik, çimlenme, hasat</small>', '<b>Kullanım bilgisi her üründe</b><small>İçerik, uygun bitki, kullanım miktarı</small>'),
                     ('<small>Tüm tohum ve bahçe siparişlerinde</small>', '<small>Tüm siparişlerde</small>'), ('<small>Hangi tohum, ne zaman, nasıl</small>', '<small>Hangi toprak, hangi bitki</small>')):
            h = h.replace(x, y)
        h = re.sub(r'<div class="bas"><img src="[^"]*" width="236" height="63"', '<div class="bas"><img src="' + LOGO + '" width="236" height="82"', h)
    else:
        h = h.replace('</head>', '<style>.brand img{width:190px!important;height:46px!important;object-fit:contain!important;object-position:left center;transform:none!important}</style></head>', 1)
    return h

# ---------------------------------------------------------------- Ana sayfa: toprak ve gübre önde
TOPRAK_ANA = ['hg-premium-fide-topragi', 'hg-bol-verimli-sebze-topragi', 'genel-saksi-topragi-ozel-karisim', 'hg-tohum-cimlendirme-topragi', 'solucan-gubreli-sebze-topragi',
              'akilli-toprak-organik-bitki-topragi', 'kendi-toprak-karisimini-olustur']
OZEL = ['yaban-mersini-ve-ortanca-topragi', 'kaktus-ve-sukulent-topragi', 'gartengold-orkide-topragi', 'hg-narenciye-topragi', 'hg-zeytin-agaci-topragi',
        'hg-monstera-deve-tabani-topragi', 'hg-gul-topragi-gullere-ozel-toprak-karisimi', 'salon-bitkilerine-ozel-toprak-karisimi', 'hg-bonsai-saksi-topragi', 'hg-cicek-topragi']
DUZENLEYICI = ['tarim-perliti', 'hg-vermikulit', 'kullanima-hazir-cocopeat-torfu', 'hg-ham-torf', 'hg-asidik-torf', 'hg-kil-bilyesi', 'kalin-tarim-perliti',
               'cocopeat-hindistan-cevizi-torfu-5-kg', 'guzelbahce-ithal-torf-genel-kullanim']
BESIN = ['hasturk-humix-sivi-humik-asit', 'leonardit-organik-toprak-duzenleyici', 'biochar-mese-odunu-bazli-karbon-toprak-duzenleyici', 'florist-tum-bitkiler-genel-kullanim-bitki-besini',
         'biosas-home-genel-kullanim-sivi-bitki-besini-500-ml', 'florist-cicekli-bitkiler-sivi-konsantre-bitki-besini', 'florist-konsantre-orkide-besini', 'florist-yesil-yaprakli-bitkiler-sivi-konsantre-besini']

def bolum(eyb, baslik, aciklama, link, link_metin, rid):
    return ('  <section class="blk wrap">\n    <div class="head">\n      <div><span class="eyb">' + eyb + '</span><h2 class="serif">' + baslik + '</h2><p>' + aciklama + '</p></div>\n'
            '      <a class="more" href="' + link + '">' + link_metin + '</a>\n    </div>\n    <div class="rail" id="' + rid + '"></div>\n  </section>')

HERO = '''  <section class="hero">
    <div class="wrap">
      <div>
        <span class="eyebrow"><i>🌱</i>Hazır toprak karışımları, toprak düzenleyiciler ve gübreler</span>
        <h1 class="serif">Her bitkinin <em>kendi toprağı</em> var.</h1>
        <p class="lead">Fide, sebze, saksı ve bitkiye özel toprak karışımları; perlit, torf, cocopeat ve vermikülit gibi düzenleyiciler; solucan gübresi ve bitki besinleri. Hangi toprağın neye uygun olduğu ve nasıl kullanılacağı her ürünün sayfasında.</p>
        <div class="btns">
          <a class="btn pri" href="tohumexpress-kategori.html?k=toprak">Toprakları incele <span aria-hidden="true">→</span></a>
          <a class="btn sec" href="#hangi-toprak">Hangi toprak, hangi bitki?</a>
        </div>
      </div>
      <div class="trip">
        <figure><img src="tohumexpress-foto/kat-toprak2.webp" alt="Perlit taneli, gevşek yapılı toprak karışımı"><figcaption><b>Toprak</b>Bitkiye uygun karışım</figcaption></figure>
        <figure><img src="tohumexpress-foto/blog-viyolde-fide-yetistirme.webp" alt="Viyolde fide toprağında çimlenmiş fideler"><figcaption><b>Fide</b>İnce yapılı fide toprağında</figcaption></figure>
        <figure><img src="tohumexpress-foto/blog-balkonda-yukseltilmis-sebze-yatagi-kurulumu.webp" alt="Balkonda yükseltilmiş yatakta yetişen domatesler"><figcaption><b>Hasat</b>Doğru toprakta yetişen sebze</figcaption></figure>
        <div class="chip"><span class="dot" id="chipAy">Kas</span><div><b>Bu ay ekilenler</b><small id="chipList">bezelye, havuç, turp</small></div></div>
      </div>
    </div>
  </section>'''

NEDEN = '''  <section class="blk wrap">
    <div class="head"><div><span class="eyb">Neden Toprak Karışımları?</span><h2 class="serif">Toprağı bitkiye göre seçin</h2></div></div>
    <div class="why">
      <div><b>Bitkiye özel karışımlar</b><p>Fide, sebze, çiçek, kaktüs, orkide, narenciye ve asit seven bitkiler için ayrı hazırlanmış topraklar.</p></div>
      <div><b>Düzenleyiciler ayrı ayrı</b><p>Perlit, vermikülit, torf, cocopeat ve kil bilyesi: kendi karışımınızı hazırlamak için tek tek.</p></div>
      <div><b>Kullanım bilgisi her üründe</b><p>Hangi bitkiye uygun olduğu, karışım oranı ve kullanım miktarı ürün sayfasında yazılı.</p></div>
      <div><b>Tohum, fide ve ekipman da burada</b><p>Toprağın yanında tohum, fide, saksı ve bahçe ekipmanları aynı siparişte.</p></div>
    </div>
  </section>'''

KURALLAR = '''  <section class="blk wrap">
    <div class="head"><div><h2 class="serif">Karıştırmadan önce bilin</h2><p>Toprak karışımında üç temel özellik: havalanma, su tutma ve pH.</p></div></div>
    <div class="guides">
      <div class="guide"><div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="7" cy="8" r="2"/><circle cx="16" cy="7" r="2.5"/><circle cx="11" cy="15" r="2.2"/><circle cx="18" cy="16" r="1.6"/></svg></div><h3>Havalanma ve drenaj: perlit</h3><p>Perlit su tutmaz; toprağın arasında hava boşluğu bırakır ve fazla suyun akmasını sağlar. Kaktüs, sukulent ve kök çürümesine hassas bitkilerde oranı artırılır.</p></div>
      <div class="guide"><div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z"/></svg></div><h3>Su tutma: vermikülit ve cocopeat</h3><p>Vermikülit ve cocopeat suyu emip yavaş bırakır. Fide ve tohum çimlendirme karışımlarında nemi dengeler; çabuk kuruyan saksılarda işe yarar.</p></div>
      <div class="guide"><div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 18h16M6 18V9m4 9V6m4 12v-8m4 8V4"/></svg></div><h3>pH: asit seven bitkilere asidik torf</h3><p>Yaban mersini, ortanca, açelya ve aronya asidik toprak ister. Bu bitkilerde genel saksı toprağı yerine asidik torf içeren karışım kullanılır.</p></div>
    </div>
  </section>'''

REHBER = '''  <section class="blk wrap" id="hangi-toprak">
    <div class="seo">
      <div>
        <span class="eyb">Rehber</span>
        <h2 class="serif">Hangi toprağı seçmeliyim?</h2>
        <p>Önce ne yetiştireceğinize bakın. Tohum çimlendirme ve fide için ince yapılı, hafif ve nemini koruyan fide toprağı; sebze dikimi için besince zengin sebze yetiştirme toprağı; saksı bitkileri için drenajı iyi bir saksı toprağı uygundur.</p>
        <p>Sonra bitkinin özel isteğine bakın. Kaktüs ve sukulentler süzek, kumlu ve perlitli karışım; orkideler kabuk ağırlıklı orkide toprağı; yaban mersini, ortanca ve açelya ise asidik torf içeren karışım ister.</p>
        <p>Elinizdeki toprağı iyileştirmek istiyorsanız düzenleyici ekleyin: drenaj için perlit, su tutma için vermikülit ya da cocopeat, organik madde için solucan gübresi.</p>
        <a class="lnk" href="/kendi-toprak-karisimini-olustur">Kendi karışımınızı oluşturun →</a>
      </div>
      <div class="cols">
        <div><b>Fide ve sebze</b><ul><li><a href="tohumexpress-kategori.html?q=fide toprağı">Fide toprağı</a></li><li><a href="tohumexpress-kategori.html?q=çimlendirme">Tohum çimlendirme toprağı</a></li><li><a href="tohumexpress-kategori.html?q=sebze toprağı">Sebze yetiştirme toprağı</a></li><li><a href="tohumexpress-kategori.html?q=çilek toprağı">Çilek toprağı</a></li></ul></div>
        <div><b>Saksı ve salon bitkileri</b><ul><li><a href="tohumexpress-kategori.html?q=saksı toprağı">Saksı toprağı</a></li><li><a href="tohumexpress-kategori.html?q=orkide">Orkide toprağı</a></li><li><a href="tohumexpress-kategori.html?q=kaktüs">Kaktüs ve sukulent toprağı</a></li><li><a href="tohumexpress-kategori.html?q=monstera">Monstera toprağı</a></li></ul></div>
        <div><b>Ağaç ve özel bitkiler</b><ul><li><a href="tohumexpress-kategori.html?q=yaban mersini">Yaban mersini ve ortanca</a></li><li><a href="tohumexpress-kategori.html?q=narenciye">Narenciye ve limon</a></li><li><a href="tohumexpress-kategori.html?q=zeytin">Zeytin ağacı</a></li><li><a href="tohumexpress-kategori.html?q=gül toprağı">Gül toprağı</a></li></ul></div>
        <div><b>Düzenleyici ve besin</b><ul><li><a href="tohumexpress-kategori.html?q=perlit">Perlit</a></li><li><a href="tohumexpress-kategori.html?q=vermikülit">Vermikülit</a></li><li><a href="tohumexpress-kategori.html?q=torf">Torf ve cocopeat</a></li><li><a href="tohumexpress-kategori.html?q=solucan">Solucan gübresi</a></li></ul></div>
      </div>
    </div>
  </section>'''

SSS_YENI = '''        <details open><summary>Hazır toprak karışımı ile bahçe toprağı arasındaki fark nedir?</summary><p>Bahçe toprağı saksıda zamanla sıkışır, suyu iyi süzmeyebilir ve yabancı ot tohumu taşıyabilir. Hazır karışımlar torf, perlit, cocopeat ya da kompost gibi bileşenlerle belirli bir kullanım için (fide, sebze, saksı ya da belirli bir bitki) hazırlanır; içeriği ürün sayfasında yazılıdır.</p></details>
        <details><summary>Perlit mi vermikülit mi kullanmalıyım?</summary><p>Amaç drenaj ve havalanmaysa perlit, nemi daha uzun tutmaksa vermikülit seçilir. Perlit suyu tutmaz, vermikülit ise suyu ve besini emip yavaş bırakır. Fide karışımlarında ikisi birlikte de kullanılır.</p></details>'''

def ana_sayfa(h):
    i, j = h.index('<main>'), h.index('</main>')
    m = h[i:j]
    hero = re.search(r'  <section class="hero">.*?\n  </section>', m, re.S).group(0)
    trust = re.search(r'  <div class="wrap trust">.*?\n  </div>', m, re.S).group(0)
    B = re.findall(r'  <section class="blk wrap"[^>]*>.*?\n  </section>', m, re.S)
    bul = lambda anahtar: next(b for b in B if anahtar in b)
    kat, setler, sebze, fide = bul('id="cats"'), bul('id="setRail"'), bul('id="sebzeRail"'), bul('id="fideRail"')
    solucan, planla, ata, adim = bul('id="solucanRail"'), bul('id="planla"'), bul('id="ataRail"'), bul('id="steps"')
    toprak, aroma, yatak, cicek, ekip = bul('id="toprakRail"'), bul('id="aromaRail"'), bul('id="yatakRail"'), bul('id="cicekRail"'), bul('id="ekipmanRail"')
    takvim, faq = bul('id="cal"'), bul('id="sss"')
    toprak2 = (toprak.replace('<span class="eyb">Doğru başlangıç</span><h2 class="serif">Toprak ve gübre</h2>', '<span class="eyb">En çok tercih edilen</span><h2 class="serif">Hazır toprak karışımları</h2>')
                    .replace('Fide, sebze ve saksı için hazır toprak karışımları; perlit ve vermikülit gibi toprak düzenleyiciler.', 'Tohum çimlendirme, fide, sebze ve saksı için kullanıma hazır karışımlar.')
                    .replace('Tüm topraklar ve gübreler', 'Tüm topraklar'))
    ozel = bolum('Bitkiye göre', 'Bitkiye özel topraklar', 'Orkide, kaktüs, narenciye, zeytin, yaban mersini ve salon bitkileri için ayrı hazırlanmış karışımlar.', 'tohumexpress-kategori.html?k=toprak&alt=' + 'Özel Bitki Toprakları', 'Tüm özel topraklar', 'ozelRail')
    duz = bolum('Kendi karışımınız için', 'Toprak düzenleyiciler', 'Perlit, vermikülit, torf, cocopeat ve kil bilyesi: drenaj, havalanma ve su tutma için.', 'tohumexpress-kategori.html?k=toprak&alt=' + 'Toprak Düzenleyiciler ve Katkı Maddeleri', 'Tüm düzenleyiciler', 'duzRail')
    besin = bolum('Toprağı besleyin', 'Gübre ve bitki besinleri', 'Hümik asit, leonardit, biochar ve sıvı bitki besinleri.', 'tohumexpress-kategori.html?k=gubre', 'Tüm gübreler', 'besinRail')
    guides = bul('Ekmeden önce bilin'); neden = bul('class="why"'); seo = bul('class="seo"')
    faq2 = re.sub(r'        <details open><summary>Ata tohumu.*?</details>\n        <details><summary>Tohumları ne kadar.*?</details>', lambda _: SSS_YENI, faq, count=1, flags=re.S)
    assert faq2 != faq, 'SSS değiştirilemedi'
    sira = [HERO, trust, toprak2, ozel, solucan, duz, besin, setler, kat, neden, KURALLAR, fide, yatak, sebze, aroma, cicek, ata, ekip, planla, adim, takvim, REHBER, faq2]
    kullanilan = {hero, trust, kat, setler, sebze, fide, solucan, planla, ata, adim, toprak, aroma, yatak, cicek, ekip, takvim, faq, guides, neden, seo}
    eksik = [b[:80] for b in B if b not in kullanilan]
    assert not eksik, 'Ana sayfada yerleştirilmeyen bölüm: %r' % eksik
    m2 = '<main>\n' + '\n\n'.join(sira) + '\n'
    h = h[:i] + m2 + h[j:]
    # Kategori kutularında Toprak & Gübre başta
    h = re.sub(r"(const KAT = \[\n  )(.*?)(\['toprak', 'Toprak & Gübre', \d+\], )", lambda x: x.group(1) + x.group(3) + x.group(2), h, count=1, flags=re.S)
    # Yeni raflar (yalnız stoktaki ürünler; eksik kalırsa aynı kategoriden tamamlanır)
    a = re.search(r"sira\('toprakRail', \[.*?\]\);", h).group(0)
    h = h.replace(a, "sira('toprakRail', " + json.dumps(TOPRAK_ANA) + ");\nsira('ozelRail', " + json.dumps(OZEL) + ");\nsira('duzRail', " + json.dumps(DUZENLEYICI) + ");\nsira('besinRail', " + json.dumps(BESIN) + ");", 1)
    # Başlık ve açıklama: toprak ağırlıklı
    h = re.sub(r'<title>[^<]*</title>', '<title>' + AD + ': Toprak Karışımları, Torf, Perlit ve Solucan Gübresi</title>', h, count=1)
    h = re.sub(r'(<meta name="description" content=")[^"]*(")', lambda x: x.group(1) + 'Fide, sebze, saksı ve bitkiye özel hazır toprak karışımları; perlit, vermikülit, torf, cocopeat gibi toprak düzenleyiciler, solucan gübresi ve bitki besinleri.' + x.group(2), h, count=1)
    return h

# ---------------------------------------------------------------- Sayfalar
def dosya(ad):
    """veri/toprakkarisimlari/<ad>.(png|jpg|jpeg|webp): kullanıcının verdiği görsel (logo, toprak fotoğrafı)."""
    for u in ('png', 'jpg', 'jpeg', 'webp'):
        f = os.path.join(V, ad + '.' + u)
        if os.path.exists(f): return f
    return None

def webp(f, en=None):
    from PIL import Image
    import io
    im = Image.open(f); im = im.convert('RGBA') if im.mode in ('RGBA', 'LA', 'P') else im.convert('RGB')
    if en and im.width > en: im = im.resize((en, round(im.height * en / im.width)), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=88); return b.getvalue()

_te_dosyalar = TE.dosyalar
def dosyalar():
    out = _te_dosyalar()
    for k, v in out.items():
        if v[1] or not isinstance(v[2], str): continue
        s = marka(v[2])
        if k.endswith('.html'):
            s = gorunum(s, panel=bool(re.search(r'panel', k)))
            if not re.search(r'panel|eposta', k): s = s.replace('https://' + ALAN + '/g/', '/g/')  # ürün görselleri göreli: alan adı bağlanmadan (workers.dev) da görünsün
            if k == '/tohumexpress-ana-sayfa.html': s = ana_sayfa(s)
        v[2] = s
    logo = webp(dosya('logo')) if dosya('logo') else open(os.path.join(V, 'logo-gecici.webp'), 'rb').read()
    if dosya('toprak'):  # kullanıcının verdiği toprak fotoğrafı: ana sayfa tanıtımı ve Toprak kategori kutusu
        foto = webp(dosya('toprak'), 1200)
        out['/tohumexpress-foto/kat-toprak2.webp'] = [TE.TUR['.webp'], 1, base64.b64encode(foto).decode()]
        out['/tohumexpress-foto/kat-toprak2-480.webp'] = [TE.TUR['.webp'], 1, base64.b64encode(webp(dosya('toprak'), 480)).decode()]
    out[LOGO] = [TE.TUR['.webp'], 1, base64.b64encode(logo).decode()]
    out['/tohumexpress-foto/te-logo-menu.webp'] = [TE.TUR['.webp'], 1, base64.b64encode(logo).decode()]
    return out
TE.dosyalar = dosyalar

def worker_kodu(src, kv):
    TE.SRC = src
    w = TE.worker_kodu(kv)
    # Tohum Express blog yazıları bu sitede yayınlanmaz (kopya içerik); panelden bu siteye özel yazı eklenebilir
    w, n = re.subn(r'\nconst BLOG_STATIK = .*?;\n(?=const )', '\nconst BLOG_STATIK = [];\n', w, count=1, flags=re.S)
    assert n == 1, 'BLOG_STATIK bulunamadı'
    return w

def main():
    if len(sys.argv) > 1 and sys.argv[1].startswith('-') and not (len(sys.argv) > 2 and sys.argv[1] == '--yerel'):
        sys.exit('Hata: bilinmeyen ya da eksik seçenek (--yerel <klasör>). Yayın yapılmadı.')
    yerel = len(sys.argv) > 2 and sys.argv[1] == '--yerel'
    src = os.path.join(os.path.abspath(sys.argv[2]), 'src') if yerel else tempfile.mkdtemp(prefix='tk-src-'); moduller(src)
    try:
        if len(sys.argv) > 2 and sys.argv[1] == '--yerel':
            kv = {}; open(os.path.join(sys.argv[2], 'worker.mjs'), 'w', encoding='utf-8').write(worker_kodu(src, kv))
            json.dump([{'key': k, 'value': v, 'base64': True} for k, v in kv.items()], open(os.path.join(sys.argv[2], 'tema-kv.json'), 'w')); print('worker.mjs ve tema-kv.json yazıldı'); return
        if KV_ID.startswith('__'): sys.exit('Hata: KV deposu tanımlı değil. Yayın yapılmadı.')
        d = tempfile.mkdtemp(prefix='tk-')
        kv = {}; open(os.path.join(d, 'worker.js'), 'w', encoding='utf-8').write(worker_kodu(src, kv))
        TE.kv_yukle(KV_ID, kv)  # önce paket dışı dosyalar: yeni worker yayına çıktığında KV'de hazır olsun
        json.dump({'name': WORKER, 'main': 'worker.js', 'compatibility_date': '2025-09-01', 'workers_dev': True, 'preview_urls': False,
                   'kv_namespaces': [{'binding': 'SIPARIS', 'id': KV_ID}],
                   'services': [{'binding': 'BILGE', 'service': 'hasturk-arama'}],  # Bilge Bey (bkz. src/tohumexpress/bilge.js)
                   'durable_objects': {'bindings': [{'name': 'CANLI', 'class_name': 'Canli'}, {'name': 'GORSEL', 'class_name': 'Gorsel'}]},
                   'triggers': {'crons': ['5 6 * * *', '12 * * * *']},
                   'migrations': [{'tag': 'v1', 'new_sqlite_classes': ['Canli', 'Gorsel']}]},
                  open(os.path.join(d, 'wrangler.json'), 'w'))
        env = {**os.environ, 'CLOUDFLARE_ACCOUNT_ID': TE.HESAP}; env.setdefault('CLOUDFLARE_API_TOKEN', 'proxy-injected')
        r = subprocess.run(['npx', '-y', 'wrangler@4', 'deploy'], cwd=d, env=env)
        shutil.rmtree(d, ignore_errors=True)
        sys.exit(r.returncode)
    finally:
        if not yerel: shutil.rmtree(src, ignore_errors=True)

if __name__ == '__main__':
    main()
