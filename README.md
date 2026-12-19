# Voice Notes Studio

A voice-note recorder and player that runs entirely in the browser: a headless, framework-agnostic audio core with React bindings, offline storage, and an accessible, internationalised UI.

![Recording in progress with three saved notes, light theme](docs/images/app-light.png)

*Screenshot of the real app. The audio is Chromium's synthetic microphone (periodic beeps), not speech.*

## The problem

Browser audio demos tend to work only on the happy path. A recorder has to cope with a permission prompt the user abandons, a double-clicked button, an unplugged microphone, a WebM file with no duration, and a list that grows without limit. It also has to work for someone who uses only a keyboard or a screen reader, or reads right to left. This project is a small app built to handle those cases and to test them.

## Features

- Record, pause, resume, discard; live input waveform and clock.
- Play, seek (pointer or keyboard), playback speed, rename, download, delete.
- Recordings persist in IndexedDB. Nothing is sent to a server.
- Installable PWA that loads and records offline after the first visit.
- Virtualized recordings list.
- Full keyboard operation, live-region announcements, deliberate focus management.
- English, Spanish and Arabic (right-to-left); light, dark and system themes; layout down to 320 px.

| Dark theme | Arabic, narrow screen |
| --- | --- |
| ![Dark theme](docs/images/app-dark.png) | <img src="docs/images/mobile-arabic.png" alt="Arabic right-to-left layout on a phone-sized screen" width="280"> |

## Architecture

```mermaid
flowchart LR
  subgraph ui["React layer"]
    App["App and components"]
    Hooks["Bindings (useSyncExternalStore)"]
    I18n["i18n (en, es, ar)"]
  end
  subgraph core["Headless core (no React)"]
    Machine["State machine (pure)"]
    Recorder["Recorder controller"]
    Player["Player controller"]
    Repo["Repository"]
    Analyze["Peak analysis"]
  end
  subgraph browser["Browser APIs"]
    Media["getUserMedia, MediaRecorder, AnalyserNode"]
    Audio["HTMLAudioElement"]
    IDB[("IndexedDB")]
    Worker["Web Worker"]
  end
  App --> Hooks
  App --> I18n
  Hooks --> Recorder
  Hooks --> Player
  App --> Repo
  App --> Analyze
  Recorder --> Machine
  Recorder -- "RecorderEnv" --> Media
  Player -- "PlayerEnv" --> Audio
  Repo --> IDB
  Analyze --> Worker
```

**The core has no React in it.** `createRecorder` and `createPlayer` own the browser resources and expose `subscribe` / `getSnapshot`, which React consumes through `useSyncExternalStore`. Browser APIs reach the controllers through two narrow interfaces (`RecorderEnv`, `PlayerEnv`), so the unit tests drive races and failures with fakes in plain Node. Only the React binding exists; other frameworks would need their own, which I have not written.

**The lifecycle is explicit.** Every legal recorder transition is a row in a table:

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> requesting: START
  requesting --> recording: GRANTED
  recording --> paused: PAUSE
  paused --> recording: RESUME
  recording --> stopping: STOP
  paused --> stopping: STOP
  stopping --> idle: FINISHED
  requesting --> idle: CANCEL
  recording --> idle: CANCEL
  paused --> idle: CANCEL
  requesting --> error: FAIL
  recording --> error: FAIL
  paused --> error: FAIL
  stopping --> error: FAIL
  error --> requesting: START
  error --> idle: CANCEL
  stopping --> idle: CANCEL
```

The controller performs a side effect only when the table accepts the event, so a second click or a late callback does nothing.

**From Stop to a saved note:**

```mermaid
sequenceDiagram
  actor U as User
  participant R as Recorder
  participant M as MediaRecorder
  participant A as analyzePeaks
  participant W as Worker
  participant DB as IndexedDB
  U->>R: stop()
  R->>M: stop()
  M-->>R: dataavailable, then stop
  R->>R: release microphone
  R-->>A: take (blob, duration)
  A->>A: decodeAudioData
  A->>W: samples (transferred)
  W-->>A: 160 peaks
  A->>DB: one transaction: metadata and audio
  DB-->>U: row appears, "Saved" announced
```

## Design decisions and trade-offs

| Decision | Why | Cost |
| --- | --- | --- |
| Hand-written state table instead of a state-machine library | Six states fit on a screen and are trivial to test | No hierarchy or visualiser tooling |
| Duration measured by the recorder, not read from the file | Chromium reports `Infinity` for MediaRecorder WebM | Stored value is wall-clock time between events, not the encoder's sample count |
| Metadata and audio in separate object stores | Listing never loads audio | Two writes that must share a transaction |
| Peaks computed once at save, in a worker | Keeps the sample scan off the UI thread; drawing is then cheap | The whole take is decoded into memory first |
| Live metering on the main thread | `AnalyserNode` is read from there; it is 2048 samples per frame | Stops updating in a background tab (recording continues) |
| Canvas painted outside React while recording | No re-render per frame | Imperative code in one component |
| `aria-activedescendant` listbox | Focus survives rows being unmounted | Screen-reader browse mode only sees rendered rows |
| Fixed row height | Visible range is O(1) arithmetic | Long names are truncated |
| One button for Record and Stop, `aria-disabled` while busy | Keyboard focus is never dropped | The label changes under the focus |
| Single-key shortcuts can be switched off | WCAG 2.1.4 | One more setting |
| Timelines stay left to right in Arabic | Usual convention for media controls | A deliberate exception to mirroring |
| A small hand-written i18n layer on `Intl` | Three locales; TypeScript rejects a missing key | No ICU message syntax, no lazy loading |
| Own service worker, generated at build | Precaches exactly the emitted files | No "update available" prompt |

The only runtime dependencies are `react` and `react-dom`.

## Run it locally

Prerequisites: Node.js 20 or 22 LTS (recommended; developed on 21.7.1, which is why tool versions are pinned a little behind), npm, and a current browser. No API keys, accounts or environment variables.

Windows (PowerShell) and macOS/Linux use the same commands, from the project folder:

```sh
npm ci
npm run dev        # http://localhost:8131
```

Production build, including the service worker:

```sh
npm run build
npm run preview    # http://localhost:8130
```

The microphone only works on `localhost` or over HTTPS.

## Testing

```sh
npx playwright install chromium   # once; on Linux add --with-deps
npm run check                     # unit tests, type check + build, size budget, end-to-end
```

Individually: `npm test`, `npm run typecheck`, `npm run size`, `npm run e2e` (needs a prior `npm run build`). `npm run bench` and `npm run screenshots` regenerate the numbers and images here. GitHub Actions runs `npm run check` (the workflow has not run yet).

- **Unit (Vitest):** state machine, recorder races (cancel during the permission prompt, device unplugged, double start), player, peaks, windowing, IndexedDB (on `fake-indexeddb`), plural rules and catalog placeholders.
- **End-to-end (Playwright, Chromium):** real MediaRecorder, IndexedDB, worker and service worker, with Chromium's fake microphone. The denied-permission case stubs `getUserMedia`.
- **Accessibility:** axe on empty, recording, library, rename and dialog states in light and dark, plus Arabic.

## Measured results

Measured on a Windows 11 machine (Intel Core i5-10210U, 8 logical CPUs, no GPU), headless Chromium (Playwright 1.49.1), while the machine was **heavily loaded by other work (CPU at or near 100%)**. Treat timings as pessimistic and compare them only with each other.

**Quality gates**

| Gate | Result |
| --- | --- |
| Unit tests | 32 of 32 passed |
| End-to-end, including axe | 19 of 19 passed; axe reported no violations in the scanned states |
| Bundle budget (gzip) | JavaScript 56.42 KiB of 65 KiB; CSS 1.29 KiB of 3 KiB |

**Peak computation on the main thread versus in a worker** (`npm run bench`, synthetic 48 kHz mono samples, median of 5). The longest gap between animation frames is what a user would feel as a freeze.

| Audio length | Where | Total time | Longest frame gap |
| --- | --- | --- | --- |
| 1 min | main thread | 15 ms | 18 ms |
| 1 min | worker | 15 ms | 18 ms |
| 10 min | main thread | 166 ms | 167 ms |
| 10 min | worker | 199 ms | 18 ms |

The worker makes no visible difference for short notes, and it is slightly slower in total for long ones. What it buys is that a 10-minute take no longer freezes the UI for about 170 ms. This measures the peak scan only, not decoding.

**List with synthetic recordings:** 13 rows in the DOM at 500, 1000, 1500 and 2000 recordings. Adding a batch of 500 took 0.5 to 1.2 s (generation, IndexedDB write and render, including test-driver overhead). Reload to first visible row with 2000 stored: 1.1 s, since all metadata is read at startup.

**Lighthouse 12.2.1**, run once per preset against the local production build (no real network):

| Preset | Performance | Accessibility | Best practices | SEO | LCP | Total blocking time |
| --- | --- | --- | --- | --- | --- | --- |
| Mobile (simulated throttling) | 94 | 100 | 100 | 100 | 1.4 s | 270 ms |
| Desktop | 100 | 100 | 100 | 100 | 0.4 s | 0 ms |

Performance scores move with machine load: an earlier mobile run scored 99. Lighthouse is not a project dependency or part of CI.

## Deploying as a static site

`npm run build` produces `dist/`, which is the whole app. Asset URLs are relative, so it works at a domain root or a sub-path (GitHub Pages, Netlify, Cloudflare Pages, S3 behind a CDN). Requirements: HTTPS, and serve `sw.js` and `index.html` without long-lived caching so updates are picked up. Not deployed or tested on any host.

## Limitations and next steps

- **A take lives in memory until you stop.** A crash or closed tab loses it. Next: persist chunks as they arrive.
- **Long recordings are expensive.** Peak analysis decodes the whole file; an hour of 44.1 kHz mono is about 635 MB of Float32 samples, plus a copy. Next: accumulate peaks while recording with an AudioWorklet.
- **Chromium only.** Safari and Firefox paths (MP4, other encoders) are untested, as are real microphones and real permission prompts in the automated suite.
- **No screen-reader testing.** axe catches only part of WCAG; NVDA and VoiceOver passes are still needed.
- **Translations** have not been reviewed by native speakers.
- **No multi-tab sync**, and failures of rename or delete are not surfaced to the user.
- **Storage can be evicted** by the browser; the app asks for persistent storage but may not get it. Download is the only export.

## Project layout

```text
src/
  core/      headless: state machine, recorder, player, db, peaks, worker, browser adapters
  react/     hooks that bind the core to React
  ui/        components and canvas drawing
  i18n/      en, es, ar catalogs and formatting
build/       service worker Vite plugin
tests/       unit/ (Vitest) and e2e/ (Playwright)
scripts/     bundle budget, benchmark, screenshots
docs/images/ screenshots
```

## License

MIT
