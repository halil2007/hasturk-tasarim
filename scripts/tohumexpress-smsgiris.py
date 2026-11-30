# Giriş sayfası (SMS_GIRIS): "E-posta ile / SMS ile" giriş, üyelikte "E-posta adresi veya cep telefonu" → Devam et; telefonla SMS kodu doğrulanır.
# SMS yalnız NetGSM ayarlıysa görünür (/api/uye/sms-durum).
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-giris.html'
s = open(P, encoding='utf-8').read()
if 'SMS_GIRIS' in s:
    print('zaten'); raise SystemExit
CSS = '<style>/* SMS_GIRIS */.gyol{display:flex;gap:6px;margin:0 0 18px}.gyol[hidden]{display:none}.gyol button{flex:1;height:40px;border:1.5px solid var(--line,#e3e9e1);border-radius:10px;background:#fff;font-weight:600;font-size:14px;color:var(--muted);cursor:pointer}.gyol button.on{border-color:var(--g);color:var(--g-dd);background:#f3f8f2}.otpK{letter-spacing:.5em;font-size:22px!important;text-align:center;font-variant-numeric:tabular-nums}.otpA{display:flex;justify-content:space-between;gap:10px;margin:-4px 0 16px;font-size:14px}.otpA .lnk:disabled{color:var(--muted);cursor:default}.gi .bilgi{background:#f3f8f2;border:1px solid #d6e6d3;border-radius:10px;padding:10px 12px;font-size:14px;margin:0 0 14px;color:#24462c}</style>'
s = s.replace('</head>', CSS + '</head>', 1)
a = '<p class="s">E-posta adresiniz ve şifrenizle giriş yapın.</p>\n   <form id="gForm"'
assert s.count(a) == 1
s = s.replace(a, '''<p class="s" id="gAlt">E-posta adresiniz ve şifrenizle giriş yapın.</p>
   <div class="gyol" id="gYol" hidden><button type="button" class="on" data-y="e">E-posta ile giriş</button><button type="button" data-y="s">SMS ile giriş</button></div>
   <form id="gsForm" novalidate hidden><label>Cep telefonu<input id="gsTel" inputmode="tel" placeholder="5XX XXX XX XX" autocomplete="tel"></label>
    <div id="gsKodW" hidden><p class="bilgi" id="gsBilgi"></p><label>Doğrulama kodu<input id="gsKod" class="otpK" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••"></label>
    <div class="otpA"><button type="button" class="lnk" id="gsDeg">Numarayı değiştir</button><button type="button" class="lnk" id="gsTekrar" disabled>Kodu tekrar gönder</button></div></div>
    <p class="hata" id="gsHata" hidden></p><button class="go" id="gsGo">Kod gönder</button></form>
   <form id="gForm"''', 1)
a = '<form id="uForm" novalidate><label>Ad soyad'
assert s.count(a) == 1
s = s.replace(a, '''<form id="u1Form" novalidate><label>E-posta adresi veya cep telefonu<input id="u1" autocomplete="username" placeholder="ornek@eposta.com ya da 5XX XXX XX XX"></label><p class="hata" id="u1Hata" hidden></p><button class="go" id="u1Go">Devam et</button></form>
   <form id="u2Form" novalidate hidden><p class="bilgi" id="u2Bilgi"></p><label>Doğrulama kodu<input id="u2Kod" class="otpK" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="••••••"></label>
    <div class="otpA"><button type="button" class="lnk" id="u2Deg">Geri dön</button><button type="button" class="lnk" id="u2Tekrar" disabled>Kodu tekrar gönder</button></div><p class="hata" id="u2Hata" hidden></p><button class="go" id="u2Go">Doğrula</button></form>
   <form id="uForm" novalidate hidden><label>Ad soyad''', 1)
a = '<label>Şifre<input type="password" id="uSifre" placeholder="En az 8 karakter" autocomplete="new-password" required></label>'
assert s.count(a) == 1
s = s.replace(a, '<label><span id="uSifreE">Şifre</span><input type="password" id="uSifre" placeholder="En az 8 karakter" autocomplete="new-password" required></label>', 1)
a = "    if ($('uSifre').value.length < 8) return hata('uHata', 'Şifre en az 8 karakter olmalı.');"
assert s.count(a) == 1
s = s.replace(a, "    if ($('uSifre').value.length < 8 && !(window.teTelJeton && !$('uSifre').value)) return hata('uHata', 'Şifre en az 8 karakter olmalı.');", 1)
a = "await istek('kayit', { ad: $('uAd').value, eposta: $('uMail').value, tel: $('uTel').value, sifre: $('uSifre').value, kvkk: true, bulten: $('uBulten').checked });"
assert s.count(a) == 1
s = s.replace(a, "await istek('kayit', { ad: $('uAd').value, eposta: $('uMail').value, tel: $('uTel').value, sifre: $('uSifre').value, kvkk: true, bulten: $('uBulten').checked, tel_jeton: window.teTelJeton || undefined });", 1)
JS = r'''<script>/* SMS_GIRIS_JS */
(function () {
  const $ = (x) => document.getElementById(x), q = new URLSearchParams(location.search), don = /^\/(?!\/)[\w\-\/?=&%.#]*$/.test(q.get('don') || '') ? q.get('don') : '/hesabim';
  const hata = (id, m) => { const e = $(id); e.textContent = m; e.hidden = !m; };
  const istek = async (yol, b) => { const r = await fetch('/api/uye/' + yol, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); const d = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(d.hata || 'Bir sorun oluştu, tekrar deneyin.'); e.d = d; throw e; } return d; };
  const normT = (t) => { let d = String(t || '').replace(/\D/g, ''); if (d.startsWith('90') && d.length === 12) d = d.slice(2); if (d.startsWith('0') && d.length === 11) d = d.slice(1); return /^5\d{9}$/.test(d) ? d : ''; };
  const goster = (t) => t.slice(0, 3) + ' ' + t.slice(3, 6) + ' ' + t.slice(6, 8) + ' ' + t.slice(8);
  const geri = (btn) => { let n = 60; btn.disabled = true; const f = () => { btn.textContent = n > 0 ? 'Kodu tekrar gönder (' + n + ')' : 'Kodu tekrar gönder'; if (n-- > 0) setTimeout(f, 1000); else btn.disabled = false; }; f(); };
  const sekme = (t) => { ['giris', 'uye', 'sifre', 'yeni'].forEach((k) => $('f-' + k).hidden = k !== t); document.querySelectorAll('.gtabs button').forEach((x) => x.classList.toggle('on', x.dataset.t === t)); };
  let SMS = false;
  fetch('/api/uye/sms-durum').then((r) => r.json()).then((d) => { SMS = !!(d.data && d.data.acik); $('gYol').hidden = !SMS; $('u1').placeholder = SMS ? 'ornek@eposta.com ya da 5XX XXX XX XX' : 'ornek@eposta.com'; }).catch(() => {});
  // ---- giriş: e-posta / SMS
  const yol = (y) => { $('gYol').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.y === y)); $('gForm').hidden = y === 's'; $('gsForm').hidden = y !== 's';
    $('gAlt').textContent = y === 's' ? 'Cep telefonunuza gelen tek kullanımlık kodla giriş yapın.' : 'E-posta adresiniz ve şifrenizle giriş yapın.'; if (y === 's') setTimeout(() => $('gsKodW').hidden ? $('gsTel').focus() : $('gsKod').focus(), 50); };
  $('gYol').onclick = (e) => { const b = e.target.closest('[data-y]'); if (b) yol(b.dataset.y); };
  let gTel = '';
  const gKod = async () => { const t = normT($('gsTel').value); if (!t) return hata('gsHata', 'Cep telefonu numaranızı 5XX XXX XX XX biçiminde yazın.'); $('gsGo').disabled = true;
    try { await istek('sms-kod', { tel: t, amac: 'giris' }); gTel = t; $('gsTel').closest('label').hidden = true; $('gsKodW').hidden = false; $('gsBilgi').textContent = goster(t) + ' numarasına 6 haneli kod gönderdik. Kod 5 dakika geçerlidir.'; $('gsGo').textContent = 'Giriş yap'; geri($('gsTekrar')); $('gsKod').focus(); }
    catch (er) { hata('gsHata', er.message); if (er.d && er.d.yok) $('gsHata').insertAdjacentHTML('beforeend', ' <button type="button" class="lnk" data-t="uye">Üye olun</button>'); } $('gsGo').disabled = false; };
  $('gsForm').onsubmit = async (e) => { e.preventDefault(); hata('gsHata', ''); if (!gTel) return gKod(); $('gsGo').disabled = true;
    try { await istek('sms-dogrula', { tel: gTel, kod: $('gsKod').value, amac: 'giris' }); location.href = don; } catch (er) { hata('gsHata', er.message); $('gsGo').disabled = false; } };
  $('gsTekrar').onclick = () => { hata('gsHata', ''); gTel = ''; gKod(); };
  $('gsDeg').onclick = () => { gTel = ''; $('gsKodW').hidden = true; $('gsTel').closest('label').hidden = false; $('gsGo').textContent = 'Kod gönder'; $('gsKod').value = ''; hata('gsHata', ''); $('gsTel').focus(); };
  $('gsKod').addEventListener('input', () => { $('gsKod').value = $('gsKod').value.replace(/\D/g, '').slice(0, 6); if ($('gsKod').value.length === 6) $('gsForm').requestSubmit(); });
  // ---- üyelik: e-posta veya telefon → devam
  let uTel = '';
  const formAc = () => { $('u1Form').hidden = true; $('u2Form').hidden = true; $('uForm').hidden = false; };
  const uKod = async () => { $('u1Go').disabled = true; $('u2Tekrar').disabled = true;
    try { await istek('sms-kod', { tel: uTel, amac: 'kayit' }); $('u1Form').hidden = true; $('u2Form').hidden = false; $('u2Bilgi').textContent = goster(uTel) + ' numarasına 6 haneli kod gönderdik. Kod 5 dakika geçerlidir.'; geri($('u2Tekrar')); $('u2Kod').focus(); }
    catch (er) { const id = $('u2Form').hidden ? 'u1Hata' : 'u2Hata'; hata(id, er.message); if (er.d && er.d.var) { $('gsTel').value = uTel; sekme('giris'); yol('s'); hata('gsHata', ''); } } $('u1Go').disabled = false; };
  $('u1Form').onsubmit = (e) => { e.preventDefault(); hata('u1Hata', ''); const v = $('u1').value.trim();
    if (/@/.test(v)) { if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)) return hata('u1Hata', 'Geçerli bir e-posta adresi yazın.'); $('uMail').value = v; formAc(); $('uAd').focus(); return; }
    const t = normT(v); if (!t) return hata('u1Hata', SMS ? 'Geçerli bir e-posta adresi ya da 5XX XXX XX XX biçiminde cep telefonu yazın.' : 'Geçerli bir e-posta adresi yazın.');
    if (!SMS) return hata('u1Hata', 'Telefonla üyelik şu an kullanılamıyor; e-posta adresinizle devam edin.'); uTel = t; uKod(); };
  $('u2Form').onsubmit = async (e) => { e.preventDefault(); hata('u2Hata', ''); $('u2Go').disabled = true;
    try { const r = await istek('sms-dogrula', { tel: uTel, kod: $('u2Kod').value, amac: 'kayit' }); window.teTelJeton = r.data.jeton; $('uTel').value = goster(uTel); $('uTel').readOnly = true; $('uTel').closest('label').firstChild.textContent = 'Cep telefonu ✓ doğrulandı ';
      $('uSifreE').innerHTML = 'Şifre <em style="font-weight:400;color:var(--muted)">(isteğe bağlı; SMS koduyla da giriş yapabilirsiniz)</em>'; $('uSifre').required = false; formAc(); $('uAd').focus(); }
    catch (er) { hata('u2Hata', er.message); } $('u2Go').disabled = false; };
  $('u2Tekrar').onclick = () => { hata('u2Hata', ''); uKod(); };
  $('u2Deg').onclick = () => { $('u2Form').hidden = true; $('u1Form').hidden = false; $('u2Kod').value = ''; };
  $('u2Kod').addEventListener('input', () => { $('u2Kod').value = $('u2Kod').value.replace(/\D/g, '').slice(0, 6); if ($('u2Kod').value.length === 6) $('u2Form').requestSubmit(); });
})();</script>
'''
a = '<script>/* ABONE_FORM */'
assert s.count(a) == 1
s = s.replace(a, JS + a, 1)
open(P, 'w', encoding='utf-8').write(s); print('smsgiris ok')
