import { generate } from '../src/gemini.js';
import { aiEnabled } from '../src/config.js';
if (!aiEnabled) throw Error('Set GEMINI_MODEL and GEMINI_API_KEY');
const result = await generate('Classify text as safe or unsafe.', {
  text: 'Nice batting!'
}, [
  'safe',
  'unsafe'
]);
if (result !== 'safe') throw Error('Unexpected classification');
console.log('Gemini structured response verified.');
