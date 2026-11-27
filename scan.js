// Xử lý ảnh kiểu máy scan, JavaScript thuần trên canvas.
const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const ctx = c => c.getContext("2d", { willReadFrequently: true });
export const FULL = [[0, 0], [1, 0], [1, 1], [0, 1]];   // góc theo tỷ lệ: TL, TR, BR, BL

export async function load(blob, max = 2000) {
  const bm = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const k = Math.min(1, max / Math.max(bm.width, bm.height));
  const c = canvas(Math.round(bm.width * k), Math.round(bm.height * k));
  ctx(c).drawImage(bm, 0, 0, c.width, c.height); bm.close();
  return c;
}
function gray(c) {
  const d = ctx(c).getImageData(0, 0, c.width, c.height).data, g = new Uint8Array(c.width * c.height);
  for (let i = 0; i < g.length; i++) g[i] = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
  return g;
}
function resize(c, max) {
  const k = max / Math.max(c.width, c.height), s = canvas(Math.max(1, Math.round(c.width * k)), Math.max(1, Math.round(c.height * k)));
  ctx(s).drawImage(c, 0, 0, s.width, s.height); return s;
}

// Tìm tờ giấy sáng trên nền tối hơn: ngưỡng Otsu + vùng liên thông lớn nhất
export function detect(c) {
  const s = resize(c, 400), g = gray(s), w = s.width, h = s.height, hist = new Array(256).fill(0);
  g.forEach(v => hist[v]++);
  let sum = hist.reduce((a, n, i) => a + n * i, 0), nb = 0, sb = 0, best = 0, th = 128;
  for (let t = 0; t < 256; t++) {
    nb += hist[t]; sb += t * hist[t]; const nf = g.length - nb;
    if (!nb || !nf) continue;
    const v = nb * nf * (sb / nb - (sum - sb) / nf) ** 2;
    if (v > best) { best = v; th = t; }
  }
  const seen = new Uint8Array(g.length); let top = null;
  for (let i = 0; i < g.length; i++) {
    if (seen[i] || g[i] <= th) continue;
    const stack = [i]; seen[i] = 1; let n = 0; const e = [[1e9, 0, 0], [-1e9, 0, 0], [-1e9, 0, 0], [1e9, 0, 0]];
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p / w) | 0; n++;
      if (x + y < e[0][0]) e[0] = [x + y, x, y];
      if (x - y > e[1][0]) e[1] = [x - y, x, y];
      if (x + y > e[2][0]) e[2] = [x + y, x, y];
      if (x - y < e[3][0]) e[3] = [x - y, x, y];
      for (const q of [x > 0 && p - 1, x < w - 1 && p + 1, y > 0 && p - w, y < h - 1 && p + w])
        if (q !== false && !seen[q] && g[q] > th) { seen[q] = 1; stack.push(q); }
    }
    if (!top || n > top.n) top = { n, e };
  }
  if (!top) return null;
  const q = top.e.map(([, x, y]) => [x, y]);
  const area = Math.abs(q.reduce((a, [x, y], i) => a + x * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * y, 0)) / 2;
  const frac = area / (w * h), fill = top.n / area;
  return frac > 0.2 && frac < 0.95 && fill > 0.75 && fill < 1.15 ? q.map(([x, y]) => [x / w, y / h]) : null;
}

// Nắn phối cảnh từ 4 góc
export function warp(c, quad) {
  const src = quad.map(([x, y]) => [x * (c.width - 1), y * (c.height - 1)]);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const W = Math.max(50, Math.round(Math.max(dist(src[0], src[1]), dist(src[3], src[2]))));
  const H = Math.max(50, Math.round(Math.max(dist(src[0], src[3]), dist(src[1], src[2]))));
  const dst = [[0, 0], [W - 1, 0], [W - 1, H - 1], [0, H - 1]], A = [];
  dst.forEach(([x, y], i) => { const [u, v] = src[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let col = 0; col < 8; col++) {            // khử Gauss
    let p = col; for (let r = col + 1; r < 8; r++) if (Math.abs(A[r][col]) > Math.abs(A[p][col])) p = r;
    [A[col], A[p]] = [A[p], A[col]];
    for (let r = 0; r < 8; r++) if (r !== col) { const f = A[r][col] / A[col][col]; for (let k = col; k < 9; k++) A[r][k] -= f * A[col][k]; }
  }
  const m = A.map((r, i) => r[8] / r[i]);
  const S = ctx(c).getImageData(0, 0, c.width, c.height).data, out = canvas(W, H), img = ctx(out).createImageData(W, H), D = img.data;
  const sw = c.width, sh = c.height;
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
    const z = m[6] * x + m[7] * y + 1;
    const u = Math.min(sw - 1.001, Math.max(0, (m[0] * x + m[1] * y + m[2]) / z));
    const v = Math.min(sh - 1.001, Math.max(0, (m[3] * x + m[4] * y + m[5]) / z));
    const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, i = (y0 * sw + x0) * 4;
    for (let k = 0; k < 3; k++)
      D[o + k] = (S[i + k] * (1 - fx) + S[i + 4 + k] * fx) * (1 - fy) + (S[i + sw * 4 + k] * (1 - fx) + S[i + sw * 4 + 4 + k] * fx) * fy;
    D[o + 3] = 255;
  }
  ctx(out).putImageData(img, 0, 0); return out;
}

export function rotate(c, deg) {
  const r = deg * Math.PI / 180, cos = Math.abs(Math.cos(r)), sin = Math.abs(Math.sin(r));
  const o = canvas(Math.round(c.width * cos + c.height * sin), Math.round(c.width * sin + c.height * cos)), x = ctx(o);
  x.fillStyle = "#fff"; x.fillRect(0, 0, o.width, o.height);
  x.translate(o.width / 2, o.height / 2); x.rotate(r); x.drawImage(c, -c.width / 2, -c.height / 2);
  return o;
}

// Góc nghiêng làm các dòng chữ tập trung nhất
export function skewAngle(c) {
  const s = resize(c, 600), g = gray(s), w = s.width, h = s.height, pts = [];
  for (let y = 8; y < h - 8; y++) for (let x = 8; x < w - 8; x++) {
    const i = y * w + x;
    if (g[i] < (g[i - 7] + g[i + 7] + g[i - 7 * w] + g[i + 7 * w]) / 4 - 30) pts.push(x - w / 2, y - h / 2);
  }
  if (pts.length < 400) return 0;
  const score = deg => {
    const r = deg * Math.PI / 180, sin = Math.sin(r), cos = Math.cos(r), bins = new Float64Array(h * 2);
    for (let i = 0; i < pts.length; i += 2) bins[Math.round(pts[i] * sin + pts[i + 1] * cos + h)]++;
    return bins.reduce((a, n) => a + n * n, 0);
  };
  let best = 0, top = score(0); const zero = top;
  for (let a = -8; a <= 8; a += 0.4) { const v = score(a); if (v > top) { top = v; best = a; } }
  return Math.abs(best) >= 0.4 && top > zero * 1.05 ? best : 0;
}

// Khử bóng (ước lượng nền theo ô), tăng tương phản, làm nét. Mặc định giữ màu để thấy dấu đỏ.
export function enhance(c, mode = "color") {
  const w = c.width, h = c.height, g = gray(c), cell = 32, gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
  const raw = new Float32Array(gw * gh);
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    const i = ((y / cell) | 0) * gw + ((x / cell) | 0); if (g[y * w + x] > raw[i]) raw[i] = g[y * w + x];
  }
  const bg = raw.map((_, i) => {                 // làm mượt nền, tránh quầng
    let s = 0, n = 0, x = i % gw, y = (i / gw) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < gw && b < gh) { s += raw[b * gw + a]; n++; } }
    return s / n;
  });
  const img = ctx(c).getImageData(0, 0, w, h), d = img.data, src = d.slice();
  for (let y = 0; y < h; y++) {
    const fy = Math.min(gh - 1, Math.max(0, y / cell - .5)), y0 = fy | 0, y1 = Math.min(gh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(gw - 1, Math.max(0, x / cell - .5)), x0 = fx | 0, x1 = Math.min(gw - 1, x0 + 1), tx = fx - x0;
      const b = (bg[y0 * gw + x0] * (1 - tx) + bg[y0 * gw + x1] * tx) * (1 - ty) + (bg[y1 * gw + x0] * (1 - tx) + bg[y1 * gw + x1] * tx) * ty;
      const gain = 248 / Math.max(b, 90), i = (y * w + x) * 4;
      const inner = x > 0 && y > 0 && x < w - 1 && y < h - 1;
      for (let k = 0; k < 3; k++) {
        let v = src[i + k];
        if (inner) v += 0.7 * (v - (src[i + k - 4] + src[i + k + 4] + src[i + k - w * 4] + src[i + k + w * 4]) / 4);
        d[i + k] = (v * gain - 128) * 1.12 + 124;
      }
      if (mode !== "color") {
        let v = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
        if (mode === "bw") v = v > 170 ? 255 : 0;
        d[i] = d[i + 1] = d[i + 2] = v;
      }
    }
  }
  ctx(c).putImageData(img, 0, 0); return c;
}

export const toBlob = (c, q = 0.82) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("Máy hết bộ nhớ khi xử lý ảnh")), "image/jpeg", q));

export async function process(blob, { quad, mode = "color", turn = 0 } = {}) {
  let c = await load(blob);
  const q = quad === undefined ? detect(c) : quad;
  if (q) c = warp(c, q);
  const a = skewAngle(c); if (a) c = rotate(c, a);
  if (turn) c = rotate(c, turn);
  enhance(c, mode);
  const out = await toBlob(c), t = resize(c, 360);
  return { jpg: out, thumb: await toBlob(t, 0.7), quad: q, canvas: c };
}
