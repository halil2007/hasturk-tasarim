# Dijital ürün — ödeme sayfası (DIJITAL_ODEME):
#  • siparişe dijital cayma onayı gider (veri.dijital_onay; kutu /dijital.js ile eklenir, önceden işaretli değildir)
#  • yalnız dijital ürün olan sepette kargo 0 ve kargo adımı özeti "Dijital teslim · e-posta"
# Kullanım: python3 scripts/tohumexpress-dijital_odeme.py [dosya]   (argümansız: taslak/tohumexpress-odeme.html)
import sys
P = sys.argv[1] if len(sys.argv) > 1 else '/home/user/hasturk-tasarim/taslak/tohumexpress-odeme.html'
s = open(P, encoding='utf-8').read()
if 'DIJITAL_ODEME' in s:
    print('zaten'); raise SystemExit
def r(a, b):
    global s
    assert s.count(a) == 1, a[:80]
    s = s.replace(a, b)
DT = "(window.teDijTam && window.teDijTam())"
r("hediye_paketi: window.teHediye ? window.teHediye() : undefined,", "hediye_paketi: window.teHediye ? window.teHediye() : undefined, dijital_onay: window.teDijitalOnay ? window.teDijitalOnay() : undefined, /* DIJITAL_ODEME */")
r("  if (k === 4) return 'Standart kargo · ' + (ara() >= ESIK ? 'Ücretsiz' : para(KARGO));", "  if (k === 4) return " + DT + " ? 'Dijital teslim · e-posta ile' : 'Standart kargo · ' + (ara() >= ESIK ? 'Ücretsiz' : para(KARGO));")
r("  const top = ara(), k = top < ESIK ? KARGO : 0, g = top + k;", "  const top = ara(), k = " + DT + " ? 0 : (top < ESIK ? KARGO : 0), g = top + k;")
r("  $('.oShip').innerHTML = kargoHtml(top);", "  $('.oShip').innerHTML = " + DT + " ? '' : kargoHtml(top);")
r("function kargoHtml(top) {", "function kargoHtml(top) {\n  if (" + DT + ") return '';")
open(P, 'w', encoding='utf-8').write(s); print('dijital odeme ok')
