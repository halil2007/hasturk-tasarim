# Türkiye il / ilçe / mahalle / posta kodu listesi (kaynak: PTT posta kodu listesi, npm "turkey-neighbourhoods" 4.0.3, MIT lisansı)
# Çıktı: veri/tohumexpress/adres/iller.json  [[plaka, il], ...]  ve  <plaka>.json  { ilçe: [[mahalle, posta kodu], ...] }
# Sunucu: KV "adres:<plaka>" → /adres/<plaka>.json (ödeme sayfası il seçilince yalnız o ili indirir)
# Kullanım: python3 scripts/tohumexpress-adres-veri.py <turkey-neighbourhoods/src/data/neighbourhoods.json>
import json, os, sys, re
KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CIK = os.path.join(KOK, 'veri', 'tohumexpress', 'adres'); os.makedirs(CIK, exist_ok=True)
d = json.load(open(sys.argv[1], encoding='utf-8'))
def buyuk(t): return t[:1].replace('i', 'İ').replace('ı', 'I').upper() + t[1:] if t else t
def ad(m):
    m = m.strip(); ek = ''
    x = re.match(r'^(.*?)\s*\((.*)\)\s*(\w*)$', m)
    if x: m, ek = x.group(1).strip(), ' (' + ' '.join(buyuk(w) for w in x.group(2).split()) + ')'
    m = re.sub(r'\bMah$', 'Mahallesi', m)
    return m + ek
iller, veri = {}, {}
for plaka, il, ilce, mah, pk in d:
    iller[plaka] = il
    veri.setdefault(plaka, {}).setdefault(ilce, []).append([ad(mah), pk])
tr = lambda t: t.replace('Ç', 'C~').replace('Ğ', 'G~').replace('İ', 'I~').replace('I', 'I').replace('Ö', 'O~').replace('Ş', 'S~').replace('Ü', 'U~').replace('ç', 'c~').replace('ğ', 'g~').replace('ı', 'h~').replace('i', 'i').replace('ö', 'o~').replace('ş', 's~').replace('ü', 'u~')
json.dump(sorted(([p, i] for p, i in iller.items()), key=lambda x: tr(x[1])), open(os.path.join(CIK, 'iller.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
for p, il in veri.items():
    o = {ilce: sorted(L, key=lambda x: tr(x[0])) for ilce, L in sorted(il.items(), key=lambda x: tr(x[0]))}
    json.dump(o, open(os.path.join(CIK, p + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(iller), 'il,', sum(len(v) for v in veri.values()), 'ilçe,', len(d), 'mahalle')
