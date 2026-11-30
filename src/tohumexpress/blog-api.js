// Tohum Express blog: panelden yazılan yazılar (KV "blog:<slug>") ve dizin ("blog:dizin").
// Yayındaki statik yazılar (BLOG_STATIK) panelde düzenlenince KV kopyası onların yerine geçer; silinen statik yazı gizlenir.
import { guvenliHtml, guvenliMetin } from './temizlik.js';

const DIZIN = 'blog:dizin', SITE = 'https://tohumexpress.com';
const e = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const slugYap = (t) => String(t).toLocaleLowerCase('tr').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90);
const ozetAl = (y) => ({ slug: y.slug, baslik: y.baslik, ozet: y.ozet, kategori: y.kategori, kapak: y.kapak || null, durum: y.durum, tarih: y.tarih, guncelleme: y.guncelleme, statik: !!y.statik, gizli: !!y.gizli, noindex: !!y.noindex, yazar: y.yazar || null });

// Zamanlı yayın: "tarih" ileri bir an ise yazı o ana kadar sitede, listede ve site haritasında görünmez.
const simdiISO = () => new Date().toISOString();
const vakti = (y) => !y.tarih || new Date(y.tarih).toISOString() <= simdiISO();
export const blogAcik = (y) => y && y.durum === 'yayinda' && !y.gizli && vakti(y);

async function dizinOku(env) { return (await env.SIPARIS.get(DIZIN, 'json')) || []; }
async function dizinYaz(env, L) { await env.SIPARIS.put(DIZIN, JSON.stringify(L)); }
const statik = (slug) => (typeof BLOG_STATIK !== 'undefined' ? BLOG_STATIK : []).find((y) => y.slug === slug);
const statikDisa = (y) => ({ slug: y.slug, baslik: y.baslik, ozet: y.ozet, kategori: y.kategori, meta: y.meta, metab: y.baslik, html: y.icerik + (y.sss && y.sss.length && !/Sık sorulanlar/.test(y.icerik) ? '<h2>Sık sorulanlar</h2>' + y.sss.map((q) => `<h3>${e(q.soru)}</h3><p>${e(q.cevap)}</p>`).join('') : ''), kapak: '/tohumexpress-foto/blog-' + y.slug + '.webp', durum: 'yayinda', tarih: '2026-11-29T00:00:00.000Z', guncelleme: '2026-11-29T00:00:00.000Z', statik: true });

// Sitede gösterilecek yazı (KV kopyası varsa o; gizlenmişse null)
export async function blogYazi(env, slug) {
  if (!/^[a-z0-9-]{3,90}$/.test(slug) || slug === 'sablon' || !env.SIPARIS) return undefined;
  const y = await env.SIPARIS.get('blog:' + slug, 'json');
  if (y) return blogAcik(y) ? y : null;
  return undefined; // KV'de yok: statik sayfa (varsa) gösterilir
}

// Yazı sayfası: şablona başlık, içerik, içindekiler ve yapılandırılmış veri yerleştirilir
export function blogSayfa(sablon, y) {
  const bas = [];
  const ic = urunKartlari(String(y.html || '')).replace(/<h2(?: [^>]*)?>([\s\S]*?)<\/h2>/g, (_, t) => { const m = t.replace(/<[^>]+>/g, ''), i = slugYap(m).slice(0, 50) || 'b' + bas.length; bas.push([i, m]); return `<h2 id="${i}">${t}</h2>`; });
  const kelime = ic.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length, dk = Math.max(2, Math.round(kelime / 200));
  const tarih = new Date(y.guncelleme || y.tarih || Date.now()).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  const url = SITE + '/blog/' + y.slug;
  const govde = `<div class="crumb3"><a href="/">Ana sayfa</a> / <a href="/blog">Blog</a> / ${e(y.kategori || 'Blog')}</div>
<h1 class="serif">${e(y.baslik)}</h1><div class="ust"><span class="etk">${e(y.kategori || 'Blog')}</span><span>${dk} dk okuma</span><span>Güncelleme: ${e(tarih)}</span>${y.yazar ? `<span>Yazar: ${e(y.yazar)}</span>` : ''}</div>
${y.kapak ? `<figure class="kapak"><img src="${e(y.kapak)}" alt="${e(y.kapak_alt || y.baslik)}" width="960" height="640" fetchpriority="high">${y.kapak_atif ? `<figcaption style="font-size:12px;color:#6b7a6e;margin-top:6px">Fotoğraf: ${e(y.kapak_atif)}</figcaption>` : ''}</figure>` : ''}<div class="yazi-g"><article class="icerik">${ic}${Array.isArray(y.etiketler) && y.etiketler.length ? `<p class="bEt" style="margin-top:26px;display:flex;flex-wrap:wrap;gap:6px">${y.etiketler.map((t) => `<span style="background:#eef3ec;color:#2d5a36;border-radius:999px;padding:3px 10px;font-size:13px">#${e(t)}</span>`).join('')}</p>` : ''}</article>
<aside class="yan">${bas.length ? `<div class="kutu"><b>Bu yazıda</b><ol>${bas.map(([i, t]) => `<li><a href="/blog/${e(y.slug)}#${i}">${e(t)}</a></li>`).join('')}</ol></div>` : ''}${urunKutu(y)}</aside></div>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: y.baslik, description: y.meta || y.ozet, datePublished: (y.tarih || '').slice(0, 10), dateModified: (y.guncelleme || y.tarih || '').slice(0, 10), inLanguage: 'tr-TR', mainEntityOfPage: url, ...(y.kapak ? { image: y.kapak.startsWith('http') ? y.kapak : SITE + y.kapak } : {}), publisher: { '@type': 'Organization', name: 'Tohum Express', url: SITE }, ...(y.yazar ? { author: { '@type': 'Person', name: y.yazar } } : { author: { '@type': 'Organization', name: 'Tohum Express', url: SITE } }), ...(Array.isArray(y.etiketler) && y.etiketler.length ? { keywords: y.etiketler.join(', ') } : {}) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Ana sayfa', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Blog', item: SITE + '/blog' }, { '@type': 'ListItem', position: 3, name: y.baslik, item: url }] }];
  if (Array.isArray(y.sss) && y.sss.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: y.sss.map((q) => ({ '@type': 'Question', name: q.soru, acceptedAnswer: { '@type': 'Answer', text: q.cevap } })) });
  const head = ld.map((x) => '<script type="application/ld+json">' + JSON.stringify(x).replace(/</g, '\\u003c') + '</script>').join('') + (y.kapak ? `<meta property="og:image" content="${e(y.kapak.startsWith('http') ? y.kapak : SITE + y.kapak)}">` : '') + `<meta property="og:type" content="article"><meta property="og:title" content="${e(y.baslik)}">`;
  const kan = /^https:\/\//.test(y.kanonik || '') ? y.kanonik : url, rob = y.noindex ? '<meta name="robots" content="noindex, follow">' : '';
  return sablon.replace('__BASLIK__', e(y.metab || y.baslik)).replace('__META__', e(y.meta || y.ozet || '')).replace('__KANONIK__', e(kan)).replace('<!--BLOG_HEAD-->', rob + '<!--BLOG_HEAD-->').replace('<!--BLOG_GOVDE-->', govde).replace('<!--BLOG_HEAD-->', head);
}

// Yazıda geçen ürünler: ad ve görsel sayfadaki ürün verisinden (URUN) doldurulur; satılmayan ürün gösterilmez
// Yazı içinde ürün kartı (ikas blog editöründeki "Ürün" bloğu): editörde [urun:urun-adresi] satırı → sayfada ürün kartı (ad, görsel, fiyat sayfadaki güncel veriden)
function urunKartlari(h) {
  let n = 0; const o = h.replace(/<p>\s*\[urun:([a-z0-9-]{3,120})\]\s*<\/p>|\[urun:([a-z0-9-]{3,120})\]/g, (_, a, b) => { n++; const s = a || b; return `<a class="bUk" href="/${s}" data-buk="${s}"><img alt="" width="72" height="72" loading="lazy"><span><i></i><b></b><small>Ürünü incele →</small></span></a>`; });
  if (!n) return h;
  return o + `<style>.bUk,.bUk *{text-decoration:none!important}.bUk{display:flex;gap:14px;align-items:center;border:1px solid #dfe7dc;border-radius:14px;padding:12px 14px;margin:18px 0;color:inherit;background:#fbfdfa}.bUk:hover{border-color:#1f6b3a}.bUk img{width:72px;height:72px;object-fit:contain;border-radius:10px;background:#fff;flex:none}.bUk span{display:flex;flex-direction:column;gap:2px}.bUk i{font-style:normal;font-weight:700}.bUk b{color:#1f6b3a}.bUk small{color:#1f6b3a;font-weight:600}</style><script>addEventListener('DOMContentLoaded',function(){var bU=function(k){var U=typeof URUN!=='undefined'?URUN:{},u=U[k];if(u&&u.length>=6)return{a:u[0],f:u[2],g:typeof IMG==='function'?IMG(u[5]):''};var T=window.__TV||{};for(var x in T){var L=T[x];if(!Array.isArray(L))continue;for(var i=0;i<L.length;i++)if(L[i]&&L[i].l===k)return{a:L[i].a,f:L[i].f,g:/^https?:/.test(L[i].g||'')||String(L[i].g||'').charAt(0)==='/'?L[i].g:(typeof IMG==='function'?IMG(L[i].g):'')}}return null};document.querySelectorAll('[data-buk]').forEach(function(a){var u=bU(a.dataset.buk);if(!u){a.remove();return}a.querySelector('i').textContent=u.a;a.querySelector('b').textContent=(+u.f).toLocaleString('tr-TR',{style:'currency',currency:'TRY'});a.querySelector('img').src=u.g})})</script>`;
}
function urunKutu(y) {
  const L = (Array.isArray(y.urunler) ? y.urunler : []).filter((s) => /^[a-z0-9-]{3,120}$/.test(s)).slice(0, 6);
  if (!L.length) return '';
  return `<div class="kutu" id="yUrunler"><b>Yazıda geçen ürünler</b><div class="urunler2">${L.map((s) => `<a href="/${s}" data-bu="${s}" hidden><img alt="" width="52" height="52"><span><i></i><small>Ürüne git →</small></span></a>`).join('')}</div></div>`
    + `<script>addEventListener('DOMContentLoaded',function(){var bU=function(k){var U=typeof URUN!=='undefined'?URUN:{},u=U[k];if(u&&u.length>=6)return{a:u[0],f:u[2],g:typeof IMG==='function'?IMG(u[5]):''};var T=window.__TV||{};for(var x in T){var L=T[x];if(!Array.isArray(L))continue;for(var i=0;i<L.length;i++)if(L[i]&&L[i].l===k)return{a:L[i].a,f:L[i].f,g:/^https?:/.test(L[i].g||'')||String(L[i].g||'').charAt(0)==='/'?L[i].g:(typeof IMG==='function'?IMG(L[i].g):'')}}return null};var n=0;document.querySelectorAll('[data-bu]').forEach(function(a){var u=bU(a.dataset.bu);if(!u)return;a.querySelector('i').textContent=u.a;a.querySelector('i').style.fontStyle='normal';a.querySelector('img').src=u.g;a.hidden=false;n++});if(!n){var k=document.getElementById('yUrunler');if(k)k.remove()}})</script>`;
}

// Blog listesi: panelden eklenen yazılar başa eklenir, gizlenen/değişen statik yazılar güncellenir
export async function blogListe(env, govde) {
  if (!env.SIPARIS) return govde;
  const D = (await dizinOku(env)).filter((x) => (x.durum === 'yayinda' && vakti(x)) || x.gizli);
  for (const x of D.filter((x) => x.statik)) govde = govde.replace(new RegExp(`<a class="y" data-slug="${x.slug}" href="[^"]*">[\\s\\S]*?</a>`), '');
  const kart = (x, i) => `<a class="y" data-slug="${e(x.slug)}" href="/blog/${e(x.slug)}">${x.kapak ? `<img class="kg" src="${e(x.kapak)}" alt="" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} width="960" height="640">` : ''}<span class="etk" style="justify-self:start">${e(x.kategori || 'Blog')}</span><h2>${e(x.baslik)}</h2><p>${e(x.ozet || '')}</p></a>`;
  const yeni = D.filter((x) => !x.gizli).sort((a, b) => (b.tarih || '').localeCompare(a.tarih || ''));
  return govde.replace('<!--BLOG_EK-->', yeni.map(kart).join(''));
}
// Saatlik zamanlayıcı: son 70 dakikada yayın anı gelen yazıların adresleri (IndexNow'a bildirilir)
export async function blogYeniAcilan(env) {
  if (!env.SIPARIS) return [];
  const simdi = Date.now();
  return (await dizinOku(env)).filter((x) => x.durum === 'yayinda' && !x.gizli && x.tarih && Date.parse(x.tarih) <= simdi && Date.parse(x.tarih) > simdi - 70 * 6e4).map((x) => SITE + '/blog/' + x.slug);
}
export async function blogSiteHaritasi(env) { if (!env.SIPARIS) return { ek: [], gizli: [] }; const D = await dizinOku(env); return { ek: D.filter((x) => blogAcik(x) && !x.statik && !x.noindex).map((x) => SITE + '/blog/' + x.slug), gizli: D.filter((x) => x.gizli || x.noindex || (x.statik && x.durum !== 'yayinda')).map((x) => x.slug) }; }

// Panel API: /blog (liste), /blog/<slug> GET|PUT|DELETE
export async function blogApi(req, env, p, j) {
  if (!(p === '/blog' || p.startsWith('/blog/'))) return null;
  const D = await dizinOku(env);
  if (p === '/blog' && req.method === 'GET') {
    const L = D.map(ozetAl), var_ = new Set(L.map((x) => x.slug));
    (typeof BLOG_STATIK !== 'undefined' ? BLOG_STATIK : []).forEach((y) => { if (!var_.has(y.slug)) L.push(ozetAl(statikDisa(y))); });
    return j({ data: L.sort((a, b) => (b.guncelleme || '').localeCompare(a.guncelleme || '')) });
  }
  const m = p.match(/^\/blog\/([a-z0-9-]{3,90})$/); if (!m) return j({ hata: 'geçersiz adres' }, 422);
  const slug = m[1]; if (slug === 'sablon') return j({ hata: 'bu adres kullanılamaz' }, 422);
  const kv = await env.SIPARIS.get('blog:' + slug, 'json'), st = statik(slug);
  if (req.method === 'GET') { const y = kv || (st && statikDisa(st)); return y ? j({ data: y }) : j({ hata: 'yazı bulunamadı' }, 404); }
  if (req.method === 'DELETE') {
    if (st) { const y = { ...(kv || statikDisa(st)), gizli: true, durum: 'taslak', guncelleme: new Date().toISOString() }; await env.SIPARIS.put('blog:' + slug, JSON.stringify(y)); await dizinYaz(env, [...D.filter((x) => x.slug !== slug), ozetAl(y)]); return j({ data: { gizlendi: true } }); }
    if (!kv) return j({ hata: 'yazı bulunamadı' }, 404);
    await env.SIPARIS.delete('blog:' + slug); await dizinYaz(env, D.filter((x) => x.slug !== slug)); return j({ data: { silindi: true } });
  }
  if (req.method !== 'PUT') return j({ hata: 'yöntem' }, 405);
  let v; try { v = await req.json(); } catch (er) { return j({ hata: 'biçim' }, 400); }
  const baslik = guvenliMetin(v.baslik, 140), html = guvenliHtml(v.html, 150000), simdi = new Date().toISOString();
  if (baslik.length < 10) return j({ hata: 'Başlık en az 10 karakter olmalı.' }, 422);
  if (html.replace(/<[^>]+>/g, '').trim().length < 300) return j({ hata: 'Yazı çok kısa (en az 300 karakter metin).' }, 422);
  let kapak = null; if (v.kapak) { const k = String(v.kapak).trim(); if (!/^(https:\/\/[^\s"'<>]+|\/(gorsel|tohumexpress-foto)\/[\w.-]+)$/.test(k)) return j({ hata: 'Kapak görseli adresi geçersiz.' }, 422); kapak = k; }
  // Yeni yazıda adres değişikliği: eski adres başka yazıda kullanılıyorsa engellenir (yeni oluşturma için slug PUT adresinden gelir)
  if (!kv && !st && v.yeni !== true) return j({ hata: 'yazı bulunamadı' }, 404);
  if ((kv || st) && v.yeni === true) return j({ hata: 'Bu adreste zaten bir yazı var; başka bir adres seçin.' }, 409);
  const y = { slug, baslik, metab: guvenliMetin(v.metab || baslik, 70), meta: guvenliMetin(v.meta, 170), ozet: guvenliMetin(v.ozet, 300), kategori: guvenliMetin(v.kategori || 'Blog', 40), kapak, html,
    yazar: guvenliMetin(v.yazar, 80) || null, etiketler: (Array.isArray(v.etiketler) ? v.etiketler : String(v.etiketler || '').split(',')).map((t) => guvenliMetin(t, 40)).filter(Boolean).slice(0, 10),
    urunler: Array.isArray(v.urunler) ? v.urunler.map((x) => String(x).replace(/[^a-z0-9-]/g, '').slice(0, 120)).filter((x) => x.length >= 3).slice(0, 6) : (kv && kv.urunler) || (st && st.urunler) || [],
    sss: (kv && kv.sss) || (st && st.sss) || undefined, kapak_alt: (kv && kv.kapak_alt) || (st && st.kapak_alt) || undefined, kapak_atif: (kv && kv.kapak_atif) || (st && st.kapak_atif) || undefined,
    noindex: v.noindex === true, kanonik: /^https:\/\/[^\s<>"]{4,300}$/.test(String(v.kanonik || '').trim()) ? String(v.kanonik).trim() : null,
    durum: v.durum === 'yayinda' ? 'yayinda' : 'taslak', tarih: (kv && kv.tarih) || (st ? '2026-11-29T00:00:00.000Z' : simdi), guncelleme: simdi, statik: !!st, gizli: false };
  await env.SIPARIS.put('blog:' + slug, JSON.stringify(y));
  await dizinYaz(env, [...D.filter((x) => x.slug !== slug), ozetAl(y)]);
  return j({ data: y, adres: SITE + '/blog/' + slug });
}
export { slugYap as blogSlug };
