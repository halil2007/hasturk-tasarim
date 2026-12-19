// Yorum e-postası → girişsiz değerlendirme sayfası (/degerlendir): imzalı bağlantı, ürün ürün kayıt, tekrar engeli
import test from 'node:test';
import assert from 'node:assert/strict';
import { SABLON } from '../../src/tohumexpress/eposta.js';
import { degerlendirmeBaglantisi, degerlendirApi } from '../../src/tohumexpress/uye-api.js';
import { DEG_HTML } from '../../src/tohumexpress/degerlendir-sayfa.js';

function kv() { const m = new Map();
  return { m, get: async (k, t) => { const v = m.get(k); return v === undefined ? null : t === 'json' ? JSON.parse(v) : v; },
    put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); }, list: async ({ prefix }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
}
const env = () => ({ SIPARIS: kv(), API_ANAHTARI: 'deneme-anahtar', PANEL_SIFRE: 'deneme-sifre' });
const sip = (x = {}) => ({ no: '10999', durum: 'teslim_edildi', odeme: 'eft', tarih: new Date().toISOString(), musteri: { ad: 'Deneme Kişi', eposta: 'Deneme@Ornek.com' },
  kalemler: [{ ad: 'Saksı A', slug: 'saksi-a', anahtar: 'saksi-a|1', adet: 2 }, { ad: 'Toprak B', slug: 'toprak-b', anahtar: 'toprak-b', adet: 1 }, { ad: 'İade C', slug: 'iade-c', adet: 1, iade: 1 }], ...x });
const j = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json' } });
const al = async (E, u) => { const r = await degerlendirApi(new Request('https://tohumexpress.com/api/degerlendir?' + u), E, j); return { s: r.status, d: await r.json() }; };
const yaz = async (E, b) => { const r = await degerlendirApi(new Request('https://tohumexpress.com/api/degerlendir', { method: 'POST', headers: { origin: 'https://tohumexpress.com' }, body: JSON.stringify(b) }), E, j); return { s: r.status, d: await r.json() }; };

test('e-postadaki düğmeler imzalı değerlendirme sayfasına gider; imza yoksa ürün sayfası', async () => {
  const E = env(), o = sip(), link = await degerlendirmeBaglantisi(E, o.no, o.musteri.eposta);
  assert.match(link, /^https:\/\/tohumexpress\.com\/degerlendir\?s=10999&t=[0-9a-f]{32}$/);
  const h = SABLON.musteri_yorum({ ...o, _deg: link }).html;
  assert.ok(h.includes('Ürünlerimi değerlendir'));
  assert.equal(h.split('Ürünlerimi değerlendir').length - 1, 2, 'üstte ve altta büyük düğme');
  assert.ok(h.includes(link.replace(/&/g, '&amp;') + '&amp;u=saksi-a'));
  assert.ok(!h.includes('#yorumlar'));
  assert.ok(SABLON.musteri_teslim({ ...o, _deg: link }).html.includes('&amp;u=toprak-b'));
  assert.ok(SABLON.musteri_yorum(o).html.includes('/saksi-a#yorumlar')); // bağlantı üretilemezse eski davranış
});

test('girişsiz: ürünler listelenir, ürün ürün kaydedilir, kalanlar sonra tamamlanır', async () => {
  const E = env(), o = sip(); await E.SIPARIS.put('siparis:' + o.no, JSON.stringify(o));
  const t = (await degerlendirmeBaglantisi(E, o.no, o.musteri.eposta)).split('t=')[1];
  let r = await al(E, 's=10999&t=' + t);
  assert.equal(r.s, 200); assert.deepEqual(r.d.data.urunler.map((u) => u.slug), ['saksi-a', 'toprak-b']); // iade edilen ürün yok
  assert.equal((await yaz(E, { s: '10999', t, slug: 'saksi-a', puan: 5, metin: 'Güzel' })).s, 201);
  r = await al(E, 's=10999&t=' + t); // sayfadan çıktı, yeniden açtı
  assert.deepEqual(r.d.data.urunler.map((u) => !!u.yazildi), [true, false]);
  assert.equal((await yaz(E, { s: '10999', t, slug: 'saksi-a', puan: 4 })).s, 409); // aynı ürüne ikinci yorum yok
  assert.equal((await yaz(E, { s: '10999', t, slug: 'toprak-b', puan: 3 })).s, 201);
  const Y = [...E.SIPARIS.m.entries()].filter(([k]) => k.startsWith('yorum:')).map(([, v]) => JSON.parse(v));
  assert.equal(Y.length, 2); assert.ok(Y.every((y) => y.durum === 'bekliyor' && y.eposta === 'deneme@ornek.com' && y.siparis_no === '10999' && y.k === 'Deneme K.'));
  assert.equal(JSON.parse(E.SIPARIS.m.get('uye-yorum:deneme@ornek.com')).length, 2); // Hesabım › Yorumlarım ile ortak
});

test('geçersiz imza, başka ürün, puansız ve uygun olmayan sipariş reddedilir', async () => {
  const E = env(), o = sip(); await E.SIPARIS.put('siparis:' + o.no, JSON.stringify(o));
  const t = (await degerlendirmeBaglantisi(E, o.no, o.musteri.eposta)).split('t=')[1];
  assert.equal((await al(E, 's=10999&t=' + '0'.repeat(32))).s, 404);
  assert.equal((await al(E, 's=10998&t=' + t)).s, 404);
  assert.equal((await yaz(E, { s: '10999', t, slug: 'baska-urun', puan: 5 })).s, 422);
  assert.equal((await yaz(E, { s: '10999', t, slug: 'iade-c', puan: 5 })).s, 422);
  assert.equal((await yaz(E, { s: '10999', t, slug: 'saksi-a', puan: 0 })).s, 422);
  const r = await degerlendirApi(new Request('https://tohumexpress.com/api/degerlendir', { method: 'POST', headers: { origin: 'https://kotu.example' }, body: JSON.stringify({ s: '10999', t, slug: 'saksi-a', puan: 5 }) }), E, j);
  assert.equal(r.status, 403);
  await E.SIPARIS.put('siparis:' + o.no, JSON.stringify({ ...o, durum: 'iptal' }));
  assert.equal((await al(E, 's=10999&t=' + t)).s, 410);
});

test('sayfa: kendi API’sini kullanır, dizine eklenmez', () => {
  assert.ok(DEG_HTML.includes('/api/degerlendir') && DEG_HTML.includes('noindex') && DEG_HTML.includes('u.puan=5') && DEG_HTML.includes('image_720.webp'), 'tek sayfa, varsayılan 5 yıldız, logo');
});

test('yorum fotoğrafı: imzalı bağlantıyla yüklenir, onaydan önce görünmez, en çok 3, yalnız resim', async () => {
  const { yorumFotoApi, yorumFotoVer } = await import('../../src/tohumexpress/uye-api.js');
  const D = new Map(); const E = env(); E.GORSEL = { idFromName: () => 1, get: () => ({ fetch: async (u, o) => { const x = new URL(u), y = x.searchParams.get('y');
    if (x.pathname === '/koy') { D.set(y, new Uint8Array(await new Response(o.body).arrayBuffer())); return new Response('ok'); } if (x.pathname === '/al') return D.has(y) ? new Response(D.get(y)) : new Response(null, { status: 404 }); if (x.pathname === '/sil') { D.delete(y); return new Response('ok'); } } }) };
  const o = sip(); await E.SIPARIS.put('siparis:' + o.no, JSON.stringify(o));
  const t = (await degerlendirmeBaglantisi(E, o.no, o.musteri.eposta)).split('t=')[1];
  const id = (await yaz(E, { s: '10999', t, slug: 'saksi-a', puan: 5 })).d.data.id;
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 1, 2, 3]);
  const yk = (b, q = 's=10999&t=' + t, org = 'https://tohumexpress.com') => yorumFotoApi(new Request('https://tohumexpress.com/api/yorum-foto?id=' + id + '&' + q, { method: 'POST', headers: { origin: org, 'content-type': 'image/webp' }, body: b }), E, j).then((r) => r.status);
  assert.equal(await yk(webp, 's=10999&t=' + '0'.repeat(32)), 403);
  assert.equal(await yk(webp, undefined, 'https://kotu.example'), 403);
  assert.equal(await yk(new TextEncoder().encode('<svg onload=alert(1)>')), 415);
  for (let k = 0; k < 3; k++) assert.equal(await yk(webp), 201);
  assert.equal(await yk(webp), 409);
  assert.equal((await yorumFotoVer(new Request('https://tohumexpress.com/yorum-foto/' + id + '/0'), E, '/yorum-foto/' + id + '/0')).status, 404); // onay bekliyor
  const y = JSON.parse(E.SIPARIS.m.get('yorum:' + id)); y.durum = 'onayli'; await E.SIPARIS.put('yorum:' + id, JSON.stringify(y));
  const r = await yorumFotoVer(new Request('https://tohumexpress.com/yorum-foto/' + id + '/0'), E, '/yorum-foto/' + id + '/0');
  assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/webp');
});
