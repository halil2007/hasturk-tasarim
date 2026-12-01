# Panel düzen düzeltmeleri (PANELDUZEN_PANEL) — tasarım denetimi bulguları 24, 27, 28, 29, 32:
#  - sipApi: kısa süreli istek sınırında (429) GET bir kez bekleyip yeniden dener; anlaşılır hata metni
#  - Tema önizlemeleri (Temalar kartları, tema düzenleyici): sitenin çerez bandı önizlemede gizlenir; kart önizlemeleri ölçeklenir
#  - Tema düzenleyici: bölüm adları iki satıra kadar görünür
#  - Ayarlar › Mağaza bilgileri: tek "Mağaza adı" alanı (Genel karttaki salt okunur kopya gizlenir; boşsa varsayılan ad yer tutucuda)
#  - Ayarlar › Ürün ve stok: tarım ayarı (ekim bilgisi kutuları) yalnız Tohum Express'te
# İdempotent. Kullanım: python3 scripts/tohumexpress-panelduzen_panel.py [panel.html]
import sys
P = sys.argv[1] if len(sys.argv) > 1 else 'taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'PANELDUZEN_PANEL' in s:
    print('panelduzen zaten'); raise SystemExit
CSS = """<style>/* PANELDUZEN_PANEL */
.tmRa b{white-space:normal!important;display:-webkit-box!important;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.3}
.mmG{align-items:start}.mmG>.f{align-content:start}.mmG>label.f input{margin-top:6px}
@media(max-width:600px){.mmL{flex-direction:column;align-items:stretch}.mmOn{width:100%;height:72px}}
</style></head>"""
s = s.replace('</head>', CSS, 1)
JS = r"""
// PANELDUZEN_PANEL: istek sınırı, önizleme çerez bandı, mağaza adı, tarım ayarı
(function () {
  // 24: kısa süreli sınırda (429) okuma isteğini bir kez yeniden dene
  if (typeof sipApi === 'function' && !sipApi.pd) { const eski = sipApi; const yeni = async (y, m, b) => { try { return await eski(y, m, b); } catch (e) { if ((!m || m === 'GET') && /çok fazla işlem|HTTP 429|istek sınırı/i.test(e.message || '')) { await new Promise((r) => setTimeout(r, 1500)); return eski(y, m, b); } throw e; } }; yeni.pd = 1; sipApi = yeni; }
  // 28, 29: aynı kökenli önizleme çerçevelerinde çerez bandını gizle
  const cerezGizle = (f) => { try { const d = f.contentDocument; if (d && d.head && !d.getElementById('pdCerez')) { const st = d.createElement('style'); st.id = 'pdCerez'; st.textContent = '#teCerez{display:none!important}'; d.head.appendChild(st); } } catch (x) {} };
  document.addEventListener('load', (e) => { if (e.target && e.target.tagName === 'IFRAME') cerezGizle(e.target); }, true);
  // 28: tema havuzu kart önizlemelerini kart genişliğine ölçekle
  const olc = () => document.querySelectorAll('.tlPv').forEach((c) => { const f = c.querySelector('iframe'); if (f && c.clientWidth) f.style.transform = 'scale(' + (c.clientWidth / 1440) + ')'; });
  let bek = 0; const sonra = () => { if (bek) return; bek = 1; requestAnimationFrame(() => { bek = 0; olc(); const m = document.getElementById('mmAd'); if (m && !m.dataset.pd) magaza(); }); };
  addEventListener('resize', olc); new MutationObserver(sonra).observe(document.body, { childList: true, subtree: true });
  // 27: tek mağaza adı alanı
  const magaza = () => { const mg = document.getElementById('ay-magaza'), mm = document.getElementById('mmAd'); if (!mg || !mm || mm.dataset.pd) return; mm.dataset.pd = '1';
    const l = [...mg.querySelectorAll('label.f')].find((x) => !x.closest('#mmK') && /^Mağaza adı/.test((x.childNodes[0] && x.childNodes[0].textContent) || '')); if (!l) return;
    const v = (l.querySelector('input') || {}).value || ''; l.style.display = 'none'; if (v) mm.placeholder = v + ' (varsayılan)';
    if (!mm.parentNode.querySelector('.pdNot')) mm.insertAdjacentHTML('afterend', '<small class="kN pdNot" style="display:block;margin-top:6px">Boş bırakırsanız varsayılan ad kullanılır.</small>'); };
  // 32: tarım ayarı yalnız Tohum Express'te
  const tarim = () => { const al = [...document.querySelectorAll('#ay-magaza label.f')].find((x) => /^Alan adı/.test((x.childNodes[0] && x.childNodes[0].textContent) || '')), alan = ((al && al.querySelector('input') || {}).value || location.hostname).toLowerCase();
    if (/tohumexpress/.test(alan)) return; document.querySelectorAll('#ay-urun .sw').forEach((sw) => { if (/^Ekim bilgisi kutularını göster/.test((sw.textContent || '').trim())) sw.style.display = 'none'; }); };
  const hepsi = () => { magaza(); tarim(); olc(); };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', hepsi); else hepsi();
  addEventListener('hashchange', () => setTimeout(hepsi, 50));
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-ay],[data-k]')) setTimeout(hepsi, 80); }, true);
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('panelduzen ok')
