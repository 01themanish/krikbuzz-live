import 'dotenv/config';
import { z } from 'zod';
const required = z.string().min(1);
export const env = z.object({
  NODE_ENV: z.enum([
    'development',
    'production',
    'test'
  ]).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
  REDIS_URL: z.string().regex(/^rediss?:\/\//),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().regex(/^\d+[smhd]$/).default('7d'),
  CLIENT_URL: z.string().url(),
  SIMULATOR_INTERVAL_MS: z.coerce.number().int().min(500).max(3000).default(3000),
  TRUST_PROXY: z.coerce.number().int().nonnegative().default(0),
  ...Object.fromEntries([
    'GEMINI_API_KEY',
    'GEMINI_MODEL',
    'VAPID_PUBLIC_KEY',
    'VAPID_PRIVATE_KEY',
    'VAPID_SUBJECT'
  ].map((k)=>[
      k,
      z.string().optional()
    ]))
}).parse(process.env);
export const aiEnabled = Boolean(env.GEMINI_API_KEY && env.GEMINI_MODEL);
if (env.GEMINI_MODEL && !/^[a-zA-Z0-9._-]+$/.test(env.GEMINI_MODEL)) throw Error('GEMINI_MODEL must be a bare model ID');
if (new URL(env.CLIENT_URL).origin !== env.CLIENT_URL) throw Error('CLIENT_URL must be an origin without a trailing slash');
if (env.NODE_ENV === 'production' && (!aiEnabled || !env.CLIENT_URL.startsWith('https://'))) throw Error('Configure Gemini and HTTPS client origin');
if ([
  env.VAPID_PRIVATE_KEY,
  env.VAPID_PUBLIC_KEY,
  env.VAPID_SUBJECT
].some(Boolean)) for (const key of [
  'VAPID_PRIVATE_KEY',
  'VAPID_PUBLIC_KEY',
  'VAPID_SUBJECT'
])required.parse(env[key]);
