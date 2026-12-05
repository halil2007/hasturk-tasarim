// Ürün kişiselleştirmeleri: müşterinin ürünü sipariş anında şekillendirmesi (seçim, yazı, tarih, renk, evet/hayır).
// KV "kisisel-setler" [{ id, ad (yalnız panel), aciklama, secenekler: [{ id, tur, baslik, aciklama, zorunlu, degerler:[{ ad, fiyat }], fiyat (evet/hayır için),
//    min, max (çoklu seçim), uzunluk (yazı/paragraf), kosul: { secenek, deger } (bağlı seçenek seçilince görünür) }], enAz }]
// enAz (isteğe bağlı): en az kaç "evet" kutucuğu seçilmeli (ör. kendi toprak karışımında en az bir bileşen); verilirse ürün
// kişiselleştirmesiz sepete eklenemez ve ödemede de reddedilir.
// Türler: evet (kutucuk), secim (listeden tek), coklu (listeden birden çok), renk (renk kutuları), tarih, yazi (kısa metin), paragraf (uzun metin)
// Ürüne atama: katalog K[slug].kisisel = set kimliği. Sepette satır anahtarı "slug|seçenek~iz"; seçimler ödemede "kisisel" alanıyla gelir;
// fiyat ve doğrulama her zaman sunucuda yapılır.
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u0008\u000b-\u001f<>]/g, '').trim().slice(0, n);
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
export const TURLER = { evet: 'Evet / Hayır', secim: 'Seçim (tek)', coklu: 'Seçim (çoklu)', renk: 'Renk seçimi', tarih: 'Tarih seçimi', yazi: 'Yazı', paragraf: 'Paragraf' };
export async function kisiselSetler(env) { return ((await env.SIPARIS.get('kisisel-setler', 'json')) || []).filter((x) => x && x.id); }

function setAl(v, eski) {
  const s = { ...(eski || {}) };
  if (v.ad != null) s.ad = temiz(v.ad, 100); if (v.aciklama != null) s.aciklama = temiz(v.aciklama, 300);
  if (v.enAz !== undefined) { const n = Math.max(0, Math.min(60, parseInt(v.enAz, 10) || 0)); if (n) s.enAz = n; else delete s.enAz; }
  if (Array.isArray(v.secenekler)) s.secenekler = v.secenekler.slice(0, 60).map((x) => ({
    id: String(x.id || '').replace(/[^\w-]/g, '').slice(0, 20) || 'O' + Math.random().toString(36).slice(2, 9),
    tur: TURLER[x.tur] ? x.tur : 'secim', baslik: temiz(x.baslik, 120), aciklama: temiz(x.aciklama, 300), zorunlu: !!x.zorunlu,
    degerler: (Array.isArray(x.degerler) ? x.degerler : []).slice(0, 80).map((d) => ({ ad: temiz(d.ad, 80), fiyat: Math.max(0, yuv(String(d.fiyat ?? 0).replace(',', '.'))), renk: /^#[0-9a-f]{6}$/i.test(d.renk || '') ? d.renk : undefined })).filter((d) => d.ad),
    fiyat: Math.max(0, yuv(String(x.fiyat ?? 0).replace(',', '.'))), min: Math.max(0, parseInt(x.min, 10) || 0), max: Math.max(0, parseInt(x.max, 10) || 0), uzunluk: Math.max(0, Math.min(2000, parseInt(x.uzunluk, 10) || 0)),
    kosul: x.kosul && x.kosul.secenek ? { secenek: String(x.kosul.secenek).replace(/[^\w-]/g, '').slice(0, 20), deger: temiz(x.kosul.deger, 80) } : null,
  })).filter((x) => x.baslik);
  if (!s.ad) return { hata: 'Set adını yazın.' };
  if (!s.secenekler || !s.secenekler.length) return { hata: 'En az bir seçenek ekleyin.' };
  for (const x of s.secenekler) {
    if (['secim', 'coklu', 'renk'].includes(x.tur) && !x.degerler.length) return { hata: `“${x.baslik}”: en az bir değer ekleyin.` };
    if (x.kosul && !s.secenekler.some((y) => y.id === x.kosul.secenek && y.id !== x.id)) x.kosul = null;
  }
  return { s };
}
// Sitede gösterilecek tanım (iç ad yok)
export const setDisa = (s) => s ? { id: s.id, aciklama: s.aciklama || '', enAz: s.enAz || undefined, secenekler: s.secenekler.map((x) => ({ id: x.id, tur: x.tur, baslik: x.baslik, aciklama: x.aciklama, zorunlu: x.zorunlu, degerler: x.degerler, fiyat: x.fiyat, min: x.min, max: x.max, uzunluk: x.uzunluk, kosul: x.kosul })) } : null;

// Seçim doğrulama ve ek fiyat: secim = { secenekId: değer | [değerler] | true }
export function kisiselHesapla(set, secim) {
  if (!set) return { hata: 'Kişiselleştirme bulunamadı.' };
  secim = secim && typeof secim === 'object' ? secim : {};
  const gorunur = (x) => { if (!x.kosul) return true; const k = secim[x.kosul.secenek]; if (k == null || k === false || k === '' || (Array.isArray(k) && !k.length)) return false; if (!x.kosul.deger) return true; return Array.isArray(k) ? k.includes(x.kosul.deger) : String(k) === x.kosul.deger; };
  let ek = 0, evet = 0; const satir = [], acik = {}, bekleyen = {};
  for (const x of set.secenekler) {
    let d = secim[x.id]; if (!gorunur(x)) continue;
    const bos = d == null || d === '' || d === false || (Array.isArray(d) && !d.length);
    if (bos) { if (x.zorunlu) return { hata: `“${x.baslik}” alanını doldurun.` }; continue; }
    // Kutucuğa bağlı tek seçim (ör. bileşen → litre): siparişte tek satır "Bileşen: 10 Litre" (kutucuğun satırı ayrıca yazılmaz)
    const bagli = (o) => set.secenekler.find((y) => (y.tur === 'secim' || y.tur === 'renk') && y.kosul && y.kosul.secenek === o.id && !y.kosul.deger);
    if (x.tur === 'evet') { ek += x.fiyat; const c = bagli(x); if (c && secim[c.id] != null && secim[c.id] !== '') { evet++; acik[c.id] = x; if (x.fiyat) bekleyen[c.id] = x.fiyat; continue; } evet++; satir.push({ baslik: x.baslik, deger: 'Evet', fiyat: x.fiyat }); continue; }
    if (x.tur === 'secim' || x.tur === 'renk') { const v = x.degerler.find((y) => y.ad === String(d)); if (!v) return { hata: `“${x.baslik}” için geçersiz seçim.` }; ek += v.fiyat; satir.push(acik[x.id] ? { baslik: acik[x.id].baslik, deger: v.ad, fiyat: yuv(v.fiyat + (bekleyen[x.id] || 0)) } : { baslik: x.baslik, deger: v.ad, fiyat: v.fiyat }); continue; }
    if (x.tur === 'coklu') { const L = (Array.isArray(d) ? d : [d]).map(String); const V = L.map((a) => x.degerler.find((y) => y.ad === a)); if (V.some((y) => !y)) return { hata: `“${x.baslik}” için geçersiz seçim.` };
      if (x.min && V.length < x.min) return { hata: `“${x.baslik}”: en az ${x.min} seçim yapın.` }; if (x.max && V.length > x.max) return { hata: `“${x.baslik}”: en çok ${x.max} seçim yapabilirsiniz.` };
      const f = V.reduce((t, y) => t + y.fiyat, 0); ek += f; satir.push({ baslik: x.baslik, deger: V.map((y) => y.ad).join(', '), fiyat: f }); continue; }
    if (x.tur === 'tarih') { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d))) return { hata: `“${x.baslik}”: geçerli bir tarih seçin.` }; satir.push({ baslik: x.baslik, deger: String(d).split('-').reverse().join('.'), fiyat: 0 }); continue; }
    const t = temiz(d, x.uzunluk || (x.tur === 'paragraf' ? 1000 : 200)); if (!t) { if (x.zorunlu) return { hata: `“${x.baslik}” alanını doldurun.` }; continue; }
    satir.push({ baslik: x.baslik, deger: t, fiyat: 0 });
  }
  if (set.enAz && evet < set.enAz) return { hata: set.enAz > 1 ? `En az ${set.enAz} seçim yapın.` : 'En az bir seçim yapın.' };
  return { ek: yuv(ek), satir, ozet: satir.map((y) => y.baslik + ': ' + y.deger).join('; ').slice(0, 400) };
}

export async function kisiselApi(req, env, p, j, BASE, K, katalogYaz) {
  if (!/^\/personalizations(\/|$)/.test(p)) return null;
  let v = {}; if (['POST', 'PATCH'].includes(req.method)) { const t = await req.text(); if (t) { try { v = JSON.parse(t); } catch (e) { return j({ hata: 'biçim' }, 400); } } }
  const L = await kisiselSetler(env), kul = (id) => Object.keys(K).filter((s) => K[s] && K[s].kisisel === id);
  if (p === '/personalizations' && req.method === 'GET') return j({ data: L.map((s) => ({ ...s, urunler: kul(s.id) })), turler: TURLER });
  if (p === '/personalizations' && req.method === 'POST') { const r = setAl(v); if (r.hata) return j({ hata: r.hata }, 422); r.s.id = 'K' + Date.now().toString(36).toUpperCase(); r.s.olusturma = new Date().toISOString(); L.push(r.s); await env.SIPARIS.put('kisisel-setler', JSON.stringify(L.slice(-100))); return j({ data: { ...r.s, urunler: [] } }, 201); }
  const m = p.match(/^\/personalizations\/([\w-]{2,30})(\/products)?$/); if (!m) return j({ hata: 'uç nokta bulunamadı' }, 404);
  const i = L.findIndex((s) => s.id === m[1]); if (i < 0) return j({ hata: 'Kişiselleştirme bulunamadı.' }, 404);
  if (m[2] && req.method === 'PUT' || m[2] && req.method === 'POST') { // ürün ataması: { products: [slug…] } (tam liste)
    const t = await req.text(); let b = {}; try { b = JSON.parse(t || '{}'); } catch (e) {} const yeni = new Set((Array.isArray(b.products) ? b.products : []).map(String));
    for (const s of Object.keys(K)) if (K[s] && K[s].kisisel === m[1] && !yeni.has(s)) delete K[s].kisisel;
    for (const s of yeni) { if (!Object.hasOwn(BASE.urun, s) && !(K[s] && K[s].yeni)) continue; (K[s] = K[s] || {}).kisisel = m[1]; K[s].guncelleme = new Date().toISOString(); }
    await katalogYaz(env, K); return j({ data: { urunler: kul(m[1]) } }); }
  if (req.method === 'GET') return j({ data: { ...L[i], urunler: kul(L[i].id) } });
  if (req.method === 'PATCH') { const r = setAl(v, L[i]); if (r.hata) return j({ hata: r.hata }, 422); L[i] = r.s; L[i].guncelleme = new Date().toISOString(); await env.SIPARIS.put('kisisel-setler', JSON.stringify(L)); return j({ data: { ...r.s, urunler: kul(r.s.id) } }); }
  if (req.method === 'DELETE') { for (const s of kul(L[i].id)) delete K[s].kisisel; await katalogYaz(env, K); L.splice(i, 1); await env.SIPARIS.put('kisisel-setler', JSON.stringify(L)); return j({ data: { silindi: m[1] } }); }
  return j({ hata: 'yöntem' }, 405);
}
