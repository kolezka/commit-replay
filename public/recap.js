export function validLogin(login) {
  // Some older GitHub profiles end in a hyphen.
  return typeof login === 'string' && /^[a-z\d](?:[a-z\d]|-(?=[a-z\d]|$)){0,38}$/i.test(login);
}

// The calendar boundary guarantees contiguous, ascending UTC dates. Ties go to the first.
export function recap(days) {
  const months = new Map();
  const weekdays = Array(7).fill(0);
  let total = 0, active = 0, run = 0;
  let peak, streak, month;
  for (const [i, day] of days.entries()) {
    const { date, count } = day;
    if (!count) {
      run = 0;
      continue;
    }
    total += count;
    active++;
    run++;
    if (!streak || run > streak.length) {
      streak = { length: run, from: days[i + 1 - run].date, to: date };
    }
    if (!peak || count > peak.count) peak = day;
    const key = date.slice(0, 7);
    months.set(key, (months.get(key) ?? 0) + count);
    if (!month || months.get(key) > month.count) month = { key, count: months.get(key) };
    weekdays[new Date(date).getUTCDay()] += count;
  }
  if (!total) return null;
  const weekend = weekdays[0] + weekdays[6];
  const weekday = weekdays.indexOf(Math.max(...weekdays));
  const style = persona({ total, active, weekend, peak, streak, month });
  return { total, active, streak, month, peak, weekday, weekdayCount: weekdays[weekday],
    duration: days.length, end: days.at(-1).date, style };
}

function persona({ total, active, weekend, peak, streak, month }) {
  if (active === 1) return ['The Debut', 'One day made the whole record.'];
  if (weekend * 2 > total) return ['Weekend DJ', 'More than half your contributions landed on weekends.'];
  if (streak.length >= 30) return ['The Resident', `An unbroken run of ${streak.length} days. That’s a regular set.`];
  if (active >= 200) return ['Hit Machine', `You put ${active} active days on the calendar.`];
  if (peak.count * 4 >= total) return ['Headliner', 'One day accounted for at least a quarter of your contributions.'];
  if (month.count * 3 >= total) return ['Remix Artist', 'You packed at least a third of your activity into a single month.'];
  return ['The Producer', 'You spread the work out. No single month took a third of the mix.'];
}

// An explicitly labeled sample, never a fallback for failed requests.
export function demoDays(year, today = new Date()) {
  const days = [];
  const last = Math.min(Date.UTC(year, 11, 31), today.getTime());
  let seed = year;
  for (let ms = Date.UTC(year, 0, 1); ms <= last; ms += 86400000) {
    const day = new Date(ms);
    seed = (seed * 16807) % 2147483647;
    const onAir = !days.length || (days.length >= 63 && days.length < 85) || seed % 10 >= 4;
    const count = onAir ? 1 + seed % (day.getUTCMonth() === 8 ? 29 : 14) : 0;
    days.push({ date: day.toISOString().slice(0, 10), count });
  }
  return days;
}
