# Temalar sayfası (TEMALAR_PANEL2): sol alttaki "Mağaza açık" kutusu → #temalar.
#  - Kullanılan tema kartı (önizleme, durum, Temayı düzenle, Siteyi gör, son değişikliği geri al)
#  - Tema havuzu: Tohum Express, İlaçlama Pompası, Matbaa ve Promosyon, Pet Shop (tüm sitelerde aynı liste; /themes API'si, tema-havuz.js)
#    "Bu temayı kullan" → kart içinde iki adımlı onay: gerekli uygulamalar (kurulur ve açılır) + önerilenler (seçilebilir)
#  - "Temayı düzenle" → #tema editörü TAM EKRAN (sol menü ve üst çubuk gizlenir); kapatınca #temalar'a döner.
# İdempotent; v1 (TEMALAR_PANEL) kuruluysa kaldırıp v2'yi kurar.
import re, sys
P = sys.argv[1] if len(sys.argv) > 1 else 'taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TEMALAR_PANEL2' in s:
    print('temalar zaten'); raise SystemExit

# --- v1 kaldır (yalnız bu betiğin eklediği parçalar)
if 'TEMALAR_PANEL' in s:
    s = re.sub(r'<section id="v-temalar"><!-- TEMALAR_PANEL -->.*?</div></section>\n(?=<section id="v-tema">)', '', s, count=1, flags=re.S)
    s = re.sub(r'<style>/\* TEMALAR_PANEL \*/.*?</style>', '', s, count=1, flags=re.S)
    i = s.find('\n// TEMALAR_PANEL: Temalar sayfası')
    if i >= 0:
        j = s.find('\n})();\n', i); s = s[:i] + s[j + len('\n})();\n') - 1:]
    assert 'TEMALAR_PANEL' not in s, 'v1 kalıntısı'

def degistir(a, b):
    global s
    assert s.count(a) == 1, a[:80]
    s = s.replace(a, b)

if 'id="tmFoot"' not in s:
    degistir('<div class="foot"><b>Mağaza açık</b>', '<div class="foot" id="tmFoot" role="link" tabindex="0" title="Temalar"><b>Mağaza açık</b>')
if 'data-v="temalar"' not in s:
    degistir('  </nav>\n  <div class="foot"', '  <a href="#temalar" data-v="temalar" hidden></a></nav>\n  <div class="foot"')

degistir('<section id="v-tema">', """<section id="v-temalar"><!-- TEMALAR_PANEL2 --><div class="tlS">
 <div class="tlBas"><div><h2>Temalar</h2><p>Mağazanızın görünümünü buradan yönetin. Havuzdaki temaları önizleyip etkinleştirebilir, kullandığınız temayı tam ekran düzenleyebilirsiniz.</p></div></div>
 <div class="tlKart">
  <div class="tlOn"><div class="tlCer"><iframe id="tlIf" title="Mağaza önizlemesi" loading="lazy" tabindex="-1" aria-hidden="true"></iframe></div></div>
  <div class="tlBil">
   <span class="tlEt">Kullanılan tema</span>
   <h3 id="tlAd">…</h3>
   <p class="tlDur" id="tlDur">Yükleniyor…</p>
   <div class="tlDg"><a href="#tema" class="btn pri" id="tlDuz">Temayı düzenle</a><a class="btn" id="tlGor" target="_blank" rel="noopener" href="/">Siteyi gör ↗</a></div>
   <div id="tlGeri"></div>
   <ul class="tlOz"><li>Bölümleri sürükleyerek sıralayın, gizleyin, kopyalayın</li><li>Banner, ürün rafı, video, SSS gibi bloklar ekleyin</li><li>Renk, yazı tipi, menü ve alt bilgiyi değiştirin</li><li>Taslak olarak kaydedin; “Yayınla” deyince sitede görünür</li></ul>
  </div>
 </div>
 <div class="tlHv"><div class="tlHb"><h3>Tema havuzu</h3><p>Tüm sitelerde aynı temalar listelenir. Bir temayı etkinleştirdiğinizde gereken uygulamalar kendiliğinden kurulur; mevcut ayarlarınız ve ürünleriniz değişmez.</p></div><div class="tlIz" id="tlIz"><p class="tlBos">Yükleniyor…</p></div><div id="tlSonuc"></div></div>
 <div class="tlKart tlGec"><h3>Tema değişiklikleri</h3><div id="tlGecL"><p class="tlBos">Henüz tema değiştirilmedi.</p></div></div>
</div></section>
<section id="v-tema">""")

CSS = """<style>/* TEMALAR_PANEL2 */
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
.tlDg{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px}.tlDg .btn{text-decoration:none}
.tlOz{margin:0;padding:14px 0 0 18px;border-top:1px solid #eef1f4;color:#475569;font-size:13.5px;line-height:1.8}
.tlGec{display:block}.tlGec h3{margin:0 0 10px;font-size:16px}
.tlSat{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid #f1f5f9;font-size:14px}.tlSat:first-child{border-top:0}.tlSat small{color:#64748b}
.tlBos{margin:0;color:#64748b;font-size:14px}
.tlHv{background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:20px;margin-bottom:16px}
.tlHb h3{margin:0 0 4px;font-size:16px}.tlHb p{margin:0 0 16px;color:#64748b;font-size:13.5px}
.tlIz{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.tlT{border:1px solid var(--line,#e5e7eb);border-radius:12px;overflow:hidden;display:flex;flex-direction:column;background:#fff}
.tlT.on{border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.12)}
.tlRk{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;height:64px}
.tlPv{position:relative;aspect-ratio:16/10;overflow:hidden;background:#f1f5f9;border-bottom:1px solid var(--line,#e5e7eb)}.tlPvF{position:absolute;left:0;top:0;width:1440px;height:900px;border:0;transform-origin:0 0;pointer-events:none}
.tlYak{font-size:12.5px;color:#64748b;background:#f8fafc;border:1px dashed var(--line,#e5e7eb);border-radius:10px;padding:9px 12px;line-height:1.45}
.tlPvY{display:grid;grid-template-rows:auto 1fr;background:#f8fafc}.tlPvY .tlRk{height:44px}.tlPvY span{align-self:center;padding:0 18px;color:#64748b;font-size:13px;line-height:1.5;text-align:center}.tlRk i{display:block}
.tlTi{padding:14px;display:flex;flex-direction:column;gap:8px;flex:1}
.tlTi h4{margin:0;font-size:15.5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.tlTi .et{font-size:12px;color:#64748b;font-weight:600}
.tlTi p{margin:0;color:#475569;font-size:13px;line-height:1.55}
.tlRz{display:inline-block;font-size:11.5px;font-weight:700;border-radius:999px;padding:2px 9px;border:1px solid}
.tlRz.a{color:#067647;background:#ecfdf3;border-color:#abefc6}.tlRz.s{color:#1d4ed8;background:#eff6ff;border-color:#bfdbfe}.tlRz.y{color:#475569;background:#f8fafc;border-color:#e2e8f0}.tlRz.n{color:#c2410c;background:#fff7ed;border-color:#fed7aa}
.tlUy{display:flex;flex-wrap:wrap;gap:6px}.tlUy span{font-size:12px;background:#f1f5f9;border-radius:6px;padding:2px 8px;color:#334155}.tlUy span b{font-weight:700}
.tlTd{display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:6px}.tlTd .btn{text-decoration:none;font-size:13.5px}
.tlOn2{border-top:1px solid #eef1f4;padding-top:10px;display:grid;gap:8px}
.tlOn2 label{display:flex;gap:8px;align-items:flex-start;font-size:13px;color:#334155}.tlOn2 label input{margin-top:2px}
.tlOn2 .tlUyari{font-size:12.5px;color:#64748b;margin:0}
#tlSonuc .tlMsj{margin-top:14px;border:1px solid #abefc6;background:#ecfdf3;border-radius:10px;padding:12px 14px;font-size:13.5px;color:#064e3b}
#tlSonuc .tlMsj.h{border-color:#fecaca;background:#fef2f2;color:#991b1b}
#tlSonuc .tlMsj .tlDg{margin:10px 0 0}
@media(max-width:1100px){.tlIz{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:860px){.tlKart{grid-template-columns:minmax(0,1fr);padding:16px}.tlIz{grid-template-columns:minmax(0,1fr)}.tlHv{padding:16px}}
/* Tam ekran editör */
body.tmTam .side,body.tmTam .hbar,body.tmTam .mOrtu{display:none!important}
body.tmTam #v-tema{position:fixed;inset:0;z-index:1000;background:#f4f6f8;overflow:auto;padding:12px 14px;margin:0}
body.tmTam{overflow:hidden}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = r"""
// TEMALAR_PANEL2: Temalar sayfası (tema havuzu) + tam ekran tema editörü
(function () {
  if (typeof BASLIK === 'object') BASLIK.temalar = 'Temalar';
  const $t = (id) => document.getElementById(id);
  const f = $t('tmFoot'); if (f) { const ac = () => { location.hash = '#temalar'; }; f.addEventListener('click', ac); f.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ac(); } }); }
  const tam = () => { const on = (location.hash || '').split('/')[0] === '#tema'; document.body.classList.toggle('tmTam', on); };
  addEventListener('hashchange', tam); tam();
  document.addEventListener('click', (e) => { const g = e.target.closest('#v-tema .tmGeri'); if (!g) return; e.preventDefault(); location.hash = '#temalar'; }, true);
  const trhS = (t) => { try { return new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (x) { return ''; } };
  const olc = () => { const c = document.querySelector('.tlCer'), i = $t('tlIf'); if (c && i) i.style.transform = 'scale(' + (c.clientWidth / 1440) + ')'; };
  addEventListener('resize', olc);
  const veri = (r) => (r && r.data !== undefined && r.temalar === undefined && r.taslak === undefined ? r.data : r) || {};
  let H = null, onay = null, geriAdim = 0, MRK = null; // MRK: mağaza adı/logo (onay ekranındaki uyarı için)
  const ad = (id) => ((H && H.temalar.find((t) => t.id === id)) || { ad: id }).ad;
  const sonuc = (html, hata) => { $t('tlSonuc').innerHTML = html ? `<div class="tlMsj${hata ? ' h' : ''}">${html}</div>` : ''; };
  const kart = (t) => {
    const rz = t.aktif ? '<span class="tlRz a">Kullanılıyor</span>' : t.durum === 'secilebilir' ? '<span class="tlRz s">Seçilebilir</span>' : '<span class="tlRz y">Yakında bu sitede de seçilebilir</span>';
    const uy = [...t.gerekli.map((u) => `<span><b>Gerekli:</b> ${esc(u.ad)}${u.acik ? ' ✓' : ''}</span>`), ...t.onerilen.map((u) => `<span>Önerilen: ${esc(u.ad)}${u.acik ? ' ✓' : ''}</span>`)].join('');
    const onizle = t.durum === 'secilebilir' && !t.aktif ? `<a class="btn" target="_blank" rel="noopener" href="/?tema-onizle=${encodeURIComponent(t.id)}">Önizle ↗</a>` : '';
    const adG = !t.aktif && t.durum !== 'secilebilir' ? ({ tohum: 'Tohum ve Bahçe', pompa: 'Teknik Ekipman' }[t.id] || t.ad) : t.ad; // başka sitenin teması: marka adı değil tema adı
    const pvSrc = !t.aktif && t.durum === 'secilebilir' ? '/?tema-onizle=' + encodeURIComponent(t.id) : '';
    const pv = pvSrc ? `<div class="tlPv"><iframe class="tlPvF" loading="lazy" tabindex="-1" aria-hidden="true" title="${esc(adG)} önizlemesi" src="${pvSrc}"></iframe></div>` : `<div class="tlPv tlPvY" style="--w0:${esc(t.renkler[0] || '#334155')};--w1:${esc(t.renkler[1] || t.renkler[0] || '#1e293b')};--w2:${esc(t.renkler[2] || '#f59e0b')}"><div class="tlWf" aria-hidden="true"><i class="u"></i><i class="n"><b></b><s></s><s></s><s></s></i><i class="h"><b></b><s></s><em></em></i><i class="g"><s></s><s></s><s></s><s></s></i></div><span>${t.aktif ? 'Kullandığınız tema; canlı önizlemesi yukarıda.' : 'Bu sitede seçilebilir olduğunda canlı önizlemesi burada görünür.'}</span></div>`;
    const kullan = !t.aktif && t.durum === 'secilebilir' ? `<button type="button" class="btn pri" data-kullan="${esc(t.id)}">Bu temayı kullan</button>` : t.aktif ? '<a class="btn pri" href="#tema">Temayı düzenle</a><a class="btn" href="/" target="_blank" rel="noopener">Siteyi gör ↗</a>' : '<span class="tlYak">Bu sitede seçilebilir olduğunda buradan etkinleştirebilirsiniz.</span>';
    const on = onay === t.id ? `<div class="tlOn2"><p class="tlUyari"><b>${esc(t.ad)}</b> etkinleştirilecek. Siteniz bu temayla görünür; ürünleriniz, siparişleriniz ve ayarlarınız değişmez. Dilediğiniz an geri alabilirsiniz.</p>
      ${t.id === 'matbaa' || t.id === 'petshop' || t.id === 'market' ? `${MRK && (!MRK.ad || !MRK.logo) ? `<p class="tlUyari" style="border-color:#fedf89;background:#fffaeb"><b>Mağaza ${!MRK.ad && !MRK.logo ? 'adı ve logosu' : !MRK.ad ? 'adı' : 'logosu'} boş.</b> Tema bu alanlarda yer tutucu (“Firma Adı / LOGO”) gösterir. <a href="#ayarlar" onclick="if(window.ayAc){ayAc('magaza');return false}">Ayarlar › Mağaza bilgileri</a> sayfasından ekleyin.</p>` : ''}<p class="tlUyari">${t.id === 'market' ? 'Bu tema market reyon yapısını (meyve ve sebze, temel gıda, temizlik, kişisel bakım…) kullanır; ürünlerinizi bu reyonlara atamanız gerekir.' : t.id === 'petshop' ? 'Bu tema evcil hayvan kategori yapısını (kedi, köpek, kuş, akvaryum, kemirgen, sürüngen) kullanır; ürünlerinizi bu kategorilere atamanız gerekir.' : 'Bu tema matbaa kategori yapısını (kartvizit, broşür, etiket, promosyon…) kullanır; ürünlerinizi bu kategorilere atamanız gerekir.'}</p>` : ''}
      ${t.gerekli.map((u) => `<label><input type="checkbox" checked disabled> ${esc(u.ad)} <small>(gerekli${u.acik ? ', zaten açık' : '; kurulur ve açılır'})</small></label>`).join('')}
      ${t.onerilen.map((u) => `<label><input type="checkbox" data-oneri="${esc(u.key)}" ${u.acik ? 'checked disabled' : 'checked'}> ${esc(u.ad)} <small>(önerilen${u.acik ? ', zaten açık' : ''})</small></label>`).join('')}
      <div class="tlTd"><button type="button" class="btn pri" data-onayla="${esc(t.id)}">Onayla ve etkinleştir</button><button type="button" class="btn" data-vazgec>Vazgeç</button></div></div>` : '';
    return `<div class="tlT${t.aktif ? ' on' : ''}">${pv}
      <div class="tlTi"><h4>${esc(adG)} ${rz}${t.yeni ? ' <span class="tlRz n">Yeni</span>' : ''}</h4><span class="et">${esc(t.etiket || '')}</span><p>${esc(t.aciklama)}</p>${uy ? `<div class="tlUy">${uy}</div>` : ''}
      <div class="tlTd">${kullan}${onizle}</div>${on}</div></div>`;
  };
  const ciz = () => {
    if (!H) return; const a = H.temalar.find((t) => t.aktif) || {};
    $t('tlAd').textContent = (a.ad || 'Mağaza teması');
    $t('tlIz').innerHTML = H.temalar.map(kart).join('');
    const G = H.gecmis || [];
    $t('tlGecL').innerHTML = G.length ? G.map((x) => `<div class="tlSat"><span>${esc(ad(x.onceki))} → <b>${esc(ad(x.yeni))}</b></span><small>${esc(trhS(x.t))}${x.acilan && x.acilan.length ? ' · ' + x.acilan.length + ' uygulama açıldı' : ''}</small></div>`).join('') : '<p class="tlBos">Henüz tema değiştirilmedi.</p>';
    $t('tlGeri').innerHTML = G.length ? (geriAdim ? `<div class="tlOn2" style="margin-bottom:12px"><p class="tlUyari">Site <b>${esc(ad(G[0].onceki))}</b> temasına döner.</p><label><input type="checkbox" id="tlGeriUy"> Bu değişiklikte açılan uygulamaları da önceki durumuna getir${G[0].acilan && G[0].acilan.length ? ' (' + G[0].acilan.length + ' uygulama)' : ''}</label><div class="tlTd"><button type="button" class="btn pri" data-geri="2">Onayla, geri al</button><button type="button" class="btn" data-geri="0">Vazgeç</button></div></div>` : `<button type="button" class="btn" data-geri="1" style="margin-bottom:12px">↶ Önceki temaya dön (${esc(ad(G[0].onceki))})</button>`) : '';
  };
  const yukle = async () => {
    const i = $t('tlIf'); i.src = '/?tl=' + Date.now(); setTimeout(olc, 30);
    try {
      H = veri(await sipApi('/themes', 'GET')); ciz();
      const d = veri(await sipApi('/theme', 'GET')), G = d.gecmis || [];
      $t('tlDur').textContent = d.yayinda ? ('Düzen yayında' + (G[0] ? ' · son yayın ' + trhS(G[0].t) : '') + (d.degisti ? ' · yayınlanmamış değişiklikler var' : '')) : (d.degisti ? 'Taslakta değişiklikler var; henüz yayınlanmadı.' : 'Tema özgün düzeniyle yayında; düzenleme yapılmadı.');
    } catch (e) { $t('tlDur').textContent = e.message || 'Durum okunamadı'; }
  };
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('#v-temalar [data-kullan],#v-temalar [data-onayla],#v-temalar [data-vazgec],#v-temalar [data-geri],#v-temalar [data-kapat],#v-temalar [data-kalsin]'); if (!b) return;
    if (b.dataset.kullan) { onay = b.dataset.kullan; sonuc(''); ciz(); if ((onay === 'matbaa' || onay === 'petshop' || onay === 'market') && !MRK) { try { const d = veri(await sipApi('/settings/store', 'GET')); MRK = { ad: (d && d.ad) || '', logo: (d && d.logo) || '' }; if (onay === 'matbaa' || onay === 'petshop' || onay === 'market') ciz(); } catch (x) {} } return; }
    if (b.dataset.vazgec !== undefined) { onay = null; ciz(); return; }
    if (b.dataset.onayla) { b.disabled = true; const kart = b.closest('.tlT'), on = [...kart.querySelectorAll('[data-oneri]:not(:disabled)')].filter((x) => x.checked).map((x) => x.dataset.oneri);
      try { const r = veri(await sipApi('/themes/activate', 'POST', { id: b.dataset.onayla, onerilen: on })); onay = null;
        const sor = r.sor || [];
        sonuc(`✓ <b>${esc(ad(r.aktif))}</b> etkinleştirildi.${r.acilan && r.acilan.length ? ' Açılan uygulamalar: ' + r.acilan.map((x) => esc(x.ad)).join(', ') + '.' : ''}${sor.length ? `<br>Önceki temanın açtığı şu uygulamalar açık kalıyor: ${sor.map((x) => esc(x.ad)).join(', ')}. Kapatılsın mı?<div class="tlDg"><button type="button" class="btn" data-kapat="${esc(sor.map((x) => x.key).join(','))}">Kapat</button><button type="button" class="btn" data-kalsin>Açık kalsın</button></div>` : ''}`);
        await yukle();
      } catch (x) { b.disabled = false; sonuc(esc(x.message || 'Etkinleştirilemedi'), true); } return; }
    if (b.dataset.kapat) { try { await sipApi('/themes/apps-close', 'POST', { keys: b.dataset.kapat.split(',') }); sonuc('✓ Uygulamalar kapatıldı.'); await yukle(); } catch (x) { sonuc(esc(x.message), true); } return; }
    if (b.dataset.kalsin !== undefined) { sonuc('Uygulamalar açık bırakıldı.'); return; }
    if (b.dataset.geri === '1') { geriAdim = 1; ciz(); return; }
    if (b.dataset.geri === '0') { geriAdim = 0; ciz(); return; }
    if (b.dataset.geri === '2') { b.disabled = true; try { const u = $t('tlGeriUy') && $t('tlGeriUy').checked; const r = veri(await sipApi('/themes/rollback', 'POST', { uygulamalar: !!u })); geriAdim = 0; sonuc(`✓ <b>${esc(ad(r.aktif))}</b> temasına dönüldü.${r.geri && r.geri.length ? ' Önceki durumuna getirilen uygulamalar: ' + r.geri.map((x) => esc(x.ad)).join(', ') + '.' : ''}`); await yukle(); } catch (x) { b.disabled = false; sonuc(esc(x.message), true); } }
  });
  const bak = () => { if ((location.hash || '').split('/')[0] === '#temalar') yukle(); };
  addEventListener('hashchange', bak); bak();
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('temalar ok (v2)')
