import { pino, type Logger } from 'pino';
import type { Config } from '../config';

// Structured JSON logs, one object per line, so log tools can search by field.
// In development, `pnpm dev` pipes them through pino-pretty to make them readable.
export function createLogger(config: Pick<Config, 'LOG_LEVEL'>): Logger {
  return pino({
    level: config.LOG_LEVEL,
    base: { service: 'booking-service' },
  });
}
