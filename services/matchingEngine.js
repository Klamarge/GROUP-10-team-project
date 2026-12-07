// MatchingEngine: pick the best available courier for pending orders
const User = require('../models/user');
const Order = require('../models/order');

// Scoring: +10 for the same zone, more free capacity is better, higher rating is better; full couriers are skipped
function scoreCourier(c, order) {
  const free = c.capacity - Order.activeCount(c.id);
  if (free <= 0) return -1;
  return (c.zone === order.origin_zone ? 10 : 0) + free + c.rating;
}
function bestCourier(order) {
  let best = null, top = -1;
  for (const c of User.couriers()) { const s = scoreCourier(c, order); if (s > top) { top = s; best = c; } }
  return best;
}
// sendPendingOrders(): returns [{order, courier|null}]
const sendPendingOrders = () => Order.listUnassigned().map(order => ({ order, courier: bestCourier(order) }));
module.exports = { bestCourier, sendPendingOrders };
