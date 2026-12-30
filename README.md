# Become a God

**Overcome your limits.** This is a private, local-first PWA for home bodyweight training. It's built around one goal: an athletic, muscular, well-defined physique.

React 19 · TypeScript · Vite · Tailwind v4 · Dexie (IndexedDB) · GSAP · Recharts · Lucide · vite-plugin-pwa

---

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build → dist/
npm run preview    # serve dist/ (service worker active) at http://localhost:4173
```

## Put it on your iPhone

A PWA has to be served over **HTTPS** before iOS will install it. Any free static host works:

| Host | Command |
| --- | --- |
| **Netlify Drop** | Drag the `dist/` folder onto https://app.netlify.com/drop |
| **Cloudflare Pages** | `npx wrangler pages deploy dist` |
| **Vercel** | `npx vercel deploy dist --prod` |

Then on your iPhone:

1. Open the URL in Safari.
2. Tap Share, then **Add to Home Screen**.
3. Open the app from the Home Screen.

The build uses relative paths and hash routing, so you can host it on any path without extra configuration.

> Data lives in the installed app's storage on the device. On iPhone, Safari and the Home Screen app keep **separate** storage. Install first, and use **Profile → Backup & restore** regularly.

---

## Architecture

```
src/
  data/exercises/        116 exercises: full instructions, muscles, progressions, sources
  data/quotes.ts         motivational sets (set II unlocks at Corporal)
  domain/types.ts        all entity types (profile, programme, sessions, logs, XP, missions…)
  db/db.ts               Dexie schema (IndexedDB). localStorage is not used for data.
  figure/                articulated 2D figure engine: keyframes + two-bone IK → SVG
  services/
    programmeGenerator   assessment → personalised split, warm-ups, cool-downs, time-fitting
    progression          double progression: reps → sets → harder variation; holds & deloads
    sessionService       plan building, set logging, finish pipeline (PRs, progression, XP)
    stats                streaks (planned days only), consistency, volume per muscle group
    coachEngine          on-device rule-based coach that uses only your logged data
    appService           onboarding, backup/restore, clear data
  rank/
    rankDefinitions      14 ranks, configurable XP thresholds, cosmetic rewards
    xpService            idempotent XP ledger (unique keys, per-session and per-day caps)
    rankProgressionService  persisted rank-up queue, history, reconciliation
    missionService       daily and weekly missions derived from logged work
    achievementService   milestones
    rankAnimationController  GSAP timelines for intro and rank-up cinematics
    notificationService  local reminders with quiet hours and per-day de-duplication
  components/            UI primitives, RankEmblem (bevelled SVG from rank/emblem.ts), BodyMap, ExerciseFigure…
  screens/               every screen (see below)
server/coach-proxy.ts    OPTIONAL Cloudflare Worker for AI coach answers (key stays server-side)
```

### Key design decisions

- **Local-first with no backend.** Everything works offline, including the library, player, timers, logging, history and records. Supabase or any other sync is deliberately left out until it's needed.
- **Timers use absolute timestamps** (`endsAt`), not decrementing counters. Locking the phone or switching apps can't make the rest timer drift. Player state is saved to IndexedDB on every change, so **Resume** resumes exactly where you stopped. Screen Wake Lock is requested where the browser supports it.
- **XP can't be farmed.**
  - Every award has a unique ledger key, so the same event can never pay twice.
  - Set XP is capped per session, and sessions under 3 sets earn nothing.
  - Abandoned or discarded sessions earn 0.
  - At most 2 session-completion awards per day.
  - PRs only count from sets you marked as good form, and each PR value can only be rewarded once.
- **Rank-ups are persisted events.** They're written in the same transaction as the XP that causes them, and the overlay is driven by that queue, never by a React render. An interrupted animation replays on the next launch. Several rank-ups in one session play in order, and you can skip them.
- **Progression is earned.** A target only rises after two consecutive clean sessions: every set at the top of the range, good form, and effort ≤ 3/5. Harder variations are *suggested* and only applied when you accept them. Poor form, high effort or missed sets hold the target. Two poor sessions, or a drop of more than 15%, triggers a deload. A low readiness check removes one set per exercise and blocks progression that day.
- **Honest data.** The muscle map shows *logged training volume*, not growth. Measurements are always manual. The coach never invents numbers. The app makes no fat-spot-reduction claims and no timelines.
- **Exercise demos** are an articulated figure animated between authored keyframes, with inverse kinematics so planted hands and feet stay planted. Red marks the primary muscles. Demos honour reduced-motion settings (they show static start and end frames) and pause when off-screen.

### Screens

Splash · Cinematic first-launch intro · Onboarding / fitness assessment · Dashboard · Today's workout · Programme details (editable schedule) · Exercise library (search, categories, level, equipment, impact, tap-the-body muscle filter) · Exercise detail · Workout player + rest timer · Completion · My Progress · Body measurements · Progress photos (on-device, EXIF stripped, compare) · Personal records · Workout history · Session detail · AI fitness coach · Rank profile · Missions · Profile/settings · Notifications · Install guide · Backup & restore · References · Routine editor

### Design rules (v2)

- One job per screen. Home shows only what to do now, the week, and rank. Extra detail is one tap away in a list.
- System font, true black, grouped lists, one red. `accent` is red for text and icons; `blood` is the deeper fill behind white text.
- Leaving the player pauses and saves the workout; Home then shows a red **Resume** card.
- Layout bands live in `src/index.css` (`tab`, `two`, `side`, `short`) and depend on window size, not device. Size full-height screens with `--app-h`, not `100dvh`: iOS 26 starts installed apps one status bar short (WebKit 301108).
- Emblems, logo and app icons all come from `src/rank/emblem.ts`. Run `npm run icons` after changing the dumbbell.

### Known platform limits (honest list)

- **Notifications.** There's no push server, so reminders are checked when the app opens or comes back to the foreground. iOS needs 16.4+ and the installed app.
- **Vibration** isn't available in iOS browsers. Sound cues and on-screen countdowns are used instead.
- **Video.** Demos are the built-in animated figure. No third-party videos are embedded, so nothing depends on external sites and everything works offline.
- **Muscle growth** can't be measured from workout logs. The app tracks training stimulus, and you track the change yourself with measurements and photos.

## Optional AI coach

The built-in coach runs fully on-device. For free-form AI answers, deploy `server/coach-proxy.ts` (instructions are in the file) and paste its URL into **Coach → settings**. The API key lives only in the worker's secrets. The app sends just your message and an anonymous training summary.

## Content & sources

Exercise instructions are written in plain language and aligned with guidance from ACE, the NHS and the British Heart Foundation. The programme-design rules follow meta-analyses on training volume, frequency and load (Schoenfeld et al.). All sources are listed in-app under **Profile → References**. This app isn't medical advice.
