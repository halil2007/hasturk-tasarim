// Uygulamalar › Moda ve beden (tekstil / giyim)
// Özellikler (her biri panelden açılıp kapanır; kapalı özellik sitede ve panelde görünmez):
//   renk_beden   : "Renk / Beden" adlı seçenekleri ürün sayfasında iki satır (renk kutucukları + beden düğmeleri) olarak gösterir; panelde renk × beden tablosu
//   beden_tablosu: kategori ya da ürüne atanan ölçü tabloları (ürün sayfasında "Beden tablosu")
//   bedenimi_bul : boy + kilo (+ kalıp tercihi) ile beden önerisi (tablodaki aralıklardan; aralık yoksa en yakın)
//   urun_bilgi   : model bilgisi, kumaş içeriği, kalıp ve bakım simgeleri
//   asorti       : seri (asorti) satış — bir renkten bedenler oranla sepete; isteğe bağlı tam seri indirimi (sunucuda kampanya.js kancası)
//   degisim      : Hesabım'dan beden değişimi talebi; panelde onay / ürün ulaştı / gönderildi / ret (stok otomatik)
//   beden_haber  : bedene göre "gelince haber ver" — stok gelince otomatik e-posta (zamanlanmış görev)
//   isim_baski   : isim / numara baskısı için Kişiselleştirme modülüne hazır set
// KV: "app:moda" { aktif, kurulu, ozellik:{…}, degisim_gun, degisim_metni, kalip_metin:{dar,normal,bol}, seriler:[…] }
//     "moda-tablolar" [{ id, ad, urunler:[slug], kategoriler:[k], sutunlar:[ad], satirlar:[{ beden, degerler:[…], boy:[min,max], kilo:[min,max] }], not }]
//     "moda-urun:<slug>" { model, kumas, kalip, kalip_not, bakim:[kod] }
//     "moda-degisim" [{ id, no, satir, eski, yeni, adet, urun_ad, neden, eposta, ad, durum, t, gecmis:[{t,m}], kargo }]
import { katalogOku, urunDisa, stokDus } from './katalog-api.js';
import { uyeOturum } from './uye-api.js';
import { pazarlamaEpostasi, epostaDugme } from './eposta.js';
import { ipAgi } from './canli.js';

const SITE = 'https://tohumexpress.com';
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u0008\u000b-\u001f<>]/g, '').trim().slice(0, n);
const temizCok = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]/g, '').trim().slice(0, n);
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ep = (e) => String(e || '').trim().toLowerCase();
const kimlik = () => Date.now().toString(36) + crypto.randomUUID().replace(/-/g, '').slice(0, 6);
const sayi = (x) => { const n = +String(x ?? '').replace(',', '.'); return Number.isFinite(n) ? n : 0; };
async function hiz(env, req, ad, n) { const k = ad + ':' + ipAgi(req), s = +(await env.SIPARIS.get(k)) || 0; if (s >= n) return false; await env.SIPARIS.put(k, String(s + 1), { expirationTtl: 3600 }); return true; }

export const OZELLIKLER = [
  { k: 'renk_beden', ad: 'Renk × beden seçimi', aciklama: 'Ürün sayfasında renk kutucukları ve beden düğmeleri; panelde tüm renk-beden kombinasyonlarının stok, fiyat ve kodları tek tabloda.', varsayilan: true },
  { k: 'beden_tablosu', ad: 'Beden tablosu', aciklama: 'Kategoriye ya da ürüne atanan ölçü tablosu (göğüs, bel, boy…) ürün sayfasında açılır pencerede.', varsayilan: true },
  { k: 'bedenimi_bul', ad: 'Bedenimi bul', aciklama: 'Müşteri boy ve kilosunu yazar, tablodaki aralıklara göre beden önerilir. İade oranını düşürür.', varsayilan: true },
  { k: 'urun_bilgi', ad: 'Ürün bilgileri', aciklama: 'Model bilgisi (boy, giydiği beden), kumaş içeriği, kalıp (dar / normal / bol) ve bakım simgeleri.', varsayilan: true },
  { k: 'asorti', ad: 'Seri (asorti) satış', aciklama: 'Toptan alım için bir renkten bedenleri orana göre (ör. S:1 M:2 L:2 XL:1) tek seferde sepete ekleme; isteğe bağlı tam seri indirimi ve en az seri adedi.', varsayilan: true },
  { k: 'degisim', ad: 'Beden değişimi', aciklama: 'Müşteri teslim edilen siparişindeki ürün için Hesabım’dan beden değişimi ister; siz panelden onaylar, ürünün ulaştığını ve gönderimi işaretlersiniz. Stok kendiliğinden düzelir.', varsayilan: true },
  { k: 'beden_haber', ad: 'Bedene göre “gelince haber ver”', aciklama: 'Müşteri tükenen bedeni seçip haber ister; o beden stoğa girince otomatik e-posta gider.', varsayilan: true },
  { k: 'isim_baski', ad: 'İsim / numara baskısı', aciklama: 'Forma ve kişiye özel ürünler için Kişiselleştirme modülüne tek tıkla hazır set (isim, numara, baskı rengi).', varsayilan: true },
];
export const MODA_TANIM = {
  key: 'moda', ad: 'Moda ve beden', kisa: 'Giyim ve tekstil satışı için renk × beden yönetimi, beden tablosu ve beden önerisi, seri satış ve beden değişimi.',
  faydalar: ['Renk ve bedenleri tek tabloda yönetin; ürün sayfasında müşteri kolayca seçsin', 'Beden tablosu ve “Bedenimi bul” ile yanlış beden kaynaklı iadeleri azaltın', 'Toptancılar için seri (asorti) satış ve tam seri indirimi', 'Beden değişimini Hesabım’dan düzenli talep olarak alın, stok kendiliğinden düzelsin', 'Tükenen beden gelince müşteriye otomatik haber'],
  ozellikler: OZELLIKLER.map(({ k, ad, aciklama, varsayilan }) => ({ k, ad, aciklama, varsayilan })),
  menu: { v: 'moda', ad: 'Moda ve beden', grup: 'Ürünler' }, renk: '#9d174d',
  ikon: '<path d="M8 3 4 6l2 4 2-1v12h8V9l2 1 2-4-4-3c0 2-1.8 3-4 3S8 5 8 3z"/>',
};
export const BAKIM = { y30: '30 °C’de yıkama', y40: '40 °C’de yıkama', y60: '60 °C’de yıkama', elde: 'Elde yıkama', yikama_yok: 'Yıkanmaz', camasir_suyu_yok: 'Çamaşır suyu kullanılmaz', utu_dusuk: 'Düşük ısıda ütü', utu_orta: 'Orta ısıda ütü', utu_yok: 'Ütülenmez', kurutma_yok: 'Kurutma makinesinde kurutulmaz', kurutma_dusuk: 'Düşük ısıda kurutma', serme: 'Serip kurutun', kuru_temizleme: 'Kuru temizleme yapılabilir', kuru_temizleme_yok: 'Kuru temizleme yapılmaz' };
const KALIP = { dar: 'Dar kalıp — bir beden büyük almanızı öneririz.', normal: 'Normal kalıp — her zamanki bedeninizi seçebilirsiniz.', bol: 'Bol kalıp — daha oturan bir görünüm için bir beden küçük seçebilirsiniz.' };
const VAR = { aktif: false, kurulu: null, ozellik: Object.fromEntries(OZELLIKLER.map((x) => [x.k, x.varsayilan])), degisim_gun: 14, degisim_metni: 'Değişim talebiniz onaylandı. Ürünü kullanılmamış ve etiketi üzerinde olarak, orijinal ambalajıyla kargoya verin. Gönderirken sipariş numaranızı paketin içine not edin. Ürün bize ulaşınca yeni bedeniniz kargoya verilir.', kalip_metin: KALIP, seriler: [] };

let CACHE = null, CT = 0;
export async function modaAyar(env, taze) {
  if (!taze && CACHE && Date.now() - CT < 30e3) return CACHE;
  let v = {}; try { v = (await env.SIPARIS.get('app:moda', 'json')) || {}; } catch (e) {}
  CACHE = { ...VAR, ...v, ozellik: { ...VAR.ozellik, ...(v.ozellik || {}) }, kalip_metin: { ...KALIP, ...(v.kalip_metin || {}) }, seriler: Array.isArray(v.seriler) ? v.seriler : [] }; CT = Date.now(); return CACHE;
}
const acik = (A, k) => !!(A.aktif && A.ozellik && A.ozellik[k]);
async function ayarYaz(env, Y) { const eski = (await env.SIPARIS.get('app:moda', 'json')) || {}; await env.SIPARIS.put('app:moda', JSON.stringify({ ...eski, ...Y })); CACHE = null; return modaAyar(env, true); }

// ---------- Saf yardımcılar (birim testli) ----------
// "Kırmızı / M" → ['Kırmızı', 'M']; ayrılmıyorsa null
export function renkBeden(ad) { const p = String(ad || '').split(' / '); return p.length === 2 && p[0].trim() && p[1].trim() ? [p[0].trim(), p[1].trim()] : null; }
// "S:1, M:2, L:2, XL:1" → { S:1, M:2, L:2, XL:1 }
export function oranOku(x) {
  if (x && typeof x === 'object' && !Array.isArray(x)) { const o = {}; for (const [k, v] of Object.entries(x)) { const n = parseInt(v, 10); if (temiz(k, 20) && n > 0) o[temiz(k, 20)] = Math.min(n, 99); } return o; }
  const o = {}; String(x || '').split(/[,;\n]+/).forEach((p) => { const m = p.split(':'); if (m.length !== 2) return; const k = temiz(m[0], 20), n = parseInt(m[1], 10); if (k && n > 0) o[k] = Math.min(n, 99); }); return o;
}
// Beden önerisi: satırlar [{ beden, boy:[min,max], kilo:[min,max] }]; tercih: 'rahat' bir beden büyük, 'dar' bir küçük
export function bedenOner(satirlar, boy, kilo, tercih) {
  const R = (satirlar || []).filter((r) => r && r.beden && ((r.boy && r.boy.length === 2) || (r.kilo && r.kilo.length === 2))); boy = +boy; kilo = +kilo;
  if (!R.length || !(boy > 0) || !(kilo > 0)) return null;
  const uzak = (v, a) => (!a || a.length !== 2 || !(a[1] >= a[0]) ? 0 : v < a[0] ? (a[0] - v) / Math.max(1, a[1] - a[0] || 1) : v > a[1] ? (v - a[1]) / Math.max(1, a[1] - a[0] || 1) : 0);
  let en = 0, eb = Infinity; R.forEach((r, i) => { const d = uzak(boy, r.boy) * 1 + uzak(kilo, r.kilo) * 1.4; if (d < eb - 1e-9) { eb = d; en = i; } });
  let i = en; if (tercih === 'rahat') i = Math.min(R.length - 1, en + 1); else if (tercih === 'dar') i = Math.max(0, en - 1);
  return { beden: R[i].beden, tam: eb === 0, temel: R[en].beden };
}
// Asorti: kalemler [{ anahtar:'slug|Renk / Beden', adet, birim }], seri { oranlar, indirim } → { seri: tam seri sayısı (renk başına toplam), tutar }
export function asortiSay(kalemler, slug, oranlar) {
  const B = Object.keys(oranlar || {}); if (!B.length) return { seri: 0, tutar: 0 };
  const G = {}; for (const x of kalemler || []) { const [s, d] = String(x.anahtar).split('~')[0].split('|'); if (s !== slug || !d) continue; const rb = renkBeden(d); if (!rb) continue;
    const g = (G[rb[0]] = G[rb[0]] || {}); g[rb[1]] = { adet: (g[rb[1]] ? g[rb[1]].adet : 0) + (+x.adet || 0), birim: +x.birim || 0 }; }
  let seri = 0, tutar = 0;
  for (const g of Object.values(G)) { const n = Math.min(...B.map((b) => Math.floor(((g[b] || {}).adet || 0) / oranlar[b]))); if (n > 0) { seri += n; tutar += B.reduce((t, b) => t + n * oranlar[b] * (g[b].birim || 0), 0); } }
  return { seri, tutar: yuv(tutar) };
}
function seriBul(A, slug, U) { const kt = U ? [U.category, ...(U.subcategories || [])].filter(Boolean).map((x) => String(x).toLowerCase()) : [];
  return (A.seriler || []).find((s) => s.aktif !== false && ((s.urunler || []).includes(slug) || (s.kategoriler || []).some((k) => kt.includes(String(k).toLowerCase())) || (!(s.urunler || []).length && !(s.kategoriler || []).length))); }
function tabloBul(T, slug, U) { const kt = U ? [U.category, ...(U.subcategories || [])].filter(Boolean).map((x) => String(x).toLowerCase()) : [];
  return T.find((t) => (t.urunler || []).includes(slug)) || T.find((t) => (t.kategoriler || []).some((k) => kt.includes(String(k).toLowerCase()))) || null; }

// kampanya.js › kampanyaHesapla kancası: tam seri indirimi → { id, baslik, tutar, kargo:false, birlesir:true, kod:null } | null
export async function asortiHesap(env, kalemler, BASE) {
  try {
    const A = await modaAyar(env); if (!acik(A, 'asorti') || !(A.seriler || []).some((s) => +s.indirim > 0)) return null;
    const K = await katalogOku(env), sl = [...new Set((kalemler || []).map((x) => String(x.anahtar).split('~')[0].split('|')[0]))]; let tutar = 0;
    for (const s of sl) { const U = urunDisa(s, BASE, K), seri = seriBul(A, s, U); if (!seri || !(+seri.indirim > 0)) continue; const r = asortiSay(kalemler, s, seri.oranlar); if (r.seri) tutar += r.tutar * Math.min(90, +seri.indirim) / 100; }
    tutar = yuv(tutar); return tutar > 0 ? { id: 'asorti', baslik: 'Seri (asorti) indirimi', tutar, kargo: false, birlesir: true, kod: null } : null;
  } catch (e) { return null; }
}
// Sipariş kaydı için: en az seri adedi kuralı (seri tanımında min_seri > 0 ise o ürünün sepetteki adedi tam seri olmalı) → hata metni | null
export async function asortiKontrol(env, kalemler, BASE) {
  try {
    const A = await modaAyar(env); if (!acik(A, 'asorti')) return null; const K = await katalogOku(env);
    for (const s of [...new Set((kalemler || []).map((x) => String(x.anahtar).split('~')[0].split('|')[0]))]) {
      const U = urunDisa(s, BASE, K), seri = seriBul(A, s, U); if (!seri || !(+seri.min_seri > 0)) continue;
      const r = asortiSay(kalemler, s, seri.oranlar), top = (kalemler || []).filter((x) => String(x.anahtar).split('|')[0] === s).reduce((t, x) => t + (+x.adet || 0), 0), seriAdet = Object.values(seri.oranlar).reduce((t, n) => t + n, 0);
      if (r.seri < +seri.min_seri || top !== r.seri * seriAdet) return `${U ? U.name : s} yalnız seri (asorti) olarak satılır: en az ${seri.min_seri} seri (${Object.entries(seri.oranlar).map(([b, n]) => b + ':' + n).join(' ')}).`;
    }
    return null;
  } catch (e) { return null; }
}

// ---------- Herkese açık ----------
async function urunVerisi(env, A, slug, BASE, K) {
  const U = urunDisa(slug, BASE, K); if (!U) return null; const o = { aktif: true, ozellik: {} };
  for (const x of OZELLIKLER) if (acik(A, x.k)) o.ozellik[x.k] = true;
  const rb = (U.variants || []).length > 1 && (U.variants || []).every((v) => renkBeden(v.variant_name));
  if (o.ozellik.renk_beden && !rb) delete o.ozellik.renk_beden;
  if (o.ozellik.urun_bilgi) { const b = (await env.SIPARIS.get('moda-urun:' + slug, 'json')) || null; if (b && (b.model || b.kumas || b.kalip || (b.bakim || []).length)) o.bilgi = { ...b, kalip_not: b.kalip_not || (b.kalip ? A.kalip_metin[b.kalip] : ''), bakim: (b.bakim || []).filter((k) => BAKIM[k]).map((k) => [k, BAKIM[k]]) }; }
  if (o.ozellik.beden_tablosu) { const T = (await env.SIPARIS.get('moda-tablolar', 'json')) || [], t = tabloBul(T, slug, U); if (t) o.tablo = { ad: t.ad, sutunlar: t.sutunlar || [], satirlar: (t.satirlar || []).map((r) => ({ beden: r.beden, degerler: r.degerler || [], boy: r.boy || null, kilo: r.kilo || null })), not: t.not || '' }; }
  if (!o.tablo) delete o.ozellik.bedenimi_bul;
  if (o.ozellik.asorti && rb) { const s = seriBul(A, slug, U); if (s && Object.keys(s.oranlar || {}).length) o.asorti = { ad: s.ad || 'Seri', oranlar: s.oranlar, min_seri: +s.min_seri || 0, indirim: +s.indirim || 0 }; }
  return o;
}
async function degisimUygun(env, A, e, BASE, K) {
  const L = (await env.SIPARIS.get('uye-sip:' + e, 'json')) || [], D = (await env.SIPARIS.get('moda-degisim', 'json')) || [], out = [], gun = Math.max(1, +A.degisim_gun || 14);
  for (const no of L.slice(0, 40)) {
    const o = await env.SIPARIS.get('siparis:' + no, 'json'); if (!o || o.durum !== 'teslim_edildi' || ep(o.musteri && o.musteri.eposta) !== e) continue;
    const tes = [...(o.gecmis || [])].reverse().find((g) => /teslim_edildi|teslim edildi/i.test(g.m || '')), tt = Date.parse((tes && tes.t) || o.guncelleme || o.tarih);
    if (Date.now() - tt > gun * 864e5) continue;
    for (const x of o.kalemler || []) {
      const [s, d] = String(x.anahtar).split('|'), rb = renkBeden(d); if (!rb) continue; const kalan = (+x.adet || 0) - (x.iptal || 0) - (x.iade || 0); if (kalan < 1) continue;
      const U = urunDisa(s, BASE, K); if (!U) continue;
      const sec = (U.variants || []).map((v) => [v.variant_name, renkBeden(v.variant_name), v.in_stock]).filter(([n, r]) => r && r[0] === rb[0] && n !== d).map(([n, r, st]) => ({ ad: n, beden: r[1], stokta: !!st }));
      const acikT = D.find((t) => t.no === o.no && t.satir === x.satir && !['reddedildi', 'gonderildi'].includes(t.durum));
      out.push({ no: o.no, satir: x.satir, urun: x.ad, beden: rb[1], renk: rb[0], adet: kalan, son: new Date(tt + gun * 864e5).toISOString(), secenekler: sec, talep: acikT ? { id: acikT.id, durum: acikT.durum, yeni: acikT.yeni } : null });
    }
  }
  return out;
}
const DURUM_AD = { talep: 'Talep alındı', onaylandi: 'Onaylandı — ürünü gönderin', urun_geldi: 'Ürün bize ulaştı', gonderildi: 'Yeni beden kargoya verildi', reddedildi: 'Reddedildi' };
export async function modaPublic(req, env, p, j, url, BASE, K) {
  if (!p.startsWith('/api/moda/')) return null;
  const A = await modaAyar(env);
  if (p === '/api/moda/urun' && req.method === 'GET') {
    if (!A.aktif) return j({ aktif: false }); K = K || (await katalogOku(env));
    const slug = String(url.searchParams.get('u') || '').split('|')[0].slice(0, 160); const o = await urunVerisi(env, A, slug, BASE, K);
    return j(o || { aktif: false });
  }
  if (p === '/api/moda/degisim') {
    if (!acik(A, 'degisim')) return j({ aktif: false });
    const u = await uyeOturum(req, env); if (!u) return j({ hata: 'Giriş yapın.' }, 401); const e = ep(u.eposta); K = K || (await katalogOku(env));
    if (req.method === 'GET') { const D = ((await env.SIPARIS.get('moda-degisim', 'json')) || []).filter((t) => t.eposta === e).slice(0, 30).map((t) => ({ id: t.id, no: t.no, urun: t.urun_ad, eski: t.eski, yeni: t.yeni, durum: t.durum, durum_ad: DURUM_AD[t.durum] || t.durum, t: t.t, kargo: t.kargo || null }));
      return j({ aktif: true, gun: +A.degisim_gun || 14, uygun: await degisimUygun(env, A, e, BASE, K), talepler: D }); }
    if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
    let v; try { v = JSON.parse((await req.text()).slice(0, 4000)); } catch (x) { return j({ hata: 'biçim' }, 400); }
    if (!(await hiz(env, req, 'moda-deg', 10))) return j({ hata: 'Kısa sürede çok fazla talep gönderildi. Lütfen biraz sonra tekrar deneyin.' }, 429);
    const U = await degisimUygun(env, A, e, BASE, K), x = U.find((y) => String(y.no) === String(v.no) && y.satir === v.satir);
    if (!x) return j({ hata: 'Bu ürün için değişim süresi dolmuş ya da sipariş uygun değil.' }, 422);
    if (x.talep) return j({ hata: 'Bu ürün için açık bir değişim talebiniz var.' }, 409);
    const yeni = x.secenekler.find((s) => s.ad === v.yeni); if (!yeni) return j({ hata: 'Yeni bedeni seçin.' }, 422);
    if (!yeni.stokta) return j({ hata: 'Seçtiğiniz beden şu an stokta yok.' }, 409);
    const adet = Math.max(1, Math.min(x.adet, parseInt(v.adet, 10) || 1)), o = await env.SIPARIS.get('siparis:' + x.no, 'json'), k = (o.kalemler || []).find((y) => y.satir === x.satir);
    const t = { id: kimlik(), no: x.no, satir: x.satir, eski: String(k.anahtar).split('~')[0], yeni: String(k.anahtar).split('|')[0] + '|' + yeni.ad, adet, urun_ad: x.urun, neden: temizCok(v.neden, 500), eposta: e, ad: temiz(u.ad || (o.musteri && o.musteri.ad), 120), durum: 'talep', t: new Date().toISOString(), gecmis: [{ t: new Date().toISOString(), m: 'Talep oluşturuldu (müşteri)' }] };
    const D = (await env.SIPARIS.get('moda-degisim', 'json')) || []; D.unshift(t); await env.SIPARIS.put('moda-degisim', JSON.stringify(D.slice(0, 3000)));
    o.gecmis = [...(o.gecmis || []), { t: t.t, m: `Beden değişimi talebi: ${x.beden} → ${yeni.beden} (${adet} adet)`, k: 'Müşteri' }]; await env.SIPARIS.put('siparis:' + x.no, JSON.stringify(o));
    return j({ ok: true, id: t.id });
  }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}

// ---------- Panel ----------
const tabloAl = (t) => ({ id: temiz(t.id, 24).replace(/[^\w-]/g, '') || 'T' + kimlik(), ad: temiz(t.ad, 80) || 'Beden tablosu', urunler: (Array.isArray(t.urunler) ? t.urunler : []).map((x) => temiz(x, 160)).filter(Boolean).slice(0, 500), kategoriler: (Array.isArray(t.kategoriler) ? t.kategoriler : []).map((x) => temiz(x, 80)).filter(Boolean).slice(0, 50),
  sutunlar: (Array.isArray(t.sutunlar) ? t.sutunlar : []).map((x) => temiz(x, 30)).filter(Boolean).slice(0, 10),
  satirlar: (Array.isArray(t.satirlar) ? t.satirlar : []).slice(0, 30).map((r) => { const ar = (a) => (Array.isArray(a) && a.length === 2 && sayi(a[0]) > 0 && sayi(a[1]) >= sayi(a[0]) ? [sayi(a[0]), sayi(a[1])] : null);
    return { beden: temiz(r.beden, 20), degerler: (Array.isArray(r.degerler) ? r.degerler : []).slice(0, 10).map((x) => temiz(x, 30)), boy: ar(r.boy), kilo: ar(r.kilo) }; }).filter((r) => r.beden), not: temizCok(t.not, 500) });
const seriAl = (s) => ({ id: temiz(s.id, 24).replace(/[^\w-]/g, '') || 'S' + kimlik(), ad: temiz(s.ad, 60) || 'Seri', aktif: s.aktif !== false, oranlar: oranOku(s.oranlar), urunler: (Array.isArray(s.urunler) ? s.urunler : []).map((x) => temiz(x, 160)).filter(Boolean).slice(0, 500), kategoriler: (Array.isArray(s.kategoriler) ? s.kategoriler : []).map((x) => temiz(x, 80)).filter(Boolean).slice(0, 50), min_seri: Math.max(0, Math.min(999, parseInt(s.min_seri, 10) || 0)), indirim: Math.max(0, Math.min(90, sayi(s.indirim))) });
async function bildir(env, t, konu, govde) { if (!t.eposta) return; try { await pazarlamaEpostasi(env, { kime: t.eposta, konu, govde: `<h1 style="font-size:21px;margin:0 0 10px">${esc(konu)}</h1><p style="margin:0 0 6px">Merhaba ${esc(String(t.ad || '').split(' ')[0])},</p>${govde}<p style="margin:14px 0 0;font-size:14px;color:#4a5560">Sipariş no: #${esc(t.no)} · ${esc(t.urun_ad)}</p>${epostaDugme(SITE + '/hesabim', 'Hesabıma git')}`, alt: '' }); } catch (e) {} }
export async function modaPanel(req, env, p, j, BASE) {
  if (p !== '/apps/fashion' && !p.startsWith('/apps/fashion/')) return null;
  let v = {}; if (['PUT', 'PATCH', 'POST'].includes(req.method)) { const t = await req.text(); if (t) { try { v = JSON.parse(t); } catch (e) { return j({ hata: 'biçim' }, 400); } } }
  if (p === '/apps/fashion' && req.method === 'GET') { const A = await modaAyar(env, true), D = (await env.SIPARIS.get('moda-degisim', 'json')) || [];
    return j({ data: { ayar: A, ozellikler: OZELLIKLER, bakim: BAKIM, tablolar: (await env.SIPARIS.get('moda-tablolar', 'json')) || [], bekleyen_degisim: D.filter((t) => ['talep', 'onaylandi', 'urun_geldi'].includes(t.durum)).length } }); }
  if (p === '/apps/fashion' && req.method === 'PUT') {
    const A = await modaAyar(env, true), Y = {};
    if (v.aktif !== undefined) { Y.aktif = !!v.aktif; if (Y.aktif && !A.kurulu) Y.kurulu = new Date().toISOString(); }
    if (v.ozellik) Y.ozellik = { ...A.ozellik, ...Object.fromEntries(OZELLIKLER.filter((x) => v.ozellik[x.k] !== undefined).map((x) => [x.k, !!v.ozellik[x.k]])) };
    if (v.degisim_gun !== undefined) Y.degisim_gun = Math.max(1, Math.min(90, parseInt(v.degisim_gun, 10) || 14));
    if (v.degisim_metni !== undefined) Y.degisim_metni = temizCok(v.degisim_metni, 1500) || VAR.degisim_metni;
    if (v.kalip_metin) Y.kalip_metin = { ...A.kalip_metin, ...Object.fromEntries(['dar', 'normal', 'bol'].filter((k) => v.kalip_metin[k] !== undefined).map((k) => [k, temiz(v.kalip_metin[k], 200) || KALIP[k]])) };
    if (Array.isArray(v.seriler)) { const S = v.seriler.slice(0, 30).map(seriAl); for (const s of S) if (!Object.keys(s.oranlar).length) return j({ hata: `“${s.ad}”: oranları “S:1, M:2, L:2” biçiminde yazın.` }, 422); Y.seriler = S; }
    return j({ data: await ayarYaz(env, Y) });
  }
  if (p === '/apps/fashion/tables' && req.method === 'PUT') { const T = (Array.isArray(v.tablolar) ? v.tablolar : []).slice(0, 50).map(tabloAl); for (const t of T) if (!t.satirlar.length) return j({ hata: `“${t.ad}”: en az bir beden satırı ekleyin.` }, 422); await env.SIPARIS.put('moda-tablolar', JSON.stringify(T)); return j({ data: T }); }
  let m = p.match(/^\/apps\/fashion\/product\/([a-z0-9-]{2,160})$/);
  if (m) { const k = 'moda-urun:' + m[1];
    if (req.method === 'GET') return j({ data: (await env.SIPARIS.get(k, 'json')) || {} });
    if (req.method === 'PUT') { const b = { model: temiz(v.model, 160), kumas: temiz(v.kumas, 200), kalip: ['dar', 'normal', 'bol'].includes(v.kalip) ? v.kalip : '', kalip_not: temiz(v.kalip_not, 200), bakim: (Array.isArray(v.bakim) ? v.bakim : []).filter((x) => BAKIM[x]).slice(0, 12) };
      if (!b.model && !b.kumas && !b.kalip && !b.bakim.length) await env.SIPARIS.delete(k); else await env.SIPARIS.put(k, JSON.stringify(b)); return j({ data: b }); }
    return j({ hata: 'yöntem' }, 405); }
  if (p === '/apps/fashion/exchanges' && req.method === 'GET') return j({ data: ((await env.SIPARIS.get('moda-degisim', 'json')) || []).slice(0, 500) });
  m = p.match(/^\/apps\/fashion\/exchanges\/([a-z0-9]{6,30})$/);
  if (m && req.method === 'PATCH') {
    const D = (await env.SIPARIS.get('moda-degisim', 'json')) || [], t = D.find((x) => x.id === m[1]); if (!t) return j({ hata: 'Talep bulunamadı.' }, 404);
    const A = await modaAyar(env), simdi = new Date().toISOString(), not = temizCok(v.not, 800), log = (mm) => t.gecmis.push({ t: simdi, m: mm });
    if (v.islem === 'onay') { if (t.durum !== 'talep') return j({ hata: 'Yalnız yeni talep onaylanabilir.' }, 409);
      const K = await katalogOku(env), [s, d] = t.yeni.split('|'), U = urunDisa(s, BASE, K), vv = U && (U.variants || []).find((y) => y.variant_name === d);
      if (!vv || !vv.in_stock || (vv.stock != null && vv.stock < t.adet)) return j({ hata: 'Yeni beden stokta yok; önce stok girin ya da talebi reddedin.' }, 409);
      await stokDus(env, [[t.yeni, t.adet]], BASE, -1); t.ayrildi = true; t.durum = 'onaylandi'; log('Onaylandı; yeni beden stoktan ayrıldı');
      await bildir(env, t, 'Beden değişimi talebiniz onaylandı', `<p style="margin:0 0 10px">${esc(t.eski.split('|')[1] || '')} → <b>${esc(t.yeni.split('|')[1] || '')}</b> değişim talebiniz onaylandı.</p><p style="margin:0;white-space:pre-wrap">${esc(not || A.degisim_metni)}</p>`); }
    else if (v.islem === 'geldi') { if (!['onaylandi'].includes(t.durum)) return j({ hata: 'Önce talebi onaylayın.' }, 409); await stokDus(env, [[t.eski, t.adet]], BASE, +1); t.durum = 'urun_geldi'; log('Eski ürün ulaştı; stoğa eklendi');
      await bildir(env, t, 'Gönderdiğiniz ürün bize ulaştı', '<p style="margin:0">Değişim için gönderdiğiniz ürün bize ulaştı. Yeni bedeniniz en kısa sürede kargoya verilecek.</p>'); }
    else if (v.islem === 'gonder') { if (!['onaylandi', 'urun_geldi'].includes(t.durum)) return j({ hata: 'Önce talebi onaylayın.' }, 409); t.kargo = { firma: temiz(v.firma, 60), no: temiz(v.takip, 80) }; t.durum = 'gonderildi'; log('Yeni beden gönderildi' + (t.kargo.no ? ' · ' + t.kargo.firma + ' ' + t.kargo.no : ''));
      await bildir(env, t, 'Yeni bedeniniz kargoya verildi', `<p style="margin:0">Yeni bedeniniz (<b>${esc(t.yeni.split('|')[1] || '')}</b>) kargoya verildi.${t.kargo.no ? ` Kargo: ${esc(t.kargo.firma || '')} · Takip no: <b>${esc(t.kargo.no)}</b>` : ''}</p>`); }
    else if (v.islem === 'red') { if (['gonderildi', 'reddedildi'].includes(t.durum)) return j({ hata: 'Bu talep kapanmış.' }, 409); if (t.ayrildi) { await stokDus(env, [[t.yeni, t.adet]], BASE, +1); t.ayrildi = false; } t.durum = 'reddedildi'; log('Reddedildi' + (not ? ': ' + not : ''));
      await bildir(env, t, 'Beden değişimi talebiniz hakkında', `<p style="margin:0">Beden değişimi talebinizi bu kez karşılayamıyoruz.${not ? '<br>' + esc(not) : ''}</p>`); }
    else return j({ hata: 'islem: onay | geldi | gonder | red' }, 422);
    await env.SIPARIS.put('moda-degisim', JSON.stringify(D));
    try { const o = await env.SIPARIS.get('siparis:' + t.no, 'json'); if (o) { o.gecmis = [...(o.gecmis || []), { t: simdi, m: 'Beden değişimi: ' + (DURUM_AD[t.durum] || t.durum), k: 'Panel' }]; await env.SIPARIS.put('siparis:' + t.no, JSON.stringify(o)); } } catch (e) {}
    return j({ data: t });
  }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}

// ---------- Zamanlanmış: bedene göre "gelince haber ver" ----------
// "haber:<slug>" [{ e, v, t }] kayıtlarından stoğa giren seçenek (ya da seçeneksiz ürün) için e-posta gönderir, kaydı siler. Bir çalışmada en çok 150 e-posta.
export async function modaStokBildir(env, BASE) {
  const A = await modaAyar(env); if (!acik(A, 'beden_haber')) return 0;
  const K = await katalogOku(env); let gonderilen = 0, c;
  do {
    const r = await env.SIPARIS.list({ prefix: 'haber:', cursor: c }); c = r.list_complete ? null : r.cursor;
    for (const k of r.keys) {
      if (gonderilen >= 150) return gonderilen;
      const slug = k.name.slice(6), L = (await env.SIPARIS.get(k.name, 'json')) || []; if (!L.length) continue;
      const U = urunDisa(slug, BASE, K); if (!U || !U.active) continue;
      const stokta = (vn) => { const x = vn ? (U.variants || []).find((y) => y.variant_name === vn) : (U.variants || [])[0]; return !!(x && x.in_stock); };
      const kalan = [];
      for (const x of L) {
        if (gonderilen >= 150 || !stokta(x.v)) { kalan.push(x); continue; }
        const url = SITE + '/' + encodeURI(slug) + (x.v ? '?s=' + encodeURIComponent(x.v) : '');
        const r2 = await pazarlamaEpostasi(env, { kime: x.e, konu: 'Beklediğiniz ürün stokta: ' + U.name, govde: `<h1 style="font-size:21px;margin:0 0 10px">Beklediğiniz ürün stokta</h1><p style="margin:0">Haber vermemizi istediğiniz <b>${esc(U.name)}${x.v ? ' – ' + esc(x.v) : ''}</b> yeniden stokta. Stok sınırlı olabilir.</p>${epostaDugme(url, 'Ürüne git')}`, alt: 'Bu e-postayı ürün sayfasında “Gelince haber ver” talebinde bulunduğunuz için aldınız.<br>' });
        if (r2 && r2.ok) gonderilen++; else kalan.push(x);
      }
      if (kalan.length !== L.length) { if (kalan.length) await env.SIPARIS.put(k.name, JSON.stringify(kalan)); else await env.SIPARIS.delete(k.name); }
    }
  } while (c);
  return gonderilen;
}
