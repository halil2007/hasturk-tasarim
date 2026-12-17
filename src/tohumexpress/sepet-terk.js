// Terk edilen sepetler: ödeme sayfasında e-posta adresi girilen sepetler kaydedilir (KV "terk:<oturum>").
// Son işlemden 30 dakika sonra sipariş gelmediyse sepet "terk edilmiş" sayılır. Aynı oturumdan ya da aynı e-postayla
// sonradan sipariş gelirse "kurtarıldı" olur (sipariş no, ciro, ürün adedi işlenir). Müşteriye otomatik e-posta GÖNDERİLMEZ
// (ticari ileti izni gerektirir); panelde liste ve özet görünür. Kayıtlar 120 gün tutulur.
// Kurtarma: her sepete gizli bir bağlantı (/sepet/geri/<anahtar>) verilir; panelden ya da (izinli kişilere) otomatik e-posta/SMS ile gönderilir.
import { katalogOku, birimFiyat } from './katalog-api.js';
import { pazarlamaEpostasi, epostaDugme, epostaIzOku } from './eposta.js';
import { smsGonder } from './sms.js';
import { magazaAyar } from './magaza.js';
import { izinler } from './segment.js';
import { ayrilmaBaglantisi } from './uye-api.js';
import { kampanyaHesapla, kampanyaKuponu } from './kampanya.js';
import { indirimHesapla } from './cuzdan.js';

const TTL = 120 * 86400, TERK_DK = 30;
const yv = (n) => Math.round((+n || 0) * 100) / 100;
// Müşterinin bu sepet için şimdi ödeyeceği tutar: ödeme sayfasıyla aynı hesap (otomatik kampanyalar, 3 al 2 öde, adede göre indirim,
// girilen kupon kodu, ücretsiz kargo eşiği indirimli tutara göre). E-posta, SMS, WhatsApp ve panel bu tutarı gösterir (kullanıcı isteği, 17 Aralık 2026).
// Mağaza puanı ve çapraz satış teklifi ödeme anında müşterinin seçimine bağlı olduğundan katılmaz.
export async function terkFiyat(env, t, BASE, K0) {
  try {
    const K = K0 || (await katalogOku(env)), L = t.kalemler || [];
    if (BASE) for (const x of L) { const b = birimFiyat(x.anahtar, BASE, K); if (b && b.price > 0) x.birim = b.price; } // bugünkü fiyat (bağlantıyla açılınca ödenecek olan)
    const ara = yv(L.reduce((a, x) => a + x.birim * x.adet, 0)), MZ = await magazaAyar(env), eposta = String(t.eposta || '').toLowerCase();
    const uye = EPOSTA.test(eposta) ? await env.SIPARIS.get('uye:' + eposta, 'json') : null, kod = String(t.kupon || '').trim();
    const kmpKod = kod && (await kampanyaKuponu(env, kod)) ? kod : null;
    const kmp = await kampanyaHesapla(env, BASE, { kalemler: L.map((x) => ({ anahtar: x.anahtar, adet: x.adet, birim: x.birim })), ara, kargo: +MZ.kargo || 0, eposta, uye, kod: kmpKod });
    const ind = kod && !kmpKod ? await indirimHesapla(env, { kupon: kod, eposta, ara }) : { indirim: 0 }, kupOk = !ind.hata;
    const satir = (kmp.uygulanan || []).filter((r) => r.tutar > 0 || r.kargo).map((r) => ({ baslik: String(r.baslik || 'Kampanya').slice(0, 100), tutar: yv(r.tutar), kargo: !!r.kargo, kod: r.kod || null }));
    if (kupOk && ind.indirim > 0) satir.push({ baslik: 'İndirim kuponu', tutar: yv(ind.indirim), kod: ind.kuponKod || kod });
    if (kupOk && ind.kargoKupon) satir.push({ baslik: 'Ücretsiz kargo kuponu', tutar: 0, kargo: true, kod: ind.kuponKod || kod });
    const indirim = yv(Math.min(ara, (kmp.indirim || 0) + (kupOk ? ind.indirim || 0 : 0)));
    const kargo = kmp.kargoBedava || (kupOk && ind.kargoKupon) || yv(ara - indirim) >= (+MZ.esik || 0) ? 0 : yv(MZ.kargo);
    Object.assign(t, { ara_toplam: ara, indirim, indirimler: satir, kargo, toplam: yv(ara - indirim + kargo), kupon_hata: kod ? (kmpKod ? kmp.kupon_hata : ind.hata) || null : null, fiyat_t: new Date().toISOString() });
  } catch (e) { /* hesap olmazsa eski tutar kalır */ }
  return t;
}
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>`"']/g, '').trim().slice(0, n);
const EPOSTA = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
const oturum = (x) => (/^[a-z0-9]{8,40}$/i.test(String(x || '')) ? String(x).toLowerCase() : '');
const epAnahtar = async (e) => 'terk-e:' + Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(e.toLowerCase()))).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');

const telNo = (t) => { const d = String(t || '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : ''; };
const telAnahtar = async (t) => 'terk-t:' + Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
// Aynı kişinin (e-posta ya da telefon) açık sepeti tek kayıtta tutulur: farklı oturum/cihazdan gelen sepet, o kaydı günceller
async function acikHedef(env, sid, eposta, tel) {
  const adaylar = [await env.SIPARIS.get(await epAnahtar(eposta))]; const tn = telNo(tel); if (tn) adaylar.push(await env.SIPARIS.get(await telAnahtar(tn)));
  // Birleştirme yalnız e-posta da aynıysa: başkasının telefonunu yazan ziyaretçi o kişinin sepetine yazamaz
  for (const s of adaylar) { if (!s || s === sid) continue; const t = await env.SIPARIS.get('terk:' + s, 'json'); if (t && t.durum === 'acik' && String(t.eposta || '').toLowerCase() === eposta && (!t.tel || !telNo(tel) || telNo(t.tel) === telNo(tel))) return s; }
  return sid;
}
// POST /api/sepet-iz { sid, eposta, ad, tel, kalemler: [[anahtar, adet], …] }
export async function sepetIzle(req, env, BASE, j) {
  if (req.method !== 'POST' || !env.SIPARIS) return j({ hata: 'yöntem' }, 405);
  const ham = await req.text(); if (ham.length > 20000) return j({ hata: 'çok büyük' }, 413);
  let v; try { v = JSON.parse(ham); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const sid = oturum(v.sid), eposta = temiz(v.eposta, 160).toLowerCase();
  { const ip = req.headers.get('cf-connecting-ip') || '0', hk = 'sepet-iz-ip:' + ip.split(':').slice(0, 4).join(':'), s = +(await env.SIPARIS.get(hk)) || 0; if (s >= 40) return j({ ok: false }, 429); await env.SIPARIS.put(hk, String(s + 1), { expirationTtl: 3600 }); } // IP başına saatte 40
  if (!sid || !EPOSTA.test(eposta)) return j({ ok: false });
  const K = await katalogOku(env), L = [];
  for (const x of (Array.isArray(v.kalemler) ? v.kalemler.slice(0, 50) : [])) {
    const b = birimFiyat(x[0], BASE, K); if (!b) continue; const n = Math.max(1, Math.min(999, parseInt(x[1], 10) || 1));
    L.push({ anahtar: String(x[0]).slice(0, 200), ad: b.product_name + (b.variant_name ? ' – ' + b.variant_name : ''), adet: n, birim: b.price, slug: b.slug, gorsel: /^https:\/\//.test(b.image || '') ? b.image : null });
  }
  if (!L.length) return j({ ok: false });
  const tel0 = temiz(v.tel, 20).replace(/[^\d+]/g, ''), oz = await env.SIPARIS.get('terk-s:' + sid), kendi = (await env.SIPARIS.get('terk:' + sid, 'json')) || null;
  const hedef = oz || (kendi && kendi.durum !== 'acik' ? sid : await acikHedef(env, sid, eposta, tel0 || (kendi && kendi.tel)));
  const k = 'terk:' + hedef, eski = (await env.SIPARIS.get(k, 'json')) || {}, simdi = new Date().toISOString();
  if (eski.durum === 'kurtarildi' || eski.durum === 'tamamlandi') return j({ ok: true });
  if (hedef !== sid) { await env.SIPARIS.put('terk-s:' + sid, hedef, { expirationTtl: TTL }); // bu oturum artık birleşik sepete yazar
    if (kendi && kendi.durum === 'acik') { await env.SIPARIS.delete('terk:' + sid); eski.ilk = [eski.ilk, kendi.ilk].filter(Boolean).sort()[0]; } }
  const a = v.adres && typeof v.adres === 'object' ? v.adres : {}, adres = { il: temiz(a.il, 40), ilce: temiz(a.ilce, 60), mahalle: temiz(a.mahalle, 80), adres: temiz(a.adres, 300) };
  const kayit = { ...eski, sid: hedef, oturumlar: [...new Set([...(eski.oturumlar || [hedef]), sid])].slice(-20), eposta, ad: temiz(v.ad, 120) || eski.ad || '', tel: temiz(v.tel, 20).replace(/[^\d+]/g, '') || eski.tel || '', kalemler: L, kupon: temiz(v.kupon, 40).replace(/\s/g, '').toUpperCase() || (v.kupon === '' ? '' : eski.kupon || ''), adres: adres.il || adres.adres ? adres : eski.adres || null, tckn: String(v.tckn || '').replace(/\D/g, '').slice(0, 11) || eski.tckn || '',
    toplam: Math.round(L.reduce((t, x) => t + x.birim * x.adet, 0) * 100) / 100, ilk: eski.ilk || simdi, son: simdi, durum: 'acik' };
  if (v.oturum && typeof v.oturum === 'object') { try { const { oturumAl } = await import('./siparis-api.js'); const o = oturumAl(v.oturum, req); if (o) kayit.oturum = o; } catch (e) {} } // dönüşüm detayları (kaynak, cihaz, gezilen sayfalar)
  { const ozet = (Lx) => Object.fromEntries((Lx || []).map((x) => [x.anahtar, x.adet])), A0 = ozet(eski.kalemler), A1 = ozet(L), d = [];
    for (const x of L) { if (!(x.anahtar in A0)) d.push('+ ' + x.adet + ' × ' + x.ad); else if (A0[x.anahtar] !== x.adet) d.push(x.ad + ': ' + A0[x.anahtar] + ' → ' + x.adet + ' adet'); }
    for (const x of eski.kalemler || []) if (!(x.anahtar in A1)) d.push('− ' + x.ad);
    if (!eski.kalemler) kayit.olaylar = [{ t: simdi, tur: 'olustu', metin: L.map((x) => x.adet + ' × ' + x.ad).join(', ') }];
    else if (d.length) kayit.olaylar = [{ t: simdi, tur: 'sepet', metin: d.join(' · ').slice(0, 600), cihaz: hedef !== sid ? 'başka oturum' : null }, ...(eski.olaylar || [])].slice(0, 60); }
  await terkFiyat(env, kayit, BASE, K);
  await env.SIPARIS.put(k, JSON.stringify(kayit), { expirationTtl: TTL });
  await env.SIPARIS.put(await epAnahtar(eposta), hedef, { expirationTtl: TTL }); if (telNo(kayit.tel)) await env.SIPARIS.put(await telAnahtar(telNo(kayit.tel)), hedef, { expirationTtl: TTL });
  return j({ ok: true, s: sid }); // birleşik kaydın kimliği dışarı verilmez; ziyaret takibi terk-s eşlemesiyle çözülür
}

// POST /api/terk-ziyaret { s, y, b }: sepeti terk eden ziyaretçi (aynı tarayıcı) siteye döndüğünde gezdiği sayfalar sepetin zaman çizelgesine yazılır
export async function terkZiyaret(req, env, j) {
  if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  let v = {}; try { v = JSON.parse((await req.text()).slice(0, 2000)); } catch (e) { return j({ ok: false }, 400); }
  const s0id = oturum(v.s); if (!s0id) return j({ bitti: 1 });
  const s = (await env.SIPARIS.get('terk-s:' + s0id)) || s0id; // birleşmiş sepet: bu oturumun yazdığı kayıt
  const t = await env.SIPARIS.get('terk:' + s, 'json'); if (!t) return j({ bitti: 1 }); // kayıt yoksa hiçbir şey yazılmaz
  { const sa = Math.floor(Date.now() / 3600e3); if (t.zzS !== sa) { t.zzS = sa; t.zzN = 0; } if (t.zzN >= 120) return j({ ok: false }); } // kayıt başına saatte en çok 120 ziyaret
  if (t.durum !== 'acik') return j({ bitti: 1 }); // sipariş geldiyse takip biter
  if (Date.now() - Date.parse(t.son) < TERK_DK * 60000) return j({ ok: true }); // hâlâ aynı alışveriş oturumu
  const y0 = temiz(v.y, 200), yol = /^\/(?![\/\\])/.test(y0) ? y0 : '/', bas = temiz(v.b, 140), Z = t.ziyaret || [], s0 = Z[0]; // yalnız site içi yol
  if (s0 && s0.y === yol && Date.now() - Date.parse(s0.t) < 60000) return j({ ok: true });
  t.ziyaret = [{ t: new Date().toISOString(), y: yol, b: bas }, ...Z].slice(0, 150); t.zzN = (t.zzN || 0) + 1;
  await env.SIPARIS.put('terk:' + s, JSON.stringify(t), { expirationTtl: TTL }); return j({ ok: true });
}

// Kartla verilen sipariş ödeme sayfasına gidince: ödeme tamamlanana dek sepet "açık" kalır (30 dk sonra terk edilmiş sayılır)
export async function kartBekleyen(env, o) {
  try {
    const eposta = String((o.musteri || {}).eposta || '').toLowerCase(), sid = oturum(o.sid) || ('k' + o.no + 'kart').toLowerCase(), k = 'terk:' + sid, simdi = new Date().toISOString();
    const eski = (await env.SIPARIS.get(k, 'json')) || {};
    const kayit = { sid, eposta, ad: temiz((o.musteri || {}).ad, 120), tel: temiz((o.musteri || {}).tel, 20).replace(/[^\d+]/g, ''),
      kalemler: (o.kalemler || []).map((x) => ({ anahtar: x.anahtar, ad: x.ad, adet: x.adet, birim: x.birim, slug: x.slug })),
      ara_toplam: o.ara_toplam, indirim: o.indirim || 0, kargo: o.kargo || 0, kupon: o.kupon || ((o.kampanyalar || []).find((x) => x.kod) || {}).kod || '',
      indirimler: [...(o.kampanyalar || []).filter((r) => r.tutar > 0 || r.kargo).map((r) => ({ baslik: r.baslik, tutar: r.tutar, kargo: !!r.kargo, kod: r.kod || null })), ...(o.kupon ? [{ baslik: 'İndirim kuponu', tutar: yv((o.indirim || 0) - (o.kampanyalar || []).reduce((a, r) => a + (+r.tutar || 0), 0) - ((o.teklif || {}).indirim || 0)), kod: o.kupon }] : []), ...(o.teklif && o.teklif.indirim > 0 ? [{ baslik: 'Ödeme sayfası teklifi', tutar: o.teklif.indirim }] : []), (o.puan_kullanilan > 0 ? [{ baslik: 'Mağaza puanı', tutar: o.puan_kullanilan }] : [])].filter((r) => r.tutar > 0 || r.kargo),
      toplam: o.toplam, ilk: eski.ilk || simdi, son: simdi, durum: 'acik', kart_siparis: o.no, not: 'Kart ödeme sayfasına geçti, ödemeyi tamamlamadı' };
    await env.SIPARIS.put(k, JSON.stringify(kayit), { expirationTtl: TTL });
    if (EPOSTA.test(eposta)) await env.SIPARIS.put(await epAnahtar(eposta), sid, { expirationTtl: TTL });
  } catch (e) { /* sepet takibi siparişi etkilemez */ }
}

// Sipariş kaydında çağrılır: aynı oturumun ya da aynı e-postanın açık sepeti kapatılır
export async function sepetSiparis(env, sid, eposta, siparis) {
  try {
    const s1 = oturum(sid), s2 = eposta && EPOSTA.test(eposta) ? await env.SIPARIS.get(await epAnahtar(eposta)) : null, s3 = s1 ? await env.SIPARIS.get('terk-s:' + s1) : null;
    for (const s of [...new Set([s1, s2, s3].filter(Boolean))]) {
      const k = 'terk:' + s, t = await env.SIPARIS.get(k, 'json'); if (!t || t.durum !== 'acik') continue;
      const gec = Date.now() - Date.parse(t.son) > TERK_DK * 60000;
      t.durum = gec ? 'kurtarildi' : 'tamamlandi'; t.siparis = siparis.no; t.ciro = siparis.toplam; t.adet = (siparis.kalemler || []).reduce((x, y) => x + (+y.adet || 0), 0); t.kapanis = new Date().toISOString();
      await env.SIPARIS.put(k, JSON.stringify(t), { expirationTtl: TTL });
    }
  } catch (e) { /* sepet takibi siparişi etkilemez */ }
}

// Kurtarma bağlantısı (sepet başına tek; 60 gün)
async function kurtarmaAnahtari(env, t) {
  if (t.kurtar) return t.kurtar;
  t.kurtar = Array.from(crypto.getRandomValues(new Uint8Array(15)), (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 24);
  await env.SIPARIS.put('terk-l:' + t.kurtar, t.sid, { expirationTtl: 60 * 86400 }); await env.SIPARIS.put('terk:' + t.sid, JSON.stringify(t), { expirationTtl: TTL });
  return t.kurtar;
}
const SITE = 'https://tohumexpress.com';
// GET /sepet/geri/<anahtar>: sepeti bu tarayıcıya geri yükler ve ödeme sayfasına götürür
export async function sepetGeri(req, env, p) {
  const k = String(p.split('/')[3] || '').replace(/[^a-z0-9]/g, '').slice(0, 30), sid = k && (await env.SIPARIS.get('terk-l:' + k)), t = sid && (await env.SIPARIS.get('terk:' + sid, 'json'));
  if (new URL(req.url).searchParams.get('onizle') === '1') { // panelden önizleme: tarayıcıdaki sepete ve kayda dokunmaz
    const sat = t ? (t.kalemler || []).map((x) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eee">${x.adet} × ${String(x.ad).replace(/[<>&]/g, '')}</td><td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right">${tlS(x.birim * x.adet)}</td></tr>`).join('') : '';
    return new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sepet önizleme</title></head><body style="font-family:system-ui,sans-serif;max-width:560px;margin:30px auto;padding:0 16px;color:#1d2b1f"><p style="background:#fff7e6;border:1px solid #f5d9a8;border-radius:10px;padding:10px 12px;font-size:14px">Önizleme: müşterinin bağlantıyı açınca göreceği sepet. Bu sayfa sizin sepetinizi değiştirmez.</p>${t ? `<h2 style="margin:16px 0 6px">${String(t.ad || 'Müşteri').replace(/[<>&]/g, '')} sepeti</h2><table style="width:100%;border-collapse:collapse;font-size:15px">${sat}${(t.indirimler || []).filter((r) => r.tutar > 0).map((r) => `<tr><td style="padding:6px 0;color:#1f6b3a">${String(r.baslik).replace(/[<>&]/g, '')}${r.kod ? ' (' + String(r.kod).replace(/[<>&]/g, '') + ')' : ''}</td><td style="padding:6px 0;color:#1f6b3a;text-align:right">−${tlS(r.tutar)}</td></tr>`).join('')}${t.kargo != null ? `<tr><td style="padding:6px 0">Kargo</td><td style="padding:6px 0;text-align:right">${+t.kargo > 0 ? tlS(t.kargo) : 'Ücretsiz'}</td></tr>` : ''}<tr><td style="padding:10px 0;font-weight:700">Ödenecek tutar</td><td style="padding:10px 0;font-weight:700;text-align:right">${tlS(t.toplam)}</td></tr></table>` : '<p>Bağlantı bulunamadı ya da süresi doldu.</p>'}</body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
  const veri = t ? { sid: t.sid, sepet: (t.kalemler || []).map((x) => [x.anahtar, x.adet]), on: { eposta: t.eposta, ad: t.ad, tel: t.tel }, kupon: /^[A-Z0-9-]{3,24}$/.test(String(t.kupon || '')) ? t.kupon : '' } : null;
  if (t && !t.acildi) { t.acildi = new Date().toISOString(); await env.SIPARIS.put('terk:' + t.sid, JSON.stringify(t), { expirationTtl: TTL }); }
  return new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sepetiniz</title></head><body style="font-family:system-ui,sans-serif;padding:40px;text-align:center;color:#334">${veri ? 'Sepetiniz hazırlanıyor…' : 'Bu bağlantının süresi dolmuş. <a href="/">Mağazaya dön</a>'}
<script>(function(){var v=${JSON.stringify(veri).replace(/</g, '\\u003c')};if(!v)return;try{localStorage.setItem('teTerk',v.sid)}catch(e){}try{sessionStorage.setItem('teSepet',JSON.stringify(v.sepet));sessionStorage.setItem('teKurtar',v.sid);sessionStorage.setItem('teOnDoldur',JSON.stringify(v.on));if(v.kupon)sessionStorage.setItem('teKuponOn',v.kupon)}catch(e){}location.replace('/odeme?pz=o-sepet')})();</script></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
const tlS = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
// İletişim geçmişi: sepete giden her e-posta, SMS ve WhatsApp mesajı (en yeni üstte, en çok 30)
const iletisimEkle = (t, x) => { t.iletisim = [{ t: new Date().toISOString(), ...x }, ...(t.iletisim || [])].slice(0, 30); };
// Kurtarma e-postası / SMS'i (ticari ileti: yalnız izinli kişilere)
// elle = panelden elle gönderim (işletmenin kararı: izin aranmaz); otomatik gönderim yalnız izinli kişilere
export async function kurtarmaGonder(env, t, kanal, elle = false, BASE = null) {
  if (BASE) await terkFiyat(env, t, BASE); // gönderimde güncel indirimli tutar
  const iz = elle ? { eposta: true, sms: true } : await izinler(env, t.eposta, t.tel), link = SITE + '/sepet/geri/' + (await kurtarmaAnahtari(env, t));
  if (kanal === 'sms') {
    if (!t.tel) return { ok: false, hata: 'Müşterinin telefon numarası yok.' };
    if (!iz.sms) return { ok: false, hata: 'Müşterinin SMS izni yok; ticari SMS gönderilemez.' };
    const ad0 = String(t.ad || '').trim().split(/\s+/)[0], adet = (t.kalemler || []).reduce((x, y) => x + (+y.adet || 0), 0), tel0 = (await magazaAyar(env)).tel;
    const metin = `${ad0 ? 'Merhaba ' + ad0 + ', ' : 'Merhaba, '}Tohum Express sepetinizde bıraktığınız ${adet > 1 ? adet + ' ürünü' : 'ürünü'} sizin için sakladık. Siparişinizi kaldığınız yerden tamamlamak için: ${link}${tel0 ? ' Sorunuz için: ' + tel0 : ''}`;
    const r = await smsGonder(env, t.tel, metin, elle ? 'sepet' : 'pazarlama', null, elle ? '0' : '11');
    t.sms_durum = { t: new Date().toISOString(), ok: r.ok, hata: r.hata || null }; iletisimEkle(t, { kanal: 'sms', ok: !!r.ok, hata: r.hata || null, kime: t.tel, metin, elle: !!elle });
  } else {
    if (!iz.eposta) return { ok: false, hata: 'Müşterinin e-posta izni yok; ticari e-posta gönderilemez. Bağlantıyı kopyalayıp müşteriyle kendi yazışmanızda paylaşabilirsiniz.' };
    if (BASE && (t.kalemler || []).some((x) => !x.gorsel)) { try { const K = await katalogOku(env); for (const x of t.kalemler) if (!x.gorsel) { const b = birimFiyat(x.anahtar, BASE, K); if (b && /^https:\/\//.test(b.image || '')) x.gorsel = b.image; } } catch (e) {} }
    const MZ = await magazaAyar(env), ad0 = String(t.ad || '').trim().split(/\s+/)[0], K0 = t.kalemler || [], adet = K0.reduce((a, x) => a + (+x.adet || 0), 0), ara = yv(K0.reduce((a, x) => a + x.birim * x.adet, 0));
    const fiyatli = t.ara_toplam != null && t.toplam != null, ind = fiyatli ? +t.indirim || 0 : 0, IL = fiyatli ? t.indirimler || [] : [];
    const esik = +MZ.esik || 0, kalan = esik ? Math.max(0, yv(esik - (ara - ind))) : 0, kargoBedava = fiyatli ? !(+t.kargo > 0) : !esik || kalan === 0;
    const kargoT = kargoBedava ? 0 : fiyatli ? +t.kargo : +MZ.kargo || 0, odenecek = yv(ara - ind + kargoT);
    const hs = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const urunler = K0.map((x) => `<tr><td style="padding:12px 0;border-bottom:1px solid #eef1ea"><table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>
<td width="72" style="padding-right:14px;vertical-align:middle">${x.gorsel ? `<img src="${hs(x.gorsel)}" alt="" width="64" height="64" style="display:block;width:64px;height:64px;object-fit:contain;border:1px solid #e6eadf;border-radius:10px;background:#fff">` : '<div style="width:64px;height:64px;border-radius:10px;background:#f1f4ee"></div>'}</td>
<td style="vertical-align:middle;font-size:15px;line-height:1.4;color:#1d2b1f"><b style="font-weight:600">${hs(x.ad)}</b><br><span style="color:#66725f;font-size:13px">${x.adet} adet × ${tlS(x.birim)}</span></td>
<td align="right" style="vertical-align:middle;white-space:nowrap;padding-left:12px;font-size:15px;font-weight:bold;color:#1d2b1f">${tlS(x.birim * x.adet)}</td></tr></table></td></tr>`).join('');
    const guven = [['🔒', 'Güvenli ödeme', '3D Secure ile kart, havale/EFT'], ['🚚', kargoBedava ? 'Kargo ücretsiz' : 'Hızlı kargo', kargoBedava ? 'Bu sepette kargo ücreti yok' : `${tlS(esik)} ve üzeri ücretsiz`], ['↩', '14 gün iade', 'Teslimattan itibaren cayma hakkı']];
    const govde = `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${hs(ad0 ? ad0 + ', ' : '')}sepetinizdeki ${adet > 1 ? adet + ' ürün' : 'ürün'} sizin için ayrıldı; kaldığınız yerden tamamlayabilirsiniz.</div>
<p style="margin:0 0 6px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#1f6b3a;font-weight:bold">Sepetiniz hazır</p>
<h1 style="font-size:24px;line-height:1.3;margin:0 0 12px;color:#1d2b1f">${ad0 ? hs(ad0) + ', ü' : 'Ü'}rünleriniz sizi bekliyor</h1>
<p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#3c4a3e">Ödeme adımında bıraktığınız ürünleri sizin için sakladık. Aşağıdaki düğmeyle sepetiniz ve bilgileriniz dolu olarak açılır; siparişinizi birkaç dokunuşla tamamlayabilirsiniz.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #eef1ea">${urunler}</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:10px 0 4px;font-size:15px">
<tr><td style="padding:4px 0;color:#3c4a3e">Ara toplam</td><td align="right" style="padding:4px 0">${tlS(ara)}</td></tr>
${IL.filter((r) => r.tutar > 0).map((r) => `<tr><td style="padding:4px 0;color:#1f6b3a">${hs(r.baslik)}${r.kod ? ` <span style="color:#66725f;font-size:13px">(${hs(r.kod)})</span>` : ''}</td><td align="right" style="padding:4px 0;color:#1f6b3a;white-space:nowrap">−${tlS(r.tutar)}</td></tr>`).join('')}
<tr><td style="padding:4px 0;color:#3c4a3e">Kargo</td><td align="right" style="padding:4px 0;color:${kargoBedava ? '#1f6b3a' : '#3c4a3e'}">${kargoBedava ? 'Ücretsiz' : tlS(kargoT)}</td></tr>
<tr><td style="padding:10px 0 0;font-weight:bold;font-size:17px;border-top:1px solid #e6eadf">${ind > 0 ? 'Ödeyeceğiniz tutar' : 'Toplam'}</td><td align="right" style="padding:10px 0 0;font-weight:bold;font-size:17px;border-top:1px solid #e6eadf">${tlS(odenecek)}</td></tr></table>
${ind > 0 ? `<p style="margin:8px 0 0;font-size:13px;color:#66725f">İndirimler sepetiniz açıldığında ödeme sayfasında yeniden uygulanır${IL.some((r) => r.kod) ? '; kupon kodunuz sepetinize eklenmiş olarak gelir' : ''}.</p>` : ''}
${!kargoBedava && kalan > 0 ? `<p style="margin:12px 0 0;padding:10px 14px;background:#f3faf5;border:1px solid #d9eedf;border-radius:10px;font-size:14px;color:#1f6b3a">Sepetinize ${tlS(kalan)} tutarında ürün eklerseniz kargo ücretsiz olur.</p>` : ''}
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:24px 0 8px"><tr><td align="center"><a href="${link}" style="display:block;background:#1f6b3a;color:#ffffff;text-decoration:none;font-weight:bold;font-size:17px;padding:16px 22px;border-radius:12px;text-align:center">Siparişimi tamamla</a></td></tr></table>
<div style="height:14px"></div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f9f5;border-radius:12px"><tr>${guven.map(([i, b, k]) => `<td width="33%" valign="top" style="padding:14px 10px;text-align:center;font-size:13px;line-height:1.4;color:#3c4a3e"><div style="font-size:20px;line-height:1">${i}</div><b style="display:block;margin:6px 0 2px;color:#1d2b1f">${b}</b>${k}</td>`).join('')}</tr></table>
<p style="margin:20px 0 0;font-size:14px;line-height:1.6;color:#3c4a3e">Ürünlerle ilgili sorunuz varsa bu e-postaya yanıt verebilir${MZ.tel ? ` ya da <a href="tel:${hs(String(MZ.tel).replace(/\s/g, ''))}" style="color:#1f6b3a;font-weight:bold">${hs(MZ.tel)}</a> numarasından bize ulaşabilir` : ''}siniz.</p>`;
    const r = await pazarlamaEpostasi(env, { kime: t.eposta, konu: (ad0 ? ad0 + ', s' : 'S') + 'epetinizdeki ürünler sizi bekliyor', govde, alt: elle ? '' : `Bu e-postayı ticari ileti onayı verdiğiniz için aldınız. <a href="${await ayrilmaBaglantisi(env, t.eposta)}" style="color:#66725f">Listeden ayrıl</a><br>` });
    t.eposta_durum = { t: new Date().toISOString(), ok: r.ok, hata: r.hata || null, ...(r.iz ? { iz: r.iz } : {}) }; iletisimEkle(t, { kanal: 'eposta', ok: !!r.ok, hata: r.hata || null, ...(r.iz ? { iz: r.iz } : {}), kime: t.eposta, konu: (ad0 ? ad0 + ', s' : 'S') + 'epetinizdeki ürünler sizi bekliyor', govde: govde.slice(0, 12000), elle: !!elle });
  }
  await env.SIPARIS.put('terk:' + t.sid, JSON.stringify(t), { expirationTtl: TTL });
  const d = kanal === 'sms' ? t.sms_durum : t.eposta_durum; return d.ok ? { ok: true } : { ok: false, hata: d.hata };
}
// Zamanlanmış: izinli müşterilere terk edildikten belirli süre sonra bir kez kurtarma e-postası (ayar: pz:ayar.terk_oto)
export async function terkOtomatik(env, ayar, BASE = null) {
  const a = ayar || {}; if (!a.aktif) return; const sa = Math.max(1, Math.min(72, +a.saat || 2)) * 3600e3;
  const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'terk:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
  let n = 0;
  for (const k of ad) { if (n >= 40) break; const t = await env.SIPARIS.get(k, 'json'); if (!t || t.durum !== 'acik' || t.eposta_durum || t.oto_denendi) continue;
    const yas = Date.now() - Date.parse(t.son); if (yas < sa || yas > 7 * 864e5) continue;
    t.oto_denendi = new Date().toISOString(); const r = await kurtarmaGonder(env, t, 'eposta', false, BASE); if (!r.ok) await env.SIPARIS.put(k, JSON.stringify(t), { expirationTtl: TTL }); n++; }
}

// Panel: GET /abandoned-carts → { data: [...], ozet: { ay: { terk, kurtarilan, oran, ciro, urun } } }
// GET /abandoned-carts/:sid (ayrıntı + kurtarma bağlantısı + izinler), POST /abandoned-carts/:sid/email|sms
export async function terkApi(req, env, p, j, BASE) {
  const md = p.match(/^\/abandoned-carts\/([a-z0-9]{8,40})(\/(email|sms|whatsapp|not))?$/);
  if (md) { const t = await env.SIPARIS.get('terk:' + md[1], 'json'); if (!t) return j({ hata: 'Sepet bulunamadı.' }, 404);
    if (md[3] === 'not' && req.method === 'POST') { let v = {}; try { v = await req.json(); } catch (e) {} const m = String(v.metin || '').replace(/[\u0000-\u0008<>]/g, '').trim().slice(0, 1000); if (!m) return j({ hata: 'Yorum yazın.' }, 422);
      t.yorumlar = [{ t: new Date().toISOString(), metin: m, kim: temiz(v.kim, 60) || 'Personel' }, ...(t.yorumlar || [])].slice(0, 100); await env.SIPARIS.put('terk:' + t.sid, JSON.stringify(t), { expirationTtl: TTL }); return j({ data: t.yorumlar }); }
    if (md[3] === 'whatsapp' && req.method === 'POST') { let v = {}; try { v = await req.json(); } catch (e) {} // panelden WhatsApp açıldı: mesaj metni kayda geçer
      iletisimEkle(t, { kanal: 'whatsapp', ok: true, kime: t.tel, metin: String(v.metin || '').slice(0, 2000), elle: true }); t.wa_durum = { t: new Date().toISOString(), ok: true }; await env.SIPARIS.put('terk:' + t.sid, JSON.stringify(t), { expirationTtl: TTL }); return j({ data: { kaydedildi: true } }); }
    if (md[3] && req.method === 'POST') { const r = await kurtarmaGonder(env, t, md[3] === 'sms' ? 'sms' : 'eposta', true, BASE); return r.ok ? j({ data: { gonderildi: true } }) : j({ hata: r.hata }, 422); }
    if (req.method === 'GET' && BASE && (t.kalemler || []).some((x) => !x.gorsel)) { try { const K = await katalogOku(env); for (const x of t.kalemler) if (!x.gorsel) { const b = birimFiyat(x.anahtar, BASE, K); if (b && b.image) x.gorsel = b.image; } } catch (e) {} } // görseli olmayan eski kayıtlar
    if (req.method === 'GET' && BASE && t.durum === 'acik') { await terkFiyat(env, t, BASE); await env.SIPARIS.put('terk:' + t.sid, JSON.stringify(t), { expirationTtl: TTL }); } // güncel indirimli tutar
    if (req.method === 'GET') { const link = SITE + '/sepet/geri/' + (await kurtarmaAnahtari(env, t)), iz = await izinler(env, t.eposta, t.tel), uye = !!(await env.SIPARIS.get('uye:' + String(t.eposta || '').toLowerCase()));
      const durum = t.durum === 'acik' ? (Date.now() - Date.parse(t.son) > TERK_DK * 60000 ? 'terk' : 'odemede') : t.durum;
      for (const x of t.iletisim || []) if (x.iz) x.izd = await epostaIzOku(env, x.iz).catch(() => null); if (t.eposta_durum && t.eposta_durum.iz) t.eposta_durum.izd = await epostaIzOku(env, t.eposta_durum.iz).catch(() => null); // açıldı / tıklandı
      return j({ data: { ...t, durum, link, izin: iz, uye } }); }
    return j({ hata: 'yöntem' }, 405); }
  if (p !== '/abandoned-carts' || req.method !== 'GET') return null;
  const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'terk:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
  const L = []; for (let i = 0; i < Math.min(ad.length, 900); i += 50) L.push(...(await Promise.all(ad.slice(i, i + 50).map((k) => env.SIPARIS.get(k, 'json')))).filter(Boolean)); const simdi = Date.now();
  const durum = (t) => t.durum === 'acik' ? (simdi - Date.parse(t.son) > TERK_DK * 60000 ? 'terk' : 'odemede') : t.durum;
  const ham = L.map((t) => ({ ...t, durum: durum(t) })).filter((t) => t.durum !== 'tamamlandi').sort((a, b) => String(b.son).localeCompare(String(a.son)));
  const gor = new Map(), data = []; // en yeni kayıt kalır; aynı e-posta ya da telefonun daha eski açık sepetleri ona katılır
  for (const t of ham) { if (t.durum === 'kurtarildi') { data.push(t); continue; } const ks = [String(t.eposta || '').toLowerCase(), telNo(t.tel) && 't' + telNo(t.tel)].filter(Boolean), v0 = ks.map((x) => gor.get(x)).find(Boolean);
    if (v0) { v0.birlesen = (v0.birlesen || 1) + 1; if (String(t.ilk) < String(v0.ilk)) v0.ilk = t.ilk; ks.forEach((x) => gor.set(x, v0)); continue; } ks.forEach((x) => gor.set(x, t)); data.push(t); }
  const ay0 = new Date(); ay0.setDate(1); ay0.setHours(0, 0, 0, 0);
  const A = data.filter((t) => Date.parse(t.ilk) >= +ay0 && t.durum !== 'odemede'), K = A.filter((t) => t.durum === 'kurtarildi');
  const ozet = { terk: A.length, kurtarilan: K.length, oran: A.length ? Math.round(K.length / A.length * 1000) / 10 : 0, ciro: Math.round(K.reduce((s, t) => s + (+t.ciro || 0), 0) * 100) / 100, urun: K.reduce((s, t) => s + (+t.adet || 0), 0), bekleyen_tutar: Math.round(A.filter((t) => t.durum === 'terk').reduce((s, t) => s + (+t.toplam || 0), 0) * 100) / 100 };
  return j({ data: data.slice(0, 500), ozet: { ay: ozet } });
}
