'use client';
// The child's shop. Items come from the shop's catalogue; what the child can buy is worked out from
// the agent's on-chain rules, and things they can't buy say why. Buying is: ask, say yes, receipt.
import Link from 'next/link';
import { useRef, useState } from 'react';
import { BeanFace } from '@/components/BeanFace';
import { Banner, ExplorerLink } from '@/components/Bits';
import { buyWithAgent } from '@/components/shop/buy';
import { ageLabel, eligibility, lookOf, plain, refusalWords } from '@/components/shop/catalogue';
import { ccd, useApi } from '@/lib/live';
import { useTheme } from '@/lib/theme';

const NAV = [
  ['home', 'Home', 'i-home', '/kid'],
  ['chat', 'Bean', 'i-chat', '/kid/chat'],
  ['shop', 'Shop', 'i-store', '/kid/shop'],
  ['goals', 'Goals', 'i-target', '/kid/goals'],
  ['me', 'My jar', 'i-clock', '/kid/activity'],
];
const WHY_ICON = { age_gate: 'i-lock', paused: 'i-pause', over_cap: 'i-info', short: 'i-info' };

export default function ChildShop({ tokenId = '1628' }) {
  const theme = useTheme();
  const agentApi = useApi(`/agents/${tokenId}`);
  const shopApi = useApi('/shops/outside/items');
  const [step, setStep] = useState({ phase: 'idle' }); // idle | confirm | buying | receipt | refused | error
  const [jarAfter, setJarAfter] = useState(null); // the jar after a purchase made on this screen
  const asideRef = useRef(null);

  const agent = agentApi.data;
  const items = shopApi.data?.items ?? [];
  const shopName = shopApi.data?.shop?.name ?? 'Kite & Pebble';
  const bean = agent?.profile?.agent ?? 'Bean';
  const jar = jarAfter ?? agent?.balanceMicroCcd ?? null;
  const rules = agent ? { ...agent, balanceMicroCcd: jar } : null;
  const buying = step.phase === 'buying';

  const ask = (item) => {
    if (buying) return;
    setStep({ phase: 'confirm', item });
    asideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const buy = async () => {
    if (step.phase !== 'confirm') return;
    const { item } = step;
    setStep({ phase: 'buying', item });
    try {
      const result = await buyWithAgent(tokenId, item.id);
      if (result.outcome === 'bought') {
        const left = result.balanceMicroCcd ?? (jar != null ? (BigInt(jar) - BigInt(item.priceMicroCcd)).toString() : null);
        setJarAfter(left);
        setStep({ phase: 'receipt', item, result, left, at: new Date() });
      } else {
        setStep({ phase: 'refused', item, result });
      }
    } catch (error) {
      setStep({ phase: 'error', item, unsure: Boolean(error.unsure) });
    }
  };
  const done = () => setStep({ phase: 'idle' });

  const stepOf = { idle: 1, confirm: 2, buying: 3, receipt: 4, refused: 3, error: 3 }[step.phase];
  const stepClass = (n) => (n < stepOf ? 'done' : n === stepOf && step.phase !== 'refused' && step.phase !== 'error' ? 'current' : undefined);

  const says =
    step.phase === 'confirm'
      ? `${step.item.name} is ${ccd(step.item.priceMicroCcd)}. You’ll have ${ccd(BigInt(jar ?? '0') - BigInt(step.item.priceMicroCcd))} left. Shall I buy it?`
      : step.phase === 'buying'
        ? `I’m asking the shop for ${step.item.name}. This takes about half a minute.`
        : step.phase === 'receipt'
          ? `I bought ${step.item.name}. Here is your receipt.`
          : step.phase === 'refused'
            ? 'The shop said no. Here is why.'
            : step.phase === 'error'
              ? 'I could not finish that.'
              : agent
                ? 'Pick something and I’ll tell you what it costs. You choose if we buy it.'
                : 'I’m getting your jar ready.';

  const refusal = step.phase === 'refused' ? refusalWords(step.result.reason, step.item, agent, 'kid') : null;

  return (
    <div className="jb child" data-theme={theme} style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px clamp(16px, 3vw, 32px)', flexWrap: 'wrap' }}>
        <h1 className="t-h2" style={{ marginRight: 'auto' }}>Shop</h1>
        <span className="row" style={{ gap: 8 }}>
          <span className="t-sm t-3">My jar</span>
          {jar != null ? (
            <span className="amt" style={{ fontSize: 22 }}>{ccd(jar)}<span className="cur">CCD</span></span>
          ) : (
            <span className="sk" style={{ width: 84, height: 26 }} aria-hidden="true"></span>
          )}
          <span className="testnet">Testnet</span>
        </span>
      </header>

      <main style={{ flex: 1, padding: '0 clamp(16px, 3vw, 32px) 32px', display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <div className="col" style={{ flex: '999 1 520px', minWidth: 0, gap: 18 }}>
          <div className="row" style={{ gap: 8 }}>
            <span className="ic i-store" aria-hidden="true" style={{ color: 'var(--text-3)' }}></span>
            <strong>{shopName}</strong>
          </div>

          {agentApi.error && !agent ? (
            <Banner kind="neg">
              <strong>{agentApi.error.status === 404 ? 'I can’t find your jar.' : 'I can’t see your jar right now.'}</strong>{' '}
              {agentApi.error.status === 404 ? 'Please ask your grown-up for help.' : 'You can look at the shop, but we can’t buy yet.'}{' '}
              {agentApi.error.status === 404 ? null : (
                <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={agentApi.reload}>Try again</button>
              )}
            </Banner>
          ) : null}
          {agent && agent.status !== 'active' ? (
            <Banner kind="warn" icon="i-pause">
              <strong>Buying is paused.</strong> {agent.status === 'paused' ? 'Your grown-up paused it for now.' : 'Please talk to your grown-up.'} You can still look.
            </Banner>
          ) : null}
          {agent && agent.status === 'active' ? (
            <p className="t-2" style={{ fontSize: 16 }}>
              {agent.maxPerPurchaseMicroCcd ? (
                <>You can spend up to <strong>{plain(agent.maxPerPurchaseMicroCcd)} at a time</strong>. </>
              ) : null}
              Things for older kids are marked.
            </p>
          ) : null}

          {shopApi.error && !shopApi.data ? (
            <Banner kind="neg">
              <strong>The shop is not answering right now.</strong> It’s not your fault.{' '}
              <button type="button" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }} onClick={shopApi.reload}>Try again</button>
            </Banner>
          ) : null}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 16 }}>
            {shopApi.loading && !shopApi.data
              ? [0, 1, 2, 3].map((n) => <div key={n} className="sk" style={{ height: 300, borderRadius: 'var(--r-lg)' }} aria-hidden="true"></div>)
              : items.map((item) => {
                  const look = lookOf(item.id, 'kid');
                  const verdict = rules ? eligibility(item, rules) : null;
                  const locked = verdict && !verdict.can;
                  return (
                    <article key={item.id} className={`shop ${locked ? 'locked' : ''}`}>
                      <div className="pic" style={{ background: look.bg }}>
                        <span className={`age ${verdict?.code === 'age_gate' ? 'blocked' : ''}`}>{ageLabel(item.minAge)}</span>
                        <span className={`ic ${look.icon}`} aria-hidden="true" style={{ width: 48, height: 48, color: look.fg }}></span>
                      </div>
                      <div className="body">
                        <strong style={{ fontSize: 18 }}>{item.name}</strong>
                        <span className="amt" style={{ fontSize: 18 }}>{ccd(item.priceMicroCcd)}<span className="cur">CCD</span></span>
                        {verdict ? (
                          <span className="why" style={{ color: verdict.can ? 'var(--pos)' : 'var(--text-2)' }}>
                            <span className={`ic ${verdict.can ? 'i-check' : WHY_ICON[verdict.code] ?? 'i-info'} sm`} aria-hidden="true"></span>
                            {verdict.can ? 'You can buy this' : verdict.why}
                          </span>
                        ) : null}
                        {verdict?.can ? (
                          <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 'auto' }} disabled={buying} onClick={() => ask(item)}>
                            <span className="ic i-chat sm" aria-hidden="true"></span>
                            Ask {bean}
                          </button>
                        ) : null}
                        {locked && verdict.saveable ? (
                          <Link className="btn btn-secondary btn-sm" style={{ marginTop: 'auto' }} href="/kid/goals">
                            <span className="ic i-target sm" aria-hidden="true"></span>
                            Save for it
                          </Link>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
          </div>
          {shopApi.loading && !shopApi.data ? <p className="t-sm t-3" role="status">Looking at the shelves…</p> : null}
          {shopApi.data && !items.length ? <p className="t-2">The shop has nothing on the shelves today.</p> : null}
        </div>

        <aside ref={asideRef} className="card col" style={{ flex: '1 1 300px', gap: 16, borderWidth: 2, borderRadius: 'var(--r-xl)' }} aria-label={`Buying with ${bean}`}>
          <span className="t-label" style={{ fontSize: 13 }}>Buying with {bean}</span>
          <div aria-live="polite" className="col" style={{ gap: 16 }}>
            <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
              <BeanFace className="av-grape" />
              <div className="bubble agent" style={{ maxWidth: 'none', fontSize: 16 }}>{says}</div>
            </div>

            {step.phase === 'confirm' ? (
              <div className="row" style={{ gap: 10 }}>
                <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={buy}>Yes, buy it</button>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={done}>Not now</button>
              </div>
            ) : null}

            {step.phase === 'receipt' ? (
              <div className="well col" style={{ gap: 6, borderRadius: 18 }}>
                <div className="row between">
                  <strong className="row" style={{ gap: 6 }}>
                    <span className="ic i-check" aria-hidden="true" style={{ color: 'var(--pos)' }}></span>
                    Receipt
                  </strong>
                  <span className="t-sm t-3">{step.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
                <div className="row between">
                  <span>{step.item.name}</span>
                  <span className="amt">−{ccd(step.item.priceMicroCcd)}<span className="cur">CCD</span></span>
                </div>
                <span className="t-sm t-3">{step.left != null ? `Jar now ${ccd(step.left)} · ` : ''}from {shopName}</span>
                <ExplorerLink href={step.result.explorerUrl}>See the record</ExplorerLink>
              </div>
            ) : null}

            {step.phase === 'refused' ? (
              <div className="refusal">
                <span className="ri"><span className="ic i-info lg" aria-hidden="true"></span></span>
                <div className="col" style={{ gap: 6 }}>
                  <h4 style={{ fontSize: 18 }}>Not this time</h4>
                  <p style={{ fontSize: 15 }}>{refusal.text}</p>
                  <p style={{ fontSize: 15 }}>Nothing was taken from your jar.{step.result.auditTransaction ? ' Your grown-up can see the shop said no.' : ''}</p>
                  {step.result.auditTransaction ? <ExplorerLink href={step.result.auditUrl}>See the record</ExplorerLink> : null}
                </div>
              </div>
            ) : null}

            {step.phase === 'error' ? (
              <div className="refusal" role="alert">
                <span className="ri"><span className="ic i-alert lg" aria-hidden="true"></span></span>
                <div className="col" style={{ gap: 6 }}>
                  <h4 style={{ fontSize: 18 }}>Something went wrong</h4>
                  <p style={{ fontSize: 15 }}>
                    {step.unsure
                      ? 'I’m not sure if the shop took the money. Please ask your grown-up to check your jar before we try again.'
                      : 'I could not reach the shop. Nothing was taken from your jar. We can try again later.'}
                  </p>
                </div>
              </div>
            ) : null}

            {step.phase === 'receipt' || step.phase === 'refused' || step.phase === 'error' ? (
              <button type="button" className="btn btn-secondary" onClick={done}>OK</button>
            ) : null}
          </div>

          <hr className="divider" />
          <ol className="steps">
            {[`Ask ${bean}`, 'Say yes', 'Get your receipt'].map((label, i) => {
              const cls = stepClass(i + 1);
              return (
                <li key={label} className={cls} aria-current={cls === 'current' ? 'step' : undefined}>
                  <span className="dot">{cls === 'done' ? <span className="ic i-check sm" aria-hidden="true"></span> : i + 1}</span>
                  <div className="t" style={{ fontSize: 16 }}>{label}</div>
                </li>
              );
            })}
          </ol>
        </aside>
      </main>

      <nav aria-label="Main" style={{ position: 'sticky', bottom: 0, display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 6, padding: '10px 16px 14px', background: 'var(--surface)', borderTop: '2px solid var(--border)' }}>
        {NAV.map(([id, label, icon, href]) => {
          const current = id === 'shop';
          return (
            <Link key={id} href={href} aria-current={current ? 'page' : undefined} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 60, borderRadius: 18, textDecoration: 'none', fontWeight: 600, fontSize: 14, color: current ? 'var(--brand-ink)' : 'var(--text-2)', background: current ? 'var(--brand-soft)' : 'transparent' }}>
              <span className={`ic ${icon} lg`} aria-hidden="true"></span>
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
