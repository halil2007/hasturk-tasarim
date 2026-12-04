// Tosla İşim adaptörü (Aköde Elektronik Para ve Ödeme Hizmetleri A.Ş., Akbank iştiraki) — 3D ortak ödeme sayfası.
// Akış: sunucu /threeDPayment ile ThreeDSessionId alır → müşteri GET {kök}/threeDSecure/{ThreeDSessionId} adresine yönlendirilir
// (kart bilgisi Tosla'nın sayfasında girilir, bizim sunucudan geçmez) → Tosla sonucu callbackUrl'e (/odeme/sonuc) POST eder:
// OrderId, BankResponseCode ("00" başarılı), MdStatus, Hash, HashParameters… → sunucu:
//   1) Hash = base64(SHA512(apiPass + HashParameters'ta sayılan alanların değerleri, ayraçsız)); gizli anahtar BAŞA eklenir.
//      ClientId ve ApiUser dönüşte gelmeyebilir; ayarlardan tamamlanır. Boş gelen alan (BankResponseMessage) boş dizgi olarak katılır.
//   2) OrderId bizim islemNo ile aynı olmalı, BankResponseCode "00" olmalı.
//   3) /inquiry ile sunucudan sorgulanır: durum 1 (ödendi) ve Amount (kuruş) sipariş tutarına eşitse "odendi".
//      Dönüş imzasında tutar yer almadığı için tutar yalnız sorgudan doğrulanır; sorgu yanıt vermezse sonuç "kontrol" olur.
// İstek imzası (tüm API çağrıları): hash = base64(SHA512(apiPass + clientId + apiUser + rnd + timeSpan)),
// timeSpan = yyyyMMddHHmmss, Türkiye saatiyle (UTC+3); başka saat dilimi 998 hatası verir.
// Tutar KURUŞ, tam sayı (150,50 TL → 15050); para birimi 949 (sayı); tek çekimde installmentCount 0.
//
// Kaynak: tosla.com geliştirici merkezi bu oturumdan açılamadı (ağ engeli). Alanlar ve imzalar resmî olmayan açık kaynak
// kütüphanelerden alındı (Voxyfy/anadolupay ToslaGateway, tcgunel/omnipay-tosla, mewebstudio/pos) ve bunların test vektörleriyle
// (anadolupay HashTest ve Tosla test ortamından alınmış gerçek 3D dönüşü) birebir doğrulandı. Ayrıntı: docs/odeme/tosla.md.
//
// Sözleşmeye ek: yok. bildirimUrl: false (ayrı bir sunucu bildirimi belgelenmemiş; sonuç callbackUrl'e gelir ve sorguyla doğrulanır).
import { esitMi, istek, jsonOku, yuvarla, kurus, tutarEsit, temiz } from './yardimci.js';
import { sha512B64 } from './ek-yardimci.js';

const URL_CANLI = 'https://entegrasyon.tosla.com/api/Payment';
const URL_TEST = 'https://prepentegrasyon.tosla.com/api/Payment';
const kok = (a) => (a.test ? URL_TEST : URL_CANLI);

// Türkiye 2016'dan beri yıl boyu UTC+3 (yaz saati yok).
export const zamanDamgasi = (ms = Date.now()) => new Date(ms + 3 * 3600e3).toISOString().replace(/\D/g, '').slice(0, 14);
const rastgele = () => { const u = new Uint8Array(12); crypto.getRandomValues(u); return Array.from(u, (x) => x.toString(16).padStart(2, '0')).join(''); };

export const istekImzasi = (apiPass, clientId, apiUser, rnd, timeSpan) => sha512B64(String(apiPass) + String(clientId) + String(apiUser) + String(rnd) + String(timeSpan));

// Dönüş imzası. govde: callback alanları (nesne ya da URLSearchParams)
export async function donusImzasiDogru(a, govde) {
  const al = (k) => { if (govde && typeof govde.get === 'function') return govde.get(k); return govde ? govde[k] : undefined; };
  const gelen = al('Hash'), liste = al('HashParameters');
  if (!a.api_sifre || !gelen || !liste) return false;
  const alanlar = String(liste).split(',').map((x) => x.trim()).filter(Boolean);
  if (!alanlar.includes('OrderId') || !alanlar.includes('BankResponseCode')) return false; // sipariş ve sonuç imzanın içinde olmalı
  const ek = { ClientId: a.client_id, ApiUser: a.api_kullanici };
  let deger = '';
  for (const k of alanlar) { const v = al(k); deger += v != null && v !== '' ? String(v) : (ek[k] != null ? String(ek[k]) : ''); }
  return esitMi(await sha512B64(String(a.api_sifre) + deger), String(gelen));
}

async function api(ctx, a, yol, ek) {
  const rnd = rastgele(), timeSpan = zamanDamgasi();
  const g = { clientId: /^\d+$/.test(String(a.client_id)) ? +a.client_id : a.client_id, apiUser: a.api_kullanici, rnd, timeSpan, hash: await istekImzasi(a.api_sifre, a.client_id, a.api_kullanici, rnd, timeSpan), ...ek };
  let r; try { r = await istek(ctx, kok(a) + '/' + yol, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(g) }); }
  catch (e) { return { ok: false, ag: true, mesaj: 'Tosla’ya ulaşılamadı' }; }
  const d = jsonOku(r.metin); if (!d) return { ok: false, ag: true, mesaj: 'Tosla yanıtı anlaşılamadı (HTTP ' + r.durum + ')' };
  return { ok: true, veri: d };
}

// /inquiry. DOKÜMANLA DOĞRULA: sorgu yanıtında sipariş durumu alanının adı (OrderStatus mı RequestStatus mı) ve kodları
// (açık kaynak eşlemesi: 0 başarısız, 1 ödendi, 2 iptal, 3/4 iade, 5 ön provizyon); Amount'un kuruş geldiği; OrderId alanının yanıtta bulunduğu.
async function durumSorgu(ctx, a, islemNo) {
  const r = await api(ctx, a, 'inquiry', { orderId: String(islemNo) });
  if (!r.ok) return r;
  const d = r.veri;
  const kod = d.OrderStatus ?? d.RequestStatus;
  if (kod == null) return { ok: false, bulunamadi: true, kod: d.Code ?? null, mesaj: d.Message || d.BankResponseMessage || 'Sipariş bulunamadı' };
  const k = String(kod);
  return { ok: true, kod: k, odendi: k === '1', basarisiz: k === '0' || k === '2', iade: k === '3' || k === '4',
    siparis: d.OrderId != null ? String(d.OrderId) : null, tutarKurus: d.Amount != null && /^\d+$/.test(String(d.Amount)) ? +d.Amount : null,
    ref: d.TransactionId || null, kart: d.MaskedPan || d.CardNo || null, onay: d.AuthCode || null, taksit: +d.InstallmentCount || 0, mesaj: d.BankResponseMessage || d.Message || '' };
}

const tutarKurusEsit = (k, tutar) => k != null && String(k) === kurus(tutar);

export default {
  kod: 'tosla',
  ad: 'Tosla İşim',
  baslik: 'Tosla İşim',
  aciklama: 'Ödeme kuruluşu (Aköde Elektronik Para ve Ödeme Hizmetleri A.Ş., Tosla İşim). Kart bilgisi Tosla’nın 3D ödeme sayfasında girilir; sonuç imzası ve sunucudan sorgu ile doğrulanır.',
  tur: 'odeme-kurulusu',
  kv: 'odeme:saglayici:tosla', // katmanın tek KV biçimi
  akis: 'yonlendir',
  kartAlani: false,
  taksit: true,
  testOrtami: true,
  bildirimUrl: false,
  alanlar: [
    { ad: 'client_id', etiket: 'Client ID (üye işyeri no)', zorunlu: true, uzunluk: 20 },
    { ad: 'api_kullanici', etiket: 'API kullanıcı adı (apiUser)', zorunlu: true, uzunluk: 100 },
    { ad: 'api_sifre', etiket: 'API şifresi (apiPass)', zorunlu: true, gizli: true, uzunluk: 200 },
  ],
  panelNotu: () => [
    'Client ID, API kullanıcı adı ve API şifresi Tosla İşim tarafından entegrasyon için verilir.',
    'Dönüş adresi her ödemede istekle gönderilir; Tosla panelinde ayrıca tanımlanması gerekmez. Tosla dönüş adresi için alan adı izni istiyorsa mağaza alan adını bildirin.',
    'Test ortamı için Tosla’nın herkese açık test hesabı kullanılabilir (geliştirici merkezinde yayımlanır).',
    'İptal aynı gün (gün sonundan önce) yapılır; sonrası iade olarak işlenir.',
  ],

  async baslat(ctx, a, s) {
    const tutar = yuvarla(s.tutar);
    const ek = { callbackUrl: s.donus, orderId: String(s.islemNo), amount: +kurus(tutar), currency: 949,
      installmentCount: 0, // tek çekim
      description: temiz('Sipariş ' + s.islemNo).slice(0, 100) };
    if (a.taksitAcik && +s.taksit > 1) ek.installmentCount = +s.taksit;
    const r = await api(ctx, a, 'threeDPayment', ek);
    const id = r.ok && (r.veri.ThreeDSessionId || r.veri.threeDSessionId);
    if (!id) throw new Error('Tosla ödeme başlatılamadı' + ((r.veri && (r.veri.Message || r.veri.BankResponseMessage)) || r.mesaj ? ': ' + String((r.veri && (r.veri.Message || r.veri.BankResponseMessage)) || r.mesaj).slice(0, 200) : ''));
    return { tip: 'yonlendir', url: kok(a) + '/threeDSecure/' + encodeURIComponent(id) };
  },

  async sonuc(ctx, a, { islemNo, tutar, govde }) {
    const al = (k) => (govde && typeof govde.get === 'function' ? govde.get(k) : govde && govde[k]);
    // K-17: imzası tutmayan tarayıcı verisi yok sayılır (karar sorguyla); "red" yalnız imzalı başarısızlıkta ya da sorgu açıkça başarısız/bulunamadı derse.
    let kod = String(al('BankResponseCode') ?? ''), mesaj = String(al('BankResponseMessage') ?? '');
    const imzali = !!(govde && al('Hash') && (await donusImzasiDogru(a, govde)));
    if (!imzali) { kod = ''; mesaj = ''; }
    if (imzali) {
      if (String(al('OrderId') ?? '').toLowerCase() !== String(islemNo).toLowerCase()) return { durum: 'kontrol', bankaKod: 'SIPARIS', bankaMesaj: 'Dönüşte başka sipariş numarası (' + String(al('OrderId') ?? '').slice(0, 40) + ')', sorgu: '' };
      if (kod !== '00') return { durum: 'red', kod, mesaj, logMesaj: 'Tosla: ' + kod + ' ' + mesaj + ' (MdStatus ' + (al('MdStatus') ?? '') + ')', musteriMesaji: mesaj && !/^[\x00-\x7f]*$/.test(mesaj) ? mesaj : 'Ödeme tamamlanamadı.' };
    }
    // İmzalı "00" dönüşü olsun olmasın, karar sunucu sorgusuyla verilir.
    const s = await durumSorgu(ctx, a, islemNo);
    if (s.ok && s.odendi) {
      if ((s.siparis == null || s.siparis.toLowerCase() === String(islemNo).toLowerCase()) && tutarKurusEsit(s.tutarKurus, tutar)) return { durum: 'odendi', onay: s.onay, ref: s.ref, kart: s.kart, taksit: s.taksit, dogrulama: imzali ? 'imza+sorgu' : 'sorgu' };
      return { durum: 'kontrol', bankaKod: s.kod, bankaMesaj: s.siparis != null && s.siparis !== String(islemNo) ? 'Sipariş numarası uyuşmuyor' : 'Tutar uyuşmuyor ya da sorguda yok (' + s.tutarKurus + ' kuruş)', sorgu: 'Tosla sorgusu' };
    }
    if (s.ok && (s.basarisiz || s.iade)) return { durum: 'red', kod: s.kod, mesaj: s.mesaj, logMesaj: 'Tosla sorgu durumu ' + s.kod, musteriMesaji: 'Ödeme tamamlanamadı.' };
    if (kod === '00') return { durum: 'kontrol', bankaKod: kod, bankaMesaj: 'İmzalı başarılı dönüş geldi ama sorgu doğrulamadı', sorgu: s.mesaj || '' };
    if (s.bulunamadi) return { durum: 'red', kod: s.kod || null, mesaj: s.mesaj || '', logMesaj: 'Tosla: sorguda sipariş bulunamadı', musteriMesaji: 'Ödeme tamamlanamadı.' };
    return { durum: 'kontrol', bankaKod: s.kod || null, bankaMesaj: 'Sonuç sorgulanamadı' + (s.mesaj ? ': ' + s.mesaj : ''), sorgu: 'Tosla sorgusu' };
  },

  async sorgu(ctx, a, islemNo) { const s = await durumSorgu(ctx, a, islemNo); return { ok: !!(s.ok && s.odendi), kod: s.kod || null, mesaj: s.mesaj || '', tutar: s.tutarKurus != null ? s.tutarKurus / 100 : 0, kart: s.kart || null, onay: s.onay || null, ref: s.ref || null, taksit: s.taksit || 0, ag: !!s.ag }; },

  async iptal(ctx, a, { islemNo }) {
    const r = await api(ctx, a, 'void', { orderId: String(islemNo) });
    if (!r.ok) return { ok: false, belirsiz: !!r.ag, mesaj: r.mesaj + (r.ag ? ' (iptal sonucu belirsiz)' : '') };
    const ok = String(r.veri.BankResponseCode) === '00' || r.veri.Code === 0;
    return { ok, mesaj: ok ? 'İptal edildi' : (r.veri.BankResponseMessage || r.veri.Message || 'İptal reddedildi'), ref: r.veri.TransactionId || null };
  },
  async iade(ctx, a, { islemNo, tutar }) {
    const r = await api(ctx, a, 'refund', { orderId: String(islemNo), amount: +kurus(tutar) });
    if (!r.ok) return { ok: false, belirsiz: !!r.ag, mesaj: r.mesaj + (r.ag ? ' (iade sonucu belirsiz)' : '') };
    const ok = String(r.veri.BankResponseCode) === '00' || r.veri.Code === 0;
    return { ok, mesaj: ok ? 'İade edildi' : (r.veri.BankResponseMessage || r.veri.Message || 'İade reddedildi'), ref: r.veri.TransactionId || null };
  },

  async test(ctx, a) {
    // Taksit seçenekleri sorgusu ödeme açmadan kimlik bilgisini ve imzayı dener.
    const r = await api(ctx, a, 'GetInstallmentOptions', { amount: 10000 });
    if (!r.ok) return { ok: false, mesaj: r.mesaj };
    const d = r.veri;
    if (d.Code === 0 || d.IsExist !== undefined || Array.isArray(d.InstallmentOptions)) return { ok: true, mesaj: 'Tosla yanıt verdi; bilgiler kabul edildi.' };
    return { ok: false, mesaj: 'Tosla: ' + (d.Message || 'bilinmeyen yanıt') + (String(d.Code) === '998' ? ' (imza/saat hatası; bilgileri kontrol edin)' : '') }; // DOKÜMANLA DOĞRULA: başarılı yanıtta Code alanı
  },
};
