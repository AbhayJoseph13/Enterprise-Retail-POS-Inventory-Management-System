import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config();

import app from './app.js';
import { connectDB } from './config/db.js';
import { deviceGateway, getLocalIpAddress } from './websocket/deviceGateway.js';

const PORT = process.env.PORT || 5000;

function validateEnv(): void {
  const required = ['JWT_SECRET', 'MONGODB_URI', 'CORS_ORIGIN'];
  const missing = required.filter((key) => !process.env[key] || process.env[key]?.trim() === '');
  if (missing.length > 0) {
    console.error(`\n❌ [FATAL] Server startup aborted. Missing mandatory environment variables: ${missing.join(', ')}`);
    console.error(`Please define these in server/.env or server/.env.example before starting.\n`);
    process.exit(1);
  }
}

async function startServer() {
  try {
    validateEnv();
    await connectDB();

    const server = app.listen(PORT, () => {
      const localIp = getLocalIpAddress();
      console.log(`=======================================================`);
      console.log(`🚀 Retail POS Backend Server running on port ${PORT}`);
      console.log(`🌐 Base URL: http://localhost:${PORT}/api`);
      console.log(`📡 Local Network: http://${localIp}:${PORT}/api`);
      console.log(`📱 Mobile Pairing: http://${localIp}:5173/?mode=companion`);
      console.log(`🩺 Health Check: http://localhost:${PORT}/api/health`);
      console.log(`=======================================================`);
    });

    // Initialize Real-time Device Gateway (WebSockets for Phone Scanner & Thermal Printer)
    deviceGateway.init(server);

    // Graceful shutdown handling
    const shutdown = () => {
      console.log('\nReceived shutdown signal. Closing HTTP server...');
      server.close(() => {
        console.log('HTTP server closed.');
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
