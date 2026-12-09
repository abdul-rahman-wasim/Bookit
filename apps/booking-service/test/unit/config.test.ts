import { describe, expect, it } from '@jest/globals';
import { loadConfig } from '../../src/config';

// Fake values only: tests never read a real .env file.
const required = { MONGO_URI: 'mongodb://localhost:27017/bookit_test' };

describe('loadConfig', () => {
  it('applies defaults when only required variables are set', () => {
    expect(loadConfig(required)).toEqual({
      NODE_ENV: 'development',
      PORT: 4000,
      LOG_LEVEL: 'info',
      MONGO_URI: required.MONGO_URI,
      CORS_ORIGINS: ['http://localhost:5173'],
    });
  });

  it('coerces PORT from a string', () => {
    expect(loadConfig({ ...required, PORT: '8080' }).PORT).toBe(8080);
  });

  it('splits and trims CORS_ORIGINS', () => {
    const config = loadConfig({ ...required, CORS_ORIGINS: 'http://a.test, http://b.test' });
    expect(config.CORS_ORIGINS).toEqual(['http://a.test', 'http://b.test']);
  });

  it('rejects a connection string that is not MongoDB', () => {
    expect(() => loadConfig({ MONGO_URI: 'postgres://localhost/db' })).toThrow(/MONGO_URI/);
  });

  it('reports every invalid variable at once', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/PORT[\s\S]*MONGO_URI|MONGO_URI[\s\S]*PORT/);
  });
});
