// Perlit Market "Fideler" sayfası (https://perlitmarket.com/fideler) ile mağazamızdaki fide ürünlerini karşılaştırır (yalnız okur).
// Eşleştirme SKU ile yapılır (Perlit Market PF-0010 gibi; HG Fide HF-00NN, PF-00NN ile eşleşir). Fark türleri:
//   YENİ     : Perlit Market'te var, bizde yok (eklenecek)
//   KALKAN   : Bizde var, Perlit Market'te yok (stok 0 + satış kapalı yapılacak)
//   TÜKENDİ  : Perlit Market'te tükendi görünüyor (bizde de stok 0 + satış kapalı yapılacak; stok dönünce elle açılır)
//   FİYAT    : Eşleşen ürünün satış fiyatı farklı (Perlit Market fiyatına çekilecek)
// Not: zamanlı eşitleme artık Tohum Express Worker'ında (src/tohumexpress/fide-ikas.js); bu betik elle karşılaştırma içindir.
// Çıktı: GitHub özeti; PLAN_CIKTI verilirse urun-guncelle.mjs planı yazılır ({urunler:[{slug,ad,liste,satis}|{slug,ad,kapat:true}]}).
// Güvenlik: Perlit Market'ten 30'dan az ürün okunursa ya da 10'dan fazla ürün 'kalkan' görünürse plan yazılmaz (site hatası olabilir).
// Ortam: IKAS_STORE, IKAS_CLIENT_ID, IKAS_CLIENT_SECRET, PLAN_CIKTI
import { appendFile, writeFile } from 'node:fs/promises';

const env = process.env;
const SITE = 'https://perlitmarket.com';
const UA = { 'User-Agent': 'Mozilla/5.0 (HasTurkFideKarsilastir)' };
const out = [];
const log = (s) => { out.push(s); console.log(s); };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
async function summary() { if (env.GITHUB_STEP_SUMMARY) await appendFile(env.GITHUB_STEP_SUMMARY, '```\n' + out.join('\n') + '\n```\n'); }

// ---- Perlit Market ----
async function sayfa(yol) {
  for (let d = 0; d < 3; d++) {
    const r = await fetch(SITE + yol, { headers: UA, signal: AbortSignal.timeout(30000) });
    if (r.ok) return r.text();
    await bekle(2000 * (d + 1));
  }
  throw new Error('açılamadı ' + yol);
}
const kategoriHtml = await sayfa('/fideler');
const izgara = kategoriHtml.slice(kategoriHtml.indexOf('pmv-izgara'));
const kartlar = izgara.split('<li>').slice(1).map((l) => l.split('</li>')[0])
  .map((l) => ({ yol: (/href="(\/[^"]+)"/.exec(l) || [])[1], ad: ((/<b>([^<]+)<\/b>/.exec(l) || [])[1] || '').trim() }))
  .filter((k) => k.yol && !/^\/(pages|blog)/.test(k.yol));
const gorulen = new Set();
const pm = [];
for (const k of kartlar) {
  if (gorulen.has(k.yol)) continue; gorulen.add(k.yol);
  const h = await sayfa(k.yol);
  const ld = [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return null; } }).find((x) => x && x['@type'] === 'Product');
  if (!ld) { log(`! Ürün verisi okunamadı: ${k.yol}`); continue; }
  const o = (ld.offers || [])[0] || {};
  pm.push({ sku: ld.sku || '', slug: k.yol.slice(1), ad: ld.name, fiyat: Number(o.price), stokta: /InStock/.test(o.availability || ''), gorseller: ld.image || [] });
  await bekle(250);
}
log(`Perlit Market: ${pm.length} ürün (${pm.filter((x) => !x.stokta).length} tükendi görünüyor)`);
if (pm.length < 30) { log('HATA: Perlit Market sayfası eksik okundu (30 üründen az); hiçbir şey değiştirilmeyecek'); await summary(); process.exit(1); }

// ---- ikas ----
const API = 'https://api.myikas.com/api/v1/admin/graphql';
const r0 = await fetch(`https://${env.IKAS_STORE}.myikas.com/api/admin/oauth/token`, {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.IKAS_CLIENT_ID, client_secret: env.IKAS_CLIENT_SECRET }),
});
if (!r0.ok) { log(`HATA: token alınamadı (${r0.status})`); await summary(); process.exit(1); }
const TOK = (await r0.json()).access_token;
async function gql(query, variables = {}) {
  for (let d = 0; ; d++) {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOK }, body: JSON.stringify({ query, variables }) });
    if (r.status === 429 && d < 5) { await bekle(2000 * (d + 1)); continue; }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.errors) throw new Error(`HTTP ${r.status}: ${JSON.stringify(j.errors || j).slice(0, 500)}`);
    return j.data;
  }
}
const listOf = (d, k) => (Array.isArray(d[k]) ? d[k] : (d[k] && d[k].data) || []);
let cats;
try { cats = listOf(await gql('{ listCategory { id name parentId } }'), 'listCategory'); } catch { cats = listOf(await gql('{ listCategory { data { id name parentId } } }'), 'listCategory'); }
const fideKat = cats.find((c) => c.name === 'Fideler');
if (!fideKat) { log('HATA: "Fideler" kategorisi bulunamadı'); await summary(); process.exit(1); }
const kimlikler = new Set([fideKat.id, ...cats.filter((c) => c.parentId === fideKat.id).map((c) => c.id)]);
const hepsi = [];
for (let page = 1; page < 60; page++) {
  const d = (await gql(`query($page: Int!) { listProduct(pagination: { page: $page, limit: 100 }) { hasNext data { id name categoryIds metaData { slug } variants { id sku sellIfOutOfStock prices { sellPrice discountPrice } stocks { stockCount } } } } }`, { page })).listProduct;
  hepsi.push(...d.data); if (!d.hasNext || !d.data.length) break;
}
const bizim = hepsi.filter((p) => (p.categoryIds || []).some((c) => kimlikler.has(c))).map((p) => {
  const v = p.variants[0] || {};
  const fiyat = ((v.prices || [])[0] || {}).sellPrice;
  const stok = (v.stocks || []).reduce((t, s) => t + (s.stockCount || 0), 0);
  return { id: p.id, slug: p.metaData && p.metaData.slug, ad: p.name, sku: v.sku || '', fiyat, stok, satisAcik: v.sellIfOutOfStock !== false };
});
log(`${env.IKAS_STORE}: Fideler kategorisinde ${bizim.length} ürün · SKU'lu ${bizim.filter((x) => x.sku).length}`);

// ---- Karşılaştırma ----
// HG Fide ürünleri (HF-00NN) Perlit Market'teki PF-00NN'nin karşılığıdır: numarayla eşleşir, "kalkan" sayılmaz
const anah = (sku) => { const m = /^(PF|HF)-(\d+)$/.exec(String(sku || '').trim().toUpperCase()); return m ? 'PF-' + m[2] : sku; };
const pmSku = new Map(pm.map((x) => [x.sku, x]));
const bizSku = new Map(bizim.filter((x) => x.sku).map((x) => [anah(x.sku), x]));
const yeni = pm.filter((x) => !bizSku.has(x.sku));
const kalkan = bizim.filter((x) => !pmSku.has(anah(x.sku)));
const fiyatFark = pm.filter((x) => bizSku.has(x.sku) && Math.round(bizSku.get(x.sku).fiyat * 100) !== Math.round(x.fiyat * 100))
  .map((x) => ({ sku: bizSku.get(x.sku).sku, slug: bizSku.get(x.sku).slug, ad: bizSku.get(x.sku).ad, bizde: bizSku.get(x.sku).fiyat, perlit: x.fiyat }));
const tukendi = pm.filter((x) => bizSku.has(x.sku) && !x.stokta && (bizSku.get(x.sku).stok > 0 || bizSku.get(x.sku).satisAcik)).map((x) => bizSku.get(x.sku));
const stokFark = tukendi.map((b) => `${b.sku} ${b.ad}`);
log(`\n## YENİ (Perlit Market'te var, bizde yok): ${yeni.length}`);
yeni.forEach((x) => log(`  + ${x.sku} · ${x.ad} · ${x.fiyat} TL · /${x.slug}`));
log(`\n## KALKAN (bizde var, Perlit Market'te yok): ${kalkan.length}`);
kalkan.forEach((x) => log(`  - ${x.sku || '(SKU yok)'} · ${x.ad} · /${x.slug} · stok ${x.stok}${x.satisAcik ? '' : ' (satış kapalı)'}`));
log(`\n## FİYAT FARKI: ${fiyatFark.length}`);
fiyatFark.forEach((x) => log(`  ~ ${x.sku} · ${x.ad}: bizde ${x.bizde} → Perlit Market ${x.perlit}`));
log(`\n## Perlit Market'te tükendi, bizde satışta (stok 0 + satış kapatılacak): ${stokFark.length}`);
stokFark.forEach((s) => log('  ! ' + s));
if (env.PLAN_CIKTI) {
  if (kalkan.length > 10) { log("HATA: 10'dan fazla ürün kalkmış görünüyor; plan yazılmadı, elle inceleyin"); await summary(); process.exit(1); }
  const urunler = [
    ...fiyatFark.map((x) => ({ slug: x.slug, ad: x.ad, liste: x.perlit, satis: x.perlit })),
    ...[...kalkan.filter((x) => x.stok > 0 || x.satisAcik), ...tukendi].map((x) => ({ slug: x.slug, ad: x.ad, kapat: true })),
  ];
  await writeFile(env.PLAN_CIKTI, JSON.stringify({ urunler }, null, 1));
  log(`\nPlan: ${urunler.length} güncelleme → ${env.PLAN_CIKTI}`);
}
if (yeni.length) log(`\n::warning::${yeni.length} yeni fide Perlit Market'te var, bu mağazada yok: elle eklenmeli (${yeni.map((x) => x.sku).join(', ')})`);
await summary();
