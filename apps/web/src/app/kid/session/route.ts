// Puts this device into child mode for one child, after the API has checked their PIN.
import { NextResponse, type NextRequest } from 'next/server';
import { FAMILY_COOKIE, familySession } from '@/lib/family';
import { KID_COOKIE, KID_SECONDS, issueKid } from '@/lib/kidmode';
import { api } from '@/lib/server-api';
import { SESSION_COOKIE, cookieOptions, gate, overHttps } from '@/lib/session';

export const dynamic = 'force-dynamic';
const headers = { 'cache-control': 'no-store' };

export async function POST(request: NextRequest) {
  const family = familySession(request.cookies.get(FAMILY_COOKIE)?.value, request.cookies.get(SESSION_COOKIE)?.value, gate());
  if (!family) return NextResponse.json({ error: 'sign_in_first' }, { status: 401, headers });
  const body = (await request.json().catch(() => null)) as { tokenId?: unknown; pin?: unknown } | null;
  const tokenId = typeof body?.tokenId === 'string' && /^\d{1,12}$/.test(body.tokenId) ? body.tokenId : null;
  if (!tokenId) return NextResponse.json({ error: 'invalid_child' }, { status: 400, headers });
  try {
    // Only this family's own children can be chosen.
    const list = await api('/children', {}, family);
    const listed = (await list.json().catch(() => null)) as { children?: { tokenId: string }[] } | null;
    if (!list.ok || !listed?.children) return NextResponse.json({ error: 'not_reachable' }, { status: 502, headers });
    if (!listed.children.some((child) => child.tokenId === tokenId)) return NextResponse.json({ error: 'invalid_child' }, { status: 404, headers });

    const check = await api(`/agents/${tokenId}/pin/check`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin: body?.pin }) }, family);
    const result = (await check.json().catch(() => null)) as Record<string, unknown> | null;
    if (!check.ok || result?.ok !== true) {
      const status = check.status === 401 || check.status === 429 ? check.status : 502;
      return NextResponse.json(status === 502 ? { error: 'not_reachable' } : { error: result?.error, triesLeft: result?.triesLeft, retryAfterSeconds: result?.retryAfterSeconds }, { status, headers });
    }
  } catch {
    return NextResponse.json({ error: 'not_reachable' }, { status: 502, headers });
  }
  const response = NextResponse.json({ ok: true }, { headers });
  response.cookies.set(KID_COOKIE, issueKid(tokenId, family), cookieOptions(overHttps(request.headers, request.nextUrl), KID_SECONDS));
  return response;
}
