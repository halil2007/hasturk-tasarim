# HasTürk ve Tarım Dünyası mağazalarındaki gerçek müşteri yorumlarından, TohumExpress'te satılan ürünlere ait
# olanları ayıklar. Depoya yalnız: ürün adresi, yıldız, başlık, yorum metni, tarih ve yorumcunun baş harfleri yazılır.
# E-posta, tam ad ve sipariş numarası ALINMAZ (depo herkese açık).
# Her kayıt "a": 1 (aktarılan) işaretini taşır: sayfada gösterilir ama Google'a yıldız (aggregateRating/Review
# yapılandırılmış verisi) olarak bildirilmez; Google başka siteden toplanan yorumların işaretlenmesine izin vermez.
# Tohum Express'te yazılan yeni yorumlar bu işareti taşımaz ve Google'a bildirilir.
#
# Eşleştirme: HasTürk ürün kimlikleri ürün dosyalarındaki "Ürün Grup ID" ile; Tarım Dünyası kimlikleri
# public/tarim/products.json üzerinden ürün adına çevrilip TohumExpress'teki aynı adlı ürünle eşleşir.
#
# Kullanım: python3 veri/tohumexpress/yorum-aktar.py <tohum.xlsx> <toprak-gubre.csv> <fide.csv> <yorumlar.csv> [yorumlar2.csv ...]
import csv, json, os, re, sys
from collections import defaultdict

def csv_oku(yol):
    raw = open(yol, encoding='utf-8-sig').read(); d = csv.Sniffer().sniff(raw[:5000]).delimiter
    return list(csv.DictReader(raw.splitlines(), delimiter=d))

def norm(t):
    t = (t or '').lower().replace('ı', 'i').replace('İ', 'i')
    for a, b in zip('ğüşöçâ', 'gusoca'): t = t.replace(a, b)
    return re.sub(r'[^a-z0-9]+', '', t)

def main(xlsx_yol, toprak_yol, fide_yol, *yorum_yollari):
    ana = os.path.dirname(__file__); kok = os.path.abspath(os.path.join(ana, '..', '..'))
    secili = set(json.load(open(os.path.join(ana, 'toprak-gubre-site.json')))) | set(json.load(open(os.path.join(ana, 'fide-site.json')))) | set(json.load(open(os.path.join(ana, 'yatak-saksi-site.json'))))
    id2slug, ad2slug = {}, {}
    import openpyxl
    wb = openpyxl.load_workbook(xlsx_yol, read_only=True); rows = list(wb.active.iter_rows(values_only=True)); h = rows[0]; ix = {n: i for i, n in enumerate(h)}
    for r in rows[1:]:
        if r[ix['Ürün Grup ID']] and r[ix['Slug']]:
            id2slug[r[ix['Ürün Grup ID']]] = r[ix['Slug']]; ad2slug[norm(r[ix['İsim']])] = r[ix['Slug']]
    for yol in (toprak_yol, fide_yol, os.path.join(ana, 'yatak-saksi-ikas.csv')):
        for r in csv_oku(yol):
            if r['Slug'] in secili:
                id2slug[r['Ürün Grup ID']] = r['Slug']; ad2slug[norm(r['İsim'])] = r['Slug']
    # Tarım Dünyası: kimlik → ad → TohumExpress ürünü
    tarim = json.load(open(os.path.join(kok, 'public', 'tarim', 'products.json')))
    for p in next(v for v in tarim.values() if isinstance(v, list) and v and isinstance(v[0], dict) and 'b' in v[0] and 'p' in v[0]):
        sl = ad2slug.get(norm(p['n']))
        if sl: id2slug.setdefault(p['id'], sl)
    out = defaultdict(list); gorulen = set(); toplam = 0
    for yol in yorum_yollari:
        for r in csv_oku(yol):
            if (r.get('Silindi mi?') or '').strip().lower() == 'true' or r['Değerlendirme ID'] in gorulen: continue
            gorulen.add(r['Değerlendirme ID'])
            s = id2slug.get(r['Ürün ID'])
            if not s: continue
            toplam += 1
            ad = (r.get('İsim') or '').strip(); soy = (r.get('Soyisim') or '').strip()
            bas = '. '.join(x[0].upper() for x in [ad, soy] if x) + '.' if ad or soy else 'Müşteri'
            gun, ayy, yil = (r.get('Oluşturulma Zamanı') or '01/01/2026').split('/')
            out[s].append({'y': int(float(r['Yıldız'])), 'b': (r.get('Başlık') or '').strip() or None, 'm': (r.get('Yorum') or '').strip() or None,
                           't': f'{yil}-{ayy}-{gun}', 'k': bas, 'a': 1})
    for s in out: out[s].sort(key=lambda x: x['t'], reverse=True); out[s].sort(key=lambda x: x['m'] is None)
    json.dump(out, open(os.path.join(ana, 'yorumlar-site.json'), 'w'), ensure_ascii=False, indent=0)
    metinli = sum(1 for v in out.values() for x in v if x['m'])
    print(f'{toplam} yorum {len(out)} ürüne eşleşti ({metinli} metinli)')

if __name__ == '__main__':
    main(*sys.argv[1:])
