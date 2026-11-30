# Panel › Sipariş detayı (ODEMELINK_PANEL): ödeme bekleyen siparişte "Ödeme al" kartı:
# kartla tahsil et (ödeme sayfasını bu bilgisayarda açar; kart bankanın 3D sayfasında girilir), linki e-posta / SMS / WhatsApp ile gönder, kopyala.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'ODEMELINK_PANEL' in s:
    print('zaten'); raise SystemExit
CSS = """<style>/* ODEMELINK_PANEL */.olK{border:1px solid #bfdbfe;background:#f5f9ff;border-radius:14px;padding:14px 16px;margin-bottom:14px}.olK h3{margin:0 0 4px;font-size:15px}.olK p{margin:0 0 10px;color:var(--muted);font-size:13px;line-height:1.45}.olK .b{display:grid;grid-template-columns:1fr 1fr;gap:8px}.olK .b .btn{justify-content:center}.olK .b .pri{grid-column:1/-1}.olK .u{margin-top:10px;font-size:12px;word-break:break-all;background:#fff;border:1px dashed #cbd5e1;border-radius:8px;padding:6px 8px}</style>"""
s = s.replace('</head>', CSS + '</head>', 1)
JS = r"""
// ---------- ODEMELINK_PANEL ----------
(function () {
  const w = document.getElementById('sdS'); if (!w) return;
  const ekle = () => { const m = location.hash.match(/^#siparis\/(\d+)/); if (!m) return; const sag = w.querySelector('.sdSag'); if (!sag || sag.querySelector('.olK')) return;
    const o = ((window.GERCEK && GERCEK.siparisler) || []).find((x) => String(x.order_no) === m[1]); if (!o || o.status !== 'odeme_bekleniyor') return;
    const tl = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' }), no = m[1];
    sag.insertAdjacentHTML('afterbegin', `<div class="olK"><h3>Ödeme al · ${tl(o.total)}</h3><p>Kartla tahsilat ya da müşteriye ödeme linki. Kart bilgisi bankanın 3D Secure sayfasında girilir; onay SMS’i kart sahibinin telefonuna gider. Ödeme doğrulanınca sipariş “ödendi” olur.</p>
      <div class="b"><button class="btn pri" type="button" data-ol="ac">Kartla tahsil et</button><button class="btn" type="button" data-ol="eposta"${o.customer && o.customer.email ? '' : ' disabled title="E-posta yok"'}>E-postayla gönder</button><button class="btn" type="button" data-ol="sms"${o.customer && o.customer.phone ? '' : ' disabled'}>SMS ile gönder</button><button class="btn" type="button" data-ol="wa">WhatsApp</button><button class="btn" type="button" data-ol="kopya">Linki kopyala</button></div><div class="olM kMsj"></div><div class="u" hidden></div></div>`);
    const k = sag.querySelector('.olK'), msj = (t, h) => { k.querySelector('.olM').innerHTML = `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>`; };
    k.onclick = async (e) => { const b = e.target.closest('[data-ol]'); if (!b || b.disabled) return; const t = b.dataset.ol; const pen = t === 'ac' ? window.open('', '_blank') : null; b.disabled = true;
      try { const r = await sipApi('/orders/' + no + '/payment-link', 'POST', { gonder: ['eposta', 'sms'].includes(t) ? t : t === 'kopya' ? 'kopya' : null }); const u = k.querySelector('.u'); u.hidden = false; u.textContent = r.url;
        if (t === 'ac') { if (pen) pen.location = r.url; else location.href = r.url; msj('Ödeme sayfası yeni sekmede açıldı.'); }
        else if (t === 'wa') { const tel = String((o.customer || {}).phone || '').replace(/\D/g, '').replace(/^0/, ''); window.open('https://wa.me/' + (tel ? '90' + tel.slice(-10) : '') + '?text=' + encodeURIComponent('#' + no + ' numaralı siparişinizin ödemesini kartla yapabilirsiniz: ' + r.url), '_blank'); msj('WhatsApp açıldı.'); }
        else if (t === 'kopya') { try { await navigator.clipboard.writeText(r.url); } catch (x) {} msj('✓ Link kopyalandı.'); }
        else msj('✓ Ödeme linki ' + r.gonderildi + ' ile gönderildi.'); }
      catch (x) { if (pen) pen.close(); msj(x.message, true); } b.disabled = false; }; };
  new MutationObserver(() => setTimeout(ekle, 0)).observe(w, { childList: true, subtree: true }); addEventListener('hashchange', () => setTimeout(ekle, 300));
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('odemelink ok')
