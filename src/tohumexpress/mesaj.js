// Mesaj şablonları (Ayarlar › Mesaj şablonları): müşteriye giden e-postaların konu, başlık ve giriş metni ile sipariş SMS metinleri
// panelden düzenlenir. KV "ayar:mesaj" { eposta: { tur: { konu, baslik, metin } }, sms: { olay: metin } }.
// Düzenlenen metin yalnız açılış bölümünün yerini alır; ürün tablosu, adres, havale bilgisi, düğmeler gibi değişken bölümler aynen kalır.
// Değişkenler: {ad} {ad_soyad} {siparis_no} {tutar} {magaza} {site} {telefon} {kargo_firma} {takip_no} {takip_link}
let BEL = null, BT = 0;
const SITE = 'tohumexpress.com', MAGAZA = 'Tohum Express';
export const EPOSTA_DUZENLENIR = ['musteri_siparis', 'musteri_kargo', 'musteri_teslim', 'musteri_iptal', 'havale_hatirlat', 'odeme_linki', 'tahsilat_linki', 'odeme_alindi', 'onsiparis_stok', 'hosgeldin', 'puan', 'kupon', 'dogrula', 'sifre'];
export async function mesajAyar(env, taze) { if (!taze && BEL && Date.now() - BT < 30e3) return BEL; let k = {}; try { k = (await env.SIPARIS.get('ayar:mesaj', 'json')) || {}; } catch (e) {} BEL = { eposta: k.eposta || {}, sms: k.sms || {} }; BT = Date.now(); return BEL; }
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tlS = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
// Veriden değişkenler (sipariş, üye ya da başka veri)
export function degiskenler(v, tel) {
  v = v || {}; const m = v.musteri || {}, kb = v.kargo_bilgi || {}, adS = String(m.ad || v.ad || '').trim();
  return { ad: adS.split(/\s+/)[0] || 'Değerli müşterimiz', ad_soyad: adS || 'Değerli müşterimiz', siparis_no: v.no != null ? String(v.no) : '', tutar: v.toplam != null ? tlS(v.toplam) : v.tutar != null ? tlS(v.tutar) : '', magaza: MAGAZA, site: SITE, telefon: tel || '', kargo_firma: kb.carrier || v.kargo || '', takip_no: kb.tracking_number || v.takip || '', takip_link: kb.tracking_url || v.url || '', degerlendirme_link: v.degerlendirme_link || '' };
}
export const doldur = (t, D) => String(t || '').replace(/\{(\w+)\}/g, (a, k) => (Object.hasOwn(D, k) ? D[k] : a));
// Varsayılan metnin açılışını çıkarır: { baslik, metin }
export function acilis(html) {
  const m = String(html || '').match(/<h1[^>]*>([\s\S]*?)<\/h1>\s*((?:<p[^>]*>(?:(?!<table|<div|<p)[\s\S])*?<\/p>\s*)*)/);
  if (!m) return { baslik: '', metin: '' };
  const duz = (h) => h.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
  return { baslik: duz(m[1]), metin: [...m[2].matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((x) => duz(x[1])).filter(Boolean).join('\n\n') };
}
// Özel şablonu işlenmiş e-postaya uygular
export function epostaUygula(s, oz, D) {
  if (!oz) return s; const r = { ...s };
  if (oz.konu) r.konu = doldur(oz.konu, D);
  if (oz.baslik || oz.metin) {
    const pp = String(oz.metin || '').split(/\n{2,}/).map((x) => x.trim()).filter(Boolean).map((x) => `<p style="margin:0 0 10px">${esc(doldur(x, D)).replace(/\n/g, '<br>')}</p>`).join('');
    r.html = r.html.replace(/<h1([^>]*)>([\s\S]*?)<\/h1>\s*((?:<p[^>]*>(?:(?!<table|<div|<p)[\s\S])*?<\/p>\s*)*)/, (a, at, b, p) => `<h1${at}>${oz.baslik ? esc(doldur(oz.baslik, D)) : b}</h1>\n${oz.metin ? pp : p}`);
  }
  return r;
}
