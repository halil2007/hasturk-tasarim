#!/usr/bin/env python3
# Yeni ürün: HG Premium Elenmiş Kırmızı Pomza Lav Taşı 35 Lt (KV katalog, "yeni" ürün). Bilgiler kullanıcıdan ve ürün görselinden:
# HG, 35 Lt ±%10, 895 TL, KDV %20, stok kodu HG-KPZ-35L. Kategori: Dekoratif Taşlar. Beyaz çuval. Kullanıcı isteği: tane boyutu (mm) ve ücretsiz kargo yazılmaz.
# Rakip açıklamasındaki doğrulanamayan/yanlış iddialar ("%100 organik", "yüksek su tutma", ağırlık) alınmadı.
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-kirmizipomza.py [--kv] [--stok 1000]
import importlib.util, json, os, sys, uuid, datetime
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
S = 'hg-premium-elenmis-kirmizi-pomza-lav-tasi-35-lt'; AD = 'HG Premium Elenmiş Kırmızı Pomza Lav Taşı 35 Lt'; G = '953a2786-2703-4f73-8ce6-cd126f76e942/' + S
arg = lambda a: sys.argv[sys.argv.index(a) + 1] if a in sys.argv else None
ACIK = (
 f'<p><strong>{AD}</strong>, elenmiş doğal volkanik lav taşıdır. Gözenekli yapısı saksı ve bahçe karışımlarında <strong>fazla suyun süzülmesini ve köklerin havalanmasını</strong> sağlar; '
 'toprağın sıkışıp çamurlaşmasını önler. Kırmızı-kahve rengi sayesinde saksı, teraryum ve bahçede dekoratif yüzey örtüsü olarak da kullanılır. '
 'Kaktüs, sukulent, bonsai ve kuru ortam seven bitkilerin karışımlarına uygundur.</p>'
 '<h2>Teknik özellikler</h2><table><tr><th>Marka</th><td>HG</td></tr><tr><th>Ürün</th><td>Kırmızı pomza (volkanik lav taşı), elenmiş</td></tr>'
 '<tr><th>Renk</th><td>Kırmızı-kahve tonları</td></tr><tr><th>Hacim</th><td>35 litre (±%10)</td></tr><tr><th>Ambalaj</th><td>Beyaz çuval</td></tr></table>'
 '<p><strong>Not:</strong> Ürün beyaz çuvalda gönderilmektedir.</p>'
 '<h2>Kırmızı lav taşı ne işe yarar?</h2><ul>'
 '<li><strong>Drenaj:</strong> Taneler arasındaki boşluklar fazla suyun akmasını sağlar; kök çürümesine yol açan su birikmesini azaltır.</li>'
 '<li><strong>Havalanma:</strong> Karışıma hava boşluğu kazandırır, kökler oksijene daha kolay ulaşır.</li>'
 '<li><strong>Kalıcı yapı:</strong> Mineraldir; çürümez, zamanla sıkışmaz. Karışımın yapısını uzun süre korur.</li>'
 '<li><strong>Dekoratif görünüm:</strong> Doğal kırmızı tonu yeşil yaprakla belirgin bir zıtlık oluşturur; saksı ve bahçe yüzeyini düzenli gösterir.</li></ul>'
 '<h2>Nerede ve nasıl kullanılır?</h2>'
 '<table><tr><th>Kullanım</th><th>Nasıl</th></tr>'
 '<tr><td>Kaktüs ve sukulent karışımı</td><td>Saksı toprağıyla karıştırın; kuru seven bitkilerde taş oranı genellikle karışımın üçte biri ile yarısı arasında tutulur.</td></tr>'
 '<tr><td>Bonsai</td><td>Akadama, çam kabuğu ya da toprakla karıştırılarak süzülen bir ortam hazırlanır.</td></tr>'
 '<tr><td>Teraryum</td><td>Kabın dibine drenaj katmanı olarak serilir, üzerine yetiştirme ortamı konur; üst yüzeyde süs katmanı olarak da kullanılır.</td></tr>'
 '<tr><td>Saksı dibi drenaj katmanı</td><td>Saksının dibine birkaç santim serilir, üzerine toprak konur.</td></tr>'
 '<tr><td>Yüzey örtüsü (malç)</td><td>Saksı ya da bahçe yüzeyine ince bir katman serilir; toprağın kabuk bağlamasını ve sıçrayan suyla yaprakların kirlenmesini azaltır.</td></tr></table>'
 '<p><strong>İpucu:</strong> Kullanmadan önce taşları suda çalkalamak, çuvalda oluşabilecek tozu giderir ve rengini canlı gösterir.</p>'
 '<h2>Kırmızı mı, beyaz pomza mı?</h2>'
 '<p>İkisi de volkanik taştır ve karışımda aynı işi görür: süzdürür, havalandırır, sıkışmayı önler. Seçim çoğunlukla <strong>renk ve görünüme</strong> göre yapılır: '
 'kırmızı lav taşı sıcak ve dikkat çekici bir yüzey verir, <a href="/hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt">beyaz pomza</a> ise açık ve sade bir görünüm sağlar. '
 'Hafif bir karışım isteniyorsa <a href="/kategori?k=toprak&amp;alt2=Perlit">perlit</a> de kullanılabilir.</p>'
 '<h3>Sık sorulanlar</h3>'
 '<p><strong>Kırmızı lav taşı toprağın yerine geçer mi?</strong> Hayır. Besin içermez; toprağa ya da yetiştirme karışımına katılarak yapısını iyileştirir ya da yüzeye serilir.</p>'
 '<p><strong>Rengi bitkiye ya da toprağa geçer mi?</strong> Taşın rengi doğaldır; boya içermez. İlk yıkamada toz nedeniyle su renklenebilir.</p>'
 '<p><strong>Hacimde ±%10 ne demek?</strong> Doğal taş olduğu için çuvaldaki hacim tane dağılımına göre 35 litreden yüzde 10 kadar sapabilir.</p>')
C = {'yeni': True, 'aktif': True, 'urun_id': str(uuid.uuid4()), 'id': str(uuid.uuid4()), 'ad': AD, 'marka': 'HG', 'kategori': 'toprak',
     'alt': ['Toprak Düzenleyiciler ve Katkı Maddeleri'], 'fiyat': 895, 'eski': None, 'stok': int(arg("--stok") or 0), 'kdv': 20, 'sku': 'HG-KPZ-35L', 'barkod': '',
     'img': G + '/image_540.webp', 'galeri': [G + '/image_1080.webp'], 'aciklama': ACIK,
     'metab': 'Kırmızı Pomza Lav Taşı 35 Lt – HG Premium Elenmiş',
     'meta': 'Elenmiş kırmızı volkanik lav taşı, 35 litre. Kaktüs, sukulent, bonsai ve teraryumda drenaj ve havalanma sağlar; saksı ve bahçede dekoratif örtüdür.',
     'guncelleme': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')}
print(len(C['metab']), len(C['meta']))
if '--kv' in sys.argv:
    K = json.loads(E.istek('GET', '/values/katalog'))
    if S in K:
        C['urun_id'], C['id'] = K[S].get('urun_id', C['urun_id']), K[S].get('id', C['id'])
        if not arg('--stok'): C['stok'] = K[S].get('stok', C['stok'])
    K[S] = C; E.istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode()); print('KV yazıldı:', S)
