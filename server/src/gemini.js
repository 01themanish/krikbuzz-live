import { env } from './config.js';
import { geminiClient } from './provider.js';
export const generate = geminiClient(env);
