// Pure param math, free of any Store/scene dependency so scene modules and
// state.js can both import it without a circular import between them.
export function norm01(p, v) {
  return (v - p.min) / (p.max - p.min);
}
export function denorm(p, t) {
  let v = p.min + t * (p.max - p.min);
  if (p.step) v = Math.round(v / p.step) * p.step;
  return Math.min(p.max, Math.max(p.min, v));
}
