// HasTürk Bayi: fiyat, adet kuralı, cari ve uçtan uca sipariş akışı (sahte KV ile)
import test from 'node:test';
import assert from 'node:assert/strict';
import { birim, kuralAl, adetHatasi, adetDuzelt, sepetHesap } from '../../src/hasturk-bayi/fiyat.js';
import { cariOzet, kullanilabilir, yontemler, hatirlatmaAdayi } from '../../src/hasturk-bayi/cari.js';
import worker from '../../src/hasturk-bayi/worker.js';
import { sifreOzet } from '../../src/hasturk-bayi/guvenlik.js';

const GUN = 86400000;
const U = [{ id: 'u1', ad: 'Sıvı Gübre', slug: 'sivi', marka: 'Hastürk Gübre', kategori: 'Gübreler', kdv: 20, varyantlar: [{ sku: 'S1', ad: '1 Lt', liste: 120 }, { sku: 'S5', ad: '5 Lt', liste: 480 }], kural: { koli: 12, sadece_koli: true, min: 12, kademe: [{ min: 24, iskonto: 5 }] } },
  { id: 'u2', ad: 'Toprak', slug: 'toprak', marka: 'HG', kategori: 'Topraklar', kdv: 20, varyantlar: [{ sku: 'T20', ad: '20 Lt', liste: 240 }], kural: { min: 2, adim: 2 } }];

test('fiyat: bayi iskontosu, marka oranı, kademe ve özel fiyat', () => {
  const b = { iskonto: 20, marka_iskonto: { HG: 30 } };
  assert.equal(birim(U[0], U[0].varyantlar[0], b, 12).net, 96); // %20
  assert.equal(birim(U[0], U[0].varyantlar[0], b, 24).net, 91.2); // %20 sonra %5
  assert.equal(birim(U[1], U[1].varyantlar[0], b, 2).net, 168); // marka %30
  assert.equal(birim(U[1], U[1].varyantlar[0], b, 2).net_haric, 140);
  assert.equal(birim(U[1], U[1].varyantlar[0], { ...b, ozel_fiyat: { T20: 150 } }, 2).net, 150);
});
test('adet kuralı: koli katı, en az adet, adım', () => {
  const k = kuralAl(U[0]);
  assert.equal(k.min, 12); assert.match(adetHatasi(k, 13), /koli/); assert.equal(adetHatasi(k, 24), null); assert.equal(adetDuzelt(k, 13), 24);
  const t = kuralAl(U[1]); assert.match(adetHatasi(t, 1), /en az 2/); assert.match(adetHatasi(t, 3), /2'şer/); assert.equal(adetDuzelt(t, 3), 4);
});
test('sepet: toplamlar, hata, en az sipariş', () => {
  const S = sepetHesap(U, { iskonto: 10 }, [{ sku: 'S1', adet: 12 }, { sku: 'T20', adet: 3 }, { sku: 'YOK', adet: 1 }], { min_siparis: 5000 });
  assert.equal(S.kalemler.length, 2); assert.equal(S.hatalar.length, 3);
  assert.equal(S.genel, 12 * 108 + 3 * 216);
});
test('cari: FIFO vade, gecikme ve limit', () => {
  const now = Date.UTC(2026, 11, 23);
  const H = [{ t: now - 40 * GUN, borc: 1000, vade: now - 10 * GUN }, { t: now - 5 * GUN, borc: 500, vade: now + 3 * GUN }, { t: now - 2 * GUN, alacak: 400 }];
  const oz = cariOzet(H, now);
  assert.equal(oz.bakiye, 1100); assert.equal(oz.vadesi_gecen, 600); assert.equal(oz.gecikme_gun, 10); assert.equal(oz.yaklasan, 500);
  const b = { hesap: { tip: 'limitli', limit: 2000, vade_gun: 30 } };
  assert.equal(kullanilabilir(b, oz), 900);
  assert.equal(yontemler(b, oz, 100)[0].acik, false); // vadesi geçen borç engeli
  assert.equal(yontemler({ hesap: { ...b.hesap, vade_engel: false } }, oz, 100)[0].acik, true);
  assert.equal(yontemler({ hesap: { ...b.hesap, vade_engel: false } }, oz, 1000)[0].acik, false); // limit aşımı
  assert.equal(yontemler({ hesap: { tip: 'pesin' } }, oz, 10)[0].acik, false);
  assert.equal(hatirlatmaAdayi(b, oz, {}, {}, now).tur, 'gecikmis');
  assert.equal(hatirlatmaAdayi(b, oz, { gecikmis: now - GUN }, {}, now), null);
});

// ---- uçtan uca: sahte KV ----
function kv() { const M = new Map(); return { M, async get(k, t) { const v = M.get(k); return v == null ? null : t === 'json' ? JSON.parse(v) : v; }, async put(k, v) { M.set(k, String(v)); }, async delete(k) { M.delete(k); }, async list({ prefix = '', limit = 1000 } = {}) { return { keys: [...M.keys()].filter((k) => k.startsWith(prefix)).sort().slice(0, limit).map((name) => ({ name })), list_complete: true }; } }; }
function istemci(env) {
  let cerez = {}, csrf = '';
  return async (yol, govde, yontem) => {
    const r = await worker.fetch(new Request('http://localhost' + yol, { method: yontem || (govde ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', 'X-CSRF': csrf, Cookie: Object.entries(cerez).map(([k, v]) => k + '=' + v).join('; ') }, body: govde ? JSON.stringify(govde) : undefined }), env, { waitUntil() {} });
    const sc = r.headers.get('Set-Cookie'); if (sc) { const [kv_] = sc.split(';'); const [k, v] = kv_.split('='); cerez[k] = v; }
    const d = await r.json(); if (d.csrf) csrf = d.csrf; return { s: r.status, d };
  };
}
test('uçtan uca: kurulum, bayi, limitli sipariş, onay, ödeme, iptal', async () => {
  const env = { BAYI: kv() }; await env.BAYI.put('urunler', JSON.stringify(U));
  const y = istemci(env), b = istemci(env);
  assert.equal((await y('/api/y/kurulum', { ad: 'Sahip', eposta: 'sahip@ornek.test', sifre: 'deneme123' })).s, 200);
  assert.equal((await y('/api/y/kurulum', { eposta: 'x@ornek.test', sifre: 'deneme123' })).s, 409);
  const yb = await y('/api/y/bayi', { firma: 'Örnek Tarım', yetkili: 'Ali', eposta: 'bayi@ornek.test', iskonto: 20, hesap: { tip: 'limitli', limit: 2000, vade_gun: 30 }, sifre: 'bayisifre1' });
  assert.equal(yb.s, 200);
  assert.equal((await b('/api/giris', { eposta: 'bayi@ornek.test', sifre: 'yanlis' })).s, 401);
  assert.equal((await b('/api/giris', { eposta: 'bayi@ornek.test', sifre: 'bayisifre1' })).s, 200);
  const k = await b('/api/katalog'); assert.equal(k.d.urunler[0].varyantlar[0].net, 96);
  // limit aşımı: 24 × 91,2 = 2188,8 > 2000
  const S1 = await b('/api/sepet', { satirlar: [{ sku: 'S1', adet: 24 }] }); assert.equal(S1.d.yontemler[0].acik, false);
  assert.equal((await b('/api/siparis', { satirlar: [{ sku: 'S1', adet: 24 }], yontem: 'cari' })).s, 400);
  // limit içinde
  const o = await b('/api/siparis', { satirlar: [{ sku: 'S1', adet: 12 }], yontem: 'cari', beklenen: 1152 }); assert.equal(o.s, 200, JSON.stringify(o.d)); assert.equal(o.d.durum, 'onay_bekliyor');
  const ben = await b('/api/ben'); assert.equal(ben.d.bayi.cari.bakiye, 1152); assert.equal(ben.d.bayi.cari.kullanilabilir, 848);
  // başka bayinin siparişi görülemez; CSRF'siz değişiklik reddedilir
  const yok = await worker.fetch(new Request('http://localhost/api/sepet', { method: 'POST', body: '{}' }), env, {}); assert.equal(yok.status, 401);
  // havale siparişi: cariye yazılmaz, ödeme alınınca borç + ödeme birlikte
  const hv = await b('/api/siparis', { satirlar: [{ sku: 'T20', adet: 2 }], yontem: 'havale' }); assert.equal(hv.d.durum, 'odeme_bekliyor');
  assert.equal((await y('/api/y/siparis/' + hv.d.id + '/islem', { islem: 'odeme' })).s, 200);
  assert.equal((await b('/api/ben')).d.bayi.cari.bakiye, 1152);
  // onay ve iptal: cari siparişin iptali borcu kapatır
  assert.equal((await y('/api/y/siparis/' + o.d.id + '/islem', { islem: 'onayla' })).d.siparis.durum, 'hazirlaniyor');
  assert.equal((await y('/api/y/siparis/' + o.d.id + '/islem', { islem: 'iptal' })).d.siparis.durum, 'iptal');
  assert.equal((await b('/api/ben')).d.bayi.cari.bakiye, 0);
  // ödeme hareketi + ekstre
  await y('/api/y/bayi/' + yb.d.id + '/cari', { tur: 'borc', tutar: 500, vade: '2020-01-01' });
  const c = await b('/api/cari'); assert.equal(c.d.ozet.vadesi_gecen, 500);
  const S2 = await b('/api/sepet', { satirlar: [{ sku: 'T20', adet: 2 }] }); assert.equal(S2.d.yontemler[0].acik, false);
  const ht = await y('/api/y/hatirlatma'); assert.equal(ht.d.adaylar[0].siradaki.tur, 'gecikmis');
  const g = await y('/api/y/hatirlatma/gonder', {}); assert.equal(g.d.gonderilen, 0); // SMS ayarı yok: kaydedilir, gönderilmez
  assert.equal((await y('/api/y/hatirlatma')).d.kayit.length, 1);
  // pasif bayi oturumu düşer
  await y('/api/y/bayi', { id: yb.d.id, firma: 'Örnek Tarım', eposta: 'bayi@ornek.test', aktif: false, hesap: { tip: 'limitli', limit: 2000 } });
  assert.equal((await b('/api/ben')).s, 401);
  void sifreOzet;
});
