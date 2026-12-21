import { mesajAyar, doldur, degiskenler } from './mesaj.js';
import { magazaAyar } from './magaza.js';
import { girisDenemesi } from './canli.js';
// NetGSM SMS entegrasyonu (REST v2: https://api.netgsm.com.tr/sms/rest/v2/send, Basic kimlik doğrulama).
// Ayar KV'de "ayar:sms": { kullanici, sifre, baslik } — panelden girilir, şifre bir daha gösterilmez.
// Sipariş SMS'leri: smsSiparisSec (kayıttan önce) + smsSiparisGonder (kayıttan sonra); başka modüller smsGonder(env, no, metin, tur) ile gönderir.
// Gönderimler bilgilendirme amaçlıdır (iysfilter "0"); ticari/kampanya SMS'i için İYS izni gerekir, bu modül göndermez.
const AYAR = 'ayar:sms', GUNLUK = 'sms:gunluk', API = 'https://api.netgsm.com.tr';
const HATA = {
  '20': 'Mesaj metni hatalı ya da çok uzun.', '30': 'Kullanıcı adı/şifre hatalı ya da API erişim izni yok. NetGSM panelinde API kullanıcısının yetkisini ve IP kısıtlamasını kontrol edin.',
  '40': 'SMS başlığı (gönderici adı) hesapta tanımlı değil.', '50': 'İYS kontrollü gönderimde alıcının izni yok.', '51': 'Hesapta İYS marka bilgisi yok.',
  '60': 'Yetersiz kredi.', '70': 'Hatalı parametre (numara ya da başlık).', '80': 'Gönderim sınırı aşıldı.', '85': 'Aynı numaraya kısa sürede aynı mesaj gönderilemez.', '100': 'NetGSM sistem hatası.', '101': 'NetGSM sistem hatası.',
};
const esit = (a, b) => { a = String(a ?? ''); b = String(b ?? ''); if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const temiz = (x) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim();

export const smsHazir = (a) => hazir(a || {});
export async function smsAyar(env) { return (env && env.SIPARIS && (await env.SIPARIS.get(AYAR, 'json'))) || {}; }
const hazir = (a) => !!(a.kullanici && a.sifre && a.baslik);
const disa = (a) => ({ kullanici: a.kullanici || '', baslik: a.baslik || '', sifre_var: !!a.sifre, hazir: hazir(a), olaylar: SMS_OLAYLAR, olay: { ...VARSAYILAN, ...(a.olay || {}) } });
const kimlik = (a) => 'Basic ' + btoa(unescape(encodeURIComponent(a.kullanici + ':' + a.sifre)));

// 05xx…, +90 5xx…, 905xx… → 5xxxxxxxxx; geçersizse ''
export function numara(x) {
  let d = String(x || '').replace(/\D/g, '');
  if (d.startsWith('90') && d.length === 12) d = d.slice(2);
  if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  return /^5\d{9}$/.test(d) ? d : '';
}
const gizle = (n) => n ? n.slice(0, 3) + '****' + n.slice(-3) : '';

async function gunluge(env, k) {
  try { const L = (await env.SIPARIS.get(GUNLUK, 'json')) || []; L.unshift({ t: new Date().toISOString(), ...k }); await env.SIPARIS.put(GUNLUK, JSON.stringify(L.slice(0, 60))); } catch (e) {}
}

// SMS gönderir; { ok, jobid } ya da { ok:false, hata } döner (hata fırlatmaz: sipariş akışını bozmasın)
export async function smsGonder(env, no, metin, tur = 'genel', a = null, iys = '0', sinir = 6) {
  a = a || (await smsAyar(env));
  const n = numara(no), m = temiz(metin).slice(0, 900);
  if (!hazir(a)) return { ok: false, hata: 'SMS ayarı yapılmamış' };
  if (!n) { await gunluge(env, { tur, no: '', ok: false, hata: 'Geçersiz numara' }); return { ok: false, hata: 'Geçersiz cep telefonu numarası' }; }
  if (!m) return { ok: false, hata: 'Mesaj boş' };
  if (tur !== 'test' && Number.isFinite(sinir)) { // aynı numaraya günde en çok 6 SMS (sahte siparişle SMS kredisinin harcanmasına karşı)
    const gk = 'sms-tel:' + n + ':' + new Date().toISOString().slice(0, 10), say = +(await env.SIPARIS.get(gk)) || 0;
    if (say >= sinir) { await gunluge(env, { tur, no: gizle(n), ok: false, hata: 'Günlük numara sınırı' }); return { ok: false, hata: 'Bu numaraya bugün çok fazla SMS gönderildi' }; }
    await env.SIPARIS.put(gk, String(say + 1), { expirationTtl: 172800 });
  }
  let d = {};
  try {
    const r = await fetch(API + '/sms/rest/v2/send', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: kimlik(a) },
      body: JSON.stringify({ msgheader: a.baslik, encoding: 'TR', iysfilter: iys === '11' ? '11' : '0', messages: [{ msg: m, no: n }] }) });
    try { d = await r.json(); } catch (e) { d = { code: String(r.status), description: 'Yanıt okunamadı (HTTP ' + r.status + ')' }; }
  } catch (e) { d = { code: 'ag', description: 'NetGSM sunucusuna ulaşılamadı' }; }
  const ok = String(d.code) === '00';
  const hata = ok ? null : (HATA[String(d.code)] || d.description || 'Bilinmeyen hata') + (d.code ? ' (kod ' + d.code + ')' : '');
  await gunluge(env, { tur, no: gizle(n), ok, jobid: d.jobid || null, hata });
  return ok ? { ok, jobid: d.jobid } : { ok, hata };
}

export async function smsApi(req, env, p, j, kim) {
  if (!p.startsWith('/sms/')) return null;
  const a = await smsAyar(env);
  // Kayıtlı NetGSM şifresi yalnız yönetici panel oturumunda, panel şifresi yeniden girilince gösterilir (POS'taki gibi; API anahtarlarıyla alınamaz).
  if (p === '/sms/goster' && req.method === 'POST') {
    if (!(kim && kim.panel && kim.ana)) return j({ hata: 'Bu bilgiyi yalnız yönetici panelden görebilir.' }, 403);
    if (!env.PANEL_SIFRE) return j({ hata: 'Panel şifresi tanımlı değil.' }, 503);
    if ((await girisDenemesi(env, req, 'sor')).kilit) return j({ hata: 'Çok fazla hatalı deneme. 15 dakika sonra yeniden deneyin.' }, 429);
    let v; try { v = await req.json(); } catch (e) { v = {}; }
    if (!esit(String(v.sifre || ''), env.PANEL_SIFRE)) { await girisDenemesi(env, req, 'hata'); await new Promise((r) => setTimeout(r, 600)); return j({ hata: 'Panel şifresi hatalı.' }, 401); }
    await girisDenemesi(env, req, 'basari');
    return j({ data: { kullanici: a.kullanici || '', sifre: a.sifre || '', baslik: a.baslik || '' } });
  }
  if (p === '/sms/ayar' && req.method === 'GET') return j({ data: disa(a) });
  if (p === '/sms/ayar' && req.method === 'PUT') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    if (v.kullanici !== undefined) a.kullanici = temiz(v.kullanici).slice(0, 40);
    if (v.sifre) a.sifre = String(v.sifre).slice(0, 120);
    if (v.baslik !== undefined) a.baslik = temiz(v.baslik).slice(0, 11);
    if (v.olay && typeof v.olay === 'object') a.olay = Object.fromEntries(Object.keys(SMS_OLAYLAR).map((k) => [k, v.olay[k] === true]));
    await env.SIPARIS.put(AYAR, JSON.stringify(a));
    return j({ data: disa(a) });
  }
  if (p === '/sms/test' && req.method === 'POST') {
    let v; try { v = await req.json(); } catch (e) { v = {}; }
    if (!hazir(a)) return j({ hata: 'Önce kullanıcı adı, şifre ve SMS başlığını kaydedin.' }, 412);
    if (!numara(v.no)) return j({ hata: 'Geçerli bir cep telefonu numarası yazın (ör. 0505 123 45 67).' }, 422);
    const r = await smsGonder(env, v.no, temiz(v.metin) || 'Tohum Express: Bu bir test mesajıdır. Sipariş SMS bildirimleri çalışıyor. tohumexpress.com', 'test', a);
    return r.ok ? j({ data: { gonderildi: true, jobid: r.jobid } }) : j({ hata: r.hata }, 502);
  }
  if (p === '/sms/basliklar' && req.method === 'GET') { // hesapta onaylı SMS başlıkları
    if (!a.kullanici || !a.sifre) return j({ hata: 'Önce kullanıcı adı ve şifreyi kaydedin.' }, 412);
    try { const r = await fetch(API + '/sms/rest/v2/msgheader', { headers: { Authorization: kimlik(a) } }); const d = await r.json();
      const L = d.msgheaders || d.msgheader || []; if (String(d.code || '00') !== '00' && !L.length) return j({ hata: HATA[String(d.code)] || d.description || 'Başlıklar alınamadı' }, 502);
      return j({ data: L }); } catch (e) { return j({ hata: 'NetGSM sunucusuna ulaşılamadı' }, 502); }
  }
  if (p === '/sms/bakiye' && req.method === 'GET') {
    if (!a.kullanici || !a.sifre) return j({ hata: 'Önce kullanıcı adı ve şifreyi kaydedin.' }, 412);
    try { const r = await fetch(API + '/balance', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usercode: a.kullanici, password: a.sifre, stip: 3 }) }); const d = await r.json();
      if (d.code && String(d.code) !== '00') return j({ hata: HATA[String(d.code)] || d.description || 'Bakiye alınamadı (kod ' + d.code + ')' }, 502);
      return j({ data: d.balance }); } catch (e) { return j({ hata: 'NetGSM sunucusuna ulaşılamadı' }, 502); }
  }
  if (p === '/sms/gunluk' && req.method === 'GET') return j({ data: (await env.SIPARIS.get(GUNLUK, 'json')) || [] });
  return null;
}

// ---------- Sipariş SMS'leri ----------
// Varsayılan seçim, kullanıcının NetGSM'de işaretlediği koşullara göre (30 Kasım 2026): sipariş oluşturuldu (manuel dahil),
// kargoya hazır, kargoya verildi (takip numarasıyla), iade edildi. İptal ve teslim varsayılan kapalı; panelden açılabilir.
export const SMS_OLAYLAR = { olustu: 'Sipariş oluşturuldu', hazir: 'Sipariş kargoya hazır (hazırlanıyor)', kargo: 'Sipariş kargoya verildi (takip numarasıyla)', teslim: 'Sipariş teslim edildi', iptal: 'Sipariş iptal edildi', iade: 'Sipariş iade edildi', yorum: 'Ürün değerlendirme daveti (teslimden 1 gün sonra)' };
const VARSAYILAN = { olustu: true, hazir: true, kargo: true, teslim: false, iptal: false, iade: true, yorum: true };
const SITE = 'tohumexpress.com', MAGAZA = 'Tohum Express';
const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const SMS_SABLON = {
  olustu: (o) => o.odeme === 'eft' && o.durum === 'odeme_bekleniyor'
    ? `Değerli müşterimiz, ${o.no} numaralı siparişiniz alındı. Tutar: ${tl(o.toplam)} TL. Havale/EFT bilgileri: Hastürk Gübre San. ve Tic. Ltd. Şti. IBAN: TR63 0020 9000 0207 5858 0000 01. Açıklamaya sipariş numaranızı (${o.no}) yazın. ${MAGAZA}`
    : `Değerli müşterimiz, ${o.no} numaralı siparişiniz alındı. Tutar: ${tl(o.toplam)} TL. Siparişinizi ${SITE}/hesabim adresinden takip edebilirsiniz. ${MAGAZA}`,
  hazir: (o) => `Değerli müşterimiz, ${o.no} numaralı siparişiniz hazırlanıyor, kısa süre içinde kargoya verilecek. ${MAGAZA}`,
  kargo: (o) => `Değerli müşterimiz, ${o.no} numaralı siparişiniz ${o.kargo ? o.kargo + ' ile ' : ''}kargoya verildi.${o.takip ? ' Takip no: ' + o.takip + '.' : ''}${o.url ? ' ' + o.url : ''} ${MAGAZA}`,
  teslim: (o) => `Değerli müşterimiz, ${o.no} numaralı siparişiniz teslim edildi. Bizi tercih ettiğiniz için teşekkür ederiz. ${MAGAZA}`,
  iptal: (o) => `Değerli müşterimiz, ${o.no} numaralı siparişiniz iptal edildi. Sorularınız için bize ulaşabilirsiniz. ${MAGAZA}`,
  iade: (o) => `Değerli müşterimiz, ${o.no} numaralı siparişinizin iade işlemi tamamlandı. ${MAGAZA}`,
  yorum: (o) => `Değerli müşterimiz, ${o.no} numaralı siparişinizdeki ürünleri değerlendirir misiniz? ${o.url} ${MAGAZA}`,
};
const DURUM_OLAY = { hazirlaniyor: 'hazir', kargoda: 'kargo', teslim_edildi: 'teslim', iptal: 'iptal', iade: 'iade' };

// Kayıttan önce çağrılır: gönderilecek olayı seçer ve siparişe işaretler (aynı SMS iki kez gitmez). onceki: önceki durum (yeni siparişte null)
export function smsSiparisSec(o, onceki) {
  o.sms = o.sms || {};
  let olay = onceki == null ? 'olustu' : (o.durum !== onceki ? DURUM_OLAY[o.durum] : null);
  if (olay === 'kargo' && !(o.kargo_bilgi && o.kargo_bilgi.tracking_number)) olay = null; // takip numarası gelince gönderilir
  if (!olay && o.durum === 'kargoda' && !o.sms.kargo && o.kargo_bilgi && o.kargo_bilgi.tracking_number) olay = 'kargo';
  if (!olay || o.sms[olay]) return null;
  o.sms[olay] = new Date().toISOString();
  return olay;
}
// Kayıttan sonra çağrılır (hata fırlatmaz)
export async function smsSiparisGonder(env, o, olay) {
  try {
    if (!olay) return;
    if (olay === 'teslim') await degSmsSirala(env, o); // değerlendirme daveti teslimden 1 gün sonra (degSmsZamanla)
    const a = await smsAyar(env); if (!hazir(a)) return;
    const acik = { ...VARSAYILAN, ...(a.olay || {}) }; if (!acik[olay]) return;
    const no = (o.musteri && o.musteri.tel) || (o.teslimat && o.teslimat.tel); if (!numara(no)) return;
    const ad = String((o.musteri && o.musteri.ad) || '').trim().split(/\s+/)[0] || 'Müşterimiz', kb = o.kargo_bilgi || {};
    const MA = await mesajAyar(env), ozel = MA.sms[olay]; // Ayarlar › Mesaj şablonları
    const metin = ozel ? doldur(ozel, degiskenler(o, (await magazaAyar(env)).tel)) : SMS_SABLON[olay]({ ad, no: o.no, toplam: o.toplam, kargo: kb.carrier, takip: kb.tracking_number, url: kb.tracking_url, odeme: o.odeme, durum: o.durum });
    await smsGonder(env, no, metin, 'siparis_' + olay, a);
  } catch (e) { /* SMS hatası siparişi etkilemez */ }
}

// Panelden erişilemediğinde (ör. sunucuya dışarıdan istek atılamıyorsa) test SMS'i sıraya konur: KV "sms:test-bekleyen" = { no }.
// Saatlik zamanlayıcı bunu kendi sisteminden gönderir ve kaydı siler.
export async function smsBekleyenTest(env) {
  try { const b = await env.SIPARIS.get('sms:test-bekleyen', 'json'); if (!b || !b.no) return; await env.SIPARIS.delete('sms:test-bekleyen');
    await smsGonder(env, b.no, 'Tohum Express: Bu bir test mesajıdır. Sipariş SMS bildirimleri çalışıyor. tohumexpress.com', 'test'); } catch (e) {}
}

// ---- Ürün değerlendirme daveti (SMS) — kullanıcı isteği, 19 Aralık 2026 ----
// Sipariş teslim edilince "deg-sms-bekleyen" sırasına girer; saatlik zamanlayıcı teslimden DEG_SMS_SAAT saat sonra kısa bağlantılı SMS gönderir.
// Gönderilmez: SMS olayı kapalıysa, sipariş artık teslim edildi değilse, tüm ürünler zaten değerlendirildiyse, numara yoksa ya da daha önce gönderildiyse (o.sms.yorum).
// Gönderim, bağlantının açılması (/d/<no>/<imza16>) ve değerlendirme siparişin zaman çizelgesine (o.gecmis) yazılır.
const DEG_SMS_SAAT = 24, DEG_SIRA = 'deg-sms-bekleyen';
async function degSmsSirala(env, o) {
  try { if (!o || !o.no || (o.sms && o.sms.yorum)) return; const L = (await env.SIPARIS.get(DEG_SIRA, 'json')) || [];
    if (!L.some((x) => x.no === o.no)) { L.push({ no: o.no, t: new Date().toISOString() }); await env.SIPARIS.put(DEG_SIRA, JSON.stringify(L.slice(-2000))); } } catch (e) {}
}
// kisaLink(no) → 'tohumexpress.com/d/<no>/<16 hex>' (uye-api.js degerlendirmeKisa); degerlendirildi(o) → true ise tüm ürünler değerlendirilmiş
export async function degSmsZamanla(env, { kisaLink, degerlendirildi }) {
  try {
    const L = (await env.SIPARIS.get(DEG_SIRA, 'json')) || []; if (!L.length) return;
    const a = await smsAyar(env), acik = hazir(a) && ({ ...VARSAYILAN, ...(a.olay || {}) }).yorum;
    const kalan = []; let gonderilen = 0;
    for (const x of L) {
      if (Date.now() - Date.parse(x.t) < DEG_SMS_SAAT * 3600e3 || gonderilen >= 20) { kalan.push(x); continue; }
      if (!acik) continue;
      const k = 'siparis:' + x.no, o = await env.SIPARIS.get(k, 'json'); if (!o || o.durum !== 'teslim_edildi' || (o.sms && o.sms.yorum)) continue;
      const no = (o.musteri && o.musteri.tel) || (o.teslimat && o.teslimat.tel); if (!numara(no)) continue;
      if (await degerlendirildi(o)) continue;
      const url = await kisaLink(o); if (!url) continue;
      const MA = await mesajAyar(env), ozel = MA.sms.yorum;
      const metin = ozel ? doldur(ozel, { ...degiskenler(o, (await magazaAyar(env)).tel), degerlendirme_link: url }) : SMS_SABLON.yorum({ no: o.no, url });
      const r = await smsGonder(env, no, metin, 'siparis_yorum', a); gonderilen++;
      const o2 = (await env.SIPARIS.get(k, 'json')) || o; o2.sms = o2.sms || {}; o2.gecmis = o2.gecmis || [];
      if (r.ok) { o2.sms.yorum = new Date().toISOString(); o2.gecmis.push({ t: o2.sms.yorum, m: 'Değerlendirme daveti SMS ile gönderildi', k: 'Sistem', tur: 'sms' }); }
      else o2.gecmis.push({ t: new Date().toISOString(), m: 'Değerlendirme SMS’i gönderilemedi: ' + String(r.hata || 'hata').slice(0, 120), k: 'Sistem', tur: 'sms' });
      await env.SIPARIS.put(k, JSON.stringify(o2));
    }
    await env.SIPARIS.put(DEG_SIRA, JSON.stringify(kalan));
  } catch (e) {}
}
