import { pino, type DestinationStream, type Logger } from 'pino';
import type { Config } from '../config';

// Structured JSON logs, one object per line, so log tools can search by field.
// In development, `pnpm dev` pipes them through pino-pretty to make them readable.
// `destination` defaults to stdout; tests pass their own to read what was logged.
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
