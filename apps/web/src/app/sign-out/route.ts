// Ends the family session on this device and goes back to the landing page.
// Link to it with a plain <a href="/sign-out"> (or a form post), not next/link.
import { NextResponse, type NextRequest } from 'next/server';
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
  response.cookies.set(SESSION_COOKIE, '', cookieOptions(overHttps(request.headers, request.nextUrl), 0));
  return response;
}

export { signOut as GET, signOut as POST };
