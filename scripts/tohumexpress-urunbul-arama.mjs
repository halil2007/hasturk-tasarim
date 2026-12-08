// Tohum Express Ürün Bul aramasını sayfa dışında çalıştırır: widget/pm-search.js'teki arama işlevleri (fold, scoreToken,
// nameRole, catHead, search, duzelt …) kaynaktan aynen alınır, Tohum Express verisiyle (taslak/tohumexpress-urunbul/products.json)
// çalıştırılır. Widget'a dokunulmaz; yalnız okunur. Veri tarafındaki iyileştirmeleri (eş anlamlı, etiket, boost) ölçmek için.
// Kullanım: node scripts/tohumexpress-urunbul-arama.mjs [sorgu …]   (sorgu yoksa SORGULAR listesi; --json: makine çıktısı)
//           import { aramaKur, SORGULAR } from './tohumexpress-urunbul-arama.mjs'
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const K = new URL('..', import.meta.url).pathname;
const W = readFileSync(K + 'widget/pm-search.js', 'utf8');
// Kaynaktan "function ad(" ile başlayan işlevi küme parantezlerini sayarak keser
function islev(ad) {
  const i = W.indexOf('  function ' + ad + '(');
  if (i < 0) throw new Error('widget işlevi yok: ' + ad);
  let d = 0, j = W.indexOf('{', i);
  for (let k = j; k < W.length; k++) { const c = W[k]; if (c === '{') d++; else if (c === '}' && --d === 0) return W.slice(i, k + 1); }
  throw new Error('kapanmayan işlev: ' + ad);
}
const satir = (bas) => { const i = W.indexOf(bas); if (i < 0) throw new Error('yok: ' + bas); return W.slice(i, W.indexOf('\n', i)); };

const KOD = [satir('var FOLD = {'), satir('var FOLD_RE'), satir('var HIDDEN_TAG'), satir('var HEAD = '),
  ...['fold', 'words', 'lev', 'mesafe', 'catsIndex', 'scoreToken', 'nameRole', 'catHead', 'search', 'vocab', 'duzelt'].map(islev)].join('\n');

// Widget'ın prepare() içindeki ürün hazırlığı (arama alanları, satış önceliği) — aynı formüller
const HAZIRLA = `
function hazirla(d) {
  DATA = d; CFG = d.config || {}; SYN = {};
  Object.keys(CFG.synonyms || {}).forEach(function (k) { SYN[fold(k)] = (CFG.synonyms[k] || []).map(fold); });
  catsIndex(d.cats);
  d.items.forEach(function (p) {
    p.t = (p.t || []).filter(function (t) { return !HIDDEN_TAG.test(t); });
    var catNames = p.c.map(function (id) { return CATS_BY_ID[id] ? CATS_BY_ID[id].n : ''; }).join(' ');
    var varNames = (p.v || []).map(function (v) { return v.name || ''; }).join(' ');
    p.nf = fold(p.n); p.hay = fold([p.n, p.b || '', catNames, p.t.join(' '), varNames].join(' ')); p.w = words(p.hay); p.nw = words(p.nf);
  });
  var boost = (CFG.boost || []).slice().reverse(), ownB = new RegExp(CFG.brandPattern || 'has ?t[uü]rk|^hg$', 'i');
  var bulk = new RegExp(CFG.bulkPattern || '\\\\b\\\\d+([.,]\\\\d+)? ?ton\\\\b', 'i'), bulkPrice = CFG.bulkPrice || 40000;
  d.items.forEach(function (p) {
    var b = boost.indexOf(p.s); p.own = ownB.test(p.b || '');
    p.r = (b !== -1 ? 4 + b / Math.max(boost.length, 1) : 0) + (p.own ? 2 : 0) + (p.st ? Math.min(2, (p.h || 0) / 50) : 0);
    if (bulk.test(p.n) || (p.p || 0) >= bulkPrice) p.r -= 8;
  });
}
// Ekrandaki sonuç: arama; hiç sonuç yoksa "Bunu mu demek istediniz?" düzeltmesiyle aranır (render() ile aynı)
function bul(q) {
  var r = search(q), dz = duzelt(fold(q).trim());
  if (dz) { var r2 = search(dz.q); if (!r.items.length && r2.items.length) r = r2; }
  return { items: r.items.map(function (x) { return { s: x.p.s, n: x.p.n, st: x.p.st, puan: x.s, t: (x.p.t || []).join(' '), k: x.p.c.map(function (id) { return CATS_BY_ID[id] ? CATS_BY_ID[id].n : ''; }).join(' | ') }; }), cats: r.cats.map(function (c) { return c.n; }), dz: dz ? dz.ad : '' };
}`;

export function aramaKur(veri) {
  const d = typeof veri === 'string' ? JSON.parse(veri) : JSON.parse(JSON.stringify(veri));
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext('var DATA = null, CATS_BY_ID = {}, KIDS = {}, SYN = {}, CFG = {}, VOC = null;\n' + KOD + HAZIRLA, ctx);
  ctx.hazirla(d);
  return (q) => ctx.bul(q);
}

// Tohum Express'te en çok aranması beklenen sorgular → ilk 5 sonuçta görülmesi gereken ürün deseni (slug ya da ad, düzenli ifade).
// "beklenen" ilk sonuçlarda bu desene uyan stoktaki ürün olmalı; ilk 5'in hepsi alakalı olmalı (ilgisiz desen: "yok").
// Üçüncü öğe (varsa) alt kategori deseni: adında geçmese de o kategorideki ürün alakalı sayılır (ör. "hamam böceği" → jel yem).
// Açıklamadan çıkan hedef zararlı etiketi (t) de sayılır: "kene" araması, açıklamasında kene yazan ilacı alakalı bulur.
export const SORGULAR = [
  ['domates tohumu', /domates.*tohum/], ['domatez', /domates/], ['domates', /domates/], ['domates fidesi', /domates.*fide/], ['cherry domates', /cherry|kiraz/],
  ['biber tohumu', /biber.*tohum/], ['sivri biber', /sivri/], ['süs biberi', /s[uü]s biber/], ['patlıcan', /patl[ıi]can/], ['salatalık', /salatal[ıi]k|h[ıi]yar/],
  ['hıyar', /salatal[ıi]k|h[ıi]yar/], ['marul', /marul/], ['maydanoz', /maydanoz/], ['roka', /roka/], ['fesleğen', /fesle[gğ]en|reyhan/],
  ['reyhan', /fesle[gğ]en|reyhan/], ['nane', /nane/], ['lavanta', /lavanta/], ['çim tohumu', /[cç]im/, /[CÇ]im & Yonca/], ['çim', /[cç]im/],
  ['yonca', /yonca/, /[CÇ]im & Yonca|Dikey Tar/], ['çilek', /[cç]ilek/], ['çilek fidesi', /[cç]ilek.*fide/], ['karpuz', /karpuz/], ['kavun', /kavun/],
  ['kabak', /kaba[kğ]/], ['fasulye', /fasulye/], ['ata tohumu', /ata/], ['yerli tohum', /ata|yerli|yerel/], ['sebze fidesi', /fide/],
  ['fide', /fide/], ['fide toprağı', /fide.*topra|topra.*fide/], ['torf', /torf/], ['cocopeat', /cocopeat|hindistan/], ['kokopit', /cocopeat|hindistan/],
  ['perlit', /perlit/], ['vermikülit', /vermik/], ['solucan gübresi', /solucan/], ['sıvı gübre', /s[ıi]v[ıi].*(g[uü]bre|besin)/], ['saksı toprağı', /sak[sş][ıi].*topra|topra/],
  ['çiçek toprağı', /[cç]i[cç]e[kğ].*topra/], ['orkide toprağı', /orkide/], ['kaktüs toprağı', /kakt[uü]s/], ['saksı', /sak[sş][ıi]/, /Saks|Viyol/], ['saksı 30 cm', /sak[sş][ıi]/],
  ['viyol', /viyol/], ['sebze yatağı', /yata[gğ]/], ['bahçe yatağı', /yata[gğ]/], ['yükseltilmiş yatak', /yata[gğ]/], ['dikey bahçe', /kule/],
  ['bahçe kulesi', /kule/], ['ilaçlama pompası', /pompa|p[uü]sk[uü]rt/], ['ilaçlama pompası akülü', /ak[uü]l[uü]|[sş]arjl[ıi]/], ['akülü pompa', /ak[uü]l[uü]|[sş]arjl[ıi]/], ['el pompası', /el tipi|p[uü]sk[uü]rt/, /El Tipi/],
  ['tahta kurusu', /tahta ?kurusu|tahtakurusu/, /tahtakurusu|b[oö]cek/i], ['hamam böceği', /hamam ?b[oö]ce/, /hamamb[oö]ce|b[oö]cek/i], ['karınca ilacı', /kar[ıi]nca/, /kar[ıi]nca/i], ['sinek ilacı', /sinek/, /sinek/i], ['fare zehiri', /fare/, /fare/i],
  ['pire', /pire|kene|akar|b[oö]cek/, /b[oö]cek|kene|akar/i], ['böcek ilacı', /b[oö]cek|insektisit/, /b[oö]cek|hamamb|sinek|kene/i], ['kene', /kene|akar/, /kene|akar/i], ['budama makası', /makas/], ['kürek', /k[uü]re[kğ]/],
  ['hortum', /hortum/], ['leonardit', /leonardit/], ['humik asit', /h[uü]mik|humix/], ['biochar', /biochar/], ['tohum seti', /set/],
  ['balkon', /balkon|teras|sak[sş][ıi]|yata/], ['soğan', /so[gğ]an/], ['ıspanak', /[ıi]spanak/], ['brokoli', /brokoli/], ['lahana', /lahana/],
];

const bas = (L) => L.map((x, i) => `${i + 1}. ${x.st ? '' : '(stok yok) '}${x.n}`).join(' | ');
if (import.meta.url === 'file://' + process.argv[1]) {
  const ara = aramaKur(readFileSync(K + 'taslak/tohumexpress-urunbul/products.json', 'utf8'));
  const Q = process.argv.slice(2).filter((x) => !x.startsWith('--'));
  const json = process.argv.includes('--json');
  const out = [];
  for (const [q, re, kre] of Q.length ? Q.map((q) => [q, null]) : SORGULAR) {
    const r = ara(q), ilk = r.items.slice(0, 5);
    const uy = (x) => re.test(x.n.toLocaleLowerCase('tr')) || re.test(x.s) || !!(kre && kre.test(x.k)) || (re.source.length > 3 && re.test(x.t || ''));
    const isabet = re ? ilk.filter(uy).length : null;
    const ilkStok = re ? !!(ilk[0] && ilk[0].st && uy(ilk[0])) : null;
    out.push({ q, n: r.items.length, isabet, ilkStok, dz: r.dz, ilk: ilk.map((x) => ({ s: x.s, n: x.n, st: x.st })) });
    if (!json) console.log(`${isabet == null ? '' : (isabet === 5 || isabet === r.items.length) && ilkStok ? '✓' : '✗'} [${q}] ${r.items.length} sonuç${r.dz ? ' (düzeltme: ' + r.dz + ')' : ''}${isabet == null ? '' : ` · ilk 5'te alakalı ${isabet}`}\n   ${bas(ilk)}`);
  }
  if (json) process.stdout.write(JSON.stringify(out));
  else if (!Q.length) { const iyi = out.filter((x) => (x.isabet === 5 || x.isabet === x.n) && x.ilkStok).length; console.log(`\n${iyi}/${out.length} sorgu: ilk sonuç stokta ve alakalı, ilk 5'in hepsi alakalı`); }
}
