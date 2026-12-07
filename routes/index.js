// Route table: the same routes are mounted at "/" (HTML) and "/api" (REST JSON)
const express = require('express');
const { requireLogin, requireRole } = require('../middleware/auth');
const auth = require('../controllers/authController');
const cust = require('../controllers/customerController');
const courier = require('../controllers/courierController');
const admin = require('../controllers/adminController');

const r = express.Router();
const customer = requireRole('user'), courierOnly = requireRole('courier'), adminOnly = requireRole('admin');

// ---- Public / login ----
r.get('/', auth.home);
r.get('/login', auth.loginPage);   r.post('/login', auth.login);
r.get('/register', auth.registerPage); r.post('/register', auth.register);
r.post('/logout', auth.logout);    r.get('/me', requireLogin, auth.me);

// ---- Shared: parcel tracking and notifications (FR3) ----
r.get('/track', requireLogin, cust.trackForm);
r.get('/track/:no', requireLogin, cust.track);
r.get('/notifications', requireLogin, cust.notifications);
r.post('/notifications/read', requireLogin, cust.readAll);

// ---- Customer: place order and pay (FR2) ----
r.get('/orders', customer, cust.list);
r.get('/orders/new', customer, cust.newPage);
r.post('/orders/estimate', customer, cust.estimate);
r.post('/orders', customer, cust.create);
r.get('/orders/:id', customer, cust.detail);
r.post('/orders/:id/pay', customer, cust.pay);
r.post('/orders/:id/cancel', customer, cust.cancel);

// ---- Courier: tasks and status updates (FR4, FR5) ----
r.get('/courier/tasks', courierOnly, courier.tasks);
r.post('/courier/tasks/:id/:action(accept|pickup|out-for-delivery|deliver)', courierOnly, courier.act);

// ---- Admin: manual intervention and dashboard (FR6, FR7) ----
r.get('/admin', adminOnly, admin.dashboard);
r.get('/admin/orders', adminOnly, admin.orders);
r.post('/admin/orders/:id/assign', adminOnly, admin.assign);
r.post('/admin/orders/:id/delete', adminOnly, admin.removeOrder);     // HTML forms can only POST
r.delete('/admin/orders/:id', adminOnly, admin.removeOrder);          // REST style
r.post('/admin/dispatch', adminOnly, admin.dispatch);
r.get('/admin/users', adminOnly, admin.users);
r.post('/admin/users', adminOnly, admin.createUser);
r.post('/admin/users/:id/delete', adminOnly, admin.removeUser);
r.delete('/admin/users/:id', adminOnly, admin.removeUser);
r.get('/admin/logs', adminOnly, admin.logs);
module.exports = r;
