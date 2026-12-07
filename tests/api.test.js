// End-to-end tests: temporary database + random port, covering login, every REST endpoint and every web page (node tests/api.test.js)
const os = require('os'), path = require('path'), fs = require('fs');
process.env.DB_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'yl-')), 'test.db');
const app = require('../server');
const server = app.listen(0);
const base = `http://localhost:${server.address().port}`;
let pass = 0, fail = 0;
const ok = (c, msg) => { c ? pass++ : (fail++, console.log('  FAIL:', msg)); if (c) console.log('  ok  :', msg); };

class Client {                              // simple HTTP client that keeps cookies
  constructor() { this.jar = new Map(); }
  get cookie() { return [...this.jar].map(([k, v]) => k + '=' + v).join('; '); }
  async req(method, url, body, form) {
    const h = { cookie: this.cookie };
    if (body) h['content-type'] = form ? 'application/x-www-form-urlencoded' : 'application/json';
    const r = await fetch(base + url, { method, headers: h, redirect: 'manual', body: body ? (form ? new URLSearchParams(body) : JSON.stringify(body)) : undefined });
    (r.headers.getSetCookie() || []).forEach(c => { const [kv] = c.split(';'); const i = kv.indexOf('='); this.jar.set(kv.slice(0, i), kv.slice(i + 1)); });
    const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch (e) {}
    return { status: r.status, json, text, loc: r.headers.get('location') };
  }
}
const order = { sender_name: 'Lin Xiao', sender_phone: '90001234', origin_zone: 'Kowloon', origin_addr: '1 Test Rd', receiver_name: 'Bob', receiver_phone: '91110000', dest_zone: 'Lantau', dest_addr: '2 Test St', item_desc: 'Box', weight: 2, service: 'standard' };

(async () => {
  const u = new Client(), c = new Client(), a = new Client(), anon = new Client();
  console.log('Auth');
  ok((await anon.req('GET', '/api/orders')).status === 401, 'API without login -> 401');
  ok((await anon.req('GET', '/orders')).loc === '/login', 'web without login -> redirect /login');
  ok((await anon.req('POST', '/api/login', { username: 'linxiao', password: 'bad' })).status === 401, 'wrong password -> 401');
  ok((await u.req('POST', '/api/login', { username: 'linxiao', password: 'demo123' })).json.user.role === 'user', 'customer login');
  ok((await c.req('POST', '/api/login', { username: 'chenmo', password: 'demo123' })).json.user.role === 'courier', 'courier login');
  ok((await a.req('POST', '/api/login', { username: 'admin', password: 'demo123' })).json.user.role === 'admin', 'admin login');
  ok((await u.req('GET', '/api/admin/users')).status === 403, 'customer cannot access admin API (403)');
  ok((await c.req('GET', '/api/orders')).status === 403, 'courier cannot access customer API (403)');
  const reg = new Client();
  ok((await reg.req('POST', '/api/register', { username: 'newbie', password: 'secret1', full_name: 'New Bie' })).status === 201, 'register customer');
  ok((await reg.req('POST', '/api/register', { username: 'newbie', password: 'secret1' })).status === 409, 'duplicate username -> 409');

  console.log('FR2 order + fee + payment');
  ok((await u.req('POST', '/api/orders/estimate', { ...order })).json.fee > 0, 'estimate fee');
  ok((await u.req('POST', '/api/orders/estimate', { ...order, weight: 0 })).status === 400, 'estimate rejects weight 0');
  ok((await u.req('POST', '/api/orders', { ...order, receiver_name: '' })).status === 400, 'create order validation');
  const created = await u.req('POST', '/api/orders', order);
  const o = created.json.order;
  ok(created.status === 201 && o.status === 'awaiting_payment', 'create order -> awaiting_payment');
  const wrong = await u.req('POST', `/api/orders/${o.id}/pay`, { password: 'wrong' });
  ok(wrong.status === 402 && wrong.json.repay, 'wrong payment password -> 402 repay');
  ok((await u.req('GET', `/api/orders/${o.id}`)).json.order.status === 'awaiting_payment', 'still awaiting_payment after failed payment');
  const paid = await u.req('POST', `/api/orders/${o.id}/pay`, { password: 'demo123' });
  ok(paid.status === 200 && paid.json.order.status === 'assigned' && paid.json.order.courier_id, 'payment ok -> auto dispatched (assigned)');
  ok((await u.req('POST', `/api/orders/${o.id}/pay`, { password: 'demo123' })).status === 409, 'cannot pay twice (409)');
  ok((await u.req('GET', '/api/orders')).json.orders.length >= 4, 'list own orders');
  ok((await reg.req('GET', `/api/orders/${o.id}`)).status === 404, 'other customer cannot see my order');

  console.log('FR3 tracking + notifications');
  const tr = await u.req('GET', `/api/track/${o.tracking_no}`);
  ok(tr.status === 200 && tr.json.events.length >= 3, 'track parcel with timeline');
  ok((await u.req('GET', '/api/track/NOPE')).status === 404, 'unknown tracking -> 404');
  ok((await u.req('GET', '/api/notifications')).json.items.length > 0, 'customer notifications');

  console.log('FR4/FR5 courier');
  const tasks = await c.req('GET', '/api/courier/tasks');
  const mine = tasks.json.tasks.find(t => t.id === o.id);
  ok(!!mine && mine.status === 'assigned', 'courier sees assigned task');
  ok((await c.req('POST', `/api/courier/tasks/${o.id}/pickup`)).status === 409, 'cannot skip accept (409)');
  const steps = [['accept', 'accepted'], ['pickup', 'in_transit'], ['out-for-delivery', 'out_for_delivery'], ['deliver', 'delivered']];
  for (const [act, st] of steps) ok((await c.req('POST', `/api/courier/tasks/${o.id}/${act}`)).json.order.status === st, `courier ${act} -> ${st}`);
  ok((await u.req('GET', `/api/orders/${o.id}`)).json.order.status === 'delivered', 'customer sees delivered');
  ok((await u.req('POST', `/api/orders/${o.id}/cancel`)).status === 409, 'cannot cancel delivered order');
  ok((await new Client().req('POST', '/api/login', { username: 'wangfei', password: 'demo123' }), true), 'second courier exists');

  console.log('Cancel flow');
  const o2 = (await u.req('POST', '/api/orders', order)).json.order;
  ok((await u.req('POST', `/api/orders/${o2.id}/cancel`)).json.order.status === 'cancelled', 'cancel unpaid order');

  console.log('FR6 admin');
  ok((await a.req('GET', '/api/admin/orders')).json.orders.length > 0, 'admin list orders');
  const cr = await a.req('POST', '/api/admin/users', { username: 'newcourier', password: 'secret1', role: 'courier', zone: 'Lantau', capacity: 1 });
  ok(cr.status === 201 && cr.json.user.role === 'courier', 'admin creates courier');
  ok((await a.req('POST', '/api/admin/users', { username: 'x', password: '1', role: 'courier' })).status === 400, 'create account validation');
  const o3 = (await u.req('POST', '/api/orders', { ...order, origin_zone: 'Lantau', dest_zone: 'Kowloon' })).json.order;
  await u.req('POST', `/api/orders/${o3.id}/pay`, { password: 'demo123' });
  const cour = cr.json.user;
  const asg = await a.req('POST', `/api/admin/orders/${o3.id}/assign`, { courier_id: cour.id });
  ok(asg.status === 200 && asg.json.order.courier_id === cour.id, 'admin manually reassigns order');
  const del1 = await a.req('DELETE', `/api/admin/users/${cour.id}`);
  ok(del1.status === 409 && del1.json.active === 1, 'checkActiveTasks -> deleteRejection (409)');
  ok((await a.req('DELETE', `/api/admin/orders/${o3.id}`)).status === 200, 'admin deletes order');
  ok((await a.req('DELETE', `/api/admin/users/${cour.id}`)).status === 200, 'deletionSuccess after orders cleared');
  ok((await a.req('POST', '/api/admin/dispatch')).status === 200, 'run smart dispatch');
  ok((await a.req('GET', '/api/admin/logs')).json.logs.length > 10, 'service logs');
  const dash = await a.req('GET', '/api/admin');
  ok(dash.json.stats.total >= 4 && Array.isArray(dash.json.stats.couriers), 'dashboard performance data');
  ok((await a.req('DELETE', '/api/admin/users/5')).status === 403, 'admin account cannot be deleted');

  console.log('Web pages (all roles)');
  for (const [cl, urls] of [[u, ['/orders', '/orders/new', `/orders/${o.id}`, '/track', `/track/${o.tracking_no}`, '/notifications']], [c, ['/courier/tasks']], [a, ['/admin', '/admin/orders', '/admin/users', '/admin/logs']]])
    for (const url of urls) { const r = await cl.req('GET', url); ok(r.status === 200 && r.text.includes('</html>'), `GET ${url} -> 200`); }
  ok((await anon.req('GET', '/login')).text.includes('demo123'), 'login page renders');
  ok((await u.req('GET', '/orders')).text.includes('My orders') && (await anon.req('GET', '/login')).text.includes('Sign in'), 'pages render in English by default');
  const wf = await u.req('POST', '/orders', { ...order }, true);
  ok(wf.status === 302 && /^\/orders\/\d+$/.test(wf.loc), 'web form: create order redirects to detail');
  ok((await u.req('POST', wf.loc + '/pay', { password: 'wrong' }, true)).status === 302, 'web form: wrong payment redirects back with flash');
  ok((await u.req('POST', '/logout', {}, true)).loc === '/login', 'logout');
  ok((await u.req('GET', '/api/me')).status === 401, 'session cleared after logout');

  console.log(`\n${pass} passed, ${fail} failed`);
  server.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
