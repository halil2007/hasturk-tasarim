// HasTürk Bayi örnek verisi: 3 kurgusal bayi (gerçek müşteri değil), cari hareketleri ve birkaç sipariş.
// Çıktı: KV'ye yazılacak [{ key, value }] listesi. Şifreler her çalıştırmada rastgele üretilir ve yalnız ekrana yazılır.
// Kullanım: node scripts/hasturk-bayi-demo.mjs <urunler.json> <çıktı.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { sepetHesap } from '../src/hasturk-bayi/fiyat.js';

const [, , URUN, CIKTI] = process.argv;
const U = JSON.parse(readFileSync(URUN, 'utf8')), GUN = 86400000, simdi = Date.now();
const tz = (t) => (9e12 - t).toString(36).padStart(9, '0');
const id = (t = simdi) => tz(t) + randomBytes(3).toString('hex');
const ozet = (s) => { const tuz = randomBytes(16); return { tuz: tuz.toString('base64'), tur: 100000, ozet: pbkdf2Sync(s, tuz, 100000, 32, 'sha256').toString('base64') }; };
const sifre = () => 'Demo' + randomBytes(4).toString('hex') + '7';
const sku = (re, v) => { const u = U.find((x) => re.test(x.ad)); if (!u) return null; const w = u.varyantlar.find((x) => !v || x.ad === v) || u.varyantlar[0]; return w.sku; };

const B = [
  { firma: 'Yeşilova Tarım Market (Örnek)', yetkili: 'Örnek Yetkili', eposta: 'yesilova@ornek-bayi.test', il: 'Antalya', ilce: 'Kumluca', iskonto: 20, marka_iskonto: {}, hesap: { tip: 'limitli', limit: 100000, vade_gun: 30, vade_engel: true } },
  { firma: 'Bereket Zirai Ürünler (Örnek)', yetkili: 'Örnek Yetkili', eposta: 'bereket@ornek-bayi.test', il: 'Konya', ilce: 'Selçuklu', mahalle: 'Bosna Hersek Mahallesi', iskonto: 30, marka_iskonto: { 'Hastürk Gübre': 32 }, kategori_iskonto: { Tohumlar: 20 }, dropship: true, hesap: { tip: 'sinirsiz', limit: 0, vade_gun: 60, vade_engel: false } },
  { firma: 'Çiçekli Bahçe Peyzaj (Örnek)', yetkili: 'Örnek Yetkili', eposta: 'cicekli@ornek-bayi.test', il: 'İzmir', ilce: 'Bornova', iskonto: 15, marka_iskonto: {}, hesap: { tip: 'pesin', limit: 0, vade_gun: 0, vade_engel: true } },
];
const K = [], L = [], sifreler = [];
const put = (key, value) => K.push({ key, value: typeof value === 'string' ? value : JSON.stringify(value) });
let no = 1000;
const siparis = (b, satirlar, yontem, durum, t, ek = {}) => {
  const S = sepetHesap(U, b, satirlar.filter((x) => x.sku), {}); const x = { id: id(t), no: 'B' + new Date(t).getUTCFullYear() + '-' + String(++no).padStart(6, '0'), bid: b.id, firma: b.firma, t, yontem, durum,
    kalemler: S.kalemler.map(({ kural, sonraki, hata, ...k }) => k), toplam: { liste: S.liste, iskonto: S.iskonto, ara: S.ara, kdv: S.kdv, kargo: 0, genel: S.genel, adet: S.adet }, adres: b.adresler[0], not: '',
    vade: yontem === 'cari' ? t + b.hesap.vade_gun * GUN : null, odeme: yontem === 'cari' ? null : { durum: durum === 'odeme_bekliyor' ? 'bekliyor' : 'alindi', t }, gecmis: [{ t, olay: 'Sipariş verildi', kim: b.firma }], ...ek };
  put('siparis:' + x.id, x); L.push({ id: x.id, no: x.no, bid: b.id, firma: b.firma, t, durum, yontem, genel: x.toplam.genel, adet: x.toplam.adet }); (b._s = b._s || []).unshift(x.id); return x;
};
for (const [i, v] of B.entries()) {
  const s = sifre(), b = { ...v, id: id(simdi - (i + 1) * 1000), t: simdi - 90 * GUN, aktif: true, tel: '', vergi_dairesi: '', vergi_no: '', ozel_fiyat: {}, sifre: ozet(s), adresler: [{ id: 'a1', baslik: 'Depo', ad: v.yetkili, tel: '', il: v.il, ilce: v.ilce, mahalle: v.mahalle || '', adres: 'Örnek Mah. Deneme Sok. No:1' }] };
  sifreler.push([b.eposta, s]);
  const H = [];
  if (i === 0) { // vadesi geçmiş borcu olan limitli bayi
    const o1 = siparis(b, [{ sku: sku(/^HG Çiçek Toprağı$/, '20 Lt'), adet: 50 }, { sku: sku(/Hümix/, '1 Lt'), adet: 24 }], 'cari', 'teslim', simdi - 45 * GUN);
    H.push({ id: id(o1.t), t: o1.t, tur: 'siparis', borc: o1.toplam.genel, alacak: 0, vade: o1.vade, aciklama: 'Sipariş ' + o1.no, ref: o1.id });
    H.push({ id: id(simdi - 20 * GUN), t: simdi - 20 * GUN, tur: 'odeme', borc: 0, alacak: Math.round(o1.toplam.genel * 0.4), vade: null, aciklama: 'Havale', ref: null });
    const o2 = siparis(b, [{ sku: sku(/Fide Toprağı$/, '40 Lt'), adet: 20 }, { sku: sku(/Tarım Perliti$/, '40 Lt'), adet: 10 }], 'cari', 'hazirlaniyor', simdi - 2 * GUN);
    H.push({ id: id(o2.t), t: o2.t, tur: 'siparis', borc: o2.toplam.genel, alacak: 0, vade: o2.vade, aciklama: 'Sipariş ' + o2.no, ref: o2.id });
  } else if (i === 1) { // vadesi yaklaşan, limitsiz
    const o1 = siparis(b, [{ sku: sku(/^HasTürk Solucan Gübresi/, '20 Kg'), adet: 40 }, { sku: sku(/^HasTürk Sıvı Solucan/, '5 Lt'), adet: 24 }], 'cari', 'teslim', simdi - 56 * GUN);
    H.push({ id: id(o1.t), t: o1.t, tur: 'siparis', borc: o1.toplam.genel, alacak: 0, vade: o1.vade, aciklama: 'Sipariş ' + o1.no, ref: o1.id });
    const o2 = siparis(b, [{ sku: sku(/Organik Sebze Yetiştirme/, '40 Lt'), adet: 60 }], 'cari', 'onay_bekliyor', simdi - GUN);
    H.push({ id: id(o2.t), t: o2.t, tur: 'siparis', borc: o2.toplam.genel, alacak: 0, vade: o2.vade, aciklama: 'Sipariş ' + o2.no, ref: o2.id });
  } else { // peşin bayi: ödeme bekleyen havale siparişi
    const o1 = siparis(b, [{ sku: sku(/Gül Toprağı/, '10 Lt'), adet: 12 }], 'havale', 'teslim', simdi - 30 * GUN);
    H.push({ id: id(o1.t), t: o1.t, tur: 'siparis', borc: o1.toplam.genel, alacak: 0, vade: o1.t, aciklama: 'Sipariş ' + o1.no, ref: o1.id }, { id: id(o1.t + 1), t: o1.t + 1, tur: 'odeme', borc: 0, alacak: o1.toplam.genel, vade: null, aciklama: 'Sipariş ' + o1.no + ' ödemesi (Havale / EFT)', ref: o1.id });
    siparis(b, [{ sku: sku(/Kaktüs ve Sukulent Toprağı/, '5 Lt'), adet: 24 }], 'havale', 'odeme_bekliyor', simdi - 3 * 3600e3);
  }
  put('cari:' + b.id, H); put('bayi-siparis:' + b.id, b._s || []); delete b._s;
  put('bayi:' + b.id, b); put('bayi-eposta:' + b.eposta, b.id);
}
L.sort((a, b) => b.t - a.t); put('siparis-liste', L); put('sayac:siparis', String(no));
put('basvuru:' + id(simdi - 3600e3), { id: K.length + 'x', t: simdi - 3600e3, firma: 'Anadolu Fidancılık (Örnek başvuru)', yetkili: 'Örnek Kişi', tel: '', eposta: 'anadolu@ornek-bayi.test', il: 'Bursa', vergi_no: '', not: 'Fidanlığımız için toprak ve gübre alımı yapmak istiyoruz.', durum: 'yeni' });
// başvuru kimliği anahtarla aynı olsun
{ const b = K[K.length - 1]; const v = JSON.parse(b.value); v.id = b.key.slice(8); b.value = JSON.stringify(v); }
put('ayar', { firma: 'HasTürk Gübre', telefon: '', eposta: '', duyuru: 'Bu bir deneme sistemidir: bayiler ve siparişler örnektir.', min_siparis: 1000, kargo: { ucret: 0, esik: 0 }, havale_acik: true, kart_acik: false, tahsilat: { acik: false, adres: '', anahtar: '' }, dropship_kargo_ucreti: 90, dropship_etiket_ucreti: 15, havale: { hesaplar: [] }, stok_engel: false, cari_onay: 'elle', hatirlatma: { acik: true, once_gun: 3, tekrar_gun: 7, sms: true }, sms: { kullanici: '', sifre: '', baslik: '' } });
// Yönetici (sahip): açık adreste ilk kurulum sayfası başkasına kalmasın diye hazır gelir; şifresi yönetimden değiştirilir
{ const s = sifre(), y = { id: id(simdi - 5000), ad: 'Yönetici', eposta: 'yonetim@ornek-bayi.test', rol: 'sahip', aktif: true, sifre: ozet(s), t: simdi }; put('yonetici:' + y.id, y); put('yonetici-eposta:' + y.eposta, y.id); sifreler.unshift([y.eposta + ' (yönetim)', s]); }
// Kurgusal tedarikçi (dropshipping deposu): Bahçe Yatakları ve Kuleleri'nden ilk 4 ürün ona atanır, alış = liste KDV hariçin %55'i
{ const s = sifre(), t = { id: id(simdi - 6000), ad: 'Örnek Tedarik Deposu (Örnek)', yetkili: 'Örnek Depo Sorumlusu', eposta: 'depo@ornek-tedarik.test', tel: '', il: 'Bursa', ilce: 'Nilüfer', aktif: true, notlar: 'Kurgusal tedarikçi; demo verisi.', sifre: ozet(s), t: simdi };
  put('tedarikci:' + t.id, t); put('tedarikci-eposta:' + t.eposta, t.id); sifreler.push([t.eposta + ' (tedarikçi)', s]);
  const sec = U.filter((u) => u.kategori === 'Bahçe Yatakları ve Kuleleri' && u.aktif !== false).slice(0, 4);
  for (const u of sec) { u.tedarikci_id = t.id; for (const v of u.varyantlar) { v.alis = Math.round((v.liste / (1 + (u.kdv ?? 20) / 100)) * 0.55 * 100) / 100; v.alis_kdv = u.kdv ?? 20; } }
  if (sec.length) put('urunler', U); }
writeFileSync(CIKTI, JSON.stringify(K));
console.log(K.length + ' kayıt yazıldı. Örnek bayi girişleri (yalnız burada görünür):');
for (const [e, s] of sifreler) console.log('  ' + e + '  ' + s);
