// src/match/aussie/view/flight.ts — how much of a kick is still to come, 1 at the boot and 0
// at the drop (or at the line, for one that crosses it `reach` of the way along).
export function flightDrop(f: { t0: number; ticks: number }, reach: number, tick: number): number {
  return Math.max(0, Math.min(1, 1 - (tick - f.t0) / Math.max(1, f.ticks * reach)));
}
