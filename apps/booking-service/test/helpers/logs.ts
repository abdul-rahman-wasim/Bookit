import { createLogger } from '../../src/lib/logger';

// Real logger (production redaction) that writes into an array.
export function captureLogs() {
  const lines: Record<string, unknown>[] = [];
  const logger = createLogger(
    { LOG_LEVEL: 'info' },
    { write: (line: string) => lines.push(JSON.parse(line) as Record<string, unknown>) },
  );
  return { logger, lines };
}
