// Sipay "ccpayment" API'sini kullanan ödeme kuruluşları için ortak kod (Sipay, QNB Pay).
// Her sağlayıcı ayrı dosyada (sipay.js, qnbpay.js) ccpaymentAdaptoru({...}) ile kendi kaydını oluşturur; adresler, hash sürümü ve
// ödeme başlatma biçimi orada seçilir.
//
// Kimlik: POST {kök}/api/token { app_id, app_secret } → data.token (+ data.expires_at) → sonraki isteklerde "Authorization: <token>"
//   (resmî PHP SDK SipayResource::getHttpHeaders böyle gönderir; topluluk paketleri "Bearer <token>" kullanıyor).
//   DOKÜMANLA DOĞRULA: Authorization başlığının biçimi (öneksiz token mı, "Bearer" mı). Resmî SDK izlendi.
//   Token expires_at'e kadar bellekte tutulur (expires_at saat dilimi belirsiz: dilimsiz değer Türkiye saati sayılır, böylece
//   süre hiçbir zaman olduğundan uzun hesaplanmaz). 401 gelirse token yenilenip istek bir kez tekrarlanır.
// Ödeme başlatma biçimleri:
//   - 'link' : POST /purchase/link → Sipay'in markalı ödeme sayfası (kart sağlayıcıda girilir). Sipay resmî SDK'sında var.
//   - 'form' : tarayıcı kart alanlarıyla birlikte {kök}/api/paySmart3D adresine doğrudan form POST eder (kart sunucumuzdan geçmez).
// Sonuç her zaman sunucudan /api/checkstatus ile doğrulanır: transaction_status "Completed", invoice_id = islemNo, tutar eşit.
// Dönüş ve bildirimdeki hash_key yalnız ek kontrol; tek başına ödeme kararı vermez.
//
// hash_key sürümleri (Sipay resmî PHP SDK 1.3.0, HashKey::generateHashKey / generateHashKeyV2):
//   v1: veri = alanlar.join('|'); iv = sha1hex(rastgele)[0..16]; parola = sha1hex(app_secret); tuz = sha1hex(rastgele)[0..4]
//       anahtar = sha256hex(parola + tuz)[0..32] (UTF-8 bayt → AES-256); sifreli = base64(AES-256-CBC(veri, anahtar, iv))
//       hash_key = iv + ':' + tuz + ':' + sifreli, '/' → '__'
//   v2: hash_key = hex(HMAC-SHA256(app_secret, alanlar.join('|')))  (64 hex)
//   Alan sıraları: ödeme total|installments_number|currency_code|merchant_key|invoice_id · link total|currency_code|merchant_key|invoice_id
//   checkstatus invoice_id|merchant_key · refund amount|invoice_id|merchant_key
//   3D dönüşü payment_status|total|invoice_id|order_id|currency_code · satış webhook'u status|total|invoice_id|order_id|currency_code
//   Not: link ve ortak sayfa sonuçları Sipay'in PS-3655 kesim tarihine kadar v1 ile döner; bu yüzden dönüş/bildirimde iki sürüm de denenir.
//   Varsayılan sürüm v1'dir (her iki sağlayıcı). Panelden v2 seçilirse ve sunucu "hash uyuşmuyor" (status_code 68) derse istek bir kez v1 ile tekrarlanır.
//   v1 bildiriminde (form gövdesi) base64'teki "+" boşluğa dönüşmüş olabilir: çözmeden önce boşluklar "+" yapılır. v1'de yalnız fatura no
//   eşleşmesi zorunludur; ödeme kararı her zaman checkstatus'tadır.
// İade: status_code 100 = iade yapıldı, 101 = iade talebi oluşturuldu (resmî SDK ResponseStatusCode::REFUND_REQUEST_CREATED) → talep olarak kaydedilir.
//   İadeden önce checkstatus'taki total_refunded_amount ile iade edilebilir kalan hesaplanır.
// Tutarlar ondalık TL metni ("150.50"); para birimi "TRY". Hash'e giren tutar metni istekteki metinle aynıdır.
//
// Sözleşmeye ek:
//   - alanlar'da "webhook_anahtari" (sale_web_hook_key; panelde satış bildirimi tanımının anahtar adı) ve "hash_surumu" (v1/v2).
//   - 'form' biçiminde baslat dönüşü kartAlanlari = { ad, no, ay, yil, cvv } verir: son kullanma ayı ve yılı AYRI alanlardır
//     (ccpayment "skt" tek alanını kabul etmez). Katmanın teOdemeGit'i AA/YY'yi ay ve yıla böler (kartYil: 4 → 20YY).
import { esitMi, istek, jsonOku, tutarStr, yuvarla, tutarEsit, temiz, adSoyad, gsm, hmacSha256Hex } from './yardimci.js';
import { sha1Hex, sha256Hex, aesCbcSifrele, aesCbcCoz, metinBayt } from './ek-yardimci.js';

const rastgeleMetin = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

export async function hashKeyUret(alanlar, appSecret, sabit = {}) {
  const iv = sabit.iv || (await sha1Hex(rastgeleMetin())).slice(0, 16);
  const tuz = sabit.tuz || (await sha1Hex(rastgeleMetin())).slice(0, 4);
  const anahtar = (await sha256Hex((await sha1Hex(appSecret)) + tuz)).slice(0, 32);
  const sifreli = await aesCbcSifrele(metinBayt(anahtar), metinBayt(iv), alanlar.join('|'));
  return (iv + ':' + tuz + ':' + sifreli).replace(/\//g, '__');
}
// Çözülemezse null döner (sahte ya da bozuk hash).
export async function hashKeyCoz(hashKey, appSecret) {
  try {
    let h = String(hashKey || ''); if (/%[0-9A-Fa-f]{2}/.test(h)) h = decodeURIComponent(h);
    h = h.replace(/ /g, '+'); // form gövdesinde base64 "+" karakteri boşluğa dönüşmüş olabilir
    const p = h.replace(/__/g, '/').split(':'); if (p.length < 3) return null;
    const [iv, tuz] = p, sifreli = p.slice(2).join(':');
    if (iv.length !== 16) return null;
    const anahtar = (await sha256Hex((await sha1Hex(appSecret)) + tuz)).slice(0, 32);
    return (await aesCbcCoz(metinBayt(anahtar), metinBayt(iv), sifreli)).split('|');
  } catch (e) { return null; }
}
export const hashKeyV2 = (alanlar, appSecret) => hmacSha256Hex(appSecret, alanlar.map((x) => String(x ?? '').trim()).join('|'));

// Dönüş/bildirim hash'i: v2 (64 hex) ya da v1 (iv:tuz:şifreli). Alanlar beklenen değerlerle karşılaştırılır.
export async function yanitHashDogru(hashKey, appSecret, alanlar) {
  const h = String(hashKey || '').trim(); if (!h || !appSecret) return false;
  if (/^[0-9a-f]{64}$/i.test(h)) return esitMi((await hashKeyV2(alanlar, appSecret)).toLowerCase(), h.toLowerCase());
  const c = await hashKeyCoz(h, appSecret); if (!c || c.length < 3) return false;
  // v1'de alanlar şifreli taşınır; yalnız fatura no (2) eşleşmesi zorunlu (biçim farkı olan tutar/durum alanları yüzünden geçerli
  // bildirim reddedilmesin). Ödeme kararı her zaman checkstatus sorgusundadır.
  return String(c[2]).trim() !== '' && String(c[2]).trim() === String(alanlar[2] ?? '').trim();
}

// expires_at → ms. Dilimsiz "YYYY-AA-GG SS:DD:ss" Türkiye saati sayılır (UTC+3). Anlaşılamazsa null (önbelleğe alınmaz).
export const sonKullanma = (x) => { const v = String(x ?? '').trim(); if (!v) return null; const dilimli = /([zZ]|[+-]\d{2}:?\d{2})$/.test(v); const t = Date.parse(dilimli ? v.replace(' ', 'T') : v.replace(' ', 'T') + '+03:00'); return Number.isFinite(t) ? t : null; };
const TOKENLAR = new Map(); // bellek içi (Worker örneği başına); anahtar sırrın kendisini içermez
export const tokenOnbellekTemizle = () => TOKENLAR.clear();

export function ccpaymentAdaptoru(o) {
  const kok = (a) => (a.test ? o.urlTest : o.urlCanli);
  const surum = (a) => (String(a.hash_surumu || o.hashSurumu || 'v1').toLowerCase() === 'v2' ? 'v2' : 'v1');
  const hashS = (sr, a, alanlar) => (sr === 'v1' ? hashKeyUret(alanlar, a.app_secret) : hashKeyV2(alanlar, a.app_secret));
  const hash = (a, alanlar) => hashS(surum(a), a, alanlar);
  const ad = o.ad;
  const tAnahtar = async (a) => o.kod + '|' + kok(a) + '|' + a.app_id + '|' + (await sha1Hex(String(a.app_secret))).slice(0, 16);

  async function token(ctx, a, yenile = false) {
    const k = await tAnahtar(a), c = TOKENLAR.get(k);
    if (!yenile && c && c.son - 60000 > Date.now()) return { ok: true, token: c.token };
    let r; try { r = await istek(ctx, kok(a) + '/api/token', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ app_id: a.app_id, app_secret: a.app_secret }) }); }
    catch (e) { return { ok: false, ag: true, mesaj: ad + '’e ulaşılamadı' }; }
    const d = jsonOku(r.metin);
    if (!d) return { ok: false, ag: true, mesaj: ad + ' yanıtı anlaşılamadı' };
    if (+d.status_code !== 100 || !d.data || !d.data.token) return { ok: false, kod: d.status_code || null, mesaj: d.status_description || ad + ' kimlik doğrulaması başarısız' };
    const son = sonKullanma(d.data.expires_at); if (son) TOKENLAR.set(k, { token: d.data.token, son }); else TOKENLAR.delete(k);
    return { ok: true, token: d.data.token };
  }
  // uret: gövde ya da (hashSürümü) => gövde. Hash uyuşmazlığında (68) v2 → v1 bir kez; 401'de token yenilenip bir kez tekrar.
  async function api(ctx, a, yol, uret) {
    const g = typeof uret === 'function' ? uret : async () => uret;
    let sr = surum(a), yenile = false;
    for (let i = 0; i < 3; i++) {
      const t = await token(ctx, a, yenile); if (!t.ok) return t;
      let r; try { r = await istek(ctx, kok(a) + yol, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: t.token }, body: JSON.stringify(await g(sr)) }); }
      catch (e) { return { ok: false, ag: true, mesaj: ad + '’e ulaşılamadı' }; }
      if (r.durum === 401 && !yenile) { yenile = true; continue; }
      const d = jsonOku(r.metin); if (!d) return { ok: false, ag: true, mesaj: ad + ' yanıtı anlaşılamadı (HTTP ' + r.durum + ')' };
      if (+d.status_code === 68 && sr === 'v2') { sr = 'v1'; continue; }
      return { ok: true, veri: d };
    }
    return { ok: false, ag: true, mesaj: ad + ' isteği tamamlanamadı' };
  }

  // checkstatus → { ok, odendi, tutar, iade, kart, ref, kod, mesaj, taksit }
  async function durumSorgu(ctx, a, islemNo) {
    const r = await api(ctx, a, '/api/checkstatus', async (sr) => ({ merchant_key: a.merchant_key, invoice_id: String(islemNo), include_pending_status: true, hash_key: await hashS(sr, a, [String(islemNo), a.merchant_key]) }));
    if (!r.ok) return r;
    const d = r.veri;
    if (+d.status_code !== 100) return { ok: false, kod: d.status_code ?? null, mesaj: d.status_description || d.message || 'Ödeme bulunamadı' };
    const durum = String(d.transaction_status || '');
    // DOKÜMANLA DOĞRULA: checkstatus yanıtında başarılı satışın transaction_status değeri ("Completed") ve tutar alanı (transaction_amount / product_price)
    const tutar = +String(d.transaction_amount ?? d.product_price ?? d.amount ?? 0).replace(',', '.') || 0;
    return { ok: true, odendi: /^completed$/i.test(durum), bekliyor: /pending|processing/i.test(durum), durum, faturaNo: String(d.invoice_id ?? ''), tutar, iade: +String(d.total_refunded_amount ?? 0).replace(',', '.') || 0, taksit: +d.installment || 1,
      kart: d.cc_no || null, ref: d.order_id || d.transaction_id || null, mesaj: d.reason || d.message || durum, kod: d.original_bank_error_code || null };
  }

  const fatura = (s) => {
    const tutar = yuvarla(s.tutar), m = s.musteri || {}, adr = m.adres || {};
    let kalemler = (s.sepet || []).map((x) => ({ name: temiz(x.ad || 'Ürün').slice(0, 100), price: yuvarla(+(x.fiyat ?? x.birim) || 0), quantity: Math.max(1, parseInt(x.adet, 10) || 1), description: temiz(x.ad || 'Ürün').slice(0, 100) }));
    if (!kalemler.length || !tutarEsit(kalemler.reduce((t, x) => t + x.price * x.quantity, 0), tutar)) kalemler = [{ name: 'Sipariş ' + s.islemNo, price: tutar, quantity: 1, description: 'Sipariş ' + s.islemNo }];
    return { invoice_id: String(s.islemNo), invoice_description: 'Sipariş ' + s.islemNo, total: tutarStr(tutar), items: kalemler,
      return_url: s.donus, cancel_url: s.donus + (s.donus.includes('?') ? '&' : '?') + 'd=f',
      bill_address1: temiz(adr.adres || 'Türkiye').slice(0, 100), bill_city: temiz(adr.il || ''), bill_country: 'Turkey', bill_email: m.eposta || '', bill_phone: (gsm(m.tel) || '').replace('+90', '0') };
  };

  const alanlar = [
    { ad: 'merchant_key', etiket: 'Merchant Key', zorunlu: true, uzunluk: 200 },
    { ad: 'app_id', etiket: 'App Key (app_id)', zorunlu: true, uzunluk: 100 },
    { ad: 'app_secret', etiket: 'App Secret (app_secret)', zorunlu: true, gizli: true, uzunluk: 100 },
    { ad: 'webhook_anahtari', etiket: 'Satış bildirimi anahtar adı (sale_web_hook_key; isteğe bağlı)', uzunluk: 100 },
    { ad: 'hash_surumu', etiket: 'Hash sürümü', tur: 'secim', uzunluk: 2, secenekler: [{ deger: '', etiket: 'Varsayılan (' + (o.hashSurumu || 'v1') + ')' }, { deger: 'v1', etiket: 'v1 (AES)' }, { deger: 'v2', etiket: 'v2 (HMAC-SHA256; hash hatasında bir kez v1 denenir)' }] },
  ];

  return {
    kod: o.kod, ad: o.ad, baslik: o.baslik || o.ad, aciklama: o.aciklama,
    tur: 'odeme-kurulusu', kv: 'odeme:saglayici:' + o.kod,
    akis: o.baslatma === 'form' ? 'form' : 'yonlendir',
    kartAlani: o.baslatma === 'form',
    taksit: true, testOrtami: true, bildirimUrl: true,
    alanlar,
    panelNotu: o.panelNotu,

    async baslat(ctx, a, s) {
      const f = fatura(s), m = s.musteri || {}, [adi, soyadi] = adSoyad(m.ad);
      if (o.baslatma === 'form') {
        const taksit = a.taksitAcik && +s.taksit > 1 ? +s.taksit : 1; // TEK ÇEKİM
        const inputs = { merchant_key: a.merchant_key, currency_code: 'TRY', installments_number: String(taksit), invoice_id: f.invoice_id, invoice_description: f.invoice_description,
          total: f.total, items: JSON.stringify(f.items), name: adi, surname: soyadi, return_url: f.return_url, cancel_url: f.cancel_url,
          bill_address1: f.bill_address1, bill_city: f.bill_city, bill_country: f.bill_country, bill_email: f.bill_email, bill_phone: f.bill_phone,
          hash_key: await hash(a, [f.total, String(taksit), 'TRY', a.merchant_key, f.invoice_id]) };
        if (a.webhook_anahtari) inputs.sale_web_hook_key = a.webhook_anahtari;
        if (s.ip || ctx.ip) inputs.ip = String(s.ip || ctx.ip); // müşteri IP'si (QNB Pay form akışı). DOKÜMANLA DOĞRULA: paySmart3D "ip" alan adı
        // DOKÜMANLA DOĞRULA: paySmart3D'nin tarayıcı form POST'unu Bearer token olmadan kabul ettiği (Ankapix QnbPayPos böyle gönderiyor; Sipay SDK sunucudan gönderiyor)
        // DOKÜMANLA DOĞRULA: expiry_year'ın 4 hane ("2027") beklendiği; katmanın tarayıcı yardımcısı kartYil: 4 ile AA/YY'yi 20YY'ye çevirir.
        return { tip: 'form', gateway: kok(a) + '/api/paySmart3D', inputs, kartAlanlari: { ad: 'cc_holder_name', no: 'cc_no', ay: 'expiry_month', yil: 'expiry_year', cvv: 'cvv' }, kartYil: 4 };
      }
      // Resmî SDK (PaymentLinkInvoice / CreatePaymentLinkRequest): max_installment, sale_web_hook_key ve hash_key fatura JSON'unun İÇİNDE;
      // gövdede merchant_key, invoice (JSON metni), currency_code, name, surname.
      f.max_installment = a.taksitAcik ? (+a.azamiTaksit || 12) : 1; // TEK ÇEKİM. DOKÜMANLA DOĞRULA: max_installment=1'in yalnız peşin gösterdiği
      if (a.webhook_anahtari) f.sale_web_hook_key = a.webhook_anahtari;
      const r = await api(ctx, a, '/purchase/link', async (sr) => ({ merchant_key: a.merchant_key, invoice: JSON.stringify({ ...f, hash_key: await hashS(sr, a, [f.total, 'TRY', a.merchant_key, f.invoice_id]) }), currency_code: 'TRY', name: adi, surname: soyadi }));
      if (!r.ok || !r.veri || !r.veri.link) throw new Error(ad + ' ödeme başlatılamadı' + ((r.veri && (r.veri.status_description || r.veri.message)) || r.mesaj ? ': ' + String((r.veri && (r.veri.status_description || r.veri.message)) || r.mesaj).slice(0, 200) : ''));
      return { tip: 'yonlendir', url: r.veri.link };
    },

    async sonuc(ctx, a, { islemNo, tutar, govde, sorgu }) {
      const al = (k) => (sorgu && sorgu.get && sorgu.get(k)) || (govde && (typeof govde.get === 'function' ? govde.get(k) : govde[k])) || null;
      // Dönüşte hash_key ve başka fatura no varsa ve hash geçerliyse bu başka siparişin dönüşüdür; yine de karar sorgudan verilir.
      const s = await durumSorgu(ctx, a, islemNo);
      if (s.ok && s.faturaNo === String(islemNo) && s.odendi && tutarEsit(s.tutar, tutar)) return { durum: 'odendi', onay: null, ref: s.ref, kart: s.kart, taksit: s.taksit, dogrulama: 'sorgu' };
      if (s.ok && s.odendi) return { durum: 'kontrol', bankaKod: null, bankaMesaj: s.faturaNo !== String(islemNo) ? 'Fatura numarası uyuşmuyor' : 'Tutar uyuşmuyor (' + s.tutar + ')', sorgu: ad + ' checkstatus' };
      if (s.ag) return { durum: 'kontrol', bankaKod: null, bankaMesaj: null, sorgu: s.mesaj };
      const iptalDonus = al('d') === 'f';
      if (s.ok && !s.bekliyor && (iptalDonus || /fail|declin|cancel/i.test(s.durum))) return { durum: 'red', kod: s.kod, mesaj: s.mesaj, logMesaj: ad + ': ' + (s.mesaj || 'ödeme tamamlanmadı'), musteriMesaji: 'Ödeme tamamlanamadı.' };
      if (!s.ok && iptalDonus) return { durum: 'red', kod: s.kod, mesaj: s.mesaj, logMesaj: ad + ': ' + (s.mesaj || 'ödeme tamamlanmadı'), musteriMesaji: 'Ödeme tamamlanamadı.' };
      return { durum: 'bekle' };
    },

    // Satış bildirimi (form alanları). hash_key v2: HMAC(status|total|invoice_id|order_id|currency_code); v1: şifreli aynı alanlar.
    // DOKÜMANLA DOĞRULA: satış bildirimi alan adları (status, total, invoice_id, order_id, currency_code) ve beklenen yanıt gövdesi
    async bildirim(ctx, a, b) {
      b = b && typeof b.get === 'function' ? Object.fromEntries(b) : (b || {});
      const alan = [b.status ?? b.payment_status ?? '', b.total ?? '', b.invoice_id ?? '', b.order_id ?? '', b.currency_code ?? ''];
      if (!b.invoice_id || !(await yanitHashDogru(b.hash_key, a.app_secret, alan))) return { gecerli: false, yanit: 'bad hash', durumKodu: 400 };
      const islemNo = String(b.invoice_id), s = await durumSorgu(ctx, a, islemNo);
      if (s.ag) return { gecerli: true, islemNo, yanit: 'RETRY', durumKodu: 503 };
      if (s.ok && s.odendi && s.faturaNo === islemNo) return { gecerli: true, islemNo, yanit: 'OK', durum: 'odendi', tutar: s.tutar, ref: s.ref, kart: s.kart, taksit: s.taksit };
      return { gecerli: true, islemNo, yanit: 'OK', durum: s.bekliyor ? 'bekle' : 'red', kod: s.kod || null, mesaj: s.mesaj || null };
    },
    bildirimTutarUyar: (r, beklenen) => tutarEsit(r.tutar, beklenen),

    async sorgu(ctx, a, islemNo) { const s = await durumSorgu(ctx, a, islemNo); return { ok: !!(s.ok && s.odendi && s.faturaNo === String(islemNo)), kod: s.kod || null, mesaj: s.mesaj || '', tutar: s.tutar || 0, kart: s.kart || null, onay: null, ref: s.ref || null, ag: !!s.ag }; },

    async iade(ctx, a, { islemNo, tutar }) {
      const t = tutarStr(tutar);
      // İade edilebilir kalan: checkstatus tutarı − total_refunded_amount (önceki iadeler/talepler sağlayıcıda görünür)
      const q = await durumSorgu(ctx, a, islemNo);
      if (!q.ok) return { ok: false, mesaj: 'İade öncesi durum sorgulanamadı: ' + (q.mesaj || 'bilinmeyen') + '. İade gönderilmedi.' };
      if (q.tutar > 0 && +t > Math.round((q.tutar - q.iade) * 100) / 100 + 0.009) return { ok: false, kod: 'kalan', mesaj: ad + '’de iade edilebilir kalan ' + tutarStr(Math.max(0, q.tutar - q.iade)) + ' TL (önceki iade: ' + tutarStr(q.iade) + ' TL). İade gönderilmedi.' };
      const r = await api(ctx, a, '/api/refund', async (sr) => ({ invoice_id: String(islemNo), amount: t, merchant_key: a.merchant_key, app_id: a.app_id, app_secret: a.app_secret,
        hash_key: await hashS(sr, a, [t, String(islemNo), a.merchant_key]) }));
      if (!r.ok) return { ok: false, belirsiz: !!r.ag, mesaj: r.mesaj + (r.ag ? ' (iade sonucu belirsiz)' : '') };
      const d = r.veri;
      if (+d.status_code === 100) return { ok: true, kod: null, mesaj: '', onay: d.ref_no || d.ref_number || null };
      if (+d.status_code === 101) return { ok: true, talep: true, kod: null, mesaj: 'İade talebi oluşturuldu; ' + ad + ' onayından sonra karta yansır.', onay: d.ref_no || d.ref_number || null };
      return { ok: false, kod: d.status_code ?? null, mesaj: d.status_description || 'İade yapılamadı' };
    },
    // ccpayment'ta ayrı iptal ucu kullanılmadı; tam tutar iade edilir (aynı gün sağlayıcı iptal olarak işler). // DOKÜMANLA DOĞRULA
    async iptal(ctx, a, { islemNo, tutar }) {
      let t = tutar;
      if (!(+t > 0)) { const s = await durumSorgu(ctx, a, islemNo); if (!s.ok || !s.odendi) return { ok: false, mesaj: s.mesaj || 'Ödenmiş işlem bulunamadı' }; t = s.tutar; }
      return this.iade(ctx, a, { islemNo, tutar: t });
    },

    async test(ctx, a) {
      const t = await token(ctx, a);
      return t.ok ? { ok: true, mesaj: ad + ' token verdi; App Key ve App Secret doğru.' } : { ok: false, mesaj: t.mesaj + (t.kod ? ' (' + t.kod + ')' : '') };
    },
  };
}
