// The same controller serves both EJS pages and the REST API: paths under /api return JSON
const isApi = req => req.originalUrl.startsWith('/api');
const view = (req, res, name, data = {}, status = 200) => (isApi(req) ? res.status(status).json((({ title, ...rest }) => rest)(data)) : res.status(status).render(name, data));
// After an action: API returns JSON; the web page sets a flash and redirects
const done = (req, res, { json = {}, status = 200, redirect = '/', flash } = {}) => {
  if (isApi(req)) return res.status(status).json(json);
  if (flash) req.session.flash = { type: 'ok', key: flash };
  return res.redirect(redirect);
};
module.exports = { isApi, view, done };
