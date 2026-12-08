'use client';
// Taking money out of the family jar and back into the parent's own wallet. The jar's key is held by
// the server, so this is a request to the API, which sends from the jar to the signed-in parent's account.
import { useEffect, useRef, useState } from 'react';
import { ExplorerLink } from '@/components/Bits';
import { postApi, toMicro } from '@/components/treasury/api';
import { ccd, shortHash } from '@/lib/live';

const transactionUrl = (hash) => `https://ccdexplorer.io/testnet/transaction/${hash}`;

const PROBLEMS = {
  jar_too_low: 'The family jar holds less than the network fee, so nothing can be sent.',
  busy: 'A payment from the family jar is already on its way. Try again in a minute.',
  demo_family_cannot_withdraw: 'The demo family’s jar cannot be emptied.',
  invalid_request: 'Enter the amount as a number in CCD, for example 20.',
};

/**
 * @param balanceMicroCcd  what the jar holds now
 * @param onDone           called a few times after sending, so the page can read the new balance
 */
export function WithdrawToWallet({ balanceMicroCcd, onDone }) {
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null); // { kind, text, hash? }
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const send = async (all) => {
    if (busy) return;
    const micro = all ? null : toMicro(amount);
    if (!all && (!micro || micro === '0')) return setNote({ kind: 'neg', text: PROBLEMS.invalid_request });
    setBusy(true);
    setNote({ kind: 'info', text: 'Sending from the family jar…' });
    try {
      const done = await postApi('/treasury/withdraw', all ? { all: true } : { amountMicroCcd: micro });
      setNote({ kind: 'pos', text: `Sent ${ccd(done.amountMicroCcd)} CCD to your wallet. It arrives once the transfer is final, in 10 to 35 seconds.`, hash: done.transaction });
      setAmount('');
      timers.current = [12_000, 25_000, 45_000].map((ms) => setTimeout(() => onDone?.(), ms));
    } catch (err) {
      const max = err.body?.maxMicroCcd;
      const text = err.message === 'amount_too_high' && max ? `The most the jar can send is ${ccd(max)} CCD, because it pays the network fee out of its own balance.` : PROBLEMS[err.message] ?? `It could not be sent (${err.message}). Nothing left the jar.`;
      setNote({ kind: 'neg', text });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="col" style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); void send(false); }} noValidate>
      <div className="field">
        <label htmlFor="withdraw-amount">Amount to take out</label>
        <div className="input-group">
          <input id="withdraw-amount" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => { setAmount(e.target.value); setNote(null); }} disabled={busy} />
          <span className="unit">CCD</span>
        </div>
        <span className="hint">Goes to the account you signed in with. The jar pays the network fee (about 4.5 CCD) out of its own balance. Allowances still due are paid from what stays in the jar.</span>
      </div>
      <div className="row wrap" style={{ gap: 8 }}>
        <button type="submit" className="btn btn-secondary btn-sm" disabled={busy || !amount.trim()}>{busy ? 'Sending…' : 'Send to my wallet'}</button>
        <button type="button" className="btn btn-danger-outline btn-sm" disabled={busy || BigInt(balanceMicroCcd) === 0n} onClick={() => send(true)}>Empty the jar</button>
      </div>
      <div aria-live="polite">
        {note ? (
          <div className={`banner ${note.kind}`} role={note.kind === 'neg' ? 'alert' : 'status'}>
            <span className={`ic ${note.kind === 'pos' ? 'i-check' : note.kind === 'info' ? 'i-wallet' : 'i-alert'}`} aria-hidden="true"></span>
            <div style={{ overflowWrap: 'anywhere' }}>{note.text} {note.hash ? <ExplorerLink href={transactionUrl(note.hash)}>{shortHash(note.hash)}</ExplorerLink> : null}</div>
          </div>
        ) : null}
      </div>
    </form>
  );
}
