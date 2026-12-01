// Uygulamalar › Baskı ve Promosyon Stüdyosu (matbaa, reklam ve promosyon ürünleri)
// KV "app:baski" { aktif, kurulu, ozellik:{ yapilandirici, dosya, prova, teklif, teslim, acil, tekrar }, sure_gun, acil_yuzde, acil_gun, dosya_max_mb,
//     tatil:[YYYY-MM-DD], prova_metni, tasma_notu, teklif_baslik, teklif_metni }
//    "baski-sablon" { <slug>: şablon }  şablon: { mod:'kademe'|'m2', kademeler:[{adet,fiyat}], m2:{fiyat,min_ucret,en_min,en_max,boy_min,boy_max,adet_max},
//       secenekler:[{id,baslik,aciklama,zorunlu,degerler:[{ad,tip:'yuzde'|'birim'|'sabit'|'m2',deger}]}], dosya:'zorunlu'|'istege'|'yok',
//       olcu:{en,boy} (cm, DPI uyarısı), sure_gun, acil, not_alani, birim_ad, aciklama,
//       P1: kademeler[].fiyat null = fiyatı girilmemiş (satışa kapalı, teklif), secenekler[].kosul / degerler[].kosul {grupId:[değer]} (kural motoru),
//       degerler[].gun (üretim iş günü), degerler[].uyari, degerler[].olcu [en,boy], fiyat_tablosu {gruplar:[grupId], satirlar:{'d1|d2':[{adet,fiyat}]}},
//       akis 'sepette'|'once_odeme' (yoksa 'sepette' = eski davranış), tasarim {acik,tip:'sabit'|'yuzde',ucret,aciklama}, doviz 'USD'… (kur-uygulanan ile TL), kdv }
//    "baski-dosya:<id>" (ikili dosya), "baski-dosya-m:<id>" { ad, boyut, tip, t, kaynak, no? }
//    "baski-isler" [sipariş no], sipariş kaydında o.baski { durum, token, provalar:[{id,dosya,ad,not,t}], revizeler:[{t,not}], onay:{t,ip,ad}, ek_dosyalar, gecmis }
//    "baski-teklifler" [{ id, ad, eposta, tel, urun, adet, olcu, aciklama, dosyalar, t, durum, yanit:{fiyat,not,link,t} }]
//    P1 ayar: kesim_saat (TSİ, boş=eski davranış), kdv_gosterim 'dahil'|'haric', kdv_anahtar, kdv_orani, hatirlatma (dosya bekleyen işe 24 ve 72 saatte e-posta)
// Sepet: kişiselleştirme altyapısı ("slug|seçenek~p<iz>", seçimler ödemede kisisel[anahtar].secim.baski); fiyat her zaman sunucuda yeniden hesaplanır.
import { pazarlamaEpostasi, epostaDugme, ayarOku } from './eposta.js';
import { uyeOturum } from './uye-api.js';
import { ipAgi } from './canli.js';
import { guvenliMetin } from './temizlik.js';
import { urunDisa, birimFiyat, kdvOrani } from './katalog-api.js';
import { BASKI_JS, BASKI_IS_SAYFA, TEKLIF_SAYFA } from './baski-site.js';
import { baskiMotor, baskiDurum, baskiKademeler, baskiTeslim, baskiDosyaUyari } from './baski-cekirdek.js';
import { HAZIR, hazirOzet } from './baski-hazir.js';
import { dizinEkle, dizinIdler, dizinAnahtar, dizinGecis } from './dizin.js';
// Dizinler (dizin.js): "baski-is:<ters>:<no>" (eski "baski-isler" dizisi bir kez aktarılır), "baski-tk:<ters>:<id>" = teklif kaydı JSON (eski "baski-teklifler" dizisi bir kez aktarılır)
const DI = 'baski-is:', DT = 'baski-tk:';
async function isNolari(env, sinir) { try { await dizinGecis(env, DI, 'baski-isler', async (no) => ((await env.SIPARIS.get('siparis:' + no, 'json')) || {}).tarih); } catch (e) {} return [...new Set(await dizinIdler(env, DI, sinir))]; }
async function tkGecis(env) { const b = 'dizin-v2:' + DT; if (await env.SIPARIS.get(b)) return; const L = (await env.SIPARIS.get('baski-teklifler', 'json')) || []; let yedek = Date.now() - 1000;
  for (const x of L) if (x && x.id) await dizinEkle(env, DT, x.id, x.t || new Date(yedek -= 1000).toISOString(), JSON.stringify(x)); await env.SIPARIS.put(b, new Date().toISOString()); }
// Eski Baskı teklif istekleri (en yeni önce). Fiyat teklifleri modülü bunları içe alır.
export async function baskiTeklifleri(env, sinir = 400) { try { await tkGecis(env); } catch (e) {} let cursor; const out = [];
  do { const r = await env.SIPARIS.list({ prefix: DT, limit: Math.min(1000, sinir - out.length), cursor }); const V = await Promise.all(r.keys.map((k) => env.SIPARIS.get(k.name, 'json'))); V.forEach((x) => { if (x) out.push(x); }); cursor = r.list_complete ? null : r.cursor; } while (cursor && out.length < sinir);
  return out; }
const esitMi = (a, b) => { a = String(a ?? ''); b = String(b ?? ''); if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }; // sabit zamanlı karşılaştırma
export { HAZIR };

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
  faydalar: ['Kâğıt, gramaj, baskı yüzü, selefon, baskı yeri ve tekniğine göre fiyat ürün sayfasında anında hesaplanır', '26 hazır ürün şablonu (kartvizit, broşür, sticker, bayrak, kupa, tekstil…): tek tıkla uygulayın, fiyatlarınızı girin', 'Seçenekler arası kurallar (ofset seçilince ebat daralır, yön seçilince renk belirlenir) ve kombinasyon fiyat tablosu (CSV ile yükle/indir)', 'Adet kademeleri (100, 250, 500…) ya da m² ile fiyatlandırma; özel ölçü sınırları', 'Müşteri baskı dosyasını yükler; düşük çözünürlük ve taşma payı için uyarı alır', 'Prova onayı: onaylanmayan iş baskıya girmez, onay zamanı ve kişisi kaydedilir', 'Standart dışı işler için teklif iste; tekliften ödeme linkiyle satış', 'Tahmini teslim tarihi, ücretli acil üretim ve tek tıkla tekrar sipariş'],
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
  kesim_saat: null, kdv_gosterim: 'dahil', kdv_anahtar: false, kdv_orani: 20, hatirlatma: true,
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

// ---------- Hazır şablonlar: baski-hazir.js ----------
// Döviz şablonu: tutarlar dövizdir; kur uygulamasının son uyguladığı etkin kurla (kur-uygulanan) TL'ye çevrilir. Kur uygulaması kapalıysa ya da kur yoksa satılmaz.
export async function baskiOran(env, sab) {
  if (!sab || !sab.doviz) return 1;
  try { const a = (await env.SIPARIS.get('app:kur', 'json')) || {}; if (!a.aktif) return null; const U = (await env.SIPARIS.get('kur-uygulanan', 'json')) || {}; const v = +(U.kurlar || {})[sab.doviz]; return v > 0 ? v : null; } catch (e) { return null; }
}

// ---------- Şablon doğrulama ----------
export function sablonAl(v, opt = {}) {
  const s = {}, H = (m) => ({ hata: m }), fy = (x) => (x === '' || x == null || !(sayi(x) > 0) ? null : yuv(sayi(x)));
  s.mod = v.mod === 'm2' ? 'm2' : 'kademe';
  s.aciklama = metin(v.aciklama, 160); s.birim_ad = metin(v.birim_ad, 20) || 'adet';
  s.kademeler = (Array.isArray(v.kademeler) ? v.kademeler : []).slice(0, 20).map((k) => ({ adet: Math.round(sayi(k.adet)), fiyat: fy(k.fiyat) })).filter((k) => k.adet > 0);
  s.kademeler = [...new Map(s.kademeler.map((k) => [k.adet, k])).values()].sort((a, b) => a.adet - b.adet);
  if (s.mod === 'm2') { const m = v.m2 || {};
    s.m2 = { fiyat: fy(m.fiyat), min_ucret: yuv(Math.max(0, sayi(m.min_ucret))), en_min: Math.max(1, sayi(m.en_min) || 10), en_max: Math.max(1, sayi(m.en_max) || 300), boy_min: Math.max(1, sayi(m.boy_min) || 10), boy_max: Math.max(1, sayi(m.boy_max) || 300), adet_max: Math.max(1, Math.min(1000, Math.round(sayi(m.adet_max)) || 50)) };
    if (s.m2.en_min > s.m2.en_max || s.m2.boy_min > s.m2.boy_max) return H('En az ölçü en çok ölçüden büyük olamaz.'); }
  s.secenekler = (Array.isArray(v.secenekler) ? v.secenekler : []).slice(0, 20).map((g, i) => ({
    id: String(g.id || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'g' + i + hex(2), baslik: metin(g.baslik, 60), aciklama: metin(g.aciklama, 160), zorunlu: g.zorunlu !== false, _kosul: g.kosul,
    degerler: (Array.isArray(g.degerler) ? g.degerler : []).slice(0, 40).map((d) => { const x = { ad: metin(d.ad, 60), tip: ['yuzde', 'birim', 'sabit', 'm2'].includes(d.tip) ? d.tip : 'sabit', deger: yuv(sayi(d.deger)) };
      if (d.gun !== '' && d.gun != null && sayi(d.gun) >= 0) x.gun = Math.min(90, Math.round(sayi(d.gun))); const u = metin(d.uyari, 200).trim(); if (u) x.uyari = u;
      if (Array.isArray(d.olcu) && sayi(d.olcu[0]) > 0 && sayi(d.olcu[1]) > 0) x.olcu = [yuv(sayi(d.olcu[0])), yuv(sayi(d.olcu[1]))]; if (d.kosul) x._kosul = d.kosul; return x; }).filter((d) => d.ad),
  })).filter((g) => g.baslik && g.degerler.length);
  if (new Set(s.secenekler.map((g) => g.id)).size !== s.secenekler.length) s.secenekler.forEach((g, i) => { g.id = g.id + '_' + i; });
  for (const g of s.secenekler) { if (new Set(g.degerler.map((d) => d.ad)).size !== g.degerler.length) return H(`“${g.baslik}” grubunda aynı adlı değer var.`);
    if (s.mod !== 'm2' && g.degerler.some((d) => d.tip === 'm2')) return H(`“${g.baslik}”: m² başına ek ücret yalnız m² ile fiyatlanan ürünlerde kullanılabilir.`);
    if (g.degerler.some((d) => d.tip === 'yuzde' && (d.deger < -90 || d.deger > 500))) return H(`“${g.baslik}”: yüzde ek ücret −90 ile 500 arasında olmalı.`); }
  // Kurallar: yalnız var olan grup ve değerlere; kendine bağlı koşul olmaz
  const GD = Object.fromEntries(s.secenekler.map((g) => [g.id, new Set(g.degerler.map((d) => d.ad))]));
  const kos = (k, oz) => { if (!k || typeof k !== 'object') return null; const o = {}; for (const [gid, L] of Object.entries(k).slice(0, 6)) { if (gid === oz || !GD[gid] || !Array.isArray(L)) continue; const l = [...new Set(L.map((x) => metin(x, 60)).filter((x) => GD[gid].has(x)))].slice(0, 40); if (l.length) o[gid] = l; } return Object.keys(o).length ? o : null; };
  for (const g of s.secenekler) { const k = kos(g._kosul, g.id); delete g._kosul; if (k) g.kosul = k; for (const d of g.degerler) { const kd = kos(d._kosul, g.id); delete d._kosul; if (kd) d.kosul = kd; } }
  // Kombinasyon fiyat tablosu
  const ft = v.fiyat_tablosu;
  if (ft && Array.isArray(ft.gruplar) && ft.gruplar.length && s.mod !== 'm2') { const gr = [...new Set(ft.gruplar.map(String))].filter((x) => GD[x]).slice(0, 4);
    if (gr.length) { const sat = {}; let n = 0;
      for (const [an, L] of Object.entries(ft.satirlar || {})) { if (n >= 3000) break; const p = String(an).split('|'); if (p.length !== gr.length || p.some((x, i) => !GD[gr[i]].has(x))) continue;
        const rows = [...new Map((Array.isArray(L) ? L : []).slice(0, 20).map((k) => ({ adet: Math.round(sayi(k.adet)), fiyat: fy(k.fiyat) })).filter((k) => k.adet > 0).map((k) => [k.adet, k])).values()].sort((a, b) => a.adet - b.adet);
        if (rows.length) { sat[p.join('|')] = rows; n++; } }
      if (n) s.fiyat_tablosu = { gruplar: gr, satirlar: sat }; } }
  if (s.mod === 'kademe' && !s.kademeler.length && !s.fiyat_tablosu) return H('En az bir adet kademesi girin (ör. 100 adet – 250 TL) ya da fiyat tablosu oluşturun.');
  s.dosya = ['zorunlu', 'istege', 'yok'].includes(v.dosya) ? v.dosya : 'istege';
  s.akis = v.akis === 'once_odeme' ? 'once_odeme' : 'sepette';
  const o = v.olcu || {}; s.olcu = sayi(o.en) > 0 && sayi(o.boy) > 0 ? { en: yuv(sayi(o.en)), boy: yuv(sayi(o.boy)) } : null;
  s.sure_gun = v.sure_gun === '' || v.sure_gun == null ? null : Math.max(0, Math.min(90, Math.round(sayi(v.sure_gun))));
  s.acil = !!v.acil; s.not_alani = v.not_alani !== false;
  const t = v.tasarim || {}; s.tasarim = { acik: !!t.acik, tip: t.tip === 'yuzde' ? 'yuzde' : 'sabit', ucret: t.ucret === '' || t.ucret == null ? null : Math.max(0, yuv(sayi(t.ucret))), aciklama: metin(t.aciklama, 200) };
  if (s.tasarim.acik && s.tasarim.ucret == null) { if (opt.onizleme) s.tasarim.ucret = 0; else return H('Tasarım hizmeti açıkken ücretini girin (ücretsizse 0 yazın).'); } // önizlemede boş ücret 0 sayılır
  s.doviz = /^[A-Z]{3}$/.test(String(v.doviz || '')) && v.doviz !== 'TRY' ? String(v.doviz) : null;
  s.kdv = v.kdv === '' || v.kdv == null ? null : Math.max(0, Math.min(30, Math.round(sayi(v.kdv))));
  return { s };
}
// Fiyatı girilmemiş yerler (panel uyarısı; satış bunlarda kapalıdır)
export function fiyatsizlar(s) { const L = []; if (s.mod === 'm2') { if (!(s.m2 && s.m2.fiyat > 0)) L.push('m² fiyatı'); return L; }
  if (s.fiyat_tablosu) { for (const [an, R] of Object.entries(s.fiyat_tablosu.satirlar)) for (const k of R) if (!(k.fiyat > 0)) L.push(an + ' · ' + k.adet); }
  else for (const k of s.kademeler) if (!(k.fiyat > 0)) L.push(k.adet + ' ' + (s.birim_ad || 'adet')); return L; }

// ---------- Fiyat (saf; sitede aynı algoritma çalışır, sunucu sonucu geçerlidir) ----------
export function baskiFiyat(sab, A, sec, oran = 1) {
  sec = sec && typeof sec === 'object' ? { ...sec } : {}; sec.not = metinCok(sec.not, 500).trim(); A = A || VARS;
  return baskiMotor(sab, A, sec, oran);
}
// İş günü ekle (hafta sonu ve tatil atlanır)
export function isGunu(gun, tatil, bas, kesim = null) { return baskiTeslim(gun, tatil, kesim, bas); }

// Sipariş kaydı (siparis-api.js): '~' anahtarlı satırda kişiselleştirme seti yoksa çağrılır. b = birimFiyat(anahtar) (taban fiyat)
// Sipariş kaydı: baskı şablonu tanımlı ve yapılandırıcı açık ürün yapılandırıcısız (düz anahtarla) sipariş edilemez
export async function baskiZorunlu(env, slug) { const A = await baskiAyar(env); if (!ozAcik(A, 'yapilandirici')) return false; return !!(await sablonlar(env))[String(slug)]; }
export async function baskiHesapla(env, anahtar, secim, b) {
  const A = await baskiAyar(env); if (!ozAcik(A, 'yapilandirici')) return { hata: 'Baskı siparişi şu an alınamıyor; ürünü sepetten çıkarıp yeniden ekleyin.' };
  if (!b) return { hata: 'Ürün satışta değil.' };
  const slug = String(anahtar).split('~')[0].split('|')[0], sab = (await sablonlar(env))[slug]; if (!sab) return { hata: 'Kişiselleştirilmiş ürünün seçimleri bulunamadı; ürünü sepete yeniden ekleyin.' };
  const oran = await baskiOran(env, sab); if (sab.doviz && !oran) return { hata: 'Ürünün kur bilgisi şu an alınamıyor; lütfen biraz sonra tekrar deneyin.' };
  const s = (secim && secim.baski) || secim || {}, r = baskiFiyat(sab, A, s, oran || 1); if (r.hata) return r;
  const dosyaVar = ozAcik(A, 'dosya') && sab.dosya !== 'yok', ids = dosyaVar ? [...new Set((Array.isArray(s.dosyalar) ? s.dosyalar : []).map((x) => String(x && x.id || x)).filter((x) => /^[a-f0-9]{32}$/.test(x)))].slice(0, 10) : [];
  const dosyalar = []; for (const id of ids) { const m = await env.SIPARIS.get('baski-dosya-m:' + id, 'json'); if (m) dosyalar.push({ id, ad: m.ad, boyut: m.boyut, uyari: baskiDosyaUyari(m.olcum, r.olcu) }); }
  // Tasarım hizmeti istenirse müşteri dosyası beklenmez (logo / örnek isteğe bağlı); "önce ödeme" akışında dosya ödemeden sonra iş sayfasından gelir
  const gerek = dosyaVar && !r.tasarim, onceOdeme = sab.akis === 'once_odeme';
  if (gerek && !onceOdeme && sab.dosya === 'zorunlu' && !dosyalar.length) return { hata: 'Baskı dosyanızı yükleyin.' };
  const sonra = gerek && !dosyalar.length;
  const satir = r.satir.map((x) => ({ baslik: x.baslik, deger: x.deger, fiyat: x.fiyat }));
  if (dosyalar.length) satir.push({ baslik: 'Dosya', deger: dosyalar.map((d) => d.ad).join(', ').slice(0, 300), fiyat: 0 }); else if (sonra) satir.push({ baslik: 'Dosya', deger: onceOdeme ? 'Ödemeden sonra yüklenecek' : 'Sonra gönderilecek', fiyat: 0 });
  const sure = r.acil ? +A.acil_gun || 1 : r.gun != null ? r.gun : sab.sure_gun ?? A.sure_gun;
  return { toplam: r.toplam, ek: yuv(r.toplam - b.price), ozet: r.ozet, satir,
    baski: { slug, mod: sab.mod, adet: r.qty, en: sab.mod === 'm2' ? yuv(sayi(s.en)) : undefined, boy: sab.mod === 'm2' ? yuv(sayi(s.boy)) : undefined, secim: r.secim, acil: r.acil, not: r.not, dosyalar, dosya_gerek: gerek, dosya_sonra: sonra, toplam: r.toplam, sure_gun: sure,
      tasarim: r.tasarim || undefined, akis: sab.akis || 'sepette', olcu: r.olcu || undefined, uyarilar: r.uyarilar && r.uyarilar.length ? r.uyarilar : undefined, doviz: sab.doviz ? { kod: sab.doviz, oran } : undefined } };
}
// Bir kalemin dosyası tamam mı (sepette yüklenen, iş sayfasından o kaleme ya da kalem belirtmeden eklenen)
const kalemTamam = (o, x, i) => !x.baski.dosya_gerek || (x.baski.dosyalar || []).length || (o.baski.ek_dosyalar || []).some((d) => d.kalem == null || d.kalem === i);
// Sipariş KV'ye yazılmadan hemen önce (siparis-api.js): iş kaydı ve dizin
export async function baskiSiparis(env, kayit) {
  const B = (kayit.kalemler || []).filter((x) => x.baski); if (!B.length) return;
  const A = await baskiAyar(env), eksik = B.some((x) => x.baski.dosya_gerek && !x.baski.dosyalar.length), t = new Date().toISOString(), tasarim = B.some((x) => x.baski.tasarim);
  const durum = eksik ? 'dosya_bekleniyor' : ozAcik(A, 'prova') ? 'prova_hazirlaniyor' : 'onaylandi', sure = Math.max(...B.map((x) => +x.baski.sure_gun || 0));
  kayit.baski = { durum, token: hex(16), provalar: [], revizeler: [], onay: null, ek_dosyalar: [], teslim: baskiTeslim(sure, A.tatil, A.kesim_saat), tasarim: tasarim || undefined, gecmis: [{ t, m: 'İş oluşturuldu: ' + DURUM[durum] + (tasarim ? ' · tasarım hizmeti istendi' : '') }] };
  try { await dosyaKalici(env, B.flatMap((x) => (x.baski.dosyalar || []).map((d) => d.id))); } catch (e) {}
  await dizinEkle(env, DI, kayit.no, kayit.tarih || t);
}
// Zamanlanmış görev (saatlik): dosyası gelmeyen işlere hatırlatma (24 ve 72 saat). İşlem e-postasıdır; en çok 2 kez, iptal/ödenmemiş işe gitmez.
export async function baskiHatirlat(env, simdi = Date.now()) {
  const A = await baskiAyar(env, true); if (!ozAcik(A, 'dosya') || A.hatirlatma === false) return 0;
  const L = await isNolari(env, 400); let n = 0;
  for (const no of L) { if (n >= 20) break; const k = 'siparis:' + no, o = await env.SIPARIS.get(k, 'json'); if (!o || !o.baski || o.baski.durum !== 'dosya_bekleniyor') continue;
    if (['iptal', 'iade', 'odeme_bekleniyor'].includes(o.durum)) continue; const B = o.baski, sayac = +B.hatirlatma || 0; if (sayac >= 2) continue;
    const gecen = (simdi - Date.parse(B.gecmis && B.gecmis[0] ? B.gecmis[0].t : o.tarih)) / 3600e3; if (gecen < (sayac ? 72 : 24)) continue;
    const r = await musteriyeYaz(env, o, 'Baskı dosyanızı bekliyoruz (#' + o.no + ')', `<h1 style="font-size:21px;margin:0 0 10px">Baskı dosyanızı bekliyoruz</h1><p style="margin:0 0 6px">Merhaba ${ad1(o)},</p><p style="margin:0 0 10px">#${o.no} numaralı siparişinizin üretimine başlayabilmemiz için baskı dosyanız gerekiyor. Dosyanızı aşağıdaki bağlantıdan birkaç dakikada yükleyebilirsiniz; tahmini kargo tarihi dosyanız onaylandıktan sonra kesinleşir.</p><ul style="margin:0 0 10px;padding-left:18px">${isOzet(o)}</ul>${epostaDugme(isLinki(o), 'Dosyamı yükle')}<p style="margin:12px 0 0;font-size:13px;color:#4a5560">Dosyanız hazır değilse bu e-postayı yanıtlayarak bize yazabilirsiniz.</p>`);
    B.hatirlatma = sayac + 1; B.gecmis.push({ t: new Date(simdi).toISOString(), m: 'Dosya hatırlatması gönderildi (' + B.hatirlatma + '. kez)' + (r && r.ok ? '' : ' (gönderilemedi)') });
    await env.SIPARIS.put(k, JSON.stringify(o)); n++; }
  return n;
}

// ---------- E-posta ----------
const isLinki = (o) => SITE + '/baski/is/' + o.no + '/' + o.baski.token;
async function musteriyeYaz(env, o, konu, govde) { const e = o.musteri && o.musteri.eposta; if (!EPOSTA.test(e || '')) return { ok: false, hata: 'Müşterinin e-postası yok' }; return pazarlamaEpostasi(env, { kime: e, konu, govde, alt: '' }); }
async function magazayaYaz(env, konu, govde) { try { const a = await ayarOku(env), k = a.bildirim || a.gonderen || a.kullanici; if (EPOSTA.test(k || '')) await pazarlamaEpostasi(env, { kime: k, konu, govde, alt: '' }); } catch (e) {} }
const ad1 = (o) => esc(String((o.musteri && o.musteri.ad) || '').split(' ')[0]);
const isOzet = (o) => (o.kalemler || []).filter((x) => x.baski).map((x) => `<li>${esc(x.ad)}</li>`).join('');

// ---------- Mağaza tarafı ----------
// Ürün sayfası / Hesabım <head> eki: yapılandırıcı verisi ve betik
export async function baskiKatman(env, p, slug, ctx = {}) {
  try {
    const A = await baskiAyar(env); if (!A.aktif) return '';
    if (p === '/tohumexpress-hesabim.html') return ozAcik(A, 'tekrar') ? '<script src="/baski.js" defer></script>' : '';
    if (p !== '/tohumexpress-urun.html' || !slug) return '';
    const sab = (await sablonlar(env))[slug]; if (!sab && !ozAcik(A, 'teklif')) return '';
    const oran = sab ? await baskiOran(env, sab) : 1;
    const V = { s: slug, sab: sab && ozAcik(A, 'yapilandirici') ? sab : null, o: A.ozellik, acil_yuzde: A.acil_yuzde, acil_gun: A.acil_gun, sure: A.sure_gun, tatil: A.tatil, max: Math.min(20, +A.dosya_max_mb || 20), tasma: A.tasma_notu, tb: A.teklif_baslik,
      kesim: A.kesim_saat, kdv: { g: A.kdv_gosterim === 'haric' ? 'haric' : 'dahil', anahtar: !!A.kdv_anahtar, oran: kdvSec(slug, sab, A, ctx) }, oran: oran || 0 };
    if (!V.sab && !ozAcik(A, 'teklif')) return '';
    return '<script>window.TE_BASKI=' + JSON.stringify(V).replace(/</g, '\\u003c') + ';</script><script src="/baski.js" defer></script>';
  } catch (e) { return ''; }
}
function dosyaAdi(h) { let a = ''; try { a = decodeURIComponent(h || ''); } catch (e) { a = h || ''; } a = a.replace(/[\\/]/g, '_').replace(/[\u0000-\u001f<>"]/g, '').trim().slice(-120); return a || 'dosya'; }
const GECICI_TTL = 30 * 86400;
// +KDV gösteriminde oran: ürünün kendi KDV'si (katalog/ürün ayarı) → şablon → Baskı ayarı. Sipariş satırı ürünün KDV'siyle yazıldığından görünen net = sipariş neti.
export function kdvSec(slug, sab, A, ctx = {}) {
  // Sipariş satırı ürünün KDV'sini (kdvOrani: ürün ayarı → yayın verisi → %20) kullanır; katalog varsa aynı kaynak
  if (slug && ctx.K && ctx.BASE) { try { return +kdvOrani(slug, ctx.BASE, ctx.K); } catch (e) {} }
  if (sab && sab.kdv != null) return +sab.kdv;
  return +A.kdv_orani || 0;
}
// Siparişe, işe ya da teklife bağlanan dosyanın saklama süresini 400 güne uzatır
export async function dosyaKalici(env, ids) {
  for (const id of [...new Set(ids || [])].slice(0, 30)) { if (!/^[a-f0-9]{32}$/.test(String(id))) continue;
    const m = await env.SIPARIS.get('baski-dosya-m:' + id, 'json'); if (!m || m.kalici) continue; const r = await env.SIPARIS.getWithMetadata('baski-dosya:' + id, 'arrayBuffer'); if (!r || !r.value) continue;
    await env.SIPARIS.put('baski-dosya:' + id, r.value, { expirationTtl: 400 * 86400, metadata: r.metadata || { ad: m.ad, tip: m.tip } }); m.kalici = true; await env.SIPARIS.put('baski-dosya-m:' + id, JSON.stringify(m), { expirationTtl: 400 * 86400 }); }
}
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
  const olcum = dosyaOlcum(new Uint8Array(buf), uz), m = { ad, boyut: buf.byteLength, tip, t: new Date().toISOString(), kaynak, olcum: olcum || undefined };
  const ttl = kaynak === 'musteri' ? GECICI_TTL : 400 * 86400; // siparişe/işe bağlanmamış müşteri yüklemesi kısa ömürlü; bağlanınca dosyaKalici ile uzatılır
  await env.SIPARIS.put('baski-dosya:' + id, buf, { expirationTtl: ttl, metadata: { ad, tip } }); await env.SIPARIS.put('baski-dosya-m:' + id, JSON.stringify(m), { expirationTtl: ttl });
  return { id, ad, boyut: buf.byteLength, tip, olcum };
}
// Abartısız ön kontrol: görselde piksel ve renk modu, PDF'te ilk sayfa ölçüsü (MediaBox, mm) ve sayfa sayısı. Düzeltme yapılmaz, yalnız uyarı üretilir.
export function dosyaOlcum(b, uz) {
  try {
    if (uz === 'png' && b.length > 24) return { px: [(b[16] << 24 | b[17] << 16 | b[18] << 8 | b[19]) >>> 0, (b[20] << 24 | b[21] << 16 | b[22] << 8 | b[23]) >>> 0], renk: 'RGB' };
    if (uz === 'jpg' || uz === 'jpeg') { let i = 2; while (i + 9 < b.length && i < 2e6) { if (b[i] !== 0xff) { i++; continue; } const mk = b[i + 1], ln = b[i + 2] << 8 | b[i + 3];
        if (mk >= 0xc0 && mk <= 0xcf && mk !== 0xc4 && mk !== 0xc8 && mk !== 0xcc) return { px: [b[i + 7] << 8 | b[i + 8], b[i + 5] << 8 | b[i + 6]], renk: b[i + 9] === 4 ? 'CMYK' : b[i + 9] === 1 ? 'GRİ' : 'RGB' };
        if (mk === 0xd8 || (mk >= 0xd0 && mk <= 0xd7)) { i += 2; continue; } i += 2 + ln; } return null; }
    if (uz === 'pdf') { const n = Math.min(b.length, 4e6); let t = ''; for (let i = 0; i < n; i += 32768) t += String.fromCharCode.apply(null, b.subarray(i, Math.min(n, i + 32768)));
      const m = t.match(/\/MediaBox\s*\[\s*(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)\s*\]/), sy = (t.match(/\/Type\s*\/Page(?!s)/g) || []).length;
      const o = {}; if (m) { const w = Math.abs(+m[3] - +m[1]), h = Math.abs(+m[4] - +m[2]); if (w > 0 && h > 0) o.mm = [Math.round(w * 25.4 / 72 * 10) / 10, Math.round(h * 25.4 / 72 * 10) / 10]; } if (sy) o.sayfa = sy; return Object.keys(o).length ? o : null; }
  } catch (e) {}
  return null;
}
async function dosyaGonder(env, id, indir) {
  if (!/^[a-f0-9]{32}$/.test(id || '')) return new Response('Bulunamadı', { status: 404 });
  const r = await env.SIPARIS.getWithMetadata('baski-dosya:' + id, 'arrayBuffer'); if (!r || !r.value) return new Response('Dosya bulunamadı ya da süresi doldu.', { status: 404 });
  const md = r.metadata || {}, tip = md.tip || 'application/octet-stream', gor = !indir && /^image\/(png|jpeg|webp)$|^application\/pdf$/.test(tip);
  return new Response(r.value, { headers: { 'Content-Type': tip, 'Content-Disposition': (gor ? 'inline' : 'attachment') + "; filename*=UTF-8''" + encodeURIComponent(md.ad || 'dosya'), 'Cache-Control': 'private, max-age=0', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox" } });
}
// Sipariş anındaki "Dosya: Ödemeden sonra yüklenecek" satırı iş güncellendikçe güncel durumu göstersin
const dosyaSatiri = (o, x, i) => { const S = (x.kisisel || []).slice(), k = S.findIndex((y) => y.baslik === 'Dosya'); if (k < 0) return S;
  const D = [...(x.baski.dosyalar || []), ...(o.baski.ek_dosyalar || []).filter((d) => d.kalem == null || d.kalem === i)];
  if (D.length) S[k] = { ...S[k], deger: D.map((d) => d.ad).join(', ').slice(0, 300) + ' · alındı' }; else if (x.baski.tasarim) S[k] = { ...S[k], deger: 'Tasarım hizmeti (dosya beklenmiyor)' };
  return S; };
const isDisa = (o, A) => ({ no: o.no, tarih: o.tarih, durum: o.baski.durum, durum_ad: DURUM[o.baski.durum] || o.baski.durum, siparis_durum: o.durum, teslim: o.baski.teslim,
  kalemler: (o.kalemler || []).filter((x) => x.baski).map((x, i) => ({ i, ad: x.ad, adet: x.adet, satir: dosyaSatiri(o, x, i), dosyalar: x.baski.dosyalar || [], dosya_gerek: !!x.baski.dosya_gerek, tamam: !!kalemTamam(o, x, i), tasarim: !!x.baski.tasarim, uyarilar: x.baski.uyarilar || [] })), ek_dosyalar: o.baski.ek_dosyalar || [], tasarim: !!o.baski.tasarim,
  provalar: (o.baski.provalar || []).map((p) => ({ id: p.dosya, ad: p.ad, not: p.not, t: p.t })), revizeler: o.baski.revizeler || [], onay: o.baski.onay ? { t: o.baski.onay.t, ad: o.baski.onay.ad } : null,
  prova_acik: ozAcik(A, 'prova'), dosya_acik: ozAcik(A, 'dosya'), prova_metni: A.prova_metni, tasma: A.tasma_notu, max: Math.min(20, +A.dosya_max_mb || 20) });
async function isBul(env, no, token) { const n = String(no).replace(/\D/g, ''), o = n ? await env.SIPARIS.get('siparis:' + n, 'json') : null; if (!o || !o.baski || !token || !esitMi(o.baski.token, String(token))) return null; return o; }

export async function baskiPublic(req, env, p, j, url, BASE, katalog) {
  if (p === '/baski.js') return new Response(BASKI_JS, { headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
  if (!(p.startsWith('/api/baski/') || p.startsWith('/baski/') || p === '/teklif-iste')) return null;
  const A = await baskiAyar(env); const kapali = () => j({ hata: 'Bu özellik şu an kapalı.' }, 403);
  if (p === '/teklif-iste') { if (!ozAcik(A, 'teklif')) return new Response('Bulunamadı', { status: 404 });
    const mx = String(Math.min(20, +A.dosya_max_mb || 20)); return new Response(TEKLIF_SAYFA.replace('__BASLIK__', () => esc(A.teklif_baslik)).replace('__METIN__', () => esc(A.teklif_metni)).replace('__DOSYA__', ozAcik(A, 'dosya') ? '1' : '').replace(/__MAX__/g, mx).replace('__TS__', String(Date.now())), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } }); }
  if (p === '/api/baski/dosya') { if (req.method !== 'POST') return j({ hata: 'yöntem' }, 405); if (!A.aktif || !(ozAcik(A, 'dosya'))) return kapali();
    const bl = +req.headers.get('content-length') || 0; if (!bl) return j({ hata: 'Dosya boyutu belirtilmemiş.' }, 411); // kota gerçek boyutla düşülsün (chunked yükleme kabul edilmez)
    const max = Math.min(20, +A.dosya_max_mb || 20), mb = Math.ceil(bl / 1048576); if (bl > max * 1048576) return j({ hata: `Dosya en çok ${max} MB olabilir.` }, 413);
    if (!(await hiz(env, req, 'baski-yuk', 40)) || !(await hiz(env, req, 'baski-mb', 300, 3600, mb))) return j({ hata: 'Kısa sürede çok fazla dosya yüklendi. Lütfen biraz sonra tekrar deneyin.' }, 429);
    const r = await dosyaYukle(req, env, 'musteri', max); return r.hata ? j({ hata: r.hata }, r.s || 422) : j({ data: r }); }
  if (p === '/api/baski/fiyat' && req.method === 'POST') { if (!ozAcik(A, 'yapilandirici')) return kapali(); if ((+req.headers.get('content-length') || 0) > 16384) return j({ hata: 'İstek çok büyük.' }, 413); let v; try { v = JSON.parse((await req.text()).slice(0, 8000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const an = metin(v.anahtar, 200).split('~')[0], slug = an.split('|')[0], sab = (await sablonlar(env))[slug]; if (!sab) return j({ hata: 'Bu ürün için baskı seçenekleri tanımlı değil.' }, 404);
    const K = await katalog(), b = birimFiyat(an, BASE, K); if (!b || !b.aktif) return j({ hata: 'Ürün satışta değil.' }, 409);
    const oran = await baskiOran(env, sab); if (sab.doviz && !oran) return j({ hata: 'Kur bilgisi şu an alınamıyor.' }, 503);
    const r = baskiFiyat(sab, A, (v.secim && v.secim.baski) || v.secim || {}, oran || 1); if (r.hata) return j({ hata: r.hata }, 422); return j({ data: { toplam: r.toplam, taban: b.price, ozet: r.ozet, birim: r.birim } }); }
  if (p === '/api/baski/teklif' && req.method === 'POST') { if (!ozAcik(A, 'teklif')) return kapali(); const bl = +req.headers.get('content-length') || 0; if (!bl) return j({ hata: 'İstek boyutu belirtilmemiş.' }, 411); if (bl > 16384) return j({ hata: 'İstek çok büyük.' }, 413);
    if (!(await hiz(env, req, 'baski-teklif', 6))) return j({ hata: 'Kısa sürede çok fazla teklif isteği gönderildi. Lütfen biraz sonra tekrar deneyin.' }, 429); // gövde okunmadan ve dosyalar kalıcılaşmadan önce
    let v; try { v = JSON.parse((await req.text()).slice(0, 10000)); } catch (e) { return j({ hata: 'biçim' }, 400); } if (v.web || !('web' in v)) return j({ ok: true }); // bal küpü (alan formda her zaman bulunur)
    { const ts = +v.ts, ge = Date.now() - ts; if (!Number.isFinite(ts) || ge < 2500 || ge > 86400e3) return j({ hata: 'Lütfen formu doldurup tekrar gönderin.' }, 422); }
    const x = { id: kimlik(), ad: metin(v.ad, 80), eposta: metin(v.eposta, 160).toLowerCase(), tel: metin(v.tel, 20).replace(/[^\d+]/g, ''), firma: metin(v.firma, 120), urun: metin(v.urun, 160), adet: metin(v.adet, 40), olcu: metin(v.olcu, 80), tarih: metin(v.tarih, 20), aciklama: metinCok(v.aciklama, 2000).trim(), dosyalar: [], t: new Date().toISOString(), durum: 'yeni' };
    if (x.ad.length < 3) return j({ hata: 'Adınızı ve soyadınızı yazın.' }, 422); if (!EPOSTA.test(x.eposta)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
    if (x.tel && x.tel.replace(/\D/g, '').length < 10) return j({ hata: 'Geçerli bir telefon numarası yazın.' }, 422); if (x.aciklama.length < 10 && !x.urun) return j({ hata: 'İşinizi kısaca anlatın (ürün, ölçü, adet, malzeme).' }, 422);
    if (v.onay !== true) return j({ hata: 'Teklif hazırlayabilmemiz için aydınlatma metnini onaylayın.' }, 422);
    for (const id of (Array.isArray(v.dosyalar) ? v.dosyalar : []).slice(0, 10)) { const s = String(id && id.id || id); if (!/^[a-f0-9]{32}$/.test(s)) continue; const m = await env.SIPARIS.get('baski-dosya-m:' + s, 'json'); if (m) x.dosyalar.push({ id: s, ad: m.ad, boyut: m.boyut }); }
    try { await dosyaKalici(env, x.dosyalar.map((d) => d.id)); } catch (e) {}
    try { await tkGecis(env); } catch (e) {} await dizinEkle(env, DT, x.id, x.t, JSON.stringify(x));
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
    if ((+req.headers.get('content-length') || 0) > 16384) return j({ hata: 'İstek çok büyük.' }, 413);
    if (!(await hiz(env, req, 'baski-is', 30))) return j({ hata: 'Çok fazla deneme; biraz sonra tekrar deneyin.' }, 429);
    let v; try { v = JSON.parse((await req.text()).slice(0, 6000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const B = o.baski, t = new Date().toISOString(), son = ['onaylandi', 'baskida', 'tamamlandi', 'iptal'].includes(B.durum);
    if (o.durum === 'iptal' || o.durum === 'iade') return j({ hata: 'Bu sipariş iptal edilmiş.' }, 409);
    if (v.islem === 'dosya') { if (!ozAcik(A, 'dosya')) return kapali(); if (son) return j({ hata: 'İş onaylandıktan sonra dosya eklenemez; bizimle iletişime geçin.' }, 409);
      const BK = (o.kalemler || []).filter((x) => x.baski), ki = v.kalem === '' || v.kalem == null ? null : Math.round(sayi(v.kalem));
      if (ki != null && !(ki >= 0 && ki < BK.length)) return j({ hata: 'Ürün bulunamadı.' }, 422);
      let n = 0; for (const id of (Array.isArray(v.dosyalar) ? v.dosyalar : []).slice(0, 10)) { const s = String(id && id.id || id); if (!/^[a-f0-9]{32}$/.test(s) || (B.ek_dosyalar || []).some((x) => x.id === s)) continue; const md = await env.SIPARIS.get('baski-dosya-m:' + s, 'json');
        if (md) { const ol = ki != null ? BK[ki].baski.olcu : BK.length === 1 ? BK[0].baski.olcu : null; (B.ek_dosyalar = B.ek_dosyalar || []).push({ id: s, ad: md.ad, boyut: md.boyut, t, kalem: ki ?? undefined, uyari: baskiDosyaUyari(md.olcum, ol) }); n++; } }
      if (!n) return j({ hata: 'Önce dosya yükleyin.' }, 422);
      try { await dosyaKalici(env, (B.ek_dosyalar || []).slice(-n).map((d) => d.id)); } catch (e) {}
      B.gecmis.push({ t, m: 'Müşteri ' + n + ' dosya ekledi' + (ki != null ? ' (' + String(BK[ki].ad).slice(0, 60) + ')' : '') });
      if (B.durum === 'dosya_bekleniyor' && BK.every((x, i) => kalemTamam(o, x, i))) { B.durum = ozAcik(A, 'prova') ? 'prova_hazirlaniyor' : 'onaylandi'; B.gecmis.push({ t, m: 'Durum: ' + DURUM[B.durum] }); }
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
  if (['POST', 'PUT', 'PATCH'].includes(req.method) && p !== '/apps/print/files') { if ((+req.headers.get('content-length') || 0) > 2097152) return j({ hata: 'İstek çok büyük.' }, 413); try { const t = await req.text(); v = t ? JSON.parse(t) : {}; } catch (e) { return j({ hata: 'biçim' }, 400); } }
  if (p === '/apps/print' && req.method === 'GET') { const S = await sablonlar(env), K = await katalog();
    return j({ data: { ayar: A, tanim: BASKI_TANIM, sablonlar: Object.entries(S).map(([slug, s]) => ({ slug, ad: (urunDisa(slug, BASE, K) || {}).name || slug, sablon: s, fiyatsiz: fiyatsizlar(s).length })), hazir: hazirOzet(), durumlar: DURUM } }); }
  if (p === '/apps/print' && req.method === 'PUT') { const Y = { ...A, ozellik: { ...A.ozellik } };
    if (v.aktif !== undefined) { Y.aktif = !!v.aktif; if (Y.aktif && !Y.kurulu) Y.kurulu = new Date().toISOString(); }
    if (v.ozellik) for (const k of Object.keys(VARS.ozellik)) if (v.ozellik[k] !== undefined) Y.ozellik[k] = !!v.ozellik[k];
    if (v.sure_gun !== undefined) Y.sure_gun = Math.max(0, Math.min(90, Math.round(sayi(v.sure_gun))));
    if (v.acil_yuzde !== undefined) Y.acil_yuzde = Math.max(0, Math.min(300, sayi(v.acil_yuzde)));
    if (v.acil_gun !== undefined) Y.acil_gun = Math.max(0, Math.min(30, Math.round(sayi(v.acil_gun))));
    if (v.dosya_max_mb !== undefined) Y.dosya_max_mb = Math.max(1, Math.min(20, Math.round(sayi(v.dosya_max_mb))));
    if (v.tatil !== undefined) Y.tatil = String(Array.isArray(v.tatil) ? v.tatil.join(' ') : v.tatil).match(/\d{4}-\d{2}-\d{2}/g) || [];
    for (const [k, n] of [['prova_metni', 600], ['tasma_notu', 400], ['teklif_baslik', 80], ['teklif_metni', 400]]) if (v[k] !== undefined) Y[k] = metinCok(v[k], n).trim() || VARS[k];
    if (v.kesim_saat !== undefined) Y.kesim_saat = v.kesim_saat === '' || v.kesim_saat == null ? null : (() => { const m = /^(\d{1,2})[:.](\d{2})$/.exec(String(v.kesim_saat).trim()); return Math.max(0, Math.min(23.99, m ? +m[1] + +m[2] / 60 : sayi(v.kesim_saat))); })(); // panel saat alanı "17:00" gönderir
    if (v.kdv_gosterim !== undefined) Y.kdv_gosterim = v.kdv_gosterim === 'haric' ? 'haric' : 'dahil';
    if (v.kdv_anahtar !== undefined) Y.kdv_anahtar = !!v.kdv_anahtar; if (v.hatirlatma !== undefined) Y.hatirlatma = !!v.hatirlatma;
    if (v.kdv_orani !== undefined) Y.kdv_orani = Math.max(0, Math.min(30, Math.round(sayi(v.kdv_orani))));
    const { aktif, kurulu, ozellik, sure_gun, acil_yuzde, acil_gun, dosya_max_mb, tatil, prova_metni, tasma_notu, teklif_baslik, teklif_metni, kesim_saat, kdv_gosterim, kdv_anahtar, kdv_orani, hatirlatma } = Y;
    await env.SIPARIS.put('app:baski', JSON.stringify({ aktif, kurulu, ozellik, sure_gun, acil_yuzde, acil_gun, dosya_max_mb, tatil, prova_metni, tasma_notu, teklif_baslik, teklif_metni, kesim_saat, kdv_gosterim, kdv_anahtar, kdv_orani, hatirlatma })); return j({ data: await baskiAyar(env, true) }); }
  if (p === '/apps/print/templates' && req.method === 'PUT') { const slug = metin(v.slug, 160); const K = await katalog(); if (!urunDisa(slug, BASE, K)) return j({ hata: 'Ürün bulunamadı.' }, 404);
    const r = v.hazir ? (HAZIR[v.hazir] ? sablonAl(JSON.parse(JSON.stringify(HAZIR[v.hazir].s))) : { hata: 'Hazır şablon bulunamadı.' }) : sablonAl(v.sablon || {}); if (r.hata) return j({ hata: r.hata }, 422);
    const S = await sablonlar(env); S[slug] = r.s; await env.SIPARIS.put('baski-sablon', JSON.stringify(S)); return j({ data: { slug, sablon: r.s, fiyatsiz: fiyatsizlar(r.s) } }); }
  let m = p.match(/^\/apps\/print\/templates\/([a-z0-9-]{2,160})$/);
  if (m && req.method === 'DELETE') { const S = await sablonlar(env); delete S[m[1]]; await env.SIPARIS.put('baski-sablon', JSON.stringify(S)); return j({ data: { silindi: true } }); }
  if (p === '/apps/print/preview' && req.method === 'POST') { const r = sablonAl(v.sablon || {}, { onizleme: true }); if (r.hata) return j({ hata: r.hata }, 422); const oran = await baskiOran(env, r.s); if (r.s.doviz && !oran) return j({ hata: 'Önizleme için ' + r.s.doviz + ' kuru yok: Kur endeksli fiyat uygulamasını açıp kuru çekin.' }, 422);
    const D = baskiDurum(r.s, (v.secim || {}).secim || {}, true), adetler = baskiKademeler(r.s, D.secim).map((k) => k.adet), sec = { ...(v.secim || {}), secim: D.secim };
    if (r.s.mod !== 'm2' && adetler.length && !adetler.includes(Math.round(sayi(sec.adet)))) sec.adet = adetler[0];
    const f = baskiFiyat(r.s, { ...A, aktif: true }, sec, oran || 1); return j({ data: { ...f, durum: D, adetler, adet: sec.adet, oran } }); } // hata da 200 ile döner: panel kuralları yine de gösterir
  if (p === '/apps/print/files' && req.method === 'POST') { const r = await dosyaYukle(req, env, 'magaza', 20); return r.hata ? j({ hata: r.hata }, r.s || 422) : j({ data: r }); }
  m = p.match(/^\/apps\/print\/files\/([a-f0-9]{32})$/); if (m && req.method === 'GET') return dosyaGonder(env, m[1], new URL(req.url).searchParams.get('indir') === '1');
  if (p === '/apps/print/jobs' && req.method === 'GET') { const L = await isNolari(env, 300), out = [];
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
  if (p === '/apps/print/quotes' && req.method === 'GET') return j({ data: await baskiTeklifleri(env, 1500) });
  m = p.match(/^\/apps\/print\/quotes\/([a-z0-9]{6,30})$/);
  if (m && req.method === 'PUT') { try { await tkGecis(env); } catch (e) {} const tk = await dizinAnahtar(env, DT, m[1]), x = tk ? await env.SIPARIS.get(tk, 'json') : null; if (!x) return j({ hata: 'Teklif bulunamadı.' }, 404);
    if (v.sil) { await env.SIPARIS.delete(tk); return j({ data: await baskiTeklifleri(env, 1500) }); }
    if (['yeni', 'yanitlandi', 'kabul', 'kapandi'].includes(v.durum)) x.durum = v.durum;
    let bildirim = null;
    if (v.gonder) { const fiyat = yuv(sayi(v.fiyat)); if (!(fiyat > 0)) return j({ hata: 'Teklif fiyatını yazın.' }, 422); const link = /^https:\/\/[^\s"'<>]+$/.test(String(v.link || '')) ? String(v.link) : '';
      x.yanit = { fiyat, not: metinCok(v.not, 2000).trim(), sure: metin(v.sure, 60), gecerlilik: metin(v.gecerlilik, 40), link, t: new Date().toISOString() }; x.durum = 'yanitlandi';
      const r = await pazarlamaEpostasi(env, { kime: x.eposta, konu: 'Fiyat teklifiniz: ' + (x.urun || 'özel baskı işi'), alt: '', govde: `<h1 style="font-size:21px;margin:0 0 10px">Fiyat teklifiniz hazır</h1><p style="margin:0 0 6px">Merhaba ${esc(String(x.ad).split(' ')[0])},</p><p style="margin:0 0 10px">${esc(x.urun || 'İşiniz')} için hazırladığımız teklif:</p><p style="margin:0 0 10px;font-size:22px;font-weight:bold;color:#1d6b34">${tl(fiyat)} <span style="font-size:13px;font-weight:normal;color:#4a5560">KDV dahil</span></p>${x.yanit.sure ? `<p style="margin:0 0 6px">Üretim süresi: <b>${esc(x.yanit.sure)}</b></p>` : ''}${x.yanit.gecerlilik ? `<p style="margin:0 0 6px">Teklif geçerliliği: <b>${esc(x.yanit.gecerlilik)}</b></p>` : ''}${x.yanit.not ? `<p style="margin:10px 0;padding:12px 14px;background:#f4f6f3;border-radius:10px;white-space:pre-wrap">${esc(x.yanit.not)}</p>` : ''}${link ? epostaDugme(link, 'Teklifi onayla ve öde') : '<p style="margin:10px 0 0">Teklifi onaylamak için bu e-postayı yanıtlamanız yeterli.</p>'}` });
      bildirim = r && r.ok ? 'eposta' : (r && r.hata) || 'gönderilemedi'; }
    await env.SIPARIS.put(tk, JSON.stringify(x)); return j({ data: { ...x, bildirim } }); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
