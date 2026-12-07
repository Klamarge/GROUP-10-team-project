const db = require('../db');
const { nowISO } = require('../utils/format');

const ACTIVE = ['assigned', 'accepted', 'in_transit', 'out_for_delivery'];   // statuses still on a courier's plate
const J = `SELECT o.*, c.full_name AS courier_name FROM orders o LEFT JOIN users c ON c.id = o.courier_id`;

const Order = {
  ACTIVE,
  create(o) {
    const t = nowISO(), d = t.slice(2, 10).replace(/-/g, ''), n = Math.floor(Math.random() * 1e6).toString().padStart(6, '0');
    const r = db.prepare(`INSERT INTO orders (order_no, tracking_no, sender_id, sender_name, sender_phone, origin_zone, origin_addr,
      receiver_name, receiver_phone, dest_zone, dest_addr, item_desc, weight, service, fee, status, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run('O' + d + n, 'YL' + d + n + Math.floor(Math.random() * 90 + 10), o.sender_id,
      o.sender_name, o.sender_phone, o.origin_zone, o.origin_addr, o.receiver_name, o.receiver_phone, o.dest_zone, o.dest_addr,
      o.item_desc, o.weight, o.service, o.fee, 'awaiting_payment', t, t);
    return Order.findById(Number(r.lastInsertRowid));
  },
  findById: id => db.prepare(`${J} WHERE o.id = ?`).get(id),
  findByTracking: no => db.prepare(`${J} WHERE o.tracking_no = ?`).get(no),
  listBySender: id => db.prepare(`${J} WHERE o.sender_id = ? ORDER BY o.id DESC`).all(id),
  listAll: () => db.prepare(`${J} ORDER BY o.id DESC`).all(),
  listByCourier: id => db.prepare(`${J} WHERE o.courier_id = ? ORDER BY o.updated_at DESC`).all(id),
  listUnassigned: () => db.prepare(`${J} WHERE o.status = 'awaiting_pickup' AND o.courier_id IS NULL ORDER BY o.id`).all(),
  // Partial update
  update(id, fields) {
    const keys = Object.keys(fields);
    db.prepare(`UPDATE orders SET ${keys.map(k => k + ' = ?').join(', ')}, updated_at = ? WHERE id = ?`).run(...keys.map(k => fields[k]), nowISO(), id);
    return Order.findById(id);
  },
  activeCount: cid => db.prepare(`SELECT COUNT(*) c FROM orders WHERE courier_id = ? AND status IN (${ACTIVE.map(() => '?').join(',')})`).get(cid, ...ACTIVE).c,
  openCountForSender: uid => db.prepare(`SELECT COUNT(*) c FROM orders WHERE sender_id = ? AND status NOT IN ('delivered','cancelled')`).get(uid).c,
  remove: id => db.prepare('DELETE FROM orders WHERE id = ?').run(id),
  addEvent(orderId, status, note, actor) {
    db.prepare('INSERT INTO status_events (order_id, status, note, actor, created_at) VALUES (?,?,?,?,?)').run(orderId, status, note || '', actor || '', nowISO());
  },
  events: id => db.prepare('SELECT * FROM status_events WHERE order_id = ? ORDER BY id').all(id)
};
module.exports = Order;
