// Single-file SQLite database (built-in node:sqlite, no extra install)
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const cfg = require('../config');

fs.mkdirSync(path.dirname(cfg.dbFile), { recursive: true });
const db = new DatabaseSync(cfg.dbFile);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL, pw_hash TEXT NOT NULL, salt TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user','courier','admin')),
  full_name TEXT, phone TEXT, zone TEXT, vehicle TEXT, capacity INTEGER DEFAULT 5,
  rating REAL DEFAULT 5.0, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no TEXT UNIQUE NOT NULL, tracking_no TEXT UNIQUE NOT NULL,
  sender_id INTEGER NOT NULL REFERENCES users(id),
  sender_name TEXT, sender_phone TEXT, origin_zone TEXT, origin_addr TEXT,
  receiver_name TEXT, receiver_phone TEXT, dest_zone TEXT, dest_addr TEXT,
  item_desc TEXT, weight REAL NOT NULL, service TEXT NOT NULL, fee REAL NOT NULL,
  status TEXT NOT NULL, courier_id INTEGER REFERENCES users(id),
  dispatch_failed INTEGER DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS status_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL, note TEXT, actor TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id INTEGER, title TEXT NOT NULL, body TEXT, is_read INTEGER DEFAULT 0, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS service_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT, method TEXT NOT NULL, detail TEXT, created_at TEXT NOT NULL
);
`);

module.exports = db;
