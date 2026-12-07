// "Try the demo". Opens the live demo family, whose transactions are real, whenever it can send them.
// When it cannot (the API's /demo/status says it is out of test CCD, or the chain or the registry is
// down), it opens a demo sandbox instead: a private copy of the demo family in which every transaction
// is simulated, so the visitor can still try everything.
//
// Where a family passcode is set, the live family is behind it: "Try the demo" opens a sandbox, and a
// browser that already has the passcode session gets the live family.
//
// `fresh` (in the JSON body or the form) starts a new sandbox in place of the one this browser has.
// Answers JSON to a fetch and a redirect to a plain form post.
import { NextResponse, type NextRequest } from 'next/server';
import { DEMO_FAMILY, FAMILY_COOKIE, FAMILY_SECONDS, familyOf, isSandbox, issueFamily, newSandbox } from '@/lib/family';
import { KID_COOKIE } from '@/lib/kidmode';
import { api } from '@/lib/server-api';
import { SESSION_COOKIE, cookieOptions, gate, overHttps, safeNext, signedIn } from '@/lib/session';

export const dynamic = 'force-dynamic';
const headers = { 'cache-control': 'no-store' };

/** Whether the live demo family can send real transactions now (the API checks balances and the chain). */
async function liveDemoCanRun(): Promise<boolean> {
  try {
    const res = await api('/demo/status', {}, DEMO_FAMILY);
    if (!res.ok) return false;
    return ((await res.json()) as { live?: unknown }).live === true;
  } catch {
    return false;
  }
}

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
  const sandbox = () => (isSandbox(current) && !fresh ? current : newSandbox());
  let family: string;
  if (settings.on) {
    family = signedIn(request.cookies.get(SESSION_COOKIE)?.value, settings) && !fresh && !isSandbox(current) ? DEMO_FAMILY : sandbox();
  } else {
    family = fresh ? newSandbox() : (await liveDemoCanRun()) ? DEMO_FAMILY : sandbox();
  }

  const secure = overHttps(request.headers, request.nextUrl);
  const response = wantsJson
    ? NextResponse.json({ ok: true, next: to, sandbox: isSandbox(family) }, { headers })
    : new NextResponse(null, { status: 303, headers: { ...headers, location: to } });
  response.cookies.set(FAMILY_COOKIE, issueFamily(family), cookieOptions(secure, FAMILY_SECONDS));
  response.cookies.set(KID_COOKIE, '', cookieOptions(secure, 0));
  return response;
}
