// Çoklu depo ve depolar arası transfer.
// KV: "depolar"      [{ id, ad, kod, tur, il, ilce, adres, tel, yetkili, not, aktif, satis, oncelik, kargonomi_id, olustur }]
//     "depo-stok"    { "<anahtar>": { "<depoId>": adet } }   anahtar = slug ya da slug|seçenek (katalogdaki gibi)
//     "depo-hareket" [{ id, t, anahtar, depo, fark, sonra, tur, ref, not, kim }] (en yeni başta, en çok 3000)
//     "transferler"  [{ id, no, kaynak, hedef, kalemler:[{ anahtar, ad, adet, teslim, eksik, not }], not, belge, durum, gecmis:[{ t, m, k }], olustur, guncelleme }]
// Katalogdaki stok (site, sepet, ödeme, feed) = satışa açık ve aktif depoların toplamı. Depo işlemleri katalogu senkron yazar.
// Katalog stoğu dışarıdan değişirse (API, ürün düzenleyici, satın alma ya da sayım depo seçilmeden, moda modülü) fark "uzlaştırma" ile
// varsayılan depoya (sevk önceliği en yüksek satışa açık depo) yazılır; böylece toplam her zaman tutarlı kalır.
// Sipariş: siparis-api.js stokDus'tan ÖNCE depoSiparisDus çağrılır (sevk önceliğiyle depolardan düşer, dağılım siparişe yazılır);
// iptalde stokDus(+1)'den ÖNCE depoSiparisGeriAl (aynı depolara geri). Depo kurulmamışsa (KV "depolar" yok) hiçbir şey yapmaz.
import { katalogOku, stokAyarla, urunDisa, paketStok as paketi } from './katalog-api.js';

const HMAX = 3000, TMAX = 1000;
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>`]/g, '').trim().slice(0, n);
const tam = (x) => Math.max(0, parseInt(x, 10) || 0);
const kimlik = (on) => on + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const TURLER = { ana: 'Ana depo', magaza: 'Mağaza', sube: 'Şube', sanal: 'Sanal depo' };

export async function depolarOku(env) { return (await env.SIPARIS.get('depolar', 'json')) || null; }
const stokOku = async (env) => (await env.SIPARIS.get('depo-stok', 'json')) || {};
const sirali = (L) => [...L].sort((a, b) => (+a.oncelik || 99) - (+b.oncelik || 99) || String(a.ad).localeCompare(String(b.ad), 'tr'));
const satisDepolari = (L) => sirali(L.filter((d) => d.aktif !== false && d.satis !== false));
const satisToplam = (D, a, L) => satisDepolari(L).reduce((t, d) => t + (+((D[a] || {})[d.id]) || 0), 0);

// Katalogda sayısı bilinen stoklar { anahtar: adet } (paket ürünler içerikten hesaplandığı için hariç)
export function katalogStoklari(K, BASE) {
  const o = {};
  for (const [slug, c] of Object.entries(K || {})) { if (!c || typeof c !== 'object') continue; if (BASE && paketi(slug, BASE, K)) continue;
    if (Array.isArray(c.secenekler) && c.secenekler.length) { for (const x of c.secenekler) if (x && x.stok != null) o[slug + '|' + x.deger] = +x.stok || 0; }
    else if (c.stok != null) o[slug] = +c.stok || 0; }
  return o;
}

function hareketEkle(H, x) { H.unshift({ id: kimlik('h'), t: new Date().toISOString(), ...x }); if (H.length > HMAX) H.length = HMAX; }

// İlk kurulum: "Ana depo" oluşur, katalogdaki bilinen tüm stok ona atanır
export async function depoBaslat(env, BASE) {
  let L = await depolarOku(env); if (L && L.length) return L;
  const simdi = new Date().toISOString();
  L = [{ id: 'ana', ad: 'Ana depo', kod: 'ANA', tur: 'ana', il: '', ilce: '', adres: '', tel: '', yetkili: '', not: '', aktif: true, satis: true, oncelik: 1, kargonomi_id: null, olustur: simdi }];
  const S = katalogStoklari(await katalogOku(env), BASE), D = {}, H = [];
  for (const [a, n] of Object.entries(S)) { D[a] = { ana: n }; if (n) hareketEkle(H, { anahtar: a, depo: 'ana', fark: n, sonra: n, tur: 'kurulum', not: 'İlk kurulum: mevcut stok ana depoya atandı' }); }
  await env.SIPARIS.put('depo-stok', JSON.stringify(D)); await env.SIPARIS.put('depo-hareket', JSON.stringify(H.slice(0, HMAX))); await env.SIPARIS.put('depolar', JSON.stringify(L));
  return L;
}

// Katalog → depolar: dışarıdan değişen stok farkını ürünün bulunduğu ilk satış deposuna (yoksa varsayılan depoya) yazar (azalışta önce varsayılan, sonra öncelik sırasıyla)
function uzlastirIc(L, D, H, S) {
  const SD = satisDepolari(L); if (!SD.length) return 0; let n = 0;
  for (const [a, kat] of Object.entries(S)) { let fark = kat - satisToplam(D, a, L); if (!fark) continue; D[a] = D[a] || {}; n++;
    if (fark > 0) { const d = SD.find((x) => D[a][x.id] != null) || SD[0]; D[a][d.id] = (+D[a][d.id] || 0) + fark; hareketEkle(H, { anahtar: a, depo: d.id, fark, sonra: D[a][d.id], tur: 'uzlastirma', not: 'Stok depo dışında değişti (ürün düzenleme, API ya da toplu işlem)' }); continue; }
    for (const d of SD) { if (fark >= 0) break; const v = +D[a][d.id] || 0; if (!v) continue; const al = Math.min(v, -fark); D[a][d.id] = v - al; fark += al; hareketEkle(H, { anahtar: a, depo: d.id, fark: -al, sonra: D[a][d.id], tur: 'uzlastirma', not: 'Stok depo dışında değişti (ürün düzenleme, API ya da toplu işlem)' }); } }
  return n;
}
// Depolar → katalog: değişen anahtarların toplamını kataloğa yazar
async function senkron(env, BASE, L, D, anahtarlar) {
  const K = await katalogOku(env), S = katalogStoklari(K, BASE), G = [];
  for (const a of new Set(anahtarlar)) { const top = satisToplam(D, a, L); if (S[a] === undefined && !top) continue; if (S[a] !== top) G.push([a, top]); }
  if (G.length) await stokAyarla(env, BASE, G, 'esitle'); return G.length;
}
// Ortak yükleme: depolar, stok, hareketler + uzlaştırma
async function yukle(env, BASE) {
  const L = await depoBaslat(env, BASE), D = await stokOku(env), H = (await env.SIPARIS.get('depo-hareket', 'json')) || [];
  const n = uzlastirIc(L, D, H, katalogStoklari(await katalogOku(env), BASE));
  const kaydet = async () => { await env.SIPARIS.put('depo-stok', JSON.stringify(D)); await env.SIPARIS.put('depo-hareket', JSON.stringify(H.slice(0, HMAX))); };
  if (n) await kaydet(); return { L, D, H, kaydet };
}
export async function depoUzlastir(env, BASE) { if (!(await depolarOku(env))) return 0; const { D } = await yukle(env, BASE); return Object.keys(D).length; }

// Paket ürünü içeriğine açar
const ac = (kalemler, BASE, K) => { const o = []; for (const [k, n] of kalemler) { const pk = paketi(String(k).split('|')[0], BASE, K); if (pk) pk.forEach(([kk, nn]) => o.push([kk, nn * n])); else o.push([String(k).split('~')[0], n]); } return o; };

// ===== Sipariş =====
// stokDus'tan ÖNCE çağrılır. Dağılım kayit.depo_dagilim'e yazılır ve sipariş KV'de güncellenir.
export async function depoSiparisDus(env, BASE, kayit) {
  try { if (!(await depolarOku(env))) return null;
    const { L, D, H, kaydet } = await yukle(env, BASE), K = await katalogOku(env), SD = satisDepolari(L), dag = [];
    for (const [a, n0] of ac((kayit.kalemler || []).map((x) => [x.anahtar, x.adet]), BASE, K)) { if (!D[a]) continue; let n = tam(n0);
      for (const d of SD) { if (!n) break; const v = +D[a][d.id] || 0; if (!v) continue; const al = Math.min(v, n); D[a][d.id] = v - al; n -= al; { const e0 = dag.find((y) => y.anahtar === a && y.depo === d.id); if (e0) e0.adet += al; else dag.push({ anahtar: a, depo: d.id, adet: al }); } hareketEkle(H, { anahtar: a, depo: d.id, fark: -al, sonra: D[a][d.id], tur: 'siparis', ref: String(kayit.no) }); } }
    await kaydet(); kayit.depo_dagilim = dag;
    if (kayit.no) { const k = 'siparis:' + kayit.no, o = await env.SIPARIS.get(k, 'json'); if (o) { o.depo_dagilim = dag; await env.SIPARIS.put(k, JSON.stringify(o)); } }
    return dag; } catch (e) { return null; } // depo kaydı siparişi engellemez
}
// İptal: geri = [[anahtar, adet]] (siparişteki satır anahtarı). stokDus(+1)'den ÖNCE çağrılır; düşülen depolara (son düşülenden başlayarak) geri ekler.
export async function depoSiparisGeriAl(env, BASE, o, geri) {
  try { if (!(await depolarOku(env)) || !geri || !geri.length) return;
    const { L, D, H, kaydet } = await yukle(env, BASE), K = await katalogOku(env), dag = Array.isArray(o.depo_dagilim) ? o.depo_dagilim : [], varsay = (satisDepolari(L)[0] || L[0]).id;
    for (const [a, n0] of ac(geri, BASE, K)) { let n = tam(n0); if (!D[a]) continue;
      for (let i = dag.length - 1; i >= 0 && n; i--) { const x = dag[i]; if (x.anahtar !== a || !(x.adet > 0)) continue; const g = Math.min(x.adet, n); x.adet -= g; n -= g; D[a][x.depo] = (+D[a][x.depo] || 0) + g; hareketEkle(H, { anahtar: a, depo: x.depo, fark: g, sonra: D[a][x.depo], tur: 'iptal', ref: String(o.no) }); }
      if (n) { D[a][varsay] = (+D[a][varsay] || 0) + n; hareketEkle(H, { anahtar: a, depo: varsay, fark: n, sonra: D[a][varsay], tur: 'iptal', ref: String(o.no), not: 'Dağılım kaydı yok; varsayılan depoya eklendi' }); } }
    await kaydet(); o.depo_dagilim = dag.filter((x) => x.adet > 0);
    if (o.no) { const k = 'siparis:' + o.no, o2 = await env.SIPARIS.get(k, 'json'); if (o2) { o2.depo_dagilim = o.depo_dagilim; await env.SIPARIS.put(k, JSON.stringify(o2)); } }
  } catch (e) { /* depo kaydı iptali engellemez */ }
}

// ===== Satın alma ve stok sayımı =====
// Belirli depoya ekle (satın alma teslimi): kalemler [[anahtar, adet]]. Depo kurulmamışsa stokAyarla('ekle') ile aynı davranır.
export async function depoStokEkle(env, BASE, kalemler, depoId, bilgi = {}) {
  if (!(await depolarOku(env)) || !depoId) return stokAyarla(env, BASE, kalemler, 'ekle');
  const { L, D, H, kaydet } = await yukle(env, BASE); if (!L.some((d) => d.id === depoId)) return stokAyarla(env, BASE, kalemler, 'ekle');
  const A = [];
  for (const [a, n0] of kalemler) { const n = tam(n0); if (!n) continue; D[a] = D[a] || {}; D[a][depoId] = (+D[a][depoId] || 0) + n; A.push(a); hareketEkle(H, { anahtar: a, depo: depoId, fark: n, sonra: D[a][depoId], tur: bilgi.tur || 'satin_alma', ref: bilgi.ref || null, kim: bilgi.kim || null }); }
  await kaydet(); await senkron(env, BASE, L, D, A); return A.map((a) => ({ anahtar: a, sonra: D[a][depoId] }));
}
// Depo sayımı: o depodaki adedi sayılana eşitler; sonuç stokAyarla gibi [{ anahtar, once, sonra }]
export async function depoSayim(env, BASE, kalemler, depoId, bilgi = {}) {
  if (!(await depolarOku(env)) || !depoId) return stokAyarla(env, BASE, kalemler, 'esitle');
  const { L, D, H, kaydet } = await yukle(env, BASE); if (!L.some((d) => d.id === depoId)) return stokAyarla(env, BASE, kalemler, 'esitle');
  const out = [];
  for (const [a, n0] of kalemler) { const n = tam(n0); D[a] = D[a] || {}; const once = +D[a][depoId] || 0; D[a][depoId] = n; out.push({ anahtar: a, once, sonra: n }); if (n !== once) hareketEkle(H, { anahtar: a, depo: depoId, fark: n - once, sonra: n, tur: 'sayim', ref: bilgi.ref || null, kim: bilgi.kim || null }); }
  await kaydet(); await senkron(env, BASE, L, D, out.map((x) => x.anahtar)); return out;
}
// Sayım ekranında "beklenen" için: depodaki adet
export async function depoMiktar(env, anahtar, depoId) { const D = await stokOku(env); return +((D[anahtar] || {})[depoId]) || 0; }

// ===== Transfer =====
const durumAd = { taslak: 'Taslak', yolda: 'Yolda', teslim: 'Teslim alındı', kismi: 'Kısmi teslim', iptal: 'İptal' };
function transferAl(v, L, D, eski) {
  const kaynak = temiz(v.kaynak, 30), hedef = temiz(v.hedef, 30);
  if (!L.some((d) => d.id === kaynak) || !L.some((d) => d.id === hedef)) return { hata: 'Kaynak ve hedef depoyu seçin.' };
  if (kaynak === hedef) return { hata: 'Kaynak ve hedef depo farklı olmalı.' };
  const M = new Map(); for (const x of Array.isArray(v.kalemler) ? v.kalemler.slice(0, 500) : []) { const a = temiz(x.anahtar, 200), n = tam(x.adet); if (a && n) M.set(a, { anahtar: a, ad: temiz(x.ad, 200), adet: (M.has(a) ? M.get(a).adet : 0) + n, teslim: 0, eksik: 0, not: '' }); }
  if (!M.size) return { hata: 'Transfer edilecek ürün ve adet girin.' };
  return { t: { ...(eski || {}), kaynak, hedef, kalemler: [...M.values()], not: temiz(v.not, 500), belge: temiz(v.belge, 60) } };
}
const yetersiz = (t, D, L) => { const ad = (L.find((d) => d.id === t.kaynak) || {}).ad; const E = t.kalemler.filter((x) => (+((D[x.anahtar] || {})[t.kaynak]) || 0) < x.adet); return E.length ? `${ad} deposunda yeterli stok yok: ` + E.map((x) => `${x.ad || x.anahtar} (mevcut ${+((D[x.anahtar] || {})[t.kaynak]) || 0}, istenen ${x.adet})`).join(', ') : null; };
function cikar(t, D, H, kim) { for (const x of t.kalemler) { D[x.anahtar] = D[x.anahtar] || {}; D[x.anahtar][t.kaynak] = (+D[x.anahtar][t.kaynak] || 0) - x.adet; hareketEkle(H, { anahtar: x.anahtar, depo: t.kaynak, fark: -x.adet, sonra: D[x.anahtar][t.kaynak], tur: 'transfer_cikis', ref: t.no, kim }); } }
function gir(t, D, H, kim, kalem) { for (const x of t.kalemler) { const n = kalem ? kalem(x) : x.adet; if (!n) continue; D[x.anahtar] = D[x.anahtar] || {}; D[x.anahtar][t.hedef] = (+D[x.anahtar][t.hedef] || 0) + n; hareketEkle(H, { anahtar: x.anahtar, depo: t.hedef, fark: n, sonra: D[x.anahtar][t.hedef], tur: 'transfer_giris', ref: t.no, kim }); } }

// ===== Panel API =====
// /warehouses, /warehouses/:id, /warehouses/stock, /warehouses/moves, /transfers, /transfers/:id
export async function depoApi(req, env, p, j, BASE, yapan) {
  if (!/^\/(warehouses|transfers)(\/|$)/.test(p)) return null;
  const kim = yapan || 'Panel', simdi = new Date().toISOString();
  let v = {}; if (['POST', 'PUT', 'PATCH'].includes(req.method)) { try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); } }
  const { L, D, H, kaydet } = await yukle(env, BASE), K = await katalogOku(env);
  const ad = (a) => { const [s, d] = String(a).split('|'), u = urunDisa(s, BASE, K); return u ? u.name + (d ? ' – ' + d : '') : a; };
  const fiyat = (a) => { const [s, d] = String(a).split('|'), u = urunDisa(s, BASE, K); if (!u) return 0; const x = d ? u.variants.find((y) => y.variant_name === d) : u.variants[0]; return x ? +x.price || 0 : 0; };
  const ozet = (d) => { let adet = 0, deger = 0, cesit = 0; for (const [a, M] of Object.entries(D)) { const n = +M[d.id] || 0; if (n > 0) { adet += n; deger += n * fiyat(a); cesit++; } } return { adet, deger: Math.round(deger * 100) / 100, cesit }; };
  const depoKaydet = () => env.SIPARIS.put('depolar', JSON.stringify(L));
  const depoAl = (x, d0) => { const d = { ...(d0 || {}) };
    for (const k of ['ad', 'kod', 'il', 'ilce', 'yetkili']) if (x[k] !== undefined) d[k] = temiz(x[k], k === 'ad' ? 80 : 60);
    if (x.adres !== undefined) d.adres = temiz(x.adres, 300); if (x.not !== undefined) d.not = temiz(x.not, 500); if (x.tel !== undefined) d.tel = temiz(x.tel, 20).replace(/[^\d+ ]/g, '');
    if (x.tur !== undefined) d.tur = TURLER[x.tur] ? x.tur : 'sube'; if (x.aktif !== undefined) d.aktif = !!x.aktif; if (x.satis !== undefined) d.satis = !!x.satis;
    if (x.oncelik !== undefined) d.oncelik = Math.max(1, Math.min(99, parseInt(x.oncelik, 10) || 1)); if (x.kargonomi_id !== undefined) d.kargonomi_id = x.kargonomi_id ? temiz(x.kargonomi_id, 40) : null;
    if (!d.ad) return { hata: 'Depoya ad verin.' }; if (d.kod) d.kod = d.kod.toUpperCase(); return { d }; };

  // ---- Depolar
  if (p === '/warehouses' && req.method === 'GET') return j({ data: sirali(L).map((d) => ({ ...d, tur_ad: TURLER[d.tur] || d.tur, ...ozet(d) })), turler: TURLER });
  if (p === '/warehouses' && req.method === 'POST') { const r = depoAl({ tur: 'sube', aktif: true, satis: true, oncelik: L.length + 1, ...v }); if (r.hata) return j({ hata: r.hata }, 422);
    if (L.length >= 50) return j({ hata: 'En çok 50 depo tanımlanabilir.' }, 422); if (r.d.kod && L.some((d) => d.kod === r.d.kod)) return j({ hata: 'Bu depo kodu kullanılıyor.' }, 422);
    r.d.id = kimlik('d'); r.d.olustur = simdi; L.push(r.d); await depoKaydet(); return j({ data: r.d }, 201); }
  if (p === '/warehouses/stock' && req.method === 'GET') { const u = new URL(req.url), q = String(u.searchParams.get('q') || '').toLocaleLowerCase('tr'), dep = u.searchParams.get('depo'), an = u.searchParams.get('anahtar');
    let R = Object.entries(D).map(([a, M]) => ({ anahtar: a, ad: ad(a), depolar: M, toplam: Object.values(M).reduce((t, n) => t + (+n || 0), 0), satis: satisToplam(D, a, L) }));
    if (an) R = R.filter((x) => x.anahtar === an || x.anahtar.split('|')[0] === an);
    if (q) R = R.filter((x) => (x.ad + ' ' + x.anahtar).toLocaleLowerCase('tr').includes(q)); if (dep) R = R.filter((x) => (+x.depolar[dep] || 0) > 0);
    R.sort((a, b) => a.ad.localeCompare(b.ad, 'tr')); return j({ data: R.slice(0, 3000), toplam: R.length }); }
  if (p === '/warehouses/stock' && req.method === 'PUT') { // { anahtar, depo, adet } ya da { anahtar, depo, fark } ya da { anahtar, dagilim:{ depoId: adet } }
    const a = temiz(v.anahtar, 200); if (!a) return j({ hata: 'Ürün seçin.' }, 422); const [s0] = a.split('|'); if (!urunDisa(s0, BASE, K)) return j({ hata: 'Ürün bulunamadı.' }, 404);
    const dag = v.dagilim && typeof v.dagilim === 'object' ? v.dagilim : { [v.depo]: v.adet !== undefined ? v.adet : null }; D[a] = D[a] || {};
    for (const [dep, n0] of Object.entries(dag)) { if (!L.some((d) => d.id === dep)) return j({ hata: 'Depo bulunamadı.' }, 422); const once = +D[a][dep] || 0;
      const sonra = n0 === null || n0 === undefined ? Math.max(0, once + (parseInt(v.fark, 10) || 0)) : tam(n0); if (sonra === once) continue; D[a][dep] = sonra;
      hareketEkle(H, { anahtar: a, depo: dep, fark: sonra - once, sonra, tur: 'duzeltme', not: temiz(v.not, 200) || null, kim }); }
    await kaydet(); await senkron(env, BASE, L, D, [a]); return j({ data: { anahtar: a, depolar: D[a], satis: satisToplam(D, a, L) } }); }
  if (p === '/warehouses/moves' && req.method === 'GET') { const u = new URL(req.url), an = u.searchParams.get('anahtar'), dep = u.searchParams.get('depo'), ref = u.searchParams.get('ref');
    const R = H.filter((x) => (!an || x.anahtar === an || x.anahtar.split('|')[0] === an) && (!dep || x.depo === dep) && (!ref || x.ref === ref)).slice(0, 500).map((x) => ({ ...x, ad: ad(x.anahtar), depo_ad: (L.find((d) => d.id === x.depo) || {}).ad || x.depo }));
    return j({ data: R }); }
  let m = p.match(/^\/warehouses\/([\w-]{2,30})$/);
  if (m) { const d = L.find((x) => x.id === m[1]); if (!d) return j({ hata: 'Depo bulunamadı.' }, 404);
    if (req.method === 'GET') { const U = Object.entries(D).filter(([, M]) => (+M[d.id] || 0) !== 0).map(([a, M]) => ({ anahtar: a, ad: ad(a), adet: +M[d.id] || 0, fiyat: fiyat(a) })).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
      return j({ data: { ...d, tur_ad: TURLER[d.tur] || d.tur, ...ozet(d), urunler: U, hareketler: H.filter((x) => x.depo === d.id).slice(0, 100).map((x) => ({ ...x, ad: ad(x.anahtar) })) } }); }
    if (req.method === 'PUT') { const r = depoAl(v, d); if (r.hata) return j({ hata: r.hata }, 422); if (r.d.kod && L.some((x) => x !== d && x.kod === r.d.kod)) return j({ hata: 'Bu depo kodu kullanılıyor.' }, 422);
      const yeni = { ...d, ...r.d }; if (!L.some((x) => x !== d && x.aktif !== false && x.satis !== false) && (yeni.aktif === false || yeni.satis === false)) return j({ hata: 'En az bir depo satışa açık ve aktif olmalı.' }, 422);
      const satisDegisti = (d.satis !== false && d.aktif !== false) !== (yeni.satis !== false && yeni.aktif !== false); Object.assign(d, yeni); await depoKaydet();
      if (satisDegisti) await senkron(env, BASE, L, D, Object.keys(D)); return j({ data: d }); }
    if (req.method === 'DELETE') { if (L.length <= 1) return j({ hata: 'En az bir depo kalmalı.' }, 422); const o = ozet(d); if (o.adet > 0) return j({ hata: `Bu depoda ${o.adet} adet ürün var; önce transferle başka depoya taşıyın.` }, 422);
      const T = (await env.SIPARIS.get('transferler', 'json')) || []; if (T.some((t) => t.durum === 'yolda' && (t.kaynak === d.id || t.hedef === d.id))) return j({ hata: 'Bu depoya bağlı yoldaki transfer var.' }, 422);
      if (!L.some((x) => x !== d && x.aktif !== false && x.satis !== false)) return j({ hata: 'En az bir depo satışa açık ve aktif olmalı.' }, 422);
      L.splice(L.indexOf(d), 1); for (const M of Object.values(D)) delete M[d.id]; await depoKaydet(); await kaydet(); return j({ data: { silindi: d.id } }); }
    return j({ hata: 'yöntem' }, 405); }

  // ---- Transferler
  const T = (await env.SIPARIS.get('transferler', 'json')) || [], tKaydet = () => env.SIPARIS.put('transferler', JSON.stringify(T.slice(-TMAX)));
  const disa = (t) => ({ ...t, durum_ad: durumAd[t.durum] || t.durum, kaynak_ad: (L.find((d) => d.id === t.kaynak) || {}).ad || t.kaynak, hedef_ad: (L.find((d) => d.id === t.hedef) || {}).ad || t.hedef, adet: t.kalemler.reduce((s, x) => s + x.adet, 0) });
  if (p === '/transfers' && req.method === 'GET') { const u = new URL(req.url), du = u.searchParams.get('durum'), dep = u.searchParams.get('depo');
    return j({ data: T.slice().reverse().filter((t) => (!du || t.durum === du) && (!dep || t.kaynak === dep || t.hedef === dep)).map(({ gecmis, ...t }) => disa({ ...t, gecmis: [] })) }); }
  if (p === '/transfers' && req.method === 'POST') { const r = transferAl(v, L, D); if (r.hata) return j({ hata: r.hata }, 422);
    const t = { ...r.t, id: kimlik('t'), no: 'TR-' + String(T.reduce((mx, x) => Math.max(mx, parseInt(String(x.no).slice(3), 10) || 0), 1000) + 1), durum: 'taslak', olustur: simdi, guncelleme: simdi, gecmis: [{ t: simdi, m: 'Transfer oluşturuldu', k: kim }] };
    t.kalemler.forEach((x) => { if (!x.ad) x.ad = ad(x.anahtar); });
    if (v.gonder || v.anlik) { const y = yetersiz(t, D, L); if (y) return j({ hata: y }, 422); cikar(t, D, H, kim); t.durum = 'yolda'; t.gecmis.push({ t: simdi, m: 'Gönderildi: kaynak depodan düşüldü', k: kim });
      if (v.anlik) { gir(t, D, H, kim); t.kalemler.forEach((x) => { x.teslim = x.adet; }); t.durum = 'teslim'; t.gecmis.push({ t: simdi, m: 'Anlık transfer: hedef depoya eklendi', k: kim }); }
      await kaydet(); await senkron(env, BASE, L, D, t.kalemler.map((x) => x.anahtar)); }
    T.push(t); await tKaydet(); return j({ data: disa(t) }, 201); }
  m = p.match(/^\/transfers\/([\w-]{2,30})$/);
  if (m) { const t = T.find((x) => x.id === m[1] || x.no === m[1]); if (!t) return j({ hata: 'Transfer bulunamadı.' }, 404);
    if (req.method === 'GET') return j({ data: disa(t) });
    if (req.method === 'DELETE') { if (t.durum !== 'taslak') return j({ hata: 'Yalnız taslak transfer silinebilir; yoldakini iptal edin.' }, 422); T.splice(T.indexOf(t), 1); await tKaydet(); return j({ data: { silindi: t.id } }); }
    if (req.method !== 'PUT' && req.method !== 'PATCH') return j({ hata: 'yöntem' }, 405);
    const islem = v.islem || 'duzenle', log = (x) => { t.gecmis.push({ t: simdi, m: x, k: kim }); t.guncelleme = simdi; };
    if (islem === 'duzenle') { if (t.durum !== 'taslak') return j({ hata: 'Gönderilen transfer düzenlenemez.' }, 422); const r = transferAl({ ...t, ...v }, L, D, t); if (r.hata) return j({ hata: r.hata }, 422); Object.assign(t, r.t); t.kalemler.forEach((x) => { if (!x.ad) x.ad = ad(x.anahtar); }); log('Düzenlendi'); }
    else if (islem === 'gonder') { if (t.durum !== 'taslak') return j({ hata: 'Bu transfer zaten gönderildi.' }, 422); const y = yetersiz(t, D, L); if (y) return j({ hata: y }, 422); cikar(t, D, H, kim); t.durum = 'yolda'; log('Gönderildi: kaynak depodan düşüldü'); await kaydet(); await senkron(env, BASE, L, D, t.kalemler.map((x) => x.anahtar)); }
    else if (islem === 'teslim') { if (t.durum !== 'yolda') return j({ hata: 'Yalnız yoldaki transfer teslim alınabilir.' }, 422);
      const G = new Map((Array.isArray(v.kalemler) ? v.kalemler : []).map((x) => [x.anahtar, x])); let kismi = false;
      for (const x of t.kalemler) { const g = G.get(x.anahtar); x.teslim = g ? Math.min(x.adet, tam(g.teslim)) : x.adet; x.eksik = x.adet - x.teslim; x.not = g ? temiz(g.not, 200) : ''; if (x.eksik) kismi = true; }
      gir(t, D, H, kim, (x) => x.teslim);
      if (kismi && v.eksik_geri) { for (const x of t.kalemler) if (x.eksik) { D[x.anahtar][t.kaynak] = (+D[x.anahtar][t.kaynak] || 0) + x.eksik; hareketEkle(H, { anahtar: x.anahtar, depo: t.kaynak, fark: x.eksik, sonra: D[x.anahtar][t.kaynak], tur: 'transfer_iade', ref: t.no, kim }); } }
      t.durum = kismi ? 'kismi' : 'teslim';
      log(kismi ? 'Kısmi teslim alındı: ' + t.kalemler.filter((x) => x.eksik).map((x) => `${x.ad}: ${x.eksik} eksik${x.not ? ' (' + x.not + ')' : ''}`).join(', ') + (v.eksik_geri ? ' · eksikler kaynak depoya geri eklendi' : ' · eksikler stoktan düşülmüş olarak kaldı') : 'Teslim alındı: tüm adetler hedef depoya eklendi');
      await kaydet(); await senkron(env, BASE, L, D, t.kalemler.map((x) => x.anahtar)); }
    else if (islem === 'iptal') { if (!['taslak', 'yolda'].includes(t.durum)) return j({ hata: 'Teslim alınan transfer iptal edilemez; ters yönde yeni transfer açın.' }, 422);
      if (t.durum === 'yolda') { for (const x of t.kalemler) { D[x.anahtar] = D[x.anahtar] || {}; D[x.anahtar][t.kaynak] = (+D[x.anahtar][t.kaynak] || 0) + x.adet; hareketEkle(H, { anahtar: x.anahtar, depo: t.kaynak, fark: x.adet, sonra: D[x.anahtar][t.kaynak], tur: 'transfer_iptal', ref: t.no, kim }); } await kaydet(); await senkron(env, BASE, L, D, t.kalemler.map((x) => x.anahtar)); }
      t.durum = 'iptal'; log('İptal edildi' + (v.neden ? ': ' + temiz(v.neden, 200) : '')); }
    else return j({ hata: 'Geçersiz işlem.' }, 422);
    await tKaydet(); return j({ data: disa(t) }); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
