// Uygulamalar › Kiralama ve teklif (KV "app:kiralama"). Fiyat ve sepet yerine teklif toplayan işletmeler için: makine, araç, ekipman kiralama.
// İş Makinesi Kiralama teması (tema havuzu 'platform') bu uygulamayı gerektirir; tema etkinleşince uygulama da açılır (tema-havuz.js › gerekli).
// Ziyaretçi: GET /api/talep (form ayarı), POST /api/talep (yalnız uygulama açıkken; aynı köken, IP ağı başına saatlik sınır, bal küpü alanı, girdi temizliği)
// Panel:     GET|PUT /apps/rental (ayarlar), GET /rental-requests (liste + sayılar), GET|PATCH|DELETE /rental-requests/<id> { durum, panel_not }
//            POST /rental-requests/<id>/payments { tutar, aciklama } → kartla ödeme linki (Özel tahsilat altyapısı; ref 'kiralama-<id>'),
//            POST /rental-requests/<id>/payments/<tahsilat no>/cancel → bekleyen linki kapatır. Link e-posta/SMS ile /collections/<no>/send üzerinden gönderilir.
//            Ödeme sağlayıcısı kodu (pos.js, odeme/) değişmez; yalnız dışa açık işlevleri çağrılır.
// KV:        "app:kiralama" { aktif, kurulu, ozellik:{ teklif_modu, bildir, whatsapp }, sureler:{ gunluk:true… }, alanlar:{ firma:'istege'|'zorunlu'|'gizli', … },
//                             bildirim_eposta, bildirim_tel, whatsapp, dugme }
//            "talep:<id>" = kayıt, "talep-i:<ters zaman>:<id>" = dizin (dizin.js; en yeni önce), "talep-ip:<ağ>" = hız sınırı sayacı (1 saat)
// Uygulama kapatılınca ya da tema değişince kayıtlar silinmez; yalnız form ve panel menüsü kapanır.
import { guvenliMetin } from './temizlik.js';
import { ipAgi } from './canli.js';
import { dizinEkle, dizinIdler, dizinSil } from './dizin.js';
import { epostaOlay } from './eposta.js';
import { smsGonder } from './sms.js';
import { tahsilatDurum, tahsilatKapat } from './pos.js';
import { kartHerhangiAcik, tahsilatOlusturHerhangi } from './odeme/akis.js';

const KD = 'talep-i:', K = (id) => 'talep:' + id;
export const SURE = { gunluk: 'Günlük', haftalik: 'Haftalık', aylik: 'Aylık', proje: 'Proje bazlı' };
export const OPERATOR = { operatorlu: 'Operatörlü', operatorsuz: 'Operatörsüz' };
export const DURUM = { yeni: 'Yeni', arandi: 'Arandı', teklif: 'Teklif verildi', kazanildi: 'Kazanıldı', kaybedildi: 'Kaybedildi' };
export const ALANLAR = { firma: 'Firma', eposta: 'E-posta', baslangic: 'Başlangıç tarihi', il: 'İl (teslim yeri)', ilce: 'İlçe', operator: 'Operatör / sürücü tercihi', not: 'Not' };
const KURAL = ['zorunlu', 'istege', 'gizli'];
const EPOSTA = /^[^@\s<>"']{1,64}@[^@\s<>"']+\.[a-z]{2,}$/i;
const SINIR = 5; // IP ağı başına saatte en çok talep
const gun = (d = 0) => new Date(Date.now() + 3 * 3600e3 + d * 86400e3).toISOString().slice(0, 10); // Türkiye günü

// ---------- uygulama tanımı (Ayarlar › Uygulamalar) ----------
export const KIRALAMA_TANIM = {
  key: 'kiralama', ad: 'Kiralama ve teklif', kisa: 'Fiyat ve sepet yerine teklif isteyin: kiralama süresi, tarih ve teslim yeriyle gelen talepleri panelden takip edin.',
  faydalar: ['Makine, araç ya da ekipman kiralayan işletmeler için talep formu', 'Günlük, haftalık, aylık ve proje bazlı süre seçenekleri', 'Talepleri durumla izleyin: yeni, arandı, teklif verildi, kazanıldı, kaybedildi', 'Yeni talepte e-posta ve isteğe bağlı SMS bildirimi'],
  ozellikler: [
    { k: 'teklif_modu', ad: 'Ürün sayfalarında “Teklif Al”', aciklama: 'Ürün sayfalarında fiyat ve sepete ekle düğmeleri gizlenir; yerine “Teklif Al” düğmesi ve teklif formu çıkar. İş Makinesi Kiralama temasında zaten fiyat yoktur.', varsayilan: false },
    { k: 'bildir', ad: 'Yeni talep bildirimi', aciklama: 'Yeni talep geldiğinde bildirim e-posta adresine (ve girdiyseniz SMS numarasına) haber verilir.' },
    { k: 'whatsapp', ad: 'WhatsApp bağlantısı', aciklama: 'Teklif formunun yanında WhatsApp bağlantısı görünür (numara uygulama ayarlarında).' }],
  menu: { v: 'kiralama-talepleri', ad: 'Teklif talepleri', grup: 'Siparişler' }, ayar: 'kiralama-talepleri', renk: '#b45309',
  ikon: '<path d="M4 4h12l4 4v12H4z"/><path d="M8 10h8M8 14h8M8 18h5"/>',
};
export const KVAR = { aktif: false, ozellik: { teklif_modu: false, bildir: true, whatsapp: true }, sureler: { gunluk: true, haftalik: true, aylik: true, proje: true },
  alanlar: { firma: 'istege', eposta: 'istege', baslangic: 'istege', il: 'zorunlu', ilce: 'istege', operator: 'istege', not: 'istege' }, bildirim_eposta: '', bildirim_tel: '', whatsapp: '', dugme: 'Teklif Al' };
let AC = null, AT = 0;
export async function kiralamaAyar(env, taze) {
  if (!taze && AC && AC.env === env && Date.now() - AT < 30e3) return AC.v;
  let v = {}; try { v = (await env.SIPARIS.get('app:kiralama', 'json')) || {}; } catch (e) {}
  const r = { ...KVAR, ...v, ozellik: { ...KVAR.ozellik, ...(v.ozellik || {}) }, sureler: { ...KVAR.sureler, ...(v.sureler || {}) }, alanlar: { ...KVAR.alanlar, ...(v.alanlar || {}) } };
  r.acik = !!r.aktif && !r.kaldirildi;
  AC = { env, v: r }; AT = Date.now(); return r;
}
const telTemiz = (x) => guvenliMetin(x, 20).replace(/[^\d+ ]/g, '').trim();
async function ayarYaz(env, b) {
  let d = {}; try { d = (await env.SIPARIS.get('app:kiralama', 'json')) || {}; } catch (e) {}
  const A = await kiralamaAyar(env, true), y = {};
  if (b.sureler && typeof b.sureler === 'object') { y.sureler = {}; for (const k of Object.keys(SURE)) y.sureler[k] = b.sureler[k] !== undefined ? !!b.sureler[k] : A.sureler[k]; }
  if (b.alanlar && typeof b.alanlar === 'object') { y.alanlar = {}; for (const k of Object.keys(ALANLAR)) y.alanlar[k] = KURAL.includes(b.alanlar[k]) ? b.alanlar[k] : A.alanlar[k]; }
  if (b.bildirim_eposta !== undefined) { const e = guvenliMetin(b.bildirim_eposta, 160).toLowerCase(); if (e && !EPOSTA.test(e)) return { hata: 'Bildirim e-posta adresini kontrol edin.' }; y.bildirim_eposta = e; }
  for (const k of ['bildirim_tel', 'whatsapp']) if (b[k] !== undefined) { const t = telTemiz(b[k]), n = t.replace(/\D/g, '').length; if (t && (n < 10 || n > 13)) return { hata: (k === 'whatsapp' ? 'WhatsApp' : 'SMS bildirim') + ' numarasını kontrol edin.' }; y[k] = t; }
  if (b.dugme !== undefined) y.dugme = guvenliMetin(b.dugme, 30) || KVAR.dugme;
  await env.SIPARIS.put('app:kiralama', JSON.stringify({ ...d, ...y })); AC = null;
  return { ayar: await kiralamaAyar(env, true) };
}
// Herkese açık form ayarı (GET /api/talep): yalnız formu çizmek için gerekenler; bildirim adresleri verilmez
export async function talepFormAyar(env) {
  const A = await kiralamaAyar(env); if (!A.acik) return { aktif: false };
  const wa = A.ozellik.whatsapp !== false && A.whatsapp ? A.whatsapp.replace(/\D/g, '').replace(/^0/, '90') : '';
  return { aktif: true, sureler: Object.keys(SURE).filter((k) => A.sureler[k]).map((k) => [k, SURE[k]]), alanlar: A.alanlar, whatsapp: wa, dugme: A.dugme || KVAR.dugme };
}

// Aynı köken: tarayıcı Origin ya da Sec-Fetch-Site gönderiyorsa sitenin kendisi olmalı
export function ayniKoken(req) {
  const o = req.headers.get('origin'), sfs = req.headers.get('sec-fetch-site');
  if (sfs && !['same-origin', 'none'].includes(sfs)) return false;
  if (!o) return true; try { return new URL(o).host === new URL(req.url).host; } catch (e) { return false; }
}

// Ziyaretçi girdisi → temiz kayıt (hata varsa { hata }). opt.makine: { ad, kat } | null (sunucuda bulunan ürün), opt.grup: grup adı | null; A: uygulama ayarı
export function talepTemizle(v, opt = {}, A = KVAR) {
  if (!v || typeof v !== 'object') return { hata: 'Biçim hatası.' };
  const L = A.alanlar || KVAR.alanlar, S = A.sureler || KVAR.sureler, gizli = (k) => L[k] === 'gizli', zorunlu = (k) => L[k] === 'zorunlu';
  const m = {
    ad: guvenliMetin(v.ad, 80), tel: telTemiz(v.tel),
    firma: gizli('firma') ? '' : guvenliMetin(v.firma, 120), eposta: gizli('eposta') ? '' : guvenliMetin(v.eposta, 160).toLowerCase(),
    il: gizli('il') ? '' : guvenliMetin(v.il, 40), ilce: gizli('ilce') ? '' : guvenliMetin(v.ilce, 60), not: gizli('not') ? '' : guvenliMetin(v.not, 2000, true),
    sure: Object.hasOwn(SURE, v.sure) && S[v.sure] ? v.sure : '', operator: !gizli('operator') && Object.hasOwn(OPERATOR, v.operator) ? v.operator : '',
    baslangic: '', makine: '', makine_ad: '', kategori: '', sayfa: '',
  };
  if (m.ad.length < 2) return { hata: 'Adınızı ve soyadınızı yazın.' };
  const rakam = m.tel.replace(/\D/g, '');
  if (rakam.length < 10 || rakam.length > 13) return { hata: 'Telefon numaranızı yazın (ör. 0532 000 00 00).' };
  if (m.eposta && !EPOSTA.test(m.eposta)) return { hata: 'E-posta adresini kontrol edin' + (zorunlu('eposta') ? '.' : ' ya da boş bırakın.') };
  if (!m.sure && Object.keys(SURE).some((k) => S[k])) return { hata: 'Kiralama süresini seçin.' };
  for (const [k, h] of [['firma', 'Firma adını yazın.'], ['eposta', 'E-posta adresinizi yazın.'], ['il', 'Teslim yerinin bulunduğu ili yazın.'], ['ilce', 'İlçeyi yazın.'], ['not', 'Kısaca işinizi anlatın.'], ['operator', 'Operatör / sürücü tercihini seçin.']])
    if (zorunlu(k) && (k === 'il' ? m.il.length < 2 : !m[k])) return { hata: h };
  if (v.kvkk !== true) return { hata: 'Devam etmek için aydınlatma metni onayını işaretleyin.' };
  // makine: "m:<slug>" (ürün/model) ya da "k:<grup>"; ad sunucudaki veriden yazılır (istemcinin gönderdiği ada güvenilmez)
  const mk = String(v.makine || '').match(/^([mk]):([a-z0-9-]{2,120})$/);
  if (mk && mk[1] === 'm' && opt.makine) { m.makine = mk[2]; m.makine_ad = guvenliMetin(opt.makine.ad, 160); m.kategori = guvenliMetin(opt.makine.kat, 120); }
  if (mk && mk[1] === 'k' && opt.grup) { m.kategori = mk[2]; m.makine_ad = guvenliMetin(opt.grup, 120) + ' (model fark etmez)'; }
  if (!m.makine_ad) return { hata: 'Ürünü ya da ürün grubunu seçin.' };
  const b = String(v.baslangic || '');
  if (b && !gizli('baslangic')) { if (!/^\d{4}-\d{2}-\d{2}$/.test(b) || isNaN(Date.parse(b)) || b < gun(-1) || b > gun(730)) return { hata: 'Başlangıç tarihini kontrol edin.' }; m.baslangic = b; }
  if (zorunlu('baslangic') && !m.baslangic) return { hata: 'Başlangıç tarihini seçin.' };
  if (typeof v.sayfa === 'string' && /^\/[\w\-/]{0,160}$/.test(v.sayfa)) m.sayfa = v.sayfa;
  return { m };
}

// POST /api/talep. opt.makineBul(slug) → { ad, kat } | null (eşzamansız olabilir), opt.grupBul(slug) → ad | null
export async function talepKaydet(req, env, j, ctx, opt = {}) {
  if (!env || !env.SIPARIS) return j({ hata: 'kayıt alanı yok' }, 503);
  const A = await kiralamaAyar(env);
  if (req.method === 'GET' || req.method === 'HEAD') return j(await talepFormAyar(env));
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  if (!A.acik) return j({ hata: 'Teklif formu bu sitede kapalı.' }, 404);
  if (!ayniKoken(req)) return j({ hata: 'yetkisiz istek' }, 403);
  if (!/application\/json/i.test(req.headers.get('content-type') || '')) return j({ hata: 'biçim' }, 415);
  let v; try { v = JSON.parse((await req.text()).slice(0, 10000)); } catch (e) { return j({ hata: 'Biçim hatası.' }, 400); }
  if (v && typeof v.web === 'string' && v.web.trim()) return j({ ok: true, no: 'T' + Date.now().toString(36).toUpperCase() }); // bal küpü: botlara başarılı görünür, kaydedilmez
  const mk = String((v && v.makine) || '').match(/^([mk]):([a-z0-9-]{2,120})$/);
  const ek = { makine: mk && mk[1] === 'm' && opt.makineBul ? await opt.makineBul(mk[2]) : null, grup: mk && mk[1] === 'k' && opt.grupBul ? await opt.grupBul(mk[2]) : null };
  const r = talepTemizle(v, ek, A); if (r.hata) return j({ hata: r.hata }, 422);
  const ag = ipAgi(req), sk = 'talep-ip:' + ag, n = +(await env.SIPARIS.get(sk)) || 0;
  if (n >= SINIR) return j({ hata: 'Kısa sürede çok fazla talep gönderildi; lütfen biraz sonra tekrar deneyin ya da bizi arayın.' }, 429);
  await env.SIPARIS.put(sk, String(n + 1), { expirationTtl: 3600 });
  const t = new Date().toISOString(), id = t.replace(/\D/g, '').slice(2, 12) + Array.from(crypto.getRandomValues(new Uint8Array(3)), (x) => x.toString(16).padStart(2, '0')).join('');
  const no = 'T-' + id.slice(0, 6) + '-' + id.slice(-6).toUpperCase();
  const kayit = { id, no, t, durum: 'yeni', ...r.m, ip_ag: ag, kvkk: { t, metin: 'KVKK aydınlatma metni onaylandı (teklif formu)' }, gecmis: [] };
  await env.SIPARIS.put(K(id), JSON.stringify(kayit));
  await dizinEkle(env, KD, id, t);
  if (A.ozellik.bildir !== false) {
    const is = Promise.all([epostaOlay(env, 'kiralama_talep', { ...kayit, _kime: A.bildirim_eposta || '' }),
      A.bildirim_tel ? smsGonder(env, A.bildirim_tel, 'Yeni teklif talebi ' + no + ': ' + kayit.makine_ad + ' / ' + kayit.ad + ' ' + kayit.tel, 'kiralama').catch(() => null) : null]);
    if (ctx && ctx.waitUntil) ctx.waitUntil(is); else await is;
  }
  return j({ ok: true, no });
}

// ---------- panel ----------
const ODURUM = { bekliyor: 'Ödeme bekleniyor', odendi: 'Ödendi', kontrol: 'Kontrol ediliyor', iptal: 'Link kapatıldı', basarisiz: 'Başarısız' };
export const tutarOku = (v) => { if (typeof v === 'number') return Math.round(v * 100) / 100; const t = String(v ?? '').trim().replace(/\s|TL|₺/gi, ''); const n = /,/.test(t) || /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t; return /^\d+(\.\d{1,2})?$/.test(n) ? Math.round(parseFloat(n) * 100) / 100 : NaN; };
// Talep kaydındaki ödeme linkleri + güncel durum (tahsilat kaydı bu talebe ve tutara ait değilse durum verilmez)
async function odemeler(env, x) {
  const L = x.odemeler || []; if (!L.length) return [];
  return Promise.all(L.map(async (o) => { let d = null; try { d = await tahsilatDurum(env, o.id, { ref: 'kiralama-' + x.id, tutar: o.tutar }); } catch (e) {} return { ...o, durum: d || 'bilinmiyor', durum_ad: ODURUM[d] || 'Bilinmiyor' }; }));
}
const disa = (x) => ({ ...x, sure_ad: SURE[x.sure] || '', operator_ad: OPERATOR[x.operator] || '', durum_ad: DURUM[x.durum] || (x.durum === 'kapandi' ? 'Kaybedildi' : x.durum) });
export async function talepPanel(req, env, p, j, opt = {}) {
  if (p === '/apps/rental') {
    if (req.method === 'GET') return j({ data: { ayar: await kiralamaAyar(env, true), sureler: SURE, alanlar: ALANLAR } });
    if (req.method === 'PUT') { let b = {}; try { b = await req.json(); } catch (e) {} const r = await ayarYaz(env, b || {}); return r.hata ? j({ hata: r.hata }, 422) : j({ data: { ayar: r.ayar, sureler: SURE, alanlar: ALANLAR } }); }
    return j({ hata: 'yöntem' }, 405);
  }
  if (!/^\/rental-requests(\/|$)/.test(p)) return null;
  if (p === '/rental-requests' && req.method === 'GET') {
    const ids = await dizinIdler(env, KD, 500);
    const L = (await Promise.all(ids.map((id) => env.SIPARIS.get(K(id), 'json')))).filter(Boolean).map(disa);
    const say = {}; for (const x of L) say[x.durum] = (say[x.durum] || 0) + 1;
    return j({ data: { talepler: L, sayilar: say, durumlar: DURUM, aktif: (await kiralamaAyar(env, true)).acik } });
  }
  const m = p.match(/^\/rental-requests\/([0-9a-f]{10,20})(?:\/payments(?:\/(\d{3,9})\/(cancel))?)?$/); if (!m) return j({ hata: 'bilinmeyen işlem' }, 404);
  const x = await env.SIPARIS.get(K(m[1]), 'json'); if (!x) return j({ hata: 'Talep bulunamadı.' }, 404);
  const tam = async (y) => ({ ...disa(y), odemeler: await odemeler(env, y), kart: await kartHerhangiAcik(env).catch(() => false) });
  const kim = guvenliMetin(opt.kim, 60) || 'Panel';
  if (p.endsWith('/payments')) {
    if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
    let b = {}; try { b = await req.json(); } catch (e) {}
    const tutar = tutarOku(b.tutar); if (!(tutar >= 1 && tutar <= 1000000)) return j({ hata: 'Tutarı yazın (1 TL ile 1.000.000 TL arası).' }, 422);
    if ((x.odemeler || []).length >= 20) return j({ hata: 'Bu talep için en çok 20 ödeme linki oluşturulabilir.' }, 409);
    if (!(await kartHerhangiAcik(env))) return j({ hata: 'Kartla ödeme kapalı; önce Ayarlar › Ödeme’den sanal POS’u açın.' }, 409);
    const ac = guvenliMetin(b.aciklama, 200) || ('Kiralama ' + x.no + (x.makine_ad ? ' · ' + x.makine_ad : ''));
    let r; try { r = await tahsilatOlusturHerhangi(env, { tutar, aciklama: ac, ad: x.firma ? x.ad + ' (' + x.firma + ')' : x.ad, eposta: x.eposta || '', tel: x.tel || '', ref: 'kiralama-' + x.id }, new URL(req.url).origin); } catch (e) { r = { hata: 'Ödeme linki oluşturulamadı: ' + guvenliMetin(e && e.message, 160) }; }
    if (!r || r.hata) return j({ hata: (r && r.hata) || 'Ödeme linki oluşturulamadı.' }, 409);
    const t = new Date().toISOString();
    x.odemeler = [...(x.odemeler || []), { id: r.id, url: r.url, tutar, aciklama: ac, t, kim }];
    x.gecmis = [{ t, m: 'Ödeme linki oluşturuldu: ' + tutar.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL (tahsilat #' + r.id + ')', kim }, ...(x.gecmis || [])].slice(0, 50);
    x.guncelleme = t; await env.SIPARIS.put(K(x.id), JSON.stringify(x));
    return j({ data: await tam(x) }, 201);
  }
  if (m[3] === 'cancel') {
    if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
    const o = (x.odemeler || []).find((z) => String(z.id) === m[2]); if (!o) return j({ hata: 'Bu talebe ait ödeme linki bulunamadı.' }, 404);
    if (!(await tahsilatKapat(env, o.id, 'Kiralama talebi ' + x.no + ' panelinden kapatıldı'))) return j({ hata: 'Link ödeme beklemiyor; kapatılamadı.' }, 409);
    const t = new Date().toISOString(); x.gecmis = [{ t, m: 'Ödeme linki kapatıldı (tahsilat #' + o.id + ')', kim }, ...(x.gecmis || [])].slice(0, 50);
    x.guncelleme = t; await env.SIPARIS.put(K(x.id), JSON.stringify(x));
    return j({ data: await tam(x) });
  }
  if (req.method === 'GET') return j({ data: await tam(x) });
  if (req.method === 'PATCH') {
    let b = {}; try { b = await req.json(); } catch (e) {}
    const t = new Date().toISOString();
    if (b.durum !== undefined) { if (!Object.hasOwn(DURUM, b.durum)) return j({ hata: 'Geçersiz durum.' }, 422); if (b.durum !== x.durum) { x.gecmis = [{ t, m: 'Durum: ' + DURUM[b.durum], kim }, ...(x.gecmis || [])].slice(0, 50); x.durum = b.durum; } }
    if (b.panel_not !== undefined) { const n = guvenliMetin(b.panel_not, 2000, true); if (n !== (x.panel_not || '')) { x.panel_not = n; x.gecmis = [{ t, m: 'Not güncellendi', kim }, ...(x.gecmis || [])].slice(0, 50); } }
    x.guncelleme = t; await env.SIPARIS.put(K(x.id), JSON.stringify(x));
    return j({ data: await tam(x) });
  }
  if (req.method === 'DELETE') { if (!opt.ana) return j({ hata: 'Talep silmek için yönetici yetkisi gerekir.' }, 403); await env.SIPARIS.delete(K(x.id)); await dizinSil(env, KD, x.id); return j({ data: { silindi: true } }); }
  return j({ hata: 'yöntem' }, 405);
}

// ---------- mağaza tarafı: ürün sayfalarında "Teklif Al" (uygulama açık ve özelliği açıkken /kiralama.js) ----------
// Tema bağımsız: bilinen satın alma kutusu öğelerini (fiyat, adet, sepete ekle, hemen al, yapışkan alt çubuk) gizler, yerine teklif formu koyar.
// Ürün adı ve grubu sunucuda katalogdan bulunur; formdan gelen ada güvenilmez.
export const KIRALAMA_JS = String.raw`(function(){
var d=document,es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(z){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]})};
if(d.querySelector('form[data-pl]'))return;
var yol=decodeURIComponent(location.pathname).replace(/^\/+|\/+$/g,''),q=new URLSearchParams(location.search),slug=String(q.get('u')||yol).split('|')[0];
if(!/^[a-z0-9-]{2,120}$/.test(slug))return;
var h1=d.querySelector('main h1, h1');if(!h1)return;
var st=d.createElement('style');st.textContent='html.klMod .buy .price,html.klMod .buy .row,html.klMod .buy .row2,html.klMod .buy .ship,html.klMod .buy .stock,html.klMod .buy .upsell,html.klMod .stickybuy,html.klMod [data-kl-gizle]{display:none!important}'
+'.klK{border:1px solid #d8dee8;border-radius:14px;padding:18px;margin:16px 0;background:#fff;color:#14213d;font:inherit}.klK h2{margin:0 0 6px;font-size:20px}.klK p{margin:0 0 12px;color:#4a5568;font-size:14.5px}.klK .klB{display:flex;gap:10px;flex-wrap:wrap}'
+'.klBtn{display:inline-flex;align-items:center;justify-content:center;min-height:46px;padding:0 20px;border-radius:10px;border:0;background:#14213d;color:#fff;font-family:inherit;font-weight:700;font-size:16px;line-height:1;cursor:pointer;text-decoration:none}.klBtn.w{background:#1a7f43}'
+'.klF{display:grid;gap:10px;margin-top:14px}.klF[hidden]{display:none}.klF label{display:grid;gap:4px;font-size:14px;font-weight:600}.klF input,.klF select,.klF textarea{font:inherit;font-weight:400;padding:10px 12px;border:1px solid #c5cdd9;border-radius:8px;width:100%;box-sizing:border-box;min-height:44px}'
+'.klF .klO{display:flex;gap:8px;align-items:flex-start;font-weight:400}.klF .klO input{width:auto;min-height:0;margin-top:3px}.klF .klM{font-size:14px;margin:0}.klF .klM.h{color:#b42318}.klF .klGiz{position:absolute;left:-9999px}.klOk{font-weight:700;color:#1d6b34;margin:12px 0 0}';
d.head.appendChild(st);
fetch('/api/talep',{headers:{Accept:'application/json'}}).then(function(r){return r.json()}).then(function(A){if(!A||!A.aktif)return;
d.documentElement.classList.add('klMod');
// bilinen kutular dışındaki temalarda: metni "Sepete ekle / Hemen al / Satın al" olan düğmeler ve fiyat öğeleri
[].forEach.call(d.querySelectorAll('button,a.btn,a[class*=add],a[class*=sepet]'),function(b){if(/sepete ekle|hemen al|satın al/i.test(b.textContent||'')&&!b.closest('header,nav,footer,.klK'))b.setAttribute('data-kl-gizle','')});
[].forEach.call(d.querySelectorAll('main [class*=price],main [class*=fiyat],main [itemprop=price]'),function(x){if(!x.closest('.klK'))x.setAttribute('data-kl-gizle','')});
var L=A.alanlar||{},g=function(k){return L[k]==='gizli'},z=function(k){return L[k]==='zorunlu'?' required':''},y=function(k){return L[k]==='zorunlu'?' *':' <small>(isteğe bağlı)</small>'};
var ad=(h1.textContent||'').trim(),dg=es(A.dugme||'Teklif Al');
var f='<form class="klF" hidden novalidate><input type="hidden" name="makine" value="m:'+es(slug)+'">'
+'<label>Ad soyad *<input name="ad" required maxlength="80" autocomplete="name"></label>'
+'<label>Telefon *<input name="tel" required maxlength="20" inputmode="tel" autocomplete="tel"></label>'
+(g('eposta')?'':'<label>E-posta'+y('eposta')+'<input name="eposta" type="email" maxlength="160"'+z('eposta')+'></label>')
+(g('firma')?'':'<label>Firma'+y('firma')+'<input name="firma" maxlength="120"'+z('firma')+'></label>')
+((A.sureler||[]).length?'<label>Kiralama süresi *<select name="sure" required><option value="">Seçin</option>'+A.sureler.map(function(s){return'<option value="'+es(s[0])+'">'+es(s[1])+'</option>'}).join('')+'</select></label>':'')
+(g('baslangic')?'':'<label>Başlangıç tarihi'+y('baslangic')+'<input name="baslangic" type="date"'+z('baslangic')+'></label>')
+(g('il')?'':'<label>İl'+y('il')+'<input name="il" maxlength="40"'+z('il')+'></label>')
+(g('ilce')?'':'<label>İlçe'+y('ilce')+'<input name="ilce" maxlength="60"'+z('ilce')+'></label>')
+(g('operator')?'':'<label>Operatör / sürücü'+y('operator')+'<select name="operator"'+z('operator')+'><option value="">Fark etmez</option><option value="operatorlu">Operatörlü</option><option value="operatorsuz">Operatörsüz</option></select></label>')
+(g('not')?'':'<label>Not'+y('not')+'<textarea name="not" rows="3" maxlength="2000"'+z('not')+'></textarea></label>')
+'<label class="klGiz" aria-hidden="true">Web sitesi<input name="web" tabindex="-1" autocomplete="off"></label>'
+'<label class="klO"><input type="checkbox" name="kvkk" required><span>Teklif hazırlanması için bilgilerimin işlenmesini ve benimle iletişime geçilmesini kabul ediyorum.</span></label>'
+'<button class="klBtn" type="submit">'+dg+' isteğini gönder</button><p class="klM" role="status"></p></form>';
var k=d.createElement('section');k.className='klK';k.setAttribute('aria-label','Teklif');
k.innerHTML='<h2>Bu ürün için teklif alın</h2><p>Fiyat; süre, tarih ve teslim yerine göre teklifle bildirilir.</p><div class="klB"><button class="klBtn" type="button" data-ac>'+dg+'</button>'+(A.whatsapp?'<a class="klBtn w" target="_blank" rel="noopener" href="https://wa.me/'+es(A.whatsapp)+'?text='+encodeURIComponent(ad+' için teklif almak istiyorum.')+'">WhatsApp</a>':'')+'</div>'+f;
var buy=d.querySelector('.buy');if(buy)buy.insertBefore(k,buy.firstChild);else h1.parentNode.insertBefore(k,h1.nextSibling);
var F=k.querySelector('form');k.querySelector('[data-ac]').onclick=function(){F.hidden=false;F.ad.focus()};
F.onsubmit=function(e){e.preventDefault();var m=F.querySelector('.klM');m.className='klM h';
for(var i=0;i<F.elements.length;i++){var x=F.elements[i];if(x.required&&(x.type==='checkbox'?!x.checked:!String(x.value).trim())){m.textContent='Zorunlu alanları doldurun.';x.focus();return}}
var v={sayfa:location.pathname,kvkk:F.kvkk.checked};['makine','ad','tel','eposta','firma','sure','baslangic','il','ilce','operator','not','web'].forEach(function(n){if(F[n])v[n]=F[n].value});
var b=F.querySelector('button[type=submit]');b.disabled=true;m.className='klM';m.textContent='Gönderiliyor…';
fetch('/api/talep',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(v)}).then(function(r){return r.json()}).then(function(r){if(r&&r.ok){F.outerHTML='<p class="klOk" role="status">Talebiniz alındı. Talep no: '+es(r.no)+'. En kısa sürede size dönüş yapacağız.</p>'}else{b.disabled=false;m.className='klM h';m.textContent=(r&&r.hata)||'Gönderilemedi.'}})['catch'](function(){b.disabled=false;m.className='klM h';m.textContent='Bağlantı hatası, tekrar deneyin.'})};
})['catch'](function(){});
})();`;
