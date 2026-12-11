import { pino, type DestinationStream, type Logger } from 'pino';
import type { Config } from '../config';

// JSON lines (pino-pretty in dev). Tests pass their own destination.
export function createLogger(
  config: Pick<Config, 'LOG_LEVEL'>,
  destination?: DestinationStream,
): Logger {
  const options = {
    level: config.LOG_LEVEL,
    base: { service: 'booking-service' },
    // Credentials must never reach the logs.
    redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
  };
  return destination ? pino(options, destination) : pino(options);
}
