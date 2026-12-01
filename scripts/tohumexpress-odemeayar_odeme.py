# Ödeme sayfası ayarları (ODEMEAYAR_ODEME): Ayarlar › Ödeme sayfası ve müşteri'deki seçimlere göre alanlar gösterilir/gizlenir/zorunlu olur.
# Ayar window.TE_ODEME'den (worker ödeme sayfasının <head>'ine ekler) ya da /api/odeme-ayar'dan okunur; ayar yoksa sayfa bugünkü gibi kalır.
# Ayrıca: kurumsal fatura seçimi siparişe "kurumsal" olarak gitmiyordu (fatTip() 'k' döner) — düzeltildi.
import sys
P = sys.argv[1] if len(sys.argv) > 1 else '/home/user/hasturk-tasarim/taslak/tohumexpress-odeme.html'
s = open(P, encoding='utf-8').read()
if 'ODEMEAYAR_ODEME' in s:
    print('zaten'); raise SystemExit
def r(a, b):
    global s
    assert s.count(a) == 1, (a[:80], s.count(a))
    s = s.replace(a, b)
# 1) Kurumsal fatura hatası
r("fatura: fatTip() === 'kurumsal' ?", "fatura: fatTip() === 'k' ?")
# 2) Hediye paketi siparişe
r("not: v('not'), iletisim_izni:", "not: v('not'), hediye_paketi: window.teHediye ? window.teHediye() : undefined, iletisim_izni:")
# 3) Doğrulama: T.C. zorunlu, posta kodu, adres kuralları
r("if (i.name === 'tckn') bad = !!i.value.trim() && !/^\\d{11}$/.test(i.value.trim());",
  "if (i.name === 'tckn') bad = (window.TE_ODEME && TE_ODEME.tckn === 'zorunlu') ? (!/^\\d{11}$/.test(i.value.trim()) || i.value.trim() === '11111111111') : (!!i.value.trim() && !/^\\d{11}$/.test(i.value.trim())); if (i.name === 'tposta' || i.name === 'fposta') bad = !/^\\d{5}$/.test(i.value.replace(/\\D/g, '')); if ((i.name === 'tadres' || i.name === 'fadres') && !bad && window.teAdresHata) { const h = teAdresHata(i.value); const m = i.closest('.f').querySelector('.msg'); if (m && h) m.textContent = h; bad = !!h; }")
JS = r"""
<script>/* ODEMEAYAR_ODEME */
(function(){
var uygula=function(A){if(!A)return;window.TE_ODEME=A;var q=function(s){return document.querySelector(s)},qa=function(s){return [].slice.call(document.querySelectorAll(s))};
 var lab=function(n){var i=q('[name='+n+']');return i?i.closest('label'):null},gizle=function(el){if(el){el.hidden=true;el.style.display='none'}},
  msgEkle=function(l,t){if(!l)return;var m=l.querySelector('.msg');if(!m){m=document.createElement('span');m.className='msg';l.appendChild(m)}m.textContent=t};
 // İletişim telefonu
 if(A.tel==='istege'){var t=q('[name=tel]');if(t){t.removeAttribute('required');var sp=t.closest('label').querySelector('span');if(sp&&!/isteğe/.test(sp.textContent))sp.insertAdjacentHTML('beforeend',' <em>(isteğe bağlı)</em>')}}
 // T.C. kimlik no
 if(A.tckn==='gizle')gizle(lab('tckn'));else if(A.tckn==='zorunlu'){var tc=q('[name=tckn]');if(tc){tc.setAttribute('required','');var ist=tc.closest('label').querySelector('.istege');if(ist)ist.remove()}}
 // Posta kodu
 ['tposta','fposta'].forEach(function(n){var l=lab(n);if(!l)return;if(A.posta==='gizle')gizle(l);else if(A.posta==='zorunlu'){q('[name='+n+']').setAttribute('required','');var em=l.querySelector('em');if(em)em.remove();msgEkle(l,'Posta kodunu 5 haneli yazın.')}});
 // Açık adres kuralları
 if(A.adres&&A.adres.aktif){var R=A.adres,EM=/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/u;
  window.teAdresHata=function(s){var x=String(s||'').trim();if(R.min&&x.length<R.min)return 'Açık adres en az '+R.min+' karakter olmalı.';if(R.max&&x.length>R.max)return 'Açık adres en çok '+R.max+' karakter olabilir.';if(R.emoji&&EM.test(x))return 'Açık adreste emoji kullanılamaz.';if(R.yasak){var k=[].slice.call(R.yasak).filter(function(c){return x.indexOf(c)>=0})[0];if(k)return 'Açık adreste “'+k+'” karakteri kullanılamaz.'}return null};
  ['tadres','fadres'].forEach(function(n){var i=q('[name='+n+']');if(!i)return;if(R.max)i.setAttribute('maxlength',R.max);msgEkle(i.closest('label'),'Açık adresi kontrol edin.')})}
 // Sipariş notu, kurumsal fatura, farklı fatura adresi
 if(A.not_alani===false){var nl=lab('not');gizle(nl);var na=q('[name=not]');if(na)na.value=''}
 if(A.kurumsal===false){var b=q('input[name=ft][value=b]');if(b){b.checked=true;b.dispatchEvent(new Event('change',{bubbles:true}))}var sg=b&&b.closest('.seg');gizle(sg)}
 if(A.fatura_adresi===false){var fk=q('#farkli');if(fk){fk.checked=false;fk.dispatchEvent(new Event('change',{bubbles:true}));gizle(fk.closest('label'));var fa=q('#faddr');gizle(fa)}}
 // Mesafeli satış sözleşmesi onay kutusu: "onayli" seçilmişse işaretli gelir
 if(A.sozlesme==='onayli'){var on=q('#onay');if(on&&!on.checked){on.checked=true;on.dispatchEvent(new Event('change',{bubbles:true}))}}
 // Üyeliksiz alışveriş kapalıysa: giriş yapmamış ziyaretçi sipariş veremez (sunucu da reddeder)
 if(A.uyeliksiz===false){fetch('/api/uye/ben',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(d){if(d&&d.data)return;var s1=q('section.stp[data-k="1"] .sb');if(!s1||q('#uyeSart'))return;
  var k=document.createElement('div');k.id='uyeSart';k.style.cssText='border:1.5px solid var(--g);background:var(--g-s,#f3faf5);border-radius:14px;padding:14px 16px;margin:0 0 14px;display:grid;gap:10px';
  k.innerHTML='<b style="font-size:16px">Sipariş vermek için giriş yapın</b><span style="color:var(--muted);font-size:14px">Bu mağazada siparişler üye hesabıyla verilir. Giriş yaptıktan sonra bu sayfaya geri dönersiniz; sepetiniz korunur.</span><div style="display:flex;gap:8px;flex-wrap:wrap"><a href="/giris?don=/odeme" style="background:var(--g);color:#fff;border-radius:10px;padding:10px 16px;font-weight:700;text-decoration:none">Giriş yap</a><span style="align-self:center;color:var(--muted);font-size:13.5px">Hesabınız yoksa giriş sayfasından birkaç adımda üye olabilirsiniz.</span></div>';
  s1.insertBefore(k,s1.firstChild);qa('.stp .nx').forEach(function(b){b.disabled=true;b.style.opacity='.5'});var pb=q('#payBtn');if(pb){pb.disabled=true;var o2=q('#onay');if(o2)o2.addEventListener('change',function(){pb.disabled=true})}})['catch'](function(){})}
 // Sipariş sonrası hızlı üyelik
 if(A.hizli_uyelik===false){var kap=function(){window.teHesapTeklif=function(){}};kap();addEventListener('load',kap)}
 // Kupon kutusu
 var kupon=function(){var kk=q('#kupKod');if(!kk)return false;var sat=kk.parentElement,msj=q('#kupMsj');if(!A.kupon||A.kupon.goster===false){gizle(sat);gizle(msj);return true}
  if(A.kupon.gorunum==='standart'&&!q('#kupAc')){sat.style.display='none';var a=document.createElement('button');a.type='button';a.id='kupAc';a.textContent='İndirim kodunuz var mı? +';a.style.cssText='justify-self:start;background:none;border:0;padding:4px 0;color:var(--g);font:inherit;font-weight:700;font-size:14px;cursor:pointer';a.onclick=function(){sat.style.display='flex';a.remove();kk.focus()};sat.parentElement.insertBefore(a,sat)}return true};
 if(!kupon()){var dn=0,iv=setInterval(function(){if(kupon()||++dn>40)clearInterval(iv)},250)}
 // Hediye paketi
 var H=A.hediye||{};if(H.goster&&!q('#hdKutu')){var ucret=+H.ucret||0,pf=function(n){return n.toLocaleString('tr-TR',{style:'currency',currency:'TRY'})},nl2=lab('not')||q('section.stp[data-k="4"] .navr');
  if(nl2){var d=document.createElement('div');d.id='hdKutu';d.style.cssText='border:1.5px solid var(--line);border-radius:14px;padding:12px 14px;margin:12px 0;display:grid;gap:8px';
   d.innerHTML='<label class="chk" style="margin:0"><input type="checkbox" id="hdSec"><span><b>Hediye paketi olsun</b> '+(ucret>0?'<small style="color:var(--muted)">(+'+pf(ucret)+')</small>':'<small style="color:var(--muted)">(ücretsiz)</small>')+'<br><small style="color:var(--muted)">Ürünler hediye paketiyle gönderilir; fatura ve fiyat bilgisi paketin içine konmaz.</small></span></label>'+(H.not?'<label class="f" id="hdNotL" hidden style="margin:0"><span>Hediye notu <em>(isteğe bağlı, pakete eklenir)</em></span><textarea id="hdNot" maxlength="300" placeholder="Örn. İyi ki doğdun!"></textarea></label>':'');
   nl2.parentElement.insertBefore(d,nl2);var sc=q('#hdSec');
   var satir=function(){var tt=q('.r.t');if(!tt)return;var rr=q('#hdR');if(!rr){rr=document.createElement('div');rr.className='r';rr.id='hdR';rr.innerHTML='<span>Hediye paketi</span><span class="oHed"></span>';tt.parentElement.insertBefore(rr,tt)}rr.style.display=sc.checked?'':'none';rr.querySelector('.oHed').textContent=ucret>0?pf(ucret):'Ücretsiz'};
   var eski=window.teIndHesap;window.teIndHesap=function(top){var x=eski?eski(top):0;return x-(sc.checked?ucret:0)};
   sc.onchange=function(){var l=q('#hdNotL');if(l)l.hidden=!sc.checked;satir();try{if(typeof tutar==='function')tutar()}catch(e){}};
   window.teHediye=function(){return sc.checked?{istendi:true,not:(q('#hdNot')||{}).value||''}:undefined};satir()}}
};
if(window.TE_ODEME)uygula(window.TE_ODEME);else fetch('/api/odeme-ayar').then(function(r){return r.json()}).then(uygula)['catch'](function(){});
})();
</script>"""
k = s.rindex('</body>'); s = s[:k] + JS + s[k:]
open(P, 'w', encoding='utf-8').write(s); print('odemeayar odeme ok')
