// Vercel serverless entry point – wraps the Express app.
const connectDB = require('../server/src/config/db');
const app = require('../server/src/app');

module.exports = async (req, res) => {
  try {
    if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing in environment variables');
    await connectDB();
  } catch (err) {
    console.error('Startup error:', err.message);
    return res.status(500).json({ success: false, message: 'Server configuration or database error' });
  }
  return app(req, res);
};
