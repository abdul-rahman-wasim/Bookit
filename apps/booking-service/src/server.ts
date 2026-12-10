import { createApp } from './app';
import { loadConfig } from './config';
import { connectDb } from './db';
import { createLogger } from './lib/logger';

const config = loadConfig();
const logger = createLogger(config);

const db = await connectDb(config.MONGO_URI).catch((error: unknown) => {
  logger.fatal({ err: error }, 'cannot connect to MongoDB');
  process.exit(1);
});
logger.info('connected to MongoDB');

const app = createApp({ config, logger, db });

const SHUTDOWN_TIMEOUT_MS = 10_000;

const server = app.listen(config.PORT, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'failed to start');
    process.exit(1);
  }
  logger.info({ port: config.PORT }, 'booking-service listening');
});

// Docker and Kubernetes send SIGTERM before stopping a container; Ctrl+C sends SIGINT.
// Stop accepting new connections, let in-flight requests finish, then close the database.
function shutdown(signal: NodeJS.Signals): void {
  logger.info({ signal }, 'shutting down');

  server.close((error) => {
    if (error) {
      logger.error({ err: error }, 'error while closing server');
      process.exit(1);
    }
    db.close()
      .then(() => process.exit(0))
      .catch((closeError: unknown) => {
        logger.error({ err: closeError }, 'error while closing database');
        process.exit(1);
      });
  });

  // If a request hangs, don't wait forever: the orchestrator would kill us anyway.
  setTimeout(() => {
    logger.error('shutdown timed out, forcing exit');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();
}

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
