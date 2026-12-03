// Yeni ödeme sağlayıcılarının (PayTR, iyzico, Paratika …) uçları. Ziraat Katılım'a ait hiçbir kod burada değildir.
// worker.js bu modülü pos.js'ten ÖNCE çağırır; modül yalnız şu durumlarda yanıt verir, aksi hâlde null döner ve istek pos.js'e
// (Ziraat akışına, değişmeden) düşer:
//   - Panelde (KV "odeme:altyapi") yeni bir sağlayıcı açıkça seçilmiş ve etkinse: /api/odeme/durum, /api/odeme/baslat,
//     /api/tahsilat/baslat, /ode/<no>/<anahtar>, /tahsil/<id>/<anahtar>.
//   - Her zaman (yalnız yeni sağlayıcılara ait yollar): /api/odeme/istemci.js, /odeme/donus/<kod>, /tahsilat/donus/<kod>,
//     /odeme/bildirim/<kod>, panel /pos/altyapi…, yeni sağlayıcıyla ödenmiş siparişin /pos/iade|iptal|sorgu isteği.
// Ödeme alındığında müşteri Ziraat'in değişmemiş sonuç sayfasına (/odeme/sonuc, /tahsilat/sonuc) gönderilir; o sayfa
// ödenmiş kayıt için bankaya hiç gitmeden "ödeme alındı" gösterir.
import { posAyar, kartAcik, odemeAnahtari, esitMi, benzersizNo, odemeLinki, tahsilatLinki, tahsilatOlustur } from '../pos.js';
import { epostaOlay } from '../eposta.js';
import { dizinEkle } from '../dizin.js';
import { dijitalTeslimKontrol } from '../dijital.js';
import { olayYay } from '../yetki-api.js';
import { siparisDisa } from '../siparis-api.js';
import { sepetSiparis } from '../sepet-terk.js';
import { teklifSatis } from '../capraz.js';
import { olcumSatis } from '../olcum.js';
import { smsSiparisSec, smsSiparisGonder, smsGonder } from '../sms.js';
import { yeniDurum, odemeBaslat, sonucDogrula, bildirimAl, bildirimTutarUyar, islemYap, katmanApi, baglam, guvenMetni, saglayici, ODEME_ISTEMCI_JS } from './katman.js';
import { temiz, tutarStr } from './yardimci.js';

const MAGAZA = 'Tohum Express';
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tl = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
const ziraatAcik = async (env) => kartAcik(await posAyar(env));
const thAnahtar = (env, id) => odemeAnahtari(env, 'tahsil-' + id); // pos.js'teki tahsilat anahtarıyla aynı formül

// Kartla ödeme açık mı (Ziraat ya da seçili yeni sağlayıcı). Sipariş ve teklif modülleri kullanır.
export async function kartHerhangiAcik(env) { return (await ziraatAcik(env)) || !!(await yeniDurum(env)); }
// Tahsilat linki: Ziraat açıksa ya da yeni sağlayıcı yoksa pos.js'in kendi fonksiyonu (değişmeden); yalnız Ziraat kapalı ve
// yeni sağlayıcı açıkken aynı kayıt biçimiyle burada oluşturulur.
export async function tahsilatOlusturHerhangi(env, v, origin) {
  if ((await ziraatAcik(env)) || !(await yeniDurum(env))) return tahsilatOlustur(env, v, origin);
  return tahsilatKaydi(env, v, origin);
}
async function tahsilatKaydi(env, { tutar, aciklama = '', ad = '', eposta = '', tel = '', ref = null }, origin) {
  tutar = Math.round((+tutar || 0) * 100) / 100; if (!(tutar >= 1 && tutar <= 1000000)) return { hata: 'Tutar 1 TL ile 1.000.000 TL arasında olmalı.' };
  const id = await benzersizNo(env, 'tahsilat:', 7), t = new Date().toISOString();
  const x = { id, tutar, aciklama: temiz(aciklama).slice(0, 500), ad: temiz(ad).slice(0, 120), eposta: temiz(eposta).slice(0, 160), tel: temiz(tel).slice(0, 20), durum: 'bekliyor', t, ref: ref || undefined, gecmis: [{ t, m: 'Oluşturuldu' + (ref ? ' (' + temiz(ref).slice(0, 60) + ')' : '') }] };
  await env.SIPARIS.put('tahsilat:' + id, JSON.stringify(x)); await dizinEkle(env, 'tahsilat-i:', id, x.t);
  return { id, url: await tahsilatLinki(env, id, origin), x };
}

async function kilit(env, ad) { const k = 'odeme-kilit:' + ad, b = crypto.randomUUID(); if (await env.SIPARIS.get(k)) return false; await env.SIPARIS.put(k, b, { expirationTtl: 120 }); return (await env.SIPARIS.get(k)) === b; }
// Sağlayıcıya giden müşteri bilgisi (yalnız istek içinde kullanılır; hiçbir yere yazılmaz)
const musteriBilgi = (o) => { const m = o.musteri || {}, t = o.teslimat || {}, f = o.fatura || {}; return { ad: m.ad || t.ad || '', eposta: m.eposta || '', tel: m.tel || t.tel || '', tckn: f.tckn || '', adres: { il: t.il || '', ilce: t.ilce || '', mahalle: t.mahalle || '', adres: t.adres || '', posta: t.posta_kodu || '' } }; };
const fizikselMi = (o) => !(o.dijital && (o.dijital.kalemler || []).length >= (o.kalemler || []).length);
const formOku = async (req) => { const b = {}; if (req.method !== 'POST') return b; try { if (/json/.test(req.headers.get('content-type') || '')) { const v = await req.json(); for (const [x, y] of Object.entries(v || {})) b[x] = temiz(y).slice(0, 300); } else { const fd = await req.formData(); for (const [x, y] of fd) b[x] = temiz(y).slice(0, 300); } } catch (e) {} return b; };
const hd = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };
// Sade sayfa. Sağlayıcı dönüşü çerçeve (iframe) içinde açarsa sayfa kendini üst pencereye taşır.
const sayfa = (ic, { durum = 200, yenile = false, git = null } = {}) => new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">${yenile ? '<meta http-equiv="refresh" content="5">' : ''}<script>${git ? `try{(top||window).location.href=${JSON.stringify(git).replace(/</g, '\\u003c')}}catch(e){location.href=${JSON.stringify(git).replace(/</g, '\\u003c')}}` : 'if(top!==self)try{top.location.href=location.href}catch(e){}'}</script><title>Ödeme · ${MAGAZA}</title>
<style>body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f5f7f4;color:#17201a;padding:28px 16px}.k{max-width:520px;margin:0 auto;background:#fff;border-radius:18px;padding:26px 22px;box-shadow:0 14px 40px rgba(0,0,0,.07)}h1{font-size:22px;margin:0 0 8px}.alt{color:#4b5a50;margin:0 0 12px}.t{font-size:26px;font-weight:800;margin:6px 0 14px}table{width:100%;border-collapse:collapse;margin:8px 0 14px;font-size:14px}td{padding:6px 0;border-top:1px solid #eef2ec}td.r{text-align:right;white-space:nowrap}button{width:100%;height:52px;border:0;border-radius:14px;background:#1d6b34;color:#fff;font-weight:800;font-size:16px;cursor:pointer}button:disabled{opacity:.6}.h{color:#b42318;font-weight:600;margin:10px 0 0;min-height:1em}.g{color:#6b7a70;font-size:13px;margin-top:10px}a.b{display:block;text-align:center;margin-top:14px;color:#1d6b34;font-weight:700}</style></head><body><div class="k">${ic}</div></body></html>`, { status: durum, headers: hd });
const baslatSayfasi = (baslik, ust, adres, govde, d) => sayfa(`${baslik}${ust}<button type="button" id="b">Kartla öde</button><div class="h" id="h"></div><div class="g">${esc(guvenMetni(d))}</div>
<script src="/api/odeme/istemci.js"></script><script>document.getElementById('b').onclick=function(){var b=this,h=document.getElementById('h');b.disabled=true;h.textContent='';fetch(${JSON.stringify(adres)},{method:'POST',headers:{'Content-Type':'application/json'},body:${JSON.stringify(JSON.stringify(govde)).replace(/</g, '\\u003c')}}).then(function(r){return r.json()}).then(function(d){if(!d.tip||!window.teOdemeGit){b.disabled=false;h.textContent=d.hata||'Ödeme başlatılamadı.';return}window.teOdIfrKapat=function(){b.disabled=false};window.teOdemeGit(d)}).catch(function(){b.disabled=false;h.textContent='Bağlantı sorunu; tekrar deneyin.'})};</script>`);

// Sipariş ödendi: Ziraat akışındaki (pos.js) ödendi adımlarının aynısı; kayıtta sağlayıcı adı ve kodu tutulur
async function siparisOdendi(env, ctx, o, orderId, S, r, simdi, log) {
  const k = 'siparis:' + o.no;
  const linkle = (o.pos_deneme || []).some((d) => d.id === orderId && d.link) && o.odeme !== 'kart'; // ödeme linkiyle ödenen havale/manuel sipariş
  if (linkle) { o.odeme_once = o.odeme; o.odeme = 'kart'; }
  o.durum = 'yeni'; o.odeme_durum = 'odendi'; o.guncelleme = simdi;
  o.odeme_bilgi = { saglayici: S.ad, saglayici_kod: S.kod, islem: orderId, onay: r.onay || null, ref: r.ref || null, kart: r.kart || null, taksit: +r.taksit || 0, dogrulama: r.dogrulama, tarih: simdi };
  log('Kartla ödeme alındı (onay ' + (r.onay || '-') + ')');
  const sm = smsSiparisSec(o, null);
  await env.SIPARIS.put(k, JSON.stringify(o));
  try { await dijitalTeslimKontrol(env, null, o); } catch (e) {}
  if (linkle) { log('Ödeme linkiyle kartla ödendi'); await env.SIPARIS.put(k, JSON.stringify(o)); const is2 = (async () => { try { await olayYay(env, ctx, 'order.paid', siparisDisa(o)); } catch (e) {} await epostaOlay(env, 'odeme_alindi', o); await epostaOlay(env, 'yeni_siparis', { ...o, not: 'Ödeme linkiyle kartla ödendi. ' + (o.not || '') }); })(); if (ctx && ctx.waitUntil) ctx.waitUntil(is2); else await is2; return; }
  const is = (async () => { try { await olayYay(env, ctx, 'order.created', siparisDisa(o)); } catch (e) {} try { await olcumSatis(env, o, 'https://tohumexpress.com'); } catch (e) {} await sepetSiparis(env, o.sid, (o.musteri || {}).eposta, o); await teklifSatis(env, o); await epostaOlay(env, 'musteri_siparis', o); await epostaOlay(env, 'yeni_siparis', o); await smsSiparisGonder(env, o, sm); })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(is); else await is;
}
function tahsilatOdendi(x, orderId, S, r, simdi, log) {
  x.durum = 'odendi'; x.odeme_bilgi = { islem: orderId, onay: r.onay || null, ref: r.ref || null, kart: r.kart || null, dogrulama: r.dogrulama, tarih: simdi, saglayici: S.ad, saglayici_kod: S.kod };
  log('Kartla ödeme alındı (' + S.ad + ', onay ' + (x.odeme_bilgi.onay || '-') + ')');
}

// ---------- Halka açık uçlar ----------
export async function odemeYeniIstek(req, env, p, j, ctx) {
  if (!env || !env.SIPARIS) return null;
  if (p === '/api/odeme/istemci.js') return new Response(ODEME_ISTEMCI_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
  if (p.startsWith('/odeme/bildirim/')) return odemeBildirim(req, env, p, ctx);
  if (p.startsWith('/odeme/donus/')) return siparisDonus(req, env, p, ctx);
  if (p.startsWith('/tahsilat/donus/')) return tahsilatDonus(req, env, p);
  const yeniYol = p === '/api/odeme/durum' || p === '/api/odeme/baslat' || p === '/api/tahsilat/baslat' || /^\/ode\/\d{3,9}\/[a-f0-9]{24}$/.test(p) || /^\/tahsil\/\d{3,9}\/[a-f0-9]{24}$/.test(p);
  if (!yeniYol) return null;
  const d = await yeniDurum(env); if (!d) return null; // yeni sağlayıcı seçili/etkin değil → Ziraat akışı (pos.js) aynen
  if (p === '/api/odeme/durum') return j(d);
  if (p === '/api/odeme/baslat' && req.method === 'POST') return siparisBaslat(req, env, j);
  if (p === '/api/tahsilat/baslat' && req.method === 'POST') return tahsilatBaslat(req, env, j);
  if (p.startsWith('/ode/')) return odemeLinkiSayfa(env, p, d);
  if (p.startsWith('/tahsil/')) return tahsilSayfa(env, p, d);
  return null;
}

async function siparisBaslat(req, env, j) {
  let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const no = parseInt(v.no, 10); const k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
  if (!o || (o.odeme !== 'kart' && !v.link) || !esitMi(String(v.t || ''), await odemeAnahtari(env, no))) return j({ hata: 'sipariş bulunamadı' }, 404);
  if (o.durum !== 'odeme_bekleniyor') return j({ hata: 'Bu siparişin ödemesi zaten alınmış ya da sipariş kapanmış.' }, 409);
  if ((o.pos_deneme || []).length >= 8) return j({ hata: 'Çok fazla ödeme denemesi yapıldı. Lütfen bizi arayın.' }, 429);
  const orderId = no + 'T' + Date.now().toString(36).toUpperCase(), tutar = tutarStr(o.toplam), site = new URL(req.url).origin;
  let r; try { r = await odemeBaslat(env, baglam(req), { islemNo: orderId, tutar: +tutar, donus: (kod) => site + '/odeme/donus/' + kod + '?n=' + encodeURIComponent(orderId), kart: false, musteri: musteriBilgi(o), aciklama: MAGAZA + ' sipariş ' + no, fiziksel: fizikselMi(o) }); }
  catch (e) { return j({ hata: (e && e.message) || 'Ödeme başlatılamadı.' }, 502); }
  o.pos_deneme = [...(o.pos_deneme || []), { id: orderId, t: new Date().toISOString(), tutar, s: r.kod, ...(v.link ? { link: true } : {}) }];
  await env.SIPARIS.put(k, JSON.stringify(o));
  return j({ ...r.yanit, saglayici: r.ad });
}

// Müşterinin sağlayıcıdan döndüğü sayfa: tarayıcıdan gelen veriye güvenilmez, adaptör imzayı ve sağlayıcı sorgusunu doğrular
async function siparisDonus(req, env, p, ctx) {
  const u = new URL(req.url), kod = p.slice('/odeme/donus/'.length).replace(/[^a-z0-9-]/g, ''), orderId = temiz(u.searchParams.get('n')).slice(0, 40), no = parseInt(orderId, 10);
  const govde = await formOku(req), k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null, den = o && (o.pos_deneme || []).find((d) => d.id === orderId && d.s === kod);
  if (!o || !den || !saglayici(kod)) return sayfa('<h1>Sipariş bulunamadı</h1><p class="alt">Lütfen bizimle iletişime geçin.</p>', { durum: 404 });
  const sonuc = u.origin + '/odeme/sonuc?n=' + encodeURIComponent(orderId);
  if (o.odeme_durum === 'odendi') return sayfa('<h1>Ödemeniz alındı</h1><p class="alt">Yönlendiriliyorsunuz…</p>', { git: sonuc });
  if (o.durum !== 'odeme_bekleniyor' || ['iade', 'iptal'].includes(o.odeme_durum)) return sayfa('<h1>Ödeme durumu değişmiş</h1><p class="alt">Lütfen bizimle iletişime geçin.</p>');
  const { S, r } = await sonucDogrula(env, baglam(req), kod, { islemNo: orderId, tutar: o.toplam, govde, sorgu: u.searchParams }), simdi = new Date().toISOString();
  const log = (m) => { o.gecmis = [...(o.gecmis || []), { t: simdi, m, k: S.ad, tur: 'odeme' }]; };
  const bekle = () => sayfa(`<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Sipariş numaranız <b>${no}</b>. Onay bekleniyor; bu sayfa birkaç saniyede bir kendini yeniler. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>`, { yenile: true });
  if (r.durum === 'odendi') {
    if (S.bildirim && !(await kilit(env, orderId))) return bekle(); // bildirim aynı anda işliyor
    await siparisOdendi(env, ctx, o, orderId, S, r, simdi, log);
    return sayfa('<h1>Ödemeniz alındı</h1><p class="alt">Yönlendiriliyorsunuz…</p>', { git: sonuc });
  }
  if (r.durum === 'bekle') return bekle();
  if (r.durum === 'kontrol') {
    o.odeme_durum = 'kontrol'; o.guncelleme = simdi; o.pos_son = { islem: orderId, banka_kod: r.bankaKod || null, banka_mesaj: r.bankaMesaj || null, sorgu: r.sorgu || null };
    log('Kart ödemesi doğrulanamadı: ' + S.ad + ' panelinden kontrol edin (' + orderId + ')'); await env.SIPARIS.put(k, JSON.stringify(o));
    return sayfa(`<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Sipariş numaranız <b>${no}</b>. Onay bekleniyor; kontrol tamamlanınca size bilgi vereceğiz. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>`);
  }
  o.pos_son = { islem: orderId, kod: r.kod || null, mesaj: r.mesaj || null, t: simdi }; log('Kart ödemesi başarısız: ' + (r.logMesaj || 'bilinmeyen')); await env.SIPARIS.put(k, JSON.stringify(o));
  const t = await odemeAnahtari(env, no), tekrar = den.link ? '/ode/' + no + '/' + t : '/odeme?tekrar=' + no + '&t=' + t;
  return sayfa(`<h1>Ödeme tamamlanamadı</h1><p class="alt">${esc(r.musteriMesaji || 'Ödeme onaylanmadı.')} Kartınızdan çekim yapılmadı.</p><a class="b" href="${esc(tekrar)}">Tekrar dene</a>`);
}

// Sağlayıcıdan sunucuya bildirim (ör. PayTR Bildirim URL): POST /odeme/bildirim/<kod>. İmza adaptörde doğrulanır.
async function odemeBildirim(req, env, p, ctx) {
  const kod = p.slice('/odeme/bildirim/'.length).replace(/[^a-z0-9-]/g, ''), metin = (t, s = 200) => new Response(t, { status: s, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  if (req.method !== 'POST') return metin('method', 405);
  const x = await bildirimAl(env, baglam(req), kod, await formOku(req)); if (!x) return metin('not found', 404);
  const { S, r } = x; if (!r.gecerli) return metin(r.yanit || 'invalid', r.durumKodu || 400);
  const tamam = () => metin(r.yanit || 'OK'), islemNo = String(r.islemNo || '').slice(0, 40), simdi = new Date().toISOString();
  const th = islemNo.match(/^TH(\d+)T/);
  if (th) { await tahsilatBildirim(env, +th[1], islemNo, S, r, simdi); return tamam(); }
  const no = parseInt(islemNo, 10), k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
  const den = o && (o.pos_deneme || []).find((d) => d.id === islemNo && d.s === S.kod);
  if (!o || !den || o.odeme_durum === 'odendi') return tamam(); // bize ait değil (ör. bağlantı testi) ya da zaten işlendi
  const log = (m) => { o.gecmis = [...(o.gecmis || []), { t: simdi, m, k: S.ad, tur: 'odeme' }]; };
  if (r.durum === 'odendi') {
    if (o.durum !== 'odeme_bekleniyor' || ['iade', 'iptal'].includes(o.odeme_durum) || !bildirimTutarUyar(S, r, o.toplam)) {
      o.odeme_durum = 'kontrol'; o.guncelleme = simdi; o.pos_son = { islem: islemNo, banka_kod: null, banka_mesaj: o.durum !== 'odeme_bekleniyor' ? 'Sipariş kapalıyken ödeme bildirimi geldi' : 'Bildirim tutarı uyuşmuyor', sorgu: null };
      log('Kart ödemesi bildirildi ama doğrulanamadı: ' + S.ad + ' panelinden kontrol edin (' + islemNo + ')'); await env.SIPARIS.put(k, JSON.stringify(o)); return tamam();
    }
    if (!(await kilit(env, islemNo))) return tamam();
    await siparisOdendi(env, ctx, o, islemNo, S, { onay: r.onay || null, ref: r.ref || islemNo, kart: r.kart || null, taksit: r.taksit || 0, dogrulama: 'bildirim' }, simdi, log);
    return tamam();
  }
  if (o.durum === 'odeme_bekleniyor' && o.odeme_durum !== 'kontrol') { o.pos_son = { islem: islemNo, kod: r.kod || null, mesaj: r.mesaj || null, t: simdi }; log('Kart ödemesi başarısız: ' + (r.kod ? r.kod + ' ' : '') + (r.mesaj || 'bilinmeyen')); await env.SIPARIS.put(k, JSON.stringify(o)); }
  return tamam();
}

// ---------- Ödeme linki (/ode/…) ve özel tahsilat (/tahsil/…) sayfaları: yalnız yeni sağlayıcı etkinken ----------
async function odemeLinkiSayfa(env, p, d) {
  const m = p.match(/^\/ode\/(\d{3,9})\/([a-f0-9]{24})$/), no = +m[1], o = await env.SIPARIS.get('siparis:' + no, 'json');
  if (!o || !esitMi(m[2], await odemeAnahtari(env, no))) return sayfa('<h1>Bağlantı geçersiz</h1><p class="alt">Bu ödeme bağlantısı geçersiz. Lütfen bize ulaşın.</p>', { durum: 404 });
  if (o.odeme_durum === 'odendi' || o.odeme_bilgi) return sayfa(`<h1>Ödeme alındı</h1><p class="alt">#${no} numaralı siparişinizin ödemesi alınmıştır. Teşekkür ederiz.</p>`);
  if (o.durum !== 'odeme_bekleniyor') return sayfa(`<h1>Ödeme alınamıyor</h1><p class="alt">#${no} numaralı sipariş ödeme beklemiyor (iptal edilmiş ya da kapanmış olabilir). Lütfen bize ulaşın.</p>`);
  const L = (o.kalemler || []).filter((x) => (x.iptal || 0) + (x.iade || 0) < x.adet);
  const ust = `<p class="alt">${esc((o.musteri || {}).ad || '')} için hazırlanan siparişin tutarını kartla ödeyebilirsiniz.</p><table>${L.map((x) => `<tr><td>${x.adet - (x.iptal || 0) - (x.iade || 0)} × ${esc(x.ad)}</td><td class="r">${tl(x.birim * (x.adet - (x.iptal || 0) - (x.iade || 0)))}</td></tr>`).join('')}<tr><td><b>Toplam</b></td><td class="r"><b>${tl(o.toplam)}</b></td></tr></table>`;
  return baslatSayfasi(`<h1>Sipariş #${no} · ödeme</h1>`, ust, '/api/odeme/baslat', { no, t: m[2], link: true }, d);
}
async function tahsilSayfa(env, p, d) {
  const m = p.match(/^\/tahsil\/(\d{3,9})\/([a-f0-9]{24})$/), id = +m[1], x = await env.SIPARIS.get('tahsilat:' + id, 'json');
  if (!x || !esitMi(m[2], await thAnahtar(env, id))) return sayfa('<h1>Bağlantı geçersiz</h1><p class="alt">Bu ödeme bağlantısı geçersiz. Lütfen bize ulaşın.</p>', { durum: 404 });
  if (x.durum === 'odendi') return sayfa(`<h1>Ödeme alındı</h1><p class="alt">${tl(x.tutar)} tutarındaki ödemeniz alınmıştır. Teşekkür ederiz.</p>`);
  if (x.durum === 'kontrol') return sayfa('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Onay bekleniyor. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>');
  if (x.durum !== 'bekliyor') return sayfa('<h1>Ödeme alınamıyor</h1><p class="alt">Bu ödeme bağlantısı kapatılmış. Lütfen bize ulaşın.</p>');
  return baslatSayfasi('<h1>Ödeme</h1>', `${x.ad ? `<p class="alt">${esc(x.ad)}</p>` : ''}<div class="t">${tl(x.tutar)}</div>${x.aciklama ? `<p class="alt">${esc(x.aciklama)}</p>` : ''}`, '/api/tahsilat/baslat', { id, t: m[2] }, d);
}

async function tahsilatBaslat(req, env, j) {
  let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const id = parseInt(v.id, 10), k = 'tahsilat:' + id, x = id ? await env.SIPARIS.get(k, 'json') : null;
  if (!x || !esitMi(String(v.t || ''), await thAnahtar(env, id))) return j({ hata: 'Ödeme bulunamadı.' }, 404);
  if (x.durum !== 'bekliyor') return j({ hata: 'Bu ödeme zaten alınmış ya da kapatılmış.' }, 409);
  if ((x.deneme || []).length >= 10) return j({ hata: 'Çok fazla ödeme denemesi yapıldı. Lütfen bizi arayın.' }, 429);
  const orderId = 'TH' + id + 'T' + Date.now().toString(36).toUpperCase(), site = new URL(req.url).origin;
  let r; try { r = await odemeBaslat(env, baglam(req), { islemNo: orderId, tutar: +tutarStr(x.tutar), donus: (kod) => site + '/tahsilat/donus/' + kod + '?n=' + encodeURIComponent(orderId), kart: false, musteri: { ad: x.ad || '', eposta: x.eposta || '', tel: x.tel || '', adres: {} }, aciklama: x.aciklama ? String(x.aciklama).slice(0, 90) : MAGAZA + ' ödeme ' + id, fiziksel: false }); }
  catch (e) { return j({ hata: (e && e.message) || 'Ödeme başlatılamadı.' }, 502); }
  x.deneme = [...(x.deneme || []), { id: orderId, t: new Date().toISOString(), s: r.kod }]; await env.SIPARIS.put(k, JSON.stringify(x));
  return j({ ...r.yanit, saglayici: r.ad });
}
async function tahsilatDonus(req, env, p) {
  const u = new URL(req.url), kod = p.slice('/tahsilat/donus/'.length).replace(/[^a-z0-9-]/g, ''), orderId = temiz(u.searchParams.get('n')).slice(0, 40), mm = orderId.match(/^TH(\d+)T/), id = mm ? +mm[1] : 0, k = 'tahsilat:' + id;
  const govde = await formOku(req), x = id ? await env.SIPARIS.get(k, 'json') : null, den = x && (x.deneme || []).find((d) => d.id === orderId && d.s === kod);
  if (!x || !den || !saglayici(kod)) return sayfa('<h1>Ödeme bulunamadı</h1>', { durum: 404 });
  const sonuc = u.origin + '/tahsilat/sonuc?n=' + encodeURIComponent(orderId);
  if (x.durum === 'odendi') return sayfa('<h1>Ödeme alındı</h1><p class="alt">Yönlendiriliyorsunuz…</p>', { git: sonuc });
  if (x.durum !== 'bekliyor') return sayfa('<h1>Ödeme durumu değişmiş</h1><p class="alt">Lütfen bizimle iletişime geçin.</p>');
  const { S, r } = await sonucDogrula(env, baglam(req), kod, { islemNo: orderId, tutar: x.tutar, govde, sorgu: u.searchParams }), simdi = new Date().toISOString();
  const log = (m2) => { x.gecmis = [...(x.gecmis || []), { t: simdi, m: m2 }]; };
  const bekle = () => sayfa('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Onay bekleniyor; bu sayfa birkaç saniyede bir kendini yeniler. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>', { yenile: true });
  if (r.durum === 'odendi') {
    if (S.bildirim && !(await kilit(env, orderId))) return bekle();
    tahsilatOdendi(x, orderId, S, r, simdi, log); await env.SIPARIS.put(k, JSON.stringify(x));
    return sayfa('<h1>Ödeme alındı</h1><p class="alt">Yönlendiriliyorsunuz…</p>', { git: sonuc });
  }
  if (r.durum === 'bekle') return bekle();
  if (r.durum === 'kontrol') { x.durum = 'kontrol'; log('Ödeme doğrulanamadı: ' + S.ad + ' panelinden kontrol edin (' + orderId + ')'); await env.SIPARIS.put(k, JSON.stringify(x)); return sayfa('<h1>Ödemeniz kontrol ediliyor</h1><p class="alt">Onay bekleniyor. Kartınızdan çekim yapıldıysa tekrar ödeme yapmayın.</p>'); }
  log('Kart ödemesi başarısız: ' + (r.logMesaj || 'bilinmeyen')); await env.SIPARIS.put(k, JSON.stringify(x));
  return sayfa(`<h1>Ödeme tamamlanamadı</h1><p class="alt">${esc(r.musteriMesaji || 'Ödeme onaylanmadı.')} Kartınızdan çekim yapılmadı.</p><a class="b" href="/tahsil/${id}/${await thAnahtar(env, id)}">Tekrar dene</a>`);
}
async function tahsilatBildirim(env, id, islemNo, S, r, simdi) {
  const k = 'tahsilat:' + id, x = await env.SIPARIS.get(k, 'json'), den = x && (x.deneme || []).find((d) => d.id === islemNo && d.s === S.kod);
  if (!x || !den || x.durum === 'odendi') return;
  const log = (m) => { x.gecmis = [...(x.gecmis || []), { t: simdi, m }]; };
  if (r.durum === 'odendi') {
    if (x.durum !== 'bekliyor' || !bildirimTutarUyar(S, r, x.tutar)) { x.durum = 'kontrol'; log('Ödeme bildirildi ama doğrulanamadı: ' + S.ad + ' panelinden kontrol edin (' + islemNo + ')'); await env.SIPARIS.put(k, JSON.stringify(x)); return; }
    if (!(await kilit(env, islemNo))) return;
    tahsilatOdendi(x, islemNo, S, { onay: r.onay || null, ref: r.ref || islemNo, kart: r.kart || null, dogrulama: 'bildirim' }, simdi, log); await env.SIPARIS.put(k, JSON.stringify(x)); return;
  }
  if (x.durum === 'bekliyor') { log('Kart ödemesi başarısız: ' + (r.kod ? r.kod + ' ' : '') + (r.mesaj || 'bilinmeyen')); await env.SIPARIS.put(k, JSON.stringify(x)); }
}

// ---------- Panel (/api/v1 …) ----------
// /pos/altyapi… her zaman; /pos/iade|iptal yalnız yeni sağlayıcıyla ödenmiş siparişte; /pos/sorgu yalnız yeni sağlayıcının işleminde.
// Ziraat kapalı ve yeni sağlayıcı açıkken: /orders/<no>/payment-link ve POST /collections (pos.js Ziraat'i açık bekler).
// Diğer her istek null döner ve pos.js'e düşer.
export async function odemeYeniApi(req, env, p, j, kim) {
  if (!env || !env.SIPARIS) return null;
  const panelMi = !!(kim && kim.panel);
  if (p === '/pos/altyapi' || p.startsWith('/pos/altyapi/')) {
    if (req.method !== 'GET' && !panelMi) return j({ hata: 'Bu işlem yalnız yönetim panelinden yapılabilir.' }, 403);
    return katmanApi(req, env, p, j, ziraatAcik);
  }
  if ((p === '/pos/iptal' || p === '/pos/iade') && req.method === 'POST') {
    let v; try { v = await req.clone().json(); } catch (e) { return null; }
    const no = parseInt(String(v.no || '').replace(/\D/g, ''), 10), k = 'siparis:' + no, o = no ? await env.SIPARIS.get(k, 'json') : null;
    const kod = o && o.odeme_bilgi && o.odeme_bilgi.saglayici_kod; if (!kod || !saglayici(kod)) return null; // Ziraat ödemesi → pos.js
    if (!panelMi) return j({ hata: 'Bu işlem yalnız yönetim panelinden yapılabilir.' }, 403);
    if (o.odeme !== 'kart' || o.odeme_durum !== 'odendi') return j({ hata: 'Bu siparişte alınmış bir kart ödemesi yok.' }, 404);
    const iadeli = (o.pos_iade || []).reduce((s, x) => s + (+x.tutar || 0), 0), kalan = Math.round(((+o.toplam || 0) - iadeli) * 100) / 100;
    if (kalan <= 0) return j({ hata: 'Bu ödemenin tamamı zaten iade/iptal edilmiş.' }, 409);
    const iptal = p === '/pos/iptal', tutar = iptal ? kalan : Math.round((+String(v.tutar || '').replace(',', '.') || 0) * 100) / 100;
    if (iptal && iadeli > 0) return j({ hata: 'Kısmi iade yapılmış ödemede iptal yapılamaz; kalan tutarı iade edin.' }, 409);
    if (!iptal && !(tutar > 0 && tutar <= kalan)) return j({ hata: 'İade tutarı 0 ile ' + kalan.toFixed(2) + ' TL arasında olmalı.' }, 422);
    const s = await islemYap(env, baglam(req), kod, iptal ? 'iptal' : 'iade', { islemNo: o.odeme_bilgi.islem, tutar, bilgi: o.odeme_bilgi }), simdi = new Date().toISOString();
    if (s.hazirDegil) return j({ hata: s.mesaj }, 412);
    o.gecmis = [...(o.gecmis || []), { t: simdi, m: (iptal ? 'Kart ödemesi iptal' : 'Kart iadesi ' + tutar.toFixed(2) + ' TL') + ' (' + o.odeme_bilgi.saglayici + ')' + (s.ok ? ' yapıldı' : ' başarısız: ' + (s.mesaj || s.kod)) }];
    if (s.ok) { o.pos_iade = [...(o.pos_iade || []), { tip: iptal ? 'iptal' : 'iade', tutar, t: simdi, onay: s.onay || null }]; if (iptal || tutar >= kalan) o.odeme_durum = iptal ? 'iptal' : 'iade'; }
    o.guncelleme = simdi; await env.SIPARIS.put(k, JSON.stringify(o));
    if (!s.ok) return j({ hata: (iptal ? 'İptal' : 'İade') + ' ' + o.odeme_bilgi.saglayici + ' tarafında başarısız: ' + (s.mesaj || 'kod ' + s.kod) }, 502);
    return j({ data: { tamam: true, tip: iptal ? 'iptal' : 'iade', tutar, kalan: Math.round((kalan - tutar) * 100) / 100 } });
  }
  if (p === '/pos/sorgu' && req.method === 'POST') {
    let v; try { v = await req.clone().json(); } catch (e) { return null; }
    const islem = temiz(v.islem).slice(0, 40); let kod = v.saglayici && saglayici(String(v.saglayici)) ? String(v.saglayici) : null;
    if (!kod) { const mt = islem.match(/^TH(\d+)T/), no = mt ? 0 : parseInt(islem, 10); const x = mt ? await env.SIPARIS.get('tahsilat:' + mt[1], 'json') : no ? await env.SIPARIS.get('siparis:' + no, 'json') : null;
      const d = x && ((mt ? x.deneme : x.pos_deneme) || []).find((y) => y.id === islem); kod = d && d.s && saglayici(d.s) ? d.s : null; }
    if (!kod) return null; // Ziraat işlemi → pos.js
    const s = await islemYap(env, baglam(req), kod, 'sorgu', { islemNo: islem });
    if (s.hazirDegil) return j({ hata: 'Önce ' + saglayici(kod).ad + ' bilgilerini kaydedin.' }, 412);
    return j({ data: { ...s, saglayici: saglayici(kod).ad } });
  }
  const pl = p.match(/^\/orders\/(\d+)\/payment-link$/), kol = p === '/collections' && req.method === 'POST';
  if (!pl && !kol) return null;
  if ((await ziraatAcik(env)) || !(await yeniDurum(env))) return null; // Ziraat açıksa pos.js aynen
  const origin = new URL(req.url).origin; let v = {}; try { v = JSON.parse((await req.text()) || '{}'); } catch (e) {}
  if (pl) {
    if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
    const no = +pl[1], k = 'siparis:' + no, o = await env.SIPARIS.get(k, 'json'); if (!o) return j({ hata: 'Sipariş bulunamadı.' }, 404);
    if (o.durum !== 'odeme_bekleniyor' || o.odeme_bilgi) return j({ hata: 'Bu sipariş ödeme beklemiyor.' }, 409);
    const url = await odemeLinki(env, no, origin); let gitti = null;
    if (v.gonder === 'eposta') { if (!(o.musteri || {}).eposta) return j({ hata: 'Siparişte müşterinin e-posta adresi yok.' }, 422); await epostaOlay(env, 'odeme_linki', { ...o, link: url }); gitti = 'e-posta'; }
    if (v.gonder === 'sms') { const r = await smsGonder(env, (o.musteri || {}).tel, `${MAGAZA}: #${no} numaralı siparişinizin ödemesini kartla yapabilirsiniz: ${url}`, 'odeme_linki'); if (!r.ok) return j({ hata: 'SMS gönderilemedi: ' + (r.hata || '') }, 502); gitti = 'SMS'; }
    if (gitti || v.gonder === 'kopya') { o.gecmis = [...(o.gecmis || []), { t: new Date().toISOString(), m: 'Ödeme linki ' + (gitti ? gitti + ' ile gönderildi' : 'oluşturuldu'), k: 'Panel' }]; await env.SIPARIS.put(k, JSON.stringify(o)); }
    return j({ data: { url, gonderildi: gitti } });
  }
  const tutar = Math.round(parseFloat(String(v.tutar || '').replace(/\./g, '').replace(',', '.')) * 100) / 100;
  if (!(tutar >= 1 && tutar <= 1000000)) return j({ hata: 'Tutarı yazın (en az 1 TL).' }, 422);
  const r = await tahsilatKaydi(env, { tutar, aciklama: v.aciklama, ad: v.ad, eposta: v.eposta, tel: v.tel }, origin); if (r.hata) return j({ hata: r.hata }, 422);
  const x = r.x; let h = null;
  if (v.gonder === 'eposta') { if (!x.eposta) h = 'E-posta adresi yazılmamış.'; else await epostaOlay(env, 'tahsilat_linki', { ...x, musteri: { ad: x.ad || '', eposta: x.eposta }, link: r.url }); }
  if (v.gonder === 'sms') { if (!x.tel) h = 'Telefon numarası yazılmamış.'; else { const s = await smsGonder(env, x.tel, `${MAGAZA}: ${tl(x.tutar)} tutarındaki ödemenizi kartla yapabilirsiniz: ${r.url}`, 'odeme_linki'); if (!s.ok) h = 'SMS gönderilemedi: ' + (s.hata || ''); } }
  if (v.gonder && !h) { x.gecmis.push({ t: new Date().toISOString(), m: 'Link ' + (v.gonder === 'sms' ? 'SMS' : 'e-posta') + ' ile gönderildi' }); await env.SIPARIS.put('tahsilat:' + x.id, JSON.stringify(x)); }
  return j({ data: { ...x, deneme: undefined, deneme_sayi: 0, url: r.url, uyari: h || undefined } }, 201);
}
