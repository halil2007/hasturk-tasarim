# Panelde kalan örnek verileri temizler (PANEL_TEMIZLIK): örnek personel, roller tablosundaki örnek kişi sayıları, yanlış KDV örneği
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'PANEL_TEMIZLIK' in s:
    print('zaten'); raise SystemExit
def r(a, b, n=1):
    global s
    c = s.count(a); assert c == n, (a[:90], c); s = s.replace(a, b)
eski = "[['Yönetici', 'Yönetici', 'Şimdi', 1, 'Aktif'], ['Seda K.', 'Sipariş sorumlusu', 'Bugün 10:12', 1, 'Aktif'], ['Murat T.', 'Sipariş sorumlusu', 'Dün', 1, 'Aktif'], ['Elif A.', 'Ürün sorumlusu', '3 gün önce', 0, 'Aktif'], ['Muhasebe', 'Muhasebe', '1 hafta önce', 1, 'Aktif'], ['Ayşe D.', 'Müşteri hizmetleri', '—', 0, 'Davet gönderildi']]"
n = s.count(eski); assert n >= 1, 'personel listesi yok'
s = s.replace(eski, "[['Yönetici', 'Yönetici', 'Şimdi', 0, 'Aktif']] /* PANEL_TEMIZLIK */")
# Roller: yalnız yönetici 1 kişi
for rol in ['Sipariş sorumlusu', 'Ürün sorumlusu', 'Muhasebe', 'Müşteri hizmetleri']:
    import re
    s, k = re.subn(r'(<tr><td><b>' + re.escape(rol) + r'</b></td><td style="color:var\(--muted\)">[^<]*</td><td class="num">)\d+(</td>)', r'\g<1>0\2', s)
    assert k == 1, rol
# İki adımlı doğrulama sistemi yok: personel tablosunda "Kapalı" görünür (yukarıda 0)
r("KDV (ör. tohum %1, gübre %20) ürün düzenleme ekranından s", "KDV (ör. toprak %20, solucan gübresi %0) ürün düzenleme ekranından s")
r('Mağaza açık</b>Son senkron 2 dk önce · örnek veri</div>', 'Mağaza açık</b>tohumexpress.com yayında</div>')
open(P, 'w').write(s); print('panel temizlik ok')
