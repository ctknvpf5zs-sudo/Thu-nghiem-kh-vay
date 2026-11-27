// Chỉ lưu đệm mã ứng dụng để chạy ngoại tuyến; không bao giờ lưu dữ liệu khách hàng. Đổi VERSION khi cập nhật.
const VERSION = "khut2-v1";
const CORE = ["./", "index.html", "style.css", "app.js", "rules.js", "scan.js", "store.js", "ocr.js", "manifest.webmanifest",
  "icon-192.png", "icon-512.png", "pdf-lib.min.js", "jszip.min.js", "pdf.min.mjs", "pdf.worker.min.mjs"];
const EXTRA = ["jbig2.wasm", "openjpeg.wasm", "qcms_bg.wasm", "vie.traineddata", "tesseract.min.js", "worker.min.js",
  "tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(async c => {
  await c.addAll(CORE);
  await Promise.allSettled(EXTRA.map(f => c.add(f)));
  await self.skipWaiting();
})));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("khut2-") && k !== VERSION).map(k => caches.delete(k)))).then(() => clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method === "POST" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request.url, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
