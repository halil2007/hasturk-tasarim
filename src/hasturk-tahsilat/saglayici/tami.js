// Tami (Garanti BBVA ödeme kuruluşu) — 3D API (/payment/auth). Tami'nin form ile doğrudan gönderilebilen bir ucu yoktur:
// kart bilgisi şifreli bağlantıyla sunucumuza gelir ve anında Tami'ye iletilir; SAKLANMAZ, günlüğe yazılmaz.
// (PCI DSS açısından kart verisinin sunucudan geçtiği tek sağlayıcı budur; Tami ile sözleşmede bu model belirtilmelidir.)
// Akış: /payment/auth (callbackUrl ile) → threeDSHtmlContent (base64) müşteriye gösterilir (banka SMS ekranı) → Tami callbackUrl'e döner →
//       hashedData doğrulanır → /payment/complete-3ds → /payment/query ile tutar/durum doğrulanır.
// Kaynak: tcgunel/omnipay-tami (dev.tami.com.tr'ye dayalı, canlı farkları belgelenmiş).
import { esitMi, istek, jsonOku, tutarEsit, yuvarla, hmacB64, b64, b64url, b64urlCoz, adSoyad } from '../yardimci.js';

const API = { canli: 'https://paymentapi.tami.com.tr', test: 'https://sandbox-paymentapi.tami.com.tr' };
const kod = new TextEncoder();
async function yetkiBasligi(a) { return a.merchant_id + ':' + a.terminal_id + ':' + b64(await crypto.subtle.digest('SHA-256', kod.encode(String(a.merchant_id) + String(a.terminal_id) + String(a.secret_key)))); }
async function jws(a, govdeJson) {
  const bas = b64url(JSON.stringify({ alg: 'HS512', typ: 'JWT', kid: String(a.kid || '') })), yuk = b64url(govdeJson);
  const k = await crypto.subtle.importKey('raw', b64urlCoz(a.k), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  return bas + '.' + yuk + '.' + b64url(new Uint8Array(await crypto.subtle.sign('HMAC', k, kod.encode(bas + '.' + yuk))));
}
async function cagir(a, yol, veri) {
  const govde = { ...veri, securityHash: await jws(a, JSON.stringify(veri)) };
  const r = await istek((a.test ? API.test : API.canli) + yol, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'Accept-Language': 'tr', 'PG-Api-Version': 'v3', 'PG-Auth-Token': await yetkiBasligi(a), correlationId: 'Correlation' + crypto.randomUUID().replace(/-/g, '') }, body: JSON.stringify(govde) });
  const d = jsonOku(r.metin);
  if (!d) return { success: false, errorMessage: 'Tami yanıtı anlaşılamadı (HTTP ' + r.durum + ')' };
  return d;
}
const basarili = (d) => !!d && (d.success === true || String(d.success) === 'true');
const VARSAYILAN = 'cardOrganization+cardBrand+cardType+maskedNumber+installmentCount+currencyCode+txnAmount+orderId+systemTime+success';
function donusImzasi(a, g) {
  const metin = String(g.hashParams || VARSAYILAN).split('+').map((x) => x.trim()).filter(Boolean).map((f) => { const v = g[f]; if (f === 'success') { if (['1', 'true'].includes(String(v))) return 'true'; if (['0', 'false'].includes(String(v))) return 'false'; } return v == null ? '' : String(v); }).join('');
  return hmacB64('SHA-256', a.secret_key, metin);
}
async function sorgula(a, islemNo) {
  let d; try { d = await cagir(a, '/payment/query', { orderId: islemNo, isTransactionDetail: true }); } catch (e) { return { ok: false, ag: true, mesaj: 'Tami’ye ulaşılamadı' }; }
  if (!basarili(d)) return { ok: false, kod: d.errorCode || null, mesaj: d.errorMessage || 'Tami sorgusu başarısız', bulunamadi: /bulunamad|not\s*found/i.test(String(d.errorMessage)) };
  const ps = String(d.paymentStatus || '').toUpperCase(), os = String(d.orderStatus || '').toUpperCase(), H = Array.isArray(d.transactions) ? d.transactions : [];
  const h = H.find((t) => /^(AUTH|SALE|PAYMENT)$/i.test(String(t.transactionType || '')) && /^SUCCESS/i.test(String(t.transactionStatus || 'SUCCESS'))) || {};
  return { ok: ps === 'SUCCESS' && !/REVERSE|REFUND|CANCEL/.test(os), iptal: /REVERSE|CANCEL/.test(os), iade: /REFUND/.test(os), durum: os, tutar: +d.amount || 0, onay: h.bankAuthCode || null, ref: h.bankReferenceNumber || null, kart: (d.card && (d.card.maskedNumber || d.card.number)) || null, taksit: +d.installmentCount || 1, mesaj: ps };
}

export default {
  kod: 'tami', ad: 'Tami', tur: 'Ödeme kuruluşu (Garanti BBVA)', kartTarayicidan: false,
  formHostlari: [], // 3D ekranı Tami'nin döndürdüğü HTML ile açılır
  alanlar: [
    { ad: 'merchant_id', etiket: 'Üye işyeri numarası', zorunlu: true },
    { ad: 'terminal_id', etiket: 'Terminal numarası', zorunlu: true },
    { ad: 'secret_key', etiket: 'Güvenlik anahtarı (Secret key)', zorunlu: true, gizli: true },
    { ad: 'kid', etiket: 'Kid değeri', zorunlu: true },
    { ad: 'k', etiket: 'K değeri', zorunlu: true, gizli: true },
  ],
  not: ['Bilgiler: Tami portalı › İş Yerim › POS Yetkileri.', 'Tami’de kart bilgisi şifreli bağlantıyla sunucumuzdan Tami’ye iletilir (saklanmaz). Bu model için Tami’den API ile 3D satış yetkisi istenmelidir.'],

  // Kart sunucu üzerinden gider: { islemNo, tutar, taksit, donus, ip, musteri }, kart: { ad, no, ay, yil(YYYY), cvv }
  async kartla(a, s, kart) {
    const m = s.musteri || {}, [ad, soyad] = adSoyad(m.ad || kart.ad);
    const veri = { amount: yuvarla(s.tutar), orderId: s.islemNo, currency: 'TRY', installmentCount: Math.max(1, s.taksit || 1), paymentGroup: 'PRODUCT',
      card: { holderName: kart.ad, cvv: kart.cvv, number: kart.no, expireMonth: +kart.ay, expireYear: +kart.yil },
      buyer: { buyerId: s.islemNo, ipAddress: s.ip || '127.0.0.1', name: ad, surName: soyad, city: '', country: 'TR', zipCode: '', emailAddress: m.eposta || 'tahsilat@' + new URL(s.donus).hostname, phoneNumber: m.tel ? '90' + m.tel : '', registrationAddress: '' },
      callbackUrl: s.donus };
    let d; try { d = await cagir(a, '/payment/auth', veri); } catch (e) { throw new Error('Tami’ye ulaşılamadı'); }
    if (basarili(d) && d.threeDSHtmlContent) { let h = ''; try { h = new TextDecoder().decode(Uint8Array.from(atob(d.threeDSHtmlContent), (c) => c.charCodeAt(0))); } catch (e) {} if (h) return { tip: 'html', html: h }; }
    throw new Error(String((d && d.errorMessage) || 'Tami işlemi başlatamadı').replace(/\d[\d \-]{10,}\d/g, '••••').slice(0, 200));
  },

  async sonuc(a, { islemNo, tutar, govde }) {
    const g = govde || {};
    if (g.orderId && String(g.orderId) !== islemNo) return { durum: 'kontrol', mesaj: 'Dönüşteki işlem numarası bu tahsilata ait değil' };
    const imzaOk = g.hashedData ? esitMi(await donusImzasi(a, g), g.hashedData) : false;
    const tamam = String(g.mdStatus) === '1' && ['1', 'true'].includes(String(g.success));
    if (tamam && imzaOk) { try { await cagir(a, '/payment/complete-3ds', { orderId: islemNo }); } catch (e) {} }
    const s = await sorgula(a, islemNo);
    if (s.ok && tutarEsit(s.tutar, tutar)) return { durum: 'odendi', onay: s.onay, ref: s.ref, kart: s.kart || g.maskedNumber || null, taksit: s.taksit, dogrulama: 'Tami sorgusu' };
    if (s.ok) return { durum: 'kontrol', mesaj: 'Tami’deki tutar farklı (' + s.tutar + ')' };
    if (s.ag) return tamam ? { durum: 'kontrol', mesaj: 'Doğrulama başarılı ama sorgu yapılamadı' } : { durum: 'red', mesaj: g.mdErrorMessage || g.errorMessage || 'İşlem tamamlanamadı.' };
    if (tamam && !imzaOk) return { durum: 'kontrol', mesaj: 'Dönüş imzası tutmadı' };
    return { durum: 'red', kod: g.errorCode || s.kod || null, mesaj: g.errorMessage || g.mdErrorMessage || 'İşlem bankanız tarafından onaylanmadı.' };
  },
  async sorgu(a, islemNo) { return sorgula(a, islemNo); },
  async iptal(a, { islemNo }) { return ters(a, { orderId: islemNo }); },
  async iade(a, { islemNo, tutar }) { return ters(a, { orderId: islemNo, amount: yuvarla(tutar) }); },
  async bin(a, bin) { try { const d = await cagir(a, '/installment/bin-info', { binNumber: bin }); return basarili(d) ? { banka: d.bankName || null, marka: d.cardOrg || null, tip: d.cardType || null, ticari: !!d.isCommercial } : null; } catch (e) { return null; } },
  async test(a) { const b = await this.bin(a, '45438877'); return b ? { ok: true, mesaj: 'Tami bilgileri kabul etti.' } : { ok: false, mesaj: 'Tami bilgileri doğrulanamadı.' }; },
};
async function ters(a, veri) {
  let d; try { d = await cagir(a, '/payment/reverse', veri); } catch (e) { return { ok: false, belirsiz: true, mesaj: 'Tami’ye ulaşılamadı (sonuç belirsiz)' }; }
  return basarili(d) ? { ok: true, ref: d.bankReferenceNumber || null } : { ok: false, kod: d.errorCode || null, mesaj: d.errorMessage || 'İşlem yapılamadı' };
}
