# "Bu ay ne ekilir?" ekim takvimi verisi (TUR): ana sayfa şablonundaki const TUR satırını bu dosyadan yeniden yazar.
# Çalıştır: python3 scripts/tohumexpress-ekim-takvimi.py  (sonra yayın betiği)
# Aylar: mevcut TUR/bilgi/tohumlar.json, sitedeki ürün açıklamalarının "Ekim zamanı" satırları
# (veri/tohumexpress/arzuman-yeni.json, tohum-aciklama.json, fide-bilgi.json) ve TİGEM rehberleri.
# Alanlar: g grup (sebze/aroma/cicek), a alt kategori(ler), r slug deseni (tohum), f slug deseni (fide),
# l "N çeşit" bağlantısı (tohum), fl bağlantı (fide). Ay kaydı: t tohum ekimi (açık alan/viyol), d fide dikimi, i iç mekânda ekim (çiçek).
import json, os, re, sys
YOL = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'taslak', 'tohumexpress-ana-sayfa.html')
S, A, C = 'sebze', 'aroma', 'cicek'
def alt(k, a): return 'k=%s&alt=%s' % (k, a)
TUR = {
 # ---------- Sebze ----------
 'domates': dict(ad='Domates', g=S, grup='sıcak iklim', yontem='fide', derinlik='0,5–1 cm', cimlenme='6–8 gün',
   hasat='Fide dikiminden sonra kiraz domateste ~60 gün, sofralıkta ~80 gün',
   aylar=[{'t': [2], 'not': 'erken fide için, örtü altında (sera, ılık ortam)'}, {'t': [3, 4], 'not': 'fide için, kapalı alanda'},
          {'d': [4, 5], 'not': 'fide dikimi; sıcak bölgelerde daha erken'}],
   a=['Domates Tohumu'], r='domates', l=alt('sebze', 'Domates Tohumu')),
 'biber': dict(ad='Biber', g=S, grup='sıcak iklim', yontem='fide', derinlik='0,5–1 cm', cimlenme='8–14 gün',
   hasat='Yeşil biber fide dikiminden ~75 gün sonra',
   aylar=[{'t': [2], 'not': 'erken fide için, örtü altında (sera, ılık ortam)'}, {'t': [3], 'not': 'fide için, kapalı alanda'},
          {'d': [4, 5], 'not': 'fide dikimi'}],
   a=['Biber Tohumu'], r='biber(?!iye)', l=alt('sebze', 'Biber Tohumu')),
 'patlican': dict(ad='Patlıcan', g=S, grup='sıcak iklim', yontem='fide', derinlik='0,5–1 cm', cimlenme='8–15 gün',
   hasat='Fide dikiminden 75–90 gün sonra',
   aylar=[{'t': [2], 'not': 'erken fide için, örtü altında (sera, ılık ortam)'}, {'t': [3], 'not': 'fide için, kapalı alanda'},
          {'d': [4, 5], 'not': 'fide dikimi'}],
   a=['Patlıcan Tohumu'], r='patlican', l=alt('sebze', 'Patlıcan Tohumu')),
 'susbiberi': dict(ad='Süs biberi', g=S, grup='sıcak iklim', yontem='fide', derinlik='0,5–1 cm',
   aylar=[{'t': [2, 3], 'not': 'fide için, kapalı alanda ya da örtü altında'}, {'d': [4, 5], 'not': 'son donlardan sonra dışarıya'}],
   a=['Süs Biberi Tohumu'], r='sus-biber', l=alt('sebze', 'Süs Biberi Tohumu')),
 'hiyar': dict(ad='Hıyar (salatalık) ve acur', g=S, grup='sıcak iklim', yontem='doğrudan (fideyle de olur)', derinlik='2–3 cm',
   cimlenme='6–8 gün', hasat='Tohum ekiminden 55–70 gün sonra',
   aylar=[{'t': [4, 5, 6], 'not': 'son donlardan sonra, toprak ısınınca doğrudan yerine'}],
   a=['Salatalık Tohumu'], r='hiyar|salatalik|acur', l=alt('sebze', 'Salatalık Tohumu')),
 'kabak': dict(ad='Kabak (sakız, bal kabağı, su kabağı)', g=S, grup='sıcak iklim', yontem='doğrudan', derinlik='2–3 cm (bal kabağı 3–5 cm)',
   cimlenme='6–12 gün', hasat='Sakız kabağında tohum ekiminden ~50 gün sonra',
   aylar=[{'t': [4, 5], 'not': 'son donlardan sonra, doğrudan yerine'}],
   a=['Kabak Tohumu'], r='kabag|kabak', l=alt('sebze', 'Kabak Tohumu')),
 'kavun': dict(ad='Kavun ve karpuz', g=S, grup='sıcak iklim', yontem='doğrudan', derinlik='2–3 cm (karpuzda 3–4 cm)',
   cimlenme='8–10 gün', hasat='Kavunda ekimden 80–100 gün sonra',
   aylar=[{'t': [4, 5], 'not': 'don tehlikesi geçip toprak ısınınca, doğrudan yerine'}],
   a=['Kavun ve Karpuz Tohumu'], r='kavun|karpuz', l=alt('sebze', 'Kavun ve Karpuz Tohumu')),
 'fasulye': dict(ad='Fasulye ve barbunya', g=S, grup='sıcak iklim', yontem='doğrudan', derinlik='3–5 cm', cimlenme='1–2 hafta',
   hasat='Taze fasulye tohum ekiminden 65–85 gün sonra',
   aylar=[{'t': [4, 5], 'not': 'don geçip toprak ısınınca, doğrudan yerine'}, {'t': [6, 7, 8], 'not': 'taze fasulye için yaz ekimi'}],
   a=['Fasulye Tohumu'], r='fasulye|barbunya', l=alt('sebze', 'Fasulye Tohumu')),
 'bezelye': dict(ad='Bezelye', g=S, grup='serin iklim', yontem='doğrudan', derinlik='3–5 cm', cimlenme='5–10 gün',
   hasat='Taze tüketim için tohum ekiminden 60–120 gün sonra',
   aylar=[{'t': [10, 11, 12], 'not': 'kışı ılık geçen bölgelerde'}, {'t': [2, 3], 'not': 'kışı soğuk geçen bölgelerde'}],
   a=['Diğer Sebze Tohumları'], r='bezelye', l='q=bezelye tohumu'),
 'bakla': dict(ad='Bakla', g=S, grup='serin iklim', yontem='doğrudan', derinlik='5–7 cm',
   aylar=[{'t': [10, 11], 'not': 'kıyı bölgelerinde'}, {'t': [2, 3], 'not': 'kışı soğuk geçen bölgelerde'}],
   a=['Diğer Sebze Tohumları'], r='bakla', l='q=bakla tohumu'),
 'bamya': dict(ad='Bamya', g=S, grup='sıcak iklim', yontem='doğrudan', derinlik='2–2,5 cm', cimlenme='6–12 gün',
   hasat='Tohum ekiminden 85–95 gün sonra',
   aylar=[{'t': [5, 6], 'not': 'hava ısınınca; kıyıda nisan sonundan, iç bölgelerde haziran'}],
   a=['Diğer Sebze Tohumları'], r='bamya', l='q=bamya tohumu'),
 'misir': dict(ad='Mısır', g=S, grup='sıcak iklim', yontem='doğrudan', derinlik='3–5 cm',
   aylar=[{'t': [4, 5, 6], 'not': 'toprak ısınıp don tehlikesi geçince; sıcak bölgelerde yaz başına kadar'}],
   a=['Diğer Sebze Tohumları'], r='misir', l='q=mısır tohumu'),
 'kudretnari': dict(ad='Kudret narı', g=S, grup='sıcak iklim', yontem='doğrudan', hasat='Ortalama 50–60 gün',
   aylar=[{'t': [4, 5], 'not': 'don riski geçince, doğrudan yerine'}],
   a=['Diğer Sebze Tohumları'], r='kudret', l='q=kudret narı'),
 'enginar': dict(ad='Enginar', g=S, grup='serin iklim', yontem='fide', derinlik='Yaklaşık 1 cm',
   aylar=[{'t': [2, 3], 'not': 'kış sonu–ilkbahar başı, kapalı alanda saksıya ya da viyole'}, {'d': [4, 5], 'not': 'don tehlikesi tamamen geçince'}],
   a=['Diğer Sebze Tohumları'], r='enginar', l='q=enginar tohumu'),
 'kuskonmaz': dict(ad='Kuşkonmaz', g=S, grup='serin iklim', yontem='fide', derinlik='1–2 cm', cimlenme='Yavaş; ılık ortamda 2–4 hafta',
   hasat='Genellikle dikimden sonraki üçüncü ilkbahar',
   aylar=[{'t': [2, 3], 'not': 'fide için, kapalı alanda'}, {'d': [5, 6], 'not': 'don riski geçince; çok yıllıktır'}],
   a=['Diğer Sebze Tohumları'], r='kuskonmaz', f='kuskonmaz', l='q=kuşkonmaz tohumu', fl='q=kuşkonmaz'),
 'marul': dict(ad='Marul ve hindiba', g=S, grup='serin iklim', yontem='fide ya da doğrudan', derinlik='0,5–1 cm', cimlenme='6–10 gün',
   hasat='Çeşide göre 55–90 gün',
   aylar=[{'t': [2, 3, 4], 'not': 'ilkbahar ekimi; şubatta örtü altında'}, {'t': [8, 9, 10], 'not': 'sonbahar ekimi'},
          {'d': [3, 4], 'not': 'ilkbahar dikimi'}, {'d': [9, 10], 'not': 'sonbahar dikimi; sıcak ve uzun günlerde çiçeğe kalkar'}],
   a=['Marul Tohumu'], r='marul|hindiba', f='marul|hindiba|saksilik-kislik', l=alt('sebze', 'Marul Tohumu'), fl=alt('fide', 'Yeşillik ve Aromatik Fideler')),
 'ispanak': dict(ad='Ispanak', g=S, grup='serin iklim', yontem='doğrudan', derinlik='1–3 cm (hafif toprakta daha derin)',
   cimlenme='5–10 gün', hasat='Tohum ekiminden 35–50 gün sonra',
   aylar=[{'t': [9, 10], 'not': 'sonbahar ekimi'}, {'t': [2, 3], 'not': 'erken ilkbahar ekimi'}],
   a=['Ispanak ve Pazı Tohumu'], r='ispanak', l='q=ıspanak tohumu'),
 'pazi': dict(ad='Pazı', g=S, grup='serin iklim', yontem='doğrudan', derinlik='Yaklaşık 2 cm', cimlenme='8–16 gün',
   aylar=[{'t': [3, 4], 'not': 'ilkbahar ekimi'}, {'t': [8, 9, 10], 'not': 'yaz sonu–sonbahar; ılıman kıyılarda kış boyunca yetişir'},
          {'d': [3, 4], 'not': 'ilkbahar dikimi'}, {'d': [9, 10], 'not': 'sonbahar dikimi; serinlikte iyi gelişir'}],
   a=['Ispanak ve Pazı Tohumu'], r='pazi', f='pazi', l='q=pazı tohumu', fl='q=pazı fidesi'),
 'lahana': dict(ad='Lahana, brokoli, karnabahar', g=S, grup='serin iklim', yontem='fide', derinlik='0,5–1,5 cm', cimlenme='4–10 gün',
   hasat='Fide dikiminden sonra çeşide göre 70–160 gün',
   aylar=[{'t': [1, 2], 'not': 'ilkbahar hasadı için brokoli fidesi, örtü altında'},
          {'t': [6, 7, 8], 'not': 'sonbahar-kış hasadı için fide (viyole); Brüksel lahanası mayıs–haziran'},
          {'d': [8, 9, 10], 'not': 'sonbahar dikimi'}, {'d': [2, 3], 'not': 'ilkbaharın başında'},
          {'d': [11, 12, 1], 'not': 'kışı ılık geçen kıyılarda'}],
   a=['Lahana Tohumu'], r='lahana|brokoli|karnabahar|alabas', f='lahana|brokoli|karnabahar|kale-fidesi|alabas|pak-choi|tatsoi|kis-sebzeleri',
   l=alt('sebze', 'Lahana Tohumu'), fl=alt('fide', 'Sebze Fideleri')),
 'havuc': dict(ad='Havuç', g=S, grup='serin iklim', yontem='doğrudan', derinlik='1–1,5 cm', cimlenme='10–20 gün (yavaş çimlenir)',
   hasat='Tohum ekiminden 70–120 gün sonra',
   aylar=[{'t': [3, 4], 'not': 'ana ekim dönemi'}, {'t': [10, 11], 'not': 'kışı toprakta geçirir, ilkbaharda erken hasat'}],
   a=['Kök Sebze Tohumu'], r='havuc', l='q=havuç tohumu'),
 'pancar': dict(ad='Kırmızı pancar', g=S, grup='serin iklim', yontem='doğrudan', derinlik='2–3 cm', hasat='Tohum ekiminden 60–80 gün sonra',
   aylar=[{'t': [3, 4], 'not': 'ilkbahar ekimi'}, {'t': [8], 'not': 'yaz sonu ekimi'}],
   a=['Kök Sebze Tohumu'], r='pancar', l='q=pancar tohumu'),
 'salgam': dict(ad='Şalgam', g=S, grup='serin iklim', yontem='doğrudan', derinlik='1–2 cm',
   aylar=[{'t': [8, 9], 'not': 'yaz sonu–sonbahar'}, {'t': [3], 'not': 'erken ilkbahar'}],
   a=['Kök Sebze Tohumu'], r='salgam', l='q=şalgam tohumu'),
 'kereviz': dict(ad='Kök kereviz', g=S, grup='serin iklim', yontem='fide', derinlik='Yüzeysel; çok ince örtü',
   aylar=[{'t': [2, 3], 'not': 'fide için, korunaklı ortamda'}],
   a=['Kök Sebze Tohumu'], r='kereviz', l='q=kereviz tohumu'),
 'turp': dict(ad='Turp', g=S, grup='serin iklim', yontem='doğrudan', derinlik='1,5–2 cm', cimlenme='3–8 gün',
   hasat='Fındık turpu 3–4 hafta, büyük turplar ~3 ay',
   aylar=[{'t': [8, 9, 10, 11, 12, 1, 2, 3, 4, 5], 'not': 'fındık turpu, 15 gün arayla'}, {'t': [7, 8, 9], 'not': 'kışlık büyük turplar (siyah, beyaz, Japon)'}],
   a=['Turp Tohumu'], r='turp', l=alt('sebze', 'Turp Tohumu')),
 'sogan': dict(ad='Soğan ve pırasa', g=S, grup='serin iklim', yontem='doğrudan ya da fide', derinlik='1–1,5 cm',
   aylar=[{'t': [2, 3], 'not': 'kuru soğan; pırasada yaz-sonbahar hasadı için fide'}, {'t': [5, 6], 'not': 'kış hasadı için pırasa fidesi'},
          {'d': [3, 4], 'not': 'taze soğan, ilkbahar dikimi'}, {'d': [9, 10], 'not': 'taze soğan, sonbahar dikimi'}],
   a=['Soğan ve Pırasa Tohumu'], r='sogan|pirasa', f='sogan', l=alt('sebze', 'Soğan ve Pırasa Tohumu'), fl='q=soğan fidesi'),
 'semizotu': dict(ad='Semizotu', g=S, grup='sıcak iklim', yontem='doğrudan', derinlik='Yüzeye serpilir, hafifçe bastırılır',
   hasat='Sürgünler 10–15 cm olunca',
   aylar=[{'t': [5, 6, 7], 'not': 'don tehlikesi geçince; yaz boyunca kademeli'}],
   a=['Semizotu Tohumu'], r='semizotu', l=alt('sebze', 'Semizotu Tohumu')),
 'cilek': dict(ad='Çilek', g=S, grup='serin iklim', yontem='fide', derinlik='Yüzey ekimi; üzeri örtülmez', cimlenme='Yavaş; birkaç hafta',
   aylar=[{'t': [2, 3], 'not': 'tohum, kapalı ve aydınlık ortamda'}, {'d': [3, 4], 'not': 'ilkbahar dikimi'}, {'d': [9, 10], 'not': 'sonbahar dikimi'}],
   r='cilek', f='cilek-fide', l='k=meyve', fl=alt('fide', 'Çilek Fideleri')),
 # ---------- Yeşillik ve aromatik ----------
 'maydanoz': dict(ad='Maydanoz', g=A, grup='serin iklim', yontem='doğrudan', derinlik='0,5–1 cm', cimlenme='14–21 gün (yavaş çimlenir)',
   hasat='İlk hasat 70–90 gün; sonra 20–25 günde bir',
   aylar=[{'t': [3, 4], 'not': 'ilkbahar ekimi'}, {'t': [9, 10], 'not': 'kış maydanozu; zor çimlendiği için biraz fazla tohum kullanılır'},
          {'d': [3, 4], 'not': 'ilkbahar dikimi'}, {'d': [9, 10], 'not': 'sonbahar dikimi; soğuğa dayanır'}],
   a=['Maydanoz Tohumu'], r='maydanoz', f='maydanoz', l=alt('aroma', 'Maydanoz Tohumu'), fl='q=maydanoz fidesi'),
 'dereotu': dict(ad='Dereotu', g=A, grup='serin iklim', yontem='doğrudan', derinlik='Çok yüzeysel: tohumlar serpilip toprağa hafifçe bastırılır',
   aylar=[{'t': [3, 4], 'not': 'ilkbahar ekimi'}, {'t': [9, 10], 'not': 'sonbahar ekimi; ılıman bölgelerde'},
          {'d': [3, 4], 'not': 'ilkbahar dikimi'}, {'d': [9, 10], 'not': 'sonbahar dikimi; soğuğa dayanır'}],
   a=['Dereotu Tohumu'], r='dereotu|dere-otu', f='dereotu', l=alt('aroma', 'Dereotu Tohumu'), fl='q=dereotu fidesi'),
 'roka': dict(ad='Roka', g=A, grup='serin iklim', yontem='doğrudan', derinlik='Yaklaşık 0,5 cm', hasat='Yapraklar 10–15 cm olunca (30–40 gün)',
   aylar=[{'t': [3, 4, 5, 6]}, {'t': [9], 'not': 'serin bölgelerde ikinci ekim'}, {'t': [10], 'not': 'ılıman bölgelerde'},
          {'t': [11, 12, 1, 2], 'not': 'ılıman bölgelerde; ya da örtü altında, iç mekânda saksıda'}],
   a=['Roka Tohumu'], r='roka', l=alt('aroma', 'Roka Tohumu')),
 'tere': dict(ad='Tere', g=A, grup='serin iklim', yontem='doğrudan', derinlik='Yaklaşık 0,5 cm', hasat='Yaklaşık 2–4 hafta',
   aylar=[{'t': [3, 4, 5, 6]}, {'t': [9], 'not': 'serin bölgelerde ikinci ekim'}, {'t': [10]},
          {'t': [11, 12, 1, 2], 'not': 'ılıman bölgelerde; ya da örtü altında, iç mekânda saksıda'}],
   a=['Tere Tohumu'], r='tere', l=alt('aroma', 'Tere Tohumu')),
 'nane': dict(ad='Nane', g=A, grup='serin iklim', yontem='doğrudan ya da saksıda', derinlik='Yüzeye; çok ince örtülür ya da bastırılır',
   cimlenme='20–25 °C’de 10–15 gün', hasat='Bitkiler 15–20 cm boylanınca',
   aylar=[{'t': [3, 4, 5], 'not': 'ilkbahar ekimi'}, {'t': [11, 12, 1, 2], 'not': 'iç mekânda saksıda; kapalı alanda yıl boyu ekilebilir'},
          {'d': [3, 4], 'not': 'çok yıllık; havalar yumuşayınca'}],
   a=['Aromatik Bitki Tohumu'], r='nane', f='nane', l='q=nane tohumu', fl='q=nane fidesi'),
 'feslegen': dict(ad='Fesleğen (reyhan)', g=A, grup='sıcak iklim', yontem='fide ya da doğrudan', derinlik='Yaklaşık 0,5 cm',
   cimlenme='Ilık ortamda 1–2 hafta',
   aylar=[{'t': [3, 4], 'not': 'kapalı alanda viyole'}, {'t': [5], 'not': 'açık alana doğrudan, don tehlikesi geçince'}],
   a=['Aromatik Bitki Tohumu'], r='reyhan|feslegen', l='q=fesleğen'),
 'kekik': dict(ad='Kekik (zahter)', g=A, grup='sıcak iklim', yontem='doğrudan ya da saksıda', derinlik='Yüzeye; çok ince örtülür',
   hasat='Haziran–eylül',
   aylar=[{'t': [3, 4, 5], 'not': 'içeride saksıda ya da don tehlikesi geçince dışarıda'}],
   a=['Aromatik Bitki Tohumu'], r='kekik', l='q=kekik'),
 'biberiye': dict(ad='Biberiye', g=A, grup='sıcak iklim', yontem='fide', derinlik='Çok yüzeysel', cimlenme='Yavaş; çoğu zaman 2–4 hafta',
   aylar=[{'t': [3, 4], 'not': 'iç mekânda, ılık ortamda'}],
   a=['Aromatik Bitki Tohumu'], r='biberiye', l='q=biberiye tohumu'),
 'adacayi': dict(ad='Adaçayı', g=A, grup='sıcak iklim', yontem='fide ya da doğrudan', derinlik='Yaklaşık 0,5 cm',
   aylar=[{'t': [2], 'not': 'fide için iç ortamda'}, {'t': [3, 4, 5], 'not': 'ilkbahar ekimi'}, {'d': [4, 5], 'not': 'dondan zarar görür; don geçince'}],
   a=['Aromatik Bitki Tohumu'], r='adacayi', f='adacayi', l='q=adaçayı tohumu', fl='q=adaçayı fidesi'),
 'kisnis': dict(ad='Kişniş', g=A, grup='serin iklim', yontem='doğrudan', derinlik='1–1,5 cm',
   aylar=[{'t': [3, 4], 'not': 'ilkbahar ekimi'}, {'t': [9, 10], 'not': 'sonbahar ekimi'}],
   a=['Aromatik Bitki Tohumu'], r='kisnis', l='q=kişniş'),
 'melisa': dict(ad='Melisa (oğul otu)', g=A, grup='serin iklim', yontem='doğrudan ya da saksıda', derinlik='1–1,5 cm', cimlenme='Tahminen 20–25 gün',
   aylar=[{'t': [3, 4, 5, 6], 'not': 'ilkbahar–yaz'}],
   a=['Aromatik Bitki Tohumu'], r='melisa', l='q=melisa'),
 'tarhun': dict(ad='Tarhun', g=A, grup='serin iklim', yontem='doğrudan ya da saksıda', derinlik='0,5–1 cm',
   aylar=[{'t': [3, 4, 5], 'not': 'ilkbahar ekimi'}],
   a=['Aromatik Bitki Tohumu'], r='tarhun', l='q=tarhun'),
 'kuzukulagi': dict(ad='Kuzukulağı', g=A, grup='serin iklim', yontem='doğrudan', derinlik='Yaklaşık 1 cm', cimlenme='Tahminen 10–12 gün',
   aylar=[{'t': [3, 4, 5], 'not': 'ilkbahar ekimi'}, {'t': [8, 9], 'not': 'yaz sonu–sonbahar başı'}],
   r='kuzukulagi', l='q=kuzukulağı tohumu'),
}
# ---------- Çiçek (ayda iki kartta toplanır: iç mekânda ekim / açık alana ekim) ----------
def cicek(k, ad, r, i=None, t=None, d=None, **e):
    a = []
    for x in (d or []): a.append(dict(d=x[0], **({'not': x[1]} if len(x) > 1 else {})))
    for x in (i or []): a.append(dict(i=x[0], **({'not': x[1]} if len(x) > 1 else {})))
    for x in (t or []): a.append(dict(t=x[0], **({'not': x[1]} if len(x) > 1 else {})))
    TUR[k] = dict(ad=ad, g=C, r=r, aylar=a, **e)
cicek('lavanta', 'Lavanta', 'lavanta', i=[([2, 3],)])
cicek('aslanagzi', 'Aslanağzı', 'aslanagzi', i=[([2, 3],)], t=[([4, 5],)])
cicek('atescicegi', 'Ateş çiçeği', 'ates-cicegi', i=[([2, 3],)])
cicek('ayyildiz', 'Ay yıldız (gaillardia)', 'ay-yildiz', i=[([2, 3],)], t=[([3, 4, 5],)])
cicek('dahlia', 'Dahlia (yıldız çiçeği)', 'dahlia', i=[([2, 3],)])
cicek('gazanya', 'Gazanya', 'gazanya', i=[([2, 3],)])
cicek('petunya', 'Petunya', 'petunya', i=[([2, 3],)])
cicek('mine', 'Mine çiçeği', 'mine-cicegi', i=[([3],)])
cicek('saraypati', 'Saray patı', 'saray-pati', i=[([1, 2, 3],)])
cicek('husnuyusuf', 'Hüsnüyusuf', 'husnuyusuf', i=[([2, 3],)], t=[([4, 5],)])
cicek('aster', 'Aster', 'aster-cicegi', i=[([3],)], t=[([4, 5],)])
cicek('kontur', 'Kontür', 'kontur', i=[([3],)], t=[([4, 5],)])
cicek('papatya', 'Papatya', 'papatya', i=[([3],)], t=[([4, 5],)])
cicek('vapurdumani', 'Vapur dumanı', 'vapur-dumani', i=[([3],)], t=[([4, 5],)])
cicek('hanimdugmesi', 'Hanım düğmesi', 'hanim-dugmesi', i=[([2, 3],)], t=[([4, 5],)])
cicek('kadife', 'Kadife ve karagöz', 'kadife|karagoz', i=[([3],)], t=[([4, 5],)])
cicek('lupin', 'Lupin', 'lupin', i=[([2],)], t=[([3, 4, 5, 6],)])
cicek('ipekcicegi', 'İpek çiçeği', 'ipek-cicegi', i=[([3],)], t=[([4, 5],)])
cicek('cinevi', 'Çin evi', 'cin-evi', i=[([2, 3],)])
cicek('kina', 'Kına çiçeği', 'kina-cicegi', i=[([3],)], t=[([4, 5],)])
cicek('tilkikuyrugu', 'Tilki kuyruğu', 'tilki-kuyrugu', i=[([3],)], t=[([4, 5],)])
cicek('horozibigi', 'Horozibiği', 'horozibigi', t=[([4, 5, 6],)])
cicek('kraliyet', 'Kraliyet halısı', 'kraliyet-halisi', t=[([2, 3, 4, 5],)], i=[([11, 12, 1], 'iç mekânda yıl boyu')])
cicek('yeracelyasi', 'Yer açelyası', 'yer-acelyasi', t=[([2, 3, 4],)], i=[([11, 12, 1], 'iç mekânda her zaman')])
cicek('cancicegi', 'Çan çiçeği', 'can-cicegi', t=[([4, 5, 6],)], f='can-cicegi', d=[([3, 4, 5], 'ilkbahar dikimi'), ([9, 10], 'sonbahar dikimi')])
cicek('ezan', 'Ezan çiçeği', 'ezan-cicegi', t=[([3, 4, 5],), ([9],)])
cicek('aksamsefasi', 'Akşam sefası', 'aksam-sefasi', t=[([4, 5],)])
cicek('geceguzeli', 'Gece güzeli', 'gece-guzeli', t=[([4, 5],)])
cicek('kene', 'Kene çiçeği', 'kene-cicegi', t=[([4, 5],)])
cicek('kizgozu', 'Kız gözü', 'kiz-gozu', t=[([4, 5],)])
cicek('kosmos', 'Kozmos', 'kosmos', t=[([4, 5],)])
cicek('aycicegi', 'Süs ayçiçeği', 'aycicegi', t=[([4, 5],)])
cicek('laden', 'Latin çiçeği', 'latin-cicegi', t=[([4, 5],)])
cicek('sabahsefasi', 'Sabah sefası', 'sabah-sefasi', t=[([4, 5],)])
cicek('suskabagi', 'Süs kabağı', 'sus-kabagi', t=[([5],)])
cicek('zinya', 'Zinya', 'zinya', t=[([4, 5, 6],)])
cicek('dilber', 'Dilber kirpiği', 'dilber-kirpigi', t=[([3, 4, 5],)])
cicek('hatmi', 'Hatmi', 'hatmi', t=[([4, 5],), ([8, 9], 'yaz sonu')])
cicek('karanfil', 'Karanfil', 'karanfil', t=[([4, 5, 6],)], f='karanfil', d=[([3, 4, 5], 'don tehlikesi geçince'), ([9, 10], 'ılıman kıyılarda sonbahar dikimi')])
cicek('yerkupesi', 'Hasekiküpesi', 'yer-kupelisi', t=[([3, 4],), ([9, 10],)])
cicek('hazeran', 'Hazeran', 'hazeran', t=[([2, 3],), ([9, 10],)])
cicek('ozlem', 'Özlem çiçeği', 'ozlem-cicegi', t=[([3, 4],), ([9, 10], 'saksıya')])
cicek('pamuk', 'Pamuk çiçeği', 'pamuk-cicegi', t=[([3, 4, 5],)])
cicek('nigella', 'Nigella', 'nigella', t=[([2, 3, 4, 5],), ([11, 12], 'ılık bölgelerde')])
cicek('gelincik', 'Gelincik', 'gelincik', t=[([2, 3],), ([9, 10, 11], 'ılıman kıyılarda')])
cicek('sebboy', 'Şebboy', 'sebboy', i=[([2, 3],)], t=[([8, 9, 10], 'ılıman kıyılarda')], f='sebboy', d=[([3, 4], 'ilkbahar dikimi'), ([9, 10, 11], 'ılıman kıyılarda; serin geceleri sever')])
cicek('nergis', 'Portakal nergisi', 'portakal-nergisi', t=[([3, 4, 5],), ([9, 10], 'kışı ılık kıyılarda')])
cicek('hercai', 'Hercai menekşe', 'hercai', i=[([7, 8, 9], 'sonbahar-kış çiçeği için viyole'), ([2], 'ilkbahar çiçeği için')])
cicek('yakutkolyesi', 'Yakut kolyesi (sukulent)', 'yakut-kolyesi', f='yakut-kolyesi', d=[([4, 5, 6], 'saksıda; dondan korunmalı')])
cicek('buzcicegi', 'Buz çiçeği (sukulent)', 'buz-cicegi', f='buz-cicegi', d=[([4, 5, 6], 'don tehlikesi geçince; yer örtücü ya da saksıda')])
cicek('karisik', 'Karışık çiçek', 'karisik-cicek', t=[([3, 4],), ([9, 10],)])
js = 'const TUR=' + json.dumps(TUR, ensure_ascii=False, separators=(',', ':')) + ';\n'
s = open(YOL, encoding='utf-8').read()
s2, n = re.subn(r'^const TUR=\{.*?\};\n', lambda m: js, s, count=1, flags=re.M | re.S)
assert n == 1
open(YOL, 'w', encoding='utf-8').write(s2)
print('TUR:', len(TUR), 'tür')
