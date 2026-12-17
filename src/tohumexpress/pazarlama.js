// Pazarlama: popuplar (popup / bildirim barı / bildirim penceresi), e-posta & SMS kampanyaları (yalnız izinli alıcılar),
// geri kazanım otomasyonu, aboneler, pazarlama özeti ve ayarlar.
// İzin: ticari e-posta yalnız "abone:<e-posta>" kaydı olanlara ya da bülten onayı veren üyelere; ticari SMS yalnız
// SMS onayı olanlara ve NetGSM İYS filtresiyle (iysfilter 11) gönderilir. Her e-postada ayrılma bağlantısı bulunur.
// Kaynak izleme: kampanya bağlantılarına ?pz=<kimlik> eklenir; site çerezi (te_pz, 7 gün) siparişe "pazarlama" kaynağı yazar.
import { katalogOku, urunDisa } from './katalog-api.js';
import { pazarlamaEpostasi, epostaDugme } from './eposta.js';
import { smsGonder } from './sms.js';
import { ayrilmaBaglantisi } from './uye-api.js';
import { segmentler, segmentUyeleri, musteriTablosu, izinler } from './segment.js';
import { terkOtomatik } from './sepet-terk.js';
import { katSayfasiMi, KAT_SLUG } from './kat-yol.js';

const SITE = 'https://tohumexpress.com';
const ep = (e) => String(e || '').trim().toLowerCase();
const EPOSTA = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i;
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u0008\u000b-\u001f<>]/g, '').trim().slice(0, n);
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
const kimlik = (on) => on + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
const ipAg = (req) => { const ip = req.headers.get('cf-connecting-ip') || 'x'; return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; };
const oku = async (env, k, v) => (await env.SIPARIS.get(k, 'json')) || v;

// ================= Ayarlar =================
const AYAR_V = { terk_oto: { aktif: false, saat: 2 }, popup_acik: true, alt_bilgi: '', sms_ret: '', winback: { aktif: false, gun: 60, kampanya: '', konu: 'Sizi özledik', metin: 'Bahçeniz için yeni ürünlerimiz ve size özel indiriminiz sizi bekliyor.' } };
export async function pzAyar(env) { const a = await oku(env, 'pz:ayar', {}); return { ...AYAR_V, ...a, winback: { ...AYAR_V.winback, ...(a.winback || {}) } }; }

// ================= Kaynak izleme =================
// ?pz=<kimlik> ile gelen ziyaret: çerez + tıklama sayacı (aynı ağdan günde bir)
export async function pzTiklama(req, env, url) {
  const id = temiz(url.searchParams.get('pz'), 30).replace(/[^\w-]/g, ''); if (!id) return null;
  try { const g = new Date().toISOString().slice(0, 10), k = 'pz-tik-ip:' + id + ':' + g + ':' + ipAg(req);
    if (!(await env.SIPARIS.get(k))) { await env.SIPARIS.put(k, '1', { expirationTtl: 2 * 86400 }); const s = await oku(env, 'pz-tik:' + id, { n: 0 }); s.n++; await env.SIPARIS.put('pz-tik:' + id, JSON.stringify(s)); } } catch (e) {}
  const u = new URL(url); u.searchParams.delete('pz'); // yol baştaki / ve \ temizlenip tek / ile kurulur: '//başka.site' dış yönlendirme olmaz
  return new Response(null, { status: 302, headers: { Location: '/' + u.pathname.replace(/^[\/\\]+/, '') + (u.search || '') + u.hash, 'Set-Cookie': `te_pz=${id}.${Date.now()}; Path=/; Max-Age=${7 * 86400}; SameSite=Lax; Secure`, 'Cache-Control': 'no-store' } });
}
// Siparişe yazılacak kaynak (çerezden; 7 gün)
export function pzKaynak(req) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)te_pz=([\w-]{1,30})\.(\d{10,15})/); if (!m) return null;
  if (Date.now() - +m[2] > 7 * 864e5) return null;
  const id = m[1]; return { kaynak: id.startsWith('P') ? 'popup' : id.startsWith('O') || id.startsWith('o-') ? 'otomasyon' : 'kampanya', id, t: new Date(+m[2]).toISOString() };
}

// ================= Popuplar =================
// { id, tur:'popup'|'bar'|'pencere', ad, aktif, baslik, metin, buton, link, eposta (e-posta topla), telefon (SMS izni de iste), kupon, renk, arka, yazi, gorsel,
//   sayac (bitişe geri sayım; bit gerekir), konum, gecikme, kaydirma, cikis, sayfalar ('secili': ana (ana sayfa) + katlar (ana kategori anahtarları; o kategorinin kategori ve ürün sayfaları)), cihaz, siklik:'her'|'oturum'|'gun'|'bir', bas, bit, ist:{ g, t, e } }
const POP_ALAN = ['tur', 'ad', 'baslik', 'metin', 'buton', 'link', 'kupon', 'renk', 'arka', 'yazi', 'gorsel', 'konum', 'sayfalar', 'cihaz', 'siklik', 'tesekkur'];
export async function popuplar(env) { return (await oku(env, 'popuplar', [])).filter((x) => x && x.id); }
function popupAl(v, eski) {
  const x = { ...(eski || {}) };
  for (const k of POP_ALAN) if (v[k] != null) x[k] = temiz(v[k], k === 'metin' ? 600 : k === 'gorsel' || k === 'link' ? 400 : 120);
  for (const k of ['aktif', 'eposta', 'telefon', 'cikis', 'ana', 'sayac']) if (v[k] != null) x[k] = !!v[k];
  if (v.katlar != null) x.katlar = (Array.isArray(v.katlar) ? v.katlar : []).filter((k) => Object.hasOwn(KAT_SLUG, k)).slice(0, 20);
  for (const k of ['gecikme', 'kaydirma']) if (v[k] != null) x[k] = Math.max(0, Math.min(k === 'gecikme' ? 600 : 100, parseInt(v[k], 10) || 0));
  for (const k of ['bas', 'bit']) if (v[k] !== undefined) x[k] = v[k] && !isNaN(Date.parse(v[k])) ? new Date(v[k]).toISOString() : null;
  x.tur = ['popup', 'bar', 'pencere'].includes(x.tur) ? x.tur : 'popup';
  x.siklik = ['her', 'oturum', 'gun', 'bir'].includes(x.siklik) ? x.siklik : 'oturum';
  x.cihaz = ['hepsi', 'mobil', 'masaustu'].includes(x.cihaz) ? x.cihaz : 'hepsi';
  x.sayfalar = ['hepsi', 'anasayfa', 'urun', 'kategori', 'blog', 'secili'].includes(x.sayfalar) ? x.sayfalar : 'hepsi';
  if (x.sayfalar === 'secili' && !x.ana && !(x.katlar || []).length) return { hata: 'Seçili sayfalar için ana sayfayı ya da en az bir kategoriyi işaretleyin.' };
  if (x.link && !/^(https:\/\/|\/)/.test(x.link)) return { hata: 'Bağlantı https:// ya da / ile başlamalı.' };
  if (x.gorsel && !/^https:\/\//.test(x.gorsel)) return { hata: 'Görsel adresi https:// ile başlamalı.' };
  for (const k of ['renk', 'arka', 'yazi']) if (x[k] && !/^#[0-9a-f]{3,8}$/i.test(x[k])) x[k] = '';
  if (!x.ad) return { hata: 'Popup adını yazın (yalnız panelde görünür).' };
  if (!x.baslik && x.tur !== 'bar' && !x.metin) return { hata: 'Başlık ya da metin yazın.' };
  if (x.tur === 'bar' && !x.metin && !x.baslik) return { hata: 'Bildirim barı metnini yazın.' };
  if (x.bas && x.bit && x.bit <= x.bas) return { hata: 'Bitiş tarihi başlangıçtan sonra olmalı.' };
  if (x.sayac && !x.bit) return { hata: 'Geri sayım için bitiş tarihi girin.' };
  if (x.aktif == null) x.aktif = true;
  return { x };
}
const popupDisa = (x) => ({ ...x, ist: x.ist || { g: 0, t: 0, e: 0 } });
// Popup istatistikleri "pop-ist:<id>" anahtarında; listede kalan eski sayılar üzerine eklenir
async function popIstArt(env, id, o) { const k = 'pop-ist:' + id, x = (await env.SIPARIS.get(k, 'json')) || {}; x[o] = (+x[o] || 0) + 1; await env.SIPARIS.put(k, JSON.stringify(x)); }
async function popIstEkle(env, L) { return Promise.all(L.map(async (x) => { const y = (await env.SIPARIS.get('pop-ist:' + x.id, 'json')) || {}, a = x.ist || {}; return { ...x, ist: { g: (+a.g || 0) + (+y.g || 0), t: (+a.t || 0) + (+y.t || 0), e: (+a.e || 0) + (+y.e || 0) } }; })); }
const sayfaTuru = (yol) => yol === '/' ? 'anasayfa' : /^\/blog/.test(yol) ? 'blog' : /^\/k\//.test(yol) || katSayfasiMi(yol) ? 'kategori' : 'urun'; // temiz kategori adresleri dahil (kat-yol.js)
// Site: GET /api/popup?yol=/&cihaz=mobil  → uygun popuplar (istatistiksiz, kuponsuz); POST /api/popup { id, olay } ; POST /api/popup/abone { id, eposta, tel, izin, sms_izin }
export async function popupIstek(req, env, p, j) {
  if (p === '/api/popup' && req.method === 'GET') {
    const a = await pzAyar(env); if (!a.popup_acik) return j({ data: [] }, 200);
    const u = new URL(req.url), yol = String(u.searchParams.get('yol') || '/').slice(0, 200), cihaz = u.searchParams.get('cihaz') === 'mobil' ? 'mobil' : 'masaustu', n = Date.now(), kat0 = String(u.searchParams.get('kat') || ''), kat = Object.hasOwn(KAT_SLUG, kat0) ? kat0 : '';
    if (/^\/(odeme|sepet|hesabim|giris|yonetim)/.test(yol)) return j({ data: [] });
    const tur = sayfaTuru(yol);
    const L = (await popuplar(env)).filter((x) => x.aktif && (!x.bas || Date.parse(x.bas) <= n) && (!x.bit || Date.parse(x.bit) >= n) && (x.cihaz === 'hepsi' || x.cihaz === cihaz) && (x.sayfalar === 'hepsi' || x.sayfalar === tur || (x.sayfalar === 'secili' && ((x.ana && tur === 'anasayfa') || (!!kat && tur !== 'anasayfa' && tur !== 'blog' && (x.katlar || []).includes(kat))))))
      .map(({ ist, kupon, ...x }) => ({ ...x, kupon_var: !!kupon }));
    return new Response(JSON.stringify({ data: L }), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' } });
  }
  if (p === '/api/popup' && req.method === 'POST') {
    let v; try { v = JSON.parse((await req.text()).slice(0, 400)); } catch (e) { return j({ ok: false }, 400); }
    const o = { g: 'g', t: 't' }[v.olay], id = temiz(v.id, 30); if (!o || !id) return j({ ok: false }, 400);
    const hk = 'pop-ip:' + id + ':' + o + ':' + ipAg(req); if (await env.SIPARIS.get(hk)) return j({ ok: true }); await env.SIPARIS.put(hk, '1', { expirationTtl: 3600 });
    if ((await popuplar(env)).some((y) => y.id === id)) await popIstArt(env, id, o); // sayaç ayrı anahtarda: ziyaretçi isteği panel ayar listesini yeniden yazmaz
    return j({ ok: true });
  }
  if (p === '/api/popup/abone' && req.method === 'POST') {
    const org = req.headers.get('origin'); try { if (org && new URL(org).host !== new URL(req.url).host) return j({ hata: 'yetkisiz istek' }, 403); } catch (e) { return j({ hata: 'yetkisiz istek' }, 403); }
    let v; try { v = JSON.parse((await req.text()).slice(0, 1000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const sk = 'pop-abone-ip:' + ipAg(req), say = +(await env.SIPARIS.get(sk)) || 0; if (say >= 8) return j({ hata: 'Çok fazla deneme yapıldı; biraz sonra tekrar deneyin.' }, 429); await env.SIPARIS.put(sk, String(say + 1), { expirationTtl: 3600 });
    const L = await popuplar(env), x = L.find((y) => y.id === temiz(v.id, 30) && y.aktif); if (!x || !x.eposta) return j({ hata: 'Bu form artık geçerli değil.' }, 404);
    const e = ep(v.eposta); if (!EPOSTA.test(e)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
    if (v.izin !== true) return j({ hata: 'Devam etmek için ticari ileti onayını işaretleyin.' }, 422);
    const k = 'abone:' + e; if (!(await env.SIPARIS.get(k)) && !(await env.SIPARIS.get('abone-ret:' + e))) await env.SIPARIS.put(k, JSON.stringify({ eposta: e, t: new Date().toISOString(), kaynak: 'popup:' + x.id, ip_ag: ipAg(req), onay: 'Kampanya, indirim ve yeni ürünler hakkında ticari elektronik ileti almayı kabul etti (popup)' }));
    const tel = String(v.tel || '').replace(/\D/g, '').slice(-10);
    if (x.telefon && tel.length === 10 && /^5/.test(tel) && v.sms_izin === true) await env.SIPARIS.put('abone-sms:' + tel, JSON.stringify({ tel, eposta: e, t: new Date().toISOString(), kaynak: 'popup:' + x.id, ip_ag: ipAg(req), onay: 'Kampanya ve indirimler hakkında SMS almayı kabul etti (popup)' }));
    await popIstArt(env, x.id, 'e');
    return j({ ok: true, kupon: x.kupon || null, mesaj: x.tesekkur || 'Teşekkürler! Kaydınız alındı.' });
  }
  return null;
}
// Sitede her sayfaya eklenen küçük betik (/popup.js). Çerez seçimi yapılana kadar popup göstermez.
export const POPUP_JS = `(function(){try{
var es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var LS=function(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}},SS=function(k,v){try{if(v===undefined)return sessionStorage.getItem(k);sessionStorage.setItem(k,v)}catch(e){return null}};
var mob=matchMedia('(max-width:760px)').matches,yol=location.pathname;
var gosterildi=function(x){var k='tePop:'+x.id;if(x.siklik==='bir')return !!LS(k);if(x.siklik==='gun')return +LS(k)>Date.now()-864e5;if(x.siklik==='oturum')return !!SS(k);return false};
var isaretle=function(x){var k='tePop:'+x.id;if(x.siklik==='bir'||x.siklik==='gun')LS(k,String(Date.now()));else SS(k,'1')};
var olay=function(id,o){try{fetch('/api/popup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:id,olay:o}),keepalive:true})}catch(e){}};
var css='.tpO{position:fixed;inset:0;background:rgba(15,23,20,.55);z-index:2147483000;display:grid;place-items:center;padding:16px;animation:tpF .25s}.tpK{position:relative;width:100%;max-width:720px;border-radius:20px;overflow:hidden;display:grid;grid-template-columns:1fr 1fr;box-shadow:0 30px 80px -20px rgba(0,0,0,.45);font-family:inherit}.tpK.tek{grid-template-columns:1fr;max-width:440px}.tpK.yatay{grid-template-columns:1fr;max-width:540px;max-height:calc(100vh - 32px);overflow:auto}.tpK.yatay .tpG{min-height:0;aspect-ratio:var(--r);background-size:cover}.tpK.yatay .tpI{padding:22px 26px 24px}.tpG{background:#eef4ee center/cover no-repeat;min-height:260px}.tpI{padding:28px 26px}.tpI h3{margin:0 0 8px;font-size:24px;line-height:1.2}.tpI p{margin:0 0 16px;font-size:15px;line-height:1.55;opacity:.85}.tpX{position:absolute;top:10px;right:10px;width:34px;height:34px;border-radius:50%;border:0;background:rgba(255,255,255,.9);font-size:18px;cursor:pointer;z-index:2}.tpF input[type=email],.tpF input[type=tel]{width:100%;height:46px;border:1.5px solid #d6ddd7;border-radius:11px;padding:0 13px;font:inherit;font-size:15px;margin-bottom:8px;box-sizing:border-box}.tpF label{display:flex;gap:8px;align-items:flex-start;font-size:12px;line-height:1.45;margin:4px 0 8px;opacity:.85;text-align:left}.tpF label input{margin-top:2px;flex:none}.tpB{display:inline-flex;justify-content:center;align-items:center;width:100%;height:48px;border:0;border-radius:12px;font-weight:700;font-size:15.5px;cursor:pointer;text-decoration:none;font-family:inherit}.tpH{color:#b42318;font-size:13px;min-height:0;margin:2px 0 6px}.tpS{margin:-4px 0 16px}.tpS small{display:block;font-size:12px;font-weight:700;opacity:.7;margin:0 0 6px}.tpS div{display:flex;gap:4px;align-items:baseline;flex-wrap:wrap}.tpS b{font-size:21px;font-weight:800;line-height:1;background:rgba(31,107,58,.1);border-radius:8px;padding:6px 8px;min-width:24px;text-align:center;font-variant-numeric:tabular-nums}.tpS i{font-style:normal;font-size:12px;opacity:.7;margin-right:6px}.tpKod{display:flex;gap:8px;align-items:center;justify-content:space-between;border:2px dashed currentColor;border-radius:12px;padding:10px 14px;font-size:20px;font-weight:800;letter-spacing:.06em;margin:6px 0 10px}.tpKod button{border:0;background:rgba(0,0,0,.08);border-radius:8px;padding:6px 10px;cursor:pointer;font-weight:700;font-size:13px}.tpBar{position:fixed;left:0;right:0;z-index:2147482000;display:flex;gap:12px;align-items:center;justify-content:center;padding:10px 44px 10px 14px;font-size:14.5px;font-weight:600;text-align:center;font-family:inherit}.tpBar a{font-weight:800;text-decoration:underline;color:inherit}.tpBar .tpX{top:50%;transform:translateY(-50%);right:8px;width:28px;height:28px;font-size:15px;background:rgba(255,255,255,.25);color:inherit}.tpP{position:fixed;bottom:18px;z-index:2147482500;width:340px;max-width:calc(100vw - 24px);border-radius:16px;box-shadow:0 20px 50px -15px rgba(0,0,0,.35);overflow:hidden;animation:tpY .3s;font-family:inherit}.tpP .tpI{padding:18px 18px 16px}.tpP h3{font-size:17px;padding-right:26px}.tpP p{font-size:14px;margin-bottom:12px}.tpP .tpX{top:8px;right:8px;width:28px;height:28px;font-size:15px}.tpP .tpG{min-height:120px}@keyframes tpF{from{opacity:0}}@keyframes tpY{from{transform:translateY(20px);opacity:0}}@media(max-width:640px){.tpK{grid-template-columns:1fr}.tpG{min-height:150px}.tpI{padding:22px 18px}.tpI h3{font-size:21px}}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
var form=function(x){return x.eposta?'<form class="tpF" novalidate><input type="email" name="e" placeholder="E-posta adresiniz" autocomplete="email" required>'+(x.telefon?'<input type="tel" name="t" placeholder="Cep telefonu (isteğe bağlı)" autocomplete="tel">':'')+'<label><input type="checkbox" name="i"> <span>Kampanya ve yeni ürünler hakkında ticari elektronik ileti almayı kabul ediyorum. İstediğim zaman ayrılabilirim. <a href="/gizlilik-politikasi" target="_blank" style="color:inherit">Aydınlatma metni</a></span></label>'+(x.telefon?'<label><input type="checkbox" name="s"> <span>Telefonuma kampanya SMS\\'i gönderilmesini kabul ediyorum.</span></label>':'')+'<div class="tpH"></div><button class="tpB" type="submit" style="background:'+es(x.renk||'#1f6b3a')+';color:#fff">'+es(x.buton||(x.kupon_var?'Kodu al':'Kaydol'))+'</button></form>':(x.buton&&x.link?'<a class="tpB" href="'+es(x.link)+'" data-t="1" style="background:'+es(x.renk||'#1f6b3a')+';color:#fff">'+es(x.buton)+'</a>':'')};
var p2=function(n){return (n<10?'0':'')+n},sayacBas=function(kok){var e=kok.querySelector('.tpS');if(!e)return;var b=Date.parse(e.dataset.b),i=0,t=function(){var k=b-Date.now();if(!(k>0)){e.remove();clearInterval(i);return}var g=Math.floor(k/864e5),sa=Math.floor(k%864e5/36e5),dk=Math.floor(k%36e5/6e4),sn=Math.floor(k%6e4/1e3);e.innerHTML='<small>Kampanyanın bitmesine</small><div role="timer">'+(g?'<b>'+g+'</b><i>gün</i>':'')+'<b>'+p2(sa)+'</b><i>sa</i><b>'+p2(dk)+'</b><i>dk</i><b>'+p2(sn)+'</b><i>sn</i></div>'};t();i=setInterval(t,1000)};
var bagla=function(x,kok,kapat){sayacBas(kok);var f=kok.querySelector('.tpF');kok.querySelectorAll('[data-t]').forEach(function(a){a.addEventListener('click',function(){olay(x.id,'t')})});if(!f)return;
 f.addEventListener('submit',function(ev){ev.preventDefault();var h=f.querySelector('.tpH'),e=f.e.value.trim();h.textContent='';if(!/^[^@\\s]+@[^@\\s]+\\.[a-z]{2,}$/i.test(e)){h.textContent='Geçerli bir e-posta adresi yazın.';return}if(!f.i.checked){h.textContent='Devam etmek için onay kutusunu işaretleyin.';return}
  var b=f.querySelector('button');b.disabled=true;fetch('/api/popup/abone',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:x.id,eposta:e,izin:true,tel:f.t?f.t.value:'',sms_izin:f.s?f.s.checked:false})}).then(function(r){return r.json().then(function(d){return{r:r,d:d}})}).then(function(z){if(!z.r.ok){h.textContent=z.d.hata||'Kaydedilemedi.';b.disabled=false;return}olay(x.id,'t');LS('tePop:'+x.id,String(Date.now()));
   f.outerHTML='<p style="font-weight:700;margin:0 0 10px">'+es(z.d.mesaj)+'</p>'+(z.d.kupon?'<div class="tpKod" style="color:'+es(x.renk||'#1f6b3a')+'"><span>'+es(z.d.kupon)+'</span><button type="button" data-k="'+es(z.d.kupon)+'">Kopyala</button></div><p style="font-size:13px;margin:0">Kodu ödeme sayfasındaki indirim kuponu alanına yazın.</p>':'');
   var kb=kok.querySelector('[data-k]');if(kb)kb.onclick=function(){try{navigator.clipboard.writeText(kb.dataset.k);kb.textContent='Kopyalandı'}catch(e){}}}).catch(function(){h.textContent='Bağlantı hatası; tekrar deneyin.';b.disabled=false})})};
var goster=function(x){if(x.tur==='popup'&&x.gorsel&&x._r===undefined){var im=new Image(),ok=0,d=function(){if(ok)return;ok=1;x._r=im.naturalWidth&&im.naturalHeight?im.naturalWidth/im.naturalHeight:0;goster(x)};im.onload=d;im.onerror=d;setTimeout(d,2500);im.src=x.gorsel;return}if(document.querySelector('.tpO,.tpP')&&x.tur!=='bar')return;isaretle(x);olay(x.id,'g');var stl='background:'+es(x.arka||'#fff')+';color:'+es(x.yazi||'#17201a');
 if(x.tur==='bar'){var b=document.createElement('div');b.className='tpBar';b.setAttribute('role','region');b.setAttribute('aria-label','Duyuru');b.style.cssText=stl+';'+(x.konum==='alt'?'bottom:0':'top:0')+';background:'+es(x.arka||x.renk||'#1f6b3a')+';color:'+es(x.yazi||'#fff');
  b.innerHTML='<span>'+(x.baslik?'<b>'+es(x.baslik)+'</b> ':'')+es(x.metin||'')+'</span>'+(x.link&&x.buton?' <a href="'+es(x.link)+'" data-t="1">'+es(x.buton)+'</a>':'')+'<button class="tpX" type="button" aria-label="Kapat">×</button>';
  document.body.appendChild(b);if(x.konum!=='alt')document.body.style.paddingTop=(parseInt(getComputedStyle(document.body).paddingTop)||0)+b.offsetHeight+'px';
  b.querySelector('.tpX').onclick=function(){if(x.konum!=='alt')document.body.style.paddingTop='';b.remove()};bagla(x,b);return}
 var ic='<button class="tpX" type="button" aria-label="Kapat">×</button>'+(x.gorsel&&x.tur==='popup'?'<div class="tpG" style="background-image:url(\\''+es(x.gorsel)+'\\')"></div>':'')+'<div class="tpI">'+(x.baslik?'<h3>'+es(x.baslik)+'</h3>':'')+(x.metin?'<p>'+es(x.metin)+'</p>':'')+(x.sayac&&x.bit?'<div class="tpS" data-b="'+es(x.bit)+'"></div>':'')+form(x)+'</div>';
 if(x.tur==='pencere'){var w=document.createElement('div');w.className='tpP';w.setAttribute('role','dialog');w.setAttribute('aria-label',x.baslik||'Bildirim');w.style.cssText=stl+';'+(x.konum==='sol'?'left:18px':'right:18px');w.innerHTML=(x.gorsel?'<div class="tpG" style="background-image:url(\\''+es(x.gorsel)+'\\')"></div>':'')+ic.replace(/<div class="tpG"[^>]*><\\/div>/,'');document.body.appendChild(w);w.querySelector('.tpX').onclick=function(){w.remove()};bagla(x,w);return}
 var o=document.createElement('div');o.className='tpO';o.innerHTML='<div class="tpK'+(x.gorsel?(x._r>1.15?' yatay':''):' tek')+'" role="dialog" aria-modal="true" aria-label="'+es(x.baslik||'Kampanya')+'" style="'+stl+(x._r>1.15?';--r:'+(+x._r).toFixed(4):'')+'">'+ic+'</div>';document.body.appendChild(o);
 var kapat=function(){o.remove();document.removeEventListener('keydown',tus)},tus=function(e){if(e.key==='Escape')kapat()};document.addEventListener('keydown',tus);o.addEventListener('click',function(e){if(e.target===o)kapat()});o.querySelector('.tpX').onclick=kapat;bagla(x,o,kapat);var i=o.querySelector('input');if(i&&!mob)setTimeout(function(){i.focus()},60)};
var kur=function(L){L.forEach(function(x){if(gosterildi(x))return;var oldu=false,tet=function(){if(oldu)return;oldu=true;goster(x)};
 if(x.cikis&&!mob)document.addEventListener('mouseout',function c(e){if(!e.relatedTarget&&e.clientY<8){document.removeEventListener('mouseout',c);tet()}});
 if(x.kaydirma>0)addEventListener('scroll',function s(){var y=(scrollY+innerHeight)/document.documentElement.scrollHeight*100;if(y>=x.kaydirma){removeEventListener('scroll',s);tet()}},{passive:true});
 if(!(x.cikis&&!mob)&&!(x.kaydirma>0)||x.gecikme>0)setTimeout(tet,(x.gecikme||(x.tur==='bar'?0:3))*1000)})};
var katBul=function(){try{var SK=${JSON.stringify(Object.fromEntries(Object.entries(KAT_SLUG).map(([k, v]) => [v, k])))},p0=yol.split('/')[1]||'';if(SK[p0])return SK[p0];var q=window.KATQ&&window.KATQ.k||new URLSearchParams(location.search).get('k');if(q&&/^\\/(kategori|tohumexpress-kategori)/.test(yol))return q;var L=document.querySelectorAll('script[type="application/ld+json"]');for(var i=0;i<L.length;i++){var j=JSON.parse(L[i].textContent);if(j&&j['@type']==='BreadcrumbList'&&j.itemListElement&&j.itemListElement[1]){var s=String(j.itemListElement[1].item||'').replace(/^https?:\\/\\/[^/]+/,'').split('/')[1]||'';if(SK[s])return SK[s]}}}catch(e){}return ''};
var bas=function(){fetch('/api/popup?yol='+encodeURIComponent(yol)+'&cihaz='+(mob?'mobil':'masaustu')+'&kat='+encodeURIComponent(katBul())).then(function(r){return r.json()}).then(function(d){kur((d&&d.data)||[])}).catch(function(){})};
var bekle=function(){if(LS('te_cerez')||!document.getElementById('teCerez'))bas();else setTimeout(bekle,1500)};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(bekle,400)});else setTimeout(bekle,400);
}catch(e){}})();`;

// ================= E-posta & SMS kampanyaları =================
// { id, kanal:'eposta'|'sms', ad, konu, onbaslik, baslik, metin, gorsel, buton, link, urunler:[slug], kupon, sms, hedef:{ tur:'izinli'|'segment', segment },
//   durum:'taslak'|'planli'|'gonderiliyor'|'gonderildi'|'durduruldu', plan, olusturma, gonderim:{ bas, bit, hedef, gonderilen, hata, i }, son_hata }
export async function pzKampanyalar(env) { return (await oku(env, 'pz-kampanya', [])).filter((x) => x && x.id); }
const kKaydet = (env, L) => env.SIPARIS.put('pz-kampanya', JSON.stringify(L.slice(-200)));
function kAl(v, eski) {
  const x = { ...(eski || {}) };
  if (!eski) { x.kanal = v.kanal === 'sms' ? 'sms' : 'eposta'; x.durum = 'taslak'; x.olusturma = new Date().toISOString(); }
  for (const [k, n] of [['ad', 100], ['konu', 150], ['onbaslik', 150], ['baslik', 150], ['metin', 4000], ['gorsel', 400], ['buton', 60], ['link', 400], ['kupon', 30], ['sms', 900]]) if (v[k] != null) x[k] = temiz(v[k], n);
  if (Array.isArray(v.urunler)) x.urunler = v.urunler.map((s) => temiz(s, 120).split('|')[0]).filter(Boolean).slice(0, 6);
  if (v.hedef != null) x.hedef = { tur: v.hedef.tur === 'segment' ? 'segment' : 'izinli', segment: temiz(v.hedef.segment, 20) };
  if (v.plan !== undefined) x.plan = v.plan && !isNaN(Date.parse(v.plan)) ? new Date(v.plan).toISOString() : null;
  if (!x.ad) return { hata: 'Kampanya adını yazın.' };
  if (x.kanal === 'eposta' && !x.konu) return { hata: 'E-posta konusunu yazın.' };
  if (x.kanal === 'sms' && !x.sms) return { hata: 'SMS metnini yazın.' };
  if (x.link && !/^(https:\/\/|\/)/.test(x.link)) return { hata: 'Buton bağlantısı https:// ya da / ile başlamalı.' };
  if (x.gorsel && !/^https:\/\//.test(x.gorsel)) return { hata: 'Görsel adresi https:// ile başlamalı.' };
  if (x.hedef && x.hedef.tur === 'segment' && !x.hedef.segment) return { hata: 'Hedef segmenti seçin.' };
  x.hedef = x.hedef || { tur: 'izinli' };
  return { x };
}
// Bağlantıya kaynak etiketi ekler (yalnız kendi sitemiz)
const izle = (href, id) => { try { const u = new URL(href, SITE); if (!/(^|\.)tohumexpress\.com$/.test(u.hostname)) return u.href; u.searchParams.set('pz', id); return u.href; } catch (e) { return href; } };
export async function kampanyaGovde(env, x, BASE, kisi) {
  const K = await katalogOku(env), id = x.id || 'onizleme', ad = kisi && kisi.ad ? String(kisi.ad).split(' ')[0] : '';
  const kisisel = (t) => String(t || '').replace(/\{ad\}/g, ad || 'Değerli müşterimiz');
  const urunler = (x.urunler || []).map((s) => { const u = urunDisa(s, BASE, K); if (!u || !u.active) return null; const v = (u.variants || []).find((y) => y.in_stock) || u.variants[0]; return v ? { s, ad: u.name, img: u.image, f: v.price, e: v.list_price } : null; }).filter(Boolean);
  const govde = `${x.gorsel ? `<a href="${esc(izle(x.link || '/', id))}"><img src="${esc(x.gorsel)}" alt="" width="544" style="display:block;width:100%;height:auto;border-radius:12px;margin:0 0 18px"></a>` : ''}
${x.baslik ? `<h1 style="font-size:22px;line-height:1.3;margin:0 0 12px">${esc(kisisel(x.baslik))}</h1>` : ''}
${String(kisisel(x.metin) || '').split(/\n{2,}/).filter(Boolean).map((p) => `<p style="margin:0 0 12px">${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}
${x.kupon ? `<div style="border:2px dashed #1f6b3a;border-radius:12px;padding:14px;text-align:center;margin:16px 0"><div style="font-size:13px;color:#4b5a50">Size özel indirim kodu</div><div style="font-size:24px;font-weight:bold;letter-spacing:2px;color:#1f6b3a">${esc(x.kupon)}</div></div>` : ''}
${urunler.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0">${urunler.map((u) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eef0ea"><a href="${esc(izle('/' + u.s, id))}" style="display:flex;gap:12px;align-items:center;text-decoration:none;color:#1d2b1f">${u.img ? `<img src="${esc(u.img)}" width="64" height="64" alt="" style="border-radius:10px;object-fit:cover">` : ''}<span style="flex:1"><b style="display:block;font-size:14.5px">${esc(u.ad)}</b>${u.e && u.e > u.f ? `<s style="color:#98a29c;font-size:13px">${tl(u.e)}</s> ` : ''}<b style="color:#1f6b3a">${tl(u.f)}</b></span></a></td></tr>`).join('')}</table>` : ''}
${x.buton ? epostaDugme(izle(x.link || '/', id), x.buton) : ''}`;
  return govde;
}
async function alicilar(env, x, BASE) {
  let L;
  if (x.hedef && x.hedef.tur === 'segment') { const s = (await segmentler(env)).find((y) => y.id === x.hedef.segment); if (!s) return []; L = await segmentUyeleri(env, s, BASE); }
  else { const M = await musteriTablosu(env), S = new Set(); let c; do { const r = await env.SIPARIS.list({ prefix: 'abone:', cursor: c }); r.keys.forEach((k) => S.add(k.name.slice(6))); c = r.list_complete ? null : r.cursor; } while (c);
    c = undefined; do { const r = await env.SIPARIS.list({ prefix: 'uye:', cursor: c }); r.keys.forEach((k) => S.add(k.name.slice(4))); c = r.list_complete ? null : r.cursor; } while (c);
    L = [...S].map((e) => M[e] || { eposta: e, ad: '', tel: '' }); }
  const out = [];
  for (const m of L) { if (out.length >= 20000) break; const iz = await izinler(env, m.eposta, m.tel); if (x.kanal === 'sms' ? iz.sms : iz.eposta) out.push({ e: m.eposta, ad: m.ad || '', t: String(m.tel || '').replace(/\D/g, '').slice(-10) }); }
  if (x.kanal === 'sms') { const T = new Set(out.map((y) => y.t)); let c; do { const r = await env.SIPARIS.list({ prefix: 'abone-sms:', cursor: c }); for (const k of r.keys) { const t = k.name.slice(10); if (!T.has(t) && (!x.hedef || x.hedef.tur !== 'segment')) { out.push({ e: '', ad: '', t }); T.add(t); } } c = r.list_complete ? null : r.cursor; } while (c); }
  return x.kanal === 'sms' ? out.filter((y) => y.t.length === 10) : out;
}
// Bir parti gönderim (en çok n alıcı); bitince durum "gonderildi"
export async function kampanyaIsle(env, BASE, id, n = 25) {
  const L = await pzKampanyalar(env), x = L.find((y) => y.id === id); if (!x || x.durum !== 'gonderiliyor') return x;
  const A = await oku(env, 'pz-alici:' + id, []), g = x.gonderim, a = await pzAyar(env);
  const son = Math.min(A.length, g.i + n);
  for (; g.i < son; g.i++) {
    const k = A[g.i]; let r;
    if (x.kanal === 'sms') r = await smsGonder(env, k.t, x.sms + (a.sms_ret ? ' ' + a.sms_ret : ''), 'pazarlama', null, '11');
    else r = await pazarlamaEpostasi(env, { kime: k.e, konu: x.konu.replace(/\{ad\}/g, (k.ad || '').split(' ')[0] || ''), govde: await kampanyaGovde(env, x, BASE, k), alt: `${a.alt_bilgi ? esc(a.alt_bilgi) + '<br>' : ''}Bu e-postayı ticari ileti onayı verdiğiniz için aldınız. <a href="${await ayrilmaBaglantisi(env, k.e)}" style="color:#66725f">Listeden ayrıl</a><br>` });
    if (r.ok) g.gonderilen++; else { g.hata++; x.son_hata = r.hata; if (/ayar/i.test(r.hata || '')) { x.durum = 'durduruldu'; break; } }
  }
  if (g.i >= A.length && x.durum === 'gonderiliyor') { x.durum = 'gonderildi'; g.bit = new Date().toISOString(); await env.SIPARIS.delete('pz-alici:' + id); }
  await kKaydet(env, L); return x;
}
// Zamanlanmış görev: planlı kampanyaları başlatır, süren gönderimleri ilerletir
export async function pazarlamaZamanla(env, BASE) {
  try {
    const L = await pzKampanyalar(env), n = Date.now();
    for (const x of L.filter((y) => y.durum === 'planli' && y.plan && Date.parse(y.plan) <= n)) await baslat(env, BASE, x.id);
    for (const x of (await pzKampanyalar(env)).filter((y) => y.durum === 'gonderiliyor')) await kampanyaIsle(env, BASE, x.id, 150);
    await geriKazanim(env, BASE);
    await terkOtomatik(env, (await pzAyar(env)).terk_oto, BASE);
  } catch (e) {}
}
async function baslat(env, BASE, id) {
  const L = await pzKampanyalar(env), x = L.find((y) => y.id === id); if (!x) return { hata: 'Kampanya bulunamadı.' };
  const A = await alicilar(env, x, BASE); if (!A.length) return { hata: x.kanal === 'sms' ? 'SMS izni olan alıcı yok.' : 'E-posta izni olan alıcı yok.' };
  await env.SIPARIS.put('pz-alici:' + id, JSON.stringify(A));
  x.durum = 'gonderiliyor'; x.gonderim = { bas: new Date().toISOString(), bit: null, hedef: A.length, gonderilen: 0, hata: 0, i: 0 }; x.son_hata = null;
  await kKaydet(env, L); return { x };
}

// ================= Geri kazanım otomasyonu =================
// Son siparişinin üzerinden N gün geçen, e-posta izni olan müşterilere bir kez e-posta (+ isteğe bağlı tek kullanımlık kupon)
async function geriKazanim(env, BASE) {
  const a = await pzAyar(env), w = a.winback; if (!w.aktif) return;
  const g = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); if (await env.SIPARIS.get('pz-wb-gun:' + g)) return; // günde bir tarama
  await env.SIPARIS.put('pz-wb-gun:' + g, '1', { expirationTtl: 3 * 86400 });
  const M = await musteriTablosu(env, true), gun = Math.max(14, +w.gun || 60); let n = 0;
  for (const m of Object.values(M)) {
    if (n >= 60) break; const d = (Date.now() - Date.parse(m.son)) / 864e5; if (d < gun || d > gun + 30) continue;
    const k = 'pz-wb:' + m.eposta; if (await env.SIPARIS.get(k)) continue; if (!(await izinler(env, m.eposta, m.tel)).eposta) continue;
    let kod = null; if (w.kampanya) { const kp = await kuponUret(env, w.kampanya, 'GERI'); kod = kp; }
    const govde = await kampanyaGovde(env, { id: 'O-geri', baslik: w.konu, metin: w.metin, kupon: kod, buton: 'Alışverişe başla', link: '/' }, BASE, m);
    const r = await pazarlamaEpostasi(env, { kime: m.eposta, konu: w.konu, govde, alt: `Bu e-postayı ticari ileti onayı verdiğiniz için aldınız. <a href="${await ayrilmaBaglantisi(env, m.eposta)}" style="color:#66725f">Listeden ayrıl</a><br>` });
    await env.SIPARIS.put(k, JSON.stringify({ t: new Date().toISOString(), ok: r.ok, kod }), { expirationTtl: 365 * 86400 });
    const s = await oku(env, 'pz-wb-say', { g: 0 }); s.g++; await env.SIPARIS.put('pz-wb-say', JSON.stringify(s)); n++;
  }
}
// "İndirim kodu" türündeki kampanyaya bağlı tek kullanımlık (müşteri başına 1) kupon üretir
async function kuponUret(env, kampanyaId, on) {
  const L = (await env.SIPARIS.get('kampanyalar', 'json')) || [], c = L.find((x) => x.id === kampanyaId && x.tip === 'kod'); if (!c) return null;
  const H = 'ABCDEFGHJKLMNPRSTUVYZ23456789', kod = on + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => H[b % H.length]).join('');
  await env.SIPARIS.put('kupon:' + kod, JSON.stringify({ kod, kampanya: c.id, kullanim: 0, limit: 1, kisi: 1, olusturma: new Date().toISOString() }));
  c.kuponlar = [...(c.kuponlar || []), kod].slice(-2000); await env.SIPARIS.put('kampanyalar', JSON.stringify(L)); return kod;
}

// ================= Panel API =================
// /marketing/summary, /marketing/settings, /marketing/subscribers, /marketing/campaigns[/:id[/send|/test|/stop|/continue|/preview]], /popups[/:id]
export async function pazarlamaApi(req, env, p, j, BASE, ctx) {
  if (!/^\/(marketing|popups)(\/|$)/.test(p)) return null;
  let v = {}; if (['POST', 'PATCH'].includes(req.method)) { try { v = await req.json(); } catch (e) { v = {}; } }
  // ---- popuplar
  if (p === '/popups' && req.method === 'GET') return j({ data: (await popIstEkle(env, await popuplar(env))).map(popupDisa) });
  if (p === '/popups' && req.method === 'POST') { const r = popupAl(v); if (r.hata) return j({ hata: r.hata }, 422); const L = await popuplar(env); r.x.id = kimlik('P'); r.x.olusturma = new Date().toISOString(); r.x.ist = { g: 0, t: 0, e: 0 }; L.push(r.x); await env.SIPARIS.put('popuplar', JSON.stringify(L.slice(-50))); return j({ data: popupDisa(r.x) }, 201); }
  let m = p.match(/^\/popups\/([\w-]{2,30})$/);
  if (m) { const L = await popuplar(env), i = L.findIndex((x) => x.id === m[1]); if (i < 0) return j({ hata: 'Popup bulunamadı.' }, 404);
    if (req.method === 'GET') return j({ data: popupDisa(L[i]) });
    if (req.method === 'PATCH') { const r = popupAl(v, L[i]); if (r.hata) return j({ hata: r.hata }, 422); L[i] = r.x; await env.SIPARIS.put('popuplar', JSON.stringify(L)); return j({ data: popupDisa(r.x) }); }
    if (req.method === 'DELETE') { L.splice(i, 1); await env.SIPARIS.put('popuplar', JSON.stringify(L)); return j({ data: { silindi: m[1] } }); } }
  // ---- ayarlar
  if (p === '/marketing/settings') { if (req.method === 'GET') return j({ data: await pzAyar(env) });
    if (req.method === 'PATCH') { const a = await pzAyar(env); if (v.popup_acik != null) a.popup_acik = !!v.popup_acik; if (v.alt_bilgi != null) a.alt_bilgi = temiz(v.alt_bilgi, 300); if (v.sms_ret != null) a.sms_ret = temiz(v.sms_ret, 80); if (v.terk_oto) a.terk_oto = { aktif: !!v.terk_oto.aktif, saat: Math.max(1, Math.min(72, parseInt(v.terk_oto.saat, 10) || 2)) };
      if (v.winback) { const w = v.winback; a.winback = { aktif: !!w.aktif, gun: Math.max(14, Math.min(365, parseInt(w.gun, 10) || 60)), kampanya: temiz(w.kampanya, 20), konu: temiz(w.konu, 150) || AYAR_V.winback.konu, metin: temiz(w.metin, 2000) || AYAR_V.winback.metin }; }
      await env.SIPARIS.put('pz:ayar', JSON.stringify(a)); return j({ data: a }); } }
  // ---- aboneler (izinli kişiler)
  if (p === '/marketing/subscribers' && req.method === 'GET') {
    const L = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'abone:', cursor: c }); for (const k of r.keys) { const x = await env.SIPARIS.get(k.name, 'json'); L.push({ email: k.name.slice(6), at: x && x.t, source: (x && x.kaynak) || '', kind: 'abone' }); } c = r.list_complete ? null : r.cursor; } while (c && L.length < 5000);
    c = undefined; do { const r = await env.SIPARIS.list({ prefix: 'uye:', cursor: c }); for (const k of r.keys) { const u = await env.SIPARIS.get(k.name, 'json'); if (u && (u.bulten === true || u.sms_izin === true) && !L.some((y) => y.email === k.name.slice(4))) L.push({ email: k.name.slice(4), at: u.olusturma || null, source: 'üyelik', kind: 'uye', sms: !!u.sms_izin }); } c = r.list_complete ? null : r.cursor; } while (c && L.length < 8000);
    const S = []; c = undefined; do { const r = await env.SIPARIS.list({ prefix: 'abone-sms:', cursor: c }); r.keys.forEach((k) => S.push(k.name.slice(10))); c = r.list_complete ? null : r.cursor; } while (c);
    return j({ data: L.sort((a, b) => String(b.at).localeCompare(String(a.at))), sms: S.length });
  }
  m = p.match(/^\/marketing\/subscribers\/(.+)$/);
  if (m && req.method === 'DELETE') { const e = ep(decodeURIComponent(m[1])); await env.SIPARIS.delete('abone:' + e); await env.SIPARIS.put('abone-ret:' + e, new Date().toISOString()); const u = await env.SIPARIS.get('uye:' + e, 'json'); if (u) { u.bulten = false; u.sms_izin = false; await env.SIPARIS.put('uye:' + e, JSON.stringify(u)); } return j({ data: { kaldirildi: e } }); }
  // ---- kampanyalar
  if (p === '/marketing/campaigns' && req.method === 'GET') { const L = await pzKampanyalar(env), T = await Promise.all(L.map((x) => oku(env, 'pz-tik:' + x.id, { n: 0 }))); return j({ data: L.map((x, i) => ({ ...x, tiklama: T[i].n })) }); }
  if (p === '/marketing/campaigns' && req.method === 'POST') { const r = kAl(v); if (r.hata) return j({ hata: r.hata }, 422); const L = await pzKampanyalar(env); r.x.id = kimlik('M'); L.push(r.x); await kKaydet(env, L); return j({ data: r.x }, 201); }
  if (p === '/marketing/audience' && req.method === 'POST') { const r = kAl({ ...v, ad: 'x', konu: 'x', sms: 'x' }); if (r.hata) return j({ hata: r.hata }, 422); const A = await alicilar(env, r.x, BASE); return j({ data: { count: A.length } }); }
  if (p === '/marketing/preview' && req.method === 'POST') { const r = kAl({ ...v, ad: 'x', konu: 'x', sms: 'x' }); const x = r.x || v; const govde = await kampanyaGovde(env, x, BASE, { ad: 'Ayşe Yılmaz' });
    return new Response(`<!doctype html><meta charset="utf-8"><base target="_blank"><body style="margin:0;background:#f3f5f0;font-family:Arial,sans-serif"><div style="max-width:600px;margin:16px auto;background:#fff;border-radius:14px;padding:24px 26px;font-size:15px;line-height:1.6;color:#1d2b1f">${govde}<p style="margin:18px 0 0;font-size:12px;color:#66725f;border-top:1px solid #eee;padding-top:10px">Bu e-postayı ticari ileti onayı verdiğiniz için aldınız. Listeden ayrıl</p></div></body>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'", 'Cache-Control': 'no-store' } }); }
  m = p.match(/^\/marketing\/campaigns\/([\w-]{2,30})(\/(send|test|stop|continue))?$/);
  if (m) { const L = await pzKampanyalar(env), i = L.findIndex((x) => x.id === m[1]); if (i < 0) return j({ hata: 'Kampanya bulunamadı.' }, 404); const x = L[i];
    if (!m[3] && req.method === 'GET') return j({ data: { ...x, tiklama: (await oku(env, 'pz-tik:' + x.id, { n: 0 })).n } });
    if (!m[3] && req.method === 'PATCH') { if (!['taslak', 'planli'].includes(x.durum)) return j({ hata: 'Gönderilmiş kampanya düzenlenemez; kopyalayarak yeni kampanya oluşturun.' }, 422); const r = kAl(v, x); if (r.hata) return j({ hata: r.hata }, 422); L[i] = r.x; await kKaydet(env, L); return j({ data: r.x }); }
    if (!m[3] && req.method === 'DELETE') { if (x.durum === 'gonderiliyor') return j({ hata: 'Önce gönderimi durdurun.' }, 422); L.splice(i, 1); await kKaydet(env, L); await env.SIPARIS.delete('pz-alici:' + x.id); return j({ data: { silindi: x.id } }); }
    if (m[3] === 'test' && req.method === 'POST') { const a = await pzAyar(env);
      if (x.kanal === 'sms') { const r = await smsGonder(env, v.tel, x.sms + (a.sms_ret ? ' ' + a.sms_ret : ''), 'test'); return r.ok ? j({ data: { gonderildi: true } }) : j({ hata: r.hata }, 502); }
      const e = ep(v.eposta); if (!EPOSTA.test(e)) return j({ hata: 'Test için geçerli bir e-posta yazın.' }, 422);
      const r = await pazarlamaEpostasi(env, { kime: e, konu: '[TEST] ' + x.konu.replace(/\{ad\}/g, 'Ayşe'), govde: await kampanyaGovde(env, x, BASE, { ad: 'Ayşe Yılmaz' }), alt: (a.alt_bilgi ? esc(a.alt_bilgi) + '<br>' : '') + 'Bu bir test gönderimidir.<br>' });
      return r.ok ? j({ data: { gonderildi: true } }) : j({ hata: r.hata }, 502); }
    if (m[3] === 'send' && req.method === 'POST') { if (!['taslak', 'planli', 'durduruldu'].includes(x.durum)) return j({ hata: 'Bu kampanya zaten gönderildi.' }, 422);
      if (v.plan) { const t = Date.parse(v.plan); if (isNaN(t) || t < Date.now() + 60e3) return j({ hata: 'Plan zamanı en az 1 dakika sonrası olmalı.' }, 422); x.plan = new Date(t).toISOString(); x.durum = 'planli'; await kKaydet(env, L); return j({ data: x }); }
      const r = x.durum === 'durduruldu' && x.gonderim && x.gonderim.i < x.gonderim.hedef ? (x.durum = 'gonderiliyor', await kKaydet(env, L), { x }) : await baslat(env, BASE, x.id); if (r.hata) return j({ hata: r.hata }, 422);
      if (ctx && ctx.waitUntil) ctx.waitUntil(kampanyaIsle(env, BASE, x.id, 30)); return j({ data: r.x || x }); }
    if (m[3] === 'continue' && req.method === 'POST') return j({ data: await kampanyaIsle(env, BASE, x.id, 30) });
    if (m[3] === 'stop' && req.method === 'POST') { if (x.durum === 'gonderiliyor' || x.durum === 'planli') { x.durum = x.durum === 'planli' ? 'taslak' : 'durduruldu'; await kKaydet(env, L); } return j({ data: x }); } }
  // ---- özet
  if (p === '/marketing/summary' && req.method === 'GET') {
    const gun = Math.max(7, Math.min(365, parseInt(new URL(req.url).searchParams.get('gun'), 10) || 30)), bas = Date.now() - gun * 864e5;
    const L = await pzKampanyalar(env), P = await popIstEkle(env, await popuplar(env)), wb = await oku(env, 'pz-wb-say', { g: 0 });
    let abone = 0, c; do { const r = await env.SIPARIS.list({ prefix: 'abone:', cursor: c }); abone += r.keys.length; c = r.list_complete ? null : r.cursor; } while (c);
    let smsAbone = 0; c = undefined; do { const r = await env.SIPARIS.list({ prefix: 'abone-sms:', cursor: c }); smsAbone += r.keys.length; c = r.list_complete ? null : r.cursor; } while (c);
    const donem = L.filter((x) => x.gonderim && Date.parse(x.gonderim.bas) >= bas);
    return j({ data: { gun, abone, sms_abone: smsAbone, eposta_gonderilen: donem.filter((x) => x.kanal === 'eposta').reduce((t, x) => t + x.gonderim.gonderilen, 0), sms_gonderilen: donem.filter((x) => x.kanal === 'sms').reduce((t, x) => t + x.gonderim.gonderilen, 0),
      eposta_kampanya: donem.filter((x) => x.kanal === 'eposta').length, sms_kampanya: donem.filter((x) => x.kanal === 'sms').length, popup: P.map((x) => ({ id: x.id, ad: x.ad, kupon: x.kupon || null, ist: x.ist || {} })), geri_kazanim: wb.g, popup_kuponlar: P.map((x) => x.kupon).filter(Boolean) } });
  }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
