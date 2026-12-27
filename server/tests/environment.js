import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseEnvironment} from '../src/environment.js';

const valid = {
  JWT_SECRET: 'x'.repeat(32),
  MONGODB_URI: 'mongodb://localhost/test',
  REDIS_URL: 'redis://localhost',
  CLIENT_URL: 'http://localhost:5173'
};
test('invalid settings identify fields without leaking values', () => {
  assert.throws(() => parseEnvironment({...valid, JWT_SECRET: 'private-marker', PORT: 65536}),
    error => /PORT/.test(error.message) && /JWT_SECRET/.test(error.message) &&
      /32 characters/.test(error.message) && !error.message.includes('private-marker'));
  assert.throws(() => parseEnvironment({...valid, CLIENT_URL: 'invalid'}), /CLIENT_URL/);
  assert.throws(() => parseEnvironment({...valid, JWT_SECRET: ' '.repeat(32)}), /JWT_SECRET/);
});
test('production requires Gemini and HTTPS, push settings are all or none', () => {
  assert.equal(parseEnvironment(valid).PORT, 5000);
  assert.throws(() => parseEnvironment({...valid, NODE_ENV: 'production'}), /GEMINI_API_KEY.*GEMINI_MODEL.*CLIENT_URL/);
  assert.throws(() => parseEnvironment({...valid, VAPID_SUBJECT: 'mailto:test@example.com'}), /VAPID_PRIVATE_KEY.*VAPID_PUBLIC_KEY/);
});
