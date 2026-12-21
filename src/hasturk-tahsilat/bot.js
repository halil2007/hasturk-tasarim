// Cloudflare Turnstile bot doğrulaması. Anahtarlar ve hangi sayfada çalışacağı panelden (Ayarlar) girilir.
import { ayar, sifreCoz } from './veri.js';
import { istemciIp, esc } from './yardimci.js';

export const TS_HOST = 'https://challenges.cloudflare.com';
export const BOT_YERLERI = { giris: 'Personel girişi', odeme: 'Müşteri ödeme sayfası' };

// Sayfada widget gösterilecekse site anahtarını döner, yoksa ''
export async function botSiteAnahtari(env, yer) {
  const b = (await ayar(env)).bot || {};
  return b.acik && b.site_key && b.gizli && b[yer] !== false ? b.site_key : '';
}
// Turnstile yanıtını Cloudflare'e sorar. Kapalıysa ya da bu sayfa için seçilmemişse geçer.
export async function botDogrula(env, req, token, yer) {
  const b = (await ayar(env)).bot || {};
  if (!(b.acik && b.site_key && b.gizli) || b[yer] === false) return { ok: true };
  return tokenSor(await sifreCoz(env, b.gizli), token, req);
}
export async function tokenSor(gizli, token, req) {
  if (!token) return { ok: false, mesaj: 'Lütfen “Ben robot değilim” doğrulamasını tamamlayın.' };
  const fd = new FormData(); fd.set('secret', gizli); fd.set('response', String(token).slice(0, 2048)); if (req) fd.set('remoteip', istemciIp(req));
  try {
    const r = await fetch(TS_HOST + '/turnstile/v0/siteverify', { method: 'POST', body: fd }), x = await r.json();
    if (x.success) return { ok: true };
    const k = x['error-codes'] || [];
    return { ok: false, kodlar: k, mesaj: k.includes('invalid-input-secret') ? 'Bot doğrulama gizli anahtarı hatalı.' : k.includes('timeout-or-duplicate') ? 'Doğrulamanın süresi doldu; yeniden doğrulayın.' : 'Bot doğrulaması başarısız. Sayfayı yenileyip tekrar deneyin.' };
  } catch (e) { return { ok: false, mesaj: 'Bot doğrulama servisine ulaşılamadı. Biraz sonra tekrar deneyin.' }; }
}
// Form içine konacak widget (Turnstile, formun içine cf-turnstile-response gizli alanını kendisi ekler)
export const botWidget = (siteKey, n) => siteKey ? `<div class="cf-turnstile" data-sitekey="${esc(siteKey)}" data-language="tr" data-theme="light" data-size="flexible" style="margin:0 0 16px"></div><script nonce="${n}" src="${TS_HOST}/turnstile/v0/api.js" async defer></script>` : '';
