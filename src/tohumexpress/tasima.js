// Sunucu taşıma: Durable Object verisinin (canlı takip sayaçları, sipariş sayacı) ve görsel deposu listesinin
// tek seferlik dışa aktarımı (sunucu/calisma/aktar.mjs). Kalıcı bir gizli anahtar yoktur: aktarım betiği
// Cloudflare API'siyle KV'ye 1 saat geçerli rastgele bir anahtar ("tasima:anahtar") yazar, istek bu anahtarla gelir.
// Anahtar yoksa ya da tutmuyorsa yol yokmuş gibi 404 döner.
function esit(a, b) { if (a.length !== b.length) return false; let f = 0; for (let i = 0; i < a.length; i++) f |= a.charCodeAt(i) ^ b.charCodeAt(i); return f === 0; }
export async function tasimaDisa(req, env, url) {
  const yok = () => new Response(null, { status: 404 });
  if (req.method !== 'GET' || !env.SIPARIS) return yok();
  const a = req.headers.get('x-tasima') || '';
  if (a.length < 32) return yok();
  const k = await env.SIPARIS.get('tasima:anahtar');
  if (!k || k.length < 32 || !esit(a, k)) return yok();
  const ne = url.searchParams.get('ne');
  let r = null;
  if (ne === 'canli' && env.CANLI) r = await env.CANLI.get(env.CANLI.idFromName('tohumexpress')).fetch('https://canli/disa');
  if (ne === 'gorsel' && env.GORSEL) r = await env.GORSEL.get(env.GORSEL.idFromName('gorsel')).fetch('https://gorsel/liste');
  if (!r) return yok();
  return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
