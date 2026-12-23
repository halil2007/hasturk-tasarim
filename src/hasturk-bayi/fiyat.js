// Bayi fiyat ve adet kuralları (saf işlevler; sunucu ve testler kullanır).
//
// Ürün:    { id, ad, slug, marka, kategori, kdv, aktif, varyantlar:[{ sku, ad, liste, stok, aktif }],
//            kural:{ koli, sadece_koli, min, adim, kademe:[{ min, iskonto }] } }
//          liste: liste fiyatı, KDV DAHİL (ikas fiyatı içe aktarılır, panelden değiştirilebilir).
// Bayi:    { iskonto, kategori_iskonto:{ <üst kategori>: % }, marka_iskonto:{ <marka>: % }, ozel_fiyat:{ <sku>: KDV dahil net birim } }
//
// Birim fiyat sırası: bayiye özel net fiyat (varsa, başka indirim uygulanmaz) > liste × (1 − bayi iskontosu) × (1 − kademe iskontosu).
// Bayi iskontosu (en özel olan kazanır): bayinin kategori oranı > grubun kategori oranı > bayinin marka oranı > grubun marka oranı
//   > kategorinin varsayılan oranı (herkese) > bayinin genel oranı > grubun genel oranı. etkinBayi bunları birleştirir.
// Alış fiyatı (v.alis, tedarikçi) bayiye hiçbir yanıtta gitmez.
// Kademe: satırdaki adede göre en yüksek eşik (ör. 10+ adet %3, 50+ adet %5); bayi iskontosunun üstüne uygulanır.

export const yuv = (n) => Math.round((+n || 0) * 100) / 100;
const oran = (x) => Math.min(100, Math.max(0, +x || 0));

export function kuralAl(u) {
  const k = (u && u.kural) || {};
  const koli = Math.max(0, Math.floor(+k.koli || 0));
  const kademe = (Array.isArray(k.kademe) ? k.kademe : []).map((x) => ({ min: Math.max(1, Math.floor(+x.min || 0)), iskonto: oran(x.iskonto) }))
    .filter((x) => x.min > 1 && x.iskonto > 0).sort((a, b) => a.min - b.min);
  const sadece = !!k.sadece_koli && koli > 1;
  const adim = sadece ? koli : Math.max(1, Math.floor(+k.adim || 1));
  let min = Math.max(1, Math.floor(+k.min || 1));
  if (sadece) min = Math.max(koli, Math.ceil(min / koli) * koli);
  return { koli, sadece_koli: sadece, min, adim, kademe };
}

// Adedin kurala uygunluğu: uygun değilse kullanıcıya gösterilecek açıklama
export function adetHatasi(kural, adet) {
  adet = Math.floor(+adet || 0);
  if (adet < 1) return 'Adet en az 1 olmalı.';
  if (adet < kural.min) return `Bu üründe en az ${kural.min} adet sipariş verilir.`;
  if (kural.sadece_koli && adet % kural.koli) return `Bu ürün koli ile satılır (1 koli = ${kural.koli} adet); adet ${kural.koli}'nin katı olmalı.`;
  if (!kural.sadece_koli && kural.adim > 1 && (adet - kural.min) % kural.adim) return `Bu ürün ${kural.adim}'şer adet artar (${kural.min}, ${kural.min + kural.adim}, ${kural.min + 2 * kural.adim}…).`;
  return null;
}
// Girilen adedi kurala uyan en yakın üst değere çeker
export function adetDuzelt(kural, adet) {
  adet = Math.max(kural.min, Math.floor(+adet || 0));
  if (kural.sadece_koli) return Math.ceil(adet / kural.koli) * kural.koli;
  if (kural.adim > 1) return kural.min + Math.ceil((adet - kural.min) / kural.adim) * kural.adim;
  return adet;
}

export const kademeOrani = (kural, adet) => { let r = 0; for (const k of kural.kademe) if (adet >= k.min) r = k.iskonto; return r; };
export const sonrakiKademe = (kural, adet) => kural.kademe.find((k) => k.min > adet) || null;
const deger = (o, k) => (o && k != null && o[k] != null && o[k] !== '' ? +o[k] : null);
// Uygulanan bayi iskontosu ve kaynağı: 'kategori' | 'marka' | 'kategori_varsayilan' | 'genel'
export function bayiIskonto(bayi, u) {
  const kat = (u && u.kategori) || 'Diğer', b = bayi || {};
  let r = deger(b.kategori_iskonto, kat); if (r != null) return { oran: oran(r), kaynak: 'kategori' };
  r = deger(b.marka_iskonto, u && u.marka); if (r != null) return { oran: oran(r), kaynak: 'marka' };
  r = deger(b.kat_varsayilan, kat); if (r != null) return { oran: oran(r), kaynak: 'kategori_varsayilan' };
  return { oran: oran(b.iskonto), kaynak: 'genel' };
}
export const bayiOrani = (bayi, u) => bayiIskonto(bayi, u).oran;

// Tek birim: KDV dahil ve hariç net fiyat, uygulanan oranlar
export function birim(u, v, bayi, adet = 1) {
  const kural = kuralAl(u), kdv = Math.max(0, +(u.kdv ?? 20)), liste = yuv(v.liste);
  const ozel = bayi && bayi.ozel_fiyat && +bayi.ozel_fiyat[v.sku] > 0 ? yuv(bayi.ozel_fiyat[v.sku]) : 0;
  const bi = ozel ? { oran: 0, kaynak: 'ozel' } : bayiIskonto(bayi, u), b = bi.oran, k = ozel ? 0 : kademeOrani(kural, adet);
  const net = ozel || yuv(liste * (1 - b / 100) * (1 - k / 100));
  return { liste, bayi_iskonto: b, iskonto_kaynak: bi.kaynak, kademe_iskonto: k, ozel: !!ozel, kdv, net, net_haric: yuv(net / (1 + kdv / 100)), liste_haric: yuv(liste / (1 + kdv / 100)) };
}

// Ürünün görsel listesi: gorseller (ikas "uuid/ad" ya da https adresi), yoksa tek img
export const gorselListe = (u) => (Array.isArray(u && u.gorseller) && u.gorseller.length ? u.gorseller : [u && u.img]).filter((x) => typeof x === 'string' && x);

// Bayi grubu (fiyat listesi) ile bayinin kendi koşullarının birleşimi: bayide yazılan değer gruptakini ezer.
// iskonto: bayide null/boş ise grubun oranı; marka oranları ve özel net fiyatlar birleşir (bayininki önce).
// kategoriler: [{ ad, iskonto }] üst kategori kaydı; iskonto tanımlıysa herkese varsayılan kategori oranıdır.
export function etkinBayi(b, grup, kategoriler = null) {
  if (!b) return b;
  const kv = {}; for (const k of kategoriler || []) if (k && k.iskonto != null && k.iskonto !== '') kv[k.ad] = oran(k.iskonto);
  if (!grup) return { ...b, iskonto: +b.iskonto || 0, kategori_iskonto: { ...(b.kategori_iskonto || {}) }, kat_varsayilan: kv };
  const bos = b.iskonto == null || b.iskonto === '';
  return { ...b, iskonto: bos ? +grup.iskonto || 0 : +b.iskonto || 0, kategori_iskonto: { ...(grup.kategori_iskonto || {}), ...(b.kategori_iskonto || {}) }, marka_iskonto: { ...(grup.marka_iskonto || {}), ...(b.marka_iskonto || {}) }, ozel_fiyat: { ...(grup.ozel_fiyat || {}), ...(b.ozel_fiyat || {}) }, kat_varsayilan: kv };
}
// Bayiye gösterilen özet oranlar: genel, kategori (bayi/grup oranı ya da kategorinin varsayılanı), marka
export function iskontoOzet(e, kategoriler = []) {
  const kategori = {}; for (const k of kategoriler) { if (k.gorunur === false) continue; const r = deger(e.kategori_iskonto, k.ad) ?? deger(e.kat_varsayilan, k.ad); if (r != null) kategori[k.ad] = oran(r); }
  const marka = {}; for (const [m, r] of Object.entries(e.marka_iskonto || {})) if (r !== '' && r != null) marka[m] = oran(r);
  return { genel: oran(e.iskonto), kategori, marka };
}

// Bayiye gösterilen ürün kartı: her seçenek için 1 adet fiyatı ve kademe tablosu
export function urunDisa(u, bayi) {
  const kural = kuralAl(u);
  return {
    id: u.id, ad: u.ad, slug: u.slug, marka: u.marka, kategori: u.kategori || 'Diğer', alt: u.alt || '', img: u.img || '', gorseller: gorselListe(u), aciklama: u.aciklama || '', kdv: +(u.kdv ?? 20),
    kural, varyantlar: (u.varyantlar || []).filter((v) => v.aktif !== false).map((v) => {
      const f = birim(u, v, bayi, kural.min);
      return { sku: v.sku, ad: v.ad || '', stok: v.stok == null ? null : +v.stok, ...f,
        kademeler: f.ozel ? [] : kural.kademe.map((k) => ({ min: k.min, iskonto: k.iskonto, net: birim(u, v, bayi, k.min).net })) };
    }),
  };
}

// Sepet: satırlar [{ sku, adet }] → fiyatlanmış satırlar, hatalar ve toplamlar (sunucu her siparişte yeniden hesaplar)
// teslimatTip: 'bayi' (bayiye kargo) | 'etiket' (bayinin etiketiyle) | 'musteri' (bizim kargomuzla son müşteriye).
// Dropship gönderimde normal kargo yerine ayrı satır "Müşteriye gönderim"/"Bayi etiketiyle gönderim" ücreti alınır.
export function sepetHesap(urunler, bayi, satirlar, ayar = {}, teslimatTip = 'bayi') {
  const bySku = new Map(); for (const u of urunler) if (u.aktif !== false) for (const v of u.varyantlar || []) if (v.aktif !== false) bySku.set(v.sku, { u, v });
  const kalemler = [], hatalar = []; let liste = 0, ara = 0, kdv = 0, toplam = 0;
  const birlesik = new Map(); for (const s of satirlar || []) { const sku = String(s.sku || '').trim(); if (!sku) continue; birlesik.set(sku, (birlesik.get(sku) || 0) + Math.floor(+s.adet || 0)); }
  for (const [sku, adet] of birlesik) {
    const x = bySku.get(sku); if (!x) { hatalar.push({ sku, hata: 'Ürün bulunamadı ya da satışta değil.' }); continue; }
    const kural = kuralAl(x.u), h = adetHatasi(kural, adet), f = birim(x.u, x.v, bayi, adet);
    const stokYok = ayar.stok_engel === true && x.v.stok != null && +x.v.stok < adet;
    const satir = { sku, urun_id: x.u.id, ad: x.u.ad, varyant: x.v.ad || '', marka: x.u.marka, kategori: x.u.kategori || 'Diğer', img: x.u.img || '', slug: x.u.slug, adet, kural, ...f,
      tutar: yuv(f.net * adet), tutar_haric: yuv(f.net_haric * adet), liste_tutar: yuv(f.liste * adet), sonraki: f.ozel ? null : sonrakiKademe(kural, adet),
      hata: h || (stokYok ? `Stokta ${Math.max(0, +x.v.stok)} adet var.` : null) };
    if (satir.hata) hatalar.push({ sku, hata: satir.hata });
    kalemler.push(satir); liste += satir.liste_tutar; toplam += satir.tutar; ara += satir.tutar_haric;
  }
  toplam = yuv(toplam); ara = yuv(ara); kdv = yuv(toplam - ara);
  const ds = teslimatTip === 'musteri' || teslimatTip === 'etiket';
  const k = ayar.kargo || {}, kargo = !ds && kalemler.length && +k.ucret > 0 && !(+k.esik > 0 && toplam >= +k.esik) ? yuv(k.ucret) : 0;
  const teslimat_ucreti = kalemler.length && ds ? yuv(Math.max(0, +(teslimatTip === 'musteri' ? ayar.dropship_kargo_ucreti : ayar.dropship_etiket_ucreti) || 0)) : 0;
  const minTutar = +ayar.min_siparis || 0;
  if (kalemler.length && minTutar > 0 && toplam < minTutar) hatalar.push({ sku: null, hata: `En az sipariş tutarı ${minTutar.toLocaleString('tr-TR')} TL (KDV dahil).` });
  return { kalemler, hatalar, liste: yuv(liste), iskonto: yuv(liste - toplam), ara, kdv, kargo, teslimat_ucreti, teslimat_tip: ds ? teslimatTip : 'bayi', genel: yuv(toplam + kargo + teslimat_ucreti), adet: kalemler.reduce((a, x) => a + x.adet, 0) };
}
