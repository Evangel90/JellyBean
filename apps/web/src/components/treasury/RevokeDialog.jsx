'use client';
// Confirmation for revoking an agent. Revoking cannot be undone, so the parent types the agent's
// name before the button works. While it runs, the dialog shows each step with its transaction.
import { useEffect, useRef, useState } from 'react';
import { ExplorerLink } from '@/components/Bits';
import { ccd } from '@/lib/live';
import { errorText, runJob } from './api';

const DOT = { done: 'i-check', skipped: 'i-check', failed: 'i-x' };
const STATE = { pending: 'Waiting', running: 'Waiting for the chain to confirm…', done: 'Done', skipped: 'Nothing to do', failed: 'Did not go through' };

/**
 * @param agent     the parent's view of the agent ({ tokenId, profile, balanceMicroCcd })
 * @param resume    true when the agent is already revoked and only its balance is still to come back
 * @param onClose   called when the dialog is dismissed
 * @param onDone    called once the agent has been revoked (even if returning the balance failed)
 */
export function RevokeDialog({ agent, resume = false, onClose, onDone }) {
  const name = agent.profile.agent;
  const [typed, setTyped] = useState('');
  const [job, setJob] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);
  const input = useRef(null);
  const closeButton = useRef(null);

  const matches = resume || typed.trim().toLowerCase() === name.toLowerCase();
  const finished = job && job.status !== 'pending';

  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    if (finished) closeButton.current?.focus();
  }, [finished]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !running) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, onClose]);

  async function revoke(e) {
    e?.preventDefault();
    if (!matches || running) return;
    setRunning(true);
    setError(null);
    try {
      const done = await runJob(`/agents/${agent.tokenId}/revoke`, (id) => `/agents/${agent.tokenId}/revoke/${id}`, setJob);
      setJob(done);
      onDone?.(done);
    } catch (err) {
      setError(`Revoking did not start or could not be followed: ${errorText(err)}.`);
      onDone?.(null);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="dialog-scrim" style={{ position: 'fixed', inset: 0, zIndex: 60, overflowY: 'auto', padding: 16 }} onClick={(e) => e.target === e.currentTarget && !running && onClose()}>
      <form className="dialog col" style={{ gap: 16, minWidth: 0 }} role="dialog" aria-modal="true" aria-labelledby="revoke-title" onSubmit={revoke}>
        <h2 className="t-h3" id="revoke-title">{resume ? `Return ${name}’s balance` : `Revoke ${name}?`}</h2>

        {job ? (
          <>
            <ol className="steps" aria-live="polite">
              {job.steps.map((step) => (
                <li key={step.key} className={step.status === 'done' || step.status === 'skipped' ? 'done' : step.status === 'failed' ? 'failed' : step.status === 'running' ? 'current' : ''}>
                  <span className="dot">{DOT[step.status] ? <span className={`ic ${DOT[step.status]} sm`} aria-hidden="true"></span> : null}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className="t">{step.label}</div>
                    <div className="s" style={{ overflowWrap: 'anywhere' }}>{step.detail ?? STATE[step.status]}</div>
                    {step.explorerUrl ? <ExplorerLink href={step.explorerUrl}>See the transaction</ExplorerLink> : null}
                  </div>
                </li>
              ))}
            </ol>
            {job.status === 'done' ? (
              <p className="t-sm t-2">
                {resume ? '' : `${name} is revoked and can never pay again. `}
                {job.sweptMicroCcd ? `${ccd(job.sweptMicroCcd)} CCD went back to the treasury.` : ''}
              </p>
            ) : null}
            {job.status === 'failed' ? <p className="t-sm" style={{ color: 'var(--neg)', overflowWrap: 'anywhere' }} role="alert">{job.error}</p> : null}
          </>
        ) : resume ? (
          <p className="t-sm t-2">{name} is already revoked. This sends whatever is left in its account back to the family treasury.</p>
        ) : (
          <>
            <p className="t-sm t-2">
              This is permanent. {name} can never pay again and cannot be switched back on. What is in its account
              {agent.balanceMicroCcd ? ` (${ccd(agent.balanceMicroCcd)} CCD)` : ''} goes back to the family treasury. If you only need a break, pause it instead.
            </p>
            <div className="field">
              <label htmlFor="revoke-name">Type <strong>{name}</strong> to confirm</label>
              <input id="revoke-name" ref={input} className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" spellCheck={false} disabled={running} style={{ width: '100%', minWidth: 0 }} />
            </div>
          </>
        )}

        {error ? <p className="t-sm" style={{ color: 'var(--neg)', overflowWrap: 'anywhere' }} role="alert">{error}</p> : null}

        <div className="row wrap" style={{ gap: 8, justifyContent: 'flex-end' }}>
          {finished || (error && job) ? (
            <button type="button" ref={closeButton} className="btn btn-primary btn-sm" onClick={onClose}>Close</button>
          ) : (
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={running}>Cancel</button>
              <button type="submit" className="btn btn-danger btn-sm" disabled={!matches || running}>
                {running ? 'Working…' : resume ? 'Return the balance' : `Revoke ${name} for good`}
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
