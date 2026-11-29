# Panel › Ayarlar › Alan adı ve e-posta: gerçek SMTP (cPanel) ayarı, otomatik e-posta seçimleri, test gönderimi, son gönderimler (EPOSTA_PANEL)
import re
P = '/home/user/hasturk-tasarim/taslak/tohumexpress-panel.html'
s = open(P).read()
if 'EPOSTA_PANEL' in s:
    print('zaten'); raise SystemExit
KART = """<div class="card" style="margin-bottom:14px" id="epKart"><!-- EPOSTA_PANEL --><div class="hd"><div><h3>E-posta gönderimi (SMTP) <small>Sipariş, kargo, iletişim formu ve hoş geldin e-postaları bu hesaptan gider</small></h3></div></div>
 <div id="epDurum" style="margin-bottom:10px;font-size:14px;color:var(--muted)">Yükleniyor…</div>
 <div class="two">
  <label class="f">SMTP sunucusu<input id="epHost" placeholder="mail.tohumexpress.com" autocomplete="off"></label>
  <label class="f">Port ve güvenlik<select id="epPort"><option value="465|ssl">465 · SSL/TLS (önerilen)</option><option value="587|starttls">587 · STARTTLS</option></select></label>
  <label class="f">Kullanıcı adı (e-posta adresi)<input id="epKul" placeholder="siparis@tohumexpress.com" autocomplete="off"></label>
  <label class="f">Şifre<input id="epSifre" type="password" placeholder="E-posta hesabının şifresi" autocomplete="new-password"></label>
  <label class="f">Gönderen adı<input id="epAd" placeholder="Tohum Express"></label>
  <label class="f">Gönderen adresi<input id="epGon" placeholder="Boşsa kullanıcı adı kullanılır"></label>
  <label class="f">Yanıt adresi (müşteri "yanıtla" deyince)<input id="epYan" placeholder="info@tohumexpress.com"></label>
  <label class="f">Bildirim adresi (yeni sipariş ve iletişim formu buraya gelir)<input id="epBil" placeholder="info@tohumexpress.com"></label>
 </div>
 <div style="margin:14px 0 6px;font-weight:700;font-size:14px">Otomatik e-postalar</div>
 <div id="epOlay" style="display:grid;gap:8px;font-size:14px"></div>
 <div style="display:flex;gap:8px;align-items:center;margin-top:14px;flex-wrap:wrap"><button class="btn pri" id="epKaydet">Kaydet</button><span id="epMsj" style="font-size:13.5px"></span></div>
 <div style="display:flex;gap:8px;align-items:flex-end;margin-top:16px;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:14px"><label class="f" style="flex:1;min-width:220px;margin:0">Test e-postası gönderilecek adres<input id="epTestAl" placeholder="Boşsa bildirim adresine gider"></label><button class="btn" id="epTest">Test e-postası gönder</button></div>
 <div id="epTestMsj" style="font-size:13.5px;margin-top:8px"></div>
 <details style="margin-top:14px;font-size:13.5px;color:var(--muted)"><summary style="cursor:pointer;font-weight:600;color:var(--ink)">cPanel'de bu bilgileri nereden bulurum?</summary><ol style="padding-left:18px;line-height:1.7">
  <li>cPanel › <b>E-posta Hesapları</b> sayfasında göndereceğiniz hesabın (ör. siparis@…) yanındaki <b>Connect Devices / Cihazları Bağla</b> bağlantısını açın.</li>
  <li><b>Secure SSL/TLS Settings</b> bölümündeki <b>Outgoing Server</b> adı SMTP sunucusudur; SMTP portu genellikle <b>465</b>'tir. Kullanıcı adı e-posta adresinin tamamıdır.</li>
  <li>Şifre, webmail'e girerken kullandığınız şifredir. Kaydedildikten sonra bir daha gösterilmez; değiştirmek için yeniden yazmanız yeterli.</li>
  <li>"Güvenli bağlantı kurulamadı" hatası alırsanız sunucu adı yerine aynı sayfada yazan sunucu adını (ör. server123.hosting.com) deneyin. Alan adınız Cloudflare'deyse "mail" kaydının turuncu bulut (proxy) olmadığından emin olun.</li>
  <li>E-postaların spam'e düşmemesi için cPanel › <b>Email Deliverability</b> sayfasında SPF ve DKIM kayıtlarının "Valid" olması gerekir.</li></ol></details>
 <div style="margin-top:14px"><div style="font-weight:700;font-size:14px;margin-bottom:6px">Son gönderimler</div><div id="epGunluk" style="font-size:13.5px;color:var(--muted)">—</div></div>
</div>"""
m = re.search(r'<div class="card" style="margin-bottom:14px"><div class="hd"><div><h3>E-posta gönderimi</h3></div></div>.*?</div></div>(?=</div><div class="ay-p" id="ay-guvenlik")', s, re.S)
assert m, 'e-posta kartı bulunamadı'
s = s[:m.start()] + KART + s[m.end():]
# Bildirimler sayfasındaki örnek anahtarlar yerine gerçek ayara yönlendirme
m = re.search(r'(<div class="ay-p" id="ay-bildirim" hidden><h2 class="ay-h">Bildirimler</h2><div class="card" style="margin-bottom:14px"><div class="hd"><div><h3>)Müşteri ve personel bildirimleri(</h3></div></div>).*?(</div></div><div class="ay-p" id="ay-yasal")', s, re.S)
assert m, 'bildirim kartı bulunamadı'
s = s[:m.start()] + m.group(1) + 'Otomatik e-postalar' + m.group(2) + '<p style="margin:0">Müşteriye giden sipariş, kargo ve hoş geldin e-postaları ile size gelen yeni sipariş ve iletişim formu bildirimleri <a href="#" id="epGit" style="color:var(--g);font-weight:700">Alan adı ve e-posta</a> bölümünden açılıp kapatılır.</p>' + m.group(3) + s[m.end():]
JS = r"""
// ---------- EPOSTA_PANEL ----------
(function () {
  const $e = (x) => document.getElementById(x); if (!$e('epKart')) return;
  const TUR = { musteri_siparis: 'Sipariş alındı', musteri_kargo: 'Kargoya verildi', yeni_siparis: 'Yeni sipariş bildirimi', iletisim: 'İletişim formu', hosgeldin: 'Hoş geldin', test: 'Test' };
  const ciz = (d) => {
    $e('epHost').value = d.host; $e('epPort').value = d.port + '|' + d.guvenlik; if ($e('epPort').selectedIndex < 0) $e('epPort').value = '465|ssl';
    $e('epKul').value = d.kullanici; $e('epSifre').value = ''; $e('epSifre').placeholder = d.sifre_var ? 'Kayıtlı (değiştirmek için yeni şifreyi yazın)' : 'E-posta hesabının şifresi';
    $e('epAd').value = d.gonderen_ad; $e('epGon').value = d.gonderen; $e('epYan').value = d.yanit; $e('epBil').value = d.bildirim;
    $e('epDurum').innerHTML = d.hazir ? '<span style="color:var(--g);font-weight:700">● Ayarlı</span> · otomatik e-postalar bu hesapla gönderiliyor' : 'Henüz ayarlanmadı. Bilgileri girip kaydedin, sonra test e-postası gönderin.';
    $e('epOlay').innerHTML = Object.entries(d.olaylar).map(([k, ad]) => `<label style="display:flex;gap:10px;align-items:center;font-weight:500;margin:0"><input type="checkbox" data-ep="${esc(k)}" ${d.olay[k] ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--g)">${esc(ad)}${k === 'hosgeldin' ? ' <small style="color:var(--muted)">(üyelik açılınca)</small>' : ''}</label>`).join('');
  };
  const gunluk = () => sipApi('/eposta/gunluk', 'GET').then((L) => { $e('epGunluk').innerHTML = L.length ? '<table class="t"><tr><th>Zaman</th><th>Tür</th><th>Alıcı</th><th>Sonuç</th></tr>' + L.slice(0, 15).map((x) => `<tr><td>${esc(new Date(x.t).toLocaleString('tr-TR'))}</td><td>${esc(TUR[x.tur] || x.tur)}${x.ref ? ' #' + esc(x.ref) : ''}</td><td>${esc(x.kime)}</td><td>${x.ok ? '<span style="color:var(--g)">✓ Gönderildi</span>' : '<span style="color:var(--red)">✗ ' + esc(x.hata || 'hata') + '</span>'}</td></tr>`).join('') + '</table>' : 'Henüz gönderim yok.'; }).catch(() => {});
  sipApi('/eposta/ayar', 'GET').then(ciz).catch((e) => { $e('epDurum').textContent = e.message; });
  gunluk();
  $e('epKaydet').onclick = async () => {
    const [port, guvenlik] = $e('epPort').value.split('|'), olay = {};
    document.querySelectorAll('[data-ep]').forEach((c) => { olay[c.dataset.ep] = c.checked; });
    const b = { host: $e('epHost').value.trim(), port: +port, guvenlik, kullanici: $e('epKul').value.trim(), gonderen_ad: $e('epAd').value.trim(), gonderen: $e('epGon').value.trim(), yanit: $e('epYan').value.trim(), bildirim: $e('epBil').value.trim(), olay };
    if ($e('epSifre').value) b.sifre = $e('epSifre').value;
    $e('epMsj').textContent = 'Kaydediliyor…';
    try { ciz(await sipApi('/eposta/ayar', 'PUT', b)); $e('epMsj').innerHTML = '<span style="color:var(--g)">✓ Kaydedildi. Şimdi test e-postası gönderin.</span>'; } catch (e) { $e('epMsj').innerHTML = '<span style="color:var(--red)">' + esc(e.message) + '</span>'; }
  };
  $e('epTest').onclick = async () => {
    $e('epTestMsj').textContent = 'Gönderiliyor… (en çok 25 saniye)'; $e('epTest').disabled = true;
    try { const d = await sipApi('/eposta/test', 'POST', { alici: $e('epTestAl').value.trim() }); $e('epTestMsj').innerHTML = '<span style="color:var(--g)">✓ Test e-postası ' + esc(d.kime) + ' adresine gönderildi. Gelen kutusunu (ve spam klasörünü) kontrol edin.</span>'; }
    catch (e) { $e('epTestMsj').innerHTML = '<span style="color:var(--red)">✗ ' + esc(e.message) + '</span>'; }
    $e('epTest').disabled = false; gunluk();
  };
  const git = $e('epGit'); if (git) git.onclick = (e) => { e.preventDefault(); const b = document.querySelector('button[data-k="alan"]'); if (b) b.click(); };
})();
"""
k = s.rindex('</script>'); s = s[:k] + JS + s[k:]
open(P, 'w').write(s); print('eposta panel ok')
