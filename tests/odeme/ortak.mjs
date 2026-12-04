// Ödeme testleri için ortak taslaklar: bellek içi KV, sabit zaman/rastgelelik, sahte fetch.
// Gerçek kimlik bilgisi yoktur; tüm anahtarlar test değeridir.
export function kv(baslangic = {}) {
  const m = new Map(Object.entries(baslangic).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return {
    m,
    async get(k, tip) { const v = m.has(k) ? m.get(k) : null; if (v == null) return null; return tip === 'json' ? JSON.parse(v) : v; },
    async put(k, v) { m.set(k, String(v)); },
    async delete(k) { m.delete(k); },
    async list({ prefix = '' } = {}) { return { keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }; },
    oku(k) { return m.has(k) ? JSON.parse(m.get(k)) : null; },
  };
}

// Date.now ve crypto.getRandomValues'ı sabitler; geri alma fonksiyonu döner
export function sabitle(zaman = 1767225600000) {
  const eskiNow = Date.now, eskiRv = crypto.getRandomValues.bind(crypto);
  Date.now = () => zaman;
  crypto.getRandomValues = (a) => { for (let i = 0; i < a.length; i++) a[i] = (i * 37 + 11) % 256; return a; };
  return () => { Date.now = eskiNow; crypto.getRandomValues = eskiRv; };
}

export const j = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });

// Sahte fetch: kurallar [{ eslesir: (url, opts) => bool, yanit: (url, opts) => ({ durum, govde }) }]; çağrılar kaydedilir
export function sahteFetch(kurallar) {
  const cagrilar = [];
  const f = async (url, opts = {}) => {
    cagrilar.push({ url: String(url), opts });
    const k = kurallar.find((x) => x.eslesir(String(url), opts));
    if (!k) throw new Error('beklenmeyen istek: ' + url);
    const y = await k.yanit(String(url), opts);
    return new Response(typeof y.govde === 'string' ? y.govde : JSON.stringify(y.govde), { status: y.durum || 200 });
  };
  f.cagrilar = cagrilar;
  return f;
}

export const formGovde = (o) => new URLSearchParams(o).toString();
export const govdeOku = (opts) => { const b = opts && opts.body; if (!b) return {}; if (typeof b === 'string') { try { return JSON.parse(b); } catch (e) { return Object.fromEntries(new URLSearchParams(b)); } } if (b instanceof URLSearchParams) return Object.fromEntries(b); return {}; };

export const ZIRAAT_AYAR = { aktif: true, mbr: '12', isyeri: '000000000111111', kullanici: 'apitestkullanici', sifre: 'test-sifre-123', anahtar: 'test-merchant-pass', formSifre: false };
export const SIPARIS = (no, ek = {}) => ({ no, odeme: 'kart', durum: 'odeme_bekleniyor', toplam: 1234.5, ad: 'Test Müşteri', eposta: 'musteri@example.com', tel: '05001112233', adres: { il: 'Ankara', ilce: 'Çankaya', adres: 'Test sok. 1' }, ...ek });
export const ENV = (SIPARIS) => ({ SIPARIS, API_ANAHTARI: 'test-api-anahtari', PANEL_SIFRE: 'test-panel' });
