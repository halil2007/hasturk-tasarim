#!/usr/bin/env node
// Gunomac 16 Lt Pompa Bataryası 12V 8Ah: dört mağazanın metinleri (HasTürk Gübre, Tarım Dünyası, Tohum Express, Toprak Karışımları).
// Sahibinin kararı (Aralık 2026): ürün dört sitede aynı adla satılır; fiyat Gunomac sayfasındaki güncel fiyat (1.050 TL, KDV dahil),
// stok 100, KDV %20, marka Gunomac. Gunomac görselleri izinli.
// Bilgiler YALNIZ kaynak sayfadan ve ürün etiketinin fotoğrafından: https://gunomac.com.tr/urun/16lt-pompa-bataryasi-12v-8ah/
// (Aralık 2026). Ölçü, ağırlık ve şarj süresi kaynakta yok; yazılmaz. Model no GNM-B02 etiket fotoğrafından.
// Meta kuralı: başlık ≤60 karakter (marka + ürün tipi + 12V 8Ah), açıklama 120–160 karakter; fiyat, satış dili, boy listesi yok.
// GEO: açıklama tek cümlelik doğrudan cevapla açılır, yalnız bilinen değerlerle tablo, gerçek arama sorusu biçiminde SSS.
//   node scripts/gunomac-pompa-bataryasi-metin.mjs   → veri/tohumexpress/gunomac-16-lt-pompa-bataryasi-12v-8ah/metin.json
import { writeFileSync } from 'node:fs';

export const AD = 'Gunomac 16 Lt Pompa Bataryası 12V 8Ah';
export const SLUG = 'gunomac-16-lt-pompa-bataryasi-12v-8ah';
export const SKU = 'GNM-BAT-12V8';
export const FIYAT = 1050, STOK = 100, KDV = 20, MARKA = 'Gunomac', GOOGLE = '7333'; // Outdoor Power Equipment Batteries
export const KAYNAK = 'https://gunomac.com.tr/urun/16lt-pompa-bataryasi-12v-8ah/';
export const GORSEL = 'https://gunomac.com.tr/wp-content/uploads/2026/12/16lt-pompa-bataryasi-12v-8ah.jpg';
const POMPA = 'GUNO MAC 16 Litre Akülü Sırt İlaçlama Karıştırıcılı Pompa';
const BIZIM = '<a href="/guno-16-lt-akulu-sirt-ilaclama-pompasi">Guno 16 Lt Akülü Sırt İlaçlama Pompası</a>';

const tablo = (s) => '<table><tbody>' + s.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('') + '</tbody></table>';
const sss = (b, s) => `<h2>${b}</h2>` + s.map(([q, a]) => `<h3>${q}</h3><p>${a}</p>`).join('');
const ul = (s) => '<ul>' + s.map((x) => `<li>${x}</li>`).join('') + '</ul>';
const ol = (s) => '<ol>' + s.map((x) => `<li>${x}</li>`).join('') + '</ol>';

const TAM_TABLO = tablo([
  ['Marka', 'Gunomac'], ['Model no (etiket)', 'GNM-B02'], ['Tip kodu', '6-FMD-8'],
  ['Gerilim', '12 V'], ['Kapasite', '8 Ah'],
  ['Akü tipi', 'Kapalı tip kurşun asit (Sealed Lead Acid, SLA), bakım gerektirmez'],
  ['Teknoloji', 'Grafen teknolojisi (etikette belirtilir)'],
  ['Şarj gerilimi, bekleme kullanımı', '13,5 – 13,8 V (25 °C)'],
  ['Şarj gerilimi, döngüsel kullanım', '14,5 – 14,9 V (25 °C)'],
  ['Başlangıç şarj akımı', 'En fazla 2,4 A'],
  ['Bağlantı', 'Kablo soketleriyle; kırmızı kablo (+), siyah kablo (–) kutba'],
  ['İşaret', 'CE'],
  ['Uyumlu pompa (üretici bilgisi)', POMPA],
  ['Paket içeriği', '1 adet 12V 8Ah pompa bataryası'],
]);
const KISA_TABLO = tablo([
  ['Gerilim / kapasite', '12 V / 8 Ah'], ['Akü tipi', 'Kapalı tip kurşun asit (SLA), bakım gerektirmez'],
  ['Tip kodu / model no', '6-FMD-8 / GNM-B02'],
  ['Şarj gerilimi (25 °C)', 'Bekleme 13,5 – 13,8 V; döngüsel 14,5 – 14,9 V'], ['Başlangıç şarj akımı', 'En fazla 2,4 A'],
  ['Bağlantı', 'Kablo soketi; kırmızı (+), siyah (–)'], ['Uyumlu pompa (üretici bilgisi)', POMPA], ['Paket içeriği', '1 adet batarya'],
]);
const DEGISIM = ol([
  'Pompanın şalterini kapatın ve şarj adaptörünü çıkarın.',
  'Batarya yuvasının kapağını açın, eski bataryanın kablo soketlerini çekerek ayırın.',
  'Yeni bataryayı yuvaya yerleştirin; kırmızı kabloyu (+), siyah kabloyu (–) kutba bağlayın.',
  'Kapağı kapatın ve ilk kullanımdan önce bataryayı tam şarj edin.',
]);
const BAKIM = [
  'Şarj için pompanın orijinal şarj adaptörünü kullanın.',
  'Kullanmadığınız dönemlerde (ör. kış) bataryayı en az 2 ayda bir şarj edin; tamamen boş bekletmek ömrünü kısaltır.',
  'Kapalı bir kap içinde şarj etmeyin; kutupları birbirine değdirerek kısa devre yapmayın.',
  'Bataryayı sökmeyin, delmeyin, ateşe atmayın ve yüksek sıcaklıkta saklamayın.',
  'Ömrünü tamamlamış bataryayı çöpe atmayın; atık pil ve akü toplama noktalarına teslim edin.',
];

// ---------- HasTürk Gübre: en kapsamlı metin ----------
const hg = {
  metab: 'Gunomac 16 Lt Pompa Bataryası 12V 8Ah, Kapalı Tip SLA Akü',
  meta: '16 litre akülü sırt ilaçlama pompası için Gunomac 12V 8Ah kapalı tip kurşun asit yedek batarya. Bakım gerektirmez, kablo soketleriyle pompaya bağlanır.',
  aciklama: [
    `<p><strong>${AD}, 16 litrelik akülü sırt ilaçlama pompasında zayıflayan, şarj tutmayan ya da ömrünü tamamlamış bataryanın yerine takılan, bakım gerektirmeyen 12 V 8 Ah kapalı tip kurşun asit (SLA) yedek bataryadır.</strong> Gunomac bu bataryayı ${POMPA} için belirtir.</p>`,
    '<p>Akülü ilaçlama pompalarında zamanla en çok yıpranan parça bataryadır. Şarjı çabuk biten, basıncı düşen ya da hiç çalışmayan bir pompada çoğu zaman pompanın tamamını değil, yalnız bataryayı değiştirmek yeterlidir. Batarya pompanın batarya yuvasına doğrudan takılır ve kablo soketleri bağlanarak kullanılır.</p>',
    '<h2>Teknik özellikler</h2>', TAM_TABLO,
    '<h2>Almadan önce uyumluluğu nasıl kontrol ederim?</h2>',
    '<p>Sipariş vermeden önce pompanızdaki eski bataryanın etiketini okuyun ve şu üç değeri karşılaştırın:</p>',
    ol([
      '<strong>Gerilim:</strong> Eski bataryanın etiketinde 12 V yazmalıdır. Farklı gerilimle çalışan bir pompa için bu batarya uygun değildir.',
      '<strong>Kapasite:</strong> Eski bataryanın kapasitesi 8 Ah olmalıdır. Etikette 6-FMD-8 tip kodu da yazıyor olabilir; bu, aynı 12 V 8 Ah sınıfını gösterir.',
      '<strong>Bağlantı:</strong> Bu batarya pompaya kablo soketleriyle bağlanır; kırmızı kablo artı (+), siyah kablo eksi (–) kutba takılır. Eski bataryanızın kabloları da kutuplara soketle takılıyorsa bağlantı biçimi aynıdır.',
    ]),
    `<p>Üretici bu bataryayı ${POMPA} için önerir. Mağazamızdaki ${BIZIM} da karıştırma motorlu ve 12V 8A akülüdür. Başka marka bir pompada batarya yuvasının ölçüsü farklı olabilir; emin değilseniz eski bataryanın etiketinin ve yuvanın fotoğrafıyla bize yazın, sipariş öncesi birlikte kontrol edelim.</p>`,
    '<h2>Batarya nasıl değiştirilir?</h2>', DEGISIM,
    '<h2>Şarj ve saklama önerileri</h2>', ul(BAKIM),
    '<p>Etiketteki şarj değerleri 25 °C içindir: bekleme kullanımında 13,5 – 13,8 V, döngüsel kullanımda (pompada olduğu gibi şarj edip boşaltarak) 14,5 – 14,9 V; başlangıç şarj akımı en fazla 2,4 A. Pompanın orijinal adaptörü bu değerlere göre hazırlanmıştır; başka bir şarj cihazı kullanmayın.</p>',
    sss('Sık sorulan sorular', [
      ['16 litre akülü ilaçlama pompasının aküsü kaç volt?', `Bu yedek batarya 12 V gerilimde ve 8 Ah kapasitededir. Gunomac onu ${POMPA} için belirtir.`],
      ['İlaçlama pompası aküsü bakım ister mi?', 'Hayır. Batarya kapalı tip kurşun asit (SLA) yapıdadır; sızdırmazdır, su eklemek ya da bakım yapmak gerekmez. Ömrü için düzenli şarj yeterlidir.'],
      ['Pompa bataryası hangi şarj aletiyle şarj edilir?', 'Pompanın orijinal şarj adaptörüyle. Etikete göre başlangıç şarj akımı en fazla 2,4 A, döngüsel kullanımda şarj gerilimi 14,5 – 14,9 V\'tur (25 °C).'],
      ['Kışın kullanılmayan pompanın aküsü nasıl saklanır?', 'Bataryayı en az 2 ayda bir şarj edin ve tamamen boş bekletmeyin; boş beklemek ömrünü kısaltır. Yüksek sıcaklıkta saklamayın.'],
      ['Yeni batarya pompaya nasıl bağlanır?', 'Şalteri kapatıp adaptörü çıkarın, eski bataryanın soketlerini ayırın, yeni bataryada kırmızı kabloyu (+), siyah kabloyu (–) kutba takın. İlk kullanımdan önce tam şarj edin.'],
    ]),
  ].join(''),
};

// ---------- Tarım Dünyası ----------
const td = {
  metab: 'Gunomac 12V 8Ah İlaçlama Pompası Aküsü, 16 Lt Sırt Tipi',
  meta: 'Gunomac 12V 8Ah yedek akü, 16 litre akülü sırt ilaçlama pompası için. Bakım gerektirmeyen kapalı tip kurşun asit yapı; şarj değerleri ve değişim adımları.',
  aciklama: [
    `<p><strong>${AD}, 16 litre akülü sırt ilaçlama pompalarında şarj tutmayan bataryanın yerine takılan 12 V 8 Ah, bakım gerektirmeyen kapalı tip kurşun asit yedek bataryadır.</strong></p>`,
    `<p>Pompanın şarjı çabuk bitiyor, basınç düşüyor ya da motor hiç çalışmıyorsa sorun çoğu zaman bataryadadır; bu durumda yalnız bataryayı değiştirmek yeterlidir. Üretici bataryayı ${POMPA} için önerir.</p>`,
    '<h2>Bilinen değerler</h2>', KISA_TABLO,
    '<h2>Pompama uyar mı?</h2>',
    ul([
      'Eski bataryanın etiketinde <strong>12 V</strong> ve <strong>8 Ah</strong> yazmalı (tip kodu 6-FMD-8 olabilir).',
      'Bağlantı <strong>kablo soketiyle</strong> olmalı: kırmızı kablo (+), siyah kablo (–).',
      `Mağazamızdaki ${BIZIM} da 12V 8A akülüdür. Başka marka pompalarda yuva ölçüsü farklı olabilir; emin değilseniz eski bataryanın etiket fotoğrafıyla bize sorun.`,
    ]),
    '<h2>Değişim adımları</h2>', DEGISIM,
    '<h2>Şarj ve bakım</h2>', ul(BAKIM.slice(0, 4)),
    sss('Sık sorulanlar', [
      ['Akülü ilaçlama pompası aküsü kaç amper?', 'Bu batarya 8 Ah kapasitededir ve 12 V gerilimde çalışır.'],
      ['Pompa aküsüne su eklenir mi?', 'Hayır. Kapalı tip (SLA) ve sızdırmazdır; su ekleme ya da bakım gerektirmez.'],
      ['Pompa aküsü ne sıklıkla şarj edilmeli?', 'Kullanılmayan dönemlerde en az 2 ayda bir şarj edin; tamamen boş bekletmek ömrünü kısaltır.'],
    ]),
  ].join(''),
};

// ---------- Tohum Express ----------
const te = {
  metab: 'Gunomac Pompa Bataryası 12V 8Ah, Akülü Sırt Pompası İçin',
  meta: 'Akülü sırt ilaçlama pompasının şarj tutmayan aküsü için Gunomac 12V 8Ah yedek batarya. Kapalı tip kurşun asit, grafen teknolojili ve CE işaretlidir.',
  aciklama: [
    `<p><strong>${AD}, şarjı çabuk biten ya da hiç çalışmayan 16 litre akülü sırt ilaçlama pompasına takılan 12 V 8 Ah yedek bataryadır.</strong> Kapalı tip kurşun asit (SLA) yapıdadır, bakım gerektirmez; etikette grafen teknolojisiyle üretildiği ve CE işareti yer alır.</p>`,
    `<p>Üretici bataryayı ${POMPA} için belirtir. Pompanın batarya yuvasına doğrudan takılır, kablo soketleri bağlanarak kullanılır.</p>`,
    '<h2>Teknik bilgiler</h2>', KISA_TABLO,
    '<h2>Sipariş öncesi uyumluluk kontrolü</h2>',
    ol([
      'Eski bataryanın etiketinde gerilimin 12 V olduğunu görün.',
      'Kapasitenin 8 Ah olduğunu kontrol edin (6-FMD-8 tip kodu da yazabilir).',
      'Kabloların kutuplara soketle takıldığını doğrulayın: kırmızı (+), siyah (–).',
      `Başka marka pompalarda yuva ölçüsü farklı olabilir. ${BIZIM} 12V 8A akülüdür.`,
    ]),
    '<h2>Nasıl takılır?</h2>', DEGISIM,
    '<h2>Şarj ve saklama</h2>', ul([BAKIM[0], BAKIM[1], BAKIM[2], BAKIM[4]]),
    sss('Sık sorulan sorular', [
      ['Sırt ilaçlama pompası bataryası nasıl değiştirilir?', 'Şalteri kapatın, adaptörü çıkarın, eski bataryanın soketlerini ayırın; yeni bataryada kırmızı kabloyu (+), siyah kabloyu (–) bağlayın ve ilk kullanımdan önce tam şarj edin.'],
      ['12V 8Ah pompa aküsü bakım ister mi?', 'Hayır. Kapalı tip kurşun asit yapıdadır; su ekleme ya da bakım gerekmez.'],
      ['Pompa aküsü hangi adaptörle şarj edilir?', 'Pompanın orijinal şarj adaptörüyle. Başlangıç şarj akımı en fazla 2,4 A\'dir.'],
      ['Kutuda neler var?', '1 adet 12V 8Ah pompa bataryası.'],
    ]),
  ].join(''),
};

// ---------- Toprak Karışımları ----------
const tk = {
  metab: 'Gunomac 16 Lt Pompa Aküsü 12V 8Ah, Bakım Gerektirmez',
  meta: 'Gunomac 12V 8Ah yedek batarya, 16 litre akülü sırt ilaçlama pompası için. Kapalı tip kurşun asit; orijinal adaptörle şarj, kışın 2 ayda bir bakım şarjı.',
  aciklama: [
    `<p><strong>${AD}, 16 litre akülü sırt ilaçlama pompasında yıpranan bataryanın yerine takılan 12 V 8 Ah kapalı tip kurşun asit yedek bataryadır.</strong> Bahçede ve serada kullandığınız pompa şarj tutmuyorsa çoğu zaman bataryayı değiştirmek yeterlidir.</p>`,
    `<p>Üretici bataryayı ${POMPA} için önerir. Sızdırmaz yapıdadır, su ekleme ya da bakım gerektirmez.</p>`,
    '<h2>Özellikler</h2>', KISA_TABLO,
    '<h2>Almadan önce kontrol edin</h2>',
    ul([
      'Eski bataryanın etiketi: 12 V, 8 Ah (tip kodu 6-FMD-8 olabilir).',
      'Bağlantı: kablo soketleri; kırmızı (+), siyah (–).',
      'Başka marka pompalarda yuva ölçüsü farklı olabilir; emin değilseniz eski bataryanın etiket fotoğrafıyla bize sorun.',
    ]),
    '<h2>Değiştirme</h2>', DEGISIM,
    '<h2>Şarj ve saklama</h2>', ul([BAKIM[0], BAKIM[1], BAKIM[3], BAKIM[4]]),
    sss('Sık sorulanlar', [
      ['İlaçlama pompası aküsü kışın nasıl saklanır?', 'En az 2 ayda bir şarj edin, boş bırakmayın ve yüksek sıcaklıktan uzak tutun.'],
      ['Pompa aküsü kaç volt kaç amper?', '12 V gerilim, 8 Ah kapasite.'],
      ['Batarya bakım ister mi?', 'Hayır. Kapalı tip kurşun asit (SLA) yapıdadır; su eklemek gerekmez.'],
    ]),
  ].join(''),
};

export const METIN = { ad: AD, slug: SLUG, sku: SKU, fiyat: FIYAT, stok: STOK, kdv: KDV, marka: MARKA, google: GOOGLE, kaynak: KAYNAK, gorsel: GORSEL, hg, td, te, tk };

// Denetim: meta uzunlukları, yasak ibareler, metinlerin birbirinden farklı olması
const YASAK = /\bTL\b|₺|fiyat|indirim|kampanya|en iyi|en ucuz|kaçırma|hemen al|uygun fiyat|\d+\s*[-–,]\s*\d+\s*(lt|litre)/i;
for (const s of ['hg', 'td', 'te', 'tk']) {
  const M = METIN[s];
  if (M.metab.length > 60) throw new Error(s + ' metab ' + M.metab.length);
  if (M.meta.length < 120 || M.meta.length > 160) throw new Error(s + ' meta ' + M.meta.length);
  if (!M.metab.includes('Gunomac') || !/12V 8Ah/.test(M.metab)) throw new Error(s + ' metab marka/12V 8Ah');
  if (YASAK.test(M.metab + ' ' + M.meta) || /\bTL\b|₺|fiyat|indirim/.test(M.aciklama)) throw new Error(s + ' yasak ibare');
}
if (new Set(['hg', 'td', 'te', 'tk'].map((s) => METIN[s].aciklama)).size !== 4 || new Set(['hg', 'td', 'te', 'tk'].map((s) => METIN[s].metab)).size !== 4) throw new Error('metinler aynı');

if (process.argv[1] && process.argv[1].endsWith('gunomac-pompa-bataryasi-metin.mjs')) {
  writeFileSync(new URL('../veri/tohumexpress/' + SLUG + '/metin.json', import.meta.url), JSON.stringify(METIN, null, 1));
  for (const s of ['hg', 'td', 'te', 'tk']) console.log(s, METIN[s].metab.length, METIN[s].metab, '|', METIN[s].meta.length);
}
