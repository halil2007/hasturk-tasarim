# Panel › Ürün ekle / düzenle (URUNTUR_PANEL, kullanıcı isteği 30 Kasım 2026; ikas ürün formu gibi):
#  • Yeni üründe önce ürün tipi: Basit ürün · Varyantlı ürün · Paket ürün (kartlarla); seçime göre form değişir
#  • Varyantlı yeni ürün: seçenek başlığı + seçenek satırları (değer, fiyat, eski fiyat, stok, SKU) oluştururken girilir
#  • Paket: paket içeriği açılır, stok içindekilerden hesaplanır
#  • Sol tarafta yapışkan bölüm menüsü: ürün tipi kartı + bölümler; kaydırırken bulunulan bölüm vurgulanır
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'URUNTUR_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = '''<style>/* URUNTUR_PANEL */
#ue .ic.utG{display:grid;grid-template-columns:240px minmax(0,1fr);gap:24px;align-items:start}
#ue .utN{position:sticky;top:0;align-self:start;display:grid;gap:12px}
#ue .utTip{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px}
#ue .utTip small{display:block;color:var(--muted);font-size:12px;font-weight:600;text-transform:none;margin-bottom:6px}
#ue .utTip b{display:flex;align-items:center;gap:8px;font-size:15px}#ue .utTip p{margin:6px 0 0;color:var(--muted);font-size:12.5px;line-height:1.45}
#ue .utTip .ik{width:30px;height:30px;border-radius:9px;display:grid;place-items:center;flex:none}
#ue .utL{background:#fff;border:1px solid var(--line);border-radius:14px;padding:6px}
#ue .utL a{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:9px;color:#334155;text-decoration:none;font-size:13.5px;font-weight:500}
#ue .utL a:hover{background:#f6f7fb}#ue .utL a.on{background:#eef2ff;color:#1d4ed8;font-weight:600}
#ue .utL a i{width:6px;height:6px;border-radius:50%;background:#cbd5e1;flex:none}#ue .utL a.on i{background:#2563eb}
#ue .utS{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
#ue .utK{border:1.5px solid var(--line);border-radius:14px;background:#fff;padding:16px;text-align:left;cursor:pointer;display:grid;gap:6px;font:inherit;color:inherit;transition:border-color .15s,box-shadow .15s}
#ue .utK:hover{border-color:#93c5fd}#ue .utK.on{border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.12)}
#ue .utK b{font-size:15px}#ue .utK span{color:var(--muted);font-size:12.5px;line-height:1.45}#ue .utK em{font-style:normal;font-size:12px;color:#475569}
#ue .utK .ik{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;margin-bottom:4px}
.utIkB{background:#eef2ff;color:#3730a3}.utIkV{background:#ecfdf3;color:#067647}.utIkP{background:#fff4e5;color:#b45309}
#ue .utV table{width:100%}#ue .utV td{padding:4px 3px}#ue .utV .ek{margin-top:8px}
#ue fieldset[hidden]{display:none!important}#ue .utF:has(#utTipFs) label:has(#ueVy){display:none}
@media(max-width:980px){#ue .utTip{display:none}#ue .ic.utG{grid-template-columns:minmax(0,1fr)}#ue .utN{position:static}#ue .utL{display:flex;overflow-x:auto;gap:4px}#ue .utL a{white-space:nowrap}#ue .utS{grid-template-columns:minmax(0,1fr)}}
</style>'''
s = s.replace('</head>', CSS + '</head>', 1)
JS = r"""
// ---------- URUNTUR_PANEL ----------
(function () {
  if (typeof urunDuzenle !== 'function') return;
  const IK = { basit: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 8 12 3 3 8l9 5 9-5Z"/><path d="M3 8v8l9 5 9-5V8"/></svg>', varyant: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>', paket: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 7H4l1 13h14l1-13Z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>' };
  const TIP = { basit: ['Basit ürün', 'Tek fiyat, tek stok. Ör. 1 Ton Solucan Gübresi.', 'utIkB'], varyant: ['Varyantlı ürün', 'Aynı ürünün seçenekleri; her seçeneğin kendi fiyatı ve stoğu. Ör. 1–20 Kg.', 'utIkV'], paket: ['Paket ürün', 'Birden çok ürün tek satırda satılır; stok içindekilerden düşer.', 'utIkP'] };
  const ONERI = ['Paket boyutu', 'Ağırlık', 'Hacim', 'Adet', 'Renk', 'Boyut'];
  const eski = urunDuzenle;
  window.urunDuzenle = urunDuzenle = async function (slug) {
    await eski(slug);
    const w = document.getElementById('ue'), ic = w && w.querySelector('.ic'); if (!ic || ic.classList.contains('utG')) return;
    const $u = (x) => w.querySelector(x), YENI = !slug;
    let tip = $u('tr[data-vi]') ? 'varyant' : ($u('#uePk') && $u('#uePk').checked) ? 'paket' : 'basit';
    const fiyatFs = [...ic.querySelectorAll('fieldset')].find((f) => /Fiyat, stok|Seçenekler: fiyat/.test((f.querySelector('legend') || {}).textContent || ''));
    const paketFs = $u('#uePk') ? $u('#uePk').closest('fieldset') : null;
    // Düzen: sol bölüm menüsü + form
    const govde = document.createElement('div'); govde.className = 'utF'; govde.style.cssText = 'display:grid;gap:16px;min-width:0';
    while (ic.firstChild) govde.appendChild(ic.firstChild);
    const nav = document.createElement('aside'); nav.className = 'utN'; ic.append(nav, govde); ic.classList.add('utG');
    const sayiV = w.querySelectorAll('tr[data-vi]').length;
    const tipKart = () => { const [ad, ac, c] = TIP[tip]; return `<div class="utTip"><small>Ürün tipi</small><b><span class="ik ${c}">${IK[tip]}</span>${ad}${tip === 'varyant' && sayiV ? ' · ' + sayiV + ' seçenek' : ''}</b><p>${ac}</p>${!YENI && tip === 'basit' ? '<p><a href="#" id="utVyGec" style="color:#1d4ed8;font-weight:600">Seçenek ekleyerek varyantlı yap →</a></p>' : ''}</div>`; };
    // Yeni ürün: tip seçimi
    if (YENI) {
      const fs = document.createElement('fieldset'); fs.id = 'utTipFs'; fs.innerHTML = '<legend>Ürün tipi</legend><div class="utS">' + Object.entries(TIP).map(([k, [ad, ac, c]]) => `<button type="button" class="utK${k === tip ? ' on' : ''}" data-tip="${k}"><span class="ik ${c}">${IK[k]}</span><b>${ad}</b><span>${ac}</span></button>`).join('') + '</div>';
      govde.prepend(fs);
      // Varyantlı yeni ürün için seçenek tablosu
      const vfs = document.createElement('fieldset'); vfs.id = 'utVfs'; vfs.className = 'utV'; vfs.hidden = true;
      vfs.innerHTML = `<legend>Seçenekler: fiyat, stok ve kodlar</legend><label>Seçenek başlığı <span class="sy">Müşteri ürün sayfasında bu başlığı görür</span><input id="utVt" list="utVtL" placeholder="Ör. Paket boyutu, Ağırlık, Renk"><datalist id="utVtL">${ONERI.map((x) => `<option value="${x}">`).join('')}</datalist></label>
        <table><thead><tr><th>Seçenek</th><th>Fiyat (TL)</th><th>Eski fiyat</th><th>Stok</th><th>SKU</th><th></th></tr></thead><tbody id="utVb"></tbody></table><button type="button" class="btn ek" id="utVek">+ Seçenek ekle</button><span class="sy">Her satır bir seçenek: ör. 1 Kg, 2 Kg, 5 Kg. Seçenekler kayıttan sonra da düzenlenebilir.</span>`;
      fiyatFs.after(vfs);
      const satir = () => { $u('#utVb').insertAdjacentHTML('beforeend', '<tr><td><input data-v="ad" placeholder="Ör. 1 Kg"></td><td><input data-v="f" inputmode="decimal"></td><td><input data-v="e" inputmode="decimal" placeholder="boş = yok"></td><td><input data-v="s" inputmode="numeric" value="0"></td><td><input data-v="sku"></td><td><button type="button" class="btn" data-vsil title="Satırı sil">×</button></td></tr>'); };
      satir(); satir(); $u('#utVek').onclick = satir; $u('#utVb').onclick = (e) => { const b = e.target.closest('[data-vsil]'); if (b && $u('#utVb').children.length > 1) b.closest('tr').remove(); };
      const uygula = () => { fs.querySelectorAll('.utK').forEach((b) => b.classList.toggle('on', b.dataset.tip === tip)); fiyatFs.hidden = tip === 'varyant'; vfs.hidden = tip !== 'varyant';
        if (paketFs) { paketFs.hidden = tip !== 'paket'; const pk = $u('#uePk'); if (pk && pk.checked !== (tip === 'paket')) { pk.checked = tip === 'paket'; pk.dispatchEvent(new Event('change', { bubbles: true })); } }
        const st = $u('#ueS'); if (st) st.closest('label').hidden = tip === 'paket'; navCiz(); };
      fs.addEventListener('click', (e) => { const b = e.target.closest('[data-tip]'); if (b) { tip = b.dataset.tip; uygula(); } });
      // Varyantlı yeni ürünü kendi gövdesiyle oluştur
      $u('#ueKaydet').addEventListener('click', async (e) => { if (tip !== 'varyant') return; e.stopImmediatePropagation(); e.preventDefault();
        const msj = (t, iyi) => { $u('#ueMsj').innerHTML = `<span style="color:${iyi ? 'var(--g)' : 'var(--red)'}">${t}</span>`; };
        const G = [...w.querySelectorAll('#ueGl img')].map((i) => i.getAttribute('src')).filter(Boolean), ad = $u('#ueAd').value.trim(), kat = ($u('#ueKat') || {}).value, vt = $u('#utVt').value.trim();
        const V = [...$u('#utVb').children].map((tr) => { const g = (k) => tr.querySelector(`[data-v="${k}"]`).value.trim(); return { variant_name: g('ad'), price: +g('f').replace(',', '.'), list_price: g('e') ? +g('e').replace(',', '.') : null, quantity: parseInt(g('s'), 10) || 0, sku: g('sku') }; }).filter((x) => x.variant_name);
        if (ad.length < 3) return msj('Ürün adını yazın'); if (!kat) return msj('Kategori seçin'); if (!G.length) return msj('En az bir görsel ekleyin'); if (!vt) return msj('Seçenek başlığını yazın'); if (V.length < 2) return msj('En az iki seçenek yazın'); if (V.some((x) => !(x.price > 0))) return msj('Her seçeneğe fiyat yazın'); if (new Set(V.map((x) => x.variant_name)).size !== V.length) return msj('Seçenek adları farklı olmalı');
        const b = { name: ad, category: kat, images: G, active: $u('#ueAktif').value === '1', tax_rate: +$u('#ueKdv').value, brand: $u('#ueMarka').value.trim(), variant_type: vt, variants: V.map((x) => { const y = { ...x }; if (y.list_price == null) delete y.list_price; if (!y.sku) delete y.sku; return y; }) };
        if ($u('#ueAck').value.trim()) b.description = $u('#ueAck').value; if ($u('#ueMb').value.trim()) b.meta_title = $u('#ueMb').value.trim(); if ($u('#ueMa').value.trim()) b.meta_description = $u('#ueMa').value.trim();
        $u('#ueKaydet').disabled = true; msj('Oluşturuluyor…', true);
        try { const d = await pApi('/products', { method: 'POST', body: JSON.stringify(b) }); if (window.PL) PL.unshift(d.data); if (window.pDraw) pDraw(); await urunDuzenle(d.data.slug); const m = document.getElementById('ueMsj'); if (m) m.innerHTML = '<span style="color:var(--g)">✓ Varyantlı ürün oluşturuldu.</span>'; }
        catch (er) { msj('Oluşturulamadı: ' + esc(er.message)); $u('#ueKaydet').disabled = false; } }, true);
      setTimeout(uygula, 0);
    }
    // Bölüm menüsü ve kaydırırken vurgu
    function navCiz() { const F = [...govde.querySelectorAll(':scope > fieldset')].filter((f) => !f.hidden);
      F.forEach((f, i) => { if (!f.id) f.id = 'utB' + i; });
      nav.innerHTML = tipKart() + '<nav class="utL">' + F.map((f) => `<a href="#" data-b="${f.id}"><i></i>${esc(((f.querySelector('legend') || {}).firstChild || {}).textContent || '')}</a>`).join('') + '</nav>';
      const g = nav.querySelector('#utVyGec'); if (g) g.onclick = (e) => { e.preventDefault(); const t = $u('#ueVy'); if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.click(); } };
      isaret(); }
    nav.addEventListener('click', (e) => { const a = e.target.closest('[data-b]'); if (!a) return; e.preventDefault(); const f = document.getElementById(a.dataset.b); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    const kap = ic; function isaret() { const F = [...govde.querySelectorAll(':scope > fieldset')].filter((f) => !f.hidden), ust = kap.getBoundingClientRect().top + 40; let on = F[0];
      for (const f of F) if (f.getBoundingClientRect().top <= ust) on = f; nav.querySelectorAll('[data-b]').forEach((a) => a.classList.toggle('on', on && a.dataset.b === on.id)); }
    kap.addEventListener('scroll', isaret, { passive: true });
    navCiz(); new MutationObserver(() => { clearTimeout(kap._t); kap._t = setTimeout(() => { if (nav.querySelectorAll('[data-b]').length !== [...govde.querySelectorAll(':scope > fieldset')].filter((f) => !f.hidden).length) navCiz(); }, 150); }).observe(govde, { childList: true, subtree: false, attributes: true, attributeFilter: ['hidden'] });
  };
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('uruntur ok')
