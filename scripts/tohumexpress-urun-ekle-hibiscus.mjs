#!/usr/bin/env node
// Yeni ürün (Tohum Express): HG Hibiscus Toprağı (KV katalog, "yeni" ürün, 4 seçenek).
// Yöntem scripts/tohumexpress-urun-ekle-tohum-cimlendirme.mjs ile aynı: kayıt panelin "Yeni ürün" isteğiyle (POST /api/v1/products →
// katalog-api.js urunApi) bellekteki bir KV üzerinde oluşturulur, çıktı JSON'a yazılır. KV yazımı/yedek/denetim:
//   scripts/tohumexpress-urun-ekle-hibiscus.py (bu betiği çağırır).
// Bilgiler kullanıcıdan: HG, 5/10/20/40 Lt = 249/349/549/1075 TL, stok 1000, KDV %20, indirim yok; kategori toprak ›
// Özel Bitki Toprakları (Zamia ve Soğanlı topraklarıyla aynı). SKU'lar geçici (HG-HBS-*); gerçek kodlar gelince
// scripts/tohumexpress-sku-degistir.py ile değiştirilir (variant_id sabit kalır). Meta başlık ve açıklamada "HG" yazılmaz.
//   node scripts/tohumexpress-urun-ekle-hibiscus.mjs <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { writeFileSync } from 'node:fs';

const KLASOR = '953a2786-2703-4f73-8ce6-cd126f76e942/';
const FIYAT = [['5 Lt', 249, '05L'], ['10 Lt', 349, '10L'], ['20 Lt', 549, '20L'], ['40 Lt', 1075, '40L']];
const tablo = (satir) => '<h2>Karışımda neler var?</h2><table><tr><th>Malzeme</th><th>Oran</th><th>Karışımdaki işlevi</th></tr>'
  + satir.map(([m, o, i]) => `<tr><td>${m}</td><td>%${o}</td><td>${i}</td></tr>`).join('')
  + '<tr><th>Toplam</th><th>%100</th><th></th></tr></table>';
const litre = (satir) => '<h2>Hangi litreyi seçmeliyim?</h2><p>Gereken toprak miktarı kabın hacmine eşittir: uzunluk × genişlik × derinlik (cm) ÷ 1000 = litre. Yuvarlak saksıda yaklaşık hacim: yarıçap × yarıçap × 3,14 × derinlik (cm) ÷ 1000. Toprak sulandıkça biraz oturduğu için hesaplanan miktara küçük bir pay ekleyin.</p>'
  + '<table><tr><th>Hacim</th><th>Uygun kullanım</th></tr>' + satir.map(([h, k]) => `<tr><td>${h}</td><td>${k}</td></tr>`).join('') + '</table>';
const SAKLAMA = '<h2>Saklama</h2><p>Ambalajın ağzını kapalı tutun; serin, kuru ve doğrudan güneş almayan bir yerde saklayın. Toprak kurumuşsa kullanmadan önce biraz nemlendirin.</p>';
const sss = (s) => '<h3>Sık sorulanlar</h3>' + s.map(([q, a]) => `<p><strong>${q}</strong> ${a}</p>`).join('');

export const URUNLER = [
  {
    S: 'hg-hibiscus-topragi', AD: 'HG Hibiscus Toprağı', KOD: 'HG-HBS-',
    metab: 'Hibiscus Toprağı – Çin Gülü İçin Saksı Karışımı',
    meta: 'Hibiscus (Çin gülü) için suyu süzen, organik maddece zengin saksı karışımı: sphagnum ham torf, cocopeat, perlit, leonardit, solucan gübresi. 5–40 litre.',
    aciklama: (AD) => [
      `<p><strong>${AD}</strong>, saksıda yetiştirilen hibiscus (Çin gülü, <em>Hibiscus rosa-sinensis</em>) için hazırlanmış, suyu süzen ve organik maddece zengin bir karışımdır. `,
      'Yapısının %60’ını sphagnum ham torf ve cocopeat oluşturur; bu iki malzeme nemi dengeli tutar ve karışıma hafif asidik bir karakter kazandırır. %20 tarım perliti fazla suyun süzülmesini ve köklerin hava almasını sağlar. Leonardit ve solucan gübresi organik madde ve besin desteği verir. Ev içinde, balkonda ve terasta saksıda yetiştirilen hibiscuslarda kullanılır.</p>',
      tablo([
        ['Sphagnum Ham Torf', 40, 'Suyu tutar, karışıma hafif yapı ve asidik karakter verir'],
        ['Cocopeat (Hindistan Cevizi Torfu)', 20, 'Nemi dengeli tutar, karışımın sıkışmasını azaltır'],
        ['Tarım Perliti', 20, 'Fazla suyun süzülmesini ve köklerin havalanmasını sağlar'],
        ['Leonardit', 10, 'Hümik madde kaynağıdır; toprağın besin tutma kapasitesini destekler'],
        ['Solucan Gübresi', 10, 'Organik madde ve besin desteği sağlar'],
      ]),
      '<h2>Hibiscus topraktan ne ister?</h2><ul>',
      '<li><strong>İyi drenaj:</strong> Hibiscus düzenli su ister ama kökleri suda beklemeye dayanmaz. Su biriken saksıda kökler havasız kalır; yaprak sararması ve dökülmesi bu durumun sık görülen belirtileridir.</li>',
      '<li><strong>Hafif asidik ortam:</strong> Hibiscus hafif asidik ile nötr arasındaki topraklarda iyi gelişir. Kireçli, alkali toprakta demir gibi besinleri almakta zorlanır ve yaprak damarları arasında sararma görülebilir.</li>',
      '<li><strong>Organik madde:</strong> Uzun bir dönem boyunca sürekli çiçek açan hibiscusun besin ihtiyacı yüksektir. Organik maddece zengin toprak hem nemi hem de besini köke yakın tutar.</li>',
      '<li><strong>Gevşek yapı:</strong> Sıkışan toprak suyu geç süzer ve kök gelişimini yavaşlatır. Perlit ve cocopeat, sulamalar sonrasında da karışımın gevşek kalmasına yardım eder.</li></ul>',
      '<h2>Nasıl kullanılır?</h2><ol>',
      '<li><strong>Saksıyı seçin.</strong> Altında drenaj deliği olan, mevcut saksıdan bir ya da iki boy büyük bir <a href="/kategori?k=saksi">saksı</a> kullanın. Çok büyük saksıda fazla toprak uzun süre ıslak kalır.</li>',
      '<li><strong>Toprağı nemlendirin.</strong> Karışımı biraz suyla karıştırın; avuçta sıkınca damlamayan ama dağılmayan bir nem yeterlidir.</li>',
      '<li><strong>Bitkiyi yerleştirin.</strong> Saksının dibine bir miktar toprak koyun, bitkiyi eski saksısındaki derinlikte yerleştirin ve kenarları doldurun. Kök topunu parçalamayın; toprağı elle hafifçe bastırın.</li>',
      '<li><strong>Can suyu verin.</strong> Saksı altından su gelene kadar sulayın, tabakta biriken suyu boşaltın.</li>',
      '<li><strong>Sulamayı toprağa göre yapın.</strong> Üst toprak parmak ucuyla kontrol edildiğinde kurumuşsa sulayın. Tabakta su bekletmeyin.</li>',
      '<li><strong>Saksı değişimini ilkbaharda yapın.</strong> Kökler saksı deliklerinden çıkmaya ya da toprak çok çabuk kurumaya başladığında, büyüme döneminin başında daha büyük bir saksıya aktarın.</li></ol>',
      litre([
        ['5 Lt', 'Küçük bir hibiscusun saksı değişimi ya da birkaç çeliğin köklendirilmesi'],
        ['10 Lt', 'Orta boy bir ya da iki saksı; ev içi ve pencere önü bitkileri'],
        ['20 Lt', 'Balkon ve teraslarda büyük saksılar ya da birkaç bitkinin toprağının yenilenmesi'],
        ['40 Lt', 'Büyük saksı ve kasalar; çok sayıda bitkinin toplu saksı değişimi'],
      ]),
      SAKLAMA,
      sss([
        ['Hibiscusun yaprakları neden sararır?', 'En sık nedenler fazla sulama ve suyun saksıda birikmesidir. Ani yer değişikliği, soğuk hava akımı ve yetersiz ışık da yaprak sararmasına ve dökülmesine yol açabilir. Önce saksının suyu süzüp süzmediğini ve sulama sıklığını kontrol edin.'],
        ['Bu toprak başka bitkilerde kullanılır mı?', 'Hafif asidik, organik maddece zengin ve süzek toprak seven diğer çiçekli saksı bitkilerinde de kullanılabilir.'],
        ['Saksı değişiminden sonra ne zaman gübrelemeliyim?', 'Karışım leonardit ve solucan gübresiyle başlangıç desteği verir. Bitki yeni toprağa alıştıktan sonra, büyüme ve çiçeklenme döneminde çiçekli bitkilere uygun bir gübreyle, etiketteki doza uyarak besleyebilirsiniz.'],
        ['Hibiscus kışın dışarıda kalabilir mi?', 'Çin gülü soğuğa duyarlı bir bitkidir. Kışı soğuk geçen bölgelerde saksıyı don başlamadan önce aydınlık bir iç mekâna almak gerekir.'],
        ['Toprağı ne sıklıkla yenilemeliyim?', 'Saksı toprağı zamanla sıkışır ve süzme yeteneğini kaybeder. Bitki büyüdükçe saksı değişimiyle birlikte toprağı da yenilemek uygun olur.'],
      ]),
    ].join(''),
  },
];

export async function kayit(u, K0 = {}) {
  const K = JSON.parse(JSON.stringify(K0));
  const G = KLASOR + u.S;
  const GOVDE = {
    name: u.AD, brand: 'HG', active: true, tax_rate: 20, category: 'toprak', subcategories: ['Özel Bitki Toprakları'],
    description: u.aciklama(u.AD), meta_title: u.metab, meta_description: u.meta,
    images: ['https://tohumexpress.com/g/' + G + '/image_1080.webp'],
    variant_type: 'Farklı Paket Seçeneği',
    variants: FIYAT.map(([d, f, k]) => ({ variant_name: d, price: f, list_price: null, quantity: 1000, sku: u.KOD + k, barcode: '' })),
  };
  const env = { SIPARIS: { get: async () => K, put: async (k, v) => { Object.assign(K, JSON.parse(v)); } } };
  const BASE = { urun: {}, vary: {}, kimlik: {}, paket: {} };
  const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
  let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
  await urunApi(req, env, '/products', BASE, j);
  if (durum !== 201) throw new Error('ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
  const c = K[u.S];
  c.img = G + '/image_540.webp'; c.galeri = [G + '/image_1080.webp'];
  for (const x of c.secenekler) x.img = c.img;
  return c;
}

if (process.argv[1] && process.argv[1].endsWith('tohumexpress-urun-ekle-hibiscus.mjs')) {
  const cikti = {};
  for (const u of URUNLER) { const c = await kayit(u); cikti[u.S] = c; console.error(u.S, 'metab', c.metab.length, '· meta', c.meta.length); }
  writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(cikti, null, 1));
}
