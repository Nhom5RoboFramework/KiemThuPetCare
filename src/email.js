// Tạo và gửi liên kết xác minh email. Test mode giữ email trong outbox giả lập.
const crypto = require('node:crypto');
const { db } = require('./db');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const RESEND_WAIT_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const testOutbox = new Map();
let transporter;

const sha256 = s => crypto.createHash('sha256').update(String(s || '')).digest('hex');

function taoTokenXacMinh(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const otp = String(crypto.randomInt(100000, 1000000));
  const now = Date.now();
  db.prepare(`INSERT INTO email_verification_tokens (user_id, token_hash, otp_hash, otp_attempts, expires_at, created_at)
    VALUES (?, ?, ?, 0, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET token_hash=excluded.token_hash, otp_hash=excluded.otp_hash, otp_attempts=0, expires_at=excluded.expires_at, created_at=excluded.created_at`)
    .run(userId, sha256(token), sha256(otp), now + TOKEN_TTL_MS, now);
  return { token, otp };
}

function layTokenHopLe(token) {
  return db.prepare(`SELECT u.id, u.email, t.expires_at
    FROM email_verification_tokens t JOIN users u ON u.id = t.user_id
    WHERE t.token_hash = ?`).get(sha256(token));
}

function kiemTraOtp(email, otp) {
  const row = db.prepare(`SELECT u.id, u.email_verified, t.otp_hash, t.otp_attempts, t.expires_at
    FROM email_verification_tokens t JOIN users u ON u.id = t.user_id
    WHERE lower(u.email) = ?`).get(String(email || '').trim().toLowerCase());
  if (!row || row.expires_at <= Date.now()) {
    if (row) xoaToken(row.id);
    return { ok: false, error: 'Mã xác minh không hợp lệ hoặc đã hết hạn.' };
  }
  const given = Buffer.from(sha256(String(otp || '').trim()));
  const expected = Buffer.from(row.otp_hash);
  if (given.length === expected.length && crypto.timingSafeEqual(given, expected)) {
    return { ok: true, id: row.id };
  }
  const attempts = row.otp_attempts + 1;
  if (attempts >= MAX_OTP_ATTEMPTS) {
    xoaToken(row.id);
    return { ok: false, error: 'Bạn đã nhập sai mã quá nhiều lần. Vui lòng yêu cầu gửi lại mã mới.' };
  }
  db.prepare('UPDATE email_verification_tokens SET otp_attempts = ? WHERE user_id = ?').run(attempts, row.id);
  return { ok: false, error: `Mã xác minh không chính xác (còn ${MAX_OTP_ATTEMPTS - attempts} lần thử).` };
}

function xoaToken(userId) {
  db.prepare('DELETE FROM email_verification_tokens WHERE user_id = ?').run(userId);
}

function taoLienKetXacMinh(token) {
  const base = (process.env.APP_BASE_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '');
  return `${base}/xac-minh-email.html?token=${encodeURIComponent(token)}`;
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function taoNoiDungEmailHtml(url, fullname, otp) {
  const safeUrl = escapeHtml(url);
  const greeting = fullname ? `Xin chào <strong>${escapeHtml(fullname)}</strong>,` : 'Xin chào bạn,';
  const otpBlock = otp ? `<p style="margin:0 0 8px;font-size:14px;color:#475569;text-align:center;">Nhập mã xác minh 6 chữ số ngay trên trang đăng ký:</p>
        <div style="text-align:center;margin:12px 0 22px;"><span style="display:inline-block;padding:12px 26px;background:#f0fdfa;border:1.5px dashed #0d9488;border-radius:12px;font-size:28px;font-weight:800;letter-spacing:0.28em;color:#0f766e;">${escapeHtml(otp)}</span></div>` : '';
  return `<!DOCTYPE html>
<html lang="vi"><body style="margin:0;padding:24px;background:#fffaf4;font-family:'Segoe UI',Roboto,Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #fde2c7;">
    <tr>
      <td style="background:linear-gradient(135deg,#0d9488,#0f766e);padding:24px 28px;color:#ffffff;">
        <div style="font-size:22px;font-weight:800;letter-spacing:-0.01em;">🐾 PetCare</div>
        <div style="font-size:13px;opacity:0.9;margin-top:4px;">Siêu thị chăm sóc thú cưng trực tuyến</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">${greeting}</p>
        <p style="margin:0 0 18px;font-size:15px;line-height:1.6;">Cảm ơn bạn đã đăng ký tài khoản tại <strong>PetCare</strong>. Hãy xác minh email để kích hoạt tài khoản của bạn:</p>
        ${otpBlock}
        <p style="margin:0 0 12px;font-size:13px;color:#64748b;text-align:center;">Hoặc nhấn nút bên dưới để xác minh trực tiếp:</p>
        <p style="text-align:center;margin:0 0 22px;">
          <a href="${safeUrl}" style="display:inline-block;padding:12px 26px;background:#0d9488;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:700;font-size:15px;">Xác minh địa chỉ email</a>
        </p>
        <p style="margin:0 0 8px;font-size:13px;color:#64748b;line-height:1.6;">Mã và liên kết có hiệu lực trong vòng <strong>24 giờ</strong> và chỉ sử dụng được một lần.</p>
        <p style="margin:0 0 16px;font-size:13px;color:#64748b;line-height:1.6;">Liên kết dự phòng:<br>
          <a href="${safeUrl}" style="color:#0d9488;word-break:break-all;">${safeUrl}</a>
        </p>
        <hr style="border:0;border-top:1px solid #ece7e1;margin:20px 0;">
        <p style="margin:0;font-size:12px;color:#94a3b8;line-height:1.5;">Nếu bạn không thực hiện yêu cầu đăng ký này, hãy bỏ qua email này. Tài khoản sẽ không được kích hoạt nếu chưa xác minh.</p>
      </td>
    </tr>
  </table>
</body></html>`;
}

async function guiEmailXacMinh(email, url, fullname, otp) {
  if (process.env.NODE_ENV === 'test' && !process.env.SMTP_HOST) {
    testOutbox.set(String(email).toLowerCase(), { url, otp: otp || null });
    return;
  }

  const host = process.env.SMTP_HOST;
  if (!host) {
    if (process.env.NODE_ENV === 'production') throw new Error('Chưa cấu hình máy chủ SMTP.');
    console.log(`Xác minh email cho ${email} — Mã OTP: ${otp || ''} | Liên kết: ${url}`);
    return;
  }

  if (!transporter) {
    const nodemailer = require('nodemailer');
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === 'true',
      ...(process.env.SMTP_USER ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' } } : {}),
    });
  }

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  if (!from) throw new Error('Chưa cấu hình địa chỉ gửi email (SMTP_FROM).');
  await transporter.sendMail({
    from,
    to: email,
    subject: otp ? `Mã xác minh PetCare của bạn: ${otp}` : 'Xác minh địa chỉ email tài khoản PetCare',
    text: `${fullname ? `Xin chào ${fullname},\n\n` : ''}Cảm ơn bạn đã đăng ký PetCare.${otp ? `\nMã xác minh 6 chữ số của bạn: ${otp}\n` : '\n'}Hoặc mở liên kết sau để xác minh email (có hiệu lực 24 giờ, dùng một lần):\n${url}\n\nNếu bạn không đăng ký tài khoản này, vui lòng bỏ qua email.`,
    html: taoNoiDungEmailHtml(url, fullname, otp),
    ...(process.env.NODE_ENV === 'test' ? { headers: { 'X-PetCare-Verification-URL': url, ...(otp ? { 'X-PetCare-Verification-OTP': otp } : {}) } } : {}),
  });
}

function layLienKetTest(email) {
  const item = testOutbox.get(String(email || '').trim().toLowerCase());
  return item ? item.url : null;
}

function layOtpTest(email) {
  const item = testOutbox.get(String(email || '').trim().toLowerCase());
  return item ? item.otp : null;
}

function xoaOutboxTest() {
  testOutbox.clear();
}

module.exports = {
  TOKEN_TTL_MS,
  RESEND_WAIT_MS,
  taoTokenXacMinh,
  layTokenHopLe,
  kiemTraOtp,
  xoaToken,
  taoLienKetXacMinh,
  guiEmailXacMinh,
  layLienKetTest,
  layOtpTest,
  xoaOutboxTest,
};
