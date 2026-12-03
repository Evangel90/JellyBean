'use client';
// The parent's control over a child's PIN: see whether one is set, set or change it, or remove it.
// The PIN is what a child types at "Who's here?" to open their own jar on a shared device.
import { useState } from 'react';
import { useApi } from '@/lib/live';

const WHY = {
  pin_must_be_four_digits: 'A PIN is exactly four numbers.',
  not_your_agent: 'This agent is not yours, so its PIN cannot be set here.',
  child_mode: 'This device is in child mode. Leave child mode first.',
};

export default function ChildPin({ tokenId, child = 'your child', disabled = false }) {
  const status = useApi(`/agents/${tokenId}/pin`);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null); // { kind: 'ok' | 'bad', text }
  const isSet = Boolean(status.data?.set);

  const send = async (method) => {
    if (busy) return;
    setBusy(true);
    setNote(null);
    try {
      const res = await fetch(`/api/agents/${encodeURIComponent(tokenId)}/pin`, {
        method,
        headers: method === 'PUT' ? { 'content-type': 'application/json' } : undefined,
        body: method === 'PUT' ? JSON.stringify({ pin }) : undefined,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
      setNote({ kind: 'ok', text: method === 'DELETE' ? `PIN removed. Anyone using this device can open ${child}’s jar.` : `${isSet ? 'PIN changed' : 'PIN set'}. ${child} types ${pin} to open their jar.` });
      setPin('');
      status.reload();
    } catch (err) {
      setNote({ kind: 'bad', text: WHY[err.message] ?? `That did not work: ${err.message}` });
    } finally {
      setBusy(false);
    }
  };

  const save = (event) => {
    event.preventDefault();
    if (!/^\d{4}$/.test(pin)) return setNote({ kind: 'bad', text: WHY.pin_must_be_four_digits });
    return send('PUT');
  };

  return (
    <section className="card col" style={{ gap: 12 }} aria-label={`${child}’s PIN`}>
      <div className="row between">
        <h2 className="t-label">{child}’s PIN</h2>
        {status.data ? (
          <span className={`pill ${isSet ? 'pill-active' : 'pill-unverified'}`}><span className={`ic ${isSet ? 'i-lock' : 'i-info'}`} aria-hidden="true"></span>{isSet ? 'Set' : 'Not set'}</span>
        ) : null}
      </div>
      <p className="t-sm t-2" style={{ margin: 0 }}>
        {status.error && !status.data
          ? 'The PIN could not be read just now.'
          : isSet
            ? `${child} types this PIN at “Who’s here?” to open their own jar. It was set on ${new Date(status.data.setAt).toLocaleDateString()}. You can change it any time; the old one stops working at their next sign-in.`
            : `Without a PIN, anyone using the child pages on this device can open ${child}’s jar and spend from it.`}
      </p>
      <form className="row wrap" style={{ gap: 8, alignItems: 'flex-end' }} onSubmit={save}>
        <div className="field" style={{ flex: '0 1 150px', minWidth: 110 }}>
          <label htmlFor={`pin-${tokenId}`}>{isSet ? 'New PIN' : 'PIN'}</label>
          <input
            id={`pin-${tokenId}`}
            className="input"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            placeholder="4 numbers"
            value={pin}
            disabled={disabled || busy}
            onChange={(event) => { setPin(event.target.value.replace(/\D/g, '').slice(0, 4)); setNote(null); }}
            style={{ letterSpacing: '.3em', fontVariantNumeric: 'tabular-nums' }}
          />
        </div>
        <button type="submit" className="btn btn-primary btn-sm" disabled={disabled || busy || pin.length !== 4}>{busy ? 'Saving…' : isSet ? 'Change PIN' : 'Set PIN'}</button>
        {isSet ? <button type="button" className="btn btn-ghost btn-sm" disabled={disabled || busy} onClick={() => send('DELETE')}>Remove PIN</button> : null}
      </form>
      {note ? <p className="t-sm" role={note.kind === 'bad' ? 'alert' : 'status'} style={{ margin: 0, color: note.kind === 'bad' ? 'var(--neg)' : 'var(--pos)' }}>{note.text}</p> : null}
    </section>
  );
}
