# 06 — Design (decided)

This replaces `06-design-tbd.md`. The open questions there are resolved below.
Restyling is still meant to be cheap: every visual value lives in
`src/tokens.css`; `styles.css` stays layout-only.

## Direction

Full-bleed and ambient, not gallery-minimal. The artwork *is* the screen —
edge-to-edge, cover-cropped, no matte or frame. Chrome is neutral dark glass
that recedes once a session is running, so the only color on screen comes
from the art itself (plus a thin accent borrowed from the art's own dominant
hue — see "Adaptive accent" below).

Reference: a Forest/Flow-style focus timer — centered dial at rest, floats
down into a glassmorphic pill once focus starts.

## How much chrome

Dynamic, not fixed:

- **Idle** (picking a vibe/duration): controls centered on screen, no art
  showing yet (neutral dark background).
- **Focus/paused/break, first ~900ms**: the timer appears centered and large
  — a deliberate "starting the session" moment — while the art begins
  revealing full-bleed behind it.
- **After that**: the control cluster animates into a small floating
  glassmorphic pill anchored near the bottom of the screen. This is the one
  chrome animation in the app beyond the reveal itself — deliberate, not
  decorative filler, and it only ever happens once per session (idle→focus).
- The pill holds: remaining time, play/pause, and a live audio waveform.

## Framing

Full bleed. `canvas { width: 100vw; height: 100vh; object-fit: cover; }` —
no border, no radius, no matte. The three orientations (square/landscape/
portrait) all just cover-crop into the viewport; nothing about the layout
needs to change between them.

## Adaptive accent

The shell itself stays fixed dark glass (safer, and it's what makes the pill
readable over any artwork). But the manifest already carries a `dominant`
hex per artwork — use it as a single CSS custom property
(`--accent-dynamic`, set inline on `#app` when a session starts) that tints
the pill's border and the waveform bars. Falls back to the static `--accent`
token before any artwork has loaded. Cheap, and it's the one place per-vibe
color gets to show through the neutral shell.

## Break state

Break shows the just-completed piece, still full-bleed, with its title
visible (see below) and the pill now showing the break countdown. Music
stops (see Music) — break is meant to be looked at, not listened through.

## Completion moment

At 25:00 (or whenever the reveal hits progress 1.0), the artwork's title
fades in centered near the bottom third of the screen, above the pill.
Stays visible through the break. This is the payoff the spec left
undecided — resolved now: a simple opacity fade, ~600ms, no motion beyond
that.

## Session length

Fixed presets, shown in the idle state alongside the vibe picker: **15 / 25
/ 45 / 60** minutes. Selecting one sets the focus duration for the next
session (defaults to 25). No free-form input in v1 — matches the app's
plain, low-decision interaction style. Short/long break durations stay
derived from `storage`'s settings as before, unaffected by the preset.

## Music

Out of v1's original scope; reversed by explicit direction. Calm instrumental
ambient loops, stored as static files the same way artwork is — fetched
once, not bundled. Track sourcing is pending (the user will supply files);
until then `public/audio-manifest.json` lists zero tracks and the player
no-ops silently — every other piece (play/pause, waveform, phase-gated
playback) is fully wired and needs no further code changes once tracks
exist.

- Plays only while a focus session is actively running (not paused, not
  during break/idle — "calm music while the timer is running" is read
  literally).
- Native `<audio>` element + Web Audio `AnalyserNode` for the waveform — zero
  new runtime dependencies, matching the project's non-negotiable constraint.
- The waveform visualizer is the one place in the app that runs a continuous
  `requestAnimationFrame` loop — and only while audio is actually playing.
  This is an intentional, scoped exception to "the reveal is the only
  animation": it's tied 1:1 to audio playback, stops the instant playback
  stops, and costs nothing while idle. The reveal engine's own step-and-idle
  discipline (`docs/03-reveal-engine.md`) is untouched.
- Files live in `public/audio/`, referenced from a small static manifest
  (`public/audio-manifest.json`) — same "no PNGs shipped, generated assets
  gated by a size budget" spirit as the art pipeline, just simpler (no
  build-time transform needed since the source is already compressed audio).

## Title typography

Same system font stack as the rest of the UI (`--font-ui` /
`--font-display` — still no web fonts, that part of the original rule
stands). The title reads as content, not branding, so it doesn't need its
own typeface.

## Token surface (updated)

Added since the placeholder list: `--radius-pill`, `--size-timer-hero`,
`--size-timer-pill`, `--dur-morph`, `--ease-morph`, `--pill-max-w`,
`--accent-dynamic` (set at runtime, not in `tokens.css`).

Removed: `--canvas-frame` / `--canvas-max-w` — the canvas is no longer
framed; `--pill-max-w` replaces the "how wide is the bounded thing on
screen" role for the pill instead.

Everything else (`--bg, --surface, --text, --text-dim, --border, --accent`,
`--space-1…6`, `--radius-sm, --radius-md`, `--font-ui, --font-display`,
`--size-body, --size-label`, `--dur-fast, --dur-slow, --ease`) is unchanged
in shape, just no longer placeholder values.

## Gallery

Not the focus of this pass — carries the same dark glass theme (tokens
only, no structural change) so it doesn't look like a different app, but
its locked-slot / grid layout is untouched.
