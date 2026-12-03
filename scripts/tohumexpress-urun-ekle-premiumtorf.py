#!/usr/bin/env python3
# Yeni ürün: HG Güçlendirilmiş Premium Torf 70 Lt (KV katalog, "yeni" ürün). Bilgiler kullanıcıdan ve ürün görselinden:
# HG, 70 Lt, 1495 TL, KDV %20; hacimce %30 cocopeat, %20 sphagnum torf, %30 tarım perliti, %20 solucan gübresi; pH nötre yakın;
# kullanım / karıştırarak kullanım / uygun olmadığı alanlar kullanıcının listesinden. Kategori: Topraklar (Genel Kullanım ve Saksı) + Torf. Beyaz çuval.
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-premiumtorf.py [--kv] [--stok 1000]
import importlib.util, json, os, sys, uuid, datetime
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
S = 'hg-guclendirilmis-premium-torf-70-lt'; AD = 'HG Güçlendirilmiş Premium Torf 70 Lt'; G = '953a2786-2703-4f73-8ce6-cd126f76e942/' + S
arg = lambda a: sys.argv[sys.argv.index(a) + 1] if a in sys.argv else None
ACIK = (
 f'<p><strong>{AD}</strong>; cocopeat, sphagnum torf, tarım perliti ve solucan gübresinden hazırlanmış, <strong>doğrudan kullanılabilen</strong> bir yetiştirme ortamıdır. '
 'Saksı ve iç mekân bitkileri, balkonda sebze ve aromatik bitkiler, fide yetiştirme, saksı değişimi ve yükseltilmiş bahçe yatakları için uygundur; toprak eklemeden kullanılır.</p>'
 '<h2>Karışımda neler var?</h2><table><tr><th>Bileşen</th><th>Oran (hacimce)</th><th>Karışımdaki görevi</th></tr>'
 '<tr><td>Cocopeat</td><td>%30</td><td>Suyu tutar, karışımı hafif ve gevşek tutar</td></tr>'
 '<tr><td>Sphagnum torf</td><td>%20</td><td>Nemi dengeler, köklerin rahat yayıldığı yumuşak bir yapı verir</td></tr>'
 '<tr><td>Tarım perliti</td><td>%30</td><td>Fazla suyun süzülmesini ve köklerin havalanmasını sağlar</td></tr>'
 '<tr><td>Solucan gübresi</td><td>%20</td><td>Organik madde ve besin desteği sağlar</td></tr></table>'
 '<h2>Teknik özellikler</h2><table><tr><th>Marka</th><td>HG</td></tr><tr><th>Hacim</th><td>70 litre</td></tr><tr><th>pH</th><td>Nötre yakın</td></tr>'
 '<tr><th>Kullanım</th><td>Doğrudan kullanıma hazır</td></tr><tr><th>Ambalaj</th><td>Beyaz çuval</td></tr></table>'
 '<p><strong>Not:</strong> Ürün beyaz çuvalda gönderilmektedir.</p>'
 '<h2>Doğrudan kullanılabileceği alanlar</h2><ul>'
 '<li><strong>Saksı ve iç mekân bitkileri:</strong> Salon bitkileri, çiçekler, sarmaşıklar, saksı ağaçları.</li>'
 '<li><strong>Balkon ve teras:</strong> Domates, biber, çilek, marul gibi sebze ve meyveler; fesleğen, nane, maydanoz gibi aromatik bitkiler.</li>'
 '<li><strong>Fide yetiştirme ve tohum çimlendirme:</strong> Viyolde ya da küçük saksıda sebze ve çiçek fidesi.</li>'
 '<li><strong>Saksı değişimi ve şaşırtma:</strong> Bitkiyi büyük saksıya alırken ya da fideyi yerine dikerken.</li>'
 '<li><strong>Sera ve hobi bahçesi:</strong> Saksılı ve torbalı sebze yetiştiriciliği.</li>'
 '<li><strong>Yükseltilmiş bahçe yatakları:</strong> Ahşap ve galvaniz bahçe kasaları, <a href="/kategori?k=yatak">sebze yatakları</a>.</li>'
 '<li><strong>Fidan dikimi:</strong> Meyve ve süs fidanlarında dikim çukurunu doldurmak için.</li></ul>'
 '<h2>Karıştırarak kullanılabileceği alanlar</h2><ul>'
 '<li><strong>Sukulent ve kaktüs:</strong> Aynı miktar <a href="/kategori?k=toprak&amp;alt2=Perlit">perlit</a> ya da pomza ekleyin; süzülme artar.</li>'
 '<li><strong>Monstera ve aroid bitkileri:</strong> Biraz çam kabuğu ekleyin; kökler daha iyi havalanır.</li></ul>'
 '<h2>Uygun olmadığı alanlar</h2><ul>'
 '<li><strong>Asit seven bitkiler:</strong> Yaban mersini, ortanca, açelya ve kamelya düşük pH ister; bu karışımın pH’ı nötre yakındır. Bu bitkiler için <a href="/hg-asidik-sphagnum-torfu-70-lt">HG Asidik Sphagnum Torfu</a> uygundur.</li>'
 '<li><strong>Orkide:</strong> Orkidenin kökü havada durur, toprakta değil; çam kabuğu ortamı gerekir.</li>'
 '<li><strong>Topraksız (hidroponik) tarım:</strong> Solucan gübresi besin kontrolünü bozar; gübresiz bir cocopeat–perlit karışımı gerekir.</li></ul>'
 '<h3>Sık sorulanlar</h3>'
 '<p><strong>Toprakla karıştırmam gerekir mi?</strong> Hayır. Karışım doğrudan kullanıma hazırdır; yalnız sukulent, kaktüs ve aroid bitkilerinde yukarıdaki eklemeler önerilir.</p>'
 '<p><strong>İçinde gübre var mı?</strong> Evet. Karışımın hacimce %20’si solucan gübresidir.</p>'
 '<p><strong>Yaban mersini ve ortanca için kullanılır mı?</strong> Hayır. Bu bitkiler düşük pH ister; karışımın pH’ı nötre yakındır.</p>'
 '<p><strong>Hidroponik sistemde kullanılır mı?</strong> Hayır. Solucan gübresi içerdiği için topraksız tarıma uygun değildir.</p>')
C = {'yeni': True, 'aktif': True, 'urun_id': str(uuid.uuid4()), 'id': str(uuid.uuid4()), 'ad': AD, 'marka': 'HG', 'kategori': 'toprak',
     'alt': ['Genel Kullanım ve Saksı Toprakları', 'Toprak Düzenleyiciler ve Katkı Maddeleri'], 'fiyat': 1495, 'eski': None, 'stok': int(arg('--stok') or 1000), 'kdv': 20, 'sku': 'HG-PRM-70L', 'barkod': '',
     'img': G + '/image_540.webp', 'galeri': [G + '/image_1080.webp'], 'aciklama': ACIK,
     'metab': 'HG Güçlendirilmiş Premium Torf 70 Lt – Solucan Gübreli',
     'meta': 'Cocopeat, sphagnum torf, perlit ve solucan gübresiyle hazır karışım, 70 litre. Saksı, balkon sebzesi, fide ve bahçe yatakları için doğrudan kullanılır.',
     'guncelleme': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')}
print(len(C['metab']), len(C['meta']))
if '--kv' in sys.argv:
    K = json.loads(E.istek('GET', '/values/katalog'))
    if S in K:
        C['urun_id'], C['id'] = K[S].get('urun_id', C['urun_id']), K[S].get('id', C['id'])
        if not arg('--stok'): C['stok'] = K[S].get('stok', C['stok'])
    K[S] = C; E.istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode()); print('KV yazıldı:', S)
