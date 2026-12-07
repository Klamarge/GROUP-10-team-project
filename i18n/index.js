// English-only dictionary. Unknown keys fall back to the key itself.
const en = require('./en');
exports.t = (key) => en[key] || key;
