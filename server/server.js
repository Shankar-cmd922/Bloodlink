const http = require('http');
const dotenv = require('dotenv');

dotenv.config();

const connectDB = require('./src/config/db');
const { initSocket } = require('./src/config/socket');
const app = require('./src/app');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is missing in environment variables');
    }

    await connectDB();

    const server = http.createServer(app);
    initSocket(server);

    server.listen(PORT, () => {
      console.log(`BloodLink server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start BloodLink server:', err.message);
    process.exit(1);
  }
};

startServer();
