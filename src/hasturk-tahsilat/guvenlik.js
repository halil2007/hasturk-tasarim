// Kimlik doğrulama: PBKDF2 şifre özeti, oturum, iki adımlı doğrulama (TOTP), giriş kilidi, CSRF, denetim kaydı.
import { b64, b64Coz, rastgele, esitMi, hmac, temiz, yeniId, istemciIp } from './yardimci.js';

const kod = new TextEncoder();
const TUR = 100000; // PBKDF2-SHA256 tur sayısı (Cloudflare Workers en çok 100.000 turu destekler)
export const OTURUM_SURE = 8 * 3600; // saniye; hareketsizlikte 30 dk sonra düşer
const HAREKETSIZ = 30 * 60 * 1000;
export const CEREZ = '__Host-ht_oturum';

export async function sifreOzet(sifre, tuz = null, tur = TUR) {
  tuz = tuz || b64(crypto.getRandomValues(new Uint8Array(16)));
  const k = await crypto.subtle.importKey('raw', kod.encode(String(sifre)), 'PBKDF2', false, ['deriveBits']);
  const bit = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64Coz(tuz), iterations: tur }, k, 256);
  return { tuz, tur, ozet: b64(bit) };
}
export async function sifreDogru(sifre, kayit) {
  if (!kayit || !kayit.ozet) { await sifreOzet(sifre); return false; } // zamanlama farkı olmasın
  const x = await sifreOzet(sifre, kayit.tuz, kayit.tur || TUR);
  return esitMi(x.ozet, kayit.ozet);
}
// Şifre kuralı: en az 8 karakter, harf ve rakam
export const sifreKurali = (s) => (String(s || '').length >= 8 && /[a-zçğıöşü]/i.test(s) && /\d/.test(s) ? null : 'Şifre en az 8 karakter olmalı; harf ve rakam içermeli.');

// ---- TOTP (RFC 6238, SHA-1, 30 sn, 6 hane) ----
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function b32Uret(n = 20) { const b = crypto.getRandomValues(new Uint8Array(n)); let bit = '', s = ''; for (const x of b) bit += x.toString(2).padStart(8, '0'); for (let i = 0; i + 5 <= bit.length; i += 5) s += B32[parseInt(bit.slice(i, i + 5), 2)]; return s; }
function b32Coz(s) { let bit = ''; for (const c of String(s).replace(/=+$/, '').toUpperCase()) { const v = B32.indexOf(c); if (v < 0) continue; bit += v.toString(2).padStart(5, '0'); } const o = []; for (let i = 0; i + 8 <= bit.length; i += 8) o.push(parseInt(bit.slice(i, i + 8), 2)); return new Uint8Array(o); }
async function totp(gizli, adim) {
  const m = new Uint8Array(8); let x = adim; for (let i = 7; i >= 0; i--) { m[i] = x & 0xff; x = Math.floor(x / 256); }
  const k = await crypto.subtle.importKey('raw', b32Coz(gizli), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, m)), o = h[19] & 0xf;
  return String((((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0');
}
// ±1 adım tolerans; aynı kod ikinci kez kabul edilmez (son kullanılan adım kaydedilir)
export async function totpDogrula(gizli, kodu, sonAdim = 0) {
  kodu = String(kodu || '').replace(/\D/g, ''); if (kodu.length !== 6 || !gizli) return 0;
  const simdi = Math.floor(Date.now() / 30000);
  for (const d of [0, -1, 1]) { const a = simdi + d; if (a <= sonAdim) continue; if (esitMi(await totp(gizli, a), kodu)) return a; }
  return 0;
}
export const totpUri = (gizli, eposta) => 'otpauth://totp/' + encodeURIComponent('HasTürk Tahsilat:' + eposta) + '?secret=' + gizli + '&issuer=' + encodeURIComponent('HasTürk Tahsilat') + '&digits=6&period=30';

// ---- Giriş kilidi: e-posta ve IP başına 15 dakikada 6 hatalı deneme ----
export async function girisKilitli(env, eposta, ip) {
  for (const k of ['kilit:e:' + eposta, 'kilit:ip:' + ip]) { const n = +(await env.TAHSILAT.get(k)) || 0; if (n >= 6) return true; }
  return false;
}
export async function girisHatali(env, eposta, ip) {
  for (const k of ['kilit:e:' + eposta, 'kilit:ip:' + ip]) { const n = +(await env.TAHSILAT.get(k)) || 0; await env.TAHSILAT.put(k, String(n + 1), { expirationTtl: 900 }).catch(() => {}); } // selde KV yazım hatası isteği 500'e düşürmesin
}
export async function girisTemizle(env, eposta) { await env.TAHSILAT.delete('kilit:e:' + eposta); }

// ---- Oturum ----
export async function oturumAc(env, kul, req) {
  const tok = rastgele(32), csrf = rastgele(16), simdi = Date.now();
  await env.TAHSILAT.put('oturum:' + tok, JSON.stringify({ k: kul.id, csrf, t: simdi, son: simdi, ip: istemciIp(req), ua: temiz(req.headers.get('User-Agent'), 160), surum: kul.oturum_surum || 0 }), { expirationTtl: OTURUM_SURE });
  return { tok, csrf };
}
export const cerezYaz = (tok, sure = OTURUM_SURE) => `${CEREZ}=${tok}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${sure}`;
export const cerezOku = (req) => { const m = (req.headers.get('Cookie') || '').match(new RegExp('(?:^|;\\s*)' + CEREZ.replace(/[$]/g, '\\$') + '=([a-f0-9]{64})')); return m ? m[1] : ''; };

// Oturumu ve kullanıcıyı döner; kullanıcı pasifse, oturum sürümü değiştiyse (şifre/yetki değişikliği) ya da hareketsizse null
export async function oturumOku(env, req) {
  const tok = cerezOku(req); if (!tok) return null;
  const o = await env.TAHSILAT.get('oturum:' + tok, 'json'); if (!o) return null;
  if (Date.now() - (o.son || o.t) > HAREKETSIZ) { await env.TAHSILAT.delete('oturum:' + tok); return null; }
  const kul = await env.TAHSILAT.get('kullanici:' + o.k, 'json');
  if (!kul || !kul.aktif || (kul.oturum_surum || 0) !== (o.surum || 0)) { await env.TAHSILAT.delete('oturum:' + tok); return null; }
  if (Date.now() - (o.son || 0) > 60000) { o.son = Date.now(); const kalan = Math.max(60, Math.floor((o.t + OTURUM_SURE * 1000 - Date.now()) / 1000)); await env.TAHSILAT.put('oturum:' + tok, JSON.stringify(o), { expirationTtl: kalan }); }
  return { tok, oturum: o, kul };
}
export async function oturumKapat(env, req) { const tok = cerezOku(req); if (tok) await env.TAHSILAT.delete('oturum:' + tok); }

// CSRF: çerez SameSite=Strict + değiştiren isteklerde oturuma bağlı başlık + aynı köken
export function csrfGecerli(req, s) {
  if (['GET', 'HEAD'].includes(req.method)) return true;
  const kok = req.headers.get('Origin'); if (kok && kok !== new URL(req.url).origin) return false;
  return esitMi(req.headers.get('X-CSRF') || '', s.oturum.csrf);
}

// ---- Denetim kaydı: kim, ne zaman, hangi IP'den, ne yaptı (silinemez; 3 yıl tutulur) ----
export async function denetim(env, req, kul, olay, detay = {}) {
  const id = yeniId(), k = { id, t: new Date().toISOString(), kul: kul ? kul.id : null, ad: kul ? kul.ad : 'Sistem', olay, ip: req ? istemciIp(req) : '', ...detay };
  try { await env.TAHSILAT.put('denetim:' + id, JSON.stringify(k), { expirationTtl: 3 * 365 * 86400, metadata: { t: k.t, kul: k.kul, olay, tid: detay.tahsilat || null } }); } catch (e) {}
  return k;
}
