import { STATUS_CODES } from 'node:http';

// An error we throw on purpose, with the HTTP status the client should see.
// Anything else that reaches the error handler is treated as a bug (500).
export class AppError extends Error {
  readonly status: number;

  constructor(status: number, detail?: string) {
    super(detail ?? STATUS_CODES[status] ?? 'Error');
    this.name = 'AppError';
    this.status = status;
  }
}
