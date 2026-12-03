# Pet Shop: telefon yan menüsü ve Ürün Bul (yalnız bu tema; TE ve ilaclamapompasi çıktısı değişmez).
# petshop-sablon.py donustur() sonunda uygula() çağrılır. Biçim menu.css, davranış menu.js'tedir.
#  - Yan menü (#mMenu .pan): logo + kapat, arama, Ürün Bul, fotoğraflı tür kartları (akordeon alt kategoriler),
#    hesap/favori/sepet/blog/hakkımızda/iletişim, altta telefon ve WhatsApp. Ürünü olmayan tür ve alt kategori istemcide gizlenir.
#  - Ürün Bul: tür → ihtiyaç → alt kategori/ürünler; veri yalnız Pet Shop kategori ağacı (PSM) ve sayfanın ürünleri (CANLI/URUN).
#    TE'nin /urunbul uçları ve pm-search.js kullanılmaz; tohum kategorileri bu yüzden hiç görünmez.
import html as H, json, os, re

D = os.path.dirname(os.path.abspath(__file__))
CSS = open(os.path.join(D, 'menu.css'), encoding='utf-8').read()
JS = open(os.path.join(D, 'menu.js'), encoding='utf-8').read()

def _svg(yol, cls=''):
    return (f'<svg{" class=" + chr(34) + cls + chr(34) if cls else ""} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">{yol}</svg>')
IK = {
    'kapat': '<path d="M6 6l12 12M18 6 6 18"/>',
    'ara': '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    'bul': '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M8 10.5h5M10.5 8v5"/>',
    'ok': '<path d="m9 6 6 6-6 6"/>',
    'asagi': '<path d="m6 9 6 6 6-6"/>',
    'hesap': '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    'favori': '<path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.8 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.3 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z"/>',
    'sepet': '<path d="M3 4h2l2.2 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>',
    'blog': '<path d="M5 4h11l3 3v13H5z"/><path d="M9 10h6M9 14h6M9 18h4"/>',
    'bilgi': '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    'posta': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    'tel': '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    'wa': '<path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3 3z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.1-2.1l.8-1-1-2z"/>',
}
TEL, TEL_G, WA = 'tel:+905051182929', '0505 118 29 29', 'https://wa.me/905051182929'

# İhtiyaç grupları: alt kategori adından (kategoriler.json'da alt kategoriye "ihtiyac" yazılırsa o geçerli)
IHT = [('saglik', 'Vitamin ve bakım', r'vitamin|ek besin|macun|mineral|bakım ürün|su düzenleyici|şampuan|tüy'),
       ('mama', 'Mama ve ödül', r'mama|yem|ödül|kraker|kemirme|ot ve saman'),
       ('kum', 'Kum ve hijyen', r'kumu|talaş|taban|koku|hijyen|tuvalet'),
       ('aksesuar', 'Aksesuar ve ekipman', r'')]
def ihtiyac(b):
    if b.get('ihtiyac') in [k for k, _, _ in IHT]: return b['ihtiyac']
    for k, _, rx in IHT:
        if rx and re.search(rx, b['ad'], re.I): return k
    return 'aksesuar'

def veri(AGAC, foto, KLINK, KISA):
    return {'t': [{'k': a['slug'], 'ad': KISA(a), 'tam': a['ad'], 'kisa': a.get('kisa', ''), 'f': foto('kat-' + a['slug']), 'l': KLINK(a),
                   'a': [[b['ad'], KLINK(a, b), ihtiyac(b)] for b in a.get('alt', [])]} for a in AGAC],
            'i': [[k, ad] for k in ('mama', 'kum', 'aksesuar', 'saglik') for k2, ad, _ in IHT if k2 == k],  # gösterim sırası
            'p': ['kedi maması', 'kedi kumu', 'köpek maması', 'ödül maması', 'yavru', 'tasma']}

def panel(AGAC, foto, foto_alt, KLINK, KISA, LOGO):
    e = H.escape
    tur = ''
    for a in AGAC:
        k = e(a['slug'])
        alt = ''.join(f'<li data-alt="{e(b["ad"])}"><a href="{e(KLINK(a, b))}">{e(b["ad"])}<small class="psm-n" aria-hidden="true"></small></a></li>' for b in a.get('alt', []))
        tur += (f'<li class="psm-tur" data-k="{k}"><button type="button" class="psm-tb" id="psmB-{k}" aria-expanded="false" aria-controls="psmA-{k}">'
                f'<img src="{foto("kat-" + a["slug"])}" alt="" width="56" height="56" loading="lazy" decoding="async">'
                f'<span class="psm-tx"><b>{e(KISA(a))}</b><small>{e(a.get("kisa", ""))}</small></span>{_svg(IK["asagi"], "psm-ok")}</button>'
                f'<div class="psm-alt" id="psmA-{k}" role="region" aria-labelledby="psmB-{k}"><div class="psm-ic"><ul>'
                f'<li class="psm-hep"><a href="{e(KLINK(a))}">Tüm {e(KISA(a).lower())} ürünleri<small class="psm-n" aria-hidden="true"></small></a></li>{alt}</ul></div></div></li>')
    link = ''.join(f'<li><a href="{u}">{_svg(IK[i])}<span>{t}</span>{ek}</a></li>' for u, i, t, ek in (
        ('/hesabim', 'hesap', 'Hesabım', ''), ('/hesabim#favori', 'favori', 'Favorilerim', ''),
        ('/sepet', 'sepet', 'Sepetim', '<b class="psm-cnt" hidden></b>'), ('/blog', 'blog', 'Blog', ''),
        ('/hakkimizda', 'bilgi', 'Hakkımızda', ''), ('/iletisim', 'posta', 'İletişim', '')))
    return ('<nav class="pan psm" id="psmPan" aria-label="Menü" role="dialog" aria-modal="true">'
            f'<div class="psm-ust"><a class="psm-logo" href="/" aria-label="Ana sayfa">{LOGO}</a>'
            f'<button type="button" class="kap psm-kap" aria-label="Menüyü kapat">{_svg(IK["kapat"])}</button></div>'
            '<div class="psm-govde">'
            f'<form class="psm-ara" role="search" action="/kategori" method="get"><label class="psm-gz" for="psmQ">Ürün ara</label>{_svg(IK["ara"])}'
            '<input id="psmQ" type="search" name="q" placeholder="Ürün ya da marka ara" autocomplete="off" enterkeyhint="search"><button type="submit">Ara</button></form>'
            f'<button type="button" class="psm-ub" data-psub>{_svg(IK["bul"], "psm-ubi")}<span><b>Ürün Bul</b><small>Türe ve ihtiyaca göre seçin</small></span>{_svg(IK["ok"], "psm-ok")}</button>'
            '<h2 class="psm-bl" id="psmTurB">Evcil dostunuz için</h2>'
            f'<ul class="psm-turler" aria-labelledby="psmTurB">{tur}</ul>'
            f'<a class="psm-hepsi" href="/kategori">Tüm ürünler{_svg(IK["ok"], "psm-ok")}</a>'
            f'<h2 class="psm-bl" id="psmHB">Hesap ve bilgi</h2><ul class="psm-link" aria-labelledby="psmHB">{link}</ul>'
            '</div>'
            f'<div class="psm-alt-bar"><a href="{TEL}">{_svg(IK["tel"])}<span><small>Bizi arayın</small><b>{TEL_G}</b></span></a>'
            f'<a href="{WA}" target="_blank" rel="noopener">{_svg(IK["wa"])}<span><small>Yazın</small><b>WhatsApp</b></span></a></div>'
            '</nav>')

UST = ('<li class="ps-ub"><button type="button" class="mdl" data-psub aria-haspopup="dialog">' + _svg(IK['bul'], 'ps-hb') + 'Ürün Bul</button></li>')

# menü dışında kalan tohum/ekim kalıntıları (üyelik formu bülten onayı)
KALINTI = [('Ekim zamanı hatırlatmaları ve yeni ürünlerden e-postayla haberdar olmak istiyorum.', 'Kampanya ve yeni ürünlerden e-postayla haberdar olmak istiyorum.')]

def uygula(h, f, AGAC, foto, foto_alt, KLINK, KISA, LOGO):
    for a, b in KALINTI: h = h.replace(a, b)
    mm = 'id="mMenu"' in h; un = '<nav class="ust-nav"' in h
    if not (mm or un): return h
    if mm:
        h = re.sub(r'<nav class="pan" aria-label="Menü">.*?</nav>(?=</div><!-- /mMenu -->)', lambda m: panel(AGAC, foto, foto_alt, KLINK, KISA, LOGO), h, count=1, flags=re.S)
        h = h.replace('<button class="burger" aria-label="Menü">', '<button class="burger" aria-label="Menüyü aç" aria-controls="psmPan" aria-expanded="false">', 1)
    if un:  # masaüstü üst menü: "Kategoriler"in yanında Ürün Bul
        i = h.find('<nav class="ust-nav"'); j = h.find('</ul></nav>', i)
        k = h.find('<li class="md ps-tur">', i)
        at = k if 0 < k < j else j
        if at > 0: h = h[:at] + UST + h[at:]
    PSM = json.dumps(veri(AGAC, foto, KLINK, KISA), ensure_ascii=False).replace('</', '<\\/')
    h = h.replace('</head>', '<style id="psmStil">' + CSS + '</style></head>', 1)
    i = h.rfind('</body>')
    ek = '<script>window.PSM=' + PSM + ';</script><script>' + JS + '</script>'
    return h[:i] + ek + h[i:] if i >= 0 else h + ek
