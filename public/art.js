// The only variable text in these illustrations is a formatted UTC date.
const glints = `<path fill="var(--ink)" d="M91 44Q93 100 142 102Q93 105 91 160Q88 105 40 102Q88 100 91 44 M155 12Q157 43 183 45Q157 47 155 79Q153 47 127 45Q153 43 155 12 M530 345Q532 394 573 396Q532 398 530 447Q528 398 487 396Q528 394 530 345"/>`;

function sleeve(content) {
  return `<svg class="sleeve" viewBox="0 0 600 500" aria-hidden="true">${glints}${content}</svg>`;
}

export function vinyl() {
  const grooves = Array.from({ length: 31 }, (_, i) =>
    `<circle r="${110 + 4 * i}" stroke="${i % 7 === 0 ? '#75727c' : '#373541'}" stroke-width="2"/>`).join('');
  return sleeve(`<g transform="translate(302 249)">
    <circle r="232" cx="6" cy="8" fill="var(--blue)"/>
    <circle r="232" fill="var(--black)"/>${grooves}
    <path d="M-95 34-218 81A232 232 0 0 1-210-99L-93-42ZM95-34 218-81A232 232 0 0 1 210 99L93 42Z" fill="#fff" opacity=".1" transform="rotate(40)"/>
    <circle r="102" fill="var(--red)"/><circle r="92" stroke="var(--black)"/>
    <path d="M-54-12A55 55 0 0 1 38-41L49-52V-15H12L25-29A36 36 0 0 0-35-12ZM54 12A55 55 0 0 1-38 41L-49 52V15H-12L-25 29A36 36 0 0 0 35 12Z" fill="var(--black)"/>
    <circle r="11" fill="var(--mint)" stroke="var(--black)" stroke-width="4"/>
  </g>`);
}

export function boombox() {
  const speaker = x => `<g transform="translate(${x} 309)">
    <circle r="95" fill="var(--black)"/><circle r="83" stroke="#565463"/><circle r="75" stroke="var(--cream)" stroke-width="3"/>
    <circle r="66" fill="#353240"/><circle r="47" fill="#201f2b"/><circle r="32" fill="var(--yellow)"/>
    <path d="M-19 0Q-16-16-4-17" stroke="var(--cream)" stroke-width="6"/>
  </g>`;
  return sleeve(`<g transform="rotate(-10 300 260)" stroke="var(--black)" stroke-width="7">
    <path d="M149 178V81Q149 63 167 63H433Q451 63 451 81V178" stroke-width="28"/>
    <path d="M479 140 557 10M510 89 366 25" stroke-width="6"/>
    <rect x="39" y="139" width="545" height="307" rx="25" fill="#17246e"/>
    <rect x="25" y="122" width="545" height="307" rx="25" fill="var(--blue)"/>
    <rect x="47" y="143" width="500" height="52" rx="8" fill="var(--cream)"/>
    <path d="M60 155H536" stroke-dasharray="1 8" stroke-width="12" stroke-linecap="butt"/>
    <path d="M60 176H536" stroke-width="3"/><path d="M417 147V191" stroke="var(--red)"/>
    ${speaker(148)}${speaker(445)}
    <rect x="254" y="222" width="85" height="125" rx="7" fill="var(--cream)"/>
    <path d="M269 239V330M297 239V330M325 239V330" stroke-width="4"/>
    <path d="M262 261H276M290 313H304M318 276H332" stroke-width="12"/>
    <rect x="252" y="364" width="90" height="27" rx="3" fill="var(--red)"/>
    <path d="M281 368V386M312 368V386" stroke-width="4"/>
  </g>`);
}

export function datePage(date) {
  const label = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(new Date(date));
  return sleeve(`<g transform="rotate(10 300 250)">
    <g stroke="var(--black)" stroke-width="7">
      <rect x="137" y="81" width="370" height="367" rx="24" fill="var(--black)"/>
      <rect x="123" y="72" width="370" height="365" rx="24" fill="var(--yellow)"/>
      <rect x="109" y="60" width="370" height="365" rx="24" fill="var(--cream)"/>
      <path d="M109 167V84Q109 60 133 60H455Q479 60 479 84V167Z" fill="var(--blue)"/>
      <path d="M175 33V86M410 33V86" stroke-width="23"/>
      <path d="M390 425 479 336V393Q479 425 450 425Z" fill="var(--yellow)"/>
    </g>
    <g text-anchor="middle" font-family="Archivo,sans-serif">
      <text x="294" y="141" font-size="32" fill="var(--cream)">${label}</text>
      <text x="289" y="370" font-size="234" letter-spacing="-19" fill="var(--black)">${date.slice(-2)}</text>
    </g>
  </g>`);
}
