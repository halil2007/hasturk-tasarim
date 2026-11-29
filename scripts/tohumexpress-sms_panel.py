# Panel › Ayarlar › Alan adı ve e-posta: NetGSM SMS ayarı (kullanıcı adı, şifre, başlık), hangi siparişlerde SMS gideceği,
# bakiye ve onaylı başlık sorgusu, test SMS'i, son gönderimler (SMS_PANEL). Sunucu tarafı: src/tohumexpress/sms.js
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P, encoding='utf-8').read()
if 'SMS_PANEL' in s:
    print('zaten'); raise SystemExit
KART = """<div class="card" style="margin-bottom:14px" id="smsKart"><!-- SMS_PANEL --><div class="hd"><div><h3>SMS gönderimi (NetGSM) <small>Sipariş durumları müşteriye SMS ile bildirilir</small></h3></div></div>
 <div id="smsDurum" style="margin-bottom:10px;font-size:14px;color:var(--muted)">Yükleniyor…</div>
 <div class="two">
  <label class="f">Kullanıcı adı (NetGSM abone numarası)<input id="smsKul" placeholder="850xxxxxxx" autocomplete="off"></label>
  <label class="f">Şifre<input id="smsSifre" type="password" placeholder="NetGSM API şifresi" autocomplete="new-password"></label>
  <label class="f">SMS başlığı (gönderici adı)<input id="smsBas" placeholder="Onaylı başlığınız" maxlength="11"></label>
  <div class="f" style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap"><button class="btn" id="smsBasGetir" type="button">Onaylı başlıkları getir</button><button class="btn" id="smsBakiye" type="button">Bakiye</button></div>
 </div>
 <div id="smsBilgi" style="font-size:13.5px;margin-top:6px"></div>
 <div style="margin:14px 0 6px;font-weight:700;font-size:14px">Hangi durumlarda müşteriye SMS gitsin?</div>
 <div id="smsOlay" style="display:grid;gap:8px;font-size:14px"></div>
 <div style="display:flex;gap:8px;align-items:center;margin-top:14px;flex-wrap:wrap"><button class="btn pri" id="smsKaydet">Kaydet</button><span id="smsMsj" style="font-size:13.5px"></span></div>
 <div style="display:flex;gap:8px;align-items:flex-end;margin-top:16px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:14px"><label class="f" style="flex:1;min-width:220px;margin:0">Test SMS'i gönderilecek cep telefonu<input id="smsTestNo" placeholder="05xx xxx xx xx"></label><button class="btn" id="smsTest" type="button">Test SMS'i gönder</button></div>
 <div id="smsTestMsj" style="font-size:13.5px;margin-top:8px"></div>
 <details style="margin-top:14px;font-size:13.5px;color:var(--muted)"><summary style="cursor:pointer;font-weight:600;color:var(--ink)">NetGSM'de nelere dikkat etmeliyim?</summary><ol style="padding-left:18px;line-height:1.6">
  <li>Kullanıcı adı, NetGSM abone numaranızdır (850… ile başlar). Şifre olarak NetGSM panelindeki <b>API</b> şifresi ya da bir <b>alt kullanıcı (API kullanıcısı)</b> şifresi kullanılabilir.</li>
  <li>"Kod 30" hatası alırsanız NetGSM panelinde API erişiminin açık olduğunu ve <b>IP kısıtlamasının kapalı</b> olduğunu kontrol edin; site Cloudflare üzerinden değişen IP adresleriyle gönderir.</li>
  <li>SMS başlığı, NetGSM'de onaylanmış gönderici adınızdır (en çok 11 karakter). "Onaylı başlıkları getir" ile hesabınızdakileri görebilirsiniz.</li>
  <li>Bu SMS'ler sipariş bilgilendirmesidir; kampanya/reklam SMS'i gönderilmez, bu yüzden İYS izni gerekmez.</li></ol></details>
 <div style="margin-top:14px"><div style="font-weight:700;font-size:14px;margin-bottom:6px">Son SMS gönderimleri</div><div id="smsGunluk" style="font-size:13.5px;color:var(--muted)">—</div></div>
</div>"""
A = '</div><div class="ay-p" id="ay-guvenlik"'
assert s.count(A) == 1, 'yer bulunamadı'
s = s.replace(A, KART + A, 1)
JS = r"""
// ---------- SMS_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('smsKart')) return;
  const ok = (m) => '<span style="color:var(--g)">✓ ' + esc(m) + '</span>', hata = (m) => '<span style="color:var(--red)">✗ ' + esc(m) + '</span>';
  const ciz = (d) => {
    $e('smsKul').value = d.kullanici; $e('smsBas').value = d.baslik; $e('smsSifre').value = '';
    $e('smsSifre').placeholder = d.sifre_var ? 'Kayıtlı (değiştirmek için yeni şifreyi yazın)' : 'NetGSM API şifresi';
    $e('smsDurum').innerHTML = d.hazir ? '<span style="color:var(--g);font-weight:700">● Ayarlı</span> · seçili durumlarda müşteriye SMS gönderiliyor' : 'Henüz ayarlanmadı. Bilgileri girip kaydedin, sonra test SMS\'i gönderin.';
    $e('smsOlay').innerHTML = Object.entries(d.olaylar).map(([k, ad]) => `<label style="display:flex;gap:10px;align-items:center;font-weight:500;margin:0"><input type="checkbox" data-sms="${esc(k)}" ${d.olay[k] ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--g)">${esc(ad)}</label>`).join('');
  };
  const TUR = { test: 'Test', siparis_olustu: 'Sipariş oluşturuldu', siparis_hazir: 'Kargoya hazır', siparis_kargo: 'Kargoya verildi', siparis_teslim: 'Teslim edildi', siparis_iptal: 'İptal', siparis_iade: 'İade' };
  const gunluk = () => sipApi('/sms/gunluk', 'GET').then((L) => { $e('smsGunluk').innerHTML = L.length ? '<table class="t"><tr><th>Zaman</th><th>Tür</th><th>Numara</th><th>Sonuç</th></tr>' + L.slice(0, 15).map((x) => `<tr><td>${esc(new Date(x.t).toLocaleString('tr-TR'))}</td><td>${esc(TUR[x.tur] || x.tur)}</td><td>${esc(x.no || '—')}</td><td>${x.ok ? '<span style="color:var(--g)">Gönderildi</span>' : '<span style="color:var(--red)">' + esc(x.hata || 'Hata') + '</span>'}</td></tr>`).join('') + '</table>' : 'Henüz SMS gönderilmedi.'; }).catch(() => {});
  sipApi('/sms/ayar', 'GET').then(ciz).catch((e) => { $e('smsDurum').textContent = e.message; });
  gunluk();
  $e('smsKaydet').onclick = async () => {
    const olay = {}; document.querySelectorAll('[data-sms]').forEach((c) => { olay[c.dataset.sms] = c.checked; });
    const b = { kullanici: $e('smsKul').value.trim(), baslik: $e('smsBas').value.trim(), olay }; if ($e('smsSifre').value) b.sifre = $e('smsSifre').value;
    $e('smsMsj').textContent = 'Kaydediliyor…';
    try { ciz(await sipApi('/sms/ayar', 'PUT', b)); $e('smsMsj').innerHTML = ok('Kaydedildi. Şimdi test SMS\'i gönderin.'); } catch (e) { $e('smsMsj').innerHTML = hata(e.message); }
  };
  $e('smsBasGetir').onclick = async () => { $e('smsBilgi').textContent = 'Sorgulanıyor…'; try { const L = await sipApi('/sms/basliklar', 'GET'); $e('smsBilgi').innerHTML = L.length ? 'Onaylı başlıklar: ' + L.map((x) => `<a href="#" data-bas="${esc(x)}" style="font-weight:700;margin-right:8px">${esc(x)}</a>`).join('') + ' <span style="color:var(--muted)">(seçmek için tıklayın)</span>' : 'Hesapta onaylı başlık bulunamadı.'; document.querySelectorAll('[data-bas]').forEach((a) => a.onclick = (e) => { e.preventDefault(); $e('smsBas').value = a.dataset.bas; }); } catch (e) { $e('smsBilgi').innerHTML = hata(e.message); } };
  $e('smsBakiye').onclick = async () => { $e('smsBilgi').textContent = 'Sorgulanıyor…'; try { const d = await sipApi('/sms/bakiye', 'GET'); $e('smsBilgi').innerHTML = Array.isArray(d) ? d.map((x) => esc(x.balance_name) + ': <b>' + esc(x.amount) + '</b>').join(' · ') : 'Bakiye: <b>' + esc(d) + '</b>'; } catch (e) { $e('smsBilgi').innerHTML = hata(e.message); } };
  $e('smsTest').onclick = async () => {
    $e('smsTestMsj').textContent = 'Gönderiliyor…'; $e('smsTest').disabled = true;
    try { await sipApi('/sms/test', 'POST', { no: $e('smsTestNo').value.trim() }); $e('smsTestMsj').innerHTML = ok('Test SMS\'i gönderildi. Telefonunuzu kontrol edin.'); } catch (e) { $e('smsTestMsj').innerHTML = hata(e.message); }
    $e('smsTest').disabled = false; gunluk();
  };
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('sms panel ok')
