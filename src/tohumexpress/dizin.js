// KV dizinleri: "liste" anahtarına oku-ekle-yaz yerine her kayıt için ayrı dizin anahtarı (eşzamanlı yazmada kayıp olmaz).
// Anahtar: <önek><ters zaman 16 hane>:<kimlik> → önek ile listelenince en yeni önce gelir. Değer boş (ya da kayıt JSON'u, dizinDeger).
// Geçiş: eski "liste" dizisi bir kez yeni anahtarlara aktarılır (aynı kayıt aynı anahtarı ürettiği için tekrar çalışması zararsız).
export const ters = (t) => String(Math.max(0, 9e15 - (Date.parse(t) || Date.now()))).padStart(16, '0');
const kimlikAl = (on, ad) => { const s = ad.slice(on.length), i = s.indexOf(':'); return i < 0 ? s : s.slice(i + 1); };

export async function dizinEkle(env, on, id, t, deger = '') { await env.SIPARIS.put(on + ters(t) + ':' + id, deger); }

// En yeni önce kimlikler (sinir kadar)
export async function dizinIdler(env, on, sinir = 400) {
  const out = []; let cursor;
  do { const r = await env.SIPARIS.list({ prefix: on, limit: Math.min(1000, Math.max(1, sinir - out.length)), cursor });
    for (const k of r.keys) out.push(kimlikAl(on, k.name)); cursor = r.list_complete ? null : r.cursor; } while (cursor && out.length < sinir);
  return out;
}
// Kimliğin dizin anahtarını bul (silme/güncelleme)
export async function dizinAnahtar(env, on, id) {
  let cursor; do { const r = await env.SIPARIS.list({ prefix: on, cursor }); for (const k of r.keys) if (kimlikAl(on, k.name) === String(id)) return k.name; cursor = r.list_complete ? null : r.cursor; } while (cursor);
  return null;
}
export async function dizinSil(env, on, id) { const k = await dizinAnahtar(env, on, id); if (k) await env.SIPARIS.delete(k); }

// Eski dizi → yeni anahtarlar (bir kez). zaman(id) kaydın zamanını döndürür (bulunamazsa sıra korunur).
export async function dizinGecis(env, on, eskiAnahtar, zaman) {
  const bayrak = 'dizin-v2:' + on; if (await env.SIPARIS.get(bayrak)) return 0;
  const L = (await env.SIPARIS.get(eskiAnahtar, 'json')) || []; let n = 0, yedek = Date.now() - 1000;
  for (const id of L) { let t = null; try { t = await zaman(id); } catch (e) {} await dizinEkle(env, on, typeof id === 'object' ? id.id : id, t || new Date(yedek -= 1000).toISOString()); n++; }
  await env.SIPARIS.put(bayrak, new Date().toISOString()); return n;
}
