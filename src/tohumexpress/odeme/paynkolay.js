// Paynkolay adaptörü (N Kolay Ödeme ve Elektronik Para Kuruluşu A.Ş.) — 3D ödeme, "Taksit Bilgisi Size Ait" v1 API.
// Akış: kart bilgisi ödeme sayfasında girilir ve SUNUCUMUZA gelir (s.kart) → sunucu kartı ve imzalı istek alanlarını
// multipart/form-data olarak {kök}/v1/Payment adresine POST eder → Paynkolay JSON içinde BANK_REQUEST_MESSAGE döner
// (bankanın kendini gönderen 3D formu, HTML) → bu HTML müşteriye basılır → 3D sonrası Paynkolay sonucu successUrl/failUrl'e
// (/odeme/sonuc) POST eder → sunucu:
//   1) hashDataV2 = base64(SHA512(MERCHANT_NO|REFERENCE_CODE|AUTH_CODE|RESPONSE_CODE|USE_3D|RND|INSTALLMENT|AUTHORIZATION_AMOUNT|CURRENCY_CODE|secret))
//      yeniden hesaplanıp karşılaştırılır (RND dönüşte yeniden üretilir; dönen değer kullanılır);
//   2) RESPONSE_CODE = "2" ve AUTH_CODE dolu ("", "0", "00" değil) olmalı; AUTHORIZATION_AMOUNT sipariş tutarına eşit olmalı;
//   3) Dönüş imzasında sipariş numarası (CLIENT_REFERENCE_CODE) YOK. Başka siparişin geçerli dönüşünün bu siparişe yapıştırılmasını
//      önlemek için sunucu PaymentList sorgusuyla (clientRefCode = islemNo) kaydı bulur: STATUS = SUCCESS ve REFERENCE_CODE
//      dönüştekiyle aynı olmalı. Sorgu yapılamazsa sonuç "kontrol" olur.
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

export async function donusImzasiDogru(a, govde) {
  const al = (k) => (govde && typeof govde.get === 'function' ? govde.get(k) : govde && govde[k]);
  const gelen = al('hashDataV2') || al('hashDatav2');
  if (!a.secret || !gelen) return false;
  return esitMi(await imza([...DONUS_ALANLARI.map((k) => al(k)), a.secret]), String(gelen));
}

async function post(ctx, url, alanlar) {
  const f = new FormData(); for (const [k, v] of Object.entries(alanlar)) f.append(k, v == null ? '' : String(v));
  let r; try { r = await istek(ctx, url, { method: 'POST', headers: { Accept: 'application/json' }, body: f }); }
  catch (e) { return { ok: false, ag: true, mesaj: 'Paynkolay’a ulaşılamadı' }; }
  const d = jsonOku(r.metin); if (!d) return { ok: false, ag: true, mesaj: 'Paynkolay yanıtı anlaşılamadı (HTTP ' + r.durum + ')' };
  return { ok: true, veri: d };
}

// PaymentList: clientRefCode ile kayıt. DOKÜMANLA DOĞRULA: liste yanıtının sarmalı (LIST), satır alanları (CLIENT_REFERENCE_CODE, STATUS,
// REFERENCE_CODE, AUTH_CODE, tutar ve tarih alan adları) ve en geniş tarih aralığı.
async function listeSorgu(ctx, a, islemNo, gunGeri = 1) {
  const sx = a.list_sx || a.sx, bas = gunNokta(Date.now() - gunGeri * 864e5), son = gunNokta();
  const r = await post(ctx, kok(a) + '/Payment/PaymentList', { sx, startDate: bas, endDate: son, clientRefCode: String(islemNo), hashDatav2: await imza([sx, bas, son, String(islemNo), a.secret]) });
  if (!r.ok) return r;
  const d = r.veri, liste = Array.isArray(d.LIST) ? d.LIST : Array.isArray(d.list) ? d.list : Array.isArray(d.data) ? d.data : [];
  const satirlar = liste.filter((x) => x && String(x.CLIENT_REFERENCE_CODE ?? '') === String(islemNo));
  const kod = d.responseCode ?? d.RESPONSE_CODE;
  if (!satirlar.length) return { ok: true, bulundu: false, kod: kod == null ? null : String(kod), listeVar: Array.isArray(d.LIST) || Array.isArray(d.list), mesaj: d.RESPONSE_DATA || d.responseData || 'Kayıt bulunamadı', satirlar: [] };
  return { ok: true, bulundu: true, satirlar };
}
const satirTutar = (x) => { const v = x.AMOUNT ?? x.AUTHORIZATION_AMOUNT ?? x.TRANSACTION_AMOUNT; return v == null || v === '' ? null : sayi(v); };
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
  aciklama: 'Ödeme kuruluşu (N Kolay Ödeme ve Elektronik Para Kuruluşu A.Ş.). Kart bilgisi ödeme sayfamızda girilir ve sunucudan Paynkolay’a iletilir (saklanmaz); 3D doğrulamadan sonra sonuç imza ve sunucu sorgusuyla doğrulanır.',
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
      hashDatav2: await imza([a.sx, ref, tutar, basari, hata, rnd, '', a.secret]),
      environment: 'API', currencyNumber: '949', MerchantCustomerNo: m.eposta || '' };
    const r = await post(ctx, kok(a) + '/v1/Payment', alanlar);
    const html = r.ok && r.veri.BANK_REQUEST_MESSAGE;
    if (!html) throw new Error('Paynkolay ödeme başlatılamadı' + ((r.veri && (r.veri.RESPONSE_DATA || r.veri.ERROR_MESSAGE)) || r.mesaj ? ': ' + String((r.veri && (r.veri.RESPONSE_DATA || r.veri.ERROR_MESSAGE)) || r.mesaj).slice(0, 200) : ''));
    return { tip: 'html', html: String(html) };
  },

  async sonuc(ctx, a, { islemNo, tutar, govde }) {
    const al = (k) => (govde && typeof govde.get === 'function' ? govde.get(k) : govde && govde[k]);
    const kod = String(al('RESPONSE_CODE') ?? ''), mesaj = String(al('RESPONSE_DATA') ?? al('ERROR_MESSAGE') ?? '');
    if (!(await donusImzasiDogru(a, govde))) return { durum: 'red', kod: kod || 'IMZA', mesaj: 'Dönüş imzası yok ya da geçersiz', logMesaj: 'Paynkolay: dönüş imzası tutmadı (' + kod + ' ' + mesaj + ')', musteriMesaji: kod && kod !== '2' && mesaj && !/^[\x00-\x7f]*$/.test(mesaj) ? mesaj : 'Ödeme tamamlanamadı.' };
    if (kod !== '2' || !gecerliOnay(al('AUTH_CODE'))) return { durum: 'red', kod, mesaj, logMesaj: 'Paynkolay: ' + kod + ' ' + mesaj, musteriMesaji: mesaj && !/^[\x00-\x7f]*$/.test(mesaj) ? mesaj : 'Ödeme tamamlanamadı.' };
    const cr = al('CLIENT_REFERENCE_CODE'); // imzalı değil; yalnız hızlı ret için
    if (cr != null && cr !== '' && String(cr) !== String(islemNo)) return { durum: 'red', kod: 'SIPARIS', mesaj: 'Sipariş numarası uyuşmuyor', logMesaj: 'Paynkolay: dönüşte başka sipariş no', musteriMesaji: 'Ödeme doğrulanamadı.' };
    const refKod = String(al('REFERENCE_CODE') ?? ''), onay = String(al('AUTH_CODE'));
    // DOKÜMANLA DOĞRULA: AUTHORIZATION_AMOUNT biçimi ("150.50" / "150,50") ve komisyon dahil olup olmadığı
    if (!tutarEsit(sayi(al('AUTHORIZATION_AMOUNT')), yuvarla(tutar))) return { durum: 'kontrol', bankaKod: kod, bankaMesaj: 'Tutar uyuşmuyor (' + al('AUTHORIZATION_AMOUNT') + ')', sorgu: 'imzalı dönüş' };
    const l = await listeSorgu(ctx, a, islemNo);
    if (!l.ok) return { durum: 'kontrol', bankaKod: kod, bankaMesaj: 'İmzalı başarılı dönüş geldi; sipariş eşleştirme sorgusu yapılamadı', sorgu: l.mesaj };
    const satir = l.satirlar.find((x) => String(x.REFERENCE_CODE ?? '') === refKod);
    if (!satir) return { durum: 'kontrol', bankaKod: kod, bankaMesaj: l.bulundu ? 'Sorgudaki işlem referansı dönüştekiyle aynı değil' : 'Sipariş sorguda bulunamadı', sorgu: 'PaymentList' };
    if (String(satir.STATUS ?? '').toUpperCase() !== 'SUCCESS') return { durum: 'kontrol', bankaKod: String(satir.STATUS ?? ''), bankaMesaj: 'Sorguda işlem başarılı görünmüyor', sorgu: 'PaymentList' };
    const st = satirTutar(satir);
    if (st != null && !tutarEsit(st, tutar)) return { durum: 'kontrol', bankaKod: kod, bankaMesaj: 'Sorgudaki tutar uyuşmuyor (' + st + ')', sorgu: 'PaymentList' };
    return { durum: 'odendi', onay, ref: refKod, kart: satir.CARD_NUMBER || satir.MASKED_PAN || null, taksit: +al('INSTALLMENT') || 1, dogrulama: 'imza+sorgu' };
  },

  async sorgu(ctx, a, islemNo) {
    const l = await listeSorgu(ctx, a, islemNo, 30);
    if (!l.ok) return { ok: false, kod: null, mesaj: l.mesaj, tutar: 0, kart: null, onay: null, ref: null, ag: true };
    const x = l.satirlar.find((s) => String(s.STATUS ?? '').toUpperCase() === 'SUCCESS') || l.satirlar[0];
    if (!x) return { ok: false, kod: null, mesaj: l.mesaj, tutar: 0, kart: null, onay: null, ref: null, ag: false };
    return { ok: String(x.STATUS ?? '').toUpperCase() === 'SUCCESS', kod: String(x.STATUS ?? ''), mesaj: String(x.STATUS ?? ''), tutar: satirTutar(x) || 0, kart: x.CARD_NUMBER || null, onay: x.AUTH_CODE || null, ref: x.REFERENCE_CODE || null, ag: false };
  },

  // İptal (aynı gün) ve iade (sonraki günler): {kök}/v1/CancelRefundPayment, responseCode = 2 başarılı.
  async _iptalIade(ctx, a, tur, { islemNo, tutar, ref, tarih }) {
    let refKod = ref, trx = tarih, t = tutar;
    if (!refKod || !trx || !(+t > 0)) {
      const l = await listeSorgu(ctx, a, islemNo, tur === 'cancel' ? 1 : 60); // DOKÜMANLA DOĞRULA: liste için izin verilen en geniş aralık
      if (!l.ok) return { ok: false, mesaj: l.mesaj };
      const x = l.satirlar.find((s) => String(s.STATUS ?? '').toUpperCase() === 'SUCCESS' && (!refKod || String(s.REFERENCE_CODE) === String(refKod)));
      if (!x) return { ok: false, mesaj: 'Başarılı işlem kaydı bulunamadı; Paynkolay panelinden yapın.' };
      refKod = refKod || x.REFERENCE_CODE; trx = trx || satirTarih(x) || (tur === 'cancel' ? yilNokta() : null); if (!(+t > 0)) t = satirTutar(x);
      if (!trx) return { ok: false, mesaj: 'İşlem tarihi bulunamadı; Paynkolay panelinden yapın.' };
    }
    const sx = a.iptal_sx || a.sx, tutarS = tutarStr(t), tarihS = String(trx).replace(/-/g, '.');
    const r = await post(ctx, kok(a) + '/v1/CancelRefundPayment', { sx, referenceCode: String(refKod), type: tur, amount: tutarS, trxDate: tarihS, hashDatav2: await imza([sx, refKod, tur, tutarS, tarihS, a.secret]) });
    if (!r.ok) return { ok: false, mesaj: r.mesaj };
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
