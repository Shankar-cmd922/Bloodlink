/**
 * Quick check that email/SMS delivery works:
 *   npm run test:notify -- you@example.com +919876543210
 */
require('dotenv').config();
const { sendEmail, isConfigured: emailOk, verifyConnection } = require('../services/channels/emailChannel');
const {
  sendSms,
  sendVerifyOtp,
  isSmsConfigured,
  isVerifyConfigured,
  normalizePhone,
} = require('../services/channels/smsChannel');

(async () => {
  const [email, phone] = process.argv.slice(2);
  console.log(
    'Email configured:',
    emailOk(),
    '| Twilio SMS configured:',
    isSmsConfigured(),
    '| Twilio Verify configured:',
    isVerifyConfigured()
  );

  if (emailOk()) {
    console.log('SMTP verify:', await verifyConnection());
  }

  if (email) {
    const code = '123456';
    console.log(
      await sendEmail({
        to: email,
        name: 'Test',
        subject: 'BloodLink verification test',
        message: `Your BloodLink test verification code is ${code}.`,
        code,
      })
    );
  }
  if (phone) {
    console.log('Normalised phone:', normalizePhone(phone));
    if (isVerifyConfigured()) {
      console.log(await sendVerifyOtp({ to: phone }));
    } else {
      console.log(await sendSms({ to: phone, message: 'Your BloodLink test verification code is 123456.' }));
    }
  }
  if (!email && !phone) console.log('Usage: npm run test:notify -- <email> <phone>');
})();
