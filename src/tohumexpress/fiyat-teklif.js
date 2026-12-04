// Fiyat teklifleri (matbaa, promosyon ve özel işler için; tema bağımsız, her sitede çalışır).
// Müşteri: /teklif-iste (çok kalemli form, dosya, kurumsal bilgiler, KVKK onayı) → teklif takip bağlantısı /fiyat-teklifi/<no>/<anahtar>
// Panel:   /quotes … (Siparişler › Fiyat teklifleri): kalem bazında fiyat, KDV, geçerlilik, not, şartlar, gönder, yazdır/PDF, zaman çizelgesi
// Kabul:   müşteri bağlantıdan kabul edince Özel tahsilat altyapısıyla (pos.js tahsilatOlustur) ödeme linki oluşur.
// KV: "fteklif-ayar", "fteklif-i:<ters zaman>:<no>" (dizin, dizin.js; eski "fteklif-liste" bir kez aktarılır), "fteklif:<no>", "fteklif-dosya:<no>:<n>" (ikili, metadata {ad,tur}),
//     "fteklif-aktarildi" [eski baski-teklifler kimlikleri] — eski "baski-teklifler" kaydına dokunulmaz, panelde içe alınarak gösterilir.
// Ön doldurma (Baskı uygulaması "daha fazla adet → teklif iste"): /teklif-iste?urun=<slug>&adet=<n>&secim=<kodlanmış>
//   secim: düz metin "Kâğıt: 350 gr Mat Kuşe; Selefon: Mat" ya da JSON {"Kâğıt":"350 gr Mat Kuşe","Selefon":"Mat"} (encodeURIComponent).
import { pazarlamaEpostasi, ayarOku, epostaDugme } from './eposta.js';
import { magazaAyar, magazaAdi } from './magaza.js';
import { posAyar, kartAcik, odemeAnahtari, tahsilatOlustur, tahsilatDurum, tahsilatKapat, benzersizNo, esitMi } from './pos.js';
import { kartHerhangiAcik, tahsilatOlusturHerhangi } from './odeme/akis.js'; // Ziraat açıksa pos.js aynen; kapalıyken seçili yeni sağlayıcı
import { dizinEkle, dizinIdler, dizinSil, dizinGecis } from './dizin.js';
import { baskiTeklifleri } from './baski.js';

const KA = 'fteklif-ayar', KL = 'fteklif-liste', KDZ = 'fteklif-i:', K = (no) => 'fteklif:' + no, KD = (no, n) => 'fteklif-dosya:' + no + ':' + n;
export const FT_VARS = {
  aktif: false, baslik: 'Teklif isteyin', // varsayılan kapalı: Matbaa teması etkinleştirilince ya da panelden açılınca açılır metin: 'Ölçüsü, adedi ya da malzemesi listede olmayan işler ve toplu siparişler için bilgileri yazın; size en kısa sürede kalem kalem fiyat teklifi gönderelim.',
  gecerlilik_gun: 15, kdv: 20, dosya_mb: 15,
  sartlar: 'Fiyatlara KDV ayrıca gösterilmiştir. Hazırlık ya da üretim, sipariş onayından (gerekiyorsa dosya onayından) sonra başlar. Teklif, geçerlilik tarihine kadar geçerlidir.',
};
const DURUM = { yeni: 'Yeni', hazirlaniyor: 'Hazırlanıyor', gonderildi: 'Gönderildi', kabul: 'Kabul edildi', ret: 'Reddedildi', suresi_doldu: 'Süresi doldu' };
const UZ = ['pdf', 'ai', 'eps', 'psd', 'cdr', 'indd', 'svg', 'png', 'jpg', 'jpeg', 'tif', 'tiff', 'webp', 'heic', 'zip', 'rar', '7z', 'doc', 'docx', 'xls', 'xlsx', 'txt'];
const EPOSTA = /^[^@\s<>"']{1,64}@[^@\s<>"']+\.[a-z]{2,}$/i;
const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const metin = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const uzun = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const sayi = (x) => { const v = typeof x === 'number' ? x : parseFloat(String(x ?? '').replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(v) ? v : 0; };
const yuv = (n) => Math.round((+n || 0) * 100) / 100;
const tl = (n) => (+n || 0).toLocaleString('tr-TR', { style: 'currency', currency: 'TRY' });
const tarihS = (t) => { try { return new Date(t).toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }); } catch (e) { return ''; } };
const gun = (d = 0) => new Date(Date.now() + 3 * 3600e3 + d * 86400e3).toISOString().slice(0, 10); // Türkiye günü
const ipAgi = (req) => { const ip = req.headers.get('cf-connecting-ip') || '0'; return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; };
async function hiz(env, req, ad, n, sn = 3600) { const k = ad + ':' + ipAgi(req), s = +(await env.SIPARIS.get(k)) || 0; if (s >= n) return false; await env.SIPARIS.put(k, String(s + 1), { expirationTtl: sn }); return true; }
// Takip anahtarı kayda özel rastgele gizliye bağlı (numara çakışsa/tahmin edilse de başka kaydı açmaz). Eski kayıtlarda (gizli yok) eski biçim geçerli.
const anahtar = async (env, x) => (await odemeAnahtari(env, 'fteklif-' + x.no + (x.gizli ? '|' + x.gizli : ''))).slice(0, 24);
const gizliUret = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
const yeniNo = (env) => benzersizNo(env, 'fteklif:', 6);
const guvenliUrl = (u) => /^(https?:\/\/|\/(?![\/\\]))/i.test(String(u || '')) ? String(u) : '';

export async function ftAyar(env) { let v = null; try { v = await env.SIPARIS.get(KA, 'json'); } catch (e) {} return { ...FT_VARS, ...(v || {}) }; }
const oku = async (env, no) => (/^\d{3,9}$/.test(String(no)) ? await env.SIPARIS.get(K(no), 'json') : null);
const yaz = (env, x) => env.SIPARIS.put(K(x.no), JSON.stringify(x));
const olay = (x, tur, m, kim) => { x.olaylar = [{ t: new Date().toISOString(), tur, m: String(m).slice(0, 600), kim: kim || null }, ...(x.olaylar || [])].slice(0, 120); };

// Tutarlar: birim fiyatlar KDV hariç; indirim kalemlere oranlı dağılır; kargo KDV dahil girilir
export function hesapla(x) {
  const K0 = (x.kalemler || []).map((k) => ({ ...k, tutar: yuv(sayi(k.fiyat) * Math.max(0, sayi(k.adet))) }));
  const ara = yuv(K0.reduce((t, k) => t + k.tutar, 0)), ind = Math.min(ara, Math.max(0, yuv(sayi((x.teklif || {}).indirim)))), oran = ara > 0 ? 1 - ind / ara : 1;
  const kdv = yuv(K0.reduce((t, k) => t + k.tutar * oran * (Math.max(0, Math.min(100, sayi(k.kdv))) / 100), 0)), kargo = Math.max(0, yuv(sayi((x.teklif || {}).kargo)));
  return { kalemler: K0, ara, indirim: ind, kdv, kargo, genel: yuv(ara - ind + kdv + kargo) };
}
// Görünen durum: gönderilmiş ama süresi geçmiş teklif "süresi doldu"
const durumu = (x) => (x.durum === 'gonderildi' && x.teklif && x.teklif.gecerlilik && x.teklif.gecerlilik < gun(0) ? 'suresi_doldu' : x.durum);

function kalemAl(k, A) {
  return { id: metin(k.id, 12) || Math.random().toString(36).slice(2, 8), slug: metin(k.slug, 120).replace(/[^\w\-|.]/g, '') || null, ad: metin(k.ad, 160), adet: Math.max(0, Math.min(10000000, sayi(k.adet))) || 1, birim: metin(k.birim, 20) || 'adet',
    olcu: metin(k.olcu, 80), secim: uzun(k.secim, 500), aciklama: uzun(k.aciklama, 1000), fiyat: k.fiyat === '' || k.fiyat == null ? null : Math.max(0, yuv(sayi(k.fiyat))), kdv: k.kdv === '' || k.kdv == null ? A.kdv : Math.max(0, Math.min(100, sayi(k.kdv))) };
}
const secimMetni = (s) => { s = String(s || '').slice(0, 2000); if (/^\s*\{/.test(s)) { try { const o = JSON.parse(s); return Object.entries(o).slice(0, 20).map(([a, b]) => metin(a, 60) + ': ' + metin(b, 120)).join('; '); } catch (e) {} } return metin(s, 500); };

// Panel liste geçişi (yalnız ana yetki, kilitli, tekrar çalışması zararsız): eski "fteklif-liste" dizisi ve eski Baskı uygulaması teklif istekleri yeni dizine aktarılır
async function gecis(env, A) {
  const kilit = 'fteklif-gecis-kilit', bel = crypto.randomUUID(); if (await env.SIPARIS.get(kilit)) return 0;
  await env.SIPARIS.put(kilit, bel, { expirationTtl: 60 }); if ((await env.SIPARIS.get(kilit)) !== bel) return 0;
  try { await dizinGecis(env, KDZ, KL, async (no) => ((await oku(env, no)) || {}).t); return await eskiAktar(env, A); } finally { try { await env.SIPARIS.delete(kilit); } catch (e) {} }
}
// Eski Baskı uygulaması teklif isteklerini (baski-teklifler) bir kez içe alır; eski kayıt değişmez. Eşleme "fteklif-eski:<id>" yinelenmeyi önler.
async function eskiAktar(env, A) {
  const E = await baskiTeklifleri(env, 400); if (!E.length) return 0; let n = 0;
  for (const e of E.slice().reverse()) { if (!e || !e.id) continue; if (n >= 60) break; const ek = 'fteklif-eski:' + e.id; if (await env.SIPARIS.get(ek)) continue;
    const no = await yeniNo(env);
    const yan = e.yanit || {};
    const x = { no, gizli: gizliUret(), t: e.t || new Date().toISOString(), durum: e.durum === 'yanitlandi' || yan.fiyat ? 'gonderildi' : 'yeni', eski: e.id, kaynak: { tur: 'baski' },
      musteri: { ad: metin(e.ad, 120), eposta: metin(e.eposta, 160), tel: metin(e.tel, 20), firma: metin(e.firma, 120), vd: '', vkn: '', il: '' }, istenen: metin(e.tarih, 20), aciklama: uzun(e.aciklama, 3000),
      kalemler: [kalemAl({ ad: e.urun || 'Özel iş', adet: parseInt(String(e.adet || '1').replace(/\D/g, ''), 10) || 1, olcu: e.olcu, fiyat: null }, A)],
      dosyalar: (e.dosyalar || []).map((d, i) => ({ n: i, ad: metin(d.ad, 120), boyut: +d.boyut || 0, eski: d.id })), teklif: { gecerlilik: null, not: metin(yan.not, 1000), sartlar: A.sartlar, indirim: 0, kargo: 0 },
      olaylar: [{ t: e.t || new Date().toISOString(), tur: 'olustu', m: 'Baskı uygulaması teklif formundan geldi (içe alındı)' }] };
    if (yan.fiyat) x.olaylar.unshift({ t: yan.t || x.t, tur: 'gonder', m: 'Eski yanıt: ' + metin(yan.fiyat, 60) + (yan.link ? ' · ödeme linki verildi' : '') });
    await env.SIPARIS.put(ek, String(no)); await yaz(env, x); await dizinEkle(env, KDZ, no, x.t); n++; }
  return n;
}

async function bildirMagaza(env, konu, govde) { try { const a = await ayarOku(env), k = a.bildirim || a.gonderen || a.kullanici; if (EPOSTA.test(k || '')) await pazarlamaEpostasi(env, { kime: k, konu, govde, alt: '' }); } catch (e) {} }
async function musteriyeYaz(env, x, konu, govde) { if (!EPOSTA.test((x.musteri || {}).eposta || '')) return { ok: false, hata: 'Müşterinin e-posta adresi yok.' }; try { return await pazarlamaEpostasi(env, { kime: x.musteri.eposta, konu, govde, alt: '' }); } catch (e) { return { ok: false, hata: String(e.message || e).slice(0, 200) }; } }
const kalemTabloE = (H) => `<table style="width:100%;border-collapse:collapse;font-size:14px;margin:6px 0 10px">${H.kalemler.map((k) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eef0ee">${esc(k.ad)}${k.olcu ? ' · ' + esc(k.olcu) : ''}<br><span style="color:#64748b;font-size:12.5px">${esc(k.adet)} ${esc(k.birim)} × ${tl(k.fiyat)}</span></td><td style="padding:8px 0;border-bottom:1px solid #eef0ee;text-align:right;white-space:nowrap">${tl(k.tutar)}</td></tr>`).join('')}<tr><td style="padding:6px 0;color:#475569">KDV</td><td style="text-align:right">${tl(H.kdv)}</td></tr>${H.indirim ? `<tr><td style="padding:6px 0;color:#475569">İndirim</td><td style="text-align:right">−${tl(H.indirim)}</td></tr>` : ''}${H.kargo ? `<tr><td style="padding:6px 0;color:#475569">Kargo</td><td style="text-align:right">${tl(H.kargo)}</td></tr>` : ''}<tr><td style="padding:8px 0;font-weight:bold">Genel toplam (KDV dahil)</td><td style="text-align:right;font-weight:bold">${tl(H.genel)}</td></tr></table>`;

// ---------- Sayfa kabuğu: sitenin kurumsal sayfa şablonu (üst/alt bilgi aynı) ya da yalın sayfa ----------
function kabuk(sablon, { baslik, icerik, noindex, canonical }) {
  const st = `<style>${CSS}</style>`;
  if (sablon && sablon.includes('<!--SAYFA-->') && sablon.includes('<!--/SAYFA-->')) {
    let h = sablon.replace(/<!--SAYFA-->[\s\S]*?<!--\/SAYFA-->/, () => `<!--SAYFA-->${st}<div class="ftS">${icerik}</div><!--/SAYFA-->`);
    h = h.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(baslik)}</title>`).replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(baslik)}">`);
    h = h.replace(/<link rel="canonical"[^>]*>/, () => (canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''));
    h = h.replace(/<meta property="og:[^"]+"[^>]*>/g, '');
    if (noindex) h = h.replace(/<meta name="robots"[^>]*>/g, '').replace('</head>', '<meta name="robots" content="noindex,nofollow">\n</head>');
    // kurumsal sayfa kenar menüsü ve hakkımızda iç düzeni sayfaya karışmasın
    return h;
  }
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(baslik)}</title>${noindex ? '<meta name="robots" content="noindex,nofollow">' : ''}${st}<style>body{margin:0;background:#f6f7f9;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#16202e}.ftS{max-width:1080px;margin:0 auto;padding:28px 16px 56px}</style></head><body><div class="ftS">${icerik}</div></body></html>`;
}
const HD = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
// Tema önizlemesi (/matbaa-demo/teklif-iste): aynı form, sitenin kurumsal şablonunda; gönderimi demo katmanı engeller
export function teklifDemoSayfa(sablon, mz, ad) { return kabuk(sablon, { baslik: 'Teklif iste · ' + ad, icerik: formHtml({ ...FT_VARS, aktif: true, baslik: 'Teklif iste' }, [], mz || {}), noindex: true }); }

const CSS = `.ftS{--ftA:var(--g,#1f6feb);--ftAk:var(--g-d,#1658c2);--ftI:#16202e;--ftM:#5b6676;--ftL:#e3e7ee;--ftB:#f7f8fa;max-width:none;margin:0;padding:28px 0 56px;color:var(--ftI);font-size:15px;line-height:1.55;box-sizing:border-box}
.ftS *{box-sizing:border-box}.ftS h1{font-size:30px;line-height:1.15;margin:0 0 8px;letter-spacing:-.01em}.ftS h2{font-size:18px;margin:0 0 12px}.ftS .ftG{color:var(--ftM);margin:0 0 22px;max-width:760px}
.ftKart{background:#fff;border:1px solid var(--ftL);border-radius:16px;padding:20px;margin-bottom:16px}
.ftIz{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:18px;align-items:start}.ftYan{position:sticky;top:90px}
.ftS label{display:grid;gap:5px;font-size:13px;font-weight:600;color:#334155}.ftS label small{font-weight:400;color:var(--ftM)}.ftS .ftEt{display:block;min-height:22px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ftEt small{font-size:12px}.ftS .ftOk a{color:var(--ftA);text-decoration:underline}.ftS .ftEt small{font-size:12px}
.ftS input,.ftS textarea,.ftS select{width:100%;min-width:0;border:1.5px solid var(--ftL);border-radius:10px;padding:10px 12px;font:inherit;font-size:15px;background:#fff;color:inherit}
.ftS input:focus,.ftS textarea:focus,.ftS select:focus{outline:none;border-color:var(--ftA);box-shadow:0 0 0 3px rgba(31,111,235,.14)}
.ftS textarea{min-height:84px;resize:vertical}.ftIki{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.ftUc{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.ftKl{border:1px solid var(--ftL);border-radius:14px;padding:14px;margin-bottom:12px;background:var(--ftB);display:grid;gap:10px;position:relative}
.ftKl .ftKb{display:flex;justify-content:space-between;align-items:center;font-weight:700;font-size:14px}.ftKl .ftX{border:0;background:none;color:#b42318;font-weight:600;cursor:pointer;font:inherit;font-size:13px;min-height:44px;min-width:44px;padding:0 10px}.ftX[hidden]{display:none}
.ftKlG{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,.8fr) minmax(0,1fr);gap:10px}
.ftDg{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:0;border-radius:11px;padding:12px 20px;font:inherit;font-weight:700;font-size:15px;cursor:pointer;text-decoration:none;background:var(--ftA);color:#fff}
.ftDg:hover{background:var(--ftAk)}.ftDg.ik{background:#fff;color:var(--ftI);border:1.5px solid var(--ftL)}.ftDg.ik:hover{border-color:#b6c0ce;background:#fff}.ftDg[disabled]{opacity:.6;cursor:wait}
.ftEk{width:100%;border:1.5px dashed #b9c4d4;background:#fff;color:var(--ftA);border-radius:12px;padding:11px;font:inherit;font-weight:700;cursor:pointer}
.ftS label.ftOk{display:flex;gap:10px;align-items:flex-start;font-weight:400;color:#475569;font-size:13.5px}.ftOk input{width:18px;height:18px;margin-top:2px;flex:none}
.ftDos{border:1.5px dashed #b9c4d4;border-radius:12px;padding:16px;text-align:center;background:#fff;color:var(--ftM);font-size:14px;cursor:pointer}.ftDos b{color:var(--ftA)}
.ftDL{list-style:none;margin:8px 0 0;padding:0;display:grid;gap:6px}.ftDL li{display:flex;justify-content:space-between;gap:8px;font-size:13.5px;background:var(--ftB);border-radius:8px;padding:7px 10px}.ftDL button{border:0;background:none;color:#b42318;cursor:pointer;font:inherit}
.ftAd{list-style:none;padding:0;margin:0;display:grid;gap:12px;font-size:14px;color:#334155}.ftAd li{display:grid;grid-template-columns:28px minmax(0,1fr);gap:10px;align-items:start}.ftAd i{font-style:normal;width:28px;height:28px;border-radius:50%;background:#e8f0fe;color:var(--ftA);display:grid;place-items:center;font-weight:800;font-size:13px}
.ftMs{font-size:14px;margin:10px 0 0;min-height:20px}.ftMs.h{color:#b42318}.ftMs.o{color:#067647}
.ftBas{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:flex-start;margin-bottom:14px}.ftRoz{display:inline-block;border-radius:999px;padding:4px 12px;font-size:13px;font-weight:700;background:#eef2f7;color:#334155}
.ftRoz.gonderildi{background:#e8f0fe;color:#1658c2}.ftRoz.kabul{background:#ecfdf3;color:#067647}.ftRoz.ret,.ftRoz.suresi_doldu{background:#fef3f2;color:#b42318}.ftRoz.yeni,.ftRoz.hazirlaniyor{background:#fff7e6;color:#9a5b00}
.ftT{width:100%;border-collapse:collapse;font-size:14.5px}.ftT th{text-align:left;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--ftM);font-weight:700;padding:8px;border-bottom:1.5px solid var(--ftL)}.ftT td{padding:10px 8px;border-bottom:1px solid #eef1f5;vertical-align:top}.ftT td.s,.ftT th.s{text-align:right;white-space:nowrap}.ftT small{color:var(--ftM);display:block}
.ftTop{margin-left:auto;max-width:360px;font-size:14.5px}.ftTop div{display:flex;justify-content:space-between;padding:5px 0}.ftTop .g{border-top:1.5px solid var(--ftI);margin-top:6px;padding-top:10px;font-weight:800;font-size:17px}
.ftNot{background:var(--ftB);border-radius:12px;padding:12px 14px;white-space:pre-wrap;font-size:14px;color:#334155}.ftDgs{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
.ftBos{color:var(--ftM);font-size:14px}.ftAdim{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px;padding:0;list-style:none}.ftAdim li{font-size:12.5px;font-weight:700;color:var(--ftM);background:#fff;border:1px solid var(--ftL);border-radius:999px;padding:5px 12px}.ftAdim li.on{color:#fff;background:var(--ftA);border-color:var(--ftA)}
@media(max-width:900px){.ftIz{grid-template-columns:minmax(0,1fr)}.ftYan{position:static}}
@media(max-width:640px){.ftS{padding-top:18px;padding-bottom:40px}.ftS h1{font-size:24px}.ftIki,.ftUc,.ftKlG{grid-template-columns:minmax(0,1fr)}.ftKart{padding:16px;border-radius:14px}.ftDg{width:100%}.ftT thead{display:none}.ftT tr{display:grid;grid-template-columns:minmax(0,1fr) auto;border-bottom:1px solid #eef1f5;padding:8px 0}.ftT td{border:0;padding:2px 0}.ftT td.gz{display:none}}`;

// ---------- Müşteri: teklif formu ----------
// Kalem yer tutucuları siteye/temaya göre
const YT = {
  matbaa: { urun: 'Ör. Kartvizit, branda, baskılı kupa', adet: 'Ör. 1000', olcu: 'Ör. 8,5 × 5,5 cm', secim: 'Ör. 350 gr mat kuşe, çift yön, mat selefon' },
  pompa: { urun: 'Ör. 20 lt sırt pompası', adet: 'Ör. 50', olcu: 'Ör. 20 litre', secim: 'Ör. akülü, yedek nozul seti' },
  tohum: { urun: 'Ör. domates tohumu, yaprak gübresi', adet: 'Ör. 100', olcu: 'Ör. 1 kg paket', secim: 'Ör. çeşit, ambalaj boyutu' },
};
function formHtml(A, on, mz) {
  const V = JSON.stringify({ on, mb: Math.min(20, +A.dosya_mb || 15), uz: UZ, ts: Date.now(), yt: YT[A.sektor] || YT.matbaa }).replace(/</g, '\\u003c');
  return `<h1>${esc(A.baslik)}</h1><p class="ftG">${esc(A.metin)}</p>
<ol class="ftAdim" aria-label="Süreç"><li class="on">1 · İsteğinizi gönderin</li><li>2 · Fiyatlandıralım</li><li>3 · Teklifi onaylayın ve ödeyin</li></ol>
<form id="ftF" class="ftIz" novalidate>
 <div>
  <div class="ftKart"><h2>Ne yaptırmak istiyorsunuz?</h2><div id="ftKL"></div><button type="button" class="ftEk" id="ftKE">+ Kalem ekle</button></div>
  <div class="ftKart"><h2>Dosyalar ve açıklama</h2>
   <label><span class="ftEt">Genel açıklama <small>(isteğe bağlı)</small></span><textarea name="aciklama" maxlength="3000" placeholder="Renk, malzeme, kullanım yeri, paketleme gibi ayrıntılar"></textarea></label>
   <div class="ftIki" style="margin-top:12px"><label><span class="ftEt">İstenen teslim tarihi <small>(isteğe bağlı)</small></span><input type="date" name="istenen"></label><label><span class="ftEt">Teslimat ili <small>(isteğe bağlı)</small></span><input name="il" maxlength="40" placeholder="Ör. İstanbul"></label></div>
   <div style="margin-top:12px"><div class="ftDos" id="ftDZ" tabindex="0" role="button"><b>Dosya seçin</b> ya da buraya sürükleyin<br><small>PDF, AI, EPS, PSD, CDR, PNG, JPG, TIFF, ZIP… · en çok 5 dosya, her biri ${Math.min(20, +A.dosya_mb || 15)} MB</small></div><input type="file" id="ftDI" multiple hidden><ul class="ftDL" id="ftDL"></ul></div>
  </div>
  <div class="ftKart"><h2>İletişim bilgileri</h2>
   <div class="ftIki"><label><span class="ftEt">Ad soyad</span><input name="ad" maxlength="120" autocomplete="name" required></label><label><span class="ftEt">E-posta</span><input name="eposta" type="email" maxlength="160" autocomplete="email" required></label></div>
   <div class="ftIki" style="margin-top:12px"><label><span class="ftEt">Telefon</span><input name="tel" maxlength="20" inputmode="tel" autocomplete="tel" placeholder="05XX XXX XX XX" required></label><label><span class="ftEt">Firma <small>(isteğe bağlı)</small></span><input name="firma" maxlength="120" autocomplete="organization"></label></div>
   <div class="ftIki" style="margin-top:12px"><label><span class="ftEt">Vergi dairesi <small>(isteğe bağlı)</small></span><input name="vd" maxlength="80"></label><label><span class="ftEt">Vergi / T.C. kimlik no <small>(isteğe bağlı)</small></span><input name="vkn" maxlength="11" inputmode="numeric"></label></div>
   <input name="web" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">
   <label class="ftOk" style="margin-top:14px"><input type="checkbox" name="onay"><span>Teklif hazırlanması için bilgilerimin işlenmesini kabul ediyorum. <a href="/gizlilik-politikasi" target="_blank" rel="noopener">Aydınlatma metni</a></span></label>
   <p class="ftMs" id="ftM" role="status"></p><button class="ftDg" type="submit" id="ftG">Teklif isteğini gönder</button>
  </div>
 </div>
 <aside class="ftYan"><div class="ftKart"><h2>Nasıl ilerler?</h2><ul class="ftAd"><li><i>1</i><span>İsteğiniz bize ulaşır; gönderdikten sonra size bir takip bağlantısı gösterilir, kaydedin.</span></li><li><i>2</i><span>Kalem kalem fiyat, KDV ve geçerlilik tarihiyle teklif hazırlarız.</span></li><li><i>3</i><span>Teklifi bağlantıdan inceler, PDF olarak indirir ve tek tıkla onaylarsınız.</span></li><li><i>4</i><span>Onaydan sonra güvenli ödeme bağlantınız açılır; üretim başlar.</span></li></ul></div>
 <div class="ftKart"><h2>Bize ulaşın</h2><p class="ftBos" style="margin:0">${esc(mz.tel || '')}${mz.eposta ? '<br>' + esc(mz.eposta) : ''}${mz.calisma ? '<br>' + esc(mz.calisma) : ''}</p></div></aside>
</form>
<script>window.FT=${V};</script><script>${FORM_JS}</script>`;
}
const FORM_JS = `(function(){var V=window.FT,Y=V.yt||{},d=document,L=d.getElementById('ftKL'),F=d.getElementById('ftF'),M=d.getElementById('ftM'),D=[],sayac=0;
function e(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function kalem(k){k=k||{};sayac++;var w=d.createElement('div');w.className='ftKl';w.innerHTML='<div class="ftKb"><span>Kalem '+(L.children.length+1)+'</span><button type="button" class="ftX">Kaldır</button></div><div class="ftKlG"><label><span class="ftEt">Ürün / iş</span><input data-k="ad" maxlength="160" placeholder="'+e(Y.urun)+'" value="'+e(k.ad)+'"></label><label><span class="ftEt">Adet</span><input data-k="adet" inputmode="numeric" maxlength="9" value="'+e(k.adet||'')+'" placeholder="'+e(Y.adet)+'"></label><label><span class="ftEt">Ölçü <small>(isteğe bağlı)</small></span><input data-k="olcu" maxlength="80" placeholder="'+e(Y.olcu)+'" value="'+e(k.olcu)+'"></label></div><label><span class="ftEt">Seçimler / malzeme <small>(isteğe bağlı)</small></span><input data-k="secim" maxlength="500" placeholder="'+e(Y.secim)+'" value="'+e(k.secim)+'"></label><label><span class="ftEt">Not <small>(isteğe bağlı)</small></span><input data-k="aciklama" maxlength="1000" value="'+e(k.aciklama)+'"></label>'+(k.slug?'<input type="hidden" data-k="slug" value="'+e(k.slug)+'">':'');
 w.querySelector('.ftX').onclick=function(){if(L.children.length>1){w.remove();no()}else{w.querySelectorAll('input').forEach(function(i){if(i.type!=='hidden')i.value=''})}};L.appendChild(w);no();}
function no(){[].forEach.call(L.children,function(c,i){c.querySelector('.ftKb span').textContent='Kalem '+(i+1);c.querySelector('.ftX').hidden=L.children.length<2})}
d.getElementById('ftKE').onclick=function(){if(L.children.length>=20)return;kalem();L.lastChild.querySelector('input').focus()};
(V.on&&V.on.length?V.on:[{}]).forEach(kalem);
var DZ=d.getElementById('ftDZ'),DI=d.getElementById('ftDI'),DL=d.getElementById('ftDL');
function dCiz(){DL.innerHTML=D.map(function(f,i){return '<li><span>'+e(f.name)+' · '+(f.size/1048576).toFixed(1)+' MB</span><button type="button" data-i="'+i+'">Kaldır</button></li>'}).join('')}
function ekle(fl){for(var i=0;i<fl.length;i++){var f=fl[i],u=(f.name.split('.').pop()||'').toLowerCase();if(D.length>=5){yaz('En çok 5 dosya ekleyebilirsiniz.',1);break}if(V.uz.indexOf(u)<0){yaz(f.name+': bu dosya türü kabul edilmiyor.',1);continue}if(f.size>V.mb*1048576){yaz(f.name+': dosya '+V.mb+' MB sınırını aşıyor.',1);continue}D.push(f)}dCiz()}
DZ.onclick=function(){DI.click()};DZ.onkeydown=function(ev){if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();DI.click()}};DI.onchange=function(){ekle(DI.files);DI.value=''};
DZ.ondragover=function(ev){ev.preventDefault();DZ.style.borderColor='#1f6feb'};DZ.ondragleave=function(){DZ.style.borderColor=''};DZ.ondrop=function(ev){ev.preventDefault();DZ.style.borderColor='';ekle(ev.dataTransfer.files)};
DL.onclick=function(ev){var b=ev.target.closest('button');if(b){D.splice(+b.dataset.i,1);dCiz()}};
function yaz(t,h){M.textContent=t;M.className='ftMs '+(h?'h':'o')}
F.onsubmit=function(ev){ev.preventDefault();var K=[].map.call(L.children,function(c){var o={};c.querySelectorAll('[data-k]').forEach(function(i){o[i.dataset.k]=i.value.trim()});return o}).filter(function(k){return k.ad||k.secim||k.aciklama});
 if(!K.length){yaz('En az bir kalem yazın (ürün ya da iş adı).',1);return}var f=F.elements;if(f.ad.value.trim().length<3){yaz('Adınızı ve soyadınızı yazın.',1);f.ad.focus();return}if(!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(f.eposta.value.trim())){yaz('Geçerli bir e-posta adresi yazın.',1);f.eposta.focus();return}
 if(f.tel.value.replace(/\\D/g,'').length<10){yaz('Geçerli bir telefon numarası yazın.',1);f.tel.focus();return}if(!f.onay.checked){yaz('Devam etmek için aydınlatma metnini onaylayın.',1);return}
 var fd=new FormData();fd.append('veri',JSON.stringify({kalemler:K,aciklama:f.aciklama.value,istenen:f.istenen.value,il:f.il.value,ad:f.ad.value,eposta:f.eposta.value,tel:f.tel.value,firma:f.firma.value,vd:f.vd.value,vkn:f.vkn.value,onay:true,web:f.web.value,ts:V.ts,sayfa:location.href}));
 D.forEach(function(x){fd.append('dosya',x,x.name)});var G=d.getElementById('ftG');G.disabled=true;G.textContent='Gönderiliyor…';yaz('');
 fetch('/api/fiyat-teklifi',{method:'POST',body:fd}).then(function(r){return r.json().then(function(j){return{r:r,j:j}})}).then(function(o){if(!o.r.ok||!o.j.ok)throw new Error(o.j.hata||'Gönderilemedi');
  F.outerHTML='<div class="ftKart" style="max-width:720px"><h2>Teklif isteğiniz alındı · No '+e(o.j.no)+'</h2><p>Fiyatlandırıp en kısa sürede size döneceğiz. Teklifinizin durumunu aşağıdaki bağlantıdan takip edebilirsiniz; bağlantıyı kaydedin. Teklif hazırlanınca e-postayla da gönderilecek.</p><div class="ftDgs"><a class="ftDg" href="'+e(o.j.url)+'">Teklifimi takip et</a><a class="ftDg ik" href="/">Alışverişe dön</a></div></div>';scrollTo(0,0)})
 .catch(function(x){yaz(x.message||'Gönderilemedi, lütfen tekrar deneyin.',1);G.disabled=false;G.textContent='Teklif isteğini gönder'})};})();`;

// ---------- Müşteri: teklif görüntüleme ----------
function teklifIcerik(x, H, mz, ad, url, posAcik) {
  const d = durumu(x), T = x.teklif || {}, m = x.musteri || {};
  const bas = `<div class="ftBas"><div><h1>Teklif No ${esc(x.no)}</h1><p class="ftG" style="margin:0">${esc(ad)} · ${tarihS(x.t)}${m.firma ? ' · ' + esc(m.firma) : ''}</p></div><span class="ftRoz ${d}">${DURUM[d] || d}</span></div>`;
  const kalemlerHam = `<table class="ftT"><thead><tr><th>Kalem</th><th class="s">Adet</th></tr></thead><tbody>${(x.kalemler || []).map((k) => `<tr><td>${esc(k.ad)}${k.olcu ? `<small>Ölçü: ${esc(k.olcu)}</small>` : ''}${k.secim ? `<small>${esc(k.secim)}</small>` : ''}</td><td class="s">${esc(k.adet)} ${esc(k.birim)}</td></tr>`).join('')}</tbody></table>`;
  if (d === 'yeni' || d === 'hazirlaniyor') return bas + `<div class="ftKart"><h2>Teklifiniz hazırlanıyor</h2><p class="ftBos">İsteğiniz bize ulaştı. Fiyatlandırma tamamlanınca e-posta ile haber vereceğiz; bu sayfa da güncellenecek.</p>${kalemlerHam}</div>`;
  const tablo = `<table class="ftT"><thead><tr><th>Kalem</th><th class="s">Adet</th><th class="s gz">Birim (KDV hariç)</th><th class="s gz">KDV</th><th class="s">Tutar</th></tr></thead><tbody>${H.kalemler.map((k) => `<tr><td>${esc(k.ad)}${k.olcu ? `<small>Ölçü: ${esc(k.olcu)}</small>` : ''}${k.secim ? `<small>${esc(k.secim)}</small>` : ''}${k.aciklama ? `<small>${esc(k.aciklama)}</small>` : ''}</td><td class="s">${esc(k.adet)} ${esc(k.birim)}</td><td class="s gz">${tl(k.fiyat)}</td><td class="s gz">%${esc(k.kdv)}</td><td class="s">${tl(k.tutar)}</td></tr>`).join('')}</tbody></table>
<div class="ftTop"><div><span>Ara toplam</span><b>${tl(H.ara)}</b></div>${H.indirim ? `<div><span>İndirim</span><b>−${tl(H.indirim)}</b></div>` : ''}<div><span>KDV</span><b>${tl(H.kdv)}</b></div>${H.kargo ? `<div><span>Kargo</span><b>${tl(H.kargo)}</b></div>` : ''}<div class="g"><span>Genel toplam</span><span>${tl(H.genel)}</span></div></div>`;
  let alt = '';
  if (d === 'gonderildi') alt = `<div class="ftKart"><h2>Teklifi onaylıyor musunuz?</h2><p class="ftBos">Teklif ${esc(tarihS(T.gecerlilik))} tarihine kadar geçerlidir. Onayladığınızda ${posAcik ? 'güvenli ödeme bağlantınız açılır' : 'sizinle ödeme için iletişime geçeriz'}.</p><div class="ftDgs"><button class="ftDg" type="button" id="ftKb">Teklifi onayla</button><button class="ftDg ik" type="button" id="ftRb">Reddet</button><a class="ftDg ik" href="${esc(url)}/yazdir" target="_blank" rel="noopener">PDF / yazdır</a></div><div id="ftRk" hidden style="margin-top:12px"><label><span class="ftEt">Neden reddediyorsunuz? <small>(isteğe bağlı)</small></span><textarea id="ftRn" maxlength="500"></textarea></label><div class="ftDgs"><button class="ftDg ik" type="button" id="ftRo">Reddi gönder</button></div></div><p class="ftMs" id="ftM" role="status"></p></div>`;
  else if (d === 'kabul') alt = `<div class="ftKart"><h2>Teklifi onayladınız, teşekkür ederiz</h2>${x.odendi ? '<p class="ftBos">Ödemeniz alındı. Üretim süreci hakkında sizi bilgilendireceğiz.</p>' : x.tahsilat && x.tahsilat.url ? `<p class="ftBos">Ödemeyi güvenli ödeme sayfasından kartla yapabilirsiniz.</p><div class="ftDgs"><a class="ftDg" href="${esc(guvenliUrl(x.tahsilat.url))}">Ödemeye geç · ${tl(H.genel)}</a><a class="ftDg ik" href="${esc(url)}/yazdir" target="_blank" rel="noopener">PDF / yazdır</a></div>` : '<p class="ftBos">Ödeme bilgileri için sizinle iletişime geçeceğiz.</p>'}</div>`;
  else if (d === 'ret') alt = `<div class="ftKart"><h2>Teklif reddedildi</h2><p class="ftBos">Farklı bir adet ya da malzemeyle yeniden fiyat almak isterseniz yeni bir istek gönderebilirsiniz.</p><div class="ftDgs"><a class="ftDg ik" href="/teklif-iste">Yeni teklif iste</a></div></div>`;
  else if (d === 'suresi_doldu') alt = `<div class="ftKart"><h2>Teklifin süresi doldu</h2><p class="ftBos">Fiyatlar değişmiş olabilir. Güncel teklif için bize yazın ya da yeni istek gönderin.</p><div class="ftDgs"><a class="ftDg ik" href="/teklif-iste">Yeni teklif iste</a></div></div>`;
  return bas + `<div class="ftKart">${tablo}</div>${T.not ? `<div class="ftKart"><h2>Notumuz</h2><div class="ftNot">${esc(T.not)}</div></div>` : ''}${T.sartlar ? `<div class="ftKart"><h2>Teklif şartları</h2><div class="ftNot">${esc(T.sartlar)}</div></div>` : ''}${alt}
<script>(function(){var d=document,m=d.getElementById('ftM');function y(t,h){if(m){m.textContent=t;m.className='ftMs '+(h?'h':'o')}}function g(s,b,el){el.disabled=true;fetch(${JSON.stringify('/api/fiyat-teklifi/' + x.no + '/' + url.split('/').pop())}+'/'+s,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b||{})}).then(function(r){return r.json()}).then(function(j){if(!j.ok)throw new Error(j.hata||'İşlem yapılamadı');if(j.url)location.href=j.url;else location.reload()}).catch(function(e){y(e.message,1);el.disabled=false})}
var kb=d.getElementById('ftKb');if(kb){var iki=0;kb.onclick=function(){if(!iki){iki=1;kb.textContent='Onaylıyorum · ${tl(H.genel).replace(/'/g, '')}';return}g('kabul',{tutar:${JSON.stringify(H.genel)}},kb)}}var rb=d.getElementById('ftRb');if(rb)rb.onclick=function(){d.getElementById('ftRk').hidden=false};var ro=d.getElementById('ftRo');if(ro)ro.onclick=function(){g('ret',{neden:d.getElementById('ftRn').value},ro)}})();</script>`;
}

// Yazdırılabilir / PDF teklif (A4)
function yazdirHtml(x, H, mz, ad) {
  const T = x.teklif || {}, m = x.musteri || {};
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Teklif ${esc(x.no)} · ${esc(ad)}</title><style>
@page{size:A4;margin:16mm 14mm}*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#16202e;font-size:12.5px;line-height:1.5;background:#eef1f5}
.sy{max-width:820px;margin:20px auto;background:#fff;padding:34px 38px;box-shadow:0 8px 30px -12px rgba(15,23,42,.25)}.ust{display:flex;justify-content:space-between;gap:20px;border-bottom:2px solid #16202e;padding-bottom:16px;margin-bottom:18px}
.logo{font-size:22px;font-weight:800;letter-spacing:-.02em}.logo small{display:block;font-size:11.5px;font-weight:400;color:#5b6676;letter-spacing:0;margin-top:4px;max-width:340px}
.bl{text-align:right}.bl h1{margin:0;font-size:20px;letter-spacing:.06em}.bl div{color:#5b6676}.iki{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-bottom:18px}.kut{border:1px solid #e3e7ee;border-radius:8px;padding:10px 12px}.kut b{display:block;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:#5b6676;margin-bottom:4px}
table{width:100%;border-collapse:collapse}th{background:#f2f4f8;text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.05em;padding:8px;border-bottom:1px solid #d9dee7}td{padding:8px;border-bottom:1px solid #eef1f5;vertical-align:top}td.s,th.s{text-align:right;white-space:nowrap}td small{display:block;color:#5b6676}
.top{margin:12px 0 0 auto;width:300px}.top div{display:flex;justify-content:space-between;padding:4px 0}.top .g{border-top:2px solid #16202e;margin-top:6px;padding-top:8px;font-weight:800;font-size:15px}
.not{margin-top:18px;white-space:pre-wrap}.not b{display:block;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:#5b6676;margin-bottom:4px}.ak{margin-top:26px;color:#5b6676;font-size:11px;border-top:1px solid #e3e7ee;padding-top:10px}
.dg{max-width:820px;margin:16px auto 0;display:flex;justify-content:flex-end;gap:8px}.dg button{border:0;background:#1f6feb;color:#fff;font:inherit;font-weight:700;padding:10px 18px;border-radius:9px;cursor:pointer}
@media print{body{background:#fff}.sy{box-shadow:none;margin:0;padding:0;max-width:none}.dg{display:none}}@media(max-width:640px){.sy{padding:18px;margin:0}.iki{grid-template-columns:1fr}.ust{flex-direction:column}.bl{text-align:left}.top{width:100%}}
</style></head><body><div class="dg"><button type="button" onclick="print()">PDF olarak kaydet / yazdır</button></div><div class="sy">
<div class="ust"><div class="logo">${esc(ad)}<small>${esc(mz.adres || '')}${mz.tel ? '<br>Tel: ' + esc(mz.tel) : ''}${mz.eposta ? ' · ' + esc(mz.eposta) : ''}</small></div><div class="bl"><h1>FİYAT TEKLİFİ</h1><div>No: <b>${esc(x.no)}</b></div><div>Tarih: ${tarihS(T.gonderim || x.t)}</div>${T.gecerlilik ? `<div>Geçerlilik: ${tarihS(T.gecerlilik)}</div>` : ''}</div></div>
<div class="iki"><div class="kut"><b>Sayın</b>${esc(m.firma || m.ad)}${m.firma ? '<br>' + esc(m.ad) : ''}${m.vd || m.vkn ? '<br>' + esc([m.vd, m.vkn].filter(Boolean).join(' · ')) : ''}${m.il ? '<br>' + esc(m.il) : ''}</div><div class="kut"><b>İletişim</b>${esc(m.eposta)}${m.tel ? '<br>' + esc(m.tel) : ''}${x.istenen ? '<br>İstenen teslim: ' + esc(tarihS(x.istenen)) : ''}</div></div>
<table><thead><tr><th>#</th><th>Kalem</th><th class="s">Adet</th><th class="s">Birim fiyat</th><th class="s">KDV</th><th class="s">Tutar</th></tr></thead><tbody>${H.kalemler.map((k, i) => `<tr><td>${i + 1}</td><td>${esc(k.ad)}${k.olcu ? `<small>Ölçü: ${esc(k.olcu)}</small>` : ''}${k.secim ? `<small>${esc(k.secim)}</small>` : ''}${k.aciklama ? `<small>${esc(k.aciklama)}</small>` : ''}</td><td class="s">${esc(k.adet)} ${esc(k.birim)}</td><td class="s">${tl(k.fiyat)}</td><td class="s">%${esc(k.kdv)}</td><td class="s">${tl(k.tutar)}</td></tr>`).join('')}</tbody></table>
<div class="top"><div><span>Ara toplam (KDV hariç)</span><b>${tl(H.ara)}</b></div>${H.indirim ? `<div><span>İndirim</span><b>−${tl(H.indirim)}</b></div>` : ''}<div><span>KDV</span><b>${tl(H.kdv)}</b></div>${H.kargo ? `<div><span>Kargo</span><b>${tl(H.kargo)}</b></div>` : ''}<div class="g"><span>Genel toplam</span><span>${tl(H.genel)}</span></div></div>
${T.not ? `<div class="not"><b>Not</b>${esc(T.not)}</div>` : ''}${T.sartlar ? `<div class="not"><b>Teklif şartları</b>${esc(T.sartlar)}</div>` : ''}
<div class="ak">Bu teklif ${esc(ad)} tarafından hazırlanmıştır. Teklifi onaylamak için size gönderilen bağlantıyı kullanabilirsiniz.</div></div></body></html>`;
}

// Ödeme durumu: tahsilat kaydı bu teklife (ref) ve tutara ait olmalı
async function odemeKontrol(env, x) {
  if (!(x.tahsilat && x.tahsilat.id && !x.odendi)) return false;
  const tutar = x.tahsilat.tutar != null ? x.tahsilat.tutar : hesapla(x).genel;
  if ((await tahsilatDurum(env, x.tahsilat.id, { ref: 'teklif-' + x.no, tutar })) !== 'odendi') return false;
  x.odendi = true; olay(x, 'odeme', 'Ödeme alındı (tahsilat #' + x.tahsilat.id + ')'); return true;
}
// ---------- Herkese açık uçlar ----------
// ctx: { BASE, katalog: () => Promise<K>, urunAd: (slug) => string|null, sablon: () => string|null }
export async function fiyatTeklifPublic(req, env, p, j, url, ctx = {}) {
  if (!(p === '/teklif-iste' || p === '/api/fiyat-teklifi' || p.startsWith('/fiyat-teklifi/') || p.startsWith('/api/fiyat-teklifi/'))) return null;
  const A = await ftAyar(env), mz = await magazaAyar(env), ad = magazaAdi(url.hostname), sablon = ctx.sablon ? ctx.sablon() : null, origin = url.origin;
  // Baskı uygulamasının "Teklif iste" özelliği açıksa da bu (yeni, temalı) form kullanılır; eski tek kalemli Baskı formu gösterilmez
  if (!A.aktif && (p === '/teklif-iste' || p === '/api/fiyat-teklifi') && ctx.baskiTeklif) { try { if (await ctx.baskiTeklif()) A.aktif = true; } catch (e) {} }
  A.sektor = (ctx.sektor ? await ctx.sektor() : null) || 'matbaa';
  if (p === '/teklif-iste' && req.method === 'GET') {
    if (!A.aktif) return null; // form ve Baskı teklif özelliği kapalıysa /teklif-iste bulunamaz (Baskı katmanı 404 döner)
    const on = []; const sl = metin(url.searchParams.get('urun'), 120).replace(/[^\w\-|.]/g, '');
    if (sl || url.searchParams.get('adet') || url.searchParams.get('secim')) { let uad = null; try { uad = ctx.urunAd ? await ctx.urunAd(sl) : null; } catch (e) {} on.push({ slug: uad ? sl : '', ad: uad || metin(url.searchParams.get('ad'), 160), adet: String(Math.max(0, parseInt(url.searchParams.get('adet'), 10) || 0) || ''), secim: secimMetni(url.searchParams.get('secim')), olcu: metin(url.searchParams.get('olcu'), 80) }); }
    return new Response(kabuk(sablon, { baslik: A.baslik + ' · ' + ad, icerik: formHtml(A, on, mz), canonical: origin + '/teklif-iste' }), { headers: { ...HD, 'Cache-Control': 'no-store' } });
  }
  if (p === '/api/fiyat-teklifi' && req.method === 'POST') {
    if (!A.aktif) return j({ hata: 'Teklif formu şu an kapalı.' }, 404);
    const bl = +req.headers.get('content-length') || 0, mb = Math.min(20, +A.dosya_mb || 15);
    if (!bl) return j({ hata: 'İstek boyutu belirtilmemiş.' }, 411); if (bl > (5 * mb + 1) * 1048576) return j({ hata: 'Dosyalar çok büyük.' }, 413); // gövde okunmadan önce
    if (!(await hiz(env, req, 'fteklif-ip', 5))) return j({ hata: 'Kısa sürede çok fazla teklif isteği gönderildi. Lütfen bir süre sonra yeniden deneyin.' }, 429);
    let fd; try { fd = await req.formData(); } catch (e) { return j({ hata: 'Form okunamadı.' }, 400); }
    let v = {}; try { v = JSON.parse(String(fd.get('veri') || '{}').slice(0, 40000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
    if (v.web || !('web' in v)) return j({ ok: true, no: 0, url: '/' }); // bal küpü (alan formda her zaman bulunur)
    { const ts = +v.ts, ge = Date.now() - ts; if (!Number.isFinite(ts) || ge < 2500 || ge > 86400e3) return j({ hata: 'Lütfen formu doldurup tekrar gönderin.' }, 422); } // form sayfası zamanı zorunlu
    const mu = { ad: metin(v.ad, 120), eposta: metin(v.eposta, 160).toLowerCase(), tel: metin(v.tel, 20).replace(/[^\d+]/g, ''), firma: metin(v.firma, 120), vd: metin(v.vd, 80), vkn: metin(v.vkn, 11).replace(/\D/g, ''), il: metin(v.il, 40) };
    if (mu.ad.length < 3) return j({ hata: 'Adınızı ve soyadınızı yazın.' }, 422); if (!EPOSTA.test(mu.eposta)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422);
    if (mu.tel.replace(/\D/g, '').length < 10) return j({ hata: 'Geçerli bir telefon numarası yazın.' }, 422); if (v.onay !== true) return j({ hata: 'Aydınlatma metnini onaylayın.' }, 422);
    const KL0 = (Array.isArray(v.kalemler) ? v.kalemler : []).slice(0, 20).map((k) => kalemAl({ ...k, fiyat: null, kdv: null }, A)).filter((k) => k.ad || k.secim || k.aciklama);
    KL0.forEach((k) => { if (!k.ad) k.ad = 'Özel iş'; if (k.slug && !(ctx.urunAd && /^[\w\-|.]+$/.test(k.slug))) k.slug = null; });
    if (!KL0.length) return j({ hata: 'En az bir kalem yazın.' }, 422);
    const dos = fd.getAll('dosya').filter((f) => f && typeof f === 'object' && 'arrayBuffer' in f).slice(0, 6); if (dos.length > 5) return j({ hata: 'En çok 5 dosya ekleyebilirsiniz.' }, 422);
    for (const f of dos) { const u = String(f.name || '').split('.').pop().toLowerCase(); if (!UZ.includes(u)) return j({ hata: (f.name || 'Dosya') + ': bu dosya türü kabul edilmiyor.' }, 422); if (f.size > mb * 1048576) return j({ hata: (f.name || 'Dosya') + ': ' + mb + ' MB sınırını aşıyor.' }, 413); }
    const no = await yeniNo(env); // sıralı sayaç eşzamanlı isteklerde çakışıyordu
    const D = []; for (let i = 0; i < dos.length; i++) { const f = dos[i], buf = await f.arrayBuffer(), adD = metin(f.name, 120).replace(/[\\/:*?"<>|]/g, '_') || 'dosya'; await env.SIPARIS.put(KD(no, i), buf, { metadata: { ad: adD, tur: String(f.type || 'application/octet-stream').slice(0, 80) }, expirationTtl: 400 * 86400 }); D.push({ n: i, ad: adD, boyut: f.size, tur: String(f.type || '').slice(0, 80) }); }
    const kay = guvenliUrl(v.sayfa) ? metin(v.sayfa, 300) : '';
    const x = { no, gizli: gizliUret(), t: new Date().toISOString(), durum: 'yeni', musteri: mu, istenen: /^\d{4}-\d{2}-\d{2}$/.test(v.istenen || '') ? v.istenen : '', aciklama: uzun(v.aciklama, 3000), kalemler: KL0, dosyalar: D, kaynak: { tur: 'form', sayfa: kay, urun: KL0[0].slug || null },
      teklif: { gecerlilik: null, not: '', sartlar: A.sartlar, indirim: 0, kargo: 0 }, olaylar: [{ t: new Date().toISOString(), tur: 'olustu', m: 'Teklif formundan geldi' + (D.length ? ' · ' + D.length + ' dosya' : '') }] };
    await yaz(env, x); await dizinEkle(env, KDZ, no, x.t);
    const takip = origin + '/fiyat-teklifi/' + no + '/' + (await anahtar(env, x));
    const ozet = `<ul style="margin:0 0 12px;padding-left:18px">${KL0.map((k) => `<li>${esc(k.ad)} · ${esc(k.adet)} ${esc(k.birim)}${k.olcu ? ' · ' + esc(k.olcu) : ''}</li>`).join('')}</ul>`;
    await bildirMagaza(env, 'Yeni teklif isteği #' + no + ': ' + (mu.firma || mu.ad), `<h1 style="font-size:21px;margin:0 0 10px">Yeni teklif isteği #${no}</h1>${ozet}${x.aciklama ? `<p style="margin:0 0 10px;padding:12px 14px;background:#f4f6f3;border-radius:10px;white-space:pre-wrap">${esc(x.aciklama)}</p>` : ''}<p style="margin:0;font-size:14px;color:#4a5560">${esc(mu.ad)}${mu.firma ? ' · ' + esc(mu.firma) : ''} · ${esc(mu.eposta)} · ${esc(mu.tel)}${D.length ? ' · ' + D.length + ' dosya' : ''}</p>${epostaDugme(origin + '/yonetim#fiyat-teklifleri/' + no, 'Panelde fiyatlandır')}`);
    // Müşteriye otomatik e-posta gönderilmez (formdan girilen her adrese mağaza adına posta atılabiliyordu); takip bağlantısı yanıtta gösterilir, teklif hazırlanınca panelden gönderilir.
    return j({ ok: true, no, url: takip });
  }
  let m = p.match(/^\/fiyat-teklifi\/(\d{3,9})\/([a-f0-9]{24})(\/yazdir)?$/);
  if (m && req.method === 'GET') {
    const x = await oku(env, m[1]); if (!x || !esitMi(m[2], await anahtar(env, x))) return new Response(kabuk(null, { baslik: 'Bağlantı geçersiz', icerik: '<div class="ftKart"><h1>Bağlantı geçersiz</h1><p class="ftBos">Bu teklif bağlantısı geçersiz. Lütfen bize ulaşın.</p></div>', noindex: true }), { status: 404, headers: HD });
    if (await odemeKontrol(env, x)) await yaz(env, x);
    if (!m[3] && !x.gorulme) { x.gorulme = new Date().toISOString(); if (x.durum === 'gonderildi') olay(x, 'gorme', 'Müşteri teklifi görüntüledi'); await yaz(env, x); }
    const H = hesapla(x), base = origin + '/fiyat-teklifi/' + x.no + '/' + m[2];
    if (m[3]) { if (!['gonderildi', 'kabul', 'ret'].includes(x.durum)) return new Response('Teklif henüz hazırlanmadı.', { status: 409, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }); return new Response(yazdirHtml(x, H, mz, ad), { headers: { ...HD, 'X-Robots-Tag': 'noindex, nofollow' } }); }
    return new Response(kabuk(null, { baslik: 'Teklif No ' + x.no + ' · ' + ad, icerik: teklifIcerik(x, H, mz, ad, base, (kartAcik(await posAyar(env)) || (await kartHerhangiAcik(env)))), noindex: true }), { headers: { ...HD, 'X-Robots-Tag': 'noindex, nofollow' } });
  }
  m = p.match(/^\/api\/fiyat-teklifi\/(\d{3,9})\/([a-f0-9]{24})\/(kabul|ret)$/);
  if (m && req.method === 'POST') {
    if (!(await hiz(env, req, 'fteklif-yanit', 30))) return j({ hata: 'Çok fazla deneme. Biraz sonra tekrar deneyin.' }, 429);
    const x = await oku(env, m[1]); if (!x || !esitMi(m[2], await anahtar(env, x))) return j({ hata: 'Bağlantı geçersiz.' }, 404);
    if (durumu(x) !== 'gonderildi') return j({ hata: durumu(x) === 'suresi_doldu' ? 'Teklifin geçerlilik süresi dolmuş.' : 'Bu teklif için işlem yapılamaz.' }, 409);
    if ((+req.headers.get('content-length') || 0) > 4096) return j({ hata: 'İstek çok büyük.' }, 413);
    let v = {}; try { v = JSON.parse((await req.text()).slice(0, 2000) || '{}'); } catch (e) {}
    const H = hesapla(x), base = origin + '/fiyat-teklifi/' + x.no + '/' + m[2];
    if (m[3] === 'ret') { x.durum = 'ret'; x.ret_neden = uzun(v.neden, 500); olay(x, 'ret', 'Müşteri teklifi reddetti' + (x.ret_neden ? ': ' + x.ret_neden : '')); await yaz(env, x);
      await bildirMagaza(env, 'Teklif #' + x.no + ' reddedildi', `<h1 style="font-size:21px;margin:0 0 10px">Teklif #${x.no} reddedildi</h1><p>${esc((x.musteri || {}).firma || (x.musteri || {}).ad)}${x.ret_neden ? ': ' + esc(x.ret_neden) : ''}</p>${epostaDugme(origin + '/yonetim#fiyat-teklifleri/' + x.no, 'Panelde aç')}`); return j({ ok: true }); }
    // Müşteri gördüğü tutarı onaylar: teklif gönderildikten sonra değiştiyse kabul reddedilir
    if (!(Math.abs(sayi(v.tutar) - H.genel) < 0.01)) return j({ hata: 'Teklif güncellenmiş; lütfen sayfayı yenileyip yeni tutarı inceleyin.' }, 409);
    // Çifte kabul kilidi: kabul belirteci yazılır ve geri okunur; yarışı kaybeden istek tahsilat açmaz
    const bel = crypto.randomUUID(); x.durum = 'kabul'; x.kabul_t = new Date().toISOString(); x.kabul_bel = bel; x.kabul_tutar = H.genel; olay(x, 'kabul', 'Müşteri teklifi onayladı · ' + tl(H.genel));
    await yaz(env, x); { const y = await oku(env, x.no); if (!y || y.kabul_bel !== bel) return j({ hata: 'Bu teklif için işlem zaten yapıldı.' }, 409); }
    let link = null; if ((kartAcik(await posAyar(env)) || (await kartHerhangiAcik(env)))) { const r = await tahsilatOlusturHerhangi(env, { tutar: H.genel, aciklama: 'Fiyat teklifi #' + x.no, ad: (x.musteri || {}).ad, eposta: (x.musteri || {}).eposta, tel: (x.musteri || {}).tel, ref: 'teklif-' + x.no }, origin); if (r.url) { x.tahsilat = { id: r.id, url: r.url, tutar: H.genel, t: new Date().toISOString() }; link = r.url; olay(x, 'odeme', 'Ödeme linki oluşturuldu (tahsilat #' + r.id + ')'); } }
    await yaz(env, x);
    await bildirMagaza(env, 'Teklif #' + x.no + ' onaylandı · ' + tl(H.genel), `<h1 style="font-size:21px;margin:0 0 10px">Teklif #${x.no} onaylandı</h1><p>${esc((x.musteri || {}).firma || (x.musteri || {}).ad)} · ${tl(H.genel)}${link ? ' · ödeme linki müşteriye açıldı' : ' · kartla ödeme kapalı; ödeme için müşteriyle iletişime geçin'}</p>${epostaDugme(origin + '/yonetim#fiyat-teklifleri/' + x.no, 'Panelde aç')}`);
    if (link) await musteriyeYaz(env, x, 'Teklif #' + x.no + ' onaylandı · ödeme bağlantınız', `<h1 style="font-size:21px;margin:0 0 10px">Teklifi onayladınız</h1><p style="margin:0 0 12px">Toplam: <b>${tl(H.genel)}</b>. Ödemenizi aşağıdaki güvenli bağlantıdan kartla yapabilirsiniz.</p>${epostaDugme(link, 'Ödemeye geç')}<p style="margin:12px 0 0;font-size:13px;color:#64748b"><a href="${esc(base)}">Teklifi görüntüle</a></p>`);
    return j({ ok: true, url: link || null });
  }
  return null;
}

// ---------- Panel API (/quotes) ----------
const listeOzet = (x) => { const H = hesapla(x), d = durumu(x); return { no: x.no, t: x.t, durum: d, odendi: !!x.odendi, eski: !!x.eski, musteri: { ad: (x.musteri || {}).ad, firma: (x.musteri || {}).firma, eposta: (x.musteri || {}).eposta }, kalem: (x.kalemler || []).length, ozet: (x.kalemler || []).slice(0, 2).map((k) => k.ad + ' × ' + k.adet).join(', '), fiyatli: (x.kalemler || []).every((k) => k.fiyat != null), genel: H.genel, gecerlilik: (x.teklif || {}).gecerlilik || null, dosya: (x.dosyalar || []).length }; };
export async function fiyatTeklifPanel(req, env, p, j, yetki = { ana: true }) {
  if (!/^\/quotes(\/|$)/.test(p)) return null;
  const A = await ftAyar(env), origin = new URL(req.url).origin, govde = async () => { if ((+req.headers.get('content-length') || 0) > 65536) return { _buyuk: true }; try { return JSON.parse((await req.text()).slice(0, 65536) || '{}'); } catch (e) { return {}; } };
  // Müşteri bağlantısı (kabul/ret yetkisi taşır) yalnız ana yetkiye; gizli alanlar yanıtta yok
  const tam = async (x) => { const { gizli, kabul_bel, ...d } = x; return { ...d, durum_gor: durumu(x), hesap: hesapla(x), url: yetki.ana ? origin + '/fiyat-teklifi/' + x.no + '/' + (await anahtar(env, x)) : null, pos: (kartAcik(await posAyar(env)) || (await kartHerhangiAcik(env))) }; };
  if (p === '/quotes/settings') {
    if (req.method === 'GET') return j({ data: A, varsayilan: FT_VARS });
    if (req.method === 'PUT') { const v = await govde(), Y = { ...A }; if (v.aktif !== undefined) Y.aktif = !!v.aktif; for (const [k, n] of [['baslik', 80], ['metin', 400]]) if (v[k] !== undefined) Y[k] = metin(v[k], n) || FT_VARS[k]; if (v.sartlar !== undefined) Y.sartlar = uzun(v.sartlar, 1500);
      if (v.gecerlilik_gun !== undefined) Y.gecerlilik_gun = Math.max(1, Math.min(365, parseInt(v.gecerlilik_gun, 10) || 15)); if (v.kdv !== undefined) Y.kdv = Math.max(0, Math.min(100, sayi(v.kdv))); if (v.dosya_mb !== undefined) Y.dosya_mb = Math.max(1, Math.min(20, parseInt(v.dosya_mb, 10) || 15));
      await env.SIPARIS.put(KA, JSON.stringify(Y)); return j({ data: Y }); }
    return j({ hata: 'yöntem' }, 405);
  }
  if (p === '/quotes' && req.method === 'GET') {
    if (yetki.ana) { try { await gecis(env, A); } catch (e) {} } // yazma içeren geçiş yalnız ana yetkide (okuma yetkisi yazmaz)
    const L = [...new Set(await dizinIdler(env, KDZ, 400))], X = (await Promise.all(L.map((n) => oku(env, n)))).filter(Boolean).map(listeOzet);
    const say = {}; X.forEach((x) => { say[x.durum] = (say[x.durum] || 0) + 1; });
    return j({ data: X, say, ayar: { aktif: A.aktif }, form: origin + '/teklif-iste', pos: (kartAcik(await posAyar(env)) || (await kartHerhangiAcik(env))) });
  }
  if (p === '/quotes' && req.method === 'POST') { // panelden elle teklif (telefonla gelen istek)
    const v = await govde(), mu = { ad: metin(v.ad, 120), eposta: metin(v.eposta, 160).toLowerCase(), tel: metin(v.tel, 20).replace(/[^\d+]/g, ''), firma: metin(v.firma, 120), vd: '', vkn: '', il: '' };
    if (mu.ad.length < 2 && mu.firma.length < 2) return j({ hata: 'Müşteri adını ya da firmayı yazın.' }, 422); if (mu.eposta && !EPOSTA.test(mu.eposta)) return j({ hata: 'E-posta adresi geçersiz.' }, 422);
    const no = await yeniNo(env);
    const x = { no, gizli: gizliUret(), t: new Date().toISOString(), durum: 'hazirlaniyor', musteri: mu, istenen: '', aciklama: uzun(v.aciklama, 3000), kalemler: [kalemAl({ ad: v.kalem || 'Kalem 1', adet: 1 }, A)], dosyalar: [], kaynak: { tur: 'panel' }, teklif: { gecerlilik: null, not: '', sartlar: A.sartlar, indirim: 0, kargo: 0 }, olaylar: [{ t: new Date().toISOString(), tur: 'olustu', m: 'Panelden oluşturuldu', kim: 'Panel' }] };
    await yaz(env, x); await dizinEkle(env, KDZ, no, x.t); return j({ data: await tam(x) }, 201);
  }
  let m = p.match(/^\/quotes\/(\d{3,9})\/files\/(\d{1,2})$/);
  if (m && req.method === 'GET') { const x = await oku(env, m[1]); const d = x && (x.dosyalar || []).find((y) => y.n === +m[2]); if (!d) return j({ hata: 'Dosya bulunamadı.' }, 404);
    const r = await env.SIPARIS.getWithMetadata(d.eski ? 'baski-dosya:' + d.eski : KD(x.no, d.n), 'arrayBuffer'); if (!r || !r.value) return j({ hata: 'Dosyanın saklama süresi dolmuş.' }, 404);
    return new Response(r.value, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(d.ad || 'dosya')}`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } }); }
  m = p.match(/^\/quotes\/(\d{3,9})(?:\/(send|payment-link|note))?$/); if (!m) return j({ hata: 'uç nokta bulunamadı' }, 404);
  const x = await oku(env, m[1]); if (!x) return j({ hata: 'Teklif bulunamadı.' }, 404);
  if (!m[2] && req.method === 'GET') { if (await odemeKontrol(env, x)) await yaz(env, x); return j({ data: await tam(x) }); }
  if (!m[2] && req.method === 'DELETE') { for (const d of x.dosyalar || []) if (!d.eski) await env.SIPARIS.delete(KD(x.no, d.n)); await env.SIPARIS.delete(K(x.no)); await dizinSil(env, KDZ, x.no); { const L = (await env.SIPARIS.get(KL, 'json')) || []; if (L.includes(x.no)) await env.SIPARIS.put(KL, JSON.stringify(L.filter((n) => n !== x.no))); } return j({ data: null }); }
  const v = await govde(); if (v._buyuk) return j({ hata: 'İstek çok büyük.' }, 413);
  if (!m[2] && req.method === 'PUT') {
    if (['kabul', 'ret'].includes(x.durum) && (Array.isArray(v.kalemler) || (v.teklif && typeof v.teklif === 'object' && ['indirim', 'kargo', 'gecerlilik'].some((k) => v.teklif[k] !== undefined)) || (v.musteri && typeof v.musteri === 'object'))) return j({ hata: 'Onaylanmış ya da reddedilmiş teklifin tutarı ve müşteri bilgileri değiştirilemez.' }, 409);
    if (v.musteri && typeof v.musteri === 'object' && v.musteri.eposta !== undefined && x.durum === 'gonderildi' && !yetki.ana && metin(v.musteri.eposta, 160).toLowerCase() !== ((x.musteri || {}).eposta || '')) return j({ hata: 'Gönderilmiş teklifin e-posta adresini yalnız ana yetkili değiştirebilir.' }, 403);
    if (Array.isArray(v.kalemler)) { if (['kabul'].includes(x.durum)) return j({ hata: 'Onaylanmış teklifin kalemleri değiştirilemez.' }, 409); const Y = v.kalemler.slice(0, 40).map((k) => kalemAl(k, A)).filter((k) => k.ad); if (!Y.length) return j({ hata: 'En az bir kalem kalmalı.' }, 422); x.kalemler = Y; }
    if (v.teklif && typeof v.teklif === 'object') { const T = x.teklif || {}; const t = v.teklif; if (t.gecerlilik !== undefined) T.gecerlilik = /^\d{4}-\d{2}-\d{2}$/.test(t.gecerlilik || '') ? t.gecerlilik : null; if (t.not !== undefined) T.not = uzun(t.not, 2000); if (t.sartlar !== undefined) T.sartlar = uzun(t.sartlar, 1500); if (t.indirim !== undefined) T.indirim = Math.max(0, yuv(sayi(t.indirim))); if (t.kargo !== undefined) T.kargo = Math.max(0, yuv(sayi(t.kargo))); x.teklif = T; }
    if (v.musteri && typeof v.musteri === 'object') { const mu = x.musteri || {}; for (const [k, n] of [['ad', 120], ['firma', 120], ['tel', 20], ['vd', 80], ['vkn', 11], ['il', 40]]) if (v.musteri[k] !== undefined) mu[k] = metin(v.musteri[k], n); if (v.musteri.eposta !== undefined) { const e = metin(v.musteri.eposta, 160).toLowerCase(); if (e && !EPOSTA.test(e)) return j({ hata: 'E-posta adresi geçersiz.' }, 422); if (e !== (mu.eposta || '')) { const eskiE = mu.eposta || ''; mu.eposta = e; if (x.durum === 'gonderildi' || x.gizli) { x.gizli = gizliUret(); olay(x, 'eposta', 'Müşteri e-postası değişti (' + (eskiE || '—') + ' → ' + (e || '—') + '); takip bağlantısı yenilendi', 'Panel'); if (x.durum === 'gonderildi') { x.durum = 'hazirlaniyor'; olay(x, 'durum', 'E-posta değiştiği için teklif yeniden gönderilmeli', 'Panel'); } } } } x.musteri = mu; }
    if (v.durum && ['yeni', 'hazirlaniyor', 'ret'].includes(v.durum) && v.durum !== x.durum) { if (x.durum === 'kabul') return j({ hata: 'Onaylanmış teklifin durumu değiştirilemez.' }, 409); x.durum = v.durum; olay(x, 'durum', 'Durum: ' + DURUM[v.durum], 'Panel'); }
    if (v.kaydet_olay) olay(x, 'duzen', 'Teklif güncellendi', 'Panel');
    if (x.durum === 'gonderildi' && (Array.isArray(v.kalemler) || (v.teklif && typeof v.teklif === 'object')) && hesapla(x).genel !== (x.teklif || {}).gonderilen_tutar) { x.durum = 'hazirlaniyor'; olay(x, 'durum', 'Gönderilmiş teklif değiştirildi; müşteriye yeniden gönderilmeli', 'Panel'); } // müşteri eski tutarı onaylayamaz
    await yaz(env, x); return j({ data: await tam(x) });
  }
  if (m[2] === 'note' && req.method === 'POST') { const n = uzun(v.not, 1000); if (!n) return j({ hata: 'Notu yazın.' }, 422); olay(x, 'not', n, 'Panel'); await yaz(env, x); return j({ data: await tam(x) }); }
  if (m[2] === 'send' && req.method === 'POST') {
    if (x.durum === 'kabul') return j({ hata: 'Bu teklif zaten onaylandı.' }, 409);
    if (!(x.kalemler || []).length || x.kalemler.some((k) => k.fiyat == null || !(k.adet > 0))) return j({ hata: 'Göndermeden önce her kalemin adedini ve birim fiyatını girin.' }, 422);
    const H = hesapla(x); if (!(H.genel > 0)) return j({ hata: 'Teklif toplamı sıfır olamaz.' }, 422);
    x.teklif = x.teklif || {}; if (!x.teklif.gecerlilik || x.teklif.gecerlilik < gun(0)) x.teklif.gecerlilik = gun(A.gecerlilik_gun); x.teklif.gonderim = new Date().toISOString();
    if (!x.gizli) x.gizli = gizliUret(); // eski kayıt: yeniden gönderimde kayda özel anahtara geçer (eski bağlantı geçersizleşir)
    x.durum = 'gonderildi'; x.gorulme = null; x.teklif.gonderilen_tutar = H.genel; const url = origin + '/fiyat-teklifi/' + x.no + '/' + (await anahtar(env, x));
    let bilgi = 'kopya'; if (v.eposta !== false) { const r = await musteriyeYaz(env, x, 'Fiyat teklifiniz hazır · No ' + x.no, `<h1 style="font-size:21px;margin:0 0 10px">Fiyat teklifiniz hazır</h1><p style="margin:0 0 12px">Merhaba ${esc(((x.musteri || {}).ad || '').split(' ')[0])}, isteğiniz için hazırladığımız teklif aşağıdadır. Teklif <b>${esc(tarihS(x.teklif.gecerlilik))}</b> tarihine kadar geçerlidir.</p>${kalemTabloE(H)}${x.teklif.not ? `<p style="margin:0 0 10px;padding:12px 14px;background:#f4f6f3;border-radius:10px;white-space:pre-wrap">${esc(x.teklif.not)}</p>` : ''}${epostaDugme(url, 'Teklifi incele ve onayla')}`);
      if (!r.ok) { olay(x, 'gonder', 'Teklif hazırlandı; e-posta gönderilemedi: ' + (r.hata || ''), 'Panel'); await yaz(env, x); return j({ data: { ...(await tam(x)), uyari: 'E-posta gönderilemedi: ' + (r.hata || '') + '. Bağlantıyı kopyalayıp müşteriye iletebilirsiniz.' } }); } bilgi = 'e-posta'; }
    olay(x, 'gonder', 'Teklif gönderildi (' + bilgi + ') · ' + tl(H.genel) + ' · geçerlilik ' + tarihS(x.teklif.gecerlilik), 'Panel'); await yaz(env, x); return j({ data: await tam(x) });
  }
  if (m[2] === 'payment-link' && req.method === 'POST') {
    if (x.durum !== 'kabul') return j({ hata: 'Ödeme linki yalnız onaylanmış teklif için oluşturulur.' }, 409); if (x.tahsilat && x.tahsilat.url && !v.yenile) return j({ data: await tam(x) });
    const H = hesapla(x), tutar = x.kabul_tutar != null ? x.kabul_tutar : H.genel; // müşterinin onayladığı tutar
    if (x.tahsilat && x.tahsilat.id) { const d = await tahsilatDurum(env, x.tahsilat.id); if (d === 'odendi' || d === 'kontrol') return j({ hata: 'Mevcut ödeme linkiyle ödeme alınmış ya da kontrol ediliyor; yeni link oluşturulamaz.' }, 409); }
    const r = await tahsilatOlusturHerhangi(env, { tutar, aciklama: 'Fiyat teklifi #' + x.no, ad: (x.musteri || {}).ad, eposta: (x.musteri || {}).eposta, tel: (x.musteri || {}).tel, ref: 'teklif-' + x.no }, origin);
    if (r.hata) return j({ hata: r.hata }, 409); if (x.tahsilat && x.tahsilat.id) { try { if (await tahsilatKapat(env, x.tahsilat.id, 'Teklif #' + x.no + ' için yeni ödeme linki oluşturuldu')) olay(x, 'odeme', 'Eski ödeme linki kapatıldı (tahsilat #' + x.tahsilat.id + ')', 'Panel'); } catch (e) {} }
    x.tahsilat = { id: r.id, url: r.url, tutar, t: new Date().toISOString() }; olay(x, 'odeme', 'Ödeme linki oluşturuldu (tahsilat #' + r.id + ')', 'Panel'); await yaz(env, x); return j({ data: await tam(x) });
  }
  return j({ hata: 'yöntem' }, 405);
}
