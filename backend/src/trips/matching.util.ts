/**
 * Spec Section 8 ranking score (lower is better):
 * pickup_distance_m + dest_distance_m + abs(time_diff_minutes) * 20
 */
export function computeMatchScore(
  pickupDistanceM: number,
  destDistanceM: number,
  timeDiffMinutes: number,
): number {
  return (
    Math.round(pickupDistanceM) +
    Math.round(destDistanceM) +
    Math.round(Math.abs(timeDiffMinutes) * 20)
  );
}

export function timeDiffMinutesBetween(a: Date, b: Date): number {
  return (a.getTime() - b.getTime()) / (60 * 1000);
}

/**
 * Spec Section 7: A user cannot join two trips whose departure times overlap within 2 hours.
 */
export function doDepartureTimesOverlap(departA: Date, departB: Date, windowHours = 2): boolean {
  const diffMs = Math.abs(departA.getTime() - departB.getTime());
  return diffMs < windowHours * 60 * 60 * 1000;
}
