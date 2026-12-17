// Tohum Express öneri motoru (src/tohumexpress/oneri.js): tür sınıflandırma, tamamlayıcı kuralları, stok/aile/çeşitlilik süzgeci,
// sepet bağlamı ve ücretsiz kargo; ürün sayfası, sepet ve Ürün Bul'un aynı motoru kullanması; Ürün Bul aramasının ana sorguları.
// node --import ./tests/odeme/cf-yukle.mjs --test tests/urunbul/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { sayfaVerisi, motor } from '../../scripts/tohumexpress-oneri-veri.mjs';
import { aramaKur } from '../../scripts/tohumexpress-urunbul-arama.mjs';

const V = sayfaVerisi(), M = motor(V), U = V.URUN;
const stokta = (s) => U[s] && U[s][4] && +U[s][2] > 0;

test('tür sınıflandırma ürün adından ve kategoriden', () => {
  const T = {
    'altinvadi-sirik-domates-tohumu-5-gr': 'tohum-fideli', 'arzuman-oz-ayse-fasulye-tohumu-50-gr': 'tohum-dogrudan', 'tarim-perliti': 'katki-perlit',
    'uzman-2-lt-ilaclama-pompasi': 'pompa-el', 'uzman-16-lt-manuel-ilaclama-pompasi-k-103': 'pompa-manuel', 'uzman-lityum-akulu-ilaclama-pompasi-5-lt': 'pompa-akulu',
    'chrysamed-imida-gel-5-gr-hamambocegi-jeli': 'hasere-hazir', 'chrysamed-insektisit-max-2-lt-tum-ev-bahce-bocek-ilaci': 'hasere-sivi',
    'moduler-yukseltilmis-bahce-yatagi-198-litre': 'yatak', 'yonca-sabit-bahce-kulesi-6-kat-24-gozlu': 'kule', 'yonca-bahce-kulesi-kat-ilavesi-35-cm': 'kule-ek',
    '45-goz-yuvarlak-fide-viyolu': 'viyol', 'yuvarlak-vakum-saksi-13-x-10-5-cm': 'saksi', 'kendi-toprak-karisimini-olustur': 'karisim',
  };
  for (const [s, t] of Object.entries(T)) assert.equal(M.tur(s), t, s);
});

test('tamamlayıcı kuralları: tohum → fide toprağı + viyol, pompa → ilaç, ilaç → pompa, saksı → toprak + drenaj, kule → toprak + fide', () => {
  const L = (s) => M.liste(s).liste;
  const dom = L('altinvadi-sirik-domates-tohumu-5-gr');
  assert.equal(M.tur(dom[0]), 'toprak-fide');
  assert.ok(dom.slice(0, 3).includes('45-goz-yuvarlak-fide-viyolu'), 'tohumda yalnız toprak değil viyol da');
  assert.equal(M.tur(L('uzman-2-lt-ilaclama-pompasi')[0]), 'hasere-sivi');
  assert.match(M.tur(L('chrysamed-insektisit-max-2-lt-tum-ev-bahce-bocek-ilaci')[0]), /^pompa-/);
  assert.equal(M.tur(L('uzman-16-lt-manuel-ilaclama-pompasi-k-103')[0]), 'pompa-parca'); // hortum, tetik, çubuk… (sıra ortak satış verisine göre değişir)
  const sk = L('yuvarlak-vakum-saksi-13-x-10-5-cm');
  assert.match(M.tur(sk[0]), /^toprak-/);
  assert.ok(sk.includes('hg-kil-bilyesi'));
  const ku = L('yonca-sabit-bahce-kulesi-6-kat-24-gozlu');
  assert.match(M.tur(ku[0]), /^toprak-/);
  assert.ok(ku.some((x) => /^fide/.test(M.tur(x))));
  assert.ok(ku.includes('yonca-bahce-kulesi-kat-ilavesi-35-cm'), 'aynı serinin kat ilavesi (aile sayılmaz)');
  assert.ok(!L('kendi-toprak-karisimini-olustur').some((x) => /^toprak-/.test(M.tur(x))), 'karışım kendi yerine geçen toprak önermez');
  const jel = M.liste('chrysamed-imida-gel-5-gr-hamambocegi-jeli');
  assert.ok(jel.liste.slice(0, 3).every((x) => jel.neden[x] === 'Aynı zararlıya karşı'));
});

test('her ürün sayfasında: yalnız stokta, fiyatlı, aynı aileden olmayan öneri; gerekçe etiketi kısa; ilk üç çoğunlukla farklı tür', () => {
  let ayniTur = 0, n = 0;
  for (const s of Object.keys(U)) {
    if (!M.tur(s) || M.tur(s) === 'dijital') continue;
    const r = M.liste(s); n++;
    for (const x of r.liste) {
      assert.ok(stokta(x), `${s} → ${x} stokta/fiyatlı değil`);
      assert.ok(x !== s && !M.ayniAile(x, s), `${s} → ${x} aynı aile`);
      assert.ok(r.neden[x] && r.neden[x].length <= 32, `${s} → ${x} gerekçe`);
    }
    const ilk = r.liste.slice(0, 3);
    if (ilk.length === 3 && new Set(ilk.map(M.tur)).size < 3) ayniTur++;
  }
  // Pompada yalnız ilaç uyar, el aletinde yalnız alet: bunların dışında ilk üç farklı türden (eski motorda 515/612 ürün)
  assert.ok(ayniTur < n * 0.15, `ilk üçü aynı tür: ${ayniTur}/${n}`);
});

test('sepet bağlamı: sepettekiler, aileleri ve yerine geçenler (ikinci toprak, ikinci pompa) önerilmez; kargo farkını kapatan öne', () => {
  const r = M.sepet(['altinvadi-sirik-domates-tohumu-5-gr', 'hg-premium-fide-topragi']);
  assert.ok(!r.liste.includes('hg-premium-fide-topragi') && !r.liste.some((x) => M.tur(x) === 'toprak-fide'));
  assert.ok(r.liste.includes('45-goz-yuvarlak-fide-viyolu'));
  const p = M.sepet(['uzman-16-lt-manuel-ilaclama-pompasi-k-103', 'chrysamed-insektisit-max-2-lt-tum-ev-bahce-bocek-ilaci']);
  assert.ok(!p.liste.some((x) => /^pompa-(el|manuel|akulu)$/.test(M.tur(x))), 'pompa varken ikinci pompa yok');
  assert.ok(!p.liste.some((x) => M.ayniAile(x, 'chrysamed-insektisit-max-2-lt-tum-ev-bahce-bocek-ilaci')), 'aynı ilacın başka boyu yok');
  const k = M.sepet(['altinvadi-sirik-domates-tohumu-5-gr'], { kalan: 75 });
  const f = +U[k.liste[0]][2];
  assert.equal(k.neden[k.liste[0]], 'Bununla kargo ücretsiz');
  assert.ok(f >= 75 && f <= 375);
  assert.ok(!Object.values(M.sepet(['altinvadi-sirik-domates-tohumu-5-gr'], { kalan: 2000 }).neden).includes('Bununla kargo ücretsiz'), 'fark büyükse kargo önerisi yok');
});

test('tek motor: şablonlardaki blok eşit, Ürün Bul verisi aynı listeden (x, xr gerekçe, k tür, fa aile)', () => {
  assert.match(execFileSync('node', ['scripts/tohumexpress-oneri-esitle.mjs', '--kontrol'], { encoding: 'utf8' }), / 0 farklı/);
  const d = JSON.parse(readFileSync('taslak/tohumexpress-urunbul/products.json', 'utf8'));
  const I = Object.fromEntries(d.items.map((x) => [x.s, x]));
  const dom = I['altinvadi-sirik-domates-tohumu-5-gr'];
  assert.deepEqual(dom.x.slice(0, 3), M.liste('altinvadi-sirik-domates-tohumu-5-gr').liste.slice(0, 3));
  assert.equal(dom.xr.length, dom.x.length);
  assert.equal(dom.k, 'tohum-fideli');
  assert.ok(d.items.every((x) => !x.x || x.x.every((s) => I[s] && I[s].st)), 'Ürün Bul önerisi stokta');
  const kopru = readFileSync('taslak/tohumexpress-urunbul/kopru.js', 'utf8');
  assert.match(kopru, /Bununla kargo ücretsiz/);
  assert.match(kopru, /class="xsn"/);
  // Ödeme sayfası bu işe dahil değil
  assert.doesNotMatch(readFileSync('taslak/tohumexpress-odeme.html', 'utf8'), /function oneriMotoru/);
  assert.doesNotMatch(readFileSync('taslak/tohumexpress-sepet.html', 'utf8'), /en çok alınan/);
});

test('ürün profili yalnız alan içerir (açıklama metni yok), hedef zararlı açıklamadan', () => {
  const P = JSON.parse(readFileSync('veri/tohumexpress/urun-profil.json', 'utf8')).urunler;
  const ins = P['chrysamed-insektisit-max-2-lt-tum-ev-bahce-bocek-ilaci'];
  assert.ok(ins.zararli.includes('tahtakurusu') && ins.zararli.includes('kene'));
  for (const v of Object.values(P)) for (const k of Object.keys(v)) assert.ok(['tur', 'alt', 'zararli', 'pompa', 'bitki', 'alan'].includes(k), k);
});

test('Ürün Bul araması: ana sorgularda ilk sonuç stokta ve alakalı', () => {
  const ara = aramaKur(readFileSync('taslak/tohumexpress-urunbul/products.json', 'utf8'));
  const B = { 'fare zehiri': /fare/, 'yerli tohum': /ata|yerli/, 'kene': /insektisit|kene|akar/, 'tahta kurusu': /tahtakurusu|tahta kurusu/, 'kokopit': /cocopeat/,
    'akülü pompa': /akülü|şarjlı/, 'domatez': /domates/, 'solucan gübresi': /solucan/, 'hamam böceği': /hamamb|insektisit|imida/, 'viyol': /viyol/ };
  for (const [q, re] of Object.entries(B)) {
    const r = ara(q).items;
    assert.ok(r.length && r[0].st, `${q}: sonuç yok ya da ilk sonuç stokta değil`);
    assert.match((r[0].n + ' ' + r[0].s).toLocaleLowerCase('tr'), re, q);
  }
});
