// Fide eşitleme uyarıları (kullanıcı isteği, 27 Aralık 2026): Perlit Market turu başarısız ya da eksik, ikas mağazasına yazılamadı
// (giriş hatası dahil), 26 saattir başarılı tam tur yok, güvenlik denetimi yazmayı durdurdu → bildirim adresine e-posta (olay "fide_uyari").
// Aynı sorun için 12 saatte en fazla bir e-posta. Son uyarılar KV'de (UYARI): { kod: { t, baslik, ayrinti, gonderildi } }; panelde görünür.
import { epostaOlay } from './eposta.js';

export const UYARI = 'fide-uyari:son', UYARI_ARA = 12 * 36e5;

export async function fideUyar(env, kod, baslik, ayrinti, opt = {}) {
  if (!env || !env.SIPARIS) return false;
  const simdi = opt.simdi || Date.now();
  let S = {}; try { S = (await env.SIPARIS.get(UYARI, 'json')) || {}; } catch (e) {}
  const o = S[kod] || {}, gonder = !o.gonderildi || simdi - o.gonderildi >= UYARI_ARA;
  S[kod] = { t: simdi, baslik, ayrinti: String(ayrinti || '').slice(0, 600), gonderildi: gonder ? simdi : o.gonderildi, ilk: o.ilk && !o.cozuldu ? o.ilk : simdi };
  try { await env.SIPARIS.put(UYARI, JSON.stringify(S)); } catch (e) {}
  if (gonder) await (opt.bildir || ((v) => epostaOlay(env, 'fide_uyari', v)))({ kod, baslik, ayrinti: S[kod].ayrinti, t: new Date(simdi).toISOString() });
  return gonder;
}
// Sorun giderildi: panelde "çözüldü" görünür; e-posta aralığı korunur (12 saat içinde aynı sorun yeniden e-posta göndermez)
export async function fideUyariKapat(env, kod, opt = {}) {
  if (!env || !env.SIPARIS) return;
  let S = {}; try { S = (await env.SIPARIS.get(UYARI, 'json')) || {}; } catch (e) { return; }
  if (!S[kod] || S[kod].cozuldu) return;
  S[kod] = { ...S[kod], cozuldu: opt.simdi || Date.now() };
  try { await env.SIPARIS.put(UYARI, JSON.stringify(S)); } catch (e) {}
}
