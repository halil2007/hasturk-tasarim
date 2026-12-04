// Tema havuzu (Ayarlar › Temalar): tüm sitelerde aynı tema listesi, aktif tema seçimi, tema → uygulama bağımlılığı.
// KV: "site-tema" = aktif tema kimliği (yoksa sitenin kendi teması; site BİREBİR bugünkü gibi),
//     "site-tema-log" = son 20 tema değişikliği { t, onceki, yeni, apps: { key: önceki "app:<key>" belgesi | null }, acilan: [key] }.
// Şablon setleri: sitenin kendi sayfaları F["/tohumexpress-*.html"]; havuz temaları F["/~<id>/tohumexpress-*.html"]
// (scripts/matbaa-sablon.py üretir, yayın betikleri pakete ekler). Tema düzen verisi tema.js'te tema başına ayrı anahtarlarda:
// kendi tema → "tema:<sayfa>" (eski anahtarlar), havuz teması → "tema:<id>:<sayfa>".
import { tanimlar } from './uygulama-ek.js';
import { HAZIR, sablonAl, VARS as BASKI_VARS } from './baski.js';
import { BASKI_JS } from './baski-site.js';
import { teklifDemoSayfa } from './fiyat-teklif.js';
import { magazaUygula } from './magaza.js';
import { renkParam, renkEkle } from './tema-renk.js';
import { psBlogListe, psBlogSayfa } from './petshop-blog.js';
import { psDemoUrun } from './petshop-urun.js';
import { mkUrunHtml, mkEsc } from './market-urun.js';
import { mkBlogListe, mkBlogSayfa } from './market-blog.js';
import { marketAyarEkle, MK_VARSAYILAN } from './market-ayar.js';

export const HAVUZ = [
  // 'Tohum' + ' Express': pompa yayın betiği bu metni kendi adıyla değiştirdiği için parçalı yazılır
  { id: 'tohum', ad: 'Tohum' + ' Express', etiket: 'Tarım ve bahçe', aciklama: 'Tohum, fide, toprak ve bahçe ürünleri için: ekim takvimi, mevsime göre sıralama, ekim bilgisi kutuları ve rehber odaklı ürün sayfaları.',
    renkler: ['#1d6b34', '#0a2e16', '#f08a00', '#f5f7f4'], onizleme: 'https://tohum' + 'express.com/', gerekli: [], onerilen: [] },
  { id: 'pompa', ad: 'İlaçlama Pompası', etiket: 'Ekipman ve yedek parça', aciklama: 'Teknik ürün satan mağazalar için: sade kategori yapısı, kapasite ve kullanım bilgisi öne çıkan ürün kartları, seçim rehberi.',
    renkler: ['#0b4a9a', '#062a58', '#1f8a3a', '#f4f7fb'], onizleme: 'https://ilaclamapompasi.com.tr/', gerekli: [], onerilen: [] },
  { id: 'matbaa', ad: 'Matbaa ve Promosyon', etiket: 'Baskı, reklam, promosyon', yeni: true,
    aciklama: 'Online matbaa ve promosyon firmaları için: ürün grubu ve sektöre göre gezinme, kesim saati ve kargo günü şeridi, malzeme ve dosya hazırlama rehberi, teklif iste. Baskı seçenekleri (ebat, kâğıt, yüzey, adet, süre) Baskı ve Promosyon Stüdyosu uygulamasıyla çalışır.',
    renkler: ['#1F6FEB', '#16202E', '#FF6B4A', '#FBFAF7'], gerekli: ['baski'], onerilen: ['soru', 'bayi', 'adet', 'kur'] },
  { id: 'petshop', ad: 'Pet Shop', etiket: 'Evcil hayvan ürünleri', yeni: true,
    aciklama: 'Kedi, köpek, kuş, akvaryum ve kemirgen ürünleri satan mağazalar için: türe göre mega menü ve kategori seçici, indirim rozetli ürün şeritleri, mama seçim rehberi kutuları, ürün sayfasında besleme notu.',
    renkler: ['#1E4E8C', '#13294B', '#F26B3A', '#FBF7F1'], onizleme: '/petshop-demo', gerekli: [], onerilen: ['soru', 'adet'] },
  { id: 'giyim', ad: 'Giyim', etiket: 'Kadın, erkek ve çocuk giyim', yeni: true,
    aciklama: 'Giyim, ayakkabı ve aksesuar satan mağazalar için: büyük görselli dergi düzeni, görselli mega menü, beden ve renk filtreleri, ürün sayfasında renk/beden seçimi, beden tablosu ve “Bedenimi bul”, kombini tamamla; Hesabım’da iade ve değişim ile beden profili. Beden tabloları ve değişim talepleri Moda ve Beden uygulamasıyla çalışır.',
    renkler: ['#1C1C1C', '#141414', '#A2402B', '#F6F3EF'], onizleme: '/giyim-demo', gerekli: ['moda'], onerilen: ['soru'] },
  { id: 'market', ad: 'Market', etiket: 'Gıda, temizlik ve günlük ihtiyaç', yeni: true,
    aciklama: 'Online market ve şarküteriler için: reyonlara göre kalıcı kategori menüsü, yoğun ürün ızgarası ve kartta +/− ile sepete ekleme, kg/L birim fiyatı ve 0,5 kg adımlı tartılı satış, teslimat günü ve saat aralığı seçimi, minimum sepet tutarı, "ürün yoksa" tercihi, ürün türüne göre besin değerleri, içindekiler ve alerjen ya da kullanım ve uyarı bilgisi.',
    renkler: ['#0E7C66', '#123B33', '#E5532D', '#F5F7F6'], onizleme: '/market-demo', gerekli: [], onerilen: ['adet'] },
  // Satış değil talep toplama: sepet, ödeme ve fiyat yok; makine sayfaları teklif formuna götürür (POST /api/talep → Siparişler › Kiralama talepleri)
  { id: 'platform', ad: 'İş Makinesi Kiralama', etiket: 'Platform ve iş makinesi kiralama', yeni: true,
    aciklama: 'Makaslı platform ve iş makinesi kiralayan firmalar için: fiyat ve sepet yerine teklif formu. Makine gruplarına göre liste, çalışma yüksekliği ve güç kaynağı filtreleri, teknik özellik tablolu makine sayfaları, günlük/haftalık/aylık/proje bazlı kiralama seçimiyle teklif formu; gelen talepler Siparişler › Kiralama talepleri ekranında.',
    renkler: ['#0D2B6B', '#081A40', '#F5B301', '#F4F6FA'], onizleme: '/platform-demo', gerekli: ['kiralama'], onerilen: [] }, // tema etkinleşince Kiralama ve teklif uygulaması açılır
];
const TEMA = (id) => HAVUZ.find((t) => t.id === id);
export const yerelTema = (F) => (F && F['/tohumexpress-foto/ip-logo.webp'] ? 'pompa' : 'tohum');
const paketli = (F, id) => !!(F && F['/~' + id + '/tohumexpress-ana-sayfa.html']);

let C = null, CT = 0;
export async function aktifTema(env, taze) {
  if (!taze && C !== null && Date.now() - CT < 30e3) return C || null;
  let v = null; try { v = env && env.SIPARIS ? await env.SIPARIS.get('site-tema') : null; } catch (e) {}
  C = v && TEMA(v) ? v : ''; CT = Date.now(); return C || null;
}

// İstek için tema: ?tema-onizle=<id> (yalnız panel oturumu) havuz temasını önizler; ?tema-onizle=1 aktif temanın taslağını.
// Dönüş: { id, ns (kendi tema ise null), onizle (taslak katmanı), f (sayfa dosyası; kendi temada null → F[p]) }
export async function havuzSec(env, url, p, F, opt = {}) {
  const yerel = opt.yerel || yerelTema(F), q = url.searchParams.get('tema-onizle');
  let id = (await aktifTema(env)) || yerel, onizle = false;
  if (q !== null && opt.oturum && (await opt.oturum())) { onizle = true; if (q !== '1' && TEMA(q) && (q === yerel || paketli(F, q))) id = q; }
  if (id !== yerel && !paketli(F, id)) id = yerel; // bu sitenin paketinde yoksa (ör. Tohum↔Pompa henüz) kendi teması
  const ns = id === yerel ? null : id;
  return { id, ns, onizle, f: ns ? F['/~' + ns + p] || null : null };
}
// Düzenleyici API'si (/theme) hangi temanın düzen verisini düzenliyor: ?tema=<id> ya da aktif tema
export async function havuzNs(env, req, F) {
  const yerel = yerelTema(F), q = new URL(req.url).searchParams.get('tema');
  const id = q && TEMA(q) && (q === yerel || paketli(F, q)) ? q : (await aktifTema(env)) || yerel;
  return id === yerel || !paketli(F, id) ? null : id;
}

// Havuz teması sayfalarında marka ve alan adı yer tutucuları (yayın anında yazılmaz; her sitede o sitenin bilgisi)
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function markaDoldur(h, url, m = {}) {
  h = h.split(' | matbaa-alan.invalid').join(' | Firma Adı').split('matbaa-alan.invalid').join(url.host);
  if (h.includes('petshop-alan.invalid')) h = h.split(' | petshop-alan.invalid').join(' | Firma Adı').split('petshop-alan.invalid').join(url.host);
  if (h.includes('giyim-alan.invalid')) h = h.split(' | giyim-alan.invalid').join(' | Firma Adı').split('giyim-alan.invalid').join(url.host);
  if (h.includes('market-alan.invalid')) h = h.split(' | market-alan.invalid').join(' | Firma Adı').split('market-alan.invalid').join(url.host);
  if (h.includes('platform-alan.invalid')) h = h.split('platform-alan.invalid').join(url.host);
  const ad = String(m.ad || m.magaza_adi || '').trim().slice(0, 60);
  if (ad) h = h.split('Firma Adı').join(esc(ad));
  if (m.logo && /^(https:\/\/|\/)[^\s"'<>]+$/.test(m.logo)) h = h.replace(/<img class="plLogoImg" src="[^"]*"/g, () => '<img class="plLogoImg" src="' + esc(m.logo) + '"'); // İş Makinesi Kiralama teması: görsel logo
  if (m.logo && /^(https:\/\/|\/)[^\s"'<>]+$/.test(m.logo)) h = h.replace(/<span class="mtLogo(?: psLogo| mkLogo)?">(?:<i class="mkLogo-i"><svg[^>]*>(?:(?!<\/svg>)[\s\S])*<\/svg><\/i>)?<b data-marka>[^<]*<\/b>(?:<i>LOGO<\/i>)?<\/span>/g, `<img src="${esc(m.logo)}" alt="${esc(ad || 'Logo')}" style="height:100%;width:auto;max-width:220px;object-fit:contain">`);
  return h;
}

// ---------- panel API: /themes (yetki: ana — yetki-api'de eşleşme yoksa varsayılan zaten 'ana') ----------
const appDurum = async (env, k) => { try { return (await env.SIPARIS.get('app:' + k, 'json')) || null; } catch (e) { return null; } };
const appAd = (k) => { const t = tanimlar().find((x) => x.key === k); return t ? t.ad : k; };
const appAcik = (d) => !!(d && !d.kaldirildi && (d.aktif || (d.aktif === undefined && d.kurulu)));

export async function havuzApi(req, env, p, j, opt = {}) {
  if (!/^\/themes(\/|$)/.test(p)) return null;
  const F = opt.F || {}, yerel = yerelTema(F);
  const durum = (t) => t.id === yerel || paketli(F, t.id) ? 'secilebilir' : 'yakinda';
  const log = async () => (await env.SIPARIS.get('site-tema-log', 'json')) || [];
  const gov = async () => { try { return await req.json(); } catch (e) { return {}; } };
  if (p === '/themes' && req.method === 'GET') {
    const aktif = (await aktifTema(env, true)) || yerel, L = await log();
    const temalar = await Promise.all(HAVUZ.map(async (t) => ({ ...t, durum: durum(t), aktif: t.id === aktif, yerel: t.id === yerel,
      gerekli: await Promise.all(t.gerekli.map(async (k) => ({ key: k, ad: appAd(k), acik: appAcik(await appDurum(env, k)) }))),
      onerilen: await Promise.all(t.onerilen.map(async (k) => ({ key: k, ad: appAd(k), acik: appAcik(await appDurum(env, k)) }))) })));
    return j({ data: { aktif, yerel, temalar, gecmis: L.slice(0, 10).map((x) => ({ t: x.t, onceki: x.onceki, yeni: x.yeni, acilan: x.acilan || [] })) } });
  }
  if (p === '/themes/activate' && req.method === 'POST') {
    const b = await gov(), t = TEMA(b.id); if (!t) return j({ hata: 'Tema bulunamadı.' }, 404);
    if (durum(t) !== 'secilebilir') return j({ hata: 'Bu tema bu sitede henüz etkinleştirilemiyor.' }, 409);
    const onceki = (await aktifTema(env, true)) || yerel; if (onceki === t.id) return j({ data: { aktif: t.id, acilan: [] } });
    const ac = [...new Set([...t.gerekli, ...(Array.isArray(b.onerilen) ? b.onerilen.filter((k) => t.onerilen.includes(k)) : [])])], apps = {}, acilan = [];
    for (const k of ac) { const d = await appDurum(env, k); if (appAcik(d)) continue; apps[k] = d; // kullanıcı ayarları korunur; yalnız kurulum/aktiflik
      await env.SIPARIS.put('app:' + k, JSON.stringify({ ...(d || {}), kurulu: (d && d.kurulu) || new Date().toISOString(), aktif: true, kaldirildi: false })); acilan.push(k); }
    let ftOnceki; if (t.id === 'matbaa') { ftOnceki = await env.SIPARIS.get('fteklif-ayar', 'json'); if (!(ftOnceki && ftOnceki.aktif === true)) await env.SIPARIS.put('fteklif-ayar', JSON.stringify({ ...(ftOnceki || {}), aktif: true })); } // Matbaa teması: Fiyat teklifi formu (varsayılan kapalı) açılır
    if (t.id === yerel) await env.SIPARIS.delete('site-tema'); else await env.SIPARIS.put('site-tema', t.id);
    const L = await log(); L.unshift({ t: new Date().toISOString(), onceki, yeni: t.id, apps, acilan, ...(ftOnceki !== undefined ? { ftOnceki } : {}) }); await env.SIPARIS.put('site-tema-log', JSON.stringify(L.slice(0, 20)));
    C = null;
    // önceki temanın açtığı ve yeni temanın gerektirmediği uygulamalar kapatılmaz; kullanıcıya sorulur
    const eskiAcilan = [...new Set(L.slice(1).filter((x) => x.yeni === onceki).flatMap((x) => x.acilan || []))].filter((k) => !ac.includes(k) && !t.gerekli.includes(k));
    const sor = []; for (const k of eskiAcilan) if (appAcik(await appDurum(env, k))) sor.push({ key: k, ad: appAd(k) });
    return j({ data: { aktif: t.id, acilan: acilan.map((k) => ({ key: k, ad: appAd(k) })), sor } });
  }
  if (p === '/themes/rollback' && req.method === 'POST') { // son değişikliği geri al: önceki tema + (istenirse) uygulamaların önceki durumu
    const b = await gov(), L = await log(), x = L[0]; if (!x) return j({ hata: 'Geri alınacak tema değişikliği yok.' }, 404);
    if (x.onceki === yerel) await env.SIPARIS.delete('site-tema'); else await env.SIPARIS.put('site-tema', x.onceki);
    const geri = [];
    if (b.uygulamalar) for (const [k, d] of Object.entries(x.apps || {})) { if (d) await env.SIPARIS.put('app:' + k, JSON.stringify(d)); else await env.SIPARIS.delete('app:' + k); geri.push({ key: k, ad: appAd(k) }); }
    if (b.uygulamalar && 'ftOnceki' in x) { if (x.ftOnceki) await env.SIPARIS.put('fteklif-ayar', JSON.stringify(x.ftOnceki)); else await env.SIPARIS.delete('fteklif-ayar'); geri.push({ key: 'fteklif', ad: 'Fiyat teklifi formu' }); }
    L.shift(); await env.SIPARIS.put('site-tema-log', JSON.stringify(L)); C = null;
    return j({ data: { aktif: x.onceki, geri } });
  }
  if (p === '/themes/apps-close' && req.method === 'POST') { // tema değişince sorulan uygulamaları kapat (kullanıcı onayıyla)
    const b = await gov(), K = (Array.isArray(b.keys) ? b.keys : []).filter((k) => /^[a-z]{2,20}$/.test(k)).slice(0, 10), aktif = TEMA((await aktifTema(env, true)) || yerel), kapandi = [];
    for (const k of K) { if (aktif && aktif.gerekli.includes(k)) continue; const d = await appDurum(env, k); if (!d) continue; await env.SIPARIS.put('app:' + k, JSON.stringify({ ...d, aktif: false })); kapandi.push(k); }
    return j({ data: { kapandi } });
  }
  return j({ hata: 'bilinmeyen tema işlemi' }, 404);
}

// ---------- GEÇİCİ DEMO: /matbaa-demo ve /matbaa-demo/... (aktif temadan bağımsız, yalnız GET) ----------
// Matbaa şablon setini örnek ürün yapılarıyla gösterir. Hiçbir KV yazılmaz; sipariş/ödeme/form gönderimi istemcide engellenir,
// ödeme düğmesi yerine uyarı çıkar. Tüm sayfalar noindex. Kaldırmak için worker'daki tek satır silinir.
const DEMO = '/matbaa-demo', AD_YER_DEMO = 'Firma Adı';
const DEMO_SAYFA = { '': 'ana-sayfa', kategori: 'kategori', sepet: 'sepet', odeme: 'odeme', hesabim: 'hesabim', giris: 'giris', iletisim: 'iletisim', hakkimizda: 'hakkimizda',
  blog: 'blog', 'teslimat-ve-iade': 'teslimat-ve-iade', 'mesafeli-satis-sozlesmesi': 'mesafeli-satis-sozlesmesi', 'gizlilik-politikasi': 'gizlilik-politikasi',
  'on-bilgilendirme-formu': 'on-bilgilendirme-formu', 'teklif-iste': 'hakkimizda', urun: 'urun' };
export const demoJs = (D) => `(function(){var D='${D}';
var ic=function(h){try{var u=new URL(h,location.href);if(u.origin!==location.origin)return null;var p=u.pathname;if(p===D||p.indexOf(D+'/')===0||/^\\/(g|api|tohumexpress-foto|urunbul)\\//.test(p)||/\\.(js|css|png|webp|jpg|svg|json|xml|txt|ico)$/.test(p))return null;return D+(p==='/'?'':p)+u.search+u.hash}catch(e){return null}};
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a||a.target==='_blank')return;var y=ic(a.getAttribute('href'));if(y){e.preventDefault();location.href=y}},true);
document.addEventListener('submit',function(e){var f=e.target,m=(f.getAttribute('method')||'get').toLowerCase();if(m!=='get'){e.preventDefault();if(!f.querySelector('.mtDemoUy')){var n=document.createElement('div');n.className='mtDemoUy';n.textContent='Demo — form gönderilmez.';f.appendChild(n)}return}var y=ic(f.getAttribute('action')||location.pathname);if(y){e.preventDefault();var q=new URLSearchParams(new FormData(f)).toString();location.href=y.split('?')[0]+(q?'?'+q:'')}},true);
var of=window.fetch;window.fetch=function(u,o){var m=((o&&o.method)||'GET').toUpperCase(),s=String(u&&u.url||u);if(m==='GET'&&/\\/api\\/(teklif|popup|oyun|kampanya)/.test(s))return Promise.resolve(new Response('{"aktif":false}',{status:200,headers:{'Content-Type':'application/json'}}));if(m!=='GET'&&/\\/api\\//.test(s))return Promise.resolve(new Response(JSON.stringify({hata:'Demo — sipariş alınmaz, form gönderilmez.'}),{status:403,headers:{'Content-Type':'application/json'}}));return of.apply(this,arguments)};
if(navigator.sendBeacon)navigator.sendBeacon=function(){return true};
(function(){var X=XMLHttpRequest.prototype,oo=X.open,os=X.send;X.open=function(m,u){this.__d=String(m||'GET').toUpperCase()!=='GET'&&/\\/api\\//.test(String(u||''));return oo.apply(this,arguments)};X.send=function(){if(this.__d){var x=this;setTimeout(function(){Object.defineProperty(x,'status',{value:403});Object.defineProperty(x,'readyState',{value:4});Object.defineProperty(x,'responseText',{value:JSON.stringify({hata:'Demo — dosya yüklenmez.'})});if(x.onerror)x.onerror();if(x.onloadend)x.onloadend();try{x.dispatchEvent(new Event('error'))}catch(e){}},0);return}return os.apply(this,arguments)}})(); // demo: dosya yüklemesi (XHR) de gerçek uca gitmez
addEventListener('DOMContentLoaded',function(){var b=document.getElementById('payBtn');if(b){var u=document.createElement('div');u.className='mtDemoUy';u.style.margin='16px 0 14px';u.textContent='Demo — bu ödeme sayfası yalnız tasarımı gösterir; sipariş ve ödeme alınmaz.';var mm=document.querySelector('main')||document.body;mm.insertBefore(u,mm.firstChild)}if(b){var n=document.createElement('div');n.className='mtDemoUy';n.textContent='Demo — sipariş alınmaz. Bu sayfa yalnız tasarımı göstermek içindir.';b.replaceWith(n)}
document.querySelectorAll('.now2,.add2').forEach(function(x){if(x.classList.contains('now2'))x.style.display='none'})});
})();`;
const DEMO_JS = demoJs(DEMO);
const DEMO_CSS = '.mtDemoBant{position:sticky;top:0;z-index:60;background:#FF6B4A;color:#fff;text-align:center;font:600 13px/1.4 Inter,system-ui,sans-serif;padding:7px 12px}'
  + '.mtDemoUy{background:#FFF0EC;border:1.5px solid #FF6B4A;color:#9a2f18;border-radius:12px;padding:14px 16px;font-weight:700;text-align:center;margin-top:16px;max-width:none}'
  + 'main>.mtDemoUy:first-child{max-width:none;margin:16px 0 14px}.card .pr .mtOr{display:none!important}'
  + '#waBtn,.ship,#ship{display:none!important}';
// demo içindeki bağlantılar /matbaa-demo altında kalır (varlık, /g/ ve /api/ yolları olduğu gibi)
export function demoYol(h, D = DEMO) {
  return h.replace(new RegExp('href="\\/(?!' + D.slice(1) + '|g\\/|api\\/|tohumexpress-foto\\/|urunbul\\/|tv-|[A-Za-z0-9_.-]+\\.(?:js|css|png|webp|jpg|svg|json|xml|txt|ico)")', 'g'), 'href="' + D + '/')
    .replace(/href="tohumexpress-urun\.html\?u=/g, 'href="' + D + '/urun?u=').replace(/href="tohumexpress-ana-sayfa\.html"/g, 'href="' + D + '"').replace(/href="tohumexpress-([a-z-]+)\.html/g, 'href="' + D + '/$1')
    .replace(/(['"`])\/(kategori|sepet|odeme|hesabim|giris|iletisim|hakkimizda|blog|teklif-iste)(?=[?'"`#\/])/g, '$1' + D + '/$2')
    .replace(/location\.pathname/g, '__dp');
}
// demoda sitenin gerçek iletişim ve unvan bilgileri yerine yer tutucular
export function demoIletisim(h) {
  const R = [[/Hastürk Gübre San(?:ayi)?\.? ve Tic(?:aret)?\.? Ltd\.? Şti\./g, '[Firma unvanı]'], [/Hastürk Gübre Sanayi Ticaret Limited Şirketi/g, '[Firma unvanı]'], [/HasTürk Gübre/g, '[Firma unvanı]'],
    [/Kızılcaali Mah(?:\.|allesi),? Karakoçan Çıkmazı Sk\. No:7\/1,? (?:34540 )?Çatalca \/ İstanbul/g, '[Adres]'], [/Kızılcaali Mah\., Karakoçan Çıkmazı Sk\. No:7\/1/g, '[Adres]'],
    [/info@hasturkgubre\.com\.tr/g, '[E-posta]'], [/0505 118 29 29/g, '[Telefon]'], [/(?:https:\/\/)?wa\.me\/905051182929[^"']*/g, '#'], [/tel:\+?9?0?5051182929/g, '#'], [/mailto:\[E-posta\]/g, '#']];
  for (const [a, b] of R) h = h.replace(a, b); return h;
}
// hazır şablon + açıkça "örnek" fiyatlar (yalnız demo; KV'ye yazılmaz)
const ORNEK_FIYAT = (adet, i = 0) => Math.round((120 + i * 330) + (0.95 / (1 + i * 0.9)) * Math.pow(adet, 0.93));
const ORNEK_KAT = (k) => { let h = 0; for (const c of String(k)) h = (h * 31 + c.charCodeAt(0)) % 997; return 0.75 + (h % 11) / 10; }; // şablona göre çeşitlenen örnek fiyat
function demoSab(k) {
  const x = HAZIR[k]; if (!x) return null; const v = JSON.parse(JSON.stringify(x.s));
  (v.kademeler || []).forEach((r) => { if (r.fiyat == null) r.fiyat = Math.round(ORNEK_FIYAT(r.adet) * ORNEK_KAT(k)); });
  if (v.fiyat_tablosu) Object.values(v.fiyat_tablosu.satirlar || {}).forEach((L, i) => L.forEach((r) => { if (r.fiyat == null) r.fiyat = Math.round(ORNEK_FIYAT(r.adet, i) * ORNEK_KAT(k)); }));
  if (v.mod === 'm2') v.m2 = { ...(v.m2 || {}), fiyat: (v.m2 && v.m2.fiyat) || 180 };
  v.tasarim = { acik: true, tip: 'sabit', ucret: 250, aciklama: 'Tasarımınızı bizim hazırlamamızı isterseniz (örnek ücret).' };
  const r = sablonAl(v); return r && r.s ? r.s : null;
}
function demoKademe(sab) {
  let adet = null, fiyat = null;
  if (sab.fiyat_tablosu) { const L = Object.values(sab.fiyat_tablosu.satirlar || {}).flat(); for (const r of L) if (adet == null || r.adet < adet || (r.adet === adet && r.fiyat < fiyat)) { adet = r.adet; fiyat = r.fiyat; } }
  else if ((sab.kademeler || []).length) { adet = sab.kademeler[0].adet; fiyat = sab.kademeler[0].fiyat; }
  else if (sab.mod === 'm2') { adet = 1; fiyat = null; }
  const su = (sab.secenekler || []).find((g) => g.id === 'sure'), gun = su ? Math.min(...su.degerler.map((d) => d.gun ?? 3)) : sab.sure_gun ?? 3;
  return [adet || 1, fiyat, gun, 1];
}
export async function demoYanit(req, env, url, F, opt = {}) {
  const yol = decodeURIComponent(url.pathname).replace(/\/+$/, '');
  if (yol !== DEMO && !yol.startsWith(DEMO + '/')) return null;
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Demo: yalnız görüntüleme', { status: 405 });
  const alt = yol.slice(DEMO.length + 1), ilk = alt.split('/')[0];
  if (ilk === 'baski.js') return new Response(demoYol(BASKI_JS), { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
  let sayfa = Object.hasOwn(DEMO_SAYFA, ilk) ? DEMO_SAYFA[ilk] : /^[a-z0-9-]{2,120}$/.test(ilk) ? 'urun' : null;
  const f = sayfa && F['/~matbaa/tohumexpress-' + sayfa + '.html'];
  const bas = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  if (!f) return new Response('<!doctype html><meta name="robots" content="noindex,nofollow"><p>Demo sayfası bulunamadı. <a href="' + DEMO + '">Demo ana sayfa</a></p>', { status: 404, headers: bas });
  let h = f[2];
  if (ilk === 'teklif-iste') h = teklifDemoSayfa(h, opt.magaza || {}, AD_YER_DEMO); // gerçek teklif formu (gönderim demoda engelli)
  // örnek ürün yapıları (fiyat/görsel yok): sayfanın canlı katman biçiminde
  let L = []; try { L = JSON.parse((F['/~matbaa/ornek-urunler.json'] || [])[2] || '[]'); } catch (e) {}
  const yer = url.origin + '/tohumexpress-foto/mt-yer.webp', C = {};
  for (const u of L) if (u && /^[a-z0-9-]{2,120}$/.test(u.slug || '')) C[u.slug] = { yeni: true, ad: String(u.ad || u.slug).slice(0, 140), marka: 'Örnek ürün', fiyat: 0, stok: 1, img: yer, kategori: /^[a-z0-9-]{2,60}$/.test(u.kat || '') ? u.kat : 'pompa', alt: u.alt_ad ? [String(u.alt_ad).slice(0, 80)] : undefined,  aciklama: esc(String(u.kisa || '')).slice(0, 400) };
  if (sayfa === 'urun') { const sl = String(ilk === 'urun' ? url.searchParams.get('u') || '' : ilk).split('|')[0]; if (!C[sl]) return new Response('<!doctype html><meta name="robots" content="noindex,nofollow"><p>Demo ürünü bulunamadı. <a href="' + DEMO + '/kategori">Örnek ürünler</a></p>', { status: 404, headers: bas }); }
  const SB = {}, MK = {}; for (const u of L) { const sb = C[u.slug] && demoSab(u.sablon); if (!sb) continue; SB[u.slug] = sb; MK[u.slug] = demoKademe(sb); }
  h = h.replace(/<script>window\.CANLI=[\s\S]*?<\/script>/g, '');
  h = demoYol(demoIletisim(h));
  const DS = {}, MS = {}, MB = {}; for (const [k, v] of Object.entries(C)) { DS[k] = '<p>' + v.aciklama + '</p><p>Bu bir örnek üründür; ebat, malzeme, adet ve fiyat bilgileri mağaza tarafından eklenecektir.</p>'; MS[k] = v.aciklama; MB[k] = v.ad; }
  const js = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
  h = h.replace('__YALL__', '{}').replace('__DESC__', js(DS)).replace('__METAB__', js(MB)).replace('__META__', js(MS));
  h = markaDoldur(h, url, opt.magaza || {});
  let bas2 = '';
  if (sayfa === 'urun') { const sl = String(ilk === 'urun' ? url.searchParams.get('u') || '' : ilk).split('|')[0], sab = SB[sl];
    if (sab) { const A = BASKI_VARS; bas2 = '<script>window.TE_BASKI=' + JSON.stringify({ s: sl, sab, o: A.ozellik, acil_yuzde: A.acil_yuzde, acil_gun: A.acil_gun, sure: A.sure_gun, tatil: [], max: 20, tasma: A.tasma_notu, tb: A.teklif_baslik, kesim: '14:00', kdv: { g: 'dahil', anahtar: true, oran: 20 }, oran: 1 }).replace(/</g, '\\u003c') + ';</script><script src="' + DEMO + '/baski.js" defer></script>'; } }
  const ek = '<meta name="robots" content="noindex,nofollow"><script>var __dp=location.pathname.replace(/^\\/matbaa-demo(?=\\/|$)/,"")||"/";window.CANLI=' + JSON.stringify(C).replace(/</g, '\\u003c') + ';window.MT_KADEME=' + JSON.stringify(MK) + ';' + DEMO_JS + '</script><style>' + DEMO_CSS + '</style>' + bas2;
  h = h.replace(/<meta name="robots"[^>]*>/gi, '').replace('<head>', '<head>' + ek);
  h = h.replace(/<body([^>]*)>/, '<body$1><div class="mtDemoBant">Matbaa ve Promosyon teması · tasarım önizlemesi (demo) — fiyatlar örnektir, sipariş alınmaz</div>');
  return new Response(req.method === 'HEAD' ? null : h, { headers: bas });
}


// ---------- Pet Shop teması önizlemesi: /petshop-demo ve /petshop-demo/... (aktif temadan bağımsız, yalnız GET, noindex) ----------
// Ürünler: veri/petshop/urunler.json (gerçek katalog) varsa onlar, yoksa örnek ürünler (petshop-sablon.py → F['/~petshop/ornek-urunler.json']).
// Fiyatlar ve indirim rozetleri gösterilir; sepet çalışır, sipariş/ödeme/form gönderimi istemcide engellenir. Hiçbir KV yazılmaz.
const PS_DEMO = '/petshop-demo';
const PS_SAYFA = { '': 'ana-sayfa', kategori: 'kategori', sepet: 'sepet', odeme: 'odeme', hesabim: 'hesabim', giris: 'giris', iletisim: 'iletisim', hakkimizda: 'hakkimizda',
  blog: 'blog', 'teslimat-ve-iade': 'teslimat-ve-iade', 'mesafeli-satis-sozlesmesi': 'mesafeli-satis-sozlesmesi', 'gizlilik-politikasi': 'gizlilik-politikasi',
  'on-bilgilendirme-formu': 'on-bilgilendirme-formu', urun: 'urun' };
// Pet Shop demosunda "Hemen al", WhatsApp ve kargo çubuğu Tohum Express ürün sayfasındaki gibi görünür (matbaa demosu gizler)
const PS_DEMO_JS = demoJs(PS_DEMO).replace("document.querySelectorAll('.now2,.add2').forEach(function(x){if(x.classList.contains('now2'))x.style.display='none'})", '');
const PS_DEMO_CSS = DEMO_CSS.replace('background:#FF6B4A', 'background:#13294B').replace('background:#FFF0EC;border:1.5px solid #FF6B4A;color:#9a2f18', 'background:#FFF0E8;border:1.5px solid #F26B3A;color:#8A3413').replace('#waBtn,.ship,#ship{display:none!important}', '');
let PS_L = null;
function psUrunler(F) {
  if (PS_L) return PS_L; let L = [];
  try { const v = JSON.parse((F['/~petshop/ornek-urunler.json'] || [])[2] || '{}'); L = Array.isArray(v) ? v : v.urunler || []; } catch (e) {}
  return (PS_L = L.filter((u) => u && /^[a-z0-9-]{2,120}$/.test(u.slug || '')));
}
let PS_BY = null;
const psBlogDemo = (F) => PS_BY || (PS_BY = (() => { try { return JSON.parse((F['/~petshop/blog-demo.json'] || [])[2] || '{}').yazilar || []; } catch (e) { return []; } })());
export async function petshopDemoYanit(req, env, url, F, opt = {}) {
  const yol = decodeURIComponent(url.pathname).replace(/\/+$/, '');
  if (yol !== PS_DEMO && !yol.startsWith(PS_DEMO + '/')) return null;
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Demo: yalnız görüntüleme', { status: 405 });
  const alt = yol.slice(PS_DEMO.length + 1), ilk = alt.split('/')[0];
  const sayfa = Object.hasOwn(PS_SAYFA, ilk) ? PS_SAYFA[ilk] : /^[a-z0-9-]{2,120}$/.test(ilk) ? 'urun' : null;
  const bsl = sayfa === 'blog' ? alt.split('/')[1] || '' : '', BY = sayfa === 'blog' ? psBlogDemo(F) : null, by = bsl ? BY.find((y) => y.slug === bsl) : null; // blog: şablona gömülü örnek yazılar
  const f = sayfa && (bsl ? by && F['/~petshop/tohumexpress-blog-sablon.html'] : F['/~petshop/tohumexpress-' + sayfa + '.html']);
  const bas = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  if (!f) return new Response('<!doctype html><meta name="robots" content="noindex,nofollow"><p>Demo sayfası bulunamadı. <a href="' + PS_DEMO + '">Demo ana sayfa</a></p>', { status: 404, headers: bas });
  const L = psUrunler(F), yer = url.origin + '/tohumexpress-foto/ps-yer.webp', C = {}, ok = (x) => /^(https:\/\/|\/)[^\s"'<>]+$/.test(String(x || ''));
  const sl = sayfa === 'urun' ? String(ilk === 'urun' ? url.searchParams.get('u') || '' : ilk).split('|')[0] : '';
  for (const u of L) {
    const c = { yeni: true, ad: String(u.ad || u.slug).slice(0, 160), marka: String(u.marka || '').slice(0, 60), fiyat: +u.fiyat || 0, stok: u.stok ? 10 : 0,
      img: ok(u.img) ? u.img : yer, kategori: /^[a-z0-9-]{2,60}$/.test(u.kat || '') ? u.kat : 'kedi' };
    if (u.eski && +u.eski > c.fiyat) c.eski = +u.eski;
    if (u.alt_ad) c.alt = [String(u.alt_ad).slice(0, 80)];
    if (/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d$/.test(u.t || '')) c.t = u.t;
    if (Array.isArray(u.v) && u.v.length) { c.v = u.v.map((x) => [String(x[0]).slice(0, 60), +x[1] || 0, x[2] == null ? null : +x[2], x[3] ? 1 : 0, ok(x[4]) ? x[4] : '', '']); c.secenekTip = 'Seçenek'; }
    if (u.slug === sl && Array.isArray(u.galeri) && u.galeri.length) c.galeri = u.galeri.filter(ok).map((g) => g.replace(/\/image_\d+\./, '/image_1080.'));
    C[u.slug] = c;
  }
  if (sayfa === 'urun' && !C[sl]) return new Response('<!doctype html><meta name="robots" content="noindex,nofollow"><p>Demo ürünü bulunamadı. <a href="' + PS_DEMO + '/kategori">Ürünler</a></p>', { status: 404, headers: bas });
  let h = f[2].replace(/<script>window\.CANLI=[\s\S]*?<\/script>/g, '');
  if (BY) h = by ? psBlogSayfa(h, by, { origin: url.origin, kok: url.origin + PS_DEMO, ilgili: BY }) : psBlogListe(h, BY, { origin: url.origin, kok: url.origin + PS_DEMO });
  if (sl) h = psDemoUrun(h, L, C, sl); // ilk HTML'de ürünün kendi bilgisi (src/tohumexpress/petshop-urun.js)
  h = demoYol(demoIletisim(h), PS_DEMO);
  const js = (o) => JSON.stringify(o).replace(/</g, '\\u003c'), DS = {}, MS = {}, MB = {};
  if (sl) { const u = L.find((x) => x.slug === sl) || {};
    DS[sl] = u.aciklama ? String(u.aciklama).replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, '').replace(/\son[a-z]+="[^"]*"/gi, '') : '<p>' + esc(u.kisa || '') + '</p><p>Bu bir örnek üründür; içerik, ağırlık ve fiyat bilgileri mağaza tarafından eklenecektir.</p>';
    MS[sl] = String(u.meta || u.kisa || '').slice(0, 300); MB[sl] = String(u.metab || u.ad || '').slice(0, 160); }
  h = h.replace('__YALL__', '{}').replace('__DESC__', js(DS)).replace('__METAB__', js(MB)).replace('__META__', js(MS));
  const m = opt.magaza || {};
  h = magazaUygula(h, { esik: m.esik, kargo: m.kargo }); // ücretsiz kargo eşiği ve kargo ücreti mağaza ayarından
  h = markaDoldur(h, url, m);
  h = renkEkle(h, renkParam(url.searchParams.get('renk'), 'petshop')); // renk önizlemesi (?renk=5 × rrggbb); mağazanın kayıtlı renkleri demoya uygulanmaz
  const ek = '<meta name="robots" content="noindex,nofollow"><script>var __dp=location.pathname.replace(/^\\/petshop-demo(?=\\/|$)/,"")||"/";window.CANLI=' + js(C) + ';' + PS_DEMO_JS + '</script><style>' + PS_DEMO_CSS + '</style>';
  h = h.replace(/<meta name="robots"[^>]*>/gi, '').replace('<head>', '<head>' + ek);
  h = h.replace(/<body([^>]*)>/, '<body$1><div class="mtDemoBant">Pet Shop teması · tasarım önizlemesi (demo) — fiyatlar örnektir, sipariş alınmaz</div>');
  return new Response(req.method === 'HEAD' ? null : h, { headers: bas });
}

// ---------- Market teması önizlemesi: /market-demo ve /market-demo/... (aktif temadan bağımsız, yalnız GET, noindex) ----------
// Ürünler: veri/market/urunler.json (gerçek katalog) varsa onlar, yoksa örnek ürünler (market-sablon.py → F['/~market/ornek-urunler.json']).
// Tartılı ürünlerde fiyat 0,5 kg içindir (sepet tam sayı adetle çalışır). Sepet çalışır; sipariş/ödeme/form gönderimi istemcide engellenir. KV'ye yazılmaz.
const MK_DEMO = '/market-demo';
const MK_SAYFA = { ...PS_SAYFA };
const MK_DEMO_JS = demoJs(MK_DEMO).replace("document.querySelectorAll('.now2,.add2').forEach(function(x){if(x.classList.contains('now2'))x.style.display='none'})", '');
const MK_DEMO_CSS = DEMO_CSS.replace('background:#FF6B4A', 'background:#123B33').replace('background:#FFF0EC;border:1.5px solid #FF6B4A;color:#9a2f18', 'background:#FDEEE8;border:1.5px solid #E5532D;color:#8A2A12').replace('#waBtn,.ship,#ship{display:none!important}', '')
  + '.mtDemoBant{z-index:45}';
let MK_L = null, MK_BY = null;
// reyon fotoğraflarının gösterdiği ürünler (veri/market/foto/foto.json alt metinleri)
const MK_FOTO_UYAR = {
  'meyve-sebze': /portakal|mandalina|üzüm/, 'et-tavuk-balik': /dana|kuzu|kıyma|antrikot|kuşbaşı|bonfile|pirzola/, 'sut-kahvaltilik': /kaşar/,
  'temel-gida': /^(?!.*haşlanmış).*(mercimek|nohut|fasulye|bulgur|pirinç|barbunya)/, 'atistirmalik': /^(?!.*(çikolata|gofret|lokum)).*(fındık|fıstık|badem|ceviz|kuruyemiş|leblebi)/,
  'icecek': /gazoz|maden suyu/, 'firin-pastane': /ekmek|ekmeğ|somun|bazlama/, 'dondurulmus': /orman meyve|böğürtlen|ahududu/,
  'temizlik': /yüzey temizleyici|cam temizleyici|mikrofiber/, 'kisisel-bakim': /^(?!.*sıvı).*sabun/, 'ev-yasam': /fırça|spatula|silikon/,
};
function mkUrunler(F) {
  if (MK_L) return MK_L; let L = [];
  try { const v = JSON.parse((F['/~market/ornek-urunler.json'] || [])[2] || '{}'); L = Array.isArray(v) ? v : v.urunler || []; } catch (e) {}
  return (MK_L = L.filter((u) => u && /^[a-z0-9-]{2,120}$/.test(u.slug || '')));
}
const mkBlogDemo = (F) => MK_BY || (MK_BY = (() => { try { return JSON.parse((F['/~market/blog-demo.json'] || [])[2] || '{}').yazilar || []; } catch (e) { return []; } })());
// istemcinin kullandığı kısa ürün bilgisi (ölçü, tür, özellik, menşei, çok satan sırası)
const mkKisa = (u) => { const x = { k: u.kat || '', a: u.alt || '', m: String(u.miktar || '').slice(0, 30), o: +u.olcu || 0, b: u.olcu_birim || '', st: +u.stok || 0 };
  if (u.tartili) x.t = 1; if (Array.isArray(u.ozellik) && u.ozellik.length) x.oz = u.ozellik.slice(0, 6); if (u.mensei) x.mn = String(u.mensei).slice(0, 40); if (u.cok_satan) x.cs = +u.cok_satan; if (u.tur) x.tr = u.tur; if (u.t) x.y = u.t; return x; };
export async function marketDemoYanit(req, env, url, F, opt = {}) {
  const yol = decodeURIComponent(url.pathname).replace(/\/+$/, '');
  if (yol !== MK_DEMO && !yol.startsWith(MK_DEMO + '/')) return null;
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Demo: yalnız görüntüleme', { status: 405 });
  const alt = yol.slice(MK_DEMO.length + 1), ilk = alt.split('/')[0];
  const sayfa = Object.hasOwn(MK_SAYFA, ilk) ? MK_SAYFA[ilk] : /^[a-z0-9-]{2,120}$/.test(ilk) ? 'urun' : null;
  const bsl = sayfa === 'blog' ? alt.split('/')[1] || '' : '', BY = sayfa === 'blog' ? mkBlogDemo(F) : null, by = bsl ? BY.find((y) => y.slug === bsl) : null;
  const f = sayfa && (bsl ? by && F['/~market/tohumexpress-blog-sablon.html'] : F['/~market/tohumexpress-' + sayfa + '.html']);
  const bas = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  if (!f) return new Response('<!doctype html><meta name="robots" content="noindex,nofollow"><p>Demo sayfası bulunamadı. <a href="' + MK_DEMO + '">Demo ana sayfa</a></p>', { status: 404, headers: bas });
  const L = mkUrunler(F), yer = url.origin + '/tohumexpress-foto/mk-yer.webp', C = {}, U = {}, ok = (x) => /^(https:\/\/|\/)[^\s"'<>]+$/.test(String(x || ''));
  // ürün fotoğrafı olmayan örnek üründe reyonun fotoğrafı; o da yoksa düz yer tutucu
  // reyon fotoğrafı yalnız ürünü gerçekten gösteriyorsa (ör. çuvalda bakliyat → mercimek); uymuyorsa yanlış fotoğraf yerine görselsiz kart
  const katFoto = (k, ad) => (/^[a-z0-9-]{2,60}$/.test(k || '') && F['/tohumexpress-foto/mk-kat-' + k + '.webp'] && MK_FOTO_UYAR[k] && MK_FOTO_UYAR[k].test(String(ad || '').toLocaleLowerCase('tr')) ? url.origin + '/tohumexpress-foto/mk-kat-' + k + '.webp' : yer);
  const sl = sayfa === 'urun' ? String(ilk === 'urun' ? url.searchParams.get('u') || '' : ilk).split('|')[0] : '';
  for (const u of L) {
    const c = { yeni: true, ad: String(u.ad || u.slug).slice(0, 160), marka: String(u.marka || '').slice(0, 60), fiyat: +u.fiyat || 0, stok: +u.stok > 0 ? +u.stok : 0, img: ok(u.img) ? u.img : katFoto(u.kat, u.ad), kategori: /^[a-z0-9-]{2,60}$/.test(u.kat || '') ? u.kat : 'temel-gida' };
    if (u.eski && +u.eski > c.fiyat) c.eski = +u.eski;
    if (u.alt_ad) c.alt = [String(u.alt_ad).slice(0, 80)];
    if (/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d$/.test(u.t || '')) c.t = u.t;
    if (u.slug === sl && Array.isArray(u.galeri) && u.galeri.length) c.galeri = u.galeri.filter(ok);
    C[u.slug] = c; U[u.slug] = mkKisa(u);
  }
  if (sayfa === 'urun' && !C[sl]) return new Response('<!doctype html><meta name="robots" content="noindex,nofollow"><p>Demo ürünü bulunamadı. <a href="' + MK_DEMO + '/kategori">Ürünler</a></p>', { status: 404, headers: bas });
  let h = f[2].replace(/<script>window\.CANLI=[\s\S]*?<\/script>/g, '');
  if (BY) h = by ? mkBlogSayfa(h, by, { origin: url.origin, kok: url.origin + MK_DEMO, ilgili: BY }) : mkBlogListe(h, BY, { origin: url.origin, kok: url.origin + MK_DEMO });
  const ayar = opt.market || MK_VARSAYILAN;
  let det = '';
  if (sl) { // ilk HTML'de ürünün kendi bilgisi (src/tohumexpress/market-urun.js; tarayıcıyla aynı işlev)
    const u = L.find((x) => x.slug === sl), c = C[sl];
    const K = {}; const km = h.match(/window\.MK_KAT=(\[[\s\S]*?\]);window\.MK_SAYFA/); try { (km ? JSON.parse(km[1].replace(/<\\\//g, '</')) : []).forEach((k) => { K[k[0]] = { ad: k[1], alt: k[5] || [] }; }); } catch (e) {}
    const ka = K[u.kat] || { ad: '', alt: [] }, aa = (ka.alt.find((x) => x[0] === u.alt) || [])[1] || '';
    const ac = u.aciklama ? String(u.aciklama).replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, '').replace(/\son[a-z]+="[^"]*"/gi, '') : '';
    const govde = mkUrunHtml(u, { fiyat: c.fiyat, eski: c.eski, stok: c.stok, img: c.img, galeri: c.galeri }, { katAd: ka.ad, altAd: aa, aciklama: ac, min: ayar.min });
    h = h.replace('<section class="mkUr" id="mkUrun" aria-label="Ürün"></section>', () => '<section class="mkUr" id="mkUrun" aria-label="Ürün" data-hazir>' + govde + '</section>');
    const bs = String(u.metab || u.ad || sl).slice(0, 160), md = String(u.meta || u.kisa || '').slice(0, 300);
    h = h.replace(/<title>[^<]*<\/title>/, () => '<title>' + mkEsc(bs) + ' | Firma Adı</title>');
    if (md) h = h.replace(/(<meta name="description" content=")[^"]*(")/, (x, a, b) => a + mkEsc(md) + b);
    const DS = {}, MS = {}, MB = {}; DS[sl] = ac || '<p>' + mkEsc(u.kisa || '') + '</p>'; MS[sl] = md; MB[sl] = bs;
    const js = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
    h = h.replace('__DESC__', js(DS)).replace('__METAB__', js(MB)).replace('__META__', js(MS));
    det = 'window.MK_DETAY=' + JSON.stringify(u).replace(/</g, '\\u003c') + ';';
    h = h.replace("const WA_NO = '905051182929';", "const WA_NO = '';");
  }
  h = demoYol(demoIletisim(h), MK_DEMO);
  h = h.replace('__YALL__', '{}').replace('__DESC__', '{}').replace('__METAB__', '{}').replace('__META__', '{}');
  const m = opt.magaza || {};
  h = magazaUygula(h, { esik: m.esik, kargo: m.kargo });
  h = markaDoldur(h, url, m);
  h = marketAyarEkle(h, ayar, m);
  h = renkEkle(h, renkParam(url.searchParams.get('renk'), 'market'));
  const ek = '<meta name="robots" content="noindex,nofollow"><script>var __dp=location.pathname.replace(/^\\/market-demo(?=\\/|$)/,"")||"/";window.CANLI=' + JSON.stringify(C).replace(/</g, '\\u003c') + ';window.MK_U=' + JSON.stringify(U).replace(/</g, '\\u003c') + ';' + det + MK_DEMO_JS + '</script><style>' + MK_DEMO_CSS + '</style>';
  h = h.replace(/<meta name="robots"[^>]*>/gi, '').replace('<head>', '<head>' + ek);
  h = h.replace(/<body([^>]*)>/, '<body$1><div class="mtDemoBant"><span class="mkDb-u">Market teması · tasarım önizlemesi (demo) — fiyatlar örnektir, sipariş alınmaz</span><span class="mkDb-k">Market teması · demo — fiyatlar örnektir, sipariş alınmaz</span></div>');
  return new Response(req.method === 'HEAD' ? null : h, { headers: bas });
}
