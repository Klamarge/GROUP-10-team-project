const Dispatch = require('../services/dispatchScheduler');
const { view, done } = require('../utils/respond');

exports.tasks = (req, res) => view(req, res, 'courier/tasks', { title: 'nav.tasks', tasks: Dispatch.getPendingTasks(req.user) });
// :action = accept | pickup | out_for_delivery | deliver
exports.act = (req, res) => {
  const order = Dispatch.updateStatus(req.user, req.params.id, req.params.action.replace(/-/g, '_'));
  done(req, res, { json: { order }, redirect: '/courier/tasks', flash: 'flash.updated' });
};
