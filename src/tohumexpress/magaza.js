// Mağaza bilgileri ve kargo eşiği/ücreti (Ayarlar › Mağaza bilgileri, Ayarlar › Kargo): KV "ayar:magaza".
// Sayfalar yayın betiğiyle varsayılan değerlerle üretilir; değer değişince sunucu HTML'i gönderirken metinleri ve hesap sabitlerini günceller.
// Sipariş, ödeme, kupon hesapları da buradaki değerleri kullanır (AKTIF canlı bağlantı).
export const VARSAYILAN = { esik: 975, kargo: 110, tel: '0505 118 29 29', wa: '0505 118 29 29', eposta: 'info@hasturkgubre.com.tr', adres: 'Kızılcaali Mah., Karakoçan Çıkmazı Sk. No:7/1, 34540 Çatalca / İstanbul', calisma: 'Hafta içi 09:00–18:00', instagram: '', facebook: '', youtube: '', tiktok: '' };
export let AKTIF = { ...VARSAYILAN };
let BEL = null, BT = 0;
export const magazaAdi = (host) => /ilaclamapompasi/.test(String(host || '')) ? 'İlaçlama Pompası' : 'Tohum Express';
export async function magazaAyar(env, taze) {
  if (!taze && BEL && Date.now() - BT < 30e3) return BEL;
  let k = {}; try { k = (env && env.SIPARIS && (await env.SIPARIS.get('ayar:magaza', 'json'))) || {}; } catch (e) {}
  BEL = { ...VARSAYILAN, ...k }; BT = Date.now(); AKTIF = BEL; return BEL;
}
const tlS = (n) => (+n).toLocaleString('tr-TR', { maximumFractionDigits: 2 });
const rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const telRakam = (t) => String(t || '').replace(/\D/g, '').replace(/^90/, '').replace(/^0/, '');
// Sayfa HTML'inde varsayılanları güncel değerlerle değiştirir (değişen alan yoksa dokunmaz)
export function magazaUygula(h, m) {
  if (!m) return h; const V = VARSAYILAN;
  if (+m.esik !== V.esik) {
    h = h.replace(/(\b|>)975(\s*TL)/g, '$1' + tlS(m.esik) + '$2').replace(/((?:[<>]=?|===?)\s*)975\b(?!\.)/g, '$1' + (+m.esik)).replace(/ESIK = 975/g, 'ESIK = ' + (+m.esik)).replace(/value="975"/g, 'value="' + (+m.esik) + '"');
  }
  if (+m.kargo !== V.kargo) {
    h = h.replace(/KARGO = 110\b/g, 'KARGO = ' + (+m.kargo)).replace(/\?\s*110\s*:\s*0\b/g, '? ' + (+m.kargo) + ' : 0').replace(/\?\s*0\s*:\s*110\b/g, '? 0 : ' + (+m.kargo)).replace(/\b110(\s*TL)/g, tlS(m.kargo) + '$1').replace(/value="110"/g, 'value="' + (+m.kargo) + '"');
  }
  if (m.tel && m.tel !== V.tel) { const r = telRakam(m.tel); h = h.replace(new RegExp(rx(V.tel), 'g'), () => gv(m.tel)).replace(/tel:\+?9?0?5051182929/g, 'tel:+90' + r).replace(/05051182929/g, '0' + r).replace(/\+90 505 118 29 29/g, () => '+90 ' + gv(m.tel).replace(/^\+?9?0\s*/, '').replace(/^0/, '')); }
  if (m.wa && m.wa !== V.wa) { const r = telRakam(m.wa); h = h.replace(/wa\.me\/905051182929/g, 'wa.me/90' + r).replace(/905051182929/g, '90' + r); }
  if (m.eposta && m.eposta !== V.eposta) h = h.replace(new RegExp(rx(V.eposta), 'g'), () => gv(m.eposta));
  if (m.adres && m.adres !== V.adres) h = h.replace(new RegExp(rx(V.adres), 'g'), () => gv(m.adres)).replace(/Kızılcaali Mahallesi Karakoçan Çıkmazı Sk\. No:7\/1 34540 Çatalca \/ İstanbul/g, () => gv(m.adres)).replace(/Kızılcaali Mah\. Karakoçan Çıkmazı Sk\. No:7\/1, Çatalca \/ İstanbul/g, () => gv(m.adres));
  if (m.calisma && m.calisma !== V.calisma) h = h.replace(new RegExp(rx(V.calisma), 'g'), () => gv(m.calisma));
  return h;
}
// Sayfaya (HTML ve betik dizgeleri) yerleşen mağaza bilgisi: $ desenleri işlenmez (fonksiyonlu değiştirme), ' \ & kaldırılır
const gv = (x) => String(x == null ? '' : x).replace(/['\\&]/g, '');
const temiz = (x, n) => String(x == null ? '' : x).replace(/[<>"`\u0000-\u001f]/g, '').trim().slice(0, n);
// Panel: GET/PUT /settings/store
export async function magazaApi(req, env, p, j) {
  if (p !== '/settings/store') return null;
  if (req.method === 'GET') return j({ data: { ...(await magazaAyar(env, true)), varsayilan: VARSAYILAN } });
  if (req.method !== 'PUT') return j({ hata: 'yöntem' }, 405);
  let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const a = { ...((await env.SIPARIS.get('ayar:magaza', 'json')) || {}) };
  if (v.esik !== undefined) { const n = Math.round(+String(v.esik).replace(',', '.') * 100) / 100; if (!(n >= 0 && n <= 100000)) return j({ hata: 'Ücretsiz kargo eşiği 0–100.000 TL olmalı.' }, 422); a.esik = n; }
  if (v.kargo !== undefined) { const n = Math.round(+String(v.kargo).replace(',', '.') * 100) / 100; if (!(n >= 0 && n <= 10000)) return j({ hata: 'Kargo ücreti 0–10.000 TL olmalı.' }, 422); a.kargo = n; }
  for (const [k, n] of [['tel', 30], ['wa', 30], ['eposta', 120], ['adres', 300], ['calisma', 120], ['instagram', 200], ['facebook', 200], ['youtube', 200], ['tiktok', 200]]) if (v[k] !== undefined) a[k] = temiz(v[k], n);
  // Mağaza adı ve logo (tema havuzu temalarında metin logo / logo görseli; boşsa temanın yer tutucusu)
  if (v.ad !== undefined) a.ad = temiz(v.ad, 60);
  if (v.logo !== undefined) { const l = temiz(v.logo, 300); if (l && !/^(https:\/\/[^\s"'<>]+|\/(?:gorsel|g|tohumexpress-foto)\/[^\s"'<>]+)$/.test(l)) return j({ hata: 'Logo adresi https:// ile ya da yüklenen görselin adresiyle başlamalı.' }, 422); a.logo = l; }
  if (a.tel !== undefined && a.tel && telRakam(a.tel).length !== 10) return j({ hata: 'Telefonu 10 haneli yazın (0XXX XXX XX XX).' }, 422);
  if (a.wa !== undefined && a.wa && telRakam(a.wa).length !== 10) return j({ hata: 'WhatsApp numarasını 10 haneli yazın.' }, 422);
  if (a.eposta && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(a.eposta)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
  await env.SIPARIS.put('ayar:magaza', JSON.stringify(a)); BEL = null;
  return j({ data: await magazaAyar(env, true) });
}
