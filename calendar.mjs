function calendarError(status = 502) {
  const messages = {
    404: 'GitHub user not found.',
    429: 'GitHub rate limit reached.',
    502: 'GitHub contribution calendar unavailable.',
  };
  return Object.assign(new Error(messages[status]), { status });
}

function readCount(text) {
  const raw = text.match(/^\s*(No|\d+|\d{1,3}(?:,\d{3})+)\s+contributions?\b/)?.[1];
  const count = raw === 'No' ? 0 : Number(raw?.replaceAll(',', ''));
  if (!Number.isSafeInteger(count)) throw calendarError();
  return count;
}

function parseCalendar(html, start, end) {
  // GitHub groups cells by weekday. The tooltip, not the color level, gives the count.
  const tips = new Map();
  for (const [, attrs, text] of html.matchAll(/<tool-tip\b([^>]*)>([^<]*)<\/tool-tip>/g)) {
    const id = attrs.match(/\sfor="([^"]+)"/)?.[1];
    if (!id) continue;
    if (tips.has(id)) throw calendarError();
    tips.set(id, text);
  }

  const counts = new Map();
  let total = 0;
  for (const [cell] of html.matchAll(/<td\b[^>]*>/g)) {
    const date = cell.match(/\sdata-date="([^"]+)"/)?.[1];
    if (!date) continue;
    const id = cell.match(/\sid="([^"]+)"/)?.[1];
    if (date > end && !tips.has(id)) continue;
    if (counts.has(date) || !tips.has(id)) throw calendarError();
    const count = readCount(tips.get(id));
    counts.set(date, count);
    total += count;
    tips.delete(id);
  }

  // GitHub can return a whole year even for a shorter requested range.
  const heading = html.match(/<h2\b[^>]*\sid="js-contribution-activity-description"[^>]*>([^<]*)<\/h2>/)?.[1];
  if (!heading || readCount(heading) !== total) throw calendarError();

  const days = [];
  const last = Date.parse(end);
  for (let time = Date.parse(start); time <= last; time += 86_400_000) {
    const date = new Date(time).toISOString().slice(0, 10);
    if (!counts.has(date)) throw calendarError();
    days.push({ date, count: counts.get(date) });
  }
  return days;
}

export async function getCalendar(login, year) {
  const today = new Date(Date.now()).toISOString().slice(0, 10);
  const start = `${year}-01-01`;
  const end = today < `${year}-12-31` ? today : `${year}-12-31`;
  const url = `https://github.com/users/${login}/contributions?from=${start}&to=${end}`;

  let response, html;
  try {
    response = await fetch(url, {
      headers: { 'Accept-Language': 'en-US' },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    html = await response.text();
  } catch {
    throw calendarError();
  }

  const { status, headers } = response;
  if (status === 404) throw calendarError(404);
  const throttled = status === 403 && (
    headers.has('retry-after') || headers.get('x-ratelimit-remaining') === '0' ||
    /rate limit|too many requests/i.test(html)
  );
  if (status === 429 || throttled) throw calendarError(429);
  if (status !== 200) throw calendarError();
  return parseCalendar(html, start, end);
}
