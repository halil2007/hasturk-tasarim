// Ödeme sağlayıcıları kaydı. Yeni sağlayıcı = yeni adaptör dosyası + buraya TEK satır:
//   export { default as <adAnahtarı> } from './<dosya>.js';
// Panel kartları, bağlama ekranı, kartla ödeme seçimi ve geri çağrı adresleri bu listeden otomatik üretilir.
// Sıralama adaptördeki "sira" alanıyla (küçük önce; yoksa 100, sonra ada göre). Sözleşme: docs/odeme/README.md
// Ziraat Katılım bu kayıtta yoktur: mevcut akışı src/tohumexpress/pos.js içinde değişmeden çalışır.
export { default as paytr } from './paytr.js';
export { default as iyzico } from './iyzico.js';
export { default as paratika } from './paratika.js';
