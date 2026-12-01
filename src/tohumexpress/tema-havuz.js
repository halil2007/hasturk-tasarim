// Tema havuzu (Ayarlar › Temalar): tüm sitelerde aynı tema listesi, aktif tema seçimi, tema → uygulama bağımlılığı.
// KV: "site-tema" = aktif tema kimliği (yoksa sitenin kendi teması; site BİREBİR bugünkü gibi),
//     "site-tema-log" = son 20 tema değişikliği { t, onceki, yeni, apps: { key: önceki "app:<key>" belgesi | null }, acilan: [key] }.
// Şablon setleri: sitenin kendi sayfaları F["/tohumexpress-*.html"]; havuz temaları F["/~<id>/tohumexpress-*.html"]
// (scripts/matbaa-sablon.py üretir, yayın betikleri pakete ekler). Tema düzen verisi tema.js'te tema başına ayrı anahtarlarda:
// kendi tema → "tema:<sayfa>" (eski anahtarlar), havuz teması → "tema:<id>:<sayfa>".
import { tanimlar } from './uygulama-ek.js';

export const HAVUZ = [
  // 'Tohum' + ' Express': pompa yayın betiği bu metni kendi adıyla değiştirdiği için parçalı yazılır
  { id: 'tohum', ad: 'Tohum' + ' Express', etiket: 'Tarım ve bahçe', aciklama: 'Tohum, fide, toprak ve bahçe ürünleri için: ekim takvimi, mevsime göre sıralama, ekim bilgisi kutuları ve rehber odaklı ürün sayfaları.',
    renkler: ['#1d6b34', '#0a2e16', '#f08a00', '#f5f7f4'], onizleme: 'https://tohum' + 'express.com/', gerekli: [], onerilen: [] },
  { id: 'pompa', ad: 'İlaçlama Pompası', etiket: 'Ekipman ve yedek parça', aciklama: 'Teknik ürün satan mağazalar için: sade kategori yapısı, kapasite ve kullanım bilgisi öne çıkan ürün kartları, seçim rehberi.',
    renkler: ['#0b4a9a', '#062a58', '#1f8a3a', '#f4f7fb'], onizleme: 'https://ilaclamapompasi.com.tr/', gerekli: [], onerilen: [] },
  { id: 'matbaa', ad: 'Matbaa ve Promosyon', etiket: 'Baskı, reklam, promosyon', yeni: true,
    aciklama: 'Online matbaa ve promosyon firmaları için: ürün grubu ve sektöre göre gezinme, kesim saati ve kargo günü şeridi, malzeme ve dosya hazırlama rehberi, teklif iste. Baskı seçenekleri (ebat, kâğıt, yüzey, adet, süre) Baskı ve Promosyon Stüdyosu uygulamasıyla çalışır.',
    renkler: ['#1F6FEB', '#16202E', '#FF6B4A', '#FBFAF7'], gerekli: ['baski'], onerilen: ['soru', 'bayi', 'adet', 'kur'] },
];
const TEMA = (id) => HAVUZ.find((t) => t.id === id);
export const yerelTema = (F) => (F && F['/tohumexpress-foto/ip-logo.webp'] ? 'pompa' : 'tohum');
const paketli = (F, id) => !!(F && F['/~' + id + '/tohumexpress-ana-sayfa.html']);

let C = null, CT = 0;
export async function aktifTema(env, taze) {
  if (!taze && C !== null && Date.now() - CT < 30e3) return C || null;
  let v = null; try { v = env && env.SIPARIS ? await env.SIPARIS.get('site-tema') : null; } catch (e) {}
  C = v && TEMA(v) ? v : ''; CT = Date.now(); return C || null;
}

// İstek için tema: ?tema-onizle=<id> (yalnız panel oturumu) havuz temasını önizler; ?tema-onizle=1 aktif temanın taslağını.
// Dönüş: { id, ns (kendi tema ise null), onizle (taslak katmanı), f (sayfa dosyası; kendi temada null → F[p]) }
export async function havuzSec(env, url, p, F, opt = {}) {
  const yerel = opt.yerel || yerelTema(F), q = url.searchParams.get('tema-onizle');
  let id = (await aktifTema(env)) || yerel, onizle = false;
  if (q !== null && opt.oturum && (await opt.oturum())) { onizle = true; if (q !== '1' && TEMA(q) && (q === yerel || paketli(F, q))) id = q; }
  if (id !== yerel && !paketli(F, id)) id = yerel; // bu sitenin paketinde yoksa (ör. Tohum↔Pompa henüz) kendi teması
  const ns = id === yerel ? null : id;
  return { id, ns, onizle, f: ns ? F['/~' + ns + p] || null : null };
}
// Düzenleyici API'si (/theme) hangi temanın düzen verisini düzenliyor: ?tema=<id> ya da aktif tema
export async function havuzNs(env, req, F) {
  const yerel = yerelTema(F), q = new URL(req.url).searchParams.get('tema');
  const id = q && TEMA(q) && (q === yerel || paketli(F, q)) ? q : (await aktifTema(env)) || yerel;
  return id === yerel || !paketli(F, id) ? null : id;
}

// Havuz teması sayfalarında marka ve alan adı yer tutucuları (yayın anında yazılmaz; her sitede o sitenin bilgisi)
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export function markaDoldur(h, url, m = {}) {
  h = h.split('matbaa-alan.invalid').join(url.host);
  const ad = String(m.ad || m.magaza_adi || '').trim().slice(0, 60);
  if (ad) h = h.split('Firma Adı').join(esc(ad));
  if (m.logo && /^(https:\/\/|\/)[^\s"'<>]+$/.test(m.logo)) h = h.replace(/<span class="mtLogo"><b data-marka>[^<]*<\/b><i>LOGO<\/i><\/span>/g, `<img src="${esc(m.logo)}" alt="${esc(ad || 'Logo')}" style="height:100%;width:auto;max-width:220px;object-fit:contain">`);
  return h;
}

// ---------- panel API: /themes (yetki: ana — yetki-api'de eşleşme yoksa varsayılan zaten 'ana') ----------
const appDurum = async (env, k) => { try { return (await env.SIPARIS.get('app:' + k, 'json')) || null; } catch (e) { return null; } };
const appAd = (k) => { const t = tanimlar().find((x) => x.key === k); return t ? t.ad : k; };
const appAcik = (d) => !!(d && !d.kaldirildi && (d.aktif || (d.aktif === undefined && d.kurulu)));

export async function havuzApi(req, env, p, j, opt = {}) {
  if (!/^\/themes(\/|$)/.test(p)) return null;
  const F = opt.F || {}, yerel = yerelTema(F);
  const durum = (t) => t.id === yerel || paketli(F, t.id) ? 'secilebilir' : 'yakinda';
  const log = async () => (await env.SIPARIS.get('site-tema-log', 'json')) || [];
  const gov = async () => { try { return await req.json(); } catch (e) { return {}; } };
  if (p === '/themes' && req.method === 'GET') {
    const aktif = (await aktifTema(env, true)) || yerel, L = await log();
    const temalar = await Promise.all(HAVUZ.map(async (t) => ({ ...t, durum: durum(t), aktif: t.id === aktif, yerel: t.id === yerel,
      gerekli: await Promise.all(t.gerekli.map(async (k) => ({ key: k, ad: appAd(k), acik: appAcik(await appDurum(env, k)) }))),
      onerilen: await Promise.all(t.onerilen.map(async (k) => ({ key: k, ad: appAd(k), acik: appAcik(await appDurum(env, k)) }))) })));
    return j({ data: { aktif, yerel, temalar, gecmis: L.slice(0, 10).map((x) => ({ t: x.t, onceki: x.onceki, yeni: x.yeni, acilan: x.acilan || [] })) } });
  }
  if (p === '/themes/activate' && req.method === 'POST') {
    const b = await gov(), t = TEMA(b.id); if (!t) return j({ hata: 'Tema bulunamadı.' }, 404);
    if (durum(t) !== 'secilebilir') return j({ hata: 'Bu tema bu sitede henüz etkinleştirilemiyor.' }, 409);
    const onceki = (await aktifTema(env, true)) || yerel; if (onceki === t.id) return j({ data: { aktif: t.id, acilan: [] } });
    const ac = [...new Set([...t.gerekli, ...(Array.isArray(b.onerilen) ? b.onerilen.filter((k) => t.onerilen.includes(k)) : [])])], apps = {}, acilan = [];
    for (const k of ac) { const d = await appDurum(env, k); if (appAcik(d)) continue; apps[k] = d; // kullanıcı ayarları korunur; yalnız kurulum/aktiflik
      await env.SIPARIS.put('app:' + k, JSON.stringify({ ...(d || {}), kurulu: (d && d.kurulu) || new Date().toISOString(), aktif: true, kaldirildi: false })); acilan.push(k); }
    if (t.id === yerel) await env.SIPARIS.delete('site-tema'); else await env.SIPARIS.put('site-tema', t.id);
    const L = await log(); L.unshift({ t: new Date().toISOString(), onceki, yeni: t.id, apps, acilan }); await env.SIPARIS.put('site-tema-log', JSON.stringify(L.slice(0, 20)));
    C = null;
    // önceki temanın açtığı ve yeni temanın gerektirmediği uygulamalar kapatılmaz; kullanıcıya sorulur
    const eskiAcilan = [...new Set(L.slice(1).filter((x) => x.yeni === onceki).flatMap((x) => x.acilan || []))].filter((k) => !ac.includes(k) && !t.gerekli.includes(k));
    const sor = []; for (const k of eskiAcilan) if (appAcik(await appDurum(env, k))) sor.push({ key: k, ad: appAd(k) });
    return j({ data: { aktif: t.id, acilan: acilan.map((k) => ({ key: k, ad: appAd(k) })), sor } });
  }
  if (p === '/themes/rollback' && req.method === 'POST') { // son değişikliği geri al: önceki tema + (istenirse) uygulamaların önceki durumu
    const b = await gov(), L = await log(), x = L[0]; if (!x) return j({ hata: 'Geri alınacak tema değişikliği yok.' }, 404);
    if (x.onceki === yerel) await env.SIPARIS.delete('site-tema'); else await env.SIPARIS.put('site-tema', x.onceki);
    const geri = [];
    if (b.uygulamalar) for (const [k, d] of Object.entries(x.apps || {})) { if (d) await env.SIPARIS.put('app:' + k, JSON.stringify(d)); else await env.SIPARIS.delete('app:' + k); geri.push({ key: k, ad: appAd(k) }); }
    L.shift(); await env.SIPARIS.put('site-tema-log', JSON.stringify(L)); C = null;
    return j({ data: { aktif: x.onceki, geri } });
  }
  if (p === '/themes/apps-close' && req.method === 'POST') { // tema değişince sorulan uygulamaları kapat (kullanıcı onayıyla)
    const b = await gov(), K = (Array.isArray(b.keys) ? b.keys : []).filter((k) => /^[a-z]{2,20}$/.test(k)).slice(0, 10), aktif = TEMA((await aktifTema(env, true)) || yerel), kapandi = [];
    for (const k of K) { if (aktif && aktif.gerekli.includes(k)) continue; const d = await appDurum(env, k); if (!d) continue; await env.SIPARIS.put('app:' + k, JSON.stringify({ ...d, aktif: false })); kapandi.push(k); }
    return j({ data: { kapandi } });
  }
  return j({ hata: 'bilinmeyen tema işlemi' }, 404);
}
