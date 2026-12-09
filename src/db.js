// Cơ sở dữ liệu SQLite (module có sẵn của Node: node:sqlite). Không cần cài thêm gói nào.
const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');
const { hashPassword } = require('./security');

const DB_FILE = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'petcare.db');
if (DB_FILE !== ':memory:') fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fullname TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer','admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','locked')),
  email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0,1)),
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES categories(id),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK (price > 0),
  stock INTEGER NOT NULL CHECK (stock >= 0),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS cart_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  UNIQUE (user_id, product_id)
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','shipping','completed','cancelled')),
  total INTEGER NOT NULL,
  receiver TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cod','bank')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','pending_verify','paid')),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS vouchers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('fixed','percent')),
  value INTEGER NOT NULL CHECK (value > 0),
  min_order INTEGER NOT NULL DEFAULT 0,
  max_uses INTEGER NOT NULL DEFAULT 0,
  used_count INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  user_email TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  target TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  product_id INTEGER NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  unit_price INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity >= 1)
);
`);

// Nâng cấp database đã tạo từ phiên bản trước: tài khoản mẫu/cũ được xem là đã xác minh.
const userColumns = db.prepare('PRAGMA table_info(users)').all();
if (!userColumns.some(column => column.name === 'email_verified')) {
  db.exec('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1 CHECK (email_verified IN (0,1))');
}
const orderCols = db.prepare('PRAGMA table_info(orders)').all();
if (!orderCols.some(c => c.name === 'payment_status')) {
  db.exec("ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','pending_verify','paid'))");
}

db.exec(`
CREATE TABLE IF NOT EXISTS email_verification_tokens (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  otp_hash TEXT NOT NULL DEFAULT '',
  otp_attempts INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
`);
const tokenCols = db.prepare('PRAGMA table_info(email_verification_tokens)').all();
if (!tokenCols.some(c => c.name === 'otp_hash')) db.exec("ALTER TABLE email_verification_tokens ADD COLUMN otp_hash TEXT NOT NULL DEFAULT ''");
if (!tokenCols.some(c => c.name === 'otp_attempts')) db.exec('ALTER TABLE email_verification_tokens ADD COLUMN otp_attempts INTEGER NOT NULL DEFAULT 0');

// Chạy nhiều lệnh trong một giao dịch: lỗi thì hoàn tác toàn bộ.
function tx(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

const CATEGORIES = ['Thức ăn', 'Đồ chơi', 'Phụ kiện', 'Chăm sóc sức khỏe', 'Quần áo'];
// [danh mục (1-5), tên, mô tả, biểu tượng, giá, tồn kho, đang bán]
const PRODUCTS = [
  [1, 'Thức ăn hạt cho chó', 'Hạt dinh dưỡng đầy đủ cho chó trưởng thành, túi 1 kg.', '🍖', 150000, 50, 1],
  [1, 'Pate cho mèo', 'Pate cá ngừ mềm mịn, lon 85 g.', '🐟', 35000, 100, 1],
  [1, 'Xương gặm sạch răng', 'Xương gặm giúp làm sạch răng cho chó.', '🦴', 45000, 80, 1],
  [1, 'Thức ăn hạt cho mèo', 'Hạt cho mèo mọi lứa tuổi, túi 1 kg.', '🥫', 180000, 40, 1],
  [1, 'Bánh thưởng cho chó', 'Bánh thưởng huấn luyện vị thịt gà.', '🍪', 60000, 60, 1],
  [2, 'Bóng cao su cho chó', 'Bóng cao su bền, nảy tốt.', '🎾', 40000, 70, 1],
  [2, 'Cần câu lông cho mèo', 'Cần câu lông vũ kích thích mèo vận động.', '🪶', 55000, 45, 1],
  [2, 'Chuột bông cho mèo', 'Chuột bông nhồi catnip.', '🐭', 30000, 90, 1],
  [2, 'Dây kéo co', 'Dây kéo co bằng sợi bông cho chó.', '🪢', 50000, 35, 1],
  [2, 'Cào móng mèo', 'Tấm cào móng bằng bìa carton nén.', '🐱', 120000, 25, 1],
  [3, 'Dây dắt thú cưng', 'Dây dắt dài 1,5 m, có đệm tay.', '🦮', 90000, 60, 1],
  [3, 'Vòng cổ có chuông', 'Vòng cổ điều chỉnh được, kèm chuông nhỏ.', '🔔', 45000, 80, 1],
  [3, 'Bát ăn inox', 'Bát inox chống trượt, dung tích 500 ml.', '🥣', 70000, 55, 1],
  [3, 'Túi vận chuyển', 'Túi vận chuyển thoáng khí cho chó mèo nhỏ.', '🧳', 350000, 15, 1],
  [3, 'Ổ nằm êm', 'Ổ nằm lót bông mềm, giặt được.', '🛏️', 260000, 20, 1],
  [4, 'Sữa tắm thú cưng', 'Sữa tắm dịu nhẹ, chai 300 ml.', '🧴', 95000, 50, 1],
  [4, 'Lược chải lông', 'Lược chải lông rụng, cán cầm êm.', '🪮', 65000, 65, 1],
  [4, 'Kéo cắt móng', 'Kéo cắt móng chuyên dụng, có khóa an toàn.', '✂️', 80000, 40, 1],
  [4, 'Viên tẩy giun', 'Viên tẩy giun định kỳ, hộp 4 viên.', '💊', 110000, 30, 1],
  [5, 'Áo hoodie cho chó', 'Áo hoodie giữ ấm mùa đông.', '👕', 130000, 30, 1],
  [5, 'Áo len cho mèo', 'Áo len cổ tròn (tạm hết hàng).', '🧥', 120000, 0, 1],
  [5, 'Áo mưa cho chó', 'Mẫu cũ, đã ngừng bán.', '☔', 100000, 10, 0],
];

function seedDefaultVoucher(now) {
  db.prepare('INSERT OR IGNORE INTO vouchers (code, type, value, min_order, max_uses, expires_at, is_active, created_at) VALUES (?,?,?,?,?,?,1,?)')
    .run('PETFIX10', 'fixed', 10000, 0, 0, '', now || new Date().toISOString());
}

const IS_TEST_ENV = process.env.NODE_ENV === 'test' || process.env.ENABLE_TEST_API === '1';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Tài khoản demo có mật khẩu công khai trong README: chỉ tạo ở môi trường phát triển/kiểm thử.
// Production: chỉ tạo quản trị viên đầu tiên từ ADMIN_EMAIL / ADMIN_PASSWORD do người triển khai đặt.
function seedUsers(now) {
  const insU = db.prepare('INSERT INTO users (fullname, email, phone, address, password_hash, role, status, email_verified, created_at) VALUES (?,?,?,?,?,?,?,?,?)');
  if (IS_PRODUCTION) {
    const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = String(process.env.ADMIN_PASSWORD || '');
    if (!email || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      console.warn('Production: chưa tạo tài khoản quản trị. Đặt ADMIN_EMAIL và ADMIN_PASSWORD (≥ 8 ký tự, có chữ và số) rồi khởi động lại.');
      return;
    }
    if (db.prepare('SELECT 1 FROM users WHERE lower(email) = ?').get(email)) {
      console.warn(`Production: email ${email} đã tồn tại, không tạo thêm tài khoản quản trị.`);
      return;
    }
    insU.run('Quản trị viên', email, '', '', hashPassword(password), 'admin', 'active', 1, now);
    return;
  }
  insU.run('Quản trị viên', 'admin@petcare.vn', '0900000000', '1 Đường Láng, Hà Nội', hashPassword('Admin123'), 'admin', 'active', 1, now);
  insU.run('Nguyễn Văn A', 'khach@petcare.vn', '0912345678', '12 Nguyễn Trãi, Hà Nội', hashPassword('Khach123'), 'customer', 'active', 1, now);
  insU.run('Tài Khoản Bị Khóa', 'khoa@petcare.vn', '0987654321', '', hashPassword('Khoa1234'), 'customer', 'locked', 1, now);
}

function seed() {
  const now = new Date().toISOString();
  seedUsers(now);
  const insC = db.prepare('INSERT INTO categories (name) VALUES (?)');
  CATEGORIES.forEach(c => insC.run(c));
  const insP = db.prepare('INSERT INTO products (category_id, name, description, image, price, stock, is_active, created_at) VALUES (?,?,?,?,?,?,?,?)');
  PRODUCTS.forEach((p, i) => insP.run(p[0], p[1], p[2], p[3], p[4], p[5], p[6], new Date(Date.now() - (PRODUCTS.length - i) * 60000).toISOString()));
  if (!IS_TEST_ENV) seedDefaultVoucher(now);
}

// Xóa sạch dữ liệu và nạp lại dữ liệu mẫu (dùng cho kiểm thử và lần chạy đầu).
function reset() {
  tx(() => {
    ['order_items', 'orders', 'cart_items', 'email_verification_tokens', 'products', 'categories', 'users', 'vouchers', 'audit_logs'].forEach(t => db.exec(`DELETE FROM ${t}`));
    db.exec("DELETE FROM sqlite_sequence");
    seed();
  });
}

const countOf = t => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
if (countOf('users') === 0 && countOf('products') === 0) reset();
else {
  // Production đã có dữ liệu nhưng chưa có quản trị viên (lần đầu thiếu ADMIN_*): tạo khi đã cấu hình.
  if (IS_PRODUCTION && !db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get()) seedUsers(new Date().toISOString());
  if (!IS_TEST_ENV && countOf('vouchers') === 0) seedDefaultVoucher();
}

module.exports = { db, tx, reset };
