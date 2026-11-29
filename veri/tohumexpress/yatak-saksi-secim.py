# Tarım Dünyası ikas dışa aktarımından (ikas-urunler_5.csv) bahçe yatakları, kuleler, bitki destek üniteleri ve saksıları
# Tohum Express'e hazırlar. Ürün adları ve görseller aynen kalır (fatura eşleşmesi); açıklama, meta başlık ve meta
# açıklama yatak-saksi-aciklama.json'daki özgün metinlerle değiştirilir.
#
# Kullanım (depo kökünden):
#   python3 veri/tohumexpress/yatak-saksi-secim.py <ikas-urunler_5.csv> [--tam <klasör>]
# Çıktılar:
#   veri/tohumexpress/yatak-saksi-site.json   {slug: [ad, marka, fiyat, eski, stok(1/0), görsel540, alt kategori, ana kategori]}
#   veri/tohumexpress/yatak-saksi-ikas.csv    ikas'a yüklenebilir, açıklama ve meta alanları yeniden yazılmış (alış fiyatı boş)
#   --tam verilirse aynı CSV alış fiyatlarıyla o klasöre de yazılır (depoya konmaz)
import csv, json, os, sys

KLAS = os.path.dirname(os.path.abspath(__file__))
CDN = 'https://cdn.myikas.com/images/'
ALT = {  # ikas alt kategori → site alt kategori (adlar aynı)
    'Klasik Sebze Yatakları': 'Klasik Sebze Yatakları', 'Şekilli Sebze Yatakları': 'Şekilli Sebze Yatakları', 'Uzun Sebze Yatakları': 'Uzun Sebze Yatakları',
    'Çiçeklik Serisi Yataklar': 'Çiçeklik Serisi Yataklar', 'Balkon ve Teras Sebze Yatakları': 'Balkon ve Teras Sebze Yatakları',
    'Dikey Tarım Kuleleri': 'Dikey Tarım Kuleleri', 'Bitki Destek Üniteleri': 'Bitki Destek Üniteleri', 'Dekoratif Saksılar': 'Dekoratif Saksılar', 'Viyoller': 'Viyoller',
}

def sayi(x):
    x = (x or '').strip().replace(',', '.')
    return float(x) if x else None

def oku(f):
    raw = open(f, encoding='utf-8-sig').read()
    d = csv.Sniffer().sniff(raw[:5000]).delimiter
    return list(csv.DictReader(raw.splitlines(), delimiter=d)), d

def main():
    if len(sys.argv) < 2: sys.exit(__doc__ if False else 'kullanım: yatak-saksi-secim.py <csv> [--tam klasör]')
    R, d = oku(sys.argv[1])
    tam = sys.argv[sys.argv.index('--tam') + 1] if '--tam' in sys.argv else None
    ack = {}
    p = os.path.join(KLAS, 'yatak-saksi-aciklama.json')
    if os.path.exists(p): ack = json.load(open(p, encoding='utf-8'))
    gr = {}
    for r in R:
        if r.get('Silindi mi?') == 'true': continue
        gr.setdefault(r['Slug'].strip(), []).append(r)
    site = {}
    for slug, L in gr.items():
        aktif = [r for r in L if r.get('Varyant Aktiflik') != 'false'] or L
        kat = aktif[0]['Kategoriler'].split(';')[0].split('>')
        alt = ALT.get(kat[-1].strip(), kat[-1].strip())
        ana = 'yatak' if 'Bahçe Yatakları ve Kuleleri' in aktif[0]['Kategoriler'] else 'saksi'
        def fiyat(r):
            sf, ind = sayi(r['Satış Fiyatı']), sayi(r['İndirimli Fiyatı'])
            return (ind, sf) if ind and sf and ind < sf else (sf, None)
        stoklu = [r for r in aktif if sayi(r.get('Stok:Ana Depo Yeni')) and sayi(r['Stok:Ana Depo Yeni']) > 0]
        ref = min(stoklu or aktif, key=lambda r: fiyat(r)[0] or 9e9)
        f, e = fiyat(ref)
        img = [u for u in ref['Resim URL'].split(';') if u.strip()] or [u for u in aktif[0]['Resim URL'].split(';') if u.strip()]
        site[slug] = [aktif[0]['İsim'].strip(), (aktif[0]['Marka'] or '').strip(), f, e, 1 if stoklu else 0,
                      img[0].replace(CDN, '').replace('/image_1950.webp', '/image_540.webp') if img else '', alt, ana]
    json.dump(site, open(os.path.join(KLAS, 'yatak-saksi-site.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    # ikas CSV: ad aynı, açıklama/meta yeniden yazılmış
    def yaz(yol, alis):
        with open(yol, 'w', encoding='utf-8-sig', newline='') as fo:
            w = csv.DictWriter(fo, fieldnames=list(R[0].keys()), delimiter=d)
            w.writeheader()
            for r in R:
                r2 = dict(r); a = ack.get(r['Slug'].strip())
                if a: r2['Açıklama'], r2['Metadata Başlık'], r2['Metadata Açıklama'] = a['aciklama'], a['meta_baslik'], a['meta']
                if not alis: r2['Alış Fiyatı'] = ''
                w.writerow(r2)
    yaz(os.path.join(KLAS, 'yatak-saksi-ikas.csv'), False)
    if tam: os.makedirs(tam, exist_ok=True); yaz(os.path.join(tam, 'yatak-saksi-ikas-tam.csv'), True)
    print(len(site), 'ürün;', sum(1 for v in site.values() if v[7] == 'yatak'), 'yatak/kule;', sum(1 for v in site.values() if v[7] == 'saksi'), 'saksı;',
          sum(1 for v in site.values() if v[4]), 'stokta;', len([s for s in site if s in ack]), 'açıklaması hazır')

if __name__ == '__main__':
    main()
