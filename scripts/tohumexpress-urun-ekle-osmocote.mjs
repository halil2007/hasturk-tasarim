#!/usr/bin/env node
// Yeni ürün (Tohum Express): Çiçek Açtıran Osmocote’lu Saksı Toprağı - Akıllı Gübreli (marka HG; KV katalog, "yeni" ürün, 4 seçenek).
// Yöntem scripts/tohumexpress-urun-ekle-hibiscus.mjs ile aynı: kayıt panelin "Yeni ürün" isteğiyle (POST /api/v1/products →
// katalog-api.js urunApi) bellekteki bir KV üzerinde oluşturulur, çıktı JSON'a yazılır. KV yazımı/yedek/denetim:
//   scripts/tohumexpress-urun-ekle-osmocote.py (bu betiği çağırır).
// Bilgiler kullanıcıdan: HG, 5/10/20/40 Lt = 249/349/549/1075 TL, stok 1000, KDV %20, indirim yok; kategori toprak ›
// Özel Bitki Toprakları. SKU'lar geçici (HG-CAO-*); gerçek kodlar gelince
// scripts/tohumexpress-sku-degistir.py ile değiştirilir (variant_id sabit kalır). Görsel: veri/tohumexpress/gorsel/<KLASOR>/<slug>.webp.
// Osmocote miktarı kullanıcıdan: "40 litre karışıma 200 gr Osmocote Bloom" (başka oran yazılmaz). Meta başlık ve açıklamada "HG" yazılmaz.
//   node scripts/tohumexpress-urun-ekle-osmocote.mjs <çıktı.json>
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
    S: 'cicek-actiran-osmocoteli-saksi-topragi-akilli-gubreli', AD: 'Çiçek Açtıran Osmocote’lu Saksı Toprağı - Akıllı Gübreli', KOD: 'HG-CAO-',
    metab: 'Çiçek Açtıran Saksı Toprağı – Osmocote Bloom Gübreli',
    meta: 'Çiçekli saksı bitkileri için Osmocote Bloom kontrollü salınımlı gübre katkılı karışım: sphagnum torf, cocopeat, perlit, beyaz pomza, leonardit, kompost.',
    aciklama: (AD) => [
      `<p><strong>${AD}</strong>, saksıda yetiştirilen çiçekli bitkiler için hazırlanmış, kontrollü salınımlı gübre katkılı bir yetiştirme karışımıdır. `,
      'Yapısının %65’ini sphagnum torf ve cocopeat oluşturur; bu iki malzeme nemi dengeli tutar. %20 tarım perliti ve %10 beyaz pomza fazla suyun süzülmesini ve köklerin hava almasını sağlar. Leonardit ve kompost organik madde katar. Ek katkı olarak kontrollü salınımlı gübre kullanılır: 40 litre karışıma 200 gr Osmocote Bloom. Bu karışım çiçekli bitkilerin ihtiyaç duyduğu organik madde, hava geçirgenliği ve uzun süreli besin desteğini bir arada sunmak için hazırlanmıştır. Ev içinde, balkonda ve terasta saksı ve kasalarda kullanılır.</p>',
      '<h2>Karışımda neler var?</h2><table><tr><th>Malzeme</th><th>Oran</th><th>Karışımdaki işlevi</th></tr>',
      [['Sphagnum Torf', 45, 'Suyu tutar, karışıma hafif ve gevşek bir yapı verir'],
       ['Cocopeat', 20, 'Nemi dengeli tutar, kuruduktan sonra suyu yeniden kolay alır'],
       ['Tarım Perliti', 20, 'Fazla suyun süzülmesini ve köklerin havalanmasını sağlar'],
       ['Beyaz Pomza', 10, 'Gözenekli yapısıyla drenajı ve havalanmayı artırır'],
       ['Kompost', 3, 'Organik madde ve besin desteği sağlar'],
       ['Leonardit', 2, 'Hümik madde kaynağıdır; toprağın besin tutma kapasitesini destekler']]
        .map(([m, o, i]) => `<tr><td>${m}</td><td>%${o}</td><td>${i}</td></tr>`).join(''),
      '<tr><th>Toplam</th><th>%100</th><th></th></tr>',
      '<tr><td colspan="3">Ek katkı: 40 litre karışıma 200 gr Osmocote Bloom</td></tr></table>',
      '<h2>Çiçekli saksı bitkileri topraktan ne ister?</h2><ul>',
      '<li><strong>Düzenli besin:</strong> Çiçek açmak bitki için yüksek enerji ve besin gerektirir. Saksıdaki sınırlı toprak hacmi besini çabuk tüketir; sulamayla da besinin bir kısmı saksı altından yıkanır.</li>',
      '<li><strong>Kontrollü salınım:</strong> Kontrollü salınımlı gübre taneleri kaplıdır; besin, toprak nemi ve sıcaklığına bağlı olarak zamana yayılarak açığa çıkar. Böylece suda çözünen gübrelerdeki gibi tek seferde yüksek besin yüklemesi olmaz.</li>',
      '<li><strong>İyi drenaj ve hava:</strong> Saksıda su birikirse kökler havasız kalır ve çürüyebilir. Perlit ve pomza, sulamadan sonra da karışımda hava boşluğu kalmasını sağlar.</li>',
      '<li><strong>Organik madde:</strong> Torf, cocopeat, kompost ve leonardit nemi ve besini köke yakın tutar, karışımın yapısını korur.</li></ul>',
      '<h2>Nasıl kullanılır?</h2><ol>',
      '<li><strong>Saksıyı seçin.</strong> Altında drenaj deliği olan, mevcut saksıdan bir ya da iki boy büyük bir <a href="/kategori?k=saksi">saksı</a> kullanın.</li>',
      '<li><strong>Toprağı nemlendirin.</strong> Karışımı biraz suyla karıştırın; avuçta sıkınca damlamayan ama dağılmayan bir nem yeterlidir.</li>',
      '<li><strong>Bitkiyi yerleştirin.</strong> Saksının dibine bir miktar toprak koyun, bitkiyi eski saksısındaki derinlikte yerleştirin ve kenarları doldurun. Toprağı elle hafifçe bastırın.</li>',
      '<li><strong>Can suyu verin.</strong> Saksı altından su gelene kadar sulayın, tabakta biriken suyu boşaltın.</li>',
      '<li><strong>Ek gübrelemede dikkatli olun.</strong> Karışım gübre içerdiği için dikimden hemen sonra ayrıca gübre vermeyin. Daha sonra gübre kullanacaksanız ürün etiketindeki doza uyun; fazla gübre kökleri yakabilir.</li></ol>',
      litre([
        ['5 Lt', 'Birkaç küçük saksı çiçeğinin saksı değişimi; pencere önü'],
        ['10 Lt', 'Orta boy birkaç saksı ya da bir balkon kasası'],
        ['20 Lt', 'Balkon ve terastaki saksı ve kasaların toprağının yenilenmesi'],
        ['40 Lt', 'Büyük saksı ve kasalar; çok sayıda bitkinin toplu dikimi'],
      ]),
      SAKLAMA,
      sss([
        ['Osmocote Bloom nedir?', 'Çiçekli bitkiler için hazırlanmış, kaplı tanelerden oluşan kontrollü salınımlı bir gübredir. Taneler besini toprağın nemi ve sıcaklığına bağlı olarak zamana yayarak bırakır.'],
        ['Hangi bitkilerde kullanılır?', 'Saksıda yetiştirilen çiçekli süs bitkilerinde ve balkon çiçeklerinde kullanılabilir. Asidik toprak isteyen ya da çok süzek toprak gerektiren kaktüs gibi bitkiler için kendi özel karışımlarını tercih edin.'],
        ['Ayrıca gübre vermem gerekir mi?', 'Dikimden hemen sonra gerekmez. Bitki uzun süre aynı saksıda kalırsa ve gelişimi yavaşlarsa, çiçekli bitkilere uygun bir gübreyle etiketteki doza uyarak besleyebilirsiniz.'],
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

if (process.argv[1] && process.argv[1].endsWith('tohumexpress-urun-ekle-osmocote.mjs')) {
  const cikti = {};
  for (const u of URUNLER) { const c = await kayit(u); cikti[u.S] = c; console.error(u.S, 'metab', c.metab.length, '· meta', c.meta.length, '· aktif', c.aktif); }
  writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(cikti, null, 1));
}
