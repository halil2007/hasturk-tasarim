# Üyelik arayüzü (UYELIK): giriş / üye ol / şifremi unuttum / yeni şifre (giris), gerçek Hesabım sayfası (hesabim),
# ödeme sonrası "hesap oluştur" ve üyeye ön doldurma (odeme), hesap bağlantıları /hesabim'e. baglanti.py'den sonra çalışır.
import re, glob
T = '/home/user/hasturk-tasarim/taslak/'

# ---------- 1) Giriş sayfası ----------
G = T + 'tohumexpress-giris.html'; s = open(G).read()
s = re.sub(r'<script>/\* UYELIK_YAKINDA \*/.*?</script>\n?', '', s, flags=re.S)
if 'UYELIK_GIRIS' not in s:
    i = s.index('<div id="f-giris">'); j = s.index('</div></div>\n</main>', i) if '</div></div>\n</main>' in s[i:] else None
    k = s.index('<div id="f-sifre"', i); k = s.index('</div>', s.index('class="lnk" data-t="giris"', k)) + 6  # f-sifre kapanışı
    YENI = """<!-- UYELIK_GIRIS --><div id="f-giris"><h1>Tekrar hoş geldiniz</h1><p class="s">E-posta adresiniz ve şifrenizle giriş yapın.</p>
   <form id="gForm" novalidate><label>E-posta<input type="email" id="gMail" placeholder="ornek@eposta.com" autocomplete="email" required></label>
   <label>Şifre<input type="password" id="gSifre" placeholder="Şifreniz" autocomplete="current-password" required></label>
   <div style="display:flex;justify-content:flex-end;margin:-4px 0 16px"><button type="button" class="lnk" data-t="sifre">Şifremi unuttum</button></div>
   <p class="hata" id="gHata" hidden></p><button class="go" id="gGo">Giriş yap</button></form>
   <p class="s" style="margin:16px 0 0;text-align:center">Hesabınız yok mu? <button type="button" class="lnk" data-t="uye">Üye olun</button></p></div>
  <div id="f-uye" hidden><h1>Üye olun</h1><p class="s">Siparişlerinizi ve kargonuzu takip edin, adresleriniz kayıtlı kalsın. Üye olmadan da sipariş verebilirsiniz.</p>
   <form id="uForm" novalidate><label>Ad soyad<input id="uAd" autocomplete="name" required></label>
   <label>E-posta<input type="email" id="uMail" autocomplete="email" required></label><label>Cep telefonu <em style="font-weight:400;color:var(--muted)">(isteğe bağlı)</em><input id="uTel" inputmode="tel" placeholder="5XX XXX XX XX" autocomplete="tel"></label>
   <label>Şifre<input type="password" id="uSifre" placeholder="En az 8 karakter" autocomplete="new-password" required></label>
   <label class="ck"><input type="checkbox" id="uKvkk"><span><a href="/gizlilik-politikasi" target="_blank" style="color:var(--g);text-decoration:underline">Gizlilik Politikası ve KVKK Aydınlatma Metni</a>'ni okudum; üyelik oluşturulmasını kabul ediyorum.</span></label>
   <label class="ck"><input type="checkbox" id="uBulten"><span>Ekim zamanı hatırlatmaları ve yeni ürünlerden e-postayla haberdar olmak istiyorum.</span></label>
   <p class="hata" id="uHata" hidden></p><button class="go" id="uGo">Üye ol</button></form>
   <p class="s" style="margin:16px 0 0;text-align:center">Zaten üye misiniz? <button type="button" class="lnk" data-t="giris">Giriş yapın</button></p></div>
  <div id="f-sifre" hidden><h1>Şifremi unuttum</h1><p class="s">E-posta adresinizi yazın; şifre yenileme bağlantısını gönderelim.</p>
   <form id="sForm" novalidate><label>E-posta<input type="email" id="sMail" placeholder="ornek@eposta.com" autocomplete="email"></label><p class="hata" id="sHata" hidden></p><button class="go" id="sGo">Bağlantıyı gönder</button></form>
   <div class="ok" id="sOk"><i>✓</i><b>E-postanızı kontrol edin</b><p class="s" style="margin-top:6px">Bu adresle bir hesap varsa yenileme bağlantısı birkaç dakika içinde gelir. Bağlantı 1 saat geçerlidir; gelmediyse gereksiz (spam) klasörüne bakın.</p></div>
   <button type="button" class="lnk" data-t="giris" style="margin-top:16px">← Girişe dön</button></div>
  <div id="f-yeni" hidden><h1>Yeni şifre belirleyin</h1><p class="s">Hesabınız için yeni bir şifre yazın.</p>
   <form id="yForm" novalidate><label>Yeni şifre<input type="password" id="ySifre" placeholder="En az 8 karakter" autocomplete="new-password"></label><label>Yeni şifre (tekrar)<input type="password" id="ySifre2" autocomplete="new-password"></label><p class="hata" id="yHata" hidden></p><button class="go" id="yGo">Şifremi kaydet</button></form></div>"""
    s = s[:i] + YENI + s[k:]
    # sekme betiği: f-yeni de tanınsın
    s = s.replace("['giris', 'uye', 'sifre'].forEach((k) => document.getElementById('f-' + k).hidden = k !== t)", "['giris', 'uye', 'sifre', 'yeni'].forEach((k) => document.getElementById('f-' + k).hidden = k !== t)")
    CSS = """<style>/* UYELIK */ .gi .hata { background: #fef3f2; border: 1px solid #fecdca; color: #b42318; border-radius: 10px; padding: 10px 12px; font-size: 14px; margin: 0 0 12px; } .gi label.ck { display: flex; gap: 10px; align-items: flex-start; font-weight: 500; font-size: 13.5px; line-height: 1.5; } .gi label.ck input { width: 18px; height: 18px; flex: none; margin-top: 2px; accent-color: var(--g); } .gi .go:disabled { opacity: .6; cursor: wait; } .gi .ok.on { display: block; }</style>"""
    JS = r"""<script>/* UYELIK_GIRIS_JS */
(function () {
  const $ = (x) => document.getElementById(x), q = new URLSearchParams(location.search), don = /^\/(?!\/)[\w\-\/?=&%.#]*$/.test(q.get('don') || '') ? q.get('don') : '/hesabim';
  const sekme = (t) => { ['giris', 'uye', 'sifre', 'yeni'].forEach((k) => $('f-' + k).hidden = k !== t); document.querySelectorAll('.gtabs button').forEach((x) => x.classList.toggle('on', x.dataset.t === t)); document.querySelector('.gtabs').hidden = t === 'yeni'; };
  const hata = (id, m) => { const e = $(id); e.textContent = m; e.hidden = !m; };
  const istek = async (yol, b) => { const r = await fetch('/api/uye/' + yol, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); const d = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(d.hata || 'Bir sorun oluştu, tekrar deneyin.'); e.d = d; throw e; } return d; };
  const bekle = (btn, a) => { btn.disabled = a; };
  if (q.get('sifirla')) sekme('yeni'); else if (q.get('uye') !== null || location.hash === '#uye') sekme('uye');
  else fetch('/api/uye/ben', { credentials: 'same-origin' }).then((r) => { if (r.ok) location.replace(don); }).catch(() => {});
  $('gForm').onsubmit = async (e) => { e.preventDefault(); hata('gHata', ''); bekle($('gGo'), true);
    try { await istek('giris', { eposta: $('gMail').value, sifre: $('gSifre').value }); location.href = don; } catch (er) { hata('gHata', er.message); bekle($('gGo'), false); } };
  $('uForm').onsubmit = async (e) => { e.preventDefault(); hata('uHata', '');
    if (!$('uKvkk').checked) return hata('uHata', 'Devam etmek için Gizlilik Politikası ve KVKK onayını işaretleyin.');
    if ($('uSifre').value.length < 8) return hata('uHata', 'Şifre en az 8 karakter olmalı.');
    bekle($('uGo'), true);
    try { await istek('kayit', { ad: $('uAd').value, eposta: $('uMail').value, tel: $('uTel').value, sifre: $('uSifre').value, kvkk: true, bulten: $('uBulten').checked }); location.href = don; }
    catch (er) { hata('uHata', er.message); bekle($('uGo'), false); if (er.d && er.d.var) $('gMail').value = $('uMail').value; } };
  $('sForm').onsubmit = async (e) => { e.preventDefault(); hata('sHata', ''); bekle($('sGo'), true);
    try { await istek('sifre-unuttum', { eposta: $('sMail').value }); $('sForm').hidden = true; $('sOk').classList.add('on'); } catch (er) { hata('sHata', er.message); } bekle($('sGo'), false); };
  $('yForm').onsubmit = async (e) => { e.preventDefault(); hata('yHata', '');
    if ($('ySifre').value.length < 8) return hata('yHata', 'Şifre en az 8 karakter olmalı.'); if ($('ySifre').value !== $('ySifre2').value) return hata('yHata', 'Şifreler aynı değil.');
    bekle($('yGo'), true); try { await istek('sifre-sifirla', { jeton: q.get('sifirla'), sifre: $('ySifre').value }); location.href = '/hesabim'; } catch (er) { hata('yHata', er.message); bekle($('yGo'), false); } };
})();</script>"""
    s = s.replace('</head>', CSS + '\n</head>', 1).replace('</body>', JS + '\n</body>', 1)
    # "Hesabınız yok" sekme düğmeleri ve sayfa başlığı
    s = re.sub(r'<title>[^<]*</title>', '<title>Giriş yap ya da üye ol | Tohum Express</title>', s, count=1)
open(G, 'w').write(s)

# ---------- 2) Hesabım sayfası ----------
H = T + 'tohumexpress-hesabim.html'; s = open(H).read()
if 'UYELIK_HESAP' not in s:
    a = s.index('<main'); b = s.index('</main>', a) + 7
    MAIN = """<main class="wrap hsb"><!-- UYELIK_HESAP -->
 <div class="hsb-ust"><div><h1 class="serif" id="hAd">Hesabım</h1><p id="hAlt" style="color:var(--muted);margin:4px 0 0">Siparişleriniz, adresleriniz ve hesap bilgileriniz.</p></div><button class="pill" id="hCikis">Çıkış yap</button></div>
 <div class="hsb-g"><nav class="hsb-nav" id="hNav"><a href="#siparisler" data-k="siparisler">Siparişlerim</a><a href="#adresler" data-k="adresler">Adreslerim</a><a href="#bilgiler" data-k="bilgiler">Hesap bilgilerim</a></nav>
 <div>
  <section id="h-siparisler"><h2>Siparişlerim</h2><div id="hSip"><p class="bos">Yükleniyor…</p></div></section>
  <section id="h-adresler" hidden><h2>Adreslerim</h2><p class="lead2">Kayıtlı adresiniz ödeme adımında kendiliğinden gelir.</p><div id="hAdr"></div><button class="pill on" id="hAdrYeni">+ Yeni adres</button>
   <form id="hAdrF" class="kutu" hidden novalidate><div class="iki"><label>Adres adı<input id="aBas" placeholder="Ev, iş…"></label><label>Alıcı ad soyad<input id="aAd"></label></div>
    <div class="iki"><label>Telefon<input id="aTel" inputmode="tel" placeholder="5XX XXX XX XX"></label><label>İl<select id="aIl"><option value="">İl seçin</option></select></label></div>
    <div class="iki"><label>İlçe<select id="aIlce" disabled><option value="">Önce il seçin</option></select></label><label>Mahalle<select id="aMah" disabled><option value="">Önce ilçe seçin</option></select></label></div>
    <label>Açık adres<textarea id="aAdr" rows="2" placeholder="Sokak, bina ve daire no"></textarea></label><label class="ck"><input type="checkbox" id="aVar"> Varsayılan adresim olsun</label>
    <p class="hata" id="aHata" hidden></p><div class="ss"><button class="pill on">Kaydet</button><button type="button" class="pill" id="aVaz">Vazgeç</button></div></form></section>
  <section id="h-bilgiler" hidden><h2>Hesap bilgilerim</h2>
   <form id="hBilF" class="kutu" novalidate><div class="iki"><label>Ad soyad<input id="bAd"></label><label>Cep telefonu<input id="bTel" inputmode="tel"></label></div><label>E-posta<input id="bMail" disabled></label>
    <label class="ck"><input type="checkbox" id="bBulten"> Ekim zamanı hatırlatmaları ve yeni ürünlerden e-postayla haberdar olmak istiyorum</label><p class="hata" id="bHata" hidden></p><div class="ss"><button class="pill on">Kaydet</button><span id="bOk" class="okm"></span></div></form>
   <form id="hSifF" class="kutu" novalidate><b>Şifre değiştir</b><div class="iki"><label>Mevcut şifre<input type="password" id="sEski" autocomplete="current-password"></label><label>Yeni şifre<input type="password" id="sYeni" autocomplete="new-password" placeholder="En az 8 karakter"></label></div><p class="hata" id="sHata" hidden></p><div class="ss"><button class="pill on">Şifreyi değiştir</button><span id="sOk" class="okm"></span></div></form>
   <details class="kutu"><summary style="cursor:pointer;font-weight:600">Hesabımı sil</summary><p class="lead2" style="margin-top:8px">Üyeliğiniz ve kayıtlı adresleriniz silinir. Verdiğiniz siparişlerin kayıtları yasal saklama süresi boyunca tutulur.</p><div class="iki"><label>Şifreniz<input type="password" id="dSifre"></label></div><p class="hata" id="dHata" hidden></p><button class="pill" id="dSil" style="color:#b42318;border-color:#fecdca">Hesabımı kalıcı olarak sil</button></details></section>
 </div></div>
</main>"""
    CSS = """<style>/* UYELIK_HESAP */ .hsb { padding: 26px 0 70px; } .hsb-ust { display: flex; gap: 14px; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; margin-bottom: 20px; } .hsb-ust h1 { font-size: clamp(26px, 3.6vw, 36px); margin: 0; color: var(--g-dd); }
.hsb-g { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 28px; align-items: start; } .hsb-nav { display: grid; gap: 2px; border: 1px solid var(--line); border-radius: 16px; padding: 8px; background: #fff; position: sticky; top: 110px; } .hsb-nav a { padding: 11px 12px; border-radius: 10px; font-weight: 600; color: var(--ink); } .hsb-nav a.on, .hsb-nav a:hover { background: var(--g-s); color: var(--g); }
.hsb h2 { font-size: 22px; margin: 0 0 12px; color: var(--g-dd); } .hsb .lead2 { color: var(--muted); margin: 0 0 14px; font-size: 14.5px; } .hsb .bos { color: var(--muted); }
.hsb .kutu { border: 1px solid var(--line); border-radius: 16px; padding: 16px 18px; background: #fff; margin-bottom: 14px; display: grid; gap: 10px; } .hsb label { display: grid; gap: 5px; font-size: 13px; font-weight: 600; color: var(--muted); } .hsb input, .hsb select, .hsb textarea { height: 46px; border: 1.5px solid var(--line); border-radius: 11px; padding: 0 12px; font: inherit; font-size: 15px; color: var(--ink); background: #fff; width: 100%; box-sizing: border-box; } .hsb textarea { height: auto; padding: 10px 12px; } .hsb input:disabled { background: #f6f7f5; }
.hsb label.ck { display: flex; gap: 10px; align-items: center; font-weight: 500; color: var(--ink); font-size: 14px; } .hsb label.ck input { width: 18px; height: 18px; flex: none; accent-color: var(--g); }
.hsb .iki { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } .hsb .ss { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; } .hsb .hata { background: #fef3f2; border: 1px solid #fecdca; color: #b42318; border-radius: 10px; padding: 9px 12px; font-size: 14px; margin: 0; } .hsb .okm { color: var(--g); font-weight: 600; font-size: 14px; }
.hsb .pill { height: 42px; padding: 0 16px; border-radius: 11px; border: 1.5px solid var(--line); background: #fff; font: inherit; font-weight: 700; cursor: pointer; color: var(--ink); } .hsb .pill.on { background: var(--g); border-color: var(--g); color: #fff; }
.sip { border: 1px solid var(--line); border-radius: 16px; background: #fff; padding: 14px 18px; margin-bottom: 12px; } .sip-u { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; justify-content: space-between; } .sip-u b { font-size: 16px; } .sip small { color: var(--muted); }
.drm { font-size: 12.5px; font-weight: 700; border-radius: 999px; padding: 4px 10px; background: var(--g-s); color: var(--g); } .drm.bek { background: #fff4e5; color: #9a5b00; } .drm.ipt { background: #f2f4f2; color: var(--muted); }
.sip ul { list-style: none; padding: 0; margin: 10px 0 0; display: grid; gap: 4px; font-size: 14.5px; } .sip li { display: flex; justify-content: space-between; gap: 10px; } .sip .kg { margin-top: 10px; background: var(--g-s); border-radius: 10px; padding: 10px 12px; font-size: 14px; } .sip .kg a { color: var(--g); font-weight: 700; }
.sip .eft { margin-top: 10px; background: #fff8e6; border: 1px solid #f3dfb0; border-radius: 10px; padding: 10px 12px; font-size: 14px; }
.adr { border: 1px solid var(--line); border-radius: 14px; background: #fff; padding: 12px 16px; margin-bottom: 10px; display: flex; gap: 12px; justify-content: space-between; align-items: flex-start; } .adr p { margin: 4px 0 0; font-size: 14px; color: var(--muted); } .adr .ss .pill { height: 34px; padding: 0 12px; font-size: 13px; }
@media (max-width: 860px) { .hsb { padding-left: 16px; padding-right: 16px; } .hsb-g { grid-template-columns: minmax(0, 1fr); gap: 14px; } .hsb-nav { position: static; display: flex; overflow-x: auto; } .hsb-nav a { white-space: nowrap; } .hsb .iki { grid-template-columns: 1fr; } }</style>"""
    JS = r"""<script>/* UYELIK_HESAP_JS */
(function () {
  const $ = (x) => document.getElementById(x), e = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
  const api = async (yol, yontem = 'GET', b) => { const r = await fetch('/api/uye/' + yol, { method: yontem, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); const d = await r.json().catch(() => ({})); if (r.status === 401) { location.href = '/giris?don=/hesabim'; throw new Error('oturum'); } if (!r.ok) throw new Error(d.hata || 'Bir sorun oluştu.'); return d; };
  const hata = (id, m) => { const x = $(id); x.textContent = m; x.hidden = !m; };
  const DUR = { yeni: ['Alındı', ''], odeme_bekleniyor: ['Ödeme bekleniyor', 'bek'], hazirlaniyor: ['Hazırlanıyor', ''], kargoda: ['Kargoda', ''], teslim_edildi: ['Teslim edildi', ''], iptal: ['İptal edildi', 'ipt'], iade: ['İade edildi', 'ipt'] };
  let U = null;
  const sekme = () => { const k = (location.hash || '#siparisler').slice(1); ['siparisler', 'adresler', 'bilgiler'].forEach((x) => $('h-' + x).hidden = x !== k && !(k === '' && x === 'siparisler')); document.querySelectorAll('#hNav a').forEach((a) => a.classList.toggle('on', a.dataset.k === (['siparisler', 'adresler', 'bilgiler'].includes(k) ? k : 'siparisler'))); };
  addEventListener('hashchange', sekme); sekme();
  const doldur = () => { $('hAd').textContent = 'Merhaba, ' + (U.ad || '').split(' ')[0]; $('hAlt').textContent = U.eposta; $('bAd').value = U.ad || ''; $('bTel').value = U.tel || ''; $('bMail').value = U.eposta; $('bBulten').checked = !!U.bulten; adresCiz(); };
  api('ben').then((d) => { U = d.data; doldur(); }).catch(() => {});
  api('siparisler').then((d) => {
    $('hSip').innerHTML = d.data.length ? d.data.map((o) => { const [dl, dc] = DUR[o.durum] || [o.durum, ''], k = o.kargo_bilgi;
      return `<div class="sip"><div class="sip-u"><div><b>#${e(o.no)}</b> <small>${e(new Date(o.tarih).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }))}</small></div><span class="drm ${dc}">${e(dl)}</span><b>${tl(o.toplam)}</b></div>
      <ul>${o.kalemler.map((x) => `<li><span>${x.slug ? `<a href="/${e(x.slug.split('|')[0])}">${e(x.ad)}</a>` : e(x.ad)} × ${x.adet}</span><span>${tl(x.birim * x.adet)}</span></li>`).join('')}</ul>
      ${k && k.tracking_number ? `<div class="kg">Kargo: <b>${e(k.carrier || '')}</b> · Takip no: <b>${e(k.tracking_number)}</b>${k.tracking_url && /^https:\/\//.test(k.tracking_url) ? ` · <a href="${e(k.tracking_url)}" target="_blank" rel="noopener">Kargomu takip et →</a>` : ''}</div>` : ''}
      ${o.durum === 'odeme_bekleniyor' ? `<div class="eft"><b>Havale / EFT bilgileri</b><br>Hesap adı: Hastürk Gübre Sanayi Ticaret Limited Şirketi<br>IBAN: <b>TR63 0020 9000 0207 5858 0000 01</b><br>Açıklamaya sipariş numaranızı (<b>${e(o.no)}</b>) yazın.</div>` : ''}</div>`; }).join('')
      : '<div class="kutu"><p class="bos" style="margin:0">Henüz siparişiniz yok. Üye olmadan önce aynı e-posta ya da telefonla verdiğiniz siparişler de burada görünür.</p><a class="pill on" href="/kategori?k=sebze" style="justify-self:start;display:inline-flex;align-items:center">Alışverişe başla</a></div>';
  }).catch(() => {});
  // Adresler
  let duz = -1;
  const adresCiz = () => { const L = U.adresler || []; $('hAdr').innerHTML = L.map((a, i) => `<div class="adr"><div><b>${e(a.baslik)}</b>${a.varsayilan ? ' <span class="drm">Varsayılan</span>' : ''}<p>${e(a.ad)} · ${e(a.tel)}<br>${e([a.mahalle, a.adres].filter(Boolean).join(' '))}<br>${e(a.ilce)} / ${e(a.il)}</p></div><div class="ss"><button class="pill" data-ad="${i}">Düzenle</button><button class="pill" data-as="${i}">Sil</button></div></div>`).join('') || '<p class="bos">Kayıtlı adresiniz yok.</p>'; };
  const AD = {}; const al = (u) => AD[u] || (AD[u] = fetch(u).then((r) => r.json()));
  const sec = (el, L, bos) => { el.innerHTML = `<option value="">${bos}</option>` + L.map((x) => `<option value="${e(x[0])}">${e(x[1])}</option>`).join(''); el.disabled = !L.length; };
  al('/adres/iller.json').then((L) => sec($('aIl'), L.map(([p, a]) => [p + '|' + a, a]), 'İl seçin')).catch(() => {});
  $('aIl').onchange = async () => { sec($('aMah'), [], 'Önce ilçe seçin'); const v = $('aIl').value; if (!v) return sec($('aIlce'), [], 'Önce il seçin'); const d = await al('/adres/' + v.split('|')[0] + '.json'); sec($('aIlce'), Object.keys(d).sort((a, b) => a.localeCompare(b, 'tr')).map((x) => [x, x]), 'İlçe seçin'); };
  $('aIlce').onchange = async () => { const v = $('aIl').value, i = $('aIlce').value; if (!i) return sec($('aMah'), [], 'Önce ilçe seçin'); const d = await al('/adres/' + v.split('|')[0] + '.json'); sec($('aMah'), (d[i] || []).map(([m]) => [m, m]), 'Mahalle seçin'); };
  const formAc = async (a) => { $('hAdrF').hidden = false; hata('aHata', ''); $('aBas').value = a ? a.baslik : ''; $('aAd').value = a ? a.ad : (U && U.ad) || ''; $('aTel').value = a ? a.tel : (U && U.tel) || ''; $('aAdr').value = a ? a.adres : ''; $('aVar').checked = a ? a.varsayilan : !(U.adresler || []).length;
    $('aIl').value = ''; await $('aIl').onchange();
    if (a) { const o = [...$('aIl').options].find((x) => x.textContent === a.il); if (o) { $('aIl').value = o.value; await $('aIl').onchange(); $('aIlce').value = a.ilce; await $('aIlce').onchange(); $('aMah').value = a.mahalle; } }
    $('hAdrF').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  $('hAdrYeni').onclick = () => { duz = -1; formAc(null); };
  $('aVaz').onclick = () => { $('hAdrF').hidden = true; };
  $('hAdr').onclick = async (ev) => { const d = ev.target.closest('[data-ad]'), s = ev.target.closest('[data-as]');
    if (d) { duz = +d.dataset.ad; formAc(U.adresler[duz]); }
    if (s && confirm('Bu adres silinsin mi?')) { const L = U.adresler.filter((_, i) => i !== +s.dataset.as); try { U = (await api('ben', 'PUT', { adresler: L })).data; adresCiz(); } catch (er) { alert(er.message); } } };
  $('hAdrF').onsubmit = async (ev) => { ev.preventDefault(); hata('aHata', '');
    const a = { baslik: $('aBas').value || 'Adres', ad: $('aAd').value, tel: $('aTel').value, il: ($('aIl').value.split('|')[1] || ''), ilce: $('aIlce').value, mahalle: $('aMah').value, adres: $('aAdr').value, varsayilan: $('aVar').checked };
    if (a.ad.trim().length < 3 || !a.il || !a.ilce || !a.mahalle || a.adres.trim().length < 5) return hata('aHata', 'Alıcı adı, il, ilçe, mahalle ve açık adres gerekli.');
    let L = [...(U.adresler || [])]; if (a.varsayilan) L = L.map((x) => ({ ...x, varsayilan: false })); if (duz >= 0) L[duz] = { ...L[duz], ...a }; else L.push(a);
    try { U = (await api('ben', 'PUT', { adresler: L })).data; adresCiz(); $('hAdrF').hidden = true; } catch (er) { hata('aHata', er.message); } };
  // Bilgiler ve şifre
  $('hBilF').onsubmit = async (ev) => { ev.preventDefault(); hata('bHata', ''); $('bOk').textContent = ''; try { U = (await api('ben', 'PUT', { ad: $('bAd').value, tel: $('bTel').value, bulten: $('bBulten').checked })).data; doldur(); $('bOk').textContent = '✓ Kaydedildi'; } catch (er) { hata('bHata', er.message); } };
  $('hSifF').onsubmit = async (ev) => { ev.preventDefault(); hata('sHata', ''); $('sOk').textContent = ''; try { await api('ben', 'PUT', { eski_sifre: $('sEski').value, yeni_sifre: $('sYeni').value }); $('sEski').value = $('sYeni').value = ''; $('sOk').textContent = '✓ Şifreniz değişti'; } catch (er) { hata('sHata', er.message); } };
  $('dSil').onclick = async (ev) => { ev.preventDefault(); hata('dHata', ''); if (!confirm('Hesabınız kalıcı olarak silinsin mi?')) return; try { await api('hesap-sil', 'POST', { sifre: $('dSifre').value }); location.href = '/'; } catch (er) { hata('dHata', er.message); } };
  $('hCikis').onclick = async () => { await fetch('/api/uye/cikis', { method: 'POST', credentials: 'same-origin' }).catch(() => {}); location.href = '/'; };
})();</script>"""
    s = s[:a] + MAIN + s[b:]
    # Eski örnek üst şerit (sahte ad ve istatistikler) kaldırılır
    i0 = s.find('<div class="hs-top">')
    if i0 > 0:
        j0 = s.find('<main', i0); s = s[:i0] + s[j0:]
    # Eski örnek Hesabım betiğinin aradığı öğeler görünmez yer tutucu olarak eklenir (hata vermesin)
    var_ = set(re.findall(r'id="([\w-]+)"', s))
    ist = set(re.findall(r"getElementById\('([\w-]+)'\)", s)) | set(re.findall(r"\$\('#([\w-]+)'\)", s)) | set(re.findall(r"querySelector\('#([\w-]+)'\)", s)) | set(re.findall(r"['\"]#([A-Za-z][\w-]*)['\"]", s))
    eksik = sorted(ist - var_)
    s = s.replace('<!-- UYELIK_HESAP -->', '<!-- UYELIK_HESAP --><div hidden aria-hidden="true">' + ''.join(f'<div id="{i}"></div>' for i in eksik) + '</div>', 1)
    s = re.sub(r'<title>[^<]*</title>', '<title>Hesabım | Tohum Express</title>', s, count=1)
    s = s.replace('</head>', CSS + '\n</head>', 1).replace('</body>', JS + '\n</body>', 1)
open(H, 'w').write(s)

# ---------- 3) Ödeme: üyeye ön doldurma, sipariş sonrası hesap oluştur ----------
O = T + 'tohumexpress-odeme.html'; s = open(O).read()
if 'UYELIK_ODEME' not in s:
    a = "no = String(d.no);"
    assert s.count(a) == 1
    s = s.replace(a, a + " window.teSonSiparis = { no: d.no, ad: veri.musteri.ad, eposta: veri.musteri.eposta, tel: veri.musteri.tel };", 1)
    b = "  window.scrollTo(0, 0);\n};"
    assert s.count(b) == 1, s.count(b)
    s = s.replace(b, "  window.scrollTo(0, 0);\n  try { window.teHesapTeklif && window.teHesapTeklif(); } catch (e) {}\n};", 1)
    s = s.replace('Üye misiniz? <a href="tohumexpress-giris.html"', 'Üye misiniz? <a href="/giris?don=/odeme" id="odGiris"')
    JS = r"""<script>/* UYELIK_ODEME */
(function () {
  const e = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  let UYE = null;
  fetch('/api/uye/ben', { credentials: 'same-origin' }).then((r) => r.ok ? r.json() : null).then((d) => { if (!d) return; UYE = d.data;
    const f = (n, v) => { const el = document.querySelector(`[name="${n}"]`); if (el && !el.value && v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); } };
    f('eposta', UYE.eposta); f('tel', String(UYE.tel || '').replace(/^\+?90/, '').replace(/^0/, '')); const p = String(UYE.ad || '').trim().split(/\s+/); f('tsoyad', p.length > 1 ? p.pop() : ''); f('tad', p.join(' '));
    const a = (UYE.adresler || []).find((x) => x.varsayilan) || (UYE.adresler || [])[0]; if (a) f('tadres', a.adres);
    const g = document.getElementById('odGiris'); if (g && g.parentElement) g.parentElement.innerHTML = `<b>${e(UYE.ad)}</b> olarak giriş yaptınız; siparişiniz hesabınıza kaydedilecek.`;
  }).catch(() => {});
  // Sipariş sonrası: üye değilse "hesap oluştur" önerisi (bilgiler siparişten gelir, yalnız şifre istenir)
  window.teHesapTeklif = function () {
    const S = window.teSonSiparis; if (UYE || !S || !S.eposta) return;
    const main = document.querySelector('main > div') || document.querySelector('main'); if (!main) return;
    const k = document.createElement('div');
    k.innerHTML = `<div id="hsTeklif" style="margin-top:22px;border:1.5px solid var(--g);border-radius:18px;padding:18px 20px;background:var(--g-s)">
      <b style="display:block;font-size:17px;margin-bottom:4px">Hesap oluşturmak ister misiniz?</b>
      <p style="margin:0 0 12px;color:var(--muted);font-size:14.5px">Yalnız bir şifre belirleyin; bu sipariş hesabınıza kaydedilir, kargo durumunu takip eder, sonraki siparişlerde adresinizi yeniden yazmazsınız.</p>
      <div style="display:grid;gap:10px;max-width:420px"><div style="font-size:14px">E-posta: <b>${e(S.eposta)}</b></div>
      <input type="password" id="hsSifre" placeholder="Şifre belirleyin (en az 8 karakter)" autocomplete="new-password" style="height:48px;border:1.5px solid var(--line);border-radius:12px;padding:0 14px;font:inherit;font-size:15px">
      <label style="display:flex;gap:10px;align-items:flex-start;font-size:13.5px;line-height:1.5"><input type="checkbox" id="hsKvkk" style="width:18px;height:18px;flex:none;margin-top:2px;accent-color:var(--g)"><span><a href="/gizlilik-politikasi" target="_blank" style="color:var(--g);text-decoration:underline">Gizlilik Politikası ve KVKK Aydınlatma Metni</a>'ni okudum; üyelik oluşturulmasını kabul ediyorum.</span></label>
      <p id="hsHata" style="display:none;background:#fef3f2;border:1px solid #fecdca;color:#b42318;border-radius:10px;padding:9px 12px;font-size:14px;margin:0"></p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button id="hsGo" style="height:46px;border:0;border-radius:12px;background:var(--g);color:#fff;font-weight:700;padding:0 18px;cursor:pointer">Hesabımı oluştur</button><button id="hsHayir" style="height:46px;border:1.5px solid var(--line);border-radius:12px;background:#fff;font-weight:700;padding:0 16px;cursor:pointer">Şimdi değil</button></div></div></div>`;
    main.appendChild(k.firstElementChild);
    const h = (m) => { const x = document.getElementById('hsHata'); x.textContent = m; x.style.display = m ? 'block' : 'none'; };
    document.getElementById('hsHayir').onclick = () => document.getElementById('hsTeklif').remove();
    document.getElementById('hsGo').onclick = async () => { h('');
      if (!document.getElementById('hsKvkk').checked) return h('Devam etmek için Gizlilik Politikası ve KVKK onayını işaretleyin.');
      if (document.getElementById('hsSifre').value.length < 8) return h('Şifre en az 8 karakter olmalı.');
      const b = document.getElementById('hsGo'); b.disabled = true;
      try { const r = await fetch('/api/uye/kayit', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ad: S.ad, eposta: S.eposta, tel: S.tel, sifre: document.getElementById('hsSifre').value, kvkk: true, siparis_no: S.no }) }); const d = await r.json().catch(() => ({}));
        if (r.status === 409) { document.getElementById('hsTeklif').innerHTML = `<b style="display:block;font-size:16px">Bu e-postayla zaten bir hesabınız var</b><p style="margin:6px 0 10px;color:var(--muted);font-size:14.5px">Siparişiniz hesabınıza kaydedildi. Görmek için giriş yapın.</p><a href="/giris?don=/hesabim" style="display:inline-block;background:var(--g);color:#fff;border-radius:12px;padding:11px 18px;font-weight:700">Giriş yap</a>`; return; }
        if (!r.ok) throw new Error(d.hata || 'Hesap oluşturulamadı.');
        document.getElementById('hsTeklif').innerHTML = `<b style="display:block;font-size:17px">✓ Hesabınız oluşturuldu</b><p style="margin:6px 0 10px;color:var(--muted);font-size:14.5px">Siparişiniz hesabınıza kaydedildi. Kargo durumunu Hesabım sayfasından takip edebilirsiniz.</p><a href="/hesabim" style="display:inline-block;background:var(--g);color:#fff;border-radius:12px;padding:11px 18px;font-weight:700">Hesabıma git</a>`;
      } catch (er) { h(er.message); b.disabled = false; } };
  };
})();</script>"""
    s = s.replace('</body>', JS + '\n</body>', 1)
open(O, 'w').write(s)

# ---------- 4) Hesap bağlantıları: /hesabim (giriş yoksa sunucu /giris'e yönlendirir) ----------
n = 0
for f in glob.glob(T + 'tohumexpress-*.html'):
    if re.search(r'panel|eposta', f): continue
    t = open(f).read(); y = re.sub(r'<a href="tohumexpress-giris\.html"( class="acc")?>', lambda m: '<a href="tohumexpress-hesabim.html"' + (m.group(1) or '') + '>', t)
    if y != t: open(f, 'w').write(y); n += 1
print('üyelik arayüzü ok', n)
