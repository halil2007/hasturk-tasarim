// Kendi Toprak Karışımını Oluştur (src/tohumexpress/karisim.js + kisisel.js): set → sihirbaz verisi, sipariş satırları, en az bir bileşen
// node --import ./tests/odeme/cf-yukle.mjs --test tests/karisim/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { karisimVeri, karisimYanit, litre, KARISIM_SLUG } from '../../src/tohumexpress/karisim.js';
import { kisiselHesapla, setDisa } from '../../src/tohumexpress/kisisel.js';

const dosya = join(mkdtempSync(join(tmpdir(), 'kar-')), 'kv.json');
execFileSync('python3', ['scripts/tohumexpress-urun-ekle-karisim.py', '--yerel', dosya, '--deneme'], { stdio: 'pipe' });
const { urun, set } = JSON.parse(readFileSync(dosya, 'utf8'));

test('litre adı okunur', () => { assert.equal(litre('0,5 Litre'), 0.5); assert.equal(litre('10 Litre'), 10); assert.equal(litre('Evet'), null); });

test('set ve ürün: 17 bileşen + not, 145 TL, en az bir bileşen, görseller', () => {
  assert.equal(set.secenekler.length, 35); assert.equal(set.enAz, 1); assert.equal(urun.fiyat, 145); assert.equal(urun.kisisel, set.id);
  assert.equal(urun.galeri.length, 10); assert.doesNotMatch(urun.aciklama, /%100 organik/i);
  assert.equal(setDisa(set).enAz, 1);
});

test('sihirbaz verisi setten üretilir (fiyat ve litre sıralı)', () => {
  const v = karisimVeri(urun, set);
  assert.equal(v.varyant, KARISIM_SLUG); assert.equal(v.taban, 145); assert.equal(v.bilesen.length, 17);
  const dk = v.bilesen.find((b) => b.k === 'dere-kumu'); assert.deepEqual(dk.d[0], [0.5, '0,5 Litre', 19.6]); assert.equal(dk.ch, 'dere-kumu-l');
  assert.deepEqual(v.bilesen.find((b) => b.k === 'sphagnum').d.at(-1), [100, '100 Litre', 2913.3]);
  assert.deepEqual(v.not, { id: 'not', ad: 'Bitki / Not', max: 250 });
  assert.equal(karisimVeri({ ...urun, aktif: false }, set), null); assert.equal(karisimVeri({ ...urun, stok: 0 }, set), null);
});

test('sipariş: her bileşen tek satır "Bileşen: 10 Litre", fiyat doğru; boş karışım reddedilir', () => {
  const r = kisiselHesapla(set, { sphagnum: true, 'sphagnum-l': '10 Litre', zeolit: true, 'zeolit-l': '0,5 Litre', not: 'Limon' });
  assert.equal(r.hata, undefined); assert.equal(r.ek, 369.7);
  assert.deepEqual(r.satir, [{ baslik: 'Sphagnum Ham Torf', deger: '10 Litre', fiyat: 348.3 }, { baslik: 'Zeolit', deger: '0,5 Litre', fiyat: 21.4 }, { baslik: 'Bitki / Not', deger: 'Limon', fiyat: 0 }]);
  assert.match(kisiselHesapla(set, { not: 'x' }).hata, /En az bir/);
  assert.match(kisiselHesapla(set, { sphagnum: true }).hata, /litre/);
  assert.match(kisiselHesapla(set, { sphagnum: true, 'sphagnum-l': '11 Litre' }).hata, /geçersiz/);
});

test('uçlar: karisim.json KV\'den, tarif Bilge Bey\'e iletilir', async () => {
  const kv = { get: async (k) => (k === 'kisisel-setler' ? [set] : null) };
  const env = { SIPARIS: kv, BILGE: { fetch: async (r) => new Response(JSON.stringify({ ok: true, u: r.url })) } };
  const u = new URL('https://www.tohumexpress.com/urunbul/karisim.json');
  const r = await karisimYanit(new Request(u), env, u.pathname, u, async () => ({ [KARISIM_SLUG]: urun }));
  assert.equal(r.status, 200); assert.equal((await r.json()).bilesen.length, 17);
  const r0 = await karisimYanit(new Request(u), env, u.pathname, u, async () => ({}));
  assert.equal(r0.status, 404);
  const t = new URL('https://www.tohumexpress.com/urunbul/tarif?s=hg-cilek-topragi&t=1');
  assert.equal((await (await karisimYanit(new Request(t), env, t.pathname, t, null)).json()).u, 'https://hasturk-arama.halilc2007.workers.dev/tarif?s=hg-cilek-topragi&t=1');
  assert.equal(await karisimYanit(new Request(t), env, '/baska', t, null), null);
});
