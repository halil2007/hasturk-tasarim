# Tohum Express taslak sayfalarını ayrı bir Cloudflare Worker'a ("tohumexpress") yayınlar:
#   https://tohumexpress.halilc2007.workers.dev   (arama motorlarına kapalı: X-Robots-Tag noindex)
# hasturk-arama Worker'ına dokunmaz. Sayfalar ve fotoğraflar Worker koduna gömülür (statik dosya
# yüklemesi bu ortamın ağ katmanında çalışmadığı için).
#
# Kullanım (depo kökünden):
#   CLOUDFLARE_API_TOKEN=... python3 scripts/tohumexpress-taslak-yayinla.py
#   (Claude Code bulut oturumunda anahtar ağ katmanından gelir; CLOUDFLARE_API_TOKEN=proxy-injected yeterli)
import base64, json, os, shutil, subprocess, sys, tempfile

HESAP = 'b2b24cfb7e9f7306c5b8f438c49c9bb1'
KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
TASLAK = os.path.join(KOK, 'taslak')
TUR = {'.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg'}

def dosyalar():
    out = {}
    for f in sorted(os.listdir(TASLAK)):
        if f.startswith('tohumexpress-') and f.endswith('.html'):
            out['/' + f] = [TUR['.html'], 0, open(os.path.join(TASLAK, f), encoding='utf-8').read()]
    foto = os.path.join(TASLAK, 'tohumexpress-foto')
    for f in sorted(os.listdir(foto)):
        ext = os.path.splitext(f)[1]
        if ext in ('.webp', '.png', '.jpg'):
            out['/tohumexpress-foto/' + f] = [TUR[ext], 1, base64.b64encode(open(os.path.join(foto, f), 'rb').read()).decode()]
    return out

WORKER = '''// Tohum Express taslak sayfaları (arama motorlarına kapalı). Dosyalar bu koda gömülüdür.
const F = %s;
const bin = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
export default {
  async fetch(req) {
    let p = decodeURIComponent(new URL(req.url).pathname);
    if (p === '/' || p === '') p = '/tohumexpress-ana-sayfa.html';
    if (p === '/favicon.ico') p = '/tohumexpress-foto/favicon-32.png';
    if (!F[p] && F[p + '.html']) p = p + '.html';
    const f = F[p];
    const h = { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': p.startsWith('/tohumexpress-foto/') ? 'public, max-age=2592000, immutable' : 'public, max-age=300' };
    if (!f) return new Response('<!doctype html><meta charset="utf-8"><p style="font-family:sans-serif;padding:40px">Bu taslakta bu sayfa yok. <a href="/">Ana sayfaya dön</a></p>', { status: 404, headers: { ...h, 'Content-Type': 'text/html; charset=utf-8' } });
    return new Response(f[1] ? bin(f[2]) : f[2], { headers: { ...h, 'Content-Type': f[0] } });
  },
};
'''

def main():
    d = tempfile.mkdtemp(prefix='tohumexpress-')
    F = dosyalar()
    open(os.path.join(d, 'worker.js'), 'w', encoding='utf-8').write(WORKER % json.dumps(F, ensure_ascii=False))
    json.dump({'name': 'tohumexpress', 'main': 'worker.js', 'compatibility_date': '2025-09-01', 'workers_dev': True, 'preview_urls': False},
              open(os.path.join(d, 'wrangler.json'), 'w'))
    print(len(F), 'dosya paketlendi; yayınlanıyor...')
    env = {**os.environ, 'CLOUDFLARE_ACCOUNT_ID': HESAP}
    env.setdefault('CLOUDFLARE_API_TOKEN', 'proxy-injected')
    r = subprocess.run(['npx', '-y', 'wrangler@4', 'deploy'], cwd=d, env=env)
    shutil.rmtree(d, ignore_errors=True)
    sys.exit(r.returncode)

if __name__ == '__main__':
    main()
