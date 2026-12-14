// 'cloudflare:sockets' karşılığı: connect({ hostname, port }, { secureTransport, allowHalfOpen }) → { readable, writable, opened, closed, close(), startTls() }
// Paketleme sırasında worker kodundaki `import { connect } from 'cloudflare:sockets'` bu dosyaya yönlendirilir (e-posta / SMTP).
import net from 'node:net';
import tls from 'node:tls';
import { Duplex } from 'node:stream';

function sar(ham, ad) {
  const { readable, writable } = Duplex.toWeb(ham);
  let ac, kapan, kapanRed;
  const opened = new Promise((a, r) => { ac = a; ham.once('error', r); });
  const closed = new Promise((a, r) => { kapan = a; kapanRed = r; });
  const bilgi = () => ac({ remoteAddress: ham.remoteAddress, localAddress: ham.localAddress });
  if (ham instanceof tls.TLSSocket) ham.once('secureConnect', bilgi);
  else if (ham.readyState === 'open') bilgi(); else ham.once('connect', bilgi);
  ham.once('close', (hata) => (hata ? kapanRed(new Error('bağlantı hatayla kapandı')) : kapan()));
  ham.on('error', () => {});
  opened.catch(() => {}); closed.catch(() => {});
  return {
    readable, writable, opened, closed,
    async close() { ham.destroy(); return closed.catch(() => {}); },
    startTls(o = {}) { // STARTTLS: aynı TCP bağlantısı üzerinde TLS
      ham.removeAllListeners('data'); ham.pause();
      const t = tls.connect({ socket: ham, servername: o.expectedServerHostname || ad, ALPNProtocols: undefined });
      return sar(t, ad);
    },
  };
}

export function connect(adres, o = {}) {
  const hostname = typeof adres === 'string' ? adres.split(':')[0] : adres.hostname;
  const port = typeof adres === 'string' ? +adres.split(':')[1] : +adres.port;
  const tur = o.secureTransport || 'off';
  const ham = tur === 'on' ? tls.connect({ host: hostname, port, servername: hostname }) : net.connect({ host: hostname, port });
  ham.setTimeout(60000, () => ham.destroy(new Error('soket zaman aşımı')));
  return sar(ham, hostname);
}
