import { randomUUID } from 'node:crypto';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';

// Accept a caller's id only if it is short and plain, so it can't inject junk into our logs.
const SAFE_ID = /^[\w-]{1,64}$/;

// Logs one line per request (method, url, status, duration) and gives every request an id.
// The id is returned in the x-request-id header and later travels into SQS events, so one
// id traces a request across services.
export function requestLogger(logger: Logger) {
  return pinoHttp({
    logger,
    genReqId: (req, res) => {
      const incoming = req.headers['x-request-id'];
      const id = typeof incoming === 'string' && SAFE_ID.test(incoming) ? incoming : randomUUID();
      res.setHeader('x-request-id', id);
      return id;
    },
    // Probes hit health routes every few seconds; logging them would drown out real traffic.
    autoLogging: { ignore: (req) => req.url?.startsWith('/health') ?? false },
    customLogLevel: (_req, res, error) => {
      if (error || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
  });
}
