import assert from 'node:assert/strict';
import test from 'node:test';
import { getCalendar } from '../calendar.mjs';

const sample = `
  <h2 id="js-contribution-activity-description" class="f4">
    1,235
    contributions in 2026
  </h2>
  <td data-date="2026-01-03" id="day-c" data-level="4"></td>
  <td id="day-a" data-date="2026-01-01" data-level="0"></td>
  <td data-date="2026-01-02" id="day-b" data-level="1"></td>
  <td data-date="2026-01-04" id="future"></td>
  <tool-tip id="tooltip-b" for="day-b" class="sr-only">1 contribution on January 2nd.</tool-tip>
  <tool-tip for="day-c">1,234 contributions on January 3rd.</tool-tip>
  <tool-tip for="day-a">No contributions on January 1st.</tool-tip>`;

function fixture(t, body, status = 200, headers = {}) {
  t.mock.method(Date, 'now', () => Date.parse('2026-01-03T00:01:00Z'));
  return t.mock.method(globalThis, 'fetch', async () => new Response(body, { status, headers }));
}

test('joins by id, orders by UTC day and excludes future cells', async (t) => {
  const fetch = fixture(t, sample);
  assert.deepEqual(await getCalendar('octocat', 2026), [
    { date: '2026-01-01', count: 0 },
    { date: '2026-01-02', count: 1 },
    { date: '2026-01-03', count: 1234 },
  ]);
  assert.equal(fetch.mock.callCount(), 1);
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(String(url), 'https://github.com/users/octocat/contributions?from=2026-01-01&to=2026-01-03');
  assert.deepEqual(options.headers, { 'Accept-Language': 'en-US' });
  assert.equal(options.redirect, 'error');
});

test('checks a whole-year heading before trimming days after the UTC cutoff', async (t) => {
  fixture(t, sample.replace('1,235', '1,240') +
    '<tool-tip for="future">5 contributions on January 4th.</tool-tip>');
  const days = await getCalendar('octocat', 2026);
  assert.equal(days.length, 3);
  assert.equal(days.at(-1).date, '2026-01-03');
  assert.equal(days.reduce((n, d) => n + d.count, 0), 1235);
});

for (const [year, length] of [[2024, 366], [2025, 365]]) {
  test(`returns all ${length} days of an inactive ${year}`, async (t) => {
    const expected = Array.from({ length }, (_, i) => ({
      date: new Date(Date.UTC(year, 0, i + 1)).toISOString().slice(0, 10), count: 0,
    }));
    const html = expected.map(({ date }, i) => `
      <td data-date="${date}" id="day-${i}"></td>
      <tool-tip for="day-${i}">No contributions on this date.</tool-tip>`).join('');
    fixture(t, `<h2 id="js-contribution-activity-description">0 contributions in ${year}</h2>${html}`);
    assert.deepEqual(await getCalendar('octocat', year), expected);
  });
}

for (const [name, html] of [
  ['non-calendar page', '<html>Unavailable</html>'],
  ['missing zero day', sample.replace('data-date="2026-01-01"', '')],
  ['missing tooltip', sample.replace('for="day-b"', 'for="other"')],
  ['reused id', sample.replace('id="day-c"', 'id="day-a"')],
  ['duplicate date', sample + '<td data-date="2026-01-01" id="day-a"></td>'],
  ['duplicate tooltip', sample + '<tool-tip for="day-a">1 contribution</tool-tip>'],
  ['malformed count', sample.replace('1,234', '1,23')],
  ['negative count', sample.replace('1,234', '-1')],
  ['mismatched total', sample.replace('1,235', '1,236')],
  ['unrecognized total', sample.replace('1,235', '<span>1,236</span>')],
]) {
  test(`rejects ${name} instead of returning partial data`, async (t) => {
    fixture(t, html);
    await assert.rejects(getCalendar('octocat', 2026), { status: 502 });
  });
}

for (const [status, headers, expected] of [
  [404, {}, 404], [429, {}, 429], [403, { 'retry-after': '60' }, 429],
  [403, {}, 502], [503, {}, 502],
]) {
  test(`maps HTTP ${status} to ${expected} without exposing the response`, async (t) => {
    fixture(t, 'upstream details', status, headers);
    await assert.rejects(getCalendar('octocat', 2026), (error) => {
      assert.ok(error instanceof Error);
      assert.equal(error.status, expected);
      assert.doesNotMatch(error.message, /upstream details/);
      return true;
    });
  });
}

test('sanitizes transport failures', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('upstream details'); });
  await assert.rejects(getCalendar('octocat', 2026), {
    status: 502, message: 'GitHub contribution calendar unavailable.',
  });
});
