import assert from 'node:assert/strict';
import test from 'node:test';
import { demoDays, recap, validLogin } from '../public/recap.js';

const days = (...counts) => counts.map((count, i) => ({
  date: new Date(Date.UTC(2024, 1, 27 + i)).toISOString().slice(0, 10), count,
}));

test('a streak can cross leap day and a month boundary', () => {
  const s = recap(days(0, 4, 1, 8, 3, 0, 8));
  assert.equal(s.total, 24);
  assert.equal(s.active, 5);
  assert.deepEqual(s.streak, { length: 4, from: '2024-02-28', to: '2024-03-02' });
  assert.deepEqual(s.peak, { date: '2024-03-01', count: 8 });
  assert.deepEqual(s.month, { key: '2024-03', count: 19 });
  assert.equal(s.weekdayCount, 8);
  assert.equal(s.weekday, 1);
});

test('an inactive calendar has no fictional peaks or persona', () => {
  assert.equal(recap(days(0, 0, 0)), null);
  assert.equal(recap([]), null);
});

test('one contribution is a one-day debut', () => {
  const s = recap(days(0, 1));
  assert.equal(s.style[0], 'The Debut');
  assert.deepEqual(s.streak, { length: 1, from: '2024-02-28', to: '2024-02-28' });
});

test('tied months, peaks and streaks keep the first occurrence', () => {
  const s = recap(days(2, 1, 0, 2, 1));
  assert.equal(s.month.key, '2024-02');
  assert.equal(s.peak.date, '2024-02-27');
  assert.equal(s.streak.from, '2024-02-27');
});

test('the last streak wins when it is longer, even without a following zero', () => {
  const s = recap(days(5, 0, 1, 7, 18));
  assert.equal(s.streak.length, 3);
  assert.equal(s.style[0], 'Weekend DJ');
});

test('demo stops at today UTC even at the start of the year', () => {
  const cutoff = new Date('2024-01-01T00:01:00Z');
  assert.equal(demoDays(2024, cutoff).length, 1);
  assert.equal(demoDays(2023, cutoff).length, 365);
});

test('only individual GitHub handles pass', () => {
  for (const login of ['a','user-1','a'.repeat(39)]) assert.ok(validLogin(login));
  for (const login of [null, '', 'a'.repeat(40), '@x', '..', 'a--b', '-a', 'foo/bar', 'hello?']) {
    assert.equal(validLogin(login), false);
  }
});

test('legacy profiles can have a trailing hyphen', () => {
  assert.ok(validLogin('c-'));
  assert.equal(validLogin('c--'), false);
});
