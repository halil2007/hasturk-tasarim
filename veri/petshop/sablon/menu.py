# Pet Shop: Ürün Bul, canlı arama ve yüzen Ürün Bul düğmesi (yalnız bu tema; TE, ilaclamapompasi ve Giyim çıktısı değişmez:
# Giyim, eski adım adım Ürün Bul'un dondurulmuş kopyasını kullanır, veri/giyim/sablon/ub-menu.*).
# petshop-sablon.py donustur() sonunda uygula() çağrılır. Biçim menu.css, davranış menu.js, arama çekirdeği ubara.js'tedir.
#  - Telefonda soldan açılan yan menü kaldırılır; hamburger doğrudan tam ekran Ürün Bul'u açar (geri tuşu kapatır).
#    Gerekli bağlantılar (Hesabım, Favoriler, Blog, Hakkımızda, İletişim, telefon/WhatsApp) Ürün Bul'un en altındadır.
#  - Ürün Bul tek ekrandır: arama kutusu + hızlı süzgeç çipleri + yazdıkça/seçtikçe anında değişen sonuç listesi
#    (küçük görsel, marka, ad, fiyat, stok durumu, sepete ekle). Çipler katalogdan üretilir: tür (PSM ağacı), ürün tipi
#    (ozellik.js psOz: kuru/yaş/ödül; mama dışı ürünlerde alt kategorinin ihtiyaç grubu), yaş ve özel ihtiyaç (psOz), stok.
#    Sonuç yoksa: süzgeç uyarısı, yazım önerisi (kopke → köpek), kelimelerin bir kısmıyla eşleşenler, mağazadaki markalar.
#    Klavye: ↓/↑ arama kutusu ile sonuçlar arasında, Enter ürüne gider, Esc kapatır. TE'nin /urunbul uçları kullanılmaz.
#  - Arama (ubara.js): Türkçe harf, büyük/küçük harf ve kelime sırası duyarsız; kelime başından eşleşir, ek ve birkaç eş anlam tolere edilir.
#    Kategori sayfasındaki ?q= araması da aynı eşleşmeyi kullanır (petshop-sablon.py arama_ekle).
#  - Masaüstü üst menüde "Kategoriler" mega menüsü aynen kalır, yanına Ürün Bul düğmesi eklenir.
import json, os, re

D = os.path.dirname(os.path.abspath(__file__))
CSS = open(os.path.join(D, 'menu.css'), encoding='utf-8').read()
JS = open(os.path.join(D, 'menu.js'), encoding='utf-8').read()
ARA_JS = open(os.path.join(D, 'ubara.js'), encoding='utf-8').read()

def _svg(yol, cls=''):
    return (f'<svg{" class=" + chr(34) + cls + chr(34) if cls else ""} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">{yol}</svg>')
BUL = '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M8 10.5h5M10.5 8v5"/>'

# İhtiyaç grupları: alt kategori adından (kategoriler.json'da alt kategoriye "ihtiyac" yazılırsa o geçerli)
IHT = [('saglik', 'Vitamin ve bakım', r'vitamin|ek besin|macun|mineral|bakım ürün|su düzenleyici|şampuan|tüy'),
       ('mama', 'Mama ve ödül', r'mama|yem|ödül|kraker|kemirme|ot ve saman'),
       ('kum', 'Kum ve hijyen', r'kumu|talaş|taban|koku|hijyen|tuvalet'),
       ('aksesuar', 'Aksesuar', r'')]
def ihtiyac(b):
    if b.get('ihtiyac') in [k for k, _, _ in IHT]: return b['ihtiyac']
    for k, _, rx in IHT:
        if rx and re.search(rx, b['ad'], re.I): return k
    return 'aksesuar'

def veri(AGAC, foto, KLINK, KISA):
    return {'t': [{'k': a['slug'], 'ad': KISA(a), 'tam': a['ad'], 'kisa': a.get('kisa', ''), 'f': foto('kat-' + a['slug']), 'l': KLINK(a),
                   'a': [[b['ad'], KLINK(a, b), ihtiyac(b)] for b in a.get('alt', [])]} for a in AGAC],
            'i': [[k, ad] for k in ('mama', 'kum', 'aksesuar', 'saglik') for k2, ad, _ in IHT if k2 == k]}  # gösterim sırası

UST = '<li class="ps-ub"><button type="button" class="mdl" data-psub aria-haspopup="dialog">' + _svg(BUL, 'ps-hb') + 'Ürün Bul</button></li>'
FAB = '<button type="button" class="psub-fab" data-psub aria-haspopup="dialog" aria-label="Ürün Bul: türe ve ihtiyaca göre ürün seçin">' + _svg(BUL) + '<span>Ürün Bul</span></button>'
FAB_YOK = ('sepet', 'odeme')  # yüzen düğme gösterilmez

# menü dışında kalan tohum/ekim kalıntıları (üyelik formu bülten onayı)
KALINTI = [('Ekim zamanı hatırlatmaları ve yeni ürünlerden e-postayla haberdar olmak istiyorum.', 'Kampanya ve yeni ürünlerden e-postayla haberdar olmak istiyorum.')]

def uygula(h, f, AGAC, foto, foto_alt, KLINK, KISA, LOGO):
    for a, b in KALINTI: h = h.replace(a, b)
    if 'id="mMenu"' not in h and '<nav class="ust-nav"' not in h: return h
    # telefon yan menüsü kaldırılır; hamburger Ürün Bul'u açar (menu.js, yakalama evresinde)
    h = re.sub(r'<div class="mmenu" id="mMenu".*?<!-- /mMenu -->', '', h, count=1, flags=re.S)
    h = h.replace('<button class="burger" aria-label="Menü">', '<button class="burger" type="button" aria-label="Ürün Bul\'u aç" aria-haspopup="dialog" aria-controls="psUB" aria-expanded="false">', 1)
    if '<nav class="ust-nav"' in h:  # masaüstü üst menü: "Kategoriler"in yanında Ürün Bul
        i = h.find('<nav class="ust-nav"'); j = h.find('</ul></nav>', i)
        k = h.find('<li class="md ps-tur">', i)
        at = k if 0 < k < j else j
        if at > 0: h = h[:at] + UST + h[at:]
    PSM = json.dumps(veri(AGAC, foto, KLINK, KISA), ensure_ascii=False).replace('</', '<\\/')
    h = h.replace('</head>', '<style id="psmStil">' + CSS + '</style><script>' + ARA_JS + '</script></head>', 1)  # arama çekirdeği başta: kategori sayfasının ?q= araması da kullanır
    i = h.rfind('</body>')
    ek = ('' if f in FAB_YOK else FAB) + '<script>window.PSM=' + PSM + ';</script><script>' + JS + '</script>'
    return h[:i] + ek + h[i:] if i >= 0 else h + ek
