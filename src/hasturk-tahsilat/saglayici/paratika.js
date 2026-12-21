// Paratika — 3D Pay (doğrudan form): sunucu SESSIONTOKEN alır; kart alanları tarayıcıdan DOĞRUDAN
// {api}/post/sale3d/{sessionToken} adresine gönderilir (sunucumuza gelmez). 3D şifre ekranından sonra Paratika RETURNURL'e döner;
// sunucu sdSha512 imzasını (anahtar girildiyse) doğrular ve QUERYTRANSACTION ile işlemi sorgular.
// Alan adları: Voxyfy/anadolupay ParatikaGateway (docs.paratika.com.tr kaynaklı). DOKÜMANLA DOĞRULA: sale3d form alanları.
import { sha512Hex, esitMi, formPost, jsonOku, tutarStr, tutarEsit } from '../yardimci.js';

const ADRES = { canli: 'https://vpos.paratika.com.tr/paratika/api/v2', test: 'https://test.paratika.com.tr/paratika/api/v2' };
const api = (a) => (a.test ? ADRES.test : ADRES.canli);
const cagir = async (a, alanlar) => { const r = await formPost(api(a), { ...alanlar, MERCHANT: a.merchant, MERCHANTUSER: a.kullanici, MERCHANTPASSWORD: a.sifre }); const d = jsonOku(r.metin); if (!d) throw new Error('Paratika yanıtı anlaşılamadı'); return d; };
const hataMetni = (d) => (d && (d.errorMsg || d.responseMsg || d.pgTranErrorText)) || 'Paratika isteği başarısız';

async function sorgula(a, islemNo) {
  let d; try { d = await cagir(a, { ACTION: 'QUERYTRANSACTION', MERCHANTPAYMENTID: islemNo }); } catch (e) { return { ok: false, ag: true, mesaj: 'Paratika’ya ulaşılamadı' }; }
  const L = Array.isArray(d.transactionList) ? d.transactionList : [];
  const satis = L.find((x) => /^(SALE|POSTAUTH)$/i.test(x.transactionType || '') && x.transactionStatus === 'AP');
  const iptal = L.some((x) => /^VOID$/i.test(x.transactionType || '') && x.transactionStatus === 'AP');
  if (!satis) { const son = L[L.length - 1]; return { ok: false, kod: (son && (son.pgTranErrorCode || son.transactionStatus)) || d.errorCode || null, mesaj: (son && son.pgTranErrorText) || (L.length ? 'Onaylı satış yok' : 'İşlem bulunamadı'), bulunamadi: !L.length }; }
  return { ok: !iptal, iptal, tutar: +String(satis.amount ?? 0).replace(',', '.') || 0, onay: satis.authCode || null, ref: satis.pgTranId || null, kart: satis.bin && satis.panLast4 ? satis.bin + '******' + satis.panLast4 : null, taksit: +satis.installmentCount || 1 };
}

export default {
  kod: 'paratika', ad: 'Paratika', tur: 'Ödeme kuruluşu', kartTarayicidan: true,
  formHostlari: ['https://vpos.paratika.com.tr', 'https://test.paratika.com.tr'],
  alanlar: [
    { ad: 'merchant', etiket: 'Üye işyeri no (MERCHANT)', zorunlu: true },
    { ad: 'kullanici', etiket: 'API kullanıcısı (MERCHANTUSER)', zorunlu: true },
    { ad: 'sifre', etiket: 'API şifresi (MERCHANTPASSWORD)', zorunlu: true, gizli: true },
    { ad: 'gizli_anahtar', etiket: 'Dönüş imzası anahtarı (sdSha512, önerilir)', gizli: true },
  ],
  not: ['Paratika panelinde rolü “API” olan bir kullanıcı oluşturun.', 'Kart bilgisi tarayıcıdan doğrudan Paratika’ya gider (3D Pay).', 'Taksit seçenekleri Paratika’da tanımlı POS’lara göredir.'],

  async hazirla(a, s) {
    const m = s.musteri || {};
    const kalem = [{ code: s.islemNo, productCode: s.islemNo, name: String(s.aciklama || 'Tahsilat').slice(0, 100), description: String(s.aciklama || 'Tahsilat').slice(0, 100), quantity: 1, amount: +tutarStr(s.tutar) }];
    let d; try { d = await cagir(a, { ACTION: 'SESSIONTOKEN', SESSIONTYPE: 'PAYMENTSESSION', MERCHANTPAYMENTID: s.islemNo, AMOUNT: tutarStr(s.tutar), CURRENCY: 'TRY', RETURNURL: s.donus,
      CUSTOMER: String(m.eposta || m.tel || s.islemNo).slice(0, 100), CUSTOMERNAME: String(m.ad || 'Müşteri').slice(0, 100), ...(m.eposta ? { CUSTOMEREMAIL: m.eposta } : {}), ...(m.tel ? { CUSTOMERPHONE: m.tel } : {}), ...(s.ip ? { CUSTOMERIP: s.ip } : {}),
      ORDERITEMS: encodeURIComponent(JSON.stringify(kalem)) }); } catch (e) { throw new Error('Paratika’ya ulaşılamadı'); }
    if (d.responseCode !== '00' || !d.sessionToken) throw new Error('Paratika ödeme başlatılamadı: ' + String(hataMetni(d)).slice(0, 160));
    return { tip: 'form', action: api(a) + '/post/sale3d/' + encodeURIComponent(d.sessionToken), alanlar: { installmentCount: String(Math.max(1, s.taksit || 1)), callbackUrl: s.donus },
      kart: { ad: 'cardOwner', no: 'pan', ay: 'expiryMonth', yil: 'expiryYear', yilBicim: 'YYYY', cvv: 'cvv' } };
  },

  async sonuc(a, { islemNo, tutar, govde }) {
    let b = govde || {};
    const imzaVar = !!(a.gizli_anahtar && b.sdSha512);
    if (imzaVar) { const bek = await sha512Hex([b.merchantPaymentId, b.customerId, b.sessionToken, b.responseCode, b.random, a.gizli_anahtar].map((x) => String(x ?? '')).join('|')); if (!esitMi(bek, String(b.sdSha512).toLowerCase())) b = {}; }
    if (b.merchantPaymentId && String(b.merchantPaymentId) !== islemNo) return { durum: 'kontrol', mesaj: 'Dönüşteki işlem numarası bu tahsilata ait değil' };
    const s = await sorgula(a, islemNo);
    if (s.ok && tutarEsit(s.tutar, tutar)) return { durum: 'odendi', onay: s.onay, ref: s.ref, kart: s.kart, taksit: s.taksit, dogrulama: 'Paratika sorgusu' };
    if (s.ok) return { durum: 'kontrol', mesaj: 'Paratika’daki tutar farklı (' + s.tutar + ')' };
    if (s.ag) return b.responseCode === '00' ? { durum: 'kontrol', mesaj: 'Dönüş başarılı ama sorgu yapılamadı' } : { durum: 'bekle' };
    if (s.iptal) return { durum: 'kontrol', mesaj: 'Satış iptal görünüyor' };
    if (s.bulunamadi && !b.responseCode) return { durum: 'bekle' };
    return { durum: 'red', kod: b.responseCode || s.kod || null, mesaj: b.errorMsg || b.responseMsg || s.mesaj || 'İşlem bankanız tarafından onaylanmadı.' };
  },

  async sorgu(a, islemNo) { return sorgula(a, islemNo); },
  async iade(a, { islemNo, tutar }) { return islem(a, { ACTION: 'REFUND', MERCHANTPAYMENTID: islemNo, AMOUNT: tutarStr(tutar), CURRENCY: 'TRY' }); },
  async iptal(a, { islemNo }) { return islem(a, { ACTION: 'VOID', MERCHANTPAYMENTID: islemNo }); },
  async bin(a, bin) {
    try { const d = await cagir(a, { ACTION: 'QUERYBIN', BIN: bin }); const x = (d.bin || d.binInfo || d) || {}; return { banka: x.issuer || x.bankName || null, marka: x.cardBrand || x.brand || null, tip: x.cardType || null }; } catch (e) { return null; }
  },
  async test(a) { try { await this.hazirla(a, { islemNo: 'TEST' + Date.now().toString(36).toUpperCase(), tutar: 1, donus: 'https://example.com/d', musteri: { ad: 'Test' } }); return { ok: true, mesaj: 'Paratika oturum anahtarı verdi; bilgiler doğru.' }; } catch (e) { return { ok: false, mesaj: e.message }; } },
};

async function islem(a, alanlar) {
  let d; try { d = await cagir(a, alanlar); } catch (e) { return { ok: false, belirsiz: true, mesaj: 'Paratika’ya ulaşılamadı (sonuç belirsiz)' }; }
  return d.responseCode === '00' ? { ok: true, ref: d.pgTranId || null } : { ok: false, kod: d.errorCode || d.responseCode || null, mesaj: hataMetni(d) };
}
