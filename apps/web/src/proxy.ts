// Runs before every page and API request (Next 16 calls this file "proxy"; it used to be "middleware").
// With JB_FAMILY_PASSCODE set, only the public pages and the public API paths are served without a
// signed session cookie. The API route handler checks the session again itself.
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, SIGN_IN_FIRST, gate, isPublicApi, isPublicPage, signedIn } from '@/lib/session';

const noStore = { 'cache-control': 'no-store' };

export function proxy(request: NextRequest) {
  const settings = gate();
  if (!settings.on) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  // Files from public/ (icons, images). Nothing private lives there.
  if (pathname.startsWith('/icons/') || /^\/[\w-]+\.(svg|png|ico|txt|webmanifest)$/.test(pathname)) return NextResponse.next();

  const ok = signedIn(request.cookies.get(SESSION_COOKIE)?.value, settings);

  if (pathname === '/api' || pathname.startsWith('/api/')) {
    let segments: string[];
    try {
      segments = pathname.slice(5).split('/').map(decodeURIComponent);
    } catch {
      segments = [''];
    }
    if (ok || isPublicApi(request.method, segments)) return NextResponse.next();
    return NextResponse.json({ error: SIGN_IN_FIRST, signIn: '/sign-in' }, { status: 401, headers: noStore });
  }

  if (ok || isPublicPage(pathname)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = '/sign-in';
  url.search = `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url, { status: 307, headers: noStore });
}

export const config = {
  // Everything except Next's own build files.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
