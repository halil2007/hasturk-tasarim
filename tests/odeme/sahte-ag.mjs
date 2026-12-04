// Yabancı/ek sağlayıcı adaptör testleri için küçük sahte fetch. Gerçek kimlik bilgisi yoktur; tüm anahtarlar test değeridir.
// kurallar: [{ eslesir: (url, opts) => bool, yanit: (url, opts) => ({ durum, govde }) }] — çağrılar f.cagrilar'a kaydedilir.
export function sahteFetch(kurallar) {
  const cagrilar = [];
  const f = async (url, opts = {}) => {
    cagrilar.push({ url: String(url), opts });
    const k = kurallar.find((x) => x.eslesir(String(url), opts));
    if (!k) throw new Error('beklenmeyen istek: ' + (opts.method || 'GET') + ' ' + url);
    const y = await k.yanit(String(url), opts);
    return new Response(typeof y.govde === 'string' ? y.govde : JSON.stringify(y.govde ?? {}), { status: y.durum || 200 });
  };
  f.cagrilar = cagrilar;
  return f;
}
export const govdeJson = (opts) => { try { return JSON.parse(opts.body); } catch (e) { return null; } };
export const govdeForm = (opts) => Object.fromEntries(new URLSearchParams(opts.body || ''));
export const baslik = (opts, ad) => { const h = opts.headers || {}; const k = Object.keys(h).find((x) => x.toLowerCase() === ad.toLowerCase()); return k ? h[k] : undefined; };
export const sorgu = (o) => new URLSearchParams(o);
export const yontem = (opts) => (opts.method || 'GET').toUpperCase();
// Adaptör sözleşmesinin ortak denetimi
export function sozlesme(assert, S, kod) {
  assert.equal(S.kod, kod);
  assert.equal(S.kv, 'odeme:saglayici:' + kod); // katmanın tek KV biçimi
  for (const f of ['baslat', 'sonuc', 'sorgu', 'iptal', 'iade', 'test']) assert.equal(typeof S[f], 'function', f);
  assert.ok(['form', 'iframe', 'yonlendir'].includes(S.akis));
  assert.equal(S.kartAlani, false, 'kart verisi sunucumuza gelmez: barındırılan sayfa');
  assert.ok(Array.isArray(S.alanlar) && S.alanlar.some((z) => z.gizli), 'en az bir gizli alan');
  assert.ok(typeof S.aciklama === 'string' && S.aciklama.length > 10);
  const notlar = S.panelNotu({ donus: 'https://site.test/odeme/sonuc', tahsilat: 'https://site.test/tahsilat/sonuc', bildirim: S.bildirimUrl ? 'https://site.test/odeme/bildirim/' + kod : null });
  assert.ok(Array.isArray(notlar) && notlar.length >= 2);
}
