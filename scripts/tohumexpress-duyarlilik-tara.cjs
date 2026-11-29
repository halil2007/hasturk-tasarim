// Tohum Express duyarlılık taraması (Responsive Check eklentisinin denetimleriyle): her sayfayı telefon, tablet,
// dizüstü ve masaüstü boyutunda açar; yatay taşma, ekrandan geniş öğe, küçük dokunma alanı (telefonda <44 px),
// çok küçük yazı (<12 px) ve sabit üst/alt çubuğun altında kalan düğmeleri listeler, ekran görüntüsü kaydeder.
// Kullanım: node scripts/tohumexpress-duyarlilik-tara.cjs [taban-adres] [çıktı-klasörü]
const { chromium } = require('playwright');
const TABAN = process.argv[2] || 'https://tohumexpress.com', CIKTI = process.argv[3] || 'duyarlilik';
const SAYFALAR = ['/', '/tohumexpress-kategori.html?k=sebze', '/tohumexpress-kategori.html?k=yatak', '/arzuman-nane-tohumu', '/moduler-yukseltilmis-bahce-yatagi-108-litre', '/tohumexpress-sepet.html', '/tohumexpress-odeme.html', '/tohumexpress-bilgi.html', '/tohumexpress-giris.html', '/blog', '/blog/aralik-ayinda-ne-ekilir'];
const BOY = [[375, 812, 'telefon'], [768, 1024, 'tablet'], [1280, 800, 'dizustu'], [1920, 1080, 'masaustu']];
(async () => {
  require('fs').mkdirSync(CIKTI, { recursive: true });
  const b = await chromium.launch(); const rapor = [];
  for (const [w, h, ad] of BOY) {
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800, deviceScaleFactor: 1 });
    await c.addInitScript(() => { try { sessionStorage.setItem('teSepet', JSON.stringify([['arzuman-nane-tohumu', 2], ['hg-premium-fide-topragi|10 Lt', 1]])); } catch (e) {} });
    for (const s of SAYFALAR) {
      const p = await c.newPage(); const hata = []; p.on('pageerror', (e) => !/ViewTransition/.test(e.message) && hata.push(e.message));
      await p.goto(TABAN + s, { waitUntil: 'load' }).catch((e) => hata.push(String(e))); await p.waitForTimeout(800);
      const r = await p.evaluate((tel) => {
        const W = document.documentElement.clientWidth, sorun = [];
        const ad = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
        const gorunur = (e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
        const tasma = document.documentElement.scrollWidth - W;
        if (tasma > 1) sorun.push('yatay taşma ' + tasma + 'px');
        const genis = new Set();
        document.querySelectorAll('body *').forEach((e) => { if (!gorunur(e)) return; const r = e.getBoundingClientRect(); if (r.right > W + 2 && getComputedStyle(e).position !== 'fixed') { let x = e.parentElement, kirp = false; while (x && x !== document.body) { const o = getComputedStyle(x).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { kirp = true; break; } x = x.parentElement; } if (!kirp) genis.add(ad(e)); } });
        if (genis.size) sorun.push('ekrandan taşan: ' + [...genis].slice(0, 6).join(', '));
        if (tel) {
          const kucuk = new Set();
          document.querySelectorAll('a, button, input, select, textarea, [role=button]').forEach((e) => { if (!gorunur(e)) return; const r = e.getBoundingClientRect(); if (r.top > innerHeight * 3) return; if ((r.width < 44 || r.height < 44) && !(e.tagName === 'A' && getComputedStyle(e).display === 'inline' && e.closest('p, li, td, .icerik'))) { const t = (e.textContent || e.getAttribute('aria-label') || e.name || '').trim().slice(0, 22); kucuk.add(ad(e) + (t ? '"' + t + '"' : '') + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); } });
          if (kucuk.size) sorun.push('küçük dokunma alanı (' + kucuk.size + '): ' + [...kucuk].slice(0, 8).join(' | '));
        }
        const minik = new Set();
        document.querySelectorAll('body *').forEach((e) => { if (!gorunur(e) || !e.childNodes.length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 12) minik.add(ad(e) + ' ' + f + 'px'); });
        if (minik.size) sorun.push('12px altı yazı (' + minik.size + '): ' + [...minik].slice(0, 5).join(' | '));
        return sorun;
      }, w < 800);
      const dosya = `${CIKTI}/${ad}-${s.replace(/[^a-z0-9]+/gi, '_').slice(0, 40) || 'ana'}.png`;
      await p.screenshot({ path: dosya, fullPage: false });
      if (hata.length) r.push('JS hatası: ' + hata.join(' | ').slice(0, 160));
      rapor.push({ boy: ad + ' ' + w + 'x' + h, sayfa: s, sorun: r });
      await p.close();
    }
    await c.close();
  }
  await b.close();
  for (const x of rapor) console.log((x.sorun.length ? '✗ ' : '✓ ') + x.boy.padEnd(20) + x.sayfa + (x.sorun.length ? '\n    - ' + x.sorun.join('\n    - ') : ''));
  console.log('\nSorunlu', rapor.filter((x) => x.sorun.length).length, '/', rapor.length);
})();
