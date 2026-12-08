#!/usr/bin/env node
// Yeni ürün (Tohum Express): HG Yasemin Toprağı (marka HG; KV katalog, "yeni" ürün, 4 seçenek).
// Yöntem scripts/tohumexpress-urun-ekle-osmocote.mjs ile aynı. KV yazımı/yedek/denetim: scripts/tohumexpress-urun-ekle-yasemin.py.
// Bilgiler kullanıcıdan: karışım oranları ve "NPK Sicocote 23-07-15 (3 Ay Salınım) 3 g / litre". Fiyat/stok diğer HG topraklarıyla aynı.
// SKU'lar geçici (HG-YSM-*); gerçek kodlar gelince scripts/tohumexpress-sku-degistir.py ile değiştirilir (variant_id sabit kalır).
// Meta başlık ve açıklamada "HG" yazılmaz.
//   node scripts/tohumexpress-urun-ekle-yasemin.mjs <çıktı.json>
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
    S: 'hg-yasemin-topragi', AD: 'HG Yasemin Toprağı', KOD: 'HG-YSM-',
    metab: 'Yasemin Toprağı – Saksıda Yasemin İçin Gübreli Karışım',
    meta: 'Saksıda yasemin için süzek, organik maddece zengin karışım: ham torf, cocopeat, kalın perlit, solucan gübresi, leonardit ve 3 ay salınımlı NPK. 5–40 Lt.',
    aciklama: (AD) => [
      `<p><strong>${AD}</strong>, saksıda ve kasada yetiştirilen yasemin için hazırlanmış, kontrollü salınımlı gübre katkılı bir yetiştirme karışımıdır. `,
      'Karışımın %55’ini sphagnum ham torf ve cocopeat oluşturur; bu iki malzeme nemi dengeli tutar. %20 kalın tarım perliti fazla suyun süzülmesini ve köklerin hava almasını sağlar. Solucan gübresi ve leonardit organik madde katar. Ek katkı olarak litre başına 3 g NPK Sicocote 23-07-15 (3 ay salınım) kullanılır. Ev içinde, balkonda ve terasta saksı ve kasalarda kullanılır.</p>',
      '<h2>Karışımda neler var?</h2><table><tr><th>Malzeme</th><th>Oran</th><th>Karışımdaki işlevi</th></tr>',
      [['Sphagnum Ham Torf (0-15 mm)', 35, 'Suyu tutar, karışıma hafif ve gevşek bir yapı verir'],
       ['Cocopeat (Hindistan Cevizi Torfu)', 20, 'Nemi dengeli tutar, kuruduktan sonra suyu yeniden kolay alır'],
       ['Kalın Tarım Perliti', 20, 'Fazla suyun süzülmesini ve köklerin havalanmasını sağlar'],
       ['Solucan Gübresi', 15, 'Organik madde ve besin desteği sağlar'],
       ['Leonardit', 10, 'Hümik madde kaynağıdır; toprağın besin tutma kapasitesini destekler']]
        .map(([m, o, i]) => `<tr><td>${m}</td><td>%${o}</td><td>${i}</td></tr>`).join(''),
      '<tr><th>Toplam</th><th>%100</th><th></th></tr>',
      '<tr><td colspan="3">Ek katkı: NPK Sicocote 23-07-15 (3 ay salınım), 3 g / litre</td></tr></table>',
      '<h2>Yasemin topraktan ne ister?</h2><ul>',
      '<li><strong>İyi drenaj:</strong> Yasemin kökleri sürekli ıslak toprakta havasız kalır ve çürüyebilir. Kalın perlit, sulamadan sonra da karışımda hava boşluğu kalmasını sağlar.</li>',
      '<li><strong>Dengeli nem:</strong> Yasemin toprağının tamamen kurumasını da sevmez. Torf ve cocopeat suyu tutarak iki sulama arasında nemi korur.</li>',
      '<li><strong>Organik madde:</strong> Solucan gübresi ve leonardit karışıma organik madde katar, besinin köke yakın tutulmasına yardım eder.</li>',
      '<li><strong>Düzenli besin:</strong> Yasemin büyüme ve çiçeklenme döneminde besine ihtiyaç duyar. Saksıdaki sınırlı toprak besini çabuk tüketir; kontrollü salınımlı gübre besini zamana yayarak verir.</li></ul>',
      '<h2>Nasıl kullanılır?</h2><ol>',
      '<li><strong>Saksıyı seçin.</strong> Altında drenaj deliği olan, mevcut saksıdan bir ya da iki boy büyük bir <a href="/kategori?k=saksi">saksı</a> kullanın.</li>',
      '<li><strong>Toprağı nemlendirin.</strong> Karışımı biraz suyla karıştırın; avuçta sıkınca damlamayan ama dağılmayan bir nem yeterlidir.</li>',
      '<li><strong>Bitkiyi yerleştirin.</strong> Saksının dibine bir miktar toprak koyun, yasemini eski saksısındaki derinlikte yerleştirin ve kenarları doldurun. Toprağı elle hafifçe bastırın.</li>',
      '<li><strong>Can suyu verin.</strong> Saksı altından su gelene kadar sulayın, tabakta biriken suyu boşaltın.</li>',
      '<li><strong>Ek gübrelemede dikkatli olun.</strong> Karışım gübre içerdiği için dikimden hemen sonra ayrıca gübre vermeyin. Daha sonra gübre kullanacaksanız ürün etiketindeki doza uyun; fazla gübre kökleri yakabilir.</li></ol>',
      litre([
        ['5 Lt', 'Küçük bir yasemin fidesinin saksı değişimi'],
        ['10 Lt', 'Orta boy bir saksı ya da birkaç küçük saksı'],
        ['20 Lt', 'Büyük bir saksı ya da balkon kasası'],
        ['40 Lt', 'Büyük saksı ve kasalar; birden fazla bitkinin dikimi'],
      ]),
      SAKLAMA,
      sss([
        ['Bu toprak hangi yaseminler için uygun?', 'Saksıda ve kasada yetiştirilen yaseminler için hazırlanmıştır. Bahçede toprağa dikilen bitkilerde dikim çukurunu doldurmak için de kullanılabilir.'],
        ['Karışımdaki gübre ne işe yarar?', 'NPK Sicocote 23-07-15 kontrollü salınımlı bir gübredir; azot, fosfor ve potasyumu yaklaşık 3 aya yayarak bırakır. Karışımda litre başına 3 g kullanılır.'],
        ['Ayrıca gübre vermem gerekir mi?', 'Dikimden hemen sonra gerekmez. Bitki uzun süre aynı saksıda kalırsa ve gelişimi yavaşlarsa, uygun bir gübreyle etiketteki doza uyarak besleyebilirsiniz.'],
        ['Toprağı ne sıklıkla yenilemeliyim?', 'Saksı toprağı zamanla sıkışır, besini azalır ve süzme yeteneğini kaybeder. Bitki büyüdükçe saksı değişimiyle birlikte toprağı da yenilemek uygun olur.'],
      ]),
    ].join(''),
  },
];

export async function kayit(u, K0 = {}) {
  const K = JSON.parse(JSON.stringify(K0));
  const G = KLASOR + u.S;
  const GOVDE = {
    name: u.AD, slug: u.S, brand: 'HG', active: true, tax_rate: 20, category: 'toprak', subcategories: ['Özel Bitki Toprakları'],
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
  if (!c) throw new Error('beklenen adres oluşmadı: ' + Object.keys(K).join(','));
  c.img = G + '/image_540.webp'; c.galeri = [G + '/image_1080.webp'];
  for (const x of c.secenekler) x.img = c.img;
  return c;
}

if (process.argv[1] && process.argv[1].endsWith('tohumexpress-urun-ekle-yasemin.mjs')) {
  const cikti = {};
  for (const u of URUNLER) { const c = await kayit(u); cikti[u.S] = c; console.error(u.S, 'metab', c.metab.length, '· meta', c.meta.length, '· aktif', c.aktif); }
  writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(cikti, null, 1));
}
