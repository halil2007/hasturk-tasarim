// yardimci.js'de olmayan, birkaç adaptörün ortak kullandığı şifreleme araçları.
// yardimci.js'ye dokunulmadı (birleştirmede ortak dosya aynen kalsın diye); bu dosya yalnız Web Crypto kullanır, Worker'da çalışır.
const kod = new TextEncoder();
const hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
export const b64 = (b) => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
export const b64Coz = (s) => Uint8Array.from(atob(String(s)), (c) => c.charCodeAt(0));

export const sha1Hex = async (metin) => hex(await crypto.subtle.digest('SHA-1', kod.encode(String(metin))));
export const sha256Hex = async (metin) => hex(await crypto.subtle.digest('SHA-256', kod.encode(String(metin))));
export const sha256B64 = async (metin) => b64(await crypto.subtle.digest('SHA-256', kod.encode(String(metin))));
export const sha512B64 = async (metin) => b64(await crypto.subtle.digest('SHA-512', kod.encode(String(metin))));

// AES-256-CBC (PKCS#7), anahtar ve IV bayt dizisi; çıktı base64.
export async function aesCbcSifrele(anahtar, iv, metin) {
  const k = await crypto.subtle.importKey('raw', anahtar, { name: 'AES-CBC' }, false, ['encrypt']);
  return b64(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, k, kod.encode(String(metin))));
}
export async function aesCbcCoz(anahtar, iv, sifreliB64) {
  const k = await crypto.subtle.importKey('raw', anahtar, { name: 'AES-CBC' }, false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, k, b64Coz(sifreliB64)));
}
export const metinBayt = (s) => kod.encode(String(s));
