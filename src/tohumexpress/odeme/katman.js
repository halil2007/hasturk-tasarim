// Yeni ödeme sağlayıcıları (PayTR, iyzico, Paratika …) için katman. Ziraat Katılım bu katmanda DEĞİLDİR: Ziraat'in
// akışı src/tohumexpress/pos.js'te olduğu gibi durur (KV "ayar:pos", /odeme/sonuc, /tahsilat/sonuc, panelin POS kartı).
// Yeni bir sağlayıcı yalnız panelden açıkça seçilip etkinleştirilirse devreye girer; aksi hâlde istekler pos.js'e düşer.
// KV:
//   "odeme:altyapi"            { kart: 'ziraat-katilim' | <yeni sağlayıcı kodu>, yedek: <yeni sağlayıcı kodu>|null, taksit: false }
//                              (yoksa ya da 'ziraat-katilim' ise: mevcut Ziraat akışı, değişmeden)
//   "odeme:saglayici:<kod>"    yeni sağlayıcıların ayarları { aktif, test, …alanlar }
// Gizli alanlar (adaptörde gizli: true) panele hiçbir zaman geri gönderilmez; yalnız "kayıtlı" bilgisi döner.
import * as KAYIT from './kayit.js';
import { temiz } from './yardimci.js';

export const ZIRAAT = 'ziraat-katilim'; // seçim değeri: mevcut Ziraat akışı (pos.js); bir adaptör değildir
export const SAGLAYICILAR = Object.values(KAYIT).filter((x) => x && x.kod && typeof x.baslat === 'function')
  .sort((a, b) => (a.sira ?? 100) - (b.sira ?? 100) || String(a.ad).localeCompare(String(b.ad), 'tr'));
// iframe akışlı sağlayıcıların çerçeve kaynakları: dönüş sayfaları (/odeme/sonuc, /tahsilat/sonuc) bu kaynakların içinde açılabilir (worker.js CSP)
export const CERCEVE_KAYNAKLARI = SAGLAYICILAR.map((x) => x.cerceveAdresi).filter((x) => /^https:\/\/[a-z0-9.-]+$/i.test(x || ''));
export const saglayici = (kod) => SAGLAYICILAR.find((x) => x.kod === kod) || null;
const SECIM = 'odeme:altyapi';
// Tek KV biçimi: "odeme:saglayici:<kod>". Adaptördeki kv alanı (verilmişse) bununla aynı olmalıdır (sözleşme testi); farklıysa
// yok sayılır, böylece hiçbir adaptör başka bir anahtara (ör. Ziraat'in "ayar:pos"una) yazamaz.
export const kvAnahtari = (S) => 'odeme:saglayici:' + S.kod;
// TEK ÇEKİM: adaptörlerin taksit açan ayarları (taksitAcik, azamiTaksit) katmanda her zaman silinir; panel de bunları kaydetmez.
const TAKSIT_AYARLARI = ['taksitAcik', 'azamiTaksit'];
export const tekCekim = (a) => { const y = { ...(a || {}) }; for (const k of TAKSIT_AYARLARI) delete y[k]; return y; };

export async function ayarOku(env, S) { try { return tekCekim((env && env.SIPARIS && (await env.SIPARIS.get(kvAnahtari(S), 'json'))) || {}); } catch (e) { return {}; } }
// Kart verisi hata metnine girmesin: 12+ haneli rakam dizileri maskelenir (adaptör hatası müşteriye ve kayda gidebilir)
export const kartsiz = (m) => String(m == null ? '' : m).replace(/\d[\d \-]{10,}\d/g, '••••').slice(0, 300);
// "sakla": adaptörün baslat dönüşünde işlem için sakladığı küçük değerler (Moka codeForHash, Lidio systemTransId).
// Yalnız düz metin/sayı, en çok 8 alan ve 200 karakter; kart numarasını ya da CVV'yi içeren değer hiçbir zaman saklanmaz.
// Kart numarası sayılan değer: yalnız rakamlardan (boşluk/tire ayraçlı) oluşan 13-19 haneli değer ya da kartın kendisini içeren değer.
// Moka CodeForHash gibi harf ve rakam karışık GUID'ler kart sayılmaz (önceki maske GUID'lerin çoğunu atıyordu).
export function saklaTemiz(x, kart) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const no = kart ? String(kart.no || '').replace(/\D/g, '') : '', cvv = kart ? String(kart.cvv || '') : '', y = {};
  for (const [k, v] of Object.entries(x).slice(0, 8)) {
    if (!/^[A-Za-z0-9_]{1,40}$/.test(k) || v == null || !['string', 'number', 'boolean'].includes(typeof v)) continue;
    const t = String(v).slice(0, 200), duz = t.replace(/[\s-]/g, '');
    if ((no && duz.includes(no)) || (cvv && t === cvv) || (kart && /^\d{13,19}$/.test(duz))) continue;
    y[k] = typeof v === 'string' ? t : v;
  }
  return Object.keys(y).length ? y : null;
}
// Sunucuya gelen kart: { ad, no, ay, yil, cvv } (yalnız bellek içinde; doğrulanır, hiçbir yere yazılmaz). Geçersizse null.
export function kartDogrula(k) {
  if (!k) return null;
  const no = String(k.no || '').replace(/\D/g, ''), ay = String(k.ay || '').replace(/\D/g, ''), yil = String(k.yil || '').replace(/\D/g, ''), cvv = String(k.cvv || '').replace(/\D/g, ''), ad = temiz(k.ad).slice(0, 60);
  let t = 0, c = false; for (let i = no.length - 1; i >= 0; i--) { let d = +no[i]; if (c) { d *= 2; if (d > 9) d -= 9; } t += d; c = !c; }
  const y4 = yil.length === 2 ? 2000 + +yil : +yil, simdi = new Date(), ayN = +ay;
  if (ad.length < 3 || no.length < 15 || no.length > 19 || t % 10 || !(ayN >= 1 && ayN <= 12) || !(yil.length === 2 || yil.length === 4) || cvv.length < 3 || cvv.length > 4) return null;
  if (y4 < simdi.getUTCFullYear() || (y4 === simdi.getUTCFullYear() && ayN < simdi.getUTCMonth() + 1) || y4 > simdi.getUTCFullYear() + 25) return null;
  return { ad, no, ay: ay.padStart(2, '0'), yil: String(y4), cvv };
}
export function hazirMi(S, a) {
  if (!S || !a) return false; if (typeof S.hazir === 'function') return !!S.hazir(a);
  // zorunlu onay kutusu (ör. Paratika "taksiti kapattım" teyidi) işaretli olmalıdır
  return (S.alanlar || []).filter((z) => z.zorunlu).every((z) => (z.tur === 'onay' ? a[z.ad] === true : a[z.ad] != null && String(a[z.ad]) !== ''));
}
export const acikMi = (S, a) => !!(S && a && a.aktif && hazirMi(S, a));
// Vitrinde (müşteriye) sunulur mu: etkin, bilgileri tam ve TEST modunda DEĞİL. Test modundaki sağlayıcı yalnız panelin
// "Bağlantıyı test et" düğmesiyle denenir; müşteriye hiçbir zaman sunulmaz (test kartıyla gerçek sipariş ödenmesin).
export const vitrindeMi = (S, a) => acikMi(S, a) && !a.test;

export async function secimOku(env) {
  let v = null; try { v = env && env.SIPARIS ? await env.SIPARIS.get(SECIM, 'json') : null; } catch (e) {}
  const kart = v && saglayici(v.kart) ? v.kart : ZIRAAT;
  return { kart, yedek: v && v.yedek && v.yedek !== kart && saglayici(v.yedek) ? v.yedek : null, taksit: false }; // TEK ÇEKİM kuralı: taksit kapalı
}
// Yeni akışta sırayla denenecek sağlayıcılar: seçili (açıksa), sonra yedek (açıksa). Seçim Ziraat ise boş (pos.js çalışır).
export async function kartAdaylari(env) {
  const s = await secimOku(env), L = []; if (s.kart === ZIRAAT || !saglayici(s.kart)) return L;
  for (const kod of [s.kart, s.yedek].filter(Boolean)) { const S = saglayici(kod), a = await ayarOku(env, S); if (vitrindeMi(S, a)) L.push({ S, a }); }
  return L;
}
// Yeni sağlayıcı seçili ve etkinse özet (gizli bilgi yok), değilse null → Ziraat akışı (pos.js) aynen çalışır
export async function yeniDurum(env) {
  const x = (await kartAdaylari(env))[0];
  return x ? { kart: true, taksit: false, saglayici: x.S.kod, ad: x.S.ad, tur: x.S.tur || 'odeme-kurulusu', akis: x.S.akis, kartAlani: !!x.S.kartAlani, kartSunucuda: !!(x.S.kartAlani && x.S.kartSunucuda) } : null;
}
// Ödeme sayfasındaki güven satırı
export const guvenMetni = (d) => {
  const ad = (d && d.ad) || 'ödeme kuruluşu';
  if (d && d.kartSunucuda) return 'Kart bilgileri şifreli bağlantıyla ' + ad + ' ödeme altyapısına iletilir, sitemizde saklanmaz; onay bankanızın 3D Secure ekranında yapılır. Tek çekim.';
  if (d && d.kartAlani) return 'Kart bilgileri tarayıcınızdan doğrudan ' + ad + ' ödeme altyapısına gönderilir, sitemize gelmez; onay bankanızın 3D Secure ekranında yapılır. Tek çekim.';
  return d && d.tur === 'banka' ? 'Kart bilgileri bankanın güvenli 3D Secure sayfasında girilir; tek çekim.' : 'Kart bilgileri ' + ad + ' güvenli ödeme sayfasında girilir; tek çekim.';
};

// port: müşterinin kaynak portu yalnız önde bir vekil X-Client-Port / X-Real-Port koyarsa bilinir (Cloudflare iletmez); yoksa boş.
export const baglam = (req, ek = {}) => { let origin = ''; try { origin = new URL(req.url).origin; } catch (e) {} const h = req.headers; const port = (h && (h.get('X-Client-Port') || h.get('X-Real-Port'))) || '';
  return { ip: (h && (h.get('CF-Connecting-IP') || h.get('X-Real-IP'))) || '', port: /^\d{1,5}$/.test(port) ? port : '', origin, ...ek }; };

// Kartla ödemeyi başlatır; seçili sağlayıcı hata verirse yedeğe geçer. { kod, ad, yanit, sakla } ya da hata fırlatır.
// istek: { islemNo, tutar, donus: (kod) => dönüş adresi, kart, musteri, aciklama, fiziksel }
//   kart: null (kart sunucuya gelmedi: /api/odeme/baslat JSON yolu) ya da kartDogrula'dan geçmiş { ad, no, ay, yil, cvv }
//   (yalnız /odeme/3d/… form yolu). Kart yalnız kartSunucuda adaptörüne s.kart olarak verilir; diğerlerine kart: false gider.
//   Kart gelmediyse kartSunucuda adaptörü atlanır; kart geldiyse tarayıcıdan kart isteyen (kartAlani, kartSunucuda değil) adaptör atlanır.
// Yanıtın tipi: 'form' | 'iframe' | 'yonlendir' | 'html' (html yalnız kart sunucuya geldiğinde kabul edilir).
// Dönen "sakla" (temizlenmiş) işlemle birlikte saklanır ve sonuc/sorgu/iade/iptal çağrılarına geri verilir.
export async function odemeBaslat(env, ctx, istek) {
  const L = await kartAdaylari(env); if (!L.length) throw new Error('Kartla ödeme şu an kapalı.');
  const kart = istek.kart && typeof istek.kart === 'object' ? istek.kart : null;
  let son = null;
  for (const { S, a } of L) {
    const sunucuda = !!(S.kartAlani && S.kartSunucuda);
    if (sunucuda && !kart) { son = new Error('Kart bilgisi gerekli'); continue; }
    if (kart && S.kartAlani && !sunucuda) { son = new Error('Bu sağlayıcıda kart bilgisi tarayıcıdan gönderilir'); continue; }
    try {
      const donus = istek.donus(S.kod), bildirim = ctx.origin ? ctx.origin + '/odeme/bildirim/' + S.kod : undefined;
      const s = { ...istek, ip: istek.ip || ctx.ip, donus, bildirim, kart: sunucuda ? { ...kart } : false, taksit: 0 };
      const y = await S.baslat(ctx, a, s);
      if (!y || !['form', 'iframe', 'yonlendir', 'html'].includes(y.tip) || (y.tip === 'html' && !(sunucuda && y.html))) throw new Error(S.ad + ' beklenmeyen yanıt verdi');
      if ((y.tip === 'iframe' || y.tip === 'yonlendir') && !/^https:\/\//i.test(y.url || '')) throw new Error(S.ad + ' geçersiz ödeme adresi verdi');
      if (y.tip === 'form' && !/^https:\/\//i.test(y.gateway || '')) throw new Error(S.ad + ' geçersiz ödeme adresi verdi');
      const { sakla, ...yanit } = y;
      return { kod: S.kod, ad: S.ad, yanit, sakla: saklaTemiz(sakla, kart) };
    } catch (e) { son = new Error(kartsiz((e && e.message) || 'Ödeme başlatılamadı')); }
  }
  throw son || new Error('Ödeme başlatılamadı');
}
// Test modunda gelen hiçbir sonuç "odendi" olmaz: test kartıyla yapılan ödeme gerçek siparişi kapatmasın (elle kontrol, "TEST ödemesi").
// Adaptör canlı ayarda test işlemi bildirirse (r.test, ör. PayTR test_mode=1) de aynı kural uygulanır.
export const testDenetle = (S, a, r) => (r && r.durum === 'odendi' && ((a && a.test) || r.test) ? { durum: 'kontrol', bankaKod: 'test', bankaMesaj: 'TEST ödemesi (' + S.ad + ' test modu); gerçek tahsilat değildir', sorgu: S.ad, test: true } : r);
// Adaptör "odendi" dese de taksitli ödeme tek çekim kuralına aykırıdır: elle kontrole düşer.
export const taksitDenetle = (S, r) => (r && r.durum === 'odendi' && +r.taksit > 1 ? { durum: 'kontrol', bankaKod: 'taksit', bankaMesaj: 'Ödeme ' + (+r.taksit) + ' taksitle alınmış (tek çekim kuralı)', sorgu: S.ad } : r);
// Dönüş sayfası doğrulaması. kod: denemeyi başlatan sağlayıcı
export async function sonucDogrula(env, ctx, kod, args) {
  const S = saglayici(kod); if (!S) return { S: { ad: 'Ödeme', kod: kod || '' }, r: { durum: 'kontrol', bankaKod: null, bankaMesaj: 'Sağlayıcı bulunamadı: ' + kod, sorgu: null } };
  const a = await ayarOku(env, S);
  let r; try { r = await S.sonuc(ctx, a, { ...args, sakla: args.sakla || null }); } catch (e) { r = { durum: 'kontrol', bankaKod: null, bankaMesaj: kartsiz(e && e.message), sorgu: null }; }
  if (!r || !['odendi', 'kontrol', 'red', 'bekle'].includes(r.durum)) r = { durum: 'kontrol', bankaKod: null, bankaMesaj: 'Sağlayıcı yanıtı anlaşılamadı', sorgu: null };
  return { S, r: testDenetle(S, a, taksitDenetle(S, r)) };
}
// Sunucudan sunucuya bildirim (yalnız bildirim fonksiyonu olan adaptörler).
// ham: isteğin ayrıştırılmamış gövde metni, basliklar: istek başlıkları (Headers). bildirimHam: true olan adaptör (Lidio) imzayı
// ham gövde üzerinden hesapladığı için bildirim(ctx, a, ham, basliklar) alır; diğerleri ayrıştırılmış alanları (govde) alır.
export async function bildirimAl(env, ctx, kod, govde, ham = '', basliklar = null) {
  const S = saglayici(kod); if (!S || typeof S.bildirim !== 'function') return null;
  const a = await ayarOku(env, S); if (!hazirMi(S, a)) return { S, r: { gecerli: false, yanit: 'not configured', durumKodu: 404 } };
  // bildirimHam adaptörüne ham gövde (bayt dizisi ya da metin) olduğu gibi verilir: imza baytlar üzerinden hesaplanır (BOM kaybolmasın)
  let r; try { r = await S.bildirim(ctx, a, S.bildirimHam ? (ham instanceof Uint8Array ? ham : String(ham || '')) : govde, basliklar || new Headers()); } catch (e) { r = null; }
  if (r && r.gecerli) { const t = testDenetle(S, a, r); if (t !== r) r = { ...r, durum: 'kontrol', bankaKod: 'test', bankaMesaj: t.bankaMesaj, test: true }; }
  return { S, a, r: r || { gecerli: false, yanit: 'error', durumKodu: 500 } };
}
// Bildirim tutarı beklenen tutarla uyuşuyor mu
export function bildirimTutarUyar(S, r, beklenen) {
  if (typeof S.bildirimTutarUyar === 'function') return !!S.bildirimTutarUyar(r, beklenen);
  return r.tutar != null && Math.abs((+r.tutar || 0) - (+beklenen || 0)) < 0.01;
}
// iade | iptal | sorgu
export async function islemYap(env, ctx, kod, tip, args) {
  const S = saglayici(kod); if (!S) return { ok: false, mesaj: 'Sağlayıcı bulunamadı.' };
  const a = await ayarOku(env, S); if (!hazirMi(S, a)) return { ok: false, hazirDegil: true, mesaj: S.ad + ' bilgileri eksik (API şifresi dahil).' };
  if (typeof S[tip] !== 'function') return { ok: false, mesaj: S.ad + ' bu işlemi desteklemiyor.' };
  // args: { islemNo, tutar, bilgi (odeme_bilgi), sakla (baslat'ta saklanan), ref?, tarih? (YYYY-AA-GG, Türkiye saati) }
  try { return tip === 'sorgu' ? await S.sorgu(ctx, a, args.islemNo, args) : await S[tip](ctx, a, { ...args, ip: args.ip || ctx.ip }); }
  // iade/iptal sırasında beklenmeyen hata: istek sağlayıcıya ulaşmış olabilir, sonuç BELİRSİZ sayılır (yeniden iadeden önce durum sorgusu)
  catch (e) { return { ok: false, ...(tip === 'sorgu' ? {} : { belirsiz: true }), mesaj: kartsiz(e && e.message) || 'İşlem yapılamadı' }; }
}

// ---------- Panel: Ayarlar › Ödeme › Ödeme altyapıları ----------
const adresler = (S, origin) => ({ donus: origin + '/odeme/donus/' + S.kod, tahsilat: origin + '/tahsilat/donus/' + S.kod, bildirim: S.bildirimUrl ? origin + '/odeme/bildirim/' + S.kod : null });
export function disa(S, a, origin, secim) {
  const deger = {}, kayitli = {};
  for (const z of S.alanlar || []) { if (z.gizli) kayitli[z.ad] = !!(a[z.ad] && String(a[z.ad]) !== ''); else deger[z.ad] = z.tur === 'onay' ? !!a[z.ad] : (a[z.ad] ?? ''); }
  const u = adresler(S, origin);
  let notlar = []; try { notlar = typeof S.panelNotu === 'function' ? S.panelNotu(u) : []; } catch (e) {}
  return { kod: S.kod, ad: S.ad, baslik: S.baslik || S.ad, aciklama: S.aciklama || '', tur: S.tur || 'odeme-kurulusu', akis: S.akis, kartAlani: !!S.kartAlani, kartSunucuda: !!(S.kartAlani && S.kartSunucuda), taksitDestegi: !!S.taksit, testOrtami: !!S.testOrtami,
    alanlar: (S.alanlar || []).map((z) => ({ ad: z.ad, etiket: z.etiket, gizli: !!z.gizli, zorunlu: !!z.zorunlu, tur: z.tur || 'metin', ipucu: z.ipucu || '', uzunluk: z.uzunluk || 200, secenekler: z.secenekler || undefined })),
    deger, kayitli, aktif: !!a.aktif, test: !!a.test, hazir: hazirMi(S, a), acik: acikMi(S, a), vitrinde: vitrindeMi(S, a), adresler: u, notlar, secili: secim.kart === S.kod, yedek: secim.yedek === S.kod };
}
// Panelden gelen değerleri adaptör alanlarına göre temizleyip kaydeder. Gizli alan boş gelirse eskisi korunur.
export function ayarBirlestir(S, eski, v) {
  const a = tekCekim(eski);
  for (const z of S.alanlar || []) {
    if (v[z.ad] === undefined) continue;
    if (z.tur === 'onay') { a[z.ad] = !!v[z.ad]; continue; }
    if (z.gizli) { const g = v[z.ad] == null ? '' : String(v[z.ad]).trim(); if (g !== '') a[z.ad] = g.slice(0, z.uzunluk || 200); continue; } // kopyala-yapıştırdaki boşluklar kırpılır
    let x = temiz(v[z.ad]).slice(0, z.uzunluk || 200);
    if (z.tur === 'url' && x && !/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[^\s]*)?$/i.test(x)) throw new Error(z.etiket + ': https:// ile başlayan geçerli bir adres yazın.');
    if (z.tur === 'url' && x && z.alanAdi && !z.alanAdi.test(new URL(x).hostname)) throw new Error(z.etiket + ': yalnız ' + (z.alanAdiMetni || 'sağlayıcının kendi') + ' adresleri yazılabilir.');
    if (z.secenekler && x && !z.secenekler.some((s) => s.deger === x)) throw new Error(z.etiket + ': geçersiz seçim.');
    a[z.ad] = x;
  }
  if (v.test !== undefined) a.test = !!(v.test && S.testOrtami);
  if (v.aktif !== undefined) { if (v.aktif && !hazirMi(S, a)) throw Object.assign(new Error('Açmadan önce tüm zorunlu bilgileri (şifre ve anahtarlar dahil) kaydedin.'), { durum: 422 }); a.aktif = !!v.aktif; }
  return a;
}

// GET /pos/altyapi · PUT /pos/altyapi {kart, yedek} · PUT /pos/altyapi/<kod> {aktif, test, …} · POST /pos/altyapi/<kod>/test
// (yetki: akis.js odemeYeniApi içinden çağrılır; GET dışı yalnız panel oturumuyla)
export async function katmanApi(req, env, p, j, ziraatAcik) {
  if (p !== '/pos/altyapi' && !p.startsWith('/pos/altyapi/')) return null;
  const origin = new URL(req.url).origin, secim = await secimOku(env);
  const liste = async () => ({ secim, taksit: false, saglayicilar: await Promise.all(SAGLAYICILAR.map(async (S) => disa(S, await ayarOku(env, S), origin, secim))), ziraat: { kod: ZIRAAT, ad: 'Ziraat Katılım (mevcut sanal POS)', acik: !!(await ziraatAcik(env)), secili: secim.kart === ZIRAAT }, durum: await yeniDurum(env) });
  if (p === '/pos/altyapi' && req.method === 'GET') return j({ data: await liste() });
  let v = {}; if (req.method !== 'GET') { try { v = JSON.parse((await req.text()) || '{}'); } catch (e) { return j({ hata: 'biçim' }, 400); } }
  if (p === '/pos/altyapi' && req.method === 'PUT') {
    if (v.taksit) return j({ hata: 'Taksit kapalı: kartla ödemeler tek çekim alınır (mağaza kuralı).' }, 409);
    const kart = v.kart !== undefined ? String(v.kart || '') : secim.kart, yedek = v.yedek !== undefined ? (v.yedek ? String(v.yedek) : null) : secim.yedek;
    if (kart !== ZIRAAT && !saglayici(kart)) return j({ hata: 'Sağlayıcı bulunamadı.' }, 422);
    if (kart === ZIRAAT && yedek) return j({ hata: 'Ziraat Katılım seçiliyken yedek sağlayıcı kullanılmaz.' }, 422);
    if (yedek && (!saglayici(yedek) || yedek === kart)) return j({ hata: 'Yedek sağlayıcı, birincil sağlayıcıdan farklı bir yeni sağlayıcı olmalı.' }, 422);
    await env.SIPARIS.put(SECIM, JSON.stringify({ kart, yedek: yedek || null, taksit: false }));
    const S0 = saglayici(kart), a0 = S0 ? await ayarOku(env, S0) : null, acik = kart === ZIRAAT || vitrindeMi(S0, a0), yedekAcik = yedek && vitrindeMi(saglayici(yedek), await ayarOku(env, saglayici(yedek)));
    const neden = S0 && acikMi(S0, a0) && a0.test ? 'Seçtiğiniz sağlayıcı TEST modunda; test modundaki sağlayıcı müşteriye sunulmaz' : 'Seçtiğiniz sağlayıcı henüz bağlı ya da etkin değil';
    return j({ data: { secim: await secimOku(env), uyari: acik ? null : neden + '; ' + (yedekAcik ? 'o canlıya alınana kadar yedek sağlayıcı kullanılır.' : 'canlıya alınana kadar kartla ödeme Ziraat Katılım ile (açıksa) alınmaya devam eder.'), durum: await yeniDurum(env) } });
  }
  const m = p.match(/^\/pos\/altyapi\/([a-z0-9-]+)(\/test)?$/); const S = m && saglayici(m[1]); if (!S) return j({ hata: 'Sağlayıcı bulunamadı.' }, 404);
  const a = await ayarOku(env, S);
  if (!m[2] && req.method === 'GET') return j({ data: disa(S, a, origin, secim) });
  if (!m[2] && req.method === 'PUT') {
    let y; try { y = ayarBirlestir(S, a, v); } catch (e) { return j({ hata: e.message }, e.durum || 422); }
    await env.SIPARIS.put(kvAnahtari(S), JSON.stringify(y));
    return j({ data: disa(S, y, origin, secim) });
  }
  if (m[2] && req.method === 'POST') { // kaydetmeden önce de denenebilir: boş gizli alanlar kayıtlı değerle tamamlanır
    let y; try { y = ayarBirlestir(S, a, { ...v, aktif: undefined }); } catch (e) { return j({ hata: e.message }, 422); }
    if (!hazirMi(S, y)) return j({ data: { ok: false, mesaj: 'Önce zorunlu alanları doldurun.' } });
    let r; try { r = await S.test(baglam(req), y); } catch (e) { r = { ok: false, mesaj: 'Test yapılamadı: ' + String(e && e.message || e).slice(0, 200) }; }
    return j({ data: { ok: !!r.ok, mesaj: String(r.mesaj || '').slice(0, 400) } });
  }
  return j({ hata: 'yöntem' }, 405);
}

// ---------- Tarayıcı: sağlayıcının akışına göre ödemeye geçiş (form gönderme / iframe / yönlendirme) ----------
// window.teOdemeGit(yanit, kart, pencere): yanit /api/odeme/baslat ya da /api/tahsilat/baslat'ın döndürdüğü nesne.
// Kart alanları yalnız "form" akışında ve adaptör izin verirse (kartAlanlari) forma eklenir; doğrudan sağlayıcıya gider.
// kartAlanlari { ad, no, skt, cvv } ya da { ad, no, ay, yil, cvv } olabilir; ay/yil verilirse AA/YY bölünür (yanıtta kartYil: 4 → 20YY).
export const ODEME_ISTEMCI_JS = `window.teOdemeGit=function(d,kart,w){w=w||window;var D=w.document;
if(d.tip==='yonlendir'&&d.url){w.location.href=d.url;return null}
if(d.tip==='iframe'&&d.url){if(w!==window){w.location.href=d.url;return null}var o=D.getElementById('teOdIfr');if(o)o.remove();o=D.createElement('div');o.id='teOdIfr';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.style.cssText='position:fixed;inset:0;z-index:2147483646;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:10px';
var k=D.createElement('div');k.style.cssText='background:#fff;border-radius:16px;width:min(560px,100%);height:min(760px,96vh);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.3)';
var h=D.createElement('div');h.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid #e5e9e6;font:600 15px system-ui,sans-serif;color:#17201a';h.innerHTML='<span>Güvenli ödeme · tek çekim</span>';
var x=D.createElement('button');x.type='button';x.setAttribute('aria-label','Kapat');x.textContent='×';x.style.cssText='width:40px;height:40px;border:0;border-radius:10px;background:#f1f4f2;font-size:22px;cursor:pointer';x.onclick=function(){o.remove();D.body.style.overflow='';if(typeof w.teOdIfrKapat==='function')w.teOdIfrKapat()};h.appendChild(x);
var f=D.createElement('iframe');f.src=d.url;f.title='Güvenli ödeme';f.setAttribute('allow','payment');f.style.cssText='flex:1;border:0;width:100%';k.appendChild(h);k.appendChild(f);o.appendChild(k);D.body.appendChild(o);D.body.style.overflow='hidden';return null}
var fm=D.createElement('form');fm.method='POST';fm.action=d.gateway;var ek=function(a,b){var i=D.createElement('input');i.type='hidden';i.name=a;i.value=b;fm.appendChild(i)};Object.keys(d.inputs||{}).forEach(function(a){ek(a,d.inputs[a])});
var A=d.kartAlanlari;if(kart&&kart.no&&A){var t=window.teKartParca(kart,d.kartYil);ek(A.ad,kart.ad);ek(A.no,kart.no);if(A.skt)ek(A.skt,t.skt);if(A.ay)ek(A.ay,t.ay);if(A.yil)ek(A.yil,t.yil);ek(A.cvv,kart.cvv)}D.body.appendChild(fm);fm.submit();return fm};
window.teKartParca=function(k,h){var s=String(k.skt||'').replace(/\\D/g,''),ay=String(k.ay||s.slice(0,2)).replace(/\\D/g,''),yil=String(k.yil||s.slice(2,4)).replace(/\\D/g,'');if(ay.length===1)ay='0'+ay;if(h===4&&yil.length===2)yil='20'+yil;if(h===2&&yil.length===4)yil=yil.slice(2);return {ay:ay,yil:yil,skt:s||(ay+yil.slice(-2))}};
window.teKartliOde=function(o,kart,w){w=w||window;var D=w.document;if(!kart||!kart.no)return Promise.reject(new Error('Kart bilgilerini yazın.'));
if(o.sunucu){var fm=D.createElement('form');fm.method='POST';fm.action='/odeme/3d/'+(o.tur==='tahsilat'?'tahsilat':'siparis');fm.setAttribute('autocomplete','off');var ek=function(a,b){var i=D.createElement('input');i.type='hidden';i.name=a;i.value=b==null?'':String(b);fm.appendChild(i)};Object.keys(o.govde||{}).forEach(function(a){ek(a,o.govde[a])});
var t=window.teKartParca(kart,4);ek('kart_ad',kart.ad);ek('kart_no',kart.no);ek('kart_ay',t.ay);ek('kart_yil',t.yil);ek('kart_cvv',kart.cvv);D.body.appendChild(fm);fm.submit();return Promise.resolve(null)}
return fetch(o.adres,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o.govde||{})}).then(function(r){return r.json().then(function(d){if(!r.ok||!d.tip||d.tip==='html')throw new Error(d.hata||'Ödeme başlatılamadı');return window.teOdemeGit(d,kart,w)})})};`;
// window.teKartliOde(o, kart): kart alanı sitede olan sağlayıcılar için (yeniDurum.kartAlani).
//   o = { sunucu: yeniDurum.kartSunucuda, tur: 'siparis'|'tahsilat', adres: JSON başlatma adresi, govde: { no, t, link } | { id, t } }
//   sunucu ise kart, sayfanın kendi formuyla POST /odeme/3d/<tur> adresine gider (sunucu yalnız bellek içinde sağlayıcıya iletir);
//   değilse başlatma JSON'u alınır ve kart alanları tarayıcıdan doğrudan sağlayıcının formuna eklenir (AA/YY ay ve yıla bölünür).
