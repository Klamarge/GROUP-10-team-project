// NotificationService: in-app notifications (page refresh stands in for real-time push)
const Notification = require('../models/notification');
const Log = require('../models/serviceLog');
module.exports = {
  paymentSuccessful: o => { Log.log('system', 'NotificationService.paymentSuccessful', o.order_no); Notification.add(o.sender_id, o.id, 'notify.paySuccess', o.order_no); },   // sendOrderSuccessMessage()
  paymentFailed: o => { Log.log('system', 'NotificationService.paymentFailed', o.order_no); Notification.add(o.sender_id, o.id, 'notify.payFail', o.order_no); },          // sendOrderFailedMessage()
  pushTask: (courier, o) => { Log.log('system', 'NotificationService.pushTask', `${o.order_no} -> ${courier.username}`); Notification.add(courier.id, o.id, 'notify.newTask', `${o.order_no} · ${o.origin_zone} → ${o.dest_zone}`); }
};
