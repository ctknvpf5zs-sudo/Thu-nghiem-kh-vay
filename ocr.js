// OCR trên máy (tùy chọn). Bật khi thư mục có tesseract.min.js, worker.min.js và tesseract-core*.wasm.js (xem README).
// CHƯA ĐƯỢC KIỂM THỬ với thư viện thật.
let worker;
export async function available() {
  try { return (await fetch("tesseract.min.js", { method: "HEAD" })).ok; } catch { return false; }
}
export async function read(image) {
  if (!worker) {
    if (!window.Tesseract) await new Promise((ok, no) => {
      const s = document.createElement("script"); s.src = "tesseract.min.js"; s.onload = ok; s.onerror = no; document.head.append(s); });
    const base = new URL("./", location.href).href;
    worker = await window.Tesseract.createWorker("vie", 1, { workerPath: base + "worker.min.js", corePath: base,
      langPath: base, gzip: false, workerBlobURL: false, cacheMethod: "none" });
  }
  return (await worker.recognize(image)).data.text;
}
