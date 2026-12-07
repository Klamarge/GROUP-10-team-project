// OrderController (business layer in the UML): createOrder / confirmOrder / verifyPayment / getTrackingDetails
const Order = require('../models/order');
const User = require('../models/user');
const Log = require('../models/serviceLog');
const Price = require('./priceService');
const Payment = require('./paymentService');
const Notify = require('./notificationService');
const Dispatch = require('./dispatchScheduler');
const { setStatus } = require('./orderStatus');
const cfg = require('../config');
const { ApiError } = require('../utils/errors');

const REQUIRED = ['sender_name', 'sender_phone', 'origin_zone', 'origin_addr', 'receiver_name', 'receiver_phone', 'dest_zone', 'dest_addr', 'weight', 'service'];

// calculateFee() → PriceService.getCost() → returnFee() → displayPrice()
function calculateFee(user, input) {
  const fee = Price.returnFee(input, user.username);
  if (fee === null) throw new ApiError(400, 'Invalid weight (0-50 kg), zone or service');
  return fee;
}
// Internal: load the order and check ownership
function own(user, id) {
  const o = Order.findById(Number(id));
  if (!o || (user.role !== 'admin' && o.sender_id !== user.id)) throw new ApiError(404, 'Order not found');
  return o;
}
// createOrder(): validate, calculate the fee, save as awaiting_payment
function createOrder(user, b) {
  const miss = REQUIRED.filter(k => !String(b[k] ?? '').trim());
  if (miss.length) throw new ApiError(400, 'Missing fields: ' + miss.join(', '));
  const fee = calculateFee(user, b);
  const order = Order.create({ ...b, weight: Number(b.weight), fee, sender_id: user.id });
  Order.addEvent(order.id, 'awaiting_payment', 'Order created', user.username);
  Log.log(user.username, 'OrderController.createOrder', `${order.order_no} fee=${fee}`);
  return order;
}
// confirmOrder() → requestPaymentChannel() → showPaymentUI()
function confirmOrder(user, id) {
  const o = own(user, id);
  if (o.status !== 'awaiting_payment') throw new ApiError(409, 'Order is not awaiting payment');
  Log.log(user.username, 'OrderController.confirmOrder', o.order_no);
  return Payment.requestPaymentChannel(o);
}
// verifyPayment(authData) alt: success -> paymentSuccessful + auto-dispatch; failure -> paymentFailed + askForRepay
function verifyPayment(user, id, authData) {
  const o = own(user, id);
  if (o.status !== 'awaiting_payment') throw new ApiError(409, 'Order is not awaiting payment');
  if (!Payment.verifyCredentials(user, authData)) {
    Notify.paymentFailed(o);
    Log.log(user.username, 'PaymentService.askForRepay', o.order_no);
    throw new ApiError(402, 'Payment failed, please repay', { repay: true });
  }
  const paid = setStatus(o, 'awaiting_pickup', { note: `Paid HK$${o.fee}`, actor: user.username, notify: false });
  Notify.paymentSuccessful(paid);
  const dispatch = Dispatch.runAutoDispatch('system');
  return { order: Order.findById(o.id), dispatch };
}
function cancelOrder(user, id) {
  const o = own(user, id);
  if (!['awaiting_payment', 'awaiting_pickup'].includes(o.status) || o.courier_id) throw new ApiError(409, 'Only unpaid or not-yet-assigned orders can be cancelled');
  Log.log(user.username, 'OrderController.cancelOrder', o.order_no);
  return setStatus(o, 'cancelled', { note: 'Cancelled by customer', actor: user.username });
}
// getTrackingDetails() -> returnTrackingInfo(): shared by customer, courier and admin
function getTrackingDetails(user, trackingNo) {
  const o = Order.findByTracking(String(trackingNo).trim());
  if (!o) throw new ApiError(404, 'Tracking number not found');
  if (user.role === 'user' && o.sender_id !== user.id) throw new ApiError(403, 'Not your parcel');
  if (user.role === 'courier' && o.courier_id !== user.id) throw new ApiError(403, 'Not your task');
  Log.log(user.username, 'OrderController.getTrackingDetails', o.tracking_no);
  return { order: o, events: Order.events(o.id) };
}
const getOrder = (user, id) => { const o = own(user, id); return { order: o, events: Order.events(o.id) }; };
const listOrders = user => Order.listBySender(user.id);
module.exports = { calculateFee, createOrder, confirmOrder, verifyPayment, cancelOrder, getTrackingDetails, getOrder, listOrders };
