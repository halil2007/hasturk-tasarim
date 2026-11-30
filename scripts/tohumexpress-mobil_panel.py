# Panel telefonda: soldan açılan menü (çekmece), gerçek tarih ve bugünkü siparişler, dar ekran düzeltmeleri (MOBIL_PANEL)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'MOBIL_PANEL' in s:
    print('zaten'); raise SystemExit

# 1) "29 Kasım 2026 Pazar" sabit yazıydı: bugünün tarihi ve takvim gününe göre bugünkü siparişler (iptal/iade hariç)
a = "$('#helloSub').textContent = '29 Kasım 2026 Pazar · bugün ' + SIPARIS.filter((o) => o.gun === 0).length + ' sipariş, ' + tl(SIPARIS.filter((o) => o.gun === 0).reduce((t, o) => t + o.tutar + o.kargo, 0));"
assert s.count(a) == 1
s = s.replace(a, """{ const bg = new Date(), gs = bg.toDateString(), B = ((window.GERCEK && GERCEK.siparisler) || []).filter((o) => new Date(o.created_at).toDateString() === gs && !['iptal', 'iade'].includes(o.status));
  $('#helloSub').textContent = bg.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' }) + ' · bugün ' + B.length + ' sipariş, ' + tl(B.reduce((t, o) => t + (+o.total || 0), 0));
  const sa = bg.getHours(), h2 = document.querySelector('.hello h2'); if (h2) h2.textContent = (sa < 11 ? 'Günaydın' : sa < 18 ? 'İyi günler' : 'İyi akşamlar') + ', Yönetici'; } /* MOBIL_PANEL */""", 1)

CSS = """<style>/* MOBIL_PANEL */
.mOrtu{display:none}
@media (max-width:860px){
 .side{display:flex!important;position:fixed!important;left:0;top:0;bottom:0;height:100dvh!important;width:min(300px,84vw);z-index:1001;transform:translateX(-105%);transition:transform .22s ease;overflow-y:auto;box-shadow:0 0 40px rgba(0,0,0,.25);overscroll-behavior:contain}
 body.mAcik .side{transform:none}
 .mOrtu{position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:1000}
 body.mAcik .mOrtu{display:block}
 body.mAcik{overflow:hidden}
 .hbar{gap:10px!important;position:sticky;top:0;z-index:50;background:var(--bg,#f5f7fb)}
 .hbar .mn{display:grid!important;place-items:center;width:42px!important;height:42px!important;flex:none;border-radius:10px}
 .hbar .mn:active{background:#e2e8f0}
 .hbar h1{font-size:21px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1}
 .hbar a.add,.hbar .add{flex:none;width:40px!important;height:40px!important;border-radius:10px!important}
 .hello h2{font-size:23px!important}.hello p{font-size:13.5px}
 main{overflow-x:hidden}
 table{max-width:100%}
}
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)
s = s.replace('<header class="hbar">', '<div class="mOrtu" aria-hidden="true"></div><header class="hbar">', 1)

JS = r"""
// ---------- MOBIL_PANEL: telefonda menü çekmecesi ----------
(function () {
  const ac = (v) => document.body.classList.toggle('mAcik', v), dar = () => matchMedia('(max-width:860px)').matches;
  document.addEventListener('click', (e) => {
    if (e.target.closest('.hbar .mn')) { e.preventDefault(); ac(!document.body.classList.contains('mAcik')); return; }
    if (e.target.closest('.mOrtu')) { ac(false); return; }
    if (dar() && e.target.closest('.side a[href^="#"], .side [data-v]')) setTimeout(() => ac(false), 60);
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') ac(false); });
  addEventListener('hashchange', () => { if (dar()) ac(false); });
  // parmakla sola kaydırınca kapanır
  let x0 = null; document.addEventListener('touchstart', (e) => { x0 = document.body.classList.contains('mAcik') ? e.touches[0].clientX : null; }, { passive: true });
  document.addEventListener('touchend', (e) => { if (x0 != null && x0 - e.changedTouches[0].clientX > 60) ac(false); x0 = null; }, { passive: true });
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('mobil panel ok')
