// Tohum Express blog kapakları: scripts/tohumexpress-kapak.json → veri/tohumexpress/gorsel/blog/kapak/<slug>.webp (960x640)
// Liste satırı: [slug, [sorgu, ...], [başlıkta geçmesi gereken sözcükler] | null]. Wikimedia Commons'tan açık lisanslı fotoğraf
// (önce CC0 / kamu malı, sonra CC BY / CC BY-SA), olmazsa Openverse (CC0 / PDM). İlk uygun aday seçilir; gözle denetim için
// veri/tohumexpress/blog/kapak-onizleme-<n>.jpg temas sayfaları üretilir. Beğenilmeyen kapak dosyası silinip kimliği
// scripts/tohumexpress-kapak-red.json'a yazılır, iş yeniden çalıştırılınca sıradaki aday gelir.
// HasTürk blogunda ve Tohum Express sayfalarında kullanılan fotoğraflar tekrar kullanılmaz. GitHub Actions'ta çalışır.
import fs from 'node:fs';
import sharp from 'sharp';

const DIZIN = 'veri/tohumexpress/gorsel/blog/kapak';
const KAYNAK = DIZIN + '/KAYNAK.json';
const liste = JSON.parse(fs.readFileSync('scripts/tohumexpress-kapak.json', 'utf8'));
const red = new Set(fs.existsSync('scripts/tohumexpress-kapak-red.json') ? JSON.parse(fs.readFileSync('scripts/tohumexpress-kapak-red.json', 'utf8')) : []);
fs.mkdirSync(DIZIN, { recursive: true });
const kayit = fs.existsSync(KAYNAK) ? JSON.parse(fs.readFileSync(KAYNAK, 'utf8')) : {};
const kullanilan = new Set(Object.values(kayit).map((k) => k.id));
for (const f of ['public/blog-statik/foto/KAYNAK.json', 'taslak/tohumexpress-foto/KAYNAK.json']) if (fs.existsSync(f)) for (const k of Object.values(JSON.parse(fs.readFileSync(f, 'utf8')))) kullanilan.add(k.id);
const UA = { 'User-Agent': 'TohumExpressBlog/1.0 (https://tohumexpress.com)' };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
async function al(url, ms = 25000) { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms), redirect: 'follow' }); if (!r.ok) throw new Error(r.status + ' ' + url); return r; }

const DISI = /painting|drawing|illustration|herbarium|specimen|map|logo|diagram|stamp|poster|engraving|lithograph|plate|scan|book|postcard|seed packet|label|sign|advert|cover|text|chart|graph|museum|statue|coin|banknote|machine|truck|tractor|minister|protest|festival|conference|\.svg|\.tif|\.gif/i;
const LISANS = /^(cc0|public domain|pd|cc by(-sa)? [1-4]\.0)/i;
const serbest = (l) => (/^(cc0|public domain|pd)/i.test(l) ? 1 : 0);

async function commons(q, sart) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=50&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap -painting -drawing -illustration')}&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=1280`;
  const j = await (await al(u)).json();
  return Object.values(j.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0)).map((p) => ({ p, ii: (p.imageinfo || [])[0] || {} }))
    .filter(({ p, ii }) => ii.width >= 900 && ii.height >= 560 && ii.width >= ii.height * 1.05 && ii.mime === 'image/jpeg' && !DISI.test(p.title) && LISANS.test(ii.extmetadata?.LicenseShortName?.value || ''))
    .filter(({ p }) => !sart || sart.some((k) => p.title.toLocaleLowerCase('en').includes(k.toLowerCase())))
    .sort((a, b) => serbest(b.ii.extmetadata.LicenseShortName.value) - serbest(a.ii.extmetadata.LicenseShortName.value))
    .map(({ p, ii }) => ({ id: 'wc:' + p.pageid, url: ii.thumburl || ii.url, kaynak: ii.descriptionurl, yazar: String(ii.extmetadata?.Artist?.value || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 80), lisans: ii.extmetadata.LicenseShortName.value, baslik: p.title }));
}
async function openverse(q, sart) {
  const u = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&license=cc0,pdm&category=photograph&page_size=30`;
  const j = await (await al(u)).json();
  return (j.results || []).filter((x) => (x.width || 0) >= 900 && (!x.height || x.width >= x.height * 1.1))
    .filter((x) => !sart || sart.some((k) => (x.title || '').toLowerCase().includes(k.toLowerCase())))
    .map((x) => ({ id: 'ov:' + x.id, url: x.url, kaynak: x.foreign_landing_url, yazar: (x.creator || '').slice(0, 80), lisans: (x.license || '').toUpperCase(), baslik: x.title || '' }));
}

let yeni = 0, yok = 0; const bulunan = [];
for (const [slug, sorgular, sart] of liste) {
  const hedef = `${DIZIN}/${slug}.webp`;
  if (fs.existsSync(hedef)) continue;
  let tamam = false;
  for (const kaynak of [commons, openverse]) {
    for (const q of [].concat(sorgular)) {
      let aday = [];
      try { aday = await kaynak(q, sart); } catch (e) { console.log(`! ${slug} ${kaynak.name} "${q}": ${e.message}`); }
      for (const a of aday) {
        if (kullanilan.has(a.id) || red.has(a.id)) continue;
        try {
          const buf = Buffer.from(await (await al(a.url)).arrayBuffer());
          const { data } = await sharp(buf).resize(32, 32, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
          let doy = 0; for (let i = 0; i < data.length; i += 3) doy += Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
          if (doy / (data.length / 3) < 18) throw new Error('renksiz');
          await sharp(buf).rotate().resize(960, 640, { fit: 'cover', position: 'attention' }).webp({ quality: 74 }).toFile(hedef);
          kayit[slug] = { ...a, sorgu: q }; kullanilan.add(a.id); bulunan.push(slug);
          console.log(`✓ ${slug} ← ${a.id} ${a.lisans}`); tamam = true; yeni++; break;
        } catch (e) { console.log(`  ${slug} atlandı ${a.id}: ${e.message}`); }
      }
      if (tamam) break;
      await bekle(1100);
    }
    if (tamam) break;
  }
  if (!tamam) { console.log(`✗ ${slug} bulunamadı`); yok++; }
  fs.writeFileSync(KAYNAK, JSON.stringify(kayit, null, 1));
  await bekle(1500);
}

// Temas sayfaları: 4x6 ızgara, altında slug
const adlar = bulunan.length ? bulunan : liste.map((x) => x[0]).filter((s) => fs.existsSync(`${DIZIN}/${s}.webp`)); // yalnız bu çalışmada bulunanlar (gözden geçirme için)
for (const f of fs.readdirSync('veri/tohumexpress/blog').filter((f) => /^kapak-onizleme-\d+\.jpg$/.test(f))) fs.unlinkSync('veri/tohumexpress/blog/' + f);
const W = 320, Hh = 213, ETK = 26;
for (let s = 0; s * 24 < adlar.length; s++) {
  const grup = adlar.slice(s * 24, s * 24 + 24), kat = [];
  for (let i = 0; i < grup.length; i++) {
    const x = (i % 4) * W, y = Math.floor(i / 4) * (Hh + ETK);
    kat.push({ input: await sharp(`${DIZIN}/${grup[i]}.webp`).resize(W - 6, Hh - 6).toBuffer(), left: x + 3, top: y + 3 });
    const t = (s * 24 + i + 1) + ' ' + grup[i].slice(0, 44);
    kat.push({ input: Buffer.from(`<svg width="${W}" height="${ETK}"><rect width="100%" height="100%" fill="#fff"/><text x="4" y="18" font-size="13" font-family="sans-serif" fill="#111">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text></svg>`), left: x, top: y + Hh });
  }
  await sharp({ create: { width: W * 4, height: (Hh + ETK) * 6, channels: 3, background: '#ffffff' } }).composite(kat).jpeg({ quality: 70 }).toFile(`veri/tohumexpress/blog/kapak-onizleme-${s + 1}.jpg`);
}
console.log(`bitti: ${yeni} yeni, ${yok} bulunamadı, toplam ${adlar.length}`);
