// Checks the family passcode and hands out the session cookie.
// Answers JSON to the sign-in form's fetch, and a redirect to a plain form post (no JavaScript).
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, cookieOptions, gate, issueSession, overHttps, safeNext, sameSecret } from '@/lib/session';

export const dynamic = 'force-dynamic';

// Wrong guesses are counted per visitor address and across everyone, in this server's memory.
// The address comes from a header a visitor can fake, so the overall limit is the one that holds.
const WINDOW_MS = 10 * 60_000;
const PER_VISITOR = 5;
const OVERALL = 40;
const failures = new Map<string, number[]>();
let allFailures: number[] = [];

function visitor(request: NextRequest): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}

/** Seconds until another try is allowed, or 0. */
function lockedFor(who: string, now: number): number {
  allFailures = allFailures.filter((at) => now - at < WINDOW_MS);
  const mine = (failures.get(who) ?? []).filter((at) => now - at < WINDOW_MS);
  if (mine.length) failures.set(who, mine);
  else failures.delete(who);
  const wait = (times: number[], limit: number) => (times.length >= limit ? times[times.length - limit]! + WINDOW_MS - now : 0);
  return Math.ceil(Math.max(wait(mine, PER_VISITOR), wait(allFailures, OVERALL)) / 1000);
}

function recordFailure(who: string, now: number): void {
  allFailures.push(now);
  failures.set(who, [...(failures.get(who) ?? []), now]);
  // Keep the map from growing without bound under a flood of made-up addresses.
  if (failures.size > 5000) for (const [key, times] of failures) if (now - times[times.length - 1]! >= WINDOW_MS) failures.delete(key);
}

export async function POST(request: NextRequest) {
  const type = request.headers.get('content-type') ?? '';
  const wantsJson = type.includes('application/json');
  let passcode = '';
  let next: unknown;
  try {
    if (wantsJson) {
      const body = (await request.json()) as { passcode?: unknown; next?: unknown };
      passcode = typeof body?.passcode === 'string' ? body.passcode : '';
      next = body?.next;
    } else {
      const form = await request.formData();
      passcode = String(form.get('passcode') ?? '');
      next = form.get('next');
    }
  } catch {
    // An unreadable body is treated as an empty passcode.
  }
  const to = safeNext(next);
  const headers = { 'cache-control': 'no-store' };
  const answer = (status: number, error: string, code: string, extra: Record<string, string> = {}) =>
    wantsJson
      ? NextResponse.json({ error }, { status, headers: { ...headers, ...extra } })
      : new NextResponse(null, { status: 303, headers: { ...headers, location: `/sign-in?error=${code}&next=${encodeURIComponent(to)}` } });

  const settings = gate();
  if (!settings.on) {
    // Nothing to sign in to on this copy.
    return wantsJson ? NextResponse.json({ ok: true, next: to }, { headers }) : new NextResponse(null, { status: 303, headers: { ...headers, location: to } });
  }
  if (!settings.ready) return answer(503, 'Sign-in is not set up on this server yet: JB_SESSION_SECRET is missing.', 'setup');

  const now = Date.now();
  const who = visitor(request);
  const locked = lockedFor(who, now);
  if (locked > 0) {
    const minutes = Math.ceil(locked / 60);
    return answer(429, `Too many wrong tries. Wait ${minutes} minute${minutes === 1 ? '' : 's'}, then try again.`, 'wait', { 'retry-after': String(locked) });
  }

  if (!passcode || passcode.length > 200 || !sameSecret(passcode.trim(), settings.passcode)) {
    recordFailure(who, now);
    return answer(401, 'That passcode is not right.', 'wrong');
  }

  failures.delete(who);
  const response = wantsJson ? NextResponse.json({ ok: true, next: to }, { headers }) : new NextResponse(null, { status: 303, headers: { ...headers, location: to } });
  response.cookies.set(SESSION_COOKIE, issueSession(settings.key, now), cookieOptions(overHttps(request.headers, request.nextUrl)));
  return response;
}
