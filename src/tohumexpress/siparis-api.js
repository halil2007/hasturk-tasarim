// Tohum Express siparişleri: kayıt (ödeme sayfasından) ve sipariş API'si. Kayıt alanı: Cloudflare KV (SIPARIS), "siparis:<no>".
import { odemeAyar, odemeDogrula } from './odemeayar.js';
import { dijitalSiparisKontrol, dijitalSiparis, dijitalOdemeAyar, dijitalSepet, dijitalTeslimKontrol, dijitalIptal } from './dijital.js';
import { depoSiparisDus, depoSiparisGeriAl } from './depo.js';
import { magazaAyar } from './magaza.js';
import { katalogOku, birimFiyat, stokDus } from './katalog-api.js';
import { olayYay } from './yetki-api.js';
import { pzKaynak } from './pazarlama.js';
import { olcumIz, olcumSatis } from './olcum.js';
import { onsiparisBul, onsiparisSatis } from './onsiparis.js';
import { kisiselSetler, kisiselHesapla } from './kisisel.js';
import { hediyeKarti, hediyeDus, hediyeIade } from './siparis-ek.js';
import { epostaOlay, sipEpostalari, sipEpostaHtml, epostaIzOku, EPOSTA_AD, SABLON } from './eposta.js';
import { smsSiparisSec, smsSiparisGonder } from './sms.js';
import { posAyar, kartAcik, odemeAnahtari } from './pos.js';
import { kartHerhangiAcik } from './odeme/akis.js'; // Ziraat kapalıyken panelde seçili yeni sağlayıcı
import { sepetSiparis, kartBekleyen } from './sepet-terk.js';
import { teklifIndirimi, teklifSatis } from './capraz.js';
import { kampanyaHesapla, kampanyaKuponu, kampanyaKullan } from './kampanya.js';
import { guvenliMetin } from './temizlik.js';
import { tsMusteri, TS_HATA } from './oturum.js';
import { siparisNo, ipAgi, siparisKilidi } from './canli.js';
import { siparisiUyeyeBagla, aboneKaydet, uyeOturum } from './uye-api.js';
import { indirimHesapla, indirimAyir, indirimGeriAl, teslimSonrasi, musteriSiparisEkle, puanGeriAl, kazanilacakPuan } from './cuzdan.js';
import { cariKontrol, cariSiparis, cariGeriAl } from './uygulama-ek.js';
import { asortiKontrol } from './moda.js';
import { baskiHesapla, baskiSiparis, baskiZorunlu } from './baski.js';

export const DURUMLAR = ['yeni', 'odeme_bekleniyor', 'hazirlaniyor', 'kargoda', 'teslim_edildi', 'iptal', 'iade'];
export const ESIK = 975, KARGO = 110; // ücretsiz kargo eşiği ve eşik altı kargo ücreti (panel › Ayarlar › Kargo ile aynı)
const yuvarla = (n) => Math.round(n * 100) / 100;
// Müşteriden gelen her metin: HTML/JS bağlamından çıkış karakterleri (< > ` " ') zararsızlaştırılır
const metin = (x, n) => guvenliMetin(x, n);
const metinCok = (x, n) => guvenliMetin(x, n, true);
const EPOSTA = /^[^\s@<>"'`,;()]+@[^\s@<>"'`,;()]+\.[a-zA-Z]{2,}$/;
// IP (IPv6'da /64) başına saatlik sınır; KV sayacı (yaklaşık ama sel için yeterli)
async function hizSiniri(env, req, ad, n) { const k = ad + ':' + ipAgi(req), s = +(await env.SIPARIS.get(k)) || 0; if (s >= n) return false; await env.SIPARIS.put(k, String(s + 1), { expirationTtl: 3600 }); return true; }
const adresAl = (a) => ({ ad: metin(a && a.ad, 120), tel: metin(a && a.tel, 20).replace(/[^\d+]/g, ''), il: metin(a && a.il, 40), ilce: metin(a && a.ilce, 60), mahalle: metin(a && a.mahalle, 120), adres: metin(a && a.adres, 400), posta_kodu: metin(a && a.posta_kodu, 10) });

// Ödeme sayfasından gelen sipariş: fiyatlar sunucuda katalogdan hesaplanır
export async function siparisKaydet(req, env, BASE, j, ctx) {
  const T = { kilit: null };
  try { return await siparisKaydetIc(req, env, BASE, j, ctx, T); } finally { if (T.kilit) await T.kilit.birak(); }
}
async function siparisKaydetIc(req, env, BASE, j, ctx, T) {
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  if (!env || !env.SIPARIS) return j({ hata: 'kayıt alanı yok' }, 503);
  const ham = await req.text(); if (ham.length > 60000) return j({ hata: 'çok büyük' }, 413);
  let v; try { v = JSON.parse(ham); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const OD = odemeDogrula(dijitalOdemeAyar(await odemeAyar(env), (await dijitalSepet(env, Array.isArray(v.kalemler) ? v.kalemler : [])).tam), v, await uyeOturum(req, env)); // yalnız dijital sepette adres kuralı yok
  if (OD.hata) return j({ hata: OD.hata, giris: OD.giris || undefined }, OD.giris ? 401 : 422); // Ayarlar › Ödeme sayfası ve müşteri
  // Buradan stok düşümüne kadar siparişler sırayla işlenir: aynı anda gelen siparişler aynı kuponu, puanı, kampanya hakkını ya da son stoğu ikinci kez kullanamaz
  T.kilit = await siparisKilidi(env); if (!T.kilit) return j({ hata: 'Şu an çok yoğunuz; lütfen birkaç saniye sonra tekrar deneyin.' }, 503);
  const K = await katalogOku(env), m = v.musteri || {}, tel = String(m.tel || '').replace(/\D/g, '');
  const ham_kalemler = Array.isArray(v.kalemler) ? v.kalemler.slice(0, 100) : [];
  if (!ham_kalemler.length || metin(m.ad, 120).length < 3 || tel.length < 10) return j({ hata: 'eksik bilgi' }, 422);
  { const f0 = v.fatura || {}; if (f0.tip !== 'kurumsal' && !String(f0.tckn || '').replace(/\D/g, '')) { f0.tckn = '11111111111'; v.fatura = f0; } /* T.C. isteğe bağlı: boşsa 11111111111 */ if (f0.tip === 'kurumsal' ? !/^\d{10}$/.test(String(f0.vkn || '').replace(/\D/g, '')) : !/^\d{11}$/.test(String(f0.tckn || '').replace(/\D/g, ''))) return j({ hata: f0.tip === 'kurumsal' ? 'Vergi numarasını yazın.' : 'T.C. kimlik numaranızı yazın.' }, 422); } // yalnız 11 hane aranır, kimlik doğrulaması yapılmaz
  const eposta = String(m.eposta || '').trim().slice(0, 160); if (eposta && !EPOSTA.test(eposta)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
  if (!(await hizSiniri(env, req, 'siparis-ip', 12))) return j({ hata: 'Kısa sürede çok fazla sipariş denemesi yapıldı. Lütfen biraz sonra tekrar deneyin ya da bizi arayın.' }, 429);
  const kalemler = [];
  const KS = String(JSON.stringify(v.kisisel || {})).length < 40000 && v.kisisel && typeof v.kisisel === 'object' ? v.kisisel : {}, SETLER = ham_kalemler.some((x) => String(x[0]).includes('~') || (K[String(x[0]).split('|')[0]] || {}).kisisel) ? await kisiselSetler(env) : [];
  for (const x of ham_kalemler) {
    const b = birimFiyat(x[0], BASE, K), n = Math.max(1, Math.min(999, parseInt(x[1], 10) || 1));
    const bz = await baskiZorunlu(env, String(x[0]).split('~')[0].split('|')[0]); // baskı şablonlu ürün yalnız yapılandırıcı seçimleriyle (fiyat sunucuda) satılır
    if (bz && !String(x[0]).includes('~')) return j({ hata: 'Baskı ürününün seçimleri bulunamadı; ürünü sepete yeniden ekleyin: ' + metin(x[2] || x[0], 80) }, 409);
    if (!String(x[0]).includes('~')) { const sl0 = String(x[0]).split('|')[0], set0 = (K[sl0] || {}).kisisel && SETLER.find((y) => y.id === K[sl0].kisisel); if (set0 && set0.enAz) return j({ hata: 'Bu ürün seçimlerle sipariş edilir; ürün sayfasından seçimlerinizi yapıp sepete yeniden ekleyin: ' + metin(x[2] || x[0], 80) }, 409); } // ör. kendi toprak karışımı bileşensiz satılmaz
    let kis = null; if (String(x[0]).includes('~')) { const sl = String(x[0]).split('~')[0].split('|')[0], set = SETLER.find((y) => y.id === (K[sl] || {}).kisisel), k0 = KS[x[0]]; if (!k0) return j({ hata: 'Kişiselleştirilmiş ürünün seçimleri bulunamadı; ürünü sepete yeniden ekleyin.' }, 409); kis = set && !bz && !(k0.secim && k0.secim.baski) ? kisiselHesapla(set, k0.secim) : await baskiHesapla(env, x[0], k0.secim, b); if (kis.hata) return j({ hata: kis.hata }, 422); } // set yoksa: Uygulamalar › Baskı ve Promosyon Stüdyosu
    if (!b || !b.aktif) return j({ hata: 'ürün satışta değil: ' + metin(x[2] || x[0], 80) }, 409);
    { const sl = String(x[0]).split('~')[0].split('|')[0], ku = K[sl] || {}; // Ürün › sepet başına en az / en çok adet (ürünün tüm seçenekleri birlikte)
      if (ku.minA || ku.maxA) { const top = ham_kalemler.filter((y) => String(y[0]).split('~')[0].split('|')[0] === sl).reduce((t, y) => t + Math.max(1, Math.min(999, parseInt(y[1], 10) || 1)), 0);
        if (ku.minA && top < ku.minA) return j({ hata: `${b.product_name} için en az ${ku.minA} adet alınabilir. Lütfen sepetinizdeki adedi artırın.` }, 409);
        if (ku.maxA && top > ku.maxA) return j({ hata: `${b.product_name} için sepet başına en çok ${ku.maxA} adet alınabilir. Lütfen sepetinizdeki adedi azaltın.` }, 409); } }
    const topAdet = (kalemler.filter((y) => y.anahtar === String(x[0]).split('~')[0].slice(0, 200)).reduce((s, y) => s + y.adet, 0)) + n; // aynı ürün birden çok satırda gelirse toplamı
    const on = (!b.in_stock || (b.stock != null && topAdet > b.stock)) ? await onsiparisBul(env, String(x[0]).split('~')[0]) : null; // Uygulamalar › Ön sipariş
    if (on && topAdet > on.kalan) return j({ hata: `Bu ürün için kalan ön sipariş adedi ${on.kalan}: ` + b.product_name + (b.variant_name ? ' – ' + b.variant_name : '') }, 409);
    if (!on && !b.in_stock) return j({ hata: 'stokta yok: ' + b.product_name + (b.variant_name ? ' – ' + b.variant_name : '') }, 409);
    if (!on && b.stock != null && topAdet > b.stock) return j({ hata: `Bu üründen stokta ${b.stock} adet var: ` + b.product_name + (b.variant_name ? ' – ' + b.variant_name : '') + '. Lütfen sepetinizdeki adedi azaltın.' }, 409);
    kalemler.push({ gorsel: b.image || null, anahtar: String(x[0]).split('~')[0].slice(0, 200), adet: n, ad: b.product_name + (b.variant_name ? ' – ' + b.variant_name : '') + (kis && kis.ozet ? ' (' + kis.ozet + ')' : ''), birim: yuvarla(b.price + (kis ? kis.ek : 0)), onsiparis: on ? { gonderim: on.metin, anahtar: on.anahtar } : undefined, kisisel: kis && kis.satir.length ? kis.satir : undefined, baski: kis && kis.baski ? kis.baski : undefined, kdv: b.tax_rate, urun_id: b.product_id, varyant_id: b.variant_id, sku: b.sku, barkod: b.barcode, slug: b.slug, secenek: b.variant_name });
  }
  { const h = await asortiKontrol(env, kalemler, BASE); if (h) return j({ hata: h }, 422); } // Uygulamalar › Moda: en az seri kuralı
  const DJ = await dijitalSiparisKontrol(env, v, kalemler); if (DJ.hata) return j({ hata: DJ.hata }, 422); // dijital ürün: cayma onayı zorunlu
  const MZ = await magazaAyar(env); // Ayarlar › Kargo: ücretsiz kargo eşiği ve ücreti
  const ara = yuvarla(kalemler.reduce((t, x) => t + x.birim * x.adet, 0)); let kargo = MZ.kargo; // kesin kargo aşağıda, indirimlerden sonra
  // Kampanyalar (otomatik indirimler ve kampanyaya bağlı kupon kodu); eski müşteriye özel / genel kuponlar cuzdan.js'te
  const hk = v.kupon ? await hediyeKarti(env, v.kupon) : null; if (hk && hk.hata) return j({ hata: hk.hata }, 422); if (hk) v = { ...v, kupon: '' }; // hediye kartı
  const kmpKod = v.kupon && (await kampanyaKuponu(env, v.kupon)) ? v.kupon : null; if (kmpKod) v = { ...v, kupon: '' };
  const tkl = await teklifIndirimi(env, v, kalemler, BASE); // çapraz satış teklifi (yalnız 1 adede); bu satıra kampanya indirimi uygulanmaz
  const kmp = await kampanyaHesapla(env, BASE, { kalemler, ara, kargo, eposta, uye: await uyeOturum(req, env), kod: kmpKod, haric: tkl ? tkl.kayit.urun : null });
  if (kmpKod && kmp.kupon_hata) return j({ hata: kmp.kupon_hata }, 422);
  if (kmp.bayi_hata) return j({ hata: kmp.bayi_hata }, 422);
  if (kmp.bayiTek && v.kupon) return j({ hata: 'Bayi fiyatıyla verilen siparişlerde kupon kullanılamaz.' }, 422);
  // Kupon (müşterinin e-postasına özel) ve mağaza puanı (yalnız giriş yapmış üye, kendi cüzdanı); tutarlar sunucuda hesaplanır
  const uye = v.puan_kullan ? await uyeOturum(req, env) : null;
  const ind = (v.kupon || v.puan_kullan) ? await indirimHesapla(env, { kupon: v.kupon, puanKullan: !!v.puan_kullan, eposta, uye, ara }) : { indirim: 0, puan: 0 };
  if (ind.hata) return j({ hata: ind.hata }, 422);
  const indirim = yuvarla(Math.min(ara, (ind.indirim || 0) + (tkl ? tkl.indirim : 0) + (kmp.indirim || 0))), puanK = Math.min(ind.puan || 0, Math.max(0, ara - indirim));
  // Ücretsiz kargo eşiği müşterinin ödeyeceği ürün tutarına göre (kullanıcı isteği, 17 Aralık 2026): ara toplam − kampanya/kupon/teklif indirimi − mağaza puanı.
  // Ör. 1.170 TL sepet, 3 al 2 öde ile 780 TL'ye düşerse eşik (975 TL) altında kalır, kargo ücreti alınır. Hediye kartı bir ödeme aracıdır, eşiği etkilemez.
  kargo = kmp.kargoBedava || DJ.tam || ind.kargoKupon || yuvarla(ara - indirim - puanK) >= MZ.esik ? 0 : MZ.kargo;
  // Numara Durable Object'ten (atomik); kayıt yalnız boş numaraya yazılır
  const taban = parseInt(await env.SIPARIS.get('sayac'), 10) || 10500;
  let n = env.CANLI ? await siparisNo(env, taban) : taban + 1;
  for (let d = 0; d < 5 && (await env.SIPARIS.get('siparis:' + n)); d++) n = env.CANLI ? await siparisNo(env, n) : n + 1;
  await env.SIPARIS.put('sayac', String(n));
  const hdU = OD.hediye ? +OD.hediye.ucret || 0 : 0; // hediye paketi ücreti
  const hTut = hk ? yuvarla(Math.max(0, Math.min(+hk.bakiye || 0, ara + hdU - indirim - puanK))) : 0, tamHediye = hk && yuvarla(ara + kargo + hdU - indirim - puanK - hTut) <= 0;
  const bedava = !tamHediye && ara <= 0 && yuvarla(ara + kargo + hdU - indirim - puanK - hTut) <= 0; // ücretsiz ürün (ör. 0 TL dijital rehber): ödeme adımı yok, sipariş hemen onaylanır
  const f = v.fatura || {}, simdi = new Date().toISOString(), kartla = !tamHediye && !bedava && v.odeme === 'kart' && (kartAcik(await posAyar(env)) || (await kartHerhangiAcik(env)));
  let cariB = null; if (!tamHediye && !bedava && v.odeme === 'cari') { const cr = await cariKontrol(env, await uyeOturum(req, env), yuvarla(ara + kargo + hdU - indirim - puanK - hTut)); if (cr.hata) return j({ hata: cr.hata }, 422); cariB = cr.b; } // Bayi: açık hesap (cari)
  // Havale/EFT: ödemesi gelmeden stok ayrılır; aynı ağdan saatte en çok 4 ödenmemiş havale siparişi (stoğun boş siparişlerle tutulmasına karşı)
  if (!tamHediye && !bedava && !cariB && !kartla && !(await hizSiniri(env, req, 'eft-ag', 4))) return j({ hata: 'Kısa sürede çok sayıda havale siparişi verildi. Önceki siparişlerinizin ödemesini tamamlayın ya da bizi arayın.' }, 429);
  const kayit = {
    no: n, tarih: simdi, guncelleme: simdi, durum: tamHediye || cariB || bedava ? 'yeni' : 'odeme_bekleniyor', odeme: tamHediye ? 'hediye_karti' : cariB ? 'cari' : bedava ? 'ucretsiz' : kartla ? 'kart' : 'eft', hediye_karti: hk ? { kod: hk.kod, tutar: hTut } : undefined, // kartta banka onayıyla 'yeni' olur (pos.js)
    ara_toplam: ara, kargo, indirim, hediye_paketi: OD.hediye || undefined, toplam: yuvarla(ara + kargo + hdU - indirim - puanK - hTut), para: 'TRY', kupon: ind.kuponKod || null, teklif: tkl ? tkl.kayit : null, kampanyalar: kmp.uygulanan.length ? kmp.uygulanan.map((x) => ({ id: x.id, baslik: x.baslik, tutar: x.tutar, kargo: x.kargo, kod: x.kod })) : undefined, puan_kullanilan: puanK, puan_eposta: puanK ? uye.eposta : null,
    musteri: { ad: metin(m.ad, 120), tel: tel.slice(-12), eposta },
    teslimat: adresAl(v.teslimat),
    fatura: f.tip === 'kurumsal' ? { tip: 'kurumsal', unvan: metin(f.unvan, 200), vkn: metin(f.vkn, 11).replace(/\D/g, ''), vd: metin(f.vd, 80), adres: adresAl(f.adres) } : { tip: 'bireysel', ad: metin(f.ad, 120), tckn: metin(f.tckn, 11).replace(/\D/g, ''), adres: adresAl(f.adres) },
    not: metinCok(v.not, 1000), kalemler: kalemler.map((x, i) => ({ ...x, satir: n + '-' + (i + 1), iptal: 0, iade: 0 })), gecmis: [{ t: simdi, m: 'Sipariş oluşturuldu', k: 'Müşteri (site)' }], oturum: oturumAl(v.oturum, req), olcum: olcumIz(req, v), pazarlama: pzKaynak(req),
  };
  if (OD.hediye) { kayit.not = ('🎁 Hediye paketi' + (OD.hediye.ucret ? ' (' + OD.hediye.ucret.toLocaleString('tr-TR', { minimumFractionDigits: 2 }) + ' TL)' : '') + (OD.hediye.not ? ' · Not: ' + OD.hediye.not : '') + (kayit.not ? '\n' + kayit.not : '')).slice(0, 1400); kayit.gecmis.push({ t: simdi, m: 'Müşteri hediye paketi istedi', k: 'Müşteri (site)' }); }
  if (kayit.hediye_karti) { const h = await hediyeDus(env, kayit); if (h) return j({ hata: h }, 409); } // bakiye siparişten önce, atomik düşülür
  if (kayit.puan_kullanilan > 0 || kayit.kupon) { const h = await indirimAyir(env, kayit, kayit.puan_eposta); if (h) { if (kayit.hediye_karti) await hediyeIade(env, kayit); return j({ hata: h }, 409); } }
  const smsOlay = kartla ? null : smsSiparisSec(kayit, null); // kartla ödemede SMS ve e-posta ödeme onaylanınca gider
  { const OS = kayit.kalemler.filter((y) => y.onsiparis); if (OS.length) { const et = (await onsiparisBul(env, OS[0].onsiparis.anahtar) || {}).etiket || 'Ön sipariş'; kayit.etiketler = [...new Set([...(kayit.etiketler || []), et])]; kayit.gecmis.push({ t: simdi, m: 'Ön sipariş: ' + OS.map((y) => y.ad + ' · tahmini gönderim ' + y.onsiparis.gonderim).join('; '), k: 'Sistem (ön sipariş)' }); } }
  try { await baskiSiparis(env, kayit); } catch (e) {} // baskı işi
  try { const kp = await kazanilacakPuan(env, kayit); if (kp > 0) kayit.puan_kazanilacak = kp; } catch (e) {}
  await env.SIPARIS.put('siparis:' + n, JSON.stringify(kayit));
  if (kartla) kayit.sid = String(v.sid || '').slice(0, 40);
  { const kt = String(v.kurtar || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40); if (kt && kt !== String(v.sid || '').toLowerCase()) { const k2 = sepetSiparis(env, kt, '', kayit); if (ctx && ctx.waitUntil) ctx.waitUntil(k2); else await k2; } // kurtarma bağlantısından gelen sepet
  const ts = kartla ? kartBekleyen(env, kayit) : sepetSiparis(env, v.sid, eposta, kayit); if (ctx && ctx.waitUntil) ctx.waitUntil(ts); else await ts; } // terk edilen sepet kurtarıldı mı
  if (cariB) await cariSiparis(env, kayit, cariB);
  await musteriSiparisEkle(env, eposta, n);
  if (kayit.kampanyalar) { if (kmp.kisi_eposta && kmp.kisi_eposta !== String(eposta).toLowerCase()) { kayit.kmp_eposta = kmp.kisi_eposta; await env.SIPARIS.put('siparis:' + n, JSON.stringify(kayit)); } await kampanyaKullan(env, kayit, 1); }
  await depoSiparisDus(env, BASE, kayit); // çoklu depo: sevk önceliğiyle düş (stokDus'tan önce)
  await stokDus(env, kalemler.map((x) => [x.anahtar, x.adet]), BASE);
  await dijitalSiparis(env, BASE, kayit, DJ); // dijital: kod ayrımı; cari/hediye kartında hemen, diğerlerinde ödeme onayında teslim (stokDus'tan SONRA)
  await onsiparisSatis(env, n, kayit.kalemler.filter((y) => y.onsiparis).map((y) => [y.onsiparis.anahtar, y.adet]));
  await T.kilit.birak(); // stok, kupon, puan ve kampanya hakları yazıldı; sıradaki sipariş işlenebilir
  if (!kartla) await olayYay(env, ctx, 'order.created', siparisDisa(kayit));
  if (!kartla) { const ol = olcumSatis(env, kayit, 'https://tohumexpress.com'); if (ctx && ctx.waitUntil) ctx.waitUntil(ol); else await ol; } // reklam ölçümü: satış (kartla ödemede onaylanınca, pos.js)
  if (!kartla && kayit.teklif) await teklifSatis(env, kayit); // kartla siparişler entegrasyonlara ödeme onaylanınca gider (pos.js)
  { const sm = smsSiparisGonder(env, kayit, smsOlay); if (ctx && ctx.waitUntil) ctx.waitUntil(sm); else await sm; }
  await siparisiUyeyeBagla(env, req, kayit);
  if (v.iletisim_izni === true && eposta) { kayit.iletisim_izni = true; await aboneKaydet(env, req, eposta, 'siparis #' + n); await env.SIPARIS.put('siparis:' + n, JSON.stringify(kayit)); }
  const ep = kartla ? Promise.resolve() : (async () => { await epostaOlay(env, 'musteri_siparis', kayit); await epostaOlay(env, 'yeni_siparis', kayit); })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(ep); else await ep;
  // Siparişi veren tarayıcıya imzalı iz (hemen ardından açılan hesaba yalnız bu siparişler bağlanır; e-posta doğrulaması beklenmez)
  const iz = [...String((req.headers.get('cookie') || '').match(/(?:^|;\s*)te_sip=([^;]+)/)?.[1] || '').split(',').filter((x) => /^\d+\.[0-9a-f]{24}$/.test(x)), n + '.' + (await odemeAnahtari(env, n))].slice(-5).join(',');
  const yanit = j({ no: n, toplam: kayit.toplam, odeme: kayit.odeme, puan_kazanilacak: kayit.puan_kazanilacak || 0, odeme_anahtari: kartla ? await odemeAnahtari(env, n) : undefined, dijital: kayit.dijital && kayit.dijital.durum === 'teslim' ? kayit.dijital.kalemler.flatMap((x) => [...(x.baglantilar || []).map((b) => ({ ad: b.ad, url: '/dijital/' + b.token })), ...(x.baglanti ? [{ ad: x.ad, url: x.baglanti }] : [])]) : undefined });
  yanit.headers.append('Set-Cookie', 'te_sip=' + iz + '; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax');
  return yanit;
}

// Ödeme sayfasından gelen oturum bilgisi (cihaz sunucuda User-Agent'tan çıkarılır)
export function oturumAl(x, req) {
  try {
    const ua = String(req.headers.get('user-agent') || ''), t = (y, n) => String(y == null ? '' : y).replace(/[\u0000-\u001f<>]/g, '').slice(0, n);
    const cihaz = /iPad|Tablet/i.test(ua) ? 'Tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'Mobil' : 'Bilgisayar';
    const os = /Windows/i.test(ua) ? 'Windows' : /iPhone|iPad|iOS/i.test(ua) ? 'iOS' : /Android/i.test(ua) ? 'Android' : /Mac OS/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'GNU/Linux' : 'Diğer';
    const tar = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox\//.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Diğer';
    x = x && typeof x === 'object' ? x : {}; const u = x.utm && typeof x.utm === 'object' ? x.utm : {};
    const url = (y, n) => { const v = t(y, n).trim(); return /^https?:\/\//i.test(v) || /^\/(?![\/\\])/.test(v) ? v : ''; }; // javascript: vb. şemalar panelde bağlantı olmasın
    return { cihaz, os, tarayici: tar, ref: url(x.ref, 300), ilk: url(x.ilk, 300), sure: Math.max(0, Math.min(86400, Math.round((Date.now() - (+x.b || Date.now())) / 1000))),
      utm: Object.fromEntries(['source', 'medium', 'campaign', 'term', 'content'].map((k) => [k, t(u[k], 120)]).filter((y) => y[1])),
      sayfalar: (Array.isArray(x.s) ? x.s : []).slice(-40).map((y) => ({ u: url(y && y.u, 200), t: +(y && y.t) || 0 })) };
  } catch (e) { return null; }
}
const adresDisa = (a) => ({ name: a.ad || null, phone: a.tel || null, city: a.il || null, district: a.ilce || null, neighbourhood: a.mahalle || null, address: a.adres || null, postal_code: a.posta_kodu || null });
export const siparisDisa = (o) => ({
  order_no: o.no, created_at: o.tarih, updated_at: o.guncelleme || o.tarih, status: o.durum,
  payment_method: { kart: 'card', kapida: 'cash_on_delivery', nakit: 'cash', hediye_karti: 'gift_card', cari: 'open_account', ucretsiz: 'free' }[o.odeme] || 'bank_transfer', gift_card: o.hediye_karti ? { code: o.hediye_karti.kod, amount: o.hediye_karti.tutar } : null, payment_status: o.odeme_durum || null, coupon_code: o.kupon || (o.kampanyalar || []).map((x) => x.kod).find(Boolean) || null, offer: o.teklif ? { id: o.teklif.id, line: o.teklif.urun, percent: o.teklif.oran, amount: o.teklif.indirim } : null, campaigns: (o.kampanyalar || []).map((x) => ({ id: x.id, title: x.baslik, amount: x.tutar, free_shipping: !!x.kargo, code: x.kod || null })), store_credit_used: o.puan_kullanilan || 0,
  card_payment: o.odeme_bilgi ? { provider: o.odeme_bilgi.saglayici, transaction_id: o.odeme_bilgi.islem, auth_code: o.odeme_bilgi.onay, card: o.odeme_bilgi.kart, paid_at: o.odeme_bilgi.tarih, refunds: (o.pos_iade || []).map((x) => ({ type: x.tip === 'iptal' ? 'void' : 'refund', amount: x.tutar, at: x.t, ...(x.talep ? { pending: true } : {}) })), ...(o.pos_iade_belirsiz ? { refund_uncertain: { type: o.pos_iade_belirsiz.tip === 'iptal' ? 'void' : 'refund', amount: o.pos_iade_belirsiz.tutar, at: o.pos_iade_belirsiz.t } } : {}) } : null, ...(o.pos_uyari && o.pos_uyari.length ? { payment_warnings: o.pos_uyari.map((u) => ({ type: u.tur, transaction_id: u.islem, provider: u.saglayici, message: u.mesaj, at: u.t })) } : {}), channel: o.kanal || 'web', source: o.kaynak || null, delivery: o.teslim || 'kargo', currency: o.para || 'TRY',
  subtotal: o.ara_toplam, shipping_fee: o.kargo, discount: o.indirim || 0, total: o.toplam,
  customer: { name: o.musteri.ad, phone: o.musteri.tel, email: o.musteri.eposta || null },
  shipping_address: adresDisa(o.teslimat || {}),
  invoice: o.fatura.tip === 'kurumsal'
    ? { type: 'corporate', company: o.fatura.unvan, tax_number: o.fatura.vkn, tax_office: o.fatura.vd, address: adresDisa(o.fatura.adres || {}), url: o.fatura_url || null }
    : { type: 'individual', name: o.fatura.ad || o.musteri.ad, national_id: o.fatura.tckn || null, address: adresDisa(o.fatura.adres || {}), url: o.fatura_url || null },
  items: o.kalemler.map((x) => ({ line_id: x.satir, product_id: x.urun_id || null, variant_id: x.varyant_id || null, sku: x.sku || null, barcode: x.barkod || null, slug: x.slug, product_name: x.ad, variant_name: x.secenek || null, quantity: x.adet, unit_price: x.birim, tax_rate: x.kdv ?? null, line_total: yuvarla(x.birim * x.adet), cancelled_quantity: x.iptal || 0, returned_quantity: x.iade || 0, personalization: x.kisisel || null, preorder: x.onsiparis || null, image: x.gorsel || null })),
  customer_note: o.not || null,
  note: o.odeme === 'eft' ? 'Havale/EFT ile sipariş verildi; ödemeyi kontrol ediniz.' + (o.not ? ' Müşteri notu: ' + o.not : '') : (o.not || null), shipment: o.kargo_bilgi || null, kargonomi: o.kargonomi || null, history: (o.gecmis || []).map((g) => ({ at: g.t, message: g.m, by: g.k || null, type: g.tur || null })), session: o.oturum || null, dropship: o.tedarik || null, tags: o.etiketler || [], marketing: o.pazarlama || null,
});

// Panelden elle gönderilebilecek sipariş e-postaları (siparişin durumuna göre)
export function elleEpostalar(o) {
  if (!o || !o.musteri || !o.musteri.eposta || (o.odeme === 'kart' && !o.odeme_bilgi)) return [];
  const L = [{ tur: 'musteri_siparis', ad: 'Siparişiniz alındı' }];
  if (o.kargo_bilgi && o.kargo_bilgi.tracking_number && o.durum !== 'iptal') L.push({ tur: 'musteri_kargo', ad: 'Siparişiniz kargoya verildi' });
  if (o.durum === 'teslim_edildi') L.push({ tur: 'musteri_teslim', ad: 'Siparişiniz teslim edildi (değerlendirme isteği)' });
  if (o.durum === 'kargoda' || o.durum === 'teslim_edildi') L.push({ tur: 'musteri_yorum', ad: 'Ürünleri değerlendirme isteği (yorum e-postası)' });
  if (o.durum === 'iptal') L.push({ tur: 'musteri_iptal', ad: 'Siparişiniz iptal edildi' });
  if (o.odeme === 'eft' && o.durum === 'odeme_bekleniyor') L.push({ tur: 'havale_hatirlat', ad: 'Havale/EFT ödeme hatırlatması' });
  return L;
}

// Sipariş kargoya geçtiğinde müşteriye bir kez e-posta (takip numarası varsa). Bayrak kayda yazılır.
export function kargoEpostasiGerekli(o, onceki) {
  // Önceki durumdan bağımsız: durum önce "kargoda" olup takip numarası sonradan gelse de e-posta bir kez gider
  if (o.durum !== 'kargoda' || o.eposta_kargo || !o.kargo_bilgi || !o.kargo_bilgi.tracking_number) return false;
  o.eposta_kargo = new Date().toISOString(); return true;
}

// Panelden manuel sipariş: fiyat katalogdan gelir, yetkili kullanıcı birim fiyatı ve indirimi değiştirebilir
const ODEME = { eft: ['eft', 'odeme_bekleniyor'], kapida: ['kapida', 'yeni'], odendi: ['nakit', 'yeni'] };
async function manuelSiparis(req, env, BASE, j, ctx) {
  let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const K = await katalogOku(env), m = v.musteri || {}, tel = String(m.tel || '').replace(/\D/g, '');
  if (metin(m.ad, 120).length < 3) return j({ hata: 'Müşterinin adını ve soyadını yazın.' }, 422);
  if (tel.length < 10) return j({ hata: 'Müşterinin telefon numarasını yazın.' }, 422);
  const eposta = String(m.eposta || '').trim().slice(0, 160); if (eposta && !EPOSTA.test(eposta)) return j({ hata: 'E-posta adresi geçersiz.' }, 422);
  const ham = Array.isArray(v.kalemler) ? v.kalemler.slice(0, 100) : []; if (!ham.length) return j({ hata: 'En az bir ürün ekleyin.' }, 422);
  const teslim = ['kargo', 'magaza', 'elden'].includes(v.teslim) ? v.teslim : 'kargo', t = v.teslimat || {};
  if (teslim === 'kargo' && (!t.il || !t.ilce || metin(t.adres, 400).length < 5)) return j({ hata: 'Kargo için il, ilçe ve açık adres gerekli.' }, 422);
  const kalemler = [];
  for (const x of ham) {
    const b = birimFiyat(x[0], BASE, K); if (!b) return j({ hata: 'ürün bulunamadı: ' + metin(x[0], 80) }, 422);
    const n = Math.max(1, Math.min(9999, parseInt(x[1], 10) || 1)), bf = x[2] === undefined || x[2] === null || x[2] === '' ? b.price : yuvarla(+x[2]);
    if (!(bf >= 0)) return j({ hata: 'birim fiyat geçersiz: ' + b.product_name }, 422);
    kalemler.push({ gorsel: b.image || null, anahtar: String(x[0]).slice(0, 200), adet: n, ad: b.product_name + (b.variant_name ? ' – ' + b.variant_name : ''), birim: bf, kdv: b.tax_rate, urun_id: b.product_id, varyant_id: b.variant_id, sku: b.sku, barkod: b.barcode, slug: b.slug, secenek: b.variant_name });
  }
  const ara = yuvarla(kalemler.reduce((s, x) => s + x.birim * x.adet, 0)), indirim = Math.min(ara, Math.max(0, yuvarla(+v.indirim || 0)));
  const kargo = teslim !== 'kargo' ? 0 : v.kargo === 'auto' || v.kargo === undefined ? (ara - indirim >= (await magazaAyar(env)).esik ? 0 : (await magazaAyar(env)).kargo) : Math.max(0, yuvarla(+v.kargo || 0));
  const [odeme, durum0] = ODEME[v.odeme] || ODEME.eft, durum = teslim === 'elden' && v.odeme === 'odendi' ? 'teslim_edildi' : durum0;
  const taban = parseInt(await env.SIPARIS.get('sayac'), 10) || 10500;
  let n = env.CANLI ? await siparisNo(env, taban) : taban + 1;
  for (let d = 0; d < 5 && (await env.SIPARIS.get('siparis:' + n)); d++) n = env.CANLI ? await siparisNo(env, n) : n + 1;
  await env.SIPARIS.put('sayac', String(n));
  const f = v.fatura || {}, simdi = new Date().toISOString(), KAYNAK = ['Telefon', 'WhatsApp', 'Mağaza', 'E-posta', 'Diğer'];
  const kayit = {
    no: n, tarih: simdi, guncelleme: simdi, durum, odeme, kanal: 'manuel', kaynak: KAYNAK.includes(v.kaynak) ? v.kaynak : 'Diğer', teslim,
    ara_toplam: ara, kargo, indirim, toplam: yuvarla(ara + kargo - indirim), para: 'TRY',
    musteri: { ad: metin(m.ad, 120), tel: tel.slice(-12), eposta },
    teslimat: teslim === 'kargo' ? adresAl({ ...t, ad: t.ad || m.ad, tel: t.tel || tel }) : adresAl({ ad: m.ad, tel }),
    fatura: f.tip === 'kurumsal' ? { tip: 'kurumsal', unvan: metin(f.unvan, 200), vkn: metin(f.vkn, 11).replace(/\D/g, ''), vd: metin(f.vd, 80), adres: adresAl(f.adres || t) } : { tip: 'bireysel', ad: metin(f.ad || m.ad, 120), tckn: metin(f.tckn, 11).replace(/\D/g, ''), adres: adresAl(f.adres || t) },
    not: metinCok(v.not, 1000), kalemler: kalemler.map((x, i) => ({ ...x, satir: n + '-' + (i + 1), iptal: 0, iade: 0 })),
    gecmis: [{ t: simdi, m: 'Manuel sipariş oluşturuldu (' + (KAYNAK.includes(v.kaynak) ? v.kaynak : 'Diğer') + ')' }],
  };
  const smsOlay = smsSiparisSec(kayit, null);
  await musteriSiparisEkle(env, eposta, n);
  await env.SIPARIS.put('siparis:' + n, JSON.stringify(kayit));
  await depoSiparisDus(env, BASE, kayit);
  await stokDus(env, kalemler.map((x) => [x.anahtar, x.adet]), BASE);
  await olayYay(env, ctx, 'order.created', siparisDisa(kayit));
  { const sm = smsSiparisGonder(env, kayit, smsOlay); if (ctx && ctx.waitUntil) ctx.waitUntil(sm); else await sm; }
  if (v.eposta_gonder !== false) { const ep = epostaOlay(env, 'musteri_siparis', kayit); if (ctx && ctx.waitUntil) ctx.waitUntil(ep); else await ep; }
  return j({ data: siparisDisa(kayit) }, 201);
}

// Kartla verilip ödemesi hiç alınmamış sipariş (ödeme sayfasında yarıda bırakılmış): sipariş listesinde ve entegrasyonlarda görünmez; Terk edilen sepetler'de listelenir
export const odenmemisKart = (o) => o.odeme === 'kart' && !o.odeme_bilgi && o.odeme_durum !== 'kontrol' && (o.durum === 'odeme_bekleniyor' || o.durum === 'iptal'); // banka "başarılı" deyip doğrulanamayan (kontrol) panelde görünür
export async function siparisApi(req, env, p, BASE, j, ctx, kim) {
  if (p === '/orders' && req.method === 'POST') return manuelSiparis(req, env, BASE, j, ctx);
  if (p === '/orders' && req.method === 'GET') {
    const u = new URL(req.url), durum = u.searchParams.get('status'), since = u.searchParams.get('since');
    const sayfa = Math.max(1, +u.searchParams.get('page') || 1), adet = Math.min(100, Math.max(1, +u.searchParams.get('per_page') || 50));
    const anahtarlar = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: c }); anahtarlar.push(...r.keys.map((k) => k.name)); c = r.list_complete ? null : r.cursor; } while (c);
    anahtarlar.sort((a, b) => +b.split(':')[1] - +a.split(':')[1]);
    let L = (await Promise.all(anahtarlar.map((k) => env.SIPARIS.get(k, 'json')))).filter(Boolean);
    L = L.filter((x) => !odenmemisKart(x)); // panelde de görünmez: Terk edilen sepetler'de durur
    if (durum) L = L.filter((x) => x.durum === durum);
    if (since) L = L.filter((x) => (x.guncelleme || x.tarih) > since);
    return j({ data: L.slice((sayfa - 1) * adet, sayfa * adet).map(siparisDisa), meta: { page: sayfa, per_page: adet, total: L.length } });
  }
  const me = p.match(/^\/orders\/(\d+)\/emails(?:\/([a-z0-9]{1,16}))?$/);
  if (me && req.method === 'GET') { if (me[2]) { let h = await sipEpostaHtml(env, me[1], me[2]); if (!h && /^s[a-z]+$/.test(me[2])) { const o2 = await env.SIPARIS.get('siparis:' + me[1], 'json'), tur = { smusterisiparis: 'musteri_siparis', smusterikargo: 'musteri_kargo', smusteriteslim: 'musteri_teslim', smusteriiptal: 'musteri_iptal', shavalehatirlat: 'havale_hatirlat' }[me[2]]; if (o2 && tur) h = SABLON[tur](o2).html; } return h ? new Response('<base target="_blank">' + h, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; img-src https: data:; style-src 'unsafe-inline'; base-uri 'none'" } }) : j({ hata: 'bulunamadı' }, 404); }
    const L = await Promise.all((await sipEpostalari(env, me[1])).map(async (x) => ({ ...x, ad: EPOSTA_AD[x.tur] || x.tur, ...(x.iz ? { izd: await epostaIzOku(env, x.iz).catch(() => null) } : {}) }))), o2 = await env.SIPARIS.get('siparis:' + me[1], 'json'), var_ = new Set(L.map((x) => x.tur));
    if (o2 && o2.musteri && o2.musteri.eposta && !(o2.odeme === 'kart' && !o2.odeme_bilgi)) { // e-posta kaydı başlamadan önceki siparişler: gönderilen e-postalar şablondan yeniden oluşturulur
      const zaman = (re) => ((o2.gecmis || []).find((g) => re.test(g.m)) || {}).t;
      const E = [['musteri_siparis', o2.tarih, true], ['musteri_kargo', zaman(/^Kargo:/), !!(o2.kargo_bilgi && o2.kargo_bilgi.tracking_number)], ['musteri_teslim', zaman(/teslim_edildi/), o2.durum === 'teslim_edildi'], ['musteri_iptal', zaman(/Durum: iptal/), o2.durum === 'iptal']];
      for (const [tur, t, var2] of E) if (var2 && t && !var_.has(tur) && Date.parse(t) < Date.parse('2026-12-01T00:00:00Z')) { try { L.push({ id: 's' + tur.replace(/_/g, ''), t, tur, konu: SABLON[tur](o2).konu, kime: o2.musteri.eposta, ok: true, yeniden: true, ad: EPOSTA_AD[tur] }); } catch (e) {} }
    }
    return j({ data: L, gonderilebilir: elleEpostalar(o2) }); }
  // Panel: sipariş e-postasını elle (yeniden) gönder. { tur }: musteri_siparis | musteri_kargo | musteri_teslim | musteri_iptal | havale_hatirlat
  if (me && !me[2] && req.method === 'POST') { if (!(kim && kim.panel)) return j({ hata: 'yetki' }, 403);
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const k2 = 'siparis:' + me[1], o2 = await env.SIPARIS.get(k2, 'json'); if (!o2) return j({ hata: 'sipariş bulunamadı' }, 404);
    const uygun = elleEpostalar(o2), tur = String(v.tur || ''); if (!uygun.some((x) => x.tur === tur)) return j({ hata: 'Bu e-posta bu sipariş için gönderilemez' }, 422);
    const son = (await sipEpostalari(env, me[1])).filter((x) => x.tur === tur && x.ok).pop(); if (son && Date.now() - Date.parse(son.t) < 60e3) return j({ hata: 'Bu e-posta az önce gönderildi; bir dakika sonra tekrar deneyin.' }, 429);
    const r = await epostaOlay(env, tur, o2, null, { elle: true }); if (!r || !r.ok) return j({ hata: (r && r.hata) || 'E-posta gönderilemedi' }, 502);
    const o3 = (await env.SIPARIS.get(k2, 'json')) || o2; if (tur === 'musteri_kargo' && !o3.eposta_kargo) o3.eposta_kargo = new Date().toISOString();
    o3.gecmis = [...(o3.gecmis || []), { t: new Date().toISOString(), m: 'E-posta elle gönderildi: ' + (uygun.find((x) => x.tur === tur) || {}).ad, k: 'Panel' }]; await env.SIPARIS.put(k2, JSON.stringify(o3));
    return j({ data: { ok: true, history: siparisDisa(o3).history } }); }
  const mh = p.match(/^\/orders\/(\d+)\/account$/); // panel: müşterinin hesabı var mı, sipariş anında mı vardı, sonra nereden açtı
  if (mh && req.method === 'GET') { if (!(kim && kim.panel)) return j({ hata: 'yetki' }, 403);
    const o2 = await env.SIPARIS.get('siparis:' + mh[1], 'json'); if (!o2) return j({ hata: 'sipariş bulunamadı' }, 404);
    const e = String((o2.musteri && o2.musteri.eposta) || '').trim().toLocaleLowerCase('tr').slice(0, 160), u = e ? await env.SIPARIS.get('uye:' + e, 'json') : null;
    if (!u) return j({ data: { durum: 'misafir' } });
    return j({ data: { durum: Date.parse(u.olusturma) <= Date.parse(o2.tarih) ? 'uye' : 'sonra', olusturma: u.olusturma || null, kaynak: u.kaynak || 'kayit', bu_siparis: String(u.kaynak_siparis || '') === String(o2.no), dogrulandi: u.dogrulandi !== false } }); }
  const m = p.match(/^\/orders\/(\d+)$/); if (!m) return null;
  const k = 'siparis:' + m[1], o = await env.SIPARIS.get(k, 'json');
  if (!o) return j({ hata: 'sipariş bulunamadı' }, 404);
  if (!(kim && kim.panel) && odenmemisKart(o)) return j({ hata: 'sipariş bulunamadı' }, 404);
  if (req.method === 'GET') return j({ data: siparisDisa(o) });
  if (req.method !== 'PATCH') return j({ hata: 'yöntem' }, 405);
  let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const oncekiDurum = o.durum;
  const yapan = kim ? (kim.panel ? 'Panel' : (kim.ad || 'API')) : null;
  const simdi = new Date().toISOString(), log = (x, tur) => o.gecmis = [...(o.gecmis || []), { t: simdi, m: x, k: yapan, ...(tur ? { tur } : {}) }], geri = [];
  // Kısmi iptal / iade: [{ line_id, quantity }]
  for (const [alan, ad, durumAd] of [['cancelled_items', 'iptal', 'iptal'], ['returned_items', 'iade', 'iade']]) {
    if (v[alan] === undefined) continue;
    if (!Array.isArray(v[alan])) return j({ hata: alan + ' dizi olmalı' }, 422);
    for (const x of v[alan]) {
      const s = o.kalemler.find((y) => y.satir === x.line_id); if (!s) return j({ hata: 'satır bulunamadı: ' + x.line_id }, 422);
      const q = parseInt(x.quantity, 10); if (!(q > 0) || (s.iptal || 0) + (s.iade || 0) + q > s.adet) return j({ hata: `${x.line_id}: geçersiz adet` }, 422);
      s[ad] = (s[ad] || 0) + q; log(`${s.ad}: ${q} adet ${ad}`); if (alan === 'cancelled_items') geri.push([s.anahtar, q]);
    }
    if (o.kalemler.every((y) => (y.iptal || 0) + (y.iade || 0) >= y.adet) && v.status === undefined) o.durum = durumAd;
  }
  if (v.status !== undefined) { if (!DURUMLAR.includes(v.status)) return j({ hata: 'geçersiz durum', gecerli: DURUMLAR }, 422); if (v.status !== o.durum) log('Durum: ' + v.status); if (v.status === 'iptal' && o.durum !== 'iptal') o.kalemler.forEach((y) => { const kalan = y.adet - (y.iptal || 0) - (y.iade || 0); if (kalan > 0) { y.iptal = (y.iptal || 0) + kalan; geri.push([y.anahtar, kalan]); } }); const eskiD = o.durum; o.durum = v.status; if (v.status === 'iptal' && eskiD !== 'iptal') { if (o.kampanyalar && !o.kampanya_geri) { o.kampanya_geri = true; await kampanyaKullan(env, o, -1); } const g = indirimGeriAl(env, o); if (ctx && ctx.waitUntil) ctx.waitUntil(g); else await g; } if (v.status === 'teslim_edildi' && eskiD !== 'teslim_edildi') { const g = teslimSonrasi(env, o); if (ctx && ctx.waitUntil) ctx.waitUntil(g); else await g; } }
  if (v.shipment) { const s = v.shipment; o.kargo_bilgi = { carrier: metin(s.carrier, 60), tracking_number: metin(s.tracking_number, 80), tracking_url: /^https:\/\/[^\s"'<>`]+$/.test(String(s.tracking_url || '').trim()) ? String(s.tracking_url).trim().slice(0, 300) : null }; log('Kargo: ' + o.kargo_bilgi.carrier + ' ' + o.kargo_bilgi.tracking_number); if (v.status === undefined && !['teslim_edildi', 'iptal', 'iade'].includes(o.durum)) o.durum = 'kargoda'; }
  if (v.invoice_url !== undefined) { const u = metin(v.invoice_url, 500); if (u && !/^https:\/\//.test(u)) return j({ hata: 'invoice_url https ile başlamalı' }, 422); o.fatura_url = u || null; log('Fatura bağlantısı eklendi'); }
  if (v.note) log(metinCok(v.note, 1000));
  if (v.comment) log(metinCok(v.comment, 2000), 'yorum'); // personel yorumu (müşteri görmez)
  if (Array.isArray(v.tags)) o.etiketler = [...new Set(v.tags.map((x) => metin(x, 40)).filter(Boolean))].slice(0, 20);
  o.guncelleme = simdi;
  const kargoEposta = kargoEpostasiGerekli(o, oncekiDurum), smsOlay = smsSiparisSec(o, oncekiDurum);
  await env.SIPARIS.put(k, JSON.stringify(o));
  await dijitalTeslimKontrol(env, BASE, o); // havale onaylanınca (Ödeme bekleniyor → Yeni/Hazırlanıyor) dijital teslim
  { const sm = smsSiparisGonder(env, o, smsOlay); if (ctx && ctx.waitUntil) ctx.waitUntil(sm); else await sm; }
  if (kargoEposta) { const ep = epostaOlay(env, 'musteri_kargo', o); if (ctx && ctx.waitUntil) ctx.waitUntil(ep); else await ep; }
  for (const [d, tur] of [['teslim_edildi', 'musteri_teslim'], ['iptal', 'musteri_iptal']]) if (o.durum === d && oncekiDurum !== d && !(o.odeme === 'kart' && !o.odeme_bilgi)) { const ep = epostaOlay(env, tur, o); if (ctx && ctx.waitUntil) ctx.waitUntil(ep); else await ep; }
  if (geri.length) { await depoSiparisGeriAl(env, BASE, o, geri); await stokDus(env, geri, BASE, +1); } // iptal edilen adet stoğa (düşüldüğü depoya) geri döner
  if (o.dijital && (['iptal', 'iade'].includes(o.durum) || (o.kalemler || []).some((y) => (y.iptal || 0) + (y.iade || 0) > 0))) await dijitalIptal(env, BASE, o); // bağlantılar iptal, ayrılan kodlar serbest
  if (o.odeme === 'cari' && (['iptal', 'iade'].includes(o.durum) || (o.kalemler || []).some((y) => (y.iptal || 0) + (y.iade || 0) > 0))) await cariGeriAl(env, o); // bayi cari: iptal/iade alacak
  if (['iptal', 'iade'].includes(o.durum) || (o.kalemler || []).some((y) => (y.iptal || 0) + (y.iade || 0) > 0)) { const pg = puanGeriAl(env, o); if (ctx && ctx.waitUntil) ctx.waitUntil(pg); else await pg; } // kazanılmış puanın iptal/iade payı geri alınır
  await olayYay(env, ctx, 'order.updated', siparisDisa(o));
  return j({ data: siparisDisa(o) });
}

// "Gelince haber ver": stokta olmayan ürün için e-posta + açık onay. KV: "haber:<slug>" → [{ e, v, t }]
// Türkiye cep telefonu → '05xxxxxxxxx' (geçersizse boş)
const telTr = (x) => { let d = String(x || '').replace(/\D/g, ''); if (d.startsWith('90') && d.length === 12) d = d.slice(2); if (d.length === 10) d = '0' + d; return /^05\d{9}$/.test(d) ? d : ''; };
export async function stokBildirim(req, env, j, BASE) {
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  if (!env || !env.SIPARIS) return j({ hata: 'kayıt alanı yok' }, 503);
  let v; try { v = JSON.parse((await req.text()).slice(0, 2000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const e = metin(v.eposta, 160).toLocaleLowerCase('tr'), [slug, secenek] = metin(v.urun, 200).split('|');
  if (!EPOSTA.test(e)) return j({ hata: 'Geçerli bir e-posta adresi girin.' }, 422);
  const ad = metin(v.ad, 80).replace(/\s+/g, ' ').trim(), tel = telTr(v.tel);
  if (ad.length < 5 || !/\S+\s+\S+/.test(ad)) return j({ hata: 'Adınızı ve soyadınızı yazın.' }, 422);
  if (!tel) return j({ hata: 'Geçerli bir cep telefonu numarası yazın (05xx xxx xx xx).' }, 422);
  if (v.onay !== true) return j({ hata: 'Devam etmek için onay kutusunu işaretleyin.' }, 422);
  if (!/^[a-z0-9-]{3,120}$/.test(slug || '')) return j({ hata: 'ürün' }, 422);
  if (!(BASE && Object.hasOwn(BASE.urun, slug))) { let K = null; try { K = await katalogOku(env); } catch (e) {} if (!(K && Object.hasOwn(K, slug) && K[slug] && K[slug].aktif !== false)) return j({ hata: 'ürün' }, 422); }
  if (!(await hizSiniri(env, req, 'haber-ip', 20))) return j({ hata: 'Çok fazla istek; biraz sonra tekrar deneyin.' }, 429);
  const k = 'haber:' + slug, L = (await env.SIPARIS.get(k, 'json')) || [];
  const t = new Date().toISOString(), onay = 'Stok bildirimi aydınlatma metni onaylandı (ad soyad, telefon, e-posta)', i0 = L.findIndex((x) => x.e === e && (x.v || '') === (secenek || ''));
  if (i0 >= 0) L[i0] = { ...L[i0], ad, tel, t, onay }; else L.push({ e, ad, tel, v: secenek || '', t, onay });
  await env.SIPARIS.put(k, JSON.stringify(L.slice(-500)));
  return j({ ok: true });
}
export async function stokBildirimListe(env) {
  const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'haber:', cursor: c }); ad.push(...r.keys.map((k) => k.name)); c = r.list_complete ? null : r.cursor; } while (c);
  return (await Promise.all(ad.map(async (k) => ({ slug: k.slice(6), talepler: (await env.SIPARIS.get(k, 'json')) || [] })))).filter((x) => x.talepler.length);
}

// İletişim formu: KV "mesaj:<zaman>-<rastgele>"; IP başına saatte en çok 5 mesaj
export async function iletisimKaydet(req, env, j, ctx) {
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  if (!env || !env.SIPARIS) return j({ hata: 'kayıt alanı yok' }, 503);
  let v; try { v = JSON.parse((await req.text()).slice(0, 8000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const m = { ad: metin(v.ad, 60), soyad: metin(v.soyad, 60), eposta: String(v.eposta || '').trim().slice(0, 160), tel: metin(v.tel, 20).replace(/[^\d+]/g, ''), konu: metin(v.konu, 60), siparis: metin(v.siparis, 12).replace(/\D/g, ''), mesaj: metinCok(v.mesaj, 4000) };
  if (!m.ad || !m.soyad) return j({ hata: 'Adınızı ve soyadınızı yazın.' }, 422);
  if (!EPOSTA.test(m.eposta)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
  if (m.tel.replace(/\D/g, '').length < 10) return j({ hata: 'Telefon numaranızı yazın.' }, 422);
  if (m.mesaj.length < 5) return j({ hata: 'Mesajınızı yazın.' }, 422);
  if (v.onay !== true) return j({ hata: 'Devam etmek için onay kutusunu işaretleyin.' }, 422);
  if (!(await tsMusteri(env, req))) return j({ hata: TS_HATA, ts: true }, 403);
  const ip = ipAgi(req), sk = 'mesaj-ip:' + ip, n = +(await env.SIPARIS.get(sk)) || 0;
  if (n >= 5) return j({ hata: 'Çok fazla mesaj gönderildi; biraz sonra tekrar deneyin.' }, 429);
  await env.SIPARIS.put(sk, String(n + 1), { expirationTtl: 3600 });
  const t = new Date().toISOString(), id = t.replace(/[^0-9]/g, '').slice(0, 14) + '-' + Math.random().toString(36).slice(2, 7);
  await env.SIPARIS.put('mesaj:' + id, JSON.stringify({ id, t, ...m, onay: 'Aydınlatma metni onaylandı', okundu: false }));
  const ep = epostaOlay(env, 'iletisim', m); if (ctx && ctx.waitUntil) ctx.waitUntil(ep); else await ep;
  return j({ ok: true });
}
export async function mesajApi(req, env, p, j) {
  if (p === '/messages' && req.method === 'GET') {
    const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'mesaj:', cursor: c }); ad.push(...r.keys.map((k) => k.name)); c = r.list_complete ? null : r.cursor; } while (c);
    ad.sort().reverse();
    return j({ data: (await Promise.all(ad.slice(0, 300).map((k) => env.SIPARIS.get(k, 'json')))).filter(Boolean) });
  }
  const m = p.match(/^\/messages\/([\w-]+)$/); if (!m) return null;
  const k = 'mesaj:' + m[1], o = await env.SIPARIS.get(k, 'json'); if (!o) return j({ hata: 'mesaj bulunamadı' }, 404);
  if (req.method === 'PATCH') { let v; try { v = await req.json(); } catch (e) { v = {}; } if (v.okundu !== undefined) o.okundu = !!v.okundu; if (v.not !== undefined) o.not = metin(v.not, 1000); await env.SIPARIS.put(k, JSON.stringify(o)); return j({ data: o }); }
  if (req.method === 'DELETE') { await env.SIPARIS.delete(k); return j({ data: { silindi: true } }); }
  return j({ hata: 'yöntem' }, 405);
}

// Saatlik: kartla ödeme sayfasında yarıda bırakılmış siparişler (2 saat) iptal edilir; stok, puan ve kupon geri döner.
// Banka doğrulaması "kontrol" bekleyenler ve havale siparişleri kendiliğinden iptal edilmez (karar yöneticinin).
// Otomatik iptal (ödenmeyen kart, süresi geçen havale): kalan adetler iptal, stok geri, indirim/puan/hediye kartı ve kampanya kullanımı geri alınır
export async function siparisOtoIptal(env, BASE, k, o, mesaj) {
  const geri = []; o.kalemler.forEach((y) => { const kalan = y.adet - (y.iptal || 0) - (y.iade || 0); if (kalan > 0) { y.iptal = (y.iptal || 0) + kalan; geri.push([y.anahtar, kalan]); } });
  o.durum = 'iptal'; o.guncelleme = new Date().toISOString(); o.gecmis = [...(o.gecmis || []), { t: o.guncelleme, m: mesaj, k: 'Sistem (otomasyon)' }];
  await env.SIPARIS.put(k, JSON.stringify(o)); if (geri.length) { await depoSiparisGeriAl(env, BASE, o, geri); await stokDus(env, geri, BASE, +1); } await dijitalIptal(env, BASE, o); await indirimGeriAl(env, o); if (o.kampanyalar && !o.kampanya_geri) { o.kampanya_geri = true; await kampanyaKullan(env, o, -1); await env.SIPARIS.put('siparis:' + o.no, JSON.stringify(o)); }
}
// yeniOnce (isteğe bağlı, odeme/akis.js odemeIptalOncesi): YALNIZ yeni ödeme sağlayıcısı denemesi (pos_deneme[].s) olan siparişte iptalden
// önce sağlayıcıya sorar; ödenmişse ya da sonuç belirsizse iptal edilmez. Ziraat siparişlerinde (s yok) davranış birebir aynıdır.
export async function odenmeyenKartIptal(env, BASE, yeniOnce) {
  try {
    const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
    for (const k of ad.slice(-400)) {
      let o = await env.SIPARIS.get(k, 'json');
      if (!o || o.odeme !== 'kart' || o.durum !== 'odeme_bekleniyor' || o.odeme_durum === 'kontrol' || Date.now() - Date.parse(o.tarih) < 2 * 3600e3) continue;
      if (yeniOnce && (o.pos_deneme || []).some((d) => d && d.s)) {
        let y = null; try { y = await yeniOnce(env, k, o); } catch (e) { y = null; }
        if (!y || !y.iptal) continue;
        o = y.o; if (!o || o.odeme !== 'kart' || o.durum !== 'odeme_bekleniyor' || o.odeme_durum === 'kontrol' || o.odeme_bilgi) continue;
      }
      await siparisOtoIptal(env, BASE, k, o, 'Kart ödemesi 2 saat içinde tamamlanmadığı için otomatik iptal');
    }
  } catch (e) {}
}
