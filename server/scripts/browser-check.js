import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const root = new URL('../..', import.meta.url);
const directory = new URL('docs/screenshots/', root);
await mkdir(directory, {
  recursive: true
});
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome'
});
const routes = [
  '',
  'matches',
  'login',
  'signup',
  'match',
  'match/scorecard',
  'match/predictions',
  'match/leaderboard',
  'match/chat',
  'match/ask'
];
const errors = [];
try {
  for (const [device, width, height] of [
    [
      'mobile',
      375,
      812
    ],
    [
      'tablet',
      820,
      1080
    ],
    [
      'desktop',
      1440,
      1000
    ]
  ]){
    for (const colorScheme of [
      'light',
      'dark'
    ]){
      const page = await browser.newPage({
        viewport: {
          width,
          height
        },
        colorScheme
      });
      page.on('pageerror', (e)=>errors.push(e.message));
      for (const route of routes){
        await page.goto((process.env.UI_ORIGIN || 'http://localhost:5173') + '/' + route);
        await page.waitForSelector('main h1,main h2');
        if (route.startsWith('match')) await page.waitForSelector('.team,.score');
        assert.equal(await page.locator('html').evaluate((el)=>el.classList.contains('dark')), colorScheme === 'dark');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), 'Overflow on ' + route + ' at ' + width);
        const filename = [
          device,
          colorScheme,
          route.replace('/', '-') || 'home'
        ].join('-') + '.png';
        await page.screenshot({
          path: new URL(filename, directory).pathname.split('%20').join(' '),
          fullPage: false
        });
      }
      await page.getByRole('button', {
        name: 'Switch to ' + (colorScheme === 'dark' ? 'light' : 'dark') + ' mode'
      }).click();
      await page.reload();
      await page.waitForSelector('main h2');
      assert.equal(await page.locator('html').evaluate((el)=>el.classList.contains('dark')), colorScheme !== 'dark');
      await page.close();
    }
  }
  assert.deepEqual(errors, []);
} finally{
  await browser.close();
}
