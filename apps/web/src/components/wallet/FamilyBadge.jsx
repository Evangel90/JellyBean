'use client';
// Who is signed in, for the top bar of the parent pages: "Demo family" or the parent's account, and a way out.
import { useFamily } from '@/lib/familyme';
import { shortHash } from '@/lib/live';

/** `compact` drops the words on a phone's top bar, where there is no room for them. */
export function FamilyBadge({ compact = false }) {
  const { family } = useFamily();
  if (!family) return null;
  const name = family.sandbox ? (compact ? 'Demo' : 'Demo sandbox') : family.demo ? (compact ? 'Demo' : 'Demo family') : shortHash(family.parent?.address ?? family.id);
  const title = family.sandbox
    ? 'Your own copy of the demo family. Every payment and change here is simulated.'
    : family.demo ? 'Signed in as the demo family: a sample family on testnet whose keys this server holds' : `Signed in with your wallet, account ${family.parent?.address ?? family.id}`;
  return (
    <span className="who row" style={{ gap: compact ? 2 : 8 }}>
      <span className={`pill ${family.demo ? 'pill-unverified' : 'pill-verified'}`} title={title}>
        <span className={`ic ${family.demo ? 'i-users' : 'i-wallet'}`} aria-hidden="true"></span>
        <span className={family.demo ? undefined : 't-mono'}><span className="sr-only">Signed in as </span>{name}</span>
      </span>
      {/* A plain link on purpose: the sign-out route must not be prefetched. */}
      <a className="who-out t-sm" href="/sign-out">Sign out</a>
    </span>
  );
}
