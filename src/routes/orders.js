// Module C/D – Đặt hàng (FR16) và đơn hàng của khách (FR17, FR18).
const { api, HttpError } = require('../router');
const { db, tx } = require('../db');
const { requireAuth } = require('../auth');
const { rules, collect } = require('../validate');
const { bankConfig, formatOrder, cancelAndRestock } = require('../orders');

function calcVoucherDiscount(code, subtotal) {
  const c = String(code || '').trim().toUpperCase();
  if (!c) return { discount: 0, voucher: null };
  const v = db.prepare('SELECT * FROM vouchers WHERE UPPER(code) = ?').get(c);
  if (!v || !v.is_active) throw new HttpError(400, 'Mã giảm giá không tồn tại hoặc đã ngừng áp dụng.');
  if (v.expires_at && new Date(v.expires_at) < new Date()) throw new HttpError(400, 'Mã giảm giá đã hết hạn.');
  if (v.max_uses > 0 && v.used_count >= v.max_uses) throw new HttpError(400, 'Mã giảm giá đã hết lượt sử dụng.');
  if (subtotal < v.min_order) throw new HttpError(400, `Đơn hàng tối thiểu ${v.min_order.toLocaleString('vi-VN')}đ để dùng mã này.`);
  const discount = v.type === 'percent' ? Math.min(subtotal, Math.floor(subtotal * v.value / 100)) : Math.min(subtotal, v.value);
  return { discount, voucher: v };
}

api.get('/api/vouchers', () => {
  const now = new Date();
  const rows = db.prepare('SELECT id, code, type, value, min_order, max_uses, used_count, expires_at FROM vouchers WHERE is_active = 1 ORDER BY id DESC').all();
  return rows
    .filter(v => (!v.expires_at || new Date(v.expires_at) >= now) && (v.max_uses === 0 || v.used_count < v.max_uses))
    .map(v => ({
      id: v.id,
      code: v.code,
      type: v.type,
      value: v.value,
      minOrder: v.min_order,
      maxUses: v.max_uses,
      usedCount: v.used_count,
      remainingUses: v.max_uses > 0 ? Math.max(0, v.max_uses - v.used_count) : null,
      expiresAt: v.expires_at || ''
    }));
});

api.post('/api/vouchers/check', requireAuth, ctx => {
  const subtotal = Number(ctx.body.subtotal || 0);
  const { discount, voucher } = calcVoucherDiscount(ctx.body.code, subtotal);
  return { code: voucher.code, discount, finalTotal: Math.max(0, subtotal - discount) };
});

// FR16 – Đặt hàng: tạo đơn, trừ tồn kho, xóa giỏ trong cùng một giao dịch
api.post('/api/orders', requireAuth, ctx => {
  if (ctx.user && ctx.user.role === 'admin') throw new HttpError(403, 'Tài khoản quản trị không thể thực hiện chức năng mua hàng.');
  const b = ctx.body;
  const errors = collect({
    receiver: rules.receiver(b.receiver),
    phone: rules.phone(b.phone),
    address: rules.address(b.address, true),
    paymentMethod: ['cod', 'bank'].includes(b.paymentMethod) ? undefined : 'Vui lòng chọn phương thức thanh toán.',
  });
  if (errors) throw new HttpError(400, 'Dữ liệu không hợp lệ.', errors);
  if (b.paymentMethod === 'bank' && !bankConfig())
    throw new HttpError(400, 'Cửa hàng chưa hỗ trợ chuyển khoản. Vui lòng chọn thanh toán khi nhận hàng.', { paymentMethod: 'Phương thức chuyển khoản tạm thời không khả dụng.' });

  const selectedIds = Array.isArray(b.productIds)
    ? [...new Set(b.productIds.map(Number).filter(n => Number.isInteger(n) && n > 0))]
    : null;
  if (selectedIds && !selectedIds.length) throw new HttpError(400, 'Vui lòng chọn ít nhất một sản phẩm để đặt hàng.');

  const order = tx(() => {
    // Đọc lại giỏ và tồn kho từ CSDL, không tin dữ liệu từ trình duyệt
    let rows = db.prepare(`SELECT c.product_id, c.quantity, p.name, p.price, p.stock, p.is_active
      FROM cart_items c JOIN products p ON p.id = c.product_id WHERE c.user_id = ? ORDER BY c.id`).all(ctx.user.id);
    if (!rows.length) throw new HttpError(400, 'Giỏ hàng trống.');
    if (selectedIds) {
      const idSet = new Set(selectedIds);
      rows = rows.filter(r => idSet.has(r.product_id));
      if (!rows.length) throw new HttpError(400, 'Không tìm thấy sản phẩm đã chọn trong giỏ hàng.');
    }
    for (const r of rows) {
      if (!r.is_active) throw new HttpError(400, `Sản phẩm "${r.name}" đã ngừng bán.`);
      if (r.quantity > r.stock) throw new HttpError(400, `Sản phẩm "${r.name}" chỉ còn ${r.stock} trong kho.`);
    }
    const subtotal = rows.reduce((s, r) => s + r.price * r.quantity, 0);
    const { discount, voucher } = calcVoucherDiscount(b.voucherCode, subtotal);
    const total = Math.max(0, subtotal - discount);
    const payStatus = total === 0 ? 'paid' : 'unpaid';
    const res = db.prepare('INSERT INTO orders (user_id, status, total, receiver, phone, address, payment_method, payment_status, created_at) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(ctx.user.id, 'pending', total, String(b.receiver).trim(), String(b.phone).trim(), String(b.address).trim(), b.paymentMethod, payStatus, new Date().toISOString());
    if (voucher) db.prepare('UPDATE vouchers SET used_count = used_count + 1 WHERE id = ?').run(voucher.id);
    const id = Number(res.lastInsertRowid);
    db.prepare('UPDATE orders SET code = ? WHERE id = ?').run('PC' + String(id).padStart(6, '0'), id);
    const insI = db.prepare('INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity) VALUES (?,?,?,?,?)');
    const dec = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
    const delC = db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?');
    rows.forEach(r => { insI.run(id, r.product_id, r.name, r.price, r.quantity); dec.run(r.quantity, r.product_id); delC.run(ctx.user.id, r.product_id); });
    return db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  });
  return [201, formatOrder(order, true)];
});

// FR17 – Lịch sử đơn của chính mình, mới nhất trước
api.get('/api/orders', requireAuth, ctx =>
  db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(ctx.user.id).map(o => formatOrder(o, false)));

function ownOrder(ctx) {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(ctx.params.id));
  if (!o) throw new HttpError(404, 'Không tìm thấy đơn hàng.');
  if (o.user_id !== ctx.user.id) throw new HttpError(403, 'Bạn không có quyền xem đơn hàng này.');
  return o;
}
api.get('/api/orders/:id', requireAuth, ctx => formatOrder(ownOrder(ctx), true));

// Khách xác nhận đã chuyển khoản cho đơn thanh toán bằng ngân hàng
api.post('/api/orders/:id/confirm-transfer', requireAuth, ctx => {
  const o = ownOrder(ctx);
  if (o.payment_method !== 'bank') throw new HttpError(400, 'Đơn hàng này không dùng hình thức chuyển khoản.');
  if (o.status === 'cancelled') throw new HttpError(400, 'Đơn hàng đã bị hủy.');
  if (o.payment_status === 'paid') throw new HttpError(400, 'Đơn hàng đã được xác nhận thanh toán.');
  db.prepare("UPDATE orders SET payment_status = 'pending_verify' WHERE id = ?").run(o.id);
  return formatOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(o.id), true);
});

// FR18 – Khách hủy đơn khi còn "Chờ xác nhận"
api.post('/api/orders/:id/cancel', requireAuth, ctx => {
  const o = ownOrder(ctx);
  if (o.status !== 'pending') throw new HttpError(400, 'Chỉ hủy được đơn ở trạng thái "Chờ xác nhận".');
  tx(() => cancelAndRestock(o.id));
  return formatOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(o.id), true);
});
