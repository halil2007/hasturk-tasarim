// Node testleri için: Cloudflare'e özgü "cloudflare:sockets" modülünü boş bir taslakla değiştirir.
export async function resolve(belirtec, baglam, sonraki) {
  if (belirtec === 'cloudflare:sockets') return { url: 'data:text/javascript,export const connect=()=>{throw new Error("test: soket yok")}', shortCircuit: true };
  return sonraki(belirtec, baglam);
}
