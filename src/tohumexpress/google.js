// Google Analytics 4 (Data API) ve Search Console verileri — hizmet hesabı (service account) ile.
// Ayar KV'de "ayar:google": { ga4: '123456789', gsc: 'sc-domain:tohumexpress.com', hesap: { client_email, private_key } }
// Özel anahtar hiçbir yanıtta geri verilmez. Sonuçlar 1 saat önbellekte tutulur.
const AYAR = 'ayar:google';
const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uS = (s) => b64u(new TextEncoder().encode(s));

async function erisim(hesap, kapsam) {
  const pem = String(hesap.private_key || '').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const k = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const s = Math.floor(Date.now() / 1000);
  const govde = b64uS(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64uS(JSON.stringify({ iss: hesap.client_email, scope: kapsam, aud: 'https://oauth2.googleapis.com/token', iat: s, exp: s + 3600 }));
  const imza = b64u(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, new TextEncoder().encode(govde)));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + govde + '.' + imza });
  const d = await r.json(); if (!r.ok) throw new Error('Google girişi: ' + (d.error_description || d.error || r.status));
  return d.access_token;
}
const tarih = (g) => new Date(Date.now() - g * 864e5).toISOString().slice(0, 10);

async function ga4(a, gun) {
  const t = await erisim(a.hesap, 'https://www.googleapis.com/auth/analytics.readonly');
  const rapor = (boyut, olcu, ek = {}) => ({ dateRanges: [{ startDate: gun + 'daysAgo', endDate: 'yesterday' }], dimensions: boyut.map((name) => ({ name })), metrics: olcu.map((name) => ({ name })), ...ek });
  const r = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${a.ga4}:batchRunReports`, { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ requests: [
    rapor([], ['activeUsers', 'sessions', 'screenPageViews', 'averageSessionDuration', 'ecommercePurchases', 'purchaseRevenue']),
    rapor(['date'], ['activeUsers', 'sessions'], { orderBys: [{ dimension: { dimensionName: 'date' } }] }),
    rapor(['pagePath'], ['screenPageViews', 'activeUsers'], { orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }], limit: 15 }),
    rapor(['sessionDefaultChannelGroup'], ['sessions'], { orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 10 }),
    rapor(['deviceCategory'], ['activeUsers'], { orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }] }),
  ] }) });
  const d = await r.json(); if (!r.ok) throw new Error('Google Analytics: ' + ((d.error && d.error.message) || r.status));
  const sat = (x) => (x.rows || []).map((y) => [...(y.dimensionValues || []).map((v) => v.value), ...y.metricValues.map((v) => +v.value)]);
  const [oz, gn, sy, ky, ch] = d.reports.map(sat);
  return { ozet: oz[0] || [], gunluk: gn, sayfalar: sy, kaynaklar: ky, cihazlar: ch };
}
// GA4 anlık: son 30 dakika (toplam, dakika dakika, sayfa, şehir, cihaz, kaynak)
async function ga4Anlik(a) {
  const t = await erisim(a.hesap, 'https://www.googleapis.com/auth/analytics.readonly');
  const rap = (boyut, ek = {}) => fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${a.ga4}:runRealtimeReport`, { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ dimensions: boyut.map((name) => ({ name })), metrics: [{ name: 'activeUsers' }], ...ek }) }).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error('Google Analytics (anlık): ' + ((d.error && d.error.message) || r.status)); return (d.rows || []).map((y) => [...(y.dimensionValues || []).map((v) => v.value), +y.metricValues[0].value]); });
  const [top, dk, sayfa, sehir, cihaz] = await Promise.all([rap([]), rap(['minutesAgo']), rap(['unifiedScreenName'], { limit: 15, orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }] }), rap(['city'], { limit: 10, orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }] }), rap(['deviceCategory'])]);
  const D = Array(30).fill(0); dk.forEach(([m, n]) => { const i = +m; if (i >= 0 && i < 30) D[29 - i] = n; });
  return { aktif: top[0] ? top[0][0] : 0, dakika: D, sayfalar: sayfa, sehirler: sehir, cihazlar: cihaz };
}
async function gsc(a, gun) {
  const t = await erisim(a.hesap, 'https://www.googleapis.com/auth/webmasters.readonly');
  const q = (dims, satir = 25) => fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(a.gsc)}/searchAnalytics/query`, { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify({ startDate: tarih(gun + 2), endDate: tarih(2), dimensions: dims, rowLimit: satir }) }).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error('Search Console: ' + ((d.error && d.error.message) || r.status)); return (d.rows || []).map((x) => [...(x.keys || []), x.clicks, x.impressions, x.ctr, x.position]); });
  const [top, gn, sorgu, sayfa] = await Promise.all([q([], 1), q(['date'], 100), q(['query'], 25), q(['page'], 25)]);
  return { ozet: top[0] || [0, 0, 0, 0], gunluk: gn, sorgular: sorgu, sayfalar: sayfa };
}

export async function googleApi(req, env, p, j) {
  if (!p.startsWith('/google/')) return null;
  const a = (await env.SIPARIS.get(AYAR, 'json')) || {};
  if (p === '/google/ayar') {
    if (req.method === 'GET') return j({ data: { ga4: a.ga4 || '', gsc: a.gsc || '', hesap: a.hesap ? a.hesap.client_email : null } });
    if (req.method === 'PUT') {
      let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
      if (v.ga4 !== undefined) a.ga4 = String(v.ga4).replace(/\D/g, '');
      if (v.gsc !== undefined) a.gsc = String(v.gsc).trim().slice(0, 200);
      if (v.hesap) { let h; try { h = typeof v.hesap === 'string' ? JSON.parse(v.hesap) : v.hesap; } catch (e) { return j({ hata: 'Hizmet hesabı JSON dosyası okunamadı' }, 422); } if (!h.client_email || !h.private_key) return j({ hata: 'JSON içinde client_email ve private_key olmalı' }, 422); try { await erisim(h, 'https://www.googleapis.com/auth/analytics.readonly'); } catch (e) { return j({ hata: e.message }, 422); } a.hesap = { client_email: h.client_email, private_key: h.private_key }; }
      await env.SIPARIS.put(AYAR, JSON.stringify(a));
      return j({ data: { ga4: a.ga4 || '', gsc: a.gsc || '', hesap: a.hesap ? a.hesap.client_email : null } });
    }
  }
  if (p === '/google/anlik' && req.method === 'GET') {
    if (!a.hesap || !a.ga4) return j({ hata: 'Google Analytics bağlı değil (Panel › Ayarlar › Analiz ve izleme kodları)' }, 412);
    try { return j({ data: await ga4Anlik(a), zaman: new Date().toISOString() }); } catch (e) { return j({ hata: e.message }, 502); }
  }
  const m = p.match(/^\/google\/(analytics|search-console)$/);
  if (m && req.method === 'GET') {
    if (!a.hesap) return j({ hata: 'Google hizmet hesabı tanımlı değil (Panel › Ayarlar › Analiz ve izleme kodları)' }, 412);
    if (m[1] === 'analytics' && !a.ga4) return j({ hata: 'GA4 mülk kimliği girilmemiş' }, 412);
    if (m[1] === 'search-console' && !a.gsc) return j({ hata: 'Search Console mülkü girilmemiş' }, 412);
    const gun = Math.min(90, Math.max(7, +new URL(req.url).searchParams.get('gun') || 28));
    const ck = new Request(`https://onbellek.tohumexpress/${m[1]}/${a.ga4}/${encodeURIComponent(a.gsc || '')}/${gun}`), c = caches.default;
    const eski = await c.match(ck); if (eski) return eski;
    try {
      const d = m[1] === 'analytics' ? await ga4(a, gun) : await gsc(a, gun);
      const r = j({ data: d, gun, zaman: new Date().toISOString() }); const kopya = new Response(r.clone().body, r); kopya.headers.set('Cache-Control', 'max-age=3600'); await c.put(ck, kopya); return r;
    } catch (e) { return j({ hata: e.message }, 502); }
  }
  return null;
}
