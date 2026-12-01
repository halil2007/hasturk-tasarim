// Ödeme sayfası ve müşteri ayarları (Ayarlar › Ödeme sayfası ve müşteri). KV "odeme-ayar".
// Varsayılanlar mevcut davranışı aynen korur: ayar kaydedilmeden hiçbir şey değişmez.
//   tckn: 'gizle' | 'istege' (varsayılan; boşsa 11111111111) | 'zorunlu'
//   tel: 'istege' | 'zorunlu' (varsayılan)  — iletişim telefonu; teslimat alıcı telefonu (kargo) her zaman zorunlu
//   posta: 'gizle' | 'istege' (varsayılan; bugünkü gibi isteğe bağlı) | 'zorunlu'
//   adres: { aktif, min, max, emoji, yasak }  — açık adres karakter kuralları
//   kupon: { goster, gorunum: 'acik' | 'standart' }, hediye: { goster, ucret, not }, not_alani, kurumsal, fatura_adresi
//   hizli_uyelik (sipariş sonrası hesap oluştur), eposta_dogrulama (girişte doğrulama şartı), iade_puan, sms_giris
//   uyeliksiz: true (varsayılan) — false ise sipariş için üye girişi şart (sunucu da reddeder)
//   sozlesme: 'onaysiz' (varsayılan; müşteri işaretler) | 'onayli' (kutu işaretli gelir)
import { cuzdanHareket } from './cuzdan.js';

const KEY = 'odeme-ayar';
export const VARS = {
  tckn: 'istege', tel: 'zorunlu', posta: 'istege',
  adres: { aktif: false, min: 10, max: 300, emoji: true, yasak: '' },
  kupon: { goster: true, gorunum: 'acik' },
  hediye: { goster: false, ucret: 0, not: true },
  not_alani: true, kurumsal: true, fatura_adresi: true,
  hizli_uyelik: true, eposta_dogrulama: false, iade_puan: false, sms_giris: true,
  uyeliksiz: true, sozlesme: 'onaysiz',
};
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
const birles = (v) => { const r = { ...VARS, ...(v || {}) }; for (const k of ['adres', 'kupon', 'hediye']) r[k] = { ...VARS[k], ...((v || {})[k] || {}) }; return r; };
let C = null, CT = 0;
export async function odemeAyar(env, taze) {
  if (!taze && C && Date.now() - CT < 30e3) return C;
  let v = null; try { v = env && env.SIPARIS ? await env.SIPARIS.get(KEY, 'json') : null; } catch (e) {}
  C = birles(v); CT = Date.now(); return C;
}
const sec = (x, L, d) => (L.includes(x) ? x : d);
const evet = (x, d) => (x === undefined ? d : !!x);
export function ayarTemizle(v, eski) {
  const E = birles(eski), a = v && typeof v === 'object' ? v : {}, Y = { ...E };
  Y.tckn = sec(a.tckn, ['gizle', 'istege', 'zorunlu'], E.tckn);
  Y.tel = sec(a.tel, ['istege', 'zorunlu'], E.tel);
  Y.posta = sec(a.posta, ['gizle', 'istege', 'zorunlu'], E.posta);
  const ad = a.adres || {}, min = Math.max(0, Math.min(200, parseInt(ad.min ?? E.adres.min, 10) || 0)), max = Math.max(20, Math.min(500, parseInt(ad.max ?? E.adres.max, 10) || 300));
  Y.adres = { aktif: evet(ad.aktif, E.adres.aktif), min: Math.min(min, max), max, emoji: evet(ad.emoji, E.adres.emoji), yasak: String(ad.yasak ?? E.adres.yasak).replace(/[\s\u0000-\u001f]/g, '').slice(0, 40) };
  const ku = a.kupon || {}; Y.kupon = { goster: evet(ku.goster, E.kupon.goster), gorunum: sec(ku.gorunum, ['acik', 'standart'], E.kupon.gorunum) };
  const hd = a.hediye || {}; Y.hediye = { goster: evet(hd.goster, E.hediye.goster), ucret: Math.max(0, Math.min(10000, yuv(String(hd.ucret ?? E.hediye.ucret).replace(',', '.')))), not: evet(hd.not, E.hediye.not) };
  for (const k of ['not_alani', 'kurumsal', 'fatura_adresi', 'hizli_uyelik', 'eposta_dogrulama', 'iade_puan', 'sms_giris', 'uyeliksiz']) Y[k] = evet(a[k], E[k]);
  Y.sozlesme = sec(a.sozlesme, ['onaysiz', 'onayli'], E.sozlesme);
  return Y;
}
// Ödeme sayfasına gönderilen hafif ayar (kişisel veri yok)
export function istemciAyar(A) { return { tckn: A.tckn, tel: A.tel, posta: A.posta, adres: A.adres, kupon: A.kupon, hediye: A.hediye, not_alani: A.not_alani, kurumsal: A.kurumsal, fatura_adresi: A.fatura_adresi, hizli_uyelik: A.hizli_uyelik, uyeliksiz: A.uyeliksiz, sozlesme: A.sozlesme }; }
export async function odemeKatman(env) { const A = await odemeAyar(env); return '<script>window.TE_ODEME=' + JSON.stringify(istemciAyar(A)).replace(/</g, '\\u003c') + '</script>'; }

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/u;
export function adresHata(A, s) {
  const R = A.adres || {}; if (!R.aktif) return null; const x = String(s || '').trim();
  if (R.min && x.length < R.min) return `Açık adres en az ${R.min} karakter olmalı.`;
  if (R.max && x.length > R.max) return `Açık adres en çok ${R.max} karakter olabilir.`;
  if (R.emoji && EMOJI.test(x)) return 'Açık adreste emoji kullanılamaz.';
  if (R.yasak) { const k = [...R.yasak].find((c) => x.includes(c)); if (k) return `Açık adreste “${k}” karakteri kullanılamaz.`; }
  return null;
}
// Sipariş doğrulama ve düzeltme: siparis-api.js siparisKaydet içinde, ilk kontrollerden ÖNCE çağrılır (v'yi yerinde düzeltir).
// uye: siparişi veren üyenin oturumu (uyeOturum) — üyeliksiz alışveriş kapalıysa gerekir.
// Dönüş: { hata, giris? } ya da { hediye: { ucret, not } | null }
export function odemeDogrula(A, v, uye) {
  if (!v || typeof v !== 'object') return { hata: 'biçim' };
  if (A.uyeliksiz === false && !uye) return { hata: 'Sipariş vermek için giriş yapın ya da üye olun.', giris: true };
  const m = (v.musteri = v.musteri && typeof v.musteri === 'object' ? v.musteri : {}), t = v.teslimat && typeof v.teslimat === 'object' ? v.teslimat : {};
  const rakam = (x) => String(x || '').replace(/\D/g, '');
  // İletişim telefonu isteğe bağlıysa ve boşsa teslimattaki alıcı telefonu kullanılır (kargo için o her zaman zorunlu)
  if (A.tel === 'istege' && rakam(m.tel).length < 10 && rakam(t.tel).length >= 10) m.tel = t.tel;
  const f = (v.fatura = v.fatura && typeof v.fatura === 'object' ? v.fatura : {});
  if (!A.kurumsal && f.tip === 'kurumsal') return { hata: 'Kurumsal fatura şu an alınmıyor; bireysel fatura seçin.' };
  if (f.tip !== 'kurumsal') {
    const tc = rakam(f.tckn);
    if (A.tckn === 'zorunlu' && (!/^\d{11}$/.test(tc) || tc === '11111111111')) return { hata: 'T.C. kimlik numaranızı 11 haneli olarak yazın.' };
    if (A.tckn === 'gizle') f.tckn = '11111111111';
  }
  if (A.posta === 'zorunlu') { for (const a of [t, (f.adres && typeof f.adres === 'object') ? f.adres : null].filter(Boolean)) if (!/^\d{5}$/.test(rakam(a.posta_kodu))) return { hata: 'Posta kodunu 5 haneli olarak yazın.' }; }
  if (A.posta === 'gizle') { t.posta_kodu = ''; if (f.adres && typeof f.adres === 'object') f.adres.posta_kodu = ''; }
  { const h = adresHata(A, t.adres) || (f.adres && typeof f.adres === 'object' && f.adres.adres ? adresHata(A, f.adres.adres) : null); if (h) return { hata: h }; }
  if (!A.not_alani) v.not = '';
  let hediye = null; const hp = v.hediye_paketi;
  if (A.hediye.goster && hp && hp.istendi) hediye = { ucret: yuv(A.hediye.ucret), not: A.hediye.not ? String(hp.not || '').replace(/[\u0000-\u0008<>]/g, '').trim().slice(0, 300) : '' };
  return { hediye };
}

// İade: mağaza puanı olarak (ayar açıkken panelde sipariş detayında). Toplam, sipariş tutarını aşamaz.
async function puanIade(env, no, tutar, aciklama) {
  const o = await env.SIPARIS.get('siparis:' + String(no).replace(/\D/g, ''), 'json'); if (!o) return { hata: 'Sipariş bulunamadı.', s: 404 };
  const e = String((o.musteri || {}).eposta || '').toLowerCase(); if (!e) return { hata: 'Siparişte e-posta yok; mağaza puanı müşterinin e-postasına tanımlanır.', s: 422 };
  const t = yuv(tutar), onceki = yuv((o.puan_iade || []).reduce((s, x) => s + (+x.tutar || 0), 0)), sinir = yuv((+o.toplam || 0) + (+o.puan_kullanilan || 0) - onceki);
  if (!(t > 0)) return { hata: 'Tutarı yazın.', s: 422 }; if (t > sinir + 0.009) return { hata: `En çok ${sinir.toLocaleString('tr-TR')} TL puan olarak iade edilebilir.`, s: 422 };
  const ref = 'iadepuan:' + o.no + ':' + Date.now().toString(36);
  await cuzdanHareket(env, e, t, 'Sipariş ' + o.no + ' iadesi (mağaza puanı)' + (aciklama ? ': ' + String(aciklama).slice(0, 120) : ''), ref);
  const simdi = new Date().toISOString(); o.puan_iade = [...(o.puan_iade || []), { t: simdi, tutar: t, ref }];
  o.gecmis = [...(o.gecmis || []), { t: simdi, m: `${t.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL mağaza puanı olarak iade edildi`, k: 'Panel' }]; o.guncelleme = simdi;
  await env.SIPARIS.put('siparis:' + o.no, JSON.stringify(o)); return { ok: true, tutar: t, kalan: yuv(sinir - t) };
}

// Panel: GET/PUT /settings/checkout, POST /settings/checkout/refund-credit { no, tutar, aciklama }
export async function odemeAyarApi(req, env, p, j) {
  if (p !== '/settings/checkout' && p !== '/settings/checkout/refund-credit') return null;
  if (p === '/settings/checkout' && req.method === 'GET') return j({ data: await odemeAyar(env, true) });
  let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  if (p === '/settings/checkout' && req.method === 'PUT') { const Y = ayarTemizle(v, await odemeAyar(env, true)); await env.SIPARIS.put(KEY, JSON.stringify(Y)); C = null; return j({ data: await odemeAyar(env, true) }); }
  if (p === '/settings/checkout/refund-credit' && req.method === 'POST') { if (!(await odemeAyar(env)).iade_puan) return j({ hata: 'Önce Ayarlar › Ödeme sayfası ve müşteri’de “İadeyi mağaza puanına yap”ı açın.' }, 409); const r = await puanIade(env, v.no, v.tutar, v.aciklama); return r.hata ? j({ hata: r.hata }, r.s) : j({ data: r }); }
  return j({ hata: 'yöntem' }, 405);
}
// Herkese açık: GET /api/odeme-ayar (ödeme sayfası; 60 sn önbellek)
export async function odemeAyarPublic(env) { return new Response(JSON.stringify(istemciAyar(await odemeAyar(env))), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' } }); }
