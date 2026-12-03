#!/usr/bin/env python3
# Yeni ürün: HG Asidik Sphagnum Torfu 70 Lt (KV katalog, "yeni" ürün). Bilgiler kullanıcıdan ve ürün görselinden:
# HG, 70 Lt, pH 3,5–4,5, yaban mersini / böğürtlen / ortanca için, stok kodu HG-SPH-70L, 1250 TL, kategori Torf.
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-sphagnum.py [--kv]
import importlib.util, json, os, sys, uuid, datetime
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
S = 'hg-asidik-sphagnum-torfu-70-lt'; AD = 'HG Asidik Sphagnum Torfu 70 Lt'; G = '953a2786-2703-4f73-8ce6-cd126f76e942/' + S
ACIK = (
 f'<p><strong>{AD}</strong>, pH değeri <strong>3,5–4,5</strong> olan doğal asidik bir sphagnum torfudur. Yaban mersini, böğürtlen ve ortanca gibi '
 'asit seven bitkilerin dikim çukuru, saksı ve yatak karışımlarında kullanılır. 70 litrelik ambalaj, birden çok bitkinin dikimi ve geniş saksılar için tek seferde yeterli hacim sunar.</p>'
 '<h2>Teknik özellikler</h2><table>'
 '<tr><th>Marka</th><td>HG</td></tr><tr><th>İçerik</th><td>Sphagnum torfu</td></tr><tr><th>pH</th><td>3,5–4,5 (asidik)</td></tr>'
 '<tr><th>Hacim</th><td>70 litre</td></tr><tr><th>Uygun bitkiler</th><td>Yaban mersini, böğürtlen, ortanca</td></tr><tr><th>Ambalaj</th><td>Beyaz çuval</td></tr><tr><th>Stok kodu</th><td>HG-SPH-70L</td></tr></table>'
 '<p><strong>Not:</strong> Ürün beyaz çuvalda gönderilmektedir.</p>'
 '<h2>Sphagnum torfu nedir?</h2><p>Sphagnum torfu, turbalıklarda sphagnum yosununun uzun yıllar boyunca tam ayrışmadan birikmesiyle oluşan organik bir malzemedir. '
 'Lifli yapısı suyu tutar, karışımı hafifletir ve kök bölgesinin havalanmasına yardımcı olur.</p>'
 '<h2>Asit seven bitkiler neden asidik torf ister?</h2><p>Yaban mersini ve ortanca gibi bitkiler, düşük pH’lı toprakta demir gibi besinleri daha kolay alır. '
 'Kireçli, pH’ı yüksek toprakta bu bitkilerde yaprak sararması görülebilir. Asidik torf, dikim ortamının pH’ını bu bitkilerin istediği düzeye çekmeye yardımcı olur.</p>'
 '<h2>Nasıl kullanılır?</h2><ol>'
 '<li>Torf kuruysa kullanmadan önce suyla iyice nemlendirin; kuru torf suyu zor alır.</li>'
 '<li>Dikim çukurunu ya da saksıyı asidik torfu bahçe toprağı veya <a href="/kategori?k=toprak&amp;alt2=Perlit">perlit</a> ile karıştırarak doldurun. Karışım, saf torfa göre drenajı ve kök gelişimini dengeler.</li>'
 '<li>Fideyi dikin, kök çevresini hafifçe bastırın ve bol can suyu verin.</li></ol>'
 '<h3>Dikkat edilecekler</h3><ul>'
 '<li>Torfun besin içeriği düşüktür; bitkiyi asit seven bitkilere uygun bir gübreyle destekleyin.</li>'
 '<li>Kireçli şebeke suyu zamanla toprağın pH’ını yükseltebilir; mümkünse yağmur suyu ya da kireci düşük su kullanın.</li>'
 '<li>Açılan torbanın ağzını kapalı tutun ve gölgede saklayın.</li></ul>'
 '<h3>Sık sorulanlar</h3>'
 '<p><strong>Asidik torf her bitkide kullanılır mı?</strong> Hayır. pH 3,5–4,5 asit seven bitkiler içindir; sebzeler ve çoğu süs bitkisi için tek başına uygun değildir.</p>'
 '<p><strong>Torf gübre midir?</strong> Hayır. Torf toprak düzenleyicidir; toprağın yapısını iyileştirir, besin değeri düşüktür.</p>'
 '<p><strong>Hangi bitkiler için önerilir?</strong> Yaban mersini, böğürtlen ve ortanca gibi asidik toprak isteyen bitkiler için.</p>')
C = {'yeni': True, 'aktif': True, 'urun_id': str(uuid.uuid4()), 'id': str(uuid.uuid4()), 'ad': AD, 'marka': 'HG', 'kategori': 'toprak',
     'alt': ['Toprak Düzenleyiciler ve Katkı Maddeleri'], 'fiyat': 1250, 'eski': None, 'stok': 100, 'sku': 'HG-SPH-70L', 'barkod': '',
     'img': G + '/image_540.webp', 'galeri': [G + '/image_1080.webp'], 'aciklama': ACIK,
     'metab': 'HG Asidik Sphagnum Torfu 70 Lt | pH 3,5–4,5',
     'meta': 'HG asidik sphagnum torfu, 70 litre. pH 3,5–4,5 doğal asidik yapısıyla yaban mersini, böğürtlen ve ortanca gibi asit seven bitkilerin dikimi için.',
     'guncelleme': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')}
print(len(C['metab']), len(C['meta']))
if '--kv' in sys.argv:
    K = json.loads(E.istek('GET', '/values/katalog'))
    if S in K: C['urun_id'], C['id'] = K[S].get('urun_id', C['urun_id']), K[S].get('id', C['id']); C['stok'] = K[S].get('stok', C['stok'])  # yeniden çalıştırmada kimlik ve stok korunur
    K[S] = C; E.istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode()); print('KV yazıldı:', S)
