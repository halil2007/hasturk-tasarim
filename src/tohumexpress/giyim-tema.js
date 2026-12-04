// Giyim teması (scripts/giyim-sablon.py → F['/~giyim/…']): sunucu tarafı yardımcıları ve /giyim-demo önizlemesi.
//  - giyimDemoYanit: /giyim-demo ve /giyim-demo/… (aktif temadan bağımsız, yalnız GET, noindex). Örnek ürünler, beden tabloları, kombinler ve
//    örnek hesap verisi şablona gömülü dosyalardan; sepet çalışır, sipariş/ödeme/form gönderimi istemcide engellenir. Hiçbir KV yazılmaz.
//  - gyUrunSunucu: ürün sayfasının ilk HTML'ine ürünün kendi bilgisi (ad, fiyat, renk/beden, galeri, açıklama, başlık ve açıklama etiketi).
//  - gyBlogListe / gyBlogSayfa / gyStilKart: stil rehberi (blog) liste, yazı ve ana sayfa kartları.
import { demoJs, demoYol, demoIletisim, markaDoldur } from './tema-havuz.js';
import { magazaUygula } from './magaza.js';
import { renkParam, renkEkle } from './tema-renk.js';
import { gyUrunHtml, gyEsc as esc } from './giyim-urun.js';
import { BAKIM } from './moda.js';

const GD = '/giyim-demo', YER = '/tohumexpress-foto/gy-yer.webp';
const SAYFA = { '': 'ana-sayfa', kategori: 'kategori', sepet: 'sepet', odeme: 'odeme', hesabim: 'hesabim', giris: 'giris', iletisim: 'iletisim', hakkimizda: 'hakkimizda',
  blog: 'blog', 'teslimat-ve-iade': 'teslimat-ve-iade', 'mesafeli-satis-sozlesmesi': 'mesafeli-satis-sozlesmesi', 'gizlilik-politikasi': 'gizlilik-politikasi',
  'on-bilgilendirme-formu': 'on-bilgilendirme-formu', urun: 'urun' };
const KAT_AD = { kadin: 'Kadın', erkek: 'Erkek', cocuk: 'Çocuk', aksesuar: 'Aksesuar' };
const js = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const ok = (x) => /^(https:\/\/|\/)[^\s"'<>]+$/.test(String(x || ''));
const temizHtml = (h) => String(h || '').replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, '').replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/javascript:/gi, '');
const tarih = (t) => { try { return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } };
const metin = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// ---------- ürün sayfası: ilk HTML ----------
// c: CANLI kaydı ({ ad, fiyat, eski, img, galeri, v, kategori, alt, aciklama, stok }); opt: { kok (mutlak adres kökü), esik, iade, oz, kanonik }
export function gyUrunSunucu(h, c, slug, opt = {}) {
  if (!c || !h.includes('<!--GY_URUN-->')) return h;
  const oz = opt.oz || {}, v = Array.isArray(c.v) ? c.v : [], stok = v.length ? v.some((x) => x[3]) : !(c.stok === 0);
  const galeri = (Array.isArray(c.galeri) && c.galeri.length ? c.galeri : [c.img]).filter(ok);
  const P = { slug, ad: String(c.ad || slug), kat: c.kategori || '', katAd: KAT_AD[c.kategori] || '', alt: (c.alt || [])[0] || '', fiyat: +c.fiyat || 0, eski: c.eski && +c.eski > +c.fiyat ? +c.eski : null,
    img: ok(c.img) ? c.img : YER, galeri, v, renkler: oz.r, oz, kisa: oz.kisa || '', aciklama: c.aciklama ? temizHtml(c.aciklama) : '', stok: stok ? 1 : 0 };
  if (v.length) { const a = v.find((x) => x[3]) || v[0]; P.fiyat = +a[1] || P.fiyat; if (a[2] && +a[2] > P.fiyat) P.eski = +a[2]; }
  h = h.replace('<!--GY_URUN-->', gyUrunHtml(P, { bakim: BAKIM, iade: opt.iade || 14, esik: opt.esik || 975 }));
  const ac = metin(P.aciklama || P.kisa).slice(0, 155) || (P.ad + ': kumaş, kalıp, beden tablosu ve teslimat bilgisi.');
  const son = ((h.match(/<title>([^<]*)<\/title>/) || [])[1] || '').split(' | ').pop() || 'Firma Adı';
  h = h.replace(/<title>[^<]*<\/title>/, '<title>' + esc(P.ad) + ' | ' + son + '</title>').replace(/(<meta name="description" content=")[^"]*(")/, (_, a, b) => a + esc(ac) + b);
  const img = (P.galeri[0] || P.img), kok = opt.kok || '';
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: P.ad, image: [img.startsWith('/') ? kok + img : img], description: ac, sku: slug,
    offers: { '@type': 'Offer', priceCurrency: 'TRY', price: P.fiyat, availability: 'https://schema.org/' + (stok ? 'InStock' : 'OutOfStock'), url: kok + '/' + slug } };
  return h.replace('</head>', '<script type="application/ld+json">' + js(ld) + '</script></head>');
}

// ---------- stil rehberi (blog) ----------
const kapak = (y) => (ok(y.kapak) ? y.kapak : YER);
const ozet = (y) => String(y.ozet || y.meta || metin(y.html).slice(0, 180));
export function gyStilKart(y, kok = '') {
  return '<a class="gyYk" href="' + esc(kok + '/blog/' + y.slug) + '"><img src="' + esc(kapak(y)) + '" alt="' + esc(y.kapak_alt || '') + '" loading="lazy" width="800" height="600"><div><small>' + esc(y.kategori || 'Stil rehberi') + '</small><b>' + esc(y.baslik) + '</b><p>' + esc(ozet(y)) + '</p></div></a>';
}
export function gyStil(h, L, kok = '') {
  return h.replace('<!--GY_STIL-->', (L || []).slice(0, 3).map((y) => gyStilKart(y, kok)).join(''));
}
export function gyBlogListe(h, L, opt = {}) {
  const kok = opt.kok || '';
  const g = '<header class="gyBlog-h"><p class="gyUst">Stil rehberi</p><h1>Kombin, beden ve bakım</h1><p>Kombin önerileri, doğru beden seçimi ve kumaş bakımı üzerine kısa, uygulamalı yazılar.</p></header>'
    + ((L || []).length ? '<div class="gyBlog-l">' + L.map((y) => gyStilKart(y, kok)).join('') + '</div>' : '<div class="gyBos"><b>Henüz yazı yok.</b><p>Stil rehberi yazıları yakında burada.</p></div>');
  return h.replace('<!--GY_BLOG-->', g);
}
export function gyBlogSayfa(h, y, opt = {}) {
  const kok = opt.kok || '', ilgili = (opt.ilgili || []).filter((x) => x.slug !== y.slug).slice(0, 2);
  const g = '<article><nav class="gyCr" aria-label="Sayfa yolu"><a href="' + esc(kok + '/') + '">Ana sayfa</a><span>/</span><a href="' + esc(kok + '/blog') + '">Stil rehberi</a><span>/</span><span aria-current="page">' + esc(y.baslik) + '</span></nav>'
    + '<header class="gyY-u"><p class="gyUst">' + esc(y.kategori || 'Stil rehberi') + '</p><h1>' + esc(y.baslik) + '</h1><p>' + esc(tarih(y.guncelleme || y.tarih)) + '</p></header>'
    + '<figure class="gyY-k"><img src="' + esc(kapak(y)) + '" alt="' + esc(y.kapak_alt || '') + '" width="1600" height="800" fetchpriority="high"></figure>'
    + '<div class="gyY-m">' + temizHtml(y.html) + '</div></article>'
    + (ilgili.length ? '<aside class="gyY-a"><h2>Diğer yazılar</h2><div class="gyBlog-l">' + ilgili.map((x) => gyStilKart(x, kok)).join('') + '</div></aside>' : '');
  const ba = y.metab || y.baslik, ac = y.meta || ozet(y);
  return h.replace('<!--GY_YAZI-->', g).replace(/<title>[^<]*<\/title>/, '<title>' + esc(ba) + ' | Firma Adı</title>').replace(/(<meta name="description" content=")[^"]*(")/, (_, a, b) => a + esc(ac) + b);
}

// ---------- /giyim-demo ----------
let L0 = null, BY = null;
function demoVeri(F) {
  if (L0) return L0; let v = {};
  try { v = JSON.parse((F['/~giyim/ornek-urunler.json'] || [])[2] || '{}'); } catch (e) {}
  const U = (v.urunler || []).filter((u) => u && /^[a-z0-9-]{2,120}$/.test(u.slug || ''));
  return (L0 = { U, T: v.tablolar || {}, K: (v.kombin || []).map((k) => ({ id: k.id, ad: k.ad, metin: k.metin, f: ok(k.f) ? k.f : YER, slugs: (k.slugs || []).filter((s) => U.some((u) => u.slug === s)) })) });
}
const blogDemo = (F) => BY || (BY = (() => { try { return (JSON.parse((F['/~giyim/blog-demo.json'] || [])[2] || '{}').yazilar || []).map((y) => ({ ...y, kapak: F[y.kapak] ? y.kapak : YER })); } catch (e) { return []; } })());
// örnek hesap: üye, siparişler ve beden değişimi (Moda ve Beden uygulamasının /api/moda/degisim biçiminde)
function hesapDemo(U) {
  const s = (i) => U[i % U.length], gun = (n) => new Date(Date.now() - n * 864e5).toISOString();
  const kalem = (u, i) => { const x = u.v.find((r) => r[3]) || u.v[0]; return { slug: u.slug + '|' + x[0], ad: u.ad + ' (' + x[0] + ')', adet: 1, fiyat: +x[1] || u.fiyat }; };
  const S = [[s(3), s(14), s(40)], [s(7), s(22)], [s(30)]];
  const siparisler = S.map((L, i) => { const k = L.map(kalem), t = k.reduce((a, x) => a + x.fiyat * x.adet, 0); return { no: String(240318 - i * 57), tarih: gun([3, 12, 1][i]), durum: ['kargoda', 'teslim_edildi', 'hazirlaniyor'][i], toplam: t + (t >= 975 ? 0 : 110), kalemler: k, kargo_takip: i === 0 ? '#' : '' }; });
  const o = siparisler[1], k0 = o.kalemler[0], u0 = S[1][0], rb = k0.slug.split('|')[1].split(' / ');
  const secenekler = u0.v.filter((r) => r[0].startsWith(rb[0] + ' / ') && r[0] !== rb.join(' / ')).map((r) => ({ ad: r[0], beden: r[0].split(' / ')[1], stokta: !!r[3] }));
  return { ben: { ad: 'Deniz Yılmaz', eposta: 'ornek@example.com', tel: '0500 000 00 00', adresler: [{ baslik: 'Ev', ad: 'Deniz Yılmaz', tel: '0500 000 00 00', il: 'İstanbul', ilce: 'Kadıköy', mahalle: 'Caferağa Mah.', adres: 'Örnek Sk. No:1 D:2', varsayilan: true }, { baslik: 'İş', ad: 'Deniz Yılmaz', tel: '0500 000 00 00', il: 'İstanbul', ilce: 'Şişli', mahalle: 'Esentepe Mah.', adres: 'Örnek Cad. No:10 Kat:4', varsayilan: false }] },
    siparisler, degisim: { aktif: true, gun: 14, uygun: [{ no: o.no, satir: 0, urun: u0.ad, beden: rb[1], renk: rb[0], adet: 1, son: new Date(Date.now() + 2 * 864e5).toISOString(), secenekler, talep: null }], talepler: [] } };
}
const DEMO_JS = demoJs(GD).replace("document.querySelectorAll('.now2,.add2').forEach(function(x){if(x.classList.contains('now2'))x.style.display='none'})", '');
const DEMO_CSS = '.mtDemoBant{position:relative;z-index:60;background:#141414;color:#fff;text-align:center;font:500 12.5px/1.45 Jost,system-ui,sans-serif;letter-spacing:.04em;padding:8px 12px}'
  + '.mtDemoUy{background:#F8EDE9;border:1px solid #A2402B;color:#6e2a1c;padding:14px 16px;font-weight:500;text-align:center;margin-top:16px;max-width:none}main>.mtDemoUy:first-child{margin:16px 0 14px}';

export async function giyimDemoYanit(req, env, url, F, opt = {}) {
  const yol = decodeURIComponent(url.pathname).replace(/\/+$/, '');
  if (yol !== GD && !yol.startsWith(GD + '/')) return null;
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Demo: yalnız görüntüleme', { status: 405 });
  const alt = yol.slice(GD.length + 1), ilk = alt.split('/')[0];
  const sayfa = Object.hasOwn(SAYFA, ilk) ? SAYFA[ilk] : /^[a-z0-9-]{2,120}$/.test(ilk) ? 'urun' : null;
  const bsl = sayfa === 'blog' ? alt.split('/')[1] || '' : '', B = blogDemo(F), by = bsl ? B.find((y) => y.slug === bsl) : null;
  const f = sayfa && (bsl ? by && F['/~giyim/tohumexpress-blog-sablon.html'] : F['/~giyim/tohumexpress-' + sayfa + '.html']);
  const bas = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  if (!f) return new Response('<!doctype html><meta name="robots" content="noindex,nofollow"><p>Demo sayfası bulunamadı. <a href="' + GD + '">Demo ana sayfa</a></p>', { status: 404, headers: bas });
  const { U, T, K } = demoVeri(F), C = {}, OZ = {};
  const mut = (x) => (/^\/[^/]/.test(x || '') ? url.origin + x : x); // sepet ve ödeme sayfaları göreli görsel yolunu /g/ altında arar
  const sl = sayfa === 'urun' ? String(ilk === 'urun' ? url.searchParams.get('u') || '' : ilk).split('|')[0] : '';
  for (const u of U) {
    const c = { yeni: true, ad: String(u.ad).slice(0, 160), marka: '', fiyat: +u.fiyat || 0, img: mut(ok(u.img) ? u.img : YER), kategori: u.kat, stok: u.stok ? 10 : 0 };
    if (u.eski && +u.eski > c.fiyat) c.eski = +u.eski;
    if (u.alt_ad) c.alt = [String(u.alt_ad).slice(0, 80)];
    if (/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d$/.test(u.t || '')) c.t = u.t;
    if (Array.isArray(u.galeri) && u.galeri.length) c.galeri = u.galeri.filter(ok).map(mut);
    if (Array.isArray(u.v) && u.v.length) { c.v = u.v.map((x) => [String(x[0]).slice(0, 60), +x[1] || 0, x[2] == null ? null : +x[2], x[3] ? 1 : 0, ok(x[4]) ? mut(x[4]) : '', String(x[5] || '')]); c.secenekTip = 'Renk / Beden'; }
    C[u.slug] = c;
    const o = u.oz || {}; OZ[u.slug] = { r: u.renkler, kumas: o.kumas, kalip: o.kalip, boy: o.boy, yaka: o.yaka, kol: o.kol, model: o.model, bakim: o.bakim, olcu: o.olcu, yeni: o.yeni ? 1 : 0, sira: u.sira, kisa: u.kisa };
  }
  if (sayfa === 'urun' && !C[sl]) return new Response('<!doctype html><meta name="robots" content="noindex,nofollow"><p>Demo ürünü bulunamadı. <a href="' + GD + '/kategori">Ürünler</a></p>', { status: 404, headers: bas });
  const m = opt.magaza || {}, esik = m.esik != null && +m.esik >= 0 ? +m.esik : 975;
  let h = f[2].replace(/<script>window\.CANLI=[\s\S]*?<\/script>/g, '');
  if (sayfa === 'blog') h = by ? gyBlogSayfa(h, by, { ilgili: B }) : gyBlogListe(h, B);
  if (sayfa === 'ana-sayfa') h = gyStil(h, B);
  const MD = {};
  if (sl) { const u = U.find((x) => x.slug === sl), tb = T[(u.oz || {}).tablo];
    if (tb) MD[sl] = { aktif: true, tablo: tb };
    h = gyUrunSunucu(h, { ...C[sl], aciklama: '<p>' + esc(u.kisa || '') + '</p><p>Bu bir örnek üründür; kumaş, ölçü ve fiyat bilgileri mağaza tarafından eklenecektir.</p>' }, sl, { oz: OZ[sl], esik, kok: url.origin + GD }); }
  h = demoYol(demoIletisim(h), GD);
  h = magazaUygula(h, { esik: m.esik, kargo: m.kargo }); // ücretsiz kargo eşiği ve kargo ücreti mağaza ayarından
  h = markaDoldur(h, url, m);
  h = renkEkle(h, renkParam(url.searchParams.get('renk'), 'giyim')); // renk önizlemesi (?renk=5 × rrggbb); mağazanın kayıtlı renkleri demoya uygulanmaz
  const ek = '<meta name="robots" content="noindex,nofollow"><script>var __dp=location.pathname.replace(/^\\/giyim-demo(?=\\/|$)/,"")||"/";window.GY_DEMO=1;window.CANLI=' + js(C) + ';window.GY_OZ=' + js(OZ) + ';window.GY_KOMBIN=' + js(K) + ';window.GY_MODA=' + js(MD) + ';'
    + (sayfa === 'hesabim' ? 'window.GY_HESAP_DEMO=' + js(hesapDemo(U)) + ';' : '') + DEMO_JS + '</script><style>' + DEMO_CSS + '</style>';
  h = h.replace(/<meta name="robots"[^>]*>/gi, '').replace('<head>', '<head>' + ek);
  h = h.replace(/<body([^>]*)>/, '<body$1><div class="mtDemoBant">Giyim teması · tasarım önizlemesi (demo) — fiyatlar örnektir, sipariş alınmaz</div>');
  return new Response(req.method === 'HEAD' ? null : h, { headers: bas });
}
