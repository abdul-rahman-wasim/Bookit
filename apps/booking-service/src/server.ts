import { createApp } from './app';
import { loadConfig } from './config';
import { createLogger } from './lib/logger';

const config = loadConfig();
const logger = createLogger(config);
const app = createApp({ config, logger });

const SHUTDOWN_TIMEOUT_MS = 10_000;

const server = app.listen(config.PORT, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'failed to start');
    process.exit(1);
  }
  logger.info({ port: config.PORT }, 'booking-service listening');
});

// Docker and Kubernetes send SIGTERM before stopping a container; Ctrl+C sends SIGINT.
// Stop accepting new connections and let in-flight requests finish before exiting.
function shutdown(signal: NodeJS.Signals): void {
  logger.info({ signal }, 'shutting down');

  server.close((error) => {
    if (error) {
      logger.error({ err: error }, 'error while closing server');
      process.exit(1);
    }
    process.exit(0);
  });

  // If a request hangs, don't wait forever: the orchestrator would kill us anyway.
  setTimeout(() => {
    logger.error('shutdown timed out, forcing exit');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();
}

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
