// Dùng chung cho khách hàng và admin: định dạng đơn, thông tin VietQR, hoàn tồn kho.
const { db } = require('./db');

const STATUS_TEXT = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', shipping: 'Đang giao', completed: 'Hoàn thành', cancelled: 'Đã hủy' };
const PAYMENT_STATUS_TEXT = { unpaid: 'Chưa thanh toán', pending_verify: 'Chờ xác nhận chuyển khoản', paid: 'Đã thanh toán' };
// Luồng hợp lệ (mục 4.2 của tài liệu thiết kế)
const TRANSITIONS = { pending: ['confirmed', 'cancelled'], confirmed: ['shipping', 'cancelled'], shipping: ['completed'], completed: [], cancelled: [] };

// Thông tin ngân hàng nhận tiền. Môi trường phát triển/kiểm thử dùng tài khoản minh họa;
// production bắt buộc cấu hình BANK_CODE/BANK_ACCOUNT/BANK_OWNER, nếu thiếu thì tắt chuyển khoản.
function bankConfig() {
  const env = k => String(process.env[k] || '').trim();
  if (process.env.NODE_ENV === 'production') {
    if (!env('BANK_CODE') || !env('BANK_ACCOUNT') || !env('BANK_OWNER')) return null;
    return { bankCode: env('BANK_CODE'), accountNo: env('BANK_ACCOUNT'), accountName: env('BANK_OWNER') };
  }
  return { bankCode: env('BANK_CODE') || 'MB', accountNo: env('BANK_ACCOUNT') || '0123456789', accountName: env('BANK_OWNER') || 'PETCARE STORE' };
}

function bankTransferInfo(o) {
  const cfg = bankConfig();
  if (!cfg) return null;
  const { bankCode, accountNo, accountName } = cfg;
  const content = o.code || '';
  const qrUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(accountNo)}-compact2.png?amount=${encodeURIComponent(o.total)}&addInfo=${encodeURIComponent(content)}&accountName=${encodeURIComponent(accountName)}`;
  return { bankCode, accountNo, accountName, amount: o.total, content, qrUrl };
}

function formatOrder(o, withItems) {
  const payStatus = o.payment_status || 'unpaid';
  const out = {
    id: o.id, code: o.code, status: o.status, statusText: STATUS_TEXT[o.status],
    total: o.total, receiver: o.receiver, phone: o.phone, address: o.address,
    paymentMethod: o.payment_method, paymentStatus: payStatus, paymentStatusText: PAYMENT_STATUS_TEXT[payStatus],
    codAmount: payStatus === 'paid' ? 0 : o.total,
    createdAt: o.created_at,
  };
  if (o.customer_name !== undefined) { out.customerName = o.customer_name; out.customerEmail = o.customer_email; }
  if (withItems) {
    out.items = db.prepare('SELECT product_id AS productId, product_name AS name, unit_price AS price, quantity FROM order_items WHERE order_id = ? ORDER BY id').all(o.id).map(i => ({ ...i, lineTotal: i.price * i.quantity }));
    if (o.payment_method === 'bank' && o.total > 0) {
      const info = bankTransferInfo(o);
      if (info) out.bankInfo = info;
    }
  }
  return out;
}
// Hủy đơn: đổi trạng thái và hoàn lại tồn kho (gọi trong giao dịch)
function cancelAndRestock(orderId) {
  const items = db.prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?').all(orderId);
  const up = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
  items.forEach(i => up.run(i.quantity, i.product_id));
  db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(orderId);
}
module.exports = { STATUS_TEXT, PAYMENT_STATUS_TEXT, TRANSITIONS, bankConfig, formatOrder, cancelAndRestock };
