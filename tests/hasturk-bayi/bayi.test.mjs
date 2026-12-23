// HasTürk Bayi: fiyat, adet kuralı, cari ve uçtan uca sipariş akışı (sahte KV ile)
import test from 'node:test';
import assert from 'node:assert/strict';
import { birim, kuralAl, adetHatasi, adetDuzelt, sepetHesap, etkinBayi, urunDisa, gorselListe } from '../../src/hasturk-bayi/fiyat.js';
import { cariOzet, kullanilabilir, yontemler, hatirlatmaAdayi, yaslandirma, odemeAnaliz } from '../../src/hasturk-bayi/cari.js';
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

test('grup fiyatı: bayide boş alan grubun değerini alır', () => {
  const g = { iskonto: 25, marka_iskonto: { HG: 35 }, ozel_fiyat: { T20: 150 } };
  const e = etkinBayi({ iskonto: null, grup: 'g1', marka_iskonto: {}, ozel_fiyat: {} }, g);
  assert.equal(e.iskonto, 25); assert.equal(e.marka_iskonto.HG, 35); assert.equal(e.ozel_fiyat.T20, 150);
  const e2 = etkinBayi({ iskonto: 10, grup: 'g1', marka_iskonto: { HG: 5 }, ozel_fiyat: { T20: 140 } }, g);
  assert.equal(e2.iskonto, 10); assert.equal(e2.marka_iskonto.HG, 5); assert.equal(e2.ozel_fiyat.T20, 140);
  assert.equal(etkinBayi({ iskonto: '' }, null).iskonto, 0);
  assert.equal(birim(U[0], U[0].varyantlar[0], e, 12).net, 90);
});
test('görseller: liste yoksa ana görsel, urunDisa taşır', () => {
  assert.deepEqual(gorselListe({ img: 'a/b.jpg' }), ['a/b.jpg']);
  assert.deepEqual(gorselListe({ img: 'a/b.jpg', gorseller: ['x/y.jpg', 'https://ornek.test/z.jpg'] }), ['x/y.jpg', 'https://ornek.test/z.jpg']);
  assert.deepEqual(urunDisa({ ...U[1], img: 'a/b.jpg' }, {}).gorseller, ['a/b.jpg']);
});
test('yaşlandırma ve ödeme analizi', () => {
  const now = Date.UTC(2026, 11, 23);
  const H = [{ t: now - 100 * GUN, borc: 1000, vade: now - 95 * GUN }, { t: now - 60 * GUN, borc: 300, vade: now - 45 * GUN }, { t: now - 20 * GUN, borc: 200, vade: now - 5 * GUN }, { t: now - 5 * GUN, borc: 400, vade: now + 25 * GUN }, { t: now - 70 * GUN, alacak: 600, tur: 'odeme' }];
  const Y = yaslandirma(cariOzet(H, now), now);
  assert.equal(Y.g90p, 400); assert.equal(Y.g60, 300); assert.equal(Y.g30, 200); assert.equal(Y.vadesiz, 400); assert.equal(Y.g90, 0);
  const A = odemeAnaliz(H);
  assert.equal(A.son_odeme.tutar, 600); assert.equal(A.ort_odeme_gun, 30);
  assert.equal(odemeAnaliz([{ t: now, borc: 100 }]).son_odeme, null);
});

async function kurulu() {
  const env = { BAYI: kv() }; await env.BAYI.put('urunler', JSON.stringify(U));
  const y = istemci(env), b = istemci(env);
  await y('/api/y/kurulum', { ad: 'Sahip', eposta: 'sahip@ornek.test', sifre: 'deneme123' });
  return { env, y, b };
}
test('yönetim: grup CRUD, grup fiyatı bayiye yansır, bayi limitsiz ve grup alanlarını görmez', async () => {
  const { y, b } = await kurulu();
  const g = await y('/api/y/grup', { ad: 'A grubu', iskonto: 25, marka_iskonto: { HG: 40 }, ozel_fiyat: {} }); assert.equal(g.s, 200, JSON.stringify(g.d));
  assert.equal((await y('/api/y/grup', { ad: 'a GRUBU' })).s, 400);
  const yb = await y('/api/y/bayi', { firma: 'Grup Bayi', eposta: 'g@ornek.test', grup: g.d.grup.id, iskonto: null, bolge: 'Ege', temsilci: 'Ayşe', kisiler: [{ ad: 'Veli', gorev: 'Muhasebe', tel: '05000000000', eposta: 'v@ornek.test' }], hesap: { tip: 'sinirsiz', vade_gun: 30 }, sifre: 'bayisifre1' });
  assert.equal(yb.s, 200, JSON.stringify(yb.d));
  assert.equal((await y('/api/y/grup/' + g.d.grup.id, null, 'DELETE')).s, 400); // bayisi olan grup silinmez
  const yd = await y('/api/y/bayi/' + yb.d.id); assert.equal(yd.d.bayi.grup, g.d.grup.id); assert.equal(yd.d.bayi.hesap.tip, 'sinirsiz'); assert.equal(yd.d.bayi.kisiler.length, 1);
  await b('/api/giris', { eposta: 'g@ornek.test', sifre: 'bayisifre1' });
  const k = await b('/api/katalog');
  assert.equal(k.d.urunler.find((u) => u.id === 'u1').varyantlar[0].net, 90); // grup %25
  assert.equal(k.d.urunler.find((u) => u.id === 'u2').varyantlar[0].net, 144); // HG %40
  const ben = JSON.stringify((await b('/api/ben')).d);
  assert.ok(!/limitsiz|sinirsiz/i.test(ben)); assert.ok(!/"grup"|temsilci|kisiler|Muhasebe/.test(ben));
  const G = await y('/api/y/gruplar'); assert.equal(G.d.gruplar[0].bayi_sayisi, 1);
  await y('/api/y/bayi', { ...yd.d.bayi, grup: '', iskonto: 0, sifre: undefined });
  assert.equal((await y('/api/y/grup/' + g.d.grup.id, null, 'DELETE')).s, 200);
});
test('yönetim: ürün ekle, düzenle, SKU tekilliği, görsel denetimi, toplu fiyat, sil', async () => {
  const { y } = await kurulu();
  const yeni = { ad: 'Yeni Ürün', marka: 'HG', kategori: 'Topraklar', kdv: 20, aktif: true, aciklama: 'Satır 1\nSatır 2', gorseller: ['https://ornek.test/a.jpg'], varyantlar: [{ sku: 'Y1', ad: '10 Lt', liste: 100, stok: 5 }], kural: { koli: 6, min: 6, adim: 6, kademe: [{ min: 12, iskonto: 4 }] } };
  const r = await y('/api/y/urun', yeni); assert.equal(r.s, 200, JSON.stringify(r.d));
  const id = r.d.urun.id; assert.equal(r.d.urun.img, 'https://ornek.test/a.jpg'); assert.equal(r.d.urun.aciklama, 'Satır 1\nSatır 2');
  assert.equal((await y('/api/y/urun', { ...yeni, varyantlar: [{ sku: 'S1', liste: 10 }] })).s, 400); // başka üründe var
  assert.equal((await y('/api/y/urun', { ...yeni, varyantlar: [{ sku: 'Z', liste: 1 }, { sku: 'Z', liste: 2 }] })).s, 400);
  assert.equal((await y('/api/y/urun', { ...yeni, gorseller: ['javascript:alert(1)'] })).s, 400);
  assert.equal((await y('/api/y/urun', { ...yeni, ad: '' })).s, 400);
  assert.equal((await y('/api/y/urun', { ...yeni, id, ad: 'Adı değişti' })).d.urun.ad, 'Adı değişti');
  const t = await y('/api/y/urunler/toplu', { ids: [id, 'u2'], fiyat_yuzde: 10, kural: { min: 2 } }); assert.equal(t.s, 200, JSON.stringify(t.d));
  const L = (await y('/api/y/urunler')).d.urunler;
  assert.equal(L.find((u) => u.id === id).varyantlar[0].liste, 110); assert.equal(L.find((u) => u.id === 'u2').varyantlar[0].liste, 264);
  assert.equal(L.find((u) => u.id === id).kural.koli, 6); assert.equal(L.find((u) => u.id === id).kural.min, 2);
  const o = await y('/api/y/onizleme', { kdv: 20, marka: 'HG', kural: { kademe: [{ min: 10, iskonto: 5 }] }, iskonto: 20, varyantlar: [{ sku: 'Q', liste: 100 }] }); assert.equal(o.s, 200);
  assert.equal((await y('/api/y/urun/' + id, null, 'DELETE')).s, 200);
  assert.ok(!(await y('/api/y/urunler')).d.urunler.some((u) => u.id === id));
});
test('yönetim: manuel sipariş, zorla, kısmi sevkiyat, otomatik kayıt silinmez, özet', async () => {
  const { y } = await kurulu();
  const yb = await y('/api/y/bayi', { firma: 'Örnek', eposta: 'o@ornek.test', iskonto: 0, hesap: { tip: 'limitli', limit: 100000, vade_gun: 30, vade_engel: true }, sifre: 'bayisifre1' });
  const on = await y('/api/y/sepet', { bid: yb.d.id, satirlar: [{ sku: 'T20', adet: 4 }] }); assert.equal(on.s, 200); assert.equal(on.d.genel, 960);
  const s = await y('/api/y/siparis', { bid: yb.d.id, satirlar: [{ sku: 'T20', adet: 4 }, { sku: 'S1', adet: 12 }], yontem: 'cari' }); assert.equal(s.s, 200, JSON.stringify(s.d));
  assert.equal((await y('/api/y/siparis/' + s.d.id)).d.siparis.kaynak, 'yonetim');
  await y('/api/y/siparis/' + s.d.id + '/islem', { islem: 'onayla' });
  const k1 = await y('/api/y/siparis/' + s.d.id + '/islem', { islem: 'kargo', firma: 'Aras Kargo', takip: '1', kalemler: [{ sku: 'T20', adet: 2 }] });
  assert.equal(k1.s, 200, JSON.stringify(k1.d)); assert.equal(k1.d.siparis.durum, 'hazirlaniyor'); assert.equal(k1.d.siparis.sevkiyatlar.length, 1);
  const k2 = await y('/api/y/siparis/' + s.d.id + '/islem', { islem: 'kargo', firma: 'Aras Kargo', takip: '2', kalemler: [{ sku: 'T20', adet: 9 }, { sku: 'S1', adet: 12 }] });
  assert.equal(k2.d.siparis.durum, 'kargoda'); assert.equal(k2.d.siparis.sevkiyatlar[1].kalemler.find((x) => x.sku === 'T20').adet, 2); // kalanla sınırlı
  // otomatik (siparişe bağlı) cari kaydı silinemez, elle girilen silinir
  const d = await y('/api/y/bayi/' + yb.d.id); const oto = d.d.hareketler.find((x) => x.ref);
  assert.equal((await y('/api/y/bayi/' + yb.d.id + '/hareket/' + oto.id, null, 'DELETE')).s, 400);
  const el = await y('/api/y/bayi/' + yb.d.id + '/cari', { tur: 'borc', tutar: 50, vade: '2020-01-01' });
  assert.equal((await y('/api/y/bayi/' + yb.d.id + '/hareket/' + el.d.hareket.id, null, 'DELETE')).s, 200);
  // vadesi geçen borç: normalde engellenir, zorla ile açılır
  await y('/api/y/bayi/' + yb.d.id + '/cari', { tur: 'borc', tutar: 100, vade: '2020-01-01' });
  assert.equal((await y('/api/y/siparis', { bid: yb.d.id, satirlar: [{ sku: 'T20', adet: 2 }], yontem: 'cari' })).s, 400);
  const z = await y('/api/y/siparis', { bid: yb.d.id, satirlar: [{ sku: 'T20', adet: 2 }], yontem: 'cari', zorla: true }); assert.equal(z.s, 200, JSON.stringify(z.d));
  const oz = await y('/api/y/ozet?aralik=7'); assert.equal(oz.s, 200); assert.equal(oz.d.seri.length, 7); assert.ok(oz.d.donem.tutar > 0); assert.equal(oz.d.gecikmis, 100);
  assert.equal((await y('/api/y/ozet?aralik=bugun')).d.seri.length, 24);
  const c = await y('/api/y/cari'); assert.equal(c.d.toplam.vadesi_gecen, 100);
  const rz = await y('/api/y/rozet'); assert.equal(rz.s, 200); assert.equal(typeof rz.d.onay, 'number');
});
