// Leaves child mode, which opens the parent pages again. Otherwise any child could step out of it:
//  - demo family with a passcode: the passcode has to be typed here;
//  - demo family without one (local development): nothing to check, and the screen says so;
//  - wallet family: the parent's wallet signs a fresh challenge for the same account, exactly as at sign-in.
import { NextResponse, type NextRequest } from 'next/server';
import { DEMO_FAMILY, FAMILY_COOKIE, familySession, isAddress } from '@/lib/family';
import { KID_COOKIE } from '@/lib/kidmode';
import { SESSION_COOKIE, cookieOptions, gate, overHttps, sameSecret } from '@/lib/session';
import { verifyWalletSignIn } from '@/lib/walletsignin';

export const dynamic = 'force-dynamic';
const headers = { 'cache-control': 'no-store' };

// Wrong passcodes, counted across everyone in this server's memory.
const WINDOW_MS = 10 * 60_000;
const LIMIT = 8;
let failures: number[] = [];

export async function POST(request: NextRequest) {
  const settings = gate();
  const family = familySession(request.cookies.get(FAMILY_COOKIE)?.value, request.cookies.get(SESSION_COOKIE)?.value, settings);
  const body = (await request.json().catch(() => null)) as { passcode?: unknown } | null;

  if (isAddress(family)) {
    const check = await verifyWalletSignIn(request, body, family);
    if (!check.ok) return NextResponse.json({ error: check.error, text: check.text }, { status: check.status, headers });
  } else if (family === DEMO_FAMILY && settings.on) {
    const now = Date.now();
    failures = failures.filter((at) => now - at < WINDOW_MS);
    if (failures.length >= LIMIT) return NextResponse.json({ error: 'locked', retryAfterSeconds: Math.ceil((failures[0]! + WINDOW_MS - now) / 1000) }, { status: 429, headers });
    const passcode = typeof body?.passcode === 'string' ? body.passcode : '';
    if (!settings.ready || !passcode || !sameSecret(passcode, settings.passcode)) {
      failures.push(now);
      return NextResponse.json({ error: 'wrong_passcode' }, { status: 401, headers });
    }
  }
  // With no family session there is no child mode to leave: the cookie is cleared and sign-in comes next.
  const response = NextResponse.json({ ok: true }, { headers });
  response.cookies.set(KID_COOKIE, '', cookieOptions(overHttps(request.headers, request.nextUrl), 0));
  return response;
}
