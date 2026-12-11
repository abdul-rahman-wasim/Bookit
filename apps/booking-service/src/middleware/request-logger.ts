import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';

// Reuse a caller's id only if short and plain (no log injection).
const SAFE_ID = /^[\w-]{1,64}$/;

// One log line per request, plus a request id that later travels into SQS events.
export function requestLogger(logger: Logger) {
  return pinoHttp({
    logger,
    genReqId: (req, res) => {
      const incoming = req.headers['x-request-id'];
      const id = typeof incoming === 'string' && SAFE_ID.test(incoming) ? incoming : randomUUID();
      res.setHeader('x-request-id', id);
      return id;
    },
    // Skip health probes; they'd flood the logs.
    autoLogging: { ignore: (req) => req.url?.startsWith('/health') ?? false },
    // Evaluated at response end, after authenticate() set req.user. Logs the id, never the token.
    customProps: (req) => {
      const user = (req as Request).user;
      return user ? { userId: user.id } : {};
    },
    customLogLevel: (_req, res, error) => {
      if (error || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
  });
}
