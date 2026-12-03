'use client';
// Shared family goals for the parent. Each goal has its own account on Concordium: progress is that
// account's balance and "who added" is read from its history.
import { useEffect, useRef, useState } from 'react';
import { BeanFace } from '@/components/BeanFace';
import { Amount, Banner, ExplorerLink } from '@/components/Bits';
import { ParentShell } from '@/components/ParentShell';
import { GoalPicture, PICTURES } from '@/components/goals/GoalPicture';
import { goalAction, percent, remaining, toMicro } from '@/components/goals/api';
import '@/components/goals/goals.css';
import { signerOf, walletOutcome } from '@/lib/familyme';
import { ccd, shortHash, useApi } from '@/lib/live';

const STATUS = {
  open: { cls: 'pill-verified', icon: 'i-target', label: 'Open' },
  reached: { cls: 'pill-active', icon: 'i-check', label: 'Target reached' },
  paid: { cls: 'pill-unverified', icon: 'i-check', label: 'Paid out' },
  cancelled: { cls: 'pill-unverified', icon: 'i-x', label: 'Cancelled' },
};

function GoalPill({ status }) {
  const s = STATUS[status] ?? STATUS.open;
  return (
    <span className={`pill ${s.cls}`}>
      <span className={`ic ${s.icon}`} aria-hidden="true"></span>
      {s.label}
    </span>
  );
}

const day = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');

function Contributions({ goal }) {
  const total = BigInt(goal.savedMicroCcd);
  const rows = goal.contributions ?? [];
  const share = (amount) => (total > 0n ? `${Math.min(100, Number((BigInt(amount) * 100n) / total))}%` : '0%');
  return (
    <div className="col" style={{ gap: 12 }}>
      <h3 className="t-label">Who added</h3>
      {goal.historyUnavailable ? (
        <p className="t-sm t-2">The account history could not be reached just now, so who added what is not shown. The total above comes straight from the chain and is current.</p>
      ) : null}
      {!goal.historyUnavailable && !rows.length ? <p className="t-sm t-2">Nobody has added yet.</p> : null}
      {rows.map((row) => (
        <div key={row.member} className="goal-member">
          {row.member === '0' ? (
            <span className="avatar sm" style={{ color: 'var(--text-2)' }}><span className="ic i-wallet sm" aria-hidden="true"></span></span>
          ) : (
            <BeanFace className={`sm av-${row.avatar ?? 'grape'}`} />
          )}
          <div className="col" style={{ gap: 6, minWidth: 0 }}>
            <div className="row between" style={{ gap: 8 }}>
              <strong className="t-sm" style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.member === '0' ? 'You (treasury)' : row.name}</strong>
              <Amount value={ccd(row.amountMicroCcd)} className="t-sm" />
            </div>
            <div className="progress brand" style={{ height: 8 }} aria-hidden="true"><span style={{ width: share(row.amountMicroCcd) }}></span></div>
          </div>
        </div>
      ))}
      {BigInt(goal.otherMicroCcd ?? '0') > 0n ? (
        <p className="t-xs t-3">{ccd(goal.otherMicroCcd)} CCD arrived from accounts outside your family.</p>
      ) : null}
    </div>
  );
}

function GoalCard({ goal, busy, canSign, onAdd, onAsk }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [problem, setProblem] = useState(null);
  const pct = percent(goal);
  const left = remaining(goal);
  const mine = busy?.goalId === goal.id;
  const locked = Boolean(busy) || !canSign;
  const addButton = useRef(null);
  const wasAdding = useRef(false);
  // Closing the form puts the keyboard back on the button that opened it.
  useEffect(() => {
    if (!adding && wasAdding.current) addButton.current?.focus();
    wasAdding.current = adding;
  }, [adding]);
  const closeForm = () => {
    if (mine) return;
    setAdding(false);
    setDraft('');
    setProblem(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    const micro = toMicro(draft);
    if (!micro) return setProblem('Enter an amount in CCD, for example 2.50.');
    if (BigInt(micro) > left) return setProblem(`Only ${ccd(left)} CCD is still needed.`);
    if (locked) return undefined;
    setProblem(null);
    if (await onAdd(goal, micro)) {
      setAdding(false);
      setDraft('');
    }
  };

  return (
    <article className="card col" style={{ gap: 18 }}>
      <div className="row" style={{ gap: 16, alignItems: 'flex-start' }}>
        <GoalPicture picture={goal.picture} size={64} />
        <div className="col grow" style={{ gap: 6 }}>
          <div className="row between wrap" style={{ gap: 8 }}>
            <h2 className="t-h4" style={{ fontSize: 'var(--fs-xl)', overflowWrap: 'anywhere' }}>{goal.name}</h2>
            <GoalPill status={goal.status} />
          </div>
          <div className="row wrap" style={{ gap: 10, alignItems: 'baseline' }}>
            <Amount value={ccd(goal.savedMicroCcd)} className="lg" />
            <span className="t-2">of {ccd(goal.targetMicroCcd)} CCD</span>
          </div>
        </div>
      </div>

      <div className="col" style={{ gap: 8 }}>
        <div className="progress lg goal-bar" role="progressbar" aria-label={`${goal.name} progress`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${pct}%` }}></span>
        </div>
        <span className="t-sm t-3">
          {goal.status === 'reached' ? `${pct}% · target reached · ready to pay out` : `${pct}% · ${ccd(left)} CCD to go`} · {goal.canAdd === 'all' ? 'every child can add' : `${goal.canAdd.length} ${goal.canAdd.length === 1 ? 'child' : 'children'} can add`}
        </span>
      </div>

      {adding ? (
        <form className="well col" style={{ gap: 10 }} onSubmit={submit} noValidate onKeyDown={(e) => e.key === 'Escape' && closeForm()}>
          <label className="t-sm" style={{ fontWeight: 650 }} htmlFor={`add-${goal.id}`}>Add from the family jar</label>
          <div className="row wrap" style={{ gap: 8 }}>
            <div className="input-group" style={{ flex: '1 1 140px', maxWidth: 220 }}>
              <input id={`add-${goal.id}`} inputMode="decimal" autoComplete="off" placeholder="0.00" value={draft} onChange={(e) => { setDraft(e.target.value); setProblem(null); }} autoFocus disabled={mine} aria-invalid={Boolean(problem)} />
              <span className="unit">CCD</span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" disabled={mine} onClick={() => setDraft(ccd(left).replace(/,/g, ''))}>The rest ({ccd(left)})</button>
          </div>
          {problem ? <span className="t-sm" role="alert" style={{ color: 'var(--neg)', fontWeight: 600 }}>{problem}</span> : null}
          <span className="t-xs t-3">The family jar also pays the network fee for the transfer.</span>
          <div className="row wrap" style={{ gap: 8 }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={locked}>{mine ? 'Sending… about half a minute' : 'Send to the goal'}</button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={mine} onClick={closeForm}>Cancel</button>
          </div>
        </form>
      ) : (
        <div className="row wrap" style={{ gap: 8 }}>
          {goal.status === 'open' ? (
            <button type="button" ref={addButton} className="btn btn-secondary btn-sm" disabled={locked} onClick={() => setAdding(true)}>
              <span className="ic i-plus sm" aria-hidden="true"></span>Add money
            </button>
          ) : null}
          <button
            type="button"
            className={`btn btn-sm ${goal.status === 'reached' ? 'btn-primary' : 'btn-secondary'}`}
            disabled={locked || goal.status !== 'reached'}
            title={goal.status === 'reached' ? undefined : 'Available when the target is reached'}
            onClick={() => onAsk({ kind: 'payout', goal })}
          >
            <span className="ic i-wallet sm" aria-hidden="true"></span>Pay out
          </button>
          <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--neg)' }} disabled={locked} onClick={() => onAsk({ kind: 'cancel', goal })}>
            Cancel goal…
          </button>
          {mine ? <span className="t-sm t-2" role="status">{busy.label}</span> : null}
        </div>
      )}
      {goal.status === 'open' ? <span className="t-xs t-3">Pay out becomes available when the target is reached.</span> : null}

      <hr className="divider" />
      <Contributions goal={goal} />
      <div className="row between wrap" style={{ gap: 8 }}>
        <span className="t-xs t-3">The savings sit in the goal’s own account on Concordium.</span>
        <ExplorerLink href={goal.explorerUrl}>goal account {shortHash(goal.address)}</ExplorerLink>
      </div>
    </article>
  );
}

function Confirm({ ask, busy, feePaidBy, onYes, onNo }) {
  const noRef = useRef(null);
  const closeRef = useRef(null);
  closeRef.current = busy ? null : onNo;
  useEffect(() => {
    noRef.current?.focus();
    const onKey = (event) => event.key === 'Escape' && closeRef.current?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const { kind, goal } = ask;
  const saved = `${ccd(goal.savedMicroCcd)} CCD`;
  const empty = BigInt(goal.savedMicroCcd) === 0n;
  return (
    <div className="dialog-scrim goal-modal" onClick={(e) => e.target === e.currentTarget && !busy && onNo()}>
      <div className="dialog col" role="dialog" aria-modal="true" aria-labelledby="goal-confirm-title" style={{ gap: 14 }}>
        <h2 className="t-h4" id="goal-confirm-title">{kind === 'payout' ? `Pay out “${goal.name}”?` : `Cancel “${goal.name}”?`}</h2>
        {kind === 'payout' ? (
          <p className="t-sm t-2">All {saved} in the goal’s account is sent to your family jar, ready for you to spend on the goal. The goal is then finished and nobody can add to it.</p>
        ) : empty ? (
          <p className="t-sm t-2">Nothing has been saved yet, so no money moves. The goal is closed and nobody can add to it.</p>
        ) : (
          <>
            <p className="t-sm t-2">The {saved} saved so far goes back to the <strong>family jar</strong>, not to each child who added it.</p>
            <p className="t-sm t-2">If you want a child to get their share back, top up their agent from the family jar afterwards. The list of who added what stays on this page.</p>
          </>
        )}
        <dl className="sig-preview">
          <dt>Moves</dt><dd>{empty ? 'Nothing' : saved}</dd>
          <dt>To</dt><dd>Family jar</dd>
          <dt>Network fee</dt><dd>{feePaidBy === 'sender' ? 'Taken from the goal' : 'Sponsored, nothing is taken from the goal'}</dd>
        </dl>
        <p className="t-xs t-3">This cannot be undone.</p>
        <div className="row wrap" style={{ gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" ref={noRef} className="btn btn-secondary btn-sm" disabled={busy} onClick={onNo}>Keep the goal</button>
          <button type="button" className={`btn btn-sm ${kind === 'payout' ? 'btn-primary' : 'btn-danger'}`} disabled={busy} onClick={onYes}>
            {busy ? 'Sending… about half a minute' : kind === 'payout' ? 'Pay out to the family jar' : 'Cancel the goal'}
          </button>
        </div>
      </div>
    </div>
  );
}

function CreateGoal({ pictures, canSign, busy, onCreate, nameRef }) {
  const [name, setName] = useState('');
  const [picture, setPicture] = useState('target');
  const [target, setTarget] = useState('');
  const [problem, setProblem] = useState(null);
  const creating = busy?.kind === 'create';

  const submit = async (event) => {
    event.preventDefault();
    const clean = name.trim();
    if (!clean) return setProblem('Give the goal a name.');
    const micro = toMicro(target);
    if (!micro) return setProblem('Enter a target above zero in CCD, for example 40.');
    if (BigInt(micro) > 100_000_000_000n) return setProblem('The target can be at most 100,000 CCD.');
    if (busy) return undefined;
    setProblem(null);
    if (await onCreate({ name: clean, picture, targetMicroCcd: micro })) {
      setName('');
      setTarget('');
    }
  };

  return (
    <form className="card col" style={{ gap: 16 }} aria-label="Create a goal" onSubmit={submit}>
      <h2 className="t-h4">Create a goal</h2>
      <div className="field">
        <label htmlFor="g-name">Name</label>
        <input id="g-name" ref={nameRef} className="input" maxLength={40} placeholder="What are you saving for?" value={name} onChange={(e) => setName(e.target.value)} disabled={creating} />
      </div>
      <div className="field">
        <span className="lbl" id="g-pic">Picture</span>
        <div className="row wrap" style={{ gap: 8 }} role="group" aria-labelledby="g-pic">
          {pictures.map((key) => (
            <button
              key={key}
              type="button"
              className="btn btn-secondary btn-icon"
              aria-pressed={picture === key}
              aria-label={`${PICTURES[key]?.label ?? key} picture`}
              disabled={creating}
              onClick={() => setPicture(key)}
              style={picture === key ? { background: 'var(--brand-soft)', color: 'var(--brand-ink)', borderColor: 'var(--brand)', boxShadow: '0 3px 0 var(--brand)' } : undefined}
            >
              <span className={`ic i-${key}`} aria-hidden="true"></span>
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label htmlFor="g-target">Target</label>
        <div className="input-group">
          <input id="g-target" inputMode="decimal" placeholder="0.00" value={target} onChange={(e) => setTarget(e.target.value)} disabled={creating} />
          <span className="unit">CCD</span>
        </div>
      </div>
      <p className="t-xs t-3">Every child’s agent in your family can add to it, and so can you from the family jar.</p>
      {problem ? <span className="t-sm" role="alert" style={{ color: 'var(--neg)', fontWeight: 600 }}>{problem}</span> : null}
      <button type="submit" className="btn btn-primary" disabled={Boolean(busy) || !canSign}>
        <span className="ic i-target" aria-hidden="true"></span>
        {creating ? 'Creating…' : 'Create goal'}
      </button>
      <span className="t-xs t-3" role="status">
        {creating ? 'Opening the goal’s account on Concordium. This takes about half a minute.' : 'Creating a goal opens a new account on Concordium to hold the savings. Opening it is free.'}
      </span>
    </form>
  );
}

export default function Goals() {
  const { data, error, loading, reload } = useApi('/goals');
  const [busy, setBusy] = useState(null); // { kind, goalId?, label }
  const [ask, setAsk] = useState(null); // { kind: 'payout' | 'cancel', goal }
  const [notice, setNotice] = useState(null); // { kind, text, url? }
  const nameRef = useRef(null);
  const noticeRef = useRef(null);
  const opener = useRef(null); // the button that opened the confirmation, to hand the keyboard back
  // The result banner is at the top; on a phone the form that caused it can be far below.
  useEffect(() => {
    if (notice) noticeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [notice]);
  const openAsk = (next) => {
    opener.current = document.activeElement;
    setAsk(next);
  };
  const closeAsk = () => {
    setAsk(null);
    const button = opener.current;
    setTimeout(() => button?.isConnected && button.focus(), 50);
  };

  // Children add from their own screens, so look again now and then.
  useEffect(() => {
    if (busy) return undefined;
    const timer = setInterval(() => document.visibilityState === 'visible' && reload(), 20_000);
    return () => clearInterval(timer);
  }, [busy, reload]);

  const goals = data?.goals ?? [];
  const active = goals.filter((g) => g.status === 'open' || g.status === 'reached');
  const finished = goals.filter((g) => g.status === 'paid' || g.status === 'cancelled');
  const canSign = signerOf(data) !== 'none';
  const pictures = data?.pictures ?? Object.keys(PICTURES);

  const run = async (state, work, done) => {
    setBusy(state);
    setNotice(null);
    try {
      const result = await work();
      setNotice(done(result));
      return true;
    } catch (err) {
      setNotice({
        kind: 'neg',
        text: err.unsure
          ? `It is not certain whether this went through (${err.message}). Check the goal’s account before trying again.`
          : walletOutcome(err.message) ? `This did not go through: ${walletOutcome(err.message)}.` : `${err.message} No money moved.`,
      });
      return false;
    } finally {
      setBusy(null);
      reload();
    }
  };

  const create = (input) =>
    run({ kind: 'create', label: 'Creating…' }, () => goalAction('/goals', input), (r) => ({
      kind: 'pos',
      text: `“${input.name}” is open. Its account is on Concordium and ready for savings.`,
      url: r.goal?.explorerUrl,
      link: 'See the account',
    }));

  const add = (goal, micro) =>
    run({ kind: 'add', goalId: goal.id, label: 'Sending…' }, () => goalAction(`/goals/${goal.id}/contribute`, { amountMicroCcd: micro }), (r) => ({
      kind: 'pos',
      text: r.goal?.status === 'reached'
        ? `Added ${ccd(micro)} CCD from the family jar. “${goal.name}” has reached its target and can be paid out.`
        : `Added ${ccd(micro)} CCD from the family jar to “${goal.name}”.`,
      url: r.explorerUrl,
      link: 'See the transfer',
    }));

  const confirm = async () => {
    if (busy) return;
    const { kind, goal } = ask;
    await run(
      { kind, goalId: goal.id, label: kind === 'payout' ? 'Paying out…' : 'Cancelling…' },
      () => goalAction(`/goals/${goal.id}/${kind}`),
      (r) => ({
        kind: 'pos',
        text: BigInt(r.returnedMicroCcd ?? '0') > 0n
          ? `${kind === 'payout' ? 'Paid out' : 'Cancelled'} “${goal.name}”. ${ccd(r.returnedMicroCcd)} CCD went to the family jar.`
          : `“${goal.name}” is closed. It held no money, so nothing moved.`,
        url: r.explorerUrl,
        link: 'See the transfer',
      }),
    );
    setAsk(null);
  };

  return (
    <ParentShell current="goals" title="Shared goals" crumbs={[{ label: 'Shared goals' }]}>
      <div className="section-head">
        <div className="col" style={{ gap: 4 }}>
          <h1 className="t-h2">Shared goals</h1>
          <p className="t-2">Save together. Money in a goal stays in the goal’s own account until you pay it out or cancel.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => { nameRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); nameRef.current?.focus({ preventScroll: true }); }}>
          <span className="ic i-plus" aria-hidden="true"></span>New goal
        </button>
      </div>

      {error ? (
        <Banner kind="neg"><strong>The goals could not be loaded.</strong> {error.message}. <button type="button" className="btn btn-ghost btn-sm" onClick={reload}>Try again</button></Banner>
      ) : null}
      {data && !canSign ? (
        <Banner kind="info" icon="i-wallet"><strong>Connect your wallet to make changes.</strong> Creating, adding and paying out each need your signature.</Banner>
      ) : null}
      {notice ? (
        <div ref={noticeRef} style={{ scrollMarginTop: 76 }}>
          <Banner kind={notice.kind} icon={notice.kind === 'pos' ? 'i-check' : 'i-alert'}>
            {notice.text} {notice.url ? <ExplorerLink href={notice.url}>{notice.link}</ExplorerLink> : null}
          </Banner>
        </div>
      ) : null}

      <div className="split">
        <div className="col" style={{ gap: 20, minWidth: 0 }}>
          {loading && !data ? <div className="card sk" style={{ height: 320 }} aria-hidden="true"></div> : null}

          {active.map((goal) => (
            <GoalCard key={goal.id} goal={goal} busy={busy} canSign={canSign} onAdd={add} onAsk={openAsk} />
          ))}

          {data && !active.length ? (
            <section className="card col" style={{ alignItems: 'center', textAlign: 'center', gap: 8, padding: '36px 24px' }}>
              <span className="ic i-target xl" aria-hidden="true" style={{ color: 'var(--text-3)' }}></span>
              <h2 className="t-h4">{finished.length ? 'No open goals' : 'No goals yet'}</h2>
              <p className="t-sm t-2" style={{ maxWidth: 420 }}>
                A shared goal lets the whole family save for one thing. Children add from their own jar, you add from the family jar, and everyone sees the same progress.
              </p>
            </section>
          ) : null}

          {finished.length ? (
            <section className="card col" style={{ gap: 14 }}>
              <h2 className="t-label">Finished</h2>
              {finished.map((goal) => (
                <div key={goal.id} className="row between wrap" style={{ gap: 10 }}>
                  <div className="row" style={{ minWidth: 0 }}>
                    <span className={`tl-ico ${goal.status === 'paid' ? 'in' : 'out'}`} style={{ flex: 'none' }}>
                      <span className={`ic ${goal.status === 'paid' ? 'i-check' : 'i-x'}`} aria-hidden="true"></span>
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <strong className="t-sm" style={{ overflowWrap: 'anywhere' }}>{goal.name}</strong>
                      <div className="t-xs t-3">
                        {goal.status === 'paid' ? 'Paid out' : 'Cancelled'} {day(goal.closed?.at)} · {ccd(goal.closed?.returnedMicroCcd ?? '0')} CCD to the family jar
                      </div>
                      {goal.contributions?.length ? (
                        <div className="t-xs t-3" style={{ overflowWrap: 'anywhere' }}>
                          Added by {goal.contributions.map((c) => `${c.member === '0' ? 'you (treasury)' : c.name} ${ccd(c.amountMicroCcd)}`).join(', ')}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  {goal.closed?.explorerUrl ? (
                    <ExplorerLink href={goal.closed.explorerUrl}>{shortHash(goal.closed.transaction)}</ExplorerLink>
                  ) : (
                    <ExplorerLink href={goal.explorerUrl}>account {shortHash(goal.address)}</ExplorerLink>
                  )}
                </div>
              ))}
            </section>
          ) : null}
        </div>

        <aside className="col" style={{ gap: 20 }}>
          <CreateGoal pictures={pictures} canSign={canSign} busy={busy} onCreate={create} nameRef={nameRef} />
          <section className="card col" style={{ gap: 10 }}>
            <h2 className="t-label">How goals work</h2>
            <p className="t-sm t-2">Each goal gets its own account on Concordium. Its balance is the progress you see, so nobody has to take a number on trust.</p>
            <p className="t-sm t-2">A paused or revoked agent cannot add. Nobody can add more than the goal still needs.</p>
            <p className="t-sm t-2">Paying out or cancelling sends everything in the goal to the family jar. Cancelling does not send each child’s share back to them.</p>
          </section>
        </aside>
      </div>

      {ask ? <Confirm ask={ask} busy={Boolean(busy)} feePaidBy={data?.feePaidBy} onYes={confirm} onNo={closeAsk} /> : null}
    </ParentShell>
  );
}
