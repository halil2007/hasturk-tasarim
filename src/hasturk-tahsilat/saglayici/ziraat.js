// Ziraat Katılım sanal POS (PayFor altyapısı) — 3D Pay.
// Kart formu bizim ödeme sayfamızdadır; kart alanları tarayıcıdan DOĞRUDAN bankanın 3D adresine gönderilir (sunucumuza gelmez).
// Müşteri yalnız bankanın SMS doğrulama ekranını görür, sonra OkUrl/FailUrl ile bize döner.
// Sonuç tarayıcıdan geldiği için ona güvenilmez: sunucu OrderInquiry ile bankaya sorar; tutar ve onay tutunca ödendi.
// İstek hash'i: base64(sha1(MbrId + OrderId + PurchAmount + OkUrl + FailUrl + TxnType + InstallmentCount + Rnd + MerchantPass))
// Yanıt hash'i (iki varyant; bkz. docs/odeme/payfor.md): base64(sha1(MerchantID + MerchantPass + OrderId + AuthCode + ProcReturnCode [+ 3DStatus] + ResponseRnd [+ UserCode]))
// Not: banka XML servisi (sorgu/iade/iptal) isteği gönderen sunucunun IPv4 adresine bakar; Cloudflare'in IPv6 çıkışı "M025" hatası verir.
// Türkiye'deki sabit IPv4'lü sunucuda (sunucu/ uyum katmanı) bu sorun yoktur; Cloudflare'de sorgu yapılamazsa imzalı banka yanıtı kabul edilir.
import { sha1B64, xmlEsc, xmlAl, tutarStr, tutarEsit, esitMi, istek } from '../yardimci.js';

const GW = {
  canli: { pay: 'https://vpos.ziraatkatilim.com.tr/MPI/Default.aspx', api: 'https://vpos.ziraatkatilim.com.tr/Mpi/XMLGate.aspx' },
  test: { pay: 'https://payfortestziraatkatilim.cordisnetwork.com/Mpi/Default.aspx', api: 'https://payfortestziraatkatilim.cordisnetwork.com/Mpi/XMLGate.aspx' },
};
const gw = (a) => (a.test ? GW.test : GW.canli);
const rnd = () => String(Date.now()) + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => String(b % 10)).join('');
const bankaPost = async (a, xml) => (await istek(gw(a).api, { method: 'POST', headers: { 'Content-Type': 'text/xml; charset=UTF-8' }, body: xml })).metin;
const kimlikXml = (a) => `<MbrId>${xmlEsc(a.mbr)}</MbrId><MerchantID>${xmlEsc(a.isyeri)}</MerchantID><UserCode>${xmlEsc(a.kullanici)}</UserCode><UserPass>${xmlEsc(a.sifre)}</UserPass>`;

export const RED = {
  MR15: 'Doğrulama ekranında işlem iptal edildi.', '05': 'İşlem bankanız tarafından onaylanmadı.', '51': 'Kartın bakiyesi ya da limiti yetersiz.', '54': 'Kartın son kullanma tarihi geçmiş.',
  '57': 'Kart internet işlemlerine kapalı olabilir; bankanızla görüşün.', '58': 'Kart bu işleme kapalı.', '14': 'Kart numarası geçersiz.', '12': 'İşlem bankanız tarafından reddedildi.',
  '41': 'Kart kayıp olarak bildirilmiş.', '43': 'Kart çalıntı olarak bildirilmiş.', '62': 'Kart kısıtlı.', '65': 'Kartın günlük işlem sınırı dolmuş.', '82': 'Güvenlik kodu (CVV) hatalı.', 'N7': 'Güvenlik kodu (CVV) hatalı.',
  '91': 'Bankaya şu an ulaşılamıyor; biraz sonra tekrar deneyin.', '96': 'Banka sisteminde geçici bir sorun var.',
};

async function sorgula(a, orderId) {
  let son = '';
  for (const alan of ['OrderId', 'OrgOrderId']) {
    let t; try { t = await bankaPost(a, `<?xml version="1.0" encoding="UTF-8"?><PayforRequest>${kimlikXml(a)}<${alan}>${xmlEsc(orderId)}</${alan}><SecureType>Inquiry</SecureType><TxnType>OrderInquiry</TxnType><Currency>949</Currency><Lang>TR</Lang></PayforRequest>`); }
    catch (e) { return { ok: false, ag: true, mesaj: 'Bankaya ulaşılamadı' }; }
    son = t; const kod = xmlAl(t, 'ProcReturnCode'), tip = xmlAl(t, 'TxnType');
    if (/^M\d+/i.test(kod)) return { ok: false, ag: true, mesaj: (xmlAl(t, 'ErrMsg') || 'Banka sorgusu yapılamadı') + ' (' + kod + ')' };
    const s = { ok: kod === '00' && /^(Auth|InstallmentAuth)$/i.test(tip) && !(+xmlAl(t, 'VoidDate') > 0), iptal: +xmlAl(t, 'VoidDate') > 0, kod, mesaj: xmlAl(t, 'ErrMsg'),
      tutar: +String(xmlAl(t, 'PurchAmount')).replace(',', '.') || 0, onay: xmlAl(t, 'AuthCode') || null, ref: xmlAl(t, 'HostRefNum') || null, kart: xmlAl(t, 'CardMask') || null, taksit: +xmlAl(t, 'InstallmentCount') || 1 };
    if (s.ok || kod) return s;
  }
  return { ok: false, mesaj: 'Banka sorgu yanıtı anlaşılamadı', ham: son.slice(0, 200) };
}

export default {
  kod: 'ziraat', ad: 'Ziraat Katılım', tur: 'Banka sanal POS', kartTarayicidan: true,
  formHostlari: ['https://vpos.ziraatkatilim.com.tr', 'https://payfortestziraatkatilim.cordisnetwork.com'],
  alanlar: [
    { ad: 'mbr', etiket: 'Kurum kodu (MbrId)', zorunlu: true },
    { ad: 'isyeri', etiket: 'Üye işyeri no (MerchantID)', zorunlu: true },
    { ad: 'kullanici', etiket: 'API kullanıcısı (UserCode)', zorunlu: true },
    { ad: 'sifre', etiket: 'API şifresi (UserPass)', zorunlu: true, gizli: true },
    { ad: 'anahtar', etiket: '3D anahtarı (MerchantPass)', zorunlu: true, gizli: true },
  ],
  not: ['3D Pay modeli kullanılır: kart bilgisi müşterinin tarayıcısından doğrudan bankaya gider, sunucumuza uğramaz.', 'Taksit: bankanın sözleşmenizde açtığı taksit sayıları ve kart programları geçerlidir; kapalı taksit seçilirse banka reddeder.', 'İade, iptal ve sorgu için banka sunucunun IPv4 adresini ister. Türkiye sunucusunda sabit IP bankaya bildirilmelidir.'],

  async hazirla(a, s) {
    const f = { MbrId: a.mbr, MerchantID: a.isyeri, UserCode: a.kullanici, SecureType: '3DPay', TxnType: 'Auth', InstallmentCount: s.taksit > 1 ? String(s.taksit) : '0', Currency: '949',
      OkUrl: s.donus, FailUrl: s.donus, OrderId: s.islemNo, PurchAmount: tutarStr(s.tutar), Lang: 'TR', Rnd: rnd() };
    f.Hash = await sha1B64(f.MbrId + f.OrderId + f.PurchAmount + f.OkUrl + f.FailUrl + f.TxnType + f.InstallmentCount + f.Rnd + a.anahtar);
    return { tip: 'form', action: gw(a).pay, alanlar: f, kart: { ad: 'CardHolderName', no: 'Pan', sk: 'Expiry', skBicim: 'AAYY', cvv: 'Cvv2' } };
  },

  async sonuc(a, { islemNo, tutar, govde }) {
    const b = govde || {};
    if (b.OrderId && b.OrderId !== islemNo) return { durum: 'kontrol', mesaj: 'Dönüşteki işlem numarası bu tahsilata ait değil' };
    const ib = [(b.MerchantID || a.isyeri), a.anahtar, (b.OrderId || islemNo), (b.AuthCode || ''), (b.ProcReturnCode || '')];
    const imza = !!(b.ResponseHash && b.ResponseRnd) && (esitMi(await sha1B64(ib.join('') + (b['3DStatus'] || '') + b.ResponseRnd + a.kullanici), b.ResponseHash) || esitMi(await sha1B64(ib.join('') + b.ResponseRnd), b.ResponseHash));
    const s = await sorgula(a, islemNo);
    if (s.ok && tutarEsit(s.tutar, tutar)) return { durum: 'odendi', onay: s.onay || b.AuthCode || null, ref: s.ref || b.HostRefNum || null, kart: s.kart || b.CardMask || null, taksit: s.taksit, dogrulama: 'banka sorgusu' };
    if (s.ok) return { durum: 'kontrol', mesaj: 'Bankadaki tutar farklı (' + s.tutar + ')' };
    if (s.ag && imza && b.ProcReturnCode === '00') return { durum: 'odendi', onay: b.AuthCode || null, ref: b.HostRefNum || null, kart: b.CardMask || null, taksit: +b.InstallmentCount || 1, dogrulama: 'imzalı banka yanıtı (sorgu yapılamadı: ' + s.mesaj + ')' };
    if (s.ag) return b.ProcReturnCode === '00' ? { durum: 'kontrol', mesaj: 'Banka başarılı dedi ama doğrulanamadı: ' + s.mesaj } : { durum: 'red', kod: b.ProcReturnCode || b.mdStatus || null, mesaj: RED[String(b.ProcReturnCode || '').toUpperCase()] || b.ErrMsg || 'İşlem tamamlanamadı.' };
    if (s.iptal) return { durum: 'kontrol', mesaj: 'İşlem bankada iptal görünüyor' };
    const k = String(b.ProcReturnCode || s.kod || '').toUpperCase();
    return { durum: 'red', kod: k || null, mesaj: RED[k] || (/^MR/.test(k) ? '3D Secure doğrulaması tamamlanamadı.' : b.ErrMsg || s.mesaj || 'İşlem bankanız tarafından onaylanmadı.') };
  },

  async sorgu(a, islemNo) { return sorgula(a, islemNo); },
  async iptal(a, { islemNo }) { return banka(a, 'Void', islemNo); },
  async iade(a, { islemNo, tutar }) { return banka(a, 'Refund', islemNo, tutarStr(tutar)); },
  async test(a) {
    const s = await sorgula(a, 'TEST' + Date.now());
    if (s.ag && /M025/.test(s.mesaj || '')) return { ok: true, uyari: true, mesaj: 'Bankaya ulaşıldı. Kartla ödeme alma çalışır (sonuç bankanın imzalı yanıtıyla doğrulanır). Ancak banka, Cloudflare sunucusunun IPv6 adresini kabul etmediği için panelden sorgu, iade ve iptal yapılamaz (M025); bunları Ziraat Katılım sanal POS panelinden yapın. Kalıcı çözüm: bankadan IPv6 desteği istemek ya da sabit IPv4’lü sunucu.' };
    return s.ag ? { ok: false, mesaj: s.mesaj } : { ok: true, mesaj: 'Banka servisi yanıt verdi (' + (s.kod || 'sorgu') + ').' }; },
};

async function banka(a, tip, orgOrderId, tutar) {
  let t; try { t = await bankaPost(a, `<?xml version="1.0" encoding="UTF-8"?><PayforRequest>${kimlikXml(a)}<OrgOrderId>${xmlEsc(orgOrderId)}</OrgOrderId><SecureType>NonSecure</SecureType><TxnType>${tip}</TxnType>${tip === 'Refund' ? `<PurchAmount>${xmlEsc(tutar)}</PurchAmount>` : ''}<Currency>949</Currency><Lang>TR</Lang></PayforRequest>`); }
  catch (e) { return { ok: false, belirsiz: true, mesaj: 'Bankaya ulaşılamadı (sonuç belirsiz; banka panelinden kontrol edin)' }; }
  const kod = xmlAl(t, 'ProcReturnCode');
  return kod === '00' ? { ok: true, onay: xmlAl(t, 'AuthCode') || null, ref: xmlAl(t, 'HostRefNum') || null } : { ok: false, kod: kod || null, mesaj: xmlAl(t, 'ErrMsg') || 'Banka işlemi reddetti' };
}
