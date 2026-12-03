// Step one of signing in with a wallet: the text the wallet will be asked to sign.
// Nothing is stored; the token lets /sign-in/wallet/verify recognise the text as ours.
import { NextResponse, type NextRequest } from 'next/server';
import { isAddress } from '@/lib/family';
import { makeChallenge, siteOrigin } from '@/lib/walletsignin';

export const dynamic = 'force-dynamic';
const headers = { 'cache-control': 'no-store' };

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { address?: unknown } | null;
  if (!isAddress(body?.address)) return NextResponse.json({ error: 'invalid_address', text: 'That is not a Concordium account address.' }, { status: 400, headers });
  return NextResponse.json(makeChallenge(body.address, siteOrigin(request)), { headers });
}
