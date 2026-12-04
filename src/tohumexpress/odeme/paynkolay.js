// Paynkolay adaptörü (N Kolay Ödeme ve Elektronik Para Kuruluşu A.Ş.) — 3D ödeme, "Taksit Bilgisi Size Ait" v1 API.
// Akış: kart bilgisi ödeme sayfasında girilir ve SUNUCUMUZA gelir (s.kart) → sunucu kartı ve imzalı istek alanlarını
// multipart/form-data olarak {kök}/v1/Payment adresine POST eder → Paynkolay JSON içinde BANK_REQUEST_MESSAGE döner
// (bankanın kendini gönderen 3D formu, HTML) → bu HTML müşteriye basılır → 3D sonrası Paynkolay sonucu successUrl/failUrl'e
// (/odeme/sonuc) POST eder → sunucu (tcgunel/omnipay-paynkolay akışı: doğrula → CompletePayment → PaymentList):
//   1) hashDataV2 = base64(SHA512(MERCHANT_NO|REFERENCE_CODE|AUTH_CODE|RESPONSE_CODE|USE_3D|RND|INSTALLMENT|AUTHORIZATION_AMOUNT|CURRENCY_CODE|secret))
//      yeniden hesaplanıp karşılaştırılır (RND dönüşte yeniden üretilir; dönen değer kullanılır);
//   2) RESPONSE_CODE = "2" ve AUTH_CODE dolu ("", "0", "00" değil) olmalı; AUTHORIZATION_AMOUNT sipariş tutarına eşit olmalı;
//   3) Dönüş imzasında sipariş numarası (CLIENT_REFERENCE_CODE) YOK. Başka siparişin geçerli dönüşünün bu siparişe yapıştırılmasını
//      önlemek için sunucu PaymentList sorgusuyla (clientRefCode = islemNo) kaydı bulur: REFERENCE_CODE, CLIENT_REFERENCE_CODE ve
//      tutar (AUTHORIZATION_AMOUNT/AMOUNT) aynı olmalı (satırlarda STATUS olmayabilir; varsa başarısız olmamalı). Sorgu yapılamazsa "kontrol".
//   4) Panelde "AutoComplete" kapalıysa (dönüşte AUTO_COMPLETE true değilse) ödeme {kök}/v1/CompletePayment (sx + referenceCode) ile
//      tamamlanır; yanıtta RESPONSE_CODE 2 ve AUTH_CODE dolu ('0' değil) değilse "odendi" verilmez.
//   CURRENCY_CODE bazı dönüşlerde (AutoComplete) gelmez; o zaman imza o parça olmadan da denenir (iki aday).
// Tüm imzalar base64(SHA512(alanlar "|" ile birleşik)); gizli anahtar sonda.
//   İstek:  sx|clientRefCode|amount|successUrl|failUrl|rnd|customerKey(boş)|secret
//   İptal/İade: sx|referenceCode|type|amount|trxDate|secret      Liste: sx|startDate|endDate|clientRefCode|secret
// Tutar "150.50" (nokta, iki hane); para birimi 949; rnd = gg-aa-yyyy SS:dd:ss.
//
// Kaynak: paynkolay.com.tr/entegrasyon (03-api-documentation) bu oturumdan açılamadı (ağ engeli). Alanlar, sıralar ve başarı koşulları
// resmî olmayan Ankapix/sanalpos-entegrasyonlari PaynkolayPos sürücüsünden (resmî dokümanı kaynak gösteriyor) alındı. Ayrıntı: docs/odeme/paynkolay.md.
// Dokümanda örnek imza vektörü bulunamadı; testler formülü bağımsız node:crypto hesabıyla karşılaştırır.
//
// Sözleşmeye ek:
//   - kartSunucuda: true → katman kartı baslat(s.kart) ile sunucuya vermelidir. s.kart = { ad, no, ay, yil, cvv }.
//     Worker kart bilgisini saklamaz ve loglamaz, yalnız Paynkolay'a iletir (PCI DSS SAQ A-EP kapsamı).
//   - baslat dönüşü { tip: 'html', html }: sağlayıcının döndürdüğü 3D formu olduğu gibi müşteriye basılır.
//   - iade/iptal girdisinde isteğe bağlı ref (REFERENCE_CODE) ve tarih (işlem tarihi); verilmezse PaymentList'ten bulunur.
import { esitMi, istek, jsonOku, yuvarla, tutarStr, tutarEsit, temiz } from './yardimci.js';
import { b64 } from './ek-yardimci.js';

const KOK_CANLI = 'https://paynkolay.nkolayislem.com.tr/Vpos';
const KOK_TEST = 'https://paynkolaytest.nkolayislem.com.tr/Vpos';
const kok = (a) => (a.test ? KOK_TEST : KOK_CANLI);

export const imza = async (parcalar) => b64(await crypto.subtle.digest('SHA-512', new TextEncoder().encode(parcalar.map((x) => (x == null ? '' : String(x))).join('|'))));
export const DONUS_ALANLARI = ['MERCHANT_NO', 'REFERENCE_CODE', 'AUTH_CODE', 'RESPONSE_CODE', 'USE_3D', 'RND', 'INSTALLMENT', 'AUTHORIZATION_AMOUNT', 'CURRENCY_CODE'];

// Türkiye saati (UTC+3, yaz saati yok). DOKÜMANLA DOĞRULA: rnd ve liste tarihlerinin Türkiye saatiyle beklendiği.
const tr = (ms = Date.now()) => { const d = new Date(ms + 3 * 3600e3), p = (n) => String(n).padStart(2, '0');
  return { g: p(d.getUTCDate()), a: p(d.getUTCMonth() + 1), y: String(d.getUTCFullYear()), s: p(d.getUTCHours()), dk: p(d.getUTCMinutes()), sn: p(d.getUTCSeconds()) }; };
export const rndUret = (ms) => { const t = tr(ms); return `${t.g}-${t.a}-${t.y} ${t.s}:${t.dk}:${t.sn}`; };
const gunNokta = (ms) => { const t = tr(ms); return `${t.g}.${t.a}.${t.y}`; }; // d.m.Y (liste)
const yilNokta = (ms) => { const t = tr(ms); return `${t.y}.${t.a}.${t.g}`; }; // Y.m.d (iptal/iade)
const sayi = (x) => +String(x ?? '').replace(',', '.');
const gecerliOnay = (x) => { const k = String(x ?? '').trim(); return k !== '' && k !== '0' && k !== '00'; };

const alan = (v) => (v === true ? 'true' : v === false ? 'false' : v == null ? '' : String(v)); // JSON boolean → "true"/"false"
export async function donusImzasiDogru(a, govde) {
  const al = (k) => (govde && typeof govde.get === 'function' ? govde.get(k) : govde && govde[k]);
  const gelen = al('hashDataV2') || al('hashDatav2');
  if (!a.secret || !gelen) return false;
  const ilk = DONUS_ALANLARI.slice(0, -1).map((k) => alan(al(k))), cur = al('CURRENCY_CODE');
  if (esitMi(await imza([...ilk, alan(cur), a.secret]), String(gelen))) return true;
  return (cur == null) && esitMi(await imza([...ilk, a.secret]), String(gelen)); // CURRENCY_CODE yoksa ikinci aday: parça hiç eklenmez
}
// BANK_REQUEST_MESSAGE kaçışlı gelebilir (omnipay cleanHtml): \r \n kaldırılır, \" → "
export const htmlTemizle = (s) => String(s ?? '').split('\\r').join('').split('\\n').join('').replace(/[\r\n]/g, '').split('\\"').join('"').trim();
// İade/iptal tarihi: Türkiye saatiyle Y.m.d. Girdi "Y.m.d", ISO tarih ya da ms olabilir.
export const trTarih = (t) => { if (t == null || t === '') return null; const v = String(t).trim(); if (/^\d{4}\.\d{2}\.\d{2}$/.test(v)) return v;
  const ms = /^\d{10,}$/.test(v) ? +v : Date.parse(v); return Number.isFinite(ms) ? yilNokta(ms) : null; };
// PaymentList satır alanları (büyük/küçük harf yedekleriyle; omnipay PaymentListResponse)
const sAl = (x, ks) => { for (const k of ks) if (x && x[k] != null) return String(x[k]); return null; };
const satirRef = (x) => sAl(x, ['REFERENCE_CODE', 'referenceCode', 'REFERENCECODE']);
const satirMusteriRef = (x) => sAl(x, ['CLIENT_REFERENCE_CODE', 'clientReferenceCode', 'CLIENTREFCODE', 'clientRefCode']);
const satirDurum = (x) => String(sAl(x, ['STATUS', 'status']) ?? '').toUpperCase();
const satirBasarisiz = (x) => { const d = satirDurum(x); return d !== '' && d !== 'SUCCESS' && d !== 'SUCCESSFUL' && d !== '2'; };

async function post(ctx, url, alanlar) {
  const f = new FormData(); for (const [k, v] of Object.entries(alanlar)) f.append(k, v == null ? '' : String(v));
  let r; try { r = await istek(ctx, url, { method: 'POST', headers: { Accept: 'application/json' }, body: f }); }
  catch (e) { return { ok: false, ag: true, mesaj: 'Paynkolay’a ulaşılamadı' }; }
  const d = jsonOku(r.metin); if (!d) return { ok: false, ag: true, mesaj: 'Paynkolay yanıtı anlaşılamadı (HTTP ' + r.durum + ')' };
  return { ok: true, veri: d };
}

// PaymentList: clientRefCode ile kayıt. Yanıt sarmalı TRANSACTION_LIST (adı değişebilir; ilk "nesne listesi" değeri alınır, omnipay gibi).
// DOKÜMANLA DOĞRULA: satır alan adları (REFERENCE_CODE, CLIENT_REFERENCE_CODE, AUTHORIZATION_AMOUNT/AMOUNT, tarih) ve en geniş tarih aralığı.
async function listeSorgu(ctx, a, islemNo, gunGeri = 1) {
  const sx = a.list_sx || a.sx, bas = gunNokta(Date.now() - gunGeri * 864e5), son = gunNokta();
  const r = await post(ctx, kok(a) + '/Payment/PaymentList', { sx, startDate: bas, endDate: son, clientRefCode: String(islemNo), hashDatav2: await imza([sx, bas, son, String(islemNo), a.secret]) });
  if (!r.ok) return r;
  const d = r.veri || {}; let liste = null;
  for (const v of Object.values(d)) if (Array.isArray(v) && v.length && v[0] && typeof v[0] === 'object') { liste = v; break; }
  const kod = d.RESPONSE_CODE ?? d.responseCode, listeVar = !!liste || Object.values(d).some((v) => Array.isArray(v));
  if (!liste && kod != null && String(kod) !== '2' && !listeVar) return { ok: false, ag: false, kod: String(kod), mesaj: 'Paynkolay liste hatası: ' + String(d.RESPONSE_DATA || d.responseData || kod).slice(0, 200) };
  const satirlar = (liste || []).filter((x) => x && String(satirMusteriRef(x) ?? '').toLowerCase() === String(islemNo).toLowerCase());
  if (!satirlar.length) return { ok: true, bulundu: false, kod: kod == null ? null : String(kod), listeVar, mesaj: d.RESPONSE_DATA || d.responseData || 'Kayıt bulunamadı', satirlar: [] };
  return { ok: true, bulundu: true, satirlar, listeVar: true };
}
const satirTutar = (x) => { const v = x.AUTHORIZATION_AMOUNT ?? x.authorizationAmount ?? x.AMOUNT ?? x.amount ?? x.TRANSACTION_AMOUNT; return v == null || v === '' ? null : sayi(v); };
const satirTarih = (x) => { // → Y.m.d
  const v = String(x.TRANSACTION_DATE ?? x.TRX_DATE ?? x.CREATE_DATE ?? x.PAYMENT_DATE ?? ''); let m;
  if ((m = v.match(/^(\d{4})[-.\/](\d{2})[-.\/](\d{2})/))) return `${m[1]}.${m[2]}.${m[3]}`;
  if ((m = v.match(/^(\d{2})[-.\/](\d{2})[-.\/](\d{4})/))) return `${m[3]}.${m[2]}.${m[1]}`;
  return null;
};

export default {
  kod: 'paynkolay',
  ad: 'Paynkolay',
  baslik: 'Paynkolay',
  aciklama: 'Ödeme kuruluşu.',
  tur: 'odeme-kurulusu',
  kv: 'odeme:saglayici:paynkolay', // katmanın tek KV biçimi
  akis: 'form',
  kartAlani: true,
  kartSunucuda: true,
  taksit: true,
  testOrtami: true,
  bildirimUrl: false,
  alanlar: [
    { ad: 'sx', etiket: 'Satış SX değeri', zorunlu: true, gizli: true, uzunluk: 400 },
    { ad: 'secret', etiket: 'Merchant Secret Key (imza anahtarı)', zorunlu: true, gizli: true, uzunluk: 200 },
    { ad: 'list_sx', etiket: 'Liste/sorgu SX değeri', zorunlu: true, gizli: true, uzunluk: 400 },
    { ad: 'iptal_sx', etiket: 'İptal/iade SX değeri', gizli: true, uzunluk: 400 },
  ],
  panelNotu: () => [
    'SX değerleri (satış, liste ve iptal/iade için ayrı) ve Merchant Secret Key Paynkolay üye işyeri panelinden ya da entegrasyon ekibinden alınır.',
    'Liste SX değeri zorunludur: ödeme sonucu sipariş numarasıyla eşleştirmek için sunucu PaymentList sorgusu yapar.',
    'Dönüş adresi (successUrl/failUrl) her ödemede istekle gönderilir. Paynkolay alan adı izni istiyorsa mağaza alan adını bildirin.',
    'Kart bilgisi ödeme sayfamızda girildiği için sitenin PCI DSS SAQ A-EP gereklerini karşılaması gerekir.',
  ],

  async baslat(ctx, a, s) {
    const k = s.kart; if (!k || !k.no) throw new Error('Paynkolay için kart bilgisi gerekli');
    const tutar = tutarStr(s.tutar), rnd = rndUret(), basari = s.donus, hata = s.donus, ref = String(s.islemNo);
    const yil = String(k.yil || '').replace(/\D/g, ''), m = s.musteri || {};
    const alanlar = { sx: a.sx, clientRefCode: ref, amount: tutar, successUrl: basari, failUrl: hata,
      installmentNo: a.taksitAcik && +s.taksit > 1 ? String(+s.taksit) : '1', // tek çekim
      cardHolderName: temiz(k.ad).slice(0, 60), month: String(k.ay || '').replace(/\D/g, '').padStart(2, '0'),
      year: yil.length === 2 ? '20' + yil : yil, // DOKÜMANLA DOĞRULA: yıl 4 hane mi 2 hane mi
      cvv: String(k.cvv || '').replace(/\D/g, ''), cardNumber: String(k.no).replace(/\D/g, ''),
      use3D: 'true', transactionType: 'SALES', cardHolderIP: m.ip || s.ip || '', rnd,
      customerKey: '', // boş gönderilir (imzada da boş parça)
      hashDatav2: await imza([a.sx, ref, tutar, basari, hata, rnd, '', a.secret]),
      environment: 'API', currencyNumber: '949', MerchantCustomerNo: m.eposta || '' };
    const r = await post(ctx, kok(a) + '/v1/Payment', alanlar);
    const html = r.ok && r.veri.BANK_REQUEST_MESSAGE;
    if (!html) throw new Error('Paynkolay ödeme başlatılamadı' + ((r.veri && (r.veri.RESPONSE_DATA || r.veri.ERROR_MESSAGE)) || r.mesaj ? ': ' + String((r.veri && (r.veri.RESPONSE_DATA || r.veri.ERROR_MESSAGE)) || r.mesaj).slice(0, 200) : ''));
    return { tip: 'html', html: htmlTemizle(html) };
  },

  async sonuc(ctx, a, { islemNo, tutar, govde }) {
    const al = (k) => (govde && typeof govde.get === 'function' ? govde.get(k) : govde && govde[k]);
    const kod = String(al('RESPONSE_CODE') ?? ''), mesaj = String(al('RESPONSE_DATA') ?? al('ERROR_MESSAGE') ?? '');
    const imzali = await donusImzasiDogru(a, govde), basarisiz = kod !== '2' || !gecerliOnay(al('AUTH_CODE'));
    const cr = al('CLIENT_REFERENCE_CODE'); // imzalı değil
    // İmzalı başarısızlık yalnız bu denemeye aitse (CLIENT_REFERENCE_CODE = islemNo) kesin "red"dir: imza sipariş numarasını
    // kapsamadığı için başka denemenin imzalı başarısız dönüşü buraya yapıştırılabilir; o zaman gövde yok sayılır, karar sorguda.
    if (imzali && basarisiz && cr != null && String(cr).toLowerCase() === String(islemNo).toLowerCase()) return { durum: 'red', kod, mesaj, logMesaj: 'Paynkolay: ' + kod + ' ' + mesaj, musteriMesaji: mesaj && !/^[\x00-\x7f]*$/.test(mesaj) ? mesaj : 'Ödeme tamamlanamadı.' };
    if (!imzali || basarisiz) {
      // K-17: imzası tutmayan (ya da bu denemeye bağlanamayan) dönüş yok sayılır; karar sunucu sorgusuyla.
      // Sorguda kayıt yoksa müşteri 3D'yi henüz bitirmemiş olabilir → "bekle"; "red" yalnız sorgudaki tüm satırlar başarısızsa.
      const l = await listeSorgu(ctx, a, islemNo);
      if (l.ok && !l.bulundu && l.listeVar) return { durum: 'bekle' };
      if (l.ok && l.bulundu && l.satirlar.every(satirBasarisiz)) return { durum: 'red', kod: satirDurum(l.satirlar[0]), mesaj: 'Sorguda işlem başarısız', logMesaj: 'Paynkolay: ' + (imzali ? 'başka denemeye ait imzalı dönüş' : 'imzasız dönüş') + ', sorguda başarısız', musteriMesaji: 'Ödeme tamamlanamadı.' };
      return { durum: 'kontrol', bankaKod: imzali ? 'SIPARIS' : 'IMZA', bankaMesaj: (imzali ? 'İmzalı başarısız dönüş bu denemeye ait değil' : 'Dönüş imzası doğrulanamadı') + (l.ok && l.bulundu ? '; sorguda işlem kaydı var' : '; sorgu yapılamadı'), sorgu: 'PaymentList' };
    }
    if (cr != null && cr !== '' && String(cr).toLowerCase() !== String(islemNo).toLowerCase()) return { durum: 'kontrol', bankaKod: 'SIPARIS', bankaMesaj: 'Dönüşte başka sipariş numarası (' + String(cr).slice(0, 40) + ')', sorgu: '' };
    const refKod = String(al('REFERENCE_CODE') ?? ''); let onay = String(al('AUTH_CODE'));
    // DOKÜMANLA DOĞRULA: AUTHORIZATION_AMOUNT biçimi ("150.50" / "150,50") ve komisyon dahil olup olmadığı
    if (!tutarEsit(sayi(al('AUTHORIZATION_AMOUNT')), yuvarla(tutar))) return { durum: 'kontrol', bankaKod: kod, bankaMesaj: 'Tutar uyuşmuyor (' + al('AUTHORIZATION_AMOUNT') + ')', sorgu: 'imzalı dönüş' };
    // AutoComplete kapalıysa ödeme tamamlanmadan kesinleşmez (omnipay CompletePurchaseRequest: sx + referenceCode, giden imza yok).
    const oto = String(al('AUTO_COMPLETE') ?? '').toLowerCase();
    if (oto !== 'true' && oto !== '1') {
      const c = await post(ctx, kok(a) + '/v1/CompletePayment', { sx: a.sx, referenceCode: refKod });
      if (!c.ok) return { durum: 'kontrol', bankaKod: kod, bankaMesaj: 'Ödeme tamamlama (CompletePayment) isteğinin sonucu alınamadı', sorgu: c.mesaj };
      const ck = String(c.veri.RESPONSE_CODE ?? c.veri.responseCode ?? ''), co = c.veri.AUTH_CODE;
      if (ck !== '2' || co == null || String(co) === '' || String(co) === '0') return { durum: 'kontrol', bankaKod: ck || null, bankaMesaj: 'CompletePayment onaylamadı: ' + String(c.veri.RESPONSE_DATA || ck || '').slice(0, 200), sorgu: 'CompletePayment' };
      const ccr = c.veri.CLIENT_REFERENCE_CODE;
      if (ccr != null && ccr !== '' && String(ccr).toLowerCase() !== String(islemNo).toLowerCase()) return { durum: 'kontrol', bankaKod: ck, bankaMesaj: 'CompletePayment başka sipariş numarası döndü', sorgu: 'CompletePayment' };
      onay = String(co);
    }
    const l = await listeSorgu(ctx, a, islemNo);
    if (!l.ok) return { durum: 'kontrol', bankaKod: kod, bankaMesaj: 'İmzalı başarılı dönüş geldi; sipariş eşleştirme sorgusu yapılamadı', sorgu: l.mesaj };
    // REFERENCE_CODE + CLIENT_REFERENCE_CODE + tutar üçü de eşleşmeli (omnipay confirmsPayment); STATUS şart değil, varsa başarısız olmamalı
    const satir = l.satirlar.find((x) => satirRef(x) === refKod && satirTutar(x) != null && tutarEsit(satirTutar(x), tutar));
    if (!satir) return { durum: 'kontrol', bankaKod: kod, bankaMesaj: l.bulundu ? 'Sorgudaki işlem referansı ya da tutarı dönüştekiyle aynı değil' : 'Sipariş sorguda bulunamadı', sorgu: 'PaymentList' };
    if (satirBasarisiz(satir)) return { durum: 'kontrol', bankaKod: satirDurum(satir), bankaMesaj: 'Sorguda işlem başarılı görünmüyor', sorgu: 'PaymentList' };
    return { durum: 'odendi', onay, ref: refKod, kart: satir.CARD_NUMBER || satir.MASKED_PAN || null, taksit: +al('INSTALLMENT') || 1, dogrulama: 'imza+sorgu' };
  },

  async sorgu(ctx, a, islemNo) {
    const l = await listeSorgu(ctx, a, islemNo, 30);
    if (!l.ok) return { ok: false, kod: null, mesaj: l.mesaj, tutar: 0, kart: null, onay: null, ref: null, ag: true };
    const x = l.satirlar.find((s) => !satirBasarisiz(s)) || l.satirlar[0];
    if (!x) return { ok: false, kod: null, mesaj: l.mesaj, tutar: 0, kart: null, onay: null, ref: null, ag: false };
    return { ok: !satirBasarisiz(x), kod: satirDurum(x) || null, mesaj: satirDurum(x) || 'Kayıt bulundu', tutar: satirTutar(x) || 0, kart: x.CARD_NUMBER || null, onay: x.AUTH_CODE || null, ref: satirRef(x), ag: false };
  },

  // İptal (aynı gün) ve iade (sonraki günler): {kök}/v1/CancelRefundPayment, responseCode = 2 başarılı.
  async _iptalIade(ctx, a, tur, { islemNo, tutar, ref, tarih }) {
    let refKod = ref, trx = trTarih(tarih), t = tutar; // tarih: siparişin odeme_bilgi.tarih alanı, Türkiye saatiyle Y.m.d
    if (!refKod || !trx || !(+t > 0)) {
      const l = await listeSorgu(ctx, a, islemNo, tur === 'cancel' ? 1 : 60); // DOKÜMANLA DOĞRULA: liste için izin verilen en geniş aralık
      if (!l.ok) return { ok: false, mesaj: l.mesaj };
      const x = l.satirlar.find((s) => !satirBasarisiz(s) && (!refKod || satirRef(s) === String(refKod)));
      if (!x) return { ok: false, mesaj: 'Başarılı işlem kaydı bulunamadı; Paynkolay panelinden yapın.' };
      refKod = refKod || satirRef(x); trx = trx || satirTarih(x) || (tur === 'cancel' ? yilNokta() : null); if (!(+t > 0)) t = satirTutar(x);
      if (!trx) return { ok: false, mesaj: 'İşlem tarihi bulunamadı; Paynkolay panelinden yapın.' };
    }
    const sx = a.iptal_sx || a.sx, tutarS = tutarStr(t), tarihS = String(trx).replace(/-/g, '.');
    const r = await post(ctx, kok(a) + '/v1/CancelRefundPayment', { sx, referenceCode: String(refKod), type: tur, amount: tutarS, trxDate: tarihS, hashDatav2: await imza([sx, refKod, tur, tutarS, tarihS, a.secret]) });
    if (!r.ok) return { ok: false, belirsiz: !!r.ag, mesaj: r.mesaj + (r.ag ? ' (sonuç belirsiz)' : '') };
    const kod = String(r.veri.responseCode ?? r.veri.RESPONSE_CODE ?? ''), ok = kod === '2';
    return { ok, kod: ok ? null : kod, mesaj: ok ? (tur === 'cancel' ? 'İptal edildi' : 'İade edildi') : String(r.veri.responseData || r.veri.RESPONSE_DATA || 'İşlem reddedildi'), ref: String(refKod) };
  },
  async iptal(ctx, a, g) { return this._iptalIade(ctx, a, 'cancel', g || {}); },
  async iade(ctx, a, g) { return this._iptalIade(ctx, a, 'refund', g || {}); },

  async test(ctx, a) {
    const l = await listeSorgu(ctx, a, 'TEST' + Date.now().toString(36));
    if (!l.ok) return { ok: false, mesaj: l.mesaj };
    if (!l.listeVar && l.kod !== '2') return { ok: false, mesaj: 'Paynkolay: ' + l.mesaj + (l.kod ? ' (' + l.kod + ')' : '') };
    return { ok: true, mesaj: 'Paynkolay liste servisi yanıt verdi. (Satış SX ve imza anahtarı ancak ilk ödemede sınanır.)' }; // DOKÜMANLA DOĞRULA: yanlış SX/anahtar için liste yanıtındaki hata kodu
  },
};
