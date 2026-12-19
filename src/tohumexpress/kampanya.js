// Kampanyalar (ikas "İndirimler › Kampanyalar / Kuponlar" karşılığı). Hesap her zaman sunucuda yapılır.
// KV "kampanyalar" [kampanya…]; "kupon:<KOD>" { kod, kampanya, kullanim, limit, kisi, olusturma } (kampanyaya bağlı kupon);
//    "kmp-k:<id>:<eposta>" [zaman…] (kişi/dönem limiti); "kpn-k:<KOD>:<eposta>" sayı (kupon müşteri limiti)
// Kampanya: { id, tip:'otomatik'|'kod', baslik, aktif, tur:'yuzde'|'tutar'|'kargo'|'xaly', oran, katli:[{esik,deger}]|null,
//   xaly:{al,kazan,oran}, ekKargo, kapsam:{tur:'tum'|'belirli', urunler:[], kategoriler:[]}, indirimliDahil,
//   gerek:{minTutar,maxTutar,minAdet,maxAdet}, limit:{toplam,kisi,donemGun,donemAdet}, musteri:{tur:'hepsi'|'belirli', epostalar:[], sadeceUye},
//   birlesir, baslangic, bitis, kullanim, kuponlar:[KOD], olusturma }
import { katalogOku, urunDisa } from './katalog-api.js';
import { segmentteMi } from './segment.js';
import { teklifIndirimi } from './capraz.js';
import { appAyar, bayiHesap, davetKampanyaId, davetKontrol } from './uygulama-ek.js';
import { asortiHesap } from './moda.js';
// Ek: adet:{ hesap:'urun'|'toplam', deger:'yuzde'|'tutar', kademeler:[{adet, deger}] } (adede göre indirim: aynı üründen ya da kapsamdaki toplam adet kademesi)
// Ek: hediye:{ urun, oran } (sepete indirimli / ücretsiz ürün; ürün sepetteyse 1 adedine), musteri.tur 'segment' + segmentler:[id]

const ANAHTAR = 'kampanyalar';
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
const ep = (e) => String(e || '').trim().toLowerCase();
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const kodTemiz = (k) => String(k || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
export async function kampanyalar(env) { return ((await env.SIPARIS.get(ANAHTAR, 'json')) || []).filter((k) => k && k.id); }
const kaydet = (env, L) => env.SIPARIS.put(ANAHTAR, JSON.stringify(L.slice(0, 300)));

// Kampanya bir koda bağlı kupon mu? (eski "genel" kuponlar cuzdan.js'te kalır)
export async function kampanyaKuponu(env, kod) { const K = kodTemiz(kod); if (!K) return null; const k = await env.SIPARIS.get('kupon:' + K, 'json'); if (k && k.davet) { const id = await davetKampanyaId(env); return id ? { ...k, kampanya: id } : null; } return k && k.kampanya ? k : null; } // davet kodu: Arkadaşını getir › arkadaşa kampanya

const tarihteMi = (c, t) => (!c.baslangic || Date.parse(c.baslangic) <= t) && (!c.bitis || Date.parse(c.bitis) >= t);
const katliDeger = (c, taban) => { if (!c.katli || !c.katli.length) return +c.oran || 0; let d = 0; [...c.katli].sort((a, b) => a.esik - b.esik).forEach((x) => { if (taban >= +x.esik) d = +x.deger; }); return d; };

// Sepet satırlarını katalogla zenginleştir: kategori, alt kategoriler, indirimli mi
function zengin(kalemler, BASE, K) {
  return kalemler.map((x) => { const slug = String(x.anahtar).split('|')[0], u = urunDisa(slug, BASE, K) || {}; const v = (u.variants || []).find((y) => String(x.anahtar).includes('|') ? y.variant_name === String(x.anahtar).split('|')[1] : true) || {};
    return { ...x, slug, kat: [u.category, ...(u.subcategories || [])].filter(Boolean).map((k) => String(k).toLowerCase()), indirimli: !!(v.list_price && v.list_price > v.price) }; });
}
const kapsamda = (c, x) => { if (!c.indirimliDahil && x.indirimli) return false; const k = c.kapsam || {}; if (k.tur !== 'belirli') return true;
  return (k.urunler || []).includes(x.slug) || (k.kategoriler || []).some((kt) => x.kat.includes(String(kt).toLowerCase())); };

const kisiEposta = (ctx) => (ctx.uye && ctx.uye.dogrulandi !== false && ep(ctx.uye.eposta)) || ep(ctx.eposta);
// Tek kampanyanın bu sepete etkisi; uygun değilse { hata } döner
async function etki(env, c, ctx, kupon) {
  const t = Date.now(), e0 = ep(ctx.eposta), g = c.gerek || {}, l = c.limit || {}, m = c.musteri || {};
  if (!c.aktif) return { hata: 'Bu kampanya şu an geçerli değil.' };
  if (!tarihteMi(c, t)) return { hata: c.baslangic && Date.parse(c.baslangic) > t ? 'Bu kampanya henüz başlamadı.' : 'Bu kampanyanın süresi doldu.' };
  if (m.sadeceUye && !ctx.uye) return { hata: 'Bu kampanyadan yalnız üyeler yararlanabilir; giriş yapın.' };
  // Kişiye özel kampanyalar: yazılan e-postaya değil, giriş yapmış ve e-postası doğrulanmış üyenin e-postasına bakılır (başkasının adına kullanım ve liste sorgulama olmaz)
  const ue = ctx.uye && ctx.uye.dogrulandi !== false ? ep(ctx.uye.eposta) : '';
  const e = kisiEposta(ctx); // kişi başı sınırlar: giriş yapmış doğrulanmış üyede üyenin e-postası, misafirde yazılan e-posta
  if ((m.tur === 'belirli' || m.tur === 'segment') && !ue) return { hata: 'Bu kampanya üyelere özeldir; e-postası doğrulanmış hesabınızla giriş yapın.' };
  if (m.tur === 'belirli' && !(m.epostalar || []).map(ep).includes(ue)) return { hata: 'Bu kampanya sizin için tanımlı değil.' };
  if (m.tur === 'segment' && !(await segmentteMi(env, m.segmentler || [], ue, ctx.BASE))) return { hata: 'Bu kampanya sizin için tanımlı değil.' };
  const adet = ctx.kalemler.reduce((s, x) => s + (+x.adet || 0), 0), ara = ctx.ara;
  if (+g.minTutar > 0 && ara < +g.minTutar) return { hata: 'Bu kampanya ' + yuv(g.minTutar).toLocaleString('tr-TR') + ' TL ve üzeri alışverişte geçerli.' };
  if (+g.maxTutar > 0 && ara > +g.maxTutar) return { hata: 'Bu kampanya ' + yuv(g.maxTutar).toLocaleString('tr-TR') + ' TL altındaki alışverişlerde geçerli.' };
  if (+g.minAdet > 0 && adet < +g.minAdet) return { hata: 'Bu kampanya için sepette en az ' + g.minAdet + ' ürün olmalı.' };
  if (+g.maxAdet > 0 && adet > +g.maxAdet) return { hata: 'Bu kampanya en çok ' + g.maxAdet + ' ürünlük sepetlerde geçerli.' };
  if (+l.toplam > 0 && (+c.kullanim || 0) >= +l.toplam) return { hata: 'Bu kampanyanın kullanım hakkı doldu.' };
  if ((+l.kisi > 0 || +l.donemAdet > 0) && e) {
    const Z = (await env.SIPARIS.get('kmp-k:' + c.id + ':' + e, 'json')) || [];
    if (+l.kisi > 0 && Z.length >= +l.kisi) return { hata: 'Bu kampanyayı kullanım hakkınızı doldurdunuz.' };
    if (+l.donemAdet > 0 && Z.filter((z) => t - z < (+l.donemGun || 30) * 864e5).length >= +l.donemAdet) return { hata: 'Bu kampanyayı bu dönem için kullandınız; daha sonra tekrar deneyin.' };
  }
  if (kupon) {
    if (+kupon.limit > 0 && (+kupon.kullanim || 0) >= +kupon.limit) return { hata: 'Bu kuponun kullanım hakkı doldu.' };
    if (+kupon.kisi > 0) { if (!e) return { hata: 'Kuponu kullanmak için önce e-posta adresinizi yazın.' }; if ((+(await env.SIPARIS.get('kpn-k:' + kupon.kod + ':' + e)) || 0) >= +kupon.kisi) return { hata: 'Bu kuponu kullanım hakkınızı doldurdunuz.' }; }
  }
  const hd = c.hediye && c.hediye.urun ? c.hediye : null, hk = hd ? ctx.kalemler.find((x) => x.slug === hd.urun) : null;
  const U = ctx.kalemler.filter((x) => x !== hk && kapsamda(c, x) && !(ctx.haric && x.anahtar === ctx.haric)), taban = yuv(U.reduce((s, x) => s + x.birim * x.adet, 0));
  let tutar = 0, kargo = !!c.ekKargo;
  if (c.tur === 'kargo') kargo = true;
  else if (c.tur === 'hediye') { if (!U.length && !hk) return { hata: 'Sepetinizde bu kampanyaya dahil ürün yok.' }; }
  else {
    if (!U.length) return { hata: 'Sepetinizde bu kampanyaya dahil ürün yok.' };
    if (c.tur === 'yuzde') tutar = taban * katliDeger(c, taban) / 100;
    else if (c.tur === 'tutar') tutar = Math.min(katliDeger(c, taban), taban);
    else if (c.tur === 'adet') { const A = c.adet || {}, Kd = [...(A.kademeler || [])].filter((k) => +k.adet > 0 && +k.deger > 0).sort((a, b) => a.adet - b.adet);
      const kad = (n) => { let d = 0; Kd.forEach((k) => { if (n >= +k.adet) d = +k.deger; }); return d; };
      const sat = (y, d) => (A.deger === 'tutar' ? Math.min(d, y.birim) * y.adet : y.birim * y.adet * Math.min(d, 100) / 100);
      if (A.hesap === 'toplam') { const n = U.reduce((t, y) => t + (+y.adet || 0), 0), d = kad(n); if (d) U.forEach((y) => { tutar += sat(y, d); }); }
      else { const G = {}; U.forEach((y) => { (G[y.slug] = G[y.slug] || []).push(y); }); Object.values(G).forEach((L) => { const d = kad(L.reduce((t, y) => t + (+y.adet || 0), 0)); if (d) L.forEach((y) => { tutar += sat(y, d); }); }); }
      if (!tutar) { const ilk = Kd[0]; return { hata: ilk ? (A.hesap === 'toplam' ? 'Bu kampanya kapsamdaki ürünlerden toplam ' : 'Bu kampanya aynı üründen ') + ilk.adet + ' adet ve üzeri alımda geçerli.' : 'Bu kampanya sepetinize uygulanamadı.' }; } }
    else if (c.tur === 'xaly') { const x = c.xaly || {}, al = Math.max(1, +x.al || 1), kz = Math.max(1, +x.kazan || 1), or = Math.min(100, Math.max(1, +x.oran || 100));
      const B = []; U.forEach((y) => { for (let i = 0; i < Math.min(+y.adet, 200); i++) B.push(y.birim); }); B.sort((a, b) => b - a);
      // X al Y öde: her (al+kazan) adette 'kazan' adet ücretsiz/indirimli; indirim sepetteki EN UCUZ ürünlere uygulanır (ör. 5 üründe en ucuz 1 ürün)
      const bedava = Math.floor(B.length / (al + kz)) * kz; for (let j = B.length - bedava; j < B.length; j++) tutar += B[j] * or / 100;
      if (!tutar) return { hata: 'Bu kampanya için ' + (al + kz) + ' adet uygun ürün gerekir.' }; }
  }
  if (hk) tutar += hk.birim * Math.min(100, Math.max(1, +hd.oran || 100)) / 100;
  tutar = yuv(tutar); const oneri = hd && !hk ? { urun: hd.urun, oran: Math.min(100, Math.max(1, +hd.oran || 100)) } : null;
  if (!(tutar > 0) && !kargo && !oneri) return { hata: 'Bu kampanya sepetinize uygulanamadı.' };
  return { id: c.id, baslik: c.baslik, tutar, kargo, birlesir: !!c.birlesir, kod: kupon ? kupon.kod : null, oneri, kalem: [...U, ...(hk ? [hk] : [])].map((x) => x.anahtar) };
}

// Sepete uygulanacak kampanyalar: { indirim, kargoBedava, uygulanan:[{id,baslik,tutar,kargo,kod}], kupon_hata, kupon_ok }
// haric: çapraz satış teklifiyle zaten indirimli eklenen satır (kampanya indirimi ona ikinci kez uygulanmaz)
export async function kampanyaHesapla(env, BASE, { kalemler, ara, kargo, eposta, uye, kod, haric }) {
  const L = await kampanyalar(env); const out = { indirim: 0, kargoBedava: false, uygulanan: [], kupon_hata: null, kupon_ok: false, kisi_eposta: kisiEposta({ uye, eposta }) };
  const by = uye && kalemler.length ? await bayiHesap(env, uye, zengin(kalemler, BASE, await katalogOku(env)), ara) : null; // Uygulamalar › Bayi / toptan fiyat (kategori kuralları için kalemler zenginleştirilir)
  if (by && by.hata) out.bayi_hata = by.hata;
  if (by && !by.birlesir) { if (kod) out.kupon_hata = 'Bayi fiyatıyla verilen siparişlerde kupon ve kampanya kullanılamaz.'; if (by.tutar > 0) { out.uygulanan = [by]; out.indirim = yuv(Math.min(ara, by.tutar)); } out.bayi = true; out.bayiTek = true; return out; }
  const asr = kalemler.length ? await asortiHesap(env, kalemler, BASE) : null; // Uygulamalar › Moda: tam seri indirimi
  if ((!L.length && !by && !asr) || !kalemler.length) { if (kod) out.kupon_hata = 'Kupon kodu geçersiz.'; return out; }
  const K = await katalogOku(env), ctx = { kalemler: zengin(kalemler, BASE, K), ara, eposta, uye, BASE, haric: haric || null };
  let kodR = null;
  if (kod) { const kp = await kampanyaKuponu(env, kod), c = kp && L.find((x) => x.id === kp.kampanya);
    const dk = kp && kp.davet ? await davetKontrol(env, kp, ctx.eposta, ara) : null;
    if (dk && dk.hata) out.kupon_hata = dk.hata; else if (!c) out.kupon_hata = 'Kupon kodu geçersiz.'; else { const r = await etki(env, c, ctx, kp); if (r.hata) out.kupon_hata = r.hata; else { kodR = r; out.kupon_ok = true; } } }
  const adetAcik = (await appAyar(env, 'adet')).aktif !== false; // Uygulamalar › Adede göre indirim kapalıysa bu tür uygulanmaz
  const oto = []; for (const c of L.filter((x) => x.tip !== 'kod' && (adetAcik || x.tur !== 'adet'))) { const r = await etki(env, c, ctx, null); if (!r.hata) oto.push(r); }
  const deger = (r) => r.tutar + (r.kargo ? +kargo || 0 : 0); oto.sort((a, b) => deger(b) - deger(a));
  // Kuponla girilen kampanya önce; diğerleri yalnız ikisi de "birleştirilebilir" ise eklenir
  // Ayrıca: sepette başka ürünlere uygulanan kampanya (ör. saksıda adet indirimi + bitki besininde 3 al 2 öde) her zaman birlikte geçer;
  // aynı ürüne iki indirim binmez (kullanıcı isteği, 19 Aralık 2026: başka kampanya/kod devreye girince adet indirimi kayboluyordu)
  const S = kodR ? [kodR] : oto.length ? [oto.shift()] : [];
  const ayri = (r) => r.kalem && r.kalem.length && !r.kargo && S.every((z) => z.kalem && !z.kargo && !z.kalem.some((k) => r.kalem.includes(k)));
  oto.forEach((r) => { if (S.some((z) => z.id === r.id)) return; if ((S[0] && S[0].birlesir && r.birlesir) || ayri(r)) S.push(r); });
  out.oneriler = S.filter((r) => r.oneri).map((r) => ({ kampanya: r.baslik, ...r.oneri }));
  if (by && by.tutar > 0) { S.push(by); out.bayi = true; }
  if (asr) S.push(asr);
  out.uygulanan = S; out.kargoBedava = S.some((r) => r.kargo); out.indirim = yuv(Math.min(ara, S.reduce((s, r) => s + r.tutar, 0)));
  return out;
}

// Sipariş kaydında kullanım sayılır; iptalde geri alınır
export async function kampanyaKullan(env, o, yon = 1) {
  try {
    const R = o.kampanyalar || []; if (!R.length) return; const e = ep(o.kmp_eposta || (o.musteri && o.musteri.eposta)), L = await kampanyalar(env); let d = false;
    for (const r of R) {
      const c = L.find((x) => x.id === r.id); if (c) { c.kullanim = Math.max(0, (+c.kullanim || 0) + yon); d = true; }
      if (e) { const k = 'kmp-k:' + r.id + ':' + e, Z = (await env.SIPARIS.get(k, 'json')) || []; if (yon > 0) Z.push(Date.now()); else Z.pop(); await env.SIPARIS.put(k, JSON.stringify(Z.slice(-100)), { expirationTtl: 3 * 365 * 86400 }); }
      if (r.kod) { const kp = await env.SIPARIS.get('kupon:' + r.kod, 'json'); if (kp) { kp.kullanim = Math.max(0, (+kp.kullanim || 0) + yon); await env.SIPARIS.put('kupon:' + r.kod, JSON.stringify(kp)); }
        if (e) { const k = 'kpn-k:' + r.kod + ':' + e; await env.SIPARIS.put(k, String(Math.max(0, (+(await env.SIPARIS.get(k)) || 0) + yon)), { expirationTtl: 3 * 365 * 86400 }); } }
    }
    if (d) await kaydet(env, L);
  } catch (e) {}
}

// Sepet: "bir sonraki kademe" ilerlemesi — POST /api/adet-ilerleme { kalemler:[[anahtar,adet]] }
// Her otomatik "adede göre" kampanya için (ürün bazlı hesapta her ürün grubu ayrı): şu anki adet, ulaşılan ve sonraki kademe
export async function adetIlerleme(req, env, BASE, j, birimFiyat) {
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  if (!(await appAyar(env, 'adet')).aktif) return j({ liste: [] });
  let v; try { v = JSON.parse((await req.text()).slice(0, 8000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const C = await adetListe(env); if (!C.length) return j({ liste: [] });
  const K = await katalogOku(env), kalemler = [];
  for (const x of (Array.isArray(v.kalemler) ? v.kalemler.slice(0, 60) : [])) { const b = birimFiyat(x[0], BASE, K); if (!b) continue; kalemler.push({ anahtar: String(x[0]).slice(0, 200), adet: Math.max(1, Math.min(999, parseInt(x[1], 10) || 1)), birim: b.price }); }
  const Z = zengin(kalemler, BASE, K), T = (await kampanyalar(env)).filter((c) => c.tur === 'adet'), out = [];
  for (const c0 of C) { const c = T.find((y) => y.baslik === c0.baslik && JSON.stringify(y.adet) === JSON.stringify(c0.a)); if (!c) continue;
    const A = c.adet || {}, Kd = [...(A.kademeler || [])].filter((k) => +k.adet > 0 && +k.deger > 0).sort((a, b) => a.adet - b.adet); if (!Kd.length) continue;
    const U = Z.filter((x) => kapsamda(c, x)); if (!U.length) continue;
    const gr = A.hesap === 'toplam' ? [[null, U]] : Object.entries(U.reduce((G, y) => { (G[y.slug] = G[y.slug] || []).push(y); return G; }, {}));
    for (const [sl, L] of gr) { const n = L.reduce((t, y) => t + y.adet, 0), simdi = [...Kd].reverse().find((k) => n >= +k.adet) || null, sonra = Kd.find((k) => n < +k.adet) || null;
      const u = sl ? urunDisa(sl, BASE, K) : null;
      out.push({ baslik: c.baslik, tur: A.deger === 'tutar' ? 'tutar' : 'yuzde', adet: n, simdi: simdi ? +simdi.deger : 0, simdi_adet: simdi ? +simdi.adet : 0, sonraki: sonra ? { adet: +sonra.adet, deger: +sonra.deger, eksik: +sonra.adet - n } : null, en_ust: +Kd[Kd.length - 1].adet, urun: u ? u.name : null, toplam: A.hesap === 'toplam' }); } }
  out.sort((a, b) => (a.sonraki ? a.sonraki.eksik : 1e9) - (b.sonraki ? b.sonraki.eksik : 1e9));
  return j({ liste: out.slice(0, 3) });
}

// Ödeme sayfası önizleme: POST /api/kampanya { kalemler:[[anahtar,adet]], eposta, kupon }
export async function kampanyaOnizle(req, env, BASE, j, uye, birimFiyat) {
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  let v; try { v = JSON.parse((await req.text()).slice(0, 8000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const K = await katalogOku(env), kalemler = [];
  for (const x of (Array.isArray(v.kalemler) ? v.kalemler.slice(0, 60) : [])) { const b = birimFiyat(x[0], BASE, K); if (!b) continue; kalemler.push({ anahtar: String(x[0]).slice(0, 200), adet: Math.max(1, Math.min(999, parseInt(x[1], 10) || 1)), birim: b.price }); }
  const ara = yuv(kalemler.reduce((s, x) => s + x.birim * x.adet, 0));
  const tkl = v.teklif ? await teklifIndirimi(env, v, kalemler, BASE) : null;
  const r = await kampanyaHesapla(env, BASE, { kalemler, ara, kargo: +v.kargo || 0, eposta: temiz(v.eposta, 160), uye, kod: v.kupon, haric: tkl ? tkl.kayit.urun : null });
  return j({ indirim: r.indirim, kargo_bedava: r.kargoBedava, satirlar: r.uygulanan.map((x) => ({ baslik: x.baslik, tutar: x.tutar, kargo: x.kargo, kod: x.kod })), kupon_hata: r.kupon_hata || (r.bayiTek && v.kupon ? 'Bayi fiyatıyla verilen siparişlerde kupon kullanılamaz.' : null), kupon_ok: r.kupon_ok, bayi_hata: r.bayi_hata || null, bayi: !!r.bayi, hediye_oneri: (r.oneriler || []).map((x) => { const u = urunDisa(x.urun, BASE, K); if (!u || !u.active) return null; const vv = (u.variants || []).find((y) => y.in_stock) || null; return vv ? { kampanya: x.kampanya, urun: x.urun, ad: u.name, gorsel: u.image || '', oran: x.oran, secenek: u.variants.length > 1 ? vv.variant_name : null, fiyat: vv.price } : null; }).filter(Boolean) });
}

// ---------- Panel API: /campaigns, /campaigns/:id, /campaign-coupons ----------
const disa = (c) => ({ ...c, kupon_sayisi: (c.kuponlar || []).length });
function al(v, eski) {
  const c = { ...(eski || {}) }, H = (m) => ({ hata: m });
  if (!eski) { c.tip = v.tip === 'kod' ? 'kod' : 'otomatik'; c.kullanim = 0; c.kuponlar = []; c.olusturma = new Date().toISOString(); }
  if (v.baslik != null) c.baslik = temiz(v.baslik, 100); if (!c.baslik) return H('Kampanya başlığını yazın.');
  if (v.tur != null) c.tur = ['yuzde', 'tutar', 'kargo', 'xaly', 'hediye', 'adet'].includes(v.tur) ? v.tur : 'yuzde';
  if (v.hediye !== undefined) c.hediye = v.hediye && v.hediye.urun ? { urun: temiz(v.hediye.urun, 120).split('|')[0], oran: Math.min(100, Math.max(1, +String(v.hediye.oran).replace(',', '.') || 100)) } : null;
  if (v.not !== undefined) c.not = temiz(v.not, 500);
  if (v.oran != null) c.oran = yuv(String(v.oran).replace(',', '.'));
  if (v.katli !== undefined) c.katli = Array.isArray(v.katli) && v.katli.length ? v.katli.slice(0, 10).map((x) => ({ esik: yuv(String(x.esik).replace(',', '.')), deger: yuv(String(x.deger).replace(',', '.')) })).filter((x) => x.esik >= 0 && x.deger > 0) : null;
  if (v.adet != null) c.adet = { hesap: v.adet.hesap === 'toplam' ? 'toplam' : 'urun', deger: v.adet.deger === 'tutar' ? 'tutar' : 'yuzde', kademeler: (Array.isArray(v.adet.kademeler) ? v.adet.kademeler : []).slice(0, 10).map((k) => ({ adet: Math.max(1, parseInt(k.adet, 10) || 0), deger: Math.max(0, Math.min(v.adet.deger === 'tutar' ? 1e6 : 100, +String(k.deger).replace(',', '.') || 0)) })).filter((k) => k.adet > 0 && k.deger > 0) };
  if (v.xaly != null) c.xaly = { al: Math.max(1, parseInt(v.xaly.al, 10) || 1), kazan: Math.max(1, parseInt(v.xaly.kazan, 10) || 1), oran: Math.min(100, Math.max(1, +v.xaly.oran || 100)) };
  for (const k of ['ekKargo', 'indirimliDahil', 'birlesir', 'aktif']) if (v[k] != null) c[k] = !!v[k];
  if (v.kapsam != null) c.kapsam = { tur: v.kapsam.tur === 'belirli' ? 'belirli' : 'tum', urunler: (v.kapsam.urunler || []).map((x) => temiz(x, 120)).slice(0, 300), kategoriler: (v.kapsam.kategoriler || []).map((x) => temiz(x, 80)).slice(0, 100) };
  const sayi = (x) => (x === '' || x == null ? 0 : Math.max(0, +String(x).replace(',', '.') || 0));
  if (v.gerek != null) c.gerek = { minTutar: sayi(v.gerek.minTutar), maxTutar: sayi(v.gerek.maxTutar), minAdet: sayi(v.gerek.minAdet), maxAdet: sayi(v.gerek.maxAdet) };
  if (v.limit != null) c.limit = { toplam: sayi(v.limit.toplam), kisi: sayi(v.limit.kisi), donemGun: sayi(v.limit.donemGun), donemAdet: sayi(v.limit.donemAdet) };
  if (v.musteri != null) c.musteri = { segmentler: (Array.isArray(v.musteri.segmentler) ? v.musteri.segmentler : []).map((x) => temiz(x, 20)).slice(0, 20), tur: ['belirli', 'segment'].includes(v.musteri.tur) ? v.musteri.tur : 'hepsi', epostalar: (v.musteri.epostalar || []).map(ep).filter((x) => /@/.test(x)).slice(0, 2000), sadeceUye: !!v.musteri.sadeceUye };
  for (const [a, b] of [['baslangic', 'baslangic'], ['bitis', 'bitis']]) if (v[a] !== undefined) { if (!v[a]) c[b] = null; else { const t = Date.parse(v[a]); if (isNaN(t)) return H('Tarih biçimi hatalı.'); c[b] = new Date(t).toISOString(); } }
  if (c.baslangic && c.bitis && Date.parse(c.bitis) <= Date.parse(c.baslangic)) return H('Bitiş tarihi başlangıçtan sonra olmalı.');
  // Geri sayım sayacı (sitede kampanya bitişine kadar): yerler urun|kategori|sepet|serit, görünüm kutu|sade
  if (v.sayac !== undefined) { const y = v.sayac || {}; c.sayac = { aktif: !!y.aktif, yerler: (Array.isArray(y.yerler) ? y.yerler : []).filter((x) => ['urun', 'kategori', 'sepet', 'serit'].includes(x)), metin: temiz(y.metin, 90) || 'Kampanyanın bitmesine', renk: /^#[0-9a-f]{6}$/i.test(y.renk || '') ? y.renk : '#ffffff', arka: /^#[0-9a-f]{6}$/i.test(y.arka || '') ? y.arka : '#b42318', gorunum: y.gorunum === 'sade' ? 'sade' : 'kutu' };
    if (c.sayac.aktif && !c.bitis) return H('Geri sayım için kampanyaya bitiş tarihi girin.'); if (c.sayac.aktif && !c.sayac.yerler.length) return H('Geri sayımın görüneceği en az bir yer seçin.'); }
  if (c.tur === 'yuzde' && !c.katli && !(c.oran > 0 && c.oran <= 100)) return H('İndirim oranı %1 ile %100 arasında olmalı.');
  if (c.tur === 'tutar' && !c.katli && !(c.oran > 0)) return H('İndirim tutarını yazın.');
  if (c.tur === 'hediye' && !(c.hediye && c.hediye.urun)) return H('Sepete eklenecek ürünü seçin.');
  if (c.tur === 'adet' && !(c.adet && c.adet.kademeler && c.adet.kademeler.length)) return H('En az bir adet kademesi girin (ör. 10 adet ve üzeri %5).');
  if (c.musteri && c.musteri.tur === 'segment' && !c.musteri.segmentler.length) return H('En az bir müşteri segmenti seçin.');
  if (c.aktif == null) c.aktif = true;
  return { c };
}
export async function kampanyaApi(req, env, p, j) {
  if (!/^\/(campaigns|campaign-coupons)(\/|$)/.test(p)) return null;
  const L = await kampanyalar(env);
  let v = {}; if (['POST', 'PATCH'].includes(req.method)) { try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); } }
  if (p === '/campaigns' && req.method === 'GET') return j({ data: L.map(disa) });
  if (p === '/campaigns' && req.method === 'POST') { const r = al(v); if (r.hata) return j({ hata: r.hata }, 422); r.c.id = 'K' + Date.now().toString(36).toUpperCase(); L.unshift(r.c); await kaydet(env, L); return j({ data: disa(r.c) }, 201); }
  // Kuponlar: GET /campaign-coupons (hepsi), POST /campaign-coupons { kampanya, kodlar:[…] | adet, onek, limit, kisi }, DELETE /campaign-coupons/:KOD
  if (p === '/campaign-coupons' && req.method === 'GET') {
    const kodlar = L.flatMap((c) => (c.kuponlar || []).map((k) => [k, c])); const D = await Promise.all(kodlar.map(([k]) => env.SIPARIS.get('kupon:' + k, 'json')));
    return j({ data: kodlar.map(([k, c], i) => ({ kod: k, kampanya: c.id, kampanya_baslik: c.baslik, kullanim: +(D[i] && D[i].kullanim) || 0, limit: +(D[i] && D[i].limit) || 0, kisi: +(D[i] && D[i].kisi) || 0 })).filter((x, i) => D[i]) });
  }
  if (p === '/campaign-coupons' && req.method === 'POST') {
    const c = L.find((x) => x.id === v.kampanya); if (!c || c.tip !== 'kod') return j({ hata: 'İndirim kodu türünde bir kampanya seçin.' }, 422);
    let kodlar = (Array.isArray(v.kodlar) ? v.kodlar : []).map(kodTemiz).filter((k) => k.length >= 3);
    if (!kodlar.length && +v.adet > 0) { const H = 'ABCDEFGHJKLMNPRSTUVYZ23456789', on = kodTemiz(v.onek || ''); for (let i = 0; i < Math.min(500, +v.adet); i++) kodlar.push(on + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => H[b % H.length]).join('')); }
    if (!kodlar.length) return j({ hata: 'Kupon kodu yazın (en az 3 karakter; harf, rakam, tire).' }, 422);
    const ok = [], var_ = [];
    for (const k of [...new Set(kodlar)]) { if (await env.SIPARIS.get('kupon:' + k)) { var_.push(k); continue; } await env.SIPARIS.put('kupon:' + k, JSON.stringify({ kod: k, kampanya: c.id, kullanim: 0, limit: Math.max(0, parseInt(v.limit, 10) || 0), kisi: Math.max(0, parseInt(v.kisi, 10) || 0), olusturma: new Date().toISOString() })); ok.push(k); }
    c.kuponlar = [...(c.kuponlar || []), ...ok].slice(-2000); await kaydet(env, L);
    return j({ data: { eklenen: ok, zaten_var: var_ } }, 201);
  }
  const mk = p.match(/^\/campaign-coupons\/([A-Za-z0-9-]{1,24})$/);
  if (mk && req.method === 'DELETE') { const k = kodTemiz(mk[1]), kp = await env.SIPARIS.get('kupon:' + k, 'json'); if (!kp || !kp.kampanya) return j({ hata: 'Kupon bulunamadı.' }, 404); await env.SIPARIS.delete('kupon:' + k); const c = L.find((x) => x.id === kp.kampanya); if (c) { c.kuponlar = (c.kuponlar || []).filter((x) => x !== k); await kaydet(env, L); } return j({ data: { silindi: k } }); }
  const m = p.match(/^\/campaigns\/([A-Za-z0-9]{2,20})$/); if (!m) return j({ hata: 'uç nokta bulunamadı' }, 404);
  const i = L.findIndex((x) => x.id === m[1]); if (i < 0) return j({ hata: 'Kampanya bulunamadı.' }, 404);
  if (req.method === 'GET') return j({ data: disa(L[i]) });
  if (req.method === 'PATCH') { const r = al(v, L[i]); if (r.hata) return j({ hata: r.hata }, 422); L[i] = r.c; await kaydet(env, L); return j({ data: disa(r.c) }); }
  if (req.method === 'DELETE') { for (const k of L[i].kuponlar || []) await env.SIPARIS.delete('kupon:' + k); L.splice(i, 1); await kaydet(env, L); return j({ data: { silindi: m[1] } }); }
  return j({ hata: 'yöntem' }, 405);
}

// Site: GET /api/sayac → süren ve sayacı açık kampanyalar (yalnız gösterim için gereken alanlar)
let SAY = null, SAY_T = 0;
export async function sayacListe(env) { if (SAY && Date.now() - SAY_T < 60e3) return SAY; const t = Date.now(); SAY = (await kampanyalar(env)).filter((c) => c.aktif !== false && c.sayac && c.sayac.aktif && c.bitis && tarihteMi(c, t)).map((c) => ({ id: c.id, baslik: c.baslik, bitis: c.bitis, s: c.sayac, kapsam: c.kapsam || { tur: 'tum' } })); SAY_T = Date.now(); return SAY; }
// Ürün sayfası bilgi kutusu için: otomatik, yürürlükteki "adede göre" kampanyalar
export async function adetListe(env) { const t = Date.now(); return (await kampanyalar(env)).filter((c) => c.aktif !== false && c.tip !== 'kod' && c.tur === 'adet' && c.adet && (c.adet.kademeler || []).length && tarihteMi(c, t)).map((c) => ({ baslik: c.baslik, a: c.adet, kapsam: c.kapsam || { tur: 'tum' }, uye: !!(c.musteri && c.musteri.sadeceUye), ozel: !!(c.musteri && c.musteri.tur && c.musteri.tur !== 'hepsi') })).filter((c) => !c.ozel); }
export const SAYAC_JS = `(function(){fetch('/api/sayac').then(function(r){return r.json()}).then(function(d){var L=(d&&d.data)||[];if(!L.length)return;
var es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(z){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]})};
var st=document.createElement('style');st.textContent='.teSy{display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;border-radius:12px;padding:10px 14px;margin:12px 0;font-size:14px;font-weight:600;line-height:1.3}.teSy .a{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left}.teSy .a b{font-size:16px;font-weight:800;line-height:1.2}.teSy .a small{font-size:12.5px;font-weight:600;opacity:.9}.teSy .t{display:flex;gap:5px}.teSy .t span{display:grid;place-items:center;min-width:42px;padding:4px 6px;border-radius:8px;background:rgba(255,255,255,.18);font-variant-numeric:tabular-nums;font-size:16px;font-weight:800;line-height:1.1}.teSy .t small{display:block;font-size:10px;font-weight:600;opacity:.85}.teSy.sade{background:none!important;padding:6px 0;justify-content:flex-start}.teSy.sade .t span{background:rgba(0,0,0,.06)}.teSyB{margin:0;border-radius:0;padding:7px 12px;font-size:13.5px}.teSyB .t span{min-width:34px;font-size:14px;padding:2px 5px}';document.head.appendChild(st);
var yol=decodeURIComponent(location.pathname),sl=String(new URLSearchParams(location.search).get('u')||yol.slice(1)).split('|')[0],C=(window.CANLI||{})[sl]||{},urun=!!document.querySelector('.buy .price'),sepet=yol.indexOf('/sepet')===0,kat=yol.indexOf('/kategori')===0||!!document.getElementById('kH')||!!document.querySelector('.grid .card, .pgrid');
var kapsar=function(c){var k=c.kapsam||{};if(k.tur!=='belirli')return true;if((k.urunler||[]).some(function(u){return String(u).split('|')[0]===sl}))return true;var kt=[C.kategori].concat(C.alt||[]).filter(Boolean).map(function(x){return String(x).toLowerCase()});return (k.kategoriler||[]).some(function(x){return kt.indexOf(String(x).toLowerCase())>=0})};
var kutu=function(c,ek){var e=document.createElement('div');e.className='teSy '+(c.s.gorunum==='sade'?'sade ':'')+(ek||'');e.style.background=c.s.arka;e.style.color=c.s.gorunum==='sade'?c.s.arka:c.s.renk;e.setAttribute('role','region');e.setAttribute('aria-label',c.baslik||'Kampanya');e.innerHTML='<span class="a">'+(c.baslik?'<b>'+es(c.baslik)+'</b>':'')+'<small>'+es(c.s.metin)+'</small></span><span class="t" role="timer" data-b="'+es(c.bitis)+'"></span>';return e};
var kapsarKat=function(c){var k=c.kapsam||{};if(k.tur!=='belirli')return true;var a=[],h=document.querySelector('main h1');if(h)a.push(h.textContent);document.querySelectorAll('.crumb2 a,.crumb2 span').forEach(function(x){a.push(x.textContent)});a=a.map(function(x){return String(x).trim().toLowerCase()});return (k.kategoriler||[]).some(function(x){return a.indexOf(String(x).toLowerCase())>=0})};
var yer=[];L.forEach(function(c){var y=c.s.yerler||[];if(y.indexOf('serit')>=0&&!document.querySelector('.teSyB')){var b=kutu(c,'teSyB');document.body.insertBefore(b,document.body.firstChild);yer.push(b)}
 if(urun&&y.indexOf('urun')>=0&&kapsar(c)&&!document.querySelector('.buy .teSy')){var p=document.querySelector('.buy .price');if(p){var x=kutu(c);p.parentNode.insertBefore(x,p.nextSibling);yer.push(x)}}
 if(sepet&&y.indexOf('sepet')>=0&&!document.querySelector('main .teSy:not(.teSyB)')){var h=document.querySelector('main h1');if(h){var z=kutu(c),t=h.parentNode&&/ptitle|flex/.test(h.parentNode.className+' '+getComputedStyle(h.parentNode).display)?h.parentNode:h;t.parentNode.insertBefore(z,t.nextSibling);yer.push(z)}}
 if(!urun&&!sepet&&kat&&y.indexOf('kategori')>=0&&kapsarKat(c)&&!document.querySelector('main .teSy:not(.teSyB)')){var h2=document.querySelector('main h1');if(h2){var w=kutu(c);h2.parentNode.insertBefore(w,h2.nextSibling);yer.push(w)}}});
var p2=function(n){return String(n).padStart(2,'0')},tik=function(){yer.forEach(function(e){var t=e.querySelector('.t'),k=Math.max(0,Date.parse(t.getAttribute('data-b'))-Date.now());if(!k){e.remove();return}var g=Math.floor(k/864e5),s=Math.floor(k/36e5)%24,d=Math.floor(k/6e4)%60,sn=Math.floor(k/1e3)%60;
 t.innerHTML=(g?'<span>'+g+'<small>gün</small></span>':'')+'<span>'+p2(s)+'<small>saat</small></span><span>'+p2(d)+'<small>dk</small></span><span>'+p2(sn)+'<small>sn</small></span>'})};tik();setInterval(tik,1000)}).catch(function(){})})();
(function(){if(!document.querySelector('.buy .price'))return;fetch('/api/sayac').then(function(r){return r.json()}).then(function(d){var L=(d&&d.adet)||[],d0=(d&&d.adet_ayar)||{};if(!L.length||d0.goster===false)return;
var yol=decodeURIComponent(location.pathname),sl=String(new URLSearchParams(location.search).get('u')||yol.slice(1)).split('|')[0],C=(window.CANLI||{})[sl]||{};
var kapsar=function(c){var k=c.kapsam||{};if(k.tur!=='belirli')return true;if((k.urunler||[]).some(function(u){return String(u).split('|')[0]===sl}))return true;var kt=[C.kategori].concat(C.alt||[]).filter(Boolean).map(function(x){return String(x).toLowerCase()});return (k.kategoriler||[]).some(function(x){return kt.indexOf(String(x).toLowerCase())>=0})};
var es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(z){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]})};
var c=L.filter(kapsar)[0];if(!c)return;var K=(c.a.kademeler||[]).slice().sort(function(a,b){return a.adet-b.adet}),tl=c.a.deger==='tutar',tek=d0.tek!==false;
var st=document.createElement('style');st.textContent='.teAd{border:1px solid #d9e7dc;background:#f7fbf8;border-radius:14px;padding:12px;margin:12px 0}.teAd>b{display:block;margin:0 0 8px;color:#1d6b34;font-size:14.5px}.teAd .ak{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:8px}.teAd button.k{display:grid;gap:2px;text-align:left;border:1.5px solid #dfe8e1;background:#fff;border-radius:12px;padding:10px 12px;cursor:pointer;font:inherit;color:inherit;position:relative}.teAd button.k.on{border-color:#1d6b34;box-shadow:0 0 0 3px rgba(29,107,52,.12)}.teAd button.k i{font-style:normal;font-weight:800;font-size:14px}.teAd button.k s{color:#8a948d;font-size:12px}.teAd button.k span{font-size:15px;font-weight:700}.teAd button.k em{font-style:normal;font-size:11.5px;font-weight:700;color:#fff;background:#1d6b34;border-radius:999px;padding:1px 7px;position:absolute;top:-8px;right:8px}.teAd button.k small{color:#5f6b62;font-size:12px}.teAd .ae{margin-top:10px;width:100%;height:46px;border:0;border-radius:12px;background:#1d6b34;color:#fff;font-weight:700;font-size:15px;cursor:pointer}.teAd .an{display:block;margin-top:8px;color:#5f6b62;font-size:12.5px}';document.head.appendChild(st);
var fiyat=function(){var p=document.querySelector('.buy .price'),m=((p&&p.textContent)||'').replace(/\\s/g,'').match(/(\\d{1,3}(?:\\.\\d{3})*|\\d+)(?:,(\\d{1,2}))?/);return m?+(m[1].replace(/\\./g,'')+'.'+(m[2]||'0')):0};
var fm=function(n){return '₺'+n.toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2})};
var box=document.createElement('div');box.className='teAd';var pEl=document.querySelector('.buy .price'),yer=document.querySelector('.vary')||pEl;yer.insertAdjacentElement('afterend',box);
var q=document.querySelector('.qty input'),sec=1;
var ciz=function(){var p=fiyat();if(!p){box.style.display='none';return}box.style.display='';var S=[{adet:1,b:p,o:0}].concat(K.map(function(k){var b=tl?Math.max(0,p-k.deger):p*(1-Math.min(100,k.deger)/100);return {adet:+k.adet,b:b,o:tl?Math.round(k.deger/p*100):k.deger}}));var n=Math.max(1,+(q&&q.value)||1),aktif=1;S.forEach(function(x){if(n>=x.adet)aktif=x.adet});
 box.innerHTML='<b>'+es(c.baslik||'Çok al, az öde')+'</b><div class="ak">'+S.map(function(x){return '<button type="button" class="k'+(x.adet===aktif?' on':'')+'" data-a="'+x.adet+'">'+(x.o?'<em>%'+String(Math.round(x.o*10)/10).replace('.',',')+'</em>':'')+'<i>'+x.adet+(x.adet>1?'+':'')+' adet</i><span>'+fm(x.b)+'</span>'+(x.o?'<s>'+fm(p)+'</s>':'<small>birim fiyat</small>')+'</button>'}).join('')+'</div>'+(tek?'<button type="button" class="ae">'+(aktif>1?aktif+' adet sepete ekle · '+fm(S.filter(function(x){return x.adet===aktif})[0].b*aktif):'Sepete ekle')+'</button>':'')+'<small class="an">'+(c.a.hesap==='toplam'?'Kampanyadaki ürünlerin toplam adedine göre; ':'Aynı üründen alınan adede göre; ')+'indirim ödeme sayfasında uygulanır.'+(c.uye?' Yalnız üyeler için.':'')+'</small>'};
box.addEventListener('click',function(e){var b=e.target.closest('button.k');if(b&&q){q.value=b.dataset.a;q.dispatchEvent(new Event('input',{bubbles:true}));q.dispatchEvent(new Event('change',{bubbles:true}));ciz();return}if(e.target.closest('.ae')){var a=document.querySelector('.add2');if(a)a.click()}});
if(q){q.addEventListener('input',ciz);q.addEventListener('change',ciz);[].forEach.call(document.querySelectorAll('.qty button'),function(b){b.addEventListener('click',function(){setTimeout(ciz,0)})})}
ciz();try{new MutationObserver(function(){ciz()}).observe(pEl,{childList:true,subtree:true,characterData:true})}catch(e){}})['catch'](function(){})})();
(function(){if(decodeURIComponent(location.pathname).indexOf('/sepet')!==0)return;var es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(z){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[z]})};
var st=document.createElement('style');st.textContent='.teAi{border:1px solid #d9e7dc;background:#f7fbf8;border-radius:14px;padding:12px 14px;margin:12px 0;display:grid;gap:10px}.teAi .r{display:grid;gap:6px}.teAi p{margin:0;font-size:14.5px;line-height:1.4;color:#1f2a22}.teAi p b{color:#1d6b34}.teAi .c{height:8px;border-radius:999px;background:#e3ece5;overflow:hidden}.teAi .c i{display:block;height:100%;background:#1d6b34;border-radius:999px;transition:width .3s}.teAi small{color:#5f6b62;font-size:12.5px}';document.head.appendChild(st);
var box=null,son='',t0=0,yaz=function(L){if(!L.length){if(box)box.remove();box=null;return}if(!box||!box.isConnected){box=document.createElement('div');box.className='teAi';var h=document.querySelector('main h1');if(!h)return;var t=h.parentNode&&/ptitle|flex/.test(h.parentNode.className+' '+getComputedStyle(h.parentNode).display)?h.parentNode:h;t.parentNode.insertBefore(box,t.nextSibling)}
 var d=function(x,v){return x.tur==='tutar'?'adet başına '+v.toLocaleString('tr-TR')+' TL':'%'+String(v).replace('.',',')};
 box.innerHTML=L.map(function(x){var ad=x.toplam?'kampanyadaki ürünlerden':(x.urun?'<b style="color:inherit">'+es(x.urun)+'</b> ürününden':'bu üründen'),y=x.sonraki?Math.min(100,Math.round(x.adet/x.sonraki.adet*100)):100;
  return '<div class="r"><p>'+(x.sonraki?ad+' <b>'+x.sonraki.eksik+' adet daha</b> eklerseniz <b>'+d(x,x.sonraki.deger)+' indirim</b>'+(x.simdi?' (şu an '+d(x,x.simdi)+')':''):'<b>'+d(x,x.simdi)+' indirim</b> kazandınız: '+ad+' en üst kademedesiniz.')+'</p><div class="c"><i style="width:'+y+'%"></i></div><small>'+es(x.baslik)+' · indirim ödeme sayfasında uygulanır</small></div>'}).join('')};
var kontrol=function(){var S=[];try{S=JSON.parse(localStorage.getItem('teSepet')||'[]')||[]}catch(e){}var k=JSON.stringify(S);if(k===son)return;son=k;if(!S.length){yaz([]);return}
 fetch('/api/adet-ilerleme',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kalemler:S.map(function(x){return[x[0],x[1]]})})}).then(function(r){return r.json()}).then(function(d){yaz((d&&d.liste)||[])})['catch'](function(){})};
kontrol();setInterval(kontrol,1200);addEventListener('storage',kontrol)})();`;
