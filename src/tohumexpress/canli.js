// Tohum Express canlı takip (Google Analytics'ten bağımsız, birinci taraf): Durable Object "Canli".
// Ziyaretçi sayfası her açılışta ve görünür kaldıkça dakikada bir küçük bir bildirim gönderir (/api/canli).
// Anlık oturumlar bellekte tutulur; günlük tekil ziyaretçi ve hareket sayıları DO deposunda (SQLite) saklanır.
// Kişisel veri tutulmaz: rastgele oturum kimliği, sayfa, şehir düzeyinde konum (Cloudflare), cihaz türü.
import { guvenliMetin } from './temizlik.js';
import { kalkanDOIstek } from './kalkan.js'; // güvenlik sayaçları: ayrı "kalkan" örneği (idFromName('kalkan')), sipariş kilidinden bağımsız
const AKTIF_MS = 2.5 * 60 * 1000; // son 2,5 dakikada sinyal gelen "anlık" sayılır
const gunTR = (t = Date.now()) => new Date(t + 3 * 3600 * 1000).toISOString().slice(0, 10);
const dk = (t = Date.now()) => Math.floor(t / 60000);
const SEHIR_SINIR = 200; // günlük şehir haritalarında en çok bu kadar şehir (depo boyutu sınırlı kalsın)
// Trafik kaynağı: yalnız yönlendiren sitenin türü (adres saklanmaz; oturum açılışındaki ref ve giriş sayfasındaki utm/gclid'den)
export function kaynakTuru(ref, sayfa) {
  const q = String(sayfa || ''); let h = ''; try { h = ref ? new URL(ref).hostname.toLowerCase() : ''; } catch (e) { h = ''; }
  if (/[?&](gclid|gbraid|wbraid)=/.test(q)) return 'Google reklam';
  if (/[?&]fbclid=/.test(q) && !h) return 'Instagram/Facebook';
  const utm = (q.match(/[?&]utm_source=([^&#]+)/i) || [])[1] || '';
  let u2 = utm; try { u2 = decodeURIComponent(utm); } catch (e) {}
  const k = h || u2.toLowerCase().slice(0, 80);
  if (!k) return 'Doğrudan';
  if (/(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|deepseek\.com)$|^(chatgpt|openai|perplexity|claude|gemini|copilot)/.test(k)) return 'Yapay zekâ';
  if (/(^|\.)google\.|^google/.test(k)) return 'Google';
  if (/(^|\.)(instagram\.com|facebook\.com|fb\.com|fb\.me|messenger\.com)$|^(ig|instagram|facebook|fb|meta)$/.test(k)) return 'Instagram/Facebook';
  if (/(^|\.)(bing\.com|yandex\.(com|com\.tr|ru)|duckduckgo\.com|yahoo\.com|ecosia\.org|search\.brave\.com)$|^(bing|yandex)/.test(k)) return 'Diğer arama';
  if (/(^|\.)(t\.co|x\.com|twitter\.com|tiktok\.com|youtube\.com|youtu\.be|pinterest\.[a-z.]+|linkedin\.com|whatsapp\.com|wa\.me|telegram\.org|t\.me|reddit\.com)$|^(tiktok|youtube|pinterest|whatsapp|twitter|x)$/.test(k)) return 'Diğer sosyal';
  return 'Diğer site';
}

export class Canli {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env;
    this.O = new Map();      // sid → oturum
    this.D = new Map();      // dakika → Set(sid)
    this.H = [];             // son hareketler [{t, tur, sayfa, sehir}]
    this.gun = null; this.say = null;
    this.hiz = new Map();    // istemci → [dakika, sayı] (yalnız bellekte; sel koruması)
  }
  // Dakikada en çok n istek (bellekte, istemci anahtarı başına)
  sinir(anahtar, n) {
    const m = dk(), x = this.hiz.get(anahtar);
    if (!x || x[0] !== m) { if (this.hiz.size > 20000) this.hiz.clear(); this.hiz.set(anahtar, [m, 1]); return true; }
    return ++x[1] <= n;
  }
  async gunYukle() {
    const g = gunTR();
    if (this.gun === g && this.say) return;
    this.gun = g;
    this.say = (await this.ctx.storage.get('say:' + g)) || { ziyaretci: 0, sepet: 0, odeme: 0, siparis: 0, satis: 0, sayfa: 0 };
    this.gorulen = new Set((await this.ctx.storage.get('sid:' + g)) || []);
    this.asama = (await this.ctx.storage.get('asama:' + g)) || {};
    this.saat = (await this.ctx.storage.get('gecmis:' + g)) || {};
    // bugünkü şehir bazlı tekil ziyaretçi (z) ve sipariş (s) sayıları, şehrin son bilinen konumu (k: [lat, lon, ülke]); kişisel veri yok
    this.sehirG = (await this.ctx.storage.get('sehir:' + g)) || { z: {}, s: {}, k: {} };
    // eski günleri temizle (7 günden eski)
    const L = await this.ctx.storage.list({ prefix: 'sid:' });
    for (const k of L.keys()) if (k.slice(4) < gunTR(Date.now() - 7 * 864e5)) { await this.ctx.storage.delete(k); await this.ctx.storage.delete('asama:' + k.slice(4)); await this.ctx.storage.delete('sehir:' + k.slice(4)); }
  }
  async botYukle() { if (!this.B) this.B = (await this.ctx.storage.get('botlar')) || { gun: {}, sayfa: {}, son: [] }; }
  async kaydet() {
    if (this.yaz) return; // yazmaları birleştir (en çok 5 sn'de bir)
    this.yaz = setTimeout(async () => { this.yaz = null; await this.ctx.storage.put({ ['say:' + this.gun]: this.say, ['sid:' + this.gun]: [...this.gorulen], ['asama:' + this.gun]: this.asama, ['gecmis:' + this.gun]: this.gecmisOzet(), ['sehir:' + this.gun]: this.sehirG }); }, 5000);
  }
  gecmisOzet() { // saatlik tekil ziyaretçi (gün grafiği)
    const S = this.saat || (this.saat = {}); return S;
  }
  sehirSay(o, alan) { // alan: 'z' (tekil ziyaretçi) ya da 's' (sipariş)
    const ad = o.sehir ? String(o.sehir).slice(0, 60) : null, G = this.sehirG; if (!ad) return;
    if (!(ad in G.z) && !(ad in G.s) && Object.keys(G.k).length >= SEHIR_SINIR) return;
    G[alan][ad] = (G[alan][ad] || 0) + 1; if (o.lat != null && o.lon != null) G.k[ad] = [o.lat, o.lon, o.ulke || null];
  }
  temizle() {
    const n = Date.now();
    for (const [k, o] of this.O) if (n - o.son > 30 * 60 * 1000) this.O.delete(k);
    const m = dk(); for (const k of this.D.keys()) if (k < m - 60) this.D.delete(k);
    if (this.H.length > 200) this.H = this.H.slice(-200);
  }
  // Bugünkü sipariş/satış: olay anında değil, sipariş kaydının şu anki durumuna göre (kullanıcı isteği, 17 Aralık 2026).
  // Ödemesi alınmamış kart siparişi (terk edilen sepet), iptal ve iade sayılmaz; tutar kayıttaki toplamdır. KV okuması 60 sn önbellekte.
  async gercekSiparis() {
    const g = this.gun, n = Date.now(); if (this.gs && this.gs.g === g && n - this.gs.t < 60e3) return this.gs.v;
    const L = (this.sayilan && this.sayilan.g === g ? this.sayilan.L : (await this.ctx.storage.get('sayilan:' + g)) || []).slice(-300);
    let siparis = 0, satis = 0;
    if (!this.env.SIPARIS) return { siparis: this.say.siparis, satis: this.say.satis };
    const O = await Promise.all(L.map((no) => this.env.SIPARIS.get('siparis:' + no, 'json').catch(() => null)));
    for (const o of O) {
      if (!o || ['iptal', 'iade'].includes(o.durum)) continue;
      if (o.odeme === 'kart' && !o.odeme_bilgi && o.odeme_durum !== 'kontrol' && o.durum === 'odeme_bekleniyor') continue; // kart ödemesi tamamlanmadı
      siparis++; satis += +o.toplam || 0;
    }
    const v = { siparis, satis: Math.round(satis * 100) / 100 }; this.gs = { g, t: n, v }; return v;
  }
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === '/kalkan' || u.pathname === '/kalkan/ozet') { const r = await kalkanDOIstek(this, req, u); if (r) return r; }
    await this.gunYukle();
    if (u.pathname === '/olay' && req.method === 'POST') {
      let v; try { v = await req.json(); } catch (e) { return new Response('biçim', { status: 400 }); }
      const sid = String(v.sid || '').slice(0, 40); if (!/^[a-z0-9]{8,40}$/.test(sid)) return new Response('sid', { status: 400 });
      if (!this.sinir('ip:' + (v.ipk || ''), 90) || !this.sinir('sid:' + sid, 30)) return new Response('sınır', { status: 429 });
      if (!this.O.has(sid) && this.O.size >= 5000) return new Response('dolu', { status: 503 });
      const yol = String(v.sayfa || '/').slice(0, 200); v.sayfa = /^\/(?!\/)[^\s"'<>`]*$/.test(yol) ? yol : '/';
      // Sipariş olayı: yalnız sunucuda gerçekten var olan ve daha önce sayılmamış sipariş; tutar kayıttan alınır
      if (v.tur === 'siparis') { const no = parseInt(v.no, 10), k = 'sayilan:' + this.gun; this.sayilan = this.sayilan && this.sayilan.g === this.gun ? this.sayilan : { g: this.gun, L: (await this.ctx.storage.get(k)) || [] }; const o = no && !this.sayilan.L.includes(no) && this.env.SIPARIS ? await this.env.SIPARIS.get('siparis:' + no, 'json') : null; if (o && Date.now() - Date.parse(o.tarih) < 30 * 60e3) { this.sayilan.L.push(no); await this.ctx.storage.put(k, this.sayilan.L.slice(-2000)); v.tutar = o.toplam; } else { v.tur = 'gor_yok'; v.tutar = 0; } } else v.tutar = 0;
      const n = Date.now(), yeni = !this.O.has(sid);
      const o = this.O.get(sid) || { ilk: n, sayfaSay: 0 };
      if (!yeni && o.son && n - o.son < 30 * 60e3) this.say.sure = (+this.say.sure || 0) + Math.round((n - o.son) / 1000); // ortalama oturum süresi için
      Object.assign(o, { sid, son: n, sayfa: v.sayfa, baslik: guvenliMetin(v.baslik, 120), sehir: v.geo.sehir, ulke: v.geo.ulke, lat: v.geo.lat, lon: v.geo.lon, cihaz: v.cihaz === 'mobil' ? 'mobil' : 'masaustu', sepet: +v.sepet || 0, sepetTutar: +v.sepetTutar || 0 });
      if (yeni && v.ref) o.kaynak = guvenliMetin(v.ref, 120);
      if (!o.kt) o.kt = kaynakTuru(o.kaynak, v.sayfa);
      if (v.tur === 'gor') { o.sayfaSay++; this.say.sayfa++; }
      this.O.set(sid, o);
      const m = dk(); if (!this.D.has(m)) this.D.set(m, new Set()); this.D.get(m).add(sid);
      if (!this.gorulen.has(sid) && this.gorulen.size < 30000) { this.gorulen.add(sid); this.say.ziyaretci++; const h = new Date(n + 3 * 3600e3).getUTCHours(); this.saat[h] = (this.saat[h] || 0) + 1; this.sehirSay(o, 'z'); }
      const as = this.asama[sid] || 0;
      const yeniAs = v.tur === 'siparis' ? 3 : (/^\/odeme/.test(o.sayfa) ? 2 : o.sepet > 0 ? 1 : 0);
      if (yeniAs > as && (as > 0 || Object.keys(this.asama).length < 30000)) {
        this.asama[sid] = yeniAs;
        if (yeniAs >= 1 && as < 1) this.say.sepet++;
        if (yeniAs >= 2 && as < 2) this.say.odeme++;
        if (yeniAs === 3) { this.say.siparis++; this.say.satis += +v.tutar || 0; this.sehirSay(o, 's'); }
        this.H.push({ t: n, tur: ['', 'sepet', 'odeme', 'siparis'][yeniAs], sayfa: o.sayfa, sehir: o.sehir, tutar: v.tur === 'siparis' ? +v.tutar || 0 : o.sepetTutar });
      }
      if (v.tur === 'gor') this.H.push({ t: n, tur: 'gor', sayfa: o.sayfa, baslik: o.baslik, sehir: o.sehir });
      this.temizle(); await this.kaydet();
      return new Response('ok');
    }
    if (u.pathname === '/bot' && req.method === 'POST') {
      const v = await req.json().catch(() => null); if (!v || !v.bot) return new Response('biçim', { status: 400 });
      await this.botYukle(); const g = gunTR(), n = Date.now();
      const G = this.B.gun[g] || (this.B.gun[g] = {}); G[v.bot] = (G[v.bot] || 0) + 1;
      const yolOk = /^\/[\w\-\/.?=&%]{0,150}$/.test(v.yol || '') && (this.B.sayfa[v.yol] || Object.keys(this.B.sayfa).length < 4000);
      if (yolOk) { const S = this.B.sayfa[v.yol] || (this.B.sayfa[v.yol] = {}); S[v.bot] = n; }
      this.B.son.push({ t: n, bot: v.bot, yol: v.yol, durum: v.durum }); if (this.B.son.length > 100) this.B.son = this.B.son.slice(-100);
      for (const k of Object.keys(this.B.gun)) if (k < gunTR(n - 31 * 864e5)) delete this.B.gun[k];
      if (!this.byaz) this.byaz = setTimeout(async () => { this.byaz = null; await this.ctx.storage.put('botlar', this.B); }, 5000);
      return new Response('ok');
    }
    if (u.pathname === '/hediye' && req.method === 'POST') { // hediye kartı bakiyesi: tek DO'da sırayla oku-düş-yaz (eşzamanlı siparişlerle çift harcama olmaz)
      const v = await req.json().catch(() => ({}));
      const is = this.hkKuyruk = (this.hkKuyruk || Promise.resolve()).then(() => hediyeIslem(this.env, v)).catch((e) => ({ hata: 'işlem yapılamadı' }));
      return Response.json(await is);
    }
    if (u.pathname === '/kilit' && req.method === 'POST') { // sipariş kaydı sırası: aynı anda tek sipariş işlenir (kupon, puan, kampanya hakkı ve stok çift harcanmaz); kilit en çok 20 sn tutulur
      const v = await req.json().catch(() => ({})), K = (this.kilit = this.kilit || { son: Promise.resolve(), acik: new Map() });
      if (v.birak) { const f = K.acik.get(String(v.birak)); if (f) f(); return Response.json({ ok: true }); }
      let coz; const bu = new Promise((r) => (coz = r)), once = K.son; K.son = once.then(() => bu);
      const sira = await Promise.race([once.then(() => 1), new Promise((r) => setTimeout(() => r(0), 25000))]);
      if (!sira) { once.then(coz); return Response.json({ yogun: true }); } // sırası gelince hemen bırakılır, kuyruk tıkanmaz
      const jt = crypto.randomUUID(), sure = setTimeout(() => { K.acik.delete(jt); coz(); }, 20000);
      K.acik.set(jt, () => { clearTimeout(sure); K.acik.delete(jt); coz(); });
      return Response.json({ j: jt });
    }
    if (u.pathname === '/disa') { if (this.gun && this.say) await this.ctx.storage.put('say:' + this.gun, this.say).catch(() => {}); return Response.json([...(await this.ctx.storage.list())]); } // sunucu taşıma: tüm depo (tasima.js üzerinden, yalnız tek seferlik anahtarla)
    if (u.pathname === '/sayac' && req.method === 'POST') { // sipariş numarası: DO tek iş parçacıklı, artış atomik
      const { taban } = await req.json().catch(() => ({})); let n = await this.ctx.storage.get('siparis-sayac');
      n = Math.max(+n || 0, +taban || 10500) + 1; await this.ctx.storage.put('siparis-sayac', n); return Response.json({ n });
    }
    if (u.pathname === '/giris' && req.method === 'POST') { // panel girişi: IP (IPv6'da /64) başına 8, toplamda 40 hata / 15 dk
      const { ag, durum } = await req.json().catch(() => ({})); const n = Date.now(), G = (this.gh = this.gh || new Map());
      for (const [k, x] of G) if (n - x.t > 15 * 60e3) G.delete(k);
      const a = G.get('ag:' + ag) || { s: 0, t: n }, t = G.get('toplam') || { s: 0, t: n };
      if (durum === 'sor') return Response.json({ kilit: a.s >= 8 || t.s >= 40 });
      if (durum === 'hata') { a.s++; t.s++; a.t = t.t = n; G.set('ag:' + ag, a); G.set('toplam', t); }
      if (durum === 'basari') G.delete('ag:' + ag);
      return Response.json({ kilit: a.s >= 8 || t.s >= 40 });
    }
    if (u.pathname === '/gunluk') { // günlük sayılar (dönüşüm raporu): ?bas=YYYY-MM-DD&bit=YYYY-MM-DD
      const bas = u.searchParams.get('bas') || '0', bit = u.searchParams.get('bit') || '9', L = await this.ctx.storage.list({ prefix: 'say:', start: 'say:' + bas, end: 'say:' + bit + '~' }), out = [];
      for (const [k, v] of L) out.push({ gun: k.slice(4), ...(k.slice(4) === this.gun ? this.say : v) }); return Response.json(out); }
    if (u.pathname === '/botlar') { await this.botYukle(); return Response.json(this.B); }
    if (u.pathname === '/durum') {
      this.temizle();
      const n = Date.now(), A = [...this.O.values()].filter((o) => n - o.son < AKTIF_MS);
      const m = dk(), dakika = []; for (let i = 29; i >= 0; i--) dakika.push((this.D.get(m - i) || new Set()).size);
      const son30 = (tur) => new Set(this.H.filter((h) => h.tur === tur && n - h.t < 30 * 60e3).map((h) => h.t)).size;
      const sayfalar = {}; A.forEach((o) => { const k = o.sayfa || '/'; sayfalar[k] = sayfalar[k] || { sayfa: k, baslik: o.baslik, n: 0 }; sayfalar[k].n++; });
      return Response.json({
        anlik: A.length, mobil: A.filter((o) => o.cihaz === 'mobil').length,
        bugun: { ...this.say, ...(await this.gercekSiparis()) }, saatlik: this.saat || {},
        dakika, hareket30: { sepet: son30('sepet'), odeme: son30('odeme'), siparis: son30('siparis') },
        asamaAnlik: { sepette: A.filter((o) => (this.asama[o.sid] || 0) === 1).length, odemede: A.filter((o) => /^\/odeme/.test(o.sayfa)).length },
        noktalar: A.filter((o) => o.lat != null).map((o) => ({ lat: o.lat, lon: o.lon, sehir: o.sehir, ulke: o.ulke || null, sayfa: o.sayfa, cihaz: o.cihaz, sepet: o.sepet })),
        // bugün: şehir adı → { n, lat, lon, ulke } (tekil ziyaretçi / sipariş sayısı; konum şehrin son bilinen noktası)
        bugunSehir: sehirHarita(this.sehirG, 'z'), siparisSehir: sehirHarita(this.sehirG, 's'),
        kaynaklar: Object.entries(A.reduce((t, o) => (t[o.kt || 'Doğrudan'] = (t[o.kt || 'Doğrudan'] || 0) + 1, t), {})).sort((a, b) => b[1] - a[1]),
        sayfalar: Object.values(sayfalar).sort((a, b) => b.n - a.n).slice(0, 10),
        sehirler: Object.entries(A.reduce((t, o) => (t[o.sehir || '—'] = (t[o.sehir || '—'] || 0) + 1, t), {})).sort((a, b) => b[1] - a[1]).slice(0, 8),
        akis: this.H.slice(-25).reverse().map((h) => ({ ...h, once: Math.round((n - h.t) / 1000) })),
      });
    }
    return new Response('yok', { status: 404 });
  }
}

function sehirHarita(G, alan) {
  const out = {}; for (const [ad, n] of Object.entries((G && G[alan]) || {})) { const k = G.k[ad] || []; out[ad] = { n, lat: k[0] ?? null, lon: k[1] ?? null, ulke: k[2] ?? null }; } return out;
}

// Worker tarafı: /api/canli → DO (konum Cloudflare'in istek bilgisinden; IP saklanmaz)
export async function canliOlay(req, env) {
  if (req.method !== 'POST' || !env.CANLI) return new Response(null, { status: 204 });
  let v; try { v = JSON.parse((await req.text()).slice(0, 2000)); } catch (e) { return new Response(null, { status: 204 }); }
  const cf = req.cf || {};
  v.geo = { sehir: cf.city || cf.region || null, ulke: cf.country || null, lat: cf.latitude ? +(+cf.latitude).toFixed(2) : null, lon: cf.longitude ? +(+cf.longitude).toFixed(2) : null };
  if (/bot|crawl|spider|slurp|preview|headless/i.test(req.headers.get('user-agent') || '')) return new Response(null, { status: 204 });
  v.ipk = ipAgi(req);
  const stub = env.CANLI.get(env.CANLI.idFromName('tohumexpress'));
  await stub.fetch('https://canli/olay', { method: 'POST', body: JSON.stringify(v) });
  return new Response(null, { status: 204 });
}
// İstemci ağı: IPv4 tam adres, IPv6 ilk 4 blok (/64) — yalnız hız sınırı için, saklanmaz
export function ipAgi(req) { const ip = req.headers.get('cf-connecting-ip') || 'x'; return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip; }
const tekDO = (env) => env.CANLI.get(env.CANLI.idFromName('tohumexpress'));
// Hediye kartı düş/iade: KV "hediye:<KOD>"; düşümde bakiye yetmezse reddeder (kırpmaz)
async function hediyeIslem(env, v) {
  const kod = String(v.kod || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24), tutar = Math.round((+v.tutar || 0) * 100) / 100, no = +v.no || 0;
  if (!kod || !(tutar > 0) || !env.SIPARIS) return { hata: 'geçersiz' };
  const h = await env.SIPARIS.get('hediye:' + kod, 'json'); if (!h) return { hata: 'Hediye kartı bulunamadı.' };
  const H = h.hareket || [];
  if (v.islem === 'iade') {
    if (!H.some((x) => x.no === no && x.tutar < 0) || H.some((x) => x.no === no && x.tutar > 0)) return { ok: false };
    h.bakiye = Math.round((+h.bakiye + tutar) * 100) / 100; h.hareket = [...H, { t: new Date().toISOString(), tutar, m: 'Sipariş #' + no + ' iptal edildi, bakiye iade', no }].slice(-200);
  } else {
    if (no && H.some((x) => x.no === no && x.tutar < 0)) return { ok: true }; // aynı sipariş ikinci kez düşülmez
    if (!h.aktif) return { hata: 'Bu hediye kartı kullanıma kapalı.' };
    if (Math.round(+h.bakiye * 100) < Math.round(tutar * 100)) return { hata: 'Hediye kartı bakiyesi değişti; sayfayı yenileyip tekrar deneyin.' };
    h.bakiye = Math.round((+h.bakiye - tutar) * 100) / 100; h.hareket = [...H, { t: new Date().toISOString(), tutar: -tutar, m: 'Sipariş #' + no, no }].slice(-200);
  }
  await env.SIPARIS.put('hediye:' + kod, JSON.stringify(h)); return { ok: true, bakiye: h.bakiye };
}
export async function hediyeDO(env, v) { const r = await tekDO(env).fetch('https://canli/hediye', { method: 'POST', body: JSON.stringify(v) }); return r.json(); }
// Sipariş kilidi: { birak() } ya da null (Durable Object yanıt vermedi / çok yoğun). CANLI bağlı değilse (yerel test) kilitsiz devam
export async function siparisKilidi(env) {
  if (!env.CANLI) return { birak: async () => {} };
  try { const r = await (await tekDO(env).fetch('https://canli/kilit', { method: 'POST', body: '{}' })).json(); if (!r || !r.j) return null;
    let b = false; return { birak: async () => { if (b) return; b = true; try { await tekDO(env).fetch('https://canli/kilit', { method: 'POST', body: JSON.stringify({ birak: r.j }) }); } catch (e) {} } };
  } catch (e) { return null; }
}
export async function siparisNo(env, taban) { const r = await tekDO(env).fetch('https://canli/sayac', { method: 'POST', body: JSON.stringify({ taban }) }); return (await r.json()).n; }
export async function girisDenemesi(env, req, durum) { if (!env.CANLI) return { kilit: false }; return (await tekDO(env).fetch('https://canli/giris', { method: 'POST', body: JSON.stringify({ ag: ipAgi(req), durum }) })).json(); }
export async function canliDurum(env) {
  if (!env.CANLI) return { hata: 'canlı takip bağlı değil' };
  const r = await env.CANLI.get(env.CANLI.idFromName('tohumexpress')).fetch('https://canli/durum');
  return r.json();
}

// Arama motoru ve yapay zekâ botları (kullanıcı aracısından; doğrulanmış bot listesi değildir)
const BOTLAR = [['Googlebot', /googlebot|google-inspectiontool|googleother/i], ['Google Ads', /adsbot-google|mediapartners-google/i], ['Bingbot', /bingbot|msnbot|bingpreview/i], ['YandexBot', /yandex(bot|images)/i],
  ['Applebot', /applebot/i], ['DuckDuckBot', /duckduckbot/i], ['GPTBot (OpenAI)', /gptbot|chatgpt-user|oai-searchbot/i], ['ClaudeBot (Anthropic)', /claudebot|claude-user|claude-searchbot|anthropic-ai/i],
  ['PerplexityBot', /perplexitybot|perplexity-user/i], ['Facebook', /facebookexternalhit|meta-externalagent/i], ['AhrefsBot', /ahrefsbot/i], ['SemrushBot', /semrushbot/i], ['Diğer bot', /bot|crawl|spider|slurp/i]];
export function botAdi(ua) { for (const [ad, re] of BOTLAR) if (re.test(ua || '')) return ad; return null; }
let BK_DK = 0, BK_N = 0; // sunucu örneği başına dakikada en çok 120 bot kaydı: bot taklidi seli tek DO'yu (sipariş kilidi) yormasın
export function botKaydet(env, ctx, ua, yol, durum) {
  const bot = botAdi(ua); if (!bot || !env.CANLI || !ctx) return;
  const m = Math.floor(Date.now() / 60000); if (m !== BK_DK) { BK_DK = m; BK_N = 0; } if (++BK_N > 120) return;
  ctx.waitUntil(env.CANLI.get(env.CANLI.idFromName('tohumexpress')).fetch('https://canli/bot', { method: 'POST', body: JSON.stringify({ bot, yol: String(yol).slice(0, 200), durum }) }).catch(() => {}));
}
export async function botOzet(env, urller) {
  if (!env.CANLI) return { hata: 'bağlı değil' };
  const B = await (await env.CANLI.get(env.CANLI.idFromName('tohumexpress')).fetch('https://canli/botlar')).json();
  const yollar = urller.map((u) => new URL(u).pathname + new URL(u).search);
  const g = (y) => B.sayfa[y] || {};
  return {
    gunluk: B.gun, son: B.son.slice(-50).reverse(),
    sayfalar: yollar.map((y) => ({ yol: y, google: g(y).Googlebot || null, bing: g(y).Bingbot || null, ai: Math.max(0, ...['GPTBot (OpenAI)', 'ClaudeBot (Anthropic)', 'PerplexityBot'].map((b) => g(y)[b] || 0)) || null, son: Math.max(0, ...Object.values(g(y))) || null })),
    taranmayan: yollar.filter((y) => !g(y).Googlebot).length, toplam: yollar.length,
  };
}

export async function canliGunluk(env, bas, bit) {
  if (!env.CANLI) return [];
  const r = await env.CANLI.get(env.CANLI.idFromName('tohumexpress')).fetch('https://canli/gunluk?bas=' + encodeURIComponent(bas || '') + '&bit=' + encodeURIComponent(bit || ''));
  return r.json();
}
