#!/usr/bin/env python3
# Yeni ürünler (Tohum Express): Europer Garden Perlite 2–8 mm Kalın Tarım Perliti — 100 Lt ve 200 Lt (2 × 100 Lt) İKİ AYRI ürün
# (kullanıcı isteği 19 Aralık 2026: varyantlı değil, ayrı ayrı dursun). İlk yayındaki tek, seçenekli kayıt (ESKI) --kv ile silinir.
# Kaynak: perlitmarket.com/europer (19 Aralık 2026) ürün sayfaları EU-0001 (799 TL) ve EU-0002 (1399 TL): ad, tane boyu, hacim, paket,
# üretici, çuval üzerindeki "Premium Quality" ve "Dust Free" ibareleri, kullanım alanları. Fiyat ve stok kodu Perlit Market ile aynı.
# Perlit Market'in kargo satırı (hepsiJET, kargo dahil) alınmadı: TE'de mağazanın kendi kargo kuralı geçerli.
# Görseller veri/tohumexpress/gorsel/953a…/europer-garden-perlite-2-8-mm-kalin-tarim-perliti*.webp (Perlit Market ürün görselleri).
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-europer.py [--kv] [--stok 100]
import importlib.util, json, os, sys, uuid, datetime
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
ESKI = 'europer-garden-perlite-2-8-mm-kalin-tarim-perliti'; G0 = '953a2786-2703-4f73-8ce6-cd126f76e942/' + ESKI
AD = 'Europer Garden Perlite 2–8 mm Kalın Tarım Perliti'
arg = lambda a: sys.argv[sys.argv.index(a) + 1] if a in sys.argv else None
STOK = int(arg('--stok') or 100)
S1 = ESKI + '-100-lt'; S2 = ESKI + '-200-lt'
def aciklama(n):
 ad = f'{AD} – {n} Litre'
 if n == 100:
  giris = (f'<p><strong>{ad}</strong>, Europer Perlit tarafından üretilen iri taneli tarım perlitinin tek çuvalıdır. Volkanik kökenli perlit kayacı ısıl işlemle genleştirilerek '
   'hafif, gözenekli ve inorganik bir toprak düzenleyiciye dönüşür. Saksı ve bahçe toprağına karıştırıldığında <strong>havalanmayı ve drenajı artırır</strong>, toprağın sıkışmasını azaltır. '
   '100 litre; büyük saksılar, balkon ve teras kapları ya da küçük bir yükseltilmiş yatak için yeterli bir miktardır.</p>')
  hacim, ek = '100 litre (tek çuval)', ''
 else:
  giris = (f'<p><strong>{ad}</strong>, Europer Perlit’in 2–8 mm iri taneli tarım perlitinden <strong>iki adet 100 litrelik çuval</strong> içeren pakettir. Volkanik kökenli perlit kayacı ısıl işlemle genleştirilerek '
   'hafif, gözenekli ve inorganik bir toprak düzenleyiciye dönüşür. Bahçe toprağını iyileştirme, sera ve fide işleri, birden çok yükseltilmiş yatak ya da geniş peyzaj alanı gibi '
   '<strong>büyük hacimli işler</strong> için uygundur; toprakta havalanmayı ve drenajı artırır, sıkışmayı azaltır.</p>')
  hacim, ek = '200 litre (2 × 100 litre çuval)', '<p><strong>200 litre paket nasıl gelir?</strong> İki adet 100 litrelik çuval olarak gönderilir.</p>'
 l1 = '100 Lt (1 çuval)' if n == 100 else f'<a href="/{S1}">100 Lt (1 çuval)</a>'
 l2 = '200 Lt (2 × 100 Lt çuval)' if n == 200 else f'<a href="/{S2}">200 Lt (2 × 100 Lt çuval)</a>'
 return (giris +
 '<h2>Teknik özellikler</h2><table>'
 '<tr><th>Marka</th><td>Europer (Garden Perlite)</td></tr>'
 '<tr><th>Ürün</th><td>Kalın tarım perliti</td></tr>'
 '<tr><th>Tane boyu</th><td>2–8 mm</td></tr>'
 f'<tr><th>Hacim</th><td>{hacim}</td></tr>'
 '<tr><th>Ambalaj</th><td>100 litrelik çuval; çuval üzerinde «Premium Quality» ve «Dust Free» (tozsuz) ibareleri</td></tr>'
 '<tr><th>Üretici</th><td>Europer Perlit Kimya Madencilik İth. İhr. San. ve Tic. Ltd. Şti.</td></tr></table>'
 '<h2>Hangi paketi seçmeli?</h2><table><tr><th>Paket</th><th>Uygun iş</th></tr>'
 f'<tr><td>{l1}</td><td>Birkaç büyük saksı, balkon ve teras kapları, küçük bir yükseltilmiş yatak</td></tr>'
 f'<tr><td>{l2}</td><td>Bahçe toprağını iyileştirme, sera ve fide işleri, birden çok yatak ya da geniş peyzaj alanı</td></tr></table>'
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
 '<p><strong>Perlit toprağın yerine geçer mi?</strong> Hayır. Besin içermez; toprağa ya da yetiştirme karışımına katılarak yapısını iyileştirir.</p>' + ek)
SIMDI = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
def kayit(n, s, fiyat, sku, img, galeri):
    C = {'yeni': True, 'aktif': True, 'urun_id': str(uuid.uuid4()), 'id': str(uuid.uuid4()), 'ad': f'{AD} – {n} Litre', 'marka': 'Europer', 'kategori': 'toprak',
         'alt': ['Toprak Düzenleyiciler ve Katkı Maddeleri'], 'fiyat': fiyat, 'eski': None, 'stok': STOK, 'kdv': 20, 'sku': sku, 'barkod': '',
         'img': img, 'galeri': galeri, 'aciklama': aciklama(n), 'guncelleme': SIMDI}
    if n == 100:
        C['metab'] = 'Kalın Tarım Perliti 2–8 mm 100 Litre – Europer'
        C['meta'] = 'Europer Garden Perlite 2–8 mm iri taneli tarım perliti, 100 litrelik çuval. Saksı, balkon ve bahçe toprağında drenaj, havalanma ve gevşeklik sağlar.'
    else:
        C['metab'] = 'Kalın Tarım Perliti 2–8 mm 200 Litre (2 Çuval) – Europer'
        C['meta'] = 'Europer Garden Perlite 2–8 mm kalın tarım perliti, 2 × 100 litre çuval. Bahçe, sera, fide ve yükseltilmiş yatakta drenaj ve havalanma için büyük paket.'
    assert len(C['metab']) <= 60 and 120 <= len(C['meta']) <= 165, (s, len(C['metab']), len(C['meta']))
    for g in C['galeri'] + [C['img']]:
        assert os.path.exists(os.path.join(KOK, 'veri/tohumexpress/gorsel', g.rsplit('/', 1)[0] + '.webp')), g
    return C
YENI = {S1: kayit(100, S1, 799, 'EU-0001', G0 + '/image_540.webp', [G0 + '/image_1080.webp', G0 + '-2/image_1080.webp']),
        S2: kayit(200, S2, 1399, 'EU-0002', G0 + '-v-200-lt/image_540.webp', [G0 + '-v-200-lt/image_1080.webp', G0 + '-2/image_1080.webp'])}
for s, C in YENI.items(): print(s, len(C['metab']), len(C['meta']))

# Site dizini (kategori ızgarası) ve Perlit alt kategorisi; eski tek kayıt çıkarılır
yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json'); Y = json.load(open(yol, encoding='utf-8')); Y.pop(ESKI, None)
for s, C in YENI.items(): Y[s] = [C['ad'], 'Europer', float(C['fiyat']), None, 1 if STOK > 0 else 0, C['img'], C['alt'][0], 'toprak']
open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))
yol = os.path.join(KOK, 'veri/tohumexpress/toprak-duzenleyici-alt.json'); A = json.load(open(yol, encoding='utf-8'))
A['alt']['Perlit'] = [x for x in A['alt']['Perlit'] if x != ESKI] + [s for s in YENI if s not in A['alt']['Perlit']]
open(yol, 'w', encoding='utf-8').write(json.dumps(A, ensure_ascii=False, indent=1) + '\n')

if '--kv' in sys.argv:
    K = json.loads(E.istek('GET', '/values/katalog'))
    kod = {(x.get('sku') or '').upper() for s, c in K.items() if s not in YENI and s != ESKI and isinstance(c, dict) for x in [c] + (c.get('secenekler') or [])}
    assert not kod & {'EU-0001', 'EU-0002'}, 'SKU çakışması'
    for s, C in YENI.items():
        if s in K:
            C['urun_id'], C['id'] = K[s].get('urun_id', C['urun_id']), K[s].get('id', C['id'])
            if not arg('--stok'): C['stok'] = K[s].get('stok', C['stok'])
        K[s] = C
    if K.pop(ESKI, None) is not None: print('eski seçenekli kayıt silindi:', ESKI)
    E.istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode()); print('KV yazıldı:', ', '.join(YENI))
