import type { ProblemDetails } from '@bookit/contracts/api';
import type { ErrorRequestHandler } from 'express';
import { STATUS_CODES } from 'node:http';
import { AppError } from '../lib/errors';

// Errors from Express's own middleware (e.g. invalid JSON, body too large) carry a
// status and `expose: true` when their message is safe to show the client.
function isExposedHttpError(error: unknown): error is { status: number; message: string } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    typeof error.status === 'number' &&
    'expose' in error &&
    error.expose === true
  );
}

function toProblem(error: unknown): ProblemDetails {
  if (error instanceof AppError || isExposedHttpError(error)) {
    return {
      type: 'about:blank',
      title: STATUS_CODES[error.status] ?? 'Error',
      status: error.status,
      detail: error.message,
    };
  }
  // Unknown error: never send its message or stack to the client.
  return { type: 'about:blank', title: 'Internal Server Error', status: 500 };
}

// Express treats a middleware with four parameters as the error handler.
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const problem = toProblem(error);
  if (problem.status >= 500) {
    // The request logger logs this once, together with the request id.
    res.err = error instanceof Error ? error : new Error(String(error));
  }
  res.status(problem.status).type('application/problem+json').json(problem);
};
