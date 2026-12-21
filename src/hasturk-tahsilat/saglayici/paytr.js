// PayTR — iFrame API. Müşteri kart bilgisini PayTR'nin güvenli ödeme sayfasında girer (kart bize hiç gelmez).
// Müşteri yalnız bankanın 3D/SMS ekranını görür. Kesin sonuç PayTR'nin sunucudan sunucuya bildirimiyle gelir
// (PayTR Mağaza Paneli › Bildirim URL: https://<alan>/bildirim/paytr); müşterinin döndüğü sayfada ayrıca durum sorgusu yapılır.
// Token: base64(hmac_sha256(merchant_id + user_ip + merchant_oid + email + payment_amount + payment_type + installment_count + currency + test_mode + non_3d + merchant_salt, merchant_key))
// Kaynak: Voxyfy/anadolupay PayTrGateway, PayTR Direkt API. DOKÜMANLA DOĞRULA: taksitli işlemde card_type (bonus, world, axess…) alanı.
import { hmacB64, esitMi, formPost, jsonOku, tutarStr, kurus, tutarEsit, base64Utf8 } from '../yardimci.js';

const API = 'https://www.paytr.com';
const imza = (a, m) => hmacB64('SHA-256', a.merchant_key, m + a.merchant_salt);

async function durum(a, oid) {
  let r; try { r = await formPost(API + '/odeme/durum-sorgu', { merchant_id: a.merchant_id, merchant_oid: oid, paytr_token: await imza(a, a.merchant_id + oid) }); } catch (e) { return { ok: false, ag: true, mesaj: 'PayTR’ye ulaşılamadı' }; }
  const d = jsonOku(r.metin); if (!d) return { ok: false, ag: true, mesaj: 'PayTR yanıtı anlaşılamadı' };
  if (d.status !== 'success') return { ok: false, kod: d.err_no || null, mesaj: d.err_msg || 'Ödeme bulunamadı', bulunamadi: true };
  const ham = d.payment_amount ?? d.payment_total;
  return { ok: true, tutarHam: ham, tutar: +String(ham ?? 0).replace(',', '.') || 0, kart: d.masked_pan || null, taksit: +d.taksit || 1, iadeler: d.returns || null };
}
// Taksit oranları servisi: mağazanın PayTR'de tanımlı kart programı (world, bonus, axess…) başına taksit oranları (%)
// İstek: merchant_id, request_id, paytr_token = base64(hmac_sha256(merchant_id + request_id + merchant_salt, merchant_key))
async function oranlar(a) {
  const rid = String(Date.now());
  let r; try { r = await formPost(API + '/odeme/taksit-oranlari', { merchant_id: a.merchant_id, request_id: rid, paytr_token: await imza(a, a.merchant_id + rid) }); } catch (e) { return { ok: false, mesaj: 'PayTR’ye ulaşılamadı' }; }
  const d = jsonOku(r.metin); if (!d) return { ok: false, mesaj: 'PayTR yanıtı anlaşılamadı' };
  if (d.status !== 'success' || !d.oranlar || typeof d.oranlar !== 'object') return { ok: false, mesaj: 'PayTR: ' + String(d.err_msg || d.reason || 'taksit oranları alınamadı').slice(0, 150) };
  const aileler = {}, en = {};
  for (const [ad, T] of Object.entries(d.oranlar)) {
    if (!T || typeof T !== 'object') continue; const A = {};
    for (const [k, v] of Object.entries(T)) { const n = +String(k).replace(/\D/g, ''), o = +String(v).replace(',', '.'); if (n >= 2 && n <= 12 && o >= 0 && o < 100) { A[n] = Math.round(o * 100) / 100; en[n] = Math.max(en[n] || 0, A[n]); } }
    if (Object.keys(A).length) aileler[String(ad).slice(0, 30)] = A;
  }
  const secenekler = Object.keys(en).map(Number).sort((x, y) => x - y).map((n) => ({ n, oran: en[n] }));
  if (!secenekler.length) return { ok: false, mesaj: 'PayTR taksit oranı bildirmedi (mağazanızda taksit kapalı olabilir).' };
  return { ok: true, secenekler, aileler };
}
const tutarUyar = (x, b) => { const n = +String(x ?? '').replace(',', '.'); return n > 0 && (tutarEsit(n, b) || (!/[.,]/.test(String(x)) && tutarEsit(n / 100, b))); };

export default {
  kod: 'paytr', ad: 'PayTR', tur: 'Ödeme kuruluşu', kartTarayicidan: true, kartHarici: true,
  formHostlari: ['https://www.paytr.com'],
  alanlar: [
    { ad: 'merchant_id', etiket: 'Mağaza no (merchant_id)', zorunlu: true },
    { ad: 'merchant_key', etiket: 'Mağaza parolası (merchant_key)', zorunlu: true, gizli: true },
    { ad: 'merchant_salt', etiket: 'Mağaza gizli anahtarı (merchant_salt)', zorunlu: true, gizli: true },
  ],
  not: ['PayTR Mağaza Paneli › Destek & Kurulum › Ayarlar › Bildirim URL: {bildirim}', 'Taksit seçenekleri PayTR’de tanımlı kart programlarına (Bonus, World, Axess…) göredir.'],

  // iFrame API (Tohum Express'te çalışan yöntem): sunucu get-token ile anahtar alır, müşteri PayTR'nin güvenli kart sayfasına geçer.
  // Bu mağazada "Direkt API" (kartın bizim formdan gönderilmesi) açık değil; PayTR isteği iFrame kurallarıyla reddediyordu.
  // paytr_token = base64(hmac_sha256(merchant_id + user_ip + merchant_oid + email + payment_amount(kuruş) + user_basket(base64) + no_installment + max_installment + currency + test_mode + merchant_salt, merchant_key))
  async hazirla(a, s) {
    const m = s.musteri || {}, taksitli = s.taksit > 1;
    const f = { merchant_id: a.merchant_id, user_ip: s.ip || '', merchant_oid: s.islemNo, email: m.eposta || 'tahsilat@' + new URL(s.donus).hostname, payment_amount: kurus(s.tutar),
      user_basket: base64Utf8(JSON.stringify([[String(s.aciklama || 'Tahsilat').slice(0, 100), tutarStr(s.tutar), 1]])),
      no_installment: taksitli ? '0' : '1', max_installment: taksitli ? String(s.taksit) : '0', currency: 'TL', test_mode: a.test ? '1' : '0' };
    f.paytr_token = await imza(a, f.merchant_id + f.user_ip + f.merchant_oid + f.email + f.payment_amount + f.user_basket + f.no_installment + f.max_installment + f.currency + f.test_mode);
    Object.assign(f, { debug_on: a.test ? '1' : '0', user_name: String(m.ad || 'Müşteri').slice(0, 60), user_address: 'Türkiye', user_phone: m.tel ? '0' + m.tel : '05000000000',
      merchant_ok_url: s.donus, merchant_fail_url: s.donus + '?d=f', timeout_limit: '30', lang: 'tr' });
    let r; try { r = await formPost(API + '/odeme/api/get-token', f); } catch (e) { throw new Error('PayTR’ye ulaşılamadı'); }
    const d = jsonOku(r.metin);
    if (!d || d.status !== 'success' || !d.token) throw new Error('PayTR ödemeyi başlatamadı' + (d && d.reason ? ': ' + String(d.reason).slice(0, 200) : ''));
    return { tip: 'git', url: API + '/odeme/guvenli/' + encodeURIComponent(d.token) };
  },

  async bildirim(a, b) {
    if (!b || !b.hash || !b.merchant_oid || !esitMi(await hmacB64('SHA-256', a.merchant_key, String(b.merchant_oid) + a.merchant_salt + String(b.status ?? '') + String(b.total_amount ?? '')), b.hash)) return { gecerli: false };
    if (b.status === 'success') return { gecerli: true, islemNo: String(b.merchant_oid), durum: 'odendi', tutarKurus: +b.total_amount || 0, odemeKurus: b.payment_amount != null ? +b.payment_amount : null, taksit: +b.installment_count || 1, test: b.test_mode === '1' };
    return { gecerli: true, islemNo: String(b.merchant_oid), durum: 'red', kod: b.failed_reason_code || null, mesaj: b.failed_reason_msg || 'Ödeme başarısız' };
  },
  // Toplam (vade farkı dahil) beklenen çekim tutarına eşit olmalı
  bildirimTutarUyar: (r, beklenen) => r.tutarKurus === +kurus(beklenen) || (r.odemeKurus != null && r.odemeKurus === +kurus(beklenen)),

  async sonuc(a, { islemNo, tutar, govde }) {
    const s = await durum(a, islemNo);
    if (s.ok && tutarUyar(s.tutarHam, tutar)) return { durum: 'odendi', ref: islemNo, kart: s.kart, taksit: s.taksit, dogrulama: 'PayTR durum sorgusu' };
    if (s.ok) return { durum: 'kontrol', mesaj: 'PayTR’deki tutar farklı (' + s.tutarHam + ')' };
    const g = govde || {}, hata = g.failed_reason_msg || g.fail_message || g.err_msg;
    if (g.d === 'f' && !hata && !s.ok && !s.ag) return { durum: 'red', mesaj: 'Ödeme PayTR sayfasında tamamlanmadı.' };
    if (hata && !s.ag) return { durum: 'red', kod: g.failed_reason_code || null, mesaj: hata };
    if ((govde || {}).failed_reason_msg && !s.ag) return { durum: 'red', kod: govde.failed_reason_code || null, mesaj: govde.failed_reason_msg };
    return { durum: 'bekle' };
  },
  async sorgu(a, islemNo) { return durum(a, islemNo); },
  async iade(a, { islemNo, tutar }) {
    const t = tutarStr(tutar);
    let r; try { r = await formPost(API + '/odeme/iade', { merchant_id: a.merchant_id, merchant_oid: islemNo, return_amount: t, paytr_token: await imza(a, a.merchant_id + islemNo + t) }); } catch (e) { return { ok: false, belirsiz: true, mesaj: 'PayTR’ye ulaşılamadı (sonuç belirsiz)' }; }
    const d = jsonOku(r.metin); if (!d) return { ok: false, belirsiz: true, mesaj: 'PayTR yanıtı anlaşılamadı (sonuç belirsiz)' };
    return d.status === 'success' ? { ok: true, ref: d.reference_no || null } : { ok: false, kod: d.err_no || null, mesaj: d.err_msg || 'İade yapılamadı' };
  },
  async iptal(a, x) { return this.iade(a, x); }, // PayTR'de ayrı iptal yok: tam tutar iadesi
  async bin(a, bin) {
    try { const r = await formPost(API + '/odeme/api/bin-detail', { merchant_id: a.merchant_id, bin_number: bin, paytr_token: await hmacB64('SHA-256', a.merchant_key, bin + a.merchant_id + a.merchant_salt) }); const d = jsonOku(r.metin);
      return d && d.status === 'success' ? { banka: d.bank || d.bankName || null, aile: String(d.brand || '').toLowerCase() || null, tip: d.cardType || null, ticari: d.businessCard === '1' } : null; } catch (e) { return null; }
  },
  oranlar,
  async test(a) { const s = await durum(a, 'TEST' + Date.now()); return s.ag ? { ok: false, mesaj: s.mesaj } : /bulunamad/i.test(String(s.mesaj)) ? { ok: true, mesaj: 'PayTR bilgileri kabul etti (deneme sorgusu yanıtlandı).' } : /token|hash|merchant/i.test(String(s.mesaj)) ? { ok: false, mesaj: 'PayTR: ' + s.mesaj } : { ok: true, mesaj: 'PayTR bilgileri kabul etti.' }; },
};
