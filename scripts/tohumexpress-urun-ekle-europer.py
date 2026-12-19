#!/usr/bin/env python3
# Yeni ürün (Tohum Express): Europer Garden Perlite 2–8 mm Kalın Tarım Perliti, 100 Lt / 200 Lt (2 × 100 Lt) seçenekli tek ürün.
# Kaynak: perlitmarket.com/europer (19 Aralık 2026) ürün sayfaları EU-0001 (799 TL) ve EU-0002 (1399 TL): ad, tane boyu, hacim, paket,
# üretici, çuval üzerindeki "Premium Quality" ve "Dust Free" ibareleri, kullanım alanları. Fiyat ve stok kodu Perlit Market ile aynı.
# Perlit Market'in kargo satırı (hepsiJET, kargo dahil) alınmadı: TE'de mağazanın kendi kargo kuralı geçerli.
# Görseller veri/tohumexpress/gorsel/953a…/europer-garden-perlite-2-8-mm-kalin-tarim-perliti*.webp (Perlit Market ürün görselleri).
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-europer.py [--kv] [--stok 100]
import importlib.util, json, os, sys, uuid, datetime
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
S = 'europer-garden-perlite-2-8-mm-kalin-tarim-perliti'; AD = 'Europer Garden Perlite 2–8 mm Kalın Tarım Perliti'; G = '953a2786-2703-4f73-8ce6-cd126f76e942/' + S
arg = lambda a: sys.argv[sys.argv.index(a) + 1] if a in sys.argv else None
STOK = int(arg('--stok') or 100)
ACIK = (
 f'<p><strong>{AD}</strong>, Europer Perlit tarafından üretilen iri taneli tarım perlitidir. Volkanik kökenli perlit kayacı ısıl işlemle genleştirilerek '
 'hafif, gözenekli ve inorganik bir toprak düzenleyiciye dönüşür. Saksı ve bahçe toprağına karıştırıldığında <strong>havalanmayı ve drenajı artırır</strong>, '
 'toprağın sıkışmasını azaltır. <strong>100 litrelik</strong> tek çuval ya da iki çuvallık <strong>200 litre</strong> paket olarak seçilebilir.</p>'
 '<h2>Teknik özellikler</h2><table>'
 '<tr><th>Marka</th><td>Europer (Garden Perlite)</td></tr>'
 '<tr><th>Ürün</th><td>Kalın tarım perliti</td></tr>'
 '<tr><th>Tane boyu</th><td>2–8 mm</td></tr>'
 '<tr><th>Hacim</th><td>100 litre ya da 200 litre (2 × 100 litre)</td></tr>'
 '<tr><th>Ambalaj</th><td>100 litrelik çuval; çuval üzerinde «Premium Quality» ve «Dust Free» (tozsuz) ibareleri</td></tr>'
 '<tr><th>Üretici</th><td>Europer Perlit Kimya Madencilik İth. İhr. San. ve Tic. Ltd. Şti.</td></tr></table>'
 '<h2>Hangi paketi seçmeli?</h2><table><tr><th>Paket</th><th>Uygun iş</th></tr>'
 '<tr><td>100 Lt (1 çuval)</td><td>Birkaç büyük saksı, balkon ve teras kapları, küçük bir yükseltilmiş yatak</td></tr>'
 '<tr><td>200 Lt (2 × 100 Lt çuval)</td><td>Bahçe toprağını iyileştirme, sera ve fide işleri, birden çok yatak ya da geniş peyzaj alanı</td></tr></table>'
 '<h2>Kalın perlit ne işe yarar?</h2><ul>'
 '<li><strong>Kalıcı hava boşluğu:</strong> 2–8 mm’lik iri taneler toprakta uzun süre açık kalan boşluklar bırakır; kökler oksijene daha kolay ulaşır.</li>'
 '<li><strong>Drenaj:</strong> Fazla suyun süzülmesine yardım eder; saksı dibinde su birikmesini azaltır.</li>'
 '<li><strong>Sıkışmayı önleme:</strong> Ağır ve killi toprağı gevşetir, sulamadan sonra kabuk bağlamayı azaltır.</li>'
 '<li><strong>Kalıcı yapı:</strong> İnorganiktir, çürümez; karışımın yapısını uzun süre korur.</li></ul>'
 '<h2>Kalın mı, ince perlit mi?</h2><table><tr><th></th><th>Kalın perlit (bu ürün)</th><th>İnce perlit</th></tr>'
 '<tr><th>Tane boyu</th><td>2–8 mm</td><td>Yaklaşık 0,5–2 mm</td></tr>'
 '<tr><th>Öne çıktığı iş</th><td>Kalıcı hava boşluğu, hızlı süzülme</td><td>İnce ve düzgün dokulu harç</td></tr>'
 '<tr><th>Uygun yer</th><td>Büyük saksı, bahçe toprağı, yükseltilmiş yatak, drenaj katmanı, kaktüs harcı</td><td>Tohum çimlendirme, fide viyolü, küçük saksı</td></tr></table>'
 '<h2>Ne kadar perlit gerekir?</h2>'
 '<p>Gereken miktar, kabın hacmi ile karışımda istediğiniz perlit oranının çarpımıdır. Örneğin karışımın beşte biri (%20) perlit olacaksa:</p>'
 '<table><tr><th>Kap ya da alan</th><th>Toplam karışım</th><th>%20 perlit</th></tr>'
 '<tr><td>Orta boy saksı</td><td>20 litre</td><td>4 litre</td></tr>'
 '<tr><td>Büyük saksı</td><td>50 litre</td><td>10 litre</td></tr>'
 '<tr><td>120 × 60 × 30 cm yükseltilmiş yatak</td><td>216 litre</td><td>yaklaşık 43 litre</td></tr></table>'
 '<p>Böylece 100 litrelik bir çuval, %20 oranla yaklaşık 500 litre karışım hazırlamaya yeter. Kaktüs ve sukulent gibi kuru seven bitkilerde oran genellikle daha yüksek tutulur.</p>'
 '<h2>Nerelerde kullanılır?</h2><table><tr><th>Kullanım</th><th>Nasıl</th></tr>'
 '<tr><td>Saksı ve bahçe toprağı</td><td>Toprağa karıştırılarak havalanma ve süzülme artırılır.</td></tr>'
 '<tr><td>Drenaj katmanı</td><td>Saksı dibine ya da yükseltilmiş yatağın tabanına serilir, üzerine toprak konur.</td></tr>'
 '<tr><td>Kaktüs ve sukulent harcı</td><td>İyi süzülen toprak isteyen bitkiler için toprakla karıştırılır.</td></tr>'
 '<tr><td>Sera, fide ve peyzaj</td><td>Yetiştirme ortamına katılarak yapısı hafifletilir.</td></tr></table>'
 '<p>Karışım oranı bitkiye ve kullanılan toprağa göre değişir. Daha ince taneli bir perlit gerekiyorsa fide ve küçük saksı harçları için '
 '<a href="/kategori?k=toprak&amp;alt2=Perlit">perlit çeşitlerine</a> bakabilirsiniz.</p>'
 '<p><strong>İpucu:</strong> Çuvalı boşaltmadan önce perliti hafifçe nemlendirmek, karıştırırken oluşabilecek tozu daha da azaltır.</p>'
 '<h3>Sık sorulanlar</h3>'
 '<p><strong>Kalın perlit ile ince perlit arasındaki fark nedir?</strong> Bu ürünün taneleri 2–8 mm’dir. İri taneler büyük saksıda, bahçe toprağında ve drenaj '
 'katmanında daha kalıcı hava boşluğu bırakır; ince perlit (yaklaşık 0,5–2 mm) daha çok fide ve küçük saksı harçlarında kullanılır.</p>'
 '<p><strong>Perlit toz yapar mı?</strong> Çuvalın üzerinde «Dust Free» (tozsuz) ibaresi yer alır. Boşaltırken hafifçe nemlendirmek tozu yine de azaltır.</p>'
 '<p><strong>200 litre paket nasıl gelir?</strong> İki adet 100 litrelik çuval olarak gönderilir.</p>'
 '<p><strong>Perlit toprağın yerine geçer mi?</strong> Hayır. Besin içermez; toprağa ya da yetiştirme karışımına katılarak yapısını iyileştirir.</p>')
SIMDI = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
SEC = [
 {'deger': '100 Lt', 'fiyat': 799, 'eski': None, 'stok': STOK, 'var': True, 'img': G + '/image_540.webp', 'id': str(uuid.uuid4()), 'sku': 'EU-0001', 'barkod': ''},
 {'deger': '200 Lt (2 × 100 Lt)', 'fiyat': 1399, 'eski': None, 'stok': STOK, 'var': True, 'img': G + '-v-200-lt/image_540.webp', 'id': str(uuid.uuid4()), 'sku': 'EU-0002', 'barkod': ''}]
C = {'yeni': True, 'aktif': True, 'urun_id': str(uuid.uuid4()), 'id': str(uuid.uuid4()), 'ad': AD, 'marka': 'Europer', 'kategori': 'toprak',
     'alt': ['Toprak Düzenleyiciler ve Katkı Maddeleri'], 'fiyat': 799, 'eski': None, 'stok': STOK, 'kdv': 20, 'sku': 'EU-0001', 'barkod': '',
     'img': G + '/image_540.webp', 'galeri': [G + '/image_1080.webp', G + '-2/image_1080.webp', G + '-v-200-lt/image_1080.webp'],
     'secenekTip': 'Hacim', 'secenekler': SEC, 'aciklama': ACIK,
     'metab': 'Kalın Tarım Perliti 2–8 mm 100 Lt ve 200 Lt – Europer',
     'meta': 'Europer Garden Perlite 2–8 mm iri taneli tarım perliti; 100 Lt çuval ya da 200 Lt paket. Saksı, bahçe ve yükseltilmiş yatakta drenaj ve havalanma sağlar.',
     'guncelleme': SIMDI}
assert len(C['metab']) <= 60 and 120 <= len(C['meta']) <= 165, (len(C['metab']), len(C['meta']))
for g in C['galeri'] + [x['img'] for x in SEC]:
    assert os.path.exists(os.path.join(KOK, 'veri/tohumexpress/gorsel', g.rsplit('/', 1)[0] + '.webp')), g
print(len(C['metab']), len(C['meta']))

# Site dizini (kategori ızgarası) ve Perlit alt kategorisi
yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json'); Y = json.load(open(yol, encoding='utf-8'))
Y[S] = [AD, 'Europer', 799.0, None, 1 if STOK > 0 else 0, C['img'], C['alt'][0], 'toprak']
open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
yol = os.path.join(KOK, 'veri/tohumexpress/toprak-duzenleyici-alt.json'); A = json.load(open(yol, encoding='utf-8'))
if S not in A['alt']['Perlit']: A['alt']['Perlit'].append(S)
open(yol, 'w', encoding='utf-8').write(json.dumps(A, ensure_ascii=False, indent=1) + '\n')

if '--kv' in sys.argv:
    K = json.loads(E.istek('GET', '/values/katalog'))
    kod = {(x.get('sku') or '').upper() for s, c in K.items() if s != S and isinstance(c, dict) for x in [c] + (c.get('secenekler') or [])}
    assert not kod & {'EU-0001', 'EU-0002'}, 'SKU çakışması'
    if S in K:
        C['urun_id'], C['id'] = K[S].get('urun_id', C['urun_id']), K[S].get('id', C['id'])
        for a, b in zip(SEC, K[S].get('secenekler') or []):
            a['id'] = b.get('id', a['id'])
            if not arg('--stok'): a['stok'] = b.get('stok', a['stok'])
    K[S] = C; E.istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode()); print('KV yazıldı:', S)
