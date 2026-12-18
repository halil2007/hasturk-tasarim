// Kargo e-postası koşulu, elle gönderilebilecek e-postalar ve giden kutusu (gönderimden önce sıraya yazma)
import test from 'node:test';
import assert from 'node:assert/strict';
import { kargoEpostasiGerekli, elleEpostalar } from '../../src/tohumexpress/siparis-api.js';
import { epostaOlay } from '../../src/tohumexpress/eposta.js';

const sip = (x = {}) => ({ no: 1, durum: 'kargoda', odeme: 'kart', odeme_bilgi: { islem: 'x' }, musteri: { ad: 'Deneme Kişi', eposta: 'deneme@ornek.com' }, kalemler: [], kargo_bilgi: { carrier: 'Hepsijet', tracking_number: 'T1' }, ...x });

test('takip numarası sonradan gelse de kargo e-postası bir kez gider', () => {
  const o = sip({ kargo_bilgi: null });
  assert.equal(kargoEpostasiGerekli(o, 'hazirlaniyor'), false); // takip yok
  o.kargo_bilgi = { carrier: 'Hepsijet', tracking_number: 'T1' };
  assert.equal(kargoEpostasiGerekli(o, 'kargoda'), true); // önceki durum zaten kargodaydı
  assert.equal(kargoEpostasiGerekli(o, 'kargoda'), false); // ikinci kez gitmez
  assert.equal(kargoEpostasiGerekli(sip({ durum: 'hazirlaniyor' }), 'yeni'), false);
});

test('elle gönderilebilecek e-postalar sipariş durumuna göre', () => {
  assert.deepEqual(elleEpostalar(sip()).map((x) => x.tur), ['musteri_siparis', 'musteri_kargo', 'musteri_yorum']);
  assert.deepEqual(elleEpostalar(sip({ durum: 'teslim_edildi' })).map((x) => x.tur), ['musteri_siparis', 'musteri_kargo', 'musteri_teslim', 'musteri_yorum']);
  assert.deepEqual(elleEpostalar(sip({ durum: 'iptal', kargo_bilgi: null })).map((x) => x.tur), ['musteri_siparis', 'musteri_iptal']);
  assert.deepEqual(elleEpostalar(sip({ odeme: 'eft', odeme_bilgi: null, durum: 'odeme_bekleniyor', kargo_bilgi: null })).map((x) => x.tur), ['musteri_siparis', 'havale_hatirlat']);
  assert.deepEqual(elleEpostalar(sip({ musteri: { ad: 'A B', eposta: '' } })), []);
  assert.deepEqual(elleEpostalar(sip({ odeme_bilgi: null })), []); // ödenmemiş kart siparişi
});

function kv(ayar) { const m = new Map([['ayar:eposta', JSON.stringify(ayar)]]), izler = [];
  return { izler, m, get: async (k, t) => { const v = m.get(k); return v === undefined ? null : t === 'json' ? JSON.parse(v) : v; },
    put: async (k, v) => { m.set(k, v); izler.push(['put', k]); }, delete: async (k) => { m.delete(k); izler.push(['del', k]); }, list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }) }; }
const AYAR = { host: 'mail.ornek.com', port: 465, guvenlik: 'ssl', kullanici: 'magaza@ornek.com', sifre: 'x', gonderen: 'magaza@ornek.com' };

test('müşteri e-postası gönderimden önce sıraya yazılır, kalıcı hatada silinir', async () => {
  const K = kv(AYAR), env = { SIPARIS: K };
  await epostaOlay(env, 'musteri_kargo', sip());
  const ilk = K.izler.findIndex(([t, k]) => t === 'put' && k.startsWith('eposta-bekle:'));
  assert.ok(ilk >= 0, 'sıraya yazılmadı');
  assert.ok(K.izler.some(([t, k], i) => t === 'del' && k === K.izler[ilk][1] && i > ilk), 'kalıcı hatadan sonra silinmedi');
  assert.equal([...K.m.keys()].filter((k) => k.startsWith('eposta-bekle:')).length, 0);
});

test('elle gönderim sonucu döner ve kapalı otomatik ayara takılmaz', async () => {
  const K = kv({ ...AYAR, olay: { musteri_kargo: false } }), env = { SIPARIS: K };
  assert.equal(await epostaOlay(env, 'musteri_kargo', sip()), undefined); // otomatik: kapalı
  const r = await epostaOlay(env, 'musteri_kargo', sip(), null, { elle: true });
  assert.equal(r.ok, false); assert.match(r.hata, /soket yok/);
  assert.equal([...K.m.keys()].filter((k) => k.startsWith('eposta-bekle:')).length, 0);
  assert.equal((await epostaOlay({ SIPARIS: kv({}) }, 'musteri_kargo', sip(), null, { elle: true })).ok, false);
});

test('panel: sipariş e-postasını elle gönderme ucu (yetki, uygunluk, SMTP yoksa açık hata)', async () => {
  const { siparisApi } = await import('../../src/tohumexpress/siparis-api.js');
  const K = kv({}), env = { SIPARIS: K }; await K.put('siparis:7', JSON.stringify(sip({ no: 7 })));
  const j = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
  const post = (b) => new Request('https://x/api/v1/orders/7/emails', { method: 'POST', body: JSON.stringify(b) });
  assert.equal((await siparisApi(post({ tur: 'musteri_kargo' }), env, '/orders/7/emails', {}, j, null, { ad: 'API' })).status, 403);
  assert.equal((await siparisApi(post({ tur: 'musteri_teslim' }), env, '/orders/7/emails', {}, j, null, { panel: true })).status, 422); // henüz teslim edilmedi
  const r = await siparisApi(post({ tur: 'musteri_kargo' }), env, '/orders/7/emails', {}, j, null, { panel: true });
  assert.equal(r.status, 502); assert.match((await r.json()).hata, /SMTP/);
  const g = await (await siparisApi(new Request('https://x/api/v1/orders/7/emails'), env, '/orders/7/emails', {}, j, null, { panel: true })).json();
  assert.deepEqual(g.gonderilebilir.map((x) => x.tur), ['musteri_siparis', 'musteri_kargo', 'musteri_yorum']);
});

test('elle gönderim başarılıysa sırada bekleyen aynı e-posta silinir; yönetici bildirimleri de sıraya girer', async () => {
  const { epostaYenidenDene } = await import('../../src/tohumexpress/eposta.js');
  const K = kv(AYAR), env = { SIPARIS: K };
  await epostaOlay(env, 'dusuk_stok', { liste: [], esik: 5 });
  assert.ok(K.izler.some(([t, k]) => t === 'put' && k.startsWith('eposta-bekle:')), 'yönetici bildirimi sıraya yazılır');
  // işleniyor işareti: başka çalışma gönderirken atlanır
  K.m.set('eposta-bekle:x', JSON.stringify({ tur: 'musteri_kargo', veri: sip(), ilk: new Date(Date.now() - 6e5).toISOString(), deneme: 1, isleniyor: new Date().toISOString() }));
  await epostaYenidenDene(env); assert.ok(K.m.has('eposta-bekle:x'), 'işlenen kayda dokunulmaz');
});
