# Dijital ürün — Mesafeli Satış Sözleşmesi (DIJITAL_SOZLESME): 11. maddeye dijital içerik istisnası ve teslim şekli eklenir.
# Kullanım: python3 scripts/tohumexpress-dijital_sozlesme.py [dosya]   (argümansız: taslak/tohumexpress-mesafeli-satis-sozlesmesi.html)
import sys
P = sys.argv[1] if len(sys.argv) > 1 else '/home/user/hasturk-tasarim/taslak/tohumexpress-mesafeli-satis-sozlesmesi.html'
s = open(P, encoding='utf-8').read()
if 'DIJITAL_SOZLESME' in s:
    print('zaten'); raise SystemExit
a = '<h2>12. Temerrüt hali ve hukuki sonuçları</h2>'
assert s.count(a) == 1
EK = ('<!-- DIJITAL_SOZLESME --><p>11.1. Dijital ürünler (indirilebilir dosya, kod/lisans ya da çevrim içi erişim bilgisi): Bu ürünler fiziksel olarak gönderilmez; '
      'ödemenin onaylanmasının ardından ALICI\'nın sipariş sırasında bildirdiği e-posta adresine indirme bağlantısı, kod ya da erişim bilgisi olarak teslim edilir '
      've üye ALICI için Hesabım sayfasında da gösterilir. İndirme bağlantılarının geçerlilik süresi ve indirme sayısı ürün sayfasında ve teslim e-postasında belirtilir.</p>'
      '<p>11.2. Mesafeli Sözleşmeler Yönetmeliği\'nin 15. maddesinin 1. fıkrasının (ğ) bendi uyarınca, elektronik ortamda anında ifa edilen hizmetler ve tüketiciye anında teslim edilen '
      'gayrimaddi mallara ilişkin sözleşmelerde cayma hakkı bulunmaz. ALICI, ödeme sayfasında ayrıca işaretlediği onay kutusuyla dijital içeriğin hemen teslim edilmesini '
      've bu nedenle cayma hakkının sona ereceğini kabul eder. Teslim edilen kod ya da içeriğin hatalı veya kullanılamaz olması hâlinde SATICI, ALICI\'nın bildirimi üzerine '
      'içeriği yeniler ya da bedelini iade eder.</p>\n')
s = s.replace(a, EK + a, 1)
open(P, 'w', encoding='utf-8').write(s); print('dijital sozlesme ok')
