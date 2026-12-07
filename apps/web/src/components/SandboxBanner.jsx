'use client';
// Shown on every parent and child page while this browser is in a demo sandbox: a private copy of the
// demo family in which every payment and change is simulated. Grown-ups can start over with a fresh copy.
import { useState } from 'react';
import { useFamily } from '@/lib/familyme';

/** `kid` gives the child's version: one short sentence, and no button. */
export function SandboxBanner({ kid = false }) {
  const { family } = useFamily();
  const [busy, setBusy] = useState(false);
  if (!family?.sandbox) return null;

  const startOver = async () => {
    if (busy || !window.confirm('Start over with a fresh copy of the demo family? Everything you did here goes away.')) return;
    setBusy(true);
    try {
      const res = await fetch('/sign-in/demo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fresh: true, next: '/parent' }) });
      const body = await res.json().catch(() => null);
      window.location.assign(res.ok && body?.next ? body.next : '/parent');
    } catch {
      setBusy(false);
    }
  };

  if (kid) {
    return (
      <div className="banner info" role="note" style={{ marginBottom: 16 }}>
        <span className="ic i-info" aria-hidden="true"></span>
        <div>This is a practice family. Nothing real is spent here.</div>
      </div>
    );
  }
  return (
    <div className="banner info" role="note" style={{ marginBottom: 20, alignItems: 'center', flexWrap: 'wrap' }}>
      <span className="ic i-info" aria-hidden="true"></span>
      <div style={{ flex: '1 1 240px' }}>
        <strong>Demo sandbox.</strong>{' '}
        {family.liveDemo && !family.liveDemo.live && family.liveDemo.reasons?.length
          ? <>The live demo cannot send real transactions right now ({family.liveDemo.reasons.join('; ')}), so you have your own copy instead. </>
          : <>This is your own copy of the demo family. </>}
        The agents, rules and shops are real, but every payment and change is simulated: nothing is sent to a blockchain and nothing is spent.
      </div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={startOver} disabled={busy} style={{ flex: 'none' }}>
        {busy ? 'Starting over…' : 'Start over'}
      </button>
    </div>
  );
}
