// Uygulama: Oyunla indirim — Kazı kazan ve İndirim çarkı (Panel › Ayarlar › Uygulamalar; açıkken Kampanyalar menüsünde).
// Sepet sayfasında küçük hediye düğmesi; müşteri kartı kazır ya da çarkı çevirir. Sonucu SUNUCU seçer (ağırlıklara göre);
// kazanılan ödül tek kullanımlık gerçek kupon olur (genel kupon: limit 1, en az sepet tutarı, son tarih) ve ödeme sayfasına kendiliğinden gelir.
// Kötüye kullanım: aynı tarayıcı (çerez kimliği) ya da aynı bağlantı (IP) 24 saatte yeni oyun açamaz, önceki sonucunu görür.
// KV: "app:oyun" { aktif, tur: 'kazi'|'cark', baslik, metin, bas, bit, min_tutar, gun, eposta_iste, dilimler:[{ id, etiket, tur:'yuzde'|'tutar'|'kargo'|'yok', deger, agirlik, renk }] }
//     "oyun-s:<kimlik>" ve "oyun-ip:<ip>" (24 sa) önceki sonuç, "oyun-say" { gosterim, oyun, kazanan, dilim:{id:n}, kod:[…] }
// Kademeli indirim (kullanıcı isteği, 19 Aralık 2026; a.kademe.aktif): ödülü olasılık değil ziyaret sayısı belirler. Hiç sipariş vermemiş
// ziyaretçi 1.–2. gelişinde %5, 3.–4. gelişinde %7, 5. ve sonrasında %10 alır; sipariş vermiş olan hep ilk kademede (%5) kalır.
// Ziyaret: aynı tarayıcının (çerez kimliği) en az 30 dakika arayla yeni girişi; sunucu sayar ("oyun-z:<kimlik>" { n, son, kod:[…] }, 180 gün).
// Sipariş: ödeme sayfası sipariş kaydında "oyun-al:<kimlik>" [sipariş no] yazar; iptal ya da ödenmemiş kart siparişi sayılmaz.
//   Oyunla kazanılan kod kullanılmışsa da sipariş verilmiş sayılır. Ziyaret kademesi yükselince eski kullanılmamış kod kapatılır, yenisi verilir.
import { aboneKaydet } from './uye-api.js';
import { ipAgi } from './canli.js';
const K = 'app:oyun';
const VARSAYILAN = { aktif: false, tur: 'kazi', baslik: 'Sepetinize özel sürpriz', metin: 'Kartı kazıyın, indiriminiz hemen sepetinize gelsin.', bas: null, bit: null, min_tutar: 300, gun: 3, eposta_iste: false,
  dilimler: [{ id: 'd1', etiket: '%5 indirim', tur: 'yuzde', deger: 5, agirlik: 45, renk: '#1f6b3a' }, { id: 'd2', etiket: '%10 indirim', tur: 'yuzde', deger: 10, agirlik: 20, renk: '#c9a227' },
    { id: 'd3', etiket: 'Ücretsiz kargo', tur: 'kargo', deger: 0, agirlik: 15, renk: '#2563eb' }, { id: 'd4', etiket: 'Bu sefer olmadı', tur: 'yok', deger: 0, agirlik: 20, renk: '#94a3b8' }],
  kademe: { aktif: false, alan: 5, esik: [{ z: 1, d: 5 }, { z: 3, d: 7 }, { z: 5, d: 10 }] } };
const ZARA = 30 * 60e3, ZTTL = 180 * 86400;
const kimTemiz = (v) => String(v || '').replace(/[^\w-]/g, '').slice(0, 40);
export const kademeDeger = (k, n, aldi) => { if (aldi) return +k.alan || 5; let d = +k.alan || 5; for (const e of k.esik || []) if (n >= +e.z && +e.d > d) d = +e.d; return d; };
async function aldiMi(env, kim, z) {
  for (const no of ((await env.SIPARIS.get('oyun-al:' + kim, 'json')) || []).slice(-5)) { const o = await env.SIPARIS.get('siparis:' + no, 'json'); if (o && o.durum !== 'iptal' && !(o.odeme === 'kart' && !o.odeme_bilgi && o.durum === 'odeme_bekleniyor')) return true; /* iptal ve ödenmemiş kart siparişi sayılmaz */ }
  for (const kod of (z && z.kod) || []) { const x = await env.SIPARIS.get('kupon:' + kod, 'json'); if (x && +x.kullanim > 0) return true; }
  return false;
}
let BEL = null, BT = 0;
export async function oyunAyar(env, taze) { if (!taze && BEL && Date.now() - BT < 60e3) return BEL; const v = (await env.SIPARIS.get(K, 'json')) || {}; BEL = { ...VARSAYILAN, ...v, kademe: { ...VARSAYILAN.kademe, ...(v.kademe || {}) } }; BT = Date.now(); return BEL; }
export const oyunAcik = (a) => !!a.aktif && (!a.bas || Date.parse(a.bas) <= Date.now()) && (!a.bit || Date.parse(a.bit) >= Date.now()) && a.dilimler.length >= 2;
const temiz = (x, n) => String(x == null ? '' : x).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const kademeli = (a) => !!(a.kademe && a.kademe.aktif && a.tur === 'kazi');
const disa = (a) => ({ tur: a.tur, baslik: a.baslik, metin: a.metin, min_tutar: +a.min_tutar || 0, gun: Math.max(1, +a.gun || 3), eposta_iste: !!a.eposta_iste, dilimler: a.dilimler.map((d) => ({ id: d.id, etiket: d.etiket, renk: d.renk, v: d.tur !== 'yok' && +d.agirlik > 0 })) }); // v: çıkabilen ödül (tanıtımda yalnız bunlar listelenir; olasılık gizli)
const H = 'ABCDEFGHJKLMNPRSTUVYZ23456789';
async function sayac(env, f) { try { const S = (await env.SIPARIS.get('oyun-say', 'json')) || { gosterim: 0, oyun: 0, kazanan: 0, dilim: {}, kod: [] }; f(S); await env.SIPARIS.put('oyun-say', JSON.stringify(S)); } catch (e) {} }

// Site: GET /api/oyun → oyun tanımı (olasılıklar gizli) ya da null; POST /api/oyun { kimlik, eposta?, izin?, ara } → sonuç; POST /api/oyun/gor
export async function oyunIstek(req, env, p, j) {
  if (p === '/api/oyun/aldi' && req.method === 'POST') { // ödeme sayfası: sipariş kaydı (oyun kapalı olsa da tutulur)
    let v = {}; try { v = JSON.parse((await req.text()).slice(0, 500)); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const kim = kimTemiz(v.kimlik), no = String(v.no || '').replace(/[^\w-]/g, '').slice(0, 30); if (kim.length < 10 || !no) return j({ hata: 'kimlik' }, 422);
    if (!(await env.SIPARIS.get('siparis:' + no))) return j({ hata: 'sipariş' }, 404);
    const L = (await env.SIPARIS.get('oyun-al:' + kim, 'json')) || []; if (!L.includes(no)) await env.SIPARIS.put('oyun-al:' + kim, JSON.stringify([...L, no].slice(-5)), { expirationTtl: 365 * 86400 });
    return j({ ok: true });
  }
  const a = await oyunAyar(env); if (!oyunAcik(a)) return j({ oyun: null });
  const ip = ipAgi(req); // IPv6'da /64 ağı: adres değiştirerek yeniden oynanamaz
  if (p === '/api/oyun' && req.method === 'GET') return j({ oyun: disa(a) }, 200);
  if (p === '/api/oyun/ziyaret' && req.method === 'POST') { // tarayıcı oturumu başına bir kez; 30 dakikadan kısa aralık aynı ziyaret sayılır
    let v = {}; try { v = JSON.parse((await req.text()).slice(0, 500)); } catch (e) { return j({ hata: 'biçim' }, 400); }
    const kim = kimTemiz(v.kimlik); if (kim.length < 10) return j({ hata: 'kimlik' }, 422);
    const z = (await env.SIPARIS.get('oyun-z:' + kim, 'json')) || { n: 0, son: 0, kod: [] };
    if (Date.now() - (+z.son || 0) > ZARA) { z.n = (+z.n || 0) + 1; z.son = Date.now(); await env.SIPARIS.put('oyun-z:' + kim, JSON.stringify(z), { expirationTtl: ZTTL }); }
    if (!kademeli(a)) return j({ ok: true });
    const ek = await env.SIPARIS.get('oyun-s:' + kim, 'json'); let yukselt = false;
    if (ek && ek.kd) { const d = kademeDeger(a.kademe, z.n, await aldiMi(env, kim, z)); yukselt = d > ek.kd; }
    return j({ ok: true, yukselt });
  }
  if (p === '/api/oyun/gor' && req.method === 'POST') { await sayac(env, (S) => { S.gosterim++; }); return j({ ok: true }); }
  if (p !== '/api/oyun' || req.method !== 'POST') return j({ hata: 'yöntem' }, 405);
  const o = req.headers.get('origin'); try { if (o && new URL(o).host !== new URL(req.url).host) return j({ hata: 'yetkisiz istek' }, 403); } catch (e) { return j({ hata: 'yetkisiz istek' }, 403); }
  let v = {}; try { v = JSON.parse((await req.text()).slice(0, 2000)); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const kim = kimTemiz(v.kimlik); if (kim.length < 10) return j({ hata: 'kimlik' }, 422);
  const kd = kademeli(a), z = kd ? ((await env.SIPARIS.get('oyun-z:' + kim, 'json')) || { n: 1, son: Date.now(), kod: [] }) : null;
  const kdDeger = kd ? kademeDeger(a.kademe, Math.max(1, +z.n || 1), await aldiMi(env, kim, z)) : 0;
  const ek = await env.SIPARIS.get('oyun-s:' + kim, 'json');
  if (ek) { // kademe yükseldiyse eski, kullanılmamış kod kapatılır ve yenisi verilir
    if (!(kd && ek.kd && kdDeger > ek.kd)) return j({ sonuc: ek, onceki: true });
    if (ek.kod) { const x = await env.SIPARIS.get('kupon:' + ek.kod, 'json'); if (x && +x.kullanim > 0) return j({ sonuc: ek, onceki: true }); if (x) await env.SIPARIS.put('kupon:' + ek.kod, JSON.stringify({ ...x, aktif: false, aciklama: (x.aciklama || '') + ' (yükseltildi)' })); }
  } else { const ei = await env.SIPARIS.get('oyun-ip:' + ip, 'json'); if (ei) return j({ sonuc: ei, onceki: true }); }
  const e = temiz(v.eposta, 160).toLowerCase(); if (a.eposta_iste && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return j({ hata: 'Geçerli bir e-posta adresi yazın.' }, 422); if (a.eposta_iste && v.aydinlatma !== true) return j({ hata: 'Devam etmek için aydınlatma metnini okuduğunuzu onaylayın.' }, 422);
  const top = a.dilimler.reduce((s, d) => s + Math.max(0, +d.agirlik || 0), 0); let r = crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296 * top, d = a.dilimler[a.dilimler.length - 1];
  for (const x of a.dilimler) { r -= Math.max(0, +x.agirlik || 0); if (r < 0) { d = x; break; } }
  if (kd) d = { id: 'k' + kdDeger, etiket: '%' + kdDeger + ' indirim', tur: 'yuzde', deger: kdDeger };
  let kod = null, son = null;
  if (d.tur !== 'yok') {
    do { kod = 'OYN-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => H[b % H.length]).join(''); } while (await env.SIPARIS.get('kupon:' + kod));
    son = new Date(Date.now() + Math.max(1, +a.gun || 3) * 864e5).toISOString();
    await env.SIPARIS.put('kupon:' + kod, JSON.stringify({ kod, genel: true, tip: d.tur, deger: +d.deger || 0, min_tutar: +a.min_tutar || 0, baslangic: null, son, limit: 1, kullanim: 0, kisi_basi: false, aktif: true, aciklama: (a.tur === 'cark' ? 'İndirim çarkı: ' : 'Kazı kazan: ') + d.etiket, kaynak: 'oyun', olusturma: new Date().toISOString() }));
  }
  const sonuc = { id: d.id, etiket: d.etiket, tur: d.tur, kod, son, min_tutar: +a.min_tutar || 0, ...(kd ? { kd: kdDeger } : {}) };
  if (kd && kod) { z.kod = [...(z.kod || []), kod].slice(-5); await env.SIPARIS.put('oyun-z:' + kim, JSON.stringify(z), { expirationTtl: ZTTL }); }
  await env.SIPARIS.put('oyun-s:' + kim, JSON.stringify(sonuc), { expirationTtl: 86400 }); await env.SIPARIS.put('oyun-ip:' + ip, JSON.stringify(sonuc), { expirationTtl: 86400 });
  if (e && v.izin) await aboneKaydet(env, req, e, 'oyun');
  await sayac(env, (S) => { S.oyun++; if (kod) { S.kazanan++; S.kod = [...(S.kod || []), kod].slice(-3000); } S.dilim[d.id] = (S.dilim[d.id] || 0) + 1; });
  return j({ sonuc });
}

// Panel: /apps/game GET|PUT
export async function oyunApi(req, env, p, j) {
  if (p !== '/apps/game') return null;
  if (req.method === 'GET') { const S = (await env.SIPARIS.get('oyun-say', 'json')) || { gosterim: 0, oyun: 0, kazanan: 0, dilim: {}, kod: [] }; let kul = 0;
    for (const k of (S.kod || []).slice(-500)) { const x = await env.SIPARIS.get('kupon:' + k, 'json'); if (x && +x.kullanim > 0) kul++; }
    return j({ data: { ...(await oyunAyar(env, true)), istatistik: { gosterim: S.gosterim, oyun: S.oyun, kazanan: S.kazanan, dilim: S.dilim, kullanilan: kul } } }); }
  if (req.method !== 'PUT') return j({ hata: 'yöntem' }, 405);
  let v = {}; try { v = await req.json(); } catch (e) { return j({ hata: 'biçim' }, 400); }
  const a = { ...(await oyunAyar(env, true)) };
  if (v.aktif !== undefined) a.aktif = !!v.aktif; if (v.tur) a.tur = v.tur === 'cark' ? 'cark' : 'kazi';
  if (v.baslik !== undefined) a.baslik = temiz(v.baslik, 80) || VARSAYILAN.baslik; if (v.metin !== undefined) a.metin = temiz(v.metin, 200);
  for (const k of ['bas', 'bit']) if (v[k] !== undefined) { if (!v[k]) a[k] = null; else { const t = Date.parse(v[k]); if (isNaN(t)) return j({ hata: 'Tarih biçimi hatalı.' }, 422); a[k] = new Date(t).toISOString(); } }
  if (a.bas && a.bit && Date.parse(a.bit) <= Date.parse(a.bas)) return j({ hata: 'Bitiş tarihi başlangıçtan sonra olmalı.' }, 422);
  if (v.min_tutar !== undefined) a.min_tutar = Math.max(0, Math.min(100000, +String(v.min_tutar).replace(',', '.') || 0));
  if (v.gun !== undefined) a.gun = Math.max(1, Math.min(90, parseInt(v.gun, 10) || 3));
  if (v.eposta_iste !== undefined) a.eposta_iste = !!v.eposta_iste;
  if (v.kademe && typeof v.kademe === 'object') {
    const E = (Array.isArray(v.kademe.esik) ? v.kademe.esik : []).slice(0, 6).map((e) => ({ z: Math.max(1, Math.min(100, parseInt(e.z, 10) || 1)), d: Math.max(1, Math.min(50, +String(e.d).replace(',', '.') || 0)) })).sort((x, y) => x.z - y.z);
    if (v.kademe.aktif && (!E.length || E[0].z !== 1)) return j({ hata: 'Kademeli indirimde ilk satır 1. ziyaret olmalı.' }, 422);
    if (E.some((e, i) => i && e.z === E[i - 1].z)) return j({ hata: 'Aynı ziyaret sayısı iki kez yazılamaz.' }, 422);
    a.kademe = { aktif: !!v.kademe.aktif, alan: Math.max(1, Math.min(50, +String(v.kademe.alan ?? 5).replace(',', '.') || 5)), esik: E.length ? E : VARSAYILAN.kademe.esik };
  }
  if (Array.isArray(v.dilimler)) {
    const L = v.dilimler.slice(0, 12).map((d, i) => ({ id: String(d.id || 'd' + Date.now().toString(36) + i).replace(/[^\w-]/g, '').slice(0, 20), etiket: temiz(d.etiket, 40), tur: ['yuzde', 'tutar', 'kargo', 'yok'].includes(d.tur) ? d.tur : 'yok', deger: Math.max(0, +String(d.deger ?? 0).replace(',', '.') || 0), agirlik: Math.max(0, Math.min(1000, +d.agirlik || 0)), renk: /^#[0-9a-f]{6}$/i.test(d.renk || '') ? d.renk : '#1f6b3a' }));
    for (const d of L) { if (!d.etiket) return j({ hata: 'Her ödüle bir yazı girin (ör. %10 indirim).' }, 422); if (d.tur === 'yuzde' && !(d.deger > 0 && d.deger <= 50)) return j({ hata: `“${d.etiket}”: yüzde indirim 1–50 arasında olmalı.` }, 422); if (d.tur === 'tutar' && !(d.deger > 0)) return j({ hata: `“${d.etiket}”: indirim tutarı girin.` }, 422); }
    if (L.length < 2) return j({ hata: 'En az 2 ödül dilimi gerekli.' }, 422); if (!L.some((d) => d.agirlik > 0)) return j({ hata: 'En az bir dilimin olasılığı 0’dan büyük olmalı.' }, 422);
    if (L.some((d) => d.tur === 'tutar' && +a.min_tutar > 0 && d.deger >= +a.min_tutar)) return j({ hata: 'Tutar indirimi en az sepet tutarından küçük olmalı.' }, 422);
    a.dilimler = L;
  }
  await env.SIPARIS.put(K, JSON.stringify(a)); BEL = a; BT = Date.now(); return j({ data: a });
}

// Mağaza sayfalarındaki kod (sepet/ödeme hariç): sağ kenarda hediye sekmesi + kazı kazan / çark (sitenin renklerini kullanır, telefonda alttan açılır)
export const OYUN_JS = `(function(){if(window.teOyun)return;window.teOyun=1;
var S=function(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){}},es=function(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var kim=S('teOyunK');if(!kim){kim=(crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2)+Date.now()).replace(/-/g,'');S('teOyunK',kim)}
var ara=function(){try{return SEPET.reduce(function(t,x){var u=URUN[x[0]];return t+(u?u[2]*x[1]:0)},0)}catch(e){return 0}};
var tl=function(n){return (+n||0).toLocaleString('tr-TR',{maximumFractionDigits:2})+' TL'};
var css='.toD{position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:35;display:flex;flex-direction:column;align-items:center;gap:8px;border:0;border-radius:12px 0 0 12px;background:#b42318;color:#fff;padding:14px 9px;font:inherit;font-weight:800;font-size:13.5px;letter-spacing:.02em;box-shadow:-6px 8px 22px -10px rgba(0,0,0,.45);cursor:pointer}.toD span{writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap}.toD svg{animation:toZ 2.6s ease-in-out 4}@keyframes toZ{0%,100%{transform:none}8%{transform:rotate(-12deg)}16%{transform:rotate(12deg)}24%{transform:none}}'+'.toBal{position:fixed;right:52px;top:50%;transform:translateY(-50%);z-index:35;max-width:230px;background:#fff;color:#17201a;border-radius:12px;padding:11px 30px 11px 13px;font:inherit;font-size:13.5px;line-height:1.4;box-shadow:0 12px 30px -10px rgba(0,0,0,.35);cursor:pointer;animation:toY .3s}.toBal b{display:block;font-size:14px}.toBal i{position:absolute;right:8px;top:6px;font-style:normal;color:#8a948d;font-size:16px}@keyframes toY{from{opacity:0;transform:translate(10px,-50%)}}'+'.toL{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:0 0 10px}.toL span{background:#fdecc0;color:#7a5a00;border-radius:999px;padding:4px 10px;font-size:12.5px;font-weight:700}.toKs{font-size:12.5px!important;margin:0 0 12px!important}'
+'.toO{position:fixed;inset:0;z-index:2147482100;background:rgba(12,20,15,.6);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px;animation:toF .2s}@keyframes toF{from{opacity:0}}.toK{position:relative;width:100%;max-width:420px;max-height:calc(100vh - 32px);overflow:auto;background:#fff;border-radius:22px;text-align:center;font-family:inherit;color:#17201a;box-shadow:0 40px 80px -24px rgba(0,0,0,.55)}'
+'.toUst{position:relative;padding:26px 24px 22px;background:radial-gradient(120% 140% at 0% 0%,#2f8a4f 0%,#1f6b3a 45%,#14462a 100%);color:#fff;overflow:hidden}.toUst:before,.toUst:after{content:"";position:absolute;border-radius:50%;background:rgba(255,255,255,.07)}.toUst:before{width:180px;height:180px;right:-60px;top:-80px}.toUst:after{width:110px;height:110px;left:-40px;bottom:-60px}.toIk{position:relative;display:grid;place-items:center;width:52px;height:52px;margin:0 auto 12px;border-radius:16px;background:linear-gradient(145deg,#f6d66b,#d4a017);color:#4a3400;box-shadow:0 10px 22px -8px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.6)}.toUst h3{position:relative;margin:0 0 6px;font-size:21px;line-height:1.25;letter-spacing:-.01em}.toUst p{position:relative;margin:0;font-size:14px;line-height:1.5;opacity:.88}.toGv{padding:20px 22px 22px}.toX{position:absolute;right:12px;top:12px;z-index:2;width:32px;height:32px;border:0;border-radius:50%;background:rgba(255,255,255,.16);cursor:pointer;font-size:18px;line-height:1;color:#fff}.toX:hover{background:rgba(255,255,255,.28)}'
+'.toA{position:relative;width:100%;height:158px;margin:4px auto 0;border-radius:16px;overflow:hidden;background:#fffaf0;border:1.5px dashed #e2c46a;display:grid;place-items:center;user-select:none;touch-action:none;box-sizing:border-box}.toA b{display:block;font-size:30px;font-weight:800;color:#1f6b3a;letter-spacing:-.01em}.toA small{display:block;font-size:13px;color:#6b5a2a;margin-top:4px;font-weight:600}.toA canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab;border-radius:14px}.toIp{display:block;color:#7b857e;margin-top:8px;font-size:12.5px}'
+'.toC{position:relative;width:280px;height:280px;margin:4px auto 10px}.toC svg{width:100%;height:100%;transition:transform 4.2s cubic-bezier(.17,.67,.12,.99)}.toC:after{content:"";position:absolute;left:50%;top:-6px;transform:translateX(-50%);border:12px solid transparent;border-top:20px solid #17201a}'
+'.toB{display:flex;align-items:center;justify-content:center;width:100%;height:50px;border:0;border-radius:14px;background:#1f6b3a;color:#fff;font:inherit;font-weight:700;font-size:15.5px;cursor:pointer;margin-top:14px;box-shadow:0 10px 20px -12px rgba(31,107,58,.9)}.toB:hover{background:#18592f}.toB:disabled{opacity:.6}.toE{display:block;width:100%;height:50px;border:1.5px solid #d9dfda;border-radius:14px;padding:0 14px;font:inherit;font-size:15.5px;box-sizing:border-box;margin:0 0 12px;background:#fbfcfb;transition:border-color .15s,box-shadow .15s}.toE:focus{outline:0;border-color:#1f6b3a;box-shadow:0 0 0 4px rgba(31,107,58,.12);background:#fff}.toOn{display:grid;gap:9px;margin:0 0 16px;padding:12px 14px;border-radius:14px;background:#f5f7f5;text-align:left}.toI{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.45;color:#3f4a43;margin:0;cursor:pointer}.toI input{flex:none;width:18px;height:18px;margin:0;accent-color:#1f6b3a;cursor:pointer}.toI a{color:#1f6b3a;font-weight:600}'
+'.toS{margin-top:16px;border-radius:16px;padding:16px;background:linear-gradient(180deg,#f2f8f3,#fff);border:1px solid #d4e6d8;text-align:center}.toS .bas{display:block;font-size:21px;font-weight:800;color:#1f6b3a;letter-spacing:-.01em}.toS .kos{display:block;margin:4px 0 12px;font-size:14px;font-weight:600;color:#17201a}.toKod{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 10px 10px 16px;border-radius:12px;background:#fff;border:1.5px dashed #1f6b3a}.toKod b{font-size:19px;letter-spacing:.08em;font-variant-numeric:tabular-nums}.toKod button{border:0;border-radius:9px;background:#e8f2ea;color:#1f6b3a;font:inherit;font-weight:700;font-size:13px;padding:8px 12px;cursor:pointer}.toS small{display:block;color:#5b6660;font-size:12.5px;line-height:1.5;margin-top:10px}.toH{color:#b42318;font-size:13px;min-height:16px;margin-top:10px;font-weight:600}'
+'@media(max-width:560px){.toD{padding:9px 6px;font-size:12px;top:34%;transform:none;border-radius:10px 0 0 10px}.toD span{display:none}.toD svg{width:20px;height:20px}.toBal{top:34%;transform:none;right:40px}.toO{align-items:flex-end;padding:0}.toK{border-radius:22px 22px 0 0;max-width:none;max-height:92vh}.toGv{padding-bottom:28px}}';
var zy=function(){var y=null;try{if(sessionStorage.getItem('teOyunZ'))return Promise.resolve(null);sessionStorage.setItem('teOyunZ','1')}catch(e){return Promise.resolve(null)}return fetch('/api/oyun/ziyaret',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kimlik:kim})}).then(function(r){return r.json()}).catch(function(){return null})};
fetch('/api/oyun').then(function(r){return r.json()}).then(function(d){var o=d&&d.oyun;if(!o)return;return zy().then(function(z){var yuk=!!(z&&z.yukselt);if(yuk)S('teOyunS','');
 var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
 var eski=null;try{eski=JSON.parse(S('teOyunS')||'null')}catch(e){}if(eski&&eski.t&&Date.now()-eski.t>864e5)eski=null;
 var dug=document.createElement('button');dug.type='button';dug.className='toD';dug.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>'+'<span>'+(eski&&eski.s&&eski.s.kod?'İndiriminiz':'Sürpriz indirim')+'</span>';dug.setAttribute('aria-label',eski?'Kazandığınız indirim':'Sürpriz indirim: kartı kazıyın');
 document.body.appendChild(dug);var bal=null;if(!eski&&(yuk||!S('teOyunBal'))){setTimeout(function(){if(document.querySelector('.toO,.tpO'))return;S('teOyunBal','1');bal=document.createElement('div');bal.className='toBal';bal.setAttribute('role','button');bal.innerHTML=yuk?'<i aria-hidden="true">×</i><b>Tekrar hoş geldiniz</b>Size özel indiriminiz yükseldi. Kartı yeniden kazıyın.':'<i aria-hidden="true">×</i><b>Size özel sürpriz indirim</b>Kartı kazıyın, indirim kodunuzu hemen alın.';document.body.appendChild(bal);bal.onclick=function(e){bal.remove();if(!e.target.closest('i'))dug.click()};setTimeout(function(){if(bal)bal.remove()},12000)},yuk?4000:20000)}
 if(!eski)fetch('/api/oyun/gor',{method:'POST',keepalive:true}).catch(function(){});
 var sonucH=function(s){if(!s.kod)return '<div class="toS"><b style="letter-spacing:0">'+es(s.etiket)+'</b><small>Bir dahaki alışverişinizde yeniden deneyin.</small></div>';
  var sa=Math.round(Math.max(1,+o.gun||1)*24);return '<div class="toS"><span class="bas">'+es(s.etiket)+' kazandınız</span><span class="kos">'+(s.min_tutar?tl(s.min_tutar)+' ve üzeri siparişlerde geçerlidir.':'Tüm siparişlerde geçerlidir.')+'</span><div class="toKod"><b>'+es(s.kod)+'</b><button type="button" data-kp="'+es(s.kod)+'">Kopyala</button></div><small>Kod '+sa+' saat geçerli ('+new Date(s.son).toLocaleString('tr-TR',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})+' saatine kadar). Tek kullanımlıktır; ödeme sayfasında kendiliğinden uygulanır.</small></div><button type="button" class="toB" data-git>Sepete git</button>'};
 var kaydet=function(s){eski={t:Date.now(),s:s};S('teOyunS',JSON.stringify(eski));if(s.kod)try{sessionStorage.setItem('teKuponOn',s.kod)}catch(e){}if(s.kod)dug.lastChild.textContent='İndiriminiz'};
 var oyna=function(eposta,izin){return fetch('/api/oyun',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kimlik:kim,eposta:eposta,izin:izin,aydinlatma:true,ara:ara()})}).then(function(r){return r.json()})};
 dug.onclick=function(){var ov=document.createElement('div');ov.className='toO';ov.innerHTML='<div class="toK" role="dialog" aria-modal="true" aria-label="'+es(o.baslik)+'"><button type="button" class="toX" aria-label="Kapat">×</button><div class="toUst"><span class="toIk" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12v9H4v-9M2 7h20v5H2zM12 21V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg></span><h3>'+es(o.baslik)+'</h3><p>'+es(o.metin||'')+'</p></div><div class="toGv"><div class="toG"></div><div class="toH"></div></div></div>';document.body.appendChild(ov);
  var kp=function(){ov.remove()};ov.onclick=function(e){if(e.target===ov||e.target.closest('.toX'))kp();if(e.target.closest('[data-git]'))location.href='/sepet';var kp2=e.target.closest('[data-kp]');if(kp2){try{navigator.clipboard.writeText(kp2.getAttribute('data-kp'));kp2.textContent='Kopyalandı'}catch(er){}}};if(bal){bal.remove();bal=null}
  var G=ov.querySelector('.toG'),hata=function(t){ov.querySelector('.toH').textContent=t||''};
  if(eski){G.innerHTML=sonucH(eski.s);return}
  var form=o.eposta_iste?'<input class="toE" type="email" placeholder="E-posta adresiniz" autocomplete="email" aria-label="E-posta adresiniz"><div class="toOn"><label class="toI"><input type="checkbox" class="toAy"> <span><a href="/gizlilik-politikasi" target="_blank" style="color:inherit">Kişisel verilerin işlenmesine ilişkin aydınlatma metnini</a> okudum.</span></label><label class="toI"><input type="checkbox" class="toIz"> <span>Kampanya ve yeniliklerle ilgili ticari elektronik ileti almayı kabul ediyorum (isteğe bağlı).</span></label></div>':'';
  if(o.tur==='cark'){var n=o.dilimler.length,R=140,svg='<svg viewBox="0 0 280 280"><g>';o.dilimler.forEach(function(d,i){var a0=(i/n)*2*Math.PI-Math.PI/2,a1=((i+1)/n)*2*Math.PI-Math.PI/2,x0=R+R*Math.cos(a0),y0=R+R*Math.sin(a0),x1=R+R*Math.cos(a1),y1=R+R*Math.sin(a1),am=(a0+a1)/2,tx=R+R*.62*Math.cos(am),ty=R+R*.62*Math.sin(am);
    svg+='<path d="M'+R+','+R+' L'+x0+','+y0+' A'+R+','+R+' 0 '+(1/n>.5?1:0)+',1 '+x1+','+y1+' Z" fill="'+es(d.renk)+'" stroke="#fff" stroke-width="2"/><text x="'+tx+'" y="'+ty+'" fill="#fff" font-size="'+(n>8?10:12)+'" font-weight="700" text-anchor="middle" dominant-baseline="middle" transform="rotate('+(am*180/Math.PI+90)+' '+tx+' '+ty+')">'+es(d.etiket)+'</text>'});
   svg+='</g><circle cx="140" cy="140" r="22" fill="#fff" stroke="#17201a" stroke-width="3"/></svg>';G.innerHTML='<div class="toC">'+svg+'</div>'+form+'<button type="button" class="toB">Çarkı çevir</button>';
   G.querySelector('.toB').onclick=function(){var b=this,e=G.querySelector('.toE'),ay=G.querySelector('.toAy');if(e&&!/^[^@\\s]+@[^@\\s]+\\.[a-z]{2,}$/i.test(e.value.trim()))return hata('Geçerli bir e-posta adresi yazın.');if(ay&&!ay.checked)return hata('Devam etmek için aydınlatma metnini okuduğunuzu onaylayın.');b.disabled=true;hata('');
    oyna(e?e.value.trim():'',!!(G.querySelector('.toIz')||{}).checked).then(function(r){if(!r.sonuc){b.disabled=false;return hata(r.hata||'Bir sorun oluştu.')}var s=r.sonuc,i=Math.max(0,o.dilimler.findIndex(function(d){return d.id===s.id})),hedef=360*6-(i+.5)*(360/n)+(Math.random()*.6-.3)*(360/n);
     var sv=G.querySelector('svg');sv.style.transform='rotate('+hedef+'deg)';setTimeout(function(){kaydet(s);G.insertAdjacentHTML('beforeend',sonucH(s));b.remove();if(e){e.remove();G.querySelectorAll('.toOn').forEach(function(x){x.remove()})}},r.onceki?50:4400)}).catch(function(){b.disabled=false;hata('Bağlantı sorunu; tekrar deneyin.')})}}
  else{G.innerHTML=form+'<div class="toA"><div><b class="toR">?</b><small class="toRs">kazıyın</small></div><canvas></canvas></div><small class="toIp">Parmağınızla ya da farenizle kartın üzerini kazıyın</small>';
   var cv=G.querySelector('canvas'),bas=false,acik=false,sonuc=null,istek=null,say=0;var ciz=function(){var r=cv.getBoundingClientRect(),c=cv.getContext('2d');cv.width=r.width*2;cv.height=r.height*2;var W=cv.width,Hh=cv.height,g=c.createLinearGradient(0,0,W,Hh);g.addColorStop(0,'#e9c75a');g.addColorStop(.35,'#f7e39a');g.addColorStop(.6,'#d5a832');g.addColorStop(1,'#f1d77c');c.fillStyle=g;c.fillRect(0,0,W,Hh);c.strokeStyle='rgba(255,255,255,.16)';c.lineWidth=2;for(var q=-Hh;q<W;q+=18){c.beginPath();c.moveTo(q,Hh);c.lineTo(q+Hh,0);c.stroke()}var sh=c.createLinearGradient(0,0,W,0);sh.addColorStop(0,'rgba(255,255,255,0)');sh.addColorStop(.5,'rgba(255,255,255,.35)');sh.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=sh;c.fillRect(0,0,W,Hh*.45);c.textAlign='center';c.textBaseline='middle';c.fillStyle='rgba(90,62,0,.85)';c.font='800 '+Math.round(Hh*.2)+'px system-ui,-apple-system,Segoe UI,sans-serif';c.fillText('KAZIYIN',W/2,Hh/2-Hh*.06);c.font='600 '+Math.round(Hh*.085)+'px system-ui,-apple-system,Segoe UI,sans-serif';c.fillStyle='rgba(90,62,0,.7)';c.fillText('indiriminiz bu kartın altında',W/2,Hh/2+Hh*.16)};setTimeout(ciz,30);
   var al=function(){if(istek)return istek;var e=G.querySelector('.toE'),ay=G.querySelector('.toAy');if(e&&!/^[^@\\s]+@[^@\\s]+\\.[a-z]{2,}$/i.test(e.value.trim())){hata('Önce geçerli bir e-posta adresi yazın.');return null}if(ay&&!ay.checked){hata('Devam etmek için aydınlatma metnini okuduğunuzu onaylayın.');return null}hata('');istek=oyna(e?e.value.trim():'',!!(G.querySelector('.toIz')||{}).checked).then(function(r){if(!r.sonuc){istek=null;hata(r.hata||'Bir sorun oluştu.');return null}sonuc=r.sonuc;G.querySelector('.toR').textContent=sonuc.kod?sonuc.etiket:'–';G.querySelector('.toRs').textContent=sonuc.kod?'kazandınız':sonuc.etiket;setTimeout(bak,0);return sonuc}).catch(function(){istek=null;hata('Bağlantı sorunu; tekrar deneyin.')});return istek};
   var kaz=function(ev){if(!bas||acik)return;var r=cv.getBoundingClientRect(),c=cv.getContext('2d'),p=ev.touches?ev.touches[0]:ev;c.globalCompositeOperation='destination-out';c.beginPath();c.arc((p.clientX-r.left)*2,(p.clientY-r.top)*2,34,0,7);c.fill();ev.preventDefault();if(++say%4===0)bak()};
   var bak=function(){if(!sonuc||acik)return;var c=cv.getContext('2d'),d=c.getImageData(0,0,cv.width,cv.height).data,b=0,t=0;for(var i=3;i<d.length;i+=64){t++;if(d[i]===0)b++}if(b/t>=.3){acik=true;cv.style.transition='opacity .4s';cv.style.opacity=0;kaydet(sonuc);G.insertAdjacentHTML('beforeend',sonucH(sonuc));var ip=G.querySelector('.toIp');if(ip)ip.remove();var e=G.querySelector('.toE');if(e){e.remove();G.querySelectorAll('.toOn').forEach(function(x){x.remove()})}}};
   var basla=function(ev){var q=al();if(!q){ev.preventDefault();return}bas=true;kaz(ev)};
   cv.addEventListener('mousedown',basla);cv.addEventListener('touchstart',basla,{passive:false});addEventListener('mouseup',function(){if(bas){bas=false;bak()}});addEventListener('touchend',function(){if(bas){bas=false;bak()}});cv.addEventListener('mousemove',kaz);cv.addEventListener('touchmove',kaz,{passive:false})}};
})}).catch(function(){})})();`;
