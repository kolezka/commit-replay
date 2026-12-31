const display = 'Archivo, sans-serif';
const body = 'DM, sans-serif';

export function dateText(date, options = { month: 'short', day: 'numeric' }) {
  return new Date(date).toLocaleDateString('en-US', { timeZone: 'UTC', ...options });
}
export const number = value => value.toLocaleString('en-US');
export const amount = (n, unit) => `${number(n)} ${unit}${n === 1 ? '' : 's'}`;

export function drawPoster(canvas, tape, { login, year, demo, summary: s }) {
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  const tokens = getComputedStyle(document.documentElement);
  const color = key => tokens.getPropertyValue(`--${key}`).trim();
  function line(text, x, y, font, ink = 'cream', limit = 952) {
    ctx.fillStyle = color(ink);
    ctx.font = font;
    ctx.fillText(text, x, y, limit);
  }
  ctx.fillStyle = color('blue');
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color('yellow');
  ctx.fill(new Path2D('M60 81 94 58V78L126 58V104L94 84V104Z'));
  ctx.letterSpacing = '-2px';
  line('Commit Replay', 139, 95, `42px ${display}`);
  ctx.textAlign = 'right';
  ctx.letterSpacing = '0px';
  line(`${demo ? 'DEMO  /  ' : ''}GitHub  ${year}`, 1016, 94, `800 36px ${body}`);
  ctx.textAlign = 'center';
  ctx.letterSpacing = '-6px';
  line(s.style[0], 540, 245, `124px ${display}`, 'yellow');
  ctx.letterSpacing = '0px';
  line(`@${login}`, 540, 309, `720 48px ${body}`);
  ctx.save();
  ctx.translate(150, 308);
  ctx.scale(.78, .78);
  ctx.drawImage(tape, 0, 0, 1000, 850);
  ctx.translate(442.5, 253);
  ctx.rotate(-14 * Math.PI / 180);
  line(`GitHub ${year}`, 0, 23, '74px Marker, cursive', 'black', 450);
  ctx.restore();
  ctx.fillStyle = color('cream');
  ctx.fillRect(62, 996, 956, 4);
  ctx.fillRect(62, 1186, 956, 4);
  for (const [i, [value, label]] of [
    [number(s.total), s.total === 1 ? 'Contribution' : 'Contributions'],
    [s.active, s.active === 1 ? 'Active day' : 'Active days'],
    [amount(s.streak.length, 'day'), 'Longest streak'],
  ].entries()) {
    const x = 218 + i * 322;
    ctx.letterSpacing = '-3px';
    line(value, x, 1092, `74px ${display}`, 'yellow', 295);
    ctx.letterSpacing = '0px';
    line(label, x, 1146, `650 35px ${body}`);
  }
  line(`Peak: ${dateText(s.peak.date)}  /  ${amount(s.peak.count, 'contribution')}`, 540, 1253, `750 39px ${body}`);
  line(`${demo ? 'Sample data' : 'GitHub calendar'}  •  Jan 1 to ${dateText(s.end)}, ${year}`, 540, 1306, `500 30px ${body}`);
}

export function download(canvas, filename) {
  const status = document.querySelector('#saveStatus');
  status.textContent = '';
  canvas.toBlob(blob => {
    if (!blob) {
      if (status.isConnected) status.textContent = 'Could not save. Try again in another browser.';
      return;
    }
    const link = document.createElement('a');
    link.download = filename;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  }, 'image/png');
}
