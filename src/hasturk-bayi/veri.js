// KV veri katmanı. Anahtarlar:
//   urunler                 [ürün]                     ayar                     { ... }
//   bayi:<id>               bayi kaydı                 bayi-eposta:<eposta>     <id>
//   cari:<bid>              [hareket]                  bayi-siparis:<bid>       [sipariş id] (yeniden eskiye)
//   siparis:<id>            sipariş                    siparis-liste            [{ id, no, bid, firma, t, durum, yontem, genel }] (son 3000)
//   yonetici:<id>, yonetici-eposta:<eposta>            basvuru:<id>             başvuru (KV listesi)
//   gruplar                 [{ id, ad, aciklama, iskonto, marka_iskonto, ozel_fiyat }] bayi grubu = fiyat listesi
//   hatirlatma:son:<bid>    { gecikmis, yaklasan_vade } hatirlatma-kayit        [{ t, bid, firma, tur, tutar, kanal, sonuc }] (son 500)
import { yeniId, temiz } from './yardimci.js';

export const VARSAYILAN_AYAR = {
  firma: 'HasTürk Gübre', unvan: '', telefon: '', eposta: '', adres: '', vergi_dairesi: '', vergi_no: '', kdv_varsayilan: 20, min_siparis: 0, kargo: { ucret: 0, esik: 0 },
  havale_acik: true, kart_acik: true, havale: { hesaplar: [] }, stok_engel: false, cari_onay: 'elle',
  hatirlatma: { acik: true, once_gun: 3, tekrar_gun: 7, sms: true },
  sms: { kullanici: '', sifre: '', baslik: '' },
  duyuru: '',
};
export async function ayarOku(env) {
  const a = (await env.BAYI.get('ayar', 'json')) || {};
  return { ...VARSAYILAN_AYAR, ...a, kargo: { ...VARSAYILAN_AYAR.kargo, ...(a.kargo || {}) }, havale: { ...VARSAYILAN_AYAR.havale, ...(a.havale || {}) }, hatirlatma: { ...VARSAYILAN_AYAR.hatirlatma, ...(a.hatirlatma || {}) }, sms: { ...VARSAYILAN_AYAR.sms, ...(a.sms || {}) } };
}
export const gruplarOku = async (env) => (await env.BAYI.get('gruplar', 'json')) || [];
export const gruplarYaz = (env, G) => env.BAYI.put('gruplar', JSON.stringify(G));
export async function grupAl(env, b) { if (!b || !b.grup) return null; return (await gruplarOku(env)).find((g) => g.id === b.grup) || null; }
export const urunlerOku = async (env) => (await env.BAYI.get('urunler', 'json')) || [];
export const urunlerYaz = (env, U) => env.BAYI.put('urunler', JSON.stringify(U));

export const ep = (x) => String(x || '').trim().toLowerCase().slice(0, 190);
export const bayiOku = (env, id) => env.BAYI.get('bayi:' + temiz(id, 40), 'json');
export async function bayiYaz(env, b) { await env.BAYI.put('bayi:' + b.id, JSON.stringify(b)); if (b.eposta) await env.BAYI.put('bayi-eposta:' + ep(b.eposta), b.id); }
export async function bayiler(env) {
  const L = []; let c;
  do { const r = await env.BAYI.list({ prefix: 'bayi:', cursor: c }); const P = await Promise.all(r.keys.map((k) => env.BAYI.get(k.name, 'json'))); for (const b of P) if (b) L.push(b); c = r.list_complete ? null : r.cursor; } while (c);
  return L.sort((a, b) => String(a.firma).localeCompare(String(b.firma), 'tr'));
}
export const cariOku = async (env, bid) => (await env.BAYI.get('cari:' + bid, 'json')) || [];
export async function cariEkle(env, bid, h) {
  const H = await cariOku(env, bid), x = { id: yeniId(), t: Date.now(), borc: 0, alacak: 0, vade: null, aciklama: '', ref: null, ...h };
  H.push(x); await env.BAYI.put('cari:' + bid, JSON.stringify(H)); return x;
}

export const siparisOku = (env, id) => env.BAYI.get('siparis:' + temiz(id, 40), 'json');
export async function siparisYaz(env, s, yeni = false) {
  await env.BAYI.put('siparis:' + s.id, JSON.stringify(s));
  const ozet = { id: s.id, no: s.no, bid: s.bid, firma: s.firma, t: s.t, durum: s.durum, yontem: s.yontem, genel: s.toplam.genel, adet: s.toplam.adet };
  const L = (await env.BAYI.get('siparis-liste', 'json')) || [], i = L.findIndex((x) => x.id === s.id);
  if (i >= 0) L[i] = ozet; else L.unshift(ozet);
  await env.BAYI.put('siparis-liste', JSON.stringify(L.slice(0, 3000)));
  if (yeni) { const B = (await env.BAYI.get('bayi-siparis:' + s.bid, 'json')) || []; B.unshift(s.id); await env.BAYI.put('bayi-siparis:' + s.bid, JSON.stringify(B.slice(0, 2000))); }
}
export async function siparisNo(env) {
  const n = (+(await env.BAYI.get('sayac:siparis')) || 1000) + 1; await env.BAYI.put('sayac:siparis', String(n));
  return 'B' + new Date().getUTCFullYear() + '-' + String(n).padStart(6, '0');
}
export async function kayitEkle(env, anahtar, x, sinir = 500) { const L = (await env.BAYI.get(anahtar, 'json')) || []; L.unshift(x); await env.BAYI.put(anahtar, JSON.stringify(L.slice(0, sinir))); }
