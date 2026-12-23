// HasTürk Bayi — bayilerin sipariş verdiği B2B sistemi (ayrı worker).
// Bağlama: env.BAYI (KV). Dışarıdan sır gerekmez: ilk yönetici /yonetim adresinden kurulur; SMS ve banka bilgileri panelden girilir.
// Bayi tarafı: / (giriş, katalog, hızlı sipariş, sepet, siparişler, cari ekstre, hesabım). Yönetim: /yonetim.
import { json, hata, html, temiz, epostaMi, telNo, yuvarla, istemciIp, yeniId, trGun, GUVENLIK_BASLIKLARI, nonce } from './yardimci.js';
import { sifreOzet, sifreDogru, sifreKurali, oturumAc, oturumOku, oturumKapat, cerezYaz, csrfGecerli, girisKilitli, girisHatali, girisTemizle, hizSiniri, sifrele, sifreCoz } from './guvenlik.js';
import { urunDisa, sepetHesap, kuralAl, yuv, etkinBayi, birim, iskontoOzet } from './fiyat.js';
import { cariOzet, kullanilabilir, yontemler, hesapAl, hatirlatmaAdayi, HESAP_AD, yaslandirma, odemeAnaliz } from './cari.js';
import { ayarOku, urunlerOku, urunlerYaz, ep, bayiOku, bayiYaz, bayiler, cariOku, cariEkle, siparisOku, siparisYaz, siparisNo, kayitEkle, gruplarOku, gruplarYaz, grupAl,
  kategorilerOku, kategorilerYaz, siparisNoIle, hareketYaz, tedarikciOku, tedarikciYaz, tedarikciler, tsiparisOku, tsiparisYaz, tcariOku, tcariEkle } from './veri.js';
import { baglanti, kartHazir, linkOlustur, durumSorgula, baglantiTest, donusImzaDogru, govdeImzaDogru, zamanGecerli, TDURUM } from './odeme.js';
import { adresDogrula } from './adres.js';
import { STATIK } from './statik.gen.js';

const GUN = 86400000;
const govdeOku = async (req, sinir = 200000) => { const t = await req.text(); if (t.length > sinir) throw new Error('İstek çok büyük'); try { return JSON.parse(t || '{}'); } catch (e) { return {}; } };
const sayi = (x, en = 0, cok = 1e9) => Math.min(cok, Math.max(en, +String(x ?? '').replace(',', '.') || 0));
const trK = (x) => String(x || '').toLocaleLowerCase('tr').trim();
const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';

export const DURUM = { odeme_bekliyor: 'Ödeme bekleniyor', onay_bekliyor: 'Onay bekliyor', hazirlaniyor: 'Hazırlanıyor', kargoda: 'Kargoda', teslim: 'Teslim edildi', iptal: 'İptal edildi' };
const YONTEM = { cari: 'Açık hesap (cari)', havale: 'Havale / EFT', kart: 'Kredi kartı' };
export const GONDERIM = { bayi: 'Bayiye', etiket: 'Bayi etiketiyle', musteri: 'Müşteriye (bizim kargomuzla)' };
export const TSDURUM = { yeni: 'Yeni', hazirlaniyor: 'Hazırlanıyor', kargoda: 'Kargoda', teslim: 'Teslim edildi', iptal: 'İptal', sorun: 'Sorun bildirildi' };
const ETIKET_TUR = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg' };
const ETIKET_SINIR = 3 * 1024 * 1024;
const kimB = (b) => ({ tip: 'bayi', id: b.id, ad: b.firma });
const kimY = (y) => ({ tip: 'yonetici', id: y.id, ad: y.ad || y.eposta });
const kimT = (t) => ({ tip: 'tedarikci', id: t.id, ad: t.ad });
const KIM_SISTEM = { tip: 'sistem', id: '', ad: 'Sistem' };

// Bayiye dönülen hesap bilgisi (şifre özeti, oturum sürümü vb. dışarı çıkmaz)
function bayiDisa(b, oz) {
  const h = hesapAl(b);
  return { id: b.id, firma: b.firma, yetkili: b.yetkili || '', eposta: b.eposta || '', tel: b.tel || '', vergi_dairesi: b.vergi_dairesi || '', vergi_no: b.vergi_no || '', il: b.il || '', ilce: b.ilce || '',
    adresler: b.adresler || [], iskonto: b.iskonto == null || b.iskonto === '' ? null : +b.iskonto || 0, marka_iskonto: b.marka_iskonto || {}, kategori_iskonto: b.kategori_iskonto || {}, dropship: !!b.dropship, mahalle: b.mahalle || '', adres: b.adres || '', hesap: { ...h, ad: HESAP_AD[h.tip] },
    grup: b.grup || '', bolge: b.bolge || '', temsilci: b.temsilci || '', kisiler: b.kisiler || [],
    cari: oz ? { bakiye: oz.bakiye, vadesi_gecen: oz.vadesi_gecen, gecikme_gun: oz.gecikme_gun, yaklasan: oz.yaklasan, yaklasan_vade: oz.yaklasan_vade, kullanilabilir: kullanilabilir(b, oz) } : null };
}
// Bayinin kendisine gösterilen hâli: limitsiz açık hesap "limitsiz" diye görünmez (yalnız "Açık hesap"); limit/kullanılabilir alanı gönderilmez
function bayiyeGoster(b, oz, grup, K = []) {
  const d = bayiDisa(b, oz), e = etkinBayi(b, grup, K); d.iskonto = e.iskonto; d.marka_iskonto = e.marka_iskonto; d.kategori_iskonto = e.kategori_iskonto; d.iskontolar = iskontoOzet(e, K);
  delete d.grup; delete d.bolge; delete d.temsilci; delete d.kisiler;
  if (d.hesap.tip === 'sinirsiz') { d.hesap = { tip: 'acik', ad: 'Açık hesap', vade_gun: d.hesap.vade_gun }; if (d.cari) delete d.cari.kullanilabilir; }
  else if (d.hesap.tip === 'limitli') d.hesap = { ...d.hesap, tip: 'acik', ad: 'Açık hesap', limitli: true };
  else d.hesap = { tip: 'pesin', ad: 'Peşin ödeme', vade_gun: 0 };
  delete d.hesap.vade_engel;
  return d;
}
const yoneticiDisa = (k) => ({ id: k.id, ad: k.ad, eposta: k.eposta, rol: k.rol || 'yonetici' });

function sayfa(baslik, betik, n, css = 'stil.css') {
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${baslik}</title><link rel="icon" href="/s/ikon-64.png" type="image/png"><link rel="apple-touch-icon" href="/s/ikon-180.png"><link rel="stylesheet" href="/s/${css}?v=${STATIK_SURUM}"></head><body><div id="app"><div class="yukle">Yükleniyor…</div></div><script nonce="${n}" src="/s/${betik}?v=${STATIK_SURUM}"></script></body></html>`;
}
const STATIK_SURUM = Object.keys(STATIK).map((k) => STATIK[k].b.length).reduce((a, b) => a + b, 0).toString(36);
const csp = (n) => ["default-src 'self'", "img-src 'self' data: blob: https:", "style-src 'self' 'unsafe-inline'", `script-src 'self' 'nonce-${n}'`, "connect-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "object-src 'none'", "form-action 'self'"].join('; ');

export default {
  async fetch(req, env, ctx) {
    try { return await yonlendir(req, env, ctx); }
    catch (e) { console.error('hata', e && e.stack); return /^\/api\//.test(new URL(req.url).pathname) ? hata('Beklenmeyen bir hata oluştu.', 500) : html('<h1>Beklenmeyen bir hata oluştu</h1>', 500); }
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(hatirlatmaTuru(env).catch((e) => console.error('hatırlatma', e))); },
};

async function yonlendir(req, env, ctx) {
  const u = new URL(req.url), p = u.pathname, m = req.method;
  if (u.protocol === 'http:' && !/^(localhost|127\.)/.test(u.hostname)) return Response.redirect('https://' + u.host + p + u.search, 301);
  if (p.startsWith('/s/') && m === 'GET') {
    const s = STATIK[p.slice(2)]; if (!s) return new Response('', { status: 404 });
    return new Response(Uint8Array.from(atob(s.b), (c) => c.charCodeAt(0)), { headers: { 'Content-Type': s.t, 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' } });
  }
  if (p === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain' } });
  if (p === '/favicon.ico') return Response.redirect(u.origin + '/s/ikon-64.png', 301);
  if ((p === '/' || p === '/yonetim' || p === '/tedarikci') && m === 'GET') { const n = nonce(); return html(p === '/' ? sayfa('HasTürk Bayi', 'bayi.js', n) : p === '/tedarikci' ? sayfa('HasTürk Bayi · Tedarikçi', 'tedarikci.js', n) : sayfa('HasTürk Bayi · Yönetim', 'yonetim.js', n, 'yonetim.css'), 200, { 'Content-Security-Policy': csp(n) }); }
  // Türkiye il/ilçe/mahalle listesi (adres formları): KV "adres:iller" ve "adres:<plaka>"
  { const am = p.match(/^\/adres\/(iller|\d{2})\.json$/); if (am && m === 'GET') { const v = await env.BAYI.get('adres:' + am[1]); return v ? new Response(v, { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' } }) : hata('Bulunamadı.', 404); } }
  if (p === '/odeme/donus' && m === 'GET') return odemeDonus(req, env, u);
  if (p === '/odeme/bildirim' && m === 'POST') return odemeBildirim(req, env);
  if (p.startsWith('/api/y/')) return yonetimApi(req, env, p.slice(6), m, u);
  if (p.startsWith('/api/t/')) return tedarikciApi(req, env, p.slice(6), m, u);
  if (p.startsWith('/api/')) return bayiApi(req, env, p.slice(4), m, u);
  return html('<!doctype html><meta charset="utf-8"><title>Bulunamadı</title><p style="font-family:sans-serif;padding:40px">Sayfa bulunamadı. <a href="/">Bayi girişine dön</a></p>', 404);
}

// ======================================================= BAYİ =======================================================
async function bayiApi(req, env, p, m, u) {
  if (p === '/giris' && m === 'POST') {
    if (await hizSiniri(env, req, 'giris', 20)) return hata('Çok fazla deneme. Biraz sonra tekrar deneyin.', 429);
    const v = await govdeOku(req), e = ep(v.eposta), ip = istemciIp(req);
    if (await girisKilitli(env, 'b:' + e, ip)) return hata('Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.', 429);
    const id = e && (await env.BAYI.get('bayi-eposta:' + e)), b = id && (await bayiOku(env, id));
    if (!b || b.aktif === false || !(await sifreDogru(String(v.sifre || ''), b.sifre))) { if (!b) await sifreDogru('x', null); await girisHatali(env, 'b:' + e, ip); return hata('E-posta ya da şifre hatalı.', 401); }
    await girisTemizle(env, 'b:' + e);
    b.son_giris = Date.now(); await bayiYaz(env, b);
    const o = await oturumAc(env, 'b', b, req);
    return json({ ok: true, csrf: o.csrf }, 200, { 'Set-Cookie': cerezYaz('b', o.tok) });
  }
  if (p === '/basvuru' && m === 'POST') {
    if (await hizSiniri(env, req, 'basvuru', 5)) return hata('Çok fazla istek.', 429);
    const v = await govdeOku(req, 8000);
    const x = { id: yeniId(), t: Date.now(), firma: temiz(v.firma, 140), yetkili: temiz(v.yetkili, 100), tel: telNo(v.tel), eposta: ep(v.eposta), il: temiz(v.il, 40), vergi_dairesi: temiz(v.vergi_dairesi, 60), vergi_no: temiz(v.vergi_no, 20).replace(/\D/g, ''), not: temiz(v.not, 600), durum: 'yeni', ip: istemciIp(req) };
    if (!x.firma || !x.yetkili) return hata('Firma ve yetkili adı gerekli.');
    const ad = await adresDogrula(env, v); if (ad.hata) return hata(ad.hata); Object.assign(x, ad.deger);
    if (!x.tel) return hata('Geçerli bir cep telefonu girin.');
    if (!epostaMi(x.eposta)) return hata('Geçerli bir e-posta girin.');
    if (!v.kvkk) return hata('Aydınlatma metnini onaylayın.');
    await env.BAYI.put('basvuru:' + x.id, JSON.stringify(x), { expirationTtl: 365 * 86400 });
    return json({ ok: true });
  }
  if (p === '/genel' && m === 'GET') { const a = await ayarOku(env); return json({ firma: a.firma, telefon: a.telefon, eposta: a.eposta }); }

  const s = await oturumOku(env, req, 'b');
  if (!s) return hata('Oturum açın.', 401);
  if (!csrfGecerli(req, s)) return hata('Güvenlik doğrulaması başarısız; sayfayı yenileyin.', 403);
  const b = s.kul; let r0;

  if (p === '/cikis' && m === 'POST') { await oturumKapat(env, req, 'b'); return json({ ok: true }, 200, { 'Set-Cookie': cerezYaz('b', '', 0) }); }
  if (p === '/ben' && m === 'GET') {
    const [oz, a, g, K] = await Promise.all([cariOku(env, b.id).then((H) => cariOzet(H)), ayarOku(env), grupAl(env, b), kategorilerOku(env)]);
    return json({ bayi: bayiyeGoster(b, oz, g, K), csrf: s.oturum.csrf, ayar: { firma: a.firma, telefon: a.telefon, eposta: a.eposta, duyuru: a.duyuru, min_siparis: +a.min_siparis || 0, kargo: a.kargo, havale: a.havale, kart_acik: kartHazir(a),
      dropship: b.dropship ? { kargo_ucreti: +a.dropship_kargo_ucreti || 0, etiket_ucreti: +a.dropship_etiket_ucreti || 0 } : null } });
  }
  if (p === '/katalog' && m === 'GET') {
    const [U0, g, K] = await Promise.all([urunlerOku(env), grupAl(env, b), kategorilerOku(env)]), gizli = gizliKat(K), U = U0.filter((x) => x.aktif !== false && !gizli.has(x.kategori || 'Diğer')), e = etkinBayi(b, g, K);
    return json({ urunler: U.map((x) => urunDisa(x, e)).filter((x) => x.varyantlar.length), kategoriler: K.filter((k) => k.gorunur).map((k) => ({ ad: k.ad, sira: k.sira, gorsel: k.gorsel || '' })) }, 200, { 'Cache-Control': 'private, no-store' });
  }
  if (p === '/sepet' && m === 'POST') {
    const v = await govdeOku(req), [U, a, H, g, K] = await Promise.all([urunlerOku(env), ayarOku(env), cariOku(env, b.id), grupAl(env, b), kategorilerOku(env)]);
    const tip = b.dropship && ['etiket', 'musteri'].includes(v.teslimat_tip) ? v.teslimat_tip : 'bayi', gizli = gizliKat(K);
    const S = sepetHesap(U.filter((x) => !gizli.has(x.kategori || 'Diğer')), etkinBayi(b, g, K), (v.satirlar || []).slice(0, 300), a, tip), oz = cariOzet(H);
    return json({ ...S, yontemler: yontemler(b, oz, S.genel, { ...a, kart_hazir: kartHazir(a) }), cari: bayiyeGoster(b, oz, g, K).cari });
  }
  if (p === '/siparis' && m === 'POST') return siparisOlustur(env, b, await govdeOku(req, 40000), kimB(b), 'bayi', u.origin);
  if (p === '/etiket' && m === 'POST') return etiketYukle(req, env, b);
  if ((r0 = p.match(/^\/etiket\/([0-9a-z]{9,20})$/)) && m === 'GET') { const e = await env.BAYI.get('etiket:' + r0[1], 'json'); if (!e || e.bid !== b.id) return hata('Etiket bulunamadı.', 404); return etiketVer(e); }
  if ((r0 = p.match(/^\/odeme\/([A-Za-z0-9-]{4,30})\/baslat$/)) && m === 'POST') {
    if (await hizSiniri(env, req, 'odeme', 20)) return hata('Çok fazla istek.', 429);
    const x = await siparisNoIle(env, r0[1]); if (!x || x.bid !== b.id) return hata('Sipariş bulunamadı.', 404);
    if (x.yontem !== 'kart' || x.durum !== 'odeme_bekliyor' || (x.odeme && ['alindi', 'kontrol'].includes(x.odeme.durum))) return hata('Bu sipariş için kartla ödeme beklenmiyor.');
    const l = await siparisLinki(env, x, b, u.origin); if (!l.ok) return hata(l.hata, 502);
    return json({ url: l.url });
  }
  if (p === '/cari/kart-odeme' && m === 'POST') {
    if (await hizSiniri(env, req, 'odeme', 20)) return hata('Çok fazla istek.', 429);
    const v = await govdeOku(req), a = await ayarOku(env), bg = await baglanti(env, a); if (!bg) return hata('Kartla ödeme şu an kapalı');
    const oz = cariOzet(await cariOku(env, b.id)), tutar = yuv(sayi(v.tutar, 0));
    if (!(tutar >= 1)) return hata('En az 1 TL girin.');
    if (tutar > oz.bakiye + 0.004) return hata('Tutar açık bakiyenizden (' + tl(Math.max(0, oz.bakiye)) + ') fazla olamaz.');
    const ref = 'CARI-' + b.id + '-' + Date.now();
    const l = await linkOlustur(bg, { ref, tutar, aciklama: 'Cari hesap ödemesi · ' + b.firma, musteri: musteriBilgi(b), donus_url: u.origin + '/odeme/donus' });
    if (!l.ok) return hata(l.hata, 502);
    await env.BAYI.put('odeme-ref:' + ref, JSON.stringify({ tip: 'cari', bid: b.id, tahsilat_id: l.id, tutar, t: Date.now(), durum: 'bekliyor' }), { expirationTtl: 400 * 86400 });
    await hareketYaz(env, kimB(b), 'Kartla cari ödeme başlattı (' + tl(tutar) + ')', { tip: 'bayi', id: b.id });
    return json({ url: l.url });
  }
  if (p === '/siparisler' && m === 'GET') {
    const ids = ((await env.BAYI.get('bayi-siparis:' + b.id, 'json')) || []).slice(0, 200);
    const L = (await Promise.all(ids.map((id) => siparisOku(env, id)))).filter(Boolean);
    return json({ siparisler: L.map((x) => ({ id: x.id, no: x.no, t: x.t, durum: x.durum, durum_ad: DURUM[x.durum], yontem: YONTEM[x.yontem], genel: x.toplam.genel, adet: x.toplam.adet, kalem: x.kalemler.length })) });
  }
  let r;
  if ((r = p.match(/^\/siparis\/([0-9a-z]{9,20}|B\d{4}-\d{4,8})$/i)) && m === 'GET') {
    const x = /^B\d{4}-/i.test(r[1]) ? await siparisNoIle(env, r[1]) : await siparisOku(env, r[1]); if (!x || x.bid !== b.id) return hata('Sipariş bulunamadı.', 404);
    return json({ siparis: siparisDisa(x, false), havale: (await ayarOku(env)).havale });
  }
  if (p === '/cari' && m === 'GET') {
    const H = (await cariOku(env, b.id)).sort((x, y) => x.t - y.t), oz = cariOzet(H); let bak = 0;
    const satir = H.map((x) => { bak = yuv(bak + (+x.borc || 0) - (+x.alacak || 0)); return { t: x.t, tur: x.tur, aciklama: x.aciklama, borc: +x.borc || 0, alacak: +x.alacak || 0, vade: x.vade, bakiye: bak, ref: x.ref }; });
    return json({ hareketler: satir.reverse(), ozet: bayiyeGoster(b, oz, null).cari, acik: oz.acik_kalemler.map((a) => ({ t: a.t, vade: a.vade, kalan: a.kalan, aciklama: a.aciklama })) });
  }
  if (p === '/sifre' && m === 'POST') {
    const v = await govdeOku(req);
    if (!(await sifreDogru(String(v.eski || ''), b.sifre))) return hata('Mevcut şifre hatalı.');
    const k = sifreKurali(v.yeni); if (k) return hata(k);
    b.sifre = await sifreOzet(String(v.yeni)); b.oturum_surum = (b.oturum_surum || 0) + 1; await bayiYaz(env, b);
    const o = await oturumAc(env, 'b', b, req);
    return json({ ok: true, csrf: o.csrf }, 200, { 'Set-Cookie': cerezYaz('b', o.tok) });
  }
  if (p === '/adres' && m === 'POST') {
    const v = await govdeOku(req, 20000);
    const A = await adreslerTemiz(env, v.adresler, b.adresler); if (A.hata) return hata(A.hata);
    b.adresler = A.liste; await bayiYaz(env, b); await hareketYaz(env, kimB(b), 'Teslimat adreslerini güncelledi', { tip: 'bayi', id: b.id }); return json({ ok: true, adresler: b.adresler });
  }
  return hata('Bulunamadı.', 404);
}

function siparisDisa(x, yonetim) {
  const r = { id: x.id, no: x.no, t: x.t, durum: x.durum, durum_ad: DURUM[x.durum], yontem: x.yontem, yontem_ad: YONTEM[x.yontem], kalemler: x.kalemler, toplam: x.toplam, adres: x.adres, not: x.not || '', kargo: x.kargo || null,
    sevkiyatlar: (x.sevkiyatlar || []).map((sv) => (yonetim ? sv : { id: sv.id, t: sv.t, firma: sv.firma, takip: sv.takip, kalemler: sv.kalemler })), gecmis: (x.gecmis || []).map((g) => ({ t: g.t, olay: g.olay, ...(yonetim ? { kim: g.kim } : {}) })), vade: x.vade || null,
    teslimat: x.teslimat || { tip: 'bayi' }, gonderim_ad: GONDERIM[(x.teslimat && x.teslimat.tip) || 'bayi'] };
  const o = x.odeme || null, td = o && o.tahsilat;
  r.odeme = yonetim ? o : o ? { durum: o.durum, t: o.t || null, ...(td ? { tahsilat_durum: td.durum, tahsilat_durum_ad: TDURUM[td.durum] || td.durum, kart_son4: td.kart_son4 || '', taksit: td.taksit || 1, cekilen: td.cekilen ?? null, vade_farki: td.vade_farki ?? null } : {}) } : null;
  if (yonetim) { r.bid = x.bid; r.firma = x.firma; r.ic_not = x.ic_not || ''; r.kaynak = x.kaynak || 'bayi'; r.tedarikci = x.tedarikci || []; }
  return r;
}
const musteriBilgi = (b) => ({ ad: String(b.firma || b.yetkili || 'Bayi').slice(0, 120), tel: b.tel || '', eposta: b.eposta || '' });
const gizliKat = (K) => new Set(K.filter((k) => !k.gorunur).map((k) => k.ad));

// Adres listesi: il/ilçe/mahalle PTT verisine göre doğrulanır; değişmemiş eski kayıt (mahallesiz) olduğu gibi kalır
async function adreslerTemiz(env, L, eski = []) {
  const R = [];
  for (const a of (Array.isArray(L) ? L : []).slice(0, 20)) {
    if (!a || !temiz(a.adres, 400)) continue;
    const id = temiz(a.id, 20) || yeniId(), e = (eski || []).find((x) => x.id === id);
    const tem = { id, baslik: temiz(a.baslik, 60), ad: temiz(a.ad, 100), tel: telNo(a.tel) || '' };
    if (e && ['il', 'ilce', 'mahalle', 'adres'].every((k) => (e[k] || '') === temiz(a[k], k === 'adres' ? 400 : 100))) { R.push({ ...e, ...tem }); continue; }
    const d = await adresDogrula(env, a); if (d.hata) return { hata: (tem.baslik || 'Adres') + ': ' + d.hata };
    R.push({ ...tem, ...d.deger });
  }
  return { liste: R };
}

// Teslimat seçeneği: 'bayi' kayıtlı adres; dropship bayide 'etiket' (bayinin kargo etiketi) ya da 'musteri' (son müşteri adresi, bizim kargomuz)
async function teslimatHazirla(env, b, v) {
  const t = (v && v.teslimat) || {}, tip = ['bayi', 'etiket', 'musteri'].includes(t.tip) ? t.tip : 'bayi';
  if (tip !== 'bayi' && !b.dropship) return { hata: 'Hesabınızda müşteriye gönderim (dropshipping) açık değil.' };
  const fatura_bayiye = t.fatura_bayiye !== false;
  if (tip === 'bayi') {
    const adr = (b.adresler || []).find((x) => x.id === (v.adres || t.adres_id)) || (b.adresler || [])[0] || null;
    return { teslimat: { tip, fatura_bayiye, adres_id: adr ? adr.id : null }, adres: adr };
  }
  if (tip === 'etiket') {
    const ids = [...new Set((Array.isArray(t.etiketler) ? t.etiketler : []).map((x) => temiz(x, 20)))];
    if (ids.length < 1 || ids.length > 5) return { hata: 'En az 1, en çok 5 kargo etiketi ekleyin.' };
    const E = [];
    for (const id of ids) { const e = await env.BAYI.get('etiket:' + id, 'json'); if (!e || e.bid !== b.id) return { hata: 'Etiket bulunamadı; yeniden yükleyin.' }; if (e.sid) return { hata: e.ad + ' başka bir siparişte kullanıldı.' }; E.push({ id, ad: e.ad, tur: e.tur, boyut: e.boyut }); }
    return { teslimat: { tip, fatura_bayiye, etiketler: E, kargo_firma: temiz(t.kargo_firma, 60), takip_no: temiz(t.takip_no, 60), not: temiz(t.not, 400) }, adres: null };
  }
  const mu = t.musteri || {}, ad = temiz(mu.ad, 100), tel = telNo(mu.tel);
  if (!ad) return { hata: 'Alıcının adını yazın.' };
  if (!tel) return { hata: 'Alıcının cep telefonunu yazın (5xx xxx xx xx).' };
  const d = await adresDogrula(env, mu); if (d.hata) return { hata: 'Alıcı adresi: ' + d.hata };
  const musteri = { ad, tel, ...d.deger, not: temiz(mu.not, 300) };
  return { teslimat: { tip, fatura_bayiye, musteri }, adres: { baslik: 'Müşteri', ad, tel, il: musteri.il, ilce: musteri.ilce, mahalle: musteri.mahalle, posta_kodu: musteri.posta_kodu, adres: musteri.adres } };
}

// Sipariş oluşturma: bayi sitesinden ya da yönetimden (manuel sipariş, kaynak 'yonetim') aynı kurallarla. kim: { tip, id, ad }
async function siparisOlustur(env, b, v, kim, kaynak = 'bayi', kok = '') {
  const [U, a, H, gr, K] = await Promise.all([urunlerOku(env), ayarOku(env), cariOku(env, b.id), grupAl(env, b), kategorilerOku(env)]);
  const T = await teslimatHazirla(env, b, v); if (T.hata) return hata(T.hata);
  const gizli = kaynak === 'bayi' ? gizliKat(K) : new Set();
  const S = sepetHesap(U.filter((x) => !gizli.has(x.kategori || 'Diğer')), etkinBayi(b, gr, K), (v.satirlar || []).slice(0, 300), a, T.teslimat.tip), oz = cariOzet(H);
  if (!S.kalemler.length) return hata('Sepetiniz boş.');
  if (S.hatalar.length) return json({ hata: S.hatalar[0].hata, hatalar: S.hatalar }, 400);
  const Y = yontemler(b, oz, S.genel, { ...a, kart_hazir: kartHazir(a) }), y = Y.find((x) => x.id === v.yontem);
  if (!y) return hata('Ödeme yöntemi seçin.');
  const zorla = kaynak === 'yonetim' && v.zorla && y.id === 'cari' && hesapAl(b).tip !== 'pesin';
  if (!y.acik && !zorla) return hata(y.not);
  // Fiyat değişikliği koruması: bayinin gördüğü tutar sunucunun hesabından farklıysa onay istenir
  if (v.beklenen != null && Math.abs(+v.beklenen - S.genel) > 0.01) return json({ hata: 'Fiyatlar güncellendi; sepeti kontrol edip yeniden onaylayın.', yeniden: true }, 409);
  const h = hesapAl(b), simdi = Date.now(), kimAd = kim.ad;
  const x = {
    id: yeniId(), no: await siparisNo(env), bid: b.id, firma: b.firma, t: simdi, yontem: y.id,
    durum: y.id === 'cari' ? (a.cari_onay === 'otomatik' ? 'hazirlaniyor' : 'onay_bekliyor') : 'odeme_bekliyor',
    kalemler: S.kalemler.map(({ kural, sonraki, hata: _, ...k }) => k), toplam: { liste: S.liste, iskonto: S.iskonto, ara: S.ara, kdv: S.kdv, kargo: S.kargo, teslimat: S.teslimat_ucreti, genel: S.genel, adet: S.adet },
    adres: T.adres, teslimat: T.teslimat, not: temiz(v.not, 600), vade: y.id === 'cari' ? simdi + h.vade_gun * GUN : null, odeme: y.id === 'cari' ? null : { durum: 'bekliyor' },
    gecmis: [{ t: simdi, olay: (kaynak === 'yonetim' ? 'Sipariş yönetimden oluşturuldu (' : 'Sipariş verildi (') + YONTEM[y.id] + (T.teslimat.tip !== 'bayi' ? ' · ' + GONDERIM[T.teslimat.tip] : '') + ')', kim: kimAd }], kaynak,
  };
  if (!y.acik && zorla) x.gecmis.push({ t: simdi, olay: 'Açık hesap engeli yönetici tarafından aşıldı: ' + y.not, kim: kimAd });
  // Açık hesapta tutar sipariş anında cariye borç yazılır (limit ayrılır); iptalde ters kayıt atılır
  if (y.id === 'cari') await cariEkle(env, b.id, { tur: 'siparis', borc: S.genel, vade: x.vade, aciklama: 'Sipariş ' + x.no, ref: x.id });
  // Etiketler siparişe bağlanır: süresiz saklanır
  for (const e of T.teslimat.etiketler || []) { const d = await env.BAYI.get('etiket:' + e.id, 'json'); if (d) { d.sid = x.id; await env.BAYI.put('etiket:' + e.id, JSON.stringify(d), { metadata: { bid: d.bid, ad: d.ad, tur: d.tur, boyut: d.boyut, t: d.t, sid: x.id } }); } }
  if (x.durum === 'hazirlaniyor') await altSiparisler(env, x, KIM_SISTEM, U);
  await siparisYaz(env, x, true);
  await hareketYaz(env, kim, (kaynak === 'yonetim' ? 'Manuel sipariş açtı ' : 'Sipariş verdi ') + x.no + ' (' + tl(x.toplam.genel) + ')', { tip: 'siparis', id: x.id, no: x.no }, { bid: b.id, firma: b.firma, yontem: y.id, gonderim: T.teslimat.tip });
  const yanit = { ok: true, id: x.id, no: x.no, durum: x.durum };
  if (y.id === 'kart') { const l = await siparisLinki(env, x, b, kok); if (l.ok) yanit.odeme_url = l.url; else yanit.odeme_hata = l.hata; }
  return json(yanit);
}

// Kart siparişinin ödeme linki (aynı ref ile tahsilat aynı linki döner)
async function siparisLinki(env, x, b, kok) {
  const a = await ayarOku(env), bg = await baglanti(env, a); if (!bg) return { ok: false, hata: 'Kartla ödeme şu an kapalı' };
  const l = await linkOlustur(bg, { ref: x.no, tutar: x.toplam.genel, aciklama: 'Bayi siparişi ' + x.no, musteri: musteriBilgi(b), donus_url: kok + '/odeme/donus' });
  const y = await siparisOku(env, x.id) || x;
  if (!l.ok) { y.odeme = { ...(y.odeme || {}), durum: (y.odeme && y.odeme.durum) || 'bekliyor', link_hata: l.hata }; await siparisYaz(env, y); return l; }
  y.odeme = { ...(y.odeme || {}), durum: (y.odeme && y.odeme.durum) || 'bekliyor', tahsilat_id: l.id, url: l.url, son: l.son, link_hata: null };
  await siparisYaz(env, y);
  await env.BAYI.put('odeme-ref:' + x.no, JSON.stringify({ tip: 'siparis', no: x.no, sid: x.id, bid: x.bid, tahsilat_id: l.id, tutar: x.toplam.genel, t: Date.now(), durum: 'bekliyor' }), { expirationTtl: 400 * 86400 });
  return l;
}

// ===================================================== YÖNETİM ======================================================
async function yonetimApi(req, env, p, m, u) {
  if (p === '/durum' && m === 'GET') { const L = await env.BAYI.list({ prefix: 'yonetici:', limit: 1 }); return json({ kurulu: L.keys.length > 0 }); }
  if (p === '/kurulum' && m === 'POST') {
    if (await hizSiniri(env, req, 'kurulum', 5)) return hata('Çok fazla istek.', 429);
    const L = await env.BAYI.list({ prefix: 'yonetici:', limit: 1 }); if (L.keys.length) return hata('Kurulum zaten yapılmış.', 409);
    const v = await govdeOku(req), e = ep(v.eposta);
    if (env.KURULUM_KODU && String(v.kod || '') !== env.KURULUM_KODU) return hata('Kurulum kodu hatalı.', 403);
    if (!epostaMi(e)) return hata('Geçerli bir e-posta girin.'); const k = sifreKurali(v.sifre); if (k) return hata(k);
    const y = { id: yeniId(), ad: temiz(v.ad, 80) || 'Yönetici', eposta: e, rol: 'sahip', aktif: true, sifre: await sifreOzet(String(v.sifre)), t: Date.now() };
    await env.BAYI.put('yonetici:' + y.id, JSON.stringify(y)); await env.BAYI.put('yonetici-eposta:' + e, y.id);
    const o = await oturumAc(env, 'y', y, req); return json({ ok: true, csrf: o.csrf }, 200, { 'Set-Cookie': cerezYaz('y', o.tok) });
  }
  if (p === '/giris' && m === 'POST') {
    if (await hizSiniri(env, req, 'ygiris', 15)) return hata('Çok fazla deneme.', 429);
    const v = await govdeOku(req), e = ep(v.eposta), ip = istemciIp(req);
    if (await girisKilitli(env, 'y:' + e, ip)) return hata('Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.', 429);
    const id = e && (await env.BAYI.get('yonetici-eposta:' + e)), y = id && (await env.BAYI.get('yonetici:' + id, 'json'));
    if (!y || y.aktif === false || !(await sifreDogru(String(v.sifre || ''), y.sifre))) { if (!y) await sifreDogru('x', null); await girisHatali(env, 'y:' + e, ip); return hata('E-posta ya da şifre hatalı.', 401); }
    await girisTemizle(env, 'y:' + e);
    const o = await oturumAc(env, 'y', y, req); return json({ ok: true, csrf: o.csrf }, 200, { 'Set-Cookie': cerezYaz('y', o.tok) });
  }
  const s = await oturumOku(env, req, 'y');
  if (!s) return hata('Oturum açın.', 401);
  if (!csrfGecerli(req, s)) return hata('Güvenlik doğrulaması başarısız; sayfayı yenileyin.', 403);
  const Y = s.kul, kim = Y.ad || Y.eposta, KIM = kimY(Y);
  let r;
  const log = (olay, hedef, detay) => hareketYaz(env, KIM, olay, hedef, detay);

  if (p === '/cikis' && m === 'POST') { await oturumKapat(env, req, 'y'); return json({ ok: true }, 200, { 'Set-Cookie': cerezYaz('y', '', 0) }); }
  if (p === '/ben' && m === 'GET') return json({ yonetici: yoneticiDisa(Y), csrf: s.oturum.csrf });

  if (p === '/rozet' && m === 'GET') {
    const [L, bas, TL] = await Promise.all([env.BAYI.get('siparis-liste', 'json'), basvurularOku(env), env.BAYI.get('tsiparis-liste', 'json')]), S = L || [], T = TL || [];
    return json({ onay: S.filter((x) => x.durum === 'onay_bekliyor').length, odeme: S.filter((x) => x.durum === 'odeme_bekliyor').length, hazirlaniyor: S.filter((x) => x.durum === 'hazirlaniyor').length, basvuru: bas.filter((x) => x.durum === 'yeni').length,
      dropship: S.filter((x) => x.gonderim && x.gonderim !== 'bayi' && x.durum === 'hazirlaniyor').length, kontrol: S.filter((x) => x.kontrol && x.durum === 'odeme_bekliyor').length,
      tedarikci: T.filter((x) => ['yeni', 'hazirlaniyor'].includes(x.durum)).length, sorun: T.filter((x) => x.durum === 'sorun').length });
  }
  if (p === '/ozet' && m === 'GET') {
    const [B, L, bas] = await Promise.all([bayiler(env), env.BAYI.get('siparis-liste', 'json'), basvurularOku(env)]);
    const S = L || [], simdi = Date.now(), ar = u.searchParams.get('aralik') || '30', bugun = trGun(simdi);
    // Aralık: Türkiye günleriyle [bas, bit]; önceki dönem aynı uzunlukta hemen öncesi
    const gunMs = (g) => Date.parse(g + 'T00:00:00+03:00');
    let bas0, gunSay;
    if (ar === 'bugun') { bas0 = gunMs(bugun); gunSay = 1; }
    else if (ar === 'ay') { bas0 = gunMs(bugun.slice(0, 8) + '01'); gunSay = Math.round((gunMs(bugun) - bas0) / GUN) + 1; }
    else { gunSay = ar === '7' ? 7 : 30; bas0 = gunMs(bugun) - (gunSay - 1) * GUN; }
    const bit = bas0 + gunSay * GUN, oncekiBas = bas0 - gunSay * GUN;
    const gecerli = S.filter((x) => x.durum !== 'iptal');
    const donem = gecerli.filter((x) => x.t >= bas0 && x.t < bit), onceki = gecerli.filter((x) => x.t >= oncekiBas && x.t < bas0);
    const top = (X) => yuv(X.reduce((a, x) => a + (+x.genel || 0), 0));
    // Grafik serisi: tek günde saatlik, değilse günlük
    const seri = [];
    if (gunSay === 1) for (let h = 0; h < 24; h++) { const X = donem.filter((x) => new Date(x.t + 3 * 3600e3).getUTCHours() === h); seri.push({ et: String(h).padStart(2, '0') + ':00', tutar: top(X), adet: X.length }); }
    else for (let i = 0; i < gunSay; i++) { const g = trGun(bas0 + i * GUN + 3600e3), X = donem.filter((x) => trGun(x.t) === g); seri.push({ et: g, tutar: top(X), adet: X.length }); }
    const caris = await Promise.all(B.map(async (b) => ({ b, oz: cariOzet(await cariOku(env, b.id)) })));
    const bayiTop = new Map(); for (const x of donem) { const o = bayiTop.get(x.bid) || { id: x.bid, firma: x.firma, tutar: 0, adet: 0 }; o.tutar = yuv(o.tutar + x.genel); o.adet++; bayiTop.set(x.bid, o); }
    const yas = { vadesiz: 0, g30: 0, g60: 0, g90: 0, g90p: 0 }; for (const c of caris) { const y = yaslandirma(c.oz, simdi); for (const k in yas) yas[k] = yuv(yas[k] + y[k]); }
    return json({
      aralik: ar, bas: bas0, bit, seri,
      donem: { tutar: top(donem), adet: donem.length, ort: donem.length ? yuv(top(donem) / donem.length) : 0, bayi: new Set(donem.map((x) => x.bid)).size },
      onceki: { tutar: top(onceki), adet: onceki.length },
      bayi: B.length, aktif_bayi: B.filter((b) => b.aktif !== false).length,
      onay: S.filter((x) => x.durum === 'onay_bekliyor').length, odeme: S.filter((x) => x.durum === 'odeme_bekliyor').length, hazirlaniyor: S.filter((x) => x.durum === 'hazirlaniyor').length,
      basvuru: bas.filter((x) => x.durum === 'yeni').length,
      alacak: yuv(caris.reduce((a, c) => a + Math.max(0, c.oz.bakiye), 0)), gecikmis: yuv(caris.reduce((a, c) => a + c.oz.vadesi_gecen, 0)),
      geciken_bayi: caris.filter((c) => c.oz.vadesi_gecen > 0).length, yaslandirma: yas,
      gecikenler: caris.filter((c) => c.oz.vadesi_gecen > 0).sort((a, b) => b.oz.vadesi_gecen - a.oz.vadesi_gecen).slice(0, 8).map((c) => ({ id: c.b.id, firma: c.b.firma, tutar: c.oz.vadesi_gecen, gun: c.oz.gecikme_gun, tel: c.b.tel || '' })),
      en_cok: [...bayiTop.values()].sort((a, b) => b.tutar - a.tutar).slice(0, 6),
      son: S.slice(0, 8).map((x) => ({ ...x, durum_ad: DURUM[x.durum] })),
    });
  }

  // ---- Bayiler ----
  if (p === '/bayiler' && m === 'GET') {
    const [B, G] = await Promise.all([bayiler(env), gruplarOku(env)]), simdi = Date.now();
    const R = await Promise.all(B.map(async (b) => { const H = await cariOku(env, b.id), oz = cariOzet(H, simdi); return { ...bayiRisk(b, oz, H, G, simdi), aktif: b.aktif !== false, son_giris: b.son_giris || null, t: b.t }; }));
    return json({ bayiler: R, gruplar: G.map((g) => ({ id: g.id, ad: g.ad })) });
  }
  if ((r = p.match(/^\/bayi\/([0-9a-z]{9,20})$/)) && m === 'GET') {
    const b = await bayiOku(env, r[1]); if (!b) return hata('Bayi bulunamadı.', 404);
    const H = (await cariOku(env, b.id)).sort((x, y) => x.t - y.t), oz = cariOzet(H); let bak = 0;
    const har = H.map((x) => { bak = yuv(bak + (+x.borc || 0) - (+x.alacak || 0)); return { ...x, bakiye: bak }; }).reverse();
    const ids = ((await env.BAYI.get('bayi-siparis:' + b.id, 'json')) || []).slice(0, 100), S = (await Promise.all(ids.map((id) => siparisOku(env, id)))).filter(Boolean), G = await gruplarOku(env);
    return json({ bayi: { ...bayiRisk(b, oz, H, G), aktif: b.aktif !== false, ozel_fiyat: b.ozel_fiyat || {}, ic_not: b.ic_not || '', son_giris: b.son_giris || null, t: b.t || null },
      hareketler: har.map((x) => ({ ...x, manuel: x.tur !== 'siparis' && !x.ref })), acik: oz.acik_kalemler, gruplar: G,
      siparisler: S.map((x) => ({ id: x.id, no: x.no, t: x.t, durum: x.durum, durum_ad: DURUM[x.durum], yontem: x.yontem, genel: x.toplam.genel, adet: x.toplam.adet })) });
  }
  if (p === '/bayi' && m === 'POST') {
    const v = await govdeOku(req), yeni = !v.id; let b = yeni ? { id: yeniId(), t: Date.now(), aktif: true } : await bayiOku(env, v.id);
    if (!b) return hata('Bayi bulunamadı.', 404);
    const e = ep(v.eposta); if (!epostaMi(e)) return hata('Geçerli bir e-posta girin (bayi bununla giriş yapar).');
    const var_ = await env.BAYI.get('bayi-eposta:' + e); if (var_ && var_ !== b.id) return hata('Bu e-postayla kayıtlı başka bir bayi var.');
    if (!temiz(v.firma, 140)) return hata('Firma adı gerekli.');
    const eskiE = b.eposta;
    Object.assign(b, { firma: temiz(v.firma, 140), yetkili: temiz(v.yetkili, 100), eposta: e, tel: telNo(v.tel) || '', vergi_dairesi: temiz(v.vergi_dairesi, 60), vergi_no: temiz(v.vergi_no, 20).replace(/\D/g, ''), il: temiz(v.il, 40), ilce: temiz(v.ilce, 60), ic_not: temiz(v.ic_not, 1000),
      iskonto: v.grup && (v.iskonto === '' || v.iskonto == null) ? null : sayi(v.iskonto, 0, 100), aktif: v.aktif !== false,
      bolge: temiz(v.bolge, 60), temsilci: temiz(v.temsilci, 80) });
    if (v.grup) { if (!(await gruplarOku(env)).some((g) => g.id === v.grup)) return hata('Bayi grubu bulunamadı.'); b.grup = temiz(v.grup, 30); } else b.grup = '';
    if (Array.isArray(v.kisiler)) b.kisiler = v.kisiler.slice(0, 10).map((k) => ({ ad: temiz(k.ad, 100), gorev: temiz(k.gorev, 60), tel: temiz(k.tel, 30), eposta: epostaMi(ep(k.eposta)) ? ep(k.eposta) : '' })).filter((k) => k.ad || k.tel || k.eposta);
    b.marka_iskonto = oranlar(v.marka_iskonto); b.ozel_fiyat = netFiyatlar(v.ozel_fiyat);
    if (v.kategori_iskonto !== undefined || yeni) b.kategori_iskonto = oranlar(v.kategori_iskonto);
    if (v.dropship !== undefined || yeni) b.dropship = !!v.dropship;
    if (v.mahalle || v.adres) { const fa = await adresDogrula(env, { il: v.il, ilce: v.ilce, mahalle: v.mahalle, adres: v.adres }, { adresZorunlu: false }); if (fa.hata) return hata('Firma adresi: ' + fa.hata); Object.assign(b, fa.deger); } else { b.mahalle = ''; b.adres = ''; }
    const h = v.hesap || {}; b.hesap = { tip: HESAP_AD[h.tip] ? h.tip : 'pesin', limit: sayi(h.limit, 0), vade_gun: Math.floor(sayi(h.vade_gun, 0, 365)), vade_engel: h.vade_engel !== false };
    if (Array.isArray(v.adresler)) { const A = await adreslerTemiz(env, v.adresler, b.adresler); if (A.hata) return hata(A.hata); b.adresler = A.liste; }
    if (v.sifre) { const k = sifreKurali(v.sifre); if (k) return hata(k); b.sifre = await sifreOzet(String(v.sifre)); b.oturum_surum = (b.oturum_surum || 0) + 1; }
    else if (yeni) return hata('Yeni bayi için ilk şifreyi belirleyin.');
    if (v.aktif === false) b.oturum_surum = (b.oturum_surum || 0) + 1;
    await bayiYaz(env, b); if (eskiE && ep(eskiE) !== e) await env.BAYI.delete('bayi-eposta:' + ep(eskiE));
    if (v.basvuru) { const x = await env.BAYI.get('basvuru:' + temiz(v.basvuru, 30), 'json'); if (x) { x.durum = 'bayi'; x.bid = b.id; await env.BAYI.put('basvuru:' + x.id, JSON.stringify(x)); } }
    await log((yeni ? 'Bayi oluşturdu: ' : 'Bayiyi güncelledi: ') + b.firma + (v.sifre ? ' (şifre değişti)' : ''), { tip: 'bayi', id: b.id }, { iskonto: b.iskonto, grup: b.grup || '', dropship: !!b.dropship, hesap: b.hesap.tip });
    return json({ ok: true, id: b.id });
  }
  if ((r = p.match(/^\/bayi\/([0-9a-z]{9,20})\/cari$/)) && m === 'POST') {
    const b = await bayiOku(env, r[1]); if (!b) return hata('Bayi bulunamadı.', 404);
    const v = await govdeOku(req), tur = ['odeme', 'iade', 'duzeltme', 'acilis', 'borc'].includes(v.tur) ? v.tur : null, tutar = yuv(sayi(v.tutar, 0));
    if (!tur) return hata('Hareket türü seçin.'); if (!(tutar > 0)) return hata('Tutar girin.');
    const borcMu = tur === 'borc' || tur === 'acilis' || (tur === 'duzeltme' && v.yon === 'borc');
    const vade = borcMu ? (v.vade ? Date.parse(v.vade + 'T23:59:59+03:00') || null : Date.now() + hesapAl(b).vade_gun * GUN) : null;
    await log('Cari hareket ekledi: ' + b.firma + ' (' + tur + ', ' + tl(tutar) + ')', { tip: 'bayi', id: b.id });
    const x = await cariEkle(env, b.id, { tur: tur === 'borc' ? 'duzeltme' : tur, borc: borcMu ? tutar : 0, alacak: borcMu ? 0 : tutar, vade, aciklama: temiz(v.aciklama, 200) || ({ odeme: 'Ödeme', iade: 'İade', duzeltme: 'Düzeltme', acilis: 'Açılış bakiyesi', borc: 'Borç kaydı' })[tur], kim });
    return json({ ok: true, hareket: x });
  }
  if ((r = p.match(/^\/bayi\/([0-9a-z]{9,20})\/hareket\/([0-9a-z]{9,20})$/)) && m === 'DELETE') {
    const H = await cariOku(env, r[1]), i = H.findIndex((x) => x.id === r[2]); if (i < 0) return hata('Hareket bulunamadı.', 404);
    if (H[i].tur === 'siparis') return hata('Sipariş borcu silinemez; siparişi iptal edin.');
    if (H[i].ref) return hata('Siparişe bağlı otomatik kayıt silinemez.');
    const sil = H.splice(i, 1)[0]; await env.BAYI.put('cari:' + r[1], JSON.stringify(H)); await log('Cari hareket sildi (' + tl((+sil.borc || 0) + (+sil.alacak || 0)) + ' · ' + (sil.aciklama || sil.tur) + ')', { tip: 'bayi', id: r[1] }); return json({ ok: true });
  }

  // ---- Başvurular ----
  if (p === '/basvurular' && m === 'GET') {
    return json({ basvurular: (await basvurularOku(env)).map(({ ip, ...x }) => x) });
  }
  if ((r = p.match(/^\/basvuru\/([0-9a-z]{9,20})$/)) && m === 'POST') {
    const x = await env.BAYI.get('basvuru:' + r[1], 'json'); if (!x) return hata('Başvuru bulunamadı.', 404);
    const v = await govdeOku(req); x.durum = ['yeni', 'red', 'bayi', 'gorusuldu'].includes(v.durum) ? v.durum : x.durum; await env.BAYI.put('basvuru:' + x.id, JSON.stringify(x), { expirationTtl: 365 * 86400 }); await log('Başvuru durumu: ' + x.firma + ' → ' + x.durum, { tip: 'basvuru', id: x.id }); return json({ ok: true });
  }

  // ---- Siparişler ----
  if (p === '/siparisler' && m === 'GET') {
    let L = (await env.BAYI.get('siparis-liste', 'json')) || []; const d = u.searchParams.get('durum'), b = u.searchParams.get('bayi'), gd = u.searchParams.get('gonderim');
    if (d) L = L.filter((x) => x.durum === d); if (b) L = L.filter((x) => x.bid === b); if (gd) L = L.filter((x) => (x.gonderim || 'bayi') === gd);
    // Onay bekleyen açık hesap siparişleri için risk uyarısı (vadesi geçen borç, limit aşımı, pasif bayi)
    const bids = [...new Set(L.filter((x) => x.durum === 'onay_bekliyor').map((x) => x.bid))], risk = {};
    await Promise.all(bids.map(async (id) => { const bb = await bayiOku(env, id); if (bb) risk[id] = riskUyari(bb, cariOzet(await cariOku(env, id))); }));
    return json({ siparisler: L.slice(0, 3000).map((x) => ({ ...x, durum_ad: DURUM[x.durum], yontem_ad: YONTEM[x.yontem], gonderim: x.gonderim || 'bayi', uyari: x.durum === 'onay_bekliyor' ? risk[x.bid] || [] : undefined })) });
  }
  if ((r = p.match(/^\/siparis\/([0-9a-z]{9,20})$/)) && m === 'GET') {
    const x = await siparisOku(env, r[1]); if (!x) return hata('Sipariş bulunamadı.', 404);
    const b = await bayiOku(env, x.bid), H = b ? await cariOku(env, b.id) : [], oz = cariOzet(H);
    const T = (await Promise.all((x.tedarikci || []).map((id) => tsiparisOku(env, id)))).filter(Boolean);
    return json({ siparis: siparisDisa(x, true), alt_siparisler: T, bayi: b ? { ...bayiRisk(b, oz, H, await gruplarOku(env)), aktif: b.aktif !== false } : null, uyari: b && x.durum === 'onay_bekliyor' ? riskUyari(b, oz) : [] });
  }
  if ((r = p.match(/^\/siparis\/([0-9a-z]{9,20})\/islem$/)) && m === 'POST') {
    const x = await siparisOku(env, r[1]); if (!x) return hata('Sipariş bulunamadı.', 404);
    const v = await govdeOku(req), is = v.islem, simdi = Date.now(), g = (olay) => x.gecmis.push({ t: simdi, olay, kim });
    if (x.durum === 'iptal') return hata('İptal edilmiş sipariş değiştirilemez.');
    if (is === 'onayla') { if (x.durum !== 'onay_bekliyor') return hata('Sipariş onay beklemiyor.'); x.durum = 'hazirlaniyor'; g('Sipariş onaylandı'); await altSiparisler(env, x, KIM); await log('Siparişi onayladı ' + x.no, { tip: 'siparis', id: x.id, no: x.no }); }
    else if (is === 'odeme') {
      if (x.durum !== 'odeme_bekliyor') return hata('Sipariş ödeme beklemiyor.');
      // Peşin siparişte ödeme alınınca cariye borç ve ödeme birlikte yazılır (ekstrede görünür, bakiye değişmez)
      await siparisOdendi(env, x, KIM, 'Ödeme alındı, sipariş hazırlanıyor' + (x.odeme && x.odeme.durum === 'kontrol' ? ' (tutar kontrolü yönetici onayıyla kapatıldı)' : ''));
    }
    else if (is === 'kargo') {
      if (!['hazirlaniyor', 'kargoda'].includes(x.durum)) return hata('Sipariş önce onaylanmalı.');
      const kg = { firma: temiz(v.firma, 60), takip: temiz(v.takip, 60) }, et = kg.firma ? ' (' + kg.firma + (kg.takip ? ', ' + kg.takip : '') + ')' : '';
      x.sevkiyatlar = x.sevkiyatlar || [];
      if (x.durum === 'kargoda' && !Array.isArray(v.kalemler)) { // yalnız kargo bilgisini düzelt
        x.kargo = kg; if (x.sevkiyatlar.length) Object.assign(x.sevkiyatlar[x.sevkiyatlar.length - 1], kg); g('Kargo bilgisi güncellendi' + et);
      } else {
        // Kısmi sevkiyat: gönderilen adetler kalan adetleri aşamaz; kalemler verilmezse kalan tamamı gönderilir
        const gid = {}, tsku = await tedSkular(env, x); for (const sv of x.sevkiyatlar) if (!sv.tedarikci_id) for (const k of sv.kalemler || []) gid[k.sku] = (gid[k.sku] || 0) + k.adet;
        const kalan = (k) => (tsku.has(k.sku) ? 0 : Math.max(0, k.adet - (gid[k.sku] || 0))); // tedarikçinin gönderdiği satırlar burada sevk edilmez
        const istek = Array.isArray(v.kalemler) ? new Map(v.kalemler.map((k) => [String(k.sku), Math.floor(sayi(k.adet, 0, 1e6))])) : null;
        const gonder = x.kalemler.map((k) => ({ sku: k.sku, adet: istek ? Math.min(istek.get(k.sku) || 0, kalan(k)) : kalan(k) })).filter((k) => k.adet > 0);
        if (!gonder.length) return hata('Gönderilecek ürün adedi girin.');
        x.sevkiyatlar.push({ id: yeniId(), t: simdi, ...kg, not: temiz(v.not, 200), kalemler: gonder, kim }); x.kargo = kg;
        for (const k of gonder) gid[k.sku] = (gid[k.sku] || 0) + k.adet;
        const n = gonder.reduce((a, k) => a + k.adet, 0);
        g((x.kalemler.some((k) => kalan(k) > 0) ? 'Kısmi sevkiyat: ' : 'Sevkiyat: ') + n + ' adet gönderildi' + et);
        await anaDurumEsitle(env, x, KIM);
        if (x.durum === 'hazirlaniyor' && x.kalemler.every((k) => kalan(k) === 0) && tsku.size) g('Kendi ürünlerimiz gönderildi; tedarikçi gönderimi bekleniyor');
      }
    }
    else if (is === 'teslim') { if (x.durum !== 'kargoda') return hata('Sipariş kargoda değil.'); x.durum = 'teslim'; g('Teslim edildi'); }
    else if (is === 'iptal') {
      if (['kargoda', 'teslim'].includes(x.durum)) return hata('Kargoya verilmiş sipariş iptal edilemez; iade kaydı girin.');
      const H = await cariOku(env, x.bid), borc = H.filter((h) => h.ref === x.id).reduce((a, h) => a + (+h.borc || 0) - (+h.alacak || 0), 0);
      if (borc > 0.004) await cariEkle(env, x.bid, { tur: 'iade', alacak: yuv(borc), aciklama: 'Sipariş ' + x.no + ' iptali', ref: x.id, kim });
      x.durum = 'iptal'; g('Sipariş iptal edildi' + (temiz(v.neden, 200) ? ': ' + temiz(v.neden, 200) : ''));
      for (const id of x.tedarikci || []) { const ts = await tsiparisOku(env, id); if (ts && !['kargoda', 'teslim', 'iptal'].includes(ts.durum)) await tsIslem(env, ts, { islem: 'iptal', metin: 'Ana sipariş iptal edildi' }, KIM, true); }
    }
    else if (is === 'not') { x.ic_not = temiz(v.not, 1000); g('İç not güncellendi'); }
    else return hata('Bilinmeyen işlem.');
    await siparisYaz(env, x);
    if (is !== 'onayla' && is !== 'odeme') await log('Sipariş ' + x.no + ': ' + ({ kargo: 'sevkiyat', teslim: 'teslim edildi', iptal: 'iptal edildi', not: 'iç not' })[is], { tip: 'siparis', id: x.id, no: x.no });
    return json({ ok: true, siparis: siparisDisa(x, true) });
  }
  if ((r = p.match(/^\/siparis\/([0-9a-z]{9,20})\/odeme-sorgula$/)) && m === 'POST') {
    const x = await siparisOku(env, r[1]); if (!x) return hata('Sipariş bulunamadı.', 404);
    const bg = await baglanti(env, await ayarOku(env)); if (!bg) return hata('Tahsilat bağlantısı kurulu değil.');
    const map = (await env.BAYI.get('odeme-ref:' + x.no, 'json')) || (x.odeme && x.odeme.tahsilat_id ? { tip: 'siparis', no: x.no, sid: x.id, bid: x.bid, tahsilat_id: x.odeme.tahsilat_id, tutar: x.toplam.genel } : null);
    if (!map) return hata('Bu sipariş için ödeme linki oluşturulmamış.');
    const e = await odemeEsitle(env, bg, x.no, map); if (!e.ok) return hata(e.hata, 502);
    await log('Kart ödemesini sorguladı ' + x.no + ' (' + (TDURUM[e.durum] || e.durum) + ')', { tip: 'siparis', id: x.id, no: x.no });
    return json({ ok: true, durum: e.durum, siparis: siparisDisa(await siparisOku(env, x.id), true) });
  }
  if ((r = p.match(/^\/siparis\/([0-9a-z]{9,20})\/odeme-linki$/)) && m === 'POST') {
    const x = await siparisOku(env, r[1]); if (!x) return hata('Sipariş bulunamadı.', 404);
    if (x.yontem !== 'kart' || x.durum !== 'odeme_bekliyor') return hata('Sipariş kartla ödeme beklemiyor.');
    const b = await bayiOku(env, x.bid), l = await siparisLinki(env, x, b || { firma: x.firma }, u.origin); if (!l.ok) return hata(l.hata, 502);
    return json({ ok: true, url: l.url });
  }
  if ((r = p.match(/^\/etiket\/([0-9a-z]{9,20})$/)) && m === 'GET') { const e = await env.BAYI.get('etiket:' + r[1], 'json'); if (!e) return hata('Etiket bulunamadı.', 404); return etiketVer(e, u.searchParams.get('onizle') === '1'); }
  if (p === '/ara' && m === 'GET') {
    const q = trK(u.searchParams.get('q')); if (q.length < 2) return json({ siparisler: [], bayiler: [], urunler: [] });
    const [L, B, U] = await Promise.all([env.BAYI.get('siparis-liste', 'json'), bayiler(env), urunlerOku(env)]);
    return json({ siparisler: (L || []).filter((x) => trK(x.no + ' ' + x.firma).includes(q)).slice(0, 6).map((x) => ({ id: x.id, no: x.no, firma: x.firma, durum: x.durum, durum_ad: DURUM[x.durum], genel: x.genel })),
      bayiler: B.filter((b) => trK([b.firma, b.yetkili, b.eposta, b.tel, b.il].join(' ')).includes(q)).slice(0, 6).map((b) => ({ id: b.id, firma: b.firma, yetkili: b.yetkili || '', il: b.il || '' })),
      urunler: U.filter((x) => trK(x.ad + ' ' + x.marka + ' ' + (x.varyantlar || []).map((v) => v.sku).join(' ')).includes(q)).slice(0, 6).map((x) => ({ id: x.id, ad: x.ad, marka: x.marka, sku: ((x.varyantlar || []).find((v) => trK(v.sku).includes(q)) || (x.varyantlar || [])[0] || {}).sku || '' })) });
  }

  // ---- Manuel sipariş (yönetimden bayi adına) ----
  if (p === '/sepet' && m === 'POST') {
    const v = await govdeOku(req), b = await bayiOku(env, v.bid); if (!b) return hata('Bayi seçin.');
    const [U, a, H, gr, K] = await Promise.all([urunlerOku(env), ayarOku(env), cariOku(env, b.id), grupAl(env, b), kategorilerOku(env)]);
    const tip = b.dropship && ['etiket', 'musteri'].includes(v.teslimat_tip) ? v.teslimat_tip : 'bayi';
    const S = sepetHesap(U, etkinBayi(b, gr, K), (v.satirlar || []).slice(0, 300), a, tip), oz = cariOzet(H);
    return json({ ...S, yontemler: yontemler(b, oz, S.genel, { ...a, kart_hazir: kartHazir(a) }), bayi: bayiRisk(b, oz, H, []) });
  }
  if (p === '/siparis' && m === 'POST') {
    const v = await govdeOku(req), b = await bayiOku(env, v.bid); if (!b) return hata('Bayi seçin.');
    if (b.aktif === false) return hata('Pasif bayi adına sipariş açılamaz.');
    return siparisOlustur(env, b, v, KIM, 'yonetim', u.origin);
  }

  // ---- Bayi grupları (fiyat listeleri) ----
  if (p === '/gruplar' && m === 'GET') {
    const [G, B] = await Promise.all([gruplarOku(env), bayiler(env)]);
    return json({ gruplar: G.map((g) => ({ ...g, bayi_sayisi: B.filter((b) => b.grup === g.id).length })) });
  }
  if (p === '/grup' && m === 'POST') {
    const v = await govdeOku(req), G = await gruplarOku(env), ad = temiz(v.ad, 80); if (!ad) return hata('Grup adı gerekli.');
    if (G.some((g) => g.id !== v.id && g.ad.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr'))) return hata('Bu adla bir grup var.');
    let g = v.id ? G.find((x) => x.id === v.id) : null; if (v.id && !g) return hata('Grup bulunamadı.', 404);
    if (!g) { if (G.length >= 50) return hata('En çok 50 grup tanımlanabilir.'); g = { id: yeniId(), t: Date.now() }; G.push(g); }
    Object.assign(g, { ad, aciklama: temiz(v.aciklama, 300), iskonto: sayi(v.iskonto, 0, 100), marka_iskonto: oranlar(v.marka_iskonto), ozel_fiyat: netFiyatlar(v.ozel_fiyat), guncel: Date.now() });
    if (v.kategori_iskonto !== undefined || !g.kategori_iskonto) g.kategori_iskonto = oranlar(v.kategori_iskonto);
    await gruplarYaz(env, G); await log('Grup kaydetti: ' + g.ad, { tip: 'grup', id: g.id }); return json({ ok: true, grup: g });
  }
  if ((r = p.match(/^\/grup\/([0-9a-z]{9,20})$/)) && m === 'DELETE') {
    const G = await gruplarOku(env), i = G.findIndex((g) => g.id === r[1]); if (i < 0) return hata('Grup bulunamadı.', 404);
    const n = (await bayiler(env)).filter((b) => b.grup === r[1]).length; if (n) return hata(n + ' bayi bu grupta; önce bayileri başka gruba alın.');
    const gs = G.splice(i, 1)[0]; await gruplarYaz(env, G); await log('Grup sildi: ' + gs.ad, { tip: 'grup', id: gs.id }); return json({ ok: true });
  }

  // ---- Cari / tahsilat ----
  if (p === '/cari' && m === 'GET') {
    const [B, G] = await Promise.all([bayiler(env), gruplarOku(env)]), simdi = Date.now(), son = [];
    const R2 = await Promise.all(B.map(async (b) => { const H = await cariOku(env, b.id), oz = cariOzet(H, simdi);
      for (const x of H) if (x.tur === 'odeme' && simdi - x.t < 90 * GUN) son.push({ id: x.id, t: x.t, bid: b.id, firma: b.firma, tutar: x.alacak, aciklama: x.aciklama, kim: x.kim || '' });
      return { ...bayiRisk(b, oz, H, G, simdi), aktif: b.aktif !== false }; }));
    const yas = { vadesiz: 0, g30: 0, g60: 0, g90: 0, g90p: 0 }; for (const x of R2) for (const k in yas) yas[k] = yuv(yas[k] + x.yaslandirma[k]);
    const ay = trGun(simdi).slice(0, 7);
    return json({ bayiler: R2, yaslandirma: yas, son_tahsilat: son.sort((a, b) => b.t - a.t).slice(0, 50),
      toplam: { alacak: yuv(R2.reduce((a, x) => a + Math.max(0, x.cari.bakiye), 0)), vadesi_gecen: yuv(R2.reduce((a, x) => a + x.cari.vadesi_gecen, 0)), yaklasan: yuv(R2.reduce((a, x) => a + x.cari.yaklasan, 0)), bu_ay_tahsilat: yuv(son.filter((x) => trGun(x.t).slice(0, 7) === ay).reduce((a, x) => a + x.tutar, 0)) } });
  }

  // ---- Ürünler ve kurallar ----
  if (p === '/urunler' && m === 'GET') return json({ urunler: await urunlerOku(env) });
  if (p === '/urun' && m === 'POST') {
    const v = await govdeOku(req, 400000), U = await urunlerOku(env), yeni = !v.id, i = yeni ? -1 : U.findIndex((x) => x.id === v.id);
    if (!yeni && i < 0) return hata('Ürün bulunamadı.', 404);
    const x = yeni ? { id: yeniId(), t: Date.now() } : U[i];
    const ad = temiz(v.ad, 200); if (!ad) return hata('Ürün adı gerekli.');
    const V = Array.isArray(v.varyantlar) ? v.varyantlar.slice(0, 100) : null; if (!V || !V.length) return hata('En az bir seçenek (varyant) gerekli.');
    const varyantlar = [], skular = new Set();
    for (const w of V) {
      const sku = temiz(w.sku, 60).replace(/\s+/g, ''); if (!sku) return hata('Her seçeneğe ürün kodu (SKU) girin.');
      if (skular.has(sku)) return hata('Aynı ürün kodu iki kez yazılmış: ' + sku); skular.add(sku);
      if (U.some((o) => o.id !== x.id && (o.varyantlar || []).some((z) => z.sku === sku))) return hata(sku + ' kodu başka bir üründe kullanılıyor.');
      const liste = yuv(sayi(w.liste, 0, 1e8)); if (w.aktif !== false && !(liste > 0)) return hata(sku + ' için liste fiyatı girin.');
      const stok = w.stok === '' || w.stok == null ? null : Math.floor(sayi(w.stok, 0, 1e8));
      const alis = w.alis === '' || w.alis == null ? null : yuv(sayi(w.alis, 0, 1e8)), alis_kdv = w.alis_kdv === '' || w.alis_kdv == null ? null : sayi(w.alis_kdv, 0, 100);
      varyantlar.push({ sku, ad: temiz(w.ad, 80), liste, stok, aktif: w.aktif !== false, ...(alis != null ? { alis } : {}), ...(alis_kdv != null ? { alis_kdv } : {}) });
    }
    const gorseller = (Array.isArray(v.gorseller) ? v.gorseller : []).slice(0, 20).map((g) => temiz(g, 500)).filter((g) => /^https:\/\/[^\s"'()]+$/i.test(g) || /^[0-9a-f-]{36}\/[\w.-]{1,200}$/i.test(g));
    Object.assign(x, { ad, aciklama: metin(v.aciklama, 20000), marka: temiz(v.marka, 60), kategori: temiz(v.kategori, 60) || 'Diğer', alt: temiz(v.alt, 80),
      slug: x.slug || slugYap(ad) + (yeni ? '-' + x.id.slice(-4) : ''), gorseller, img: gorseller[0] || '', aktif: v.aktif !== false, kdv: sayi(v.kdv ?? x.kdv ?? 20, 0, 100),
      kural: kuralTemiz(v.kural || {}), varyantlar, guncel: Date.now() });
    if (v.tedarikci_id !== undefined) { if (v.tedarikci_id && !(await tedarikciOku(env, v.tedarikci_id))) return hata('Tedarikçi bulunamadı.'); x.tedarikci_id = v.tedarikci_id ? temiz(v.tedarikci_id, 30) : ''; }
    if (yeni) U.push(x); else U[i] = x;
    await urunlerYaz(env, U); await log((yeni ? 'Ürün ekledi: ' : 'Ürünü güncelledi: ') + x.ad, { tip: 'urun', id: x.id }); return json({ ok: true, urun: x, kural: kuralAl(x) });
  }
  if ((r = p.match(/^\/urun\/([0-9a-z-]{9,40})$/)) && m === 'DELETE') {
    const U = await urunlerOku(env), i = U.findIndex((x) => x.id === r[1]); if (i < 0) return hata('Ürün bulunamadı.', 404);
    const su = U.splice(i, 1)[0]; await urunlerYaz(env, U); await log('Ürün sildi: ' + su.ad, { tip: 'urun', id: su.id }); return json({ ok: true });
  }
  if (p === '/urunler/toplu' && m === 'POST') {
    // Toplu işlem: seçili ürünlere aynı kural alanları, KDV, durum ya da liste fiyatına yüzde değişim
    const v = await govdeOku(req), U = await urunlerOku(env), ids = new Set(Array.isArray(v.ids) ? v.ids : []); let n = 0;
    const yuzde = v.fiyat_yuzde === '' || v.fiyat_yuzde == null ? null : Math.max(-90, Math.min(500, +String(v.fiyat_yuzde).replace(',', '.') || 0));
    for (const x of U) if (ids.has(x.id)) {
      if (v.kdv != null && v.kdv !== '') x.kdv = sayi(v.kdv, 0, 100);
      if (v.kural && typeof v.kural === 'object') { const k = { ...(x.kural || {}) }; for (const a of ['koli', 'sadece_koli', 'min', 'adim', 'kademe']) if (v.kural[a] !== undefined && v.kural[a] !== '') k[a] = v.kural[a]; x.kural = kuralTemiz(k); }
      if (v.aktif != null) x.aktif = !!v.aktif;
      if (yuzde) for (const w of x.varyantlar || []) w.liste = yuv((+w.liste || 0) * (1 + yuzde / 100));
      x.guncel = Date.now(); n++;
    }
    await urunlerYaz(env, U); await log('Toplu ürün işlemi: ' + n + ' ürün', { tip: 'urun', id: '' }, { fiyat_yuzde: yuzde, kdv: v.kdv ?? null, aktif: v.aktif ?? null, kural: v.kural ? Object.keys(v.kural) : null }); return json({ ok: true, n });
  }
  if (p === '/onizleme' && m === 'POST') {
    // Ürün düzenleyicideki bayi önizlemesi: örnek iskontoyla kaydedilmemiş ürünün net fiyatları
    const v = await govdeOku(req, 400000), u2 = { kdv: sayi(v.kdv ?? 20, 0, 100), marka: temiz(v.marka, 60), kural: kuralTemiz(v.kural || {}) }, b = { iskonto: sayi(v.iskonto ?? 20, 0, 100) };
    const k = kuralAl(u2);
    return json({ kural: k, varyantlar: (Array.isArray(v.varyantlar) ? v.varyantlar.slice(0, 100) : []).map((w) => { const z = { sku: temiz(w.sku, 60), liste: yuv(sayi(w.liste, 0)) }; return { sku: z.sku, ...birim(u2, z, b, k.min), kademeler: k.kademe.map((t) => ({ min: t.min, iskonto: t.iskonto, net: birim(u2, z, b, t.min).net })) }; }) });
  }

  // ---- Ayarlar ----
  if (p === '/ayar' && m === 'GET') { const a = await ayarOku(env); return json({ ...a, sms: { ...a.sms, sifre: '', sifre_var: !!a.sms.sifre }, tahsilat: { acik: !!a.tahsilat.acik, adres: a.tahsilat.adres || '', anahtar_var: !!a.tahsilat.anahtar }, kok: u.origin }); }
  if (p === '/tahsilat/test' && m === 'POST') {
    if (await hizSiniri(env, req, 'ttest', 10)) return hata('Çok fazla deneme.', 429);
    const v = await govdeOku(req), a = await ayarOku(env), adres = temiz(v.adres, 200).replace(/\/+$/, '') || a.tahsilat.adres;
    if (!/^https:\/\/[a-z0-9.-]+(:\d+)?(\/[\w./-]*)?$/i.test(adres || '')) return hata('Tahsilat adresi https:// ile başlamalı.');
    const anahtar = v.anahtar ? String(v.anahtar).slice(0, 200) : a.tahsilat.anahtar ? await sifreCoz(env, a.tahsilat.anahtar) : '';
    if (!anahtar) return hata('Entegrasyon anahtarını girin.');
    return json(await baglantiTest({ adres, anahtar }));
  }
  if (p === '/ayar' && m === 'POST') {
    const v = await govdeOku(req), a = await ayarOku(env);
    const yeni = { firma: temiz(v.firma, 100) || a.firma, unvan: temiz(v.unvan, 200), adres: temiz(v.adres, 400), vergi_dairesi: temiz(v.vergi_dairesi, 60), vergi_no: temiz(v.vergi_no, 20).replace(/\D/g, ''), telefon: temiz(v.telefon, 30), eposta: temiz(v.eposta, 120), kdv_varsayilan: sayi(v.kdv_varsayilan, 0, 100), min_siparis: sayi(v.min_siparis, 0),
      kargo: { ucret: sayi((v.kargo || {}).ucret, 0), esik: sayi((v.kargo || {}).esik, 0) }, havale_acik: v.havale_acik !== false, kart_acik: v.kart_acik !== false,
      havale: { hesaplar: ((v.havale || {}).hesaplar || []).slice(0, 8).map((h) => ({ banka: temiz(h.banka, 60), alici: temiz(h.alici, 120), iban: temiz(h.iban, 40).replace(/\s/g, '').toUpperCase() })).filter((h) => h.iban) },
      dropship_kargo_ucreti: yuv(sayi(v.dropship_kargo_ucreti, 0, 100000)), dropship_etiket_ucreti: yuv(sayi(v.dropship_etiket_ucreti, 0, 100000)),
      tahsilat: await (async () => { const t = v.tahsilat || {}, adres = temiz(t.adres, 200).replace(/\/+$/, ''); return { acik: !!t.acik && !!adres, adres: /^https:\/\/[a-z0-9.-]+(:\d+)?(\/[\w./-]*)?$/i.test(adres) ? adres : '', anahtar: t.anahtar ? await sifrele(env, String(t.anahtar).slice(0, 200)) : t.anahtar_sil ? '' : a.tahsilat.anahtar }; })(),
      stok_engel: !!v.stok_engel, cari_onay: v.cari_onay === 'otomatik' ? 'otomatik' : 'elle', duyuru: temiz(v.duyuru, 300),
      hatirlatma: { acik: (v.hatirlatma || {}).acik !== false, once_gun: Math.floor(sayi((v.hatirlatma || {}).once_gun, 0, 30)), tekrar_gun: Math.floor(sayi((v.hatirlatma || {}).tekrar_gun, 1, 60)) || 7, sms: (v.hatirlatma || {}).sms !== false,
        sablon_gecikmis: temiz((v.hatirlatma || {}).sablon_gecikmis, 400), sablon_yaklasan: temiz((v.hatirlatma || {}).sablon_yaklasan, 400) },
      sms: { kullanici: temiz((v.sms || {}).kullanici, 60), baslik: temiz((v.sms || {}).baslik, 20), sifre: (v.sms || {}).sifre ? await sifrele(env, String(v.sms.sifre).slice(0, 100)) : a.sms.sifre } };
    if (v.tahsilat && v.tahsilat.adres && !yeni.tahsilat.adres) return hata('Tahsilat adresi https:// ile başlamalı.');
    await env.BAYI.put('ayar', JSON.stringify(yeni)); await log('Ayarları güncelledi' + (v.tahsilat && v.tahsilat.anahtar ? ' (tahsilat anahtarı değişti)' : ''), { tip: 'ayar', id: '' }); return json({ ok: true });
  }

  // ---- Ödeme hatırlatma ----
  if (p === '/hatirlatma' && m === 'GET') {
    const [a, B, K] = await Promise.all([ayarOku(env), bayiler(env), env.BAYI.get('hatirlatma-kayit', 'json')]);
    const aday = [];
    for (const b of B) { if (b.aktif === false) continue; const oz = cariOzet(await cariOku(env, b.id)); if (oz.vadesi_gecen <= 0 && !oz.yaklasan) continue;
      const son = (await env.BAYI.get('hatirlatma:son:' + b.id, 'json')) || {}; const h = hatirlatmaAdayi(b, oz, son, a.hatirlatma);
      aday.push({ id: b.id, firma: b.firma, tel: b.tel, vadesi_gecen: oz.vadesi_gecen, gecikme_gun: oz.gecikme_gun, yaklasan: oz.yaklasan, yaklasan_vade: oz.yaklasan_vade, siradaki: h, son, metin: h ? hatirlatmaMetni(a, b, h) : '' }); }
    return json({ adaylar: aday, kayit: K || [], ayar: a.hatirlatma, sms_hazir: !!(a.sms.kullanici && a.sms.sifre && a.sms.baslik) });
  }
  if (p === '/hatirlatma/gonder' && m === 'POST') { const v = await govdeOku(req); return json(await hatirlatmaTuru(env, { bid: v.bid || null, zorla: !!v.bid, kim })); }

  // ---- Üst kategoriler ve kategori iskontoları ----
  if (p === '/kategoriler' && m === 'GET') {
    const U = await urunlerOku(env), K = await kategorilerOku(env, U);
    return json({ kategoriler: K.map((k) => ({ ...k, urun: U.filter((x) => (x.kategori || 'Diğer') === k.ad).length, aktif_urun: U.filter((x) => (x.kategori || 'Diğer') === k.ad && x.aktif !== false).length })) });
  }
  if (p === '/kategoriler' && m === 'POST') {
    const v = await govdeOku(req), U = await urunlerOku(env), mevcut = await kategorilerOku(env, U), adlar = new Set(mevcut.map((k) => k.ad));
    const L = (Array.isArray(v.kategoriler) ? v.kategoriler : []).slice(0, 200).filter((k) => k && adlar.has(String(k.ad)));
    const K = L.map((k, i) => { const g = temiz(k.gorsel, 500); return { ad: String(k.ad), sira: i + 1, gorunur: k.gorunur !== false, gorsel: /^https:\/\/[^\s"'()]+$/i.test(g) || /^[0-9a-f-]{36}\/[\w.-]{1,200}$/i.test(g) ? g : '', iskonto: k.iskonto === '' || k.iskonto == null ? null : sayi(k.iskonto, 0, 100) }; });
    for (const k of mevcut) if (!K.some((x) => x.ad === k.ad)) K.push({ ...k, sira: K.length + 1 });
    await kategorilerYaz(env, K); await log('Kategorileri güncelledi', { tip: 'kategori', id: '' }, { kategoriler: K.map((k) => k.ad + (k.gorunur ? '' : ' (gizli)') + (k.iskonto != null ? ' %' + k.iskonto : '')) });
    return json({ ok: true, kategoriler: K });
  }
  if (p === '/iskonto/toplu' && m === 'POST') {
    // Seçili bayilere ya da bir gruba kategori oranları: { oranlar:{ <kategori>: % | '' (kaldır) }, bayiler:[id] | tum:true, grup:id }
    const v = await govdeOku(req, 100000), O = v.oranlar && typeof v.oranlar === 'object' ? v.oranlar : {}, K = Object.keys(O).slice(0, 50).map((k) => temiz(k, 60)).filter(Boolean);
    if (!K.length) return hata('Kategori ve oran seçin.');
    const uygula = (hedef) => { hedef.kategori_iskonto = { ...(hedef.kategori_iskonto || {}) }; for (const k of K) { if (O[k] === '' || O[k] == null) delete hedef.kategori_iskonto[k]; else hedef.kategori_iskonto[k] = sayi(O[k], 0, 100); } };
    let n = 0;
    if (v.grup) { const G = await gruplarOku(env), g = G.find((x) => x.id === v.grup); if (!g) return hata('Grup bulunamadı.', 404); uygula(g); g.guncel = Date.now(); await gruplarYaz(env, G); n = 1; await log('Gruba kategori iskontosu: ' + g.ad, { tip: 'grup', id: g.id }, { oranlar: O }); }
    else {
      const B = v.tum ? (await bayiler(env)).map((b) => b.id) : (Array.isArray(v.bayiler) ? v.bayiler : []).slice(0, 2000);
      if (!B.length) return hata('Bayi seçin.');
      for (const id of B) { const b = await bayiOku(env, id); if (!b) continue; uygula(b); await bayiYaz(env, b); n++; }
      await log('Bayilere kategori iskontosu (' + n + ' bayi)', { tip: 'bayi', id: '' }, { oranlar: O });
    }
    return json({ ok: true, n });
  }

  // ---- Tedarikçiler (dropshipping) ----
  if (p === '/tedarikciler' && m === 'GET') {
    const [T, U, TL] = await Promise.all([tedarikciler(env), urunlerOku(env), env.BAYI.get('tsiparis-liste', 'json')]);
    const R2 = await Promise.all(T.map(async (t) => ({ ...tedDisa(t), urun: U.filter((x) => x.tedarikci_id === t.id).length, acik: (TL || []).filter((x) => x.tedarikci_id === t.id && ['yeni', 'hazirlaniyor', 'sorun'].includes(x.durum)).length, cari: tozet(await tcariOku(env, t.id)) })));
    return json({ tedarikciler: R2 });
  }
  if ((r = p.match(/^\/tedarikci\/([0-9a-z]{9,20})$/)) && m === 'GET') {
    const t = await tedarikciOku(env, r[1]); if (!t) return hata('Tedarikçi bulunamadı.', 404);
    const [U, TL, H] = await Promise.all([urunlerOku(env), env.BAYI.get('tsiparis-liste', 'json'), tcariOku(env, t.id)]);
    let bak = 0; const har = H.slice().sort((a, b) => a.t - b.t).map((x) => { bak = yuv(bak + (+x.borc || 0) - (+x.alacak || 0)); return { ...x, bakiye: bak }; }).reverse();
    return json({ tedarikci: tedDisa(t), urunler: U.filter((x) => x.tedarikci_id === t.id).map((x) => ({ id: x.id, ad: x.ad, marka: x.marka, kategori: x.kategori, kdv: x.kdv, varyantlar: x.varyantlar })), siparisler: (TL || []).filter((x) => x.tedarikci_id === t.id).slice(0, 300), hareketler: har, cari: tozet(H) });
  }
  if (p === '/tedarikci' && m === 'POST') {
    const v = await govdeOku(req, 20000), yeni = !v.id; const t = yeni ? { id: yeniId(), t: Date.now(), aktif: true } : await tedarikciOku(env, v.id);
    if (!t) return hata('Tedarikçi bulunamadı.', 404);
    const e = ep(v.eposta); if (!epostaMi(e)) return hata('Geçerli bir e-posta girin (tedarikçi bununla giriş yapar).');
    const var_ = (await env.BAYI.get('tedarikci-eposta:' + e)); if (var_ && var_ !== t.id) return hata('Bu e-postayla kayıtlı başka bir tedarikçi var.');
    if (!temiz(v.ad, 140)) return hata('Tedarikçi adı gerekli.');
    const eskiE = t.eposta;
    Object.assign(t, { ad: temiz(v.ad, 140), yetkili: temiz(v.yetkili, 100), eposta: e, tel: telNo(v.tel) || temiz(v.tel, 30), notlar: temiz(v.notlar, 1000), aktif: v.aktif !== false, vergi_no: temiz(v.vergi_no, 20).replace(/\D/g, '') });
    if (v.il || v.adres) { const fa = await adresDogrula(env, v, { adresZorunlu: false }); if (fa.hata) return hata('Adres: ' + fa.hata); Object.assign(t, fa.deger); }
    if (v.sifre) { const k = sifreKurali(v.sifre); if (k) return hata(k); t.sifre = await sifreOzet(String(v.sifre)); t.oturum_surum = (t.oturum_surum || 0) + 1; }
    else if (yeni) return hata('Yeni tedarikçi için ilk şifreyi belirleyin.');
    if (v.aktif === false) t.oturum_surum = (t.oturum_surum || 0) + 1;
    await tedarikciYaz(env, t); if (eskiE && ep(eskiE) !== e) await env.BAYI.delete('tedarikci-eposta:' + ep(eskiE));
    await log((yeni ? 'Tedarikçi oluşturdu: ' : 'Tedarikçiyi güncelledi: ') + t.ad + (v.sifre ? ' (şifre değişti)' : ''), { tip: 'tedarikci', id: t.id });
    return json({ ok: true, id: t.id });
  }
  if (p === '/urunler/tedarikci' && m === 'POST') {
    // Ürünleri tedarikçiye ata: { tedarikci_id ('' = kaldır), ids:[] | kategori | marka, alis:{ <sku>: KDV hariç alış }, alis_kdv:{ <sku>: % } }
    const v = await govdeOku(req, 400000), U = await urunlerOku(env), tid = temiz(v.tedarikci_id, 30);
    if (tid && !(await tedarikciOku(env, tid))) return hata('Tedarikçi bulunamadı.');
    const ids = new Set(Array.isArray(v.ids) ? v.ids : []), kat = temiz(v.kategori, 60), mk = temiz(v.marka, 60);
    if (!ids.size && !kat && !mk && !v.alis) return hata('Ürün, kategori ya da marka seçin.');
    const A = v.alis && typeof v.alis === 'object' ? v.alis : {}, AK = v.alis_kdv && typeof v.alis_kdv === 'object' ? v.alis_kdv : {}; let n = 0;
    for (const x of U) {
      const sec = ids.has(x.id) || (kat && (x.kategori || 'Diğer') === kat && (!mk || x.marka === mk)) || (!kat && mk && x.marka === mk);
      if (sec) { x.tedarikci_id = tid; n++; }
      for (const w of x.varyantlar || []) { if (A[w.sku] !== undefined) { if (A[w.sku] === '' || A[w.sku] == null) delete w.alis; else w.alis = yuv(sayi(A[w.sku], 0, 1e8)); } if (AK[w.sku] !== undefined) { if (AK[w.sku] === '' || AK[w.sku] == null) delete w.alis_kdv; else w.alis_kdv = sayi(AK[w.sku], 0, 100); } }
    }
    await urunlerYaz(env, U); await log('Ürün tedarikçi ataması: ' + n + ' ürün', { tip: 'tedarikci', id: tid }, { kategori: kat || null, marka: mk || null, alis: Object.keys(A).length });
    return json({ ok: true, n });
  }
  if (p === '/tsiparisler' && m === 'GET') {
    let L = (await env.BAYI.get('tsiparis-liste', 'json')) || []; const d = u.searchParams.get('durum'), tid = u.searchParams.get('tedarikci');
    if (d) L = L.filter((x) => x.durum === d); if (tid) L = L.filter((x) => x.tedarikci_id === tid);
    const T = new Map((await tedarikciler(env)).map((t) => [t.id, t.ad]));
    return json({ siparisler: L.slice(0, 2000).map((x) => ({ ...x, tedarikci_ad: T.get(x.tedarikci_id) || '', durum_ad: TSDURUM[x.durum] })) });
  }
  if ((r = p.match(/^\/tsiparis\/(TS-[A-Za-z0-9-]{4,40})$/)) && m === 'GET') { const x = await tsiparisOku(env, r[1]); if (!x) return hata('Alt sipariş bulunamadı.', 404); return json({ siparis: x }); }
  if ((r = p.match(/^\/tsiparis\/(TS-[A-Za-z0-9-]{4,40})\/islem$/)) && m === 'POST') {
    const x = await tsiparisOku(env, r[1]); if (!x) return hata('Alt sipariş bulunamadı.', 404);
    const e = await tsIslem(env, x, await govdeOku(req, 8000), KIM, true); if (e) return hata(e);
    return json({ ok: true, siparis: x });
  }
  if ((r = p.match(/^\/tedarikci\/([0-9a-z]{9,20})\/odeme$/)) && m === 'POST') {
    const t = await tedarikciOku(env, r[1]); if (!t) return hata('Tedarikçi bulunamadı.', 404);
    const v = await govdeOku(req), tutar = yuv(sayi(v.tutar, 0)); if (!(tutar > 0)) return hata('Tutar girin.');
    const tur = v.tur === 'duzeltme' ? 'duzeltme' : 'odeme', borcMu = tur === 'duzeltme' && v.yon === 'borc';
    const x = await tcariEkle(env, t.id, { tur, borc: borcMu ? tutar : 0, alacak: borcMu ? 0 : tutar, aciklama: temiz(v.aciklama, 200) || (tur === 'odeme' ? 'Ödeme' : 'Düzeltme'), kim });
    await log('Tedarikçiye ' + (tur === 'odeme' ? 'ödeme kaydetti: ' : 'düzeltme: ') + t.ad + ' (' + tl(tutar) + ')', { tip: 'tedarikci', id: t.id });
    return json({ ok: true, hareket: x });
  }
  if ((r = p.match(/^\/tedarikci\/([0-9a-z]{9,20})\/hareket\/([0-9a-z]{9,20})$/)) && m === 'DELETE') {
    const H = await tcariOku(env, r[1]), i = H.findIndex((x) => x.id === r[2]); if (i < 0) return hata('Hareket bulunamadı.', 404);
    if (H[i].ref) return hata('Alt siparişe bağlı otomatik kayıt silinemez.');
    const sil = H.splice(i, 1)[0]; await env.BAYI.put('tcari:' + r[1], JSON.stringify(H)); await log('Tedarikçi hareketi sildi (' + tl((+sil.borc || 0) + (+sil.alacak || 0)) + ')', { tip: 'tedarikci', id: r[1] }); return json({ ok: true });
  }

  // ---- Hareket kaydı (kim ne yaptı) ----
  if (p === '/hareketler' && m === 'GET') {
    const tip = u.searchParams.get('tip') || '', kid = u.searchParams.get('kim') || '', ht = u.searchParams.get('hedef') || '', q = trK(u.searchParams.get('q')), bas = Date.parse((u.searchParams.get('bas') || '') + 'T00:00:00+03:00') || 0, bit = (Date.parse((u.searchParams.get('bit') || '') + 'T00:00:00+03:00') || 0) + (u.searchParams.get('bit') ? GUN : 0);
    const L = []; let c, tur = 0;
    do { const x = await env.BAYI.list({ prefix: 'hareket:', cursor: c, limit: 1000 }); const P = await Promise.all(x.keys.map((k) => env.BAYI.get(k.name, 'json'))); for (const h of P) if (h) L.push(h); c = x.list_complete ? null : x.cursor; tur++; } while (c && tur < 5);
    const F = L.sort((a, b) => b.t - a.t).filter((h) => (!tip || h.kim.tip === tip) && (!kid || h.kim.id === kid) && (!ht || (h.hedef && h.hedef.tip === ht)) && (!bas || h.t >= bas) && (!bit || h.t < bit) && (!q || trK(h.olay + ' ' + h.kim.ad + ' ' + (h.hedef && h.hedef.no || '')).includes(q)));
    const kisiler = {}; for (const h of L) kisiler[h.kim.tip + ':' + h.kim.id] = { tip: h.kim.tip, id: h.kim.id, ad: h.kim.ad };
    return json({ hareketler: F.slice(0, 1000), toplam: F.length, kisiler: Object.values(kisiler) });
  }
  if (p === '/uyarilar' && m === 'GET') return json({ uyarilar: (await env.BAYI.get('uyari-kayit', 'json')) || [] });

  // ---- Yöneticiler ----
  if (p === '/yoneticiler' && m === 'GET') { const L = []; const x = await env.BAYI.list({ prefix: 'yonetici:' }); for (const k of x.keys) { const y = await env.BAYI.get(k.name, 'json'); if (y) L.push({ ...yoneticiDisa(y), aktif: y.aktif !== false }); } return json({ yoneticiler: L }); }
  if (p === '/yonetici' && m === 'POST') {
    const v = await govdeOku(req), e = ep(v.eposta), kendi = v.id && v.id === Y.id; // her yönetici kendi bilgisini, sahip herkesi düzenler
    if (Y.rol !== 'sahip' && !kendi) return hata('Yalnız sistem sahibi yönetici ekleyebilir.', 403);
    if (!epostaMi(e)) return hata('Geçerli bir e-posta girin.');
    let y = v.id ? await env.BAYI.get('yonetici:' + temiz(v.id, 30), 'json') : null;
    if (!y) { if (await env.BAYI.get('yonetici-eposta:' + e)) return hata('Bu e-posta zaten kayıtlı.'); const k = sifreKurali(v.sifre); if (k) return hata(k); y = { id: yeniId(), rol: 'yonetici', t: Date.now() }; }
    else if (y.eposta !== e) { const sahibi = await env.BAYI.get('yonetici-eposta:' + e); if (sahibi && sahibi !== y.id) return hata('Bu e-posta zaten kayıtlı.'); await env.BAYI.delete('yonetici-eposta:' + y.eposta); }
    Object.assign(y, { ad: temiz(v.ad, 80), eposta: e, aktif: v.aktif !== false || y.rol === 'sahip' || kendi });
    if (v.sifre) { const k = sifreKurali(v.sifre); if (k) return hata(k); y.sifre = await sifreOzet(String(v.sifre)); y.oturum_surum = (y.oturum_surum || 0) + 1; }
    await env.BAYI.put('yonetici:' + y.id, JSON.stringify(y)); await env.BAYI.put('yonetici-eposta:' + e, y.id); return json({ ok: true });
  }
  return hata('Bulunamadı.', 404);
}

// ================================================ KART ÖDEMESİ (HasTürk Tahsilat) ================================================
const yonlendirYanit = (yer) => new Response(null, { status: 302, headers: { Location: yer, ...GUVENLIK_BASLIKLARI } });
const donusYeri = (map, durum) => (map && map.tip === 'cari' ? '/#/cari?odeme=' : '/#/siparis/' + encodeURIComponent(map ? map.no : '') + '?odeme=') + encodeURIComponent(durum || 'bilinmiyor');

async function odemeDonus(req, env, u) {
  if (await hizSiniri(env, req, 'donus', 60)) return html('<p>Çok fazla istek.</p>', 429);
  const q = Object.fromEntries(['id', 'ref', 'durum', 'ts', 'imza'].map((k) => [k, String(u.searchParams.get(k) || '').slice(0, 200)]));
  const a = await ayarOku(env), bg = await baglanti(env, a);
  const ret = () => html('<!doctype html><meta charset="utf-8"><title>Ödeme</title><p style="font-family:sans-serif;padding:40px">Ödeme dönüşü doğrulanamadı. <a href="/">Bayi sitesine dönün</a>; ödemenizin durumu siparişlerinizde görünür.</p>', 403);
  if (!bg || !q.ref || !q.imza || !zamanGecerli(q.ts) || !(await donusImzaDogru(bg.anahtar, q))) return ret();
  const map = await env.BAYI.get('odeme-ref:' + q.ref, 'json'); if (!map) return ret();
  const r = await odemeEsitle(env, bg, q.ref, map, q.id);
  return yonlendirYanit(donusYeri(map, r.durum || q.durum));
}
async function odemeBildirim(req, env) {
  if (await hizSiniri(env, req, 'bildirim', 120)) return hata('Çok fazla istek.', 429);
  const ham = await req.text(); if (ham.length > 20000) return hata('İstek çok büyük', 413);
  const a = await ayarOku(env), bg = await baglanti(env, a); if (!bg) return hata('Kartla ödeme kapalı.', 503);
  if (!(await govdeImzaDogru(bg.anahtar, ham, req.headers.get('X-Imza')))) return hata('İmza geçersiz.', 401);
  let v; try { v = JSON.parse(ham); } catch (e) { return hata('Geçersiz gövde.'); }
  const ref = temiz(v.ref, 64), map = ref && (await env.BAYI.get('odeme-ref:' + ref, 'json'));
  if (!map) return json({ ok: true, bilinmeyen: true });
  const r = await odemeEsitle(env, bg, ref, map, temiz(v.id, 80));
  return r.ok ? json({ ok: true }) : hata(r.hata || 'Durum sorgulanamadı.', 502);
}

// Yetkili kaynak: tahsilatta sorgulanan durum. Sipariş/cari kaydı buna göre (tekrar çağrılsa da bir kez) güncellenir.
async function odemeEsitle(env, bg, ref, map, id0) {
  const id = map.tahsilat_id || id0; if (!id) return { ok: false, hata: 'Tahsilat kaydı yok.' };
  const st = await durumSorgula(bg, id); if (!st.ok) return { ok: false, hata: st.hata };
  if (String(st.ref || '') !== ref) return { ok: false, hata: 'Ödeme referansı eşleşmedi.' };
  if (!map.tahsilat_id) map.tahsilat_id = String(st.id || id);
  const bilgi = { id: String(st.id || id), durum: String(st.durum), tutar: yuv(st.tutar), odenen: st.odenen == null ? null : yuv(st.odenen), cekilen: st.cekilen == null ? null : yuv(st.cekilen), vade_farki: st.vade_farki == null ? null : yuv(st.vade_farki),
    taksit: Math.max(1, Math.floor(+st.taksit || 1)), kart_son4: String(st.kart_son4 || '').replace(/\D/g, '').slice(-4), odeme_tarihi: st.odeme_tarihi || null, t: Date.now() };
  // Tutar denetimi: anapara (tutar) beklenenle aynı olmalı; vade farkı karttan alınır, bayiye borç yazılmaz
  const beklenen = yuv(map.tutar), farkli = bilgi.durum === 'odendi' && (Math.abs(bilgi.tutar - beklenen) > 0.01 || (bilgi.odenen != null && bilgi.odenen + 0.01 < bilgi.tutar && bilgi.cekilen == null));
  const durum = farkli ? 'kontrol' : bilgi.durum;
  if (map.tip === 'siparis') await siparisOdemeUygula(env, map, bilgi, durum, beklenen);
  else if (map.tip === 'cari') await cariOdemeUygula(env, map, ref, bilgi, durum, beklenen);
  map.durum = durum; map.son = Date.now(); await env.BAYI.put('odeme-ref:' + ref, JSON.stringify(map), { expirationTtl: 400 * 86400 });
  return { ok: true, durum };
}
async function siparisOdemeUygula(env, map, bilgi, durum, beklenen) {
  const x = await siparisOku(env, map.sid); if (!x) return;
  const simdi = Date.now(), g = (olay) => x.gecmis.push({ t: simdi, olay, kim: 'HasTürk Tahsilat' }), onceki = x.odeme && x.odeme.tahsilat && x.odeme.tahsilat.durum;
  x.odeme = { ...(x.odeme || {}), tahsilat: bilgi };
  if (x.odeme.durum === 'alindi') { if (onceki !== bilgi.durum && ['iade', 'kismi_iade'].includes(bilgi.durum)) { g('Tahsilat: ' + TDURUM[bilgi.durum] + ' (kontrol edin)'); await kayitEkle(env, 'uyari-kayit', { t: simdi, tur: 'iade', no: x.no, sid: x.id, metin: x.no + ': kart ödemesi ' + TDURUM[bilgi.durum] }); } await siparisYaz(env, x); return; }
  if (durum === 'kontrol') {
    if (x.odeme.durum !== 'kontrol') { x.odeme.durum = 'kontrol'; g('Kart ödemesi tutarı beklenenden farklı: beklenen ' + tl(beklenen) + ', tahsilat ' + tl(bilgi.tutar) + '. Kontrol edin.'); await kayitEkle(env, 'uyari-kayit', { t: simdi, tur: 'tutar', no: x.no, sid: x.id, metin: x.no + ': ödeme tutarı farklı' }); await hareketYaz(env, KIM_SISTEM, 'Kart ödemesi tutar uyuşmazlığı: ' + x.no, { tip: 'siparis', id: x.id, no: x.no }, { beklenen, tutar: bilgi.tutar }); }
  } else if (durum === 'odendi' && x.durum === 'odeme_bekliyor') {
    await siparisOdendi(env, x, KIM_SISTEM, 'Kartla ödeme alındı (' + (bilgi.taksit > 1 ? bilgi.taksit + ' taksit, vade farkıyla' : 'tek çekim') + (bilgi.kart_son4 ? ', kart •••• ' + bilgi.kart_son4 : '') + ')');
  } else if (onceki !== bilgi.durum && !['bekliyor', '3d'].includes(bilgi.durum)) g('Kart ödemesi: ' + (TDURUM[bilgi.durum] || bilgi.durum));
  await siparisYaz(env, x);
}
// Ödemesi alınan (havale, kart, yönetici onayı) peşin sipariş: cariye borç + ödeme birlikte, sipariş hazırlanmaya geçer, tedarikçi alt siparişleri açılır
async function siparisOdendi(env, x, kim, olay) {
  const simdi = Date.now(), H = await cariOku(env, x.bid);
  if (!H.some((h) => h.ref === x.id && h.tur === 'siparis')) {
    await cariEkle(env, x.bid, { tur: 'siparis', borc: x.toplam.genel, vade: simdi, aciklama: 'Sipariş ' + x.no, ref: x.id, kim: kim.ad });
    await cariEkle(env, x.bid, { tur: 'odeme', alacak: x.toplam.genel, aciklama: 'Sipariş ' + x.no + ' ödemesi (' + YONTEM[x.yontem] + ')', ref: x.id, kim: kim.ad });
  }
  x.odeme = { ...(x.odeme || {}), durum: 'alindi', t: simdi }; x.durum = 'hazirlaniyor'; x.gecmis.push({ t: simdi, olay: olay || 'Ödeme alındı, sipariş hazırlanıyor', kim: kim.ad });
  await altSiparisler(env, x, kim);
  await hareketYaz(env, kim, 'Ödeme alındı: ' + x.no + ' (' + tl(x.toplam.genel) + ')', { tip: 'siparis', id: x.id, no: x.no });
}
async function cariOdemeUygula(env, map, ref, bilgi, durum, beklenen) {
  const b = await bayiOku(env, map.bid); if (!b) return;
  if (map.islendi) return;
  if (durum === 'kontrol') { if (map.durum !== 'kontrol') { await kayitEkle(env, 'uyari-kayit', { t: Date.now(), tur: 'tutar', bid: b.id, metin: b.firma + ': cari kart ödemesi tutarı farklı (' + ref + ')' }); await hareketYaz(env, KIM_SISTEM, 'Cari kart ödemesi tutar uyuşmazlığı: ' + b.firma, { tip: 'bayi', id: b.id }, { beklenen, tutar: bilgi.tutar }); } return; }
  if (durum !== 'odendi') return;
  const H = await cariOku(env, b.id); if (H.some((h) => h.tahsilat_id === bilgi.id)) { map.islendi = true; return; }
  // Cariye anapara (tutar) yazılır; vade farkı karttan alınır, bayi borcu değildir
  await cariEkle(env, b.id, { tur: 'odeme', alacak: beklenen, aciklama: 'Kartla ödeme' + (bilgi.taksit > 1 ? ' (' + bilgi.taksit + ' taksit)' : '') + (bilgi.kart_son4 ? ' •••• ' + bilgi.kart_son4 : ''), ref, tahsilat_id: bilgi.id, kart: { taksit: bilgi.taksit, cekilen: bilgi.cekilen, vade_farki: bilgi.vade_farki, kart_son4: bilgi.kart_son4 }, kim: 'HasTürk Tahsilat' });
  map.islendi = true;
  await hareketYaz(env, KIM_SISTEM, 'Kartla cari ödeme alındı: ' + b.firma + ' (' + tl(beklenen) + ')', { tip: 'bayi', id: b.id }, { taksit: bilgi.taksit, vade_farki: bilgi.vade_farki });
}

// ================================================ KARGO ETİKETİ (dropshipping) ================================================
async function etiketYukle(req, env, b) {
  if (!b.dropship) return hata('Hesabınızda müşteriye gönderim (dropshipping) açık değil.', 403);
  if (await hizSiniri(env, req, 'etiket', 20)) return hata('Çok fazla yükleme. Biraz sonra deneyin.', 429);
  const tip = String(req.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase(), tur = ETIKET_TUR[tip];
  if (!tur) return hata('Etiket PDF, PNG ya da JPEG olmalı.', 415);
  if (+req.headers.get('Content-Length') > ETIKET_SINIR) return hata('Dosya en çok 3 MB olabilir.', 413);
  const veri = new Uint8Array(await req.arrayBuffer());
  if (!veri.length) return hata('Dosya boş.'); if (veri.length > ETIKET_SINIR) return hata('Dosya en çok 3 MB olabilir.', 413);
  const bas = (...x) => x.every((c, i) => veri[i] === c);
  const dogru = tur === 'pdf' ? bas(0x25, 0x50, 0x44, 0x46) : tur === 'png' ? bas(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a) : bas(0xff, 0xd8, 0xff);
  if (!dogru) return hata('Dosya içeriği türüyle uyuşmuyor.', 415);
  let ad = ''; try { ad = decodeURIComponent(req.headers.get('X-Dosya-Ad') || ''); } catch (e) { ad = ''; }
  ad = temiz(ad, 120).replace(/[\\/"]/g, '_') || 'etiket.' + tur;
  const id = yeniId(), m = { bid: b.id, ad, tur, boyut: veri.length, t: Date.now() };
  let ikili = ''; for (let i = 0; i < veri.length; i += 0x8000) ikili += String.fromCharCode(...veri.subarray(i, i + 0x8000));
  await env.BAYI.put('etiket:' + id, JSON.stringify({ ...m, sid: null, b64: btoa(ikili) }), { expirationTtl: 7 * 86400, metadata: m });
  await hareketYaz(env, kimB(b), 'Kargo etiketi yükledi (' + ad + ')', { tip: 'etiket', id });
  return json({ id, ad, tur, boyut: veri.length });
}
function etiketVer(e, onizle = false) {
  const T = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg' }, satir = onizle && e.tur !== 'pdf';
  const ad = String(e.ad || 'etiket').replace(/[^\w.\-]+/g, '_');
  return new Response(Uint8Array.from(atob(e.b64 || ''), (c) => c.charCodeAt(0)), { headers: { 'Content-Type': T[e.tur] || 'application/octet-stream', 'Content-Disposition': (satir ? 'inline' : 'attachment') + '; filename="' + ad + '"; filename*=UTF-8\'\'' + encodeURIComponent(e.ad || 'etiket'), 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; img-src 'self'; sandbox", 'Referrer-Policy': 'no-referrer' } });
}

// ================================================ TEDARİKÇİ ALT SİPARİŞLERİ ================================================
// Onaylanan ya da ödemesi alınan siparişte, tedarikçisi tanımlı ürünlerin satırları tedarikçi başına bir alt siparişe ayrılır (bir kez).
async function altSiparisler(env, x, kim, U0 = null) {
  if (x.tedarikci && x.tedarikci.length) return;
  const U = U0 || (await urunlerOku(env)), byId = new Map(U.map((u) => [u.id, u])), G = new Map();
  for (const k of x.kalemler) {
    const u = byId.get(k.urun_id); if (!u || !u.tedarikci_id) continue;
    const v = (u.varyantlar || []).find((w) => w.sku === k.sku) || {}, alis = yuv(+v.alis || 0), kdv = +(v.alis_kdv ?? u.kdv ?? 20);
    if (!G.has(u.tedarikci_id)) G.set(u.tedarikci_id, []);
    G.get(u.tedarikci_id).push({ urun: k.ad, secenek: k.varyant || '', sku: k.sku, adet: k.adet, alis_birim: alis, alis_toplam: yuv(alis * k.adet), kdv });
  }
  if (!G.size) return;
  const b = await bayiOku(env, x.bid), te = x.teslimat || { tip: 'bayi' };
  const gonder = te.tip === 'musteri' ? { tip: 'musteri', alici: { ...te.musteri } } : te.tip === 'etiket' ? { tip: 'etiket', etiketler: te.etiketler || [], kargo_firma: te.kargo_firma || '', takip_no: te.takip_no || '', not: te.not || '' } : { tip: 'bayi', firma: x.firma, alici: x.adres ? { ...x.adres, ad: x.adres.ad || (b && b.yetkili) || x.firma } : null };
  x.tedarikci = []; let n = 0;
  for (const [tid, satirlar] of G) {
    const t = await tedarikciOku(env, tid);
    const ts = { id: 'TS-' + x.no + '-' + ++n, siparis_no: x.no, sid: x.id, tedarikci_id: tid, tedarikci_ad: t ? t.ad : '', t: Date.now(), satirlar, toplam_alis: yuv(satirlar.reduce((a, k) => a + k.alis_toplam, 0)),
      toplam_alis_kdvli: yuv(satirlar.reduce((a, k) => a + k.alis_toplam * (1 + k.kdv / 100), 0)), teslimat: gonder, durum: 'yeni', kargo: null, notlar: [], gecmis: [{ t: Date.now(), olay: 'Alt sipariş oluşturuldu', kim: kim.ad }] };
    await tsiparisYaz(env, ts); x.tedarikci.push(ts.id);
    x.gecmis.push({ t: Date.now(), olay: 'Tedarikçiye iletildi: ' + (t ? t.ad : tid) + ' (' + satirlar.length + ' kalem)', kim: kim.ad });
    await hareketYaz(env, kim, 'Tedarikçi alt siparişi açıldı ' + ts.id, { tip: 'tsiparis', id: ts.id, no: x.no }, { tedarikci: tid });
  }
}
const tedSkular = async (env, x) => { const S = new Set(); for (const id of x.tedarikci || []) { const t = await tsiparisOku(env, id); if (t && t.durum !== 'iptal') for (const k of t.satirlar) S.add(k.sku); } return S; };
// Ana sipariş durumu: kendi satırlarımız ve tüm (iptal olmayan) alt siparişler gönderilince "Kargoda"; hepsi teslimse "Teslim edildi"
async function anaDurumEsitle(env, x, kim, guncel = null) {
  if (!['hazirlaniyor', 'kargoda'].includes(x.durum)) return;
  const T = (await Promise.all((x.tedarikci || []).map((id) => (guncel && guncel.id === id ? guncel : tsiparisOku(env, id))))).filter((t) => t && t.durum !== 'iptal');
  const tsku = new Set(T.flatMap((t) => t.satirlar.map((k) => k.sku))), gid = {};
  for (const sv of x.sevkiyatlar || []) if (!sv.tedarikci_id) for (const k of sv.kalemler || []) gid[k.sku] = (gid[k.sku] || 0) + k.adet;
  const kendi = x.kalemler.filter((k) => !tsku.has(k.sku)), kendiTamam = kendi.every((k) => (gid[k.sku] || 0) >= k.adet);
  const tedGitti = T.every((t) => ['kargoda', 'teslim'].includes(t.durum)), tedTeslim = T.every((t) => t.durum === 'teslim');
  if (x.durum === 'hazirlaniyor' && kendiTamam && tedGitti && (kendi.length || T.length)) { x.durum = 'kargoda'; x.gecmis.push({ t: Date.now(), olay: 'Tüm ürünler gönderildi, sipariş kargoda', kim: kim.ad }); }
  if (x.durum === 'kargoda' && !kendi.length && T.length && tedTeslim) { x.durum = 'teslim'; x.gecmis.push({ t: Date.now(), olay: 'Teslim edildi (tedarikçi)', kim: kim.ad }); }
}
// Alt sipariş işlemi (tedarikçi ya da yönetici)
async function tsIslem(env, ts, v, kim, yonetici) {
  const simdi = Date.now(), g = (olay) => ts.gecmis.push({ t: simdi, olay, kim: kim.ad }), is = v.islem;
  if (ts.durum === 'iptal' && !yonetici) return 'Bu alt sipariş iptal edildi.';
  if (is === 'hazirlaniyor') { if (!['yeni', 'sorun', 'hazirlaniyor'].includes(ts.durum)) return 'Alt sipariş zaten gönderildi.'; ts.durum = 'hazirlaniyor'; g('Hazırlanıyor'); }
  else if (is === 'kargo') {
    if (['teslim', 'iptal'].includes(ts.durum)) return 'Bu alt sipariş kapandı.';
    const firma = temiz(v.firma, 60), takip = temiz(v.takip_no, 60); if (!firma) return 'Kargo firmasını yazın.';
    const ilk = ts.durum !== 'kargoda'; ts.kargo = { firma, takip_no: takip, t: simdi }; ts.durum = 'kargoda'; g((ilk ? 'Kargoya verildi' : 'Kargo bilgisi güncellendi') + ' (' + firma + (takip ? ', ' + takip : '') + ')');
    const x = await siparisOku(env, ts.sid);
    if (x) {
      x.sevkiyatlar = (x.sevkiyatlar || []).filter((sv) => sv.ts_id !== ts.id);
      x.sevkiyatlar.push({ id: yeniId(), t: simdi, firma, takip, not: '', kalemler: ts.satirlar.map((k) => ({ sku: k.sku, adet: k.adet })), kim: kim.ad, tedarikci_id: ts.tedarikci_id, ts_id: ts.id });
      x.kargo = { firma, takip }; x.gecmis.push({ t: simdi, olay: 'Tedarikçi gönderdi: ' + ts.id + ' (' + firma + (takip ? ', ' + takip : '') + ')', kim: kim.ad });
      await anaDurumEsitle(env, x, kim, ts); await siparisYaz(env, x);
    }
    // Tedarikçiye borç (KDV dahil alış) gönderimde bir kez yazılır
    const H = await tcariOku(env, ts.tedarikci_id); if (!H.some((h) => h.ref === ts.id && h.borc > 0)) await tcariEkle(env, ts.tedarikci_id, { tur: 'gonderim', borc: ts.toplam_alis_kdvli, aciklama: 'Alt sipariş ' + ts.id, ref: ts.id });
  }
  else if (is === 'teslim') { if (ts.durum !== 'kargoda') return 'Önce kargo bilgisini girin.'; ts.durum = 'teslim'; g('Teslim edildi'); const x = await siparisOku(env, ts.sid); if (x) { await anaDurumEsitle(env, x, kim, ts); await siparisYaz(env, x); } }
  else if (is === 'not') { const m = temiz(v.metin, 600); if (!m) return 'Not yazın.'; ts.notlar = [...(ts.notlar || []), { t: simdi, metin: m, kim: kim.ad, tip: kim.tip }].slice(-50); g('Not: ' + m); }
  else if (is === 'sorun') { const m = temiz(v.metin, 600); if (!m) return 'Sorunu kısaca yazın.'; if (['teslim', 'iptal'].includes(ts.durum)) return 'Bu alt sipariş kapandı.'; ts.durum = 'sorun'; ts.sorun = { t: simdi, metin: m }; g('Sorun bildirildi: ' + m); await kayitEkle(env, 'uyari-kayit', { t: simdi, tur: 'sorun', no: ts.siparis_no, ts: ts.id, metin: ts.id + ': ' + m }); }
  else if (is === 'iptal' && yonetici) {
    if (ts.durum === 'iptal') return 'Zaten iptal.'; ts.durum = 'iptal'; g('İptal edildi' + (temiz(v.metin, 200) ? ': ' + temiz(v.metin, 200) : ''));
    const H = await tcariOku(env, ts.tedarikci_id), borc = H.filter((h) => h.ref === ts.id).reduce((a, h) => a + (+h.borc || 0) - (+h.alacak || 0), 0);
    if (borc > 0.004) await tcariEkle(env, ts.tedarikci_id, { tur: 'iptal', alacak: yuv(borc), aciklama: 'Alt sipariş ' + ts.id + ' iptali', ref: ts.id });
    const x = await siparisOku(env, ts.sid); if (x) { x.gecmis.push({ t: simdi, olay: 'Tedarikçi alt siparişi iptal edildi: ' + ts.id, kim: kim.ad }); await anaDurumEsitle(env, x, kim, ts); await siparisYaz(env, x); }
  }
  else if (is === 'durum' && yonetici && TSDURUM[v.durum] && !['kargoda', 'iptal'].includes(v.durum)) { ts.durum = v.durum; g('Durum değiştirildi: ' + TSDURUM[v.durum]); if (v.durum === 'teslim') { const x = await siparisOku(env, ts.sid); if (x) { await anaDurumEsitle(env, x, kim, ts); await siparisYaz(env, x); } } }
  else if (is === 'devret' && yonetici) {
    const yeni = await tedarikciOku(env, v.tedarikci_id); if (!yeni) return 'Tedarikçi bulunamadı.'; if (yeni.id === ts.tedarikci_id) return 'Alt sipariş zaten bu tedarikçide.';
    if (['kargoda', 'teslim'].includes(ts.durum)) return 'Gönderilmiş alt sipariş devredilemez.';
    const eski = ts.tedarikci_ad; ts.tedarikci_id = yeni.id; ts.tedarikci_ad = yeni.ad; ts.durum = 'yeni'; g('Tedarikçi değişti: ' + eski + ' → ' + yeni.ad);
  }
  else return 'Bilinmeyen işlem.';
  await tsiparisYaz(env, ts);
  await hareketYaz(env, kim, 'Alt sipariş ' + ts.id + ': ' + ({ hazirlaniyor: 'hazırlanıyor', kargo: 'kargoya verildi', teslim: 'teslim edildi', not: 'not eklendi', sorun: 'sorun bildirildi', iptal: 'iptal edildi', durum: 'durum değişti', devret: 'tedarikçi değişti' })[is], { tip: 'tsiparis', id: ts.id, no: ts.siparis_no }, is === 'devret' ? { tedarikci: ts.tedarikci_id } : null);
  return null;
}
// Tedarikçiye gösterilen alt sipariş: yalnız kendi satırları, alış tutarları ve gönderim bilgisi (bayi fiyatı, iskonto, satış tutarı yok)
function tsDisa(ts, tam) {
  const te = ts.teslimat || {};
  const r = { id: ts.id, siparis_no: ts.siparis_no, t: ts.t, durum: ts.durum, durum_ad: TSDURUM[ts.durum], satirlar: ts.satirlar, toplam_alis: ts.toplam_alis, toplam_alis_kdvli: ts.toplam_alis_kdvli, kargo: ts.kargo || null,
    adet: ts.satirlar.reduce((a, k) => a + k.adet, 0), teslimat: { tip: te.tip, ...(te.tip === 'bayi' ? { firma: te.firma, alici: te.alici } : te.tip === 'musteri' ? { alici: te.alici } : { etiketler: te.etiketler, kargo_firma: te.kargo_firma, takip_no: te.takip_no, not: te.not }) } };
  if (tam) { r.gecmis = (ts.gecmis || []).map((g) => ({ t: g.t, olay: g.olay })); r.notlar = (ts.notlar || []).map((n) => ({ t: n.t, metin: n.metin, kim: n.tip === 'tedarikci' ? 'Siz' : 'HasTürk' })); r.sorun = ts.sorun || null; }
  return r;
}
const tozet = (H) => { let borc = 0, alacak = 0; for (const x of H) { borc += +x.borc || 0; alacak += +x.alacak || 0; } return { borc: yuv(borc), odenen: yuv(alacak), bakiye: yuv(borc - alacak) }; };

// ================================================ TEDARİKÇİ API (/api/t/*) ================================================
async function tedarikciApi(req, env, p, m, u) {
  if (p === '/giris' && m === 'POST') {
    if (await hizSiniri(env, req, 'tgiris', 20)) return hata('Çok fazla deneme. Biraz sonra tekrar deneyin.', 429);
    const v = await govdeOku(req), e = ep(v.eposta), ip = istemciIp(req);
    if (await girisKilitli(env, 't:' + e, ip)) return hata('Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.', 429);
    const id = e && (await env.BAYI.get('tedarikci-eposta:' + e)), t = id && (await tedarikciOku(env, id));
    if (!t || t.aktif === false || !(await sifreDogru(String(v.sifre || ''), t.sifre))) { if (!t) await sifreDogru('x', null); await girisHatali(env, 't:' + e, ip); return hata('E-posta ya da şifre hatalı.', 401); }
    await girisTemizle(env, 't:' + e); t.son_giris = Date.now(); await tedarikciYaz(env, t);
    const o = await oturumAc(env, 't', t, req); await hareketYaz(env, kimT(t), 'Tedarikçi girişi', { tip: 'tedarikci', id: t.id });
    return json({ ok: true, csrf: o.csrf }, 200, { 'Set-Cookie': cerezYaz('t', o.tok) });
  }
  const s = await oturumOku(env, req, 't');
  if (!s) return hata('Oturum açın.', 401);
  if (!csrfGecerli(req, s)) return hata('Güvenlik doğrulaması başarısız; sayfayı yenileyin.', 403);
  if (await hizSiniri(env, req, 'tapi', 240)) return hata('Çok fazla istek.', 429);
  const t = s.kul, kim = kimT(t); let r;
  const benim = async () => ((await env.BAYI.get('tsiparis-liste', 'json')) || []).filter((x) => x.tedarikci_id === t.id);
  if (p === '/cikis' && m === 'POST') { await oturumKapat(env, req, 't'); return json({ ok: true }, 200, { 'Set-Cookie': cerezYaz('t', '', 0) }); }
  if (p === '/ben' && m === 'GET') { const a = await ayarOku(env); return json({ tedarikci: { id: t.id, ad: t.ad, yetkili: t.yetkili || '', eposta: t.eposta, tel: t.tel || '', il: t.il || '', ilce: t.ilce || '', mahalle: t.mahalle || '', adres: t.adres || '' }, csrf: s.oturum.csrf, ayar: { firma: a.firma, telefon: a.telefon, eposta: a.eposta } }); }
  if (p === '/ozet' && m === 'GET') {
    const L = await benim(), H = await tcariOku(env, t.id), oz = tozet(H), ay = trGun(Date.now()).slice(0, 7), sayilar = {};
    for (const k of Object.keys(TSDURUM)) sayilar[k] = L.filter((x) => x.durum === k).length;
    const ayBorc = H.filter((h) => +h.borc > 0 && trGun(h.t).slice(0, 7) === ay).reduce((a, h) => a + h.borc, 0);
    return json({ sayilar, bu_ay_odenecek: yuv(ayBorc), toplam_odenecek: Math.max(0, oz.bakiye), odenen: oz.odenen, hareketler: H.slice().sort((a, b) => b.t - a.t).slice(0, 50).map((h) => ({ t: h.t, tur: h.tur, aciklama: h.aciklama, borc: +h.borc || 0, alacak: +h.alacak || 0 })) });
  }
  if (p === '/siparisler' && m === 'GET') {
    const d = u.searchParams.get('durum'), q = String(u.searchParams.get('q') || '').toUpperCase().trim(), sayfa = Math.max(1, Math.floor(+u.searchParams.get('sayfa') || 1));
    let L = await benim(); if (d && TSDURUM[d]) L = L.filter((x) => x.durum === d); if (q) L = L.filter((x) => (x.id + ' ' + x.siparis_no).toUpperCase().includes(q));
    const top = L.length, dilim = L.slice((sayfa - 1) * 50, sayfa * 50), T = (await Promise.all(dilim.map((x) => tsiparisOku(env, x.id)))).filter(Boolean);
    return json({ siparisler: T.map((x) => tsDisa(x, false)), toplam: top, sayfa, sayfa_sayisi: Math.max(1, Math.ceil(top / 50)) });
  }
  if ((r = p.match(/^\/siparis\/(TS-[A-Za-z0-9-]{4,40})$/)) && m === 'GET') { const x = await tsiparisOku(env, r[1]); if (!x || x.tedarikci_id !== t.id) return hata('Sipariş bulunamadı.', 404); return json({ siparis: tsDisa(x, true) }); }
  if ((r = p.match(/^\/siparis\/(TS-[A-Za-z0-9-]{4,40})\/islem$/)) && m === 'POST') {
    const x = await tsiparisOku(env, r[1]); if (!x || x.tedarikci_id !== t.id) return hata('Sipariş bulunamadı.', 404);
    const v = await govdeOku(req, 8000); if (!['hazirlaniyor', 'kargo', 'teslim', 'not', 'sorun'].includes(v.islem)) return hata('Bilinmeyen işlem.');
    const e = await tsIslem(env, x, v, kim, false); if (e) return hata(e);
    return json({ ok: true, siparis: tsDisa(x, true) });
  }
  if ((r = p.match(/^\/etiket\/([0-9a-z]{9,20})$/)) && m === 'GET') {
    const L = await benim(); let izin = false;
    for (const o of L) { const x = await tsiparisOku(env, o.id); if (x && x.teslimat && (x.teslimat.etiketler || []).some((e) => e.id === r[1])) { izin = true; break; } }
    const e = izin && (await env.BAYI.get('etiket:' + r[1], 'json')); if (!e) return hata('Etiket bulunamadı.', 404);
    return etiketVer(e);
  }
  if (p === '/sifre' && m === 'POST') {
    const v = await govdeOku(req);
    if (!(await sifreDogru(String(v.eski || ''), t.sifre))) return hata('Mevcut şifre hatalı.');
    const k = sifreKurali(v.yeni); if (k) return hata(k);
    t.sifre = await sifreOzet(String(v.yeni)); t.oturum_surum = (t.oturum_surum || 0) + 1; await tedarikciYaz(env, t);
    await hareketYaz(env, kim, 'Şifresini değiştirdi', { tip: 'tedarikci', id: t.id });
    const o = await oturumAc(env, 't', t, req); return json({ ok: true, csrf: o.csrf }, 200, { 'Set-Cookie': cerezYaz('t', o.tok) });
  }
  return hata('Bulunamadı.', 404);
}

// ================================================ YARDIMCILAR ================================================
async function basvurularOku(env) {
  const L = []; let c; do { const x = await env.BAYI.list({ prefix: 'basvuru:', cursor: c }); const P = await Promise.all(x.keys.map((k) => env.BAYI.get(k.name, 'json'))); for (const v of P) if (v) L.push(v); c = x.list_complete ? null : x.cursor; } while (c);
  return L.sort((a, b) => b.t - a.t);
}
// Yönetimde bayi satırı: hesap, cari özet, limit doluluğu, yaşlandırma, ödeme davranışı
function bayiRisk(b, oz, H, G, simdi = Date.now()) {
  const d = bayiDisa(b, oz), h = hesapAl(b), oa = odemeAnaliz(H), g = (G || []).find((x) => x.id === b.grup);
  return { ...d, grup_ad: g ? g.ad : '', grup_iskonto: g ? +g.iskonto || 0 : null, yaslandirma: yaslandirma(oz, simdi), son_odeme: oa.son_odeme, ort_odeme_gun: oa.ort_odeme_gun,
    doluluk: h.tip === 'limitli' && h.limit > 0 ? Math.round((Math.max(0, oz.bakiye) / h.limit) * 1000) / 10 : null };
}
const tedDisa = (t) => ({ id: t.id, ad: t.ad, yetkili: t.yetkili || '', eposta: t.eposta || '', tel: t.tel || '', vergi_no: t.vergi_no || '', il: t.il || '', ilce: t.ilce || '', mahalle: t.mahalle || '', posta_kodu: t.posta_kodu || '', adres: t.adres || '', notlar: t.notlar || '', aktif: t.aktif !== false, son_giris: t.son_giris || null, t: t.t || null });
function riskUyari(b, oz) {
  const h = hesapAl(b), k = kullanilabilir(b, oz), L = [];
  if (b.aktif === false) L.push('Bayi pasif');
  if (oz.vadesi_gecen > 0) L.push('Vadesi geçen ' + tl(oz.vadesi_gecen) + (oz.gecikme_gun ? ' (' + oz.gecikme_gun + ' gün)' : ''));
  if (h.tip === 'limitli' && oz.bakiye > h.limit + 0.004) L.push('Limit aşıldı: bakiye ' + tl(oz.bakiye) + ' / limit ' + tl(h.limit));
  else if (h.tip === 'limitli' && k != null && h.limit > 0 && k / h.limit < 0.1) L.push('Limitin %90’ı dolu');
  return L;
}
const oranlar = (o) => { const r = {}; for (const [k, x] of Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 100)) if (x !== '' && x != null && temiz(k, 60)) r[temiz(k, 60)] = sayi(x, 0, 100); return r; };
const netFiyatlar = (o) => { const r = {}; for (const [k, x] of Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 2000)) if (+x > 0 && temiz(k, 60)) r[temiz(k, 60)] = yuv(sayi(x, 0)); return r; };
function kuralTemiz(k) {
  return { koli: Math.floor(sayi(k.koli, 0, 100000)), sadece_koli: !!k.sadece_koli, min: Math.floor(sayi(k.min, 1, 100000)) || 1, adim: Math.floor(sayi(k.adim, 1, 100000)) || 1,
    kademe: (Array.isArray(k.kademe) ? k.kademe : []).slice(0, 8).map((t) => ({ min: Math.floor(sayi(t.min, 2, 1e6)), iskonto: sayi(t.iskonto, 0, 100) })).filter((t) => t.min > 1 && t.iskonto > 0).sort((a, b) => a.min - b.min) };
}
// Çok satırlı metin: satır sonları korunur, diğer kontrol karakterleri ve açılı ayraçlar atılır
const metin = (x, n) => String(x == null ? '' : x).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, '').trim().slice(0, n);
const slugYap = (s) => String(s).toLocaleLowerCase('tr').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c').normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'urun';

// ================================================ ÖDEME HATIRLATMASI ================================================
const VARSAYILAN_METIN = {
  gecikmis: '{firma}: Sayın {bayi}, cari hesabınızda vadesi geçmiş {tutar} borç bulunmaktadır. Ödemeniz için teşekkür ederiz. Bilgi: {telefon}',
  yaklasan: '{firma}: Sayın {bayi}, {vade} vadeli {tutar} ödemeniz yaklaşıyor. Bilgi: {telefon}',
};
function hatirlatmaMetni(a, b, h) {
  const s = (h.tur === 'gecikmis' ? a.hatirlatma.sablon_gecikmis : a.hatirlatma.sablon_yaklasan) || VARSAYILAN_METIN[h.tur];
  const v = { firma: a.firma, bayi: b.firma, tutar: tl(h.tutar) + ' (KDV dahil)', vade: h.vade ? new Date(h.vade + 3 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('.') : '', telefon: a.telefon || '' };
  return s.replace(/\{(\w+)\}/g, (_, k) => (v[k] != null ? v[k] : '')).replace(/\s*Bilgi:\s*$/, '').trim(); // telefon girilmemişse boş "Bilgi:" kalmasın
}
async function smsGonder(env, a, tel, metin) {
  const n = telNo(tel); if (!a.sms.kullanici || !a.sms.sifre || !a.sms.baslik) return { ok: false, hata: 'SMS ayarı yapılmamış' };
  if (!n) return { ok: false, hata: 'Bayinin cep telefonu yok' };
  try {
    const sifre = await sifreCoz(env, a.sms.sifre);
    const r = await fetch('https://api.netgsm.com.tr/sms/rest/v2/send', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + btoa(unescape(encodeURIComponent(a.sms.kullanici + ':' + sifre))) }, body: JSON.stringify({ msgheader: a.sms.baslik, encoding: 'TR', iysfilter: '0', messages: [{ msg: String(metin).slice(0, 900), no: n }] }) });
    const d = await r.json().catch(() => ({})); return String(d.code) === '00' ? { ok: true } : { ok: false, hata: 'NetGSM: ' + (d.description || 'kod ' + d.code) };
  } catch (e) { return { ok: false, hata: 'NetGSM’e ulaşılamadı' }; }
}
// Günlük tur (zamanlanmış) ya da panelden tek bayi için elle gönderim. Bayi sitesinde de uyarı şeridi görünür (her zaman).
export async function hatirlatmaTuru(env, { bid = null, zorla = false, kim = 'Sistem' } = {}) {
  const a = await ayarOku(env); if (!a.hatirlatma.acik && !zorla) return { ok: true, gonderilen: 0, not: 'Hatırlatma kapalı' };
  const B = bid ? [await bayiOku(env, bid)].filter(Boolean) : await bayiler(env); let n = 0; const sonuc = [];
  for (const b of B) {
    if (b.aktif === false) continue;
    const oz = cariOzet(await cariOku(env, b.id)), sk = 'hatirlatma:son:' + b.id, son = (await env.BAYI.get(sk, 'json')) || {};
    let h = hatirlatmaAdayi(b, oz, zorla ? {} : son, a.hatirlatma);
    if (!h) continue;
    const metin = hatirlatmaMetni(a, b, h), g = a.hatirlatma.sms || zorla ? await smsGonder(env, a, b.tel, metin) : { ok: false, hata: 'SMS kapalı' };
    const yeni = { ...son }; if (h.tur === 'gecikmis') yeni.gecikmis = Date.now(); else yeni.yaklasan_vade = h.vade;
    if (g.ok || !zorla) await env.BAYI.put(sk, JSON.stringify(yeni)); // ayarsızken de işaretlenir: her gün aynı kayıt birikmesin
    await kayitEkle(env, 'hatirlatma-kayit', { t: Date.now(), bid: b.id, firma: b.firma, tur: h.tur, tutar: h.tutar, kanal: 'SMS', sonuc: g.ok ? 'Gönderildi' : g.hata, kim });
    sonuc.push({ firma: b.firma, ...g }); if (g.ok) n++;
  }
  return { ok: true, gonderilen: n, sonuc };
}
