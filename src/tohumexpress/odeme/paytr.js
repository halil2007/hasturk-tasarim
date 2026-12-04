// PayTR adaptörü — iFrame API.
// Akış: sunucu get-token ile ödeme anahtarı alır → ödeme sayfasında https://www.paytr.com/odeme/guvenli/<token> iframe'i açılır →
// PayTR sonucu sunucudan sunucuya "Bildirim URL"sine (POST /odeme/bildirim/paytr) gönderir; hash doğrulanır, "OK" yanıtı verilir.
// Müşterinin döndüğü merchant_ok_url / merchant_fail_url (/odeme/sonuc) yalnız bilgi sayfasıdır; sipariş ancak doğrulanmış
// bildirimle ya da sunucunun yaptığı durum sorgusuyla ödendi olur.
// Hash ve alanlar PayTR iFrame API dokümanına ve resmî örnek kodlara göredir (bkz. docs/odeme/README.md):
//   paytr_token  = base64(hmac_sha256(merchant_id + user_ip + merchant_oid + email + payment_amount + user_basket + no_installment + max_installment + currency + test_mode + merchant_salt, merchant_key))
//   bildirim     = base64(hmac_sha256(merchant_oid + merchant_salt + status + total_amount, merchant_key))
//   iade         = base64(hmac_sha256(merchant_id + merchant_oid + return_amount + merchant_salt, merchant_key))
//   durum sorgu  = base64(hmac_sha256(merchant_id + merchant_oid + merchant_salt, merchant_key))
// Ayar KV "odeme:saglayici:paytr": { aktif, test, merchant_id, merchant_key, merchant_salt }.
import { hmacSha256B64, esitMi, formPost, jsonOku, kurus, tutarStr, tutarEsit, base64Utf8, gsm } from './yardimci.js';

const API = 'https://www.paytr.com/odeme';
export const tokenHash = (a, f) => hmacSha256B64(a.merchant_key, a.merchant_id + f.user_ip + f.merchant_oid + f.email + f.payment_amount + f.user_basket + f.no_installment + f.max_installment + f.currency + f.test_mode + a.merchant_salt);
export const bildirimHash = (a, b) => hmacSha256B64(a.merchant_key, String(b.merchant_oid ?? '') + a.merchant_salt + String(b.status ?? '') + String(b.total_amount ?? ''));
const iadeHash = (a, oid, tutar) => hmacSha256B64(a.merchant_key, a.merchant_id + oid + tutar + a.merchant_salt);
const durumHash = (a, oid) => hmacSha256B64(a.merchant_key, a.merchant_id + oid + a.merchant_salt);

// DOKÜMANLA DOĞRULA: durum-sorgu yanıtındaki payment_amount / payment_total biçimi (TL ondalık mı, kuruş mu). İkisi de kabul edilir.
const odenenTutarUyar = (x, beklenen) => { const n = +String(x ?? '').replace(',', '.'); return n > 0 && (tutarEsit(n, beklenen) || (!/[.,]/.test(String(x)) && tutarEsit(n / 100, beklenen))); };

async function durumSorgu(ctx, a, oid) {
  let r; try { r = await formPost(ctx, API + '/durum-sorgu', { merchant_id: a.merchant_id, merchant_oid: oid, paytr_token: await durumHash(a, oid) }); }
  catch (e) { return { ok: false, ag: true, mesaj: 'PayTR’ye ulaşılamadı' }; }
  const d = jsonOku(r.metin); if (!d) return { ok: false, ag: true, mesaj: 'PayTR yanıtı anlaşılamadı' };
  if (d.status !== 'success') return { ok: false, kod: d.err_no || null, mesaj: d.err_msg || 'Ödeme bulunamadı' };
  return { ok: true, tutarHam: d.payment_amount ?? d.payment_total, tutar: +String(d.payment_amount ?? d.payment_total ?? 0).replace(',', '.') || 0, kart: d.masked_pan || null, taksit: +d.taksit || 0, iadeler: d.returns || null, test: String(d.test_mode ?? '') === '1' };
}

export default {
  kod: 'paytr',
  sira: 20,
  ad: 'PayTR',
  baslik: 'PayTR',
  aciklama: 'Ödeme kuruluşu. Kart bilgisi PayTR’nin güvenli ödeme çerçevesinde (iFrame) girilir; sonuç PayTR’nin sunucudan bildirimiyle doğrulanır.',
  tur: 'odeme-kurulusu',
  akis: 'iframe',
  kartAlani: false,
  taksit: true,
  testOrtami: true,
  bildirimUrl: true,
  cerceveAdresi: 'https://www.paytr.com', // ödeme çerçevesi bu kaynaktan açılır; dönüş sayfamız bu çerçevenin içinde yüklenebilmeli
  alanlar: [
    { ad: 'merchant_id', etiket: 'Mağaza no (merchant_id)', zorunlu: true, uzunluk: 20 },
    { ad: 'merchant_key', etiket: 'Mağaza parolası (merchant_key)', zorunlu: true, gizli: true, uzunluk: 100 },
    { ad: 'merchant_salt', etiket: 'Mağaza gizli anahtarı (merchant_salt)', zorunlu: true, gizli: true, uzunluk: 100 },
  ],
  panelNotu: (u) => [
    'PayTR Mağaza Paneli › Destek & Kurulum › Ayarlar › Bildirim URL alanına şu adresi yazın: ' + u.bildirim + ' (https; yönlendirme olmadan doğrudan bu adres).',
    'Mağaza no, parola ve gizli anahtar: PayTR Mağaza Paneli › Destek & Kurulum › Entegrasyon Bilgileri.',
    'Test modunda PayTR test kartlarıyla deneyin; mağazanız PayTR’de canlıya alınınca burada “Canlı”yı seçin.',
    'Bildirim URL’ye gelen istekler hash ile doğrulanır; IP kısıtlaması gerekmez.',
  ],

  async baslat(ctx, a, s) {
    const sepet = (s.sepet && s.sepet.length ? s.sepet : [{ ad: s.aciklama || 'Sipariş ' + s.islemNo, birim: s.tutar, adet: 1 }])
      .map((x) => [String(x.ad || 'Ürün').slice(0, 100), tutarStr(x.birim), Math.max(1, parseInt(x.adet, 10) || 1)]);
    const m = s.musteri || {}, ad = m.adres || {};
    const f = {
      merchant_id: a.merchant_id, user_ip: s.ip || '', merchant_oid: s.islemNo, email: m.eposta || ('odeme@' + new URL(s.donus).hostname),
      payment_amount: kurus(s.tutar), user_basket: base64Utf8(JSON.stringify(sepet)),
      no_installment: '1', max_installment: '0', // TEK ÇEKİM (kullanıcı kuralı): taksit seçeneği gösterilmez
      currency: 'TL', test_mode: a.test ? '1' : '0',
    };
    f.paytr_token = await tokenHash(a, f);
    Object.assign(f, { debug_on: a.test ? '1' : '0', user_name: String(m.ad || 'Müşteri').slice(0, 60), user_address: String([ad.adres, ad.ilce, ad.il].filter(Boolean).join(' ') || 'Türkiye').slice(0, 400),
      user_phone: (gsm(m.tel) || '05000000000').replace('+90', '0'), merchant_ok_url: s.donus, merchant_fail_url: s.donus + (s.donus.includes('?') ? '&' : '?') + 'd=f', timeout_limit: '30', lang: 'tr' });
    let r; try { r = await formPost(ctx, API + '/api/get-token', f); } catch (e) { throw new Error('PayTR’ye ulaşılamadı'); }
    const d = jsonOku(r.metin);
    if (!d || d.status !== 'success' || !d.token) throw new Error('PayTR ödeme başlatılamadı' + (d && d.reason ? ': ' + String(d.reason).slice(0, 200) : ''));
    return { tip: 'iframe', url: 'https://www.paytr.com/odeme/guvenli/' + encodeURIComponent(d.token) };
  },

  // Sunucudan sunucuya bildirim (POST /odeme/bildirim/paytr). Hash tutmazsa reddedilir (PayTR tekrar dener).
  async bildirim(ctx, a, b) {
    if (!b || !b.hash || !b.merchant_oid || !esitMi(await bildirimHash(a, b), b.hash)) return { gecerli: false, yanit: 'PAYTR notification failed: bad hash', durumKodu: 400 };
    const sonuc = { gecerli: true, islemNo: String(b.merchant_oid), yanit: 'OK' };
    if (b.status === 'success') {
      // total_amount kuruş cinsindendir; tek çekimde ödeme tutarına eşit olmalıdır (fark varsa elle kontrol)
      // Canlı ayarda test_mode=1 bildirimi gerçek tahsilat değildir: katman (testDenetle) "kontrol"e çevirir ("TEST ödemesi")
      return { ...sonuc, durum: 'odendi', tutarKurus: +b.total_amount || 0, odemeKurus: b.payment_amount != null ? +b.payment_amount : null, test: b.test_mode === '1' && !a.test ? true : undefined, odemeTipi: b.payment_type || null,
        taksit: +b.installment_count || 0 };
    }
    return { ...sonuc, durum: 'red', kod: b.failed_reason_code || null, mesaj: b.failed_reason_msg || 'Ödeme başarısız' };
  },
  // Bildirimin tutarı beklenen tutarla uyuşuyor mu (katman ortak kontrolü için)
  bildirimTutarUyar: (r, beklenen) => r.tutarKurus === +kurus(beklenen) || (r.odemeKurus != null && r.odemeKurus === +kurus(beklenen) && r.tutarKurus >= r.odemeKurus),

  // Müşterinin döndüğü sayfa: tarayıcıdan gelen hiçbir şeye güvenilmez, PayTR'ye durum sorgusu yapılır.
  async sonuc(ctx, a, { islemNo, tutar, sorgu }) {
    const s = await durumSorgu(ctx, a, islemNo);
    // DOKÜMANLA DOĞRULA: durum-sorgu yanıtında test_mode alanının bulunduğu (bulunursa canlı ayarda test işlemi "kontrol"e düşer)
    if (s.ok && odenenTutarUyar(s.tutarHam, tutar)) return { durum: 'odendi', onay: null, ref: islemNo, kart: s.kart, taksit: s.taksit, dogrulama: 'sorgu', ...(s.test && !a.test ? { test: true } : {}) };
    if (s.ok) return { durum: 'kontrol', bankaKod: null, bankaMesaj: 'Tutar uyuşmuyor (' + s.tutarHam + ')', sorgu: 'PayTR durum sorgusu' };
    if (sorgu && sorgu.get && sorgu.get('d') === 'f' && !s.ag) return { durum: 'red', kod: s.kod, mesaj: s.mesaj, logMesaj: 'PayTR: ' + (s.mesaj || 'ödeme tamamlanmadı'), musteriMesaji: 'Ödeme tamamlanamadı.' };
    return { durum: 'bekle' }; // bildirim henüz gelmemiş olabilir: sayfa kendini yeniler
  },

  async sorgu(ctx, a, islemNo) { const s = await durumSorgu(ctx, a, islemNo); return { ok: s.ok, kod: s.kod || null, mesaj: s.mesaj || (s.ok ? 'Ödeme bulundu' : ''), tutar: s.tutar || 0, kart: s.kart || null, onay: null, ag: s.ag }; },

  async iade(ctx, a, { islemNo, tutar }) {
    const t = tutarStr(tutar);
    let r; try { r = await formPost(ctx, API + '/iade', { merchant_id: a.merchant_id, merchant_oid: islemNo, return_amount: t, paytr_token: await iadeHash(a, islemNo, t) }); }
    catch (e) { return { ok: false, belirsiz: true, mesaj: 'PayTR’ye ulaşılamadı (iade sonucu belirsiz)' }; }
    const d = jsonOku(r.metin); if (!d) return { ok: false, belirsiz: true, mesaj: 'PayTR yanıtı anlaşılamadı (iade sonucu belirsiz)' };
    return d.status === 'success' ? { ok: true, kod: null, mesaj: '', onay: d.reference_no || null } : { ok: false, kod: d.err_no || null, mesaj: d.err_msg || 'İade yapılamadı' };
  },
  // PayTR iFrame API'de ayrı bir iptal servisi bulunamadı; tutarın tamamı iade edilir.
  // DOKÜMANLA DOĞRULA: aynı gün yapılan tam iadenin PayTR'de iptal olarak işlenip işlenmediği.
  async iptal(ctx, a, { islemNo, tutar }) { return this.iade(ctx, a, { islemNo, tutar }); },

  // Bağlantı testi: 1,00 TL'lik ödeme anahtarı istenir (çekim yapılmaz; anahtar kullanılmazsa süresi dolar).
  async test(ctx, a) {
    try { await this.baslat(ctx, a, { islemNo: 'TEST' + Date.now().toString(36).toUpperCase(), tutar: 1, ip: ctx.ip || '127.0.0.1', donus: (ctx.origin || 'https://example.com') + '/odeme/sonuc', musteri: { ad: 'Test', eposta: '' }, sepet: [{ ad: 'Bağlantı testi', birim: 1, adet: 1 }] }); return { ok: true, mesaj: 'PayTR ödeme anahtarı verdi; bilgiler doğru.' }; }
    catch (e) { return { ok: false, mesaj: e.message }; }
  },
};
