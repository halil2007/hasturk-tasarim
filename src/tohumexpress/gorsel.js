// Ürün görselleri ve videoları kendi alanımızda: tohumexpress.com/g/<yol>
// Dosyalar "Gorsel" Durable Object'inin SQLite deposunda tutulur (satır başına en çok ~1.9 MB; büyük dosyalar parçalanır).
// Her istek önce Cloudflare kenar önbelleğinden karşılanır; depoya yalnız önbellekte yoksa gidilir.
// Hazır boyutlar 360/540/720/1080; başka bir boyut istenirse en yakın büyüğü verilir. Dosya hiç yoksa geçici olarak eski ikas adresine yönlendirilir.

const PARCA = 1900000;
const BOYUTLAR = [360, 540, 720, 1080];
const TUR = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', mp4: 'video/mp4', svg: 'image/svg+xml' };
const turu = (y) => TUR[(y.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';

export class Gorsel {
  constructor(ctx) {
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS g (yol TEXT NOT NULL, parca INTEGER NOT NULL, veri BLOB NOT NULL, PRIMARY KEY (yol, parca))');
  }
  async fetch(req) {
    const u = new URL(req.url), yol = u.searchParams.get('y') || '';
    if (u.pathname === '/al') {
      const L = this.sql.exec('SELECT veri FROM g WHERE yol = ? ORDER BY parca', yol).toArray();
      if (!L.length) return new Response(null, { status: 404 });
      if (L.length === 1) return new Response(L[0].veri);
      const T = L.reduce((t, x) => t + x.veri.byteLength, 0), b = new Uint8Array(T); let i = 0;
      for (const x of L) { b.set(new Uint8Array(x.veri), i); i += x.veri.byteLength; }
      return new Response(b);
    }
    if (u.pathname === '/koy' && req.method === 'PUT') {
      const b = new Uint8Array(await req.arrayBuffer());
      this.sql.exec('DELETE FROM g WHERE yol = ?', yol);
      for (let i = 0, p = 0; i < b.length || p === 0; i += PARCA, p++) this.sql.exec('INSERT INTO g (yol, parca, veri) VALUES (?, ?, ?)', yol, p, b.slice(i, i + PARCA));
      return new Response('ok');
    }
    if (u.pathname === '/sil' && req.method === 'POST') { this.sql.exec('DELETE FROM g WHERE yol = ?', yol); return new Response('ok'); }
    if (u.pathname === '/liste') return Response.json(this.sql.exec('SELECT DISTINCT yol FROM g').toArray().map((x) => x.yol));
    return new Response(null, { status: 404 });
  }
}

const depo = (env) => env.GORSEL.get(env.GORSEL.idFromName('gorsel'));
const BASLIK = { 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Access-Control-Allow-Origin': '*' };

// Yorum fotoğrafları gibi uygulama içi dosyalar (yol "yorum/…"): yaz / oku / sil
export async function depoKoy(env, yol, veri) { const r = await depo(env).fetch('https://gorsel/koy?y=' + encodeURIComponent(yol), { method: 'PUT', body: veri }); return r.ok; }
export async function depoAl(env, yol) { return depodan(env, yol); }
export async function depoSil(env, yol) { try { await depo(env).fetch('https://gorsel/sil?y=' + encodeURIComponent(yol), { method: 'POST' }); } catch (e) {} }

async function depodan(env, yol) {
  const r = await depo(env).fetch('https://gorsel/al?y=' + encodeURIComponent(yol));
  return r.ok ? r.arrayBuffer() : null;
}

// Video oynatıcılar (özellikle Safari) bayt aralığı ister: Range başlığına 206 ile yanıt verilir.
function yanit(req, veri, tur) {
  const n = veri.byteLength, m = (req.headers.get('range') || '').match(/^bytes=(\d*)-(\d*)$/);
  if (m && (m[1] || m[2])) {
    let a = m[1] ? +m[1] : n - +m[2], z = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
    if (a >= n || a > z) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + n } });
    return new Response(veri.slice(a, z + 1), { status: 206, headers: { ...BASLIK, 'Content-Type': tur, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${a}-${z}/${n}`, 'Content-Length': String(z - a + 1) } });
  }
  return new Response(veri, { headers: { ...BASLIK, 'Content-Type': tur, 'Accept-Ranges': 'bytes', 'Content-Length': String(n) } });
}

export async function gorselVer(req, env, ctx, p) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
  if (p.startsWith('/g/yorum/')) return new Response(null, { status: 404 }); // yorum fotoğrafları yalnız /yorum-foto/ üzerinden, onaylıysa
  const onb = caches.default, anahtar = new Request(new URL(p, req.url).toString());
  let tam = await onb.match(anahtar);
  if (!tam && env.GORSEL) {
    let yol = p.slice(3), veri = await depodan(env, yol);
    const m = !veri && yol.match(/^(.+)\/image_(\d+)\.webp$/);
    if (m) { const b = BOYUTLAR.find((x) => x >= +m[2]) || 1080; if (b !== +m[2]) veri = await depodan(env, m[1] + '/image_' + b + '.webp'); }
    if (veri) { tam = yanit(new Request(req.url), veri, turu(yol)); ctx.waitUntil(onb.put(anahtar, tam.clone())); }
  }
  if (tam) {
    if (!req.headers.get('range')) return tam;
    return yanit(req, await tam.arrayBuffer(), tam.headers.get('content-type'));
  }
  const eski = p.startsWith('/g/videos/') ? 'https://cdn.myikas.com/videos/' + p.slice(10) : 'https://cdn.myikas.com/images/' + p.slice(3);
  return Response.redirect(eski, 302);
}

// Yükleme (yalnız yayın betiği): PUT /api/gorsel?y=<yol>, GET /api/gorsel → yüklü yollar. Anahtar Worker gizlisi GORSEL_YUKLE.
export async function gorselYukleApi(req, env) {
  const a = req.headers.get('x-yukle') || '';
  if (!env.GORSEL_YUKLE || a.length < 32 || a !== env.GORSEL_YUKLE) return new Response('yetki yok', { status: 401 });
  if (req.method === 'GET') return depo(env).fetch('https://gorsel/liste');
  const y = new URL(req.url).searchParams.get('y') || '';
  if (!/^[A-Za-z0-9_./-]{3,200}$/.test(y) || y.includes('..')) return new Response('yol', { status: 400 });
  return depo(env).fetch('https://gorsel/koy?y=' + encodeURIComponent(y), { method: 'PUT', body: req.body });
}
