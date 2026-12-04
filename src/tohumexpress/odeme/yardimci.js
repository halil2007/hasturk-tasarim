// Ödeme katmanı: sağlayıcıların ortak kullandığı küçük yardımcılar (şifreleme, biçimlendirme, HTTP).
// Yalnız Web Crypto ve fetch kullanılır; Cloudflare Worker'da ve Node 20+ testlerinde aynı çalışır.
// Kimlik bilgisi (şifre, anahtar) hiçbir yardımcıda loga yazılmaz.

const kod = new TextEncoder();
const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const b64 = (b) => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

export async function hmac(algo, anahtar, metin) {
  const k = await crypto.subtle.importKey('raw', kod.encode(String(anahtar)), { name: 'HMAC', hash: algo }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, kod.encode(String(metin)));
}
export const hmacSha256B64 = async (anahtar, metin) => b64(await hmac('SHA-256', anahtar, metin));
export const hmacSha256Hex = async (anahtar, metin) => hex(await hmac('SHA-256', anahtar, metin));
export const sha1B64 = async (metin) => b64(await crypto.subtle.digest('SHA-1', kod.encode(String(metin))));
export const sha512Hex = async (metin) => hex(await crypto.subtle.digest('SHA-512', kod.encode(String(metin))));
export const base64Utf8 = (metin) => b64(kod.encode(String(metin)));

// Sabit zamanlı karşılaştırma (imza doğrulama)
export const esitMi = (a, b) => { a = String(a ?? ''); b = String(b ?? ''); if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

export const yuvarla = (n) => Math.round((+n || 0) * 100) / 100;
export const tutarStr = (n) => yuvarla(n).toFixed(2); // "12.50"
export const kurus = (n) => String(Math.round((+n || 0) * 100)); // "1250"
export const tutarEsit = (a, b) => Math.abs((+a || 0) - (+b || 0)) < 0.01;
export const temiz = (x) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim();
export const xmlEsc = (x) => String(x ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// Banka yanıtı XML ya da "Alan=Değer;;" biçiminde olabilir
export const xmlAl = (x, ad) => { const m = String(x).match(new RegExp('<' + ad + '>([\\s\\S]*?)</' + ad + '>')) || String(x).match(new RegExp('(?:^|;;)\\s*' + ad + '=([^;]*)')); return m ? m[1].trim() : ''; };

// Sağlayıcıya sunucudan istek. ctx.fetch testlerde sahte fetch ile değiştirilir. Zaman aşımı 20 sn.
export async function istek(ctx, url, secenek = {}) {
  const f = (ctx && ctx.fetch) || fetch;
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null, z = ac ? setTimeout(() => ac.abort(), 20000) : null;
  try { const r = await f(url, { ...secenek, ...(ac ? { signal: ac.signal } : {}) }); const metin = await r.text(); return { durum: r.status, metin }; }
  finally { if (z) clearTimeout(z); }
}
export async function formPost(ctx, url, alanlar, basliklar = {}) {
  const g = new URLSearchParams(); for (const [k, v] of Object.entries(alanlar)) if (v !== undefined && v !== null) g.append(k, String(v));
  return istek(ctx, url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...basliklar }, body: g.toString() });
}
export const jsonOku = (t) => { try { return JSON.parse(t); } catch (e) { return null; } };

// Ad soyadı ikiye böler (sağlayıcılar ad ve soyadı ayrı ister)
export const adSoyad = (s) => { const p = String(s || '').trim().split(/\s+/).filter(Boolean); if (!p.length) return ['Müşteri', 'Müşteri']; if (p.length === 1) return [p[0], p[0]]; const soy = p.pop(); return [p.join(' '), soy]; };
// +90 ile 10 haneli GSM
export const gsm = (t) => { const d = String(t || '').replace(/\D/g, '').slice(-10); return d.length === 10 ? '+90' + d : ''; };
