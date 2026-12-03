#!/usr/bin/env python3
# Yeni ürün: HG Vermikülit 50 Lt (KV katalog, "yeni" ürün). Bilgiler kullanıcıdan ve ürün görselinden:
# HG, 50 Lt, 0–2 mm ince tane, 1375 TL, KDV %20, stok kodu HG-VRM-50L. Kategori: Toprak Düzenleyiciler › Vermikülit. Beyaz çuval.
# Küçük paketler (5–40 Lt) ayrı üründe: hg-vermikulit (bağlantı verilir, arama niyeti çakışmasın diye meta "50 Lt, ince tane" odaklı).
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-vermikulit50.py [--kv] [--stok 1000]
import importlib.util, json, os, sys, uuid, datetime
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
S = 'hg-vermikulit-50-lt'; AD = 'HG Vermikülit 50 Lt'; G = '953a2786-2703-4f73-8ce6-cd126f76e942/' + S
arg = lambda a: sys.argv[sys.argv.index(a) + 1] if a in sys.argv else None
ACIK = (
 f'<p><strong>{AD}</strong>, ince taneli (0–2 mm) vermikülittir. Suyu ve besini bünyesinde tutup köklere yavaş verir, '
 'karışımı hafifletir ve havalandırır. İnce tanesi sayesinde en çok <strong>tohum örtüsü, çimlendirme ve fide karışımı</strong> hazırlamada kullanılır. '
 '50 litrelik çuval; sera, fide üretimi ve çok sayıda saksıyla çalışanlar için uygundur.</p>'
 '<h2>Teknik özellikler</h2><table><tr><th>Marka</th><td>HG</td></tr><tr><th>Ürün</th><td>Vermikülit (toprak düzenleyici)</td></tr>'
 '<tr><th>Tane boyutu</th><td>0–2 mm (ince)</td></tr><tr><th>Hacim</th><td>50 litre</td></tr><tr><th>Ambalaj</th><td>Beyaz çuval</td></tr></table>'
 '<p><strong>Not:</strong> Ürün beyaz çuvalda gönderilmektedir.</p>'
 '<h2>Vermikülit ne işe yarar?</h2><ul>'
 '<li><strong>Nemi tutar:</strong> Gözenekli, katmanlı yapısı suyu emer ve yavaş bırakır; tohum ve genç kökler kurumaz.</li>'
 '<li><strong>Besini tutar:</strong> Karışıma verilen gübrenin yıkanıp gitmesini azaltır.</li>'
 '<li><strong>Karışımı gevşetir:</strong> Toprağın sıkışmasını önler, köklerin yayılmasını kolaylaştırır.</li>'
 '<li><strong>Hafiftir:</strong> Saksı ve viyol ağırlığını artırmaz.</li></ul>'
 '<h2>Nerede ve nasıl kullanılır?</h2>'
 '<table><tr><th>Kullanım</th><th>Nasıl</th></tr>'
 '<tr><td>Tohum örtüsü</td><td>Ekilen tohumun üzerine ince bir katman serpin; nemi korur, kabuk bağlamayı önler, çimlenen filizin çıkışını kolaylaştırır.</td></tr>'
 '<tr><td>Çimlendirme ve fide karışımı</td><td>Torf ya da cocopeat ile karıştırın; viyol ve küçük saksılarda nemi dengeli tutar.</td></tr>'
 '<tr><td>Saksı toprağı iyileştirme</td><td>Kuruyan, çabuk su kaybeden saksı karışımlarına ekleyin.</td></tr>'
 '<tr><td>Çelikle köklendirme</td><td>Tek başına ya da perlitle karıştırılmış nemli ortam olarak kullanılır.</td></tr></table>'
 '<h2>Vermikülit mi, perlit mi?</h2>'
 '<p>İkisi de karışımı hafifletir, ancak görevleri farklıdır: <strong>vermikülit suyu tutar</strong>, <a href="/kategori?k=toprak&amp;alt2=Perlit">perlit</a> ise <strong>fazla suyu süzer</strong>. '
 'Nem isteyen tohum ve fideler için vermikülit; kaktüs, sukulent gibi kuru seven bitkilerde süzülmeyi artırmak için perlit tercih edilir. İkisi birlikte de kullanılabilir.</p>'
 '<h3>Sık sorulanlar</h3>'
 '<p><strong>0–2 mm ne anlama gelir?</strong> Tanelerin en fazla 2 milimetre olduğunu, yani ince sınıf olduğunu gösterir. İnce tane, tohumun üzerini eşit örter ve küçük viyol gözlerine kolayca dolar.</p>'
 '<p><strong>Tek başına bitki yetiştirmede kullanılır mı?</strong> Çimlendirme ve çelik köklendirmede kullanılabilir; bitkiyi uzun süre büyütmek için torf, cocopeat ya da toprakla karıştırılması gerekir.</p>'
 '<p><strong>Daha küçük paket var mı?</strong> 5, 10, 20 ve 40 litrelik paketler için <a href="/hg-vermikulit">HG Vermikülit</a> sayfasına bakabilirsiniz.</p>')
C = {'yeni': True, 'aktif': True, 'urun_id': str(uuid.uuid4()), 'id': str(uuid.uuid4()), 'ad': AD, 'marka': 'HG', 'kategori': 'toprak',
     'alt': ['Toprak Düzenleyiciler ve Katkı Maddeleri'], 'fiyat': 1375, 'eski': None, 'stok': int(arg('--stok') or 1000), 'kdv': 20, 'sku': 'HG-VRM-50L', 'barkod': '',
     'img': G + '/image_540.webp', 'galeri': [G + '/image_1080.webp'], 'aciklama': ACIK,
     'metab': 'HG Vermikülit 50 Lt – İnce Tane 0–2 mm',
     'meta': 'İnce taneli (0–2 mm) vermikülit, 50 litre. Tohum örtüsü, çimlendirme ve fide karışımı için; suyu tutup köklere yavaş verir.',
     'guncelleme': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')}
print(len(C['metab']), len(C['meta']))
if '--kv' in sys.argv:
    K = json.loads(E.istek('GET', '/values/katalog'))
    if S in K:
        C['urun_id'], C['id'] = K[S].get('urun_id', C['urun_id']), K[S].get('id', C['id'])
        if not arg('--stok'): C['stok'] = K[S].get('stok', C['stok'])
    K[S] = C; E.istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode()); print('KV yazıldı:', S)
