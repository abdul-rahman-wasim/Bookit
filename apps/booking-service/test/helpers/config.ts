import { loadConfig } from '../../src/config';

// Fake values only: tests never read a real .env file.
export const TEST_ENV = {
  MONGO_URI: 'mongodb://localhost:27017/bookit_test',
  JWT_SECRET: 'test-secret-that-is-at-least-32-chars',
};

export function testConfig(overrides: Record<string, string> = {}) {
  return loadConfig({ ...TEST_ENV, ...overrides });
}
