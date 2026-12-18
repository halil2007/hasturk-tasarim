// Günlük tedarikçi özeti (kullanıcı isteği, 18 Aralık 2026): fide (Perlit Market / HG Fide), Serinova saksı ve canlı bitki
// takiplerinin son raporları her gün bir e-postada (olay "tedarik_ozet", bildirim adresine). Fideler en üstte, ayrı bölümde.
// Her bölüm: Tohum Express'te otomatik yapılanlar + diğer sitede elle güncellenecekler. Değişiklik olmayan günde de gider.
// Saat: Panel › Ayarlar › Otomasyonlar (tedarik_ozet_saat, TSİ, varsayılan 9). Kapatılırsa (tedarik_ozet: false) modüller
// eskisi gibi değişiklik olduğu gün kendi e-postalarını gönderir.
// "Son e-postadan bu yana yeni tarama yok" ayrımı için gönderilen raporların tarihi SON anahtarında tutulur (tekrar listelenmez).
import { epostaOlay } from './eposta.js';
import { RAPOR as FIDE } from './fide-esitle.js';
import { RAPOR as SERINOVA } from './serinova-takip.js';
import { RAPOR as BITKIM } from './bitkim-takip.js';

export const SON = 'tedarik-ozet:son';
export const ozetAcik = (a) => !a || a.tedarik_ozet !== false;

const isaretle = (r, onceki, hepsi) => (r ? { ...r, yeniler: r.yeni, yeni: hepsi || r.tarih !== onceki } : null);

export async function tedarikOzet(env, opt = {}) {
  if (!env || !env.SIPARIS) return null;
  const a = opt.ayar || {}; if (!ozetAcik(a) && !opt.zorla) return null;
  const tr = new Date((opt.simdi || Date.now()) + 3 * 36e5), gun = tr.toISOString().slice(0, 10), saat = tr.getUTCHours();
  const S = (await env.SIPARIS.get(SON, 'json')) || {};
  if (!opt.zorla && (S.gun === gun || saat < Math.min(23, Math.max(0, +(a.tedarik_ozet_saat ?? 9) || 0)))) return null;
  const [f, s, b] = await Promise.all([FIDE, SERINOVA, BITKIM].map((k) => env.SIPARIS.get(k, 'json').catch(() => null)));
  if (!f && !s && !b) return null; // bu sitede takip edilen tedarikçi yok (ör. Toprak Karışımları)
  const v = { gun, fide: isaretle(f, S.fide, opt.zorla), serinova: isaretle(s, S.serinova, opt.zorla), bitkim: isaretle(b, S.bitkim, opt.zorla) };
  const r = await (opt.bildir || ((x) => epostaOlay(env, 'tedarik_ozet', x, false, opt.zorla ? { elle: true } : undefined)))(v);
  if (!opt.zorla) await env.SIPARIS.put(SON, JSON.stringify({ gun, fide: f && f.tarih, serinova: s && s.tarih, bitkim: b && b.tarih, t: new Date().toISOString() }));
  return { v, r };
}
