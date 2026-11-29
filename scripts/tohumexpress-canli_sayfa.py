# Sayfalarda canlı katman (window.CANLI): stok, fiyat, yeni ürün, seçenek, pasif ürün; dış görsel adresleri (IMG)
import re
S = '/tmp/claude-0/-home-user-hasturk-tasarim/9bcdfcf6-a401-5bad-947a-f41bd64ca3e4/scratchpad/'
A = '/home/user/hasturk-tasarim/taslak/tohumexpress-ana-sayfa.html'
s = open(A).read()
s = re.sub(r'// CANLI_BAS.*?// CANLI_SON\n', '', s, flags=re.S)
if 'const IMG = ' not in s:
    s = s.replace("const CDN = 'https://cdn.myikas.com/images/';", "const CDN = 'https://cdn.myikas.com/images/';\nconst IMG = (x) => /^https?:\\/\\//.test(x || '') ? x : CDN.concat(x);", 1)
blok = r"""// CANLI_BAS: sunucudan gelen güncel stok, fiyat, yeni ürünler ve seçenekler (window.CANLI)
const KAT_C = {}, ACK_C = {};
(function () {
  const C = (typeof window !== 'undefined' && window.CANLI) || {};
  Object.entries(C).forEach(([s, c]) => {
    if (c.aktif === false) { delete URUN[s]; delete VARY[s]; return; }
    if (!URUN[s] && !c.yeni) return;
    const u = URUN[s] || (URUN[s] = [c.ad || s, c.marka || '', c.fiyat || 0, null, 0, c.img || '']);
    if (c.ad) u[0] = c.ad; if (c.marka !== undefined) u[1] = c.marka; if (c.fiyat != null) u[2] = +c.fiyat; if (c.eski !== undefined) u[3] = c.eski; if (c.img) u[5] = c.img;
    if (c.stok != null) u[4] = c.stok > 0 ? 1 : 0;
    if (c.v) { const eg = {}; ((VARY[s] && VARY[s].v) || []).forEach((r) => { eg[r[0]] = r[4]; }); VARY[s] = { t: c.secenekTip || (VARY[s] && VARY[s].t) || 'Paket boyutu', v: c.v.map((x) => [x[0], +x[1], x[2] == null ? null : +x[2], x[3] ? 1 : 0, x[4] || eg[x[0]] || u[5], x[5] || '']) }; }
    else if (c.secenekler) { VARY[s] = { t: c.secenekTip || (VARY[s] && VARY[s].t) || 'Paket boyutu', v: c.secenekler.map((x) => [x.deger, +x.fiyat, x.eski == null ? null : +x.eski, (x.stok != null ? x.stok > 0 : x.var) ? 1 : 0, x.img || u[5], x.sku || '']) }; }
    if (c.galeri && c.galeri.length) GAL[s] = c.galeri;
    if (c.kategori) KAT_C[s] = c.kategori;
    if (c.aciklama) ACK_C[s] = c.aciklama;
  });
})();
// CANLI_SON
"""
i = s.index('Object.entries(VARY).forEach(')
s = s[:i] + blok + s[i:]
# kategori tespiti: API ile verilen kategori önce
s = s.replace("const katOfA = (s) => ", "const katOfA = (s) => KAT_C[s] || katOfA_(s);\nconst katOfA_ = (s) => ", 1) if 'katOfA_' not in s else s
s = s.replace("const turTespit = (s) => {", "const turTespit = (s) => {\n  if (KAT_C[s] && KAT_C[s] !== 'toprak' && KAT_C[s] !== 'sebze') return { fide: 'fide-sebze', ata: 'sebze-fideli', aroma: 'aroma', cicek: 'cicek', cim: 'cim', meyve: 'cilek', set: 'set' }[KAT_C[s]];", 1) if "KAT_C[s] && KAT_C[s] !== 'toprak'" not in s else s
open(A, 'w').write(s)
print('ana', s.count('CANLI_BAS'), s.count('const IMG'), s.count('katOfA_'))

k = S + 'kategori.py'; t = open(k).read()
if 'katOf2_' not in t:
    t = t.replace("const katOf2 = (s) => ", "const katOf2 = (s) => KAT_C[s] || katOf2_(s);\nconst katOf2_ = (s) => ", 1)
    # Toprak & Gübre listesi: API ile eklenen toprak ürünleri de girsin
    open(k, 'w').write(t)
print('kat', t.count('katOf2_'))
u = S + 'urun.py'; t = open(u).read()
if 'KATAD_' not in t:
    t = t.replace("const KATAD = (s) => ", "const KATN = {{ fide: 'Fideler', sebze: 'Sebze Tohumları', ata: 'Ata Tohumları', aroma: 'Aromatik & Yeşillik', cicek: 'Çiçek Tohumları', cim: 'Çim & Yonca', meyve: 'Meyve Tohumu', set: 'Sebze Tohumları', toprak: 'Toprak & Gübre' }};\nconst KATAD = (s) => KAT_C[s] ? KATN[KAT_C[s]] : KATAD_(s);\nconst KATAD_ = (s) => ", 1)
    t = t.replace("document.getElementById('rich').innerHTML = DESC[UU] ||", "document.getElementById('rich').innerHTML = ACK_C[UU] || DESC[UU] ||", 1)
    open(u, 'w').write(t)
print('urun', t.count('KATAD_'), t.count('ACK_C[UU]'))
