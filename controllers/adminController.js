const { ManageAccounts, ManageOrders, getPerformanceData, runAutoDispatch } = require('../services/adminService');
const Order = require('../models/order');
const User = require('../models/user');
const Log = require('../models/serviceLog');
const cfg = require('../config');
const { view, done } = require('../utils/respond');

exports.dashboard = (req, res) => view(req, res, 'admin/dashboard', { title: 'nav.dashboard', stats: getPerformanceData() });
exports.orders = (req, res) => view(req, res, 'admin/orders', {
  title: 'nav.adminOrders', orders: Order.listAll(), pending: ManageOrders.viewPendingOrders(), couriers: User.couriers()
});
exports.assign = (req, res) => {
  const order = ManageOrders.distribution(req.user, req.params.id, req.body.courier_id);
  done(req, res, { json: { order }, redirect: '/admin/orders', flash: 'flash.assigned' });
};
exports.removeOrder = (req, res) => { ManageOrders.removeOrder(req.user, req.params.id); done(req, res, { json: { ok: true }, redirect: '/admin/orders', flash: 'flash.deleted' }); };
exports.dispatch = (req, res) => { const r = runAutoDispatch(req.user.username); done(req, res, { json: r, redirect: '/admin/orders', flash: 'flash.dispatched' }); };
exports.users = (req, res) => view(req, res, 'admin/users', { title: 'nav.accounts', users: User.list(), zones: cfg.zones });
exports.createUser = (req, res) => {
  const u = ManageAccounts.createAccount(req.user, req.body);
  done(req, res, { json: { user: u }, status: 201, redirect: '/admin/users', flash: 'flash.created' });
};
exports.removeUser = (req, res) => { ManageAccounts.removeAccount(req.user, req.params.id); done(req, res, { json: { ok: true }, redirect: '/admin/users', flash: 'flash.deleted' }); };
exports.logs = (req, res) => view(req, res, 'admin/logs', { title: 'nav.logs', logs: Log.recent(150) });
