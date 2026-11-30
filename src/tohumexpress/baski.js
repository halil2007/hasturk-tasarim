// Uygulamalar › Baskı ve Promosyon Stüdyosu (matbaa, reklam ve promosyon ürünleri)
// KV "app:baski" { aktif, kurulu, ozellik:{ yapilandirici, dosya, prova, teklif, teslim, acil, tekrar }, sure_gun, acil_yuzde, acil_gun, dosya_max_mb,
//     tatil:[YYYY-MM-DD], prova_metni, tasma_notu, teklif_baslik, teklif_metni }
//    "baski-sablon" { <slug>: şablon }  şablon: { mod:'kademe'|'m2', kademeler:[{adet,fiyat}], m2:{fiyat,min_ucret,en_min,en_max,boy_min,boy_max,adet_max},
//       secenekler:[{id,baslik,aciklama,zorunlu,degerler:[{ad,tip:'yuzde'|'birim'|'sabit'|'m2',deger}]}], dosya:'zorunlu'|'istege'|'yok',
//       olcu:{en,boy} (cm, DPI uyarısı), sure_gun, acil, not_alani, birim_ad, aciklama }
//    "baski-dosya:<id>" (ikili dosya), "baski-dosya-m:<id>" { ad, boyut, tip, t, kaynak, no? }
//    "baski-isler" [sipariş no], sipariş kaydında o.baski { durum, token, provalar:[{id,dosya,ad,not,t}], revizeler:[{t,not}], onay:{t,ip,ad}, ek_dosyalar, gecmis }
//    "baski-teklifler" [{ id, ad, eposta, tel, urun, adet, olcu, aciklama, dosyalar, t, durum, yanit:{fiyat,not,link,t} }]
// Sepet: kişiselleştirme altyapısı ("slug|seçenek~p<iz>", seçimler ödemede kisisel[anahtar].secim.baski); fiyat her zaman sunucuda yeniden hesaplanır.
import { pazarlamaEpostasi, epostaDugme, ayarOku } from './eposta.js';
import { uyeOturum } from './uye-api.js';
import { ipAgi } from './canli.js';
import { guvenliMetin } from './temizlik.js';
import { urunDisa, birimFiyat } from './katalog-api.js';
import { BASKI_JS, BASKI_IS_SAYFA, TEKLIF_SAYFA } from './baski-site.js';

const SITE = 'https://tohumexpress.com';
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
const metin = (x, n) => guvenliMetin(x, n);
const metinCok = (x, n) => guvenliMetin(x, n, true);
const ep = (e) => String(e || '').trim().toLowerCase();
const EPOSTA = /^[^\s@<>"'`,;()]+@[^\s@<>"'`,;()]+\.[a-zA-Z]{2,}$/;
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tl = (n) => (+n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const kimlik = () => Date.now().toString(36) + hex(4);
const sayi = (x) => +String(x ?? '').replace(/\s/g, '').replace(',', '.') || 0;
async function hiz(env, req, ad, n, sn = 3600, artis = 1) { const k = ad + ':' + ipAgi(req), s = +(await env.SIPARIS.get(k)) || 0; if (s + artis > n) return false; await env.SIPARIS.put(k, String(s + artis), { expirationTtl: sn }); return true; }

export const BASKI_TANIM = {
  key: 'baski', ad: 'Baskı ve Promosyon Stüdyosu', kisa: 'Matbaa ve promosyon ürünlerinde seçenekli fiyat, dosya yükleme, prova onayı ve teklif.',
  faydalar: ['Kâğıt, gramaj, baskı yüzü, selefon, baskı yeri ve tekniğine göre fiyat ürün sayfasında anında hesaplanır', 'Adet kademeleri (100, 250, 500…) ya da m² ile fiyatlandırma; özel ölçü sınırları', 'Müşteri baskı dosyasını yükler; düşük çözünürlük ve taşma payı için uyarı alır', 'Prova onayı: onaylanmayan iş baskıya girmez, onay zamanı ve kişisi kaydedilir', 'Standart dışı işler için teklif iste; tekliften ödeme linkiyle satış', 'Tahmini teslim tarihi, ücretli acil üretim ve tek tıkla tekrar sipariş'],
  ozellikler: [
    { k: 'yapilandirici', ad: 'Ürün yapılandırıcı', aciklama: 'Ürün sayfasında seçenekler, adet kademeleri ve anlık fiyat. Kapalıyken şablonlu ürünler normal ürün gibi satılır.', varsayilan: true },
    { k: 'dosya', ad: 'Dosya yükleme', aciklama: 'Müşteri sipariş verirken baskı dosyasını yükler; eksik dosya sonradan iş sayfasından tamamlanır.', varsayilan: true },
    { k: 'prova', ad: 'Prova onayı', aciklama: 'Baskıdan önce müşteriye prova gönderilir; müşteri onaylar ya da revize ister. Kapalıyken iş doğrudan onaylı başlar.', varsayilan: true },
    { k: 'teklif', ad: 'Teklif iste', aciklama: 'Ürün sayfasında ve /teklif-iste sayfasında özel iş için teklif formu; panelden fiyat ve ödeme linkiyle yanıt.', varsayilan: true },
    { k: 'teslim', ad: 'Tahmini teslim tarihi', aciklama: 'Üretim süresine (iş günü) göre kargoya teslim tarihi ürün sayfasında gösterilir.', varsayilan: true },
    { k: 'acil', ad: 'Acil üretim', aciklama: 'Müşteri ek ücretle daha kısa sürede üretim seçebilir (şablonda izin verilen ürünlerde).', varsayilan: true },
    { k: 'tekrar', ad: 'Tekrar sipariş', aciklama: 'Hesabım’da önceki baskı işleri ve “Aynısını tekrar sipariş et” düğmesi (güncel fiyatla, aynı dosyayla).', varsayilan: true }],
  menu: { v: 'baski', ad: 'Baskı işleri', grup: 'Siparişler' }, renk: '#0f766e',
  ikon: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/><path d="M17 12h.01"/>',
};
export const VARS = {
  aktif: false, ozellik: { yapilandirici: true, dosya: true, prova: true, teklif: true, teslim: true, acil: true, tekrar: true },
  sure_gun: 3, acil_yuzde: 30, acil_gun: 1, dosya_max_mb: 20, tatil: [],
  prova_metni: 'Provadaki yazım, renk, ölçü ve yerleşimi dikkatle kontrol ettim. Onayladığım prova baskıya gönderilir; onaydan sonra fark edilen hatalardan sorumluluğun bana ait olduğunu kabul ediyorum.',
  tasma_notu: 'Dosyanızda her kenardan 3 mm taşma payı bırakın; yazı ve önemli öğeleri kesim çizgisinden en az 3 mm içeride tutun. Renkler CMYK, çözünürlük en az 300 dpi olmalı.',
  teklif_baslik: 'Özel iş için teklif isteyin', teklif_metni: 'Ölçüsü, adedi ya da malzemesi listede olmayan işler için bilgileri yazın; size en kısa sürede fiyat teklifi gönderelim.',
};
const DOSYA_UZ = ['pdf', 'ai', 'eps', 'psd', 'tif', 'tiff', 'jpg', 'jpeg', 'png', 'svg', 'zip', 'cdr', 'indd', 'webp'];
const DURUM = { dosya_bekleniyor: 'Dosya bekleniyor', prova_hazirlaniyor: 'Prova hazırlanıyor', prova_gonderildi: 'Prova gönderildi', revize: 'Revize istendi', onaylandi: 'Onaylandı', baskida: 'Baskıda', tamamlandi: 'Tamamlandı', iptal: 'İptal' };

let AC = null, AT = 0;
export async function baskiAyar(env, taze) {
  if (!taze && AC && Date.now() - AT < 30e3) return AC;
  let v = {}; try { v = (await env.SIPARIS.get('app:baski', 'json')) || {}; } catch (e) {}
  AC = { ...VARS, ...v, ozellik: { ...VARS.ozellik, ...(v.ozellik || {}) } }; AT = Date.now(); return AC;
}
const ozAcik = (A, k) => A.aktif && A.ozellik[k] !== false;
async function sablonlar(env) { return (await env.SIPARIS.get('baski-sablon', 'json')) || {}; }

// ---------- Hazır şablonlar ----------
const D = (ad, tip, deger) => ({ ad, tip, deger });
export const HAZIR = {
  kartvizit: { ad: 'Kartvizit', s: { mod: 'kademe', birim_ad: 'adet', olcu: { en: 8.5, boy: 5.5 }, dosya: 'istege', acil: true, not_alani: true, aciklama: '85×55 mm kartvizit',
    kademeler: [{ adet: 100, fiyat: 250 }, { adet: 250, fiyat: 350 }, { adet: 500, fiyat: 450 }, { adet: 1000, fiyat: 650 }],
    secenekler: [{ id: 'kagit', baslik: 'Kâğıt', zorunlu: true, degerler: [D('350 gr mat kuşe', 'yuzde', 0), D('350 gr parlak kuşe', 'yuzde', 0), D('Tekstürlü özel kâğıt', 'yuzde', 40)] },
      { id: 'yuz', baslik: 'Baskı yüzü', zorunlu: true, degerler: [D('Tek yüz (4+0)', 'yuzde', 0), D('Çift yüz (4+4)', 'yuzde', 35)] },
      { id: 'selefon', baslik: 'Selefon', zorunlu: true, degerler: [D('Yok', 'sabit', 0), D('Mat selefon', 'yuzde', 15), D('Parlak selefon', 'yuzde', 15)] },
      { id: 'kose', baslik: 'Köşe', zorunlu: false, degerler: [D('Düz köşe', 'sabit', 0), D('Yuvarlak köşe', 'sabit', 60)] }] } },
  brosur: { ad: 'Broşür / El ilanı', s: { mod: 'kademe', birim_ad: 'adet', olcu: { en: 14.8, boy: 21 }, dosya: 'istege', acil: true, not_alani: true, aciklama: 'A5 el ilanı / broşür',
    kademeler: [{ adet: 500, fiyat: 900 }, { adet: 1000, fiyat: 1300 }, { adet: 2500, fiyat: 2400 }, { adet: 5000, fiyat: 3900 }],
    secenekler: [{ id: 'ebat', baslik: 'Ebat', zorunlu: true, degerler: [D('A5 (14,8×21 cm)', 'yuzde', 0), D('A4 (21×29,7 cm)', 'yuzde', 80)] },
      { id: 'kagit', baslik: 'Kâğıt', zorunlu: true, degerler: [D('115 gr kuşe', 'yuzde', 0), D('170 gr kuşe', 'yuzde', 25)] },
      { id: 'yuz', baslik: 'Baskı yüzü', zorunlu: true, degerler: [D('Tek yüz', 'yuzde', 0), D('Çift yüz', 'yuzde', 30)] },
      { id: 'katlama', baslik: 'Katlama', zorunlu: false, degerler: [D('Katlamasız', 'sabit', 0), D('İki kırım', 'birim', 0.15), D('Üç kırım (zarf)', 'birim', 0.2)] }] } },
  branda: { ad: 'Branda / Afiş (m²)', s: { mod: 'm2', birim_ad: 'adet', dosya: 'istege', acil: true, not_alani: true, aciklama: 'Özel ölçü dijital baskı',
    m2: { fiyat: 180, min_ucret: 250, en_min: 20, en_max: 500, boy_min: 20, boy_max: 1000, adet_max: 50 }, kademeler: [],
    secenekler: [{ id: 'malzeme', baslik: 'Malzeme', zorunlu: true, degerler: [D('Vinil branda', 'm2', 0), D('Mesh (delikli) branda', 'm2', 40), D('Kâğıt afiş', 'm2', -60)] },
      { id: 'kenar', baslik: 'Kenar işlemi', zorunlu: true, degerler: [D('İşlemsiz', 'sabit', 0), D('Kuşgözü (köşelere)', 'birim', 20), D('Kenar dikiş + kuşgözü', 'm2', 35)] }] } },
  promosyon: { ad: 'Logo baskılı promosyon ürünü', s: { mod: 'kademe', birim_ad: 'adet', dosya: 'zorunlu', acil: false, not_alani: true, aciklama: 'Kalem, kupa, çanta, tişört vb. logo baskısı',
    kademeler: [{ adet: 50, fiyat: 1750 }, { adet: 100, fiyat: 3000 }, { adet: 250, fiyat: 6750 }, { adet: 500, fiyat: 12500 }],
    secenekler: [{ id: 'yer', baslik: 'Baskı yeri', zorunlu: true, degerler: [D('Tek yer (ön)', 'birim', 0), D('İki yer (ön + arka)', 'birim', 8)] },
      { id: 'teknik', baslik: 'Baskı tekniği', zorunlu: true, degerler: [D('Serigrafi', 'birim', 0), D('UV baskı', 'birim', 4), D('Lazer kazıma', 'birim', 6), D('Nakış', 'birim', 12)] },
      { id: 'renk', baslik: 'Renk sayısı', zorunlu: true, degerler: [D('1 renk', 'birim', 0), D('2 renk', 'birim', 3), D('Tam renk', 'birim', 7)] },
      { id: 'kalip', baslik: 'Kalıp / film', zorunlu: true, degerler: [D('İlk sipariş (kalıp ücreti)', 'sabit', 350), D('Tekrar sipariş (kalıp hazır)', 'sabit', 0)] }] } },
};

// ---------- Şablon doğrulama ----------
export function sablonAl(v) {
  const s = {}, H = (m) => ({ hata: m });
  s.mod = v.mod === 'm2' ? 'm2' : 'kademe';
  s.aciklama = metin(v.aciklama, 160); s.birim_ad = metin(v.birim_ad, 20) || 'adet';
  s.kademeler = (Array.isArray(v.kademeler) ? v.kademeler : []).slice(0, 20).map((k) => ({ adet: Math.round(sayi(k.adet)), fiyat: yuv(sayi(k.fiyat)) })).filter((k) => k.adet > 0 && k.fiyat > 0);
  s.kademeler = [...new Map(s.kademeler.map((k) => [k.adet, k])).values()].sort((a, b) => a.adet - b.adet);
  if (s.mod === 'kademe' && !s.kademeler.length) return H('En az bir adet kademesi girin (ör. 100 adet – 250 TL).');
  if (s.mod === 'm2') { const m = v.m2 || {};
    s.m2 = { fiyat: yuv(sayi(m.fiyat)), min_ucret: yuv(Math.max(0, sayi(m.min_ucret))), en_min: Math.max(1, sayi(m.en_min) || 10), en_max: Math.max(1, sayi(m.en_max) || 300), boy_min: Math.max(1, sayi(m.boy_min) || 10), boy_max: Math.max(1, sayi(m.boy_max) || 300), adet_max: Math.max(1, Math.min(1000, Math.round(sayi(m.adet_max)) || 50)) };
    if (!(s.m2.fiyat > 0)) return H('m² fiyatını girin.'); if (s.m2.en_min > s.m2.en_max || s.m2.boy_min > s.m2.boy_max) return H('En az ölçü en çok ölçüden büyük olamaz.'); }
  s.secenekler = (Array.isArray(v.secenekler) ? v.secenekler : []).slice(0, 20).map((g, i) => ({
    id: String(g.id || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'g' + i + hex(2), baslik: metin(g.baslik, 60), aciklama: metin(g.aciklama, 160), zorunlu: g.zorunlu !== false,
    degerler: (Array.isArray(g.degerler) ? g.degerler : []).slice(0, 40).map((d) => ({ ad: metin(d.ad, 60), tip: ['yuzde', 'birim', 'sabit', 'm2'].includes(d.tip) ? d.tip : 'sabit', deger: yuv(sayi(d.deger)) })).filter((d) => d.ad),
  })).filter((g) => g.baslik && g.degerler.length);
  if (new Set(s.secenekler.map((g) => g.id)).size !== s.secenekler.length) s.secenekler.forEach((g, i) => { g.id = g.id + '_' + i; });
  for (const g of s.secenekler) { if (new Set(g.degerler.map((d) => d.ad)).size !== g.degerler.length) return H(`“${g.baslik}” grubunda aynı adlı değer var.`);
    if (s.mod !== 'm2' && g.degerler.some((d) => d.tip === 'm2')) return H(`“${g.baslik}”: m² başına ek ücret yalnız m² ile fiyatlanan ürünlerde kullanılabilir.`);
    if (g.degerler.some((d) => d.tip === 'yuzde' && (d.deger < -90 || d.deger > 500))) return H(`“${g.baslik}”: yüzde ek ücret −90 ile 500 arasında olmalı.`); }
  s.dosya = ['zorunlu', 'istege', 'yok'].includes(v.dosya) ? v.dosya : 'istege';
  const o = v.olcu || {}; s.olcu = sayi(o.en) > 0 && sayi(o.boy) > 0 ? { en: yuv(sayi(o.en)), boy: yuv(sayi(o.boy)) } : null;
  s.sure_gun = v.sure_gun === '' || v.sure_gun == null ? null : Math.max(0, Math.min(90, Math.round(sayi(v.sure_gun))));
  s.acil = !!v.acil; s.not_alani = v.not_alani !== false;
  return { s };
}

// ---------- Fiyat (saf; sitede aynı algoritma çalışır, sunucu sonucu geçerlidir) ----------
export function baskiFiyat(sab, A, sec) {
  sec = sec && typeof sec === 'object' ? sec : {}; A = A || VARS; const O = A.ozellik || {};
  let qty, base, alan = 0; const satir = [];
  if (sab.mod === 'm2') {
    const m = sab.m2, en = yuv(sayi(sec.en)), boy = yuv(sayi(sec.boy)); qty = Math.round(sayi(sec.adet)) || 1;
    if (!(en >= m.en_min && en <= m.en_max)) return { hata: `En ${m.en_min}–${m.en_max} cm arasında olmalı.` };
    if (!(boy >= m.boy_min && boy <= m.boy_max)) return { hata: `Boy ${m.boy_min}–${m.boy_max} cm arasında olmalı.` };
    if (!(qty >= 1 && qty <= m.adet_max)) return { hata: `Adet 1–${m.adet_max} arasında olmalı.` };
    alan = en * boy / 10000; base = Math.max(m.min_ucret || 0, alan * qty * m.fiyat);
    satir.push({ baslik: 'Ölçü', deger: `${String(en).replace('.', ',')} × ${String(boy).replace('.', ',')} cm, ${qty} ${sab.birim_ad || 'adet'} (${(alan * qty).toFixed(2).replace('.', ',')} m²)`, fiyat: yuv(base) });
  } else {
    const k = (sab.kademeler || []).find((x) => x.adet === Math.round(sayi(sec.adet))); if (!k) return { hata: 'Lütfen listedeki adetlerden birini seçin.' };
    qty = k.adet; base = k.fiyat; satir.push({ baslik: 'Adet', deger: qty.toLocaleString('tr-TR') + ' ' + (sab.birim_ad || 'adet'), fiyat: yuv(base) });
  }
  let ek = 0; const secim = {};
  for (const g of sab.secenekler || []) {
    const v = sec.secim && sec.secim[g.id]; if (v == null || v === '') { if (g.zorunlu !== false) return { hata: `“${g.baslik}” seçin.` }; continue; }
    const d = g.degerler.find((x) => x.ad === String(v)); if (!d) return { hata: `“${g.baslik}” için geçersiz seçim.` };
    const f = d.tip === 'yuzde' ? base * d.deger / 100 : d.tip === 'birim' ? d.deger * qty : d.tip === 'm2' ? d.deger * alan * qty : d.deger;
    ek += f; secim[g.id] = d.ad; satir.push({ baslik: g.baslik, deger: d.ad, fiyat: yuv(f) });
  }
  let toplam = Math.max(0, base + ek); const acil = !!(A.aktif !== false && O.acil !== false && sab.acil && sec.acil);
  if (acil) { const af = toplam * (+A.acil_yuzde || 0) / 100; toplam += af; satir.push({ baslik: 'Acil üretim', deger: 'Evet', fiyat: yuv(af) }); }
  const not = sab.not_alani !== false ? metinCok(sec.not, 500).trim() : ''; if (not) satir.push({ baslik: 'Not', deger: not, fiyat: 0 });
  toplam = yuv(toplam); if (!(toplam > 0)) return { hata: 'Bu seçimlerle fiyat hesaplanamadı.' };
  const ozet = satir.filter((x) => x.baslik !== 'Not').map((x) => x.deger).join(' · ').slice(0, 300);
  return { toplam, qty, alan, acil, secim, not, satir, ozet, birim: yuv(toplam / qty) };
}
// İş günü ekle (hafta sonu ve tatil atlanır)
export function isGunu(gun, tatil, bas) { const d = new Date(bas || Date.now()); d.setUTCHours(12, 0, 0, 0); let n = Math.max(0, gun | 0); const T = new Set(tatil || []);
  const tamam = () => { const w = d.getUTCDay(); return w !== 0 && w !== 6 && !T.has(d.toISOString().slice(0, 10)); };
  while (n > 0) { d.setUTCDate(d.getUTCDate() + 1); if (tamam()) n--; } while (!tamam()) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); }

// Sipariş kaydı (siparis-api.js): '~' anahtarlı satırda kişiselleştirme seti yoksa çağrılır. b = birimFiyat(anahtar) (taban fiyat)
export async function baskiHesapla(env, anahtar, secim, b) {
  const A = await baskiAyar(env); if (!ozAcik(A, 'yapilandirici')) return { hata: 'Baskı siparişi şu an alınamıyor; ürünü sepetten çıkarıp yeniden ekleyin.' };
  if (!b) return { hata: 'Ürün satışta değil.' };
  const slug = String(anahtar).split('~')[0].split('|')[0], sab = (await sablonlar(env))[slug]; if (!sab) return { hata: 'Kişiselleştirilmiş ürünün seçimleri bulunamadı; ürünü sepete yeniden ekleyin.' };
  const s = (secim && secim.baski) || secim || {}, r = baskiFiyat(sab, A, s); if (r.hata) return r;
  const dosyaVar = ozAcik(A, 'dosya') && sab.dosya !== 'yok', ids = dosyaVar ? [...new Set((Array.isArray(s.dosyalar) ? s.dosyalar : []).map((x) => String(x && x.id || x)).filter((x) => /^[a-f0-9]{32}$/.test(x)))].slice(0, 10) : [];
  const dosyalar = []; for (const id of ids) { const m = await env.SIPARIS.get('baski-dosya-m:' + id, 'json'); if (m) dosyalar.push({ id, ad: m.ad, boyut: m.boyut }); }
  if (dosyaVar && sab.dosya === 'zorunlu' && !dosyalar.length) return { hata: 'Baskı dosyanızı yükleyin.' };
  const sonra = dosyaVar && !dosyalar.length;
  const satir = r.satir.map((x) => ({ baslik: x.baslik, deger: x.deger, fiyat: x.fiyat }));
  if (dosyalar.length) satir.push({ baslik: 'Dosya', deger: dosyalar.map((d) => d.ad).join(', ').slice(0, 300), fiyat: 0 }); else if (sonra) satir.push({ baslik: 'Dosya', deger: 'Sonra gönderilecek', fiyat: 0 });
  const sure = r.acil ? +A.acil_gun || 1 : sab.sure_gun ?? A.sure_gun;
  return { toplam: r.toplam, ek: yuv(r.toplam - b.price), ozet: r.ozet, satir,
    baski: { slug, mod: sab.mod, adet: r.qty, en: sab.mod === 'm2' ? yuv(sayi(s.en)) : undefined, boy: sab.mod === 'm2' ? yuv(sayi(s.boy)) : undefined, secim: r.secim, acil: r.acil, not: r.not, dosyalar, dosya_gerek: dosyaVar, dosya_sonra: sonra, toplam: r.toplam, sure_gun: sure } };
}
// Sipariş KV'ye yazılmadan hemen önce (siparis-api.js): iş kaydı ve dizin
export async function baskiSiparis(env, kayit) {
  const B = (kayit.kalemler || []).filter((x) => x.baski); if (!B.length) return;
  const A = await baskiAyar(env), eksik = B.some((x) => x.baski.dosya_gerek && !x.baski.dosyalar.length), t = new Date().toISOString();
  const durum = eksik ? 'dosya_bekleniyor' : ozAcik(A, 'prova') ? 'prova_hazirlaniyor' : 'onaylandi', sure = Math.max(...B.map((x) => +x.baski.sure_gun || 0));
  kayit.baski = { durum, token: hex(16), provalar: [], revizeler: [], onay: null, ek_dosyalar: [], teslim: isGunu(sure, A.tatil), gecmis: [{ t, m: 'İş oluşturuldu: ' + DURUM[durum] }] };
  const L = (await env.SIPARIS.get('baski-isler', 'json')) || []; if (!L.includes(kayit.no)) { L.unshift(kayit.no); await env.SIPARIS.put('baski-isler', JSON.stringify(L.slice(0, 3000))); }
}

// ---------- E-posta ----------
const isLinki = (o) => SITE + '/baski/is/' + o.no + '/' + o.baski.token;
async function musteriyeYaz(env, o, konu, govde) { const e = o.musteri && o.musteri.eposta; if (!EPOSTA.test(e || '')) return { ok: false, hata: 'Müşterinin e-postası yok' }; return pazarlamaEpostasi(env, { kime: e, konu, govde, alt: '' }); }
async function magazayaYaz(env, konu, govde) { try { const a = await ayarOku(env), k = a.bildirim || a.gonderen || a.kullanici; if (EPOSTA.test(k || '')) await pazarlamaEpostasi(env, { kime: k, konu, govde, alt: '' }); } catch (e) {} }
const ad1 = (o) => esc(String((o.musteri && o.musteri.ad) || '').split(' ')[0]);
const isOzet = (o) => (o.kalemler || []).filter((x) => x.baski).map((x) => `<li>${esc(x.ad)}</li>`).join('');

// ---------- Mağaza tarafı ----------
// Ürün sayfası / Hesabım <head> eki: yapılandırıcı verisi ve betik
export async function baskiKatman(env, p, slug) {
  try {
    const A = await baskiAyar(env); if (!A.aktif) return '';
    if (p === '/tohumexpress-hesabim.html') return ozAcik(A, 'tekrar') ? '<script src="/baski.js" defer></script>' : '';
    if (p !== '/tohumexpress-urun.html' || !slug) return '';
    const sab = (await sablonlar(env))[slug]; if (!sab && !ozAcik(A, 'teklif')) return '';
    const V = { s: slug, sab: sab && ozAcik(A, 'yapilandirici') ? sab : null, o: A.ozellik, acil_yuzde: A.acil_yuzde, acil_gun: A.acil_gun, sure: A.sure_gun, tatil: A.tatil, max: Math.min(20, +A.dosya_max_mb || 20), tasma: A.tasma_notu, tb: A.teklif_baslik };
    if (!V.sab && !ozAcik(A, 'teklif')) return '';
    return '<script>window.TE_BASKI=' + JSON.stringify(V).replace(/</g, '\\u003c') + ';</script><script src="/baski.js" defer></script>';
  } catch (e) { return ''; }
}
function dosyaAdi(h) { let a = ''; try { a = decodeURIComponent(h || ''); } catch (e) { a = h || ''; } a = a.replace(/[\\/]/g, '_').replace(/[\u0000-\u001f<>"]/g, '').trim().slice(-120); return a || 'dosya'; }
async function dosyaYukle(req, env, kaynak, max) {
  const ad = dosyaAdi(req.headers.get('x-dosya-ad')), uz = (ad.split('.').pop() || '').toLowerCase();
  if (!DOSYA_UZ.includes(uz)) return { hata: 'Bu dosya türü kabul edilmiyor. PDF, AI, EPS, PSD, TIFF, JPG, PNG, SVG, CDR, INDD ya da ZIP yükleyin.', s: 415 };
  const bil = +req.headers.get('content-length') || 0; if (bil > max * 1048576) return { hata: `Dosya en çok ${max} MB olabilir. Daha büyük dosyalar için ZIP ile sıkıştırın ya da teklif formundan bağlantı paylaşın.`, s: 413 };
  const buf = await req.arrayBuffer(); if (!buf.byteLength) return { hata: 'Dosya boş.', s: 422 }; if (buf.byteLength > max * 1048576) return { hata: `Dosya en çok ${max} MB olabilir.`, s: 413 };
  const b = new Uint8Array(buf.slice(0, 8)), bas = String.fromCharCode(...b);
  if (uz === 'pdf' && !bas.startsWith('%PDF')) return { hata: 'Dosya geçerli bir PDF değil.', s: 422 };
  if (uz === 'png' && !(b[0] === 0x89 && bas.slice(1, 4) === 'PNG')) return { hata: 'Dosya geçerli bir PNG değil.', s: 422 };
  if ((uz === 'jpg' || uz === 'jpeg') && !(b[0] === 0xff && b[1] === 0xd8)) return { hata: 'Dosya geçerli bir JPG değil.', s: 422 };
  if (uz === 'zip' && !(b[0] === 0x50 && b[1] === 0x4b)) return { hata: 'Dosya geçerli bir ZIP değil.', s: 422 };
  const id = hex(16), tip = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', webp: 'image/webp', zip: 'application/zip', tif: 'image/tiff', tiff: 'image/tiff' }[uz] || 'application/octet-stream';
  const m = { ad, boyut: buf.byteLength, tip, t: new Date().toISOString(), kaynak };
  await env.SIPARIS.put('baski-dosya:' + id, buf, { expirationTtl: 400 * 86400, metadata: { ad, tip } }); await env.SIPARIS.put('baski-dosya-m:' + id, JSON.stringify(m), { expirationTtl: 400 * 86400 });
  return { id, ad, boyut: buf.byteLength, tip };
}
async function dosyaGonder(env, id, indir) {
  if (!/^[a-f0-9]{32}$/.test(id || '')) return new Response('Bulunamadı', { status: 404 });
  const r = await env.SIPARIS.getWithMetadata('baski-dosya:' + id, 'arrayBuffer'); if (!r || !r.value) return new Response('Dosya bulunamadı ya da süresi doldu.', { status: 404 });
  const md = r.metadata || {}, tip = md.tip || 'application/octet-stream', gor = !indir && /^image\/(png|jpeg|webp)$|^application\/pdf$/.test(tip);
  return new Response(r.value, { headers: { 'Content-Type': tip, 'Content-Disposition': (gor ? 'inline' : 'attachment') + "; filename*=UTF-8''" + encodeURIComponent(md.ad || 'dosya'), 'Cache-Control': 'private, max-age=0', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox" } });
}
const isDisa = (o, A) => ({ no: o.no, tarih: o.tarih, durum: o.baski.durum, durum_ad: DURUM[o.baski.durum] || o.baski.durum, siparis_durum: o.durum, teslim: o.baski.teslim,
  kalemler: (o.kalemler || []).filter((x) => x.baski).map((x) => ({ ad: x.ad, adet: x.adet, satir: x.kisisel || [], dosyalar: x.baski.dosyalar || [] })), ek_dosyalar: o.baski.ek_dosyalar || [],
  provalar: (o.baski.provalar || []).map((p) => ({ id: p.dosya, ad: p.ad, not: p.not, t: p.t })), revizeler: o.baski.revizeler || [], onay: o.baski.onay ? { t: o.baski.onay.t, ad: o.baski.onay.ad } : null,
  prova_acik: ozAcik(A, 'prova'), dosya_acik: ozAcik(A, 'dosya'), prova_metni: A.prova_metni, tasma: A.tasma_notu, max: Math.min(20, +A.dosya_max_mb || 20) });
async function isBul(env, no, token) { const n = String(no).replace(/\D/g, ''), o = n ? await env.SIPARIS.get('siparis:' + n, 'json') : null; if (!o || !o.baski || !token || o.baski.token !== String(token)) return null; return o; }

export async function baskiPublic(req, env, p, j, url, BASE, katalog) {
  if (p === '/baski.js') return new Response(BASKI_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
  if (!(p.startsWith('/api/baski/') || p.startsWith('/baski/') || p === '/teklif-iste')) return null;
  const A = await baskiAyar(env); const kapali = () => j({ hata: 'Bu özellik şu an kapalı.' }, 403);
  if (p === '/teklif-iste') { if (!ozAcik(A, 'teklif')) return new Response('Bulunamadı', { status: 404 });
    const mx = String(Math.min(20, +A.dosya_max_mb || 20)); return new Response(TEKLIF_SAYFA.replace('__BASLIK__', () => esc(A.teklif_baslik)).replace('__METIN__', () => esc(A.teklif_metni)).replace('__DOSYA__', ozAcik(A, 'dosya') ? '1' : '').replace(/__MAX__/g, mx), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } }); }
  if (p === '/api/baski/dosya') { if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405); if (!A.aktif || !(ozAcik(A, 'dosya'))) return kapali();
    const max = Math.min(20, +A.dosya_max_mb || 20), mb = Math.ceil((+req.headers.get('content-length') || 1) / 1048576);
    if (!(await hiz(env, req, 'baski-yuk', 40)) || !(await hiz(env, req, 'baski-mb', 300, 3600, mb))) return j({ hata: 'Kısa sürede çok fazla dosya yüklendi. Lütfen biraz sonra tekrar deneyin.' }, 429);
    const r = await dosyaYukle(req, env, 'musteri', max); return r.hata ? j({ hata: r.hata }, r.s || 422) : j({ data: r }); }
  if (p === '/api/baski/fiyat' && req.method === 'POST') { if (!ozAcik(A, 'yapilandirici')) return kapali(); let v; try { v = JSON.parse((await req.text()).slice(0, 8000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const an = metin(v.anahtar, 200).split('~')[0], slug = an.split('|')[0], sab = (await sablonlar(env))[slug]; if (!sab) return j({ hata: 'Bu ürün için baskı seçenekleri tanımlı değil.' }, 404);
    const K = await katalog(), b = birimFiyat(an, BASE, K); if (!b || !b.aktif) return j({ hata: 'Ürün satışta değil.' }, 409);
    const r = baskiFiyat(sab, A, (v.secim && v.secim.baski) || v.secim || {}); if (r.hata) return j({ hata: r.hata }, 422); return j({ data: { toplam: r.toplam, taban: b.price, ozet: r.ozet, birim: r.birim } }); }
  if (p === '/api/baski/teklif' && req.method === 'POST') { if (!ozAcik(A, 'teklif')) return kapali(); let v; try { v = JSON.parse((await req.text()).slice(0, 10000)); } catch (e) { return j({ hata: 'biçim' }, 400); } if (v.web) return j({ ok: true });
    const x = { id: kimlik(), ad: metin(v.ad, 80), eposta: metin(v.eposta, 160).toLowerCase(), tel: metin(v.tel, 20).replace(/[^\d+]/g, ''), firma: metin(v.firma, 120), urun: metin(v.urun, 160), adet: metin(v.adet, 40), olcu: metin(v.olcu, 80), tarih: metin(v.tarih, 20), aciklama: metinCok(v.aciklama, 2000).trim(), dosyalar: [], t: new Date().toISOString(), durum: 'yeni' };
    if (x.ad.length < 3) return j({ hata: 'Adınızı ve soyadınızı yazın.' }, 422); if (!EPOSTA.test(x.eposta)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
    if (x.tel && x.tel.replace(/\D/g, '').length < 10) return j({ hata: 'Geçerli bir telefon numarası yazın.' }, 422); if (x.aciklama.length < 10 && !x.urun) return j({ hata: 'İşinizi kısaca anlatın (ürün, ölçü, adet, malzeme).' }, 422);
    if (v.onay !== true) return j({ hata: 'Teklif hazırlayabilmemiz için aydınlatma metnini onaylayın.' }, 422);
    for (const id of (Array.isArray(v.dosyalar) ? v.dosyalar : []).slice(0, 10)) { const s = String(id && id.id || id); if (!/^[a-f0-9]{32}$/.test(s)) continue; const m = await env.SIPARIS.get('baski-dosya-m:' + s, 'json'); if (m) x.dosyalar.push({ id: s, ad: m.ad, boyut: m.boyut }); }
    if (!(await hiz(env, req, 'baski-teklif', 6))) return j({ hata: 'Kısa sürede çok fazla teklif isteği gönderildi. Lütfen biraz sonra tekrar deneyin.' }, 429);
    const L = (await env.SIPARIS.get('baski-teklifler', 'json')) || []; L.unshift(x); await env.SIPARIS.put('baski-teklifler', JSON.stringify(L.slice(0, 1500)));
    await magazayaYaz(env, 'Yeni teklif isteği: ' + (x.urun || x.ad), `<h1 style="font-size:21px;margin:0 0 10px">Yeni teklif isteği</h1><p style="margin:0 0 8px"><b>${esc(x.urun || '—')}</b>${x.adet ? ' · ' + esc(x.adet) : ''}${x.olcu ? ' · ' + esc(x.olcu) : ''}</p><p style="margin:0 0 10px;padding:12px 14px;background:#f4f6f3;border-radius:10px;white-space:pre-wrap">${esc(x.aciklama)}</p><p style="margin:0;font-size:14px;color:#4a5560">${esc(x.ad)} · ${esc(x.eposta)}${x.tel ? ' · ' + esc(x.tel) : ''}${x.dosyalar.length ? ' · ' + x.dosyalar.length + ' dosya' : ''}</p>${epostaDugme(SITE + '/yonetim#baski/teklifler', 'Panelde yanıtla')}`);
    return j({ ok: true }); }
  if (p === '/api/baski/gecmis' && req.method === 'GET') { if (!ozAcik(A, 'tekrar')) return j({ data: [] }); const u = await uyeOturum(req, env); if (!u) return j({ hata: 'Giriş yapın.' }, 401);
    const L = ((await env.SIPARIS.get('uye-sip:' + ep(u.eposta), 'json')) || []).slice(0, 40), out = [];
    for (const n of L) { const o = await env.SIPARIS.get('siparis:' + n, 'json'); if (!o || !o.baski) continue;
      out.push({ no: o.no, tarih: o.tarih, durum: DURUM[o.baski.durum] || o.baski.durum, link: '/baski/is/' + o.no + '/' + o.baski.token, kalemler: (o.kalemler || []).filter((x) => x.baski).map((x) => ({ ad: x.ad, anahtar: x.anahtar, secim: { baski: { adet: x.baski.adet, en: x.baski.en, boy: x.baski.boy, secim: x.baski.secim, not: x.baski.not, dosyalar: (x.baski.dosyalar || []).map((d) => d.id) } }, dosyalar: (x.baski.dosyalar || []).map((d) => d.ad) })) }); if (out.length >= 15) break; }
    return j({ data: out }); }
  // Müşteri iş sayfası
  let m = p.match(/^\/baski\/is\/(\d{3,9})\/([a-f0-9]{32})$/);
  if (m && req.method === 'GET') { const o = await isBul(env, m[1], m[2]); if (!o) return new Response('Bağlantı geçersiz ya da süresi dolmuş.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    return new Response(BASKI_IS_SAYFA.replace('__VERI__', () => JSON.stringify({ ...isDisa(o, A), api: '/api/baski/is/' + m[1] + '/' + m[2] }).replace(/</g, '\\u003c')), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' } }); }
  m = p.match(/^\/api\/baski\/is\/(\d{3,9})\/([a-f0-9]{32})(?:\/dosya\/([a-f0-9]{32}))?$/);
  if (m) { const o = await isBul(env, m[1], m[2]); if (!o) return j({ hata: 'Bağlantı geçersiz.' }, 404);
    if (m[3]) { const izinli = (o.baski.provalar || []).some((x) => x.dosya === m[3]) || (o.baski.ek_dosyalar || []).some((x) => x.id === m[3]) || (o.kalemler || []).some((x) => x.baski && (x.baski.dosyalar || []).some((d) => d.id === m[3])); return izinli ? dosyaGonder(env, m[3]) : new Response('Bulunamadı', { status: 404 }); }
    if (req.method === 'GET') return j({ data: isDisa(o, A) });
    if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
    let v; try { v = JSON.parse((await req.text()).slice(0, 6000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
    if (!(await hiz(env, req, 'baski-is', 30))) return j({ hata: 'Çok fazla deneme; biraz sonra tekrar deneyin.' }, 429);
    const B = o.baski, t = new Date().toISOString(), son = ['onaylandi', 'baskida', 'tamamlandi', 'iptal'].includes(B.durum);
    if (o.durum === 'iptal' || o.durum === 'iade') return j({ hata: 'Bu sipariş iptal edilmiş.' }, 409);
    if (v.islem === 'dosya') { if (!ozAcik(A, 'dosya')) return kapali(); if (son) return j({ hata: 'İş onaylandıktan sonra dosya eklenemez; bizimle iletişime geçin.' }, 409);
      let n = 0; for (const id of (Array.isArray(v.dosyalar) ? v.dosyalar : []).slice(0, 10)) { const s = String(id && id.id || id); if (!/^[a-f0-9]{32}$/.test(s) || (B.ek_dosyalar || []).some((x) => x.id === s)) continue; const md = await env.SIPARIS.get('baski-dosya-m:' + s, 'json'); if (md) { (B.ek_dosyalar = B.ek_dosyalar || []).push({ id: s, ad: md.ad, boyut: md.boyut, t }); n++; } }
      if (!n) return j({ hata: 'Önce dosya yükleyin.' }, 422);
      B.gecmis.push({ t, m: 'Müşteri ' + n + ' dosya ekledi' }); if (B.durum === 'dosya_bekleniyor') { B.durum = ozAcik(A, 'prova') ? 'prova_hazirlaniyor' : 'onaylandi'; B.gecmis.push({ t, m: 'Durum: ' + DURUM[B.durum] }); }
      await env.SIPARIS.put('siparis:' + o.no, JSON.stringify(o));
      await magazayaYaz(env, 'Baskı dosyası geldi (#' + o.no + ')', `<h1 style="font-size:21px;margin:0 0 10px">Baskı dosyası yüklendi</h1><p style="margin:0">#${o.no} numaralı siparişe müşteri ${n} dosya ekledi.</p>${epostaDugme(SITE + '/yonetim#baski/is/' + o.no, 'İşi aç')}`);
      return j({ data: isDisa(o, A) }); }
    if (v.islem === 'onay' || v.islem === 'revize') { if (!ozAcik(A, 'prova')) return kapali(); if (B.durum !== 'prova_gonderildi') return j({ hata: B.durum === 'onaylandi' ? 'Prova zaten onaylandı.' : 'Onay bekleyen bir prova yok.' }, 409);
      if (v.islem === 'onay') { const ad = metin(v.ad, 80); if (ad.length < 3) return j({ hata: 'Onaylayan kişinin adını ve soyadını yazın.' }, 422); if (v.kabul !== true) return j({ hata: 'Onay metnini işaretleyin.' }, 422);
        const ip = req.headers.get('cf-connecting-ip') || ''; B.onay = { t, ad, ip, prova: (B.provalar[B.provalar.length - 1] || {}).dosya || null, metin: A.prova_metni }; B.durum = 'onaylandi'; B.gecmis.push({ t, m: 'Müşteri provayı onayladı (' + ad + ')' }); }
      else { const not = metinCok(v.not, 1500).trim(); if (not.length < 5) return j({ hata: 'Hangi değişiklikleri istediğinizi yazın.' }, 422); B.revizeler.push({ t, not }); B.durum = 'revize'; B.gecmis.push({ t, m: 'Müşteri revize istedi' }); }
      await env.SIPARIS.put('siparis:' + o.no, JSON.stringify(o));
      await magazayaYaz(env, (v.islem === 'onay' ? 'Prova onaylandı' : 'Revize istendi') + ' (#' + o.no + ')', `<h1 style="font-size:21px;margin:0 0 10px">${v.islem === 'onay' ? 'Prova onaylandı' : 'Revize istendi'}</h1><p style="margin:0">#${o.no} · ${esc((o.musteri || {}).ad || '')}</p>${v.islem === 'revize' ? `<p style="margin:10px 0 0;padding:12px 14px;background:#f4f6f3;border-radius:10px;white-space:pre-wrap">${esc(B.revizeler[B.revizeler.length - 1].not)}</p>` : '<p style="margin:10px 0 0">İş baskıya alınabilir.</p>'}${epostaDugme(SITE + '/yonetim#baski/is/' + o.no, 'İşi aç')}`);
      return j({ data: isDisa(o, A) }); }
    return j({ hata: 'işlem' }, 422); }
  return null;
}

// ---------- Panel: /apps/print… ----------
export async function baskiPanel(req, env, p, j, BASE, katalog) {
  if (!(p === '/apps/print' || p.startsWith('/apps/print/'))) return null;
  const A = await baskiAyar(env, true); let v = {};
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && p !== '/apps/print/files') { try { const t = await req.text(); v = t ? JSON.parse(t) : {}; } catch (e) { return j({ hata: 'biçim' }, 400); } }
  if (p === '/apps/print' && req.method === 'GET') { const S = await sablonlar(env), K = await katalog();
    return j({ data: { ayar: A, tanim: BASKI_TANIM, sablonlar: Object.entries(S).map(([slug, s]) => ({ slug, ad: (urunDisa(slug, BASE, K) || {}).name || slug, sablon: s })), hazir: Object.fromEntries(Object.entries(HAZIR).map(([k, x]) => [k, x.ad])), durumlar: DURUM } }); }
  if (p === '/apps/print' && req.method === 'PUT') { const Y = { ...A, ozellik: { ...A.ozellik } };
    if (v.aktif !== undefined) { Y.aktif = !!v.aktif; if (Y.aktif && !Y.kurulu) Y.kurulu = new Date().toISOString(); }
    if (v.ozellik) for (const k of Object.keys(VARS.ozellik)) if (v.ozellik[k] !== undefined) Y.ozellik[k] = !!v.ozellik[k];
    if (v.sure_gun !== undefined) Y.sure_gun = Math.max(0, Math.min(90, Math.round(sayi(v.sure_gun))));
    if (v.acil_yuzde !== undefined) Y.acil_yuzde = Math.max(0, Math.min(300, sayi(v.acil_yuzde)));
    if (v.acil_gun !== undefined) Y.acil_gun = Math.max(0, Math.min(30, Math.round(sayi(v.acil_gun))));
    if (v.dosya_max_mb !== undefined) Y.dosya_max_mb = Math.max(1, Math.min(20, Math.round(sayi(v.dosya_max_mb))));
    if (v.tatil !== undefined) Y.tatil = String(Array.isArray(v.tatil) ? v.tatil.join(' ') : v.tatil).match(/\d{4}-\d{2}-\d{2}/g) || [];
    for (const [k, n] of [['prova_metni', 600], ['tasma_notu', 400], ['teklif_baslik', 80], ['teklif_metni', 400]]) if (v[k] !== undefined) Y[k] = metinCok(v[k], n).trim() || VARS[k];
    const { aktif, kurulu, ozellik, sure_gun, acil_yuzde, acil_gun, dosya_max_mb, tatil, prova_metni, tasma_notu, teklif_baslik, teklif_metni } = Y;
    await env.SIPARIS.put('app:baski', JSON.stringify({ aktif, kurulu, ozellik, sure_gun, acil_yuzde, acil_gun, dosya_max_mb, tatil, prova_metni, tasma_notu, teklif_baslik, teklif_metni })); return j({ data: await baskiAyar(env, true) }); }
  if (p === '/apps/print/templates' && req.method === 'PUT') { const slug = metin(v.slug, 160); const K = await katalog(); if (!urunDisa(slug, BASE, K)) return j({ hata: 'Ürün bulunamadı.' }, 404);
    const r = v.hazir ? (HAZIR[v.hazir] ? { s: sablonAl(HAZIR[v.hazir].s).s } : { hata: 'Hazır şablon bulunamadı.' }) : sablonAl(v.sablon || {}); if (r.hata) return j({ hata: r.hata }, 422);
    const S = await sablonlar(env); S[slug] = r.s; await env.SIPARIS.put('baski-sablon', JSON.stringify(S)); return j({ data: { slug, sablon: r.s } }); }
  let m = p.match(/^\/apps\/print\/templates\/([a-z0-9-]{2,160})$/);
  if (m && req.method === 'DELETE') { const S = await sablonlar(env); delete S[m[1]]; await env.SIPARIS.put('baski-sablon', JSON.stringify(S)); return j({ data: { silindi: true } }); }
  if (p === '/apps/print/preview' && req.method === 'POST') { const r = sablonAl(v.sablon || {}); if (r.hata) return j({ hata: r.hata }, 422); const f = baskiFiyat(r.s, { ...A, aktif: true }, v.secim || {}); return f.hata ? j({ hata: f.hata }, 422) : j({ data: f }); }
  if (p === '/apps/print/files' && req.method === 'POST') { const r = await dosyaYukle(req, env, 'magaza', 20); return r.hata ? j({ hata: r.hata }, r.s || 422) : j({ data: r }); }
  m = p.match(/^\/apps\/print\/files\/([a-f0-9]{32})$/); if (m && req.method === 'GET') return dosyaGonder(env, m[1], new URL(req.url).searchParams.get('indir') === '1');
  if (p === '/apps/print/jobs' && req.method === 'GET') { const L = ((await env.SIPARIS.get('baski-isler', 'json')) || []).slice(0, 300), out = [];
    for (const n of L) { const o = await env.SIPARIS.get('siparis:' + n, 'json'); if (!o || !o.baski) continue; out.push({ ...isDisa(o, A), musteri: { ad: (o.musteri || {}).ad, eposta: (o.musteri || {}).eposta, tel: (o.musteri || {}).tel }, odeme: o.odeme, toplam: o.toplam, gecmis: o.baski.gecmis || [], link: isLinki(o), onay_ip: o.baski.onay ? o.baski.onay.ip : null }); }
    return j({ data: out }); }
  m = p.match(/^\/apps\/print\/jobs\/(\d{3,9})$/);
  if (m && req.method === 'POST') { const k = 'siparis:' + m[1], o = await env.SIPARIS.get(k, 'json'); if (!o || !o.baski) return j({ hata: 'İş bulunamadı.' }, 404);
    const B = o.baski, t = new Date().toISOString(); let bildirim = null;
    if (v.islem === 'prova') { if (!/^[a-f0-9]{32}$/.test(v.dosya || '')) return j({ hata: 'Önce prova dosyasını yükleyin.' }, 422); const md = await env.SIPARIS.get('baski-dosya-m:' + v.dosya, 'json'); if (!md) return j({ hata: 'Prova dosyası bulunamadı.' }, 404);
      if (['baskida', 'tamamlandi'].includes(B.durum)) return j({ hata: 'Baskıdaki işe prova gönderilemez.' }, 409);
      B.provalar.push({ id: hex(4), dosya: v.dosya, ad: md.ad, not: metinCok(v.not, 1500).trim(), t }); B.durum = 'prova_gonderildi'; B.onay = null; B.gecmis.push({ t, m: 'Prova ' + B.provalar.length + ' gönderildi' });
      await env.SIPARIS.put(k, JSON.stringify(o));
      const r = await musteriyeYaz(env, o, 'Baskı provanız hazır (#' + o.no + ')', `<h1 style="font-size:21px;margin:0 0 10px">Provanız onayınızı bekliyor</h1><p style="margin:0 0 6px">Merhaba ${ad1(o)},</p><p style="margin:0 0 10px">#${o.no} numaralı siparişinizin baskı provasını hazırladık. Lütfen yazım, renk, ölçü ve yerleşimi kontrol edip onaylayın ya da değişiklik isteyin. Onayınız gelmeden baskıya geçmeyiz.</p><ul style="margin:0 0 10px;padding-left:18px">${isOzet(o)}</ul>${B.provalar[B.provalar.length - 1].not ? `<p style="margin:0 0 10px;padding:12px 14px;background:#f4f6f3;border-radius:10px;white-space:pre-wrap">${esc(B.provalar[B.provalar.length - 1].not)}</p>` : ''}${epostaDugme(isLinki(o), 'Provayı görüntüle ve onayla')}`);
      bildirim = r && r.ok ? 'eposta' : (r && r.hata) || null; }
    else if (v.islem === 'durum') { const d = v.durum; if (!DURUM[d]) return j({ hata: 'durum' }, 422);
      if (['baskida', 'tamamlandi'].includes(d) && ozAcik(A, 'prova') && !B.onay && !v.zorla) return j({ hata: 'Müşteri provayı henüz onaylamadı. Onaysız baskıya almak için “Onaysız baskıya al”ı kullanın.', onay_yok: true }, 409);
      B.durum = d; B.gecmis.push({ t, m: 'Durum: ' + DURUM[d] + (v.zorla && !B.onay ? ' (müşteri onayı olmadan, panelden)' : '') }); await env.SIPARIS.put(k, JSON.stringify(o)); }
    else if (v.islem === 'bildir') { const r = await musteriyeYaz(env, o, 'Baskı işiniz (#' + o.no + ')', `<h1 style="font-size:21px;margin:0 0 10px">Baskı işinizin durumu: ${esc(DURUM[B.durum] || B.durum)}</h1><p style="margin:0 0 6px">Merhaba ${ad1(o)},</p><p style="margin:0 0 10px">${B.durum === 'dosya_bekleniyor' ? `#${o.no} numaralı siparişiniz için baskı dosyanızı bekliyoruz. Aşağıdaki bağlantıdan dosyanızı yükleyebilirsiniz.` : `#${o.no} numaralı siparişinizin baskı işini aşağıdaki bağlantıdan takip edebilirsiniz.`}</p>${epostaDugme(isLinki(o), B.durum === 'dosya_bekleniyor' ? 'Dosyamı yükle' : 'İşimi görüntüle')}`);
      bildirim = r && r.ok ? 'eposta' : (r && r.hata) || 'gönderilemedi'; B.gecmis.push({ t, m: 'Müşteriye iş bağlantısı gönderildi' + (bildirim === 'eposta' ? '' : ' (gönderilemedi)') }); await env.SIPARIS.put(k, JSON.stringify(o)); }
    else if (v.islem === 'not') { const n = metinCok(v.not, 1000).trim(); if (!n) return j({ hata: 'Not yazın.' }, 422); B.gecmis.push({ t, m: 'Not: ' + n }); await env.SIPARIS.put(k, JSON.stringify(o)); }
    else return j({ hata: 'işlem' }, 422);
    return j({ data: { ...isDisa(o, A), gecmis: B.gecmis, link: isLinki(o), bildirim } }); }
  if (p === '/apps/print/quotes' && req.method === 'GET') return j({ data: (await env.SIPARIS.get('baski-teklifler', 'json')) || [] });
  m = p.match(/^\/apps\/print\/quotes\/([a-z0-9]{6,30})$/);
  if (m && req.method === 'PUT') { const L = (await env.SIPARIS.get('baski-teklifler', 'json')) || [], x = L.find((y) => y.id === m[1]); if (!x) return j({ hata: 'Teklif bulunamadı.' }, 404);
    if (v.sil) { L.splice(L.indexOf(x), 1); await env.SIPARIS.put('baski-teklifler', JSON.stringify(L)); return j({ data: L }); }
    if (['yeni', 'yanitlandi', 'kabul', 'kapandi'].includes(v.durum)) x.durum = v.durum;
    let bildirim = null;
    if (v.gonder) { const fiyat = yuv(sayi(v.fiyat)); if (!(fiyat > 0)) return j({ hata: 'Teklif fiyatını yazın.' }, 422); const link = /^https:\/\/[^\s"'<>]+$/.test(String(v.link || '')) ? String(v.link) : '';
      x.yanit = { fiyat, not: metinCok(v.not, 2000).trim(), sure: metin(v.sure, 60), gecerlilik: metin(v.gecerlilik, 40), link, t: new Date().toISOString() }; x.durum = 'yanitlandi';
      const r = await pazarlamaEpostasi(env, { kime: x.eposta, konu: 'Fiyat teklifiniz: ' + (x.urun || 'özel baskı işi'), alt: '', govde: `<h1 style="font-size:21px;margin:0 0 10px">Fiyat teklifiniz hazır</h1><p style="margin:0 0 6px">Merhaba ${esc(String(x.ad).split(' ')[0])},</p><p style="margin:0 0 10px">${esc(x.urun || 'İşiniz')} için hazırladığımız teklif:</p><p style="margin:0 0 10px;font-size:22px;font-weight:bold;color:#1d6b34">${tl(fiyat)} <span style="font-size:13px;font-weight:normal;color:#4a5560">KDV dahil</span></p>${x.yanit.sure ? `<p style="margin:0 0 6px">Üretim süresi: <b>${esc(x.yanit.sure)}</b></p>` : ''}${x.yanit.gecerlilik ? `<p style="margin:0 0 6px">Teklif geçerliliği: <b>${esc(x.yanit.gecerlilik)}</b></p>` : ''}${x.yanit.not ? `<p style="margin:10px 0;padding:12px 14px;background:#f4f6f3;border-radius:10px;white-space:pre-wrap">${esc(x.yanit.not)}</p>` : ''}${link ? epostaDugme(link, 'Teklifi onayla ve öde') : '<p style="margin:10px 0 0">Teklifi onaylamak için bu e-postayı yanıtlamanız yeterli.</p>'}` });
      bildirim = r && r.ok ? 'eposta' : (r && r.hata) || 'gönderilemedi'; }
    await env.SIPARIS.put('baski-teklifler', JSON.stringify(L)); return j({ data: { ...x, bildirim } }); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
