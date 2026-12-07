// Entry point: Express + EJS + cookie-session + SQLite
const express = require('express');
const path = require('path');
const session = require('cookie-session');
const cfg = require('./config');
const i18n = require('./i18n');
const { money, fmtDate } = require('./utils/format');
const { loadUser } = require('./middleware/auth');
const { ApiError } = require('./utils/errors');
const { isApi } = require('./utils/respond');
const routes = require('./routes');

require('./db/seed')();   // write demo data on first start

const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({ name: 'yl.sid', keys: [cfg.sessionSecret], maxAge: 24 * 3600 * 1000, sameSite: 'lax' }));

app.use((req, res, next) => {            // locals shared by every view
  Object.assign(res.locals, { lang: 'en', t: i18n.t, money, fmtDate, path: req.path, req });
  next();
});
app.use(loadUser);
app.use('/api', routes);                 // REST JSON
app.use('/', routes);                    // HTML pages

app.use((req, res, next) => next(new ApiError(404, 'Not found')));
// Unified error handler: API -> JSON; HTML POST -> flash + back; HTML GET -> error page
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status === 500) console.error(err);
  const msg = status === 500 ? 'Internal server error' : err.message;
  if (isApi(req)) return res.status(status).json({ error: msg, ...(err.extra || {}) });
  if (req.method !== 'GET' && status !== 500) {
    req.session.flash = { type: 'err', msg };
    return res.redirect(req.get('referer') || '/');
  }
  res.status(status).render('error', { title: 'error', status, msg });
});

if (require.main === module) app.listen(cfg.port, () => console.log(`Yilian Logistics running at http://localhost:${cfg.port}`));
module.exports = app;
