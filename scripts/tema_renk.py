#!/usr/bin/env python3
# Türetilmiş temalarda renk değişkenleri (yayın anında): sayfa CSS'indeki sabit palet renkleri CSS değişkenine bağlanır.
# Böylece mağaza sahibi panelden (Temalar › Renkler) beş temel renk seçtiğinde Worker yalnız :root'u yazar
# (src/tohumexpress/tema-renk.js); yeniden derleme ya da yayın gerekmez.
#
# Varsayılan görünüm değişmez: değişkenlerin varsayılan değerleri bugünkü sabit renklerdir (VARS bloğu).
# Yalnız CSS bağlamında çalışır: <style>…</style> blokları ve style="…" öznitelikleri. Özel özellik tanımları
# (--x: #…) ve var(--x, #…) yedek değerleri olduğu gibi kalır. SVG/JS içindeki renkler değiştirilmez.
#
# Genel yapı: TEMALAR[<tema>] = { hex: {sabit renk: değişken}, rgba: {r,g,b: değişken}, dugme: (zemin değişkenleri),
#   dugme_var: düğme metni değişkeni, vars: {yeni değişken: varsayılan} }. Şimdilik yalnız Pet Shop etkin;
#   Matbaa/Pompa için aynı biçimde bir giriş eklemek ve şablon betiğinde uygula(h, '<tema>') çağırmak yeterli.
import re

TEMALAR = {
    'petshop': {
        # sabit renk (büyük/küçük harf duyarsız) → değişken
        'hex': {
            '#1E4E8C': '--g', '#173E70': '--g-d', '#13294B': '--g-dd', '#EAF1FA': '--g-s',
            '#F26B3A': '--o', '#D9521F': '--o-d', '#FFF0E8': '--o-s', '#FFB08F': '--o-l',
            '#F6F7F9': '--cream', '#EEF0F3': '--sand', '#1D2738': '--ink',
            '#E8EEF7': '--g-ac', '#0F2140': '--g-ddd', '#C9D8EE': '--g-t1', '#F3F7FC': '--g-t2', '#DCE8F7': '--g-t3',
            '#F2F4F7': '--ps-z2', '#FAFBFC': '--ps-z1',
        },
        # yarı saydam tonlar: rgba(r,g,b,a) → color-mix(in srgb, var(--x) a%, transparent)
        'rgba': {(19, 41, 75): '--g-dd', (30, 78, 140): '--g', (242, 107, 58): '--o'},
        # bu zeminlerin üzerindeki beyaz yazı = düğme metni
        'dugme': ('--g', '--g-d', '--o', '--o-d'),
        'dugme_var': '--ps-dm',
        # yeni değişkenlerin varsayılanı (bugünkü sabit renkler; :root'ta tanımlı olanlar burada yok)
        'vars': {'--o-l': '#FFB08F', '--g-ac': '#E8EEF7', '--g-ddd': '#0F2140', '--g-t1': '#C9D8EE', '--g-t2': '#F3F7FC', '--g-t3': '#DCE8F7',
                 '--ps-z2': '#F2F4F7', '--ps-z1': '#FAFBFC', '--ps-dm': '#fff'},
    },
    'giyim': {  # Giyim teması (scripts/giyim-sablon.py): antrasit, kiremit, sıcak kırık beyaz
        'hex': {
            '#1C1C1C': '--g', '#0F0F0F': '--g-d', '#141414': '--g-dd', '#F1EEEA': '--g-s',
            '#A2402B': '--o', '#84321F': '--o-d', '#F8EDE9': '--o-s', '#D9A090': '--o-l',
            '#F6F3EF': '--cream', '#ECE7E1': '--sand', '#1F1D1B': '--ink',
            '#EEEAE4': '--g-ac', '#0A0A0A': '--g-ddd', '#D8D3CC': '--g-t1', '#FAF8F5': '--g-t2', '#E4DFD8': '--g-t3',
            '#F3F1EE': '--ps-z2', '#FBFAF8': '--ps-z1',
        },
        'rgba': {(20, 20, 20): '--g-dd', (28, 28, 28): '--g', (162, 64, 43): '--o'},
        'dugme': ('--g', '--g-d', '--o', '--o-d', '--g-dd'),
        'dugme_var': '--ps-dm',
        'vars': {'--o-l': '#D9A090', '--g-ac': '#EEEAE4', '--g-ddd': '#0A0A0A', '--g-t1': '#D8D3CC', '--g-t2': '#FAF8F5', '--g-t3': '#E4DFD8',
                 '--ps-z2': '#F3F1EE', '--ps-z1': '#FBFAF8', '--ps-dm': '#fff'},
    },
    # Market: taze yeşil + domates kırmızısı (scripts/market-sablon.py RENK/HEX ile aynı palet)
    'market': {
        'hex': {
            '#0E7C66': '--g', '#0B6453': '--g-d', '#123B33': '--g-dd', '#E7F4F0': '--g-s', '#3FA34D': '--g-l',
            '#E5532D': '--o', '#C2401C': '--o-d', '#FDEEE8': '--o-s', '#FFB59E': '--o-l',
            '#F5F7F6': '--cream', '#EDF1EF': '--sand', '#1B2A26': '--ink',
            '#E3F1EC': '--g-ac', '#0C2924': '--g-ddd', '#C5E3D9': '--g-t1', '#F2F8F6': '--g-t2', '#D6EDE5': '--g-t3',
            '#F1F4F3': '--ps-z2', '#FAFBFB': '--ps-z1',
        },
        'rgba': {(18, 59, 51): '--g-dd', (14, 124, 102): '--g', (229, 83, 45): '--o'},
        'dugme': ('--g', '--g-d', '--o', '--o-d', '--g-dd'),
        'dugme_var': '--ps-dm',
        'vars': {'--o-l': '#FFB59E', '--g-ac': '#E3F1EC', '--g-ddd': '#0C2924', '--g-t1': '#C5E3D9', '--g-t2': '#F2F8F6', '--g-t3': '#D6EDE5',
                 '--ps-z2': '#F1F4F3', '--ps-z1': '#FAFBFB', '--ps-dm': '#fff'},
    },
}

_KORU = re.compile(r'--[\w-]+\s*:[^;{}]*|var\(\s*--[\w-]+\s*,[^()]*\)')  # tanımlar ve var() yedekleri
_RGBA = re.compile(r'rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(0?\.\d+|1|0)\s*\)')
_KURAL = re.compile(r'\{([^{}]*)\}')
_BEYAZ = re.compile(r'(?<![-\w])color\s*:\s*#fff(?:fff)?\b', re.I)


def _css(c, T):
    korunan = []
    def koru(m): korunan.append(m.group(0)); return '\x00%d\x00' % (len(korunan) - 1)
    c = _KORU.sub(koru, c)
    for x, v in T['_hexre']:
        c = x.sub('var(' + v + ')', c)
    def rgba(m):
        v = T['rgba'].get((int(m.group(1)), int(m.group(2)), int(m.group(3))))
        if not v: return m.group(0)
        a = float(m.group(4)); return 'color-mix(in srgb,var(%s) %s%%,transparent)' % (v, ('%g' % (a * 100)))
    c = _RGBA.sub(rgba, c)
    zemin = re.compile(r'background(?:-color)?\s*:\s*var\((?:' + '|'.join(re.escape(z) for z in T['dugme']) + r')\)')
    def kural(m):
        ic = m.group(1)
        if zemin.search(ic): ic = _BEYAZ.sub('color:var(' + T['dugme_var'] + ')', ic)
        return '{' + ic + '}'
    c = _KURAL.sub(kural, c)
    return re.sub('\x00(\\d+)\x00', lambda m: korunan[int(m.group(1))], c)


def _hazirla(tema):
    T = TEMALAR[tema]
    if '_hexre' not in T:
        T['_hexre'] = [(re.compile(re.escape(x) + r'(?![0-9a-fA-F])', re.I), v) for x, v in T['hex'].items()]
    return T


def uygula(h, tema):
    """Sayfa HTML'inde CSS renklerini değişkene bağlar ve yeni değişkenlerin varsayılanlarını <head>'e ekler."""
    T = _hazirla(tema)
    h = re.sub(r'(<style\b[^>]*>)(.*?)(</style>)', lambda m: m.group(1) + _css(m.group(2), T) + m.group(3), h, flags=re.S)
    h = re.sub(r'(\sstyle=")([^"]*)(")', lambda m: m.group(1) + _css('{' + m.group(2) + '}', T)[1:-1] + m.group(3), h)
    if '</head>' in h:
        h = h.replace('</head>', '<style id="temaRenkVars">:root{' + ';'.join(k + ':' + v for k, v in T['vars'].items()) + '}</style></head>', 1)
    return h
