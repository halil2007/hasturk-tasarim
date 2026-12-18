// Sunucuda yazılan SEO katmanı: arama motorları ve JavaScript çalıştırmayan yapay zekâ tarayıcıları
// (GPTBot, ClaudeBot, PerplexityBot …) sayfanın asıl içeriğini ilk HTML'de görür.
// Tarayıcıdaki betikler aynı alanları sonradan yine doldurur; burada yazılan değerler onlarla aynıdır.
import { urunDisa } from './katalog-api.js';
import { slugla, MARKA_YOL } from './kat-yol.js';

const SITE = 'https://tohumexpress.com';
const MAGAZA = 'Tohum Express';
export const KAT_AD = { fide: 'Fideler', sebze: 'Sebze Tohumları', ata: 'Ata Tohumları', aroma: 'Aromatik & Yeşillik', cicek: 'Çiçek Tohumları', cim: 'Çim & Yonca', meyve: 'Meyve Tohumu', set: 'Aylık Tohum Setleri', toprak: 'Topraklar', gubre: 'Gübreler', yatak: 'Bahçe Yatakları ve Kuleleri', saksi: 'Saksılar', ekipman: 'Bahçe Ekipmanları', hasere: 'Halk Sağlığı Ürünleri', bitki: 'Bitkiler', pompa: 'İlaçlama Pompaları' };
// Kendi adresi olan alt kategoriler (ilaçlama pompası sitesinde yayın betiği doldurur): { 'Alt ad': '/adres' }
export const ALT_ADRES = {};
const katUrl = (k) => SITE + '/kategori?k=' + encodeURIComponent(k);
const altUrl = (k, a) => (ALT_ADRES[a] ? SITE + ALT_ADRES[a] : katUrl(k) + '&alt=' + encodeURIComponent(a));

const TOHUM = new Set(['fide', 'sebze', 'ata', 'aroma', 'cicek', 'cim', 'meyve', 'set']);
export const esc = (x) => String(x ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const duz = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const ld = (o) => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, '\\u003c') + '</script>';
const tl = (n) => '₺' + Number(n).toLocaleString('tr-TR', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const buyuk = (u) => String(u || '').replace('/image_540.webp', '/image_1080.webp').replace(/\/540\//, '/1080/');
const adN = (x) => String(x || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const mutlak = (u) => (!u ? '' : /^https?:/.test(u) ? u : SITE + (u[0] === '/' ? '' : '/') + u);

// Open Graph + Twitter etiketleri (sayfada yoksa)
export function ogEtiketleri(o) {
  const m = (p, c) => (c ? `<meta property="${p}" content="${esc(c)}">` : '');
  const n = (p, c) => (c ? `<meta name="${p}" content="${esc(c)}">` : '');
  return m('og:type', o.tur || 'website') + m('og:title', o.baslik) + m('og:description', o.aciklama) + m('og:url', o.url) + m('og:image', o.gorsel) + m('og:locale', 'tr_TR')
    + (o.fiyat != null ? m('product:price:amount', Number(o.fiyat).toFixed(2)) + m('product:price:currency', 'TRY') + m('product:availability', o.stokta ? 'in stock' : 'out of stock') : '')
    + n('twitter:card', o.gorsel ? 'summary_large_image' : 'summary') + n('twitter:title', o.baslik) + n('twitter:description', o.aciklama) + n('twitter:image', o.gorsel);
}

// Genel: başlık/açıklama/kanonik adresten eksik Open Graph / Twitter etiketlerini tamamlar (var olanlara dokunmaz)
export function ogGenel(govde, varsayilanGorsel) {
  const un = (x) => String(x || '').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const al = (re) => un((govde.match(re) || [])[1]);
  const t = al(/<meta property="og:title" content="([^"]*)"/) || al(/<title>([^<]*)<\/title>/), d = al(/<meta property="og:description" content="([^"]*)"/) || al(/<meta name="description" content="([^"]*)"/);
  const k = al(/<link rel="canonical" href="([^"]*)"/), g = al(/<meta property="og:image" content="([^"]*)"/) || varsayilanGorsel;
  const m = (p, c) => (c && !new RegExp('property="' + p + '"').test(govde) ? `<meta property="${p}" content="${esc(c)}">` : '');
  const n = (p, c) => (c && !new RegExp('name="' + p + '"').test(govde) ? `<meta name="${p}" content="${esc(c)}">` : '');
  const ek = m('og:type', 'website') + m('og:title', t) + m('og:description', d) + m('og:url', k) + m('og:image', g) + m('og:locale', 'tr_TR')
    + n('twitter:card', g ? 'summary_large_image' : 'summary') + n('twitter:title', t) + n('twitter:description', d) + n('twitter:image', g);
  return ek ? govde.replace('</head>', ek + '\n</head>') : govde;
}

// Ürün sayfası: örnek şablon içeriği (Altınvadi domates) yerine açılan ürünün başlığı, sayfa yolu, fiyatı, stoğu ve açıklaması;
// Product + BreadcrumbList yapılandırılmış verisi ve Open Graph.
export function urunSayfasi(govde, s, BASE, K, opt = {}) {
  const u = urunDisa(s, BASE, K, true);
  if (!u) return govde;
  u.name = adN(u.name); u.brand = adN(u.brand);
  const U = opt.ubStr ? ubOku(opt.ubStr) : null;
  const katK = u.category || (U && U.urunKat[s]) || opt.kat || null, katAd = KAT_AD[katK] || opt.katAd || null;
  let vs = (u.variants || []).filter((v) => v.price != null && +v.price > 0);
  if (!vs.length) vs = (u.variants || []).filter((v) => v.price != null && +v.price === 0 && v.in_stock); // ücretsiz ürün (ör. 0 TL dijital rehber): Offer fiyatı 0.00
  const fiyatlar = vs.map((v) => +v.price), enAz = fiyatlar.length ? Math.min(...fiyatlar) : null;
  const v0 = vs.find((v) => +v.price === enAz) || vs[0] || {};
  const stokta = vs.some((v) => v.in_stock);
  const tanim = duz(u.meta_description) || duz(u.description).slice(0, 300);
  const gorseller = [...new Set([u.image, ...(u.images || [])].filter(Boolean).map((x) => buyuk(mutlak(x))))].slice(0, 10);
  const url = SITE + '/' + s;
  const altIlk = (u.subcategories || []).find((a) => ALT_ADRES[a]);
  const sev = [...(katAd ? [[katAd, katUrl(katK)]] : []), ...(katAd && altIlk ? [[altIlk, altUrl(katK, altIlk)]] : [])]; // sayfa yolu seviyeleri

  if (s !== 'altinvadi-koy-tipi-domates-tohumu-5-gr') { // şablonun kendi ürünü değilse görünen içerik bu ürüne göre yazılır
    const yol = `<a href="/">Ana sayfa</a><span>/</span>${sev.map(([n, h]) => `<a href="${esc(h.replace(SITE, ''))}">${esc(n)}</a><span>/</span>`).join('')}${esc(u.name)}`;
    govde = govde.replace(/(<nav class="crumb"[^>]*>)[\s\S]*?(<\/nav>)/, `$1${yol}$2`)
      .replace(/(<div class="info">\s*<a class="brand") href="[^"]*"([^>]*>)[^<]*(<\/a>)/, `$1 href="${u.brand && slugla(u.brand) ? MARKA_YOL + '/' + slugla(u.brand) : '/'}"$2${esc(u.brand || MAGAZA)}$3`)
      .replace(/(<div class="info">[\s\S]*?<h1 class="serif">)[^<]*(<\/h1>)/, `$1${esc(u.name)}$2`)
      .replace(/(<p class="sub">)[^<]*(<\/p>)/, `$1${esc(duz(u.meta_description))}$2`)
      .replace(/(<h2 class="serif t">)[^<]*(<\/h2>)/, `$1${esc(u.name)}$2`);
    if (enAz != null) {
      const eski = v0.list_price != null && +v0.list_price > enAz ? ` <s style="font-size:18px;color:#999;font-weight:500">${tl(+v0.list_price)}</s>` : '';
      govde = govde.replace(/<div class="price">[\s\S]*?<\/div>/, `<div class="price">${tl(enAz)}${eski}<small>KDV dahil</small></div>`);
    }
    govde = govde.replace(/<span class="stock">[^<]*<\/span>/, stokta ? '<span class="stock">Stokta</span>' : '<span class="stock" style="color:#b42318">Şu an stokta yok</span>');
    // Açıklama (ürün hakkında)
    if (u.description) govde = govde.replace(/(<div class="rich clamp" id="rich">)[\s\S]*?(<\/div>\s*(?:<button[^>]*id="moreb"|<\/div>))/, (m, a, b) => a + u.description + b);
    // Ürün özeti kutusu (tarayıcıdaki betikle aynı sıra: marka, kategori, tür, yetiştirme, [gizli ×2], fiyat)
    const gz = ' style="display:none"';
    govde = govde.replace(/(<aside class="side-box">\s*<h3>[^<]*<\/h3>\s*<dl>)[\s\S]*?(<\/dl>)\s*<a class="btn sec" href="[^"]*">[^<]*<\/a>/, (m, a, b) => a
      + `<dt>Marka</dt><dd>${esc(u.brand || MAGAZA)}</dd><dt>Kategori</dt><dd>${katAd ? `<a href="/kategori?k=${encodeURIComponent(katK)}">${esc(katAd)}</a>` : '—'}</dd><dt>Tür</dt><dd>—</dd><dt>Yetiştirme</dt><dd>—</dd><dt${gz}></dt><dd${gz}></dd><dt${gz}></dt><dd${gz}></dd><dt>Fiyat</dt><dd>${enAz != null ? tl(enAz) : '—'}</dd>`
      + b + (katAd ? `<a class="btn sec" href="/kategori?k=${encodeURIComponent(katK)}">Tüm ${esc(katAd.toLocaleLowerCase('tr'))} →</a>` : ''));
    govde = govde.replace(/<section class="blk faq">[\s\S]*?<\/section>/, '<section class="blk faq" style="display:none"></section>') // örnek ürünün SSS'si
      .replace(/(<div class="head"><div><h2 class="serif">)Diğer domates tohumları(<\/h2><p>)[^<]*(<\/p>)/, `$1Benzer ürünler$2${esc(katAd || '')}$3`);
    // Küçük görseller: örnek ürünün görselleri kalmasın
    const kucuk = gorseller.length ? gorseller.map((g, i) => `<button class="${i ? '' : 'on'}" data-i="${i}"><img src="${esc(g.replace('/image_1080.', '/image_540.').replace(SITE, ''))}" alt="${esc(u.name)}${i ? ' – görsel ' + (i + 1) : ''}" loading="lazy"></button>`).join('') : '';
    govde = govde.replace(/(<div class="thumbs">)[\s\S]*?(<\/div>\s*<div class="main-im">)/, `$1${kucuk}$2`);
    // Ekim bilgisi kutuları örnek ürüne ait: sunucuda boş bırakılır, tohumlarda tarayıcı doldurur, diğerlerinde gizler
    govde = govde.replace(/(<div class="facts">)[\s\S]*?(<\/div>\s*<div class="yearbar">)/, '$1<div><small></small><b></b></div><div><small></small><b></b></div><div><small></small><b></b></div>$2')
      .replace(/(<div class="grow">\s*<span class="eyb"[^>]*>[^<]*<\/span>\s*<h2 class="serif">)[^<]*(<\/h2>\s*<p>)[^<]*(<\/p>)/, '$1$2$3')
      .replace(/(<div class="tl">)[\s\S]*?(<\/div>\s*<div class="spec">)/, '$1$2')
      .replace(/(<div class="spec">)[\s\S]*?(<\/div>\s*(?:<p class="src">|<\/div>\s*<\/section>))/, '$1$2');
    if (katK && !TOHUM.has(katK)) govde = govde.replace('<div class="facts">', '<div class="facts" style="display:none">').replace('<div class="yearbar">', '<div class="yearbar" style="display:none">').replace('<section class="blk" id="ekim">', '<section class="blk" id="ekim" style="display:none">').replace('<div class="qlinks">', '<div class="qlinks" style="display:none">');
  }

  // Yapılandırılmış veri: Product (+ seçenekler), puan yalnız bu sitede yazılan yorumlardan
  const kargo = (f) => ({ '@type': 'OfferShippingDetails', shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'TR' }, shippingRate: { '@type': 'MonetaryAmount', value: opt.esik != null && f >= opt.esik ? 0 : (opt.kargo ?? 110), currency: 'TRY' } });
  const teklif = (v, ad) => ({ '@type': 'Offer', url, priceCurrency: 'TRY', price: Number(v.price).toFixed(2), availability: v.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', itemCondition: 'https://schema.org/NewCondition', ...(ad ? { name: ad } : {}), ...(v.sku ? { sku: v.sku } : {}), seller: { '@type': 'Organization', name: MAGAZA }, shippingDetails: kargo(+v.price) });
  const P = { '@context': 'https://schema.org', '@type': 'Product', '@id': url + '#urun', url, name: u.name, description: tanim || u.name, image: gorseller, brand: { '@type': 'Brand', name: u.brand || MAGAZA } };
  if (katAd) P.category = katAd;
  if (v0.sku) P.sku = v0.sku;
  const gtin = /^\d{8}$|^\d{12,14}$/.test(String(v0.barcode || '')) ? v0.barcode : null; if (gtin) P.gtin = gtin;
  if (vs.length > 1) P.offers = { '@type': 'AggregateOffer', priceCurrency: 'TRY', lowPrice: Math.min(...fiyatlar).toFixed(2), highPrice: Math.max(...fiyatlar).toFixed(2), offerCount: vs.length, availability: stokta ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', offers: vs.map((v) => teklif(v, u.name + (v.variant_name ? ' – ' + v.variant_name : ''))) };
  else if (vs.length) P.offers = teklif(vs[0]);
  const yerel = (opt.yorumlar || []).filter((x) => x && !x.a && +x.y >= 1 && +x.y <= 5);
  if (yerel.length) {
    P.aggregateRating = { '@type': 'AggregateRating', ratingValue: (yerel.reduce((t, x) => t + +x.y, 0) / yerel.length).toFixed(1), reviewCount: yerel.length, bestRating: 5, worstRating: 1 };
    P.review = yerel.filter((x) => x.m).slice(0, 5).map((x) => ({ '@type': 'Review', reviewRating: { '@type': 'Rating', ratingValue: +x.y, bestRating: 5 }, author: { '@type': 'Person', name: x.k || 'Müşteri' }, reviewBody: x.m, ...(x.t ? { datePublished: x.t } : {}) }));
  }
  const B = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [[ 'Ana sayfa', SITE + '/'], ...sev, [u.name, url]].map(([n, h], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: h })) };
  govde = govde.replace(/<script type="application\/ld\+json">\s*\{[^<]*"@type":\s*"Product"[\s\S]*?<\/script>/g, '');
  const baslik = (govde.match(/<title>([^<]*)<\/title>/) || [])[1] || u.name;
  govde = govde.replace('</head>', ld(P) + ld(B) + ogEtiketleri({ tur: 'product', baslik: baslik.replace(/&amp;/g, '&'), aciklama: tanim, url, gorsel: gorseller[0], fiyat: enAz, stokta }) + '\n</head>');
  return govde;
}

// Kategori sayfası: başlık ve giriş, ilk 20 ürün (bağlantı, ad, fiyat), ItemList + BreadcrumbList.
// Ürün listesi Ürün Bul verisinden (kategori ağacı) + katalogdaki yeni ürünlerin kategorisinden.
let UB = null, UBK = '';
function ubOku(str) {
  if (UB && UBK === str.length + ':' + str.slice(0, 64)) return UB;
  let d = null; try { d = JSON.parse(str); } catch (e) { return null; }
  const cats = new Map((d.cats || []).map((c) => [c.id, c]));
  const kokK = (id) => { let c = cats.get(id), g = 0; while (c && g++ < 8) { const m = /kategori\?k=([a-z]+)/.exec(c.s || ''); if (m) return m[1]; c = cats.get(c.p); } return null; }; // en yakın kategori adresi
  const kat = {}, alt = {};
  for (const it of d.items || []) for (const cid of it.c || []) {
    const k = kokK(cid); if (!k) continue; (kat[k] = kat[k] || []).push(it.s);
    for (let c = cats.get(cid), g = 0; c && g < 4; c = cats.get(c.p), g++) { // alt kategori: adresindeki alt= ya da üst kategorisi olan ad
      const am = /[?&]alt=([^&]+)/.exec(c.s || ''); let an = null; try { an = am ? decodeURIComponent(am[1]) : c.p ? c.n : null; } catch (e) {}
      if (an) (alt[k + '|' + an] = alt[k + '|' + an] || []).push(it.s); }
  }
  for (const k of Object.keys(kat)) kat[k] = [...new Set(kat[k])]; for (const k of Object.keys(alt)) alt[k] = [...new Set(alt[k])];
  const urunKat = {}; for (const [k, L] of Object.entries(kat)) for (const x of L) if (!urunKat[x] || (kat[urunKat[x]] || []).length > L.length) urunKat[x] = k; // en dar kategori
  UB = { kat, alt, urunKat }; UBK = str.length + ':' + str.slice(0, 64); return UB;
}

export function kategoriSayfasi(govde, o) {
  const { kk, altAd, BASE, K, ubStr, h1, giris, ustAlt, liste } = o;
  if (!kk || !KAT_AD[kk]) return govde;
  const U = ubStr ? ubOku(ubStr) : null;
  let L = liste ? [...liste] : (U && (altAd ? U.alt[kk + '|' + altAd] : U.kat[kk])) || [];
  if (!liste) for (const [s, c] of Object.entries(K || {})) if (c && c.aktif !== false && c.kategori === kk && (!altAd || (c.alt || []).includes(altAd))) L.push(s);
  L = [...new Set(L)];
  const urunler = L.map((s) => urunDisa(s, BASE, K)).filter((u) => u && u.active && u.variants && u.variants.length).map((u) => ({ ...u, name: adN(u.name), brand: adN(u.brand) }));
  urunler.sort((a, b) => (b.variants.some((v) => v.in_stock) ? 1 : 0) - (a.variants.some((v) => v.in_stock) ? 1 : 0));
  const ad = altAd || KAT_AD[kk], url = ustAlt ? katUrl(kk) + '&alt2=' + encodeURIComponent(altAd) : altAd ? altUrl(kk, altAd) : katUrl(kk);
  const H = h1 === undefined ? KAT_AD[kk] : h1;
  if (H) govde = govde.replace(/<h1 id="kH">[^<]*<\/h1>/, `<h1 id="kH">${esc(H)}</h1>`);
  govde = govde.replace(/<span id="kC">[^<]*<\/span>/, ustAlt ? `<a href="/kategori?k=${encodeURIComponent(kk)}">${esc(KAT_AD[kk])}</a> / <a href="${esc(altUrl(kk, ustAlt).replace(SITE, ''))}">${esc(ustAlt)}</a> / <span id="kC">${esc(altAd)}</span>` : altAd ? `<a href="/kategori?k=${encodeURIComponent(kk)}">${esc(KAT_AD[kk])}</a> / <span id="kC">${esc(altAd)}</span>` : `<span id="kC">${esc(KAT_AD[kk])}</span>`);
  if (giris != null) govde = govde.replace(/<p id="kP">[^<]*<\/p>/, `<p id="kP">${esc(giris)}</p>`);
  const ilk = urunler.slice(0, 20);
  const kart = (u) => { const f = Math.min(...u.variants.map((v) => +v.price || Infinity)), st = u.variants.some((v) => v.in_stock), cok = u.variants.length > 1;
    return `<a class="card${st ? '' : ' is-out'}" href="/${esc(u.slug)}"><div class="im">${st ? '' : '<span class="badge out">Tükendi</span>'}${u.image ? `<img loading="lazy" src="${esc(u.image.replace(SITE, ''))}" alt="${esc(u.name)}">` : ''}</div><div class="bd"><span class="br">${esc(u.brand || MAGAZA)}</span><h3>${esc(u.name)}</h3><div class="pr"><b>${Number.isFinite(f) ? tl(f) : ''}</b>${cok ? '<small style="font-weight:500;color:var(--muted);font-size:12.5px">\'den başlayan</small>' : ''}</div></div></a>`; };
  if (ilk.length) govde = govde.replace('<div class="grid3" id="grid"></div>', `<div class="grid3" id="grid">${ilk.map(kart).join('')}</div>`);
  const IL = { '@context': 'https://schema.org', '@type': 'ItemList', name: ad, numberOfItems: urunler.length, itemListElement: ilk.map((u, i) => ({ '@type': 'ListItem', position: i + 1, url: SITE + '/' + u.slug, name: u.name })) };
  const B = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Ana sayfa', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: KAT_AD[kk], item: katUrl(kk) }, ...(ustAlt ? [{ '@type': 'ListItem', position: 3, name: ustAlt, item: altUrl(kk, ustAlt) }] : []), ...(altAd ? [{ '@type': 'ListItem', position: ustAlt ? 4 : 3, name: altAd, item: url }] : [])] };
  const CP = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: ad, url, isPartOf: { '@type': 'WebSite', name: MAGAZA, url: SITE + '/' } };
  const gorsel = ilk.find((u) => u.image);
  return govde.replace('</head>', ld(CP) + (ilk.length ? ld(IL) : '') + ld(B) + (gorsel ? `<meta property="og:image" content="${esc(buyuk(mutlak(gorsel.image)))}">` : '') + '\n</head>');
}
