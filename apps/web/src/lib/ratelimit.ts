// Counts failed tries in this server's memory: per visitor address and across everyone.
// The address comes from a header a visitor can fake, so the overall limit is the one that holds.
import type { NextRequest } from 'next/server';

export function visitor(request: NextRequest): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}

export function failureLimit({ perVisitor, overall, windowMs = 10 * 60_000 }: { perVisitor: number; overall: number; windowMs?: number }) {
  const failures = new Map<string, number[]>();
  let all: number[] = [];
  return {
    /** Seconds until another try is allowed, or 0. */
    lockedFor(who: string, now: number): number {
      all = all.filter((at) => now - at < windowMs);
      const mine = (failures.get(who) ?? []).filter((at) => now - at < windowMs);
      if (mine.length) failures.set(who, mine);
      else failures.delete(who);
      const wait = (times: number[], limit: number) => (times.length >= limit ? times[times.length - limit]! + windowMs - now : 0);
      return Math.ceil(Math.max(wait(mine, perVisitor), wait(all, overall)) / 1000);
    },
    record(who: string, now: number): void {
      all.push(now);
      failures.set(who, [...(failures.get(who) ?? []), now]);
      // Keep the map from growing without bound under a flood of made-up addresses.
      if (failures.size > 5000) for (const [key, times] of failures) if (now - times[times.length - 1]! >= windowMs) failures.delete(key);
    },
    clear(who: string): void {
      failures.delete(who);
    },
  };
}
