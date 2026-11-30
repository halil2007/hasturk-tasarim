# Hesabım (SMS_HESAP): cep telefonunu SMS koduyla doğrula (SMS ile giriş için); şifresiz (SMS ile üye olmuş) hesapta mevcut şifre alanları gizlenir.
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-hesabim.html'
s = open(P, encoding='utf-8').read()
if 'SMS_HESAP' in s:
    print('zaten'); raise SystemExit
JS = r'''<script>/* SMS_HESAP */
(function () {
  const $ = (x) => document.getElementById(x); if (!$('bTel')) return;
  const api = async (yol, b) => { const r = await fetch('/api/uye/' + yol, { method: b ? 'POST' : 'GET', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.hata || 'Bir sorun oluştu.'); return d; };
  const ciz = async () => { let U, sms; try { [U, sms] = await Promise.all([api('ben').then((d) => d.data), api('sms-durum').then((d) => d.data.acik)]); } catch (e) { return; }
    if (U.sifresiz) { const e = $('sEski'); if (e) e.closest('label').hidden = true; const d = $('dSifre'); if (d) d.closest('label') ? d.closest('label').hidden = true : (d.hidden = true); }
    let w = $('telDg'); if (!w) { $('bTel').closest('label').insertAdjacentHTML('beforeend', '<span id="telDg" style="display:block;margin-top:6px;font-size:13px;font-weight:500"></span>'); w = $('telDg'); }
    if (!U.tel) { w.innerHTML = ''; return; }
    if (U.tel_dogrulandi) { w.innerHTML = '<span style="color:var(--g)">✓ Doğrulandı · SMS koduyla giriş yapabilirsiniz</span>'; return; }
    if (!sms) { w.innerHTML = ''; return; }
    w.innerHTML = '<button type="button" id="telDgB" style="background:none;border:0;padding:0;color:var(--g);font-weight:600;cursor:pointer;text-decoration:underline">Telefonu doğrula</button> <span style="color:var(--muted)">· SMS ile giriş için</span>';
    $('telDgB').onclick = async () => { try { await api('tel-kod', {}); } catch (e) { w.innerHTML = '<span style="color:#b42318">' + e.message + '</span>'; return; }
      w.innerHTML = 'Kodu yazın: <input id="telDgK" inputmode="numeric" maxlength="6" autocomplete="one-time-code" style="width:110px;height:34px;letter-spacing:.3em;text-align:center;margin:0 6px"> <span id="telDgM"></span>';
      $('telDgK').focus(); $('telDgK').oninput = async () => { const k = $('telDgK'); k.value = k.value.replace(/\D/g, '').slice(0, 6); if (k.value.length < 6) return;
        try { await api('tel-dogrula', { kod: k.value }); ciz(); } catch (e) { $('telDgM').innerHTML = '<span style="color:#b42318">' + e.message + '</span>'; k.value = ''; } }; }; };
  const f = $('uBilF'); if (f) f.addEventListener('submit', () => setTimeout(ciz, 900));
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => setTimeout(ciz, 400)); else setTimeout(ciz, 400);
})();</script>
'''
k = s.rindex('</body>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('smshesap ok')
