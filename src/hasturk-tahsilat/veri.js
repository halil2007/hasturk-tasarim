// KV erişimi: POS hesapları, markalar, genel ayar, tahsilat kayıtları. Gizli alanlar (şifre, anahtar) KV'de AES-GCM ile şifreli durur;
// şifreleme anahtarı sistem tarafından ilk açılışta üretilir (ya da varsa TAHSILAT_ANAHTAR ortam sırrı) ve panelde hiçbir zaman gösterilmez.
import { b64, b64Coz, yeniId, rastgele, hmacHex, esitMi, trGun } from './yardimci.js';
import { saglayici } from './saglayici/index.js';

const kod = new TextEncoder(), coz = new TextDecoder();
// Kök sır: dışarıdan bir şey girilmesi gerekmez; ilk kullanımda 256 bit rastgele üretilip saklanır
let KOK = null;
export async function kokSir(env) {
  if (env.TAHSILAT_ANAHTAR && String(env.TAHSILAT_ANAHTAR).length >= 32) return String(env.TAHSILAT_ANAHTAR);
  if (KOK) return KOK;
  let s = await env.TAHSILAT.get('sistem:anahtar');
  if (!s) { s = rastgele(32); await env.TAHSILAT.put('sistem:anahtar', s); s = (await env.TAHSILAT.get('sistem:anahtar')) || s; }
  return (KOK = s);
}
async function anahtar(env) {
  const s = await kokSir(env);
  return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', kod.encode('ht-tahsilat|' + s)), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
export async function sifrele(env, metin) { const iv = crypto.getRandomValues(new Uint8Array(12)); const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await anahtar(env), kod.encode(String(metin))); return 'enc:' + b64(iv) + ':' + b64(c); }
export async function sifreCoz(env, x) { if (!String(x || '').startsWith('enc:')) return x || ''; const [, iv, c] = String(x).split(':'); try { return coz.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64Coz(iv) }, await anahtar(env), b64Coz(c))); } catch (e) { return ''; } }
// İmzalı bağlantı belirteci (slip vb.)
export const imzaBelirteci = async (env, amac, id) => (await hmacHex('SHA-256', 'ht|' + (await kokSir(env)), amac + '|' + id)).slice(0, 32);
export const imzaDogru = async (env, amac, id, t) => esitMi(await imzaBelirteci(env, amac, id), String(t || ''));

// ---- Markalar ----
export const VARSAYILAN_MARKALAR = [
  { kod: 'hasturk', ad: 'HasTürk Gübre', logo: '/logo/hasturk.webp', renk: '#b3261e', site: 'hasturkgubre.com.tr', kurulus_notu: false, aktif: true },
  { kod: 'tohumexpress', ad: 'Tohum Express', logo: '/logo/tohumexpress.webp', renk: '#1d6b34', site: 'tohumexpress.com', kurulus_notu: true, aktif: true },
  { kod: 'ilaclamapompasi', ad: 'İlaçlama Pompası', logo: '/logo/ilaclamapompasi.webp', renk: '#0b5cad', site: 'ilaclamapompasi.com.tr', kurulus_notu: true, aktif: true },
  { kod: 'perlitmarket', ad: 'Perlit Market', logo: '/logo/perlitmarket.webp', renk: '#1f7a3d', site: '', kurulus_notu: false, aktif: true },
];
export const KURULUS_NOTU = 'HasTürk Gübre kuruluşudur.';
export async function markalar(env) {
  const k = (await env.TAHSILAT.get('ayar:markalar', 'json')) || [];
  return VARSAYILAN_MARKALAR.map((v) => ({ ...v, ...(k.find((x) => x.kod === v.kod) || {}) })).concat(k.filter((x) => !VARSAYILAN_MARKALAR.some((v) => v.kod === x.kod)));
}
export const marka = async (env, kodu) => (await markalar(env)).find((x) => x.kod === kodu) || null;

// ---- Genel ayar ----
export async function ayar(env) {
  return { link_sure_saat: 72, iade_onay: true, sms: {}, ...((await env.TAHSILAT.get('ayar:genel', 'json')) || {}) };
}

// ---- POS hesapları ----
export async function poslar(env) { return (await env.TAHSILAT.get('ayar:poslar', 'json')) || []; }
export async function pos(env, id) { return (await poslar(env)).find((x) => x.id === id) || null; }
// Sağlayıcıya verilecek çözülmüş kimlik bilgisi (yalnız sunucu içinde kullanılır)
export async function posKimlik(env, p) {
  const S = saglayici(p.saglayici), a = { test: !!p.test };
  for (const f of (S ? S.alanlar : [])) a[f.ad] = f.gizli ? await sifreCoz(env, (p.kimlik || {})[f.ad]) : (p.kimlik || {})[f.ad] || '';
  return a;
}
export const posHazir = (p) => { const S = saglayici(p && p.saglayici); return !!(S && p.aktif && S.alanlar.every((f) => !f.zorunlu || (p.kimlik || {})[f.ad])); };
export function posDisa(p) {
  const S = saglayici(p.saglayici) || { alanlar: [] }, k = {};
  for (const f of S.alanlar) k[f.ad] = f.gizli ? ((p.kimlik || {})[f.ad] ? '••••••' : '') : (p.kimlik || {})[f.ad] || '';
  return { id: p.id, saglayici: p.saglayici, saglayici_ad: S.ad, ad: p.ad, aktif: !!p.aktif, test: !!p.test, hazir: posHazir(p), kimlik: k, taksit: p.taksit || { acik: false, vade: 'musteri', secenekler: [] }, oran_kaynak: (p.taksit || {}).kaynak ? (p.taksit.kaynak.t || null) : null, markalar: p.markalar || ['*'], son_test: p.son_test || null };
}
// Taksit seçenekleri (1 = tek çekim her zaman). vade: 'musteri' → vade farkı tutara eklenir; 'firma' → müşteri anaparayı öder.
// vade: tahsilatta personelin seçtiği ('musteri' vade farkı müşteriye, 'firma' peşin fiyatına); yoksa POS ayarı
export function taksitSecenekleri(p, enCok, anapara, vade, plan) {
  // Tahsilata özel plan (personelin formda belirlediği): taksit sayıları ve her birinin müşteri tutarı kayıtta sabittir
  if (plan && Array.isArray(plan.secenekler) && plan.secenekler.length) {
    const L = (plan.tek === false ? [] : [{ n: 1, oran: 0, toplam: anapara }]).concat(plan.secenekler.filter((x) => +x.n >= 2 && +x.n <= 12).map((x) => ({ n: +x.n, oran: +x.oran || 0, toplam: +x.toplam })));
    return L.map((x) => ({ ...x, aylik: Math.round((x.toplam / x.n) * 100) / 100 }));
  }
  const t = { ...(p.taksit || {}), ...(vade === 'firma' || vade === 'musteri' ? { vade } : {}) }, L = [{ n: 1, oran: 0 }];
  if (t.acik) for (const x of t.secenekler || []) if (+x.n >= 2 && +x.n <= 12 && +x.n <= enCok) L.push({ n: +x.n, oran: Math.max(0, +x.oran || 0) });
  return L.sort((a, b) => a.n - b.n).map((x) => { const toplam = t.vade === 'firma' || x.n === 1 ? anapara : Math.round(anapara * (1 + x.oran / 100) * 100) / 100; return { n: x.n, oran: x.oran, toplam, aylik: Math.round((toplam / x.n) * 100) / 100 }; });
}

// ---- Tahsilat kayıtları ----
// KV listesinde özet (metadata) tutulur: liste ve raporlar kaydı tek tek açmadan çalışır
const ozetMeta = (t) => ({ no: t.no, d: t.durum, tt: t.tutar, c: t.cekilen || 0, i: t.iade_toplam || 0, m: t.marka, p: t.pos, k: t.olusturan.id, a: String((t.musteri || {}).ad || '').slice(0, 40), ts: t.t, ot: (t.odeme || {}).tarih || null, n: (t.odeme || {}).taksit || t.taksit || 1, kn: t.kanal, ...(t.entegrasyon ? { e: String(t.entegrasyon.ad || '').slice(0, 40), r: String(t.entegrasyon.ref || '').slice(0, 64) } : {}) });
export async function tahsilatKaydet(env, t) { await env.TAHSILAT.put('tahsilat:' + t.id, JSON.stringify(t), { metadata: ozetMeta(t) }); }
export const tahsilatOku = (env, id) => (/^[0-9a-z]{9}[0-9a-f]{6}$/.test(String(id)) ? env.TAHSILAT.get('tahsilat:' + id, 'json') : null);
export async function yeniTahsilatNo(env) {
  for (let i = 0; i < 6; i++) { const no = 'HT' + trGun(Date.now()).slice(2).replace(/-/g, '') + String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e5).padStart(5, '0'); if (!(await env.TAHSILAT.get('no:' + no))) return no; }
  throw new Error('Tahsilat numarası üretilemedi.');
}
export async function tahsilatOlustur(env, v) {
  const id = yeniId(), no = await yeniTahsilatNo(env);
  const t = { id, no, t: new Date().toISOString(), durum: 'bekliyor', denemeler: [], iadeler: [], gecmis: [], iade_toplam: 0, link: { tok: rastgele(16) }, ...v };
  await env.TAHSILAT.put('no:' + no, id);
  await tahsilatKaydet(env, t); return t;
}
// Tüm özetler (yeniden eskiye). sinir: en çok kayıt; sonTarih: bundan eskiye inilmez
export async function ozetler(env, { sinir = 5000, sonTarih = null } = {}) {
  const L = []; let cursor;
  do {
    const r = await env.TAHSILAT.list({ prefix: 'tahsilat:', cursor, limit: 1000 });
    for (const k of r.keys) { if (!k.metadata) continue; if (sonTarih && k.metadata.ts < sonTarih) return L; L.push({ id: k.name.slice(9), ...k.metadata }); if (L.length >= sinir) return L; }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
  return L;
}
// Kullanıcının bugünkü başarılı tahsilat toplamı (günlük limit için)
export async function gunlukToplam(env, kulId) {
  const bas = new Date(Date.parse(trGun(Date.now()) + 'T00:00:00+03:00')).toISOString();
  return (await ozetler(env, { sonTarih: bas })).filter((x) => x.k === kulId && ['bekliyor', '3d', 'basarisiz', 'kontrol', 'odendi', 'kismi_iade'].includes(x.d)).reduce((s, x) => s + x.tt, 0); // bugün açılan ve hâlâ ödenebilir linkler de sayılır
}
