const money = n => 'HK$' + Number(n || 0).toFixed(2);
const fmtDate = s => (s ? String(s).replace('T', ' ').slice(0, 16) : '');
const nowISO = () => new Date().toISOString();
module.exports = { money, fmtDate, nowISO };
