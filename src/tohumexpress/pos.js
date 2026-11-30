// Ziraat Katılım sanal POS (PayFor altyapısı) — 3D Host: kart bilgisi bankanın ortak ödeme sayfasında girilir,
// sitemizde kart verisi hiç bulunmaz. Akış:
//   1) Ödeme sayfası siparişi "kart" olarak oluşturur → POST /api/odeme/baslat { no } → banka formu (3DHost.aspx) döner, tarayıcı gönderir
//   2) Banka sonucu OkUrl / FailUrl'e (POST /odeme/sonuc?n=<deneme>) gönderir
//   3) Sonuç tarayıcıdan geldiği için ona güvenilmez: sunucu bankaya Sipariş Sorgulama (XMLGate, OrderInquiry) yapar,
//      tutar ve onay kodu doğrulanınca sipariş "yeni" (ödendi) olur; e-posta ve SMS o anda gider.
// Ayar KV "ayar:pos": { aktif, mbr, isyeri, kullanici, sifre, anahtar, taksit } — şifre ve anahtar panelde bir daha gösterilmez.
// Yanıt imzası: base64(sha1(MerchantID + MerchantPass + OrderId + AuthCode + ProcReturnCode + ResponseRnd)).
// Hash (dokümana göre): base64(sha1(MbrId + OrderId + PurchAmount + OkUrl + FailUrl + TxnType + InstallmentCount + Rnd + MerchantPass))
import { epostaOlay } from './eposta.js';
import { smsSiparisSec, smsSiparisGonder } from './sms.js';

const AYAR = 'ayar:pos', SITE = 'https://tohumexpress.com', MAGAZA = 'Tohum Express';
const GW = { pay: 'https://vpos.ziraatkatilim.com.tr/MPI/Default.aspx', host: 'https://vpos.ziraatkatilim.com.tr/MPI/3DHost.aspx', api: 'https://vpos.ziraatkatilim.com.tr/Mpi/XMLGate.aspx' };
const temiz = (x) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim();
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function posAyar(env) { return (env && env.SIPARIS && (await env.SIPARIS.get(AYAR, 'json'))) || {}; }
const hazir = (a) => !!(a.mbr && a.isyeri && a.kullanici && a.sifre && a.anahtar);
export const kartAcik = (a) => !!(a.aktif && hazir(a));
const disa = (a) => ({ formSifre: !!a.formSifre, aktif: !!a.aktif, mbr: a.mbr || '', isyeri: a.isyeri || '', kullanici: a.kullanici || '', sifre_var: !!a.sifre, anahtar_var: !!a.anahtar, hazir: hazir(a), acik: kartAcik(a) });
// Siparişe özel ödeme anahtarı: yalnız siparişi oluşturan tarayıcı ödeme başlatabilir (sıralı sipariş numarasıyla başkası deneme hakkını tüketemesin)
export async function odemeAnahtari(env, no) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('odeme|' + (env.API_ANAHTARI || env.PANEL_SIFRE || 'te')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(String(no)))).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}
const tutarStr = (n) => (Math.round((+n || 0) * 100) / 100).toFixed(2);

async function sha1b64(s) { const h = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)); return btoa(String.fromCharCode(...new Uint8Array(h))); }
const rnd = () => String(Date.now()) + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => String(b % 10)).join(''); // alan tablosunda Rnd sayısal
const xmlAl = (x, ad) => { const m = String(x).match(new RegExp('<' + ad + '>([\\s\\S]*?)</' + ad + '>')); return m ? m[1].trim() : ''; };
const xmlEsc = (x) => String(x ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// Bankaya sipariş sorgusu (sunucudan sunucuya): { ok, kod, mesaj, tutar, onay, ref, kart, tip, iptal }
async function sorgula(a, orderId) {
  const xml = (alan) => `<?xml version="1.0" encoding="UTF-8"?><PayforRequest><MbrId>${xmlEsc(a.mbr)}</MbrId><MerchantID>${xmlEsc(a.isyeri)}</MerchantID><UserCode>${xmlEsc(a.kullanici)}</UserCode><UserPass>${xmlEsc(a.sifre)}</UserPass><${alan}>${xmlEsc(orderId)}</${alan}><SecureType>Inquiry</SecureType><TxnType>OrderInquiry</TxnType><Currency>949</Currency><Lang>TR</Lang></PayforRequest>`;
  for (const alan of ['OrderId', 'OrgOrderId']) {
    let t;
    try { const r = await fetch(GW.api, { method: 'POST', headers: { 'Content-Type': 'text/xml; charset=UTF-8' }, body: xml(alan) }); t = await r.text(); }
    catch (e) { return { ok: false, ag: true, mesaj: 'Bankaya ulaşılamadı' }; }
    const kod = xmlAl(t, 'ProcReturnCode'), tip = xmlAl(t, 'TxnType');
    const s = { ok: kod === '00' && /^(Auth|InstallmentAuth)$/i.test(tip) && !(+xmlAl(t, 'VoidDate') > 0), kod, tip, mesaj: xmlAl(t, 'ErrMsg') || xmlAl(t, 'ErrorMessage'),
      tutar: +String(xmlAl(t, 'PurchAmount')).replace(',', '.') || 0, onay: xmlAl(t, 'AuthCode'), ref: xmlAl(t, 'HostRefNum'), kart: xmlAl(t, 'CardMask'), taksit: xmlAl(t, 'InstallmentCount'), ham: t.slice(0, 2000) };
    if (s.ok || kod) return s;
  }
  return { ok: false, mesaj: 'Banka sorgu yanıtı anlaşılamadı' };
}

// Ödeme sonucu sayfası (bankadan dönüşte gösterilir)
function sonucSayfasi(ok, no, mesaj, bekle, t) {
  const renk = ok ? '#1d6b34' : bekle ? '#b26a00' : '#b42318';
  const baslik = ok ? 'Ödemeniz alındı' : bekle ? 'Ödemeniz kontrol ediliyor' : 'Ödeme tamamlanamadı';
  const metin = ok ? `Sipariş numaranız <b>${esc(no)}</b>. Siparişiniz hazırlanmaya başladığında ve kargoya verildiğinde size haber vereceğiz.`
    : bekle ? `Sipariş numaranız <b>${esc(no)}</b>. Bankadan onay bekleniyor; kontrol tamamlanınca size bilgi vereceğiz. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.`
    : `${esc(mesaj || 'Ödeme bankanız tarafından onaylanmadı.')} Kartınızdan çekim yapılmadı. Tekrar deneyebilir ya da 0505 118 29 29 numarasından bize ulaşabilirsiniz.`;
  return new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${baslik} | ${MAGAZA}</title>
<style>body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f5f7f4;color:#17201a;display:grid;place-items:center;min-height:100vh;padding:20px;box-sizing:border-box}.k{max-width:520px;width:100%;background:#fff;border-radius:22px;padding:32px 28px;box-shadow:0 20px 50px rgba(0,0,0,.08);text-align:center}.i{width:64px;height:64px;border-radius:50%;margin:0 auto 16px;display:grid;place-items:center;font-size:32px;font-weight:800;color:#fff;background:${renk}}h1{margin:0 0 10px;font-size:26px}p{color:#4a5560;line-height:1.6;margin:0 0 22px}a{display:inline-block;margin:4px;padding:12px 18px;border-radius:12px;font-weight:700;text-decoration:none}.a1{background:${renk};color:#fff}.a2{border:1.5px solid #d9dfd6;color:#17201a}</style></head>
<body><div class="k"><div class="i">${ok ? '✓' : bekle ? '…' : '!'}</div><h1>${baslik}</h1><p>${metin}</p>
${ok || bekle ? `<a class="a1" href="/hesabim#siparisler">Siparişlerim</a><a class="a2" href="/">Alışverişe devam et</a>` : `<a class="a1" href="/odeme?tekrar=${encodeURIComponent(no)}&t=${encodeURIComponent(t || '')}">Tekrar dene</a><a class="a2" href="/sepet">Sepete dön</a>`}
</div>${ok ? '<script>try{localStorage.setItem("teSepet","[]");sessionStorage.setItem("teSepet","[]")}catch(e){}</script>' : ''}</body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

// Halka açık uçlar: /api/odeme/durum, /api/odeme/baslat, /odeme/sonuc
export async function odemeIstek(req, env, p, j, ctx) {
  if (p === '/api/odeme/durum') { const a = await posAyar(env); return j({ kart: kartAcik(a), taksit: false }); }
  if (p === '/api/odeme/baslat' && req.method === 'POST') {
    const a = await posAyar(env); if (!kartAcik(a)) return j({ hata: 'Kartla ödeme şu an kapalı.' }, 409);
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const no = parseInt(v.no, 10); const k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    if (!o || o.odeme !== 'kart' || String(v.t || '') !== (await odemeAnahtari(env, no))) return j({ hata: 'sipariş bulunamadı' }, 404);
    if (o.durum !== 'odeme_bekleniyor') return j({ hata: 'Bu siparişin ödemesi zaten alınmış ya da sipariş kapanmış.' }, 409);
    if ((o.pos_deneme || []).length >= 8) return j({ hata: 'Çok fazla ödeme denemesi yapıldı. Lütfen bizi arayın.' }, 429);
    const orderId = no + 'T' + Date.now().toString(36).toUpperCase(), r = rnd(), tutar = tutarStr(o.toplam);
    const site = new URL(req.url).origin, donus = site + '/odeme/sonuc?n=' + encodeURIComponent(orderId);
    const f = { MbrId: a.mbr, MerchantID: a.isyeri, UserCode: a.kullanici, SecureType: v.pay ? '3DPay' : '3DHost', TxnType: 'Auth', InstallmentCount: '0', Currency: '949',
      OkUrl: donus, FailUrl: donus, OrderId: orderId, PurchAmount: tutar, Lang: 'TR', Rnd: r };
    if (a.formSifre) f.UserPass = a.sifre; // bankanın örnek formunda var; varsayılan kapalı (şifre tarayıcıda görünür olmasın), banka zorunlu tutarsa panelden açılır
    f.Hash = await sha1b64(f.MbrId + f.OrderId + f.PurchAmount + f.OkUrl + f.FailUrl + f.TxnType + f.InstallmentCount + f.Rnd + a.anahtar);
    o.pos_deneme = [...(o.pos_deneme || []), { id: orderId, t: new Date().toISOString(), tutar }];
    await env.SIPARIS.put(k, JSON.stringify(o));
    return j({ gateway: v.pay ? GW.pay : GW.host, inputs: f }); // 3DPay: kart alanları (Pan, Expiry, Cvv2, CardHolderName) tarayıcıda forma eklenip doğrudan bankaya gider; sunucumuza gelmez
  }
  if (p === '/odeme/sonuc') {
    const u = new URL(req.url), orderId = temiz(u.searchParams.get('n')).slice(0, 40), no = parseInt(orderId, 10);
    let banka = {}; if (req.method === 'POST') { try { const fd = await req.formData(); for (const [x, y] of fd) banka[x] = temiz(y).slice(0, 300); } catch (e) {} }
    const k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    if (!o || !(o.pos_deneme || []).some((d) => d.id === orderId)) return sonucSayfasi(false, no || '', 'Sipariş bulunamadı.');
    if (o.odeme_durum === 'odendi') return sonucSayfasi(true, no);
    if (o.durum !== 'odeme_bekleniyor' || ['iade', 'iptal'].includes(o.odeme_durum)) return sonucSayfasi(false, no, 'Bu siparişin ödeme durumu değişmiş; lütfen bizimle iletişime geçin.'); // eski sonucun yeniden gönderilmesine karşı
    const a = await posAyar(env), s = await sorgula(a, orderId), simdi = new Date().toISOString();
    // Bankanın imzası (3DHost dokümanı): base64(sha1(MerchantID + MerchantPass + OrderId + AuthCode + ProcReturnCode + ResponseRnd))
    // Gerçek PayFor yanıtlarında imzaya 3DStatus ve kullanıcı kodu da girer (dokümandaki kısa formül örnek yanıtlarla tutmuyor); ikisi de denenir
    const ib = [(banka.MerchantID || a.isyeri), a.anahtar, (banka.OrderId || orderId), (banka.AuthCode || ''), (banka.ProcReturnCode || '')];
    const imza = !!(banka.ResponseHash && banka.ResponseRnd) && ((await sha1b64(ib.join('') + (banka['3DStatus'] || '') + banka.ResponseRnd + a.kullanici)) === banka.ResponseHash || (await sha1b64(ib.join('') + banka.ResponseRnd)) === banka.ResponseHash);
    const log = (m) => { o.gecmis = [...(o.gecmis || []), { t: simdi, m }]; };
    // Kabul: bankaya sorgu onayı ve tutar eşleşmesi; sorguya ulaşılamazsa bankanın geçerli imzalı "00" yanıtı (sipariş no bize ait, tutar başlatırken sabitlendi)
    const dogru = (s.ok && Math.abs(s.tutar - (+o.toplam || 0)) < 0.01) || (!s.kod && imza && banka.ProcReturnCode === '00' && (banka.OrderId || orderId) === orderId);
    if (dogru) {
      const onceki = o.durum;
      o.durum = 'yeni'; o.odeme_durum = 'odendi'; o.guncelleme = simdi;
      o.odeme_bilgi = { saglayici: 'Ziraat Katılım', islem: orderId, onay: s.onay || banka.AuthCode || null, ref: s.ref || banka.HostRefNum || null, kart: s.kart || banka.CardMask || null, taksit: +s.taksit || 0, dogrulama: s.ok ? 'sorgu' : 'imza', tarih: simdi };
      log('Kartla ödeme alındı (onay ' + (s.onay || '-') + ')');
      const sm = smsSiparisSec(o, null);
      await env.SIPARIS.put(k, JSON.stringify(o));
      const is = (async () => { await epostaOlay(env, 'musteri_siparis', o); await epostaOlay(env, 'yeni_siparis', o); await smsSiparisGonder(env, o, sm); })();
      if (ctx && ctx.waitUntil) ctx.waitUntil(is); else await is;
      return sonucSayfasi(true, no);
    }
    if (s.ag || (!s.kod && banka.ProcReturnCode === '00')) { // banka sorgusuna ulaşılamadı ama banka başarılı dedi: elle kontrol
      o.odeme_durum = 'kontrol'; o.guncelleme = simdi; o.pos_son = { islem: orderId, banka_kod: banka.ProcReturnCode || null, banka_mesaj: banka.ErrMsg || null, sorgu: s.mesaj || null };
      log('Kart ödemesi doğrulanamadı: banka raporundan kontrol edin (' + orderId + ')');
      await env.SIPARIS.put(k, JSON.stringify(o));
      return sonucSayfasi(false, no, '', true);
    }
    o.pos_son = { islem: orderId, kod: s.kod || banka.ProcReturnCode || null, mesaj: s.mesaj || banka.ErrMsg || null, t: simdi };
    log('Kart ödemesi başarısız: ' + (s.mesaj || banka.ErrMsg || s.kod || 'bilinmeyen'));
    await env.SIPARIS.put(k, JSON.stringify(o));
    return sonucSayfasi(false, no, s.mesaj || banka.ErrMsg, false, await odemeAnahtari(env, no));
  }
  return null;
}

// Bankaya iptal (Void, aynı gün) ya da iade (Refund, sonraki günler; kısmi tutar olabilir)
async function bankaIslem(a, tip, orgOrderId, tutar) {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><PayforRequest><MbrId>${xmlEsc(a.mbr)}</MbrId><MerchantID>${xmlEsc(a.isyeri)}</MerchantID><UserCode>${xmlEsc(a.kullanici)}</UserCode><UserPass>${xmlEsc(a.sifre)}</UserPass><OrgOrderId>${xmlEsc(orgOrderId)}</OrgOrderId><SecureType>NonSecure</SecureType><TxnType>${tip}</TxnType>${tip === 'Refund' ? `<PurchAmount>${xmlEsc(tutar)}</PurchAmount>` : ''}<Currency>949</Currency><Lang>TR</Lang></PayforRequest>`;
  let t; try { const r = await fetch(GW.api, { method: 'POST', headers: { 'Content-Type': 'text/xml; charset=UTF-8' }, body: xml }); t = await r.text(); } catch (e) { return { ok: false, mesaj: 'Bankaya ulaşılamadı' }; }
  const kod = xmlAl(t, 'ProcReturnCode'); return { ok: kod === '00', kod, mesaj: xmlAl(t, 'ErrMsg') || xmlAl(t, 'ErrorMessage') || (kod ? '' : 'Banka yanıtı anlaşılamadı'), onay: xmlAl(t, 'AuthCode') };
}

// Panel: /pos/ayar GET|PUT, /pos/sorgu POST { islem }, /pos/iptal POST { no }, /pos/iade POST { no, tutar }
// İptal, iade ve ayar değişikliği yalnız yönetim panelinden (oturumla) yapılır; API anahtarıyla yapılamaz.
export async function posApi(req, env, p, j, kim) {
  if (!p.startsWith('/pos/')) return null;
  const a = await posAyar(env);
  if (req.method !== 'GET' && p !== '/pos/sorgu' && !(kim && kim.panel)) return j({ hata: 'Bu işlem yalnız yönetim panelinden yapılabilir.' }, 403);
  if ((p === '/pos/iptal' || p === '/pos/iade') && req.method === 'POST') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    if (!hazir(a)) return j({ hata: 'POS bilgileri eksik (API şifresi dahil).' }, 412);
    const no = parseInt(v.no, 10), k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    if (!o || o.odeme !== 'kart' || o.odeme_durum !== 'odendi' || !o.odeme_bilgi) return j({ hata: 'Bu siparişte alınmış bir kart ödemesi yok.' }, 404);
    const iadeli = (o.pos_iade || []).reduce((s, x) => s + (+x.tutar || 0), 0), kalan = Math.round(((+o.toplam || 0) - iadeli) * 100) / 100;
    if (kalan <= 0) return j({ hata: 'Bu ödemenin tamamı zaten iade/iptal edilmiş.' }, 409);
    const iptal = p === '/pos/iptal', tutar = iptal ? kalan : Math.round((+String(v.tutar || '').replace(',', '.') || 0) * 100) / 100;
    if (iptal && iadeli > 0) return j({ hata: 'Kısmi iade yapılmış ödemede iptal yapılamaz; kalan tutarı iade edin.' }, 409);
    if (!iptal && !(tutar > 0 && tutar <= kalan)) return j({ hata: 'İade tutarı 0 ile ' + kalan.toFixed(2) + ' TL arasında olmalı.' }, 422);
    const s = await bankaIslem(a, iptal ? 'Void' : 'Refund', o.odeme_bilgi.islem, tutarStr(tutar)), simdi = new Date().toISOString();
    o.gecmis = [...(o.gecmis || []), { t: simdi, m: (iptal ? 'Kart ödemesi iptal' : 'Kart iadesi ' + tutar.toFixed(2) + ' TL') + (s.ok ? ' yapıldı' : ' başarısız: ' + (s.mesaj || s.kod)) }];
    if (s.ok) { o.pos_iade = [...(o.pos_iade || []), { tip: iptal ? 'iptal' : 'iade', tutar, t: simdi, onay: s.onay || null }]; if (iptal || tutar >= kalan) o.odeme_durum = iptal ? 'iptal' : 'iade'; }
    o.guncelleme = simdi; await env.SIPARIS.put(k, JSON.stringify(o));
    if (!s.ok) return j({ hata: (iptal ? 'İptal' : 'İade') + ' bankada başarısız: ' + (s.mesaj || 'kod ' + s.kod) + (iptal && /batch|gün|V0/i.test(s.mesaj + s.kod) ? ' — gün sonu geçtiyse iade kullanın.' : '') }, 502);
    return j({ data: { tamam: true, tip: iptal ? 'iptal' : 'iade', tutar, kalan: Math.round((kalan - tutar) * 100) / 100 } });
  }
  if (p === '/pos/ayar' && req.method === 'GET') return j({ data: disa(a) });
  if (p === '/pos/ayar' && req.method === 'PUT') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    for (const [k, n] of [['mbr', 10], ['isyeri', 30], ['kullanici', 60]]) if (v[k] !== undefined) a[k] = temiz(v[k]).slice(0, n);
    if (v.sifre) a.sifre = String(v.sifre).slice(0, 20); // alan tablosu: UserPass en çok 20
    if (v.anahtar) a.anahtar = String(v.anahtar).slice(0, 100);
    if (v.formSifre !== undefined) a.formSifre = !!v.formSifre;
    if (v.aktif !== undefined) { if (v.aktif && !hazir(a)) return j({ hata: 'Açmadan önce tüm bilgileri (API şifresi dahil) kaydedin.' }, 422); a.aktif = !!v.aktif; }
    await env.SIPARIS.put(AYAR, JSON.stringify(a));
    return j({ data: disa(a) });
  }
  if (p === '/pos/sorgu' && req.method === 'POST') {
    let v; try { v = await req.json(); } catch (e) { v = {}; }
    if (!hazir(a)) return j({ hata: 'Önce POS bilgilerini kaydedin.' }, 412);
    const s = await sorgula(a, temiz(v.islem).slice(0, 40)); delete s.ham; return j({ data: s });
  }
  return null;
}
