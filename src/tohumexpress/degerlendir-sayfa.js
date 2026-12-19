// /degerlendir?s=<sipariş no>&t=<imza> — yorum e-postasındaki bağlantının açtığı sayfa (giriş gerektirmez).
// Siparişteki ürünler sırayla: yıldız + isteğe bağlı yorum → Gönder (anında kaydedilir) → sonraki ürün. "Atla" ile geçilebilir;
// sayfa kapatılırsa değerlendirilenler kayıtlıdır, aynı bağlantı açıldığında kalan ürünlerden devam eder. API: /api/degerlendir
export const DEG_HTML = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>Ürünlerinizi değerlendirin | Tohum Express</title>
<style>
:root{--y:#1d6b34;--y2:#15532a;--ink:#1f2d1f;--sil:#66725f;--cz:#e3e9e1;--zm:#f5f7f2;--sari:#f2a516}
*{box-sizing:border-box}html,body{margin:0}body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:var(--ink);background:var(--zm);line-height:1.5}
header{background:#fff;border-bottom:1px solid var(--cz)}header a{display:block;max-width:640px;margin:0 auto;padding:14px 16px;font-weight:800;font-size:19px;color:var(--y);text-decoration:none;letter-spacing:-.01em}
main{max-width:640px;margin:0 auto;padding:22px 16px 48px}
h1{font-size:22px;margin:0 0 4px;letter-spacing:-.01em}.alt{color:var(--sil);margin:0 0 18px;font-size:15px}
.ilerle{display:flex;align-items:center;gap:10px;margin:0 0 14px;font-size:13.5px;color:var(--sil)}.ilerle .cubuk{flex:1;height:6px;background:var(--cz);border-radius:9px;overflow:hidden}.ilerle .cubuk i{display:block;height:100%;background:var(--y);width:0;transition:width .3s}
.kart{background:#fff;border:1px solid var(--cz);border-radius:14px;padding:18px}
.urun{display:flex;gap:14px;align-items:center;margin:0 0 16px}.urun img,.urun .bos{width:84px;height:84px;border-radius:10px;object-fit:contain;background:var(--zm);border:1px solid var(--cz);flex:none}
.urun b{font-size:16px;line-height:1.35}
.yildiz{display:flex;gap:6px;margin:0 0 6px}.yildiz button{appearance:none;border:0;background:none;padding:2px;cursor:pointer;font-size:38px;line-height:1;color:#d7dcd3;min-width:44px;min-height:44px}
.yildiz button.on{color:var(--sari)}.yildiz button:focus-visible{outline:2px solid var(--y);outline-offset:2px;border-radius:6px}
.yazi{font-size:13.5px;color:var(--sil);min-height:20px;margin:0 0 12px}
label.e{display:block;font-size:14px;font-weight:600;margin:0 0 6px}textarea{width:100%;min-height:110px;border:1px solid #cfd8cc;border-radius:10px;padding:10px 12px;font:inherit;font-size:15px;resize:vertical}
textarea:focus{outline:2px solid var(--y);outline-offset:0;border-color:var(--y)}
.say{font-size:12px;color:var(--sil);text-align:right;margin:4px 0 0}
.dug{display:flex;gap:10px;margin:16px 0 0;flex-wrap:wrap}.dug button{font:inherit;font-weight:700;font-size:15px;border-radius:10px;padding:12px 18px;cursor:pointer;min-height:46px}
.ana{background:var(--y);color:#fff;border:0;flex:1}.ana:hover{background:var(--y2)}.ana:disabled{opacity:.55;cursor:default}
.ikincil{background:#fff;color:var(--ink);border:1px solid #cfd8cc}
.hata{color:#b42318;font-size:14px;margin:10px 0 0;min-height:1px}
.liste{list-style:none;padding:0;margin:16px 0 0}.liste li{display:flex;gap:10px;align-items:center;padding:10px 0;border-top:1px solid var(--cz);font-size:14.5px}.liste li:first-child{border-top:0}
.liste img,.liste .bos{width:44px;height:44px;border-radius:8px;object-fit:contain;border:1px solid var(--cz);background:var(--zm);flex:none}.liste .ad{flex:1;min-width:0}
.etk{font-size:12.5px;font-weight:700;border-radius:20px;padding:3px 9px;white-space:nowrap}.etk.ok{background:#e8f3ea;color:var(--y)}.etk.yok{background:#f3f4f1;color:var(--sil)}
.liste button{font:inherit;font-size:13px;font-weight:700;color:var(--y);background:none;border:1px solid var(--cz);border-radius:8px;padding:6px 10px;cursor:pointer}
.bitti{text-align:center;padding:8px 0 4px}.bitti .ik{font-size:44px;line-height:1;margin:0 0 6px;color:var(--y)}.bitti p{margin:6px 0;color:var(--sil)}
a.git{display:inline-block;margin:14px 0 0;color:var(--y);font-weight:700}
.not{font-size:13px;color:var(--sil);margin:16px 0 0}
.foto{margin:14px 0 0}.foto .fb{display:inline-flex;align-items:center;gap:8px;font:inherit;font-size:14px;font-weight:700;color:var(--y);background:#fff;border:1.5px dashed #b9c9bb;border-radius:10px;padding:10px 14px;cursor:pointer;min-height:44px}
.foto .fb:hover{border-color:var(--y)}.foto .fb svg{width:20px;height:20px}.foto small{display:block;font-size:12.5px;color:var(--sil);margin:6px 0 0}
.onz{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 0}.onz span{position:relative;width:76px;height:76px;border-radius:10px;overflow:hidden;border:1px solid var(--cz);background:var(--zm)}
.onz img{width:100%;height:100%;object-fit:cover;display:block}.onz button{position:absolute;top:3px;right:3px;width:26px;height:26px;border-radius:50%;border:0;background:rgba(20,30,22,.72);color:#fff;font-size:16px;line-height:1;cursor:pointer}
</style></head><body>
<header><a href="/">Tohum Express</a></header>
<main id="m"><p class="alt">Yükleniyor…</p></main>
<script>
(function(){
var q=new URLSearchParams(location.search),S=q.get('s')||'',T=q.get('t')||'',ilk=q.get('u')||'',M=document.getElementById('m');
var U=[],i=0,puan=0,ad='',no='',F=[];
// Fotoğraf: tarayıcıda en çok 1600 px'e küçültülür ve yeniden kodlanır (konum dahil EXIF bilgisi silinir)
function kucult(f){return new Promise(function(ok,red){if(!/^image\\//.test(f.type||'')&&!/\\.(jpe?g|png|webp|heic|heif)$/i.test(f.name||''))return red('tur');var im=new Image(),url=URL.createObjectURL(f);im.onload=function(){URL.revokeObjectURL(url);var m=1600,w=im.naturalWidth,h=im.naturalHeight,o=Math.min(1,m/Math.max(w,h));var c=document.createElement('canvas');c.width=Math.round(w*o);c.height=Math.round(h*o);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
 var dene=function(tur,k){c.toBlob(function(b){if(!b)return red('kod');if(tur==='image/webp'&&b.type!=='image/webp')return dene('image/jpeg',.85);if(b.size>1400000&&k>.5)return dene(tur,k-.15);ok(b)},tur,k)};dene('image/webp',.82)};im.onerror=function(){URL.revokeObjectURL(url);red('ac')};im.src=url})}
function onz(){var o=document.getElementById('onz');if(!o)return;o.innerHTML=F.map(function(b,k){return '<span><img src="'+b.u+'" alt="Eklenen fotoğraf '+(k+1)+'"><button type="button" data-s="'+k+'" aria-label="Fotoğrafı kaldır">×</button></span>'}).join('');var fb=document.getElementById('fb');if(fb)fb.hidden=F.length>=3;
 o.querySelectorAll('button').forEach(function(b){b.onclick=function(){var x=F.splice(+b.dataset.s,1)[0];if(x)URL.revokeObjectURL(x.u);onz()}})}
function fotoYukle(id,k,bitti){if(k>=F.length)return bitti(0);var g=document.getElementById('gn');if(g)g.textContent='Fotoğraf yükleniyor ('+(k+1)+'/'+F.length+')…';
 fetch('/api/yorum-foto?id='+encodeURIComponent(id)+'&s='+encodeURIComponent(S)+'&t='+encodeURIComponent(T),{method:'POST',headers:{'Content-Type':F[k].b.type},body:F[k].b}).then(function(r){if(!r.ok)throw 0;fotoYukle(id,k+1,bitti)}).catch(function(){bitti(F.length-k)})}
var YZ=['','Hiç beğenmedim','Beğenmedim','İdare eder','Beğendim','Çok beğendim'];
function es(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function gr(u,c){return u?'<img src="'+es(u)+'" alt="" class="'+(c||'')+'" loading="lazy">':'<span class="bos"></span>'}
function hata(m){M.innerHTML='<h1>Değerlendirme</h1><div class="kart"><p style="margin:0">'+es(m)+'</p><a class="git" href="/">Mağazaya git</a></div>'}
function kalan(){return U.filter(function(u){return !u.yazildi&&!u.atla})}
function siradaki(bas){for(var k=0;k<U.length;k++){var j=(bas+k)%U.length;if(!U[j].yazildi&&!U[j].atla)return j}return -1}
function ilerle(){var n=U.filter(function(u){return u.yazildi}).length;return '<div class="ilerle"><span>'+n+' / '+U.length+' değerlendirildi</span><span class="cubuk"><i style="width:'+Math.round(n*100/U.length)+'%"></i></span></div>'}
function ciz(){
  var j=siradaki(i);if(j<0)return son();i=j;var u=U[i];puan=0;
  M.innerHTML='<h1>Ürünlerinizi değerlendirin</h1><p class="alt">'+(ad?'Merhaba '+es(ad)+', ':'')+'#'+es(no)+' numaralı siparişinizdeki ürünleri sırayla puanlayın. Her gönderim hemen kaydedilir.</p>'+ilerle()
  +'<div class="kart"><div class="urun">'+gr(u.gorsel)+'<b>'+es(u.ad)+'</b></div>'
  +'<div class="yildiz" role="radiogroup" aria-label="Puan">'+[1,2,3,4,5].map(function(n){return '<button type="button" role="radio" aria-checked="false" aria-label="'+n+' yıldız" data-n="'+n+'">★</button>'}).join('')+'</div>'
  +'<div class="yazi" id="yz">Puan vermek için yıldızlara dokunun</div>'
  +'<label class="e" for="mt">Yorumunuz <span style="font-weight:400;color:var(--sil)">(isteğe bağlı)</span></label><textarea id="mt" maxlength="1000" placeholder="Ürünü nasıl buldunuz? Kullanırken neye dikkat ettiniz?"></textarea><div class="say" id="sy">0 / 1000</div>'
  +'<div class="foto"><button type="button" class="fb" id="fb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>Fotoğraf ekle</button><input type="file" id="fi" accept="image/*" multiple hidden><small>İsteğe bağlı, en çok 3 fotoğraf. Ürünün kendisini gösteren fotoğraflar yayınlanır.</small><div class="onz" id="onz"></div></div>'
  +'<div class="hata" id="ht" role="alert"></div>'
  +'<div class="dug"><button type="button" class="ana" id="gn" disabled>'+(kalan().length>1?'Gönder ve sonrakine geç':'Gönder')+'</button>'+(kalan().length>1?'<button type="button" class="ikincil" id="at">Bu ürünü atla</button>':'')+'</div></div>'
  +'<p class="not">Yorumunuz kontrol edildikten sonra ürün sayfasında adınızın baş harfiyle yayınlanır.</p>';
  F.forEach(function(x){URL.revokeObjectURL(x.u)});F=[];
  var fi=document.getElementById('fi');document.getElementById('fb').onclick=function(){fi.click()};
  fi.onchange=function(){var L=[].slice.call(fi.files||[]).slice(0,3-F.length),ht=document.getElementById('ht');ht.textContent='';fi.value='';
   L.reduce(function(p,f){return p.then(function(){return kucult(f).then(function(b){F.push({b:b,u:URL.createObjectURL(b)});onz()},function(){ht.textContent='Bu dosya açılamadı; JPEG ya da PNG fotoğraf seçin.'})})},Promise.resolve())};
  var B=M.querySelectorAll('.yildiz button');
  B.forEach(function(b){b.onclick=function(){puan=+b.dataset.n;B.forEach(function(x){var on=+x.dataset.n<=puan;x.classList.toggle('on',on);x.setAttribute('aria-checked',+x.dataset.n===puan?'true':'false')});document.getElementById('yz').textContent=YZ[puan];document.getElementById('gn').disabled=false}});
  var mt=document.getElementById('mt');mt.oninput=function(){document.getElementById('sy').textContent=mt.value.length+' / 1000'};
  document.getElementById('gn').onclick=gonder;var at=document.getElementById('at');if(at)at.onclick=function(){u.atla=1;i++;ciz();scrollTo(0,0)};
}
function gonder(){
  var u=U[i],g=document.getElementById('gn'),ht=document.getElementById('ht');if(!puan){ht.textContent='Lütfen puan verin.';return}
  g.disabled=true;g.textContent='Kaydediliyor…';ht.textContent='';var mt=document.getElementById('mt').value.trim();
  fetch('/api/degerlendir',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({s:S,t:T,slug:u.slug,puan:puan,metin:mt})})
  .then(function(r){return r.json().then(function(d){return{ok:r.ok,d:d}})}).then(function(x){
    var ilerle2=function(eks){u.yazildi={puan:puan,metin:mt,foto:F.length-eks};if(eks){ht.textContent='Yorumunuz kaydedildi; '+eks+' fotoğraf yüklenemedi.';g.textContent='Sonrakine geç';g.disabled=false;g.onclick=function(){i++;ciz();scrollTo(0,0)};return}i++;ciz();scrollTo(0,0)};
    if(x.ok&&x.d&&x.d.data&&x.d.data.id&&F.length)return fotoYukle(x.d.data.id,0,ilerle2);
    if(x.ok||(x.d&&x.d.zaten))return ilerle2(0);
    ht.textContent=(x.d&&x.d.hata)||'Kaydedilemedi, tekrar deneyin.';g.disabled=false;g.textContent='Tekrar dene';
  }).catch(function(){ht.textContent='Bağlantı hatası, tekrar deneyin.';g.disabled=false;g.textContent='Tekrar dene'});
}
function son(){
  var n=U.filter(function(u){return u.yazildi}).length,a=U.filter(function(u){return !u.yazildi});
  M.innerHTML='<h1>'+(a.length?'Şimdilik bu kadar':'Teşekkür ederiz!')+'</h1><p class="alt">'+(a.length?n+' ürün değerlendirildi. Atladığınız ürünleri şimdi ya da daha sonra bu bağlantıdan değerlendirebilirsiniz.':'Tüm ürünlerinizi değerlendirdiniz. Görüşleriniz diğer müşterilere yol gösterecek.')+'</p>'
  +ilerle()+'<div class="kart">'+(a.length?'':'<div class="bitti"><div class="ik">✓</div></div>')
  +'<ul class="liste">'+U.map(function(u,k){return '<li>'+gr(u.gorsel)+'<span class="ad">'+es(u.ad)+'</span>'+(u.yazildi?'<span class="etk ok">'+'★'.repeat(u.yazildi.puan)+'</span>':'<button type="button" data-k="'+k+'">Değerlendir</button>')+'</li>'}).join('')+'</ul>'
  +'<a class="git" href="/">Mağazaya dön</a></div>';
  M.querySelectorAll('.liste button').forEach(function(b){b.onclick=function(){var k=+b.dataset.k;U[k].atla=0;i=k;ciz();scrollTo(0,0)}});
}
if(!S||!T)return hata('Bağlantı eksik. Lütfen e-postadaki bağlantıyı kullanın.');
fetch('/api/degerlendir?s='+encodeURIComponent(S)+'&t='+encodeURIComponent(T)).then(function(r){return r.json().then(function(d){return{ok:r.ok,d:d}})}).then(function(x){
  if(!x.ok)return hata((x.d&&x.d.hata)||'Bağlantı geçersiz.');
  U=x.d.data.urunler||[];ad=x.d.data.ad||'';no=x.d.data.no||'';if(!U.length)return hata('Bu siparişte değerlendirilecek ürün yok.');
  var k=U.findIndex(function(u){return u.slug===ilk});i=k>=0?k:0;ciz();
}).catch(function(){hata('Sayfa yüklenemedi. Bağlantınızı kontrol edip yeniden deneyin.')});
})();
</script></body></html>`;
