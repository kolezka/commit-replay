import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { chromium } from 'playwright-core';
import { createApp } from '../server.mjs';

const sample = [
  { date: '2024-01-01', count: 7 }, { date: '2024-01-02', count: 3 },
  { date: '2024-01-03', count: 0 }, { date: '2024-01-04', count: 12 },
];

async function open(t, width = 390, height = 844, reducedMotion = 'reduce') {
  const server = createApp(async name => name === 'empty' ? [] : sample).listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium', chromiumSandbox: true,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion });
  page.setDefaultTimeout(5000);
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.getByRole('combobox', { name: 'Year' }).selectOption('2024');
  return page;
}

test('a phone user can replay a year and download the actual PNG', async t => {
  const page = await open(t);
  await page.getByRole('textbox', { name: 'GitHub username' }).fill('@example');
  await page.getByText('Play my year').click();
  await page.getByRole('heading', { name: '22', exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Play', exact: true }).count(), 1);
  for (const title of ['2 days', 'January', 'Jan 4', 'Headliner']) {
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.getByRole('heading').innerText(), title);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  }
  const button = page.getByRole('button', { name: 'Save poster' });
  assert.equal(await button.evaluate(el => document.querySelectorAll(`#${el.id}`).length), 1,
    'Save poster must have its own unique target');
  await page.mouse.move(0, 0);
  const box = await button.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 1);
  const positions = await button.evaluate(async node => {
    const values = [];
    for (let frame = 0; frame < 5; frame++) {
      await new Promise(requestAnimationFrame);
      values.push(node.getBoundingClientRect().y);
    }
    return values;
  });
  assert.equal(new Set(positions).size, 1, 'Hovering the lower edge must not shake the button');
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
  assert.equal(file.suggestedFilename(), 'commit-replay-example-2024.png');
  const png = await readFile(await file.path());
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1080, 1350]);
});

test('resume uses the time left, not a second full track', async t => {
  const page = await open(t, 1440, 900, 'no-preference');
  await page.clock.install();
  await page.getByText('Try a demo').click();
  await page.clock.fastForward(6000);
  await page.keyboard.press('Space');
  await page.clock.fastForward(20000);
  assert.equal(await page.locator('body').getAttribute('data-track'), '0');
  await page.keyboard.press('Space');
  await page.clock.fastForward(4200);
  assert.equal(await page.locator('body').getAttribute('data-track'), '1');
});

test('empty data and validation have a recovery path, demo stays labeled', async t => {
  const page = await open(t);
  const input = page.getByRole('textbox');
  await input.fill('bad!');
  await input.press('Enter');
  assert.match(await page.getByRole('alert').innerText(), /Enter a GitHub username/);
  await input.fill('empty');
  await input.press('Enter');
  await page.getByText(/No contributions visible/).waitFor();
  await page.getByText('Try a demo').click();
  await page.getByText('Skip to poster').click();
  assert.ok(await page.getByText(/Sample data/).isVisible());
  await page.keyboard.press('Escape');
  assert.equal(await input.inputValue(), 'empty');
});
