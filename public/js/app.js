// Tiện ích dùng chung cho mọi trang: gọi API, tiêu đề trang, đăng xuất, định dạng.
(function () {
  // Trình duyệt tự động (Selenium/Robot Framework) bỏ qua hiệu ứng để kiểm thử ổn định.
  if (navigator.webdriver) document.documentElement.classList.add('is-automated');
  const STATUS = { pending: 'Chờ xác nhận', confirmed: 'Đã xác nhận', shipping: 'Đang giao', completed: 'Hoàn thành', cancelled: 'Đã hủy' };
  const PAYMENT_STATUS = { unpaid: 'Chưa thanh toán', pending_verify: 'Chờ xác nhận chuyển khoản', paid: 'Đã thanh toán' };
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => Number(n).toLocaleString('vi-VN') + 'đ';
  const dateText = iso => new Date(iso).toLocaleString('vi-VN');
  const statusBadge = s => `<span class="status st-${s}">${STATUS[s] || s}</span>`;
  const paymentBadge = s => `<span class="status st-pay-${s || 'unpaid'}">${PAYMENT_STATUS[s] || PAYMENT_STATUS.unpaid}</span>`;

  async function call(method, path, body) {
    const token = localStorage.getItem('token');
    let res;
    try {
      res = await fetch(path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    } catch (e) { return { status: 0, data: { error: 'Không kết nối được máy chủ.' } }; }
    let data = {}; try { data = await res.json(); } catch (e) {}
    if (res.status === 401 && token) { localStorage.removeItem('token'); } // token hết hạn hoặc không hợp lệ
    return { status: res.status, data };
  }

  // Gắn lỗi theo từng ô: phần tử có id "<tênTrường>Error"
  function setErrors(fields, errors, prefix) {
    fields.forEach(f => { const el = $((prefix || '') + f + 'Error'); if (el) el.textContent = (errors && errors[f]) || ''; });
  }
  function setMsg(id, text) { const el = $(id); if (el) el.textContent = text || ''; }

  let user = null;
  async function loadUser() {
    if (!localStorage.getItem('token')) return null;
    const r = await call('GET', '/api/me');
    return r.status === 200 ? r.data : null;
  }
  async function refreshCartCount() {
    const el = $('cartCount'); if (!el) return;
    if (!user) { el.textContent = '0'; return; }
    const r = await call('GET', '/api/cart');
    const next = String(r.status === 200 ? r.data.count : '0');
    const changed = el.textContent !== next;
    el.textContent = next;
    if (changed && next !== '0') { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  }
  async function refreshNotifications() {
    if (!user) return;
    const setBadge = (el, n) => {
      if (!el) return;
      const prev = Number(el.textContent || 0);
      el.hidden = n <= 0;
      el.textContent = n > 99 ? '99+' : String(n);
      if (n > 0 && n !== prev) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    };
    if (user.role === 'admin') {
      const r = await call('GET', '/api/admin/orders');
      if (r.status !== 200) return;
      const n = (r.data || []).filter(o => o.status === 'pending' || (o.status !== 'cancelled' && o.paymentStatus === 'pending_verify')).length;
      setBadge($('adminNotifCount'), n);
      setBadge($('tabOrderNotifCount'), n);
      return;
    }
    const r = await call('GET', '/api/orders');
    if (r.status !== 200) return;
    const orders = r.data || [];
    const key = 'petcare_seen_orders_' + user.id;
    const page = location.pathname.split('/').pop() || 'index.html';
    const sig = o => `${o.status}:${o.paymentStatus || 'unpaid'}`;
    const current = Object.fromEntries(orders.map(o => [o.id, sig(o)]));
    let seen = null;
    try { seen = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
    if (page === 'orders.html' || !seen) {
      try { localStorage.setItem(key, JSON.stringify(current)); } catch {}
      setBadge($('orderNotifCount'), 0);
      return;
    }
    let unread = 0, dirty = false;
    orders.forEach(o => {
      const s = sig(o);
      if (seen[o.id]) { if (seen[o.id] !== s) unread++; }
      else if (o.status !== 'pending' || o.paymentStatus === 'paid') unread++;
      else { seen[o.id] = s; dirty = true; }
    });
    if (dirty) try { localStorage.setItem(key, JSON.stringify(seen)); } catch {}
    setBadge($('orderNotifCount'), unread);
  }
  function logout() { localStorage.removeItem('token'); location.href = 'login.html'; }
  function goLogin() { location.href = 'login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search); }

  const LOGO_IMG = '<img src="images/logo-petcare.png" alt="PetCare">';

  function renderHeader() {
    const h = $('site-header'); if (!h) return;
    const isAdmin = user && user.role === 'admin';
    const auth = user
      ? `${!isAdmin ? '<a href="orders.html" id="navOrders">Đơn hàng <span class="badge badge-alert" id="orderNotifCount" hidden>0</span></a>' : ''}
         <a href="profile.html" id="navProfile">Hồ sơ</a>
         ${isAdmin ? '<a href="admin.html" id="navAdmin">Quản trị <span class="badge badge-alert" id="adminNotifCount" hidden>0</span></a>' : ''}
         <button class="link-btn" id="logoutButton" type="button">Đăng xuất</button>`
      : `<a href="login.html" id="navLogin">Đăng nhập</a><a href="register.html" id="navRegister">Đăng ký</a>`;
    h.innerHTML = `<header class="header"><div class="header-inner">
      <a class="logo" href="index.html" id="logo"><span class="logo-mark">${LOGO_IMG}</span></a>
      <nav class="nav"><a href="index.html" id="navProducts">Sản phẩm</a>
        ${!isAdmin ? '<a href="cart.html" id="navCart">Giỏ hàng <span class="badge" id="cartCount">0</span></a>' : ''}${auth}</nav></div></header>`;
    const page = location.pathname.split('/').pop() || 'index.html';
    h.querySelectorAll('.nav a').forEach(a => { if (a.getAttribute('href') === page) a.setAttribute('aria-current', 'page'); });
    const header = h.querySelector('.header');
    const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    const lb = $('logoutButton');
    if (lb) lb.addEventListener('click', () => {
      if (lb.dataset.armed !== '1') { lb.dataset.armed = '1'; lb.textContent = 'Xác nhận đăng xuất?'; return; }
      logout();
    });
  }

  // Hiệu ứng giao diện: footer, nút lên đầu trang.
  function enhanceUI() {
    const page = location.pathname.split('/').pop() || 'index.html';
    if (page === 'index.html' && !document.querySelector('.footer') && document.querySelector('main')) {
      const f = document.createElement('footer');
      f.className = 'footer';
      f.innerHTML = `<div class="footer-inner"><div class="footer-brand"><span class="logo-mark">${LOGO_IMG}</span><small>Chăm sóc thú cưng mỗi ngày</small></div>
        <div class="footer-note"><div>Địa chỉ: Số 32 đường Nguyễn Văn Linh, phường Xuân Hòa, tỉnh Phú Thọ</div><div>© ${new Date().getFullYear()} PetCare · Siêu thị thú cưng trực tuyến</div></div></div>`;
      document.querySelector('main').after(f);
    }
    if (!document.documentElement.classList.contains('is-automated')) {
      const top = document.createElement('button');
      top.type = 'button'; top.className = 'back-to-top'; top.setAttribute('aria-label', 'Lên đầu trang');
      top.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>';
      top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
      document.body.appendChild(top);
      const toggleTop = () => top.classList.toggle('show', window.scrollY > 480);
      window.addEventListener('scroll', toggleTop, { passive: true }); toggleTop();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enhanceUI); else enhanceUI();

  const ready = (async () => {
    user = await loadUser();
    renderHeader();
    await Promise.all([refreshCartCount(), refreshNotifications()]);
    if (user && !navigator.webdriver) {
      setInterval(() => { if (!document.hidden) refreshNotifications(); }, 20000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshNotifications(); });
    }
    return user;
  })();

  function cooldown(btn, seconds, label) {
    clearInterval(btn._cdTimer);
    if (seconds <= 0) { btn.disabled = false; btn.textContent = label; return; }
    let left = seconds;
    btn.disabled = true; btn.textContent = `Gửi lại sau ${left}s`;
    btn._cdTimer = setInterval(() => {
      if (--left <= 0) { clearInterval(btn._cdTimer); btn.disabled = false; btn.textContent = label; }
      else btn.textContent = `Gửi lại sau ${left}s`;
    }, 1000);
  }

  function renderBankBox(el, order, onUpdated) {
    if (!el) return;
    if (!order || !order.bankInfo || order.status === 'cancelled' || order.paymentStatus === 'paid') { el.innerHTML = ''; return; }
    const b = order.bankInfo;
    el.innerHTML = `<div class="bank-box">
      <img class="bank-qr" src="${esc(b.qrUrl)}" alt="Mã VietQR thanh toán đơn ${esc(b.content)}">
      <div class="bank-info">
        <h3>Chuyển khoản VietQR ${paymentBadge(order.paymentStatus)}</h3>
        <p>Ngân hàng: <b>${esc(b.bankCode)}</b></p>
        <p>Số tài khoản: <b>${esc(b.accountNo)}</b> <button class="btn btn-outline btn-sm copy-btn" type="button" data-copy="${esc(b.accountNo)}">Sao chép</button></p>
        <p>Chủ tài khoản: <b>${esc(b.accountName)}</b></p>
        <p>Số tiền: <b style="color:var(--orange)">${money(b.amount)}</b></p>
        <p>Nội dung chuyển khoản: <b>${esc(b.content)}</b> <button class="btn btn-outline btn-sm copy-btn" type="button" data-copy="${esc(b.content)}">Sao chép</button></p>
        <div class="alert" id="bankPayError"></div>
        <div class="success" id="bankPaySuccess">${order.paymentStatus === 'pending_verify' ? 'Bạn đã báo chuyển khoản. Cửa hàng sẽ kiểm tra và xác nhận sớm.' : ''}</div>
        ${order.paymentStatus === 'unpaid' ? '<button class="btn btn-sm" id="confirmTransferButton" type="button">Tôi đã chuyển khoản</button>' : ''}
      </div>
    </div>`;
    el.querySelectorAll('.copy-btn').forEach(btn => btn.addEventListener('click', () => {
      navigator.clipboard?.writeText(btn.dataset.copy).catch(() => {});
      btn.textContent = 'Đã chép'; setTimeout(() => { btn.textContent = 'Sao chép'; }, 1500);
    }));
    const cb = el.querySelector('#confirmTransferButton');
    if (cb) cb.addEventListener('click', async () => {
      cb.disabled = true; cb.textContent = 'Đang gửi...';
      const r = await call('POST', `/api/orders/${order.id}/confirm-transfer`);
      if (r.status === 200) {
        renderBankBox(el, r.data, onUpdated);
        if (onUpdated) onUpdated(r.data);
      } else {
        cb.disabled = false; cb.textContent = 'Tôi đã chuyển khoản';
        const err = el.querySelector('#bankPayError'); if (err) err.textContent = r.data.error || 'Không cập nhật được.';
      }
    });
  }

  window.PetCare = {
    $, esc, money, dateText, statusBadge, paymentBadge, renderBankBox, STATUS, PAYMENT_STATUS, call, setErrors, setMsg, cooldown, ready, refreshCartCount, refreshNotifications, logout,
    user: () => user,
    async requireLogin() { const u = await ready; if (!u) { goLogin(); return null; } return u; },
    async requireAdmin() {
      const u = await this.requireLogin(); if (!u) return null;
      if (u.role !== 'admin') { const m = $('forbidden'); if (m) m.style.display = 'block'; const c = $('adminContent'); if (c) c.style.display = 'none'; return null; }
      return u;
    },
  };
})();
