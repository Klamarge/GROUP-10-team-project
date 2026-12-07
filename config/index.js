// All configuration lives here. Secrets come from environment variables only.
module.exports = {
  port: process.env.PORT || 8099,
  sessionSecret: process.env.SESSION_SECRET || 'change-me-in-production',
  dbFile: process.env.DB_FILE || require('path').join(__dirname, '..', 'data', 'yilian.db'),
  zones: ['Hong Kong Island', 'Kowloon', 'New Territories East', 'New Territories West', 'Lantau'],
  // Approximate zone coordinates (km) used to estimate distance
  zoneXY: { 'Hong Kong Island': [0, 0], 'Kowloon': [4, 3], 'New Territories East': [14, 12], 'New Territories West': [-6, 14], 'Lantau': [-14, 2] },
  services: { standard: 1, express: 1.6, economy: 0.85 },
  demoPaymentNote: 'Payment password = your account password (demo only)'
};
