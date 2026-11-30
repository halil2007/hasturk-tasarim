# Panel › Sipariş detayı tam sayfa (#siparis/<no>): sabit başlık, özet şeridi, iki sütun (SIPSAYFA_PANEL)
# Eski yan panele dönmek için bu betiğin değişikliklerini geri almak yeterli (sipDet yine ac() ile çizer).
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'SIPSAYFA_PANEL' in s:
    print('zaten'); raise SystemExit
r = [
 ("  $('#drw').classList.add('wide');\n  ac(`${esc(o.no)} · Tohum Express`, `", "  sdSayfa(o, `"),
 ("if ($('#drw').classList.contains('on')) sipDet(o.no);", "if ($('#drw').classList.contains('on') || /^#siparis\\//.test(location.hash)) sipDet(o.no);"),
 ("function go() { kapat(); const v = (location.hash || '#genel').slice(1);", "function go() { kapat(); const v = (location.hash || '#genel').slice(1).split('/')[0];"),
 ("document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.v === v));", "document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.v === (v === 'siparis' ? 'siparisler' : v)));"),
 ("const BASLIK = { kampanyalar:", "const BASLIK = { siparis: 'Sipariş', kampanyalar:"),
 ("  const ciz = () => { const v = (location.hash || '#genel').slice(1);", "  const ciz = () => { let v = (location.hash || '#genel').slice(1).split('/')[0]; if (v === 'siparis') v = 'siparisler';"),
]
for a, b in r:
    assert s.count(a) == 1, (a[:70], s.count(a))
    s = s.replace(a, b, 1)
a = '<section id="v-kategoriler">'
assert s.count(a) == 1
s = s.replace(a, '<section id="v-siparis"><!-- SIPSAYFA_PANEL --><div id="sdS"></div></section>\n  ' + a, 1)

CSS = """<style>/* SIPSAYFA_PANEL */
#v-siparis{max-width:1280px;margin:0 auto}
.sdH{position:sticky;top:64px;z-index:20;background:var(--bg,#f5f7fb);padding:8px 0 12px;margin:-4px 0 6px;border-bottom:1px solid var(--line)}
.sdH .u{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.sdH .geri{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:#fff;font-weight:600;color:#334155;text-decoration:none}
.sdH h2{margin:0;font-size:22px;letter-spacing:-.01em}.sdH .chip{font-size:12.5px;font-weight:700;padding:4px 10px;border-radius:999px;border:1px solid var(--line);background:#fff;color:#334155}.sdH .chip.g{background:#e8f5ec;border-color:#bfe3c8;color:#15803d}.sdH .chip.y{background:#fff4e5;border-color:#f5d9a8;color:#b54708}.sdH .chip.r{background:#fef3f2;border-color:#fecdca;color:#b42318}.sdH .chip.b{background:#eef2ff;border-color:#c7d2fe;color:#3730a3}
.sdH .sag{margin-left:auto;display:flex;gap:6px;align-items:center}.sdH .sag button{height:36px;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:#fff;font-weight:600;cursor:pointer}.sdH .sag button:disabled{opacity:.4;cursor:default}
.sdH .alt{color:var(--muted);font-size:13px;margin-top:6px}
.sdF{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:14px 0}.sdF div{background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px 14px;min-width:0}.sdF small{display:block;color:var(--muted);font-size:12px}.sdF b{display:block;font-size:17px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sdF .ana{background:#0f172a;border-color:#0f172a;color:#fff}.sdF .ana small{color:#cbd5e1}
.sdC{display:grid;grid-template-columns:minmax(0,1fr) 390px;gap:16px;align-items:start}.sdC>div{display:grid;gap:14px;min-width:0}.sdC .od-c{margin:0!important}
.sdC .sdSag{position:sticky;top:150px}
#v-siparis .od-top{display:none}
@media (max-width:1100px){.sdC{grid-template-columns:minmax(0,1fr)}.sdC .sdSag{position:static}.sdF{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:860px){.sdH{position:static;margin-top:0}.sdH h2{font-size:19px}.sdH .sag{margin-left:0;width:100%}.sdH .sag button{flex:1}.sdF{grid-template-columns:1fr 1fr}.sdF .ana{grid-column:1/-1}}
</style>"""
s = s.replace('</head>', CSS + '</head>', 1)

JS = r"""
// ---------- SIPSAYFA_PANEL: sipariş detayı tam sayfa ----------
let SD_NO = null;
function sdSayfa(o, html) {
  const g = o.ham, no = String(g.order_no), L = (typeof SIPARIS !== 'undefined' ? SIPARIS : []), i = L.findIndex((x) => x.no === o.no), m = MUSTERI[o.m] || {};
  const dCls = { yeni: 'b', odeme_bekleniyor: 'b', hazirlaniyor: 'y', kargoda: 'b', teslim_edildi: 'g', iptal: 'r', iade: 'r' }[g.status] || '';
  const ps = g.payment_method === 'card' ? (g.payment_status === 'odendi' ? ['g', 'Ödeme alındı'] : g.payment_status === 'iade' ? ['r', 'İade edildi'] : g.payment_status === 'iptal' ? ['r', 'Ödeme iptal'] : ['y', 'Ödeme bekleniyor'])
    : (g.status === 'odeme_bekleniyor' ? ['y', 'Havale/EFT bekleniyor'] : ['g', 'Ödeme alındı']);
  const kargo = g.shipment ? esc(g.shipment.carrier || '') + (g.shipment.tracking_number ? ' · ' + esc(g.shipment.tracking_number) : '') : g.kargonomi ? 'Kargonomi · ' + esc(g.kargonomi.durum_ad || g.kargonomi.durum || '') : 'Henüz yok';
  const ode = g.payment_method === 'card' ? 'Kart' + (g.card_payment && g.card_payment.card ? ' · ' + esc(String(g.card_payment.card).slice(-4)) : '') + ' · Tek çekim' : g.payment_method === 'cash_on_delivery' ? 'Kapıda ödeme' : g.payment_method === 'cash' ? 'Nakit / POS' : 'Havale/EFT';
  $('#sdS').innerHTML = `<div class="sdH"><div class="u"><a class="geri" href="#siparisler">← Siparişler</a><h2>Sipariş #${esc(no)}</h2><span class="chip ${dCls}">${esc(g.status === 'odeme_bekleniyor' ? 'Yeni' : (DAD[g.status] || g.status))}</span><span class="chip ${ps[0]}">${ps[1]}</span>${(g.tags || []).map((t) => `<span class="chip">${esc(t)}</span>`).join('')}
      <span class="sag"><button type="button" ${i > 0 ? '' : 'disabled'} onclick="sipKomsu('${esc(o.no)}',-1)">← Önceki</button><button type="button" ${i >= 0 && i < L.length - 1 ? '' : 'disabled'} onclick="sipKomsu('${esc(o.no)}',1)">Sonraki →</button></span></div>
      <div class="alt">${esc(new Date(g.created_at).toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' }))} · ${g.channel === 'web' || !g.channel ? 'Online mağaza' : esc(g.channel)} · ${g.invoice && g.invoice.type === 'corporate' ? 'Kurumsal fatura' : 'Bireysel fatura'}</div></div>
    <div class="sdF"><div class="ana"><small>Toplam</small><b>${tl(g.total, 2)}</b></div><div><small>Ödeme</small><b>${ode}</b></div><div><small>Kargo</small><b>${kargo}</b></div><div><small>Müşteri</small><b>${esc(m.ad || g.customer.name || '')}</b></div><div><small>Müşterinin</small><b>${o.sira || 1}. siparişi</b></div></div>
    <div class="sdC"><div class="sdSol"></div><div class="sdSag"></div></div><div id="sdTmp" hidden>${html}</div>`;
  const sol = $('#sdS .sdSol'), sag = $('#sdS .sdSag');
  const SOL = /^(Sipariş işlemleri|📦|Alıcı|Müşteri notu|Müşteri|Zaman çizelgesi)/;
  [...document.querySelectorAll('#sdTmp .od-c')].forEach((c) => { const t = ((c.querySelector('h4') || {}).textContent || '').trim(); (SOL.test(t) ? sol : sag).appendChild(c); });
  // Sağ sütun sırası: Ürünler (özet) → ödeme → fatura → dönüşüm → etiketler
  const sira = ['Ürünler', '💳', 'Fatura', 'Dönüşüm', 'Etiketler']; [...sag.children].sort((a, b) => { const x = (e) => { const t = (e.querySelector('h4') || {}).textContent || ''; const k = sira.findIndex((y) => t.trim().startsWith(y)); return k < 0 ? 99 : k; }; return x(a) - x(b); }).forEach((c) => sag.appendChild(c));
  const zc = [...sol.children].find((c) => /^Zaman/.test((c.querySelector('h4') || {}).textContent || '')); if (zc) sol.appendChild(zc);
  $('#sdTmp').remove(); SD_NO = no;
  if (location.hash !== '#siparis/' + no) { history.pushState(null, '', '#siparis/' + no); go(); }
  scrollTo(0, 0);
}
addEventListener('hashchange', () => { const m = location.hash.match(/^#siparis\/(\d+)$/); if (m && m[1] !== SD_NO) sipDet('#' + m[1]); });
setTimeout(() => { const m = location.hash.match(/^#siparis\/(\d+)$/); if (m) sipDet('#' + m[1]); }, 300);
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('sipariş sayfa ok')
