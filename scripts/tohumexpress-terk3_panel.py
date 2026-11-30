# Terk edilen sepet ayrıntısı ek (TERK3_PANEL): "Aç" yalnız önizleme (yöneticinin sepetine dokunmaz); elle e-posta/SMS izinden bağımsız.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TERK3_PANEL' in s:
    print('zaten'); raise SystemExit
r = [("<button type=\"button\" onclick=\"window.open(document.querySelector('.tdtL input').value,'_blank','noopener')\">Aç ↗</button>",
      "<button type=\"button\" onclick=\"window.open(document.querySelector('.tdtL input').value+'?onizle=1','_blank','noopener')\" title=\"Sizin sepetinizi değiştirmeden müşterinin göreceği sepeti gösterir\">Önizle ↗</button><!-- TERK3_PANEL -->"),
     ("<button class=\"btn pri\" type=\"button\" id=\"tdtEp\"${t.izin.eposta && t.durum !== 'kurtarildi' ? '' : ' disabled'}>",
      "<button class=\"btn pri\" type=\"button\" id=\"tdtEp\"${t.eposta && t.durum !== 'kurtarildi' ? '' : ' disabled'}>"),
     ("<button class=\"btn\" type=\"button\" id=\"tdtSms\"${t.izin.sms && t.tel && t.durum !== 'kurtarildi' ? '' : ' disabled'}>",
      "<button class=\"btn\" type=\"button\" id=\"tdtSms\"${t.tel && t.durum !== 'kurtarildi' ? '' : ' disabled'}>"),
     ("${t.izin.eposta ? 'E-posta izni var.' : 'E-posta izni yok (ticari ileti gönderilemez).'} ${t.izin.sms ? 'SMS izni var.' : 'SMS izni yok.'}",
      "Elle gönderim: düğmeye bastığınızda gider. ${t.izin.eposta ? 'E-posta izni var.' : 'E-posta izni yok.'} ${t.izin.sms ? 'SMS izni var.' : 'SMS izni yok.'} Otomatik e-posta yalnız izinlilere gider.")]
for a, b in r:
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b, 1)
open(P, 'w', encoding='utf-8').write(s); print('terk3 ok')
