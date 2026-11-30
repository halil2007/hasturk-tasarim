# Sipariş detayı ve listede dropshipping işareti (DROPISARET_PANEL): tedarikçiye iletilen siparişte üstte "Tedarikçide" rozeti,
# detayda "Tedarikçi gönderimi" kartı (tedarikçi, ürünler, durum, tedarikçinin açıp açmadığı, takip no, geri al); listede küçük rozet.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'DROPISARET_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = """<style>/* DROPISARET_PANEL */
.dsR{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:600;line-height:18px;padding:0 8px;border-radius:999px;background:#f5f3ff;color:#6d28d9;border:1px solid #ddd6fe;white-space:nowrap;vertical-align:1px}
.od-top .dsR,.sdH .dsR{margin-left:8px;align-self:center}
tr[data-o] .dsR{margin-left:6px}
.dsK .dsT{border:1px solid var(--line);border-radius:10px;padding:12px;margin-top:10px}
.dsK .dsT:first-of-type{margin-top:0}
.dsK .dsB{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.dsK .dsB b{font-size:14px}
.dsK ul{margin:8px 0;padding-left:18px;font-size:13px;color:#334155}
.dsK dl{display:grid;grid-template-columns:120px 1fr;gap:4px 10px;margin:0;font-size:13px}
.dsK dt{color:var(--muted)}.dsK dd{margin:0}
.dsK .dsA{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
.dsK .dsA .btn{height:32px;font-size:13px}
.dsK .dsU{color:#b54708;font-size:12.5px;margin-top:6px}
</style></head>"""
s = s.replace('</head>', CSS, 1)
JS = r"""
// ---------- DROPISARET_PANEL ----------
(function () {
  let TD = null; const tdAd = async () => { if (TD) return TD; try { TD = Object.fromEntries(((await sipApi('/suppliers', 'GET')) || []).map((t) => [t.id, t.ad])); } catch (e) { TD = {}; } return TD; };
  const tr = (x) => (x ? new Date(x).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : '');
  const DUR = { bekliyor: ['y', 'Tedarikçi gönderecek'], kargoda: ['g', 'Tedarikçi kargoladı'] };
  const kart = async (o) => {
    const g = o.ham, D = g.dropship; if (!D || !Object.keys(D).length) return;
    const h2 = document.querySelector('.sdH .u h2'), top = h2 ? h2.parentElement : document.querySelector('.od-top'); if (top && !top.querySelector('.dsR')) (h2 || top.querySelector('.st-b')) && (h2 || top.querySelector('.st-b')).insertAdjacentHTML('afterend', '<span class="dsR" title="Bu siparişin ürünleri (tümü ya da bir kısmı) tedarikçi tarafından gönderilir">🏭 Tedarikçide</span>');
    const pk = [...document.querySelectorAll('.od-c h4')].find((h) => /Paket 1/.test(h.textContent)); if (!pk || document.getElementById('dsK')) return;
    const A = await tdAd(), L = g.items || [];
    const html = Object.entries(D).map(([tid, t]) => { const [c, y] = DUR[t.durum] || ['y', t.durum]; const ur = L.filter((x) => (t.satirlar || []).includes(x.line_id));
      const gec = t.durum === 'bekliyor' && Date.now() - Date.parse(t.t) > 48 * 3600e3;
      return `<div class="dsT"><div class="dsB"><b>${esc(A[tid] || tid)}</b><span class="k2D ${c === 'g' ? 'a' : 'pl'}">${y}</span></div>
        <ul>${ur.map((x) => `<li>${esc(x.product_name)}${x.variant_name ? ' – ' + esc(x.variant_name) : ''} × ${x.quantity}</li>`).join('') || '<li>Ürün satırı yok</li>'}</ul>
        <dl><dt>İletildi</dt><dd>${tr(t.t)}</dd><dt>Tedarikçi açtı</dt><dd>${t.acildi ? tr(t.acildi) : 'Henüz açmadı'}</dd><dt>Kargo</dt><dd>${t.takip ? esc(t.takip.firma || 'Kargo') + ' · ' + esc(t.takip.no) : 'Takip numarası bekleniyor'}</dd></dl>
        ${gec ? '<div class="dsU">48 saatten uzun süredir gönderilmedi; tedarikçiyle iletişime geçin.</div>' : ''}
        ${t.durum === 'bekliyor' ? `<div class="dsA"><button class="btn" type="button" data-dsg="${esc(tid)}">Tedarikçiden geri al</button></div>` : ''}</div>`; }).join('');
    pk.parentElement.insertAdjacentHTML('beforebegin', `<div class="od-c dsK" id="dsK"><h4>🏭 Tedarikçi gönderimi (dropshipping)</h4>${html}<p style="margin:10px 0 0;font-size:12.5px;color:var(--muted)">Bu ürünleri siz kargolamayın; tedarikçi gönderir. Takip numarasını tedarikçi girince müşteriye kargo bildirimi gider.</p></div>`);
    document.getElementById('dsK').addEventListener('click', async (e) => { const b = e.target.closest('[data-dsg]'); if (!b) return;
      if (!b.dataset.on) { b.dataset.on = 1; b.textContent = 'Emin misiniz? Ürünleri siz göndereceksiniz — tekrar basın'; return; }
      b.disabled = true; try { await sipApi('/apps/dropship/forward', 'POST', { no: g.order_no, tid: b.dataset.dsg, geri: true }); sipYenile(o, await sipApi('/orders/' + g.order_no, 'GET')); sipDet(o.no); } catch (x) { b.disabled = false; b.textContent = x.message; } });
  };
  const eski = sipDetEk; sipDetEk = async function (o) { const r = await eski(o); try { await kart(o); } catch (e) {} return r; };
  // Listede rozet
  const isaretle = () => { document.querySelectorAll('tr[data-o]:not([data-ds])').forEach((r) => { r.dataset.ds = 1; const o = typeof sipBul === 'function' ? sipBul(r.dataset.o) : null;
    if (o && o.ham && o.ham.dropship && Object.keys(o.ham.dropship).length) { const td = r.querySelector('td'); if (td) td.insertAdjacentHTML('beforeend', '<span class="dsR" title="Tedarikçi gönderir">🏭 Tedarikçi</span>'); } }); };
  new MutationObserver(() => { clearTimeout(isaretle.z); isaretle.z = setTimeout(isaretle, 120); }).observe(document.body, { childList: true, subtree: true });
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('dropisaret ok')
