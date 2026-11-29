// IndexNow (Bing, Yandex, Seznam, Naver…): değişen sayfaları arama motorlarına anında bildirir.
// Anahtar KV "ayar:indexnow" içinde üretilir ve https://tohumexpress.com/<anahtar>.txt adresinden sunulur.
// Arama motoru doğrulama etiketleri (Google, Bing, Yandex) KV "ayar:dogrulama" içinde; ana sayfanın <head>'ine eklenir.
const AYAR = 'ayar:indexnow', DOG = 'ayar:dogrulama', SITE = 'https://tohumexpress.com';

async function ayar(env) {
  let a = await env.SIPARIS.get(AYAR, 'json');
  if (!a || !a.anahtar) { a = { anahtar: [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join(''), gunluk: [] }; await env.SIPARIS.put(AYAR, JSON.stringify(a)); }
  return a;
}
export async function indexNowAnahtarDosyasi(env, p) {
  const m = p.match(/^\/([a-f0-9]{32})\.txt$/); if (!m || !env.SIPARIS) return null;
  const a = await env.SIPARIS.get(AYAR, 'json'); if (!a || a.anahtar !== m[1]) return null;
  return new Response(a.anahtar, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
}
// Bildir: adres listesi (en çok 10.000). Sonuç günlüğe yazılır; hata siteyi etkilemez.
export async function indexNowBildir(env, urller, neden) {
  try {
    if (!env.SIPARIS) return; const a = await ayar(env), L = [...new Set(urller.filter((u) => typeof u === 'string' && u.startsWith(SITE + '/')))].slice(0, 10000); if (!L.length) return;
    const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: 'tohumexpress.com', key: a.anahtar, keyLocation: `${SITE}/${a.anahtar}.txt`, urlList: L }) });
    const g = { t: new Date().toISOString(), adet: L.length, neden: String(neden || '').slice(0, 80), durum: r.status, ornek: L.slice(0, 3) };
    a.gunluk = [g, ...(a.gunluk || [])].slice(0, 30); await env.SIPARIS.put(AYAR, JSON.stringify(a));
  } catch (e) {}
}
// Ana sayfaya eklenecek doğrulama etiketleri
export async function dogrulamaEtiketleri(env) {
  if (!env.SIPARIS) return ''; const d = (await env.SIPARIS.get(DOG, 'json')) || {};
  const e = (x) => String(x).replace(/[^\w\-.=+/]/g, '');
  return (d.google ? `<meta name="google-site-verification" content="${e(d.google)}">` : '') + (d.bing ? `<meta name="msvalidate.01" content="${e(d.bing)}">` : '') + (d.yandex ? `<meta name="yandex-verification" content="${e(d.yandex)}">` : '');
}
// Panel API: /seo/indexnow GET, /seo/indexnow/tumu POST (tüm site haritası), /seo/dogrulama GET|PUT
export async function seoApi(req, env, p, j, ctx, urller) {
  if (!p.startsWith('/seo/')) return null;
  if (p === '/seo/indexnow' && req.method === 'GET') { const a = await ayar(env); return j({ data: { anahtar_adresi: `${SITE}/${a.anahtar}.txt`, gunluk: a.gunluk || [] } }); }
  if (p === '/seo/indexnow/tumu' && req.method === 'POST') { const L = await urller(); await indexNowBildir(env, L, 'Tüm site (panelden)'); const a = await ayar(env); return j({ data: { gonderilen: L.length, son: (a.gunluk || [])[0] || null } }); }
  if (p === '/seo/dogrulama' && req.method === 'GET') return j({ data: (await env.SIPARIS.get(DOG, 'json')) || {} });
  if (p === '/seo/dogrulama' && req.method === 'PUT') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    // Tam meta etiketi yapıştırılırsa content değeri alınır
    const al = (x) => { const s = String(x || '').trim(); const m = s.match(/content=["']([^"']+)["']/i); return (m ? m[1] : s).replace(/[^\w\-.=+/]/g, '').slice(0, 120); };
    const d = { google: al(v.google), bing: al(v.bing), yandex: al(v.yandex) };
    await env.SIPARIS.put(DOG, JSON.stringify(d)); return j({ data: d });
  }
  return null;
}
