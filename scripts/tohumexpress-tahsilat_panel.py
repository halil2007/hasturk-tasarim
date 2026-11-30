# Panel › Siparişler › Özel tahsilat (TAHSILAT_PANEL): siparişe bağlı olmadan serbest tutarla kartla çekim.
# Tutar zorunlu; açıklama, ad soyad, telefon, e-posta isteğe bağlı. Kartla tahsil et (bankanın 3D sayfası yeni sekmede) ya da linki gönder.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TAHSILAT_PANEL' in s:
    print('zaten'); raise SystemExit
SEC = '''  <section id="v-ozel-tahsilat"><!-- TAHSILAT_PANEL --><div class="top"><h1>Özel tahsilat</h1></div>
   <p class="pzNot">Siparişe bağlı olmayan serbest tutarlı kart çekimi. Yalnız tutar zorunludur; açıklama, ad soyad, telefon ve e-posta isteğe bağlıdır. “Kartla tahsil et” bankanın 3D Secure sayfasını yeni sekmede açar: kart bilgisi orada girilir, onay SMS’i kart sahibinin telefonuna gider. Linki müşteriye SMS, e-posta ya da WhatsApp ile de gönderebilirsiniz. Tek çekimdir. İade ve iptal banka sanal POS panelinden yapılır.</p>
   <div class="thG"><div class="card kK"><h3>Yeni tahsilat</h3>
    <label class="f">Tutar (₺)<input id="thT" class="kIn thTut" inputmode="decimal" placeholder="0,00" autocomplete="off"></label>
    <label class="f">Açıklama <small class="kN">(isteğe bağlı)</small><textarea id="thA" class="kIn" rows="2" maxlength="500" placeholder="Ör. 12 adet fide, kapora, eksik ödeme…"></textarea></label>
    <div class="two"><label class="f">Ad soyad <small class="kN">(isteğe bağlı)</small><input id="thAd" class="kIn" maxlength="120"></label><label class="f">Telefon <small class="kN">(isteğe bağlı)</small><input id="thTel" class="kIn" inputmode="tel" placeholder="5XX XXX XX XX"></label></div>
    <label class="f">E-posta <small class="kN">(isteğe bağlı)</small><input id="thE" class="kIn" type="email" maxlength="160"></label>
    <div class="thB"><button class="btn pri" type="button" data-th="ac">Kartla tahsil et</button><button class="btn" type="button" data-th="kopya">Link oluştur ve kopyala</button><button class="btn" type="button" data-th="sms">SMS ile gönder</button><button class="btn" type="button" data-th="eposta">E-postayla gönder</button><button class="btn" type="button" data-th="wa">WhatsApp</button></div>
    <div id="thM" class="kMsj"></div><div class="thU" id="thU" hidden></div></div>
   <div class="card" style="padding:0"><div class="thUst"><h3>Tahsilatlar</h3><select id="thF" class="kIn" style="width:auto"><option value="">Tümü</option><option value="bekliyor">Ödeme bekliyor</option><option value="odendi">Ödendi</option><option value="kontrol">Kontrol gerekli</option><option value="iptal">Kapatıldı</option></select></div><div style="overflow-x:auto"><table class="t k2T" id="thL"></table></div></div></div></section>
'''
a = '  <section id="v-musteri-gruplari">'
assert s.count(a) == 1
s = s.replace(a, SEC + a, 1)
s = s.replace("const BASLIK = {", "const BASLIK = { 'ozel-tahsilat': 'Özel tahsilat',", 1)
s = s.replace('</head>', '<style>/* TAHSILAT_PANEL */.thG .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}.thG .kIn{width:100%;box-sizing:border-box}.thG textarea.kIn{min-height:64px;height:64px}.thD{white-space:nowrap}.thG{display:grid;grid-template-columns:minmax(0,420px) minmax(0,1fr);gap:16px;align-items:start}@media(max-width:980px){.thG{grid-template-columns:1fr}}.thTut{font-size:24px!important;font-weight:700;height:52px!important;font-variant-numeric:tabular-nums}.thB{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px}.thB .btn{justify-content:center}.thB .pri{grid-column:1/-1}.thU{margin-top:10px;font-size:12px;word-break:break-all;background:#fff;border:1px dashed #cbd5e1;border-radius:8px;padding:6px 8px}.thUst{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-bottom:1px solid var(--line)}.thUst h3{margin:0;font-size:15px}.thD{display:inline-block;border-radius:999px;padding:2px 9px;font-size:12px;font-weight:600}.thD.bekliyor{background:#fff7e6;color:#b54708}.thD.odendi{background:#ecfdf3;color:#067647}.thD.kontrol{background:#fef3f2;color:#b42318}.thD.iptal{background:#f2f4f7;color:#475467}#thL td{vertical-align:middle}#thL .ac{font-size:12px;color:var(--muted);max-width:260px;white-space:normal}#thL button{font-size:12.5px;padding:4px 9px}</style></head>', 1)
JS = r"""
// ---------- TAHSILAT_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('thT')) return;
  const tl = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' }), D = { bekliyor: 'Ödeme bekliyor', odendi: 'Ödendi', kontrol: 'Kontrol gerekli', iptal: 'Kapatıldı' };
  let L = [];
  const yaz = (t, h) => { $e('thM').innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  const ciz = () => { const f = $e('thF').value, X = L.filter((x) => !f || x.durum === f);
    $e('thL').innerHTML = '<thead><tr><th>No</th><th>Tarih</th><th>Kişi / açıklama</th><th style="text-align:right">Tutar</th><th>Durum</th><th></th></tr></thead><tbody>' + (X.length ? X.map((x) => `<tr><td>#${x.id}</td><td>${new Date(x.t).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })}</td><td><b>${esc(x.ad || '—')}</b>${x.tel ? ' · ' + esc(x.tel) : ''}<div class="ac">${esc(x.aciklama || '')}${x.odeme_bilgi && x.odeme_bilgi.kart ? ' · Kart ' + esc(x.odeme_bilgi.kart) + ' · onay ' + esc(x.odeme_bilgi.onay || '-') : ''}</div></td><td style="text-align:right;font-weight:700">${tl(x.tutar)}</td><td><span class="thD ${x.durum}">${D[x.durum] || x.durum}</span></td><td><div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end">${x.durum === 'bekliyor' ? `<button class="btn" type="button" data-k="${x.id}">Linki kopyala</button> <button class="btn" type="button" data-ac="${x.id}">Tahsil et</button> <button class="btn" type="button" data-ip="${x.id}">Kapat</button>` : x.durum === 'kontrol' ? `<button class="btn" type="button" data-od="${x.id}">Ödendi işaretle</button>` : ''}</div></td></tr>`).join('') : '<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:26px">Henüz tahsilat yok.</td></tr>') + '</tbody>'; };
  const yukle = async () => { const r = await sipApi('/collections'); L = Array.isArray(r) ? r : (r.data || r); ciz(); };
  const al = () => ({ tutar: $e('thT').value, aciklama: $e('thA').value, ad: $e('thAd').value, tel: $e('thTel').value, eposta: $e('thE').value });
  const temizle = () => { ['thT', 'thA', 'thAd', 'thTel', 'thE'].forEach((i) => { $e(i).value = ''; }); };
  document.querySelector('#v-ozel-tahsilat .thB').onclick = async (e) => { const b = e.target.closest('[data-th]'); if (!b || b.disabled) return; const t = b.dataset.th; yaz('');
    const v = al(); if (!(parseFloat(String(v.tutar).replace(/\./g, '').replace(',', '.')) >= 1)) { $e('thT').focus(); return yaz('Tutarı yazın.', true); }
    if (t === 'sms' && !v.tel) { $e('thTel').focus(); return yaz('SMS için telefon numarası yazın.', true); } if (t === 'eposta' && !v.eposta) { $e('thE').focus(); return yaz('E-posta adresi yazın.', true); }
    const pen = t === 'ac' ? window.open('', '_blank') : null; b.disabled = true;
    try { const r = await sipApi('/collections', 'POST', { ...v, gonder: ['sms', 'eposta'].includes(t) ? t : null }); const x = r.data || r, url = x.url; $e('thU').hidden = false; $e('thU').textContent = '#' + x.id + ' · ' + tl(x.tutar) + ' · ' + url;
      if (t === 'ac') { if (pen) pen.location = url; msj = 'Bankanın ödeme sayfası yeni sekmede açıldı.'; }
      else if (t === 'kopya') { try { await navigator.clipboard.writeText(url); } catch (x2) {} var msj = '✓ Link oluşturuldu ve kopyalandı.'; }
      else if (t === 'wa') { const tel = String(v.tel || '').replace(/\D/g, '').replace(/^0/, ''); window.open('https://wa.me/' + (tel ? '90' + tel.slice(-10) : '') + '?text=' + encodeURIComponent(tl(x.tutar) + ' tutarındaki ödemenizi kartla yapabilirsiniz: ' + url), '_blank'); msj = 'WhatsApp açıldı.'; }
      else msj = x.uyari ? 'Tahsilat oluşturuldu ama gönderilemedi: ' + x.uyari : '✓ Link ' + (t === 'sms' ? 'SMS' : 'e-posta') + ' ile gönderildi.';
      yaz(msj, !!x.uyari); temizle(); yukle(); }
    catch (x) { if (pen) pen.close(); yaz(x.message, true); } b.disabled = false; };
  $e('thF').onchange = ciz;
  $e('thL').onclick = async (e) => { const b = e.target.closest('button'); if (!b) return; const x = L.find((y) => String(y.id) === (b.dataset.k || b.dataset.ac || b.dataset.ip || b.dataset.od)); if (!x) return;
    if (b.dataset.k) { try { await navigator.clipboard.writeText(x.url); } catch (y) {} b.textContent = '✓ Kopyalandı'; return; }
    if (b.dataset.ac) { window.open(x.url, '_blank'); return; }
    if (!b.dataset.on) { b.dataset.on = 1; b.textContent = b.dataset.ip ? 'Kapatılsın mı?' : 'Emin misiniz?'; return; }
    try { await sipApi('/collections/' + x.id + '/' + (b.dataset.ip ? 'cancel' : 'paid'), 'POST', {}); yukle(); } catch (y) { yaz(y.message, true); } };
  const bak = () => { if (location.hash === '#ozel-tahsilat') yukle().catch((x) => yaz(x.message, true)); }; addEventListener('hashchange', bak); setTimeout(bak, 300);
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('tahsilat ok')
