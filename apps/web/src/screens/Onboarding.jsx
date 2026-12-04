'use client';
// The 18+ proof: where it stands on chain, what each step does, and the actions that exist in this build.
// A family signed in with its own wallet makes the real proof here: the API writes the request, the
// wallet answers it, the API has it checked. The demo family has no wallet (the server holds its key);
// there a development build can record a simulated proof, and this page never presents that as a real one.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BeanFace } from '@/components/BeanFace';
import { Banner, ExplorerLink } from '@/components/Bits';
import { ParentShell } from '@/components/ParentShell';
import { WALLET_WILL_ASK, signerOf, useFamily, walletOutcome } from '@/lib/familyme';
import { postApi, shortHash, useApi } from '@/lib/live';
import { requestProof, walletText } from '@/lib/wallet';

// Why an agent's recorded proof does not count, in the parent's words.
const PROBLEM = {
  not_set: 'No proof',
  simulated: 'Simulated, not accepted',
  chain_unreachable: 'Could not check',
};
const problemLabel = (problem) => PROBLEM[problem] ?? 'Proof not valid';

/** Starts a slow action (the API answers with a ticket) and waits for its result. */
async function runJob(path, alive, body = {}) {
  const ticket = await postApi(path, body);
  for (let i = 0; i < 120; i++) {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    if (!alive()) return null;
    const res = await fetch(`/api/proof/jobs/${ticket.id}`);
    const job = await res.json().catch(() => null);
    if (!res.ok) throw new Error(job?.error ?? `HTTP ${res.status}`);
    if (job.status === 'pending') continue;
    if (job.httpStatus >= 400) throw new Error(job.result?.error ?? `HTTP ${job.httpStatus}`);
    return job.result;
  }
  throw new Error('This is taking longer than expected. Reload the page to see where it stands.');
}

const ERRORS = {
  already_in_progress: 'This is already running. Give it a minute.',
  no_attestation: 'There is no proof on chain to add yet.',
  chain_unreachable: 'The chain could not be read. Try again in a moment.',
  sign_in_your_wallet: 'This needs your own wallet to sign. Sign in with your wallet to do it.',
  verifier_service_unavailable: 'The service that checks proofs is not running on this server right now, so a proof cannot be made. Nothing was sent. Try again later.',
  verifier_key_not_held: 'This server cannot record proofs: its verifier key is not set up. Nothing was recorded.',
  too_many_requests_in_progress: 'Too many proofs are being made right now. Try again in a few minutes.',
  request_expired: 'The proof request expired before your wallet answered (it is good for 10 minutes). Start again.',
  invalid_presentation: 'The wallet’s answer could not be read. Nothing was recorded. Try again.',
  proof_not_accepted: 'The proof could not be checked. Nothing was recorded. Try again.',
  proof_failed: 'The proof did not pass the check. Nothing was recorded.',
  proof_is_for_another_account: 'The proof was valid, but it was made from a different account from the one you signed in with. Nothing was recorded. Pick this account in your wallet and try again.',
  simulated_proofs_not_accepted: 'A simulated proof already exists, but this deployment does not accept simulated proofs.',
};

function AgentPill({ agent }) {
  if (agent.revoked) return <span className="pill pill-revoked"><span className="ic i-x" aria-hidden="true"></span>Revoked</span>;
  if (agent.valid && agent.simulated) return <span className="pill pill-paused"><span className="ic i-alert" aria-hidden="true"></span>Simulated proof</span>;
  if (agent.valid) return <span className="pill pill-verified"><span className="ic i-shield" aria-hidden="true"></span>Verified adult</span>;
  return <span className="pill pill-unverified"><span className="ic i-x" aria-hidden="true"></span>{problemLabel(agent.problem)}</span>;
}

export default function Onboarding() {
  const { data, error, loading, reload } = useApi('/proof/status');
  const me = useFamily();
  const [busy, setBusy] = useState(null); // 'attest' | 'apply' | 'prove'
  const [proving, setProving] = useState(null); // 'request' | 'wallet' | 'check'
  const [note, setNote] = useState(null); // { kind, text }
  const [walletInfo, setWalletInfo] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = async (kind, path, done) => {
    setBusy(kind);
    setNote(null);
    try {
      const result = await runJob(path, () => mounted.current);
      if (!mounted.current || !result) return;
      setNote({ kind: 'pos', text: done(result) });
    } catch (err) {
      const declined = walletOutcome(err.message);
      if (mounted.current) setNote({ kind: 'neg', text: ERRORS[err.message] ?? (declined ? `This did not go through: ${declined}.` : err.message) });
    } finally {
      if (mounted.current) {
        setBusy(null);
        reload();
      }
    }
  };

  // The real proof, for a family that signed in with its wallet.
  const prove = async () => {
    const account = me.family?.parent?.address;
    if (busy || !account) return;
    setBusy('prove');
    setNote(null);
    try {
      // 1. The API has the verifier service write the request (it is anchored on chain, which takes a moment).
      setProving('request');
      const request = await postApi('/proof/request', { connectionId: account });
      // 2. The wallet shows "prove you are over 18" and makes the zero-knowledge proof.
      setProving('wallet');
      const presentation = await requestProof(request.verificationRequest, account);
      // 3. The API has it checked, makes sure it names this account, and records it.
      setProving('check');
      const result = await runJob('/proof/verify', () => mounted.current, { id: request.id, presentation });
      if (mounted.current && result) setNote({ kind: 'pos', text: 'Your proof was checked and recorded on chain. Add it to your children’s agents below.' });
    } catch (err) {
      const text = err?.name === 'WalletError' ? walletText(err) : ERRORS[err.message] ?? err.message;
      if (mounted.current) setNote({ kind: err?.code === 'rejected' ? 'warn' : 'neg', text });
    } finally {
      if (mounted.current) {
        setBusy(null);
        setProving(null);
        reload();
      }
    }
  };

  const simulate = () =>
    run('attest', '/proof/dev-attest', (r) =>
      r.created ? 'A simulated proof was written to the chain. It is marked “dev-simulated” there. No 18+ proof was made.' : 'A proof is already recorded for your account. Nothing new was written.',
    );
  const apply = () =>
    run('apply', '/proof/apply', (r) => {
      const added = r.applied?.length ?? 0;
      const failed = r.failed?.length ?? 0;
      if (!added && !failed) return 'Every agent already points to the proof. Nothing was changed.';
      return `Added to ${added} agent${added === 1 ? '' : 's'}${failed ? `. ${failed} could not be updated; try again.` : '.'}`;
    });

  const agents = data?.agents ?? [];
  const live = agents.filter((a) => !a.revoked);
  const covered = live.filter((a) => a.valid).length;
  const attested = Boolean(data?.attested);
  const simulated = Boolean(data?.simulated);
  const needsApply = data?.needsApply ?? [];
  // 'server' (demo: the server signs), 'wallet' (the parent's own wallet), or 'none'.
  const signer = me.wallet ? 'wallet' : signerOf(data);
  const allCovered = attested && live.length > 0 && needsApply.length === 0;

  // Step states: done, current, or waiting.
  // A simulated record never ticks the proof steps: no proof was made and none was checked.
  const real = attested && !simulated;
  const step1 = real ? 'done' : 'current';
  const step3 = !attested ? '' : allCovered ? 'done' : 'current';

  return (
    <ParentShell current="proof" title="Prove 18+" back="/parent" crumbs={[{ label: 'Family', href: '/parent' }, { label: 'Prove you are over 18' }]}>
      <div className="col" style={{ gap: 8, maxWidth: 720 }}>
        <h1 className="t-h2">Prove you’re over 18, without sharing your birthdate</h1>
        <p className="t-2">
          Every agent needs a verified adult behind it. Your Concordium wallet can prove that you are over 18 without
          telling us, or any shop, when you were born.
        </p>
      </div>

      <div aria-live="polite" className="col" style={{ gap: 12 }}>
        {loading && !data ? <Banner kind="info" icon="i-shield">Reading your proof from the chain…</Banner> : null}
        {error && !data ? <Banner kind="neg">The proof status could not be read: {error.message}.</Banner> : null}
        {data && data.unreadable ? <Banner kind="neg">The chain could not be read just now, so what you see below may be out of date.</Banner> : null}
        {data && !attested && !data.unreadable ? (
          <Banner kind="warn">
            <strong>No proof is recorded for your account.</strong> A shop that requires a verified adult will refuse your
            agents with the reason “no verified adult”.
            {data.simulatedNotAccepted ? ' A simulated proof exists on chain, but simulated proofs are not accepted here.' : ''}
          </Banner>
        ) : null}
        {attested && simulated ? (
          <Banner kind="warn">
            <strong>Simulated proof, for testing on testnet.</strong> No 18+ proof was made. The record on chain is marked
            “dev-simulated”, and only shops that choose to accept simulated proofs will treat it as a verified adult.
          </Banner>
        ) : null}
        {attested && !simulated ? (
          <Banner kind="pos" icon="i-shield">
            <strong>You are recorded as a verified adult.</strong>{' '}
            {allCovered ? 'Every active agent points to the proof.' : 'Add the proof to your children’s agents to finish.'}
          </Banner>
        ) : null}
        {note ? <Banner kind={note.kind} icon={note.kind === 'pos' ? 'i-check' : 'i-alert'}>{note.text}</Banner> : null}
      </div>

      <div className="split">
        <section className="card col" style={{ gap: 20 }}>
          <h2 className="t-h4">The steps</h2>
          <ol className="steps">
            <li className={step1}>
              <span className="dot" aria-hidden="true">{step1 === 'done' ? <span className="ic i-check sm"></span> : 1}</span>
              <div className="col" style={{ gap: 8 }}>
                <div className="t">Prove “over 18” in your Concordium wallet</div>
                <div className="s" style={{ fontSize: 'var(--fs-sm)' }}>
                  We ask your wallet one question about the account that owns your agents: is its holder over 18? The wallet
                  answers with a zero-knowledge proof made from the identity behind that account. It reveals nothing else.
                </div>
                {attested && simulated ? <div className="t-sm" style={{ color: 'var(--warn)', fontWeight: 650 }}>Not done. A simulated proof was recorded instead.</div> : null}
                {(!attested || simulated) && signer === 'wallet' ? (
                  <div className="col" style={{ gap: 8, alignItems: 'flex-start' }}>
                    <button type="button" className="btn btn-primary" disabled={Boolean(busy) || !me.family?.parent?.address} onClick={prove}>
                      <span className="ic i-shield" aria-hidden="true"></span>
                      {proving === 'request' ? 'Writing the request… about half a minute'
                        : proving === 'wallet' ? 'Answer the question in your wallet…'
                        : proving === 'check' ? 'Checking your proof… about a minute'
                        : 'Prove with my wallet'}
                    </button>
                    <span className="t-xs t-3">{WALLET_WILL_ASK} It shows the question (“over 18?”) and nothing else leaves the wallet. Making the proof costs you nothing.</span>
                  </div>
                ) : null}
                {(!attested || simulated) && signer !== 'wallet' ? (
                  <div className="col" style={{ gap: 8, alignItems: 'flex-start' }}>
                    <button type="button" className="btn btn-primary" aria-expanded={walletInfo} onClick={() => setWalletInfo((v) => !v)}>
                      <span className="ic i-shield" aria-hidden="true"></span>Prove with a wallet
                    </button>
                    {walletInfo ? (
                      <div className="well t-sm" role="status">
                        <strong>The demo family has no wallet to prove with.</strong> Its parent account is held by this server.
                        A real proof is made from your own account: <a href="/sign-out">sign out</a>, connect your Concordium
                        wallet, and this step becomes “Prove with my wallet”.
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </li>
            <li className={real ? 'done' : ''}>
              <span className="dot" aria-hidden="true">{real ? <span className="ic i-check sm"></span> : 2}</span>
              <div className="col" style={{ gap: 6 }}>
                <div className="t">Our verifier records it on chain</div>
                <div className="s" style={{ fontSize: 'var(--fs-sm)' }}>
                  After checking the proof, our verifier account writes one record that names your account. It holds no
                  birthdate and no name.
                </div>
                {attested && simulated ? <div className="t-sm" style={{ color: 'var(--warn)', fontWeight: 650 }}>No proof was checked. The record below is the simulated one.</div> : null}
                {data?.attestation ? (
                  <div className="row wrap t-sm" style={{ gap: 12 }}>
                    <ExplorerLink href={data.attestation.explorerUrl}>{simulated ? 'Simulated record' : 'Record'} {shortHash(data.attestation.transaction)}</ExplorerLink>
                    {data.attestation.proofUrl ? <ExplorerLink href={data.attestation.proofUrl}>Proof audit {shortHash(data.attestation.proofTransaction)}</ExplorerLink> : null}
                  </div>
                ) : null}
              </div>
            </li>
            <li className={step3}>
              <span className="dot" aria-hidden="true">{step3 === 'done' ? <span className="ic i-check sm"></span> : 3}</span>
              <div className="col" style={{ gap: 8 }}>
                <div className="t">Add it to each child’s agent</div>
                <div className="s" style={{ fontSize: 'var(--fs-sm)' }}>
                  Each agent’s record in the Agent Registry gets a pointer to that record. One transaction per agent, signed by your account.
                  {attested && live.length ? ` ${covered} of ${live.length} active agent${live.length === 1 ? '' : 's'} done.` : ''}
                </div>
                {attested && needsApply.length ? (
                  signer !== 'none' ? (
                    <div className="col" style={{ gap: 8, alignItems: 'flex-start' }}>
                      <button type="button" className="btn btn-primary" disabled={Boolean(busy)} onClick={apply}>
                        {busy === 'apply' ? 'Adding… about half a minute per agent' : 'Add it to my children’s agents'}
                      </button>
                      {signer === 'wallet' ? <span className="t-xs t-3">{WALLET_WILL_ASK} Once for each agent.</span> : null}
                    </div>
                  ) : (
                    <div className="t-sm t-2">This needs your own wallet to sign. Sign in with your wallet to do it.</div>
                  )
                ) : null}
              </div>
            </li>
            <li className={allCovered && real ? 'done' : ''}>
              <span className="dot" aria-hidden="true">{allCovered && real ? <span className="ic i-check sm"></span> : 4}</span>
              <div>
                <div className="t">Shops check it before they sell</div>
                <div className="s" style={{ fontSize: 'var(--fs-sm)' }}>
                  A shop that requires a verified adult follows the pointer and checks two things on chain: a verifier it
                  trusts wrote the record, and the record names the agent’s owner. A value you typed in yourself would fail both.
                </div>
              </div>
            </li>
          </ol>

          {/* Demo family only: a real family proves with its wallet. */}
          {data?.devSigner && signer === 'server' && data.simulatedProofAvailable !== false && !attested && !data.unreadable && !data.simulatedNotAccepted ? (
            <div className="col" style={{ gap: 10, border: '2px dashed var(--border-strong)', borderRadius: 'var(--r-md)', padding: 'var(--s-4)', alignItems: 'flex-start' }}>
              <span className="pill pill-paused"><span className="ic i-alert" aria-hidden="true"></span>Testing only</span>
              <p className="t-sm t-2" style={{ margin: 0 }}>
                This development build can write the record <strong>without any proof</strong>, so the rest of the steps can be
                tried on testnet. The record is marked “dev-simulated” on chain for anyone to see. It does not show that you are over 18.
              </p>
              <button type="button" className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={simulate}>
                {busy === 'attest' ? 'Writing to the chain… about half a minute' : 'Testing only: record a simulated proof'}
              </button>
            </div>
          ) : null}

          <div className="g2">
            <div className="well col" style={{ gap: 6 }}>
              <span className="row" style={{ gap: 8 }}><span className="ic i-check" aria-hidden="true" style={{ color: 'var(--pos)' }}></span><strong className="t-sm">Shared</strong></span>
              <span className="t-sm t-2">One fact: the holder of your account is over 18. It is public, next to your account address.</span>
            </div>
            <div className="well col" style={{ gap: 6 }}>
              <span className="row" style={{ gap: 8 }}><span className="ic i-x" aria-hidden="true" style={{ color: 'var(--text-3)' }}></span><strong className="t-sm">Not shared</strong></span>
              <span className="t-sm t-2">Your birthdate, name, ID number and country.</span>
            </div>
          </div>
        </section>

        <aside className="col aside-grid" style={{ gap: 20 }}>
          <section className="card col" style={{ gap: 14 }} aria-live="polite">
            <h2 className="t-label">Where your agents stand</h2>
            {loading && !data ? <span className="t-sm t-2" role="status">Reading the agent records…</span> : null}
            {data && !agents.length ? <span className="t-sm t-2">You have no agents yet.</span> : null}
            {agents.map((agent) => (
              <div key={agent.tokenId} className="row wrap" style={{ gap: 12 }}>
                <BeanFace className={`av-${agent.profile.avatar}`} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="t-sm" style={{ fontWeight: 650 }}>{agent.profile.agent}</div>
                  <div className="t-xs t-3">{agent.profile.child}’s agent · #{agent.tokenId}</div>
                </div>
                <AgentPill agent={agent} />
              </div>
            ))}
            {data ? (
              <div className="col t-sm" style={{ gap: 8, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                <div className="row between wrap">
                  <span className="t-2">Your account</span>
                  <ExplorerLink href={data.parent.url}>{shortHash(data.parent.address)}</ExplorerLink>
                </div>
                <div className="row between wrap">
                  <span className="t-2">Our verifier account</span>
                  <ExplorerLink href={data.verifier.url}>{shortHash(data.verifier.address)}</ExplorerLink>
                </div>
              </div>
            ) : null}
          </section>
          <section className="card col" style={{ gap: 10 }}>
            <h2 className="t-label">What works without it</h2>
            <p className="t-sm t-2">
              Age bands, spending limits, pausing and the on-chain record of every payment and refusal work without the
              proof. A shop decides for itself whether to require a verified adult.
            </p>
            <div className="row wrap">
              <Link className="btn btn-secondary btn-sm" href="/check">See what shops see</Link>
              <Link className="btn btn-ghost btn-sm" href="/parent">Back to family</Link>
            </div>
          </section>
        </aside>
      </div>
    </ParentShell>
  );
}
