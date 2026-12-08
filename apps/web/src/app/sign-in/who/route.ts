// Tells a public page whether this browser is signed in, and as which kind of family, without
// giving anything away: no address, no names. Public pages use it to avoid asking the API for
// family data they would be refused (which would show as an error in the browser's console).
import { NextResponse, type NextRequest } from 'next/server';
import { DEMO_FAMILY, FAMILY_COOKIE, familySession, isSandbox } from '@/lib/family';
import { SESSION_COOKIE, gate } from '@/lib/session';
import { KID_COOKIE, kidOf } from '@/lib/kidmode';

export const dynamic = 'force-dynamic';

export function GET(request: NextRequest) {
  const family = familySession(request.cookies.get(FAMILY_COOKIE)?.value, request.cookies.get(SESSION_COOKIE)?.value, gate());
  // In child mode, the child's own agent, so the shop can offer that one and not another.
  const kid = kidOf(request.cookies.get(KID_COOKIE)?.value, family);
  return NextResponse.json({ signedIn: Boolean(family), demo: family === DEMO_FAMILY || isSandbox(family), sandbox: isSandbox(family), kid }, { headers: { 'cache-control': 'no-store' } });
}
