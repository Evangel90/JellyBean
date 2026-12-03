'use client';
// Agent detail for the parent: status, on-chain rules, balance, badge and timeline, all read live.
// Rule changes, pause, top-up and revoke are transactions; in development the API signs them with
// the parent's key, and the page says so. The weekly allowance is a private setting, not on chain.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BadgeQr } from '@/components/BadgeQr';
import { BeanFace } from '@/components/BeanFace';
import { Amount, Banner, CopyButton, ExplorerLink, StatusPill, TimelineRow } from '@/components/Bits';
import { ParentShell } from '@/components/ParentShell';
import { RevokeDialog } from '@/components/treasury/RevokeDialog';
import { MAX_WEEKLY_MICRO, errorText, payoutDay, putApi } from '@/components/treasury/api';
import { signerOf } from '@/lib/familyme';
import { band, ccd, postApi, shortBadge, shortHash, toRow, useApi } from '@/lib/live';
import LinkedEthereum from '@/components/evm/LinkedEthereum';
import ChildPin from '@/components/family/ChildPin';

const BANDS = ['5-7', '8-12', '13-15', '16-17'];
const MAX_TOPUP_MICRO = 100_000_000n; // the API's cap for one top-up
const toMicro = (text) => {
  const match = text.trim().match(/^(\d{1,7})(?:[.,](\d{1,6}))?$/);
  return match ? (BigInt(match[1]) * 1_000_000n + BigInt((match[2] ?? '').padEnd(6, '0') || '0')).toString() : null;
};

export default function AgentDetail({ tokenId }) {
  const { data: loaded, error, loading, reload } = useApi(`/agents/${tokenId}`);
  // A change is confirmed before the registry and the balance read catch up, so for a few seconds the
  // API still answers with the old value. Until it agrees, show what was just confirmed and keep asking.
  const [applied, setApplied] = useState(null); // { patch, agrees(agent), tries }
  const settled = !applied || !loaded || applied.agrees(loaded);
  const agent = loaded && applied && !settled ? { ...loaded, ...applied.patch } : loaded;
  useEffect(() => {
    if (!applied) return undefined;
    if (settled || applied.tries >= 12) return void setApplied(null);
    const timer = setTimeout(() => {
      setApplied((a) => (a ? { ...a, tries: a.tries + 1 } : a));
      reload();
    }, 4000);
    return () => clearTimeout(timer);
  }, [applied, settled, reload]);
  const family = useApi('/family');
  const allowance = useApi(`/agents/${tokenId}/allowance`);
  const [editing, setEditing] = useState(null); // 'cap' | 'band' | 'allowance' | 'topup'
  const [revoking, setRevoking] = useState(false); // the confirmation dialog is open
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(null); // what is being signed and sent
  const [notice, setNotice] = useState(null); // { kind, text, url }: the result of the last change
  const [problem, setProblem] = useState(null); // what is wrong with the value being typed, shown inside the editor
  const noticeRef = useRef(null);
  const wasEditing = useRef(null);
  const revokeButton = useRef(null);

  // When an editor closes, put the keyboard back on the button that opened it.
  useEffect(() => {
    if (!editing && wasEditing.current) document.querySelector(`[data-edit="${wasEditing.current}"]`)?.focus();
    wasEditing.current = editing;
  }, [editing]);
  // Escape closes the open editor wherever the keyboard is, unless a change is being sent or the revoke dialog is open.
  useEffect(() => {
    if (!editing || busy || revoking) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setEditing(null);
      setProblem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, busy, revoking]);
  // The result banner sits above the rules; on a phone it can be off screen when it appears.
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [notice]);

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
  // 'server': the server signs (demo). 'wallet': the parent's wallet is asked. 'none': nothing can sign here.
  const signer = signerOf(agent);
  const locked = Boolean(busy) || revoked || signer === 'none';
  // What a revoked agent's account sent back carries an allowance memo marked "returned".
  const rows = agent.events.map((e) => {
    const row = toRow(e, agent);
    return e.type === 'allowance' && e.reason === 'returned' ? { ...row, what: 'Returned to the family jar', ico: 'out', icon: 'i-wallet', amtCls: 'neg' } : row;
  });
  const treasury = family.data?.treasury;
  const weekly = allowance.data?.weeklyMicroCcd ?? null; // null until it has loaded
  const hasAllowance = weekly != null && BigInt(weekly) > 0n;
  const gone = allowance.data?.revoked ?? null; // what was recorded when this agent was revoked

  async function send(label, path, body, done, call = postApi, expect = null) {
    if (busy) return;
    setBusy(label);
    setNotice(null);
    setProblem(null);
    try {
      const result = await call(path, body);
      const url = result.explorerUrl ?? result.explorerUrls?.[0];
      setNotice({ kind: 'pos', text: done, url });
      setApplied(expect ? { ...expect, tries: 0 } : null);
      setEditing(null);
      reload();
      family.reload();
      allowance.reload();
    } catch (err) {
      setNotice({ kind: 'neg', text: `${label} did not go through: ${errorText(err)}.` });
    } finally {
      setBusy(null);
    }
  }

  const togglePause = () =>
    send(paused ? 'Resuming' : 'Pausing', `/agents/${tokenId}/rules`, { paused: !paused }, paused ? `${profile.agent} is active again. Shops will accept its badge.` : `Done. ${profile.agent}’s pause is recorded on chain.`, postApi, { patch: { status: paused ? 'active' : 'paused' }, agrees: (a) => a.status === (paused ? 'active' : 'paused') });

  const saveCap = () => {
    const micro = toMicro(draft);
    if (/^\d{8,}([.,]\d*)?$/.test(draft.trim())) return setProblem('That limit is too large. The most it can be is 9,999,999 CCD.');
    if (!micro) return setProblem('Enter the limit as a number in CCD, for example 2.00.');
    if (micro === '0') return setProblem('The limit must be above zero. To stop all buying, pause the agent instead.');
    return send('Changing the limit', `/agents/${tokenId}/rules`, { maxPerPurchaseMicroCcd: micro }, `Limit per purchase is now ${ccd(micro)} CCD.`, postApi, { patch: { maxPerPurchaseMicroCcd: micro }, agrees: (a) => a.maxPerPurchaseMicroCcd === micro });
  };
  const saveBand = () => send('Changing the age band', `/agents/${tokenId}/rules`, { ageBand: draft }, `Age band is now ${band(draft)}.`, postApi, { patch: { ageBand: draft }, agrees: (a) => a.ageBand === draft });
  const topUp = () => {
    const micro = toMicro(draft);
    if (!micro) return setProblem('Enter the amount as a number in CCD, for example 5.00.');
    if (micro === '0') return setProblem('Enter an amount above zero.');
    if (BigInt(micro) > MAX_TOPUP_MICRO) return setProblem('One top-up can be at most 100 CCD.');
    if (treasury && BigInt(micro) > BigInt(treasury.balanceMicroCcd)) return setProblem(`The family jar only holds ${ccd(treasury.balanceMicroCcd)} CCD.`);
    return send('Topping up', `/agents/${tokenId}/topup`, { amountMicroCcd: micro }, `Sent ${ccd(micro)} CCD to ${profile.agent} from the family jar.`, postApi, (() => {
      const after = (BigInt(agent.balanceMicroCcd) + BigInt(micro)).toString();
      return { patch: { balanceMicroCcd: after }, agrees: (a) => BigInt(a.balanceMicroCcd) >= BigInt(after) };
    })());
  };
  const saveAllowance = (micro) => {
    if (micro == null) return setProblem('Enter the amount as a number in CCD, for example 5.00.');
    if (BigInt(micro) > MAX_WEEKLY_MICRO) return setProblem('The most a weekly allowance can be is 100 CCD.');
    return send('Saving the allowance', `/agents/${tokenId}/allowance`, { weeklyMicroCcd: micro }, micro === '0' ? `${profile.agent}’s weekly allowance is off.` : `Weekly allowance is now ${ccd(micro)} CCD.`, putApi);
  };
  const afterRevoke = () => {
    reload();
    family.reload();
    allowance.reload();
  };
  const open = (what, value) => {
    setEditing(what);
    setDraft(value);
    setNotice(null);
    setProblem(null);
  };
  const close = () => {
    if (busy) return;
    setEditing(null);
    setProblem(null);
  };
  const submit = (onSave) => (event) => {
    event.preventDefault();
    if (!busy) onSave();
  };
  const problemLine = problem ? <span className="t-sm" role="alert" style={{ color: 'var(--neg)', fontWeight: 600 }}>{problem}</span> : null;

  // `plain` is for a private setting: nothing to sign, so no signature wording.
  // `same` is true while the value is what is already saved, so there is nothing to send.
  const editor = (label, input, onSave, was, same, plain = null) => (
    <form className="rule editing" onSubmit={submit(onSave)} noValidate>
      <div className="row between wrap">
        <div className="name">{label}</div>
        {plain ? <span className="t-xs t-3">{plain.note}</span> : (
          <span className="pill pill-pending"><span className="ic i-wallet" aria-hidden="true"></span>{busy ? 'Signing and sending…' : same ? 'No change yet' : 'Unsigned change'}</span>
        )}
      </div>
      <div className="row wrap" style={{ gap: 10 }}>{input}<span className="t-sm t-3">was {was}</span></div>
      {problemLine}
      {busy && !plain ? <span className="t-xs t-3" role="status">Waiting for Concordium to confirm. This takes 10 to 35 seconds on testnet.</span> : null}
      <div className="row wrap" style={{ gap: 8 }}>
        {plain ? (
          <button type="submit" className="btn btn-primary btn-sm" disabled={Boolean(busy) || same}>{busy ? 'Saving…' : 'Save'}</button>
        ) : (
          <button type="submit" className="btn btn-primary btn-sm" disabled={Boolean(busy) || same}><span className="ic i-wallet sm" aria-hidden="true"></span>{busy ? 'Sending…' : 'Sign change'}</button>
        )}
        {plain?.extra ?? null}
        <button type="button" className="btn btn-ghost btn-sm" onClick={close} disabled={Boolean(busy)}>Cancel</button>
      </div>
    </form>
  );
  const typing = (event) => {
    setDraft(event.target.value);
    setProblem(null);
  };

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
            data-tour="pause"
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
        <div ref={noticeRef} style={{ scrollMarginTop: 76 }}>
          <Banner kind={notice.kind} icon={notice.kind === 'pos' ? 'i-check' : 'i-alert'}>
            {notice.text} {notice.url ? <ExplorerLink href={notice.url}>See the transaction</ExplorerLink> : null}
          </Banner>
        </div>
      ) : null}
      {paused ? (
        <Banner kind="warn" icon="i-pause"><strong>{profile.agent} is paused.</strong> Every shop that checks badges will refuse with “paused” until you resume.{hasAllowance ? ' The weekly allowance is held; a week you have not paid yet goes out once you resume.' : ''}</Banner>
      ) : null}
      {revoked ? (
        <Banner kind="neg" icon="i-x">
          <strong>{profile.agent} has been revoked.</strong> It can never pay again, and no shop will accept its badge.{' '}
          {gone?.sweptMicroCcd ? <>{ccd(gone.sweptMicroCcd)} CCD from its account went back to the family jar. </> : null}
          {gone?.revokeUrl ? <ExplorerLink href={gone.revokeUrl}>See the revocation</ExplorerLink> : null}
        </Banner>
      ) : null}
      {revoked ? null : signer === 'server' ? (
        <Banner kind="info" icon="i-info"><strong>Demo family.</strong> Changes on this page are signed by the server with the demo parent’s key. With your own family you approve each one in your wallet.</Banner>
      ) : signer === 'wallet' ? (
        <Banner kind="info" icon="i-wallet"><strong>Your wallet will ask you to approve each change.</strong> Rule changes, pausing and revoking are transactions from your own account, so keep this page open until the wallet has asked.</Banner>
      ) : (
        <Banner kind="info" icon="i-wallet"><strong>Connect your wallet to make changes.</strong> Each change needs your signature.</Banner>
      )}

      <div className="split">
        <div className="col" style={{ gap: 20, minWidth: 0 }}>
          <section className="card" data-tour="rules" style={{ padding: '20px 24px 8px' }}>
            <div className="section-head"><h2 className="t-h4">Rules</h2><span className="t-xs t-3 row" style={{ gap: 6 }}>{revoked ? 'Revoked · these can no longer change' : <><span className="ic i-wallet sm" aria-hidden="true"></span>Each change needs a signature</>}</span></div>

            {editing === 'band' ? editor(
              'Age band',
              <div className="seg" role="group" aria-label="Age band">
                {BANDS.map((b) => <button key={b} type="button" aria-pressed={draft === b} autoFocus={draft === b} disabled={Boolean(busy)} onClick={() => setDraft(b)}>{band(b)}</button>)}
              </div>,
              saveBand,
              band(agent.ageBand),
              draft === agent.ageBand,
            ) : (
              <div className="rule">
                <div><div className="name">Age band</div><div className="desc">Public · shops check it</div></div>
                <span className="val">{band(agent.ageBand)}</span>
                {revoked ? <span></span> : <button className="btn btn-ghost btn-sm" data-edit="band" aria-label="Edit the age band" disabled={locked} onClick={() => open('band', agent.ageBand ?? BANDS[1])}><span className="ic i-pencil sm" aria-hidden="true"></span>Edit</button>}
              </div>
            )}

            {editing === 'cap' ? editor(
              'Limit per purchase',
              <div className="input-group" style={{ maxWidth: 220 }}>
                <input aria-label="Limit per purchase" inputMode="decimal" autoComplete="off" value={draft} onChange={typing} disabled={Boolean(busy)} aria-invalid={Boolean(problem)} autoFocus />
                <span className="unit">CCD</span>
              </div>,
              saveCap,
              agent.maxPerPurchaseMicroCcd ? `${ccd(agent.maxPerPurchaseMicroCcd)} CCD` : 'not set',
              Boolean(agent.maxPerPurchaseMicroCcd) && toMicro(draft) === agent.maxPerPurchaseMicroCcd,
            ) : (
              <div className="rule">
                <div><div className="name">Limit per purchase</div><div className="desc">Public · shops refuse anything above it</div></div>
                <span className="val">{agent.maxPerPurchaseMicroCcd ? `${ccd(agent.maxPerPurchaseMicroCcd)} CCD` : 'Not set'}</span>
                {revoked ? <span></span> : <button className="btn btn-ghost btn-sm" data-edit="cap" aria-label="Edit the limit per purchase" disabled={locked} onClick={() => open('cap', agent.maxPerPurchaseMicroCcd ? ccd(agent.maxPerPurchaseMicroCcd).replace(/,/g, '') : '')}><span className="ic i-pencil sm" aria-hidden="true"></span>Edit</button>}
              </div>
            )}

            {editing === 'allowance' ? editor(
              'Weekly allowance',
              <div className="input-group" style={{ maxWidth: 220 }}>
                <input aria-label="Weekly allowance" inputMode="decimal" autoComplete="off" value={draft} onChange={typing} disabled={Boolean(busy)} aria-invalid={Boolean(problem)} autoFocus />
                <span className="unit">CCD</span>
              </div>,
              () => saveAllowance(toMicro(draft)),
              hasAllowance ? `${ccd(weekly)} CCD` : 'off',
              hasAllowance && toMicro(draft) === weekly,
              {
                note: 'Private · saved without a signature',
                extra: hasAllowance ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => saveAllowance('0')} disabled={Boolean(busy)}>Turn off</button> : null,
              },
            ) : (
              <div className="rule">
                <div>
                  <div className="name">Weekly allowance</div>
                  <div className="desc">
                    {revoked ? 'Private · stopped when the agent was revoked'
                      : !hasAllowance ? 'Private · paid from the family jar on Mondays 08:00 UTC'
                      : paused ? 'Private · held while paused'
                      : allowance.data.paidThisWeek ? `Private · paid this week · next ${payoutDay(allowance.data.nextPayoutAt)}`
                      : `Private · not paid yet this week · payout ${payoutDay(allowance.data.nextPayoutAt)}`}
                  </div>
                </div>
                <span className="val">{weekly == null ? (allowance.error ? 'Unavailable' : '…') : hasAllowance ? `${ccd(weekly)} CCD` : 'Off'}</span>
                {revoked ? <span></span> : (
                  <button className="btn btn-ghost btn-sm" data-edit="allowance" aria-label={hasAllowance ? 'Edit the weekly allowance' : 'Set a weekly allowance'} disabled={locked || weekly == null} onClick={() => open('allowance', hasAllowance ? ccd(weekly) : '5.00')}><span className="ic i-pencil sm" aria-hidden="true"></span>{hasAllowance ? 'Edit' : 'Set'}</button>
                )}
              </div>
            )}

            <div className="rule">
              <div><div className="name">Verified adult</div><div className="desc">Public · your 18+ proof stands behind this agent</div></div>
              <span className="val">{agent.verifiedAdult ? (agent.adultProofSimulated ? 'Simulated for testing' : 'Yes') : 'Not yet'}</span>
              {agent.verifiedAdult || revoked ? <span></span> : <Link className="btn btn-ghost btn-sm" href="/parent/onboarding">Prove 18+</Link>}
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
              <form className="col" style={{ gap: 8 }} onSubmit={submit(topUp)} noValidate>
                <div className="input-group">
                  <input aria-label="Top-up amount" inputMode="decimal" autoComplete="off" value={draft} onChange={typing} disabled={Boolean(busy)} aria-invalid={Boolean(problem)} autoFocus />
                  <span className="unit">CCD</span>
                </div>
                {problemLine}
                <span className="t-xs t-3" role="status">
                  {busy === 'Topping up' ? 'Waiting for Concordium to confirm. This takes 10 to 35 seconds on testnet.' : `From the family jar${treasury ? `, which holds ${ccd(treasury.balanceMicroCcd)} CCD` : ''}. Up to 100 CCD at a time.`}
                </span>
                <div className="row wrap" style={{ gap: 8 }}>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={Boolean(busy)}>{busy === 'Topping up' ? 'Sending…' : 'Send from the family jar'}</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={close} disabled={Boolean(busy)}>Cancel</button>
                </div>
              </form>
            ) : revoked ? (
              <p className="t-xs t-3">
                {gone?.sweptMicroCcd ? <>{ccd(gone.sweptMicroCcd)} CCD went back to the family jar when it was revoked. {gone.sweepUrl ? <ExplorerLink href={gone.sweepUrl}>See the transfer</ExplorerLink> : null}</>
                  : 'A revoked agent cannot be topped up.'}
              </p>
            ) : (
              <div className="row wrap" style={{ gap: 8 }}>
                <button className="btn btn-primary btn-sm" data-edit="topup" disabled={locked} onClick={() => open('topup', '5.00')}><span className="ic i-plus sm" aria-hidden="true"></span>Top up</button>
                <span className="t-xs t-3">from treasury{treasury ? ` (${ccd(treasury.balanceMicroCcd)} CCD)` : ''}</span>
              </div>
            )}
          </section>

          {revoked ? null : <ChildPin tokenId={agent.tokenId} child={profile.child} disabled={Boolean(busy)} />}

          <section className="card col" data-tour="badge" style={{ gap: 12, alignItems: 'center' }}>
            <h2 className="t-label" style={{ alignSelf: 'flex-start' }}>Badge</h2>
            <BadgeQr badge={agent.badge} label={`QR code for ${profile.agent}’s badge`} />
            <span className="hash">{agent.badge} <CopyButton value={agent.badge} label="Copy badge id" /></span>
            <Link href={`/check?badge=${agent.badge}`} className="t-sm" style={{ fontWeight: 600 }}>See what shops see</Link>
          </section>

          <section className="card col" data-tour="wallets" style={{ gap: 12 }}>
            <h2 className="t-label">Linked wallets</h2>
            <div className="row between">
              <span className="chain chain-ccd"><span className="glyph" aria-hidden="true"></span>Concordium</span>
              {agent.wallet ? <ExplorerLink href={agent.walletUrl}>{shortHash(agent.wallet)}</ExplorerLink> : <span className="t-xs t-3">Not linked</span>}
            </div>
            <LinkedEthereum tokenId={agent.tokenId} disabled={locked} />
            <p className="t-xs t-3">Shops only accept payment from a wallet linked here. The Ethereum key carries the same identity and rules; paying on Ethereum is not built yet.</p>
          </section>

          {revoked ? (
            <section className="card col" style={{ gap: 12 }}>
              <h2 className="t-label">Revoked</h2>
              <p className="t-sm t-2">{profile.agent} was revoked for good. Its record stays in the registry so past payments can still be checked.</p>
              {gone?.revokeUrl ? <ExplorerLink href={gone.revokeUrl}>See the revocation</ExplorerLink> : null}
              {gone && !gone.balanceSettled && gone.wallet ? (
                <>
                  <p className="t-sm t-2">Its balance may not have come back to the family jar yet.</p>
                  <button className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }} disabled={signer === 'none'} onClick={() => setRevoking(true)}>Return its balance…</button>
                </>
              ) : null}
            </section>
          ) : (
            <section className="card col" style={{ gap: 12, borderColor: 'var(--neg)' }}>
              <h2 className="t-label" style={{ color: 'var(--neg)' }}>Danger zone</h2>
              <p className="t-sm t-2">Revoking is permanent. {profile.agent} can never pay again; the balance returns to the family jar. Use pause if you only need a break.</p>
              <button ref={revokeButton} className="btn btn-danger-outline btn-sm" style={{ alignSelf: 'flex-start' }} disabled={locked} onClick={() => setRevoking(true)}>
                <span className="ic i-trash sm" aria-hidden="true"></span>Revoke {profile.agent}…
              </button>
              {signer === 'none' ? <span className="t-xs t-3">Needs your wallet, which is not connected.</span> : signer === 'wallet' ? <span className="t-xs t-3">Your wallet will ask you to approve this.</span> : null}
            </section>
          )}
        </aside>
      </div>
      {revoking ? <RevokeDialog agent={agent} resume={revoked} onClose={() => { setRevoking(false); setTimeout(() => revokeButton.current?.focus(), 50); }} onDone={afterRevoke} /> : null}
    </ParentShell>
  );
}
