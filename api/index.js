const connectDB = require('../server/src/config/db');
const app = require('../server/src/app');

module.exports = async (req, res) => {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is not set in Vercel Environment Variables');
    }
    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI is not set in Vercel Environment Variables');
    }
    await connectDB();
  } catch (err) {
    console.error('Startup error:', err.message);
    return res.status(500).json({
      success: false,
      message: `Startup error: ${String(err.message).slice(0, 200)}`,
    });
  }
  return app(req, res);
};