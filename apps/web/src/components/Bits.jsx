'use client';
// Small shared pieces from the design system.
import { useState } from 'react';

export const STATUS = {
  active: { cls: 'pill-active', icon: 'i-check', label: 'Active' },
  paused: { cls: 'pill-paused', icon: 'i-pause', label: 'Paused' },
  revoked: { cls: 'pill-revoked', icon: 'i-x', label: 'Revoked' },
};

export function StatusPill({ status, style }) {
  const s = STATUS[status] ?? STATUS.active;
  return (
    <span className={`pill ${s.cls}`} style={style}>
      <span className={`ic ${s.icon}`} aria-hidden="true"></span>
      {s.label}
    </span>
  );
}

export function Amount({ value, className = '', cur = 'CCD' }) {
  return (
    <span className={`amt ${className}`}>
      {value}
      <span className="cur">{cur}</span>
    </span>
  );
}

/** Link out to the block explorer. */
/** A link to the block explorer. A transaction simulated in a demo sandbox links to /simulated instead, and says so. */
export function ExplorerLink({ href, children }) {
  if (typeof href === 'string' && href.startsWith('/simulated')) {
    return (
      <a className="xlink" href={href} title="Simulated in your demo sandbox: nothing was sent">
        {children} <span className="pill" style={{ fontSize: 11, padding: '1px 7px', marginLeft: 2 }}>simulated</span>
      </a>
    );
  }
  return (
    <a className="xlink" href={href} target="_blank" rel="noreferrer">
      {children} <span className="ic i-external" aria-hidden="true"></span>
    </a>
  );
}

export function CopyButton({ value, label }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 1500);
    } catch {
      // Clipboard can be blocked; the value is still visible to select.
    }
  };
  return (
    <button type="button" className="copy" aria-label={done ? 'Copied' : label} onClick={copy}>
      <span className={`ic ${done ? 'i-check' : 'i-copy'} sm`} aria-hidden="true"></span>
    </button>
  );
}

/** One timeline row, as designed. `row` comes from toRow() in lib/live. */
export function TimelineRow({ row, showWho = false }) {
  return (
    <div className="tl-row">
      <span className={`tl-ico ${row.ico}`}>
        <span className={`ic ${row.icon}`} aria-hidden="true"></span>
      </span>
      <span className="tl-what">
        {row.what} {row.reason ? <span className="tl-reason">{row.reason}</span> : null}
      </span>
      <span className="tl-meta">{showWho ? row.metaWho : row.meta}</span>
      <span className="tl-right">
        {row.hasAmt ? <Amount value={row.amt} className={row.amtCls} cur={row.cur} /> : null}
        <ExplorerLink href={row.txUrl}>{row.tx}</ExplorerLink>
      </span>
    </div>
  );
}

export function Banner({ kind = 'warn', icon = 'i-alert', children }) {
  return (
    <div className={`banner ${kind}`} role={kind === 'neg' ? 'alert' : 'status'}>
      <span className={`ic ${icon}`} aria-hidden="true"></span>
      <div>{children}</div>
    </div>
  );
}
