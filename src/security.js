// Băm mật khẩu (scrypt) và token đăng nhập (HS256) bằng module crypto có sẵn.
const crypto = require('crypto');

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const DEV_SECRET = 'petcare-dev-secret-doi-khi-trien-khai';
// Các chuỗi mẫu đã công khai trong repo, không được dùng khi triển khai thật.
const PLACEHOLDER_SECRETS = new Set([DEV_SECRET, 'thay-doi-chuoi-bi-mat-nay-khi-trien-khai', 'secret', 'changeme', 'your-secret']);

if (IS_PRODUCTION) {
  const s = process.env.JWT_SECRET || '';
  if (!s) throw new Error('Thiếu biến môi trường JWT_SECRET khi chạy production.');
  if (PLACEHOLDER_SECRETS.has(s.trim().toLowerCase()) || s.length < 32)
    throw new Error('JWT_SECRET đang là giá trị mẫu hoặc quá ngắn (cần ≥ 32 ký tự ngẫu nhiên). Tạo bằng: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'base64url\'))"');
}
const SECRET = process.env.JWT_SECRET || DEV_SECRET;
const TOKEN_TTL_SECONDS = 2 * 60 * 60; // 2 giờ

function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(pw, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const test = crypto.scryptSync(pw, salt, 32);
  const real = Buffer.from(hash, 'hex');
  return test.length === real.length && crypto.timingSafeEqual(test, real);
}

const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
function sign(payload) {
  const head = b64({ alg: 'HS256', typ: 'JWT' });
  const body = b64({ ...payload, exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS });
  const sig = crypto.createHmac('sha256', SECRET).update(`${head}.${body}`).digest('base64url');
  return `${head}.${body}.${sig}`;
}
function verify(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const sig = crypto.createHmac('sha256', SECRET).update(`${parts[0]}.${parts[1]}`).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(parts[2]);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    if (!p.exp || p.exp < Math.floor(Date.now() / 1000)) return null;
    return p;
  } catch { return null; }
}

module.exports = { hashPassword, verifyPassword, sign, verify };
