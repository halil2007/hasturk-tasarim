// Pet Shop teması blogu (yalnız /~petshop şablonları): dergi düzeninde liste ve yazı sayfası.
// Liste: şablondaki <!--PS_BLOG_LISTE--> yerine konu sekmeleri, öne çıkan yazı ve kart ızgarası (sekme ve sayfalama istemcide; JS yoksa tüm kartlar görünür).
// Yazı: <!--BLOG_GOVDE--> yerine sayfa yolu, başlık, yazar/tarih/okuma süresi, kapak, içindekiler, paylaş, ilgili yazılar ve ilgili ürünler kabı;
//       <!--BLOG_HEAD--> yerine BlogPosting + BreadcrumbList yapılandırılmış verisi ve Open Graph / Twitter etiketleri.
// Veri: panelden yazılan yazılar (KV "blog:dizin" ve "blog:<slug>", blog-api.js ile aynı kayıtlar); /petshop-demo için şablona gömülü örnek yazılar.
// Marka adı "Firma Adı" yer tutucusudur; sayfa sunulurken markaDoldur (tema-havuz.js) mağaza adını yazar.
import { blogAcik } from './blog-api.js';

const e = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nrm = (s) => String(s || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[âàá]/g, 'a').replace(/[îí]/g, 'i').replace(/[ûú]/g, 'u').replace(/[^a-z0-9]+/g, ' ').trim();
const slugYap = (t) => nrm(t).replace(/ /g, '-').slice(0, 50);
const AD = 'Firma Adı';

// Konu sekmeleri: tür + konu. Bir yazı birden çok sekmede görünebilir (ör. "Yavru köpek beslenmesi": Köpek ve Beslenme).
export const PS_KONU = [['kedi', 'Kedi'], ['kopek', 'Köpek'], ['kus', 'Kuş'], ['akvaryum', 'Akvaryum'], ['kemirgen', 'Kemirgen'], ['beslenme', 'Beslenme'], ['bakim-saglik', 'Bakım ve Sağlık']];
const TURLER = ['kedi', 'kopek', 'kus', 'akvaryum', 'kemirgen'];
// "=x": kelimenin tamamı; boşluklu: ifade; diğerleri: kelime başı (Türkçe ekler için: kedinin, köpeğe → kopeg)
const KOK = {
  kedi: ['kedi', 'kitten'], kopek: ['kopek', 'kopeg', 'puppy'],
  kus: ['=kus', '=kusu', '=kuslar', '=kuslari', '=kusun', '=kuslarin', '=kusunuz', '=kusunuzun', 'muhabbet', 'kanarya', 'papagan', 'paraket', 'sultan papagan'],
  akvaryum: ['akvaryum', 'balik', 'balig'], kemirgen: ['kemirgen', 'hamster', 'tavsan', 'kobay', 'ginepig', 'chinchilla', '=fare', '=fareler'],
  beslenme: ['beslen', 'besle', 'mama', 'ogun', 'diyet', 'odul', 'vitamin', '=yem', '=yemi', 'yemle'],
  'bakim-saglik': ['bakim', 'saglik', 'sagligi', 'hijyen', '=kum', '=kumu', '=kumlari', 'kum kab', 'tuy', 'tirnak', '=asi', '=asilar', 'asilama', 'parazit', 'veteriner', 'temizl', 'hastal', 'su degisim'],
};
export function konular(y) {
  if (Array.isArray(y.konular) && y.konular.length) return y.konular.filter((k) => KOK[k]);
  const t = nrm([y.kategori, ...(Array.isArray(y.etiketler) ? y.etiketler : []), y.baslik].join(' ')), T = t.split(' '), b = ' ' + t + ' ';
  return PS_KONU.map(([k]) => k).filter((k) => KOK[k].some((w) => (w[0] === '=' ? T.includes(w.slice(1)) : w.includes(' ') ? b.includes(' ' + w) : T.some((x) => x.startsWith(w)))));
}
const turOf = (K) => K.find((k) => TURLER.includes(k)) || null;
const KONU_AD = Object.fromEntries(PS_KONU);
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const gun = (iso) => { const d = new Date(iso || Date.now()); return isNaN(d) ? '' : d.toISOString().slice(0, 10); };
const tarihTR = (iso) => { const d = new Date(iso || Date.now()); return isNaN(d) ? '' : d.getUTCDate() + ' ' + AYLAR[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
const kelimeSay = (h) => String(h || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
export const okumaDk = (h) => Math.max(1, Math.round(kelimeSay(h) / 200));
const FOTO_TUR = { kedi: 'tur-kedi', kopek: 'tur-kopek', kus: 'tur-kus', akvaryum: 'tur-balik', kemirgen: 'tur-kemirgen' };
const kapakAl = (y, K) => (y.kapak && /^(https:\/\/|\/)[^\s"'<>]+$/.test(y.kapak) ? y.kapak : '/tohumexpress-foto/ps-' + (FOTO_TUR[turOf(K)] || 'rehber-2') + '.webp'); // kapak yoksa türün fotoğrafı
const mutlak = (o, u) => (/^https?:\/\//.test(u) ? u : o + u);
const ldJs = (x) => '<script type="application/ld+json">' + JSON.stringify(x).replace(/</g, '\\u003c') + '</script>';
const onKes = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; };

// Yazı özeti (liste ve ilgili yazılar için)
export function psOzet(y) {
  const K = konular(y);
  return { slug: y.slug, baslik: y.baslik, ozet: y.ozet || onKes(String(y.html || '').replace(/<[^>]+>/g, ' '), 180), kategori: y.kategori || '', K, kapak: kapakAl(y, K),
    kapak_alt: y.kapak_alt || '', tarih: y.tarih || y.guncelleme || '', guncelleme: y.guncelleme || y.tarih || '', yazar: y.yazar || '', dk: y.dk || (y.html ? okumaDk(y.html) : 0) };
}

function kart(x, i) {
  const k0 = x.K[0], etk = x.kategori || (k0 ? KONU_AD[k0] : 'Rehber'), href = '/blog/' + e(x.slug);
  return `<article class="psB-k${i === 0 ? ' one' : ''}" data-k="${e(x.K.join(' '))}">`
    + `<a class="psB-g" href="${href}" tabindex="-1" aria-hidden="true"><img src="${e(x.kapak)}" alt="${e(x.kapak_alt)}" width="1200" height="800" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></a>`
    + `<div class="psB-i"><div class="psB-m">${k0 ? `<a class="psB-c" href="/blog?konu=${k0}">${e(etk)}</a>` : `<span class="psB-c">${e(etk)}</span>`}${x.dk ? `<span>${x.dk} dk okuma</span>` : ''}</div>`
    + `<h2 class="psB-t"><a href="${href}">${e(x.baslik)}</a></h2>${x.ozet ? `<p>${e(x.ozet)}</p>` : ''}`
    + `<div class="psB-a"><time datetime="${gun(x.tarih)}">${tarihTR(x.tarih)}</time>${x.yazar ? `<span>${e(x.yazar)}</span>` : ''}</div></div></article>`;
}

// Blog listesi: L = yazılar (psOzet ya da ham kayıt). opt.origin: mutlak adresler için site kökü.
export function psBlogListe(govde, L, opt = {}) {
  const o = opt.origin || '', k = opt.kok || o, X = (L || []).map((y) => (y.K ? y : psOzet(y))).sort((a, b) => String(b.tarih).localeCompare(String(a.tarih)));
  const say = {}; for (const x of X) for (const k of x.K) say[k] = (say[k] || 0) + 1;
  let ic;
  if (!X.length) {
    ic = `<section class="psB-bos"><img src="/tohumexpress-foto/ps-rehber-2.webp" alt="" width="1200" height="800" loading="lazy"><div><span class="psB-ust">Çok yakında</span><h2>Bakım rehberimiz hazırlanıyor</h2>`
      + `<p>Beslenme, tüy ve kum bakımı, akvaryum suyu ve daha fazlası üzerine uygulamalı yazılar burada yayımlanacak. O zamana kadar evcil dostunuzun türüne göre ürünlere göz atabilirsiniz.</p>`
      + `<div class="psB-bosL">${TURLER.map((k) => `<a href="/kategori?k=${k}">${KONU_AD[k]}</a>`).join('')}</div></div></section>`;
  } else {
    ic = `<nav class="psB-sek" aria-label="Konular"><a href="/blog" data-konu="" aria-current="page">Tüm yazılar<small>${X.length}</small></a>`
      + PS_KONU.map(([k, ad]) => `<a href="/blog?konu=${k}" data-konu="${k}"${say[k] ? '' : ' class="sifir"'}>${ad}<small>${say[k] || 0}</small></a>`).join('') + '</nav>'
      + `<div class="psB-liste">${X.map(kart).join('')}</div>`
      + `<div class="psB-kbos" hidden><b>Bu konuda henüz yazı yok</b><p>Yeni yazılar eklendikçe burada görünecek.</p><a href="/blog" data-konu="">Tüm yazılara dön</a></div>`
      + '<nav class="psB-sayfa" aria-label="Sayfalar" hidden></nav>';
  }
  const ld = ldJs({ '@context': 'https://schema.org', '@type': 'Blog', name: AD + ' Bakım Rehberi', url: k + '/blog', inLanguage: 'tr-TR', publisher: { '@type': 'Organization', name: AD, url: k + '/' },
    blogPost: X.slice(0, 30).map((x) => ({ '@type': 'BlogPosting', headline: x.baslik, url: k + '/blog/' + x.slug, datePublished: gun(x.tarih), dateModified: gun(x.guncelleme), image: mutlak(o, x.kapak), ...(x.yazar ? { author: { '@type': 'Person', name: x.yazar } } : {}) })) })
    + ldJs({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Ana sayfa', item: k + '/' }, { '@type': 'ListItem', position: 2, name: 'Bakım rehberi', item: k + '/blog' }] });
  const og = `<meta property="og:type" content="website"><meta property="og:site_name" content="${AD}"><meta property="og:title" content="Bakım rehberi | ${AD}"><meta property="og:url" content="${e(k + '/blog')}">`
    + (X[0] ? `<meta property="og:image" content="${e(mutlak(o, X[0].kapak))}">` : `<meta property="og:image" content="${e(o + '/tohumexpress-foto/ps-rehber-2.webp')}">`) + '<meta name="twitter:card" content="summary_large_image">';
  return govde.replace('<!--PS_BLOG_LISTE-->', () => ic).replace('<!--PS_BLOG_HEAD-->', () => (X.length ? '' : '<meta name="robots" content="noindex, follow">') + ld + og); // boş liste dizine alınmaz
}

const PAY = {
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.5-.2z"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.8 3h3.1l-6.8 7.8 8 10.2h-6.3l-4.9-6.3L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.8L17.8 3zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5z"/></svg>',
  fb: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 8V6.3c0-.8.2-1.3 1.4-1.3H17V2.2A21 21 0 0 0 14.7 2C12.4 2 11 3.4 11 5.9V8H8.5v3H11v10h3V11h2.6l.4-3H14z"/></svg>',
  li: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/></svg>',
  pay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
};
const paylas = (url, bas, cls) => `<div class="psY-pay ${cls || ''}" role="group" aria-label="Paylaş">`
  + `<button type="button" class="psY-ps" data-pay="yerel" aria-label="Paylaş" hidden>${PAY.pay}</button>`
  + `<a href="https://wa.me/?text=${encodeURIComponent(bas + ' ' + url)}" target="_blank" rel="noopener nofollow" aria-label="WhatsApp ile paylaş">${PAY.wa}</a>`
  + `<a href="https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&amp;text=${encodeURIComponent(bas)}" target="_blank" rel="noopener nofollow" aria-label="X ile paylaş">${PAY.x}</a>`
  + `<a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener nofollow" aria-label="Facebook ile paylaş">${PAY.fb}</a>`
  + `<button type="button" data-pay="kopya" data-url="${e(url)}" aria-label="Bağlantıyı kopyala">${PAY.li}<span class="psY-ok" aria-live="polite"></span></button></div>`;

// Yazı sayfası. y: tam kayıt (html dahil). opt: { origin (görseller), kok (sayfa adresleri; varsayılan origin), ilgili: [özet] }
export function psBlogSayfa(sablon, y, opt = {}) {
  const o = opt.origin || '', ko = opt.kok || o, K = konular(y), tur = turOf(K), k0 = K[0], etk = y.kategori || (k0 ? KONU_AD[k0] : 'Rehber');
  const bas = []; const kul = new Set();
  let ic = String(y.html || '').replace(/<h2(?: [^>]*)?>([\s\S]*?)<\/h2>/g, (_, t) => { const m = t.replace(/<[^>]+>/g, '').trim(); let i = slugYap(m) || 'b' + bas.length; while (kul.has(i)) i += '-2'; kul.add(i); bas.push([i, m]); return `<h2 id="${i}">${t}</h2>`; });
  ic = ic.replace(/<table([\s>])/g, '<div class="psY-tablo" tabindex="0"><table$1').replace(/<\/table>/g, '</table></div>')
    .replace(/<p>\s*\[urun:([a-z0-9-]{3,120})\]\s*<\/p>|\[urun:([a-z0-9-]{3,120})\]/g, (_, a, b) => `<a class="psY-uk" href="/${a || b}" data-psu="${a || b}" hidden><img alt="" width="88" height="88" loading="lazy"><span><i></i><b></b><small>Ürünü incele →</small></span></a>`);
  const dk = okumaDk(ic), url = ko + '/blog/' + y.slug, purl = url, kapak = kapakAl(y, K), yazar = y.yazar || AD + ' editörü';
  const harf = nrm(yazar).split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toLocaleUpperCase('tr') || 'E';
  const T = Array.isArray(y.etiketler) ? y.etiketler.filter(Boolean).slice(0, 10) : [];
  const ilgili = (opt.ilgili || []).map((x) => (x.K ? x : psOzet(x))).filter((x) => x.slug !== y.slug)
    .map((x) => [x, x.K.filter((k) => K.includes(k)).length * 2 + (turOf(x.K) && turOf(x.K) === tur ? 3 : 0)]).sort((a, b) => b[1] - a[1] || String(b[0].tarih).localeCompare(String(a[0].tarih))).slice(0, 3).map((a) => a[0]);
  const kw = (Array.isArray(y.urun_kelime) && y.urun_kelime.length ? y.urun_kelime : nrm(y.baslik).split(' ').filter((w) => w.length >= 4 && !/^(nasil|neden|nedir|hangi|icin|olan|gibi|ile|veya|kadar|zaman|secimi|secilir|yapilir|degistirilir|adimlar|siklik|miktar|ogun|sayisi|rehberi)$/.test(w))).slice(0, 8);
  const U = { tur, kelime: kw.map(nrm), slugs: (Array.isArray(y.urunler) ? y.urunler : []).filter((s) => /^[a-z0-9-]{3,120}$/.test(s)).slice(0, 8) };
  const toc = bas.length ? `<details class="psY-ic" open><summary>İçindekiler</summary><ol>${bas.map(([i, t]) => `<li><a href="#${i}">${e(t)}</a></li>`).join('')}</ol></details>` : '';
  const govde = `<div class="psY-bar" aria-hidden="true"><i></i></div>
<div class="psY">
<nav class="psB-crumb" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span aria-hidden="true">›</span><a href="/blog">Bakım rehberi</a>${k0 ? `<span aria-hidden="true">›</span><a href="/blog?konu=${k0}">${e(KONU_AD[k0])}</a>` : ''}</nav>
<header class="psY-bas">${k0 ? `<a class="psB-c" href="/blog?konu=${k0}">${e(etk)}</a>` : `<span class="psB-c">${e(etk)}</span>`}
<h1>${e(y.baslik)}</h1>${y.ozet ? `<p class="psY-ozet">${e(y.ozet)}</p>` : ''}
<div class="psY-meta"><span class="psY-av" aria-hidden="true">${e(harf)}</span><div class="psY-mk"><b>${e(yazar)}</b><span><time datetime="${gun(y.tarih)}">${tarihTR(y.tarih)}</time>${gun(y.guncelleme) && gun(y.guncelleme) !== gun(y.tarih) ? ` · Güncelleme: <time datetime="${gun(y.guncelleme)}">${tarihTR(y.guncelleme)}</time>` : ''} · ${dk} dk okuma</span></div>${paylas(purl, y.baslik, 'ust')}</div></header>
<figure class="psY-kapak"><img src="${e(kapak)}" alt="${e(y.kapak_alt || y.baslik)}" width="1200" height="800" fetchpriority="high" decoding="async"></figure>
<div class="psY-izgara${toc ? '' : ' tek'}">${toc ? `<aside class="psY-yan">${toc}<div class="psY-yanpay"><b>Paylaş</b>${paylas(purl, y.baslik)}</div></aside>` : ''}
<article class="psY-govde" id="psYazi">${ic}
${T.length ? `<p class="psY-et">${T.map((t) => `<span>#${e(t)}</span>`).join('')}</p>` : ''}
<div class="psY-son"><span>Bu yazıyı faydalı buldunuz mu? Paylaşın:</span>${paylas(purl, y.baslik)}</div>
<div class="psY-yazar"><span class="psY-av" aria-hidden="true">${e(harf)}</span><div><b>${e(yazar)}</b><p>Bu yazı genel bilgilendirme amaçlıdır. Evcil hayvanınızda hastalık belirtisi, iştahsızlık ya da davranış değişikliği görürseniz veteriner hekiminize danışın.</p></div></div>
</article></div>
<section class="psY-urun" id="psYUrun" hidden><div class="psY-sbas"><h2>Bu yazıyla ilgili ürünler</h2>${tur ? `<a href="/kategori?k=${tur}">Tüm ${e(KONU_AD[tur].toLocaleLowerCase('tr'))} ürünleri →</a>` : '<a href="/kategori">Tüm ürünler →</a>'}</div><div class="psY-ug"></div></section>
${ilgili.length ? `<section class="psY-ilgili"><div class="psY-sbas"><h2>İlgili yazılar</h2><a href="/blog">Tüm yazılar →</a></div><div class="psB-liste uc">${ilgili.map((x) => kart(x, 1)).join('')}</div></section>` : ''}
</div><script>window.PS_BLOG_U=${JSON.stringify(U).replace(/</g, '\\u003c')};</script>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: y.baslik, description: y.meta || y.ozet || '', image: [mutlak(o, kapak)], datePublished: gun(y.tarih), dateModified: gun(y.guncelleme || y.tarih),
    inLanguage: 'tr-TR', mainEntityOfPage: { '@type': 'WebPage', '@id': url }, url, wordCount: kelimeSay(ic), articleSection: etk, ...(T.length ? { keywords: T.join(', ') } : {}),
    author: y.yazar ? { '@type': 'Person', name: y.yazar } : { '@type': 'Organization', name: AD, url: ko + '/' },
    publisher: { '@type': 'Organization', name: AD, url: ko + '/', logo: { '@type': 'ImageObject', url: o + '/tohumexpress-foto/ps-favicon-192.png' } } },
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Ana sayfa', item: ko + '/' }, { '@type': 'ListItem', position: 2, name: 'Bakım rehberi', item: ko + '/blog' },
    ...(k0 ? [{ '@type': 'ListItem', position: 3, name: KONU_AD[k0], item: ko + '/blog?konu=' + k0 }] : []), { '@type': 'ListItem', position: k0 ? 4 : 3, name: y.baslik, item: url }] }];
  if (Array.isArray(y.sss) && y.sss.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: y.sss.map((q) => ({ '@type': 'Question', name: q.soru, acceptedAnswer: { '@type': 'Answer', text: q.cevap } })) });
  const ac = y.meta || y.ozet || '', im = mutlak(o, kapak);
  const head = ld.map(ldJs).join('') + `<meta property="og:type" content="article"><meta property="og:site_name" content="${AD}"><meta property="og:locale" content="tr_TR"><meta property="og:title" content="${e(y.baslik)}"><meta property="og:description" content="${e(ac)}"><meta property="og:url" content="${e(url)}"><meta property="og:image" content="${e(im)}"><meta property="og:image:alt" content="${e(y.kapak_alt || y.baslik)}">`
    + `<meta property="article:published_time" content="${gun(y.tarih)}"><meta property="article:modified_time" content="${gun(y.guncelleme || y.tarih)}"><meta property="article:section" content="${e(etk)}">${T.map((t) => `<meta property="article:tag" content="${e(t)}">`).join('')}`
    + `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${e(y.baslik)}"><meta name="twitter:description" content="${e(ac)}"><meta name="twitter:image" content="${e(im)}">`;
  const kan = /^https:\/\//.test(y.kanonik || '') ? y.kanonik : url, rob = y.noindex ? '<meta name="robots" content="noindex, follow">' : '';
  return sablon.replace('__BASLIK__', e(y.metab || y.baslik)).replace('__META__', e(ac)).replace('__KANONIK__', e(kan)).replace('<!--BLOG_GOVDE-->', () => govde).replace('<!--BLOG_HEAD-->', () => rob + head);
}

// Canlı site: panelden yayımlanan yazılar (Tohum/İP hattının yerleşik statik yazıları bu temada gösterilmez). Okuma süresi için yazılar okunur (en çok 60).
export async function psBlogKv(env, n = 60) {
  if (!env.SIPARIS) return [];
  const D = ((await env.SIPARIS.get('blog:dizin', 'json')) || []).filter((x) => blogAcik(x) && !x.statik).sort((a, b) => String(b.tarih || '').localeCompare(String(a.tarih || ''))).slice(0, n);
  const Y = await Promise.all(D.map((x) => env.SIPARIS.get('blog:' + x.slug, 'json').catch(() => null)));
  return D.map((x, i) => psOzet({ ...x, ...(Y[i] && blogAcik(Y[i]) ? { etiketler: Y[i].etiketler, kapak_alt: Y[i].kapak_alt, dk: okumaDk(Y[i].html) } : {}) }));
}
