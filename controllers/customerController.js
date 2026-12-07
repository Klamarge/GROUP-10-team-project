const Orders = require('../services/orderService');
const Notification = require('../models/notification');
const cfg = require('../config');
const { view, done, isApi } = require('../utils/respond');
const { ApiError } = require('../utils/errors');

const FORM = { zones: cfg.zones, services: Object.keys(cfg.services) };

exports.list = (req, res) => { const orders = Orders.listOrders(req.user); view(req, res, 'customer/orders', { title: 'nav.orders', orders }); };
exports.newPage = (req, res) => res.render('customer/new', { title: 'order.new', ...FORM, form: {} });
exports.estimate = (req, res) => res.json({ fee: Orders.calculateFee(req.user, req.body), currency: 'HKD' });

exports.create = (req, res) => {
  const order = Orders.createOrder(req.user, req.body);
  done(req, res, { json: { order }, status: 201, redirect: `/orders/${order.id}`, flash: 'flash.created' });
};
exports.detail = (req, res) => {
  const data = Orders.getOrder(req.user, req.params.id);
  const payment = data.order.status === 'awaiting_payment' ? Orders.confirmOrder(req.user, req.params.id) : null;   // confirmOrder() -> payment panel
  view(req, res, 'customer/detail', { title: 'order.detail', ...data, payment });
};
exports.pay = (req, res) => {
  const r = Orders.verifyPayment(req.user, req.params.id, req.body.password);
  done(req, res, { json: r, redirect: `/orders/${req.params.id}`, flash: 'flash.paid' });
};
exports.cancel = (req, res) => {
  const order = Orders.cancelOrder(req.user, req.params.id);
  done(req, res, { json: { order }, redirect: `/orders/${req.params.id}`, flash: 'flash.cancelled' });
};
exports.trackForm = (req, res) => (isApi(req) ? res.status(400).json({ error: 'Use /api/track/:trackingNo' }) : req.query.no ? res.redirect('/track/' + encodeURIComponent(req.query.no.trim())) : res.render('track', { title: 'nav.track', order: null, events: [] }));
exports.track = (req, res) => view(req, res, 'track', { title: 'nav.track', ...Orders.getTrackingDetails(req.user, req.params.no) });

exports.notifications = (req, res) => {
  const items = Notification.listFor(req.user.id);
  view(req, res, 'notifications', { title: 'nav.notifications', items });
  if (!req.originalUrl.startsWith('/api')) Notification.markAllRead(req.user.id);   // opening the page marks them as read
};
exports.readAll = (req, res) => { Notification.markAllRead(req.user.id); done(req, res, { json: { ok: true }, redirect: '/notifications' }); };
