// "Try the demo". Where a family passcode is set (any shared host), it opens a demo sandbox: a private
// copy of the demo family in which every transaction is simulated, so a visitor can do anything without
// spending or sending a thing. The real demo family, whose transactions are real, stays behind the passcode
// (/sign-in/attempt); a browser that already has the passcode session gets it from here too. With no
// passcode set (a developer's own machine) this opens the real demo family, as before.
//
// `fresh` (in the JSON body or the form) starts a new sandbox in place of the one this browser has.
// Answers JSON to a fetch and a redirect to a plain form post.
import { NextResponse, type NextRequest } from 'next/server';
import { DEMO_FAMILY, FAMILY_COOKIE, FAMILY_SECONDS, familyOf, isSandbox, issueFamily, newSandbox } from '@/lib/family';
import { KID_COOKIE } from '@/lib/kidmode';
import { SESSION_COOKIE, cookieOptions, gate, overHttps, safeNext, signedIn } from '@/lib/session';

export const dynamic = 'force-dynamic';
const headers = { 'cache-control': 'no-store' };

export async function POST(request: NextRequest) {
  const wantsJson = (request.headers.get('content-type') ?? '').includes('application/json');
  let next: unknown;
  let fresh = false;
  try {
    if (wantsJson) {
      const body = (await request.json()) as { next?: unknown; fresh?: unknown } | null;
      next = body?.next;
      fresh = body?.fresh === true;
    } else {
      const form = await request.formData();
      next = form.get('next');
      fresh = form.get('fresh') === '1';
    }
  } catch {
    // No readable body: go to the usual place.
  }
  const to = safeNext(next);
  const settings = gate();
  const current = familyOf(request.cookies.get(FAMILY_COOKIE)?.value);
  let family: string;
  if (!settings.on) family = DEMO_FAMILY;
  else if (signedIn(request.cookies.get(SESSION_COOKIE)?.value, settings) && !fresh && !isSandbox(current)) family = DEMO_FAMILY;
  else family = isSandbox(current) && !fresh ? current : newSandbox();

  const secure = overHttps(request.headers, request.nextUrl);
  const response = wantsJson
    ? NextResponse.json({ ok: true, next: to, sandbox: isSandbox(family) }, { headers })
    : new NextResponse(null, { status: 303, headers: { ...headers, location: to } });
  response.cookies.set(FAMILY_COOKIE, issueFamily(family), cookieOptions(secure, FAMILY_SECONDS));
  response.cookies.set(KID_COOKIE, '', cookieOptions(secure, 0));
  return response;
}
