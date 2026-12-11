import { STATUS_CODES } from 'node:http';

// Expected error with the status the client sees; anything else becomes a 500.
export class AppError extends Error {
  readonly status: number;

  constructor(status: number, detail?: string) {
    super(detail ?? STATUS_CODES[status] ?? 'Error');
    this.name = 'AppError';
    this.status = status;
  }
}
