# Hồ sơ vay KHƯT 2 (PWA cho điện thoại)

Ứng dụng web cài lên màn hình chính. Ảnh và PDF được xử lý ngay trong điện thoại; mã không gửi dữ liệu đi đâu
(CSP chỉ cho kết nối về chính địa chỉ cài đặt). Chỉ cần một nơi chứa **mã ứng dụng** để tải về lần đầu.

## PWA hay Expo/React Native
| | PWA (đã chọn) | Expo / React Native |
|---|---|---|
| Cài đặt | Mở link, thêm vào màn hình chính | Build APK/IPA; iPhone cần tài khoản Apple Developer hoặc MDM |
| Android + iPhone | Một mã | Một mã, hai bản build |
| Quét tài liệu, OCR | Tự viết / thư viện web, chậm hơn | Dùng được thư viện native, tốt hơn |
| Bảo mật | Phụ thuộc trình duyệt và máy chủ chứa mã | Chặn chụp màn hình, khóa sinh trắc, quản lý bằng MDM |
| Phù hợp | Thử nghiệm, triển khai nhanh | Dùng chính thức lâu dài |

## Cài đặt
Camera và cài PWA bắt buộc địa chỉ **HTTPS**. Mở file index.html trực tiếp trên máy sẽ không chạy.
1. Đưa toàn bộ file trong thư mục này (giữ cùng một cấp) lên máy chủ HTTPS.
   - Dùng thật: nhờ CNTT đặt trên máy chủ nội bộ.
   - Chỉ thử với dữ liệu GIẢ, khi được phép: GitHub Pages. Tạo repository → *Add file → Upload files* → chọn hết file →
     *Settings → Pages → Deploy from a branch → main → Save*. Gói miễn phí cần repository công khai,
     tức mã và tên phòng ai cũng xem được.
   - Máy chủ phải trả file `.mjs` với kiểu `text/javascript`.
2. Mở địa chỉ đó trên điện thoại.
   - Android (Chrome): menu ⋮ → *Cài đặt ứng dụng* / *Thêm vào màn hình chính*.
   - iPhone (Safari): nút Chia sẻ → *Thêm vào MH chính*.
3. Mở từ biểu tượng một lần khi còn mạng, sau đó thử bật chế độ máy bay.

Cập nhật mã: đổi `VERSION` trong `sw.js`, đóng hẳn ứng dụng rồi mở lại.

## Chạy thử
Nhập khách hàng giả → *Chụp liên tiếp* hoặc *Chọn ảnh / PDF* → tích nhiều trang, gán loại → kiểm tra thứ tự
(▲▼ hoặc kéo ☰), xoay ⟳, chỉnh 4 góc ✂ → tab *Checklist* → *Tạo file ZIP* → Chia sẻ / Tải về.

## Tự phân loại và OCR
- PDF có sẵn lớp chữ: gợi ý loại và đọc số trang.
- Ảnh: **chưa có OCR** trong gói, phải gán tay.
- Để bật (chưa kiểm thử): trên máy tính chạy `npm pack tesseract.js@5 tesseract.js-core@5`, giải nén, chép vào cùng thư mục
  `tesseract.min.js`, `worker.min.js` (trong `dist/` của tesseract.js), `tesseract-core-lstm.wasm.js`,
  `tesseract-core-simd-lstm.wasm.js` (của tesseract.js-core). `vie.traineddata` đã có sẵn. Đổi `VERSION`.

## Quy tắc đã cài (sửa trong rules.js)
- Có ĐKKH hoặc Xác nhận hôn nhân thì tình trạng hôn nhân là đã có.
- Ngoài 1.2: cần ít nhất 1 giấy tờ thu nhập, nếu không sẽ báo thiếu bắt buộc (diễn giải của người viết).
- Bật/tắt Bắt buộc và đầu mục tự thêm chỉ áp dụng cho hồ sơ đang mở.

## Bảo vệ dữ liệu
Ứng dụng đã làm:
- Mặc định chỉ giữ dữ liệu trong bộ nhớ tạm; đóng ứng dụng là mất.
- Nếu đặt mật khẩu phiên: nháp mã hóa AES-256-GCM, hết hạn sau 24 giờ (được xóa ở lần mở kế tiếp).
- Camera trong ứng dụng không lưu vào thư viện ảnh; ảnh nhập vào được bỏ thông tin EXIF/GPS.
- Sau 10 phút không thao tác: xóa dữ liệu, hoặc khóa lại nếu có nháp mã hóa.

Cán bộ cần làm:
- Khóa màn hình điện thoại. Đặt mật khẩu phiên mạnh nếu không muốn mất dữ liệu giữa chừng:
  hệ điều hành có thể tắt ứng dụng khi chạy nền hoặc khi mở camera hệ thống.
- Không chụp bằng ứng dụng Camera rồi mới chọn. Nếu đã làm, xóa cả trong *Đã xóa gần đây* và bản đồng bộ đám mây.
- ZIP **không có mật khẩu**; xóa khỏi *Tải xuống* sau khi nộp; không gửi qua Zalo/email cá nhân.
- Sao chép checklist đưa tên và CIF vào bộ nhớ tạm.
- PWA không chặn được chụp màn hình, bàn phím bên thứ ba, hay mã bị sửa trên máy chủ.

Trước khi dùng dữ liệu thật: xin phê duyệt của đơn vị an toàn thông tin; đối chiếu quy định nội bộ,
Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP.

## Giới hạn
Chưa thử trên điện thoại thật. Nhiều trang có thể làm máy yếu hết bộ nhớ: nên chia lô nhỏ.
Cắt viền tự động cần tờ giấy nằm trên nền tối hơn. "Đủ" không kiểm tra thiếu trang, chữ ký, con dấu, thời hạn.
