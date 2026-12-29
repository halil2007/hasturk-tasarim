#!/usr/bin/env python3
# HG Vermikülit Superfine 50 / 70 / 100 Lt (sahibinin isteği, 29 Aralık 2026): üç AYRI ürün, varyant yok.
# Fiyat: önce 40 Lt HG Vermikülit'e (1150 TL) litre başına oranlandı (50 Lt 1437,50); sahibi sonra 70 Lt 1875, 100 Lt 2150 TL dedi.
# Stok 1000, KDV %20. Malzeme HG Vermikülit ile aynı (sahibinin cevabı); bilgiler yalnız HG Vermikülit metinlerinden (genleştirilmiş doğal
# vermikülit, ince granül, steril, suyu ve besini tutup yavaş bırakır, tohum örtüsü, fide %10–20, saksı %10–30, perlitle birlikte, çelik köklendirme)
# ve çuval görselinden (Doğal Mineral, Superfine, beyaz çuval). Tane boyu (mm) verisi olmadığı için yazılmaz.
# Çıktı: veri/tohumexpress/yeni-topraklar/<slug>/metin.json (te, tk, td, hg, hasturk_asil). HasTürk'e asıl metin doğrudan konur (hg = hasturk_asil).
#   python3 scripts/hg-vermikulit-superfine-metin.py
import json, os, re
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIYAT = {50: 1437.5, 70: 1875.0, 100: 2150.0}

V = {
 50: dict(kim='ev bahçecisi, hobi seracısı ve her yıl kendi fidesini yetiştirenler',
          is_='bir sezonluk tohum ekimi, birkaç viyol tepsisi ve çok sayıda saksının karışımı',
          ton='Balkon, bahçe ve küçük serada bir sezon boyunca yapılan tohum ekimi ve fide işleri için tek çuval çoğu zaman yeter.'),
 70: dict(kim='küçük sera ve fidelik sahipleri ile sezon boyunca düzenli fide yetiştirenler',
          is_='art arda yapılan ekimler, çok sayıda viyol tepsisi ve sera içi saksı karışımları',
          ton='Ekimin birkaç kez tekrarlandığı, viyollerin sürekli dolup boşaldığı sera ve fidelik işlerinde stok tutmayı kolaylaştırır.'),
 100: dict(kim='fidelikler, sera işletmeleri ve büyük hacimli karışım hazırlayanlar',
          is_='toplu tohum örtüsü, büyük partilerde fide harcı ve geniş alanlı sera ya da peyzaj karışımları',
          ton='Karışımın büyük kaplarda, tek seferde ve aynı oranla hazırlandığı fidelik ve sera işlerine göre düşünülmüş bir çuval boyudur.'),
}
META = {
 50: {'te': 'Superfine taneli doğal vermikülit, 50 litrelik çuval. Tohum örtüsü, çimlendirme ve fide karışımında nemi tutar, köklere yavaş verir; hafif ve sterildir.',
      'tk': '50 litre superfine vermikülit: suyu ve besini emip köke yavaş bırakan ince taneli doğal mineral. İnce tohumların üstünü örtmek ve fide harcı için.',
      'td': 'Superfine vermikülit 50 Lt: tohum çimlendirme, fide viyolü ve saksı karışımı için çok ince granüllü, steril doğal mineral. Nemi tutar, kökü havalandırır.',
      'hasturk_asil': 'Çok ince taneli superfine vermikülit, 50 litre. Tohum örtüsü, çimlendirme ve fide karışımında nasıl ve hangi oranda kullanılır, perlitten farkı ne?'},
 70: {'te': 'Çok ince granüllü superfine vermikülit, 70 litre. Düzenli fide yetiştiren sera ve fidelikler için tohum örtüsü ve viyol karışımında nem dengesi sağlar.',
      'tk': 'İnce taneli superfine vermikülit, 70 litre çuval. Sezon boyu fide yetiştirenler için tohum üstü örtü ve viyol harcı; nemi tutar, karışımı hafifletir.',
      'td': '70 litrelik superfine vermikülit çuvalı. Küçük sera ve fidelikte tohum örtüsü, viyol ve saksı karışımı için nem tutan, steril ve hafif doğal mineral.',
      'hasturk_asil': 'Superfine vermikülit 70 litrelik çuvalda: sera ve fidelikte tohum örtüsü ile fide karışımı için kullanım oranları, adım adım uygulama ve sık sorulanlar.'},
 100: {'te': 'Superfine vermikülit 100 litrelik çuvalda. Fidelik ve sera işlerinde büyük hacimli fide karışımı ve toplu tohum örtüsü için suyu tutan, hafif mineral.',
      'tk': '100 litre çuvalda superfine vermikülit. Fidelikte, serada ve büyük karışımlarda tohum örtüsü ile fide harcına katılan, nem tutan hafif doğal mineral.',
      'td': 'Superfine vermikülit, 100 litre. Fidelik, sera ve geniş bahçe işlerinde büyük hacimli fide ve saksı karışımı için nemi dengeleyen steril doğal mineral.',
      'hasturk_asil': '100 litre superfine vermikülit: fidelik ve serada büyük hacimli fide karışımı ve tohum örtüsü için kullanım oranları, ne kadar karışıma yettiği ve SSS.'},
}

def te(ad, n, v):
    a, b = n * 5, n * 10
    return (f'<p><strong>{ad}</strong>, superfine (çok ince) granüllü, genleştirilmiş doğal vermikülittir. Suyu ve besini sünger gibi emip köklere yavaş yavaş verir; '
     'karışımı hafifletir, havalandırır ve sıkışmasını önler. Tanesi çok ince olduğu için en çok <strong>tohum örtüsü, çimlendirme ve fide karışımı</strong> hazırlamada kullanılır. '
     f'{n} litrelik çuval; {v["kim"]} için uygundur.</p>'
     '<h2>Teknik özellikler</h2><table><tbody><tr><th>Marka</th><td>HG</td></tr><tr><th>Ürün</th><td>Vermikülit (toprak düzenleyici, doğal mineral)</td></tr>'
     f'<tr><th>Tane</th><td>Superfine (çok ince granül)</td></tr><tr><th>Hacim</th><td>{n} litre</td></tr><tr><th>Ambalaj</th><td>Beyaz çuval</td></tr>'
     '<tr><th>Yapı</th><td>İnorganik, steril; kimyasal katkı içermez</td></tr></tbody></table>'
     '<h2>Superfine vermikülit ne işe yarar?</h2><ul>'
     '<li><strong>Nemi tutar:</strong> Katmanlı, gözenekli yapısı suyu emer ve yavaş bırakır; tohum ve genç kökler çabuk kurumaz.</li>'
     '<li><strong>Besini tutar:</strong> Karışıma verilen gübrenin suyla yıkanıp gitmesini azaltır.</li>'
     '<li><strong>Karışımı gevşetir:</strong> Toprağın sıkışmasını önler, köklerin oksijene ulaşmasını kolaylaştırır.</li>'
     '<li><strong>İnce tohumu eşit örter:</strong> Çok ince tanesi tohumun üzerine düzgün bir kat oluşturur ve küçük viyol gözlerine rahatça dolar.</li>'
     '<li><strong>Hafif ve temizdir:</strong> Viyol ve saksı ağırlığını artırmaz; steril yapısıyla yabani ot tohumu ve hastalık taşımaz.</li></ul>'
     '<h2>Kullanım alanları ve oranlar</h2><table><thead><tr><th>Kullanım</th><th>Genel oran</th><th>Uygulama</th></tr></thead><tbody>'
     '<tr><td>Tohum örtüsü</td><td>İnce bir kat</td><td>Ekilen tohumun üzerine serpin; ışığın bir kısmını geçirir, yüzeyin kurumasını geciktirir, kabuk bağlamayı önler.</td></tr>'
     '<tr><td>Çimlendirme ve fide karışımı</td><td>Hacimce %10–20</td><td>Torf ya da cocopeat ile karıştırın; viyolde nem dengeli kalır.</td></tr>'
     '<tr><td>Saksı toprağı</td><td>Hacimce %10–30</td><td>Çabuk kuruyan saksı karışımlarına homojen olarak katın.</td></tr>'
     '<tr><td>Çelik köklendirme</td><td>Tek başına ya da perlitle</td><td>Nemli bir köklendirme ortamı olarak kullanılır.</td></tr></tbody></table>'
     '<p><em>Oranlar genel kullanım içindir; bitkinin ihtiyacına göre ayarlanır.</em></p>'
     f'<h2>{n} litrelik çuval kimler için?</h2><p>{n} litre; {v["is_"]} gibi işlere göredir. {v["ton"]} '
     f'Fide karışımına hacimce %10–20 oranında katıldığında bu çuval yaklaşık {a}–{b} litre karışıma yeter.</p>'
     '<h2>Vermikülit mi, perlit mi?</h2><p>İkisi de karışımı hafifletir, ama görevleri farklıdır: <strong>vermikülit suyu tutar</strong>, '
     '<a href="/kategori?k=toprak&amp;alt2=Perlit">perlit</a> ise <strong>fazla suyu süzer</strong>. Nem isteyen tohum ve fidelerde vermikülit, kaktüs ve sukulent gibi kuruyu seven bitkilerde perlit seçilir; '
     'birlikte kullanıldıklarında nem ve havalanma birlikte dengelenir.</p>'
     '<h3>Sık sorulanlar</h3>'
     '<p><strong>Superfine ne demek?</strong> Vermikülitin çok ince granüllü sınıfıdır. İnce tane, marul, maydanoz ve çiçek tohumları gibi küçük tohumların üzerini eşit örter.</p>'
     '<p><strong>Tek başına bitki yetiştirmede kullanılır mı?</strong> Çimlendirme ve çelik köklendirmede kullanılabilir; bitkiyi uzun süre büyütmek için torf, cocopeat ya da toprakla karıştırılır.</p>'
     '<p><strong>Daha küçük paket var mı?</strong> 5, 10, 20 ve 40 litrelik paketler için <a href="/hg-vermikulit">HG Vermikülit</a> sayfasına bakabilirsiniz.</p>')

def tk(ad, n, v):
    a, b = n * 5, n * 10
    return (f'<p><strong>{ad}</strong>, çok ince (superfine) granül hâlindeki genleştirilmiş doğal vermikülitten oluşur. Bu hafif mineral suyu ve besini emer, sonra köklere yavaş yavaş geri verir. '
     'İnce tanesiyle ekilen tohumun üzerini düzgünce kapatır: ışığın bir kısmını geçirirken yüzeyin kurumasını geciktirir.</p>'
     '<h3>Ürünün içeriği</h3><p>Superfine granül, genleştirilmiş doğal vermikülit. İnorganik ve sterildir, kimyasal katkı içermez. Beyaz çuvalda, '
     f'{n} litre.</p>'
     '<h3>Kullanım yolları</h3><ul><li>Tohumu ektikten sonra üzerine ince bir kat serpin.</li>'
     '<li>Fide toprağına yaklaşık %10–20 oranında katın.</li><li>Çabuk kuruyan saksı toprağına %10–30 oranında karıştırın.</li>'
     '<li>Perlitle birlikte kullanırsanız nem ve havalanma birlikte dengelenir; bu karışım çelik köklendirmede de işe yarar.</li></ul>'
     '<p><strong>Nerede işe yarar?</strong> Marul, maydanoz ve çiçek tohumları gibi ince tohumların ekiminde, viyolde fide yetiştirmede ve nem isteyen saksı karışımlarında.</p>'
     f'<h3>{n} litre kime uygun?</h3><p>Bu çuval {v["kim"]} içindir. {v["ton"]} Fide toprağına %10–20 oranında katıldığında yaklaşık {a}–{b} litre harca yeter.</p>'
     '<h3>Sorular</h3><p><strong>Perlitten farkı ne?</strong> Vermikülit suyu tutar, perlit ise suyun fazlasını akıtır. Nem isteyen tohum ve fide için vermikülit, kuruyu seven bitkiler için perlit seçilir.</p>'
     '<p><strong>Tek başına yetiştirme ortamı olur mu?</strong> Çimlendirme ve çelik köklendirmede olur; bitkiyi büyütmek için torf, cocopeat ya da toprakla karıştırılır.</p>'
     '<p><strong>Küçük paketi var mı?</strong> Daha küçük paketler <a href="/hg-vermikulit">HG Vermikülit</a> sayfasındadır.</p>')

def td(ad, n, v):
    return (f'<h2>{ad}: Tohum Çimlendirme ve Fide İçin Çok İnce Vermikülit</h2>'
     f'<p><strong>Kısaca:</strong> {ad}, toprağın nem dengesini iyileştirmek ve kök gelişimini desteklemek için kullanılan, superfine (çok ince) granüllü, doğal ve steril bir toprak düzenleyicidir. '
     f'Çok hafiftir; özellikle tohum çimlendirme, tohum örtüsü ve fide yetiştiriciliğinde kullanılır. {n} litrelik beyaz çuvalda sunulur.</p>'
     '<h3>Özellikleri</h3><ul><li><strong>Nem kontrolü:</strong> Suyu sünger gibi emip depolar, bitki ihtiyaç duydukça yavaş yavaş geri verir; suyun ve besinin hızla akıp gitmesini azaltır.</li>'
     '<li><strong>Havalanma:</strong> Toprağı gevşetir, köklerin oksijen almasını kolaylaştırır.</li>'
     '<li><strong>Çok ince tane:</strong> Tohumun üzerine eşit bir örtü oluşturur, viyol gözlerine rahatça dolar.</li>'
     '<li><strong>Steril:</strong> Kimyasal katkı içermeyen inorganik yapısıyla yabani ot, böcek ya da hastalık barındırmaz.</li></ul>'
     '<h3>Nasıl Kullanılır?</h3><ol><li><strong>Tohum örtüsü:</strong> Ekimden sonra tohumların üzerine ince bir kat serin.</li>'
     '<li><strong>Fide viyolleri:</strong> Torf ya da cocopeat ile hacimce %10–20 oranında karıştırın.</li>'
     '<li><strong>Saksı toprağı:</strong> Mevcut karışıma %10–30 oranında homojen olarak katın.</li>'
     '<li><strong>Çelik köklendirme:</strong> Tek başına ya da perlitle karıştırarak nemli ortam olarak kullanın.</li></ol>'
     f'<h3>{n} Litre Kimler İçin?</h3><p>{n} litrelik çuval {v["kim"]} için uygundur; {v["is_"]} bu boyla rahatça karşılanır.</p>'
     '<h3>Sıkça Sorulan Sorular</h3>'
     f'<h4>{ad} ne için kullanılır?</h4><p>Tohum örtüsü, tohum çimlendirme, fide karışımı ve saksı toprağının nem dengesini iyileştirmek için kullanılır.</p>'
     '<h4>Vermikülit ile perlit arasındaki fark nedir?</h4><p>Vermikülit suyu tutar, perlit fazla suyu süzer. İkisi birlikte kullanıldığında nem ve havalanma dengelenir.</p>'
     '<h4>Superfine ne anlama gelir?</h4><p>Vermikülitin çok ince granüllü sınıfıdır; küçük tohumların üzerini eşit örtmek ve viyol karışımı için tercih edilir.</p>')

def hg(ad, n, v):
    a, b = n * 5, n * 10
    k3, k1 = round(n / 0.3), n * 10
    return (f'<p><strong>Kısaca:</strong> {ad}, superfine (çok ince) granüllü, genleştirilmiş doğal vermikülittir. Suyu ve besini sünger gibi emip köklere yavaş yavaş verir, '
     'karışımı hafifletir ve havalandırır. Çok ince tanesi küçük tohumların üzerini eşit örttüğü için en çok tohum örtüsü, çimlendirme ve fide karışımında kullanılır. '
     f'{n} litrelik çuval {v["kim"]} için uygundur.</p>'
     '<h2>Ürün Özeti</h2><table><tbody><tr><th>Malzeme</th><td>Genleştirilmiş doğal vermikülit (mineral)</td></tr>'
     f'<tr><th>Tane</th><td>Superfine (çok ince granül)</td></tr><tr><th>Hacim</th><td>{n} litre</td></tr><tr><th>Ambalaj</th><td>Beyaz çuval</td></tr>'
     '<tr><th>Yapı</th><td>İnorganik, steril; kimyasal katkı içermez</td></tr>'
     '<tr><th>Başlıca kullanım</th><td>Tohum örtüsü, çimlendirme, fide ve saksı karışımı, çelik köklendirme</td></tr></tbody></table>'
     '<h2>Superfine Vermikülit Nedir, Ne İşe Yarar?</h2>'
     '<p>Vermikülit, genleştirilmiş, katmanlı yapıda doğal bir mineraldir. Doğal ama inorganiktir; çürümez ve karışıma besin eklemez. Görevi karışımın nemini ve fiziksel yapısını düzenlemektir. '
     'Superfine, vermikülitin çok ince granüllü sınıfıdır: taneler küçük olduğu için tohumun üzerine düzgün bir kat oluşturur ve viyolün küçük gözlerine boşluk bırakmadan dolar.</p>'
     '<ul><li><strong>Nem:</strong> Katmanları arasına suyu emer ve yavaş bırakır; tohum ve genç kökler çabuk kurumaz, sulama aralığı düzenlenir.</li>'
     '<li><strong>Besin:</strong> Karışıma verilen gübrenin suyla yıkanıp gitmesini azaltır.</li>'
     '<li><strong>Havalanma:</strong> Toprağın sıkışmasını önler, köklerin oksijene ulaşmasını kolaylaştırır.</li>'
     '<li><strong>Temizlik:</strong> Steril yapısıyla yabani ot tohumu, böcek ya da hastalık taşımaz.</li>'
     '<li><strong>Hafiflik:</strong> Viyol ve saksı ağırlığını artırmaz.</li></ul>'
     '<h2>Nerede, Nasıl ve Ne Kadar Kullanılır?</h2><table><thead><tr><th>Kullanım</th><th>Genel oran</th><th>Uygulama</th></tr></thead><tbody>'
     '<tr><td>Tohum örtüsü</td><td>İnce bir kat</td><td>Ekilen tohumun üzerine serpilir; ışığın bir kısmını geçirir, yüzeyin kurumasını geciktirir ve kabuk bağlamasını önler.</td></tr>'
     '<tr><td>Çimlendirme ve fide karışımı</td><td>Hacimce %10–20</td><td>Torf ya da cocopeat ile karıştırılır; viyolde nem dengeli kalır.</td></tr>'
     '<tr><td>Saksı toprağı</td><td>Hacimce %10–30</td><td>Çabuk kuruyan saksı karışımlarına homojen olarak katılır.</td></tr>'
     '<tr><td>Çelik köklendirme</td><td>Tek başına ya da perlitle</td><td>Nemli bir köklendirme ortamı olarak kullanılır.</td></tr></tbody></table>'
     '<p><em>Bu oranlar genel kullanım içindir; bitkinin ihtiyacına göre ayarlanır.</em></p>'
     '<h3>Adım adım: ince tohum ekimi ve örtüsü</h3><ol><li>Viyolü ya da ekim kabını, hacimce %10–20 vermikülit katılmış torf veya cocopeat karışımıyla doldurun.</li>'
     '<li>Karışımı hafifçe nemlendirin ve tohumları yüzeye yerleştirin.</li><li>Tohumların üzerine ince bir kat superfine vermikülit serpin.</li>'
     '<li>Yüzeyi bozmamak için ince püskürtmeyle sulayın; çimlenene kadar nemli tutun.</li></ol>'
     f'<h2>{n} Litre Ne Kadar Karışıma Yeter?</h2><p>{v["ton"]} Hesap kolaydır: vermikülit fide karışımına hacimce %10–20 oranında katıldığında {n} litre yaklaşık '
     f'<strong>{a}–{b} litre</strong> fide karışımına yeter; saksı toprağında %10–30 oranıyla bu miktar yaklaşık {k3}–{k1} litre karışım eder. '
     f'Bu boy en çok {v["is_"]} için seçilir.</p>'
     '<h2>Vermikülit, Perlit ve Pomza</h2><table><thead><tr><th>Malzeme</th><th>Öne çıkan özelliği</th><th>Ne zaman seçilir?</th></tr></thead><tbody>'
     '<tr><td>Vermikülit</td><td>Suyu ve besini tutar, yavaş bırakır</td><td>Nemli kalması istenen tohum ve fide karışımları, tohum örtüsü</td></tr>'
     '<tr><td>Perlit</td><td>Fazla suyu süzer, çok hafiftir</td><td>Kaktüs, sukulent gibi kuruyu seven bitkiler; süzülmeyi artırmak</td></tr>'
     '<tr><td>Pomza</td><td>Süzdürür, havalandırır; ağırdır, yerinde kalır</td><td>Kalıcı drenaj katmanı ve yüzey örtüsü</td></tr></tbody></table>'
     '<p>Vermikülit ve perlit birlikte kullanıldığında nem ve havalanma birlikte dengelenir.</p>'
     '<h2>Sık Sorulan Sorular</h2>'
     '<p><strong>Superfine vermikülit ne işe yarar?</strong> Suyu ve besini tutup köklere yavaş verir, karışımı hafifletir ve havalandırır. Çok ince tanesiyle özellikle küçük tohumların üzerini örtmek ve viyol karışımı hazırlamak için kullanılır.</p>'
     '<p><strong>Hangi tohumlar için uygundur?</strong> Marul, maydanoz ve çiçek tohumları gibi ince tohumların ekiminde ve her türlü fide yetiştirme işinde.</p>'
     '<p><strong>Tek başına bitki yetiştirmede kullanılır mı?</strong> Çimlendirme ve çelik köklendirmede kullanılabilir; bitkiyi uzun süre büyütmek için torf, cocopeat ya da toprakla karıştırılır.</p>'
     '<p><strong>Toprağın yerine geçer mi?</strong> Hayır. İnorganik bir mineraldir ve besin içermez; toprağa ya da yetiştirme karışımına katılarak yapısını iyileştirir.</p>'
     '<p><strong>Perlitle birlikte kullanılır mı?</strong> Evet. Vermikülit nemi, perlit süzülmeyi sağlar; birlikte nem ve havalanma dengelenir.</p>')

OLCU = re.compile(r'\d+(?:[.,]\d+)?\s*(?:lt|l|litre|kg|g|gr|ml)?(?:\s*(?:[-–—/|]|,\s|\bve\b|\bile\b)\s*\d+(?:[.,]\d+)?\s*(?:lt|l|litre|kg|g|gr|ml)?)+\s*(?:lt|l|litre|litrelik|kg|g|gr|ml)\b', re.I)
for n in (50, 70, 100):
    ad = 'HG Vermikülit Superfine %d Lt' % n; slug = 'hg-vermikulit-superfine-%d-lt' % n; v = V[n]
    D = {'ad': ad, 'slug': slug, 'sku': 'HG-VRM-SF-%dL' % n, 'fiyat': FIYAT[n], 'stok': 1000, 'kdv': 20,
         'gorsel': ['kaynak.webp', 'gorunum.webp']}
    for s, f in (('te', te), ('tk', tk), ('td', td), ('hasturk_asil', hg)):
        D[s] = {'aciklama': f(ad, n, v), 'metab': ad, 'meta': META[n][s]}
    D['hg'] = dict(D['hasturk_asil'])
    for s in ('te', 'tk', 'td', 'hg', 'hasturk_asil'):
        m = D[s]['meta']
        assert 'HG' not in m and 140 <= len(m) <= 155 and not OLCU.search(m), (slug, s, len(m), m)
        assert D[s]['metab'] == ad and not re.search(r'\d\s*mm', D[s]['aciklama']), (slug, s)
    yol = os.path.join(KOK, 'veri/tohumexpress/yeni-topraklar', slug); os.makedirs(yol, exist_ok=True)
    open(os.path.join(yol, 'metin.json'), 'w', encoding='utf-8').write(json.dumps(D, ensure_ascii=False, indent=1) + '\n')
    print(slug, D['sku'], D['fiyat'], {s: len(D[s]['meta']) for s in ('te', 'tk', 'td', 'hasturk_asil')})
