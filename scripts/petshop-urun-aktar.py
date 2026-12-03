#!/usr/bin/env python3
# Pet Shop ürünlerini ikas Excel dışa aktarımından veri/petshop/urunler.json'a dönüştürür.
# Excel depoya konmaz; yolu argüman olarak verilir:
#   python3 scripts/petshop-urun-aktar.py /yol/ikas-urunler.xlsx [--gorsel-indir]
# --gorsel-indir: Resim URL'lerindeki görseller (cdn.myikas.com, 1080 px) veri/tohumexpress/gorsel/petshop/<id>.webp
#   olarak indirilir (var olanlar atlanır). Ardından tohumexpress.com/g/ deposuna yüklemek için:
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/tohumexpress-gorsel-yukle.py
# Çıktılar: veri/petshop/urunler.json, veri/petshop/ikas-kategori-esleme.json
# GİZLİ: Alış Fiyatı ve Tedarikçi sütunları hiçbir zaman okunmaz/yazılmaz (depo herkese açık).
import collections, datetime, json, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CIKTI = os.path.join(KOK, 'veri', 'petshop')
G_DIZIN = 'petshop'  # tohumexpress.com/g/petshop/<id>/image_<boyut>.webp
G_KLASOR = os.path.join(KOK, 'veri', 'tohumexpress', 'gorsel', G_DIZIN)
G_BOYUT = 1080  # ana dosya boyu; yayın betiği 360/540/720/1080 üretir
YASAK = {'Alış Fiyatı', 'Tedarikçi'}

def sayi(v):
    if v in (None, ''): return None
    try: f = float(str(v).replace(',', '.'))
    except ValueError: return None
    return int(f) if f == int(f) else round(f, 2)

def dogru(v): return str(v).strip().lower() == 'true'

def gorsel_id(url):
    m = re.match(r'https://cdn\.myikas\.com/images/[0-9a-f-]+/([0-9a-f-]{36})/image_\d+\.webp$', url.strip())
    return m.group(1) if m else None

def barkodlar(v, bozuk):
    out = []
    for b in re.split(r'[;,\s]+', str(v or '').strip()):
        if not b: continue
        if re.fullmatch(r'\d{8,14}', b): out.append(b)
        else: bozuk.append(b)  # Excel bilimsel gösterime çevirmiş (ör. 8.699E+12): basamaklar kayıp
    return out

def yollar(v):
    return [y.strip() for y in re.split(r'[;,]', str(v or '')) if y.strip()]

def oku(xlsx):
    import openpyxl
    wb = openpyxl.load_workbook(xlsx, read_only=True)
    satirlar = list(wb.active.iter_rows(values_only=True))
    bas = [str(h).strip() if h is not None else '' for h in satirlar[0]]
    stok_sut = [i for i, h in enumerate(bas) if h.startswith('Stok:')]
    kayitlar = []
    for s in satirlar[1:]:
        if not any(x not in (None, '') for x in s): continue
        d = {h: s[i] for i, h in enumerate(bas) if h and h not in YASAK and not h.startswith('Stok:')}
        stoklar = [sayi(s[i]) for i in stok_sut if sayi(s[i]) is not None]
        d['_stok'] = sum(stoklar) if stoklar else None
        kayitlar.append(d)
    return kayitlar

def donustur(kayitlar):
    gruplar = collections.OrderedDict()
    for d in kayitlar:
        if dogru(d.get('Silindi mi?')): continue
        gruplar.setdefault(d['Ürün Grup ID'], []).append(d)
    urunler, bozuk_barkod, indir = [], [], {}
    for gid, vs in gruplar.items():
        ilk = vs[0]
        def gorseller_of(d):
            out = []
            for u in str(d.get('Resim URL') or '').split(';'):
                i = gorsel_id(u) if u.strip() else None
                if i:
                    indir[i] = re.sub(r'image_\d+\.webp$', 'image_%d.webp' % G_BOYUT, u.strip())
                    p = '/g/%s/%s/image_%d.webp' % (G_DIZIN, i, G_BOYUT)
                    if p not in out: out.append(p)
            return out
        gorseller = []
        for d in vs:
            for p in gorseller_of(d):
                if p not in gorseller: gorseller.append(p)
        kat = []
        for d in vs:
            for y in yollar(d.get('Kategoriler')):
                if y not in kat: kat.append(y)
        birincil = max(kat, key=lambda y: (y.count('>'), -kat.index(y))) if kat else None
        etiket = str(ilk.get('Etiketler') or '')
        m = re.search(r'kdv_(\d+)', etiket)
        varyantlar = []
        if len(vs) > 1 or ilk.get('Varyant Tip 1'):
            for d in vs:
                degerler = []
                for n in (1, 2):
                    t, v = d.get('Varyant Tip %d' % n), d.get('Varyant Değer %d' % n)
                    if v not in (None, ''): degerler.append({'tip': str(t or '').strip(), 'deger': str(v).strip()})
                g = gorseller_of(d)
                varyantlar.append({
                    'id': d.get('Varyant ID'),
                    'ad': ' / '.join(x['deger'] for x in degerler),
                    'degerler': degerler,
                    'fiyat': sayi(d.get('Satış Fiyatı')),
                    'indirimli': sayi(d.get('İndirimli Fiyatı')),
                    'sku': str(d['SKU']).strip() if d.get('SKU') not in (None, '') else None,
                    'barkod': (barkodlar(d.get('Barkod Listesi'), bozuk_barkod) or [None])[0],
                    'stok': d['_stok'],
                    'desi': sayi(d.get('Desi')),
                    'gorsel': g[0] if g else None,
                    'aktif': dogru(d.get('Varyant Aktiflik')),
                })
        stok_top = [d['_stok'] for d in vs if d['_stok'] is not None]
        bk = barkodlar(ilk.get('Barkod Listesi'), [] if varyantlar else bozuk_barkod)
        urunler.append({
            'id': gid,
            'slug': str(ilk.get('Slug') or '').strip(),
            'ad': str(ilk.get('İsim') or '').strip(),
            'marka': str(ilk.get('Marka') or '').strip() or None,
            'aciklama': ilk.get('Açıklama') or '',
            'metab': str(ilk.get('Metadata Başlık') or '').strip() or None,
            'meta': str(ilk.get('Metadata Açıklama') or '').strip() or None,
            'kategori_yolu': birincil,
            'kategoriler': kat,
            'fiyat': sayi(ilk.get('Satış Fiyatı')),
            'indirimli': sayi(ilk.get('İndirimli Fiyatı')),
            'kdv': int(m.group(1)) if m else None,
            'sku': str(ilk['SKU']).strip() if ilk.get('SKU') not in (None, '') and not varyantlar else None,
            'barkod': bk[0] if bk and not varyantlar else None,
            'stok': sum(stok_top) if stok_top else None,
            'stoksuz_sat': dogru(ilk.get('Stoğu Tükenince Satmaya Devam Et')),
            'desi': sayi(ilk.get('Desi')),
            'google_kategori': sayi(ilk.get('Google Ürün Kategorisi')),
            'gorseller': gorseller,
            'varyantlar': varyantlar,
            'aktif': any(dogru(d.get('Varyant Aktiflik')) for d in vs),
            'olusturma': str(ilk.get('Oluşturulma Tarihi') or '') or None,
        })
    return urunler, bozuk_barkod, indir

def gorsel_indir(indir):
    os.makedirs(G_KLASOR, exist_ok=True)
    def al(kv):
        i, url = kv; hedef = os.path.join(G_KLASOR, i + '.webp')
        if os.path.exists(hedef) and os.path.getsize(hedef) > 0: return 'var'
        for _ in range(3):
            try:
                q = urllib.request.Request(url, headers={'User-Agent': 'petshop-urun-aktar'})
                with urllib.request.urlopen(q, timeout=60) as r: veri = r.read()
                if veri[:4] == b'RIFF' and veri[8:12] == b'WEBP':
                    open(hedef, 'wb').write(veri); return 'indi'
                return 'webp-degil'
            except Exception as e: hata = e
        return 'hata: %s' % hata
    with ThreadPoolExecutor(8) as h: sonuc = list(h.map(al, sorted(indir.items())))
    sayac = collections.Counter(s if not s.startswith('hata') else 'hata' for s in sonuc)
    print('görseller:', dict(sayac))
    for (i, u), s in zip(sorted(indir.items()), sonuc):
        if s not in ('var', 'indi'): print('  ', s, u)

def main():
    arg = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not arg: sys.exit('kullanım: petshop-urun-aktar.py <ikas.xlsx> [--gorsel-indir]')
    kayitlar = oku(arg[0])
    urunler, bozuk, indir = donustur(kayitlar)
    if '--gorsel-indir' in sys.argv: gorsel_indir(indir)
    # Yerelde olmayan görsel (ikas CDN'de 404) yayına giremez: listeden çıkar, kaynak adresini gorsel_eksik'te tut
    yerel = lambda p: os.path.exists(os.path.join(G_KLASOR, p.split('/')[3] + '.webp'))
    for u in urunler:
        eksik = [indir[p.split('/')[3]] for p in u['gorseller'] if not yerel(p)]
        u['gorseller'] = [p for p in u['gorseller'] if yerel(p)]
        for v in u['varyantlar']:
            if v['gorsel'] and not yerel(v['gorsel']): v['gorsel'] = None
        if eksik: u['gorsel_eksik'] = eksik
    tarih = max((u['olusturma'] or '' for u in urunler), default='')[:10] or datetime.date.today().isoformat()
    os.makedirs(CIKTI, exist_ok=True)
    dosya_tarih = datetime.date.fromtimestamp(os.path.getmtime(arg[0])).isoformat()
    json.dump({'surum': 1, 'kaynak': 'ikas dışa aktarımı (%s)' % dosya_tarih, 'gorsel_not': '/g/petshop/<id>/image_<360|540|720|1080>.webp',
               'urunler': urunler}, open(os.path.join(CIKTI, 'urunler.json'), 'w'), ensure_ascii=False, indent=1)
    sayim = collections.Counter(y for u in urunler for y in u['kategoriler'])
    birincil = collections.Counter(u['kategori_yolu'] for u in urunler)
    json.dump({'surum': 1, 'not': 'Excel kategori yolu → o yolu taşıyan ürün sayısı (birincil: ürünün ana yolu olarak sayım)',
               'yollar': {y: {'urun': n, 'birincil': birincil.get(y, 0)} for y, n in sorted(sayim.items())}},
              open(os.path.join(CIKTI, 'ikas-kategori-esleme.json'), 'w'), ensure_ascii=False, indent=1)
    print('ürün:', len(urunler), '| varyantlı:', sum(1 for u in urunler if u['varyantlar']),
          '| varyant:', sum(len(u['varyantlar']) for u in urunler), '| görsel:', len(indir), '| bozuk barkod:', len(bozuk))
    print('görselsiz ürün:', sum(1 for u in urunler if not u['gorseller']))

if __name__ == '__main__':
    main()
