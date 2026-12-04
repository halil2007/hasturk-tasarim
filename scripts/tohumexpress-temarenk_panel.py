# Temalar › Tema renkleri (TEMA_RENK_PANEL): türetilmiş temalarda (şimdilik Pet Shop) beş temel renk, kodsuz.
#  - Hazır paletler, renk seçici + #rrggbb alanı, okunabilirlik (WCAG AA) denetimi, canlı önizleme (iframe), Kaydet / Vazgeç / Varsayılana dön (iki adımlı)
#  - Temalar sayfasında Pet Shop kartlarına ve tema düzenleyicinin üst çubuğuna "Renkler" bağlantısı (tema renk ayarını destekliyorsa)
#  - Veri: /theme-colors?tema=<id> (src/tohumexpress/tema-renk.js). Kayıt KV "tema-renk:<id>"; yeniden derleme/yayın gerekmez.
# İdempotent. Kullanım: python3 scripts/tohumexpress-temarenk_panel.py [panel.html yolu]
import sys
P = sys.argv[1] if len(sys.argv) > 1 else 'taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TEMA_RENK_PANEL' in s:
    print('tema renk zaten'); raise SystemExit

def degistir(a, b):
    global s
    assert s.count(a) == 1, a[:80]
    s = s.replace(a, b)

degistir('<section id="v-temalar">', """<section id="v-tema-renk"><!-- TEMA_RENK_PANEL --><div class="trS">
 <div class="trUst"><a href="#temalar" class="trGeri" aria-label="Temalara dön">←</a><div><h2>Tema renkleri</h2><p id="trDurum">Yükleniyor…</p></div>
  <div class="trUa"><button type="button" class="btn" id="trVaz" disabled>Vazgeç</button><button type="button" class="btn pri" id="trKay" disabled>Kaydet</button></div></div>
 <div class="trG">
  <div class="trSol">
   <div class="trKart"><h3>Hazır paletler</h3><p class="trA">Bir palet seçin, sonra dilerseniz tek tek renkleri değiştirin.</p><div class="trPl" id="trPl"></div></div>
   <div class="trKart"><h3>Renkler</h3><p class="trA">Açık tonlar ve üzerine gelince görünen tonlar seçtiğiniz renklerden kendiliğinden türetilir.</p><div id="trAl"></div></div>
   <div class="trKart"><h3>Okunabilirlik</h3><div id="trOk"></div></div>
   <div class="trKart trVs"><div id="trVsK"><button type="button" class="btn" id="trVs">Varsayılan renklere dön</button><p class="trA">Kayıtlı renkler silinir; tema ilk hâline döner.</p></div><div id="trMsj" aria-live="polite"></div></div>
  </div>
  <div class="trSag">
   <div class="trOb"><b>Önizleme</b><span id="trOnA"></span><div class="trCh" role="group" aria-label="Önizleme genişliği"><button type="button" data-trc="d" class="on">Masaüstü</button><button type="button" data-trc="m">Telefon</button></div></div>
   <div class="trCer" id="trCer"><iframe id="trIf" title="Renk önizlemesi" tabindex="-1"></iframe></div>
  </div>
 </div>
</div></section>
<section id="v-temalar">""")

CSS = """<style>/* TEMA_RENK_PANEL */
.trS{max-width:1320px}
.trUst{display:flex;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap}.trUst h2{margin:0;font-size:22px}.trUst p{margin:2px 0 0;color:var(--muted,#64748b);font-size:13.5px}
.trGeri{width:40px;height:40px;border:1px solid var(--line,#e5e7eb);border-radius:10px;display:grid;place-items:center;text-decoration:none;color:inherit;background:#fff;font-size:18px;flex:none}
.trUa{margin-left:auto;display:flex;gap:8px}
.trG{display:grid;grid-template-columns:minmax(330px,420px) minmax(0,1fr);gap:16px;align-items:start}
.trKart{background:#fff;border:1px solid var(--line,#e5e7eb);border-radius:14px;padding:16px 18px;margin-bottom:14px}.trKart h3{margin:0 0 4px;font-size:15.5px}
.trA{margin:0 0 12px;color:#64748b;font-size:13px;line-height:1.5}
.trPl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.trPl button{border:1.5px solid var(--line,#e5e7eb);background:#fff;border-radius:12px;padding:8px;text-align:left;cursor:pointer;font:inherit;display:grid;gap:6px;min-height:44px}
.trPl button:hover{border-color:#94a3b8}.trPl button.on{border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.14)}
.trPl i{display:grid;grid-template-columns:2fr 1fr 1fr 1fr;height:22px;border-radius:6px;overflow:hidden;border:1px solid rgba(15,23,42,.08)}.trPl i s{display:block}
.trPl span{font-size:12.5px;font-weight:600;color:#334155}
.trSat{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center;padding:10px 0;border-top:1px solid #f1f5f9}.trSat:first-child{border-top:0;padding-top:0}
.trSat b{font-size:13.5px;display:block}.trSat small{color:#64748b;font-size:12px;display:block}
.trGir{display:flex;align-items:center;gap:6px}
.trGir input[type=color]{width:44px;height:40px;border:1px solid var(--line,#e5e7eb);border-radius:10px;padding:3px;background:#fff;cursor:pointer}
.trGir input[type=text]{width:96px;height:40px;border:1px solid var(--line,#e5e7eb);border-radius:10px;padding:0 10px;font:600 13.5px/1 ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:lowercase}
.trGir input[type=text][aria-invalid=true]{border-color:#dc2626;background:#fef2f2}
.trHata{grid-column:1/-1;color:#b42318;font-size:12px}
.trOkS{display:flex;justify-content:space-between;gap:10px;font-size:13px;padding:7px 0;border-top:1px solid #f1f5f9}.trOkS:first-child{border-top:0}
.trOkS em{font-style:normal;font-weight:700;white-space:nowrap}.trOkS em.k{color:#067647}.trOkS em.u{color:#b54708}.trOkS em.h{color:#b42318}
.trUy{margin-top:10px;border:1px solid #fecaca;background:#fef2f2;color:#991b1b;border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.5}
.trUy.u{border-color:#fedf89;background:#fffaeb;color:#93370d}
.trVs .btn{margin-bottom:6px}.trVs p{margin:0}
.trOn2{display:grid;gap:8px}.trOn2 p{margin:0;font-size:13px;color:#334155}.trOn2 div{display:flex;gap:8px;flex-wrap:wrap}
#trMsj .trM{margin-top:10px;border:1px solid #abefc6;background:#ecfdf3;border-radius:10px;padding:10px 12px;font-size:13px;color:#064e3b}#trMsj .trM.h{border-color:#fecaca;background:#fef2f2;color:#991b1b}
.trSag{position:sticky;top:12px}
.trOb{display:flex;align-items:center;gap:10px;margin-bottom:8px;font-size:13.5px}.trOb span{color:#64748b;font-size:12.5px}
.trCh{margin-left:auto;display:flex;border:1px solid var(--line,#e5e7eb);border-radius:10px;overflow:hidden;background:#fff}.trCh button{border:0;background:none;font:inherit;font-size:13px;padding:0 12px;height:34px;cursor:pointer;color:#475569}.trCh button.on{background:#eef2ff;color:#1d4ed8;font-weight:600}
.trCer{position:relative;width:100%;height:calc(100vh - 150px);min-height:520px;border:1px solid var(--line,#e5e7eb);border-radius:12px;overflow:hidden;background:#f8fafc}
.trCer iframe{position:absolute;left:0;top:0;width:1440px;border:0;transform-origin:0 0;background:#fff}
.trCer.m iframe{left:50%;width:390px;transform:translateX(-50%)!important;height:100%!important;border-left:1px solid #e2e8f0;border-right:1px solid #e2e8f0}
.trLk{text-decoration:none}
@media(max-width:1000px){.trG{grid-template-columns:minmax(0,1fr)}.trSag{position:static}.trCer{height:70vh;min-height:420px}}
@media(max-width:560px){.trUa{width:100%}.trUa .btn{flex:1}.trPl{grid-template-columns:minmax(0,1fr)}}
</style></head>"""
s = s.replace('</head>', CSS, 1)

JS = r"""
// TEMA_RENK_PANEL: Temalar › Tema renkleri (türetilmiş temalar; /theme-colors)
(function () {
  if (typeof BASLIK === 'object') BASLIK['tema-renk'] = 'Tema renkleri';
  if (window.NAV_ES) NAV_ES['tema-renk'] = 'temalar';
  const $r = (id) => document.getElementById(id);
  const HEX = /^#[0-9a-f]{6}$/i, TEMEL = { ana: '--g', vurgu: '--o', koyu: '--g-dd', zemin: '--cream', dugme: '--ps-dm' };
  let D = null, R = null, KAYIT = null, PALET = null, cihaz = 'd', vsAdim = false, yuklendi = false;
  // WCAG 2.x göreli parlaklık ve kontrast (sunucudaki tema-renk.js ile aynı)
  const lum = (h) => [1, 3, 5].map((i) => { let c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const kon = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const DENETIM = [['koyu', '#ffffff', 'Başlık ve metin (koyu) beyaz zeminde', 4.5], ['koyu', 'zemin', 'Başlık ve metin (koyu) açık zeminde', 4.5], ['ana', '#ffffff', 'Bağlantılar (ana renk) beyaz zeminde', 4.5], ['dugme', 'ana', 'Düğme metni ana renk üzerinde', 4.5], ['dugme', 'vurgu', 'Düğme metni vurgu rengi üzerinde (rozet, sepete ekle)', 3]];
  const ayni = (a, b) => !!a && !!b && Object.keys(TEMEL).every((k) => String(a[k]).toLowerCase() === String(b[k]).toLowerCase());
  const gecerli = () => R && Object.keys(TEMEL).every((k) => HEX.test(R[k]));
  const param = (r) => Object.keys(TEMEL).map((k) => r[k].slice(1).toLowerCase()).join(',');
  const msj = (t, h) => { $r('trMsj').innerHTML = t ? `<div class="trM${h ? ' h' : ''}">${t}</div>` : ''; };
  const durum = () => {
    if (!D) return; const deg = !ayni(R, KAYIT);
    $r('trDurum').textContent = (D.aktif ? 'Kullanılan tema: ' : 'Tema: ') + (D.ad || 'Pet Shop') + ' · ' + (deg ? 'Kaydedilmemiş değişiklikler var' : D.kayitli ? 'Özel renkler kayıtlı' + (D.guncelleme ? ' (' + new Date(D.guncelleme).toLocaleString('tr-TR', { day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' }) + ')' : '') : 'Varsayılan renkler kullanılıyor');
    $r('trKay').disabled = !deg || !gecerli(); $r('trVaz').disabled = !deg;
  };
  const paletCiz = () => { $r('trPl').innerHTML = D.paletler.map((p) => `<button type="button" data-trp="${esc(p.id)}" class="${ayni(p.r, R) ? 'on' : ''}" aria-pressed="${ayni(p.r, R)}"><i aria-hidden="true"><s style="background:${esc(p.r.ana)}"></s><s style="background:${esc(p.r.vurgu)}"></s><s style="background:${esc(p.r.koyu)}"></s><s style="background:${esc(p.r.zemin)}"></s></i><span>${esc(p.ad)}${p.id === D.paletler[0].id ? ' (varsayılan)' : ''}</span></button>`).join(''); };
  const alanCiz = () => { $r('trAl').innerHTML = D.alanlar.map((a) => `<div class="trSat"><div><b>${esc(a.ad)}</b><small>${esc(a.not)}</small></div><div class="trGir"><input type="color" data-trr="${a.k}" value="${esc(R[a.k])}" aria-label="${esc(a.ad)} seçici"><input type="text" data-trh="${a.k}" value="${esc(R[a.k])}" maxlength="7" spellcheck="false" autocomplete="off" aria-label="${esc(a.ad)} (#rrggbb)"></div><div class="trHata" id="trH-${a.k}" hidden>#rrggbb biçiminde yazın (ör. #1e4e8c).</div></div>`).join(''); };
  const okCiz = () => {
    if (!gecerli()) { $r('trOk').innerHTML = '<p class="trA">Tüm renkler geçerli olduğunda denetlenir.</p>'; return; }
    const L = DENETIM.map(([a, b, ad, e]) => { const k = kon(R[a] || a, R[b] || b); return { ad, k, e, ok: k >= e, aa: k >= 4.5 }; });
    const kotu = L.filter((x) => !x.ok), sinir = L.filter((x) => x.ok && !x.aa);
    $r('trOk').innerHTML = L.map((x) => `<div class="trOkS"><span>${esc(x.ad)}</span><em class="${!x.ok ? 'h' : x.aa ? 'k' : 'u'}">${x.k.toFixed(2)}:1 ${!x.ok ? '⚠ yetersiz' : x.aa ? '✓ AA' : '✓ büyük yazıda AA'}</em></div>`).join('')
      + (kotu.length ? `<div class="trUy"><b>Okunabilirlik WCAG AA düzeyinin altında.</b> ${kotu.map((x) => esc(x.ad)).join('; ')}: yazı ile zemin arasındaki fark çok az. Rengi koyulaştırın ya da açın (metin için en az 4.5:1, düğme ve rozet yazısı için en az 3:1).</div>`
      : sinir.length ? `<div class="trUy u">${sinir.map((x) => esc(x.ad)).join('; ')}: kısa ve kalın düğme/rozet yazısı için yeterli (3:1), uzun metin için 4.5:1 önerilir.</div>` : '');
  };
  // canlı önizleme: iframe ?renk= ile açılır (türev tonlar color-mix ile değişkenlere bağlanır), sonra yalnız beş değişken değiştirilir
  const ifSrc = () => (D.aktif ? '/?tema-onizle=1&renk=' : '/' + (D.tema || 'petshop') + '-demo?renk=') + param(KAYIT);
  const onizle = () => { if (!gecerli()) return; try { const de = $r('trIf').contentDocument.documentElement; Object.entries(TEMEL).forEach(([k, v]) => de.style.setProperty(v, R[k])); } catch (z) {} };
  const olc = () => { const c = $r('trCer'), f = $r('trIf'); if (!c || !f) return; c.classList.toggle('m', cihaz === 'm'); if (cihaz === 'm') { f.style.transform = ''; f.style.height = ''; return; } const o = c.clientWidth / 1440; f.style.transform = 'scale(' + o + ')'; f.style.height = Math.ceil(c.clientHeight / o) + 'px'; };
  addEventListener('resize', olc);
  const hepsi = () => { paletCiz(); okCiz(); durum(); onizle(); };
  const alanYaz = () => { Object.keys(TEMEL).forEach((k) => { const c = document.querySelector(`[data-trr="${k}"]`), t = document.querySelector(`[data-trh="${k}"]`); if (c) c.value = R[k]; if (t) { t.value = R[k]; t.removeAttribute('aria-invalid'); } const h = $r('trH-' + k); if (h) h.hidden = true; }); };
  const yukle = async () => {
    try {
      const tq = (location.hash || '').split('/')[1]; D = await sipApi('/theme-colors' + (tq ? '?tema=' + encodeURIComponent(tq) : ''), 'GET'); const H = await sipApi('/themes', 'GET').catch(() => null);
      D.ad = ((H && H.temalar || []).find((t) => t.id === D.tema) || {}).ad || 'Pet Shop';
      KAYIT = { ...D.renk }; R = { ...D.renk }; PALET = D.palet; vsAdim = false; msj('');
      paletCiz(); alanCiz(); okCiz(); durum(); vsCiz();
      $r('trOnA').textContent = D.aktif ? 'sitenizin ana sayfası (kaydedene kadar yalnız burada görünür)' : (D.ad || 'Pet Shop') + ' demo sayfası (tema henüz etkin değil; renkler etkinleştirince uygulanır)';
      const f = $r('trIf'); f.onload = () => { onizle(); olc(); }; f.src = ifSrc(); setTimeout(olc, 30); yuklendi = true;
    } catch (z) { $r('trDurum').textContent = z.message || 'Renk ayarları okunamadı.'; }
  };
  const vsCiz = () => { $r('trVsK').innerHTML = vsAdim ? `<div class="trOn2"><p><b>Varsayılan renklere dönülsün mü?</b> Kayıtlı renkler silinir; site temanın ilk renkleriyle görünür.</p><div><button type="button" class="btn pri" data-trvs="2">Evet, varsayılana dön</button><button type="button" class="btn" data-trvs="0">Vazgeç</button></div></div>` : `<button type="button" class="btn" data-trvs="1"${D && !D.kayitli && ayni(R, D.varsayilan) ? ' disabled' : ''}>Varsayılan renklere dön</button><p class="trA">Kayıtlı renkler silinir; tema ilk hâline döner.</p>`; };
  document.addEventListener('input', (e) => {
    const c = e.target.closest('#v-tema-renk [data-trr]'), t = e.target.closest('#v-tema-renk [data-trh]'); if (!c && !t) return;
    if (c) { R[c.dataset.trr] = c.value.toLowerCase(); const x = document.querySelector(`[data-trh="${c.dataset.trr}"]`); if (x) { x.value = R[c.dataset.trr]; x.removeAttribute('aria-invalid'); } $r('trH-' + c.dataset.trr).hidden = true; }
    if (t) { let v = t.value.trim().toLowerCase(); if (/^[0-9a-f]{6}$/.test(v)) v = '#' + v; const ok = HEX.test(v); R[t.dataset.trh] = ok ? v : t.value; if (ok) t.removeAttribute('aria-invalid'); else t.setAttribute('aria-invalid', 'true'); $r('trH-' + t.dataset.trh).hidden = ok || !t.value; if (ok) { const x = document.querySelector(`[data-trr="${t.dataset.trh}"]`); if (x) x.value = v; } }
    PALET = null; hepsi(); vsCiz();
  });
  document.addEventListener('click', async (e) => {
    if (!e.target.closest('#v-tema-renk')) return;
    const p = e.target.closest('[data-trp]'); if (p) { const x = D.paletler.find((y) => y.id === p.dataset.trp); if (!x) return; R = { ...x.r }; PALET = x.id; alanYaz(); hepsi(); vsCiz(); return; }
    const c = e.target.closest('[data-trc]'); if (c) { cihaz = c.dataset.trc; document.querySelectorAll('#v-tema-renk [data-trc]').forEach((b) => b.classList.toggle('on', b === c)); olc(); return; }
    const v = e.target.closest('[data-trvs]');
    if (v) { if (v.dataset.trvs === '1') { vsAdim = true; vsCiz(); return; } if (v.dataset.trvs === '0') { vsAdim = false; vsCiz(); return; }
      v.disabled = true; try { D = { ...D, ...(await sipApi('/theme-colors?tema=' + encodeURIComponent(D.tema), 'DELETE')) }; KAYIT = { ...D.renk }; R = { ...D.renk }; PALET = null; vsAdim = false; alanYaz(); hepsi(); vsCiz(); msj('✓ Varsayılan renklere dönüldü. Site en geç 30 saniye içinde güncellenir.'); } catch (z) { v.disabled = false; msj(esc(z.message || 'İşlem yapılamadı.'), true); } return; }
    if (e.target.closest('#trVaz')) { R = { ...KAYIT }; alanYaz(); hepsi(); vsCiz(); msj(''); return; }
    const k = e.target.closest('#trKay'); if (k) { if (!gecerli()) { msj('Renkleri #rrggbb biçiminde yazın.', true); return; } k.disabled = true;
      try { D = { ...D, ...(await sipApi('/theme-colors?tema=' + encodeURIComponent(D.tema), 'PUT', { ...R, palet: PALET || undefined })) }; KAYIT = { ...D.renk }; R = { ...D.renk }; hepsi(); vsCiz(); msj('✓ Renkler kaydedildi. ' + (D.aktif ? 'Site en geç 30 saniye içinde yeni renklerle görünür.' : (D.ad || 'Pet Shop') + ' temasını etkinleştirdiğinizde bu renklerle görünür.')); } catch (z) { msj(esc(z.message || 'Kaydedilemedi.'), true); durum(); } }
  });
  // Temalar sayfası ve tema düzenleyici: renk ayarı olan temaya "Renkler" bağlantısı
  let destek = null;
  const baglanti = async () => {
    if (destek === null) { try { const d = await sipApi('/theme-colors', 'GET'); destek = { aktif: d.aktif, tema: d.tema }; } catch (z) { destek = false; } }
    if (!destek) return;
    document.querySelectorAll('#v-temalar .tlT').forEach((t) => { const h = t.querySelector('h4'), m = h && /^\s*(Pet Shop|Market)(?![\wçğıöşü])/i.exec(h.textContent); if (!m || t.querySelector('.trLk')) return; const d = t.querySelector('.tlTd'); if (d) d.insertAdjacentHTML('beforeend', '<a class="btn trLk" href="#tema-renk/' + (m[1] === 'Market' ? 'market' : 'petshop') + '">Renkler</a>'); });
    const dz = $r('tlDuz'); if (destek.aktif && dz && !$r('tlRenk')) dz.insertAdjacentHTML('afterend', '<a class="btn" id="tlRenk" href="#tema-renk">Renkler</a>');
    const ua = document.querySelector('#v-tema .tmUa'); if (destek.aktif && ua && !$r('tmRenk')) { const a = ua.querySelector('a.btn[href="/"]'); if (a) a.insertAdjacentHTML('beforebegin', '<a class="btn" id="tmRenk" href="#tema-renk">Renkler</a>'); }
  };
  const iz = $r('tlIz'); if (iz) new MutationObserver(() => { if (iz.querySelector('.tlT') && !iz.querySelector('.trLk')) baglanti(); }).observe(iz, { childList: true });
  const bak = () => { const h = (location.hash || '').split('/')[0]; if (h === '#tema-renk') { yukle(); } if (h === '#temalar' || h === '#tema') { destek = null; baglanti(); } };
  addEventListener('hashchange', bak); setTimeout(bak, 300);
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('tema renk ok')
