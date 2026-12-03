// Ends every session on this device (the family, the demo passcode and child mode) and goes back to the landing page.
// Link to it with a plain <a href="/sign-out"> (or a form post), not next/link.
import { NextResponse, type NextRequest } from 'next/server';
import { FAMILY_COOKIE } from '@/lib/family';
import { KID_COOKIE } from '@/lib/kidmode';
import { SESSION_COOKIE, cookieOptions, overHttps } from '@/lib/session';

export const dynamic = 'force-dynamic';

function signOut(request: NextRequest) {
  const headers = { 'cache-control': 'no-store' };
  // A browser or router fetching this link ahead of time must not sign anyone out.
  const purpose = `${request.headers.get('sec-purpose') ?? ''} ${request.headers.get('purpose') ?? ''}`;
  if (purpose.includes('prefetch') || request.headers.has('next-router-prefetch') || request.headers.has('rsc')) {
    return new NextResponse(null, { status: 204, headers });
  }
  const response = new NextResponse(null, { status: 303, headers: { ...headers, location: '/' } });
  const gone = cookieOptions(overHttps(request.headers, request.nextUrl), 0);
  for (const name of [FAMILY_COOKIE, KID_COOKIE, SESSION_COOKIE]) response.cookies.set(name, '', gone);
  return response;
}

export { signOut as GET, signOut as POST };
