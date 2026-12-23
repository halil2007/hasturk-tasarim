// HasTürk Bayi — bayilerin sipariş verdiği B2B sistemi (ayrı worker).
// Bağlama: env.BAYI (KV). Dışarıdan sır gerekmez: ilk yönetici /yonetim adresinden kurulur; SMS ve banka bilgileri panelden girilir.
// Bayi tarafı: / (giriş, katalog, hızlı sipariş, sepet, siparişler, cari ekstre, hesabım). Yönetim: /yonetim.
import { json, hata, html, temiz, epostaMi, telNo, yuvarla, istemciIp, yeniId, trGun, GUVENLIK_BASLIKLARI, nonce } from './yardimci.js';
import { sifreOzet, sifreDogru, sifreKurali, oturumAc, oturumOku, oturumKapat, cerezYaz, csrfGecerli, girisKilitli, girisHatali, girisTemizle, hizSiniri, sifrele, sifreCoz } from './guvenlik.js';
import { urunDisa, sepetHesap, kuralAl, yuv } from './fiyat.js';
import { cariOzet, kullanilabilir, yontemler, hesapAl, hatirlatmaAdayi, HESAP_AD } from './cari.js';
import { ayarOku, urunlerOku, urunlerYaz, ep, bayiOku, bayiYaz, bayiler, cariOku, cariEkle, siparisOku, siparisYaz, siparisNo, kayitEkle } from './veri.js';
import { STATIK } from './statik.gen.js';

const GUN = 86400000;
const govdeOku = async (req, sinir = 200000) => { const t = await req.text(); if (t.length > sinir) throw new Error('İstek çok büyük'); try { return JSON.parse(t || '{}'); } catch (e) { return {}; } };
const sayi = (x, en = 0, cok = 1e9) => Math.min(cok, Math.max(en, +String(x ?? '').replace(',', '.') || 0));
const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';

export const DURUM = { odeme_bekliyor: 'Ödeme bekleniyor', onay_bekliyor: 'Onay bekliyor', hazirlaniyor: 'Hazırlanıyor', kargoda: 'Kargoda', teslim: 'Teslim edildi', iptal: 'İptal edildi' };
const YONTEM = { cari: 'Açık hesap (cari)', havale: 'Havale / EFT', kart: 'Kredi kartı (ödeme linki)' };

// Bayiye dönülen hesap bilgisi (şifre özeti, oturum sürümü vb. dışarı çıkmaz)
function bayiDisa(b, oz) {
  const h = hesapAl(b);
  return { id: b.id, firma: b.firma, yetkili: b.yetkili || '', eposta: b.eposta || '', tel: b.tel || '', vergi_dairesi: b.vergi_dairesi || '', vergi_no: b.vergi_no || '', il: b.il || '', ilce: b.ilce || '',
    adresler: b.adresler || [], iskonto: +b.iskonto || 0, marka_iskonto: b.marka_iskonto || {}, hesap: { ...h, ad: HESAP_AD[h.tip] },
    cari: oz ? { bakiye: oz.bakiye, vadesi_gecen: oz.vadesi_gecen, gecikme_gun: oz.gecikme_gun, yaklasan: oz.yaklasan, yaklasan_vade: oz.yaklasan_vade, kullanilabilir: kullanilabilir(b, oz) } : null };
}
const yoneticiDisa = (k) => ({ id: k.id, ad: k.ad, eposta: k.eposta, rol: k.rol || 'yonetici' });

function sayfa(baslik, betik, n) {
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${baslik}</title><link rel="icon" href="/s/ikon.svg"><link rel="stylesheet" href="/s/stil.css?v=${STATIK_SURUM}"></head><body><div id="app"><div class="yukle">Yükleniyor…</div></div><script nonce="${n}" src="/s/${betik}?v=${STATIK_SURUM}"></script></body></html>`;
}
const STATIK_SURUM = Object.keys(STATIK).map((k) => STATIK[k].b.length).reduce((a, b) => a + b, 0).toString(36);
const csp = (n) => ["default-src 'self'", "img-src 'self' data: https://cdn.myikas.com", "style-src 'self' 'unsafe-inline'", `script-src 'self' 'nonce-${n}'`, "connect-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "object-src 'none'", "form-action 'self'"].join('; ');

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
  if (p === '/favicon.ico') return Response.redirect(u.origin + '/s/ikon.svg', 301);
  if ((p === '/' || p === '/yonetim') && m === 'GET') { const n = nonce(); return html(sayfa(p === '/' ? 'HasTürk Bayi' : 'HasTürk Bayi · Yönetim', p === '/' ? 'bayi.js' : 'yonetim.js', n), 200, { 'Content-Security-Policy': csp(n) }); }
  if (p.startsWith('/api/y/')) return yonetimApi(req, env, p.slice(6), m, u);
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
    const x = { id: yeniId(), t: Date.now(), firma: temiz(v.firma, 140), yetkili: temiz(v.yetkili, 100), tel: telNo(v.tel), eposta: ep(v.eposta), il: temiz(v.il, 40), vergi_no: temiz(v.vergi_no, 20).replace(/\D/g, ''), not: temiz(v.not, 600), durum: 'yeni', ip: istemciIp(req) };
    if (!x.firma || !x.yetkili) return hata('Firma ve yetkili adı gerekli.');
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
  const b = s.kul;

  if (p === '/cikis' && m === 'POST') { await oturumKapat(env, req, 'b'); return json({ ok: true }, 200, { 'Set-Cookie': cerezYaz('b', '', 0) }); }
  if (p === '/ben' && m === 'GET') {
    const [oz, a] = await Promise.all([cariOku(env, b.id).then((H) => cariOzet(H)), ayarOku(env)]);
    return json({ bayi: bayiDisa(b, oz), csrf: s.oturum.csrf, ayar: { firma: a.firma, telefon: a.telefon, eposta: a.eposta, duyuru: a.duyuru, min_siparis: +a.min_siparis || 0, kargo: a.kargo, havale: a.havale } });
  }
  if (p === '/katalog' && m === 'GET') {
    const U = (await urunlerOku(env)).filter((x) => x.aktif !== false);
    return json({ urunler: U.map((x) => urunDisa(x, b)).filter((x) => x.varyantlar.length) }, 200, { 'Cache-Control': 'private, no-store' });
  }
  if (p === '/sepet' && m === 'POST') {
    const v = await govdeOku(req), [U, a, H] = await Promise.all([urunlerOku(env), ayarOku(env), cariOku(env, b.id)]);
    const S = sepetHesap(U, b, (v.satirlar || []).slice(0, 300), a), oz = cariOzet(H);
    return json({ ...S, yontemler: yontemler(b, oz, S.genel, a), cari: bayiDisa(b, oz).cari });
  }
  if (p === '/siparis' && m === 'POST') return siparisVer(req, env, b);
  if (p === '/siparisler' && m === 'GET') {
    const ids = ((await env.BAYI.get('bayi-siparis:' + b.id, 'json')) || []).slice(0, 200);
    const L = (await Promise.all(ids.map((id) => siparisOku(env, id)))).filter(Boolean);
    return json({ siparisler: L.map((x) => ({ id: x.id, no: x.no, t: x.t, durum: x.durum, durum_ad: DURUM[x.durum], yontem: YONTEM[x.yontem], genel: x.toplam.genel, adet: x.toplam.adet, kalem: x.kalemler.length })) });
  }
  let r;
  if ((r = p.match(/^\/siparis\/([0-9a-z]{9,20})$/)) && m === 'GET') {
    const x = await siparisOku(env, r[1]); if (!x || x.bid !== b.id) return hata('Sipariş bulunamadı.', 404);
    return json({ siparis: siparisDisa(x, false), havale: (await ayarOku(env)).havale });
  }
  if (p === '/cari' && m === 'GET') {
    const H = (await cariOku(env, b.id)).sort((x, y) => x.t - y.t), oz = cariOzet(H); let bak = 0;
    const satir = H.map((x) => { bak = yuv(bak + (+x.borc || 0) - (+x.alacak || 0)); return { t: x.t, tur: x.tur, aciklama: x.aciklama, borc: +x.borc || 0, alacak: +x.alacak || 0, vade: x.vade, bakiye: bak, ref: x.ref }; });
    return json({ hareketler: satir.reverse(), ozet: bayiDisa(b, oz).cari, acik: oz.acik_kalemler.map((a) => ({ t: a.t, vade: a.vade, kalan: a.kalan, aciklama: a.aciklama })) });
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
    b.adresler = (Array.isArray(v.adresler) ? v.adresler : []).slice(0, 20).map((a) => ({ id: temiz(a.id, 20) || yeniId(), baslik: temiz(a.baslik, 60), ad: temiz(a.ad, 100), tel: telNo(a.tel) || '', il: temiz(a.il, 40), ilce: temiz(a.ilce, 60), adres: temiz(a.adres, 400) })).filter((a) => a.adres);
    await bayiYaz(env, b); return json({ ok: true, adresler: b.adresler });
  }
  return hata('Bulunamadı.', 404);
}

function siparisDisa(x, yonetim) {
  const r = { id: x.id, no: x.no, t: x.t, durum: x.durum, durum_ad: DURUM[x.durum], yontem: x.yontem, yontem_ad: YONTEM[x.yontem], kalemler: x.kalemler, toplam: x.toplam, adres: x.adres, not: x.not || '', kargo: x.kargo || null, gecmis: (x.gecmis || []).map((g) => ({ t: g.t, olay: g.olay, ...(yonetim ? { kim: g.kim } : {}) })), vade: x.vade || null };
  if (yonetim) { r.bid = x.bid; r.firma = x.firma; r.ic_not = x.ic_not || ''; r.odeme = x.odeme || null; }
  return r;
}

async function siparisVer(req, env, b) {
  const v = await govdeOku(req), [U, a, H] = await Promise.all([urunlerOku(env), ayarOku(env), cariOku(env, b.id)]);
  const S = sepetHesap(U, b, (v.satirlar || []).slice(0, 300), a), oz = cariOzet(H);
  if (!S.kalemler.length) return hata('Sepetiniz boş.');
  if (S.hatalar.length) return json({ hata: S.hatalar[0].hata, hatalar: S.hatalar }, 400);
  const Y = yontemler(b, oz, S.genel, a), y = Y.find((x) => x.id === v.yontem);
  if (!y) return hata('Ödeme yöntemi seçin.');
  if (!y.acik) return hata(y.not);
  // Fiyat değişikliği koruması: bayinin gördüğü tutar sunucunun hesabından farklıysa onay istenir
  if (v.beklenen != null && Math.abs(+v.beklenen - S.genel) > 0.01) return json({ hata: 'Fiyatlar güncellendi; sepeti kontrol edip yeniden onaylayın.', yeniden: true }, 409);
  const adr = (b.adresler || []).find((x) => x.id === v.adres) || (b.adresler || [])[0] || null;
  const h = hesapAl(b), simdi = Date.now();
  const x = {
    id: yeniId(), no: await siparisNo(env), bid: b.id, firma: b.firma, t: simdi, yontem: y.id,
    durum: y.id === 'cari' ? (a.cari_onay === 'otomatik' ? 'hazirlaniyor' : 'onay_bekliyor') : 'odeme_bekliyor',
    kalemler: S.kalemler.map(({ kural, sonraki, hata: _, ...k }) => k), toplam: { liste: S.liste, iskonto: S.iskonto, ara: S.ara, kdv: S.kdv, kargo: S.kargo, genel: S.genel, adet: S.adet },
    adres: adr, not: temiz(v.not, 600), vade: y.id === 'cari' ? simdi + h.vade_gun * GUN : null, odeme: y.id === 'cari' ? null : { durum: 'bekliyor' },
    gecmis: [{ t: simdi, olay: 'Sipariş verildi (' + YONTEM[y.id] + ')', kim: b.yetkili || b.firma }],
  };
  // Açık hesapta tutar sipariş anında cariye borç yazılır (limit ayrılır); iptalde ters kayıt atılır
  if (y.id === 'cari') await cariEkle(env, b.id, { tur: 'siparis', borc: S.genel, vade: x.vade, aciklama: 'Sipariş ' + x.no, ref: x.id });
  await siparisYaz(env, x, true);
  return json({ ok: true, id: x.id, no: x.no, durum: x.durum });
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
  const Y = s.kul, kim = Y.ad || Y.eposta;
  let r;

  if (p === '/cikis' && m === 'POST') { await oturumKapat(env, req, 'y'); return json({ ok: true }, 200, { 'Set-Cookie': cerezYaz('y', '', 0) }); }
  if (p === '/ben' && m === 'GET') return json({ yonetici: yoneticiDisa(Y), csrf: s.oturum.csrf });

  if (p === '/ozet' && m === 'GET') {
    const [B, L] = await Promise.all([bayiler(env), env.BAYI.get('siparis-liste', 'json')]);
    const S = L || [], bugun = trGun(Date.now());
    const caris = await Promise.all(B.map(async (b) => ({ b, oz: cariOzet(await cariOku(env, b.id)) })));
    const bas = await env.BAYI.list({ prefix: 'basvuru:' });
    return json({
      bayi: B.length, aktif_bayi: B.filter((b) => b.aktif !== false).length,
      bekleyen: S.filter((x) => x.durum === 'onay_bekliyor' || x.durum === 'odeme_bekliyor').length,
      bugun: S.filter((x) => trGun(x.t) === bugun && x.durum !== 'iptal').reduce((a, x) => a + x.genel, 0),
      ay: S.filter((x) => trGun(x.t).slice(0, 7) === bugun.slice(0, 7) && x.durum !== 'iptal').reduce((a, x) => a + x.genel, 0),
      alacak: yuv(caris.reduce((a, c) => a + Math.max(0, c.oz.bakiye), 0)), gecikmis: yuv(caris.reduce((a, c) => a + c.oz.vadesi_gecen, 0)),
      gecikenler: caris.filter((c) => c.oz.vadesi_gecen > 0).sort((a, b) => b.oz.vadesi_gecen - a.oz.vadesi_gecen).slice(0, 10).map((c) => ({ id: c.b.id, firma: c.b.firma, tutar: c.oz.vadesi_gecen, gun: c.oz.gecikme_gun })),
      son: S.slice(0, 10), basvuru: bas.keys.length,
    });
  }

  // ---- Bayiler ----
  if (p === '/bayiler' && m === 'GET') {
    const B = await bayiler(env);
    const R = await Promise.all(B.map(async (b) => { const oz = cariOzet(await cariOku(env, b.id)); return { ...bayiDisa(b, oz), aktif: b.aktif !== false, son_giris: b.son_giris || null, t: b.t }; }));
    return json({ bayiler: R });
  }
  if ((r = p.match(/^\/bayi\/([0-9a-z]{9,20})$/)) && m === 'GET') {
    const b = await bayiOku(env, r[1]); if (!b) return hata('Bayi bulunamadı.', 404);
    const H = (await cariOku(env, b.id)).sort((x, y) => x.t - y.t), oz = cariOzet(H); let bak = 0;
    const har = H.map((x) => { bak = yuv(bak + (+x.borc || 0) - (+x.alacak || 0)); return { ...x, bakiye: bak }; }).reverse();
    const ids = ((await env.BAYI.get('bayi-siparis:' + b.id, 'json')) || []).slice(0, 50), S = (await Promise.all(ids.map((id) => siparisOku(env, id)))).filter(Boolean);
    return json({ bayi: { ...bayiDisa(b, oz), aktif: b.aktif !== false, ozel_fiyat: b.ozel_fiyat || {}, ic_not: b.ic_not || '', son_giris: b.son_giris || null }, hareketler: har, acik: oz.acik_kalemler, siparisler: S.map((x) => ({ id: x.id, no: x.no, t: x.t, durum: x.durum, durum_ad: DURUM[x.durum], genel: x.toplam.genel })) });
  }
  if (p === '/bayi' && m === 'POST') {
    const v = await govdeOku(req), yeni = !v.id; let b = yeni ? { id: yeniId(), t: Date.now(), aktif: true } : await bayiOku(env, v.id);
    if (!b) return hata('Bayi bulunamadı.', 404);
    const e = ep(v.eposta); if (!epostaMi(e)) return hata('Geçerli bir e-posta girin (bayi bununla giriş yapar).');
    const var_ = await env.BAYI.get('bayi-eposta:' + e); if (var_ && var_ !== b.id) return hata('Bu e-postayla kayıtlı başka bir bayi var.');
    if (!temiz(v.firma, 140)) return hata('Firma adı gerekli.');
    const eskiE = b.eposta;
    Object.assign(b, { firma: temiz(v.firma, 140), yetkili: temiz(v.yetkili, 100), eposta: e, tel: telNo(v.tel) || '', vergi_dairesi: temiz(v.vergi_dairesi, 60), vergi_no: temiz(v.vergi_no, 20).replace(/\D/g, ''), il: temiz(v.il, 40), ilce: temiz(v.ilce, 60), ic_not: temiz(v.ic_not, 1000),
      iskonto: sayi(v.iskonto, 0, 100), aktif: v.aktif !== false });
    const mi = {}; for (const [k, x] of Object.entries(v.marka_iskonto || {})) if (x !== '' && x != null && temiz(k, 60)) mi[temiz(k, 60)] = sayi(x, 0, 100); b.marka_iskonto = mi;
    const of = {}; for (const [k, x] of Object.entries(v.ozel_fiyat || {})) if (+x > 0) of[temiz(k, 60)] = yuv(sayi(x, 0)); b.ozel_fiyat = of;
    const h = v.hesap || {}; b.hesap = { tip: HESAP_AD[h.tip] ? h.tip : 'pesin', limit: sayi(h.limit, 0), vade_gun: Math.floor(sayi(h.vade_gun, 0, 365)), vade_engel: h.vade_engel !== false };
    if (Array.isArray(v.adresler)) b.adresler = v.adresler.slice(0, 20).map((a) => ({ id: temiz(a.id, 20) || yeniId(), baslik: temiz(a.baslik, 60), ad: temiz(a.ad, 100), tel: telNo(a.tel) || '', il: temiz(a.il, 40), ilce: temiz(a.ilce, 60), adres: temiz(a.adres, 400) })).filter((a) => a.adres);
    if (v.sifre) { const k = sifreKurali(v.sifre); if (k) return hata(k); b.sifre = await sifreOzet(String(v.sifre)); b.oturum_surum = (b.oturum_surum || 0) + 1; }
    else if (yeni) return hata('Yeni bayi için ilk şifreyi belirleyin.');
    if (v.aktif === false) b.oturum_surum = (b.oturum_surum || 0) + 1;
    await bayiYaz(env, b); if (eskiE && ep(eskiE) !== e) await env.BAYI.delete('bayi-eposta:' + ep(eskiE));
    if (v.basvuru) { const x = await env.BAYI.get('basvuru:' + temiz(v.basvuru, 30), 'json'); if (x) { x.durum = 'bayi'; x.bid = b.id; await env.BAYI.put('basvuru:' + x.id, JSON.stringify(x)); } }
    return json({ ok: true, id: b.id });
  }
  if ((r = p.match(/^\/bayi\/([0-9a-z]{9,20})\/cari$/)) && m === 'POST') {
    const b = await bayiOku(env, r[1]); if (!b) return hata('Bayi bulunamadı.', 404);
    const v = await govdeOku(req), tur = ['odeme', 'iade', 'duzeltme', 'acilis', 'borc'].includes(v.tur) ? v.tur : null, tutar = yuv(sayi(v.tutar, 0));
    if (!tur) return hata('Hareket türü seçin.'); if (!(tutar > 0)) return hata('Tutar girin.');
    const borcMu = tur === 'borc' || tur === 'acilis' || (tur === 'duzeltme' && v.yon === 'borc');
    const vade = borcMu ? (v.vade ? Date.parse(v.vade + 'T23:59:59+03:00') || null : Date.now() + hesapAl(b).vade_gun * GUN) : null;
    const x = await cariEkle(env, b.id, { tur: tur === 'borc' ? 'duzeltme' : tur, borc: borcMu ? tutar : 0, alacak: borcMu ? 0 : tutar, vade, aciklama: temiz(v.aciklama, 200) || ({ odeme: 'Ödeme', iade: 'İade', duzeltme: 'Düzeltme', acilis: 'Açılış bakiyesi', borc: 'Borç kaydı' })[tur], kim });
    return json({ ok: true, hareket: x });
  }
  if ((r = p.match(/^\/bayi\/([0-9a-z]{9,20})\/hareket\/([0-9a-z]{9,20})$/)) && m === 'DELETE') {
    const H = await cariOku(env, r[1]), i = H.findIndex((x) => x.id === r[2]); if (i < 0) return hata('Hareket bulunamadı.', 404);
    if (H[i].tur === 'siparis') return hata('Sipariş borcu silinemez; siparişi iptal edin.');
    H.splice(i, 1); await env.BAYI.put('cari:' + r[1], JSON.stringify(H)); return json({ ok: true });
  }

  // ---- Başvurular ----
  if (p === '/basvurular' && m === 'GET') {
    const L = []; let c; do { const x = await env.BAYI.list({ prefix: 'basvuru:', cursor: c }); for (const k of x.keys) { const v = await env.BAYI.get(k.name, 'json'); if (v) L.push(v); } c = x.list_complete ? null : x.cursor; } while (c);
    return json({ basvurular: L.sort((a, b) => b.t - a.t).map(({ ip, ...x }) => x) });
  }
  if ((r = p.match(/^\/basvuru\/([0-9a-z]{9,20})$/)) && m === 'POST') {
    const x = await env.BAYI.get('basvuru:' + r[1], 'json'); if (!x) return hata('Başvuru bulunamadı.', 404);
    const v = await govdeOku(req); x.durum = ['yeni', 'red', 'bayi', 'gorusuldu'].includes(v.durum) ? v.durum : x.durum; await env.BAYI.put('basvuru:' + x.id, JSON.stringify(x), { expirationTtl: 365 * 86400 }); return json({ ok: true });
  }

  // ---- Siparişler ----
  if (p === '/siparisler' && m === 'GET') {
    let L = (await env.BAYI.get('siparis-liste', 'json')) || []; const d = u.searchParams.get('durum'), b = u.searchParams.get('bayi');
    if (d) L = L.filter((x) => x.durum === d); if (b) L = L.filter((x) => x.bid === b);
    return json({ siparisler: L.slice(0, 500).map((x) => ({ ...x, durum_ad: DURUM[x.durum], yontem_ad: YONTEM[x.yontem] })) });
  }
  if ((r = p.match(/^\/siparis\/([0-9a-z]{9,20})$/)) && m === 'GET') {
    const x = await siparisOku(env, r[1]); if (!x) return hata('Sipariş bulunamadı.', 404);
    const b = await bayiOku(env, x.bid); return json({ siparis: siparisDisa(x, true), bayi: b ? { id: b.id, firma: b.firma, tel: b.tel, eposta: b.eposta } : null });
  }
  if ((r = p.match(/^\/siparis\/([0-9a-z]{9,20})\/islem$/)) && m === 'POST') {
    const x = await siparisOku(env, r[1]); if (!x) return hata('Sipariş bulunamadı.', 404);
    const v = await govdeOku(req), is = v.islem, simdi = Date.now(), g = (olay) => x.gecmis.push({ t: simdi, olay, kim });
    if (x.durum === 'iptal') return hata('İptal edilmiş sipariş değiştirilemez.');
    if (is === 'onayla') { if (x.durum !== 'onay_bekliyor') return hata('Sipariş onay beklemiyor.'); x.durum = 'hazirlaniyor'; g('Sipariş onaylandı'); }
    else if (is === 'odeme') {
      if (x.durum !== 'odeme_bekliyor') return hata('Sipariş ödeme beklemiyor.');
      // Peşin siparişte ödeme alınınca cariye borç ve ödeme birlikte yazılır (ekstrede görünür, bakiye değişmez)
      await cariEkle(env, x.bid, { tur: 'siparis', borc: x.toplam.genel, vade: simdi, aciklama: 'Sipariş ' + x.no, ref: x.id, kim });
      await cariEkle(env, x.bid, { tur: 'odeme', alacak: x.toplam.genel, aciklama: 'Sipariş ' + x.no + ' ödemesi (' + YONTEM[x.yontem] + ')', ref: x.id, kim });
      x.odeme = { durum: 'alindi', t: simdi }; x.durum = 'hazirlaniyor'; g('Ödeme alındı, sipariş hazırlanıyor');
    }
    else if (is === 'kargo') { if (!['hazirlaniyor', 'kargoda'].includes(x.durum)) return hata('Sipariş önce onaylanmalı.'); x.kargo = { firma: temiz(v.firma, 60), takip: temiz(v.takip, 60) }; x.durum = 'kargoda'; g('Kargoya verildi' + (x.kargo.firma ? ' (' + x.kargo.firma + (x.kargo.takip ? ', ' + x.kargo.takip : '') + ')' : '')); }
    else if (is === 'teslim') { if (x.durum !== 'kargoda') return hata('Sipariş kargoda değil.'); x.durum = 'teslim'; g('Teslim edildi'); }
    else if (is === 'iptal') {
      if (['kargoda', 'teslim'].includes(x.durum)) return hata('Kargoya verilmiş sipariş iptal edilemez; iade kaydı girin.');
      const H = await cariOku(env, x.bid), borc = H.filter((h) => h.ref === x.id).reduce((a, h) => a + (+h.borc || 0) - (+h.alacak || 0), 0);
      if (borc > 0.004) await cariEkle(env, x.bid, { tur: 'iade', alacak: yuv(borc), aciklama: 'Sipariş ' + x.no + ' iptali', ref: x.id, kim });
      x.durum = 'iptal'; g('Sipariş iptal edildi' + (temiz(v.neden, 200) ? ': ' + temiz(v.neden, 200) : ''));
    }
    else if (is === 'not') { x.ic_not = temiz(v.not, 1000); }
    else return hata('Bilinmeyen işlem.');
    await siparisYaz(env, x); return json({ ok: true, siparis: siparisDisa(x, true) });
  }

  // ---- Ürünler ve kurallar ----
  if (p === '/urunler' && m === 'GET') return json({ urunler: await urunlerOku(env) });
  if (p === '/urun' && m === 'POST') {
    const v = await govdeOku(req), U = await urunlerOku(env), i = U.findIndex((x) => x.id === v.id); if (i < 0) return hata('Ürün bulunamadı.', 404);
    const x = U[i], k = v.kural || {};
    x.aktif = v.aktif !== false; x.kdv = sayi(v.kdv ?? x.kdv, 0, 100);
    x.kural = { koli: Math.floor(sayi(k.koli, 0, 100000)), sadece_koli: !!k.sadece_koli, min: Math.floor(sayi(k.min, 1, 100000)) || 1, adim: Math.floor(sayi(k.adim, 1, 100000)) || 1,
      kademe: (Array.isArray(k.kademe) ? k.kademe : []).slice(0, 8).map((t) => ({ min: Math.floor(sayi(t.min, 2, 1e6)), iskonto: sayi(t.iskonto, 0, 100) })).filter((t) => t.min > 1 && t.iskonto > 0) };
    if (Array.isArray(v.varyantlar)) for (const w of v.varyantlar) { const y = x.varyantlar.find((z) => z.sku === w.sku); if (y) { if (+w.liste > 0) y.liste = yuv(sayi(w.liste, 0)); y.aktif = w.aktif !== false; } }
    x.guncel = Date.now(); U[i] = x; await urunlerYaz(env, U); return json({ ok: true, urun: x, kural: kuralAl(x) });
  }
  if (p === '/urunler/toplu' && m === 'POST') {
    // Toplu kural: seçili ürünlere aynı koli/min/kademe/KDV
    const v = await govdeOku(req), U = await urunlerOku(env), ids = new Set(v.ids || []); let n = 0;
    for (const x of U) if (ids.has(x.id)) { if (v.kdv != null && v.kdv !== '') x.kdv = sayi(v.kdv, 0, 100); if (v.kural) x.kural = { ...(x.kural || {}), ...v.kural }; if (v.aktif != null) x.aktif = !!v.aktif; n++; }
    await urunlerYaz(env, U); return json({ ok: true, n });
  }

  // ---- Ayarlar ----
  if (p === '/ayar' && m === 'GET') { const a = await ayarOku(env); return json({ ...a, sms: { ...a.sms, sifre: '', sifre_var: !!a.sms.sifre } }); }
  if (p === '/ayar' && m === 'POST') {
    const v = await govdeOku(req), a = await ayarOku(env);
    const yeni = { firma: temiz(v.firma, 100) || a.firma, telefon: temiz(v.telefon, 30), eposta: temiz(v.eposta, 120), kdv_varsayilan: sayi(v.kdv_varsayilan, 0, 100), min_siparis: sayi(v.min_siparis, 0),
      kargo: { ucret: sayi((v.kargo || {}).ucret, 0), esik: sayi((v.kargo || {}).esik, 0) }, havale_acik: v.havale_acik !== false, kart_acik: v.kart_acik !== false,
      havale: { hesaplar: ((v.havale || {}).hesaplar || []).slice(0, 8).map((h) => ({ banka: temiz(h.banka, 60), alici: temiz(h.alici, 120), iban: temiz(h.iban, 40).replace(/\s/g, '').toUpperCase() })).filter((h) => h.iban) },
      stok_engel: !!v.stok_engel, cari_onay: v.cari_onay === 'otomatik' ? 'otomatik' : 'elle', duyuru: temiz(v.duyuru, 300),
      hatirlatma: { acik: (v.hatirlatma || {}).acik !== false, once_gun: Math.floor(sayi((v.hatirlatma || {}).once_gun, 0, 30)), tekrar_gun: Math.floor(sayi((v.hatirlatma || {}).tekrar_gun, 1, 60)) || 7, sms: (v.hatirlatma || {}).sms !== false,
        sablon_gecikmis: temiz((v.hatirlatma || {}).sablon_gecikmis, 400), sablon_yaklasan: temiz((v.hatirlatma || {}).sablon_yaklasan, 400) },
      sms: { kullanici: temiz((v.sms || {}).kullanici, 60), baslik: temiz((v.sms || {}).baslik, 20), sifre: (v.sms || {}).sifre ? await sifrele(env, String(v.sms.sifre).slice(0, 100)) : a.sms.sifre } };
    await env.BAYI.put('ayar', JSON.stringify(yeni)); return json({ ok: true });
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

// ================================================ ÖDEME HATIRLATMASI ================================================
const VARSAYILAN_METIN = {
  gecikmis: '{firma}: Sayın {bayi}, cari hesabınızda vadesi geçmiş {tutar} borç bulunmaktadır. Ödemeniz için teşekkür ederiz. Bilgi: {telefon}',
  yaklasan: '{firma}: Sayın {bayi}, {vade} vadeli {tutar} ödemeniz yaklaşıyor. Bilgi: {telefon}',
};
function hatirlatmaMetni(a, b, h) {
  const s = (h.tur === 'gecikmis' ? a.hatirlatma.sablon_gecikmis : a.hatirlatma.sablon_yaklasan) || VARSAYILAN_METIN[h.tur];
  const v = { firma: a.firma, bayi: b.firma, tutar: tl(h.tutar), vade: h.vade ? new Date(h.vade + 3 * 3600e3).toISOString().slice(0, 10).split('-').reverse().join('.') : '', telefon: a.telefon || '' };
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
