import { LOANS, GROUPS, treeFor, checklist, FILTERS, reportText, classify, pageNumber, planFiles, safeName } from "./rules.js";
import * as scan from "./scan.js";
import * as store from "./store.js";
import * as ocr from "./ocr.js";

const $ = s => document.querySelector(s);
const IDLE_MS = 10 * 60 * 1000;
let C = null, tab = "info", filter = "all", target = null, mode = "color", naming = "doc", hasOcr = false, busy = false, hasDraft = false, zipFile = null;
const selected = new Set();

function h(tag, attrs = {}, ...kids) {       // không dùng innerHTML: tên khách/file không thể chèn mã
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs))
    if (k.startsWith("on")) e[k] = v; else if (k === "value" || k === "checked") e[k] = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
  e.append(...kids.flat().filter(x => x != null && x !== false));
  return e;
}
const btn = (text, onclick, cls = "") => h("button", { type: "button", class: cls, onclick }, text);
function toast(t, ms = 3500) { $("#toast").textContent = t; clearTimeout(toast.t); if (ms) toast.t = setTimeout(() => $("#toast").textContent = "", ms); }
const url = p => p.url || (p.url = URL.createObjectURL(p.thumb));
const known = () => new Set(C.tree.map(t => t.id));

function changed() { zipFile = null; if (C) store.save(C).catch(() => toast("Không lưu được nháp (máy hết dung lượng?)")); render(); }

// ---------- Nhập file ----------
let pdfjs;
async function loadPdfjs() {
  if (!pdfjs) { pdfjs = await import("./pdf.min.mjs"); pdfjs.GlobalWorkerOptions.workerSrc = "pdf.worker.min.mjs"; }
  return pdfjs;
}
const uid = () => crypto.randomUUID();

async function makePage(source, data, item, text = "") {
  const guess = item || (text ? classify(text, C.tree) : null);
  return { id: uid(), source, item: guess, confirmed: !!item, turn: 0, no: text ? pageNumber(text) : null, ...data };
}
async function fromImage(blob, name, item) {
  const original = await scan.toBlob(await scan.load(blob), 0.9);   // bỏ EXIF (vị trí GPS...)
  const r = await scan.process(original, { mode });
  let text = "";
  if (hasOcr && !item) try { text = await ocr.read(r.canvas); } catch { hasOcr = false; toast("OCR lỗi, hãy gán loại bằng tay"); }
  return makePage(name, { orig: original, jpg: r.jpg, thumb: r.thumb, quad: r.quad, mode }, item, text);
}
async function fromPdf(file, item) {
  const lib = await loadPdfjs(), bytes = new Uint8Array(await file.arrayBuffer());
  const task = lib.getDocument({ data: bytes.slice(), wasmUrl: new URL("./", location.href).href, isEvalSupported: false });
  const doc = await task.promise, pages = [];
  try {
    if (doc.numPages > 100) throw new Error("PDF quá 100 trang");
    const src = await PDFLib.PDFDocument.load(bytes);          // PDF có mật khẩu sẽ báo lỗi
    for (let n = 1; n <= doc.numPages; n++) {
      toast(`${file.name}: trang ${n}/${doc.numPages}`, 0);
      const page = await doc.getPage(n), base = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: Math.min(2.5, 2000 / Math.max(base.width, base.height)) });
      const cv = h("canvas"); cv.width = vp.width; cv.height = vp.height;
      await page.render({ canvas: cv, canvasContext: cv.getContext("2d"), viewport: vp }).promise;
      const text = (await page.getTextContent()).items.map(i => i.str + (i.hasEOL ? "\n" : " ")).join("");
      const png = await scan.toBlob(cv, 0.9);
      if (text.trim().length > 40) {                          // PDF số: giữ nguyên trang gốc
        const one = await PDFLib.PDFDocument.create(); const [p] = await one.copyPages(src, [n - 1]); one.addPage(p);
        const thumbCanvas = await scan.load(png, 360);
        pages.push(await makePage(`${file.name} tr.${n}`, { pdf: new Blob([await one.save()], { type: "application/pdf" }), thumb: await scan.toBlob(thumbCanvas, 0.7) }, item, text));
      } else pages.push(await fromImage(png, `${file.name} tr.${n}`, item));
    }
  } finally { await task.destroy(); }
  return pages;
}

async function addFiles(files, item) {
  if (busy) return toast("Đang xử lý, vui lòng chờ");
  busy = true;
  const errors = [], added = [], owner = C; let i = 0;
  for (const f of files) {
    toast(`Đang xử lý ${++i}/${files.length}…`, 0);
    await new Promise(r => setTimeout(r, 30));                // cho giao diện cập nhật
    try {
      if (f.size > 40 * 2 ** 20) throw new Error("file quá 40 MB");
      if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) added.push(...await fromPdf(f, item));
      else added.push(await fromImage(f, f.name || `Ảnh chụp ${i}`, item));
    } catch (e) { errors.push(`${f.name}: ${e.message || "không đọc được"}`); }
  }
  busy = false;
  if (C !== owner) return;                                    // hồ sơ đã bị đóng trong lúc xử lý
  C.pages.push(...added);
  // Sắp theo số trang đọc được, chỉ khi cả nhóm có số khác nhau
  for (const id of new Set(added.map(p => p.item))) {
    const group = C.pages.filter(p => p.item === id), nums = group.map(p => p.no);
    if (id && nums.every(Boolean) && new Set(nums).size === nums.length) reorder(group.sort((a, b) => a.no - b.no));
  }
  toast(errors.length ? "Có lỗi:\n" + errors.join("\n") : `Đã thêm ${added.length} trang`, errors.length ? 8000 : 2500);
  changed();
}
function reorder(sorted) {          // đặt lại thứ tự các trang cùng nhóm, giữ nguyên vị trí nhóm
  const set = new Set(sorted); let k = 0;
  C.pages = C.pages.map(p => set.has(p) ? sorted[k++] : p);
}

// ---------- Camera chụp liên tiếp (ảnh không vào thư viện máy) ----------
let stream = null;
function closeOverlay() { stream?.getTracks().forEach(t => t.stop()); stream = null; $("#overlay").hidden = true; $("#overlay").replaceChildren(); }
async function camera(item) {
  target = item;
  if (busy) return toast("Đang xử lý, vui lòng chờ");
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 2560 }, height: { ideal: 1920 } } });
  } catch { toast("Không mở được camera trong ứng dụng. Dùng camera hệ thống: kiểm tra và xóa ảnh trong thư viện sau khi chụp.", 6000); return $("#snap").click(); }
  const video = h("video", { autoplay: true, playsinline: true, muted: true }), shots = [];
  video.srcObject = stream;
  const done = btn("Xong (0)", () => { closeOverlay(); if (shots.length) addFiles(shots, item); });
  const shoot = btn("● Chụp", async () => {
    if (!video.videoWidth) return;
    const cv = h("canvas"); cv.width = video.videoWidth; cv.height = video.videoHeight; cv.getContext("2d").drawImage(video, 0, 0);
    shots.push(new File([await scan.toBlob(cv, 0.92)], `Chụp ${new Date().toLocaleTimeString("vi-VN")} #${shots.length + 1}`, { type: "image/jpeg" }));
    done.textContent = `Xong (${shots.length})`; navigator.vibrate?.(40);
  });
  $("#overlay").replaceChildren(video, h("div", { class: "bar" }, btn("Hủy", closeOverlay, "ghost"), shoot, done));
  $("#overlay").hidden = false;
}

// ---------- Chỉnh 4 góc ----------
function cropEditor(p) {
  const quad = (p.quad || scan.FULL).map(q => [...q]), src = URL.createObjectURL(p.orig);
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), poly = document.createElementNS(ns, "polygon");
  svg.setAttribute("viewBox", "0 0 1 1"); svg.setAttribute("preserveAspectRatio", "none");
  for (const [k, v] of [["fill", "none"], ["stroke", "#3fe0d0"], ["stroke-width", "2"], ["vector-effect", "non-scaling-stroke"]]) poly.setAttribute(k, v);
  svg.append(poly);
  const box = h("div", { class: "cropbox" }, h("img", { src, alt: "" }), svg);
  const dots = quad.map((_, i) => {
    const d = h("div", { class: "dot" });
    d.onpointerdown = e => d.setPointerCapture(e.pointerId);
    d.onpointermove = e => { if (!d.hasPointerCapture(e.pointerId)) return; const r = box.getBoundingClientRect();
      quad[i] = [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; draw(); };
    box.append(d); return d;
  });
  // vị trí đặt qua CSSOM (được CSP cho phép)
  const draw = () => { poly.setAttribute("points", quad.map(q => q.join(",")).join(" ")); dots.forEach((d, i) => { d.style.left = quad[i][0] * 100 + "%"; d.style.top = quad[i][1] * 100 + "%"; }); };
  draw();
  const close = () => { URL.revokeObjectURL(src); closeOverlay(); };
  const apply = async q => { close(); await reprocess(p, { quad: q }); };
  $("#overlay").replaceChildren(h("div", { class: "cropwrap" }, box),
    h("div", { class: "bar" }, btn("Hủy", close, "ghost"), btn("Không cắt", () => apply(null), "ghost"), btn("Cắt theo 4 góc", () => apply(quad))));
  $("#overlay").hidden = false;
}
async function reprocess(p, opts) {
  toast("Đang xử lý lại…", 0);
  Object.assign(p, { quad: p.quad, ...opts });
  const r = await scan.process(p.orig, { quad: p.quad ?? null, mode: p.mode, turn: p.turn });
  if (p.url) URL.revokeObjectURL(p.url);
  Object.assign(p, { jpg: r.jpg, thumb: r.thumb, url: null });
  toast("Đã xong", 1200); changed();
}
async function turn(p) {
  p.turn = (p.turn + 90) % 360;
  if (p.orig) return reprocess(p, {});
  const doc = await PDFLib.PDFDocument.load(await p.pdf.arrayBuffer()), page = doc.getPage(0);
  page.setRotation(PDFLib.degrees((page.getRotation().angle + 90) % 360));
  p.pdf = new Blob([await doc.save()], { type: "application/pdf" });
  const bm = await createImageBitmap(p.thumb); const cv = h("canvas"); cv.width = bm.width; cv.height = bm.height; cv.getContext("2d").drawImage(bm, 0, 0);
  if (p.url) URL.revokeObjectURL(p.url);
  p.thumb = await scan.toBlob(scan.rotate(cv, 90), 0.7); p.url = null; changed();
}

// ---------- Xuất ZIP ----------
async function buildZip() {
  const { zipName, prefix, plan } = planFiles(C, naming), zip = new JSZip();
  for (const file of plan) {
    toast("Đang tạo " + file.name, 0);
    const out = await PDFLib.PDFDocument.create();
    for (const p of file.pages) {
      if (p.pdf) { const s = await PDFLib.PDFDocument.load(await p.pdf.arrayBuffer()); const [pg] = await out.copyPages(s, [0]); out.addPage(pg); continue; }
      const img = await out.embedJpg(await p.jpg.arrayBuffer());
      const A4 = img.width > img.height ? [841.89, 595.28] : [595.28, 841.89];
      const ratio = Math.max(img.width, img.height) / Math.min(img.width, img.height);
      const size = ratio > 1.3 && ratio < 1.5 ? A4 : [img.width * 0.36, img.height * 0.36];
      const k = Math.min(size[0] / img.width, size[1] / img.height), w = img.width * k, ht = img.height * k;
      out.addPage(size).drawImage(img, { x: (size[0] - w) / 2, y: (size[1] - ht) / 2, width: w, height: ht });
    }
    zip.file(file.name, await out.save());
  }
  zip.file(`${prefix}_Checklist.txt`, "\ufeff" + reportText(C));
  return new File([await zip.generateAsync({ type: "blob", compression: "DEFLATE" })], zipName, { type: "application/zip" });
}
async function prepareZip() {
  if (!C.pages.length) return toast("Chưa có trang nào");
  if (busy) return toast("Đang xử lý, vui lòng chờ");
  const cl = checklist(C), n = cl.pending + cl.unassigned;
  if (n && !confirm(`${n} trang chưa xác nhận sẽ vào file _CanKiemTra.pdf. Tiếp tục?`)) return;
  busy = true;
  try { zipFile = await buildZip(); toast("ZIP đã sẵn sàng: bấm Chia sẻ hoặc Tải về"); }
  catch (e) { toast("Không tạo được ZIP: " + e.message, 8000); }
  busy = false; render();
}
function download(file) {
  const a = h("a", { href: URL.createObjectURL(file), download: file.name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function share(data, fallback) {
  if (navigator.canShare?.(data)) try { await navigator.share(data); return; } catch (e) { if (e.name === "AbortError") return; }
  fallback();
}

// ---------- Đóng hồ sơ ----------
async function wipe(message) {
  closeOverlay(); C?.pages.forEach(p => p.url && URL.revokeObjectURL(p.url));
  C = null; zipFile = null; selected.clear(); tab = "info"; hasDraft = false;
  await store.wipe().catch(() => {});
  render(); toast(message || "Đã xóa dữ liệu khách hàng trong ứng dụng");
}

// ---------- Màn hình ----------
function loanSelect(value, onchange) {
  return h("select", { name: "loan", required: true, onchange }, [["1", "1. Vay Thấu Chi"], ["2", "2. Vay Món"]].map(([n, label]) =>
    h("optgroup", { label }, Object.entries(LOANS).filter(([k]) => k[0] === n).map(([k, v]) => h("option", { value: k, selected: k === value }, `${k} ${v}`)))));
}

function infoView() {
  const name = h("input", { type: "text", name: "name", maxlength: 80, value: C?.name || "", autocomplete: "off" });
  const cif = h("input", { type: "text", name: "cif", inputmode: "numeric", maxlength: 20, value: C?.cif || "", autocomplete: "off" });
  const loan = loanSelect(C?.loan || "1.1");
  const pass = h("input", { type: "password", autocomplete: "new-password", placeholder: "Để trống = không lưu gì vào máy" });
  const submit = async () => {
    const n = name.value.trim().replace(/\s+/g, " "), id = cif.value.trim();
    if (n.length < 2) return toast("Nhập họ và tên khách hàng");
    if (!/^\d{4,20}$/.test(id)) return toast("Số CIF gồm 4–20 chữ số");
    if (!C) {
      if (pass.value && pass.value.length < 8) return toast("Mật khẩu phiên cần ít nhất 8 ký tự");
      if (hasDraft && !confirm("Lập hồ sơ mới sẽ xóa bản nháp cũ. Tiếp tục?")) return;
      await store.wipe(); hasDraft = false;
      if (pass.value) await store.setPass(pass.value);
      C = { name: n, cif: id, loan: loan.value, tree: treeFor(loan.value), pages: [] }; tab = "scan";
    } else {
      if (loan.value !== C.loan) {
        if (!confirm("Đổi loại vay sẽ nạp lại cây hồ sơ mặc định. Tiếp tục?")) return;
        C.tree = treeFor(loan.value); C.loan = loan.value;
      }
      C.name = n; C.cif = id; tab = "tree";
    }
    changed();
  };
  const old = h("input", { type: "password", placeholder: "Mật khẩu phiên", autocomplete: "off" });
  return [!C && hasDraft && h("div", { class: "card" }, h("div", { class: "name" }, "Có bản nháp đã mã hóa"), old,
      h("div", { class: "row" }, btn("Mở lại", async () => { try { C = await store.open(old.value); tab = "tree"; render(); } catch { toast("Sai mật khẩu"); } }, "grow"),
        btn("Xóa nháp", async () => { if (confirm("Xóa bản nháp?")) { await store.wipe(); hasDraft = false; render(); } }, "ghost"))),
    h("div", { class: "card" }, h("label", {}, "Họ và tên khách hàng", name), h("label", {}, "Số CIF", cif), h("label", {}, "Loại hình vay vốn", loan),
      !C && h("label", {}, "Mật khẩu phiên (lưu nháp mã hóa 24 giờ)", pass),
      h("div", { class: "row" }, btn(C ? "Cập nhật" : "Bắt đầu", submit, "grow"))),
    C && h("div", { class: "row" }, btn("Đóng & xóa dữ liệu khách hàng", () => confirm("Xóa toàn bộ trang đã quét? Hãy chắc chắn đã xuất ZIP.") && wipe(), "ghost grow"))];
}

function options(value) {
  return [h("option", { value: "" }, "— Chọn loại giấy tờ —"), ...C.tree.map(t => h("option", { value: t.id, selected: t.id === value }, `${t.group}. ${t.name}`))];
}
function assign(pages, item) { for (const p of pages) { p.item = item || null; p.confirmed = !!item; } }

function pageRow(p, bucket) {
  const row = h("div", { class: "pg" + (p.confirmed && known().has(p.item) ? "" : " wait") });
  row.page = p;
  const move = d => { const i = bucket.indexOf(p), j = i + d; if (j < 0 || j >= bucket.length) return;
    const s = [...bucket]; [s[i], s[j]] = [s[j], s[i]]; reorder(s); changed(); };
  // kéo thả bằng tay cầm ☰
  const handle = h("div", { class: "handle", "aria-label": "Kéo để đổi thứ tự" }, "☰");
  handle.onpointerdown = e => { e.preventDefault(); handle.setPointerCapture(e.pointerId); row.classList.add("drag"); };
  handle.onpointerup = e => {
    row.classList.remove("drag");
    const over = [...row.parentElement.querySelectorAll(".pg")].find(r => { const b = r.getBoundingClientRect(); return e.clientY >= b.top && e.clientY <= b.bottom; });
    if (!over || over === row) return;
    const s = bucket.filter(x => x !== p); s.splice(bucket.indexOf(over.page), 0, p); reorder(s); changed();
  };
  handle.onpointercancel = () => row.classList.remove("drag");
  row.append(h("div", {}, h("input", { type: "checkbox", checked: selected.has(p.id), "aria-label": "Chọn trang",
      onchange: e => { e.target.checked ? selected.add(p.id) : selected.delete(p.id); render(); } })),
    h("img", { src: url(p), alt: p.source }),
    h("div", { class: "body" }, h("div", { class: "src" }, `${bucket.indexOf(p) + 1}. ${p.source}`),
      h("select", { "aria-label": "Loại giấy tờ", onchange: e => { assign([p], e.target.value); changed(); } }, options(p.item)),
      h("div", { class: "row" },
        !p.confirmed && known().has(p.item) && btn("✓ Đúng", () => { p.confirmed = true; changed(); }),
        btn("▲", () => move(-1), "ghost"), btn("▼", () => move(1), "ghost"), btn("⟳", () => turn(p), "ghost"),
        p.orig && btn("✂", () => cropEditor(p), "ghost"),
        btn("✕", () => { if (!confirm("Xóa trang này?")) return; if (p.url) URL.revokeObjectURL(p.url); C.pages = C.pages.filter(x => x !== p); selected.delete(p.id); changed(); }, "ghost"))),
    handle);
  return row;
}

function scanView() {
  const ids = known();
  const buckets = [["Chưa phân loại / ngoài danh mục", C.pages.filter(p => !ids.has(p.item))], ...C.tree.map(t => [t.name, C.pages.filter(p => p.item === t.id)])];
  const sel = C.pages.filter(p => selected.has(p.id));
  return [!hasOcr && h("div", { class: "box info" }, "Chưa cài OCR: ảnh chụp/ảnh thư viện cần gán loại bằng tay (tích nhiều trang rồi gán một lần). PDF có sẵn chữ vẫn được gợi ý."),
    h("div", { class: "row" },
      h("select", { class: "grow", "aria-label": "Chế độ scan", onchange: e => mode = e.target.value },
        [["color", "Scan màu (giữ dấu đỏ)"], ["gray", "Xám"], ["bw", "Đen trắng"]].map(([v, t]) => h("option", { value: v, selected: v === mode }, t))),
      C.pages.length > 0 && btn(sel.length === C.pages.length ? "Bỏ chọn" : "Chọn tất cả", () => { if (sel.length === C.pages.length) selected.clear(); else C.pages.forEach(p => selected.add(p.id)); render(); }, "ghost")),
    sel.length > 0 && h("div", { class: "card" }, h("div", { class: "name" }, `Gán ${sel.length} trang đã chọn vào:`),
      h("select", { onchange: e => { if (!e.target.value) return; assign(sel, e.target.value); selected.clear(); changed(); } }, options(""))),
    !C.pages.length && h("div", { class: "card" }, "Chụp liên tiếp hoặc chọn nhiều ảnh/PDF bằng hai nút phía dưới."),
    buckets.filter(([, pages]) => pages.length).map(([title, pages]) => h("section", {}, h("h2", {}, `${title} (${pages.length})`), pages.map(p => pageRow(p, pages))))];
}

function statusTag(r) { return h("span", { class: "tag " + (r.ok ? "ok" : r.alert ? "no" : "opt") }, r.ok ? `Đủ · ${r.pages} trang` : "Thiếu"); }
const EMPTY = "Loại vay này không áp dụng hồ sơ mặc định ở nhóm này. Thêm thủ công nếu phát sinh.";

function treeView() {
  const cl = checklist(C);
  return Object.entries(GROUPS).map(([g, gname]) => {
    const rows = cl.rows.filter(r => r.group === g);
    return h("section", {}, h("h2", {}, `${g}. ${gname}`), cl.notes[g] && h("div", { class: "small" }, cl.notes[g]),
      !rows.length && h("div", { class: "box info" }, EMPTY),
      rows.map(r => h("div", { class: "card item" }, h("div", { class: "name" }, r.name),
        h("div", { class: "row" }, statusTag(r), h("span", { class: "grow small" }, r.note),
          h("button", { type: "button", class: "switch" + (r.required ? "" : " ghost"), role: "switch", "aria-checked": String(r.required),
            onclick: () => { const t = C.tree.find(t => t.id === r.id); t.required = !t.required; changed(); } }, r.required ? "● Bắt buộc" : "○ Không bắt buộc")),
        h("div", { class: "row" }, btn("📷 Chụp", () => camera(r.id), "grow"), btn("Chọn file", () => { target = r.id; $("#pick").click(); }, "ghost grow")))),
      btn("+ Thêm đầu mục", () => { const n = prompt("Tên đầu mục mới")?.trim(); if (!n) return;
        C.tree.push({ id: "x" + uid().slice(0, 8), group: g, name: n.slice(0, 100), code: safeName(n), keys: [], required: false }); changed(); }, "ghost"));
  });
}

function checkView() {
  const cl = checklist(C), miss = cl.missing;
  return [h("div", { class: "card" }, h("div", { class: "name" }, `${C.name} · CIF ${C.cif}`), h("div", {}, `${C.loan} ${LOANS[C.loan]}`)),
    h("div", { class: "box" + (miss.length ? "" : " good") }, h("b", {}, miss.length ? `⚠ Còn thiếu ${miss.length} yêu cầu bắt buộc` : "✓ Đã đủ yêu cầu bắt buộc"), miss.map(m => h("div", {}, m))),
    (cl.pending + cl.unassigned > 0) && h("div", { class: "box info" }, `${cl.pending} trang chờ xác nhận · ${cl.unassigned} trang chưa phân loại`),
    h("div", { class: "row chips" }, [["all", "Tất cả"], ["missing", "Mục thiếu"], ["required", "Bắt buộc thiếu"]].map(([k, t]) => btn(t, () => { filter = k; render(); }, filter === k ? "" : "ghost"))),
    Object.entries(GROUPS).map(([g, gname]) => {
      const all = cl.rows.filter(r => r.group === g), rows = all.filter(FILTERS[filter]);
      return h("section", {}, h("h2", {}, `${g}. ${gname}`), cl.notes[g] && h("div", { class: "small" }, cl.notes[g]),
        !rows.length && h("div", { class: "small" }, all.length ? "Không có mục nào theo bộ lọc" : EMPTY),
        rows.map(r => h("div", { class: "card" }, h("div", { class: "name" }, r.name), h("div", { class: "row" }, statusTag(r),
          h("span", { class: "grow small" }, `${r.required ? "Bắt buộc" : "Không bắt buộc"} · ${r.files} file`)), r.note && h("div", { class: "small" }, r.note))));
    }),
    h("h2", {}, "Xuất bộ hồ sơ ZIP"),
    h("select", { "aria-label": "Quy ước tên file", onchange: e => { naming = e.target.value; zipFile = null; render(); } },
      [["doc", "TenGiayTo.pdf"], ["full", "CIF_TenKH_TenGiayTo.pdf"]].map(([v, t]) => h("option", { value: v, selected: v === naming }, t))),
    h("div", { class: "row" }, btn("Tạo file ZIP", prepareZip, "grow")),
    zipFile && h("div", { class: "card" }, h("div", {}, `${zipFile.name} (${(zipFile.size / 2 ** 20).toFixed(1)} MB)`),
      h("div", { class: "row" }, btn("Chia sẻ", () => share({ files: [zipFile] }, () => { toast("Máy không chia sẻ trực tiếp được ZIP, đã tải về"); download(zipFile); }), "grow"),
        btn("Tải về", () => download(zipFile), "ghost grow")),
      h("div", { class: "small" }, "ZIP không có mật khẩu. Gửi qua kênh nội bộ được phép, sau đó xóa khỏi thư mục Tải xuống."))];
}

function render() {
  if (!C) tab = "info";
  $("#nav").hidden = !C;
  $("#who").textContent = C ? `${C.name} · CIF ${C.cif} · Loại ${C.loan}` : "Chuẩn hóa hồ sơ vay vốn";
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  $("#main").replaceChildren(...[({ info: infoView, scan: scanView, tree: treeView, check: checkView })[tab]()].flat(3).filter(Boolean));
  const actions = [];
  if (C && tab === "scan") actions.push(btn("📷 Chụp liên tiếp", () => camera(null)), btn("🖼 Chọn ảnh / PDF", () => { target = null; $("#pick").click(); }));
  if (C && tab === "check") actions.push(btn("Sao chép", () => navigator.clipboard.writeText(reportText(C, filter)).then(() => toast("Đã sao chép"), () => toast("Không sao chép được"))),
    btn("Gửi báo cáo", () => { const f = new File([reportText(C, filter)], `${C.cif}_Checklist.txt`, { type: "text/plain" }); share({ files: [f] }, () => download(f)); }));
  $("#actions").replaceChildren(...actions);
}

for (const id of ["#pick", "#snap"]) $(id).onchange = e => { const files = [...e.target.files]; e.target.value = ""; if (C && files.length) addFiles(files, target); };
document.querySelectorAll("#nav button").forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); scrollTo(0, 0); });

// Tự xóa khi bỏ máy lâu; che nội dung khi chuyển ứng dụng
let last = Date.now();
const expired = () => C && !busy && Date.now() - last > IDLE_MS;
async function lock() {
  if (store.enabled()) { await store.save(C).catch(() => {}); location.reload(); }   // giữ nháp mã hóa, phải nhập lại mật khẩu
  else wipe("Đã tự xóa dữ liệu sau 10 phút không thao tác");
}
addEventListener("pointerdown", e => { if (expired()) { e.stopPropagation(); lock(); } last = Date.now(); }, true);
setInterval(() => expired() && lock(), 30000);
document.addEventListener("visibilitychange", () => { $("#main").style.visibility = document.hidden ? "hidden" : ""; if (document.hidden) { if (stream) closeOverlay(); } else if (expired()) lock(); });
addEventListener("beforeunload", e => { if (C && !store.enabled()) e.preventDefault(); });

render();
store.hasDraft().then(v => { hasDraft = v; if (!C) render(); }).catch(() => {});
ocr.available().then(v => { hasOcr = v; if (C) render(); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
