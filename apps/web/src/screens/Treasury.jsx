'use client';
// Treasury and weekly allowance for the parent. The balance and the payout history are read from
// chain; the weekly amounts are private settings kept by the JellyBean API.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BeanFace } from '@/components/BeanFace';
import { Amount, Banner, CopyButton, ExplorerLink } from '@/components/Bits';
import { ParentShell } from '@/components/ParentShell';
import { AddressQr } from '@/components/treasury/AddressQr';
import { FundFromWallet } from '@/components/treasury/FundFromWallet';
import { WithdrawToWallet } from '@/components/treasury/WithdrawToWallet';
import { MAX_WEEKLY_MICRO, errorText, payoutDay, payoutDayLong, payoutHour, payoutReason, putApi, runJob, toMicro } from '@/components/treasury/api';
import { signerOf, useFamily } from '@/lib/familyme';
import { ccd, clock, shortHash, useApi } from '@/lib/live';

const CRUMBS = [{ label: 'Family jar & allowance' }];
const weeks = (n) => (n === 1 ? '1 week' : `${n.toLocaleString('en-US')} weeks`);

// The line under each child's name in the allowance list.
function rowStatus(row, data) {
  if (row.status === 'revoked') return 'Revoked · never paid';
  if (row.status === 'off') return 'No weekly allowance';
  if (row.status === 'paused') return 'Paused · held until resumed';
  if (row.status === 'paid') return `Paid this week · next ${payoutDay(data.nextPayoutAt)}`;
  if (!data.payoutTimePassed) return `Next: ${payoutDay(data.nextPayoutAt)}`;
  return data.automatic ? 'Due now · goes out at the next check, within 10 minutes' : 'Due now · not paid yet this week';
}

function PayoutResults({ run }) {
  const pending = run.status === 'pending';
  const box = useRef(null);
  // The button is far down the page on a phone; bring the answer into view.
  useEffect(() => {
    box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [pending]);
  const allPaidAlready = !pending && run.results.length > 0 && run.results.every((r) => r.reason === 'already_paid');
  return (
    <section ref={box} className="card col" style={{ gap: 10, scrollMarginTop: 76 }} aria-live="polite">
      <div className="row between wrap">
        <h2 className="t-h4">{pending ? 'Checking who is due…' : run.paidCount ? `Paid ${ccd(run.totalPaidMicroCcd)} CCD` : allPaidAlready ? 'Everyone has already been paid this week' : 'Nothing was paid'}</h2>
        {pending ? <span className="pill pill-pending"><span className="ic i-clock" aria-hidden="true"></span>Waiting for the chain</span> : null}
      </div>
      {run.results.length === 0 ? (
        <p className="t-sm t-2">{pending ? 'Anyone not yet paid this week gets their own transfer, which takes 10 to 35 seconds on testnet.' : 'No child has a weekly allowance set.'}</p>
      ) : (
        <div className="col" style={{ gap: 8 }}>
          {run.results.map((r) => (
            <div key={r.tokenId} className="row between wrap t-sm" style={{ gap: 8 }}>
              <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                <strong>{r.profile.agent} · {r.profile.child}</strong>{' '}
                {r.outcome === 'paid' ? <span style={{ color: 'var(--pos)', fontWeight: 650 }}>paid {ccd(r.amountMicroCcd)} CCD</span>
                  : r.outcome === 'failed' ? <span style={{ color: 'var(--neg)', fontWeight: 650 }}>not paid — {payoutReason(r)}</span>
                  : <span className="t-2">{r.reason === 'already_paid' ? payoutReason(r) : `skipped — ${payoutReason(r)}`}</span>}
              </span>
              {r.explorerUrl ? <ExplorerLink href={r.explorerUrl}>{shortHash(r.transaction)}</ExplorerLink> : null}
            </div>
          ))}
        </div>
      )}
      {allPaidAlready ? <p className="t-xs t-3">No transfer was sent and the family jar balance is unchanged.</p> : null}
    </section>
  );
}

export default function Treasury() {
  const { data, error, loading, reload } = useApi('/treasury');
  const me = useFamily();
  const [editing, setEditing] = useState(null); // token id whose allowance is being edited
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null); // { kind, text }
  const [run, setRun] = useState(null); // the payout run started from this page
  const [paying, setPaying] = useState(false);
  const [problem, setProblem] = useState(null); // what is wrong with the amount being typed
  const wasEditing = useRef(null);
  // When an editor closes, put the keyboard back on the button that opened it.
  useEffect(() => {
    if (!editing && wasEditing.current) document.querySelector(`[data-edit="${wasEditing.current}"]`)?.focus();
    wasEditing.current = editing;
  }, [editing]);
  // Escape closes the open editor wherever the keyboard is.
  useEffect(() => {
    if (!editing || saving) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      setEditing(null);
      setProblem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, saving]);

  if (loading && !data) {
    return (
      <ParentShell current="treasury" title="Family jar" crumbs={CRUMBS}>
        <div className="card sk" style={{ height: 180 }} aria-hidden="true"></div>
        <div className="card sk" style={{ height: 260 }} aria-hidden="true"></div>
        <p className="t-sm t-3" role="status">Reading the family jar from Concordium…</p>
      </ParentShell>
    );
  }
  if (!data) {
    return (
      <ParentShell current="treasury" title="Family jar" crumbs={CRUMBS}>
        <Banner kind="neg"><strong>The family jar could not be loaded.</strong> {error?.message}. Check that the JellyBean API is running.</Banner>
        <div className="row"><button className="btn btn-primary" onClick={reload}>Try again</button></div>
      </ParentShell>
    );
  }

  // The jar is an account the server holds for the family, so allowances and payouts need no wallet prompt.
  // A wallet family funds it from the parent's own wallet; the demo's is funded by whoever runs the server.
  const ownWallet = me.wallet || signerOf(data) === 'wallet';
  const locked = !ownWallet && signerOf(data) === 'none';
  const jarAddress = me.family?.jar?.address ?? data.address;
  const parentAddress = me.family?.parent?.address ?? null;
  const balance = BigInt(data.balanceMicroCcd);
  const total = BigInt(data.totalPerWeekMicroCcd);
  const fees = BigInt(data.weeklyCostMicroCcd) - total;
  const anyAllowance = total > 0n;
  const nextRows = data.agents.filter((row) => row.status !== 'off' && row.status !== 'revoked');
  const nextTotal = nextRows.filter((row) => row.status !== 'paused').reduce((sum, row) => sum + BigInt(row.weeklyMicroCcd), 0n);

  const open = (row) => {
    setEditing(row.tokenId);
    setDraft(BigInt(row.weeklyMicroCcd) > 0n ? ccd(row.weeklyMicroCcd) : '5.00');
    setNotice(null);
    setProblem(null);
  };
  const close = () => {
    if (saving) return;
    setEditing(null);
    setProblem(null);
  };

  async function save(row, micro) {
    if (saving) return undefined;
    if (micro == null) return setProblem('Enter the amount as a number in CCD, for example 5.00.');
    if (BigInt(micro) > MAX_WEEKLY_MICRO) return setProblem('The most a weekly allowance can be is 100 CCD.');
    setSaving(true);
    setNotice(null);
    setProblem(null);
    try {
      await putApi(`/agents/${row.tokenId}/allowance`, { weeklyMicroCcd: micro });
      setNotice({ kind: 'pos', text: micro === '0' ? `${row.profile.child}’s weekly allowance is off.` : `${row.profile.child}’s weekly allowance is now ${ccd(micro)} CCD.` });
      setEditing(null);
      reload();
    } catch (err) {
      setProblem(`The allowance was not saved: ${errorText(err)}.`);
    } finally {
      setSaving(false);
    }
  }

  async function payNow() {
    if (paying) return;
    setPaying(true);
    setNotice(null);
    setRun({ status: 'pending', results: [] });
    try {
      setRun(await runJob('/treasury/payout', (id) => `/treasury/payouts/${id}`, setRun));
    } catch (err) {
      setRun(null);
      setNotice({ kind: 'neg', text: `The payout could not be started or followed: ${errorText(err)}. Nothing is paid twice if you press again.` });
    } finally {
      setPaying(false);
      reload();
    }
  }

  return (
    <ParentShell current="treasury" title="Family jar" crumbs={CRUMBS}>
      <h1 className="t-h2">Family jar &amp; allowance</h1>

      {balance === 0n ? (
        <Banner kind="warn"><strong>Your family jar is empty.</strong> Allowances, top-ups and lesson rewards wait until you add funds. {ownWallet ? 'Send test CCD from your wallet under “Add funds”.' : 'Nothing else is affected.'}</Banner>
      ) : data.lowBalance ? (
        <Banner kind="warn">
          <strong>The family jar is running low.</strong>{' '}
          {data.weeksCovered === 0 ? 'It does not cover the next week of allowance.' : 'It covers 1 more week of allowance.'} {ownWallet ? 'Add funds from your wallet to keep allowances going.' : 'Send testnet CCD to the family jar address to keep allowances going.'}
        </Banner>
      ) : null}
      {notice ? <Banner kind={notice.kind} icon={notice.kind === 'pos' ? 'i-check' : 'i-alert'}>{notice.text}</Banner> : null}
      {locked ? (
        <Banner kind="info" icon="i-wallet"><strong>Connect your wallet to make changes.</strong> Allowances are paid from your family jar, which needs your signature.</Banner>
      ) : null}
      {run ? <PayoutResults run={run} /> : null}

      <div className="split">
        <div className="col" style={{ gap: 20, minWidth: 0 }}>
          <section className="card col" style={{ gap: 12 }}>
            <div className="row between wrap">
              <h2 className="t-label">Family jar</h2>
              <span className="testnet">Testnet</span>
            </div>
            <Amount value={ccd(data.balanceMicroCcd)} className="xl" />
            <p className="t-sm t-2">
              {!anyAllowance ? 'No weekly allowance is set yet.'
                : data.weeksCovered === 0 ? 'Does not cover a full week of allowance.'
                : `Covers about ${weeks(data.weeksCovered)} of allowance.`}
              {anyAllowance ? (
                <>
                  {' '}A week costs {ccd(data.weeklyCostMicroCcd)} CCD: {ccd(total)} CCD in allowance
                  {data.feePerPayoutMicroCcd ? ` and about ${ccd(fees)} CCD in network fees, one transfer per child.` : '. The network fee could not be read just now, so it is not counted.'}
                </>
              ) : null}
            </p>
            <div className="row wrap" style={{ gap: 8 }}>
              <span className="hash" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{shortHash(data.address)} <CopyButton value={data.address} label="Copy the family jar address" /></span>
              <ExplorerLink href={data.explorerUrl}>See the account</ExplorerLink>
            </div>
          </section>

          <section className="card" data-tour="allowance" style={{ padding: '20px 24px 8px' }}>
            <div className="section-head">
              <h2 className="t-h4">Weekly allowance</h2>
              <span className="t-xs t-3">Private · the amounts are not on chain</span>
            </div>
            {data.agents.length === 0 ? (
              <p className="t-sm t-2" style={{ padding: '16px 0 20px' }}>No agents yet. <Link href="/parent/agents/new">Create one</Link> to set an allowance.</p>
            ) : null}
            {data.agents.map((row) =>
              editing === row.tokenId ? (
                <form key={row.tokenId} className="rule editing" noValidate onSubmit={(e) => { e.preventDefault(); save(row, toMicro(draft)); }}>
                  <div className="name">{row.profile.agent} · {row.profile.child}</div>
                  <div className="row wrap" style={{ gap: 10 }}>
                    <div className="input-group" style={{ maxWidth: 200 }}>
                      <input aria-label={`Weekly allowance for ${row.profile.child}`} inputMode="decimal" autoComplete="off" value={draft} onChange={(e) => { setDraft(e.target.value); setProblem(null); }} disabled={saving} aria-invalid={Boolean(problem)} autoFocus />
                      <span className="unit">CCD</span>
                    </div>
                    <span className="t-sm t-3">per week · up to 100 CCD</span>
                  </div>
                  {problem ? <span className="t-sm" role="alert" style={{ color: 'var(--neg)', fontWeight: 600 }}>{problem}</span> : null}
                  <div className="row wrap" style={{ gap: 8 }}>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={saving || (BigInt(row.weeklyMicroCcd) > 0n && toMicro(draft) === row.weeklyMicroCcd)}>{saving ? 'Saving…' : 'Save'}</button>
                    {BigInt(row.weeklyMicroCcd) > 0n ? <button type="button" className="btn btn-secondary btn-sm" disabled={saving} onClick={() => save(row, '0')}>Turn off</button> : null}
                    <button type="button" className="btn btn-ghost btn-sm" disabled={saving} onClick={close}>Cancel</button>
                  </div>
                </form>
              ) : (
                <div key={row.tokenId} className="rule">
                  <div className="row" style={{ gap: 12, minWidth: 0 }}>
                    <BeanFace className={`sm av-${row.profile.avatar}`} />
                    <div style={{ minWidth: 0 }}>
                      <div className="name"><Link href={`/parent/agents/${row.tokenId}`} style={{ color: 'inherit', textDecoration: 'none' }}>{row.profile.agent} · {row.profile.child}</Link></div>
                      <div className="desc">{rowStatus(row, data)}</div>
                    </div>
                  </div>
                  <span className="val">{row.status === 'revoked' ? '—' : BigInt(row.weeklyMicroCcd) > 0n ? `${ccd(row.weeklyMicroCcd)} CCD` : 'Off'}</span>
                  {row.status === 'revoked' ? <span></span> : (
                    <button className="btn btn-ghost btn-sm" data-edit={row.tokenId} aria-label={`${BigInt(row.weeklyMicroCcd) > 0n ? 'Edit' : 'Set'} ${row.profile.child}’s weekly allowance`} disabled={locked || saving} onClick={() => open(row)}><span className="ic i-pencil sm" aria-hidden="true"></span>{BigInt(row.weeklyMicroCcd) > 0n ? 'Edit' : 'Set'}</button>
                  )}
                </div>
              ),
            )}
          </section>

          <section className="card" style={{ padding: '8px 20px 4px' }}>
            <div className="section-head" style={{ padding: '12px 4px 4px' }}>
              <h2 className="t-h4">Payout history</h2>
              <span className="t-xs t-3">Allowances and top-ups sent from the family jar</span>
            </div>
            {data.history.length ? (
              <div className="tl">
                {data.history.map((h) => (
                  <div key={h.transaction} className="tl-row">
                    <span className={`tl-ico ${h.kind === 'returned' ? 'goal' : 'in'}`}><span className={`ic ${h.kind === 'returned' ? 'i-wallet' : 'i-calendar'}`} aria-hidden="true"></span></span>
                    <span className="tl-what">{h.kind === 'returned' ? `Returned · ${h.profile.agent} revoked` : `Sent to ${h.profile.agent} · ${h.profile.child}`}</span>
                    <span className="tl-meta">{clock(h.time)}</span>
                    <span className="tl-right">
                      <Amount value={h.kind === 'returned' ? `+${ccd(h.amountMicroCcd)}` : ccd(h.amountMicroCcd)} className={h.kind === 'returned' ? 'pos' : ''} />
                      <ExplorerLink href={h.explorerUrl}>{shortHash(h.transaction)}</ExplorerLink>
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="t-sm t-2" style={{ padding: '16px 4px 20px' }}>
                {data.historyUnavailable ? 'The payment history could not be reached just now. The balance and allowances above are current; reload in a moment.' : 'Nothing has been paid from the family jar yet.'}
              </p>
            )}
          </section>
        </div>

        <aside className="col" style={{ gap: 20, minWidth: 0 }}>
          <section className="card col" style={{ gap: 12 }}>
            <h2 className="t-label">Next payout</h2>
            <div>
              <div className="t-h4">{payoutDayLong(data.nextPayoutAt)}</div>
              <div className="t-sm t-2">{payoutHour(data.nextPayoutAt)} your time (Mondays 08:00 UTC){data.automatic ? ' · automatic' : ''}</div>
            </div>
            {nextRows.length ? (
              <>
                {nextRows.map((row) => (
                  <div key={row.tokenId} className="row between t-sm" style={{ gap: 8 }}>
                    <span className={row.status === 'paused' ? 't-3' : ''} style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{row.profile.child}{row.status === 'paused' ? ' (paused, held)' : ''}</span>
                    <Amount value={ccd(row.weeklyMicroCcd)} className={row.status === 'paused' ? 'void' : ''} />
                  </div>
                ))}
                <hr className="divider" />
                <div className="row between" style={{ gap: 8 }}><strong>Total</strong><Amount value={ccd(nextTotal)} className="lg" /></div>
              </>
            ) : (
              <p className="t-sm t-2">No weekly allowance is set, so nothing will be paid.</p>
            )}
            {data.automatic ? null : (
              <p className="t-xs t-3">The automatic weekly payout is switched off on this server. Use the button to pay.</p>
            )}
            <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={payNow} disabled={locked || paying || !anyAllowance}>
              <span className="ic i-calendar sm" aria-hidden="true"></span>{paying ? 'Paying…' : 'Pay allowances now'}
            </button>
            <p className="t-xs t-3">
              {data.dueNowCount > 0
                ? `Pays this week’s allowance to ${data.dueNowCount === 1 ? '1 child' : `${data.dueNowCount} children`} who has not had it yet.`
                : 'Pays this week’s allowance to anyone who has not had it yet. Right now nobody is waiting.'}{' '}
              Each child is paid once a week at most, however often you press.
            </p>
          </section>

          {ownWallet ? (
            <section className="card col" style={{ gap: 12 }}>
              <h2 className="t-label">Add funds</h2>
              <p className="t-sm t-2">
                The family jar is an account JellyBean keeps for your family. It pays allowances, top-ups and lesson rewards, so
                those do not need your wallet each time. You fill it from your own wallet.
              </p>
              <div className="col" style={{ gap: 4 }}>
                <span className="t-xs t-3">Family jar address</span>
                <span className="row wrap" style={{ gap: 8 }}>
                  <span className="t-mono t-xs" style={{ overflowWrap: 'anywhere', minWidth: 0 }}>{jarAddress}</span>
                  <CopyButton value={jarAddress} label="Copy the family jar address" />
                </span>
              </div>
              <div className="row between wrap" style={{ gap: 8 }}>
                <span className="t-sm t-2">In the jar now</span>
                <Amount value={ccd(data.balanceMicroCcd)} />
              </div>
              {parentAddress ? (
                <FundFromWallet from={parentAddress} jar={jarAddress} onFunded={reload} />
              ) : (
                <p className="t-sm t-2" role="status">{me.loading ? 'Reading your account…' : 'Your account could not be read, so a transfer cannot be started from here. Reload the page.'}</p>
              )}
              <div className="row wrap" style={{ gap: 8 }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={reload} disabled={loading}><span className="ic i-clock sm" aria-hidden="true"></span>{loading ? 'Checking…' : 'Check balance'}</button>
                <ExplorerLink href={data.explorerUrl}>See the account</ExplorerLink>
              </div>
            </section>
          ) : (
            <section className="card col" style={{ gap: 12 }}>
              <h2 className="t-label">Add funds</h2>
              <p className="t-sm t-2">Send testnet CCD to the family jar address from any Concordium wallet. Scan the code or copy the address. The balance here updates once the transfer is final.</p>
              <div style={{ alignSelf: 'center' }}><AddressQr address={data.address} label="QR code of the family jar address" /></div>
              <span className="t-mono t-xs" style={{ overflowWrap: 'anywhere', textAlign: 'center' }}>{data.address}</span>
              <div className="row wrap" style={{ gap: 8, justifyContent: 'center' }}>
                <CopyAddress value={data.address} />
                <button className="btn btn-ghost btn-sm" onClick={reload} disabled={loading}><span className="ic i-clock sm" aria-hidden="true"></span>{loading ? 'Checking…' : 'Check balance'}</button>
              </div>
              <p className="t-xs t-3">This is the demo family’s jar. With your own family you add funds from your wallet on this page.</p>
            </section>
          )}
          {ownWallet && parentAddress ? (
            <section className="card col" style={{ gap: 12 }}>
              <h2 className="t-label">Take money out</h2>
              <p className="t-sm t-2">Send CCD from the family jar back to your own wallet ({shortHash(parentAddress)}).</p>
              <WithdrawToWallet balanceMicroCcd={data.balanceMicroCcd} onDone={reload} />
            </section>
          ) : null}
        </aside>
      </div>
    </ParentShell>
  );
}

function CopyAddress({ value }) {
  const [state, setState] = useState('idle'); // idle | done | blocked
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState('done');
    } catch {
      // Clipboard can be blocked; the address is printed above to select by hand.
      setState('blocked');
    }
    setTimeout(() => setState('idle'), 2000);
  };
  return (
    <button className="btn btn-secondary btn-sm" onClick={copy}>
      <span className={`ic ${state === 'done' ? 'i-check' : 'i-copy'} sm`} aria-hidden="true"></span>
      {state === 'done' ? 'Copied' : state === 'blocked' ? 'Select it above' : 'Copy address'}
    </button>
  );
}
