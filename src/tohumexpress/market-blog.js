// Market teması blogu (yalnız /~market şablonları): tarif ve mutfak rehberi düzeni.
// Liste: <!--MK_BLOG_LISTE--> yerine tür sekmeleri ve tarif kartları (süre, kişi); <!--MK_BLOG_HEAD--> yerine Blog + BreadcrumbList verisi.
// Yazı: <!--BLOG_GOVDE--> yerine tarif düzeni: süre/kişi kutuları, kapak, malzemeler (ürüne bağlıysa "sepete ekle"), adım adım yapılış, ipucu;
//       panelden yazılan düz yazılarda (malzeme listesi yoksa) yazı gövdesi aynı düzende. <!--BLOG_HEAD--> yerine Recipe ya da BlogPosting verisi.
// Veri: panel yazıları (KV "blog:dizin" / "blog:<slug>") ya da /market-demo için şablona gömülü örnek tarifler (veri/market/sablon/blog-demo.json).
import { blogAcik } from './blog-api.js';

const e = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const AD = 'Firma Adı';
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const gun = (iso) => { const d = new Date(iso || Date.now()); return isNaN(d) ? '' : d.toISOString().slice(0, 10); };
const tarihTR = (iso) => { const d = new Date(iso || Date.now()); return isNaN(d) ? '' : d.getUTCDate() + ' ' + AYLAR[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
const kelime = (h) => String(h || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
const ldJs = (x) => '<script type="application/ld+json">' + JSON.stringify(x).replace(/</g, '\\u003c') + '</script>';
const mutlak = (o, u) => (/^https?:\/\//.test(u) ? u : o + u);
const kapakAl = (y) => (y.kapak && /^(https:\/\/|\/)[^\s"'<>]+$/.test(y.kapak) ? y.kapak : '/tohumexpress-foto/mk-blog-1.webp');
const toplamDk = (y) => (y.sure ? (+y.sure.hazirlik || 0) + (+y.sure.pisirme || 0) : 0);
const dk = (n) => (n >= 60 ? Math.floor(n / 60) + ' sa' + (n % 60 ? ' ' + (n % 60) + ' dk' : '') : n + ' dk');

export function mkOzet(y) {
  return { slug: y.slug, baslik: y.baslik, ozet: y.ozet || String(y.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160), kategori: y.kategori || 'Mutfak rehberi',
    kapak: kapakAl(y), kapak_alt: y.kapak_alt || '', tarih: y.tarih || '', sure: y.sure || null, tarif: Array.isArray(y.malzemeler) && y.malzemeler.length > 0 };
}
const kart = (x) => `<article class="mkBk" data-k="${e(x.kategori)}"><a href="/blog/${e(x.slug)}"><img src="${e(x.kapak)}" alt="${e(x.kapak_alt)}" width="1200" height="800" loading="lazy" decoding="async">`
  + `<div><span class="mkBk-c">${e(x.kategori)}</span><h2>${e(x.baslik)}</h2>${x.ozet ? `<p>${e(x.ozet)}</p>` : ''}<small>${x.sure ? `${dk(toplamDk(x))} · ${+x.sure.kisi || ''} kişilik` : tarihTR(x.tarih)}</small></div></a></article>`;

export function mkBlogListe(govde, L, opt = {}) {
  const o = opt.origin || '', k = opt.kok || o, X = (L || []).map((y) => (y.tarif !== undefined ? y : mkOzet(y))).sort((a, b) => String(b.tarih).localeCompare(String(a.tarih)));
  const T = [...new Set(X.map((x) => x.kategori))];
  const ic = X.length
    ? (T.length > 1 ? `<nav class="mkBs" aria-label="Tür"><button type="button" data-mkbk="" aria-pressed="true">Tümü<small>${X.length}</small></button>${T.map((t) => `<button type="button" data-mkbk="${e(t)}" aria-pressed="false">${e(t)}<small>${X.filter((x) => x.kategori === t).length}</small></button>`).join('')}</nav>` : '')
      + `<div class="mkBl">${X.map(kart).join('')}</div>`
    : '<div class="mkBos"><p>Tarifler ve mutfak rehberi yazıları yakında burada yayımlanacak.</p><a class="mkBtn" href="/">Alışverişe dön</a></div>';
  const ld = ldJs({ '@context': 'https://schema.org', '@type': 'Blog', name: AD + ' Tarifler', url: k + '/blog', inLanguage: 'tr-TR', blogPost: X.slice(0, 30).map((x) => ({ '@type': 'BlogPosting', headline: x.baslik, url: k + '/blog/' + x.slug, datePublished: gun(x.tarih), image: mutlak(o, x.kapak) })) })
    + ldJs({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Ana sayfa', item: k + '/' }, { '@type': 'ListItem', position: 2, name: 'Tarifler', item: k + '/blog' }] });
  return govde.replace('<!--MK_BLOG_LISTE-->', () => ic).replace('<!--MK_BLOG_HEAD-->', () => (X.length ? '' : '<meta name="robots" content="noindex, follow">') + ld);
}

export function mkBlogSayfa(sablon, y, opt = {}) {
  const o = opt.origin || '', ko = opt.kok || o, url = ko + '/blog/' + y.slug, kapak = kapakAl(y), M = Array.isArray(y.malzemeler) ? y.malzemeler : [], A = Array.isArray(y.adimlar) ? y.adimlar : [];
  const s = y.sure || null, tarif = M.length > 0;
  const kutu = s ? `<ul class="mkTs">${s.hazirlik ? `<li><small>Hazırlık</small><b>${dk(+s.hazirlik)}</b></li>` : ''}${+s.pisirme ? `<li><small>Pişirme</small><b>${dk(+s.pisirme)}</b></li>` : ''}${s.kisi ? `<li><small>Porsiyon</small><b>${+s.kisi} kişilik</b></li>` : ''}</ul>` : '';
  const malz = tarif ? `<aside class="mkMz" aria-labelledby="mkMzB"><h2 id="mkMzB">Malzemeler</h2><ul>${M.map((m) => `<li${m[2] ? ` data-mkmz="${e(m[2])}"` : ''}><span>${e(m[1])}</span><b>${e(m[0])}</b></li>`).join('')}</ul>`
    + (M.some((m) => m[2]) ? '<button type="button" class="mkBtn" id="mkMzEkle" hidden>Malzemeleri sepete ekle</button><p class="mkMz-n" id="mkMzN" aria-live="polite"></p>' : '') + '</aside>' : '';
  const yap = A.length ? `<section class="mkYp" aria-labelledby="mkYpB"><h2 id="mkYpB">Hazırlanışı</h2><ol>${A.map((a) => `<li>${e(a)}</li>`).join('')}</ol>${y.ipucu ? `<div class="mkIp"><b>İpucu</b><p>${e(y.ipucu)}</p></div>` : ''}</section>` : '';
  const html = y.html ? String(y.html).replace(/<(script|style|iframe)[\s\S]*?<\/\1>/gi, '').replace(/\son[a-z]+="[^"]*"/gi, '') : '';
  const ilgili = (opt.ilgili || []).map((x) => (x.tarif !== undefined ? x : mkOzet(x))).filter((x) => x.slug !== y.slug).slice(0, 3);
  const govde = `<div class="mkYz"><nav class="mkYol" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a><span aria-hidden="true">›</span><a href="/blog">Tarifler</a><span aria-hidden="true">›</span><span>${e(y.baslik)}</span></nav>
<header class="mkYz-b"><span class="mkBk-c">${e(y.kategori || 'Mutfak rehberi')}</span><h1>${e(y.baslik)}</h1>${y.ozet ? `<p>${e(y.ozet)}</p>` : ''}${kutu}<small><time datetime="${gun(y.tarih)}">${tarihTR(y.tarih)}</time></small></header>
<figure class="mkYz-k"><img src="${e(kapak)}" alt="${e(y.kapak_alt || y.baslik)}" width="1200" height="800" fetchpriority="high" decoding="async"></figure>
<div class="mkYz-g${tarif ? '' : ' tek'}">${malz}<div>${html ? `<article class="mkYz-h">${html}</article>` : ''}${yap}</div></div>
${ilgili.length ? `<section class="mkBlk"><div class="mkBas"><h2>Diğer tarifler</h2><a href="/blog">Tümü →</a></div><div class="mkBl">${ilgili.map(kart).join('')}</div></section>` : ''}</div>`;
  const ld = tarif
    ? { '@context': 'https://schema.org', '@type': 'Recipe', name: y.baslik, description: y.meta || y.ozet || '', image: [mutlak(o, kapak)], datePublished: gun(y.tarih), author: { '@type': 'Organization', name: AD },
      ...(s ? { prepTime: 'PT' + (+s.hazirlik || 0) + 'M', cookTime: 'PT' + (+s.pisirme || 0) + 'M', totalTime: 'PT' + toplamDk(y) + 'M', recipeYield: (+s.kisi || 1) + ' kişilik' } : {}),
      recipeCategory: y.kategori || '', recipeCuisine: 'Türk mutfağı', recipeIngredient: M.map((m) => m[0] + ' ' + m[1]), recipeInstructions: A.map((a) => ({ '@type': 'HowToStep', text: a })) }
    : { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: y.baslik, description: y.meta || y.ozet || '', image: [mutlak(o, kapak)], datePublished: gun(y.tarih), dateModified: gun(y.guncelleme || y.tarih), wordCount: kelime(html), mainEntityOfPage: url, publisher: { '@type': 'Organization', name: AD } };
  const bc = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Ana sayfa', item: ko + '/' }, { '@type': 'ListItem', position: 2, name: 'Tarifler', item: ko + '/blog' }, { '@type': 'ListItem', position: 3, name: y.baslik, item: url }] };
  const ac = y.meta || y.ozet || '';
  const head = ldJs(ld) + ldJs(bc) + `<meta property="og:type" content="article"><meta property="og:title" content="${e(y.baslik)}"><meta property="og:description" content="${e(ac)}"><meta property="og:url" content="${e(url)}"><meta property="og:image" content="${e(mutlak(o, kapak))}"><meta name="twitter:card" content="summary_large_image">`;
  return sablon.replace('__BASLIK__', e(y.metab || y.baslik)).replace('__META__', e(ac)).replace('__KANONIK__', e(/^https:\/\//.test(y.kanonik || '') ? y.kanonik : url))
    .replace('<!--BLOG_GOVDE-->', () => govde).replace('<!--BLOG_HEAD-->', () => (y.noindex ? '<meta name="robots" content="noindex, follow">' : '') + head);
}

export async function mkBlogKv(env, n = 60) {
  if (!env.SIPARIS) return [];
  const D = ((await env.SIPARIS.get('blog:dizin', 'json')) || []).filter((x) => blogAcik(x) && !x.statik).sort((a, b) => String(b.tarih || '').localeCompare(String(a.tarih || ''))).slice(0, n);
  return D.map(mkOzet);
}
