// Türkiye il / ilçe / mahalle doğrulaması (PTT verisi, Tohum Express ile aynı). KV: "adres:iller" [[plaka, il]], "adres:<plaka>" { ilçe: [[mahalle, posta kodu]] }.
// Veri KV'de yoksa (yerel deneme, eski kurulum) serbest metin kabul edilir.
import { temiz } from './yardimci.js';

const trK = (s) => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim();
export async function illerOku(env) { return (await env.BAYI.get('adres:iller', 'json')) || null; }

// a: { il, ilce, mahalle, adres, posta_kodu? } → { ok, deger:{ il, ilce, mahalle, posta_kodu, adres } } | { hata }
export async function adresDogrula(env, a, { adresZorunlu = true, adresSinir = 400 } = {}) {
  a = a || {};
  const ham = { il: temiz(a.il, 40), ilce: temiz(a.ilce, 60), mahalle: temiz(a.mahalle, 100), posta_kodu: temiz(a.posta_kodu, 10).replace(/\D/g, ''), adres: temiz(a.adres, adresSinir) };
  if (adresZorunlu && !ham.adres) return { hata: 'Açık adresi yazın.' };
  const I = await illerOku(env);
  if (!I) return { ok: true, deger: ham };
  const il = I.find(([, ad]) => trK(ad) === trK(ham.il)); if (!il) return { hata: 'İl seçin.' };
  const D = (await env.BAYI.get('adres:' + String(il[0]).padStart(2, '0'), 'json')) || {};
  const ilceAd = Object.keys(D).find((x) => trK(x) === trK(ham.ilce)); if (!ilceAd) return { hata: 'İlçe seçin (' + il[1] + ').' };
  const mh = (D[ilceAd] || []).find(([m]) => trK(m) === trK(ham.mahalle)); if (!mh) return { hata: 'Mahalle seçin (' + ilceAd + ').' };
  return { ok: true, deger: { il: il[1], ilce: ilceAd, mahalle: mh[0], posta_kodu: String(mh[1] || ''), adres: ham.adres } };
}
