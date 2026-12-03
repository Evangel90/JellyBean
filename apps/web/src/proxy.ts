// Runs before every page and API request (Next 16 calls this file "proxy"; it used to be "middleware").
// With JB_FAMILY_PASSCODE set, only the public pages and the public API paths are served without a
// signed session cookie. The API route handler checks the session again itself.
//
// It also keeps a device in child mode (see lib/kidmode.ts) on that one child's pages.
import { NextResponse, type NextRequest } from 'next/server';
import { DEFAULT_AGENT, KID_COOKIE, kidOf } from '@/lib/kidmode';
import { SESSION_COOKIE, SIGN_IN_FIRST, gate, isPublicApi, isPublicPage, signedIn } from '@/lib/session';

const noStore = { 'cache-control': 'no-store' };

export function proxy(request: NextRequest) {
  const settings = gate();
  const { pathname, search } = request.nextUrl;
  // Files from public/ (icons, images). Nothing private lives there.
  if (pathname.startsWith('/icons/') || /^\/[\w-]+\.(svg|png|ico|txt|webmanifest)$/.test(pathname)) return NextResponse.next();

  const ok = signedIn(request.cookies.get(SESSION_COOKIE)?.value, settings);
  const isApi = pathname === '/api' || pathname.startsWith('/api/');

  if (settings.on && isApi) {
    let segments: string[];
    try {
      segments = pathname.slice(5).split('/').map(decodeURIComponent);
    } catch {
      segments = [''];
    }
    if (ok || isPublicApi(request.method, segments)) return NextResponse.next();
    return NextResponse.json({ error: SIGN_IN_FIRST, signIn: '/sign-in' }, { status: 401, headers: noStore });
  }

  if (settings.on && !ok && !isPublicPage(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/sign-in';
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url, { status: 307, headers: noStore });
  }

  // Child mode. API calls are checked in the API route handler, which sees the same cookie.
  if (isApi) return NextResponse.next();
  const kid = kidOf(request.cookies.get(KID_COOKIE)?.value);
  const to = (path: string, query: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = query;
    return NextResponse.redirect(url, { status: 307, headers: noStore });
  };
  // Choosing a child and checking a PIN are open to anyone who got this far.
  if (pathname === '/kid/who' || pathname.startsWith('/kid/session')) return NextResponse.next();
  if (pathname === '/kid' || pathname.startsWith('/kid/')) {
    if (!kid) return to('/kid/who', `?next=${encodeURIComponent(pathname + search)}`);
    // A child sees their own agent, whatever the address says.
    if ((request.nextUrl.searchParams.get('agent') ?? DEFAULT_AGENT) !== kid) {
      const query = new URLSearchParams(request.nextUrl.searchParams);
      query.set('agent', kid);
      return to(pathname, `?${query}`);
    }
    return NextResponse.next();
  }
  // The parent pages stay closed while this device is in child mode.
  if (kid && (pathname === '/parent' || pathname.startsWith('/parent/'))) return to('/kid/who', '?parent=1');
  return NextResponse.next();
}

export const config = {
  // Everything except Next's own build files.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
