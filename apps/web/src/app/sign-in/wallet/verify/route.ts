// Step two of signing in with a wallet: the signed text comes back. If the account really signed it,
// this browser is signed in as that account's family.
import { NextResponse, type NextRequest } from 'next/server';
import { FAMILY_COOKIE, FAMILY_SECONDS, issueFamily } from '@/lib/family';
import { KID_COOKIE } from '@/lib/kidmode';
import { cookieOptions, overHttps, safeNext } from '@/lib/session';
import { verifyWalletSignIn } from '@/lib/walletsignin';

export const dynamic = 'force-dynamic';
const headers = { 'cache-control': 'no-store' };

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { next?: unknown } | null;
  const check = await verifyWalletSignIn(request, body);
  if (!check.ok) {
    return NextResponse.json({ error: check.error, text: check.text }, { status: check.status, headers: check.retryAfter ? { ...headers, 'retry-after': String(check.retryAfter) } : headers });
  }
  const secure = overHttps(request.headers, request.nextUrl);
  const response = NextResponse.json({ ok: true, address: check.address, next: safeNext(body?.next) }, { headers });
  response.cookies.set(FAMILY_COOKIE, issueFamily(check.address), cookieOptions(secure, FAMILY_SECONDS));
  // A fresh sign-in starts on the parent pages, whoever used this browser before.
  response.cookies.set(KID_COOKIE, '', cookieOptions(secure, 0));
  return response;
}
