// Admin services: ManageAccounts / ManageOrders / Dispatch / AnalyticsService (FR6 / FR7)
const db = require('../db');
const User = require('../models/user');
const Order = require('../models/order');
const Notification = require('../models/notification');
const Log = require('../models/serviceLog');
const Notify = require('./notificationService');
const Dispatch = require('./dispatchScheduler');
const { setStatus } = require('./orderStatus');
const { ApiError } = require('../utils/errors');

const ManageAccounts = {
  // createAccount(courierData, role)
  createAccount(admin, d) {
    if (!d.username || !d.password || String(d.password).length < 6) throw new ApiError(400, 'username and password (>= 6 chars) are required');
    if (!['user', 'courier'].includes(d.role)) throw new ApiError(400, 'role must be user or courier');
    if (User.findByUsername(d.username)) throw new ApiError(409, 'Username already exists');
    const u = User.create({ ...d, capacity: Number(d.capacity) || 5 });
    Log.log(admin.username, 'ManageAccounts.createAccount', `${u.username} (${u.role})`);
    return u;
  },
  // removeAccount() → checkActiveTasks() → deleteRejection() / deletionSuccess()
  removeAccount(admin, id) {
    const u = User.findById(Number(id));
    if (!u) throw new ApiError(404, 'Account not found');
    if (u.role === 'admin') throw new ApiError(403, 'Administrator accounts cannot be deleted');
    const active = u.role === 'courier' ? Order.activeCount(u.id) : Order.openCountForSender(u.id);
    if (active > 0) { Log.log(admin.username, 'ManageAccounts.deleteRejection', u.username); throw new ApiError(409, `Account still has ${active} unprocessed order(s)`, { active }); }
    db.prepare('UPDATE orders SET courier_id = NULL WHERE courier_id = ?').run(u.id);
    db.prepare('DELETE FROM orders WHERE sender_id = ?').run(u.id);   // completed or cancelled orders are cleaned up with the account
    User.remove(u.id);
    Log.log(admin.username, 'ManageAccounts.deletionSuccess', u.username);
    return u;
  }
};

const ManageOrders = {
  viewPendingOrders: () => Order.listUnassigned(),                    // getFailedDispatches()
  // distribution(courierId, orderId) → sendOrdersAssignData() → updateData()
  distribution(admin, orderId, courierId) {
    const o = Order.findById(Number(orderId)), c = User.findById(Number(courierId));
    if (!o) throw new ApiError(404, 'Order not found');
    if (!c || c.role !== 'courier') throw new ApiError(400, 'Invalid courier');
    if (!['awaiting_pickup', 'assigned', 'accepted'].includes(o.status)) throw new ApiError(409, `Cannot assign an order that is ${o.status}`);
    if (Order.activeCount(c.id) >= c.capacity && o.courier_id !== c.id) throw new ApiError(409, 'Courier is at full capacity');
    const upd = setStatus(o, 'assigned', { note: `Manually assigned to ${c.full_name}`, actor: admin.username, extra: { courier_id: c.id, dispatch_failed: 0 } });
    Notify.pushTask(c, upd);
    Log.log(admin.username, 'Dispatch.sendOrdersAssignData', `${o.order_no} -> ${c.username}`);
    return upd;
  },
  // removeOrder() → deleteOrder() → deletionSuccessful()
  removeOrder(admin, id) {
    const o = Order.findById(Number(id));
    if (!o) throw new ApiError(404, 'Order not found');
    if (o.courier_id && Order.ACTIVE.includes(o.status)) Notification.add(o.courier_id, null, 'notify.taskRemoved', o.order_no);
    Order.remove(o.id);
    Log.log(admin.username, 'ManageOrders.removeOrder', o.order_no);
    return o;
  }
};

// getPerformanceData(): dashboard metrics
function getPerformanceData() {
  const one = (sql, ...p) => db.prepare(sql).get(...p);
  const byStatus = db.prepare('SELECT status, COUNT(*) n FROM orders GROUP BY status').all();
  const perDay = db.prepare("SELECT substr(created_at,1,10) d, COUNT(*) n FROM orders GROUP BY d ORDER BY d DESC LIMIT 7").all().reverse();
  const couriers = User.couriers().map(c => ({
    ...c, active: Order.activeCount(c.id),
    delivered: one("SELECT COUNT(*) n FROM orders WHERE courier_id = ? AND status = 'delivered'", c.id).n
  }));
  const total = one('SELECT COUNT(*) n FROM orders').n;
  const delivered = one("SELECT COUNT(*) n FROM orders WHERE status = 'delivered'").n;
  return {
    total, delivered, byStatus, perDay, couriers,
    revenue: one("SELECT COALESCE(SUM(fee),0) s FROM orders WHERE status NOT IN ('awaiting_payment','cancelled')").s,
    failedDispatches: one("SELECT COUNT(*) n FROM orders WHERE status = 'awaiting_pickup' AND courier_id IS NULL").n,
    deliveryRate: total ? Math.round(delivered / total * 100) : 0,
    users: one("SELECT COUNT(*) n FROM users WHERE role = 'user'").n
  };
}
module.exports = { ManageAccounts, ManageOrders, getPerformanceData, runAutoDispatch: a => Dispatch.runAutoDispatch(a) };
