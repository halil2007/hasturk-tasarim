// Aylık ekim e-postası (her gün 09.05 çalışır; her kişiye ayda en çok bir e-posta):
//  • "Sizin tohumlarınız": üyenin siparişlerinde bu ay ekim/dikim zamanı gelen tohumlar (ekim hatırlatmasına onay vermişse)
//  • "Bu ay ne ekilir?": satışta ve stokta olan, bu ay ekim/dikim zamanı gelen tohumlarımız (ticari ileti onayı vermişse)
// Alıcılar yalnız onay verenler: üyelikte ya da Hesabım'da izin veren üyeler, ödeme sayfasında kutuyu işaretleyenler, altbilgiden abone olanlar.
import { ayarOku, epostaOlay } from './eposta.js';
import { ayrilmaBaglantisi, aboneListesi } from './uye-api.js';
import { katalogOku, urunDisa } from './katalog-api.js';

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

function satir(s, BASE, ay) {
  const { turu, tur2 } = BASE.ekim, tr = tur2[turu[s]]; if (!tr) return null;
  const e = tr.aylar.find((x) => (x.t || []).includes(ay)), d = tr.aylar.find((x) => (x.d || []).includes(ay)); if (!e && !d) return null;
  const b = Object.hasOwn(BASE.urun, s) ? BASE.urun[s] : null;
  return { slug: s, ad: b ? b[0] : s, tur: tr.ad, is: e ? 'Tohum ekimi' : 'Fide dikimi', not: (e || d).not || '', derinlik: tr.derinlik, cimlenme: tr.cimlenme };
}

export async function ekimHatirlatma(env, BASE, enCok = 20) {
  if (!env.SIPARIS || !BASE.ekim) return { gonderilen: 0 };
  const a = await ayarOku(env); if (!a.host || !a.sifre) return { gonderilen: 0, neden: 'e-posta ayarı yok' };
  if (a.olay && a.olay.ekim === false) return { gonderilen: 0, neden: 'kapalı' };
  const t = new Date(Date.now() + 3 * 3600e3), ay = t.getUTCMonth() + 1, donem = t.toISOString().slice(0, 7);
  // Bu ayın genel listesi: stokta olan, ekim/dikim zamanı gelen tohumlar (her türden bir ürün, en çok 8)
  const K = await katalogOku(env), turler = new Set(), GENEL = [];
  for (const s of Object.keys(BASE.ekim.turu)) { if (GENEL.length >= 8) break; const x = satir(s, BASE, ay); if (!x || turler.has(x.tur)) continue; const u = urunDisa(s, BASE, K); if (!u || !u.active || !u.variants.some((v) => v.in_stock)) continue; turler.add(x.tur); GENEL.push(x); }
  // Alıcılar: üyeler + aboneler (e-postaya göre tek)
  const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'uye:', cursor: c }); ad.push(...r.keys.map((x) => x.name.slice(4))); c = r.list_complete ? null : r.cursor; } while (c);
  const ALICI = [...new Set([...ad, ...(await aboneListesi(env))])];
  let gonderilen = 0;
  for (const e of ALICI) {
    if (gonderilen >= enCok) break;
    const isaret = 'hat:' + donem + ':' + e; if (await env.SIPARIS.get(isaret)) continue;
    const u = await env.SIPARIS.get('uye:' + e, 'json'), abone = !u && !!(await env.SIPARIS.get('abone:' + e));
    const ticari = u ? u.bulten === true : abone, kisisel = u ? (u.ekim_hatirlatma ?? !!u.bulten) === true : false;
    let OZEL = [];
    if (kisisel) { const nolar = (await env.SIPARIS.get('uye-sip:' + e, 'json')) || [], sl = new Set(); for (const n of nolar.slice(0, 50)) { const o = await env.SIPARIS.get('siparis:' + n, 'json'); if (o && !['iptal', 'iade'].includes(o.durum)) o.kalemler.forEach((x) => sl.add(String(x.slug || '').split('|')[0])); } OZEL = [...sl].map((s) => satir(s, BASE, ay)).filter(Boolean); }
    const genel = ticari ? GENEL.filter((x) => !OZEL.some((y) => y.slug === x.slug)) : [];
    if (!OZEL.length && !genel.length) { await env.SIPARIS.put(isaret, 'yok', { expirationTtl: 45 * 86400 }); continue; }
    await epostaOlay(env, 'ekim', { ad: u ? u.ad : '', eposta: e, ay: AYLAR[ay - 1], kalemler: OZEL, genel, ayril: await ayrilmaBaglantisi(env, e) });
    await env.SIPARIS.put(isaret, 'gonderildi', { expirationTtl: 45 * 86400 }); gonderilen++;
  }
  return { gonderilen };
}
