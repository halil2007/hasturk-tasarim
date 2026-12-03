// Yalnız OKUR: verilen ürün adreslerinin (slug) satış kanalı durumunu, varyant/stok ayarını ve kategorilerini, sitede görünen bir referans ürünle yan yana yazar.
// Ortam: IKAS_STORE, IKAS_CLIENT_ID, IKAS_CLIENT_SECRET, SLUGLAR (virgüllü), REFERANS (slug)
import { appendFile } from 'node:fs/promises';
const env = process.env;
const API = 'https://api.myikas.com/api/v1/admin/graphql';
const out = [];
const log = (s) => { out.push(s); console.log(s); };
async function summary() { if (env.GITHUB_STEP_SUMMARY) await appendFile(env.GITHUB_STEP_SUMMARY, '```\n' + out.join('\n') + '\n```\n'); }
const r0 = await fetch(`https://${env.IKAS_STORE}.myikas.com/api/admin/oauth/token`, {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.IKAS_CLIENT_ID, client_secret: env.IKAS_CLIENT_SECRET }),
});
if (!r0.ok) { log('token alınamadı ' + r0.status); await summary(); process.exit(1); }
const TOK = (await r0.json()).access_token;
async function gql(query, variables = {}) {
  const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOK }, body: JSON.stringify({ query, variables }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.errors) throw new Error(`HTTP ${r.status}: ${JSON.stringify(j.errors || j).slice(0, 400)}`);
  return j.data;
}
const listOf = (d, k) => (Array.isArray(d[k]) ? d[k] : (d[k] && d[k].data) || []);
log(`Mağaza: ${env.IKAS_STORE}`);
for (const q of ['{ listSalesChannel { id name type status } }', '{ listSalesChannel { id name type } }']) {
  try { log('Satış kanalları: ' + JSON.stringify(listOf(await gql(q), 'listSalesChannel'))); break; } catch (e) { log('not: ' + e.message.slice(0, 120)); }
}
const hepsi = [];
for (let page = 1; page < 60; page++) {
  const d = (await gql(`query($page: Int!) { listProduct(pagination: { page: $page, limit: 100 }) { hasNext data { id name metaData { slug } } } }`, { page })).listProduct;
  hepsi.push(...d.data); if (!d.hasNext || !d.data.length) break;
}
const by = new Map(hepsi.map((p) => [p.metaData && p.metaData.slug, p]));
const ALAN = `id name type deleted createdAt updatedAt releaseDate brandId tagIds weight maxQuantityPerCart categoryIds salesChannelIds hiddenSalesChannelIds
  salesChannels { id status minQuantityPerCart maxQuantityPerCart }
  metaData { slug pageTitle description } description
  variants { id sku isActive sellIfOutOfStock stocks { stockCount stockLocationId } prices { sellPrice currency priceListId } images { imageId isMain order } }`;
const goster = async (slug, etiket) => {
  const k = by.get(slug);
  if (!k) { log(`- ${etiket} BULUNAMADI: ${slug}`); return; }
  let p;
  try { p = listOf(await gql(`query($id: StringFilterInput) { listProduct(id: $id) { data { ${ALAN} } } }`, { id: { eq: k.id } }), 'listProduct')[0]; }
  catch (e) { log('not: tam sorgu başarısız, yalın deneniyor: ' + e.message.slice(0, 200)); p = listOf(await gql(`query($id: StringFilterInput) { listProduct(id: $id) { data { id name categoryIds salesChannelIds salesChannels { id status } variants { id sku isActive sellIfOutOfStock stocks { stockCount } } } } }`, { id: { eq: k.id } }), 'listProduct')[0]; }
  log(`\n== ${etiket}: ${p.name} (/${slug})\n` + JSON.stringify(p, null, 1).slice(0, 3500));
  log('META|' + slug + '|' + JSON.stringify({ t: p.metaData && p.metaData.pageTitle, d: p.metaData && p.metaData.description, a: String(p.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 400), n: String(p.description || '').length }));
  log('OZET|' + etiket.split(' ')[0] + '|' + slug + '|' + p.name + '|' + (p.variants || []).map((v) => `${v.sku || '-'}:stok ${(v.stocks || []).reduce((a, x) => a + (x.stockCount || 0), 0)}:fiyat ${((v.prices || [])[0] || {}).sellPrice}:görsel ${(v.images || []).length}`).join(' ; '));
};
await goster(env.REFERANS, 'REFERANS (sitede görünen)');
for (const s of String(env.SLUGLAR || '').split(',').map((x) => x.trim()).filter(Boolean)) await goster(s, 'YENİ');
await summary();
