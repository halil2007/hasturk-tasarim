// Kalkan: bot selleri ve saldırılara karşı Worker katmanı koruması (Panel › Ayarlar › Güvenlik).
// Her istekte, KV okunmadan önce sırayla:
//   1) Bilinen saldırı yoklamaları (/wp-login.php, /.env, /.git, /phpmyadmin, *.php …) → küçük 404, başka hiçbir iş yapılmaz.
//   2) IP (IPv6'da /64 ağı) başına dakikalık sınır, uç noktanın türüne göre (SINIR). Sayaç önce bellekte (sunucu örneği başına),
//      Cloudflare Rate Limiting bağı tanımlıysa (KALKAN_DAR / KALKAN_ORTA / KALKAN_GENIS) ayrıca veri merkezi genelinde → 429.
//   3) Anonim GET sayfalarına kenar önbelleği: 60 sn taze, 3 dakikaya kadar bayat verilip arka planda yenilenir (stok/fiyat en geç
//      birkaç dakikada görünür). Saldırı modunda bayat kopya 1 saate kadar verilir (sel sunucuya ve KV'ye inmez).
// Hariç (hiç sınırlanmaz, önbelleğe alınmaz): ödeme ve banka dönüş/bildirim adresleri, tahsilat, ödeme linki, kargo ve tedarikçi
// bildirimleri, /api/v1 (anahtarlı API ve panel; kendi sınırı var), görsel yükleme, panel oturumu.
// Arama motorları: kullanıcı aracısı ve ağı (ASN) eşleşen Googlebot, Bingbot, YandexBot, Applebot, Meta hiç sınırlanmaz; yalnız
// kullanıcı aracısı bot görünenlere (taklit edilebilir) çok yüksek bir tavan uygulanır. Saldırı modu doğrulanmış botları etkilemez.
// Sayaçlar bellekte toplanır, dakikada en çok bir kez ayrı bir Durable Object örneğine ("kalkan") gönderilir: KV'ye istek başına yazılmaz,
// sipariş kilidi ve canlı takip örneği bu trafikten etkilenmez.

// ---------------------------------------------------------------- sınırlar (dakikada istek: [normal, Saldırı modu])
export const SINIR = {
  giris: [10, 5],      // üye girişi, kayıt, şifre sıfırlama, SMS/doğrulama kodu, panel girişi (POST)
  form: [10, 5],       // iletişim, gelince haber ver, soru, yorum, bülten, bayilik, teklif, değerlendirme (POST)
  siparis: [15, 15],   // sipariş oluşturma (ödeme başlangıcı): Saldırı modunda da aynı
  kupon: [30, 15],     // kupon / indirim denetimi
  ak: [20, 8],         // Ürün Bul danışmanı (Bilge Bey)
  ara: [60, 30],       // site içi arama, yorum listesi, marka yorumları, karışım tarifi
  canli: [40, 20],     // canlı ziyaretçi bildirimi
  api: [300, 150],     // diğer site API'leri (sepet, kampanya önizleme …)
  sayfa: [300, 120],   // sayfa görüntüleme (statik dosyalar sayılmaz)
  panel: [300, 300],   // panel giriş sayfası (oturumlu panel hiç sınırlanmaz)
  bot: [1200, 600],    // kullanıcı aracısı bot olan ama doğrulanamayan istekler (GET)
};
// Veri merkezi genelindeki sınır (Cloudflare Rate Limiting bağları; yayın betiğindeki tanımlarla aynı: 10 / 60 / 600 istek / 60 sn)
const BAG = { giris: 'KALKAN_DAR', form: 'KALKAN_DAR', siparis: 'KALKAN_ORTA', kupon: 'KALKAN_ORTA', ak: 'KALKAN_ORTA', ara: 'KALKAN_ORTA', canli: 'KALKAN_ORTA', api: 'KALKAN_GENIS', sayfa: 'KALKAN_GENIS', bot: 'KALKAN_GENIS' };
export const ADLAR = { giris: 'Giriş ve kod', form: 'Formlar', siparis: 'Sipariş', kupon: 'Kupon', ak: 'Ürün Bul danışmanı', ara: 'Arama', canli: 'Canlı takip', api: 'Site API', sayfa: 'Sayfa', panel: 'Panel girişi', bot: 'Bot (doğrulanmamış)', sonda: 'Saldırı yoklaması' };

// ---------------------------------------------------------------- yol sınıfları
// Ödeme, banka dönüşü/bildirimi, tahsilat, ödeme linki, kargo ve tedarikçi bildirimleri, anahtarlı API: hiç dokunulmaz.
const MUAF = /^\/(api\/v1\/|api\/odeme\/|api\/odeme-ayar$|odeme\/|tahsil\/|tahsilat\/|ode\/|api\/tahsilat\/|kargonomi\/|tedarikci\/|__tasima|api\/gorsel$|ep\/|sepet\/geri\/|d\/)/;
const STATIK = /^\/(g|tohumexpress-foto|gorsel|yorum-foto|adres|dijital)\/|\.(webp|png|jpe?g|gif|svg|ico|avif|css|js|mjs|woff2?|ttf|otf|map|json|txt|webmanifest)$/i;
const GIRIS = /^\/api\/uye\/(giris|kayit|sifre-unuttum|sifre-sifirla|sms-kod|sms-dogrula|tel-kod|tel-dogrula|dogrula-gonder|hesap-sil)$/;
const FORM = /^\/(api\/(iletisim|stok-bildirim|soru|bayi|bayi\/basvuru|uye\/davet|uye\/yorum|abone|talep|fiyat-teklifi(\/.*)?|degerlendir|yorum-foto|baski\/.*|moda\/.*)|teklif-iste)$/;
const ARA = new Set(['/ara', '/marka-yorumlari', '/api/yorumlar', '/urunbul/tarif', '/urunbul/karisim.json', '/api/olcum/kimlik']);

// Bilinen saldırı yoklamaları: WordPress/PHP/yönetim araçları, gizli dosyalar, dizin geçişi. /.well-known/ serbest.
const SONDA_YOL = /(^|\/)(wp-(admin|login|content|includes|json|config|cron)|wordpress|xmlrpc|phpmyadmin|phpinfo|pma|myadmin|mysqladmin|adminer|cgi-bin|fckeditor|vendor\/phpunit|boaform|actuator|server-status|hnap1|_ignition|telescope|\.env|\.git|\.svn|\.hg|\.aws|\.ssh|\.ds_store|\.htaccess|\.htpasswd|\.vscode|\.idea|\.docker|\.npmrc|\.bash_history|\.config)(\/|$|\.)/i;
const SONDA_UZANTI = /\.(php\d?|phtml|aspx?|ashx|asmx|axd|jsp|jspx|cgi|pl|env|ini|cfg|conf|sql|sqlite|bak|backup|old|orig|swp|sh|yml|yaml|log|pem|key|tar|gz|tgz|rar|7z)$/i;
export function sondaMi(yol) {
  const p = String(yol || '');
  if (p.startsWith('/.well-known/')) return false;
  return SONDA_YOL.test(p) || SONDA_UZANTI.test(p) || p.includes('..') || /%2e%2e|%00|%252e|\/etc\/passwd|win\.ini/i.test(p);
}

// İsteğin sınıfı (SINIR anahtarı) ya da null (sınırsız: muaf yol ya da statik dosya)
export function kademe(m, p) {
  if (MUAF.test(p)) return null;
  const post = m !== 'GET' && m !== 'HEAD';
  if (post && (GIRIS.test(p) || p === '/yonetim/giris')) return 'giris';
  if (p === '/api/siparis') return post ? 'siparis' : 'api';
  if (p === '/api/indirim') return 'kupon';
  if (p === '/urunbul/ak' || p === '/urunbul/ak/oy') return 'ak';
  if (post && FORM.test(p)) return 'form';
  if (p === '/api/canli') return 'canli';
  if (ARA.has(p)) return 'ara';
  if (p === '/yonetim' || p.startsWith('/yonetim/')) return 'panel';
  if (p.startsWith('/api/')) return 'api';
  if (!post && STATIK.test(p)) return null;
  return post ? 'api' : 'sayfa';
}

// ---------------------------------------------------------------- istemci ve botlar
function v6Ag(ip) { // IPv6 → ilk 4 grup (/64): aynı evin/telefonun adresleri tek istemci sayılır
  let [a, b] = ip.split('::'); a = a ? a.split(':') : []; b = b !== undefined ? (b ? b.split(':') : []) : null;
  const t = b === null ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return t.slice(0, 4).map((x) => (x || '0').toLowerCase()).join(':') + '::/64';
}
export function istemciAgi(req) { const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || 'yerel'; return ip.includes(':') ? v6Ag(ip) : ip; }
export function maskele(ag) { if (ag.includes(':')) return ag.split(':').slice(0, 3).join(':') + ':x::/64'; const p = ag.split('.'); return p.length === 4 ? p.slice(0, 3).join('.') + '.x' : ag; }

// Arama motoru botları: kullanıcı aracısı + Cloudflare'in bildirdiği ağ (ASN) eşleşirse doğrulanmış sayılır
const MOTOR = [
  [/googlebot|google-inspectiontool|googleother|adsbot-google|mediapartners-google|storebot-google|apis-google|feedfetcher-google|google-safety|google-read-aloud|google-site-verification|googleproducer/i, [15169, 396982]],
  [/bingbot|msnbot|bingpreview|adidxbot/i, [8075]],
  [/yandex(bot|images|mobilebot|metrika|direct|accessibilitybot|video|media|news|favicons)?\b/i, [13238, 208722, 210656]],
  [/applebot/i, [714, 6185]],
  [/facebookexternalhit|facebookcatalog|meta-externalagent|meta-externalfetcher|facebot/i, [32934, 63293]],
];
const BOT_UA = /bot\b|bot\/|crawler|spider|slurp|facebookexternalhit|facebookcatalog|meta-external|whatsapp|telegram|discord|slack|embedly|pinterest|chatgpt-user|perplexity|claude-user|anthropic|ccbot|bytespider|petalbot|uptime|pingdom|statuscake|site24x7|better ?stack|freshping|hetrix|cron-job|updown|monitor|lighthouse|pagespeed|gtmetrix|headlesschrome|validator|feedfetcher|google-|yandex|duckduck|baidu|seznam|qwant|ahrefs|semrush|mj12|dotbot|screaming frog/i;
// 'dogrulanmis' (sınırsız) | 'bot' (yüksek tavan) | null (insan ya da bilinmeyen)
export function botTuru(req) {
  const cf = req.cf || {}, bm = cf.botManagement || {};
  if (bm.verifiedBot === true || cf.verifiedBotCategory) return 'dogrulanmis';
  const ua = req.headers.get('user-agent') || '';
  if (!ua || !BOT_UA.test(ua)) return null;
  const asn = +cf.asn || 0;
  if (asn) for (const [re, L] of MOTOR) if (re.test(ua) && L.includes(asn)) return 'dogrulanmis';
  return 'bot';
}

// ---------------------------------------------------------------- ayar (KV "ayar:guvenlik"; bellekte 30 sn)
const AYAR_K = 'ayar:guvenlik';
export const AYAR_VARSAYILAN = { saldiri: false, esik: 1000, uyari: true };
let AYAR = null, AYAR_T = 0, AYAR_S = null;
export async function kalkanAyar(env, taze) {
  if (!taze && AYAR && Date.now() - AYAR_T < 30e3) return AYAR;
  if (!env || !env.SIPARIS) return AYAR_VARSAYILAN;
  if (!taze && AYAR_S) return AYAR_S;
  AYAR_S = env.SIPARIS.get(AYAR_K, 'json').then((v) => { AYAR = { ...AYAR_VARSAYILAN, ...(v || {}) }; AYAR_T = Date.now(); return AYAR; })
    .catch(() => AYAR || AYAR_VARSAYILAN).finally(() => { AYAR_S = null; });
  return AYAR_S;
}

// ---------------------------------------------------------------- bellek sayaçları
const SAY = new Map(); // "kademe|ağ" → [dakika, sayı]
function bellekSiniri(anahtar, n) {
  const m = Math.floor(Date.now() / 60000), x = SAY.get(anahtar);
  if (!x || x[0] !== m) { if (SAY.size > 50000) { for (const [k, v] of SAY) if (v[0] !== m) SAY.delete(k); if (SAY.size > 50000) SAY.clear(); } SAY.set(anahtar, [m, 1]); return false; }
  return ++x[1] > n;
}
const kalanSn = () => Math.max(1, 60 - Math.floor((Date.now() % 60000) / 1000));
// true: sınır aşıldı
export async function sinirAsti(env, tur, ag, saldiri) {
  const L = SINIR[tur]; if (!L) return false;
  if (bellekSiniri(tur + '|' + ag, saldiri ? L[1] : L[0])) return true;
  const b = env && BAG[tur] && env[BAG[tur]];
  if (b && typeof b.limit === 'function') { try { const { success } = await b.limit({ key: tur + ':' + ag }); if (success === false) return true; } catch (e) {} }
  return false;
}

// ---------------------------------------------------------------- olay sayaçları (dakikada bir DO'ya)
const KAP = 200;
const yeniOlcum = () => ({ top: 0, sinir: 0, sonda: 0, n404: 0, kademe: {}, yol: {}, ulke: {}, ip: {}, y404: {} });
let OL = yeniOlcum(), OL_T = Date.now(), OL_N = 0;
function ekle(o, k, n = 1) { if (!k) return; if (Object.hasOwn(o, k)) o[k] += n; else if (Object.keys(o).length < KAP) o[k] = n; else o['(diğer)'] = (o['(diğer)'] || 0) + n; }
function olay(tur, req, p, kad) {
  if (tur === 'n404') { OL.n404++; ekle(OL.y404, String(p).slice(0, 120)); OL_N++; return; }
  OL[tur]++; OL_N++; ekle(OL.kademe, kad || tur); ekle(OL.yol, String(p).slice(0, 120));
  ekle(OL.ulke, (req.cf && req.cf.country) || '??'); ekle(OL.ip, maskele(istemciAgi(req)));
}
const kalkanDO = (env) => env.CANLI.get(env.CANLI.idFromName('kalkan'));
function bosalt(env, ctx, ayar, o) {
  if (!env || !env.CANLI || !ctx || typeof ctx.waitUntil !== 'function') return;
  const n = Date.now(); if (n - OL_T < 60e3 || (!OL_N && OL.top < 50)) return;
  const v = OL; OL = yeniOlcum(); OL_T = n; OL_N = 0;
  ctx.waitUntil((async () => { try {
    const r = await (await kalkanDO(env).fetch('https://canli/kalkan', { method: 'POST', body: JSON.stringify({ ...v, esik: +ayar.esik || AYAR_VARSAYILAN.esik }) })).json();
    if (r && r.uyar && ayar.uyari !== false && o && typeof o.uyari === 'function') await o.uyari(env, r.ozet);
  } catch (e) {} })());
}

// ---------------------------------------------------------------- yanıtlar
const GUV = { 'X-Content-Type-Options': 'nosniff', 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'strict-origin-when-cross-origin' };
export const kucuk404 = () => new Response('Bulunamadı', { status: 404, headers: { ...GUV, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
export function sinirYaniti(req, p, sn) {
  const h = { ...GUV, 'Retry-After': String(sn), 'Cache-Control': 'no-store' };
  if (p.startsWith('/api/') || p.startsWith('/urunbul/') || (req.method !== 'GET' && req.method !== 'HEAD'))
    return new Response(JSON.stringify({ ok: false, why: 'sinir', hata: 'Kısa sürede çok fazla istek yapıldı. Lütfen ' + sn + ' saniye sonra yeniden deneyin.' }), { status: 429, headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });
  return new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Biraz yavaşlayalım</title></head><body style="font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:520px;margin:12vh auto;padding:0 20px;color:#17201a"><h1 style="font-size:22px;margin:0 0 10px">Kısa sürede çok fazla istek geldi</h1><p>Siteyi korumak için bu bağlantıdan gelen istekleri kısa bir süre yavaşlattık. ${sn} saniye sonra sayfayı yenileyebilirsiniz.</p><p><a href="/" style="color:#1d6b34;font-weight:600">Ana sayfaya dön</a></p></body></html>`, { status: 429, headers: { ...h, 'Content-Type': 'text/html; charset=utf-8' } });
}

// ---------------------------------------------------------------- sayfa önbelleği (kenar, caches.default)
const TAZE = 60e3, BAYAT = 180e3, BAYAT_SALDIRI = 3600e3;
const ONB_YOK = /^\/((sepet|odeme|giris|hesabim|yonetim|panel|tahsil|tahsilat|ode|dijital|degerlendir|d|tedarikci|api|cikis|yorum|yorum-yap|teklif-iste|teklif-al|baski|fiyat-teklifi|ep|g|gorsel|urunbul|adres|kiralama|makineler|sorular|bayilik|marka-yorumlari)(\/|$)|eposta-|__|tohumexpress-)/;
const ONB_DOSYA = new Set(['/sitemap.xml', '/google-urunler.xml', '/llms.txt', '/robots.txt']);
const IZ_PARAM = /^(utm_[a-z]+|gclid|gbraid|wbraid|gad_source|gad_campaignid|fbclid|msclkid|yclid|ttclid|_gl|srsltid|mc_cid|mc_eid|igshid)$/i;
const OZEL_PARAM = /^(tema-onizle|tl|onizle|pz|davet|nocache|on|t)$/i;
const YENILENEN = new Set();
// { anahtar: Request, izli: sorguda izleme parametresi var mı } ya da null (önbelleğe uygun değil)
export function onbellekAnahtari(req, url, p, surum) {
  if (req.method !== 'GET') return null;
  if (!(ONB_DOSYA.has(p) || (!ONB_YOK.test(p) && !STATIK.test(p) && !MUAF.test(p)))) return null;
  const c = req.headers.get('cookie') || ''; if (/(^|;\s*)(te_oturum|te_uye)=/.test(c)) return null;
  const q = []; let izli = false;
  for (const [k, v] of url.searchParams) { if (OZEL_PARAM.test(k)) return null; if (IZ_PARAM.test(k)) { izli = true; continue; } q.push([k, v]); }
  q.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const qs = new URLSearchParams(q).toString();
  return { anahtar: new Request('https://' + url.host + '/__kalkan-onbellek/' + encodeURIComponent(surum || 'yerel') + url.pathname + (qs ? '?' + qs : '')), izli, temizUrl: url.origin + url.pathname + (qs ? '?' + qs : '') };
}
function saklanir(r) {
  if (r.status !== 200 || r.headers.has('Set-Cookie')) return false;
  const t = r.headers.get('Content-Type') || '', cc = r.headers.get('Cache-Control') || '';
  if (!/text\/html|application\/xml|text\/plain/.test(t)) return false;
  if (/no-store|private/.test(cc)) return false;
  return /^public/.test(cc);
}
async function sakla(cache, key, r) {
  const h = new Headers(r.headers); h.set('X-Kalkan-CC', h.get('Cache-Control') || ''); h.set('X-Kalkan-T', String(Date.now())); h.set('Cache-Control', 'public, max-age=3600'); h.delete('Server-Timing');
  await cache.put(key, new Response(r.body, { status: 200, headers: h }));
}
function hitYaniti(hit, yas) {
  const h = new Headers(hit.headers); h.set('Cache-Control', h.get('X-Kalkan-CC') || 'public, max-age=0, must-revalidate'); h.delete('X-Kalkan-CC'); h.delete('X-Kalkan-T'); h.delete('CF-Cache-Status'); h.delete('Age'); h.delete('Expires');
  h.set('X-Onbellek', 'HIT ' + Math.round(yas / 1000) + 's');
  return new Response(hit.body, { status: 200, headers: h });
}

// ---------------------------------------------------------------- ana sarmalayıcı
// islem(req) → Response: sitenin olağan işlemi (sayfa, API …). o: { surum, oturumVar(req, env), botKaydet(env, ctx, ua, yol, durum), uyari(env, ozet), cache }
export async function kalkanSar(req, env, ctx, islem, o = {}) {
  const url = new URL(req.url);
  let p; try { p = decodeURIComponent(url.pathname); } catch (e) { p = url.pathname; }
  p = p.replace(/\/+$/, '') || '/';
  OL.top++;
  if (sondaMi(url.pathname) || sondaMi(p)) { olay('sonda', req, p, 'sonda'); bosalt(env, ctx, AYAR || AYAR_VARSAYILAN, o); return kucuk404(); }
  const ayar = await kalkanAyar(env), saldiri = !!ayar.saldiri;
  let tur = kademe(req.method, p);
  const bt = tur ? botTuru(req) : null;
  if (bt === 'dogrulanmis') tur = null;
  if (tur && /(^|;\s*)te_oturum=/.test(req.headers.get('cookie') || '') && o.oturumVar && (await o.oturumVar(req, env).catch(() => false))) tur = null; // panel oturumu
  if (tur && bt === 'bot' && (req.method === 'GET' || req.method === 'HEAD')) tur = 'bot';
  if (tur && (await sinirAsti(env, tur, istemciAgi(req), saldiri))) { olay('sinir', req, p, tur); bosalt(env, ctx, ayar, o); return sinirYaniti(req, p, kalanSn()); }
  // Kenar önbelleği (anonim GET sayfaları, site haritası, ürün akışı)
  const cache = o.cache !== undefined ? o.cache : (typeof caches !== 'undefined' ? caches.default : null);
  const ok = cache && o.surum !== null ? onbellekAnahtari(req, url, p, o.surum) : null;
  if (ok) {
    let hit = null; try { hit = await cache.match(ok.anahtar); } catch (e) {}
    if (hit) {
      const yas = Date.now() - (+hit.headers.get('X-Kalkan-T') || 0);
      if (yas <= (saldiri ? BAYAT_SALDIRI : BAYAT)) {
        if (yas > TAZE && !YENILENEN.has(ok.temizUrl) && ctx && ctx.waitUntil) { // bayat: hemen ver, arka planda yenile (istek başına bir kez)
          YENILENEN.add(ok.temizUrl);
          ctx.waitUntil((async () => { try { const r2 = await islem(new Request(ok.temizUrl, { headers: { accept: req.headers.get('accept') || 'text/html' } })); if (saklanir(r2)) await sakla(cache, ok.anahtar, r2); } catch (e) {} finally { YENILENEN.delete(ok.temizUrl); } })());
        }
        if (bt && o.botKaydet) { try { o.botKaydet(env, ctx, req.headers.get('user-agent'), url.pathname + url.search, 200); } catch (e) {} }
        bosalt(env, ctx, ayar, o);
        return hitYaniti(hit, yas);
      }
    }
  }
  const r = await islem(req);
  if (r.status === 404) olay('n404', req, p);
  if (ok && !ok.izli && saklanir(r) && ctx && ctx.waitUntil) { try { const k = r.clone(); ctx.waitUntil(sakla(cache, ok.anahtar, k).catch(() => {})); } catch (e) {} }
  bosalt(env, ctx, ayar, o);
  return r;
}

// ---------------------------------------------------------------- Durable Object tarafı (Canli sınıfının "kalkan" örneği)
const saatAnahtari = (t = Date.now()) => new Date(t).toISOString().slice(0, 13).replace(/\D/g, ''); // YYYYMMDDHH (UTC)
function birlestir(a, b) {
  for (const k of ['top', 'sinir', 'sonda', 'n404']) a[k] = (a[k] || 0) + (+b[k] || 0);
  for (const k of ['kademe', 'yol', 'ulke', 'ip', 'y404']) { const A = a[k] || (a[k] = {}), B = b[k] || {};
    for (const [x, n] of Object.entries(B)) { if (typeof x !== 'string' || x.length > 160) continue; A[x] = (A[x] || 0) + (+n || 0); }
    const L = Object.entries(A); if (L.length > 200) a[k] = Object.fromEntries(L.sort((x, y) => y[1] - x[1]).slice(0, 150)); }
  return a;
}
const enCok = (o, n = 15) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, n);
// d: DO örneği (this), storage: ctx.storage
export async function kalkanDOIstek(d, req, u) {
  const S = d.ctx.storage;
  if (!d.K) { d.K = new Map(); const L = await S.list({ prefix: 'kalkan:s:' }); for (const [k, v] of L) d.K.set(k.slice(9), v); d.Kuyari = (await S.get('kalkan:uyari')) || 0; }
  const sinirSaat = saatAnahtari(Date.now() - 48 * 3600e3);
  for (const k of [...d.K.keys()]) if (k < sinirSaat) { d.K.delete(k); await S.delete('kalkan:s:' + k); }
  if (u.pathname === '/kalkan' && req.method === 'POST') {
    const v = await req.json().catch(() => null); if (!v || typeof v !== 'object') return new Response('biçim', { status: 400 });
    const s = saatAnahtari(), h = birlestir(d.K.get(s) || {}, v); d.K.set(s, h); (d.Kkirli = d.Kkirli || new Set()).add(s);
    if (!d.Kyaz) d.Kyaz = setTimeout(async () => { d.Kyaz = null; const W = {}; for (const k of d.Kkirli) if (d.K.has(k)) W['kalkan:s:' + k] = d.K.get(k); d.Kkirli.clear(); try { await S.put(W); } catch (e) {} }, 5000);
    // Uyarı: son iki saat diliminde sınırlanan + yoklama sayısı eşiği aştıysa, saatte en çok bir kez
    const onceki = d.K.get(saatAnahtari(Date.now() - 3600e3)) || {}, olay = (h.sinir || 0) + (h.sonda || 0), esik = Math.max(50, +v.esik || 1000);
    const dakikaKesri = (Date.now() % 3600e3) / 3600e3, son60 = olay + Math.round(((onceki.sinir || 0) + (onceki.sonda || 0)) * (1 - dakikaKesri));
    if (son60 >= esik && Date.now() - d.Kuyari > 3600e3) {
      d.Kuyari = Date.now(); await S.put('kalkan:uyari', d.Kuyari);
      const t = birlestir(birlestir({}, onceki), h);
      return Response.json({ uyar: true, ozet: { olay: son60, sinir: t.sinir, sonda: t.sonda, top: t.top, yollar: enCok(t.yol, 8), ulkeler: enCok(t.ulke, 6), ipler: enCok(t.ip, 6), kademe: enCok(t.kademe, 8) } });
    }
    return Response.json({ uyar: false });
  }
  if (u.pathname === '/kalkan/ozet') {
    const saat = Math.max(1, Math.min(48, +u.searchParams.get('saat') || 24)), bas = saatAnahtari(Date.now() - (saat - 1) * 3600e3), T = {}, zaman = [];
    for (let i = saat - 1; i >= 0; i--) { const k = saatAnahtari(Date.now() - i * 3600e3), x = d.K.get(k) || {}; zaman.push({ saat: k, top: x.top || 0, sinir: x.sinir || 0, sonda: x.sonda || 0, n404: x.n404 || 0 }); }
    for (const [k, x] of d.K) if (k >= bas) birlestir(T, x);
    return Response.json({ saat, top: T.top || 0, sinir: T.sinir || 0, sonda: T.sonda || 0, n404: T.n404 || 0, kademe: enCok(T.kademe, 12), yollar: enCok(T.yol), ulkeler: enCok(T.ulke), ipler: enCok(T.ip), y404: enCok(T.y404), zaman, sonUyari: d.Kuyari ? new Date(d.Kuyari).toISOString() : null });
  }
  return null;
}

// ---------------------------------------------------------------- panel API: /api/v1/security/shield
export async function kalkanApi(req, env, p, j, kim) {
  if (p !== '/security/shield') return null;
  if (!kim || !(kim.panel || kim.ana)) return j({ hata: 'yetkisiz' }, 403);
  const bag = { dar: !!(env.KALKAN_DAR && env.KALKAN_DAR.limit), orta: !!(env.KALKAN_ORTA && env.KALKAN_ORTA.limit), genis: !!(env.KALKAN_GENIS && env.KALKAN_GENIS.limit) };
  const disa = async (a) => {
    let ozet = null; try { if (env.CANLI) ozet = await (await kalkanDO(env).fetch('https://canli/kalkan/ozet?saat=24')).json(); } catch (e) {}
    return { ayar: { saldiri: !!a.saldiri, esik: +a.esik || AYAR_VARSAYILAN.esik, uyari: a.uyari !== false, t: a.t || null, kim: a.kim || null }, ozet, bag, sinirlar: Object.entries(SINIR).map(([k, v]) => ({ k, ad: ADLAR[k], normal: v[0], saldiri: v[1] })), adlar: ADLAR };
  };
  if (req.method === 'GET') return j({ data: await disa(await kalkanAyar(env, true)) });
  if (req.method === 'PUT') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const a = { ...(await kalkanAyar(env, true)) };
    if (v.saldiri !== undefined) { a.saldiri = !!v.saldiri; a.t = new Date().toISOString(); a.kim = String(kim.ad || 'Panel').slice(0, 60); }
    if (v.esik !== undefined) { const n = parseInt(v.esik, 10); if (!(n >= 50 && n <= 1000000)) return j({ hata: 'Uyarı eşiği 50 ile 1.000.000 arasında olmalı.' }, 422); a.esik = n; }
    if (v.uyari !== undefined) a.uyari = !!v.uyari;
    await env.SIPARIS.put(AYAR_K, JSON.stringify(a)); AYAR = { ...AYAR_VARSAYILAN, ...a }; AYAR_T = Date.now();
    return j({ data: await disa(a) });
  }
  return j({ hata: 'yöntem' }, 405);
}

// Uyarı e-postasının gövdesi (gönderim worker'da, mevcut SMTP ayarıyla)
export function uyariHtml(o, site) {
  const e = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const tablo = (L, b) => L && L.length ? `<p style="margin:14px 0 4px;font-weight:700">${b}</p><table cellpadding="4" style="border-collapse:collapse;font-size:14px">${L.map(([k, n]) => `<tr><td style="border-bottom:1px solid #eee">${e(ADLAR[k] || k)}</td><td style="border-bottom:1px solid #eee;text-align:right">${n}</td></tr>`).join('')}</table>` : '';
  return `<h1 style="font-size:21px;margin:0 0 10px">Olağan dışı trafik</h1><p style="margin:0 0 8px">Son bir saatte ${e(site)} sitesinde <b>${o.olay}</b> istek sınırlandı ya da saldırı yoklaması olarak engellendi (sınırlanan: ${o.sinir || 0}, yoklama: ${o.sonda || 0}). Site çalışmaya devam ediyor; ödemeler ve arama motorları etkilenmez.</p><p style="margin:0 0 8px">Ayrıntılar ve <b>Saldırı modu</b> düğmesi: Panel › Ayarlar › Güvenlik. Bu uyarı saatte en çok bir kez gönderilir.</p>${tablo(o.kademe, 'Tür')}${tablo(o.yollar, 'En çok istenen adresler')}${tablo(o.ulkeler, 'Ülkeler')}${tablo(o.ipler, 'Ağlar (son hane gizli)')}`;
}

// Testler için
export function _sifirla() { SAY.clear(); OL = yeniOlcum(); OL_T = Date.now(); OL_N = 0; AYAR = null; AYAR_T = 0; AYAR_S = null; YENILENEN.clear(); }
export function _olcum() { return OL; }
export function _bosaltZorla() { OL_T = 0; }
