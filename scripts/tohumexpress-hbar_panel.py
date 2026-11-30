# Panel üst çubuğu (HBAR_PANEL): Yenile, Yardım, Bildirimler düğmeleri gerçek işlevli.
#  • Yenile: verileri sunucudan yeniden yükler (sayfa aynı yerde kalır)
#  • Yardım: bu sayfanın açıklaması (varsa), kısayollar ve hızlı bağlantılar
#  • Bildirimler: yeni ve ödeme bekleyen siparişler, okunmamış mesajlar, onay bekleyen yorumlar, azalan stok; kırmızı nokta yalnız bekleyen iş varsa ve sayıyla
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'HBAR_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = '''<style>/* HBAR_PANEL */
.hbP{position:fixed;z-index:1200;width:min(380px,calc(100vw - 24px));background:#fff;border:1px solid var(--line);border-radius:16px;box-shadow:0 18px 50px -12px rgba(15,23,42,.28);padding:6px 0;max-height:min(70vh,560px);overflow:auto}
.hbP[hidden]{display:none}.hbP h4{margin:0;padding:12px 16px 8px;font-size:14px}.hbP .bos{padding:18px 16px 22px;color:var(--muted);font-size:13.5px}
.hbP a.it{display:flex;gap:12px;align-items:center;padding:10px 16px;color:inherit;text-decoration:none;font-size:13.5px;line-height:1.35}.hbP a.it:hover{background:#f6f7fb}
.hbP a.it i{flex:none;width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-style:normal;font-weight:700;font-size:13px;background:#eef2ff;color:#3730a3}
.hbP a.it i.o{background:#fff4e5;color:#b45309}.hbP a.it i.r{background:#fef2f2;color:#b42318}.hbP a.it i.g{background:#ecfdf3;color:#067647}
.hbP a.it b{display:block;font-weight:600}.hbP a.it small{color:var(--muted)}
.hbP .ys{padding:4px 16px 12px;font-size:13.5px;line-height:1.55;color:#334155;border-bottom:1px solid var(--line);margin-bottom:6px}
.hbP kbd{font:600 11.5px ui-monospace,Menlo,monospace;border:1px solid var(--line);border-bottom-width:2px;border-radius:5px;padding:1px 6px;background:#f8fafc}
.hbP .ks{display:flex;justify-content:space-between;padding:6px 16px;font-size:13px}
.hbar .ib i.hbS{position:absolute;top:2px;right:0;min-width:17px;height:17px;border-radius:9px;background:#dc2626;color:#fff;font:700 10.5px/17px system-ui;text-align:center;padding:0 4px;font-style:normal}
.hbar .ib.don svg{animation:hbD .7s linear infinite}@keyframes hbD{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.hbar .ib.don svg{animation:none;opacity:.5}}
</style>'''
s = s.replace('</head>', CSS + '</head>', 1)
JS = r"""
// ---------- HBAR_PANEL ----------
(function () {
  const hb = document.querySelector('.hbar'); if (!hb) return;
  const B = (t) => hb.querySelector('.ib[title="' + t + '"]'), by = B('Yenile'), bh = B('Yardım'), bn = B('Bildirimler'); if (!by || !bh || !bn) return;
  bn.style.position = 'relative'; const nokta = bn.querySelector('i'); if (nokta) nokta.remove();
  const pan = document.createElement('div'); pan.className = 'hbP'; pan.hidden = true; pan.setAttribute('role', 'dialog'); document.body.appendChild(pan); let kim = null;
  const ac = (btn, html) => { if (!pan.hidden && kim === btn) { pan.hidden = true; kim = null; return; } pan.innerHTML = html; const r = btn.getBoundingClientRect(); pan.style.top = Math.round(r.bottom + 8) + 'px'; pan.style.right = Math.max(12, Math.round(innerWidth - r.right - 4)) + 'px'; pan.hidden = false; kim = btn; };
  document.addEventListener('click', (e) => { if (!pan.hidden && !pan.contains(e.target) && !e.target.closest('.hbar .ib')) { pan.hidden = true; kim = null; } });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pan.hidden) { pan.hidden = true; kim = null; } });
  addEventListener('hashchange', () => { pan.hidden = true; kim = null; });
  pan.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) { pan.hidden = true; kim = null; } });
  // Yenile
  by.addEventListener('click', () => { by.classList.add('don'); by.disabled = true; try { sessionStorage.setItem('pnYenileY', String(scrollY)); } catch (e) {} setTimeout(() => location.reload(), 150); });
  try { const y = +sessionStorage.getItem('pnYenileY'); if (y) { sessionStorage.removeItem('pnYenileY'); addEventListener('load', () => setTimeout(() => scrollTo(0, y), 400)); } } catch (e) {}
  // Yardım
  bh.addEventListener('click', () => { const sec = document.querySelector('.views > section.on'), y = (sec && sec.dataset.yardim) || '', bas = (document.getElementById('pTitle') || {}).textContent || 'Bu sayfa';
    ac(bh, `<h4>${esc(bas)}</h4>${y ? `<div class="ys">${y}</div>` : '<div class="ys">Bu sayfanın ayrı bir açıklaması yok. Alanların yanındaki <b>?</b> işaretleri ayrıntı verir.</div>'}
      <h4>Kısayollar</h4><div class="ks"><span>Ürünlerde arama</span><kbd>/</kbd></div><div class="ks"><span>Ürünlerde filtre</span><kbd>F</kbd></div><div class="ks"><span>Açık pencereyi kapat</span><kbd>Esc</kbd></div>
      <h4>Hızlı geçiş</h4><a class="it" href="#siparisler"><i>S</i><span><b>Siparişler</b><small>Yeni ve hazırlanacak siparişler</small></span></a><a class="it" href="#urunler"><i class="g">Ü</i><span><b>Ürünler</b><small>Fiyat, stok, ürün ekleme</small></span></a><a class="it" href="#ayarlar"><i class="o">A</i><span><b>Ayarlar</b><small>Mağaza, kargo, ödeme, e-posta, SMS</small></span></a>`); });
  // Bildirimler
  let BL = [];
  const topla = async () => { const L = []; const S = (window.GERCEK && GERCEK.siparisler) || [], gun = Date.now() - 864e5;
    const yeni = S.filter((o) => o.status === 'yeni' || o.status === 'odendi'), ob = S.filter((o) => o.status === 'odeme_bekleniyor'), son = S.filter((o) => Date.parse(o.created_at) > gun);
    if (yeni.length) L.push(['#siparisler', '', yeni.length, 'Hazırlanacak sipariş', son.length ? 'Son 24 saatte ' + son.length + ' sipariş' : 'İşleme almayı bekliyor']);
    if (ob.length) L.push(['#siparisler', 'o', ob.length, 'Ödeme bekleyen sipariş', 'Havale/EFT ya da kart ödemesi tamamlanmadı']);
    const [m, y, st] = await Promise.all([sipApi('/messages', 'GET').catch(() => null), sipApi('/reviews', 'GET').catch(() => null), sipApi('/automations/low-stock', 'GET').catch(() => null)]);
    const mL = Array.isArray(m) ? m : (m && m.mesajlar) || []; const ok = mL.filter((x) => !x.okundu); if (ok.length) L.push(['#musteriler', 'g', ok.length, 'Okunmamış mesaj', 'İletişim formundan']);
    const yL = Array.isArray(y) ? y : (y && (y.yorumlar || y.liste)) || []; const yb = yL.filter((x) => x.durum === 'bekliyor'); if (yb.length) L.push(['#yorumlar', '', yb.length, 'Onay bekleyen yorum', 'Yayınlanmadan önce onayınız gerekir']);
    const sL = st && (st.urunler || st.liste || (Array.isArray(st) ? st : null)); if (sL && sL.length) L.push(['#stok-tahmini', 'r', sL.length, 'Azalan ya da tükenen ürün', 'Stok eşiğinin altında']);
    BL = L; const n = L.reduce((t, x) => t + x[2], 0); let r = bn.querySelector('.hbS'); if (n) { if (!r) { r = document.createElement('i'); r.className = 'hbS'; bn.appendChild(r); } r.textContent = n > 99 ? '99+' : n; bn.setAttribute('aria-label', 'Bildirimler: ' + n); } else if (r) r.remove(); };
  bn.addEventListener('click', async () => { if (!BL.length) await topla().catch(() => {});
    ac(bn, '<h4>Bildirimler</h4>' + (BL.length ? BL.map(([h, c, n, b, a]) => `<a class="it" href="${h}"><i class="${c}">${n > 99 ? '99+' : n}</i><span><b>${esc(b)}</b><small>${esc(a)}</small></span></a>`).join('') : '<div class="bos">Bekleyen iş yok. Yeni sipariş, mesaj ya da yorum gelince burada görünür.</div>')); });
  setTimeout(() => topla().catch(() => {}), 2500); setInterval(() => topla().catch(() => {}), 120000);
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('hbar ok')
