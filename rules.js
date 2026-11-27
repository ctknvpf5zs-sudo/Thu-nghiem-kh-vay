// Ma trận hồ sơ, checklist, phân loại, đặt tên. Không phụ thuộc giao diện.
export const LOANS = {
  "1.1": "Vay Thấu Chi đảm bảo bằng Bất động sản", "1.2": "Vay Thấu chi cán bộ tín chấp",
  "2.1": "Vay món mua nhà thanh toán trực tiếp", "2.2": "Vay món mua nhà thanh toán ba bên",
  "2.3": "Vay món mua nhà dự án", "2.4": "Vay món tiêu dùng đảm bảo bằng bất động sản", "2.5": "Vay món xây sửa nhà",
};
export const GROUPS = { I: "Hồ sơ Pháp lý", II: "Hồ sơ Tài sản", III: "Hồ sơ Cấp tín dụng", IV: "Hồ sơ Thu nhập" };
const ALL = Object.keys(LOANS), TC = ["1.1", "1.2"], MON = ["2.1", "2.2", "2.3", "2.4", "2.5"], BDS = ["1.1", "2.1", "2.4", "2.5"], DA = ["2.3"];

// [id, nhóm, tên, tên file, áp dụng, bắt buộc, từ khóa tiêu đề]
const ROWS = [
  ["cccd", "I", "CCCD / Căn cước / VNeID", "CCCD", ALL, ALL, ["can cuoc", "vneid", "idvnm"]],
  ["dkkh", "I", "Đăng ký kết hôn", "DKKH", ALL, [], ["chung nhan ket hon", "trich luc ket hon"]],
  ["xnhn", "I", "Xác nhận tình trạng hôn nhân", "XNTTHN", ALL, [], ["tinh trang hon nhan"]],
  ["so_do", "II", "Sổ đỏ", "SoDo", BDS, BDS, ["quyen su dung dat"]],
  ["bc_tdg", "II", "Báo cáo thẩm định giá tài sản", "BCThamDinhGia", BDS, BDS, ["bao cao tham dinh gia", "chung thu tham dinh gia"]],
  ["bb_dg", "II", "Biên bản định giá", "BBDinhGia", BDS, BDS, ["bien ban dinh gia"]],
  ["bb_gn", "II", "Biên bản giao nhận tài sản", "BBGiaoNhanTS", BDS, BDS, ["bien ban giao nhan tai san"]],
  ["gdbd", "II", "Phiếu đăng ký giao dịch đảm bảo", "DangKyGDDB", BDS, BDS, ["dang ky bien phap bao dam", "giao dich dam bao", "giao dich bao dam", "dang ky the chap"]],
  ["nhap_kho", "II", "Phiếu nhập kho tài sản", "PhieuNhapKho", BDS, BDS, ["phieu nhap kho"]],
  ["quy_hoach", "II", "Xác nhận quy hoạch", "XNQuyHoach", BDS, [], ["thong tin quy hoach", "xac nhan quy hoach"]],
  ["hdmb", "II", "Hợp đồng mua bán", "HDMB", DA, DA, ["hop dong mua ban can ho", "hop dong mua ban nha"]],
  ["bc_cp", "II", "Báo cáo xác định chi phí", "BCXacDinhChiPhi", DA, DA, ["xac dinh chi phi"]],
  ["ba_ben", "II", "Hợp đồng quản lý tài sản ba bên", "HDBaBen", DA, DA, ["ba ben"]],
  ["bien_lai", "II", "Biên lai chuyển tiền vốn tự có", "BienLaiVonTuCo", DA, DA, ["uy nhiem chi", "giay nop tien", "bien lai"]],
  ["xn_tt", "II", "Giấy xác nhận thanh toán", "XNThanhToan", DA, DA, ["xac nhan thanh toan"]],
  ["ho_tro_ls", "II", "Thỏa thuận hỗ trợ lãi suất", "TTHoTroLaiSuat", DA, [], ["ho tro lai suat"]],
  ["gdn_vay", "III", "Giấy đề nghị vay vốn", "GDNVayVon", ALL, ALL, ["de nghi vay von"]],
  ["bc_dx", "III", "Báo cáo đề xuất", "BCDeXuat", ALL, ALL, ["bao cao de xuat"]],
  ["cic", "III", "CIC", "CIC", ALL, ALL, ["thong tin tin dung"]],
  ["xhtd", "III", "Xếp hạng thông tin khách hàng", "XepHangKH", ALL, ALL, ["xep hang tin dung", "xep hang khach hang"]],
  ["hd_tc", "III", "Hợp đồng cấp hạn mức thấu chi", "HDThauChi", TC, TC, ["han muc thau chi", "hop dong thau chi"]],
  ["bk_md", "III", "Bảng kê mục đích sử dụng vốn", "BKMucDichSDV", TC, TC, ["bang ke muc dich su dung von"]],
  ["hdtd", "III", "Hợp đồng tín dụng", "HĐTD", MON, MON, ["hop dong tin dung"]],
  ["bk_rv", "III", "Bảng kê rút vốn", "BKRutVon", MON, MON, ["bang ke rut von"]],
  ["pd_gn", "III", "Phê duyệt giải ngân", "PheDuyetGiaiNgan", MON, MON, ["phe duyet giai ngan"]],
  ["hdmb_cc", "III", "Hợp đồng mua bán nhà công chứng", "HDMBNhaCongChung", ["2.1", "2.2", "2.3"], ["2.1", "2.2"], ["hop dong mua ban nha", "hop dong chuyen nhuong"]],
  ["hd_xs", "III", "Hợp đồng xây sửa nhà", "HDXaySuaNha", ["2.5"], ["2.5"], ["hop dong sua chua nha", "hop dong thi cong", "hop dong xay dung"]],
  ["bb_tl", "III", "Biên bản thanh lý HĐ xây sửa nhà", "BBThanhLyXSN", ["2.5"], [], ["thanh ly hop dong"]],
  ["hd_ms", "III", "Hợp đồng mua sắm tài sản", "HDMuaSamTS", ["2.4"], [], ["hop dong mua sam"]],
  ["gdn_tt", "III", "Giấy đề nghị thanh toán", "GDNThanhToan", MON, [], ["de nghi thanh toan"]],
  ["tam_ung", "III", "Giấy tạm ứng", "GiayTamUng", MON, [], ["tam ung"]],
  ["hdld", "IV", "Hợp đồng lao động", "HDLD", ALL, ["1.2"], ["hop dong lao dong"]],
  ["sao_ke", "IV", "Sao kê tài khoản lương tại ngân hàng", "SaoKeLuong", ALL, ["1.2"], ["sao ke"]],
  ["qd_bn", "IV", "Quyết định bổ nhiệm", "QDBoNhiem", ALL, [], ["quyet dinh bo nhiem", "viec bo nhiem"]],
  ["xn_luong", "IV", "Xác nhận thu nhập lương tiền mặt", "XNLuongTienMat", ALL, [], ["xac nhan thu nhap", "xac nhan luong"]],
  ["thue_nha", "IV", "Hợp đồng cho thuê nhà ở", "HDThueNha", ALL, [], ["thue nha"]],
  ["thue_xe", "IV", "Hợp đồng cho thuê xe ô tô", "HDThueXe", ALL, [], ["thue xe"]],
  ["nguon_khac", "IV", "Các giấy tờ nguồn thu khác", "NguonThuKhac", ALL, [], []],
];

export const treeFor = loan => ROWS.filter(r => r[4].includes(loan))
  .map(([id, group, name, code, , req, keys]) => ({ id, group, name, code, keys, required: req.includes(loan) }));

const MARRIAGE = ["dkkh", "xnhn"];

export function checklist(c) {
  const rows = c.tree.map(t => {
    const mine = c.pages.filter(p => p.item === t.id), ok = mine.filter(p => p.confirmed);
    return { ...t, ok: ok.length > 0, pages: ok.length, files: new Set(ok.map(p => p.source)).size, pending: mine.length - ok.length, note: "" };
  });
  const married = rows.some(r => MARRIAGE.includes(r.id) && r.ok);
  const income = rows.some(r => r.group === "IV" && r.ok);
  const missing = [];
  for (const r of rows) {
    const covered = MARRIAGE.includes(r.id) && married && !r.ok;
    if (covered) r.note = "đã có giấy tờ hôn nhân khác";
    r.alert = !r.ok && r.required && !covered;
    if (r.pending) r.note = [r.note, `${r.pending} trang chờ xác nhận`].filter(Boolean).join("; ");
    if (r.alert) missing.push(`${r.group}. ${r.name}`);
  }
  // Quy tắc nhóm: ngoài 1.2, có ít nhất 1 giấy tờ thu nhập là đủ nhóm IV
  const notes = { I: `Tình trạng hôn nhân: ${married ? "ĐÃ CÓ" : "CHƯA CÓ"}` };
  if (c.loan !== "1.2") {
    notes.IV = `Nhóm thu nhập: ${income ? "ĐỦ" : "THIẾU (cần ít nhất 1 giấy tờ)"}`;
    if (!income) missing.push("IV. Cần ít nhất 1 giấy tờ thu nhập");
  }
  const ids = new Set(c.tree.map(t => t.id));
  return { rows, missing, notes, unassigned: c.pages.filter(p => !ids.has(p.item)).length,
    pending: c.pages.filter(p => ids.has(p.item) && !p.confirmed).length };
}

export const FILTERS = { all: () => true, missing: r => !r.ok, required: r => r.alert };

export function reportText(c, filter = "all") {
  const cl = checklist(c);
  const out = ["BIDV Hà Nội – Phòng KHƯT 2", "CHECKLIST HỒ SƠ VAY VỐN", `Khách hàng: ${c.name} | CIF: ${c.cif}`,
    `Loại vay: ${c.loan} ${LOANS[c.loan]}`, `Lập lúc: ${new Date().toLocaleString("vi-VN")}`,
    `Bắt buộc còn thiếu: ${cl.missing.length}`, ...cl.missing.map(m => "  ! " + m),
    `Chờ xác nhận: ${cl.pending} trang; chưa phân loại: ${cl.unassigned} trang`];
  if (filter !== "all") out.push(filter === "missing" ? "(Chỉ liệt kê mục thiếu)" : "(Chỉ liệt kê mục bắt buộc còn thiếu)");
  for (const [g, gname] of Object.entries(GROUPS)) {
    out.push("", `${g}. ${gname}${cl.notes[g] ? " — " + cl.notes[g] : ""}`);
    const rows = cl.rows.filter(r => r.group === g);
    if (!rows.length) out.push("  (Không áp dụng hồ sơ mặc định)");
    for (const r of rows.filter(FILTERS[filter]))
      out.push(`  [${r.ok ? "Đủ" : "Thiếu"}] ${r.name} (${r.required ? "Bắt buộc" : "Không bắt buộc"}) - ${r.pages} trang/${r.files} file${r.note ? " - " + r.note : ""}`);
  }
  return out.join("\n");
}

export const norm = s => s.replace(/đ/gi, "d").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function classify(text, tree) {
  const head = " " + norm(text.split("\n").filter(l => l.trim()).slice(0, 8).join(" ")) + " ";
  let best = null, len = 0;
  for (const t of tree) for (const k of t.keys)
    if (head.includes(` ${k} `) && k.length > len) { best = t.id; len = k.length; }
  return best;
}
export function pageNumber(text) {
  const tail = text.split("\n").map(l => l.trim()).filter(Boolean).slice(-4).join("\n");
  const m = /trang\s*(\d{1,3})/i.exec(tail) || /^(\d{1,3})\s*\/\s*\d{1,3}$/m.exec(tail);
  return m ? +m[1] : null;
}

export const safeName = s => (norm(s).split(" ").map(w => w[0]?.toUpperCase() + w.slice(1)).join("") || "HoSo").slice(0, 60);

// Chia trang thành các file PDF: chỉ trang đã xác nhận vào file theo tên hồ sơ
export function planFiles(c, naming) {
  const prefix = `${c.cif}_${safeName(c.name)}`, used = new Set(), plan = [], done = new Set();
  const add = (code, pages) => {
    const base = naming === "full" ? `${prefix}_${code}` : code;
    let name = base;
    for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base}_${n}`;
    used.add(name.toLowerCase()); plan.push({ name: name + ".pdf", pages });
  };
  for (const t of c.tree) {
    const pages = c.pages.filter(p => p.item === t.id && p.confirmed);
    if (pages.length) { add(t.code, pages); pages.forEach(p => done.add(p)); }
  }
  const rest = c.pages.filter(p => !done.has(p));
  if (rest.length) add("_CanKiemTra", rest);
  return { zipName: `${prefix}_HoSo.zip`, prefix, plan };
}
