// Kimlik doğrulama: PBKDF2 şifre özeti, oturum (bayi ve yönetici ayrı çerez), giriş kilidi, CSRF, hız sınırı, gizli ayar şifreleme.
import { b64, b64Coz, rastgele, esitMi, temiz, istemciIp } from './yardimci.js';

const kod = new TextEncoder();
const TUR = 100000;
export const OTURUM_SURE = 12 * 3600; // saniye
const HAREKETSIZ = { b: 4 * 3600e3, y: 60 * 60e3, t: 4 * 3600e3 }; // bayi ve tedarikçi 4 saat, yönetici 1 saat hareketsizlikte düşer
export const CEREZ = { b: '__Host-hb_b', y: '__Host-hb_y', t: '__Host-hb_t' };
const KAYIT = { b: 'bayi:', y: 'yonetici:', t: 'tedarikci:' };

export async function sifreOzet(sifre, tuz = null, tur = TUR) {
  tuz = tuz || b64(crypto.getRandomValues(new Uint8Array(16)));
  const k = await crypto.subtle.importKey('raw', kod.encode(String(sifre)), 'PBKDF2', false, ['deriveBits']);
  const bit = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64Coz(tuz), iterations: tur }, k, 256);
  return { tuz, tur, ozet: b64(bit) };
}
export async function sifreDogru(sifre, kayit) {
  if (!kayit || !kayit.ozet) { await sifreOzet(sifre); return false; }
  const x = await sifreOzet(sifre, kayit.tuz, kayit.tur || TUR);
  return esitMi(x.ozet, kayit.ozet);
}
export const sifreKurali = (s) => (String(s || '').length >= 8 && /[a-zçğıöşü]/i.test(s) && /\d/.test(s) ? null : 'Şifre en az 8 karakter olmalı; harf ve rakam içermeli.');

// Giriş kilidi: hesap ve IP başına 15 dakikada 6 hatalı deneme
export async function girisKilitli(env, ad, ip) { for (const k of ['kilit:e:' + ad, 'kilit:ip:' + ip]) if ((+(await env.BAYI.get(k)) || 0) >= 6) return true; return false; }
export async function girisHatali(env, ad, ip) { for (const k of ['kilit:e:' + ad, 'kilit:ip:' + ip]) { const n = +(await env.BAYI.get(k)) || 0; await env.BAYI.put(k, String(n + 1), { expirationTtl: 900 }).catch(() => {}); } } // selde aynı anahtara saniyede birden çok yazım KV'de hata verir: istek 500'e düşmesin
export const girisTemizle = (env, ad) => env.BAYI.delete('kilit:e:' + ad);

// Hız sınırı: IP başına dakikada n istek
// Sel koruması: aynı dakikada bu sunucu örneğinde n'i aşan istek KV'ye hiç inmeden reddedilir (selde istek başına KV yazımı
// kotayı ve 1 yazma/sn/anahtar sınırını tüketmesin). Ödeme dönüşü ve banka bildirimi (donus, bildirim) bu önkontrolün dışında.
// Sayaçlar KV bağı başına tutulur (aynı KV deposuna giden istekler).
const HIZ_BELLEK = new WeakMap(), HIZ_MUAF = new Set(['donus', 'bildirim', 'odeme']);
export async function hizSiniri(env, req, ad, n) {
  const dk = Math.floor(Date.now() / 60000), k = 'hiz:' + ad + ':' + istemciIp(req) + ':' + dk;
  if (!HIZ_MUAF.has(ad) && env.BAYI && typeof env.BAYI === 'object') { let M = HIZ_BELLEK.get(env.BAYI); if (!M) HIZ_BELLEK.set(env.BAYI, (M = new Map())); const b = (M.get(k) || 0) + 1; if (M.size > 20000) M.clear(); M.set(k, b); if (b > n) return true; }
  const s = +(await env.BAYI.get(k)) || 0;
  if (s >= n) return true; await env.BAYI.put(k, String(s + 1), { expirationTtl: 120 }).catch(() => {}); return false;
}

// Oturum: tip 'b' (bayi), 'y' (yönetici) ya da 't' (tedarikçi)
export async function oturumAc(env, tip, kul, req) {
  const tok = rastgele(32), csrf = rastgele(16), t = Date.now();
  await env.BAYI.put('oturum:' + tok, JSON.stringify({ tip, k: kul.id, csrf, t, son: t, ip: istemciIp(req), ua: temiz(req.headers.get('User-Agent'), 160), surum: kul.oturum_surum || 0 }), { expirationTtl: OTURUM_SURE });
  return { tok, csrf };
}
export const cerezYaz = (tip, tok, sure = OTURUM_SURE) => `${CEREZ[tip]}=${tok}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${sure}`;
const cerezOku = (req, tip) => { const m = (req.headers.get('Cookie') || '').match(new RegExp('(?:^|;\\s*)' + CEREZ[tip] + '=([a-f0-9]{64})')); return m ? m[1] : ''; };

// Oturum ve kayıt (bayi ya da yönetici); kayıt pasifse, oturum sürümü değiştiyse ya da hareketsizse null
export async function oturumOku(env, req, tip) {
  const tok = cerezOku(req, tip); if (!tok) return null;
  const o = await env.BAYI.get('oturum:' + tok, 'json'); if (!o || o.tip !== tip) return null;
  if (Date.now() - (o.son || o.t) > HAREKETSIZ[tip]) { await env.BAYI.delete('oturum:' + tok); return null; }
  const kul = await env.BAYI.get(KAYIT[tip] + o.k, 'json');
  if (!kul || kul.aktif === false || (kul.oturum_surum || 0) !== (o.surum || 0)) { await env.BAYI.delete('oturum:' + tok); return null; }
  if (Date.now() - (o.son || 0) > 60000) { o.son = Date.now(); const kalan = Math.max(60, Math.floor((o.t + OTURUM_SURE * 1000 - Date.now()) / 1000)); await env.BAYI.put('oturum:' + tok, JSON.stringify(o), { expirationTtl: kalan }); }
  return { tok, oturum: o, kul };
}
export async function oturumKapat(env, req, tip) { const tok = cerezOku(req, tip); if (tok) await env.BAYI.delete('oturum:' + tok); }

// CSRF: SameSite=Strict çerez + değiştiren isteklerde oturuma bağlı başlık + aynı köken
export function csrfGecerli(req, s) {
  if (['GET', 'HEAD'].includes(req.method)) return true;
  const kok = req.headers.get('Origin'); if (kok && kok !== new URL(req.url).origin) return false;
  return esitMi(req.headers.get('X-CSRF') || '', s.oturum.csrf);
}

// Gizli ayarlar (SMS şifresi vb.) AES-GCM ile saklanır; anahtar ilk kullanımda üretilir ve KV'de durur
async function anahtar(env) {
  let a = await env.BAYI.get('sistem:anahtar');
  if (!a) { a = b64(crypto.getRandomValues(new Uint8Array(32))); await env.BAYI.put('sistem:anahtar', a); }
  return crypto.subtle.importKey('raw', b64Coz(a), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function sifrele(env, metin) { const iv = crypto.getRandomValues(new Uint8Array(12)); const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await anahtar(env), kod.encode(String(metin))); return b64(iv) + '.' + b64(c); }
export async function sifreCoz(env, s) { try { const [iv, c] = String(s || '').split('.'); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64Coz(iv) }, await anahtar(env), b64Coz(c))); } catch (e) { return ''; } }
