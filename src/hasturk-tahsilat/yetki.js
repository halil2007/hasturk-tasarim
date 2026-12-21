// Yetki modeli. Her kullanıcının:
//   yetkiler: aşağıdaki listeden işaretlenenler (rol yalnız başlangıç şablonudur; kullanıcı özelinde değiştirilebilir)
//   poslar:   tahsilat yapabileceği POS hesapları ('*' = hepsi)
//   markalar: adına tahsilat yapabileceği markalar ('*' = hepsi)
//   taksit:   { izin, en_cok }  — taksit yetkisi ve en çok taksit sayısı
//   limit:    { islem, gunluk } — tek işlem ve günlük toplam üst sınırı (TL; 0 = sınırsız)
//   iade:     { limit }         — onaysız yapabileceği en yüksek iade tutarı; 0 = her iade ikinci bir yetkilinin onayına düşer
export const YETKILER = [
  { kod: 'tahsilat_yap', grup: 'Tahsilat', ad: 'Kartla tahsilat yap (sanal POS)', aciklama: 'Müşterinin kart bilgisini panelde girerek çekim yapar.' },
  { kod: 'link_olustur', grup: 'Tahsilat', ad: 'Ödeme linki oluştur ve gönder', aciklama: 'Müşteriye özel, süreli ödeme linki hazırlar; SMS ile gönderir.' },
  { kod: 'link_iptal', grup: 'Tahsilat', ad: 'Ödeme linkini iptal et', aciklama: 'Ödenmemiş linki geçersiz kılar.' },
  { kod: 'iade_talep', grup: 'İade ve iptal', ad: 'İade / iptal başlat', aciklama: 'Limit içindeki iadeyi hemen yapar; limit üstü onaya düşer.' },
  { kod: 'iade_onay', grup: 'İade ve iptal', ad: 'İade / iptal onayla', aciklama: 'Başkasının başlattığı iade taleplerini onaylar ya da reddeder (kendi talebini onaylayamaz).' },
  { kod: 'tum_islemler', grup: 'Görüntüleme', ad: 'Tüm kullanıcıların işlemlerini gör', aciklama: 'Kapalıysa yalnız kendi tahsilatlarını görür.' },
  { kod: 'rapor', grup: 'Görüntüleme', ad: 'Raporlar ve Excel', aciklama: 'Gün/POS/marka/kullanıcı raporları, Excel dışa aktarma.' },
  { kod: 'kullanici_analiz', grup: 'Görüntüleme', ad: 'Kullanıcı analizi', aciklama: 'Hangi kullanıcının hangi tahsilatı yaptığını ve tüm hareketlerini görür.' },
  { kod: 'denetim', grup: 'Görüntüleme', ad: 'Denetim kaydı', aciklama: 'Giriş, ayar ve yetki değişiklikleri dahil tüm hareket kaydı.' },
  { kod: 'kullanici_yonet', grup: 'Yönetim', ad: 'Kullanıcı ve yetki yönetimi', aciklama: 'Kullanıcı ekler, yetki ve limit verir, pasifleştirir.' },
  { kod: 'pos_yonet', grup: 'Yönetim', ad: 'POS ve taksit ayarları', aciklama: 'Banka/ödeme kuruluşu bilgileri, taksit oranları, açık/kapalı.' },
  { kod: 'marka_yonet', grup: 'Yönetim', ad: 'Marka ve slip ayarları', aciklama: 'Logo, unvan, iletişim, slip ve SMS metinleri.' },
];
export const YETKI_KODLARI = YETKILER.map((x) => x.kod);

export const ROLLER = {
  yonetici: { ad: 'Yönetici', yetkiler: YETKI_KODLARI, taksit: { izin: true, en_cok: 12 }, limit: { islem: 0, gunluk: 0 }, iade: { limit: 1e9 } },
  muhasebe: { ad: 'Muhasebe', yetkiler: ['tahsilat_yap', 'link_olustur', 'link_iptal', 'iade_talep', 'iade_onay', 'tum_islemler', 'rapor', 'kullanici_analiz'], taksit: { izin: true, en_cok: 12 }, limit: { islem: 0, gunluk: 0 }, iade: { limit: 20000 } },
  tahsilat: { ad: 'Tahsilat personeli', yetkiler: ['tahsilat_yap', 'link_olustur', 'link_iptal', 'iade_talep'], taksit: { izin: true, en_cok: 6 }, limit: { islem: 100000, gunluk: 500000 }, iade: { limit: 0 } },
  satis: { ad: 'Satış temsilcisi (yalnız link)', yetkiler: ['link_olustur', 'link_iptal'], taksit: { izin: false, en_cok: 1 }, limit: { islem: 50000, gunluk: 200000 }, iade: { limit: 0 } },
  izleyici: { ad: 'İzleyici', yetkiler: ['tum_islemler', 'rapor'], taksit: { izin: false, en_cok: 1 }, limit: { islem: 0, gunluk: 0 }, iade: { limit: 0 } },
};

export const yetkili = (kul, y) => !!(kul && kul.aktif && Array.isArray(kul.yetkiler) && kul.yetkiler.includes(y));
const listede = (L, x) => Array.isArray(L) && (L.includes('*') || L.includes(x));
export const posIzinli = (kul, posId) => listede(kul && kul.poslar, posId);
export const markaIzinli = (kul, m) => listede(kul && kul.markalar, m);
export const enCokTaksit = (kul) => (kul && kul.taksit && kul.taksit.izin ? Math.max(1, Math.min(12, +kul.taksit.en_cok || 1)) : 1);

// Kullanıcı kaydını panelden gelen veriyle güvenli biçimde kurar (bilinmeyen yetki kodları atılır)
export function kullaniciDuzenle(eski, v, poslar, markalar) {
  const k = { ...eski };
  if (v.ad != null) k.ad = String(v.ad).trim().slice(0, 80);
  if (v.tel != null) k.tel = String(v.tel).replace(/\D/g, '').slice(-10);
  if (v.rol != null && ROLLER[v.rol]) k.rol = v.rol;
  if (Array.isArray(v.yetkiler)) k.yetkiler = v.yetkiler.filter((x) => YETKI_KODLARI.includes(x));
  const secim = (L, gecerli) => (Array.isArray(L) ? (L.includes('*') ? ['*'] : L.filter((x) => gecerli.includes(x))) : undefined);
  const p = secim(v.poslar, poslar); if (p) k.poslar = p;
  const m = secim(v.markalar, markalar); if (m) k.markalar = m;
  if (v.taksit) k.taksit = { izin: !!v.taksit.izin, en_cok: Math.max(1, Math.min(12, parseInt(v.taksit.en_cok, 10) || 1)) };
  const say = (x) => Math.max(0, Math.min(1e9, +String(x ?? 0).replace(',', '.') || 0));
  if (v.limit) k.limit = { islem: say(v.limit.islem), gunluk: say(v.limit.gunluk) };
  if (v.iade) k.iade = { limit: say(v.iade.limit) };
  if (v.aktif != null) k.aktif = !!v.aktif;
  if (v.iki_adim_zorunlu != null) k.iki_adim_zorunlu = !!v.iki_adim_zorunlu;
  return k;
}
export const kullaniciDisa = (k) => ({ id: k.id, ad: k.ad, eposta: k.eposta, tel: k.tel || '', rol: k.rol, rol_ad: (ROLLER[k.rol] || {}).ad || k.rol, yetkiler: k.yetkiler || [], poslar: k.poslar || [], markalar: k.markalar || [],
  taksit: k.taksit || { izin: false, en_cok: 1 }, limit: k.limit || { islem: 0, gunluk: 0 }, iade: k.iade || { limit: 0 }, aktif: !!k.aktif, iki_adim: !!k.totp, iki_adim_zorunlu: !!k.iki_adim_zorunlu, son_giris: k.son_giris || null, olusturma: k.olusturma || null, sahip: !!k.sahip });
