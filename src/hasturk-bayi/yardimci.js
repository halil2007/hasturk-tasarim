// HasTürk Tahsilat: ortak yardımcılar (kripto, biçim, yanıt). Kart verisi hiçbir yardımcıda saklanmaz ya da günlüğe yazılmaz.
const kod = new TextEncoder();

export const b64 = (u) => { u = new Uint8Array(u); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
export const b64Coz = (s) => Uint8Array.from(atob(String(s || '')), (c) => c.charCodeAt(0));
export const b64url = (x) => b64(typeof x === 'string' ? kod.encode(x) : x).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const b64urlCoz = (s) => { s = String(s || '').trim().replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return b64Coz(s); };
export const hex = (u) => Array.from(new Uint8Array(u), (b) => b.toString(16).padStart(2, '0')).join('');
export const base64Utf8 = (m) => b64(kod.encode(String(m)));

export async function hmac(algo, anahtar, metin) {
  const k = await crypto.subtle.importKey('raw', typeof anahtar === 'string' ? kod.encode(anahtar) : anahtar, { name: 'HMAC', hash: algo }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, kod.encode(String(metin))));
}
export const hmacB64 = async (algo, a, m) => b64(await hmac(algo, a, m));
export const hmacHex = async (algo, a, m) => hex(await hmac(algo, a, m));
export const ozet = async (algo, m) => new Uint8Array(await crypto.subtle.digest(algo, kod.encode(String(m))));
export const sha1B64 = async (m) => b64(await ozet('SHA-1', m));
export const sha512Hex = async (m) => hex(await ozet('SHA-512', m));
export const rastgele = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));

// Sabit zamanlı karşılaştırma
export const esitMi = (a, b) => { a = String(a ?? ''); b = String(b ?? ''); if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };

export const yuvarla = (n) => Math.round((+n || 0) * 100) / 100;
export const tutarStr = (n) => yuvarla(n).toFixed(2);
export const kurus = (n) => String(Math.round((+n || 0) * 100));
export const tutarEsit = (a, b) => Math.abs((+a || 0) - (+b || 0)) < 0.01;
export const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
export const temiz = (x, n = 300) => String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n);
export const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const jsonGom = (x) => JSON.stringify(x).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
export const xmlEsc = (x) => String(x ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export const xmlAl = (x, ad) => { const m = String(x).match(new RegExp('<' + ad + '>([\\s\\S]*?)</' + ad + '>')) || String(x).match(new RegExp('(?:^|;;)\\s*' + ad + '=([^;]*)')); return m ? m[1].trim() : ''; };
export const jsonOku = (t) => { try { return JSON.parse(t); } catch (e) { return null; } };
export const telNo = (x) => { let d = String(x || '').replace(/\D/g, ''); if (d.startsWith('90') && d.length === 12) d = d.slice(2); if (d.startsWith('0') && d.length === 11) d = d.slice(1); return /^5\d{9}$/.test(d) ? d : ''; };
export const epostaMi = (x) => /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[a-z]{2,}$/i.test(String(x || ''));
export const adSoyad = (s) => { const p = String(s || '').trim().split(/\s+/).filter(Boolean); if (!p.length) return ['Müşteri', 'Müşteri']; if (p.length === 1) return [p[0], p[0]]; const soy = p.pop(); return [p.join(' '), soy]; };
// Kart numarasına benzeyen her şey maskelenir (sağlayıcı hata metinleri dahil)
export const kartsiz = (m, n = 300) => String(m == null ? '' : m).replace(/\d[\d \-]{10,}\d/g, '••••').slice(0, n);
export const maske = (no) => { const d = String(no || '').replace(/\D/g, ''); return d.length >= 12 ? d.slice(0, 6) + '******' + d.slice(-4) : ''; };
export function luhn(n) { n = String(n || '').replace(/\D/g, ''); if (n.length < 13 || n.length > 19) return false; let t = 0, c = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (c) { d *= 2; if (d > 9) d -= 9; } t += d; c = !c; } return t % 10 === 0; }
export const kartSema = (no) => { const d = String(no || ''); if (/^4/.test(d)) return 'Visa'; if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard'; if (/^9792/.test(d) || /^65/.test(d)) return 'Troy'; if (/^3[47]/.test(d)) return 'American Express'; return ''; };

// Zamana göre ters sıralı kimlik: KV listesi yeniden eskiye döner
export const tersZaman = (t = Date.now()) => (9e12 - t).toString(36).padStart(9, '0');
export const yeniId = (t = Date.now()) => tersZaman(t) + rastgele(3);
export const idZaman = (id) => 9e12 - parseInt(String(id).slice(0, 9), 36);
export const trTarih = (t) => { try { return new Date(t).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }); } catch (e) { return String(t); } };
export const trGun = (t) => new Date(new Date(t).getTime() + 3 * 3600e3).toISOString().slice(0, 10); // Türkiye günü (UTC+3, yaz saati yok)

export const GUVENLIK_BASLIKLARI = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin', 'Cache-Control': 'no-store',
};
export const json = (v, durum = 200, ek = {}) => new Response(JSON.stringify(v), { status: durum, headers: { 'Content-Type': 'application/json; charset=utf-8', ...GUVENLIK_BASLIKLARI, ...ek } });
export const hata = (m, durum = 400) => json({ hata: m }, durum);
export const html = (govde, durum = 200, ek = {}) => new Response(govde, { status: durum, headers: { 'Content-Type': 'text/html; charset=utf-8', ...GUVENLIK_BASLIKLARI, ...ek } });
export const nonce = () => b64(crypto.getRandomValues(new Uint8Array(16)));
// Sayfa CSP'si: yalnız bu nonce'lu satır içi betikler; form gönderimi yalnız izinli ödeme sunucularına
export const csp = (n, formlar = [], bot = false) => ["default-src 'self'", "img-src 'self' data:", "style-src 'self' 'unsafe-inline'", `script-src 'self' 'nonce-${n}'${bot ? ' https://challenges.cloudflare.com' : ''}`, "connect-src 'self'" + (bot ? ' https://challenges.cloudflare.com' : ''), ...(bot ? ['frame-src https://challenges.cloudflare.com'] : []), "frame-ancestors 'none'", "base-uri 'none'", "object-src 'none'", 'form-action ' + ["'self'", ...formlar].join(' ')].join('; ');

export async function istek(url, secenek = {}, sure = 25000) {
  const ac = new AbortController(), z = setTimeout(() => ac.abort(), sure);
  try { const r = await fetch(url, { ...secenek, signal: ac.signal }); return { durum: r.status, metin: await r.text() }; } finally { clearTimeout(z); }
}
export const formPost = (url, alanlar, basliklar = {}) => istek(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...basliklar }, body: new URLSearchParams(Object.entries(alanlar).map(([k, v]) => [k, v == null ? '' : String(v)])).toString() });
export const istemciIp = (req) => (req.headers.get('CF-Connecting-IP') || req.headers.get('X-Real-IP') || (req.headers.get('X-Forwarded-For') || '').split(',')[0] || '').trim().slice(0, 45);
