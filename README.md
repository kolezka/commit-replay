# Commit Replay

<img src="public/tape.svg" width="340" align="right" alt="An orange cassette with a yellow smile sticker">

Turn a GitHub contribution calendar into a five-track animated year in review. Play your highlights, see your coding style, then save a **1080 × 1350 PNG** for sharing. No account connection, API key, or build step.

## Play your year

[Open Commit Replay](https://replay.raqz.link/) or run it locally with [Node.js](https://nodejs.org/) 22 or newer from the repository root:

```sh
npm start
```

Open [localhost:3000](http://127.0.0.1:3000). Enter a GitHub username and pick a year, or choose **Try a demo** for a labeled, offline example. The server binds to loopback by default. Set `PORT` to change the port.

<br clear="right">

1. **Opening track:** your contributions and active days.
2. **On repeat:** your longest run of consecutive active days.
3. **Turn it up:** your busiest month and its share of your total.
4. **Peak volume:** your biggest day and the day of the week you contributed most.
5. **Your coding style:** a playful title based on the shape of your activity, plus a poster to keep.

The mixtape is visual, not audio. Use the arrow keys, the on-screen controls or a horizontal swipe. Space toggles playback when the story has focus. Escape takes you back. Manual navigation pauses playback. Reduced motion starts in manual mode.

## What counts

A small Node server requests the [public GitHub calendar](https://docs.github.com/en/account-and-profile/concepts/contributions-on-your-profile) without credentials. A contribution is **not** necessarily a commit. If a profile displays anonymous counts from private work, those counts are included. No private repository details are requested. The calendar uses UTC days, from January 1 to December 31 or today, whichever comes first. Streaks stop at the year's boundaries. Ties use the first date, or Sunday first for days of the week.

The calendar HTML is not a versioned API. GitHub may throttle requests or change its markup. Missing days, unrecognized counts and inconsistent totals return an error rather than a made-up result. A successful summary is reused for up to five minutes in server memory. The app writes no profiles to disk, sets no cookies and loads fonts locally. The poster is rendered in your browser.

## Development

Hosting on another domain? Update the absolute URLs in `public/index.html`, `public/robots.txt` and `public/sitemap.xml`, and the expected origin in `test/server.test.mjs`. The link preview is a static cover, not a user's poster.

```sh
npm test                         # offline calendar, statistics and HTTP tests
npm ci --include=dev             # only needed for browser checks
npm run test:browser             # expects /usr/bin/chromium, or set CHROMIUM
```

Browser checks use Playwright Core with a locally installed Chromium. They cover PNG download, playback timing and recovery from empty results. No GitHub traffic is needed for either suite.

The original illustrations live in `public/tape.svg` and `public/art.js`. Local Latin fonts: [Archivo Black](public/fonts/archivoblack-LICENSE.txt) and [DM Sans](public/fonts/dmsans-LICENSE.txt) under SIL OFL 1.1; [Permanent Marker](public/fonts/permanentmarker-LICENSE.txt), copyright 2010 Font Diner, Inc., under Apache 2.0. Independent project, not affiliated with GitHub.
