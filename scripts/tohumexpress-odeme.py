import re
S='/tmp/claude-0/-home-user-hasturk-tasarim/9bcdfcf6-a401-5bad-947a-f41bd64ca3e4/scratchpad'
exec(open(S+'/sepet.py').read().split('# ---------- 1) Ürün sayfasına çekmece ----------')[0])
iller=['Adana','Ankara','Antalya','Bursa','Gaziantep','İstanbul','İzmir','Kocaeli','Konya','Mersin','Samsun','Tekirdağ','Trabzon']
il_opts='<option value="">Seçin</option>'+''.join(f'<option>{i}</option>' for i in iller)
LOCK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'
SHIELD='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3 4 6v6c0 5 3.4 8.3 8 9 4.6-.7 8-4 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>'
def adres(p, tel=True):
    return f"""
      <label class="f"><span>Ad</span><input name="{p}ad" required autocomplete="given-name"></label>
      <label class="f"><span>Soyad</span><input name="{p}soyad" required autocomplete="family-name"></label>
      {f'<label class="f full"><span>Alıcının cep telefonu <em>(kargo görevlisi arayabilir)</em></span><div class="tel"><span>+90</span><input name="{p}tel" required inputmode="tel" placeholder="5XX XXX XX XX"></div></label>' if tel else ''}
      <label class="f"><span>İl</span><select name="{p}il" required data-il>{il_opts}</select></label>
      <label class="f"><span>İlçe</span><select name="{p}ilce" required data-ilce disabled><option value="">Önce il seçin</option></select></label>
      <label class="f full"><span>Mahalle</span><select name="{p}mah" required data-mah disabled><option value="">Önce ilçe seçin</option></select></label>
      <label class="f full"><span>Açık adres</span><textarea name="{p}adres" required placeholder="Sokak / cadde, bina no, daire no, kat"></textarea></label>
      <label class="f"><span>Posta kodu <em>(isteğe bağlı)</em></span><input name="{p}posta" inputmode="numeric" maxlength="5" autocomplete="postal-code" placeholder="34000"></label>"""

CSS = CART_CSS + """
  body { background: #fff; }
  .chead { background: #fff; border-bottom: 1px solid var(--line); }
  .chead .wrap { display: flex; align-items: center; justify-content: space-between; height: 76px; }
  .chead .safe2 { display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--g); font-weight: 600; }
  .chead .safe2 svg { width: 20px; height: 20px; }
  .ckg { display: grid; grid-template-columns: minmax(0, 1fr) 400px; gap: 32px; align-items: start; padding: 28px 0 70px; max-width: 1140px; margin: 0 auto; }
  .ckg > div { min-width: 0; }
  /* adımlar */
  .stp { background: #fff; border: 1px solid var(--line); border-radius: 18px; margin-bottom: 12px; overflow: hidden; transition: box-shadow .2s; }
  .stp.on { border-color: #cfdcc6; box-shadow: 0 10px 30px rgba(15,66,32,.07); }
  .sh { display: flex; align-items: center; gap: 12px; padding: 18px 22px; }
  .sh .n { width: 30px; height: 30px; border-radius: 50%; background: #e9ece7; color: var(--muted); font-weight: 700; font-size: 14px; display: grid; place-items: center; flex: none; }
  .stp.on .sh .n { background: var(--g); color: #fff; }
  .stp.done .sh .n { background: var(--g-s); color: var(--g); font-size: 0; }
  .stp.done .sh .n::after { content: "✓"; font-size: 15px; }
  .sh h2 { margin: 0; font-size: 17.5px; color: #8a8f86; }
  .stp.on .sh h2, .stp.done .sh h2 { color: var(--ink); }
  .sh .sum1 { flex: 1; min-width: 0; font-size: 13.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: none; }
  .stp.done .sh .sum1 { display: block; }
  .sh .ed { display: none; border: 0; background: none; color: var(--g); font-weight: 700; font-size: 14px; margin-left: auto; }
  .stp.done .sh .ed { display: block; }
  .sb { display: none; padding: 0 22px 22px 64px; }
  .stp.on .sb { display: block; }
  .fg { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 14px; }
  .fg .full { grid-column: 1 / -1; }
  label.f { display: grid; gap: 6px; font-size: 13px; font-weight: 600; color: #3a453c; align-content: start; }
  label.f em { font-style: normal; color: var(--muted); font-weight: 400; }
  .f input, .f select, .f textarea { height: 50px; border: 1.5px solid var(--line); border-radius: 12px; padding: 0 14px; font: inherit; font-size: 15px; background: #fff; color: var(--ink); width: 100%; transition: border-color .15s, box-shadow .15s; }
  .f select:disabled { background: #f5f7f4; color: #98a196; }
  .f textarea { height: 86px; padding: 12px 14px; resize: vertical; }
  .f input:focus, .f select:focus, .f textarea:focus { outline: none; border-color: var(--g); box-shadow: 0 0 0 3px rgba(29,107,52,.12); }
  .f.err input, .f.err select, .f.err textarea { border-color: #d0453a; background: #fff8f7; }
  .f .msg { display: none; color: #c0392b; font-weight: 500; font-size: 12px; } .f.err .msg { display: block; }
  .hint { font-weight: 400; font-size: 12px; color: var(--muted); }
  .tel { display: flex; } .tel span { height: 50px; display: grid; place-items: center; padding: 0 12px; border: 1.5px solid var(--line); border-right: 0; border-radius: 12px 0 0 12px; background: var(--cream); font-weight: 600; } .tel input { border-radius: 0 12px 12px 0; }
  .chk { display: flex; gap: 10px; align-items: flex-start; font-size: 14px; cursor: pointer; line-height: 1.45; }
  .chk input { width: 19px; height: 19px; accent-color: var(--g); margin-top: 1px; flex: none; }
  .chk a { color: var(--g); text-decoration: underline; font-weight: 600; }
  .navr { display: flex; gap: 10px; align-items: center; margin-top: 20px; }
  .navr .nx { margin-top: 0; }
  .bk { height: 52px; padding: 0 20px; border: 1.5px solid var(--line); background: #fff; border-radius: 14px; font-weight: 600; color: var(--g-dd); font-size: 15px; }
  .bk:hover { border-color: var(--g); }
  .nx { margin-top: 20px; height: 52px; padding: 0 34px; border: 0; border-radius: 14px; background: var(--g); color: #fff; font-weight: 700; font-size: 15.5px; }
  .nx:hover { background: var(--g-d); }
  .seg { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 16px; }
  .seg label { border: 1.5px solid var(--line); border-radius: 14px; padding: 14px 16px; cursor: pointer; display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; align-items: center; }
  .seg input { accent-color: var(--g); width: 18px; height: 18px; grid-row: span 2; }
  .seg b { font-size: 15px; } .seg small { color: var(--muted); font-size: 12.5px; }
  .seg label:has(input:checked) { border-color: var(--g); background: #f6faf3; }
  .fat .kur, .fat[data-t="k"] .bir { display: none; } .fat[data-t="k"] .kur { display: grid; }
  .same { margin-top: 16px; background: var(--cream); border-radius: 14px; padding: 14px 16px; }
  .same .addr { font-size: 13.5px; color: var(--muted); margin: 6px 0 0 29px; }
  .faddr { display: none; margin-top: 14px; } .faddr.on { display: grid; }
  .opt { border: 1.5px solid var(--line); border-radius: 14px; padding: 14px 16px; display: flex; gap: 12px; align-items: center; cursor: pointer; margin-bottom: 10px; }
  .opt input { accent-color: var(--g); width: 18px; height: 18px; flex: none; }
  .opt div { flex: 1; } .opt b { display: block; font-size: 15px; } .opt small { color: var(--muted); font-size: 13px; }
  .opt .pr2 { font-weight: 700; }
  .opt:has(input:checked) { border-color: var(--g); background: #f6faf3; }
  /* ödeme adımı */
  .review { border: 1px solid var(--line); border-radius: 14px; margin-bottom: 18px; }
  .review div { display: grid; grid-template-columns: 130px 1fr auto; gap: 10px; padding: 11px 14px; font-size: 13.5px; border-bottom: 1px solid #eef1ec; }
  .review div:last-child { border-bottom: 0; }
  .review span { color: var(--muted); } .review button { border: 0; background: none; color: var(--g); font-weight: 700; font-size: 13px; }
  .secure { display: flex; gap: 12px; align-items: center; background: #f1f7ec; border: 1px solid #d6e6cc; border-radius: 14px; padding: 12px 16px; margin-bottom: 16px; font-size: 13.5px; color: #2d4a33; }
  .secure svg { width: 28px; height: 28px; color: var(--g); flex: none; }
  .secure b { display: block; font-size: 14.5px; color: var(--g-dd); }
  .paybox { border: 1.5px solid var(--g); border-radius: 18px; overflow: hidden; margin-bottom: 12px; }
  .paybox > label.opt { border: 0; border-radius: 0; margin: 0; background: #f6faf3; }
  .cardwrap { display: grid; grid-template-columns: 280px 1fr; gap: 22px; padding: 18px; border-top: 1px solid #dfe9d8; }
  .ccard { aspect-ratio: 1.586; border-radius: 16px; padding: 18px; color: #fff; background: linear-gradient(135deg, #0f4220 0%, #1d6b34 55%, #3c8a3f 100%); position: relative; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 14px 30px rgba(15,66,32,.25); }
  .ccard::before { content: ""; position: absolute; right: -40px; top: -60px; width: 200px; height: 200px; border-radius: 50%; background: rgba(255,255,255,.07); }
  .ccard .chip2 { width: 38px; height: 28px; border-radius: 6px; background: linear-gradient(135deg, #f3d38a, #c9a24b); margin-top: 6px; }
  .ccard .no { font-size: 18px; letter-spacing: .12em; margin-top: auto; font-variant-numeric: tabular-nums; }
  .ccard .bt { display: flex; justify-content: space-between; margin-top: 12px; font-size: 11px; opacity: .85; text-transform: uppercase; }
  .ccard .bt b { display: block; font-size: 13px; opacity: 1; letter-spacing: .04em; }
  .ccard .brand { position: absolute; right: 18px; top: 16px; font-weight: 800; font-size: 15px; letter-spacing: .04em; }
  .cfields { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-content: start; }
  .cfields .full { grid-column: 1 / -1; }
  .cfields .ic { position: relative; } .cfields .ic input { padding-right: 44px; }
  .cfields .ic svg { position: absolute; right: 14px; top: 40px; width: 18px; height: 18px; color: #9aa49c; }
  .inst { grid-column: 1 / -1; margin-top: 4px; }
  .inst h4 { margin: 0 0 8px; font-size: 14px; }
  .inst label { display: flex; justify-content: space-between; align-items: center; border: 1.5px solid var(--line); border-radius: 12px; padding: 10px 14px; font-size: 14px; margin-bottom: 6px; cursor: pointer; }
  .inst label span { display: flex; gap: 10px; align-items: center; }
  .inst input { accent-color: var(--g); width: 17px; height: 17px; }
  .inst label:has(input:checked) { border-color: var(--g); background: #f6faf3; }
  .inst label b { font-variant-numeric: tabular-nums; }
  .eftbox { display: none; padding: 14px 18px 18px; border-top: 1px solid var(--line); font-size: 14px; color: var(--muted); }
  .paybox.eft .cardwrap { display: none; } .paybox.eft .eftbox { display: block; }
  .confirm { margin: 18px 0 0; padding: 14px 16px; border-radius: 14px; background: var(--cream); }
  .paybtn { width: 100%; height: 60px; border: 0; border-radius: 16px; background: var(--o); color: #fff; font-weight: 800; font-size: 18px; margin-top: 16px; display: flex; align-items: center; justify-content: center; gap: 10px; box-shadow: 0 10px 22px rgba(240,138,0,.28); }
  .paybtn svg { width: 20px; height: 20px; }
  .paybtn:hover { background: var(--o-d); }
  .paybtn:disabled { background: #e3c79d; box-shadow: none; cursor: not-allowed; }
  .badges { display: flex; justify-content: center; gap: 14px; flex-wrap: wrap; margin-top: 14px; font-size: 12px; color: var(--muted); align-items: center; }
  .badges span { display: inline-flex; align-items: center; gap: 6px; }
  .badges svg { width: 16px; height: 16px; color: var(--g); }
  .badges i { font-style: normal; background: #fff; border: 1px solid var(--line); border-radius: 6px; padding: 3px 8px; font-weight: 800; color: #333; font-size: 11px; }
  /* özet */
  .osum { position: sticky; top: 20px; }
  .obox { background: #fff; border: 1px solid var(--line); border-radius: 18px; padding: 20px; margin-bottom: 12px; }
  .obox h3 { margin: 0 0 6px; font-size: 17px; display: flex; justify-content: space-between; }
  .obox h3 a { font-size: 13.5px; color: var(--g); }
  .obox .li { grid-template-columns: 56px 1fr auto; padding: 10px 0; }
  .obox .li .pi { width: 56px; height: 56px; position: relative; }
  .obox .li .pi i { position: absolute; top: -6px; right: -6px; background: var(--g-dd); color: #fff; font-style: normal; font-size: 11px; font-weight: 700; min-width: 20px; height: 20px; border-radius: 10px; display: grid; place-items: center; }
  .obox .r { display: flex; justify-content: space-between; padding: 6px 0; font-size: 14.5px; }
  .obox .r.t { border-top: 1px solid var(--line); margin-top: 8px; padding-top: 12px; }
  .obox .r.t b { font-size: 24px; color: var(--g-dd); }
  .free { color: var(--g); font-weight: 700; }
  .trustl { background: #fff; border: 1px solid var(--line); border-radius: 18px; padding: 16px 20px; display: grid; gap: 12px; }
  .trustl div { display: flex; gap: 12px; font-size: 13px; color: var(--muted); }
  .trustl svg { width: 22px; height: 22px; color: var(--g); flex: none; }
  .trustl b { display: block; color: var(--ink); font-size: 13.5px; }
  .msum, .mitems { display: none; }
  @media (max-width: 1000px) {
    .ckg { grid-template-columns: minmax(0, 1fr); gap: 0; padding-top: 14px; }
    .osum { position: static; }
    .osum .obox.items { display: none; }
    .msum { display: flex; justify-content: space-between; align-items: center; background: #fff; border: 1px solid var(--line); border-radius: 14px; padding: 13px 16px; margin-bottom: 12px; font-size: 14px; cursor: pointer; }
    .msum b { font-size: 18px; color: var(--g-dd); }
    .msum.open + .mitems { display: block; }
    .mitems { display: none; margin-bottom: 12px; }
  }
  @media (max-width: 860px) {
    .chead .wrap { height: 62px; } .chead .safe2 span { display: none; }
    .sh { padding: 16px; } .sb { padding: 0 16px 18px; }
    .fg { grid-template-columns: 1fr; }
    .seg small { display: none; }
    .cardwrap { grid-template-columns: 1fr; padding: 14px; }
    .ccard { max-width: 320px; }
    .review div { grid-template-columns: 1fr auto; } .review div span { grid-column: 1 / -1; }
    .navr .nx { flex: 1; }
  }
"""
HTML = f"""
<header class="chead"><div class="wrap">
  <a class="logo" href="tohumexpress-ana-sayfa.html"><img src="{LOGO}" alt="Tohum Express"></a>
  <span class="safe2">{LOCK}<span>Güvenli ödeme · 256 bit SSL</span></span>
</div></header>
<main class="wrap">
 <div class="ckg">
  <div>
   <div class="msum" onclick="this.classList.toggle('open')"><span>Sipariş özetini göster ▾</span><b class="gTop"></b></div>
   <div class="mitems obox"><div class="oItems"></div></div>

   <section class="stp on" data-k="1">
    <div class="sh"><span class="n">1</span><h2>İletişim bilgileri</h2><span class="sum1"></span><button class="ed">Düzenle</button></div>
    <div class="sb"><div class="fg">
      <label class="f"><span>E-posta</span><input name="eposta" type="email" required autocomplete="email" placeholder="ornek@eposta.com"><span class="msg">Geçerli bir e-posta yazın.</span><span class="hint">Sipariş onayı ve kargo takibi bu adrese gelir.</span></label>
      <label class="f"><span>Cep telefonu</span><div class="tel"><span>+90</span><input name="tel" required inputmode="tel" placeholder="5XX XXX XX XX"></div><span class="msg">Telefon numaranızı yazın.</span></label>
      <label class="chk full"><input type="checkbox">Ekim zamanı hatırlatmaları ve yeni tohumlardan e-posta ile haberdar olmak istiyorum.</label>
    </div><div class="navr"><button class="nx">Devam et</button></div>
    <p class="hint" style="margin:12px 0 0">Üye misiniz? <a href="tohumexpress-giris.html" style="color:var(--g);font-weight:700">Giriş yapın</a>, adresleriniz otomatik gelsin.</p></div>
   </section>

   <section class="stp" data-k="2">
    <div class="sh"><span class="n">2</span><h2>Teslimat adresi</h2><span class="sum1"></span><button class="ed">Düzenle</button></div>
    <div class="sb"><div class="fg">{adres('t')}</div>
     <label class="chk" style="margin-top:14px"><input type="checkbox" checked>Bu adresi sonraki siparişlerim için kaydet</label>
     <div class="navr"><button class="bk">← Geri</button><button class="nx">Devam et</button></div></div>
   </section>

   <section class="stp fat" data-k="3" data-t="b">
    <div class="sh"><span class="n">3</span><h2>Fatura bilgileri</h2><span class="sum1"></span><button class="ed">Düzenle</button></div>
    <div class="sb">
     <div class="seg">
      <label><input type="radio" name="ft" value="b" checked><b>Bireysel fatura</b><small>Kendi adınıza</small></label>
      <label><input type="radio" name="ft" value="k"><b>Kurumsal fatura</b><small>Şirket adına</small></label>
     </div>
     <div class="fg bir">
      <label class="f"><span>Ad soyad</span><input name="fadsoyad" required><span class="msg">Ad soyad yazın.</span></label>
      <label class="f"><span>T.C. kimlik no</span><input name="tckn" required inputmode="numeric" maxlength="11" placeholder="11 haneli"><span class="msg">11 haneli T.C. kimlik numaranızı yazın.</span></label>
     </div>
     <div class="fg kur">
      <label class="f full"><span>Firma unvanı</span><input name="unvan" required placeholder="Vergi levhasındaki tam unvan"><span class="msg">Firma unvanını yazın.</span></label>
      <label class="f"><span>Vergi dairesi</span><input name="vd" required><span class="msg">Vergi dairesini yazın.</span></label>
      <label class="f"><span>Vergi numarası</span><input name="vkn" required inputmode="numeric" maxlength="10" placeholder="10 haneli"><span class="msg">10 haneli vergi numarasını yazın.</span></label>
     </div>
     <div class="same">
      <label class="chk"><input type="checkbox" id="farkli"><b>Fatura adresim teslimat adresinden farklı</b></label>
      <p class="addr" id="sameAddr"></p>
      <div class="fg faddr" id="faddr">{adres('f', False)}</div>
     </div>
     <div class="navr"><button class="bk">← Geri</button><button class="nx">Devam et</button></div>
    </div>
   </section>

   <section class="stp" data-k="4">
    <div class="sh"><span class="n">4</span><h2>Kargo</h2><span class="sum1"></span><button class="ed">Düzenle</button></div>
    <div class="sb">
     <label class="opt"><input type="radio" name="kg" checked><div><b>Standart kargo</b><small>Siparişiniz hazırlanınca kargoya verilir; takip numarası e-postanıza ve telefonunuza gönderilir.</small></div><span class="pr2 kgF"></span></label>
     <label class="f"><span>Sipariş notu <em>(isteğe bağlı)</em></span><textarea name="not" placeholder="Örn. Kapıcıya bırakılabilir"></textarea></label>
     <div class="navr"><button class="bk">← Geri</button><button class="nx">Ödeme adımına geç</button></div>
    </div>
   </section>

   <section class="stp" data-k="5">
    <div class="sh"><span class="n">5</span><h2>Ödeme</h2></div>
    <div class="sb">
     <div class="secure">{SHIELD}<div><b>Ödemeniz güvende</b>Kart bilgileriniz 256 bit SSL ile şifrelenir ve Tohum Express tarafından saklanmaz. Ödemeyi onaylamanız için bankanızın 3D Secure ekranı açılır.</div></div>
     <div class="paybox" id="paybox">
      <label class="opt"><input type="radio" name="od" value="kart" disabled><div><b>Kredi / banka kartı</b><small>Visa, Mastercard, Troy · tek çekim veya taksit</small></div></label>
      <div class="cardwrap">
       <div class="ccard"><span class="brand" id="cBrand"></span><span class="chip2"></span><span class="no" id="cNo">•••• •••• •••• ••••</span><div class="bt"><div>Kart sahibi<b id="cAd">AD SOYAD</b></div><div>Son kullanma<b id="cSkt">AA/YY</b></div></div></div>
       <div class="cfields">
        <label class="f full"><span>Kart üzerindeki ad soyad</span><input id="kAd" autocomplete="cc-name"></label>
        <label class="f full ic"><span>Kart numarası</span><input id="kNo" inputmode="numeric" autocomplete="cc-number" placeholder="0000 0000 0000 0000" maxlength="19">{LOCK}</label>
        <label class="f"><span>Son kullanma</span><input id="kSkt" inputmode="numeric" placeholder="AA/YY" maxlength="5" autocomplete="cc-exp"></label>
        <label class="f"><span>Güvenlik kodu (CVV)</span><input inputmode="numeric" maxlength="4" placeholder="•••" autocomplete="cc-csc"></label>
        <div class="inst"><h4>Taksit seçenekleri</h4>
         <label><span><input type="radio" name="tk" checked>Tek çekim</span><b class="i1"></b></label>
         <label><span><input type="radio" name="tk">3 taksit</span><b class="i3"></b></label>
         <label><span><input type="radio" name="tk">6 taksit</span><b class="i6"></b></label>
         <span class="hint">Taksit tutarları kartınızın bankasına göre kesinleşir.</span></div>
       </div>
      </div>
      <label class="opt" style="border-top:1px solid var(--line)"><input type="radio" name="od" value="eft" checked><div><b>Havale / EFT</b><small>Hesap bilgileri aşağıda; sipariş onay e-postasında da yer alır.</small></div></label>
      <div class="eftbox"><div style="border:1px solid var(--line);border-radius:12px;background:#fff;padding:12px 14px;display:grid;gap:8px;color:var(--ink)">
        <div><small style="display:block;color:var(--muted);font-size:12.5px">Hesap adı</small><b style="font-size:14.5px">Hastürk Gübre Sanayi Ticaret Limited Şirketi</b></div>
        <div style="display:flex;align-items:end;gap:10px;flex-wrap:wrap"><div style="flex:1;min-width:0"><small style="display:block;color:var(--muted);font-size:12.5px">IBAN</small><b style="font-family:ui-monospace,monospace;font-size:15px;letter-spacing:.02em;word-break:break-all" id="ibanT">TR63 0020 9000 0207 5858 0000 01</b></div><button type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText('TR630020900002075858000001');this.textContent='Kopyalandı ✓'" style="border:1.5px solid var(--g);color:var(--g);background:#fff;border-radius:10px;padding:7px 12px;font-weight:700;font-size:13px;cursor:pointer">IBAN'ı kopyala</button></div></div>
       <p style="margin:10px 0 0;background:#fff8e6;border:1px solid #f3dfb0;color:#7a5a00;border-radius:10px;padding:10px 12px"><b>Önemli:</b> Havale/EFT yaparken <b>açıklama kısmına sipariş numaranızı yazın.</b> Sipariş numaranız, siparişi oluşturduğunuzda ekranda gösterilir.</p><p style="margin:8px 0 0">Siparişiniz, ödemeniz hesabımıza ulaştığında hazırlanmaya başlar; 48 saat içinde ödenmeyen sipariş iptal edilir.</p></div>
     </div>
     <div class="confirm"><label class="chk"><input type="checkbox" id="onay"><span><a href="#">Ön Bilgilendirme Formu</a>'nu ve <a href="#">Mesafeli Satış Sözleşmesi</a>'ni okudum, kabul ediyorum.</span></label></div>
     <button class="paybtn" id="payBtn" disabled>{LOCK}<span id="payTx"></span></button>
     <div class="navr" style="justify-content:center;margin-top:10px"><button class="bk">← Kargo adımına dön</button></div>
     <div class="badges"><span>{LOCK}256 bit SSL</span><span>{SHIELD}3D Secure</span><i>VISA</i><i>Mastercard</i><i>TROY</i></div>
    </div>
   </section>
   <a href="tohumexpress-sepet.html" style="display:inline-block;margin-top:6px;font-weight:600;color:var(--g);font-size:14px">← Sepete dön</a>
  </div>

  <aside class="osum">
   <div class="obox items"><h3>Siparişiniz <a href="tohumexpress-sepet.html">Düzenle</a></h3><div class="oItems"></div></div>
   <div class="obox">
    <div class="oShip"></div>
    <div class="r"><span>Ara toplam</span><span class="oAra"></span></div>
    <div class="r"><span>Kargo</span><span class="oKargo"></span></div>
    <div class="r t"><span>Toplam <small style="color:var(--muted)">KDV dahil</small></span><b class="gTop"></b></div>
   </div>
   <div class="trustl">
    <div>{LOCK}<span><b>Güvenli ödeme</b>256 bit SSL şifreleme ve 3D Secure onayı</span></div>
    <div>{SHIELD}<span><b>Kart bilgileriniz saklanmaz</b>Ödeme bilgileri yalnızca işlem için kullanılır</span></div>
    <div><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 5h16v11H8l-4 4z"/><path d="M8 9h8M8 12h5"/></svg><span><b>Yardım mı lazım?</b>WhatsApp'tan bize yazın</span></div>
   </div>
  </aside>
 </div>
</main>
"""
JS = base_js + CART_JS + r"""
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
/* ADRES_LISTE: tüm Türkiye il / ilçe / mahalle (PTT posta kodu listesi); il seçilince yalnız o ilin listesi indirilir */
const ILLER = [["01","Adana"],["02","Adıyaman"],["03","Afyonkarahisar"],["04","Ağrı"],["68","Aksaray"],["05","Amasya"],["06","Ankara"],["07","Antalya"],["75","Ardahan"],["08","Artvin"],["09","Aydın"],["10","Balıkesir"],["74","Bartın"],["72","Batman"],["69","Bayburt"],["11","Bilecik"],["12","Bingöl"],["13","Bitlis"],["14","Bolu"],["15","Burdur"],["16","Bursa"],["17","Çanakkale"],["18","Çankırı"],["19","Çorum"],["20","Denizli"],["21","Diyarbakır"],["81","Düzce"],["22","Edirne"],["23","Elazığ"],["24","Erzincan"],["25","Erzurum"],["26","Eskişehir"],["27","Gaziantep"],["28","Giresun"],["29","Gümüşhane"],["30","Hakkari"],["31","Hatay"],["76","Iğdır"],["32","Isparta"],["34","İstanbul"],["35","İzmir"],["46","Kahramanmaraş"],["78","Karabük"],["70","Karaman"],["36","Kars"],["37","Kastamonu"],["38","Kayseri"],["71","Kırıkkale"],["39","Kırklareli"],["40","Kırşehir"],["79","Kilis"],["41","Kocaeli"],["42","Konya"],["43","Kütahya"],["44","Malatya"],["45","Manisa"],["47","Mardin"],["33","Mersin"],["48","Muğla"],["49","Muş"],["50","Nevşehir"],["51","Niğde"],["52","Ordu"],["80","Osmaniye"],["53","Rize"],["54","Sakarya"],["55","Samsun"],["56","Siirt"],["57","Sinop"],["58","Sivas"],["63","Şanlıurfa"],["73","Şırnak"],["59","Tekirdağ"],["60","Tokat"],["61","Trabzon"],["62","Tunceli"],["64","Uşak"],["65","Van"],["77","Yalova"],["66","Yozgat"],["67","Zonguldak"]], ADRES = {};
const adresAl = (k) => ADRES[k] || (ADRES[k] = fetch('/adres/' + k + '.json').then((r) => r.ok ? r.json() : Promise.reject(r.status)).catch((e) => { ADRES[k] = null; throw e; }));
const sec = (ad) => `<option value="${String(ad).replace(/"/g, '&quot;')}">${ad}</option>`;
$$('[data-il]').forEach((il) => {
  const box = il.closest('.fg'), ilce = $('[data-ilce]', box), mah = $('[data-mah]', box), pk = box.querySelector('[name$="posta"]');
  il.innerHTML = '<option value="">Seçin</option>' + ILLER.map(([k, a]) => `<option value="${a}" data-k="${k}">${a}</option>`).join('');
  let V = null;
  il.onchange = async () => { mah.disabled = true; mah.innerHTML = '<option value="">Önce ilçe seçin</option>'; V = null;
    if (!il.value) { ilce.disabled = true; ilce.innerHTML = '<option value="">Önce il seçin</option>'; return; }
    ilce.disabled = true; ilce.innerHTML = '<option value="">Yükleniyor…</option>';
    try { V = await adresAl(il.selectedOptions[0].dataset.k); ilce.innerHTML = '<option value="">Seçin</option>' + Object.keys(V).map(sec).join(''); ilce.disabled = false; }
    catch (e) { ilce.innerHTML = '<option value="">Liste yüklenemedi, sayfayı yenileyin</option>'; } };
  ilce.onchange = () => { const L = (V && V[ilce.value]) || []; mah.disabled = !L.length; mah.innerHTML = '<option value="">Seçin</option>' + L.map(([m, p]) => `<option value="${m.replace(/"/g, '&quot;')}" data-pk="${p}">${m}</option>`).join(''); };
  mah.addEventListener('change', () => { const o = mah.selectedOptions[0]; if (pk && o && o.dataset.pk && !pk.dataset.elle) pk.value = o.dataset.pk; });
  if (pk) pk.addEventListener('input', () => { pk.dataset.elle = pk.value ? '1' : ''; });
});
const v = (n) => ($(`[name="${n}"]`) || {}).value || '';
const gorunur = (el) => el.offsetParent !== null;
function dogrula(stp) {
  let ok = true;
  $$('[required]', stp).filter(gorunur).forEach((i) => {
    let bad = !i.value.trim();
    if (i.name === 'eposta') bad = !/^\S+@\S+\.\S+$/.test(i.value);
    if (i.name === 'tckn') bad = !/^\d{11}$/.test(i.value);
    if (i.name === 'tel' || i.name === 'ttel') bad = i.value.replace(/\D/g, '').replace(/^(90|0)/, '').length !== 10;
    if (i.name === 'vkn') bad = !/^\d{10}$/.test(i.value);
    i.closest('.f').classList.toggle('err', bad); if (bad) ok = false;
  });
  return ok;
}
const adresYaz = (p) => [v(p + 'adres'), v(p + 'mah'), v(p + 'ilce') + ' / ' + v(p + 'il')].filter((x) => x && x !== ' / ').join(', ');
function ozet(k) {
  if (k === 1) return v('eposta') + ' · +90 ' + v('tel');
  if (k === 2) return v('tad') + ' ' + v('tsoyad') + ' · ' + adresYaz('t');
  if (k === 3) return (fatTip() === 'k' ? v('unvan') + ' · VKN ' + v('vkn') : v('fadsoyad') + ' · Bireysel') + ($('#farkli').checked ? ' · ayrı fatura adresi' : ' · teslimat adresine');
  if (k === 4) return 'Standart kargo · ' + (ara() >= ESIK ? 'Ücretsiz' : para(KARGO));
}
const fatTip = () => $('input[name=ft]:checked').value;
function git(k) {
  $$('.stp').forEach((s) => { const n = +s.dataset.k; s.classList.toggle('on', n === k); if (n < k) { s.classList.add('done'); $('.sum1', s) && ($('.sum1', s).textContent = ozet(n)); } else s.classList.remove('done'); });
  if (k === 3) { if (!v('fadsoyad')) $('[name=fadsoyad]').value = (v('tad') + ' ' + v('tsoyad')).trim(); $('#sameAddr').textContent = adresYaz('t'); }
  if (k === 2 && !v('ttel')) $('[name=ttel]').value = v('tel');
  const s = $(`.stp[data-k="${k}"]`); if (s.getBoundingClientRect().top < 0) s.scrollIntoView({ behavior: 'smooth' });
}
$$('.stp .nx').forEach((b) => b.onclick = () => { const s = b.closest('.stp'); if (dogrula(s)) git(+s.dataset.k + 1); });
$$('.stp .bk').forEach((b) => b.onclick = () => git(+b.closest('.stp').dataset.k - 1));
$$('.stp .ed').forEach((b) => b.onclick = () => git(+b.closest('.stp').dataset.k));
document.addEventListener('click', (e) => { const b = e.target.closest('[data-git]'); if (b) git(+b.dataset.git); });
$$('input[name=ft]').forEach((r) => r.onchange = () => r.closest('.stp').dataset.t = r.value);
$('#farkli').onchange = (e) => { $('#faddr').classList.toggle('on', e.target.checked); $('#sameAddr').style.display = e.target.checked ? 'none' : ''; };
$$('input[name=od]').forEach((r) => r.onchange = () => { $('#paybox').classList.toggle('eft', r.value === 'eft'); tutar(); });
// ONAY_EKRANI: sipariş oluşturma ve onay ekranı (taslak: kartta 3D Secure adımı atlanır)
$('#payBtn').onclick = async () => {
  if ($('#payBtn').disabled) return;
  let no = '';
  const eft = ($('input[name=od]:checked') || {}).value === 'eft',  g = $('.gTop').textContent, ep = (($('[name=eposta]') || {}).value || '').trim();
  /* SIPARIS_KAYIT: sipariş sunucuya kaydedilir */
  const parca = (p, ad, tel) => ({ ad, tel, il: v(p + 'il'), ilce: v(p + 'ilce'), mahalle: v(p + 'mah'), adres: v(p + 'adres'), posta_kodu: v(p + 'posta').replace(/\D/g, '').slice(0, 5) });
  const veri = { odeme: eft ? 'eft' : 'kart', tutar: g, kalemler: SEPET.map(([s, n]) => [s, n, URUN[s][0], URUN[s][2]]),
    musteri: { ad: (v('tad') + ' ' + v('tsoyad')).trim(), tel: v('tel'), eposta: v('eposta') }, teslimat: parca('t', (v('tad') + ' ' + v('tsoyad')).trim(), v('ttel') || v('tel')),
    fatura: fatTip() === 'kurumsal' ? { tip: 'kurumsal', unvan: v('unvan'), vkn: v('vkn'), vd: v('vd'), adres: $('#farkli') && $('#farkli').checked ? parca('f', v('fadsoyad') || (v('fad') + ' ' + v('fsoyad')).trim(), '') : parca('t', '', '') } : { tip: 'bireysel', ad: v('fadsoyad'), tckn: v('tckn'), adres: $('#farkli') && $('#farkli').checked ? parca('f', v('fadsoyad') || (v('fad') + ' ' + v('fsoyad')).trim(), '') : parca('t', '', '') }, not: v('not') };
  $('#payBtn').disabled = true;
  try { const r = await fetch('/api/siparis', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(veri) }); const d = await r.json(); if (!r.ok || !d.no) throw new Error(d.hata || 'kayıt'); no = String(d.no); try { const L = SEPET.map(([s, n]) => window.teKalem && teKalem(s, n)).filter(Boolean); window.teCanli && teCanli('siparis', { tutar: d.toplam, no: d.no }); window.teGA && teGA('purchase', { transaction_id: no, value: d.toplam, shipping: Math.max(0, d.toplam - L.reduce((t, x) => t + x.price * x.quantity, 0)), items: L }, { odeme: eft ? 'eft' : 'kart' }); } catch (e) {} } // 3. bağımsız değişken: ölçüm kodu kartlı siparişte (Conversions API açıksa) Meta satışını banka onayına bırakır
  catch (err) { $('#payBtn').disabled = false; alert('Siparişiniz iletilemedi. Lütfen tekrar deneyin ya da 0505 118 29 29 numarasından bize ulaşın.'); return; }
  try { sessionStorage.setItem('teSepet', '[]'); } catch (e) {}
  const kopya = (v, l) => `<button type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText('${v}');this.textContent='Kopyalandı ✓'" style="border:1.5px solid var(--g);color:var(--g);background:#fff;border-radius:10px;padding:7px 12px;font-weight:700;font-size:13px;cursor:pointer;flex:none">${l}</button>`;
  const satir = (b, d, k) => `<div style="display:flex;gap:12px;align-items:center;justify-content:space-between;padding:12px 0;border-top:1px solid var(--line)"><div style="min-width:0"><small style="display:block;color:var(--muted);font-size:12.5px">${b}</small><b style="font-size:15.5px;word-break:break-all">${d}</b></div>${k || ''}</div>`;
  document.querySelector('main').innerHTML = `<div style="max-width:640px;margin:36px auto 72px;padding:0 4px">
   <div style="width:60px;height:60px;border-radius:50%;background:var(--g-s);color:var(--g);display:grid;place-items:center;font-size:30px;font-weight:700;margin-bottom:14px">✓</div>
   <h1 class="serif" style="font-size:32px;margin:0 0 6px">Siparişiniz alındı</h1>
   <p style="color:var(--muted);margin:0 0 20px;font-size:15.5px">Sipariş numaranız <b style="color:var(--ink)">${no}</b>.</p>
   ${eft ? `<div style="border:1.5px solid var(--g);border-radius:18px;padding:18px 20px;background:#fff">
     <b style="display:block;font-size:17px;margin-bottom:4px">Ödemenizi bekliyoruz</b>
     <p style="color:var(--muted);margin:0 0 6px;font-size:14.5px">Aşağıdaki hesaba havale/EFT yapın. Ödemeniz hesabımıza ulaşınca siparişiniz hazırlanmaya başlar.</p>
     ${satir('Tutar', g)}${satir('Hesap adı', 'Hastürk Gübre Sanayi Ticaret Limited Şirketi')}${satir('IBAN', '<span style="font-family:ui-monospace,monospace">TR63 0020 9000 0207 5858 0000 01</span>', kopya('TR630020900002075858000001', 'IBAN’ı kopyala'))}${satir('Açıklama', no, kopya(no, 'Kopyala'))}
     <div style="margin-top:10px;background:#fff8e6;border:1px solid #f3dfb0;color:#7a5a00;border-radius:12px;padding:12px 14px;font-size:14.5px"><b>Açıklama kısmına mutlaka sipariş numaranızı (${no}) yazın.</b> Numara yazılmazsa ödemeniz siparişinizle eşleşmeyebilir ve siparişiniz gecikebilir. 48 saat içinde ödeme gelmezse sipariş iptal edilir.</div>
    </div>` : `<div style="border:1px solid var(--line);border-radius:18px;padding:16px 20px;background:#fff">${satir('Ödenen tutar', g)}<p style="color:var(--muted);margin:8px 0 0;font-size:14px">Siparişiniz hazırlanmaya başladığında ve kargoya verildiğinde e-postayla haber vereceğiz.</p></div>`}
   <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:20px"><a href="tohumexpress-hesabim.html#siparisler" style="background:var(--g);color:#fff;border-radius:12px;padding:12px 18px;font-weight:700">Siparişlerim</a><a href="tohumexpress-ana-sayfa.html" style="border:1.5px solid var(--line);border-radius:12px;padding:12px 18px;font-weight:700;color:var(--ink)">Alışverişe devam et</a></div></div>`;
  window.scrollTo(0, 0);
};

// Kart önizleme
$('#kNo').oninput = (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 16); e.target.value = d.replace(/(.{4})/g, '$1 ').trim(); $('#cNo').textContent = (d + '•'.repeat(16 - d.length)).replace(/(.{4})/g, '$1 ').trim(); $('#cBrand').textContent = /^4/.test(d) ? 'VISA' : /^5[1-5]|^2[2-7]/.test(d) ? 'Mastercard' : /^9792/.test(d) ? 'TROY' : ''; };
$('#kAd').oninput = (e) => $('#cAd').textContent = e.target.value.toLocaleUpperCase('tr') || 'AD SOYAD';
$('#kSkt').oninput = (e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; $('#cSkt').textContent = e.target.value || 'AA/YY'; };
$('#onay').onchange = (e) => $('#payBtn').disabled = !e.target.checked;
/* KART_KAPALI */ (() => { const k = $('input[name=od][value=kart]'); const l = k && k.closest('label'); if (l) { l.style.opacity = '.55'; l.style.cursor = 'not-allowed'; const sm = l.querySelector('small'); if (sm) sm.textContent = 'Kart ile ödeme çok yakında açılacak.'; } $('#paybox').classList.add('eft'); })();
function tutar() {
  const top = ara(), k = top < ESIK ? KARGO : 0, g = top + k;
  $$('.oItems').forEach((el) => el.innerHTML = SEPET.map(([s, n]) => { const p = P(s); return `<div class="li"><span class="pi"><img src="${p.img}" alt=""><i>${n}</i></span><div class="nm">${esc(p.ad)}</div><span class="lt">${para(p.fiyat * n)}</span></div>`; }).join(''));
  $('.oShip').innerHTML = kargoHtml(top);
  $('.oAra').textContent = para(top);
  $('.oKargo').innerHTML = $('.kgF').innerHTML = k ? para(k) : '<span class="free">Ücretsiz</span>';
  $$('.gTop').forEach((el) => el.textContent = para(g));
  $('.i1').textContent = para(g); $('.i3').textContent = '3 × ' + para(g / 3); $('.i6').textContent = '6 × ' + para(g / 6);
  $('#payTx').textContent = (($('input[name=od]:checked') || {}).value === 'eft') ? 'Siparişi oluştur · ' + para(g) : para(g) + ' öde';
}
tutar();
"""
page = head.replace('<title>Tohum Express | Sebze, Çiçek ve Ata Tohumları — Ana Sayfa Taslağı</title>','<title>Ödeme | Tohum Express — Taslak</title>') + CSS + '</style>\n</head>\n<body>\n' + HTML + '<script>\n' + JS + '\n</script>\n</body>\n</html>\n'
open('taslak/tohumexpress-odeme.html','w').write(page)
print('ok')
