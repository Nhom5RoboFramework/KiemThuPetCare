import fs from 'node:fs/promises';
const base = 'http://localhost:3101';
const results = [];
async function request(method, path, body, token) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await fetch(base + path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  let data = {};
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
}
async function check(name, fn) {
  try { const detail = await fn(); results.push({ name, status: 'PASS', detail: detail || '' }); }
  catch (e) { results.push({ name, status: 'FAIL', detail: e.message }); }
}
function equal(actual, expected, label) { if (actual !== expected) throw new Error(`${label}: expected ${expected}, got ${actual}`); }
function ok(value, label) { if (!value) throw new Error(label); }

await request('POST','/api/test/reset',{});
const adminLogin = await request('POST','/api/auth/login',{email:'admin@petcare.vn',password:'Admin123'});
const customerLogin = await request('POST','/api/auth/login',{email:'khach@petcare.vn',password:'Khach123'});
const admin = adminLogin.data.token, customer = customerLogin.data.token;
ok(admin && customer, 'Could not log in seeded users');

let categoryId;
await check('Tạo danh mục hợp lệ và chặn tên trùng', async () => {
  const created = await request('POST','/api/admin/categories',{name:'Đồ dùng test'} ,admin);
  equal(created.status,201,'create category'); categoryId=created.data.id;
  const duplicate = await request('POST','/api/admin/categories',{name:'đỒ DÙNG TEST'},admin);
  equal(duplicate.status,400,'duplicate category');
  return 'create=201, duplicate=400';
});
await check('Xóa danh mục trống', async () => {
  const r=await request('DELETE',`/api/admin/categories/${categoryId}`,undefined,admin);
  equal(r.status,200,'delete empty category'); return 'delete=200';
});

for (const [code,type,value,expected] of [['SMOKEFIX','fixed',10000,90000],['SMOKEPCT','percent',20,80000]]) {
  await check(`Tạo và tính voucher ${type}`, async () => {
    const created=await request('POST','/api/admin/vouchers',{code,type,value,minOrder:50000,maxUses:0},admin);
    equal(created.status,201,'create voucher');
    const checked=await request('POST','/api/vouchers/check',{code:code.toLowerCase(),subtotal:100000},customer);
    equal(checked.status,200,'check voucher'); equal(checked.data.finalTotal,expected,'final total');
    return `check=200, finalTotal=${expected}`;
  });
}
await check('Từ chối voucher dưới mức đơn tối thiểu',async()=>{
  const r=await request('POST','/api/vouchers/check',{code:'SMOKEFIX',subtotal:49999},customer);
  equal(r.status,400,'minimum order'); return 'check=400';
});
await check('Từ chối voucher hết hạn và voucher đã tắt',async()=>{
  await request('POST','/api/admin/vouchers',{code:'SMOKEEXP',type:'fixed',value:1000,expiresAt:'2000-01-01'},admin);
  const expired=await request('POST','/api/vouchers/check',{code:'SMOKEEXP',subtotal:10000},customer);
  equal(expired.status,400,'expired voucher');
  await request('PUT','/api/admin/vouchers/1/toggle',{},admin);
  const disabled=await request('POST','/api/vouchers/check',{code:'SMOKEFIX',subtotal:100000},customer);
  equal(disabled.status,400,'disabled voucher'); return 'expired=400, disabled=400';
});
await check('Tạo đơn tính giảm giá từ dữ liệu máy chủ và tăng lượt dùng',async()=>{
  await request('POST','/api/admin/vouchers',{code:'SMOKEONE',type:'fixed',value:5000,maxUses:1},admin);
  const cart=await request('POST','/api/cart',{productId:2,quantity:2},customer); equal(cart.status,201,'add cart');
  const placed=await request('POST','/api/orders',{receiver:'Khách PetCare',phone:'0901234567',address:'123 Đường ABC, Quận 1',paymentMethod:'cod',voucherCode:'SMOKEONE'},customer);
  equal(placed.status,201,'place order'); equal(placed.data.total,65000,'server-calculated discounted total');
  const exhausted=await request('POST','/api/vouchers/check',{code:'SMOKEONE',subtotal:100000},customer);
  equal(exhausted.status,400,'max uses'); return `order total=${placed.data.total}; exhausted=400`;
});
await check('Tìm đơn, xem chi tiết và lịch sử đơn người dùng',async()=>{
  const list=await request('GET','/api/admin/orders?q=PC000001',undefined,admin); equal(list.status,200,'search');
  ok(list.data.length===1,'order search returned unexpected count');
  const detail=await request('GET',`/api/admin/orders/${list.data[0].id}`,undefined,admin); equal(detail.status,200,'detail');
  ok(detail.data.items?.length===1,'order detail item missing');
  const history=await request('GET','/api/admin/users/2/orders',undefined,admin); equal(history.status,200,'user order history');
  ok(history.data.orders.length===1,'user history missing order'); return 'search/detail/history=200';
});
await check('Ghi audit log khi đổi trạng thái đơn và xem top sản phẩm',async()=>{
  const orderList=await request('GET','/api/admin/orders',undefined,admin); const id=orderList.data[0].id;
  const status=await request('PUT',`/api/admin/orders/${id}/status`,{status:'confirmed'},admin); equal(status.status,200,'change status');
  const logs=await request('GET','/api/admin/audit-logs',undefined,admin); equal(logs.status,200,'audit logs');
  ok(logs.data.some(l=>l.target==='PC000001'),'status change absent from audit log');
  const stats=await request('GET','/api/admin/stats?from=2000-01-01&to=2100-01-01',undefined,admin); equal(stats.status,200,'stats');
  ok(Array.isArray(stats.data.topProducts),'top products missing'); return 'status/audit/stats=200';
});

let uploaded;
await check('Upload PNG và phục vụ ảnh tĩnh',async()=>{
  const data='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/pWQAAAAASUVORK5CYII=';
  const up=await request('POST','/api/admin/upload',{data},admin); equal(up.status,201,'upload'); uploaded=up.data.url;
  const imageRes=await fetch(base+uploaded); equal(imageRes.status,200,'static image');
  return `${uploaded} served as ${imageRes.headers.get('content-type')}`;
});
await check('Chặn upload khi chưa đăng nhập',async()=>{
  const r=await request('POST','/api/admin/upload',{data:'data:image/png;base64,AAAA'}); equal(r.status,401,'unauthenticated upload'); return 'upload=401';
});
if (uploaded) await fs.unlink(`D:/PetCare/petcare/public${uploaded}`);

await check('Reset xóa voucher và audit log của lượt test',async()=>{
  const beforeV=await request('GET','/api/admin/vouchers',undefined,admin); const beforeL=await request('GET','/api/admin/audit-logs',undefined,admin);
  ok(beforeV.data.length>0 && beforeL.data.length>0,'test records not present before reset');
  await request('POST','/api/test/reset',{});
  const afterLogin=await request('POST','/api/auth/login',{email:'admin@petcare.vn',password:'Admin123'});
  const freshAdmin=afterLogin.data.token;
  const afterV=await request('GET','/api/admin/vouchers',undefined,freshAdmin); const afterL=await request('GET','/api/admin/audit-logs',undefined,freshAdmin);
  equal(afterV.data.length,0,'vouchers after reset'); equal(afterL.data.length,0,'audit logs after reset');
  return 'voucher and audit log tables empty';
});

console.log(JSON.stringify(results,null,2));
console.log(`SUMMARY ${results.filter(r=>r.status==='PASS').length}/${results.length} passed`);
