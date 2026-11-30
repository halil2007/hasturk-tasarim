// Terk edilen sepetler: ödeme sayfasında e-posta adresi girilen sepetler kaydedilir (KV "terk:<oturum>").
// Son işlemden 30 dakika sonra sipariş gelmediyse sepet "terk edilmiş" sayılır. Aynı oturumdan ya da aynı e-postayla
// sonradan sipariş gelirse "kurtarıldı" olur (sipariş no, ciro, ürün adedi işlenir). Müşteriye otomatik e-posta GÖNDERİLMEZ
// (ticari ileti izni gerektirir); panelde liste ve özet görünür. Kayıtlar 120 gün tutulur.
import { katalogOku, birimFiyat } from './katalog-api.js';

const TTL = 120 * 86400, TERK_DK = 30;
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>`"']/g, '').trim().slice(0, n);
const EPOSTA = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
const oturum = (x) => (/^[a-z0-9]{8,40}$/i.test(String(x || '')) ? String(x).toLowerCase() : '');
const epAnahtar = async (e) => 'terk-e:' + Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(e.toLowerCase()))).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');

// POST /api/sepet-iz { sid, eposta, ad, tel, kalemler: [[anahtar, adet], …] }
export async function sepetIzle(req, env, BASE, j) {
  if (req.method !== 'POST' || !env.SIPARIS) return j({ hata: 'yöntem' }, 405);
  const ham = await req.text(); if (ham.length > 20000) return j({ hata: 'çok büyük' }, 413);
  let v; try { v = JSON.parse(ham); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const sid = oturum(v.sid), eposta = temiz(v.eposta, 160).toLowerCase();
  { const ip = req.headers.get('cf-connecting-ip') || '0', hk = 'sepet-iz-ip:' + ip.split(':').slice(0, 4).join(':'), s = +(await env.SIPARIS.get(hk)) || 0; if (s >= 40) return j({ ok: false }, 429); await env.SIPARIS.put(hk, String(s + 1), { expirationTtl: 3600 }); } // IP başına saatte 40
  if (!sid || !EPOSTA.test(eposta)) return j({ ok: false });
  const K = await katalogOku(env), L = [];
  for (const x of (Array.isArray(v.kalemler) ? v.kalemler.slice(0, 50) : [])) {
    const b = birimFiyat(x[0], BASE, K); if (!b) continue; const n = Math.max(1, Math.min(999, parseInt(x[1], 10) || 1));
    L.push({ anahtar: String(x[0]).slice(0, 200), ad: b.product_name + (b.variant_name ? ' – ' + b.variant_name : ''), adet: n, birim: b.price, slug: b.slug });
  }
  if (!L.length) return j({ ok: false });
  const k = 'terk:' + sid, eski = (await env.SIPARIS.get(k, 'json')) || {}, simdi = new Date().toISOString();
  if (eski.durum === 'kurtarildi' || eski.durum === 'tamamlandi') return j({ ok: true });
  const kayit = { sid, eposta, ad: temiz(v.ad, 120) || eski.ad || '', tel: temiz(v.tel, 20).replace(/[^\d+]/g, '') || eski.tel || '', kalemler: L,
    toplam: Math.round(L.reduce((t, x) => t + x.birim * x.adet, 0) * 100) / 100, ilk: eski.ilk || simdi, son: simdi, durum: 'acik' };
  await env.SIPARIS.put(k, JSON.stringify(kayit), { expirationTtl: TTL });
  await env.SIPARIS.put(await epAnahtar(eposta), sid, { expirationTtl: TTL });
  return j({ ok: true });
}

// Kartla verilen sipariş ödeme sayfasına gidince: ödeme tamamlanana dek sepet "açık" kalır (30 dk sonra terk edilmiş sayılır)
export async function kartBekleyen(env, o) {
  try {
    const eposta = String((o.musteri || {}).eposta || '').toLowerCase(), sid = oturum(o.sid) || ('k' + o.no + 'kart').toLowerCase(), k = 'terk:' + sid, simdi = new Date().toISOString();
    const eski = (await env.SIPARIS.get(k, 'json')) || {};
    const kayit = { sid, eposta, ad: temiz((o.musteri || {}).ad, 120), tel: temiz((o.musteri || {}).tel, 20).replace(/[^\d+]/g, ''),
      kalemler: (o.kalemler || []).map((x) => ({ anahtar: x.anahtar, ad: x.ad, adet: x.adet, birim: x.birim, slug: x.slug })),
      toplam: o.toplam, ilk: eski.ilk || simdi, son: simdi, durum: 'acik', kart_siparis: o.no, not: 'Kart ödeme sayfasına geçti, ödemeyi tamamlamadı' };
    await env.SIPARIS.put(k, JSON.stringify(kayit), { expirationTtl: TTL });
    if (EPOSTA.test(eposta)) await env.SIPARIS.put(await epAnahtar(eposta), sid, { expirationTtl: TTL });
  } catch (e) { /* sepet takibi siparişi etkilemez */ }
}

// Sipariş kaydında çağrılır: aynı oturumun ya da aynı e-postanın açık sepeti kapatılır
export async function sepetSiparis(env, sid, eposta, siparis) {
  try {
    const s1 = oturum(sid), s2 = eposta && EPOSTA.test(eposta) ? await env.SIPARIS.get(await epAnahtar(eposta)) : null;
    for (const s of [...new Set([s1, s2].filter(Boolean))]) {
      const k = 'terk:' + s, t = await env.SIPARIS.get(k, 'json'); if (!t || t.durum !== 'acik') continue;
      const gec = Date.now() - Date.parse(t.son) > TERK_DK * 60000;
      t.durum = gec ? 'kurtarildi' : 'tamamlandi'; t.siparis = siparis.no; t.ciro = siparis.toplam; t.adet = (siparis.kalemler || []).reduce((x, y) => x + (+y.adet || 0), 0); t.kapanis = new Date().toISOString();
      await env.SIPARIS.put(k, JSON.stringify(t), { expirationTtl: TTL });
    }
  } catch (e) { /* sepet takibi siparişi etkilemez */ }
}

// Panel: GET /abandoned-carts → { data: [...], ozet: { ay: { terk, kurtarilan, oran, ciro, urun } } }
export async function terkApi(req, env, p, j) {
  if (p !== '/abandoned-carts' || req.method !== 'GET') return null;
  const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'terk:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
  const L = []; for (let i = 0; i < Math.min(ad.length, 900); i += 50) L.push(...(await Promise.all(ad.slice(i, i + 50).map((k) => env.SIPARIS.get(k, 'json')))).filter(Boolean)); const simdi = Date.now();
  const durum = (t) => t.durum === 'acik' ? (simdi - Date.parse(t.son) > TERK_DK * 60000 ? 'terk' : 'odemede') : t.durum;
  const data = L.map((t) => ({ ...t, durum: durum(t) })).filter((t) => t.durum !== 'tamamlandi').sort((a, b) => String(b.son).localeCompare(String(a.son)));
  const ay0 = new Date(); ay0.setDate(1); ay0.setHours(0, 0, 0, 0);
  const A = data.filter((t) => Date.parse(t.ilk) >= +ay0 && t.durum !== 'odemede'), K = A.filter((t) => t.durum === 'kurtarildi');
  const ozet = { terk: A.length, kurtarilan: K.length, oran: A.length ? Math.round(K.length / A.length * 1000) / 10 : 0, ciro: Math.round(K.reduce((s, t) => s + (+t.ciro || 0), 0) * 100) / 100, urun: K.reduce((s, t) => s + (+t.adet || 0), 0), bekleyen_tutar: Math.round(A.filter((t) => t.durum === 'terk').reduce((s, t) => s + (+t.toplam || 0), 0) * 100) / 100 };
  return j({ data: data.slice(0, 500), ozet: { ay: ozet } });
}
