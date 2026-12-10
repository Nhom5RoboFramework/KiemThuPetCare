# PetCare – web thương mại điện tử (đối tượng kiểm thử)

Web bán đồ dùng cho thú cưng, có máy chủ và cơ sở dữ liệu thật. Dùng làm đối tượng kiểm thử cho đề tài
"Kiểm thử trên nền web bằng Robot Framework". Thiết kế chi tiết nằm trong tài liệu `docs/PhanTichThietKe_PetCare.docx`.

## Chạy

Cần **Node.js 22.13 trở lên**.

```
node server.js
```

Mở http://localhost:3000. Cơ sở dữ liệu SQLite tự tạo ở `data/petcare.db` và nạp dữ liệu mẫu ở lần chạy đầu.
Node có thể in dòng cảnh báo "SQLite is an experimental feature": đây là bình thường.

Khi chạy `node server.js` local chưa cấu hình SMTP, liên kết xác minh sẽ được in trong cửa sổ máy chủ để tiện demo. Để gửi email qua SMTP, chạy `npm install`, thiết lập các biến `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `SMTP_USER`, `SMTP_PASS` và `APP_BASE_URL` trong terminal trước khi chạy. PetCare dùng Nodemailer để gửi qua SMTP. Ví dụ PowerShell:

```powershell
$env:SMTP_HOST = "smtp.example.com"
$env:SMTP_PORT = "587"
$env:SMTP_FROM = "PetCare <no-reply@example.com>"
$env:SMTP_USER = "your-smtp-user"
$env:SMTP_PASS = "your-smtp-password"
$env:APP_BASE_URL = "http://localhost:3000"
node server.js
```

Thay giá trị mẫu bằng thông tin SMTP của nhà cung cấp email; không đưa mật khẩu SMTP lên GitHub. Trong môi trường `production`, PetCare không gửi email và không tạo tài khoản mới nếu chưa cấu hình SMTP.

Biến môi trường (tự nạp từ tệp `.env` nếu có khi chạy `node server.js`, cấu hình mẫu xem tại `.env.example`): `PORT` (mặc định 3000), `DB_FILE`, `LOCK_MINUTES` (mặc định 5), `APP_BASE_URL`, `JWT_SECRET`, `HOST` (địa chỉ lắng nghe, mặc định mọi giao diện), `ADMIN_EMAIL` / `ADMIN_PASSWORD` (chỉ dùng ở production), cấu hình SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) và tài khoản ngân hàng nhận VietQR (`BANK_CODE`, `BANK_ACCOUNT`, `BANK_OWNER`). API test bị tắt mặc định; `cong_cu/server.js` tự bật ở môi trường test. Có thể đặt `ENABLE_TEST_API=1` khi cần chạy máy chủ phát triển phục vụ Robot; không bật ở production.

## Tài khoản mẫu

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Quản trị viên | admin@petcare.vn | Admin123 |
| Khách hàng | khach@petcare.vn | Khach123 |
| Bị quản trị khóa | khoa@petcare.vn | Khoa1234 |

> **Chỉ dành cho demo/kiểm thử.** Khi chạy `NODE_ENV=production`, PetCare **không** tạo các tài khoản trên; quản trị viên đầu tiên được tạo từ `ADMIN_EMAIL` và `ADMIN_PASSWORD` (≥ 8 ký tự, có chữ và số).

Dữ liệu mẫu: 5 danh mục, 22 sản phẩm (21 đang bán gồm 1 sản phẩm hết hàng "Áo len cho mèo" và 1 sản phẩm đã ẩn "Áo mưa cho chó") và voucher mặc định `PETFIX10` (ở chế độ chạy thường; chế độ test giữ bảng voucher trống).

## Nạp lại dữ liệu mẫu (cho kiểm thử)

`POST /api/test/reset` xóa toàn bộ dữ liệu và nạp lại như ban đầu. Gọi trước mỗi lượt kiểm thử để bắt đầu từ trạng thái đã biết. Máy chủ `cong_cu/server.js` còn bật một SMTP sink local ở cổng 2525: thư được nhận để test nhưng không chuyển tiếp ra Internet.

## Cấu trúc và phân công module

| Module | Thành viên | Mã nguồn API | Trang giao diện |
|---|---|---|---|
| A. Tài khoản | Lê Ngọc Minh | `src/routes/account.js` | `register.html`, `login.html`, `profile.html` |
| B. Sản phẩm | Trần Anh Đức | `src/routes/products.js` | `index.html`, `product.html` |
| C. Giỏ hàng và đặt hàng | Nguyễn Thành Đạt | `src/routes/cart.js`, `src/routes/orders.js` (đặt hàng) | `cart.html`, `checkout.html` |
| D. Đơn hàng và quản trị | Hồ Duy Minh | `src/routes/orders.js` (đơn của khách), `src/routes/admin.js` | `orders.html`, `admin.html` |

Dùng chung: `server.js`, `src/db.js` (lược đồ và dữ liệu mẫu), `src/auth.js`, `src/validate.js`, `public/js/app.js`, `public/css/style.css`.

## Quy tắc nghiệp vụ chính

- Đăng ký: họ tên 2–50 ký tự; email đúng định dạng, không trùng (không phân biệt hoa thường); SĐT 10 số bắt đầu bằng 0; mật khẩu ≥ 8 ký tự gồm chữ và số. Tài khoản mới phải xác minh email bằng **mã OTP 6 chữ số** (nhập ngay trên `register.html`, tối đa 5 lần thử) hoặc **liên kết dùng một lần**, hết hạn sau 24 giờ, trước khi đăng nhập (chờ 60 giây giữa các lần gửi lại).
- Đăng nhập sai 5 lần liên tiếp thì khóa tạm 5 phút (mã 423), kể cả khi sau đó nhập đúng. Tài khoản bị quản trị khóa không đăng nhập được (mã 403).
- Sản phẩm: 8 sản phẩm mỗi trang; tìm theo tên không phân biệt hoa thường; giá thấp nhất ≤ giá cao nhất; sắp xếp `newest`, `price_asc`, `price_desc`, `name_asc`.
- Giỏ hàng: số lượng 1 đến tồn kho; thêm lại sản phẩm đã có thì cộng dồn (không vượt tồn kho); hỗ trợ tick chọn từng mặt hàng để tính tiền và đặt hàng (các mặt hàng chưa chọn được giữ lại trong giỏ). Hỗ trợ mã giảm giá (voucher cố định hoặc phần trăm, kiểm tra đơn tối thiểu, lượt sử dụng và hạn dùng).
- Đặt hàng & thanh toán: kiểm tra lại tồn kho và voucher ở máy chủ; tạo đơn, trừ tồn kho, cập nhật lượt voucher, xóa các sản phẩm đã đặt khỏi giỏ trong một giao dịch; hỗ trợ **COD** và **Chuyển khoản VietQR** (khách báo đã chuyển khoản, admin xác nhận đã nhận tiền). Mã đơn dạng `PC000001`.
- Trạng thái đơn: Chờ xác nhận → Đã xác nhận → Đang giao → Hoàn thành; hủy được ở "Chờ xác nhận" (khách hoặc admin) và "Đã xác nhận" (admin); hủy thì hoàn tồn kho; đơn hoàn thành tự đánh dấu *Đã thanh toán*.
- Thông báo & Admin: badge thông báo đỏ tự cập nhật cho quản trị viên (đơn chờ xác nhận / chờ xác nhận chuyển khoản) và khách hàng (thay đổi trạng thái đơn / thanh toán). Admin quản lý danh mục, sản phẩm (bật/tắt bán và upload ảnh), voucher (tạo, sửa, bật/tắt, xóa), đơn hàng, tài khoản, thống kê và nhật ký thao tác (audit log).

## API

Mọi API trả JSON; lỗi có dạng `{ "error": "...", "errors": { "tênTrường": "..." } }`. Token gửi qua tiêu đề `Authorization: Bearer <token>`.

| Phương thức | Đường dẫn | Quyền |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | Khách |
| POST | /api/auth/verify-email, /api/auth/resend-verification | Khách |
| GET, PUT | /api/me | Đăng nhập |
| PUT | /api/me/password | Đăng nhập |
| GET | /api/products?q&category&minPrice&maxPrice&sort&page | Mọi người |
| GET | /api/products/:id, /api/products/hot, /api/categories | Mọi người |
| GET, POST, DELETE | /api/cart | Đăng nhập |
| PUT, DELETE | /api/cart/:productId | Đăng nhập |
| POST | /api/vouchers/check | Đăng nhập |
| POST | /api/orders | Đăng nhập |
| GET | /api/orders, /api/orders/:id | Đăng nhập (đơn của mình) |
| POST | /api/orders/:id/confirm-transfer, /api/orders/:id/cancel | Đăng nhập (đơn của mình) |
| GET, POST | /api/admin/categories | Admin |
| PUT, DELETE | /api/admin/categories/:id | Admin |
| GET, POST | /api/admin/products | Admin |
| PUT, DELETE | /api/admin/products/:id | Admin |
| POST | /api/admin/upload | Admin (PNG/JPG/WEBP/GIF ≤ 3MB) |
| GET, POST | /api/admin/vouchers | Admin |
| PUT, DELETE | /api/admin/vouchers/:id, /api/admin/vouchers/:id/toggle | Admin |
| GET | /api/admin/orders?status, /api/admin/orders/:id | Admin |
| PUT | /api/admin/orders/:id/status, /api/admin/orders/:id/payment | Admin |
| GET | /api/admin/users, /api/admin/users/:id | Admin |
| PUT | /api/admin/users/:id/status | Admin |
| GET | /api/admin/stats, /api/admin/audit-logs | Admin |
| POST | /api/test/reset | Môi trường kiểm thử |
| GET | /api/test/verification-link?email=... | Môi trường kiểm thử; lấy liên kết và mã OTP từ hộp thư giả lập |

## id phần tử giao diện (dùng trong Robot Framework)

- **login.html:** `email`, `password`, `loginButton`, `emailError`, `passwordError`, `loginError`, `resendVerificationButton`, `resendMessage`
- **register.html:** `fullname`, `email`, `phone`, `password`, `confirmPassword`, `registerButton`, `<tênTrường>Error`, `successMessage`, `verifyBox`, `otpInput`, `verifyOtpButton`, `resendRegisterButton`, `resendRegisterMessage`, `resendRegisterError`
- **xac-minh-email.html:** `verificationMessage` (đổi thành `verifySuccess` hoặc `verifyError` sau khi xử lý liên kết), `resendEmail`, `resendVerifyBtn`
- **Thanh trên cùng (mọi trang):** `cartCount`, `navCart`, `navLogin`, `navRegister`, `navOrders`, `orderNotifCount`, `navProfile`, `navAdmin`, `adminNotifCount`, `logoutButton`
- **index.html:** `searchInput`, `categoryFilter`, `minPrice`, `maxPrice`, `sortSelect`, `applyFilter`, `resetFilter`, `resultCount`, `filterError`, `productList` (thẻ `.product-card`, `.product-name`, `.product-price`, `.product-stock`, `.detail-link`), `emptyMessage`, `prevPage`, `nextPage`, `pageInfo`
- **product.html:** `productName`, `productPrice`, `productStock`, `quantity`, `addToCartButton`, `message`, `successMessage`
- **cart.html:** `selectAllCart`, `cartBody` (hàng `tr`, `.item-select`, `.qty-input`, `.remove-btn`), `selectedCount`, `cartTotal`, `cartMessage`, `clearCart`, `checkoutButton`, `emptyCart`
- **checkout.html:** `receiver`, `phone`, `address`, `payCod`, `payBank`, `voucherCode`, `applyVoucherBtn`, `voucherMessage`, `orderTotal`, `placeOrderButton`, `<tênTrường>Error`, `orderError`, `orderSuccess`, `orderCode`, `orderTotalDone`, `bankPaymentBox`, `confirmTransferButton`
- **orders.html:** `orderList` (`.order-code`, `.order-status`, `.view-order`), `orderDetail`, `detailStatus`, `detailTotal`, `orderBankBox`, `confirmTransferButton`, `cancelOrderButton`, `orderMessage`, `successMessage`
- **profile.html:** `email`, `fullname`, `phone`, `address`, `saveProfileButton`, `profileMessage`, `currentPassword`, `newPassword`, `changePasswordButton`, `passwordMessage`
- **admin.html:** thẻ `tabProducts`, `tabCategories`, `tabOrders` (`tabOrderNotifCount`), `tabUsers`, `tabVouchers`, `tabStats`; danh mục `cName`, `saveCategoryButton`, `adminCategoryList`, `categoryMessage`, `categoryError`; sản phẩm `pName`, `pCategory`, `pPrice`, `pStock`, `pDescription`, `saveProductButton`, `adminProductList` (`.edit-product`, `.toggle-product`, `.delete-product`); đơn hàng `orderStatusFilter`, `orderSearch`, `adminOrderList` (`.status-btn` với `data-status`, `.confirm-payment-btn`), `adminOrderMessage`, `adminOrderError`; người dùng `userList` (`.toggle-lock`, `.user-orders`); voucher `vCode`, `vType`, `vValue`, `vMinOrder`, `vMaxUses`, `vExpiresAt`, `saveVoucherButton`, `cancelVoucherEditButton`, `adminVoucherList` (`.edit-voucher`, `.toggle-voucher`, `.delete-voucher`), `voucherMessage`, `voucherError`; thống kê `statFrom`, `statTo`, `filterStatsBtn`, `statTotalOrders`, `statRevenue`, `stat-<trạngThái>`, `auditLogList`

# KiemThuPetCare
Sau khi nhận được nhận xét và góp ý từ thầy Trần Tuấn Vinh, nhóm đã tiếp thu và quyết định tái phát triển dự án. Dựa vào những kinh nghệm đã có, hoàn thiện 1 dự án bài bản, có quy củ

## Kiểm thử giao diện bằng Robot Framework

Bộ kiểm thử được phát triển theo từng nhóm chức năng bằng Robot Framework và SeleniumLibrary. Đặc tả testcase (166 testcase, sheet `Template`, mã dạng `TC_...`) nằm tại [`robot/testcases_petcare.xlsx`](robot/testcases_petcare.xlsx); các file `.robot` trong `robot/tests/` là testscript dùng để tự động chạy testcase theo mã Robot ID được ghi trong tài liệu. Bộ kiểm thử áp dụng phân vùng tương đương, phân tích giá trị biên, kiểm thử chuyển trạng thái, phân quyền và luồng nghiệp vụ. Tên package cài đặt phải giữ nguyên trong `robot/requirements.txt`; giải thích tiếng Việt nằm trong [`robot/danh_sach_thu_vien.txt`](robot/danh_sach_thu_vien.txt).

Yêu cầu: Python 3.10 trở lên, Google Chrome và Node.js theo phần Chạy ở trên. Tại thư mục gốc repo, mở hai terminal PowerShell.

Chỉ chạy một trong hai chế độ máy chủ tại một thời điểm. Để chạy kiểm thử tự động, mở terminal thứ nhất và khởi động máy chủ test (web cổng 3101, SMTP sink cổng 2525; thư không được gửi ra Internet):

```
npm install
npm run start:test
```

Terminal thứ hai: tạo môi trường Python, cài các thư viện từ file requirements rồi chạy suite:

```
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r robot/requirements.txt
robot --outputdir robot/results/dang_ky robot/tests/tai_khoan/dang_ky.robot
```

Lần đầu cài thư viện cần Internet. Mỗi lần mở terminal mới, kích hoạt lại môi trường:

```
.\.venv\Scripts\Activate.ps1
```

Nếu PowerShell chặn kích hoạt, gọi Robot bằng đường dẫn trực tiếp:

```
.\.venv\Scripts\robot.exe --outputdir robot/results/dang_ky robot/tests/tai_khoan/dang_ky.robot
```

Khi demo, chạy từng file riêng hoặc chạy toàn bộ bộ kiểm thử:

```
robot --outputdir robot/results/dang_nhap robot/tests/tai_khoan/dang_nhap.robot
robot --outputdir robot/results/ho_so robot/tests/tai_khoan/ho_so.robot
robot --outputdir robot/results/doi_mat_khau robot/tests/tai_khoan/doi_mat_khau.robot
robot --outputdir robot/results/dang_xuat robot/tests/tai_khoan/dang_xuat.robot
robot --outputdir robot/results robot/tests
```

Máy chủ kiểm thử dùng cổng `3101` và database riêng `robot/.test-data/petcare.db`; database ứng dụng mặc định không bị tác động. Mỗi test case nạp lại dữ liệu mẫu qua `POST /api/test/reset`. Báo cáo được tạo trong `robot/results`.

Sau khi chạy xong, nhấn `Ctrl+C` ở terminal thứ nhất để dừng máy chủ kiểm thử.

### Chạy headless và GitHub Actions

Thêm `--variable HEADLESS:True` để chạy Chrome không giao diện (`--headless=new --no-sandbox --disable-dev-shm-usage`) và bỏ độ trễ Selenium 0,5 giây dùng khi demo:

```
robot --outputdir robot/results --variable HEADLESS:True robot/tests
```

Workflow [`.github/workflows/robot.yml`](.github/workflows/robot.yml) chạy toàn bộ 166 testcase trên `ubuntu-latest` (Node.js 22, Python 3.11, Chrome cài sẵn trên runner) khi push hoặc tạo pull request vào `main`: khởi động máy chủ test, chờ máy chủ phản hồi (tối đa 30 giây), chạy Robot ở chế độ headless rồi tải `log.html`, `report.html`, `output.xml`, ảnh chụp lỗi và `server.log` lên mục Artifacts của lần chạy.

Phiên bản đã kiểm tra: Node.js ≥ 22.13, Python 3.10–3.11, Robot Framework 7.x, SeleniumLibrary 6.x, Google Chrome bản mới (Selenium Manager tự tải ChromeDriver phù hợp).

## Triển khai production (lưu ý bảo mật)

Khi đặt `NODE_ENV=production`, máy chủ kiểm tra cấu hình ngay lúc khởi động:

- `JWT_SECRET` bắt buộc, ≥ 32 ký tự và không được là giá trị mẫu trong `.env.example`. Tạo chuỗi ngẫu nhiên: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
- Không tạo tài khoản demo; tạo quản trị viên đầu tiên từ `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- Phương thức chuyển khoản VietQR chỉ bật khi đủ `BANK_CODE`, `BANK_ACCOUNT`, `BANK_OWNER`; thiếu cấu hình thì đơn chuyển khoản bị từ chối (không dùng số tài khoản minh họa).
- API test (`/api/test/*`) luôn tắt, kể cả khi đặt `ENABLE_TEST_API=1`. Máy chủ kiểm thử `cong_cu/server.js` chỉ lắng nghe trên `127.0.0.1`.

## Giới hạn đã biết

- SQLite dùng API đồng bộ (`node:sqlite`), phù hợp quy mô đồ án, chưa tối ưu cho nhiều người dùng đồng thời.
- Khóa tạm sau 5 lần đăng nhập sai tính theo tài khoản, chưa giới hạn theo IP.
- Upload ảnh kiểm tra định dạng, magic bytes và dung lượng (≤ 3 MB), chưa giải mã/chuẩn hóa ảnh.
- Xác nhận chuyển khoản làm thủ công bởi admin, chưa tích hợp webhook ngân hàng.

### Chạy gửi email thật

Dừng máy chủ test trước bằng `Ctrl+C`. Cấu hình các biến môi trường SMTP theo nhà cung cấp email của bạn, rồi chạy `npm start`. Ví dụ trong PowerShell (thay các giá trị mẫu bằng thông tin SMTP thật; không đưa mật khẩu lên GitHub):

```
$env:APP_BASE_URL = "http://localhost:3000"
$env:SMTP_HOST = "<máy-chủ-SMTP>"
$env:SMTP_PORT = "587"
$env:SMTP_SECURE = "false"
$env:SMTP_USER = "<tài-khoản-SMTP>"
$env:SMTP_PASS = "<mật-khẩu-ứng-dụng>"
$env:SMTP_FROM = "PetCare <địa-chỉ-gửi-email>"
npm start
```

Email thật chỉ được gửi khi cấu hình SMTP hợp lệ. `APP_BASE_URL` phải là địa chỉ người nhận có thể mở để xác minh tài khoản. Mở terminal mới sẽ cần cấu hình lại các biến môi trường.
