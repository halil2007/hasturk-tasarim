// Tohum Express ürün bilgi birikimi: ürün açıklamalarından (yalnız mevcut metin; uydurma yok) arama ve öneri için
// yapılandırılmış alanlar çıkarır → veri/tohumexpress/urun-profil.json
//   tur       öneri motorundaki ürün türü (src/tohumexpress/oneri.js: tohum-fideli, toprak-sebze, pompa-el, hasere-sivi …)
//   alt       güncel katalogdaki alt kategoriler (KV "katalog"; sitede CANLI.alt)
//   zararli   açıklamada ya da alt kategoride adı geçen hedef zararlılar (halk sağlığı ve bitki bakım ürünleri)
//   pompa     açıklamada pompa/pulverizatörle uygulandığı yazan sıvı ilaç (1)
//   bitki     açıklamada adı geçen bitkiler (toprak, besin, yatak, kule, saksı ürünleri)
//   alan      açıklamada geçen kullanım alanları (saksı, balkon, bahçe, sera …)
// Kaynaklar: taslak/tohumexpress-urun.html > DESC, veri/tohumexpress/*-aciklama*.json; CLOUDFLARE_API_TOKEN varsa canlı katalog
// (KV "katalog": panelden eklenen ürünlerin açıklaması ve alt kategorileri). Token yoksa o ürünlerin önceki profili korunur.
// Kullanım: CLOUDFLARE_API_TOKEN=… NODE_USE_ENV_PROXY=1 node scripts/tohumexpress-urun-profil.mjs   (çıktı dosyası depoya girer; açıklama metni girmez)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { K, sayfaVerisi, motor } from './tohumexpress-oneri-veri.mjs';

const HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1', NS = 'bbb7fc66714d485d868ba1fcfde25a30';
const CIKTI = K + 'veri/tohumexpress/urun-profil.json';
const oku = (f, v) => (existsSync(K + f) ? JSON.parse(readFileSync(K + f, 'utf8')) : v);

export const ZARARLI = [['hamamböceği', /hamam ?böce/], ['karınca', /karınca/], ['tahtakurusu', /tahta ?kurus/], ['tahta kurdu', /tahta kurd|ağaç kurd/], ['pire', /(^|[^a-zçğıöşü])pire(ler|leri|lere|si|yi)?($|[^a-zçğıöşü])/],
  ['kene', /(^|[^a-zçğıöşü])kene(ler|leri|lere|si|ye|yi)?($|[^a-zçğıöşü])/], ['akar', /(^|[^a-zçğıöşü])akar(lar|ları|lara|lar)?($|[^a-zçğıöşü])/], ['karasinek', /kara ?sinek/], ['sivrisinek', /sivri ?sinek/],
  ['akrep', /(^|[^a-zçğıöşü])akrep/], ['örümcek', /örümce?k/], ['güve', /(^|[^a-zçğıöşü])güve(ler|leri|lere|yi)?($|[^a-zçğıöşü])/], ['gümüşçün', /gümüşçün/], ['fare', /(^|[^a-zçğıöşü])fare/], ['sıçan', /sıçan/],
  ['yaprak biti', /yaprak bit/], ['unlu bit', /unlu ?bit/], ['beyaz sinek', /beyaz ?sinek/], ['salyangoz', /salyangoz/]];
// "sinek" yalnız karasinek/sivrisinekten ayrı geçiyorsa (ör. "uçan sinekler")
const SINEK = /(^|[^a-zçğıöşü])sinek(ler|leri|lere|e|i)?($|[^a-zçğıöşü])/;
const ALT_Z = { 'Hamamböceği ve Karınca İlaçları': ['hamamböceği', 'karınca'], 'Tahtakurusu İlaçları': ['tahtakurusu'], 'Sinek İlaçları': ['sinek'], 'Kene ve Akar Ürünleri': ['kene', 'akar'], 'Fare İlaçları': ['fare'] };
export const BITKI = ['domates', 'biber', 'patlıcan', 'salatalık', 'hıyar', 'kabak', 'fasulye', 'bezelye', 'marul', 'roka', 'ıspanak', 'pazı', 'lahana', 'brokoli', 'karnabahar', 'soğan', 'sarımsak', 'pırasa', 'havuç', 'turp',
  'çilek', 'fesleğen', 'nane', 'maydanoz', 'dereotu', 'kekik', 'biberiye', 'lavanta', 'çim', 'orkide', 'kaktüs', 'sukulent', 'monstera', 'menekşe', 'gül', 'begonvil', 'sardunya', 'yasemin', 'ortanca', 'yaban mersini',
  'limon', 'narenciye', 'zeytin', 'avokado', 'bonsai', 'palmiye', 'aloe vera', 'safran', 'lotus'];
export const ALAN = [['saksı', /saksı/], ['balkon', /balkon/], ['teras', /teras/], ['bahçe', /bahçe/], ['sera', /(^|[^a-zçğıöşü])sera(da|lar|larda|ya)?($|[^a-zçğıöşü])/], ['tarla', /tarla/], ['iç mekân', /iç mekâ?n|ev içi|evde/],
  ['dış mekân', /dış mekâ?n/], ['hidroponik', /hidroponik/], ['çim alanı', /çim alan|çimenlik/], ['bahçe yatağı', /yükseltilmiş yatak|sebze yatağı/], ['dikey kule', /kule/]];
const metin = (h) => String(h || '').replace(/\\u003c/g, '<').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').toLocaleLowerCase('tr');

async function kvKatalog() {
  const t = process.env.CLOUDFLARE_API_TOKEN; if (!t) return null;
  try { const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${HESAP}/storage/kv/namespaces/${NS}/values/katalog`, { headers: { Authorization: 'Bearer ' + t } }); return r.ok ? await r.json() : null; }
  catch (e) { return null; }
}

export function profilCikar(s, ac, alt, tur) {
  const t = metin(ac), p = { tur };
  if (alt && alt.length) p.alt = alt;
  if (/^hasere|^bakim/.test(tur)) {
    const Z = []; for (const [ad, re] of ZARARLI) if (re.test(t)) Z.push(ad);
    if (SINEK.test(t) && !Z.includes('sinek')) Z.push('sinek');
    for (const a of alt || []) for (const z of ALT_Z[a] || []) if (!Z.includes(z)) Z.push(z);
    if (Z.length) p.zararli = Z;
    if (tur === 'hasere-sivi' && /pompa|pulverizatör|ulv/.test(t)) p.pompa = 1;
  }
  if (/^(toprak|besin|yatak|kule|saksi|katki|gubre|fide)/.test(tur)) { const B = BITKI.filter((b) => new RegExp('(^|[^a-zçğıöşü])' + b).test(t)); if (B.length) p.bitki = B.slice(0, 12); }
  const A = ALAN.filter(([, re]) => re.test(t)).map(([a]) => a); if (A.length) p.alan = A;
  return p;
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const V = sayfaVerisi(), M = motor(V);
  const H = readFileSync(K + 'taslak/tohumexpress-urun.html', 'utf8');
  const i = H.indexOf('const DESC = ') + 13; let j = i, d = 0;
  for (; j < H.length; j++) { if (H[j] === '{') d++; else if (H[j] === '}' && --d === 0) break; }
  const AC = {};
  try { Object.assign(AC, JSON.parse(H.slice(i, j + 1))); } catch (e) { console.error('DESC okunamadı'); }
  for (const f of ['ekipman-aciklama-1', 'ekipman-aciklama-2', 'tohum-aciklama', 'toprak-ek-aciklama', 'yatak-saksi-aciklama']) for (const [s, v] of Object.entries(oku('veri/tohumexpress/' + f + '.json', {}))) if (!AC[s]) AC[s] = typeof v === 'string' ? v : Object.values(v).join(' ');
  const KV = await kvKatalog(), ONCE = oku('veri/tohumexpress/urun-profil.json', { urunler: {} }).urunler || {};
  const out = {}; let kv = 0, eski = 0;
  for (const s of Object.keys(V.URUN)) {
    const c = KV && KV[s] && typeof KV[s] === 'object' ? KV[s] : null;
    if (c && c.aktif === false) continue;
    const ac = (c && c.aciklama) || AC[s], alt = (c && c.alt) || (ONCE[s] && ONCE[s].alt) || V.TM_ALT[s];
    if (!ac && ONCE[s]) { out[s] = { ...ONCE[s], tur: M.tur(s) }; eski++; continue; }
    if (c && c.aciklama) kv++;
    out[s] = profilCikar(s, ac, alt, M.tur(s));
  }
  const P = { _aciklama: 'Ürün açıklamalarından çıkarılan alanlar (scripts/tohumexpress-urun-profil.mjs). Arama etiketleri ve öneri motoru kullanır.', urunler: out };
  writeFileSync(CIKTI, JSON.stringify(P, null, 0).replace(/,"(?=[a-z0-9-]+":\{"tur")/g, ',\n"') + '\n');
  const say = (f) => Object.values(out).filter(f).length;
  console.log(`${Object.keys(out).length} ürün (canlı katalog açıklaması ${kv}, önceki profil ${eski}) · zararlı ${say((x) => x.zararli)} · pompa ${say((x) => x.pompa)} · bitki ${say((x) => x.bitki)} · alan ${say((x) => x.alan)} → ${CIKTI}`);
}
