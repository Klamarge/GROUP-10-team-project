// State machine: every status change goes through here (event + order update + notify the sender)
const Order = require('../models/order');
const Notification = require('../models/notification');
const Log = require('../models/serviceLog');

const FLOW = ['awaiting_payment', 'awaiting_pickup', 'assigned', 'accepted', 'in_transit', 'out_for_delivery', 'delivered'];

function setStatus(order, status, { note = '', actor = 'system', extra = {}, notify = true } = {}) {
  const updated = Order.update(order.id, { status, ...extra });
  Order.addEvent(order.id, status, note, actor);
  if (notify) Notification.add(order.sender_id, order.id, `status.${status}`, `${order.order_no} · ${order.tracking_no}`);
  Log.log(actor, 'setStatus', `${order.order_no} -> ${status}`);
  return updated;
}
module.exports = { FLOW, setStatus };
