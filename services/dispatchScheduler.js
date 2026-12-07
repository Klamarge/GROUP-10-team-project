// DispatchScheduler: auto-dispatch and courier task flow (FR4 / FR5)
const Order = require('../models/order');
const Log = require('../models/serviceLog');
const Notify = require('./notificationService');
const Notification = require('../models/notification');
const Matching = require('./matchingEngine');
const { setStatus } = require('./orderStatus');
const { ApiError } = require('../utils/errors');

// Auto-dispatch: hand every awaiting-pickup order to MatchingEngine; unmatched orders are marked dispatch_failed for the admin
function runAutoDispatch(actor = 'system') {
  const results = Matching.sendPendingOrders();
  let assigned = 0, failed = 0;
  for (const { order, courier } of results) {
    if (!courier) { Order.update(order.id, { dispatch_failed: 1 }); failed++; continue; }
    setStatus(order, 'assigned', { note: `Auto-assigned to ${courier.full_name}`, actor, extra: { courier_id: courier.id, dispatch_failed: 0 } });
    Notify.pushTask(courier, order); assigned++;
  }
  Log.log(actor, 'DispatchScheduler.processingResult', `assigned=${assigned} failed=${failed}`);
  return { assigned, failed };
}

// getPendingTasks(): the courier's current tasks (in progress and recently completed)
function getPendingTasks(courier) {
  Log.log(courier.username, 'DispatchScheduler.getPendingTasks', '');
  return Order.listByCourier(courier.id);
}

// Four courier actions, one button each (meets the "within 3 clicks" requirement)
const ACTIONS = {
  accept:           { from: 'assigned',         to: 'accepted',         method: 'confirmAcceptance' },
  pickup:           { from: 'accepted',         to: 'in_transit',       method: 'changeToInTransit' },
  out_for_delivery: { from: 'in_transit',       to: 'out_for_delivery', method: 'updateStatus' },
  deliver:          { from: 'out_for_delivery', to: 'delivered',        method: 'updateStatus' }
};
const confirmAcceptance = (courier, id) => updateStatus(courier, id, 'accept');
function updateStatus(courier, orderId, action) {
  const a = ACTIONS[action];
  if (!a) throw new ApiError(400, 'Unknown action');
  const order = Order.findById(Number(orderId));
  if (!order || order.courier_id !== courier.id) throw new ApiError(404, 'Task not found');
  if (order.status !== a.from) throw new ApiError(409, `Order is ${order.status}, expected ${a.from}`);
  Log.log(courier.username, `DispatchScheduler.${a.method}`, `${order.order_no} ${a.from}->${a.to}`);
  return setStatus(order, a.to, { note: `By ${courier.full_name}`, actor: courier.username });
}
module.exports = { runAutoDispatch, getPendingTasks, confirmAcceptance, updateStatus, ACTIONS };
