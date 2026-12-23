// Entegrasyon API: başka bir sistem (ör. HasTürk Bayi) sunucudan sunucuya ödeme linki açar, durumunu sorar; ödeme sonucu imzalı
// dönüş adresiyle ve imzalı bildirimle (webhook) o sisteme iletilir. Kart bilgisi yalnız bizim ödeme sayfamızda girilir.
// Ayarlar panelden girilir (Ayarlar › Entegrasyonlar). API anahtarı KV'de diğer sırlar gibi şifreli durur; Bearer karşılaştırması
// SHA-256 özetiyle, sabit zamanlı yapılır. Anahtar yalnız oluşturulduğu / yenilendiği anda bir kez gösterilir.
import { json, hata, temiz, telNo, epostaMi, yuvarla, tutarEsit, istemciIp, rastgele, b64url, hex, ozet, hmacHex, esitMi, tl } from './yardimci.js';
import { marka as markaBul, pos as posBul, posHazir, sifrele, sifreCoz, tahsilatOku, tahsilatKaydet, tahsilatOlustur } from './veri.js';
import { denetim } from './guvenlik.js';

export const ENT_KEY = 'ayar:entegrasyonlar';
const ODENMIS = ['odendi', 'iade', 'kismi_iade', 'iptal'];
const ODENEBILIR = ['bekliyor', 'basarisiz'];
export const BILDIRIM_DURUMLARI = ['odendi', 'basarisiz', 'iade', 'kismi_iade', 'iptal'];
// Bildirim gönderim ayarı (testlerde bekleme süreleri kısaltılır)
export const BILDIRIM = { zamanAsimi: 8000, bekleme: [1000, 3000] };

export async function entegrasyonlar(env) { return (await env.TAHSILAT.get(ENT_KEY, 'json')) || []; }
const kaydet = (env, L) => env.TAHSILAT.put(ENT_KEY, JSON.stringify(L));
const ozetHex = async (s) => hex(await ozet('SHA-256', s));
export const anahtarUret = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
const HOST_RE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

// POS'un taksit tablosundaki en yüksek taksit (taksit kapalıysa 1)
const posEnCok = (P) => Math.max(1, ...(P && P.taksit && P.taksit.acik ? (P.taksit.secenekler || []).map((x) => +x.n).filter((n) => n >= 2 && n <= 12) : []));

// Bayiye peşin fiyatına taksit yapılmaz: taksit yalnız vade farkıyla (POS'taki banka oranı müşteriye yansır). Oranı 0 olan taksit atlanır.
export function vadePlani(P, enCok, tutar) {
  const S = [];
  for (const x of P && P.taksit && P.taksit.acik ? P.taksit.secenekler || [] : []) {
    const n = +x.n, oran = Math.round(Math.max(0, Math.min(60, +x.oran || 0)) * 100) / 100;
    if (!(n >= 2 && n <= 12 && n <= enCok) || !(oran > 0) || S.some((z) => z.n === n)) continue;
    S.push({ n, oran, toplam: Math.round(tutar * (1 + oran / 100) * 100) / 100 });
  }
  S.sort((a, b) => a.n - b.n);
  return S.length ? { tur: 'vade', tek: true, secenekler: S } : null;
}

// Panelde gösterilecek hâl (sır yok)
export const entDisa = (e) => ({ id: e.id, ad: e.ad, marka: e.marka, pos: e.pos, taksit: e.taksit === 'vade' ? 'vade' : 'tek', taksit_en_cok: e.taksit === 'vade' ? +e.taksit_en_cok || 0 : 1, sure_dk: e.sure_dk, hostlar: e.hostlar || [], bildirim_url: e.bildirim_url || '', aktif: !!e.aktif, anahtar_tarih: e.anahtar_tarih || null, olusturma: e.olusturma, guncelleme: e.guncelleme || null });

// Panelden gelen değerleri doğrular; hata metni ya da temiz alanlar döner
export async function entDogrula(env, v, eski) {
  const ad = temiz(v.ad ?? (eski && eski.ad), 60); if (ad.length < 2) return { hata: 'Entegrasyon adını yazın.' };
  const M = await markaBul(env, String(v.marka ?? (eski && eski.marka) ?? '')); if (!M || M.aktif === false) return { hata: 'Marka seçin.' };
  const P = await posBul(env, String(v.pos ?? (eski && eski.pos) ?? '')); if (!P || !posHazir(P)) return { hata: 'Açık ve bilgileri tam bir POS seçin.' };
  if (!(P.markalar || ['*']).includes('*') && !(P.markalar || []).includes(M.kod)) return { hata: 'Bu POS ' + M.ad + ' için tanımlı değil.' };
  const taksit = (v.taksit ?? (eski && eski.taksit)) === 'vade' ? 'vade' : 'tek';
  let enCok = 1;
  if (taksit === 'vade') {
    const pm = posEnCok(P); if (pm < 2) return { hata: 'Seçilen POS hesabında taksit kapalı; yalnız tek çekim seçilebilir.' };
    const ham = v.taksit_en_cok ?? (eski && eski.taksit_en_cok); enCok = ham === '' || ham == null || +ham === 0 ? pm : parseInt(ham, 10);
    if (!(enCok >= 2 && enCok <= 12)) return { hata: 'En çok taksit 2 ile 12 arasında olmalı.' };
    if (enCok > pm) return { hata: 'Bu POS hesabında en çok ' + pm + ' taksit açık.' };
    if (!vadePlani(P, enCok, 100)) return { hata: 'Bu POS hesabında vade farkı oranı tanımlı taksit yok. Bayiye peşin fiyatına taksit yapılmaz; önce POS hesabında oranları girin.' };
  }
  const sure = v.sure_dk ?? (eski && eski.sure_dk), sure_dk = sure === '' || sure == null ? 60 : parseInt(sure, 10);
  if (!(sure_dk >= 5 && sure_dk <= 10080)) return { hata: 'Link geçerliliği 5 dakika ile 7 gün (10080 dk) arasında olmalı.' };
  const hl = v.hostlar ?? (eski && eski.hostlar) ?? [], ham = Array.isArray(hl) ? hl : String(hl).split(/[\s,;]+/);
  const hostlar = [...new Set(ham.map((x) => String(x || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')).filter(Boolean))];
  if (!hostlar.length) return { hata: 'En az bir izinli dönüş adresi (alan adı) yazın.' };
  if (hostlar.length > 10) return { hata: 'En çok 10 dönüş adresi yazılabilir.' };
  for (const h of hostlar) if (!HOST_RE.test(h)) return { hata: 'Geçersiz alan adı: ' + h.slice(0, 80) };
  const b = String(v.bildirim_url ?? (eski && eski.bildirim_url) ?? '').trim();
  if (b) { let u; try { u = new URL(b); } catch (e) { return { hata: 'Bildirim adresi geçersiz.' }; } if (u.protocol !== 'https:' || u.username || u.password || b.length > 300) return { hata: 'Bildirim adresi https:// ile başlamalı.' }; }
  return { ad, marka: M.kod, pos: P.id, taksit, taksit_en_cok: enCok, sure_dk, hostlar, bildirim_url: b, aktif: v.aktif != null ? !!v.aktif : eski ? !!eski.aktif : true };
}

// ---- Panel uçları (worker.js panelApi içinden; yetki orada denetlenir) ----
export async function entPanel(env, req, kul, p, v) {
  const L = await entegrasyonlar(env);
  if (p === '/entegrasyonlar') return json({ liste: L.map(entDisa) });
  if (p === '/entegrasyon') {
    let e = v.id ? L.find((x) => x.id === v.id) : null; if (v.id && !e) return hata('Entegrasyon bulunamadı.', 404);
    const d = await entDogrula(env, v, e); if (d.hata) return hata(d.hata);
    const yeni = !e, simdi = new Date().toISOString(); let anahtar = null;
    if (yeni) { anahtar = anahtarUret(); e = { id: 'ent-' + rastgele(4), olusturma: simdi, anahtar: await sifrele(env, anahtar), anahtar_ozet: await ozetHex(anahtar), anahtar_tarih: simdi }; L.push(e); }
    const once = yeni ? null : entDisa(e);
    Object.assign(e, d, { guncelleme: simdi });
    await kaydet(env, L);
    await denetim(env, req, kul, yeni ? 'entegrasyon_ekle' : 'entegrasyon_guncelle', { entegrasyon: e.id, entegrasyon_ad: e.ad, once, sonra: entDisa(e) });
    return json({ ok: true, entegrasyon: entDisa(e), anahtar });
  }
  const r = p.match(/^\/entegrasyon\/(ent-[a-f0-9]{8})\/anahtar$/);
  if (r) {
    const e = L.find((x) => x.id === r[1]); if (!e) return hata('Entegrasyon bulunamadı.', 404);
    const anahtar = anahtarUret(); e.anahtar = await sifrele(env, anahtar); e.anahtar_ozet = await ozetHex(anahtar); e.anahtar_tarih = new Date().toISOString();
    await kaydet(env, L); await denetim(env, req, kul, 'entegrasyon_anahtar', { entegrasyon: e.id, entegrasyon_ad: e.ad });
    return json({ ok: true, anahtar });
  }
  return hata('Bulunamadı', 404);
}

// ---- Dış API ----
// Kötüye kullanım sınırı: dakikada n istek (anahtar başına ad: 'ip' ya da entegrasyon kimliği)
async function sinir(env, ad, n) { const k = 'hiz:ent:' + ad + ':' + Math.floor(Date.now() / 60000), s = +(await env.TAHSILAT.get(k)) || 0; if (s >= n) return true; await env.TAHSILAT.put(k, String(s + 1), { expirationTtl: 120 }); return false; }
async function kimlik(env, req) {
  const m = String(req.headers.get('Authorization') || '').match(/^Bearer\s+([A-Za-z0-9_-]{20,100})$/); if (!m) return null;
  const oz = await ozetHex(m[1]); let bulunan = null;
  for (const e of await entegrasyonlar(env)) if (e.anahtar_ozet && esitMi(oz, e.anahtar_ozet) && !bulunan) bulunan = e; // hepsiyle karşılaştırılır (zamanlama farkı olmasın)
  return bulunan && bulunan.aktif ? bulunan : null;
}
const refAnahtar = async (e, ref) => 'entref:' + e.id + ':' + (await ozetHex(ref)).slice(0, 40);
const govde = async (req) => { const t = await req.text(); if (t.length > 8000) return null; try { const v = JSON.parse(t || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch (e) { return null; } };
const durumKodu = (t) => (ODENEBILIR.includes(t.durum) && t.link && t.link.son && Date.parse(t.link.son) <= Date.now() ? 'suresi_doldu' : t.durum);
const linkUrl = (u, t) => u.origin + '/o/' + t.id + '/' + t.link.tok;

export async function entApi(env, ctx, req, u) {
  const p = u.pathname, m = req.method;
  if (await sinir(env, 'ip:' + istemciIp(req), 120)) return hata('Çok fazla istek.', 429);
  const e = await kimlik(env, req); if (!e) return hata('API anahtarı geçersiz.', 401);
  if (await sinir(env, e.id, 300)) return hata('Çok fazla istek.', 429);
  if (p === '/api/entegrasyon/odeme-linki' && m === 'POST') return linkAc(env, req, u, e);
  const r = p.match(/^\/api\/entegrasyon\/odeme\/([0-9a-z]{15})$/);
  if (r && m === 'GET') {
    const t = await tahsilatOku(env, r[1]); if (!t || !t.entegrasyon || t.entegrasyon.id !== e.id) return hata('Ödeme bulunamadı.', 404);
    return json(durumGovde(t));
  }
  return hata('Bulunamadı', 404);
}
export const durumGovde = (t) => { const o = t.odeme || null, c = yuvarla(t.cekilen || 0); return { id: t.id, ref: t.entegrasyon.ref, durum: durumKodu(t), tutar: t.tutar, vade_farki: o ? yuvarla(t.vade_farki || 0) : 0, cekilen: c, odenen: c, odeme_tarihi: o ? o.tarih : null, taksit: o ? +o.taksit || 1 : null, kart_son4: o && o.kart ? String(o.kart).slice(-4) : null }; };

async function linkAc(env, req, u, e) {
  const v = await govde(req); if (!v) return hata('Geçersiz JSON gövdesi.');
  if (typeof v.ref !== 'string' && typeof v.ref !== 'number') return hata('ref zorunlu.');
  const ref = temiz(v.ref, 100); if (!ref || ref.length > 64 || ref !== String(v.ref).trim()) return hata('ref 1–64 karakter olmalı (denetim karakteri ya da < > içeremez).');
  const tutar = typeof v.tutar === 'number' ? v.tutar : typeof v.tutar === 'string' && /^\d+(\.\d{1,2})?$/.test(v.tutar.trim()) ? +v.tutar : NaN;
  if (!Number.isFinite(tutar) || !(tutar > 0) || Math.abs(tutar * 100 - Math.round(tutar * 100)) > 1e-6 || tutar > 5e6) return hata('tutar 0’dan büyük, en çok 2 ondalıklı ve 5.000.000 TL’yi aşmayan bir sayı olmalı.');
  if (v.aciklama != null && String(v.aciklama).length > 200) return hata('aciklama en çok 200 karakter olabilir.');
  const mu = v.musteri && typeof v.musteri === 'object' ? v.musteri : {};
  const musteri = { ad: temiz(mu.ad, 80), tel: telNo(mu.tel), eposta: epostaMi(mu.eposta) ? String(mu.eposta).trim().toLowerCase().slice(0, 200) : '' };
  if (musteri.ad.length < 2) return hata('musteri.ad zorunlu.');
  let du; try { du = new URL(String(v.donus_url || '')); } catch (x) { return hata('donus_url geçersiz.'); }
  if (du.protocol !== 'https:' || du.username || du.password || String(v.donus_url).length > 500 || !(e.hostlar || []).includes(du.hostname.toLowerCase()) || du.port) return hata('donus_url https olmalı ve izinli dönüş adreslerinden birinde olmalı.');
  const P = await posBul(env, e.pos), M = await markaBul(env, e.marka);
  if (!P || !posHazir(P) || !M || M.aktif === false) return hata('Entegrasyonun POS ya da marka ayarı şu an kullanılamıyor.', 503);
  const tt = yuvarla(tutar), rk = await refAnahtar(e, ref), eskiId = await env.TAHSILAT.get(rk), eski = eskiId && (await tahsilatOku(env, eskiId));
  if (eski && eski.entegrasyon && eski.entegrasyon.id === e.id) {
    if (ODENMIS.includes(eski.durum)) return json({ hata: 'Bu sipariş (ref) için ödeme zaten alınmış.', id: eski.id, durum: eski.durum }, 409);
    if (['3d', 'kontrol'].includes(eski.durum)) {
      if (tutarEsit(eski.tutar, tt)) return json({ ok: true, id: eski.id, url: linkUrl(u, eski), son: eski.link.son });
      return json({ hata: 'Bu sipariş için ödeme işlemde; tutar şu an değiştirilemez.', id: eski.id, durum: eski.durum }, 409);
    }
    const gecerli = durumKodu(eski) !== 'suresi_doldu' && ODENEBILIR.includes(eski.durum);
    if (gecerli && tutarEsit(eski.tutar, tt)) {
      if (eski.entegrasyon.donus_url !== du.toString()) { eski.entegrasyon.donus_url = du.toString(); await tahsilatKaydet(env, eski); }
      // Önceki deneme başarısızsa sonuç sayfası yerine doğrudan ödeme formu açılsın (yoksa sayfa yeniden bayiye yönlendirirdi)
      return json({ ok: true, id: eski.id, url: linkUrl(u, eski) + (eski.durum === 'basarisiz' ? '?tekrar=1' : ''), son: eski.link.son });
    }
    if (gecerli) { eski.durum = 'link_iptal'; eski.gecmis.push({ t: new Date().toISOString(), kim: e.ad, olay: 'Link iptal edildi', detay: 'Aynı sipariş (' + ref + ') için yeni tutarla link istendi: ' + tl(eski.tutar) + ' → ' + tl(tt) }); await tahsilatKaydet(env, eski); }
  }
  // Taksit: yalnız tek çekim ya da vade farkıyla taksit (peşin fiyatına taksit yok)
  const plan = e.taksit === 'vade' ? vadePlani(P, Math.min(+e.taksit_en_cok || 12, posEnCok(P)), tt) : null;
  const t = await tahsilatOlustur(env, { kanal: 'link', tutar: tt, marka: M.kod, pos: P.id, taksit_en_cok: plan ? plan.secenekler[plan.secenekler.length - 1].n : 1, vade: 'musteri', plan, musteri, aciklama: temiz(v.aciklama, 200), referans: ref.slice(0, 64),
    olusturan: { id: e.id, ad: e.ad, tur: 'entegrasyon' }, entegrasyon: { id: e.id, ad: e.ad, ref, donus_url: du.toString() }, link: { tok: rastgele(16), son: new Date(Date.now() + (+e.sure_dk || 60) * 60000).toISOString() } });
  t.gecmis.push({ t: t.t, kim: e.ad, olay: 'Ödeme linki oluşturuldu (entegrasyon)', detay: tl(tt) + ' · ' + P.ad + ' · sipariş ' + ref + ' · ' + (plan ? 'vade farkıyla en çok ' + t.taksit_en_cok + ' taksit' : 'tek çekim') });
  await tahsilatKaydet(env, t); await env.TAHSILAT.put(rk, t.id, { expirationTtl: 400 * 86400 });
  await denetim(env, req, { id: e.id, ad: e.ad }, 'entegrasyon_link', { tahsilat: t.id, no: t.no, tutar: tt, pos: P.id, marka: M.kod, ref });
  return json({ ok: true, id: t.id, url: linkUrl(u, t), son: t.link.son });
}

// ---- Dönüş: ödeme sonucu sayfasından bayi sitesine imzalı yönlendirme ----
export async function donusAdresi(env, t) {
  if (!t || !t.entegrasyon || !t.entegrasyon.donus_url) return null;
  const e = (await entegrasyonlar(env)).find((x) => x.id === t.entegrasyon.id); if (!e || !e.anahtar) return null;
  let u; try { u = new URL(t.entegrasyon.donus_url); } catch (x) { return null; }
  if (u.protocol !== 'https:' || !(e.hostlar || []).includes(u.hostname.toLowerCase())) return null; // izinli adresler sonradan değiştiyse yönlendirilmez
  const anahtar = await sifreCoz(env, e.anahtar); if (!anahtar) return null;
  const durum = durumKodu(t), ts = String(Math.floor(Date.now() / 1000)), ref = t.entegrasyon.ref;
  for (const [k, x] of [['id', t.id], ['ref', ref], ['durum', durum], ['ts', ts], ['imza', await hmacHex('SHA-256', anahtar, `${t.id}|${ref}|${durum}|${ts}`)]]) u.searchParams.set(k, x);
  return u.toString();
}

// ---- Bildirim (webhook): durum odendi / basarisiz / iade / kismi_iade / iptal olunca bir kez (deneme ve iade toplamına göre) ----
// Kayıttan önce çağrılır: işaret aynı kayda yazılır, gönderim kayıttan sonra arka planda yapılır.
export function bildirimHazirla(t) {
  if (!t || !t.entegrasyon || !BILDIRIM_DURUMLARI.includes(t.durum)) return null;
  const isaret = t.durum + '|' + (t.son_deneme || '') + '|' + yuvarla(t.iade_toplam || 0);
  if (t.entegrasyon.bildirilen === isaret) return null;
  t.entegrasyon.bildirilen = isaret;
  return { id: t.id, entId: t.entegrasyon.id, govde: { ...durumGovde(t), ts: Math.floor(Date.now() / 1000) } };
}
export function bildirimGonder(env, ctx, b) {
  if (!b) return;
  const is = bildirimCalistir(env, b).catch(() => {});
  if (ctx && ctx.waitUntil) ctx.waitUntil(is); else return is;
}
const uyu = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());
async function bildirimCalistir(env, b) {
  const e = (await entegrasyonlar(env)).find((x) => x.id === b.entId); if (!e || !e.bildirim_url) return;
  const anahtar = await sifreCoz(env, e.anahtar); if (!anahtar) return;
  const g = b.govde, ham = JSON.stringify({ id: g.id, ref: g.ref, durum: g.durum, tutar: g.tutar, vade_farki: g.vade_farki, cekilen: g.cekilen, ts: g.ts }), imza = await hmacHex('SHA-256', anahtar, ham);
  const denemeler = []; let ok = false;
  for (let i = 0; i < 3 && !ok; i++) {
    if (i) await uyu(BILDIRIM.bekleme[i - 1] || 0);
    const ac = new AbortController(), z = setTimeout(() => ac.abort(), BILDIRIM.zamanAsimi);
    try { const r = await fetch(e.bildirim_url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Imza': imza, 'User-Agent': 'HasTurk-Tahsilat/1' }, body: ham, signal: ac.signal, redirect: 'manual' }); ok = r.status >= 200 && r.status < 300; denemeler.push('HTTP ' + r.status); }
    catch (x) { denemeler.push(x && x.name === 'AbortError' ? 'zaman aşımı' : 'bağlantı hatası'); }
    finally { clearTimeout(z); }
  }
  const t = await tahsilatOku(env, b.id); if (!t) return;
  t.gecmis.push({ t: new Date().toISOString(), kim: e.ad, olay: ok ? 'Bayi bildirimi gönderildi' : 'Bayi bildirimi gönderilemedi', detay: 'Durum ' + g.durum + ' · ' + denemeler.map((x, i) => (i + 1) + '. deneme: ' + x).join(', ') });
  await tahsilatKaydet(env, t);
}
