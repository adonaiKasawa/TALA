export function trimEdge(start: number, end: number, duration: number, edge: 'start' | 'end', value: number): [number, number] {
  if (!Number.isFinite(value)) return [start, end];
  const seconds = Math.round(value * 1000) / 1000;
  return edge === 'start' ? [Math.max(0, Math.min(end - .25, seconds)), end] : [start, Math.min(duration, Math.max(start + .25, seconds))];
}
export function precisionLabel(seconds: number) {
  const milliseconds = Math.max(0, Math.round(seconds * 1000));
  return Math.floor(milliseconds / 60000) + ':' + String(Math.floor(milliseconds / 1000) % 60).padStart(2, '0') + '.' + String(milliseconds % 1000).padStart(3, '0');
}
export function tickInterval(pixelsPerSecond: number) {
  return [.01, .02, .05, .1, .2, .5, 1, 2, 5, 10, 20, 30, 60, 120, 300, 600, 1800].find(step => step * pixelsPerSecond >= 48) || 3600;
}
