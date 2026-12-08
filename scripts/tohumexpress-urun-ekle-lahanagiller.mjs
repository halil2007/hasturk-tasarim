#!/usr/bin/env node
// Yeni ürün (Tohum Express): HG Lahanagiller Toprağı (KV katalog, "yeni" ürün, 4 seçenek).
// Kayıt, panelin "Yeni ürün" isteğiyle (POST /api/v1/products → katalog-api.js urunApi) BİREBİR aynı kodla, bellekteki bir KV
// üzerinde oluşturulur; çıktı JSON dosyasına yazılır. KV'ye yazma, yedek ve "diğer ürünler değişmedi" denetimi:
//   scripts/tohumexpress-urun-ekle-lahanagiller.py (bu betiği çağırır).
// Bilgiler kullanıcıdan: HG, 5/10/20/40 Lt = 249/349/549/1075 TL, stok 1000, SKU HG-LHN-05L…40L, KDV %20, indirim yok;
// karışım Torf %20, Orman Toprağı %20, Perlit %20, Cocopeat %10, Solucan Gübresi %10, Leonardit %10, Vermikülit %10.
// Kategori düzeni HG Aromatik / HG Çilek topraklarıyla aynı: toprak › Sebze ve Meyve Yetiştirme Toprakları, seçenek türü "Farklı Paket Seçeneği".
// Görsel düzeni diğer HG yeni ürünleriyle aynı: veri/tohumexpress/gorsel/953a…/<slug>.webp → /g/953a…/<slug>/image_{360,540,720,1080}.webp
//   node scripts/tohumexpress-urun-ekle-lahanagiller.mjs <çıktı.json>
import { urunApi } from '../src/tohumexpress/katalog-api.js';
import { writeFileSync } from 'node:fs';

export const S = 'hg-lahanagiller-topragi', AD = 'HG Lahanagiller Toprağı';
const G = '953a2786-2703-4f73-8ce6-cd126f76e942/' + S;

const ACIK = [
  `<p><strong>${AD}</strong>, lahanagiller (Brassicaceae) ailesindeki sebzeler için hazırlanmış bir yetiştirme karışımıdır. Bu aileye beyaz ve kırmızı lahana, kara lahana, brokoli, karnabahar, Brüksel lahanası, roka, turp ve şalgam girer. `,
  'Torf, orman toprağı, perlit, cocopeat, solucan gübresi, leonardit ve vermikülitten oluşan karışım; nemi tutan ama suyu biriktirmeyen, organik maddece zengin bir kök ortamı sağlar. Saksıda, balkon kasasında ve yükseltilmiş bahçe yatağında kullanılır.</p>',
  '<h2>Karışımda neler var?</h2><table><tr><th>Malzeme</th><th>Oran</th><th>Karışımdaki işlevi</th></tr>',
  '<tr><td>Torf</td><td>%20</td><td>Nemi dengeli tutar, karışıma yumuşak ve gevşek bir yapı verir</td></tr>',
  '<tr><td>Orman Toprağı</td><td>%20</td><td>Karışıma gövde ve organik madde katar</td></tr>',
  '<tr><td>Perlit</td><td>%20</td><td>Fazla suyun süzülmesini ve köklerin havalanmasını sağlar</td></tr>',
  '<tr><td>Cocopeat</td><td>%10</td><td>Suyu tutar, karışımın sıkışmasını azaltır</td></tr>',
  '<tr><td>Solucan Gübresi</td><td>%10</td><td>Organik madde ve besin desteği sağlar</td></tr>',
  '<tr><td>Leonardit</td><td>%10</td><td>Hümik madde kaynağıdır; toprağın besin tutma kapasitesine katkı yapar</td></tr>',
  '<tr><td>Vermikülit</td><td>%10</td><td>Suyu ve besini bünyesinde tutup köklere yavaş verir</td></tr>',
  '<tr><th>Toplam</th><th>%100</th><th></th></tr></table>',
  '<h2>Lahanagiller nasıl bir toprak ister?</h2><ul>',
  '<li><strong>Düzenli nem, ama göllenmeyen su:</strong> Lahana, brokoli ve karnabaharın yaprak ve baş gelişimi düzenli su ister; toprak sık sık kuruduğunda baş küçük kalabilir, turp ise sertleşip acılaşabilir. Suyun biriktiği toprakta da kökler havasız kalır.</li>',
  '<li><strong>Organik maddece zengin toprak:</strong> Baş yapan lahanagiller uzun süre yerinde kalır ve besin isteği yüksek sebzelerdir; organik madde, toprağın hem besin hem nem tutmasına yardım eder.</li>',
  '<li><strong>Hafif asitten nötre pH:</strong> Lahanagiller için genellikle hafif asitten nötre bir toprak önerilir. Lahanagillerin kök uru hastalığı asidik ve sürekli ıslak topraklarda daha sık görülür.</li></ul>',
  '<h2>Nasıl kullanılır?</h2><ol>',
  '<li><strong>Kabı seçin.</strong> Drenaj delikli bir saksı, kasa ya da <a href="/kategori?k=yatak">yükseltilmiş bahçe yatağı</a> kullanın. Lahana, brokoli ve karnabahar gibi baş yapan türler derin ve geniş kap ister; roka ve turp için daha sığ bir kap yeterlidir.</li>',
  '<li><strong>Doldurun ve oturtun.</strong> Toprağı kaba doldurup hafifçe bastırın, ilk sulamayla oturmasını sağlayın.</li>',
  '<li><strong>Fideyi dikin.</strong> <a href="/kategori?k=fide">Fideyi</a> viyoldeki toprak seviyesinde ya da biraz daha derine dikin, dibine can suyu verin. Roka, turp ve şalgam çoğunlukla doğrudan tohumla ekilir; tohumu 1–2 cm derinliğe ekin.</li>',
  '<li><strong>Düzenli sulayın.</strong> Toprağın üst kısmı kurudukça sulayın; saksı altında su bırakmayın.</li>',
  '<li><strong>Gerekirse ek besin verin.</strong> Karışımdaki solucan gübresi ve leonardit başlangıç için organik destek sağlar. Uzun süre yerinde kalan baş yapan türlerde, gelişme döneminde sebzeye uygun bir <a href="/kategori?k=gubre">gübreyle</a> ek besleme yapılabilir; kullandığınız gübrenin etiketindeki doza uyun.</li></ol>',
  '<h2>Hangi litreyi seçmeliyim?</h2><p>Gereken toprak miktarı kabın hacmine eşittir: uzunluk × genişlik × derinlik (cm) ÷ 1000 = litre. Toprak sulandıkça biraz oturduğu için hesaplanan miktara küçük bir pay ekleyin.</p>',
  '<table><tr><th>Hacim</th><th>Uygun kullanım</th></tr>',
  '<tr><td>5 Lt</td><td>Küçük saksılar, fide şaşırtma; roka ve turp gibi küçük türler</td></tr>',
  '<tr><td>10 Lt</td><td>Orta boy saksılar ve kısa balkon kasaları</td></tr>',
  '<tr><td>20 Lt</td><td>Lahana, brokoli ve karnabahar için büyük saksılar; uzun balkon kasaları</td></tr>',
  '<tr><td>40 Lt</td><td>Yükseltilmiş bahçe yatakları, birden çok büyük saksı, bahçede dikim çukurları</td></tr></table>',
  '<h2>Saklama</h2><p>Ambalajın ağzını kapalı tutun; serin, kuru ve doğrudan güneş almayan bir yerde saklayın. Toprak kurumuşsa kullanmadan önce biraz nemlendirin.</p>',
  '<h3>Sık sorulanlar</h3>',
  '<p><strong>Lahanagiller hangi sebzeleri kapsar?</strong> Beyaz ve kırmızı lahana, kara lahana, brokoli, karnabahar, Brüksel lahanası, roka, turp ve şalgam bu ailenin yaygın yetiştirilen üyeleridir.</p>',
  '<p><strong>Bahçe toprağıyla karıştırmam gerekir mi?</strong> Saksı, kasa ve yükseltilmiş yatakta karışım kendi başına kullanılır. Bahçede ise dikim çukuruna ya da toprağın üst katmanına karıştırılabilir.</p>',
  '<p><strong>İçinde gübre var mı?</strong> Karışımın %10’u solucan gübresi, %10’u leonardittir; bunlar organik besin desteği sağlar. Uzun süren yetiştirmede ek gübreleme gerekebilir.</p>',
  '<p><strong>Aynı toprakta her yıl lahanagil yetiştirebilir miyim?</strong> Aynı yerde üst üste lahanagil yetiştirmek, kök uru gibi hastalıkların ve zararlıların birikmesine yol açabilir. Genellikle aynı yere birkaç yıl ara verilmesi önerilir; saksıda toprağı yenileyin ya da sonraki dönemde başka bir aileden sebze yetiştirin.</p>',
  '<p><strong>Lahanagiller dışındaki sebzelerde kullanılır mı?</strong> Nem tutan ve organik maddece zengin toprak isteyen marul, ıspanak gibi yapraklı sebzelerde de kullanılabilir.</p>',
].join('');

// Panelin "Yeni ürün" formunun gönderdiği gövde (alan adları urunApi / alanlariUygula'nın beklediği gibi)
export const GOVDE = {
  name: AD, brand: 'HG', active: true, tax_rate: 20, category: 'toprak', subcategories: ['Sebze ve Meyve Yetiştirme Toprakları'],
  description: ACIK,
  meta_title: 'HG Lahanagiller Toprağı – Lahana, Brokoli, Karnabahar',
  meta_description: 'Lahana, brokoli, karnabahar, roka ve turp için torf, orman toprağı, perlit, solucan gübresi ve leonardit içeren karışım. Saksı ve bahçe yatağı için 5–40 litre.',
  images: ['https://tohumexpress.com/g/' + G + '/image_1080.webp'],
  variant_type: 'Farklı Paket Seçeneği',
  variants: [['5 Lt', 249, 'HG-LHN-05L'], ['10 Lt', 349, 'HG-LHN-10L'], ['20 Lt', 549, 'HG-LHN-20L'], ['40 Lt', 1075, 'HG-LHN-40L']]
    .map(([d, f, sku]) => ({ variant_name: d, price: f, list_price: null, quantity: 1000, sku, barcode: '' })),
};

export async function kayit(K0 = {}) {
  const K = JSON.parse(JSON.stringify(K0));
  const env = { SIPARIS: { get: async () => K, put: async (k, v) => { Object.assign(K, JSON.parse(v)); } } };
  const BASE = { urun: {}, vary: {}, kimlik: {}, paket: {} };
  const req = new Request('https://tohumexpress.com/api/v1/products', { method: 'POST', body: JSON.stringify(GOVDE), headers: { 'content-type': 'application/json' } });
  let durum, govde; const j = (d, s = 200) => { durum = s; govde = d; return d; };
  await urunApi(req, env, '/products', BASE, j);
  if (durum !== 201) throw new Error('ürün oluşturulamadı: ' + durum + ' ' + JSON.stringify(govde));
  const c = K[S];
  // Diğer HG yeni ürünleriyle aynı görsel düzeni: liste görseli 540, galeri 1080 (sayfa hızı)
  c.img = G + '/image_540.webp'; c.galeri = [G + '/image_1080.webp'];
  for (const x of c.secenekler) x.img = c.img;
  return c;
}

if (process.argv[1] && process.argv[1].endsWith('tohumexpress-urun-ekle-lahanagiller.mjs')) {
  const c = await kayit();
  console.error('metab', c.metab.length, '· meta', c.meta.length);
  writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(c, null, 1));
}
