import {spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {devNull} from 'node:os';

// Match compose.test.yaml. Never inherit the developer's cloud credentials.
const mongo = 'mongodb://127.0.0.1:37187/krik_test?replicaSet=rs0&directConnection=true';
const redis = 'redis://127.0.0.1:16387/14';
const result = spawnSync(process.execPath, [process.env.npm_execpath, 'test'], {
  stdio: 'inherit',
  env: {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    TMPDIR: process.env.TMPDIR,
    npm_config_offline: 'true',
    npm_config_cache: process.env.npm_config_cache,
    DOTENV_CONFIG_PATH: devNull,
    NODE_ENV: 'test',
    MONGODB_URI: mongo,
    TEST_MONGODB_URI: mongo,
    REDIS_URL: redis,
    TEST_REDIS_URL: redis,
    CLIENT_URL: 'http://127.0.0.1:15187',
    JWT_SECRET: randomBytes(48).toString('hex')
  }
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
