#!/usr/bin/env python3
# Uzun Sebze Yatakları (No:30–41): bahcekulesi.com ile birebir galeri ve kaynak bilgilerine sadık açıklama/meta (KV katalog).
# Kaynak: bahcekulesi.com ürün sayfaları (3 Aralık 2026). Bilgi eklenmez; yalnız kaynağın verdiği bilgi yeniden yazılır.
#   CLOUDFLARE_API_TOKEN=proxy-injected python3 scripts/bahcekulesi-uzun-guncelle.py [--kv]
import importlib.util, json, os, sys
KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('e', os.path.join(KOK, 'scripts/tohumexpress-ekipman-ekle.py')); E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)
G = json.load(open(os.path.join(KOK, 'veri/tohumexpress/bahcekulesi-uzun-galeri.json'), encoding='utf-8'))
D = '953a2786-2703-4f73-8ce6-cd126f76e942/'
ORTAK = ['b3d9e3ceb800438784a25636735792c3', '40a4af30dba44131816e0c16280e44ca', '69200f3c387b4c9786863a39dd5f21ab', '3db1c0fa63554ff9810650346c58a519', '50599dd871584f59ab2592bd4dad97bd']  # kaynaktaki sıra (5–9)
# no: (uzunluk, genişlik, alan m², toprak L, düz parça, gergi teli, cıvata seti)
O = {'41': (500, 85, '4,23', 1180, 40, 10, 156), '40': (400, 85, '3,38', 950, 32, 8, 128), '39': (290, 85, '2,44', 680, 24, 6, 100), '38': (190, 85, '1,59', 450, 16, 2, 76),
     '37': (500, 60, '2,98', 830, 38, 10, 148), '36': (400, 60, '2,38', 670, 30, 8, 120), '35': (290, 60, '1,72', 480, 22, 6, 92), '34': (190, 60, '1,12', 310, 14, 2, 68),
     '33': (500, 34, '1,68', 470, 36, 10, 140), '32': (400, 34, '1,34', 380, 28, 8, 112), '31': (290, 34, '0,97', 270, 20, 6, 84), '30': (190, 34, '0,63', 180, 12, 2, 60)}
KUL = {85: 'Geniş yapısıyla büyük bahçelerde sıra halinde ekim için uygundur.', 60: 'Bahçe kenarlarında ve yürüyüş yollarının yanında kullanıma uygundur.',
       34: 'Dar yapısıyla çit dibi, duvar kenarı, balkon ve teras kenarı gibi dar alanlara uygundur.'}

def aciklama(no, ad):
    L, W, A, T, duz, tel, civ = O[no]
    dol = ('<p>Bu ölçüde yatağın tamamını sebze ve fide toprağıyla doldurmanız önerilir.</p>' if no == '30' else
           '<ol><li><strong>Hazır toprakla:</strong> Alttaki üçte ikilik kısmı kendi bahçe toprağınız ve toprak güçlendiriciyle, üst kısmı sebze ve fide toprağıyla doldurun.</li>'
           '<li><strong>Kendi toprağınızla:</strong> Hacmin dörtte üçünü bahçe toprağı, dörtte birini toprak güçlendirici olacak şekilde karıştırın.</li></ol>')
    return (f'<p><strong>{ad}</strong>, {L} × {W} × 30 cm ölçüsünde modüler yükseltilmiş sebze yatağıdır. Yaklaşık <strong>{A} m² ekim alanı</strong> sunar, '
            f'dolması için yaklaşık <strong>{T} litre toprak</strong> gerekir (toprak dahil değildir). {KUL[W]}</p>'
            f'<h2>No:{no} uzun sebze yatağı teknik özellikleri</h2><table>'
            f'<tr><th>Dış ölçü</th><td>{L} × {W} cm</td></tr><tr><th>Yükseklik / toprak derinliği</th><td>30 cm</td></tr>'
            f'<tr><th>Ekim alanı</th><td>Yaklaşık {A} m²</td></tr><tr><th>Toprak hacmi</th><td>Yaklaşık {T} litre</td></tr>'
            '<tr><th>Malzeme</th><td>UV katkılı PP (polipropilen); gıdaya uygun, BPA içermez</td></tr><tr><th>Parça kalınlığı</th><td>2,2 mm</td></tr>'
            '<tr><th>Bağlantı</th><td>Galvaniz (paslanmaz) cıvata ve somun</td></tr><tr><th>Renk</th><td>Bej, Gri</td></tr>'
            '<tr><th>Garanti</th><td>5 yıl Bahçe Kulesi garantisi</td></tr></table>'
            '<p>Yüksek kaliteli, sağlam ve gıdaya uygun PP plastikten üretilir; BPA içermez. UV katkılı yapısı ve paslanmaz galvaniz bağlantı elemanlarıyla hava koşullarına dayanıklıdır. Ürün 5 yıl Bahçe Kulesi garantilidir. Modüler ve demonte yapısı sayesinde büyük boyutuna rağmen küçük bir kutuya sığar; kolayca taşınır ve depolanır.</p>'
            f'<h3>Kutu içeriği</h3><ul><li>{duz} adet düz parça</li><li>4 adet köşe parçası</li><li>{tel} adet gergi teli</li><li>{civ} adet M6×16 cıvata ve somun seti</li><li>1 adet montaj anahtarı</li><li>Resimli kurulum kılavuzu</li></ul>'
            '<h3>Kurulum</h3><p>Kurulum için gereken bütün cıvata, somun, gergi telleri, anahtar ve resimli kılavuz kutudan çıkar; ekstra alete gerek yoktur. Yatak demonte gönderilir. '
            'Uzatma setiyle uyumludur: eklenen her düz parça yatağın boyunu 26 cm uzatır; birden fazla uzatma seti eklenebilir.</p>'
            f'<h3>Yatak nasıl doldurulur?</h3>{dol}<p>Toprak ıslandıktan sonra yüzde 10–15 kadar oturur; doldururken bu payı hesaba katın.</p>'
            '<h3>Sık sorulanlar</h3>'
            '<p><strong>Kurulum için alet gerekir mi?</strong> Hayır. Montaj anahtarı dahil gereken her şey kutudadır.</p>'
            '<p><strong>Toprak dahil mi?</strong> Hayır, yatak topraksız gönderilir.</p>'
            '<p><strong>Garantisi var mı?</strong> Evet, 5 yıl Bahçe Kulesi garantisi vardır.</p>'
            '<p><strong>Sebze yetiştirmeye uygun mu?</strong> Evet. Gıdaya uygun PP’den üretilir ve BPA içermez.</p>'
            '<p><strong>Hangi genişliği seçmeliyim?</strong> Yatağa tek taraftan ulaşacaksanız 60–85 cm, iki taraftan ulaşacaksanız 110 cm’ye kadar genişlik rahat çalışma sağlar.</p>')

def main():
    K = json.loads(E.istek('GET', '/values/katalog'))
    n = 0
    for s, c in K.items():
        if 'uzun-seri-no-' not in s: continue
        no = s.split('uzun-seri-no-')[1].split('-')[0]
        L, W, A, T = O[no][:4]
        ids = G['urun'][no] + ORTAK
        gal = [D + 'bk-' + i + '/image_1080.webp' for i in ids]
        c['galeri'] = gal
        c['img'] = D + 'bk-' + ids[0] + '/image_540.webp'          # kart ve ana görsel: kaynaktaki ilk görsel
        for x in c.get('secenekler', []):                          # renk görselleri: kaynaktaki Bej (1.) ve Gri (2.) görsel
            if x.get('deger') == 'Bej': x['img'] = D + 'bk-' + ids[0] + '/image_540.webp'
            if x.get('deger') == 'Gri': x['img'] = D + 'bk-' + ids[1] + '/image_540.webp'
        ad = f'Modüler Yükseltilmiş Bahçe Sebze Yatağı No:{no} ({L}x{W})'
        c['aciklama'] = aciklama(no, ad)
        c['metab'] = f'Uzun Sebze Yatağı No:{no} {L}x{W} cm – Bahçe Kulesi'
        c['meta'] = f'{L}×{W}×30 cm modüler sebze yatağı: yaklaşık {A} m² ekim alanı, {T} L toprak. Gıdaya uygun, BPA içermeyen UV katkılı PP; 5 yıl garanti.'
        n += 1
        if no == '41': print(c['metab'], len(c['metab']), '|', len(c['meta']))
    print(n, 'ürün hazır')
    if '--kv' in sys.argv:
        E.istek('PUT', '/values/katalog', json.dumps(K, ensure_ascii=False).encode()); print('KV yazıldı')

main()
