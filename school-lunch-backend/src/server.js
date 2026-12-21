// src/server.js
import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

const startServer = async () => {
  await connectDB();

  if (env.NODE_ENV === 'development' && process.env.ALLOW_DEV_AUTH_BYPASS === 'true') {
    console.warn(
      'ALLOW_DEV_AUTH_BYPASS=true in development — protected routes are using the dev Administrator stub.'
    );
  }

  const server = app.listen(env.PORT, () => {
    console.log(`🚀 Server running on port ${env.PORT}`);
    console.log(`🧪 Environment: ${env.NODE_ENV}`);
  });

  const shutdown = (signal) => {
    console.log(`Received ${signal}. Closing server gracefully...`);
    const forceTimer = setTimeout(() => {
      console.error('Forced shutdown after timeout.');
      process.exit(1);
    }, 10000);
    forceTimer.unref();

    server.close(async () => {
      try {
        await mongoose.connection.close();
      } catch (err) {
        console.error('Error closing MongoDB connection:', err.message);
      } finally {
        clearTimeout(forceTimer);
        process.exit(0);
      }
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    const msg = reason instanceof Error ? reason.message : 'Unhandled rejection';
    console.error(`[unhandledRejection] ${msg}`);
  });

  process.on('uncaughtException', (err) => {
    console.error(`[uncaughtException] ${err.message}`);
    shutdown('uncaughtException');
  });
};

startServer().catch((err) => {
  console.error('❌ Failed to start server:', err.message);
  process.exit(1);
});
