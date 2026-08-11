// Time fraction (elapsed / duration) -> reveal fraction. Piecewise-linear
// control points, eased within each segment so stage boundaries don't show
// as kinks. Tune this table to change the app's most important feel.
export const STAGES = [
  [0.0, 0.0],
  [0.2, 0.08], // barely anything — a suggestion of activity
  [0.6, 0.45], // shapes forming, subject still ambiguous
  [0.95, 0.88], // detail arrives
  [1.0, 1.0], // final flourish in the last 75 seconds
];

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

// Blend of linear and smoothstep — eases the kink at each control point
// without fully flattening the segment's slope into an S-curve.
function mildEase(t) {
  return t + (smoothstep(t) - t) * 0.5;
}

export function timeToReveal(t, stages = STAGES) {
  const clamped = Math.min(1, Math.max(0, t));

  for (let i = 0; i < stages.length - 1; i++) {
    const [t0, r0] = stages[i];
    const [t1, r1] = stages[i + 1];
    const isLastSegment = i === stages.length - 2;
    if (clamped <= t1 || isLastSegment) {
      const span = t1 - t0;
      const segT = span === 0 ? 1 : Math.min(1, Math.max(0, (clamped - t0) / span));
      return r0 + (r1 - r0) * mildEase(segT);
    }
  }

  return 1;
}
