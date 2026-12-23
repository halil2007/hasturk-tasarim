// KV veri katmanı. Anahtarlar:
//   urunler                 [ürün]                     ayar                     { ... }
//   bayi:<id>               bayi kaydı                 bayi-eposta:<eposta>     <id>
//   cari:<bid>              [hareket]                  bayi-siparis:<bid>       [sipariş id] (yeniden eskiye)
//   siparis:<id>            sipariş                    siparis-liste            [{ id, no, bid, firma, t, durum, yontem, genel }] (son 3000)
//   yonetici:<id>, yonetici-eposta:<eposta>            basvuru:<id>             başvuru (KV listesi)
//   gruplar                 [{ id, ad, aciklama, iskonto, marka_iskonto, ozel_fiyat }] bayi grubu = fiyat listesi
//   hatirlatma:son:<bid>    { gecikmis, yaklasan_vade } hatirlatma-kayit        [{ t, bid, firma, tur, tutar, kanal, sonuc }] (son 500)
//   kategoriler             [{ ad, sira, gorunur, gorsel, iskonto }] üst kategoriler (yoksa ürünlerden türetilir); iskonto: herkese varsayılan bayi iskontosu
//   etiket:<id>             { bid, ad, tur, boyut, t, sid, b64 } bayinin yüklediği kargo etiketi (bağlanmamışsa 7 gün sonra silinir)
//   siparis-no:<no>         <sipariş id>               odeme-ref:<ref>          { tip:'siparis'|'cari', no, sid, bid, tahsilat_id, tutar, durum, islendi }
//   tedarikci:<id>, tedarikci-eposta:<eposta>          tsiparis:<id>            tedarikçi alt siparişi (TS-<no>-<n>)
//   tsiparis-liste          [{ id, siparis_no, sid, tedarikci_id, t, durum, toplam_alis }]  tcari:<tid> [hareket] tedarikçiye borç (gönderilen alt sipariş) ve ödeme
//   hareket:<ters zaman>    { t, kim:{tip,id,ad}, olay, hedef, detay } kim ne yaptı kaydı (365 gün)
//   adres:iller, adres:<plaka>  PTT il / ilçe / mahalle listesi (Tohum Express ile aynı)
import { yeniId, temiz } from './yardimci.js';

export const VARSAYILAN_AYAR = {
  firma: 'HasTürk Gübre', unvan: '', telefon: '', eposta: '', adres: '', vergi_dairesi: '', vergi_no: '', kdv_varsayilan: 20, min_siparis: 0, kargo: { ucret: 0, esik: 0 },
  havale_acik: true, kart_acik: true, havale: { hesaplar: [] }, stok_engel: false, cari_onay: 'elle',
  hatirlatma: { acik: true, once_gun: 3, tekrar_gun: 7, sms: true },
  sms: { kullanici: '', sifre: '', baslik: '' },
  duyuru: '',
  dropship_kargo_ucreti: 0, dropship_etiket_ucreti: 0,
  tahsilat: { acik: false, adres: '', anahtar: '' }, // HasTürk Tahsilat entegrasyonu (anahtar şifreli saklanır)
};
export async function ayarOku(env) {
  const a = (await env.BAYI.get('ayar', 'json')) || {};
  return { ...VARSAYILAN_AYAR, ...a, kargo: { ...VARSAYILAN_AYAR.kargo, ...(a.kargo || {}) }, havale: { ...VARSAYILAN_AYAR.havale, ...(a.havale || {}) }, hatirlatma: { ...VARSAYILAN_AYAR.hatirlatma, ...(a.hatirlatma || {}) }, sms: { ...VARSAYILAN_AYAR.sms, ...(a.sms || {}) }, tahsilat: { ...VARSAYILAN_AYAR.tahsilat, ...(a.tahsilat || {}) } };
}
export const gruplarOku = async (env) => (await env.BAYI.get('gruplar', 'json')) || [];
export const gruplarYaz = (env, G) => env.BAYI.put('gruplar', JSON.stringify(G));
export async function grupAl(env, b) { if (!b || !b.grup) return null; return (await gruplarOku(env)).find((g) => g.id === b.grup) || null; }
export const urunlerOku = async (env) => (await env.BAYI.get('urunler', 'json')) || [];
// Üst kategori kaydı: KV'de olmayan (yeni ürünle gelen) kategori sona eklenir; ürün sayısı yönetimde hesaplanır
export async function kategorilerOku(env, U = null) {
  const K = ((await env.BAYI.get('kategoriler', 'json')) || []).filter((k) => k && k.ad).map((k, i) => ({ ad: String(k.ad), sira: +k.sira || i + 1, gorunur: k.gorunur !== false, gorsel: k.gorsel || '', iskonto: k.iskonto == null || k.iskonto === '' ? null : Math.min(100, Math.max(0, +k.iskonto || 0)) }));
  U = U || (await urunlerOku(env));
  const var_ = new Set(K.map((k) => k.ad));
  for (const u of U) { const a = u.kategori || 'Diğer'; if (!var_.has(a)) { var_.add(a); K.push({ ad: a, sira: K.length + 1, gorunur: true, gorsel: '', iskonto: null }); } }
  return K.sort((a, b) => a.sira - b.sira);
}
export const kategorilerYaz = (env, K) => env.BAYI.put('kategoriler', JSON.stringify(K));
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
  const ozet = { id: s.id, no: s.no, bid: s.bid, firma: s.firma, t: s.t, durum: s.durum, yontem: s.yontem, genel: s.toplam.genel, adet: s.toplam.adet, gonderim: (s.teslimat && s.teslimat.tip) || 'bayi', ...(s.odeme && s.odeme.durum === 'kontrol' ? { kontrol: true } : {}), ...(s.tedarikci ? { ted: s.tedarikci } : {}) };
  const L = (await env.BAYI.get('siparis-liste', 'json')) || [], i = L.findIndex((x) => x.id === s.id);
  if (i >= 0) L[i] = ozet; else L.unshift(ozet);
  await env.BAYI.put('siparis-liste', JSON.stringify(L.slice(0, 3000)));
  if (yeni) { await env.BAYI.put('siparis-no:' + s.no, s.id); const B = (await env.BAYI.get('bayi-siparis:' + s.bid, 'json')) || []; B.unshift(s.id); await env.BAYI.put('bayi-siparis:' + s.bid, JSON.stringify(B.slice(0, 2000))); }
}
export async function siparisNo(env) {
  const n = (+(await env.BAYI.get('sayac:siparis')) || 1000) + 1; await env.BAYI.put('sayac:siparis', String(n));
  return 'B' + new Date().getUTCFullYear() + '-' + String(n).padStart(6, '0');
}
export async function kayitEkle(env, anahtar, x, sinir = 500) { const L = (await env.BAYI.get(anahtar, 'json')) || []; L.unshift(x); await env.BAYI.put(anahtar, JSON.stringify(L.slice(0, sinir))); }
// Sipariş numarasından sipariş (yeni siparişlerde dizin anahtarı; eskilerde liste taraması)
export async function siparisNoIle(env, no) {
  no = String(no || '').trim().toUpperCase().slice(0, 30); if (!no) return null;
  let id = await env.BAYI.get('siparis-no:' + no);
  if (!id) { const L = (await env.BAYI.get('siparis-liste', 'json')) || []; const x = L.find((o) => o.no === no); id = x && x.id; }
  return id ? siparisOku(env, id) : null;
}
// Kim ne yaptı: ekleme yapılır, değiştirilmez; 365 gün tutulur
export async function hareketYaz(env, kim, olay, hedef = null, detay = null) {
  const t = Date.now(), x = { t, kim: { tip: kim.tip, id: kim.id || '', ad: String(kim.ad || '').slice(0, 120) }, olay: String(olay).slice(0, 300), hedef: hedef || null, detay: detay || null };
  await env.BAYI.put('hareket:' + yeniId(t), JSON.stringify(x), { expirationTtl: 365 * 86400 });
  return x;
}
export const tedarikciOku = (env, id) => env.BAYI.get('tedarikci:' + temiz(id, 40), 'json');
export async function tedarikciYaz(env, x) { await env.BAYI.put('tedarikci:' + x.id, JSON.stringify(x)); if (x.eposta) await env.BAYI.put('tedarikci-eposta:' + ep(x.eposta), x.id); }
export async function tedarikciler(env) {
  const L = []; let c;
  do { const r = await env.BAYI.list({ prefix: 'tedarikci:', cursor: c }); const P = await Promise.all(r.keys.map((k) => env.BAYI.get(k.name, 'json'))); for (const b of P) if (b) L.push(b); c = r.list_complete ? null : r.cursor; } while (c);
  return L.sort((a, b) => String(a.ad).localeCompare(String(b.ad), 'tr'));
}
export const tsiparisOku = (env, id) => env.BAYI.get('tsiparis:' + temiz(id, 60), 'json');
export async function tsiparisYaz(env, x) {
  await env.BAYI.put('tsiparis:' + x.id, JSON.stringify(x));
  const oz = { id: x.id, siparis_no: x.siparis_no, sid: x.sid, tedarikci_id: x.tedarikci_id, t: x.t, durum: x.durum, toplam_alis: x.toplam_alis, toplam_alis_kdvli: x.toplam_alis_kdvli, adet: x.satirlar.reduce((a, k) => a + k.adet, 0) };
  const L = (await env.BAYI.get('tsiparis-liste', 'json')) || [], i = L.findIndex((o) => o.id === x.id);
  if (i >= 0) L[i] = oz; else L.unshift(oz);
  await env.BAYI.put('tsiparis-liste', JSON.stringify(L.slice(0, 5000)));
}
export const tcariOku = async (env, tid) => (await env.BAYI.get('tcari:' + tid, 'json')) || [];
export async function tcariEkle(env, tid, h) { const H = await tcariOku(env, tid), x = { id: yeniId(), t: Date.now(), borc: 0, alacak: 0, aciklama: '', ref: null, ...h }; H.push(x); await env.BAYI.put('tcari:' + tid, JSON.stringify(H)); return x; }
