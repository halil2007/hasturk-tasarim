#!/usr/bin/env python3
# UM-UT Süs Bitkileri ürün görselleri (Tohum Express, Aralık 2026): tedarikçi fotoğraflarından e-ticaret görseli, yalnız yerel araçlarla.
# Kullanıcı isteği: 1. görsel beyaz zeminde stüdyo kesimi; 2.+ görseller elde tutulan / doğal ortamdaki fotoğrafların iyileştirilmiş hâli
# (arka plan korunur). Bitkinin kendisi değiştirilmez: üretken model yok, yaprak/çiçek/renk eklenmez.
#   Stüdyo: (kırp, döndür) → küçük kaynakta EDSR ×2 süper çözünürlük (OpenCV dnn_superres) → birefnet-general maske (rembg) →
#           el/kâğıt vb. temizliği, en büyük bileşen(ler) → beyaz dengesi, pozlama, hafif kontrast/doygunluk → kenar rengi arındırma
#           (pymatting estimate_foreground_ml) → hafif gürültü azaltma ve keskinleştirme → 1600×1600 #FFFFFF tuval: ürün yüksekliğin ya da
#           genişliğin %85'i, saksı tabanı alttan %7'de, yatayda saksının görsel merkezi ortada, saksı altında %20 opaklıkta yumuşak gölge.
#           "dizi": birden çok saksılı ürün (3 adet …) eşit aralıklı, aynı taban çizgisinde yeniden dizilir.
#   Yaşam: döndür → kare kırp → (EDSR ×2) → beyaz dengesi (sera mor/mavi tonu), pozlama, hafif kontrast → gürültü azaltma, keskinleştirme → 1600 kare.
# Ayar: JSON { ad: { dosya, tur: "studyo"|"yasam", kirp, don, alt_kes, renk_sil, minpay, dizi, kare } }; çıktı <ad>.webp (kalite 90).
#   python3 scripts/tohumexpress-umut-gorsel.py <ayar.json> <kaynak klasörü> <çıktı klasörü> [ad …]
# Gereken: pip install "rembg[cpu]" "opencv-contrib-python-headless<5" pymatting; EDSR_x2.pb (github.com/Saafke/EDSR_Tensorflow) ~/.sr/ altında.
import hashlib, json, os, sys
import numpy as np, cv2
from PIL import Image, ImageFilter

N = 1600
SR_MODEL = os.path.expanduser('~/.sr/EDSR_x2.pb')


def sr2(im):
    """Küçük kaynak: EDSR ×2 (sonuç önbelleğe alınmaz; çağıran kaydeder)."""
    s = cv2.dnn_superres.DnnSuperResImpl_create(); s.readModel(SR_MODEL); s.setModel('edsr', 2)
    return Image.fromarray(cv2.cvtColor(s.upsample(cv2.cvtColor(np.array(im), cv2.COLOR_RGB2BGR)), cv2.COLOR_BGR2RGB))


def ton(rgb, mask=None, wb=1.0, kontrast=1.06, doy=1.06):
    """Beyaz dengesi (gri dünya; maske verilirse yalnız ürün pikselleri, değilse tüm kare), pozlama, hafif kontrast ve doygunluk."""
    a = rgb.astype(np.float32)
    px = a[mask > 128] if mask is not None else a.reshape(-1, 3)
    lum = px.mean(1); sel = px[(lum > 35) & (lum < 235)]
    if wb and len(sel) > 500:
        g = sel.mean(0); k = np.clip(g.mean() / np.maximum(g, 1), 0.82, 1.22); a *= 1 + (k - 1) * wb
    px = a[mask > 128] if mask is not None else a.reshape(-1, 3)
    lum = px.mean(1); lo, hi = min(np.percentile(lum, 0.5), 20), max(np.percentile(lum, 99.5), 205)
    a = np.clip((a - lo) * (250.0 / max(hi - lo, 1)), 0, 255)
    a = np.clip((a - 128) * kontrast + 128, 0, 255)
    hsv = cv2.cvtColor(a.astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32); hsv[:, :, 1] = np.clip(hsv[:, :, 1] * doy, 0, 255)
    return cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB)


def bitir(rgb, nr=3):
    rgb = cv2.fastNlMeansDenoisingColored(rgb, None, nr, nr, 7, 21)
    return np.array(Image.fromarray(rgb).filter(ImageFilter.UnsharpMask(radius=1.4, percent=55, threshold=2)))


def bilesenler(alpha, minpay):
    b = (alpha > 110).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(b, 8)
    if n <= 1: return alpha, []
    alan = st[1:, cv2.CC_STAT_AREA]; en = alan.max(); keep = np.zeros_like(b); L = []
    for i, ar in enumerate(alan, 1):
        if ar >= en * minpay: keep[lab == i] = 1; L.append(i)
    keep = cv2.dilate(keep, np.ones((15, 15), np.uint8))
    return (alpha * keep).astype(np.uint8), [(lab == i) for i in L]


def saksi_olcu(a):
    """Alfa kesiminde saksı: alttaki %12'lik bantta yatay ağırlık merkezi ve genişlik."""
    ys, xs = np.where(a > 128); y1 = ys.max(); y0 = ys.min(); band = a[max(y0, y1 - int((y1 - y0) * 0.12)):y1 + 1] > 128
    cols = np.where(band.any(0))[0]
    w = band.sum(0).astype(np.float32); cx = float((w * np.arange(len(w))).sum() / max(w.sum(), 1))
    return cx, cols.min(), cols.max()


def golge(T, cx, by, gw):
    sh = Image.new("L", (N, N), 0); gw = float(gw); cx = float(cx); h = max(10, int(gw * 0.11))
    from PIL import ImageDraw
    ImageDraw.Draw(sh).ellipse((cx - gw / 2, by - h / 2, cx + gw / 2, by + h / 2), fill=255)
    sh = sh.filter(ImageFilter.GaussianBlur(float(max(6.0, gw * 0.05)))).point(lambda v: int(v * 0.20))
    T.paste((0, 0, 0), (0, 0), sh)


def studyo(im, c, S):
    from rembg import remove
    from pymatting import estimate_foreground_ml
    mask = np.array(remove(im, session=S, only_mask=True, post_process_mask=False))
    if c.get('alt_kes'): mask[int(c['alt_kes'] * mask.shape[0]):] = 0
    if c.get('renk_sil'):
        x0, y0, x1, y1 = c['renk_sil']; H, W = mask.shape
        hsv = cv2.cvtColor(np.array(im), cv2.COLOR_RGB2HSV)
        m = (hsv[:, :, 0] >= 3) & (hsv[:, :, 0] <= 22) & (hsv[:, :, 1] > 190) & (hsv[:, :, 2] > 190)
        r = np.zeros_like(m); r[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)] = True
        mask[cv2.dilate((m & r).astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool)] = 0
    mask[mask < 8] = 0
    mask, parca = bilesenler(mask, c.get('minpay', 0.5))
    rgb = ton(np.array(im), mask, c.get('wb', 0.7))
    fg = estimate_foreground_ml(rgb / 255.0, mask / 255.0)            # kenar rengi arındırma (arka plan tonu yaprak kenarında kalmaz)
    rgb = bitir(np.clip(fg * 255, 0, 255).astype(np.uint8), c.get('nr', 3))
    rgba = np.dstack([rgb, mask]).astype(np.uint8)
    T = Image.new('RGB', (N, N), (255, 255, 255)); taban = int(N * 0.93)
    if c.get('dizi') and len(parca) > 1:
        # birden çok saksı: saksı merkezleri eşit aralıkla (en geniş saksının 1,3 katı) aynı taban çizgisine dizilir; yapraklar hafif örtüşebilir
        P = []
        for p in sorted(parca, key=lambda p: np.where(p)[1].mean()):
            a = (mask * cv2.dilate(p.astype(np.uint8), np.ones((15, 15), np.uint8))).astype(np.uint8)
            ys, xs = np.where(a > 20); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
            P.append((np.dstack([rgb, a])[y0:y1, x0:x1], saksi_olcu(a[y0:y1, x0:x1])))
        d = max(s_[2] - s_[1] for _, s_ in P) * c.get('aralik', 1.3); n = len(P)
        X = [(i - (n - 1) / 2) * d for i in range(n)]                     # saksı merkezleri (kaynak ölçeğinde, 0 = orta)
        sol = min(X[i] - P[i][1][0] for i in range(n)); sag = max(X[i] - P[i][1][0] + P[i][0].shape[1] for i in range(n))
        H = max(a.shape[0] for a, _ in P); W = sag - sol
        s = min(N * 0.85 / H, N * 0.85 / W, N * 0.46 / max(-sol, 1), N * 0.46 / max(sag, 1))
        for i, (a, (cx, p0, p1)) in enumerate(P):
            golge(T, N / 2 + X[i] * s, taban, (p1 - p0) * s * 1.05)
        for i, (a, (cx, p0, p1)) in enumerate(P):
            t = Image.fromarray(a.astype(np.uint8), 'RGBA'); t = t.resize((max(1, int(t.width * s)), max(1, int(t.height * s))), Image.LANCZOS)
            T.paste(t, (int(N / 2 + (X[i] - cx) * s), taban - t.height), t)
        return T
    ys, xs = np.where(mask > 20); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    a = rgba[y0:y1, x0:x1]; cx, p0, p1 = saksi_olcu(a[:, :, 3]); h, w = a.shape[:2]
    # ölçek: yükseklik ya da genişliğin %85'i; saksı merkezde olunca taşmasın (kenarlarda en az %4 boşluk)
    s = min(N * 0.85 / h, N * 0.85 / w, (N * 0.46) / max(cx, 1), (N * 0.46) / max(w - cx, 1))
    t = Image.fromarray(a, 'RGBA').resize((max(1, int(w * s)), max(1, int(h * s))), Image.LANCZOS)
    px = int(N / 2 - cx * s)
    golge(T, N / 2, taban, (p1 - p0) * s * 1.05)
    T.paste(t, (px, taban - t.height), t)
    return T


def yasam(im, c):
    rgb = bitir(ton(np.array(im), None, c.get('wb', 0.9), 1.04, 1.04), c.get('nr', 4))
    return Image.fromarray(rgb).resize((N, N), Image.LANCZOS)


def hazirla(path, c, onbellek):
    im = Image.open(path).convert('RGB')
    # kaynaktaki beyaz/tek renk şeritler (yatay görselin dikey tuvale konmuş hâli) kırpılır
    g = np.array(im.convert('L')).astype(np.float32); sat = (g.std(1) > 4) | (g.mean(1) < 240); sut = (g.std(0) > 4) | (g.mean(0) < 240)
    if sat.any() and sut.any():
        r = np.where(sat)[0]; k = np.where(sut)[0]; im = im.crop((int(k[0]), int(r[0]), int(k[-1]) + 1, int(r[-1]) + 1))
    if max(im.size) > 1400: f = 1400 / max(im.size); im = im.resize((round(im.width * f), round(im.height * f)), Image.LANCZOS)
    if c.get('don'): im = im.rotate(c['don'], resample=Image.BICUBIC, expand=False, fillcolor=(255, 255, 255))
    if c.get('kirp'):
        W, H = im.size; x0, y0, x1, y1 = c['kirp']; im = im.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
    if c.get('tur') == 'yasam':
        # kare: [x, y, boy] — x ve y kalan boşluğun oranı (0 sol/üst, 1 sağ/alt; varsayılan 0,5 ve 0,6), boy kısa kenarın oranı
        W, H = im.size; x0, y0, sz = (list(c.get('kare') or []) + [None] * 3)[:3]
        sz = int((sz or 1) * min(W, H)); x0 = int((W - sz) * (0.5 if x0 is None else x0)); y0 = int((H - sz) * (0.6 if y0 is None else y0))
        im = im.crop((x0, y0, x0 + sz, y0 + sz))
    if max(im.size) < 600 and os.path.exists(SR_MODEL):
        k = os.path.join(onbellek, '%s-%s.png' % (os.path.basename(path), hashlib.sha1(json.dumps(c, sort_keys=True).encode()).hexdigest()[:10]))
        if os.path.exists(k): im = Image.open(k).convert('RGB')
        else: im = sr2(im); im.save(k)
    return im


if __name__ == '__main__':
    CFG = json.load(open(sys.argv[1])); SRC, OUT = sys.argv[2], sys.argv[3]; only = sys.argv[4:]
    os.makedirs(OUT, exist_ok=True); onb = os.path.join(OUT, '.sr'); os.makedirs(onb, exist_ok=True)
    S = None
    for ad, c in CFG.items():
        if (only and ad not in only) or c.get('at'): continue
        im = hazirla(os.path.join(SRC, c['dosya']), c, onb)
        if c.get('tur') == 'yasam': T = yasam(im, c)
        else:
            if S is None:
                from rembg import new_session; S = new_session('birefnet-general')
            T = studyo(im, c, S)
        T.save(os.path.join(OUT, ad + '.webp'), 'WEBP', quality=90, method=6); print('ok', ad, im.size, flush=True)
