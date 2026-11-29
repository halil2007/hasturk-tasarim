// Tohum Express zamanlı blog yazılarının kalite ve SEO kapısı (docs/blog-kalite-kurallari.md'nin Tohum Express uyarlaması).
// Girdi: veri/tohumexpress/blog/takvim/*.json (yazar ajanların ürettiği yazılar). Hata varsa çıkış kodu 1.
// Kullanım: node scripts/tohumexpress-blog-kontrol.mjs [slug ...]   (slug verilmezse hepsi)
import fs from 'node:fs';

const DIZIN = 'veri/tohumexpress/blog/takvim';
const tr = (s) => String(s || '').toLocaleLowerCase('tr-TR');
const ascii = (s) => tr(s).replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
const metin = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const kelimeler = (s) => metin(s).split(/\s+/).filter((w) => /[a-zA-ZçğıöşüÇĞİÖŞÜ0-9]/.test(w));

// Ürün adresleri (gerçek ürünler) ve var olan Tohum Express yazıları
const urunler = new Set(fs.readFileSync(process.env.TE_URUNLER || 'veri/tohumexpress/blog/urun-adresleri.txt', 'utf8').split('\n').map((x) => x.split('\t')[0].trim()).filter(Boolean));
const statik = JSON.parse(fs.readFileSync('veri/tohumexpress/blog/yazilar.json', 'utf8')).map((y) => y.slug);
const tumu = fs.existsSync(DIZIN) ? fs.readdirSync(DIZIN).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(DIZIN + '/' + f, 'utf8'))) : [];
const plan = fs.existsSync('veri/tohumexpress/blog/plan.json') ? JSON.parse(fs.readFileSync('veri/tohumexpress/blog/plan.json', 'utf8')) : [];
const tarihi = Object.fromEntries([...plan, ...tumu].map((y) => [y.slug, y.tarih])); // plandaki (henüz yazılmamış) yazılar da bağlanabilir
const KATEGORI = new Set(['/kategori']);

const SATIS = /hemen (satın|sipariş|al)|sipariş ver|sepete ekle|indirim|kampanya|ücretsiz kargo|stoklarla sınırlı|en uygun fiyat|piyasanın en|garantili|%100 etkili|yüzde yüz etkili|mucize|en iyi gübre|kaçırmayın|fırsat/i;
const OTORITE = /araştırmalara göre|bilimsel olarak kanıtlanmış|uzmanlara göre|uzmanlar(ın)? (öner|söyl)/i;
const IZINLI_DIS = /^https:\/\/([a-z0-9-]+\.)*(gov\.tr|edu\.tr|tarimorman\.gov\.tr|mgm\.gov\.tr|tarsim\.gov\.tr|tuik\.gov\.tr|resmigazete\.gov\.tr|turkiye\.gov\.tr|fao\.org|europa\.eu|rhs\.org\.uk|wikipedia\.org|extension\.[a-z.]+|[a-z.]*\.edu)(\/|$)/i;

function denetle(y) {
  const H = [], U = [];
  const h = String(y.icerik || '');
  const govdeMetin = metin(h), K = kelimeler(h), odak = tr(y.odak).trim();
  if (!/^[a-z0-9-]{5,80}$/.test(y.slug || '')) H.push('slug biçimi');
  if (!y.tarih || isNaN(Date.parse(y.tarih))) H.push('tarih yok');
  const seo = y.seo_baslik || y.baslik;
  if (seo.length < 35 || seo.length > 60) H.push(`SEO başlığı ${seo.length} karakter (35–60)`);
  if (/!|şok|inanamayacak|[A-ZÇĞİÖŞÜ]{5,}/.test(seo)) H.push('başlıkta tıklama tuzağı / bağırma');
  if ((y.meta || '').length < 120 || (y.meta || '').length > 158) H.push(`meta ${(y.meta || '').length} karakter (120–158)`);
  if (!y.ozet || y.ozet.length < 60 || y.ozet.length > 300) H.push('özet 60–300 karakter olmalı');
  if (K.length < 800) H.push(`metin ${K.length} kelime (en az 800)`);
  const h2 = [...h.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => tr(metin(m[1])));
  if (h2.length < 4 || h2.length > 12) H.push(`${h2.length} ara başlık (4–12)`);
  if (new Set(h2).size !== h2.length) H.push('tekrarlanan ara başlık');
  if (/sık sorulan/i.test(h2.join(' '))) H.push('SSS içerikte olmamalı (sss alanına yazılır)');
  if (!/<table[\s>]/.test(h) && !/<ol[\s>]/.test(h)) H.push('tablo ya da numaralı adım yok');
  // Doğrudan cevap: ilk paragraf
  const ilk = (h.match(/^\s*<p>([\s\S]*?)<\/p>/) || [])[1];
  if (!ilk) H.push('ilk öğe paragraf değil (Kısaca cevabı)');
  else {
    const ik = kelimeler(ilk).length; if (ik > 90) H.push(`giriş paragrafı ${ik} kelime (en çok 90)`);
    if (/^(bu yazıda|günümüzde|merhaba)/i.test(metin(ilk))) H.push('giriş kalıp cümleyle başlıyor');
    if (!tr(metin(ilk)).includes(odak)) H.push('odak kelime ilk paragrafta yok');
    if (/<a [^>]*href="\/(?!blog\/|kategori)/.test(ilk)) H.push('giriş paragrafında ürün bağlantısı');
  }
  // Okunabilirlik
  for (const p of h.matchAll(/<p>([\s\S]*?)<\/p>/g)) { const n = kelimeler(p[1]).length; if (n > 150) H.push(`150 kelimeyi aşan paragraf (${n})`); }
  const cumle = govdeMetin.split(/(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ0-9])/).map((c) => kelimeler(c).length).filter((n) => n > 2);
  const ort = cumle.reduce((a, b) => a + b, 0) / Math.max(1, cumle.length);
  if (ort > 22) H.push(`ortalama cümle ${ort.toFixed(1)} kelime (en çok 22)`);
  const uzun = cumle.filter((n) => n > 40).length; if (uzun > 3) H.push(`${uzun} cümle 40 kelimeden uzun (en çok 3)`);
  // Odak kelime
  const tm = tr(govdeMetin), say = odak ? tm.split(odak).length - 1 : 0;
  if (!tr(seo).includes(odak) && !tr(y.baslik).includes(odak)) H.push('odak kelime başlıkta yok');
  if (!tr(y.meta).includes(odak)) H.push('odak kelime meta açıklamada yok');
  if (!h2.some((x) => x.includes(odak))) U.push('odak kelime hiçbir ara başlıkta yok');
  const odakAscii = ascii(odak).replace(/[^a-z0-9]+/g, '-');
  if (!y.slug.includes(odakAscii.split('-').filter((w) => w.length > 2)[0] || '')) U.push('odak kelime adreste yok');
  if (say < 3) H.push(`odak kelime metinde ${say} kez (en az 3)`);
  if (say * odak.split(' ').length / Math.max(1, K.length) > 0.03) H.push('odak yoğunluğu %3 üstü');
  // Dil
  if (SATIS.test(govdeMetin + ' ' + y.meta + ' ' + y.baslik)) H.push('satış dili: ' + (govdeMetin.match(SATIS) || [])[0]);
  if (/₺|\b\d+[.,]?\d*\s?(TL|lira)\b/i.test(govdeMetin)) H.push('fiyat yazılmış');
  if (((govdeMetin.match(/HasTürk/g) || []).length) > 2) H.push('HasTürk 2 kezden fazla');
  if (/\b(uzman|usta)(lar|ları|ımız|a|ı)?\b/i.test(govdeMetin)) H.push('"uzman/usta" sözcüğü');
  if (OTORITE.test(govdeMetin)) H.push('kaynaksız otorite iddiası');
  // Bağlantılar
  const A = [...h.matchAll(/<a\s+[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], tr(metin(m[2]))]);
  const ic = new Set(), urunL = new Set(); let ilkUrunKonum = -1;
  for (const [u, t] of A) {
    if (/^(buraya|tıklayın|bu yazı|link)$/.test(t)) H.push('açıklamasız bağlantı metni: ' + t);
    if (u.startsWith('/blog/')) { const s = u.slice(6).split('#')[0]; ic.add(u);
      if (!statik.includes(s) && !tarihi[s]) H.push('olmayan yazıya bağlantı: ' + s);
      else if (process.env.TAM && !statik.includes(s) && !tumu.some((x) => x.slug === s)) H.push('henüz yazılmamış yazıya bağlantı: ' + s);
      else if (tarihi[s] && Date.parse(tarihi[s]) > Date.parse(y.tarih)) H.push(`yayın anında kapalı yazıya bağlantı: ${s} (${tarihi[s].slice(0, 10)})`); }
    else if (u.startsWith('/kategori')) ic.add(u);
    else if (u.startsWith('/')) { const s = u.slice(1).split(/[?#]/)[0]; ic.add(u); urunL.add(s); if (!urunler.has(s)) H.push('olmayan ürün: ' + s);
      if (ilkUrunKonum < 0) ilkUrunKonum = metin(h.slice(0, h.indexOf('href="' + u + '"'))).length / Math.max(1, govdeMetin.length); }
    else if (/^https?:/.test(u)) { if (!IZINLI_DIS.test(u)) H.push('izin verilmeyen dış bağlantı: ' + u); }
    else H.push('geçersiz bağlantı: ' + u);
  }
  if (ic.size < 3) H.push(`${ic.size} farklı iç bağlantı (en az 3)`);
  if (urunL.size > 6) H.push(`${urunL.size} ürün bağlantısı (en çok 6)`);
  if (ilkUrunKonum >= 0 && ilkUrunKonum < 0.2) H.push('ilk ürün bağlantısı metnin ilk %20\'sinde');
  for (const s of y.urunler || []) if (!urunler.has(s)) H.push('urunler alanında olmayan ürün: ' + s);
  if (!(y.urunler || []).length) U.push('urunler alanı boş');
  // SSS
  const S = y.sss || [];
  if (S.length < 3) H.push(`${S.length} SSS (en az 3)`);
  for (const q of S) { if (!/\?$/.test(q.soru || '')) H.push('SSS sorusu ? ile bitmiyor'); const n = (q.cevap || '').length; if (n < 40 || n > 420) H.push(`SSS cevabı ${n} karakter (40–420)`); }
  // Güvenli HTML
  if (/<(script|style|iframe|img|form|input)\b|on[a-z]+=|javascript:/i.test(h)) H.push('izin verilmeyen HTML');
  const izinli = new Set(['p', 'h2', 'h3', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'strong', 'em', 'a', 'br', 'blockquote', 'caption']);
  for (const m of h.matchAll(/<\/?([a-z0-9]+)/gi)) if (!izinli.has(m[1].toLowerCase())) { H.push('izin verilmeyen etiket: ' + m[1]); break; }
  for (const k of y.kaynaklar || []) if (!IZINLI_DIS.test(k.url || '')) H.push('kaynak alan adı izinli değil: ' + k.url);
  return { H, U, kelime: K.length };
}

const ist = process.argv.slice(2);
let hata = 0, n = 0;
const baslik = new Map(), meta = new Map();
for (const y of tumu) {
  if (ist.length && !ist.includes(y.slug)) continue; n++;
  const { H, U, kelime } = denetle(y);
  const sb = tr(y.seo_baslik || y.baslik); if (baslik.has(sb)) H.push('başlık tekrar: ' + baslik.get(sb)); baslik.set(sb, y.slug);
  if (meta.has(y.meta)) H.push('meta tekrar: ' + meta.get(y.meta)); meta.set(y.meta, y.slug);
  if (H.length) { hata++; console.log(`✗ ${y.slug} (${kelime} kelime)\n   - ` + H.join('\n   - ')); }
  if (U.length && process.env.UYARI) console.log(`! ${y.slug}: ` + U.join('; '));
}
console.log(`${n} yazı · hatalı ${hata}`);
process.exit(hata ? 1 : 0);
