// Tohum Express × Kargonomi entegrasyonu (sunucu tarafı; Cloudflare Worker / Node 18+).
// Belge: https://www.kargonomi.com.tr/help/api-dokumantasyonu/kargonomi-api/
//
// Akış:
//   1) siparisToGonderi(siparis, ayar)  → POST /shipments           (taslak gönderi)
//   2) fiyatlar(id)                     → GET  /shipment-price-comparison/{id}
//   3) onayla(id, firmaId|-1)           → POST /confirm-shipping-price  (-1 = en ucuz firma otomatik)
//   4) etiket(id)                       → GET  /shipments/{id}/barcode?format=pdf  (base64 PDF)
//   5) Kargonomi durum değişince webhook (shipment.updated) → webhookDogrula + durumEsle → sipariş güncellenir
//
// API anahtarı koda yazılmaz: Worker gizli değişkeni (KARGONOMI_TOKEN) ya da panel ayarından gelir.

export const KARGONOMI_URL = 'https://app.kargonomi.com.tr/api/v1';

// Kargonomi gönderi durumu → Tohum Express sipariş durumu ve müşteriye giden bildirim
export const DURUM = {
  draft: { ad: 'Taslak', siparis: null, bildirim: null },
  ready: { ad: 'İşleme Hazır', siparis: 'hazirlaniyor', bildirim: null },
  webservice_order_creating: { ad: 'Kargo Siparişi Oluşturuluyor', siparis: 'hazirlaniyor', bildirim: null },
  webservice_order_created: { ad: 'Kargo Siparişi Oluşturuldu', siparis: 'hazirlaniyor', bildirim: null },
  webservice_order_failed: { ad: 'Kargo Sipariş Oluşturulamadı', siparis: 'hazirlaniyor', bildirim: null, uyari: true },
  webservice_checking_shipment: { ad: 'Kargo Kaydı Kontrol Ediliyor', siparis: 'hazirlaniyor', bildirim: null },
  webservice_shipment_started: { ad: 'Kargo Teslim Sürecinde', siparis: 'kargoda', bildirim: 'kargoya_verildi' },
  webservice_shipment_delivered: { ad: 'Kargo Teslim Edildi', siparis: 'teslim_edildi', bildirim: 'teslim_edildi' },
  webservice_shipment_not_delivered: { ad: 'Kargo Teslim Edilemedi', siparis: 'kargoda', bildirim: null, uyari: true },
  webservice_shipment_returning: { ad: 'Kargo Geri Geliyor', siparis: 'iade_yolda', bildirim: null, uyari: true },
  webservice_shipment_missing: { ad: 'Kargo Kayıp', siparis: 'kargoda', bildirim: null, uyari: true },
  request_for_cancellation: { ad: 'İptal Talebi Alındı', siparis: 'hazirlaniyor', bildirim: null },
  cancelled: { ad: 'Kargo İptal Edildi', siparis: 'hazirlaniyor', bildirim: null, uyari: true },
};
export const durumEsle = (status) => DURUM[status] || { ad: status, siparis: null, bildirim: null, uyari: true };

export class KargonomiHata extends Error {
  constructor(durum, govde, yol) {
    const alanlar = govde && govde.errors ? Object.entries(govde.errors).map(([k, v]) => `${k}: ${[].concat(v).join(', ')}`).join(' · ') : '';
    super(`Kargonomi ${durum} (${yol})${govde && govde.message ? ': ' + govde.message : ''}${alanlar ? ' — ' + alanlar : ''}`);
    this.durum = durum; this.govde = govde; this.yol = yol;
  }
}

export class Kargonomi {
  constructor(token, { url = KARGONOMI_URL, fetchFn = (...a) => globalThis.fetch(...a) } = {}) { // fetch Workers'ta bağlamından koparılırsa "Illegal invocation" verir
    if (!token) throw new Error('Kargonomi API anahtarı tanımlı değil');
    this.token = token; this.url = url.replace(/\/$/, ''); this.fetch = fetchFn;
  }
  async istek(yontem, yol, govde, { form = false } = {}) {
    const h = { Authorization: `Bearer ${this.token}`, Accept: 'application/json' };
    let body;
    if (govde !== undefined) {
      if (form) { body = new FormData(); Object.entries(govde).forEach(([k, v]) => body.append(k, String(v))); }
      else { h['Content-Type'] = 'application/json'; body = JSON.stringify(govde); }
    }
    const r = await this.fetch(this.url + yol, { method: yontem, headers: h, body });
    if (r.status === 204) return null;
    const metin = await r.text();
    let veri = null; try { veri = metin ? JSON.parse(metin) : null; } catch (e) { veri = { message: metin.slice(0, 300) }; }
    if (!r.ok) throw new KargonomiHata(r.status, veri, `${yontem} ${yol}`);
    return veri;
  }
  // Gönderiler
  gonderiler(sayfa = 1) { return this.istek('GET', `/shipments?page=${sayfa}`); }
  gonderi(id) { return this.istek('GET', `/shipments/${id}`); }
  olustur(shipment) { return this.istek('POST', '/shipments', { shipment }); }
  guncelle(id, alanlar) { return this.istek('PATCH', `/shipments/${id}`, { shipment: alanlar }); }
  sil(id) { return this.istek('DELETE', `/shipments/${id}`); }
  fiyatlar(id) { return this.istek('GET', `/shipment-price-comparison/${id}`); }
  onayla(id, firmaId = -1) { return this.istek('POST', '/confirm-shipping-price', { shipment_id: id, shipping_provider_id: firmaId }, { form: true }); }
  iptal(id) { return this.istek('POST', '/shipments/cancel', { shipment_id: String(id) }); }
  etiket(id, { icerik = true, uyari = true, siparisNo = true } = {}) {
    const q = new URLSearchParams({ format: 'pdf', packageContentVisibility: icerik, warningVisibility: uyari, integratedOrderNoVisibility: siparisNo });
    return this.istek('GET', `/shipments/${id}/barcode?${q}`);
  }
  // Adres kodları, depo, bakiye
  iller(ulke = 1) { return this.istek('GET', `/states/${ulke}`); }
  ilceler(ilId) { return this.istek('GET', `/cities/${ilId}`); }
  depoEkle(warehouse) { return this.istek('POST', '/warehouses', { warehouse }); }
  bakiye() { return this.istek('GET', '/user/credit'); }
  // Webhook
  webhooklar() { return this.istek('GET', '/webhooks'); }
  webhookEkle(url, ad = 'Tohum Express sipariş durumu') { return this.istek('POST', '/webhooks', { name: ad, url, event_type: 'shipment.updated', is_active: true }); }
  webhookSil(id) { return this.istek('DELETE', `/webhooks/${id}`); }
}

// ---------- Yardımcılar ----------
const kucuk = (t) => String(t || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/[şs]/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9]/g, '');

// 0532 123 45 67 / +90 532... → 5321234567 (Kargonomi 10 hane ister)
export function telefon10(t) {
  const d = String(t || '').replace(/\D/g, '');
  const s = d.length > 10 ? d.slice(-10) : d;
  if (!/^5\d{9}$/.test(s) && !/^[2-4]\d{9}$/.test(s)) throw new Error(`Telefon 10 haneli olmalı: "${t}"`);
  return s;
}

// T.C. kimlik no (11 hane, kontrol haneleri) ve vergi no (10 hane, Gelir İdaresi algoritması) doğrulaması.
// Geçersiz numara Kargonomi'de gönderiyi durdurur (422); bu yüzden yalnız geçerliyse gönderilir.
export function tcknGecerli(t) {
  const d = String(t || ''); if (!/^[1-9]\d{10}$/.test(d)) return false;
  const n = [...d].map(Number), tek = n[0] + n[2] + n[4] + n[6] + n[8], cift = n[1] + n[3] + n[5] + n[7];
  return ((tek * 7 - cift) % 10 + 10) % 10 === n[9] && n.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === n[10];
}
export function vknGecerli(v) {
  const d = String(v || ''); if (!/^\d{10}$/.test(d)) return false;
  let top = 0;
  for (let i = 0; i < 9; i++) { const x = (+d[i] + 9 - i) % 10; let y = (x * 2 ** (9 - i)) % 9; if (x !== 0 && y === 0) y = 9; top += y; }
  return (10 - (top % 10)) % 10 === +d[9];
}

// İl / ilçe adını Kargonomi kimliğine çevirir. liste: [{id, name}] (GET /states veya /cities yanıtı)
export function adresKimligi(liste, ad) {
  const L = Array.isArray(liste) ? liste : (liste && liste.data) || [];
  const k = kucuk(ad);
  const x = L.find((e) => kucuk(e.name) === k) || L.find((e) => kucuk(e.name).startsWith(k) || k.startsWith(kucuk(e.name)));
  if (!x) throw new Error(`Kargonomi adres listesinde bulunamadı: "${ad}"`);
  return Number(x.id);
}

// Desi tahmini. Ürün desisi tanımlıysa o kullanılır; yoksa paket boyutundan kural ile tahmin edilir.
// (Panel › Ayarlar › Kargo › Desi kuralları ile değiştirilebilir.)
export const DESI_KURAL = { litreToprak: 0.45, litreSivi: 1, kg: 1, tohumPaketi: 0.1, fide: 1.5, enAz: 1 };
export function urunDesi(ad, secenek = '', tanimli = null, K = DESI_KURAL) {
  if (tanimli != null && tanimli !== '' && Number(tanimli) > 0) return Number(tanimli);
  const m = String(secenek || ad).match(/([\d.,]+)\s*(ml|lt|l|litre|kg|gr|g)\b/i);
  const sivi = /sıvı|sivi/i.test(ad);
  if (/fide/i.test(ad) && !/topra|torf/i.test(ad)) return K.fide;
  if (m) {
    const n = parseFloat(m[1].replace(',', '.')), b = m[2].toLowerCase();
    if (b === 'ml') return Math.max(0.3, n / 1000 * K.litreSivi);
    if (b === 'lt' || b === 'l' || b === 'litre') return n * (sivi ? K.litreSivi : K.litreToprak);
    if (b === 'kg') return n * K.kg;
    if (b === 'gr' || b === 'g') return n >= 500 ? n / 1000 * K.kg : K.tohumPaketi;
  }
  return K.tohumPaketi;
}
export function siparisDesi(kalemler, K = DESI_KURAL) {
  const t = kalemler.reduce((s, k) => s + urunDesi(k.ad, k.secenek, k.desi, K) * (k.adet || 1), 0);
  return Math.max(K.enAz, Math.ceil(t));
}

// Tohum Express siparişi → Kargonomi "shipment" gövdesi
// siparis: { no, musteri:{ad,eposta,telefon}, teslimat:{adres,il,ilce}, fatura:{tip:'bireysel'|'kurumsal', vkn?, tckn?, vergiDairesi?}, kalemler:[{ad,secenek,adet,desi}] }
// ayar:    { depoId?, gonderici?:{ad,eposta,vkn,vergiDairesi,telefon,adres,ilId,ilceId}, ilId(il adı → id), ilceId(il id, ilçe adı → id) }
export async function siparisToGonderi(siparis, ayar) {
  const m = siparis.musteri, t = siparis.teslimat, f = siparis.fatura || {};
  const ad = String(m.ad || '').trim().replace(/\s+/g, ' ');
  if (ad.split(' ').length < 2 || ad.length < 5) throw new Error('Alıcı adı en az iki kelime ve 5 karakter olmalı');
  const adres = `${t.adres}`.trim();
  if (adres.length < 10) throw new Error('Alıcı adresi en az 10 karakter olmalı');
  const ilId = await ayar.ilId(t.il), ilceId = await ayar.ilceId(ilId, t.ilce);
  const sh = {
    buyer_name: ad.slice(0, 255), buyer_phone: telefon10(m.telefon), buyer_address: adres.slice(0, 512),
    buyer_state_id: ilId, buyer_city_id: ilceId,
    packages: [{ desi: siparisDesi(siparis.kalemler, ayar.desiKural), content: `Sipariş ${siparis.no}`.slice(0, 255), barcode: String(siparis.no) }],
  };
  if (m.eposta) sh.buyer_email = m.eposta;
  const vn = f.tip === 'kurumsal' ? f.vkn : f.tckn;
  if (vn && (f.tip === 'kurumsal' ? vknGecerli(vn) || tcknGecerli(vn) : tcknGecerli(vn))) { sh.buyer_tax_number = vn; if (f.vergiDairesi) sh.buyer_tax_place = String(f.vergiDairesi).slice(0, 20); }
  if (ayar.depoId) sh.warehouse_id = Number(ayar.depoId);
  else {
    const g = ayar.gonderici; if (!g) throw new Error('Gönderici depo ya da gönderici bilgisi tanımlı değil');
    Object.assign(sh, { sender_name: g.ad, sender_email: g.eposta, sender_tax_number: g.vkn, sender_tax_place: g.vergiDairesi, sender_phone: telefon10(g.telefon), sender_address: g.adres, sender_state_id: g.ilId, sender_city_id: g.ilceId });
  }
  return sh;
}

// Webhook imzası: X-Webhook-Signature = HMAC-SHA256(ham gövde, gizli anahtar), onaltılık
export async function webhookDogrula(hamGovde, imza, gizli) {
  if (!imza || !gizli) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(gizli), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(hamGovde)));
  const hex = [...sig].map((b) => b.toString(16).padStart(2, '0')).join('');
  const a = hex, b = String(imza).trim().toLowerCase();
  if (a.length !== b.length) return false;
  let fark = 0; for (let i = 0; i < a.length; i++) fark |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return fark === 0;
}

// Webhook gövdesini siparişe uygulanacak değişikliğe çevirir. Aynı idempotency_key ikinci kez işlenmemeli.
export function webhookOlay(govde) {
  const s = govde && govde.shipment; if (!s) throw new Error('Webhook gövdesinde shipment yok');
  const d = durumEsle(s.status);
  return {
    anahtar: govde.meta && govde.meta.idempotency_key,
    gonderiId: s.id, siparisNo: s.ecommerce_provider_order_no || (s.shipment_packages && s.shipment_packages[0] && s.shipment_packages[0].barcode) || null,
    kargoDurumu: s.status, kargoDurumuAd: s.status_label || d.ad, siparisDurumu: d.siparis, bildirim: d.bildirim, uyari: !!d.uyari,
    firma: s.shipping_provider_name || null, takipNo: s.shipping_webservice_tracking_code || null, barkod: s.shipping_webservice_barcode || null,
    ucret: s.real_price || s.estimated_price || null,
  };
}

// Fiyat karşılaştırma yanıtını panelde gösterilecek listeye çevirir ("22.67 + KDV", "Hizmet Dışı Bölge", null)
export function fiyatListesi(yanit) {
  return ((yanit && yanit.shipping_provider_with_price) || []).map((x) => {
    const n = typeof x.price === 'string' ? parseFloat(x.price.replace(',', '.')) : x.price;
    return { id: Number(x.id), ad: x.name, kod: x.slug, fiyat: Number.isFinite(n) ? n : null, metin: x.price, hizmetDisi: /hizmet dışı/i.test(String(x.price || '')) };
  }).sort((a, b) => (b.id === -1) - (a.id === -1) || (a.fiyat == null) - (b.fiyat == null) || a.fiyat - b.fiyat);
}
