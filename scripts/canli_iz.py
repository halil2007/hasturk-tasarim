# Sitede canlı takip sinyali (CANLI_IZ): açılışta "gor", görünür kaldıkça 60 sn'de bir "kalp"; sepet adedi/tutarı ile; sipariş tamamlanınca "siparis"
A = '/home/user/hasturk-tasarim/taslak/tohumexpress-ana-sayfa.html'
s = open(A).read()
if 'CANLI_IZ' not in s:
    JS = r"""// CANLI_IZ: birinci taraf canlı takip (oturum kimliği rastgele; kişisel veri yok)
(function () {
  if (/yonetim|panel/.test(location.pathname)) return;
  let sid = ''; try { sid = sessionStorage.getItem('teSid') || ''; if (!sid) { sid = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()).replace(/[^a-z0-9]/gi, '').toLowerCase().slice(0, 24); sessionStorage.setItem('teSid', sid); } } catch (e) { sid = String(Math.random()).slice(2, 14) + 'x'; }
  const sepet = () => { try { const L = JSON.parse(sessionStorage.getItem('teSepet') || '[]'); return [L.reduce((t, x) => t + (+x[1] || 0), 0), L.reduce((t, x) => t + ((window.URUN && URUN[x[0]] ? URUN[x[0]][2] : 0) * (+x[1] || 0)), 0)]; } catch (e) { return [0, 0]; } };
  const gonder = (tur, ek) => { const [n, tt] = sepet(); const b = JSON.stringify(Object.assign({ sid, tur, sayfa: location.pathname + location.search, baslik: document.title.replace(/\s*\|\s*Tohum Express$/, ''), ref: tur === 'gor' && document.referrer && !document.referrer.includes(location.host) ? document.referrer : '', cihaz: matchMedia('(max-width: 900px)').matches ? 'mobil' : 'masaustu', sepet: n, sepetTutar: Math.round(tt) }, ek || {}));
    try { if (navigator.sendBeacon && tur !== 'gor') navigator.sendBeacon('/api/canli', new Blob([b], { type: 'application/json' })); else fetch('/api/canli', { method: 'POST', body: b, keepalive: true, headers: { 'Content-Type': 'application/json' } }); } catch (e) {} };
  window.teCanli = gonder;
  gonder('gor'); let say = 0;
  setInterval(() => { if (document.visibilityState === 'visible' && say < 45) { say++; gonder('kalp'); } }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { say = 0; gonder('kalp'); } });
})();
"""
    s = s.replace('// Kategoriler', JS + '// Kategoriler', 1)
    open(A, 'w').write(s)
print('canlı iz', s.count('CANLI_IZ'))
