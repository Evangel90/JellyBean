'use client';
// Parent timeline: every payment and refusal for the family's agents, read from chain through the API.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Amount, Banner, ExplorerLink } from '@/components/Bits';
import { ParentShell } from '@/components/ParentShell';
import { toRow, useApi } from '@/lib/live';

const TYPES = [
  ['all', 'All'],
  ['purchase', 'Purchases'],
  ['reward', 'Rewards'],
  ['allowance', 'Allowance'],
  ['goal', 'Goals'],
  ['refused', 'Refused'],
];

// Text that a spreadsheet would run as a formula gets a leading apostrophe; numbers are left alone.
const csvCell = (value) => {
  const text = String(value ?? '');
  const safe = /^[=+\-@]/.test(text) && Number.isNaN(Number(text)) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** Saves the rows on screen as a CSV file. Everything in it is already public on chain. */
function downloadCsv(rows) {
  const head = ['When (UTC)', 'Child and agent', 'What', 'Where', 'Amount (CCD)', 'Outcome', 'Rule checked', 'Transaction'];
  // Plain numbers and ISO times so a spreadsheet can sort and add them up.
  // USDC paid on another chain is not CCD, so it is left out of this column and named under "Where".
  const amount = (r) => (r.hasAmt && r.cur !== 'USDC' ? r.amt.replace('−', '-').replace(/,/g, '') : '');
  const lines = rows.map((r) => [r.iso, r.who, r.what, r.where, amount(r), r.isRefused ? `Refused: ${r.reason.replace('— ', '')}` : 'Confirmed', r.rule, r.txUrl].map(csvCell).join(','));
  // The leading mark tells spreadsheet programs the file is UTF-8.
  const url = URL.createObjectURL(new Blob(['\uFEFF', [head.map(csvCell).join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: `jellybean-timeline-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Detail({ row, className = '', style }) {
  return (
    <div className={`col ${className}`} style={{ gap: 16, ...style }}>
      <div className="row between wrap">
        <span className="t-label">Entry detail</span>
        <span className={`pill ${row.isRefused ? 'pill-revoked' : 'pill-active'}`}>
          <span className={`ic ${row.isRefused ? 'i-x' : 'i-check'}`} aria-hidden="true"></span>
          {row.isRefused ? 'Refused' : 'Confirmed'}
        </span>
      </div>
      <h2 className="t-h3">{row.what}</h2>
      {row.isRefused ? (
        <div className="refusal">
          <span className="ri"><span className="ic i-x" aria-hidden="true"></span></span>
          <div>
            <h4>Why it was refused</h4>
            <p>{row.why} Nothing was charged.</p>
          </div>
        </div>
      ) : null}
      <dl className="sig-preview" style={{ margin: 0 }}>
        <dt>Child</dt><dd>{row.who}</dd>
        <dt>Where</dt><dd>{row.where}</dd>
        <dt>Amount</dt><dd>{row.amtText}</dd>
        <dt>When</dt><dd>{row.full}</dd>
        <dt>Rule checked</dt><dd>{row.rule}</dd>
      </dl>
      <div className="row between wrap">
        <span className="chain chain-ccd"><span className="glyph" aria-hidden="true"></span>Concordium testnet</span>
        <ExplorerLink href={row.txUrl}>{row.ext ? 'record' : 'transaction'} {row.tx}</ExplorerLink>
      </div>
      {row.ext ? (
        <div className="row between wrap">
          <span className="t-sm t-2">Paid on {row.ext.chainName}</span>
          {row.ext.url ? <ExplorerLink href={row.ext.url}>payment {row.ext.tx}</ExplorerLink> : <span className="t-xs t-3 t-mono">{row.ext.tx}</span>}
        </div>
      ) : null}
      {row.isRefused && row.k ? (
        <Link className="btn btn-secondary btn-sm" href={`/parent/agents/${row.k}`} style={{ alignSelf: 'flex-start' }}>
          Review {row.agentName}’s rules
        </Link>
      ) : null}
    </div>
  );
}

export default function Timeline() {
  const { data, error, loading, reload } = useApi('/family');
  const [kid, setKid] = useState('all');
  const [type, setType] = useState('all');
  const [picked, setPicked] = useState(null);
  // Links such as the family page's "Review" open the list already filtered: /parent/timeline?type=refused
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('type');
    if (TYPES.some(([id]) => id === wanted)) setType(wanted);
  }, []);

  const agents = data?.agents ?? [];
  const byId = Object.fromEntries(agents.map((a) => [a.tokenId, a]));
  const all = (data?.recent ?? []).map((e) => {
    const row = toRow(e, byId[e.tokenId]);
    return {
      ...row,
      iso: new Date(e.time).toISOString().replace(/\.\d{3}Z$/, 'Z'),
      // A refusal moves no money, and money for a goal goes to the goal's own account.
      amtText: row.isRefused ? 'Nothing was charged' : row.amtText,
      where: row.where === 'Not recorded' && row.t === 'goal' ? 'Shared goal' : row.where,
    };
  });
  const rows = all.filter((r) => (kid === 'all' || r.k === kid) && (type === 'all' || r.t === type));
  // Two columns: a row is always shown in the side panel. Stacked: a row opens in place when tapped.
  const open = rows.find((r) => r.id === picked) ?? null;
  const shown = open ?? rows[0] ?? null;

  const waiting = loading && !data;
  const offline = Boolean(data?.timelineUnavailable) && all.length === 0;
  const emptyHead = waiting ? 'Reading the chain…' : offline || (error && !data) ? 'The timeline could not be loaded' : all.length ? 'Nothing matches these filters' : 'No activity yet';
  const emptyBody = waiting ? 'Fetching payments and refusals from Concordium.'
    : offline ? 'The activity history could not be reached just now. Reload in a moment.'
    : error && !data ? `${error.message}. Check that the JellyBean API is running, then try again.`
    : all.length ? 'Try another child or type.'
    : 'Payments, rewards and refusals appear here once they are on chain.';

  return (
    <ParentShell current="timeline" title="Timeline" crumbs={[{ label: 'Timeline' }]}>
      <div className="section-head">
        <div className="col" style={{ gap: 4 }}>
          <h1 className="t-h2">Timeline</h1>
          <p className="t-2">Every payment and every refusal, as recorded on chain.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => downloadCsv(rows)} disabled={!rows.length}>
          <span className="ic i-arrow" aria-hidden="true" style={{ transform: 'rotate(90deg)' }}></span>
          Download CSV
        </button>
      </div>

      {error && data ? (
        <Banner kind="warn"><strong>This list could not be refreshed.</strong> {error.message}. You are looking at the last copy that loaded.</Banner>
      ) : null}

      <div className="row wrap" style={{ gap: 12 }}>
        <div className="seg" role="group" aria-label="Child">
          {[['all', 'Everyone'], ...agents.map((a) => [a.tokenId, a.profile.child])].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={id === kid} onClick={() => setKid(id)}>{label}</button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Type">
          {TYPES.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={id === type} onClick={() => setType(id)}>{label}</button>
          ))}
        </div>
      </div>

      <div className="split">
        <section className="card" data-tour="activity" style={{ padding: '4px clamp(8px, 2cqi, 20px)' }} aria-label="Activity">
          {rows.length === 0 ? (
            <div className="col" style={{ alignItems: 'center', textAlign: 'center', padding: '48px 12px', gap: 10 }} role="status">
              <span className="ic i-clock xl" aria-hidden="true" style={{ color: 'var(--text-3)' }}></span>
              <strong>{emptyHead}</strong>
              <p className="t-sm t-2">{emptyBody}</p>
              {(error && !data) || offline ? <button type="button" className="btn btn-secondary btn-sm" onClick={reload}>Try again</button> : null}
            </div>
          ) : (
            <ul className="tl" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {rows.map((r) => (
                <li key={r.id} style={{ borderBottom: '1px solid var(--border)' }}>
                  <button
                    type="button"
                    className="tl-row tl-pick"
                    data-shown={r.id === shown?.id ? '' : undefined}
                    data-open={r.id === open?.id ? '' : undefined}
                    onClick={() => setPicked(r.id === picked ? null : r.id)}
                    aria-expanded={r.id === open?.id}
                    style={{ width: '100%', textAlign: 'left', border: 0, font: 'inherit', color: 'inherit', cursor: 'pointer', margin: '4px 0', paddingInline: 8 }}
                  >
                    <span className={`tl-ico ${r.ico}`}><span className={`ic ${r.icon}`} aria-hidden="true"></span></span>
                    <span className="tl-what">{r.what} {r.reason ? <span className="tl-reason">{r.reason}</span> : null}</span>
                    <span className="tl-meta">{r.metaWho}</span>
                    <span className="tl-right">
                      {r.hasAmt ? <Amount value={r.amt} className={r.amtCls} cur={r.cur} /> : null}
                      <span className="t-xs t-3 t-mono hide-phone">{r.tx}</span>
                    </span>
                  </button>
                  {r.id === open?.id ? <Detail row={r} className="when-stacked" style={{ padding: '8px 8px 20px' }} /> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
        {shown ? (
          <aside className="card when-split" aria-label="Selected entry" aria-live="polite" style={{ position: 'sticky', top: 16 }}>
            <Detail row={shown} />
          </aside>
        ) : null}
      </div>
    </ParentShell>
  );
}
