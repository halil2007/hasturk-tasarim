// Mağaza puanı (cüzdan) ve müşteriye özel kuponlar.
//  • Yorum ödülü: üyenin teslim edilmiş siparişine yazdığı yorum panelden onaylanınca sipariş başına bir kez (varsayılan 50 TL).
//  • Sadakat: müşterinin ilk siparişi hariç, sonraki her sipariş teslim edilince ödenen ürün tutarının %2'si.
//  • Teslimattan 7 gün sonra: müşteriye özel, tek kullanımlık %5 kupon (90 gün geçerli). Kupon e-postası ticari ileti sayıldığı için
//    yalnız iletişim izni vermiş müşteriye gönderilir; izin yoksa kupon yine tanımlanır ve Hesabım'da görünür.
//  • Puan yalnız giriş yapmış üye tarafından, kendi e-postasının cüzdanından harcanır. Kupon yalnız kendi e-postasıyla verilen siparişte geçer.
//  • Sipariş iptal edilirse harcanan puan ve kupon geri verilir; iade/iptalde kazanılmış sadakat puanı geri alınmaz (tutar küçük, sade kural).
// KV: "cuzdan:<eposta>" { bakiye, hareket: [{ t, tutar, neden, ref }] }, "kupon:<KOD>" { kod, eposta, oran, son, kullanildi, kaynak },
//     "kupon-e:<eposta>" [KOD…], "kupon-bekleyen" [{ no, t }], "ayar:sadakat" { aktif, yorum, oran, kupon_oran, kupon_gun, kupon_sure }
const AYAR = 'ayar:sadakat';
export const VARSAYILAN = { aktif: true, yorum: 50, oran: 2, kupon_oran: 5, kupon_gun: 7, kupon_sure: 90 };
export async function sadakatAyar(env) { return { ...VARSAYILAN, ...((env && env.SIPARIS && (await env.SIPARIS.get(AYAR, 'json'))) || {}) }; }
const ep = (e) => String(e || '').trim().toLowerCase();
const yuv = (n) => Math.round((+n || 0) * 100) / 100;

export async function cuzdan(env, eposta) { return (await env.SIPARIS.get('cuzdan:' + ep(eposta), 'json')) || { bakiye: 0, hareket: [] }; }
// Bakiyeye ekler ya da düşer; aynı ref ikinci kez işlenmez
export async function cuzdanHareket(env, eposta, tutar, neden, ref) {
  const e = ep(eposta); tutar = yuv(tutar); if (!e || !tutar) return null;
  const c = await cuzdan(env, e); if (ref && c.hareket.some((h) => h.ref === ref)) return c;
  if (tutar < 0 && c.bakiye + tutar < -0.001) return null;
  c.bakiye = yuv(c.bakiye + tutar); c.hareket = [{ t: new Date().toISOString(), tutar, neden, ref: ref || null }, ...c.hareket].slice(0, 200);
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
export async function kuponDogrula(env, kod, eposta) {
  const K = String(kod || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24); if (!K) return { hata: 'Kupon kodu yazın.' };
  const k = await env.SIPARIS.get('kupon:' + K, 'json');
  if (!k || k.eposta !== ep(eposta)) return { hata: 'Bu kupon kodu geçersiz ya da bu e-posta adresine tanımlı değil.' };
  if (k.kullanildi) return { hata: 'Bu kupon daha önce kullanılmış.' };
  if (Date.parse(k.son) < Date.now()) return { hata: 'Bu kuponun süresi dolmuş.' };
  return { kupon: k };
}

// Sipariş kaydında: indirim ve puan hesaplanır (fiyatlar sunucuda). Dönen değerler siparişe yazılır.
export async function indirimHesapla(env, { kupon, puanKullan, eposta, uye, ara }) {
  const a = await sadakatAyar(env); let indirim = 0, kuponKod = null, puan = 0, hata = null;
  if (kupon) { const d = await kuponDogrula(env, kupon, eposta); if (d.hata) hata = d.hata; else { kuponKod = d.kupon.kod; indirim = yuv(ara * d.kupon.oran / 100); } }
  if (puanKullan && a.aktif) {
    if (!uye) hata = hata || 'Mağaza puanını kullanmak için giriş yapın.';
    else if (uye.dogrulandi === false) hata = hata || 'Mağaza puanını kullanmak için önce e-posta adresinizi doğrulayın (üyelik e-postanızdaki bağlantı).';
    else { const c = await cuzdan(env, uye.eposta); puan = yuv(Math.min(c.bakiye, Math.max(0, ara - indirim))); }
  }
  return { indirim, kuponKod, puan, hata };
}
// Sipariş KAYDEDİLMEDEN önce: puan düşülür ve kupon kullanıldı işaretlenir; olmazsa sipariş reddedilir (çift harcamaya karşı)
export async function indirimAyir(env, o, uyeEposta) {
  if (o.puan_kullanilan > 0) {
    const ref = 'harca:' + o.no, c = await cuzdanHareket(env, uyeEposta, -o.puan_kullanilan, 'Sipariş ' + o.no + ' ödemesinde kullanıldı', ref);
    if (!c || !c.hareket.some((h) => h.ref === ref)) return 'Mağaza puanı bakiyeniz değişti; sayfayı yenileyip tekrar deneyin.';
  }
  if (o.kupon) {
    const k = await env.SIPARIS.get('kupon:' + o.kupon, 'json');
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
  try {
    if (o.kupon) { const k = await env.SIPARIS.get('kupon:' + o.kupon, 'json'); if (k && k.kullanildi === o.no) { k.kullanildi = null; await env.SIPARIS.put('kupon:' + o.kupon, JSON.stringify(k)); } }
    if (o.puan_kullanilan > 0 && o.puan_eposta && (await cuzdan(env, o.puan_eposta)).hareket.some((h) => h.ref === 'harca:' + o.no)) await cuzdanHareket(env, o.puan_eposta, o.puan_kullanilan, 'Sipariş ' + o.no + ' iptal edildi, puan iade', 'iade:' + o.no); // yalnız gerçekten düşülmüşse
  } catch (e) {}
}

// Teslim edildiğinde: sadakat puanı (ilk sipariş hariç) ve 7 gün sonraki kupon için sıraya alma
export async function teslimSonrasi(env, o) {
  try {
    const a = await sadakatAyar(env); if (!a.aktif) return;
    const e = ep(o.musteri && o.musteri.eposta); if (!e) return;
    // Önceki (iptal olmayan, daha eski) sipariş var mı? Müşterinin e-postasıyla eşleşen sipariş indeksi
    const once = await oncekiSiparisVar(env, e, o.no);
    const tutar = yuv((+o.ara_toplam || 0) - (+o.indirim || 0) - (+o.puan_kullanilan || 0)), puan = yuv(tutar * a.oran / 100);
    if (once && puan > 0) await cuzdanHareket(env, e, puan, 'Sipariş ' + o.no + ' için %' + a.oran + ' sadakat puanı', 'sadakat:' + o.no);
    const L = (await env.SIPARIS.get('kupon-bekleyen', 'json')) || [];
    if (!L.some((x) => x.no === o.no)) { L.push({ no: o.no, t: new Date().toISOString() }); await env.SIPARIS.put('kupon-bekleyen', JSON.stringify(L.slice(-2000))); }
  } catch (e) {}
}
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
// Yorum onaylanınca: sipariş başına bir kez ödül
export async function yorumOdulu(env, y) {
  try {
    const a = await sadakatAyar(env); if (!a.aktif || !a.yorum || !y.eposta || !y.siparis_no) return null;
    const ref = 'yorum:' + y.siparis_no; if ((await cuzdan(env, y.eposta)).hareket.some((h) => h.ref === ref)) return null; // sipariş başına bir kez
    return await cuzdanHareket(env, y.eposta, a.yorum, 'Sipariş ' + y.siparis_no + ' için yorum ödülü', ref);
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
  return { bakiye: c.bakiye, hareket: c.hareket.slice(0, 30), kuponlar: K, ayar: await sadakatAyar(env) };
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
  if (v.kupon) { const d = await kuponDogrula(env, v.kupon, v.eposta); if (d.hata) out.kupon_hata = d.hata; else out.kupon = { kod: d.kupon.kod, oran: d.kupon.oran }; }
  if (uye && a.aktif) { if (uye.dogrulandi === false) out.dogrulanmadi = true; else out.puan = (await cuzdan(env, uye.eposta)).bakiye; }
  return j(out);
}
