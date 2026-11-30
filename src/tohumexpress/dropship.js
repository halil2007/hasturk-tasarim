// Uygulama: Tedarikçi XML ve Dropshipping (Panel › Ayarlar › Uygulamalar; açıkken Ürünler menüsünde).
// Tedarikçiler Ürünler › Tanımlamalar › Tedarikçiler'deki kayıtlardır; burada her birine dropshipping ayarı eklenir.
//  A) XML eşitleme: tedarikçinin XML adresi okunur (en çok 20 MB), kayıt ve alanlar kendiliğinden bulunur, stok kodu/barkodla eşleşir;
//     stok (ve isteğe bağlı kâr kuralıyla fiyat) yazılır. Önizleme; fiyatı sınırdan fazla değişen satır onaya düşer; stokların çoğu
//     birden sıfıra iniyorsa ya da kayıtların çoğu okunamıyorsa işlem durur. Her eşitleme kaydedilir, son eşitleme geri alınabilir.
//  B) Sipariş iletimi: tedarikçiye atanmış (ürünün tedarikçisi ya da marka / SKU ön eki / etiket kuralı) ürün içeren ödenmiş sipariş,
//     tedarikçiye e-postayla bildirilir; tedarikçi üyeliksiz kendi sayfasında siparişleri ve alıcı adresini görür, takip numarasını
//     girer → sipariş kargoya verildi olur, müşteriye kargo e-postası gider. İptal edilen sipariş "göndermeyin" görünür.
//     Havale siparişi ödeme gelene kadar iletilmez. Bekleyenler için günlük özet e-postası (saat ayarlı).
// KV: "app:drop" { aktif, t: { <tid>: { gonder, kurallar:{markalar,sku,etiketler}, not, token, gunluk_saat, xml:{ url, kayit, alt, alan:{kod,barkod,stok,fiyat}, eslesme,
//      fiyat_guncelle, kar, kdv, yuvarla, sinir, aralik, son } } } }, "drop-log:<tid>" [son 20 eşitleme], "drop-onay:<tid>" [onay bekleyen fiyatlar]
import { katalogOku, katalogYaz, urunDisa, tekGuncelle } from './katalog-api.js';
import { epostaOlay } from './eposta.js';

const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
export async function dropAyar(env) { const a = (await env.SIPARIS.get('app:drop', 'json')) || {}; return { aktif: !!a.aktif, t: a.t || {} }; }
const tedarikciler = async (env) => (await env.SIPARIS.get('tedarikciler', 'json')) || [];
const yeniToken = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');

// ---------- XML okuma ----------
const cdata = (s) => String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
const ADAY = { kod: ['stokkodu', 'stok_kodu', 'stockcode', 'stock_code', 'sku', 'urunkodu', 'urun_kodu', 'productcode', 'product_code', 'modelkodu', 'code', 'kod', 'g:id', 'id'], barkod: ['barkod', 'barcode', 'gtin', 'g:gtin', 'ean', 'ean13'],
  stok: ['stok', 'stock', 'stokadedi', 'stok_adedi', 'miktar', 'quantity', 'qty', 'adet', 'amount', 'g:quantity', 'inventory'], fiyat: ['alisfiyati', 'alis_fiyati', 'bayifiyati', 'bayi_fiyati', 'fiyat', 'price', 'satisfiyati', 'satis_fiyati', 'g:price', 'price1', 'listprice', 'list_price'] };
function kayitlar(xml, kayit, alt) {
  const tagSay = {}; for (const m of xml.matchAll(/<([A-Za-z_][\w:.-]*)[\s>]/g)) tagSay[m[1]] = (tagSay[m[1]] || 0) + 1;
  if (!kayit) { const on = ['urun', 'Urun', 'URUN', 'product', 'Product', 'PRODUCT', 'item', 'Item', 'ITEM', 'entry', 'row', 'Row', 'satir', 'Stok', 'stok_urun'];
    kayit = on.find((t) => tagSay[t] > 0) || Object.entries(tagSay).filter(([t, n]) => n > 1 && !ADAY.stok.includes(t.toLowerCase()) && !ADAY.kod.includes(t.toLowerCase())).sort((a, b) => a[1] - b[1]).pop()?.[0]; }
  if (!kayit) return { kayit: null, L: [], etiketler: [] };
  const L = [], es = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const alanlar = (ic) => { const o = {}; for (const m of ic.matchAll(/<([A-Za-z_][\w:.-]*)\b[^>]*>([\s\S]*?)<\/\1>/g)) { const k = m[1]; if (alt && k === alt) continue; if (o[k] === undefined && !/<[A-Za-z_][\w:.-]*\b[^>]*>[\s\S]*<\//.test(m[2].replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, ''))) o[k] = cdata(m[2]); } for (const m of ic.matchAll(/<([A-Za-z_][\w:.-]*)\b([^>]*)\/>/g)) { /* öznitelikli boş etiketler atlanır */ } return o; };
  for (const m of xml.matchAll(new RegExp('<' + es(kayit) + '\\b[^>]*>([\\s\\S]*?)</' + es(kayit) + '>', 'g'))) {
    const ic = m[1], ana = alanlar(alt ? ic.replace(new RegExp('<' + es(alt) + '\\b[^>]*>[\\s\\S]*?</' + es(alt) + '>', 'g'), '') : ic);
    if (alt) { let var_ = false; for (const n of ic.matchAll(new RegExp('<' + es(alt) + '\\b[^>]*>([\\s\\S]*?)</' + es(alt) + '>', 'g'))) { var_ = true; L.push({ ...ana, ...alanlar(n[1]) }); } if (!var_) L.push(ana); }
    else L.push(ana);
    if (L.length >= 100000) break;
  }
  const et = [...new Set(L.slice(0, 50).flatMap((x) => Object.keys(x)))];
  return { kayit, L, etiketler: et };
}
const alanBul = (et, tur) => { const lo = et.map((x) => x.toLowerCase()); for (const a of ADAY[tur]) { const i = lo.indexOf(a); if (i >= 0) return et[i]; } return null; };
const sayi = (x) => { if (x == null || x === '') return null; let s = String(x).replace(/[^\d.,-]/g, ''); if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); const n = +s; return isFinite(n) ? n : null; };
const yuvarla = (n, y) => y === 'tam' ? Math.round(n) : y === '90' ? Math.max(0.9, Math.floor(n) + 0.9) : y === '99' ? Math.max(0.99, Math.floor(n) + 0.99) : Math.round(n * 100) / 100;

export async function xmlEsitle(env, BASE, URUNLER, tid, { onizle = false, elle = false } = {}) {
  const A = await dropAyar(env), c = A.t[tid]; if (!c || !c.xml || !c.xml.url) return { hata: 'Bu tedarikçi için XML adresi yok.' };
  const x = c.xml; let xml;
  try { const r = await fetch(x.url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; magaza-stok-esitleme)' }, cf: { cacheTtl: 0 } }); if (!r.ok) return { hata: 'XML adresi yanıt vermedi (HTTP ' + r.status + ').' };
    const b = await r.arrayBuffer(); if (b.byteLength > 20 * 1024 * 1024) return { hata: 'XML 20 MB sınırını aşıyor.' }; xml = new TextDecoder(/encoding=["']?(iso-8859-9|windows-1254)/i.test(new TextDecoder().decode(b.slice(0, 200))) ? 'windows-1254' : 'utf-8').decode(b); }
  catch (e) { return { hata: 'XML okunamadı: ' + e.message }; }
  const { kayit, L, etiketler } = kayitlar(xml, x.kayit || null, x.alt || null);
  if (!L.length) return { hata: 'XML içinde ürün kaydı bulunamadı. Kayıt etiketini (ör. Urun, product, item) elle yazın.', etiketler };
  const al = { kod: (x.alan && x.alan.kod) || alanBul(etiketler, 'kod'), barkod: (x.alan && x.alan.barkod) || alanBul(etiketler, 'barkod'), stok: (x.alan && x.alan.stok) || alanBul(etiketler, 'stok'), fiyat: (x.alan && x.alan.fiyat) || alanBul(etiketler, 'fiyat') };
  if (!al.stok) return { hata: 'Stok alanı bulunamadı; alan eşleştirmesinden seçin.', kayit, etiketler, ornek: L.slice(0, 3), alan: al };
  const K = await katalogOku(env), idx = new Map(), mevcut = new Map();
  for (const s of [...new Set([...URUNLER, ...Object.keys(K).filter((y) => K[y] && K[y].yeni)])]) { const u = urunDisa(s, BASE, K); if (!u) continue;
    u.variants.forEach((v) => { const h = { slug: s, deger: u.variant_type ? v.variant_name : null, ad: u.name + (u.variant_type && v.variant_name ? ' – ' + v.variant_name : ''), stok: v.stock, fiyat: v.price }; const an = s + '|' + (h.deger || '');
      mevcut.set(an, h); if (x.eslesme !== 'barkod' && v.sku) idx.set('k:' + String(v.sku).trim().toLowerCase(), an); if (x.eslesme !== 'kod' && v.barcode) idx.set('b:' + String(v.barcode).trim().toLowerCase(), an); }); }
  const D = [], esles = new Set(); let okunamayan = 0, sifira = 0, oncedenVar = 0;
  for (const r of L) {
    const kod = al.kod && r[al.kod] ? String(r[al.kod]).trim().toLowerCase() : '', bk = al.barkod && r[al.barkod] ? String(r[al.barkod]).trim().toLowerCase() : '';
    const an = (kod && idx.get('k:' + kod)) || (bk && idx.get('b:' + bk)); if (!an || esles.has(an)) continue; esles.add(an);
    const h = mevcut.get(an), st = sayi(r[al.stok]); if (st == null) { okunamayan++; continue; }
    const yeniStok = Math.max(0, Math.floor(st)); let yeniFiyat = null, onay = false;
    if (x.fiyat_guncelle && al.fiyat) { const f = sayi(r[al.fiyat]); if (f != null && f > 0) { yeniFiyat = yuvarla(f * (1 + (+x.kar || 0) / 100) * (1 + (+x.kdv || 0) / 100), x.yuvarla); if (h.fiyat > 0 && Math.abs(yeniFiyat - h.fiyat) / h.fiyat * 100 > (+x.sinir || 20)) onay = true; if (yeniFiyat === h.fiyat) yeniFiyat = null; } }
    if ((h.stok || 0) > 0) { oncedenVar++; if (yeniStok === 0) sifira++; }
    if (yeniStok !== h.stok || yeniFiyat != null) D.push({ an, slug: h.slug, deger: h.deger, ad: h.ad, eski_stok: h.stok, yeni_stok: yeniStok, eski_fiyat: h.fiyat, yeni_fiyat: yeniFiyat, onay });
  }
  const ozet = { kayit, alan: al, etiketler, okunan: L.length, eslesen: esles.size, degisen: D.length, onay: D.filter((y) => y.onay).length, okunamayan };
  const dur = oncedenVar >= 10 && sifira / oncedenVar > 0.6 ? 'Stokların çoğu birden sıfıra iniyor; liste hatalı olabilir. İşlem durduruldu.' : esles.size >= 10 && okunamayan / esles.size > 0.5 ? 'Eşleşen kayıtların çoğunda stok okunamadı; alan eşleştirmesini kontrol edin.' : null;
  if (onizle) return { ...ozet, durdur: dur, degisiklik: D.slice(0, 500), eslesmeyen_ornek: L.filter((r) => { const k = al.kod && r[al.kod] ? String(r[al.kod]).trim().toLowerCase() : '', b = al.barkod && r[al.barkod] ? String(r[al.barkod]).trim().toLowerCase() : ''; return !((k && idx.get('k:' + k)) || (b && idx.get('b:' + b))); }).slice(0, 8) };
  const sonYaz = async (son) => { const A2 = await dropAyar(env); if (A2.t[tid] && A2.t[tid].xml) { A2.t[tid].xml.son = son; await env.SIPARIS.put('app:drop', JSON.stringify(A2)); } };
  if (dur) { await sonYaz({ t: new Date().toISOString(), ok: false, hata: dur, ...ozet }); return { hata: dur, ...ozet }; }
  const kayitLog = [], bekleyen = [];
  for (const d of D) {
    const alan = { quantity: d.yeni_stok }; if (d.yeni_fiyat != null && !d.onay) alan.price = d.yeni_fiyat; if (d.yeni_fiyat != null && d.onay) bekleyen.push(d);
    if (alan.quantity === d.eski_stok && alan.price === undefined) continue;
    const h = tekGuncelle(K, BASE, { slug: d.slug, deger: d.deger }, alan); if (!h) { kayitLog.push({ an: d.an, slug: d.slug, deger: d.deger, eski_stok: d.eski_stok, yeni_stok: d.yeni_stok, eski_fiyat: alan.price !== undefined ? d.eski_fiyat : null, yeni_fiyat: alan.price ?? null }); if (K[d.slug] && !K[d.slug].tedarikci) K[d.slug].tedarikci = tid; }
  }
  await katalogYaz(env, K);
  if (bekleyen.length) await env.SIPARIS.put('drop-onay:' + tid, JSON.stringify(bekleyen.slice(0, 1000)));
  const LOG = (await env.SIPARIS.get('drop-log:' + tid, 'json')) || []; LOG.unshift({ t: new Date().toISOString(), elle, ozet: { ...ozet, etiketler: undefined }, satir: kayitLog.slice(0, 3000) }); await env.SIPARIS.put('drop-log:' + tid, JSON.stringify(LOG.slice(0, 20)), { expirationTtl: 90 * 86400 });
  await sonYaz({ t: new Date().toISOString(), ok: true, ...ozet, etiketler: undefined, yazilan: kayitLog.length });
  return { ...ozet, yazilan: kayitLog.length };
}
// Son eşitlemeyi geri al: fiyat eski değere; stok farkı geri alınır (aradan satış geçtiyse satılan adet korunur)
async function geriAl(env, BASE, tid) {
  const LOG = (await env.SIPARIS.get('drop-log:' + tid, 'json')) || [], s = LOG.find((x) => !x.geri); if (!s) return { hata: 'Geri alınacak eşitleme yok.' };
  const K = await katalogOku(env); let n = 0;
  for (const r of s.satir) { const u = urunDisa(r.slug, BASE, K); if (!u) continue; const v = u.variants.find((y) => (u.variant_type ? y.variant_name : null) === r.deger) || u.variants[0]; const alan = {};
    if (r.yeni_stok != null && v.stock != null) alan.quantity = Math.max(0, v.stock - (r.yeni_stok - (r.eski_stok || 0))); if (r.eski_fiyat != null) alan.price = r.eski_fiyat; if (!tekGuncelle(K, BASE, { slug: r.slug, deger: r.deger }, alan)) n++; }
  await katalogYaz(env, K); s.geri = new Date().toISOString(); await env.SIPARIS.put('drop-log:' + tid, JSON.stringify(LOG), { expirationTtl: 90 * 86400 }); return { geri_alinan: n };
}

// ---------- Sipariş iletimi ----------
function sahip(A, u, TD) {
  if (u.supplier && A.t[u.supplier] && A.t[u.supplier].gonder) return u.supplier;
  for (const [tid, c] of Object.entries(A.t)) { if (!c.gonder) continue; const k = c.kurallar || {};
    if ((k.markalar || []).some((m) => m && String(u.brand || '').toLocaleLowerCase('tr') === String(m).toLocaleLowerCase('tr'))) return tid;
    if ((k.etiketler || []).some((e) => (u.tags || []).includes(e))) return tid;
    if ((k.sku || []).some((p) => p && u.variants.some((v) => String(v.sku || '').toUpperCase().startsWith(String(p).toUpperCase())))) return tid; }
  return null;
}
const siteAdresi = 'https://tohumexpress.com';
export async function dropDagit(env, BASE, tekNo) {
  try {
    const A = await dropAyar(env); if (!A.aktif || !Object.values(A.t).some((c) => c.gonder)) return 0;
    const K = await katalogOku(env), TD = await tedarikciler(env); let n = 0;
    const ad = []; let cu; do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: cu }); ad.push(...r.keys.map((x) => x.name)); cu = r.list_complete ? null : r.cursor; } while (cu);
    for (const k of tekNo ? ['siparis:' + tekNo] : ad.slice(-300)) {
      const o = await env.SIPARIS.get(k, 'json'); if (!o || o.tedarik_dagitildi || !['yeni', 'hazirlaniyor'].includes(o.durum) || (o.odeme === 'kart' && !o.odeme_bilgi)) continue;
      const T = {}; for (const x of o.kalemler || []) { if ((x.iptal || 0) + (x.iade || 0) >= x.adet) continue; const s = String(x.anahtar).split('|')[0], u = urunDisa(s, BASE, K); if (!u) continue; const tid = sahip(A, u, TD); if (tid && !(A.t[tid].gonder_t && Date.parse(o.tarih) < Date.parse(A.t[tid].gonder_t))) (T[tid] = T[tid] || []).push(x.satir); }
      o.tedarik_dagitildi = new Date().toISOString();
      if (Object.keys(T).length) { o.tedarik = Object.fromEntries(Object.entries(T).map(([tid, L]) => [tid, { satirlar: L, durum: 'bekliyor', t: o.tedarik_dagitildi, acildi: null, takip: null }]));
        o.gecmis = [...(o.gecmis || []), { t: o.tedarik_dagitildi, m: 'Tedarikçiye iletildi: ' + Object.keys(T).map((tid) => (TD.find((y) => y.id === tid) || {}).ad || tid).join(', '), k: 'Sistem (dropshipping)' }]; }
      await env.SIPARIS.put(k, JSON.stringify(o));
      for (const tid of Object.keys(T)) { const td = TD.find((y) => y.id === tid); if (td && td.eposta) await epostaOlay(env, 'tedarikci_siparis', { eposta: td.eposta, tedarikci: td.ad, link: siteAdresi + '/tedarikci/' + A.t[tid].token, siparisler: [ozetSip(o, tid)], yeni: true }); n++; }
    }
    return n;
  } catch (e) { return 0; }
}
const ozetSip = (o, tid) => { const T = o.tedarik && o.tedarik[tid]; const L = (o.kalemler || []).filter((x) => T && T.satirlar.includes(x.satir)); const a = o.teslimat || {};
  return { no: o.no, tarih: o.tarih, durum: o.durum === 'iptal' ? 'iptal' : T ? T.durum : 'bekliyor', takip: T && T.takip, kalemler: L.map((x) => ({ ad: x.ad, sku: x.sku || '', adet: x.adet - (x.iptal || 0) - (x.iade || 0) })).filter((x) => x.adet > 0), alici: { ad: a.ad || (o.musteri || {}).ad, tel: a.tel || (o.musteri || {}).tel, adres: [a.mahalle, a.adres].filter(Boolean).join(' '), ilce: a.ilce, il: a.il }, not: o.not || '' }; };
async function tedarikSiparisleri(env, tid, gun = 60) {
  const ad = []; let cu; do { const r = await env.SIPARIS.list({ prefix: 'siparis:', cursor: cu }); ad.push(...r.keys.map((x) => x.name)); cu = r.list_complete ? null : r.cursor; } while (cu);
  const L = []; for (const k of ad.slice(-600).reverse()) { const o = await env.SIPARIS.get(k, 'json'); if (!o || !o.tedarik || !o.tedarik[tid]) continue; if (Date.now() - Date.parse(o.tarih) > gun * 864e5) break; L.push(o); } return L;
}
// Günlük özet: bekleyen siparişler (tedarikçinin ayarlı saatinde, İstanbul saatiyle)
export async function dropGunluk(env) {
  try { const A = await dropAyar(env); if (!A.aktif) return; const TD = await tedarikciler(env), saat = (new Date().getUTCHours() + 3) % 24, gun = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
    for (const [tid, c] of Object.entries(A.t)) { if (!c.gonder || +c.gunluk_saat !== saat) continue; if ((await env.SIPARIS.get('drop-gun:' + tid)) === gun) continue; const td = TD.find((y) => y.id === tid); if (!td || !td.eposta) continue;
      const L = (await tedarikSiparisleri(env, tid, 30)).map((o) => ozetSip(o, tid)).filter((x) => x.durum === 'bekliyor'); await env.SIPARIS.put('drop-gun:' + tid, gun, { expirationTtl: 3 * 86400 }); if (!L.length) continue;
      await epostaOlay(env, 'tedarikci_siparis', { eposta: td.eposta, tedarikci: td.ad, link: siteAdresi + '/tedarikci/' + c.token, siparisler: L, yeni: false }); } } catch (e) {}
}
// XML eşitleme zamanlayıcı (saatlik)
export async function xmlZamanla(env, BASE, URUNLER) {
  try { const A = await dropAyar(env); if (!A.aktif) return; for (const [tid, c] of Object.entries(A.t)) { const x = c.xml; if (!x || !x.url || !x.otomatik) continue; const son = x.son && Date.parse(x.son.t) || 0; if (Date.now() - son < (+x.aralik || 6) * 3600e3 - 120e3) continue; await xmlEsitle(env, BASE, URUNLER, tid); } } catch (e) {}
}

// ---------- Tedarikçi sayfası (üyeliksiz, gizli bağlantı) ----------
const H = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export async function tedarikciSayfa(req, env, p, siparisGuncelle) {
  const m = p.match(/^\/tedarikci\/([a-f0-9]{36})(\/kargo)?$/); if (!m) return null;
  const A = await dropAyar(env), tid = Object.keys(A.t).find((k) => A.t[k].token === m[1] && A.t[k].gonder); const hd = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };
  if (!A.aktif || !tid) return new Response('<!doctype html><meta charset="utf-8"><title>Bağlantı geçersiz</title><p style="font-family:sans-serif;padding:30px">Bu bağlantı geçersiz ya da kapatılmış.</p>', { status: 404, headers: hd });
  const td = (await tedarikciler(env)).find((y) => y.id === tid) || { ad: 'Tedarikçi' };
  if (m[2] && req.method === 'POST') {
    const f = await req.formData(), satirlar = String(f.get('toplu') || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean); const isler = [];
    if (f.get('no')) isler.push([String(f.get('no')), String(f.get('firma') || ''), String(f.get('takip') || '')]);
    for (const s of satirlar) { const [no, a, b] = s.split(/[;,\t]+/).map((x) => x.trim()); if (no) isler.push(b ? [no, a, b] : [no, String(f.get('firma') || ''), a]); }
    let ok = 0; const hata = [];
    for (const [no0, firma, takip] of isler.slice(0, 200)) { const no = String(no0).replace(/\D/g, ''); const k = 'siparis:' + no, o = await env.SIPARIS.get(k, 'json');
      if (!o || !o.tedarik || !o.tedarik[tid]) { hata.push(no0 + ': sipariş bulunamadı'); continue; } if (o.durum === 'iptal') { hata.push(no0 + ': iptal edilmiş, göndermeyin'); continue; } if (!temiz(takip, 80)) { hata.push(no0 + ': takip numarası boş'); continue; }
      o.tedarik[tid] = { ...o.tedarik[tid], durum: 'kargoda', takip: { firma: temiz(firma, 60) || 'Kargo', no: temiz(takip, 80), t: new Date().toISOString() } }; await env.SIPARIS.put(k, JSON.stringify(o));
      const hepsi = Object.values(o.tedarik).every((x) => x.durum === 'kargoda'), kendi = (o.kalemler || []).some((x) => (x.iptal || 0) + (x.iade || 0) < x.adet && !Object.values(o.tedarik).some((t) => t.satirlar.includes(x.satir)));
      await siparisGuncelle(no, hepsi && !kendi ? { status: 'kargoda', shipment: { carrier: temiz(firma, 60) || 'Kargo', tracking_number: temiz(takip, 80) }, note: td.ad + ' kargoya verdi' } : { note: `${td.ad} kendi ürünlerini kargoya verdi: ${temiz(firma, 60)} ${temiz(takip, 80)}` }, 'Tedarikçi: ' + td.ad); ok++; }
    return new Response(null, { status: 303, headers: { Location: '/tedarikci/' + m[1] + '?ok=' + ok + (hata.length ? '&h=' + encodeURIComponent(hata.slice(0, 10).join(' · ')) : ''), 'Cache-Control': 'no-store' } });
  }
  const L = await tedarikSiparisleri(env, tid, 45), u = new URL(req.url);
  // açıldı işareti
  for (const o of L) if (!o.tedarik[tid].acildi) { o.tedarik[tid].acildi = new Date().toISOString(); await env.SIPARIS.put('siparis:' + o.no, JSON.stringify(o)); }
  const S = L.map((o) => ozetSip(o, tid)), bek = S.filter((x) => x.durum === 'bekliyor'), diger = S.filter((x) => x.durum !== 'bekliyor');
  const kart = (x) => `<article class="${x.durum}"><header><b>#${x.no}</b><span>${new Date(x.tarih).toLocaleDateString('tr-TR')}</span><em>${x.durum === 'iptal' ? 'İPTAL EDİLDİ · GÖNDERMEYİN' : x.durum === 'kargoda' ? 'Kargoda · ' + H(x.takip && x.takip.firma) + ' ' + H(x.takip && x.takip.no) : 'Hazırlanacak'}</em></header>
  <ul>${x.kalemler.map((k) => `<li><b>${k.adet} ×</b> ${H(k.ad)}${k.sku ? ` <small>${H(k.sku)}</small>` : ''}</li>`).join('')}</ul>
  <p class="adr"><b>${H(x.alici.ad)}</b> · ${H(x.alici.tel)}<br>${H(x.alici.adres)}<br>${H(x.alici.ilce)} / ${H(x.alici.il)}${x.not ? `<br><i>Not: ${H(x.not)}</i>` : ''}</p>
  ${x.durum === 'bekliyor' ? `<form method="post" action="/tedarikci/${m[1]}/kargo"><input type="hidden" name="no" value="${x.no}"><input name="firma" placeholder="Kargo firması" required><input name="takip" placeholder="Takip numarası" required><button>Kargoya verildi</button></form>` : ''}</article>`;
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${H(td.ad)} · Siparişler</title>
<style>body{margin:0;font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f4f6f3;color:#17201a}main{max-width:760px;margin:0 auto;padding:18px 14px 60px}h1{font-size:20px;margin:6px 0 2px}.alt{color:#5b6660;margin:0 0 16px;font-size:14px}.msj{background:#eaf5ee;border:1px solid #bfe3c8;border-radius:10px;padding:10px 12px;margin-bottom:12px}.msj.h{background:#fef2f2;border-color:#fecaca}
article{background:#fff;border:1px solid #e2e6e3;border-radius:14px;padding:14px;margin-bottom:12px}article.iptal{border-color:#fca5a5;background:#fff7f7}article.kargoda{opacity:.75}header{display:flex;gap:10px;align-items:center;flex-wrap:wrap}header span{color:#5b6660;font-size:13px}header em{margin-left:auto;font-style:normal;font-size:12.5px;font-weight:700;color:#1d6b34}article.iptal header em{color:#b42318}
ul{margin:10px 0;padding-left:18px}small{color:#5b6660}.adr{background:#f7f8f6;border-radius:10px;padding:10px 12px;margin:0;font-size:14px}form{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}input,textarea{flex:1;min-width:140px;height:42px;border:1.5px solid #dfe3de;border-radius:10px;padding:0 10px;font:inherit}textarea{height:90px;padding:10px;width:100%}button{height:42px;border:0;border-radius:10px;background:#1f6b3a;color:#fff;font-weight:700;padding:0 16px;font:inherit;font-weight:700;cursor:pointer}h2{font-size:16px;margin:22px 0 10px}details{margin-top:10px}</style></head><body><main>
<h1>${H(td.ad)} · Siparişler</h1><p class="alt">${bek.length} sipariş hazırlanacak. Kargoya verdiğinizde takip numarasını girin; müşteriye bildirim kendiliğinden gider.</p>
${u.searchParams.get('ok') ? `<div class="msj">✓ ${+u.searchParams.get('ok')} sipariş kargoya verildi olarak işlendi.</div>` : ''}${u.searchParams.get('h') ? `<div class="msj h">${H(u.searchParams.get('h'))}</div>` : ''}
${(A.t[tid].not ? `<div class="msj" style="background:#fff8e6;border-color:#f3dfb0">${H(A.t[tid].not)}</div>` : '')}
${bek.map(kart).join('') || '<p>Bekleyen sipariş yok.</p>'}
<details><summary>Toplu takip numarası gir</summary><form method="post" action="/tedarikci/${m[1]}/kargo"><textarea name="toplu" placeholder="Her satıra: sipariş no, kargo firması, takip no"></textarea><button>Toplu işle</button></form></details>
${diger.length ? `<h2>Son siparişler</h2>${diger.map(kart).join('')}` : ''}</main></body></html>`;
  return new Response(html, { headers: hd });
}

// ---------- Panel API: /apps/dropship… ----------
export async function dropApi(req, env, p, j, BASE, URUNLER) {
  if (!p.startsWith('/apps/dropship')) return null;
  let v = {}; if (['POST', 'PUT'].includes(req.method)) { const t = await req.text(); if (t) { try { v = JSON.parse(t); } catch (e) { return j({ hata: 'biçim' }, 400); } } }
  const A = await dropAyar(env), TD = await tedarikciler(env);
  if (p === '/apps/dropship' && req.method === 'GET') {
    const sip = {}; for (const tid of Object.keys(A.t)) sip[tid] = (await tedarikSiparisleri(env, tid, 30)).map((o) => { const x = ozetSip(o, tid); return { no: x.no, tarih: x.tarih, durum: x.durum, takip: x.takip, kalem: x.kalemler.length, acildi: o.tedarik[tid].acildi, gec: x.durum === 'bekliyor' && Date.now() - Date.parse(o.tedarik[tid].t) > 48 * 3600e3 }; });
    const onay = {}; for (const tid of Object.keys(A.t)) onay[tid] = (await env.SIPARIS.get('drop-onay:' + tid, 'json')) || [];
    const log = {}; for (const tid of Object.keys(A.t)) log[tid] = ((await env.SIPARIS.get('drop-log:' + tid, 'json')) || []).map((x) => ({ t: x.t, elle: x.elle, ozet: x.ozet, satir: x.satir.length, geri: x.geri || null }));
    return j({ data: { aktif: A.aktif, tedarikciler: TD.map((t) => ({ id: t.id, ad: t.ad, eposta: t.eposta || '' })), ayar: Object.fromEntries(Object.entries(A.t).map(([k, c]) => [k, { ...c, baglanti: c.token ? '/tedarikci/' + c.token : null }])), siparisler: sip, onay, log } });
  }
  if (p === '/apps/dropship' && req.method === 'PUT') {
    if (v.aktif !== undefined) A.aktif = !!v.aktif;
    if (v.tid) { if (!TD.some((t) => t.id === v.tid)) return j({ hata: 'Tedarikçi bulunamadı.' }, 404); const c = A.t[v.tid] || { token: yeniToken(), gunluk_saat: 9 }; const s = v.ayar || {};
      if (s.gonder !== undefined) { if (s.gonder && !c.gonder) c.gonder_t = new Date().toISOString(); c.gonder = !!s.gonder; } // iletim, açıldıktan sonraki siparişler için if (s.not !== undefined) c.not = temiz(s.not, 300); if (s.gunluk_saat !== undefined) c.gunluk_saat = Math.max(0, Math.min(23, parseInt(s.gunluk_saat, 10) || 0));
      if (s.kurallar) c.kurallar = { markalar: (s.kurallar.markalar || []).map((x) => temiz(x, 60)).filter(Boolean).slice(0, 50), sku: (s.kurallar.sku || []).map((x) => temiz(x, 30)).filter(Boolean).slice(0, 50), etiketler: (s.kurallar.etiketler || []).map((x) => temiz(x, 40)).filter(Boolean).slice(0, 50) };
      if (s.xml) { const x = { ...(c.xml || {}) }, q = s.xml; if (q.url !== undefined) { const u = String(q.url || '').trim(); if (u && !/^https?:\/\/[^\s"'<>]+$/.test(u)) return j({ hata: 'XML adresi http(s):// ile başlamalı.' }, 422); x.url = u.slice(0, 600); }
        for (const k of ['kayit', 'alt']) if (q[k] !== undefined) x[k] = String(q[k] || '').replace(/[^\w:.-]/g, '').slice(0, 60);
        if (q.alan) x.alan = Object.fromEntries(['kod', 'barkod', 'stok', 'fiyat'].map((k) => [k, String(q.alan[k] || '').replace(/[^\w:.-]/g, '').slice(0, 60) || null]));
        if (q.eslesme !== undefined) x.eslesme = ['kod', 'barkod'].includes(q.eslesme) ? q.eslesme : 'ikisi';
        for (const k of ['fiyat_guncelle', 'otomatik']) if (q[k] !== undefined) x[k] = !!q[k];
        for (const [k, a, b] of [['kar', 0, 1000], ['kdv', 0, 20], ['sinir', 1, 100], ['aralik', 1, 168]]) if (q[k] !== undefined) x[k] = Math.max(a, Math.min(b, +String(q[k]).replace(',', '.') || 0));
        if (q.yuvarla !== undefined) x.yuvarla = ['tam', '90', '99'].includes(q.yuvarla) ? q.yuvarla : 'yok'; c.xml = x; }
      if (s.yeni_baglanti) c.token = yeniToken();
      A.t[v.tid] = c; }
    await env.SIPARIS.put('app:drop', JSON.stringify(A)); return j({ data: A });
  }
  if (p === '/apps/dropship/preview' && req.method === 'POST') return j({ data: await xmlEsitle(env, BASE, URUNLER, v.tid, { onizle: true }) });
  if (p === '/apps/dropship/sync' && req.method === 'POST') { const r = await xmlEsitle(env, BASE, URUNLER, v.tid, { elle: true }); return r.hata ? j({ hata: r.hata, data: r }, 422) : j({ data: r }); }
  if (p === '/apps/dropship/undo' && req.method === 'POST') { const r = await geriAl(env, BASE, v.tid); return r.hata ? j({ hata: r.hata }, 422) : j({ data: r }); }
  if (p === '/apps/dropship/approve' && req.method === 'POST') { const L = (await env.SIPARIS.get('drop-onay:' + v.tid, 'json')) || [], sec = new Set(v.anahtarlar || []), K = await katalogOku(env); let n = 0;
    const kalan = L.filter((d) => { if (!sec.has(d.an)) return true; if (v.kabul && !tekGuncelle(K, BASE, { slug: d.slug, deger: d.deger }, { price: d.yeni_fiyat })) n++; return false; });
    if (v.kabul) await katalogYaz(env, K); await env.SIPARIS.put('drop-onay:' + v.tid, JSON.stringify(kalan)); return j({ data: { uygulanan: n, kalan: kalan.length } }); }
  if (p === '/apps/dropship/forward' && req.method === 'POST') { const no = String(v.no || '').replace(/\D/g, ''); const k = 'siparis:' + no, o = await env.SIPARIS.get(k, 'json'); if (!o) return j({ hata: 'Sipariş bulunamadı.' }, 404);
    if (v.geri && o.tedarik && o.tedarik[v.tid]) { delete o.tedarik[v.tid]; if (!Object.keys(o.tedarik).length) delete o.tedarik; o.gecmis = [...(o.gecmis || []), { t: new Date().toISOString(), m: 'Tedarikçiden geri alındı', k: 'Panel' }]; await env.SIPARIS.put(k, JSON.stringify(o)); return j({ data: { geri: true } }); }
    if (!A.t[v.tid] || !A.t[v.tid].gonder) return j({ hata: 'Bu tedarikçi için sipariş iletimi açık değil.' }, 422);
    const L = (o.kalemler || []).filter((x) => !v.satirlar || v.satirlar.includes(x.satir)).map((x) => x.satir); if (o.tedarik) for (const t of Object.keys(o.tedarik)) if (t !== v.tid) o.tedarik[t].satirlar = o.tedarik[t].satirlar.filter((s) => !L.includes(s));
    o.tedarik = { ...(o.tedarik || {}), [v.tid]: { satirlar: L, durum: 'bekliyor', t: new Date().toISOString(), acildi: null, takip: null } }; o.tedarik_dagitildi = o.tedarik_dagitildi || new Date().toISOString();
    const td = TD.find((y) => y.id === v.tid); o.gecmis = [...(o.gecmis || []), { t: new Date().toISOString(), m: 'Tedarikçiye elle iletildi: ' + ((td && td.ad) || v.tid), k: 'Panel' }]; await env.SIPARIS.put(k, JSON.stringify(o));
    if (td && td.eposta) await epostaOlay(env, 'tedarikci_siparis', { eposta: td.eposta, tedarikci: td.ad, link: siteAdresi + '/tedarikci/' + A.t[v.tid].token, siparisler: [ozetSip(o, v.tid)], yeni: true }); return j({ data: { iletildi: true } }); }
  if (p === '/apps/dropship/dispatch' && req.method === 'POST') return j({ data: { iletilen: await dropDagit(env, BASE) } });
  return j({ hata: 'uç nokta bulunamadı' }, 404);
}
