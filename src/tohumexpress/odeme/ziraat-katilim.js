// Ziraat Katılım sanal POS (PayFor altyapısı) adaptörü — 3D Host / 3D Pay.
// Bu dosya eski src/tohumexpress/pos.js'teki Ziraat kodunun birebir taşınmış hâlidir; form alanları, sıraları ve Hash aynıdır
// (tests/odeme/ziraat.test.mjs eski kodun ürettiği formla karşılaştırır).
//   Hash (dokümana göre): base64(sha1(MbrId + OrderId + PurchAmount + OkUrl + FailUrl + TxnType + InstallmentCount + Rnd + MerchantPass))
//   Yanıt imzası: base64(sha1(MerchantID + MerchantPass + OrderId + AuthCode + ProcReturnCode + ResponseRnd));
//   gerçek PayFor yanıtlarında imzaya 3DStatus ve kullanıcı kodu da girer, ikisi de denenir.
// Sonuç tarayıcıdan geldiği için ona güvenilmez: sunucu bankaya Sipariş Sorgulama (XMLGate, OrderInquiry) yapar.
// Ayar KV "ayar:pos" (değişmedi): { aktif, mbr, isyeri, kullanici, sifre, anahtar, formSifre, test, test_adres }.
// Not: Banka isteği gönderen IP'yi en çok 15 karakter (IPv4) bekliyor; Cloudflare Worker'ları IPv6'dan çıktığı için
// iptal/iadede "M025 RequestIp alanı hatalı uzunlukta" gelebilir. IPv4 bağlantısı ayrı bir görevde (bankaPost) eklenecek.
import { sha1B64, xmlEsc, xmlAl, istek, tutarStr } from './yardimci.js';

const CANLI = 'https://vpos.ziraatkatilim.com.tr';
// DOKÜMANLA DOĞRULA: Ziraat Katılım test ortamının adresi bankadan alınmalı; panelde "Test ortamı adresi" alanına yazılır.
const yollar = (a) => { const k = a.test && a.test_adres ? String(a.test_adres).replace(/\/+$/, '') : CANLI;
  return { pay: k + '/MPI/Default.aspx', host: k + '/MPI/3DHost.aspx', api: k + '/Mpi/XMLGate.aspx' }; };
const rnd = () => String(Date.now()) + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => String(b % 10)).join(''); // alan tablosunda Rnd sayısal
export const IPV6_UYARI = 'Banka, sunucumuzun IPv6 adresini kabul etmiyor (M025). Banka bu ayarı düzeltene kadar iptal ve iadeyi vpos.ziraatkatilim.com.tr panelinden yapın.';

async function bankaPost(ctx, a, xml) { const r = await istek(ctx, yollar(a).api, { method: 'POST', headers: { 'Content-Type': 'text/xml; charset=UTF-8' }, body: xml }); return r.metin; }

// Bankaya sipariş sorgusu (sunucudan sunucuya): { ok, kod, mesaj, tutar, onay, ref, kart, tip, taksit, ag }
async function sorgula(ctx, a, orderId) {
  const xml = (alan) => `<?xml version="1.0" encoding="UTF-8"?><PayforRequest><MbrId>${xmlEsc(a.mbr)}</MbrId><MerchantID>${xmlEsc(a.isyeri)}</MerchantID><UserCode>${xmlEsc(a.kullanici)}</UserCode><UserPass>${xmlEsc(a.sifre)}</UserPass><${alan}>${xmlEsc(orderId)}</${alan}><SecureType>Inquiry</SecureType><TxnType>OrderInquiry</TxnType><Currency>949</Currency><Lang>TR</Lang></PayforRequest>`;
  let son = '';
  for (const alan of ['OrderId', 'OrgOrderId']) {
    let t;
    try { t = await bankaPost(ctx, a, xml(alan)); }
    catch (e) { return { ok: false, ag: true, mesaj: 'Bankaya ulaşılamadı' }; }
    son = t; const kod = xmlAl(t, 'ProcReturnCode'), tip = xmlAl(t, 'TxnType');
    const s = { ok: kod === '00' && /^(Auth|InstallmentAuth)$/i.test(tip) && !(+xmlAl(t, 'VoidDate') > 0), kod, tip, mesaj: xmlAl(t, 'ErrMsg') || xmlAl(t, 'ErrorMessage'),
      tutar: +String(xmlAl(t, 'PurchAmount')).replace(',', '.') || 0, onay: xmlAl(t, 'AuthCode'), ref: xmlAl(t, 'HostRefNum'), kart: xmlAl(t, 'CardMask'), taksit: xmlAl(t, 'InstallmentCount'), ham: t.slice(0, 2000).replace(/<UserPass>[^<]*/g, '') };
    if (/^M\d+/i.test(kod)) return { ok: false, ag: true, sorgu_kod: kod, mesaj: s.mesaj || 'Banka sorgusu yapılamadı' }; // istek hatası (ör. M025 IPv6): sipariş hakkında bilgi değil
    if (s.ok || kod) return s;
  }
  return { ok: false, mesaj: 'Banka sorgu yanıtı anlaşılamadı', ham: son.slice(0, 300).replace(/<UserPass>[^<]*/g, '') };
}

// Bankanın ret kodları müşteriye Türkçe ve anlaşılır biçimde (PayFor / kart şeması kodları)
const RED = {
  MR15: 'Ödeme, bankanızın doğrulama ekranında iptal edildi.', '05': 'Ödeme bankanız tarafından onaylanmadı.', '51': 'Kartınızın bakiyesi ya da limiti yetersiz.',
  '54': 'Kartınızın son kullanma tarihi geçmiş.', '57': 'Kartınız internet alışverişine kapalı olabilir; bankanızla görüşün.', '58': 'Kartınız bu işleme kapalı; bankanızla görüşün.',
  '14': 'Kart numarası geçersiz.', '12': 'İşlem bankanız tarafından reddedildi.', '41': 'Kart kayıp olarak bildirilmiş; bankanızla görüşün.', '43': 'Kart çalıntı olarak bildirilmiş; bankanızla görüşün.',
  '62': 'Kartınız kısıtlı; bankanızla görüşün.', '65': 'Kartınızın günlük işlem sınırı dolmuş.', '82': 'Güvenlik kodu (CVV) hatalı.', 'N7': 'Güvenlik kodu (CVV) hatalı.',
  '91': 'Bankanıza şu an ulaşılamıyor; biraz sonra tekrar deneyin.', '96': 'Banka sisteminde geçici bir sorun var; biraz sonra tekrar deneyin.', '99': 'Ödeme tamamlanamadı.',
};
export const redMesaji = (kod, msj) => { const k = String(kod || '').toUpperCase(); if (RED[k]) return RED[k]; if (/^MR/.test(k)) return '3D Secure doğrulaması tamamlanamadı (kartınız internet alışverişine kapalı olabilir ya da doğrulama iptal edildi).'; const m = String(msj || '').trim(); return m && !/^[\x00-\x7f]*$/.test(m) ? m : 'Ödeme bankanız tarafından onaylanmadı.'; };

// Bankaya iptal (Void, aynı gün) ya da iade (Refund, sonraki günler; kısmi tutar olabilir)
async function bankaIslem(ctx, a, tip, orgOrderId, tutar) {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><PayforRequest><MbrId>${xmlEsc(a.mbr)}</MbrId><MerchantID>${xmlEsc(a.isyeri)}</MerchantID><UserCode>${xmlEsc(a.kullanici)}</UserCode><UserPass>${xmlEsc(a.sifre)}</UserPass><OrgOrderId>${xmlEsc(orgOrderId)}</OrgOrderId><SecureType>NonSecure</SecureType><TxnType>${tip}</TxnType>${tip === 'Refund' ? `<PurchAmount>${xmlEsc(tutar)}</PurchAmount>` : ''}<Currency>949</Currency><Lang>TR</Lang></PayforRequest>`;
  let t; try { t = await bankaPost(ctx, a, xml); } catch (e) { return { ok: false, mesaj: 'Bankaya ulaşılamadı' }; }
  const kod = xmlAl(t, 'ProcReturnCode'); const r = { ok: kod === '00', kod, mesaj: xmlAl(t, 'ErrMsg') || xmlAl(t, 'ErrorMessage') || (kod ? '' : 'Banka yanıtı anlaşılamadı'), onay: xmlAl(t, 'AuthCode') };
  if (!r.ok && kod === 'M025') r.elleYap = IPV6_UYARI; // panel: işlemi banka panelinden yapıp "siparişe işle"
  return r;
}

export default {
  kod: 'ziraat-katilim',
  sira: 10,
  ad: 'Ziraat Katılım',
  baslik: 'Ziraat Katılım sanal POS',
  aciklama: 'Bankanın PayFor altyapılı sanal POS’u. Kart bilgisi ödeme sayfasında girilir ve doğrudan bankaya gider (3D Pay); kart alanı yoksa bankanın ortak ödeme sayfası açılır (3D Host).',
  tur: 'banka',
  kv: 'ayar:pos', // eski ayar anahtarı korunur (canlıdaki ayarlar aynen geçerli)
  akis: 'form',
  kartAlani: true, // kart alanları sitede; tarayıcıdan doğrudan bankanın formuna gönderilir, sunucumuza gelmez
  taksit: true,
  testOrtami: true,
  bildirimUrl: false,
  alanlar: [
    { ad: 'mbr', etiket: 'MbrId (kurum kodu)', zorunlu: true, uzunluk: 10, ipucu: '12' },
    { ad: 'isyeri', etiket: 'Üye işyeri numarası (MerchantID)', zorunlu: true, uzunluk: 30 },
    { ad: 'kullanici', etiket: 'API kullanıcı adı (Api User Code)', zorunlu: true, uzunluk: 60, ipucu: 'api…' },
    { ad: 'sifre', etiket: 'API kullanıcı şifresi (Api User Password)', zorunlu: true, gizli: true, uzunluk: 20, ipucu: 'Bankanın e-postayla gönderdiği şifre' },
    { ad: 'anahtar', etiket: 'Merchant Pass (3D anahtarı)', zorunlu: true, gizli: true, uzunluk: 100 },
    { ad: 'formSifre', etiket: 'API şifresini ödeme formunda da gönder (yalnız banka "kullanıcı şifresi eksik" hatası verirse)', tur: 'onay' },
    { ad: 'test_adres', etiket: 'Test ortamı adresi (yalnız test modunda; bankadan alın)', tur: 'url', uzunluk: 200, ipucu: 'https://…' },
  ],
  panelNotu: () => [
    'Bankanın gönderdiği MbrId, MerchantID, API kullanıcı adı/şifresi ve Merchant Pass’i (3D anahtarı) yazın.',
    'Dönüş adresi (OkUrl/FailUrl) her ödemede otomatik gönderilir: /odeme/sonuc ve /tahsilat/sonuc. Bankada ayrıca tanımlanması gerekmez; banka isterse alan adınızı (https) bildirin.',
    'İptal/iade API’si için banka sunucu IP’sini ister ve yalnız IPv4 kabul eder (M025). Bu düzelene kadar iptal/iadeyi vpos.ziraatkatilim.com.tr panelinden yapıp siparişe “elle işle” ile kaydedin.',
  ],

  // Banka formu (3D Host ya da kart alanlarıyla 3D Pay). Eski koddaki alanlar ve sıra aynen.
  async baslat(ctx, a, s) {
    const G = yollar(a), r = rnd(), tutar = tutarStr(s.tutar);
    const f = { MbrId: a.mbr, MerchantID: a.isyeri, UserCode: a.kullanici, SecureType: s.kart ? '3DPay' : '3DHost', TxnType: 'Auth', InstallmentCount: '0', Currency: '949',
      OkUrl: s.donus, FailUrl: s.donus, OrderId: s.islemNo, PurchAmount: tutar, Lang: 'TR', Rnd: r };
    if (a.formSifre) f.UserPass = a.sifre; // bankanın örnek formunda var; varsayılan kapalı (şifre tarayıcıda görünür olmasın)
    f.Hash = await sha1B64(f.MbrId + f.OrderId + f.PurchAmount + f.OkUrl + f.FailUrl + f.TxnType + f.InstallmentCount + f.Rnd + a.anahtar);
    return { tip: 'form', gateway: s.kart ? G.pay : G.host, inputs: f, kartAlanlari: s.kart ? { ad: 'CardHolderName', no: 'Pan', skt: 'Expiry', cvv: 'Cvv2' } : null };
  },

  // Bankadan dönüş: { islemNo, tutar (beklenen), govde (bankanın POST alanları) }
  async sonuc(ctx, a, { islemNo, tutar, govde }) {
    const banka = govde || {}, s = await sorgula(ctx, a, islemNo);
    const ib = [(banka.MerchantID || a.isyeri), a.anahtar, (banka.OrderId || islemNo), (banka.AuthCode || ''), (banka.ProcReturnCode || '')];
    const imza = !!(banka.ResponseHash && banka.ResponseRnd) && ((await sha1B64(ib.join('') + (banka['3DStatus'] || '') + banka.ResponseRnd + a.kullanici)) === banka.ResponseHash || (await sha1B64(ib.join('') + banka.ResponseRnd)) === banka.ResponseHash);
    // Kabul: bankaya sorgu onayı ve tutar eşleşmesi; sorguya ulaşılamazsa bankanın geçerli imzalı "00" yanıtı (sipariş no bize ait, tutar başlatırken sabitlendi)
    const dogru = (s.ok && Math.abs(s.tutar - (+tutar || 0)) < 0.01) || (!s.kod && imza && banka.ProcReturnCode === '00' && (banka.OrderId || islemNo) === islemNo);
    if (dogru) return { durum: 'odendi', onay: s.onay || banka.AuthCode || null, logOnay: s.onay || null, ref: s.ref || banka.HostRefNum || null, kart: s.kart || banka.CardMask || null, taksit: +s.taksit || 0, dogrulama: s.ok ? 'sorgu' : 'imza' };
    const imzaliRed = (banka.ProcReturnCode && banka.ProcReturnCode !== '00') || (!banka.ProcReturnCode && banka['3DStatus'] && !/^[1234]$/.test(banka['3DStatus'])); // bankanın RET bildirimi
    if (!imzaliRed && (s.ag || (!s.kod && banka.ProcReturnCode === '00'))) return { durum: 'kontrol', bankaKod: banka.ProcReturnCode || null, bankaMesaj: banka.ErrMsg || null, sorgu: s.mesaj || null };
    return { durum: 'red', kod: banka.ProcReturnCode || s.kod || null, mesaj: banka.ErrMsg || s.mesaj || null, logMesaj: (banka.ProcReturnCode ? banka.ProcReturnCode + ' ' : '') + (banka.ErrMsg || s.mesaj || 'bilinmeyen'), musteriMesaji: redMesaji(banka.ProcReturnCode, banka.ErrMsg) || (s.ag ? '' : s.mesaj) };
  },

  async sorgu(ctx, a, islemNo) { const s = await sorgula(ctx, a, islemNo); if (s.kod) delete s.ham; return s; },
  async iptal(ctx, a, { islemNo }) { return bankaIslem(ctx, a, 'Void', islemNo); },
  async iade(ctx, a, { islemNo, tutar }) { return bankaIslem(ctx, a, 'Refund', islemNo, tutarStr(tutar)); },

  // Bağlantı testi: var olmayan bir işlem numarasıyla sorgu. Banka yanıt verip kimlik hatası dönmezse bilgiler kabul edilmiştir.
  async test(ctx, a) {
    const s = await sorgula(ctx, a, 'TEST' + Date.now().toString(36).toUpperCase());
    if (s.ag) return { ok: false, mesaj: s.sorgu_kod === 'M025' ? 'Banka sunucumuzun IPv6 adresini kabul etmedi (M025). Ödeme alınır; sorgu/iade için bankanın IPv4 düzeltmesi gerekir.' : (s.mesaj || 'Bankaya ulaşılamadı') + (s.sorgu_kod ? ' (' + s.sorgu_kod + ')' : '') };
    if (!s.kod && !s.ok) return { ok: false, mesaj: s.mesaj || 'Banka yanıtı anlaşılamadı' };
    return { ok: true, mesaj: 'Banka yanıt verdi' + (s.kod ? ' (kod ' + s.kod + (s.mesaj ? ': ' + s.mesaj : '') + ')' : '') + '. Bilgiler kabul edildi.' };
  },
};
