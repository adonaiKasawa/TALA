export function resumePosition(positionMs: number, durationMs: number, completed: boolean) {
  return !completed && positionMs >= 3000 && positionMs < durationMs - 3000
    ? Math.max(0, Math.min(positionMs, durationMs)) : 0;
}
