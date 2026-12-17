// Çapraz satış denetimi: her ürün için ürün sayfasında görünen ilk 3 öneriyi ve sepet önerisini ölçer, sorunlu önerileri
// sayar: stokta olmayan, aynı ürün ailesi (başka boyut), türü uyumsuz (ilaca toprak, tohuma pompa …), ilk 3'te aynı türden
// iki ürün, öneri yok, fiyatsız (dijital) ürün. Eski motorla karşılaştırmak için: --eski <tamamla.mjs çıktısı JSON>.
// Kullanım: node scripts/tohumexpress-oneri-denetim.mjs [--eski dosya.json] [--ornek slug,slug] [--json]
import { readFileSync } from 'node:fs';
import { sayfaVerisi, motor } from './tohumexpress-oneri-veri.mjs';

const V = sayfaVerisi(), M = motor(V), U = V.URUN;
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const ESKI = arg('--eski') ? JSON.parse(readFileSync(arg('--eski'), 'utf8')) : null;
const alan = (t) => (/^(hasere)/.test(t) ? 'hasere' : /^pompa/.test(t) ? 'pompa' : /^(alet|sulama|mobilya|cit|bahce-arabasi|araba-parca)/.test(t) ? 'alet' : /^(tohum)/.test(t) ? 'tohum' : /^fide/.test(t) ? 'fide' : /^(toprak|katki|karisim)/.test(t) ? 'toprak'
  : /^(gubre|besin|bakim)/.test(t) ? 'gubre' : /^(yatak|kule)/.test(t) ? 'yatak' : /^(saksi|viyol|vazo|hidroponik)/.test(t) ? 'saksi' : /^bitki/.test(t) ? 'bitki' : t);
// Hangi alandan hangi alana öneri anlamlı (bitki yetiştirme alanları birbirini tamamlar; ilaç/pompa yalnız kendi aralarında)
const BITKI = new Set(['tohum', 'fide', 'toprak', 'gubre', 'yatak', 'saksi', 'alet', 'bitki']);
const uyumlu = (a, b) => (BITKI.has(a) && BITKI.has(b)) || ((a === 'hasere' || a === 'pompa') && (b === 'hasere' || b === 'pompa')) || (a === 'alet' && b === 'pompa');
function denetle(s, L) {
  const t = M.tur(s), sorun = [];
  const ilk = L.filter((x) => U[x] && U[x][4]).slice(0, 3);
  if (!ilk.length) sorun.push('öneri yok');
  if (L.slice(0, 8).some((x) => U[x] && !U[x][4])) sorun.push('stokta olmayan');
  if (L.some((x) => x !== s && M.ayniAile(x, s))) sorun.push('aynı aile');
  if (ilk.some((x) => !uyumlu(alan(t), alan(M.tur(x))))) sorun.push('uyumsuz tür');
  if (ilk.length === 3 && new Set(ilk.map((x) => M.tur(x))).size < ilk.length) sorun.push('ilk 3 aynı tür');
  if (L.some((x) => U[x] && !(+U[x][2] > 0))) sorun.push('fiyatsız');
  return { s, t, ilk, sorun };
}
const ozet = (R) => { const S = {}; R.forEach((r) => r.sorun.forEach((x) => { S[x] = (S[x] || 0) + 1; })); return S; };
const urunler = Object.keys(U).filter((s) => M.tur(s) && M.tur(s) !== 'dijital');
const yeni = urunler.map((s) => denetle(s, M.liste(s).liste));
const eski = ESKI ? urunler.map((s) => denetle(s, ESKI[s] || [])) : null;
const ad = (s) => (U[s] ? U[s][0] : s);
if (process.argv.includes('--json')) { process.stdout.write(JSON.stringify({ yeni: ozet(yeni), eski: eski && ozet(eski), n: urunler.length })); }
else {
  console.log(`${urunler.length} ürün`);
  if (eski) console.log('Eski motor sorunları:', ozet(eski));
  console.log('Yeni motor sorunları:', ozet(yeni));
  const ornek = (arg('--ornek') || '').split(',').filter(Boolean);
  for (const s of ornek) {
    const r = M.liste(s), sp = M.sepet([s]);
    console.log(`\n## ${ad(s)} [${M.tur(s)}]`);
    if (eski) console.log('  önce:', (ESKI[s] || []).filter((x) => U[x] && U[x][4]).slice(0, 3).map(ad).join(' | ') || '—');
    console.log('  sonra:', r.liste.slice(0, 3).map((x) => `${ad(x)} (${r.neden[x]})`).join(' | ') || '—');
    console.log('  sepet:', sp.liste.slice(0, 3).map((x) => `${ad(x)} (${sp.neden[x]})`).join(' | ') || '—');
  }
  const kotu = yeni.filter((r) => r.sorun.length);
  if (kotu.length) { console.log('\nSorunlu (yeni):'); kotu.slice(0, 60).forEach((r) => console.log(' ', r.t.padEnd(16), ad(r.s).slice(0, 60).padEnd(60), r.sorun.join(', '))); }
}
