// Tohum Express API anahtarları (izinli) ve webhook'lar. Kayıt alanı: Cloudflare KV (SIPARIS), "anahtarlar" ve "webhooklar".
// Ana anahtar (Worker gizli değişkeni API_ANAHTARI) tüm izinlere sahiptir; panelden oluşturulan anahtarlar seçilen izinlerle çalışır.
// Anahtarın kendisi saklanmaz; yalnız SHA-256 özeti tutulur. Anahtar oluşturulduğunda bir kez gösterilir.

export const IZINLER = {
  'orders:read': 'Siparişleri okuma',
  'orders:write': 'Sipariş güncelleme (durum, kargo, fatura, iptal/iade)',
  'products:read': 'Ürünleri, stokları ve fiyatları okuma',
  'products:write': 'Ürün ekleme ve düzenleme, stok ve fiyat güncelleme',
  'webhooks:manage': 'Webhook ekleme ve silme',
  'questions:read': 'Ürün sorularını okuma',
  'questions:write': 'Ürün sorularını yanıtlama, gizleme ve silme (yanıt müşteriye SMS ve e-postayla gider)',
};
export const OLAYLAR = ['order.created', 'order.updated', 'question.created', 'question.answered'];
const olayIzni = (o) => (o.startsWith('question.') ? 'questions:read' : 'orders:read'); // olayın verisini görmek için gereken izin

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const ozet = async (t) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const rastgele = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const esit = (a, b) => { if (!a || !b || a.length !== b.length) return false; let f = 0; for (let i = 0; i < a.length; i++) f |= a.charCodeAt(i) ^ b.charCodeAt(i); return f === 0; };

let ONBELLEK = { t: 0, L: null };
async function anahtarlar(env, taze = false) {
  if (!taze && ONBELLEK.L && Date.now() - ONBELLEK.t < 30000) return ONBELLEK.L;
  const L = (await env.SIPARIS.get('anahtarlar', { type: 'json' })) || [];
  ONBELLEK = { t: Date.now(), L }; return L;
}

// İsteğin anahtarı → { ad, izinler, ana } ya da null
export async function kimlik(req, env) {
  const a = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!a) return null;
  if (env.API_ANAHTARI && esit(a, env.API_ANAHTARI)) return { ad: 'Ana anahtar', izinler: Object.keys(IZINLER), ana: true };
  if (!env.SIPARIS || !a.startsWith('te_')) return null;
  const h = await ozet(a), k = (await anahtarlar(env)).find((x) => esit(x.ozet, h) && !x.iptal);
  return k ? { ad: k.ad, izinler: k.izinler, ana: false, id: k.id } : null;
}

// Uç nokta → gereken izin
export function gerekenIzin(yol, yontem) {
  if (yol.startsWith('/keys')) return 'ana';
  if (yol.startsWith('/webhooks')) return 'webhooks:manage';
  if (yol.startsWith('/orders')) return yontem === 'GET' ? 'orders:read' : 'orders:write';
  if (yol === '/questions' || yol.startsWith('/questions/')) return yontem === 'GET' ? 'questions:read' : 'questions:write';
  if (yol.startsWith('/images')) return 'products:write';
  if (yol === '/reviews' || yol.startsWith('/reviews/')) return yontem === 'GET' ? 'orders:read' : 'products:write';
  if (yol.startsWith('/seo/')) return yontem === 'GET' ? 'orders:read' : 'ana';
  if (yol === '/blog' || yol.startsWith('/blog/')) return yontem === 'GET' ? 'products:read' : 'products:write';
  if (yol.startsWith('/eposta/')) return yontem === 'GET' ? 'orders:read' : 'ana';
  if (yol.startsWith('/sms/')) return yontem === 'GET' ? 'orders:read' : 'ana';
  if (yol.startsWith('/pos/')) return 'ana';
  if (yol === '/abandoned-carts') return 'orders:read';
  if (yol.startsWith('/abandoned-carts/')) return yontem === 'GET' ? 'orders:read' : 'ana';
  if (/^\/(campaigns|campaign-coupons)(\/|$)/.test(yol)) return yontem === 'GET' ? 'orders:read' : 'ana';
  if (yol === '/cross-sell' || yol.startsWith('/cross-sell/')) return yontem === 'GET' ? 'orders:read' : 'ana';
  if (/^\/(measurement|automations|activity|redirects|apps|collections|extensions|settings\/store|settings\/messages|settings\/checkout|settings\/product|theme|theme-colors)(\/|$)/.test(yol)) return 'ana'; // ölçüm anahtarları, otomasyonlar ve etkinlik geçmişi yalnız yönetici
  if (/^\/quotes\/(settings|\d+\/payment-link)$/.test(yol)) return yontem === 'GET' ? 'orders:read' : 'ana'; // fiyat teklifi: ayarlar ve ödeme linki yalnız yönetici
  if (/^\/quotes\/\d+$/.test(yol) && yontem === 'DELETE') return 'ana';
  if (/^\/quotes\/\d+\/send$/.test(yol)) return 'ana'; // teklif gönderimi imzalı kabul bağlantısını e-postalar: yalnız yönetici // teklif silme (dosyalarıyla, geri alınamaz) yalnız yönetici
  if (yol === '/quotes' || yol.startsWith('/quotes/')) return yontem === 'GET' ? 'orders:read' : 'orders:write'; // Siparişler › Fiyat teklifleri
  if (yol === '/rental-requests' || yol.startsWith('/rental-requests/')) return yontem === 'GET' ? 'orders:read' : yontem === 'DELETE' ? 'ana' : 'orders:write'; // Siparişler › Teklif talepleri (Kiralama ve teklif uygulaması; silme yalnız yönetici, ayarlar /apps/rental: ana)
  if (yol.startsWith('/digital/orders')) return 'ana'; // teslim edilmiş kodlar ve indirme bağlantıları
  if (/^\/(product-definitions|suppliers|purchases|stock-counts|catalog-items|catalog-links|personalizations|warehouses|transfers|digital)(\/|$)/.test(yol)) return yontem === 'GET' ? 'products:read' : 'ana';
  if (/^\/(segments|marketing|popups|reports|gift-cards|order-drafts|order-tags)(\/|$)/.test(yol)) return yontem === 'GET' || yol === '/segments/preview' ? 'orders:read' : 'ana';
  if (yol === '/coupons' || yol.startsWith('/coupons/')) return yontem === 'GET' ? 'orders:read' : 'ana';
  if (yol.startsWith('/loyalty/')) return yontem === 'GET' && !yol.startsWith('/loyalty/wallet') ? 'orders:read' : 'ana'; // müşteri cüzdanı (kupon kodları) yalnız ana yetki
  if (yol.startsWith('/google/ayar')) return yontem === 'GET' ? 'orders:read' : 'ana';
  if (yol.startsWith('/google/') || yol.startsWith('/bots')) return 'orders:read';
  if (yol.startsWith('/live')) return 'orders:read';
  if (yol.startsWith('/messages')) return yontem === 'GET' ? 'orders:read' : 'orders:write';
  if (yol.startsWith('/pages/')) return yontem === 'GET' ? 'products:read' : 'products:write';
  if (yol.startsWith('/stock-alerts') || yol.startsWith('/members')) return 'orders:read';
  if (yol === '/kargonomi/ayar' && yontem !== 'GET') return 'ana';
  if (yol.startsWith('/kargonomi/')) return 'orders:write';
  if (yol.startsWith('/products') || yol.startsWith('/variants')) return yontem === 'GET' ? 'products:read' : 'products:write';
  return null;
}

export async function yetkiApi(req, env, p, j, kim) {
  // Anahtarlar (yalnız ana anahtarla)
  if (p === '/keys' && req.method === 'GET') return j({ data: (await anahtarlar(env, true)).map(({ ozet: _, ...x }) => x), permissions: IZINLER });
  if (p === '/keys' && req.method === 'POST') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const ad = String(v.name || '').trim().slice(0, 80), iz = Array.isArray(v.permissions) ? [...new Set(v.permissions)] : [];
    if (ad.length < 2) return j({ hata: 'name gerekli' }, 422);
    if (!iz.length || iz.some((x) => !IZINLER[x])) return j({ hata: 'permissions şunlardan seçilmeli: ' + Object.keys(IZINLER).join(', ') }, 422);
    const anahtar = 'te_live_' + rastgele(20), L = await anahtarlar(env, true);
    const kayit = { id: rastgele(6), ad, onek: anahtar.slice(0, 12) + '…' + anahtar.slice(-4), ozet: await ozet(anahtar), izinler: iz, olusturma: new Date().toISOString(), iptal: false };
    L.push(kayit); await env.SIPARIS.put('anahtarlar', JSON.stringify(L)); ONBELLEK.t = 0;
    const { ozet: _, ...disa } = kayit;
    return j({ data: { ...disa, key: anahtar }, uyari: 'Anahtar yalnız bu yanıtta gösterilir; güvenli bir yere kaydedin.' }, 201);
  }
  const mk = p.match(/^\/keys\/([0-9a-f]+)$/);
  // Anahtarı düzenle: ad ve izinler (anahtarın kendisi değişmez, entegrasyon aynı anahtarla çalışmaya devam eder)
  if (mk && req.method === 'PATCH') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const L = await anahtarlar(env, true), k = L.find((x) => x.id === mk[1]); if (!k) return j({ hata: 'anahtar bulunamadı' }, 404);
    if (k.iptal) return j({ hata: 'İptal edilmiş anahtar düzenlenemez; yeni anahtar oluşturun.' }, 409);
    if (v.name !== undefined) { const ad = String(v.name || '').trim().slice(0, 80); if (ad.length < 2) return j({ hata: 'name en az 2 karakter olmalı' }, 422); k.ad = ad; }
    if (v.permissions !== undefined) {
      const iz = Array.isArray(v.permissions) ? [...new Set(v.permissions)] : [];
      if (!iz.length || iz.some((x) => !IZINLER[x])) return j({ hata: 'En az bir izin seçin. Geçerli izinler: ' + Object.keys(IZINLER).join(', ') }, 422);
      k.izinler = iz;
    }
    k.guncelleme = new Date().toISOString(); await env.SIPARIS.put('anahtarlar', JSON.stringify(L)); ONBELLEK.t = 0;
    const { ozet: _, ...disa } = k; return j({ data: disa });
  }
  if (mk && req.method === 'DELETE') {
    const L = await anahtarlar(env, true), k = L.find((x) => x.id === mk[1]); if (!k) return j({ hata: 'anahtar bulunamadı' }, 404);
    k.iptal = true; k.iptal_tarihi = new Date().toISOString(); await env.SIPARIS.put('anahtarlar', JSON.stringify(L)); ONBELLEK.t = 0;
    { const W = (await env.SIPARIS.get('webhooklar', { type: 'json' })) || []; let d = false; for (const w of W) if (w.anahtar === k.id && w.aktif) { w.aktif = false; d = true; } if (d) await env.SIPARIS.put('webhooklar', JSON.stringify(W)); } // anahtarla kurulan webhook'lar da durur
    return j({ data: { id: k.id, revoked: true } });
  }
  // Webhook'lar
  // Webhook sipariş kaydının tamamını (müşteri bilgileri dahil) gönderir: kurmak için orders:read de gerekir. Ek anahtar yalnız kendi kurduğu webhook'ları görür/siler.
  const kendi = (w) => !kim || kim.ana || (w.anahtar && w.anahtar === kim.id);
  if (p === '/webhooks' && req.method === 'GET') return j({ data: ((await env.SIPARIS.get('webhooklar', { type: 'json' })) || []).filter(kendi).map(({ gizli, ...x }) => ({ ...x, secret: gizli.slice(0, 6) + '…' })), events: OLAYLAR });
  if (p === '/webhooks' && req.method === 'POST') {
    let v; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const izinli = (o) => !kim || kim.ana || (kim.izinler || []).includes(olayIzni(o));
    const url = String(v.url || '').trim(), ol = Array.isArray(v.events) && v.events.length ? v.events : OLAYLAR.filter(izinli);
    if (!ol.length) return j({ hata: 'Webhook sipariş ya da soru bilgilerini gönderir; bu anahtara orders:read ya da questions:read izni verilmeli.' }, 403);
    { const yok = ol.find((o) => OLAYLAR.includes(o) && !izinli(o)); if (yok) return j({ hata: yok + ' olayı için bu anahtara ' + olayIzni(yok) + ' izni de verilmeli.' }, 403); }
    if (!/^https:\/\/[^\s]+$/.test(url)) return j({ hata: 'url https ile başlamalı' }, 422);
    if (!hedefUygun(url)) return j({ hata: 'Bu adres webhook hedefi olamaz (IP adresi, kullanıcı bilgili adres, 443 dışı port ya da mağazanın kendi alan adı).' }, 422);
    if (ol.some((x) => !OLAYLAR.includes(x))) return j({ hata: 'events şunlardan seçilmeli: ' + OLAYLAR.join(', ') }, 422);
    const L = (await env.SIPARIS.get('webhooklar', { type: 'json' })) || [];
    if (L.length >= 10) return j({ hata: 'en çok 10 webhook' }, 422);
    const w = { id: rastgele(6), ad: String(v.name || 'Webhook').slice(0, 60), url, olaylar: ol, gizli: 'whsec_' + rastgele(20), olusturma: new Date().toISOString(), aktif: true, anahtar: kim && !kim.ana ? kim.id : null };
    L.push(w); await env.SIPARIS.put('webhooklar', JSON.stringify(L));
    return j({ data: { id: w.id, name: w.ad, url, events: ol, secret: w.gizli }, uyari: 'İmza anahtarı (secret) yalnız bu yanıtta tam gösterilir.' }, 201);
  }
  const mw = p.match(/^\/webhooks\/([0-9a-f]+)(\/test)?$/);
  if (mw) {
    const L = (await env.SIPARIS.get('webhooklar', { type: 'json' })) || [], w = L.find((x) => x.id === mw[1]);
    if (!w || !kendi(w)) return j({ hata: 'webhook bulunamadı' }, 404);
    if (mw[2] && req.method === 'POST') { const r = await gonder(w, 'test', { message: 'Tohum Express webhook testi' }); return j({ data: { delivered: r.ok, status: r.status } }); }
    if (req.method === 'DELETE') { await env.SIPARIS.put('webhooklar', JSON.stringify(L.filter((x) => x.id !== w.id))); return j({ data: { id: w.id, deleted: true } }); }
  }
  return null;
}

// Webhook hedefi: yalnız dış alan adı (IP adresi, kullanıcı:şifre@, özel port ve mağazanın kendi alanları olmaz)
const KENDI = /(^|\.)(tohumexpress\.com|ilaclamapompasi\.com|hasturk\.com|hasturk\.blog|workers\.dev|pages\.dev|localhost)$/i;
export function hedefUygun(url) {
  try { const u = new URL(url); const h = u.hostname.replace(/\.$/, '');
    return u.protocol === 'https:' && !u.username && !u.password && (!u.port || u.port === '443') && h.includes('.') && !/^[\d.]+$/.test(h) && !h.startsWith('[') && !KENDI.test(h);
  } catch (e) { return false; }
}
// Bildirim gönderimi: gövde JSON, X-Tohumexpress-Signature: sha256=<HMAC-SHA256(gövde, secret) hex>
async function gonder(w, olay, veri) {
  const govde = JSON.stringify({ event: olay, id: rastgele(8), created_at: new Date().toISOString(), data: veri });
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(w.gizli), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const imza = hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(govde)));
  if (!hedefUygun(w.url)) return { ok: false, status: 0 };
  for (let deneme = 0; deneme < 2; deneme++) {
    try {
      const r = await fetch(w.url, { redirect: 'manual', signal: AbortSignal.timeout(10000), method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'TohumExpress-Webhook/1', 'X-Tohumexpress-Event': olay, 'X-Tohumexpress-Signature': 'sha256=' + imza }, body: govde });
      if (r.ok) return { ok: true, status: r.status };
      if (r.status < 500 && r.status !== 429) return { ok: false, status: r.status };
    } catch (e) { /* bir kez daha dene */ }
  }
  return { ok: false, status: 0 };
}

export async function olayYay(env, ctx, olay, veri) {
  if (!env || !env.SIPARIS) return;
  let L = ((await env.SIPARIS.get('webhooklar', { type: 'json' })) || []).filter((w) => w.aktif && w.olaylar.includes(olay));
  if (!L.length) return;
  if (L.some((w) => w.anahtar)) { const A = await anahtarlar(env, true); L = L.filter((w) => !w.anahtar || A.some((a) => a.id === w.anahtar && !a.iptal && (a.izinler || []).includes(olayIzni(olay)))); } // kuran anahtar iptal edildiyse ya da izni kalmadıysa gönderilmez
  const is = Promise.all(L.map((w) => gonder(w, olay, veri).catch(() => null)));
  if (ctx && ctx.waitUntil) ctx.waitUntil(is); else await is;
}
