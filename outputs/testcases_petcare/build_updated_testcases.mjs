import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// Đường dẫn tương đối theo vị trí file script để chạy được trên mọi máy.
const outDir = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(outDir, 'entry.cjs'));
const { FileBlob, SpreadsheetFile } = require('@oai/artifact-tool');
const source = path.join(outDir, 'testcase_petcare.xlsx');

const owners = {
  account: 'Nguyễn Thành Đạt',
  product: 'Trần Anh Đức',
  voucher: 'Lê Ngọc Minh',
  admin: 'Hồ Duy Minh',
};
const cases = [];
function add(id, title, module, priority, owner, pre, steps, data, expected, note = '') {
  cases.push({ id, title, module, priority, owner, pre, steps, data, expected, note });
}
const adminPre = 'Máy chủ PetCare đang chạy tại http://localhost:3101; đã đăng nhập bằng admin@petcare.vn / Admin123; dữ liệu test có thể reset qua POST /api/test/reset.';
const customerPre = 'Máy chủ PetCare đang chạy tại http://localhost:3101; đã đăng nhập bằng khach@petcare.vn / Khach123; giỏ hàng và dữ liệu voucher được chuẩn bị theo từng bước.';

add('TC_ACC_REG_026','Xác minh email bằng mã OTP 6 chữ số ngay trên trang đăng ký','Tài khoản – Đăng ký','High',owners.account,'Máy chủ PetCare đang chạy tại http://localhost:3101; dữ liệu test có thể reset qua POST /api/test/reset.','1. Đăng ký tài khoản mới hợp lệ trên register.html.\n2. Nhập mã OTP sai (000000) và nhấn Xác minh.\n3. Lấy mã OTP 6 chữ số từ hộp thư test và nhập vào ô OTP, nhấn Xác minh.\n4. Đăng nhập bằng tài khoản vừa xác minh.','Email: otp.user@example.com; OTP sai: 000000; OTP đúng lấy từ GET /api/test/verification-link','OTP sai bị từ chối và báo lỗi; OTP đúng xác minh thành công ngay trên cùng tab đăng ký và cho phép đăng nhập.');
add('TC_ADMIN_CATEGORY_001','Xem danh sách danh mục và số sản phẩm','Quản trị – Danh mục','Medium',owners.product,adminPre,'1. Mở admin.html.\n2. Mở khu vực Danh mục.\n3. Đối chiếu số lượng hiển thị với dữ liệu sản phẩm.','GET /api/admin/categories; danh mục có sản phẩm và danh mục trống.','Danh sách chỉ hiển thị cho admin; mỗi dòng có tên và productCount khớp số sản phẩm đang gắn danh mục.');
add('TC_ADMIN_CATEGORY_002','Tạo danh mục mới hợp lệ','Quản trị – Danh mục','High',owners.product,adminPre,'1. Nhập “Đồ dùng du lịch” vào tên danh mục.\n2. Nhấn Thêm danh mục.\n3. Tải lại danh sách và mở bộ chọn danh mục sản phẩm.','Tên: Đồ dùng du lịch','Danh mục được tạo một lần, hiển thị trong danh sách và bộ chọn danh mục; productCount bằng 0.');
add('TC_ADMIN_CATEGORY_003','Từ chối tên danh mục trống hoặc quá ngắn, quá dài','Quản trị – Danh mục','Medium',owners.product,adminPre,'1. Để trống tên và gửi form.\n2. Thử tên một ký tự.\n3. Thử tên dài 51 ký tự.','Tên lần lượt: trống; A; chuỗi 51 ký tự.','Không tạo danh mục; thông báo validation chỉ rõ tên phải từ 2 đến 50 ký tự hoặc yêu cầu nhập tên.');
add('TC_ADMIN_CATEGORY_004','Từ chối tên danh mục trùng không phân biệt hoa thường','Quản trị – Danh mục','Medium',owners.product,adminPre,'1. Tạo danh mục “Đồ dùng du lịch”.\n2. Tạo danh mục “đỒ DÙNG DU LỊCH”.','Tên thứ nhất: Đồ dùng du lịch; tên thứ hai: đỒ DÙNG DU LỊCH','Lần tạo thứ hai bị từ chối với thông báo danh mục đã tồn tại; không sinh bản ghi trùng.');
add('TC_ADMIN_CATEGORY_005','Sửa tên danh mục và giữ liên kết sản phẩm','Quản trị – Danh mục','High',owners.product,adminPre,'1. Chọn danh mục đang có sản phẩm và nhấn Sửa.\n2. Đổi tên, lưu.\n3. Kiểm tra danh sách sản phẩm và bộ lọc ngoài trang chủ.','Tên mới: Đồ chăm sóc thú cưng','Tên mới được lưu; sản phẩm giữ nguyên categoryId và xuất hiện dưới tên mới; productCount không đổi.');
add('TC_ADMIN_CATEGORY_006','Không cho xóa danh mục còn sản phẩm','Quản trị – Danh mục','High',owners.product,adminPre,'1. Chọn một danh mục có ít nhất một sản phẩm.\n2. Nhấn Xóa.','Danh mục có productCount > 0','Yêu cầu xóa bị từ chối; thông báo không thể xóa danh mục đang có sản phẩm; sản phẩm không mất liên kết.');
add('TC_ADMIN_CATEGORY_007','Xóa danh mục trống','Quản trị – Danh mục','Medium',owners.product,adminPre,'1. Tạo danh mục mới chưa gán sản phẩm.\n2. Nhấn Xóa.\n3. Xác nhận thao tác theo giao diện.','Danh mục: Danh mục tạm','Danh mục bị xóa khỏi danh sách và không còn trong bộ chọn; dữ liệu các danh mục khác không đổi.');

add('TC_ADMIN_PRODUCT_STATUS_001','Ẩn sản phẩm khỏi cửa hàng bằng thao tác bật tắt','Quản trị – Sản phẩm','High',owners.product,adminPre,'1. Chọn sản phẩm đang bán.\n2. Nhấn Tắt bán.\n3. Tải lại trang cửa hàng và trang quản trị.','Sản phẩm đang isActive=true','Sản phẩm chuyển sang ngừng bán và không còn xuất hiện trong danh sách công khai; vẫn còn trong danh sách quản trị.');
add('TC_ADMIN_PRODUCT_STATUS_002','Mở bán lại sản phẩm đã ẩn','Quản trị – Sản phẩm','High',owners.product,adminPre,'1. Chọn sản phẩm đã ngừng bán.\n2. Nhấn Mở bán.\n3. Tải lại trang cửa hàng.','Sản phẩm đang isActive=false','Sản phẩm chuyển sang đang bán và xuất hiện lại ở trang cửa hàng.');
add('TC_ADMIN_PRODUCT_IMAGE_001','Tải ảnh PNG hợp lệ và lưu vào sản phẩm','Quản trị – Ảnh sản phẩm','High',owners.product,adminPre,'1. Mở form thêm hoặc sửa sản phẩm.\n2. Chọn ảnh PNG dưới 3 MB.\n3. Chờ upload hoàn tất và xem preview.\n4. Lưu sản phẩm, mở trang danh sách và chi tiết.','Ảnh PNG hợp lệ; dung lượng 100 KB','API trả URL /uploads/...; preview và các trang sản phẩm hiển thị đúng ảnh sau khi tải lại.');
add('TC_ADMIN_PRODUCT_IMAGE_002','Tải ảnh JPEG, WEBP và GIF hợp lệ','Quản trị – Ảnh sản phẩm','Medium',owners.product,adminPre,'1. Lần lượt chọn tệp JPEG, WEBP và GIF hợp lệ, mỗi lần tạo một sản phẩm riêng.\n2. Lưu và mở trang chi tiết từng sản phẩm.','Ảnh JPEG, WEBP, GIF; mỗi tệp dưới 3 MB','Mỗi định dạng được chấp nhận, URL có phần mở rộng phù hợp và trình duyệt hiển thị được ảnh.');
add('TC_ADMIN_PRODUCT_IMAGE_003','Từ chối tệp tải lên không phải định dạng ảnh hỗ trợ','Quản trị – Ảnh sản phẩm','Medium',owners.product,adminPre,'1. Gửi API upload với data URL sai MIME hoặc dữ liệu không phải base64 ảnh.','data:application/pdf;base64,JVBERi0xLjQ=','API trả lỗi 400 định dạng ảnh không hợp lệ; không tạo tệp trong public/uploads.');
add('TC_ADMIN_PRODUCT_IMAGE_004','Từ chối ảnh lớn hơn 3 MB','Quản trị – Ảnh sản phẩm','High',owners.product,adminPre,'1. Chọn hoặc gửi ảnh có dữ liệu giải mã lớn hơn 3 MB nhưng request không vượt giới hạn body.','Ảnh PNG 3 MB + 1 byte','API trả lỗi giới hạn 3 MB; không lưu tệp mới.');
add('TC_ADMIN_PRODUCT_IMAGE_005','Phục vụ ảnh tải lên qua máy chủ web','Quản trị – Ảnh sản phẩm','High',owners.product,adminPre,'1. Tải ảnh lên thành công.\n2. Mở URL trả về trực tiếp trên trình duyệt.','URL: /uploads/<tên-tệp>.png','Máy chủ trả HTTP 200 cùng Content-Type tương ứng; nội dung hiển thị là ảnh.');
add('TC_ADMIN_PRODUCT_IMAGE_006','Từ chối tải ảnh không có quyền admin','Quản trị – Ảnh sản phẩm','High',owners.product,'Chưa đăng nhập hoặc đã đăng nhập bằng tài khoản khách hàng.','1. Gọi POST /api/admin/upload không token hoặc dùng token khách.','Data URL PNG hợp lệ','API từ chối truy cập bằng mã 401 hoặc 403; không tạo tệp.');

add('TC_ADMIN_ORDER_SEARCH_001','Tìm đơn theo mã đơn','Quản trị – Đơn hàng','Medium',owners.admin,adminPre,'1. Tạo đơn hàng có mã đã biết.\n2. Nhập một phần mã vào ô tìm kiếm đơn.','Mã đơn ví dụ: PC000001','Kết quả chỉ gồm đơn khớp mã; xóa từ khóa thì danh sách trở lại theo bộ lọc trạng thái hiện tại.');
add('TC_ADMIN_ORDER_SEARCH_002','Tìm đơn theo tên hoặc email khách hàng','Quản trị – Đơn hàng','Medium',owners.admin,adminPre,'1. Nhập tên khách hàng vào ô tìm kiếm.\n2. Thử lại bằng email khách.','Tên: Khách PetCare; email: khach@petcare.vn','Đơn của khách phù hợp được hiển thị với tìm kiếm không phân biệt hoa thường.');
add('TC_ADMIN_ORDER_SEARCH_003','Kết hợp tìm kiếm đơn với bộ lọc trạng thái','Quản trị – Đơn hàng','Medium',owners.admin,adminPre,'1. Chọn trạng thái Chờ xác nhận.\n2. Nhập từ khóa chỉ khớp một đơn ở trạng thái đó.\n3. Thử từ khóa khớp đơn ở trạng thái khác.','Trạng thái: pending; từ khóa: PC000001','Kết quả thỏa đồng thời trạng thái và từ khóa; trạng thái không khớp trả danh sách rỗng.');
add('TC_ADMIN_ORDER_DETAIL_001','Xem đầy đủ chi tiết đơn hàng','Quản trị – Đơn hàng','High',owners.admin,adminPre,'1. Trong danh sách đơn, nhấn Chi tiết.\n2. Đối chiếu thông tin người nhận, điện thoại, địa chỉ, ghi chú, trạng thái và từng dòng sản phẩm.\n3. Đóng bảng chi tiết.','Đơn có từ hai sản phẩm và có ghi chú','Thông tin chi tiết khớp dữ liệu đơn; tổng cộng đúng; nút Đóng ẩn khu vực chi tiết.');
add('TC_ADMIN_USER_ORDERS_001','Xem lịch sử đơn hàng của khách','Quản trị – Tài khoản','Medium',owners.admin,adminPre,'1. Mở khu vực Người dùng.\n2. Nhấn Lịch sử đơn tại một khách đã đặt hàng.\n3. Đối chiếu mã, tổng tiền, ngày và trạng thái.','Khách hàng có ít nhất một đơn','Hiển thị đúng khách và danh sách đơn mới nhất trước; dữ liệu mỗi đơn khớp hệ thống.');
add('TC_ADMIN_USER_ORDERS_002','Hiển thị thông báo khi khách chưa có đơn','Quản trị – Tài khoản','Low',owners.admin,adminPre,'1. Nhấn Lịch sử đơn tại tài khoản chưa đặt hàng.','Tài khoản khách chưa có đơn','Khu vực lịch sử hiện thông báo chưa có đơn hàng nào và không hiển thị hàng dữ liệu giả.');

add('TC_CART_010','Chỉ đặt hàng các sản phẩm được chọn và giữ lại sản phẩm chưa chọn trong giỏ','Giỏ hàng','High',owners.voucher,customerPre,'1. Thêm sản phẩm 1 và sản phẩm 2 vào giỏ hàng, mở cart.html.\n2. Chưa chọn sản phẩm nào, kiểm tra tổng tiền bằng 0đ và nhấn Đặt hàng.\n3. Tick chọn chỉ sản phẩm 2, kiểm tra tổng tiền và nhấn Đặt hàng rồi hoàn tất đơn.\n4. Quay lại cart.html kiểm tra các mặt hàng còn lại.','Sản phẩm 1 (SL 1) và sản phẩm 2 (SL 2); chỉ chọn sản phẩm 2','Khi chưa chọn sản phẩm hệ thống báo lỗi yêu cầu chọn ít nhất 1 sản phẩm; khi chỉ chọn sản phẩm 2 thì đơn chỉ tính tiền và đặt sản phẩm 2, sản phẩm 1 vẫn được giữ nguyên trong giỏ hàng.');
add('TC_CHECKOUT_010','Thanh toán chuyển khoản VietQR: khách báo đã chuyển và quản trị viên xác nhận đã nhận tiền','Thanh toán – Chuyển khoản','High',owners.voucher,customerPre,'1. Đặt hàng với phương thức Chuyển khoản ngân hàng (VietQR).\n2. Kiểm tra mã VietQR cùng mã đơn PC000001 hiển thị và nhấn “Tôi đã chuyển khoản”.\n3. Đăng nhập quản trị viên, mở tab Đơn hàng, kiểm tra trạng thái thanh toán.\n4. Nhấn “Đã nhận tiền” trên dòng đơn hàng.','Sản phẩm 2 (SL 2); phương thức: bank','Sau khi đặt hàng hiển thị mã VietQR và nội dung PC000001; sau khi khách báo đã chuyển, trang quản trị hiện “Chờ xác nhận chuyển khoản”; khi admin nhấn “Đã nhận tiền”, trạng thái chuyển sang “Đã thanh toán” và ghi nhật ký.');
add('TC_VOUCHER_ADMIN_001','Tạo voucher giảm số tiền cố định','Quản trị – Voucher','High',owners.voucher,adminPre,'1. Nhập mã, loại Giảm tiền và giá trị hợp lệ.\n2. Nhấn Tạo voucher.\n3. Kiểm tra danh sách voucher.','Mã: PETFIX10; loại: fixed; giá trị: 10000; đơn tối thiểu: 0; lượt tối đa: 0','Voucher được tạo ở trạng thái bật; mã chuẩn hóa chữ hoa; 0 lượt tối đa được hiển thị là không giới hạn.');
add('TC_VOUCHER_ADMIN_002','Tạo voucher giảm theo phần trăm','Quản trị – Voucher','High',owners.voucher,adminPre,'1. Chọn loại Phần trăm, nhập giá trị trong khoảng 1 đến 100.\n2. Gửi form và kiểm tra danh sách.','Mã: PETPCT20; phần trăm: 20; đơn tối thiểu: 50000; lượt tối đa: 5; ngày hết hạn trong tương lai','Voucher lưu đúng loại, tỷ lệ, điều kiện đơn tối thiểu, số lượt, hạn dùng và trạng thái bật.');
add('TC_VOUCHER_ADMIN_003','Từ chối mã voucher trùng không phân biệt hoa thường','Quản trị – Voucher','Medium',owners.voucher,adminPre,'1. Tạo mã PETFIX10.\n2. Tạo lại bằng petfix10.','Mã đã có: PETFIX10; mã mới: petfix10','Lần tạo hai bị từ chối với thông báo mã đã tồn tại; danh sách chỉ có một mã.');
add('TC_VOUCHER_ADMIN_004','Từ chối mã voucher ngắn hơn 3 hoặc dài hơn 30 ký tự','Quản trị – Voucher','Medium',owners.voucher,adminPre,'1. Thử mã 2 ký tự.\n2. Thử mã 31 ký tự.','Mã: AB; chuỗi mã dài 31 ký tự','Không tạo voucher; hiển thị validation độ dài từ 3 đến 30 ký tự.');
add('TC_VOUCHER_ADMIN_005','Kiểm tra biên giá trị voucher phần trăm','Quản trị – Voucher','High',owners.voucher,adminPre,'1. Tạo voucher phần trăm bằng 1.\n2. Tạo voucher phần trăm bằng 100.\n3. Thử 0 và 101.','Giá trị: 1%, 100%, 0%, 101%','Chấp nhận 1% và 100%; từ chối 0% và 101% với thông báo phù hợp.');
add('TC_VOUCHER_ADMIN_006','Từ chối giá trị giảm không phải số nguyên dương','Quản trị – Voucher','Medium',owners.voucher,adminPre,'1. Thử giá trị 0, số âm, số thập phân và chữ.','Giá trị: 0; -1; 10.5; abc','Không tạo voucher và trường giá trị báo lỗi số tiền phải lớn hơn 0 hoặc phần trăm từ 1 đến 100.');
add('TC_VOUCHER_ADMIN_007','Bật tắt voucher trong danh sách','Quản trị – Voucher','High',owners.voucher,adminPre,'1. Nhấn Tắt trên voucher đang bật.\n2. Thử áp dụng mã ở checkout.\n3. Nhấn Bật lại.','Voucher: PETFIX10','Trạng thái đổi chính xác; voucher bị tắt không áp dụng được; bật lại thì có thể áp dụng nếu còn hiệu lực.');
add('TC_VOUCHER_ADMIN_008','Xóa voucher sau thao tác xác nhận lần hai','Quản trị – Voucher','Medium',owners.voucher,adminPre,'1. Nhấn Xóa một lần.\n2. Xác nhận nút đổi sang “Bấm lại để xóa”.\n3. Nhấn lại và tải danh sách.','Voucher: PETFIX10','Lần nhấn đầu chưa xóa; lần hai xóa voucher khỏi danh sách và API trả thành công.');
add('TC_VOUCHER_ADMIN_009','Chỉnh sửa thông tin voucher hợp lệ','Quản trị – Voucher','High',owners.voucher,adminPre,'1. Tạo voucher PETFIX10 (fixed, 10000).\n2. Nhấn Sửa tại dòng PETFIX10.\n3. Đổi mã sang PETEDIT20, loại Phần trăm, giá trị 20, đơn tối thiểu 50000, lượt tối đa 10, hết hạn 2099-12-31 rồi nhấn Lưu thay đổi.','Mã mới: PETEDIT20; loại: percent; giá trị: 20; đơn tối thiểu: 50000; lượt tối đa: 10; hết hạn: 2099-12-31','API trả 200; hiển thị thông báo “Đã cập nhật voucher PETEDIT20”; danh sách cập nhật thông tin mới, không còn PETFIX10 và form trở về chế độ tạo mới.');
add('TC_VOUCHER_ADMIN_010','Từ chối sửa mã voucher trùng với mã đã tồn tại','Quản trị – Voucher','Medium',owners.voucher,adminPre,'1. Tạo hai voucher PETFIX10 và PETFIX20.\n2. Nhấn Sửa tại dòng PETFIX20.\n3. Đổi mã thành petfix10 và nhấn Lưu thay đổi.','Mã đã có: PETFIX10; mã sửa của PETFIX20: petfix10','API trả 400; trường mã báo lỗi đã tồn tại không phân biệt hoa thường; voucher PETFIX20 không bị thay đổi.');
add('TC_VOUCHER_ADMIN_011','Từ chối sửa voucher với giá trị giảm không hợp lệ','Quản trị – Voucher','Medium',owners.voucher,adminPre,'1. Tạo voucher PETFIX10 và nhấn Sửa.\n2. Đổi loại sang Phần trăm, nhập giá trị 101 rồi lưu.\n3. Đổi loại sang Giảm tiền, nhập giá trị 0 rồi lưu.','Giá trị lần lượt: 101% (percent); 0 (fixed)','Cả hai lần sửa bị từ chối; trường giá trị hiển thị lỗi validation tương ứng và dữ liệu gốc không đổi.');
add('TC_VOUCHER_ADMIN_012','Hủy chỉnh sửa voucher khôi phục form tạo mới','Quản trị – Voucher','Low',owners.voucher,adminPre,'1. Tạo voucher PETFIX10 và nhấn Sửa.\n2. Thay đổi tạm mã thành TAMTHOI.\n3. Nhấn Hủy sửa.','Mã nhập tạm: TAMTHOI','Form được làm trống, nút Hủy sửa ẩn đi, tiêu đề trở về “Tạo mã giảm giá”; voucher PETFIX10 trong danh sách giữ nguyên.');

add('TC_VOUCHER_CHECKOUT_001','Áp dụng voucher số tiền cố định tại checkout','Thanh toán – Voucher','High',owners.voucher,customerPre,'1. Chuẩn bị giỏ hàng có tổng 100000đ.\n2. Nhập PETFIX10 và nhấn Áp dụng.\n3. Đặt hàng.','Voucher giảm cố định 10000đ; giỏ hàng 100000đ','Checkout hiển thị giảm 10000đ và 90000đ; đơn được tạo với tổng 90000đ; used_count tăng 1.');
add('TC_VOUCHER_CHECKOUT_002','Áp dụng voucher phần trăm tại checkout','Thanh toán – Voucher','High',owners.voucher,customerPre,'1. Chuẩn bị giỏ hàng có tổng 100000đ.\n2. Nhập PETPCT20 và nhấn Áp dụng.\n3. Đặt hàng.','Voucher giảm 20%; giỏ hàng 100000đ','Hiển thị giảm 20000đ, tổng còn 80000đ; tổng lưu trong đơn là 80000đ.');
add('TC_VOUCHER_CHECKOUT_003','Không giảm vượt quá tổng giá trị giỏ hàng','Thanh toán – Voucher','High',owners.voucher,customerPre,'1. Chuẩn bị giỏ hàng tổng 5000đ.\n2. Áp dụng voucher fixed 10000đ.\n3. Đặt hàng.','Giỏ hàng 5000đ; voucher giảm 10000đ','Mức giảm tối đa 5000đ; tổng thanh toán và tổng đơn không âm, bằng 0đ.');
add('TC_VOUCHER_CHECKOUT_004','Từ chối voucher khi chưa đạt giá trị đơn tối thiểu','Thanh toán – Voucher','Medium',owners.voucher,customerPre,'1. Chuẩn bị giỏ hàng thấp hơn mức tối thiểu.\n2. Áp dụng voucher.','Giỏ hàng: 49999đ; minOrder: 50000đ','Voucher không được áp dụng; thông báo giá trị đơn tối thiểu; tổng giỏ trở lại giá gốc.');
add('TC_VOUCHER_CHECKOUT_005','Chấp nhận voucher tại đúng giá trị tối thiểu','Thanh toán – Voucher','Medium',owners.voucher,customerPre,'1. Chuẩn bị giỏ hàng đúng bằng mức tối thiểu.\n2. Áp dụng voucher.','Giỏ hàng: 50000đ; minOrder: 50000đ','Voucher được chấp nhận và tính giảm giá theo loại voucher.');
add('TC_VOUCHER_CHECKOUT_006','Từ chối voucher không tồn tại hoặc đã tắt','Thanh toán – Voucher','High',owners.voucher,customerPre,'1. Thử mã không tồn tại.\n2. Thử mã tồn tại nhưng đã tắt.','Mã: KHONGCO; mã tắt: PETFIX10','Hai trường hợp đều không được áp dụng và hiển thị thông báo mã không tồn tại hoặc đã ngừng áp dụng.');
add('TC_VOUCHER_CHECKOUT_007','Từ chối voucher đã hết hạn','Thanh toán – Voucher','High',owners.voucher,customerPre,'1. Tạo voucher có hạn dùng trong quá khứ.\n2. Nhập mã tại checkout và nhấn Áp dụng.','expiresAt: ngày hôm qua','Voucher bị từ chối với thông báo đã hết hạn; tổng thanh toán giữ nguyên.');
add('TC_VOUCHER_CHECKOUT_008','Từ chối voucher đã hết lượt sử dụng','Thanh toán – Voucher','High',owners.voucher,customerPre,'1. Tạo voucher maxUses=1 và dùng hết một lượt hoặc đặt used_count=maxUses.\n2. Thử áp dụng lại.','maxUses: 1; used_count: 1','Voucher bị từ chối với thông báo đã hết lượt sử dụng.');
add('TC_VOUCHER_CHECKOUT_009','Kiểm tra lại voucher phía máy chủ khi tạo đơn','Thanh toán – Voucher','High',owners.voucher,customerPre,'1. Có voucher bật và hợp lệ.\n2. Gọi POST /api/orders với voucherCode hợp lệ nhưng gửi tổng tiền tùy ý trong body.\n3. Đối chiếu dữ liệu đơn.','voucherCode: PETFIX10; body không có hoặc sửa total','Máy chủ tự tính từ giỏ và cấu hình voucher; không tin tổng tiền do trình duyệt gửi; đơn lưu tổng đã giảm hợp lệ.');
add('TC_VOUCHER_CHECKOUT_010','Không áp dụng giảm giá khi bỏ trống mã','Thanh toán – Voucher','Medium',owners.voucher,customerPre,'1. Chuẩn bị giỏ hàng có tổng tiền lớn hơn 0.\n2. Để trống mã voucher và đặt hàng.','voucherCode: rỗng','Đơn được tạo với tổng bằng tổng giỏ hàng; không tăng lượt dùng voucher nào.');
add('TC_VOUCHER_CHECKOUT_011','Xóa mã đã áp dụng và khôi phục tổng gốc','Thanh toán – Voucher','Medium',owners.voucher,customerPre,'1. Áp dụng một voucher hợp lệ.\n2. Xóa nội dung ô mã.\n3. Nhấn Áp dụng.','Mã hợp lệ bất kỳ','Thông báo voucher được xóa; tổng hiển thị trở về tổng giỏ hàng ban đầu; đơn gửi không kèm mã.');
add('TC_VOUCHER_CHECKOUT_012','Không tăng lượt dùng nếu tạo đơn thất bại','Thanh toán – Voucher','High',owners.voucher,customerPre,'1. Áp dụng voucher còn lượt.\n2. Làm cho đặt hàng thất bại, ví dụ chọn giỏ đã hết hàng trước khi gửi.\n3. Kiểm tra used_count.','Voucher maxUses=3; sản phẩm hết tồn kho','Không tạo đơn và lượt dùng voucher không tăng.');

add('TC_ADMIN_STATS_001','Lọc thống kê từ ngày và đến ngày','Quản trị – Thống kê','High',owners.admin,adminPre,'1. Mở khu vực Thống kê.\n2. Nhập ngày bắt đầu và kết thúc.\n3. Nhấn Lọc thống kê.\n4. So sánh số đơn theo trạng thái với các đơn trong khoảng.','from: 2026-12-01; to: 2026-12-31','Tổng đơn và các trạng thái chỉ tính đơn có created_at thuộc khoảng ngày, tính cả hai ngày biên.');
add('TC_ADMIN_STATS_002','Lọc thống kê chỉ với ngày bắt đầu hoặc kết thúc','Quản trị – Thống kê','Medium',owners.admin,adminPre,'1. Chỉ nhập ngày bắt đầu và lọc.\n2. Chỉ nhập ngày kết thúc và lọc.','from: 2026-12-01; to: 2026-12-31','Lần một lấy từ ngày bắt đầu trở đi; lần hai lấy đến ngày kết thúc.');
add('TC_ADMIN_STATS_003','Tính doanh thu từ đơn hoàn thành trong khoảng ngày','Quản trị – Thống kê','High',owners.admin,adminPre,'1. Chuẩn bị đơn hoàn thành, đang giao và đã hủy với ngày trong khoảng.\n2. Lọc thống kê theo khoảng đó.','Đơn hoàn thành: 100000đ; đang giao: 50000đ; hủy: 30000đ','Doanh thu chỉ cộng tổng đơn hoàn thành; đơn các trạng thái khác không tính.');
add('TC_ADMIN_STATS_004','Xếp hạng năm sản phẩm bán chạy từ đơn hoàn thành','Quản trị – Thống kê','Medium',owners.admin,adminPre,'1. Chuẩn bị đơn hoàn thành có nhiều sản phẩm và số lượng khác nhau.\n2. Mở thống kê và đối chiếu top sản phẩm.','Sản phẩm có tổng số lượng bán khác nhau; bao gồm cùng productId trong nhiều đơn','Danh sách tối đa 5 sản phẩm, nhóm đúng sản phẩm và sắp xếp giảm dần theo số lượng bán; doanh thu dòng dùng đơn giá lúc mua × số lượng.');
add('TC_ADMIN_STATS_005','Top sản phẩm chịu ảnh hưởng bộ lọc ngày','Quản trị – Thống kê','Medium',owners.admin,adminPre,'1. Chuẩn bị sản phẩm bán trong và ngoài khoảng ngày.\n2. Lọc một khoảng chỉ chứa một số đơn hoàn thành.','Khoảng ngày không bao gồm các đơn ngoài kỳ','Top sản phẩm chỉ tổng hợp các đơn hoàn thành nằm trong khoảng được chọn.');

add('TC_ADMIN_AUDIT_001','Ghi nhật ký khi đổi trạng thái đơn','Quản trị – Nhật ký','High',owners.admin,adminPre,'1. Chuyển đơn từ Chờ xác nhận sang Đã xác nhận.\n2. Mở Nhật ký thao tác.','Mã đơn PC000001','Có bản ghi mới chứa người thực hiện, hành động đổi trạng thái, mã đơn, trạng thái trước/sau và thời gian.');
add('TC_ADMIN_AUDIT_002','Ghi nhật ký khi khóa và mở tài khoản','Quản trị – Nhật ký','High',owners.admin,adminPre,'1. Khóa một tài khoản khách.\n2. Mở khóa lại.\n3. Mở Nhật ký thao tác.','Email khách: khach@petcare.vn','Có bản ghi khóa và mở khóa, đúng email đối tượng và người thực hiện.');
add('TC_ADMIN_AUDIT_003','Chỉ admin được xem nhật ký thao tác','Quản trị – Nhật ký','High',owners.admin,'Có token khách hàng và token admin.','1. Gọi GET /api/admin/audit-logs không token.\n2. Gọi bằng token khách.\n3. Gọi bằng token admin.','Endpoint: GET /api/admin/audit-logs','Hai request đầu bị từ chối; request admin trả tối đa 50 bản ghi mới nhất.');
add('TC_ADMIN_AUDIT_004','Sắp xếp nhật ký mới nhất trước và giới hạn 50 bản ghi','Quản trị – Nhật ký','Medium',owners.admin,adminPre,'1. Tạo hơn 50 thao tác được ghi log.\n2. Gọi GET /api/admin/audit-logs.\n3. Đối chiếu thời gian và bản ghi mới nhất.','Tối thiểu 51 thao tác admin','API chỉ trả 50 bản ghi; bản ghi có id mới hơn đứng trước; nội dung được escape an toàn khi hiển thị.');
add('TC_ADMIN_RESET_001','Reset dữ liệu test xóa voucher và nhật ký thao tác','Kiểm thử – Reset dữ liệu','High',owners.admin,'Máy chủ chạy chế độ test; có ít nhất một voucher và một audit log.','1. Gọi POST /api/test/reset.\n2. Gọi GET /api/admin/vouchers và GET /api/admin/audit-logs bằng tài khoản admin.','Một voucher đã tạo; một thao tác admin đã ghi log','Dữ liệu trở về trạng thái khởi tạo đã biết; voucher và nhật ký phát sinh trong lượt trước không còn.','Ca hồi quy cho các bảng dữ liệu được bổ sung.');

if (new Set(cases.map(c => c.id)).size !== cases.length) throw new Error('Trùng testcase ID');
const workbook = await SpreadsheetFile.importXlsx(await FileBlob.load(source));
const sheet = workbook.worksheets.getItem('Template');
const original = sheet.getRange('A2:N121').values;
for (let i = 0; i < original.length; i++) {
  const id = original[i][0];
  const expected = String(original[i][7] || '');
  if (expected.includes('id:userName')) {
    const row = i + 2;
    if (String(id).startsWith('TC_ACC_PROFILE_')) {
      sheet.getRange(`H${row}`).values = [['Ô id:fullname giữ giá trị mới đã lưu; thông báo id:profileMessage xác nhận cập nhật thành công.']];
    } else {
      sheet.getRange(`H${row}`).values = [['id:navOrders và id:navProfile hiển thị sau khi đăng nhập thành công.']];
    }
  }
  if (id === 'TC_ACC_LOGOUT_001' || id === 'TC_ACC_LOGOUT_002' || id === 'TC_ACC_LOGOUT_003') {
    const row = i + 2;
    if (id === 'TC_ACC_LOGOUT_001') {
      sheet.getRange(`F${row}`).values = [['1. Nhấn Đăng xuất một lần.\n2. Xác nhận phiên vẫn còn đăng nhập và nút yêu cầu xác nhận.\n3. Nhấn lại nút để hoàn tất đăng xuất.']];
      sheet.getRange(`H${row}`).values = [['Lần nhấn đầu đổi nhãn nút thành “Xác nhận đăng xuất?” và vẫn giữ phiên đăng nhập. Lần nhấn thứ hai kết thúc phiên và hiển thị liên kết Đăng nhập.']];
    } else if (id === 'TC_ACC_LOGOUT_002') {
      sheet.getRange(`F${row}`).values = [['1. Nhấn Đăng xuất một lần.\n2. Xác nhận tài khoản quản trị vẫn còn phiên và nút yêu cầu xác nhận.\n3. Nhấn lại nút để hoàn tất đăng xuất.']];
      sheet.getRange(`H${row}`).values = [['Lần nhấn đầu chỉ yêu cầu xác nhận. Sau lần nhấn thứ hai, phiên quản trị kết thúc và liên kết Quản trị không còn hiển thị.']];
    } else {
      sheet.getRange(`F${row}`).values = [['1. Nhấn Đăng xuất một lần rồi nhấn lại để kết thúc phiên.\n2. Nhập trực tiếp URL profile.html.']];
    }
  }
}
const mergedOutIds = new Set([
  'TC_ACC_REG_002', 'TC_ACC_REG_017', 'TC_ACC_REG_018', 'TC_ACC_REG_019',
  'TC_ACC_PROFILE_007', 'TC_ACC_PROFILE_008', 'TC_ACC_PROFILE_010', 'TC_ACC_PROFILE_011', 'TC_ACC_PROFILE_012',
  'TC_ADMIN_PRODUCT_007', 'TC_ADMIN_PRODUCT_008', 'TC_ADMIN_PRODUCT_010',
]);
const updatedOriginal = sheet.getRange('A2:N121').values.filter(r => !mergedOutIds.has(r[0]));
const allIds = [...updatedOriginal.map(r => r[0]), ...cases.map(c => c.id)];
if (new Set(allIds).size !== allIds.length) throw new Error('ID testcase mới bị trùng với template gốc');
sheet.getRange(`A2:N${1 + updatedOriginal.length}`).values = updatedOriginal;
const firstRow = 2 + updatedOriginal.length;
const lastRow = firstRow + cases.length - 1;
for (let r = firstRow; r <= lastRow; r++) {
  sheet.getRange('A121:N121').copyTo(sheet.getRange(`A${r}:N${r}`), 'all');
}
const rows = cases.map(c => [c.id,c.title,c.module,c.priority,c.pre,c.steps,c.data,c.expected,'','','','',c.note, c.owner]);
sheet.getRange(`A${firstRow}:N${lastRow}`).values = rows;
if (lastRow < 121) {
  sheet.getRange(`A${lastRow + 1}:N121`).clear('all');
}
sheet.getRange(`A${firstRow}:N${lastRow}`).format.wrapText = true;
sheet.getRange(`A${firstRow}:N${lastRow}`).format.verticalAlignment = 'top';
sheet.getRange(`A${firstRow}:A${lastRow}`).format.horizontalAlignment = 'center';
sheet.getRange(`D${firstRow}:D${lastRow}`).format.horizontalAlignment = 'center';
sheet.getRange(`A${firstRow}:N${lastRow}`).format.autofitRows();
sheet.getRange(`N${firstRow}:N${lastRow}`).format.horizontalAlignment = 'center';
sheet.freezePanes.freezeRows(1);

const assignmentSheet = workbook.worksheets.getItem('Phân công');
const workByOwner = [owners.account, owners.product, owners.voucher, owners.admin];
const addedCounts = Object.fromEntries(workByOwner.map(o => [o, cases.filter(c => c.owner === o).length]));
for (let i = 0; i < workByOwner.length; i++) {
  const row = i + 2;
  const current = assignmentSheet.getRange(`C${row}`).values[0][0] || 0;
  assignmentSheet.getRange(`C${row}`).values = [[current + addedCounts[workByOwner[i]]]];
  const oldArea = assignmentSheet.getRange(`B${row}`).values[0][0] || '';
  const addedArea = i === 0 ? 'Đăng xuất xác nhận' : i === 1 ? 'Danh mục và ảnh sản phẩm' : i === 2 ? 'Voucher quản trị và checkout' : 'Tìm kiếm đơn, lịch sử đơn, thống kê, audit log và reset dữ liệu';
  assignmentSheet.getRange(`B${row}`).values = [[`${oldArea}; ${addedArea}`]];
}
assignmentSheet.getRange('A7:C7').values = [['Lọc cột “Người phụ trách” trong sheet Template để xem testcase được giao. Các cột Kết quả thực tế, Trạng thái, Người thực hiện và Ngày thực hiện để trống cho lần chạy test.']];
assignmentSheet.getRange('A7:C7').format.wrapText = true;
assignmentSheet.getRange('A2:C5').format.autofitRows();
assignmentSheet.getRange('A7:C7').format.rowHeight = 42;
await workbook.recalculate();

const overview = await workbook.inspect({kind:'sheet',include:'id,name'});
console.log(overview.ndjson ?? JSON.stringify(overview));
const preview = await workbook.render({sheetName:'Template',range:`A118:N${Math.min(lastRow,firstRow+2)}`,scale:0.55,format:'png'});
await fs.writeFile(`${outDir}/preview_updated_cases.png`,new Uint8Array(await preview.arrayBuffer()));
const allocationPreview = await workbook.render({sheetName:'Phân công',range:'A1:C7',scale:0.85,format:'png'});
await fs.writeFile(`${outDir}/preview_updated_assignment.png`,new Uint8Array(await allocationPreview.arrayBuffer()));
const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(`${outDir}/testcase_petcare_updated.xlsx`);
console.log(JSON.stringify({added:cases.length,total:120+cases.length,owners:addedCounts,path:`${outDir}/testcase_petcare_updated.xlsx`}));
