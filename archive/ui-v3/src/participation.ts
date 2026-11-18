/** Convert earned/possible participation to extra credit out of 10. */
export function participationBonus(ratio: string): number | null {
  const match = ratio.trim().match(/^(\d+(?:\.\d*)?|\.\d+)\s*\/\s*(\d+(?:\.\d*)?|\.\d+)$/);
  if (!match) return null;
  const earned = Number(match[1]);
  const possible = Number(match[2]);
  if (!Number.isFinite(earned) || !Number.isFinite(possible) || possible <= 0 || earned > possible) return null;
  return (earned / possible) * 10;
}
