// Kategori adresleri (kullanıcı isteği, Aralık 2026): sorgu parametreli eski adresler yerine temiz, Türkçe yollar.
//   /kategori?k=sebze                       → /sebze-tohumlari
//   /kategori?k=sebze&alt=Domates%20Tohumu  → /sebze-tohumlari/domates-tohumu
//   /kategori?k=toprak&alt2=Torf            → /topraklar/toprak-duzenleyiciler-ve-katki-maddeleri/torf
//   /kategori?q=çim                         → /ara?q=çim          /kategori?m=Altınvadi → /marka/altinvadi
// Eski adresler worker.js'te tek adımda 301 ile yeni adrese gider; k, alt, alt2 (marka için m) dışındaki tüm sorgu
// parametreleri (gclid, fbclid, utm_* …) aynen korunur. Sayfa içindeki eski bağlantılar sunucuda (adresCevir) ve
// tarayıcıda (KAT_ISTEMCI_JS) yeni adrese çevrilir; kategori sayfası k/alt değerlerini yoldan alır (window.KATQ).
// İlaçlama pompası ve Mamajet yayınları bu dosyayı KAT_YOL_ACIK = false ile kopyalar (onların kategori adresleri değişmez).
export const KAT_YOL_ACIK = true;

export const KAT_SLUG = { fide: 'fideler', sebze: 'sebze-tohumlari', ata: 'ata-tohumlari', aroma: 'aromatik-ve-yesillik-tohumlari', cicek: 'cicek-tohumlari',
  cim: 'cim-ve-yonca-tohumlari', meyve: 'meyve-tohumlari', set: 'aylik-tohum-setleri', toprak: 'topraklar', gubre: 'gubreler',
  yatak: 'bahce-yataklari-ve-kuleleri', saksi: 'saksilar', ekipman: 'bahce-ekipmanlari', hasere: 'halk-sagligi-urunleri', bitki: 'bitkiler' };
const SLUG_KAT = Object.fromEntries(Object.entries(KAT_SLUG).map(([k, s]) => [s, k]));
export const ARA_YOL = '/ara', MARKA_YOL = '/marka';

// Türkçe ad → adres parçası: küçük harf, ı→i ş→s ğ→g ü→u ö→o ç→c, "&" → "ve", diğer işaretler tire
export function slugla(t) {
  return String(t || '').replace(/&/g, ' ve ').replace(/İ/g, 'i').replace(/I/g, 'ı').toLocaleLowerCase('tr')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Bilinen alt kategoriler (k → slug → ad), üçüncü seviye (Topraklar › üst alt → ad) ve markalar (slug → ad)
const ALT = {}, MARKA = {}; let A3 = {}, A3_UST = '';
export function altKaydet(k, ad) {
  if (!KAT_SLUG[k] || typeof ad !== 'string' || !ad.trim()) return; const s = slugla(ad); if (!s) return;
  const m = ALT[k] || (ALT[k] = {}); if (!m[s]) m[s] = ad;
}
export function altlariKaydet(o) { for (const [k, L] of Object.entries(o || {})) for (const a of L || []) altKaydet(k, a); } // { k: [ad, …] }
export function ucuncuKaydet(ust, adlar) { A3_UST = ust || ''; A3 = {}; for (const a of adlar || []) { const s = slugla(a); if (s && !A3[s]) A3[s] = a; } }
export function markaKaydet(ad) { if (typeof ad !== 'string' || !ad.trim()) return; const s = slugla(ad.replace(/&amp;/g, '&')); if (s && !MARKA[s]) MARKA[s] = ad; } // ad sayfadaki biçimiyle (m değeri) saklanır
let KS = null; // katalog (yeni ürünlerin kategori, alt kategori ve markası); aynı nesne bir kez işlenir
export function katalogKaydet(K) {
  if (!K || K === KS) return; KS = K;
  for (const c of Object.values(K)) { if (!c) continue; if (Array.isArray(c.alt)) for (const a of c.alt) altKaydet(c.kategori, a); if (c.marka) markaKaydet(c.marka); }
}
const altAdi = (k, ad) => { const m = ALT[k]; return m && Object.hasOwn(m, slugla(ad)) ? m[slugla(ad)] : null; };
export const markaAdi = (slug) => (Object.hasOwn(MARKA, slug) ? MARKA[slug] : null);
export const altAdlari = (k) => Object.values(ALT[k] || {}); // kategorinin bilinen alt kategori adları (filtre kutusundan alt kategori sayfasına gitmek için)

// k (+ alt / alt2) → yeni yol; bilinmeyen alt kategori ana kategoriye düşer. Bilinmeyen k ya da kapalıysa null.
export function katYolu(k, alt, alt2) {
  if (!KAT_YOL_ACIK || !Object.hasOwn(KAT_SLUG, k)) return null;
  const ana = '/' + KAT_SLUG[k];
  if (k === 'toprak' && alt2 && A3_UST && (!alt || alt === A3_UST) && Object.hasOwn(A3, slugla(alt2))) return ana + '/' + slugla(A3_UST) + '/' + slugla(alt2);
  if (alt && altAdi(k, alt)) return ana + '/' + slugla(alt);
  return ana;
}

// Sorgu dizgesinden adlı parametreleri çıkarır; diğerleri sırası ve kodlamasıyla aynen kalır (ayraç: & ya da &amp;)
export function sorguKalan(qs, cikar, ayrac = '&') {
  return String(qs || '').replace(/^\?/, '').split(ayrac === '&amp;' ? /&amp;|&/ : '&').filter((x) => {
    if (!x) return false; let ad = x.split('=')[0]; try { ad = decodeURIComponent(ad.replace(/\+/g, ' ')); } catch (e) {} return !cikar.includes(ad);
  }).join(ayrac);
}
const deger = (qs, ad, ayrac) => { // kodlanmış sorgudan tek değer (çözülemezse null)
  for (const x of String(qs || '').replace(/^\?/, '').split(ayrac === '&amp;' ? /&amp;|&/ : '&')) {
    const i = x.indexOf('='), a = i < 0 ? x : x.slice(0, i); if (a !== ad) continue;
    try { return decodeURIComponent((i < 0 ? '' : x.slice(i + 1)).replace(/\+/g, ' ')); } catch (e) { return null; }
  }
  return undefined;
};

// Eski kategori adresinin sorgusu → { yol, cikar } (yeni yol ve çıkarılacak parametreler); taşınamıyorsa null.
// Kurallar: m (marka) → /marka/<slug>; q (arama) → /ara?q=…; k bilinen kategori → yeni yol; k ve q yoksa → /topraklar
// (sayfa öntanımlı olarak toprak kategorisini gösterir). Bilinmeyen k (başka temaların kategorileri) taşınmaz.
export function eskiSorgu(qs, ayrac = '&') {
  if (!KAT_YOL_ACIK) return null;
  const g = (a) => deger(qs, a, ayrac), m = g('m'), q = g('q'), k = g('k'), alt = g('alt'), alt2 = g('alt2');
  for (const v of [m, q, k, alt, alt2]) if (v === null || (v && /[${}]/.test(v))) return null; // çözülemeyen ya da betik içi parça
  const ms = m && m.trim() ? slugla(m) : '';
  if (ms) return markaAdi(ms) ? { yol: MARKA_YOL + '/' + ms, cikar: ['k', 'alt', 'alt2', 'm'] } : { yol: ARA_YOL, ek: 'q=' + encodeURIComponent(m.trim()), cikar: ['k', 'alt', 'alt2', 'm', 'q'] };
  if (q && q.trim()) return { yol: ARA_YOL, cikar: ['k', 'alt', 'alt2', 'm'] };
  const kk = (k || '').trim().toLowerCase();
  if (!kk) return { yol: '/' + KAT_SLUG.toprak, cikar: ['k', 'alt', 'alt2', 'm', 'q'] };
  const y = katYolu(kk, alt, alt2); return y ? { yol: y, cikar: ['k', 'alt', 'alt2', 'm', 'q'] } : null;
}
// Yönlendirme hedefi: yeni yol + korunan parametreler
export function eskiHedef(search) {
  const r = eskiSorgu(search); if (!r) return null;
  const kalan = [r.ek, sorguKalan(search, r.cikar)].filter(Boolean).join('&');
  return r.yol + (kalan ? '?' + kalan : '');
}

// Yeni yol → { k, alt, alt2 } | { m } | { ara } | { yonlen } | null (yol bu düzende değil)
export function yolCoz(p) {
  if (!KAT_YOL_ACIK) return null;
  const pl = p.toLowerCase(), P = pl.split('/').filter(Boolean);
  if (pl === ARA_YOL) return { ara: true, kanon: ARA_YOL };
  if (P[0] === 'marka' && P.length === 2) { const ad = markaAdi(P[1]); return ad ? { m: ad, kanon: '/marka/' + P[1] } : { yok: true }; }
  const k = Object.hasOwn(SLUG_KAT, P[0] || '') ? SLUG_KAT[P[0]] : null;
  if (!k || P.length > 3) return null;
  const ana = '/' + P[0];
  if (P.length === 1) return { k, kanon: ana };
  const alt = ALT[k] && Object.hasOwn(ALT[k], P[1]) ? ALT[k][P[1]] : null;
  if (!alt) return { yonlen: ana }; // bilinmeyen alt kategori: ana kategoriye
  if (P.length === 2) return { k, alt, kanon: ana + '/' + P[1] };
  if (k === 'toprak' && alt === A3_UST && Object.hasOwn(A3, P[2])) return { k, alt2: A3[P[2]], kanon: ana + '/' + P[1] + '/' + P[2] };
  return { yonlen: ana + '/' + P[1] };
}

// Metindeki eski kategori bağlantılarını yeni adrese çevirir (HTML, JSON, düz metin). Biçimler: https://tohumexpress.com/kategori?…,
// /kategori?…, /tohumexpress-kategori.html?…, kategori?… (Ürün Bul verisinde göreli). Betikte birleştirilen parçalar ("…?k=" + x,
// `…${x}`) ve bilinmeyen kategoriler olduğu gibi kalır.
const ESKI = /(https?:\/\/(?:www\.)?tohumexpress\.com)?(\/?)(?:tohumexpress-kategori\.html|kategori(?:\.html)?)\?((?:[A-Za-z0-9_]+(?:=[^&"'<>\s`\\)#]*)?(?:&amp;|&))*[A-Za-z0-9_]+(?:=[^&"'<>\s`\\)#]*)?)/g;
export function adresCevir(metin) {
  if (!KAT_YOL_ACIK || typeof metin !== 'string' || !/kategori/.test(metin)) return metin;
  return metin.replace(ESKI, (tam, kok, bolu, qs, i, s) => {
    const once = s[i - 1] || '';
    if (!kok && /[A-Za-z0-9_./-]/.test(once)) return tam; // başka bir yolun ya da kelimenin parçası
    if (/^\s*['"`]?\s*\+/.test(s.slice(i + tam.length, i + tam.length + 8))) return tam; // betikte devamı eklenen adres
    const ay = qs.includes('&amp;') ? '&amp;' : '&', r = eskiSorgu(qs, ay); if (!r) return tam;
    const kalan = [r.ek, sorguKalan(qs, r.cikar, ay)].filter(Boolean).join(ay);
    const yol = r.yol + (kalan ? '?' + kalan : '');
    return kok ? 'https://tohumexpress.com' + yol : bolu || !tam.startsWith('kategori') ? yol : yol.slice(1); // Ürün Bul verisindeki göreli biçim göreli kalır
  });
}
// Kategori sayfası mı (eski ya da yeni yol)? Sayfa türü sayımları için
export function katSayfasiMi(yol) {
  const p = String(yol || '').toLowerCase().replace(/\/+$/, '');
  return /^\/(kategori|tohumexpress-kategori)/.test(p) || p === ARA_YOL || p.startsWith(MARKA_YOL + '/') || (KAT_YOL_ACIK && Object.hasOwn(SLUG_KAT, p.split('/')[1] || ''));
}

// Kategori sayfası betiği k/alt değerlerini __kq() ile okur: önce sunucunun yazdığı window.KATQ, o yoksa (ya da k'sız ise) yoldan
// (KAT_SLUG) çözülür; böylece yeni yolda sayfa hiçbir koşulda öntanımlı "toprak" listesine düşmez. Worker sayfayı sunarken ekler.
export function katKqJs() {
  return '<script>function __kq(){var q=new URLSearchParams(location.search),a=new URLSearchParams(window.KATQ||""),K=' + JSON.stringify(SLUG_KAT) + ','
    + 's=(location.pathname.split("/")[1]||"").toLowerCase();if(!a.get("k")&&!a.get("m")&&Object.prototype.hasOwnProperty.call(K,s))a.set("k",K[s]);'
    + 'if(a.get("k")||a.get("m"))["k","alt","alt2","m","q"].forEach(function(x){q.delete(x)});a.forEach(function(v,k){q.set(k,v)});return q.toString()}</script>';
}
// Kategori şablonundaki sorgu okumalarını __kq()'ya çevirir (şablon hangi sürümde olursa olsun sunucu tutarlı yapar)
export function katSablonYol(govde) {
  govde = govde.replace(/<script>function __kq\(\)\{[^<]*<\/script>/g, ''); // şablonda eski bir kopyası varsa tek tanım kalsın
  govde = govde.split('new URLSearchParams(location.search)').join('new URLSearchParams(__kq())'); // önce çevrilir: __kq'nun kendi okuması çevrilmesin
  return govde.replace('<head>', '<head>\n' + katKqJs());
}

// Tarayıcı: betikle sonradan çizilen bağlantılar (ürün sayfası yolu, marka bağlantıları …) da yeni adrese çevrilir.
// Alt kategori adı burada bilinmiyorsa yine slug'a çevrilir; sunucu bilinmeyen alt kategoriyi ana kategoriye yönlendirir.
export function katIstemciJs() {
  return '<script>(function(){var K=' + JSON.stringify(KAT_SLUG) + ',U=' + JSON.stringify(slugla(A3_UST)) + ',A3=' + JSON.stringify(Object.keys(A3)) + ';'
    + 'function S(t){return String(t||"").replace(/&/g," ve ").replace(/İ/g,"i").replace(/I/g,"ı").toLocaleLowerCase("tr").replace(/ı/g,"i").replace(/ş/g,"s").replace(/ğ/g,"g").replace(/ü/g,"u").replace(/ö/g,"o").replace(/ç/g,"c").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")}'
    + 'function C(h){var m=/^(?:https?:\\/\\/(?:www\\.)?tohumexpress\\.com)?\\/?(?:tohumexpress-kategori\\.html|kategori(?:\\.html)?)\\?([^#]*)(#.*)?$/.exec(h||"");if(!m)return null;var q;try{q=new URLSearchParams(m[1])}catch(e){return null}'
    + 'var k=(q.get("k")||"").toLowerCase(),a=q.get("alt")||"",a2=q.get("alt2")||"",mk=(q.get("m")||"").trim(),y;'
    + 'if(mk){y="/marka/"+S(mk);["k","alt","alt2","m"].forEach(function(x){q.delete(x)})}else if((q.get("q")||"").trim()){y="/ara";["k","alt","alt2","m"].forEach(function(x){q.delete(x)})}'
    + 'else{if(k&&!K[k])return null;k=k||"toprak";y="/"+K[k]+(k==="toprak"&&a2&&(!a||S(a)===U)&&A3.indexOf(S(a2))>=0?"/"+U+"/"+S(a2):a?"/"+S(a):"");["k","alt","alt2","m","q"].forEach(function(x){q.delete(x)})}'
    + 'var r=q.toString();return y+(r?"?"+r:"")+(m[2]||"")}'
    + 'window.teKatYol=C;function D(a){var h=a.getAttribute("href"),n=h&&h.indexOf("kategori")>=0?C(h):null;if(n)a.setAttribute("href",n)}'
    + 'function T(r){if(r.tagName==="A")D(r);if(r.querySelectorAll)r.querySelectorAll("a[href*=kategori]").forEach(D)}'
    + 'new MutationObserver(function(L){L.forEach(function(x){if(x.type==="attributes")D(x.target);else x.addedNodes.forEach(function(n){if(n.nodeType===1)T(n)})})}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["href"]});'
    + 'if(document.readyState!=="loading")T(document);else document.addEventListener("DOMContentLoaded",function(){T(document)})})();</script>';
}
