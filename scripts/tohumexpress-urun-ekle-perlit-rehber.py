#!/usr/bin/env python3
# Yeni ürün (yalnız Tohum Express): "Tarım Perliti Kullanım Rehberi – WhatsApp’tan Ücretsiz Talep Edin" (0 TL dijital ürün, PDF).
# Bilgiler kullanıcıdan (ad, fiyat 0, kategori Perlit, HasTürk sitesindeki açıklama) ve PDF'in kendisinden (27 sayfa, 20 bölüm, içindekiler).
# Teslim: sipariş tamamlanınca teşekkür sayfasında indirme bağlantısı + e-posta (dijital.js); ulaşamayan WhatsApp'tan ister (ad bu yüzden böyle).
# PDF depoda tutulmaz (büyük ikili dosya): --pdf ile verilir, KV'ye "dijital-dosya:<id>" olarak yüklenir.
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-perlit-rehber.py [--kv] [--pdf dosya.pdf]
import importlib.util, json, os, sys, uuid, datetime, secrets, urllib.request, urllib.error
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
S = 'tarim-perliti-kullanim-rehberi'; AD = 'Tarım Perliti Kullanım Rehberi – WhatsApp’tan Ücretsiz Talep Edin'; G = '953a2786-2703-4f73-8ce6-cd126f76e942/' + S
arg = lambda a: sys.argv[sys.argv.index(a) + 1] if a in sys.argv else None
SIMDI = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
ACIK = (
 '<p><strong>Tarım Perliti Kullanım Rehberi</strong>, HasTürk Gübre tarafından hazırlanmış <strong>ücretsiz, 27 sayfalık bir PDF</strong> rehberdir. '
 'Tarım perlitinin ne olduğunu, hangi tane boyutunun nerede kullanıldığını ve saksıdan tarlaya, fideden hidroponik sisteme kadar her alan için başlangıç karışım oranlarını tek kaynakta toplar.</p>'
 '<h2>Rehberi nasıl alırsınız?</h2><ol>'
 '<li>Ürünü sepete ekleyin ve siparişi tamamlayın. Toplam tutar 0 TL’dir; ödeme ve kargo adımı yoktur.</li>'
 '<li>Sipariş tamamlanınca PDF’in <strong>indirme bağlantısı aynı sayfada</strong> görünür.</li>'
 '<li>Aynı bağlantı <strong>e-posta adresinize</strong> de gönderilir; üyeyseniz Hesabım › Dijital ürünlerim bölümünde durur.</li>'
 '<li>İndirmede sorun yaşarsanız <strong>WhatsApp’tan yazın</strong>; rehberi size oradan gönderelim.</li></ol>'
 '<h2>Rehber bilgileri</h2><table><tr><th>Biçim</th><td>PDF (dijital ürün)</td></tr><tr><th>Sayfa</th><td>27</td></tr><tr><th>Dil</th><td>Türkçe</td></tr>'
 '<tr><th>Hazırlayan</th><td>HasTürk Gübre</td></tr><tr><th>Ücret</th><td>Ücretsiz</td></tr><tr><th>Teslim</th><td>Sipariş sonrası indirme bağlantısı ve e-posta</td></tr></table>'
 '<h2>Rehberde neler var?</h2>'
 '<table><tr><th>Bölüm</th><th>Konu</th></tr>'
 '<tr><td>Temel bilgi</td><td>Tarım perliti nedir, mineral bileşimi, ne işe yarar, doğru tane boyutu seçimi, kullanmadan önce yapılacaklar</td></tr>'
 '<tr><td>Saksı ve harç</td><td>İç ve dış mekân bitkileri için saksı toprağı ve yetiştirme harcı karışımları</td></tr>'
 '<tr><td>Bahçe ve tarla</td><td>Sıkışan, ağır ya da drenaj sorunu olan topraklarda uygulama miktarları</td></tr>'
 '<tr><td>Çim</td><td>Yeni çim ekimi öncesi tohum yatağı hazırlığı ve mevcut çim alanda uygulama</td></tr>'
 '<tr><td>Sebze ve meyve</td><td>Domates, biber, salatalık, çilek gibi ürünlerde sera, bahçe ve tarla kullanımı</td></tr>'
 '<tr><td>Fidan ve ağaç</td><td>Dikim çukuru için perlitli karışımlar</td></tr>'
 '<tr><td>Çoğaltma</td><td>Tohum çimlendirme ve çelik köklendirme ortamları, nem kontrolü</td></tr>'
 '<tr><td>Hidroponik</td><td>Topraksız tarımda perlitin yetiştirme ortamı olarak kullanımı</td></tr>'
 '<tr><td>Hızlı başvuru</td><td>Verim ve maliyet etkisi, yaygın hatalar, miktar hesaplama, kısa özet, hazır uygulama reçeteleri, sık sorulan sorular</td></tr>'
 '<tr><td>Kaynakça</td><td>Rehberin dayandığı kurumsal ve teknik kaynaklar</td></tr></table>'
 '<h2>Tarım perliti ne işe yarar?</h2>'
 '<p>Tarım perliti, ısıtılarak genleştirilmiş volkanik bir mineraldir. Yetiştirme ortamının sıkışmasını azaltır, kök bölgesinde hava dolaşımını destekler ve suyun ortamda daha dengeli dağılmasına yardımcı olur. '
 'Hafif olduğu için saksı ve harç karışımlarını ağırlaştırmadan geçirgen hale getirir. Rehber, bu etkilerin hangi oranlarla ve hangi tane boyutuyla elde edileceğini kullanım alanı başına anlatır. '
 'Perlit ürünleri için <a href="/kategori?k=toprak&amp;alt2=Perlit">Perlit</a> kategorisine bakabilirsiniz.</p>'
 '<h2>Kimler için hazırlandı?</h2><ul>'
 '<li>Profesyonel üreticiler ve sera yetiştiricileri</li><li>Fide ve fidan üreticileri</li><li>Peyzaj uygulayıcıları</li>'
 '<li>Hobi bahçıvanları ve saksıda bitki yetiştirenler</li><li>Topraksız tarımla ilgilenenler</li></ul>'
 '<p><strong>Not:</strong> Rehberdeki miktarlar genel başlangıç önerileridir; bitki türü, toprak yapısı, sulama suyu, iklim ve perlitin tane boyutu birlikte değerlendirilmelidir.</p>'
 '<h3>Sık sorulanlar</h3>'
 '<p><strong>Rehber gerçekten ücretsiz mi?</strong> Evet. Sipariş tutarı 0 TL’dir; kart ya da havale bilgisi istenmez, kargo ücreti yoktur.</p>'
 '<p><strong>Rehber bana nasıl ulaşır?</strong> Sipariş tamamlanınca indirme bağlantısı ekranda görünür ve e-posta adresinize gönderilir.</p>'
 '<p><strong>E-posta gelmezse ne yapmalıyım?</strong> Önce gereksiz (spam) klasörünüze bakın. Yine bulamazsanız WhatsApp’tan yazın; rehberi oradan gönderelim.</p>'
 '<p><strong>Basılı olarak gönderiliyor mu?</strong> Hayır. Rehber yalnız dijital (PDF) olarak verilir.</p>')
C = {'yeni': True, 'aktif': True, 'urun_id': str(uuid.uuid4()), 'id': str(uuid.uuid4()), 'ad': AD, 'marka': 'HasTürk', 'kategori': 'toprak',
     'alt': ['Toprak Düzenleyiciler ve Katkı Maddeleri'], 'fiyat': 0, 'eski': None, 'stok': 99999, 'kdv': 20, 'sku': '', 'barkod': '',
     'img': G + '/image_540.webp', 'galeri': [G + '/image_1080.webp'], 'aciklama': ACIK,
     'metab': 'Tarım Perliti Kullanım Rehberi – Ücretsiz PDF',
     'meta': 'Tarım perliti nedir, hangi tane boyutu nerede kullanılır? Saksı, tarla, çim, fide, çelik ve hidroponik için oranlar içeren 27 sayfalık ücretsiz rehber.',
     'guncelleme': SIMDI}
print(len(C['metab']), len(C['meta']))

def kv_dosya(anahtar, veri, meta):  # KV değeri + metadata (multipart)
    sinir = '----te' + secrets.token_hex(8)
    govde = (f'--{sinir}\r\nContent-Disposition: form-data; name="metadata"\r\n\r\n{json.dumps(meta, ensure_ascii=False)}\r\n'
             f'--{sinir}\r\nContent-Disposition: form-data; name="value"; filename="d"\r\nContent-Type: application/octet-stream\r\n\r\n').encode() + veri + f'\r\n--{sinir}--\r\n'.encode()
    q = urllib.request.Request(E.API + '/values/' + urllib.request.quote(anahtar, safe=''), data=govde, method='PUT',
                               headers={'Authorization': 'Bearer ' + os.environ.get('CLOUDFLARE_API_TOKEN', 'proxy-injected'), 'Content-Type': 'multipart/form-data; boundary=' + sinir})
    with urllib.request.urlopen(q, timeout=120) as r: return r.read()

if '--kv' in sys.argv:
    K = json.loads(E.istek('GET', '/values/katalog'))
    if S in K: C['urun_id'], C['id'] = K[S].get('urun_id', C['urun_id']), K[S].get('id', C['id'])
    K[S] = C; E.istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode()); print('KV yazıldı:', S)
    try: L = json.loads(E.istek('GET', '/values/dijital-urun') or b'{}')
    except urllib.error.HTTPError as e:
        if e.code != 404: raise
        L = {}
    c = L.get(S) or {}
    if arg('--pdf'):
        b = open(arg('--pdf'), 'rb').read(); i = format(int(datetime.datetime.now().timestamp() * 1000), 'x') + secrets.token_hex(4)
        ad = 'Tarim-Perliti-Kullanim-Rehberi-HasTurk-Gubre.pdf'
        kv_dosya('dijital-dosya:' + i, b, {'ad': ad, 'tip': 'application/pdf', 'boyut': len(b), 'slug': S})
        for d in c.get('dosyalar', []): E.istek('DELETE', '/values/' + urllib.request.quote('dijital-dosya:' + d['id'], safe=''))
        c['dosyalar'] = [{'id': i, 'ad': ad, 'boyut': len(b), 'tip': 'application/pdf', 'aciklama': '', 't': SIMDI}]; print('PDF yüklendi:', i, len(b))
    L[S] = {**c, 'tur': 'dosya', 'baglanti': '', 'metin': '', 'sinir': 10, 'gun': 90, 'uyari': 5, 'dosyalar': c.get('dosyalar', []), 't': SIMDI}
    E.istek('PUT', '/values/dijital-urun', json.dumps(L, ensure_ascii=False).encode()); print('dijital ürün ayarı yazıldı')
