import {loadEnv} from 'vite';
import {config} from 'dotenv';

config({path: 'server/.env'});
const port = Number(process.env.PORT || 5000);
const client = loadEnv('development', 'client', 'VITE_');
const api = client.VITE_API_URL || 'http://localhost:5000/api';
const endpoints = {
  VITE_API_URL: api,
  VITE_WS_URL: client.VITE_WS_URL || api.replace(/^http/, 'ws').replace(/\/api\/?$/, '/ws')
};

for (const [key, value] of Object.entries(endpoints)) {
  if (!URL.canParse(value)) throw new Error('Invalid address in ' + key);
  const url = new URL(value);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const target = Number(url.port || (['https:', 'wss:'].includes(url.protocol) ? 443 : 80));
  if (local && target !== port) {
    console.error(key + ' points to port ' + target + '. Match it to server PORT ' + port + ' before starting.');
    process.exitCode = 1;
  }
}
