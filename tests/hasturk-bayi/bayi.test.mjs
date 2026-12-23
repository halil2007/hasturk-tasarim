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
  const f = async (yol, govde, yontem) => {
    const r = await worker.fetch(new Request('http://localhost' + yol, { method: yontem || (govde ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', 'X-CSRF': csrf, Cookie: Object.entries(cerez).map(([k, v]) => k + '=' + v).join('; ') }, body: govde ? JSON.stringify(govde) : undefined }), env, { waitUntil() {} });
    const sc = r.headers.get('Set-Cookie'); if (sc) { const [kv_] = sc.split(';'); const [k, v] = kv_.split('='); cerez[k] = v; }
    const d = await r.json(); if (d.csrf) csrf = d.csrf; return { s: r.status, d };
  };
  // ham gövde ve yanıt (dosya yükleme/indirme)
  f.ham = async (yol, govde, basliklar = {}, yontem = 'POST') => worker.fetch(new Request('http://localhost' + yol, { method: yontem, headers: { 'X-CSRF': csrf, Cookie: Object.entries(cerez).map(([k, v]) => k + '=' + v).join('; '), ...basliklar }, body: govde }), env, { waitUntil() {} });
  return f;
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

// ======================= kategori iskontosu, dropshipping, kart ödemesi, tedarikçi, adres =======================
import { bayiIskonto, iskontoOzet } from '../../src/hasturk-bayi/fiyat.js';
import { hmacHex } from '../../src/hasturk-bayi/yardimci.js';
const U2 = [...U, { id: 'u3', ad: 'Domates Tohumu', slug: 'domates', marka: 'HG', kategori: 'Tohumlar', kdv: 20, varyantlar: [{ sku: 'D1', ad: '10 gr', liste: 100, alis: 40, alis_kdv: 20 }], kural: {} },
  { id: 'u4', ad: 'Gizli Ürün', slug: 'gizli', marka: 'X', kategori: 'Galvaniz', kdv: 20, varyantlar: [{ sku: 'G1', liste: 50 }], kural: {} }];

test('iskonto önceliği: bayi kategori > grup kategori > bayi marka > grup marka > kategori varsayılanı > genel', () => {
  const K = [{ ad: 'Tohumlar', iskonto: 20 }, { ad: 'Topraklar', iskonto: 12 }];
  const u = (kategori, marka) => ({ kategori, marka });
  const g = { iskonto: 25, kategori_iskonto: { Topraklar: 18 }, marka_iskonto: { HG: 35 } };
  const e = etkinBayi({ iskonto: null, grup: 'g', kategori_iskonto: { Tohumlar: 30 }, marka_iskonto: { Z: 7 } }, g, K);
  assert.deepEqual(bayiIskonto(e, u('Tohumlar', 'HG')), { oran: 30, kaynak: 'kategori' }); // bayi kategori marka oranını da geçer
  assert.equal(bayiIskonto(e, u('Topraklar', 'HG')).oran, 18); // grup kategori > grup marka
  assert.equal(bayiIskonto(e, u('Gübreler', 'Z')).oran, 7); // bayi marka
  assert.equal(bayiIskonto(e, u('Gübreler', 'HG')).oran, 35); // grup marka
  const e2 = etkinBayi({ iskonto: 30 }, null, K);
  assert.deepEqual(bayiIskonto(e2, u('Tohumlar', 'HG')), { oran: 20, kaynak: 'kategori_varsayilan' }); // varsayılan > genel
  assert.equal(bayiIskonto(e2, u('Gübreler', 'HG')).oran, 30);
  assert.equal(bayiIskonto(etkinBayi({ iskonto: 10, marka_iskonto: { HG: 15 } }, null, K), u('Tohumlar', 'HG')).oran, 15); // marka > varsayılan
  assert.equal(bayiIskonto(etkinBayi({ iskonto: null }, g, []), u('Gübreler', 'Q')).oran, 25); // grup genel
  assert.equal(birim({ kdv: 20, kategori: 'Tohumlar', marka: 'HG' }, { sku: 'x', liste: 100 }, e2, 1).net, 80);
  assert.deepEqual(iskontoOzet(e2, K.map((k) => ({ ...k, gorunur: true }))), { genel: 30, kategori: { Tohumlar: 20, Topraklar: 12 }, marka: {} });
});

const ADRES = { il: 'Konya', ilce: 'Selçuklu', mahalle: 'Bosna Hersek Mahallesi', adres: 'Deneme Sok. No:1' };
async function kurulu2(ek = {}) {
  const env = { BAYI: kv() }; await env.BAYI.put('urunler', JSON.stringify(U2));
  await env.BAYI.put('adres:iller', JSON.stringify([['42', 'Konya'], ['06', 'Ankara']]));
  await env.BAYI.put('adres:42', JSON.stringify({ Selçuklu: [['Bosna Hersek Mahallesi', '42060'], ['Yazır Mahallesi', '42250']], Meram: [['Alavardı Mahallesi', '42090']] }));
  const y = istemci(env), b = istemci(env);
  await y('/api/y/kurulum', { ad: 'Sahip', eposta: 'sahip@ornek.test', sifre: 'deneme123' });
  const yb = await y('/api/y/bayi', { firma: 'Dropship Bayi', eposta: 'd@ornek.test', iskonto: 10, hesap: { tip: 'sinirsiz', vade_gun: 30 }, sifre: 'bayisifre1', dropship: true, adresler: [{ baslik: 'Depo', ad: 'Ali', ...ADRES }], ...ek });
  assert.equal(yb.s, 200, JSON.stringify(yb.d));
  await b('/api/giris', { eposta: 'd@ornek.test', sifre: 'bayisifre1' });
  return { env, y, b, bid: yb.d.id };
}
const ham = async (env, yol, govde, basliklar, yontem = 'POST', csrf = '') => worker.fetch(new Request('http://localhost' + yol, { method: yontem, headers: basliklar, body: govde }), env, { waitUntil() {} });

test('adres: il/ilçe/mahalle doğrulanır, posta kodu veriden gelir, /adres uçları', async () => {
  const { env, y, b } = await kurulu2();
  const d = (await y('/api/y/bayi/' + (await y('/api/y/bayiler')).d.bayiler[0].id)).d.bayi;
  assert.equal(d.adresler[0].posta_kodu, '42060');
  assert.equal((await b('/api/adres', { adresler: [{ baslik: 'X', ...ADRES, mahalle: 'Yok Mahallesi' }] })).s, 400);
  assert.equal((await b('/api/adres', { adresler: [{ baslik: 'X', ...ADRES, ilce: 'Meram' }] })).s, 400); // mahalle başka ilçede
  assert.equal((await b('/api/adres', { adresler: [{ baslik: 'X', ...ADRES, ilce: 'meram', mahalle: 'Alavardı Mahallesi' }] })).d.adresler[0].ilce, 'Meram');
  assert.equal((await b('/api/basvuru', { firma: 'F', yetkili: 'Y', tel: '05321234567', eposta: 'f@ornek.test', kvkk: 1, il: 'Ankara', ilce: 'Çankaya', mahalle: 'X', adres: 'A' })).s, 400);
  assert.equal((await b('/api/basvuru', { firma: 'F', yetkili: 'Y', tel: '05321234567', eposta: 'f@ornek.test', kvkk: 1, ...ADRES })).s, 200);
  const r = await ham(env, '/adres/42.json', undefined, {}, 'GET'); assert.equal(r.status, 200); assert.match(r.headers.get('Cache-Control'), /max-age=86400/);
  assert.equal((await ham(env, '/adres/99.json', undefined, {}, 'GET')).status, 404);
});

test('kategoriler: varsayılan iskonto, gizli kategori katalogda yok, /ben iskontolar, toplu kategori iskontosu', async () => {
  const { y, b, bid } = await kurulu2();
  const K = (await y('/api/y/kategoriler')).d.kategoriler; assert.ok(K.find((k) => k.ad === 'Tohumlar').urun === 1);
  const yeni = K.map((k) => ({ ...k, iskonto: k.ad === 'Tohumlar' ? 20 : null, gorunur: k.ad !== 'Galvaniz' })).reverse();
  assert.equal((await y('/api/y/kategoriler', { kategoriler: yeni })).s, 200);
  const kat = (await b('/api/katalog')).d;
  assert.ok(!kat.urunler.some((u) => u.id === 'u4')); assert.ok(!kat.kategoriler.some((k) => k.ad === 'Galvaniz'));
  assert.equal(kat.urunler.find((u) => u.id === 'u3').varyantlar[0].net, 80); // Tohumlar %20 (genel %10 yerine)
  assert.equal((await b('/api/sepet', { satirlar: [{ sku: 'G1', adet: 1 }] })).d.hatalar.length, 1); // gizli kategori sipariş edilemez
  let ben = (await b('/api/ben')).d.bayi; assert.equal(ben.iskontolar.kategori.Tohumlar, 20); assert.equal(ben.iskontolar.genel, 10); assert.equal(ben.dropship, true);
  assert.ok(!('limitsiz' in ben) && !('grup' in ben));
  assert.equal((await y('/api/y/iskonto/toplu', { oranlar: { Tohumlar: 25 }, bayiler: [bid] })).d.n, 1);
  ben = (await b('/api/ben')).d.bayi; assert.equal(ben.iskontolar.kategori.Tohumlar, 25);
  assert.equal((await b('/api/katalog')).d.urunler.find((u) => u.id === 'u3').varyantlar[0].net, 75);
  await y('/api/y/iskonto/toplu', { oranlar: { Tohumlar: '' }, bayiler: [bid] });
  const g = await y('/api/y/grup', { ad: 'Fidanlıklar', iskonto: 5, kategori_iskonto: { Topraklar: 22 } }); assert.equal(g.d.grup.kategori_iskonto.Topraklar, 22);
  assert.equal((await y('/api/y/iskonto/toplu', { oranlar: { Gübreler: 9 }, grup: g.d.grup.id })).s, 200);
  assert.equal((await y('/api/y/gruplar')).d.gruplar[0].kategori_iskonto.Gübreler, 9);
});

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 10, 1, 2, 3]);
test('dropship: etiket yükleme (tür, boyut, sahiplik), müşteriye ve etiketle gönderim, ücretler, yönetimde görünür', async () => {
  const { env, y, b } = await kurulu2();
  await y('/api/y/ayar', { firma: 'HasTürk', dropship_kargo_ucreti: 90, dropship_etiket_ucreti: 15, havale_acik: true });
  const csrf = (await b('/api/ben')).d.csrf, cerez = (await b('/api/ben')).cerez;
  const yukle = (govde, tip, c = csrf) => b.ham('/api/etiket', govde, { 'Content-Type': tip, 'X-Dosya-Ad': encodeURIComponent('etiket ğ.pdf'), 'X-CSRF': c });
  assert.equal((await yukle(PDF, 'application/pdf', 'yanlis')).status, 403); // CSRF
  assert.equal((await yukle(new Uint8Array([1, 2, 3, 4]), 'application/pdf')).status, 415); // sihirli bayt
  assert.equal((await yukle(PDF, 'text/html')).status, 415);
  assert.equal((await yukle(new Uint8Array(3 * 1024 * 1024 + 10).fill(0x25), 'application/pdf')).status, 413);
  const e = await (await yukle(PDF, 'application/pdf')).json(); assert.equal(e.tur, 'pdf'); assert.equal(e.ad, 'etiket ğ.pdf');
  const dl = await b.ham('/api/etiket/' + e.id, undefined, {}, 'GET'); assert.equal(dl.status, 200); assert.match(dl.headers.get('Content-Disposition'), /attachment/); assert.equal(dl.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(new Uint8Array(await dl.arrayBuffer())[0], 0x25);
  const S = await b('/api/sepet', { satirlar: [{ sku: 'T20', adet: 2 }], teslimat_tip: 'musteri' }); assert.equal(S.d.teslimat_ucreti, 90); assert.equal(S.d.genel, 2 * 216 + 90);
  assert.equal((await b('/api/sepet', { satirlar: [{ sku: 'T20', adet: 2 }], teslimat_tip: 'etiket' })).d.teslimat_ucreti, 15);
  // müşteri adresi doğrulanır
  assert.equal((await b('/api/siparis', { satirlar: [{ sku: 'T20', adet: 2 }], yontem: 'cari', teslimat: { tip: 'musteri', musteri: { ad: 'Son Müşteri', tel: '05321112233', ...ADRES, mahalle: 'Yok' } } })).s, 400);
  assert.equal((await b('/api/siparis', { satirlar: [{ sku: 'T20', adet: 2 }], yontem: 'cari', teslimat: { tip: 'musteri', musteri: { ad: 'Son Müşteri', tel: '123', ...ADRES } } })).s, 400);
  const o1 = await b('/api/siparis', { satirlar: [{ sku: 'T20', adet: 2 }], yontem: 'cari', teslimat: { tip: 'musteri', musteri: { ad: 'Son Müşteri', tel: '05321112233', ...ADRES } } }); assert.equal(o1.s, 200, JSON.stringify(o1.d));
  const o2 = await b('/api/siparis', { satirlar: [{ sku: 'T20', adet: 2 }], yontem: 'cari', teslimat: { tip: 'etiket', etiketler: [e.id], kargo_firma: 'Aras', takip_no: '123' } }); assert.equal(o2.s, 200, JSON.stringify(o2.d));
  assert.equal((await b('/api/siparis', { satirlar: [{ sku: 'T20', adet: 2 }], yontem: 'cari', teslimat: { tip: 'etiket', etiketler: [e.id] } })).s, 400); // etiket ikinci kez kullanılamaz
  const d1 = (await y('/api/y/siparis/' + o1.d.id)).d.siparis; assert.equal(d1.teslimat.musteri.posta_kodu, '42060'); assert.equal(d1.toplam.teslimat, 90);
  const d2 = (await b('/api/siparis/' + o2.d.no)).d.siparis; assert.equal(d2.teslimat.etiketler[0].id, e.id); assert.ok(!JSON.stringify(d2).includes('b64'));
  const L = (await y('/api/y/siparisler?gonderim=musteri')).d.siparisler; assert.equal(L.length, 1); assert.equal(L[0].gonderim, 'musteri');
  const ye = await y.ham('/api/y/etiket/' + e.id, undefined, {}, 'GET'); assert.equal(ye.status, 200);
  // dropship kapalı bayi: yalnız bayiye gönderim, etiket yükleyemez
  const yb2 = await y('/api/y/bayi', { firma: 'Normal', eposta: 'n@ornek.test', iskonto: 0, hesap: { tip: 'sinirsiz' }, sifre: 'bayisifre1' });
  const n = istemci(env); await n('/api/giris', { eposta: 'n@ornek.test', sifre: 'bayisifre1' }); const nc = (await n('/api/ben')).d.csrf;
  assert.equal((await n.ham('/api/etiket', PDF, { 'Content-Type': 'application/pdf', 'X-CSRF': nc })).status, 403);
  assert.equal((await n('/api/siparis', { satirlar: [{ sku: 'T20', adet: 2 }], yontem: 'cari', teslimat: { tip: 'musteri', musteri: { ad: 'A', tel: '05321112233', ...ADRES } } })).s, 400);
  assert.equal((await n.ham('/api/etiket/' + e.id, undefined, {}, 'GET')).status, 404); // başkasının etiketi
  void cerez; void yb2; void ham;
});

// Sahte tahsilat sunucusu
function tahsilatSahte() {
  const T = { linkler: new Map(), durum: new Map(), cagri: [], yetki: 'Bearer anahtar-123' };
  const fetch0 = globalThis.fetch;
  globalThis.fetch = async (url, o = {}) => {
    const u = new URL(String(url)); T.cagri.push(u.pathname);
    if (u.origin !== 'https://tahsilat.test') return fetch0(url, o);
    if ((o.headers || {}).Authorization !== T.yetki) return new Response(JSON.stringify({ hata: 'yetki' }), { status: 401 });
    if (u.pathname === '/api/entegrasyon/odeme-linki') { const v = JSON.parse(o.body); let l = T.linkler.get(v.ref); if (!l) { l = { id: 'od' + (T.linkler.size + 1), ...v }; T.linkler.set(v.ref, l); T.durum.set(l.id, { id: l.id, ref: v.ref, durum: 'bekliyor', tutar: v.tutar, odenen: 0, taksit: 1, kart_son4: '' }); } return new Response(JSON.stringify({ ok: true, id: l.id, url: 'https://tahsilat.test/o/' + l.id, son: Date.now() + 86400e3 })); }
    const m = u.pathname.match(/^\/api\/entegrasyon\/odeme\/(.+)$/); if (m) { const d = T.durum.get(m[1]); return d ? new Response(JSON.stringify(d)) : new Response(JSON.stringify({ hata: 'yok' }), { status: 404 }); }
    return new Response('{}', { status: 404 });
  };
  T.geri = () => { globalThis.fetch = fetch0; };
  return T;
}
const donusUrl = async (id, ref, durum, ts = Date.now(), anahtar = 'anahtar-123') => '/odeme/donus?' + new URLSearchParams({ id, ref, durum, ts: String(ts), imza: await hmacHex('SHA-256', anahtar, `${id}|${ref}|${durum}|${ts}`) });

test('kart ödemesi: ayar, bağlantı testi, link, imzalı dönüş, kötü imza, bildirim tekrarı, tutar uyuşmazlığı, cari kart ödemesi', async () => {
  const T = tahsilatSahte();
  try {
    const { env, y, b, bid } = await kurulu2({ hesap: { tip: 'pesin' } });
    assert.equal((await b('/api/sepet', { satirlar: [{ sku: 'T20', adet: 2 }] })).d.yontemler.find((x) => x.id === 'kart').acik, false);
    assert.equal((await y('/api/y/ayar', { firma: 'HasTürk', tahsilat: { acik: true, adres: 'http://tahsilat.test' } })).s, 400); // https zorunlu
    assert.equal((await y('/api/y/ayar', { firma: 'HasTürk', havale_acik: true, tahsilat: { acik: true, adres: 'https://tahsilat.test', anahtar: 'anahtar-123' } })).s, 200);
    const ay = (await y('/api/y/ayar')).d; assert.equal(ay.tahsilat.anahtar_var, true); assert.ok(!JSON.stringify(ay).includes('anahtar-123'));
    assert.equal((await y('/api/y/tahsilat/test', {})).d.ok, true);
    assert.equal((await y('/api/y/tahsilat/test', { anahtar: 'yanlis' })).d.ok, false);
    const S = await b('/api/sepet', { satirlar: [{ sku: 'T20', adet: 2 }] }); assert.equal(S.d.yontemler.find((x) => x.id === 'kart').acik, true);
    const o = await b('/api/siparis', { satirlar: [{ sku: 'T20', adet: 2 }], yontem: 'kart' }); assert.equal(o.s, 200, JSON.stringify(o.d));
    assert.equal(o.d.durum, 'odeme_bekliyor'); assert.equal(o.d.odeme_url, 'https://tahsilat.test/o/od1');
    const link = T.linkler.get(o.d.no); assert.equal(link.tutar, 432); assert.equal(link.donus_url, 'http://localhost/odeme/donus'); assert.equal(link.aciklama, 'Bayi siparişi ' + o.d.no);
    assert.equal((await b('/api/odeme/' + o.d.no + '/baslat', {})).d.url, 'https://tahsilat.test/o/od1'); // aynı ref aynı link
    // kötü imza ve eski zaman reddedilir
    const kotu = (await donusUrl('od1', o.d.no, 'odendi')).replace(/imza=[0-9a-f]+/, 'imza=' + '0'.repeat(64));
    assert.equal((await ham(env, kotu, undefined, {}, 'GET')).status, 403);
    assert.equal((await ham(env, await donusUrl('od1', o.d.no, 'odendi', Date.now() - 3 * 3600e3), undefined, {}, 'GET')).status, 403);
    // sorguda hâlâ bekliyor: imza doğru olsa da ödeme sayılmaz
    let r = await ham(env, await donusUrl('od1', o.d.no, 'odendi'), undefined, {}, 'GET'); assert.equal(r.status, 302);
    assert.equal(r.headers.get('Location'), '/#/siparis/' + o.d.no + '?odeme=bekliyor');
    assert.equal((await b('/api/siparis/' + o.d.id)).d.siparis.durum, 'odeme_bekliyor');
    // tahsilatta ödendi (3 taksit, vade farkıyla): dönüşte sipariş hazırlanır, cari değişmez, vade farkı borç değil
    T.durum.set('od1', { id: 'od1', ref: o.d.no, durum: 'odendi', tutar: 432, odenen: 460.3, cekilen: 460.3, vade_farki: 28.3, taksit: 3, kart_son4: '4242', odeme_tarihi: Date.now() });
    r = await ham(env, await donusUrl('od1', o.d.no, 'odendi', Math.floor(Date.now() / 1000)), undefined, {}, 'GET'); assert.equal(r.headers.get('Location'), '/#/siparis/' + o.d.no + '?odeme=odendi');
    const s1 = (await y('/api/y/siparis/' + o.d.id)).d.siparis; assert.equal(s1.durum, 'hazirlaniyor'); assert.equal(s1.odeme.durum, 'alindi'); assert.equal(s1.odeme.tahsilat.vade_farki, 28.3); assert.equal(s1.odeme.tahsilat.taksit, 3);
    assert.equal((await b('/api/ben')).d.bayi.cari.bakiye, 0);
    // bildirim: imza denetimi ve tekrar güvenli
    const govde = JSON.stringify({ id: 'od1', ref: o.d.no, durum: 'odendi', tutar: 1, ts: Date.now() });
    assert.equal((await ham(env, '/odeme/bildirim', govde, { 'X-Imza': 'abc' })).status, 401);
    const imza = await hmacHex('SHA-256', 'anahtar-123', govde);
    for (let i = 0; i < 2; i++) assert.equal((await ham(env, '/odeme/bildirim', govde, { 'X-Imza': imza })).status, 200);
    const H = (await y('/api/y/bayi/' + bid)).d.hareketler; assert.equal(H.filter((h) => h.tur === 'odeme').length, 1); assert.equal(H.find((h) => h.tur === 'odeme').alacak, 432);
    // tutar uyuşmazlığı → kontrol
    const o2 = await b('/api/siparis', { satirlar: [{ sku: 'T20', adet: 4 }], yontem: 'kart' }); const id2 = T.linkler.get(o2.d.no).id;
    T.durum.set(id2, { id: id2, ref: o2.d.no, durum: 'odendi', tutar: 100, odenen: 100, taksit: 1 });
    const g2 = JSON.stringify({ id: id2, ref: o2.d.no, durum: 'odendi', tutar: 864, ts: Date.now() });
    assert.equal((await ham(env, '/odeme/bildirim', g2, { 'X-Imza': await hmacHex('SHA-256', 'anahtar-123', g2) })).status, 200);
    const s2 = (await y('/api/y/siparis/' + o2.d.id)).d.siparis; assert.equal(s2.durum, 'odeme_bekliyor'); assert.equal(s2.odeme.durum, 'kontrol');
    assert.equal((await y('/api/y/rozet')).d.kontrol, 1);
    assert.equal((await y('/api/y/siparis/' + o2.d.id + '/odeme-sorgula', {})).d.durum, 'kontrol');
    // cari kartla ödeme: açık bakiye kadar
    await y('/api/y/bayi/' + bid + '/cari', { tur: 'borc', tutar: 500 });
    assert.equal((await b('/api/cari/kart-odeme', { tutar: 600 })).s, 400);
    assert.equal((await b('/api/cari/kart-odeme', { tutar: 0.5 })).s, 400);
    const c = await b('/api/cari/kart-odeme', { tutar: 300 }); assert.equal(c.s, 200, JSON.stringify(c.d));
    const ref = [...T.linkler.keys()].find((k) => k.startsWith('CARI-')), cid = T.linkler.get(ref).id; assert.match(ref, new RegExp('^CARI-' + bid + '-\\d+$'));
    T.durum.set(cid, { id: cid, ref, durum: 'odendi', tutar: 300, odenen: 310, cekilen: 310, vade_farki: 10, taksit: 2, kart_son4: '1111' });
    r = await ham(env, await donusUrl(cid, ref, 'odendi'), undefined, {}, 'GET'); assert.equal(r.headers.get('Location'), '/#/cari?odeme=odendi');
    await ham(env, await donusUrl(cid, ref, 'odendi'), undefined, {}, 'GET'); // tekrar
    assert.equal((await b('/api/ben')).d.bayi.cari.bakiye, 200); // anapara düşer, vade farkı borç değil
  } finally { T.geri(); }
});

test('tedarikçi: alt sipariş onayda açılır, alış fiyatı bayiye gitmez, kapsam, durum eşitleme, tedarikçi carisi', async () => {
  const { env, y, b } = await kurulu2();
  const t1 = await y('/api/y/tedarikci', { ad: 'Depo A', eposta: 'a@ted.test', sifre: 'tedarik123' }); assert.equal(t1.s, 200, JSON.stringify(t1.d));
  const t2 = await y('/api/y/tedarikci', { ad: 'Depo B', eposta: 'b@ted.test', sifre: 'tedarik123' });
  assert.equal((await y('/api/y/urunler/tedarikci', { tedarikci_id: t1.d.id, kategori: 'Tohumlar' })).d.n, 1);
  // alış fiyatı ve tedarikçi bayiye hiçbir uçta gitmez
  const kat = JSON.stringify((await b('/api/katalog')).d) + JSON.stringify((await b('/api/sepet', { satirlar: [{ sku: 'D1', adet: 3 }] })).d);
  assert.ok(!/alis|tedarikci/.test(kat), 'alış bilgisi bayiye sızdı');
  const o = await b('/api/siparis', { satirlar: [{ sku: 'D1', adet: 3 }, { sku: 'T20', adet: 2 }], yontem: 'cari', teslimat: { tip: 'musteri', musteri: { ad: 'Son Müşteri', tel: '05321112233', ...ADRES } } });
  assert.equal(o.s, 200, JSON.stringify(o.d)); assert.ok(!/alis/.test(JSON.stringify((await b('/api/siparis/' + o.d.id)).d)));
  assert.equal(((await env.BAYI.get('tsiparis-liste', 'json')) || []).length, 0); // onaydan önce yok
  await y('/api/y/siparis/' + o.d.id + '/islem', { islem: 'onayla' });
  const det = (await y('/api/y/siparis/' + o.d.id)).d; assert.equal(det.alt_siparisler.length, 1);
  const ts = det.alt_siparisler[0]; assert.equal(ts.id, 'TS-' + o.d.no + '-1'); assert.equal(ts.toplam_alis, 120); assert.equal(ts.satirlar[0].alis_birim, 40);
  const ta = istemci(env), tb = istemci(env);
  assert.equal((await ta('/api/t/giris', { eposta: 'a@ted.test', sifre: 'yanlis' })).s, 401);
  assert.equal((await ta('/api/t/giris', { eposta: 'a@ted.test', sifre: 'tedarik123' })).s, 200); await tb('/api/t/giris', { eposta: 'b@ted.test', sifre: 'tedarik123' });
  const L = (await ta('/api/t/siparisler')).d.siparisler; assert.equal(L.length, 1);
  const tj = JSON.stringify((await ta('/api/t/siparis/' + ts.id)).d);
  assert.ok(!/"net"|"liste"|iskonto|genel|Dropship Bayi/.test(tj), 'tedarikçi bayi fiyatını/firmasını gördü: ' + tj); assert.match(tj, /Son Müşteri/);
  assert.equal((await tb('/api/t/siparis/' + ts.id)).s, 404); // başka tedarikçi göremez
  assert.equal((await tb('/api/t/siparis/' + ts.id + '/islem', { islem: 'hazirlaniyor' })).s, 404);
  assert.equal((await tb('/api/t/siparisler')).d.siparisler.length, 0);
  assert.equal((await ta('/api/y/ozet')).s, 401); // tedarikçi oturumu yönetimi açamaz
  assert.equal((await ta('/api/t/siparis/' + ts.id + '/islem', { islem: 'kargo' })).s, 400); // firma zorunlu
  assert.equal((await ta('/api/t/siparis/' + ts.id + '/islem', { islem: 'kargo', firma: 'Yurtiçi', takip_no: 'Y1' })).s, 200);
  let ana = (await y('/api/y/siparis/' + o.d.id)).d.siparis; assert.equal(ana.durum, 'hazirlaniyor'); // kendi satırımız gönderilmedi
  const k = await y('/api/y/siparis/' + o.d.id + '/islem', { islem: 'kargo', firma: 'Aras', takip: 'A1' }); assert.equal(k.s, 200, JSON.stringify(k.d));
  assert.equal(k.d.siparis.durum, 'kargoda'); assert.equal(k.d.siparis.sevkiyatlar.length, 2);
  assert.equal(k.d.siparis.sevkiyatlar.find((s) => !s.tedarikci_id).kalemler.length, 1); // yalnız kendi satırı
  const oz = (await ta('/api/t/ozet')).d; assert.equal(oz.toplam_odenecek, 144); assert.equal(oz.sayilar.kargoda, 1);
  assert.equal((await y('/api/y/tedarikci/' + t1.d.id + '/odeme', { tutar: 100, aciklama: 'Havale' })).s, 200);
  assert.equal((await ta('/api/t/ozet')).d.toplam_odenecek, 44);
  assert.equal((await ta('/api/t/siparis/' + ts.id + '/islem', { islem: 'teslim' })).s, 200);
  // devretme ve iptal (yönetici)
  const o3 = await b('/api/siparis', { satirlar: [{ sku: 'D1', adet: 1 }], yontem: 'cari' }); await y('/api/y/siparis/' + o3.d.id + '/islem', { islem: 'onayla' });
  const ts3 = 'TS-' + o3.d.no + '-1';
  assert.equal((await y('/api/y/tsiparis/' + ts3 + '/islem', { islem: 'devret', tedarikci_id: t2.d.id })).s, 200);
  assert.equal((await tb('/api/t/siparisler')).d.siparisler.length, 1); assert.equal((await ta('/api/t/siparis/' + ts3)).s, 404);
  await tb('/api/t/siparis/' + ts3 + '/islem', { islem: 'kargo', firma: 'PTT' });
  ana = (await y('/api/y/siparis/' + o3.d.id)).d.siparis; assert.equal(ana.durum, 'kargoda'); // yalnız tedarikçi satırı vardı
  // etiket kapsamı: tedarikçi yalnız kendi alt siparişinin etiketini indirir
  const ben = await b('/api/ben'); const e = await (await b.ham('/api/etiket', PDF, { 'Content-Type': 'application/pdf', 'X-CSRF': ben.d.csrf })).json();
  const o4 = await b('/api/siparis', { satirlar: [{ sku: 'D1', adet: 1 }], yontem: 'cari', teslimat: { tip: 'etiket', etiketler: [e.id] } }); await y('/api/y/siparis/' + o4.d.id + '/islem', { islem: 'onayla' });
  assert.equal((await ta.ham('/api/t/etiket/' + e.id, undefined, {}, 'GET')).status, 200);
  assert.equal((await tb.ham('/api/t/etiket/' + e.id, undefined, {}, 'GET')).status, 404);
  // hareket kaydı
  const HK = (await y('/api/y/hareketler?tip=tedarikci')).d.hareketler; assert.ok(HK.some((h) => /kargoya verildi/.test(h.olay)));
  assert.ok((await y('/api/y/hareketler')).d.hareketler.some((h) => h.kim.tip === 'bayi' && /Sipariş verdi/.test(h.olay)));
});
