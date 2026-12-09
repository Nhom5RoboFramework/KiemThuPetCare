// Module D – Quản trị (FR19–FR24).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { api, HttpError } = require('../router');
const { db, tx } = require('../db');
const { requireAdmin } = require('../auth');
const { collect, isInt } = require('../validate');
const { STATUS_TEXT, PAYMENT_STATUS_TEXT, TRANSITIONS, formatOrder, cancelAndRestock } = require('../orders');

function logAudit(ctx, action, target, detail = '') {
  db.prepare('INSERT INTO audit_logs (user_id, user_email, action, target, detail, created_at) VALUES (?,?,?,?,?,?)')
    .run(ctx.user?.id || null, ctx.user?.email || '', action, String(target), String(detail), new Date().toISOString());
}

function productErrors(b) {
  const name = String(b.name ?? '').trim();
  return collect({
    name: !name ? 'Vui lòng nhập tên sản phẩm.' : (name.length < 2 || name.length > 100 ? 'Tên sản phẩm phải từ 2 đến 100 ký tự.' : undefined),
    price: b.price === undefined || b.price === '' || !isInt(b.price) || Number(b.price) <= 0 ? 'Giá phải là số nguyên lớn hơn 0.' : undefined,
    stock: b.stock === undefined || b.stock === '' || !isInt(b.stock) || Number(b.stock) < 0 ? 'Tồn kho phải là số nguyên không âm.' : undefined,
    categoryId: db.prepare('SELECT 1 FROM categories WHERE id = ?').get(Number(b.categoryId)) ? undefined : 'Vui lòng chọn danh mục.',
  });
}
const adminProduct = p => ({ id: p.id, name: p.name, description: p.description, image: p.image, price: p.price, stock: p.stock, categoryId: p.category_id, category: p.category, isActive: !!p.is_active });
const listProducts = () => db.prepare('SELECT p.*, c.name AS category FROM products p JOIN categories c ON c.id = p.category_id ORDER BY p.id DESC').all().map(adminProduct);

api.get('/api/admin/products', requireAdmin, () => listProducts());

// FR19 – Thêm sản phẩm
api.post('/api/admin/products', requireAdmin, ctx => {
  const b = ctx.body, errors = productErrors(b);
  if (errors) throw new HttpError(400, 'Dữ liệu không hợp lệ.', errors);
  const r = db.prepare('INSERT INTO products (category_id, name, description, image, price, stock, is_active, created_at) VALUES (?,?,?,?,?,?,1,?)')
    .run(Number(b.categoryId), String(b.name).trim(), String(b.description ?? '').trim(), String(b.image ?? '🐾'), Number(b.price), Number(b.stock), new Date().toISOString());
  return [201, adminProduct(db.prepare('SELECT p.*, c.name AS category FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?').get(Number(r.lastInsertRowid)))];
});

// FR20 – Sửa sản phẩm
api.put('/api/admin/products/:id', requireAdmin, ctx => {
  const id = Number(ctx.params.id), b = ctx.body;
  const cur = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!cur) throw new HttpError(404, 'Không tìm thấy sản phẩm.');
  const errors = productErrors(b);
  if (errors) throw new HttpError(400, 'Dữ liệu không hợp lệ.', errors);
  const active = b.isActive === undefined ? cur.is_active : (b.isActive ? 1 : 0);
  db.prepare('UPDATE products SET category_id=?, name=?, description=?, image=?, price=?, stock=?, is_active=? WHERE id=?')
    .run(Number(b.categoryId), String(b.name).trim(), String(b.description ?? cur.description).trim(), String(b.image ?? cur.image), Number(b.price), Number(b.stock), active, id);
  return adminProduct(db.prepare('SELECT p.*, c.name AS category FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?').get(id));
});

api.put('/api/admin/products/:id/toggle', requireAdmin, ctx => {
  const id = Number(ctx.params.id);
  const cur = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!cur) throw new HttpError(404, 'Không tìm thấy sản phẩm.');
  const next = cur.is_active ? 0 : 1;
  db.prepare('UPDATE products SET is_active = ? WHERE id = ?').run(next, id);
  return adminProduct(db.prepare('SELECT p.*, c.name AS category FROM products p JOIN categories c ON c.id = p.category_id WHERE p.id = ?').get(id));
});

// FR20 – Xóa sản phẩm: đã có trong đơn thì chỉ ẩn
api.delete('/api/admin/products/:id', requireAdmin, ctx => {
  const id = Number(ctx.params.id);
  if (!db.prepare('SELECT 1 FROM products WHERE id = ?').get(id)) throw new HttpError(404, 'Không tìm thấy sản phẩm.');
  if (db.prepare('SELECT 1 FROM order_items WHERE product_id = ?').get(id)) {
    db.prepare('UPDATE products SET is_active = 0 WHERE id = ?').run(id);
    return { hidden: true, message: 'Sản phẩm đã có trong đơn hàng nên được ẩn thay vì xóa.' };
  }
  tx(() => { db.prepare('DELETE FROM cart_items WHERE product_id = ?').run(id); db.prepare('DELETE FROM products WHERE id = ?').run(id); });
  return { hidden: false, message: 'Đã xóa sản phẩm.' };
});

// FR21 – Xem, lọc đơn
api.get('/api/admin/orders', requireAdmin, ctx => {
  const st = ctx.query.status;
  if (st && !STATUS_TEXT[st]) throw new HttpError(400, 'Trạng thái không hợp lệ.');
  const q = String(ctx.query.q || '').trim().toLowerCase();
  const sql = `SELECT o.*, u.fullname AS customer_name, u.email AS customer_email FROM orders o JOIN users u ON u.id = o.user_id ${st ? 'WHERE o.status = ?' : ''} ORDER BY o.id DESC`;
  let rows = (st ? db.prepare(sql).all(st) : db.prepare(sql).all()).map(o => formatOrder(o, false));
  if (q) rows = rows.filter(o => o.code.toLowerCase().includes(q) || (o.customerName || '').toLowerCase().includes(q) || (o.customerEmail || '').toLowerCase().includes(q));
  return rows;
});
api.get('/api/admin/orders/:id', requireAdmin, ctx => {
  const o = db.prepare('SELECT o.*, u.fullname AS customer_name, u.email AS customer_email FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ?').get(Number(ctx.params.id));
  if (!o) throw new HttpError(404, 'Không tìm thấy đơn hàng.');
  return formatOrder(o, true);
});

// FR22 – Đổi trạng thái đơn theo đúng luồng
api.put('/api/admin/orders/:id/status', requireAdmin, ctx => {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(ctx.params.id));
  if (!o) throw new HttpError(404, 'Không tìm thấy đơn hàng.');
  const next = ctx.body.status;
  if (!STATUS_TEXT[next]) throw new HttpError(400, 'Trạng thái không hợp lệ.');
  if (!TRANSITIONS[o.status].includes(next))
    throw new HttpError(400, `Không thể chuyển từ "${STATUS_TEXT[o.status]}" sang "${STATUS_TEXT[next]}".`);
  tx(() => {
    if (next === 'cancelled') cancelAndRestock(o.id);
    else if (next === 'completed') db.prepare("UPDATE orders SET status = 'completed', payment_status = 'paid' WHERE id = ?").run(o.id);
    else db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(next, o.id);
  });
  logAudit(ctx, 'Đổi trạng thái đơn', o.code, `${STATUS_TEXT[o.status]} -> ${STATUS_TEXT[next]}`);
  return formatOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(o.id), true);
});

api.put('/api/admin/orders/:id/payment', requireAdmin, ctx => {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(ctx.params.id));
  if (!o) throw new HttpError(404, 'Không tìm thấy đơn hàng.');
  if (o.status === 'cancelled') throw new HttpError(400, 'Không thể cập nhật thanh toán cho đơn đã hủy.');
  const next = ctx.body.paymentStatus;
  if (!['paid', 'unpaid'].includes(next)) throw new HttpError(400, 'Trạng thái thanh toán không hợp lệ.');
  const current = o.payment_status || 'unpaid';
  // Đơn hoàn thành luôn được coi là đã thanh toán: không cho chuyển ngược về "Chưa thanh toán".
  if (o.status === 'completed' && next !== 'paid') throw new HttpError(400, 'Đơn đã hoàn thành luôn ở trạng thái đã thanh toán, không thể chuyển về chưa thanh toán.');
  if (current === next) throw new HttpError(400, `Đơn hàng đã ở trạng thái "${PAYMENT_STATUS_TEXT[next]}".`);
  db.prepare('UPDATE orders SET payment_status = ? WHERE id = ?').run(next, o.id);
  logAudit(ctx, 'Cập nhật thanh toán', o.code, `${PAYMENT_STATUS_TEXT[o.payment_status || 'unpaid']} -> ${PAYMENT_STATUS_TEXT[next]}`);
  return formatOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(o.id), true);
});

// FR23 – Khóa, mở tài khoản
const userRow = u => ({ id: u.id, fullname: u.fullname, email: u.email, phone: u.phone, role: u.role, status: u.status, emailVerified: Boolean(u.email_verified), createdAt: u.created_at });
api.get('/api/admin/users', requireAdmin, () => db.prepare('SELECT * FROM users ORDER BY id').all().map(userRow));
api.get('/api/admin/users/:id/orders', requireAdmin, ctx => {
  const id = Number(ctx.params.id);
  const u = db.prepare('SELECT id, fullname, email FROM users WHERE id = ?').get(id);
  if (!u) throw new HttpError(404, 'Không tìm thấy tài khoản.');
  const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(id).map(o => formatOrder(o, false));
  return { user: u, orders };
});
api.put('/api/admin/users/:id/status', requireAdmin, ctx => {
  const id = Number(ctx.params.id), st = ctx.body.status;
  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!u) throw new HttpError(404, 'Không tìm thấy tài khoản.');
  if (!['active', 'locked'].includes(st)) throw new HttpError(400, 'Trạng thái không hợp lệ.');
  if (id === ctx.user.id) throw new HttpError(400, 'Không thể tự khóa tài khoản của chính mình.');
  db.prepare('UPDATE users SET status = ?, failed_attempts = 0, locked_until = 0 WHERE id = ?').run(st, id);
  logAudit(ctx, st === 'locked' ? 'Khóa tài khoản' : 'Mở khóa tài khoản', u.email);
  return userRow(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
});

// FR24 – Thống kê (hỗ trợ lọc ngày & top sản phẩm)
api.get('/api/admin/stats', requireAdmin, ctx => {
  const from = String(ctx.query.from || '').trim(), to = String(ctx.query.to || '').trim();
  const conds = [], args = [];
  if (from) { conds.push("date(created_at) >= date(?)"); args.push(from); }
  if (to) { conds.push("date(created_at) <= date(?)"); args.push(to); }
  const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
  const byStatus = {};
  Object.keys(STATUS_TEXT).forEach(s => { byStatus[s] = 0; });
  db.prepare(`SELECT status, COUNT(*) AS n FROM orders ${where} GROUP BY status`).all(...args).forEach(r => { byStatus[r.status] = r.n; });
  const revWhere = conds.length ? where + " AND status = 'completed'" : "WHERE status = 'completed'";
  const revenue = db.prepare(`SELECT COALESCE(SUM(total), 0) AS s FROM orders ${revWhere}`).get(...args).s;
  const topWhere = conds.length ? 'WHERE ' + conds.map(c => c.replace('created_at', 'o.created_at')).join(' AND ') + " AND o.status = 'completed'" : "WHERE o.status = 'completed'";
  const topProducts = db.prepare(`SELECT oi.product_name AS name, SUM(oi.quantity) AS sold, SUM(oi.unit_price * oi.quantity) AS revenue
    FROM order_items oi JOIN orders o ON o.id = oi.order_id ${topWhere}
    GROUP BY oi.product_id, oi.product_name ORDER BY sold DESC LIMIT 5`).all(...args);
  return { ordersByStatus: byStatus, totalOrders: Object.values(byStatus).reduce((a, b) => a + b, 0), revenue, topProducts };
});

// Nhật ký kiểm toán (Audit Logs)
api.get('/api/admin/audit-logs', requireAdmin, () =>
  db.prepare('SELECT id, user_email AS userEmail, action, target, detail, created_at AS createdAt FROM audit_logs ORDER BY id DESC LIMIT 50').all()
);

// Quản lý danh mục
function categoryErrors(name, excludeId = null) {
  const n = String(name ?? '').trim();
  if (!n) return { name: 'Vui lòng nhập tên danh mục.' };
  if (n.length < 2 || n.length > 50) return { name: 'Tên danh mục phải từ 2 đến 50 ký tự.' };
  // SQLite's built-in LOWER() only folds ASCII without the ICU extension.
  // Compare normalized Unicode names in JavaScript so Vietnamese letters
  // such as Đ/đ are treated as the same category name.
  const normalized = n.toLocaleLowerCase('vi');
  const dup = db.prepare(`SELECT id, name FROM categories ${excludeId ? 'WHERE id != ?' : ''}`)
    .all(...(excludeId ? [excludeId] : []))
    .some(row => row.name.toLocaleLowerCase('vi') === normalized);
  if (dup) return { name: 'Danh mục này đã tồn tại.' };
  return null;
}

api.get('/api/admin/categories', requireAdmin, () =>
  db.prepare('SELECT c.id, c.name, COUNT(p.id) AS productCount FROM categories c LEFT JOIN products p ON p.category_id = c.id GROUP BY c.id ORDER BY c.id').all()
);

api.post('/api/admin/categories', requireAdmin, ctx => {
  const errors = categoryErrors(ctx.body.name);
  if (errors) throw new HttpError(400, 'Dữ liệu không hợp lệ.', errors);
  const name = String(ctx.body.name).trim();
  const r = db.prepare('INSERT INTO categories (name) VALUES (?)').run(name);
  return [201, { id: Number(r.lastInsertRowid), name, productCount: 0 }];
});

api.put('/api/admin/categories/:id', requireAdmin, ctx => {
  const id = Number(ctx.params.id);
  const cur = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  if (!cur) throw new HttpError(404, 'Không tìm thấy danh mục.');
  const errors = categoryErrors(ctx.body.name, id);
  if (errors) throw new HttpError(400, 'Dữ liệu không hợp lệ.', errors);
  const name = String(ctx.body.name).trim();
  db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(name, id);
  const count = db.prepare('SELECT COUNT(*) AS n FROM products WHERE category_id = ?').get(id).n;
  return { id, name, productCount: count };
});

api.delete('/api/admin/categories/:id', requireAdmin, ctx => {
  const id = Number(ctx.params.id);
  if (!db.prepare('SELECT 1 FROM categories WHERE id = ?').get(id)) throw new HttpError(404, 'Không tìm thấy danh mục.');
  const used = db.prepare('SELECT 1 FROM products WHERE category_id = ?').get(id);
  if (used) throw new HttpError(400, 'Không thể xóa danh mục đang có sản phẩm.');
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  return { message: 'Đã xóa danh mục.' };
});

// Upload ảnh sản phẩm (base64 -> public/uploads/)
const UPLOADS_DIR = path.join(__dirname, '..', '..', 'public', 'uploads');
function hasValidImageMagic(buf, ext) {
  if (ext === 'png') return buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (ext === 'jpg') return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (ext === 'gif') return buf.length >= 6 && ['GIF87a', 'GIF89a'].includes(buf.subarray(0, 6).toString('ascii'));
  if (ext === 'webp') return buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  return false;
}
api.post('/api/admin/upload', requireAdmin, ctx => {
  const dataUrl = String(ctx.body.data ?? '');
  const m = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) throw new HttpError(400, 'Định dạng ảnh không hợp lệ (chỉ hỗ trợ PNG, JPG, WEBP, GIF).');
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 3 * 1024 * 1024) throw new HttpError(400, 'Ảnh quá lớn (tối đa 3MB).');
  if (!hasValidImageMagic(buf, ext)) throw new HttpError(400, 'Nội dung ảnh không khớp với định dạng khai báo.');
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buf);
  return [201, { url: `/uploads/${filename}` }];
});

// Quản lý Voucher / Khuyến mãi
// Ngày hết hạn dạng YYYY-MM-DD và phải là ngày có thật (chặn 2026-02-30, chuỗi rác -> Invalid Date).
function isValidDateOnly(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return !Number.isNaN(d.getTime()) && d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
// Ô để trống được hiểu là 0; còn lại phải là số nguyên không âm hữu hạn.
const nonNegInt = v => (v === undefined || v === null || String(v).trim() === '') ? 0 : (isInt(v) && Number(v) >= 0 && Number.isSafeInteger(Number(v)) ? Number(v) : NaN);

function parseVoucher(b, excludeId) {
  const code = String(b.code || '').trim().toUpperCase();
  const type = b.type === 'percent' ? 'percent' : 'fixed';
  const value = Number(b.value), minOrder = nonNegInt(b.minOrder), maxUses = nonNegInt(b.maxUses);
  const expiresAt = String(b.expiresAt || '').trim();
  const dup = excludeId
    ? db.prepare('SELECT 1 FROM vouchers WHERE UPPER(code)=? AND id<>?').get(code, excludeId)
    : db.prepare('SELECT 1 FROM vouchers WHERE UPPER(code)=?').get(code);
  const errors = collect({
    code: !code || code.length < 3 || code.length > 30 ? 'Mã voucher phải từ 3 đến 30 ký tự.' : (!/^[A-Z0-9_-]+$/.test(code) ? 'Mã voucher chỉ gồm chữ không dấu, số, dấu gạch ngang hoặc gạch dưới.' : (dup ? 'Mã voucher đã tồn tại.' : undefined)),
    value: !isInt(b.value) || value <= 0 || !Number.isSafeInteger(value) || (type === 'percent' && value > 100) ? (type === 'percent' ? 'Phần trăm giảm phải từ 1 đến 100.' : 'Số tiền giảm phải lớn hơn 0.') : undefined,
    minOrder: Number.isNaN(minOrder) ? 'Đơn tối thiểu phải là số nguyên không âm.' : undefined,
    maxUses: Number.isNaN(maxUses) ? 'Lượt dùng tối đa phải là số nguyên không âm (0 = không giới hạn).' : undefined,
    expiresAt: expiresAt && !isValidDateOnly(expiresAt) ? 'Ngày hết hạn không hợp lệ (định dạng YYYY-MM-DD).' : undefined,
  });
  if (errors) throw new HttpError(400, 'Dữ liệu không hợp lệ.', errors);
  return { code, type, value, minOrder, maxUses, expiresAt };
}

api.get('/api/admin/vouchers', requireAdmin, () => db.prepare('SELECT * FROM vouchers ORDER BY id DESC').all());

api.post('/api/admin/vouchers', requireAdmin, ctx => {
  const v = parseVoucher(ctx.body);
  const r = db.prepare('INSERT INTO vouchers (code, type, value, min_order, max_uses, expires_at, is_active, created_at) VALUES (?,?,?,?,?,?,1,?)')
    .run(v.code, v.type, v.value, v.minOrder, v.maxUses, v.expiresAt, new Date().toISOString());
  return [201, db.prepare('SELECT * FROM vouchers WHERE id = ?').get(Number(r.lastInsertRowid))];
});

api.put('/api/admin/vouchers/:id', requireAdmin, ctx => {
  const id = Number(ctx.params.id);
  if (!db.prepare('SELECT 1 FROM vouchers WHERE id = ?').get(id)) throw new HttpError(404, 'Không tìm thấy voucher.');
  const v = parseVoucher(ctx.body, id);
  db.prepare('UPDATE vouchers SET code=?, type=?, value=?, min_order=?, max_uses=?, expires_at=? WHERE id=?')
    .run(v.code, v.type, v.value, v.minOrder, v.maxUses, v.expiresAt, id);
  return db.prepare('SELECT * FROM vouchers WHERE id = ?').get(id);
});

api.put('/api/admin/vouchers/:id/toggle', requireAdmin, ctx => {
  const id = Number(ctx.params.id);
  const v = db.prepare('SELECT * FROM vouchers WHERE id = ?').get(id);
  if (!v) throw new HttpError(404, 'Không tìm thấy voucher.');
  db.prepare('UPDATE vouchers SET is_active = ? WHERE id = ?').run(v.is_active ? 0 : 1, id);
  return db.prepare('SELECT * FROM vouchers WHERE id = ?').get(id);
});

api.delete('/api/admin/vouchers/:id', requireAdmin, ctx => {
  const id = Number(ctx.params.id);
  if (!db.prepare('SELECT 1 FROM vouchers WHERE id = ?').get(id)) throw new HttpError(404, 'Không tìm thấy voucher.');
  db.prepare('DELETE FROM vouchers WHERE id = ?').run(id);
  return { message: 'Đã xóa voucher.' };
});
