const db = require('../db');
const { nowISO } = require('../utils/format');
module.exports = {
  add: (userId, orderId, title, body) => db.prepare('INSERT INTO notifications (user_id, order_id, title, body, created_at) VALUES (?,?,?,?,?)').run(userId, orderId || null, title, body || '', nowISO()),
  listFor: uid => db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50').all(uid),
  unreadCount: uid => db.prepare('SELECT COUNT(*) c FROM notifications WHERE user_id = ? AND is_read = 0').get(uid).c,
  markAllRead: uid => db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(uid)
};
