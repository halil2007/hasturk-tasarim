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

# ---------- 2) Hesabım sayfası: eski tasarım (sınıflar, simgeler, bölümler) + gerçek veri ----------
H = T + 'tohumexpress-hesabim.html'; s = open(H).read()
if 'UYELIK_HESAP2' not in s:
    a = s.index('<div class="hs-top">'); b = s.index('</main>', a) + 7
    eski = s[a:b]
    nav = re.search(r'<nav class="hs-nav" id="hsNav">.*?</nav>', eski, re.S).group(0)
    nav = nav.replace('<em id="nYor">2</em>', '<em id="uNYor" hidden></em>')
    nav = re.sub(r'<a href="tohumexpress-giris\.html">', '<a href="#" id="uCikis">', nav)
    TOP = """<div class="hs-top"><div class="wrap"><!-- UYELIK_HESAP2 -->
  <span class="hs-av" id="uAv"></span><div><h1 class="serif" id="uMerhaba">Hesabım</h1><p id="uAlt"></p></div>
  <div class="hs-stats"><a href="#siparisler"><b id="uStSip">0</b><span>sipariş</span></a><a href="#tohumlar"><b id="uStEk">0</b><span>tohumun ekim zamanı</span></a><a href="#yorumlar"><b id="uStYor">0</b><span>yorum bekliyor</span></a></div>
</div></div>"""
    MAIN = """<main class="wrap hs">
 """ + nav + """
 <div class="pn2">
  <section id="s-ozet">
   <div class="bx"><div class="bx-h"><h3>Yoldaki siparişiniz</h3><a href="#siparisler">Tüm siparişler →</a></div><div id="uAktif"><p class="empty2">Yükleniyor…</p></div></div>
   <div class="bx"><div class="bx-h"><h3>Ürünlerinizi puanlayın</h3><span style="color:var(--muted);font-size:13px">Teslim edilen ürünler</span></div><div class="rq" id="uRq"></div></div>
   <div class="bx"><div class="bx-h"><h3>Ekim zamanı gelen tohumlarınız</h3><a href="#tohumlar">Ekim takvimim →</a></div><div id="uEkOzet"></div></div>
   <div class="bx" style="background:var(--cream);border-color:transparent"><div class="row2"><div style="flex:1;min-width:220px"><b style="font-size:16px">Bir sorunuz mu var?</b><p style="margin:4px 0 0;color:var(--muted)">Ekim, bakım ya da siparişiniz hakkında bize yazın.</p></div><a class="pill wa" href="https://wa.me/905051182929" target="_blank" rel="noopener">WhatsApp'tan yazın</a><a class="pill" href="tel:+905051182929">0505 118 29 29</a></div></div>
  </section>
  <section id="s-siparisler"><h2>Siparişlerim</h2><p class="lead2">Sipariş durumu, kargo takibi ve tekrar sipariş.</p><div class="chips2" id="uSipF"></div><div id="uSipL"></div></section>
  <section id="s-tohumlar"><h2>Tohumlarım ve ekim takvimim</h2><p class="lead2">Aldığınız tohumlar ve ne zaman ekileceği.</p>
   <div class="bx" id="uTohL"></div>
   <div class="bx" style="background:var(--g-s);border-color:transparent"><div class="row2"><div style="flex:1;min-width:220px"><b>Ekim hatırlatmaları</b><p style="margin:4px 0 0;color:var(--muted);font-size:14px">Ekim zamanı yaklaşan tohumlarınız için e-posta hatırlatması almak istiyorsanız açık bırakın.</p></div><button class="tgl" id="uHat" aria-label="Ekim hatırlatmaları"></button></div></div></section>
  <section id="s-yorumlar"><h2>Yorumlarım</h2><p class="lead2">Teslim edilen ürünlerinize yorum yazabilirsiniz; yorumunuz onaylandıktan sonra ürün sayfasında yayınlanır.</p><div class="bx"><div class="bx-h"><h3>Yorum bekleyenler</h3></div><div id="uRq2"></div></div><div class="bx"><div class="bx-h"><h3>Yazdığınız yorumlar</h3></div><div id="uYorL"></div></div></section>
  <section id="s-favori"><h2>Favorilerim</h2><p class="lead2">Kalp simgesiyle işaretlediğiniz ürünler. Kalbe yeniden basarak listeden çıkarabilirsiniz.</p><div id="uFavG" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px"></div></section>
  <section id="s-alarm"><h2>Gelince haber ver</h2><p class="lead2">Stoğa girdiğinde e-postayla haber vereceğimiz ürünler.</p><div class="bx" id="uAlL"></div></section>
  <section id="s-adres"><h2>Adreslerim</h2><p class="lead2">Kayıtlı adresiniz ödeme adımında kendiliğinden gelir.</p><div class="ad" id="uAdr"></div>
   <form id="uAdrF" class="bx" hidden novalidate><div class="bx-h"><h3 id="uAdrB">Yeni adres</h3></div><div class="fg2"><label>Adres adı<input id="aBas" placeholder="Ev, iş, bahçe…"></label><label>Alıcı ad soyad<input id="aAd"></label><label>Telefon<input id="aTel" inputmode="tel" placeholder="5XX XXX XX XX"></label><label>İl<select id="aIl"><option value="">İl seçin</option></select></label><label>İlçe<select id="aIlce" disabled><option value="">Önce il seçin</option></select></label><label>Mahalle<select id="aMah" disabled><option value="">Önce ilçe seçin</option></select></label></div>
    <label class="fgt">Açık adres<textarea id="aAdr" rows="2" placeholder="Sokak, bina ve daire no"></textarea></label><label class="ckx"><input type="checkbox" id="aVar"> Varsayılan adresim olsun</label><p class="hata" id="aHata" hidden></p><div class="row2"><button class="pill pri">Kaydet</button><button type="button" class="pill" id="aVaz">Vazgeç</button></div></form></section>
  <section id="s-fatura"><h2>Fatura bilgilerim</h2><p class="lead2">Kaydettiğiniz fatura bilgisi ödeme adımında kendiliğinden gelir.</p>
   <form id="uFatF" class="bx" novalidate><div class="chips2" id="uFatTip"><button type="button" data-t="bireysel" class="on">Bireysel</button><button type="button" data-t="kurumsal">Kurumsal</button></div>
    <div class="fg2" id="uFatB"><label>Ad soyad<input id="fAd"></label><label>T.C. kimlik no <small>(isteğe bağlı)</small><input id="fTc" inputmode="numeric" maxlength="11"></label></div>
    <div class="fg2" id="uFatK" hidden><label>Firma unvanı<input id="fUnv"></label><label>Vergi dairesi<input id="fVd"></label><label>Vergi numarası<input id="fVkn" inputmode="numeric" maxlength="11"></label></div>
    <p class="hata" id="fHata" hidden></p><div class="row2" style="margin-top:12px"><button class="pill pri">Kaydet</button><span id="fOk" class="okm"></span></div></form></section>
  <section id="s-ayar"><h2>Hesap ve bildirimler</h2><p class="lead2">Bilgileriniz ve size nasıl ulaşacağımız.</p>
   <form id="uBilF" class="bx" novalidate><div class="bx-h"><h3>Kişisel bilgiler</h3></div><div class="fg2"><label>Ad soyad<input id="bAd"></label><label>Cep telefonu<input id="bTel" inputmode="tel"></label><label>E-posta<input id="bMail" disabled></label></div><p class="hata" id="bHata" hidden></p><div class="row2" style="margin-top:14px"><button class="pill pri">Kaydet</button><span id="bOk" class="okm"></span></div></form>
   <form id="uSifF" class="bx" novalidate><div class="bx-h"><h3>Şifre</h3></div><div class="fg2"><label>Mevcut şifre<input type="password" id="sEski" autocomplete="current-password"></label><label>Yeni şifre<input type="password" id="sYeni" placeholder="En az 8 karakter" autocomplete="new-password"></label></div><p class="hata" id="sHata" hidden></p><div class="row2" style="margin-top:14px"><button class="pill">Şifreyi değiştir</button><span id="sOk" class="okm"></span></div></form>
   <div class="bx"><div class="bx-h"><h3>Bildirimler</h3></div>
    <div class="nrow"><div>Sipariş ve kargo bildirimleri<small>Sipariş alındı, kargoya verildi</small></div><button class="tgl on" disabled title="Sipariş bildirimleri kapatılamaz"></button></div>
    <div class="nrow"><div>Ekim zamanı hatırlatmaları<small>Aldığınız tohumların ekim zamanı geldiğinde</small></div><button class="tgl" id="uHat2"></button></div>
    <div class="nrow"><div>“Bu ay ne ekilir?” bülteni ve yeni ürünler<small>E-posta</small></div><button class="tgl" id="uBul"></button></div></div>
   <div class="bx"><div class="row2"><div style="flex:1;min-width:220px"><b>Hesabımı sil</b><p style="margin:4px 0 0;color:var(--muted);font-size:14px">Siparişlerinizin yasal kayıtları saklanır; diğer bilgileriniz silinir.</p></div><input type="password" id="dSifre" placeholder="Şifreniz" style="height:40px;border:1.5px solid var(--line);border-radius:10px;padding:0 10px;max-width:180px"><button class="pill" id="dSil" style="color:#b42318;border-color:#f3c7c2">Hesabı sil</button></div><p class="hata" id="dHata" hidden></p></div></section>
 </div>
</main>"""
    # eski betiğin aradığı öğeler (görünmez) — hata vermesin
    eskiIdler = set(re.findall(r'id="([\w-]+)"', eski))
    s = s[:a] + TOP + '\n' + MAIN + s[b:]
    var_ = set(re.findall(r'id="([\w-]+)"', s))
    ist = (set(re.findall(r"getElementById\('([\w-]+)'\)", s)) | set(re.findall(r"\$\('#([\w-]+)'\)", s)) | set(re.findall(r"querySelector\('#([\w-]+)'\)", s)) | set(re.findall(r"['\"]#([A-Za-z][\w-]*)['\"]", s)) | eskiIdler)
    eksik = sorted(i for i in ist - var_ if not i.startswith('s-'))
    s = s.replace('<!-- UYELIK_HESAP2 -->', '<!-- UYELIK_HESAP2 --><div hidden aria-hidden="true">' + ''.join(f'<div id="{i}"></div>' for i in eksik) + '</div>', 1)
    CSS = """<style>/* UYELIK_HESAP2 */ .hs .hata { background: #fef3f2; border: 1px solid #fecdca; color: #b42318; border-radius: 10px; padding: 9px 12px; font-size: 14px; margin: 10px 0 0; } .hs .okm { color: var(--g); font-weight: 600; font-size: 14px; }
.hs .fg2 select, .hs .fgt textarea { height: 46px; border: 1.5px solid var(--line); border-radius: 12px; padding: 0 12px; font: inherit; font-size: 15px; background: #fff; width: 100%; box-sizing: border-box; } .hs .fgt { display: grid; gap: 6px; font-size: 13px; font-weight: 600; margin-top: 12px; } .hs .fgt textarea { height: auto; padding: 10px 12px; }
.hs .ckx { display: flex; gap: 8px; align-items: center; margin-top: 10px; font-size: 14px; } .hs .ckx input { width: 18px; height: 18px; accent-color: var(--g); }
.ryaz { border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 12px; margin-bottom: 10px; } .ryaz img { width: 64px; height: 64px; object-fit: contain; } .ryaz textarea { width: 100%; box-sizing: border-box; border: 1.5px solid var(--line); border-radius: 10px; padding: 8px 10px; font: inherit; font-size: 14px; min-height: 60px; margin-top: 8px; }
.ryaz .qs button.on { color: #f5a623; } .eftk { margin-top: 10px; background: #fff8e6; border: 1px solid #f3dfb0; border-radius: 10px; padding: 10px 12px; font-size: 14px; }</style>"""
    JS = r"""<script>/* UYELIK_HESAP2_JS */
(function () {
  const UR = typeof URUN !== 'undefined' ? URUN : {};
  const $ = (x) => document.getElementById(x), e = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const TL = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
  const GRS = (s) => { const u = UR[s]; return u && typeof IMG === 'function' ? IMG(u[5]) : ''; };
  const api = async (yol, yontem = 'GET', b) => { const r = await fetch('/api/uye/' + yol, { method: yontem, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); const d = await r.json().catch(() => ({})); if (r.status === 401) { location.href = '/giris?don=/hesabim'; throw new Error('oturum'); } if (!r.ok) throw new Error(d.hata || 'Bir sorun oluştu.'); return d; };
  const hata = (id, m) => { const x = $(id); if (x) { x.textContent = m; x.hidden = !m; } };
  const DUR = { yeni: ['Sipariş alındı', 'yeni'], odeme_bekleniyor: ['Ödeme bekleniyor', 'haz'], hazirlaniyor: ['Hazırlanıyor', 'haz'], kargoda: ['Kargoda', 'kar'], teslim_edildi: ['Teslim edildi', 'tes'], iptal: ['İptal edildi', 'sonra'], iade: ['İade edildi', 'sonra'] };
  const AYAD = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  let U = null, SIP = [], YOR = { bekleyen: [], yazilan: [] }, sf = 'all';
  // Bölüm geçişi (eski tasarımdaki gibi)
  const go = () => { const k = (location.hash || '#ozet').slice(1), var_ = !!$('s-' + k), kk = var_ ? k : 'ozet'; document.querySelectorAll('.pn2 > section').forEach((x) => x.classList.toggle('on', x.id === 's-' + kk)); document.querySelectorAll('#hsNav a[data-k]').forEach((a) => a.classList.toggle('on', a.dataset.k === kk)); };
  addEventListener('hashchange', () => setTimeout(go, 0)); setTimeout(go, 0);
  // Üst şerit
  const ust = () => { const p = String(U.ad || '').trim().split(/\s+/); $('uAv').textContent = ((p[0] || '')[0] || '') + (p.length > 1 ? p[p.length - 1][0] : ''); $('uMerhaba').textContent = 'Merhaba ' + (p[0] || '') + ' 🌱';
    const a = (U.adresler || []).find((x) => x.varsayilan) || (U.adresler || [])[0]; $('uAlt').textContent = [new Date(U.olusturma).getFullYear() + " yılından beri bizimlesiniz", a ? a.il + ' / ' + a.ilce : U.eposta].join(' · '); };
  // Siparişler
  const tkp = (o) => { const k = o.kargo_bilgi; return k && k.tracking_number ? `<div class="eftk" style="background:var(--g-s);border-color:transparent">Kargo: <b>${e(k.carrier || '')}</b> · Takip no: <b>${e(k.tracking_number)}</b>${k.tracking_url && /^https:\/\//.test(k.tracking_url) ? ` · <a href="${e(k.tracking_url)}" target="_blank" rel="noopener" style="color:var(--g);font-weight:700">Kargomu takip et ↗</a>` : ''}</div>` : ''; };
  const iban = (o) => o.odeme === 'eft' && o.durum === 'odeme_bekleniyor' ? `<div class="eftk"><b>Havale / EFT bilgileri</b><br>Hesap adı: Hastürk Gübre Sanayi Ticaret Limited Şirketi<br>IBAN: <b>TR63 0020 9000 0207 5858 0000 01</b> · Tutar: <b>${TL(o.toplam)}</b><br>Açıklamaya sipariş numaranızı (<b>${e(o.no)}</b>) yazın.</div>` : '';
  const thumbs = (o) => `<div class="thumbs2">${o.kalemler.map((x) => { const s = String(x.slug || '').split('|')[0], g = GRS(s); return g ? `<a href="/${e(s)}" title="${e(x.ad)} × ${x.adet}"><img src="${e(g)}" alt=""></a>` : ''; }).join('')}</div>`;
  const sipCiz = () => {
    const F = [['all', 'Tümü'], ['aktif', 'Devam eden'], ['tes', 'Teslim edildi']], gec = (o) => sf === 'all' || (sf === 'tes' ? o.durum === 'teslim_edildi' : !['teslim_edildi', 'iptal', 'iade'].includes(o.durum));
    $('uSipF').innerHTML = F.map(([k, l]) => `<button data-k="${k}" class="${k === sf ? 'on' : ''}">${l}</button>`).join('');
    const L = SIP.filter(gec); const bekS = new Set(YOR.bekleyen.map((x) => x.slug));
    $('uSipL').innerHTML = L.map((o) => { const [dl, dc] = DUR[o.durum] || [o.durum, ''];
      return `<div class="ord"><div class="ord-h"><div>Sipariş<b>#${e(o.no)}</b></div><div>Tarih<b>${e(new Date(o.tarih).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }))}</b></div><div>Tutar<b>${TL(o.toplam)}</b></div><div>${o.kalemler.length} ürün<b>${o.odeme === 'eft' ? 'Havale / EFT' : o.odeme === 'kapida' ? 'Kapıda ödeme' : o.odeme === 'kart' ? 'Kart' : 'Ödendi'}</b></div><span class="st3 ${dc}">${e(dl)}</span></div>
      <div class="ord-b" style="display:block"><ul style="list-style:none;padding:0;margin:0 0 10px;display:grid;gap:4px;font-size:14.5px">${o.kalemler.map((x) => `<li style="display:flex;justify-content:space-between;gap:10px"><span>${x.slug ? `<a href="/${e(String(x.slug).split('|')[0])}" style="color:inherit">${e(x.ad)}</a>` : e(x.ad)} × ${x.adet}</span><span>${TL(x.birim * x.adet)}</span></li>`).join('')}</ul>
      ${tkp(o)}${iban(o)}<div class="row2" style="margin-top:10px">${thumbs(o)}<span style="margin-left:auto"></span><button class="pill pri" data-tekrar="${e(o.no)}">Tekrar sipariş ver</button>${o.durum === 'teslim_edildi' && o.kalemler.some((x) => bekS.has(String(x.slug || '').split('|')[0])) ? '<a class="pill" href="#yorumlar">★ Yorum yap</a>' : ''}</div></div></div>`; }).join('') || '<p class="empty2">Bu filtrede siparişiniz yok.</p>';
    const ak = SIP.find((o) => ['kargoda', 'hazirlaniyor', 'yeni', 'odeme_bekleniyor'].includes(o.durum));
    $('uAktif').innerHTML = ak ? `<div class="row2" style="margin-bottom:6px"><b style="font-size:16px">#${e(ak.no)}</b><span class="st3 ${(DUR[ak.durum] || [])[1] || ''}">${e((DUR[ak.durum] || [ak.durum])[0])}</span><span style="color:var(--muted);font-size:14px">${TL(ak.toplam)}</span></div>${tkp(ak)}${iban(ak)}<div class="row2" style="margin-top:8px">${thumbs(ak)}<span style="margin-left:auto"></span><a class="pill" href="#siparisler">Ayrıntı</a></div>` : '<p class="empty2">Yolda siparişiniz yok.</p>';
    $('uStSip').textContent = SIP.length;
  };
  $('uSipF').onclick = (ev) => { const b = ev.target.closest('button'); if (b) { sf = b.dataset.k; sipCiz(); } };
  $('uSipL').onclick = (ev) => { const b = ev.target.closest('[data-tekrar]'); if (!b) return; const o = SIP.find((x) => String(x.no) === b.dataset.tekrar); if (!o) return;
    let S = []; try { S = JSON.parse(sessionStorage.getItem('teSepet') || '[]'); } catch (er) {}
    o.kalemler.forEach((x) => { const k = x.slug; if (!k || !UR[String(k).split('|')[0]]) return; const i = S.findIndex((y) => y[0] === k); if (i < 0) S.push([k, x.adet]); else S[i][1] += x.adet; });
    try { sessionStorage.setItem('teSepet', JSON.stringify(S)); } catch (er) {} location.href = '/sepet'; };
  // Tohumlarım: satın alınan tohumlar ve ekim ayları
  const tohumlar = () => {
    const simdi = new Date().getMonth() + 1, TR = typeof TURU !== 'undefined' ? TURU : {}, T2 = typeof TUR2 !== 'undefined' ? TUR2 : {};
    const sl = [...new Set(SIP.filter((o) => !['iptal', 'iade'].includes(o.durum)).flatMap((o) => o.kalemler.map((x) => String(x.slug || '').split('|')[0])))].filter((s) => TR[s] && T2[TR[s]] && T2[TR[s]].aylar.length && UR[s]);
    const L = sl.map((s) => { const t = T2[TR[s]], ay = [...new Set(t.aylar.flatMap((a) => [...(a.t || []), ...(a.d || [])]))].sort((a, b) => a - b), ileri = ay.map((m) => (m - simdi + 12) % 12).sort((a, b) => a - b)[0], ilk = ay.find((m) => (m - simdi + 12) % 12 === ileri); return { s, t, ileri, ilk }; }).sort((a, b) => a.ileri - b.ileri);
    const ne = (x) => x.ileri === 0 ? ['simdi', 'Ekim zamanı!'] : x.ileri === 1 ? ['yakin', 'Gelecek ay'] : ['sonra', AYAD[x.ilk - 1] + ' ayında'];
    const satir = (x) => `<div class="sw2"><a href="/${e(x.s)}"><img src="${e(GRS(x.s))}" alt=""></a><div><b><a href="/${e(x.s)}" style="color:inherit">${e(UR[x.s][0])}</a></b><small>${[x.t.ad, x.t.derinlik && x.t.derinlik + ' derinlik', x.t.cimlenme && x.t.cimlenme + ' çimlenme'].filter(Boolean).map(e).join(' · ')}</small><div class="mo">${AYAD.map((a, i) => { const m = i + 1, T = x.t.aylar.some((y) => (y.t || []).includes(m)), D = x.t.aylar.some((y) => (y.d || []).includes(m)); return `<i class="${T ? 't' : D ? 'd' : ''}${m === simdi ? ' now' : ''}" title="${a}"></i>`; }).join('')}</div></div><span class="when ${ne(x)[0]}">${ne(x)[1]}</span></div>`;
    $('uTohL').innerHTML = L.length ? L.map(satir).join('') + '<p style="color:var(--muted);font-size:12.5px;margin:12px 0 0">Yeşil: tohum ekimi · turuncu: fide dikimi · çerçeveli: bu ay</p>' : '<p class="empty2">Siparişlerinizde ekim takvimi olan tohum yok. <a href="/kategori?k=sebze" style="color:var(--g);font-weight:700">Tohumlara göz atın →</a></p>';
    const yak = L.filter((x) => x.ileri <= 1); $('uEkOzet').innerHTML = (yak.length ? yak.map(satir).join('') : '<p class="empty2">Bu ay ve gelecek ay ekim zamanı gelen tohumunuz yok.</p>') + '<div class="row2" style="margin-top:10px"><a class="pill" href="/#planla">Bu ay başka ne ekilir? →</a></div>';
    $('uStEk').textContent = yak.length;
  };
  // Yorumlar
  const yildiz = (s) => `<div class="qs" data-s="${e(s)}">${[1, 2, 3, 4, 5].map((y) => `<button type="button" data-y="${y}" aria-label="${y} yıldız">★</button>`).join('')}</div>`;
  const yorumCiz = () => {
    const B = YOR.bekleyen, ad = (x) => (UR[x.slug] || [x.ad])[0];
    $('uRq').innerHTML = B.slice(0, 3).map((x) => `<div class="c"><img src="${e(GRS(x.slug))}" alt=""><b>${e(ad(x))}</b><a class="pill" href="#yorumlar" style="font-size:13px">★ Yorum yaz</a></div>`).join('') || '<p class="empty2" style="grid-column:1/-1">Puanlanacak ürününüz yok. Siparişiniz teslim edilince burada görünür.</p>';
    $('uRq2').innerHTML = B.map((x) => `<div class="ryaz" data-s="${e(x.slug)}"><img src="${e(GRS(x.slug))}" alt=""><div><b>${e(ad(x))}</b><small style="display:block;color:var(--muted)">Sipariş #${e(x.siparis_no)}</small>${yildiz(x.slug)}<textarea maxlength="1000" placeholder="Çimlenme nasıldı? Ürün beklentinizi karşıladı mı? (isteğe bağlı)"></textarea><div class="row2" style="margin-top:8px"><button class="pill pri" data-yg="${e(x.slug)}">Yorumu gönder</button><span class="okm"></span></div></div></div>`).join('') || '<p class="empty2">Yorum bekleyen ürününüz yok.</p>';
    const DY = { bekliyor: ['Onay bekliyor', 'haz'], onayli: ['Yayında', 'tes'], red: ['Yayınlanmadı', 'sonra'] };
    $('uYorL').innerHTML = YOR.yazilan.map((y) => `<div class="rv2"><img src="${e(GRS(y.slug))}" alt=""><div><b>${e((UR[y.slug] || [y.urun_ad])[0])}</b><div class="s">${'★'.repeat(y.puan)}</div>${y.metin ? `<p>${e(y.metin)}</p>` : ''}<small style="color:var(--muted)">${e(new Date(y.tarih).toLocaleDateString('tr-TR'))}</small></div><span class="st3 ${(DY[y.durum] || [])[1] || ''}">${e((DY[y.durum] || [y.durum])[0])}</span></div>`).join('') || '<p class="empty2">Henüz yorum yazmadınız.</p>';
    $('uStYor').textContent = B.length; const n = $('uNYor'); n.textContent = B.length; n.hidden = !B.length;
  };
  $('uRq2').addEventListener('click', async (ev) => {
    const y = ev.target.closest('.qs button'); if (y) { ev.stopPropagation(); const q = y.parentElement; q.dataset.p = y.dataset.y; q.querySelectorAll('button').forEach((x) => x.classList.toggle('on', +x.dataset.y <= +y.dataset.y)); return; }
    const g = ev.target.closest('[data-yg]'); if (!g) return; ev.stopPropagation(); const kut = g.closest('.ryaz'), p = +(kut.querySelector('.qs').dataset.p || 0), ok = kut.querySelector('.okm');
    if (!p) { ok.style.color = '#b42318'; ok.textContent = 'Önce yıldız verin'; return; }
    g.disabled = true; try { await api('yorum', 'POST', { slug: g.dataset.yg, puan: p, metin: kut.querySelector('textarea').value }); YOR = (await api('yorumlar')).data; yorumCiz(); sipCiz(); } catch (er) { ok.style.color = '#b42318'; ok.textContent = er.message; g.disabled = false; } });
  // Favoriler: bu cihazdaki kalpler + hesaptaki liste birleştirilir
  const FAVK = 'teFavori';
  const favCiz = () => { let L = []; try { L = JSON.parse(localStorage.getItem(FAVK) || '[]'); } catch (er) {} L = L.filter((s) => UR[s]);
    $('uFavG').innerHTML = (typeof card === 'function' ? L.map((s) => card(s)).join('') : '') || '<p style="color:var(--muted);grid-column:1/-1">Henüz favori ürününüz yok. Ürün kartlarındaki ve ürün sayfasındaki kalbe basarak ekleyebilirsiniz.</p>'; };
  const favEsitle = async () => { let L = []; try { L = JSON.parse(localStorage.getItem(FAVK) || '[]'); } catch (er) {} const B = [...new Set([...L, ...(U.favoriler || [])])];
    try { localStorage.setItem(FAVK, JSON.stringify(B)); } catch (er) {} if (B.length !== (U.favoriler || []).length) api('ben', 'PUT', { favoriler: B }).then((d) => { U = d.data; }).catch(() => {}); favCiz(); };
  document.addEventListener('favori', () => setTimeout(() => { favCiz(); let L = []; try { L = JSON.parse(localStorage.getItem(FAVK) || '[]'); } catch (er) {} api('ben', 'PUT', { favoriler: L }).then((d) => { U = d.data; }).catch(() => {}); }, 0));
  // Gelince haber ver
  const alarm = async () => { try { const L = (await api('haberler')).data; $('uAlL').innerHTML = L.map((x) => `<div class="sw2"><a href="/${e(x.slug)}"><img src="${e(GRS(x.slug))}" alt=""></a><div><b>${e((UR[x.slug] || [x.slug])[0])}${x.secenek ? ' – ' + e(x.secenek) : ''}</b><small>${UR[x.slug] && UR[x.slug][4] ? 'Stoğa girdi · <a href="/' + e(x.slug) + '" style="color:var(--g);font-weight:700">Ürüne git</a>' : 'Şu an stokta yok · stoğa girince e-posta gönderilir'}</small></div><button class="pill" data-alc="${e(x.slug)}" data-alv="${e(x.secenek)}">Listeden çıkar</button></div>`).join('') || '<p class="empty2">Listeniz boş. Stokta olmayan ürünlerde "Gelince haber ver"e basarak ekleyebilirsiniz.</p>'; } catch (er) {} };
  $('uAlL').onclick = async (ev) => { const b = ev.target.closest('[data-alc]'); if (!b) return; b.disabled = true; try { await api('haberler', 'DELETE', { slug: b.dataset.alc, secenek: b.dataset.alv }); alarm(); } catch (er) { b.disabled = false; } };
  // Adresler
  let duz = -1;
  const adresCiz = () => { const L = U.adresler || []; $('uAdr').innerHTML = L.map((a, i) => `<div class="c${a.varsayilan ? ' def' : ''}">${a.varsayilan ? '<span class="tag2">Varsayılan</span>' : ''}<b>${e(a.baslik)}</b><p>${e(a.ad)}<br>${e([a.mahalle, a.adres].filter(Boolean).join(' '))}<br>${e(a.ilce)} / ${e(a.il)}<br>${e(a.tel)}</p><div class="row2"><button class="pill" data-ad="${i}">Düzenle</button>${a.varsayilan ? '' : `<button class="pill" data-av="${i}">Varsayılan yap</button>`}<button class="pill" data-as="${i}">Sil</button></div></div>`).join('') + '<button class="add" id="uAdrYeni">+ Yeni adres ekle</button>'; };
  const AD = {}; const al = (u) => AD[u] || (AD[u] = fetch(u).then((r) => r.json()));
  const sec = (el, L, bos) => { el.innerHTML = `<option value="">${bos}</option>` + L.map((x) => `<option value="${e(x[0])}">${e(x[1])}</option>`).join(''); el.disabled = !L.length; };
  al('/adres/iller.json').then((L) => sec($('aIl'), L.map(([p, a]) => [p + '|' + a, a]), 'İl seçin')).catch(() => {});
  $('aIl').onchange = async () => { sec($('aMah'), [], 'Önce ilçe seçin'); const v = $('aIl').value; if (!v) return sec($('aIlce'), [], 'Önce il seçin'); const d = await al('/adres/' + v.split('|')[0] + '.json'); sec($('aIlce'), Object.keys(d).sort((a, b) => a.localeCompare(b, 'tr')).map((x) => [x, x]), 'İlçe seçin'); };
  $('aIlce').onchange = async () => { const v = $('aIl').value, i = $('aIlce').value; if (!i) return sec($('aMah'), [], 'Önce ilçe seçin'); const d = await al('/adres/' + v.split('|')[0] + '.json'); sec($('aMah'), (d[i] || []).map(([m]) => [m, m]), 'Mahalle seçin'); };
  const formAc = async (a) => { $('uAdrF').hidden = false; $('uAdrB').textContent = a ? 'Adresi düzenle' : 'Yeni adres'; hata('aHata', ''); $('aBas').value = a ? a.baslik : ''; $('aAd').value = a ? a.ad : (U.ad || ''); $('aTel').value = a ? a.tel : (U.tel || ''); $('aAdr').value = a ? a.adres : ''; $('aVar').checked = a ? a.varsayilan : !(U.adresler || []).length;
    $('aIl').value = ''; await $('aIl').onchange(); if (a) { const o = [...$('aIl').options].find((x) => x.textContent === a.il); if (o) { $('aIl').value = o.value; await $('aIl').onchange(); $('aIlce').value = a.ilce; await $('aIlce').onchange(); $('aMah').value = a.mahalle; } }
    $('uAdrF').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const adresKaydet = async (L) => { U = (await api('ben', 'PUT', { adresler: L })).data; adresCiz(); ust(); };
  $('uAdr').onclick = async (ev) => { if (ev.target.id === 'uAdrYeni') { duz = -1; return formAc(null); } const d = ev.target.closest('[data-ad]'), v = ev.target.closest('[data-av]'), s = ev.target.closest('[data-as]');
    if (d) { duz = +d.dataset.ad; formAc(U.adresler[duz]); }
    if (v) await adresKaydet(U.adresler.map((x, i) => ({ ...x, varsayilan: i === +v.dataset.av })));
    if (s && confirm('Bu adres silinsin mi?')) await adresKaydet(U.adresler.filter((_, i) => i !== +s.dataset.as)); };
  $('aVaz').onclick = () => { $('uAdrF').hidden = true; };
  $('uAdrF').onsubmit = async (ev) => { ev.preventDefault(); hata('aHata', '');
    const a = { baslik: $('aBas').value || 'Adres', ad: $('aAd').value, tel: $('aTel').value, il: ($('aIl').value.split('|')[1] || ''), ilce: $('aIlce').value, mahalle: $('aMah').value, adres: $('aAdr').value, varsayilan: $('aVar').checked };
    if (a.ad.trim().length < 3 || !a.il || !a.ilce || !a.mahalle || a.adres.trim().length < 5) return hata('aHata', 'Alıcı adı, il, ilçe, mahalle ve açık adres gerekli.');
    let L = [...(U.adresler || [])]; if (a.varsayilan) L = L.map((x) => ({ ...x, varsayilan: false })); if (duz >= 0) L[duz] = { ...L[duz], ...a }; else L.push(a);
    try { await adresKaydet(L); $('uAdrF').hidden = true; } catch (er) { hata('aHata', er.message); } };
  // Fatura
  let fTip = 'bireysel';
  const fatTip = (t) => { fTip = t; $('uFatB').hidden = t !== 'bireysel'; $('uFatK').hidden = t === 'bireysel'; document.querySelectorAll('#uFatTip button').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); };
  $('uFatTip').onclick = (ev) => { const b = ev.target.closest('button'); if (b) fatTip(b.dataset.t); };
  const fatDoldur = () => { const f = U.fatura || {}; fatTip(f.tip === 'kurumsal' ? 'kurumsal' : 'bireysel'); $('fAd').value = f.ad || U.ad || ''; $('fTc').value = f.tckn || ''; $('fUnv').value = f.unvan || ''; $('fVd').value = f.vd || ''; $('fVkn').value = f.vkn || ''; };
  $('uFatF').onsubmit = async (ev) => { ev.preventDefault(); hata('fHata', ''); $('fOk').textContent = '';
    const f = fTip === 'kurumsal' ? { tip: 'kurumsal', unvan: $('fUnv').value, vd: $('fVd').value, vkn: $('fVkn').value } : { tip: 'bireysel', ad: $('fAd').value, tckn: $('fTc').value };
    if (fTip === 'kurumsal' && (!f.unvan.trim() || !f.vd.trim() || String(f.vkn).replace(/\D/g, '').length < 10)) return hata('fHata', 'Unvan, vergi dairesi ve 10–11 haneli vergi numarası gerekli.');
    if (fTip === 'bireysel' && f.tckn && String(f.tckn).replace(/\D/g, '').length !== 11) return hata('fHata', 'T.C. kimlik numarası 11 haneli olmalı.');
    try { U = (await api('ben', 'PUT', { fatura: f })).data; $('fOk').textContent = '✓ Kaydedildi'; } catch (er) { hata('fHata', er.message); } };
  // Hesap ve bildirimler
  const bilDoldur = () => { $('bAd').value = U.ad || ''; $('bTel').value = U.tel || ''; $('bMail').value = U.eposta; ['uHat', 'uHat2'].forEach((i) => $(i).classList.toggle('on', U.ekim_hatirlatma !== false)); $('uBul').classList.toggle('on', !!U.bulten); };
  $('uBilF').onsubmit = async (ev) => { ev.preventDefault(); hata('bHata', ''); $('bOk').textContent = ''; try { U = (await api('ben', 'PUT', { ad: $('bAd').value, tel: $('bTel').value })).data; ust(); $('bOk').textContent = '✓ Kaydedildi'; } catch (er) { hata('bHata', er.message); } };
  $('uSifF').onsubmit = async (ev) => { ev.preventDefault(); hata('sHata', ''); $('sOk').textContent = ''; try { await api('ben', 'PUT', { eski_sifre: $('sEski').value, yeni_sifre: $('sYeni').value }); $('sEski').value = $('sYeni').value = ''; $('sOk').textContent = '✓ Şifreniz değişti'; } catch (er) { hata('sHata', er.message); } };
  const tglKaydet = async (alan, deger) => { try { U = (await api('ben', 'PUT', { [alan]: deger })).data; bilDoldur(); } catch (er) { alert(er.message); } };
  ['uHat', 'uHat2'].forEach((i) => { $(i).onclick = (ev) => { ev.preventDefault(); tglKaydet('ekim_hatirlatma', !$(i).classList.contains('on')); }; });
  $('uBul').onclick = (ev) => { ev.preventDefault(); tglKaydet('bulten', !$('uBul').classList.contains('on')); };
  $('dSil').onclick = async (ev) => { ev.preventDefault(); hata('dHata', ''); if (!confirm('Hesabınız kalıcı olarak silinsin mi?')) return; try { await api('hesap-sil', 'POST', { sifre: $('dSifre').value }); location.href = '/'; } catch (er) { hata('dHata', er.message); } };
  $('uCikis').onclick = async (ev) => { ev.preventDefault(); await fetch('/api/uye/cikis', { method: 'POST', credentials: 'same-origin' }).catch(() => {}); location.href = '/'; };
  // Yükle
  api('ben').then((d) => { U = d.data; ust(); adresCiz(); fatDoldur(); bilDoldur(); favEsitle(); }).catch(() => {});
  Promise.all([api('siparisler'), api('yorumlar')]).then(([a, b]) => { SIP = a.data; YOR = b.data; sipCiz(); tohumlar(); yorumCiz(); }).catch(() => {});
  alarm(); favCiz();
})();</script>"""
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
    const fa = UYE.fatura; if (fa) { if (fa.tip === 'kurumsal') { f('unvan', fa.unvan); f('vd', fa.vd); f('vkn', fa.vkn); } else { f('tckn', fa.tckn); } }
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

# ---------- 3b) Ödeme: iletişim izni kutusu siparişle gönderilir ----------
s = open(O).read()
if 'ILETISIM_IZNI' not in s:
    a1 = '<label class="chk full"><input type="checkbox">Ekim zamanı hatırlatmaları'
    assert s.count(a1) == 1
    s = s.replace(a1, '<label class="chk full"><input type="checkbox" id="izin"><!-- ILETISIM_IZNI -->Ekim zamanı hatırlatmaları', 1)
    a2 = "not: v('not') };"
    assert s.count(a2) == 1
    s = s.replace(a2, "not: v('not'), iletisim_izni: !!(document.getElementById('izin') || {}).checked };", 1)
    open(O, 'w').write(s)

# ---------- 3c) Altbilgi "Abone ol": gerçek kayıt ----------
ABONE_JS = r"""<script>/* ABONE_FORM */ document.querySelectorAll('form.te-abone').forEach((f) => f.addEventListener('submit', async (e) => { e.preventDefault(); const i = f.querySelector('input'), b = f.querySelector('button'), n = f.parentElement.querySelector('.te-abone-n');
  const v = (i.value || '').trim(); if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)) { i.focus(); if (n) n.textContent = 'Geçerli bir e-posta adresi yazın.'; return; } b.disabled = true;
  try { const r = await fetch('/api/abone', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ eposta: v }) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.hata || 'Kaydedilemedi'); f.innerHTML = '<b style="color:#fff">✓ Abone oldunuz. Teşekkürler!</b>'; if (n) n.textContent = 'İstediğiniz zaman e-postalardaki bağlantıyla ayrılabilirsiniz.'; }
  catch (er) { b.disabled = false; if (n) n.textContent = er.message; } }));</script>"""
for f in glob.glob(T + 'tohumexpress-*.html'):
    if re.search(r'panel|eposta', f): continue
    t2 = open(f).read()
    if 'ABONE_FORM' in t2: continue
    a3 = '<form onsubmit="return false"><input type="email" placeholder="E-posta adresiniz" aria-label="E-posta adresiniz"><button>Abone ol</button></form>'
    if a3 not in t2: continue
    t2 = t2.replace(a3, '<div><form class="te-abone" novalidate><input type="email" placeholder="E-posta adresiniz" aria-label="E-posta adresiniz" autocomplete="email"><button>Abone ol</button></form><small class="te-abone-n" style="display:block;margin-top:8px;font-size:12px;color:rgba(255,255,255,.65);max-width:440px">Abone olarak ekim hatırlatmaları ve yeni ürünlerle ilgili e-posta almayı kabul edersiniz; istediğiniz zaman ayrılabilirsiniz.</small></div>', 1)
    t2 = t2.replace('</body>', ABONE_JS + '\n</body>', 1)
    open(f, 'w').write(t2)

# ---------- 4) Hesap bağlantıları: /hesabim (giriş yoksa sunucu /giris'e yönlendirir) ----------
n = 0
for f in glob.glob(T + 'tohumexpress-*.html'):
    if re.search(r'panel|eposta', f): continue
    t = open(f).read(); y = re.sub(r'<a href="tohumexpress-giris\.html"( class="acc")?>', lambda m: '<a href="tohumexpress-hesabim.html"' + (m.group(1) or '') + '>', t)
    if y != t: open(f, 'w').write(y); n += 1
print('üyelik arayüzü ok', n)
