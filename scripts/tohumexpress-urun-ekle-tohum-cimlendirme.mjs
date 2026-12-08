#!/usr/bin/env node
// Yeni ürün (Tohum Express): HG Tohum Çimlendirme Toprağı (KV katalog, "yeni" ürün, 4 seçenek).
// Yöntem scripts/tohumexpress-urun-ekle-soganli-zamia.mjs ile aynı: kayıt panelin "Yeni ürün" isteğiyle (POST /api/v1/products →
// katalog-api.js urunApi) bellekteki bir KV üzerinde oluşturulur, çıktı JSON'a yazılır. KV yazımı/yedek/denetim:
//   scripts/tohumexpress-urun-ekle-tohum-cimlendirme.py (bu betiği çağırır).
// Bilgiler kullanıcıdan: HG, 5/10/20/40 Lt = 249/349/549/1075 TL, stok 1000, KDV %20, indirim yok; kategori toprak ›
// Sebze ve Meyve Yetiştirme Toprakları (sitedeki fide toprakları bu alt kategoride). Meta başlık ve açıklamada "HG" yazılmaz.
//   node scripts/tohumexpress-urun-ekle-tohum-cimlendirme.mjs <çıktı.json>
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
    S: 'hg-tohum-cimlendirme-topragi', AD: 'HG Tohum Çimlendirme Toprağı', KOD: 'HG-TCT-',
    metab: 'Tohum Çimlendirme Toprağı – Viyol ve Fide Tepsisi İçin',
    meta: 'Viyol ve fide tepsisinde tohum ekimi için ince, havadar karışım: %50 sphagnum torf, %25 cocopeat, %20 tarım perliti, %5 solucan gübresi. 5–40 litre.',
    aciklama: (AD) => [
      `<p><strong>${AD}</strong>, tohumun viyolde, fide tepsisinde ya da küçük saksıda çimlendirilmesi için hazırlanmış ince ve havadar bir karışımdır. `,
      'Yarısı sphagnum torf, dörtte biri cocopeattir; bu iki malzeme nemi tohumun çevresinde dengeli tutar. %20 tarım perliti fazla suyun süzülmesini ve köklerin hava almasını sağlar. Besin payı %5 solucan gübresiyle düşük tutulmuştur, çünkü tohum ilk gelişimi için gereken besini kendi içinde taşır. Sebze, çiçek ve aromatik bitki tohumlarının ekiminde kullanılır.</p>',
      tablo([
        ['Sphagnum Torf', 50, 'Suyu tutar, karışıma hafif ve ince bir yapı verir'],
        ['Cocopeat', 25, 'Nemi dengeli tutar, kuruduktan sonra suyu yeniden kolay alır'],
        ['Tarım Perliti', 20, 'Fazla suyun süzülmesini ve köklerin havalanmasını sağlar'],
        ['Solucan Gübresi', 5, 'Organik madde ve ölçülü besin desteği sağlar'],
      ]),
      '<h2>Tohum çimlenmesi topraktan ne ister?</h2><ul>',
      '<li><strong>Sürekli ve dengeli nem:</strong> Tohum çimlenmek için önce su alıp şişmelidir. Toprak bu dönemde kurursa çimlenme durabilir; sürekli çamur gibi ıslak kalırsa da tohum havasız kalıp çürüyebilir.</li>',
      '<li><strong>Hava:</strong> Çimlenen tohum ve ilk kökler oksijen kullanır. Perlit gibi gözenekli malzemeler, sulamadan sonra da karışımda hava boşluğu kalmasını sağlar.</li>',
      '<li><strong>İnce ve gevşek doku:</strong> Tohumun toprakla iyi temas etmesi suyu almasını kolaylaştırır. İri parçalar ve sıkışmış toprak hem bu teması bozar hem de filizin yüzeye çıkışını zorlaştırır.</li>',
      '<li><strong>Düşük besin:</strong> Genç kökler yüksek besine ve tuza duyarlıdır. Çimlenme aşamasında zengin bir toprak gerekmez; fide büyüyüp şaşırtıldığında daha besinli bir karışıma geçilir.</li>',
      '<li><strong>Temiz ortam:</strong> Fide devrilmesi (çökertene) gibi fide hastalıkları en çok sürekli ıslak, havasız ve kirli ortamda görülür. Yeni ve temiz bir karışım, iyi havalandırma ve ölçülü sulama bu riski azaltır.</li></ul>',
      '<h2>Nasıl kullanılır?</h2><ol>',
      '<li><strong>Toprağı nemlendirin.</strong> Karışımı geniş bir kapta biraz suyla karıştırın; avuçta sıkınca damlamayan ama dağılmayan bir nem yeterlidir.</li>',
      '<li><strong>Viyolü doldurun.</strong> Drenaj delikli bir <a href="/kategori?k=saksi">viyol ya da fide tepsisi</a> kullanın. Gözleri tepeleme doldurun, viyolü masaya birkaç kez hafifçe vurarak toprağı oturtun ve fazlasını sıyırın. Toprağı parmakla bastırıp sıkıştırmayın.</li>',
      '<li><strong>Tohumu ekin.</strong> Tohum paketindeki derinliğe uyun; genel kural tohumu kendi kalınlığının 2–3 katı derinliğe ekmektir. Çok ince tohumlar ve ışıkta çimlenen türler yüzeye serpilip hafifçe bastırılır.</li>',
      '<li><strong>Nazikçe sulayın.</strong> İlk sulamayı püskürtme şişesiyle, ince süzgeçle ya da viyolü suyla dolu bir tepsiye koyup alttan emdirerek yapın. Sert su tohumu yerinden oynatır.</li>',
      '<li><strong>Nemi koruyun.</strong> Çimlenene kadar viyolün üstünü şeffaf bir kapak ya da streç filmle örtebilirsiniz. Filizler görününce örtüyü kaldırın ve viyolü aydınlık bir yere alın.</li>',
      '<li><strong>Şaşırtın.</strong> Fideler gerçek yapraklarını çıkarıp göze sığmaz hâle geldiğinde daha büyük bir saksıya ya da son dikim yerine aktarın.</li></ol>',
      litre([
        ['5 Lt', 'Birkaç küçük viyol ya da tohum tepsisi; pencere önünde az sayıda fide'],
        ['10 Lt', 'Ev bahçesi için birkaç tür sebze ve çiçek tohumunun viyollere ekimi'],
        ['20 Lt', 'Sezon boyunca çok sayıda viyol; ekimin birkaç hafta arayla tekrarlanması'],
        ['40 Lt', 'Sera ve geniş bahçe için toplu fide yetiştirme'],
      ]),
      SAKLAMA,
      sss([
        ['Fide toprağı ile tohum çimlendirme toprağı arasındaki fark nedir?', 'Tohum çimlendirme toprağı daha ince dokulu ve daha az besinlidir; tohumun ekildiği ilk dönem için hazırlanır. Fide şaşırtıldıktan sonra kök hacmi ve besin ihtiyacı arttığı için daha besinli bir karışıma geçilebilir.'],
        ['Tohum ne kadar derine ekilmeli?', 'Önce tohum paketindeki bilgiye bakın. Genel kural tohumun kendi kalınlığının 2–3 katı derinliktir; çok ince tohumlar ve ışıkta çimlenen türler yüzeye ekilir.'],
        ['Viyoldeki toprak neden küfleniyor?', 'Yüzeyde beyaz küf çoğunlukla sürekli ıslak toprak ve zayıf hava dolaşımından kaynaklanır. Sulamayı azaltın, örtüyü kaldırıp ortamı havalandırın ve viyolü daha aydınlık bir yere alın.'],
        ['Fide sonraki aşamada bu toprakta kalabilir mi?', 'Kısa süre kalabilir. Karışımın besin payı düşük olduğu için fide büyüdükçe daha besinli bir toprağa şaşırtılması ya da uygun bir gübreyle, etiketteki doza uyularak beslenmesi gerekir.'],
        ['Çelik köklendirmede kullanılır mı?', 'Nemi tutan ve havadar yapısıyla çelik köklendirmede de kullanılabilir; çelikler köklenene kadar toprak hafif nemli tutulmalıdır.'],
      ]),
    ].join(''),
  },
];

export async function kayit(u, K0 = {}) {
  const K = JSON.parse(JSON.stringify(K0));
  const G = KLASOR + u.S;
  const GOVDE = {
    name: u.AD, brand: 'HG', active: true, tax_rate: 20, category: 'toprak', subcategories: ['Sebze ve Meyve Yetiştirme Toprakları'],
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

if (process.argv[1] && process.argv[1].endsWith('tohumexpress-urun-ekle-tohum-cimlendirme.mjs')) {
  const cikti = {};
  for (const u of URUNLER) { const c = await kayit(u); cikti[u.S] = c; console.error(u.S, 'metab', c.metab.length, '· meta', c.meta.length); }
  writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(cikti, null, 1));
}
