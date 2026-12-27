// Günlük tedarikçi özeti (kullanıcı isteği, 18 Aralık 2026): fide (Perlit Market / HG Fide), Serinova saksı, canlı bitki ve Bahçe Kulesi (bahcekulesi.com)
// takiplerinin son raporları her gün bir e-postada (olay "tedarik_ozet", bildirim adresine). Fideler en üstte, ayrı bölümde.
// Her bölüm: otomatik yapılanlar (fidelerde Tohum Express, HasTürk ve Tarım Dünyası) + elle yapılacaklar. Değişiklik olmayan günde de gider.
// Saat: Panel › Ayarlar › Otomasyonlar (tedarik_ozet_saat, TSİ, varsayılan 9). Kapatılırsa (tedarik_ozet: false) modüller
// eskisi gibi değişiklik olduğu gün kendi e-postalarını gönderir.
// "Son e-postadan bu yana yeni tarama yok" ayrımı için gönderilen raporların tarihi SON anahtarında tutulur (tekrar listelenmez).
import { epostaOlay } from './eposta.js';
import { RAPOR as FIDE } from './fide-esitle.js';
import { RAPOR as SERINOVA } from './serinova-takip.js';
import { RAPOR as BITKIM } from './bitkim-takip.js';
import { DURUM as FIDE_IKAS } from './fide-ikas.js';
import { UYARI as FIDE_UYARI } from './fide-uyari.js';
import { RAPOR as BAHCEKULESI } from './bahcekulesi-esitle.js';

// HasTürk / Tarım Dünyası fide eşitlemesi (fide-ikas.js): son e-postadan bu yana yapılanlar, mağazada olmayan fideler, açık sorunlar
export function ikasOzet(I, U, sonT, simdi) {
  const kayit = ((I && I.kayit) || []).filter((x) => !sonT || x.t > Date.parse(sonT)).map((x) => ({ ad: `${x.magaza}: ${x.ad}`, sku: x.sku, d: x.d }));
  const E = new Map();
  for (const r of Object.values((I && I.son) || {})) for (const y of r.eksik || []) { const e = E.get(y.sku) || { sku: y.sku, ad: y.ad, fiyat: y.fiyat, m: [] }; e.m.push(r.ad); E.set(y.sku, e); }
  const eksik = [...E.values()].map((e) => ({ sku: e.sku, ad: e.ad, d: `${e.m.join(', ')}: yok · ${e.fiyat} TL` }));
  const sorun = Object.values(U || {}).filter((x) => x && !x.cozuldu && simdi - x.t < 86400e3).map((x) => ({ ad: x.baslik, d: String(x.ayrinti || '').slice(0, 160) }));
  return { kayit, eksik, sorun };
}

export const SON = 'tedarik-ozet:son';
export const ozetAcik = (a) => !a || a.tedarik_ozet !== false;

const isaretle = (r, onceki, hepsi) => (r ? { ...r, yeniler: r.yeni, yeni: hepsi || r.tarih !== onceki } : null);

export async function tedarikOzet(env, opt = {}) {
  if (!env || !env.SIPARIS) return null;
  const a = opt.ayar || {}; if (!ozetAcik(a) && !opt.zorla) return null;
  const tr = new Date((opt.simdi || Date.now()) + 3 * 36e5), gun = tr.toISOString().slice(0, 10), saat = tr.getUTCHours();
  const S = (await env.SIPARIS.get(SON, 'json')) || {};
  if (!opt.zorla && (S.gun === gun || saat < Math.min(23, Math.max(0, +(a.tedarik_ozet_saat ?? 9) || 0)))) return null;
  const [f, s, b, bh] = await Promise.all([FIDE, SERINOVA, BITKIM, BAHCEKULESI].map((k) => env.SIPARIS.get(k, 'json').catch(() => null)));
  if (!f && !s && !b && !bh) return null; // bu sitede takip edilen tedarikçi yok (ör. Toprak Karışımları)
  const v = { gun, fide: isaretle(f, S.fide, opt.zorla), serinova: isaretle(s, S.serinova, opt.zorla), bitkim: isaretle(b, S.bitkim, opt.zorla), ...(bh ? { bahcekulesi: isaretle(bh, S.bahcekulesi, opt.zorla) } : {}) };
  if (v.fide) { const [I, U] = await Promise.all([FIDE_IKAS, FIDE_UYARI].map((k) => env.SIPARIS.get(k, 'json').catch(() => null))); v.fide.ikas = ikasOzet(I, U, opt.zorla ? null : S.t, opt.simdi || Date.now()); }
  const r = await (opt.bildir || ((x) => epostaOlay(env, 'tedarik_ozet', x, false, opt.zorla ? { elle: true } : undefined)))(v);
  if (!opt.zorla) await env.SIPARIS.put(SON, JSON.stringify({ gun, fide: f && f.tarih, serinova: s && s.tarih, bitkim: b && b.tarih, bahcekulesi: bh && bh.tarih, t: new Date().toISOString() }));
  return { v, r };
}
