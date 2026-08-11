# 01 — Product spec

## The idea

A Pomodoro timer where the timer *is* the artwork. You pick a mood, start a
25-minute focus session, and a piece of art emerges over those 25 minutes. At
0:00 you can't tell what it is. At 25:00 it's complete and added to your
collection.

The framing that matters: **25 minutes of focus = one finished piece of art.**
Not "a timer with a picture behind it."

## Core rules

### Session flow

1. User picks a **vibe** (mood category).
2. App selects one artwork from that vibe's pool — prefer one not yet collected.
3. Focus session starts (default 25 min). The reveal runs.
4. On completion: artwork is **collected** (permanent, appears in gallery).
5. Break starts (5 min short, 15 min long after every 4 focus sessions).
   **The reveal does not run during breaks.** Breaks show the completed piece.

### Abandonment

If a focus session is stopped early, the artwork is **not** collected and the
reveal is discarded. The same artwork stays in the uncollected pool and gets a
fresh seed next time — so a partial reveal is never a spoiler for later.

This is the whole incentive structure. Do not soften it (no partial credit, no
"resume where you left off" across days).

### Pause

Pausing is allowed and freezes the reveal. Elapsed time excludes paused time.
Pausing is not abandoning.

## The six vibes

| Vibe    | Feeling                          | Pieces |
|---------|----------------------------------|--------|
| Serene  | calm, meditative, soft           | 9      |
| Bold    | high-energy, saturated, graphic  | 3      |
| Surreal | dreamlike, impossible, uncanny   | 6      |
| Minimal | restrained, precise, quiet       | 3      |
| Cosmic  | celestial, vast, night           | 2      |
| Lush    | botanical, overgrown, verdant    | 2      |

**Pools are deliberately uneven.** Cosmic and Lush have 2 pieces each. The
selection logic must handle small pools gracefully:

- Prefer uncollected pieces in the chosen vibe.
- If all are collected, allow repeats (pick the least-recently-seen).
- Never show the same piece twice in a row within a vibe that has ≥2 pieces.
- Do not hide or disable a vibe because its pool is small.
- Surface the pool size honestly in the UI later (e.g. "2 pieces") — but that's
  a design decision, leave a hook, don't style it.

## Collection / gallery

- Collected pieces are viewable full-size, with title and vibe.
- Uncollected pieces appear as locked slots — **no thumbnail, no blurred
  preview, no title.** Revealing anything about an uncollected piece defeats
  the mechanic.
- Show count per vibe (e.g. "Serene 4/9").
- Collection persists in `localStorage`. Include an export/import as JSON so a
  user can't lose everything to a cleared cache. Low priority but plan the
  schema for it (see `docs/02-architecture.md`).

## Explicitly out of scope for v1

- Accounts, sync, backend of any kind
- Task lists, todo integration, stats dashboards
- Custom session lengths beyond a simple settings panel (25/5/15 defaults,
  editable, stored locally)
- Sharing / social
- New artwork generation at runtime (all 25 are static assets)

## Success criteria

1. Cold load to interactive in under 1.5s on 4G.
2. A full 25-minute session with the tab focused stays under ~1% average CPU.
3. At 30% reveal progress, a first-time viewer cannot reliably say whether the
   piece is a landscape, a portrait, or an abstract.
4. The app works fully offline after first load, except for artwork not yet
   fetched.
