#!/usr/bin/env python3
# Yeni ürün (Tohum Express): "Kendi Toprak Karışımını Oluştur – İstediğin Litrede (Sınırsız Sipariş)"
# Kaynak: kullanıcının HasTürk Gübre ürün sayfası (açıklama, görseller, 145 TL taban, bileşen litre fiyatları) + Dere Kumu ve Zeolit.
# Bileşen/fiyat listesi: veri/tohumexpress/toprak-karisim.json. Bu betik:
#   1) Kişiselleştirme seti "toprak-karisim" (KV kisisel-setler): her bileşen için "evet" kutucuğu (kimliği Bilge Bey tarif
#      anahtarı) + seçilince görünen "<kimlik>-l" litre seçimi (fiyat litreye göre eklenir) + "Bitki / Not" yazı alanı;
#      enAz: 1 (bileşensiz sipariş verilemez).
#   2) Katalog ürünü (KV katalog, "yeni" ürün), kisisel = "toprak-karisim".
#   3) veri/tohumexpress/yeni-urunler-site.json satırı (Ürün Bul ve site listeleri; ardından scripts/tohumexpress-urunbul-veri.py).
# Açıklamada HasTürk metnindeki bilgiler korundu; "%100 organik" (perlit/pomza mineraldir) yazılmadı, fiyatı olmayan Meşe Odunu
# Külü bileşen listesine alınmadı.
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-karisim.py [--kv] [--stok 1000]
import importlib.util, json, os, sys, uuid, datetime, html
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
arg = lambda a: sys.argv[sys.argv.index(a) + 1] if a in sys.argv else None
V = json.load(open(os.path.join(KOK, 'veri/tohumexpress/toprak-karisim.json'), encoding='utf-8'))
S = V['slug']; AD = 'Kendi Toprak Karışımını Oluştur – İstediğin Litrede (Sınırsız Sipariş)'; SET = 'toprak-karisim'
M = 'dcff75f6-d4ea-4a7a-8726-d44f86a1aac5/'
GOR = ['691c4e82-c36f-4b7f-a546-32056da7202e', '99329ccd-31d0-4756-a523-695a84343e31', '5538d092-81ab-4383-8537-0fe176f99a46', '703b5879-3190-4419-b592-5d01f9604187',
       '6196c0dc-f6e3-4f2a-b7d2-28d3aeb996f7', '6ac50532-7fa3-49a9-96c6-245e2d5f4717', 'f77677ce-b61a-4a3c-b962-510d50abf11b', '4a7bb78f-c335-482f-911a-75de221899c1',
       'c789363b-757d-4428-8385-1834b4473d6f', 'c5dca011-2da9-4095-9060-f9e73b906a18']
for g in GOR: assert os.path.exists(os.path.join(KOK, 'veri/tohumexpress/gorsel', M + g + '.webp')), g

def lt(x):  # "0.5" → "0,5 Litre"
    return (x.replace('.', ',') if '.' in x else x) + ' Litre'

# ---- 1) Kişiselleştirme seti ----
sec = []
for i, a in enumerate(V['adimlar'], 1):
    for b in a['bilesen']:
        sec.append({'id': b['k'], 'tur': 'evet', 'baslik': b['ad'], 'aciklama': f"{i}. adım · {a['ad']}: {b['not']}", 'zorunlu': False, 'degerler': [], 'fiyat': 0,
                    'min': 0, 'max': 0, 'uzunluk': 0, 'kosul': None})
        sec.append({'id': b['k'] + '-l', 'tur': 'secim', 'baslik': b['ad'] + ' – litre', 'aciklama': '', 'zorunlu': True,
                    'degerler': [{'ad': lt(l), 'fiyat': round(f, 2)} for l, f in sorted(b['d'].items(), key=lambda kv: float(kv[0]))],
                    'fiyat': 0, 'min': 0, 'max': 0, 'uzunluk': 0, 'kosul': {'secenek': b['k'], 'deger': ''}})
sec.append({'id': 'not', 'tur': 'yazi', 'baslik': 'Bitki / Not', 'aciklama': 'İsteğe bağlı: karışımı hangi bitki için hazırladığınızı yazabilirsiniz.', 'zorunlu': False,
            'degerler': [], 'fiyat': 0, 'min': 0, 'max': 0, 'uzunluk': 250, 'kosul': None})
assert len(sec) <= 60 and all(len(x['degerler']) <= 80 and len(x['id']) <= 20 for x in sec)
SETK = {'id': SET, 'ad': 'Kendi toprak karışımı', 'enAz': 1,
        'aciklama': 'Kullanmak istediğiniz bileşenleri işaretleyin ve her biri için litre seçin. Seçtiğiniz her bileşenin fiyatı hazırlama ücretine eklenir; hepsi tek karışım hâlinde gönderilir.',
        'secenekler': sec}

# ---- 2) Açıklama ----
def tablo(a):
    return ''.join(f"<tr><td>{html.escape(b['ad'])}</td><td>{html.escape(b['not'])}</td></tr>" for b in a['bilesen'])
A1, A2, A3 = V['adimlar']
ACIK = (
 f'<p><strong>{html.escape(AD)}</strong> ile saksı, balkon kasası, bahçe yatağı ya da sera için toprağı kendi bileşenlerinizle, istediğiniz litrede hazırlatırsınız. '
 'Torf, cocopeat, orman toprağı, perlit, pomza, zeolit, solucan gübresi ve diğer bileşenlerden hangilerinin, kaçar litre olacağını siz seçersiniz; karışım siparişinizden sonra hazırlanır ve tek karışım olarak gönderilir.</p>'
 '<p>Hangi oranları seçeceğinizi bilmiyorsanız ürün sayfasındaki <strong>Bilge Bey toprağınızı hazırlasın</strong> düğmesini kullanın: bitkinizi ve istediğiniz litreyi yazın, '
 'Bilge Bey o bitkiye uygun karışım oranlarını hazırlar. Oranları dilediğiniz gibi değiştirip sepete ekleyebilirsiniz.</p>'
 '<h2>Nasıl sipariş verilir?</h2><ol>'
 '<li><strong>Bileşenleri işaretleyin.</strong> Kullanmak istediğiniz her bileşenin kutucuğunu işaretleyin.</li>'
 '<li><strong>Litre seçin.</strong> İşaretlediğiniz her bileşenin altında litre seçimi açılır; seçtiğiniz litrenin fiyatı hazırlama ücretine eklenir.</li>'
 '<li><strong>İsterseniz not yazın.</strong> "Bitki / Not" alanına karışımın hangi bitki için olduğunu yazabilirsiniz.</li>'
 '<li><strong>Sepete ekleyin.</strong> Toplam tutar seçimlerinize göre ürün sayfasında görünür.</li></ol>'
 '<p>En az bir bileşen seçilmelidir. Fiyat, 145 TL hazırlama ve karıştırma ücretine seçtiğiniz bileşenlerin litre fiyatlarının eklenmesiyle oluşur.</p>'
 f'<h2>1. adım: Temel yapı</h2><p>Karışımın gövdesini oluşturur; su tutma, hafiflik ve kök gelişimi büyük ölçüde bu seçime bağlıdır.</p>'
 f'<table><tr><th>Bileşen</th><th>Karışımdaki görevi</th></tr>{tablo(A1)}</table>'
 f'<h2>2. adım: Toprak düzenleyiciler</h2><p>Drenaj, havalanma ve su–besin tutma dengesini ayarlar. Perlit, pomza, dere kumu, zeolit, vermikülit ve bentonit mineraldir; çürümez.</p>'
 f'<table><tr><th>Bileşen</th><th>Karışımdaki görevi</th></tr>{tablo(A2)}</table>'
 f'<h2>3. adım: Organik besin</h2><p>Karışıma organik madde ve besin katar.</p>'
 f'<table><tr><th>Bileşen</th><th>Karışımdaki görevi</th></tr>{tablo(A3)}</table>'
 '<h2>Ne kadar karışım gerekir?</h2>'
 '<p>Miktar kilogramla değil <strong>hacimle (litre)</strong> belirlenir. Silindir biçimli bir saksının hacmi yaklaşık olarak '
 '<em>3,14 × yarıçap² × yükseklik ÷ 1000</em> formülüyle litre olarak bulunur (ölçüler santimetre). Dikdörtgen kasa ve yataklarda '
 '<em>en × boy × derinlik ÷ 1000</em> kullanılır. Örneğin 100 cm × 50 cm × 30 cm bir yatak yaklaşık 150 litre toprak alır. '
 'Karışım sulandıkça bir miktar oturduğu için hesaplanan hacmin biraz üstünde sipariş vermek uygundur.</p>'
 '<h2>Paketleme ve gönderim</h2><ul>'
 '<li>Karışım siparişinizden sonra, seçtiğiniz bileşen ve litrelerle taze hazırlanır.</li>'
 '<li>Beyaz çuvallarla gönderilir; her çuval en çok 25 kg olacak şekilde bölünür.</li>'
 '<li>Seçtiğiniz bileşenlerin tamamı tek karışım hâlinde gönderilir. Bileşenleri ayrı ayrı paketlenmiş isterseniz her birini sepete ayrı seçim olarak ekleyin.</li></ul>'
 '<h2>Hazır karışım da seçebilirsiniz</h2>'
 '<p>Bitkiye özel hazırlanmış karışımlar için <a href="/kategori?k=toprak&amp;alt=%C3%96zel%20Bitki%20Topraklar%C4%B1">Özel Bitki Toprakları</a>, '
 'sebze ve meyve için <a href="/kategori?k=toprak&amp;alt=Sebze%20ve%20Meyve%20Yeti%C5%9Ftirme%20Topraklar%C4%B1">Sebze ve Meyve Yetiştirme Toprakları</a> '
 'sayfalarına bakabilirsiniz.</p>'
 '<h3>Sık sorulanlar</h3>'
 '<p><strong>Hangi bileşenleri seçeceğimi bilmiyorum, ne yapmalıyım?</strong> Bilge Bey düğmesine bitkinizin adını yazın; oranları o hazırlar. '
 'Asit seven bitkilerde (yaban mersini, açelya, ortanca) asidik torf kullanılır, biochar eklenmez. Kaktüs ve sukulentte pomza, perlit ve dere kumu oranı yüksek tutulur.</p>'
 '<p><strong>Karışım ne kadar sürede hazırlanır?</strong> Karışım siparişten sonra hazırlandığı için hazır ürünlere göre gönderime biraz daha geç çıkabilir.</p>'
 '<p><strong>Toplam litre neden seçtiğim litrelerin toplamından az görünebilir?</strong> İnce taneli bileşenler iri tanelilerin arasındaki boşluklara yerleşir; '
 'karıştırınca toplam hacim, bileşenlerin hacimleri toplamından bir miktar az olabilir.</p>')
C = {'yeni': True, 'aktif': True, 'urun_id': str(uuid.uuid4()), 'id': str(uuid.uuid4()), 'ad': AD, 'marka': 'HG', 'kategori': 'toprak',
     'alt': ['Özel Amaçlı Ürünler ve Setler'], 'fiyat': V['taban'], 'eski': None, 'stok': int(arg('--stok') or 1000), 'kdv': 20, 'sku': 'HG-KARISIM', 'barkod': '',
     'img': M + GOR[0] + '/image_540.webp', 'galeri': [M + g + '/image_1080.webp' for g in GOR], 'aciklama': ACIK, 'kisisel': SET,
     'metab': 'Kendi Toprak Karışımını Oluştur – İstediğin Litrede',
     'meta': 'Torf, cocopeat, perlit, pomza, zeolit, solucan gübresi ve diğer bileşenlerle toprak karışımınızı istediğiniz litrede hazırlatın; oranları Bilge Bey önerir.',
     'guncelleme': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')}
print('meta', len(C['metab']), len(C['meta']), '· seçenek', len(sec))

# ---- 3) Site listesi (Ürün Bul, kategori) ----
yol = os.path.join(KOK, 'veri/tohumexpress/yeni-urunler-site.json')
Y = json.load(open(yol, encoding='utf-8'))
Y[S] = [AD, 'HG', float(V['taban']), None, 1, C['img'], C['alt'][0], 'toprak']
if '--deneme' not in sys.argv: open(yol, 'w', encoding='utf-8').write(json.dumps(Y, ensure_ascii=False, separators=(',', ':')))  # --deneme: dosyalara yazmaz (testler)
if '--yerel' in sys.argv:   # yerel deneme (wrangler dev --local): KV kayıtlarını dosyaya yazar
    json.dump({'urun': C, 'set': SETK}, open(arg('--yerel'), 'w', encoding='utf-8'), ensure_ascii=False)
if '--kv' in sys.argv:
    K = json.loads(E.istek('GET', '/values/katalog'))
    if S in K:
        C['urun_id'], C['id'] = K[S].get('urun_id', C['urun_id']), K[S].get('id', C['id'])
        if not arg('--stok'): C['stok'] = K[S].get('stok', C['stok'])
    import urllib.error
    try: KS = json.loads(E.istek('GET', '/values/kisisel-setler'))
    except urllib.error.HTTPError as h:   # yalnız "kayıt yok" boş liste sayılır; başka hata diğer setleri silmesin
        if h.code != 404: raise
        KS = []
    assert isinstance(KS, list)
    KS = [x for x in KS if x.get('id') != SET] + [SETK]
    E.istek('PUT', '/values/kisisel-setler', json.dumps(KS, ensure_ascii=False).encode()); print('KV kisisel-setler yazıldı:', SET)
    K[S] = C; E.istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode()); print('KV katalog yazıldı:', S)
