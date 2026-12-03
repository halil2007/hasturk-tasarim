// Plan dosyasındaki ürünlerin stok adedini yazar (sitenin satış kanalının ilk deposu); fiyat, açıklama, görsel gibi başka hiçbir alana dokunmaz.
// Plan: { urunler: [{ site: "hasturk"|"tarim", slug, ad, stok }] }  (tek varyantlı ürünler için; çok varyantlıda her varyanta aynı adet yazılır)
// APPLY=1 değilse kuru çalıştırmadır. Ortam: IKAS_STORE, IKAS_CLIENT_ID, IKAS_CLIENT_SECRET, PLAN, SITE, APPLY
import { readFile, appendFile } from 'node:fs/promises';
const env = process.env;
const API = 'https://api.myikas.com/api/v1/admin/graphql';
const out = [];
const log = (s) => { out.push(s); console.log(s); };
async function summary() { if (env.GITHUB_STEP_SUMMARY) await appendFile(env.GITHUB_STEP_SUMMARY, '```\n' + out.join('\n') + '\n```\n'); }
const die = async (msg) => { log('HATA: ' + msg); await summary(); process.exit(1); };

const r0 = await fetch(`https://${env.IKAS_STORE}.myikas.com/api/admin/oauth/token`, {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.IKAS_CLIENT_ID, client_secret: env.IKAS_CLIENT_SECRET }),
});
if (!r0.ok) await die(`token alınamadı (${r0.status})`);
const TOK = (await r0.json()).access_token;
async function gql(query, variables = {}) {
  for (let deneme = 0; ; deneme++) {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOK }, body: JSON.stringify({ query, variables }) });
    if (r.status === 429 && deneme < 5) { await new Promise((s) => setTimeout(s, 2000 * (deneme + 1))); continue; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.errors) throw new Error(`HTTP ${r.status}: ${JSON.stringify(j.errors || j).slice(0, 600)}`);
    return j.data;
  }
}
const listOf = (d, k) => (Array.isArray(d[k]) ? d[k] : (d[k] && d[k].data) || []);
const hepsi = [];
for (let page = 1; page < 60; page++) {
  const d = (await gql(`query($page: Int!) { listProduct(pagination: { page: $page, limit: 100 }) { hasNext data { id name metaData { slug } } } }`, { page })).listProduct;
  hepsi.push(...d.data); if (!d.hasNext || !d.data.length) break;
}
const bySlug = new Map(hepsi.map((p) => [p.metaData && p.metaData.slug, p]));
const plan = JSON.parse(await readFile(env.PLAN, 'utf8')).urunler.filter((u) => !env.SITE || u.site === env.SITE);
const apply = env.APPLY === '1';
log(`${env.IKAS_STORE}: ${hepsi.length} ürün · plan ${plan.length} · ${apply ? 'UYGULA' : 'deneme'}`);
const oku = async (id) => listOf(await gql(`query($id: StringFilterInput) { listProduct(id: $id) { data { id name variants { id stocks { stockCount stockLocationId } } } } }`, { id: { eq: id } }), 'listProduct')[0];
const topla = (p) => p.variants.map((v) => (v.stocks || []).reduce((a, x) => a + (x.stockCount || 0), 0));
let DEPO = null, tamam = 0; const hatalar = [];
for (const u of plan) {
  const k = bySlug.get(u.slug);
  if (!k) { log(`- BULUNAMADI: ${u.ad} (${u.slug})`); hatalar.push(u.ad); continue; }
  try {
    const hedef = Math.max(0, Math.floor(Number(u.stok)));
    if (!Number.isFinite(hedef)) throw new Error('stok geçersiz');
    const once = await oku(k.id);
    const simdi = topla(once);
    if (simdi.every((x) => x === hedef)) { log(`= AYNI: ${once.name} (stok ${simdi.join('/')})`); continue; }
    log(`~ ${once.name}: stok ${simdi.join('/')} → ${once.variants.map(() => hedef).join('/')}`);
    if (!apply) { tamam++; continue; }
    if (!DEPO) {
      const kl = (await gql('{ listSalesChannel { id type stockLocations { id } } }')).listSalesChannel || [];
      const ch = kl.find((c) => c.type === 'STOREFRONT');
      DEPO = ch && ch.stockLocations && ch.stockLocations[0] && ch.stockLocations[0].id;
      if (!DEPO) throw new Error('satış kanalının deposu bulunamadı');
    }
    const st = once.variants.map((v) => ({ productId: once.id, variantId: v.id, stockLocationId: DEPO, stockCount: hedef }));
    await gql('mutation($input: SaveStockLocationsInput!) { saveProductStockLocations(input: $input) }', { input: { productStockLocationInputs: st } });
    const sonra = topla(await oku(k.id));
    if (!sonra.every((x) => x === hedef)) throw new Error(`stok yazıldıktan sonra farklı okundu: ${sonra.join('/')}`);
    log(`✓ ${once.name}: stok ${sonra.join('/')}`);
    tamam++;
  } catch (e) { hatalar.push(u.ad); log(`! HATA: ${u.ad}: ${e.message.slice(0, 400)}`); break; }
}
log(`Sonuç: ${tamam} ürün ${apply ? 'güncellendi' : 'güncellenecek'}, ${hatalar.length} hata`);
await summary();
process.exit(hatalar.length ? 1 : 0);
