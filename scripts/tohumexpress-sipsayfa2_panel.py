# Panel › Sipariş sayfası 2 (SIPSAYFA2): ürünler ana alanda tam genişlik tablo (20-30 kalem rahat okunur),
# sağda sipariş özeti; paket kartı ürünleri tekrar listelemez. Yan menü grupları tıklayınca açılıp kapanır.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'SIPSAYFA2' in s:
    print('zaten'); raise SystemExit
r = [
 # Ürünler kartı → tablo
 ("""    <div class="od-c"><h4>Ürünler <span class="r">${g.items.reduce((t, x) => t + x.quantity, 0)} adet</span></h4>
     ${g.items.map((x, j) => `<div class="od-it"><img src="${URUN[o.urun[j]] ? IMG(URUN[o.urun[j]][5]) : ''}" alt=""><div><b>${esc(x.product_name)}</b><small>${esc(x.sku || '')}${x.barcode ? ' · ' + esc(x.barcode) : ''}${x.cancelled_quantity ? ' · <span style="color:var(--red)">' + x.cancelled_quantity + ' iptal</span>' : ''}</small></div><div class="pr">${x.quantity} × ${tl(x.unit_price, 2)}<small>${tl(x.line_total, 2)}</small></div></div>`).join('')}""",
  """    <div class="od-c sdUr"><h4>Ürünler <span class="r">${g.items.length} kalem · ${g.items.reduce((t, x) => t + x.quantity, 0)} adet</span></h4>
     <div class="sdTb"><table><thead><tr><th>Ürün</th><th>Adet</th><th>Birim fiyat</th><th>Toplam</th></tr></thead><tbody>${g.items.map((x, j) => `<tr${x.cancelled_quantity >= x.quantity ? ' class="ipt"' : ''}><td><div class="u"><img src="${URUN[o.urun[j]] ? IMG(URUN[o.urun[j]][5]) : ''}" alt="" loading="lazy"><div><b>${esc(x.product_name)}</b>${x.variant_name ? `<em>${esc(x.variant_name)}</em>` : ''}<small>${esc(x.sku || '')}${x.barcode ? ' · ' + esc(x.barcode) : ''}${x.cancelled_quantity ? ' · <span style="color:var(--red)">' + x.cancelled_quantity + ' iptal</span>' : ''}${x.returned_quantity ? ' · <span style="color:var(--red)">' + x.returned_quantity + ' iade</span>' : ''}</small></div></div></td><td>${x.quantity}</td><td>${tl(x.unit_price, 2)}</td><td><b>${tl(x.line_total, 2)}</b></td></tr>`).join('')}</tbody></table></div>"""),
 ("""     <dl class="kv" style="grid-template-columns:1fr auto;border-top:1px solid var(--line);padding-top:10px"><dt>Ara toplam</dt><dd>${tl(g.subtotal, 2)}</dd><dt>Kargo</dt><dd>${g.shipping_fee ? tl(g.shipping_fee, 2) : 'Ücretsiz'}</dd><dt><b>Toplam</b></dt><dd><b>${tl(g.total, 2)}</b></dd></dl></div>""", "</div>"),
 # Paket kartı ürünleri tekrar listelemesin (tablo ana alanda)
 ("""     ${g.items.map((x, j) => `<div class="od-it" style="grid-template-columns:44px minmax(0,1fr) auto"><img src="${URUN[o.urun[j]] ? IMG(URUN[o.urun[j]][5]) : ''}" alt="" style="width:44px;height:44px"><div><b style="font-size:13.5px">${esc(x.product_name)}</b></div><b>×${x.quantity}</b></div>`).join('')}""",
  """     <p style="margin:0 0 6px;font-size:13px;color:var(--muted)">${g.items.reduce((t, x) => t + x.quantity, 0)} adet ürün bu pakette (liste yukarıdaki Ürünler tablosunda).</p>"""),
 # Menü: grup başlığı yalnız aç/kapa yapar; bulunulan sayfanın grubu yalnız sayfa değişince açılır
 ("""    G.forEach((g) => { const icinde = !!g.querySelector(`a[data-v="${v}"]`); if (icinde && !acik.includes(g.dataset.g)) acik.push(g.dataset.g); g.classList.toggle('etkin', icinde); g.classList.toggle('acik', acik.includes(g.dataset.g)); }); };
  G.forEach((g) => g.querySelector('.nh').addEventListener('click', () => {
    const k = g.dataset.g, v = (location.hash || '#genel').slice(1), icinde = !!g.querySelector(`a[data-v="${v}"]`);
    if (acik.includes(k) && icinde) acik = acik.filter((x) => x !== k); // açık ve içindeyse kapanır
    else { if (!acik.includes(k)) acik.push(k); if (!icinde) location.hash = g.querySelector('.nc a').getAttribute('href'); } // değilse açılır ve ilk sayfasına gider
    sakla(); ciz(); }));
  addEventListener('hashchange', ciz); ciz();""",
  """    G.forEach((g) => { const icinde = !!g.querySelector(`a[data-v="${v}"]`); if (ac && icinde && !acik.includes(g.dataset.g)) acik.push(g.dataset.g); g.classList.toggle('etkin', icinde); g.classList.toggle('acik', acik.includes(g.dataset.g)); }); };
  G.forEach((g) => g.querySelector('.nh').addEventListener('click', (e) => { e.preventDefault(); /* SIPSAYFA2: yalnız aç / kapa */
    const k = g.dataset.g; acik = acik.includes(k) ? acik.filter((x) => x !== k) : [...acik, k]; sakla(); ciz(false); }));
  addEventListener('hashchange', () => ciz(true)); ciz(true);"""),
 ("  const ciz = () => { let v = (location.hash || '#genel').slice(1).split('/')[0]; if (v === 'siparis') v = 'siparisler';\n    G.forEach",
  "  const ciz = (ac) => { let v = (location.hash || '#genel').slice(1).split('/')[0]; if (v === 'siparis') v = 'siparisler';\n    G.forEach"),
 # sayfa yerleşimi: ürünler sol sütunun başında; sağda sipariş özeti
 ("  const SOL = /^(Sipariş işlemleri|📦|Alıcı|Müşteri notu|Müşteri|Zaman çizelgesi)/;",
  "  const SOL = /^(Ürünler|Sipariş işlemleri|📦|Alıcı|Müşteri notu|Müşteri|Zaman çizelgesi)/;"),
 ("  const zc = [...sol.children].find((c) => /^Zaman/.test((c.querySelector('h4') || {}).textContent || '')); if (zc) sol.appendChild(zc);",
  """  const zc = [...sol.children].find((c) => /^Zaman/.test((c.querySelector('h4') || {}).textContent || '')); if (zc) sol.appendChild(zc);
  const ur = sol.querySelector('.sdUr'); if (ur) sol.prepend(ur);
  const ind = (+g.discount || 0), kdv = g.items.reduce((t, x) => t + (x.tax_rate ? x.line_total - x.line_total / (1 + x.tax_rate / 100) : 0), 0);
  sag.insertAdjacentHTML('afterbegin', `<div class="od-c sdOz"><h4>Sipariş özeti</h4><div class="z">${esc(new Date(g.created_at).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' }))}<br><span>🌐 ${g.channel === 'web' || !g.channel ? location.hostname.replace(/^www\\./, '') : esc(g.channel)}</span></div>
    <dl><dt>Ara toplam</dt><dd>${tl(g.subtotal, 2)}</dd>${ind ? `<dt>İndirim${g.coupon_code ? ' (' + esc(g.coupon_code) + ')' : ''}</dt><dd style="color:#15803d">−${tl(ind, 2)}</dd>` : ''}<dt>Kargo</dt><dd>${g.shipping_fee ? tl(g.shipping_fee, 2) : 'Ücretsiz'}</dd>${kdv ? `<dt>Dahil KDV</dt><dd>${tl(kdv, 2)}</dd>` : ''}<dt class="t">Toplam</dt><dd class="t">${tl(g.total, 2)}</dd></dl></div>`);"""),
]
for a, b in r:
    assert s.count(a) == 1, (a[:90], s.count(a))
    s = s.replace(a, b, 1)
CSS = """<style>/* SIPSAYFA2 */
.sdUr .sdTb{overflow-x:auto;margin:0 -16px}.sdUr table{width:100%;border-collapse:collapse;font-size:13.5px}.sdUr th{background:#f8fafc;text-align:left;font-weight:600;color:#475569;padding:9px 12px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);white-space:nowrap}
.sdUr td{padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:middle;white-space:nowrap}.sdUr td:first-child{white-space:normal;min-width:260px}.sdUr th:first-child,.sdUr td:first-child{padding-left:16px}.sdUr th:last-child,.sdUr td:last-child{text-align:right;padding-right:16px}
.sdUr .u{display:flex;gap:10px;align-items:center}.sdUr .u img{width:42px;height:42px;border-radius:8px;object-fit:cover;border:1px solid var(--line);flex:none;background:#f8fafc}.sdUr .u b{display:block;font-weight:600}.sdUr .u em{display:block;font-style:normal;color:#2563eb;font-size:12.5px}.sdUr .u small{display:block;color:var(--muted);font-size:12px}
.sdUr tr.ipt td{opacity:.5;text-decoration:line-through}.sdUr tbody tr:last-child td{border-bottom:0}
.sdOz .z{font-size:13.5px;margin-bottom:10px}.sdOz .z span{color:var(--muted)}.sdOz dl{display:grid;grid-template-columns:1fr auto;gap:8px 12px;margin:0;font-size:14px}.sdOz dt{color:var(--muted)}.sdOz dd{margin:0;text-align:right}.sdOz .t{border-top:1px solid var(--line);padding-top:10px;font-weight:700;color:#0f172a;font-size:15.5px}
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)
open(P, 'w', encoding='utf-8').write(s); print('sipsayfa2 ok')
