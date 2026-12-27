import 'dotenv/config';
import {parseEnvironment} from './environment.js';

export const env = parseEnvironment(process.env);
export const aiEnabled = Boolean(env.GEMINI_API_KEY && env.GEMINI_MODEL);
