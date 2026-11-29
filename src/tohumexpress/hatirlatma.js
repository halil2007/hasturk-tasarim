// Ekim zamanı hatırlatması: her gün çalışır (Cloudflare zamanlanmış görev), her üyeye ayda en çok bir e-posta.
// Yalnız onay veren üyelere (üyelikte "ekim hatırlatmaları ve yeni ürünler" kutusu ya da Hesabım'daki anahtar).
// O ay ekim/dikim zamanı gelen ve üyenin siparişlerinde bulunan tohumlar listelenir. Her e-postada tek tıkla ayrılma bağlantısı vardır.
import { ayarOku, epostaOlay } from './eposta.js';
import { ayrilmaBaglantisi } from './uye-api.js';

const SITE = 'https://tohumexpress.com', TUR_AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const onayli = (u) => (u.ekim_hatirlatma ?? !!u.bulten) === true;

export async function ekimHatirlatma(env, BASE, enCok = 20) {
  if (!env.SIPARIS || !BASE.ekim) return { gonderilen: 0 };
  const a = await ayarOku(env); if (!a.host || !a.sifre) return { gonderilen: 0, neden: 'e-posta ayarı yok' };
  if (a.olay && a.olay.ekim === false) return { gonderilen: 0, neden: 'kapalı' };
  const t = new Date(Date.now() + 3 * 3600e3), ay = t.getUTCMonth() + 1, donem = t.toISOString().slice(0, 7);
  const { turu, tur2 } = BASE.ekim;
  const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'uye:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c);
  let gonderilen = 0;
  for (const k of ad) {
    if (gonderilen >= enCok) break;
    const isaret = 'hat:' + donem + ':' + k.slice(4); if (await env.SIPARIS.get(isaret)) continue;
    const u = await env.SIPARIS.get(k, 'json'); if (!u || !onayli(u)) { await env.SIPARIS.put(isaret, 'onay-yok', { expirationTtl: 45 * 86400 }); continue; }
    const nolar = (await env.SIPARIS.get('uye-sip:' + u.eposta, 'json')) || [], sl = new Set();
    for (const n of nolar.slice(0, 50)) { const o = await env.SIPARIS.get('siparis:' + n, 'json'); if (o && !['iptal', 'iade'].includes(o.durum)) o.kalemler.forEach((x) => sl.add(String(x.slug || '').split('|')[0])); }
    const L = [...sl].filter((s) => turu[s] && tur2[turu[s]]).map((s) => { const tr = tur2[turu[s]], e = tr.aylar.find((x) => (x.t || []).includes(ay)), d = tr.aylar.find((x) => (x.d || []).includes(ay));
      if (!e && !d) return null; const b = Object.hasOwn(BASE.urun, s) ? BASE.urun[s] : null;
      return { slug: s, ad: b ? b[0] : s, tur: tr.ad, is: e ? 'Tohum ekimi' : 'Fide dikimi', not: (e || d).not || '', derinlik: tr.derinlik, cimlenme: tr.cimlenme }; }).filter(Boolean);
    if (!L.length) { await env.SIPARIS.put(isaret, 'yok', { expirationTtl: 45 * 86400 }); continue; }
    await epostaOlay(env, 'ekim', { ad: u.ad, eposta: u.eposta, ay: TUR_AY[ay - 1], kalemler: L, ayril: await ayrilmaBaglantisi(env, u.eposta) });
    await env.SIPARIS.put(isaret, 'gonderildi', { expirationTtl: 45 * 86400 }); gonderilen++;
  }
  return { gonderilen };
}
