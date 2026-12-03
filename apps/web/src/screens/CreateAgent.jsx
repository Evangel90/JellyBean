'use client';
// Create an agent: the wizard collects the child's profile and the rules, the parent reviews and
// signs, then the API creates the agent's account, registers it on Concordium and links its wallet.
// That takes about a minute, so the screen polls a job and shows each on-chain step as it lands.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BadgeQr } from '@/components/BadgeQr';
import { BeanFace } from '@/components/BeanFace';
import { Banner, CopyButton, ExplorerLink } from '@/components/Bits';
import { AdultProofStrip, useAdultProof } from '@/components/proof/AdultProof';
import { ThemeToggle } from '@/components/ThemeToggle';
import { WALLET_WILL_ASK, signerOf, walletOutcome } from '@/lib/familyme';
import { band, ccd, shortHash, useApi } from '@/lib/live';
import { useTheme } from '@/lib/theme';

const ORDER = ['child', 'age', 'limit', 'review', 'progress', 'done'];
const RAIL = ['Child', 'Age band', 'Money rules', 'Review', 'Sign', 'Badge'];
const AVATARS = ['grape', 'tangerine', 'mint', 'cherry', 'honey', 'sky'];
// Shops compare an item's minimum age with the lowest age in the band.
const BANDS = [
  ['5-7', 'Shops refuse anything marked 6+ or higher'],
  ['8-12', 'Allows items marked up to 8+'],
  ['13-15', 'Allows items marked up to 13+'],
  ['16-17', 'Allows items marked up to 16+'],
];
const MAX_TOPUP_MICRO = 100_000_000n;

const toMicro = (text) => {
  const match = text.trim().match(/^(\d{1,7})(?:[.,](\d{1,6}))?$/);
  return match ? (BigInt(match[1]) * 1_000_000n + BigInt((match[2] ?? '').padEnd(6, '0') || '0')).toString() : null;
};

// Error codes from the API -> words for the parent.
const PROBLEMS = {
  invalid_child_name: 'The first name must be 1 to 20 letters.',
  invalid_agent_name: 'The agent’s name must be 1 to 20 letters or numbers.',
  invalid_avatar: 'Pick one of the six beans.',
  invalid_age_band: 'Pick one of the age bands.',
  invalid_limit: 'The limit per purchase must be an amount above zero.',
  invalid_top_up: 'The first top-up must be an amount.',
  top_up_out_of_range: 'The first top-up can be at most 100 CCD.',
  creation_in_progress: 'Another agent is being created right now. Wait for it to finish, then try again.',
  sign_in_your_wallet: 'Creating an agent needs your signature. Sign in with your own wallet to create one.',
  adult_proof_required: 'An agent is registered with your 18+ proof, and there is none on record yet. Prove you are over 18, then come back.',
  proof_unreadable: 'Your 18+ proof could not be read from the chain just now. Nothing was sent. Try again in a moment.',
  not_found: 'This setup could not be found. It may have been started on a different server.',
  already_done: 'This agent has already been created.',
  'HTTP 404': 'The JellyBean API does not offer agent creation yet. Restart the API and try again.',
};
const sentence = (text) => (text ? `${text[0].toUpperCase()}${text.slice(1)}.` : null);
const explain = (message) => PROBLEMS[message] ?? sentence(walletOutcome(message)) ?? (/failed to fetch|load failed|networkerror/i.test(message) ? 'The JellyBean server could not be reached. Nothing was sent. Check your connection and try again.' : message);

// What has been typed so far is kept for this browser tab, so a reload or the back button does not lose it.
const DRAFT_KEY = 'jb-new-agent';
const BLANK = { child: '', agent: 'Bean', avatar: 'tangerine', ageBand: '8-12', limit: '2.00', topUp: '' };
function readDraft() {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) ?? 'null');
    if (!saved || typeof saved.form !== 'object' || !ORDER.slice(0, 4).includes(saved.step)) return null;
    const form = { ...BLANK };
    for (const key of Object.keys(BLANK)) if (typeof saved.form[key] === 'string') form[key] = saved.form[key].slice(0, 40);
    return { form, step: saved.step };
  } catch {
    return null;
  }
}
function writeDraft(draft) {
  try {
    if (draft) window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Storage can be blocked; the wizard still works, it just forgets on reload.
  }
}

async function call(path, method = 'GET', body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(json?.error ?? `HTTP ${res.status}`), { status: res.status, jobId: json?.jobId });
  return json;
}

export default function CreateAgent() {
  const theme = useTheme();
  const family = useApi('/family');
  const proof = useAdultProof();
  const noProof = proof.state === 'missing';
  const [step, setStep] = useState('child');
  const [form, setForm] = useState(BLANK);
  const [problem, setProblem] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [job, setJob] = useState(null);
  const [pollError, setPollError] = useState(null);
  const [sending, setSending] = useState(false);
  const [other, setOther] = useState(null); // id of a creation that is already running
  const [ready, setReady] = useState(false); // the saved draft has been read
  const heading = useRef(null);

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setProblem(null);
  };

  // A reload during setup picks the same job up again.
  useEffect(() => {
    const saved = new URLSearchParams(window.location.search).get('job');
    if (saved && /^[0-9a-f]{8,32}$/.test(saved)) {
      setJobId(saved);
      setStep('progress');
    } else {
      const draft = readDraft();
      if (draft) {
        setForm(draft.form);
        setStep(draft.step);
      }
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready && ORDER.indexOf(step) < 4) writeDraft({ form, step });
  }, [ready, form, step]);
  // Each step is a new screen: move the keyboard and screen readers to its heading.
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  useEffect(() => {
    if (!jobId) return undefined;
    let live = true;
    let timer;
    const poll = async () => {
      try {
        const next = await call(`/agents/jobs/${jobId}`);
        if (!live) return;
        setJob(next);
        setPollError(null);
        if (next.status === 'done') setStep('done');
        if (next.status === 'running') timer = setTimeout(poll, 2000);
      } catch (err) {
        if (!live) return;
        setPollError(err);
        // A missing job will not appear later; anything else is worth asking again.
        if (err.status !== 404) timer = setTimeout(poll, 4000);
      }
    };
    poll();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [jobId, sending]);

  const i = ORDER.indexOf(step);
  // Once a job exists, what it holds is what was sent.
  const child = job?.profile.child ?? form.child.trim();
  const agentName = job?.profile.agent ?? form.agent.trim();
  const avatar = job?.profile.avatar ?? form.avatar;
  const ageBand = job?.ageBand ?? form.ageBand;
  const limitMicro = job?.maxPerPurchaseMicroCcd ?? toMicro(form.limit);
  const topUpMicro = form.topUp.trim() ? toMicro(form.topUp) : '0';
  const limitText = limitMicro ? `${ccd(limitMicro)} CCD` : 'Not set';
  // Who signs the parent's transactions here: 'server' (demo), 'wallet' (the parent's own), 'none', or null while loading.
  const signer = family.data ? signerOf(family.data) : null;
  const failed = job?.status === 'failed';
  const lost = pollError?.status === 404 && !job;
  const toppedUp = job?.steps.some((s) => s.key === 'topup' && s.status === 'done');

  function check(which) {
    if (which === 'child') {
      if (!/^\p{L}{1,20}$/u.test(form.child.trim())) return 'Enter your child’s first name: 1 to 20 letters, no spaces.';
      if (!/^[\p{L}\p{N}](?:[\p{L}\p{N} '-]{0,18}[\p{L}\p{N}])?$/u.test(form.agent.trim())) return 'Give the agent a name of 1 to 20 letters or numbers.';
    }
    if (which === 'limit') {
      if (/^\d{8,}([.,]\d*)?$/.test(form.limit.trim())) return 'That limit is too large. The most it can be is 9,999,999 CCD.';
      if (!limitMicro) return 'Enter the limit as a number in CCD, for example 2.00.';
      if (limitMicro === '0') return 'The limit must be above zero.';
      if (topUpMicro == null) return 'Enter the first top-up as an amount, for example 5.00, or leave it empty.';
      if (BigInt(topUpMicro) > MAX_TOPUP_MICRO) return 'The first top-up can be at most 100 CCD.';
    }
    return null;
  }

  const go = (to) => {
    setProblem(null);
    setStep(to);
  };

  function next(event) {
    event?.preventDefault();
    if (step === 'review') return sign();
    if (i > 2) return undefined;
    const issue = check(step);
    if (issue) return setProblem(issue);
    return go(ORDER[i + 1]);
  }

  const follow = (id) => {
    setJob(null);
    setPollError(null);
    setOther(null);
    setProblem(null);
    writeDraft(null);
    setJobId(id);
    setStep('progress');
    window.history.replaceState(null, '', `${window.location.pathname}?job=${id}`);
  };

  async function sign() {
    if (sending || signer === 'none' || noProof) return undefined;
    const issue = check('child') ?? check('limit');
    if (issue) return setProblem(issue);
    setSending(true);
    setProblem(null);
    setOther(null);
    try {
      const body = { child, agent: agentName, avatar, ageBand, maxPerPurchaseMicroCcd: limitMicro };
      if (topUpMicro !== '0') body.initialTopUpMicroCcd = topUpMicro;
      const { jobId: id } = await call('/agents', 'POST', body);
      follow(id);
    } catch (err) {
      if (err.message === 'creation_in_progress' && err.jobId) setOther(err.jobId);
      setProblem(explain(err.message));
    } finally {
      setSending(false);
    }
  }

  async function retry() {
    if (sending) return;
    setSending(true);
    setProblem(null);
    try {
      await call(`/agents/jobs/${jobId}/retry`, 'POST');
      setJob((j) => (j ? { ...j, status: 'running', error: undefined } : j));
    } catch (err) {
      setProblem(explain(err.message));
    } finally {
      // Changing `sending` restarts the polling.
      setSending(false);
    }
  }

  const startOver = () => {
    window.history.replaceState(null, '', window.location.pathname);
    setJobId(null);
    setJob(null);
    setPollError(null);
    // After a reload there is nothing typed to review, so begin at the first step.
    go(form.child.trim() ? 'review' : 'child');
  };

  return (
    <div className="jb" data-theme={theme} style={{ width: '100%' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 'clamp(8px, 2cqi, 16px)', padding: '10px clamp(12px, 4vw, 40px)', borderBottom: '1px solid var(--border)', background: 'var(--surface)', flexWrap: 'wrap' }}>
        <Link className="btn btn-ghost btn-icon" href="/parent" aria-label="Close and go back to Family"><span className="ic i-x" aria-hidden="true"></span></Link>
        <strong>New agent</strong>
        <ol className="hsteps hide-narrow" style={{ marginLeft: 'auto' }}>
          {RAIL.map((label, k) => (
            <li key={label} className={k < i ? 'done' : k === i ? 'on' : ''} aria-current={k === i ? 'step' : undefined}>
              <span className="n">{k < i ? '✓' : k + 1}</span>{label}
            </li>
          ))}
        </ol>
        <span className="testnet" style={{ marginLeft: 'auto' }}>Testnet</span>
        <ThemeToggle />
      </header>

      <main style={{ maxWidth: 1120, margin: '0 auto', padding: 'clamp(24px, 4vw, 56px) clamp(16px, 4vw, 40px)', display: 'flex', flexWrap: 'wrap', gap: 32, alignItems: 'flex-start' }}>
        <form className="card pad-lg col" style={{ flex: '999 1 520px', minWidth: 0, gap: 24 }} onSubmit={next} noValidate aria-label="New agent">
          <span className="t-label">Step {i + 1} of 6</span>

          {step === 'child' ? (
            <div className="col" style={{ gap: 20 }}>
              <h1 className="t-h2" ref={heading} tabIndex={-1} style={{ outline: 'none' }}>Who is this agent for?</h1>
              {noProof ? <AdultProofStrip proof={proof} context="create" /> : null}
              <div className="field">
                <label htmlFor="w-name">Child’s first name</label>
                <input id="w-name" className="input" value={form.child} maxLength={20} autoComplete="off" autoFocus onChange={(e) => set('child')(e.target.value)} />
                <span className="hint">First name only. No surname, photo or birthdate is ever stored.</span>
              </div>
              <div className="field">
                <span className="lbl">Pick a bean</span>
                <div className="avatar-pick" role="group" aria-label="Pick a bean">
                  {AVATARS.map((a) => (
                    <button key={a} type="button" aria-pressed={form.avatar === a} aria-label={`${a} bean`} onClick={() => set('avatar')(a)}>
                      <BeanFace className={`lg av-${a}`} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label htmlFor="w-agent">Agent’s name</label>
                <input id="w-agent" className="input" value={form.agent} maxLength={20} autoComplete="off" onChange={(e) => set('agent')(e.target.value)} />
                <span className="hint">What {form.child.trim() || 'your child'} will call their money agent.</span>
              </div>
            </div>
          ) : null}

          {step === 'age' ? (
            <div className="col" style={{ gap: 20 }}>
              <h1 className="t-h2" ref={heading} tabIndex={-1} style={{ outline: 'none' }}>Which age band?</h1>
              <p className="t-2">Shops see only the band, never an age or birthdate. It decides which age-marked items {agentName} may buy.</p>
              <div className="col" style={{ gap: 10 }} role="radiogroup" aria-label="Age band">
                {BANDS.map(([value, note]) => {
                  const on = form.ageBand === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      className="card flat row"
                      style={{ gap: 14, cursor: 'pointer', font: 'inherit', color: 'inherit', textAlign: 'left', ...(on ? { borderColor: 'var(--brand)', boxShadow: '0 0 0 1px var(--brand)' } : null) }}
                      onClick={() => set('ageBand')(value)}
                    >
                      <span className={`checkbox ${on ? 'on' : ''}`}>
                        <span className="box" style={{ borderRadius: '50%' }}>{on ? <span className="ic i-check sm" aria-hidden="true"></span> : null}</span>
                      </span>
                      <span className="grow"><strong>{band(value)}</strong><span className="t-sm t-3" style={{ display: 'block' }}>{note}</span></span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {step === 'limit' ? (
            <div className="col" style={{ gap: 20 }}>
              <h1 className="t-h2" ref={heading} tabIndex={-1} style={{ outline: 'none' }}>Money rules</h1>
              <div className="field">
                <label htmlFor="w-limit">Limit per purchase</label>
                <div className="input-group"><input id="w-limit" inputMode="decimal" value={form.limit} onChange={(e) => set('limit')(e.target.value)} /><span className="unit">CCD</span></div>
                <span className="hint">Anything above this is refused at the shop. You can change it later with a signature.</span>
              </div>
              <div className="field">
                <label htmlFor="w-topup">First top-up (optional)</label>
                <div className="input-group"><input id="w-topup" inputMode="decimal" placeholder="0.00" value={form.topUp} onChange={(e) => set('topUp')(e.target.value)} /><span className="unit">CCD</span></div>
                <span className="hint">
                  Sent once from the family jar{family.data?.treasury ? ` (${ccd(family.data.treasury.balanceMicroCcd)} CCD)` : ''} when {agentName} is ready. Leave empty to start at zero.
                </span>
              </div>
              <div className="field">
                <span className="lbl">Weekly allowance</span>
                <span className="hint">Not part of this setup. Once {agentName || 'the agent'} exists you can set a weekly allowance on its page or under Family jar; it is paid from the family jar every Monday.</span>
              </div>
            </div>
          ) : null}

          {step === 'review' ? (
            <div className="col" style={{ gap: 18 }}>
              <h1 className="t-h2" ref={heading} tabIndex={-1} style={{ outline: 'none' }}>Check and sign</h1>
              <p className="t-2">These rules go on a public chain. Only the band, the limit and the status are public, not {child}’s name.</p>
              <AdultProofStrip proof={proof} context="create" />
              <div className="card flat" style={{ padding: '4px 18px' }}>
                <div className="rule">
                  <div><div className="name">Child</div><div className="desc">Private · stays in JellyBean</div></div>
                  <span className="val row" style={{ gap: 8 }}><BeanFace className={`sm av-${avatar}`} />{child} · {agentName}</span>
                  <button type="button" className="btn btn-ghost btn-sm" aria-label="Edit the child and agent name" onClick={() => go('child')} disabled={sending}>Edit</button>
                </div>
                <div className="rule">
                  <div><div className="name">Age band</div><div className="desc">Public</div></div>
                  <span className="val">{band(ageBand)}</span>
                  <button type="button" className="btn btn-ghost btn-sm" aria-label="Edit the age band" onClick={() => go('age')} disabled={sending}>Edit</button>
                </div>
                <div className="rule">
                  <div><div className="name">Limit per purchase</div><div className="desc">Public</div></div>
                  <span className="val">{limitText}</span>
                  <button type="button" className="btn btn-ghost btn-sm" aria-label="Edit the limit per purchase" onClick={() => go('limit')} disabled={sending}>Edit</button>
                </div>
                <div className="rule">
                  <div><div className="name">First top-up</div><div className="desc">From the family jar</div></div>
                  <span className="val">{topUpMicro && topUpMicro !== '0' ? `${ccd(topUpMicro)} CCD` : 'None'}</span>
                  <button type="button" className="btn btn-ghost btn-sm" aria-label="Edit the first top-up" onClick={() => go('limit')} disabled={sending}>Edit</button>
                </div>
                <div className="rule">
                  <div><div className="name">Status</div><div className="desc">Public · you can pause any time</div></div>
                  <span className="pill pill-active"><span className="ic i-check" aria-hidden="true"></span>Active</span>
                  <span></span>
                </div>
              </div>
              <dl className="sig-preview" style={{ margin: 0 }}>
                <dt>You’ll sign</dt><dd>Register agent with its rules and your 18+ proof, then link its wallet</dd>
                <dt>From</dt><dd className="t-mono">{family.data ? shortHash(family.data.parent.address) : '…'}</dd>
                <dt>Network fee</dt><dd>Paid in test CCD by your parent account{topUpMicro && topUpMicro !== '0' ? ', and by the family jar for the top-up' : ''}</dd>
              </dl>
              {signer === 'server' ? (
                <Banner kind="info" icon="i-info"><strong>Demo family.</strong> The server signs with the demo parent’s key. With your own family you approve this in your wallet.</Banner>
              ) : null}
              {signer === 'wallet' ? (
                <Banner kind="info" icon="i-wallet"><strong>{WALLET_WILL_ASK}</strong> It asks once for each transaction, so keep this page open until every step is done.</Banner>
              ) : null}
              {signer === 'none' ? (
                <Banner kind="warn" icon="i-wallet"><strong>Wallet signing is not connected.</strong> Creating an agent needs your signature, so this cannot be sent from here yet.</Banner>
              ) : null}
              {family.error && !family.data ? (
                <Banner kind="warn"><strong>The JellyBean API could not be reached.</strong> {family.error.message}. Signing will not work until it is running.</Banner>
              ) : null}
            </div>
          ) : null}

          {step === 'progress' ? (
            <div className="col" style={{ gap: 20 }}>
              <h1 className="t-h2" ref={heading} tabIndex={-1} style={{ outline: 'none' }}>{lost ? 'This setup could not be found' : failed ? `Setting up ${agentName || 'the agent'} stopped` : job ? `Setting up ${agentName || 'the agent'}` : 'Setting up the agent'}</h1>
              {failed || lost ? null : <p className="t-2" role="status">This takes about a minute on testnet. It carries on if you leave; come back to this page to see it.</p>}
              {job ? (
                <ol className="steps">
                  {job.steps.map((s, k) => (
                    <li key={s.key} className={s.status === 'done' ? 'done' : s.status === 'running' ? 'current' : s.status === 'failed' ? 'failed' : ''}>
                      <span className="dot">
                        {s.status === 'done' ? <span className="ic i-check sm" aria-hidden="true"></span> : s.status === 'failed' ? <span className="ic i-x sm" aria-hidden="true"></span> : k + 1}
                      </span>
                      <div>
                        <div className="t">{s.label}</div>
                        <div className="s">
                          {s.status === 'running' ? 'In progress · waiting for Concordium to confirm' : null}
                          {s.status === 'failed' ? 'Stopped here' : null}
                          {s.status !== 'running' && s.status !== 'failed' && s.explorerUrl ? (
                            <ExplorerLink href={s.explorerUrl}>{s.key === 'account' ? `Account ${shortHash(job.wallet)}` : shortHash(s.transaction)}</ExplorerLink>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : lost ? null : (
                <div className="sk" style={{ height: 150 }} aria-hidden="true"></div>
              )}
              {failed ? (
                <Banner kind="neg">
                  <strong>A step did not go through.</strong>{' '}
                  {/ENOTFOUND|ECONNRE|ETIMEDOUT|EAI_AGAIN|fetch failed|timed? ?out|socket/i.test(job.error ?? '') ? 'A Concordium service could not be reached. That is usually over in a moment.' : PROBLEMS[job.error] ?? 'Concordium did not accept it.'}{' '}
                  Finished steps are kept. Trying again continues from the step that stopped, so nothing is created twice.
                  {job.error && !PROBLEMS[job.error] ? <div className="t-xs" style={{ marginTop: 6, overflowWrap: 'anywhere' }}>What the server reported: {job.error}</div> : null}
                </Banner>
              ) : null}
              {lost ? <Banner kind="neg">It may have been started on a different server, or the link is old. Check your family page before starting again, in case the agent was created.</Banner> : null}
              {pollError && !lost ? <Banner kind="warn"><strong>Progress could not be read just now.</strong> {pollError.message}. Still trying.</Banner> : null}
              {!failed && !lost ? (
                <Banner kind="info" icon="i-info"><strong>If a step fails</strong> we stop there and you can try again from that step. Finished steps are not repeated.</Banner>
              ) : null}
            </div>
          ) : null}

          {step === 'done' && job ? (
            <div className="col" style={{ gap: 18, alignItems: 'center', textAlign: 'center' }}>
              <span className="pill pill-active"><span className="ic i-check" aria-hidden="true"></span>{agentName} is live</span>
              <h1 className="t-h2" ref={heading} tabIndex={-1} style={{ outline: 'none' }}>Meet {agentName}, {child}’s money agent</h1>
              <div className="badge-big" style={{ width: '100%', maxWidth: 360 }}>
                <div className="row" style={{ gap: 10 }}>
                  <BeanFace className={`av-${avatar}`} />
                  <div className="col" style={{ gap: 2, textAlign: 'left' }}>
                    <strong>Agent #{job.tokenId}</strong>
                    <span className="t-xs t-3">{band(ageBand)} · {limitText} limit</span>
                  </div>
                </div>
                {job.badge ? (
                  <>
                    <BadgeQr badge={job.badge} size={160} label={`QR code for ${agentName}’s badge`} />
                    <span className="hash">{job.badge} <CopyButton value={job.badge} label="Copy badge id" /></span>
                  </>
                ) : (
                  <span className="t-sm t-3">The badge id is still being indexed. It will show on {agentName}’s page.</span>
                )}
                <div className="row" style={{ gap: 6 }}><span className="chain chain-ccd"><span className="glyph" aria-hidden="true"></span>Concordium</span></div>
              </div>
              <ul className="col t-sm" style={{ gap: 6, listStyle: 'none', margin: 0, padding: 0 }}>
                {job.steps.filter((s) => s.explorerUrl).map((s) => (
                  <li key={s.key} className="row" style={{ gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                    <span className="t-2">{s.label}</span>
                    <ExplorerLink href={s.explorerUrl}>{s.key === 'account' ? shortHash(job.wallet) : shortHash(s.transaction)}</ExplorerLink>
                  </li>
                ))}
              </ul>
              <p className="t-sm t-2">
                {toppedUp ? `${agentName} starts with its first top-up.` : `${agentName} starts with an empty balance. Top it up from its page.`}
                {job.badge ? <> Anyone can <Link href={`/check?badge=${job.badge}`} style={{ fontWeight: 600 }}>check this badge</Link>.</> : null}
              </p>
            </div>
          ) : null}

          {problem ? (
            <Banner kind="neg">
              {problem}{' '}
              {other ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => follow(other)}>See its progress</button> : null}
            </Banner>
          ) : null}

          <div className="row between" style={{ borderTop: '1px solid var(--border)', paddingTop: 20 }}>
            {i > 0 && i < 4 ? <button type="button" className="btn btn-ghost" onClick={() => go(ORDER[i - 1])} disabled={sending}>Back</button> : null}
            {step === 'progress' && lost ? <button type="button" className="btn btn-ghost" onClick={startOver}>{form.child.trim() ? 'Back to review' : 'Start again'}</button> : null}
            {step === 'progress' && (failed || lost) ? <Link className="btn btn-ghost" href="/parent">Back to family</Link> : <span></span>}
            {i < 3 ? <button type="submit" className="btn btn-primary">{step === 'limit' ? 'Review' : 'Continue'}</button> : null}
            {step === 'review' ? (
              <button type="submit" className="btn btn-primary" disabled={sending || signer === 'none' || noProof}>
                <span className="ic i-wallet" aria-hidden="true"></span>{sending ? 'Sending…' : 'Sign and create'}
              </button>
            ) : null}
            {step === 'progress' && failed ? (
              <button type="button" className="btn btn-primary" onClick={retry} disabled={sending}>{sending ? 'Starting…' : 'Try again'}</button>
            ) : null}
            {step === 'progress' && !failed && !lost ? <button type="button" className="btn btn-primary" disabled>Waiting…</button> : null}
            {step === 'done' && job ? <Link className="btn btn-primary" href={`/parent/agents/${job.tokenId}`}>Go to {agentName}</Link> : null}
          </div>
        </form>

        <aside className="card col hide-narrow" style={{ flex: '1 1 300px', gap: 14, background: 'var(--surface-2)', borderColor: 'transparent', boxShadow: 'none' }}>
          <span className="t-label">What shops will see</span>
          <div className="card col" style={{ gap: 10 }}>
            <div className="row between">
              <span className="badge-chip"><span className="ic i-shield sm" aria-hidden="true"></span>{job?.tokenId ? `Agent #${job.tokenId}` : 'New agent'}</span>
              <span className="pill pill-active"><span className="ic i-check" aria-hidden="true"></span>Active</span>
            </div>
            <div className="row between t-sm"><span className="t-2">Verified adult</span><strong>{job ? (job.verifiedAdult ? 'Yes' : 'Not yet') : proof.state === 'verified' ? 'Yes' : proof.state === 'simulated' ? 'Simulated for testing' : proof.state === 'missing' ? 'Not yet' : '…'}</strong></div>
            <div className="row between t-sm"><span className="t-2">Age band</span><strong>{band(ageBand)}</strong></div>
            <div className="row between t-sm"><span className="t-2">Limit</span><strong>{limitText}</strong></div>
          </div>
          <p className="t-xs t-3">Not shown anywhere public: {child || 'your child'}’s name, bean, balance or activity.</p>
          <p className="t-xs t-3">“Verified adult” comes from your 18+ proof. It is written into the agent’s registration, and shops that require it refuse an agent without one.</p>
        </aside>
      </main>
    </div>
  );
}
