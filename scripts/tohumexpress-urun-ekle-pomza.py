#!/usr/bin/env python3
# Yeni ürün: HG Premium Elenmiş Beyaz Pomza Volkanik Taş 4-8 mm 35 Lt (KV katalog, "yeni" ürün). Bilgiler kullanıcıdan ve ürün görselinden:
# HG, 4-8 mm, 35 Lt ±%10, 895 TL, KDV %20. Kategori: Toprak Düzenleyiciler › Dekoratif Taşlar. Beyaz çuval.
# Rakip açıklamasındaki doğrulanamayan iddialar (ağırlık, "ağır metal içermez", "koku yapmaz") alınmadı.
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-pomza.py [--kv] [--stok 1000]
import importlib.util, json, os, sys, uuid, datetime
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
S = 'hg-premium-elenmis-beyaz-pomza-4-8-mm-35-lt'; AD = 'HG Premium Elenmiş Beyaz Pomza Volkanik Taş 4-8 mm 35 Lt'; G = '953a2786-2703-4f73-8ce6-cd126f76e942/' + S
arg = lambda a: sys.argv[sys.argv.index(a) + 1] if a in sys.argv else None
ACIK = (
 f'<p><strong>{AD}</strong>, 4-8 mm tane boyutunda elenmiş doğal volkanik taştır. Gözenekli yapısı sayesinde saksı ve bahçe karışımlarında '
 '<strong>fazla suyun süzülmesini ve köklerin havalanmasını</strong> sağlar; toprağın sıkışıp çamurlaşmasını önler. Elendiği için tozu ve ince parçası azdır, karışıma eşit dağılır. '
 'Kaktüs, sukulent, bonsai ve kuru ortam seven bitkilerin karışımlarında, saksı dibinde drenaj katmanı olarak ve saksı ya da bahçe yüzeyinde dekoratif örtü olarak kullanılır.</p>'
 '<h2>Teknik özellikler</h2><table><tr><th>Marka</th><td>HG</td></tr><tr><th>Ürün</th><td>Beyaz pomza (volkanik taş), elenmiş</td></tr>'
 '<tr><th>Tane boyutu</th><td>4-8 mm</td></tr><tr><th>Hacim</th><td>35 litre (±%10)</td></tr><tr><th>Ambalaj</th><td>Beyaz çuval</td></tr></table>'
 '<p><strong>Not:</strong> Ürün beyaz çuvalda gönderilmektedir.</p>'
 '<h2>Pomza taşı ne işe yarar?</h2><ul>'
 '<li><strong>Drenaj:</strong> Taneler arasındaki boşluklar fazla suyun hızla akmasını sağlar; kök çürümesine yol açan su birikmesini azaltır.</li>'
 '<li><strong>Havalanma:</strong> Karışıma hava boşluğu kazandırır, kökler oksijene daha kolay ulaşır.</li>'
 '<li><strong>Kalıcı yapı:</strong> Mineraldir; çürümez, zamanla ufalanıp sıkışmaz. Karışımın yapısını uzun süre korur.</li>'
 '<li><strong>Yerinde kalır:</strong> Perlitten ağırdır; sulamada yüzeye çıkıp dağılmaz.</li></ul>'
 '<h2>Nerede ve nasıl kullanılır?</h2>'
 '<table><tr><th>Kullanım</th><th>Nasıl</th></tr>'
 '<tr><td>Kaktüs ve sukulent karışımı</td><td>Saksı toprağıyla karıştırın; kuru seven bitkilerde pomza oranı genellikle karışımın üçte biri ile yarısı arasında tutulur.</td></tr>'
 '<tr><td>Bonsai</td><td>Akadama, çam kabuğu ya da toprakla karıştırılarak süzülen bir ortam hazırlanır.</td></tr>'
 '<tr><td>Saksı dibi drenaj katmanı</td><td>Saksının dibine birkaç santim serilir, üzerine toprak konur.</td></tr>'
 '<tr><td>Ağır toprağı iyileştirme</td><td>Killi, çabuk sıkışan saksı ve bahçe toprağına karıştırılarak geçirgenlik artırılır.</td></tr>'
 '<tr><td>Yüzey örtüsü (malç)</td><td>Saksı ya da bahçe yüzeyine ince bir katman serilir; toprağın yüzeyde kabuk bağlamasını ve sıçrayan suyla yaprakların kirlenmesini azaltır, temiz bir görünüm verir.</td></tr></table>'
 '<p><strong>İpucu:</strong> Kullanmadan önce taşları suda çalkalamak, çuvalda oluşabilecek tozu giderir.</p>'
 '<h2>Pomza mı, perlit mi?</h2>'
 '<p>İkisi de karışımı süzdürür ve havalandırır. <strong>Pomza</strong> daha ağır ve dayanıklıdır; yerinde kalır, ezilmez, yüzey örtüsü olarak da kullanılabilir. '
 '<a href="/kategori?k=toprak&amp;alt2=Perlit">Perlit</a> ise çok hafiftir; büyük hacimli karışımlarda saksıyı ağırlaştırmamak için tercih edilir. '
 'Suyu tutması istenen tohum ve fide karışımlarında ise <a href="/kategori?k=toprak&amp;alt2=Vermik%C3%BClit">vermikülit</a> kullanılır.</p>'
 '<h3>Sık sorulanlar</h3>'
 '<p><strong>4-8 mm hangi bitkiler için uygun?</strong> Orta tane boyutudur; kaktüs, sukulent ve bonsai karışımlarında, orta ve büyük saksılarda drenaj katmanında ve yüzey örtüsünde kullanılır.</p>'
 '<p><strong>Pomza toprağın yerine geçer mi?</strong> Hayır. Pomza besin içermez; toprağa ya da yetiştirme karışımına katılarak yapısını iyileştirir.</p>'
 '<p><strong>Hacimde ±%10 ne demek?</strong> Doğal taş olduğu için çuvaldaki hacim tane dağılımına göre 35 litreden yüzde 10 kadar sapabilir.</p>')
C = {'yeni': True, 'aktif': True, 'urun_id': str(uuid.uuid4()), 'id': str(uuid.uuid4()), 'ad': AD, 'marka': 'HG', 'kategori': 'toprak',
     'alt': ['Toprak Düzenleyiciler ve Katkı Maddeleri'], 'fiyat': 895, 'eski': None, 'stok': int(arg('--stok') or 1000), 'kdv': 20, 'sku': 'HG-PMZ-35L', 'barkod': '',
     'img': G + '/image_540.webp', 'galeri': [G + '/image_1080.webp'], 'aciklama': ACIK,
     'metab': 'Beyaz Pomza Taşı 4-8 mm 35 Lt – HG Premium Elenmiş',
     'meta': 'Elenmiş 4-8 mm beyaz pomza taşı, 35 litre. Kaktüs, sukulent ve bonsai karışımlarında drenaj ve havalanma sağlar; saksı yüzeyinde örtü olarak da kullanılır.',
     'guncelleme': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')}
print(len(C['metab']), len(C['meta']))
if '--kv' in sys.argv:
    K = json.loads(E.istek('GET', '/values/katalog'))
    if S in K:
        C['urun_id'], C['id'] = K[S].get('urun_id', C['urun_id']), K[S].get('id', C['id'])
        if not arg('--stok'): C['stok'] = K[S].get('stok', C['stok'])
    K[S] = C; E.istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode()); print('KV yazıldı:', S)
