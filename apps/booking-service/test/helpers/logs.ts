import { createLogger } from '../../src/lib/logger';

// A real logger (same redaction rules as production) that writes into an array,
// so tests can assert on what was logged.
export function captureLogs() {
  const lines: Record<string, unknown>[] = [];
  const logger = createLogger(
    { LOG_LEVEL: 'info' },
    { write: (line: string) => lines.push(JSON.parse(line) as Record<string, unknown>) },
  );
  return { logger, lines };
}
