// Kargonomi modülünün çevrim dışı sınaması (gerçek API'ye gitmez; fetch taklit edilir).
// Kullanım: node scripts/tohumexpress-kargonomi-test.mjs
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Kargonomi, siparisToGonderi, siparisDesi, urunDesi, telefon10, adresKimligi, webhookDogrula, webhookOlay, fiyatListesi, durumEsle } from '../src/tohumexpress/kargonomi.js';

const IL = { data: [{ id: 34, name: 'İstanbul' }, { id: 6, name: 'Ankara' }] };
const ILCE = { data: [{ id: 828, name: 'Çatalca' }, { id: 830, name: 'Kadıköy' }] };
const cagri = [];
const sahte = async (url, o) => {
  cagri.push([o.method, url.replace('https://app.kargonomi.com.tr/api/v1', ''), o.headers, o.body]);
  const y = url.endsWith('/shipments') ? { id: 101, status: 'draft', status_label: 'Taslak' }
    : url.includes('price-comparison') ? { shipping_provider_with_price: [{ id: 4, name: 'Aras Kargo', slug: 'aras', price: '61.20 + KDV' }, { id: 7, name: 'PTT Kargo', slug: 'ptt', price: '54.90 + KDV' }, { id: 3, name: 'Kolay Gelsin', slug: 'kolaygelsin', price: 'Hizmet Dışı Bölge' }, { id: '-1', name: 'Otomatik', slug: 'otomatik', price: null }] }
    : url.includes('/states') ? IL : url.includes('/cities') ? ILCE : url.includes('/user/credit') ? { data: { credit: 122.8 } } : {};
  if (url.includes('/hata')) return new Response(JSON.stringify({ message: 'The given data was invalid.', errors: { buyer_phone: ['10 karakter olmalı'] } }), { status: 422 });
  return new Response(JSON.stringify(y), { status: 200 });
};
const K = new Kargonomi('deneme-anahtari', { fetchFn: sahte });

// Telefon, adres kimliği, desi
assert.equal(telefon10('0532 123 45 67'), '5321234567');
assert.equal(telefon10('+90 (553) 727 29 29'), '5537272929');
assert.throws(() => telefon10('12345'));
assert.equal(adresKimligi(IL, 'istanbul'), 34);
assert.equal(adresKimligi(ILCE, 'KADIKÖY'), 830);
assert.equal(urunDesi('Premium Fide Toprağı', '20 Lt'), 9);
assert.equal(urunDesi('HasTürk Sıvı Solucan Gübresi', '5 Lt'), 5);
assert.equal(urunDesi('HasTürk Katı Solucan Gübresi', '10 Kg'), 10);
assert.equal(urunDesi('Arzuman Nane Tohumu'), 0.1);
assert.equal(siparisDesi([{ ad: 'Arzuman Nane Tohumu', adet: 3 }]), 1);
assert.equal(siparisDesi([{ ad: 'Premium Fide Toprağı', secenek: '40 Lt', adet: 1 }, { ad: 'Domates Tohumu', adet: 2 }]), 19);

// Sipariş → gönderi
const ayar = { depoId: 12707, ilId: async (ad) => adresKimligi(await K.iller(), ad), ilceId: async (il, ad) => adresKimligi(await K.ilceler(il), ad) };
const sh = await siparisToGonderi({ no: 'TE10452', musteri: { ad: 'Ayşe Yılmaz', eposta: 'a@ornek.com', telefon: '0532 123 45 67' }, teslimat: { adres: 'Cumhuriyet Mah. Gül Sk. No:12 D:4', il: 'İstanbul', ilce: 'Kadıköy' }, fatura: { tip: 'bireysel' }, kalemler: [{ ad: 'Premium Fide Toprağı', secenek: '10 Lt', adet: 2 }] }, ayar);
assert.deepEqual(sh, { buyer_name: 'Ayşe Yılmaz', buyer_phone: '5321234567', buyer_address: 'Cumhuriyet Mah. Gül Sk. No:12 D:4', buyer_state_id: 34, buyer_city_id: 830, packages: [{ desi: 9, content: 'Sipariş TE10452', barcode: 'TE10452' }], buyer_email: 'a@ornek.com', warehouse_id: 12707 });
await assert.rejects(siparisToGonderi({ no: 1, musteri: { ad: 'Ayşe', telefon: '5321234567' }, teslimat: { adres: 'uzun bir adres satırı', il: 'İstanbul', ilce: 'Kadıköy' }, kalemler: [] }, ayar), /iki kelime/);

// API çağrıları
const g = await K.olustur(sh); assert.equal(g.id, 101);
const c0 = cagri.find((c) => c[1] === '/shipments');
assert.equal(c0[0], 'POST'); assert.equal(c0[2].Authorization, 'Bearer deneme-anahtari'); assert.deepEqual(JSON.parse(c0[3]), { shipment: sh });
const F = fiyatListesi(await K.fiyatlar(101));
assert.deepEqual(F.map((x) => x.kod), ['otomatik', 'ptt', 'aras', 'kolaygelsin']); assert.equal(F[1].fiyat, 54.9); assert.ok(F[3].hizmetDisi);
await K.onayla(101, -1); const c1 = cagri.at(-1); assert.ok(c1[3] instanceof FormData); assert.equal(c1[3].get('shipping_provider_id'), '-1');
await K.etiket(101); assert.match(cagri.at(-1)[1], /\/shipments\/101\/barcode\?format=pdf&packageContentVisibility=true/);
assert.deepEqual(await K.bakiye(), { data: { credit: 122.8 } });
await assert.rejects(K.istek('POST', '/hata', {}), (e) => e.durum === 422 && /buyer_phone: 10 karakter/.test(e.message));

// Webhook
const govde = JSON.stringify({ meta: { idempotency_key: 'ab'.repeat(32), attempt_number: 1 }, shipment: { id: 101, status: 'webservice_shipment_started', status_label: 'Kargo Teslim Sürecinde', shipping_provider_name: 'PTT Kargo', shipping_webservice_tracking_code: 'KP123', shipment_packages: [{ barcode: 'TE10452' }] } });
const imza = crypto.createHmac('sha256', 'gizli').update(govde).digest('hex');
assert.equal(await webhookDogrula(govde, imza, 'gizli'), true);
assert.equal(await webhookDogrula(govde + ' ', imza, 'gizli'), false);
assert.equal(await webhookDogrula(govde, imza, 'baska'), false);
const o = webhookOlay(JSON.parse(govde));
assert.deepEqual([o.siparisNo, o.siparisDurumu, o.bildirim, o.takipNo, o.firma], ['TE10452', 'kargoda', 'kargoya_verildi', 'KP123', 'PTT Kargo']);
assert.equal(durumEsle('webservice_shipment_delivered').bildirim, 'teslim_edildi');
assert.ok(durumEsle('bilinmeyen').uyari);
console.log('Kargonomi modülü: tüm sınamalar geçti');
