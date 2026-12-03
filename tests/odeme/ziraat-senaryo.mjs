// Ziraat Katılım dönüş (/odeme/sonuc) senaryoları: eski ve yeni pos.js aynı sonucu vermeli.
// Fikstür (ziraat-eski-sonuc.json) taşımadan önceki pos.js ile bu senaryolar çalıştırılarak üretildi.
import { kv, j, ZIRAAT_AYAR, SIPARIS, ENV } from './ortak.mjs';

const NO = 1051234, ISLEM = NO + 'TMJUOHS00';
const sorguXml = (o) => '<?xml version="1.0" encoding="UTF-8"?><PayforResponse>' + Object.entries(o).map(([k, v]) => `<${k}>${v}</${k}>`).join('') + '</PayforResponse>';
export const SENARYOLAR = [
  { ad: 'odendi', banka: { OrderId: ISLEM, ProcReturnCode: '00', AuthCode: 'A12345', HostRefNum: '600000000001', '3DStatus': '1' },
    sorgu: { ProcReturnCode: '00', TxnType: 'Auth', PurchAmount: '1234.50', AuthCode: 'A12345', HostRefNum: '600000000001', CardMask: '454360******1234', InstallmentCount: '0' } },
  { ad: 'red', banka: { OrderId: ISLEM, ProcReturnCode: '51', ErrMsg: 'Yetersiz bakiye', '3DStatus': '1' },
    sorgu: { ProcReturnCode: '99', ErrMsg: 'Islem bulunamadi' } },
  { ad: 'kontrol_m025', banka: { OrderId: ISLEM, ProcReturnCode: '00', AuthCode: 'A1', '3DStatus': '1' },
    sorgu: { ProcReturnCode: 'M025', ErrMsg: 'RequestIp alani hatali uzunlukta' } },
  { ad: 'tutar_farkli', banka: { OrderId: ISLEM, ProcReturnCode: '00', AuthCode: 'A1', '3DStatus': '1' },
    sorgu: { ProcReturnCode: '00', TxnType: 'Auth', PurchAmount: '1.00', AuthCode: 'A1' } },
  { ad: 'sahte_istek_sorgusuz', banka: { OrderId: ISLEM, ProcReturnCode: '00', AuthCode: 'A1', ResponseHash: 'c2FodGU=', ResponseRnd: '123' }, ag: true },
];

export async function sonucKos(mod, sc) {
  const K = kv({ 'ayar:pos': ZIRAAT_AYAR, ['siparis:' + NO]: SIPARIS(NO, { pos_deneme: [{ id: ISLEM, t: '2026-01-01T00:00:00.000Z', tutar: '1234.50' }] }) }), env = ENV(K);
  const giden = [], eskiFetch = globalThis.fetch;
  globalThis.fetch = async (url, o = {}) => {
    url = String(url); if (/XMLGate/i.test(url)) { giden.push(String(o.body)); if (sc.ag) throw new Error('ağ yok'); return new Response(sorguXml(sc.sorgu)); }
    return new Response('', { status: 404 }); // e-posta, SMS vb. yan istekler
  };
  try {
    const req = new Request('https://tohumexpress.com/odeme/sonuc?n=' + ISLEM, { method: 'POST', body: new URLSearchParams(sc.banka) });
    const r = await mod.odemeIstek(req, env, '/odeme/sonuc', j, { waitUntil: () => {} });
    const o = K.oku('siparis:' + NO), html = await r.text();
    const bi = o.odeme_bilgi ? { ...o.odeme_bilgi } : null; if (bi) delete bi.tarih;
    const ps = o.pos_son ? { ...o.pos_son } : null; if (ps) delete ps.t;
    return { durumKodu: r.status, yer: r.headers.get('location'), baslik: (html.match(/<h1>([^<]*)<\/h1>/) || [])[1] || null, metinIcerir: (html.match(/<p>([^]*?)<\/p>/) || [])[1] || null,
      durum: o.durum, odeme_durum: o.odeme_durum || null, odeme_bilgi: bi, pos_son: ps, gecmis: (o.gecmis || []).map(({ m, k, tur }) => ({ m, k, tur })), giden };
  } finally { globalThis.fetch = eskiFetch; }
}
