# ikas müşteri ve sipariş dışa aktarımlarını TohumExpress'in yeni sistemine aktarım biçimine çevirir.
# Kişisel veri içerir: ÇIKTILAR DEPOYA EKLENMEZ (depo herkese açık). Çıktı klasörü .gitignore'dadır.
#
# Kullanım:
#   python3 veri/tohumexpress/musteri-siparis-aktar.py <ikas-musteriler.csv> <ikas-siparisler.csv> [çıktı-klasörü]
#
# Müşteriler: eski siteden şifre taşınmaz. Her hesap "ilk_giriste_sifre" durumunda açılır; müşteri
# ilk kez giriş yapmaya çalıştığında e-postasına şifre belirleme bağlantısı gönderilir.
import csv, json, os, sys
from collections import defaultdict

def oku(yol):
    raw = open(yol, encoding='utf-8-sig').read()
    d = csv.Sniffer().sniff(raw[:5000]).delimiter
    return list(csv.DictReader(raw.splitlines(), delimiter=d))

def sayi(x):
    try: return round(float(str(x).replace(',', '.')), 2)
    except (TypeError, ValueError): return None

def adres(r, on):
    g = lambda k: (r.get(f'{on} {k}') or '').strip()
    return {k: v for k, v in {
        'ad_soyad': g('Adı'), 'adres': ' '.join(x for x in [g('1'), g('2')] if x), 'il': g('Şehir') or g('Eyalet'),
        'ilce': g('İlçe'), 'posta_kodu': g('Posta Kodu'), 'ulke': g('Ülke'), 'telefon': g('Telefon Numarası'),
    }.items() if v}

DURUM = {'DELIVERED': 'teslim_edildi', 'SHIPPED': 'kargoda', 'READY_FOR_SHIPMENT': 'hazirlaniyor', 'CREATED': 'yeni',
         'CANCELLED': 'iptal', 'REFUNDED': 'iade', 'PARTIALLY_REFUNDED': 'kismi_iade', 'WAITING_UPSELL_ACTION': 'yeni',
         'İletildi': 'teslim_edildi', 'Teslim Edildi': 'teslim_edildi', 'Kargoya Verildi': 'kargoda', 'Kargoda': 'kargoda',
         'Kargoya Hazır': 'hazirlaniyor', 'Hazırlanıyor': 'hazirlaniyor', 'Oluşturuldu': 'yeni', 'Yeni': 'yeni',
         'İptal Edildi': 'iptal', 'İade Edildi': 'iade', 'Kısmi İade Edildi': 'kismi_iade'}

def main(mus_yol, sip_yol, cikti):
    os.makedirs(cikti, exist_ok=True)
    # ---- siparişler: satırları sipariş numarasına göre grupla (ilk satır başlık bilgisidir)
    gruplar = defaultdict(list)
    for r in oku(sip_yol):
        gruplar[r['Sipariş Numarası']].append(r)
    siparisler = []
    for no, rs in gruplar.items():
        b = next((r for r in rs if (r.get('Toplam') or '').strip()), rs[0])
        vkn = (b.get('Fatura Adresi Vergi Numarası') or '').strip()
        fatura = {'tip': 'kurumsal' if vkn else 'bireysel', **adres(b, 'Fatura Adresi')}
        if vkn:
            fatura.update({'firma_unvani': (b.get('Fatura Adres Şirketi') or '').strip(), 'vergi_dairesi': (b.get('Fatura Adresi Vergi Dairesi') or '').strip(), 'vergi_no': vkn})
        elif (b.get('Fatura Adresi TC Kimlik No') or '').strip():
            fatura['tc_kimlik_no'] = b['Fatura Adresi TC Kimlik No'].strip()
        siparisler.append({
            'eski_no': no, 'eposta': (b.get('E-posta') or '').strip().lower(), 'musteri': (b.get('Müşteri Tam Adı') or '').strip(),
            'tarih': b.get('Sipariş Tarihi') or b.get('Oluşturulma Tarihi'), 'durum': DURUM.get((b.get('Sipariş Durumu') or '').strip(), (b.get('Sipariş Durumu') or '').strip().lower() or 'bilinmiyor'),
            'odeme_durumu': (b.get('Sipariş Ödeme Durumu') or '').strip(), 'odeme_yontemi': (b.get('Ödeme Yöntemi') or '').strip(),
            'ara_toplam': sayi(b.get('Ara Toplam')), 'kargo': sayi(b.get('Kargo Fiyatı')), 'vergi': sayi(b.get('Vergiler')), 'toplam': sayi(b.get('Toplam')),
            'iade_tutari': sayi(b.get('İade Tutarı')), 'kargo_yontemi': (b.get('Kargo Yöntemi') or '').strip(),
            'teslimat': adres(b, 'Kargo Adresi'), 'fatura': fatura,
            'kalemler': [{'ad': r['Ürün Adı'], 'marka': r.get('Ürün Marka'), 'sku': r.get('Ürün SKU') or None, 'barkod': r.get('Ürün Barkod') or None,
                          'adet': sayi(r.get('Ürün Sayısı')), 'birim_fiyat': sayi(r.get('Ürün İndirim Fiyatı')) or sayi(r.get('Ürün Satış Fiyatı')),
                          'varyant': ' '.join(x for x in [r.get('Varyant Adı 1'), r.get('Varyant Değeri 1')] if x) or None} for r in rs],
        })
    siparisler.sort(key=lambda o: o['tarih'] or '')
    # Müşterinin kaçıncı siparişi
    sira = defaultdict(int)
    for o in siparisler:
        sira[o['eposta']] += 1; o['musteri_siparis_sirasi'] = sira[o['eposta']]

    # ---- müşteriler
    musteriler = []
    for r in oku(mus_yol):
        if (r.get('Silindi mi?') or '').strip().lower() == 'true':
            continue
        e = (r.get('E-posta') or '').strip().lower()
        kendi = [o for o in siparisler if o['eposta'] == e]
        musteriler.append({
            'eski_id': r.get('Müşteri ID'), 'ad': (r.get('İsim') or '').strip(), 'soyad': (r.get('Soyisim') or '').strip(), 'eposta': e,
            'telefon': (r.get('Telefon Numarası') or '').strip() or None, 'kayit_tarihi': r.get('Oluşturulma Zamanı'),
            'eposta_izni': (r.get('Abonelik Durumu') or '').strip(), 'eski_hesap_durumu': (r.get('Hesap Durumu') or '').strip() or None,
            'siparis_sayisi': len(kendi) or int(sayi(r.get('Toplam Sipariş')) or 0), 'toplam_harcama': round(sum(o['toplam'] or 0 for o in kendi), 2) or sayi(r.get('Toplam Sipariş Tutarı')),
            'sifre_durumu': 'ilk_giriste_sifre',   # şifre taşınmaz; ilk girişte e-postaya şifre belirleme bağlantısı gider
            'kaynak': 'ikas-hasturk',
        })
    # Siparişi olup müşteri listesinde olmayanlar misafir müşteri olarak eklenir
    bilinen = {m['eposta'] for m in musteriler}
    for e in sorted({o['eposta'] for o in siparisler} - bilinen - {''}):
        o = next(x for x in siparisler if x['eposta'] == e); ad = o['musteri'].split(' ')
        kendi = [x for x in siparisler if x['eposta'] == e]
        musteriler.append({'eski_id': None, 'ad': ' '.join(ad[:-1]) or o['musteri'], 'soyad': ad[-1] if len(ad) > 1 else '', 'eposta': e, 'telefon': o['teslimat'].get('telefon'),
                           'kayit_tarihi': kendi[0]['tarih'], 'siparis_sayisi': len(kendi), 'toplam_harcama': round(sum(x['toplam'] or 0 for x in kendi), 2),
                           'sifre_durumu': 'misafir', 'kaynak': 'ikas-hasturk-misafir'})

    json.dump(musteriler, open(os.path.join(cikti, 'musteriler.json'), 'w'), ensure_ascii=False, indent=1)
    json.dump(siparisler, open(os.path.join(cikti, 'siparisler.json'), 'w'), ensure_ascii=False, indent=1)
    kur = sum(1 for o in siparisler if o['fatura']['tip'] == 'kurumsal')
    print(f'{len(musteriler)} müşteri ({sum(1 for m in musteriler if m["sifre_durumu"] == "misafir")} misafir), '
          f'{len(siparisler)} sipariş ({kur} kurumsal fatura), {sum(len(o["kalemler"]) for o in siparisler)} kalem → {cikti}')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else os.path.join(os.path.dirname(__file__), 'aktarim'))
