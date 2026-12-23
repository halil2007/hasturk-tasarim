// Tahsilat akışı: ödeme başlatma (kart formu bizde, 3D/SMS bankada), dönüş doğrulama, bildirim, iade/iptal (çift onay), SMS.
import { saglayici } from './saglayici/index.js';
import { pos as posBul, posKimlik, posHazir, taksitSecenekleri, tahsilatKaydet, tahsilatOku, ayar, sifreCoz, imzaBelirteci, gunlukToplam } from './veri.js';
import { rastgele, temiz, istemciIp, kartsiz, tutarEsit, yuvarla, trGun, luhn, telNo, tl, esitMi } from './yardimci.js';
import { denetim } from './guvenlik.js';
import { enCokTaksit, yetkili } from './yetki.js';
import { bildirimHazirla, bildirimGonder } from './entegrasyon.js';

export const DURUM_AD = { bekliyor: 'Ödeme bekleniyor', '3d': '3D doğrulamada', odendi: 'Ödendi', basarisiz: 'Başarısız', kontrol: 'Kontrol gerekli', iptal: 'İptal edildi', iade: 'İade edildi', kismi_iade: 'Kısmi iade', link_iptal: 'Link iptal edildi', suresi_doldu: 'Süresi doldu' };
const ODENEBILIR = ['bekliyor', 'basarisiz', '3d'];
export const linkGecerli = (t) => ODENEBILIR.includes(t.durum) && (!t.link || !t.link.son || Date.parse(t.link.son) > Date.now());
const log = (t, kim, olay, detay = '') => { t.gecmis.push({ t: new Date().toISOString(), kim, olay, detay: String(detay).slice(0, 300) }); };
// Kesin duruma geçen kaydı saklar; entegrasyonla açılmış tahsilatta bildirim (webhook) bir kez, arka planda gönderilir. Sağlayıcı mantığı değişmez.
async function kaydetBildir(env, ctx, t) { const b = bildirimHazirla(t); await tahsilatKaydet(env, t); await bildirimGonder(env, ctx, b); }

// Müşteriye/personele gösterilecek taksit seçenekleri: POS tablosu ∩ tahsilatı oluşturanın taksit yetkisi ∩ linkteki sınır
export async function secenekler(env, t) {
  const p = await posBul(env, t.pos); if (!p || !posHazir(p)) return { hata: 'Bu tahsilat için ödeme altyapısı şu an kapalı.' };
  return { pos: p, liste: taksitSecenekleri(p, Math.max(1, Math.min(12, +t.taksit_en_cok || 1)), t.tutar, t.vade, t.plan) };
}

// Bankaya giden alıcı bilgisi: müşterinin e-postası / telefonu yoksa markanın (mağazanın) e-postası / telefonu kullanılır; bazı POS'lar (Tami, iyzico) e-postayı zorunlu tutar
async function odeyen(env, t) {
  const m = { ...(t.musteri || {}) };
  if (!m.eposta || !m.tel) {
    const M = await (await import('./veri.js')).marka(env, t.marka);
    if (M && !m.eposta && M.eposta) m.eposta = M.eposta;
    if (M && !m.tel) { let d = String(M.tel || '').replace(/\D/g, ''); if (d.startsWith('90') && d.length === 12) d = d.slice(2); if (d.startsWith('0') && d.length === 11) d = d.slice(1); if (/^[2-5]\d{9}$/.test(d)) m.tel = d; }
  }
  return m;
}

// 1) Ödemeyi başlat: tarayıcıya banka formu (kart alanları tarayıcıda eklenip doğrudan bankaya gider) ya da Tami için sunucu adımı döner
export async function odemeBaslat(env, req, t, { taksit, kartAilesi, kim }) {
  if (!linkGecerli(t)) return { hata: t.durum === 'odendi' ? 'Bu tahsilat zaten ödendi.' : 'Bu ödeme bağlantısı artık geçerli değil.' };
  if ((t.denemeler || []).length >= 12) return { hata: 'Çok fazla deneme yapıldı. Lütfen yetkiliyle görüşün.' };
  const s = await secenekler(env, t); if (s.hata) return s;
  const sec = s.liste.find((x) => x.n === (parseInt(taksit, 10) || 1)); if (!sec) return { hata: 'Seçilen taksit bu ödeme için kullanılamıyor.' };
  const S = saglayici(s.pos.saglayici), a = await posKimlik(env, s.pos), u = new URL(req.url);
  const n = (t.denemeler || []).length + 1, islemNo = t.no + 'D' + n;
  const d = { id: 'D' + n, islemNo, ds: rastgele(16), pos: s.pos.id, saglayici: S.kod, taksit: sec.n, oran: sec.oran, tutar: sec.toplam, t: new Date().toISOString(), durum: 'basladi', ip: istemciIp(req), kim };
  let hazir;
  try {
    if (S.kartTarayicidan) hazir = await S.hazirla(a, { islemNo, tutar: sec.toplam, taksit: sec.n, donus: u.origin + '/donus/' + islemNo + '/' + d.ds, ip: d.ip, musteri: await odeyen(env, t), aciklama: t.aciklama, kartAilesi: temiz(kartAilesi, 20).toLowerCase() || null });
    else { const tok = rastgele(16); await env.TAHSILAT.put('kartadim:' + tok, JSON.stringify({ id: t.id, islemNo }), { expirationTtl: 600 }); hazir = { tip: 'sunucu', url: '/api/odeme/kart/' + tok }; }
  } catch (e) { return { hata: kartsiz(e.message, 200) }; }
  t.denemeler.push(d); t.durum = 'bekliyor'; t.son_deneme = d.id;
  log(t, kim === 'musteri' ? 'Müşteri' : kim, 'Ödeme başlatıldı', s.pos.ad + ' · ' + (sec.n > 1 ? sec.n + ' taksit' : 'tek çekim') + ' · ' + tl(sec.toplam));
  await tahsilatKaydet(env, t);
  return { ...hazir, islemNo, tutar: sec.toplam, taksit: sec.n };
}

// Tami: kart sunucu üzerinden Tami'ye iletilir (saklanmaz), dönen banka 3D sayfası kısa süreli bir adreste açılır
export async function tamiKart(env, req, tok, kart, ctx) {
  const ad = await env.TAHSILAT.get('kartadim:' + tok, 'json'); if (!ad) return { hata: 'Ödeme adımının süresi doldu; sayfayı yenileyin.' };
  await env.TAHSILAT.delete('kartadim:' + tok);
  const t = await tahsilatOku(env, ad.id), d = t && t.denemeler.find((x) => x.islemNo === ad.islemNo); if (!d) return { hata: 'Ödeme bulunamadı.' };
  const no = String(kart.no || '').replace(/\D/g, ''), ay = String(kart.ay || '').padStart(2, '0'), yil = String(kart.yil || ''), cvv = String(kart.cvv || '').replace(/\D/g, '');
  if (!luhn(no) || !/^(0[1-9]|1[0-2])$/.test(ay) || !/^20\d\d$/.test(yil) || !/^\d{3,4}$/.test(cvv) || String(kart.ad || '').trim().length < 3) return { hata: 'Kart bilgilerini kontrol edin.' };
  const p = await posBul(env, d.pos), S = saglayici(d.saglayici); if (!S || !S.kartla) return { hata: 'Bu ödeme yöntemi kart adımını desteklemiyor.' };
  let r; try { r = await S.kartla(await posKimlik(env, p), { islemNo: d.islemNo, tutar: d.tutar, taksit: d.taksit, donus: new URL(req.url).origin + '/donus/' + d.islemNo + (d.ds ? '/' + d.ds : ''), ip: istemciIp(req), musteri: await odeyen(env, t), aciklama: t.aciklama }, { ad: temiz(kart.ad, 60), no, ay, yil, cvv }); }
  catch (e) { d.durum = 'red'; d.mesaj = kartsiz(e.message, 200); t.durum = 'basarisiz'; log(t, S.ad, 'Ödeme başlatılamadı', d.mesaj); await kaydetBildir(env, ctx, t); return { hata: d.mesaj }; }
  const h = rastgele(16); await env.TAHSILAT.put('3dsayfa:' + h, r.html, { expirationTtl: 600 });
  d.durum = '3d'; t.durum = '3d'; await tahsilatKaydet(env, t);
  return { url: '/3d/' + h };
}

// 2) Bankadan dönüş (tarayıcı üzerinden; güvenilmez → sağlayıcıya sorgu)
// Dönüş adresi her denemeye özel gizli parça taşır (ds); bilinmeyen ya da yanlış parça hiçbir şey yapmaz ve linke yönlendirmez.
export async function donusIsle(env, ctx, req, islemNo, ds) {
  const no = String(islemNo).replace(/D\d+$/, ''), id = await env.TAHSILAT.get('no:' + no), t = id && (await tahsilatOku(env, id));
  const d = t && t.denemeler.find((x) => x.islemNo === islemNo); if (!d) return { t: null };
  if (!d.ds || !esitMi(String(ds || ''), d.ds)) return { t: null };
  if (t.durum === 'odendi' || ['iade', 'kismi_iade', 'iptal'].includes(t.durum)) return { t };
  if (d.durum === 'odendi' || d.durum === 'red') return { t };
  const govde = {}; if (req.method === 'POST') { try { const fd = await req.formData(); for (const [k, v] of fd) govde[k] = temiz(v, 600); } catch (e) {} }
  for (const [k, v] of new URL(req.url).searchParams) if (!(k in govde)) govde[k] = temiz(v, 600);
  if (Object.keys(govde).length) d.donus_alanlar = Object.keys(govde).slice(0, 30).join(',');
  const p = await posBul(env, d.pos), S = saglayici(d.saglayici), a = await posKimlik(env, p);
  let r; try { r = await S.sonuc(a, { islemNo, tutar: d.tutar, govde }); } catch (e) { r = { durum: 'kontrol', mesaj: 'Doğrulama hatası: ' + kartsiz(e.message, 120) }; }
  if (r.durum === 'red' && !Object.keys(govde).length) r = { durum: 'bekle' }; // bankadan gövde gelmeden (boş GET) deneme kesin başarısız sayılmaz
  await sonucUygula(env, ctx, req, t, d, r, S.ad + ' dönüşü');
  return { t };
}

// PayTR bildirimi (sunucudan sunucuya)
export async function paytrBildirim(env, ctx, req) {
  const b = {}; try { const fd = await req.formData(); for (const [k, v] of fd) b[k] = temiz(v, 600); } catch (e) {}
  const no = String(b.merchant_oid || '').replace(/D\d+$/, ''), id = no && (await env.TAHSILAT.get('no:' + no)), t = id && (await tahsilatOku(env, id));
  const d = t && t.denemeler.find((x) => x.islemNo === b.merchant_oid);
  if (!d || d.saglayici !== 'paytr') return new Response('OK'); // bilinmeyen işlem: tekrar gönderilmesin
  const S = saglayici('paytr'), p = await posBul(env, d.pos), r = await S.bildirim(await posKimlik(env, p), b);
  if (!r.gecerli) return new Response('PAYTR notification failed: bad hash', { status: 400 });
  if (d.durum !== 'odendi' && !['iade', 'kismi_iade', 'iptal'].includes(t.durum)) {
    let x = r.durum === 'odendi' ? (S.bildirimTutarUyar(r, d.tutar) ? { durum: 'odendi', ref: d.islemNo, taksit: r.taksit, dogrulama: 'PayTR bildirimi (imzalı)' } : { durum: 'kontrol', mesaj: 'Bildirim tutarı farklı' }) : { durum: 'red', kod: r.kod, mesaj: r.mesaj };
    if (x.durum === 'odendi' && r.test && !p.test) x = { durum: 'kontrol', mesaj: 'TEST işlemi bildirimi (gerçek tahsilat değil)' };
    await sonucUygula(env, ctx, req, t, d, x, 'PayTR bildirimi');
  }
  return new Response('OK');
}

async function sonucUygula(env, ctx, req, t, d, r, kaynak) {
  const simdi = new Date().toISOString();
  if (r.durum === 'odendi' && r.taksit != null && Math.max(1, +r.taksit || 1) !== Math.max(1, +d.taksit || 1)) r = { ...r, durum: 'kontrol', mesaj: 'Bankada ' + r.taksit + ' taksit görünüyor; seçilen ' + (d.taksit || 1) + '. Tutarı ve taksiti kontrol edin.' };
  if (r.durum === 'bekle') { if (d.durum !== '3d') { d.durum = '3d'; t.durum = '3d'; await tahsilatKaydet(env, t); } return; }
  d.sonuc = { durum: r.durum, kod: r.kod || null, mesaj: kartsiz(r.mesaj || '', 200), t: simdi, kaynak };
  if (r.durum === 'odendi') {
    d.durum = 'odendi'; t.durum = 'odendi'; t.cekilen = d.tutar; t.vade_farki = yuvarla(d.tutar - t.tutar);
    t.odeme = { islemNo: d.islemNo, pos: d.pos, saglayici: d.saglayici, taksit: r.taksit || d.taksit, onay: r.onay || null, ref: r.ref || null, kart: kartMaske(r.kart), tarih: simdi, dogrulama: r.dogrulama || kaynak };
    t.slip = t.slip || rastgele(12);
    log(t, kaynak, 'Ödeme alındı', 'Onay ' + (r.onay || '-') + ' · ' + tl(d.tutar) + (t.odeme.taksit > 1 ? ' · ' + t.odeme.taksit + ' taksit' : ''));
    await kaydetBildir(env, ctx, t);
    await denetim(env, req, null, 'tahsilat_odendi', { tahsilat: t.id, no: t.no, tutar: d.tutar, olusturan: t.olusturan.id });
    const is = slipSms(env, req, t); if (ctx && ctx.waitUntil) ctx.waitUntil(is); else await is;
    return;
  }
  if (r.durum === 'kontrol') { d.durum = 'kontrol'; t.durum = 'kontrol'; log(t, kaynak, 'Kontrol gerekli', r.mesaj); }
  else { d.durum = 'red'; t.durum = 'basarisiz'; log(t, kaynak, 'Ödeme başarısız', (r.kod ? r.kod + ' · ' : '') + (r.mesaj || '')); }
  await kaydetBildir(env, ctx, t);
}
const kartMaske = (k) => { const s = String(k || '').replace(/\s/g, ''); const m = s.match(/^(\d{6})[\d*Xx•]+(\d{4})$/); return m ? m[1] + '******' + m[2] : s ? kartsiz(s, 24) : null; };

// ---- SMS (NetGSM) ----
export async function smsGonder(env, tel, metin) {
  const a = (await ayar(env)).sms || {}, n = telNo(tel);
  if (!a.kullanici || !a.sifre || !a.baslik) return { ok: false, hata: 'SMS ayarı yapılmamış (Ayarlar › SMS).' };
  if (!n) return { ok: false, hata: 'Geçersiz cep telefonu' };
  const gk = 'smsgun:' + n + ':' + trGun(Date.now()), say = +(await env.TAHSILAT.get(gk)) || 0; if (say >= 8) return { ok: false, hata: 'Bu numaraya bugün çok fazla SMS gönderildi' };
  await env.TAHSILAT.put(gk, String(say + 1), { expirationTtl: 172800 });
  try {
    const sifre = await sifreCoz(env, a.sifre);
    const r = await fetch('https://api.netgsm.com.tr/sms/rest/v2/send', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + btoa(unescape(encodeURIComponent(a.kullanici + ':' + sifre))) }, body: JSON.stringify({ msgheader: a.baslik, encoding: 'TR', iysfilter: '0', messages: [{ msg: String(metin).slice(0, 900), no: n }] }) });
    const d = await r.json().catch(() => ({})); return String(d.code) === '00' ? { ok: true } : { ok: false, hata: 'NetGSM: ' + (d.description || 'kod ' + d.code) };
  } catch (e) { return { ok: false, hata: 'NetGSM’e ulaşılamadı' }; }
}
const doldur = (sablon, v) => String(sablon).replace(/\{(\w+)\}/g, (_, k) => (v[k] != null ? v[k] : ''));
export const SMS_VARSAYILAN = {
  link: '{marka}: Sayın {ad}, {tutar} tutarındaki ödemeniz için güvenli ödeme bağlantınız: {link} ({no})',
  slip: '{marka}: Ödemeniz alındı. Tutar {tutar}, işlem no {no}. Tahsilat belgeniz: {link}',
};
export async function linkSms(env, req, t, M) {
  const g = await ayar(env), u = new URL(req.url);
  return smsGonder(env, t.musteri.tel, doldur((g.sms_sablon || {}).link || SMS_VARSAYILAN.link, { marka: M.ad, ad: t.musteri.ad || '', tutar: tl(t.tutar), link: u.origin + '/o/' + t.id + '/' + t.link.tok, no: t.no }));
}
async function slipSms(env, req, t) {
  if (!t.musteri || !telNo(t.musteri.tel) || t.slip_sms) return;
  const g = await ayar(env); if (g.slip_sms === false) return;
  const M = (await (await import('./veri.js')).marka(env, t.marka)) || { ad: 'HasTürk' };
  const r = await smsGonder(env, t.musteri.tel, doldur((g.sms_sablon || {}).slip || SMS_VARSAYILAN.slip, { marka: M.ad, tutar: tl(t.cekilen), no: t.no, link: new URL(req.url).origin + '/slip/' + t.id + '/' + (await imzaBelirteci(env, 'slip', t.id)) }));
  const t2 = await tahsilatOku(env, t.id); if (!t2) return;
  t2.slip_sms = r.ok ? new Date().toISOString() : null; log(t2, 'Sistem', r.ok ? 'Tahsilat belgesi SMS ile gönderildi' : 'Belge SMS’i gönderilemedi', r.ok ? '' : r.hata); await tahsilatKaydet(env, t2);
}

// ---- İade / iptal ----
// Aynı gün ve tam tutar → iptal (provizyon iptali); diğer durumlar → iade (kısmi olabilir)
const iadeTuru = (t, tutar) => (trGun(t.odeme.tarih) === trGun(Date.now()) && tutarEsit(tutar, t.cekilen) && !t.iade_toplam ? 'iptal' : 'iade');
export async function iadeTalep(env, req, kul, t, v, ctx) {
  if (!yetkili(kul, 'iade_talep')) return { hata: 'İade yetkiniz yok.', durum: 403 };
  if (!['odendi', 'kismi_iade'].includes(t.durum)) return { hata: 'Bu tahsilatta iade yapılamaz (' + (DURUM_AD[t.durum] || t.durum) + ').' };
  if (t.iadeler.some((x) => x.durum === 'onay_bekliyor')) return { hata: 'Bu tahsilatta onay bekleyen bir iade talebi var.' };
  const kalan = yuvarla(t.cekilen - (t.iade_toplam || 0)), tutar = yuvarla(+String(v.tutar || '').replace(',', '.') || kalan);
  if (!(tutar > 0) || tutar - kalan > 0.001) return { hata: 'İade tutarı 0 ile ' + tl(kalan) + ' arasında olmalı.' };
  const sebep = temiz(v.sebep, 200); if (sebep.length < 3) return { hata: 'İade sebebini yazın.' };
  const g = await ayar(env), limit = +((kul.iade || {}).limit || 0);
  const x = { id: 'I' + (t.iadeler.length + 1), tutar, tur: iadeTuru(t, tutar), sebep, talep: { id: kul.id, ad: kul.ad, t: new Date().toISOString() }, durum: 'onay_bekliyor' };
  t.iadeler.push(x);
  if (g.iade_onay !== false && yuvarla((t.iade_toplam || 0) + tutar) > limit) { // parçalı iadeler toplamı limite sayılır
    log(t, kul.ad, (x.tur === 'iptal' ? 'İptal' : 'İade') + ' talebi (onay bekliyor)', tl(tutar) + ' · ' + sebep);
    await tahsilatKaydet(env, t); await denetim(env, req, kul, 'iade_talep', { tahsilat: t.id, no: t.no, tutar, tur: x.tur });
    return { ok: true, onay_bekliyor: true, mesaj: 'İade talebi oluşturuldu; ikinci bir yetkilinin onayından sonra bankaya gönderilecek.' };
  }
  return iadeUygula(env, req, kul, t, x, null, ctx);
}
export async function iadeKarar(env, req, kul, t, iadeId, onay, not, ctx) {
  if (!yetkili(kul, 'iade_onay')) return { hata: 'İade onay yetkiniz yok.', durum: 403 };
  const x = t.iadeler.find((y) => y.id === iadeId && y.durum === 'onay_bekliyor'); if (!x) return { hata: 'Onay bekleyen talep bulunamadı.' };
  if (x.talep.id === kul.id) return { hata: 'Kendi talebinizi onaylayamazsınız (çift onay kuralı).', durum: 403 };
  if (!onay) { x.durum = 'reddedildi'; x.karar = { id: kul.id, ad: kul.ad, t: new Date().toISOString(), not: temiz(not, 200) }; log(t, kul.ad, 'İade talebi reddedildi', temiz(not, 200)); await tahsilatKaydet(env, t); await denetim(env, req, kul, 'iade_red', { tahsilat: t.id, no: t.no, tutar: x.tutar }); return { ok: true }; }
  const kalan = yuvarla(t.cekilen - (t.iade_toplam || 0)); if (x.tutar - kalan > 0.001) return { hata: 'İade tutarı kalan tutarı aşıyor.' };
  x.tur = iadeTuru(t, x.tutar);
  return iadeUygula(env, req, kul, t, x, { id: kul.id, ad: kul.ad, t: new Date().toISOString(), not: temiz(not, 200) }, ctx);
}
async function iadeUygula(env, req, kul, t, x, karar, ctx) {
  const p = await posBul(env, t.odeme.pos), S = saglayici(t.odeme.saglayici);
  if (!p || !S) return { hata: 'Tahsilatın POS hesabı bulunamadı.' };
  const a = await posKimlik(env, p);
  let r; try { r = x.tur === 'iptal' ? await S.iptal(a, { islemNo: t.odeme.islemNo, tutar: x.tutar, ref: t.odeme.ref }) : await S.iade(a, { islemNo: t.odeme.islemNo, tutar: x.tutar, ref: t.odeme.ref }); } catch (e) { r = { ok: false, belirsiz: true, mesaj: kartsiz(e.message, 150) }; }
  x.karar = karar; x.sonuc = { t: new Date().toISOString(), ok: !!r.ok, kod: r.kod || null, mesaj: r.mesaj || '', ref: r.ref || r.onay || null };
  const ad = x.tur === 'iptal' ? 'İptal' : 'İade';
  if (r.ok) {
    x.durum = 'tamam'; t.iade_toplam = yuvarla((t.iade_toplam || 0) + x.tutar);
    t.durum = x.tur === 'iptal' ? 'iptal' : tutarEsit(t.iade_toplam, t.cekilen) ? 'iade' : 'kismi_iade';
    log(t, kul.ad, ad + ' yapıldı', tl(x.tutar) + (karar ? ' · onaylayan ' + karar.ad : '') + ' · ' + x.sebep);
  } else { x.durum = r.belirsiz ? 'belirsiz' : 'basarisiz'; log(t, kul.ad, ad + ' yapılamadı', (r.kod ? r.kod + ' · ' : '') + (r.mesaj || '')); }
  await kaydetBildir(env, ctx, t);
  await denetim(env, req, kul, x.tur === 'iptal' ? 'iptal' : 'iade', { tahsilat: t.id, no: t.no, tutar: x.tutar, ok: !!r.ok, onaylayan: karar ? karar.id : null, talep_eden: x.talep.id });
  return r.ok ? { ok: true, mesaj: ad + ' bankaya iletildi ve onaylandı.' } : { hata: ad + ' yapılamadı: ' + (r.mesaj || 'bilinmeyen hata') };
}

// Bankadan durumu yeniden sorgula (kontrol / 3D'de kalan işlemler)
export async function yenidenSorgula(env, ctx, req, kul, t) {
  const d = t.denemeler.slice().reverse().find((x) => ['3d', 'kontrol', 'basladi'].includes(x.durum)) || t.denemeler[t.denemeler.length - 1]; if (!d) return { hata: 'Bu tahsilatta ödeme denemesi yok.' };
  const p = await posBul(env, d.pos), S = saglayici(d.saglayici), a = await posKimlik(env, p);
  const s = await S.sorgu(a, d.islemNo);
  if (s.ok && tutarEsit(s.tutar, d.tutar) && !['odendi', 'iade', 'kismi_iade', 'iptal'].includes(t.durum)) { await sonucUygula(env, ctx, req, t, d, { durum: 'odendi', onay: s.onay, ref: s.ref, kart: s.kart, taksit: s.taksit, dogrulama: 'elle sorgu · ' + kul.ad }, 'Bankadan sorgu'); return { ok: true, mesaj: 'Ödeme bankada bulundu; tahsilat “Ödendi” yapıldı.' }; }
  log(t, kul.ad, 'Bankadan sorgulandı', s.ok ? 'Ödeme bulundu (' + tl(s.tutar) + ')' : s.mesaj || 'bulunamadı'); await tahsilatKaydet(env, t);
  return { ok: true, mesaj: s.ok ? 'Bankada onaylı ödeme var (' + tl(s.tutar) + ').' : 'Bankada onaylı ödeme yok: ' + (s.mesaj || '') };
}

// Müşteri bekleme ekranındayken (3D'den döndü, kesin sonuç gelmedi) bankaya kendimiz sorarız; bildirim gelmese de ödeme sonuçlanır.
// En sık 12 sn'de bir; 15 dk içinde bankada onaylı ödeme çıkmazsa deneme başarısız sayılır (geç gelen onay bildirimi yine işlenir).
export async function bekleyenSorgula(env, ctx, req, t) {
  if (!t || t.durum !== '3d') return;
  const d = t.denemeler.slice().reverse().find((x) => x.durum === '3d'); if (!d) return;
  const S = saglayici(d.saglayici); if (!S || !S.sorgu) return;
  const simdi = Date.now(); if (d.son_sorgu && simdi - Date.parse(d.son_sorgu) < 12000) return;
  d.son_sorgu = new Date(simdi).toISOString(); await tahsilatKaydet(env, t);
  let s; try { s = await S.sorgu(await posKimlik(env, await posBul(env, d.pos)), d.islemNo); } catch (e) { return; }
  if (s && s.ok && tutarEsit(s.tutar, d.tutar)) return sonucUygula(env, ctx, req, t, d, { durum: 'odendi', onay: s.onay, ref: s.ref || d.islemNo, kart: s.kart, taksit: s.taksit, dogrulama: S.ad + ' durum sorgusu' }, S.ad + ' sorgusu');
  if (s && s.ok) return sonucUygula(env, ctx, req, t, d, { durum: 'kontrol', mesaj: 'Bankadaki tutar farklı (' + tl(s.tutar) + ')' }, S.ad + ' sorgusu');
  if (s && s.mesaj && d.sorgu_yanit !== s.mesaj) { d.sorgu_yanit = kartsiz(s.mesaj, 160); await tahsilatKaydet(env, t); }
  if (s && !s.ag && simdi - Date.parse(d.t) > 15 * 60000) return sonucUygula(env, ctx, req, t, d, { durum: 'red', mesaj: 'Bankadan onay gelmedi; kartınızdan çekim yapılmadı.' + (s.mesaj ? ' (' + kartsiz(s.mesaj, 80) + ')' : '') }, S.ad + ' sorgusu');
}

// Tahsilat oluşturma kurallarını uygular (kullanıcı özelinde POS, marka, taksit, limit)
export async function kuralDenetle(env, kul, v) {
  const { posIzinli, markaIzinli } = await import('./yetki.js');
  if (!posIzinli(kul, v.pos)) return 'Bu POS ile tahsilat yetkiniz yok.';
  if (!markaIzinli(kul, v.marka)) return 'Bu marka adına tahsilat yetkiniz yok.';
  if ((+v.taksit_en_cok || 1) > enCokTaksit(kul)) return 'Taksit yetkiniz en çok ' + enCokTaksit(kul) + (enCokTaksit(kul) > 1 ? ' taksit.' : ' (tek çekim).');
  const L = kul.limit || {};
  if (+L.islem > 0 && v.tutar > +L.islem) return 'Tek işlem limitiniz ' + tl(L.islem) + '.';
  if (+L.gunluk > 0 && (await gunlukToplam(env, kul.id)) + v.tutar > +L.gunluk) return 'Günlük tahsilat limitiniz (' + tl(L.gunluk) + ') aşılıyor.';
  return null;
}
export { esitMi };
