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
const GW = { host: 'https://vpos.ziraatkatilim.com.tr/MPI/3DHost.aspx', api: 'https://vpos.ziraatkatilim.com.tr/Mpi/XMLGate.aspx' };
const temiz = (x) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim();
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function posAyar(env) { return (env && env.SIPARIS && (await env.SIPARIS.get(AYAR, 'json'))) || {}; }
const hazir = (a) => !!(a.mbr && a.isyeri && a.kullanici && a.sifre && a.anahtar);
export const kartAcik = (a) => !!(a.aktif && hazir(a));
const disa = (a) => ({ aktif: !!a.aktif, mbr: a.mbr || '', isyeri: a.isyeri || '', kullanici: a.kullanici || '', sifre_var: !!a.sifre, anahtar_var: !!a.anahtar, hazir: hazir(a), acik: kartAcik(a) });
const tutarStr = (n) => (Math.round((+n || 0) * 100) / 100).toFixed(2);

async function sha1b64(s) { const h = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)); return btoa(String.fromCharCode(...new Uint8Array(h))); }
const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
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
function sonucSayfasi(ok, no, mesaj, bekle) {
  const renk = ok ? '#1d6b34' : bekle ? '#b26a00' : '#b42318';
  const baslik = ok ? 'Ödemeniz alındı' : bekle ? 'Ödemeniz kontrol ediliyor' : 'Ödeme tamamlanamadı';
  const metin = ok ? `Sipariş numaranız <b>${esc(no)}</b>. Siparişiniz hazırlanmaya başladığında ve kargoya verildiğinde size haber vereceğiz.`
    : bekle ? `Sipariş numaranız <b>${esc(no)}</b>. Bankadan onay bekleniyor; kontrol tamamlanınca size bilgi vereceğiz. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.`
    : `${esc(mesaj || 'Ödeme bankanız tarafından onaylanmadı.')} Kartınızdan çekim yapılmadı. Tekrar deneyebilir ya da 0505 118 29 29 numarasından bize ulaşabilirsiniz.`;
  return new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${baslik} | ${MAGAZA}</title>
<style>body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f5f7f4;color:#17201a;display:grid;place-items:center;min-height:100vh;padding:20px;box-sizing:border-box}.k{max-width:520px;width:100%;background:#fff;border-radius:22px;padding:32px 28px;box-shadow:0 20px 50px rgba(0,0,0,.08);text-align:center}.i{width:64px;height:64px;border-radius:50%;margin:0 auto 16px;display:grid;place-items:center;font-size:32px;font-weight:800;color:#fff;background:${renk}}h1{margin:0 0 10px;font-size:26px}p{color:#4a5560;line-height:1.6;margin:0 0 22px}a{display:inline-block;margin:4px;padding:12px 18px;border-radius:12px;font-weight:700;text-decoration:none}.a1{background:${renk};color:#fff}.a2{border:1.5px solid #d9dfd6;color:#17201a}</style></head>
<body><div class="k"><div class="i">${ok ? '✓' : bekle ? '…' : '!'}</div><h1>${baslik}</h1><p>${metin}</p>
${ok || bekle ? `<a class="a1" href="/hesabim#siparisler">Siparişlerim</a><a class="a2" href="/">Alışverişe devam et</a>` : `<a class="a1" href="/odeme?tekrar=${encodeURIComponent(no)}">Tekrar dene</a><a class="a2" href="/sepet">Sepete dön</a>`}
</div>${ok ? '<script>try{localStorage.setItem("teSepet","[]");sessionStorage.setItem("teSepet","[]")}catch(e){}</script>' : ''}</body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

// Halka açık uçlar: /api/odeme/durum, /api/odeme/baslat, /odeme/sonuc
export async function odemeIstek(req, env, p, j, ctx) {
  if (p === '/api/odeme/durum') { const a = await posAyar(env); return j({ kart: kartAcik(a), taksit: false }); }
  if (p === '/api/odeme/baslat' && req.method === 'POST') {
    const a = await posAyar(env); if (!kartAcik(a)) return j({ hata: 'Kartla ödeme şu an kapalı.' }, 409);
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const no = parseInt(v.no, 10); const k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    if (!o || o.odeme !== 'kart') return j({ hata: 'sipariş bulunamadı' }, 404);
    if (o.durum !== 'odeme_bekleniyor') return j({ hata: 'Bu siparişin ödemesi zaten alınmış ya da sipariş kapanmış.' }, 409);
    if ((o.pos_deneme || []).length >= 8) return j({ hata: 'Çok fazla ödeme denemesi yapıldı. Lütfen bizi arayın.' }, 429);
    const orderId = no + 'T' + Date.now().toString(36).toUpperCase(), r = rnd(), tutar = tutarStr(o.toplam);
    const site = new URL(req.url).origin, donus = site + '/odeme/sonuc?n=' + encodeURIComponent(orderId);
    const f = { MbrId: a.mbr, MerchantID: a.isyeri, UserCode: a.kullanici, SecureType: '3DHost', TxnType: 'Auth', InstallmentCount: '0', Currency: '949',
      OkUrl: donus, FailUrl: donus, OrderId: orderId, PurchAmount: tutar, Lang: 'TR', Rnd: r };
    f.Hash = await sha1b64(f.MbrId + f.OrderId + f.PurchAmount + f.OkUrl + f.FailUrl + f.TxnType + f.InstallmentCount + f.Rnd + a.anahtar);
    o.pos_deneme = [...(o.pos_deneme || []), { id: orderId, t: new Date().toISOString(), tutar }];
    await env.SIPARIS.put(k, JSON.stringify(o));
    return j({ gateway: GW.host, inputs: f });
  }
  if (p === '/odeme/sonuc') {
    const u = new URL(req.url), orderId = temiz(u.searchParams.get('n')).slice(0, 40), no = parseInt(orderId, 10);
    let banka = {}; if (req.method === 'POST') { try { const fd = await req.formData(); for (const [x, y] of fd) banka[x] = temiz(y).slice(0, 300); } catch (e) {} }
    const k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    if (!o || !(o.pos_deneme || []).some((d) => d.id === orderId)) return sonucSayfasi(false, no || '', 'Sipariş bulunamadı.');
    if (o.odeme_durum === 'odendi') return sonucSayfasi(true, no);
    const a = await posAyar(env), s = await sorgula(a, orderId), simdi = new Date().toISOString();
    // Bankanın imzası (3DHost dokümanı): base64(sha1(MerchantID + MerchantPass + OrderId + AuthCode + ProcReturnCode + ResponseRnd))
    const imza = banka.ResponseHash && banka.ResponseRnd ? (await sha1b64((banka.MerchantID || a.isyeri) + a.anahtar + (banka.OrderId || orderId) + (banka.AuthCode || '') + (banka.ProcReturnCode || '') + banka.ResponseRnd)) === banka.ResponseHash : false;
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
    return sonucSayfasi(false, no, s.mesaj || banka.ErrMsg);
  }
  return null;
}

// Panel: /pos/ayar GET|PUT, /pos/sorgu POST { islem } (bir ödeme denemesini bankadan sorgular)
export async function posApi(req, env, p, j) {
  if (!p.startsWith('/pos/')) return null;
  const a = await posAyar(env);
  if (p === '/pos/ayar' && req.method === 'GET') return j({ data: disa(a) });
  if (p === '/pos/ayar' && req.method === 'PUT') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    for (const [k, n] of [['mbr', 10], ['isyeri', 30], ['kullanici', 60]]) if (v[k] !== undefined) a[k] = temiz(v[k]).slice(0, n);
    if (v.sifre) a.sifre = String(v.sifre).slice(0, 100);
    if (v.anahtar) a.anahtar = String(v.anahtar).slice(0, 100);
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
