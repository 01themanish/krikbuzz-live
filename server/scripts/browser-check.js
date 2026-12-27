import { chromium } from 'playwright-core';
import {fileURLToPath} from 'node:url';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const root = new URL('../..', import.meta.url);
const directory = new URL('.cache/screenshots/', root);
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
        await page.getByRole('button', {name: 'Switch to ' + (colorScheme === 'dark' ? 'light' : 'dark') + ' mode'}).waitFor();
        assert.equal(await page.locator('html').evaluate((el)=>el.classList.contains('dark')), colorScheme === 'dark');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), 'Overflow on ' + route + ' at ' + width);
        const filename = [
          device,
          colorScheme,
          route.replace('/', '-') || 'home'
        ].join('-') + '.png';
        await page.screenshot({
          path: fileURLToPath(new URL(filename, directory)),
          fullPage: false
        });
      }
      await page.getByRole('button', {
        name: 'Switch to ' + (colorScheme === 'dark' ? 'light' : 'dark') + ' mode'
      }).click();
      await page.reload();
      await page.waitForSelector('main h2');
      assert.equal(await page.locator('html').evaluate((el)=>el.classList.contains('dark')), colorScheme !== 'dark');
      if (process.env.CHECK_OFFLINE === '1' && device === 'mobile') {
        const base = process.env.UI_ORIGIN || 'http://localhost:5173';
        await page.goto(base + '/match/scorecard');
        await page.waitForSelector('table');
        await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
        await page.waitForFunction(() => localStorage.getItem('seq') !== null);
        const before = Number(await page.evaluate(() => localStorage.getItem('seq')));
        const score = await page.locator('.score strong').innerText();
        await page.context().setOffline(true);
        await page.reload({waitUntil: 'domcontentloaded'});
        await page.waitForSelector('table', {timeout: 6000});
        await page.getByText(/Score may be stale/).waitFor();
        assert.equal(await page.locator('.score strong').innerText(), score);
        await page.context().setOffline(false);
        await page.waitForFunction(seq => Number(localStorage.getItem('seq')) > seq, before, {timeout: 12000});
        await page.getByText(/Score may be stale/).waitFor({state:'hidden'});
        console.log('Offline reload and live recovery passed');
      }
      console.log(device, colorScheme, routes.length, 'routes checked');
      await page.close();
    }
  }
  assert.deepEqual(errors, []);
} finally{
  await browser.close();
}
