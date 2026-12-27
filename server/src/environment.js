import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum([
    'development',
    'production',
    'test'
  ]).default('development'),
  PORT: z.coerce.number().int().positive().max(65535).default(5000),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
  REDIS_URL: z.string().regex(/^rediss?:\/\//),
  JWT_SECRET: z.string().refine(value => value.trim().length >= 32, 'Use at least 32 non-blank characters'),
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
}).superRefine((env, ctx) => {
  function invalid(field, message) {
    ctx.addIssue({code: 'custom', path: [field], message});
  }
  if (env.GEMINI_MODEL && !/^[a-zA-Z0-9._-]+$/.test(env.GEMINI_MODEL)) {
    invalid('GEMINI_MODEL', 'Use a bare model ID');
  }
  if (!URL.canParse(env.CLIENT_URL) || !/^https?:\/\//.test(env.CLIENT_URL) ||
      new URL(env.CLIENT_URL).origin !== env.CLIENT_URL) {
    invalid('CLIENT_URL', 'Use an HTTP or HTTPS origin without a trailing slash');
  }
  if (env.NODE_ENV === 'production') {
    for (const key of ['GEMINI_API_KEY', 'GEMINI_MODEL']) {
      if (!env[key]?.trim()) invalid(key, 'Required in production');
    }
    if (!env.CLIENT_URL.startsWith('https://')) invalid('CLIENT_URL', 'HTTPS required in production');
  }
  const pushKeys = ['VAPID_PRIVATE_KEY', 'VAPID_PUBLIC_KEY', 'VAPID_SUBJECT'];
  if (pushKeys.some(key => env[key])) {
    for (const key of pushKeys) {
      if (!env[key]?.trim()) invalid(key, 'Required when enabling Web Push');
    }
  }
});

export function parseEnvironment(values) {
  const result = schema.safeParse(values);
  if (!result.success) {
    // Show field names only. Provider URLs and credentials must stay out of logs.
    const fields = [...new Set(result.error.issues.map(issue => issue.path[0]))];
    const hint = fields.includes('JWT_SECRET') ? ' JWT_SECRET needs at least 32 characters.' : '';
    throw new Error('Check backend environment variables: ' + fields.join(', ') + '.' + hint);
  }
  return result.data;
}
