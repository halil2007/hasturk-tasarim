// Pet Shop demosu (/petshop-demo/<ürün>): ürün sayfasının ilk HTML'ine ürünün kendi bilgisi yazılır (başlık, açıklama, sayfa yolu,
// ad, marka, fiyat, görsel, ürün özeti). Şablonda örnek ürün yoktur (veri/petshop/sablon/sayfalar.py); JavaScript çalışmasa da doğru ürün görünür.
// Yalnız tema-havuz.js > petshopDemoYanit çağırır; Tohum Express ve ilaclamapompasi sayfalarına dokunmaz.
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tl = (n) => '₺' + (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const duz = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// u: ornek-urunler.json girdisi, c: CANLI girdisi (fiyat, stok, görsel), K: { slug: [ad, kısa, alt adlar] } (PS_KAT), aciklama: temizlenmiş açıklama HTML'i
export function psUrunSunucu(h, u, c, K = {}, aciklama = '') {
  if (!u || !c) return h;
  const ad = String(u.ad || u.slug), marka = String(u.marka || ''), kat = K[c.kategori] ? K[c.kategori][0] : '', alt = (c.alt || [])[0] || '';
  const katU = '/kategori?k=' + encodeURIComponent(c.kategori || ''), altU = katU + '&alt=' + encodeURIComponent(alt);
  const bas = String(u.metab || ad).replace(/\s*\|\s*(Firma Adı|tohumexpress\.com)\s*$/i, '').trim(), md = String(u.meta || u.kisa || duz(aciklama)).slice(0, 300);
  const gorsel = (c.galeri && c.galeri[0]) || c.img || '';
  const fy = tl(c.fiyat) + (c.eski ? ` <s style="font-size:18px;color:#999;font-weight:500">${tl(c.eski)}</s>` : '');
  const r = (a, b) => { h = h.replace(a, b); };
  r(/<title>[^<]*<\/title>/, `<title>${esc(bas)} | Firma Adı</title>`);
  if (md) r(/(<meta name="description" content=")[^"]*(")/, `$1${esc(md)}$2`);
  r(/(<nav class="crumb"[^>]*>)[\s\S]*?(<\/nav>)/, `$1<a href="/">Ana sayfa</a><span>/</span>${kat ? `<a href="${esc(katU)}">${esc(kat)}</a><span>/</span>` : ''}${alt && kat ? `<a href="${esc(altU)}">${esc(alt)}</a><span>/</span>` : ''}${esc(ad)}$2`);
  r(/(<div class="info">\s*<a class="brand") href="[^"]*">[^<]*(<\/a>)/, `$1 href="/kategori?q=${encodeURIComponent(marka)}">${esc(marka)}$2`);
  r(/(<div class="info">[\s\S]*?<h1 class="serif">)[^<]*(<\/h1>)/, `$1${esc(ad)}$2`);
  r(/(<p class="sub">)[^<]*(<\/p>)/, `$1${esc(String(u.meta || u.kisa || '').slice(0, 220))}$2`);
  r(/<div class="price"><small>/, `<div class="price">${fy}<small>`);
  if (!c.stok) r(/<span class="stock">[^<]*<\/span>/, '<span class="stock" style="color:#b42318">Şu an stokta yok</span>');
  if (gorsel) r(/<img id="mainImg" src="[^"]*" alt="[^"]*">/, `<img id="mainImg" src="${esc(gorsel)}" alt="${esc(ad)}" fetchpriority="high">`);
  r(/(<h2 class="serif t">)[^<]*(<\/h2>)/, `$1${esc(ad)}$2`);
  if (aciklama) r(/(<div class="rich clamp" id="rich">)(<\/div>)/, (m, a, b) => a + aciklama + b);
  r(/(<aside class="side-box">\s*<h3>[^<]*<\/h3>\s*<dl>)<dt>Marka<\/dt><dd>—<\/dd><dt>Kategori<\/dt><dd><a href="\/kategori">Ürünler<\/a><\/dd><dt>Alt kategori<\/dt><dd>—<\/dd>/,
    `$1<dt>Marka</dt><dd>${esc(marka || '—')}</dd><dt>Kategori</dt><dd>${kat ? `<a href="${esc(katU)}">${esc(kat)}</a>` : '—'}</dd><dt>Alt kategori</dt><dd>${esc(alt || '—')}</dd>`);
  r(/(<dt>Fiyat<\/dt><dd>)—(<\/dd>)/, `$1${tl(c.fiyat)}$2`);
  if (kat) r(/<a class="btn sec" href="\/kategori">Tüm ürünler →<\/a>/, `<a class="btn sec" href="${esc(katU)}">Tüm ${esc(kat.toLocaleLowerCase('tr'))} →</a>`);
  r(/(<div class="stickybuy"><b>)(<\/b>)/, `$1${tl(c.fiyat)}$2`);
  return h;
}

// Demo ürün sayfası: ürünü bul, açıklamayı temizle, ilk HTML'i doldur. WhatsApp numarası demoda yer tutucudur (wa.me/?text=: numarasız paylaşım);
// gerçek mağazada numara mağaza ayarından gelir (magaza.js > magazaUygula).
export function psDemoUrun(h, L, C, sl) {
  const u = (L || []).find((x) => x.slug === sl);
  if (!u || !C[sl]) return h;
  let K = {}; const m = h.match(/window\.PS_KAT=(\{[\s\S]*?\});<\/script>/); try { K = m ? JSON.parse(m[1].replace(/<\\\//g, '</')) : {}; } catch (e) {}
  const ac = u.aciklama ? String(u.aciklama).replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, '').replace(/\son[a-z]+="[^"]*"/gi, '') : '';
  return psUrunSunucu(h, u, C[sl], K, ac).replace("const WA_NO = '905051182929';", "const WA_NO = '';");
}
