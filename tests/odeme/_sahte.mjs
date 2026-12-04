// Testler için sahte fetch: her istek kaydedilir, yanıt verilen işleyiciden gelir.
// isleyici(url, secenek, govdeNesne) → { durum, govde } (govde nesneyse JSON'a çevrilir)
export function sahteFetch(isleyici) {
  const istekler = [];
  const f = async (url, secenek = {}) => {
    const govdeMetin = typeof secenek.body === 'string' ? secenek.body : '';
    let govdeNesne = null;
    if (typeof FormData !== 'undefined' && secenek.body instanceof FormData) govdeNesne = Object.fromEntries(secenek.body.entries()); // multipart/form-data
    else { try { govdeNesne = JSON.parse(govdeMetin); } catch (e) { govdeNesne = Object.fromEntries(new URLSearchParams(govdeMetin)); } }
    const kayit = { url: String(url), yontem: secenek.method || 'GET', basliklar: secenek.headers || {}, govdeMetin, govde: govdeNesne };
    istekler.push(kayit);
    const y = (await isleyici(kayit)) || { durum: 404, govde: '' };
    const metin = typeof y.govde === 'string' ? y.govde : JSON.stringify(y.govde);
    return { status: y.durum || 200, text: async () => metin };
  };
  return { fetch: f, istekler };
}
export const ctxOlustur = (isleyici) => { const s = sahteFetch(isleyici); return { ctx: { fetch: s.fetch }, istekler: s.istekler }; };
