# Terk edilen sepet: Dönüşüm detayları (TERKDONUSUM_PANEL) — siparişteki gibi kaynak (kampanya/yönlendirme/doğrudan), cihaz, oturum süresi;
# "Oturum detaylarını göster" ile yönlendiren, başlangıç sayfası, UTM ve gezilen sayfalar
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TERKDONUSUM_PANEL' in s:
    print('zaten'); raise SystemExit
a = '<dt class="t">Toplam</dt><dd class="t">${tlx(t.toplam)}</dd></dl></div>'
assert s.count(a) == 1
s = s.replace(a, a + """<div class="card od-c"><h4>Dönüşüm detayları</h4>${t.oturum ? `<div class="dnB"><div>Cihaz<b>${esc(t.oturum.cihaz || '—')}</b></div><div>Oturum süresi<b>${sdSure(t.oturum.sure)}</b></div></div><div class="dnS"><i></i><div>Sepet <b>${sdKaynak(t.oturum)}</b> ile oluşturulmuştur.<br><small style="color:var(--muted)">${esc(new Date(t.ilk).toLocaleDateString('tr-TR', { dateStyle: 'long' }))}</small></div></div><button type="button" class="dnA" onclick="terkOturum()">Oturum detaylarını göster</button>` : '<small style="color:var(--muted)">Bu sepet için oturum bilgisi yok (1 Aralık 2026 sonrası sepetlerde görünür).</small>'}</div>""")
a = "  const terkAc = async (sid) => {"
assert s.count(a) == 1
s = s.replace(a, """  // TERKDONUSUM_PANEL: oturum ayrıntıları penceresi (sipariş detayındakiyle aynı görünüm)
  window.terkOturum = () => { const s0 = TZ && TZ.oturum; if (!s0) return; let m = document.getElementById('otOn');
    if (!m) { document.body.insertAdjacentHTML('beforeend', '<div id="otOn"><div class="k"><div class="h"><b>Sepet oturum ayrıntıları</b><button type="button" aria-label="Kapat">×</button></div><div class="b"></div></div></div>'); m = document.getElementById('otOn'); m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('.h button')) m.classList.remove('on'); }); }
    const h = m.querySelector('.h b'); if (h) h.textContent = 'Sepet oturum ayrıntıları'; const u = s0.utm || {}, S = s0.sayfalar || [], b0 = (S[0] || {}).t || 0;
    m.querySelector('.b').innerHTML = `<div class="s">🧭 Sepet <b>${sdKaynak(s0)}</b> ile oluşturulmuştur.<br>🌐 Yönlendiren: ${s0.ref ? `<a href="${esc(guvUrl(s0.ref))}" target="_blank" rel="noopener">${esc(s0.ref)}</a>` : '—'}<br>🖥 Cihaz: ${esc(s0.cihaz || '')} - ${esc(s0.os || '')} - ${esc(s0.tarayici || '')}<br>⏳ Oturum süresi: ${sdSure(s0.sure)}<br>🔗 Başlangıç sayfası: ${s0.ilk ? `<a href="${esc(guvUrl(s0.ilk))}" target="_blank" rel="noopener">${esc(s0.ilk)}</a>` : '—'}</div>
      <b>UTM bilgileri</b><div style="color:var(--muted);margin-bottom:12px">${Object.keys(u).length ? Object.entries(u).map(([k, v]) => `utm_${esc(k)}: <b style="color:#0f172a">${esc(v)}</b>`).join('<br>') : 'UTM bilgisi bulunamadı.'}</div>
      <b>Gezilen sayfalar (${S.length})</b><ol>${S.map((x) => `<li>${esc(x.u)} <span style="color:var(--muted)">+${sdSure(Math.round((x.t - b0) / 1000))}</span></li>`).join('')}</ol>`;
    m.classList.add('on'); };
""" + a)
a = "  const u = s.utm || {}, b0 = (s.sayfalar[0] || {}).t || 0;"
assert s.count(a) == 1
s = s.replace(a, "  { const h = m.querySelector('.h b'); if (h) h.textContent = 'Sipariş oturum ayrıntıları'; } // TERKDONUSUM_PANEL ortak pencere\n" + a)
open(P, 'w', encoding='utf-8').write(s); print('terkdonusum ok')
