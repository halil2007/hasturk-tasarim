# Panel › Siparişler: gerçek sipariş ayrıntısı ve işlemler (durum, kargo bilgisi, fatura bağlantısı, not) API ile (SIPARIS_ISLEM)
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'SIPARIS_ISLEM' in s: print('zaten'); raise SystemExit
JS = r"""
// ---------- SIPARIS_ISLEM: gerçek siparişte işlemler ----------
(function () {
  const DA = [['yeni', 'Yeni'], ['odeme_bekleniyor', 'Ödeme bekleniyor'], ['hazirlaniyor', 'Hazırlanıyor'], ['kargoda', 'Kargoda'], ['teslim_edildi', 'Teslim edildi'], ['iptal', 'İptal'], ['iade', 'İade']];
  const DM = { yeni: 'yeni', odeme_bekleniyor: 'yeni', hazirlaniyor: 'haz', kargoda: 'kar', teslim_edildi: 'tes', iptal: 'ipt', iade: 'ipt' };
  const para = (n) => (n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
  const bul = (no) => SIPARIS.find((o) => o.no === no || o.no === '#' + String(no).replace('#', ''));
  const api = async (no, b) => { const r = await fetch('/api/v1/orders/' + no, { method: 'PATCH', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.hata || ('HTTP ' + r.status)); return d.data; };
  const guncelle = (o, g) => { o.ham = g; o.dur = DM[g.status] || 'yeni'; o.kar = (g.shipment && g.shipment.carrier) || ''; const L = window.GERCEK.siparisler, i = L.findIndex((x) => x.order_no === g.order_no); if (i >= 0) L[i] = g; try { oDraw(); } catch (e) {} try { gDraw(); } catch (e) {} try { $('#bdYeni').textContent = $('#sYeni').textContent = SIPARIS.filter((x) => x.dur === 'yeni').length; } catch (e) {} };
  window.sipIsle = async (no, b, dugme) => { const o = bul(no); if (!o) return; if (dugme) { dugme.disabled = true; dugme.textContent = 'Kaydediliyor…'; } try { guncelle(o, await api(o.ham.order_no, b)); if (document.getElementById('drw').classList.contains('on')) sipDet(o.no); } catch (e) { alert('Kaydedilemedi: ' + e.message); if (dugme) { dugme.disabled = false; dugme.textContent = 'Tekrar dene'; } } };
  window.sipDet = function (no) {
    const o = bul(no); if (!o || !o.ham) return; const g = o.ham, a = g.shipping_address || {}, f = g.invoice || {}, fa = f.address || {};
    const adres = (x) => [x.name, x.address, x.neighbourhood, [x.district, x.city].filter(Boolean).join(' / '), x.postal_code, x.phone].filter(Boolean).map(esc).join('<br>');
    const fiDur = DA.find((d) => d[0] === g.status);
    const h = `<div style="display:grid;gap:14px">
     <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="st-b ${o.dur}">${fiDur ? fiDur[1] : g.status}</span><small style="color:var(--muted)">${new Date(g.created_at).toLocaleString('tr-TR')}</small><small style="color:var(--muted)">· ${g.payment_method === 'card' ? 'Kart' : 'Havale / EFT'}</small></div>
     ${g.status === 'odeme_bekleniyor' ? `<div style="background:#fff7e6;border:1px solid #fde2b3;border-radius:10px;padding:10px 12px;font-size:13.5px">Havale/EFT bekleniyor. Ödeme hesaba geçince “Ödeme alındı, hazırla” deyin.</div>` : ''}
     <div style="display:flex;gap:8px;flex-wrap:wrap">
      ${['yeni', 'odeme_bekleniyor'].includes(g.status) ? `<button class="btn pri" onclick="sipIsle('${o.no}',{status:'hazirlaniyor'},this)">${g.status === 'odeme_bekleniyor' ? 'Ödeme alındı, hazırla' : 'İşleme al (Hazırlanıyor)'}</button>` : ''}
      ${g.status === 'kargoda' ? `<button class="btn pri" onclick="sipIsle('${o.no}',{status:'teslim_edildi'},this)">Teslim edildi</button>` : ''}
      ${!['iptal', 'iade', 'teslim_edildi'].includes(g.status) ? `<button class="btn" onclick="if(confirm('Sipariş iptal edilsin mi? Ürünler stoğa geri eklenir.'))sipIsle('${o.no}',{status:'iptal'},this)">Siparişi iptal et</button>` : ''}
     </div>
     <div class="card" style="padding:12px 14px"><b style="display:block;margin-bottom:8px">Ürünler</b><table class="t"><tr><th>Ürün</th><th>SKU / Barkod</th><th class="num">Adet</th><th class="num">Tutar</th></tr>${g.items.map((x) => `<tr><td>${esc(x.product_name)}${x.variant_name && !String(x.product_name).includes(x.variant_name) ? ' – ' + esc(x.variant_name) : ''}${x.cancelled_quantity ? `<br><small style="color:var(--red)">${x.cancelled_quantity} iptal</small>` : ''}</td><td><small>${esc(x.sku || '—')}<br>${esc(x.barcode || '')}</small></td><td class="num">${x.quantity}</td><td class="num">${para(x.line_total)}</td></tr>`).join('')}
      <tr><td colspan="3">Ara toplam</td><td class="num">${para(g.subtotal)}</td></tr><tr><td colspan="3">Kargo</td><td class="num">${g.shipping_fee ? para(g.shipping_fee) : 'Ücretsiz'}</td></tr><tr><td colspan="3"><b>Toplam</b></td><td class="num"><b>${para(g.total)}</b></td></tr></table></div>
     <div class="card" style="padding:12px 14px;display:grid;grid-template-columns:1fr 1fr;gap:12px;font-size:14px"><div><b>Müşteri</b><br>${esc(g.customer.name)}<br>${esc(g.customer.phone || '')}<br>${esc(g.customer.email || '')}</div><div><b>Teslimat adresi</b><br>${adres(a)}</div>
      <div><b>Fatura</b><br>${f.type === 'corporate' ? `Kurumsal: ${esc(f.company || '')}<br>VKN ${esc(f.tax_number || '')} · ${esc(f.tax_office || '')}` : `Bireysel: ${esc(f.name || '')}${f.national_id ? '<br>TCKN ' + esc(f.national_id) : ''}`}<br>${adres(fa)}</div><div><b>Not</b><br>${esc(g.note || '—')}</div></div>
     <div class="card" style="padding:12px 14px;display:grid;gap:8px"><b>Kargo bilgisi</b>${g.shipment ? `<div style="font-size:14px">${esc(g.shipment.carrier)} · <b>${esc(g.shipment.tracking_number)}</b>${g.shipment.tracking_url ? ` · <a href="${esc(g.shipment.tracking_url)}" target="_blank" rel="noopener">Takip ↗</a>` : ''}</div>` : ''}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><select id="skF"><option>Yurtiçi Kargo</option><option>Aras Kargo</option><option>MNG Kargo</option><option>PTT Kargo</option><option>Sürat Kargo</option><option>HepsiJet</option><option>Kolay Gelsin</option><option>DHL</option><option>UPS</option></select><input id="skN" placeholder="Takip numarası"></div>
      <input id="skU" placeholder="Takip bağlantısı (isteğe bağlı, https://…)"><button class="btn pri" onclick="const n=document.getElementById('skN').value.trim();if(!n){alert('Takip numarası girin');return;}sipIsle('${o.no}',{shipment:{carrier:document.getElementById('skF').value,tracking_number:n,tracking_url:document.getElementById('skU').value.trim()}},this)">Kargo bilgisini kaydet (durum: Kargoda)</button></div>
     <div class="card" style="padding:12px 14px;display:grid;gap:8px"><b>Fatura bağlantısı</b><input id="sfU" placeholder="https://… (e-arşiv / e-fatura bağlantısı)" value="${esc(f.url || '')}"><button class="btn" onclick="sipIsle('${o.no}',{invoice_url:document.getElementById('sfU').value.trim()},this)">Kaydet</button></div>
     <div class="card" style="padding:12px 14px;display:grid;gap:8px"><b>Durumu elle değiştir</b><div style="display:flex;gap:8px"><select id="sdS" style="flex:1">${DA.map(([k, l]) => `<option value="${k}" ${k === g.status ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn" onclick="sipIsle('${o.no}',{status:document.getElementById('sdS').value},this)">Kaydet</button></div>
      <div style="display:flex;gap:8px"><input id="snT" placeholder="İç not ekle (müşteri görmez)" style="flex:1"><button class="btn" onclick="const t=document.getElementById('snT').value.trim();if(t)sipIsle('${o.no}',{note:t},this)">Ekle</button></div></div>
     <div class="card" style="padding:12px 14px"><b>Geçmiş</b><div style="font-size:13px;color:var(--muted);margin-top:6px">${(g.history || []).slice().reverse().map((x) => `<div style="padding:4px 0;border-bottom:1px solid var(--line)">${new Date(x.at).toLocaleString('tr-TR')} · ${esc(x.message)}</div>`).join('')}</div></div>
    </div>`;
    ac('Sipariş ' + esc(o.no), h); document.getElementById('drw').classList.add('wide');
  };
  // Liste ve özet kartındaki hızlı düğmeler
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button.act'); if (!b) return;
    const tr = b.closest('tr[data-o]'), kart = b.closest('#gDet'); const no = tr ? tr.dataset.o : kart ? (kart.querySelector('h3, b') || {}).textContent : null;
    const t = b.textContent.trim();
    if (t === 'İşleme al') { e.stopImmediatePropagation(); e.preventDefault(); const o = bul(tr ? no : (String(no).match(/#?\d+/) || [])[0]); if (o) sipIsle(o.no, { status: 'hazirlaniyor' }, b); }
    else if (t === 'Kargo bilgisi' || t === 'Ayrıntı') { e.stopImmediatePropagation(); const o = bul(tr ? no : (String(no).match(/#?\d+/) || [])[0]); if (o) sipDet(o.no); }
  }, true);
})();
"""
i = s.rindex('</script>')
s = s[:i] + JS + s[i:]
s = s.replace('''<button class="act gh" onclick="sipDet('${o.no}')">İşleme al</button>''', '''<button class="act gh">İşleme al</button>''')
open(P, 'w').write(s); print('siparis işlem ok')
