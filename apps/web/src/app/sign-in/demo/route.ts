// "Try the demo": signs this browser in as the demo family, the sample family whose keys the server holds.
// Where a family passcode is set it guards the demo, so this route refuses and the passcode form
// (/sign-in/attempt) is the way in. Answers JSON to a fetch and a redirect to a plain form post.
import { NextResponse, type NextRequest } from 'next/server';
import { DEMO_FAMILY, FAMILY_COOKIE, FAMILY_SECONDS, issueFamily } from '@/lib/family';
import { KID_COOKIE } from '@/lib/kidmode';
import { SESSION_COOKIE, cookieOptions, gate, overHttps, safeNext, signedIn } from '@/lib/session';

export const dynamic = 'force-dynamic';
const headers = { 'cache-control': 'no-store' };

export async function POST(request: NextRequest) {
  const wantsJson = (request.headers.get('content-type') ?? '').includes('application/json');
  let next: unknown;
  try {
    next = wantsJson ? ((await request.json()) as { next?: unknown })?.next : (await request.formData()).get('next');
  } catch {
    // No readable body: go to the usual place.
  }
  const to = safeNext(next);
  const settings = gate();
  // Someone who has already typed the passcode on this browser need not type it again.
  if (settings.on && !signedIn(request.cookies.get(SESSION_COOKIE)?.value, settings)) {
    return wantsJson
      ? NextResponse.json({ error: 'passcode_required', text: 'The demo family on this server needs the family passcode.' }, { status: 401, headers })
      : new NextResponse(null, { status: 303, headers: { ...headers, location: `/sign-in?demo=1&next=${encodeURIComponent(to)}` } });
  }
  const secure = overHttps(request.headers, request.nextUrl);
  const response = wantsJson ? NextResponse.json({ ok: true, next: to }, { headers }) : new NextResponse(null, { status: 303, headers: { ...headers, location: to } });
  response.cookies.set(FAMILY_COOKIE, issueFamily(DEMO_FAMILY), cookieOptions(secure, FAMILY_SECONDS));
  response.cookies.set(KID_COOKIE, '', cookieOptions(secure, 0));
  return response;
}
