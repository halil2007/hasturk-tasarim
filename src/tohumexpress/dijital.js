// Dijital ürün: indirilebilir dosya, kod/lisans listesi ya da bağlantı/metin ile e-postayla teslim.
// KV:
//   "dijital-urun"            { <slug>: { tur:'dosya'|'kod'|'baglanti', dosyalar:[{id, ad, boyut, tip, aciklama}], baglanti, metin, sinir, gun, uyari, t } }
//   "dijital-dosya:<id>"      ikili dosya (ArrayBuffer), metadata { ad, tip, boyut, slug }
//   "dijital-kod:<slug>"      [kod, …] (teslim edilmemiş kodlar; teslimde baştan alınır)
//   "dijital-rez:<slug>"      ödemesi beklenen siparişlerde ayrılmış kod adedi
//   "dijital-tes:<token>"     { no, slug, dosya, ad, kalan, son, iptal }
// Sipariş kaydında: o.dijital = { durum:'bekliyor'|'teslim'|'iptal', onay:{t, metin}, t, kalemler:[{ satir, anahtar, slug, ad, tur, adet, kodlar, baglantilar:[{token, dosya, ad}], baglanti, metin }], gonderim:[{t, ok, hata, kim}] }
// Teslim tetikleyicisi: ödeme onaylı durumlar (yeni / hazırlanıyor / kargoda / teslim edildi; kartta banka onayı şart).
// Havale siparişi "Ödeme bekleniyor"dan çıkınca, kartta banka onayıyla, cari ve hediye kartıyla sipariş anında teslim edilir.
import { katalogOku, katalogYaz } from './katalog-api.js';
import { pazarlamaEpostasi } from './eposta.js';
import { magazaAyar } from './magaza.js';
import { uyeOturum } from './uye-api.js';

const SITE = 'https://tohumexpress.com';
export const DIJITAL_ONAY_METNI = 'Dijital içeriğin hemen teslim edilmesini ve bu nedenle cayma hakkımın sona ereceğini kabul ediyorum.';
const TURLER = ['dosya', 'kod', 'baglanti'];
const DOSYA_UZ = { pdf: 'application/pdf', zip: 'application/zip', epub: 'application/epub+zip', mp3: 'audio/mpeg', mp4: 'video/mp4', m4a: 'audio/mp4', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', txt: 'text/plain; charset=utf-8', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed', heic: 'image/heic', heif: 'image/heif', gif: 'image/gif', tif: 'image/tiff', tiff: 'image/tiff', svg: 'image/svg+xml', psd: 'image/vnd.adobe.photoshop', ai: 'application/postscript', eps: 'application/postscript', mov: 'video/quicktime', wav: 'audio/wav', csv: 'text/csv; charset=utf-8', doc: 'application/msword', xls: 'application/vnd.ms-excel', ppt: 'application/vnd.ms-powerpoint', odt: 'application/vnd.oasis.opendocument.text', ods: 'application/vnd.oasis.opendocument.spreadsheet', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
export const DOSYA_MAX_MB = 20; // KV değer sınırı 25 MiB
const ODENDI = ['yeni', 'hazirlaniyor', 'kargoda', 'teslim_edildi'];
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>`]/g, '').trim().slice(0, n);
const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
const slugOf = (an) => String(an || '').split('~')[0].split('|')[0];
const tarihTR = (t) => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' });

// ---------- Ürün yapılandırması ----------
let CL = null, CLT = 0;
export async function dijitalListe(env, taze) {
  if (!taze && CL && Date.now() - CLT < 30e3) return CL;
  let L = {}; try { L = (await env.SIPARIS.get('dijital-urun', 'json')) || {}; } catch (e) {}
  CL = L; CLT = Date.now(); return L;
}
async function listeYaz(env, L) { await env.SIPARIS.put('dijital-urun', JSON.stringify(L)); CL = L; CLT = Date.now(); }
export async function dijitalMi(env, anahtar) { const L = await dijitalListe(env); return L[slugOf(anahtar)] || null; }

// Sepet/sipariş kalemleri: [[anahtar, adet], …] ya da [{ anahtar, adet }]
export async function dijitalSepet(env, kalemler) {
  const L = await dijitalListe(env), K = (kalemler || []).map((x) => (Array.isArray(x) ? slugOf(x[0]) : slugOf(x.anahtar))).filter(Boolean);
  const dij = K.filter((s) => L[s]); return { var: dij.length > 0, tam: K.length > 0 && dij.length === K.length, slugs: [...new Set(dij)] };
}
// Yalnız dijital sepette ödeme ayarlarının adres kuralları uygulanmaz (adres istenmez)
export function dijitalOdemeAyar(A, tam) { if (!tam || !A) return A; return { ...A, posta: 'gizle', adres: { ...(A.adres || {}), aktif: false } }; }
// siparisKaydet: onay kutusu zorunlu; kargo yalnız dijital sepette 0
export async function dijitalSiparisKontrol(env, v, kalemler) {
  const DJ = await dijitalSepet(env, kalemler); if (!DJ.var) return { var: false, tam: false };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String((v.musteri || {}).eposta || '').trim())) return { hata: 'Dijital ürünün gönderileceği e-posta adresini yazın.' };
  if (v.dijital_onay !== true) return { hata: 'Dijital ürün için “' + DIJITAL_ONAY_METNI + '” kutusunu işaretleyin.' };
  return { ...DJ, onay: { t: new Date().toISOString(), metin: DIJITAL_ONAY_METNI } };
}
// Sipariş kaydedildikten sonra (stokDus'tan SONRA): dijital alanı yaz, kod ayrımı ve stok eşitleme
export async function dijitalSiparis(env, BASE, kayit, DJ) {
  try {
    if (!DJ || !DJ.var) return; const L = await dijitalListe(env);
    const kal = kayit.kalemler.filter((x) => L[slugOf(x.anahtar)]).map((x) => ({ satir: x.satir, anahtar: x.anahtar, slug: slugOf(x.anahtar), ad: x.ad, tur: L[slugOf(x.anahtar)].tur, adet: x.adet }));
    kayit.dijital = { durum: 'bekliyor', onay: DJ.onay, kalemler: kal, gonderim: [] };
    for (const s of [...new Set(kal.filter((x) => x.tur !== 'kod').map((x) => x.slug))]) await sinirsizStok(env, BASE, s); // dosya/bağlantı: stok tükenmez
    for (const s of [...new Set(kal.filter((x) => x.tur === 'kod').map((x) => x.slug))]) { const n = kal.filter((x) => x.slug === s).reduce((t, x) => t + x.adet, 0); await rezEkle(env, s, n); await kodStokEsitle(env, BASE, s); }
    await env.SIPARIS.put('siparis:' + kayit.no, JSON.stringify(kayit));
    await dijitalTeslimKontrol(env, BASE, kayit); // cari / hediye kartı: ödeme beklemez
  } catch (e) {}
}
async function rezEkle(env, slug, n) { const k = 'dijital-rez:' + slug, r = Math.max(0, (+(await env.SIPARIS.get(k)) || 0) + n); await env.SIPARIS.put(k, String(r)); return r; }
async function kodlar(env, slug) { return (await env.SIPARIS.get('dijital-kod:' + slug, 'json')) || []; }
// Kod ürününde sitedeki stok = kalan kod − ödemesi beklenen siparişlerde ayrılmış kod
export async function kodStokEsitle(env, BASE, slug) {
  const L = await dijitalListe(env); if (!L[slug] || L[slug].tur !== 'kod') return null;
  const n = Math.max(0, (await kodlar(env, slug)).length - (+(await env.SIPARIS.get('dijital-rez:' + slug)) || 0));
  const K = await katalogOku(env), c = K[slug] || (K[slug] = {}); c.stok = n; c.var = n > 0; c.guncelleme = new Date().toISOString(); await katalogYaz(env, K); return n;
}
// Dosya / bağlantı ürününde stok takibi yok (sınırsız)
// Temel listede "var" işaretli üründe stok takibi kapatılır (null); panelden eklenen yeni ürünlerde katalogda "var" alanı okunmadığı için yüksek sabit stok tutulur
export const SINIRSIZ = 99999;
// Saatlik koruma: dosya/bağlantı ürününün stoğu başka bir kayıtla (ürün düzenleme, eşitleme) 0'a düşerse yeniden sınırsız yapılır
export async function dijitalStokKoru(env, BASE) { const L = await dijitalListe(env, true); for (const s of Object.keys(L)) if (L[s] && L[s].tur !== 'kod') await sinirsizStok(env, BASE, s); }
async function sinirsizStok(env, BASE, slug) { const K = await katalogOku(env), c = K[slug] || (K[slug] = {}), b = BASE && BASE.urun && Object.hasOwn(BASE.urun, slug) ? BASE.urun[slug] : null;
  const hedef = b && b[4] ? null : SINIRSIZ; if (c.stok === hedef) return; c.stok = hedef; c.var = true; c.guncelleme = new Date().toISOString(); await katalogYaz(env, K); }

// ---------- Teslim ----------
const odendiMi = (o) => ODENDI.includes(o.durum) && !(o.odeme === 'kart' && !o.odeme_bilgi);
export async function dijitalTeslimKontrol(env, BASE, o, opt = {}) {
  try {
    if (!o || !o.dijital || o.dijital.durum !== 'bekliyor') return null;
    if (!opt.elle && !odendiMi(o)) return null;
    return await teslimEt(env, BASE, o, opt.kim || (opt.elle ? 'Panel' : 'Sistem (dijital teslim)'));
  } catch (e) { return { hata: String(e.message || e) }; }
}
async function teslimEt(env, BASE, o0, kim) {
  const k = 'siparis:' + o0.no, o = (await env.SIPARIS.get(k, 'json')) || o0; if (!o.dijital || o.dijital.durum !== 'bekliyor') return { zaten: true };
  const L = await dijitalListe(env, true), simdi = new Date().toISOString(), eksik = [];
  for (const x of o.dijital.kalemler) {
    const kal = o.kalemler.find((y) => y.satir === x.satir), n = kal ? Math.max(0, kal.adet - (kal.iptal || 0) - (kal.iade || 0)) : x.adet, c = L[x.slug] || {};
    x.teslim_adet = n; if (!n) continue;
    if (x.tur === 'kod') { const K = await kodlar(env, x.slug), al = K.splice(0, n); x.kodlar = al; if (al.length < n) eksik.push(x.ad + ': ' + (n - al.length) + ' kod eksik');
      await env.SIPARIS.put('dijital-kod:' + x.slug, JSON.stringify(K)); await rezEkle(env, x.slug, -x.adet); if (BASE) await kodStokEsitle(env, BASE, x.slug); }
    else if (x.tur === 'dosya') { x.baglantilar = []; const son = new Date(Date.now() + Math.max(1, +c.gun || 30) * 864e5).toISOString();
      for (const d of c.dosyalar || []) { const tk = token(); await env.SIPARIS.put('dijital-tes:' + tk, JSON.stringify({ no: o.no, slug: x.slug, dosya: d.id, ad: d.ad, kalan: Math.max(1, +c.sinir || 5) * n, son }), { expirationTtl: Math.max(1, +c.gun || 30) * 86400 + 86400 }); x.baglantilar.push({ token: tk, dosya: d.id, ad: d.ad, boyut: d.boyut, son }); } }
    else { x.baglanti = c.baglanti || ''; x.metin = c.metin || ''; }
  }
  o.dijital.durum = 'teslim'; o.dijital.t = simdi; o.dijital.eksik = eksik.length ? eksik : undefined;
  o.gecmis = [...(o.gecmis || []), { t: simdi, m: 'Dijital ürünler teslim edildi' + (eksik.length ? ' (eksik: ' + eksik.join('; ') + ')' : ''), k: kim }];
  await env.SIPARIS.put(k, JSON.stringify(o)); if (o !== o0) Object.assign(o0, { dijital: o.dijital, gecmis: o.gecmis }); // çağıran nesne de güncel kalsın (sonradan yazılırsa teslim kaydı ezilmesin)
  const r = await dijitalEposta(env, o0, kim); return { ok: true, eposta: r, eksik };
}
export async function dijitalEposta(env, o, kim) {
  const e = (o.musteri || {}).eposta; let r = { ok: false, hata: 'Müşterinin e-posta adresi yok' };
  if (e) { const m = dijitalEpostaHtml(o, await magazaAyar(env).catch(() => ({}))); r = await pazarlamaEpostasi(env, { kime: e, konu: m.konu, govde: m.govde, alt: '' }); }
  const k = 'siparis:' + o.no, o2 = (await env.SIPARIS.get(k, 'json')) || o; if (o2.dijital) { o2.dijital.gonderim = [...(o2.dijital.gonderim || []), { t: new Date().toISOString(), ok: !!r.ok, hata: r.hata || null, kim }].slice(-20);
    o2.gecmis = [...(o2.gecmis || []), { t: new Date().toISOString(), m: 'Dijital teslim e-postası ' + (r.ok ? 'gönderildi' : 'gönderilemedi' + (r.hata ? ': ' + r.hata : '')), k: kim }]; await env.SIPARIS.put(k, JSON.stringify(o2)); if (o2 !== o && o.dijital) { o.dijital.gonderim = o2.dijital.gonderim; o.gecmis = o2.gecmis; } }
  return { ok: !!r.ok, hata: r.hata || null };
}
// Müşteriye giden teslim e-postası (mağaza e-posta kabuğunun içine girer)
export function dijitalEpostaHtml(o, MZ = {}) {
  const ad0 = String((o.musteri || {}).ad || '').trim().split(/\s+/)[0];
  const kart = (x) => {
    let ic = '';
    if (x.tur === 'kod') ic = (x.kodlar || []).map((k) => `<div style="margin:6px 0;padding:12px 14px;background:#f7f9f5;border:1px dashed #b9c8b5;border-radius:10px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:16px;letter-spacing:.04em;color:#1d2b1f;word-break:break-all">${esc(k)}</div>`).join('') || '<p style="margin:6px 0;color:#9a3412">Kodunuz hazırlanıyor; en kısa sürede ayrıca iletilecek.</p>';
    else if (x.tur === 'dosya') ic = (x.baglantilar || []).map((b) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0"><tr><td style="font-size:14px;color:#1d2b1f;padding-right:10px">${esc(b.ad)}${b.boyut ? `<br><span style="color:#66725f;font-size:12.5px">${(b.boyut / 1048576).toFixed(1).replace('.', ',')} MB</span>` : ''}</td><td align="right" width="150"><a href="${SITE}/dijital/${b.token}" style="display:inline-block;background:#1f6b3a;color:#fff;text-decoration:none;font-weight:bold;font-size:14px;padding:10px 16px;border-radius:10px">İndir</a></td></tr></table>`).join('')
      + ((x.baglantilar || [])[0] ? `<p style="margin:6px 0 0;font-size:12.5px;color:#66725f">İndirme bağlantıları ${tarihTR(x.baglantilar[0].son)} tarihine kadar geçerlidir.</p>` : '');
    else ic = (x.metin ? `<p style="margin:6px 0;font-size:14.5px;line-height:1.6;color:#1d2b1f;white-space:pre-line">${esc(x.metin)}</p>` : '') + (x.baglanti ? `<p style="margin:10px 0 0"><a href="${esc(x.baglanti)}" style="display:inline-block;background:#1f6b3a;color:#fff;text-decoration:none;font-weight:bold;font-size:14px;padding:10px 16px;border-radius:10px">İçeriğe git</a></p>` : '');
    return `<div style="border:1px solid #e6eadf;border-radius:12px;padding:14px 16px;margin:0 0 12px"><b style="display:block;font-size:15.5px;color:#1d2b1f">${esc(x.ad)}${x.teslim_adet > 1 ? ' × ' + x.teslim_adet : ''}</b>${ic}</div>`; };
  const govde = `<p style="margin:0 0 6px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#1f6b3a;font-weight:bold">Dijital teslim</p>
<h1 style="font-size:23px;line-height:1.3;margin:0 0 10px;color:#1d2b1f">${ad0 ? esc(ad0) + ', ' : ''}dijital ürünleriniz hazır</h1>
<p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#3c4a3e">#${esc(o.no)} numaralı siparişinizdeki dijital ürünler aşağıdadır. Bu e-postayı saklayın; kodlar ve bağlantılar size özeldir.</p>
${(o.dijital.kalemler || []).filter((x) => x.teslim_adet).map(kart).join('')}
<p style="margin:16px 0 0;font-size:13.5px;line-height:1.6;color:#3c4a3e">Üyeyseniz dijital ürünlerinize Hesabım sayfasından da ulaşabilirsiniz.${MZ.tel ? ` Sorunuz için: <b>${esc(MZ.tel)}</b>` : ''}</p>`;
  return { konu: `#${o.no} · Dijital ürünleriniz`, govde };
}
// İptal / iade: teslim edilmediyse ayrılan kodlar serbest kalır; teslim edildiyse bağlantılar iptal edilir (kodlar geri dönmez)
export async function dijitalIptal(env, BASE, o) {
  try {
    if (!o || !o.dijital) return; const tum = ['iptal', 'iade'].includes(o.durum);
    if (o.dijital.durum === 'bekliyor') { if (!tum) return; for (const x of o.dijital.kalemler.filter((y) => y.tur === 'kod')) { await rezEkle(env, x.slug, -x.adet); if (BASE) await kodStokEsitle(env, BASE, x.slug); } o.dijital.durum = 'iptal'; }
    else if (o.dijital.durum === 'teslim') { for (const x of o.dijital.kalemler) { const kal = o.kalemler.find((y) => y.satir === x.satir); if (!tum && !(kal && (kal.iptal || 0) + (kal.iade || 0) >= kal.adet)) continue;
        for (const b of x.baglantilar || []) { const d = await env.SIPARIS.get('dijital-tes:' + b.token, 'json'); if (d) { d.iptal = true; await env.SIPARIS.put('dijital-tes:' + b.token, JSON.stringify(d), { expirationTtl: 30 * 86400 }); } b.iptal = true; }
        if (x.tur === 'kod' && BASE) await kodStokEsitle(env, BASE, x.slug); } // iptalde stokDus +1 olmuşsa stok kod sayısına göre düzeltilir
      if (tum) o.dijital.durum = 'iptal'; }
    o.gecmis = [...(o.gecmis || []), { t: new Date().toISOString(), m: 'Dijital teslim: bağlantılar iptal edildi (verilmiş kodlar geri alınamaz)', k: 'Sistem (dijital)' }];
    await env.SIPARIS.put('siparis:' + o.no, JSON.stringify(o));
  } catch (e) {}
}
async function baglantiYenile(env, o) {
  const L = await dijitalListe(env, true);
  for (const x of o.dijital.kalemler.filter((y) => y.tur === 'dosya')) { const c = L[x.slug] || {}, son = new Date(Date.now() + Math.max(1, +c.gun || 30) * 864e5).toISOString();
    for (const b of x.baglantilar || []) { const d = await env.SIPARIS.get('dijital-tes:' + b.token, 'json'); if (d) { d.iptal = true; await env.SIPARIS.put('dijital-tes:' + b.token, JSON.stringify(d), { expirationTtl: 86400 }); } }
    x.baglantilar = []; for (const d of c.dosyalar || []) { const tk = token(); await env.SIPARIS.put('dijital-tes:' + tk, JSON.stringify({ no: o.no, slug: x.slug, dosya: d.id, ad: d.ad, kalan: Math.max(1, +c.sinir || 5) * (x.teslim_adet || x.adet), son }), { expirationTtl: Math.max(1, +c.gun || 30) * 86400 + 86400 }); x.baglantilar.push({ token: tk, dosya: d.id, ad: d.ad, boyut: d.boyut, son }); } }
}

// ---------- Herkese açık ----------
// GET /dijital/<token>: süre ve indirme sayısı kontrollü indirme (dosyanın gerçek adresi gizli)
export async function dijitalIndir(env, p) {
  const tk = String(p.split('/')[2] || '').replace(/[^a-z0-9]/g, '').slice(0, 40); const sayfa = (b, m, s) => new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${b}</title></head><body style="font-family:system-ui,sans-serif;max-width:520px;margin:60px auto;padding:0 20px;color:#1d2b1f"><h1 style="font-size:22px">${b}</h1><p style="color:#4b5563;line-height:1.6">${m}</p><p><a href="/" style="color:#1f6b3a;font-weight:600">Mağazaya dön</a></p></body></html>`, { status: s, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
  if (tk.length < 16) return sayfa('Bağlantı geçersiz', 'İndirme bağlantısı hatalı. E-postadaki bağlantıyı yeniden açın.', 404);
  const k = 'dijital-tes:' + tk, d = await env.SIPARIS.get(k, 'json');
  if (!d || d.iptal) return sayfa('Bağlantı geçersiz', 'Bu indirme bağlantısı geçerli değil ya da iptal edildi. Yardım için bizimle iletişime geçin.', 404);
  if (Date.parse(d.son) < Date.now()) return sayfa('Bağlantının süresi doldu', 'Bu indirme bağlantısının süresi doldu. Yeni bağlantı için sipariş numaranızla bize ulaşın.', 410);
  if (!(d.kalan > 0)) return sayfa('İndirme hakkı doldu', 'Bu bağlantının indirme hakkı kullanıldı. Yeni bağlantı için sipariş numaranızla bize ulaşın.', 410);
  const { value, metadata } = await env.SIPARIS.getWithMetadata('dijital-dosya:' + d.dosya, 'arrayBuffer');
  if (!value) return sayfa('Dosya bulunamadı', 'Dosya şu an indirilemiyor. Lütfen bizimle iletişime geçin.', 404);
  d.kalan -= 1; d.son_indirme = new Date().toISOString(); d.indirme = (d.indirme || 0) + 1; await env.SIPARIS.put(k, JSON.stringify(d), { expirationTtl: Math.max(86400, Math.ceil((Date.parse(d.son) - Date.now()) / 1000) + 86400) });
  const ad = (metadata && metadata.ad) || d.ad || 'dosya', tip = (metadata && metadata.tip) || 'application/octet-stream';
  return new Response(value, { headers: { 'Content-Type': tip, 'Content-Disposition': `attachment; filename="${ad.replace(/[^\w.\-]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(ad)}`, 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' } });
}
// GET /api/dijital/liste: site (ürün sayfası rozeti, ödeme sayfası) için dijital ürünler
export async function dijitalPublic(req, env, p, j) {
  if (p === '/api/dijital/liste') { const L = await dijitalListe(env); return new Response(JSON.stringify({ data: Object.fromEntries(Object.entries(L).map(([s, c]) => [s, c.tur])), onay: DIJITAL_ONAY_METNI }), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=60' } }); }
  if (p === '/api/dijital/benim') { // Hesabım › Dijital ürünlerim (üyenin e-postasıyla verilmiş siparişler)
    const u = await uyeOturum(req, env); if (!u) return j({ hata: 'Giriş yapın.' }, 401);
    if (u.dogrulandi === false) return j({ data: [], dogrulanmadi: true }); // e-posta doğrulanmadan o adrese verilmiş siparişler gösterilmez
    const N = ((await env.SIPARIS.get('musteri-sip:' + String(u.eposta || '').toLowerCase(), 'json')) || []).slice(0, 100), out = [];
    for (let i = 0; i < N.length; i += 25) for (const o of (await Promise.all(N.slice(i, i + 25).map((n) => env.SIPARIS.get('siparis:' + n, 'json')))).filter(Boolean)) {
      if (!o.dijital) continue; out.push({ no: o.no, tarih: o.tarih, durum: o.dijital.durum, kalemler: o.dijital.kalemler.map((x) => ({ ad: x.ad, tur: x.tur, adet: x.teslim_adet ?? x.adet, kodlar: o.dijital.durum === 'teslim' ? x.kodlar || [] : [], baglanti: o.dijital.durum === 'teslim' ? x.baglanti || '' : '', metin: o.dijital.durum === 'teslim' ? x.metin || '' : '', dosyalar: o.dijital.durum === 'teslim' ? (x.baglantilar || []).filter((b) => !b.iptal).map((b) => ({ ad: b.ad, url: '/dijital/' + b.token, son: b.son })) : [] })) }); }
    return j({ data: out }); }
  return null;
}

// ---------- Panel API ----------
// GET/PUT /digital/products/<slug>, POST /digital/products/<slug>/files (ikili gövde, x-dosya-ad), DELETE /digital/products/<slug>/files/<id>,
// GET/PUT /digital/products/<slug>/codes, DELETE /digital/products/<slug>, GET /digital/orders/<no>, POST /digital/orders/<no>/deliver|resend|renew, GET /digital/products
export async function dijitalPanel(req, env, p, j, BASE) {
  if (!p.startsWith('/digital/')) return null;
  if (p === '/digital/products' && req.method === 'GET') { const L = await dijitalListe(env, true), out = {}; for (const [s, c] of Object.entries(L)) out[s] = { ...c, kod_sayisi: c.tur === 'kod' ? (await kodlar(env, s)).length : undefined }; return j({ data: out }); }
  const mp = p.match(/^\/digital\/products\/([a-z0-9-]{2,160})(\/(files|codes))?(\/([a-z0-9]{6,40}))?$/);
  if (mp) { const slug = mp[1], L = await dijitalListe(env, true), c = L[slug];
    if (!mp[2]) {
      if (req.method === 'GET') return j({ data: c ? { ...c, kod_sayisi: c.tur === 'kod' ? (await kodlar(env, slug)).length : undefined, rez: +(await env.SIPARIS.get('dijital-rez:' + slug)) || 0 } : null });
      if (req.method === 'DELETE') { if (c) { for (const d of c.dosyalar || []) await env.SIPARIS.delete('dijital-dosya:' + d.id); delete L[slug]; await listeYaz(env, L); } return j({ data: null }); }
      if (req.method === 'PUT') { let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
        if (!TURLER.includes(v.tur)) return j({ hata: 'Teslim şeklini seçin.' }, 422);
        const bag = temiz(v.baglanti, 500); if (bag && !/^https:\/\/[^\s"'<>]+$/.test(bag)) return j({ hata: 'Bağlantı https:// ile başlamalı.' }, 422);
        if (v.tur === 'baglanti' && !bag && !temiz(v.metin, 4000)) return j({ hata: 'Teslimde gösterilecek bağlantıyı ya da metni yazın.' }, 422);
        const Y = { ...(c || {}), tur: v.tur, baglanti: bag, metin: String(v.metin || '').replace(/[\u0000-\u0008<>`]/g, '').slice(0, 4000), sinir: Math.max(1, Math.min(100, parseInt(v.sinir, 10) || 5)), gun: Math.max(1, Math.min(3650, parseInt(v.gun, 10) || 30)), uyari: Math.max(0, Math.min(10000, parseInt(v.uyari, 10) || 5)), dosyalar: (c && c.dosyalar) || [], t: new Date().toISOString() };
        if (Array.isArray(v.dosya_aciklama)) for (const d of Y.dosyalar) { const a = v.dosya_aciklama.find((x) => x.id === d.id); if (a) d.aciklama = temiz(a.aciklama, 200); }
        L[slug] = Y; await listeYaz(env, L);
        if (Y.tur === 'kod') await kodStokEsitle(env, BASE, slug); else await sinirsizStok(env, BASE, slug);
        return j({ data: Y }); } }
    if (mp[3] === 'files') { if (!c) return j({ hata: 'Önce teslim şeklini kaydedin.' }, 409);
      if (req.method === 'POST' && !mp[5]) { const ad = temiz(decodeURIComponent(req.headers.get('x-dosya-ad') || ''), 120).replace(/[\\/]/g, '_'), uz = (ad.split('.').pop() || '').toLowerCase();
        if (!ad || !DOSYA_UZ[uz]) return j({ hata: 'Bu dosya türü desteklenmiyor. PDF, ZIP, EPUB, MP3, MP4, JPG, PNG, WEBP, TXT ya da Office dosyası yükleyin.' }, 415);
        if ((+req.headers.get('content-length') || 0) > DOSYA_MAX_MB * 1048576) return j({ hata: `Dosya en çok ${DOSYA_MAX_MB} MB olabilir. Daha büyük içerikler için “Bağlantı” teslim şeklini kullanın.` }, 413);
        const buf = await req.arrayBuffer(); if (!buf.byteLength) return j({ hata: 'Dosya boş.' }, 422); if (buf.byteLength > DOSYA_MAX_MB * 1048576) return j({ hata: `Dosya en çok ${DOSYA_MAX_MB} MB olabilir.` }, 413);
        if ((c.dosyalar || []).length >= 10) return j({ hata: 'Bir ürüne en çok 10 dosya eklenebilir.' }, 422);
        const id = Date.now().toString(36) + token().slice(0, 8); await env.SIPARIS.put('dijital-dosya:' + id, buf, { metadata: { ad, tip: DOSYA_UZ[uz], boyut: buf.byteLength, slug } });
        c.dosyalar = [...(c.dosyalar || []), { id, ad, boyut: buf.byteLength, tip: DOSYA_UZ[uz], aciklama: '', t: new Date().toISOString() }]; L[slug] = c; await listeYaz(env, L); return j({ data: c }, 201); }
      if (req.method === 'DELETE' && mp[5]) { c.dosyalar = (c.dosyalar || []).filter((d) => d.id !== mp[5]); await env.SIPARIS.delete('dijital-dosya:' + mp[5]); L[slug] = c; await listeYaz(env, L); return j({ data: c }); } }
    if (mp[3] === 'codes') { if (!c || c.tur !== 'kod') return j({ hata: 'Bu ürünün teslim şekli “Kod / lisans” değil.' }, 409);
      if (req.method === 'GET') { const K = await kodlar(env, slug); return j({ data: { sayi: K.length, rez: +(await env.SIPARIS.get('dijital-rez:' + slug)) || 0, kodlar: K.map((x) => x.length > 6 ? x.slice(0, 3) + '•••' + x.slice(-3) : '•••') } }); }
      if (req.method === 'PUT') { let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
        let K = await kodlar(env, slug); const yeni = String(v.ekle || '').split(/\r?\n/).map((x) => temiz(x, 300)).filter(Boolean);
        if (v.temizle === true) K = []; const once = new Set(K); let tekrar = 0; for (const x of yeni) { if (once.has(x)) { tekrar++; continue; } once.add(x); K.push(x); }
        if (K.length > 20000) return j({ hata: 'Bir üründe en çok 20.000 kod tutulabilir.' }, 422);
        await env.SIPARIS.put('dijital-kod:' + slug, JSON.stringify(K)); const st = await kodStokEsitle(env, BASE, slug);
        return j({ data: { sayi: K.length, eklenen: yeni.length - tekrar, tekrar, stok: st } }); } }
    return j({ hata: 'yöntem' }, 405); }
  const mo = p.match(/^\/digital\/orders\/(\d{1,12})(\/(deliver|resend|renew))?$/);
  if (mo) { const k = 'siparis:' + mo[1], o = await env.SIPARIS.get(k, 'json'); if (!o) return j({ hata: 'Sipariş bulunamadı.' }, 404);
    if (req.method === 'GET') { if (!o.dijital) return j({ data: null }); const D = JSON.parse(JSON.stringify(o.dijital));
      for (const x of D.kalemler) for (const b of x.baglantilar || []) { const d = await env.SIPARIS.get('dijital-tes:' + b.token, 'json'); b.kalan = d ? d.kalan : 0; b.indirme = d ? d.indirme || 0 : 0; b.iptal = !!(b.iptal || (d && d.iptal)); }
      return j({ data: { ...D, odendi: odendiMi(o) } }); }
    if (!o.dijital) return j({ hata: 'Bu siparişte dijital ürün yok.' }, 409);
    if (mo[3] === 'deliver' && req.method === 'POST') { if (o.dijital.durum !== 'bekliyor') return j({ hata: 'Dijital ürünler zaten teslim edildi.' }, 409); const r = await dijitalTeslimKontrol(env, BASE, o, { elle: true, kim: 'Panel' }); return r && r.hata ? j({ hata: r.hata }, 500) : j({ data: r }); }
    if (mo[3] === 'resend' && req.method === 'POST') { if (o.dijital.durum !== 'teslim') return j({ hata: 'Önce teslim edin.' }, 409); return j({ data: await dijitalEposta(env, o, 'Panel') }); }
    if (mo[3] === 'renew' && req.method === 'POST') { if (o.dijital.durum !== 'teslim') return j({ hata: 'Önce teslim edin.' }, 409); await baglantiYenile(env, o); o.gecmis = [...(o.gecmis || []), { t: new Date().toISOString(), m: 'Dijital indirme bağlantıları yenilendi (eskiler iptal)', k: 'Panel' }]; await env.SIPARIS.put(k, JSON.stringify(o)); return j({ data: await dijitalEposta(env, o, 'Panel') }); }
    return j({ hata: 'yöntem' }, 405); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
