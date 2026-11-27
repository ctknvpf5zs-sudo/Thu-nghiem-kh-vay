// Bản nháp mã hóa AES-GCM trong IndexedDB. Chỉ hoạt động khi người dùng đặt mật khẩu phiên.
const MAX_AGE = 24 * 3600 * 1000;
let key, salt, queue = Promise.resolve();

const db = () => new Promise((ok, no) => {
  const r = indexedDB.open("khut2", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("s");
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function tx(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction("s", mode), req = fn(t.objectStore("s"));
    t.oncomplete = () => { d.close(); ok(req?.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); };
  });
}
async function derive(pass, s) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt: s, iterations: 600000, hash: "SHA-256" }, base,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export async function setPass(pass) { salt = crypto.getRandomValues(new Uint8Array(16)); key = await derive(pass, salt); }
export const enabled = () => !!key;

// Đóng gói: [độ dài JSON][JSON hồ sơ + kích thước blob][các blob]
async function pack(c) {
  const blobs = [], meta = { ...c, pages: c.pages.map(p => {
    const m = { ...p, parts: {} };
    for (const k of ["orig", "jpg", "thumb", "pdf"]) { if (p[k]) { m.parts[k] = [p[k].size, p[k].type]; blobs.push(p[k]); } delete m[k]; }
    delete m.url; return m;
  }) };
  const j = new TextEncoder().encode(JSON.stringify(meta));
  return new Blob([new Uint32Array([j.length]), j, ...blobs]).arrayBuffer();
}
function unpack(buf) {
  const n = new Uint32Array(buf.slice(0, 4))[0], c = JSON.parse(new TextDecoder().decode(buf.slice(4, 4 + n)));
  let at = 4 + n;
  for (const p of c.pages) {
    for (const [k, [size, type]] of Object.entries(p.parts)) { p[k] = new Blob([buf.slice(at, at + size)], { type }); at += size; }
    delete p.parts;
  }
  return c;
}
export function save(c) {
  if (!key) return queue;
  const k = key, s = salt;
  queue = queue.catch(() => {}).then(async () => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, await pack(c));
    if (key === k) await tx("readwrite", st => st.put({ salt: s, iv, data, at: Date.now() }, "draft"));
  });
  return queue;
}
export async function hasDraft() {
  const r = await tx("readonly", s => s.get("draft"));
  if (r && Date.now() - r.at > MAX_AGE) { await wipe(); return false; }
  return !!r;
}
export async function open(pass) {
  const r = await tx("readonly", s => s.get("draft")), k = await derive(pass, r.salt);
  const c = unpack(await crypto.subtle.decrypt({ name: "AES-GCM", iv: r.iv }, k, r.data));   // sai mật khẩu -> ném lỗi
  key = k; salt = r.salt; return c;
}
export async function wipe() { key = null; await queue.catch(() => {}); await tx("readwrite", s => s.delete("draft")); }
