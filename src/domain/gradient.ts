export function getIllustrationIndex(progress: number, illustrationCount: number): number {
  if (illustrationCount <= 1) return 0;
  const clamped = Math.min(Math.max(progress, 0), 1 - Number.EPSILON);
  return Math.round(clamped * (illustrationCount - 1));
}
