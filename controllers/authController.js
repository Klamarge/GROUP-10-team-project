const User = require('../models/user');
const Log = require('../models/serviceLog');
const { HOME } = require('../middleware/auth');
const { view, done, isApi } = require('../utils/respond');
const { ApiError } = require('../utils/errors');

exports.home = (req, res) => res.redirect(req.user ? HOME[req.user.role] : '/login');
exports.loginPage = (req, res) => (req.user ? res.redirect(HOME[req.user.role]) : res.render('login', { title: 'login' }));
exports.registerPage = (req, res) => res.render('register', { title: 'register' });

exports.login = (req, res) => {
  const u = User.verify(String(req.body.username || ''), String(req.body.password || ''));
  if (!u) throw new ApiError(401, 'Invalid username or password');
  req.session.uid = u.id;
  Log.log(u.username, 'Auth.login', u.role);
  done(req, res, { json: { user: u }, redirect: HOME[u.role] });
};
exports.logout = (req, res) => { req.session = null; done(req, res, { json: { ok: true }, redirect: '/login' }); };
exports.me = (req, res) => res.json({ user: req.user });

// Self-registration is for customers only; courier accounts are created by an administrator
exports.register = (req, res) => {
  const { username, password, full_name, phone } = req.body;
  if (!username || !password || String(password).length < 6) throw new ApiError(400, 'username and password (>= 6 chars) are required');
  if (User.findByUsername(username)) throw new ApiError(409, 'Username already exists');
  const u = User.create({ username: String(username).trim(), password: String(password), role: 'user', full_name, phone });
  req.session.uid = u.id;
  Log.log(u.username, 'Auth.register', '');
  done(req, res, { json: { user: u }, status: 201, redirect: '/orders' });
};
