// EsnekPOS adaptörü (Elekse / hoppa; lisans sahibi tüzel kişi "Payhoppa Ödeme Kuruluşu A.Ş." olabilir — docs/odeme/esnekpos.md) — Ortak Ödeme Sayfası.
// Kart bilgisi EsnekPOS'un barındırdığı sayfada girilir (CommonPaymentDealer → URL_3DS); sunucumuza gelmez.
// Kaynaklar (developer.esnekpos.com bu oturumda engelli): github.com/codedByCan/Esnekpos_NodeJS (uç noktalar),
//   github.com/FluxWP/FluxWP flx-pos/drivers/class-flxpos-driver-esnekpos.php (ortak sayfa isteği ve ProcessQuery yorumu),
//   github.com/tcgunel/omnipay-esnekpos (yanıt örnekleri), WebSearch: developer-eng.esnekpos.com › Common Payment Page.
// Kimlik bilgisi (MERCHANT, MERCHANT_KEY) istek gövdesinde gider; ayrı imza yoktur.
// DOKÜMANLA DOĞRULA: dönüşteki HASH alanının formülü hiçbir kaynakta yok. Bu yüzden dönüş verisine hiç güvenilmez;
//   karar yalnız sunucudan ProcessQuery ile verilir (STATUS=SUCCESS, RETURN_CODE=0, sipariş no, başarılı satış satırı, tutar).
// Ayar KV "odeme:saglayici:esnekpos": { aktif, test, merchant, merchant_key }.
import { istek, jsonOku, tutarEsit, yuvarla, adSoyad } from './yardimci.js';

const API = { canli: 'https://posservice.esnekpos.com', test: 'https://posservicetest.esnekpos.com' };
const taban = (a) => (a.test ? API.test : API.canli);
// EsnekPOS tutar biçimi: her zaman iki ondalık, nokta ayraçlı ("150.00", "150.50"). DOKÜMANLA DOĞRULA: ondalık ayracı nokta.
export const tutarBicim = (n) => yuvarla(n).toFixed(2);
const sayi = (x) => +String(x ?? '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.') || 0;

async function cagir(ctx, a, yol, veri) {
  const r = await istek(ctx, taban(a) + yol, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(veri) });
  const d = jsonOku(r.metin); if (!d) throw new Error('EsnekPOS yanıtı anlaşılamadı');
  return d;
}
const onayli = (d) => !!d && String(d.STATUS || '').toUpperCase() === 'SUCCESS' && String(d.RETURN_CODE ?? '').trim() === '0';
const kimlik = (a) => ({ MERCHANT: a.merchant, MERCHANT_KEY: a.merchant_key });

// ProcessQuery yanıtını yorumlar. STATUS_ID: 3 ödeme başarılı, 4 başarısız, 5 iptal başarılı, 7 iade başarılı (omnipay-esnekpos Statuses)
export function sorguYorumla(d, islemNo, tutar) {
  if (!onayli(d)) return { ok: false, bulunamadi: /bulunamad|not\s*found/i.test(String(d && d.RETURN_MESSAGE)), kod: (d && d.RETURN_CODE) || null, mesaj: (d && (d.RETURN_MESSAGE_TR || d.RETURN_MESSAGE)) || 'EsnekPOS sorgusu başarısız' };
  const ref = String(d.ORDER_REF_NUMBER ?? d.ORDER_REF_NO ?? '');
  if (ref && ref.toLowerCase() !== String(islemNo).toLowerCase()) return { ok: false, sahte: true, mesaj: 'Sipariş numarası bu ödemeye ait değil (' + ref.slice(0, 40) + ')' };
  const satirlar = Array.isArray(d.TRANSACTIONS) ? d.TRANSACTIONS : [];
  if (satirlar.some((t) => [5, 7].includes(+t.STATUS_ID))) return { ok: false, iptal: true, mesaj: 'Ödeme iptal/iade edilmiş' };
  if (!satirlar.some((t) => +t.STATUS_ID === 3)) return { ok: false, basarisiz: satirlar.some((t) => +t.STATUS_ID === 4), mesaj: 'Başarılı bir satış bulunamadı' };
  if (d.AMOUNT == null || !tutarEsit(sayi(d.AMOUNT), tutar)) return { ok: false, tutarFarki: true, mesaj: 'Tutar uyuşmuyor (' + (d.AMOUNT ?? 'yok') + ')' };
  return { ok: true, ref: String(d.REFNO || d.SUCCESS_TRANSACTION_ID || islemNo), taksit: +d.INSTALLMENT || 1, tutar: sayi(d.AMOUNT) };
}

export default {
  kod: 'esnekpos',
  sira: 50,
  ad: 'EsnekPOS',
  baslik: 'EsnekPOS (Elekse / hoppa)',
  aciklama: 'Ödeme kuruluşu (hoppa / Payhoppa). Müşteri EsnekPOS’un ortak ödeme sayfasına yönlendirilir; sonuç sunucudan EsnekPOS’a sorgulanıp tutarla doğrulanır.',
  tur: 'odeme-kurulusu',
  kv: 'odeme:saglayici:esnekpos', // katmanın tek KV biçimi
  akis: 'yonlendir',
  kartAlani: false,
  taksit: true,
  testOrtami: true,
  bildirimUrl: false,
  alanlar: [
    { ad: 'merchant', etiket: 'Üye işyeri kodu (MERCHANT)', zorunlu: true, uzunluk: 60, ipucu: 'Test ortamında TEST1234' },
    { ad: 'merchant_key', etiket: 'Üye işyeri anahtarı (MERCHANT_KEY)', zorunlu: true, gizli: true, uzunluk: 200 },
  ],
  panelNotu: (u) => [
    'MERCHANT ve MERCHANT_KEY: EsnekPOS (hoppa) üye işyeri panelindeki entegrasyon bilgileri. Test için posservicetest ortamı ve “Test” seçimi.',
    'Dönüş adresi (BACK_URL) her ödemede otomatik gönderilir: ' + u.donus + ' — EsnekPOS panelinde ayrıca tanımlanması gerekmez.',
    'Dönüşteki HASH alanının formülü belgelenmediği için kullanılmaz; ödeme her seferinde EsnekPOS’a sunucudan sorgulanır (ProcessQuery).',
    'Tek çekim kuralı: ortak ödeme sayfasındaki taksit seçeneklerini EsnekPOS’tan kapattırın. Taksitli ya da farklı tutarlı ödeme gelirse sipariş “kontrol” durumunda kalır.',
    'ÖNEMLİ — Komisyon müşteriye yansıtılmamalı: EsnekPOS panelinde komisyon müşteriye yansıtılırsa çekilen tutar (AMOUNT) sipariş tutarından büyük gelir ve her ödeme “kontrol”e düşer. Komisyonun üye işyerinde kalmasını sağlayın.',
    'İade EsnekPOS’ta bir taleptir (SYNC_WITH_POS: false): siparişte “iade talebi alındı” olarak görünür; aynı sipariş için ikinci iade gönderilmez.',
    'Sözleşmeden önce lisans sahibini teyit edin: TCMB listesinde “Elekse” yok, “Payhoppa Ödeme Kuruluşu A.Ş.” var.',
  ],

  async baslat(ctx, a, s) {
    const m = s.musteri || {}, ad = m.adres || {}, [isim, soyisim] = adSoyad(m.ad), sehir = String(ad.il || 'Istanbul').slice(0, 50), tutar = tutarBicim(s.tutar);
    const tel = String(m.tel || '').replace(/\D/g, '').slice(-10);
    if (!/^\d{10}$/.test(tel)) throw new Error('EsnekPOS için geçerli bir telefon numarası gerekir'); // '-' gönderilmez; yedek sağlayıcıya geçilir
    const veri = {
      Config: { ...kimlik(a), BACK_URL: s.donus, PRICES_CURRENCY: 'TRY', ORDER_REF_NUMBER: String(s.islemNo), ORDER_AMOUNT: tutar, LOCALE: 'tr' },
      Customer: { FIRST_NAME: isim, LAST_NAME: soyisim, MAIL: m.eposta || ('odeme@' + new URL(s.donus).hostname), PHONE: tel, CITY: sehir, STATE: String(ad.ilce || sehir).slice(0, 50), ADDRESS: String([ad.mahalle, ad.adres].filter(Boolean).join(' ') || '-').slice(0, 200), CLIENT_IP: s.ip || undefined },
      // Sepet tek satır: indirim/kargo düşülmüş toplam (satır toplamı sipariş tutarına eşit olmalı)
      Product: [{ PRODUCT_ID: String(s.islemNo), PRODUCT_NAME: String(s.aciklama || 'Sipariş ' + s.islemNo).slice(0, 100), PRODUCT_CATEGORY: 'Genel', PRODUCT_DESCRIPTION: String(s.aciklama || 'Sipariş').slice(0, 100), PRODUCT_AMOUNT: tutar }],
    };
    // DOKÜMANLA DOĞRULA: ortak ödeme sayfasında taksiti kapatan bir istek alanı bulunamadı; taksit gönderilmez.
    let d; try { d = await cagir(ctx, a, '/api/pay/CommonPaymentDealer', veri); } catch (e) { throw new Error('EsnekPOS’a ulaşılamadı'); }
    const url = String((d && d.URL_3DS) || '');
    if (!onayli(d) || !/^https:\/\//i.test(url)) throw new Error('EsnekPOS ödeme başlatılamadı' + (d && d.RETURN_MESSAGE ? ': ' + String(d.RETURN_MESSAGE).slice(0, 200) : ''));
    return { tip: 'yonlendir', url };
  },

  async sonuc(ctx, a, { islemNo, tutar, govde }) {
    const g = govde || {};
    let d; try { d = await cagir(ctx, a, '/api/services/ProcessQuery', { ...kimlik(a), ORDER_REF_NUMBER: String(islemNo) }); } catch (e) { d = null; }
    if (!d) return { durum: 'kontrol', bankaKod: g.RETURN_CODE || null, bankaMesaj: g.RETURN_MESSAGE || null, sorgu: 'EsnekPOS’a ulaşılamadı' };
    const v = sorguYorumla(d, islemNo, tutar);
    if (v.ok && v.taksit > 1) return { durum: 'kontrol', bankaKod: 'taksit', bankaMesaj: 'Ödeme ' + v.taksit + ' taksitle alınmış (tek çekim kuralı)', sorgu: 'ProcessQuery' };
    if (v.ok) return { durum: 'odendi', onay: null, ref: v.ref, kart: null, taksit: v.taksit, dogrulama: 'sorgu' };
    if (v.tutarFarki || v.iptal) return { durum: 'kontrol', bankaKod: null, bankaMesaj: v.mesaj, sorgu: 'ProcessQuery' };
    if (v.sahte) return { durum: 'kontrol', bankaKod: 'SIPARIS', bankaMesaj: v.mesaj, sorgu: 'ProcessQuery' }; // K-17: uyuşmazlık kontrol
    // K-17: imzasız dönüşün "başarısız" demesi yetmez; "red" yalnız sorgu açıkça başarısız/bulunamadı derse
    if (!v.bulunamadi && !v.basarisiz) return { durum: 'kontrol', bankaKod: v.kod, bankaMesaj: v.mesaj, sorgu: 'ProcessQuery' };
    const msj = g.RETURN_MESSAGE || v.mesaj;
    return { durum: 'red', kod: g.ERROR_CODE || g.RETURN_CODE || v.kod || null, mesaj: msj || null, logMesaj: 'EsnekPOS: ' + (msj || 'bilinmeyen'), musteriMesaji: msj && /[^\x00-\x7f]/.test(msj) ? String(msj).slice(0, 200) : 'Ödeme tamamlanamadı.' };
  },

  async sorgu(ctx, a, islemNo) {
    let d; try { d = await cagir(ctx, a, '/api/services/ProcessQuery', { ...kimlik(a), ORDER_REF_NUMBER: String(islemNo) }); } catch (e) { return { ok: false, ag: true, mesaj: 'EsnekPOS’a ulaşılamadı' }; }
    const ok = onayli(d) && (Array.isArray(d.TRANSACTIONS) ? d.TRANSACTIONS : []).some((t) => +t.STATUS_ID === 3);
    return { ok, kod: d.RETURN_CODE ?? null, mesaj: d.RETURN_MESSAGE || '', tutar: sayi(d.AMOUNT), onay: null, ref: d.REFNO || null, kart: null };
  },
  // İade (kısmi olabilir). DOKÜMANLA DOĞRULA: SYNC_WITH_POS alanının anlamı ve AMOUNT biçimi.
  async iade(ctx, a, { islemNo, tutar }) { return iadeEt(ctx, a, islemNo, tutar); },
  // Ayrı iptal ucu belgelenmedi (DOKÜMANLA DOĞRULA): iptal, tutarın tamamının iadesi olarak yapılır.
  async iptal(ctx, a, { islemNo, tutar }) { return iadeEt(ctx, a, islemNo, tutar); },

  // Bağlantı testi: var olmayan sipariş numarasıyla ProcessQuery. Kimlik hatası (RETURN_CODE 102) dönmezse bilgiler kabul edilmiştir.
  async test(ctx, a) {
    let d; try { d = await cagir(ctx, a, '/api/services/ProcessQuery', { ...kimlik(a), ORDER_REF_NUMBER: 'TEST' + Date.now().toString(36).toUpperCase() }); } catch (e) { return { ok: false, mesaj: 'EsnekPOS’a ulaşılamadı' }; }
    const msj = String(d.RETURN_MESSAGE || '');
    if (String(d.RETURN_CODE) === '102' || /merchant|üye|yetki|key|anahtar|authent/i.test(msj)) return { ok: false, mesaj: 'EsnekPOS bilgileri reddetti' + (msj ? ': ' + msj.slice(0, 200) : '') };
    return { ok: true, mesaj: 'EsnekPOS yanıt verdi' + (msj ? ' (' + msj.slice(0, 120) + ')' : '') + '. Bilgiler kabul edildi. Para birimi: TRY.' };
  },
};

async function iadeEt(ctx, a, islemNo, tutar) {
  if (tutar == null) { // iptal: tutar verilmediyse ödenen tutarın tamamı
    try { const q = await cagir(ctx, a, '/api/services/ProcessQuery', { ...kimlik(a), ORDER_REF_NUMBER: String(islemNo) }); tutar = sayi(q.AMOUNT); } catch (e) { return { ok: false, mesaj: 'EsnekPOS’a ulaşılamadı' }; }
    if (!(tutar > 0)) return { ok: false, mesaj: 'İade edilecek tutar bulunamadı' };
  }
  let d; try { d = await cagir(ctx, a, '/api/services/OrderReturn', { ...kimlik(a), ORDER_REF_NUMBER: String(islemNo), AMOUNT: tutarBicim(tutar), SYNC_WITH_POS: false }); } catch (e) { return { ok: false, belirsiz: true, mesaj: 'EsnekPOS’a ulaşılamadı (iade sonucu belirsiz)' }; }
  // SYNC_WITH_POS:false → yanıt STATUS "ORDER_CANCEL", RETURN_CODE "0": iade talebi alındı (karta yansıması EsnekPOS onayıyla)
  if (d && String(d.STATUS || '').toUpperCase() === 'ORDER_CANCEL' && String(d.RETURN_CODE ?? '').trim() === '0') return { ok: true, talep: true, kod: null, mesaj: 'İade talebi alındı' + (d.RETURN_MESSAGE ? ' (' + String(d.RETURN_MESSAGE).slice(0, 120) + ')' : ''), onay: d.REFNO || null };
  return onayli(d) ? { ok: true, kod: null, mesaj: d.RETURN_MESSAGE || '', onay: d.REFNO || null } : { ok: false, kod: d.RETURN_CODE ?? null, mesaj: d.RETURN_MESSAGE || 'İade yapılamadı' };
}
