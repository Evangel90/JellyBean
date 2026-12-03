// Checks the family passcode and signs this browser in as the demo family.
// The passcode guards the demo family only; a parent with their own wallet signs in at /sign-in/wallet.
// Answers JSON to the sign-in form's fetch, and a redirect to a plain form post (no JavaScript).
import { NextResponse, type NextRequest } from 'next/server';
import { DEMO_FAMILY, FAMILY_COOKIE, FAMILY_SECONDS, issueFamily } from '@/lib/family';
import { KID_COOKIE } from '@/lib/kidmode';
import { failureLimit, visitor } from '@/lib/ratelimit';
import { SESSION_COOKIE, cookieOptions, gate, issueSession, overHttps, safeNext, sameSecret } from '@/lib/session';

export const dynamic = 'force-dynamic';

// Wrong guesses are counted per visitor address and across everyone, in this server's memory.
const limit = failureLimit({ perVisitor: 5, overall: 40 });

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

  const secure = overHttps(request.headers, request.nextUrl);
  /** Signed in as the demo family, with the passcode session when there is a passcode. */
  const welcome = (session: string | null) => {
    const response = wantsJson ? NextResponse.json({ ok: true, next: to }, { headers }) : new NextResponse(null, { status: 303, headers: { ...headers, location: to } });
    if (session) response.cookies.set(SESSION_COOKIE, session, cookieOptions(secure));
    response.cookies.set(FAMILY_COOKIE, issueFamily(DEMO_FAMILY), cookieOptions(secure, FAMILY_SECONDS));
    response.cookies.set(KID_COOKIE, '', cookieOptions(secure, 0));
    return response;
  };

  const settings = gate();
  // No passcode on this copy: the demo is open, the same as /sign-in/demo.
  if (!settings.on) return welcome(null);
  if (!settings.ready) return answer(503, 'Sign-in is not set up on this server yet: JB_SESSION_SECRET is missing.', 'setup');

  const now = Date.now();
  const who = visitor(request);
  const locked = limit.lockedFor(who, now);
  if (locked > 0) {
    const minutes = Math.ceil(locked / 60);
    return answer(429, `Too many wrong tries. Wait ${minutes} minute${minutes === 1 ? '' : 's'}, then try again.`, 'wait', { 'retry-after': String(locked) });
  }

  if (!passcode || passcode.length > 200 || !sameSecret(passcode.trim(), settings.passcode)) {
    limit.record(who, now);
    return answer(401, 'That passcode is not right.', 'wrong');
  }

  limit.clear(who);
  return welcome(issueSession(settings.key, now));
}
