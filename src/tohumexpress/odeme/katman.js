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
export const kvAnahtari = (S) => S.kv || 'odeme:saglayici:' + S.kod;

export async function ayarOku(env, S) { try { return (env && env.SIPARIS && (await env.SIPARIS.get(kvAnahtari(S), 'json'))) || {}; } catch (e) { return {}; } }
export function hazirMi(S, a) {
  if (!S || !a) return false; if (typeof S.hazir === 'function') return !!S.hazir(a);
  return (S.alanlar || []).filter((z) => z.zorunlu).every((z) => a[z.ad] != null && String(a[z.ad]) !== '');
}
export const acikMi = (S, a) => !!(S && a && a.aktif && hazirMi(S, a));

export async function secimOku(env) {
  let v = null; try { v = env && env.SIPARIS ? await env.SIPARIS.get(SECIM, 'json') : null; } catch (e) {}
  const kart = v && saglayici(v.kart) ? v.kart : ZIRAAT;
  return { kart, yedek: v && v.yedek && v.yedek !== kart && saglayici(v.yedek) ? v.yedek : null, taksit: false }; // TEK ÇEKİM kuralı: taksit kapalı
}
// Yeni akışta sırayla denenecek sağlayıcılar: seçili (açıksa), sonra yedek (açıksa). Seçim Ziraat ise boş (pos.js çalışır).
export async function kartAdaylari(env) {
  const s = await secimOku(env), L = []; if (s.kart === ZIRAAT || !saglayici(s.kart)) return L;
  for (const kod of [s.kart, s.yedek].filter(Boolean)) { const S = saglayici(kod), a = await ayarOku(env, S); if (acikMi(S, a)) L.push({ S, a }); }
  return L;
}
// Yeni sağlayıcı seçili ve etkinse özet (gizli bilgi yok), değilse null → Ziraat akışı (pos.js) aynen çalışır
export async function yeniDurum(env) {
  const x = (await kartAdaylari(env))[0];
  return x ? { kart: true, taksit: false, saglayici: x.S.kod, ad: x.S.ad, tur: x.S.tur || 'odeme-kurulusu', akis: x.S.akis, kartAlani: !!x.S.kartAlani } : null;
}
// Ödeme sayfasındaki güven satırı
export const guvenMetni = (d) => (d && d.tur === 'banka' ? 'Kart bilgileri bankanın güvenli 3D Secure sayfasında girilir; tek çekim.' : 'Kart bilgileri ' + ((d && d.ad) || 'ödeme kuruluşunun') + ' güvenli ödeme sayfasında girilir; tek çekim.');

export const baglam = (req, ek = {}) => { let origin = ''; try { origin = new URL(req.url).origin; } catch (e) {} return { ip: (req.headers && (req.headers.get('CF-Connecting-IP') || req.headers.get('X-Real-IP'))) || '', origin, ...ek }; };

// Kartla ödemeyi başlatır; seçili sağlayıcı hata verirse yedeğe geçer. { kod, ad, yanit } ya da hata fırlatır.
// istek: { islemNo, tutar, donus: (kod) => dönüş adresi, kart (kart alanları tarayıcıdan gelecek mi), musteri, aciklama, fiziksel }
export async function odemeBaslat(env, ctx, istek) {
  const L = await kartAdaylari(env); if (!L.length) throw new Error('Kartla ödeme şu an kapalı.');
  let son = null;
  for (const { S, a } of L) {
    try {
      const donus = istek.donus(S.kod), bildirim = ctx.origin ? ctx.origin + '/odeme/bildirim/' + S.kod : undefined;
      const yanit = await S.baslat(ctx, a, { ...istek, ip: istek.ip || ctx.ip, donus, bildirim, kart: !!(istek.kart && S.kartAlani), taksit: 0 });
      return { kod: S.kod, ad: S.ad, yanit };
    } catch (e) { son = e; }
  }
  throw son || new Error('Ödeme başlatılamadı');
}
// Dönüş sayfası doğrulaması. kod: denemeyi başlatan sağlayıcı
export async function sonucDogrula(env, ctx, kod, args) {
  const S = saglayici(kod); if (!S) return { S: { ad: 'Ödeme', kod: kod || '' }, r: { durum: 'kontrol', bankaKod: null, bankaMesaj: 'Sağlayıcı bulunamadı: ' + kod, sorgu: null } };
  return { S, r: await S.sonuc(ctx, await ayarOku(env, S), args) };
}
// Sunucudan sunucuya bildirim (yalnız bildirim fonksiyonu olan adaptörler)
export async function bildirimAl(env, ctx, kod, govde) {
  const S = saglayici(kod); if (!S || typeof S.bildirim !== 'function') return null;
  const a = await ayarOku(env, S); if (!hazirMi(S, a)) return { S, r: { gecerli: false, yanit: 'not configured', durumKodu: 404 } };
  return { S, a, r: await S.bildirim(ctx, a, govde) };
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
  return tip === 'sorgu' ? S.sorgu(ctx, a, args.islemNo, args) : S[tip](ctx, a, { ...args, ip: args.ip || ctx.ip });
}

// ---------- Panel: Ayarlar › Ödeme › Ödeme altyapıları ----------
const adresler = (S, origin) => ({ donus: origin + '/odeme/donus/' + S.kod, tahsilat: origin + '/tahsilat/donus/' + S.kod, bildirim: S.bildirimUrl ? origin + '/odeme/bildirim/' + S.kod : null });
export function disa(S, a, origin, secim) {
  const deger = {}, kayitli = {};
  for (const z of S.alanlar || []) { if (z.gizli) kayitli[z.ad] = !!(a[z.ad] && String(a[z.ad]) !== ''); else deger[z.ad] = z.tur === 'onay' ? !!a[z.ad] : (a[z.ad] ?? ''); }
  const u = adresler(S, origin);
  let notlar = []; try { notlar = typeof S.panelNotu === 'function' ? S.panelNotu(u) : []; } catch (e) {}
  return { kod: S.kod, ad: S.ad, baslik: S.baslik || S.ad, aciklama: S.aciklama || '', tur: S.tur || 'odeme-kurulusu', akis: S.akis, kartAlani: !!S.kartAlani, taksitDestegi: !!S.taksit, testOrtami: !!S.testOrtami,
    alanlar: (S.alanlar || []).map((z) => ({ ad: z.ad, etiket: z.etiket, gizli: !!z.gizli, zorunlu: !!z.zorunlu, tur: z.tur || 'metin', ipucu: z.ipucu || '', uzunluk: z.uzunluk || 200, secenekler: z.secenekler || undefined })),
    deger, kayitli, aktif: !!a.aktif, test: !!a.test, hazir: hazirMi(S, a), acik: acikMi(S, a), adresler: u, notlar, secili: secim.kart === S.kod, yedek: secim.yedek === S.kod };
}
// Panelden gelen değerleri adaptör alanlarına göre temizleyip kaydeder. Gizli alan boş gelirse eskisi korunur.
export function ayarBirlestir(S, eski, v) {
  const a = { ...(eski || {}) };
  for (const z of S.alanlar || []) {
    if (v[z.ad] === undefined) continue;
    if (z.tur === 'onay') { a[z.ad] = !!v[z.ad]; continue; }
    if (z.gizli) { if (v[z.ad] !== '' && v[z.ad] != null) a[z.ad] = String(v[z.ad]).slice(0, z.uzunluk || 200); continue; }
    let x = temiz(v[z.ad]).slice(0, z.uzunluk || 200);
    if (z.tur === 'url' && x && !/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[^\s]*)?$/i.test(x)) throw new Error(z.etiket + ': https:// ile başlayan geçerli bir adres yazın.');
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
    const S0 = saglayici(kart), acik = kart === ZIRAAT || acikMi(S0, await ayarOku(env, S0)), yedekAcik = yedek && acikMi(saglayici(yedek), await ayarOku(env, saglayici(yedek)));
    return j({ data: { secim: await secimOku(env), uyari: acik ? null : 'Seçtiğiniz sağlayıcı henüz bağlı ya da etkin değil; ' + (yedekAcik ? 'o etkinleşene kadar yedek sağlayıcı kullanılır.' : 'etkinleşene kadar kartla ödeme Ziraat Katılım ile (açıksa) alınmaya devam eder.'), durum: await yeniDurum(env) } });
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
export const ODEME_ISTEMCI_JS = `window.teOdemeGit=function(d,kart,w){w=w||window;var D=w.document;
if(d.tip==='yonlendir'&&d.url){w.location.href=d.url;return null}
if(d.tip==='iframe'&&d.url){if(w!==window){w.location.href=d.url;return null}var o=D.getElementById('teOdIfr');if(o)o.remove();o=D.createElement('div');o.id='teOdIfr';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.style.cssText='position:fixed;inset:0;z-index:2147483646;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:10px';
var k=D.createElement('div');k.style.cssText='background:#fff;border-radius:16px;width:min(560px,100%);height:min(760px,96vh);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.3)';
var h=D.createElement('div');h.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid #e5e9e6;font:600 15px system-ui,sans-serif;color:#17201a';h.innerHTML='<span>Güvenli ödeme · tek çekim</span>';
var x=D.createElement('button');x.type='button';x.setAttribute('aria-label','Kapat');x.textContent='×';x.style.cssText='width:40px;height:40px;border:0;border-radius:10px;background:#f1f4f2;font-size:22px;cursor:pointer';x.onclick=function(){o.remove();D.body.style.overflow='';if(typeof w.teOdIfrKapat==='function')w.teOdIfrKapat()};h.appendChild(x);
var f=D.createElement('iframe');f.src=d.url;f.title='Güvenli ödeme';f.setAttribute('allow','payment');f.style.cssText='flex:1;border:0;width:100%';k.appendChild(h);k.appendChild(f);o.appendChild(k);D.body.appendChild(o);D.body.style.overflow='hidden';return null}
var fm=D.createElement('form');fm.method='POST';fm.action=d.gateway;var ek=function(a,b){var i=D.createElement('input');i.type='hidden';i.name=a;i.value=b;fm.appendChild(i)};Object.keys(d.inputs||{}).forEach(function(a){ek(a,d.inputs[a])});
var A=d.kartAlanlari;if(kart&&kart.no&&A){ek(A.ad,kart.ad);ek(A.no,kart.no);ek(A.skt,kart.skt);ek(A.cvv,kart.cvv)}D.body.appendChild(fm);fm.submit();return fm};`;
