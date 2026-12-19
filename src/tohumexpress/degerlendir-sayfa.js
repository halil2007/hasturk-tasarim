// /degerlendir?s=<sipariş no>&t=<imza>[&u=<ürün>] — değerlendirme e-postasındaki / SMS'indeki bağlantının açtığı sayfa (giriş gerektirmez).
// Adım adım (kullanıcı isteği, 19 Aralık 2026): her ekranda tek ürün; yıldız (varsayılan 5, düşürülebilir), isteğe bağlı yorum ve fotoğraf.
// "Gönder ve sonraki ürüne geç" o ürünü hemen kaydeder (yarıda bırakılsa da yazılanlar kalır); "Bu ürünü atla" sıradakine geçer.
// u= verilirse o üründen başlar. Daha önce değerlendirilen ürünler adımlara girmez, sonda listede görünür. Yorumlar onaydan sonra yayınlanır. API: /api/degerlendir
export const DEG_HTML = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>Ürünlerinizi değerlendirin | Tohum Express</title>
<style>
:root{--y:#1d6b34;--y2:#15532a;--ink:#1f2d1f;--sil:#66725f;--cz:#e3e9e1;--zm:#f5f7f2;--sari:#f2a516}
*{box-sizing:border-box}html,body{margin:0}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:var(--ink);background:var(--zm);line-height:1.5}
header{background:#fff;border-bottom:1px solid var(--cz)}header .ic{max-width:680px;margin:0 auto;padding:12px 16px;display:flex;align-items:center}header a{display:block;line-height:0}header img{display:block;height:40px;width:auto}
main{max-width:680px;margin:0 auto;padding:22px 16px 56px}
h1{font-size:23px;line-height:1.25;margin:0 0 6px;letter-spacing:-.01em}.alt{color:var(--sil);margin:0 0 18px;font-size:15px}
.kart{background:#fff;border:1px solid var(--cz);border-radius:16px;padding:18px;margin:0 0 14px;scroll-margin-top:16px;transition:box-shadow .3s,border-color .3s}
.kart.vurgu{border-color:var(--y);box-shadow:0 0 0 3px rgba(29,107,52,.15)}.kart.atla{opacity:.6}.kart.atla .form{display:none}
.urun{display:flex;gap:14px;align-items:center;margin:0 0 12px}.urun img,.urun .bos{width:76px;height:76px;border-radius:12px;object-fit:contain;background:var(--zm);border:1px solid var(--cz);flex:none}
.urun b{font-size:16px;line-height:1.35}
.yildiz{display:flex;gap:4px;margin:0 0 2px;flex-wrap:wrap}.yildiz button{appearance:none;border:0;background:none;padding:2px;cursor:pointer;font-size:38px;line-height:1;color:#d7dcd3;min-width:44px;min-height:44px}
.yildiz button.on{color:var(--sari)}.yildiz button:focus-visible{outline:2px solid var(--y);outline-offset:2px;border-radius:6px}
.yazi{font-size:13.5px;color:var(--sil);min-height:20px;margin:0 0 12px;font-weight:600}
label.e{display:block;font-size:14px;font-weight:600;margin:0 0 6px}label.e span{font-weight:400;color:var(--sil)}
textarea{width:100%;min-height:92px;border:1px solid #cfd8cc;border-radius:12px;padding:10px 12px;font:inherit;font-size:15px;resize:vertical;background:#fff}
textarea:focus{outline:2px solid var(--y);outline-offset:0;border-color:var(--y)}
.foto{margin:12px 0 0}.fb{display:inline-flex;align-items:center;gap:8px;font:inherit;font-size:14px;font-weight:700;color:var(--y);background:#fff;border:1.5px dashed #b9c9bb;border-radius:12px;padding:10px 14px;cursor:pointer;min-height:44px}
.fb:hover{border-color:var(--y)}.fb svg{width:20px;height:20px}.foto small{display:block;font-size:12.5px;color:var(--sil);margin:6px 0 0}
.onz{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 0}.onz:empty{display:none}.onz span{position:relative;width:76px;height:76px;border-radius:10px;overflow:hidden;border:1px solid var(--cz);background:var(--zm)}
.onz img{width:100%;height:100%;object-fit:cover;display:block}.onz button{position:absolute;top:3px;right:3px;width:26px;height:26px;border-radius:50%;border:0;background:rgba(20,30,22,.72);color:#fff;font-size:16px;line-height:1;cursor:pointer}
.atl{display:flex;align-items:center;gap:8px;margin:14px 0 0;padding:12px 0 0;border-top:1px solid var(--cz);font-size:13.5px;color:var(--sil);cursor:pointer}.atl input{width:18px;height:18px;margin:0;accent-color:var(--y)}
.kart.atla .atl{border-top:0;padding-top:0;margin-top:0}
.tamam{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;color:var(--y);background:#e8f3ea;border-radius:10px;padding:10px 12px}.tamam i{font-style:normal;color:var(--sari);letter-spacing:1px}
.hata{color:#b42318;font-size:14px;margin:10px 0 0}.hata:empty{display:none}
.gonder{position:sticky;bottom:0;margin:18px -16px 0;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:linear-gradient(180deg,rgba(245,247,242,0),var(--zm) 30%)}
.gonder button{display:block;width:100%;font:inherit;font-weight:800;font-size:17px;border:0;border-radius:14px;padding:16px 18px;min-height:56px;background:var(--y);color:#fff;cursor:pointer;box-shadow:0 10px 24px -12px rgba(29,107,52,.8)}
.gonder button:hover{background:var(--y2)}.gonder button:disabled{opacity:.6;cursor:default}.gonder small{display:block;text-align:center;font-size:12.5px;color:var(--sil);margin:8px 0 0}
.bitti{text-align:center;padding:6px 0 2px}.bitti .ik{display:grid;place-items:center;width:64px;height:64px;margin:0 auto 10px;border-radius:50%;background:#e8f3ea;color:var(--y);font-size:34px;font-weight:800}.bitti p{margin:6px 0;color:var(--sil)}
.liste{list-style:none;padding:0;margin:14px 0 0;text-align:left}.liste li{display:flex;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--cz);font-size:14.5px}
.liste img,.liste .bos{width:44px;height:44px;border-radius:8px;object-fit:contain;border:1px solid var(--cz);background:var(--zm);flex:none}.liste .ad{flex:1;min-width:0}.liste .st{color:var(--sari);white-space:nowrap}

.ilerle{margin:0 0 14px}.ilerle .ust{display:flex;justify-content:space-between;align-items:baseline;font-size:13.5px;color:var(--sil);margin:0 0 6px;font-weight:600}.ilerle .ust b{color:var(--ink)}
.cubuk{height:6px;border-radius:99px;background:var(--cz);overflow:hidden}.cubuk i{display:block;height:100%;background:var(--y);border-radius:99px;transition:width .35s}
.adim .urun{flex-direction:column;align-items:flex-start;gap:12px}.adim .urun img,.adim .urun .bos{width:112px;height:112px}.adim .urun b{font-size:18px}
.adm{margin:18px 0 0}.adm button{display:block;width:100%;font:inherit;font-weight:800;font-size:17px;border:0;border-radius:14px;padding:16px 18px;min-height:56px;background:var(--y);color:#fff;cursor:pointer;box-shadow:0 10px 24px -12px rgba(29,107,52,.8)}
.adm button:hover{background:var(--y2)}.adm button:disabled{opacity:.6;cursor:default}
.adm .ik2{display:flex;justify-content:space-between;gap:12px;margin:10px 0 0}.adm .ik2 a{color:var(--sil);font-size:14.5px;font-weight:600;padding:10px 2px;min-height:44px;display:inline-flex;align-items:center;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.adm .ik2 a:hover{color:var(--ink)}.adm small{display:block;text-align:center;font-size:12.5px;color:var(--sil);margin:12px 0 0}
.kart.gir{animation:gir .28s ease-out}@keyframes gir{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.kart.gir{animation:none}.cubuk i{transition:none}}
a.git{display:inline-block;margin:16px 0 0;color:var(--y);font-weight:700}
@media(max-width:480px){h1{font-size:21px}.yildiz button{font-size:34px;min-width:42px}}
</style></head><body>
<header><div class="ic"><a href="/" aria-label="Tohum Express ana sayfa"><img src="/g/theme-images/eebd094d-0ef6-4a42-9105-720bb3f2f004/image_720.webp" alt="Tohum Express" width="160" height="40"></a></div></header>
<main id="m"><p class="alt">Yükleniyor…</p></main>
<script>
(function(){
var q=new URLSearchParams(location.search),S=q.get('s')||'',T=q.get('t')||'',ilk=q.get('u')||'',M=document.getElementById('m');
var U=[],ad='',no='';
// Fotoğraf: tarayıcıda en çok 1600 px'e küçültülür ve yeniden kodlanır (konum dahil EXIF bilgisi silinir)
function kucult(f){return new Promise(function(ok,red){if(!/^image\\//.test(f.type||'')&&!/\\.(jpe?g|png|webp|heic|heif)$/i.test(f.name||''))return red('tur');var im=new Image(),url=URL.createObjectURL(f);im.onload=function(){URL.revokeObjectURL(url);var m=1600,w=im.naturalWidth,h=im.naturalHeight,o=Math.min(1,m/Math.max(w,h));var c=document.createElement('canvas');c.width=Math.round(w*o);c.height=Math.round(h*o);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
 var dene=function(tur,k){c.toBlob(function(b){if(!b)return red('kod');if(tur==='image/webp'&&b.type!=='image/webp')return dene('image/jpeg',.85);if(b.size>1400000&&k>.5)return dene(tur,k-.15);ok(b)},tur,k)};dene('image/webp',.82)};im.onerror=function(){URL.revokeObjectURL(url);red('ac')};im.src=url})}
var YZ=['','Hiç beğenmedim','Beğenmedim','İdare eder','Beğendim','Çok beğendim'];
function es(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function gr(u){return u?'<img src="'+es(u)+'" alt="" loading="lazy">':'<span class="bos"></span>'}
function yildizlar(n){return '★★★★★'.slice(0,n)+'<span style="color:#d7dcd3">'+'★★★★★'.slice(n)+'</span>'}
function hata(m){M.innerHTML='<h1>Değerlendirme</h1><div class="kart"><p style="margin:0">'+es(m)+'</p><a class="git" href="/">Mağazaya git</a></div>'}
var Q=[],i0=0,eksikT=0;
function kartHtml(u,k){
  return '<section class="kart adim gir" id="k'+k+'" data-k="'+k+'"><div class="urun">'+gr(u.gorsel)+'<b>'+es(u.ad)+'</b></div><div class="form">'
  +'<div class="yildiz" role="radiogroup" aria-label="'+es(u.ad)+' için puan">'+[1,2,3,4,5].map(function(n){return '<button type="button" role="radio" aria-checked="'+(n===u.puan)+'" aria-label="'+n+' yıldız" data-n="'+n+'"'+(n<=u.puan?' class="on"':'')+'>★</button>'}).join('')+'</div>'
  +'<div class="yazi">'+YZ[u.puan]+'</div>'
  +'<label class="e" for="mt'+k+'">Yorumunuz <span>(isteğe bağlı)</span></label><textarea id="mt'+k+'" maxlength="1000" placeholder="Ürünü nasıl buldunuz? Kullanırken neye dikkat ettiniz?">'+es(u.mt||'')+'</textarea>'
  +'<div class="foto"><button type="button" class="fb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>Fotoğraf ekle</button><input type="file" accept="image/*" multiple hidden><small>İsteğe bağlı, en çok 3 fotoğraf.</small><div class="onz"></div></div>'
  +'<div class="hata" role="alert"></div></div>'
  +'<div class="adm"><button type="button" id="gn"></button><div class="ik2">'+(i0>0?'<a id="geriA">← Önceki ürün</a>':'<span></span>')+(Q.length>1?'<a id="atA">Bu ürünü atla</a>':'')+'</div>'
  +'<small>Yorumlar kontrol edildikten sonra ürün sayfasında adınız ve soyadınızın baş harfiyle yayınlanır.</small></div></section>';
}
function ciz(){
  if(i0>=Q.length)return son(eksikT);
  var u=Q[i0],k=U.indexOf(u),son1=i0===Q.length-1,top=Q.length;
  M.innerHTML=(i0===0?'<h1>'+(top>1?'Ürünlerinizi':'Ürününüzü')+' değerlendirin</h1><p class="alt">'+(ad?'Merhaba '+es(ad)+', ':'')+'#'+es(no)+' numaralı siparişinizdeki '+(top>1?top+' ürünü sırayla':'ürünü')+' puanlayın. Yıldızlar 5 olarak gelir; isterseniz değiştirebilirsiniz.</p>':'')
  +(top>1?'<div class="ilerle"><div class="ust"><span><b>Ürün '+(i0+1)+'</b> / '+top+'</span><span>'+(son1?'Son ürün':'Sonraki: '+es(String(Q[i0+1].ad||'').slice(0,32)))+'</span></div><div class="cubuk"><i style="width:'+Math.round(i0/top*100)+'%"></i></div></div>':'')
  +kartHtml(u,k);
  var kart=document.getElementById('k'+k);u.F.length&&onz(kart,u);bagla(kart);
  var g=document.getElementById('gn');g.textContent=son1?'Gönder ve bitir':'Gönder ve sonraki ürüne geç';g.onclick=function(){gonder(u,kart)};
  var at=document.getElementById('atA');if(at)at.onclick=function(e){e.preventDefault();u.mt=kart.querySelector('textarea').value;u.atla=true;i0++;ciz();scrollTo(0,0)};
  var gr2=document.getElementById('geriA');if(gr2)gr2.onclick=function(e){e.preventDefault();u.mt=kart.querySelector('textarea').value;i0--;ciz();scrollTo(0,0)};
}
function onz(kart,u){var o=kart.querySelector('.onz');o.innerHTML=u.F.map(function(b,i){return '<span><img src="'+b.u+'" alt="Eklenen fotoğraf '+(i+1)+'"><button type="button" data-s="'+i+'" aria-label="Fotoğrafı kaldır">×</button></span>'}).join('');kart.querySelector('.fb').hidden=u.F.length>=3;
 o.querySelectorAll('button').forEach(function(b){b.onclick=function(){var x=u.F.splice(+b.dataset.s,1)[0];if(x)URL.revokeObjectURL(x.u);onz(kart,u)}})}
function bagla(kart){var k=+kart.dataset.k,u=U[k],B=kart.querySelectorAll('.yildiz button');
  B.forEach(function(b){b.onclick=function(){u.puan=+b.dataset.n;B.forEach(function(x){x.classList.toggle('on',+x.dataset.n<=u.puan);x.setAttribute('aria-checked',+x.dataset.n===u.puan?'true':'false')});kart.querySelector('.yazi').textContent=YZ[u.puan]}});
  var fi=kart.querySelector('input[type=file]');kart.querySelector('.fb').onclick=function(){fi.click()};
  fi.onchange=function(){var L=[].slice.call(fi.files||[]).slice(0,3-u.F.length),ht=kart.querySelector('.hata');ht.textContent='';fi.value='';
   L.reduce(function(p,f){return p.then(function(){return kucult(f).then(function(b){u.F.push({b:b,u:URL.createObjectURL(b)});onz(kart,u)},function(){ht.textContent='Bu dosya açılamadı; JPEG ya da PNG fotoğraf seçin.'})})},Promise.resolve())};
}
function fotoYukle(u,id,i,bitti){if(i>=u.F.length)return bitti(0);
 fetch('/api/yorum-foto?id='+encodeURIComponent(id)+'&s='+encodeURIComponent(S)+'&t='+encodeURIComponent(T),{method:'POST',headers:{'Content-Type':u.F[i].b.type},body:u.F[i].b}).then(function(r){if(!r.ok)throw 0;fotoYukle(u,id,i+1,bitti)}).catch(function(){bitti(u.F.length-i)})}
function gonder(u,kart){
  var g=document.getElementById('gn'),ht=kart.querySelector('.hata'),mt=kart.querySelector('textarea').value.trim(),yazi=g.textContent;ht.textContent='';g.disabled=true;g.textContent='Gönderiliyor…';
  var ileri=function(e){eksikT+=e;u.yazildi={puan:u.puan};u.atla=false;i0++;ciz();scrollTo(0,0)};
  var dur=function(m){ht.textContent=m;g.disabled=false;g.textContent=yazi};
  fetch('/api/degerlendir',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({s:S,t:T,slug:u.slug,puan:u.puan,metin:mt})})
  .then(function(r){return r.json().then(function(d){return{ok:r.ok,d:d}})}).then(function(x){
    if(x.ok&&x.d&&x.d.data&&x.d.data.id&&u.F.length){g.textContent='Fotoğraflar yükleniyor…';return fotoYukle(u,x.d.data.id,0,ileri)}
    if(x.ok||(x.d&&x.d.zaten))return ileri(0);
    dur((x.d&&x.d.hata)||'Kaydedilemedi, tekrar deneyin.');
  }).catch(function(){dur('Bağlantı hatası, tekrar deneyin.')});
}
// Adım sırası: değerlendirilmemiş ürünler; u= verilen ürün başa alınır
function kur(bas){Q=U.filter(function(u){return !u.yazildi});var k=Q.findIndex(function(u){return u.slug===bas});if(k>0)Q=Q.slice(k).concat(Q.slice(0,k));i0=0;eksikT=0;Q.forEach(function(u){u.atla=false})}
function son(eksik){
  var n=U.filter(function(u){return u.yazildi}).length,kal=U.filter(function(u){return !u.yazildi});
  M.innerHTML='<div class="kart"><div class="bitti"><div class="ik" aria-hidden="true">✓</div><h1>Teşekkür ederiz!</h1><p>'+(kal.length?n+' ürün değerlendirildi. Diğer ürünleri daha sonra aynı bağlantıdan değerlendirebilirsiniz.':'Görüşleriniz diğer müşterilere yol gösterecek.')+'</p>'+(eksik?'<p>'+eksik+' fotoğraf yüklenemedi; yorumunuz kaydedildi.</p>':'')+'</div>'
  +'<ul class="liste">'+U.map(function(u){return '<li>'+gr(u.gorsel)+'<span class="ad">'+es(u.ad)+'</span>'+(u.yazildi?'<span class="st">'+'★'.repeat(u.yazildi.puan)+'</span>':'<span style="color:var(--sil);font-size:13px">Atlandı</span>')+'</li>'}).join('')+'</ul>'
  +(kal.length?'<a class="git" href="#" id="geri">Kalan ürünleri değerlendir</a><br>':'')+'<a class="git" href="/">Mağazaya dön</a></div>';
  var gb=document.getElementById('geri');if(gb)gb.onclick=function(e){e.preventDefault();kur('');ciz();scrollTo(0,0)};scrollTo(0,0);
}
if(!S||!T)return hata('Bağlantı eksik. Lütfen e-postadaki ya da SMS’teki bağlantıyı kullanın.');
fetch('/api/degerlendir?s='+encodeURIComponent(S)+'&t='+encodeURIComponent(T)).then(function(r){return r.json().then(function(d){return{ok:r.ok,d:d}})}).then(function(x){
  if(!x.ok)return hata((x.d&&x.d.hata)||'Bağlantı geçersiz.');
  U=(x.d.data.urunler||[]).map(function(u){u.puan=5;u.F=[];u.atla=false;return u});ad=x.d.data.ad||'';no=x.d.data.no||'';if(!U.length)return hata('Bu siparişte değerlendirilecek ürün yok.');
  kur(ilk);ciz();
}).catch(function(){hata('Sayfa yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin.')});
})();
</script></body></html>`;
