// Bitkiye özel karışım tablosu (veri/tohumexpress/karisim-formuller.json, 164 bitki) için ortak yardımcılar: bitki adı
// eşleştirme ve Ürün Bul'un tanıdığı anahtarlara çevirme. Kullananlar: Bilge Bey (src/akbilge.js: sohbetteki tarif;
// src/formul.js: /tarif) ve Tohum Express (src/tohumexpress/karisim.js: /urunbul/tarif). Tablo bu dosyada yüklenmez;
// çağıran verir (Tohum Express'te yayın betiği worker'a gömer, Bilge Bey'de paketle gelir).

// Türkçe harfsiz küçük harf, yalnız harf/rakam (tablodaki "adlar" ile aynı biçim)
export const katla = (s) => String(s || '').toLocaleLowerCase('tr-TR').replace(/[çğıöşüâîû]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[c])
  .normalize('NFKD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter(Boolean).join(' ');

// Bitki adı → tablodaki bitki. Ad yazılan metinde tam kelime olarak (kısa bir ekle: "güller", "kahvem") geçmeli; birden
// fazla ad uyarsa en uzunu kazanır ("hercai menekşe" > "menekşe").
const DIZIN = new WeakMap();
export function formulBul(tablo, ad) {
  const L = tablo && Array.isArray(tablo.bitkiler) ? tablo.bitkiler : null, q = katla(ad);
  if (!L || q.replace(/ /g, '').length < 3) return null;
  let D = DIZIN.get(tablo);
  if (!D) {
    D = [];
    for (const b of L) for (const n of b.adlar || []) if (n.length >= 3) D.push([new RegExp('(^| )' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-z]{0,' + (n.length <= 3 ? 3 : 4) + '}( |$)'), n.length, b]);
    DIZIN.set(tablo, D);
  }
  let en = null, bl = 0;
  for (const [re, n, b] of D) if (n > bl && re.test(q)) { en = b; bl = n; }
  return en;
}

// Bilinen bitki adları ("Kauçuk, kauçuk ağacı, ficus elastica") → tablodaki bitki. İlk ad (bitkinin asıl adı) tablodaki bir
// adla birebir aynı olmalı (sonda "bitkisi / ağacı / çiçeği / fidanı" farkı sayılmaz); diğer adlar yalnız birden çok kelimeyse
// ya da tablodaki Latince adsa sayılır. Serbest metindeki gibi kelime araması yapılmaz: "keman yapraklı incir" İncir'e,
// "trabzon hurması (diğer adı: hurma)" Hurma Palmiyesi'ne gitmesin.
const GENEL = / (bitkisi|bitkileri|agaci|agaclari|cicegi|cicekleri|fidani|fidesi)$/;
const ADLAR = new WeakMap();
export function formulAdla(tablo, adlar) {
  const L = tablo && Array.isArray(tablo.bitkiler) ? tablo.bitkiler : null;
  if (!L) return null;
  let M = ADLAR.get(tablo);
  if (!M) {
    M = { ad: new Map(), latin: new Map() };
    for (const b of L) {
      for (const n of b.adlar || []) for (const k of [n, n.replace(GENEL, '')]) if (k.length >= 3 && !M.ad.has(k)) M.ad.set(k, b);
      for (const n of String(b.latin || '').split(',').map(katla)) if (n.length >= 3 && !M.latin.has(n)) M.latin.set(n, b);
    }
    ADLAR.set(tablo, M);
  }
  const A = String(adlar || '').split(/[,;/]/).map(katla).filter((n) => n.length >= 3);
  for (let i = 0; i < A.length; i++) {
    const n = A[i];
    const b = (i === 0 || n.includes(' ')) && (M.ad.get(n) || M.ad.get(n.replace(GENEL, ''))) || M.latin.get(n);
    if (b) return b;
  }
  return null;
}

// HasTürk Gübre ve Tarım Dünyası'ndaki Ürün Bul (public/pm-search.js) dere kumu ve zeoliti tanımaz: bu sitelere giden
// oranlarda en yakın bileşene yazılır, ölçüsü birleştirilir (Tohum Express'in kopyası ikisini de tanır, eşleme gerekmez).
export const ESKI_KARSILIK = { 'dere-kumu': 'pomza', zeolit: 'vermikulit' };
export function karsilikla(parts, K = ESKI_KARSILIK) {
  const x = [];
  for (const [n, k0] of parts) {
    const k = K[k0] || k0, v = x.find((r) => r[1] === k);
    if (v) v[0] = Math.round((v[0] + n) * 100) / 100; else x.push([n, k]);
  }
  return x;
}
