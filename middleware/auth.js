const User = require('../models/user');
const Notification = require('../models/notification');
const { ApiError } = require('../utils/errors');
const { isApi } = require('../utils/respond');

const HOME = { user: '/orders', courier: '/courier/tasks', admin: '/admin' };

// Every request: load the signed-in user from the session into res.locals for the views
function loadUser(req, res, next) {
  req.user = req.session.uid ? User.findById(req.session.uid) : null;
  if (req.session.uid && !req.user) req.session = null;
  res.locals.user = req.user;
  res.locals.unread = req.user ? Notification.unreadCount(req.user.id) : 0;
  res.locals.flash = req.session && req.session.flash; if (req.session) delete req.session.flash;
  next();
}
const requireLogin = (req, res, next) => {
  if (req.user) return next();
  if (isApi(req)) return next(new ApiError(401, 'Please log in first'));
  res.redirect('/login');
};
const requireRole = (...roles) => (req, res, next) =>
  requireLogin(req, res, err => err ? next(err) : roles.includes(req.user.role) ? next() : next(new ApiError(403, 'Forbidden for your role')));
module.exports = { loadUser, requireLogin, requireRole, HOME };
