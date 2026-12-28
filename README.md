# New Year Countdown 2027

A mobile-ready countdown to New Year 2027 — built with Next.js, React, Tailwind CSS, and canvas-confetti. The page counts down to local midnight on **January 1, 2027**, and celebrates with animated transitions, confetti, and an optional synthesized chime.

## Features

- **Live countdown** to local midnight, automatically dropping finished units (Days → Hours → Minutes → Seconds).
- **Distinct countdown phases:**
  - Standard view with day/hour/minute/second glass cards.
  - **Final Minute** view (`≤ 60s`) showing the remaining seconds.
  - **Final Ten** view (`≤ 10s`) with large pulsing digits and urgent ticks.
  - **Celebration** view at `0s` with a "Happy New Year 2027" entrance, shockwaves, drifting sparkles, and a 12-second confetti burst.
- **Sound effects** (off by default): optionally enable Web Audio ticks during the last 60 seconds and a five-note midnight chime. No audio files are required.
- **Test controls** in the top-right corner:
  - `Test 13s` runs a short rehearsal countdown that ends in the celebration screen, with a button to return to the live countdown.
  - `Confetti` fires the celebration effects on demand.
  - The speaker button toggles sound.
- **Responsive and touch-friendly** layout that adapts from small phones to desktop, with reduced animations under `prefers-reduced-motion`.
- **Performance-minded rendering:** polling pauses when the tab is hidden and stops once the countdown ends; the view only re-renders when a displayed second changes.
- **Timezone-aware:** displays today's localized date and the timezone the countdown is synced to.

## Tech Stack

- [Next.js 16](https://nextjs.org) (App Router)
- [Bun](https://bun.sh) (recommended package manager and script runner)
- [React 19](https://react.dev)
- [TypeScript](https://www.typescriptlang.org)
- [Tailwind CSS 4](https://tailwindcss.com)
- [`canvas-confetti`](https://github.com/catdad/canvas-confetti)
- [`lucide-react`](https://lucide.dev) icons

## Getting Started

### Prerequisites

- [Bun](https://bun.sh) (recommended) or Node.js 20 or newer with npm

### Install and run

With Bun:

```bash
bun install
bun run dev
```

With npm:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available scripts

| Bun command | npm equivalent | Description |
| --- | --- | --- |
| `bun run dev` | `npm run dev` | Start the development server with hot reload |
| `bun run build` | `npm run build` | Create an optimized production build |
| `bun run start` | `npm run start` | Serve the production build |
| `bun run lint` | `npm run lint` | Run ESLint |

## Project Structure

```
src/
├── app/
│   ├── globals.css              # Theme, animations, glass-card styles, reduced-motion rules
│   ├── layout.tsx               # Metadata, viewport, and root layout
│   └── page.tsx                 # Renders the countdown component
└── components/
    └── NewYearCountdown.tsx     # All countdown logic, phases, audio, and confetti
public/                          # Static assets
```

## How It Works

### Countdown timing

- `TARGET_YEAR` is set to `2027`, and `TARGET_TIMESTAMP` is computed as local midnight on January 1 of that year (`new Date(2027, 0, 1)`).
- The countdown runs on the client and updates every 250ms, but only triggers a React render when the displayed second changes.
- A tab-visibility listener pauses polling in background tabs and resumes it when the page becomes visible again.
- Once the countdown reaches zero, polling stops and the celebration runs once.

### Phases

The component renders one of four views based on the remaining time:

| Condition | View |
| --- | --- |
| `totalSeconds > 60` | Standard countdown cards |
| `0 < totalSeconds ≤ 60` | Final Minute |
| `0 < totalSeconds ≤ 10` | Final Ten |
| `totalSeconds === 0` | Celebration |

In the standard view, units are hidden as they reach zero: Days disappear under one day, Hours under one hour, and Minutes under one minute.

### Sound

Sound is opt-in because browsers block autoplaying audio. When enabled, the app lazily creates an `AudioContext` and synthesizes:

- A short tick every second during the last minute, rising in pitch during the final 10 seconds.
- A five-note chime at midnight.

Because audio is generated with the Web Audio API, the project ships without audio assets.

### Test mode

The `Test 13s` button starts a temporary countdown that ends after `TEST_DURATION_SECONDS` (13 seconds), allowing you to preview the final-minute, final-ten, and celebration phases without waiting. Click **Back to Live Countdown** on the celebration screen to return to the real countdown.

## Customization

Most behavior is controlled near the top of `src/components/NewYearCountdown.tsx`:

- **Target year:** change `TARGET_YEAR` (currently `2027`) to count down to a different year.
- **Test duration:** change `TEST_DURATION_SECONDS` (currently `13`).
- **Celebration length:** adjust `duration` in `fireCelebration` (currently 12 seconds).
- **Colors and motion:** update CSS custom properties, keyframes, and `.glass-card` styles in `src/app/globals.css`.
- **Metadata:** update the title and description in `src/app/layout.tsx`.

## Accessibility

- Respects `prefers-reduced-motion: reduce` by disabling decorative animations.
- Interactive controls have accessible labels/titles and visible focus outlines.
- Decorative background elements, sparkles, and shockwave rings are marked `aria-hidden`.
- The `<time>` element includes a machine-readable `dateTime` attribute.

## Deploying

This is a standard Next.js app and deploys cleanly on [Vercel](https://vercel.com) or any Node.js host.

```bash
bun run build
bun run start
```

Or with npm:

```bash
npm run build
npm run start
```

On Vercel, import the repository and use the default Next.js build settings — no environment variables are required.

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [React Documentation](https://react.dev/learn)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
