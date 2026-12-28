// Sipariş ve stok otomasyonları (Panel › Ayarlar › Otomasyonlar):
//  • Havale hatırlatma: ödemesi gelmeyen havale/EFT siparişine, belirlenen saatte bir kez hatırlatma e-postası (IBAN ve tutarla)
//  • Havale ödeme kontrolü: belirlenen sürede ödenmeyen havale/EFT siparişini otomatik iptal (stok geri, müşteriye iptal e-postası)
//  • Düşük stok uyarısı: stoğu eşiğin altına inen yayındaki ürünler, günde bir bildirim adresine (yalnız liste değişince)
// KV "oto-ayar". Saatlik çalışır (scheduled); düşük stok günlük denetimde.
import { siparisOtoIptal } from './siparis-api.js';
import { epostaOlay } from './eposta.js';
import { katalogOku, urunDisa } from './katalog-api.js';
import { RAPOR as SR_RAPOR, DURUM as SR_DURUM, CARPAN as SR_CARPAN, HARIC as SR_HARIC } from './serinova-takip.js';
import { tedarikOzet, SON as SON_OZET } from './tedarik-ozet.js';

const VARSAYILAN = { havale_hatirlat: true, havale_hatirlat_saat: 24, havale_iptal: false, havale_iptal_saat: 48, dusuk_stok: true, dusuk_stok_esik: 5, serinova_takip: true, serinova_otomatik: true, serinova_esik: 10, serinova_carpan: SR_CARPAN, serinova_haric: SR_HARIC, tedarik_ozet: true, tedarik_ozet_saat: 9, bitkim_takip: false, bitkim_otomatik: false, bitkim_esik: 5 }; // bitkim.com takibi kapalı (28 Aralık 2026: ürünler kaldırıldı)
export async function otoAyar(env) { return { ...VARSAYILAN, ...((await env.SIPARIS.get('oto-ayar', 'json')) || {}) }; }

async function sonSiparisler(env, n) { const ad = []; let c; do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: c }); ad.push(...r.keys.map((x) => x.name)); c = r.list_complete ? null : r.cursor; } while (c); return ad.slice(-n); }

export async function havaleKontrol(env, BASE) {
  try {
    const a = await otoAyar(env); if (!a.havale_hatirlat && !a.havale_iptal) return { hatirlatilan: 0, iptal: 0 };
    let h = 0, ip = 0;
    for (const k of await sonSiparisler(env, 400)) {
      const o = await env.SIPARIS.get(k, 'json');
      if (!o || o.odeme !== 'eft' || o.durum !== 'odeme_bekleniyor' || ['odendi', 'kontrol'].includes(o.odeme_durum)) continue;
      const saat = (Date.now() - Date.parse(o.tarih)) / 3600e3;
      if (a.havale_iptal && saat >= +a.havale_iptal_saat && Date.parse(o.tarih) >= Date.parse(a.havale_iptal_t || 0)) { // açılmadan önceki siparişlere dokunulmaz
        await siparisOtoIptal(env, BASE, k, o, `Havale/EFT ödemesi ${a.havale_iptal_saat} saat içinde gelmediği için otomatik iptal`);
        await epostaOlay(env, 'musteri_iptal', { ...o, iptal_neden: `Ödemeniz ${a.havale_iptal_saat} saat içinde hesabımıza ulaşmadığı için siparişiniz iptal edildi. Ödeme yaptıysanız bu e-postayı yanıtlayın; siparişinizi yeniden açalım.` }); ip++; continue;
      }
      if (a.havale_hatirlat && !o.havale_hatirlatma && saat >= +a.havale_hatirlat_saat && (!a.havale_iptal || saat < +a.havale_iptal_saat)) {
        o.havale_hatirlatma = new Date().toISOString(); o.gecmis = [...(o.gecmis || []), { t: o.havale_hatirlatma, m: 'Havale/EFT ödeme hatırlatma e-postası gönderildi', k: 'Sistem (otomasyon)' }];
        await env.SIPARIS.put(k, JSON.stringify(o)); await epostaOlay(env, 'havale_hatirlat', { ...o, iptal_saat: a.havale_iptal ? +a.havale_iptal_saat : 0 }); h++;
      }
    }
    return { hatirlatilan: h, iptal: ip };
  } catch (e) { return null; }
}

export async function dusukStokKontrol(env, BASE, URUNLER, zorla) {
  try {
    const a = await otoAyar(env); if (!a.dusuk_stok && !zorla) return null;
    const K = await katalogOku(env), esik = Math.max(0, +a.dusuk_stok_esik || 0), L = [];
    for (const s of [...new Set([...URUNLER, ...Object.keys(K).filter((x) => K[x] && K[x].yeni)])]) {
      const u = urunDisa(s, BASE, K); if (!u || !u.active || u.bundle) continue;
      u.variants.forEach((v) => { if (v.stock != null && v.stock <= esik) L.push({ slug: s, ad: u.name + (v.variant_name ? ' – ' + v.variant_name : ''), stok: v.stock, sku: v.sku || '' }); });
    }
    L.sort((x, y) => x.stok - y.stok);
    const imza = L.map((x) => x.slug + ':' + x.ad + ':' + (x.stok <= 0 ? 0 : 1)).join('|'), eski = await env.SIPARIS.get('oto-dusuk-imza');
    if (L.length && (zorla || imza !== eski)) { await epostaOlay(env, 'dusuk_stok', { liste: L, esik }); await env.SIPARIS.put('oto-dusuk-imza', imza); }
    if (!L.length && eski) await env.SIPARIS.delete('oto-dusuk-imza');
    return { liste: L, esik };
  } catch (e) { return null; }
}

// Panel API: /automations GET|PUT, /automations/low-stock GET (önizleme), /automations/run POST
export async function otomasyonApi(req, env, p, j, BASE, URUNLER) {
  if (!p.startsWith('/automations')) return null;
  if (p === '/automations' && req.method === 'GET') return j({ data: await otoAyar(env) });
  if (p === '/automations' && req.method === 'PUT') {
    let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const a = await otoAyar(env);
    const iptalOnce = !!a.havale_iptal;
    for (const k of ['havale_hatirlat', 'havale_iptal', 'dusuk_stok', 'serinova_takip', 'serinova_otomatik', 'tedarik_ozet', 'bitkim_takip', 'bitkim_otomatik']) if (v[k] !== undefined) a[k] = !!v[k];
    if (a.havale_iptal && !iptalOnce) a.havale_iptal_t = new Date().toISOString(); // açılış anı: yalnız bundan sonra gelen siparişler otomatik iptal edilir
    const sayi = (k, min, max, ad) => { if (v[k] === undefined) return null; const n = parseInt(v[k], 10); if (!(n >= min && n <= max)) return ad + ` ${min}–${max} arasında olmalı.`; a[k] = n; return null; };
    const h = sayi('havale_hatirlat_saat', 1, 168, 'Hatırlatma saati') || sayi('havale_iptal_saat', 6, 336, 'İptal süresi') || sayi('dusuk_stok_esik', 0, 1000, 'Stok eşiği') || sayi('serinova_esik', 0, 100000, 'Serinova stok eşiği') || sayi('bitkim_esik', 0, 1000, 'Canlı bitki stok eşiği') || sayi('tedarik_ozet_saat', 0, 23, 'Özet saati');
    if (h) return j({ hata: h }, 422);
    if (v.serinova_carpan !== undefined) { const c = Math.round(parseFloat(String(v.serinova_carpan).replace(',', '.')) * 10000) / 10000; if (!(c >= 1 && c <= 5)) return j({ hata: 'Serinova fiyat çarpanı 1 ile 5 arasında olmalı (ör. 1,25 = %25 üstü).' }, 422); a.serinova_carpan = c; }
    if (v.serinova_haric !== undefined) { const L = (Array.isArray(v.serinova_haric) ? v.serinova_haric : String(v.serinova_haric).split(/[\s,;]+/)).map((x) => String(x).trim().toUpperCase()).filter(Boolean); if (L.length > 500 || L.some((x) => !/^[A-Z0-9._-]{2,60}$/.test(x))) return j({ hata: 'Hariç tutulan Serinova stok kodları yalnız harf, rakam, nokta, tire ve alt çizgi içerebilir (en çok 500).' }, 422); a.serinova_haric = [...new Set(L)]; }
    if (a.havale_iptal && a.havale_hatirlat && a.havale_hatirlat_saat >= a.havale_iptal_saat) return j({ hata: 'Hatırlatma, iptalden önce gitmeli: hatırlatma saati iptal süresinden küçük olmalı.' }, 422);
    await env.SIPARIS.put('oto-ayar', JSON.stringify(a)); return j({ data: a });
  }
  if (p === '/automations/low-stock' && req.method === 'GET') {
    const a = await otoAyar(env), K = await katalogOku(env), esik = Math.max(0, +a.dusuk_stok_esik || 0), L = [];
    for (const s of [...new Set([...URUNLER, ...Object.keys(K).filter((x) => K[x] && K[x].yeni)])]) { const u = urunDisa(s, BASE, K); if (!u || !u.active || u.bundle) continue; u.variants.forEach((v) => { if (v.stock != null && v.stock <= esik) L.push({ slug: s, ad: u.name + (v.variant_name ? ' – ' + v.variant_name : ''), stok: v.stock }); }); }
    return j({ data: L.sort((x, y) => x.stok - y.stok), esik });
  }
  if (p === '/automations/serinova' && req.method === 'GET') { // Serinova takibi: son rapor ve süren turun ilerlemesi
    const [r, d] = await Promise.all([env.SIPARIS.get(SR_RAPOR, 'json'), env.SIPARIS.get(SR_DURUM, 'json')]);
    return j({ data: { rapor: r || null, tur: d && d.yollar ? { i: d.i, n: d.yollar.length, basla: d.basla } : null, bitis: (d && d.bitis) || null, yok: !!(d && d.yok) } }); }
  if (p === '/automations/supplier-summary/send' && req.method === 'POST') { const r = await tedarikOzet(env, { zorla: true, ayar: await otoAyar(env) }); if (!r) return j({ hata: 'Henüz tamamlanmış bir tarama yok.' }, 409); if (r.r && r.r.ok === false) return j({ hata: r.r.hata || 'E-posta gönderilemedi' }, 502); return j({ data: { ok: true } }); }
  if (p === '/automations/supplier-summary' && req.method === 'GET') return j({ data: (await env.SIPARIS.get(SON_OZET, 'json')) || null });
  if (p === '/automations/serinova/send' && req.method === 'POST') { const r = await env.SIPARIS.get(SR_RAPOR, 'json'); if (!r) return j({ hata: 'Henüz tamamlanmış bir tarama yok.' }, 409); await epostaOlay(env, 'serinova_degisim', r); return j({ data: { ok: true } }); }
  // bitkim.com canlı bitki takibi kaldırıldı (kullanıcı isteği, 28 Aralık 2026): panel kartı gizlenir (yok), rapor gönderilmez
  if (p === '/automations/bitkim' && req.method === 'GET') return j({ data: { rapor: null, tur: null, bitis: null, yok: true } });
  if (p === '/automations/bitkim/send' && req.method === 'POST') return j({ hata: 'Canlı bitki tedarikçi takibi kaldırıldı.' }, 410);
  if (p === '/automations/havale-preview' && req.method === 'GET') { // açıkken / açılırsa etkilenecek siparişler (önizleme, hiçbir şey değiştirmez)
    const a = await otoAyar(env), L = []; for (const k of await sonSiparisler(env, 400)) { const o = await env.SIPARIS.get(k, 'json'); if (!o || o.odeme !== 'eft' || o.durum !== 'odeme_bekleniyor' || ['odendi', 'kontrol'].includes(o.odeme_durum)) continue;
      const saat = (Date.now() - Date.parse(o.tarih)) / 3600e3, kapsam = a.havale_iptal && Date.parse(o.tarih) >= Date.parse(a.havale_iptal_t || 0);
      L.push({ no: o.no, tarih: o.tarih, toplam: o.toplam, ad: (o.musteri || {}).ad || '', saat: Math.floor(saat), iptal_kalan: kapsam ? Math.max(0, Math.ceil(+a.havale_iptal_saat - saat)) : null, kapsam_disi: !kapsam }); }
    return j({ data: { liste: L.sort((x, y) => y.saat - x.saat).slice(0, 50), acik: !!a.havale_iptal, acilis: a.havale_iptal_t || null, sure: +a.havale_iptal_saat } }); }
  if (p === '/automations/run' && req.method === 'POST') { let v = {}; try { v = await req.json(); } catch (e) {} if (v.tur === 'dusuk_stok') return j({ data: await dusukStokKontrol(env, BASE, URUNLER, true) }); if (v.tur === 'havale') return j({ data: await havaleKontrol(env, BASE) }); return j({ hata: 'tur' }, 422); }
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
