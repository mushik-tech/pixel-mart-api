import type { Server } from 'node:http';

import { createApp } from './app/app.ts';
import { ConfigurationError, loadConfig, type AppConfig } from './config/env.ts';
import { connectDatabase, disconnectDatabase } from './database/connection.ts';

const SHUTDOWN_TIMEOUT_MS = 10_000;

function safeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : 'Unknown error';

  // Never print MongoDB connection strings (which may contain credentials).
  return message.replace(/mongodb(\+srv)?:\/\/[^\s'"]+/gi, 'mongodb://[redacted]');
}

function registerGracefulShutdown(server: Server): void {
  let isShuttingDown = false;

  const shutdown = (signal: NodeJS.Signals): void => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    console.log(`${signal} received. Shutting down gracefully...`);

    const forceExitTimer = setTimeout(() => {
      console.error('Graceful shutdown timed out. Forcing exit.');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceExitTimer.unref();

    server.closeIdleConnections();
    server.close((closeError) => {
      void (async () => {
        try {
          await disconnectDatabase();
          clearTimeout(forceExitTimer);

          if (closeError) {
            console.error(`HTTP server closed with an error: ${safeErrorMessage(closeError)}`);
            process.exit(1);
          }

          console.log('Shutdown complete.');
          process.exit(0);
        } catch (error) {
          clearTimeout(forceExitTimer);
          console.error(`Failed to close MongoDB connection: ${safeErrorMessage(error)}`);
          process.exit(1);
        }
      })();
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

async function startServer(): Promise<void> {
  let config: AppConfig;
  try {
    config = loadConfig();
  } catch (error) {
    console.error(error instanceof ConfigurationError ? error.message : safeErrorMessage(error));
    process.exit(1);
  }

  try {
    await connectDatabase(config.mongodbUri);
  } catch (error) {
    console.error(`Failed to connect to MongoDB: ${safeErrorMessage(error)}`);
    process.exit(1);
  }

  console.log('MongoDB connected');

  const app = createApp({ clientUrl: config.clientUrl });
  const server = app.listen(config.port, () => {
    console.log(`PixelMart API listening on port ${config.port} (${config.nodeEnv})`);
  });

  server.on('error', (error) => {
    console.error(`HTTP server error: ${safeErrorMessage(error)}`);
    void disconnectDatabase()
      .catch(() => undefined)
      .finally(() => process.exit(1));
  });

  registerGracefulShutdown(server);
}

startServer().catch((error: unknown) => {
  console.error(`Unexpected startup error: ${safeErrorMessage(error)}`);
  process.exit(1);
});
