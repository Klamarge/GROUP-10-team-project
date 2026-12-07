// PriceService: getCost() / returnFee()
const cfg = require('../config');
const Log = require('../models/serviceLog');

const dist = (a, b) => {
  const [x1, y1] = cfg.zoneXY[a] || [0, 0], [x2, y2] = cfg.zoneXY[b] || [0, 0];
  return Math.hypot(x1 - x2, y1 - y2);
};

// Fee = (base 10 + weight * 3.5 + distance * 0.6) * service multiplier, rounded to 2 decimals
function getCost({ weight, origin_zone, dest_zone, service }) {
  const w = Number(weight), mult = cfg.services[service];
  if (!(w > 0) || w > 50) return null;
  if (!mult || !cfg.zones.includes(origin_zone) || !cfg.zones.includes(dest_zone)) return null;
  const km = dist(origin_zone, dest_zone);
  return Math.round((10 + w * 3.5 + km * 0.6) * mult * 100) / 100;
}
const returnFee = (input, actor) => { const fee = getCost(input); Log.log(actor, 'PriceService.getCost/returnFee', `fee=${fee}`); return fee; };
module.exports = { getCost, returnFee };
