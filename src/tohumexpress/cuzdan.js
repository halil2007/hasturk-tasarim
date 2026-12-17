import { AKTIF } from './magaza.js';
import { hediyeKarti, hediyeIade } from './siparis-ek.js';
// Mağaza puanı (cüzdan) ve müşteriye özel kuponlar.
//  • Yorum ödülü: müşterinin teslim edilmiş siparişine yazdığı İLK yorum panelden onaylanınca bir kerelik (varsayılan 50 TL);
//    sonraki yorumlara puan verilmez (kullanıcı isteği, 15 Aralık 2026).
//  • Sadakat: her sipariş (ilk sipariş dahil) teslim edilince ödenen ürün tutarının %2'si (iptal/iade edilen ürünler hariç).
//  • Teslimattan 7 gün sonra: müşteriye özel, tek kullanımlık %5 kupon (90 gün geçerli); e-postası siparişi veren her müşteriye gider.
//  • Puan yalnız giriş yapmış üye tarafından, kendi e-postasının cüzdanından harcanır. Kupon yalnız kendi e-postasıyla verilen siparişte geçer.
//  • Sipariş iptal edilirse harcanan puan ve kupon geri verilir. İptal/iade edilen ürünlerin sadakat puanı ve iade edilen ürüne yapılan
//    yorumun ödülü geri alınır (Mesafeli Satış Sözleşmesi 9.17).
// KV: "cuzdan:<eposta>" { bakiye, hareket: [{ t, tutar, neden, ref }] }, "kupon:<KOD>" { kod, eposta, oran, son, kullanildi, kaynak },
//     "kupon-e:<eposta>" [KOD…], "kupon-bekleyen" [{ no, t }], "ayar:sadakat" { aktif, yorum, oran, kupon_oran, kupon_gun, kupon_sure }
const AYAR = 'ayar:sadakat';
export const VARSAYILAN = { aktif: true, yorum: 50, oran: 2, kupon_oran: 5, kupon_gun: 7, kupon_sure: 90 };
export async function sadakatAyar(env) { return { ...VARSAYILAN, ...((env && env.SIPARIS && (await env.SIPARIS.get(AYAR, 'json'))) || {}) }; }
const ep = (e) => String(e || '').trim().toLowerCase();
const yuv = (n) => Math.round((+n || 0) * 100) / 100;

export async function cuzdan(env, eposta) { return (await env.SIPARIS.get('cuzdan:' + ep(eposta), 'json')) || { bakiye: 0, hareket: [] }; }
// Bakiyeye ekler ya da düşer; aynı ref ikinci kez işlenmez
export async function cuzdanHareket(env, eposta, tutar, neden, ref, ek) {
  const e = ep(eposta); tutar = yuv(tutar); if (!e || !tutar) return null;
  const c = await cuzdan(env, e); if (ref && c.hareket.some((h) => h.ref === ref)) return c;
  if (tutar < 0 && c.bakiye + tutar < -0.001) return null;
  c.bakiye = yuv(c.bakiye + tutar); c.hareket = [{ t: new Date().toISOString(), tutar, neden, ref: ref || null, ...(ek || {}) }, ...c.hareket].slice(0, 200);
  await env.SIPARIS.put('cuzdan:' + e, JSON.stringify(c)); return c;
}

const KOD_HARF = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
export async function kuponOlustur(env, eposta, oran, gun, kaynak) {
  const e = ep(eposta); if (!e) return null;
  let kod; do { kod = 'IND' + oran + '-' + Array.from(crypto.getRandomValues(new Uint8Array(7)), (b) => KOD_HARF[b % KOD_HARF.length]).join(''); } while (await env.SIPARIS.get('kupon:' + kod));
  const k = { kod, eposta: e, oran, son: new Date(Date.now() + gun * 864e5).toISOString(), kullanildi: null, kaynak, olusturma: new Date().toISOString() };
  await env.SIPARIS.put('kupon:' + kod, JSON.stringify(k));
  const L = (await env.SIPARIS.get('kupon-e:' + e, 'json')) || []; L.unshift(kod); await env.SIPARIS.put('kupon-e:' + e, JSON.stringify(L.slice(0, 50)));
  return k;
}
// Ödeme sayfası ve sipariş kaydı: kupon bu e-postaya ait, kullanılmamış ve süresi geçmemiş olmalı
export async function kuponDogrula(env, kod, eposta, ara) {
  const K = String(kod || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24); if (!K) return { hata: 'Kupon kodu yazın.' };
  const k = await env.SIPARIS.get('kupon:' + K, 'json');
  if (k && k.genel) return genelKuponDogrula(env, k, eposta, ara);
  if (!k || k.eposta !== ep(eposta)) return { hata: 'Bu kupon kodu geçersiz ya da bu e-posta adresine tanımlı değil.' };
  if (k.kullanildi) return { hata: 'Bu kupon daha önce kullanılmış.' };
  if (Date.parse(k.son) < Date.now()) return { hata: 'Bu kuponun süresi dolmuş.' };
  return { kupon: k };
}

// Sipariş kaydında: indirim ve puan hesaplanır (fiyatlar sunucuda). Dönen değerler siparişe yazılır.
export async function indirimHesapla(env, { kupon, puanKullan, eposta, uye, ara }) {
  const a = await sadakatAyar(env); let indirim = 0, kuponKod = null, puan = 0, hata = null, kargoKupon = false;
  if (kupon) { const d = await kuponDogrula(env, kupon, eposta, ara); if (d.hata) hata = d.hata; else { kuponKod = d.kupon.kod; kargoKupon = !!(d.kupon.genel && d.kupon.tip === 'kargo'); indirim = kargoKupon ? 0 : indirimTutari(d.kupon, ara); } } // kargo kuponu: siparis-api kargoyu kaldırır
  if (puanKullan && a.aktif) {
    if (!uye) hata = hata || 'Mağaza puanını kullanmak için giriş yapın.';
    else if (uye.dogrulandi === false) hata = hata || 'Mağaza puanını kullanmak için önce e-posta adresinizi doğrulayın (üyelik e-postanızdaki bağlantı).';
    else { const c = await cuzdan(env, uye.eposta); puan = yuv(Math.min(c.bakiye, Math.max(0, ara - indirim))); }
  }
  return { indirim, kuponKod, puan, hata, kargoKupon };
}
// Sipariş KAYDEDİLMEDEN önce: puan düşülür ve kupon kullanıldı işaretlenir; olmazsa sipariş reddedilir (çift harcamaya karşı)
export async function indirimAyir(env, o, uyeEposta) {
  if (o.puan_kullanilan > 0) {
    const ref = 'harca:' + o.no, c = await cuzdanHareket(env, uyeEposta, -o.puan_kullanilan, 'Sipariş ' + o.no + ' ödemesinde kullanıldı', ref);
    if (!c || !c.hareket.some((h) => h.ref === ref)) return 'Mağaza puanı bakiyeniz değişti; sayfayı yenileyip tekrar deneyin.';
  }
  if (o.kupon) {
    const k = await env.SIPARIS.get('kupon:' + o.kupon, 'json');
    if (k && k.genel) { const e = ep((o.musteri || {}).eposta), d = await genelKuponDogrula(env, k, e, null);
      if (d.hata) { if (o.puan_kullanilan > 0) await cuzdanHareket(env, uyeEposta, o.puan_kullanilan, 'Sipariş ' + o.no + ' oluşmadı, puan iade', 'iade:' + o.no); return d.hata; }
      k.kullanim = (+k.kullanim || 0) + 1; await env.SIPARIS.put('kupon:' + o.kupon, JSON.stringify(k)); if (e) await env.SIPARIS.put('kupon-k:' + o.kupon + ':' + e, String(o.no), { expirationTtl: 3 * 365 * 86400 });
      return null; }
    if (!k || k.kullanildi) { if (o.puan_kullanilan > 0) await cuzdanHareket(env, uyeEposta, o.puan_kullanilan, 'Sipariş ' + o.no + ' oluşmadı, puan iade', 'iade:' + o.no); return 'Bu kupon daha önce kullanılmış.'; }
    k.kullanildi = o.no; await env.SIPARIS.put('kupon:' + o.kupon, JSON.stringify(k));
  }
  return null;
}
// (eski) Sipariş kaydedildikten sonra: kupon kullanıldı, puan düşülür
export async function indirimUygula(env, o, uyeEposta) {
  if (o.kupon) { const k = await env.SIPARIS.get('kupon:' + o.kupon, 'json'); if (k && !k.kullanildi) { k.kullanildi = o.no; await env.SIPARIS.put('kupon:' + o.kupon, JSON.stringify(k)); } }
  if (o.puan_kullanilan > 0 && uyeEposta) await cuzdanHareket(env, uyeEposta, -o.puan_kullanilan, 'Sipariş ' + o.no + ' ödemesinde kullanıldı', 'harca:' + o.no);
}
// Sipariş iptal edilince: kupon ve harcanan puan geri
export async function indirimGeriAl(env, o) {
  try { await hediyeIade(env, o); } catch (e) {}
  try {
    if (o.kupon) { const k = await env.SIPARIS.get('kupon:' + o.kupon, 'json'); if (k && k.genel) { const e = ep((o.musteri || {}).eposta), kk = 'kupon-k:' + o.kupon + ':' + e; if (e && (await env.SIPARIS.get(kk)) === String(o.no)) { await env.SIPARIS.delete(kk); k.kullanim = Math.max(0, (+k.kullanim || 0) - 1); await env.SIPARIS.put('kupon:' + o.kupon, JSON.stringify(k)); } } else if (k && k.kullanildi === o.no) { k.kullanildi = null; await env.SIPARIS.put('kupon:' + o.kupon, JSON.stringify(k)); } }
    if (o.puan_kullanilan > 0 && o.puan_eposta && (await cuzdan(env, o.puan_eposta)).hareket.some((h) => h.ref === 'harca:' + o.no)) await cuzdanHareket(env, o.puan_eposta, o.puan_kullanilan, 'Sipariş ' + o.no + ' iptal edildi, puan iade', 'iade:' + o.no); // yalnız gerçekten düşülmüşse
  } catch (e) {}
}

// İptal/iade edilmeyen ürünlerin tutar oranı (0–1)
export function kalanOran(o) { let t = 0, k = 0; for (const x of o.kalemler || []) { const b = +x.birim || 0; t += b * (+x.adet || 0); k += b * Math.max(0, (+x.adet || 0) - (x.iptal || 0) - (x.iade || 0)); } return t > 0 ? k / t : 1; }
// Sipariş anında: teslimde kazanılacak sadakat puanı (bilgi için siparişe yazılır)
export async function kazanilacakPuan(env, o) { const a = await sadakatAyar(env); if (!a.aktif || !a.oran || !(o.musteri && o.musteri.eposta)) return 0; return yuv(Math.max(0, (+o.ara_toplam || 0) - (+o.indirim || 0) - (+o.puan_kullanilan || 0)) * a.oran / 100); }
const puanEposta = async (env, v) => { try { const { epostaOlay } = await import('./eposta.js'); await epostaOlay(env, 'puan', v); } catch (e) {} };
// Teslim edildiğinde: sadakat puanı (ilk sipariş dahil; iptal/iade edilen ürünler hariç) ve 7 gün sonraki kupon için sıraya alma
export async function teslimSonrasi(env, o) {
  try {
    const a = await sadakatAyar(env); if (!a.aktif) return;
    const e = ep(o.musteri && o.musteri.eposta); if (!e) return;
    const tutar = yuv(Math.max(0, (+o.ara_toplam || 0) - (+o.indirim || 0) - (+o.puan_kullanilan || 0)) * kalanOran(o)), puan = yuv(tutar * a.oran / 100);
    if (puan > 0) { const once = (await cuzdan(env, e)).hareket.some((h) => h.ref === 'sadakat:' + o.no); const c = await cuzdanHareket(env, e, puan, 'Sipariş ' + o.no + ' için %' + a.oran + ' sadakat puanı', 'sadakat:' + o.no);
      if (c && !once) await puanEposta(env, { tip: 'sadakat', eposta: e, ad: o.musteri.ad, no: o.no, oran: a.oran, tutar: puan, bakiye: c.bakiye }); }
    try { const { davetOdul } = await import('./uygulama-ek.js'); await davetOdul(env, o); } catch (x) {} // Arkadaşını getir: getirene ödül
    const L = (await env.SIPARIS.get('kupon-bekleyen', 'json')) || [];
    if (!L.some((x) => x.no === o.no)) { L.push({ no: o.no, t: new Date().toISOString() }); await env.SIPARIS.put('kupon-bekleyen', JSON.stringify(L.slice(-2000))); }
  } catch (e) {}
}
// İptal/iade: bu siparişten kazanılmış sadakat puanının iptal/iade edilen ürünlere düşen kısmı ve iade edilen ürüne yapılan yorumun ödülü geri alınır.
// Bakiye yetmezse (puan harcanmışsa) bakiye kadarı düşülür.
export async function puanGeriAl(env, o) {
  try {
    try { const { davetGeriAl } = await import('./uygulama-ek.js'); await davetGeriAl(env, o); } catch (x) {} // davet ödülü
    const e = ep(o.musteri && o.musteri.eposta); if (!e) return null;
    const c0 = await cuzdan(env, e), H = c0.hareket, L = [];
    const kaz = H.find((h) => h.ref === 'sadakat:' + o.no);
    if (kaz) { const alinan = H.filter((h) => h.ref && h.ref.startsWith('sadakat-geri:' + o.no + ':')).reduce((t, h) => t - h.tutar, 0);
      const al = yuv(kaz.tutar - alinan - yuv(kaz.tutar * (['iptal', 'iade'].includes(o.durum) ? 0 : kalanOran(o)))); if (al > 0.009) L.push([al, 'sadakat-geri:' + o.no + ':' + Date.now().toString(36) + crypto.randomUUID().slice(0, 6), 'Sipariş ' + o.no + ' iptal/iade: sadakat puanı geri alındı']); }
    const yo = H.find((h) => h.ref === 'yorum:' + o.no);
    if (yo && !H.some((h) => h.ref === 'yorum-geri:' + o.no)) {
      const bitti = (x) => (x.iptal || 0) + (x.iade || 0) >= (+x.adet || 0);
      const ilgili = yo.slug ? (o.kalemler || []).filter((x) => x.slug === yo.slug) : [];
      if (['iptal', 'iade'].includes(o.durum) || kalanOran(o) === 0 || (ilgili.length && ilgili.every(bitti))) L.push([yo.tutar, 'yorum-geri:' + o.no, 'Sipariş ' + o.no + ' iade: yorum ödülü geri alındı']); }
    let top = 0, c = c0;
    for (const [tutar, ref, neden] of L) { const bak = (await cuzdan(env, e)).bakiye, d = yuv(Math.min(tutar, Math.max(0, bak)));
      const r = d > 0 ? await cuzdanHareket(env, e, -d, neden + (d < tutar ? ' (bakiye kadar)' : ''), ref) : await cuzdanIz(env, e, neden + ' (bakiye yok)', ref); if (r) { c = r; top = yuv(top + d); } }
    // Kural müşteriye Mesafeli Satış Sözleşmesi'nde (9.17) bildirilir; ayrıca e-posta gönderilmez (kullanıcı isteği). Hareket Hesabım › Mağaza puanı'nda görünür.
    return top;
  } catch (e) { return null; }
}
// Tutarsız kayıt (bakiye sıfırken geri alma): aynı ref tekrar işlenmesin diye 0 TL'lik iz
async function cuzdanIz(env, eposta, neden, ref) { const e = ep(eposta), c = await cuzdan(env, e); if (c.hareket.some((h) => h.ref === ref)) return c; c.hareket = [{ t: new Date().toISOString(), tutar: 0, neden, ref }, ...c.hareket].slice(0, 200); await env.SIPARIS.put('cuzdan:' + e, JSON.stringify(c)); return c; }
async function oncekiSiparisVar(env, eposta, no) {
  const L = (await env.SIPARIS.get('musteri-sip:' + eposta, 'json')) || [];
  for (const n of L) { if (n >= no) continue; const o = await env.SIPARIS.get('siparis:' + n, 'json'); if (o && !['iptal', 'iade'].includes(o.durum) && o.durum !== 'odeme_bekleniyor') return true; }
  return false;
}
// Sipariş kaydında: müşterinin e-postasına göre sipariş indeksi (üye olmasa da)
export async function musteriSiparisEkle(env, eposta, no) {
  const e = ep(eposta); if (!e) return; const k = 'musteri-sip:' + e, L = (await env.SIPARIS.get(k, 'json')) || [];
  if (!L.includes(no)) { L.unshift(no); await env.SIPARIS.put(k, JSON.stringify(L.slice(0, 500))); }
}
// Müşteri yorum ödülünü daha önce aldı mı (bayrak ya da eski kayıtlardaki 'yorum:' hareketi)
export const yorumOdulAlmis = (c) => !!(c && (c.yorum_odul || (c.hareket || []).some((h) => h.ref && String(h.ref).startsWith('yorum:'))));
// Yorum onaylanınca: müşteri başına yalnız ilk yorumda bir kez ödül
export async function yorumOdulu(env, y) {
  try {
    const a = await sadakatAyar(env); if (!a.aktif || !a.yorum || !y.eposta || !y.siparis_no) return null;
    const ref = 'yorum:' + y.siparis_no; if (yorumOdulAlmis(await cuzdan(env, y.eposta))) return null; // müşteri başına yalnız ilk yorum
    const o = await env.SIPARIS.get('siparis:' + y.siparis_no, 'json');
    if (o && (['iptal', 'iade'].includes(o.durum) || (y.slug && (o.kalemler || []).filter((x) => x.slug === y.slug).length && (o.kalemler || []).filter((x) => x.slug === y.slug).every((x) => (x.iptal || 0) + (x.iade || 0) >= (+x.adet || 0))))) return null; // iade edilmiş ürüne ödül yok
    const c = await cuzdanHareket(env, y.eposta, a.yorum, 'Sipariş ' + y.siparis_no + ' için ilk yorum ödülü', ref, y.slug ? { slug: y.slug } : null);
    if (c && !c.yorum_odul) { c.yorum_odul = true; await env.SIPARIS.put('cuzdan:' + ep(y.eposta), JSON.stringify(c)); }
    return c;
  } catch (e) { return null; }
}
// Saatlik: teslimattan kupon_gun gün geçmiş siparişlere kupon; gönder(o, kupon) e-postayı yollar
export async function kuponZamanla(env, gonder) {
  const a = await sadakatAyar(env); if (!a.aktif || !a.kupon_oran) return;
  const L = (await env.SIPARIS.get('kupon-bekleyen', 'json')) || []; if (!L.length) return;
  const kalan = [];
  for (const x of L) {
    if (Date.now() - Date.parse(x.t) < a.kupon_gun * 864e5) { kalan.push(x); continue; }
    const o = await env.SIPARIS.get('siparis:' + x.no, 'json'); if (!o || o.kupon_verildi || o.durum !== 'teslim_edildi') continue;
    const k = await kuponOlustur(env, o.musteri && o.musteri.eposta, a.kupon_oran, a.kupon_sure, 'Sipariş ' + o.no + ' teslimatı');
    if (!k) continue; o.kupon_verildi = k.kod; await env.SIPARIS.put('siparis:' + o.no, JSON.stringify(o));
    if (gonder) try { await gonder(o, k); } catch (e) {}
  }
  await env.SIPARIS.put('kupon-bekleyen', JSON.stringify(kalan));
}

// Üye: GET /api/uye/cuzdan → { bakiye, hareket, kuponlar }
export async function uyeCuzdan(env, eposta) {
  const c = await cuzdan(env, eposta), L = (await env.SIPARIS.get('kupon-e:' + ep(eposta), 'json')) || [];
  const K = (await Promise.all(L.slice(0, 20).map((k) => env.SIPARIS.get('kupon:' + k, 'json')))).filter(Boolean).map((k) => ({ kod: k.kod, oran: k.oran, son: k.son, kullanildi: !!k.kullanildi, gecerli: !k.kullanildi && Date.parse(k.son) > Date.now() }));
  return { bakiye: c.bakiye, hareket: c.hareket.slice(0, 30), kuponlar: K, ayar: await sadakatAyar(env), yorumOdulAlindi: yorumOdulAlmis(c) };
}
// Panel: GET|PUT /loyalty/settings, GET /loyalty/wallet?email=
export async function sadakatApi(req, env, p, j, kim) {
  if (!p.startsWith('/loyalty/')) return null;
  if (p === '/loyalty/settings' && req.method === 'GET') return j({ data: await sadakatAyar(env) });
  if (p === '/loyalty/settings' && req.method === 'PUT') {
    if (!(kim && kim.panel)) return j({ hata: 'Bu ayar yalnız yönetim panelinden değiştirilebilir.' }, 403);
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const a = await sadakatAyar(env), sayi = (x, en, cok) => { const n = +x; return n >= en && n <= cok ? Math.round(n * 100) / 100 : null; };
    if (v.aktif !== undefined) a.aktif = !!v.aktif;
    for (const [k, en, cok] of [['yorum', 0, 1000], ['oran', 0, 20], ['kupon_oran', 0, 50], ['kupon_gun', 0, 60], ['kupon_sure', 1, 365]]) if (v[k] !== undefined) { const n = sayi(v[k], en, cok); if (n == null) return j({ hata: k + ' ' + en + '–' + cok + ' arasında olmalı' }, 422); a[k] = n; }
    await env.SIPARIS.put(AYAR, JSON.stringify(a)); return j({ data: a });
  }
  if (p === '/loyalty/wallet' && req.method === 'GET') { const e = new URL(req.url).searchParams.get('email'); if (!e) return j({ hata: 'email gerekli' }, 422); return j({ data: await uyeCuzdan(env, e) }); }
  return null;
}

// Ödeme sayfası önizleme: POST /api/indirim { kupon, eposta } → { kupon: { kod, oran } | kupon_hata, puan: bakiye (giriş yapmış üye) }
export async function indirimOnizle(req, env, j, uye) {
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  let v; try { v = JSON.parse((await req.text()).slice(0, 2000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const a = await sadakatAyar(env), out = { puan: 0, puan_acik: !!a.aktif, uye: !!uye };
  if (v.kupon) { const hk = await hediyeKarti(env, v.kupon); if (hk && !hk.hata) { out.kupon = { kod: hk.kod, tutar: +hk.bakiye, oran: 0, hediye: true }; return j(out); } if (hk && hk.hata) { out.kupon_hata = hk.hata; return j(out); } const kk = await env.SIPARIS.get('kupon:' + String(v.kupon).trim().toUpperCase().replace(/[^A-Z0-9-]/g, ''), 'json'); if (kk && kk.kampanya) { out.kupon = { kod: kk.kod, oran: 0, kampanya: true }; } else if (kk && kk.davet && (await import('./uygulama-ek.js').then((m) => m.davetKampanyaId(env)))) { const { davetKontrol } = await import('./uygulama-ek.js'); const r = await davetKontrol(env, kk, String(v.eposta || '').trim().toLowerCase(), +v.ara > 0 ? +v.ara : null); if (r.hata) out.kupon_hata = r.hata; else out.kupon = { kod: kk.kod, oran: 0, kampanya: true }; } else { const d = await kuponDogrula(env, v.kupon, v.eposta, +v.ara > 0 ? +v.ara : null); if (d.hata) out.kupon_hata = d.hata; else out.kupon = d.kupon.genel ? { kod: d.kupon.kod, oran: ['tutar', 'kargo'].includes(d.kupon.tip) ? 0 : d.kupon.deger, tutar: d.kupon.tip === 'tutar' ? d.kupon.deger : 0, kargo: d.kupon.tip === 'kargo', min: d.kupon.min_tutar || 0 } : { kod: d.kupon.kod, oran: d.kupon.oran }; } }
  if (uye && a.aktif) { if (uye.dogrulandi === false) out.dogrulanmadi = true; else out.puan = (await cuzdan(env, uye.eposta)).bakiye; }
  return j(out);
}

// ---------- Genel indirim kuponları (panelden tanımlanır) ----------
// KV "kupon:<KOD>" { genel: true, kod, tip: 'yuzde'|'tutar', deger, min_tutar, baslangic, son, limit, kisi_basi, aktif, aciklama, kullanim, olusturma }
//    "kupon-k:<KOD>:<eposta>" → sipariş no (kişi başı bir kez), "kupon-genel" [KOD…] (liste)
// tip 'kargo': ücretsiz kargo kuponu (oyun ödülü) — eşik altı sepette kargo ücreti kadar indirim (siparis-api ESIK/KARGO ile aynı)
export const indirimTutari = (k, ara) => k.genel && k.tip === 'kargo' ? (ara < AKTIF.esik ? AKTIF.kargo : 0) : yuv(Math.max(0, Math.min(ara, k.genel ? (k.tip === 'tutar' ? +k.deger : ara * k.deger / 100) : ara * k.oran / 100)));
const tlY = (n) => (+n || 0).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' TL';
async function genelKuponDogrula(env, k, eposta, ara) {
  const simdi = Date.now(), e = ep(eposta);
  if (k.davet) { const { davetKontrol } = await import('./uygulama-ek.js'); const r = await davetKontrol(env, k, e, ara); if (r.hata) return r; k = r.k; } // Uygulamalar › Arkadaşını getir
  if (!k.aktif) return { hata: 'Bu kupon şu an geçerli değil.' };
  if (k.baslangic && Date.parse(k.baslangic) > simdi) return { hata: 'Bu kupon ' + new Date(k.baslangic).toLocaleDateString('tr-TR') + ' tarihinde başlıyor.' };
  if (k.son && Date.parse(k.son) < simdi) return { hata: 'Bu kuponun süresi dolmuş.' };
  if (+k.limit > 0 && (+k.kullanim || 0) >= +k.limit) return { hata: 'Bu kuponun kullanım hakkı dolmuş.' };
  if (ara != null && +k.min_tutar > 0 && ara < +k.min_tutar) return { hata: 'Bu kupon ' + tlY(k.min_tutar) + ' ve üzeri alışverişte geçerli.' };
  if (k.kisi_basi) { if (!e) return { hata: 'Kuponu kullanmak için önce e-posta adresinizi yazın.' }; if (await env.SIPARIS.get('kupon-k:' + k.kod + ':' + e)) return { hata: 'Bu kuponu daha önce kullandınız.' }; }
  return { kupon: k };
}
const genelDisa = (k) => ({ code: k.kod, type: k.tip === 'tutar' ? 'amount' : 'percent', value: +k.deger, min_total: +k.min_tutar || 0, starts_at: k.baslangic || null, ends_at: k.son || null, usage_limit: +k.limit || 0, once_per_customer: !!k.kisi_basi, active: !!k.aktif, description: k.aciklama || '', used: +k.kullanim || 0, created_at: k.olusturma || null });
function genelAl(v, eski) {
  const k = { ...(eski || {}) }, H = (m) => ({ hata: m });
  if (!eski) { const kod = String(v.code || '').trim().toUpperCase(); if (!/^[A-Z0-9-]{3,24}$/.test(kod)) return H('Kupon kodu 3–24 karakter olmalı; yalnız harf, rakam ve tire.'); k.kod = kod; k.genel = true; k.kullanim = 0; k.olusturma = new Date().toISOString(); }
  if (v.type != null) k.tip = v.type === 'amount' ? 'tutar' : 'yuzde';
  if (v.value != null) k.deger = Math.round((+String(v.value).replace(',', '.') || 0) * 100) / 100;
  if (!(k.deger > 0)) return H('İndirim değeri 0\'dan büyük olmalı.'); if (k.tip !== 'tutar' && k.deger > 90) return H('Yüzde indirim en çok %90 olabilir.');
  if (v.min_total != null) k.min_tutar = Math.max(0, Math.round((+String(v.min_total).replace(',', '.') || 0) * 100) / 100);
  for (const [a, b] of [['starts_at', 'baslangic'], ['ends_at', 'son']]) if (v[a] !== undefined) { if (!v[a]) k[b] = null; else { const t = Date.parse(v[a]); if (isNaN(t)) return H('Tarih biçimi hatalı.'); k[b] = new Date(t).toISOString(); } }
  if (k.baslangic && k.son && Date.parse(k.son) <= Date.parse(k.baslangic)) return H('Bitiş tarihi başlangıçtan sonra olmalı.');
  if (v.usage_limit != null) k.limit = Math.max(0, parseInt(v.usage_limit, 10) || 0);
  if (v.once_per_customer != null) k.kisi_basi = !!v.once_per_customer;
  if (v.active != null) k.aktif = !!v.active;
  if (v.description != null) k.aciklama = String(v.description).replace(/[\u0000-\u001f<>]/g, '').slice(0, 120);
  if (!k.tip) k.tip = 'yuzde';
  return { k };
}
// Panel: GET /coupons, POST /coupons, PATCH /coupons/:kod, DELETE /coupons/:kod
export async function kuponApi(req, env, p, j) {
  if (p !== '/coupons' && !p.startsWith('/coupons/')) return null;
  const L = (await env.SIPARIS.get('kupon-genel', 'json')) || [];
  if (p === '/coupons' && req.method === 'GET') { const K = (await Promise.all(L.map((x) => env.SIPARIS.get('kupon:' + x, 'json')))).filter(Boolean); return j({ data: K.map(genelDisa) }); }
  let v = {}; if (req.method === 'POST' || req.method === 'PATCH') { try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); } }
  if (p === '/coupons' && req.method === 'POST') {
    const r = genelAl({ active: true, type: 'percent', ...v }); if (r.hata) return j({ hata: r.hata }, 422);
    if (await env.SIPARIS.get('kupon:' + r.k.kod)) return j({ hata: 'Bu kupon kodu zaten var.' }, 409);
    await env.SIPARIS.put('kupon:' + r.k.kod, JSON.stringify(r.k)); L.unshift(r.k.kod); await env.SIPARIS.put('kupon-genel', JSON.stringify(L.slice(0, 500)));
    return j({ data: genelDisa(r.k) }, 201);
  }
  const m = p.match(/^\/coupons\/([A-Za-z0-9-]{1,24})$/); if (!m) return j({ hata: 'uç nokta bulunamadı' }, 404);
  const kod = m[1].toUpperCase(), eski = await env.SIPARIS.get('kupon:' + kod, 'json'); if (!eski || !eski.genel) return j({ hata: 'Kupon bulunamadı.' }, 404);
  if (req.method === 'GET') return j({ data: genelDisa(eski) });
  if (req.method === 'PATCH') { const r = genelAl(v, eski); if (r.hata) return j({ hata: r.hata }, 422); await env.SIPARIS.put('kupon:' + kod, JSON.stringify(r.k)); return j({ data: genelDisa(r.k) }); }
  if (req.method === 'DELETE') { await env.SIPARIS.delete('kupon:' + kod); await env.SIPARIS.put('kupon-genel', JSON.stringify(L.filter((x) => x !== kod))); return j({ data: { silindi: kod } }); }
  return j({ hata: 'yöntem' }, 405);
}
