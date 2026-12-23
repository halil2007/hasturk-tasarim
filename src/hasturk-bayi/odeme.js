// HasTürk Tahsilat entegrasyonu: kartla ödeme linki, durum sorgusu, imzalı dönüş ve bildirim doğrulaması.
// Kart bilgisi bu sisteme hiç gelmez; bayi tahsilat sayfasında öder ve /odeme/donus adresine geri gelir.
// Sözleşme (tahsilat tarafı):
//   POST {T}/api/entegrasyon/odeme-linki  Bearer <anahtar>  { ref, tutar, aciklama, musteri:{ ad, tel, eposta }, donus_url } → { ok, id, url, son }
//   GET  {T}/api/entegrasyon/odeme/:id    Bearer <anahtar>  → { id, ref, durum, tutar, odenen, cekilen, vade_farki, odeme_tarihi, taksit, kart_son4 }
//   Dönüş: ?id=&ref=&durum=&ts=&imza=  imza = hex HMAC-SHA256(anahtar, `${id}|${ref}|${durum}|${ts}`)
//   Bildirim: POST ham gövde { id, ref, durum, tutar, ts }, X-Imza = hex HMAC-SHA256(anahtar, gövde)
// Tutar her zaman sunucudan sorgulanan durumdan alınır; sorgu/bildirimdeki tutara güvenilmez.
import { hmacHex, esitMi } from './yardimci.js';
import { sifreCoz } from './guvenlik.js';

export const TDURUM = { bekliyor: 'Ödeme bekleniyor', '3d': '3D doğrulamada', odendi: 'Ödendi', basarisiz: 'Başarısız', iptal: 'İptal', iade: 'İade edildi', kismi_iade: 'Kısmi iade', link_iptal: 'Link iptal', suresi_doldu: 'Süresi doldu', kontrol: 'Kontrol gerekli' };

// Ayar → bağlantı (anahtar çözülür; hiçbir yanıtta dönmez)
export async function baglanti(env, a) {
  const t = a.tahsilat || {};
  if (!t.acik || !t.adres || !t.anahtar) return null;
  const anahtar = await sifreCoz(env, t.anahtar);
  return anahtar ? { adres: String(t.adres).replace(/\/+$/, ''), anahtar } : null;
}
export const kartHazir = (a) => !!(a.tahsilat && a.tahsilat.acik && a.tahsilat.adres && a.tahsilat.anahtar);

async function cagir(b, yol, govde) {
  const ac = new AbortController(), z = setTimeout(() => ac.abort(), 15000);
  try {
    const r = await fetch(b.adres + yol, { method: govde ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + b.anahtar, 'Content-Type': 'application/json', Accept: 'application/json' }, body: govde ? JSON.stringify(govde) : undefined, signal: ac.signal });
    const d = await r.json().catch(() => ({}));
    return { durum: r.status, d };
  } catch (e) { return { durum: 0, d: { hata: 'Tahsilat sistemine ulaşılamadı.' } }; } finally { clearTimeout(z); }
}

export async function linkOlustur(b, { ref, tutar, aciklama, musteri, donus_url }) {
  const r = await cagir(b, '/api/entegrasyon/odeme-linki', { ref: String(ref).slice(0, 64), tutar: Math.round(tutar * 100) / 100, aciklama: String(aciklama || '').slice(0, 200), musteri, donus_url });
  if (r.durum === 200 && r.d && r.d.ok && r.d.url && /^https?:\/\//.test(r.d.url)) return { ok: true, id: String(r.d.id || ''), url: r.d.url, son: r.d.son || null };
  return { ok: false, hata: (r.d && r.d.hata) || (r.durum === 401 || r.durum === 403 ? 'Tahsilat anahtarı geçersiz.' : 'Ödeme linki oluşturulamadı.') };
}
export async function durumSorgula(b, id) {
  const r = await cagir(b, '/api/entegrasyon/odeme/' + encodeURIComponent(String(id).slice(0, 80)));
  if (r.durum === 200 && r.d && r.d.durum) return { ok: true, ...r.d };
  return { ok: false, durum_kodu: r.durum, hata: (r.d && r.d.hata) || 'Durum sorgulanamadı.' };
}
// Bağlantı testi: var olmayan bir ödemeyi sorgular; 404 = ulaşıldı ve anahtar kabul edildi
export async function baglantiTest(b) {
  const r = await cagir(b, '/api/entegrasyon/odeme/baglanti-testi-0');
  if (r.durum === 0) return { ok: false, mesaj: 'Tahsilat adresine ulaşılamadı.' };
  if (r.durum === 401 || r.durum === 403) return { ok: false, mesaj: 'Adrese ulaşıldı ama anahtar kabul edilmedi (' + r.durum + ').' };
  if (r.durum === 404 || r.durum === 200) return { ok: true, mesaj: 'Bağlantı ve anahtar doğru.' };
  return { ok: false, mesaj: 'Beklenmeyen yanıt: ' + r.durum };
}

export const donusImzaDogru = async (anahtar, q) => esitMi(await hmacHex('SHA-256', anahtar, `${q.id}|${q.ref}|${q.durum}|${q.ts}`), String(q.imza || '').toLowerCase());
export const govdeImzaDogru = async (anahtar, ham, imza) => esitMi(await hmacHex('SHA-256', anahtar, ham), String(imza || '').toLowerCase());
// ts saniye ya da milisaniye olabilir; 2 saatten eski ya da ileri tarihli dönüş reddedilir
export const zamanGecerli = (ts, simdi = Date.now()) => { let t = +ts; if (!(t > 0)) return false; if (t < 1e12) t *= 1000; return Math.abs(simdi - t) <= 2 * 3600e3; };
