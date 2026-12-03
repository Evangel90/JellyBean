'use client';
// Adding money to the family jar from the parent's own wallet: an ordinary CCD transfer, which the
// wallet shows and the parent approves. Only for a family that signed in with a wallet.
import { useEffect, useRef, useState } from 'react';
import { ExplorerLink } from '@/components/Bits';
import { toMicro } from '@/components/treasury/api';
import { ccd, shortHash } from '@/lib/live';
import { sendTransfer, walletText } from '@/lib/wallet';

const transactionUrl = (hash) => `https://ccdexplorer.io/testnet/transaction/${hash}`;

/**
 * @param from      the parent's account address (the wallet must be on it)
 * @param jar       the family jar's address
 * @param onFunded  called a few times after sending, so the page can read the new balance
 */
export function FundFromWallet({ from, jar, onFunded }) {
  const [amount, setAmount] = useState('20');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null); // { kind, text, hash? }
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const send = async (event) => {
    event.preventDefault();
    if (busy) return;
    const micro = toMicro(amount);
    if (!micro || micro === '0') return setNote({ kind: 'neg', text: 'Enter the amount as a number in CCD, for example 20.' });
    setBusy(true);
    setNote({ kind: 'info', text: 'Approve the transfer in your wallet.' });
    try {
      const hash = await sendTransfer(from, jar, micro);
      setNote({ kind: 'pos', text: `Sent ${ccd(micro)} CCD to the family jar. The balance here updates once the transfer is final, in 10 to 35 seconds.`, hash });
      // The chain needs a moment; look a few times rather than make the parent press a button.
      timers.current = [12_000, 25_000, 45_000].map((ms) => setTimeout(() => onFunded?.(), ms));
    } catch (err) {
      setNote({ kind: err?.code === 'rejected' ? 'warn' : 'neg', text: walletText(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="col" style={{ gap: 10 }} onSubmit={send} noValidate>
      <div className="field">
        <label htmlFor="fund-amount">Amount to add</label>
        <div className="input-group">
          <input id="fund-amount" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => { setAmount(e.target.value); setNote(null); }} disabled={busy} aria-describedby="fund-hint" />
          <span className="unit">CCD</span>
        </div>
        <span className="hint" id="fund-hint">An ordinary testnet transfer costs about 4.5 CCD in fees. Your wallet pays that on top of the amount.</span>
      </div>
      <button type="submit" className="btn btn-primary btn-sm" disabled={busy} style={{ alignSelf: 'flex-start' }}>
        <span className="ic i-wallet sm" aria-hidden="true"></span>{busy ? 'Waiting for your wallet…' : 'Send from my wallet'}
      </button>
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
