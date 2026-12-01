# Menü sadeleştirme (MENU2_PANEL): Ürünler grubunda çift kayıtlar kalkar — Kategoriler ve Tedarikçiler Tanımlamalar'ın içinde,
# "Ürün ekle" üstteki "+ Ürün Ekle" düğmesinde. Sıra: Tüm ürünler, Satın alma, Stok sayımı, Tanımlamalar, sonra uygulamalar.
# Kategoriler/Tedarikçiler sayfalarında "← Tanımlamalar" dönüşü; menüde Tanımlamalar seçili görünür.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'MENU2_PANEL' in s:
    print('zaten'); raise SystemExit
def r(a, b):
    global s
    assert s.count(a) == 1, a[:70]
    s = s.replace(a, b)
r("""    <a href="#urun-ekle" data-v="urun-ekle">Ürün ekle</a>
    <a href="#kategoriler" data-v="kategoriler">Kategoriler</a>
    <a href="#urun-tanim" data-v="urun-tanim">Tanımlamalar</a>
    <a href="#tedarikciler" data-v="tedarikciler">Tedarikçiler</a>
    <a href="#satin-alma" data-v="satin-alma">Satın alma</a>
    <a href="#stok-sayim" data-v="stok-sayim">Stok sayımı</a>
""", """    <a href="#satin-alma" data-v="satin-alma">Satın alma</a>
    <a href="#stok-sayim" data-v="stok-sayim">Stok sayımı</a>
    <a href="#urun-tanim" data-v="urun-tanim">Tanımlamalar</a><!-- MENU2_PANEL -->
    <a href="#urun-ekle" data-v="urun-ekle" hidden></a><a href="#kategoriler" data-v="kategoriler" hidden></a><a href="#tedarikciler" data-v="tedarikciler" hidden></a>
""")
JS = r"""
// ---------- MENU2_PANEL: Tanımlamalar alt sayfaları ----------
(function () {
  const ALT = { kategoriler: 'Kategoriler', tedarikciler: 'Tedarikçiler', tanim: '' };
  const ekle = () => ['kategoriler', 'tedarikciler'].forEach((v) => { const sct = document.getElementById('v-' + v); if (!sct || sct.querySelector('.m2Geri')) return; const a = document.createElement('a'); a.href = '#urun-tanim'; a.className = 'm2Geri'; a.textContent = '← Tanımlamalar'; sct.insertBefore(a, sct.firstChild); });
  const isaret = () => { const v = (location.hash || '').slice(1).split('/')[0]; if (!(v in ALT)) return; const a = document.querySelector('#nav a[data-v="urun-tanim"]'); if (!a) return;
    setTimeout(() => { document.querySelectorAll('#nav a.on').forEach((x) => x.classList.remove('on')); a.classList.add('on'); const g = a.closest('.ng'); if (g && g.dataset.acik !== '1') { const b = g.querySelector('.nh'); b && b.click(); } }, 0); };
  addEventListener('hashchange', isaret); const ilk = () => { ekle(); isaret(); }; if (document.readyState === 'loading') addEventListener('DOMContentLoaded', ilk); else ilk();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
s = s.replace('</head>', '<style>/* MENU2_PANEL */.m2Geri{display:inline-flex;gap:6px;align-items:center;color:#1d4ed8;font-weight:600;font-size:14px;text-decoration:none;margin:0 0 8px}</style></head>', 1)
open(P, 'w', encoding='utf-8').write(s); print('menu2 ok')
