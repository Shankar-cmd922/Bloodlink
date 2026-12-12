const mongoose = require('mongoose');

// Cache the connection across serverless invocations (and reuse it locally).
let cached = global.__mongoose;
if (!cached) cached = global.__mongoose = { conn: null, promise: null };

const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) return cached.conn;

  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/bloodlink';
  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 10000, maxPoolSize: 5 })
      .catch((err) => {
        cached.promise = null; // allow retry on next request
        throw err;
      });
  }
  cached.conn = await cached.promise;
  console.log(`MongoDB connected: ${cached.conn.connection.host}/${cached.conn.connection.name}`);
  return cached.conn;
};

module.exports = connectDB;
