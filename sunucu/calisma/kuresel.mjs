// Cloudflare Workers'ta hazır olan ama Node.js'te olmayan genel nesneler: caches.default, HTMLRewriter (kullanılan kısmı).
// Bu dosya worker kodu yüklenmeden ÖNCE içe aktarılmalı.

// ---- caches.default: süreç belleğinde, boyut sınırlı önbellek (Cache-Control max-age'e uyar) ----
const ENCOK_KAYIT = 2000, ENCOK_BAYT = 256 * 1024 * 1024;
class BellekOnbellek {
  constructor() { this.m = new Map(); this.bayt = 0; }
  anahtar(r) { return typeof r === 'string' ? r : r.url; }
  async match(r) {
    const k = this.anahtar(r), x = this.m.get(k); if (!x) return undefined;
    if (x.son < Date.now()) { this.sil(k); return undefined; }
    this.m.delete(k); this.m.set(k, x); // en son kullanılan sona
    return new Response(x.govde.byteLength || x.durum === 200 ? x.govde : null, { status: x.durum, headers: x.basliklar });
  }
  async put(r, yanit) {
    const k = this.anahtar(r), cc = yanit.headers.get('cache-control') || '';
    if (/no-store|private/i.test(cc) || yanit.status === 206) return;
    const m = cc.match(/s-maxage=(\d+)/i) || cc.match(/max-age=(\d+)/i), sure = m ? +m[1] : 0;
    if (!sure) return;
    const govde = new Uint8Array(await yanit.arrayBuffer());
    if (govde.byteLength > 32 * 1024 * 1024) return;
    this.sil(k);
    this.m.set(k, { govde, durum: yanit.status, basliklar: [...yanit.headers], son: Date.now() + Math.min(sure, 86400 * 7) * 1000 });
    this.bayt += govde.byteLength;
    for (const [a] of this.m) { if (this.m.size <= ENCOK_KAYIT && this.bayt <= ENCOK_BAYT) break; this.sil(a); }
  }
  async delete(r) { return this.sil(this.anahtar(r)); }
  sil(k) { const x = this.m.get(k); if (!x) return false; this.bayt -= x.govde.byteLength; this.m.delete(k); return true; }
}
if (!globalThis.caches) {
  const varsayilan = new BellekOnbellek(), adli = new Map();
  globalThis.caches = { default: varsayilan, open: async (ad) => { if (!adli.has(ad)) adli.set(ad, new BellekOnbellek()); return adli.get(ad); } };
}

// ---- HTMLRewriter: worker yalnız <body> sonuna betik eklemek için kullanıyor (element.append / prepend) ----
if (!globalThis.HTMLRewriter) {
  globalThis.HTMLRewriter = class HTMLRewriter {
    constructor() { this.k = []; }
    on(secici, isleyici) { this.k.push({ secici, isleyici }); return this; }
    onDocument() { return this; }
    transform(yanit) {
      const kurallar = this.k;
      const donustur = async () => {
        let h = await yanit.text();
        for (const { secici, isleyici } of kurallar) {
          if (!/^(body|head|html)$/.test(secici) || !isleyici.element) continue;
          const sonEk = [], basEk = [];
          isleyici.element({ append: (s) => sonEk.push(String(s)), prepend: (s) => basEk.push(String(s)), setAttribute() {}, getAttribute: () => null, tagName: secici, remove() {} });
          const ac = new RegExp('<' + secici + '(\\s[^>]*)?>', 'i'), kapa = new RegExp('</' + secici + '\\s*>(?![\\s\\S]*</' + secici + '\\s*>)', 'i');
          if (basEk.length) h = h.replace(ac, (m) => m + basEk.join(''));
          if (sonEk.length) h = kapa.test(h) ? h.replace(kapa, (m) => sonEk.join('') + m) : h + sonEk.join('');
        }
        return h;
      };
      const basliklar = new Headers(yanit.headers); basliklar.delete('content-length');
      const govde = new ReadableStream({ async start(c) { c.enqueue(new TextEncoder().encode(await donustur())); c.close(); } });
      return new Response(govde, { status: yanit.status, statusText: yanit.statusText, headers: basliklar });
    }
  };
}
