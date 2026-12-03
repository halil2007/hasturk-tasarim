import json
# Taslak sayfalar arası bağlantıları kurar (her yeniden üretimden sonra çalıştırılır; tekrar çalıştırmak güvenli)
import re, os, glob
T = '/home/user/hasturk-tasarim/taslak/'
ANA, KAT, URN, SEP, GIR, HES, BLG = ('tohumexpress-ana-sayfa.html', 'tohumexpress-kategori.html', 'tohumexpress-urun.html',
                                     'tohumexpress-sepet.html', 'tohumexpress-giris.html', 'tohumexpress-hesabim.html', 'tohumexpress-bilgi.html')
k = lambda x: KAT + '?k=' + x
q = lambda x: KAT + '?q=' + x
METIN = {
    'Fideler': k('fide'), 'Sebze Tohumları': k('sebze'), 'Tüm sebze tohumları': k('sebze'), 'Tüm ürünler': k('sebze'), 'Tohumları incele': k('sebze'),
    'Ata Tohumları': k('ata'), 'Ata tohumu': k('ata'), 'Ata tohumlarını gör →': k('ata'),
    'Aromatik &amp; Yeşillik': k('aroma'), 'Aromatik otlar': k('aroma'),
    'Çiçek Tohumları': k('cicek'), 'Çiçek tohumları': k('cicek'), 'Lavanta': q('lavanta'),
    'Çim &amp; Yonca': k('cim'), 'Çim tohumu': k('cim'), 'Çim tohumları': k('cim'), 'Süs yoncası': q('yonca'),
    'Meyve Tohumu': k('meyve'), 'Çilek': q('çilek'), 'Aylık tohum setleri': k('set'),
    'Toprak &amp; Gübre': k('toprak'), 'Fide toprağı': q('fide toprağı'), 'Sebze yetiştirme toprağı': q('sebze'), 'Solucan gübresi': q('solucan'), 'Çim kapama toprağı': q('çim'),
    'Domates': q('domates'), 'Domates tohumları': q('domates'), 'Cherry domates': q('cherry'), 'Biber': q('biber'), 'Biber tohumları': q('biber'),
    'Marul, roka, tere': q('marul'), 'Kabak ve hıyar': q('kabak'), 'Fasulye ve barbunya': q('fasulye'),
    'Ekim rehberi': '/blog', 'Ekim rehberlerini okuyun →': '/blog', 'Ekim Takvimi': ANA + '#planla', 'Ekim takvimi': ANA + '#planla', 'Bu ay ne ekilir?': ANA + '#planla',
    'Hesabım / Siparişlerim': HES, 'Siparişlerim': HES, 'Sepete git': SEP, 'Sepetim': SEP, 'Sepeti görüntüle': SEP, 'Alışverişe devam et': k('sebze'), 'Alışverişe başla': k('sebze'),
    'Üyelik Sözleşmesi': BLG + '#uyelik', 'Domates Tohumları': q('domates'), 'Tüm domates tohumları →': q('domates'), 'Altınvadi': q('altınvadi'),
    'Sepetime dön': SEP, 'Siparişimi tamamla': 'tohumexpress-odeme.html', 'Siparişimi görüntüle': HES, 'Kargomu takip et': HES, 'Ekim takvimimi aç': HES + '#takvim',
    'Hakkımızda': BLG + '#hakkimizda', 'İletişim': BLG + '#iletisim', 'Sık Sorulan Sorular': ANA + '#sss', 'Teslimat ve İade Koşulları': BLG + '#teslimat',
    'Mesafeli Satış Sözleşmesi': BLG + '#mesafeli', 'Gizlilik ve Çerez Politikası': BLG + '#gizlilik', 'KVKK Aydınlatma Metni': BLG + '#gizlilik', 'Ön Bilgilendirme Formu': BLG + '#mesafeli',
}
TUMU = {'Balkon ve saksı için': q('domates'), 'Aromatik ve yeşillik': k('aroma'), 'Çiçek tohumları': k('cicek'), 'Ata tohumları': k('ata'), 'Sebze tohumları': k('sebze')}
ARA = """onsubmit="var v=this.querySelector('input').value.trim();location.href='tohumexpress-kategori.html'+(v?'?q='+encodeURIComponent(v):'?k=sebze');return false\""""
MENU = """<div id="tslk" style="position:fixed;left:14px;bottom:84px;z-index:9999;font:500 13px/1.3 system-ui,sans-serif"><button onclick="this.nextElementSibling.hidden=!this.nextElementSibling.hidden" style="background:#163a24;color:#fff;border:0;border-radius:999px;padding:9px 14px;box-shadow:0 6px 18px rgba(0,0,0,.2);cursor:pointer">☰ Taslak sayfaları</button><nav hidden style="position:absolute;bottom:44px;left:0;background:#fff;border:1px solid #e3e7e3;border-radius:14px;box-shadow:0 12px 32px rgba(0,0,0,.16);padding:8px;width:230px">__L__</nav></div>"""
SAYFA = [('Ana sayfa', ANA), ('Kategori: Fideler', k('fide')), ('Kategori: Sebze', k('sebze')), ('Kategori: Toprak &amp; Gübre', k('toprak')), ('Ürün sayfası', URN),
         ('Sepet', SEP), ('Ödeme', 'tohumexpress-odeme.html'), ('Giriş', GIR), ('Hesabım', HES), ('Yorum yap (e-posta bağlantısı)', 'tohumexpress-yorum-yap.html'),
         ('Kurumsal ve sözleşmeler', BLG), ('E-posta şablonları', 'tohumexpress-eposta-sablonlari.html'), ('Yorum e-postası', 'tohumexpress-eposta-yorum.html'), ('Yönetim paneli', 'tohumexpress-panel.html')]
MENU = MENU.replace('__L__', ''.join(f'<a href="{u}" style="display:block;padding:7px 10px;border-radius:8px;color:#163a24;text-decoration:none">{a}</a>' for a, u in SAYFA))

def isle(s, ad):
    s = re.sub(r'<div id="tslk".*?</div>(?=\s*</body>)', '', s, flags=re.S)
    # ürün bağlantıları
    s = s.replace('href="/${s}"', 'href="tohumexpress-urun.html?u=${s}"').replace('href="/${p.s}"', 'href="tohumexpress-urun.html?u=${p.s}"')
    s = re.sub(r'href="/(?!blog")([a-z0-9][a-z0-9-]+)"', r'href="tohumexpress-urun.html?u=\1"', s)
    s = s.replace('<a class="cat" href="#">', '<a class="cat" href="tohumexpress-kategori.html?k=${k}">')
    s = s.replace('class="logo" href="#"', f'class="logo" href="{ANA}"')
    s = s.replace('<a href="#" class="acc">', f'<a href="{GIR}" class="acc">')
    # başlıktaki sepet simgesi (Hesabım'ın hemen ardından gelen bağlantı)
    s = re.sub(r'(<a href="' + GIR + r'" class="acc">.*?</a>\s*<a )href="#"', r'\1href="' + SEP + '"', s, count=1, flags=re.S)
    # alt menü (telefon)
    def tab(m):
        b = m.group(0); i = [0]
        def r(a):
            i[0] += 1; return a.group(1) + 'href="' + [ANA, k('sebze'), ANA + '#planla', SEP, GIR][min(i[0] - 1, 4)] + '"'
        return re.sub(r'(<a (?:class="on" )?)href="[^"]*"', r, b)
    s = re.sub(r'<nav class="tabbar".*?</nav>', tab, s, flags=re.S)
    # "Tümünü gör": bölüm başlığına göre
    def tum(m):
        h = re.findall(r'<h2[^>]*>([^<]+)</h2>', m.group(1))
        return m.group(1) + 'href="' + TUMU.get(h[-1] if h else '', k('sebze')) + '">' + m.group(2)
    s = re.sub(r'(<section(?:(?!<section).)*?<a class="more" )href="#">((?:Tümünü gör|Ekim rehberi))', tum, s, flags=re.S)
    # metne göre
    def met(m):
        t = m.group(2).strip()
        return m.group(1) + 'href="' + METIN[t] + '"' + m.group(3) + m.group(2) if t in METIN else m.group(0)
    s = re.sub(r'(<a\b[^>]*?)href="#"([^>]*>)([^<]+)', lambda m: (m.group(1) + 'href="' + METIN[m.group(3).strip()] + '"' + m.group(2) + m.group(3)) if m.group(3).strip() in METIN else m.group(0), s)
    s = s.replace('href="#planla"', 'href="' + ANA + '#planla"') if ad != ANA else s
    s = s.replace('<a class="pi" href="#">', '<a class="pi" href="tohumexpress-urun.html?u=${s}">').replace('<a class="nm" href="#">', '<a class="nm" href="tohumexpress-urun.html?u=${s}">')
    s = s.replace('<a class="wa4" href="#"', '<a class="wa4" href="https://wa.me/905051182929" target="_blank" rel="noopener"')
    s = re.sub(r'\s*<a class="wa4"[^>]*>.*?</a>', '', s, flags=re.S)  # sepette "WhatsApp ile sipariş ver" yok (kullanıcı isteği)
    s = s.replace('<a href="#"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 8h14', '<a href="' + SEP + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 8h14')
    s = re.sub(r'(<div class="upsell">.*?<a )href="#"', r'\1href="tohumexpress-urun.html?u=hg-premium-fide-topragi"', s, count=1, flags=re.S)
    # arama kutuları
    s = s.replace('<form class="search" role="search" onsubmit="return false">', '<form class="search" role="search" ' + ARA + '>')
    if ad == ANA and 'id="sss"' not in s: s = s.replace('<div class="faq">', '<div class="faq" id="sss">', 1)
    if ad == URN and 'HEMEN_AL' not in s:
        s = s.replace('</body>', "<script>/* HEMEN_AL */ document.querySelector('.now2').addEventListener('click', () => { if (!URUN[UU][4]) return; document.querySelector('.add2').click(); location.href = 'tohumexpress-odeme.html'; });</script>\n</body>", 1)
    if ad == URN and 'VARYANT_UI' not in s:
        s = s.replace('</body>', """<style>
.vary { margin: 16px 0 4px; } .vary .vh { font-size: 14px; color: var(--muted); margin-bottom: 8px; } .vary .vh b { color: var(--ink); }
.vary .vb { display: flex; flex-wrap: wrap; gap: 8px; }
.vary .vb button { border: 1.5px solid var(--line); background: #fff; border-radius: 12px; padding: 8px 14px; font-weight: 700; font-size: 15px; color: var(--ink); cursor: pointer; display: grid; text-align: center; min-width: 74px; }
.vary .vb button small { font-weight: 500; font-size: 12.5px; color: var(--muted); }
.vary .vb button:hover { border-color: var(--g); } .vary .vb button.on { border-color: var(--g); background: var(--g-s); box-shadow: inset 0 0 0 1px var(--g); }
.vary .vb button.yok { color: #9aa59c; background: #f6f7f6; text-decoration: line-through; }
</style>
<script>/* VARYANT_UI: galeri ve paket seçenekleri */ (() => {
  if (GAL[UU] && UU !== '{SLUG}' && IM.length === 1) {
    IM = GAL[UU].map((x) => CDN + x);
    document.querySelector('.thumbs').innerHTML = IM.map((x, i) => `<button class="${i ? '' : 'on'}" data-i="${i}"><img src="${x.replace('/image_1080.', '/image_540.')}" alt=""></button>`).join('');
    document.getElementById('imgCnt').textContent = '1 / ' + IM.length;
  }
  const o = VARY[UU]; if (!o) return;
  const fy = (n) => '₺' + n.toLocaleString('tr-TR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const et = /^kg$/i.test(o.t) ? 'Ağırlık' : /paket/i.test(o.t) ? 'Paket boyutu' : o.t.replace(/Cornet Seri Renk Seçimi/i, 'Renk').replace(/Cornet Litre Seçimi/i, 'Hacim');
  document.querySelector('.buy .price').insertAdjacentHTML('afterend', `<div class="vary"><div class="vh">${et}: <b id="vSec"></b></div><div class="vb">${o.v.map(([d, f, e, st], i) => `<button type="button" data-vi="${i}" class="${st ? '' : 'yok'}" title="${st ? '' : 'Stokta yok'}">${esc(d)}<small>${fy(f)}</small></button>`).join('')}</div></div>`);
  const sec = (i) => {
    const [d, f, e, st, im] = o.v[i]; window.SECILI = UU + '|' + d;
    document.querySelectorAll('.vary .vb button').forEach((b) => b.classList.toggle('on', +b.dataset.vi === i));
    document.getElementById('vSec').textContent = d;
    document.querySelector('.buy .price').innerHTML = fy(f) + (e ? ` <s style="font-size:18px;color:#999;font-weight:500">${fy(e)}</s>` : '') + '<small>KDV dahil</small>';
    const sb = document.querySelector('.stickybuy b'); if (sb) sb.textContent = fy(f);
    FIYAT = f; FIYAT_U = f; if (typeof kargo === 'function') kargo();
    const ad = document.querySelector('.add2'), sk = document.querySelector('.stock');
    if (st) { ad.textContent = 'Sepete ekle'; ad.style.background = ''; sk.textContent = 'Stokta'; sk.style.color = ''; }
    else { ad.textContent = 'Gelince haber ver'; ad.style.background = '#6b7a6e'; sk.textContent = d + ' şu an stokta yok'; sk.style.color = '#b42318'; }
    const mi = document.getElementById('mainImg'), yeni = CDN + im.replace('/image_540.', '/image_1080.');
    if (i > 0 || !IM.includes(yeni)) { mi.src = yeni; mi.removeAttribute('style'); mi.style.cssText = 'position:absolute;inset:7%;width:86%;height:86%;object-fit:contain'; }
    const yeniUrl = /\.html$/.test(location.pathname) ? 'tohumexpress-urun.html?u=' + encodeURIComponent(UU) + '%7C' + encodeURIComponent(d) : '/' + UU + '?s=' + encodeURIComponent(d); history.replaceState(null, '', yeniUrl);
  };
  document.querySelector('.vary .vb').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) sec(+b.dataset.vi); });
  let i0 = o.v.findIndex((x) => x[0] === UV); if (i0 < 0) i0 = Math.max(0, o.v.findIndex((x) => x[3]));
  sec(i0);
})();</script>
</body>""".replace('{SLUG}', 'altinvadi-koy-tipi-domates-tohumu-5-gr'), 1)
    if ad == URN and 'PAKET_UI' not in s:
        s = s.replace('</body>', """<script>/* PAKET_UI: set içeriği */ (() => {
  const L = PAKET[UU]; if (!L) return;
  const eks = paketEksik(UU), top = L.reduce((t, [k, n]) => t + (URUN[k] ? URUN[k][2] * n : 0), 0);
  const h = `<div class="pk-set" style="margin-top:16px;border:1px solid var(--line);border-radius:16px;padding:14px 16px;background:#fff">
   <b style="display:block;font-size:15px;margin-bottom:8px">Bu sette neler var? <small style="font-weight:500;color:var(--muted)">${L.length} ürün, ayrı paketlerde</small></b>
   ${L.map(([k, n]) => { const u = URUN[k]; if (!u) return ''; const a = anaSlug(k); return `<a href="tohumexpress-urun.html?u=${encodeURIComponent(k)}" style="display:grid;grid-template-columns:40px minmax(0,1fr) auto;gap:10px;align-items:center;padding:6px 0;border-top:1px solid var(--line);color:var(--ink);text-decoration:none"><img src="${CDN + u[5]}" alt="" style="width:40px;height:40px;object-fit:contain;border-radius:8px;background:#fff;border:1px solid var(--line)"><span style="font-size:14px">${n > 1 ? n + ' × ' : ''}${esc(u[0])}${u[4] ? '' : ' <em style="color:#b42318;font-style:normal;font-size:12.5px">· stokta yok</em>'}</span><span style="font-size:13px;color:var(--muted)">${tl(u[2] * n)}</span></a>`; }).join('')}
   <div style="display:flex;justify-content:space-between;border-top:1px solid var(--line);padding-top:8px;margin-top:2px;font-size:13.5px;color:var(--muted)"><span>Ayrı ayrı alındığında</span><span>${tl(top)}</span></div>
   ${eks.length ? `<p style="margin:8px 0 0;color:#b42318;font-size:13.5px">İçerikteki ${eks.map((k) => esc(URUN[k] ? URUN[k][0] : k)).join(', ')} şu an stokta olmadığı için set geçici olarak satışta değil.</p>` : ''}</div>`;
  const yer = document.querySelector('.buy'); if (yer) yer.insertAdjacentHTML('afterend', h);
})();</script>
</body>""", 1)
    if ad == URN and 'MOBIL_URUN' not in s:
        s = s.replace('</body>', """<style>/* MOBIL_URUN */
.rail3 .card .im { aspect-ratio: 1 / 1 !important; }
.stickybuy { transition: transform .2s ease; }
.stickybuy.gizli { transform: translateY(140%); }
@media (max-width: 860px) {
  .buy .minis { display: none; }
  .wa2 { white-space: nowrap; font-size: 14px; padding: 0 10px; }
  .upsell { padding: 10px 12px; } .upsell b { font-size: 13.5px; } .upsell img { width: 46px; height: 46px; }
  .side-box dt:empty, .side-box dd:empty { display: none; }
  .main-im { aspect-ratio: auto !important; height: min(78vw, 320px); }
  .thumbs { grid-auto-columns: 52px !important; }
  .crumb { font-size: 12.5px; }
}
</style>
<script>/* MOBIL_URUN: alttaki sabit satın al çubuğu, sayfadaki satın al düğmeleri görünürken gizlenir */ (() => {
  const sb = document.querySelector('.stickybuy'), r = document.querySelector('.buy .row') || document.querySelector('.buy');
  if (!sb || !r || !('IntersectionObserver' in window)) return;
  sb.classList.add('gizli');
  new IntersectionObserver((E) => E.forEach((e) => sb.classList.toggle('gizli', e.isIntersecting || e.boundingClientRect.top > innerHeight))).observe(r);
  // ürün özetinde boş ("—") satırları gizle
  document.querySelectorAll('.side-box dd').forEach((d) => { if (d.textContent.trim() === '—' || !d.textContent.trim()) { d.style.display = 'none'; const t = d.previousElementSibling; if (t && t.tagName === 'DT') t.style.display = 'none'; } });
})();</script>
</body>""", 1)
    if ad == URN and 'GORSEL_FIT' not in s:
        s = s.replace('</body>', "<script>/* GORSEL_FIT */ if (IM.length === 1) { const st = fitSt(UU); document.getElementById('mainImg').setAttribute('style', st); document.querySelector('.main-im').setAttribute('style', fitBg(UU)); document.querySelectorAll('.thumbs img').forEach((i) => i.setAttribute('style', st)); document.querySelectorAll('.main-im .nav, .main-im .cnt2').forEach((x) => x.style.display = 'none'); }</script>\n</body>", 1)
    if ad == URN and 'MARKA_LINK' not in s:
        s = s.replace('</body>', "<script>/* MARKA_LINK */ (() => { const m = URUN[UU][1]; if (!m) return; const u = 'tohumexpress-kategori.html?m=' + encodeURIComponent(m); document.querySelector('.info .brand').href = u; const d = document.querySelector('.side-box dd'); if (d) d.innerHTML = '<a href=\"' + u + '\" style=\"color:var(--g);font-weight:600\">' + esc(m) + '</a>'; })();</script>\n</body>", 1)
    if ad == URN and 'URUN_UST' not in s:
        s = s.replace('</body>', """<script>/* URUN_UST: başlık yanında favori, altında değerlendirme satırı */ (() => {
  const h = document.querySelector('.info h1'), w = document.createElement('div');
  w.style.cssText = 'display:flex;gap:14px;align-items:flex-start'; h.before(w); w.append(h); h.style.flex = '1';
  w.insertAdjacentHTML('beforeend', favBtn(UU, 'fav2').replace('class="fav2', 'style="position:static;flex:none;width:46px;height:46px;margin-top:6px" class="fav2'));
  const Y = YALL[UU] || [];
  if (Y.length) {
    const o = Y.reduce((t, x) => t + x.y, 0) / Y.length, yz = Y.filter((x) => x.m).length;
    w.insertAdjacentHTML('afterend', `<a href="#yorumlar" class="rt-top" style="display:inline-flex;align-items:center;gap:8px;margin:0 0 12px;font-size:14.5px;color:var(--ink);text-decoration:none"><span style="color:#f5a300;letter-spacing:1px;font-size:17px">${'★'.repeat(Math.round(o))}<span style="color:#d9ddd9">${'★'.repeat(5 - Math.round(o))}</span></span><b>${o.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}</b><span style="text-decoration:underline;text-underline-offset:3px;color:var(--muted)">${Y.length} değerlendirme${yz ? ' · ' + yz + ' yorum' : ''}</span></a>`);
    const y = document.getElementById('yorumlar'); if (y) y.style.scrollMarginTop = '150px';
    document.querySelector('.rt-top').addEventListener('click', (e) => { e.preventDefault(); y && y.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  }
})();</script>
</body>""", 1)
    s = re.sub(r'<link rel="(?:icon|apple-touch-icon)"[^>]*>', '', s)
    if '<head>' in s:
        s = s.replace('<head>', '<head>\n<link rel="icon" href="/favicon.ico?v=2" sizes="any"><link rel="icon" type="image/png" sizes="32x32" href="/tohumexpress-foto/favicon-32.png?v=2"><link rel="icon" type="image/png" sizes="192x192" href="/tohumexpress-foto/favicon-192.png?v=2"><link rel="apple-touch-icon" href="/tohumexpress-foto/favicon-180.png?v=2">', 1)
    # HIZ: ön bağlantı ve fareyle üzerine gelinen sayfayı önceden hazırlama (anında geçiş)
    if 'HIZ_BAS' not in s and '<head>' in s and 'eposta' not in ad:
        s = s.replace('<head>', """<head>
<!-- HIZ_BAS --><link rel="preconnect" href="https://cdn.myikas.com" crossorigin>
<script type="speculationrules">{"prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/tohumexpress-odeme*"}}]},"eagerness":"moderate"}],"prefetch":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}</script>""", 1)
    # Ürün sayfası: başka ürün açılırken şablondaki ürün bir an görünmesin
    if ad == URN and 'YUKLENIYOR' not in s:
        s = s.replace('<head>', """<head>
<script>/* YUKLENIYOR */ if (new URLSearchParams(location.search).get('u') || !/(\\.html|\\/)$/.test(location.pathname)) { document.documentElement.classList.add('ygl'); setTimeout(function () { document.documentElement.classList.remove('ygl'); }, 2500); }</script><style>html.ygl main, html.ygl .stickybuy { visibility: hidden; }</style>""", 1)
    if 'eposta' not in ad and 'panel' not in ad:
        pass  # taslak menüsü kaldırıldı (kullanıcı isteği)
    if ad == URN and 'ZENGIN_LD' not in s:
        s = s.replace('</body>', """<script>/* ZENGIN_LD: arama motorları ve yapay zekâ aramaları için ürün verisi */ (() => {
  let sc = [...document.querySelectorAll('script[type="application/ld+json"]')].find((x) => /"Product"/.test(x.textContent));
  if (!sc) { sc = document.createElement('script'); sc.type = 'application/ld+json'; sc.textContent = '{"@context":"https://schema.org","@type":"Product"}'; document.head.appendChild(sc); }
  let d; try { d = JSON.parse(sc.textContent); } catch (e) { return; }
  const p = URUN[UU], url = 'https://tohumexpress.com/' + UU, kat = typeof KATAD === 'function' ? KATAD(UU) : '';
  const gor = (GAL[UU] || [p[5]]).map((x) => IMG(x));
  const tanim = (META[UU] || (document.querySelector('#rich') || {}).textContent || '').trim().slice(0, 500);
  const o = VARY[UU];
  const teklif = (f, st, ad) => ({ '@type': 'Offer', url, priceCurrency: 'TRY', price: Number(f).toFixed(2), availability: st ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', itemCondition: 'https://schema.org/NewCondition', ...(ad ? { name: ad } : {}), seller: { '@type': 'Organization', name: 'Tohum Express' },
    shippingDetails: { '@type': 'OfferShippingDetails', shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'TR' }, shippingRate: { '@type': 'MonetaryAmount', value: f >= 975 ? 0 : 110, currency: 'TRY' } } });
  Object.assign(d, { '@id': url + '#urun', url, name: p[0], description: tanim, image: gor, category: kat, brand: { '@type': 'Brand', name: p[1] || 'Tohum Express' },
    offers: o ? o.v.map(([v, f, e, st]) => teklif(f, st, p[0] + ' – ' + v)) : teklif(p[2], p[4]) });
  sc.textContent = JSON.stringify(d);
  const b = document.createElement('script'); b.type = 'application/ld+json';
  b.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Ana sayfa', item: 'https://tohumexpress.com/' }, { '@type': 'ListItem', position: 2, name: kat, item: 'https://tohumexpress.com/tohumexpress-kategori.html?k=' + (KATK[kat] || 'sebze') }, { '@type': 'ListItem', position: 3, name: p[0], item: url }] });
  if (![...document.querySelectorAll('script[type="application/ld+json"]')].some((x) => /"BreadcrumbList"/.test(x.textContent))) document.head.appendChild(b); // sunucuda yazıldıysa ikinci kez eklenmez
})();</script>
</body>""", 1)
    if ad == URN and 'KANONIK' not in s:
        s = s.replace('</body>', "<script>/* KANONIK */ (() => { const l = document.createElement('link'); l.rel = 'canonical'; l.href = 'https://tohumexpress.com/' + UU; document.head.appendChild(l); })();</script>\n</body>", 1)
    if ad == URN and 'YUKLENDI' not in s:
        s = s.replace('</body>', "<script>/* YUKLENDI */ document.documentElement.classList.remove('ygl');</script>\n</body>", 1)
    # IMG_DONUSUM: görsel adresleri dış adres (API ile eklenen ürün) de olabilir
    if 'const IMG = ' in s or ad != ANA:
        s = re.sub(r'CDN \+ (\w+(?:\[[^\]]+\])*\[5\])', r'IMG(\1)', s)
        s = re.sub(r'CDN \+ (im|x)\b', r'IMG(\1)', s)
        if 'IMG(' in s and 'const IMG = ' not in s:
            s = re.sub(r"(const CDN ?= ?'https://cdn\.myikas\.com/images/';)", r"\1 const IMG = (x) => /^https?:\/\//.test(x || '') ? x : CDN.concat(x);", s, count=1)
    # Sayfa başlıklarında "Taslak" yazmasın
    s = re.sub(r'(<title>[^<]*?)\s*—\s*(?:Taslak|Ana Sayfa Taslağı|Ürün Sayfası Taslağı)(</title>)', r'\1\2', s)
    # Canlı alan adında üyelik girişi henüz yok: giriş düğmeleri bilgi verir
    if ad == GIR and 'UYELIK_YAKINDA' not in s:  # üyelik tamamlanınca uyelik.py ile değişecek
        s = s.replace('</body>', """<script>/* UYELIK_YAKINDA */ if (!/workers\\.dev$|localhost/.test(location.hostname)) document.querySelectorAll('button.go').forEach((b) => b.onclick = (e) => { e.preventDefault(); let m = b.parentElement.querySelector('.uy-not'); if (!m) { m = document.createElement('p'); m.className = 'uy-not'; m.style.cssText = 'margin:10px 0 0;background:#fff8e6;border:1px solid #f3dfb0;color:#7a5a00;border-radius:10px;padding:10px 12px;font-size:14px'; b.after(m); } m.innerHTML = 'Üyelik sistemimiz çok yakında açılıyor. Siparişlerinizi şimdilik üye olmadan verebilir, sipariş durumunuzu <a href=\\'https://wa.me/905051182929\\' style=\\'color:#1f6b3a;font-weight:700\\'>WhatsApp</a>\\'tan sorabilirsiniz.'; });</script>
</body>""", 1)
    # Ana sayfa: kurum bilgisi (ORG_LD) — ad, adres, telefon, sosyal medya (sameAs)
    if ad.endswith('ana-sayfa.html') and '<head>' in s:
        s = re.sub(r'<!-- ORG_LD -->.*?</script>\n?', '', s, flags=re.S)
        s = s.replace('</head>', '<!-- ORG_LD --><script type="application/ld+json">' + json.dumps({'@context': 'https://schema.org', '@type': 'OnlineStore', 'name': 'Tohum Express', 'url': 'https://tohumexpress.com/', 'logo': 'https://cdn.myikas.com/images/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp', 'telephone': '+90 505 118 29 29', 'email': 'info@hasturkgubre.com.tr', 'address': {'@type': 'PostalAddress', 'streetAddress': 'Kızılcaali Mah., Karakoçan Çıkmazı Sk. No:7/1', 'addressLocality': 'Çatalca', 'addressRegion': 'İstanbul', 'postalCode': '34540', 'addressCountry': 'TR'}, 'parentOrganization': {'@type': 'Organization', 'name': 'HasTürk Gübre'}, 'sameAs': ['https://www.instagram.com/hasturkgubre', 'https://www.facebook.com/hasturkgubre', 'https://www.youtube.com/@hasturkgubre']}, ensure_ascii=False) + '</script>\n</head>', 1)
    # Google Analytics 4 + çerez tercihi (CEREZ_ONAY): kullanıcı kararıyla ölçüm varsayılan açık; "Reddet" ölçümü durdurur
    # ve _ga çerezlerini siler; "Kabul" ya da seçim yapmamak ölçümü sürdürür.
    if not re.search(r'panel|eposta', ad) and '<head>' in s:
        s = re.sub(r'<!-- GA4_BAS -->.*?<!-- GA4_SON -->\n?', '', s, flags=re.S)
        s = re.sub(r'<!-- CEREZ_BAS -->.*?<!-- CEREZ_SON -->\n?', '', s, flags=re.S)
        s = s.replace('</head>', """<!-- GA4_BAS --><script data-ga4>window.dataLayer = window.dataLayer || []; function gtag() { dataLayer.push(arguments); }
(function () { var c = null; try { c = localStorage.getItem('te_cerez'); } catch (e) {} var k = c === 'red' ? 'denied' : 'granted'; // kullanıcı kararı: ölçüm varsayılan açık, reddedince durur ve çerezler silinir
  gtag('consent', 'default', { analytics_storage: k, ad_storage: k, ad_user_data: k, ad_personalization: k, functionality_storage: 'granted', security_storage: 'granted', wait_for_update: 500 }); })();
if (/(^|\\.)tohumexpress\\.com$/.test(location.hostname)) { var g = document.createElement('script'); g.async = true; g.src = 'https://www.googletagmanager.com/gtag/js?id=G-VXNYPX0TR6'; document.head.appendChild(g); }
gtag('js', new Date()); gtag('config', 'G-VXNYPX0TR6');
window.teGA = function (ev, p) { try { gtag('event', ev, Object.assign({ currency: 'TRY' }, p)); } catch (e) {} };
window.teKalem = function (k, n) { var u = (window.URUN || {})[k] || (typeof URUN !== 'undefined' ? URUN[k] : null); if (!u) return null; var p = String(k).split('|'); return { item_id: p[0], item_name: u[0], item_brand: u[1] || undefined, item_variant: p[1] || undefined, price: u[2], quantity: n || 1 }; };</script><!-- GA4_SON -->
</head>""", 1)
        s = s.replace('</body>', """<!-- CEREZ_BAS --><div id="teCerez" role="dialog" aria-live="polite" aria-label="Çerez tercihi" hidden><div class="tc-ic"><p>Sitemizde çerezler kullanıyoruz; ölçüm çerezlerini reddedebilirsiniz. <a href="/gizlilik-politikasi">Çerez Politikası</a></p><div class="tc-d"><button type="button" data-tc="red">Reddet</button><button type="button" data-tc="kabul" class="tc-k">Kabul et</button></div></div></div>
<style>#teCerez{position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;display:flex;justify-content:center;pointer-events:none}#teCerez[hidden]{display:none}#teCerez .tc-ic{pointer-events:auto;max-width:600px;width:100%;background:#fff;border:1px solid #dfe5dc;border-radius:12px;box-shadow:0 8px 24px rgba(16,40,24,.14);padding:9px 10px 9px 14px;display:flex;gap:10px;align-items:center;font-size:13px;line-height:1.4;color:#3b4a3c}#teCerez p{margin:0;flex:1}#teCerez a{color:#1f6b3a;text-decoration:underline;white-space:nowrap}#teCerez .tc-d{display:flex;gap:6px;flex:none}#teCerez button{height:32px;padding:0 12px;border-radius:8px;border:1px solid #1f6b3a;background:#fff;color:#1f6b3a;font:inherit;font-weight:700;cursor:pointer}#teCerez .tc-k{background:#1f6b3a;color:#fff}@media(max-width:700px){#teCerez{left:8px;right:8px;bottom:68px}#teCerez .tc-ic{padding:8px 8px 8px 12px;font-size:12.5px}}</style>
<script>(function () { var el = document.getElementById('teCerez'); if (!el) return; var c = null; try { c = localStorage.getItem('te_cerez'); } catch (e) {} if (!c) el.hidden = false;
  var sil = function () { document.cookie.split(';').forEach(function (x) { var a = x.split('=')[0].trim(); if (/^_ga|^_gid|^_gat/.test(a)) ['', '.tohumexpress.com', 'tohumexpress.com'].forEach(function (d) { document.cookie = a + '=; Max-Age=0; path=/' + (d ? '; domain=' + d : ''); }); }); };
  el.addEventListener('click', function (e) { var b = e.target.closest('[data-tc]'); if (!b) return; var k = b.getAttribute('data-tc'); try { localStorage.setItem('te_cerez', k); localStorage.setItem('te_cerez_t', new Date().toISOString()); } catch (er) {}
    var v = k === 'kabul' ? 'granted' : 'denied'; try { gtag('consent', 'update', { analytics_storage: v, ad_storage: v, ad_user_data: v, ad_personalization: v }); } catch (er) {} if (k === 'red') sil(); el.hidden = true; });
  window.teCerezAc = function () { el.hidden = false; }; })();</script><!-- CEREZ_SON -->
</body>""", 1)
    # Ürün Bul (arama penceresi): müşteri sayfalarında; panel ve e-posta önizlemelerinde yok
    if 'URUNBUL' not in s and not re.search(r'panel|eposta', ad) and '</body>' in s:
        s = s.replace('</body>', """<!-- URUNBUL --><script src="/urunbul/kopru.js"></script><script src="/urunbul/pm-search.js" async data-json="/urunbul/products.json" data-menu-json="/urunbul/menu.json" data-akfab="off" data-ak="off" data-collect="off" data-dmenu="off" data-footer="off" data-catpage="off"></script>
</body>""", 1)
    if ad == URN and 'GALERI_KAYDIR v2' not in s:
        s = s.replace('</body>', """<style>/* GALERI_KAYDIR */ .main-im { touch-action: pan-y; cursor: grab; user-select: none; overflow: hidden; } .main-im.surukle { cursor: grabbing; } .main-im img { -webkit-user-drag: none; will-change: transform; backface-visibility: hidden; } .main-im img.gk-yan { pointer-events: none; }</style>
<script>/* GALERI_KAYDIR v2: kaydırmalı galeri. Görseller önceden çözülür; sürüklerken yan görsel parmakla gelir, bırakınca yerine oturur (boşluk/sıçrama yok). */ (function () {
  const m = document.querySelector('.main-im'), im = document.getElementById('mainImg'); if (!m || !im || typeof show !== 'function') return; im.draggable = false;
  const SURE = 280, EGRI = 'cubic-bezier(.2,.75,.25,1)';
  const hazir = {}; const yukle = (u) => hazir[u] || (hazir[u] = new Promise((r) => { const x = new Image(); x.decoding = 'async'; x.onload = x.onerror = () => r(u); x.src = u; if (x.decode) x.decode().then(() => r(u), () => {}); }));
  const onYukle = () => { try { const L = IM.slice(); const s = (cur + 1) % L.length, o = (cur - 1 + L.length) % L.length; [s, o, ...L.keys()].forEach((i) => L[i] && yukle(L[i])); } catch (e) {} };
  if (document.readyState === 'complete') setTimeout(onYukle, 300); else addEventListener('load', () => setTimeout(onYukle, 300));
  m.addEventListener('pointerenter', onYukle, { once: true }); m.addEventListener('touchstart', onYukle, { once: true, passive: true });
  const yan = im.cloneNode(false); yan.removeAttribute('id'); yan.removeAttribute('fetchpriority'); yan.className = 'gk-yan'; yan.alt = ''; yan.setAttribute('aria-hidden', 'true'); yan.draggable = false;
  let mesgul = false, x0 = null, y0 = 0, dx = 0, yatay = null, hedef = null, yon = 0;
  const W = () => m.clientWidth;
  const konum = (el, x, anim) => { el.style.transition = anim ? `transform ${SURE}ms ${EGRI}` : 'none'; el.style.transform = x ? `translateX(${x}px)` : ''; };
  const yanHazirla = (n, y) => { if (n === hedef && yan.isConnected) return; hedef = n; yon = y; yan.setAttribute('style', im.getAttribute('style') || ''); yan.src = IM[n]; konum(yan, y * W(), false); if (!yan.isConnected) m.insertBefore(yan, im.nextSibling); };
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
  let sira = null; // geçiş sürerken gelen tıklama: bitince yapılır
  const bitir = async (n) => { show(n); try { await im.decode(); } catch (e) {} konum(im, 0, false); yan.remove(); hedef = null; mesgul = false; if (sira) { const q = sira; sira = null; git(q[0](), q[1]); } };
  async function git(n, y) {
    if (!IM || IM.length < 2) return; if (mesgul) { const y0 = y; sira = [() => cur + y0, y0]; return; } n = (n + IM.length) % IM.length; if (n === cur) return; mesgul = true;
    await Promise.race([yukle(IM[n]), bekle(1200)]);
    yanHazirla(n, y); void yan.offsetWidth; konum(im, -y * W(), true); konum(yan, 0, true); await bekle(SURE + 20); await bitir(n);
  }
  // Ok düğmeleri ve küçük görseller de aynı geçişi kullanır
  m.addEventListener('click', (e) => { const b = e.target.closest('.nav'); if (!b) return; e.stopPropagation(); e.preventDefault(); git(cur + (b.classList.contains('r') ? 1 : -1), b.classList.contains('r') ? 1 : -1); }, true);
  const th = document.querySelector('.thumbs'); if (th) th.addEventListener('click', (e) => { const b = e.target.closest('button[data-i]'); if (!b) return; e.stopPropagation(); const n = +b.dataset.i; if (n !== cur) git(n, n > cur ? 1 : -1); }, true);
  // Sürükleme / parmakla kaydırma
  m.addEventListener('pointerdown', (e) => { if (mesgul || e.target.closest('button') || !IM || IM.length < 2) return; x0 = e.clientX; y0 = e.clientY; dx = 0; yatay = null; });
  m.addEventListener('pointermove', (e) => { if (x0 === null) return; dx = e.clientX - x0; const dy = e.clientY - y0;
    if (yatay === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) { yatay = Math.abs(dx) > Math.abs(dy); if (yatay) { m.classList.add('surukle'); try { m.setPointerCapture(e.pointerId); } catch (er) {} } else { x0 = null; return; } }
    if (!yatay) return; e.preventDefault();
    const y = dx < 0 ? 1 : -1; yanHazirla((cur + y + IM.length) % IM.length, y);
    konum(im, dx, false); konum(yan, dx + y * W(), false); });
  const birak = async () => { if (x0 === null) return; x0 = null; m.classList.remove('surukle'); if (!yatay) { yatay = null; return; } yatay = null;
    const esik = Math.min(70, W() * .18);
    if (hedef !== null && Math.abs(dx) > esik) { mesgul = true; const n = hedef; konum(im, -yon * W(), true); konum(yan, 0, true); await bekle(SURE + 20); await bitir(n); }
    else { konum(im, 0, true); if (hedef !== null) konum(yan, yon * W(), true); await bekle(SURE + 20); if (!mesgul) { yan.remove(); hedef = null; } } };
  ['pointerup', 'pointercancel'].forEach((ev) => m.addEventListener(ev, birak));
  m.addEventListener('click', (e) => { if (Math.abs(dx) > 8 && !e.target.closest('button')) { e.preventDefault(); e.stopPropagation(); dx = 0; } }, true);
  addEventListener('keydown', (e) => { if (/input|textarea|select/i.test((document.activeElement || {}).tagName || '')) return; if (e.key === 'ArrowRight') git(cur + 1, 1); else if (e.key === 'ArrowLeft') git(cur - 1, -1); });
})();</script>
</body>""", 1)
    if ad == URN and 'GA4_URUN' not in s:
        s = s.replace('</body>', """<script>/* GA4_URUN */ addEventListener('load', function () { try { var k = typeof UU !== 'undefined' ? UU : null, i = k && teKalem(k, 1); if (i) teGA('view_item', { value: i.price, items: [i] }); } catch (e) {} });</script>
</body>""", 1)
    if ad == 'tohumexpress-odeme.html' and 'GA4_ODEME' not in s:
        s = s.replace('</body>', """<script>/* GA4_ODEME */ addEventListener('load', function () { try { var L = JSON.parse(sessionStorage.getItem('teSepet') || '[]').map(function (x) { return teKalem(x[0], x[1]); }).filter(Boolean); if (L.length) teGA('begin_checkout', { value: L.reduce(function (t, x) { return t + x.price * x.quantity; }, 0), items: L }); } catch (e) {} });</script>
</body>""", 1)
    return s

for f in sorted(glob.glob(T + 'tohumexpress-*.html')):
    ad = os.path.basename(f); s = open(f).read(); y = isle(s, ad)
    if y != s: open(f, 'w').write(y)
    kalan = re.findall(r'<a\b[^>]*href="#"[^>]*>\s*([^<]{0,30})', y)
    print(ad, 'kalan #:', len(kalan), sorted(set(x.strip() for x in kalan))[:25])
