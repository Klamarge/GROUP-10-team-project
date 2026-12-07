// Demo data: three official demo accounts, extra couriers, and orders in mixed statuses
const User = require('../models/user');
const db = require('./index');
const OrderService = require('../services/orderService');
const Dispatch = require('../services/dispatchScheduler');

function seed() {
  if (db.prepare('SELECT COUNT(*) c FROM users').get().c > 0) return;
  const mk = (username, role, full_name, extra = {}) => User.create({ username, password: 'demo123', role, full_name, phone: '9000' + Math.floor(1000 + Math.random() * 8999), ...extra });
  const linxiao = mk('linxiao', 'user', 'Lin Xiao', { zone: 'Kowloon' });
  mk('chenmo', 'courier', 'Chen Mo', { zone: 'Kowloon', vehicle: 'Van', capacity: 5, rating: 4.9 });
  mk('wangfei', 'courier', 'Wang Fei', { zone: 'Hong Kong Island', vehicle: 'Motorbike', capacity: 4, rating: 4.7 });
  mk('zhaoyun', 'courier', 'Zhao Yun', { zone: 'New Territories East', vehicle: 'Van', capacity: 6, rating: 4.8 });
  mk('admin', 'admin', 'System Admin');

  const base = { sender_name: 'Lin Xiao', sender_phone: '90001234', origin_zone: 'Kowloon', origin_addr: '88 Nathan Road, Tsim Sha Tsui', receiver_name: 'Amy Chan', receiver_phone: '91234567', dest_zone: 'Hong Kong Island', dest_addr: "12 Queen's Road Central", item_desc: 'Books', weight: 2, service: 'standard' };
  const pay = o => OrderService.verifyPayment(linxiao, o.id, 'demo123');
  const o1 = OrderService.createOrder(linxiao, base);                                  // awaiting payment
  const o2 = OrderService.createOrder(linxiao, { ...base, item_desc: 'Laptop', weight: 3.5, service: 'express' }); pay(o2); // assigned
  const o3 = OrderService.createOrder(linxiao, { ...base, item_desc: 'Clothing', dest_zone: 'Lantau', dest_addr: '2 Tung Chung Road' }); pay(o3);
  const courier = User.findById(OrderService.getOrder(linxiao, o3.id).order.courier_id);   // courier chosen by auto-dispatch
  Dispatch.confirmAcceptance(courier, o3.id);
  Dispatch.updateStatus(courier, o3.id, 'pickup');

  // Historical delivered orders on different days and couriers, so the dashboard has variety
  const finish = (o, daysAgo) => {
    const c = User.findById(OrderService.getOrder(linxiao, o.id).order.courier_id);
    ['accept', 'pickup', 'out_for_delivery', 'deliver'].forEach(a => Dispatch.updateStatus(c, o.id, a));
    const d = new Date(Date.now() - daysAgo * 864e5).toISOString();
    db.prepare('UPDATE orders SET created_at = ?, updated_at = ? WHERE id = ?').run(d, d, o.id);
  };
  const hist = [
    [2, 'Hong Kong Island', 'Kowloon', "1 Connaught Place", '88 Nathan Road, Tsim Sha Tsui'],
    [3, 'New Territories East', 'Kowloon', '15 Sha Tin Centre Street', '88 Nathan Road, Tsim Sha Tsui'],
    [4, 'Kowloon', 'New Territories West', '88 Nathan Road, Tsim Sha Tsui', '8 Castle Peak Road, Tuen Mun'],
    [4, 'Lantau', 'Hong Kong Island', '2 Tung Chung Road', "12 Queen's Road Central"],
    [1, 'Hong Kong Island', 'Lantau', "12 Queen's Road Central", '2 Tung Chung Road']
  ];
  hist.forEach(([ago, from, to, origin, dest], i) => {
    const o = OrderService.createOrder(linxiao, { ...base, origin_zone: from, dest_zone: to, origin_addr: origin, dest_addr: dest, item_desc: 'Parcel ' + (i + 1), weight: 1 + i });
    pay(o); finish(o, ago);
  });
  require('../models/notification').markAllRead(linxiao.id);   // start the demo with notifications already read
  return { o1 };
}
module.exports = seed;
