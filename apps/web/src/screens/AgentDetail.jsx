'use client';
// Agent detail for the parent: status, on-chain rules, balance, badge and timeline, all read live.
// Rule changes, pause and top-up are transactions; in development the API signs them with the
// parent's key, and the page says so.
import Link from 'next/link';
import { useState } from 'react';
import { BadgeQr } from '@/components/BadgeQr';
import { BeanFace } from '@/components/BeanFace';
import { Amount, Banner, CopyButton, ExplorerLink, StatusPill, TimelineRow } from '@/components/Bits';
import { ParentShell } from '@/components/ParentShell';
import { band, ccd, postApi, shortBadge, shortHash, toRow, useApi } from '@/lib/live';

const BANDS = ['5-7', '8-12', '13-15', '16-17'];
const toMicro = (text) => {
  const match = text.trim().match(/^(\d{1,7})(?:\.(\d{1,6}))?$/);
  return match ? (BigInt(match[1]) * 1_000_000n + BigInt((match[2] ?? '').padEnd(6, '0') || '0')).toString() : null;
};

export default function AgentDetail({ tokenId }) {
  const { data: agent, error, loading, reload } = useApi(`/agents/${tokenId}`);
  const family = useApi('/family');
  const [editing, setEditing] = useState(null); // 'cap' | 'band' | 'topup'
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(null); // what is being signed and sent
  const [notice, setNotice] = useState(null); // { kind, text, url }

  const crumbs = [{ label: 'Family', href: '/parent' }, { label: agent ? `${agent.profile.child} · ${agent.profile.agent}` : `Agent #${tokenId}` }];

  if (loading && !agent) {
    return (
      <ParentShell current="family" title="Agent" back="/parent" crumbs={crumbs}>
        <div className="card sk" style={{ height: 132 }} aria-hidden="true"></div>
        <div className="card sk" style={{ height: 320 }} aria-hidden="true"></div>
        <p className="t-sm t-3" role="status">Reading this agent’s record from Concordium…</p>
      </ParentShell>
    );
  }
  if (!agent) {
    const missing = error?.status === 404;
    return (
      <ParentShell current="family" title="Agent" back="/parent" crumbs={crumbs}>
        <Banner kind="neg">
          <strong>{missing ? `There is no agent #${tokenId}.` : 'This agent could not be loaded.'}</strong>{' '}
          {missing ? 'Check the number, or go back to your family.' : `${error?.message}. Check that the JellyBean API is running.`}
        </Banner>
        <div className="row" style={{ gap: 8 }}>
          <Link className="btn btn-secondary" href="/parent">Back to family</Link>
          {missing ? null : <button className="btn btn-primary" onClick={reload}>Try again</button>}
        </div>
      </ParentShell>
    );
  }

  const { profile } = agent;
  const paused = agent.status === 'paused';
  const revoked = agent.status === 'revoked';
  const locked = Boolean(busy) || revoked || !agent.devSigner;
  const rows = agent.events.map((e) => toRow(e, agent));
  const treasury = family.data?.treasury;

  async function send(label, path, body, done) {
    setBusy(label);
    setNotice(null);
    try {
      const result = await postApi(path, body);
      const url = result.explorerUrl ?? result.explorerUrls?.[0];
      setNotice({ kind: 'pos', text: done, url });
      setEditing(null);
      reload();
      family.reload();
    } catch (err) {
      setNotice({ kind: 'neg', text: `${label} did not go through: ${err.message}.` });
    } finally {
      setBusy(null);
    }
  }

  const togglePause = () =>
    send(paused ? 'Resuming' : 'Pausing', `/agents/${tokenId}/rules`, { paused: !paused }, paused ? `${profile.agent} is active again.` : `${profile.agent} is paused. Shops will refuse until you resume.`);

  const saveCap = () => {
    const micro = toMicro(draft);
    if (!micro || micro === '0') return setNotice({ kind: 'neg', text: 'Enter a limit above zero, for example 2.00.' });
    return send('Changing the limit', `/agents/${tokenId}/rules`, { maxPerPurchaseMicroCcd: micro }, `Limit per purchase is now ${ccd(micro)} CCD.`);
  };
  const saveBand = () => send('Changing the age band', `/agents/${tokenId}/rules`, { ageBand: draft }, `Age band is now ${band(draft)}.`);
  const topUp = () => {
    const micro = toMicro(draft);
    if (!micro || micro === '0') return setNotice({ kind: 'neg', text: 'Enter an amount above zero, for example 5.00.' });
    return send('Topping up', `/agents/${tokenId}/topup`, { amountMicroCcd: micro }, `Sent ${ccd(micro)} CCD to ${profile.agent} from the treasury.`);
  };
  const open = (what, value) => {
    setEditing(what);
    setDraft(value);
    setNotice(null);
  };

  const editor = (label, input, onSave, was) => (
    <div className="rule editing">
      <div className="row between wrap">
        <div className="name">{label}</div>
        <span className="pill pill-pending"><span className="ic i-wallet" aria-hidden="true"></span>{busy ? 'Signing and sending…' : 'Unsigned change'}</span>
      </div>
      <div className="row wrap" style={{ gap: 10 }}>{input}<span className="t-sm t-3">was {was}</span></div>
      <div className="row wrap" style={{ gap: 8 }}>
        <button className="btn btn-primary btn-sm" onClick={onSave} disabled={Boolean(busy)}><span className="ic i-wallet sm" aria-hidden="true"></span>Sign change</button>
        <button className="btn btn-ghost btn-sm" onClick={() => setEditing(null)} disabled={Boolean(busy)}>Cancel</button>
      </div>
    </div>
  );

  return (
    <ParentShell current="family" title={profile.agent} back="/parent" crumbs={crumbs}>
      <div className="card row wrap between" style={{ gap: 20, padding: 24 }}>
        <div className="row" style={{ gap: 16 }}>
          <BeanFace className={`xl av-${profile.avatar}`} />
          <div className="col" style={{ gap: 6 }}>
            <div className="row wrap" style={{ gap: 10 }}><h1 className="t-h2">{profile.agent}</h1><StatusPill status={agent.status} /></div>
            <span className="t-2">{profile.child}’s agent · band {band(agent.ageBand)}</span>
            <span className="badge-chip" style={{ alignSelf: 'flex-start' }}>
              <span className="ic i-shield sm" aria-hidden="true"></span>{shortBadge(agent.badge)} · #{agent.tokenId}
              <CopyButton value={agent.badge} label="Copy badge id" />
            </span>
          </div>
        </div>
        {revoked ? null : (
          <button
            className="card flat row"
            style={{ gap: 14, padding: '14px 18px', cursor: locked ? 'not-allowed' : 'pointer', background: paused ? 'var(--warn-soft)' : 'var(--surface-2)', borderColor: 'transparent', font: 'inherit', color: 'inherit', textAlign: 'left' }}
            onClick={togglePause}
            disabled={locked}
            aria-pressed={paused}
          >
            <span className={`switch lg ${paused ? '' : 'on'}`}><span className="track" aria-hidden="true"></span></span>
            <span className="col" style={{ gap: 2 }}>
              <strong>{busy === 'Pausing' || busy === 'Resuming' ? `${busy}…` : paused ? 'Paused' : 'Active'}</strong>
              <span className="t-xs t-3">{busy === 'Pausing' || busy === 'Resuming' ? 'Waiting for the chain to confirm' : paused ? 'Tap to resume · needs signature' : 'Tap to pause · needs signature'}</span>
            </span>
          </button>
        )}
      </div>

      {notice ? (
        <Banner kind={notice.kind} icon={notice.kind === 'pos' ? 'i-check' : 'i-alert'}>
          {notice.text} {notice.url ? <ExplorerLink href={notice.url}>See the transaction</ExplorerLink> : null}
        </Banner>
      ) : null}
      {paused ? (
        <Banner kind="warn" icon="i-pause"><strong>{profile.agent} is paused.</strong> Every shop that checks badges will refuse with “paused” until you resume.</Banner>
      ) : null}
      {revoked ? (
        <Banner kind="neg" icon="i-x"><strong>{profile.agent} has been revoked.</strong> It can never pay again.</Banner>
      ) : null}
      {agent.devSigner ? (
        <Banner kind="info" icon="i-info"><strong>Development signer.</strong> Changes on this page are signed by the server with the test parent’s key. In the live product you approve each one in your own wallet.</Banner>
      ) : (
        <Banner kind="info" icon="i-wallet"><strong>Connect your wallet to make changes.</strong> Each change needs your signature.</Banner>
      )}

      <div className="split">
        <div className="col" style={{ gap: 20, minWidth: 0 }}>
          <section className="card" style={{ padding: '20px 24px 8px' }}>
            <div className="section-head"><h2 className="t-h4">Rules</h2><span className="t-xs t-3 row" style={{ gap: 6 }}><span className="ic i-wallet sm" aria-hidden="true"></span>Each change needs a signature</span></div>

            {editing === 'band' ? editor(
              'Age band',
              <div className="seg" role="group" aria-label="Age band">
                {BANDS.map((b) => <button key={b} type="button" aria-pressed={draft === b} onClick={() => setDraft(b)}>{band(b)}</button>)}
              </div>,
              saveBand,
              band(agent.ageBand),
            ) : (
              <div className="rule">
                <div><div className="name">Age band</div><div className="desc">Public · shops check it</div></div>
                <span className="val">{band(agent.ageBand)}</span>
                <button className="btn btn-ghost btn-sm" disabled={locked} onClick={() => open('band', agent.ageBand ?? BANDS[1])}><span className="ic i-pencil sm" aria-hidden="true"></span>Edit</button>
              </div>
            )}

            {editing === 'cap' ? editor(
              'Limit per purchase',
              <div className="input-group" style={{ maxWidth: 220 }}>
                <input aria-label="Limit per purchase" inputMode="decimal" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
                <span className="unit">CCD</span>
              </div>,
              saveCap,
              `${ccd(agent.maxPerPurchaseMicroCcd)} CCD`,
            ) : (
              <div className="rule">
                <div><div className="name">Limit per purchase</div><div className="desc">Public · shops refuse anything above it</div></div>
                <span className="val">{agent.maxPerPurchaseMicroCcd ? `${ccd(agent.maxPerPurchaseMicroCcd)} CCD` : 'Not set'}</span>
                <button className="btn btn-ghost btn-sm" disabled={locked} onClick={() => open('cap', agent.maxPerPurchaseMicroCcd ? ccd(agent.maxPerPurchaseMicroCcd) : '')}><span className="ic i-pencil sm" aria-hidden="true"></span>Edit</button>
              </div>
            )}

            <div className="rule">
              <div><div className="name">Verified adult</div><div className="desc">Public · your 18+ proof stands behind this agent</div></div>
              <span className="val">{agent.verifiedAdult ? 'Yes' : 'Not yet'}</span>
              {agent.verifiedAdult ? <span></span> : <Link className="btn btn-ghost btn-sm" href="/parent/onboarding">Prove 18+</Link>}
            </div>
            <div className="row between wrap" style={{ padding: '12px 0', gap: 8 }}>
              <span className="t-xs t-3">Rules live on the agent’s record in the Concordium Agent Registry.</span>
              <Link href={`/check?badge=${agent.badge}`} className="t-sm" style={{ fontWeight: 600 }}>See what shops see</Link>
            </div>
          </section>

          <section className="card" style={{ padding: '8px 20px 4px' }}>
            <div className="section-head" style={{ padding: '12px 4px 4px' }}><h2 className="t-h4">{profile.agent}’s timeline</h2><Link href="/parent/timeline" className="t-sm" style={{ fontWeight: 600 }}>Open full timeline</Link></div>
            {rows.length ? (
              <div className="tl">{rows.slice(0, 6).map((row) => <TimelineRow key={row.id} row={row} />)}</div>
            ) : (
              <p className="t-sm t-2" style={{ padding: '16px 4px 20px' }}>{agent.timelineUnavailable ? 'The activity history could not be reached just now. Balances and rules are current; reload in a moment.' : 'Nothing yet. Payments, rewards and refusals appear here as soon as they are on chain.'}</p>
            )}
          </section>
        </div>

        <aside className="col" style={{ gap: 20 }}>
          <section className="card col" style={{ gap: 12 }}>
            <div className="row between"><h2 className="t-label">Balance</h2><span className="testnet">Testnet</span></div>
            <Amount value={ccd(agent.balanceMicroCcd)} className="xl" />
            {editing === 'topup' ? (
              <div className="col" style={{ gap: 8 }}>
                <div className="input-group">
                  <input aria-label="Top-up amount" inputMode="decimal" value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
                  <span className="unit">CCD</span>
                </div>
                <div className="row wrap" style={{ gap: 8 }}>
                  <button className="btn btn-primary btn-sm" onClick={topUp} disabled={Boolean(busy)}>{busy === 'Topping up' ? 'Sending…' : 'Send from treasury'}</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => setEditing(null)} disabled={Boolean(busy)}>Cancel</button>
                </div>
              </div>
            ) : (
              <div className="row wrap" style={{ gap: 8 }}>
                <button className="btn btn-primary btn-sm" disabled={locked} onClick={() => open('topup', '5.00')}><span className="ic i-plus sm" aria-hidden="true"></span>Top up</button>
                <span className="t-xs t-3">from treasury{treasury ? ` (${ccd(treasury.balanceMicroCcd)} CCD)` : ''}</span>
              </div>
            )}
          </section>

          <section className="card col" style={{ gap: 12, alignItems: 'center' }}>
            <h2 className="t-label" style={{ alignSelf: 'flex-start' }}>Badge</h2>
            <BadgeQr badge={agent.badge} label={`QR code for ${profile.agent}’s badge`} />
            <span className="hash">{agent.badge} <CopyButton value={agent.badge} label="Copy badge id" /></span>
            <Link href={`/check?badge=${agent.badge}`} className="t-sm" style={{ fontWeight: 600 }}>See what shops see</Link>
          </section>

          <section className="card col" style={{ gap: 12 }}>
            <h2 className="t-label">Linked wallets</h2>
            <div className="row between">
              <span className="chain chain-ccd"><span className="glyph" aria-hidden="true"></span>Concordium</span>
              {agent.wallet ? <ExplorerLink href={agent.walletUrl}>{shortHash(agent.wallet)}</ExplorerLink> : <span className="t-xs t-3">Not linked</span>}
            </div>
            <div className="row between">
              <span className="chain chain-eth"><span className="glyph" aria-hidden="true"></span>Ethereum</span>
              <span className="t-xs t-3">Not linked yet</span>
            </div>
            <p className="t-xs t-3">Shops only accept payment from a wallet linked here.</p>
          </section>

          <section className="card col" style={{ gap: 12, borderColor: 'var(--neg)' }}>
            <h2 className="t-label" style={{ color: 'var(--neg)' }}>Danger zone</h2>
            <p className="t-sm t-2">Revoking is permanent. {profile.agent} can never pay again. Use pause if you only need a break.</p>
            <button className="btn btn-danger-outline btn-sm" style={{ alignSelf: 'flex-start' }} disabled title="Revoking from this page is not built yet">
              <span className="ic i-trash sm" aria-hidden="true"></span>Revoke {profile.agent}…
            </button>
            <span className="t-xs t-3">Not available yet.</span>
          </section>
        </aside>
      </div>
    </ParentShell>
  );
}
