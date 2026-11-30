// /urunbul/ozel.js — Ürün Bul menüsünün bileşenin kendi ayarlarıyla yapılamayan özelleştirmeleri (gölge DOM'a uygulanır):
// köşe yuvarlaklığı, yoğunluk, yazı renkleri, sekme sırası ve adları, duyuru şeridi, özel kartlar, sabit yazıların değiştirilmesi,
// "sonuç yok" metni. Ayar menü verisindeki config.teUB alanından okunur (bileşenin kullandığı aynı adres; tarayıcı önbelleğinden gelir).
// Yalnız urunbulHtml (ya da önizleme) gerekli gördüğünde sayfaya eklenir; ayar yoksa hiçbir şey yapmaz.
export const URUNBUL_OZEL_JS = String.raw`(function(){'use strict';
var sc=document.querySelector('script[src*="pm-search"]');if(!sc)return;var url=(sc.dataset&&sc.dataset.menuJson)||'/urunbul/menu.json';
var es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(z){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]})};
var guvenli=function(u){u=String(u||'');return /^(\/(?!\/)|https:\/\/|tel:|mailto:|#)/.test(u)?u:''};
fetch(url,{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(d){var E=d&&d.config&&d.config.teUB;if(!E)return;
 var bekle=0;(function kur(){var h=document.getElementById('urun-arama-root'),R=h&&h.shadowRoot;if(!R||!R.querySelector('.panel')){if(bekle++<120)setTimeout(kur,150);return}uygula(R,E)})()
})['catch'](function(){});
function uygula(R,E){
 var css='';
 if(E.kose==='orta')css+='.card{border-radius:12px!important}.li{border-radius:10px!important}.li .im{border-radius:9px!important}.tb{border-radius:10px!important}.fab{border-radius:14px!important}.fab .fi{border-radius:10px!important}.pc{border-radius:10px!important}';
 if(E.kose==='keskin')css+='.card,.li,.li .im,.pc{border-radius:4px!important}.tb{border-radius:6px!important}.fab{border-radius:8px!important}.fab .fi{border-radius:6px!important}';
 if(E.yogunluk==='ferah')css+='.root{font-size:16px!important}.li{padding:10px!important}.tb{height:42px!important}';
 if(E.yogunluk==='siki')css+='.root{font-size:14px!important}.li{padding:6px!important}.li .im{width:48px!important;height:48px!important}.tb{height:34px!important}';
 if(E.yazi)css+='.root{--ink:'+E.yazi+'!important}';if(E.yaziAcik)css+='.root{--mu:'+E.yaziAcik+'!important}';
 var S=E.sekme;if(S&&S.sira&&S.sira[0]==='pages')css+='.tb[data-v="pages"]{order:-1}';
 var A=E.alan;if(A){var dy=A.duyuru||{};css+='.teub-d{display:flex;align-items:center;justify-content:center;gap:8px;padding:8px 14px;font-size:13.5px;font-weight:600;line-height:1.35;text-align:center;background:'+(dy.renk||'var(--pr)')+';color:'+(dy.yazi||'#fff')+'}.teub-d a{color:inherit;text-decoration:underline;text-underline-offset:2px}'
  +'.teub-k{padding:6px 14px 12px}.teub-k .hh{font-weight:700;font-size:14px;margin:4px 0 8px}.teub-kl{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(220px,1fr);gap:10px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}'
  +'.teub-c{display:flex;gap:10px;align-items:center;border:1px solid var(--ln);border-radius:14px;padding:10px;background:#fff;min-width:0;color:var(--ink)}.teub-c:hover{border-color:var(--pr)}.teub-c img{width:48px;height:48px;border-radius:10px;object-fit:cover;flex:none;background:var(--bg)}.teub-c b{display:block;font-size:14px}.teub-c small{display:block;color:var(--mu);font-size:12.5px;margin-top:2px;line-height:1.35}';}
 if(css){var st=document.createElement('style');st.id='teub-css';st.textContent=css;R.appendChild(st)}
 // Sekme adları
 if(S&&S.adlar)[['home',S.adlar.home],['pages',S.adlar.pages]].forEach(function(x){if(!x[1])return;var b=R.querySelector('.tb[data-v="'+x[0]+'"]');if(b){var a=b.querySelector('.tl'),c=b.querySelector('.ts');if(a)a.textContent=x[1];if(c)c.textContent=x[1]}});
 // Duyuru şeridi
 if(A&&A.duyuru&&A.duyuru.aktif&&A.duyuru.metin&&!R.querySelector('.teub-d')){var p=R.querySelector('.panel'),m=R.querySelector('.panel .mid');if(p&&m){var dv=document.createElement('div');dv.className='teub-d';var l=guvenli(A.duyuru.link);dv.innerHTML=l?'<a href="'+es(l)+'">'+es(A.duyuru.metin)+'</a>':es(A.duyuru.metin);p.insertBefore(dv,m)}}
 // Özel kartlar (ana sekmede)
 var kart=function(){if(!A||!A.kartlar||!A.kartlar.length)return;var H=R.querySelector('.pane.home');if(!H||!H.firstChild||H.querySelector('.teub-k'))return;var w=document.createElement('div');w.className='teub-k';
  w.innerHTML=(A.baslik?'<div class="hh">'+es(A.baslik)+'</div>':'')+'<div class="teub-kl">'+A.kartlar.map(function(k){var l=guvenli(k.link),g=guvenli(k.gorsel);return '<a class="teub-c"'+(l?' href="'+es(l)+'"':'')+'>'+(g?'<img src="'+es(g)+'" alt="" loading="lazy">':'')+'<span><b>'+es(k.baslik)+'</b>'+(k.metin?'<small>'+es(k.metin)+'</small>':'')+'</span></a>'}).join('')+'</div>';
  if(A.konum==='alt')H.appendChild(w);else H.insertBefore(w,H.firstChild)};
 // Sabit yazılar ve "sonuç yok" metni
 var M=E.metin||{},anah=Object.keys(M),B=E.bos;
 var metin=function(kok){if(!anah.length||!kok)return;var w=document.createTreeWalker(kok,NodeFilter.SHOW_TEXT,null),n,L=[];while((n=w.nextNode()))L.push(n);L.forEach(function(t){var v=t.nodeValue,k=v.trim();if(k&&M[k]&&M[k]!==k)t.nodeValue=v.replace(k,M[k])})};
 var bos=function(){if(!B)return;var e=R.querySelector('.results .empty');if(!e||e.dataset.teub)return;e.dataset.teub=1;var b=e.querySelector('b'),pp=e.querySelector('p');
  if(B.b&&b){var q=(b.textContent.match(/^“(.*)” için sonuç yok$/)||[])[1];if(q!=null)b.textContent=B.b.replace(/\{q\}/g,q)}
  if(B.p&&pp&&pp.firstChild&&pp.firstChild.nodeType===3){pp.firstChild.nodeValue=B.p+' '}};
 var calis=0,isle=function(){calis=0;kart();bos();metin(R.querySelector('.panel'));metin(R.querySelector('.fab'))};
 isle();try{new MutationObserver(function(){if(!calis){calis=1;(window.requestAnimationFrame||setTimeout)(isle)}}).observe(R,{childList:true,subtree:true})}catch(e){}
}
})();`;
