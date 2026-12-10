import { describe, expect, it } from '@jest/globals';
import { loadConfig } from '../../src/config';
import { TEST_ENV as required } from '../helpers/config';

describe('loadConfig', () => {
  it('applies defaults when only required variables are set', () => {
    expect(loadConfig(required)).toEqual({
      NODE_ENV: 'development',
      PORT: 4000,
      LOG_LEVEL: 'info',
      MONGO_URI: required.MONGO_URI,
      CORS_ORIGINS: ['http://localhost:5173'],
      JWT_SECRET: required.JWT_SECRET,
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

  it('rejects a JWT secret shorter than 32 characters', () => {
    expect(() => loadConfig({ ...required, JWT_SECRET: 'secret' })).toThrow(/JWT_SECRET/);
  });

  it('reports every invalid variable at once', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/PORT[\s\S]*MONGO_URI|MONGO_URI[\s\S]*PORT/);
  });
});
