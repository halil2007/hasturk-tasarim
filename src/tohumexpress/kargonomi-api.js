// Tohum Express sunucusunda Kargonomi uçları (panel oturumu ya da ana anahtarla; /api/v1/kargonomi/...)
//   PUT  /kargonomi/ayar            { token?, depo_id? }   anahtar KV'de saklanır, hiçbir yanıtta geri verilmez
//   GET  /kargonomi/ayar                                   { bagli, depo_id, depolar[] } (bağlantı denenir)
//   POST /kargonomi/gonderi         { order_no, desi? }    siparişten taslak gönderi + firma fiyatları
//   GET  /kargonomi/fiyat/{id}                             firma fiyatları
//   POST /kargonomi/onay            { order_no, shipment_id, firma_id }  kargo firması onayı (gerçek kargo kaydı)
//   GET  /kargonomi/etiket/{id}                            etiket PDF
//   POST /kargonomi/yenile          { order_no }           gönderi durumunu Kargonomi'den çekip siparişe yazar
//   POST /kargonomi/webhook?k=...   Kargonomi durum bildirimi (gizli anahtar sorgu parametresinde ve imzada)
import { epostaOlay } from './eposta.js';
import { smsSiparisSec, smsSiparisGonder } from './sms.js';
import { kargoEpostasiGerekli } from './siparis-api.js';
import { teslimSonrasi } from './cuzdan.js';
import { Kargonomi, siparisToGonderi, adresKimligi, fiyatListesi, durumEsle, KargonomiHata } from './kargonomi.js';

const AYAR = 'ayar:kargonomi';
async function ayarOku(env) { return (await env.SIPARIS.get(AYAR, 'json')) || {}; }
function istemci(env, a) {
  const token = a.token || env.KARGONOMI_TOKEN;
  return token ? new Kargonomi(token) : null;
}
// İl ve ilçe listeleri KV'de bir gün saklanır (her gönderide Kargonomi'ye sorulmasın)
async function liste(env, k, yol, al) {
  const kv = 'kgn:' + yol, c = await env.SIPARIS.get(kv, 'json'); if (c) return c;
  const v = await al(); await env.SIPARIS.put(kv, JSON.stringify(v), { expirationTtl: 86400 }); return v;
}

function gonderiYap(o) {
  const t = o.teslimat || {}, f = o.fatura || {};
  return {
    no: o.no,
    musteri: { ad: t.ad || o.musteri.ad, eposta: o.musteri.eposta, telefon: t.tel || o.musteri.tel },
    teslimat: { adres: [t.mahalle, t.adres].filter(Boolean).join(' ').trim(), il: t.il, ilce: t.ilce },
    fatura: f.tip === 'kurumsal' ? { tip: 'kurumsal', vkn: f.vkn, vergiDairesi: f.vd } : { tip: 'bireysel', tckn: f.tckn },
    kalemler: o.kalemler.map((x) => ({ ad: x.ad, secenek: x.secenek, adet: x.adet - (x.iptal || 0) })).filter((x) => x.adet > 0),
  };
}

export async function kargonomiApi(req, env, p, j, ctx) {
  if (!p.startsWith('/kargonomi/')) return null;
  const a = await ayarOku(env), k = istemci(env, a), yol = p.slice('/kargonomi'.length);
  const hata = (e) => j({ hata: e instanceof KargonomiHata ? e.message : String(e && e.message || e) }, e instanceof KargonomiHata && e.durum === 401 ? 401 : 422);
  const govde = async () => { try { return await req.json(); } catch (e) { return {}; } };
  try {
    if (yol === '/ayar' && req.method === 'PUT') {
      const v = await govde();
      if (v.token !== undefined) { const t = String(v.token || '').trim(); if (t) { await new Kargonomi(t).istek('GET', '/warehouses'); a.token = t; } else delete a.token; }
      if (v.depo_id !== undefined) a.depo_id = v.depo_id ? Number(v.depo_id) : null;
      if (!a.webhook_gizli) a.webhook_gizli = crypto.randomUUID().replace(/-/g, '');
      const k2 = istemci(env, a);
      if (k2 && !a.webhook_id) { try { const w = await k2.webhookEkle(new URL(req.url).origin + '/kargonomi/webhook?k=' + a.webhook_gizli); a.webhook_id = (w.data || w).id || true; } catch (e) { a.webhook_hata = String(e.message).slice(0, 200); } }
      await env.SIPARIS.put(AYAR, JSON.stringify(a));
      return j({ data: { bagli: !!(a.token || env.KARGONOMI_TOKEN), depo_id: a.depo_id || null } });
    }
    if (!k) return j({ hata: 'Kargonomi API anahtarı girilmemiş (Panel › Ayarlar › Kargonomi)' }, 412);
    if (yol === '/ayar' && req.method === 'GET') {
      const d = await k.istek('GET', '/warehouses');
      return j({ data: { bagli: true, webhook: !!a.webhook_id, depo_id: a.depo_id || null, depolar: (d.data || []).map((x) => ({ id: x.id, ad: x.name, ana: !!x.is_main, il: x.state, ilce: x.city })) } });
    }
    if (yol === '/gonderi' && req.method === 'POST') {
      const v = await govde(), kayit = await env.SIPARIS.get('siparis:' + parseInt(v.order_no, 10), 'json');
      if (!kayit) return j({ hata: 'sipariş bulunamadı' }, 404);
      let depoId = a.depo_id;
      if (!depoId) { const d = await k.istek('GET', '/warehouses'); const ana = (d.data || []).find((x) => x.is_main) || (d.data || [])[0]; depoId = ana && ana.id; }
      if (!depoId) return j({ hata: 'Kargonomi hesabında gönderici depo adresi yok' }, 422);
      const sh = await siparisToGonderi(gonderiYap(kayit), {
        depoId,
        ilId: async (il) => adresKimligi(await liste(env, 'il', 'states/1', () => k.iller(1)), il),
        ilceId: async (ilId, ilce) => adresKimligi(await liste(env, 'ilce', 'cities/' + ilId, () => k.ilceler(ilId)), ilce),
      });
      if (v.desi > 0) sh.packages[0].desi = Number(v.desi);
      const g = await k.olustur(sh), id = (g.data || g).id;
      kayit.kargonomi = { id, desi: sh.packages[0].desi, durum: 'draft' };
      (kayit.gecmis = kayit.gecmis || []).push({ k: 'Kargonomi', tur: 'kargo', t: new Date().toISOString(), m: 'Kargonomi gönderisi oluşturuldu (taslak #' + id + ')' });
      await env.SIPARIS.put('siparis:' + kayit.no, JSON.stringify(kayit));
      const f = await k.fiyatlar(id);
      return j({ data: { shipment_id: id, desi: sh.packages[0].desi, firmalar: fiyatListesi(f) } });
    }
    let m = yol.match(/^\/fiyat\/(\d+)$/);
    if (m && req.method === 'GET') return j({ data: { firmalar: fiyatListesi(await k.fiyatlar(+m[1])) } });
    if (yol === '/onay' && req.method === 'POST') {
      const v = await govde(), kayit = await env.SIPARIS.get('siparis:' + parseInt(v.order_no, 10), 'json');
      if (!kayit || !kayit.kargonomi || kayit.kargonomi.id !== Number(v.shipment_id)) return j({ hata: 'sipariş ya da gönderi eşleşmiyor' }, 422);
      await k.onayla(Number(v.shipment_id), Number(v.firma_id ?? -1));
      return j({ data: await durumYaz(env, k, kayit, ctx) });
    }
    if (yol === '/yenile' && req.method === 'POST') {
      const v = await govde(), kayit = await env.SIPARIS.get('siparis:' + parseInt(v.order_no, 10), 'json');
      if (!kayit || !kayit.kargonomi) return j({ hata: 'bu siparişte Kargonomi gönderisi yok' }, 422);
      return j({ data: await durumYaz(env, k, kayit, ctx) });
    }
    m = yol.match(/^\/etiket\/(\d+)$/);
    if (m && req.method === 'GET') {
      const e = await k.etiket(+m[1]), b64 = e && (typeof e.data === 'string' ? e.data : e.data && (e.data.barcode || e.data.label || e.data.pdf || e.data.content));
      if (!b64 || typeof b64 !== 'string') return j({ hata: 'etiket henüz hazır değil (kargo firması onayından sonra birkaç dakika sürebilir)', yanit: Object.keys((e && e.data) || e || {}) }, 409);
      const ham = Uint8Array.from(atob(b64.replace(/^data:[^,]+,/, '')), (c) => c.charCodeAt(0));
      return new Response(ham, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="etiket-${m[1]}.pdf"`, 'Cache-Control': 'no-store' } });
    }
    return null;
  } catch (e) { return hata(e); }
}

// Gönderi durumunu Kargonomi'den alıp siparişe yazar (firma, takip numarası, durum)
async function durumYaz(env, k, kayit, ctx) {
  const onceki = kayit.durum;
  const g = await k.gonderi(kayit.kargonomi.id), s = (g && g.data) || g || {}, d = durumEsle(s.status), simdi = new Date().toISOString();
  kayit.kargonomi = { ...kayit.kargonomi, durum: s.status, durum_ad: s.status_label || d.ad, firma: s.shipping_provider_name || null, takip: s.shipping_webservice_tracking_code || null, takip_url: s.tracking_url || null };
  if (s.shipping_webservice_tracking_code) kayit.kargo_bilgi = { carrier: (s.shipping_provider_name || 'Kargonomi'), tracking_number: s.shipping_webservice_tracking_code, tracking_url: s.tracking_url || null };
  if (d.siparis && !['iptal', 'iade', 'teslim_edildi'].includes(kayit.durum) && kayit.durum !== d.siparis && ['hazirlaniyor', 'kargoda', 'teslim_edildi'].includes(d.siparis)) { kayit.durum = d.siparis; (kayit.gecmis = kayit.gecmis || []).push({ k: 'Kargonomi', tur: 'kargo', t: simdi, m: 'Kargonomi: ' + (s.status_label || d.ad) }); }
  kayit.guncelleme = simdi;
  const kargoEposta = kargoEpostasiGerekli(kayit, onceki), smsOlay = smsSiparisSec(kayit, onceki);
  await env.SIPARIS.put('siparis:' + kayit.no, JSON.stringify(kayit));
  if (kayit.durum === 'teslim_edildi' && onceki !== 'teslim_edildi') { const g = teslimSonrasi(env, kayit); if (ctx && ctx.waitUntil) ctx.waitUntil(g); else await g; }
  { const sm = smsSiparisGonder(env, kayit, smsOlay); if (ctx && ctx.waitUntil) ctx.waitUntil(sm); else await sm; }
  if (kargoEposta) { const ep = epostaOlay(env, 'musteri_kargo', kayit); if (ctx && ctx.waitUntil) ctx.waitUntil(ep); else await ep; }
  return { kargonomi: kayit.kargonomi, durum: kayit.durum };
}

// Kargonomi webhook'u: gizli anahtar sorgu parametresinde (?k=) — panelde gösterilen adres Kargonomi'ye girilir
export async function kargonomiWebhook(req, env, ctx) {
  const a = await ayarOku(env), u = new URL(req.url);
  const gk = String(u.searchParams.get('k') || ''), gz = String(a.webhook_gizli || '');
  let fark = gk.length ^ gz.length; for (let i = 0; i < gz.length; i++) fark |= gz.charCodeAt(i) ^ gk.charCodeAt(i % (gk.length || 1));
  if (!gz || fark) return new Response('yetkisiz', { status: 401 });
  const k = istemci(env, a); if (!k) return new Response('anahtar yok', { status: 412 });
  let v; try { v = await req.json(); } catch (e) { return new Response('biçim', { status: 400 }); }
  const s = v && v.shipment; if (!s) return new Response('ok');
  const no = parseInt(s.ecommerce_provider_order_no || (s.shipment_packages && s.shipment_packages[0] && s.shipment_packages[0].barcode), 10);
  const kayit = no && (await env.SIPARIS.get('siparis:' + no, 'json'));
  if (kayit && kayit.kargonomi && kayit.kargonomi.id === s.id) await durumYaz(env, k, kayit, ctx);
  return new Response('ok');
}
