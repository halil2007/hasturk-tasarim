// HasTürk Tahsilat · Entegrasyon API: ödeme linki açma (anahtar, doğrulama, tekrar isteği), durum ucu kapsamı, imzalı dönüş,
// imzalı bildirim (webhook) ve yeniden deneme, panelden entegrasyon yönetimi. Sahte KV ve sahte sağlayıcı (Tami) kullanılır;
// gerçek ağ isteği yapılmaz. Ziraat Katılım dosyasına dokunulmadığı git ile denetlenir.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KOK = fileURLToPath(new URL('../../', import.meta.url));
const worker = (await import('../../src/hasturk-tahsilat/worker.js')).default;
const { saglayici } = await import('../../src/hasturk-tahsilat/saglayici/index.js');
const { BILDIRIM } = await import('../../src/hasturk-tahsilat/entegrasyon.js');
BILDIRIM.bekleme = [0, 0]; BILDIRIM.zamanAsimi = 500;

// ---- sahte KV (get/put/delete/list + metadata) ----
function kv() {
  const m = new Map();
  return {
    m,
    async get(k, tip) { const x = m.get(k); if (!x) return null; return tip === 'json' ? JSON.parse(x.v) : x.v; },
    async put(k, v, o = {}) { m.set(k, { v: String(v), meta: o.metadata || null }); },
    async delete(k) { m.delete(k); },
    async list({ prefix = '', cursor, limit = 1000 } = {}) {
      const L = [...m.keys()].filter((k) => k.startsWith(prefix)).sort(), bas = cursor ? +cursor : 0, keys = L.slice(bas, bas + limit).map((name) => ({ name, metadata: m.get(name).meta }));
      return { keys, list_complete: bas + limit >= L.length, cursor: String(bas + limit) };
    },
  };
}
const KOKEN = 'https://tahsilat.example.com';
function ortam() {
  const env = { TAHSILAT: kv() }, bekleyen = [];
  const ctx = { waitUntil: (p) => bekleyen.push(p) };
  const iste = async (yol, o = {}) => { const r = await worker.fetch(new Request(KOKEN + yol, { redirect: 'manual', ...o, headers: { 'CF-Connecting-IP': o.ip || '203.0.113.9', ...(o.headers || {}) } }), env, ctx); return r; };
  const bitir = async () => { while (bekleyen.length) await bekleyen.shift(); };
  return { env, ctx, iste, bitir };
}

// Sistem sahibi + oturum + Tami POS hesabı (vade farkı oranlı taksitler) kurulumu
async function kur(O) {
  const { env } = O, tok = 'a'.repeat(64), csrf = 'c'.repeat(32);
  const kul = { id: '0123456789abcdef', ad: 'Sahip Kişi', eposta: 'sahip@example.com', rol: 'yonetici', yetkiler: ['tahsilat_yap', 'link_olustur', 'link_iptal', 'iade_talep', 'iade_onay', 'rapor', 'denetim', 'kullanici_yonet', 'pos_yonet', 'marka_yonet'], poslar: ['*'], markalar: ['*'], taksit: { izin: true, en_cok: 12 }, limit: { islem: 0, gunluk: 0 }, iade: { limit: 1e9 }, aktif: true, sahip: true };
  await env.TAHSILAT.put('kullanici:' + kul.id, JSON.stringify(kul));
  await env.TAHSILAT.put('oturum:' + tok, JSON.stringify({ k: kul.id, csrf, t: Date.now(), son: Date.now(), surum: 0 }));
  await env.TAHSILAT.put('ayar:poslar', JSON.stringify([{ id: 'tami-a1b2c3', saglayici: 'tami', ad: 'Tami Ana', aktif: true, test: false, markalar: ['*'], kimlik: { merchant_id: '1', terminal_id: '2', secret_key: 's', kid: 'k', k: 'k' }, taksit: { acik: true, vade: 'firma', secenekler: [{ n: 2, oran: 0 }, { n: 3, oran: 4.5 }, { n: 6, oran: 9 }] } }]));
  const panel = (yol, govde) => O.iste('/api/p' + yol, { method: govde ? 'POST' : 'GET', headers: { Cookie: '__Host-ht_oturum=' + tok, 'X-CSRF': csrf, 'Content-Type': 'application/json', Origin: KOKEN }, body: govde ? JSON.stringify(govde) : undefined });
  return { kul, panel };
}
async function entKur(O, ek = {}) {
  const { panel } = await kur(O);
  const r = await panel('/entegrasyon', { ad: 'HasTürk Bayi', marka: 'hasturk', pos: 'tami-a1b2c3', taksit: 'vade', taksit_en_cok: 6, sure_dk: 60, hostlar: ['bayi.example.com'], bildirim_url: 'https://bayi.example.com/api/odeme-bildirim', ...ek });
  const x = await r.json(); assert.equal(r.status, 200, JSON.stringify(x));
  return { panel, ent: x.entegrasyon, anahtar: x.anahtar };
}
const api = (O, anahtar, govde, ip) => O.iste('/api/entegrasyon/odeme-linki', { method: 'POST', ip, headers: { Authorization: 'Bearer ' + anahtar, 'Content-Type': 'application/json' }, body: JSON.stringify(govde) });
const GOVDE = (ek = {}) => ({ ref: 'SIP-1001', tutar: 1250.5, aciklama: 'Sipariş SIP-1001', musteri: { ad: 'Örnek Bayi Ltd', tel: '05321112233', eposta: 'bayi@example.com' }, donus_url: 'https://bayi.example.com/odeme/donus?siparis=SIP-1001', ...ek });
const hmac = (k, m) => createHmac('sha256', k).update(m).digest('hex');

// Sahte Tami: sonuç ve iptal/iade cevapları ayarlanır
const T = saglayici('tami'), ESKI = { sonuc: T.sonuc, sorgu: T.sorgu, iptal: T.iptal, iade: T.iade };
let SONUC = { durum: 'odendi', onay: 'ONAY1', ref: 'R1', kart: '454360******1234', taksit: 3 };
T.sonuc = async () => SONUC; T.sorgu = async () => ({ ok: false, mesaj: 'yok' }); T.iptal = async () => ({ ok: true, ref: 'IP1' }); T.iade = async () => ({ ok: true, ref: 'ID1' });
test.after(() => Object.assign(T, ESKI));

// Ödeme: başlat (Tami sunucu adımı) → bankadan dönüş (sahte sonuç)
async function ode(O, id, url, taksit = 3) {
  const tok = url.split('/').pop().split('?')[0];
  const b = await O.iste('/api/o/baslat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, tok, taksit }) });
  assert.equal(b.status, 200, await b.clone().text());
  const t = await O.env.TAHSILAT.get('tahsilat:' + id, 'json'), d = t.denemeler[t.denemeler.length - 1];
  const r = await O.iste('/donus/' + d.islemNo + '/' + d.ds + '?sonuc=1', { method: 'GET' });
  assert.equal(r.status, 303);
  return tok;
}
// Ağ: bildirim adresine giden istekler kaydedilir; cevap kodları sırayla verilir
function agKur(kodlar) {
  const eski = globalThis.fetch, istekler = [];
  globalThis.fetch = async (u, o = {}) => { istekler.push({ u: String(u), o }); const k = kodlar.length > 1 ? kodlar.shift() : kodlar[0]; if (k === 'hata') throw new TypeError('ağ'); return new Response('ok', { status: k }); };
  return { istekler, geri: () => { globalThis.fetch = eski; } };
}

test('panel: entegrasyon oluşturulur, anahtar bir kez döner ve KV’de şifreli/özetli durur; denetim kaydı yazılır', async () => {
  const O = ortam(), { panel, ent, anahtar } = await entKur(O);
  assert.match(anahtar, /^[A-Za-z0-9_-]{43}$/);
  const ham = O.env.TAHSILAT.m.get('ayar:entegrasyonlar').v;
  assert.ok(!ham.includes(anahtar), 'anahtar KV’de açık yazılmamalı');
  const kayit = JSON.parse(ham)[0];
  assert.match(kayit.anahtar, /^enc:/); assert.equal(kayit.anahtar_ozet, createHash('sha256').update(anahtar).digest('hex'));
  const liste = await (await panel('/entegrasyonlar')).json();
  assert.equal(liste.liste.length, 1); assert.ok(!JSON.stringify(liste).includes(anahtar)); assert.ok(!('anahtar' in liste.liste[0]));
  assert.equal(ent.taksit, 'vade'); assert.equal(ent.taksit_en_cok, 6);
  const denetimler = [...O.env.TAHSILAT.m.keys()].filter((k) => k.startsWith('denetim:')).map((k) => JSON.parse(O.env.TAHSILAT.m.get(k).v));
  assert.ok(denetimler.some((d) => d.olay === 'entegrasyon_ekle'));
  assert.ok(!JSON.stringify(denetimler).includes(anahtar));
  // anahtar yenileme: eski anahtar geçersizleşir
  const y = await (await panel('/entegrasyon/' + ent.id + '/anahtar', {})).json();
  assert.notEqual(y.anahtar, anahtar);
  assert.equal((await api(O, anahtar, GOVDE())).status, 401);
  assert.equal((await api(O, y.anahtar, GOVDE())).status, 200);
  // doğrulama: izinsiz dönüş alanı, http bildirim adresi, oranı olmayan taksit
  assert.equal((await panel('/entegrasyon', { id: ent.id, hostlar: ['kotu host'] })).status, 400);
  assert.equal((await panel('/entegrasyon', { id: ent.id, bildirim_url: 'http://bayi.example.com/x' })).status, 400);
  assert.equal((await panel('/entegrasyon', { id: ent.id, taksit_en_cok: 9 })).status, 400);
  const g = await (await panel('/entegrasyon', { id: ent.id, sure_dk: 30 })).json();
  assert.equal(g.anahtar, null); assert.equal(g.entegrasyon.sure_dk, 30);
  const d2 = [...O.env.TAHSILAT.m.keys()].filter((k) => k.startsWith('denetim:')).map((k) => JSON.parse(O.env.TAHSILAT.m.get(k).v).olay);
  assert.ok(d2.includes('entegrasyon_anahtar') && d2.includes('entegrasyon_guncelle'));
});

test('API: geçersiz anahtar 401, doğrulama hataları 400', async () => {
  const O = ortam(), { anahtar } = await entKur(O);
  assert.equal((await api(O, 'x'.repeat(43), GOVDE())).status, 401);
  assert.equal((await O.iste('/api/entegrasyon/odeme-linki', { method: 'POST', body: '{}' })).status, 401);
  for (const ek of [{ ref: '' }, { ref: 'x'.repeat(65) }, { tutar: 0 }, { tutar: -5 }, { tutar: 10.123 }, { tutar: 'abc' }, { aciklama: 'a'.repeat(201) }, { musteri: {} },
    { donus_url: 'http://bayi.example.com/x' }, { donus_url: 'https://kotu.example.com/x' }, { donus_url: 'https://bayi.example.com.kotu.com/x' }]) {
    const r = await api(O, anahtar, GOVDE(ek)); assert.equal(r.status, 400, JSON.stringify(ek)); assert.ok((await r.json()).hata);
  }
});

test('API: link açılır; aynı ref+tutar aynı linki döner; tutar değişince eski link iptal edilir; ödenmiş ref 409', async () => {
  const O = ortam(), { anahtar } = await entKur(O);
  const r1 = await api(O, anahtar, GOVDE()), x1 = await r1.json();
  assert.equal(r1.status, 200); assert.equal(x1.ok, true);
  assert.match(x1.url, new RegExp('^' + KOKEN + '/o/' + x1.id + '/[a-f0-9]{32}$'));
  assert.ok(Date.parse(x1.son) > Date.now() + 59 * 60000 && Date.parse(x1.son) < Date.now() + 61 * 60000);
  const t = await O.env.TAHSILAT.get('tahsilat:' + x1.id, 'json');
  assert.equal(t.vade, 'musteri'); assert.equal(t.olusturan.ad, 'HasTürk Bayi'); assert.equal(t.entegrasyon.ref, 'SIP-1001'); assert.equal(t.kanal, 'link');
  // peşin fiyatına taksit yok: oranı 0 olan 2 taksit plana girmez, 3 ve 6 taksit vade farkıyla
  assert.deepEqual(t.plan.secenekler.map((x) => [x.n, x.toplam]), [[3, 1306.77], [6, 1363.05]]);
  assert.equal(t.plan.tur, 'vade');
  const meta = O.env.TAHSILAT.m.get('tahsilat:' + x1.id).meta; assert.equal(meta.e, 'HasTürk Bayi'); assert.equal(meta.r, 'SIP-1001');
  // ödeme sayfası: tutar anapara, taksitler vade farkıyla
  const sayfa = await (await O.iste(new URL(x1.url).pathname)).text();
  assert.match(sayfa, /1\.250,50/); assert.match(sayfa, /1\.306,77/);
  const r2 = await (await api(O, anahtar, GOVDE())).json();
  assert.equal(r2.id, x1.id); assert.equal(r2.url, x1.url);
  const r3 = await (await api(O, anahtar, GOVDE({ tutar: 1300 }))).json();
  assert.notEqual(r3.id, x1.id);
  const eski = await O.env.TAHSILAT.get('tahsilat:' + x1.id, 'json');
  assert.equal(eski.durum, 'link_iptal'); assert.ok(eski.gecmis.some((g) => g.olay === 'Link iptal edildi' && /1\.250,50 TL → 1\.300,00 TL/.test(g.detay)));
  const ag = agKur([200]);
  try { SONUC = { durum: 'odendi', onay: 'O3', ref: 'R3', kart: '454360******1234', taksit: 1 }; await ode(O, r3.id, r3.url, 1); await O.bitir(); } finally { ag.geri(); }
  const r4 = await api(O, anahtar, GOVDE({ tutar: 1300 })), x4 = await r4.json();
  assert.equal(r4.status, 409); assert.equal(x4.id, r3.id); assert.equal(x4.durum, 'odendi'); assert.ok(x4.hata);
  // tek çekim entegrasyonu: plan yok, yalnız tek çekim
  const O2 = ortam(), e2 = await entKur(O2, { taksit: 'tek' }), x5 = await (await api(O2, e2.anahtar, GOVDE())).json(), t5 = await O2.env.TAHSILAT.get('tahsilat:' + x5.id, 'json');
  assert.equal(t5.plan, null); assert.equal(t5.taksit_en_cok, 1);
});

test('durum ucu yalnız kendi entegrasyonunun tahsilatını gösterir', async () => {
  const O = ortam(), { panel, anahtar } = await entKur(O);
  const x = await (await api(O, anahtar, GOVDE())).json();
  const d = await O.iste('/api/entegrasyon/odeme/' + x.id, { headers: { Authorization: 'Bearer ' + anahtar } }), j = await d.json();
  assert.equal(d.status, 200);
  assert.deepEqual(Object.keys(j).sort(), ['cekilen', 'durum', 'id', 'kart_son4', 'odeme_tarihi', 'odenen', 'ref', 'taksit', 'tutar', 'vade_farki'].sort());
  assert.equal(j.durum, 'bekliyor'); assert.equal(j.tutar, 1250.5); assert.equal(j.odenen, 0);
  const b = await (await panel('/entegrasyon', { ad: 'Başka Sistem', marka: 'hasturk', pos: 'tami-a1b2c3', taksit: 'tek', hostlar: ['baska.example.com'] })).json();
  assert.equal((await O.iste('/api/entegrasyon/odeme/' + x.id, { headers: { Authorization: 'Bearer ' + b.anahtar } })).status, 404);
  assert.equal((await O.iste('/api/entegrasyon/odeme/' + x.id)).status, 401);
  // personelin açtığı link de görünmez
  const pl = await (await panel('/tahsilat', { kanal: 'link', tutar: '100', pos: 'tami-a1b2c3', marka: 'hasturk', ad: 'Müşteri Adı' })).json();
  assert.equal((await O.iste('/api/entegrasyon/odeme/' + pl.id, { headers: { Authorization: 'Bearer ' + anahtar } })).status, 404);
  // panel listesinde kaynak ve ref ile aranır
  const L = await (await panel('/tahsilatlar?q=SIP-1001')).json();
  assert.equal(L.liste.length, 1); assert.equal(L.liste[0].e, 'HasTürk Bayi');
});

test('ödeme sonrası: imzalı dönüş adresi, belge linki, bildirim imzası ve yeniden deneme; durum ucu vade farkı ve çekilen tutarı verir', async () => {
  const O = ortam(), { anahtar } = await entKur(O);
  const x = await (await api(O, anahtar, GOVDE())).json();
  const ag = agKur([500, 'hata', 200]);
  let tok;
  try { SONUC = { durum: 'odendi', onay: 'ONAY1', ref: 'R1', kart: '454360******1234', taksit: 3 }; tok = await ode(O, x.id, x.url, 3); await O.bitir(); } finally { ag.geri(); }
  // bildirim: 3 deneme, imza ham gövdeyle doğrulanır
  const B = ag.istekler.filter((i) => i.u === 'https://bayi.example.com/api/odeme-bildirim');
  assert.equal(B.length, 3);
  const g = JSON.parse(B[0].o.body);
  assert.equal(B[0].o.headers['X-Imza'], hmac(anahtar, B[0].o.body));
  assert.deepEqual({ ...g, ts: 0 }, { id: x.id, ref: 'SIP-1001', durum: 'odendi', tutar: 1250.5, vade_farki: 56.27, cekilen: 1306.77, ts: 0 });
  assert.ok(Math.abs(g.ts - Date.now() / 1000) < 60);
  const t = await O.env.TAHSILAT.get('tahsilat:' + x.id, 'json');
  const gl = t.gecmis.find((z) => z.olay === 'Bayi bildirimi gönderildi');
  assert.ok(gl && /1\. deneme: HTTP 500, 2\. deneme: bağlantı hatası, 3\. deneme: HTTP 200/.test(gl.detay));
  assert.ok(!JSON.stringify(t).includes(anahtar));
  // sonuç sayfası: düğme + 3 sn yönlendirme, imza doğru, mevcut sorgu korunur, belge linki var
  const s = await (await O.iste('/o/' + x.id + '/' + tok)).text();
  assert.match(s, /Bayi sitesine dön/); assert.match(s, /http-equiv="refresh" content="3;url=/); assert.match(s, /\/slip\/[0-9a-z]{15}\/[a-f0-9]{32}/);
  const href = s.match(/content="3;url=([^"]+)"/)[1].replace(/&amp;/g, '&'), u = new URL(href);
  assert.equal(u.origin + u.pathname, 'https://bayi.example.com/odeme/donus');
  assert.equal(u.searchParams.get('siparis'), 'SIP-1001');
  const [id, ref, durum, ts, imza] = ['id', 'ref', 'durum', 'ts', 'imza'].map((k) => u.searchParams.get(k));
  assert.deepEqual([id, ref, durum], [x.id, 'SIP-1001', 'odendi']);
  assert.equal(imza, hmac(anahtar, `${id}|${ref}|${durum}|${ts}`));
  // durum ucu
  const j = await (await O.iste('/api/entegrasyon/odeme/' + x.id, { headers: { Authorization: 'Bearer ' + anahtar } })).json();
  assert.equal(j.durum, 'odendi'); assert.equal(j.cekilen, 1306.77); assert.equal(j.odenen, 1306.77); assert.equal(j.vade_farki, 56.27); assert.equal(j.taksit, 3); assert.equal(j.kart_son4, '1234'); assert.ok(j.odeme_tarihi);
  // aynı bankadan dönüş tekrarında ikinci bildirim gitmez
  const ag2 = agKur([200]);
  try { const d = t.denemeler[0]; await O.iste('/donus/' + d.islemNo + '/' + d.ds + '?sonuc=1'); await O.bitir(); } finally { ag2.geri(); }
  assert.equal(ag2.istekler.length, 0);
});

test('başarısız ödeme: sonuç sayfası bayiye imzalı döner, bildirim gider; tekrar istekte form açılır; panelden iptal bildirimi', async () => {
  const O = ortam(), { panel, anahtar } = await entKur(O);
  const x = await (await api(O, anahtar, GOVDE())).json();
  const ag = agKur([200]);
  let tok;
  try { SONUC = { durum: 'red', kod: '05', mesaj: 'Kart limiti yetersiz.' }; tok = await ode(O, x.id, x.url, 1); await O.bitir(); } finally { ag.geri(); }
  assert.equal(ag.istekler.length, 1); assert.equal(JSON.parse(ag.istekler[0].o.body).durum, 'basarisiz');
  const s = await (await O.iste('/o/' + x.id + '/' + tok)).text();
  assert.match(s, /Ödeme tamamlanamadı/); assert.match(s, /Kart limiti yetersiz/); assert.match(s, /durum=basarisiz/); assert.match(s, /\?tekrar=1/);
  const form = await (await O.iste('/o/' + x.id + '/' + tok + '?tekrar=1')).text();
  assert.doesNotMatch(form, /http-equiv="refresh"/); assert.match(form, /name="taksit"/);
  const again = await (await api(O, anahtar, GOVDE())).json();
  assert.equal(again.id, x.id); assert.match(again.url, /\?tekrar=1$/);
  // ikinci deneme başarılı → sonra panelden aynı gün tam tutar iptal → iptal bildirimi
  const ag2 = agKur([200]);
  try {
    SONUC = { durum: 'odendi', onay: 'O2', ref: 'R2', kart: '454360******9999', taksit: 1 }; await ode(O, x.id, x.url, 1); await O.bitir();
    const r = await panel('/tahsilat/' + x.id + '/iade', { tutar: '1250.50', sebep: 'Sipariş iptal' }); assert.equal(r.status, 200, await r.clone().text()); await O.bitir();
  } finally { ag2.geri(); }
  assert.deepEqual(ag2.istekler.map((i) => JSON.parse(i.o.body).durum), ['odendi', 'iptal']);
  for (const i of ag2.istekler) assert.equal(i.o.headers['X-Imza'], hmac(anahtar, i.o.body));
});

test('personelin açtığı link etkilenmez: bildirim ve dönüş düğmesi yok', async () => {
  const O = ortam(), { panel } = await entKur(O);
  const pl = await (await panel('/tahsilat', { kanal: 'link', tutar: '100', pos: 'tami-a1b2c3', marka: 'hasturk', ad: 'Müşteri Adı' })).json();
  const t0 = await O.env.TAHSILAT.get('tahsilat:' + pl.id, 'json'); assert.equal(t0.entegrasyon, undefined);
  const ag = agKur([200]);
  let tok;
  try { SONUC = { durum: 'odendi', onay: 'O', ref: 'R', kart: '454360******1111', taksit: 1 }; tok = await ode(O, pl.id, pl.url, 1); await O.bitir(); } finally { ag.geri(); }
  assert.equal(ag.istekler.length, 0);
  const s = await (await O.iste('/o/' + pl.id + '/' + tok)).text();
  assert.match(s, /Ödemeniz alındı/); assert.doesNotMatch(s, /Bayi sitesine dön|http-equiv="refresh"/);
});

test('hız sınırı: aynı IP’den çok istek 429', async () => {
  const O = ortam(), { anahtar } = await entKur(O);
  let son;
  for (let i = 0; i < 125; i++) son = await O.iste('/api/entegrasyon/odeme/000000000000000', { ip: '198.51.100.7', headers: { Authorization: 'Bearer ' + anahtar } });
  assert.equal(son.status, 429);
  assert.equal((await O.iste('/api/entegrasyon/odeme/000000000000000', { ip: '198.51.100.8', headers: { Authorization: 'Bearer ' + anahtar } })).status, 404);
});

test('Ziraat Katılım dosyasında değişiklik yok', () => {
  const d = execFileSync('git', ['diff', '--stat', 'HEAD', '--', 'src/hasturk-tahsilat/saglayici/ziraat.js'], { cwd: KOK, encoding: 'utf8' });
  assert.equal(d.trim(), '');
  const s = execFileSync('git', ['status', '--porcelain', '--', 'src/hasturk-tahsilat/saglayici/ziraat.js'], { cwd: KOK, encoding: 'utf8' });
  assert.equal(s.trim(), '');
});
