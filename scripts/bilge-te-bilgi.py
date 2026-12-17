#!/usr/bin/env python3
# Bilge Bey'in Tohum Express ürün bilgisi: TE ürün açıklamalarından (ekim zamanı, derinlik, çimlenme, toprak, kullanım,
# ölçü …) ürün başına kısa, düz metin bilgi kartı üretir. Çıktı: veri/tohumexpress/bilge-te-bilgi.json ({slug: metin}).
# Bu dosya halil2007/hasturk deposuna src/akbilge-te-bilgi.json olarak kopyalanır (Bilge Bey yalnız Tohum Express'ten
# gelen sorularda kullanır; doğrulanmış bilgi olarak yapay zekâya verilir ve hazır tohum/haşere cevaplarında okunur).
#   python3 -I scripts/bilge-te-bilgi.py
# Yalnız TE'nin kendi açıklamaları kullanılır; fiyat geçen cümle yazılmaz, metin uydurulmaz ya da yeniden yazılmaz.
import html, json, os, re

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
VERI = os.path.join(KOK, 'veri/tohumexpress')
CIKTI = os.path.join(VERI, 'bilge-te-bilgi.json')
SINIR = 900

def duz(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s or ''))).strip()

FIYAT = re.compile(r'\d\s*(tl|₺)\b|₺|\bfiyat', re.I)

def kart(h):
    """HTML açıklama → ilk paragraf + tablo satırları ("Başlık: değer") + iki noktalı madde satırları"""
    h = h or ''
    out = []
    p = re.search(r'<p>(.*?)</p>', h, re.S)
    giris = duz(p.group(1)) if p else duz(h)[:300]
    cumle = re.findall(r'[^.!?]+[.!?]', giris) or [giris]
    out.append(' '.join(cumle[:2]).strip())
    for th, td in re.findall(r'<tr>\s*<th[^>]*>(.*?)</th>\s*<td[^>]*>(.*?)</td>', h, re.S):
        out.append(f'{duz(th)}: {duz(td)}')
    for li in re.findall(r'<li>(.*?)</li>', h, re.S):
        t = duz(li)
        if ':' in t[:60] and len(t) <= 220: out.append(t)
    return birles(out)

# Canlı ve yapay bitki açıklamaları: teknik tablo <tr><td>Özellik</td><td>Bilgi</td></tr> biçiminde (kart() yalnız th+td okur)
ONCE = ('Bilimsel ad', 'Bitki boyu', 'Saksı çapı', 'Işık ihtiyacı', 'Sulama', 'Uygun sıcaklık', 'Nem', 'Evcil hayvanlar', 'Uygun yaşam alanları', 'Büyüme hızı', 'Yaygın adları')
def bitki_kart(h):
    h = h or ''
    sat = {}
    for tr in re.findall(r'<tr>(.*?)</tr>', h, re.S):
        c = [duz(x) for x in re.findall(r'<td[^>]*>(.*?)</td>', tr, re.S)]
        if len(c) == 2 and c[0] and c[1]: sat.setdefault(c[0], c[1])
    p = re.search(r'<p>(.*?)</p>', h, re.S)
    giris = duz(p.group(1)) if p else ''
    cumle = re.findall(r'[^.!?]+[.!?]', giris) or [giris]
    out = [cumle[0].strip()] + [f'{k}: {sat[k]}' for k in ONCE if k in sat] + [f'{k}: {v}' for k, v in sat.items() if k not in ONCE]
    return birles(out)

def birles(satir):
    out, n = [], 0
    for x in satir:
        x = x.strip()
        if not x or FIYAT.search(x) or x in out: continue
        if n + len(x) > SINIR: break
        out.append(x); n += len(x) + 1
    return '\n'.join(out)

def gomulu(dosya, isaret):
    s = open(os.path.join(KOK, dosya), encoding='utf-8').read()
    i = s.index(isaret) + len(isaret)
    while s[i] in ' =(': i += 1
    return json.JSONDecoder().raw_decode(s, i)[0]

def yukle(ad):
    return json.load(open(os.path.join(VERI, ad), encoding='utf-8'))

def main():
    B = {}
    def koy(sl, metin):
        if sl and metin and sl not in B: B[sl] = metin
    # Önce ürüne özel ayrıntılı açıklamalar, sonra genel açıklama (ürün sayfası)
    for ad in ['tohum-aciklama.json', 'ekipman-aciklama-1.json', 'ekipman-aciklama-2.json', 'yatak-saksi-aciklama.json']:
        for sl, v in yukle(ad).items(): koy(sl, kart(v.get('aciklama') if isinstance(v, dict) else v))
    for x in yukle('arzuman-yeni.json'): koy(x.get('S'), kart(x.get('aciklama')))
    for x in yukle('serinova-urunler.json'): koy(x.get('S'), kart(x.get('aciklama')))  # Serinova saksı, vazo, sulama, el aleti (ölçü tabloları dahil)
    for x in yukle('bitki-urunler.json'): koy(x.get('S'), bitki_kart(x.get('aciklama')))  # canlı ve yapay bitkiler (bakım tablosu dahil)
    for sl, v in yukle('fide-bilgi.json').items():
        koy(sl, birles([f'{a}: {b}' for a, b in v if a and b]))
    for sl, v in yukle('toprak-ek-aciklama.json').items():
        koy(sl, birles([v.get('giris', '')] + [f'İçerik: {x}' for x in v.get('icerik', [])] + [f'Kullanım: {x}' for x in v.get('kullanim', [])]))
    for sl, h in gomulu('taslak/tohumexpress-urun.html', 'const DESC').items(): koy(sl, kart(h))
    with open(CIKTI, 'w', encoding='utf-8') as f:
        f.write('{\n' + ',\n'.join(json.dumps(k, ensure_ascii=False) + ':' + json.dumps(B[k], ensure_ascii=False) for k in sorted(B)) + '\n}\n')
    print(len(B), 'ürün bilgisi yazıldı:', os.path.relpath(CIKTI, KOK))

if __name__ == '__main__':
    main()
