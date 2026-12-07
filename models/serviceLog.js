// Every business action is logged with the UML sequence-diagram method name, for traceability demos
const db = require('../db');
const { nowISO } = require('../utils/format');
module.exports = {
  log: (actor, method, detail) => db.prepare('INSERT INTO service_logs (actor, method, detail, created_at) VALUES (?,?,?,?)').run(actor || 'system', method, detail || '', nowISO()),
  recent: (n = 100) => db.prepare('SELECT * FROM service_logs ORDER BY id DESC LIMIT ?').all(n)
};
