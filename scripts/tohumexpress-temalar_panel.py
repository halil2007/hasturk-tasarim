# Temalar sayfası (TEMALAR_PANEL): sol alttaki "Mağaza açık" kutusu → #temalar (tema kartı, önizleme, durum, geçmiş);
# "Temayı düzenle" → #tema editörü TAM EKRAN (sol menü ve üst çubuk gizlenir); kapatınca #temalar'a döner. İdempotent.
import sys
P = sys.argv[1] if len(sys.argv) > 1 else 'taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TEMALAR_PANEL' in s:
    print('temalar zaten'); raise SystemExit

def degistir(a, b):
    global s
    assert s.count(a) == 1, a[:80]
    s = s.replace(a, b)

degistir('<div class="foot"><b>Mağaza açık</b>', '<div class="foot" id="tmFoot" role="link" tabindex="0" title="Temalar"><b>Mağaza açık</b>')
degistir('  </nav>\n  <div class="foot"', '  <a href="#temalar" data-v="temalar" hidden></a></nav>\n  <div class="foot"')
degistir('<section id="v-tema">', """<section id="v-temalar"><!-- TEMALAR_PANEL --><div class="tlS">
 <div class="tlBas"><div><h2>Temalar</h2><p>Mağazanızın görünümünü buradan yönetin. Düzenleme tam ekran açılır; kapatınca panele dönersiniz.</p></div></div>
 <div class="tlKart">
  <div class="tlOn"><div class="tlCer"><iframe id="tlIf" title="Mağaza önizlemesi" loading="lazy" tabindex="-1" aria-hidden="true"></iframe></div></div>
  <div class="tlBil">
   <span class="tlEt">Kullanılan tema</span>
   <h3 id="tlAd">Mağaza teması</h3>
   <p class="tlDur" id="tlDur">Yükleniyor…</p>
   <div class="tlDg"><a href="#tema" class="btn pri" id="tlDuz">Temayı düzenle</a><a class="btn" id="tlGor" target="_blank" rel="noopener" href="/">Siteyi gör ↗</a></div>
   <ul class="tlOz"><li>Bölümleri sürükleyerek sıralayın, gizleyin, kopyalayın</li><li>Banner, ürün rafı, video, SSS gibi bloklar ekleyin</li><li>Renk, yazı tipi ve üst duyuruları değiştirin</li><li>Taslak olarak kaydedin; “Yayınla” deyince sitede görünür</li></ul>
  </div>
 </div>
 <div class="tlKart tlGec"><h3>Yayın geçmişi</h3><div id="tlGecL"><p class="tlBos">Henüz tema yayınlanmadı; site özgün tasarımıyla görünüyor.</p></div></div>
</div></section>
<section id="v-tema">""")

CSS = """<style>/* TEMALAR_PANEL */
#tmFoot{cursor:pointer;transition:border-color .15s,box-shadow .15s;position:relative}
#tmFoot:hover,#tmFoot:focus-visible{border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.12);outline:none}
#tmFoot::after{content:"Temalar ›";position:absolute;right:12px;top:12px;font-size:12px;font-weight:600;color:#2563eb;opacity:0;transition:opacity .15s}
#tmFoot:hover::after,#tmFoot:focus-visible::after{opacity:1}
.tlS{max-width:1180px}
.tlBas h2{margin:0 0 4px;font-size:22px}.tlBas p{margin:0 0 18px;color:var(--muted,#64748b);font-size:14px}
.tlKart{background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:20px;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:24px;margin-bottom:16px}
.tlCer{position:relative;width:100%;aspect-ratio:16/10;border:1px solid var(--line,#e5e7eb);border-radius:10px;overflow:hidden;background:#f8fafc}
.tlCer iframe{position:absolute;left:0;top:0;width:1440px;height:900px;border:0;transform-origin:0 0;pointer-events:none}
.tlEt{display:inline-block;font-size:12px;font-weight:600;color:#067647;background:#ecfdf3;border:1px solid #abefc6;border-radius:999px;padding:2px 10px}
.tlBil h3{margin:10px 0 4px;font-size:19px}.tlDur{margin:0 0 16px;color:var(--muted,#64748b);font-size:14px}
.tlDg{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px}.tlDg .btn{text-decoration:none}
.tlOz{margin:0;padding:14px 0 0 18px;border-top:1px solid #eef1f4;color:#475569;font-size:13.5px;line-height:1.8}
.tlGec{display:block}.tlGec h3{margin:0 0 10px;font-size:16px}
.tlSat{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid #f1f5f9;font-size:14px}.tlSat:first-child{border-top:0}.tlSat small{color:#64748b}
.tlBos{margin:0;color:#64748b;font-size:14px}
@media(max-width:860px){.tlKart{grid-template-columns:minmax(0,1fr);padding:16px}}
/* Tam ekran editör */
body.tmTam .side,body.tmTam .hbar,body.tmTam .mOrtu{display:none!important}
body.tmTam #v-tema{position:fixed;inset:0;z-index:1000;background:#f4f6f8;overflow:auto;padding:12px 14px;margin:0}
body.tmTam{overflow:hidden}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = r"""
// TEMALAR_PANEL: Temalar sayfası + tam ekran tema editörü
(function () {
  if (typeof BASLIK === 'object') BASLIK.temalar = 'Temalar';
  const f = document.getElementById('tmFoot'); if (f) { const ac = () => { location.hash = '#temalar'; }; f.addEventListener('click', ac); f.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ac(); } }); }
  const tam = () => { const on = (location.hash || '').split('/')[0] === '#tema'; document.body.classList.toggle('tmTam', on); };
  addEventListener('hashchange', tam); tam();
  // Editörden çıkış (← düğmesi): Temalar sayfasına dön
  document.addEventListener('click', (e) => { const g = e.target.closest('#v-tema .tmGeri'); if (!g) return; e.preventDefault(); location.hash = '#temalar'; }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('tmTam') && !document.querySelector('#v-tema [aria-modal="true"]:not([hidden]), #v-tema .tmMod:not([hidden])') && e.target === document.body) location.hash = '#temalar'; });
  const trhS = (t) => { try { return new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (x) { return ''; } };
  const olc = () => { const c = document.querySelector('.tlCer'), i = document.getElementById('tlIf'); if (c && i) i.style.transform = 'scale(' + (c.clientWidth / 1440) + ')'; };
  addEventListener('resize', olc);
  const yukle = async () => {
    const i = document.getElementById('tlIf'); if (i && !i.src) { i.src = '/?tl=' + Date.now(); }
    setTimeout(olc, 30);
    const ad = document.getElementById('tlAd'); if (ad) ad.textContent = location.hostname.replace(/^www\./, '') + ' teması';
    try {
      const r = await sipApi('/theme', 'GET'); const d = r && r.taslak !== undefined ? r : (r && r.data) || r || {};
      const G = d.gecmis || [];
      document.getElementById('tlDur').textContent = d.yayinda ? ('Yayında' + (G[0] ? ' · son yayın ' + trhS(G[0].t) : '') + (d.degisti ? ' · yayınlanmamış değişiklikler var' : '')) : (d.degisti ? 'Taslakta değişiklikler var; henüz yayınlanmadı.' : 'Site özgün tasarımıyla yayında; tema düzenlemesi yapılmadı.');
      document.getElementById('tlGecL').innerHTML = G.length ? G.slice(0, 10).map((x) => `<div class="tlSat"><span>${esc(trhS(x.t))}${x.not ? ' · ' + esc(x.not) : ''}</span><small>${x.blok || 0} ek blok</small></div>`).join('') : '<p class="tlBos">Henüz tema yayınlanmadı; site özgün tasarımıyla görünüyor.</p>';
    } catch (e) { document.getElementById('tlDur').textContent = e.message || 'Durum okunamadı'; }
  };
  const bak = () => { if ((location.hash || '').split('/')[0] === '#temalar') yukle(); };
  addEventListener('hashchange', bak); bak();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('temalar ok')
