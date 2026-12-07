// PaymentService (simulated payment for the demo): requestPaymentChannel() / verifyCredentials()
const User = require('../models/user');
module.exports = {
  requestPaymentChannel: order => ({ channel: 'DemoPay', amount: order.fee, order_no: order.order_no }),
  // authData is the payment password; in the demo it equals the account password
  verifyCredentials: (user, authData) => !!authData && !!User.verify(user.username, String(authData))
};
