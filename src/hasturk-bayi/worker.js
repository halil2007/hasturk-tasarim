// HasTürk Bayi — bayilerin sipariş verdiği B2B sistemi (ayrı worker).
// Bağlama: env.BAYI (KV). Dışarıdan sır gerekmez: ilk yönetici /yonetim adresinden kurulur; SMS ve banka bilgileri panelden girilir.
// Bayi tarafı: / (giriş, katalog, hızlı sipariş, sepet, siparişler, cari ekstre, hesabım). Yönetim: /yonetim.
import { json, hata, html, temiz, epostaMi, telNo, yuvarla, istemciIp, yeniId, trGun, GUVENLIK_BASLIKLARI, nonce } from './yardimci.js';
import { sifreOzet, sifreDogru, sifreKurali, oturumAc, oturumOku, oturumKapat, cerezYaz, csrfGecerli, girisKilitli, girisHatali, girisTemizle, hizSiniri, sifrele, sifreCoz } from './guvenlik.js';
import { urunDisa, sepetHesap, kuralAl, yuv, etkinBayi, birim } from './fiyat.js';
import { cariOzet, kullanilabilir, yontemler, hesapAl, hatirlatmaAdayi, HESAP_AD, yaslandirma, odemeAnaliz } from './cari.js';
import { ayarOku, urunlerOku, urunlerYaz, ep, bayiOku, bayiYaz, bayiler, cariOku, cariEkle, siparisOku, siparisYaz, siparisNo, kayitEkle, gruplarOku, gruplarYaz, grupAl } from './veri.js';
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
    adresler: b.adresler || [], iskonto: b.iskonto == null || b.iskonto === '' ? null : +b.iskonto || 0, marka_iskonto: b.marka_iskonto || {}, hesap: { ...h, ad: HESAP_AD[h.tip] },
    grup: b.grup || '', bolge: b.bolge || '', temsilci: b.temsilci || '', kisiler: b.kisiler || [],
    cari: oz ? { bakiye: oz.bakiye, vadesi_gecen: oz.vadesi_gecen, gecikme_gun: oz.gecikme_gun, yaklasan: oz.yaklasan, yaklasan_vade: oz.yaklasan_vade, kullanilabilir: kullanilabilir(b, oz) } : null };
}
// Bayinin kendisine gösterilen hâli: limitsiz açık hesap "limitsiz" diye görünmez (yalnız "Açık hesap"); limit/kullanılabilir alanı gönderilmez
function bayiyeGoster(b, oz, grup) {
  const d = bayiDisa(b, oz), e = etkinBayi(b, grup); d.iskonto = e.iskonto; d.marka_iskonto = e.marka_iskonto;
  delete d.grup; delete d.bolge; delete d.temsilci; delete d.kisiler;
  if (d.hesap.tip === 'sinirsiz') { d.hesap = { tip: 'acik', ad: 'Açık hesap', vade_gun: d.hesap.vade_gun }; if (d.cari) delete d.cari.kullanilabilir; }
  else if (d.hesap.tip === 'limitli') d.hesap = { ...d.hesap, tip: 'acik', ad: 'Açık hesap', limitli: true };
  else d.hesap = { tip: 'pesin', ad: 'Peşin ödeme', vade_gun: 0 };
  delete d.hesap.vade_engel;
  return d;
}
const yoneticiDisa = (k) => ({ id: k.id, ad: k.ad, eposta: k.eposta, rol: k.rol || 'yonetici' });

function sayfa(baslik, betik, n, css = 'stil.css') {
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${baslik}</title><link rel="icon" href="/s/ikon.svg"><link rel="stylesheet" href="/s/${css}?v=${STATIK_SURUM}"></head><body><div id="app"><div class="yukle">Yükleniyor…</div></div><script nonce="${n}" src="/s/${betik}?v=${STATIK_SURUM}"></script></body></html>`;
}
const STATIK_SURUM = Object.keys(STATIK).map((k) => STATIK[k].b.length).reduce((a, b) => a + b, 0).toString(36);
const csp = (n) => ["default-src 'self'", "img-src 'self' data: https:", "style-src 'self' 'unsafe-inline'", `script-src 'self' 'nonce-${n}'`, "connect-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "object-src 'none'", "form-action 'self'"].join('; ');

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
  if ((p === '/' || p === '/yonetim') && m === 'GET') { const n = nonce(); return html(p === '/' ? sayfa('HasTürk Bayi', 'bayi.js', n) : sayfa('HasTürk Bayi · Yönetim', 'yonetim.js', n, 'yonetim.css'), 200, { 'Content-Security-Policy': csp(n) }); }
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
    const [oz, a, g] = await Promise.all([cariOku(env, b.id).then((H) => cariOzet(H)), ayarOku(env), grupAl(env, b)]);
    return json({ bayi: bayiyeGoster(b, oz, g), csrf: s.oturum.csrf, ayar: { firma: a.firma, telefon: a.telefon, eposta: a.eposta, duyuru: a.duyuru, min_siparis: +a.min_siparis || 0, kargo: a.kargo, havale: a.havale } });
  }
  if (p === '/katalog' && m === 'GET') {
    const [U0, g] = await Promise.all([urunlerOku(env), grupAl(env, b)]), U = U0.filter((x) => x.aktif !== false), e = etkinBayi(b, g);
    return json({ urunler: U.map((x) => urunDisa(x, e)).filter((x) => x.varyantlar.length) }, 200, { 'Cache-Control': 'private, no-store' });
  }
  if (p === '/sepet' && m === 'POST') {
    const v = await govdeOku(req), [U, a, H, g] = await Promise.all([urunlerOku(env), ayarOku(env), cariOku(env, b.id), grupAl(env, b)]);
    const S = sepetHesap(U, etkinBayi(b, g), (v.satirlar || []).slice(0, 300), a), oz = cariOzet(H);
    return json({ ...S, yontemler: yontemler(b, oz, S.genel, a), cari: bayiyeGoster(b, oz, g).cari });
  }
  if (p === '/siparis' && m === 'POST') return siparisOlustur(env, b, await govdeOku(req), b.yetkili || b.firma);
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
    b.adresler = (Array.isArray(v.adresler) ? v.adresler : []).slice(0, 20).map((a) => ({ id: temiz(a.id, 20) || yeniId(), baslik: temiz(a.baslik, 60), ad: temiz(a.ad, 100), tel: telNo(a.tel) || '', il: temiz(a.il, 40), ilce: temiz(a.ilce, 60), adres: temiz(a.adres, 400) })).filter((a) => a.adres);
    await bayiYaz(env, b); return json({ ok: true, adresler: b.adresler });
  }
  return hata('Bulunamadı.', 404);
}

function siparisDisa(x, yonetim) {
  const r = { id: x.id, no: x.no, t: x.t, durum: x.durum, durum_ad: DURUM[x.durum], yontem: x.yontem, yontem_ad: YONTEM[x.yontem], kalemler: x.kalemler, toplam: x.toplam, adres: x.adres, not: x.not || '', kargo: x.kargo || null, sevkiyatlar: x.sevkiyatlar || [], gecmis: (x.gecmis || []).map((g) => ({ t: g.t, olay: g.olay, ...(yonetim ? { kim: g.kim } : {}) })), vade: x.vade || null };
  if (yonetim) { r.bid = x.bid; r.firma = x.firma; r.ic_not = x.ic_not || ''; r.odeme = x.odeme || null; r.kaynak = x.kaynak || 'bayi'; }
  return r;
}

// Sipariş oluşturma: bayi sitesinden ya da yönetimden (manuel sipariş, kaynak 'yonetim') aynı kurallarla
async function siparisOlustur(env, b, v, kim, kaynak = 'bayi') {
  const [U, a, H, gr] = await Promise.all([urunlerOku(env), ayarOku(env), cariOku(env, b.id), grupAl(env, b)]);
  const S = sepetHesap(U, etkinBayi(b, gr), (v.satirlar || []).slice(0, 300), a), oz = cariOzet(H);
  if (!S.kalemler.length) return hata('Sepetiniz boş.');
  if (S.hatalar.length) return json({ hata: S.hatalar[0].hata, hatalar: S.hatalar }, 400);
  const Y = yontemler(b, oz, S.genel, a), y = Y.find((x) => x.id === v.yontem);
  if (!y) return hata('Ödeme yöntemi seçin.');
  const zorla = kaynak === 'yonetim' && v.zorla && y.id === 'cari' && hesapAl(b).tip !== 'pesin';
  if (!y.acik && !zorla) return hata(y.not);
  // Fiyat değişikliği koruması: bayinin gördüğü tutar sunucunun hesabından farklıysa onay istenir
  if (v.beklenen != null && Math.abs(+v.beklenen - S.genel) > 0.01) return json({ hata: 'Fiyatlar güncellendi; sepeti kontrol edip yeniden onaylayın.', yeniden: true }, 409);
  const adr = (b.adresler || []).find((x) => x.id === v.adres) || (b.adresler || [])[0] || null;
  const h = hesapAl(b), simdi = Date.now();
  const x = {
    id: yeniId(), no: await siparisNo(env), bid: b.id, firma: b.firma, t: simdi, yontem: y.id,
    durum: y.id === 'cari' ? (a.cari_onay === 'otomatik' ? 'hazirlaniyor' : 'onay_bekliyor') : 'odeme_bekliyor',
    kalemler: S.kalemler.map(({ kural, sonraki, hata: _, ...k }) => k), toplam: { liste: S.liste, iskonto: S.iskonto, ara: S.ara, kdv: S.kdv, kargo: S.kargo, genel: S.genel, adet: S.adet },
    adres: adr, not: temiz(v.not, 600), vade: y.id === 'cari' ? simdi + h.vade_gun * GUN : null, odeme: y.id === 'cari' ? null : { durum: 'bekliyor' },
    gecmis: [{ t: simdi, olay: (kaynak === 'yonetim' ? 'Sipariş yönetimden oluşturuldu (' : 'Sipariş verildi (') + YONTEM[y.id] + ')', kim }], kaynak,
  };
  // Açık hesapta tutar sipariş anında cariye borç yazılır (limit ayrılır); iptalde ters kayıt atılır
  if (!y.acik && zorla) x.gecmis.push({ t: simdi, olay: 'Açık hesap engeli yönetici tarafından aşıldı: ' + y.not, kim });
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

  if (p === '/rozet' && m === 'GET') {
    const [L, bas] = await Promise.all([env.BAYI.get('siparis-liste', 'json'), basvurularOku(env)]), S = L || [];
    return json({ onay: S.filter((x) => x.durum === 'onay_bekliyor').length, odeme: S.filter((x) => x.durum === 'odeme_bekliyor').length, hazirlaniyor: S.filter((x) => x.durum === 'hazirlaniyor').length, basvuru: bas.filter((x) => x.durum === 'yeni').length });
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
    if (H[i].ref) return hata('Siparişe bağlı otomatik kayıt silinemez.');
    H.splice(i, 1); await env.BAYI.put('cari:' + r[1], JSON.stringify(H)); return json({ ok: true });
  }

  // ---- Başvurular ----
  if (p === '/basvurular' && m === 'GET') {
    return json({ basvurular: (await basvurularOku(env)).map(({ ip, ...x }) => x) });
  }
  if ((r = p.match(/^\/basvuru\/([0-9a-z]{9,20})$/)) && m === 'POST') {
    const x = await env.BAYI.get('basvuru:' + r[1], 'json'); if (!x) return hata('Başvuru bulunamadı.', 404);
    const v = await govdeOku(req); x.durum = ['yeni', 'red', 'bayi', 'gorusuldu'].includes(v.durum) ? v.durum : x.durum; await env.BAYI.put('basvuru:' + x.id, JSON.stringify(x), { expirationTtl: 365 * 86400 }); return json({ ok: true });
  }

  // ---- Siparişler ----
  if (p === '/siparisler' && m === 'GET') {
    let L = (await env.BAYI.get('siparis-liste', 'json')) || []; const d = u.searchParams.get('durum'), b = u.searchParams.get('bayi');
    if (d) L = L.filter((x) => x.durum === d); if (b) L = L.filter((x) => x.bid === b);
    // Onay bekleyen açık hesap siparişleri için risk uyarısı (vadesi geçen borç, limit aşımı, pasif bayi)
    const bids = [...new Set(L.filter((x) => x.durum === 'onay_bekliyor').map((x) => x.bid))], risk = {};
    await Promise.all(bids.map(async (id) => { const bb = await bayiOku(env, id); if (bb) risk[id] = riskUyari(bb, cariOzet(await cariOku(env, id))); }));
    return json({ siparisler: L.slice(0, 3000).map((x) => ({ ...x, durum_ad: DURUM[x.durum], yontem_ad: YONTEM[x.yontem], uyari: x.durum === 'onay_bekliyor' ? risk[x.bid] || [] : undefined })) });
  }
  if ((r = p.match(/^\/siparis\/([0-9a-z]{9,20})$/)) && m === 'GET') {
    const x = await siparisOku(env, r[1]); if (!x) return hata('Sipariş bulunamadı.', 404);
    const b = await bayiOku(env, x.bid), H = b ? await cariOku(env, b.id) : [], oz = cariOzet(H);
    return json({ siparis: siparisDisa(x, true), bayi: b ? { ...bayiRisk(b, oz, H, await gruplarOku(env)), aktif: b.aktif !== false } : null, uyari: b && x.durum === 'onay_bekliyor' ? riskUyari(b, oz) : [] });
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
    else if (is === 'kargo') {
      if (!['hazirlaniyor', 'kargoda'].includes(x.durum)) return hata('Sipariş önce onaylanmalı.');
      const kg = { firma: temiz(v.firma, 60), takip: temiz(v.takip, 60) }, et = kg.firma ? ' (' + kg.firma + (kg.takip ? ', ' + kg.takip : '') + ')' : '';
      x.sevkiyatlar = x.sevkiyatlar || [];
      if (x.durum === 'kargoda' && !Array.isArray(v.kalemler)) { // yalnız kargo bilgisini düzelt
        x.kargo = kg; if (x.sevkiyatlar.length) Object.assign(x.sevkiyatlar[x.sevkiyatlar.length - 1], kg); g('Kargo bilgisi güncellendi' + et);
      } else {
        // Kısmi sevkiyat: gönderilen adetler kalan adetleri aşamaz; kalemler verilmezse kalan tamamı gönderilir
        const gid = {}; for (const sv of x.sevkiyatlar) for (const k of sv.kalemler || []) gid[k.sku] = (gid[k.sku] || 0) + k.adet;
        const kalan = (k) => Math.max(0, k.adet - (gid[k.sku] || 0));
        const istek = Array.isArray(v.kalemler) ? new Map(v.kalemler.map((k) => [String(k.sku), Math.floor(sayi(k.adet, 0, 1e6))])) : null;
        const gonder = x.kalemler.map((k) => ({ sku: k.sku, adet: istek ? Math.min(istek.get(k.sku) || 0, kalan(k)) : kalan(k) })).filter((k) => k.adet > 0);
        if (!gonder.length) return hata('Gönderilecek ürün adedi girin.');
        x.sevkiyatlar.push({ id: yeniId(), t: simdi, ...kg, not: temiz(v.not, 200), kalemler: gonder, kim }); x.kargo = kg;
        for (const k of gonder) gid[k.sku] = (gid[k.sku] || 0) + k.adet;
        const tamam = x.kalemler.every((k) => (gid[k.sku] || 0) >= k.adet), n = gonder.reduce((a, k) => a + k.adet, 0);
        if (tamam) { x.durum = 'kargoda'; g((x.sevkiyatlar.length > 1 ? 'Son sevkiyat gönderildi, sipariş tamamen kargoda' : 'Kargoya verildi') + et); }
        else g('Kısmi sevkiyat: ' + n + ' adet gönderildi' + et);
      }
    }
    else if (is === 'teslim') { if (x.durum !== 'kargoda') return hata('Sipariş kargoda değil.'); x.durum = 'teslim'; g('Teslim edildi'); }
    else if (is === 'iptal') {
      if (['kargoda', 'teslim'].includes(x.durum)) return hata('Kargoya verilmiş sipariş iptal edilemez; iade kaydı girin.');
      const H = await cariOku(env, x.bid), borc = H.filter((h) => h.ref === x.id).reduce((a, h) => a + (+h.borc || 0) - (+h.alacak || 0), 0);
      if (borc > 0.004) await cariEkle(env, x.bid, { tur: 'iade', alacak: yuv(borc), aciklama: 'Sipariş ' + x.no + ' iptali', ref: x.id, kim });
      x.durum = 'iptal'; g('Sipariş iptal edildi' + (temiz(v.neden, 200) ? ': ' + temiz(v.neden, 200) : ''));
    }
    else if (is === 'not') { x.ic_not = temiz(v.not, 1000); g('İç not güncellendi'); }
    else return hata('Bilinmeyen işlem.');
    await siparisYaz(env, x); return json({ ok: true, siparis: siparisDisa(x, true) });
  }

  // ---- Manuel sipariş (yönetimden bayi adına) ----
  if (p === '/sepet' && m === 'POST') {
    const v = await govdeOku(req), b = await bayiOku(env, v.bid); if (!b) return hata('Bayi seçin.');
    const [U, a, H, gr] = await Promise.all([urunlerOku(env), ayarOku(env), cariOku(env, b.id), grupAl(env, b)]);
    const S = sepetHesap(U, etkinBayi(b, gr), (v.satirlar || []).slice(0, 300), a), oz = cariOzet(H);
    return json({ ...S, yontemler: yontemler(b, oz, S.genel, a), bayi: bayiRisk(b, oz, H, []) });
  }
  if (p === '/siparis' && m === 'POST') {
    const v = await govdeOku(req), b = await bayiOku(env, v.bid); if (!b) return hata('Bayi seçin.');
    if (b.aktif === false) return hata('Pasif bayi adına sipariş açılamaz.');
    return siparisOlustur(env, b, v, kim, 'yonetim');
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
    await gruplarYaz(env, G); return json({ ok: true, grup: g });
  }
  if ((r = p.match(/^\/grup\/([0-9a-z]{9,20})$/)) && m === 'DELETE') {
    const G = await gruplarOku(env), i = G.findIndex((g) => g.id === r[1]); if (i < 0) return hata('Grup bulunamadı.', 404);
    const n = (await bayiler(env)).filter((b) => b.grup === r[1]).length; if (n) return hata(n + ' bayi bu grupta; önce bayileri başka gruba alın.');
    G.splice(i, 1); await gruplarYaz(env, G); return json({ ok: true });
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
      varyantlar.push({ sku, ad: temiz(w.ad, 80), liste, stok, aktif: w.aktif !== false });
    }
    const gorseller = (Array.isArray(v.gorseller) ? v.gorseller : []).slice(0, 20).map((g) => temiz(g, 500)).filter((g) => /^https:\/\/[^\s"'()]+$/i.test(g) || /^[0-9a-f-]{36}\/[\w.-]{1,200}$/i.test(g));
    Object.assign(x, { ad, aciklama: metin(v.aciklama, 20000), marka: temiz(v.marka, 60), kategori: temiz(v.kategori, 60) || 'Diğer', alt: temiz(v.alt, 80),
      slug: x.slug || slugYap(ad) + (yeni ? '-' + x.id.slice(-4) : ''), gorseller, img: gorseller[0] || '', aktif: v.aktif !== false, kdv: sayi(v.kdv ?? x.kdv ?? 20, 0, 100),
      kural: kuralTemiz(v.kural || {}), varyantlar, guncel: Date.now() });
    if (yeni) U.push(x); else U[i] = x;
    await urunlerYaz(env, U); return json({ ok: true, urun: x, kural: kuralAl(x) });
  }
  if ((r = p.match(/^\/urun\/([0-9a-z-]{9,40})$/)) && m === 'DELETE') {
    const U = await urunlerOku(env), i = U.findIndex((x) => x.id === r[1]); if (i < 0) return hata('Ürün bulunamadı.', 404);
    U.splice(i, 1); await urunlerYaz(env, U); return json({ ok: true });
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
    await urunlerYaz(env, U); return json({ ok: true, n });
  }
  if (p === '/onizleme' && m === 'POST') {
    // Ürün düzenleyicideki bayi önizlemesi: örnek iskontoyla kaydedilmemiş ürünün net fiyatları
    const v = await govdeOku(req, 400000), u2 = { kdv: sayi(v.kdv ?? 20, 0, 100), marka: temiz(v.marka, 60), kural: kuralTemiz(v.kural || {}) }, b = { iskonto: sayi(v.iskonto ?? 20, 0, 100) };
    const k = kuralAl(u2);
    return json({ kural: k, varyantlar: (Array.isArray(v.varyantlar) ? v.varyantlar.slice(0, 100) : []).map((w) => { const z = { sku: temiz(w.sku, 60), liste: yuv(sayi(w.liste, 0)) }; return { sku: z.sku, ...birim(u2, z, b, k.min), kademeler: k.kademe.map((t) => ({ min: t.min, iskonto: t.iskonto, net: birim(u2, z, b, t.min).net })) }; }) });
  }

  // ---- Ayarlar ----
  if (p === '/ayar' && m === 'GET') { const a = await ayarOku(env); return json({ ...a, sms: { ...a.sms, sifre: '', sifre_var: !!a.sms.sifre } }); }
  if (p === '/ayar' && m === 'POST') {
    const v = await govdeOku(req), a = await ayarOku(env);
    const yeni = { firma: temiz(v.firma, 100) || a.firma, unvan: temiz(v.unvan, 200), adres: temiz(v.adres, 400), vergi_dairesi: temiz(v.vergi_dairesi, 60), vergi_no: temiz(v.vergi_no, 20).replace(/\D/g, ''), telefon: temiz(v.telefon, 30), eposta: temiz(v.eposta, 120), kdv_varsayilan: sayi(v.kdv_varsayilan, 0, 100), min_siparis: sayi(v.min_siparis, 0),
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
