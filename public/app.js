import { validLogin, demoDays, recap } from './recap.js';
import { vinyl, boombox, datePage } from './art.js';
import { drawPoster, download, number, dateText, amount } from './poster.js';

const $ = selector => document.querySelector(selector);
const coverTitle = document.title;
const year = $('#year');
const login = $('#login');
const form = $('#form');
const stage = $('#stage');
const player = $('#player');
const bars = [...document.querySelectorAll('.progress i')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const now = new Date();
for (let y = now.getUTCFullYear(); y >= 2008; y--) year.add(new Option(y, y));
function relabel() {
  $('.cover .labelYear').textContent = year.value;
  $('#lastDay').textContent = +year.value === now.getUTCFullYear() ? dateText(now) : 'Dec 31';
  $('#message').textContent = '';
}
year.onchange = relabel;
relabel();
$('#about').onclick = () => $('#info').showModal();
login.oninput = () => { $('#message').textContent = ''; login.removeAttribute('aria-invalid'); };

// A decorative audio divider on the cover, not a chart of a user's activity.
const wave = document.createElementNS('http://www.w3.org/2000/svg', 'path');
wave.setAttribute('d', Array.from({ length: 200 }, (_, i) => {
  const a = 1.5 + 21 * Math.abs(Math.sin(i * .05) * Math.sin(i * .34) * Math.cos(i * 5));
  return `M${i * 5 + 2} ${25 - a}v${2 * a}`;
}).join(''));
$('#wave').append(wave);

let replay, index, timer, returnTo;
let remaining, deadline;
const failures = {
  404: 'We couldn’t find that profile. Check the username and try again.',
  429: 'Too many requests. Try again later or play the demo.',
  502: 'GitHub’s calendar is unavailable. Try again later or play the demo.',
};

async function start(demo) {
  const name = demo ? 'demo' : login.value.trim().replace(/^@/, '');
  const selected = Number(year.value);
  const message = $('#message');
  if (!validLogin(name)) {
    message.textContent = 'Enter a GitHub username using up to 39 letters, numbers or single hyphens.';
    login.setAttribute('aria-invalid', 'true');
    login.focus();
    return;
  }
  returnTo = demo ? $('#demo') : login;
  message.textContent = '';
  for (const field of form.elements) field.disabled = true;
  $('#generate span').textContent = 'Loading…';
  form.setAttribute('aria-busy', 'true');
  $('#about').disabled = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  let summary;
  try {
    if (demo) summary = recap(demoDays(selected));
    else {
      const params = new URLSearchParams({ login: name, year: selected });
      const response = await fetch(`/api/recap?${params}`, { signal: controller.signal });
      if (!response.ok) {
        message.textContent = failures[response.status] || failures[502];
        return;
      }
      ({ summary } = await response.json());
    }
  } catch {
    message.textContent = 'Couldn’t load your calendar. Check your connection or try the demo.';
    return;
  } finally {
    clearTimeout(timeout);
    $('#about').disabled = false;
    for (const field of form.elements) field.disabled = false;
    $('#generate span').textContent = 'Play my year';
    form.removeAttribute('aria-busy');
  }
  if (!summary) {
    message.textContent = `No contributions visible for @${name} in ${selected}. Try another year.`;
    return;
  }
  replay = { login: name, year: selected, demo, summary };
  $('#account').textContent = demo ? 'Demo • Sample data' : `@${name}`;
  $('#range').textContent = `GitHub ${selected} • Jan 1 to ${dateText(summary.end)}`;
  $('#home').hidden = true;
  player.hidden = false;
  document.title = `@${name} • ${selected} • Commit Replay`;
  show(0, !reduced.matches);
  stage.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
form.onsubmit = event => { event.preventDefault(); start(false); };
$('#demo').onclick = () => start(true);

function tracks(s) {
  const { active, total, peak, streak, month } = s;
  const weekday = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][s.weekday];
  const span = streak.length === 1 ? `Your first active day was ${dateText(streak.from)}.`
    : `From ${dateText(streak.from)} to ${dateText(streak.to)}, you didn’t miss a day.`;
  const monthName = dateText(`${month.key}-01`, { month: 'long' });
  return [
    ['Opening track', number(total), total === 1 ? 'contribution' : 'contributions',
      `You showed up on ${number(active)} of ${amount(s.duration, 'day')}. Here’s your year in five tracks.`, $('.cover .tape').outerHTML],
    ['On repeat', amount(streak.length, 'day'), 'your longest streak', span, vinyl()],
    ['Turn it up', monthName, 'your loudest month',
      `You made ${amount(month.count, 'contribution')} in ${monthName}. That’s ${percent(month.count, total)} of your mix.`, boombox()],
    ['Peak volume', dateText(peak.date), 'your biggest day',
      `${amount(peak.count, 'contribution')} in a single day. Your top day of the week was ${weekday}, with ${number(s.weekdayCount)} in total.`, datePage(peak.date)],
    ['Your coding style', s.style[0], '', s.style[1], '<canvas id="poster" width="1080" height="1350"></canvas>'],
  ];
}
function percent(n, total) {
  if (n === total) return '100%';
  return n / total >= .995 ? 'over 99%' : `${Math.round(n / total * 100)}%`;
}

function show(i, play = false) {
  if (!replay || i < 0 || i >= bars.length) return;
  clearTimeout(timer);
  timer = null;
  remaining = 10_000;
  index = i;
  const last = i === bars.length - 1;
  const [track, title, caption, line, art] = tracks(replay.summary)[i];
  document.body.dataset.track = i;
  $('#skip').hidden = last;
  $('#back').disabled = i === 0;
  $('#next').hidden = last;
  bars.forEach((bar, j) => { bar.className = j < i || last ? 'done' : j === i ? 'current' : ''; });
  stage.innerHTML = `<div class="notes">
      <p class="eyebrow">0${i + 1} / 05 &nbsp; ${track}</p>
      <h2 class="${title.length > 7 ? 'long-number' : ''}">${title}</h2>
      ${caption ? `<p class="caption">${caption}</p>` : ''}
      <p class="description">${line}</p>
    </div><div class="art" aria-hidden="true">${art}</div>`;
  if (last) {
    const canvas = $('#poster');
    const current = replay;
    stage.insertAdjacentHTML('beforeend', `<div class="save"><button class="primary" id="save"><svg aria-hidden="true"><use href="#save-icon"/></svg>Save poster</button><p id="saveStatus" role="status"></p></div>`);
    const button = $('#save');
    button.disabled = true;
    Promise.all([$('.cover .cassette').decode(), document.fonts.ready]).then(() => {
      drawPoster(canvas, $('.cover .cassette'), current);
      button.disabled = false;
      button.onclick = () => download(canvas, `commit-replay-${current.login}-${current.year}.png`);
    }).catch(() => {
      if (canvas.isConnected) $('#saveStatus').textContent = 'Poster unavailable. Reload the page to try again.';
    });
  }
  setPlaying(play && !last && !document.hidden);
  if (document.activeElement === document.body) stage.focus({ preventScroll: true });
}

function setPlaying(play) {
  if (timer) {
    clearTimeout(timer);
    remaining = Math.max(0, deadline - performance.now());
    timer = null;
  }
  const last = index === bars.length - 1;
  const label = last ? 'Replay' : play ? 'Pause' : 'Play';
  $('#toggle').setAttribute('aria-label', label);
  $('#toggle use').setAttribute('href', last ? '#rewind' : play ? '#pause' : '#play');
  player.classList.toggle('playing', play);
  if (play) {
    deadline = performance.now() + remaining;
    timer = setTimeout(() => show(index + 1, true), remaining);
  }
}
function toggle() {
  if (index === bars.length - 1) show(0, !reduced.matches);
  else setPlaying(!timer);
}
function close() {
  setPlaying(false);
  replay = null;
  delete document.body.dataset.track;
  player.hidden = true;
  $('#home').hidden = false;
  document.title = coverTitle;
  returnTo.focus();
}
$('#back').onclick = () => show(index - 1);
$('#next').onclick = () => show(index + 1);
$('#toggle').onclick = toggle;
$('#exit').onclick = close;
$('#skip').onclick = () => show(bars.length - 1);
document.addEventListener('keydown', event => {
  if (!replay || event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === 'Escape') close();
  if (event.key === 'ArrowLeft') show(index - 1);
  if (event.key === 'ArrowRight') show(index + 1);
  if (event.code === 'Space' && !event.target.closest('button')) {
    event.preventDefault();
    toggle();
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && replay) setPlaying(false); });
reduced.addEventListener('change', () => { if (reduced.matches && replay) setPlaying(false); });
let touch;
stage.addEventListener('touchstart', event => {
  touch = event.touches.length === 1 ? event.touches[0] : null;
}, { passive: true });
stage.addEventListener('touchcancel', () => { touch = null; });
stage.addEventListener('touchend', event => {
  const start = touch;
  touch = null;
  const end = event.changedTouches[0];
  if (!start || event.touches.length || start.identifier !== end.identifier) return;
  const dx = end.clientX - start.clientX;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(end.clientY - start.clientY) * 1.5) show(index - Math.sign(dx));
});
