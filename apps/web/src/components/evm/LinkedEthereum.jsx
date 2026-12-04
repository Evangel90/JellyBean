'use client';
// The Ethereum row of an agent's "Linked wallets" card.
// Shows the address the chain records for this agent, or a button that links one. Linking makes an
// Ethereum key for the agent and has the parent record it on Concordium (two transactions, about a
// minute on testnet). The agent's Concordium wallet is not changed.
//
//   <LinkedEthereum tokenId={agent.tokenId} disabled={locked} />
//
// It renders the whole row (chain label on the left), so it replaces the placeholder Ethereum row.
import { useEffect, useRef, useState } from 'react';
import { CopyButton, ExplorerLink } from '@/components/Bits';
import { postApi, shortHash, useApi } from '@/lib/live';

const STEPS = {
  checking: 'Reading the agent’s record from Concordium…',
  binding_key: 'Step 1 of 2: recording the Ethereum key against your account…',
  linking_agent: 'Step 2 of 2: linking the key to this agent…',
  confirming: 'Checking the link on Concordium…',
  done: 'Checking the link on Concordium…',
};

// Error codes from the API -> words a parent can act on. Anything else is shown as it came.
const ERRORS = {
  parent_key_not_held_here: 'Linking needs your wallet, which is not connected.',
  not_your_agent: 'Only the owner of this agent can link a wallet to it.',
  agent_revoked: 'This agent has been revoked, so nothing can be linked to it.',
  not_found: 'This agent is not in the registry.',
  unknown_link: 'The link was started but its progress was lost. Check again in a minute.',
};
const say = (message) => ERRORS[message] ?? message ?? 'Something went wrong. Nothing was changed.';

const POLL_MS = 3000;

export default function LinkedEthereum({ tokenId, disabled = false }) {
  const { data, error, loading, reload } = useApi(tokenId ? `/agents/${tokenId}/evm` : null);
  // The link in progress: { id, step }.
  const [job, setJob] = useState(null);
  const [problem, setProblem] = useState(null);
  const [fresh, setFresh] = useState(null);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  // A link started before this page was opened is picked up again.
  useEffect(() => {
    if (data?.linking && !job) setJob(data.linking);
  }, [data, job]);

  useEffect(() => {
    if (!job?.id) return undefined;
    let misses = 0;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/agents/${tokenId}/evm/link/${job.id}`);
        const body = await res.json().catch(() => null);
        if (!live.current) return;
        if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
        misses = 0;
        if (body.status === 'pending') return void setJob((j) => (j && j.step !== body.step ? { ...j, step: body.step } : j));
        clearInterval(timer);
        setJob(null);
        if (body.status === 'failed') setProblem(say(body.error));
        else setFresh(body.result);
        reload();
      } catch (err) {
        if (!live.current) return;
        // One dropped request is not a failed link; a ticket the server no longer knows is.
        misses += 1;
        if (err.message === 'unknown_link' || misses >= 5) {
          clearInterval(timer);
          setJob(null);
          setProblem(err.message === 'unknown_link' ? say('unknown_link') : 'Lost contact while linking. Check again in a minute before trying again.');
          reload();
        }
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [job?.id, tokenId, reload]);

  const start = async () => {
    setProblem(null);
    setJob({ id: null, step: 'checking' });
    try {
      const res = await postApi(`/agents/${tokenId}/evm/link`, {});
      if (live.current) setJob({ id: res.id, step: res.step ?? 'checking' });
    } catch (err) {
      if (live.current) {
        setJob(null);
        setProblem(say(err.message));
      }
    }
  };

  const address = data?.address ?? fresh?.address ?? null;
  const explorerUrl = data?.explorerUrl ?? fresh?.explorerUrl ?? null;
  const proofUrl = data?.concordiumExplorerUrl ?? fresh?.concordiumExplorerUrl ?? null;
  const busy = Boolean(job);

  let right;
  if (address) {
    right = (
      <span className="row" style={{ gap: 6, minWidth: 0 }}>
        <ExplorerLink href={explorerUrl}><span title={address}>{shortHash(address)}</span></ExplorerLink>
        <CopyButton value={address} label="Copy the Ethereum address" />
      </span>
    );
  } else if (loading && !data) {
    right = <span className="t-xs t-3" role="status">Checking…</span>;
  } else if (error && !data) {
    right = <button type="button" className="btn btn-ghost btn-sm" onClick={reload}>Try again</button>;
  } else if (data?.canLink) {
    right = (
      <button type="button" className="btn btn-secondary btn-sm" disabled={disabled || busy} onClick={start}>
        {busy ? 'Linking…' : 'Link an Ethereum wallet'}
      </button>
    );
  } else {
    right = <span className="t-xs t-3">Not linked</span>;
  }

  return (
    <div className="col" style={{ gap: 8 }} data-evm-link={address ? 'linked' : busy ? 'linking' : 'none'}>
      <div className="row between" style={{ gap: 10, flexWrap: 'wrap' }}>
        <span className="chain chain-eth"><span className="glyph" aria-hidden="true"></span>Ethereum</span>
        {right}
      </div>
      {busy ? (
        <span className="t-xs t-3" role="status">
          {STEPS[job.step] ?? STEPS.checking} Two Concordium transactions, about a minute on testnet.
        </span>
      ) : null}
      {problem ? (
        <span className="t-xs" role="alert" style={{ color: 'var(--neg)', overflowWrap: 'anywhere' }}>{problem}</span>
      ) : null}
      {!address && error && !data ? (
        <span className="t-xs t-3" role="alert">Could not read the Ethereum link from Concordium.</span>
      ) : null}
      {address ? (
        <span className="t-xs t-3">
          On Ethereum Sepolia. The link is recorded on Concordium{proofUrl ? <>: <ExplorerLink href={proofUrl}>see the record</ExplorerLink></> : '.'}
          {data?.pay?.usdc != null ? <> It holds {data.pay.usdc} test USDC to pay shops there, under the same rules.</> : null}
        </span>
      ) : null}
      {!address && !busy && data && !data.canLink && !error ? (
        <span className="t-xs t-3">Linking needs the owner’s wallet and an active agent.</span>
      ) : null}
    </div>
  );
}
