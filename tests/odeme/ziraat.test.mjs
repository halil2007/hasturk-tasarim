// Ziraat Katılım: ödeme katmanına taşınan kod, eski pos.js ile birebir aynı formu, Hash'i ve dönüş sonucunu üretmeli.
// Çalıştırma: node --import ./tests/odeme/cf-yukle.mjs --test 'tests/odeme/*.test.mjs'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kv, sabitle, j, ZIRAAT_AYAR, SIPARIS, ENV } from './ortak.mjs';
import { SENARYOLAR, sonucKos } from './ziraat-senaryo.mjs';
import Z from '../../src/tohumexpress/odeme/ziraat-katilim.js';
import { sha1B64 } from '../../src/tohumexpress/odeme/yardimci.js';

const pos = await import('../../src/tohumexpress/pos.js');
const FORM = JSON.parse(readFileSync(new URL('./ziraat-eski-form.json', import.meta.url), 'utf8'));
const SONUC = JSON.parse(readFileSync(new URL('./ziraat-eski-sonuc.json', import.meta.url), 'utf8'));

for (const [ad, fx] of Object.entries(FORM)) {
  test('Ziraat formu eskisiyle aynı: ' + ad, async () => {
    const geri = sabitle();
    try {
      const no = 1051234, K = kv({ 'ayar:pos': fx.ayar, ['siparis:' + no]: SIPARIS(no, fx.istek.link ? { odeme: 'havale' } : {}) }), env = ENV(K);
      const t = await pos.odemeAnahtari(env, no);
      const r = await pos.odemeIstek(new Request('https://tohumexpress.com/api/odeme/baslat', { method: 'POST', body: JSON.stringify({ no, t, ...fx.istek }) }), env, '/api/odeme/baslat', j, {});
      const d = await r.json();
      assert.equal(r.status, 200);
      assert.equal(d.tip, 'form');
      assert.equal(d.gateway, fx.yanit.gateway);
      assert.deepEqual(Object.keys(d.inputs), Object.keys(fx.yanit.inputs), 'alan sırası aynı olmalı');
      assert.deepEqual(d.inputs, fx.yanit.inputs);
      assert.deepEqual(d.kartAlanlari, fx.istek.pay ? { ad: 'CardHolderName', no: 'Pan', skt: 'Expiry', cvv: 'Cvv2' } : null);
      const den = K.oku('siparis:' + no).pos_deneme.map(({ id, tutar, link, s }) => ({ id, tutar, ...(link ? { link } : {}), ...(s ? { s } : {}) }));
      assert.deepEqual(den, fx.deneme, 'deneme kaydı aynı (Ziraat için "s" alanı yazılmaz)');
    } finally { geri(); }
  });
}

test('Ziraat Hash formülü dokümandaki sırayla', async () => {
  const f = FORM['3dpay'].yanit.inputs, a = FORM['3dpay'].ayar;
  assert.equal(f.Hash, await sha1B64(f.MbrId + f.OrderId + f.PurchAmount + f.OkUrl + f.FailUrl + f.TxnType + f.InstallmentCount + f.Rnd + a.anahtar));
});

for (const sc of SENARYOLAR) {
  test('Ziraat dönüşü eskisiyle aynı: ' + sc.ad, async () => {
    const yeni = await sonucKos(pos, sc);
    assert.deepEqual(yeni, SONUC[sc.ad]);
  });
}

test('Ziraat: sahte imzalı "00" dönüşü ödendi sayılmaz', async () => {
  const s = SONUC.sahte_istek_sorgusuz; assert.notEqual(s.odeme_durum, 'odendi');
  const yeni = await sonucKos(pos, SENARYOLAR.find((x) => x.ad === 'sahte_istek_sorgusuz'));
  assert.notEqual(yeni.odeme_durum, 'odendi'); assert.equal(yeni.durum, 'odeme_bekleniyor');
});

test('Ziraat: geçerli imzalı "00" dönüşü (sorguya ulaşılamazken) kabul edilir', async () => {
  const a = ZIRAAT_AYAR, islem = '1051234TX', b = { MerchantID: a.isyeri, OrderId: islem, AuthCode: 'A9', ProcReturnCode: '00', '3DStatus': '1', ResponseRnd: 'R1' };
  b.ResponseHash = await sha1B64(b.MerchantID + a.anahtar + b.OrderId + b.AuthCode + b.ProcReturnCode + b['3DStatus'] + b.ResponseRnd + a.kullanici);
  const ctx = { fetch: async () => { throw new Error('ağ yok'); } };
  const r = await Z.sonuc(ctx, a, { islemNo: islem, tutar: 10, govde: b });
  assert.equal(r.durum, 'odendi'); assert.equal(r.dogrulama, 'imza');
  const r2 = await Z.sonuc(ctx, a, { islemNo: islem, tutar: 10, govde: { ...b, AuthCode: 'A8' } });
  assert.notEqual(r2.durum, 'odendi', 'imza tutmazsa ödendi sayılmaz');
});

test('Ziraat iade/iptal XML\'i eskisiyle aynı', async () => {
  const giden = []; const ctx = { fetch: async (u, o) => { giden.push(String(o.body)); return new Response('<PayforResponse><ProcReturnCode>00</ProcReturnCode><AuthCode>X1</AuthCode></PayforResponse>'); } };
  const r1 = await Z.iade(ctx, ZIRAAT_AYAR, { islemNo: 'ABC1', tutar: 12.5 });
  const r2 = await Z.iptal(ctx, ZIRAAT_AYAR, { islemNo: 'ABC1', tutar: 12.5 });
  assert.ok(r1.ok && r2.ok);
  const x = (tip, ek) => `<?xml version="1.0" encoding="UTF-8"?><PayforRequest><MbrId>12</MbrId><MerchantID>000000000111111</MerchantID><UserCode>apitestkullanici</UserCode><UserPass>test-sifre-123</UserPass><OrgOrderId>ABC1</OrgOrderId><SecureType>NonSecure</SecureType><TxnType>${tip}</TxnType>${ek}<Currency>949</Currency><Lang>TR</Lang></PayforRequest>`;
  assert.equal(giden[0], x('Refund', '<PurchAmount>12.50</PurchAmount>'));
  assert.equal(giden[1], x('Void', ''));
});

test('Ziraat: M025 iadede "elle yap" uyarısı döner', async () => {
  const ctx = { fetch: async () => new Response('<PayforResponse><ProcReturnCode>M025</ProcReturnCode><ErrMsg>RequestIp</ErrMsg></PayforResponse>') };
  const r = await Z.iade(ctx, ZIRAAT_AYAR, { islemNo: 'ABC1', tutar: 1 });
  assert.equal(r.ok, false); assert.match(r.elleYap || '', /M025/);
});
