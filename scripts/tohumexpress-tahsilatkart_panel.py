# Siparişler › Özel tahsilat (TAHSILATKART_PANEL): "Kartla tahsil et" kart bilgilerini panelde ister (kart sahibi, numara, SKT, CVV).
# Kart verisi sunucumuza gelmez: tarayıcıdan doğrudan bankanın 3D Pay adresine gönderilir; 3D Secure şifresi bankanın ekranında girilir (yeni sekme).
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'TAHSILATKART_PANEL' in s:
    print('zaten'); raise SystemExit
a = '<div id="thM" class="kMsj"></div><div class="thU" id="thU" hidden></div></div>'
assert s.count(a) == 1
s = s.replace(a, '''<div class="thKart" id="thKart" hidden><!-- TAHSILATKART_PANEL --><div class="thKb"><b>Kart bilgileri</b><button type="button" class="btn" id="thKv">Vazgeç</button></div>
     <label class="f">Kart üzerindeki ad soyad<input id="thKad" class="kIn" autocomplete="off" maxlength="50"></label>
     <label class="f">Kart numarası<input id="thKno" class="kIn thKno" inputmode="numeric" autocomplete="off" maxlength="23" placeholder="0000 0000 0000 0000"></label>
     <div class="two"><label class="f">Son kullanma<input id="thKsk" class="kIn" inputmode="numeric" maxlength="5" placeholder="AA/YY" autocomplete="off"></label><label class="f">CVV<input id="thKcv" class="kIn" inputmode="numeric" maxlength="4" placeholder="•••" autocomplete="off"></label></div>
     <button type="button" class="btn pri thCek" id="thKgo">Çek</button><small class="kN">Kart bilgileri kaydedilmez; doğrudan bankaya iletilir. Bankanın 3D Secure ekranı yeni sekmede açılır, kart sahibinin telefonuna gelen şifre orada girilir. Tek çekim.</small></div>
    <div id="thM" class="kMsj"></div><div class="thU" id="thU" hidden></div></div>''', 1)
s = s.replace('</head>', '<style>/* TAHSILATKART_PANEL */.thKart{margin-top:12px;border:1px solid #bfdbfe;background:#f5f9ff;border-radius:14px;padding:14px;display:grid;gap:8px}.thKart[hidden]{display:none}.thKb{display:flex;justify-content:space-between;align-items:center}.thKb b{font-size:15px}.thKno{font-size:17px!important;letter-spacing:.06em;font-variant-numeric:tabular-nums}.thCek{height:48px;font-size:16px;justify-content:center}</style></head>', 1)
JS = r"""
// ---------- TAHSILATKART_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('thKart')) return;
  const tl = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' }), tut = () => parseFloat(String($e('thT').value).replace(/\./g, '').replace(',', '.')) || 0;
  const yaz = (t, h) => { $e('thM').innerHTML = t ? `<span style="color:${h ? 'var(--red)' : 'var(--g)'}">${esc(t)}</span>` : ''; };
  const kur = () => { $e('thKgo').textContent = tut() >= 1 ? tl(tut()) + ' çek' : 'Çek'; };
  $e('thT').addEventListener('input', kur);
  $e('thKno').oninput = (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 '); };
  $e('thKsk').oninput = (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; };
  $e('thKv').onclick = () => { $e('thKart').hidden = true; ['thKad', 'thKno', 'thKsk', 'thKcv'].forEach((i) => { $e(i).value = ''; }); };
  // "Kartla tahsil et": bankanın ortak sayfasına göndermek yerine kart formu açılır
  const ac = document.querySelector('#v-ozel-tahsilat [data-th="ac"]');
  ac.addEventListener('click', (e) => { e.stopImmediatePropagation(); e.preventDefault(); if (!(tut() >= 1)) { $e('thT').focus(); return yaz('Önce tutarı yazın.', true); } yaz(''); $e('thKart').hidden = false; kur(); $e('thKad').focus(); }, true);
  const luhn = (n) => { let t = 0, c = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (c) { d *= 2; if (d > 9) d -= 9; } t += d; c = !c; } return t % 10 === 0; };
  $e('thKgo').onclick = async () => { const no = $e('thKno').value.replace(/\D/g, ''), sk = $e('thKsk').value.replace(/\D/g, ''), cv = $e('thKcv').value.replace(/\D/g, ''), ad = $e('thKad').value.trim(), ay = +sk.slice(0, 2), yl = +sk.slice(2), n = new Date(), yy = n.getFullYear() % 100;
    let h = ''; if (!(tut() >= 1)) h = 'Tutarı yazın.'; else if (ad.length < 3) h = 'Kart üzerindeki adı yazın.'; else if (no.length < 15 || !luhn(no)) h = 'Kart numarasını kontrol edin.'; else if (sk.length !== 4 || ay < 1 || ay > 12 || yl < yy || (yl === yy && ay < n.getMonth() + 1)) h = 'Son kullanma tarihini AA/YY yazın.'; else if (cv.length < 3) h = 'CVV yazın.';
    if (h) return yaz(h, true);
    const pen = window.open('', '_blank'); if (!pen) return yaz('Tarayıcı yeni sekmeyi engelledi; bu site için açılır pencerelere izin verin.', true);
    pen.document.write('<p style="font:16px system-ui;padding:30px">Bankaya bağlanılıyor…</p>');
    const b = $e('thKgo'); b.disabled = true; b.textContent = 'Bankaya gönderiliyor…';
    try { const x = await sipApi('/collections', 'POST', { tutar: $e('thT').value, aciklama: $e('thA').value, ad: $e('thAd').value, tel: $e('thTel').value, eposta: $e('thE').value });
      const m = String(x.url).match(/\/tahsil\/(\d+)\/([a-f0-9]+)/); const r = await fetch('/api/tahsilat/baslat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: +m[1], t: m[2], pay: true }) }).then((q) => q.json());
      if (!r.gateway) throw new Error(r.hata || 'Ödeme başlatılamadı');
      const f = pen.document.createElement('form'); f.method = 'POST'; f.action = r.gateway; const ek = (k, v) => { const i = pen.document.createElement('input'); i.type = 'hidden'; i.name = k; i.value = v; f.appendChild(i); };
      Object.keys(r.inputs).forEach((k) => ek(k, r.inputs[k])); ek('CardHolderName', ad.slice(0, 50)); ek('Pan', no); ek('Expiry', sk); ek('Cvv2', cv); pen.document.body.appendChild(f); f.submit();
      $e('thKv').click(); ['thT', 'thA', 'thAd', 'thTel', 'thE'].forEach((i) => { $e(i).value = ''; });
      yaz('#' + x.id + ' · bankanın 3D ekranı yeni sekmede açıldı. Onaydan sonra liste güncellenir.'); }
    catch (er) { try { pen.close(); } catch (y) {} yaz(er.message, true); }
    b.disabled = false; kur(); };
  addEventListener('focus', () => { if (location.hash === '#ozel-tahsilat') window.dispatchEvent(new HashChangeEvent('hashchange')); });
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('tahsilatkart ok')
