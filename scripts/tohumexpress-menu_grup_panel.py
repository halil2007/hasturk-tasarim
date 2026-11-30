# Panel yan menüsü: ikas gibi açılır gruplar (Siparişler, Ürünler, Müşteriler, İndirimler, Raporlar…) (MENU_GRUP)
# Bulunulan sayfanın grubu açık gelir; Siparişler ve İndirimler varsayılan açık; açık gruplar tarayıcıda hatırlanır.
# Yeni menü eklemek için GRUPLAR listesine bir satır eklemek yeter.
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'MENU_GRUP' in s:
    print('zaten'); raise SystemExit
i = s.index('<nav class="nav" id="nav">'); j = s.index('</nav>', i)
eski = s[i:j]
def ikon(v):
    m = re.search(r'<a href="#' + re.escape(v) + r'" data-v="' + re.escape(v) + r'"[^>]*>(<svg.*?</svg>)', eski, re.S)
    return m.group(1) if m else ''
def rozet(v):
    m = re.search(r'<a href="#' + re.escape(v) + r'" data-v="' + re.escape(v) + r'"[^>]*>((?:(?!</a>).)*)</a>', eski, re.S)
    m = m and re.search(r'(<span class="bd[^"]*" id="[^"]+">[^<]*</span>)', m.group(1))
    return m.group(1) if m else ''
# (grup kimliği, başlık, ikonu alınacak sayfa, rozet sayfası, [(sayfa, ad), …], varsayılan açık)
GRUPLAR = [
    ('siparis', 'Siparişler', 'siparisler', 'siparisler', [('siparisler', 'Tüm siparişler'), ('manuel', 'Manuel sipariş'), ('terk', 'Terk edilen sepetler'), ('iadeler', 'İadeler')], True),
    ('urun', 'Ürünler', 'urunler', None, [('urunler', 'Tüm ürünler'), ('urun-ekle', 'Ürün ekle'), ('kategoriler', 'Kategoriler')], False),
    ('musteri', 'Müşteriler', 'musteriler', None, [('musteriler', 'Tüm müşteriler'), ('yorumlar', 'Yorumlar')], False),
    ('indirim', 'İndirimler', 'kampanyalar', None, [('kampanyalar', 'Kampanyalar'), ('kuponlar', 'Kuponlar'), ('teklifler', 'Kampanya teklifleri')], True),
    ('icerik', 'İçerik', 'blog', None, [('blog', 'Blog yazıları')], False),
    ('rapor', 'Raporlar', 'analiz', None, [('analiz', 'Analizler'), ('raporlar', 'Raporlar'), ('canli', 'Canlı görünüm')], False),
]
OK = '<svg class="ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>'
h = ['<nav class="nav" id="nav"><!-- MENU_GRUP -->', '   <a href="#genel" data-v="genel">' + ikon('genel') + 'Genel Bakış</a>']
for g, ad, ik, rz, alt, acik in GRUPLAR:
    h.append(f'   <div class="ng" data-g="{g}" data-acik="{1 if acik else 0}"><button type="button" class="nh">{ikon(ik)}<span class="nAd">{ad}</span>{rozet(rz) if rz else ""}{OK}</button><div class="nc">')
    for v, a in alt:
        r = '' if v == rz else rozet(v)
        h.append(f'    <a href="#{v}" data-v="{v}">{a}{r}</a>')
    h.append('   </div></div>')
h.append('   <a href="#ayarlar" data-v="ayarlar">' + ikon('ayarlar') + 'Ayarlar</a>')
# gizli ama bağlantıyla açılan sayfalar (Ayarlar içinden)
h.append('   <a href="#otomasyon" data-v="otomasyon" hidden></a><a href="#api" data-v="api" hidden></a>')
for v in re.findall(r'data-v="([^"]+)"', eski):
    if v not in ' '.join(h): print('uyarı: menüde yer almayan sayfa', v)
s = s[:i] + '\n'.join(h) + '\n  ' + s[j:]
CSS = """<style>/* MENU_GRUP */
.nav .ng{display:block}.nav .nh{display:flex;align-items:center;gap:12px;width:100%;border:0;background:none;cursor:pointer;color:#1e293b;padding:9px 12px;border-radius:10px;font:inherit;font-weight:500;font-size:14.5px;text-align:left}
.nav .nh:hover{background:#f1f5f9;color:#0f172a}.nav .nh svg{width:20px;height:20px;color:#475569;flex:none}.nav .nh .nAd{flex:1}.nav .nh .ok{width:16px;height:16px;color:#94a3b8;transition:transform .15s}
.nav .ng.acik .nh .ok{transform:rotate(90deg)}.nav .ng.etkin .nh{color:#0f172a;font-weight:600}.nav .ng.etkin .nh svg:first-child{color:var(--p,#2563eb)}
.nav .nc{display:none;margin:2px 0 6px 22px;padding-left:12px;border-left:1px solid #e2e8f0}.nav .ng.acik .nc{display:block}
.nav .nc a{padding:7px 10px!important;font-size:14px!important;gap:8px}.nav .nc a .bd{margin-left:auto}
.nav .nh .bd{margin-left:auto}.nav .nh .bd.b{background:var(--p,#2563eb);color:#fff;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:700;line-height:18px}
.nav a[hidden]{display:none!important}
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)
JS = r"""
// ---------- MENU_GRUP: açılır menü grupları ----------
(function () {
  const G = [...document.querySelectorAll('#nav .ng')]; if (!G.length) return;
  let acik = null; try { acik = JSON.parse(localStorage.getItem('pnMenu') || 'null'); } catch (e) {}
  if (!acik) acik = G.filter((g) => g.dataset.acik === '1').map((g) => g.dataset.g);
  const sakla = () => { try { localStorage.setItem('pnMenu', JSON.stringify(acik)); } catch (e) {} };
  const ciz = () => { const v = (location.hash || '#genel').slice(1);
    G.forEach((g) => { const icinde = !!g.querySelector(`a[data-v="${v}"]`); if (icinde && !acik.includes(g.dataset.g)) acik.push(g.dataset.g); g.classList.toggle('etkin', icinde); g.classList.toggle('acik', acik.includes(g.dataset.g)); }); };
  G.forEach((g) => g.querySelector('.nh').addEventListener('click', () => {
    const k = g.dataset.g, v = (location.hash || '#genel').slice(1), icinde = !!g.querySelector(`a[data-v="${v}"]`);
    if (acik.includes(k) && icinde) acik = acik.filter((x) => x !== k); // açık ve içindeyse kapanır
    else { if (!acik.includes(k)) acik.push(k); if (!icinde) location.hash = g.querySelector('.nc a').getAttribute('href'); } // değilse açılır ve ilk sayfasına gider
    sakla(); ciz(); }));
  addEventListener('hashchange', ciz); ciz();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('menü grup ok')
