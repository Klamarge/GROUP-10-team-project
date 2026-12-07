const crypto = require('crypto');
const db = require('../db');
const { nowISO } = require('../utils/format');

const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const SAFE = 'id, username, role, full_name, phone, zone, vehicle, capacity, rating, created_at';

const User = {
  create({ username, password, role, full_name, phone, zone, vehicle, capacity, rating }) {
    const salt = crypto.randomBytes(8).toString('hex');
    const r = db.prepare(`INSERT INTO users (username, pw_hash, salt, role, full_name, phone, zone, vehicle, capacity, rating, created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(username, hash(password, salt), salt, role, full_name || username, phone || '', zone || '', vehicle || '', capacity || 5, rating || 5, nowISO());
    return User.findById(Number(r.lastInsertRowid));
  },
  findById: id => db.prepare(`SELECT ${SAFE} FROM users WHERE id = ?`).get(id),
  findByUsername: u => db.prepare(`SELECT ${SAFE} FROM users WHERE username = ?`).get(u),
  // Login check: returns the user (no password) on success, or null on failure
  verify(username, password) {
    const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!row || hash(password, row.salt) !== row.pw_hash) return null;
    return User.findById(row.id);
  },
  list: () => db.prepare(`SELECT ${SAFE} FROM users ORDER BY role, id`).all(),
  couriers: () => db.prepare(`SELECT ${SAFE} FROM users WHERE role = 'courier' ORDER BY id`).all(),
  remove: id => db.prepare('DELETE FROM users WHERE id = ?').run(id)
};
module.exports = User;
