#!/usr/bin/env python3
# İş Makinesi Kiralama teması (tema havuzu: 'platform'): ikas ürün dışa aktarımından (CSV) temiz makine verisi.
# Yalnız ad, slug, marka, kategori, açıklama metni, teknik özellik tablosu ve görsel adresleri okunur.
# Fiyat, indirimli fiyat, alış fiyatı, stok, barkod ve benzeri sütunlar HİÇ okunmaz (eski sistemden kalma; depoya girmez).
# CSV depoya eklenmez: yalnız çıktı (veri/platform/makineler.json) ve küçültülmüş görseller (veri/platform/foto/) eklenir.
#
#   python3 -I scripts/platform-veri.py <urunler.csv>            # makineler.json
#   python3 -I scripts/platform-veri.py <urunler.csv> --gorsel   # + görselleri indirir (webp, en çok 900 px)
import csv, html as H, io, json, os, re, sys, unicodedata, urllib.request
from collections import Counter

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V = os.path.join(KOK, 'veri', 'platform')
FOTO = os.path.join(V, 'foto')
OKUNAN = ('İsim', 'Açıklama', 'Marka', 'Kategoriler', 'Resim URL', 'Slug', 'Metadata Başlık', 'Metadata Açıklama', 'Silindi mi?')

# CSV kategori yolu → tema kategorisi (sıra ana sayfa ve menü sırasıdır).
# ust: menüde üst grup (dikey: dikey yükselen platformlar, bom: bomlu arazi tipi, arac: araçla taşınan); tur: tek makine için tür adı;
# secim: kategori sayfasında "ne zaman tercih edilir" (genel bilgi; makineye özgü sayı yazılmaz)
UST = [('dikey', 'Dikey yükselen platformlar'), ('bom', 'Bomlu platformlar'), ('arac', 'Römorklu ve araçüstü platformlar')]
KATEGORI = [
    ('akulu-makasli-platform', 'Makaslı Platformlar', 'Makaslı Platformlar>Akülü - Makaslı Platformlar',
     'Platformu dikey olarak yükselten, akülü çalışan makaslı platformlar. İç mekânda, depo ve üretim alanlarında, düz zeminde çalışma için.',
     'dikey', 'Akülü makaslı platform', 'İç mekân ve düz zeminde dikey erişim; geniş platformda birden fazla kişiyle ve malzemeyle çalışma.'),
    ('akulu-dikey-platform', 'Dikey Platformlar', 'Dikey Platformlar',
     'Kompakt ölçüleriyle dar alanlarda tek kişilik yükseğe erişim için akülü dikey direkli platformlar.',
     'dikey', 'Akülü dikey platform', 'Dar koridor, raf arası ve kapı geçişi gereken iç mekân işleri; tek kişilik bakım ve sipariş toplama.'),
    ('cekilebilir-platform', 'Çekilebilir Platformlar', 'Çekilebilir Platformlar',
     'Hafif yapılı, elle konumlandırılan dikey direkli platformlar. Bina içi bakım, montaj ve tesisat işleri için.',
     'dikey', 'Çekilebilir platform', 'Hassas zeminli iç mekânlarda hafif bakım, montaj ve tesisat işleri; elle konumlandırma.'),
    ('dizel-eklemli-platform', 'Eklemli Platformlar', 'Eklemli Platformlar>Dizel - Eklemli Platformlar',
     'Eklemli bom yapısıyla engellerin üzerinden ve yana erişim sağlayan, dizel motorlu arazi tipi platformlar.',
     'bom', 'Dizel eklemli platform', 'Engebeli arazide, engellerin üzerinden ve arkasından erişim gereken şantiye ve tesis işleri.'),
    ('dizel-teleskopik-platform', 'Teleskopik Platformlar', 'Teleskopik Platformlar',
     'Teleskopik bomla yükseğe ve uzağa erişim sağlayan, dizel motorlu arazi tipi platformlar.',
     'bom', 'Dizel teleskopik platform', 'Arazide yükseğe ve uzağa doğrudan erişim; geniş yatay erişim gereken cephe ve çelik yapı işleri.'),
    ('romorklu-platform', 'Römorklu Platformlar', 'Römorklu Platformlar',
     'Araçla çekilerek sahadan sahaya taşınan, stabilizer ayaklı römorklu eklemli platformlar.',
     'arac', 'Römorklu platform', 'Sık yer değiştiren kısa süreli işler; araçla çekilip stabilizer ayaklarla kurulum.'),
    ('aracustu-platform', 'Araçüstü Platformlar', 'Araçüstü Platformlar',
     'Kamyon şasisine monte, yüksek çalışma yüksekliği ve geniş yatay erişim gerektiren işler için araçüstü platformlar.',
     'arac', 'Araçüstü platform', 'Çok yüksek çalışma, yol kenarı, cephe ve kule işleri; kamyon şasisiyle sahaya gelir.'),
]
KAT_YOL = {k[2]: k[0] for k in KATEGORI}

def slugla(s):
    s = s.translate(str.maketrans('çğıöşüÇĞİÖŞÜ', 'cgiosuCGIOSU')).lower()
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', s)).strip('-')

def duz(x):  # HTML → düz metin
    return re.sub(r'\s+', ' ', H.unescape(re.sub(r'<[^>]+>', ' ', x or ''))).strip()

# ---------- birleşik kelimeler ----------
# Kaynak açıklamalar Word'den aktarılırken satır sonları silinmiş ("tamamenelektrikli"). Derlemde az geçen (≤ 6) bir kelime, derlemde
# ayrıca geçen iki kelimeye bölünebiliyorsa ve ikinci parça yaygın bir ek değilse bölünür. Bölünen her kelime ekrana yazılır (gözden geçirme).
KISA = {'ve', 'bu', 'en', 'ile', 'bir', 'da', 'de', 'ya', 'iç', 'dış', 'tek', 'çok', 'için', 'gibi', 'daha', 'olan', 'her', 'dar', 'yük', 'bom', 'jib', 'aks'}
EK = {'da', 'de', 'ta', 'te', 'lik', 'lık', 'luk', 'lük', 'lar', 'ler', 'ları', 'leri', 'dır', 'dir', 'tır', 'tir', 'dur', 'dür', 'ını', 'ini', 'ken',
      'dan', 'den', 'tan', 'ten', 'nın', 'nin', 'ndan', 'nden', 'sına', 'sine', 'yla', 'yle', 'ıyla', 'iyle', 'daki', 'deki', 'lığı', 'liği', 'lere', 'lara',
      'sinde', 'sında', 'ında', 'inde', 'sını', 'sini', 'mak', 'mek', 'ması', 'mesi', 'sız', 'siz', 'suz', 'süz', 'lı', 'li', 'lu', 'lü'}
def kelimeler(t): return re.findall(r'[A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû]+', t)
def tr_kucuk(w): return w.replace('I', 'ı').replace('İ', 'i').lower()
def ayirici(metinler):
    sayi = Counter(tr_kucuk(w) for t in metinler for w in kelimeler(t))
    def iyi(p, son=False):
        if son and p in EK: return False
        return p in KISA or (len(p) >= 3 and sayi[p] >= 1)
    def bol(w):
        lw = tr_kucuk(w)
        if len(lw) < 6 or sayi[lw] > 6: return None
        en = None
        for i in range(2, len(lw) - 1):
            a, b = lw[:i], lw[i:]
            if iyi(a) and iyi(b, True):
                p = min(sayi[a] if a not in KISA else 99, sayi[b] if b not in KISA else 99)
                if p > sayi[lw] and (not en or p > en[0]): en = (p, i)
        return None if not en else w[:en[1]] + ' ' + w[en[1]:]
    return bol
# Otomatik ayırıcının kaçırdıkları: elle gözden geçirilmiş tablo (kaynak metinde bitişik yazılmış kelimeler)
BIRLESIK = {
 'Farklıuygulamalar':'Farklı uygulamalar','Katlanabilenkorkuluklarla':'Katlanabilen korkuluklarla','Orantısalkumanda':'Orantısal kumanda','Tamyüksekliğe':'Tam yüksekliğe',
 'akssayesinde':'aks sayesinde','akışınızkesintisiz':'akışınız kesintisiz','alternatiflerekıyasla':'alternatiflere kıyasla','aralarıarasında':'aralarında','aralarındazaman':'aralarında zaman',
 'arayanlariçin':'arayanlar için','asansörlerdenkolaylıkla':'asansörlerden kolaylıkla','açısısayesinde':'açısı sayesinde','bakımsüreçlerini':'bakım süreçlerini','bomesnekliğiyle':'bom esnekliğiyle',
 'böylecebinalar':'böylece binalar','destektekerlekleri':'destek tekerlekleri','devrekesicili':'devre kesicili','ekipmanıngüvenle':'ekipmanın güvenle','elektriklipompa':'elektrikli pompa',
 'emisyonsuzperformansıyla':'emisyonsuz performansıyla','engellerinarkasındaki':'engellerin arkasındaki','eğimisayesinde':'eğimi sayesinde','fazlaoperatörle':'fazla operatörle',
 'geçebilmeözelliği':'geçebilme özelliği','girişçıkışını':'giriş çıkışını','güçlendirilmişüst':'güçlendirilmiş üst','hareketalarmı':'hareket alarmı','hareketaçılarıyla':'hareket açılarıyla',
 'hareketserbestisiyle':'hareket serbestisiyle','hattındanplatforma':'hattından platforma','hızlandırarakverimliliğinizi':'hızlandırarak verimliliğinizi','iddialımodellerinden':'iddialı modellerinden',
 'ihtiyaçlarınıkarşılar':'ihtiyaçlarını karşılar','imkanısayesinde':'imkanı sayesinde','indirmeözellikleriyle':'indirme özellikleriyle','izbırakmayan':'iz bırakmayan','iştamamlarsınız':'iş tamamlarsınız',
 'kapıyüksekliklerinden':'kapı yüksekliklerinden','kolaytamirat':'kolay tamirat','kompakttasarımıyla':'kompakt tasarımıyla','kullanıcılariçin':'kullanıcılar için','kullanımkonforudur':'kullanım konforudur',
 'kullanımsağlanır':'kullanım sağlanır','kıvılcımtutucu':'kıvılcım tutucu','makineylebirçok':'makineyle birçok','manevrakabiliyetine':'manevra kabiliyetine','montajprojelerinde':'montaj projelerinde',
 'mseçenekleriyle':'m seçenekleriyle','muhafazasıve':'muhafazası ve','operasyonlarındaverimlilik':'operasyonlarında verimlilik','operatörlegüvenle':'operatörle güvenle','operatörlermakineye':'operatörler makineye',
 'performansıylaverimliliğinizi':'performansıyla verimliliğinizi','rüzgarşiddetine':'rüzgar şiddetine','sağlammalzemeden':'sağlam malzemeden','sipariştoplamaya':'sipariş toplamaya',
 'sunarakoperasyonel':'sunarak operasyonel','süreleriboyunca':'süreleri boyunca','sürülebilirözelliği':'sürülebilir özelliği','toplamayıkolaylaştıran':'toplamayı kolaylaştıran',
 'vadedeekonomik':'vadede ekonomik','vekonumlandırılmasını':'ve konumlandırılmasını','verimialmanızı':'verimi almanızı','vermedengüvenle':'vermeden güvenle','yükseklikteayarlanabilir':'yükseklikte ayarlanabilir',
 'yüksekliğiile':'yüksekliği ile','yüksekliğive':'yüksekliği ve','yükseksıcaklıklarda':'yüksek sıcaklıklarda','yüksektekiuzak':'yüksekteki uzak','Çeşitlisürücü':'Çeşitli sürücü',
 'Çıkarılabilenmotor':'Çıkarılabilen motor','çalışmasıylaverimliliğinizi':'çalışmasıyla verimliliğinizi','çokyönlülüğü':'çok yönlülüğü','üretimtesisleri':'üretim tesisleri','üretimtesislerine':'üretim tesislerine',
 'ürünlerigüvenle':'ürünleri güvenle','şekildedonatılabilir':'şekilde donatılabilir','erişimve':'erişim ve','paketive':'paketi ve','yarıçapıile':'yarıçapı ile','birdiğer':'bir diğer',
 'altkontrol':'alt kontrol','camişleri':'cam işleri','güçihtiyacı':'güç ihtiyacı','vedenge':'ve denge','veengelsiz':'ve engelsiz','veorantısal':'ve orantısal','yakıtseviye':'yakıt seviye',
 'ileçok':'ile çok','çokçeşitli':'çok çeşitli','sessizve':'sessiz ve',
}
_BRX = re.compile(r'(?<![A-Za-zÇĞİÖŞÜçğıöşüâîû])(' + '|'.join(sorted(map(re.escape, BIRLESIK), key=len, reverse=True)) + r')(?![A-Za-zÇĞİÖŞÜçğıöşüâîû])')

def duzelt(t, bol, gun):
    def k(m):
        w = m.group(0); y = bol(w)
        if y: gun.add(w + ' → ' + y); return y
        return w
    t = re.sub(r'(?<=[a-zçğıöşü])([,.;:])(?=[A-Za-zÇĞİÖŞÜçğıöşü]{2})', r'\1 ', t)  # "montaj,elektrik" → "montaj, elektrik"
    t = _BRX.sub(lambda m: BIRLESIK[m.group(1)], t)
    return re.sub(r'[A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû]+', k, t)

# ---------- açıklama: paragraflar + teknik tablo ----------
def ayikla(ac):
    ac = re.sub(r'</?o:p>', '', ac or '')
    i = ac.find('<table')
    govde, tablo = (ac[:i], ac[i:]) if i >= 0 else (ac, '')
    govde = re.sub(r'<p[^>]*>\s*(?:<b>)?\s*Teknik Özellikler\s*(?:</b>)?\s*</p>\s*$', '', govde.strip(), flags=re.I)
    paras = []
    for m in re.finditer(r'<p[^>]*>(.*?)</p>', govde, re.S):
        x = m.group(1)
        x = re.sub(r'<(?!/?b\b)[^>]+>', '', x)            # yalnız <b> kalır
        x = re.sub(r'<b>\s*</b>', '', x).strip()
        x = re.sub(r'\s+', ' ', H.unescape(x)).replace('<b>', '\x01').replace('</b>', '\x02')
        x = H.escape(x, quote=False).replace('\x01', '<b>').replace('\x02', '</b>')
        if duz(x) and not re.fullmatch(r'(?i)teknik özellikler', duz(x)): paras.append(x)
    satir = []
    for tr in re.findall(r'<tr[^>]*>(.*?)</tr>', tablo, re.S):
        c = [duz(t) for t in re.findall(r'<td[^>]*>(.*?)</td>', tr, re.S)]
        if len(c) >= 2 and c[0] and c[1] and not (c[0] == 'Özellik' and c[1] == 'Değer'): satir.append([c[0], c[1]])
    return paras, satir

# Teknik tablo başlıkları: ilk kelime büyük, diğerleri küçük (kısaltmalar ve ® aynen); aynı başlık iki kez gelirse ilki kalır.
def baslik(k):
    w = k.strip().split(' ')
    return ' '.join([w[0]] + [x if len(x) >= 2 and x.isupper() else tr_kucuk(x) for x in w[1:]])
# grup: e (erişim ve kapasite), o (ölçü ve ağırlık), h (hareket, güç ve donanım)
def ogrup(k):
    kl = tr_kucuk(k)
    if re.search(r'yakıt|hidrolik', kl): return 'h'
    if re.search(r'nakliye|saklama|kapalı|toplam|genişlik|uzunlu|yüksekli|ağırlı|ölçü|basma|aks|yarıçap|salınım', kl) and not re.search(r'çalışma yük|platform yük|kaldırma yük|erişim', kl): return 'o'
    if re.search(r'çalışma yük|platform yük|yatay|erişim|kapasite|kaldırma yük|jib|bom|dönüş|dönme açısı|rüssel', kl): return 'e'
    return 'h'
def ozellikler(satir, bol, gun):
    out, gor = [], set()
    for k, v in satir:
        k = baslik(duzelt(k, bol, gun)); n = re.sub(r'\s*\([^)]*\)$', '', k).lower()
        if n in gor: continue
        gor.add(n); out.append([k, v, ogrup(k)])
    return out

def sayi_m(v):
    m = re.search(r'(\d+(?:[.,]\d+)?)', v or '');
    return float(m.group(1).replace(',', '.')) if m else None

def anahtar(ad, satir, metin, kat):
    """Kartta gösterilen özet: yalnız tabloda ya da adda açıkça yazanlar."""
    a = {}
    for k, v in satir:
        kl = tr_kucuk(k)
        if 'calisma' not in a and kl.startswith('çalışma yüksekliği'):
            n = sayi_m(v)
            if n: a['calisma'] = n
        elif 'kapasite' not in a and re.match(r'(yük|platform|kaldırma|sepet taşıma) kapasitesi', kl):
            t = v.strip()
            if re.fullmatch(r'\d+(?:[.,]\d+)?', t) and re.search(re.escape(t) + r'\s*kg', metin): t += ' kg'  # birim açıklamada yazıyorsa
            if re.search(r'kg', t): a['kapasite'] = t
        elif 'yatay' not in a and re.match(r'yatay(da)? erişim', kl):
            n = sayi_m(v)
            if n: a['yatay'] = n
    if re.search(r'Akülü', ad): a['enerji'] = 'Akülü'
    elif re.search(r'Dizel', ad): a['enerji'] = 'Dizel'
    elif re.search(r'AC ve DC enerji', metin): a['enerji'] = 'Elektrik (AC/DC)'
    return a

def main():
    if len(sys.argv) < 2: sys.exit('Kullanım: python3 -I scripts/platform-veri.py <urunler.csv> [--gorsel]')
    satirlar = list(csv.DictReader(open(sys.argv[1], encoding='utf-8-sig')))
    satirlar = [{k: r.get(k, '') for k in OKUNAN} for r in satirlar]  # diğer sütunlar (fiyat, stok…) burada atılır
    satirlar = [r for r in satirlar if str(r['Silindi mi?']).lower() != 'true' and r['İsim'].strip()]
    ham = [ayikla(r['Açıklama']) for r in satirlar]
    bol = ayirici([duz(' '.join(p)) for p, _ in ham] + [r['Metadata Açıklama'] for r in satirlar] + [' '.join(a + ' ' + b for a, b in t) for _, t in ham])
    gun = set(); M = []
    for r, (paras, satir) in zip(satirlar, ham):
        kat = KAT_YOL.get(r['Kategoriler'].split(';')[0].strip())
        if not kat: print('Uyarı: kategori eşleşmedi:', r['İsim'], r['Kategoriler']); continue
        paras = [duzelt(p, bol, gun) for p in paras]
        ad = re.sub(r'\s+', ' ', r['İsim']).strip()
        metin = duz(' '.join(paras))
        slug = slugla(r['Slug'] or ad)
        model = re.split(r'\s+[-|]\s+|\s+(?=Akülü|Dizel|Römorklu|Çekilebilir|Araçüstü)', ad)[0].strip()
        marka = (r['Marka'] or '').strip() or ('Haulotte' if 'Haulotte' in ad or 'Haulotte' in metin[:200] else 'Ruthmann' if 'Ruthmann' in ad else '')
        model = re.sub(r'^(Haulotte|Ruthmann)\s+', '', model)
        gorsel = [u.strip() for u in r['Resim URL'].split(';') if re.match(r'^https://cdn\.myikas\.com/images/[\w/-]+\.(webp|jpe?g|png)$', u.strip())][:3]
        M.append({'slug': slug, 'ad': ad, 'model': model, 'marka': marka, 'kat': kat,
                  'ozet': duzelt(re.sub(r'\s+', ' ', r['Metadata Açıklama']).strip(), bol, gun)[:300],
                  'metab': re.sub(r'\s+', ' ', r['Metadata Başlık']).strip()[:160],
                  'aciklama': paras, 'ozellik': ozellikler(satir, bol, gun),
                  'anahtar': anahtar(ad, satir, metin, kat), 'kaynak_gorsel': gorsel})
    sira = {k[0]: i for i, k in enumerate(KATEGORI)}
    M.sort(key=lambda m: (sira[m['kat']], m['anahtar'].get('calisma') or 0, m['ad']))
    os.makedirs(V, exist_ok=True)
    out = {'not': 'Kaynak: ikas ürün dışa aktarımı (yalnız ad, slug, marka, kategori, açıklama, teknik tablo, görsel). Fiyat ve stok bilgisi bilerek alınmadı.',
           'ust': [{'slug': s, 'ad': a} for s, a in UST],
           'kategoriler': [{'slug': s, 'ad': a, 'aciklama': d, 'ust': u, 'tur': t, 'secim': c} for s, a, _, d, u, t, c in KATEGORI],
           'makineler': M}
    json.dump(out, open(os.path.join(V, 'makineler.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(len(M), 'makine yazıldı:', os.path.join(V, 'makineler.json'))
    for g in sorted(gun): print('  ayrıldı:', g)
    if '--gorsel' in sys.argv: gorseller(M)

def gorseller(M):
    from PIL import Image
    os.makedirs(FOTO, exist_ok=True)
    for m in M:
        for i, u in enumerate(m['kaynak_gorsel']):
            hedef = os.path.join(FOTO, 'm-%s-%d.webp' % (m['slug'], i + 1))
            if os.path.exists(hedef): continue
            veri = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
            im = Image.open(io.BytesIO(veri)).convert('RGB'); im.thumbnail((900, 900))
            im.save(hedef, 'WEBP', quality=66, method=6)
            print('  görsel', os.path.basename(hedef), os.path.getsize(hedef) // 1024, 'KB')

if __name__ == '__main__':
    main()
