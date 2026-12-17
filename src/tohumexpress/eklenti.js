// Eklentiler (Panel › Ayarlar › Eklentiler): ölçüm/reklam araçları, arama motoru doğrulama ve ürün katalogları tek sayfada (veri kendi
// modüllerinde kalır: KV "olcum", "ayar:dogrulama", "ayar:indexnow", Google rapor ayarı); bu modül ek olarak şunları tutar:
//   KV "eklenti-script"  [{ id, ad, kod, yer:'head'|'body', sayfalar:['tum'|'ana'|'kategori'|'urun'|'sepet'|'odeme'|'hesabim'|'blog'|'diger'], aktif, t, g }]
//   KV "eklenti-dosya"   [{ ad, tur, boyut, aktif, t }] ve içerik "eklenti-dosya:<ad>" (metin; en çok 512 KB)
// Sitede: scriptKatman(env, p) → { head, body } (yalnız açık scriptler; ödeme sayfasına yalnız açıkça seçilirse), dosyaYanit(env, p) → Response|null
import { olcumAyar } from './olcum.js';

const SK = 'eklenti-script', DK = 'eklenti-dosya', DOSYA_MAX = 512 * 1024, KOD_MAX = 50000, SCRIPT_MAX = 30;
const SAYFALAR = ['tum', 'ana', 'kategori', 'urun', 'sepet', 'odeme', 'hesabim', 'blog', 'diger'];
const UZANTI = { html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', txt: 'text/plain; charset=utf-8', xml: 'application/xml; charset=utf-8', js: 'application/javascript; charset=utf-8', json: 'application/json; charset=utf-8', webmanifest: 'application/manifest+json; charset=utf-8' };
const OZEL_AD = { 'apple-developer-merchantid-domain-association': 'text/plain; charset=utf-8' };
const SITE_AYRILMIS = new Set(['robots.txt', 'sitemap.xml', 'google-urunler.xml', 'favicon.ico', 'manifest.json', 'llms.txt', // sitenin kendi (dinamik) dosyaları da
  'sozlesme.js', 'kur.js', 'baski.js', 'moda.js', 'uygulama.js', 'dijital.js', 'sayac.js', 'onsiparis.js', 'aynigun.js', 'oyun.js', 'popup.js', 'teklif.js', 'urunbul.js', 'sw.js', 'gkat.json']);
const kimlik = () => Date.now().toString(36) + crypto.randomUUID().replace(/-/g, '').slice(0, 6);
const metin = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);

// ---------- Dosya adı ----------
// Kök dizinde, güvenli karakterler, izinli uzantı ya da özel ad; site dosyalarıyla çakışmaz
export function dosyaAdDogrula(ad, cakisir) {
  const a = String(ad || '').trim();
  if (!a) return { hata: 'Dosya adını yazın.' };
  if (a.includes('/') || a.includes('\\') || a.includes('..')) return { hata: 'Dosya kök dizine yüklenir; adda klasör (/) olamaz.' };
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(a)) return { hata: 'Dosya adı yalnız harf, rakam, nokta, tire ve alt çizgi içerebilir (en çok 100 karakter).' };
  const uz = a.includes('.') ? a.split('.').pop().toLowerCase() : '';
  const tur = OZEL_AD[a] || (uz && UZANTI[uz]);
  if (!tur) return { hata: 'İzin verilen dosya türleri: .html, .txt, .xml, .js, .json, .webmanifest (ve apple-developer-merchantid-domain-association).' };
  if (SITE_AYRILMIS.has(a.toLowerCase()) || /^tohumexpress-/i.test(a) || /^[a-f0-9]{32}\.txt$/i.test(a)) return { hata: 'Bu ad sitenin kendi dosyalarından biri; başka bir ad seçin.' };
  if (cakisir && cakisir(a)) return { hata: 'Sitede bu adda bir sayfa ya da dosya zaten var.' };
  return { ad: a, tur };
}

// ---------- Script yerleşimi ----------
export function sayfaTuru(p) {
  const s = String(p || '');
  if (s === '/tohumexpress-ana-sayfa.html') return 'ana';
  if (s === '/tohumexpress-kategori.html') return 'kategori';
  if (s === '/tohumexpress-urun.html') return 'urun';
  if (s === '/tohumexpress-sepet.html') return 'sepet';
  if (s === '/tohumexpress-odeme.html') return 'odeme';
  if (s === '/tohumexpress-hesabim.html') return 'hesabim';
  if (/^\/tohumexpress-blog/.test(s)) return 'blog';
  if (/panel|yonetim/.test(s)) return 'panel';
  return 'diger';
}
// Script bu sayfada çalışır mı? Ödeme sayfası yalnız açıkça seçilirse; panelde asla
export function scriptUygun(sc, tur) {
  if (!sc || !sc.aktif || tur === 'panel') return false;
  const S = Array.isArray(sc.sayfalar) && sc.sayfalar.length ? sc.sayfalar : ['tum'];
  if (tur === 'odeme') return S.includes('odeme');
  return S.includes('tum') || S.includes(tur);
}
let SC_B = null, SC_T = 0, DS_B = null, DS_T = 0;
async function scriptler(env, taze) { if (!taze && SC_B && Date.now() - SC_T < 60e3) return SC_B; SC_B = (await env.SIPARIS.get(SK, 'json')) || []; SC_T = Date.now(); return SC_B; }
async function dosyalar(env, taze) { if (!taze && DS_B && Date.now() - DS_T < 60e3) return DS_B; DS_B = (await env.SIPARIS.get(DK, 'json')) || []; DS_T = Date.now(); return DS_B; }
export async function scriptKatman(env, p) {
  const tur = sayfaTuru(p); if (tur === 'panel') return { head: '', body: '' };
  let L = []; try { L = await scriptler(env); } catch (e) { return { head: '', body: '' }; }
  const U = L.filter((x) => scriptUygun(x, tur)), bl = (x) => `\n<!-- eklenti: ${metin(x.ad, 60).replace(/--/g, '-')} -->\n${x.kod}\n`;
  return { head: U.filter((x) => x.yer !== 'body').map(bl).join(''), body: U.filter((x) => x.yer === 'body').map(bl).join('') };
}

// ---------- Kök dizin dosyaları ----------
export async function dosyaYanit(env, p) {
  const ad = String(p || '').slice(1);
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(ad) || (!ad.includes('.') && !OZEL_AD[ad])) return null; // ürün adresleri (nokta içermez) hiç KV'ye gitmez
  let L = []; try { L = await dosyalar(env); } catch (e) { return null; }
  if (SITE_AYRILMIS.has(ad.toLowerCase())) return null; // eskiden yüklenmiş olsa bile sitenin dosyasını gölgelemesin
  const d = L.find((x) => x.ad === ad && x.aktif !== false); if (!d) return null;
  const icerik = await env.SIPARIS.get(DK + ':' + ad); if (icerik == null) return null;
  return new Response(icerik, { headers: { 'Content-Type': d.tur || 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff', ...(/html/i.test(d.tur || '') ? { 'Content-Security-Policy': 'sandbox' } : {}) } });
}

// ---------- Panel API ----------
// GET /extensions → { olcum, dogrulama, indexnow, google, scriptler, dosyalar } (gizli anahtarlar yalnız var/yok)
// POST /extensions/scripts, PUT|DELETE /extensions/scripts/<id>
// POST /extensions/files { ad, icerik, aktif }, PUT /extensions/files/<ad> { aktif | icerik }, GET /extensions/files/<ad> (içerik), DELETE /extensions/files/<ad>
export async function eklentiApi(req, env, p, j, ctx = {}) {
  if (p !== '/extensions' && !p.startsWith('/extensions/')) return null;
  if (p === '/extensions' && req.method === 'GET') {
    const g = async (k) => { try { return (await env.SIPARIS.get(k, 'json')) || {}; } catch (e) { return {}; } };
    const a = await olcumAyar(env, true), ix = await g('ayar:indexnow'), gg = await g('ayar:google');
    return j({ data: {
      olcum: { meta_pixel: a.meta_pixel || '', meta_token_var: !!a.meta_token, meta_test: a.meta_test || '', tiktok_pixel: a.tiktok_pixel || '', gtm: a.gtm || '', ga4: a.ga4 || '', ga4_secret_var: !!a.ga4_secret, son: a.son || {} },
      dogrulama: await g('ayar:dogrulama'),
      indexnow: { anahtar: !!ix.anahtar, son: (ix.gunluk || [])[0] || null },
      google: { ga4: gg.ga4 || '', gsc: gg.gsc || '', hesap: gg.hesap ? gg.hesap.client_email : null },
      scriptler: (await scriptler(env, true)).map((x) => ({ ...x, boyut: (x.kod || '').length })),
      dosyalar: await dosyalar(env, true) } });
  }
  let v = {}; if (['POST', 'PUT'].includes(req.method)) { try { v = JSON.parse((await req.text()).slice(0, DOSYA_MAX * 2 + 4000)); } catch (e) { return j({ hata: 'biçim' }, 400); } }
  // --- Scriptler ---
  if (p === '/extensions/scripts' || p.startsWith('/extensions/scripts/')) {
    const L = await scriptler(env, true), id = p.split('/')[3] || null, i = id ? L.findIndex((x) => x.id === id) : -1;
    if (id && i < 0) return j({ hata: 'Script bulunamadı.' }, 404);
    if (req.method === 'DELETE' && id) { L.splice(i, 1); }
    else if ((req.method === 'POST' && !id) || (req.method === 'PUT' && id)) {
      const x = id ? { ...L[i] } : { id: kimlik(), t: new Date().toISOString(), aktif: true, yer: 'head', sayfalar: ['tum'] };
      if (v.ad !== undefined) x.ad = metin(v.ad, 80);
      if (v.kod !== undefined) { const k = String(v.kod || ''); if (k.length > KOD_MAX) return j({ hata: 'Kod en çok 50.000 karakter olabilir.' }, 422); x.kod = k; }
      if (v.yer !== undefined) x.yer = v.yer === 'body' ? 'body' : 'head';
      if (v.sayfalar !== undefined) { const S = (Array.isArray(v.sayfalar) ? v.sayfalar : []).filter((s) => SAYFALAR.includes(s)); x.sayfalar = S.length ? [...new Set(S)] : ['tum']; }
      if (v.aktif !== undefined) x.aktif = !!v.aktif;
      if (!x.ad) return j({ hata: 'Scripte bir ad verin (ör. Hotjar, canlı destek).' }, 422);
      if (!String(x.kod || '').trim()) return j({ hata: 'Kod alanı boş.' }, 422);
      if (!/<(script|noscript|link|meta|style|iframe|div)\b/i.test(x.kod)) return j({ hata: 'Kod <script>, <noscript>, <link>, <meta>, <style> ya da <iframe> etiketiyle eklenmeli (sağlayıcının verdiği kodu olduğu gibi yapıştırın).' }, 422);
      x.g = new Date().toISOString();
      if (id) L[i] = x; else { if (L.length >= SCRIPT_MAX) return j({ hata: 'En çok 30 script eklenebilir.' }, 422); L.push(x); }
    } else return j({ hata: 'yöntem' }, 405);
    await env.SIPARIS.put(SK, JSON.stringify(L)); SC_B = L; SC_T = Date.now();
    return j({ data: L.map((x) => ({ ...x, boyut: (x.kod || '').length })) });
  }
  // --- Dosyalar ---
  if (p === '/extensions/files' || p.startsWith('/extensions/files/')) {
    const L = await dosyalar(env, true), ad = p.split('/')[3] ? decodeURIComponent(p.split('/')[3]) : null, i = ad ? L.findIndex((x) => x.ad === ad) : -1;
    if (ad && i < 0) return j({ hata: 'Dosya bulunamadı.' }, 404);
    if (req.method === 'GET' && ad) return j({ data: { ...L[i], icerik: (await env.SIPARIS.get(DK + ':' + ad)) || '' } });
    if (req.method === 'DELETE' && ad) { L.splice(i, 1); await env.SIPARIS.delete(DK + ':' + ad); }
    else if (req.method === 'POST' && !ad) {
      const d = dosyaAdDogrula(v.ad, ctx.cakisir); if (d.hata) return j({ hata: d.hata }, 422);
      if (L.some((x) => x.ad === d.ad)) return j({ hata: 'Bu adda bir dosya zaten var; önce silin ya da içeriğini güncelleyin.' }, 422);
      const ic = String(v.icerik ?? ''); if (!ic.trim()) return j({ hata: 'Dosya içeriği boş.' }, 422);
      const boyut = new TextEncoder().encode(ic).length; if (boyut > DOSYA_MAX) return j({ hata: 'Dosya en çok 512 KB olabilir.' }, 422);
      if (L.length >= 50) return j({ hata: 'En çok 50 dosya yüklenebilir.' }, 422);
      await env.SIPARIS.put(DK + ':' + d.ad, ic); L.push({ ad: d.ad, tur: d.tur, boyut, aktif: v.aktif !== false, t: new Date().toISOString() });
    } else if (req.method === 'PUT' && ad) {
      if (v.aktif !== undefined) L[i].aktif = !!v.aktif;
      if (v.icerik !== undefined) { const ic = String(v.icerik || ''); const boyut = new TextEncoder().encode(ic).length; if (!ic.trim()) return j({ hata: 'Dosya içeriği boş.' }, 422); if (boyut > DOSYA_MAX) return j({ hata: 'Dosya en çok 512 KB olabilir.' }, 422); await env.SIPARIS.put(DK + ':' + ad, ic); L[i].boyut = boyut; L[i].t = new Date().toISOString(); }
    } else return j({ hata: 'yöntem' }, 405);
    await env.SIPARIS.put(DK, JSON.stringify(L)); DS_B = L; DS_T = Date.now();
    return j({ data: L });
  }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
