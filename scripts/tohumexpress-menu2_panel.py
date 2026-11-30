# Panel yan menüsü 2 (MENU2): yeni gruplar ve alt sayfalar. Var olan MENU_GRUP yapısına öğe/grup ekler.
# Bir sayfanın bölümü (section) panelde yoksa menüye eklenmez; böylece betik sırası önemli değildir.
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
# Her çalıştırmada eksik öğeleri ekler (öğe bazında tekrar güvenli); yeni bölüm ekleyen betiklerden sonra yeniden çalıştırılır.
SVG = lambda d: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'
OK = '<svg class="ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>'
var = lambda v: f'id="v-{v}"' in s
# yeni grup: (kimlik, ad, ikon, öncesine eklenecek grup, [(sayfa, ad)])
YENI = [('pazarlama', 'Pazarlama', SVG('<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>'), 'icerik',
         [('pazarlama', 'Özet'), ('pz-kampanyalar', 'E-posta & SMS'), ('pz-otomasyon', 'Otomasyonlar'), ('segmentler', 'Müşteri segmentleri'), ('popuplar', 'Popuplar'), ('pz-ayarlar', 'Aboneler ve ayarlar')])]
for g, ad, ik, once, alt in YENI:
    if f'data-g="{g}"' in s: continue
    satir = [f'   <div class="ng" data-g="{g}" data-acik="0"><button type="button" class="nh">{ik}<span class="nAd">{ad}</span>{OK}</button><div class="nc">'] + [f'    <a href="#{v}" data-v="{v}">{a}</a>' for v, a in alt if var(v)] + ['   </div></div>']
    a = f'   <div class="ng" data-g="{once}"'
    assert s.count(a) == 1, a
    s = s.replace(a, '\n'.join(satir) + '\n' + a, 1)
# var olan gruplara eklenecek alt sayfalar: (grup, sayfa, ad, hangi sayfadan sonra)
EK = [('urun', 'urun-tanim', 'Tanımlamalar', 'kategoriler'), ('urun', 'tedarikciler', 'Tedarikçiler', 'urun-tanim'), ('urun', 'satin-alma', 'Satın alma', 'tedarikciler'), ('urun', 'stok-sayim', 'Stok sayımı', 'satin-alma'), ('urun', 'stok-tahmini', 'Stok tahmini', 'stok-sayim'), ('urun', 'dropshipping', 'Dropshipping', 'stok-tahmini'), ('urun', 'on-siparis', 'Ön sipariş', 'dropshipping'), ('indirim', 'oyun', 'Oyunla indirim', 'teklifler'), ('siparis', 'taslaklar', 'Taslaklar', 'manuel'), ('siparis', 'siparis-etiketleri', 'Etiketler', 'iadeler'), ('siparis', 'hediye-kartlari', 'Hediye kartları', 'siparis-etiketleri'), ('siparis', 'ozel-tahsilat', 'Özel tahsilat', 'hediye-kartlari'),
      ('musteri', 'musteri-gruplari', 'Müşteri grupları', 'musteriler'),
      ('rapor', 'satis-raporlari', 'Satış raporları', 'canli'), ('rapor', 'satis-kaynaklari', 'Satış kaynakları', 'satis-raporlari'), ('rapor', 'donusum-raporlari', 'Dönüşüm raporları', 'satis-kaynaklari'), ('rapor', 'birlikte-alinanlar', 'Birlikte satın alınanlar', 'donusum-raporlari'), ('rapor', 'favori-urunler', 'Favori ürünler', 'birlikte-alinanlar'), ('rapor', 'crawler', 'Crawler raporları', 'favori-urunler')]
for g, v, ad, sonra in EK:
    if not var(v) or f'data-v="{v}"' in s: continue
    m = re.search(r'(<a href="#' + re.escape(sonra) + r'" data-v="' + re.escape(sonra) + r'">.*?</a>)', s)
    if m: s = s.replace(m.group(1), m.group(1) + f'\n    <a href="#{v}" data-v="{v}">{ad}</a>', 1)
# Raporlar grubunda adlar: Canlı görünüm → Canlı takip, Raporlar → Dışa aktarma (CSV)
s = s.replace('<a href="#canli" data-v="canli">Canlı görünüm</a>', '<a href="#canli" data-v="canli">Canlı takip</a>', 1)
s = s.replace('<a href="#raporlar" data-v="raporlar">Raporlar</a>', '<a href="#raporlar" data-v="raporlar">Dışa aktarma (CSV)</a>', 1)
open(P, 'w', encoding='utf-8').write(s); print('menu2 ok')
