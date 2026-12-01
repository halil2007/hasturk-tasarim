// Uygulamalar › Kur endeksli fiyat: ürün sayfasında TL fiyatın yanında/altında döviz karşılığı (/kur.js).
// window.TE_KUR = { v:[[tlFiyat, para, dovizFiyat, seçenek]], b:'kod'|'sembol', k:'alt'|'yan', o:'≈' }
// Görünen TL fiyat hangi seçeneğe aitse onun döviz fiyatı yazılır; eşleşme yoksa (ör. kampanya) hiçbir şey yazılmaz. Sepet ve ödeme her zaman TL.
export const KUR_JS = `(function(){var D=window.TE_KUR;if(!D||!D.v||!D.v.length)return;var p=document.querySelector('.buy .price');if(!p)return;
var st=document.createElement('style');st.textContent='.teKur{display:block;font-size:14px;font-weight:600;color:#5f6b62;margin:6px 0 4px;letter-spacing:0}.teKur.yan{display:inline-block;margin:0 0 0 10px;vertical-align:middle}';document.head.appendChild(st);
var el=document.createElement('span');el.className='teKur'+(D.k==='yan'?' yan':'');el.setAttribute('aria-label','Döviz karşılığı');
if(D.k==='yan'){p.appendChild(el)}else{p.insertAdjacentElement('afterend',el);try{new MutationObserver(function(){if(p.nextElementSibling!==el&&el.isConnected&&p.parentNode)p.insertAdjacentElement('afterend',el)}).observe(p.parentNode,{childList:true})}catch(e){}}
var oku=function(){var t=(p.cloneNode(true));var x=t.querySelector('.teKur');if(x)x.remove();var s=(t.textContent||'').replace(/\\s/g,''),m=s.match(/(\\d{1,3}(?:\\.\\d{3})*|\\d+)(?:,(\\d{1,2}))?/);return m?+(m[1].replace(/\\./g,'')+'.'+(m[2]||'0')):0};
var bic=function(para,n){try{if(D.b==='sembol')return new Intl.NumberFormat('tr-TR',{style:'currency',currency:para}).format(n);return n.toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+para}catch(e){return n.toFixed(2)+' '+para}};
var son='',ciz=function(){var tl=oku(),k=String(tl);if(k===son)return;son=k;var e=null;for(var i=0;i<D.v.length;i++){if(Math.abs(D.v[i][0]-tl)<0.01){e=D.v[i];break}}
 el.textContent=e?((D.o?D.o+' ':'')+bic(e[1],e[2])):'';el.style.display=e?'':'none'};
ciz();try{new MutationObserver(function(){ciz()}).observe(p,{childList:true,subtree:true,characterData:true})}catch(e){}})();`;
