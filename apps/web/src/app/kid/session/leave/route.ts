// Leaves child mode, which opens the parent pages again. With a family passcode set, it has to be
// typed here: otherwise any child could step out of child mode. Without one (local development)
// there is nothing to check, and the screen says so.
import { NextResponse, type NextRequest } from 'next/server';
import { KID_COOKIE } from '@/lib/kidmode';
import { cookieOptions, gate, overHttps, sameSecret } from '@/lib/session';

export const dynamic = 'force-dynamic';
const headers = { 'cache-control': 'no-store' };

// Wrong passcodes, counted across everyone in this server's memory.
const WINDOW_MS = 10 * 60_000;
const LIMIT = 8;
let failures: number[] = [];

export async function POST(request: NextRequest) {
  const settings = gate();
  if (settings.on) {
    const now = Date.now();
    failures = failures.filter((at) => now - at < WINDOW_MS);
    if (failures.length >= LIMIT) return NextResponse.json({ error: 'locked', retryAfterSeconds: Math.ceil((failures[0]! + WINDOW_MS - now) / 1000) }, { status: 429, headers });
    const body = (await request.json().catch(() => null)) as { passcode?: unknown } | null;
    const passcode = typeof body?.passcode === 'string' ? body.passcode : '';
    if (!settings.ready || !passcode || !sameSecret(passcode, settings.passcode)) {
      failures.push(now);
      return NextResponse.json({ error: 'wrong_passcode' }, { status: 401, headers });
    }
  }
  const response = NextResponse.json({ ok: true }, { headers });
  response.cookies.set(KID_COOKIE, '', cookieOptions(overHttps(request.headers, request.nextUrl), 0));
  return response;
}
