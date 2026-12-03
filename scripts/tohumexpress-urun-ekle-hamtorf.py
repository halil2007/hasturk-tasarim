#!/usr/bin/env python3
# Yeni ürün: HG Saf/Ham Sphagnum Torf 70 Lt (KV katalog, "yeni" ürün). Bilgiler kullanıcıdan ve ürün görselinden:
# HG, 70 Lt, 0–15 mm, pH 5,5–6,5, sebze/meyve/süs bitkileri için, stok kodu HG-SHM-70L, KDV %20, kategori Torf, beyaz çuval (görsel).
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-urun-ekle-hamtorf.py [--kv] [--fiyat 1234] [--stok 100]
# Fiyat verilmeden yazılırsa ürün gizli (aktif değil) eklenir; --fiyat ile yayına alınır.
import importlib.util, json, os, sys, uuid, datetime
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
S = 'hg-saf-ham-sphagnum-torf-70-lt'; AD = 'HG Saf/Ham Sphagnum Torf 70 Lt'; G = '953a2786-2703-4f73-8ce6-cd126f76e942/' + S
arg = lambda a: sys.argv[sys.argv.index(a) + 1] if a in sys.argv else None
ACIK = (
 f'<p><strong>{AD}</strong>, 0–15 mm tane boyunda ve pH değeri <strong>5,5–6,5</strong> olan bir sphagnum torfudur. Sebze, meyve ve süs bitkilerinin saksı, yatak ve bahçe karışımlarında '
 'toprağın yapısını iyileştirmek için kullanılır. 70 litrelik ambalaj geniş saksılar, sebze yatakları ve bahçe uygulamaları için tek seferde bol hacim sunar.</p>'
 '<h2>Teknik özellikler</h2><table>'
 '<tr><th>Marka</th><td>HG</td></tr><tr><th>İçerik</th><td>Saf/ham sphagnum torf</td></tr><tr><th>Tane boyu</th><td>0–15 mm</td></tr><tr><th>pH</th><td>5,5–6,5</td></tr>'
 '<tr><th>Hacim</th><td>70 litre</td></tr><tr><th>Kullanım</th><td>Sebze, meyve ve süs bitkileri</td></tr><tr><th>Ambalaj</th><td>Beyaz çuval</td></tr><tr><th>Stok kodu</th><td>HG-SHM-70L</td></tr></table>'
 '<p><strong>Not:</strong> Ürün beyaz çuvalda gönderilmektedir.</p>'
 '<h2>Sphagnum torf ne işe yarar?</h2><p>Sphagnum torf, turbalıklarda sphagnum yosununun uzun yıllar boyunca tam ayrışmadan birikmesiyle oluşan organik bir malzemedir. '
 'Lifli yapısı suyu tutar, karışımı hafifletir ve kök bölgesinin havalanmasına yardımcı olur. Sıkışan ya da çabuk kuruyan topraklara karıştırıldığında nemin daha dengeli kalmasını sağlar.</p>'
 '<h2>pH 5,5–6,5 ne demek?</h2><p>Bu aralık hafif asidiktir; birçok sebze, meyve ve süs bitkisinin rahat geliştiği toprak tepkimesine yakındır. Yaban mersini ve ortanca gibi daha düşük pH isteyen bitkiler için '
 '<a href="/hg-asidik-sphagnum-torfu-70-lt">HG Asidik Sphagnum Torfu</a> (pH 3,5–4,5) uygundur.</p>'
 '<h2>Nasıl kullanılır?</h2><ol>'
 '<li>Torf kuruysa kullanmadan önce suyla iyice nemlendirin; kuru torf suyu zor alır.</li>'
 '<li>Saksı ve yatak karışımlarında torfu bahçe toprağı, kompost ya da <a href="/kategori?k=toprak&amp;alt2=Perlit">perlit</a> ile karıştırın.</li>'
 '<li>Bahçede sıkışmış toprağı gevşetmek için torfu toprağın üst katmanına karıştırın.</li></ol>'
 '<h3>Dikkat edilecekler</h3><ul>'
 '<li>Torfun besin içeriği düşüktür; bitkinin ihtiyacına göre gübre ya da kompostla destekleyin.</li>'
 '<li>Açılan torbanın ağzını kapalı tutun ve gölgede saklayın.</li></ul>'
 '<h3>Sık sorulanlar</h3>'
 '<p><strong>Asidik torftan farkı nedir?</strong> Bu torfun pH’ı 5,5–6,5’tir ve sebze, meyve, süs bitkilerinde kullanılır. Asidik torfun pH’ı 3,5–4,5’tir; yaban mersini, böğürtlen, ortanca gibi asit seven bitkiler içindir.</p>'
 '<p><strong>Torf gübre midir?</strong> Hayır. Torf toprak düzenleyicidir; toprağın yapısını iyileştirir, besin değeri düşüktür.</p>'
 '<p><strong>Tane boyu ne kadar?</strong> 0–15 mm.</p>')
fiyat = float(arg('--fiyat')) if arg('--fiyat') else None
C = {'yeni': True, 'aktif': fiyat is not None, 'urun_id': str(uuid.uuid4()), 'id': str(uuid.uuid4()), 'ad': AD, 'marka': 'HG', 'kategori': 'toprak',
     'alt': ['Toprak Düzenleyiciler ve Katkı Maddeleri'], 'fiyat': fiyat or 1, 'eski': None, 'stok': int(arg('--stok') or 100), 'kdv': 20, 'sku': 'HG-SHM-70L', 'barkod': '',
     'img': G + '/image_540.webp', 'galeri': [G + '/image_1080.webp'], 'aciklama': ACIK,
     'metab': 'HG Saf/Ham Sphagnum Torf 70 Lt | 0–15 mm, pH 5,5–6,5',
     'meta': 'HG saf/ham sphagnum torf, 70 litre, 0–15 mm tane boyu ve pH 5,5–6,5. Sebze, meyve ve süs bitkilerinin saksı, yatak ve bahçe karışımları için.',
     'guncelleme': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')}
print(len(C['metab']), len(C['meta']), 'aktif' if C['aktif'] else 'GİZLİ (fiyat bekleniyor)')
if '--kv' in sys.argv:
    K = json.loads(E.istek('GET', '/values/katalog'))
    if S in K:
        C['urun_id'], C['id'] = K[S].get('urun_id', C['urun_id']), K[S].get('id', C['id'])
        if not arg('--stok'): C['stok'] = K[S].get('stok', C['stok'])
        if fiyat is None and K[S].get('aktif'): C['fiyat'], C['aktif'] = K[S]['fiyat'], True  # yayındaki ürünün fiyatı korunur
    K[S] = C; E.istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode()); print('KV yazıldı:', S)
