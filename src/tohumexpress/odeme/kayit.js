// Ödeme sağlayıcıları kaydı. Yeni sağlayıcı = yeni adaptör dosyası + buraya TEK satır:
//   export { default as <adAnahtarı> } from './<dosya>.js';
// Panel kartları, bağlama ekranı, kartla ödeme seçimi ve geri çağrı adresleri bu listeden otomatik üretilir.
// Sıralama adaptördeki "sira" alanıyla (küçük önce; yoksa 100, sonra ada göre). Sözleşme: docs/odeme/README.md
// Ziraat Katılım bu kayıtta yoktur: mevcut akışı src/tohumexpress/pos.js içinde değişmeden çalışır.
export { default as paytr } from './paytr.js';
export { default as iyzico } from './iyzico.js';
export { default as paratika } from './paratika.js';
// Türkiye'deki ödeme kuruluşları (ayrı ayrı yazıldı; sözleşme ekleri — kartSunucuda, kartAlanlari ay/yil, tip 'html', sakla,
// 'bekle', ham bildirim — katmanda ve akışta karşılanır; bkz. docs/odeme/README.md)
export { default as sipay } from './sipay.js';
export { default as qnbpay } from './qnbpay.js';
export { default as mokaUnited } from './moka-united.js';
export { default as lidio } from './lidio.js';
export { default as tosla } from './tosla.js';
export { default as paynkolay } from './paynkolay.js';
export { default as tami } from './tami.js';
export { default as esnekpos } from './esnekpos.js';
