// HasTürk Tahsilat — özel tahsilat sistemi (yalnız personelin oluşturduğu müşteriye özel ödeme linkleri ve sanal POS).
// Bağlamalar: env.TAHSILAT (KV). Dışarıdan sır gerekmez: şifreleme anahtarı ilk açılışta sistemce üretilir; POS, SMS ve bot doğrulama
// bilgilerinin tamamı panelden girilir. İsteğe bağlı: KURULUM_KODU tanımlıysa ilk yönetici hesabı bu kodla açılır.
import { json, hata, html, temiz, epostaMi, telNo, yuvarla, tutarEsit, istemciIp, rastgele, trGun, idZaman, tl, esitMi, GUVENLIK_BASLIKLARI } from './yardimci.js';
import { sifreOzet, sifreDogru, sifreKurali, oturumAc, oturumOku, oturumKapat, cerezYaz, csrfGecerli, girisKilitli, girisHatali, girisTemizle, denetim, b32Uret, totpDogrula, totpUri } from './guvenlik.js';
import { YETKILER, ROLLER, KAPSAMLAR, yetkili, posIzinli, markaIzinli, enCokTaksit, kullaniciDuzenle, kullaniciDisa, yetkiAsimi, gorebilir, gorunumAl, herkesiGorur } from './yetki.js';
import { markalar, marka, ayar, poslar, pos as posBul, posDisa, posHazir, posKimlik, sifrele, sifreCoz, tahsilatOku, tahsilatKaydet, tahsilatOlustur, ozetler, imzaBelirteci, imzaDogru, taksitSecenekleri } from './veri.js';
import { SAGLAYICILAR, saglayici } from './saglayici/index.js';
import { odemeBaslat, tamiKart, bekleyenSorgula, donusIsle, paytrBildirim, iadeTalep, iadeKarar, yenidenSorgula, kuralDenetle, linkSms, linkGecerli, DURUM_AD, SMS_VARSAYILAN } from './tahsilat.js';
import { odemeSayfasi, durumSayfasi } from './sayfa/odeme.js';
import { slipSayfasi } from './sayfa/slip.js';
import { girisSayfasi } from './sayfa/giris.js';
import { panelSayfasi } from './sayfa/panel.js';
import { botDogrula, botSiteAnahtari, tokenSor, BOT_YERLERI } from './bot.js';
import { STATIK } from './statik.gen.js';
import { xlsx } from './xlsx.js';
import { entApi, entPanel, donusAdresi } from './entegrasyon.js';

const VARSAYILAN_MARKA = { kod: 'hasturk', ad: 'HasTürk Gübre', logo: '/logo/hasturk.webp', renk: '#b3261e' };
const govdeOku = async (req, sinir = 64000) => { const t = await req.text(); if (t.length > sinir) throw new Error('İstek çok büyük'); try { return JSON.parse(t || '{}'); } catch (e) { return {}; } };
const kayitOku = (env, id) => env.TAHSILAT.get('kullanici:' + id, 'json');
async function kullanicilar(env) { const L = []; let c; do { const r = await env.TAHSILAT.list({ prefix: 'kullanici:', cursor: c }); for (const k of r.keys) { const u = await env.TAHSILAT.get(k.name, 'json'); if (u) L.push(u); } c = r.list_complete ? null : r.cursor; } while (c); return L; }
const tutarOku = (x) => yuvarla(+String(x ?? '').replace(/\s|TL/gi, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.') || 0);

// Bağlantı (link) ile tahsilata erişim: id + rastgele anahtar
async function linkTahsilat(env, id, tok) { const t = await tahsilatOku(env, temiz(id, 20)); return t && t.link && esitMi(t.link.tok, String(tok || '')) ? t : null; }
// Genel uçlarda kötüye kullanım sınırı (IP başına dakikada n istek)
// Personel girişi sel koruması (yalnız bellekte, KV'ye yazmaz): IP başına dakikada 20 istek. Hatalı şifre kilidi (guvenlik.js) aynen geçerli.
// Ödeme sayfası, kart, banka dönüşü ve sağlayıcı bildirimleri bu sınırın dışında.
const GIRIS_SEL = new Map();
function girisSeli(req, p) { const k = p + '|' + istemciIp(req) + '|' + Math.floor(Date.now() / 60000), n = (GIRIS_SEL.get(k) || 0) + 1; if (GIRIS_SEL.size > 20000) GIRIS_SEL.clear(); GIRIS_SEL.set(k, n); return n > 20; }
async function hizSiniri(env, req, ad, n) { const k = 'hiz:' + ad + ':' + istemciIp(req) + ':' + Math.floor(Date.now() / 60000), s = +(await env.TAHSILAT.get(k)) || 0; if (s >= n) return true; await env.TAHSILAT.put(k, String(s + 1), { expirationTtl: 120 }); return false; }

export default {
  async fetch(req, env, ctx) {
    try { return await yonlendir(req, env, ctx); }
    catch (e) { console.error('hata', e && e.stack ? e.stack.replace(/\d[\d \-]{10,}\d/g, '••••') : e); return /^\/api\//.test(new URL(req.url).pathname) ? hata('Beklenmeyen bir hata oluştu.', 500) : html('<h1>Beklenmeyen bir hata oluştu</h1>', 500); }
  },
};

async function yonlendir(req, env, ctx) {
  const u = new URL(req.url), p = u.pathname, m = req.method;
  if (u.protocol === 'http:' && !/^(localhost|127\.)/.test(u.hostname)) return Response.redirect('https://' + u.host + p + u.search, 301);

  // ---- Statik dosyalar (logo, panel betiği) ----
  if (STATIK[p] && m === 'GET') { const s = STATIK[p]; return new Response(Uint8Array.from(atob(s.b), (c) => c.charCodeAt(0)), { headers: { 'Content-Type': s.t, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' } }); }
  if (p.startsWith('/marka-logo/') && m === 'GET') {
    const d = await env.TAHSILAT.get('marka-logo:' + temiz(decodeURIComponent(p.slice(12)), 40), 'json'); if (!d) return new Response('', { status: 404 });
    return new Response(Uint8Array.from(atob(d.b), (c) => c.charCodeAt(0)), { headers: { 'Content-Type': d.t, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" } });
  }
  if (p === '/favicon.ico' && m === 'GET') { const s = STATIK['/ikon/hasturk-64.png']; return new Response(Uint8Array.from(atob(s.b), (c) => c.charCodeAt(0)), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' } }); }
  if (p === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain' } });
  if (p === '/' ) return Response.redirect(u.origin + '/panel', 302);

  // ---- Entegrasyon API (sunucudan sunucuya, Bearer anahtar; CORS yok, bot doğrulaması bu yolda çalışmaz) ----
  if (p.startsWith('/api/entegrasyon/')) return entApi(env, ctx, req, u);

  // ---- Müşteri tarafı ----
  let r;
  if ((r = p.match(/^\/o\/([0-9a-z]{15})\/([a-f0-9]{32})$/)) && m === 'GET') return musteriSayfa(env, req, r[1], r[2], u.searchParams.get('p') === '1');
  if (p === '/api/o/bin' && m === 'POST') {
    if (await hizSiniri(env, req, 'bin', 30)) return hata('Çok fazla istek.', 429);
    const v = await govdeOku(req), t = await linkTahsilat(env, v.id, v.tok), bin = String(v.bin || '').replace(/\D/g, '').slice(0, 8);
    if (!t || bin.length < 6) return json({});
    const P = await posBul(env, t.pos), S = P && saglayici(P.saglayici);
    const b = S && S.bin ? await S.bin(await posKimlik(env, P), bin).catch(() => null) : null;
    if (!b) return json({});
    const tip = String(b.tip || ''), kredi = /credit|kredi/i.test(tip), onOdemeli = /prepaid|ön ödemeli|on odemeli/i.test(tip), banka = !kredi && /debit|banka/i.test(tip);
    // Taksit yapılamayan kart (banka kartı, ön ödemeli) ya da sağlayıcının bu kart için bildirdiği taksitler; bilinmiyorsa null (hepsi gösterilir)
    const taksit = Array.isArray(b.taksitler) && b.taksitler.length ? b.taksitler.filter((n) => n >= 2) : (banka || onOdemeli) && !kredi ? [] : null;
    return json({ banka: b.banka || null, program: b.aile ? b.aile.charAt(0).toUpperCase() + b.aile.slice(1) : null, tip: kredi ? 'Kredi kartı' : onOdemeli ? 'Ön ödemeli kart' : banka ? 'Banka kartı' : null, aile: b.aile || null, taksit });
  }
  if (p === '/api/o/baslat' && m === 'POST') {
    if (await hizSiniri(env, req, 'baslat', 12)) return hata('Çok fazla deneme. Bir dakika sonra tekrar deneyin.', 429);
    const v = await govdeOku(req), t = await linkTahsilat(env, v.id, v.tok); if (!t) return hata('Ödeme bulunamadı.', 404);
    const bd = await botDogrula(env, req, v.bot, 'odeme'); if (!bd.ok) return hata(bd.mesaj, 403);
    const x = await odemeBaslat(env, req, t, { taksit: v.taksit, kartAilesi: v.aile, kim: 'musteri' });
    return x.hata ? hata(x.hata) : json(x);
  }
  if ((r = p.match(/^\/api\/odeme\/kart\/([a-f0-9]{32})$/)) && m === 'POST') {
    if (await hizSiniri(env, req, 'kart', 8)) return hata('Çok fazla deneme.', 429);
    const x = await tamiKart(env, req, r[1], await govdeOku(req, 2000), ctx); return x.hata ? hata(x.hata) : json(x);
  }
  if ((r = p.match(/^\/3d\/([a-f0-9]{32})$/)) && m === 'GET') {
    const h = await env.TAHSILAT.get('3dsayfa:' + r[1]); if (!h) return html('<p style="font:16px system-ui;padding:30px">Doğrulama sayfasının süresi doldu. Ödeme sayfasına dönüp tekrar deneyin.</p>', 410);
    await env.TAHSILAT.delete('3dsayfa:' + r[1]);
    return new Response(h, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': 'sandbox allow-forms allow-scripts allow-top-navigation allow-popups' } }); // bankanın 3D formu (ayrı köken: panel çerezine/CSRF'ye erişemez): kendi betiğiyle bankaya gönderir
  }
  if ((r = p.match(/^\/donus\/([A-Z0-9]{8,30})\/([0-9a-f]{32})$/)) && (m === 'POST' || m === 'GET')) {
    if (await hizSiniri(env, req, 'donus', 30)) return html('<p style="font:16px system-ui;padding:30px">Çok fazla istek. Lütfen biraz sonra tekrar deneyin.</p>', 429);
    const { t } = await donusIsle(env, ctx, req, r[1], r[2]);
    if (!t) return durumSayfasi({ t: null, M: VARSAYILAN_MARKA, tur: 'yok' });
    return Response.redirect(u.origin + '/o/' + t.id + '/' + t.link.tok + (t.kanal === 'sanal' ? '?p=1' : ''), 303);
  }
  if (p === '/bildirim/paytr' && m === 'POST') return paytrBildirim(env, ctx, req);
  if (p === '/api/o/durum' && m === 'POST') { const v = await govdeOku(req), t = await linkTahsilat(env, v.id, v.tok); if (t && t.durum === '3d') await bekleyenSorgula(env, ctx, req, t); return json({ durum: t ? t.durum : null }); }
  if ((r = p.match(/^\/slip\/([0-9a-z]{15})\/([a-f0-9]{32})$/)) && m === 'GET') {
    if (!(await imzaDogru(env, 'slip', r[1], r[2]))) return html('<h1>Belge bulunamadı</h1>', 404);
    const t = await tahsilatOku(env, r[1]); if (!t || !t.odeme) return html('<h1>Belge bulunamadı</h1>', 404);
    const M = (await marka(env, t.marka)) || VARSAYILAN_MARKA, P = await posBul(env, t.odeme.pos), y = await kayitOku(env, t.olusturan.id);
    return slipSayfasi({ t, M, P, yapan: y ? y.ad : t.olusturan.ad, dogrulama: (await imzaBelirteci(env, 'dogrula', t.id)).slice(0, 12).toUpperCase().replace(/(.{4})(?=.)/g, '$1-') });
  }

  // ---- Personel girişi ----
  if (p === '/giris' && m === 'GET') return girisSayfasi(false, await botSiteAnahtari(env, 'giris'));
  if (p === '/kurulum' && m === 'GET') return (await env.TAHSILAT.get('kurulum:tamam')) ? Response.redirect(u.origin + '/giris', 302) : girisSayfasi(true, await botSiteAnahtari(env, 'giris'), !!env.KURULUM_KODU);
  if ((p === '/api/kurulum' || p === '/api/giris') && m === 'POST' && girisSeli(req, p)) return new Response(JSON.stringify({ hata: 'Çok fazla deneme. Bir dakika sonra tekrar deneyin.' }), { status: 429, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Retry-After': '60', 'Cache-Control': 'no-store' } });
  if (p === '/api/kurulum' && m === 'POST') return kurulum(env, req);
  if (p === '/api/giris' && m === 'POST') return giris(env, req);
  if (p === '/cikis') { await oturumKapat(env, req); return new Response('', { status: 302, headers: { Location: '/giris', 'Set-Cookie': cerezYaz('', 0) } }); }
  if (p === '/panel' && m === 'GET') { const s = await oturumOku(env, req); if (!s) return Response.redirect(u.origin + ((await env.TAHSILAT.get('kurulum:tamam')) ? '/giris' : '/kurulum'), 302); return panelSayfasi(s.oturum.csrf); }
  if (p.startsWith('/api/p/')) {
    const s = await oturumOku(env, req); if (!s) return hata('Oturum süresi doldu; yeniden giriş yapın.', 401);
    if (!csrfGecerli(req, s)) return hata('Güvenlik doğrulaması başarısız; sayfayı yenileyin.', 403);
    if (!s.kul.totp && !/^\/api\/p\/(ben|2fa\/|sifre)/.test(p) && (await ikiAdimGerekli(env, s.kul))) return hata('Devam etmek için iki adımlı doğrulamayı açın (Hesabım).', 403);
    return panelApi(env, ctx, req, s, p.slice(6), u);
  }
  return html('<!doctype html><meta charset="utf-8"><title>Bulunamadı</title><p style="font:16px system-ui;padding:30px">Sayfa bulunamadı.</p>', 404);
}

async function musteriSayfa(env, req, id, tok, personel) {
  const t = await linkTahsilat(env, id, tok);
  if (!t) return durumSayfasi({ t: null, M: VARSAYILAN_MARKA, tur: 'yok' });
  const M = (await marka(env, t.marka)) || VARSAYILAN_MARKA;
  // Entegrasyonla açılan tahsilat: kesin sonuçta imzalı adresle bayi sitesine dönülür (başarısızlıkta "Tekrar dene" ile ödeme formu açılabilir)
  const donus = t.entegrasyon && (['odendi', 'iade', 'kismi_iade', 'iptal'].includes(t.durum) || t.durum === 'basarisiz') ? await donusAdresi(env, t) : null;
  if (['odendi', 'iade', 'kismi_iade', 'iptal'].includes(t.durum) && t.odeme) return durumSayfasi({ t, M, tur: 'odendi', slipUrl: '/slip/' + t.id + '/' + (await imzaBelirteci(env, 'slip', t.id)), donus, otomatik: t.durum === 'odendi' });
  if (donus && t.durum === 'basarisiz' && !new URL(req.url).searchParams.has('tekrar')) {
    const son = t.denemeler[t.denemeler.length - 1];
    if (son && son.durum === 'red') return durumSayfasi({ t, M, tur: 'basarisiz', donus, otomatik: true, tekrarUrl: linkGecerli(t) ? '/o/' + t.id + '/' + t.link.tok + '?tekrar=1' : null, mesaj: { baslik: 'Ödeme tamamlanamadı', metin: ((son.sonuc && son.sonuc.mesaj) || son.mesaj || 'Banka ödemeyi onaylamadı.') + ' Kartınızdan çekim yapılmadı.' } });
  }
  if (t.durum === '3d') return durumSayfasi({ t, M, tur: 'bekle' });
  if (t.durum === 'kontrol') return durumSayfasi({ t, M, tur: 'kontrol' });
  if (t.durum === 'link_iptal') return durumSayfasi({ t, M, tur: 'yok', mesaj: { baslik: 'Bağlantı iptal edildi', metin: 'Bu ödeme bağlantısı ' + M.ad + ' tarafından iptal edildi.' } });
  if (!linkGecerli(t)) return durumSayfasi({ t, M, tur: 'yok', mesaj: { baslik: 'Bağlantının süresi doldu', metin: 'Yeni bir ödeme bağlantısı için ' + M.ad + ' yetkilisiyle görüşün.' } });
  const P = await posBul(env, t.pos); if (!P || !posHazir(P)) return durumSayfasi({ t, M, tur: 'yok', mesaj: { baslik: 'Ödeme şu an alınamıyor', metin: 'Ödeme altyapısında geçici bir bakım var. Lütfen daha sonra tekrar deneyin.' } });
  const S = saglayici(P.saglayici), sec = taksitSecenekleri(P, Math.max(1, +t.taksit_en_cok || 1), t.tutar, t.vade, t.plan);
  const son = t.denemeler[t.denemeler.length - 1], hm = t.durum === 'basarisiz' && son && son.sonuc ? son.sonuc.mesaj + ' Kartınızdan çekim yapılmadı; bilgileri kontrol edip tekrar deneyebilirsiniz.' : '';
  return odemeSayfasi({ t: { ...t, personel }, M, P, S, secenekler: sec, hataMesaji: hm, personel: personel && t.kanal === 'sanal', bot: await botSiteAnahtari(env, 'odeme') });
}

// Sağlayıcının bildirdiği oranlar POS taksit tablosuna yazılır (kart programları arasından en yükseği: müşteriye yansıyan vade farkı hiçbir kartta eksik kalmaz)
function oranUygula(x, o) { x.taksit = { acik: true, vade: (x.taksit || {}).vade === 'firma' ? 'firma' : 'musteri', secenekler: o.secenekler, kaynak: { t: new Date().toISOString(), aileler: o.aileler } }; }

// Tahsilat formundaki taksit planı: tek çekim, peşin fiyatına taksit, vade farklı taksit (oran POS'taki banka oranından; personel yalnız artırabilir) ya da taksite özel fiyat
const PLAN_AD = { pesin: 'Peşin fiyatına taksit', vade: 'Vade farklı taksit', ozel: 'Taksite özel fiyat' };
function planYazi(plan) {
  if (!plan) return 'Tek çekim';
  return PLAN_AD[plan.tur] + ': ' + (plan.tek === false ? '' : 'tek çekim, ') + plan.secenekler.map((x) => x.n + ' taksit ' + tl(x.toplam)).join(', ');
}
function planOku(v, tutar, P, kul) {
  const tur = PLAN_AD[v.plan_tur] ? v.plan_tur : 'tek';
  if (tur === 'tek') return { plan: null, enCok: 1, vade: null, enYuksek: tutar };
  const izin = enCokTaksit(kul); if (izin < 2) return { hata: 'Taksit yetkiniz yok; yalnız tek çekim yapabilirsiniz.' };
  const posL = P.taksit && P.taksit.acik ? (P.taksit.secenekler || []).map((x) => +x.n).filter((n) => n >= 2) : [];
  if (!posL.length) return { hata: "Bu POS hesabında taksit yok; yalnız tek çekim yapılabilir." };
  const S = [], posO = {};
  for (const x of (P.taksit && P.taksit.acik ? P.taksit.secenekler || [] : [])) if (+x.n >= 2) posO[+x.n] = +x.oran || 0;
  for (const x of (Array.isArray(v.plan) ? v.plan : []).slice(0, 12)) {
    const n = parseInt(x && x.n, 10); if (!(n >= 2 && n <= 12) || S.some((z) => z.n === n)) continue;
    if (n > izin) return { hata: 'Taksit yetkiniz en çok ' + izin + ' taksit.' };
    if (!posL.includes(n)) return { hata: n + ' taksit bu POS hesabında kapalı.' };
    let oran = 0, toplam = tutar;
    if (tur === 'vade') {
      // Varsayılan: POS hesabındaki banka/kuruluş oranı. Personel yalnız artırabilir, düşüremez.
      const ham = String(x.oran ?? '').trim(), alt = posO[n], o = ham === '' ? alt : +ham.replace(',', '.');
      if (o == null || !isFinite(o)) return { hata: n + ' taksit için vade farkı oranını yazın (bu POS hesabında banka oranı tanımlı değil).' };
      if (alt != null && o < alt) return { hata: n + ' taksit için vade farkı bankanın oranından (%' + String(alt).replace('.', ',') + ') düşük olamaz.' };
      oran = Math.round(Math.max(0, Math.min(60, o)) * 100) / 100; toplam = Math.round(tutar * (1 + oran / 100) * 100) / 100;
    }
    else if (tur === 'ozel') { toplam = tutarOku(x.toplam); if (!(toplam >= 1) || toplam > tutar * 3) return { hata: n + ' taksit için müşterinin ödeyeceği toplam tutarı yazın.' }; oran = Math.round((toplam / tutar - 1) * 10000) / 100; }
    S.push({ n, oran, toplam });
  }
  if (!S.length) return { hata: 'En az bir taksit sayısı seçin.' };
  S.sort((a, b) => a.n - b.n);
  const tek = !(v.plan_tek === false || v.plan_tek === '0');
  return { plan: { tur, tek, secenekler: S }, enCok: S[S.length - 1].n, vade: tur === 'pesin' ? 'firma' : 'musteri', enYuksek: Math.max(tek ? tutar : 0, ...S.map((x) => x.toplam)) };
}

// İki adımlı doğrulama: kullanıcıya özel zorunluluk ya da Ayarlar'daki 'herkes için zorunlu' seçeneği
async function ikiAdimGerekli(env, kul) { return !!(kul.iki_adim_zorunlu || (await ayar(env)).iki_adim_herkes); }

async function kurulum(env, req) {
  if (await env.TAHSILAT.get('kurulum:tamam')) return hata('Kurulum zaten yapılmış.', 403);
  if (await hizSiniri(env, req, 'kurulum', 5)) return hata('Çok fazla deneme.', 429);
  const v = await govdeOku(req);
  if (env.KURULUM_KODU && !esitMi(String(v.kod || '').toUpperCase().replace(/[^0-9A-Z]/g, ''), String(env.KURULUM_KODU).toUpperCase().replace(/[^0-9A-Z]/g, ''))) return hata('Kurulum kodu hatalı.', 403);
  const eposta = String(v.eposta || '').trim().toLowerCase(); if (!epostaMi(eposta)) return hata('Geçerli bir e-posta yazın.');
  const sk = sifreKurali(v.sifre); if (sk) return hata(sk);
  const ad = temiz(v.ad, 80); if (ad.length < 3) return hata('Ad soyad yazın.');
  const id = rastgele(8), R = ROLLER.yonetici;
  const k = { id, ad, eposta, rol: 'yonetici', yetkiler: R.yetkiler, poslar: ['*'], markalar: ['*'], taksit: R.taksit, limit: R.limit, iade: R.iade, aktif: true, sahip: true, iki_adim_zorunlu: false, sifre: await sifreOzet(v.sifre), olusturma: new Date().toISOString() };
  await env.TAHSILAT.put('kullanici:' + id, JSON.stringify(k)); await env.TAHSILAT.put('eposta:' + eposta, id); await env.TAHSILAT.put('kurulum:tamam', '1');
  await denetim(env, req, k, 'kurulum', {});
  const o = await oturumAc(env, k, req);
  return json({ ok: true }, 200, { 'Set-Cookie': cerezYaz(o.tok) });
}

async function giris(env, req) {
  const v = await govdeOku(req), eposta = String(v.eposta || '').trim().toLowerCase().slice(0, 200), ip = istemciIp(req);
  if (await girisKilitli(env, eposta, ip)) return hata('Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.', 429);
  // Bot doğrulaması ilk adımda; 2 adımlı kod adımında yalnız ilk adımda verilen kısa ömürlü geçiş belirteci kabul edilir
  const gecis = /^[a-f0-9]{32}$/.test(String(v.gecis || '')) && (await env.TAHSILAT.get('botgecis:' + v.gecis)) === eposta;
  if (!gecis) { const bd = await botDogrula(env, req, v.bot, 'giris'); if (!bd.ok) return hata(bd.mesaj, 403); }
  const id = epostaMi(eposta) ? await env.TAHSILAT.get('eposta:' + eposta) : null, k = id ? await kayitOku(env, id) : null;
  const dogru = await sifreDogru(String(v.sifre || ''), k && k.sifre);
  if (!k || !dogru || !k.aktif) { await girisHatali(env, eposta, ip); await denetim(env, req, k || null, 'giris_hatali', { eposta: eposta.slice(0, 80) }); return hata('E-posta ya da şifre hatalı.', 401); }
  if (k.totp) {
    if (!v.kod) { const g = rastgele(16); await env.TAHSILAT.put('botgecis:' + g, eposta, { expirationTtl: 300 }); return json({ iki_adim: true, gecis: g }); }
    const a = await totpDogrula(k.totp, v.kod, k.totp_son || 0); if (!a) { await girisHatali(env, eposta, ip); return json({ iki_adim: true, hata: 'Doğrulama kodu hatalı.' }, 401); }
    k.totp_son = a;
  }
  await girisTemizle(env, eposta); k.son_giris = new Date().toISOString(); await env.TAHSILAT.put('kullanici:' + k.id, JSON.stringify(k));
  await denetim(env, req, k, 'giris', {});
  const o = await oturumAc(env, k, req);
  return json({ ok: true }, 200, { 'Set-Cookie': cerezYaz(o.tok) });
}

// Kullanıcının görebileceği tahsilatlar
const tDisa = (t, M, P) => ({ ...t, link: undefined, link_url: t.link ? '/o/' + t.id + '/' + t.link.tok : null, link_son: t.link && t.link.son, marka_ad: M ? M.ad : t.marka, pos_ad: P ? P.ad : t.pos, durum_ad: DURUM_AD[t.durum] || t.durum });

async function panelApi(env, ctx, req, s, p, u) {
  const kul = s.kul, m = req.method, y = (k) => yetkili(kul, k), yasak = () => hata('Bu işlem için yetkiniz yok.', 403);
  let r;
  if (p === '/ben') {
    const [ML, PL] = [await markalar(env), await poslar(env)];
    return json({ kul: { ...kullaniciDisa(kul), iki_adim_zorunlu: await ikiAdimGerekli(env, kul) }, yetki_katalog: YETKILER, kapsamlar: KAPSAMLAR, roller: Object.fromEntries(Object.entries(ROLLER).map(([k, v]) => [k, { ad: v.ad, yetkiler: v.yetkiler, taksit: v.taksit, limit: v.limit, iade: v.iade, gorunum: v.gorunum }])),
      markalar: ML.filter((x) => x.aktif !== false && markaIzinli(kul, x.kod)).map((x) => ({ kod: x.kod, ad: x.ad, logo: x.logo_kv ? '/marka-logo/' + x.kod + '?v=' + (x.logo_surum || 1) : x.logo, renk: x.renk })),
      poslar: PL.filter((x) => posHazir(x) && posIzinli(kul, x.id)).map((x) => ({ id: x.id, ad: x.ad, saglayici: x.saglayici, test: !!x.test, markalar: x.markalar || ['*'], taksit: x.taksit && x.taksit.acik ? (x.taksit.secenekler || []).map((t) => +t.n).filter((n) => n >= 2) : [], vade: (x.taksit || {}).vade || 'musteri', oranlar: x.taksit && x.taksit.acik ? x.taksit.secenekler : [] })),
      en_cok_taksit: enCokTaksit(kul), entegrasyon_yetki: !!(kul.sahip || y('entegrasyon_yonet')), saglayicilar: SAGLAYICILAR.map((x) => ({ kod: x.kod, ad: x.ad, tur: x.tur, alanlar: x.alanlar, not: (x.not || []).map((n) => n.replace('{bildirim}', u.origin + '/bildirim/paytr')), kartTarayicidan: x.kartTarayicidan, oranApi: !!x.oranlar })) });
  }
  if (p === '/sifre' && m === 'POST') {
    const v = await govdeOku(req); if (!(await sifreDogru(String(v.eski || ''), kul.sifre))) return hata('Mevcut şifre hatalı.');
    const sk = sifreKurali(v.yeni); if (sk) return hata(sk);
    kul.sifre = await sifreOzet(v.yeni); kul.oturum_surum = (kul.oturum_surum || 0) + 1; await env.TAHSILAT.put('kullanici:' + kul.id, JSON.stringify(kul));
    await denetim(env, req, kul, 'sifre_degisti', {}); const o = await oturumAc(env, kul, req);
    return json({ ok: true, mesaj: 'Şifreniz değiştirildi; diğer oturumlar kapatıldı.' }, 200, { 'Set-Cookie': cerezYaz(o.tok) });
  }
  if (p === '/2fa/baslat' && m === 'POST') { if (kul.totp) return hata('İki adımlı doğrulama zaten açık. Değiştirmek için önce kapatın ya da yöneticiden sıfırlatın.'); const g = b32Uret(); await env.TAHSILAT.put('totp-gecici:' + kul.id, g, { expirationTtl: 900 }); return json({ gizli: g, uri: totpUri(g, kul.eposta) }); }
  if (p === '/2fa/onay' && m === 'POST') {
    if (kul.totp) return hata('İki adımlı doğrulama zaten açık.'); const v = await govdeOku(req), g = await env.TAHSILAT.get('totp-gecici:' + kul.id); if (!g) return hata('Kurulum süresi doldu; yeniden başlatın.');
    const a = await totpDogrula(g, v.kod); if (!a) return hata('Kod hatalı. Uygulamadaki güncel kodu yazın.');
    kul.totp = g; kul.totp_son = a; await env.TAHSILAT.put('kullanici:' + kul.id, JSON.stringify(kul)); await env.TAHSILAT.delete('totp-gecici:' + kul.id);
    await denetim(env, req, kul, '2fa_acildi', {}); return json({ ok: true });
  }
  if (p === '/2fa/kapat' && m === 'POST') {
    if (await ikiAdimGerekli(env, kul)) return hata('Hesabınız için iki adımlı doğrulama zorunlu.');
    const v = await govdeOku(req); if (!(await totpDogrula(kul.totp, v.kod, kul.totp_son || 0))) return hata('Kod hatalı.');
    delete kul.totp; await env.TAHSILAT.put('kullanici:' + kul.id, JSON.stringify(kul)); await denetim(env, req, kul, '2fa_kapandi', {}); return json({ ok: true });
  }

  // ---- Tahsilat oluştur (link ya da sanal POS) ----
  if (p === '/tahsilat' && m === 'POST') {
    const v = await govdeOku(req), kanal = v.kanal === 'sanal' ? 'sanal' : 'link';
    if (kanal === 'sanal' ? !y('tahsilat_yap') : !y('link_olustur')) return yasak();
    const tutar = tutarOku(v.tutar); if (!(tutar >= 1) || tutar > 5e6) return hata('Tutarı yazın (1 TL – 5.000.000 TL).');
    const P = await posBul(env, String(v.pos || '')); if (!P || !posHazir(P)) return hata('Seçilen POS kullanılamıyor.');
    const M = await marka(env, String(v.marka || '')); if (!M || M.aktif === false) return hata('Marka seçin.');
    if (!(P.markalar || ['*']).includes('*') && !(P.markalar || []).includes(M.kod)) return hata('Bu POS ' + M.ad + ' için tanımlı değil.');
    const PL = planOku(v, tutar, P, kul); if (PL.hata) return hata(PL.hata);
    const enCok = PL.enCok, vade = PL.vade;
    const musteri = { ad: temiz(v.ad, 80), tel: telNo(v.tel), eposta: epostaMi(v.eposta) ? String(v.eposta).trim().toLowerCase() : '' };
    if (musteri.ad.length < 3) return hata('Müşterinin adını ya da firma unvanını yazın.');
    if (v.tel && !musteri.tel) return hata('Cep telefonunu 5XX XXX XX XX biçiminde yazın.');
    const kural = await kuralDenetle(env, kul, { pos: P.id, marka: M.kod, taksit_en_cok: enCok, tutar: PL.enYuksek }); if (kural) return hata(kural, 403);
    const sure = Math.max(1, Math.min(24 * 30, parseInt(v.sure_saat, 10) || (await ayar(env)).link_sure_saat || 72));
    const t = await tahsilatOlustur(env, { kanal, tutar, marka: M.kod, pos: P.id, taksit_en_cok: enCok, vade, plan: PL.plan, musteri, aciklama: temiz(v.aciklama, 200), referans: temiz(v.referans, 60),
      olusturan: { id: kul.id, ad: kul.ad }, link: { tok: rastgele(16), son: new Date(Date.now() + (kanal === 'sanal' ? 2 : sure) * 3600e3).toISOString() } });
    t.gecmis.push({ t: t.t, kim: kul.ad, olay: kanal === 'sanal' ? 'Sanal POS tahsilatı açıldı' : 'Ödeme linki oluşturuldu', detay: tl(tutar) + ' · ' + P.ad + ' · ' + planYazi(PL.plan) });
    let sms = null; if (kanal === 'link' && v.sms && musteri.tel) { sms = await linkSms(env, req, t, M); t.gecmis.push({ t: new Date().toISOString(), kim: kul.ad, olay: sms.ok ? 'Link SMS ile gönderildi' : 'Link SMS’i gönderilemedi', detay: sms.ok ? musteri.tel.replace(/(\d{3})\d{4}(\d{3})/, '$1****$2') : sms.hata }); }
    await tahsilatKaydet(env, t);
    await denetim(env, req, kul, kanal === 'sanal' ? 'sanal_pos' : 'link_olustur', { tahsilat: t.id, no: t.no, tutar, pos: P.id, marka: M.kod });
    return json({ ok: true, id: t.id, no: t.no, url: u.origin + '/o/' + t.id + '/' + t.link.tok + (kanal === 'sanal' ? '?p=1' : ''), sms });
  }
  // Pano: seçili dönem + önceki dönem karşılaştırması, günlük seri, marka/POS/taksit/kanal dağılımı, personel sıralaması, açık linkler
  if (p === '/pano' && m === 'GET') {
    const gun = [1, 7, 30, 90].includes(+u.searchParams.get('gun')) ? +u.searchParams.get('gun') : 30;
    const bugunBas = Date.parse(trGun(Date.now()) + 'T00:00:00+03:00'), bas = bugunBas - (gun - 1) * 864e5, oBas = bas - gun * 864e5;
    const L = (await ozetler(env, { sonTarih: new Date(oBas).toISOString() })).filter((x) => gorebilir(kul, x));
    const ok = (x) => ['odendi', 'kismi_iade', 'iade', 'iptal'].includes(x.d), ts = (x) => Date.parse(x.ot || x.ts);
    const simdi = L.filter((x) => Date.parse(x.ts) >= bas), once = L.filter((x) => Date.parse(x.ts) >= oBas && Date.parse(x.ts) < bas);
    const kpi = (X) => { const B = X.filter(ok), ciro = yuvarla(B.reduce((t, x) => t + x.c, 0)), iade = yuvarla(X.reduce((t, x) => t + (x.i || 0), 0)), say = X.filter((x) => x.d !== 'link_iptal').length;
      return { ciro, net: yuvarla(ciro - iade), iade, adet: X.length, basarili: B.length, oran: say ? Math.round((B.length / say) * 1000) / 10 : 0, ortalama: B.length ? yuvarla(ciro / B.length) : 0, taksitli: B.filter((x) => x.n > 1).length }; };
    const seri = []; for (let i = 0; i < gun; i++) { const g = trGun(bas + i * 864e5 + 36e5); seri.push({ g, ciro: 0, adet: 0 }); }
    const sIdx = Object.fromEntries(seri.map((x, i) => [x.g, i]));
    for (const x of simdi.filter(ok)) { const i = sIdx[trGun(ts(x))]; if (i != null) { seri[i].ciro = yuvarla(seri[i].ciro + x.c); seri[i].adet++; } }
    const ML = await markalar(env), PL = await poslar(env);
    const grupla = (anahtar, ad) => { const o = {}; for (const x of simdi.filter(ok)) { const k = anahtar(x); o[k] = o[k] || { kod: k, ad: ad(k), ciro: 0, adet: 0 }; o[k].ciro = yuvarla(o[k].ciro + x.c); o[k].adet++; } return Object.values(o).sort((a, b) => b.ciro - a.ciro); };
    const marka = grupla((x) => x.m, (k) => (ML.find((z) => z.kod === k) || {}).ad || k).map((x) => ({ ...x, logo: (ML.find((z) => z.kod === x.kod) || {}).logo || '' }));
    const pos = grupla((x) => x.p, (k) => (PL.find((z) => z.id === k) || {}).ad || k);
    const taksit = grupla((x) => (x.n > 1 ? x.n : 1), (k) => (+k > 1 ? k + ' taksit' : 'Tek çekim')).sort((a, b) => +a.kod - +b.kod);
    const kanal = { link: simdi.filter((x) => x.kn === 'link').length, sanal: simdi.filter((x) => x.kn === 'sanal').length };
    let personel = null;
    if (herkesiGorur(kul) || y('kullanici_analiz')) { const K = await kullanicilar(env); personel = K.map((k) => { const X = simdi.filter((x) => x.k === k.id), B = X.filter(ok); return { id: k.id, ad: k.ad, ciro: yuvarla(B.reduce((t, x) => t + x.c, 0)), adet: B.length, link: X.filter((x) => x.kn === 'link').length }; }).filter((x) => x.adet || x.link).sort((a, b) => b.ciro - a.ciro).slice(0, 6); }
    const acik = L.filter((x) => ['bekliyor', '3d'].includes(x.d)).slice(0, 8).map((x) => ({ id: x.id, no: x.no, a: x.a, tt: x.tt, d: x.d, ts: x.ts, m: x.m }));
    const son = simdi.slice(0, 8).map((x) => ({ id: x.id, no: x.no, a: x.a, tt: x.tt, c: x.c, d: x.d, ts: x.ts, m: x.m, n: x.n, kn: x.kn }));
    return json({ gun, kpi: kpi(simdi), onceki: kpi(once), bekleyen: L.filter((x) => ['bekliyor', '3d'].includes(x.d)).length, seri, marka, pos, taksit, kanal, personel, acik, son });
  }
  if (p === '/tahsilatlar' && m === 'GET') {
    const q = u.searchParams, bas = q.get('bas') ? new Date(q.get('bas') + 'T00:00:00+03:00').toISOString() : null, bit = q.get('bit') ? new Date(q.get('bit') + 'T23:59:59+03:00').toISOString() : null;
    let L = (await ozetler(env, { sonTarih: bas })).filter((x) => gorebilir(kul, x) && (!bit || x.ts <= bit));
    for (const [k, a] of [['durum', 'd'], ['marka', 'm'], ['pos', 'p'], ['kul', 'k'], ['kanal', 'kn']]) { const v = q.get(k); if (v) L = L.filter((x) => (k === 'durum' && v === 'basarili' ? ['odendi', 'kismi_iade'].includes(x.d) : String(x[a]) === v)); }
    const ara = String(q.get('q') || '').toLocaleLowerCase('tr').trim(); if (ara) L = L.filter((x) => (x.no + ' ' + x.a + ' ' + (x.r || '') + ' ' + (x.e || '')).toLocaleLowerCase('tr').includes(ara));
    const sayfa = Math.max(1, +q.get('sayfa') || 1), adet = 50;
    const ozet = { adet: L.length, basarili: L.filter((x) => ['odendi', 'kismi_iade'].includes(x.d)).length, ciro: yuvarla(L.filter((x) => ['odendi', 'kismi_iade', 'iade'].includes(x.d)).reduce((s, x) => s + x.c, 0)), iade: yuvarla(L.reduce((s, x) => s + (x.i || 0), 0)), bekleyen: L.filter((x) => ['bekliyor', '3d', 'basarisiz'].includes(x.d)).length };
    return json({ liste: L.slice((sayfa - 1) * adet, sayfa * adet), ozet, sayfa, toplam_sayfa: Math.max(1, Math.ceil(L.length / adet)) });
  }
  if ((r = p.match(/^\/tahsilat\/([0-9a-z]{15})(\/[a-z-]+)?$/))) {
    const t = await tahsilatOku(env, r[1]); if (!t) return hata('Tahsilat bulunamadı.', 404);
    if (!gorebilir(kul, { k: t.olusturan.id, m: t.marka })) return yasak();
    const alt = r[2] || '';
    if (!alt && m === 'GET') {
      const M = await marka(env, t.marka), P = await posBul(env, t.pos), kim = await kayitOku(env, t.olusturan.id);
      return json({ t: tDisa(t, M, P), slip_url: t.odeme ? '/slip/' + t.id + '/' + (await imzaBelirteci(env, 'slip', t.id)) : null, olusturan: kim ? { ad: kim.ad, eposta: kim.eposta } : t.olusturan,
        izin: { iade: y('iade_talep') && ['odendi', 'kismi_iade'].includes(t.durum), onay: y('iade_onay'), link_iptal: y('link_iptal') && ['bekliyor', 'basarisiz'].includes(t.durum), sms: y('link_olustur') && linkGecerli(t) && !!t.musteri.tel, sorgu: t.denemeler.length > 0 && !['odendi', 'iade', 'kismi_iade', 'iptal'].includes(t.durum) } });
    }
    if (alt === '/sms' && m === 'POST') { if (!y('link_olustur')) return yasak(); if (!linkGecerli(t)) return hata('Link geçerli değil.'); const M = await marka(env, t.marka), x = await linkSms(env, req, t, M); t.gecmis.push({ t: new Date().toISOString(), kim: kul.ad, olay: x.ok ? 'Link SMS ile yeniden gönderildi' : 'Link SMS’i gönderilemedi', detay: x.ok ? '' : x.hata }); await tahsilatKaydet(env, t); return x.ok ? json({ ok: true }) : hata(x.hata); }
    if (alt === '/link-iptal' && m === 'POST') { if (!y('link_iptal')) return yasak(); if (!['bekliyor', 'basarisiz'].includes(t.durum)) return hata('Bu link iptal edilemez.'); t.durum = 'link_iptal'; t.gecmis.push({ t: new Date().toISOString(), kim: kul.ad, olay: 'Link iptal edildi', detay: temiz((await govdeOku(req)).sebep, 200) }); await tahsilatKaydet(env, t); await denetim(env, req, kul, 'link_iptal', { tahsilat: t.id, no: t.no }); return json({ ok: true }); }
    if (alt === '/iade' && m === 'POST') { const x = await iadeTalep(env, req, kul, t, await govdeOku(req), ctx); return x.hata ? hata(x.hata, x.durum || 400) : json(x); }
    if (alt === '/iade-karar' && m === 'POST') { const v = await govdeOku(req), x = await iadeKarar(env, req, kul, t, String(v.iade || ''), !!v.onay, v.not, ctx); return x.hata ? hata(x.hata, x.durum || 400) : json(x); }
    if (alt === '/sorgula' && m === 'POST') { const x = await yenidenSorgula(env, ctx, req, kul, t); return x.hata ? hata(x.hata) : json(x); }
    if (alt === '/not' && m === 'POST') { const n = temiz((await govdeOku(req)).metin, 400); if (n.length < 2) return hata('Not yazın.'); t.gecmis.push({ t: new Date().toISOString(), kim: kul.ad, olay: 'Not', detay: n }); await tahsilatKaydet(env, t); return json({ ok: true }); }
    return hata('Bulunamadı', 404);
  }
  if (p === '/onaylar' && m === 'GET') {
    if (!y('iade_onay')) return yasak();
    const L = (await ozetler(env, { sonTarih: new Date(Date.now() - 180 * 864e5).toISOString() })).filter((x) => ['odendi', 'kismi_iade'].includes(x.d) && gorebilir(kul, x)), out = [];
    for (const x of L) { const t = await tahsilatOku(env, x.id); for (const i of (t && t.iadeler) || []) if (i.durum === 'onay_bekliyor') out.push({ id: t.id, no: t.no, musteri: t.musteri.ad, cekilen: t.cekilen, iade: i, kendi: i.talep.id === kul.id }); if (out.length > 100) break; }
    return json({ liste: out });
  }

  // ---- Kullanıcı analizi: hangi kullanıcı hangi tahsilatı yaptı, ne zaman, hangi POS/marka, başarı, iade, hareketler ----
  if (p === '/analiz' && m === 'GET') {
    if (!y('kullanici_analiz')) return yasak();
    const q = u.searchParams, gun = Math.max(1, Math.min(730, +q.get('gun') || 30)), bas = new Date(Date.now() - gun * 864e5).toISOString(), hedef = q.get('kul') || '';
    const L = await ozetler(env, { sonTarih: bas }), K = await kullanicilar(env), PL = await poslar(env), ML = await markalar(env);
    const ozetle = (X) => { const ok = X.filter((x) => ['odendi', 'kismi_iade', 'iade', 'iptal'].includes(x.d)); return { adet: X.length, basarili: ok.length, oran: X.length ? Math.round((ok.length / X.filter((x) => x.d !== 'link_iptal').length || 0) * 1000) / 10 : 0, ciro: yuvarla(ok.reduce((s, x) => s + x.c, 0)), net: yuvarla(ok.reduce((s, x) => s + x.c - (x.i || 0), 0)), iade: yuvarla(X.reduce((s, x) => s + (x.i || 0), 0)), ortalama: ok.length ? yuvarla(ok.reduce((s, x) => s + x.c, 0) / ok.length) : 0, taksitli: ok.filter((x) => x.n > 1).length, link: X.filter((x) => x.kn === 'link').length, sanal: X.filter((x) => x.kn === 'sanal').length, son: X[0] ? X[0].ts : null }; };
    const kullaniciTablo = K.map((k) => ({ id: k.id, ad: k.ad, rol: (ROLLER[k.rol] || {}).ad || k.rol, aktif: k.aktif, ...ozetle(L.filter((x) => x.k === k.id)) })).sort((a, b) => b.ciro - a.ciro);
    if (!hedef) return json({ gun, kullanicilar: kullaniciTablo });
    const X = L.filter((x) => x.k === hedef), hk = K.find((k) => k.id === hedef); if (!hk) return hata('Kullanıcı bulunamadı.', 404);
    const grupla = (f, ad) => { const o = {}; for (const x of X) { const g = f(x); o[g] = o[g] || { ad: ad(g), adet: 0, ciro: 0 }; o[g].adet++; if (['odendi', 'kismi_iade', 'iade', 'iptal'].includes(x.d)) o[g].ciro = yuvarla(o[g].ciro + x.c); } return Object.values(o).sort((a, b) => b.ciro - a.ciro); };
    const gunluk = {}; for (const x of X) { const g = trGun(x.ts); gunluk[g] = gunluk[g] || { gun: g, adet: 0, ciro: 0 }; gunluk[g].adet++; if (['odendi', 'kismi_iade', 'iade', 'iptal'].includes(x.d)) gunluk[g].ciro = yuvarla(gunluk[g].ciro + x.c); }
    const saat = Array.from({ length: 24 }, (_, h) => ({ saat: h, adet: 0 })); for (const x of X) saat[(new Date(x.ts).getUTCHours() + 3) % 24].adet++;
    const hareket = []; let c; do { const rr = await env.TAHSILAT.list({ prefix: 'denetim:', cursor: c, limit: 1000 }); for (const k of rr.keys) { if (k.metadata && k.metadata.t < bas) { c = null; break; } if (k.metadata && k.metadata.kul === hedef) { const d = await env.TAHSILAT.get(k.name, 'json'); if (d) hareket.push(d); if (hareket.length >= 300) { c = null; break; } } } if (c !== null) c = rr.list_complete ? null : rr.cursor; } while (c);
    const iadeler = []; for (const x of X.filter((z) => z.i > 0).slice(0, 50)) { const t = await tahsilatOku(env, x.id); for (const i of t.iadeler || []) iadeler.push({ no: t.no, id: t.id, ...i }); }
    return json({ gun, kullanici: kullaniciDisa(hk), ozet: ozetle(X), pos: grupla((x) => x.p, (g) => (PL.find((p) => p.id === g) || {}).ad || g), marka: grupla((x) => x.m, (g) => (ML.find((p) => p.kod === g) || {}).ad || g),
      durum: grupla((x) => x.d, (g) => DURUM_AD[g] || g), taksit: grupla((x) => (x.n > 1 ? x.n + ' taksit' : 'Tek çekim'), (g) => g), gunluk: Object.values(gunluk).sort((a, b) => (a.gun < b.gun ? -1 : 1)), saat, islemler: X.slice(0, 300), hareket, iadeler, kullanicilar: kullaniciTablo.map((k) => ({ id: k.id, ad: k.ad })) });
  }
  if ((p === '/rapor' || p === '/rapor.xlsx') && m === 'GET') {
    if (!y('rapor')) return yasak();
    const q = u.searchParams, bas = new Date((q.get('bas') || trGun(Date.now() - 30 * 864e5)) + 'T00:00:00+03:00').toISOString(), bit = new Date((q.get('bit') || trGun(Date.now())) + 'T23:59:59+03:00').toISOString();
    const L = (await ozetler(env, { sonTarih: bas })).filter((x) => x.ts <= bit && gorebilir(kul, x)), K = await kullanicilar(env), PL = await poslar(env), ML = await markalar(env);
    const ad = { k: (g) => (K.find((x) => x.id === g) || {}).ad || g, p: (g) => (PL.find((x) => x.id === g) || {}).ad || g, m: (g) => (ML.find((x) => x.kod === g) || {}).ad || g, g: (g) => g };
    const grup = ['k', 'p', 'm', 'g'].includes(q.get('grup')) ? q.get('grup') : 'g', o = {};
    for (const x of L) { const g = grup === 'g' ? trGun(x.ts) : x[grup]; const s = (o[g] = o[g] || { ad: ad[grup](g), adet: 0, basarili: 0, ciro: 0, iade: 0, taksitli: 0 }); s.adet++; if (['odendi', 'kismi_iade', 'iade', 'iptal'].includes(x.d)) { s.basarili++; s.ciro = yuvarla(s.ciro + x.c); if (x.n > 1) s.taksitli++; } s.iade = yuvarla(s.iade + (x.i || 0)); }
    const satir = Object.values(o).map((s) => ({ ...s, net: yuvarla(s.ciro - s.iade) })).sort((a, b) => (grup === 'g' ? (a.ad < b.ad ? 1 : -1) : b.ciro - a.ciro));
    if (p === '/rapor') return json({ grup, satir, toplam: satir.reduce((t, s) => ({ adet: t.adet + s.adet, basarili: t.basarili + s.basarili, ciro: yuvarla(t.ciro + s.ciro), iade: yuvarla(t.iade + s.iade), net: yuvarla(t.net + s.net) }), { adet: 0, basarili: 0, ciro: 0, iade: 0, net: 0 }) });
    await denetim(env, req, kul, 'rapor_excel', { bas, bit });
    const dosya = xlsx([
      { ad: 'Özet', basliklar: [{ g: 'Gün', k: 'Kullanıcı', p: 'POS', m: 'Marka' }[grup], 'İşlem', 'Başarılı', 'Tahsilat (TL)', 'İade (TL)', 'Net (TL)', 'Taksitli'], satirlar: satir.map((s) => [s.ad, s.adet, s.basarili, s.ciro, s.iade, s.net, s.taksitli]), genislik: [26, 10, 10, 16, 14, 16, 10] },
      { ad: 'İşlemler', basliklar: ['Tarih', 'Tahsilat no', 'Müşteri', 'Marka', 'POS', 'Kullanıcı', 'Kanal', 'Durum', 'Tutar', 'Çekilen', 'İade', 'Taksit'], satirlar: L.map((x) => [new Date(x.ts).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' }), x.no, x.a, ad.m(x.m), ad.p(x.p), ad.k(x.k), x.kn === 'sanal' ? 'Sanal POS' : 'Link', DURUM_AD[x.d] || x.d, x.tt, x.c, x.i || 0, x.n]), genislik: [18, 16, 26, 16, 18, 18, 10, 14, 12, 12, 10, 8] },
    ]);
    return new Response(dosya, { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="tahsilat-raporu-' + trGun(Date.now()) + '.xlsx"', ...GUVENLIK_BASLIKLARI } });
  }

  // ---- Kullanıcı yönetimi ----
  if (p === '/kullanicilar' && m === 'GET') { if (!y('kullanici_yonet') && !y('kullanici_analiz')) return yasak(); return json({ liste: (await kullanicilar(env)).map(kullaniciDisa).sort((a, b) => a.ad.localeCompare(b.ad, 'tr')) }); }
  if (p === '/kullanici' && m === 'POST') {
    if (!y('kullanici_yonet')) return yasak();
    const v = await govdeOku(req), PL = (await poslar(env)).map((x) => x.id), ML = (await markalar(env)).map((x) => x.kod);
    let k;
    if (v.id) {
      k = await kayitOku(env, String(v.id)); if (!k) return hata('Kullanıcı bulunamadı.', 404);
      if (k.sahip && !kul.sahip) return hata('Sistem sahibinin hesabı yalnız kendisi tarafından değiştirilebilir.', 403);
      if (k.id !== kul.id) { const ya = yetkiAsimi(kul, k); if (ya) return hata('Bu kullanıcının yetkileri sizinkinden geniş; hesabını değiştiremezsiniz.', 403); }
      if (k.id === kul.id && (v.aktif === false || (Array.isArray(v.yetkiler) && !v.yetkiler.includes('kullanici_yonet')))) return hata('Kendi yönetim yetkinizi kaldıramaz, hesabınızı pasifleştiremezsiniz.');
    } else {
      const eposta = String(v.eposta || '').trim().toLowerCase(); if (!epostaMi(eposta)) return hata('Geçerli bir e-posta yazın.');
      if (await env.TAHSILAT.get('eposta:' + eposta)) return hata('Bu e-postayla bir kullanıcı zaten var.');
      const sk = sifreKurali(v.sifre); if (sk) return hata(sk);
      const R = ROLLER[v.rol] || ROLLER.tahsilat;
      k = { id: rastgele(8), eposta, rol: ROLLER[v.rol] ? v.rol : 'tahsilat', yetkiler: R.yetkiler, poslar: [], markalar: [], taksit: R.taksit, limit: R.limit, iade: R.iade, gorunum: R.gorunum, aktif: true, sifre: await sifreOzet(v.sifre), olusturma: new Date().toISOString(), olusturan: kul.id };
    }
    // Yetki yükseltme koruması: kimse kendinde olmayan bir yetkiyi başkasına veremez
    if (Array.isArray(v.yetkiler) && !kul.sahip) { const fazla = v.yetkiler.filter((x) => !kul.yetkiler.includes(x)); if (fazla.length) return hata('Sizde olmayan yetkileri veremezsiniz: ' + fazla.join(', '), 403); }
    // Görünürlük yükseltme koruması: kişi, kendi görebildiğinden geniş kapsam veremez
    if (v.gorunum && !kul.sahip && !herkesiGorur(kul)) {
      const bg = gorunumAl(kul);
      if (v.gorunum.kapsam === 'tum') return hata('Tüm tahsilatları görme kapsamını yalnız tümünü görebilen bir yönetici verebilir.', 403);
      if (v.gorunum.kapsam === 'ozel' && ((v.gorunum.kullanicilar || []).some((x) => x !== kul.id && !bg.kullanicilar.includes(x)) || (v.gorunum.markalar || []).some((x) => !bg.markalar.includes(x)))) return hata('Kendi göremediğiniz kullanıcı ya da markaları veremezsiniz.', 403);
    }
    const eski = JSON.stringify(kullaniciDisa(k));
    k = kullaniciDuzenle(k, v, PL, ML); if (!k.ad || k.ad.length < 3) return hata('Ad soyad yazın.');
    { const ya = yetkiAsimi(kul, k); if (ya) return hata(ya, 403); }
    if (eski !== JSON.stringify(kullaniciDisa(k)) && v.id) k.oturum_surum = (k.oturum_surum || 0) + 1; // yetki değişince açık oturumlar düşer
    await env.TAHSILAT.put('kullanici:' + k.id, JSON.stringify(k)); await env.TAHSILAT.put('eposta:' + k.eposta, k.id);
    await denetim(env, req, kul, v.id ? 'kullanici_guncelle' : 'kullanici_ekle', { hedef: k.id, hedef_ad: k.ad, once: v.id ? JSON.parse(eski) : null, sonra: kullaniciDisa(k) });
    return json({ ok: true, kul: kullaniciDisa(k) });
  }
  if ((r = p.match(/^\/kullanici\/([a-f0-9]{16})\/(sifre|oturum|2fa-sifirla)$/)) && m === 'POST') {
    if (!y('kullanici_yonet')) return yasak();
    const k = await kayitOku(env, r[1]); if (!k) return hata('Kullanıcı bulunamadı.', 404); if (k.sahip && !kul.sahip) return yasak(); if (k.id !== kul.id && yetkiAsimi(kul, k)) return hata('Bu kullanıcının yetkileri sizinkinden geniş; bu işlemi yapamazsınız.', 403);
    if (r[2] === 'sifre') { const v = await govdeOku(req), sk = sifreKurali(v.sifre); if (sk) return hata(sk); k.sifre = await sifreOzet(v.sifre); }
    if (r[2] === '2fa-sifirla') delete k.totp;
    k.oturum_surum = (k.oturum_surum || 0) + 1; await env.TAHSILAT.put('kullanici:' + k.id, JSON.stringify(k));
    await denetim(env, req, kul, { sifre: 'kullanici_sifre_sifirla', oturum: 'kullanici_oturum_kapat', '2fa-sifirla': 'kullanici_2fa_sifirla' }[r[2]], { hedef: k.id, hedef_ad: k.ad });
    return json({ ok: true });
  }

  // ---- POS hesapları ----
  if (p === '/poslar' && m === 'GET') { if (!y('pos_yonet')) return yasak(); return json({ liste: (await poslar(env)).map(posDisa) }); }
  if (p === '/pos' && m === 'POST') {
    if (!y('pos_yonet')) return yasak();
    const v = await govdeOku(req), L = await poslar(env); let x = v.id ? L.find((z) => z.id === v.id) : null;
    const S = saglayici(x ? x.saglayici : v.saglayici); if (!S) return hata('Sağlayıcı seçin.');
    if (!x) { x = { id: S.kod + '-' + rastgele(3), saglayici: S.kod, kimlik: {}, olusturma: new Date().toISOString() }; L.push(x); }
    if (v.ad != null) x.ad = temiz(v.ad, 60) || S.ad;
    if (v.aktif != null) x.aktif = !!v.aktif; if (v.test != null) x.test = !!v.test;
    for (const f of S.alanlar) { const d = v.kimlik && v.kimlik[f.ad]; if (d == null || d === '' || d === '••••••') continue; x.kimlik[f.ad] = f.gizli ? await sifrele(env, String(d).trim()) : temiz(d, 200); }
    if (v.taksit) x.taksit = { acik: !!v.taksit.acik, vade: v.taksit.vade === 'firma' ? 'firma' : 'musteri', secenekler: (v.taksit.secenekler || []).map((t) => ({ n: parseInt(t.n, 10), oran: Math.round(Math.max(0, Math.min(60, +String(t.oran).replace(',', '.') || 0)) * 100) / 100 })).filter((t) => t.n >= 2 && t.n <= 12).filter((t, i, a) => a.findIndex((z) => z.n === t.n) === i).sort((a, b) => a.n - b.n) };
    if (Array.isArray(v.markalar)) x.markalar = v.markalar.includes('*') || !v.markalar.length ? ['*'] : v.markalar.map((z) => temiz(z, 40));
    if (x.aktif && !posHazir(x)) x.aktif = false;
    await env.TAHSILAT.put('ayar:poslar', JSON.stringify(L));
    await denetim(env, req, kul, 'pos_guncelle', { pos: x.id, aktif: !!x.aktif, test: !!x.test }); // gizli değerler kayda yazılmaz
    return json({ ok: true, pos: posDisa(x), uyari: v.aktif && !x.aktif ? 'Zorunlu alanlar eksik olduğu için POS açılmadı.' : null });
  }
  if ((r = p.match(/^\/pos\/([a-z]+-[a-f0-9]{6})\/oranlar$/)) && m === 'POST') {
    if (!y('pos_yonet')) return yasak();
    const L = await poslar(env), x = L.find((z) => z.id === r[1]); if (!x) return hata('POS bulunamadı.', 404);
    const S = saglayici(x.saglayici); if (!S.oranlar) return hata(S.ad + ' taksit oranlarını API ile bildirmiyor. Oranları POS hesabını düzenleyerek elle girin.');
    let o; try { o = await S.oranlar(await posKimlik(env, x)); } catch (e) { o = { ok: false, mesaj: 'Oranlar alınamadı' }; }
    if (!o.ok) return hata(o.mesaj || 'Oranlar alınamadı.');
    oranUygula(x, o); await env.TAHSILAT.put('ayar:poslar', JSON.stringify(L));
    await denetim(env, req, kul, 'pos_oran', { pos: x.id, adet: o.secenekler.length });
    return json({ ok: true, secenekler: o.secenekler, aileler: o.aileler });
  }
  if ((r = p.match(/^\/pos\/([a-z]+-[a-f0-9]{6})\/test$/)) && m === 'POST') {
    if (!y('pos_yonet')) return yasak();
    const L = await poslar(env), x = L.find((z) => z.id === r[1]); if (!x) return hata('POS bulunamadı.', 404);
    const S = saglayici(x.saglayici); let t; try { t = await S.test(await posKimlik(env, x)); } catch (e) { t = { ok: false, mesaj: 'Test yapılamadı' }; }
    if (t.ok && S.oranlar) { try { const o = await S.oranlar(await posKimlik(env, x)); if (o.ok) { oranUygula(x, o); t.mesaj = (t.mesaj || '') + ' Taksit oranları güncellendi.'; } else if (o.mesaj) t.mesaj = (t.mesaj || '') + ' Taksit oranları alınamadı: ' + String(o.mesaj).slice(0, 120); } catch (e) { /* oranlar alınamazsa test sonucu değişmez */ } }
    x.son_test = { t: new Date().toISOString(), ok: !!t.ok, uyari: !!t.uyari, mesaj: String(t.mesaj || '').slice(0, 200) }; await env.TAHSILAT.put('ayar:poslar', JSON.stringify(L));
    await denetim(env, req, kul, 'pos_test', { pos: x.id, ok: !!t.ok }); return json(t);
  }

  // ---- Entegrasyonlar (API bağlantıları) ----
  if (p === '/entegrasyonlar' || p === '/entegrasyon' || /^\/entegrasyon\/ent-[a-f0-9]{8}\/anahtar$/.test(p)) {
    if (!(kul.sahip || y('entegrasyon_yonet'))) return yasak();
    if (p === '/entegrasyonlar' ? m !== 'GET' : m !== 'POST') return hata('Bulunamadı', 404);
    return entPanel(env, req, kul, p, m === 'POST' ? await govdeOku(req) : {});
  }

  // ---- Markalar ----
  if (p === '/markalar' && m === 'GET') { if (!y('marka_yonet')) return yasak(); return json({ liste: await markalar(env) }); }
  if (p === '/marka' && m === 'POST') {
    if (!y('marka_yonet')) return yasak();
    const v = await govdeOku(req, 600000), L = (await env.TAHSILAT.get('ayar:markalar', 'json')) || [], kod = temiz(v.kod, 40).toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!kod) return hata('Marka kodu gerekli.');
    let x = L.find((z) => z.kod === kod); if (!x) { x = { kod }; L.push(x); }
    for (const a of ['ad', 'unvan', 'adres', 'tel', 'eposta', 'site', 'vergi']) if (v[a] != null) x[a] = temiz(v[a], a === 'adres' ? 240 : 120);
    if (v.renk && /^#[0-9a-f]{6}$/i.test(v.renk)) x.renk = v.renk;
    if (v.kurulus_notu != null) x.kurulus_notu = !!v.kurulus_notu; if (v.aktif != null) x.aktif = !!v.aktif;
    if (v.logo && /^data:image\/(png|webp|jpeg);base64,/.test(v.logo)) { const [bas, b] = v.logo.split(','), t = bas.slice(5, bas.indexOf(';')); if (b.length > 400000) return hata('Logo en çok 300 KB olabilir.'); await env.TAHSILAT.put('marka-logo:' + kod, JSON.stringify({ t, b })); x.logo_kv = true; x.logo_surum = (x.logo_surum || 0) + 1; }
    if (!x.ad) return hata('Marka adı gerekli.');
    await env.TAHSILAT.put('ayar:markalar', JSON.stringify(L)); await denetim(env, req, kul, 'marka_guncelle', { marka: kod });
    return json({ ok: true });
  }

  // ---- Genel ayarlar ----
  if (p === '/ayarlar' && m === 'GET') { if (!y('marka_yonet') && !y('pos_yonet')) return yasak(); const a = await ayar(env); return json({ ...a, sms: { kullanici: a.sms.kullanici || '', baslik: a.sms.baslik || '', sifre_var: !!a.sms.sifre }, sms_sablon: { ...SMS_VARSAYILAN, ...(a.sms_sablon || {}) }, bot: { acik: !!(a.bot && a.bot.acik), site_key: (a.bot || {}).site_key || '', gizli_var: !!(a.bot && a.bot.gizli), giris: (a.bot || {}).giris !== false, odeme: (a.bot || {}).odeme !== false }, bot_yerleri: BOT_YERLERI }); }
  if (p === '/ayarlar' && m === 'POST') {
    if (!y('marka_yonet') && !y('pos_yonet')) return yasak();
    const v = await govdeOku(req), a = await ayar(env);
    if (v.link_sure_saat != null) a.link_sure_saat = Math.max(1, Math.min(720, parseInt(v.link_sure_saat, 10) || 72));
    if (v.iade_onay != null) { if (!kul.sahip && v.iade_onay === false) return hata('Çift onay kuralını yalnız sistem sahibi kapatabilir.', 403); a.iade_onay = !!v.iade_onay; }
    if (v.slip_sms != null) a.slip_sms = !!v.slip_sms;
    if (v.iki_adim_herkes != null) { if (!kul.sahip && a.iki_adim_herkes && !v.iki_adim_herkes) return hata('Bu zorunluluğu yalnız sistem sahibi kaldırabilir.', 403); a.iki_adim_herkes = !!v.iki_adim_herkes; }
    if (v.sms) { a.sms = a.sms || {}; if (v.sms.kullanici != null) a.sms.kullanici = temiz(v.sms.kullanici, 60); if (v.sms.baslik != null) a.sms.baslik = temiz(v.sms.baslik, 20); if (v.sms.sifre) a.sms.sifre = await sifrele(env, String(v.sms.sifre)); }
    if (v.bot) {
      const b = { ...(a.bot || {}) }, eskiAnahtar = b.site_key, eskiGizli = b.gizli;
      if (v.bot.site_key != null) { const s = String(v.bot.site_key).trim(); if (s && !/^[0-9A-Za-z_-]{10,120}$/.test(s)) return hata('Site anahtarı geçersiz görünüyor.'); b.site_key = s; }
      if (v.bot.gizli) { const g = String(v.bot.gizli).trim(); if (!/^[0-9A-Za-z_-]{10,200}$/.test(g)) return hata('Gizli anahtar geçersiz görünüyor.'); b.gizli = await sifrele(env, g); }
      for (const y of Object.keys(BOT_YERLERI)) if (v.bot[y] != null) b[y] = !!v.bot[y];
      const degisti = b.site_key !== eskiAnahtar || b.gizli !== eskiGizli || !a.bot || !a.bot.acik;
      if (v.bot.acik && degisti) { // yanlış anahtarla girişin kilitlenmemesi için açmadan önce canlı doğrulama istenir
        if (!b.site_key || !b.gizli) return hata('Site anahtarı ve gizli anahtarı girin.');
        const s = await tokenSor(await sifreCoz(env, b.gizli), v.bot.deneme, req); if (!s.ok) return hata('Bot doğrulaması açılmadı: ' + s.mesaj);
      }
      b.acik = !!v.bot.acik; a.bot = b;
    }
    if (v.sms_sablon) a.sms_sablon = { link: temiz(v.sms_sablon.link, 600) || SMS_VARSAYILAN.link, slip: temiz(v.sms_sablon.slip, 600) || SMS_VARSAYILAN.slip };
    await env.TAHSILAT.put('ayar:genel', JSON.stringify(a)); await denetim(env, req, kul, 'ayar_guncelle', { alanlar: Object.keys(v).join(',') });
    return json({ ok: true });
  }

  // ---- Denetim kaydı ----
  if (p === '/denetim' && m === 'GET') {
    if (!y('denetim')) return yasak();
    const hedef = u.searchParams.get('kul') || '', L = []; let c = u.searchParams.get('c') || undefined, sonraki = null;
    do { const rr = await env.TAHSILAT.list({ prefix: 'denetim:', cursor: c, limit: 200 }); for (const k of rr.keys) if (!hedef || (k.metadata && k.metadata.kul === hedef)) { const d = await env.TAHSILAT.get(k.name, 'json'); if (d) L.push(d); } c = rr.list_complete ? null : rr.cursor; sonraki = c; } while (c && L.length < 100);
    return json({ liste: L.slice(0, 150), sonraki });
  }
  return hata('Bulunamadı', 404);
}
