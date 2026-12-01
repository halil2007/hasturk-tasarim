# Ayarlar › Ürün ve stok: anahtarlar gerçek ayara bağlanır (KV "urun-ayar", /settings/product). İdempotent.
P = 'taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'URUNAYAR_PANEL' in s: print('urunayar zaten'); raise SystemExit
JS = r"""
// URUNAYAR_PANEL: Ayarlar › Ürün ve stok
(function () {
  const el = document.getElementById('ay-urun'); if (!el) return;
  const ESL = [['Stok tükenen ürünü listelerin sonuna al', 'stok_sona'], ['Paket ürünlerde (setlerde) stok içerikten', 'set_stok'], ['Ekim bilgisi kutularını göster', 'ekim_kutu'], ['Uzun açıklamalarda', 'devamini_gor'], ['WhatsApp ile sipariş düğmesi', 'whatsapp'], ['“Hemen al” düğmesi', 'hemen_al'], ['Birlikte iyi gider önerileri', 'birlikte']];
  el.querySelectorAll('.sw').forEach((sw) => { const sp = sw.querySelector('span'), tg = sw.querySelector('button.tg'); if (!sp || !tg) return; const e = ESL.find(([t]) => sp.textContent.trim().startsWith(t)); if (e) { tg.dataset.ua = e[1]; tg.type = 'button'; tg.setAttribute('role', 'switch'); tg.setAttribute('aria-label', sp.firstChild.textContent.trim()); } });
  const sel = [...el.querySelectorAll('label.f')].map((l) => /Stok bitince/.test(l.textContent) && l.querySelector('select')).find(Boolean);
  if (sel) { sel.innerHTML = '<option value="haber">Ürün görünsün, “Gelince haber ver” çıksın</option><option value="gizle">Kategori listelerinde gizlensin (ürün sayfası açık kalır)</option>'; sel.disabled = true; sel.dataset.ua = 'stok_bitince'; }
  const m = document.createElement('p'); m.className = 'kN'; m.id = 'uaM'; m.style.cssText = 'margin:2px 0 0;min-height:18px'; el.querySelector('.ay-h').after(m);
  const yaz = (t, h) => { m.textContent = t; m.style.color = h ? '#b42318' : '#067647'; };
  let A = null;
  const ciz = () => { el.querySelectorAll('button[data-ua]').forEach((b) => { const on = A[b.dataset.ua] !== false; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.disabled = false; }); if (sel) { sel.value = A.stok_bitince || 'haber'; sel.disabled = false; sel.style.background = ''; } };
  const okY = (bt) => { const y = bt && (bt.closest('.sw') || bt.closest('label')); if (!y) return; let k = y.querySelector('.uaOk'); if (!k) { k = document.createElement('small'); k.className = 'uaOk'; k.setAttribute('role', 'status'); if (y.classList.contains('sw')) bt.before(k); else y.appendChild(k); } k.textContent = '✓ Kaydedildi'; clearTimeout(k._t); k._t = setTimeout(() => { k.textContent = ''; }, 2600); };
  const kaydet = async (deg, bt) => { try { const r = await sipApi('/settings/product', 'PUT', { data: deg }); A = r && r.data ? r.data : r; ciz(); okY(bt); yaz('✓ Kaydedildi; sitede bir dakika içinde geçerli.'); } catch (e) { yaz(e.message || 'Kaydedilemedi', true); if (A) ciz(); } };
  el.addEventListener('click', (e) => { const b = e.target.closest('button[data-ua]'); if (!b || !A) return; e.preventDefault(); e.stopImmediatePropagation(); b.disabled = true; kaydet({ [b.dataset.ua]: !b.classList.contains('on') }, b); }, true);
  if (sel) sel.addEventListener('change', () => kaydet({ stok_bitince: sel.value }, sel));
  el.querySelectorAll('button[data-ua]').forEach((b) => { b.disabled = true; });
  let yk = 0; new MutationObserver(() => { if (!el.hidden && !yk) { yk = 1; sipApi('/settings/product', 'GET').then((r) => { A = r && r.data ? r.data : r; ciz(); }).catch((e) => { yk = 0; yaz(e.message || 'Ayarlar okunamadı', true); }); } }).observe(el, { attributes: true, attributeFilter: ['hidden'] });
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('urunayar ok')
