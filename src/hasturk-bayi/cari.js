// Cari hesap (açık hesap) hesapları: bakiye, vade, gecikme, limit ve ödeme hatırlatması (saf işlevler).
//
// Hareket: { id, t, tur:'siparis'|'odeme'|'iade'|'duzeltme'|'acilis', borc, alacak, vade, aciklama, ref }
//   borc: bayinin borcu (sipariş), alacak: bayinin ödemesi / iade. vade: borcun son ödeme günü (ms).
// Bayi hesabı: { tip:'pesin'|'limitli'|'sinirsiz', limit, vade_gun, vade_engel }
//   pesin   : kapalı hesap; ödeme yapılmadan sipariş onaylanmaz (havale/kart).
//   limitli : açık hesap, toplam borç limiti aşamaz.
//   sinirsiz: açık hesap, limit yok.
// Vade takibi FIFO'dur: ödemeler en eski vadeli borçtan düşülür.

import { yuv } from './fiyat.js';
const GUN = 86400000;

export const HESAP_AD = { pesin: 'Peşin (kapalı hesap)', limitli: 'Açık hesap (limitli)', sinirsiz: 'Açık hesap (limitsiz)' };
export function hesapAl(b) {
  const h = (b && b.hesap) || {}, tip = HESAP_AD[h.tip] ? h.tip : 'pesin';
  return { tip, limit: tip === 'limitli' ? Math.max(0, +h.limit || 0) : 0, vade_gun: Math.max(0, Math.floor(+h.vade_gun || 0)), vade_engel: h.vade_engel !== false };
}

export function cariOzet(hareketler, simdi = Date.now()) {
  const H = [...(hareketler || [])].sort((a, b) => a.t - b.t);
  let borc = 0, alacak = 0;
  for (const x of H) { borc += +x.borc || 0; alacak += +x.alacak || 0; }
  // açık borçlar (FIFO): vadesine göre sıralı borçlardan ödemeleri düş
  const acik = H.filter((x) => +x.borc > 0).map((x) => ({ id: x.id, t: x.t, vade: x.vade || x.t, ref: x.ref || null, aciklama: x.aciklama || '', kalan: +x.borc })).sort((a, b) => a.vade - b.vade || a.t - b.t);
  // Önce bir siparişe bağlı ödeme/iade (ref) kendi borcunu kapatır; kalan ödemeler en eski vadeden düşülür
  let havuz = 0;
  for (const x of H) {
    let k = +x.alacak || 0; if (!k) continue;
    if (x.ref) for (const a of acik) if (a.ref === x.ref && a.kalan > 0 && k > 0) { const d = Math.min(k, a.kalan); a.kalan = yuv(a.kalan - d); k = yuv(k - d); }
    havuz = yuv(havuz + k);
  }
  for (const a of acik) { const d = Math.min(havuz, a.kalan); a.kalan = yuv(a.kalan - d); havuz = yuv(havuz - d); }
  const kalan = acik.filter((a) => a.kalan > 0.004);
  const gecen = kalan.filter((a) => a.vade < simdi), yaklasan = kalan.filter((a) => a.vade >= simdi && a.vade - simdi <= 7 * GUN);
  return {
    borc: yuv(borc), alacak: yuv(alacak), bakiye: yuv(borc - alacak),
    vadesi_gecen: yuv(gecen.reduce((s, a) => s + a.kalan, 0)), gecikme_gun: gecen.length ? Math.floor((simdi - gecen[0].vade) / GUN) : 0,
    yaklasan: yuv(yaklasan.reduce((s, a) => s + a.kalan, 0)), yaklasan_vade: yaklasan.length ? yaklasan[0].vade : null,
    acik_kalemler: kalan,
  };
}

// Kullanılabilir açık hesap limiti (sınırsızda null)
export function kullanilabilir(b, oz) {
  const h = hesapAl(b);
  if (h.tip === 'pesin') return 0;
  if (h.tip === 'sinirsiz') return null;
  return yuv(Math.max(0, h.limit - Math.max(0, oz.bakiye)));
}

// Ödeme yöntemlerinin bu sipariş için açık olup olmadığı
export function yontemler(b, oz, tutar, ayar = {}) {
  const h = hesapAl(b), k = kullanilabilir(b, oz), r = [];
  let cari = { id: 'cari', ad: 'Açık hesap (cari)', acik: true, not: h.vade_gun ? `${h.vade_gun} gün vadeli` : 'Vadesiz' };
  if (h.tip === 'pesin') cari = { ...cari, acik: false, not: 'Hesabınız peşin çalışır; ödeme yapılmadan sipariş onaylanmaz.' };
  else if (h.vade_engel && oz.vadesi_gecen > 0) cari = { ...cari, acik: false, not: `Vadesi geçmiş ${tl(oz.vadesi_gecen)} borcunuz var; ödemenizden sonra açık hesap kullanılabilir.` };
  else if (k != null && tutar > k) cari = { ...cari, acik: false, not: `Kullanılabilir limitiniz ${tl(k)}; sipariş tutarı limiti aşıyor.` };
  r.push(cari);
  const hv = (ayar.havale && ayar.havale.hesaplar) || [];
  r.push({ id: 'havale', ad: 'Havale / EFT', acik: ayar.havale_acik !== false, not: hv.length ? 'Sipariş, ödemeniz hesabımıza geçince onaylanır.' : 'Banka hesap bilgisi sipariş sonrası iletilir.' });
  // Kartla ödeme yalnız HasTürk Tahsilat bağlantısı kurulu ve açıkken (ayar.kart_hazir, sunucu hesaplar)
  r.push({ id: 'kart', ad: 'Kredi kartı', acik: !!ayar.kart_hazir, not: ayar.kart_hazir ? 'Ödeme sayfasına yönlendirilirsiniz; ödeme alınınca sipariş onaylanır. Taksit yalnız vade farkıyla yapılır.' : 'Kartla ödeme şu an kapalı' });
  return r;
}
const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';

// Hatırlatma adayları: vadesi yaklaşan (once_gun kala) ve vadesi geçmiş borçlar; aynı tür tekrar_gun içinde yeniden gönderilmez
export function hatirlatmaAdayi(b, oz, son = {}, ayar = {}, simdi = Date.now()) {
  const once = Math.max(0, +(ayar.once_gun ?? 3)), tekrar = Math.max(1, +(ayar.tekrar_gun ?? 7));
  if (oz.vadesi_gecen > 0) {
    if (son.gecikmis && simdi - son.gecikmis < tekrar * GUN) return null;
    return { tur: 'gecikmis', tutar: oz.vadesi_gecen, gun: oz.gecikme_gun };
  }
  if (oz.yaklasan_vade && oz.yaklasan_vade - simdi <= once * GUN) {
    const ilk = oz.acik_kalemler.filter((a) => a.vade === oz.yaklasan_vade).reduce((s, a) => s + a.kalan, 0);
    if (son.yaklasan_vade === oz.yaklasan_vade) return null; // bu vade için bir kez
    return { tur: 'yaklasan', tutar: yuv(ilk), vade: oz.yaklasan_vade };
  }
  return null;
}

// Alacak yaşlandırma: açık kalemler vadesine göre gruplanır (vadesi gelmemiş, 0–30, 31–60, 61–90, 90+ gün gecikmiş)
export const YAS_DILIM = [['vadesiz', 'Vadesi gelmemiş'], ['g30', '0–30 gün'], ['g60', '31–60 gün'], ['g90', '61–90 gün'], ['g90p', '90+ gün']];
export function yaslandirma(oz, simdi = Date.now()) {
  const r = { vadesiz: 0, g30: 0, g60: 0, g90: 0, g90p: 0 };
  for (const a of (oz && oz.acik_kalemler) || []) {
    const g = (simdi - a.vade) / GUN, k = g < 0 ? 'vadesiz' : g <= 30 ? 'g30' : g <= 60 ? 'g60' : g <= 90 ? 'g90' : 'g90p';
    r[k] = yuv(r[k] + a.kalan);
  }
  return r;
}

// Ödeme davranışı: son ödeme ve ödemelerin borcu ortalama kaç günde kapattığı (FIFO, tutar ağırlıklı)
export function odemeAnaliz(hareketler) {
  const H = [...(hareketler || [])].sort((a, b) => a.t - b.t), borclar = [];
  let son = null, gunTutar = 0, tutar = 0;
  for (const x of H) {
    if (+x.borc > 0) borclar.push({ t: x.t, ref: x.ref || null, kalan: +x.borc });
    let k = +x.alacak || 0; if (!k) continue;
    const odeme = x.tur === 'odeme';
    if (odeme && (!son || x.t >= son.t)) son = { t: x.t, tutar: +x.alacak };
    const sira = x.ref ? [...borclar.filter((b) => b.ref === x.ref), ...borclar.filter((b) => b.ref !== x.ref)] : borclar;
    for (const b of sira) { if (k <= 0) break; if (b.kalan <= 0) continue; const d = Math.min(k, b.kalan); b.kalan = yuv(b.kalan - d); k = yuv(k - d); if (odeme) { gunTutar += d * Math.max(0, (x.t - b.t) / GUN); tutar += d; } }
  }
  return { son_odeme: son, ort_odeme_gun: tutar > 0 ? Math.round(gunTutar / tutar) : null };
}
